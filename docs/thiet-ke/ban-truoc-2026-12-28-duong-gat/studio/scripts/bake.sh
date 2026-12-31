#!/bin/sh
# Nướng một tiệm cho cảnh three.js: scripts/bake.sh <tiệm> [--samples 128] [--size 2048] [--only wall]. Kết quả ở nuong/.
set -eu
cd "$(dirname "$0")/.."
scripts/shoot.sh
B=${TMPDIR:-/tmp}/omnistock-blender-4.5.18/Blender.app/Contents/MacOS/Blender
S=$1
shift
"$B" -b --factory-startup --python-exit-code 1 --python blender/bake.py -- "$S" "$PWD/nuong" "$@" 2>&1 | grep --line-buffered -E "XONG|rror|Traceback|blender/.*line" || true
