-- Mức quán tự đặt (docs/specs/TEN-9-cau-hinh). store_id trống: cả quán; value trống: đã trả về mức
-- ở trên. Tên và giới hạn nằm ở mã (Setting), vì thêm một mức không được bắt phải đổi database.
CREATE TABLE setting_value (
  tenant_id uuid   NOT NULL REFERENCES tenant (id),
  id        uuid   NOT NULL,
  store_id  uuid,
  name      text   NOT NULL,
  value     bigint,
  version   int    NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  CONSTRAINT setting_value_once UNIQUE NULLS NOT DISTINCT (tenant_id, store_id, name)
);
ALTER TABLE setting_value ENABLE ROW LEVEL SECURITY;
ALTER TABLE setting_value FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON setting_value
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT, UPDATE (value, version) ON setting_value TO omnistock_app;

-- Giờ sáng quán chốt ngày kinh doanh. Ngày đã ghi sẵn ở từng giao dịch nên đổi giờ không đổi số cũ.
ALTER TABLE tenant ADD COLUMN day_closes_at int NOT NULL DEFAULT 4
  CHECK (day_closes_at BETWEEN 0 AND 11);

-- Hủy trước, duyệt sau (docs/specs/DIN-1): người xin đã bỏ món khỏi bill lúc này, quản lý chưa xem.
ALTER TABLE cancel_request ADD COLUMN applied_at timestamptz;
CREATE INDEX cancel_request_applied ON cancel_request (tenant_id, store_id, requested_by)
  WHERE applied_at IS NOT NULL;
