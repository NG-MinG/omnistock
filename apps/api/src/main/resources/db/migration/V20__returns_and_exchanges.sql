-- Đổi, trả hàng (docs/specs/ORD-6).
CREATE TABLE order_return (
  tenant_id         uuid        NOT NULL,
  id                uuid        NOT NULL,
  store_id          uuid        NOT NULL,
  order_id          uuid        NOT NULL,
  reason            text        NOT NULL
    CHECK (reason IN ('DEFECTIVE', 'WRONG_ITEM', 'NOT_SUITABLE', 'CHANGED_MIND', 'OTHER')),
  note              text        CHECK (length(note) BETWEEN 1 AND 200),
  amount            bigint      NOT NULL CHECK (amount >= 0), -- 0: chỉ trả món tặng
  content           text        NOT NULL, -- băm nội dung, để nhận ra lần gửi lại
  exchange_order_id uuid,
  status            text        NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  requested_by      uuid        NOT NULL,
  requested_at      timestamptz NOT NULL,
  decided_by        uuid,
  decided_at        timestamptz,
  version           int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, exchange_order_id),
  CHECK (reason <> 'OTHER' OR note IS NOT NULL),
  CHECK ((status = 'PENDING') = (decided_by IS NULL)),
  CHECK ((decided_by IS NULL) = (decided_at IS NULL)),
  FOREIGN KEY (tenant_id, store_id)          REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id)          REFERENCES sales_order (tenant_id, id),
  FOREIGN KEY (tenant_id, exchange_order_id) REFERENCES sales_order (tenant_id, id)
);
CREATE INDEX order_return_order ON order_return (tenant_id, order_id);
CREATE INDEX order_return_pending ON order_return (tenant_id, store_id) WHERE status = 'PENDING';

CREATE TABLE order_return_line (
  tenant_id uuid   NOT NULL DEFAULT current_tenant_id(),
  return_id uuid   NOT NULL,
  position  int    NOT NULL,
  line_id   uuid   NOT NULL,
  quantity  int    NOT NULL CHECK (quantity > 0),
  amount    bigint NOT NULL CHECK (amount >= 0),
  condition text   NOT NULL CHECK (condition IN ('RESELLABLE', 'DAMAGED', 'NOT_RETURNED')),
  PRIMARY KEY (tenant_id, return_id, position),
  UNIQUE (tenant_id, return_id, line_id, condition),
  FOREIGN KEY (tenant_id, return_id) REFERENCES order_return (tenant_id, id),
  FOREIGN KEY (tenant_id, line_id)   REFERENCES order_line (tenant_id, id)
);

-- Mỗi lần hoàn tiền sau khi đơn đã đóng: phần trừ vào doanh thu của ngày hoàn.
CREATE TABLE sales_refund (
  tenant_id     uuid        NOT NULL,
  id            uuid        NOT NULL, -- mã phiếu trả hàng, hoặc mã lần hoàn không kèm hàng
  store_id      uuid        NOT NULL,
  order_id      uuid        NOT NULL,
  amount        bigint      NOT NULL CHECK (amount > 0),
  without_goods bigint      NOT NULL CHECK (without_goods BETWEEN 0 AND amount),
  business_date date        NOT NULL,
  at            timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id)
);
CREATE INDEX sales_refund_day ON sales_refund (tenant_id, store_id, business_date);
CREATE INDEX sales_refund_order ON sales_refund (tenant_id, order_id);

-- Lần hoàn cũ của mọi quán: chủ bảng chỉ đi qua được RLS khi không bị ép.
ALTER TABLE sales_order NO FORCE ROW LEVEL SECURITY;
ALTER TABLE refund NO FORCE ROW LEVEL SECURITY;
INSERT INTO sales_refund (tenant_id, id, store_id, order_id, amount, without_goods, business_date, at)
SELECT r.tenant_id, r.id, r.store_id, r.order_id, r.amount, r.amount,
  ((r.decided_at AT TIME ZONE 'Asia/Ho_Chi_Minh') - interval '4 hours')::date, r.decided_at
FROM refund r JOIN sales_order o ON o.tenant_id = r.tenant_id AND o.id = r.order_id
WHERE r.status = 'APPROVED' AND o.status = 'COMPLETED' AND r.decided_at > o.closed_at;
ALTER TABLE sales_order FORCE ROW LEVEL SECURITY;
ALTER TABLE refund FORCE ROW LEVEL SECURITY;

-- Đơn đổi hàng khóa tới khi phiếu trả được quyết.
ALTER TABLE sales_order ADD COLUMN awaiting_return boolean NOT NULL DEFAULT false,
  ADD CHECK (NOT awaiting_return OR status = 'OPEN');

ALTER TABLE refund ADD COLUMN return_id uuid,
  ADD FOREIGN KEY (tenant_id, return_id) REFERENCES order_return (tenant_id, id);
CREATE INDEX refund_return ON refund (tenant_id, return_id) WHERE return_id IS NOT NULL;
-- Tiền hàng trả được cấn vào đơn đổi.
ALTER TABLE payment ADD COLUMN return_id uuid,
  ADD FOREIGN KEY (tenant_id, return_id) REFERENCES order_return (tenant_id, id);

ALTER TABLE stock_entry
  DROP CONSTRAINT stock_entry_kind_check,
  ADD CONSTRAINT stock_entry_kind_check CHECK (kind IN
    ('SOLD', 'SALE_CANCELLED', 'SALE_RETURNED', 'WRITTEN_OFF', 'USED', 'RETURNED', 'RECEIVED',
     'COUNTED'));

ALTER TABLE risk_alert DROP CONSTRAINT risk_alert_rule_check;
ALTER TABLE risk_alert ADD CONSTRAINT risk_alert_rule_check CHECK (rule IN
  ('CANCEL_AFTER_BILL', 'CANCEL_RATE', 'CASH_DIFFERENCE', 'DISCOUNT_AFTER_BILL', 'STOCK_LOSS',
   'REFUND_WITHOUT_GOODS', 'STAFF_TIP'));

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['order_return', 'order_return_line', 'sales_refund'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE (status, decided_by, decided_at, version) ON order_return
  TO omnistock_app;
GRANT SELECT, INSERT ON order_return_line, sales_refund TO omnistock_app;
