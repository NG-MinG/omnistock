-- Mức hoa hồng theo dịch vụ, chốt hoa hồng, ngày nghỉ (docs/specs/SVC-4).
ALTER TABLE service_worker
  ADD COLUMN weekly_off int[] NOT NULL DEFAULT '{}'
    CHECK (weekly_off <@ ARRAY[1, 2, 3, 4, 5, 6, 7] AND cardinality(weekly_off) <= 7),
  ADD COLUMN days_off date[] NOT NULL DEFAULT '{}' CHECK (cardinality(days_off) <= 60);
GRANT UPDATE (weekly_off, days_off) ON service_worker TO omnistock_app;

CREATE TABLE worker_rate (
  tenant_id uuid NOT NULL DEFAULT current_tenant_id(),
  worker_id uuid NOT NULL,
  item_id   uuid NOT NULL,
  percent   int  NOT NULL CHECK (percent BETWEEN 0 AND 100),
  PRIMARY KEY (tenant_id, worker_id, item_id),
  FOREIGN KEY (tenant_id, worker_id) REFERENCES service_worker (tenant_id, id),
  FOREIGN KEY (tenant_id, item_id) REFERENCES menu_item (tenant_id, id)
);

CREATE TABLE worker_payment (
  tenant_id  uuid        NOT NULL,
  id         uuid        NOT NULL,
  store_id   uuid        NOT NULL,
  worker_id  uuid        NOT NULL,
  from_date  date        NOT NULL,
  to_date    date        NOT NULL,
  paid       bigint      NOT NULL, -- khách thực trả cho dịch vụ trong kỳ, đã trừ hoàn
  amount     bigint      NOT NULL CHECK (amount >= 0),
  created_by uuid        NOT NULL,
  created_at timestamptz NOT NULL,
  voided_by  uuid,
  voided_at  timestamptz,
  PRIMARY KEY (tenant_id, id),
  CHECK (to_date >= from_date),
  CHECK ((voided_at IS NULL) = (voided_by IS NULL)),
  FOREIGN KEY (tenant_id, store_id, worker_id) REFERENCES service_worker (tenant_id, store_id, id)
);
-- Hai lần chốt còn hiệu lực không cùng bắt đầu một ngày; phần nối tiếp do dòng người làm giữ khóa.
CREATE UNIQUE INDEX worker_payment_period ON worker_payment (tenant_id, worker_id, from_date)
  WHERE voided_at IS NULL;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['worker_rate', 'worker_payment'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;
GRANT SELECT, INSERT, UPDATE (percent), DELETE ON worker_rate TO omnistock_app;
GRANT SELECT, INSERT, UPDATE (voided_by, voided_at) ON worker_payment TO omnistock_app; -- không DELETE
