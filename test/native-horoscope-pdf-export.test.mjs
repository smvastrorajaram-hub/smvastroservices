import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = relative => readFile(path.join(root, relative), 'utf8');

test('HOROSCOPE Save is one Tamil/English action box and Saved Horoscopes have a separate Delete action', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const nativeUi = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeUi.java');
  const result = activity.indexOf('page.addView(resultHost, params())');
  const actions = activity.indexOf('page.addView(reportActions, params())');
  const saved = activity.indexOf('heading("சேமித்த ஜாதகங்கள் / Saved Horoscopes"');
  assert.ok(result >= 0 && actions > result && saved > actions);
  assert.ok(activity.slice(saved).includes('renderSavedHoroscopes();'));

  assert.ok(activity.includes('saveReportButton = new LinearLayout(this)'));
  const tamilSave = activity.indexOf('TextView saveTitle = text("சேமிக்க", 14, true)');
  const englishSave = activity.indexOf('TextView saveLabel = text("Save", 14, true)');
  const addTamil = activity.indexOf('saveReportButton.addView(saveTitle');
  const addEnglish = activity.indexOf('saveReportButton.addView(saveLabel');
  assert.ok(tamilSave >= 0 && englishSave > tamilSave && addTamil > 0 && addEnglish > addTamil);
  assert.ok(activity.includes('NativeUi.styleActionBox(saveReportButton)'));
  assert.ok(activity.includes('saveTitle.setTypeface(Typeface.create("serif", Typeface.BOLD))'));
  assert.ok(activity.includes('saveLabel.setTypeface(Typeface.create("serif", Typeface.BOLD))'));
  assert.ok(activity.includes('downloadPdfButton.setTypeface(Typeface.create("serif", Typeface.BOLD))'));
  assert.ok(activity.includes('downloadPdfButton.setTextSize(14)'));
  assert.ok(activity.includes('saveReportButton.setOnClickListener(view -> saveCurrentHoroscope())'));
  assert.match(activity, /downloadPdfButton\.setText\("பதிவிறக்கு\\nDownload"\)/);
  assert.equal((activity.match(/new LinearLayout\.LayoutParams\(0, dp\(60\), 1f\)/g) || []).length, 2);
  assert.ok(activity.includes('downloadPdfButton.setPadding(dp(6), dp(4), dp(6), dp(4))'));

  assert.ok(activity.includes('deleteButton.setText("நீக்கு\\nDelete")'));
  assert.ok(activity.includes('deleteButton.setOnClickListener(view -> confirmDeleteSavedHoroscope(savedFile, savedName))'));
  assert.ok(activity.includes('.setPositiveButton("நீக்கு / Delete"'));
  assert.ok(activity.includes('private void deleteSavedHoroscope(File savedFile, String savedName)'));
  assert.ok(activity.includes('target.delete()'));
  assert.ok(activity.includes('renderSavedHoroscopes();'));
  assert.ok(nativeUi.includes('public static void styleActionBox(LinearLayout box)'));
});

test('HOROSCOPE PDF draws native text, tables and horoscope charts directly as vector content', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  assert.ok(activity.includes('private LinearLayout createCompletePdfReportView(int sourceWidth)'));
  assert.ok(activity.includes('exportReport.render(lastResult, lastGochara, englishResult, chartStyle,'));
  assert.ok(activity.includes('selectedPlace, name.getText().toString(), true, true)'));
  assert.ok(activity.includes('exportHost.measure('));
  assert.ok(activity.includes('exportHost.layout('));
  assert.ok(activity.includes('Canvas pdfCanvas = pdfPage.getCanvas()'));
  assert.ok(activity.includes('exportHost.draw(pdfCanvas)'));
  assert.ok(activity.includes('pdfCanvas.clipRect(0f, 0f, sourceWidth, sliceHeight)'));
  assert.ok(activity.includes('pdfCanvas.restoreToCount(canvasSave)'));
  assert.ok(activity.includes('MAX_NATIVE_PDF_PAGES = 500'));
  assert.ok(activity.includes('pageCount > MAX_NATIVE_PDF_PAGES'));
  assert.doesNotMatch(activity, /Bitmap|drawBitmap|createBitmap/);
  assert.doesNotMatch(activity, /pageCount > 80/);
  assert.doesNotMatch(activity, /resultHost\.draw\(canvas\)/);
});

test('HOROSCOPE PDF fits wide tables to A4 and groups all Bhukti tables under each Mahadasha', async () => {
  const report = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeReport.java');
  const nativeUi = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeUi.java');
  assert.ok(report.includes('boolean expandAllDashaLevels, boolean pdfLayout'));
  assert.ok(report.includes('this.pdfLayout = pdfLayout'));
  assert.ok(report.includes('vimshottariPdf(dashas, periods)'));
  assert.ok(report.includes('private void vimshottariPdf(JSONObject dashas, JSONArray periods)'));
  assert.ok(report.includes('for (int j = 0; bhuktis != null && j < bhuktis.length(); j += 3)'));
  assert.ok(report.includes('for (int col = 0; col < 3; col++)'));
  assert.ok(report.includes('private View bhuktiPdfTile(JSONObject bhukti, String today)'));
  assert.ok(report.includes('shortDate(antara.optString("start"))'));
  assert.ok(report.includes('shortDate(antara.optString("end"))'));
  assert.ok(report.includes('private TableLayout compactPdfTable(List<String[]> rows, float textSize)'));
  assert.ok(report.includes('table.setColumnShrinkable(c, true)'));
  assert.ok(report.includes('private List<String[]> projectPdfColumns(List<String[]> rows, int[] columns)'));
  assert.ok(report.includes('if (columns >= 7)'));
  assert.ok(report.includes('Table - Part 1') && report.includes('Table - Part 2'));
  assert.ok(report.includes('int[] secondColumns = new int[columns - firstCount + 1]'));
  assert.ok(report.includes('compactPdfTable(projectPdfColumns(rows, firstColumns), 8.0f)'));
  assert.ok(report.includes('compactPdfTable(projectPdfColumns(rows, secondColumns), 8.0f)'));
  assert.ok(nativeUi.includes('public static TextView compactTableCell(Context context, String value, boolean header, float textSize)'));
  assert.ok(report.includes('render(result, gochara, english, style, place, nativeName, false, false)'));
  assert.ok(report.includes('children.setVisibility(expandAllLevels || active ? View.VISIBLE : View.GONE)'));
});
test('HOROSCOPE PDF paginates at whole table-row, grid-row and section boundaries', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const writerStart = activity.indexOf('private void writeNativeHoroscopePdf(File outputFile)');
  const writerEnd = activity.indexOf('@Override protected void onActivityResult', writerStart);
  assert.ok(writerStart >= 0 && writerEnd > writerStart);
  const writer = activity.slice(writerStart, writerEnd);
  assert.ok(activity.includes('private void collectPdfSafeBoundaries(View view, int absoluteTop, TreeSet<Integer> boundaries)'));
  assert.ok(activity.includes('private List<int[]> buildPdfPageSlices(View report, int sourceHeight, float sourcePageHeight)'));
  const boundaryStart = activity.indexOf('private void collectPdfSafeBoundaries(View view, int absoluteTop, TreeSet<Integer> boundaries)');
  const boundaryEnd = activity.indexOf('private List<int[]> buildPdfPageSlices', boundaryStart);
  const boundaryHelper = activity.slice(boundaryStart, boundaryEnd);
  assert.ok(boundaryHelper.includes('if (child instanceof ViewGroup)'));
  assert.ok(boundaryHelper.indexOf('if (!insideHorizontalRow && !horizontal)') >
    boundaryHelper.indexOf('if (child instanceof ViewGroup)'),
    'Page breaks must follow complete ViewGroup blocks, not standalone heading TextViews.');
  assert.ok(writer.includes('List<int[]> pageSlices = buildPdfPageSlices(exportHost, sourceHeight, sourcePageHeight)'));
  const scale = writer.indexOf('pdfCanvas.scale(scale, scale)');
  const clip = writer.indexOf('pdfCanvas.clipRect(0f, 0f, sourceWidth, sliceHeight)');
  const translate = writer.indexOf('pdfCanvas.translate(0f, -sourceTop)');
  const draw = writer.indexOf('exportHost.draw(pdfCanvas)');
  assert.ok(scale >= 0 && clip > scale && translate > clip && draw > translate);
  assert.ok(writer.includes('int sourceTop = pageSlices.get(index)[0]'));
  assert.ok(writer.includes('int sourceBottom = pageSlices.get(index)[1]'));
  assert.ok(writer.includes('new PdfDocument.PageInfo.Builder('));
});
test('HOROSCOPE PDF page-slice packing prefers the largest safe boundary inside the A4 content window', () => {
  const safeBoundaries = [0, 120, 300, 465, 610, 790, 950, 1130, 1290];
  const pageHeight = 500;
  const slices = [];
  let top = 0;
  while (top < safeBoundaries.at(-1)) {
    const limit = Math.min(safeBoundaries.at(-1), top + pageHeight);
    const bottom = safeBoundaries.filter(value => value > top && value <= limit).at(-1)
      ?? safeBoundaries.find(value => value > top);
    assert.ok(bottom > top);
    slices.push([top, bottom]);
    top = bottom;
  }
  assert.deepEqual(slices, [[0, 465], [465, 950], [950, 1290]]);
});

test('HOROSCOPE PDF uses the shared A4 print width instead of the handset viewport width', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const exporter = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativePdfExport.java');
  const writerStart = activity.indexOf('private void writeNativeHoroscopePdf(File outputFile)');
  const writerEnd = activity.indexOf('@Override protected void onActivityResult', writerStart);
  const writer = activity.slice(writerStart, writerEnd);

  assert.ok(exporter.includes('private static final float PDF_LAYOUT_DPI = 96f'));
  assert.ok(exporter.includes('static int a4PrintLayoutWidthPx(Context context)'));
  assert.ok(exporter.includes('(PAGE_WIDTH - (MARGIN * 2f)) * PDF_LAYOUT_DPI / 72f'));
  assert.ok(exporter.includes('Math.round(sourceWidthDp * density)'));
  assert.ok(writer.includes('int sourceWidth = NativePdfExport.a4PrintLayoutWidthPx(this)'));
  assert.doesNotMatch(writer, /page\.getWidth\(\)|rootScroll\.getWidth\(\)|widthPixels/,
    'PDF line wrapping must not inherit the phone screen width.');
  assert.ok(writer.includes('createCompletePdfReportView(sourceWidth)'));
  const reportViewStart = activity.indexOf('private LinearLayout createCompletePdfReportView(int sourceWidth)');
  const reportViewEnd = activity.indexOf('/** Collect safe boundaries', reportViewStart);
  const reportView = activity.slice(reportViewStart, reportViewEnd);
  assert.ok(reportView.includes('exportReport.render(lastResult, lastGochara, englishResult, chartStyle,'));
  assert.ok(reportView.includes('selectedPlace, name.getText().toString(), true, true)'),
    'The PDF must continue to render all report levels and preserve every result section.');
});
