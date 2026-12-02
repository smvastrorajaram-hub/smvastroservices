import test from 'node:test';
import assert from 'node:assert/strict';
import { getMuhurthamSourceRuleSets } from '../public/horoscope/muhurtham/source-rule-sets.mjs';
import { getCeremonyInputProfile, validateCeremonyInputs } from '../public/horoscope/muhurtham/ceremony-input-schema.mjs';

test('Kālaprakāśikā Upakarma rules are separate from marriage month rules', () => {
  const sets = getMuhurthamSourceRuleSets('upakarma');
  const kp = sets.find(item => item.sourceId === 'kalaprakashika');
  assert.ok(kp, 'Upakarma must have its own Kālaprakāśikā source set');
  const ids = kp.rules.map(item => item.id);
  assert.ok(ids.includes('kp-upakarma-no-adhika-month'));
  assert.ok(ids.includes('kp-upakarma-yajur-ashadha-month'));
  assert.ok(ids.includes('kp-upakarma-rig-shravana-star'));
  assert.ok(ids.includes('kp-upakarma-samaveda-panchami'));
  assert.ok(ids.includes('kp-upakarma-malai-masam-pending'));
  assert.ok(!ids.includes('kp-vivaha-lunar-month-exclusions'));
});

test('Kālaprakāśikā Upanayana keeps its three solar-month branches distinct', () => {
  const sets = getMuhurthamSourceRuleSets('upanayana');
  const kp = sets.find(item => item.sourceId === 'kalaprakashika');
  assert.ok(kp);
  const branches = kp.rules.filter(item => item.id.startsWith('kp-upanayana-') &&
    item.executionStatus === 'executable');
  assert.deepEqual(branches.map(item => item.value), [[1, 2], [3, 4], [7, 8]]);
  const profile = getCeremonyInputProfile('upanayana');
  assert.ok(profile.required.some(item => item.path === 'tradition.upanayanaMonthBranch'));
});

test('Kālaprakāśikā Chudakarana uses its own Uttarayana solar-sign rule', () => {
  const sets = getMuhurthamSourceRuleSets('chudakarana');
  const kp = sets.find(item => item.sourceId === 'kalaprakashika');
  const rule = kp?.rules.find(item => item.id === 'kp-choula-uttarayana-solar-signs');
  assert.ok(rule);
  assert.equal(rule.path, 'sunRasiNumber');
  assert.deepEqual(rule.value, [10, 11, 12, 1, 2, 3]);
  assert.equal(rule.executionStatus, 'executable');
});

test('Kālaprakāśikā marriage month exclusion is active only for its four Amanta month numbers', () => {
  const sets = getMuhurthamSourceRuleSets('vivaha');
  const kp = sets.find(item => item.sourceId === 'kalaprakashika');
  const rule = kp?.rules.find(item => item.id === 'kp-vivaha-lunar-month-exclusions');
  assert.ok(rule);
  assert.equal(rule.executionStatus, 'executable');
  assert.deepEqual(rule.value, [4, 6, 9, 11]);
  assert.equal(rule.path, 'lunarMonthNumber');
});

test('Upakarma requires the Veda branch and Narmada region stated by its source', () => {
  const profile = getCeremonyInputProfile('upakarma');
  assert.ok(profile);
  assert.deepEqual(profile.required.map(item => item.path), [
    'tradition.upakarmaVeda', 'tradition.upakarmaRegion'
  ]);
  assert.equal(validateCeremonyInputs('upakarma', {}).valid, false);
  assert.equal(validateCeremonyInputs('upakarma', {
    tradition: { upakarmaVeda: 'sama', upakarmaRegion: 'south-of-narmada' }
  }).valid, true);
});
