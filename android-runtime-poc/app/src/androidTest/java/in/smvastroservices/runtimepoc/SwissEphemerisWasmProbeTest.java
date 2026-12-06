package in.smvastroservices.runtimepoc;

import static org.junit.Assert.assertTrue;

import androidx.javascriptengine.JavaScriptSandbox;
import androidx.test.core.app.ApplicationProvider;
import androidx.test.ext.junit.runners.AndroidJUnit4;

import org.junit.Assume;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public final class SwissEphemerisWasmProbeTest {
    @Test
    public void actualSwissEphemerisRunsWithoutNetworkOrWebViewScreen() throws Exception {
        // Some API 29 emulator images ship a WebView provider without the
        // JavaScriptSandbox feature. Report that environment as skipped rather
        // than disguising it as a Swiss Ephemeris execution failure.
        Assume.assumeTrue(
                "SKIPPED: installed WebView provider does not support AndroidX JavaScriptSandbox; " +
                        "run the physical-device POC on a supported provider.",
                JavaScriptSandbox.isSupported());

        String result = SwissEphemerisWasmProbe.run(
                ApplicationProvider.getApplicationContext());

        assertTrue(result, result.startsWith(
                "PASS — Real SMV Swiss Ephemeris WASM executed offline"));
        assertTrue(result, result.contains("WebView screen: not created"));
        assertTrue(result, result.contains("sunLongitude"));
        assertTrue(result, result.contains("moonLongitude"));
        assertTrue(result, result.contains("ayanamsa"));
    }
}
