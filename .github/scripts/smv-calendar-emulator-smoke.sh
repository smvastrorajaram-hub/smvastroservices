#!/usr/bin/env bash
# Full Android emulator smoke test. The caller must invoke this file with one
# single-line command because android-emulator-runner parses script input
# into separate shell commands line by line.
set -euo pipefail

trap 'adb logcat -d -s AndroidRuntime:E chromium:E > calendar-native-smoke-logcat.txt || true' EXIT

echo "Connected emulator:"
adb devices -l
adb wait-for-device

apk="$(find smvcalendarproduction/build -type f -name '*.apk' -print -quit)"
if [ -z "$apk" ] || [ ! -s "$apk" ]; then
  echo "Calendar debug APK was not found under smvcalendarproduction/build."
  find smvcalendarproduction/build -maxdepth 8 -type f -print || true
  exit 1
fi

echo "Installing Calendar APK: $apk"
adb install "$apk"
adb shell am force-stop in.smvastroservices.calendar || true
adb shell am start -W -n in.smvastroservices.calendar/.NativeCalendarActivity

for attempt in $(seq 1 60); do
  if adb shell pidof in.smvastroservices.calendar >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

pid="$(adb shell pidof in.smvastroservices.calendar | tr -d '\r')"
if [ -z "$pid" ]; then
  echo "Calendar process did not remain alive after launch."
  exit 1
fi

sleep 10
adb exec-out screencap -p > calendar-native-smoke.png
test -s calendar-native-smoke.png
timeout 120s adb shell uiautomator dump /sdcard/calendar-window.xml >/dev/null
adb pull /sdcard/calendar-window.xml calendar-native-smoke-window.xml
grep -q "SMV CALENDAR" calendar-native-smoke-window.xml
test -s calendar-native-smoke-window.xml
