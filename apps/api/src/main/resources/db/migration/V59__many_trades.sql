-- Đa ngành: dịch vụ (docs/specs/CAT-9), giá sỉ theo số lượng (CAT-10), ngành cụ thể (TEN-8).
ALTER TABLE menu_item
  ADD COLUMN service boolean NOT NULL DEFAULT false,
  ADD CHECK (NOT service OR (goods AND pack_of IS NULL AND product_id IS NULL));

-- Chụp lúc bán: dịch vụ trả lại thì không có gì về kho.
ALTER TABLE order_line ADD COLUMN service boolean NOT NULL DEFAULT false;

CREATE TABLE menu_item_tier (
  tenant_id     uuid   NOT NULL DEFAULT current_tenant_id(),
  item_id       uuid   NOT NULL,
  position      int    NOT NULL CHECK (position BETWEEN 0 AND 4),
  from_quantity int    NOT NULL CHECK (from_quantity BETWEEN 2 AND 999),
  price         bigint NOT NULL CHECK (price BETWEEN 0 AND 1000000000),
  PRIMARY KEY (tenant_id, item_id, position),
  FOREIGN KEY (tenant_id, item_id) REFERENCES menu_item (tenant_id, id)
);
ALTER TABLE menu_item_tier ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_item_tier FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON menu_item_tier
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT, UPDATE, DELETE ON menu_item_tier TO omnistock_app;

ALTER TABLE tenant
  ADD COLUMN business_line text,
  ADD CONSTRAINT tenant_business_line_fits_trade CHECK (
    business_line IS NULL
    OR trade = 'FOOD'   AND business_line IN ('EATERY', 'CAFE', 'KARAOKE')
    OR trade = 'RETAIL' AND business_line IN (
         'GROCERY', 'FASHION', 'COSMETICS', 'ELECTRONICS', 'MATERIALS', 'SERVICES', 'OTHER')
    OR trade = 'BOTH'   AND business_line = 'MIXED');
