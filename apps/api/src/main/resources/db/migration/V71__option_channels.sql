-- Tùy chọn không bán ở một số kênh (docs/specs/CHN-0, quy tắc 18). Trống: bán ở mọi kênh.
ALTER TABLE menu_option
  ADD COLUMN not_sold_on text[] NOT NULL DEFAULT '{}'
    CHECK (not_sold_on <@ '{DIRECT,QR,WEB,ZALO,FACEBOOK,SHOPEE,TIKTOK_SHOP,LAZADA,GRABFOOD,SHOPEEFOOD}');
