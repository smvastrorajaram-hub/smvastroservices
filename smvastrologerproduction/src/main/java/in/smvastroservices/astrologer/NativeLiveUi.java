package in.smvastroservices.astrologer;

import android.content.Context;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import in.smvastroservices.live.LiveUi;

/** Connects the shared online dashboards (smvlive) to this app's own NativeUi design. */
final class NativeLiveUi implements LiveUi {
    @Override public int ink() { return NativeUi.INK; }
    @Override public int muted() { return NativeUi.MUTED; }
    @Override public int accent() { return NativeUi.ACCENT; }
    @Override public int surface() { return NativeUi.surfaceColor(); }
    @Override public int radius() { return NativeUi.radiusDp(); }
    @Override public void stylePage(LinearLayout page) { NativeUi.stylePage(page); }
    @Override public void addHeader(LinearLayout page, Context context, String title, String subtitle) { NativeUi.addHeader(page, context, title, subtitle); }
    @Override public void styleLabel(TextView view) { NativeUi.styleLabel(view); }
    @Override public void styleField(EditText field) { NativeUi.styleField(field); }
    @Override public void styleButton(Button button) { NativeUi.styleButton(button); }
    @Override public void styleStatus(TextView view) { NativeUi.styleStatus(view); }
    @Override public void styleOutput(TextView view) { NativeUi.styleOutput(view); }
    @Override public void styleCard(TextView view) { NativeUi.styleCard(view); }
}
