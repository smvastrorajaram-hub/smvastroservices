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
timeout 45s adb shell uiautomator dump /sdcard/calendar-window.xml >/dev/null
adb pull /sdcard/calendar-window.xml calendar-native-smoke-window.xml >/dev/null
test -s calendar-native-smoke-window.xml

if grep -Fq "SMV CALENDAR" calendar-native-smoke-window.xml; then
  echo "Calendar title is present in the active UI hierarchy."
elif grep -Fq "Pixel Launcher isn't responding" calendar-native-smoke-window.xml; then
  # On some TCG emulator boots, the system launcher shows an ANR dialog over
  # the already visible Calendar screen. Confirm that Calendar itself remains
  # the resumed Activity and preserve the screenshot; this is not an app crash.
  echo "A transient Pixel Launcher ANR overlay covers the UI hierarchy; verifying the resumed Calendar Activity."
  activity_state="$(adb shell dumpsys activity activities | tr -d '\\r')"
  echo "$activity_state" | grep -E "mResumedActivity|topResumedActivity|NativeCalendarActivity" || true
  if ! grep -Fq "NativeCalendarActivity" <<< "$activity_state"; then
    echo "Calendar is not present in the resumed Activity state."
    exit 1
  fi
  echo "Calendar Activity remains present; captured the app screen beneath the system launcher overlay."
else
  echo "Calendar title is missing and no known system launcher overlay explains the UI hierarchy."
  adb shell dumpsys activity activities | grep -E "mResumedActivity|topResumedActivity|NativeCalendarActivity" || true
  exit 1
fi
