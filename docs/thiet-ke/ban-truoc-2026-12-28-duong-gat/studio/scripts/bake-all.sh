#!/bin/sh
# Nướng đủ bảy tiệm cho cảnh three.js, lần lượt để không tranh bộ nhớ card đồ họa.
# ONLY=wall scripts/bake-all.sh: chỉ nướng lại tường.
cd "$(dirname "$0")"
for s in ${*:-counter noodle grocery cafe fashion cosmetics salon}; do echo "== $s"; ./bake.sh "$s" --samples 96 --size 2048 ${ONLY:+--only "$ONLY"}; done
