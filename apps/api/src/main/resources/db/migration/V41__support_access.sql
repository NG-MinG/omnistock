-- docs/specs/PAR-2: chủ quán cho đại lý của mình vào xem, có hạn giờ.
ALTER TABLE tenant ADD CONSTRAINT tenant_id_partner UNIQUE (id, partner_id);

CREATE TABLE support_grant (
  tenant_id  uuid        NOT NULL REFERENCES tenant (id),
  id         uuid        NOT NULL,
  partner_id uuid        NOT NULL,
  granted_by uuid        NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  ended_at   timestamptz,
  ended_by   uuid,
  version    int         NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant_id, id),
  -- Chỉ đại lý đã mở quán này.
  FOREIGN KEY (tenant_id, partner_id) REFERENCES tenant (id, partner_id),
  CHECK (expires_at > granted_at AND expires_at <= granted_at + interval '25 hours'),
  CHECK ((ended_at IS NULL) = (ended_by IS NULL))
);
CREATE INDEX support_grant_partner ON support_grant (partner_id, expires_at);

-- Lần đầu một người xem một phần. Đủ để biết ai đã xem gì mà không ghi mỗi yêu cầu.
CREATE TABLE support_view (
  tenant_id    uuid        NOT NULL,
  grant_id     uuid        NOT NULL,
  user_id      uuid        NOT NULL,
  section      text        NOT NULL CHECK (section IN ('MENU', 'STORES')),
  viewer_email text        NOT NULL,
  first_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, grant_id, user_id, section),
  FOREIGN KEY (tenant_id, grant_id) REFERENCES support_grant (tenant_id, id)
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['support_grant', 'support_view'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;
GRANT SELECT, INSERT, UPDATE (ended_at, ended_by, version) ON support_grant TO omnistock_app;
GRANT SELECT, INSERT ON support_view TO omnistock_app;

-- Nới NGOẠI LỆ thứ tư của quy tắc tenant (V24): đại lý đọc quyền xem đã cấp cho MÌNH. Chỉ SELECT.
CREATE POLICY partner_grants ON support_grant FOR SELECT
  USING (partner_id = current_tenant_id());
