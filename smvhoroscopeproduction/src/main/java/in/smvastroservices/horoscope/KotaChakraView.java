package in.smvastroservices.horoscope;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.view.View;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashMap;
import java.util.Map;

/** Native 28-nakshatra Kota Chakra visual, populated only from calculated engine output. */
final class KotaChakraView extends View {
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint line = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint label = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint detail = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint center = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final String[] stars = new String[28];
    private final String[] zones = new String[28];
    private final String[] planets = new String[28];
    private String janma = "";
    private int janmaPada;

    KotaChakraView(Context context) {
        super(context);
        line.setStyle(Paint.Style.STROKE);
        line.setColor(0xFF8E6B4A);
        line.setStrokeWidth(dp(1));
        label.setColor(0xFF4A1620);
        label.setTypeface(Typeface.create("serif", Typeface.BOLD));
        label.setTextAlign(Paint.Align.CENTER);
        detail.setColor(0xFF6A4B3A);
        detail.setTypeface(Typeface.create("serif", Typeface.NORMAL));
        detail.setTextAlign(Paint.Align.CENTER);
        center.setColor(0xFF4A1620);
        center.setTypeface(Typeface.create("serif", Typeface.BOLD));
        center.setTextAlign(Paint.Align.CENTER);
        for (int i = 0; i < 28; i++) {
            stars[i] = "—";
            zones[i] = "";
            planets[i] = "";
        }
    }

    void setData(JSONObject kota) {
        for (int i = 0; i < 28; i++) {
            stars[i] = "—";
            zones[i] = "";
            planets[i] = "";
        }
        if (kota == null) { invalidate(); return; }
        janma = kota.optString("janmaNakshatra", "");
        janmaPada = kota.optInt("janmaNakshatraPada", 0);
        JSONArray list = kota.optJSONArray("nakshatras");
        for (int i = 0; list != null && i < list.length(); i++) {
            JSONObject item = list.optJSONObject(i);
            if (item == null) continue;
            int relative = item.optInt("relative", 0);
            if (relative < 1 || relative > 28) continue;
            stars[relative - 1] = item.optString("nakshatra", "—");
            zones[relative - 1] = item.optString("zone", "");
        }
        Map<Integer, StringBuilder> byStar = new HashMap<>();
        JSONArray all = kota.optJSONArray("planets");
        for (int i = 0; all != null && i < all.length(); i++) {
            JSONObject planet = all.optJSONObject(i);
            if (planet == null) continue;
            int relative = planet.optInt("relativeNakshatra", 0);
            if (relative < 1 || relative > 28) continue;
            StringBuilder value = byStar.get(relative);
            if (value == null) { value = new StringBuilder(); byStar.put(relative, value); }
            if (value.length() > 0) value.append(' ');
            value.append(shortPlanet(planet.optString("planet", "")));
        }
        for (Map.Entry<Integer, StringBuilder> entry : byStar.entrySet()) {
            planets[entry.getKey() - 1] = entry.getValue().toString();
        }
        invalidate();
    }

    @Override protected void onMeasure(int widthSpec, int heightSpec) {
        int width = MeasureSpec.getSize(widthSpec);
        int side = Math.min(width, dp(420));
        setMeasuredDimension(width, side + dp(8));
    }

    @Override protected void onDraw(Canvas canvas) {
        float density = getResources().getDisplayMetrics().density;
        float side = Math.min(getWidth() - dp(8), dp(420));
        float cell = side / 8f;
        float left = (getWidth() - side) / 2f;
        float top = dp(4);
        label.setTextSize(Math.max(dp(7), cell * 0.19f));
        detail.setTextSize(Math.max(dp(6), cell * 0.15f));
        center.setTextSize(Math.max(dp(13), cell * 0.34f));

        for (int i = 0; i < 28; i++) {
            int x, y;
            if (i < 8) { x = i; y = 0; }
            else if (i < 15) { x = 7; y = i - 7; }
            else if (i < 22) { x = 21 - i; y = 7; }
            else { x = 0; y = 28 - i; }

            float l = left + x * cell, t = top + y * cell;
            fill.setColor(zoneColor(zones[i]));
            canvas.drawRect(l, t, l + cell, t + cell, fill);
            canvas.drawRect(l, t, l + cell, t + cell, line);
            String[] starLines = splitLabel(stars[i]);
            canvas.drawText(starLines[0], l + cell / 2f, t + cell * 0.34f, label);
            if (!starLines[1].isEmpty()) {
                canvas.drawText(starLines[1], l + cell / 2f, t + cell * 0.55f, label);
            }
            if (!planets[i].isEmpty()) {
                canvas.drawText(planets[i], l + cell / 2f, t + cell * 0.83f, detail);
            }
            if (i == 0) {
                Paint marker = new Paint(Paint.ANTI_ALIAS_FLAG);
                marker.setColor(0xFFB8860B);
                marker.setStyle(Paint.Style.STROKE);
                marker.setStrokeWidth(dp(2));
                canvas.drawRect(l + dp(1), t + dp(1), l + cell - dp(1), t + cell - dp(1), marker);
            }
        }

        float innerLeft = left + cell, innerTop = top + cell;
        float innerRight = innerLeft + cell * 6, innerBottom = innerTop + cell * 6;
        fill.setColor(0xFFFFF8EC);
        canvas.drawRect(innerLeft, innerTop, innerRight, innerBottom, fill);
        canvas.drawRect(innerLeft, innerTop, innerRight, innerBottom, line);
        center.setTextSize(dp(15));
        canvas.drawText("KOTA CHAKRA", (innerLeft + innerRight) / 2f,
                (innerTop + innerBottom) / 2f - dp(9), center);
        center.setTextSize(dp(11));
        String birthStar = janma + (janmaPada > 0 ? " · Pada " + janmaPada : "");
        canvas.drawText(birthStar, (innerLeft + innerRight) / 2f,
                (innerTop + innerBottom) / 2f + dp(12), center);
    }

    private int zoneColor(String zone) {
        if (zone == null) return 0xFFFFF8EC;
        if (zone.contains("Stambha")) return 0xFFFFE2A8;
        if (zone.contains("Madhya")) return 0xFFE6E0F5;
        if (zone.contains("Prakaara")) return 0xFFE5EFD9;
        if (zone.contains("Bahya")) return 0xFFF5E5D6;
        return 0xFFFFF8EC;
    }

    private String[] splitLabel(String value) {
        if (value == null || value.trim().isEmpty()) return new String[]{"", ""};
        String v = value.trim();
        java.text.BreakIterator it = java.text.BreakIterator.getCharacterInstance(
                java.util.Locale.forLanguageTag("ta"));
        it.setText(v);
        java.util.List<String> graphemes = new java.util.ArrayList<>();
        int start = it.first();
        for (int end = it.next(); end != java.text.BreakIterator.DONE; start = end, end = it.next()) {
            graphemes.add(v.substring(start, end));
        }
        if (graphemes.size() <= 5) return new String[]{v, ""};
        int split = (graphemes.size() + 1) / 2;
        StringBuilder first = new StringBuilder();
        StringBuilder second = new StringBuilder();
        for (int i = 0; i < graphemes.size(); i++) {
            (i < split ? first : second).append(graphemes.get(i));
        }
        return new String[]{first.toString(), second.toString()};
    }

    private String shortPlanet(String name) {
        if ("Sun".equals(name)) return "Su";
        if ("Moon".equals(name)) return "Mo";
        if ("Mars".equals(name)) return "Ma";
        if ("Mercury".equals(name)) return "Me";
        if ("Jupiter".equals(name)) return "Ju";
        if ("Venus".equals(name)) return "Ve";
        if ("Saturn".equals(name)) return "Sa";
        if ("Rahu".equals(name)) return "Ra";
        if ("Ketu".equals(name)) return "Ke";
        if ("சூரியன்".equals(name)) return "சூ";
        if ("சந்திரன்".equals(name)) return "சந்";
        if ("செவ்வாய்".equals(name)) return "செ";
        if ("புதன்".equals(name)) return "பு";
        if ("குரு".equals(name)) return "கு";
        if ("சுக்கிரன்".equals(name)) return "சுக்";
        if ("சனி".equals(name)) return "ச";
        if ("ராகு".equals(name)) return "ரா";
        if ("கேது".equals(name)) return "கே";
        return name;
    }

    private int dp(float value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
