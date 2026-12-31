-- Ngăn tiền, ca, thu và hoàn tiền mặt (docs/specs/PAY-1).
CREATE TABLE cash_drawer (
  tenant_id uuid    NOT NULL,
  id        uuid    NOT NULL,
  store_id  uuid    NOT NULL,
  name      text    NOT NULL CHECK (length(name) BETWEEN 1 AND 50),
  active    boolean NOT NULL,
  version   int     NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);

CREATE TABLE cash_shift (
  tenant_id     uuid        NOT NULL,
  id            uuid        NOT NULL,
  store_id      uuid        NOT NULL,
  drawer_id     uuid        NOT NULL,
  cashier_id    uuid        NOT NULL,
  business_date date        NOT NULL,
  opening_cash  bigint      NOT NULL CHECK (opening_cash >= 0),
  opened_at     timestamptz NOT NULL,
  counted_cash  bigint      CHECK (counted_cash >= 0),
  expected_cash bigint, -- âm được: chi nhiều hơn có là dấu hiệu cần xem, không phải lỗi dữ liệu
  close_note    text        CHECK (length(close_note) <= 500),
  closed_by     uuid,
  closed_at     timestamptz,
  version       int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK (num_nulls(counted_cash, expected_cash, closed_by, closed_at) IN (0, 4)),
  FOREIGN KEY (tenant_id, store_id)  REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, drawer_id) REFERENCES cash_drawer (tenant_id, id)
);
CREATE UNIQUE INDEX cash_shift_drawer ON cash_shift (tenant_id, drawer_id) WHERE closed_at IS NULL;
CREATE UNIQUE INDEX cash_shift_cashier ON cash_shift (tenant_id, store_id, cashier_id)
  WHERE closed_at IS NULL;
CREATE INDEX cash_shift_day ON cash_shift (tenant_id, store_id, business_date);

CREATE TABLE cash_movement (
  tenant_id  uuid        NOT NULL,
  id         uuid        NOT NULL,
  store_id   uuid        NOT NULL,
  shift_id   uuid        NOT NULL,
  kind       text        NOT NULL CHECK (kind IN ('PAY_IN', 'PAY_OUT', 'SAFE_DROP')),
  amount     bigint      NOT NULL CHECK (amount > 0),
  reason     text        NOT NULL CHECK (length(reason) BETWEEN 1 AND 200),
  status     text        NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  created_by uuid        NOT NULL,
  created_at timestamptz NOT NULL,
  decided_by uuid,
  decided_at timestamptz,
  version    int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK ((status = 'PENDING') = (decided_by IS NULL)),
  CHECK ((decided_by IS NULL) = (decided_at IS NULL)),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, shift_id) REFERENCES cash_shift (tenant_id, id)
);
CREATE INDEX cash_movement_shift ON cash_movement (tenant_id, shift_id);
CREATE INDEX cash_movement_pending ON cash_movement (tenant_id, store_id) WHERE status = 'PENDING';

-- Chỉ có tiền mặt. Chuyển khoản thêm sau, và chỉ được ghi từ tín hiệu ngân hàng.
CREATE TABLE payment (
  tenant_id  uuid        NOT NULL,
  id         uuid        NOT NULL,
  store_id   uuid        NOT NULL,
  order_id   uuid        NOT NULL,
  shift_id   uuid        NOT NULL,
  method     text        NOT NULL CHECK (method = 'CASH'),
  amount     bigint      NOT NULL CHECK (amount > 0),
  tendered   bigint      NOT NULL CHECK (tendered >= amount),
  created_by uuid        NOT NULL,
  created_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id),
  FOREIGN KEY (tenant_id, shift_id) REFERENCES cash_shift (tenant_id, id)
);
CREATE INDEX payment_order ON payment (tenant_id, order_id);
CREATE INDEX payment_shift ON payment (tenant_id, shift_id);

CREATE TABLE refund (
  tenant_id    uuid        NOT NULL,
  id           uuid        NOT NULL,
  store_id     uuid        NOT NULL,
  order_id     uuid        NOT NULL,
  payment_id   uuid        NOT NULL,
  shift_id     uuid        NOT NULL, -- ca của người xin: tiền ra từ ngăn đó
  amount       bigint      NOT NULL CHECK (amount > 0),
  reason       text        NOT NULL CHECK (length(reason) BETWEEN 1 AND 200),
  status       text        NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  requested_by uuid        NOT NULL,
  requested_at timestamptz NOT NULL,
  decided_by   uuid,
  decided_at   timestamptz,
  version      int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK ((status = 'PENDING') = (decided_by IS NULL)),
  CHECK ((decided_by IS NULL) = (decided_at IS NULL)),
  FOREIGN KEY (tenant_id, store_id)   REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id)   REFERENCES sales_order (tenant_id, id),
  FOREIGN KEY (tenant_id, payment_id) REFERENCES payment (tenant_id, id),
  FOREIGN KEY (tenant_id, shift_id)   REFERENCES cash_shift (tenant_id, id)
);
CREATE INDEX refund_payment ON refund (tenant_id, payment_id);
CREATE INDEX refund_shift ON refund (tenant_id, shift_id);
CREATE INDEX refund_pending ON refund (tenant_id, store_id) WHERE status = 'PENDING';

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['cash_drawer', 'cash_shift', 'cash_movement', 'payment', 'refund'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE ON cash_drawer TO omnistock_app;
GRANT SELECT, INSERT, UPDATE (counted_cash, expected_cash, close_note, closed_by, closed_at, version)
  ON cash_shift TO omnistock_app;
GRANT SELECT, INSERT, UPDATE (status, decided_by, decided_at, version)
  ON cash_movement, refund TO omnistock_app;
GRANT SELECT, INSERT ON payment TO omnistock_app; -- không UPDATE/DELETE
