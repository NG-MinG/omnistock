-- Số khách của bàn, chỉ ghi ở bill chính (docs/specs/DIN-7).
ALTER TABLE sales_order
  ADD COLUMN guests int CHECK (guests BETWEEN 1 AND 2000),
  ADD CONSTRAINT sales_order_guests_at_main_bill
    CHECK (guests IS NULL OR (kind = 'DINE_IN' AND main_id IS NULL));
