-- Phụ thu bàn (docs/specs/DIN-5-phu-thu-ban.md).
ALTER TABLE dining_table
  ADD COLUMN surcharge bigint NOT NULL DEFAULT 0 CHECK (surcharge BETWEEN 0 AND 10000000);

-- Số đã chốt của lượt khách, để chuyển bàn chỉ cộng phần chênh.
ALTER TABLE table_session
  ADD COLUMN surcharge bigint NOT NULL DEFAULT 0 CHECK (surcharge >= 0);

-- surcharge: số đã chốt của bill. surcharge_due: số đang thu, bằng 0 khi chưa có món.
ALTER TABLE sales_order
  ADD COLUMN surcharge     bigint NOT NULL DEFAULT 0 CHECK (surcharge >= 0),
  ADD COLUMN surcharge_due bigint NOT NULL DEFAULT 0,
  ADD CONSTRAINT sales_order_surcharge_due CHECK (surcharge_due IN (0, surcharge));
