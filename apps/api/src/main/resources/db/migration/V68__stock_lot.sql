-- Số lô của nhà sản xuất, để tìm lại khi có thu hồi (docs/specs/INV-12). Không cấp quyền sửa.
ALTER TABLE stock_document_line
  ADD COLUMN lot text CHECK (char_length(lot) BETWEEN 1 AND 40),
  ADD CHECK (lot IS NULL OR expires_on IS NOT NULL);

ALTER TABLE stock_batch ADD COLUMN lot text CHECK (char_length(lot) BETWEEN 1 AND 40);
CREATE INDEX stock_batch_with_lot ON stock_batch (tenant_id, lot) WHERE lot IS NOT NULL;
