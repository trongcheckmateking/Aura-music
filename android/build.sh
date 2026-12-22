#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_HOME:?Specify Android SDK}"
bt=${AURA_BUILD_TOOLS:-"$ANDROID_HOME/build-tools/35.0.0"}
jar=${AURA_PLATFORM:-"$ANDROID_HOME/platforms/android-35/android.jar"}
out=$PWD/build
src=$PWD/app/src/main
rm -rf "$out/classes" "$out/gen" "$out/dex"
mkdir -p "$out/classes" "$out/gen" "$out/dex"
mkdir -p "$out/test"
node demo.mjs
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -d "$out/test" "$src/java/vn/aura/music/player/Endpoint.java" tests/EndpointTest.java
java -cp "$out/test" vn.aura.music.player.EndpointTest
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -d "$out/test" "$src/java/vn/aura/music/player/Glass.java" tests/GlassTest.java
java -cp "$out/test" vn.aura.music.player.GlassTest
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -d "$out/test" "$src/java/vn/aura/music/player/Tone.java" tests/ToneTest.java
java -cp "$out/test" vn.aura.music.player.ToneTest
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -d "$out/test" "$src/java/vn/aura/music/player/Source.java" "$src/java/vn/aura/music/player/Genre.java" tests/SourceTest.java
java -cp "$out/test" vn.aura.music.player.SourceTest
"$bt/aapt2" compile --dir "$src/res" -o "$out/res.zip"
"$bt/aapt2" link --manifest "$src/AndroidManifest.xml" --java "$out/gen" --min-sdk-version 26 --target-sdk-version 35 -I "$jar" -A "$src/assets" -0 flac -0 mp3 -0 webp -o "$out/base.apk" "$out/res.zip"
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -g:none -Xlint:-options -source 8 -target 8 -bootclasspath "$jar" -classpath "$bt/core-lambda-stubs.jar" -d "$out/classes" $(find "$src/java" "$out/gen" -name '*.java')
"$bt/d8" --release --min-api 26 --lib "$jar" --output "$out/dex" $(find "$out/classes" -name '*.class')
(cd "$out/dex" && zip -q -0 "$out/base.apk" classes.dex)
"$bt/zipalign" -f 4 "$out/base.apk" "$out/aligned.apk"
if [[ -z "${AURA_KEYSTORE:-}" ]] ; then
 echo "Unsigned output: build/aligned.apk"
 exit 0
fi
"$bt/apksigner" sign --ks "$AURA_KEYSTORE" --ks-pass env:AURA_KEYPASS --v4-signing-enabled false --out "$out/AURA-Music-1.4.1.apk" "$out/aligned.apk"
"$bt/apksigner" verify --verbose --print-certs "$out/AURA-Music-1.4.1.apk"
"$bt/zipalign" -c 4 "$out/AURA-Music-1.4.1.apk"
