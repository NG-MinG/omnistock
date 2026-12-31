-- Bàn, phiên, đơn, lượt gọi, hủy món (docs/specs/DIN-1). Không xóa dòng nào ở đây.
CREATE TABLE sales_order (
  tenant_id       uuid        NOT NULL,
  id              uuid        NOT NULL,
  store_id        uuid        NOT NULL,
  label           text        NOT NULL CHECK (length(label) BETWEEN 1 AND 100), -- "Bàn 5", cho bếp đọc
  status          text        NOT NULL CHECK (status IN ('OPEN', 'COMPLETED', 'CANCELLED')),
  business_date   date        NOT NULL,
  paid            bigint      NOT NULL CHECK (paid >= 0),
  refunded        bigint      NOT NULL CHECK (refunded BETWEEN 0 AND paid),
  opened_by       uuid        NOT NULL,
  opened_at       timestamptz NOT NULL,
  bill_printed_at timestamptz,
  bill_prints     int         NOT NULL CHECK (bill_prints >= 0),
  closed_at       timestamptz,
  version         int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK ((status = 'OPEN') = (closed_at IS NULL)),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);
CREATE INDEX sales_order_day ON sales_order (tenant_id, store_id, business_date);

CREATE TABLE order_round (
  tenant_id  uuid        NOT NULL,
  id         uuid        NOT NULL,
  order_id   uuid        NOT NULL,
  content    text        NOT NULL, -- băm nội dung client gửi, để nhận ra gửi lại
  created_by uuid        NOT NULL,
  created_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id)
);
CREATE INDEX order_round_order ON order_round (tenant_id, order_id);

CREATE TABLE order_line (
  tenant_id  uuid        NOT NULL,
  id         uuid        NOT NULL,
  order_id   uuid        NOT NULL,
  store_id   uuid        NOT NULL,
  round_id   uuid        NOT NULL,
  position   int         NOT NULL,
  item_id    uuid        NOT NULL,
  name       text        NOT NULL,
  unit_price bigint      NOT NULL CHECK (unit_price >= 0), -- món + tùy chọn, chụp lúc gọi
  quantity   int         NOT NULL CHECK (quantity BETWEEN 1 AND 999),
  note       text        CHECK (length(note) <= 200),
  status     text        NOT NULL CHECK (status IN ('SENT', 'PREPARING', 'READY', 'SERVED', 'VOIDED')),
  wasted     boolean     NOT NULL, -- hủy sau khi đã nấu
  sent_at    timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  version    int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK (NOT wasted OR status = 'VOIDED'),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id),
  FOREIGN KEY (tenant_id, round_id) REFERENCES order_round (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, item_id)  REFERENCES menu_item (tenant_id, id)
);
CREATE INDEX order_line_order ON order_line (tenant_id, order_id);
CREATE INDEX order_line_kitchen ON order_line (tenant_id, store_id, sent_at)
  WHERE status IN ('SENT', 'PREPARING', 'READY');

CREATE TABLE order_line_option (
  tenant_id uuid   NOT NULL DEFAULT current_tenant_id(),
  line_id   uuid   NOT NULL,
  position  int    NOT NULL,
  option_id uuid   NOT NULL,
  name      text   NOT NULL,
  price     bigint NOT NULL CHECK (price >= 0),
  PRIMARY KEY (tenant_id, line_id, position),
  FOREIGN KEY (tenant_id, line_id)   REFERENCES order_line (tenant_id, id),
  FOREIGN KEY (tenant_id, option_id) REFERENCES menu_option (tenant_id, id)
);

CREATE TABLE cancel_request (
  tenant_id    uuid        NOT NULL,
  id           uuid        NOT NULL,
  order_id     uuid        NOT NULL,
  store_id     uuid        NOT NULL,
  line_id      uuid        NOT NULL,
  reason       text        NOT NULL,
  note         text        CHECK (length(note) <= 200),
  status       text        NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  requested_by uuid        NOT NULL,
  requested_at timestamptz NOT NULL,
  decided_by   uuid,
  decided_at   timestamptz,
  version      int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK (reason <> 'OTHER' OR note IS NOT NULL),
  CHECK ((status = 'PENDING') = (decided_by IS NULL)),
  CHECK ((decided_by IS NULL) = (decided_at IS NULL)),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, line_id)  REFERENCES order_line (tenant_id, id)
);
CREATE UNIQUE INDEX cancel_request_pending ON cancel_request (tenant_id, line_id)
  WHERE status = 'PENDING';
CREATE INDEX cancel_request_store ON cancel_request (tenant_id, store_id) WHERE status = 'PENDING';
CREATE INDEX cancel_request_order ON cancel_request (tenant_id, order_id);

-- Diễn biến từng đơn, chỉ ghi thêm.
CREATE TABLE order_event (
  tenant_id   uuid        NOT NULL,
  id          bigint      NOT NULL GENERATED ALWAYS AS IDENTITY,
  order_id    uuid        NOT NULL,
  line_id     uuid,
  actor_id    uuid        NOT NULL,
  kind        text        NOT NULL,
  from_value  text,
  to_value    text,
  occurred_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id),
  FOREIGN KEY (tenant_id, line_id)  REFERENCES order_line (tenant_id, id)
);
CREATE INDEX order_event_order ON order_event (tenant_id, order_id, id);

CREATE TABLE dining_table (
  tenant_id  uuid    NOT NULL,
  id         uuid    NOT NULL,
  store_id   uuid    NOT NULL,
  area       text    NOT NULL CHECK (length(area) BETWEEN 1 AND 50),
  name       text    NOT NULL CHECK (length(name) BETWEEN 1 AND 50),
  position   int     NOT NULL,
  active     boolean NOT NULL,
  version    int     NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);
CREATE UNIQUE INDEX dining_table_name ON dining_table (tenant_id, store_id, lower(name)) WHERE active;

CREATE TABLE table_session (
  tenant_id uuid        NOT NULL,
  id        uuid        NOT NULL,
  store_id  uuid        NOT NULL,
  table_id  uuid        NOT NULL,
  order_id  uuid        NOT NULL,
  opened_by uuid        NOT NULL,
  opened_at timestamptz NOT NULL,
  closed_by uuid,
  closed_at timestamptz,
  version   int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, order_id),
  CHECK ((closed_by IS NULL) = (closed_at IS NULL)),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, table_id) REFERENCES dining_table (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id)
);
CREATE UNIQUE INDEX table_session_open ON table_session (tenant_id, table_id) WHERE closed_at IS NULL;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['sales_order', 'order_round', 'order_line', 'order_line_option',
      'cancel_request', 'order_event', 'dining_table', 'table_session'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE ON sales_order, cancel_request, dining_table, table_session
  TO omnistock_app;
-- Giá và tên đã chụp thì không sửa được nữa, kể cả khi code có lỗi.
GRANT SELECT, INSERT, UPDATE (quantity, status, wasted, updated_at, version) ON order_line
  TO omnistock_app;
GRANT SELECT, INSERT ON order_round, order_line_option, order_event TO omnistock_app;
