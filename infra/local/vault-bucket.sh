#!/bin/sh
# Tạo bucket neo nhật ký trên máy dev. Object Lock chỉ bật được lúc tạo bucket.
set -eu
key=${VAULT_KEY:-vault-local-only} # khớp infra/local/compose.yaml
code=$(curl -s -o /dev/null -w '%{http_code}' -X PUT \
  --aws-sigv4 'aws:amz:us-east-1:s3' --user "$key:$key" \
  -H 'x-amz-content-sha256: UNSIGNED-PAYLOAD' -H 'x-amz-bucket-object-lock-enabled: true' \
  http://localhost:7171/omnistock-audit)
case $code in
  200 | 409) ;; # 409: đã có từ lần trước
  *) echo "Chưa tạo được kho neo nhật ký, HTTP $code" >&2; exit 1 ;;
esac
