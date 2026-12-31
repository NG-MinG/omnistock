-- Ảnh kèm phiếu xuất (docs/specs/INV-1, quy tắc 10).
-- restricted: tệp nằm ở thư mục riêng, đường đọc công khai không tới được.
ALTER TABLE photo ADD COLUMN restricted boolean NOT NULL DEFAULT false;

ALTER TABLE stock_document ADD COLUMN photo_id uuid,
  ADD CHECK (photo_id IS NULL OR kind = 'ISSUE'),
  ADD FOREIGN KEY (tenant_id, photo_id) REFERENCES photo (tenant_id, id);
-- Một ảnh không chứng minh cho hai phiếu.
CREATE UNIQUE INDEX stock_document_photo ON stock_document (tenant_id, photo_id)
  WHERE status <> 'REJECTED';
