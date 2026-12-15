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
    private final Paint legend = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint janmaMarker = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final String[] stars = new String[28];
    private final String[] zones = new String[28];
    private final String[] planets = new String[28];
    private String janma = "";
    private boolean english;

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
        legend.setColor(0xFF5B4031);
        legend.setTypeface(Typeface.create("sans-serif", Typeface.NORMAL));
        legend.setTextSize(dp(8));
        janmaMarker.setColor(0xFFB8860B);
        janmaMarker.setStyle(Paint.Style.STROKE);
        janmaMarker.setStrokeWidth(dp(2));
        for (int i = 0; i < 28; i++) {
            stars[i] = "—";
            zones[i] = "";
            planets[i] = "";
        }
    }

    void setData(JSONObject kota, boolean english) {
        this.english = english;
        for (int i = 0; i < 28; i++) {
            stars[i] = "—";
            zones[i] = "";
            planets[i] = "";
        }
        if (kota == null) { invalidate(); return; }
        janma = kota.optString("janmaNakshatra", "");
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
            value.append(planet.optString("planet", ""));
        }
        for (Map.Entry<Integer, StringBuilder> entry : byStar.entrySet()) {
            planets[entry.getKey() - 1] = entry.getValue().toString();
        }
        invalidate();
    }

    @Override protected void onMeasure(int widthSpec, int heightSpec) {
        int width = MeasureSpec.getSize(widthSpec);
        int side = Math.min(width, dp(448));
        setMeasuredDimension(width, side + dp(8));
    }

    @Override protected void onDraw(Canvas canvas) {
        float density = getResources().getDisplayMetrics().density;
        float side = Math.min(getWidth() - dp(8), dp(448));
        float cell = side / 8f;
        float left = (getWidth() - side) / 2f;
        float top = dp(4);
        label.setTextSize(Math.max(dp(8), cell * 0.20f));
        detail.setTextSize(Math.max(dp(6), cell * 0.15f));
        center.setTextSize(Math.max(dp(14), cell * 0.34f));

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
            String star = shortLabel(stars[i], 7);
            canvas.drawText(star, l + cell / 2f, t + cell * 0.43f, label);
            if (!planets[i].isEmpty()) {
                canvas.drawText(shortLabel(planets[i], 8), l + cell / 2f, t + cell * 0.70f, detail);
            }
            if (i == 0) {
                canvas.drawRect(l + dp(1), t + dp(1), l + cell - dp(1), t + cell - dp(1), janmaMarker);
            }
        }

        float innerLeft = left + cell, innerTop = top + cell;
        float innerRight = innerLeft + cell * 6, innerBottom = innerTop + cell * 6;
        fill.setColor(0xFFFFF8EC);
        canvas.drawRect(innerLeft, innerTop, innerRight, innerBottom, fill);
        canvas.drawRect(innerLeft, innerTop, innerRight, innerBottom, line);
        float centerX = (innerLeft + innerRight) / 2f;
        float centerY = (innerTop + innerBottom) / 2f;
        center.setTextSize(dp(15));
        canvas.drawText(english ? "KOTA CHAKRA" : "கோட்டா சக்கரம்",
                centerX, centerY - dp(32), center);
        center.setTextSize(dp(10));
        canvas.drawText((english ? "Janma: " : "ஜன்மம்: ") + janma,
                centerX, centerY - dp(14), center);

        float leftColumn = innerLeft + dp(18);
        float rightColumn = innerLeft + cell * 3.25f;
        float firstRow = centerY + dp(8);
        float secondRow = centerY + dp(30);
        drawZoneLegend(canvas, leftColumn, firstRow,
                english ? "Stambha" : "ஸ்தம்பம்", 0xFFFFE2A8);
        drawZoneLegend(canvas, rightColumn, firstRow,
                english ? "Durgantara" : "துர்காந்தரம்", 0xFFE6E0F5);
        drawZoneLegend(canvas, leftColumn, secondRow,
                english ? "Prakaara" : "பிராகாரம்", 0xFFE5EFD9);
        drawZoneLegend(canvas, rightColumn, secondRow,
                english ? "Bahya" : "பாஹ்யம்", 0xFFF5E5D6);
    }

    private void drawZoneLegend(Canvas canvas, float x, float baseline, String text, int color) {
        fill.setColor(color);
        canvas.drawRect(x, baseline - dp(8), x + dp(9), baseline + dp(1), fill);
        canvas.drawRect(x, baseline - dp(8), x + dp(9), baseline + dp(1), line);
        legend.setTextSize(dp(8));
        canvas.drawText(text, x + dp(14), baseline, legend);
    }

    private int zoneColor(String zone) {
        if (zone == null) return 0xFFFFF8EC;
        if (zone.contains("Stambha")) return 0xFFFFE2A8;
        if (zone.contains("Durgantara") || zone.contains("Madhya")) return 0xFFE6E0F5;
        if (zone.contains("Prakaara")) return 0xFFE5EFD9;
        if (zone.contains("Bahya")) return 0xFFF5E5D6;
        return 0xFFFFF8EC;
    }

    private String shortLabel(String value, int max) {
        if (value == null) return "";
        String v = value.trim();
        return v.length() <= max ? v : v.substring(0, max);
    }

    private int dp(float value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
