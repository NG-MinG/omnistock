-- Nhà cung cấp, đặt hàng, công nợ, giá vốn (docs/specs/INV-5).
CREATE TABLE supplier (
  tenant_id  uuid        NOT NULL,
  id         uuid        NOT NULL,
  name       text        NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  phone      text        CHECK (length(phone) <= 20),
  active     boolean     NOT NULL,
  updated_at timestamptz NOT NULL,
  version    int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenant (id)
);
CREATE UNIQUE INDEX supplier_name ON supplier (tenant_id, lower(name)) WHERE active;

CREATE TABLE purchase_order (
  tenant_id   uuid        NOT NULL,
  id          uuid        NOT NULL,
  store_id    uuid        NOT NULL,
  supplier_id uuid        NOT NULL,
  note        text        CHECK (length(note) <= 200),
  status      text        NOT NULL CHECK (status IN ('OPEN', 'RECEIVED', 'CANCELLED')),
  created_by  uuid        NOT NULL,
  created_at  timestamptz NOT NULL,
  version     int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, supplier_id) REFERENCES supplier (tenant_id, id)
);
CREATE INDEX purchase_order_store ON purchase_order (tenant_id, store_id, created_at);

CREATE TABLE purchase_order_line (
  tenant_id     uuid   NOT NULL DEFAULT current_tenant_id(),
  order_id      uuid   NOT NULL,
  position      int    NOT NULL,
  stock_item_id uuid   NOT NULL,
  quantity      bigint NOT NULL CHECK (quantity > 0),
  amount        bigint CHECK (amount >= 0), -- thành tiền dự kiến; trống: chưa biết giá
  PRIMARY KEY (tenant_id, order_id, position),
  UNIQUE (tenant_id, order_id, stock_item_id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES purchase_order (tenant_id, id),
  FOREIGN KEY (tenant_id, stock_item_id) REFERENCES stock_item (tenant_id, id)
);

ALTER TABLE stock_document
  ADD COLUMN supplier_id uuid,
  ADD COLUMN purchase_order_id uuid,
  ADD CHECK (supplier_id IS NULL OR kind = 'RECEIPT' OR reason = 'RETURNED'),
  ADD CHECK (reason <> 'RETURNED' OR supplier_id IS NOT NULL),
  ADD CHECK (purchase_order_id IS NULL OR (kind = 'RECEIPT' AND supplier_id IS NOT NULL)),
  ADD FOREIGN KEY (tenant_id, supplier_id) REFERENCES supplier (tenant_id, id),
  ADD FOREIGN KEY (tenant_id, purchase_order_id) REFERENCES purchase_order (tenant_id, id);
CREATE UNIQUE INDEX stock_document_order ON stock_document (tenant_id, purchase_order_id)
  WHERE purchase_order_id IS NOT NULL;

-- Giá của một phiếu nhập hoặc trả hàng. Ghi sai thì thêm bản mới; bản số lớn nhất có hiệu lực.
CREATE TABLE supplier_bill (
  tenant_id   uuid        NOT NULL,
  id          uuid        NOT NULL,
  store_id    uuid        NOT NULL,
  document_id uuid        NOT NULL,
  revision    int         NOT NULL CHECK (revision >= 0),
  supplier_id uuid,       -- trống: mua ở chợ, trả ngay
  total       bigint      NOT NULL CHECK (total >= 0),
  created_by  uuid        NOT NULL,
  created_at  timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, document_id, revision),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, document_id) REFERENCES stock_document (tenant_id, id),
  FOREIGN KEY (tenant_id, supplier_id) REFERENCES supplier (tenant_id, id)
);
CREATE TABLE supplier_bill_line (
  tenant_id     uuid   NOT NULL DEFAULT current_tenant_id(),
  bill_id       uuid   NOT NULL,
  position      int    NOT NULL,
  stock_item_id uuid   NOT NULL,
  amount        bigint NOT NULL CHECK (amount >= 0),
  PRIMARY KEY (tenant_id, bill_id, position),
  UNIQUE (tenant_id, bill_id, stock_item_id),
  FOREIGN KEY (tenant_id, bill_id) REFERENCES supplier_bill (tenant_id, id),
  FOREIGN KEY (tenant_id, stock_item_id) REFERENCES stock_item (tenant_id, id)
);

-- Sổ công nợ: dương là nợ thêm, âm là bớt nợ. Còn nợ bằng tổng các dòng.
CREATE TABLE supplier_entry (
  tenant_id     uuid        NOT NULL,
  id            bigint      GENERATED ALWAYS AS IDENTITY,
  store_id      uuid        NOT NULL,
  supplier_id   uuid        NOT NULL,
  kind          text        NOT NULL CHECK (kind IN ('BILL', 'RETURN', 'PAYMENT', 'ADJUSTMENT')),
  amount        bigint      NOT NULL CHECK (amount <> 0),
  method        text        CHECK (method IN ('DRAWER', 'CASH', 'TRANSFER')),
  source_id     uuid        NOT NULL, -- bản ghi giá, phiếu chi, hoặc mã do màn hình sinh
  note          text        CHECK (length(note) <= 200),
  actor_id      uuid        NOT NULL,
  at            timestamptz NOT NULL,
  business_date date        NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, source_id, supplier_id),
  CHECK ((kind = 'PAYMENT') = (method IS NOT NULL)),
  CHECK (kind <> 'PAYMENT' OR amount < 0),
  CHECK (kind <> 'ADJUSTMENT' OR note IS NOT NULL),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, supplier_id) REFERENCES supplier (tenant_id, id)
);
CREATE INDEX supplier_entry_ledger ON supplier_entry (tenant_id, store_id, supplier_id, id);

-- Giá vốn: phần nghìn đồng trên một đơn vị nhỏ nhất. Trống là chưa biết, khác với 0.
ALTER TABLE stock_level ADD COLUMN unit_cost bigint CHECK (unit_cost >= 0);
ALTER TABLE stock_entry
  ADD COLUMN unit_cost bigint CHECK (unit_cost >= 0),
  ADD COLUMN menu_item_id uuid, -- món đã bán; chỉ có ở dòng SOLD
  DROP CONSTRAINT stock_entry_kind_check,
  ADD CONSTRAINT stock_entry_kind_check CHECK (kind IN
    ('SOLD', 'SALE_CANCELLED', 'WRITTEN_OFF', 'USED', 'RETURNED', 'RECEIVED', 'COUNTED'));
ALTER TABLE stock_recipe
  ADD COLUMN other_cost bigint NOT NULL DEFAULT 0 CHECK (other_cost >= 0);

ALTER TABLE cash_movement
  ADD COLUMN supplier_id uuid,
  ADD CHECK (supplier_id IS NULL OR kind = 'PAY_OUT'),
  ADD FOREIGN KEY (tenant_id, supplier_id) REFERENCES supplier (tenant_id, id);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['supplier', 'purchase_order', 'purchase_order_line', 'supplier_bill',
      'supplier_bill_line', 'supplier_entry'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE (name, phone, active, updated_at, version) ON supplier TO omnistock_app;
GRANT SELECT, INSERT, UPDATE (status, version) ON purchase_order TO omnistock_app;
GRANT SELECT, INSERT ON purchase_order_line, supplier_bill, supplier_bill_line, supplier_entry
  TO omnistock_app;
GRANT UPDATE (unit_cost) ON stock_level TO omnistock_app;
GRANT UPDATE (other_cost) ON stock_recipe TO omnistock_app;
