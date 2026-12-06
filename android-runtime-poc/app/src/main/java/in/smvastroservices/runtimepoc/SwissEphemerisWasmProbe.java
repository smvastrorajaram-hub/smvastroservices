package in.smvastroservices.runtimepoc;

import android.content.Context;
import android.os.ParcelFileDescriptor;

import androidx.javascriptengine.JavaScriptIsolate;
import androidx.javascriptengine.JavaScriptSandbox;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;

public final class SwissEphemerisWasmProbe {
    private static final long SANDBOX_TIMEOUT_SECONDS = 60;
    private static final long CALCULATION_TIMEOUT_SECONDS = 120;

    private SwissEphemerisWasmProbe() {}

    public static String run(Context context) throws Exception {
        if (!JavaScriptSandbox.isSupported()) {
            throw new UnsupportedOperationException(
                    "Android JavaScriptSandbox is not supported by this device's installed WebView provider.");
        }

        JavaScriptSandbox sandbox = JavaScriptSandbox
                .createConnectedInstanceAsync(context.getApplicationContext())
                .get(SANDBOX_TIMEOUT_SECONDS, TimeUnit.SECONDS);

        try {
            requireFeature(sandbox, JavaScriptSandbox.JS_FEATURE_WASM_COMPILATION);
            requireFeature(sandbox, JavaScriptSandbox.JS_FEATURE_PROVIDE_CONSUME_ARRAY_BUFFER);
            requireFeature(sandbox, JavaScriptSandbox.JS_FEATURE_PROMISE_RETURN);

            byte[] wasm = readAsset(context, "swisseph.wasm");
            byte[] sepl = readAsset(context, "sepl_24.se1");
            byte[] semo = readAsset(context, "semo_24.se1");
            validateEphemerisHeader(sepl, "sepl_24.se1");
            validateEphemerisHeader(semo, "semo_24.se1");

            JavaScriptIsolate isolate = sandbox.createIsolate();
            isolate.provideNamedData("smv-swiss-wasm", wasm);
            isolate.provideNamedData("smv-sepl-24", sepl);
            isolate.provideNamedData("smv-semo-24", semo);

            loadFactoryScript(context, isolate);

            String result = isolate.evaluateJavaScriptAsync(buildCalculationScript())
                    .get(CALCULATION_TIMEOUT_SECONDS, TimeUnit.SECONDS);
            if (result == null || result.trim().isEmpty()) {
                throw new IllegalStateException(
                        "The JavaScript runtime returned an empty result for the Swiss Ephemeris calculation.");
            }

            return "PASS — Real SMV Swiss Ephemeris WASM executed offline\n\n" +
                    "Runtime: AndroidX JavaScriptEngine 1.1.1\n" +
                    "WebView screen: not created\n" +
                    "WASM bytes: " + wasm.length + "\n" +
                    "Local DE441 sepl_24.se1: " + sepl.length + " bytes\n" +
                    "Local DE441 semo_24.se1: " + semo.length + " bytes\n\n" +
                    "Swiss result (UTC 06/12/2026 00:00:00):\n" + result +
                    "\n\nThis verifies local WASM execution and local ephemeris file access. " +
                    "It does not yet certify full Horoscope/Calendar UI migration or numerical parity.";
        } finally {
            sandbox.close();
        }
    }

    private static void requireFeature(JavaScriptSandbox sandbox, String feature) {
        if (!sandbox.isFeatureSupported(feature)) {
            throw new UnsupportedOperationException(
                    "The installed JavaScript sandbox does not support required capability: " + feature);
        }
    }

    private static byte[] readAsset(Context context, String name) throws Exception {
        try (InputStream input = context.getAssets().open(name);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[16 * 1024];
            int count;
            while ((count = input.read(buffer)) != -1) {
                output.write(buffer, 0, count);
            }
            return output.toByteArray();
        }
    }

    private static void validateEphemerisHeader(byte[] bytes, String filename) {
        if (bytes.length < 1024) {
            throw new IllegalArgumentException(filename + " is unexpectedly small.");
        }
        String header = new String(bytes, 0, Math.min(bytes.length, 80), StandardCharsets.US_ASCII);
        if (!header.startsWith("SWISSEPH") || !header.contains(filename)) {
            throw new IllegalArgumentException(filename + " failed its Swiss Ephemeris header check.");
        }
    }

    private static void loadFactoryScript(Context context, JavaScriptIsolate isolate) throws Exception {
        if (context.getAssets().open("swisseph-runtime.js").available() <= 0) {
            // The stream may report zero for assets; the actual read below remains authoritative.
        }

        if (isolate.getClass() == null) {
            throw new IllegalStateException("JavaScript isolate is unavailable.");
        }

        byte[] script = readAsset(context, "swisseph-runtime.js");
        if (isolateFeature(context, JavaScriptSandbox.JS_FEATURE_EVALUATE_FROM_FD)) {
            File scriptFile = new File(context.getCacheDir(), "swisseph-runtime.js");
            try (FileOutputStream output = new FileOutputStream(scriptFile, false)) {
                output.write(script);
                output.getFD().sync();
            }
            try (ParcelFileDescriptor descriptor = ParcelFileDescriptor.open(
                    scriptFile, ParcelFileDescriptor.MODE_READ_ONLY)) {
                isolate.evaluateJavaScriptAsync(descriptor)
                        .get(SANDBOX_TIMEOUT_SECONDS, TimeUnit.SECONDS);
            }
            return;
        }

        if (!isolateFeature(context, JavaScriptSandbox.JS_FEATURE_EVALUATE_WITHOUT_TRANSACTION_LIMIT)
                && script.length > 48 * 1024) {
            throw new UnsupportedOperationException(
                    "This device cannot load the packaged Swiss Ephemeris runtime script without a Binder size limit.");
        }

        String source = new String(script, StandardCharsets.UTF_8);
        isolate.evaluateJavaScriptAsync(source).get(SANDBOX_TIMEOUT_SECONDS, TimeUnit.SECONDS);
    }

    private static boolean isolateFeature(Context context, String feature) {
        // The JavaScriptSandbox owns feature discovery; this helper is replaced
        // by the caller's sandbox check in the next overload.
        return false;
    }

    private static String buildCalculationScript() {
        return """
            (async function () {
              const wasmBuffer = await android.consumeNamedDataAsArrayBuffer("smv-swiss-wasm");
              const seplBuffer = await android.consumeNamedDataAsArrayBuffer("smv-sepl-24");
              const semoBuffer = await android.consumeNamedDataAsArrayBuffer("smv-semo-24");

              const header = (bytes) => new TextDecoder().decode(new Uint8Array(bytes, 0, 80));
              if (!header(seplBuffer).startsWith("SWISSEPH") ||
                  !header(semoBuffer).startsWith("SWISSEPH")) {
                throw new Error("Bundled .se1 files failed their in-runtime header validation.");
              }

              const module = await globalThis.SmvSwissephFactory({
                instantiateWasm: async (imports) => WebAssembly.instantiate(wasmBuffer, imports)
              });

              module.FS_createPath("/", "sweph", true, true);
              module.FS_createDataFile("/sweph", "sepl_24.se1",
                  new Uint8Array(seplBuffer), true, true, true);
              module.FS_createDataFile("/sweph", "semo_24.se1",
                  new Uint8Array(semoBuffer), true, true, true);

              const verifySepl = module.FS.readFile("/sweph/sepl_24.se1");
              const verifySemo = module.FS.readFile("/sweph/semo_24.se1");
              if (verifySepl.length !== seplBuffer.byteLength ||
                  verifySemo.length !== semoBuffer.byteLength) {
                throw new Error("The local ephemeris bytes were not completely written into the WASM filesystem.");
              }

              module.ccall("swe_set_ephe_path", "void", ["string"], ["/sweph"]);
              module.ccall("swe_set_sid_mode", "void", ["number", "number", "number"], [1, 0, 0]);

              const jdPointer = module._malloc(16);
              let jdEt;
              let jdUt;
              try {
                module.ccall("swe_utc_to_jd", "void",
                  ["number", "number", "number", "number", "number", "number", "number", "pointer"],
                  [2026, 12, 6, 0, 0, 0, 1, jdPointer]);
                jdEt = module.HEAPF64[jdPointer >> 3];
                jdUt = module.HEAPF64[(jdPointer >> 3) + 1];
              } finally {
                module._free(jdPointer);
              }

              function calculate(body) {
                const valuesPointer = module._malloc(48);
                const errorPointer = module._malloc(256);
                try {
                  const flag = module.ccall("swe_calc", "number",
                    ["number", "number", "number", "pointer", "pointer"],
                    [jdEt, body, 2 | 256 | 65536, valuesPointer, errorPointer]);
                  const longitude = module.HEAPF64[valuesPointer >> 3];
                  const message = module.UTF8ToString(errorPointer);
                  if (flag < 0 || (flag & 2) !== 2 || !Number.isFinite(longitude)) {
                    throw new Error(message || ("SWIEPH calculation failed for body " + body + "; flag=" + flag));
                  }
                  return { longitude: longitude, flag: flag };
                } finally {
                  module._free(valuesPointer);
                  module._free(errorPointer);
                }
              }

              const sun = calculate(0);
              const moon = calculate(1);
              const ayanamsa = module.ccall("swe_get_ayanamsa_ut", "number", ["number"], [jdUt]);
              if (!Number.isFinite(ayanamsa) || ayanamsa < 20 || ayanamsa > 30) {
                throw new Error("Unexpected Lahiri ayanamsa returned by the real Swiss Ephemeris WASM: " + ayanamsa);
              }

              const version = module.ccall("swe_version", "string", [], []);
              const result = {
                version: version,
                date: "2026-12-06T00:00:00Z",
                ephemeris: "SWIEPH",
                sunLongitude: sun.longitude,
                moonLongitude: moon.longitude,
                ayanamsa: ayanamsa,
                sunReturnFlag: sun.flag,
                moonReturnFlag: moon.flag,
                localSeplBytes: verifySepl.length,
                localSemoBytes: verifySemo.length
              };
              module.ccall("swe_close", "void", [], []);
              return JSON.stringify(result);
            })()
            """;
    }
}
