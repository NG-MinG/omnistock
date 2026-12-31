#!/bin/sh
# Chụp mọi cảnh ở bản thật. Lần lượt từng cảnh để không tranh bộ nhớ card đồ họa; khoảng 8 phút trên M4 Pro.
cd "$(dirname "$0")"
for s in noodle cafe grocery fashion cosmetics salon channels; do ./shoot.sh $s $s --samples 160; done
./shoot.sh counter counter --only=-sang,-toi --samples 192
./shoot.sh counter-tall counter-tall --only=-sang,-toi --samples 192
