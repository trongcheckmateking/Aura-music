#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
mkdir -p public/sound
rustc --edition 2021 --target wasm32-unknown-unknown --crate-type cdylib \
  -C opt-level=3 -C panic=abort -C lto=fat -C strip=symbols \
  -C link-arg=-zstack-size=65536 dsp/lib.rs -o public/sound/aura-v1.wasm
