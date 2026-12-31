-- Nhập đơn từ file sàn: ghép mã hàng, lần nhập, giá kênh lúc nhập (docs/specs/CHN-7). Chỉ thêm.

-- Một mặt hàng trên sàn là hàng nào trong Omnistock. code là khóa máy chủ tự dựng từ mã hoặc tên.
CREATE TABLE channel_item (
  tenant_id uuid NOT NULL,
  channel   text NOT NULL CHECK (channel IN ('SHOPEE', 'TIKTOK_SHOP')),
  code      text NOT NULL CHECK (length(code) BETWEEN 5 AND 600),
  label     text NOT NULL CHECK (length(label) BETWEEN 1 AND 600),
  item_id   uuid NOT NULL,
  quantity  int  NOT NULL CHECK (quantity BETWEEN 1 AND 999), -- "Combo 3 hộp" là 3
  version   int  NOT NULL,
  PRIMARY KEY (tenant_id, channel, code),
  FOREIGN KEY (tenant_id, item_id) REFERENCES menu_item (tenant_id, id)
);

-- Một lần nhập. Số đơn ghi được đếm từ sales_order nên không bao giờ lệch.
CREATE TABLE channel_import (
  tenant_id  uuid        NOT NULL,
  id         uuid        NOT NULL,
  store_id   uuid        NOT NULL,
  channel    text        NOT NULL CHECK (channel IN ('SHOPEE', 'TIKTOK_SHOP')),
  skipped    int         NOT NULL CHECK (skipped >= 0), -- đơn trong file mà người nhập không gửi
  created_by uuid        NOT NULL,
  created_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);

ALTER TABLE sales_order
  ADD COLUMN channel_ordered_at timestamptz, -- lúc khách đặt trên sàn
  ADD COLUMN channel_import_id  uuid,
  ADD CHECK ((channel_ordered_at IS NULL) = (channel_import_id IS NULL)),
  ADD FOREIGN KEY (tenant_id, channel_import_id) REFERENCES channel_import (tenant_id, id);

-- Giá kênh lúc nhập, để so với giá thật trên sàn ở unit_price.
ALTER TABLE order_line ADD COLUMN channel_list_price bigint CHECK (channel_list_price >= 0);

ALTER TABLE channel_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE channel_item FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON channel_item
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
ALTER TABLE channel_import ENABLE ROW LEVEL SECURITY;
ALTER TABLE channel_import FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON channel_import
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());

GRANT SELECT, INSERT, UPDATE (label, item_id, quantity, version) ON channel_item TO omnistock_app;
GRANT SELECT, INSERT ON channel_import TO omnistock_app; -- không UPDATE/DELETE

-- Luật R16. CHANNEL_PRICE_LOW: subject_id là lần nhập, hits là số đơn thấp hơn giá kênh, amount là
-- tổng tiền thấp hơn, usual là mức thấp nhiều nhất (phần nghìn).
ALTER TABLE risk_alert DROP CONSTRAINT risk_alert_rule_check;
ALTER TABLE risk_alert ADD CONSTRAINT risk_alert_rule_check CHECK (rule IN
  ('CANCEL_AFTER_BILL', 'CANCEL_RATE', 'CASH_DIFFERENCE', 'DISCOUNT_AFTER_BILL', 'STOCK_LOSS',
   'REFUND_WITHOUT_GOODS', 'POINTS_OFTEN', 'STAFF_TIP', 'GUEST_REPORT', 'CLOCK_STOPPED_EARLY',
   'DEPOSIT_ELSEWHERE', 'GROUP_PRICE_OFTEN', 'TICKETS_SHORT', 'CHANNEL_PRICE_LOW'));

-- Quyền Nhập đơn từ file sàn (CHANNEL_IMPORT) tắt được ở việc riêng của quán.
ALTER TABLE shop_role DROP CONSTRAINT shop_role_denied_check;
ALTER TABLE shop_role ADD CONSTRAINT shop_role_denied_check CHECK (
  denied <@ (
    '{TABLE,ORDER,COUNTER,BILL,SERVED,COOK,GUEST_ROUND,WEB_ORDER,DELIVERED,SEAT,' ||
    'BOOKING,APPOINTMENT,QUOTE,CANCEL_ASK,CANCEL_DECIDE,CLOCK,BUFFET_EXTEND,SHIFT,DAY,DISCOUNT,' ||
    'DISCOUNT_DECIDE,SURCHARGE,RETURN,CASH_MOVE,MONEY_DECIDE,CREDIT,DEBT,DEPOSIT,' ||
    'DEPOSIT_KEEP,DRAWER,PAYOUT,CHANNEL_IMPORT,SOLD_OUT,MENU,STORE_PRICE,STOCK_IN,STOCK_OUT,' ||
    'STOCK_VIEW,STOCK_DECIDE,PURCHASE,RECIPE,LOOKUP,CUSTOMERS,REPORTS,ALERTS,STAFF,' ||
    'WORKER_PAY,TABLE_SETUP,WEB_SHOP,PRINT_SETUP,INVOICE_ASK,INVOICE}')::text[]);
