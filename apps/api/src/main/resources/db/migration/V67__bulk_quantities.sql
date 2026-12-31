-- Gạch, vít bán hàng nghìn viên một chuyến (docs/specs/ORD-9). Món gọi tại bàn vẫn tối đa 999, chặn
-- ở API.
ALTER TABLE order_line DROP CONSTRAINT order_line_quantity_check;
ALTER TABLE order_line
  ADD CONSTRAINT order_line_quantity_check CHECK (quantity BETWEEN 1 AND 99999);

ALTER TABLE menu_item_tier DROP CONSTRAINT menu_item_tier_from_quantity_check;
ALTER TABLE menu_item_tier
  ADD CONSTRAINT menu_item_tier_from_quantity_check CHECK (from_quantity BETWEEN 2 AND 99999);
