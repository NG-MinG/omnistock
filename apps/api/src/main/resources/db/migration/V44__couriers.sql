-- Đơn vị giao hàng ngoài thu hộ và đối soát (docs/specs/PAY-7-don-vi-giao-hang.md).
CREATE TABLE courier (
  tenant_id  uuid        NOT NULL,
  id         uuid        NOT NULL,
  name       text        NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  phone      text        CHECK (length(phone) BETWEEN 1 AND 20),
  active     boolean     NOT NULL,
  updated_at timestamptz NOT NULL,
  version    int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenant (id)
);
CREATE UNIQUE INDEX courier_name ON courier (tenant_id, lower(name)) WHERE active;
ALTER TABLE courier ENABLE ROW LEVEL SECURITY;
ALTER TABLE courier FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON courier
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT, UPDATE (name, phone, active, updated_at, version) ON courier
  TO omnistock_app; -- không DELETE

ALTER TABLE payment
  DROP CONSTRAINT payment_method_check,
  ADD CONSTRAINT payment_method_check
    CHECK (method IN ('CASH', 'CREDIT', 'CHANNEL', 'DEPOSIT', 'COURIER')),
  ADD COLUMN courier_id   uuid,
  ADD COLUMN courier_code text CHECK (length(courier_code) BETWEEN 3 AND 40),
  ADD CHECK ((method = 'COURIER') = (courier_id IS NOT NULL)),
  ADD CHECK (courier_code IS NULL OR courier_id IS NOT NULL),
  ADD FOREIGN KEY (tenant_id, courier_id) REFERENCES courier (tenant_id, id);
CREATE INDEX payment_courier_code ON payment (tenant_id, courier_id, courier_code)
  WHERE courier_code IS NOT NULL;

-- Sổ giữ tiền hộ dùng chung: mỗi dòng của đúng một sàn hoặc một đơn vị giao hàng.
-- `account` suy ra từ hai cột đó, để đọc và khóa theo một tên.
ALTER TABLE channel_payout
  ALTER COLUMN channel DROP NOT NULL,
  ADD COLUMN courier_id uuid,
  ADD CHECK (num_nonnulls(channel, courier_id) = 1),
  ADD FOREIGN KEY (tenant_id, courier_id) REFERENCES courier (tenant_id, id);
ALTER TABLE channel_entry
  ALTER COLUMN channel DROP NOT NULL,
  ADD COLUMN courier_id uuid,
  ADD COLUMN account text GENERATED ALWAYS AS (coalesce(channel, courier_id::text)) STORED,
  ADD CHECK (num_nonnulls(channel, courier_id) = 1),
  ADD FOREIGN KEY (tenant_id, courier_id) REFERENCES courier (tenant_id, id);
DROP INDEX channel_entry_owed;
CREATE INDEX channel_entry_owed ON channel_entry (tenant_id, store_id, account, order_id);

DO $$
DECLARE c text;
BEGIN
  SELECT conname INTO STRICT c FROM pg_constraint
  WHERE conrelid = 'web_order'::regclass AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%DELIVERING%' AND pg_get_constraintdef(oid) LIKE '%driver_id%';
  EXECUTE format('ALTER TABLE web_order DROP CONSTRAINT %I', c);
END $$;
ALTER TABLE web_order
  ADD COLUMN courier_id   uuid,
  ADD COLUMN courier_code text CHECK (length(courier_code) BETWEEN 3 AND 40),
  ADD CHECK (num_nonnulls(driver_id, courier_id) <= 1),
  ADD CHECK (courier_code IS NULL OR courier_id IS NOT NULL),
  ADD CHECK (delivery OR courier_id IS NULL),
  ADD CHECK (status NOT IN ('DELIVERING', 'DELIVERED')
             OR num_nonnulls(driver_id, courier_id) = 1),
  ADD FOREIGN KEY (tenant_id, courier_id) REFERENCES courier (tenant_id, id);
GRANT UPDATE (courier_id, courier_code) ON web_order TO omnistock_app;
