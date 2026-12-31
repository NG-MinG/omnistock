-- Món nào bán ở kênh nào, cửa hàng nào (docs/specs/CHN-0, quy tắc 12). Chưa có dòng là có bán.
ALTER TABLE channel_price
  DROP CONSTRAINT channel_price_channel_check,
  ADD CONSTRAINT channel_price_channel_check CHECK (channel IN (
    'DIRECT', 'WEB', 'ZALO', 'FACEBOOK', 'SHOPEE', 'TIKTOK_SHOP', 'LAZADA', 'GRABFOOD',
    'SHOPEEFOOD')),
  ADD CONSTRAINT channel_price_not_at_the_shop CHECK (channel <> 'DIRECT' OR price IS NULL),
  ADD COLUMN listed boolean NOT NULL DEFAULT true;

ALTER TABLE store_channel_price
  DROP CONSTRAINT store_channel_price_channel_check,
  ADD CONSTRAINT store_channel_price_channel_check CHECK (channel IN (
    'DIRECT', 'WEB', 'ZALO', 'FACEBOOK', 'SHOPEE', 'TIKTOK_SHOP', 'LAZADA', 'GRABFOOD',
    'SHOPEEFOOD')),
  ADD CONSTRAINT store_channel_price_not_at_the_shop CHECK (channel <> 'DIRECT' OR price IS NULL),
  ADD COLUMN listed boolean; -- NULL = theo mức chung

GRANT UPDATE (listed) ON channel_price, store_channel_price TO omnistock_app;
