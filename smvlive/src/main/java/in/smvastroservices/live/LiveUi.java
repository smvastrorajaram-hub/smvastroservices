package in.smvastroservices.live;

import android.content.Context;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * The only thing the shared dashboards know about look-and-feel. Each Android app
 * (SMV ASTRO, SMV CUSTOMER, SMV ASTROLOGER, SMV ADMIN) implements this by delegating to its
 * own existing NativeUi, so the dashboard screens keep that app's own native design.
 */
public interface LiveUi {
    int ink();
    int muted();
    int accent();

    /** Default surface and corner radius keep older NativeUi adapters source-compatible. */
    default int surface() { return 0xFFFFFFFF; }
    default int radius() { return 16; }

    void stylePage(LinearLayout page);
    void addHeader(LinearLayout page, Context context, String title, String subtitle);
    void styleLabel(TextView view);
    void styleField(EditText field);
    void styleButton(Button button);
    void styleStatus(TextView view);
    void styleOutput(TextView view);
    void styleCard(TextView view);
}
