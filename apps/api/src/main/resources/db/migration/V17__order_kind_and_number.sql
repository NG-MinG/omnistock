-- Loại đơn và số đơn trong ngày (docs/specs/ORD-1).
CREATE TABLE order_number (
  tenant_id     uuid NOT NULL DEFAULT current_tenant_id(),
  store_id      uuid NOT NULL,
  business_date date NOT NULL,
  last          int  NOT NULL CHECK (last >= 1), -- số đã cấp gần nhất
  PRIMARY KEY (tenant_id, store_id, business_date),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);

ALTER TABLE sales_order
  ADD COLUMN kind   text NOT NULL DEFAULT 'DINE_IN' CHECK (kind IN ('DINE_IN', 'TAKEAWAY')),
  ADD COLUMN number int CHECK (number >= 1);

-- Đơn cũ của mọi quán: chủ bảng chỉ đi qua được RLS khi không bị ép.
ALTER TABLE sales_order NO FORCE ROW LEVEL SECURITY;
UPDATE sales_order o SET number = n.number
FROM (
  SELECT tenant_id, id, row_number() OVER (
    PARTITION BY tenant_id, store_id, business_date ORDER BY opened_at, id) AS number
  FROM sales_order
) n
WHERE o.tenant_id = n.tenant_id AND o.id = n.id;
INSERT INTO order_number (tenant_id, store_id, business_date, last)
SELECT tenant_id, store_id, business_date, max(number) FROM sales_order GROUP BY 1, 2, 3;
ALTER TABLE sales_order FORCE ROW LEVEL SECURITY;

-- Từ đây nơi tạo đơn phải nói rõ loại và số.
ALTER TABLE sales_order
  ALTER COLUMN kind DROP DEFAULT,
  ALTER COLUMN number SET NOT NULL;
CREATE UNIQUE INDEX sales_order_number
  ON sales_order (tenant_id, store_id, business_date, number);
CREATE INDEX sales_order_open ON sales_order (tenant_id, store_id, opened_at)
  WHERE status = 'OPEN';

ALTER TABLE order_number ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_number FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON order_number
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT, UPDATE (last) ON order_number TO omnistock_app;
