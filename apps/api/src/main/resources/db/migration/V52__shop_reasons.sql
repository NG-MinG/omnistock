-- Lý do quán tự thêm (docs/specs/TEN-10-ly-do-rieng). Mỗi việc một dòng; danh sách trống là không có.
CREATE TABLE shop_reason (
  tenant_id uuid   NOT NULL REFERENCES tenant (id),
  id        uuid   NOT NULL,
  used_for  text   NOT NULL,
  labels    text[] NOT NULL CHECK (cardinality(labels) <= 6),
  version   int    NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CONSTRAINT shop_reason_once UNIQUE (tenant_id, used_for)
);
ALTER TABLE shop_reason ENABLE ROW LEVEL SECURITY;
ALTER TABLE shop_reason FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON shop_reason
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT, UPDATE (labels, version) ON shop_reason TO omnistock_app;
