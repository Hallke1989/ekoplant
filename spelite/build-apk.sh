#!/usr/bin/env bash
# Uzbūvē APK bez Android Studio. Ubuntu/Debian:
#   apt install aapt apksigner zipalign dalvik-exchange libandroid-23-java default-jdk
set -euo pipefail
cd "$(dirname "$0")"
JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
KEY=${KEYSTORE:-tramplini.keystore}; PASS=${KEYSTORE_PASS:-tramplini}
OUT=TrakieTramplini.apk
[ -d node_modules ] || npm ci
rm -rf www build; mkdir -p www build/classes
npm run --silent build
javac --release 8 -Xlint:-options -cp "$JAR" -d build/classes $(find android/java -name '*.java')
dalvik-exchange --dex --min-sdk-version=24 --output=build/classes.dex build/classes
aapt package -f -M android/AndroidManifest.xml -S android/res -A www -I "$JAR" -F build/raw.apk
(cd build && aapt add raw.apk classes.dex >/dev/null)
zipalign -f -p 4 build/raw.apk build/aligned.apk
# Atslēga nav repozitorijā. Atjauninājumam jābūt parakstītam ar to pašu atslēgu.
[ -f "$KEY" ] || keytool -genkeypair -keystore "$KEY" -storepass "$PASS" -keypass "$PASS" -alias game -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Trakie Tramplini"
apksigner sign --ks "$KEY" --ks-pass "pass:$PASS" --min-sdk-version 24 --out "$OUT" build/aligned.apk
rm -f "$OUT.idsig"; ls -l "$OUT"
