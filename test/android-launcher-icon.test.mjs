import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const exists = file => fs.existsSync(path.join(root, file));

// All six SMV Android apps use Android-native (inbuilt) vector launcher icons:
// adaptive icon (API 26+, with themed monochrome layer) + vector fallback for API 24-25.
const apps = [
  { module: 'smvastroproduction', prefix: 'smv_astro', pkg: 'in/smvastroservices/smvastro' },
  { module: 'smvhoroscopeproduction', prefix: 'smv_horoscope', pkg: 'in/smvastroservices/horoscope' },
  { module: 'smvcalendarproduction', prefix: 'smv_calendar', pkg: 'in/smvastroservices/calendar' },
  { module: 'smvcustomerproduction', prefix: 'smv_customer', pkg: 'in/smvastroservices/customer' },
  { module: 'smvastrologerproduction', prefix: 'smv_astrologer', pkg: 'in/smvastroservices/astrologer' },
  { module: 'smvadminproduction', prefix: 'smv_admin', pkg: 'in/smvastroservices/admin' }
];

test('every SMV app declares its own adaptive + vector launcher icon in the manifest', () => {
  for (const { module, prefix } of apps) {
    const manifest = read(module + '/src/main/AndroidManifest.xml');
    assert.ok(manifest.includes('android:icon="@mipmap/' + prefix + '_launcher"'), module + ' icon');
    assert.ok(manifest.includes('android:roundIcon="@mipmap/' + prefix + '_launcher_round"'), module + ' roundIcon');
    assert.doesNotMatch(manifest, /@mipmap\/ic_launcher|@drawable\/ic_smv_/);
  }
});

test('adaptive icons have background, foreground and monochrome vector layers', () => {
  for (const { module, prefix } of apps) {
    const res = module + '/src/main/res';
    for (const suffix of ['_launcher', '_launcher_round']) {
      const adaptive = read(res + '/mipmap-anydpi-v26/' + prefix + suffix + '.xml');
      assert.match(adaptive, /<adaptive-icon/);
      for (const layer of ['background', 'foreground', 'monochrome']) {
        assert.ok(adaptive.includes('<' + layer + ' android:drawable="@drawable/' + prefix + '_launcher_' + layer + '"'), module + ' ' + layer);
      }
      const legacy = read(res + '/mipmap/' + prefix + suffix + '.xml');
      assert.match(legacy, /<vector/);
    }
    for (const layer of ['background', 'foreground', 'monochrome']) {
      const vector = read(res + '/drawable/' + prefix + '_launcher_' + layer + '.xml');
      assert.match(vector, /<vector/);
      assert.match(vector, /android:viewportWidth="108"/);
      assert.match(vector, /android:pathData="[^"]+"/);
    }
  }
});

test('launcher icons are inbuilt vectors: no generated PNG/JPG launcher resources remain', () => {
  for (const { module } of apps) {
    const res = path.join(root, module, 'src/main/res');
    const stack = [res];
    while (stack.length) {
      const dir = stack.pop();
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) stack.push(full);
        else assert.doesNotMatch(entry.name, /launcher.*\.(png|jpe?g|webp)$/i, full);
      }
    }
  }
  assert.ok(!exists('prepare-smv-astro-production-icon.sh'));
  const workflow = read('.github/workflows/build-smv-astro-production-apk.yml');
  assert.doesNotMatch(workflow, /prepare-smv-astro-production-icon\.sh|Pillow/);
  assert.ok(workflow.includes('test/android-launcher-icon.test.mjs'));
});

test('the six launcher icons are all different artwork', () => {
  const fingerprints = apps.map(({ module, prefix }) => {
    const res = module + '/src/main/res/drawable/' + prefix + '_launcher_';
    return read(res + 'background.xml') + read(res + 'foreground.xml');
  });
  assert.equal(new Set(fingerprints).size, apps.length);
});

test('the five non-ASTRO apps use five different native UI designs (colors, shapes, type)', () => {
  const designed = apps.filter(app => app.module !== 'smvastroproduction');
  const constants = ['PAGE_BG', 'HEADER_START', 'BUTTON_START', 'FONT'];
  const seen = new Map(constants.map(name => [name, new Set()]));
  const radii = new Set();
  for (const { module, pkg } of designed) {
    const ui = read(module + '/src/main/java/' + pkg + '/NativeUi.java');
    for (const method of ['stylePage', 'addHeader', 'styleLabel', 'styleField', 'styleButton', 'styleStatus', 'styleOutput', 'styleCard', 'addGap']) {
      assert.ok(ui.includes('public static void ' + method + '('), module + ' ' + method);
    }
    for (const name of constants) {
      const match = ui.match(new RegExp(name + ' = (?:Color\\.parseColor\\()?"([^"]+)"'));
      assert.ok(match, module + ' ' + name);
      seen.get(name).add(match[1]);
    }
    radii.add(ui.match(/BUTTON_RADIUS_DP = (\d+)/)[1] + '/' + ui.match(/CARD_RADIUS_DP = (\d+)/)[1]);
  }
  for (const [name, values] of seen) {
    // typefaces come from a small system set, so only require variety; colors must be unique per app
    if (name === 'FONT') assert.ok(values.size >= 4, 'at least four different typefaces across the five apps');
    else assert.equal(values.size, designed.length, name + ' must be unique per app');
  }
  assert.ok(radii.size >= 4, 'shape language must differ between apps');
  // HOROSCOPE and CALENDAR no longer share the engine NativeUi
  for (const [module, pkg, cls] of [
    ['smvhoroscopeproduction', 'in/smvastroservices/horoscope', 'NativeHoroscopeActivity'],
    ['smvcalendarproduction', 'in/smvastroservices/calendar', 'NativeCalendarActivity']
  ]) {
    assert.doesNotMatch(read(module + '/src/main/java/' + pkg + '/' + cls + '.java'), /nativeengine\.NativeUi/);
  }
});

test('CUSTOMER and ASTROLOGER premium adaptive icons use distinct jade-profile and indigo-astral vector systems', () => {
  const customerBase = 'smvcustomerproduction/src/main/res/drawable/smv_customer_launcher_';
  const astrologerBase = 'smvastrologerproduction/src/main/res/drawable/smv_astrologer_launcher_';
  const customerBackground = read(customerBase + 'background.xml');
  const customerForeground = read(customerBase + 'foreground.xml');
  const customerMonochrome = read(customerBase + 'monochrome.xml');
  const astrologerBackground = read(astrologerBase + 'background.xml');
  const astrologerForeground = read(astrologerBase + 'foreground.xml');
  const astrologerMonochrome = read(astrologerBase + 'monochrome.xml');

  assert.match(customerBackground, /#103B37/);
  assert.match(customerForeground, /#78D6B8/);
  assert.match(customerForeground, /#E7F4E8/);
  assert.match(customerForeground, /#FF9E91/);
  assert.match(customerForeground, /M22,81 L22,54 C22,36[.]3/);
  assert.match(customerMonochrome, /android:strokeColor="#000000"/);

  assert.match(astrologerBackground, /#171A35/);
  assert.match(astrologerForeground, /#8791D2/);
  assert.match(astrologerForeground, /#A4B5FF/);
  assert.match(astrologerForeground, /#51D9CF/);
  assert.match(astrologerForeground, /M54,35 L60,48 L73,54/);
  assert.match(astrologerMonochrome, /android:strokeColor="#000000"/);
  const customerLegacy = read('smvcustomerproduction/src/main/res/mipmap/smv_customer_launcher.xml');
  const astrologerLegacy = read('smvastrologerproduction/src/main/res/mipmap/smv_astrologer_launcher.xml');
  assert.match(customerLegacy, /#103B37/);
  assert.match(customerLegacy, /#FF9E91/);
  assert.match(astrologerLegacy, /#171A35/);
  assert.match(astrologerLegacy, /#51D9CF/);

  assert.doesNotMatch(customerBackground + customerForeground + astrologerBackground + astrologerForeground,
    /#D8B979|#E8CC91|#FFE8AE|#F2C45A/,
    'New vector artwork must not reuse the rejected gold/bronze icon palette.');
  assert.doesNotMatch(customerForeground + astrologerForeground,
    /<bitmap|png|webp|android:src=/i,
    'Adaptive icon art stays in native VectorDrawable paths.');
});
