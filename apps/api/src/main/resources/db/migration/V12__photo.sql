-- Ảnh món và nguyên liệu (docs/specs/CAT-4). Tệp nằm ở kho S3; ở đây chỉ giữ mã.
CREATE TABLE photo (
  tenant_id  uuid        NOT NULL,
  id         uuid        NOT NULL, -- tính từ mã quán và nội dung tệp
  created_by uuid        NOT NULL,
  created_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenant (id)
);
ALTER TABLE photo ENABLE ROW LEVEL SECURITY;
ALTER TABLE photo FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON photo
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT ON photo TO omnistock_app;

ALTER TABLE menu_item ADD COLUMN photo_id uuid,
  ADD FOREIGN KEY (tenant_id, photo_id) REFERENCES photo (tenant_id, id);
ALTER TABLE stock_item ADD COLUMN photo_id uuid,
  ADD FOREIGN KEY (tenant_id, photo_id) REFERENCES photo (tenant_id, id);
GRANT UPDATE (photo_id) ON stock_item TO omnistock_app;
