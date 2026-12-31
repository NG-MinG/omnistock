-- Lịch sử cấu hình (docs/specs/TEN-18).
CREATE TABLE config_version (
  tenant_id  uuid        NOT NULL REFERENCES tenant (id),
  id         uuid        NOT NULL,
  store_id   uuid, -- trống: của cả quán
  part       text        NOT NULL,
  before     jsonb       NOT NULL,
  after      jsonb       NOT NULL,
  cause      text        NOT NULL CHECK (cause IN ('EDIT', 'COPY', 'RESTORE')),
  source_id  uuid, -- trả về như trước lần đổi nào
  actor_id   uuid        NOT NULL,
  changed_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK (before <> after),
  CHECK ((cause = 'RESTORE') = (source_id IS NOT NULL)),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, source_id) REFERENCES config_version (tenant_id, id)
);
CREATE INDEX config_version_latest ON config_version (tenant_id, changed_at DESC, id DESC);
CREATE INDEX config_version_by_part
  ON config_version (tenant_id, part, store_id, changed_at DESC, id DESC);
ALTER TABLE config_version ENABLE ROW LEVEL SECURITY;
ALTER TABLE config_version FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON config_version
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT ON config_version TO omnistock_app; -- không UPDATE/DELETE: lịch sử giữ nguyên
