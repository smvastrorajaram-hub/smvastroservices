package in.smvastroservices.runtimepoc;

import static org.junit.Assert.assertTrue;

import androidx.test.filters.SdkSuppress;
import androidx.test.filters.SmallTest;
import androidx.test.filters.Suppress;

import androidx.test.core.app.ApplicationProvider;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.InstrumentationRegistry;

import androidx.test.platform.app.InstrumentationRegistry as PlatformInstrumentationRegistry;

import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public final class SwissEphemerisWasmProbeTest {
    @Test
    public void actualSwissEphemerisRunsWithoutNetworkOrWebViewScreen() throws Exception {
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
