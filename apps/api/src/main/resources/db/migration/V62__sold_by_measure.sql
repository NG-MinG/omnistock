-- Bán theo cân, theo mét (docs/specs/CAT-12). measured là phần nghìn của đơn vị: gam, milimét, mililít.
ALTER TABLE menu_item
  ADD COLUMN measure text CHECK (measure IN ('KILOGRAM', 'METER', 'LITER')),
  ADD CHECK (measure IS NULL
    OR (pack_of IS NULL AND product_id IS NULL AND warranty_months IS NULL));

-- Một lần cân là một dòng: unit_price đã là tiền của cả lần cân, rate là giá một kg lúc bán.
ALTER TABLE order_line
  ADD COLUMN measured int CHECK (measured BETWEEN 1 AND 1000000),
  ADD COLUMN measure  text CHECK (measure IN ('KILOGRAM', 'METER', 'LITER')),
  ADD COLUMN rate     bigint CHECK (rate >= 0),
  ADD CHECK (num_nulls(measured, measure, rate) IN (0, 3)),
  ADD CHECK (measured IS NULL OR quantity = 1);
