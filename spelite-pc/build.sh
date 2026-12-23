#!/usr/bin/env bash
# Uzbūvē Windows exe un instalatoru. Vispirms vienreiz palaid ./fetch-deps.sh
set -euo pipefail
cd "$(dirname "$0")"
B=${1:-build-win}
[ -f "$B/build.ninja" ] || cmake -S . -B "$B" -G Ninja -DCMAKE_TOOLCHAIN_FILE="$PWD/toolchain-mingw.cmake"
ninja -C "$B" TrakieTramplini
B=$(cd "$B" && pwd)
mkdir -p dist
makensis -V2 -NOCD -DEXE="$B/TrakieTramplini.exe" -DART="assets/installer.bmp" -DOUT="dist/TrakieTramplini-Setup.exe" installer.nsi
ls -la dist
