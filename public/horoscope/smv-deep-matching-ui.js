/* SMV ASTRO - ZIP v4 Deep Marriage Matching + 15-year couple Dasa forecast.
   The legacy Marriage Matching report remains intact. This adds the ZIP engine below it. */
(function () {
  'use strict';
  const script = document.currentScript;
  const BASE = script && script.src ? script.src.replace(/[^/]*$/, '') : './';
  const VERSION = 'v20261210-marriage-deep-15y-1';
  const CORE_FILES = [
    'smv-deep-core.js',
    'smv-deep-common.js',
    'smv-deep-ingress.js',
    'smv-deep-bank.js',
    'smv-deep-domains.js',
    'smv-deep-engine.js',
    'smv-deep-hooks.js',
    'smv-deep-timing.js'
  ];
  let loading = null;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const node = document.createElement('script');
      node.async = false;
      node.src = src.startsWith('blob:') ? src : src + (src.includes('?') ? '&' : '?') + 'v=' + VERSION;
      node.onload = resolve;
      node.onerror = () => reject(new Error('Could not load ' + src));
      document.head.appendChild(node);
    });
  }

  async function loadGzip(path) {
    if (typeof DecompressionStream !== 'function') {
      throw new Error('This browser does not support gzip stream decoding.');
    }
    const response = await fetch(BASE + path, { cache: 'no-store' });
    if (!response.ok) throw new Error('Could not fetch ' + path + ' (' + response.status + ')');
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
    const source = await new Response(stream).text();
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    try {
      await loadScript(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function ensure() {
    const deep = window.SMVDeep = window.SMVDeep || {};
    if (deep.matching && typeof deep.matching.compose === 'function') return Promise.resolve();
    if (loading) return loading;
    loading = (async () => {
      for (const name of CORE_FILES) {
        const current = window.SMVDeep || {};
        const ready = {
          'smv-deep-core.js': !!current.core,
          'smv-deep-common.js': !!current.common,
          'smv-deep-ingress.js': !!current.ingress,
          'smv-deep-bank.js': !!current.bank,
          'smv-deep-domains.js': !!current.domains,
          'smv-deep-engine.js': !!current.engine,
          'smv-deep-hooks.js': !!current.hooks,
          'smv-deep-timing.js': !!current.timing
        }[name];
        if (!ready) await loadScript(BASE + name);
      }
      await loadGzip('vendor/smv-deep-matching-bank.js.gz');
      await loadGzip('vendor/smv-deep-matching.js.gz');
      if (!window.SMVDeep?.matching || typeof window.SMVDeep.matching.compose !== 'function') {
        throw new Error('The deep matching engine did not initialise.');
      }
    })().catch(error => {
      loading = null;
      throw error;
    });
    return loading;
  }

  function addStyles() {
    if (document.getElementById('smv-deep-match-style')) return;
    const style = document.createElement('style');
    style.id = 'smv-deep-match-style';
    style.textContent = `
      #smvDeepMatching{margin:16px 0;padding:14px;border:1px solid rgba(120,90,40,.35);border-radius:14px;background:rgba(255,250,240,.6);color:inherit}
      #smvDeepMatching h2{margin:0 0 4px;font-size:1.15rem}
      #smvDeepMatching .sub{margin:0 0 10px;font-size:.88rem;opacity:.8}
      #smvDeepMatching .smv-deep header h3{margin:8px 0 2px}
      #smvDeepMatching .band{margin:2px 0 8px}
      #smvDeepMatching .smv-deep-sec{margin:8px 0;border:1px solid rgba(120,90,40,.25);border-radius:10px;padding:2px 10px;background:rgba(255,255,255,.55)}
      #smvDeepMatching .smv-deep-sec>summary{cursor:pointer;font-weight:700;padding:8px 0}
      #smvDeepMatching .smv-deep-sec p{margin:8px 0;line-height:1.75;text-align:left}
      #smvDeepMatching .smv-pillars{width:100%;border-collapse:collapse;font-size:.9rem}
      #smvDeepMatching .smv-pillars td{padding:3px 6px;border-bottom:1px solid rgba(0,0,0,.08)}
      #smvDeepMatching .smv-bar{height:8px;border-radius:6px;background:rgba(0,0,0,.1);min-width:90px}
      #smvDeepMatching .smv-bar i{display:block;height:100%;border-radius:6px;background:#7a4a12}
      #smvDeepMatching .smv-start{margin:8px 0;display:flex;gap:8px;flex-wrap:wrap;align-items:center}
      #smvDeepMatching .smv-start input{max-width:180px}
      @media(prefers-color-scheme:dark){#smvDeepMatching{background:rgba(40,32,20,.55)}#smvDeepMatching .smv-deep-sec{background:rgba(255,255,255,.05)}}
      @media print{#smvDeepMatching{break-inside:auto;background:#fff!important;color:#111!important;border:0!important;padding:0!important;margin:10px 0!important}#smvDeepMatching .smv-deep-sec{break-inside:auto;background:#fff!important}#smvDeepMatching .smv-deep-sec>summary{list-style:none}#smvDeepMatching .smv-deep-sec:not([open])>:not(summary){display:block!important}}
    `;
    document.head.appendChild(style);
  }

  function composeOptions(b, g, startMs) {
    return {
      refMs: Date.now(),
      ...(Number.isFinite(startMs) ? { startMs } : {}),
      names: {
        B: b.birthName || b.nativeName || 'மணமகள்',
        G: g.birthName || g.nativeName || 'மணமகன்'
      }
    };
  }

  async function run(detail) {
    const root = detail && detail.root;
    const calculation = detail && detail.calculation || {};
    const bride = calculation.bride;
    const groom = calculation.groom;
    if (!root || !bride || !groom || root.dataset.resultLanguage !== 'ta') return;

    const previous = root.querySelector('#smvDeepMatching');
    if (previous) previous.remove();
    addStyles();

    const section = document.createElement('section');
    section.id = 'smvDeepMatching';
    section.innerHTML = '<h2>ஆழ்ந்த திருமணப் பொருத்த வாசிப்பு</h2>' +
      '<p class="sub">தற்போதைய திருமணப் பொருத்த முடிவுகளை மாற்றாமல், இருவரின் ஜாதகங்களையும் இணைத்துப் பார்க்கும் கூடுதல் ஆய்வு மற்றும் 15 ஆண்டு தசா–புக்தி கணிப்பு.</p>' +
      '<div class="out" aria-live="polite">புதிய கணிப்பு தயாராகிறது…</div>';
    root.appendChild(section);

    const output = section.querySelector('.out');
    try {
      await ensure();
      const makeReport = startMs => window.SMVDeep.matching.compose(
        bride, groom, composeOptions(bride, groom, startMs)
      );
      const render = report => {
        output.innerHTML = window.SMVDeep.matching.renderHTML(report);
      };
      render(makeReport());

      const row = document.createElement('div');
      row.className = 'smv-start';
      row.innerHTML = '<label>15 ஆண்டு கணிப்பின் தொடக்க நாள் (திருமண நாள் தெரிந்தால்): <input type="date" class="smv-start-date"></label>' +
        '<button type="button" class="smv-start-go">கணிப்பை மாற்று</button>';
      section.insertBefore(row, output);
      row.querySelector('.smv-start-go').addEventListener('click', () => {
        const value = row.querySelector('.smv-start-date').value;
        if (!value) return;
        const startMs = Date.parse(value + 'T00:00:00Z');
        if (!Number.isFinite(startMs)) return;
        try {
          render(makeReport(startMs));
        } catch (error) {
          console.error('[SMV deep matching] date recalculation failed', error);
        }
      });
    } catch (error) {
      console.error('[SMV deep matching]', error);
      output.textContent = 'ஆழ்ந்த திருமணப் பொருத்தம் மற்றும் 15 ஆண்டு தசா கணிப்பை இப்போது உருவாக்க இயலவில்லை. பக்கத்தை மீண்டும் ஏற்றிப் பார்க்கவும்.';
    }
  }

  window.addEventListener('smv:report-ready', event => {
    const detail = event && event.detail;
    if (!detail || detail.feature !== 'marriage_matching' || !detail.root) return;
    // Assign immediately so the existing Save/Print snapshot hook can await it.
    detail.root.__smvDeepMatchingPromise = run(detail);
  });

  window.SMVDeepMatchingUI = { ensure, run };
})();
