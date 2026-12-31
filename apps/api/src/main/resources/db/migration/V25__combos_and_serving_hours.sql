-- Combo và giờ bán theo nhóm món (docs/specs/CAT-6).
CREATE TABLE menu_item_part (
  tenant_id uuid NOT NULL DEFAULT current_tenant_id(),
  item_id   uuid NOT NULL,
  position  int  NOT NULL,
  part_id   uuid NOT NULL,
  quantity  int  NOT NULL CHECK (quantity BETWEEN 1 AND 20),
  PRIMARY KEY (tenant_id, item_id, position),
  -- Kiểm lúc commit: đổi thứ tự hai món sẽ trùng tạm thời giữa chừng.
  UNIQUE (tenant_id, item_id, part_id) DEFERRABLE INITIALLY DEFERRED,
  CHECK (part_id <> item_id),
  FOREIGN KEY (tenant_id, item_id) REFERENCES menu_item (tenant_id, id),
  FOREIGN KEY (tenant_id, part_id) REFERENCES menu_item (tenant_id, id)
);
CREATE INDEX menu_item_part_part ON menu_item_part (tenant_id, part_id);
ALTER TABLE menu_item_part ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_item_part FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON menu_item_part
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT, UPDATE, DELETE ON menu_item_part TO omnistock_app;

-- Giờ Việt Nam. serve_to nhỏ hơn serve_from là qua đêm. Ngày: 1 thứ Hai … 7 Chủ nhật.
ALTER TABLE menu_category
  ADD COLUMN serve_from time,
  ADD COLUMN serve_to   time,
  ADD COLUMN serve_days int[],
  ADD CHECK (num_nulls(serve_from, serve_to, serve_days) IN (0, 3)),
  ADD CHECK (serve_from <> serve_to),
  ADD CHECK (cardinality(serve_days) BETWEEN 1 AND 7 AND serve_days <@ '{1,2,3,4,5,6,7}');

-- Tên các món trong combo, chụp lúc gọi.
ALTER TABLE order_line ADD COLUMN parts text[] NOT NULL DEFAULT '{}';
