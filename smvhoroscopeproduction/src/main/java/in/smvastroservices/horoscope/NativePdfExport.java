package in.smvastroservices.horoscope;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.pdf.PdfDocument;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.TreeSet;

/**
 * Writes off-screen Horoscope and Marriage Matching reports through one shared A4 vector-PDF
 * layout and pagination engine. Text and table borders remain vector-based, and pages end at
 * safe row, section or rendered-text-line boundaries rather than splitting table rows.
 */
final class NativePdfExport {
    private static final int PAGE_WIDTH = 595;
    private static final int PAGE_HEIGHT = 842;
    private static final int MARGIN = 30;
    private static final int MAX_PAGES = 500;
    private static final float PDF_LAYOUT_DPI = 96f;

    private NativePdfExport() {}

    /**
     * Returns the shared A4 print-layout width in Android pixels.
     *
     * The 535pt printable width is first represented at 96 layout pixels per inch,
     * then converted from dp to device pixels. This keeps the final PDF font size
     * independent of the phone's screen density while allowing the report to wrap
     * at the wider A4 print width instead of the handset width.
     */
    static int a4PrintLayoutWidthPx(Context context) {
        float density = context.getResources().getDisplayMetrics().density;
        if (Float.isNaN(density) || Float.isInfinite(density) || density <= 0f) {
            throw new IllegalArgumentException("Android display density is unavailable.");
        }
        float sourceWidthDp = (PAGE_WIDTH - (MARGIN * 2f)) * PDF_LAYOUT_DPI / 72f;
        return Math.max(1, Math.round(sourceWidthDp * density));
    }

    /** Measures and lays out {@code exportHost} at {@code sourceWidth} pixels, ready to be drawn. */
    static void layout(LinearLayout exportHost, int sourceWidth) throws IOException {
        exportHost.measure(
                View.MeasureSpec.makeMeasureSpec(sourceWidth, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED));
        int measuredHeight = exportHost.getMeasuredHeight();
        if (measuredHeight <= 0) throw new IOException("Report content could not be measured.");
        exportHost.layout(0, 0, sourceWidth, measuredHeight);
    }

    static void write(Context context, LinearLayout exportHost, File outputFile, String footerLabel)
            throws IOException {
        int sourceWidth = a4PrintLayoutWidthPx(context);
        layout(exportHost, sourceWidth);
        int sourceHeight = exportHost.getMeasuredHeight();
        float contentWidth = PAGE_WIDTH - (MARGIN * 2f);
        float contentHeight = PAGE_HEIGHT - (MARGIN * 2f);
        float scale = contentWidth / sourceWidth;
        float sourcePageHeight = contentHeight / scale;
        List<int[]> slices = buildSlices(exportHost, sourceHeight, sourcePageHeight);
        int pageCount = slices.size();
        if (pageCount < 1 || pageCount > MAX_PAGES) {
            throw new IOException("The PDF would contain " + pageCount + " pages. The safety limit is " + MAX_PAGES + " pages.");
        }
        PdfDocument document = new PdfDocument();
        Paint footer = new Paint(Paint.ANTI_ALIAS_FLAG);
        footer.setColor(Color.DKGRAY);
        footer.setTextSize(9f);
        try {
            for (int index = 0; index < pageCount; index++) {
                PdfDocument.PageInfo info = new PdfDocument.PageInfo.Builder(PAGE_WIDTH, PAGE_HEIGHT, index + 1).create();
                PdfDocument.Page pdfPage = document.startPage(info);
                try {
                    Canvas canvas = pdfPage.getCanvas();
                    canvas.drawColor(Color.WHITE);
                    int top = slices.get(index)[0];
                    int bottom = slices.get(index)[1];
                    float sliceHeight = bottom - top;
                    int saved = canvas.save();
                    canvas.translate(MARGIN, MARGIN);
                    canvas.scale(scale, scale);
                    canvas.clipRect(0f, 0f, sourceWidth, sliceHeight);
                    canvas.translate(0f, -top);
                    exportHost.draw(canvas);
                    canvas.restoreToCount(saved);
                    canvas.drawText(footerLabel + "  •  " + (index + 1) + " / " + pageCount,
                            MARGIN, PAGE_HEIGHT - 14f, footer);
                } finally {
                    document.finishPage(pdfPage);
                }
            }
            try (FileOutputStream stream = new FileOutputStream(outputFile)) {
                document.writeTo(stream);
                stream.getFD().sync();
            }
            if (!outputFile.isFile() || outputFile.length() < 1024) {
                throw new IOException("The generated PDF is unexpectedly small.");
            }
            byte[] signature = new byte[5];
            try (InputStream verify = new FileInputStream(outputFile)) {
                if (verify.read(signature) != signature.length
                        || !"%PDF-".equals(new String(signature, StandardCharsets.US_ASCII))) {
                    throw new IOException("The generated file does not have a valid PDF signature.");
                }
            }
        } finally {
            document.close();
        }
    }

    private static void collect(View view, int absoluteTop, TreeSet<Integer> boundaries, boolean insideHorizontalRow) {
        if (!(view instanceof ViewGroup)) return;
        ViewGroup group = (ViewGroup) view;
        boolean horizontal = view instanceof LinearLayout
                && ((LinearLayout) view).getOrientation() == LinearLayout.HORIZONTAL;
        for (int i = 0; i < group.getChildCount(); i++) {
            View child = group.getChildAt(i);
            int childTop = absoluteTop + child.getTop();
            if (child instanceof ViewGroup) {
                collect(child, childTop, boundaries, insideHorizontalRow || horizontal);
                if (!insideHorizontalRow && !horizontal) {
                    int childBottom = childTop + child.getHeight();
                    if (childBottom > 0) boundaries.add(childBottom);
                }
            } else if (!insideHorizontalRow && !horizontal && child instanceof android.widget.TextView) {
                // A long paragraph may exceed a page: add breaks only between complete rendered lines.
                android.widget.TextView textView = (android.widget.TextView) child;
                android.text.Layout textLayout = textView.getLayout();
                if (textLayout != null && textLayout.getLineCount() > 1) {
                    int textTop = childTop + textView.getCompoundPaddingTop();
                    for (int line = 0; line < textLayout.getLineCount() - 1; line++) {
                        int lineBottom = textTop + textLayout.getLineBottom(line);
                        if (lineBottom > childTop && lineBottom < childTop + child.getHeight()) {
                            boundaries.add(lineBottom);
                        }
                    }
                }
                int childBottom = childTop + child.getHeight();
                if (childBottom > 0) boundaries.add(childBottom);
            }
        }
        int bottom = absoluteTop + view.getHeight();
        if (!insideHorizontalRow && bottom > 0) boundaries.add(bottom);
    }

    private static List<int[]> buildSlices(View report, int sourceHeight, float sourcePageHeight) throws IOException {
        TreeSet<Integer> boundaries = new TreeSet<>();
        boundaries.add(0);
        boundaries.add(sourceHeight);
        collect(report, 0, boundaries, false);
        List<int[]> slices = new ArrayList<>();
        int sourceTop = 0;
        while (sourceTop < sourceHeight) {
            int maxBottom = (int) Math.min(sourceHeight, Math.floor(sourceTop + sourcePageHeight));
            Integer sourceBottom = boundaries.floor(maxBottom);
            if (sourceBottom == null || sourceBottom <= sourceTop) sourceBottom = boundaries.higher(sourceTop);
            if (sourceBottom == null || sourceBottom <= sourceTop || sourceBottom > sourceHeight) {
                sourceBottom = Math.min(sourceHeight, Math.max(sourceTop + 1, maxBottom));
            }
            if (sourceBottom <= sourceTop) {
                throw new IOException("PDF page layout could not advance past source pixel " + sourceTop + ".");
            }
            slices.add(new int[]{sourceTop, sourceBottom});
            sourceTop = sourceBottom;
            if (slices.size() > MAX_PAGES) break;
        }
        return slices;
    }
}
