-- Voucher theo cửa hàng, khung giờ, thứ (docs/specs/CRM-4).
-- Không cấp quyền UPDATE các cột này: điều khoản không sửa sau khi tạo.
ALTER TABLE voucher
  ADD COLUMN from_time time,
  ADD COLUMN to_time   time,
  ADD COLUMN days      int[] NOT NULL DEFAULT '{1,2,3,4,5,6,7}'
    CHECK (cardinality(days) BETWEEN 1 AND 7 AND days <@ '{1,2,3,4,5,6,7}'),
  ADD CONSTRAINT voucher_clock_pair CHECK (num_nulls(from_time, to_time) IN (0, 2)),
  ADD CONSTRAINT voucher_clock_range CHECK (from_time <> to_time);

-- Không có dòng nào: dùng ở mọi cửa hàng.
CREATE TABLE voucher_store (
  tenant_id  uuid NOT NULL DEFAULT current_tenant_id(),
  voucher_id uuid NOT NULL,
  store_id   uuid NOT NULL,
  PRIMARY KEY (tenant_id, voucher_id, store_id),
  FOREIGN KEY (tenant_id, voucher_id) REFERENCES voucher (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);
ALTER TABLE voucher_store ENABLE ROW LEVEL SECURITY;
ALTER TABLE voucher_store FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON voucher_store
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT ON voucher_store TO omnistock_app;
