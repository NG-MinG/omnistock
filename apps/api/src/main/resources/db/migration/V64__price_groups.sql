-- Giá theo nhóm khách (docs/specs/CAT-11).
CREATE TABLE price_group (
  tenant_id  uuid        NOT NULL DEFAULT current_tenant_id(),
  id         uuid        NOT NULL,
  name       text        NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
  percent    int         NOT NULL CHECK (percent BETWEEN 0 AND 50),
  active     boolean     NOT NULL,
  created_at timestamptz NOT NULL,
  version    int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenant (id)
);
CREATE UNIQUE INDEX price_group_name ON price_group (tenant_id, lower(name)) WHERE active;

CREATE TABLE price_group_item (
  tenant_id uuid   NOT NULL DEFAULT current_tenant_id(),
  group_id  uuid   NOT NULL,
  item_id   uuid   NOT NULL,
  price     bigint NOT NULL CHECK (price BETWEEN 0 AND 1000000000),
  PRIMARY KEY (tenant_id, group_id, item_id),
  FOREIGN KEY (tenant_id, group_id) REFERENCES price_group (tenant_id, id),
  FOREIGN KEY (tenant_id, item_id) REFERENCES menu_item (tenant_id, id)
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['price_group', 'price_group_item'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;
GRANT SELECT, INSERT, UPDATE ON price_group TO omnistock_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON price_group_item TO omnistock_app;

ALTER TABLE customer
  ADD COLUMN price_group_id uuid,
  ADD FOREIGN KEY (tenant_id, price_group_id) REFERENCES price_group (tenant_id, id),
  ADD CHECK (erased_at IS NULL OR price_group_id IS NULL);
GRANT UPDATE (price_group_id) ON customer TO omnistock_app;

-- buyer_id: khách thu ngân chọn lúc lập đơn. price_group_name chỉ có khi giá nhóm thật sự rẻ hơn.
ALTER TABLE sales_order
  ADD COLUMN buyer_id uuid,
  ADD COLUMN price_group_id uuid,
  ADD COLUMN price_group_name text,
  ADD FOREIGN KEY (tenant_id, buyer_id) REFERENCES customer (tenant_id, id),
  ADD FOREIGN KEY (tenant_id, price_group_id) REFERENCES price_group (tenant_id, id),
  ADD CHECK (price_group_name IS NULL OR price_group_id IS NOT NULL);

-- Mỗi đơn vị rẻ hơn bao nhiêu nhờ giá nhóm, để báo cáo tiền bớt.
ALTER TABLE order_line
  ADD COLUMN group_saved bigint NOT NULL DEFAULT 0 CHECK (group_saved >= 0);
