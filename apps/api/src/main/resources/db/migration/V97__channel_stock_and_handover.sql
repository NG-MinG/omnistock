-- Tồn theo kênh và hạn bàn giao MVP (docs/specs/CHN-10..12).

ALTER TABLE sales_order
  ADD COLUMN channel_handed_over boolean NOT NULL DEFAULT false;

-- Các dòng giữ hàng có channel khác NULL là lượng khuyến mãi dành riêng cho SKU/kênh.
ALTER TABLE stock_hold
  DROP CONSTRAINT stock_hold_tenant_id_order_id_stock_item_id_key,
  ADD COLUMN channel text CHECK (channel IN ('SHOPEE', 'TIKTOK_SHOP')),
  ADD COLUMN target_item_id uuid,
  ADD COLUMN target_quantity int CHECK (target_quantity > 0),
  ADD CONSTRAINT stock_hold_channel_shape CHECK (
    (channel IS NULL AND target_item_id IS NULL AND target_quantity IS NULL)
    OR (channel IS NOT NULL AND target_item_id IS NOT NULL AND target_quantity IS NOT NULL)),
  ADD FOREIGN KEY (tenant_id, target_item_id) REFERENCES menu_item (tenant_id, id);

CREATE UNIQUE INDEX stock_hold_order_stock_item
  ON stock_hold (tenant_id, order_id, stock_item_id) WHERE channel IS NULL;
CREATE INDEX stock_hold_channel_item
  ON stock_hold (tenant_id, store_id, channel, target_item_id, until)
  WHERE channel IS NOT NULL;

CREATE TABLE channel_stock_buffer (
  tenant_id uuid NOT NULL,
  store_id  uuid NOT NULL,
  channel   text NOT NULL CHECK (channel IN ('SHOPEE', 'TIKTOK_SHOP')),
  quantity  int  NOT NULL CHECK (quantity BETWEEN 0 AND 999),
  version   int  NOT NULL,
  PRIMARY KEY (tenant_id, store_id, channel),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);
ALTER TABLE channel_stock_buffer ENABLE ROW LEVEL SECURITY;
ALTER TABLE channel_stock_buffer FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON channel_stock_buffer
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());

GRANT UPDATE (channel_handed_over) ON sales_order TO omnistock_app;
GRANT SELECT, INSERT, UPDATE (until, quantity, target_quantity, version)
  ON stock_hold TO omnistock_app;
GRANT SELECT, INSERT, UPDATE (quantity, version) ON channel_stock_buffer TO omnistock_app;
