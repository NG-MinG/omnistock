-- Hồ sơ khách và khách nợ (docs/specs/PAY-5).
CREATE TABLE customer (
  tenant_id    uuid        NOT NULL,
  id           uuid        NOT NULL,
  name         text        NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  phone        text        CHECK (phone ~ '^0[0-9]{8,10}$'),
  search       text        NOT NULL, -- tên không dấu, chữ thường
  marketing    boolean     NOT NULL,
  credit_limit bigint      NOT NULL CHECK (credit_limit >= 0),
  credit_days  int         NOT NULL CHECK (credit_days BETWEEN 1 AND 365),
  erased_at    timestamptz,
  created_by   uuid        NOT NULL,
  created_at   timestamptz NOT NULL,
  version      int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenant (id),
  CHECK (erased_at IS NULL OR (phone IS NULL AND search = '' AND NOT marketing AND credit_limit = 0))
);
CREATE UNIQUE INDEX customer_phone ON customer (tenant_id, phone) WHERE phone IS NOT NULL;

-- Sổ nợ, chỉ ghi thêm. Dương là nợ thêm, âm là bớt nợ.
CREATE TABLE customer_entry (
  tenant_id     uuid        NOT NULL,
  id            bigint      GENERATED ALWAYS AS IDENTITY,
  customer_id   uuid        NOT NULL,
  store_id      uuid        NOT NULL,
  kind          text        NOT NULL CHECK (kind IN ('CHARGE', 'PAID', 'RETURNED', 'ADJUSTED')),
  amount        bigint      NOT NULL,
  source_id     uuid        NOT NULL, -- lần thu, khoản thu nợ, lần hoàn hoặc lần điều chỉnh
  order_id      uuid,
  note          text        CHECK (length(note) <= 200),
  actor_id      uuid        NOT NULL,
  at            timestamptz NOT NULL,
  business_date date        NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, source_id),
  CHECK (CASE kind WHEN 'CHARGE' THEN amount > 0 WHEN 'ADJUSTED' THEN amount <> 0
         ELSE amount < 0 END),
  CHECK ((kind IN ('CHARGE', 'RETURNED')) = (order_id IS NOT NULL)),
  CHECK (kind <> 'ADJUSTED' OR note IS NOT NULL),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES customer (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id)
);
CREATE INDEX customer_entry_customer ON customer_entry (tenant_id, customer_id, id);

-- Mỗi lần khách đồng ý hoặc rút lại là một dòng, kèm phiên bản văn bản đã đọc cho khách.
CREATE TABLE customer_consent (
  tenant_id    uuid        NOT NULL,
  id           bigint      GENERATED ALWAYS AS IDENTITY,
  customer_id  uuid        NOT NULL,
  purpose      text        NOT NULL CHECK (purpose = 'MARKETING'),
  granted      boolean     NOT NULL,
  text_version text        NOT NULL,
  actor_id     uuid        NOT NULL,
  at           timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES customer (tenant_id, id)
);
CREATE INDEX customer_consent_customer ON customer_consent (tenant_id, customer_id);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['customer', 'customer_entry', 'customer_consent'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;
GRANT SELECT, INSERT, UPDATE (name, phone, search, marketing, credit_limit, credit_days, erased_at, version)
  ON customer TO omnistock_app;
GRANT SELECT, INSERT ON customer_entry, customer_consent TO omnistock_app; -- không UPDATE/DELETE

-- Ghi nợ là một cách trả bill, không phải tiền trong két.
ALTER TABLE payment
  ADD COLUMN customer_id uuid,
  DROP CONSTRAINT payment_method_check,
  ADD CONSTRAINT payment_method_check CHECK (method IN ('CASH', 'CREDIT')),
  ADD CHECK ((method = 'CREDIT') = (customer_id IS NOT NULL)),
  ADD CHECK (method = 'CASH' OR (rounded_off = 0 AND tendered = amount)),
  ADD FOREIGN KEY (tenant_id, customer_id) REFERENCES customer (tenant_id, id);

-- Phần tiền hoàn trừ vào nợ nên không ra khỏi két.
ALTER TABLE refund
  ADD COLUMN to_debt bigint NOT NULL DEFAULT 0,
  ADD CHECK (to_debt >= 0 AND to_debt + rounded_off <= amount);

ALTER TABLE cash_movement
  ADD COLUMN customer_id uuid,
  DROP CONSTRAINT cash_movement_kind_check,
  ADD CONSTRAINT cash_movement_kind_check
    CHECK (kind IN ('PAY_IN', 'PAY_OUT', 'SAFE_DROP', 'DEBT_PAID')),
  ADD CHECK ((kind = 'DEBT_PAID') = (customer_id IS NOT NULL)),
  ADD CHECK (kind <> 'DEBT_PAID' OR status = 'APPROVED'),
  ADD FOREIGN KEY (tenant_id, customer_id) REFERENCES customer (tenant_id, id);
