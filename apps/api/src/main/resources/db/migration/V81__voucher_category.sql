-- Voucher giảm cả nhóm, nhận luôn món thêm sau (docs/specs/CRM-5, quy tắc 1).
CREATE TABLE voucher_category (
  tenant_id   uuid NOT NULL DEFAULT current_tenant_id(),
  voucher_id  uuid NOT NULL,
  category_id uuid NOT NULL,
  PRIMARY KEY (tenant_id, voucher_id, category_id),
  FOREIGN KEY (tenant_id, voucher_id) REFERENCES voucher (tenant_id, id),
  FOREIGN KEY (tenant_id, category_id) REFERENCES menu_category (tenant_id, id)
);
ALTER TABLE voucher_category ENABLE ROW LEVEL SECURITY;
ALTER TABLE voucher_category FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON voucher_category
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT ON voucher_category TO omnistock_app;

-- Danh sách chụp lúc áp mã gồm mọi món của nhóm, nên không còn trần 500.
ALTER TABLE order_discount
  DROP CONSTRAINT order_discount_items,
  ADD CONSTRAINT order_discount_items
    CHECK (item_ids IS NULL OR (kind = 'VOUCHER' AND cardinality(item_ids) >= 1));
