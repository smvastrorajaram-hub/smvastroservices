package in.smvastroservices.horoscope;

import android.content.Context;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Keeps report text in the one selected language. Display only; data is not changed. */
final class LanguageGuard {
    private static final String[][] TERMS = {
        {"Atmakaraka", "ஆத்மகாரகன்"}, {"Amatyakaraka", "அமாத்யகாரகன்"}, {"Bhratrukaraka", "பிராத்ருகாரகன்"},
        {"Putrakaraka", "புத்ரகாரகன்"}, {"Gnatikaraka", "ஞாதிகாரகன்"}, {"Semi-sextile", "அரை ஷஷ்டாஷ்டகப் பார்வை"},
        {"Sextile", "60° பார்வை"}, {"Square", "90° பார்வை"}};

    private static final String[][] ALIASES = {
        {"லக்கினம்", "Lagna"}, {"அசுவினி", "Ashwini"}, {"அஸ்தம்", "Hasta"}, {"மார்கழி", "Margazhi"}};

    private LanguageGuard() {}

    static void title(LinearLayout parent, Context context, String ta, String english, boolean en) {
        NativeUi.addCreamTitleBox(parent, context, ta, english);
        ViewGroup box = (ViewGroup) parent.getChildAt(parent.getChildCount() - 1);
        box.getChildAt(en ? 0 : 1).setVisibility(View.GONE);
    }

    static void apply(View view, boolean en) {
        if (view instanceof TextView && !(view instanceof EditText)) {
            TextView text = (TextView) view;
            String before = text.getText().toString();
            String after = en ? english(before) : tamil(before);
            if (!after.equals(before)) text.setText(after);
        } else if (view instanceof ViewGroup) {
            ViewGroup group = (ViewGroup) view;
            for (int i = 0; i < group.getChildCount(); i++) apply(group.getChildAt(i), en);
        }
    }

    private static boolean hasTamil(String s) {
        for (int i = 0; i < s.length(); i++) if (s.charAt(i) >= 0x0B80 && s.charAt(i) <= 0x0BFF) return true;
        return false;
    }

    private static String tamil(String value) {
        for (String[] term : TERMS) if (value.equals(term[0])) return term[1];
        return value;
    }

    static String english(String value) {
        if (!hasTamil(value)) return value;
        // "Tamil / English" or two-line bilingual labels: keep the English side.
        for (String separator : new String[]{"\n", " / "}) {
            String[] parts = value.split(separator);
            if (parts.length != 2) continue;
            for (int i = 0; i < 2; i++) {
                if (hasTamil(parts[i]) && !hasTamil(parts[1 - i]) && parts[1 - i].matches("(?s).*[A-Za-z]{3}.*"))
                    return parts[1 - i];
            }
        }
        // Lists of data words (planet, rasi, nakshatra ...).
        StringBuilder out = new StringBuilder();
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("[^,·:;()\\n/]+|[,·:;()\\n/]").matcher(value);
        while (m.find()) {
            String token = m.group(), core = token.trim();
            if (!hasTamil(core)) { out.append(token); continue; }
            String word = HoroscopeText.word(core, true);
            for (String[] alias : ALIASES) if (alias[0].equals(core)) word = alias[1];
            out.append(token.replace(core, word));
        }
        return out.toString();
    }
}
