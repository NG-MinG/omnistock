-- Hàng hóa, biến thể, mã vạch, bán tại quầy (docs/specs/CAT-1).
CREATE TABLE menu_product (
  tenant_id   uuid        NOT NULL,
  id          uuid        NOT NULL,
  category_id uuid        NOT NULL,
  name        text        NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  description text        CHECK (length(description) <= 500),
  photo_id    uuid,
  position    int         NOT NULL,
  active      boolean     NOT NULL,
  unit        text        NOT NULL CHECK (length(unit) BETWEEN 1 AND 20),
  axes        text[]      NOT NULL CHECK (cardinality(axes) BETWEEN 1 AND 3),
  updated_at  timestamptz NOT NULL,
  version     int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, category_id) REFERENCES menu_category (tenant_id, id)
);

-- Món đang có đều là món phải nấu.
ALTER TABLE menu_item
  ADD COLUMN goods            boolean NOT NULL DEFAULT false,
  ADD COLUMN unit             text CHECK (length(unit) BETWEEN 1 AND 20),
  ADD COLUMN pack_of          uuid,
  ADD COLUMN pack_size        int CHECK (pack_size BETWEEN 2 AND 10000),
  ADD COLUMN product_id       uuid,
  ADD COLUMN variant_values   text[],
  ADD COLUMN variant_position int,
  ADD CHECK (goods = (unit IS NOT NULL)),
  ADD CHECK ((pack_of IS NULL) = (pack_size IS NULL)),
  ADD CHECK (goods OR (pack_of IS NULL AND product_id IS NULL)),
  ADD CHECK ((product_id IS NULL) = (variant_values IS NULL)),
  ADD CHECK ((product_id IS NULL) = (variant_position IS NULL)),
  ADD FOREIGN KEY (tenant_id, pack_of)    REFERENCES menu_item (tenant_id, id),
  ADD FOREIGN KEY (tenant_id, product_id) REFERENCES menu_product (tenant_id, id);

CREATE TABLE menu_barcode (
  tenant_id uuid NOT NULL DEFAULT current_tenant_id(),
  item_id   uuid NOT NULL,
  position  int  NOT NULL,
  code      text NOT NULL CHECK (code ~ '^[!-~]{3,48}$'),
  PRIMARY KEY (tenant_id, item_id, position),
  -- Kiểm lúc commit: đổi chéo mã giữa hai biến thể sẽ trùng tạm thời giữa chừng.
  UNIQUE (tenant_id, code) DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (tenant_id, item_id) REFERENCES menu_item (tenant_id, id)
);

-- Chụp lúc bán: hàng hóa không qua bếp và hủy thì về kho.
ALTER TABLE order_line ADD COLUMN goods boolean NOT NULL DEFAULT false;

ALTER TABLE sales_order
  DROP CONSTRAINT sales_order_kind_check,
  ADD CONSTRAINT sales_order_kind_check CHECK (kind IN ('DINE_IN', 'TAKEAWAY', 'COUNTER'));

-- Tên mục kho lấy theo tên hàng hóa, dài tới 200.
ALTER TABLE stock_item
  DROP CONSTRAINT stock_item_name_check,
  ADD CONSTRAINT stock_item_name_check CHECK (length(name) BETWEEN 1 AND 200);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['menu_product', 'menu_barcode'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE ON menu_product TO omnistock_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON menu_barcode TO omnistock_app;
