-- Phí dịch vụ của đơn tại bàn (docs/specs/DIN-5).
ALTER TABLE sales_order
  ADD COLUMN service_percent int    NOT NULL DEFAULT 0 CHECK (service_percent BETWEEN 0 AND 30),
  ADD COLUMN service_fee     bigint NOT NULL DEFAULT 0 CHECK (service_fee >= 0);

CREATE TABLE service_charge (
  tenant_id uuid NOT NULL,
  store_id  uuid NOT NULL,
  percent   int  NOT NULL CHECK (percent BETWEEN 0 AND 30),
  version   int  NOT NULL,
  PRIMARY KEY (tenant_id, store_id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);
ALTER TABLE service_charge ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_charge FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON service_charge
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT, UPDATE (percent, version) ON service_charge TO omnistock_app;
