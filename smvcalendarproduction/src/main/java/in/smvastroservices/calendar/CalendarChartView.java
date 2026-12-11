package in.smvastroservices.calendar;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.view.View;

import java.util.ArrayList;
import java.util.List;

/**
 * SMV CALENDAR transit chart renderer (Panchangam Almanac palette) for South, North and East Indian styles.
 * Entries are grouped by sign index (0 = Aries/மேஷம்). The North Indian style
 * places signs by house from the Lagna, as is traditional.
 */
final class CalendarChartView extends View {
    enum Style { SOUTH, NORTH, EAST }

    private static final int LINE = Color.parseColor("#2E7D32");
    private static final int FILL = Color.parseColor("#FFFFFF");
    private static final int LAGNA_FILL = Color.parseColor("#FFF3C4");
    private static final int TEXT = Color.parseColor("#1B3A1F");
    private static final int SIGN_TEXT = Color.parseColor("#7C9A7E");
    private static final int CENTER_TEXT = Color.parseColor("#1B5E20");

    // South Indian grid positions (row-major 4x4) → sign index, -1 for the centre.
    private static final int[] SOUTH_ORDER = {11, 0, 1, 2, 10, -1, -1, 3, 9, -1, -1, 4, 8, 7, 6, 5};

    private final Paint line = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint text = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint small = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint center = new Paint(Paint.ANTI_ALIAS_FLAG);

    private Style style = Style.SOUTH;
    private int lagnaSign = -1;
    private String title = "";
    private boolean english;
    @SuppressWarnings("unchecked")
    private final List<String>[] entries = new List[12];

    CalendarChartView(Context context) {
        super(context);
        for (int i = 0; i < 12; i++) entries[i] = new ArrayList<>();
        line.setStyle(Paint.Style.STROKE);
        line.setColor(LINE);
        fill.setStyle(Paint.Style.FILL);
        text.setColor(TEXT);
        text.setTypeface(Typeface.create("serif", Typeface.BOLD));
        text.setTextAlign(Paint.Align.CENTER);
        small.setColor(SIGN_TEXT);
        small.setTypeface(Typeface.create("serif", Typeface.NORMAL));
        small.setTextAlign(Paint.Align.CENTER);
        center.setColor(CENTER_TEXT);
        center.setTypeface(Typeface.create("serif", Typeface.BOLD));
        center.setTextAlign(Paint.Align.CENTER);
    }

    void setStyle(Style style) {
        this.style = style == null ? Style.SOUTH : style;
        invalidate();
    }

    void setChart(Style style, int lagnaSign, String title, boolean english, List<String>[] bySign) {
        this.style = style == null ? Style.SOUTH : style;
        this.lagnaSign = lagnaSign;
        this.title = title == null ? "" : title;
        this.english = english;
        StringBuilder description = new StringBuilder(this.title);
        for (int i = 0; i < 12; i++) {
            entries[i].clear();
            if (bySign != null && bySign[i] != null) entries[i].addAll(bySign[i]);
            if (!entries[i].isEmpty()) description.append(". Rasi ").append(i + 1).append(": ").append(android.text.TextUtils.join(", ", entries[i]));
        }
        setContentDescription(description.length() == 0 ? "Transit chart" : description.toString());
        setFocusable(true);
        requestLayout();
        invalidate();
    }

    @Override protected void onMeasure(int widthSpec, int heightSpec) {
        int width = MeasureSpec.getSize(widthSpec);
        int side = Math.min(width, Math.round(460 * getResources().getDisplayMetrics().density));
        setMeasuredDimension(width, side);
    }

    @Override protected void onDraw(Canvas canvas) {
        float density = getResources().getDisplayMetrics().density;
        float scaledDensity = getResources().getDisplayMetrics().scaledDensity;
        float fontScale = scaledDensity / density;
        float size = Math.min(getWidth(), getHeight()) - 2 * density;
        float left = (getWidth() - size) / 2f, top = density;
        line.setStrokeWidth(Math.max(1.5f, 1.6f * density));
        text.setTextSize(Math.max(10f * scaledDensity, size / 30f * fontScale));
        small.setTextSize(Math.max(8f * scaledDensity, size / 40f * fontScale));
        center.setTextSize(Math.max(12f * scaledDensity, size / 22f * fontScale));
        canvas.save();
        canvas.translate(left, top);
        if (style == Style.NORTH) drawNorth(canvas, size);
        else if (style == Style.EAST) drawEast(canvas, size);
        else drawSouth(canvas, size);
        canvas.restore();
    }

    private void drawSouth(Canvas canvas, float s) {
        float w = s / 4f;
        for (int pos = 0; pos < 16; pos++) {
            int sign = SOUTH_ORDER[pos];
            if (sign < 0) continue;
            float x = (pos % 4) * w, y = (pos / 4) * w;
            fill.setColor(sign == lagnaSign ? LAGNA_FILL : FILL);
            canvas.drawRect(x, y, x + w, y + w, fill);
            canvas.drawRect(x, y, x + w, y + w, line);
            if (sign == lagnaSign) canvas.drawLine(x, y + w * 0.22f, x + w * 0.22f, y, line);
            canvas.drawText(String.valueOf(sign + 1), x + w - small.getTextSize() * 0.7f, y + w - small.getTextSize() * 0.35f, small);
            drawEntries(canvas, entries[sign], x + w / 2f, y + w / 2f, w * 0.92f);
        }
        fill.setColor(FILL);
        canvas.drawRect(w, w, 3 * w, 3 * w, fill);
        canvas.drawRect(w, w, 3 * w, 3 * w, line);
        drawCenter(canvas, s / 2f, s / 2f);
    }

    private void drawNorth(Canvas canvas, float s) {
        fill.setColor(FILL);
        canvas.drawRect(0, 0, s, s, fill);
        canvas.drawRect(0, 0, s, s, line);
        canvas.drawLine(0, 0, s, s, line);
        canvas.drawLine(s, 0, 0, s, line);
        Path diamond = new Path();
        diamond.moveTo(s / 2f, 0); diamond.lineTo(s, s / 2f); diamond.lineTo(s / 2f, s); diamond.lineTo(0, s / 2f); diamond.close();
        canvas.drawPath(diamond, line);
        // Text centre and sign-number anchor for houses 1..12 (anticlockwise from the top).
        float[][] centres = {
                {s / 2f, s / 4f}, {s / 4f, s / 10f}, {s / 10f, s / 4f}, {s / 4f, s / 2f},
                {s / 10f, 3 * s / 4f}, {s / 4f, 9 * s / 10f}, {s / 2f, 3 * s / 4f}, {3 * s / 4f, 9 * s / 10f},
                {9 * s / 10f, 3 * s / 4f}, {3 * s / 4f, s / 2f}, {9 * s / 10f, s / 4f}, {3 * s / 4f, s / 10f}};
        float[][] numbers = {
                {s / 2f, s * 0.44f}, {s / 4f, s * 0.21f}, {s * 0.21f, s / 4f}, {s * 0.44f, s / 2f},
                {s * 0.21f, 3 * s / 4f}, {s / 4f, s * 0.79f}, {s / 2f, s * 0.56f}, {3 * s / 4f, s * 0.79f},
                {s * 0.79f, 3 * s / 4f}, {s * 0.56f, s / 2f}, {s * 0.79f, s / 4f}, {3 * s / 4f, s * 0.21f}};
        int base = lagnaSign < 0 ? 0 : lagnaSign;
        for (int house = 0; house < 12; house++) {
            int sign = (base + house) % 12;
            canvas.drawText(String.valueOf(sign + 1), numbers[house][0], numbers[house][1] + small.getTextSize() / 3f, small);
            boolean kendra = house % 3 == 0;
            drawEntries(canvas, entries[sign], centres[house][0], centres[house][1], kendra ? s * 0.4f : s * 0.22f);
        }
    }

    private void drawEast(Canvas canvas, float s) {
        float w = s / 3f;
        fill.setColor(FILL);
        canvas.drawRect(0, 0, s, s, fill);
        for (int i = 0; i <= 3; i++) {
            canvas.drawLine(i * w, 0, i * w, s, line);
            canvas.drawLine(0, i * w, s, i * w, line);
        }
        canvas.drawLine(0, 0, w, w, line);
        canvas.drawLine(0, s, w, 2 * w, line);
        canvas.drawLine(2 * w, 2 * w, s, s, line);
        canvas.drawLine(2 * w, w, s, 0, line);
        // Fixed sign places, Aries at top-centre, running anticlockwise.
        float[][] at = new float[12][];
        at[0] = new float[]{1.5f * w, 0.5f * w};
        at[1] = new float[]{0.66f * w, 0.3f * w};
        at[2] = new float[]{0.34f * w, 0.7f * w};
        at[3] = new float[]{0.5f * w, 1.5f * w};
        at[4] = new float[]{0.34f * w, 2.3f * w};
        at[5] = new float[]{0.66f * w, 2.7f * w};
        at[6] = new float[]{1.5f * w, 2.5f * w};
        at[7] = new float[]{2.34f * w, 2.7f * w};
        at[8] = new float[]{2.66f * w, 2.3f * w};
        at[9] = new float[]{2.5f * w, 1.5f * w};
        at[10] = new float[]{2.66f * w, 0.7f * w};
        at[11] = new float[]{2.34f * w, 0.3f * w};
        for (int sign = 0; sign < 12; sign++) {
            boolean middle = sign % 3 == 0;
            if (sign == lagnaSign) highlightEast(canvas, sign, w);
            float x = at[sign][0], y = at[sign][1];
            String marker = String.valueOf(sign + 1);
            float numberY = middle ? y - w * 0.36f : y - w * 0.2f;
            canvas.drawText(marker, x, numberY + small.getTextSize() / 2f, small);
            drawEntries(canvas, entries[sign], x, y + (middle ? w * 0.04f : 0), middle ? w * 0.9f : w * 0.48f);
        }
        drawCenter(canvas, s / 2f, s / 2f);
    }

    private void highlightEast(Canvas canvas, int sign, float w) {
        Path path = new Path();
        float s = 3 * w;
        switch (sign) {
            case 0: path.addRect(w, 0, 2 * w, w, Path.Direction.CW); break;
            case 3: path.addRect(0, w, w, 2 * w, Path.Direction.CW); break;
            case 6: path.addRect(w, 2 * w, 2 * w, s, Path.Direction.CW); break;
            case 9: path.addRect(2 * w, w, s, 2 * w, Path.Direction.CW); break;
            case 1: tri(path, 0, 0, w, 0, w, w); break;
            case 2: tri(path, 0, 0, 0, w, w, w); break;
            case 4: tri(path, 0, 2 * w, w, 2 * w, 0, s); break;
            case 5: tri(path, w, 2 * w, w, s, 0, s); break;
            case 7: tri(path, 2 * w, 2 * w, 2 * w, s, s, s); break;
            case 8: tri(path, 2 * w, 2 * w, s, 2 * w, s, s); break;
            case 10: tri(path, 2 * w, w, s, 0, s, w); break;
            default: tri(path, 2 * w, 0, s, 0, 2 * w, w); break;
        }
        fill.setColor(LAGNA_FILL);
        canvas.drawPath(path, fill);
        canvas.drawPath(path, line);
    }

    private static void tri(Path path, float x1, float y1, float x2, float y2, float x3, float y3) {
        path.moveTo(x1, y1); path.lineTo(x2, y2); path.lineTo(x3, y3); path.close();
    }

    private void drawCenter(Canvas canvas, float x, float y) {
        if (title.isEmpty()) return;
        canvas.drawText(title, x, y + center.getTextSize() / 3f, center);
    }

    /** Draws entries centred at (cx, cy), wrapping into rows that fit maxWidth and shrinking when crowded. */
    private void drawEntries(Canvas canvas, List<String> list, float cx, float cy, float maxWidth) {
        if (list.isEmpty()) return;
        float original = text.getTextSize();
        float sizeNow = original;
        List<String> rows = new ArrayList<>();
        for (int attempt = 0; attempt < 4; attempt++) {
            text.setTextSize(sizeNow);
            rows.clear();
            StringBuilder row = new StringBuilder();
            for (String item : list) {
                String candidate = row.length() == 0 ? item : row + " " + item;
                if (row.length() > 0 && text.measureText(candidate) > maxWidth) {
                    rows.add(row.toString());
                    row = new StringBuilder(item);
                } else {
                    row = new StringBuilder(candidate);
                }
            }
            if (row.length() > 0) rows.add(row.toString());
            if (rows.size() * sizeNow * 1.15f <= maxWidth * 0.95f) break;
            sizeNow *= 0.85f;
        }
        float lineHeight = sizeNow * 1.15f;
        float y = cy - (rows.size() - 1) * lineHeight / 2f + sizeNow / 3f;
        for (String row : rows) {
            canvas.drawText(row, cx, y, text);
            y += lineHeight;
        }
        text.setTextSize(original);
    }
}
