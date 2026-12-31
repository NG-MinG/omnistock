-- Tiền cọc (docs/specs/PAY-7-tien-coc): tiền của khách, quán đang giữ.
CREATE TABLE deposit (
  tenant_id  uuid        NOT NULL,
  id         uuid        NOT NULL,
  store_id   uuid        NOT NULL,
  guest_name text        NOT NULL CHECK (length(guest_name) BETWEEN 1 AND 60),
  phone      text        CHECK (phone ~ '^0[0-9]{8,10}$'),
  note       text        CHECK (length(note) BETWEEN 1 AND 200),
  booking_id uuid,
  amount     bigint      NOT NULL CHECK (amount > 0),
  created_by uuid        NOT NULL,
  created_at timestamptz NOT NULL,
  version    int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, booking_id) REFERENCES table_booking (tenant_id, id)
);
CREATE INDEX deposit_store ON deposit (tenant_id, store_id, created_at);
CREATE INDEX deposit_booking ON deposit (tenant_id, booking_id) WHERE booking_id IS NOT NULL;

-- Sổ cọc, chỉ ghi thêm. Dương là nhận vào, âm là bớt số đang giữ.
CREATE TABLE deposit_entry (
  tenant_id  uuid        NOT NULL,
  id         bigint      GENERATED ALWAYS AS IDENTITY,
  store_id   uuid        NOT NULL,
  deposit_id uuid        NOT NULL,
  kind       text        NOT NULL CHECK (kind IN ('TAKEN', 'USED', 'RETURNED', 'RESTORED', 'KEPT')),
  amount     bigint      NOT NULL CHECK (amount <> 0),
  source_id  uuid        NOT NULL, -- khoản tiền vào ra két, hoặc lần thu bill
  order_id   uuid,
  note       text        CHECK (length(note) BETWEEN 1 AND 200),
  actor_id   uuid        NOT NULL,
  at         timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, source_id, kind),
  CHECK ((kind IN ('TAKEN', 'RESTORED')) = (amount > 0)),
  CHECK ((kind = 'USED') = (order_id IS NOT NULL)),
  CHECK (kind <> 'KEPT' OR note IS NOT NULL),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, deposit_id) REFERENCES deposit (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id)
);
CREATE INDEX deposit_entry_deposit ON deposit_entry (tenant_id, deposit_id);
CREATE INDEX deposit_entry_store ON deposit_entry (tenant_id, store_id, at);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['deposit', 'deposit_entry'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;
GRANT SELECT, INSERT, UPDATE (guest_name, phone, note, version) ON deposit TO omnistock_app;
GRANT SELECT, INSERT ON deposit_entry TO omnistock_app; -- không UPDATE/DELETE

ALTER TABLE cash_movement
  ADD COLUMN deposit_id uuid,
  DROP CONSTRAINT cash_movement_kind_check,
  ADD CONSTRAINT cash_movement_kind_check CHECK (kind IN (
    'PAY_IN', 'PAY_OUT', 'SAFE_DROP', 'DEBT_PAID', 'DEPOSIT_IN', 'DEPOSIT_OUT')),
  ADD CHECK ((kind IN ('DEPOSIT_IN', 'DEPOSIT_OUT')) = (deposit_id IS NOT NULL)),
  ADD CHECK (kind <> 'DEPOSIT_IN' OR status = 'APPROVED'),
  ADD FOREIGN KEY (tenant_id, deposit_id) REFERENCES deposit (tenant_id, id);

ALTER TABLE payment
  ADD COLUMN deposit_id uuid,
  DROP CONSTRAINT payment_method_check,
  ADD CONSTRAINT payment_method_check
    CHECK (method IN ('CASH', 'CREDIT', 'CHANNEL', 'DEPOSIT')),
  ADD CHECK ((method = 'DEPOSIT') = (deposit_id IS NOT NULL)),
  ADD FOREIGN KEY (tenant_id, deposit_id) REFERENCES deposit (tenant_id, id);
