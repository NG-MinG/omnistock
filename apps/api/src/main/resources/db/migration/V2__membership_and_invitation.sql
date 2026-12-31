-- Quyền của nhân viên nằm ở đây, không nằm trong token (docs/specs/TEN-1).
CREATE FUNCTION current_user_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.user_id', true), '')::uuid
$$;

ALTER TABLE tenant
  ADD COLUMN tax_code text NOT NULL UNIQUE,
  ADD COLUMN status   text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED'));

CREATE TABLE membership (
  tenant_id  uuid        NOT NULL REFERENCES tenant (id),
  user_id    uuid        NOT NULL, -- sub của Keycloak
  email      text        NOT NULL,
  role       text        NOT NULL
    CHECK (role IN ('OWNER', 'MANAGER', 'CASHIER', 'WAITER', 'KITCHEN', 'WAREHOUSE')),
  status     text        NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DISABLED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id)
);
CREATE INDEX membership_user ON membership (user_id); -- "quán của tôi" đọc xuyên tenant

CREATE TABLE membership_store (
  tenant_id uuid NOT NULL,
  user_id   uuid NOT NULL,
  store_id  uuid NOT NULL,
  PRIMARY KEY (tenant_id, user_id, store_id),
  FOREIGN KEY (tenant_id, user_id)  REFERENCES membership (tenant_id, user_id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);

CREATE TABLE invitation (
  tenant_id   uuid        NOT NULL REFERENCES tenant (id),
  id          uuid        NOT NULL,
  email       text        NOT NULL CHECK (email = lower(email)),
  role        text        NOT NULL
    CHECK (role IN ('OWNER', 'MANAGER', 'CASHIER', 'WAITER', 'KITCHEN', 'WAREHOUSE')),
  code_hash   bytea       NOT NULL, -- chỉ lưu băm; mã gốc hiện đúng một lần
  expires_at  timestamptz NOT NULL,
  accepted_at timestamptz,
  revoked_at  timestamptz,
  created_by  uuid        NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, code_hash)
);
-- Mỗi email chỉ có một lời mời còn chờ.
CREATE UNIQUE INDEX invitation_pending ON invitation (tenant_id, email)
  WHERE accepted_at IS NULL AND revoked_at IS NULL;

CREATE TABLE invitation_store (
  tenant_id     uuid NOT NULL,
  invitation_id uuid NOT NULL,
  store_id      uuid NOT NULL,
  PRIMARY KEY (tenant_id, invitation_id, store_id),
  FOREIGN KEY (tenant_id, invitation_id) REFERENCES invitation (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id)      REFERENCES store (tenant_id, id)
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['membership', 'membership_store', 'invitation', 'invitation_store'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;

-- NGOẠI LỆ duy nhất của quy tắc tenant: người dùng xem danh sách quán của chính mình.
-- Chỉ đọc, và chỉ khi CHƯA chọn quán; nếu không, danh sách nhân viên của quán A sẽ lẫn
-- cả dòng của người đang xem ở quán B.
CREATE POLICY own_memberships ON membership FOR SELECT
  USING (current_tenant_id() IS NULL AND user_id = current_user_id());
CREATE POLICY own_tenants ON tenant FOR SELECT
  USING (current_tenant_id() IS NULL AND EXISTS (
    SELECT FROM membership m WHERE m.tenant_id = tenant.id AND m.user_id = current_user_id()));

GRANT SELECT, INSERT, UPDATE ON membership, invitation TO omnistock_app;
GRANT SELECT, INSERT ON invitation_store TO omnistock_app;
GRANT SELECT, INSERT, DELETE ON membership_store TO omnistock_app; -- đổi phân công cửa hàng
