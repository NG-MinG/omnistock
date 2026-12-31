-- Giảm giá và món tặng (docs/specs/ORD-7).
ALTER TABLE sales_order ADD COLUMN discount bigint NOT NULL DEFAULT 0 CHECK (discount >= 0);

CREATE TABLE order_discount (
  tenant_id    uuid        NOT NULL,
  id           uuid        NOT NULL,
  order_id     uuid        NOT NULL,
  store_id     uuid        NOT NULL,
  line_id      uuid,       -- có: tặng món này; trống: giảm toàn đơn
  percent      int         CHECK (percent BETWEEN 1 AND 100),
  amount       bigint      CHECK (amount > 0),
  reason       text        NOT NULL,
  note         text        CHECK (length(note) <= 200),
  status       text        NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'REMOVED')),
  requested_by uuid        NOT NULL,
  requested_at timestamptz NOT NULL,
  decided_by   uuid,       -- trùng người xin: trong hạn mức nên có hiệu lực ngay
  decided_at   timestamptz,
  removed_by   uuid,
  removed_at   timestamptz,
  version      int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK (num_nonnulls(line_id, percent, amount) = 1),
  CHECK (reason <> 'OTHER' OR note IS NOT NULL),
  CHECK (status <> 'PENDING' OR decided_by IS NULL),
  CHECK (status NOT IN ('APPROVED', 'REJECTED') OR decided_by IS NOT NULL),
  CHECK ((decided_by IS NULL) = (decided_at IS NULL)),
  CHECK ((status = 'REMOVED') = (removed_by IS NOT NULL)),
  CHECK ((removed_by IS NULL) = (removed_at IS NULL)),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_order (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, line_id)  REFERENCES order_line (tenant_id, id)
);
CREATE UNIQUE INDEX order_discount_whole ON order_discount (tenant_id, order_id)
  WHERE line_id IS NULL AND status IN ('PENDING', 'APPROVED');
CREATE UNIQUE INDEX order_discount_gift ON order_discount (tenant_id, line_id)
  WHERE status = 'PENDING';
CREATE INDEX order_discount_order ON order_discount (tenant_id, order_id);
CREATE INDEX order_discount_store ON order_discount (tenant_id, store_id) WHERE status = 'PENDING';

ALTER TABLE order_line ADD COLUMN gift_id uuid;
ALTER TABLE order_line ADD FOREIGN KEY (tenant_id, gift_id)
  REFERENCES order_discount (tenant_id, id);

-- Cửa hàng chưa có dòng thì dùng mức mặc định trong DiscountPolicy.
CREATE TABLE discount_policy (
  tenant_id       uuid NOT NULL,
  store_id        uuid NOT NULL,
  cashier_percent int  NOT NULL CHECK (cashier_percent BETWEEN 0 AND 100),
  manager_percent int  NOT NULL CHECK (manager_percent BETWEEN 0 AND 100),
  version         int  NOT NULL,
  PRIMARY KEY (tenant_id, store_id),
  CHECK (cashier_percent <= manager_percent),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['order_discount', 'discount_policy'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;

GRANT UPDATE (gift_id) ON order_line TO omnistock_app;
-- Mức giảm, lý do và người xin không sửa được; muốn đổi thì bỏ rồi làm khoản mới.
GRANT SELECT, INSERT, UPDATE (status, decided_by, decided_at, removed_by, removed_at, version)
  ON order_discount TO omnistock_app;
GRANT SELECT, INSERT, UPDATE ON discount_policy TO omnistock_app;
