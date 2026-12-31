-- docs/specs/PAR-1, ADR-0011: đại lý là một loại tenant; quán có thể thuộc một đại lý.
ALTER TABLE tenant
  ADD COLUMN kind         text NOT NULL DEFAULT 'SHOP' CHECK (kind IN ('SHOP', 'PARTNER')),
  ADD COLUMN partner_id   uuid,
  ADD COLUMN partner_name text, -- chép lúc mở quán, để quán đọc được mà không cần thấy dòng của đại lý
  ADD COLUMN partner_kind text GENERATED ALWAYS AS
    (CASE WHEN partner_id IS NOT NULL THEN 'PARTNER' END) STORED,
  ADD CONSTRAINT tenant_id_kind UNIQUE (id, kind),
  -- Khóa ngoại ghép: partner_id chỉ trỏ được tới đại lý, không trỏ được tới một quán khác.
  ADD CONSTRAINT tenant_partner FOREIGN KEY (partner_id, partner_kind) REFERENCES tenant (id, kind),
  ADD CONSTRAINT tenant_partner_of_shop CHECK (
    (partner_id IS NULL) = (partner_name IS NULL) AND (partner_id IS NULL OR kind = 'SHOP'));
CREATE INDEX tenant_by_partner ON tenant (partner_id) WHERE partner_id IS NOT NULL;

-- Một doanh nghiệp vừa là đại lý vừa có quán được.
ALTER TABLE tenant DROP CONSTRAINT tenant_tax_code_key;
ALTER TABLE tenant ADD CONSTRAINT tenant_kind_tax_code UNIQUE (kind, tax_code);

-- Mốc mở quán. Không chứa số đơn hay số tiền.
CREATE TABLE tenant_milestone (
  tenant_id uuid        NOT NULL REFERENCES tenant (id),
  step      text        NOT NULL
    CHECK (step IN ('OWNER_JOINED', 'MENU_ADDED', 'SHIFT_OPENED', 'SOLD')),
  first_at  timestamptz NOT NULL DEFAULT now(),
  last_on   date        NOT NULL,
  PRIMARY KEY (tenant_id, step)
);
ALTER TABLE tenant_milestone ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_milestone FORCE  ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON tenant_milestone
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT ON tenant_milestone TO omnistock_app;
GRANT UPDATE (last_on) ON tenant_milestone TO omnistock_app;

-- NGOẠI LỆ thứ tư của quy tắc tenant: đại lý đọc dòng tenant và mốc của quán MÌNH mở. Chỉ SELECT.
-- partner_id chỉ trỏ tới đại lý (khóa ngoại ở trên) nên quán không bao giờ khớp điều kiện này.
CREATE POLICY partner_shops ON tenant FOR SELECT
  USING (partner_id = current_tenant_id());
CREATE POLICY partner_shops ON tenant_milestone FOR SELECT
  USING (EXISTS (
    SELECT FROM tenant t WHERE t.id = tenant_milestone.tenant_id
      AND t.partner_id = current_tenant_id()));
