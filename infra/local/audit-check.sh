#!/bin/sh
# Đối chiếu nhật ký máy dev với kho neo, chạy đúng chương trình sẽ chạy ở máy chủ.
# DB_URL trỏ sang database khác được, ví dụ bản khôi phục thử.
set -eu
cd "$(dirname "$0")/../../apps/api"
jar=$(ls -t target/omnistock-api-*.jar 2>/dev/null | grep -v plain | head -1 || true)
[ -n "$jar" ] || { echo "Chưa có bản build, chạy: make verify" >&2; exit 2; }
java="${JAVA_HOME:+$JAVA_HOME/bin/}java"
"$java" -version 2>&1 | grep -q 'version "25' || { echo "Cần Java 25, chạy qua: make audit-check" >&2; exit 2; }
out=target/audit-check
if [ ! -d "$out" ] || [ "$jar" -nt "$out" ]; then
  rm -rf "$out"
  "$java" -Djarmode=tools -jar "$jar" extract --destination "$out" >/dev/null
fi
export DB_URL="${DB_URL:-jdbc:postgresql://localhost:5443/omnistock}"
export DB_OWNER_USER=omnistock_owner DB_OWNER_PASSWORD=local-only
export AUDIT_S3_ENDPOINT=http://localhost:7171 AUDIT_S3_REGION=us-east-1 AUDIT_S3_BUCKET=omnistock-audit
export AUDIT_S3_ACCESS_KEY=vault-local-only AUDIT_S3_SECRET_KEY=vault-local-only
exec "$java" -cp "$out/$(basename "$jar")" vn.omnistock.audit.internal.AuditCheck "$@"
