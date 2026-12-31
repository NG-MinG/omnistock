#!/bin/sh
# In access token của một tài khoản thử. Ví dụ: infra/local/token.sh chu.quan
set -eu
USER_NAME=${1:-chu.quan}
OTP=$(node "$(dirname "$0")/otp.ts" "$USER_NAME")
curl -sf http://localhost:8181/realms/omnistock/protocol/openid-connect/token \
  -d grant_type=password -d client_id=local-cli -d "username=$USER_NAME" -d password=local-only ${OTP:+-d "totp=$OTP"} |
  sed -E 's/.*"access_token":"([^"]+)".*/\1/'
