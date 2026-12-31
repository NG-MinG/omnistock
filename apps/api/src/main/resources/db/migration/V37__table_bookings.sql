-- Đặt bàn trước (docs/specs/DIN-4).
CREATE TABLE table_booking (
  tenant_id     uuid        NOT NULL,
  id            uuid        NOT NULL,
  store_id      uuid        NOT NULL,
  guest_name    text        NOT NULL CHECK (length(guest_name) BETWEEN 1 AND 100),
  phone         text        CHECK (length(phone) BETWEEN 4 AND 15), -- xong thì chỉ còn 3 số cuối
  guests        int         NOT NULL CHECK (guests BETWEEN 1 AND 500),
  starts_at     timestamptz NOT NULL,
  ends_at       timestamptz NOT NULL,
  business_date date        NOT NULL,
  table_id      uuid,
  note          text        CHECK (length(note) BETWEEN 1 AND 200),
  status        text        NOT NULL CHECK (status IN ('BOOKED', 'SEATED', 'CANCELLED', 'NO_SHOW')),
  reason        text        CHECK (reason IN ('GUEST_CANCELLED', 'SHOP_CANNOT', 'MISTAKE')),
  session_id    uuid,
  created_by    uuid        NOT NULL,
  created_at    timestamptz NOT NULL,
  ended_by      uuid,
  ended_at      timestamptz,
  version       int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, session_id),
  CHECK (ends_at > starts_at),
  CHECK ((status = 'BOOKED') = (ended_at IS NULL)),
  CHECK ((ended_at IS NULL) = (ended_by IS NULL)),
  CHECK ((status = 'SEATED') = (session_id IS NOT NULL)),
  CHECK ((status = 'CANCELLED') = (reason IS NOT NULL)),
  CHECK (status = 'BOOKED' OR phone LIKE '•••%' OR phone IS NULL),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, table_id) REFERENCES dining_table (tenant_id, id),
  FOREIGN KEY (tenant_id, session_id) REFERENCES table_session (tenant_id, id)
);
CREATE INDEX table_booking_day ON table_booking (tenant_id, store_id, business_date);
CREATE INDEX table_booking_waiting ON table_booking (tenant_id, table_id, starts_at)
  WHERE status = 'BOOKED';

ALTER TABLE table_booking ENABLE ROW LEVEL SECURITY;
ALTER TABLE table_booking FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON table_booking
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT, UPDATE (guest_name, phone, guests, starts_at, ends_at, business_date,
  table_id, note, status, reason, session_id, ended_by, ended_at, version)
  ON table_booking TO omnistock_app; -- không DELETE
