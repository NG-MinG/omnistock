#!/usr/bin/env bash
# Chạy API với khóa riêng của máy này: infra/local/run-api.sh <file khóa> <lệnh...>
# File khóa không bắt buộc; mẫu ở .env.example thư mục gốc. Không in giá trị nào ra màn hình.
set -euo pipefail

keys=$1
shift

if [ -f "$keys" ]; then
  set -a
  # shellcheck disable=SC1090
  source "$keys"
  set +a
fi

# Có khóa bản đồ thì API đòi thêm khóa ký phiếu báo phí. Máy dev chỉ chạy một bản API nên tạo mới mỗi lần là đủ.
if [ -n "${MAPS_KEY:-}" ] && [ -z "${MAPS_QUOTE_SECRET:-}" ]; then
  MAPS_QUOTE_SECRET=$(openssl rand -base64 48)
  export MAPS_QUOTE_SECRET
fi

exec "$@"
