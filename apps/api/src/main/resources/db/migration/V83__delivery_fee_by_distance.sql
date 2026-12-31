-- Phí giao theo km (docs/specs/ORD-5). Cửa hàng đang có giữ cách tính theo khu vực.
ALTER TABLE web_shop
  ADD COLUMN fee_by text NOT NULL DEFAULT 'ZONE' CHECK (fee_by IN ('ZONE', 'DISTANCE')),
  ADD COLUMN place jsonb, -- vị trí của cửa hàng, không phải của khách
  ADD COLUMN distance_fees jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN free_ship_within_km int CHECK (free_ship_within_km BETWEEN 1 AND 50),
  ADD CONSTRAINT web_shop_distance_ready CHECK (
    fee_by = 'ZONE' OR (place IS NOT NULL AND jsonb_array_length(distance_fees) BETWEEN 1 AND 10));
GRANT UPDATE (fee_by, place, distance_fees, free_ship_within_km) ON web_shop TO omnistock_app;

ALTER TABLE web_order
  ADD COLUMN distance_m int CHECK (distance_m >= 0), -- NULL: theo khu vực, hoặc chưa đo được
  ADD COLUMN address_detail text CHECK (length(address_detail) BETWEEN 1 AND 100),
  ADD CONSTRAINT web_order_distance_delivery CHECK (
    delivery OR (distance_m IS NULL AND address_detail IS NULL));
GRANT UPDATE (address_detail) ON web_order TO omnistock_app; -- để xóa thông tin khách

-- Số lượt hỏi bản đồ mỗi ngày của từng cửa hàng, vì mỗi lượt đều tốn tiền.
CREATE TABLE map_usage (
  tenant_id uuid NOT NULL,
  store_id  uuid NOT NULL,
  day       date NOT NULL,
  calls     int  NOT NULL CHECK (calls > 0),
  PRIMARY KEY (tenant_id, store_id, day),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);
ALTER TABLE map_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE map_usage FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON map_usage
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT, UPDATE (calls) ON map_usage TO omnistock_app;
