import assert from 'node:assert/strict';
import {
  selectDe441FrameModel,
  fetchDe441BarycentricStates
} from '../public/horoscope/de441-bphs/de441-horizons-provider.browser.mjs';
import {
  transformIcrfVectorToOwenMeanEclipticOfDate,
  owenMeanObliquityRadians
} from '../public/horoscope/de441-bphs/owen-long-term-precession.browser.mjs';

const jdForYear=year=>Date.UTC(year,0,1)/86400000+2440587.5;
const frameCases=[
  [600,'OWEN_1990'],[1798,'OWEN_1990'],[1799,'IAU_1976'],
  [2202,'IAU_1976'],[2203,'OWEN_1990'],[2999,'OWEN_1990']
];
for(const [year,expected] of frameCases){
  assert.equal(selectDe441FrameModel(jdForYear(year)),expected,
    'DE441 frame selector for civil year '+year);
}
for(const year of [600,1798,2203,2999]){
  const jd=jdForYear(year);
  const v=[0.31,-0.72,1.14];
  const out=transformIcrfVectorToOwenMeanEclipticOfDate(v,jd);
  const norm=x=>Math.hypot(...x);
  assert.ok(out.every(Number.isFinite),'finite Owen vector for '+year);
  assert.ok(Math.abs(norm(out)-norm(v))<1e-12,'Owen rotation preserves vector norm for '+year);
  const eps=owenMeanObliquityRadians(jd);
  assert.ok(Number.isFinite(eps)&&eps>0&&eps<Math.PI/2,'finite Owen mean obliquity for '+year);
}
assert.throws(()=>selectDe441FrameModel(jdForYear(599)),/600–2999/);
assert.throws(()=>selectDe441FrameModel(jdForYear(3000)),/600–2999/);
console.log('Owen/IAU frame-selection and rotation-invariant checks passed (not executed in this change).');
