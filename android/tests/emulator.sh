#!/usr/bin/env bash
# Run in the isolated CI runner with a newly created virtual device only.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${RUNNER_ENVIRONMENT:-}" == github-hosted ]]
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
export ANDROID_SERIAL=emulator-5554
image="system-images;android-26;default;x86"
sdkmanager "$image" "emulator" > build/sdk.log
avdmanager create avd --name Mint26 --package "$image" <<< no
if [[ -e /dev/kvm && ! -w /dev/kvm ]]; then
  sudo setfacl -m u:"$(id -un)":rw /dev/kvm
fi
adb start-server
emulator -avd Mint26 -port 5554 -no-window -no-snapshot -no-boot-anim -noaudio -no-metrics -gpu swiftshader_indirect >build/device.log 2>&1 &
device=$!
trap 'result=$?; if ((result)); then tail -n 15 build/device.log; adb shell dumpsys media_session | head -100; adb logcat -d -b crash | tail -40; fi; kill "$device" 2>/dev/null || true' EXIT
timeout 250 bash -c 'until [[ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d "\r")" == 1 ]]; do sleep 2; done'
adb shell wm size 1080x2340
adb shell wm density 420
adb shell input keyevent 82
adb install build/AURA-Mint-1.2.0.apk
adb shell am start -W -n vn.aura.offline.mint/.MainActivity
python3 tests/device.py
bash tests/screen-off.sh
