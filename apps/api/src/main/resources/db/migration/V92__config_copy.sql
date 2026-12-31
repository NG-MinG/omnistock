-- Mỗi lần chép cấu hình giữa các cửa hàng, để gửi lại không chép lần hai (docs/specs/TEN-17).
CREATE TABLE config_copy (
  tenant_id     uuid        NOT NULL REFERENCES tenant (id),
  id            uuid        NOT NULL,
  from_store_id uuid        NOT NULL,
  store_ids     uuid[]      NOT NULL CHECK (cardinality(store_ids) BETWEEN 1 AND 10),
  parts         text[]      NOT NULL CHECK (cardinality(parts) >= 1),
  actor_id      uuid        NOT NULL,
  copied_at     timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK (NOT from_store_id = ANY (store_ids)),
  FOREIGN KEY (tenant_id, from_store_id) REFERENCES store (tenant_id, id)
);
ALTER TABLE config_copy ENABLE ROW LEVEL SECURITY;
ALTER TABLE config_copy FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON config_copy
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT ON config_copy TO omnistock_app;
