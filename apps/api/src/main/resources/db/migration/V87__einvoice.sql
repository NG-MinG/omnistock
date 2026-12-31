-- Yêu cầu xuất hóa đơn và số hóa đơn đã xuất ở nơi khác (docs/specs/EIN-1, đợt 1).
CREATE TABLE invoice_request (
  tenant_id     uuid        NOT NULL REFERENCES tenant (id),
  id            uuid        NOT NULL,
  store_id      uuid        NOT NULL,
  order_id      uuid        NOT NULL,
  business_date date        NOT NULL,
  status        text        NOT NULL CHECK (status IN ('HELD', 'WAITING', 'RECORDED', 'CANCELLED')),
  buyer_kind    text        NOT NULL CHECK (buyer_kind IN ('PERSON', 'COMPANY')),
  buyer_name    text        NOT NULL CHECK (length(buyer_name) BETWEEN 1 AND 200),
  tax_code      text        CHECK (tax_code ~ '^(\d{10}(-\d{3})?|\d{12})$'),
  address       text        CHECK (length(address) BETWEEN 1 AND 300),
  email         text        CHECK (length(email) BETWEEN 3 AND 254),
  customer_id   uuid,
  amount        bigint      CHECK (amount > 0),
  -- Hóa đơn đang có hiệu lực; mọi lần ghi nằm ở invoice_record.
  symbol        text        CHECK (symbol ~ '^[1-9][CK]\d{2}[A-Z]{3}$'),
  number        int         CHECK (number BETWEEN 1 AND 99999999),
  issued_on     date,
  asked_by      uuid,
  asked_device  text,
  asked_at      timestamptz NOT NULL,
  cancelled_by  uuid,
  cancelled_at  timestamptz,
  cancel_reason text        CHECK (length(cancel_reason) BETWEEN 1 AND 200),
  version       int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES customer (tenant_id, id),
  CONSTRAINT invoice_request_asked_by CHECK ((asked_by IS NULL) <> (asked_device IS NULL)),
  CONSTRAINT invoice_request_amount CHECK (status IN ('HELD', 'CANCELLED') OR amount IS NOT NULL),
  CONSTRAINT invoice_request_recorded CHECK (
    (status = 'RECORDED') = (symbol IS NOT NULL)
    AND (symbol IS NULL) = (number IS NULL) AND (symbol IS NULL) = (issued_on IS NULL)),
  CONSTRAINT invoice_number_once UNIQUE (tenant_id, symbol, number)
);
CREATE UNIQUE INDEX invoice_request_once ON invoice_request (tenant_id, order_id)
  WHERE status <> 'CANCELLED';
CREATE INDEX invoice_request_day ON invoice_request (tenant_id, store_id, business_date);
CREATE INDEX invoice_request_customer ON invoice_request (tenant_id, customer_id);
ALTER TABLE invoice_request ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_request FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON invoice_request
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT, UPDATE (
  order_id, business_date, status, buyer_kind, buyer_name, tax_code, address, email, customer_id,
  amount, symbol, number, issued_on, cancelled_by, cancelled_at, cancel_reason, version
) ON invoice_request TO omnistock_app;

-- Chỉ thêm: ghi sai thì có dòng đính chính, dòng cũ vẫn còn.
CREATE TABLE invoice_record (
  tenant_id   uuid        NOT NULL REFERENCES tenant (id),
  id          uuid        NOT NULL,
  request_id  uuid        NOT NULL,
  symbol      text        NOT NULL CHECK (symbol ~ '^[1-9][CK]\d{2}[A-Z]{3}$'),
  number      int         NOT NULL CHECK (number BETWEEN 1 AND 99999999),
  issued_on   date        NOT NULL,
  corrects    uuid,
  reason      text        CHECK (length(reason) BETWEEN 1 AND 200),
  recorded_by uuid        NOT NULL,
  recorded_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, request_id) REFERENCES invoice_request (tenant_id, id),
  FOREIGN KEY (tenant_id, corrects) REFERENCES invoice_record (tenant_id, id),
  CONSTRAINT invoice_record_reason CHECK ((corrects IS NULL) = (reason IS NULL)),
  CONSTRAINT invoice_record_corrected_once UNIQUE NULLS NOT DISTINCT (tenant_id, request_id, corrects)
);
ALTER TABLE invoice_record ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_record FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON invoice_record
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT ON invoice_record TO omnistock_app;

-- Mã QR trên phiếu, để khách tự điền. Chỉ mở đúng một bill.
CREATE TABLE invoice_code (
  tenant_id  uuid        NOT NULL REFERENCES tenant (id),
  order_id   uuid        NOT NULL,
  store_id   uuid        NOT NULL,
  secret     text        NOT NULL CHECK (length(secret) = 22),
  created_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, order_id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  CONSTRAINT invoice_code_secret UNIQUE (tenant_id, secret)
);
ALTER TABLE invoice_code ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_code FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON invoice_code
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT ON invoice_code TO omnistock_app;

-- Thêm việc "Ghi yêu cầu hóa đơn" và "Quản lý hóa đơn".
ALTER TABLE shop_role DROP CONSTRAINT shop_role_denied_check;
ALTER TABLE shop_role ADD CONSTRAINT shop_role_denied_check CHECK (
  denied <@ (
    '{TABLE,ORDER,COUNTER,BILL,SERVED,COOK,GUEST_ROUND,WEB_ORDER,DELIVERED,SEAT,' ||
    'BOOKING,APPOINTMENT,QUOTE,CANCEL_ASK,CANCEL_DECIDE,CLOCK,SHIFT,DAY,DISCOUNT,' ||
    'DISCOUNT_DECIDE,SURCHARGE,RETURN,CASH_MOVE,MONEY_DECIDE,CREDIT,DEBT,DEPOSIT,' ||
    'DEPOSIT_KEEP,DRAWER,PAYOUT,SOLD_OUT,MENU,STORE_PRICE,STOCK_IN,STOCK_OUT,' ||
    'STOCK_VIEW,STOCK_DECIDE,PURCHASE,RECIPE,LOOKUP,CUSTOMERS,REPORTS,ALERTS,STAFF,' ||
    'WORKER_PAY,TABLE_SETUP,WEB_SHOP,PRINT_SETUP,INVOICE_ASK,INVOICE}')::text[]);
