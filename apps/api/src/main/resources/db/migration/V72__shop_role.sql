-- Vai trò riêng của quán (docs/specs/TEN-11).
CREATE TABLE shop_role (
  tenant_id  uuid        NOT NULL DEFAULT current_tenant_id() REFERENCES tenant (id),
  id         uuid        NOT NULL,
  name       text        NOT NULL CHECK (length(name) BETWEEN 1 AND 50),
  roles      text[]      NOT NULL CHECK (
    cardinality(roles) BETWEEN 1 AND 5
    AND roles <@ '{MANAGER,CASHIER,WAITER,KITCHEN,WAREHOUSE,DRIVER}'
    AND (cardinality(roles) = 1 OR NOT 'MANAGER' = ANY (roles))),
  denied     text[]      NOT NULL CHECK (
    denied <@ '{DISCOUNT,RETURN,CREDIT,CASH_MOVE,MENU,REPORTS,STAFF}'),
  active     boolean     NOT NULL,
  version    int         NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id)
);
CREATE UNIQUE INDEX shop_role_name ON shop_role (tenant_id, lower(name)) WHERE active;

ALTER TABLE membership
  ADD COLUMN shop_role_id uuid,
  ADD FOREIGN KEY (tenant_id, shop_role_id) REFERENCES shop_role (tenant_id, id);
CREATE INDEX membership_shop_role ON membership (tenant_id, shop_role_id)
  WHERE shop_role_id IS NOT NULL;
ALTER TABLE invitation
  ADD COLUMN shop_role_id uuid,
  ADD FOREIGN KEY (tenant_id, shop_role_id) REFERENCES shop_role (tenant_id, id);

ALTER TABLE shop_role ENABLE ROW LEVEL SECURITY;
ALTER TABLE shop_role FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON shop_role
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
-- Như own_memberships ở V2: chỉ đọc, chỉ khi chưa chọn quán, chỉ vai trò mình đang giữ.
CREATE POLICY own_roles ON shop_role FOR SELECT
  USING (current_tenant_id() IS NULL AND EXISTS (
    SELECT FROM membership m
    WHERE m.tenant_id = shop_role.tenant_id AND m.shop_role_id = shop_role.id
      AND m.user_id = current_user_id()));
GRANT SELECT, INSERT, UPDATE ON shop_role TO omnistock_app;
