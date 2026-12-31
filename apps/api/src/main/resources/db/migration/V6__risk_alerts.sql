-- Cảnh báo và báo tin (docs/specs/RSK-2). Không xóa; kết luận một lần.
CREATE TABLE risk_alert (
  tenant_id    uuid        NOT NULL,
  id           uuid        NOT NULL,
  store_id     uuid        NOT NULL,
  rule         text        NOT NULL
    CHECK (rule IN ('CANCEL_AFTER_BILL', 'CANCEL_RATE', 'CASH_DIFFERENCE', 'STAFF_TIP')),
  subject_id   uuid        NOT NULL, -- đơn (R1), người (R2, R3), chính nó (báo tin)
  people       uuid[]      NOT NULL, -- người liên quan; báo tin: người gửi
  amount       bigint      NOT NULL CHECK (amount >= 0),
  hits         int         NOT NULL CHECK (hits >= 0), -- "3" trong "3 trên 5 ca"
  sample       int         NOT NULL CHECK (sample >= hits),
  usual        int         NOT NULL CHECK (usual >= 0), -- phần nghìn, trung vị của cửa hàng (R2)
  message      text        CHECK (length(message) BETWEEN 1 AND 1000),
  named        boolean     NOT NULL,
  raised_at    timestamptz NOT NULL,
  updated_at   timestamptz NOT NULL,
  outcome      text        CHECK (outcome IN ('CONFIRMED', 'FALSE_ALARM', 'UNCLEAR')),
  note         text        CHECK (length(note) <= 500),
  concluded_by uuid,
  concluded_at timestamptz,
  version      int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK ((rule = 'STAFF_TIP') = (message IS NOT NULL)),
  CHECK (num_nulls(outcome, concluded_by, concluded_at) IN (0, 3)),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);
CREATE UNIQUE INDEX risk_alert_open ON risk_alert (tenant_id, store_id, rule, subject_id)
  WHERE outcome IS NULL;
CREATE INDEX risk_alert_store ON risk_alert (tenant_id, store_id, raised_at);

ALTER TABLE risk_alert ENABLE ROW LEVEL SECURITY;
ALTER TABLE risk_alert FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON risk_alert
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());

GRANT SELECT, INSERT, UPDATE (people, amount, hits, sample, usual, updated_at,
  outcome, note, concluded_by, concluded_at, version) ON risk_alert TO omnistock_app;
