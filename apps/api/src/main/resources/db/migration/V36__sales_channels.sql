-- Bán qua sàn, mạng xã hội; sàn thu hộ và đối soát (docs/specs/CHN-0).
ALTER TABLE sales_order
  ADD COLUMN channel      text NOT NULL DEFAULT 'DIRECT' CHECK (channel IN (
    'DIRECT', 'ZALO', 'FACEBOOK', 'SHOPEE', 'TIKTOK_SHOP', 'LAZADA', 'GRABFOOD', 'SHOPEEFOOD')),
  ADD COLUMN channel_code text CHECK (length(channel_code) BETWEEN 3 AND 30),
  ADD CHECK ((channel IN ('SHOPEE', 'TIKTOK_SHOP', 'LAZADA', 'GRABFOOD', 'SHOPEEFOOD'))
             = (channel_code IS NOT NULL)),
  ADD CHECK (channel = 'DIRECT' OR kind <> 'DINE_IN');
ALTER TABLE sales_order ALTER COLUMN channel DROP DEFAULT;

-- Đơn đã hủy thì mã sàn được ghi lại. Mã ngắn của app giao đồ ăn quay vòng theo ngày.
CREATE UNIQUE INDEX sales_order_market_code ON sales_order (tenant_id, channel, channel_code)
  WHERE channel IN ('SHOPEE', 'TIKTOK_SHOP', 'LAZADA') AND status <> 'CANCELLED';
CREATE UNIQUE INDEX sales_order_food_code
  ON sales_order (tenant_id, store_id, channel, channel_code, business_date)
  WHERE channel IN ('GRABFOOD', 'SHOPEEFOOD') AND status <> 'CANCELLED';

-- Giá riêng của một món trên một kênh, chung mọi cửa hàng.
CREATE TABLE channel_price (
  tenant_id uuid   NOT NULL,
  item_id   uuid   NOT NULL,
  channel   text   NOT NULL CHECK (channel IN (
    'ZALO', 'FACEBOOK', 'SHOPEE', 'TIKTOK_SHOP', 'LAZADA', 'GRABFOOD', 'SHOPEEFOOD')),
  price     bigint CHECK (price BETWEEN 0 AND 1000000000), -- NULL = theo giá cửa hàng
  version   int    NOT NULL,
  PRIMARY KEY (tenant_id, item_id, channel),
  FOREIGN KEY (tenant_id, item_id) REFERENCES menu_item (tenant_id, id)
);

DO $$
DECLARE c text;
BEGIN
  SELECT conname INTO STRICT c FROM pg_constraint
  WHERE conrelid = 'menu_price_change'::regclass AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%store_id IS NOT NULL%';
  EXECUTE format('ALTER TABLE menu_price_change DROP CONSTRAINT %I', c);
END $$;
ALTER TABLE menu_price_change
  ADD COLUMN channel text CHECK (channel IN (
    'ZALO', 'FACEBOOK', 'SHOPEE', 'TIKTOK_SHOP', 'LAZADA', 'GRABFOOD', 'SHOPEEFOOD')),
  ADD CHECK (num_nonnulls(store_id, channel) <= 1),
  ADD CHECK (num_nonnulls(store_id, channel) = 1 OR price IS NOT NULL);

-- Sàn thu hộ: bill đủ tiền, két không nhận gì.
DO $$
DECLARE c text;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'payment'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%method%'
  LOOP
    EXECUTE format('ALTER TABLE payment DROP CONSTRAINT %I', c);
  END LOOP;
END $$;
ALTER TABLE payment
  ADD COLUMN channel text CHECK (channel IN (
    'SHOPEE', 'TIKTOK_SHOP', 'LAZADA', 'GRABFOOD', 'SHOPEEFOOD')),
  ADD CONSTRAINT payment_method_check CHECK (method IN ('CASH', 'CREDIT', 'CHANNEL')),
  ADD CHECK ((method = 'CREDIT') = (customer_id IS NOT NULL)),
  ADD CHECK ((method = 'CHANNEL') = (channel IS NOT NULL)),
  ADD CHECK (method = 'CASH' OR (rounded_off = 0 AND tendered = amount));

-- Một lần sàn trả tiền. Ghi sai thì thêm bản ghi ngược dấu, không sửa.
CREATE TABLE channel_payout (
  tenant_id  uuid        NOT NULL,
  id         uuid        NOT NULL,
  store_id   uuid        NOT NULL,
  channel    text        NOT NULL,
  owed       bigint      NOT NULL, -- tổng các đơn, theo sổ của quán
  received   bigint      NOT NULL, -- tiền sàn thật trả
  paid_on    date        NOT NULL,
  note       text        CHECK (length(note) BETWEEN 1 AND 200),
  reverses   uuid,
  created_by uuid        NOT NULL,
  created_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, reverses),
  CHECK (reverses IS NULL OR note IS NOT NULL),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, reverses) REFERENCES channel_payout (tenant_id, id)
);
CREATE INDEX channel_payout_day ON channel_payout (tenant_id, store_id, paid_on);

-- Sổ sàn còn nợ, chỉ ghi thêm. Dương là sàn nợ thêm, âm là bớt nợ.
CREATE TABLE channel_entry (
  tenant_id uuid        NOT NULL,
  id        bigint      GENERATED ALWAYS AS IDENTITY,
  store_id  uuid        NOT NULL,
  channel   text        NOT NULL,
  order_id  uuid        NOT NULL,
  kind      text        NOT NULL CHECK (kind IN ('CHARGE', 'RETURNED', 'SETTLED', 'REVERSED')),
  amount    bigint      NOT NULL CHECK (amount <> 0),
  source_id uuid        NOT NULL, -- lần thu, lần hoàn hoặc lần đối soát
  actor_id  uuid        NOT NULL,
  at        timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, source_id, order_id),
  CHECK (CASE kind WHEN 'CHARGE' THEN amount > 0 WHEN 'RETURNED' THEN amount < 0 ELSE true END),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id)
);
CREATE INDEX channel_entry_owed ON channel_entry (tenant_id, store_id, channel, order_id);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['channel_price', 'channel_payout', 'channel_entry'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;
GRANT SELECT, INSERT, UPDATE (price, version) ON channel_price TO omnistock_app;
GRANT SELECT, INSERT ON channel_payout, channel_entry TO omnistock_app; -- không UPDATE/DELETE
