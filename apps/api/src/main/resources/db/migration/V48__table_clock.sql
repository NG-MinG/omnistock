-- Tính tiền bàn theo giờ (docs/specs/DIN-5-tinh-gio.md).
ALTER TABLE dining_table
  ADD COLUMN hourly_rate bigint NOT NULL DEFAULT 0 CHECK (hourly_rate BETWEEN 0 AND 10000000),
  ADD COLUMN minute_step int NOT NULL DEFAULT 1 CHECK (minute_step IN (1, 5, 15, 30, 60));

-- Một dòng là một đoạn giờ ở một bàn. Giá chốt lúc bắt đầu; order_id là bill nhận tiền.
CREATE TABLE table_clock (
  tenant_id   uuid        NOT NULL,
  id          uuid        NOT NULL,
  store_id    uuid        NOT NULL,
  session_id  uuid        NOT NULL,
  table_id    uuid        NOT NULL,
  hourly_rate bigint      NOT NULL CHECK (hourly_rate BETWEEN 1 AND 10000000),
  minute_step int         NOT NULL CHECK (minute_step IN (1, 5, 15, 30, 60)),
  started_at  timestamptz NOT NULL,
  stopped_at  timestamptz,
  stopped_by  uuid,
  -- Đoạn bị cắt vì khách sang bàn khác giá: tính đúng số phút, không làm tròn lên.
  exact       boolean     NOT NULL DEFAULT false,
  minutes     int         NOT NULL DEFAULT 0 CHECK (minutes >= 0),
  amount      bigint      NOT NULL DEFAULT 0 CHECK (amount >= 0),
  order_id    uuid,
  version     int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, session_id) REFERENCES table_session (tenant_id, id),
  FOREIGN KEY (tenant_id, table_id) REFERENCES dining_table (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id),
  CHECK (stopped_at >= started_at),
  CHECK ((stopped_at IS NULL) = (stopped_by IS NULL)),
  CHECK ((stopped_at IS NULL) = (order_id IS NULL)),
  CHECK (stopped_at IS NOT NULL OR (minutes = 0 AND amount = 0))
);
-- Mỗi lượt khách ở một bàn có nhiều nhất một đồng hồ đang chạy.
CREATE UNIQUE INDEX table_clock_running ON table_clock (tenant_id, session_id)
  WHERE stopped_at IS NULL;
CREATE INDEX table_clock_session ON table_clock (tenant_id, session_id, started_at);
ALTER TABLE table_clock ENABLE ROW LEVEL SECURITY;
ALTER TABLE table_clock FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON table_clock
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT,
  UPDATE (table_id, stopped_at, stopped_by, exact, minutes, amount, order_id, version)
  ON table_clock TO omnistock_app;

-- time_charge: tiền giờ đã vào bill. Nằm trong surcharge_due để mọi phép cộng tổng vẫn đúng.
ALTER TABLE sales_order
  ADD COLUMN time_charge bigint NOT NULL DEFAULT 0 CHECK (time_charge >= 0),
  DROP CONSTRAINT sales_order_surcharge_due,
  ADD CONSTRAINT sales_order_surcharge_due
    CHECK (surcharge_due IN (time_charge, time_charge + surcharge));
