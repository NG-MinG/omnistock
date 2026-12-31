-- Luật R12, R13 (docs/specs/RSK-2). CLOCK_STOPPED_EARLY: subject_id là người dừng giờ, amount là
-- tiền giờ ước tính chưa tính. DEPOSIT_ELSEWHERE: subject_id là đơn được trừ cọc.
ALTER TABLE risk_alert DROP CONSTRAINT risk_alert_rule_check;
ALTER TABLE risk_alert ADD CONSTRAINT risk_alert_rule_check CHECK (rule IN
  ('CANCEL_AFTER_BILL', 'CANCEL_RATE', 'CASH_DIFFERENCE', 'DISCOUNT_AFTER_BILL', 'STOCK_LOSS',
   'REFUND_WITHOUT_GOODS', 'POINTS_OFTEN', 'STAFF_TIP', 'GUEST_REPORT', 'CLOCK_STOPPED_EARLY',
   'DEPOSIT_ELSEWHERE'));
CREATE INDEX table_clock_stopped_by ON table_clock (tenant_id, store_id, stopped_by, stopped_at)
  WHERE stopped_at IS NOT NULL;
