-- Mỗi lịch hẹn tối đa một đơn chưa hủy (docs/specs/SVC-1, quy tắc 9).
ALTER TABLE appointment ADD UNIQUE (tenant_id, store_id, id);
ALTER TABLE sales_order
  ADD COLUMN appointment_id uuid,
  ADD FOREIGN KEY (tenant_id, store_id, appointment_id) REFERENCES appointment (tenant_id, store_id, id);
CREATE UNIQUE INDEX sales_order_appointment ON sales_order (tenant_id, appointment_id)
  WHERE appointment_id IS NOT NULL AND status <> 'CANCELLED';
