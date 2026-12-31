-- docs/specs/PAR-3: hoa hồng đại lý, tính từ tiền thuê bao đã thu.
ALTER TABLE tenant
  ADD COLUMN commission_percent int NOT NULL DEFAULT 0 CHECK (commission_percent BETWEEN 0 AND 50),
  ADD CONSTRAINT tenant_commission CHECK (commission_percent = 0 OR kind = 'PARTNER');

-- Thuộc quán (tenant_id) để ghi chung transaction với lần đóng tiền; đại lý chỉ đọc.
CREATE TABLE commission (
  tenant_id   uuid        NOT NULL,
  term_id     uuid        NOT NULL,
  partner_id  uuid        NOT NULL,
  percent     int         NOT NULL CHECK (percent BETWEEN 1 AND 50),
  paid_amount bigint      NOT NULL CHECK (paid_amount > 0),
  amount      bigint      NOT NULL CHECK (amount > 0 AND amount = paid_amount * percent / 100),
  earned_on   date        NOT NULL,
  releases_on date        NOT NULL CHECK (releases_on >= earned_on),
  created_at  timestamptz NOT NULL,
  voided_at   timestamptz,
  version     int         NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant_id, term_id),
  FOREIGN KEY (tenant_id, term_id) REFERENCES plan_term (tenant_id, id),
  FOREIGN KEY (tenant_id, partner_id) REFERENCES tenant (id, partner_id)
);
CREATE INDEX commission_partner ON commission (partner_id, created_at DESC);

-- Một lần Omnistock chuyển tiền cho đại lý. Thuộc đại lý (tenant_id), chỉ thêm.
CREATE TABLE partner_payout (
  tenant_id  uuid        NOT NULL REFERENCES tenant (id),
  id         uuid        NOT NULL,
  amount     bigint      NOT NULL CHECK (amount > 0),
  reference  text        NOT NULL CHECK (length(reference) BETWEEN 1 AND 200),
  created_by uuid        NOT NULL,
  created_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id)
);

-- Khóa chính bảo đảm mỗi khoản được trả một lần và trừ lại nhiều nhất một lần.
CREATE TABLE partner_payout_line (
  tenant_id uuid   NOT NULL,
  shop_id   uuid   NOT NULL,
  term_id   uuid   NOT NULL,
  kind      text   NOT NULL CHECK (kind IN ('EARNED', 'CLAWBACK')),
  payout_id uuid   NOT NULL,
  amount    bigint NOT NULL CHECK (amount <> 0 AND (kind = 'EARNED') = (amount > 0)),
  PRIMARY KEY (tenant_id, shop_id, term_id, kind),
  FOREIGN KEY (tenant_id, payout_id) REFERENCES partner_payout (tenant_id, id),
  FOREIGN KEY (shop_id, term_id) REFERENCES commission (tenant_id, term_id)
);
CREATE INDEX partner_payout_line_payout ON partner_payout_line (tenant_id, payout_id);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['commission', 'partner_payout', 'partner_payout_line'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;
GRANT SELECT, INSERT, UPDATE (voided_at, version) ON commission TO omnistock_app;
GRANT SELECT, INSERT ON partner_payout, partner_payout_line TO omnistock_app;

-- Nới NGOẠI LỆ thứ tư của quy tắc tenant (V24): đại lý đọc hoa hồng của MÌNH. Chỉ SELECT.
CREATE POLICY partner_commissions ON commission FOR SELECT
  USING (partner_id = current_tenant_id());

-- Trạng thái suy ra lúc đọc. security_invoker: RLS tính theo người gọi, không theo chủ khung nhìn.
CREATE VIEW partner_commission WITH (security_invoker = true) AS
SELECT c.tenant_id AS shop_id, c.term_id, c.partner_id, t.name AS shop_name,
  c.percent, c.paid_amount, c.amount, c.earned_on, c.releases_on, c.created_at,
  CASE
    WHEN c.voided_at IS NOT NULL AND earned.amount IS NULL THEN 'VOIDED'
    WHEN c.voided_at IS NOT NULL AND clawed.amount IS NULL THEN 'TO_CLAW_BACK'
    WHEN c.voided_at IS NOT NULL THEN 'CLAWED_BACK'
    WHEN earned.amount IS NOT NULL THEN 'PAID'
    WHEN t.status = 'SUSPENDED' THEN 'SHOP_SUSPENDED'
    -- Đổi ngày lúc 4 giờ sáng, như Plan.today().
    WHEN c.releases_on > (now() AT TIME ZONE 'Asia/Ho_Chi_Minh' - interval '4 hours')::date
      THEN 'HELD'
    WHEN NOT EXISTS (
      SELECT FROM tenant_milestone m
      WHERE m.tenant_id = c.tenant_id AND m.step = 'SOLD' AND m.last_on >= c.earned_on)
      THEN 'NOT_SELLING'
    ELSE 'READY'
  END AS state
FROM commission c
JOIN tenant t ON t.id = c.tenant_id
LEFT JOIN partner_payout_line earned ON earned.tenant_id = c.partner_id
  AND earned.shop_id = c.tenant_id AND earned.term_id = c.term_id AND earned.kind = 'EARNED'
LEFT JOIN partner_payout_line clawed ON clawed.tenant_id = c.partner_id
  AND clawed.shop_id = c.tenant_id AND clawed.term_id = c.term_id AND clawed.kind = 'CLAWBACK'
WHERE c.partner_id = current_tenant_id();
GRANT SELECT ON partner_commission TO omnistock_app;
