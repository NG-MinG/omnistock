-- Hạn dùng của từng đợt hàng (docs/specs/INV-4). Số còn lại được tính từ tồn, không lưu.
ALTER TABLE stock_item ADD COLUMN tracks_expiry boolean NOT NULL DEFAULT false;
GRANT UPDATE (tracks_expiry) ON stock_item TO omnistock_app;

ALTER TABLE stock_document_line
  ADD COLUMN expires_on date CHECK (expires_on BETWEEN '2000-01-01' AND '2100-12-31');

CREATE TABLE stock_batch (
  tenant_id     uuid        NOT NULL,
  id            uuid        NOT NULL,
  store_id      uuid        NOT NULL,
  stock_item_id uuid        NOT NULL,
  expires_on    date        NOT NULL CHECK (expires_on BETWEEN '2000-01-01' AND '2100-12-31'),
  quantity      bigint      NOT NULL CHECK (quantity > 0),
  source_id     uuid,       -- phiếu nhập hoặc phiếu chuyển; trống là ghi riêng
  noted_by      uuid        NOT NULL,
  noted_at      timestamptz NOT NULL,
  removed_by    uuid,
  removed_at    timestamptz,
  version       int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK ((removed_by IS NULL) = (removed_at IS NULL)),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, stock_item_id) REFERENCES stock_item (tenant_id, id)
);
CREATE INDEX stock_batch_in_store
  ON stock_batch (tenant_id, store_id, stock_item_id, expires_on DESC, id DESC)
  WHERE removed_at IS NULL;

ALTER TABLE stock_batch ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_batch FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON stock_batch
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT, UPDATE (removed_by, removed_at, version) ON stock_batch TO omnistock_app;
