-- Tùy chọn không bán ở một cửa hàng (docs/specs/CHN-0, quy tắc 18b). Khác "hết": không hiện cho ai chọn.
ALTER TABLE store_option ADD COLUMN withheld boolean NOT NULL DEFAULT false;
