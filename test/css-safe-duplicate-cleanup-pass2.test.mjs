import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const css = await readFile(new URL('../public/smvastro.css', import.meta.url), 'utf8');
const horoscopeCss = await readFile(new URL('../public/horoscope/horoscope.css', import.meta.url), 'utf8');
const dailyCalendarCss = await readFile(new URL('../public/horoscope/daily-calendar.css', import.meta.url), 'utf8');
const chartStyleCss = await readFile(new URL('../public/horoscope/chart-style.css', import.meta.url), 'utf8');

function leafRules(source) {
  const stack = [];
  const rules = [];
  let rootSegmentStart = 0;
  let i = 0;
  let quote = '';
  let comment = false;
  let escaped = false;
  const stripComments = value => value.replace(/\/\*[\s\S]*?\*\//g, '');

  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];

    if (comment) {
      if (ch === '*' && next === '/') { comment = false; i += 2; continue; }
      i += 1; continue;
    }
    if (quote) {
      if (escaped) { escaped = false; i += 1; continue; }
      if (ch === '\\') { escaped = true; i += 1; continue; }
      if (ch === quote) quote = '';
      i += 1; continue;
    }
    if (ch === '/' && next === '*') { comment = true; i += 2; continue; }
    if (ch === '"' || ch === "'") { quote = ch; i += 1; continue; }

    if (ch === '{') {
      const parent = stack[stack.length - 1];
      if (parent) parent.hasChild = true;
      const segmentStart = parent ? parent.segmentStart : rootSegmentStart;
      const selector = stripComments(source.slice(segmentStart, i)).trim();
      stack.push({
        selector, open: i, bodyStart: i + 1, segmentStart: i + 1,
        hasChild: false, context: stack.map(frame => frame.selector)
      });
      i += 1; continue;
    }

    if (ch === '}') {
      const frame = stack.pop();
      if (frame) {
        const body = source.slice(frame.bodyStart, i);
        const allowedContext = frame.context.every(s => /^@(media|supports|container|layer)\b/i.test(s));
        if (!frame.hasChild && frame.selector && !frame.selector.startsWith('@') && allowedContext) {
          rules.push({ selector: frame.selector, body, context: frame.context.join('\n') });
        }
        if (stack.length) stack[stack.length - 1].segmentStart = i + 1;
        else rootSegmentStart = i + 1;
      } else {
        rootSegmentStart = i + 1;
      }
      i += 1; continue;
    }
    i += 1;
  }
  return rules;
}

test('CSS contains no repeated identical leaf rules within the same safe cascade scope', () => {
  const counts = new Map();
  for (const rule of leafRules(css)) {
    const key = JSON.stringify([rule.context, rule.selector, rule.body]);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const duplicated = [...counts.entries()].filter(([, count]) => count > 1);
  assert.deepEqual(duplicated.map(([key, count]) => ({ key, count })), []);
});

test('verified shared theme, mobile layout and Admin text rules remain present', () => {
  assert.match(css, /html body\.smv-v12-theme #smv-content-hub/);
  assert.match(css, /@media\s*\(max-width:\s*760px\)/);
  assert.match(css, /#admin :is\(#adminPendingQuestions, #adminAnswers, #adminRefunds, #adminQuestions\) \.small/);
  assert.match(css, /color:#6b4b1e!important;text-shadow:none!important/);
});

test('Astro, Horoscope and Calendar stylesheets contain no identical repeated leaf rules', () => {
  for (const [name, source] of [
    ['SMV ASTRO',css],
    ['SMV HOROSCOPE',horoscopeCss],
    ['SMV CALENDAR',dailyCalendarCss]
  ]) {
    const counts = new Map();
    for (const rule of leafRules(source)) {
      const key = JSON.stringify([rule.context,rule.selector,rule.body]);
      counts.set(key,(counts.get(key)||0)+1);
    }
    const repeated=[...counts.entries()].filter(([,count])=>count>1);
    assert.deepEqual(repeated.map(([key,count])=>({key,count})),[],name+' must not keep identical leaf rules in the same cascade scope');
  }
});

test('only proven duplicate declarations are removed; intentional responsive overrides stay untouched', () => {
  for (const duplicate of [
    'color:#fff0fc!important;color:#fff0fc!important;',
    'box-shadow:none;box-shadow:none;',
    'color:#30251b;color:#30251b;',
    'box-shadow:rgba(70, 20, 20, 0.08) 0px 8px 24px;box-shadow:none!important;'
  ]) assert.equal(css.includes(duplicate),false,'duplicate declaration remains: '+duplicate);
  const calendarRule='#smvDailyCalendar .transit-position-table{min-width:0!important;width:100%!important;table-layout:fixed!important}';
  assert.equal(dailyCalendarCss.split(calendarRule).length-1,1,'Calendar transit table sizing has one canonical copy');
  assert.equal(chartStyleCss.includes('.smv-chart-style-choice'),false,
    'the chart-style selector controls now live in the small critical shell style, not the result-only chart stylesheet');
  assert.ok(horoscopeCss.includes('@media'),'Responsive Horoscope overrides remain in place');
  assert.ok(dailyCalendarCss.includes('@media'),'Responsive Calendar overrides remain in place');
});


test('legacy first-pass Astro selectors and exact canonical declarations remain protected', () => {
  const exactBlocks = [
    '.smv-master-top:where(:not(.smv-css-island,.smv-css-island *)){background:#fff8e7!important}',
    '#askNowSection.smv-new-asknow{background:#fff8e7!important;border:0!important;border-radius:0!important;box-shadow:none!important;}',
    '#dashboardContent #astroAnsweredBox .answer-meta-value:where(:not(.smv-css-island,.smv-css-island *)){color:#6b4b1e!important;-webkit-text-fill-color:#6b4b1e!important;}',
    '#dashboardContent #astroQuestionQueue .answer-meta-value:where(:not(.smv-css-island,.smv-css-island *)){color:#6b4b1e!important;-webkit-text-fill-color:#6b4b1e!important;}',
    '#dashboardContent .withdrawal-history-section .withdrawal-meta-value:where(:not(.smv-css-island,.smv-css-island *)){color:#b91c1c!important}'
  ];
  for (const block of exactBlocks) {
    assert.equal(css.split(block).length - 1, 1,
      'expected one canonical copy of ' + block.slice(0, 100));
  }
  for (const marker of [
    '#dashboardContent #astroAnsweredBox .answer-meta-value',
    '#dashboardContent #astroQuestionQueue .answer-meta-value',
    '#dashboardContent .withdrawal-history-section .withdrawal-meta-value',
    '#askNowSection.smv-new-asknow',
    '.smv-master-top:where'
  ]) {
    assert.ok(css.includes(marker), 'missing existing CSS selector: ' + marker);
  }
});
