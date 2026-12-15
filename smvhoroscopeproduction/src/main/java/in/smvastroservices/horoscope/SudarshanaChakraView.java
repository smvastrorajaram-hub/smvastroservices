package in.smvastroservices.horoscope;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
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

            for (int h = 0; h < 12; h++) {
                float start = -105f + h * 30f;
                Path wedge = annularSector(cx, cy, radius, innerRadius, start, 30f);
                int save = canvas.save();
                canvas.clipPath(wedge);

                // The wedge starts at -105° + 30°×h and spans 30°.
                // Its true centre is start + 15°. Do not add another offset.
                double angle = Math.toRadians(sectorCenterDegrees(h));
                float middleRadius = (radius + innerRadius) / 2f;
                float numberRadius = innerRadius + band * 0.68f;
                float planetRadius = innerRadius + band * 0.31f;
                float numberX = cx + (float) Math.cos(angle) * numberRadius;
                float numberY = cy + (float) Math.sin(angle) * numberRadius;
                float planetX = cx + (float) Math.cos(angle) * planetRadius;
                float planetY = cy + (float) Math.sin(angle) * planetRadius;

                // Text is kept inside the annular sector. The available width is
                // the local 30-degree chord, not the full ring width; this prevents
                // labels and sign numbers from crossing the radial separator lines.
                float numberWidth = Math.max(dp(8), 2f * numberRadius
                        * (float) Math.sin(Math.toRadians(15)) - dp(5));
                numberPaint.setTextSize(Math.max(dp(7), Math.min(dp(10), band * 0.19f)));
                drawFittedText(canvas, rasiNumbers[r][h], numberX, numberY + dp(2),
                        numberPaint, numberWidth, dp(6));

                String labels = planetLabels[r][h];
                if (!labels.isEmpty()) {
                    float labelWidth = Math.max(dp(8), 2f * planetRadius
                            * (float) Math.sin(Math.toRadians(15)) - dp(5));
                    planetPaint.setTextSize(Math.max(dp(5), Math.min(dp(7), band * 0.13f)));
                    drawFittedText(canvas, labels, planetX, planetY + dp(2),
                            planetPaint, labelWidth, dp(4));
                }
                canvas.restoreToCount(save);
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

    static float sectorCenterDegrees(int sectorIndex) {
        return -105f + sectorIndex * 30f + 15f;
    }

    private Path annularSector(float cx, float cy, float outerRadius, float innerRadius,
                               float startDegrees, float sweepDegrees) {
        RectF outerOval = new RectF(cx - outerRadius, cy - outerRadius,
                cx + outerRadius, cy + outerRadius);
        RectF innerOval = new RectF(cx - innerRadius, cy - innerRadius,
                cx + innerRadius, cy + innerRadius);
        Path path = new Path();
        path.arcTo(outerOval, startDegrees, sweepDegrees, true);
        double end = Math.toRadians(startDegrees + sweepDegrees);
        path.lineTo(cx + (float) Math.cos(end) * innerRadius,
                cy + (float) Math.sin(end) * innerRadius);
        path.arcTo(innerOval, startDegrees + sweepDegrees, -sweepDegrees, false);
        path.close();
        return path;
    }

    private void drawFittedText(Canvas canvas, String value, float x, float baseline,
                                Paint paint, float maxWidth, float minimumScaleWidth) {
        String text = value == null ? "" : value.trim();
        if (text.isEmpty()) return;
        float measured = paint.measureText(text);
        if (measured <= 0f) return;
        float originalScale = paint.getTextScaleX();
        float originalTextSize = paint.getTextSize();
        try {
            float scale = Math.min(1f, maxWidth / measured);
            // Use horizontal scaling only as a final fit adjustment; the original
            // font size remains legible and the wedge clipping is the hard boundary.
            paint.setTextScaleX(Math.max(0.48f, scale));
            if (measured * paint.getTextScaleX() > maxWidth && maxWidth < minimumScaleWidth) {
                paint.setTextSize(Math.max(dp(4), originalTextSize * 0.82f));
                measured = paint.measureText(text);
                paint.setTextScaleX(Math.max(0.4f, Math.min(1f, maxWidth / Math.max(1f, measured))));
            }
            canvas.drawText(text, x, baseline, paint);
        } finally {
            paint.setTextScaleX(originalScale);
            paint.setTextSize(originalTextSize);
        }
    }

    private int dp(float value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
