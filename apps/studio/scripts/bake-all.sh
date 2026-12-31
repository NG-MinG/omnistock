#!/bin/sh
# Nướng đủ bảy tiệm cho cảnh three.js, lần lượt để không tranh bộ nhớ card đồ họa; khoảng 2 phút một tiệm trên M4 Pro.
# ONLY=wall scripts/bake-all.sh: chỉ nướng lại tường.
cd "$(dirname "$0")"
for s in ${*:-counter noodle grocery cafe fashion cosmetics salon}; do echo "== $s"; ./bake.sh "$s" --samples 80 --size 3072 ${ONLY:+--only "$ONLY"}; done
