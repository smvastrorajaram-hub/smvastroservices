import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('standalone offline app is registered independently', () => {
  const settings = read('../settings.gradle');
  assert.match(settings, /include\([^\n]*:smvastrooffline/);
  assert.match(read('../smvastrooffline/build.gradle'), /applicationId "in\.smvastroservices\.smvastrooffline"/);
});

test('offline APK manifest does not request Internet permission', () => {
  const manifest = read('../smvastrooffline/src/main/AndroidManifest.xml');
  assert.doesNotMatch(manifest, /android\.permission\.INTERNET/);
});

test('native shell serves packaged assets and blocks network loads', () => {
  const activity = read('../smvastrooffline/src/main/java/in/smvastroservices/smvastrooffline/MainActivity.java');
  assert.match(activity, /appassets\.androidplatform\.net/);
  assert.match(activity, /setBlockNetworkLoads\(true\)/);
  assert.match(activity, /shouldInterceptRequest/);
  assert.match(activity, /return !request\.getUrl\(\)\.toString\(\)\.startsWith\(LOCAL_ORIGIN\)/);
});

test('app reuses existing Swiss-backed offline calculation modules', () => {
  const app = read('../smvastrooffline/src/main/assets/app.mjs');
  for (const module of [
    'server-wrapper.browser.mjs',
    'astro_advanced.browser.mjs',
    'transit_panchang.browser.mjs',
    'dasa_engine.browser.mjs',
    'places/timezone.mjs',
    'places/place-search.mjs'
  ]) assert.ok(app.includes(module), 'missing offline module import: ' + module);
  assert.match(app, /onLine[\s\S]{0,80}false/);
  assert.match(app, /phase4Dasa\(chart,adv,birthPanchang\)/);
});

test('all eleven requested calculation sections are present in both languages', () => {
  const app = read('../smvastrooffline/src/main/assets/app.mjs');
  const expected = [
    'Birth Panchang','Rasi Chart (D-1)','Navamsa Chart (D-9)',
    'Planetary Positions','Planetary Strength & Status','Bhava Chart',
    'Bhava Table','Vimshottari Dasha','Shadbala','Transit Chart',
    'Transit Planetary Positions'
  ];
  for (const label of expected) assert.ok(app.includes(label), 'missing result section: ' + label);
  assert.match(app, /பிறப்பு பஞ்சாங்கம்/);
  assert.match(app, /ஷட்பலம்/);
});

test('Gradle packages the offline ephemeris and place/timezone dependencies', () => {
  const gradle = read('../smvastrooffline/build.gradle');
  assert.match(gradle, /public\/horoscope\/offline/);
  assert.match(gradle, /public\/horoscope\/de441-bphs/);
  assert.match(gradle, /smvSwissEphemerisDistributionApproved/);
});
