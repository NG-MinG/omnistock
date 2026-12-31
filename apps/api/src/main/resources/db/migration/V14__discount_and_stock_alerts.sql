-- Luật R9, R10 (docs/specs/RSK-2). STOCK_LOSS: subject_id là nguyên liệu, amount là số lượng mất
-- theo đơn vị của nó, usual là tỷ lệ mất tính bằng phần nghìn.
ALTER TABLE risk_alert DROP CONSTRAINT risk_alert_rule_check;
ALTER TABLE risk_alert ADD CONSTRAINT risk_alert_rule_check CHECK (rule IN
  ('CANCEL_AFTER_BILL', 'CANCEL_RATE', 'CASH_DIFFERENCE', 'DISCOUNT_AFTER_BILL', 'STOCK_LOSS',
   'STAFF_TIP'));
