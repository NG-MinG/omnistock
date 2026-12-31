-- Số còn của đợt, chốt lại mỗi lần hàng cùng loại vào kho (docs/specs/INV-4, quy tắc 4). Không chốt
-- thì đợt đã hết từ lâu sống lại khi có hàng mới.
ALTER TABLE stock_batch ADD COLUMN remaining bigint;
-- RLS ép cả chủ bảng, không tạm bỏ thì UPDATE không thấy dòng nào.
ALTER TABLE stock_batch NO FORCE ROW LEVEL SECURITY;
UPDATE stock_batch SET remaining = quantity;
ALTER TABLE stock_batch FORCE ROW LEVEL SECURITY;
ALTER TABLE stock_batch
  ALTER COLUMN remaining SET NOT NULL,
  ADD CHECK (remaining BETWEEN 0 AND quantity);
GRANT UPDATE (remaining) ON stock_batch TO omnistock_app;
