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

Use a physical Android 10 device or API 35 emulator first. Then repeat on a current Android version. The POC checks required JavaScriptSandbox features at runtime. The physical Realme Android 10 test has now passed offline using the real packaged WASM and local `.se1` files. The earlier API 29 GitHub emulator image used in CI had an outdated WebView provider and could not support JavaScriptSandbox. The workflow has now been moved to an API 35 emulator so the real WASM calculation can execute in CI; inspect the latest run report before treating it as a pass.

## Expected manual test

1. Install and open **SMV JS Runtime Proof**.
2. Enable Airplane mode before pressing the test button.
3. Press **Run SMV Swiss Ephemeris test**.
4. Confirm the output begins with `PASS — Real SMV Swiss Ephemeris WASM executed offline`.
5. Record the returned Swiss Ephemeris version, Sun longitude, Moon longitude, Lahiri ayanamsa and return flags.
6. Compare the same UTC instant/settings against the approved browser calculation baseline.

A green instrumentation test proves only that this isolated calculation path ran when the test is not skipped. A skipped test means the emulator's WebView provider could not run the sandbox and is not runtime certification. It does not prove all horoscope/calendar calculations, the 600–2999 date range, native UI completeness, numerical parity for every chart, or production readiness. Those remain separate gates.

## Device compatibility and fallback

AndroidX JavaScriptEngine uses the device's installed WebView provider as an out-of-process JavaScript sandbox; this POC creates no WebView screen. Android 10/API 29 and current-device compatibility must be observed on actual devices. If the required sandbox features are absent or the real wrapper fails, do not add the dependency to production modules. Evaluate a JNI/native Swiss Ephemeris implementation or another maintained runtime with explicit ABI and 16 KB page-size validation.


## Build on GitHub Actions (no computer required)

The repository workflow `.github/workflows/smv-android-runtime-poc.yml` builds this POC on GitHub-hosted runners and runs the instrumentation test on an Android 15 / API 35 emulator. It also uploads the debug APK and test reports as separate workflow artifacts.

For the first run, the workflow is configured to start when this POC branch receives a matching push. After the workflow file is present on the repository's default branch, it can also be started manually from **Actions → SMV Offline Swiss Runtime POC → Run workflow**.

### Download and install on the Android 10 phone

1. Open the repository on GitHub and select **Actions**.
2. Open **SMV Offline Swiss Runtime POC** and choose the latest run for this branch.
3. Wait for the run to finish. A failed emulator test does not mean the APK is safe to use as a passing build; inspect the test report first.
4. Under **Artifacts**, download `SMV-ANDROID35-SWISS-RUNTIME-POC-APK`. GitHub downloads it as a ZIP file.
5. On the phone, open the ZIP in Files / File Manager and extract the APK.
6. Tap the APK and allow installation from that file manager if Android asks. This is a separate debug POC package, not a production SMV update.
7. Open **SMV JS Runtime Proof**. Turn on Airplane mode, then tap **Run SMV Swiss Ephemeris test**.
8. Save or copy the full displayed result. If it starts with `PASS`, send the result text. If it says `FAILED`, send the complete error text instead.

Do not uninstall or update the existing SMV ASTRO, SMV HOROSCOPE or SMV CALENDAR apps as part of this test.

### What the GitHub emulator test does not prove

The physical Realme Android 10 Airplane Mode run has passed for the 06/12/2026 UTC probe. The API 35 CI run is intended to execute the real WASM calculation instead of relying on the unsupported API 29 image. Its result must be checked in the latest Actions report; a skipped test is not a pass. Numerical parity against an independently captured production/browser baseline is still pending; the device output alone is not an independent baseline. Do not start production Native UI migration until both runtime execution and numerical parity are verified.

## Physical-device result recorded

The user ran the latest debug POC on a Realme Android 10 phone with network unavailable and captured:

- Result: `PASS — Real SMV Swiss Ephemeris WASM executed offline`
- Runtime: AndroidX JavaScriptEngine 1.1.1; no WebView screen created
- WASM: 561,871 bytes
- `sepl_18.se1`: 864,591 bytes
- `semo_18.se1`: 1,304,771 bytes
- UTC 2026-12-06 00:00:00: Sun longitude 229.62723135392477°, Moon longitude 195.81652228563531°, Lahiri ayanamsa 24.23327044463983°.

These are observed POC outputs, not yet an independently captured browser baseline. Do not use them as parity assertions until the same settings and instant are run through the approved production/browser engine.
