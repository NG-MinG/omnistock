-- Gộp bàn, tách bill (docs/specs/DIN-1-gop-ban-tach-bill.md).
ALTER TABLE sales_order
  ADD COLUMN main_id     uuid,                       -- bill chính của nhóm; trống: chính nó
  ADD COLUMN bill_no     int  NOT NULL DEFAULT 1 CHECK (bill_no >= 1),
  ADD COLUMN merged_into uuid,                       -- bill đã nhận hết món của đơn này
  ADD FOREIGN KEY (tenant_id, main_id)     REFERENCES sales_order (tenant_id, id),
  ADD FOREIGN KEY (tenant_id, merged_into) REFERENCES sales_order (tenant_id, id),
  ADD CHECK (main_id <> id),
  ADD CHECK (merged_into <> id),
  DROP CONSTRAINT sales_order_status_check,
  ADD CONSTRAINT sales_order_status_check
    CHECK (status IN ('OPEN', 'COMPLETED', 'CANCELLED', 'MERGED')),
  ADD CHECK ((status = 'MERGED') = (merged_into IS NOT NULL)),
  ADD CHECK (status <> 'MERGED' OR paid = refunded);
CREATE INDEX sales_order_main ON sales_order (tenant_id, main_id) WHERE main_id IS NOT NULL;

-- Một lần chuyển món giữa hai bill, chỉ ghi thêm. Từng món nằm ở order_event.
CREATE TABLE bill_move (
  tenant_id  uuid        NOT NULL,
  id         uuid        NOT NULL,
  from_order uuid        NOT NULL,
  to_order   uuid        NOT NULL,
  content    text        NOT NULL, -- băm nội dung client gửi, để nhận ra gửi lại
  created_by uuid        NOT NULL,
  created_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK (from_order <> to_order),
  FOREIGN KEY (tenant_id, from_order) REFERENCES sales_order (tenant_id, id),
  FOREIGN KEY (tenant_id, to_order)   REFERENCES sales_order (tenant_id, id)
);
ALTER TABLE bill_move ENABLE ROW LEVEL SECURITY;
ALTER TABLE bill_move FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON bill_move
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT ON bill_move TO omnistock_app;

-- Bàn gộp vẫn giữ phiên riêng, trỏ tới phiên của bàn chính.
ALTER TABLE table_session
  ADD COLUMN merged_into uuid,
  ALTER COLUMN order_id DROP NOT NULL,
  ADD FOREIGN KEY (tenant_id, merged_into) REFERENCES table_session (tenant_id, id),
  ADD CHECK (merged_into <> id),
  ADD CHECK (order_id IS NOT NULL OR merged_into IS NOT NULL);
CREATE INDEX table_session_merged ON table_session (tenant_id, merged_into)
  WHERE merged_into IS NOT NULL AND closed_at IS NULL;

-- Món và khoản tặng của nó đổi bill được; giá, tên, số giảm vẫn không sửa được.
GRANT UPDATE (order_id) ON order_line TO omnistock_app;
GRANT UPDATE (order_id) ON order_discount TO omnistock_app;
