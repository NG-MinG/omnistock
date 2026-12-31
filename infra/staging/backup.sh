#!/bin/sh
# backup.sh        sao lưu ngay
# backup.sh loop   sao lưu mỗi 24 giờ (container backup dùng)
set -eu
once() {
  stamp=$(date -u +%Y%m%dT%H%M%SZ)
  for db in omnistock keycloak; do
    # Ghi ra .part rồi đổi tên: file có tên đúng luôn là bản đầy đủ.
    pg_dump -Fc -d "$db" -f "/backups/$db-$stamp.part"
    mv "/backups/$db-$stamp.part" "/backups/$db-$stamp.dump"
  done
  find /backups -name '*.dump' -mtime +14 -delete
  find /backups -name '*.part' -mmin +120 -delete
  echo "{\"event\":\"backup_ok\",\"stamp\":\"$stamp\"}"
}
if [ "${1:-}" != loop ]; then once; exit; fi
while :; do
  (once) || echo '{"event":"backup_failed"}' >&2
  sleep 86400
done
