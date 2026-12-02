/**
 * SMV ASTRO — independent Rule-Based Muhurtham Engine (600–2999).
 *
 * This module deliberately separates:
 *   1) the immutable, externally published annual lists;
 *   2) source-verified ceremony rules;
 *   3) astronomical Panchanga/time-window inputs.
 *
 * No astrological rule is inferred here. The initial registry records ceremony
 * scopes whose primary-text rule extraction/concordance must be completed
 * before they can produce an eligible result.
 */
import { getMuhurthamSourceRuleSets } from './source-rule-sets.mjs';
import { ONLINE_CEREMONY_EVENT_TYPES } from './online-ceremony-event-catalog.mjs';

export const MUHURTHAM_ENGINE_ID = 'SMV_MUHURTHAM_RULE_ENGINE';
export const MUHURTHAM_ENGINE_VERSION = '0.2.0-source-rule-evaluation';
export const SUPPORTED_YEAR_MIN = 600;
export const SUPPORTED_YEAR_MAX = 2999;

export const CEREMONY_TYPES = Object.freeze([
  { id: 'vivaha', ta: 'திருமணம்', en: 'Marriage', groupTa: 'முக்கிய நிகழ்ச்சிகள்', groupEn: 'Core ceremonies' },
  { id: 'upanayana', ta: 'உபநயனம்', en: 'Upanayana', groupTa: 'முக்கிய நிகழ்ச்சிகள்', groupEn: 'Core ceremonies' },
  { id: 'namakarana', ta: 'நாமகரணம்', en: 'Naming ceremony', groupTa: 'முக்கிய நிகழ்ச்சிகள்', groupEn: 'Core ceremonies' },
  { id: 'annaprasana', ta: 'அன்னப்பிராசனம்', en: 'First feeding', groupTa: 'முக்கிய நிகழ்ச்சிகள்', groupEn: 'Core ceremonies' },
  { id: 'chudakarana', ta: 'சூடாகரணம்', en: 'Chudakarana', groupTa: 'முக்கிய நிகழ்ச்சிகள்', groupEn: 'Core ceremonies' },
  { id: 'vidyarambha', ta: 'வித்யாரம்பம்', en: 'Beginning of learning', groupTa: 'முக்கிய நிகழ்ச்சிகள்', groupEn: 'Core ceremonies' },
  { id: 'grihapravesha', ta: 'கிரகப்பிரவேசம்', en: 'House entry', groupTa: 'முக்கிய நிகழ்ச்சிகள்', groupEn: 'Core ceremonies' },
  { id: 'vastu', ta: 'வாஸ்து / பூமி பூஜை', en: 'Vastu / ground ceremony', groupTa: 'முக்கிய நிகழ்ச்சிகள்', groupEn: 'Core ceremonies' },
  { id: 'pratishtha', ta: 'பிரதிஷ்டை', en: 'Deity installation', groupTa: 'முக்கிய நிகழ்ச்சிகள்', groupEn: 'Core ceremonies' },
  { id: 'business-opening', ta: 'தொழில் தொடக்கம்', en: 'Business opening', groupTa: 'முக்கிய நிகழ்ச்சிகள்', groupEn: 'Core ceremonies' },
  { id: 'vehicle-purchase', ta: 'வாகனம் வாங்குதல்', en: 'Vehicle purchase', groupTa: 'முக்கிய நிகழ்ச்சிகள்', groupEn: 'Core ceremonies' },
  { id: 'other-auspicious', ta: 'மற்ற சுபநிகழ்ச்சி', en: 'Other auspicious ceremony', groupTa: 'முக்கிய நிகழ்ச்சிகள்', groupEn: 'Core ceremonies' },
  ...ONLINE_CEREMONY_EVENT_TYPES.map(item => Object.freeze({
    id: item.id, ta: item.ta, en: item.en, groupTa: item.groupTa, groupEn: item.groupEn,
    ...(item.safetyTa ? { safetyTa: item.safetyTa } : {}),
    ...(item.safetyEn ? { safetyEn: item.safetyEn } : {})
  }))
]);

export const INITIAL_RULE_CATALOG = Object.freeze(
  Object.fromEntries(CEREMONY_TYPES.map(({ id }) => [id, Object.freeze({
    ceremonyType: id,
    status: 'source-verification-pending',
    rules: Object.freeze([]),
    sources: Object.freeze([])
  })]))
);

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function parseDate(value) {
  const m = ISO_DATE.exec(String(value ?? ''));
  if (!m) return null;
  const year = Number(m[1]), month = Number(m[2]), day = Number(m[3]);
  if (year < SUPPORTED_YEAR_MIN || year > SUPPORTED_YEAR_MAX) return null;
  const d = new Date(0);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCFullYear(year, month - 1, day);
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return { year, month, day, timestamp: d.getTime() };
}

function readPath(object, path) {
  return String(path).split('.').reduce((value, key) =>
    value != null && own(Object(value), key) ? value[key] : undefined, object);
}

function compare(actual, operator, expected) {
  if (actual === undefined || actual === null) return null;
  switch (operator) {
    case 'eq': return actual === expected;
    case 'neq': return actual !== expected;
    case 'in': return Array.isArray(expected) && expected.includes(actual);
    case 'notIn': return Array.isArray(expected) && !expected.includes(actual);
    case 'lt': return Number(actual) < Number(expected);
    case 'lte': return Number(actual) <= Number(expected);
    case 'gt': return Number(actual) > Number(expected);
    case 'gte': return Number(actual) >= Number(expected);
    case 'truthy': return Boolean(actual);
    case 'falsy': return !actual;
    default: throw new TypeError('Unsupported Muhurtham rule operator: ' + operator);
  }
}

function validateRule(rule) {
  if (!rule || typeof rule !== 'object' || !rule.id || !rule.path ||
      !rule.operator || !own(rule, 'value') || !rule.sourceId) {
    throw new TypeError('Each rule requires id, path, operator, value and sourceId.');
  }
  if (!['eq','neq','in','notIn','lt','lte','gt','gte','truthy','falsy'].includes(rule.operator)) {
    throw new TypeError('Invalid rule operator: ' + rule.operator);
  }
  if (!rule.verseRef || !rule.sourceEdition || !rule.sourceStatus) {
    throw new TypeError('Each rule requires verseRef, sourceEdition and sourceStatus.');
  }
}

function visiblePanchangaState(window) {
  const p = window?.panchanga ?? {};
  return JSON.stringify([
    p.tithi?.number ?? null,
    p.tithi?.halfNumber ?? null,
    p.nakshatra?.number ?? null,
    p.nakshatra?.name ?? null,
    p.yoga?.number ?? null,
    p.karana?.number ?? null,
    p.lagna?.rasi ?? p.lagna?.rasiNumber ?? null
  ]);
}

function sourceOutcomeState(evaluation) {
  return JSON.stringify({
    status: evaluation?.status ?? null,
    eligible: evaluation?.eligible ?? null,
    reasons: (evaluation?.reasons ?? []).map(reason => ({
      ruleId: reason.ruleId,
      passed: reason.passed ?? null,
      skipped: Boolean(reason.skipped),
      pending: Boolean(reason.pending),
      sourceStatus: reason.sourceStatus ?? null,
      condition: reason.condition ?? null
    }))
  });
}

function windowOutcomeState(evaluation) {
  return JSON.stringify({
    status: evaluation?.status ?? null,
    eligible: evaluation?.eligible ?? null,
    reasons: (evaluation?.reasons ?? []).map(reason => ({
      ruleId: reason.ruleId,
      passed: reason.passed ?? null,
      sourceStatus: reason.sourceStatus ?? null
    })),
    sources: (evaluation?.sourceRuleEvaluations ?? []).map(source => ({
      sourceId: source.sourceId,
      sourceState: sourceOutcomeState(source)
    }))
  });
}

/**
 * Combine adjacent internal slices only when the displayed Panchanga state
 * and every per-source rule outcome are identical. This reduces duplicate
 * second-level rows without hiding a real rule result transition.
 */
function coalesceEquivalentMuhurthamWindows(windows, evaluations) {
  const mergedWindows = [];
  const mergedEvaluations = [];
  for (let index = 0; index < windows.length; index++) {
    const window = windows[index];
    const evaluation = evaluations[index] ?? {};
    const previousWindow = mergedWindows.at(-1);
    const previousEvaluation = mergedEvaluations.at(-1);
    const canMerge = previousWindow &&
      previousWindow.end === window.start &&
      visiblePanchangaState(previousWindow) === visiblePanchangaState(window) &&
      windowOutcomeState(previousEvaluation) === windowOutcomeState(evaluation);

    if (!canMerge) {
      mergedWindows.push({ ...window });
      mergedEvaluations.push({ ...evaluation });
      continue;
    }

    previousWindow.end = window.end;
    previousWindow.mergedWindowCount = (previousWindow.mergedWindowCount ?? 1) + 1;
    previousEvaluation.end = evaluation.end ?? window.end;
    previousEvaluation.mergedWindowCount = previousWindow.mergedWindowCount;
  }
  return { timeWindows: mergedWindows, timeWindowEvaluations: mergedEvaluations };
}

/**
 * Evaluate one ceremony/date using already-calculated astronomical inputs.
 * Unknown data or unresolved textual authority never silently passes a rule.
 */
export function evaluateMuhurthamCandidate({
  date, ceremonyType, panchanga, timeWindows = [], ruleCatalog = INITIAL_RULE_CATALOG
} = {}) {
  const parsed = parseDate(date);
  if (!parsed) return {
    available: false, eligible: null, status: 'invalid-or-out-of-range-date',
    engine: MUHURTHAM_ENGINE_ID, ceremonyType: ceremonyType ?? null, date: date ?? null
  };
  const catalog = ruleCatalog?.[ceremonyType];
  if (!catalog) return {
    available: false, eligible: null, status: 'unknown-ceremony-type',
    engine: MUHURTHAM_ENGINE_ID, ceremonyType, date
  };
  if (!panchanga || typeof panchanga !== 'object') return {
    available: false, eligible: null, status: 'panchanga-input-required',
    engine: MUHURTHAM_ENGINE_ID, ceremonyType, date
  };
  const windows = Array.isArray(timeWindows) ? timeWindows : [];
  const sourceRuleSets = getMuhurthamSourceRuleSets(ceremonyType);
  const evaluateSourceRules = (window, index) => {
    const inputs = {
      ...(panchanga && typeof panchanga === 'object' ? panchanga : {}),
      ...(window?.panchanga && typeof window.panchanga === 'object' ? window.panchanga : {})
    };
    return sourceRuleSets.map(sourceSet => {
      if (!Array.isArray(sourceSet.rules) || sourceSet.rules.length === 0) {
        return {
          sourceId: sourceSet.sourceId, work: sourceSet.work, edition: sourceSet.edition,
          ...(sourceSet.sourceUrl ? { sourceUrl: sourceSet.sourceUrl } : {}),
          status: 'source-rule-text-unavailable', eligible: null, complete: false,
          coverage: sourceSet.coverage, reasons: []
        };
      }
      const reasons = sourceSet.rules.map(rule => {
        const actual = readPath(inputs, rule.path);
        const isPendingRule = rule.executionStatus === 'pending';
        const whenConditions = rule.when
          ? (Array.isArray(rule.when) ? rule.when : [rule.when]) : [];
        const conditionResults = whenConditions.map(conditionRule => {
          const conditionActual = readPath(inputs, conditionRule.path);
          if (conditionActual == null && conditionRule.whenMissing === 'skip') return false;
          return compare(conditionActual, conditionRule.operator, conditionRule.value);
        });
        const condition = !whenConditions.length ? true
          : conditionResults.includes(false) ? false
            : conditionResults.includes(null) ? null : true;
        const expected = rule.operator === 'neqPath' ? readPath(inputs, rule.value) : rule.value;
        const passed = isPendingRule ? null
          : condition === false ? true
            : condition === null || actual == null || expected == null ? null
              : rule.operator === 'neqPath' ? actual !== expected
                : compare(actual, rule.operator, rule.value);
        return {
          ruleId: rule.id, passed, skipped: !isPendingRule && condition === false,
          pending: isPendingRule,
          actual: actual ?? null, expected: expected ?? null,
          condition: !rule.when ? null : Array.isArray(rule.when)
            ? rule.when.map(conditionRule => ({
                ...conditionRule, actual: readPath(inputs, conditionRule.path) ?? null
              }))
            : { ...rule.when, actual: readPath(inputs, rule.when.path) ?? null },
          sourceId: rule.sourceId, verseRef: rule.verseRef,
          sourceEdition: rule.sourceEdition, sourceStatus: rule.sourceStatus,
          explanationTa: rule.explanationTa ?? null
        };
      });
      const pendingRules = reasons.filter(reason => reason.pending);
      const evaluatedReasons = reasons.filter(reason => !reason.pending);
      const missing = evaluatedReasons.filter(reason => reason.passed === null);
      const failed = evaluatedReasons.filter(reason => reason.passed === false);
      return {
        sourceId: sourceSet.sourceId, work: sourceSet.work, edition: sourceSet.edition,
        ...(sourceSet.sourceUrl ? { sourceUrl: sourceSet.sourceUrl } : {}),
        status: missing.length ? 'source-rule-input-required'
          : failed.length ? 'partial-rule-subset-not-satisfied' : 'partial-rule-subset-satisfied',
        eligible: null, complete: false, coverage: sourceSet.coverage,
        missingRuleIds: missing.map(reason => reason.ruleId),
        failedRuleIds: failed.map(reason => reason.ruleId),
        pendingRuleIds: pendingRules.map(reason => reason.ruleId), reasons
      };
    });
  };
  const evaluateWindow = (window, index) => {
    const windowPanchanga = window?.panchanga;
    const sourceRuleEvaluations = evaluateSourceRules(window, index);
    if (catalog.status !== 'verified' || !Array.isArray(catalog.rules) ||
        catalog.rules.length === 0 || !windowPanchanga || typeof windowPanchanga !== 'object') {
      return {
        windowIndex: index, start: window?.start ?? null, end: window?.end ?? null,
        eligible: null, status: catalog.status !== 'verified' || !catalog.rules?.length
          ? 'source-verification-pending' : 'window-panchanga-required',
        sourceStatus: catalog.status, reasons: [], sourceRuleEvaluations
      };
    }
    const reasons = catalog.rules.map(rule => {
      validateRule(rule);
      const actual = readPath(windowPanchanga, rule.path);
      const passed = compare(actual, rule.operator, rule.value);
      return {
        ruleId: rule.id, passed, actual: actual ?? null, expected: rule.value,
        sourceId: rule.sourceId, verseRef: rule.verseRef,
        sourceStatus: rule.sourceStatus, explanationTa: rule.explanationTa ?? null
      };
    });
    const unresolved = reasons.some(reason =>
      reason.passed === null || reason.sourceStatus !== 'verified');
    const eligible = !unresolved && reasons.every(reason => reason.passed === true);
    return {
      windowIndex: index, start: window?.start ?? null, end: window?.end ?? null,
      eligible: unresolved ? null : eligible,
      status: unresolved ? 'input-or-source-verification-pending'
        : eligible ? 'eligible' : 'rules-not-satisfied',
      sourceStatus: catalog.status, reasons, sourceRuleEvaluations
    };
  };
  const rawTimeWindowEvaluations = windows.map(evaluateWindow);
  const compacted = coalesceEquivalentMuhurthamWindows(windows, rawTimeWindowEvaluations);
  const compactedWindows = compacted.timeWindows;
  const compactedEvaluations = compacted.timeWindowEvaluations;

  if (catalog.status !== 'verified' || !Array.isArray(catalog.rules) || catalog.rules.length === 0) {
    return {
      available: true, eligible: null, status: 'source-verification-pending',
      engine: MUHURTHAM_ENGINE_ID, engineVersion: MUHURTHAM_ENGINE_VERSION,
      ceremonyType, date, year: parsed.year, reasons: [],
      sourceStatus: catalog.status, pendingRuleCount: catalog.rules?.length ?? 0,
      sourceRuleCoverage: sourceRuleSets.map(sourceSet => ({
        sourceId: sourceSet.sourceId, work: sourceSet.work, edition: sourceSet.edition,
        ...(sourceSet.sourceUrl ? { sourceUrl: sourceSet.sourceUrl } : {}),
        status: sourceSet.status, coverage: sourceSet.coverage
      })),
      timeWindows: compactedWindows, timeWindowEvaluations: compactedEvaluations
    };
  }

  const results = catalog.rules.map(rule => {
    validateRule(rule);
    const actual = readPath(panchanga, rule.path);
    const passed = compare(actual, rule.operator, rule.value);
    return {
      ruleId: rule.id, passed, actual: actual ?? null,
      expected: rule.value, sourceId: rule.sourceId,
      verseRef: rule.verseRef, sourceStatus: rule.sourceStatus,
      explanationTa: rule.explanationTa ?? null
    };
  });
  const unresolved = results.some(r => r.passed === null || r.sourceStatus !== 'verified');
  const eligible = !unresolved && results.every(r => r.passed === true);
  return {
    available: true, eligible: unresolved ? null : eligible,
    status: unresolved ? 'input-or-source-verification-pending' : eligible ? 'eligible' : 'rules-not-satisfied',
    engine: MUHURTHAM_ENGINE_ID, engineVersion: MUHURTHAM_ENGINE_VERSION,
    ceremonyType, date, year: parsed.year, reasons: results,
    sourceRuleCoverage: sourceRuleSets.map(sourceSet => ({
      sourceId: sourceSet.sourceId, work: sourceSet.work, edition: sourceSet.edition,
      status: sourceSet.status, coverage: sourceSet.coverage
    })),
    timeWindows: compactedWindows, timeWindowEvaluations: compactedEvaluations
  };
}

/**
 * Deterministic batch evaluation. Candidate inputs are expected to be produced
 * by the existing Swiss Ephemeris/Panchanga pipeline; this module does not
 * introduce another ephemeris or modify that pipeline.
 */
export function evaluateMuhurthamRange({
  startDate, endDate, ceremonyType, getCandidate, ruleCatalog = INITIAL_RULE_CATALOG
} = {}) {
  const start = parseDate(startDate), end = parseDate(endDate);
  if (!start || !end || start.timestamp > end.timestamp) {
    throw new RangeError('Valid startDate/endDate within 600–2999 are required.');
  }
  if (typeof getCandidate !== 'function') {
    throw new TypeError('getCandidate(date) callback is required.');
  }
  const output = [];
  for (let ts = start.timestamp; ts <= end.timestamp; ts += 86400000) {
    const d = new Date(ts);
    const date = [d.getUTCFullYear(), String(d.getUTCMonth()+1).padStart(2,'0'),
      String(d.getUTCDate()).padStart(2,'0')].join('-');
    const candidate = getCandidate(date) ?? {};
    output.push(evaluateMuhurthamCandidate({
      date, ceremonyType, panchanga: candidate.panchanga,
      timeWindows: candidate.timeWindows, ruleCatalog
    }));
  }
  return output;
}
