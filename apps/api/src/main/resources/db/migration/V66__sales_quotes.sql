-- Báo giá: lời hứa về giá và số lượng, không trừ kho, không ghi doanh thu (docs/specs/ORD-9).
CREATE TABLE sales_quote (
  tenant_id   uuid        NOT NULL,
  id          uuid        NOT NULL,
  store_id    uuid        NOT NULL,
  number      int         NOT NULL CHECK (number > 0),
  title       text        NOT NULL CHECK (length(title) BETWEEN 1 AND 40),
  customer_id uuid,
  note        text        CHECK (length(note) BETWEEN 1 AND 200),
  valid_until date        NOT NULL,
  content     text        NOT NULL, -- băm nội dung, để nhận ra lần gửi lại
  created_by  uuid        NOT NULL,
  created_at  timestamptz NOT NULL,
  closed_by   uuid,
  closed_at   timestamptz,
  version     int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, store_id, id),
  UNIQUE (tenant_id, store_id, number),
  CHECK ((closed_at IS NULL) = (closed_by IS NULL)),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES customer (tenant_id, id)
);

CREATE TABLE sales_quote_line (
  tenant_id  uuid   NOT NULL,
  id         uuid   NOT NULL,
  quote_id   uuid   NOT NULL,
  position   int    NOT NULL CHECK (position BETWEEN 0 AND 99),
  item_id    uuid   NOT NULL,
  name       text   NOT NULL,
  quantity   int    NOT NULL CHECK (quantity BETWEEN 1 AND 99999),
  list_price bigint NOT NULL CHECK (list_price >= 0),
  price      bigint NOT NULL CHECK (price BETWEEN 0 AND list_price),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, quote_id, item_id),
  FOREIGN KEY (tenant_id, quote_id) REFERENCES sales_quote (tenant_id, id),
  FOREIGN KEY (tenant_id, item_id) REFERENCES menu_item (tenant_id, id)
);

-- Số báo giá liên tục theo cửa hàng.
CREATE TABLE sales_quote_number (
  tenant_id uuid NOT NULL DEFAULT current_tenant_id(),
  store_id  uuid NOT NULL,
  last      int  NOT NULL,
  PRIMARY KEY (tenant_id, store_id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['sales_quote', 'sales_quote_line', 'sales_quote_number'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;
GRANT SELECT, INSERT, UPDATE (valid_until, closed_by, closed_at, version) ON sales_quote TO omnistock_app;
GRANT SELECT, INSERT, UPDATE (last) ON sales_quote_number TO omnistock_app;
GRANT SELECT, INSERT ON sales_quote_line TO omnistock_app; -- giá đã hứa không sửa

-- Đơn của một chuyến giao; báo giá phải cùng cửa hàng.
ALTER TABLE sales_order
  ADD COLUMN quote_id uuid,
  ADD FOREIGN KEY (tenant_id, store_id, quote_id) REFERENCES sales_quote (tenant_id, store_id, id);
CREATE INDEX sales_order_quote ON sales_order (tenant_id, quote_id) WHERE quote_id IS NOT NULL;
ALTER TABLE order_line
  ADD COLUMN quote_line_id uuid,
  ADD FOREIGN KEY (tenant_id, quote_line_id) REFERENCES sales_quote_line (tenant_id, id);
CREATE INDEX order_line_quote ON order_line (tenant_id, quote_line_id) WHERE quote_line_id IS NOT NULL;
