const API = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const TARGETS = Object.freeze({
  Moon: '301',
  Mercury: '199',
  Venus: '299',
  Mars: '4',
  Jupiter: '5',
  Saturn: '6'
});
const HALF_SPAN_DAYS = 1.55;
const STEP_MINUTES = 24;
const TRACK_STEPS = 93;
const MIN_REQUEST_GAP_MS = 500;
const finite = value => typeof value === 'number' && Number.isFinite(value);

function frameYearFromJd(jd) {
  return new Date((jd - 2440587.5) * 86400000).getUTCFullYear();
}

function parseStateRows(payload, targetName, expectedEpoch = null, expectedCount = 1) {
  const result = payload?.result;
  if (typeof result !== 'string') throw new Error('Horizons response is missing result text');
  const header = result.match(/Target body name: ([^\n]+)/)?.[1] || '';
  if (!header.includes('{source: DE441}')) {
    throw new Error('Horizons did not confirm DE441 for ' + targetName);
  }
  if (!result.includes('GEOMETRIC cartesian states') ||
      !result.includes('Reference frame : ICRF') ||
      !result.includes('Output units    : AU-D')) {
    throw new Error('Horizons returned an unexpected vector definition for ' + targetName);
  }
  const block = result.match(/\$\$SOE([\s\S]*?)\$\$EOE/)?.[1];
  if (!block) throw new Error('Horizons returned no state rows for ' + targetName);
  const rows = [];
  for (const line of block.split(/\r?\n/)) {
    const raw = line.trim();
    if (!raw) continue;
    // CSV_LABELS=NO normally produces JD plus six vector values. Ignore the
    // optional human-readable date field when the service includes it.
    const values = raw.split(',').map(value => Number(value.trim())).filter(finite);
    if (values.length < 7) continue;
    const [jd, x, y, z, vx, vy, vz] = values;
    if (expectedEpoch !== null && Math.abs(jd - expectedEpoch) > 1e-8) {
      throw new Error('Horizons returned a mismatched epoch for ' + targetName);
    }
    rows.push({
      epochTdbJd: jd,
      positionAu: [x, y, z],
      velocityAuPerDay: [vx, vy, vz]
    });
  }
  if (rows.length !== expectedCount) {
    throw new Error('Horizons returned ' + rows.length + ' of ' + expectedCount +
      ' required state rows for ' + targetName);
  }
  return rows;
}

function buildQuery(command, center, epochs) {
  const q = new URLSearchParams({
    format: 'json',
    COMMAND: "'" + command + "'",
    OBJ_DATA: "'NO'",
    MAKE_EPHEM: "'YES'",
    EPHEM_TYPE: "'VECTORS'",
    CENTER: "'" + center + "'",
    TLIST: epochs.map(value => "'" + value.toFixed(9) + "'").join(','),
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

export class De441HorizonsCoordinator {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.queue = Promise.resolve();
    this.lastRequestAt = 0;
    this.cache = new Map();
  }

  fetch(request) {
    const job = this.queue.then(() => this.handle(request));
    this.queue = job.then(() => undefined, () => undefined);
    return job;
  }

  async requestHorizons(command, center, epochs, targetName) {
    const waitMs = Math.max(0, MIN_REQUEST_GAP_MS - (Date.now() - this.lastRequestAt));
    if (waitMs) await new Promise(resolve => setTimeout(resolve, waitMs));
    this.lastRequestAt = Date.now();

    const url = buildQuery(command, center, epochs);
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'SMV-ASTRO-Shadbala/1.0 (+https://smvastroservices.in)'
      }
    });
    if (!response.ok) throw new Error('JPL Horizons HTTP ' + response.status + ' for ' + targetName);
    const payload = await response.json();
    if (payload?.error) throw new Error('JPL Horizons rejected the ' + targetName + ' request');
    return parseStateRows(payload, targetName, epochs.length === 1 ? epochs[0] : null, epochs.length);
  }

  async handle(request) {
    if (request.method !== 'POST') {
      return Response.json({ ok: false, code: 'METHOD_NOT_ALLOWED' }, { status: 405 });
    }
    const url = new URL(request.url);
    if (url.pathname !== '/natal-states') {
      return Response.json({ ok: false, code: 'NOT_FOUND' }, { status: 404 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return Response.json({ ok: false, code: 'INVALID_JSON' }, { status: 400 });
    }
    const epochTdbJd = Number(body?.epochTdbJd);
    const civilYear = Number(body?.civilYear);
    if (!finite(epochTdbJd)||!Number.isInteger(civilYear)) {
      return Response.json({ ok: false, code: 'INVALID_EPOCH' }, { status: 400 });
    }
    if (civilYear < 600 || civilYear > 2999) {
      return Response.json({ ok: false, code: 'EPOCH_OUT_OF_RANGE' }, { status: 400 });
    }

    const cacheKey = epochTdbJd.toFixed(9);
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.savedAt < 24 * 60 * 60 * 1000) {
      return Response.json(cached.value, {
        headers: { 'Cache-Control': 'private, max-age=3600' }
      });
    }

    try {
      const earthEpochs = [0, ...Array.from({ length: TRACK_STEPS }, (_, index) => {
        const step = (index + 1) * STEP_MINUTES / 1440;
        return step;
      }).flatMap(step => [-step, step])]
        .map(offset => epochTdbJd + offset)
        .sort((a, b) => a - b);
      const earthTrack = await this.requestHorizons(
        '399', '500@10', earthEpochs, 'Earth heliocentric track'
      );
      const states = { Earth: earthTrack.find(row =>
        Math.abs(row.epochTdbJd - epochTdbJd) <= 1e-8
      ) };
      if (!states.Earth) throw new Error('Earth track omitted the exact natal epoch');

      // JPL Fair Use requires one API request at a time. This single Durable
      // Object serializes all natal-state jobs globally; each planet request is
      // deliberately awaited before the next one starts.
      for (const [name, targetId] of Object.entries(TARGETS)) {
        const rows = await this.requestHorizons(
          targetId, '500@10', [epochTdbJd], name
        );
        states[name] = rows[0];
      }

      const value = {
        ok: true,
        ephemeris: 'JPL DE441',
        epochTdbJd,
        civilYear,
        origin: 'Sun-centred heliocentric state vectors',
        inputFrame: 'ICRF',
        vectorType: 'geometric cartesian state vectors',
        corrections: 'NONE',
        units: 'AU and AU/day',
        earthTrack,
        states
      };
      this.cache.set(cacheKey, { savedAt: Date.now(), value });
      while (this.cache.size > 24) this.cache.delete(this.cache.keys().next().value);
      return Response.json(value, {
        headers: { 'Cache-Control': 'private, max-age=3600' }
      });
    } catch (_error) {
      // Do not return upstream text or birth-epoch details to the browser.
      return Response.json({
        ok: false,
        code: 'DE441_PROVIDER_UNAVAILABLE'
      }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
    }
  }
}
