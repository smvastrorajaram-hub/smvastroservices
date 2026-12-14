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
  const tamilSave = activity.indexOf('TextView saveTitle = text("சேமிக்க", 12, true)');
  const englishSave = activity.indexOf('TextView saveLabel = text("Save", 14, true)');
  const addTamil = activity.indexOf('saveReportButton.addView(saveTitle');
  const addEnglish = activity.indexOf('saveReportButton.addView(saveLabel');
  assert.ok(tamilSave >= 0 && englishSave > tamilSave && addTamil > 0 && addEnglish > addTamil);
  assert.ok(activity.includes('NativeUi.styleActionBox(saveReportButton)'));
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
  assert.match(activity, /private LinearLayout createCompletePdfReportView\\(int sourceWidth\\)/);
  assert.match(activity, /exportReport\\.render\\(lastResult, lastGochara, englishResult, chartStyle,[\\s\\S]{0,100}true, true\\)/);
  assert.match(activity, /exportHost\\.measure\\(/);
  assert.match(activity, /exportHost\\.layout\\(/);
  assert.match(activity, /Canvas pdfCanvas = pdfPage\\.getCanvas\\(\\)/);
  assert.match(activity, /exportHost\\.draw\\(pdfCanvas\\)/);
  assert.match(activity, /pdfCanvas\\.clipRect\\(0f, 0f, sourceWidth, sliceHeight\\)/);
  assert.match(activity, /pdfCanvas\\.restoreToCount\\(canvasSave\\)/);
  assert.match(activity, /MAX_NATIVE_PDF_PAGES = 500/);
  assert.match(activity, /pageCount > MAX_NATIVE_PDF_PAGES/);
  assert.doesNotMatch(activity, /Bitmap/);
  assert.doesNotMatch(activity, /drawBitmap/);
  assert.doesNotMatch(activity, /createBitmap/);
  assert.doesNotMatch(activity, /pageCount > 80/);
  assert.doesNotMatch(activity, /resultHost\\.draw\\(canvas\\)/);
});
test('HOROSCOPE PDF fits wide tables to A4 and groups all Bhukti tables under each Mahadasha', async () => {
  const report = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeReport.java');
  const nativeUi = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeUi.java');
  assert.match(report, /boolean expandAllDashaLevels, boolean pdfLayout/);
  assert.match(report, /this\.pdfLayout = pdfLayout/);
  assert.match(report, /if \(pdfLayout\) \{\s*vimshottariPdf\(dashas, periods\)/);
  assert.match(report, /private void vimshottariPdf\(JSONObject dashas, JSONArray periods\)/);
  assert.match(report, /for \(int j = 0; bhuktis != null && j < bhuktis\.length\(\); j \+= 3\)/);
  assert.match(report, /for \(int col = 0; col < 3; col\+\+\)/);
  assert.match(report, /private View bhuktiPdfTile\(JSONObject bhukti, String today\)/);
  assert.match(report, /shortDate\(antara\.optString\("start"\)\)/);
  assert.match(report, /shortDate\(antara\.optString\("end"\)\)/);
  assert.match(report, /private TableLayout compactPdfTable\(List<String\[]> rows, float textSize\)/);
  assert.match(report, /table\.setColumnShrinkable\(c, true\)/);
  assert.match(report, /if \(pdfLayout\) \{[\s\S]*?compactPdfTable\(rows, textSize\)/);
  assert.match(nativeUi, /public static TextView compactTableCell\(Context context, String value, boolean header, float textSize\)/);
  // Interactive on-screen dasha expansion remains unchanged; only the PDF uses the compact grid.
  assert.match(report, /nativeName\) \{\s*render\(result, gochara, english, style, place, nativeName, false, false\);/);
  assert.match(report, /children\.setVisibility\(expandAllLevels \|\| active \? View\.VISIBLE : View\.GONE\)/);
});

test('HOROSCOPE PDF paginates at whole table-row, grid-row and section boundaries', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const writerStart = activity.indexOf('private void writeNativeHoroscopePdf(File outputFile)');
  const writerEnd = activity.indexOf('@Override protected void onActivityResult', writerStart);
  assert.ok(writerStart >= 0 && writerEnd > writerStart);
  const writer = activity.slice(writerStart, writerEnd);
  assert.match(activity, /private void collectPdfSafeBoundaries\(View view, int absoluteTop, TreeSet<Integer> boundaries\)/);
  assert.match(activity, /private List<int\[]> buildPdfPageSlices\(View report, int sourceHeight, float sourcePageHeight\)/);
  assert.match(writer, /List<int\[]> pageSlices = buildPdfPageSlices\(exportHost, sourceHeight, sourcePageHeight\)/);
  const scale = writer.indexOf('raster.scale(scale, scale)');
  const clip = writer.indexOf('raster.clipRect(0f, 0f, sourceWidth, sliceHeight)');
  const translate = writer.indexOf('raster.translate(0f, -sourceTop)');
  const draw = writer.indexOf('exportHost.draw(raster)');
  assert.ok(scale >= 0 && clip > scale && translate > clip && draw > translate);
  assert.match(writer, /int sourceTop = pageSlices\.get\(index\)\[0\]/);
  assert.match(writer, /int sourceBottom = pageSlices\.get\(index\)\[1\]/);
  assert.match(writer, /new PdfDocument\.PageInfo\.Builder\(\s*PDF_PAGE_WIDTH,\s*PDF_PAGE_HEIGHT,\s*index \+ 1\)/);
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

test('HOROSCOPE PDF splits very wide Shadbala and Bhava Bala tables into readable stacked sections', async () => {
  const report = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeReport.java');
  assert.match(report, /private List<String\\[]> projectPdfColumns\\(List<String\\[]> rows, int\\[\\] columns\\)/);
  assert.match(report, /if \(columns >= 7\)/);
  assert.match(report, /Table - Part 1/);
  assert.match(report, /Table - Part 2/);
  assert.match(report, /int\\[\\] secondColumns = new int\\[columns - firstCount \+ 1\\]/);
  assert.match(report, /compactPdfTable\(projectPdfColumns\(rows, firstColumns\), 8\.0f\)/);
  assert.match(report, /compactPdfTable\(projectPdfColumns\(rows, secondColumns\), 8\.0f\)/);
});
