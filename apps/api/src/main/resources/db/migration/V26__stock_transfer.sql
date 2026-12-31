-- Chuyển kho hai bước giữa các cửa hàng (docs/specs/INV-7).
CREATE TABLE stock_transfer (
  tenant_id     uuid        NOT NULL,
  id            uuid        NOT NULL,
  from_store_id uuid        NOT NULL,
  to_store_id   uuid        NOT NULL,
  note          text        CHECK (length(note) <= 200),
  status        text        NOT NULL CHECK (status IN ('SENT', 'RECEIVED', 'CANCELLED')),
  sent_by       uuid        NOT NULL,
  sent_at       timestamptz NOT NULL,
  closed_by     uuid,       -- người nhận hoặc người hủy
  closed_at     timestamptz,
  version       int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK (from_store_id <> to_store_id),
  CHECK ((status = 'SENT') = (closed_by IS NULL)),
  CHECK ((closed_by IS NULL) = (closed_at IS NULL)),
  FOREIGN KEY (tenant_id, from_store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, to_store_id) REFERENCES store (tenant_id, id)
);
CREATE INDEX stock_transfer_from ON stock_transfer (tenant_id, from_store_id, sent_at);
CREATE INDEX stock_transfer_to ON stock_transfer (tenant_id, to_store_id, sent_at);

CREATE TABLE stock_transfer_line (
  tenant_id     uuid   NOT NULL DEFAULT current_tenant_id(),
  transfer_id   uuid   NOT NULL,
  position      int    NOT NULL,
  stock_item_id uuid   NOT NULL,
  sent          bigint NOT NULL CHECK (sent > 0),
  unit_cost     bigint CHECK (unit_cost >= 0), -- giá vốn ở kho gửi lúc gửi, phần nghìn đồng
  PRIMARY KEY (tenant_id, transfer_id, position),
  UNIQUE (tenant_id, transfer_id, stock_item_id),
  FOREIGN KEY (tenant_id, transfer_id) REFERENCES stock_transfer (tenant_id, id),
  FOREIGN KEY (tenant_id, stock_item_id) REFERENCES stock_item (tenant_id, id)
);

-- Số thực nhận của dòng cùng vị trí, ghi một lần khi nhận.
CREATE TABLE stock_transfer_receipt (
  tenant_id   uuid   NOT NULL DEFAULT current_tenant_id(),
  transfer_id uuid   NOT NULL,
  position    int    NOT NULL,
  received    bigint NOT NULL CHECK (received >= 0),
  PRIMARY KEY (tenant_id, transfer_id, position),
  FOREIGN KEY (tenant_id, transfer_id, position)
    REFERENCES stock_transfer_line (tenant_id, transfer_id, position)
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['stock_transfer', 'stock_transfer_line',
      'stock_transfer_receipt'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;
GRANT SELECT, INSERT, UPDATE (status, closed_by, closed_at, version) ON stock_transfer
  TO omnistock_app;
GRANT SELECT, INSERT ON stock_transfer_line, stock_transfer_receipt TO omnistock_app;

ALTER TABLE stock_entry
  DROP CONSTRAINT stock_entry_kind_check,
  ADD CONSTRAINT stock_entry_kind_check CHECK (kind IN
    ('SOLD', 'SALE_CANCELLED', 'SALE_RETURNED', 'WRITTEN_OFF', 'USED', 'RETURNED', 'RECEIVED',
     'COUNTED', 'TRANSFERRED_OUT', 'TRANSFERRED_IN', 'TRANSFER_GAP'));
