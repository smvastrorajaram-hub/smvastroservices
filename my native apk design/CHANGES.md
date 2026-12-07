# SMV native UI redesign — changed files

Copy these files into the repository (same paths), commit, then run the
"Build SMV ASTRO Production Android APK" and "Build SMV HOROSCOPE / CALENDAR"
workflows.

New / changed (pure Android framework Views and Canvas — no WebView):

- smvnative/.../NativeUi.java                      shared design system (indigo + gold, cards, tiles, chips)
- smvnative/.../RasiChartView.java                 NEW: South-Indian rasi chart drawn on a Canvas
- smvhoroscopeproduction/.../NativeHoroscopeActivity.java   summary, rasi chart, planet table, Shadbala bars, expandable full report
- smvcalendarproduction/.../NativeCalendarActivity.java     Panchangam tiles, Pancha Pakshi cards with activity colours
- smvastroproduction/.../NativeAstroDashboardActivity.java  feature cards with installed / not-installed chips
- smvastroproduction/.../NativeUi.java             local copy of the same design system for the dashboard app

Contract tests: test/android-native-offline-ui.test.mjs passes (6/6).
Not compiled against the Android SDK in this environment — the GitHub Actions build is the first real compile.
