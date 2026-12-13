import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = relative => readFile(path.join(root, relative), 'utf8');

test('HOROSCOPE places Save, PDF Download and Saved Horoscopes after the generated calculation report', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const result = activity.indexOf('page.addView(resultHost, params())');
  const actions = activity.indexOf('page.addView(reportActions, params())');
  const saved = activity.indexOf('heading("சேமித்த ஜாதகங்கள் / Saved Horoscopes"');
  assert.ok(result >= 0 && actions > result && saved > actions);
  assert.ok(activity.slice(saved).includes('renderSavedHoroscopes();'));
  assert.match(activity, /saveReportButton\.setText\("பெயரில் சேமி\\nSave"\)/);
  assert.match(activity, /downloadPdfButton\.setText\("பதிவிறக்கு\\nDownload"\)/);
  assert.equal((activity.match(/new LinearLayout\.LayoutParams\(0, dp\(72\), 1f\)/g) || []).length, 2);
  assert.match(activity, /saveActionParams\.setMargins/);
  assert.match(activity, /pdfActionParams\.setMargins/);
});

test('HOROSCOPE PDF creates a separate export report and rasterizes visible report content before saving', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  assert.match(activity, /private LinearLayout createCompletePdfReportView\(int sourceWidth\)/);
  assert.match(activity, /exportReport\.render\(lastResult, lastGochara, englishResult, chartStyle,[\s\S]{0,100}true\)/);
  assert.match(activity, /exportHost\.measure\(/);
  assert.match(activity, /exportHost\.layout\(/);
  assert.match(activity, /Bitmap\.createBitmap\([\s\S]{0,120}Bitmap\.Config\.ARGB_8888/);
  assert.match(activity, /exportHost\.draw\(raster\)/);
  assert.match(activity, /pdfCanvas\.drawBitmap\(pageBitmap, 0f, 0f, bitmapPaint\)/);
  assert.match(activity, /hasVisiblePdfContent\(pageBitmap\)/);
  assert.match(activity, /rendered blank; export stopped instead of saving a white page/);
  assert.match(activity, /MAX_NATIVE_PDF_PAGES = 500/);
  assert.match(activity, /pageCount > MAX_NATIVE_PDF_PAGES/);
  assert.doesNotMatch(activity, /pageCount > 80/);
  assert.doesNotMatch(activity, /resultHost\.draw\(canvas\)/);
});

test('HOROSCOPE PDF expands every Mahadasha, Bhukti and Antaram without changing interactive screen defaults', async () => {
  const report = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeReport.java');
  assert.match(report, /nativeName\) \{\s*render\(result, gochara, english, style, place, nativeName, false\);/);
  assert.match(report, /boolean expandAllDashaLevels/);
  assert.match(report, /vimshottari\(chart\.optJSONObject\("dashas"\), expandAllDashaLevels\)/);
  assert.match(report, /children\.setVisibility\(expandAllLevels \|\| active \? View\.VISIBLE : View\.GONE\)/);
  assert.match(report, /fillBhuktis\(children, p, today, expandAllLevels\)/);
  assert.match(report, /antara\.setVisibility\(expandAllLevels \|\| isActive\(b, today\) \? View\.VISIBLE : View\.GONE\)/);
  assert.match(report, /JSONArray list = b\.optJSONArray\("pratyantars"\)/);
  assert.match(report, /centeredTable\(antara, rows\)/);
});

test('HOROSCOPE PDF translates each source page slice before clipping it to the output page', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const start = activity.indexOf('private void writeNativeHoroscopePdf(File outputFile)');
  const end = activity.indexOf('@Override protected void onActivityResult', start);
  assert.ok(start >= 0 && end > start, 'PDF writer method must exist');
  const writer = activity.slice(start, end);
  const translate = writer.indexOf('raster.translate(0f, -sourceTop)');
  const clip = writer.indexOf('raster.clipRect(0f, 0f, sourceWidth, sourcePageHeight)');
  const draw = writer.indexOf('exportHost.draw(raster)');
  assert.ok(translate >= 0 && clip > translate && draw > clip);
  assert.equal(writer.includes('clipRect(0f, sourceTop, sourceWidth, sourceTop + sourcePageHeight)'), false);
  assert.ok(writer.includes('float sourceTop = index * sourcePageHeight'));
  assert.match(writer, /new PdfDocument\\.PageInfo\\.Builder\\(\\s*PDF_PAGE_WIDTH,\\s*PDF_PAGE_HEIGHT,\\s*index \\+ 1\\)/);
});
