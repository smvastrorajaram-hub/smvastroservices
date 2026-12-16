package in.smvastroservices.nativeengine;

import android.content.Context;
import android.os.ParcelFileDescriptor;
import android.os.Build;

import androidx.javascriptengine.JavaScriptIsolate;
import androidx.javascriptengine.JavaScriptSandbox;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * Local-only calculation bridge shared by SMV HOROSCOPE and SMV CALENDAR.
 * The API accepts and returns JSON objects; no DOM, WebView, or network bridge is used.
 */
public final class SmvNativeCalculationRuntime implements AutoCloseable {
    public enum Engine { HOROSCOPE, CALENDAR }

    private static final long SANDBOX_TIMEOUT_SECONDS = 60;
    private static final long CALCULATION_TIMEOUT_SECONDS = 180;
    private static final String[] SUFFIXES = {"00", "06", "12", "18", "24", "30"};

    private final Context context;
    private final Engine engine;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private JavaScriptSandbox sandbox;
    private JavaScriptIsolate isolate;
    private volatile boolean closed;
    // Asset bytes are read on helper threads while the JavaScript sandbox process connects,
    // so the (slow) sandbox start and the (slow) asset reads overlap instead of adding up.
    private final Map<String, CompletableFuture<byte[]>> preloaded = new HashMap<>();

    private static final Map<Engine, CompletableFuture<SmvNativeCalculationRuntime>> SHARED = new EnumMap<>(Engine.class);

    /**
     * Process-wide runtime. Call this from Application.onCreate() so the engine is already
     * starting while the first Activity is being drawn; the Activity then calls it again and
     * receives the same (possibly already completed) future. The shared runtime must not be
     * closed by an Activity.
     */
    public static synchronized CompletableFuture<SmvNativeCalculationRuntime> shared(Context context, Engine engine) {
        CompletableFuture<SmvNativeCalculationRuntime> existing = SHARED.get(engine);
        if (existing != null && !existing.isCompletedExceptionally()) return existing;
        CompletableFuture<SmvNativeCalculationRuntime> created = create(context, engine);
        SHARED.put(engine, created);
        return created;
    }

    private SmvNativeCalculationRuntime(Context context, Engine engine) {
        this.context = context.getApplicationContext();
        this.engine = engine;
    }

    public static CompletableFuture<SmvNativeCalculationRuntime> create(Context context, Engine engine) {
        SmvNativeCalculationRuntime runtime = new SmvNativeCalculationRuntime(context, engine);
        CompletableFuture<SmvNativeCalculationRuntime> result = new CompletableFuture<>();
        runtime.worker.execute(() -> {
            try {
                runtime.initializeBlocking();
                result.complete(runtime);
            } catch (Throwable error) {
                runtime.close();
                result.completeExceptionally(error);
            }
        });
        return result;
    }

    private void initializeBlocking() throws Exception {
        if (Build.VERSION.SDK_INT < 26) {
            throw new UnsupportedOperationException("Native JavaScript runtime requires Android 8.0 or newer; the existing online app remains available on older Android versions.");
        }
        if (!JavaScriptSandbox.isSupported()) {
            throw new UnsupportedOperationException(
                    "Android JavaScriptSandbox is not supported by this device's installed WebView provider.");
        }
        startAssetPreload();
        sandbox = JavaScriptSandbox.createConnectedInstanceAsync(context)
                .get(SANDBOX_TIMEOUT_SECONDS, TimeUnit.SECONDS);
        requireFeature(JavaScriptSandbox.JS_FEATURE_WASM_COMPILATION);
        requireFeature(JavaScriptSandbox.JS_FEATURE_PROVIDE_CONSUME_ARRAY_BUFFER);
        requireFeature(JavaScriptSandbox.JS_FEATURE_PROMISE_RETURN);

        isolate = sandbox.createIsolate();
        provideAsset("native/swisseph.wasm", "smv-swiss-wasm");
        for (String suffix : SUFFIXES) {
            provideAsset("native/sepl_" + suffix + ".se1", "smv-sepl-" + suffix);
            provideAsset("native/semo_" + suffix + ".se1", "smv-semo-" + suffix);
        }

        isolate.evaluateJavaScriptAsync(
                "globalThis.__SMV_RUNTIME_CONFIG__={forceOffline:true};true;")
                .get(SANDBOX_TIMEOUT_SECONDS, TimeUnit.SECONDS);

        String bundle = engine == Engine.HOROSCOPE
                ? "native/smv-native-horoscope.js"
                : "native/smv-native-calendar.js";
        loadScriptAsset(bundle);

        String api = engine == Engine.HOROSCOPE ? "SMVNativeHoroscope" : "SMVNativeCalendar";
        String ready = isolate.evaluateJavaScriptAsync(
                "(async()=>JSON.stringify(await globalThis." + api + ".initialize()))()")
                .get(CALCULATION_TIMEOUT_SECONDS, TimeUnit.SECONDS);
        if (ready == null || ready.trim().isEmpty()) {
            throw new IllegalStateException("Native calculation engine returned an empty initialization result.");
        }
    }

    private void requireFeature(String feature) {
        if (!sandbox.isFeatureSupported(feature)) {
            throw new UnsupportedOperationException(
                    "Installed JavaScript sandbox does not support required capability: " + feature);
        }
    }

    private void startAssetPreload() {
        ExecutorService readers = Executors.newFixedThreadPool(3);
        try {
            String bundle = engine == Engine.HOROSCOPE
                    ? "native/smv-native-horoscope.js" : "native/smv-native-calendar.js";
            queuePreload(readers, bundle);
            queuePreload(readers, "native/swisseph.wasm");
            for (String suffix : SUFFIXES) {
                queuePreload(readers, "native/sepl_" + suffix + ".se1");
                queuePreload(readers, "native/semo_" + suffix + ".se1");
            }
        } finally {
            readers.shutdown();
        }
    }

    private void queuePreload(ExecutorService readers, String assetPath) {
        preloaded.put(assetPath, CompletableFuture.supplyAsync(() -> {
            try {
                return readAsset(assetPath);
            } catch (Exception error) {
                throw new RuntimeException(error);
            }
        }, readers));
    }

    private byte[] assetBytes(String assetPath) throws Exception {
        CompletableFuture<byte[]> pending = preloaded.remove(assetPath);
        if (pending == null) return readAsset(assetPath);
        try {
            return pending.get(SANDBOX_TIMEOUT_SECONDS, TimeUnit.SECONDS);
        } catch (java.util.concurrent.ExecutionException error) {
            return readAsset(assetPath); // one direct retry; the real error surfaces from here
        }
    }

    private void provideAsset(String assetPath, String dataName) throws Exception {
        byte[] bytes = assetBytes(assetPath);
        if (bytes.length == 0) throw new IllegalStateException("Required native runtime asset is empty: " + assetPath);
        isolate.provideNamedData(dataName, bytes);
    }

    private long installTime() {
        try {
            return context.getPackageManager().getPackageInfo(context.getPackageName(), 0).lastUpdateTime;
        } catch (Exception ignored) {
            return Long.MAX_VALUE; // unknown: always rewrite
        }
    }

    private byte[] readAsset(String assetPath) throws Exception {
        try (InputStream input = context.getAssets().open(assetPath, android.content.res.AssetManager.ACCESS_STREAMING);
             ByteArrayOutputStream output = new ByteArrayOutputStream(1 << 20)) {
            byte[] buffer = new byte[32 * 1024];
            int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            return output.toByteArray();
        }
    }

    private void loadScriptAsset(String assetPath) throws Exception {
        byte[] script = assetBytes(assetPath);
        if (script.length == 0) throw new IllegalStateException("Native engine bundle is empty: " + assetPath);
        if (sandbox.isFeatureSupported(JavaScriptSandbox.JS_FEATURE_EVALUATE_FROM_FD)) {
            File scriptFile = new File(context.getCacheDir(), assetPath.substring(assetPath.lastIndexOf('/') + 1));
            // The bundle only changes with an app update, so rewrite it only when the cached copy
            // is missing, has a different size, or is older than the installed APK.
            boolean reuse = scriptFile.isFile() && scriptFile.length() == script.length
                    && scriptFile.lastModified() >= installTime();
            if (!reuse) {
                try (FileOutputStream output = new FileOutputStream(scriptFile, false)) {
                    output.write(script);
                }
                scriptFile.setLastModified(System.currentTimeMillis());
            }
            try (ParcelFileDescriptor descriptor = ParcelFileDescriptor.open(
                    scriptFile, ParcelFileDescriptor.MODE_READ_ONLY)) {
                isolate.evaluateJavaScriptAsync(descriptor)
                        .get(SANDBOX_TIMEOUT_SECONDS, TimeUnit.SECONDS);
            }
            return;
        }
        if (!sandbox.isFeatureSupported(JavaScriptSandbox.JS_FEATURE_EVALUATE_WITHOUT_TRANSACTION_LIMIT)
                && script.length > 48 * 1024) {
            throw new UnsupportedOperationException(
                    "This device cannot load the native calculation bundle within its JavaScript transaction limit.");
        }
        isolate.evaluateJavaScriptAsync(new String(script, StandardCharsets.UTF_8))
                .get(SANDBOX_TIMEOUT_SECONDS, TimeUnit.SECONDS);
    }

    public CompletableFuture<JSONObject> calculate(JSONObject input) {
        if (input == null) throw new IllegalArgumentException("Calculation input must not be null.");
        if (closed) throw new IllegalStateException("Native calculation runtime is closed.");
        return CompletableFuture.supplyAsync(() -> {
            try {
                String api = engine == Engine.HOROSCOPE ? "SMVNativeHoroscope" : "SMVNativeCalendar";
                String method = engine == Engine.HOROSCOPE ? "calculate" : "execute";
                String expression = "(async()=>JSON.stringify(await globalThis." + api + "." + method +
                        "(JSON.parse(" + JSONObject.quote(input.toString()) + "))))()";
                String raw = isolate.evaluateJavaScriptAsync(expression)
                        .get(CALCULATION_TIMEOUT_SECONDS, TimeUnit.SECONDS);
                if (raw == null || raw.trim().isEmpty()) {
                    throw new IllegalStateException("Native calculation returned an empty result.");
                }
                String json = raw.trim();
                if (json.startsWith("\"")) json = new JSONArray("[" + json + "]").getString(0);
                return new JSONObject(json);
            } catch (Exception error) {
                throw new RuntimeException("SMV " + engine.name() + " native calculation failed: " +
                        String.valueOf(error.getMessage()), error);
            }
        }, worker);
    }

    /**
     * Run the shared 43-area narrative prediction engine against a previously calculated
     * natal chart. It is intentionally a separate on-demand call so Basic and Advanced
     * calculations do not pay the cost of generating all 43 predictions.
     */
    public CompletableFuture<JSONObject> predictAll(JSONObject chart, JSONObject options) {
        if (engine != Engine.HOROSCOPE) {
            throw new IllegalStateException("Life-area predictions are available only for the Horoscope engine.");
        }
        if (chart == null || chart.optJSONObject("lagna") == null || chart.optJSONArray("planets") == null) {
            throw new IllegalArgumentException("A complete natal chart is required for Predictions.");
        }
        if (closed) throw new IllegalStateException("Native calculation runtime is closed.");
        final JSONObject safeOptions = options == null ? new JSONObject() : options;
        return CompletableFuture.supplyAsync(() -> {
            try {
                String expression = "JSON.stringify(globalThis.SMVNativeHoroscope.predictAll(JSON.parse(" +
                        JSONObject.quote(chart.toString()) + "),JSON.parse(" +
                        JSONObject.quote(safeOptions.toString()) + ")))";
                String raw = isolate.evaluateJavaScriptAsync(expression)
                        .get(CALCULATION_TIMEOUT_SECONDS, TimeUnit.SECONDS);
                if (raw == null || raw.trim().isEmpty()) {
                    throw new IllegalStateException("Native Prediction Engine returned an empty result.");
                }
                String json = raw.trim();
                if (json.startsWith("\"")) json = new JSONArray("[" + json + "]").getString(0);
                return new JSONObject(json);
            } catch (Exception error) {
                throw new RuntimeException("SMV HOROSCOPE 43-domain Prediction calculation failed: " +
                        String.valueOf(error.getMessage()), error);
            }
        }, worker);
    }

    /** Resolve the selected birth wall-clock time to its exact IANA UTC offset and UTC instant. */
    public CompletableFuture<JSONObject> resolveBirthTime(JSONObject input) {
        if (engine != Engine.HOROSCOPE) {
            throw new IllegalStateException("UTC birth-time preview is available only for the Horoscope engine.");
        }
        if (input == null) throw new IllegalArgumentException("Birth-time input must not be null.");
        if (closed) throw new IllegalStateException("Native calculation runtime is closed.");
        return CompletableFuture.supplyAsync(() -> {
            try {
                String expression = "JSON.stringify(globalThis.SMVNativeHoroscope.resolveBirthTime(JSON.parse(" +
                        JSONObject.quote(input.toString()) + ")))";
                String raw = isolate.evaluateJavaScriptAsync(expression)
                        .get(CALCULATION_TIMEOUT_SECONDS, TimeUnit.SECONDS);
                if (raw == null || raw.trim().isEmpty()) {
                    throw new IllegalStateException("Native UTC resolver returned an empty result.");
                }
                String json = raw.trim();
                if (json.startsWith("\"")) json = new JSONArray("[" + json + "]").getString(0);
                return new JSONObject(json);
            } catch (Exception error) {
                throw new RuntimeException("SMV HOROSCOPE UTC preview failed: " +
                        String.valueOf(error.getMessage()), error);
            }
        }, worker);
    }

    /**
     * Birth-chart Gochara for the native Basic Calculation report: special Saturn
     * periods from the natal Moon Rasi and the next favourable Jupiter period.
     */
    public CompletableFuture<JSONObject> gochara(JSONObject input) {
        if (engine != Engine.HOROSCOPE) {
            throw new IllegalStateException("Gochara periods are available only for the Horoscope engine.");
        }
        if (input == null) throw new IllegalArgumentException("Gochara input must not be null.");
        if (closed) throw new IllegalStateException("Native calculation runtime is closed.");
        return CompletableFuture.supplyAsync(() -> {
            try {
                String expression = "(async()=>JSON.stringify(await globalThis.SMVNativeHoroscope.gochara(JSON.parse(" +
                        JSONObject.quote(input.toString()) + "))))()";
                String raw = isolate.evaluateJavaScriptAsync(expression)
                        .get(CALCULATION_TIMEOUT_SECONDS, TimeUnit.SECONDS);
                if (raw == null || raw.trim().isEmpty()) {
                    throw new IllegalStateException("Native Gochara calculation returned an empty result.");
                }
                String json = raw.trim();
                if (json.startsWith("\"")) json = new JSONArray("[" + json + "]").getString(0);
                return new JSONObject(json);
            } catch (Exception error) {
                throw new RuntimeException("SMV HOROSCOPE Gochara calculation failed: " +
                        String.valueOf(error.getMessage()), error);
            }
        }, worker);
    }

    /**
     * Native Marriage Matching: Nakshatra Porutham plus the Deep Marriage Matching Analysis
     * (15-year Dasa-Bhukti forecast included). input.mode is "full" (two birth charts) or
     * "star" (Rasi + Nakshatra only).
     */
    public CompletableFuture<JSONObject> marriage(JSONObject input) {
        return invokeHoroscopeApi("marriage", input, "Marriage Matching");
    }

    /**
     * Marriage-relevant life results (areas of the 43 Deep Prediction areas) for one partner.
     * input.side is "bride" or "groom"; input.areas optionally limits the areas per call.
     */
    public CompletableFuture<JSONObject> marriageLife(JSONObject input) {
        return invokeHoroscopeApi("marriageLife", input, "Marriage life results");
    }

    private CompletableFuture<JSONObject> invokeHoroscopeApi(String method, JSONObject input, String label) {
        if (engine != Engine.HOROSCOPE) {
            throw new IllegalStateException(label + " is available only for the Horoscope engine.");
        }
        if (input == null) throw new IllegalArgumentException(label + " input must not be null.");
        if (closed) throw new IllegalStateException("Native calculation runtime is closed.");
        return CompletableFuture.supplyAsync(() -> {
            try {
                String expression = "(async()=>JSON.stringify(await globalThis.SMVNativeHoroscope." + method +
                        "(JSON.parse(" + JSONObject.quote(input.toString()) + "))))()";
                String raw = isolate.evaluateJavaScriptAsync(expression)
                        .get(CALCULATION_TIMEOUT_SECONDS, TimeUnit.SECONDS);
                if (raw == null || raw.trim().isEmpty()) {
                    throw new IllegalStateException(label + " returned an empty result.");
                }
                String json = raw.trim();
                if (json.startsWith("\"")) json = new JSONArray("[" + json + "]").getString(0);
                return new JSONObject(json);
            } catch (Exception error) {
                throw new RuntimeException("SMV " + label + " failed: " + String.valueOf(error.getMessage()), error);
            }
        }, worker);
    }

    @Override
    public void close() {
        closed = true;
        worker.shutdownNow();
        if (sandbox != null) {
            sandbox.close();
            sandbox = null;
            isolate = null;
        }
    }
}
