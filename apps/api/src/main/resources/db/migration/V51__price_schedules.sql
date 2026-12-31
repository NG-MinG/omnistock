-- Giá theo lịch (docs/specs/CAT-8). Giờ Việt Nam; to_time nhỏ hơn from_time là qua đêm.
CREATE TABLE price_schedule (
  tenant_id  uuid        NOT NULL REFERENCES tenant (id),
  id         uuid        NOT NULL,
  store_id   uuid, -- trống: mọi cửa hàng
  name       text        NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  percent    int         NOT NULL CHECK (percent BETWEEN -90 AND 100 AND percent <> 0),
  starts_on  date,
  ends_on    date,
  from_time  time,
  to_time    time,
  days       int[]       NOT NULL
    CHECK (cardinality(days) BETWEEN 1 AND 7 AND days <@ '{1,2,3,4,5,6,7}'),
  online     boolean     NOT NULL,
  active     boolean     NOT NULL,
  created_at timestamptz NOT NULL,
  version    int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  CHECK (ends_on >= starts_on),
  CHECK (num_nulls(from_time, to_time) IN (0, 2)),
  CHECK (from_time <> to_time)
);
CREATE INDEX price_schedule_active ON price_schedule (tenant_id) WHERE active;

-- Không có dòng nào: áp cho mọi món.
CREATE TABLE price_schedule_category (
  tenant_id   uuid NOT NULL DEFAULT current_tenant_id(),
  schedule_id uuid NOT NULL,
  category_id uuid NOT NULL,
  PRIMARY KEY (tenant_id, schedule_id, category_id),
  FOREIGN KEY (tenant_id, schedule_id) REFERENCES price_schedule (tenant_id, id),
  FOREIGN KEY (tenant_id, category_id) REFERENCES menu_category (tenant_id, id)
);

ALTER TABLE price_schedule ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_schedule FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON price_schedule
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
ALTER TABLE price_schedule_category ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_schedule_category FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON price_schedule_category
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());

GRANT SELECT, INSERT, UPDATE ON price_schedule TO omnistock_app; -- không DELETE: chỉ tắt
GRANT SELECT, INSERT, DELETE ON price_schedule_category TO omnistock_app;
