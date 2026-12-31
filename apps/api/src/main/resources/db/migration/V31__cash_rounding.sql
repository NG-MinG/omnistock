-- Bớt phần lẻ khi thu tiền mặt (docs/specs/PAY-8). Tổng bill không đổi, số bớt nằm ở lần thu.
CREATE TABLE cash_rounding (
  tenant_id uuid NOT NULL,
  store_id  uuid NOT NULL,
  unit      int  NOT NULL CHECK (unit IN (0, 500, 1000)),
  version   int  NOT NULL,
  PRIMARY KEY (tenant_id, store_id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);
ALTER TABLE cash_rounding ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_rounding FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON cash_rounding
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT, UPDATE (unit, version) ON cash_rounding TO omnistock_app;

ALTER TABLE payment
  ADD COLUMN rounded_off bigint NOT NULL DEFAULT 0
    CHECK (rounded_off BETWEEN 0 AND amount),
  DROP CONSTRAINT payment_check,
  ADD CONSTRAINT payment_tendered_enough CHECK (tendered >= amount - rounded_off);

ALTER TABLE refund
  ADD COLUMN rounded_off bigint NOT NULL DEFAULT 0
    CHECK (rounded_off BETWEEN 0 AND amount);
