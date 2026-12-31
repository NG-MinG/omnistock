-- Món nhân viên bán được nhưng khách quét QR không thấy (docs/specs/CHN-0, quy tắc 17). Kênh QR chỉ
-- để ghi mức bán: đơn vẫn là đơn tại quán, giá vẫn là giá tại quán.
ALTER TABLE channel_price
  DROP CONSTRAINT channel_price_channel_check,
  ADD CONSTRAINT channel_price_channel_check CHECK (channel IN (
    'DIRECT', 'QR', 'WEB', 'ZALO', 'FACEBOOK', 'SHOPEE', 'TIKTOK_SHOP', 'LAZADA', 'GRABFOOD',
    'SHOPEEFOOD')),
  DROP CONSTRAINT channel_price_not_at_the_shop,
  ADD CONSTRAINT channel_price_not_at_the_shop
    CHECK (channel NOT IN ('DIRECT', 'QR') OR price IS NULL);

ALTER TABLE store_channel_price
  DROP CONSTRAINT store_channel_price_channel_check,
  ADD CONSTRAINT store_channel_price_channel_check CHECK (channel IN (
    'DIRECT', 'QR', 'WEB', 'ZALO', 'FACEBOOK', 'SHOPEE', 'TIKTOK_SHOP', 'LAZADA', 'GRABFOOD',
    'SHOPEEFOOD')),
  DROP CONSTRAINT store_channel_price_not_at_the_shop,
  ADD CONSTRAINT store_channel_price_not_at_the_shop
    CHECK (channel NOT IN ('DIRECT', 'QR') OR price IS NULL);
