import test from 'node:test';
import assert from 'node:assert/strict';
import { De441HorizonsCoordinator } from '../src/de441-horizons-coordinator.mjs';

const EXPECTED_IDS = ['10', '399', '301', '199', '299', '4', '5', '6'];
const TARGET_NAMES = new Map([
  ['10', 'Sun'], ['399', 'Earth'], ['301', 'Moon'], ['199', 'Mercury'],
  ['299', 'Venus'], ['4', 'Mars'], ['5', 'Jupiter'], ['6', 'Saturn']
]);

test('DE441 coordinator serializes all eight geometric state requests and caches the epoch', async () => {
  const originalFetch = globalThis.fetch;
  const requestedIds = [];
  let activeRequests = 0;
  let maximumConcurrentRequests = 0;
  globalThis.fetch = async input => {
    const url = new URL(String(input));
    assert.equal(url.hostname, 'ssd.jpl.nasa.gov');
    assert.equal(url.searchParams.get('CENTER'), "'500@0'");
    assert.equal(url.searchParams.get('EPHEM_TYPE'), "'VECTORS'");
    assert.equal(url.searchParams.get('TIME_TYPE'), "'TDB'");
    assert.equal(url.searchParams.get('REF_SYSTEM'), "'ICRF'");
    assert.equal(url.searchParams.get('VEC_TABLE'), "'2'");
    assert.equal(url.searchParams.get('VEC_CORR'), "'NONE'");
    assert.equal(url.searchParams.get('OUT_UNITS'), "'AU-D'");
    assert.equal(url.searchParams.get('CSV_FORMAT'), "'YES'");
    assert.equal(url.searchParams.get('VEC_LABELS'), "'NO'");
    const id = String(url.searchParams.get('COMMAND') || '').replaceAll("'", '');
    const epoch = Number(String(url.searchParams.get('TLIST') || '').replaceAll("'", ''));
    requestedIds.push(id);
    activeRequests += 1;
    maximumConcurrentRequests = Math.max(maximumConcurrentRequests, activeRequests);
    await new Promise(resolve => setTimeout(resolve, 2));
    activeRequests -= 1;
    const index = EXPECTED_IDS.indexOf(id);
    const values = [epoch, index + 1, index + 2, index + 3, index + 4, index + 5, index + 6];
    const result = [
      'Target body name: ' + TARGET_NAMES.get(id) + ' {' + 'source: DE441}',
      'Output type     : GEOMETRIC cartesian states',
      'Reference frame : ICRF',
      'Output units    : AU-D',
      '$$SOE',
      values.join(', '),
      '$$EOE'
    ].join('\n');
    return new Response(JSON.stringify({ result }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  };

  try {
    const coordinator = new De441HorizonsCoordinator({}, {
      DE441_MIN_REQUEST_GAP_MS: '1000'
    });
    const epochTdbJd = 2458820.5;
    const makeRequest = () => new Request('https://de441-coordinator.internal/natal-states', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ epochTdbJd, civilYear: 2020 })
    });

    const [first, second] = await Promise.all([
      coordinator.fetch(makeRequest()),
      coordinator.fetch(makeRequest())
    ]);
    const firstBody = await first.json();
    const secondBody = await second.json();

    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal(firstBody.ok, true);
    assert.equal(secondBody.ok, true);
    assert.equal(firstBody.ephemeris, 'JPL DE441');
    assert.equal(firstBody.civilYear, 2020);
    assert.deepEqual(requestedIds, EXPECTED_IDS);
    assert.equal(maximumConcurrentRequests, 1);
    assert.deepEqual(Object.keys(firstBody.states), [
      'Sun', 'Earth', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'
    ]);
    assert.deepEqual(firstBody.states.Mars.positionAu, [6, 7, 8]);
    assert.equal(firstBody.states.Saturn.epochTdbJd, epochTdbJd);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
