#!/bin/sh
# Đi hết một luồng thật qua Keycloak và API đang chạy ở local:
# mở quán, nhận lời mời, tạo món, rồi bán trọn một bàn tới lúc đóng ca, chặn người ngoài.
set -eu
cd "$(dirname "$0")"
API=http://localhost:8080/api/v1
uuid() { uuidgen | tr 'A-Z' 'a-z'; }
field() { sed -E "s/.*\"$1\":\"([^\"]+)\".*/\1/"; }
call() { # token, tenant, method, path, body
  curl -s -o /tmp/omnistock-smoke.json -w '%{http_code}' -X "$3" "$API$4" \
    -H "Authorization: Bearer $1" -H "X-Tenant-ID: $2" -H 'Content-Type: application/json' ${5:+-d "$5"}
}
expect() { # mô tả, mã mong đợi, mã thực tế
  if [ "$2" = "$3" ]; then echo "đạt   $1 ($3)"; else echo "HỎNG  $1: cần $2, nhận $3"; cat /tmp/omnistock-smoke.json; exit 1; fi
}

OPERATOR=$(./token.sh van.hanh) OWNER=$(./token.sh chu.quan) CASHIER=$(./token.sh thu.ngan)
T=$(uuid) CAT=$(uuid) ITEM=$(uuid) TAX=$(node -p "require('node:crypto').randomInt(1e9, 1e10)")
SHOP="{\"name\":\"Quán thử\",\"taxCode\":\"$TAX\",\"ownerEmail\":\"chu.quan@omnistock.localhost\",\"storeName\":\"Chi nhánh 1\"}"
# Để JSON trong biến: sh của macOS tách nhầm dấu phẩy khi JSON nằm trong $(...).
GROUP_JSON='{"name":"Trà","position":0,"active":true}'
ITEM_JSON="{\"categoryId\":\"$CAT\",\"name\":\"Trà sữa\",\"price\":30000,\"position\":0,\"active\":true,\"optionGroupIds\":[]}"

expect "không token thì bị chặn" 401 "$(curl -s -o /dev/null -w '%{http_code}' $API/menu)"
expect "chủ quán không tự mở quán" 403 "$(call "$OWNER" "$T" PUT "/platform/tenants/$T" "$SHOP")"
expect "người vận hành mở quán" 201 "$(call "$OPERATOR" "$T" PUT "/platform/tenants/$T" "$SHOP")"
CODE=$(field code </tmp/omnistock-smoke.json)
expect "người khác không nhận được lời mời" 404 "$(call "$CASHIER" "$T" POST /invitations/accept "{\"code\":\"$CODE\"}")"
expect "chủ quán nhận lời mời" 200 "$(call "$OWNER" "$T" POST /invitations/accept "{\"code\":\"$CODE\"}")"
expect "tạo nhóm món" 201 "$(call "$OWNER" "$T" PUT "/menu/categories/$CAT" "$GROUP_JSON")"
expect "tạo món" 201 "$(call "$OWNER" "$T" PUT "/menu/items/$ITEM" "$ITEM_JSON")"
expect "xem thực đơn" 200 "$(call "$OWNER" "$T" GET /menu)"
expect "người ngoài không xem được" 403 "$(call "$CASHIER" "$T" GET /menu)"

call "$OWNER" "$T" GET /stores >/dev/null
S=/stores/$(field id </tmp/omnistock-smoke.json)
TABLE=$(uuid) DRAWER=$(uuid) SHIFT=$(uuid) SESSION=$(uuid)
TABLE_JSON='{"area":"Trệt","name":"Bàn 1","position":0,"active":true}'
DRAWER_JSON='{"name":"Quầy","active":true}'
SHIFT_JSON="{\"drawerId\":\"$DRAWER\",\"openingCash\":500000}"
ROUND_JSON="{\"lines\":[{\"itemId\":\"$ITEM\",\"optionIds\":[],\"quantity\":2}]}"
PAY_JSON='{"amount":60000,"tendered":100000}'
expect "thêm bàn" 200 "$(call "$OWNER" "$T" PUT "$S/tables/$TABLE" "$TABLE_JSON")"
expect "thêm ngăn tiền" 200 "$(call "$OWNER" "$T" PUT "$S/drawers/$DRAWER" "$DRAWER_JSON")"
expect "mở ca" 200 "$(call "$OWNER" "$T" PUT "$S/shifts/$SHIFT" "$SHIFT_JSON")"
expect "khách vào bàn" 200 "$(call "$OWNER" "$T" PUT "$S/sessions/$SESSION" "{\"tableId\":\"$TABLE\"}")"
ORDER=$(field orderId </tmp/omnistock-smoke.json)
expect "gọi 2 trà sữa" 200 "$(call "$OWNER" "$T" PUT "$S/orders/$ORDER/rounds/$(uuid)" "$ROUND_JSON")"
LINE=$(sed -E 's/.*"lines":\[\{"id":"([^"]+)".*/\1/' </tmp/omnistock-smoke.json)
expect "chưa thu tiền thì không đóng được bàn" 409 "$(call "$OWNER" "$T" PUT "$S/sessions/$SESSION/closed")"
expect "món đã ra bàn" 204 "$(call "$OWNER" "$T" PUT "$S/order-lines/$LINE/status" '{"status":"SERVED"}')"
expect "thu 60.000đ" 200 "$(call "$OWNER" "$T" PUT "$S/orders/$ORDER/payments/$(uuid)" "$PAY_JSON")"
expect "không thu quá số nợ" 409 "$(call "$OWNER" "$T" PUT "$S/orders/$ORDER/payments/$(uuid)" "$PAY_JSON")"
expect "đóng bàn" 200 "$(call "$OWNER" "$T" PUT "$S/sessions/$SESSION/closed")"
expect "đếm két, đóng ca" 200 "$(call "$OWNER" "$T" PUT "$S/shifts/$SHIFT/count" '{"countedCash":560000}')"
grep -q '"difference":0' /tmp/omnistock-smoke.json || { echo "HỎNG  ca phải khớp tiền"; exit 1; }
expect "không có cảnh báo" 200 "$(call "$OWNER" "$T" GET "$S/risk-alerts")"
[ "$(cat /tmp/omnistock-smoke.json)" = "[]" ] || { echo "HỎNG  không được có cảnh báo"; exit 1; }
