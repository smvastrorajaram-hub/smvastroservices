package in.smvastroservices.calendar;

import android.app.Application;

import in.smvastroservices.nativeengine.SmvNativeCalculationRuntime;

/**
 * Starts the offline calculation engine as soon as the process starts, so it is already
 * initialising while the first screen is being drawn. No calculation code is changed.
 */
public final class SmvCalendarApp extends Application {
    @Override public void onCreate() {
        super.onCreate();
        try {
            SmvNativeCalculationRuntime.shared(this, SmvNativeCalculationRuntime.Engine.CALENDAR);
        } catch (Throwable ignored) {
            // The Activity requests the shared runtime again and reports any failure to the user.
        }
    }
}
