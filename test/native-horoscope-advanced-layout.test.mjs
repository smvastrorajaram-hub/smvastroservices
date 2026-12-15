import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const reportPath = new URL(
  '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeAdvancedReport.java',
  import.meta.url
);
const source = readFileSync(reportPath, 'utf8');

test('native Advanced Analysis ends at the requested 13 Chart Analysis categories', () => {
  assert.match(source, /13\\. ஆயுள் கணக்கீடுகள் & காலச் சாளரங்கள்/);
  assert.doesNotMatch(source, /14\\. Additional Calculations & Guidance|14\\. துணைக் கணக்கீடுகள்/);
  assert.doesNotMatch(source, /Remedial Measures|பரிகார நடவடிக்கைகள்/);
});

test('Sodhya Pinda base totals are rendered only once', () => {
  assert.equal((source.match(/planetPindas/g) || []).length, 1);
  assert.match(source, /Sodhya Pinda Event-Timing References/);
  assert.match(source, /sodhyaPindaEventTiming/);
});

test('Ayurdaya section uses calculated pair, Rudra, Trishoola and Maheshwara payloads', () => {
  assert.match(source, /longevity\\.optJSONArray\\("pairs"\\)/);
  assert.match(source, /special\\.optJSONArray\\("trishoola"\\)/);
  assert.match(source, /special\\.optJSONObject\\("maheswara"\\)/);
  assert.doesNotMatch(source, /combinedCategory/);
});

test('the full Niryaana Shoola schedule is not repeated in Chart Analysis', () => {
  assert.match(source, /complete Niryaana Shoola Dasa sequence remains only in section II/);
  assert.match(source, /"niryaanaShoola", "நிர்யாண சூல தசை", "Niryaana Shoola Dasa"/);
  assert.doesNotMatch(source, /addAyurdayaWindows|addTimingRows/);
});

test('divisional chart UI continues to render the selected Varga only', () => {
  assert.match(source, /selectedHost\\.removeAllViews\\(\\);/);
  assert.match(source, /renderVarga\\(selectedHost, vargas\\.optJSONObject\\(position\\)\\)/);
});
