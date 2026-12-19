#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
temp="$(mktemp -d)"
trap 'rm -rf -- "$temp"' EXIT
mkdir -p "$temp/dsp"
cp dsp/build.sh dsp/lib.rs "$temp/dsp/"
bash "$temp/dsp/build.sh"
file=public/sound/aura-v1.wasm
expected="$(sha256sum "$file" | cut -d ' ' -f1)"
actual="$(sha256sum "$temp/$file" | cut -d ' ' -f1)"
printf 'Git     %s\nRebuilt %s\n' "$expected" "$actual"
test "$expected" = "$actual"
