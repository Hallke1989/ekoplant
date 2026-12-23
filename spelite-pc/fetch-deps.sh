#!/usr/bin/env bash
# Sagatavo rīkus un bibliotēku pirmkodu (Ubuntu 24.04). Vajag deb-src ierakstu apt avotos.
set -euo pipefail
cd "$(dirname "$0")/third_party"
sudo=$([ "$(id -u)" = 0 ] || echo sudo)
$sudo apt-get install -y --no-install-recommends g++-mingw-w64-x86-64-posix nsis cmake ninja-build libglm-dev libstb-dev libminiaudio-dev dpkg-dev xorg-dev libasound2-dev
T=$(mktemp -d); (cd "$T" && apt-get source -qq --download-only bullet glfw3 && for f in bullet_*.orig.tar.* glfw3_*.orig.tar.*; do tar xf "$f"; done)
rm -rf bullet3 glfw glm stb; mv "$T"/bullet3-* bullet3; mv "$T"/glfw-* glfw
cp -r /usr/include/glm glm; cp -r /usr/include/stb stb; cp /usr/include/miniaudio.h .
