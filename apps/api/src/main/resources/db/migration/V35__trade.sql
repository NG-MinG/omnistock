-- Ngành hàng (docs/specs/TEN-8). Chỉ đổi cách hiện; quán đã có giữ nguyên như cũ.
ALTER TABLE tenant ADD COLUMN trade text NOT NULL DEFAULT 'FOOD'
  CHECK (trade IN ('FOOD', 'RETAIL', 'BOTH'));
