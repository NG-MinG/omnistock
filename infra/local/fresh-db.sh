#!/bin/sh
# Máy dev: cất database đang dùng sang tên khác, tạo bản trống. Không xóa gì. Sau đó `make run` rồi `make demo`.
# Test trình duyệt và `make guide` tạo hàng trăm quán mỗi lần chạy, đây là cách dọn chúng.
set -eu
pg() { docker exec -i omnistock-postgres-1 psql -U postgres -v ON_ERROR_STOP=1 -Atq "$@"; }

open=$(pg -c "select count(*) from pg_stat_activity where datname = 'omnistock'")
[ "$open" = 0 ] || { echo "Còn $open kết nối tới database. Tắt API (make run) rồi chạy lại." >&2; exit 1; }
old="omnistock_cu_$(date +%Y%m%d_%H%M%S)"
pg -c "alter database omnistock rename to $old"
pg -c 'create database omnistock owner omnistock_owner'
pg -d omnistock -c 'grant usage on schema public to omnistock_app'
echo "Bản cũ nằm ở database $old. Không cần nữa thì xóa:"
echo "  docker exec omnistock-postgres-1 dropdb -U postgres $old"
