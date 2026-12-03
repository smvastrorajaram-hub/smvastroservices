import test from 'node:test';
import assert from 'node:assert/strict';

import {
  agniVasaState,
  taraBalaFromNakshatras,
  yoginiDirectionForTithi,
  yoginiTravelBlocked,
  shoolaDirectionForWeekday,
  shoolaTravelBlocked,
  evaluateDay
} from '../public/horoscope/calendar-muhurta-engine.mjs';
import {
  EVENT_PROFILE_SPECS,
  eligibleMuhurthamEvents
} from '../public/horoscope/calendar-muhurtham-event-catalog.mjs';
import { SARVA_MUHURTA_BY_ID } from '../public/horoscope/calendar-karyangal-data.mjs';

const MINUTE = 60000;
function ctx({ tithi = 1, weekday = 0, venusRetrograde = false } = {}) {
  return {
    weekday, sunriseTs: 0, sunsetTs: 60 * MINUTE, nextSunriseTs: 60 * MINUTE,
    noonTs: 30 * MINUTE, maskStartTs: 0, maskEndDayTs: 60 * MINUTE,
    maskEndNightTs: 60 * MINUTE, mruta: [], ardraDays: null,
    twoTithiTwoNak: false, bad: [], soolam: '',
    cells: [{
      startTs: 0, endTs: 60 * MINUTE, tithi, nak: 2, yoga: 1, karana: 1,
      lagna: 0, signs: [0,1,2,3,4,5,6,7,8],
      asta: {mars:false,mercury:false,jupiter:false,venus:false,saturn:false},
      pushkaraNavamsa: false, venusRetrograde
    }]
  };
}
function simpleRule(id, props = {}) {
  return {
    id, nakMap: new Map([[2,'U']]), tithiMap: new Map([[1,'U']]),
    lagnaMode: 'list', lagnaMap: new Map([[0,'U']]),
    mrutaExempt: true, ...props
  };
}

test('Griha Pravesam excludes Venus retrograde intervals at the individual time-cell level', () => {
  const rule = SARVA_MUHURTA_BY_ID.grihaPravesam;
  assert.equal(rule.venusVakra, true);
  const direct = evaluateDay(ctx({venusRetrograde:false}), null, [simpleRule('grihaPravesam',{venusVakra:true})])[0];
  const retrograde = evaluateDay(ctx({venusRetrograde:true}), null, [simpleRule('grihaPravesam',{venusVakra:true})])[0];
  assert.equal(direct.windows.length, 1);
  assert.equal(retrograde.windows.length, 0);
  assert.ok(retrograde.reasons.some(x => x.code === 'venusRetrograde'));
});

test('Missing Venus motion data never silently classifies Griha Pravesam as auspicious', () => {
  const context = ctx();
  delete context.cells[0].venusRetrograde;
  const result = evaluateDay(context, null, [simpleRule('grihaPravesam',{venusVakra:true})])[0];
  assert.equal(result.windows.length, 0);
  assert.ok(result.reasons.some(x => x.code === 'planetStateUnavailable'));
});

test('Agni-vasa separately identifies Bhumi, Akasha and Patala from tithi and weekday', () => {
  assert.equal(agniVasaState(1,0),'earth');
  assert.equal(agniVasaState(1,1),'earth');
  assert.equal(agniVasaState(1,2),'akasha');
  assert.equal(agniVasaState(1,3),'patala');
  assert.equal(agniVasaState(1,4),'earth');
  assert.equal(agniVasaState(16,3),agniVasaState(1,3));
  assert.equal(agniVasaState(31,3),null);
});

test('Tara Bala is counted from the Yajamana birth Nakshatra to each candidate Nakshatra', () => {
  assert.deepEqual(taraBalaFromNakshatras(1,2),{count:2,tara:2,round:1,favourable:true});
  assert.equal(taraBalaFromNakshatras(1,1).favourable,false);
  assert.equal(taraBalaFromNakshatras(1,3).favourable,false);
  assert.equal(taraBalaFromNakshatras(1,5).favourable,false);
  assert.equal(taraBalaFromNakshatras(1,7).favourable,false);
  assert.equal(taraBalaFromNakshatras(1,9).favourable,true);
  assert.equal(taraBalaFromNakshatras(27,1).favourable,true);
  assert.equal(taraBalaFromNakshatras(0,1),null);
});

test('Yogini tithi mapping distinguishes cardinal directions from diagonal directions', () => {
  assert.equal(yoginiDirectionForTithi(1),'east');
  assert.equal(yoginiDirectionForTithi(2),'north');
  assert.equal(yoginiDirectionForTithi(5),'south');
  assert.equal(yoginiDirectionForTithi(6),'west');
  assert.equal(yoginiDirectionForTithi(3),'south-east');
  assert.equal(yoginiTravelBlocked(2,'north'),true);
  assert.equal(yoginiTravelBlocked(2,'west'),false);
  assert.equal(yoginiTravelBlocked(3,'north'),null);
});

test('Weekday Shoola is evaluated against the user-selected travel direction', () => {
  assert.equal(shoolaDirectionForWeekday(0),'west');
  assert.equal(shoolaDirectionForWeekday(1),'east');
  assert.equal(shoolaDirectionForWeekday(2),'north');
  assert.equal(shoolaDirectionForWeekday(4),'south');
  assert.equal(shoolaTravelBlocked(0,'west'),true);
  assert.equal(shoolaTravelBlocked(4,'south'),true);
  assert.equal(shoolaTravelBlocked(4,'west'),false);
});

test('all participant-specific activities ask for their matching personal inputs first', () => {
  const ids = [
    'kumbabhishekam','nishekam','pumsavanam','upanayanam','vidhai',
    'maadu','aabaranam','kathirarukka','prayanam','thozhil','grihaPravesam'
  ];
  for (const id of ids) {
    assert.ok(EVENT_PROFILE_SPECS[id], 'missing user input specification: ' + id);
    const item = eligibleMuhurthamEvents([], null).find(x => x.id === id);
    assert.equal(item?.needsProfile,true,'must not show an unprofiled window for ' + id);
  }
});

test('Griha Pravesam uses an explicit Venus retrograde rule, separate from Venus combustion', () => {
  const rule = SARVA_MUHURTA_BY_ID.grihaPravesam;
  assert.equal(rule.gsAsta,true);
  assert.equal(rule.venusVakra,true);
  assert.equal(SARVA_MUHURTA_BY_ID.grihaArambam.venusVakra,undefined);
});
