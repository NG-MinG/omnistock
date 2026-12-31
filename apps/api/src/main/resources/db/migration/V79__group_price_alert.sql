-- Luật R14 (docs/specs/RSK-2). GROUP_PRICE_OFTEN: subject_id là khách, amount là tiền các bill
-- trong ngày rẻ hơn giá thường.
ALTER TABLE risk_alert DROP CONSTRAINT risk_alert_rule_check;
ALTER TABLE risk_alert ADD CONSTRAINT risk_alert_rule_check CHECK (rule IN
  ('CANCEL_AFTER_BILL', 'CANCEL_RATE', 'CASH_DIFFERENCE', 'DISCOUNT_AFTER_BILL', 'STOCK_LOSS',
   'REFUND_WITHOUT_GOODS', 'POINTS_OFTEN', 'STAFF_TIP', 'GUEST_REPORT', 'CLOCK_STOPPED_EARLY',
   'DEPOSIT_ELSEWHERE', 'GROUP_PRICE_OFTEN'));
