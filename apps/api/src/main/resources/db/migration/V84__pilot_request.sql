-- docs/specs/LND-1: đăng ký chạy thí điểm gửi từ trang giới thiệu.
-- NGOẠI LỆ của quy tắc tenant (docs/adr/0014): người đăng ký chưa có quán nên bảng không có tenant_id.
-- Ai cũng ghi thêm được; chỉ người vận hành đọc, ghi kết quả và xóa được.
CREATE TABLE pilot_request (
  id              uuid PRIMARY KEY,
  name            text NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  phone           text NOT NULL CHECK (phone ~ '^0[0-9]{9,10}$'),
  trade           text NOT NULL CHECK (length(trade) BETWEEN 1 AND 60),
  shop_size       text CHECK (length(shop_size) BETWEEN 1 AND 40),
  note            text CHECK (length(note) BETWEEN 1 AND 500),
  consent_version text NOT NULL CHECK (length(consent_version) BETWEEN 1 AND 20),
  created_at      timestamptz NOT NULL DEFAULT now(), -- cũng là lúc đồng ý
  outcome         text CHECK (outcome IN ('NO_ANSWER', 'INTERESTED', 'DECLINED')),
  outcome_note    text CHECK (length(outcome_note) BETWEEN 1 AND 500),
  handled_by      uuid,
  handled_at      timestamptz,
  version         integer NOT NULL DEFAULT 0,
  CHECK ((outcome IS NULL) = (handled_at IS NULL) AND (outcome IS NULL) = (handled_by IS NULL))
);
CREATE INDEX ON pilot_request (created_at);

ALTER TABLE pilot_request ENABLE ROW LEVEL SECURITY;
ALTER TABLE pilot_request FORCE ROW LEVEL SECURITY;

CREATE POLICY pilot_sign_up ON pilot_request FOR INSERT TO omnistock_app
  WITH CHECK (current_tenant_id() IS NULL AND outcome IS NULL);
CREATE POLICY pilot_operator ON pilot_request TO omnistock_app
  USING (current_tenant_id() IS NULL
    AND nullif(current_setting('app.operator_id', true), '') IS NOT NULL);

GRANT SELECT, INSERT, DELETE ON pilot_request TO omnistock_app;
GRANT UPDATE (outcome, outcome_note, handled_by, handled_at, version)
  ON pilot_request TO omnistock_app;

-- Quá 12 tháng thì xóa. Role sở hữu chỉ thấy đúng những dòng đã quá hạn.
CREATE POLICY pilot_expired ON pilot_request TO CURRENT_USER
  USING (created_at < now() - interval '12 months');
CREATE FUNCTION purge_pilot_requests() RETURNS bigint
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
  WITH gone AS (DELETE FROM public.pilot_request
    WHERE created_at < now() - interval '12 months' RETURNING 1)
  SELECT count(*) FROM gone
$$;
REVOKE ALL ON FUNCTION purge_pilot_requests() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION purge_pilot_requests() TO omnistock_app;
