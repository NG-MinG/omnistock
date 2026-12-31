-- Khách quét QR gọi món (docs/specs/DIN-2).
ALTER TABLE dining_table ADD COLUMN qr_secret text CHECK (length(qr_secret) = 22);
CREATE UNIQUE INDEX dining_table_qr ON dining_table (tenant_id, qr_secret);

-- Trống nghĩa là khách tự gọi, không qua nhân viên nào.
ALTER TABLE order_round ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE order_event ALTER COLUMN actor_id DROP NOT NULL;

CREATE TABLE guest_round (
  tenant_id  uuid        NOT NULL,
  id         uuid        NOT NULL, -- cũng là ID lượt gọi trong đơn khi được nhận
  store_id   uuid        NOT NULL,
  table_id   uuid        NOT NULL,
  session_id uuid,                 -- phiên đang mở lúc gửi, hoặc phiên đã nhận lượt này
  guest_hash text        NOT NULL CHECK (length(guest_hash) = 64),
  lines      jsonb       NOT NULL,
  total      bigint      NOT NULL CHECK (total >= 0),
  status     text        NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  created_at timestamptz NOT NULL,
  decided_by uuid,                 -- trống khi APPROVED: lượt vào thẳng bếp
  decided_at timestamptz,
  version    int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK ((status = 'PENDING') = (decided_at IS NULL)),
  CHECK (status <> 'APPROVED' OR session_id IS NOT NULL),
  CHECK (status <> 'REJECTED' OR decided_by IS NOT NULL),
  FOREIGN KEY (tenant_id, store_id)   REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, table_id)   REFERENCES dining_table (tenant_id, id),
  FOREIGN KEY (tenant_id, session_id) REFERENCES table_session (tenant_id, id)
);
CREATE INDEX guest_round_guest ON guest_round (tenant_id, guest_hash);
CREATE INDEX guest_round_pending ON guest_round (tenant_id, store_id) WHERE status = 'PENDING';

CREATE TABLE table_call (
  tenant_id  uuid        NOT NULL,
  id         uuid        NOT NULL,
  store_id   uuid        NOT NULL,
  session_id uuid        NOT NULL,
  kind       text        NOT NULL CHECK (kind IN ('STAFF', 'BILL')),
  created_at timestamptz NOT NULL,
  done_by    uuid,
  done_at    timestamptz,
  version    int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK ((done_by IS NULL) = (done_at IS NULL)),
  FOREIGN KEY (tenant_id, store_id)   REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, session_id) REFERENCES table_session (tenant_id, id)
);
CREATE UNIQUE INDEX table_call_open ON table_call (tenant_id, session_id, kind) WHERE done_at IS NULL;
CREATE INDEX table_call_store ON table_call (tenant_id, store_id) WHERE done_at IS NULL;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['guest_round', 'table_call'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE (session_id, status, decided_by, decided_at, version)
  ON guest_round TO omnistock_app;
GRANT SELECT, INSERT, UPDATE (done_by, done_at, version) ON table_call TO omnistock_app;
