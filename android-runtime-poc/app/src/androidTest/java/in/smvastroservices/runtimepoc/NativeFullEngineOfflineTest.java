package in.smvastroservices.runtimepoc;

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

import java.util.Locale;
import java.util.concurrent.TimeUnit;

@RunWith(AndroidJUnit4.class)
public final class NativeFullEngineOfflineTest {
    // Boundary-focused matrix for the complete supported 600–2999 year range.
    // 651 explicitly guards the three-digit input / four-digit internal ISO form.
    private static final int[] YEARS = {600, 651, 1800, 1992, 2399, 2400, 2999};

    private JSONObject testInput(int year) throws Exception {
        JSONObject input = NativeInputParser.createInput(
                String.format(Locale.US, "31/07/%d", year), "10:05:25 PM",
                "11.23", "78.88", "Asia/Kolkata", "en",
                "SMV Native Test " + year);
        assertTrue("Native parser must preserve the normalized year for " + year,
                String.format(Locale.US, "%04d-07-31", year).equals(input.optString("date")));
        return input;
    }

    @Test
    public void completeHoroscopeEngineRunsInsideOfflineNativeRuntimeAcrossYearBoundaries() throws Exception {
        Assume.assumeTrue("AndroidX JavaScriptSandbox is unavailable on this WebView provider.",
                JavaScriptSandbox.isSupported());
        SmvNativeCalculationRuntime runtime = SmvNativeCalculationRuntime.create(
                ApplicationProvider.getApplicationContext(),
                SmvNativeCalculationRuntime.Engine.HOROSCOPE).get(180, TimeUnit.SECONDS);
        try {
            for (int year : YEARS) {
                JSONObject result = runtime.calculate(testInput(year)).get(240, TimeUnit.SECONDS);
                assertTrue("Horoscope failed for year " + year + ": " + result,
                        result.optBoolean("ok"));
                JSONObject chart = result.optJSONObject("chart");
                assertNotNull("Complete native Horoscope chart is missing for " + year, chart);
                JSONArray planets = chart.optJSONArray("planets");
                assertNotNull("Native Horoscope planet list is missing for " + year, planets);
                assertTrue("Expected the complete nine-body chart for " + year, planets.length() >= 9);
                assertNotNull("Native Horoscope metadata is missing for " + year, result.optJSONObject("meta"));
            }
        } finally {
            runtime.close();
        }
    }

    @Test
    public void existingCalendarWorkerRunsPanchangamAndPanchaPakshiOfflineAcrossYearBoundaries() throws Exception {
        Assume.assumeTrue("AndroidX JavaScriptSandbox is unavailable on this WebView provider.",
                JavaScriptSandbox.isSupported());
        SmvNativeCalculationRuntime runtime = SmvNativeCalculationRuntime.create(
                ApplicationProvider.getApplicationContext(),
                SmvNativeCalculationRuntime.Engine.CALENDAR).get(180, TimeUnit.SECONDS);
        try {
            for (int year : YEARS) {
                JSONObject result = runtime.calculate(testInput(year)).get(240, TimeUnit.SECONDS);
                assertTrue("Calendar failed for year " + year + ": " + result,
                        result.optBoolean("ok"));
                assertNotNull("Full existing Calendar worker result is missing for " + year,
                        result.optJSONObject("calendar"));
                assertNotNull("Native Panchangam result is missing for " + year,
                        result.optJSONObject("panchang"));
                assertNotNull("Native Pancha Pakshi result is missing for " + year,
                        result.optJSONObject("panchaPakshi"));
                assertTrue("Existing Calendar worker was not selected for " + year,
                        "existing-calendar-worker".equals(result.optString("calculationSource")));
            }
        } finally {
            runtime.close();
        }
    }
}
