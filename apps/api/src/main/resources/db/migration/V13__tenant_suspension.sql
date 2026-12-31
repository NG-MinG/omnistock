-- docs/specs/TEN-5: người vận hành xem danh sách quán, tạm khóa và mở lại.
ALTER TABLE tenant
  ADD COLUMN suspended_at     timestamptz,
  ADD COLUMN suspended_reason text CHECK (length(suspended_reason) BETWEEN 1 AND 500);

-- NGOẠI LỆ thứ hai của quy tắc tenant (thứ nhất ở V2): người vận hành đọc DANH SÁCH QUÁN.
-- Chỉ SELECT, chỉ bảng này, và chỉ khi chưa chọn quán. Khóa quán vẫn phải mở phạm vi của đúng
-- quán đó. API chỉ đặt app.operator_id sau khi Spring Security đã kiểm vai trò và hai lớp.
CREATE POLICY platform_tenants ON tenant FOR SELECT
  USING (current_tenant_id() IS NULL
    AND nullif(current_setting('app.operator_id', true), '') IS NOT NULL);
