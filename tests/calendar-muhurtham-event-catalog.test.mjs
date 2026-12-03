import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MUHURTHAM_EVENT_CATEGORIES,
  MUHURTHAM_EVENTS,
  MUHURTHAM_SUPPORTED_YEARS,
  renderMuhurthamEventCatalog
} from '../public/horoscope/calendar-muhurtham-event-catalog.mjs';

test('Muhurtham event catalogue is limited to the requested 1800–2399 year range', () => {
  assert.deepEqual(MUHURTHAM_SUPPORTED_YEARS, { min: 1800, max: 2399 });
  assert.match(renderMuhurthamEventCatalog({ date: '1800-01-01', tamil: true }), /data-muhurtham-date="1800-01-01"/);
  assert.match(renderMuhurthamEventCatalog({ date: '2399-12-31', tamil: true }), /data-muhurtham-date="2399-12-31"/);
  for (const date of ['1799-12-31', '2400-01-01', '1800-02-30', 'not-a-date']) {
    const html = renderMuhurthamEventCatalog({ date, tamil: true });
    assert.match(html, /1800–2399/);
    assert.doesNotMatch(html, /data-muhurtham-date=/);
  }
});

test('Muhurtham catalogue includes distinct auspicious, everyday, asubha and caution categories', () => {
  assert.deepEqual(MUHURTHAM_EVENT_CATEGORIES.map(category => category.id),
    ['all', 'subha', 'daily', 'asubha', 'caution']);
  for (const event of MUHURTHAM_EVENTS) {
    assert.ok(event.id);
    assert.ok(event.ta);
    assert.ok(event.en);
    assert.ok(MUHURTHAM_EVENT_CATEGORIES.some(category => category.id === event.category));
  }
});

test('Muhurtham event IDs are unique and required event families are present', () => {
  const ids = MUHURTHAM_EVENTS.map(event => event.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of [
    'vivaham', 'kaadhukuththa', 'grihaPravesam', 'vidyarambam',
    'dhanishtaPanchami', 'theettu', 'tithiTarpanam', 'mrutaNakshatra'
  ]) assert.ok(ids.includes(id), 'Missing event: ' + id);
});

test('selected-date catalogue is labelled as a first-phase list, not as a calculated verdict', () => {
  const html = renderMuhurthamEventCatalog({ date: '2026-12-03', tamil: true });
  assert.match(html, /தேர்ந்தெடுத்த நாள்/);
  assert.match(html, /நிகழ்ச்சிகளின் வகைகள்/);
  assert.match(html, /கணக்கிடப்படவில்லை/);
  assert.match(html, /calMuhurthamCategory/);
  assert.match(html, /calMuhurthamSearch/);
});
