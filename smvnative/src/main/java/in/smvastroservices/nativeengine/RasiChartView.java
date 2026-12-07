package in.smvastroservices.nativeengine;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.util.TypedValue;
import android.view.View;

import java.util.ArrayList;
import java.util.List;

/**
 * South-Indian style Rasi chart drawn natively on a Canvas (no WebView).
 * Signs keep fixed positions (Mesha at top, second box); the Lagna box is highlighted.
 */
public final class RasiChartView extends View {
    // Sign index (0 = Mesha … 11 = Meena) for each box of the 4x4 grid; -1 is the centre.
    private static final int[][] GRID = {
            {11, 0, 1, 2},
            {10, -1, -1, 3},
            {9, -1, -1, 4},
            {8, 7, 6, 5}
    };
    private static final String[] SIGNS = {
            "மேஷம்", "ரிஷபம்", "மிதுனம்", "கடகம்", "சிம்மம்", "கன்னி",
            "துலாம்", "விருச்சிகம்", "தனுசு", "மகரம்", "கும்பம்", "மீனம்"};

    private final Paint fillPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint linePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint signPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint planetPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint centrePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint centreSubPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF box = new RectF();
    private final List<List<String>> planetsBySign = new ArrayList<>();
    private int lagnaSign = -1;
    private String centreTitle = "ராசி";
    private String centreSub = "";

    public RasiChartView(Context context) {
        super(context);
        for (int i = 0; i < 12; i++) planetsBySign.add(new ArrayList<String>());
        linePaint.setStyle(Paint.Style.STROKE);
        linePaint.setColor(Color.rgb(205, 196, 176));
        linePaint.setStrokeWidth(dp(1.2f));
        signPaint.setColor(NativeUi.MUTED);
        signPaint.setTextSize(sp(9));
        planetPaint.setColor(NativeUi.INK);
        planetPaint.setTextSize(sp(12.5f));
        planetPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        centrePaint.setColor(NativeUi.GOLD);
        centrePaint.setTextAlign(Paint.Align.CENTER);
        centrePaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        centreSubPaint.setColor(Color.rgb(214, 222, 240));
        centreSubPaint.setTextAlign(Paint.Align.CENTER);
    }

    /** @param bySign twelve lists (index = sign) holding the short planet labels of each sign. */
    public void setChart(int lagna, List<List<String>> bySign, String title, String subtitle) {
        lagnaSign = lagna;
        for (int i = 0; i < 12; i++) {
            planetsBySign.get(i).clear();
            if (bySign != null && i < bySign.size() && bySign.get(i) != null) {
                planetsBySign.get(i).addAll(bySign.get(i));
            }
        }
        centreTitle = title == null ? "" : title;
        centreSub = subtitle == null ? "" : subtitle;
        invalidate();
    }

    @Override protected void onMeasure(int widthMeasureSpec, int heightMeasureSpec) {
        int width = MeasureSpec.getSize(widthMeasureSpec);
        if (width <= 0) width = Math.round(dp(300));
        setMeasuredDimension(width, width);
    }

    @Override protected void onDraw(Canvas canvas) {
        float size = Math.min(getWidth(), getHeight());
        float cell = size / 4f;
        float left = (getWidth() - size) / 2f;
        float top = 0f;

        for (int row = 0; row < 4; row++) {
            for (int col = 0; col < 4; col++) {
                int sign = GRID[row][col];
                if (sign < 0) continue;
                box.set(left + col * cell, top + row * cell, left + (col + 1) * cell, top + (row + 1) * cell);
                fillPaint.setStyle(Paint.Style.FILL);
                fillPaint.setColor(sign == lagnaSign ? NativeUi.GOLD_SOFT : Color.rgb(255, 253, 248));
                canvas.drawRect(box, fillPaint);
                canvas.drawRect(box, linePaint);
                if (sign == lagnaSign) drawLagnaCorner(canvas, box, cell);
                canvas.drawText(SIGNS[sign], box.left + dp(5), box.top + dp(12), signPaint);
                drawPlanets(canvas, box, planetsBySign.get(sign));
            }
        }
        drawCentre(canvas, left + cell, top + cell, cell * 2f);
    }

    private void drawLagnaCorner(Canvas canvas, RectF rect, float cell) {
        Paint corner = new Paint(Paint.ANTI_ALIAS_FLAG);
        corner.setColor(NativeUi.GOLD);
        corner.setStyle(Paint.Style.STROKE);
        corner.setStrokeWidth(dp(2f));
        float len = cell * 0.3f;
        canvas.drawLine(rect.right - len, rect.top, rect.right, rect.top + len, corner);
    }

    private void drawPlanets(Canvas canvas, RectF rect, List<String> labels) {
        float startX = rect.left + dp(5);
        float maxX = rect.right - dp(3);
        float lineHeight = planetPaint.getTextSize() * 1.28f;
        float x = startX;
        float y = rect.top + dp(14) + lineHeight;
        for (String label : labels) {
            float width = planetPaint.measureText(label);
            if (x + width > maxX && x > startX) {
                x = startX;
                y += lineHeight;
            }
            if (y > rect.bottom - dp(3)) break;
            planetPaint.setColor(label.startsWith("லக்") ? NativeUi.GOLD_DARK : NativeUi.INK);
            canvas.drawText(label, x, y, planetPaint);
            x += width + dp(5);
        }
        planetPaint.setColor(NativeUi.INK);
    }

    private void drawCentre(Canvas canvas, float x, float y, float side) {
        float inset = dp(5);
        box.set(x + inset, y + inset, x + side - inset, y + side - inset);
        fillPaint.setStyle(Paint.Style.FILL);
        fillPaint.setColor(NativeUi.NAVY);
        canvas.drawRoundRect(box, dp(16), dp(16), fillPaint);
        float centreX = box.centerX();
        float maxWidth = box.width() - dp(16);
        fit(centrePaint, centreTitle, maxWidth, 24, 12);
        float titleY = box.centerY() - (centreSub.isEmpty() ? -centrePaint.getTextSize() * 0.3f : dp(2));
        canvas.drawText(centreTitle, centreX, titleY, centrePaint);
        if (!centreSub.isEmpty()) {
            fit(centreSubPaint, centreSub, maxWidth, 12, 8);
            canvas.drawText(centreSub, centreX, box.centerY() + dp(18), centreSubPaint);
        }
    }

    /** Shrinks the text size until the string fits the width. */
    private void fit(Paint paint, String value, float maxWidth, float maxSp, float minSp) {
        float size = maxSp;
        paint.setTextSize(sp(size));
        while (size > minSp && paint.measureText(value) > maxWidth) {
            size -= 0.5f;
            paint.setTextSize(sp(size));
        }
    }

    private float dp(float value) {
        return value * getResources().getDisplayMetrics().density;
    }

    private float sp(float value) {
        return TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, value, getResources().getDisplayMetrics());
    }
}
