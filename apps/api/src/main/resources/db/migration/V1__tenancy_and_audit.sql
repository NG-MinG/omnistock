-- Chạy bằng role sở hữu schema. Role ứng dụng omnistock_app do hạ tầng tạo trước
-- (local/test: infra/local/postgres-init.sql), không sở hữu bảng và không BYPASSRLS.
-- Chưa đặt ngữ cảnh => NULL => không thấy dòng nào (đóng khi lỗi).
CREATE FUNCTION current_tenant_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.tenant_id', true), '')::uuid
$$;

-- Tenant và cửa hàng ----------------------------------------------------
CREATE TABLE tenant (
  id         uuid        PRIMARY KEY,
  name       text        NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE store (
  tenant_id  uuid        NOT NULL REFERENCES tenant (id),
  id         uuid        NOT NULL,
  name       text        NOT NULL CHECK (length(name) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id)
);
-- Bảng tham chiếu store phải dùng khóa ngoại GHÉP (tenant_id, store_id):
-- kiểm tra khóa ngoại không đi qua RLS nên khóa đơn cột trỏ được sang tenant khác.

ALTER TABLE tenant ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant FORCE  ROW LEVEL SECURITY;
ALTER TABLE store  ENABLE ROW LEVEL SECURITY;
ALTER TABLE store  FORCE  ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON tenant
  USING (id = current_tenant_id()) WITH CHECK (id = current_tenant_id());
CREATE POLICY tenant_isolation ON store
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());

GRANT SELECT, INSERT, UPDATE ON tenant, store TO omnistock_app; -- không cấp DELETE

-- Nhật ký chỉ ghi thêm, có chuỗi băm theo tenant ------------------------
CREATE TABLE audit_log (
  tenant_id   uuid        NOT NULL,
  seq         bigint      NOT NULL,
  occurred_at timestamptz NOT NULL,
  actor_id    uuid,
  action      text        NOT NULL,
  payload     jsonb       NOT NULL,
  prev_hash   bytea       NOT NULL,
  hash        bytea       NOT NULL,
  PRIMARY KEY (tenant_id, seq)
);
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log FORCE  ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON audit_log
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());

-- jsonb_build_array giữ ranh giới giữa các trường; epoch không phụ thuộc múi giờ phiên.
CREATE FUNCTION audit_hash(r audit_log) RETURNS bytea
LANGUAGE sql STABLE AS $$
  SELECT sha256(r.prev_hash || convert_to(jsonb_build_array(
    r.tenant_id, r.seq, extract(epoch FROM r.occurred_at),
    r.actor_id, r.action, r.payload)::text, 'UTF8'))
$$;

CREATE FUNCTION audit_log_chain() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE last audit_log;
BEGIN
  -- Xếp hàng các lần ghi của cùng tenant để chuỗi không rẽ nhánh.
  -- Khóa giữ tới hết transaction: ghi audit ở cuối, giữ transaction ngắn.
  PERFORM pg_advisory_xact_lock(hashtextextended('audit:' || NEW.tenant_id, 0));
  SELECT * INTO last FROM audit_log
   WHERE tenant_id = NEW.tenant_id ORDER BY seq DESC LIMIT 1;
  NEW.seq         := coalesce(last.seq, 0) + 1;
  NEW.occurred_at := clock_timestamp();
  NEW.prev_hash   := coalesce(last.hash, '\x00'::bytea);
  NEW.hash        := audit_hash(NEW);
  RETURN NEW;
END $$;
CREATE TRIGGER audit_log_chain BEFORE INSERT ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_chain();

GRANT SELECT, INSERT ON audit_log TO omnistock_app; -- không UPDATE/DELETE/TRUNCATE

-- Trả về các seq bị sửa, chèn hoặc mất ở giữa. Rỗng = chuỗi nguyên vẹn.
-- Không phát hiện được việc xóa các dòng CUỐI, hay người có quyền owner tính lại cả chuỗi:
-- phải đối chiếu với (seq, hash) mới nhất đã neo hằng giờ ra kho Object Lock bên ngoài.
CREATE FUNCTION audit_verify() RETURNS TABLE (bad_seq bigint)
LANGUAGE sql STABLE AS $$
  SELECT a.seq FROM (
    SELECT l AS rec, l.seq, l.hash, l.prev_hash,
           lag(l.hash) OVER w AS expect_prev, lag(l.seq) OVER w AS expect_seq
      FROM audit_log l WINDOW w AS (PARTITION BY l.tenant_id ORDER BY l.seq)
  ) a
  WHERE a.hash <> audit_hash(a.rec)
     OR a.prev_hash <> coalesce(a.expect_prev, '\x00'::bytea)
     OR a.seq <> coalesce(a.expect_seq, 0) + 1
$$;
