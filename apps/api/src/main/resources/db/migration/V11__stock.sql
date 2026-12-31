-- Kho và định lượng (docs/specs/INV-1). Số lượng là số nguyên theo đơn vị nhỏ nhất.
CREATE TABLE stock_item (
  tenant_id  uuid        NOT NULL,
  id         uuid        NOT NULL,
  name       text        NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  unit       text        NOT NULL CHECK (length(unit) BETWEEN 1 AND 20),
  low_at     bigint      NOT NULL CHECK (low_at >= 0), -- 0: không nhắc
  active     boolean     NOT NULL,
  updated_at timestamptz NOT NULL,
  version    int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenant (id)
);
CREATE UNIQUE INDEX stock_item_name ON stock_item (tenant_id, lower(name)) WHERE active;

-- id là món hoặc tùy chọn trong thực đơn; module catalog xác nhận nó có thật.
CREATE TABLE stock_recipe (
  tenant_id  uuid        NOT NULL,
  id         uuid        NOT NULL,
  target     text        NOT NULL CHECK (target IN ('ITEM', 'OPTION')),
  updated_at timestamptz NOT NULL,
  version    int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenant (id)
);
CREATE TABLE stock_recipe_line (
  tenant_id     uuid   NOT NULL DEFAULT current_tenant_id(),
  recipe_id     uuid   NOT NULL,
  position      int    NOT NULL,
  stock_item_id uuid   NOT NULL,
  quantity      bigint NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (tenant_id, recipe_id, position),
  FOREIGN KEY (tenant_id, recipe_id) REFERENCES stock_recipe (tenant_id, id),
  FOREIGN KEY (tenant_id, stock_item_id) REFERENCES stock_item (tenant_id, id)
);

-- Tổng của stock_entry, giữ sẵn để đọc nhanh và làm chỗ khóa. Được âm.
CREATE TABLE stock_level (
  tenant_id     uuid   NOT NULL,
  store_id      uuid   NOT NULL,
  stock_item_id uuid   NOT NULL,
  on_hand       bigint NOT NULL,
  PRIMARY KEY (tenant_id, store_id, stock_item_id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, stock_item_id) REFERENCES stock_item (tenant_id, id)
);

CREATE TABLE stock_document (
  tenant_id  uuid        NOT NULL,
  id         uuid        NOT NULL,
  store_id   uuid        NOT NULL,
  kind       text        NOT NULL CHECK (kind IN ('RECEIPT', 'ISSUE', 'COUNT')),
  reason     text,
  note       text        CHECK (length(note) <= 200),
  status     text        NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  created_by uuid        NOT NULL,
  created_at timestamptz NOT NULL,
  decided_by uuid,       -- trùng người lập: phiếu có hiệu lực ngay
  decided_at timestamptz,
  version    int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK ((kind = 'ISSUE') = (reason IS NOT NULL)),
  CHECK (reason <> 'OTHER' OR note IS NOT NULL),
  CHECK ((status = 'PENDING') = (decided_by IS NULL)),
  CHECK ((decided_by IS NULL) = (decided_at IS NULL)),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);
CREATE INDEX stock_document_store ON stock_document (tenant_id, store_id, created_at);

CREATE TABLE stock_document_line (
  tenant_id     uuid   NOT NULL DEFAULT current_tenant_id(),
  document_id   uuid   NOT NULL,
  position      int    NOT NULL,
  stock_item_id uuid   NOT NULL,
  quantity      bigint NOT NULL CHECK (quantity >= 0),
  book          bigint, -- số sổ lúc gửi phiếu kiểm kê
  PRIMARY KEY (tenant_id, document_id, position),
  UNIQUE (tenant_id, document_id, stock_item_id),
  FOREIGN KEY (tenant_id, document_id) REFERENCES stock_document (tenant_id, id),
  FOREIGN KEY (tenant_id, stock_item_id) REFERENCES stock_item (tenant_id, id)
);

CREATE TABLE stock_entry (
  tenant_id     uuid        NOT NULL,
  id            bigint      GENERATED ALWAYS AS IDENTITY,
  store_id      uuid        NOT NULL,
  stock_item_id uuid        NOT NULL,
  kind          text        NOT NULL CHECK (kind IN
    ('SOLD', 'SALE_CANCELLED', 'WRITTEN_OFF', 'USED', 'RECEIVED', 'COUNTED')),
  quantity      bigint      NOT NULL CHECK (quantity <> 0), -- âm là ra khỏi kho
  source_id     uuid        NOT NULL, -- lượt gọi, yêu cầu hủy món hoặc phiếu kho
  source_line   int         NOT NULL, -- vị trí món trong lượt gọi; phiếu kho: 0
  portions      int         NOT NULL CHECK (portions > 0), -- quantity chia hết cho số này
  actor_id      uuid,                 -- trống: khách tự gọi
  at            timestamptz NOT NULL,
  business_date date        NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, source_id, source_line, stock_item_id, kind),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, stock_item_id) REFERENCES stock_item (tenant_id, id)
);
CREATE INDEX stock_entry_card ON stock_entry (tenant_id, store_id, stock_item_id, id);
CREATE INDEX stock_entry_day ON stock_entry (tenant_id, store_id, business_date);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['stock_item', 'stock_recipe', 'stock_recipe_line', 'stock_level',
      'stock_document', 'stock_document_line', 'stock_entry'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE (name, low_at, active, updated_at, version) ON stock_item TO omnistock_app;
GRANT SELECT, INSERT, UPDATE (updated_at, version) ON stock_recipe TO omnistock_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON stock_recipe_line TO omnistock_app;
GRANT SELECT, INSERT, UPDATE (on_hand) ON stock_level TO omnistock_app;
GRANT SELECT, INSERT, UPDATE (status, decided_by, decided_at, version) ON stock_document TO omnistock_app;
GRANT SELECT, INSERT ON stock_document_line, stock_entry TO omnistock_app;
