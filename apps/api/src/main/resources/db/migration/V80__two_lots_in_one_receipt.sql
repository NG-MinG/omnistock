-- Một chuyến giao có hai lô cùng hàng (docs/specs/INV-12, quy tắc 4b): hai dòng khác hạn hoặc khác lô.
-- Phiếu xuất, kiểm kê không có hạn nên vẫn mỗi hàng một dòng.
ALTER TABLE stock_document_line
  DROP CONSTRAINT stock_document_line_tenant_id_document_id_stock_item_id_key,
  ADD CONSTRAINT stock_document_line_once
    UNIQUE NULLS NOT DISTINCT (tenant_id, document_id, stock_item_id, expires_on, lot);
