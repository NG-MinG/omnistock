#!/bin/sh
# Chụp cảnh 3D: scripts/shoot.sh <cảnh> <tệp ra, không đuôi> [--only=-sang] [--samples 192] [--scale 0.5]
# Lần đầu tự tải Blender chính hãng về kho/ và kiểm mã; không cài gì vào máy. Hiện chỉ hỗ trợ macOS chip Apple.
set -eu
cd "$(dirname "$0")/.."
V=4.5.18
DMG=kho/blender-$V.dmg
AT=${TMPDIR:-/tmp}/omnistock-blender-$V
if [ ! -f "$DMG" ]; then
  mkdir -p kho
  curl -sSfL "https://download.blender.org/release/Blender4.5/blender-$V-macos-arm64.dmg" -o "$DMG.part"
  echo "b3d17097e7ae8550183897d4a7455cabb96cfb4dfe9c377d7a9085d23c6cf507  $DMG.part" | shasum -a 256 -c - >/dev/null
  mv "$DMG.part" "$DMG"
fi
[ -d "$AT/Blender.app" ] || { mkdir -p "$AT"; hdiutil attach -readonly -nobrowse -mountpoint "$AT" "$DMG" >/dev/null; }
[ $# -eq 0 ] && exit 0
SCENE=$1 OUT=$2
shift 2
mkdir -p phoi
"$AT/Blender.app/Contents/MacOS/Blender" -b --factory-startup --python-exit-code 1 \
  --python blender/shoot.py -- "$SCENE" "$PWD/phoi/$OUT" "$@" 2>&1 | grep -E "XONG|rror|Traceback|blender/.*line" || true
