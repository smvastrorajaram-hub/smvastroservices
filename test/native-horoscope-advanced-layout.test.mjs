import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const reportPath = new URL(
  '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeAdvancedReport.java',
  import.meta.url
);
const source = readFileSync(reportPath, 'utf8');

test('native Advanced Analysis ends at the requested 13 Chart Analysis categories', () => {
  assert.ok(source.includes('13. ஆயுள் கணக்கீடுகள் & காலச் சாளரங்கள்'));
  assert.ok(!source.includes('14. Additional Calculations & Guidance'));
  assert.ok(!source.includes('14. துணைக் கணக்கீடுகள்'));
  assert.ok(!source.includes('Remedial Measures'));
  assert.ok(!source.includes('பரிகார நடவடிக்கைகள்'));
});

test('Sodhya Pinda base totals are rendered only once', () => {
  assert.equal(source.split('planetPindas').length - 1, 1);
  assert.ok(source.includes('Sodhya Pinda Event-Timing References'));
  assert.ok(source.includes('sodhyaPindaEventTiming'));
});

test('Ayurdaya section renders calculated pair, Rudra, Trishoola and Maheshwara payloads', () => {
  assert.ok(source.includes('longevity.optJSONArray("pairs")'));
  assert.ok(source.includes('special.optJSONArray("trishoola")'));
  assert.ok(source.includes('special.optJSONObject("maheswara")'));
  assert.ok(!source.includes('combinedCategory'));
});

test('the full Niryaana Shoola schedule is not repeated in Chart Analysis', () => {
  assert.ok(source.includes('complete Niryaana Shoola Dasa sequence remains only in section II'));
  assert.ok(source.includes('"niryaanaShoola", "நிர்யாண சூல தசை", "Niryaana Shoola Dasa"'));
  assert.ok(!source.includes('addAyurdayaWindows'));
  assert.ok(!source.includes('addTimingRows'));
});

test('each available Dasa exposes current and next periods from its existing dates', () => {
  assert.ok(source.includes('Period Status'));
  assert.ok(source.includes('isCurrentPeriod(start, end, today)'));
  assert.ok(source.includes('private String utcToday()'));
  assert.ok(source.includes('optJSONArray("antardasas")'));
  assert.ok(source.includes('Current / Next Bhukti – Antaram'));
});

test('divisional chart UI continues to render the selected Varga only', () => {
  assert.ok(source.includes('selectedHost.removeAllViews();'));
  assert.ok(source.includes('renderVarga(selectedHost, vargas.optJSONObject(position));'));
});
