-- RSK-3: khách ở bàn báo bill sai. Mỗi lượt ngồi một lần, không sửa, không xóa.
CREATE TABLE bill_report (
  tenant_id  uuid        NOT NULL,
  id         uuid        NOT NULL,
  store_id   uuid        NOT NULL,
  session_id uuid        NOT NULL, -- phiên của bàn chính
  order_id   uuid        NOT NULL, -- bill chính
  guest_hash text        NOT NULL CHECK (length(guest_hash) = 64),
  problem    text        NOT NULL
    CHECK (problem IN ('WRONG_TOTAL', 'EXTRA_ITEMS', 'ODD_ACCOUNT', 'OTHER')),
  shown      bigint      NOT NULL CHECK (shown >= 0), -- máy chủ tính lúc báo
  asked      bigint      CHECK (asked >= 0),
  message    text        CHECK (length(message) BETWEEN 1 AND 300),
  created_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, order_id),
  CHECK (problem <> 'OTHER' OR message IS NOT NULL),
  FOREIGN KEY (tenant_id, store_id)   REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, session_id) REFERENCES table_session (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id)   REFERENCES sales_order (tenant_id, id)
);
ALTER TABLE bill_report ENABLE ROW LEVEL SECURITY;
ALTER TABLE bill_report FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON bill_report
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT ON bill_report TO omnistock_app; -- không UPDATE/DELETE

ALTER TABLE risk_alert
  ADD COLUMN problem text CHECK (problem IN ('WRONG_TOTAL', 'EXTRA_ITEMS', 'ODD_ACCOUNT', 'OTHER')),
  ADD COLUMN asked bigint CHECK (asked >= 0),
  ADD CHECK ((rule = 'GUEST_REPORT') = (problem IS NOT NULL)),
  ADD CHECK (asked IS NULL OR rule = 'GUEST_REPORT');
ALTER TABLE risk_alert DROP CONSTRAINT risk_alert_rule_check;
ALTER TABLE risk_alert ADD CONSTRAINT risk_alert_rule_check CHECK (rule IN
  ('CANCEL_AFTER_BILL', 'CANCEL_RATE', 'CASH_DIFFERENCE', 'DISCOUNT_AFTER_BILL', 'STOCK_LOSS',
   'REFUND_WITHOUT_GOODS', 'POINTS_OFTEN', 'STAFF_TIP', 'GUEST_REPORT'));
-- Khách báo thì lời ghi có thể trống.
DO $$
DECLARE c text;
BEGIN
  SELECT conname INTO STRICT c FROM pg_constraint
  WHERE conrelid = 'risk_alert'::regclass AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%STAFF_TIP%message IS NOT NULL%';
  EXECUTE format('ALTER TABLE risk_alert DROP CONSTRAINT %I', c);
END $$;
ALTER TABLE risk_alert ADD CONSTRAINT risk_alert_message_by_rule
  CHECK (rule = 'GUEST_REPORT' OR (rule = 'STAFF_TIP') = (message IS NOT NULL));
