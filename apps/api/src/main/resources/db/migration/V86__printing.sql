-- Sổ phiếu đã in và mẫu in (docs/specs/PRN-1).
CREATE TABLE print_log (
  tenant_id   uuid        NOT NULL REFERENCES tenant (id),
  id          uuid        NOT NULL,
  store_id    uuid        NOT NULL,
  kind        text        NOT NULL CHECK (kind IN (
    'BILL', 'RECEIPT', 'KITCHEN', 'DELIVERY', 'RETURN', 'CASH_MOVE', 'SHIFT', 'STOCK', 'QUOTE')),
  document_id uuid        NOT NULL,
  order_id    uuid,
  part        text        CHECK (length(part) BETWEEN 1 AND 100),
  number      int         NOT NULL CHECK (number > 0),
  printed_by  uuid        NOT NULL,
  printed_at  timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id),
  CONSTRAINT print_log_number_once
    UNIQUE NULLS NOT DISTINCT (tenant_id, kind, document_id, part, number)
);
CREATE INDEX print_log_latest ON print_log (tenant_id, store_id, printed_at DESC, id DESC);
CREATE INDEX print_log_order ON print_log (tenant_id, order_id);
ALTER TABLE print_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE print_log FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON print_log
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT ON print_log TO omnistock_app;

CREATE TABLE print_template (
  tenant_id uuid   NOT NULL REFERENCES tenant (id),
  id        uuid   NOT NULL,
  store_id  uuid   NOT NULL,
  kind      text   NOT NULL CHECK (kind IN (
    'BILL', 'RECEIPT', 'KITCHEN', 'DELIVERY', 'RETURN', 'CASH_MOVE', 'SHIFT', 'STOCK', 'QUOTE')),
  paper     text   NOT NULL CHECK (paper IN ('MM58', 'MM80', 'A5', 'A4')),
  hidden    text[] NOT NULL CHECK (hidden <@ '{LOGO,ADDRESS,PHONE,CASHIER,CUSTOMER,FOOTER}'::text[]),
  version   int    NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  CONSTRAINT print_template_once UNIQUE (tenant_id, store_id, kind)
);
ALTER TABLE print_template ENABLE ROW LEVEL SECURITY;
ALTER TABLE print_template FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON print_template
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT, UPDATE (paper, hidden, version) ON print_template TO omnistock_app;

-- Thêm việc "Sửa mẫu in".
ALTER TABLE shop_role DROP CONSTRAINT shop_role_denied_check;
ALTER TABLE shop_role ADD CONSTRAINT shop_role_denied_check CHECK (
  denied <@ (
    '{TABLE,ORDER,COUNTER,BILL,SERVED,COOK,GUEST_ROUND,WEB_ORDER,DELIVERED,SEAT,' ||
    'BOOKING,APPOINTMENT,QUOTE,CANCEL_ASK,CANCEL_DECIDE,CLOCK,SHIFT,DAY,DISCOUNT,' ||
    'DISCOUNT_DECIDE,SURCHARGE,RETURN,CASH_MOVE,MONEY_DECIDE,CREDIT,DEBT,DEPOSIT,' ||
    'DEPOSIT_KEEP,DRAWER,PAYOUT,SOLD_OUT,MENU,STORE_PRICE,STOCK_IN,STOCK_OUT,' ||
    'STOCK_VIEW,STOCK_DECIDE,PURCHASE,RECIPE,LOOKUP,CUSTOMERS,REPORTS,ALERTS,STAFF,' ||
    'WORKER_PAY,TABLE_SETUP,WEB_SHOP,PRINT_SETUP}')::text[]);
