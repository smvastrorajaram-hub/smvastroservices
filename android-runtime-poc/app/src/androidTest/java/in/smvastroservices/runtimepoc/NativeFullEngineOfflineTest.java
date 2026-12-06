package in.smvastroservices.runtimepoc;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import androidx.test.core.app.ApplicationProvider;
import androidx.test.ext.junit.runners.AndroidJUnit4;

import in.smvastroservices.nativeengine.NativeInputParser;
import in.smvastroservices.nativeengine.SmvNativeCalculationRuntime;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Assume;
import org.junit.Test;
import org.junit.runner.RunWith;

import androidx.javascriptengine.JavaScriptSandbox;

import java.util.concurrent.TimeUnit;

@RunWith(AndroidJUnit4.class)
public final class NativeFullEngineOfflineTest {
    private JSONObject testInput() throws Exception {
        return NativeInputParser.createInput(
                "31/07/1992", "10:05:25 PM", "11.23", "78.88",
                "Asia/Kolkata", "en", "SMV Native Test");
    }

    @Test
    public void completeHoroscopeEngineRunsInsideOfflineNativeRuntime() throws Exception {
        Assume.assumeTrue("AndroidX JavaScriptSandbox is unavailable on this WebView provider.",
                JavaScriptSandbox.isSupported());
        SmvNativeCalculationRuntime runtime = SmvNativeCalculationRuntime.create(
                ApplicationProvider.getApplicationContext(),
                SmvNativeCalculationRuntime.Engine.HOROSCOPE).get(180, TimeUnit.SECONDS);
        try {
            JSONObject result = runtime.calculate(testInput()).get(240, TimeUnit.SECONDS);
            assertTrue(result.toString(), result.optBoolean("ok"));
            JSONObject chart = result.optJSONObject("chart");
            assertNotNull("Complete native Horoscope chart is missing.", chart);
            JSONArray planets = chart.optJSONArray("planets");
            assertNotNull("Native Horoscope planet list is missing.", planets);
            assertTrue("Expected the complete nine-body chart.", planets.length() >= 9);
            assertNotNull("Native Horoscope metadata is missing.", result.optJSONObject("meta"));
        } finally {
            runtime.close();
        }
    }

    @Test
    public void existingCalendarWorkerRunsPanchangamAndPanchaPakshiOffline() throws Exception {
        Assume.assumeTrue("AndroidX JavaScriptSandbox is unavailable on this WebView provider.",
                JavaScriptSandbox.isSupported());
        SmvNativeCalculationRuntime runtime = SmvNativeCalculationRuntime.create(
                ApplicationProvider.getApplicationContext(),
                SmvNativeCalculationRuntime.Engine.CALENDAR).get(180, TimeUnit.SECONDS);
        try {
            JSONObject result = runtime.calculate(testInput()).get(240, TimeUnit.SECONDS);
            assertTrue(result.toString(), result.optBoolean("ok"));
            assertNotNull("Full existing Calendar worker result is missing.", result.optJSONObject("calendar"));
            assertNotNull("Native Panchangam result is missing.", result.optJSONObject("panchang"));
            assertNotNull("Native Pancha Pakshi result is missing.", result.optJSONObject("panchaPakshi"));
            assertTrue("Existing Calendar worker was not selected.",
                    "existing-calendar-worker".equals(result.optString("calculationSource")));
        } finally {
            runtime.close();
        }
    }
}
