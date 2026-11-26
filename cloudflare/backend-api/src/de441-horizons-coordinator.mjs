const API = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const BODIES = Object.freeze({
  Sun: '10',
  Earth: '399',
  Moon: '301',
  Mercury: '199',
  Venus: '299',
  Mars: '4',
  Jupiter: '5',
  Saturn: '6'
});
const MIN_REQUEST_GAP_MS = 1000;
const MAX_PENDING_REQUESTS = 16;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const finite = value => typeof value === 'number' && Number.isFinite(value);
const vector = value => Array.isArray(value) && value.length === 3 && value.every(finite);

function parseVectorResponse(payload, bodyName, expectedEpoch) {
  const result = payload?.result;
  if (typeof result !== 'string') throw new Error('Horizons response is missing result text');
  const header = result.match(/Target body name: ([^\n]+)/)?.[1] || '';
  if (!header.includes('{source: DE441}')) {
    throw new Error('Horizons did not confirm DE441 for ' + bodyName);
  }
  if (!result.includes('GEOMETRIC cartesian states') ||
      !result.includes('Reference frame : ICRF') ||
      !result.includes('Output units    : AU-D')) {
    throw new Error('Horizons returned an unexpected vector definition for ' + bodyName);
  }
  const block = result.match(/\$\$SOE([\s\S]*?)\$\$EOE/)?.[1];
  if (!block) throw new Error('Horizons returned no vector row for ' + bodyName);
  const line = block.split(/\r?\n/).map(value => value.trim()).find(Boolean);
  if (!line) throw new Error('Horizons returned an empty vector row for ' + bodyName);
  // With CSV labels disabled, the numeric columns begin with JD TDB and
  // continue with X/Y/Z and VX/VY/VZ. Any optional nonnumeric date column is
  // ignored; the JD remains the first parsed numeric value.
  const values = line.split(',').map(value => Number(value.trim())).filter(finite);
  if (values.length < 7 || Math.abs(values[0] - expectedEpoch) > 1e-8) {
    throw new Error('Horizons returned an invalid or mismatched epoch for ' + bodyName);
  }
  return Object.freeze({
    epochTdbJd: values[0],
    positionAu: Object.freeze(values.slice(1, 4)),
    velocityAuPerDay: Object.freeze(values.slice(4, 7))
  });
}

function buildHorizonsUrl(command, epochTdbJd) {
  const q = new URLSearchParams({
    format: 'json',
    COMMAND: "'" + command + "'",
    OBJ_DATA: "'NO'",
    MAKE_EPHEM: "'YES'",
    EPHEM_TYPE: "'VECTORS'",
    CENTER: "'500@0'",
    TLIST: "'" + epochTdbJd.toFixed(9) + "'",
    TLIST_TYPE: "'JD'",
    TIME_TYPE: "'TDB'",
    REF_SYSTEM: "'ICRF'",
    REF_PLANE: "'FRAME'",
    OUT_UNITS: "'AU-D'",
    VEC_TABLE: "'2'",
    VEC_CORR: "'NONE'",
    CSV_FORMAT: "'YES'",
    VEC_LABELS: "'NO'"
  });
  return API + '?' + q.toString();
}

/**
 * One global Durable Object serializes upstream Horizons requests. The browser
 * makes one request to the SMV Worker; this coordinator then fetches each of
 * the eight DE441 target vectors sequentially, never with Promise.all.
 */
export class De441HorizonsCoordinator {
  constructor(_state, env) {
    this.env = env || {};
    this.queue = Promise.resolve();
    this.pendingRequests = 0;
    this.lastRequestAt = 0;
    this.cache = new Map();
    const configuredGap = Number(this.env.DE441_MIN_REQUEST_GAP_MS);
    this.requestGapMs = Number.isInteger(configuredGap) && configuredGap >= 1000 &&
      configuredGap <= 5000 ? configuredGap : MIN_REQUEST_GAP_MS;
  }

  fetch(request) {
    if (request.method !== 'POST') {
      return Promise.resolve(Response.json({ ok: false, code: 'METHOD_NOT_ALLOWED' }, { status: 405 }));
    }
    if (new URL(request.url).pathname !== '/natal-states') {
      return Promise.resolve(Response.json({ ok: false, code: 'NOT_FOUND' }, { status: 404 }));
    }
    if (this.pendingRequests >= MAX_PENDING_REQUESTS) {
      return Promise.resolve(Response.json({ ok: false, code: 'DE441_QUEUE_BUSY' }, {
        status: 503, headers: { 'Cache-Control': 'no-store' }
      }));
    }

    this.pendingRequests += 1;
    const job = this.queue.then(() => this.handle(request));
    this.queue = job.then(() => undefined, () => undefined);
    return job.finally(() => { this.pendingRequests -= 1; });
  }

  async requestHorizons(bodyName, targetId, epochTdbJd) {
    const waitMs = Math.max(0, this.requestGapMs - (Date.now() - this.lastRequestAt));
    if (waitMs) await new Promise(resolve => setTimeout(resolve, waitMs));
    this.lastRequestAt = Date.now();

    const response = await fetch(buildHorizonsUrl(targetId, epochTdbJd), {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'SMV-ASTRO-Shadbala/1.0 (+https://smvastroservices.in)'
      }
    });
    if (!response.ok) throw new Error('JPL Horizons HTTP ' + response.status + ' for ' + bodyName);
    const payload = await response.json();
    if (payload?.error) throw new Error('JPL Horizons rejected the ' + bodyName + ' request');
    return parseVectorResponse(payload, bodyName, epochTdbJd);
  }

  async handle(request) {
    let body;
    try {
      body = await request.json();
    } catch {
      return Response.json({ ok: false, code: 'INVALID_JSON' }, { status: 400 });
    }
    const epochTdbJd = Number(body?.epochTdbJd);
    const civilYear = Number(body?.civilYear);
    if (!finite(epochTdbJd) || !Number.isInteger(civilYear)) {
      return Response.json({ ok: false, code: 'INVALID_EPOCH' }, { status: 400 });
    }
    if (civilYear < 600 || civilYear > 2999) {
      return Response.json({ ok: false, code: 'EPOCH_OUT_OF_RANGE' }, { status: 400 });
    }

    const cacheKey = civilYear + ':' + epochTdbJd.toFixed(9);
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
      return Response.json(cached.value, {
        headers: { 'Cache-Control': 'private, max-age=1800' }
      });
    }
    if (cached) this.cache.delete(cacheKey);

    try {
      const states = {};
      // Deliberately sequential: do not send concurrent requests to Horizons.
      for (const [name, targetId] of Object.entries(BODIES)) {
        states[name] = await this.requestHorizons(name, targetId, epochTdbJd);
      }
      const value = Object.freeze({
        ok: true,
        ephemeris: 'JPL DE441',
        epochTdbJd,
        civilYear,
        origin: 'Solar System Barycenter',
        inputFrame: 'ICRF',
        vectorType: 'geometric cartesian state vectors',
        corrections: 'NONE',
        units: 'AU and AU/day',
        states: Object.freeze(states),
        bodyIds: BODIES
      });
      this.cache.set(cacheKey, { savedAt: Date.now(), value });
      while (this.cache.size > 48) this.cache.delete(this.cache.keys().next().value);
      return Response.json(value, {
        headers: { 'Cache-Control': 'private, max-age=1800' }
      });
    } catch (_error) {
      // Upstream diagnostics are intentionally not returned to browser clients.
      return Response.json({ ok: false, code: 'DE441_PROVIDER_UNAVAILABLE' }, {
        status: 502, headers: { 'Cache-Control': 'no-store' }
      });
    }
  }
}
