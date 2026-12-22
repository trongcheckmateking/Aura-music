#!/usr/bin/env bash
# Run in the isolated CI runner with a newly created virtual device only.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${RUNNER_ENVIRONMENT:-}" == github-hosted ]]
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
export ANDROID_SERIAL=emulator-5554
# avdmanager can default to the XDG directory while emulator still reads ~/.android.
export ANDROID_USER_HOME="$RUNNER_TEMP/mint-android"
export ANDROID_EMULATOR_HOME="$ANDROID_USER_HOME"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p "$ANDROID_AVD_HOME"
image="system-images;android-26;default;x86"
sdkmanager "$image" "emulator" > build/sdk.log
avdmanager create avd --name Mint26 --path "$ANDROID_AVD_HOME/Mint26.avd" --package "$image" --device pixel <<< no
test -s "$ANDROID_AVD_HOME/Mint26.avd/config.ini"
if [[ ! -s "$ANDROID_AVD_HOME/Mint26.ini" ]]; then
  printf 'avd.ini.encoding=UTF-8\npath=%s\ntarget=android-26\n' "$ANDROID_AVD_HOME/Mint26.avd" > "$ANDROID_AVD_HOME/Mint26.ini"
fi
emulator -list-avds | grep -Fx Mint26
if [[ -e /dev/kvm && ! -w /dev/kvm ]]; then
  sudo setfacl -m u:"$(id -un)":rw /dev/kvm
fi
adb start-server
emulator -avd Mint26 -port 5554 -no-window -no-snapshot -no-boot-anim -noaudio -no-metrics -gpu swiftshader_indirect >build/device.log 2>&1 &
device=$!
diagnose() {
  status=$?
  if ((status)); then
    tail -n 35 build/device.log
    timeout 8 adb shell dumpsys media_session | head -80 || true
    timeout 8 adb logcat -d -b crash | tail -40 || true
    timeout 8 adb exec-out screencap -p > build/debug.png || true
  fi
  kill "$device" 2>/dev/null || true
}
trap diagnose EXIT
until [[ "$(timeout 5 adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == 1 ]]; do
  if ! kill -0 "$device" 2>/dev/null || ((SECONDS>310)); then exit 1; fi
  sleep 2
done
echo "Android $(adb shell getprop ro.build.version.release) booted"
# Stock API 26 images can boot without the first-run wizard. Emulate a configured phone.
adb shell settings put secure user_setup_complete 1
adb shell settings put system screen_off_timeout 180000
adb shell wm size 1080x2340
adb shell wm density 420
adb shell input keyevent 82
adb install build/AURA-Music-1.4.2.apk
adb shell am start -W -n vn.aura.music.player/.MainActivity
python3 tests/device.py
bash tests/screen-off.sh
