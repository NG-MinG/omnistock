#!/bin/sh
# Chạy một lần khi database còn trống. Quyền phải khớp infra/local/postgres-init.sql.
set -eu
psql -v ON_ERROR_STOP=1 -U postgres -d omnistock \
  -v app="$DB_APP_PASSWORD" -v owner="$DB_OWNER_PASSWORD" -v kc="$KEYCLOAK_DB_PASSWORD" <<'SQL'
CREATE ROLE omnistock_owner LOGIN PASSWORD :'owner' NOSUPERUSER NOBYPASSRLS;
CREATE ROLE omnistock_app   LOGIN PASSWORD :'app'   NOSUPERUSER NOBYPASSRLS;
ALTER DATABASE omnistock OWNER TO omnistock_owner;
GRANT USAGE ON SCHEMA public TO omnistock_app;
CREATE ROLE keycloak LOGIN PASSWORD :'kc' NOSUPERUSER NOBYPASSRLS;
CREATE DATABASE keycloak OWNER keycloak;
REVOKE CONNECT ON DATABASE keycloak, omnistock FROM PUBLIC;
GRANT CONNECT ON DATABASE omnistock TO omnistock_app;
SQL
