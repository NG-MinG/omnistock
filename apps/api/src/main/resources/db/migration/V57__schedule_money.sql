-- Lịch giá theo số tiền và đồng giá (docs/specs/CAT-8, quy tắc 1). Mỗi lịch đúng một cách đổi.
ALTER TABLE price_schedule
  ALTER COLUMN percent DROP NOT NULL,
  ADD COLUMN amount      bigint CHECK (amount BETWEEN -1000000000 AND 1000000000 AND amount <> 0),
  ADD COLUMN fixed_price bigint CHECK (fixed_price BETWEEN 1 AND 1000000000),
  ADD CONSTRAINT price_schedule_one_change
    CHECK (num_nonnulls(percent, amount, fixed_price) = 1);
