-- Voucher theo món, theo kênh (docs/specs/CRM-5).
-- Không cấp quyền UPDATE: điều khoản không sửa sau khi tạo.
ALTER TABLE voucher
  ADD COLUMN channels text[] NOT NULL DEFAULT '{}' -- trống: mọi kênh
    CHECK (channels <@ '{DIRECT,WEB,ZALO,FACEBOOK}');

-- Không có dòng nào: giảm trên mọi món.
CREATE TABLE voucher_item (
  tenant_id  uuid NOT NULL DEFAULT current_tenant_id(),
  voucher_id uuid NOT NULL,
  item_id    uuid NOT NULL,
  PRIMARY KEY (tenant_id, voucher_id, item_id),
  FOREIGN KEY (tenant_id, voucher_id) REFERENCES voucher (tenant_id, id),
  FOREIGN KEY (tenant_id, item_id) REFERENCES menu_item (tenant_id, id)
);
ALTER TABLE voucher_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE voucher_item FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON voucher_item
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT ON voucher_item TO omnistock_app;

-- Chụp lúc áp mã. Trống: giảm trên cả bill.
ALTER TABLE order_discount
  ADD COLUMN item_ids uuid[],
  ADD CONSTRAINT order_discount_items
    CHECK (item_ids IS NULL OR (kind = 'VOUCHER' AND cardinality(item_ids) BETWEEN 1 AND 500));
