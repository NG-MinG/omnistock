-- Bếp hoàn tác "Nấu xong" (docs/specs/DIN-1, luồng 3a).
-- Trống: món chưa xong, hoặc xong từ trước bản này nên không hoàn tác được.
ALTER TABLE order_line ADD COLUMN ready_at timestamptz;
GRANT UPDATE (ready_at) ON order_line TO omnistock_app;
