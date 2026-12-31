#!/bin/sh
# Database riêng cho test trình duyệt và kịch bản chụp ảnh, để quán mẫu ở `omnistock` không lẫn quán rác.
set -eu
pg() { docker exec -i omnistock-postgres-1 psql -U postgres -v ON_ERROR_STOP=1 -Atq "$@"; }
[ "$(pg -c "select count(*) from pg_database where datname = 'omnistock_test'")" = 1 ] && exit 0
pg -c 'create database omnistock_test owner omnistock_owner'
pg -d omnistock_test -c 'grant usage on schema public to omnistock_app'
