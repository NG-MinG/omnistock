-- Lịch hẹn theo người làm (docs/specs/SVC-1).
CREATE TABLE service_worker (
  tenant_id uuid    NOT NULL,
  id        uuid    NOT NULL,
  store_id  uuid    NOT NULL,
  name      text    NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  active    boolean NOT NULL,
  version   int     NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, store_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);
CREATE UNIQUE INDEX service_worker_name ON service_worker (tenant_id, store_id, lower(name))
  WHERE active;

CREATE TABLE appointment (
  tenant_id     uuid        NOT NULL,
  id            uuid        NOT NULL,
  store_id      uuid        NOT NULL,
  guest_name    text        NOT NULL CHECK (length(guest_name) BETWEEN 1 AND 100),
  phone         text        CHECK (length(phone) BETWEEN 4 AND 15), -- xong thì chỉ còn 3 số cuối
  starts_at     timestamptz NOT NULL,
  ends_at       timestamptz NOT NULL,
  business_date date        NOT NULL,
  worker_id     uuid,
  note          text        CHECK (length(note) BETWEEN 1 AND 200),
  status        text        NOT NULL CHECK (status IN ('BOOKED', 'ARRIVED', 'CANCELLED', 'NO_SHOW')),
  reason        text        CHECK (reason IN ('GUEST_CANCELLED', 'SHOP_CANNOT', 'MISTAKE')),
  created_by    uuid        NOT NULL,
  created_at    timestamptz NOT NULL,
  ended_by      uuid,
  ended_at      timestamptz,
  version       int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK (ends_at > starts_at),
  CHECK ((status = 'BOOKED') = (ended_at IS NULL)),
  CHECK ((ended_at IS NULL) = (ended_by IS NULL)),
  CHECK ((status = 'CANCELLED') = (reason IS NOT NULL)),
  CHECK (status = 'BOOKED' OR phone LIKE '•••%' OR phone IS NULL),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  -- Người làm phải cùng cửa hàng.
  FOREIGN KEY (tenant_id, store_id, worker_id) REFERENCES service_worker (tenant_id, store_id, id)
);
CREATE INDEX appointment_day ON appointment (tenant_id, store_id, business_date);
CREATE INDEX appointment_waiting ON appointment (tenant_id, worker_id, starts_at)
  WHERE status = 'BOOKED';

CREATE TABLE appointment_service (
  tenant_id      uuid NOT NULL DEFAULT current_tenant_id(),
  appointment_id uuid NOT NULL,
  position       int  NOT NULL CHECK (position BETWEEN 0 AND 9),
  item_id        uuid NOT NULL,
  name           text NOT NULL CHECK (length(name) BETWEEN 1 AND 200),
  PRIMARY KEY (tenant_id, appointment_id, position),
  FOREIGN KEY (tenant_id, appointment_id) REFERENCES appointment (tenant_id, id),
  FOREIGN KEY (tenant_id, item_id) REFERENCES menu_item (tenant_id, id)
);

ALTER TABLE service_worker ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_worker FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON service_worker
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
ALTER TABLE appointment ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointment FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON appointment
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
ALTER TABLE appointment_service ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointment_service FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON appointment_service
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());

GRANT SELECT, INSERT, UPDATE (name, active, version) ON service_worker TO omnistock_app;
GRANT SELECT, INSERT, UPDATE (guest_name, phone, starts_at, ends_at, business_date, worker_id, note,
  status, reason, ended_by, ended_at, version) ON appointment TO omnistock_app; -- không DELETE
-- Đổi dịch vụ của lịch chưa tới là thay cả danh sách.
GRANT SELECT, INSERT, UPDATE (item_id, name), DELETE ON appointment_service TO omnistock_app;
