-- Trang đặt hàng, giữ hàng, giao tận nơi (docs/specs/ORD-3).
ALTER TABLE membership
  DROP CONSTRAINT membership_role_check,
  ADD CONSTRAINT membership_role_check CHECK (
    role IN ('OWNER', 'MANAGER', 'CASHIER', 'WAITER', 'KITCHEN', 'WAREHOUSE', 'DRIVER'));
ALTER TABLE invitation
  DROP CONSTRAINT invitation_role_check,
  ADD CONSTRAINT invitation_role_check CHECK (
    role IN ('OWNER', 'MANAGER', 'CASHIER', 'WAITER', 'KITCHEN', 'WAREHOUSE', 'DRIVER'));

ALTER TABLE sales_order
  DROP CONSTRAINT sales_order_kind_check,
  ADD CONSTRAINT sales_order_kind_check CHECK (
    kind IN ('DINE_IN', 'TAKEAWAY', 'DELIVERY', 'COUNTER')),
  DROP CONSTRAINT sales_order_channel_check,
  ADD CONSTRAINT sales_order_channel_check CHECK (channel IN (
    'DIRECT', 'WEB', 'ZALO', 'FACEBOOK', 'SHOPEE', 'TIKTOK_SHOP', 'LAZADA', 'GRABFOOD',
    'SHOPEEFOOD'));
ALTER TABLE channel_price
  DROP CONSTRAINT channel_price_channel_check,
  ADD CONSTRAINT channel_price_channel_check CHECK (channel IN (
    'WEB', 'ZALO', 'FACEBOOK', 'SHOPEE', 'TIKTOK_SHOP', 'LAZADA', 'GRABFOOD', 'SHOPEEFOOD'));
ALTER TABLE menu_price_change
  DROP CONSTRAINT menu_price_change_channel_check,
  ADD CONSTRAINT menu_price_change_channel_check CHECK (channel IN (
    'WEB', 'ZALO', 'FACEBOOK', 'SHOPEE', 'TIKTOK_SHOP', 'LAZADA', 'GRABFOOD', 'SHOPEEFOOD'));

-- Hàng khách web đã đặt mà quán chưa soạn. Hết `until` thì tự hết giữ, không cần việc nền.
CREATE TABLE stock_hold (
  tenant_id     uuid        NOT NULL,
  id            uuid        NOT NULL,
  store_id      uuid        NOT NULL,
  order_id      uuid        NOT NULL,
  stock_item_id uuid        NOT NULL,
  quantity      bigint      NOT NULL CHECK (quantity > 0),
  until         timestamptz NOT NULL,
  version       int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, order_id, stock_item_id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, stock_item_id) REFERENCES stock_item (tenant_id, id)
);
CREATE INDEX stock_hold_current ON stock_hold (tenant_id, store_id, stock_item_id, until);

CREATE TABLE web_shop (
  tenant_id      uuid    NOT NULL,
  store_id       uuid    NOT NULL,
  secret         text    NOT NULL CHECK (length(secret) = 22),
  accepting      boolean NOT NULL,
  opens_at       int     NOT NULL CHECK (opens_at BETWEEN 0 AND 1439), -- phút trong ngày
  closes_at      int     NOT NULL CHECK (closes_at BETWEEN 1 AND 1440),
  pickup         boolean NOT NULL,
  delivery       boolean NOT NULL,
  lead_minutes   int     NOT NULL CHECK (lead_minutes BETWEEN 0 AND 1440),
  min_total      bigint  NOT NULL CHECK (min_total BETWEEN 0 AND 1000000000),
  free_ship_from bigint  CHECK (free_ship_from BETWEEN 1 AND 1000000000),
  check_stock    boolean NOT NULL,
  zones          jsonb   NOT NULL,
  version        int     NOT NULL,
  PRIMARY KEY (tenant_id, store_id),
  UNIQUE (tenant_id, secret),
  CHECK (closes_at > opens_at),
  CHECK (pickup OR delivery OR NOT accepting),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);

CREATE TABLE web_order (
  tenant_id    uuid        NOT NULL,
  id           uuid        NOT NULL, -- cũng là mã đơn bán khi bắt đầu làm
  store_id     uuid        NOT NULL,
  guest_hash   text        NOT NULL,
  guest_name   text        CHECK (length(guest_name) BETWEEN 1 AND 60), -- NULL: đã xóa thông tin
  phone        text        NOT NULL CHECK (length(phone) BETWEEN 4 AND 15),
  delivery     boolean     NOT NULL,
  address      text        CHECK (length(address) BETWEEN 1 AND 200),
  zone         text,
  note         text        CHECK (length(note) BETWEEN 1 AND 200),
  lines        jsonb       NOT NULL,
  delivery_fee bigint      NOT NULL CHECK (delivery_fee >= 0),
  total        bigint      NOT NULL CHECK (total >= delivery_fee),
  due_at       timestamptz, -- NULL: càng sớm càng tốt
  status       text        NOT NULL CHECK (status IN ('WAITING', 'ACCEPTED', 'PREPARING',
    'DELIVERING', 'DELIVERED', 'RETURNED', 'DONE', 'REJECTED', 'CANCELLED')),
  reason       text        CHECK (length(reason) BETWEEN 1 AND 200),
  driver_id    uuid,
  placed_at    timestamptz NOT NULL,
  expires_at   timestamptz NOT NULL,
  decided_by   uuid,
  decided_at   timestamptz,
  dispatched_at timestamptz,
  delivered_at timestamptz,
  ended_at     timestamptz,
  version      int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK (delivery OR (delivery_fee = 0 AND zone IS NULL AND driver_id IS NULL)),
  CHECK ((status IN ('DONE', 'REJECTED', 'CANCELLED')) = (ended_at IS NOT NULL)),
  CHECK (status NOT IN ('DELIVERING', 'DELIVERED') OR driver_id IS NOT NULL),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);
CREATE INDEX web_order_store ON web_order (tenant_id, store_id, placed_at);
CREATE INDEX web_order_guest ON web_order (tenant_id, guest_hash, placed_at);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['stock_hold', 'web_shop', 'web_order'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;
GRANT SELECT, INSERT, UPDATE (until, version) ON stock_hold TO omnistock_app;
GRANT SELECT, INSERT, UPDATE (secret, accepting, opens_at, closes_at, pickup, delivery,
  lead_minutes, min_total, free_ship_from, check_stock, zones, version) ON web_shop TO omnistock_app;
GRANT SELECT, INSERT, UPDATE (guest_name, phone, address, note, status, reason, driver_id,
  expires_at, decided_by, decided_at, dispatched_at, delivered_at, ended_at, version)
  ON web_order TO omnistock_app; -- không DELETE
