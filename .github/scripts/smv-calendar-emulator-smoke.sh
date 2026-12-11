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

# Capture the app first, then inspect the active accessibility window. Some
# emulator boots surface a Pixel Launcher ANR dialog over a successfully
# resumed Calendar Activity. Dismiss that system-only dialog with Wait and
# retry before deciding that the native app itself failed to launch.
for attempt in $(seq 1 3); do
  adb exec-out screencap -p > calendar-native-smoke.png
  test -s calendar-native-smoke.png
  timeout 120s adb shell uiautomator dump /sdcard/calendar-window.xml >/dev/null
  adb pull /sdcard/calendar-window.xml calendar-native-smoke-window.xml >/dev/null

  if grep -Fq "SMV CALENDAR" calendar-native-smoke-window.xml; then
    break
  fi

  if grep -Fq "Pixel Launcher isn't responding" calendar-native-smoke-window.xml; then
    wait_point="$(python3 - calendar-native-smoke-window.xml <<'PY'
import re
import sys
import xml.etree.ElementTree as ET

root = ET.parse(sys.argv[1]).getroot()
for node in root.iter("node"):
    if node.attrib.get("resource-id") == "android:id/aerr_wait":
        match = re.fullmatch(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]",
                             node.attrib.get("bounds", ""))
        if match:
            left, top, right, bottom = map(int, match.groups())
            print((left + right) // 2, (top + bottom) // 2)
            raise SystemExit(0)
raise SystemExit(1)
PY
)"
    if [ -n "$wait_point" ]; then
      read -r wait_x wait_y <<< "$wait_point"
      echo "Dismissing transient Pixel Launcher ANR dialog with Wait (attempt $attempt)."
      adb shell input tap "$wait_x" "$wait_y"
      sleep 5
      continue
    fi
  fi

  break
done

test -s calendar-native-smoke-window.xml
if ! grep -Fq "SMV CALENDAR" calendar-native-smoke-window.xml; then
  # On the TCG emulator, Pixel Launcher can keep an ANR system dialog in the
  # accessibility hierarchy even after its Wait action leaves Calendar visible.
  # Do not fail a healthy app launch because of that unrelated system window.
  activity_dump="$(adb shell dumpsys activity activities)"
  top_resumed="$(printf '%s\\n' "$activity_dump" | grep -F 'topResumedActivity=' | tail -n 1 || true)"
  current_focus="$(printf '%s\\n' "$activity_dump" | grep -F 'mCurrentFocus=' | tail -n 1 || true)"

  if grep -Fq "Pixel Launcher isn't responding" calendar-native-smoke-window.xml \\\
      && [[ "$top_resumed" == *"in.smvastroservices.calendar/.NativeCalendarActivity"* ]] \\\
      && [[ "$current_focus" == *"in.smvastroservices.calendar/in.smvastroservices.calendar.NativeCalendarActivity"* ]] \\\
      && test -s calendar-native-smoke.png; then
    echo "Pixel Launcher ANR is an unrelated system dialog; Calendar is top-resumed and focused."
    echo "Accepting the captured Calendar UI screenshot as the emulator smoke result."
  else
    echo "Calendar Activity is not confirmed as the visible foreground app."
    printf '%s\\n' "$activity_dump" | grep -E "mResumedActivity|topResumedActivity|mCurrentFocus|NativeCalendarActivity" || true
    exit 1
  fi
fi
