-- docs/specs/RSK-1: chép băm cuối của từng quán ra kho ngoài mỗi giờ.

-- NGOẠI LỆ thứ ba của quy tắc tenant: role sở hữu schema đọc nhật ký của mọi quán, để hàm bên dưới
-- và chương trình đối chiếu chạy được. Role này vốn gỡ được RLS nên không có thêm quyền gì mới.
-- Role ứng dụng không thuộc policy này.
CREATE POLICY audit_anchor ON audit_log FOR SELECT TO CURRENT_USER USING (true);
CREATE POLICY audit_anchor ON tenant    FOR SELECT TO CURRENT_USER USING (true);

-- Chỉ lộ mã quán, số dòng và băm; không có nội dung nhật ký hay tên quán.
CREATE FUNCTION audit_heads() RETURNS TABLE (tenant_id uuid, seq bigint, hash bytea)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
  SELECT t.id, last.seq, last.hash
    FROM public.tenant t
    CROSS JOIN LATERAL (
      SELECT a.seq, a.hash FROM public.audit_log a
       WHERE a.tenant_id = t.id ORDER BY a.seq DESC LIMIT 1) last
$$;
REVOKE ALL ON FUNCTION audit_heads() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION audit_heads() TO omnistock_app;
