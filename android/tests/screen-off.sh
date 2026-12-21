#!/usr/bin/env bash
# Run on a disposable API 26 emulator with the first bundled track already playing.
set -euo pipefail
[[ "${ANDROID_SERIAL:-}" == emulator-* ]] || { echo "Choose the test emulator using ANDROID_SERIAL."; exit 1; }
[[ "$(adb shell getprop ro.kernel.qemu | tr -d '\r')" == "1" ]] || exit 1
media() {
  adb shell dumpsys media_session | grep -A18 -m1 'AURA vn.aura.music.player/AURA'
}
expect_session() {
  local out
  for trial in 1 2 3 4; do
    out="$(media || true)"
    if grep -q 'active=true' <<< "$out" && grep -q "state=PlaybackState {state=$1," <<< "$out" && grep -Fq "description=$2," <<< "$out"; then
      echo "PASS state $1 · $2"
      return 0
    fi
    sleep 1
  done
  echo "$out"
  return 1
}
key() { adb emu event send "EV_KEY:$1:1" "EV_KEY:$1:0"; sleep 2; }
expect_session 3 'Gió qua đồi'
adb shell input keyevent KEYCODE_HOME
sleep 2
expect_session 3 'Gió qua đồi'
echo "PASS background playback after Home"
key KEY_POWER
trap 'key KEY_POWER' EXIT
power="$(adb shell dumpsys power)"
grep -q 'Display Power: state=OFF' <<< "$power"
expect_session 3 'Gió qua đồi'
# Dispatch through Android's media service, independently of the emulator keyboard mapping.
adb shell media dispatch next
expect_session 3 'Sau cơn mưa'
sleep 2
adb shell media dispatch pause
expect_session 2 'Sau cơn mưa'
media | grep -E 'state=2, position=[1-9][0-9]+,'
power="$(adb shell dumpsys power)"
grep -q 'Display Power: state=OFF' <<< "$power"
echo "PASS screen off, next track, pause"
