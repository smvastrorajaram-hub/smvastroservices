package in.smvastroservices.horoscope;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.view.View;

import org.json.JSONArray;
import org.json.JSONObject;

/** Three-ring Sudarshana Chakra: Lagna, Chandra and Surya references. */
final class SudarshanaChakraView extends View {
    private final Paint sector = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint line = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint numberPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint planetPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint centerPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final String[][] rasiNumbers = new String[3][12];
    private final String[][] planetLabels = new String[3][12];
    private boolean english;

    SudarshanaChakraView(Context context) {
        super(context);
        for (int r = 0; r < 3; r++) {
            for (int h = 0; h < 12; h++) {
                rasiNumbers[r][h] = String.valueOf(h + 1);
                planetLabels[r][h] = "";
            }
        }
        line.setStyle(Paint.Style.STROKE);
        line.setColor(0xFF76583F);
        line.setStrokeWidth(dp(1.15f));
        numberPaint.setColor(0xFF4A1620);
        numberPaint.setTypeface(Typeface.create("serif", Typeface.BOLD));
        numberPaint.setTextAlign(Paint.Align.CENTER);
        planetPaint.setColor(0xFF8E1B2E);
        planetPaint.setTypeface(Typeface.create("serif", Typeface.BOLD));
        planetPaint.setTextAlign(Paint.Align.CENTER);
        centerPaint.setColor(0xFF4A1620);
        centerPaint.setTypeface(Typeface.create("serif", Typeface.BOLD));
        centerPaint.setTextAlign(Paint.Align.CENTER);
    }

    void setData(JSONArray rings, boolean english) {
        this.english = english;
        for (int r = 0; r < 3; r++) {
            for (int h = 0; h < 12; h++) {
                rasiNumbers[r][h] = String.valueOf(h + 1);
                planetLabels[r][h] = "";
            }
            JSONObject ring = rings != null ? rings.optJSONObject(r) : null;
            if (ring == null) continue;
            JSONArray houses = ring.optJSONArray("houses");
            for (int h = 0; houses != null && h < houses.length() && h < 12; h++) {
                JSONObject item = houses.optJSONObject(h);
                if (item == null) continue;
                int rasiNumber = item.optInt("rasiNumber", 0);
                if (rasiNumber < 1 || rasiNumber > 12) {
                    int signIndex = HoroscopeText.rasiIndex(item.optString("rasi"));
                    rasiNumber = signIndex >= 0 ? signIndex + 1 : item.optInt("house", h + 1);
                }
                rasiNumbers[r][h] = String.valueOf(rasiNumber);
                JSONArray planets = item.optJSONArray("planets");
                StringBuilder names = new StringBuilder();
                for (int i = 0; planets != null && i < planets.length(); i++) {
                    String shortName = HoroscopeText.planetShort(planets.optString(i), english);
                    if (shortName == null || shortName.trim().isEmpty()) continue;
                    if (names.length() > 0) names.append(' ');
                    names.append(shortName);
                }
                planetLabels[r][h] = names.toString();
            }
        }
        invalidate();
    }

    @Override protected void onMeasure(int widthSpec, int heightSpec) {
        int width = MeasureSpec.getSize(widthSpec);
        int side = Math.min(width, dp(430));
        setMeasuredDimension(width, side);
    }

    @Override protected void onDraw(Canvas canvas) {
        float side = Math.min(getWidth(), getHeight()) - dp(8);
        float cx = getWidth() / 2f, cy = getHeight() / 2f;
        float outer = side / 2f;
        float band = outer * 0.285f;
        // Keep the established three-ring layout; improve separation and readability.
        int[] colors = {0xFFD5E7F3, 0xFFF0E2BD, 0xFFF2D6D5};

        for (int r = 0; r < 3; r++) {
            float radius = outer - r * band;
            float innerRadius = radius - band;
            RectF oval = new RectF(cx - radius, cy - radius, cx + radius, cy + radius);
            sector.setColor(colors[r]);
            sector.setStyle(Paint.Style.FILL);
            for (int h = 0; h < 12; h++) {
                float start = -105f + h * 30f;
                canvas.drawArc(oval, start, 30f, true, sector);
            }
            sector.setColor(0xFFFFF9F0);
            canvas.drawCircle(cx, cy, innerRadius, sector);
            canvas.drawCircle(cx, cy, radius, line);
            canvas.drawCircle(cx, cy, innerRadius, line);
            for (int h = 0; h < 12; h++) {
                double angle = Math.toRadians(-105 + h * 30);
                float x1 = cx + (float) Math.cos(angle) * innerRadius;
                float y1 = cy + (float) Math.sin(angle) * innerRadius;
                float x2 = cx + (float) Math.cos(angle) * radius;
                float y2 = cy + (float) Math.sin(angle) * radius;
                canvas.drawLine(x1, y1, x2, y2, line);
            }

            float mid = (radius + innerRadius) / 2f;
            numberPaint.setTextSize(Math.max(dp(8), band * 0.20f));
            planetPaint.setTextSize(Math.max(dp(6), band * 0.14f));
            for (int h = 0; h < 12; h++) {
                double angle = Math.toRadians(-90 + h * 30 + 15);
                float x = cx + (float) Math.cos(angle) * mid;
                float y = cy + (float) Math.sin(angle) * mid;
                canvas.drawText(rasiNumbers[r][h], x, y - dp(1), numberPaint);
                if (!planetLabels[r][h].isEmpty()) {
                    canvas.drawText(planetLabels[r][h], x, y + dp(8), planetPaint);
                }
            }
        }

        // A clearly bounded centre label identifies the three references without
        // changing the ring order or the existing chart geometry.
        centerPaint.setStyle(Paint.Style.FILL);
        centerPaint.setColor(0xFFFFF8EC);
        canvas.drawCircle(cx, cy, Math.max(dp(20), outer * 0.13f), centerPaint);
        centerPaint.setStyle(Paint.Style.STROKE);
        centerPaint.setColor(0xFFB08B59);
        centerPaint.setStrokeWidth(dp(1));
        canvas.drawCircle(cx, cy, Math.max(dp(20), outer * 0.13f), centerPaint);
        centerPaint.setStyle(Paint.Style.FILL);
        centerPaint.setColor(0xFF4A1620);
        centerPaint.setTextSize(dp(7.5f));
        if (english) {
            canvas.drawText("LAGNA", cx, cy - dp(6), centerPaint);
            canvas.drawText("CHANDRA", cx, cy + dp(2), centerPaint);
            canvas.drawText("SURYA", cx, cy + dp(10), centerPaint);
        } else {
            canvas.drawText("லக்னம்", cx, cy - dp(6), centerPaint);
            canvas.drawText("சந்திரன்", cx, cy + dp(2), centerPaint);
            canvas.drawText("சூரியன்", cx, cy + dp(10), centerPaint);
        }
    }

    private int dp(float value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
