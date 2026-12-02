/**
 * Convert the engine's final per-window decisions into a compact user-facing
 * summary. Partial source checks must never be promoted to auspicious or
 * inauspicious; only a completed engine decision is classified.
 */
export function summarizeMuhurthamWindows(result = {}) {
  const windows = Array.isArray(result.timeWindows) ? result.timeWindows : [];
  const evaluations = Array.isArray(result.timeWindowEvaluations)
    ? result.timeWindowEvaluations : [];
  const summary = { auspicious: [], inauspicious: [], unclassified: [] };

  for (let index = 0; index < windows.length; index++) {
    const window = windows[index] || {};
    const evaluation = evaluations[index] || {};
    const item = { start: window.start ?? null, end: window.end ?? null };
    if (evaluation.eligible === true && evaluation.status === 'eligible') {
      summary.auspicious.push(item);
    } else if (evaluation.eligible === false && evaluation.status === 'rules-not-satisfied') {
      summary.inauspicious.push(item);
    } else {
      summary.unclassified.push(item);
    }
  }
  return summary;
}
