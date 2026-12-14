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
    private final Paint text = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final String[][] labels = new String[3][12];
    private final String[] ringNames = new String[3];

    SudarshanaChakraView(Context context) {
        super(context);
        for (int r = 0; r < 3; r++) {
            ringNames[r] = "";
            for (int h = 0; h < 12; h++) labels[r][h] = (h + 1) + "";
        }
        line.setStyle(Paint.Style.STROKE);
        line.setColor(0xFF8E6B4A);
        line.setStrokeWidth(dp(1));
        text.setColor(0xFF4A1620);
        text.setTypeface(Typeface.create("serif", Typeface.BOLD));
        text.setTextAlign(Paint.Align.CENTER);
    }

    void setData(JSONArray rings) {
        String[] fallback = {"Lagna Chakra", "Chandra Chakra", "Surya Chakra"};
        for (int r = 0; r < 3; r++) {
            ringNames[r] = fallback[r];
            for (int h = 0; h < 12; h++) labels[r][h] = (h + 1) + "";
            JSONObject ring = rings != null ? rings.optJSONObject(r) : null;
            if (ring == null) continue;
            ringNames[r] = ring.optString("name", fallback[r]);
            JSONArray houses = ring.optJSONArray("houses");
            for (int h = 0; houses != null && h < houses.length() && h < 12; h++) {
                JSONObject item = houses.optJSONObject(h);
                if (item == null) continue;
                String sign = shortText(item.optString("rasi"), 4);
                labels[r][h] = item.optInt("house", h + 1) + " " + sign;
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
        float density = getResources().getDisplayMetrics().density;
        float side = Math.min(getWidth(), getHeight()) - dp(8);
        float cx = getWidth() / 2f, cy = getHeight() / 2f;
        float outer = side / 2f;
        float band = outer * 0.285f;
        RectF bounds = new RectF(cx - outer, cy - outer, cx + outer, cy + outer);
        int[] colors = {0xFFD9E8F2, 0xFFE9DFC7, 0xFFF2D9D7};

        // Paint outer, middle and inner chakra bands. The innermost ring is drawn last.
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
            // Clear the centre of the pie slices, leaving a proper ring.
            sector.setColor(0xFFFFF9F0);
            canvas.drawCircle(cx, cy, innerRadius, sector);
            canvas.drawCircle(cx, cy, radius, line);
            canvas.drawCircle(cx, cy, innerRadius, line);
            for (int h = 0; h < 12; h++) {
                double angle = Math.toRadians(-105 + h * 30);
                float x1 = cx + (float)Math.cos(angle) * innerRadius;
                float y1 = cy + (float)Math.sin(angle) * innerRadius;
                float x2 = cx + (float)Math.cos(angle) * radius;
                float y2 = cy + (float)Math.sin(angle) * radius;
                canvas.drawLine(x1, y1, x2, y2, line);
            }
            text.setTextSize(Math.max(dp(6), band * 0.17f));
            float mid = (radius + innerRadius) / 2f;
            for (int h = 0; h < 12; h++) {
                double angle = Math.toRadians(-90 + h * 30 + 15);
                float x = cx + (float)Math.cos(angle) * mid;
                float y = cy + (float)Math.sin(angle) * mid;
                canvas.drawText(labels[r][h], x, y, text);
            }
        }
        text.setTextSize(dp(8));
        canvas.drawText("LAGNA", cx, cy - dp(5), text);
        canvas.drawText("CHANDRA", cx, cy + dp(5), text);
        canvas.drawText("SURYA", cx, cy + dp(15), text);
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
