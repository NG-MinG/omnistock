-- Tích điểm, hạng khách, voucher (docs/specs/CRM-2).

-- Voucher và điểm là khoản giảm toàn đơn có điều kiện.
ALTER TABLE order_discount
  ADD COLUMN kind         text   NOT NULL DEFAULT 'MANUAL' CHECK (kind IN ('MANUAL', 'VOUCHER', 'POINTS')),
  ADD COLUMN min_subtotal bigint NOT NULL DEFAULT 0 CHECK (min_subtotal >= 0),
  ADD COLUMN max_amount   bigint CHECK (max_amount > 0),
  ADD CHECK (kind = 'MANUAL' OR line_id IS NULL),
  ADD CHECK (kind = 'VOUCHER' OR (min_subtotal = 0 AND max_amount IS NULL)),
  ADD CHECK (kind <> 'POINTS' OR amount IS NOT NULL);
DROP INDEX order_discount_whole;
CREATE UNIQUE INDEX order_discount_whole ON order_discount (tenant_id, order_id)
  WHERE line_id IS NULL AND kind <> 'POINTS' AND status IN ('PENDING', 'APPROVED');
CREATE UNIQUE INDEX order_discount_points ON order_discount (tenant_id, order_id)
  WHERE kind = 'POINTS' AND status IN ('PENDING', 'APPROVED');

-- Một dòng mỗi quán; chưa có dòng nghĩa là chưa bật.
CREATE TABLE loyalty_program (
  tenant_id uuid    NOT NULL PRIMARY KEY,
  id        uuid    NOT NULL CHECK (id = tenant_id),
  enabled   boolean NOT NULL,
  months    int     NOT NULL CHECK (months BETWEEN 1 AND 36),
  tiers     jsonb   NOT NULL,
  version   int     NOT NULL,
  FOREIGN KEY (tenant_id) REFERENCES tenant (id)
);

-- Khách của một bill.
CREATE TABLE bill_member (
  tenant_id   uuid        NOT NULL,
  order_id    uuid        NOT NULL,
  customer_id uuid,       -- trống: đã gắn rồi bỏ
  attached_by uuid        NOT NULL,
  attached_at timestamptz NOT NULL,
  version     int         NOT NULL,
  PRIMARY KEY (tenant_id, order_id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES customer (tenant_id, id)
);

-- Sổ điểm, chỉ ghi thêm. spent là tiền món dùng để xét hạng.
CREATE TABLE point_entry (
  tenant_id     uuid        NOT NULL,
  id            bigint      GENERATED ALWAYS AS IDENTITY,
  customer_id   uuid        NOT NULL,
  store_id      uuid,       -- trống: chủ quán chỉnh tay, hết hạn, xóa khách
  kind          text        NOT NULL CHECK (kind IN
    ('EARNED', 'USED', 'GIVEN_BACK', 'TAKEN_BACK', 'EXPIRED', 'ADJUSTED')),
  points        bigint      NOT NULL,
  spent         bigint      NOT NULL,
  percent       int,        -- mức tích lúc đóng bill, để thu lại đúng mức
  expires_on    date,       -- ngày cuối còn dùng được; điểm trả lại giữ hạn cũ nên để trống
  source_id     uuid        NOT NULL,
  order_id      uuid,
  note          text        CHECK (length(note) <= 200),
  actor_id      uuid        NOT NULL,
  at            timestamptz NOT NULL,
  business_date date        NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, source_id, kind),
  CHECK (CASE kind
    WHEN 'EARNED' THEN points >= 0 AND spent > 0
    WHEN 'TAKEN_BACK' THEN points <= 0 AND spent <= 0
    WHEN 'GIVEN_BACK' THEN points > 0 AND spent = 0
    WHEN 'ADJUSTED' THEN points <> 0 AND spent = 0
    ELSE points < 0 AND spent = 0 END),
  CHECK ((kind = 'EARNED') = (percent IS NOT NULL)),
  CHECK ((points > 0 AND kind IN ('EARNED', 'ADJUSTED')) = (expires_on IS NOT NULL)),
  CHECK ((kind IN ('EXPIRED', 'ADJUSTED')) = (order_id IS NULL)),
  CHECK (kind <> 'ADJUSTED' OR note IS NOT NULL),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES customer (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id)
);
CREATE INDEX point_entry_customer ON point_entry (tenant_id, customer_id, id);
CREATE INDEX point_entry_order ON point_entry (tenant_id, order_id);

CREATE TABLE voucher (
  tenant_id         uuid        NOT NULL,
  id                uuid        NOT NULL,
  code              text        NOT NULL CHECK (code ~ '^[A-Z0-9]{3,20}$'),
  name              text        NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  percent           int         CHECK (percent BETWEEN 1 AND 100),
  amount            bigint      NOT NULL CHECK (amount > 0), -- số tiền giảm, hoặc tối đa của phần trăm
  min_subtotal      bigint      NOT NULL CHECK (min_subtotal >= 0),
  starts_on         date        NOT NULL,
  ends_on           date        NOT NULL,
  max_uses          int         NOT NULL CHECK (max_uses BETWEEN 1 AND 100000),
  once_per_customer boolean     NOT NULL,
  created_by        uuid        NOT NULL,
  created_at        timestamptz NOT NULL,
  stopped_by        uuid,
  stopped_at        timestamptz,
  version           int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK (ends_on >= starts_on),
  CHECK ((stopped_by IS NULL) = (stopped_at IS NULL)),
  FOREIGN KEY (tenant_id) REFERENCES tenant (id)
);
CREATE UNIQUE INDEX voucher_code ON voucher (tenant_id, code) WHERE stopped_at IS NULL;

-- id trùng khoản giảm của đơn.
CREATE TABLE voucher_use (
  tenant_id   uuid        NOT NULL,
  id          uuid        NOT NULL,
  voucher_id  uuid        NOT NULL,
  store_id    uuid        NOT NULL,
  order_id    uuid        NOT NULL,
  customer_id uuid,
  used_by     uuid        NOT NULL,
  used_at     timestamptz NOT NULL,
  value       bigint      CHECK (value > 0), -- số đã giảm thật, chốt lúc đóng bill
  released    boolean     NOT NULL,          -- lượt đã trả lại
  version     int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK (NOT released OR value IS NULL),
  FOREIGN KEY (tenant_id, voucher_id) REFERENCES voucher (tenant_id, id),
  FOREIGN KEY (tenant_id, id) REFERENCES order_discount (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES customer (tenant_id, id)
);
CREATE INDEX voucher_use_voucher ON voucher_use (tenant_id, voucher_id) WHERE NOT released;

ALTER TABLE risk_alert DROP CONSTRAINT risk_alert_rule_check;
ALTER TABLE risk_alert ADD CONSTRAINT risk_alert_rule_check CHECK (rule IN
  ('CANCEL_AFTER_BILL', 'CANCEL_RATE', 'CASH_DIFFERENCE', 'DISCOUNT_AFTER_BILL', 'STOCK_LOSS',
   'REFUND_WITHOUT_GOODS', 'POINTS_OFTEN', 'STAFF_TIP'));

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['loyalty_program', 'bill_member', 'point_entry', 'voucher', 'voucher_use'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;
GRANT SELECT, INSERT, UPDATE (enabled, months, tiers, version) ON loyalty_program TO omnistock_app;
GRANT SELECT, INSERT, UPDATE (customer_id, attached_by, attached_at, version)
  ON bill_member TO omnistock_app;
GRANT SELECT, INSERT ON point_entry TO omnistock_app; -- không UPDATE/DELETE
GRANT SELECT, INSERT, UPDATE (stopped_by, stopped_at, version) ON voucher TO omnistock_app;
GRANT SELECT, INSERT, UPDATE (value, released, version) ON voucher_use TO omnistock_app;
