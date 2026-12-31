-- Giá riêng của một món trên một kênh ở một cửa hàng (docs/specs/CHN-0, quy tắc 5).
CREATE TABLE store_channel_price (
  tenant_id uuid   NOT NULL,
  store_id  uuid   NOT NULL,
  item_id   uuid   NOT NULL,
  channel   text   NOT NULL CHECK (channel IN (
    'WEB', 'ZALO', 'FACEBOOK', 'SHOPEE', 'TIKTOK_SHOP', 'LAZADA', 'GRABFOOD', 'SHOPEEFOOD')),
  price     bigint CHECK (price BETWEEN 0 AND 1000000000), -- NULL = theo giá kênh chung
  version   int    NOT NULL,
  PRIMARY KEY (tenant_id, store_id, item_id, channel),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, item_id) REFERENCES menu_item (tenant_id, id)
);
ALTER TABLE store_channel_price ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_channel_price FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON store_channel_price
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT, UPDATE (price, version) ON store_channel_price TO omnistock_app;

-- Lịch sử giá: một dòng có thể vừa của một cửa hàng vừa của một kênh.
DO $$
DECLARE c text;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'menu_price_change'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%num_nonnulls(store_id, channel)%'
  LOOP
    EXECUTE format('ALTER TABLE menu_price_change DROP CONSTRAINT %I', c);
  END LOOP;
END $$;
ALTER TABLE menu_price_change
  ADD CONSTRAINT menu_price_change_shared_has_price
    CHECK (num_nonnulls(store_id, channel) > 0 OR price IS NOT NULL);
