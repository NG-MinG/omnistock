#!/bin/sh
# Khôi phục bản mới nhất vào một database tạm rồi kiểm tra. Bản sao lưu chưa khôi phục thử thì
# coi như chưa có. Chạy trên máy staging, trong thư mục chứa compose.yaml. Không đụng dữ liệu thật.
set -eu
docker compose exec -T backup sh -eu <<'SH'
dump=$(ls -1 /backups/omnistock-*.dump | tail -1)
tmp=restore_check
trap 'dropdb --if-exists --force $tmp' EXIT
dropdb --if-exists --force $tmp
createdb $tmp
pg_restore --exit-on-error -d $tmp "$dump"
q() { psql -Atq -v ON_ERROR_STOP=1 -d $tmp -c "$1"; }
bad=$(q "select count(*) from audit_verify()")
norls=$(q "select count(*) from pg_class c join pg_attribute a on a.attrelid = c.oid
           where c.relkind = 'r' and a.attname = 'tenant_id' and not (c.relrowsecurity and c.relforcerowsecurity)")
echo "bản sao: $dump"
echo "quán: $(q 'select count(*) from tenant'), nhật ký: $(q 'select count(*) from audit_log'), migration: $(q 'select max(version::int) from flyway_schema_history')"
echo "nhật ký sai băm: $bad, bảng thiếu RLS: $norls"
[ "$bad" = 0 ] && [ "$norls" = 0 ] && echo "ĐẠT"
SH
