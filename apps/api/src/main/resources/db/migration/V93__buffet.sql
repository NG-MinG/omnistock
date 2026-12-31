-- Vé buffet, đợt 1 (docs/specs/DIN-9). Chỉ thêm.
CREATE TABLE buffet_plan (
  tenant_id          uuid        NOT NULL REFERENCES tenant (id),
  id                 uuid        NOT NULL,
  name               text        NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  minutes            int         CHECK (minutes BETWEEN 30 AND 300), -- trống: không giới hạn giờ
  last_order_minutes int         NOT NULL CHECK (last_order_minutes BETWEEN 0 AND 60),
  active             boolean     NOT NULL,
  created_at         timestamptz NOT NULL,
  updated_at         timestamptz NOT NULL,
  version            int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK (last_order_minutes < minutes)
);

CREATE TABLE buffet_plan_category (
  tenant_id   uuid NOT NULL DEFAULT current_tenant_id(),
  plan_id     uuid NOT NULL,
  category_id uuid NOT NULL,
  PRIMARY KEY (tenant_id, plan_id, category_id),
  FOREIGN KEY (tenant_id, plan_id)     REFERENCES buffet_plan (tenant_id, id),
  FOREIGN KEY (tenant_id, category_id) REFERENCES menu_category (tenant_id, id)
);

-- Món nào là vé của loại nào. Vé bỏ khỏi loại thì chỉ ngừng bán, vẫn mãi là vé.
CREATE TABLE buffet_ticket (
  tenant_id uuid NOT NULL DEFAULT current_tenant_id(),
  plan_id   uuid NOT NULL,
  item_id   uuid NOT NULL,
  PRIMARY KEY (tenant_id, item_id),
  FOREIGN KEY (tenant_id, plan_id) REFERENCES buffet_plan (tenant_id, id),
  FOREIGN KEY (tenant_id, item_id) REFERENCES menu_item (tenant_id, id)
);
CREATE INDEX buffet_ticket_plan ON buffet_ticket (tenant_id, plan_id);

ALTER TABLE menu_category ADD COLUMN ticket_only boolean NOT NULL DEFAULT false;

-- Vé của cả bàn, theo bill chính. Giờ và nhóm món chốt lúc bán vé đầu tiên.
CREATE TABLE order_buffet (
  tenant_id          uuid        NOT NULL,
  order_id           uuid        NOT NULL,
  store_id           uuid        NOT NULL,
  plan_id            uuid        NOT NULL,
  plan_name          text        NOT NULL,
  minutes            int,
  last_order_minutes int         NOT NULL,
  category_ids       uuid[]      NOT NULL,
  ticket_price       bigint      NOT NULL CHECK (ticket_price >= 0), -- vé có tiền rẻ nhất
  started_at         timestamptz NOT NULL,
  ends_at            timestamptz,
  extended_minutes   int         NOT NULL CHECK (extended_minutes BETWEEN 0 AND 120),
  most_guests        int         NOT NULL CHECK (most_guests >= 0),
  sellers            uuid[]      NOT NULL,
  dropped_at         timestamptz, -- đã hủy hết vé, hoặc đã gộp sang bàn khác
  version            int         NOT NULL,
  PRIMARY KEY (tenant_id, order_id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, plan_id)  REFERENCES buffet_plan (tenant_id, id),
  CHECK ((minutes IS NULL) = (ends_at IS NULL))
);

-- Mỗi lần thêm giờ, để gửi lại không thêm hai lần.
CREATE TABLE buffet_extension (
  tenant_id uuid        NOT NULL,
  id        uuid        NOT NULL,
  order_id  uuid        NOT NULL,
  minutes   int         NOT NULL CHECK (minutes BETWEEN 5 AND 60),
  reason    text        NOT NULL CHECK (length(reason) BETWEEN 1 AND 200),
  added_by  uuid        NOT NULL,
  added_at  timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES order_buffet (tenant_id, order_id)
);

-- Có loại vé mà không có giá bán lẻ: chính là vé. Có cả hai: món theo vé.
ALTER TABLE order_line
  ADD COLUMN buffet_plan_id uuid,
  ADD COLUMN list_price     bigint CHECK (list_price >= 0),
  ADD COLUMN replaced       boolean NOT NULL DEFAULT false, -- vé đã đổi sang loại khác
  ADD CHECK (list_price IS NULL OR buffet_plan_id IS NOT NULL),
  ADD CHECK (NOT replaced OR buffet_plan_id IS NOT NULL),
  ADD FOREIGN KEY (tenant_id, buffet_plan_id) REFERENCES buffet_plan (tenant_id, id);

ALTER TABLE buffet_plan ENABLE ROW LEVEL SECURITY;
ALTER TABLE buffet_plan FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON buffet_plan
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
ALTER TABLE buffet_plan_category ENABLE ROW LEVEL SECURITY;
ALTER TABLE buffet_plan_category FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON buffet_plan_category
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
ALTER TABLE buffet_ticket ENABLE ROW LEVEL SECURITY;
ALTER TABLE buffet_ticket FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON buffet_ticket
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
ALTER TABLE order_buffet ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_buffet FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON order_buffet
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
ALTER TABLE buffet_extension ENABLE ROW LEVEL SECURITY;
ALTER TABLE buffet_extension FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON buffet_extension
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());

GRANT SELECT, INSERT, UPDATE ON buffet_plan, order_buffet TO omnistock_app; -- không DELETE
GRANT SELECT, INSERT, DELETE ON buffet_plan_category TO omnistock_app;
GRANT SELECT, INSERT ON buffet_ticket, buffet_extension TO omnistock_app;
GRANT UPDATE (replaced) ON order_line TO omnistock_app;

-- Luật R15 (docs/specs/DIN-9, quy tắc 23). TICKETS_SHORT: subject_id là bill chính, hits là số vé
-- thiếu, sample là số khách cao nhất.
ALTER TABLE risk_alert DROP CONSTRAINT risk_alert_rule_check;
ALTER TABLE risk_alert ADD CONSTRAINT risk_alert_rule_check CHECK (rule IN
  ('CANCEL_AFTER_BILL', 'CANCEL_RATE', 'CASH_DIFFERENCE', 'DISCOUNT_AFTER_BILL', 'STOCK_LOSS',
   'REFUND_WITHOUT_GOODS', 'POINTS_OFTEN', 'STAFF_TIP', 'GUEST_REPORT', 'CLOCK_STOPPED_EARLY',
   'DEPOSIT_ELSEWHERE', 'GROUP_PRICE_OFTEN', 'TICKETS_SHORT'));

-- Quyền Thêm giờ ăn (BUFFET_EXTEND) tắt được ở việc riêng của quán.
ALTER TABLE shop_role DROP CONSTRAINT shop_role_denied_check;
ALTER TABLE shop_role ADD CONSTRAINT shop_role_denied_check CHECK (
  denied <@ (
    '{TABLE,ORDER,COUNTER,BILL,SERVED,COOK,GUEST_ROUND,WEB_ORDER,DELIVERED,SEAT,' ||
    'BOOKING,APPOINTMENT,QUOTE,CANCEL_ASK,CANCEL_DECIDE,CLOCK,BUFFET_EXTEND,SHIFT,DAY,DISCOUNT,' ||
    'DISCOUNT_DECIDE,SURCHARGE,RETURN,CASH_MOVE,MONEY_DECIDE,CREDIT,DEBT,DEPOSIT,' ||
    'DEPOSIT_KEEP,DRAWER,PAYOUT,SOLD_OUT,MENU,STORE_PRICE,STOCK_IN,STOCK_OUT,' ||
    'STOCK_VIEW,STOCK_DECIDE,PURCHASE,RECIPE,LOOKUP,CUSTOMERS,REPORTS,ALERTS,STAFF,' ||
    'WORKER_PAY,TABLE_SETUP,WEB_SHOP,PRINT_SETUP,INVOICE_ASK,INVOICE}')::text[]);
