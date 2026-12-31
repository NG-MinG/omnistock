-- Số serial và bảo hành (docs/specs/INV-11). Trống: không ghi serial; 0: ghi nhưng không bảo hành.
ALTER TABLE menu_item
  ADD COLUMN warranty_months int CHECK (warranty_months BETWEEN 0 AND 120),
  ADD CHECK (warranty_months IS NULL OR (goods AND NOT service AND pack_of IS NULL));

-- Chụp lúc bán: đổi mức sau đó không đổi hạn của máy đã bán.
ALTER TABLE order_line ADD COLUMN warranty_months int CHECK (warranty_months BETWEEN 0 AND 120);

CREATE TABLE warranty (
  id          uuid        NOT NULL,
  tenant_id   uuid        NOT NULL DEFAULT current_tenant_id(),
  store_id    uuid        NOT NULL,
  order_id    uuid        NOT NULL,
  item_id     uuid        NOT NULL,
  serial      text        NOT NULL CHECK (serial ~ '^[!-~]{3,48}$' AND serial = upper(serial)),
  valid_until date,
  recorded_by uuid        NOT NULL,
  recorded_at timestamptz NOT NULL,
  voided_by   uuid,
  voided_at   timestamptz,
  version     int         NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id),
  FOREIGN KEY (tenant_id, item_id) REFERENCES menu_item (tenant_id, id),
  CHECK (num_nulls(voided_by, voided_at) IN (0, 2))
);
CREATE UNIQUE INDEX warranty_serial_once ON warranty (tenant_id, serial, item_id)
  WHERE voided_at IS NULL;
CREATE INDEX ON warranty (tenant_id, order_id);
ALTER TABLE warranty ENABLE ROW LEVEL SECURITY;
ALTER TABLE warranty FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON warranty
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT ON warranty TO omnistock_app;
GRANT UPDATE (voided_by, voided_at, version) ON warranty TO omnistock_app;
