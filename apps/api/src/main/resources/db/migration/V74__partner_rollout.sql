-- Đại lý triển khai quán (docs/specs/PAR-4).
CREATE TABLE shop_template (
  tenant_id     uuid        NOT NULL DEFAULT current_tenant_id() REFERENCES tenant (id),
  id            uuid        NOT NULL,
  name          text        NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  business_line text        NOT NULL,
  active        boolean     NOT NULL,
  content       jsonb       NOT NULL CHECK (jsonb_typeof(content) = 'object'),
  version       int         NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id)
);
CREATE UNIQUE INDEX shop_template_name ON shop_template (tenant_id, lower(name)) WHERE active;
ALTER TABLE shop_template ENABLE ROW LEVEL SECURITY;
ALTER TABLE shop_template FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON shop_template
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT, UPDATE ON shop_template TO omnistock_app;

-- tenant_id là đại lý viết ghi chú. Khóa ngoại ghép: chỉ ghi được cho quán của chính đại lý đó.
CREATE TABLE partner_note (
  tenant_id    uuid        NOT NULL DEFAULT current_tenant_id() REFERENCES tenant (id),
  id           uuid        NOT NULL,
  shop_id      uuid        NOT NULL,
  body         text        NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
  follow_up_on date,
  written_by   uuid        NOT NULL,
  written_at   timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (shop_id, tenant_id) REFERENCES tenant (id, partner_id)
);
CREATE INDEX partner_note_by_shop ON partner_note (tenant_id, shop_id, written_at DESC, id);
ALTER TABLE partner_note ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_note FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON partner_note
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT ON partner_note TO omnistock_app;

ALTER TABLE tenant_milestone DROP CONSTRAINT tenant_milestone_step_check;
ALTER TABLE tenant_milestone ADD CONSTRAINT tenant_milestone_step_check CHECK (
  step IN ('OWNER_JOINED', 'MENU_ADDED', 'TABLES_ADDED', 'STAFF_JOINED', 'SHIFT_OPENED', 'SOLD'));
