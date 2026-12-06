# SMV Android JavaScript Runtime POC

This is an isolated proof-of-concept Android app. It is not included in any production APK and does not change the three production app modules.

## What it tests

- AndroidX JavaScriptEngine 1.1.1 (not a WebView screen).
- The repository's actual `public/horoscope/offline/vendor/wasm/swisseph.mjs` and `.wasm`.
- Local `sepl_18.se1` and `semo_18.se1` ephemeris data, copied into the APK by the Gradle task.
- A real Swiss Ephemeris calculation for 06/12/2026 UTC with Lahiri sidereal mode.
- Offline operation: the POC manifest does not request the INTERNET permission.

The build-time adapter converts the Emscripten module wrapper to a classic script and injects the WASM bytes. It does not modify the production wrapper or use network/file URL fetching at runtime.

## Open and build

Open the `android-runtime-poc` directory itself in Android Studio. Use a compatible Android Gradle Plugin 9.4.0 toolchain and JDK 17.

Build the debug APK:

```bash
gradle -p android-runtime-poc :app:assembleDebug
```

Run the on-device instrumentation test:

```bash
gradle -p android-runtime-poc :app:connectedDebugAndroidTest
```

Use a physical Android 10 device or API 29 emulator first. Then repeat on a current Android version. The POC checks required JavaScriptSandbox features at runtime and reports a clear failure if the installed Android System WebView provider does not support them.

## Expected manual test

1. Install and open **SMV JS Runtime Proof**.
2. Enable Airplane mode before pressing the test button.
3. Press **Run SMV Swiss Ephemeris test**.
4. Confirm the output begins with `PASS — Real SMV Swiss Ephemeris WASM executed offline`.
5. Record the returned Swiss Ephemeris version, Sun longitude, Moon longitude, Lahiri ayanamsa and return flags.
6. Compare the same UTC instant/settings against the approved browser calculation baseline.

A green instrumentation test proves only that this isolated calculation path ran. It does not prove all horoscope/calendar calculations, the 600–2999 date range, native UI completeness, numerical parity for every chart, or production readiness. Those remain separate gates.

## Device compatibility and fallback

AndroidX JavaScriptEngine uses the device's installed WebView provider as an out-of-process JavaScript sandbox; this POC creates no WebView screen. Android 10/API 29 and current-device compatibility must be observed on actual devices. If the required sandbox features are absent or the real wrapper fails, do not add the dependency to production modules. Evaluate a JNI/native Swiss Ephemeris implementation or another maintained runtime with explicit ABI and 16 KB page-size validation.
