package in.smvastroservices.horoscope;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.view.View;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.BreakIterator;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Native 9x9 / 81-cell Sarvatobhadra Chakra with Nakshatra, Rasi, Akshara and Tithi data. */
final class SarvatobhadraChakraView extends View {
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint border = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint label = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint planets = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final String[][] labels = new String[9][9];
    private final String[][] types = new String[9][9];
    private final String[][] planetMarks = new String[9][9];
    private final boolean[][] vedha = new boolean[9][9];
    private boolean english;

    SarvatobhadraChakraView(Context context) {
        super(context);
        border.setStyle(Paint.Style.STROKE);
        border.setColor(0xFF8E6B4A);
        border.setStrokeWidth(dp(0.8f));
        label.setColor(0xFF4A1620);
        label.setTypeface(Typeface.create("serif", Typeface.BOLD));
        label.setTextAlign(Paint.Align.CENTER);
        planets.setColor(0xFF8E1B2E);
        planets.setTypeface(Typeface.create("serif", Typeface.BOLD));
        planets.setTextAlign(Paint.Align.CENTER);
        clearCells();
    }

    private void clearCells() {
        for (int r = 0; r < 9; r++) {
            for (int c = 0; c < 9; c++) {
                labels[r][c] = "";
                types[r][c] = "consonant";
                planetMarks[r][c] = "";
                vedha[r][c] = false;
            }
        }
    }

    void setData(JSONObject data, boolean english) {
        this.english = english;
        clearCells();
        JSONArray grid = data == null ? null : data.optJSONArray("grid");
        for (int r = 0; grid != null && r < Math.min(9, grid.length()); r++) {
            JSONArray row = grid.optJSONArray(r);
            for (int c = 0; row != null && c < Math.min(9, row.length()); c++) {
                JSONObject cell = row.optJSONObject(c);
                if (cell == null) continue;
                labels[r][c] = cell.optString("label", "");
                types[r][c] = cell.optString("type", "consonant");
                JSONArray marks = cell.optJSONArray("planets");
                StringBuilder names = new StringBuilder();
                for (int i = 0; marks != null && i < marks.length(); i++) {
                    String shortName = HoroscopeText.planetShort(marks.optString(i), english);
                    if (shortName == null || shortName.trim().isEmpty()) continue;
                    if (names.length() > 0) names.append(' ');
                    names.append(shortName);
                }
                planetMarks[r][c] = names.toString();
                JSONArray hits = cell.optJSONArray("vedha");
                vedha[r][c] = hits != null && hits.length() > 0;
            }
        }
        invalidate();
    }

    @Override protected void onMeasure(int widthSpec, int heightSpec) {
        int width = MeasureSpec.getSize(widthSpec);
        if (width <= 0) width = dp(420);
        int side = Math.min(width, dp(420));
        setMeasuredDimension(width, side);
    }

    @Override protected void onDraw(Canvas canvas) {
        float side = Math.min(Math.min(getWidth(), getHeight()), dp(420)) - dp(4);
        if (side <= 0) return;
        float left = (getWidth() - side) / 2f;
        float top = (getHeight() - side) / 2f;
        float cell = side / 9f;
        label.setTextSize(Math.max(dp(5.2f), cell * 0.16f));
        planets.setTextSize(Math.max(dp(4.4f), cell * 0.12f));

        for (int r = 0; r < 9; r++) {
            for (int c = 0; c < 9; c++) {
                float l = left + c * cell;
                float t = top + r * cell;
                RectF box = new RectF(l, t, l + cell, t + cell);
                fill.setColor(typeColor(types[r][c]));
                fill.setStyle(Paint.Style.FILL);
                canvas.drawRect(box, fill);
                border.setColor(vedha[r][c] ? 0xFFB8860B : 0xFF8E6B4A);
                border.setStrokeWidth(vedha[r][c] ? dp(1.4f) : dp(0.7f));
                canvas.drawRect(box, border);

                float cx = l + cell / 2f;
                float cy = t + cell / 2f;
                String value = labels[r][c];
                String planetText = planetMarks[r][c];
                float maxWidth = cell - dp(4);
                List<String> lines = wrap(value, label, maxWidth, planetText.isEmpty() ? 2 : 2);
                if (lines.isEmpty()) lines.add("");
                float lineHeight = label.getFontSpacing();
                float blockHeight = lineHeight * lines.size();
                float startY = planetText.isEmpty()
                        ? cy - blockHeight / 2f + lineHeight * 0.72f
                        : cy - blockHeight / 2f - dp(2) + lineHeight * 0.72f;
                for (int i = 0; i < lines.size(); i++) {
                    canvas.drawText(lines.get(i), cx, startY + i * lineHeight, label);
                }
                if (!planetText.isEmpty()) {
                    String mark = fit(planetText, planets, maxWidth);
                    canvas.drawText(mark, cx, t + cell - dp(3), planets);
                }
            }
        }
    }

    private int typeColor(String type) {
        String value = type == null ? "" : type.toLowerCase(Locale.ROOT);
        if (value.contains("nakshatra")) return 0xFFF5E5D6;
        if (value.contains("rasi")) return 0xFFE6E0F5;
        if (value.contains("tithi")) return 0xFFFFE2A8;
        if (value.contains("vowel")) return 0xFFFFF1C9;
        return 0xFFE5EFD9;
    }

    /** Wraps by Unicode character boundaries so Tamil combining marks are not cut in half. */
    private List<String> wrap(String value, Paint paint, float maxWidth, int maxLines) {
        List<String> output = new ArrayList<>();
        String text = value == null ? "" : value.trim();
        if (text.isEmpty()) return output;
        BreakIterator iterator = BreakIterator.getCharacterInstance(english ? Locale.ENGLISH : new Locale("ta"));
        iterator.setText(text);
        StringBuilder current = new StringBuilder();
        int start = iterator.first();
        int next;
        while ((next = iterator.next()) != BreakIterator.DONE) {
            String part = text.substring(start, next);
            String candidate = current.toString() + part;
            if (current.length() > 0 && paint.measureText(candidate) > maxWidth) {
                output.add(current.toString());
                current.setLength(0);
                if (output.size() >= maxLines) break;
            }
            current.append(part);
            start = next;
        }
        if (current.length() > 0 && output.size() < maxLines) output.add(current.toString());
        if (output.size() > maxLines) output = output.subList(0, maxLines);
        if (iterator.current() != BreakIterator.DONE && start < text.length() && !output.isEmpty()) {
            String last = output.get(output.size() - 1);
            while (last.length() > 1 && paint.measureText(last + "…") > maxWidth) {
                BreakIterator trim = BreakIterator.getCharacterInstance(english ? Locale.ENGLISH : new Locale("ta"));
                trim.setText(last);
                int boundary = trim.preceding(last.length());
                if (boundary == BreakIterator.DONE || boundary <= 0) break;
                last = last.substring(0, boundary);
            }
            output.set(output.size() - 1, last + "…");
        }
        return output;
    }

    private String fit(String value, Paint paint, float maxWidth) {
        String result = value == null ? "" : value.trim();
        while (result.length() > 1 && paint.measureText(result) > maxWidth) {
            BreakIterator iterator = BreakIterator.getCharacterInstance(english ? Locale.ENGLISH : new Locale("ta"));
            iterator.setText(result);
            int boundary = iterator.preceding(result.length());
            if (boundary == BreakIterator.DONE || boundary <= 0) break;
            result = result.substring(0, boundary);
        }
        if (!result.equals(value)) result += "…";
        return result;
    }

    private int dp(float value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
