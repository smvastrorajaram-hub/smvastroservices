package in.smvastroservices.horoscope;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.view.View;

import org.json.JSONArray;
import org.json.JSONObject;

/** Three concentric Sudarshana Chakra bands populated from the calculated rings. */
final class SudarshanaChakraView extends View {
    private final Paint sector = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint line = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint text = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final String[][] labels = new String[3][12];
    private final String[][] occupants = new String[3][12];
    private final String[] centers = new String[3];

    SudarshanaChakraView(Context context) {
        super(context);
        for (int r = 0; r < 3; r++) {
            centers[r] = "—";
            for (int h = 0; h < 12; h++) {
                labels[r][h] = (h + 1) + "";
                occupants[r][h] = "";
            }
        }
        line.setStyle(Paint.Style.STROKE);
        line.setColor(0xFF8E6B4A);
        line.setStrokeWidth(dp(1));
        text.setColor(0xFF4A1620);
        text.setTypeface(Typeface.create("serif", Typeface.BOLD));
        text.setTextAlign(Paint.Align.CENTER);
    }

    void setData(JSONArray rings, boolean english) {
        for (int r = 0; r < 3; r++) {
            centers[r] = "—";
            for (int h = 0; h < 12; h++) {
                labels[r][h] = (h + 1) + "";
                occupants[r][h] = "";
            }
            JSONObject ring = rings != null ? rings.optJSONObject(r) : null;
            if (ring == null) continue;
            centers[r] = ring.optString("center", "—");
            JSONArray houses = ring.optJSONArray("houses");
            for (int h = 0; houses != null && h < houses.length() && h < 12; h++) {
                JSONObject item = houses.optJSONObject(h);
                if (item == null) continue;
                String sign = shortText(item.optString("rasi"), 5);
                labels[r][h] = item.optInt("house", h + 1) + " " + sign;
                JSONArray planets = item.optJSONArray("planets");
                occupants[r][h] = shortPlanets(planets, english);
            }
        }
        invalidate();
    }

    @Override protected void onMeasure(int widthSpec, int heightSpec) {
        int width = MeasureSpec.getSize(widthSpec);
        int side = Math.min(width, dp(390));
        setMeasuredDimension(width, side);
    }

    @Override protected void onDraw(Canvas canvas) {
        float side = Math.min(getWidth(), getHeight()) - dp(8);
        float cx = getWidth() / 2f, cy = getHeight() / 2f;
        float outer = side / 2f;
        float band = outer * 0.265f;
        int[] colors = {0xFFDCEAF0, 0xFFECE3D1, 0xFFF3DDDA};

        // Outer = Lagna, middle = Chandra, inner = Surya.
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

            text.setTextSize(Math.max(dp(6), band * 0.145f));
            float mid = (radius + innerRadius) / 2f;
            for (int h = 0; h < 12; h++) {
                double angle = Math.toRadians(-90 + h * 30 + 15);
                float x = cx + (float) Math.cos(angle) * mid;
                float y = cy + (float) Math.sin(angle) * mid;
                canvas.drawText(labels[r][h], x, y - dp(1), text);
                if (!occupants[r][h].isEmpty()) {
                    text.setTextSize(Math.max(dp(5), band * 0.115f));
                    canvas.drawText(occupants[r][h], x, y + dp(9), text);
                    text.setTextSize(Math.max(dp(6), band * 0.145f));
                }
            }

            for (int h = 0; h < 12; h++) {
                double angle = Math.toRadians(-105 + h * 30);
                float x1 = cx + (float) Math.cos(angle) * innerRadius;
                float y1 = cy + (float) Math.sin(angle) * innerRadius;
                float x2 = cx + (float) Math.cos(angle) * radius;
                float y2 = cy + (float) Math.sin(angle) * radius;
                canvas.drawLine(x1, y1, x2, y2, line);
            }
        }

        float centerRadius = outer - band * 3f;
        sector.setColor(0xFFFFF9F0);
        canvas.drawCircle(cx, cy, centerRadius, sector);
        canvas.drawCircle(cx, cy, centerRadius, line);
        text.setTextSize(dp(7));
        canvas.drawText("L: " + shortText(centers[0], 8), cx, cy - dp(9), text);
        canvas.drawText("C: " + shortText(centers[1], 8), cx, cy + dp(1), text);
        canvas.drawText("S: " + shortText(centers[2], 8), cx, cy + dp(11), text);
    }

    private String shortPlanets(JSONArray planets, boolean english) {
        StringBuilder out = new StringBuilder();
        for (int i = 0; planets != null && i < planets.length(); i++) {
            String raw = planets.optString(i, "");
            String shortName = raw;
            if (english) {
                if ("Sun".equals(raw)) shortName = "Su";
                else if ("Moon".equals(raw)) shortName = "Mo";
                else if ("Mars".equals(raw)) shortName = "Ma";
                else if ("Mercury".equals(raw)) shortName = "Me";
                else if ("Jupiter".equals(raw)) shortName = "Ju";
                else if ("Venus".equals(raw)) shortName = "Ve";
                else if ("Saturn".equals(raw)) shortName = "Sa";
                else if ("Rahu".equals(raw)) shortName = "Ra";
                else if ("Ketu".equals(raw)) shortName = "Ke";
            } else {
                if ("சூரியன்".equals(raw)) shortName = "சூ";
                else if ("சந்திரன்".equals(raw)) shortName = "சந்";
                else if ("செவ்வாய்".equals(raw)) shortName = "செ";
                else if ("புதன்".equals(raw)) shortName = "பு";
                else if ("குரு".equals(raw)) shortName = "கு";
                else if ("சுக்கிரன்".equals(raw)) shortName = "சுக்";
                else if ("சனி".equals(raw)) shortName = "ச";
                else if ("ராகு".equals(raw)) shortName = "ரா";
                else if ("கேது".equals(raw)) shortName = "கே";
            }
            if (out.length() > 0) out.append(' ');
            out.append(shortName);
        }
        return out.toString();
    }

    private String shortText(String value, int max) {
        if (value == null) return "";
        String v = value.trim();
        return v.length() <= max ? v : v.substring(0, max);
    }

    private int dp(float value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}