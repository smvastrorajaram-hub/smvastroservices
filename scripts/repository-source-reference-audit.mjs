#!/usr/bin/env node
/**
 * Repository-wide source/reference audit.
 * Static map only: zero inbound references are review candidates, never proof
 * that a file is safe to delete. No files are modified by this script.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const outArg = process.argv.indexOf('--out-dir');
const OUT = outArg >= 0 && process.argv[outArg + 1]
  ? path.resolve(ROOT, process.argv[outArg + 1])
  : path.join(ROOT, 'source-audit-output');
const MAX_TEXT_BYTES = 2 * 1024 * 1024;
const TEXT_EXTENSIONS = new Set([
  'js','mjs','cjs','html','htm','css','scss','yml','yaml','json','jsonc',
  'webmanifest','py','sh','bash','gs','xml','rules','gradle','properties',
  'toml','md','txt','sql','conf','ini','gitignore','diff','example'
]);
const SOURCE_EXTENSIONS = new Set(['js','mjs','cjs','html','htm','css','scss']);
const ASSET_EXTENSIONS = new Set([
  'png','jpg','jpeg','webp','svg','ico','gif','avif','pdf','zip','wasm',
  'data','se1','woff','woff2','ttf','otf','mp4','webm','mp3'
]);
const EXTERNAL_PREFIX = /^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i;

function extOf(file) {
  const base = path.posix.basename(file);
  const i = base.lastIndexOf('.');
  return i > 0 ? base.slice(i + 1).toLowerCase() : '[no-extension]';
}
function areaOf(file) {
  if (file.startsWith('public/horoscope/calendar/')) return 'SMV CALENDAR PWA';
  if (file.startsWith('public/horoscope/')) {
    return /calendar|panchang|muhurta|rasi-palan|pancha-pakshi/i.test(file)
      ? 'SMV HOROSCOPE + CALENDAR shared'
      : 'SMV HOROSCOPE';
  }
  if (file.startsWith('public/')) return 'SMV ASTRO website';
  if (/^smvcalendar(?:production)?\//.test(file)) return 'SMV CALENDAR Android';
  if (/^smvhoroscope(?:production)?\//.test(file)) return 'SMV HOROSCOPE Android';
  if (/^smvastro(?:production)?\//.test(file)) return 'SMV ASTRO Android';
  if (file.startsWith('cloudflare/')) return 'Cloudflare backend';
  if (file.startsWith('desktop/')) return 'Desktop apps';
  if (file.startsWith('.github/')) return 'GitHub Actions / tooling';
  if (/^(?:test|tests)\//.test(file)) return 'Tests / fixtures';
  return 'Root / shared / configuration';
}
function kindOf(file) {
  const ext = extOf(file);
  if (SOURCE_EXTENSIONS.has(ext)) return 'source';
  if (ASSET_EXTENSIONS.has(ext)) return 'asset';
  if (['json','jsonc','webmanifest','yml','yaml','toml','gradle','properties','xml','rules'].includes(ext)) return 'config-data';
  if (['md','txt','diff'].includes(ext)) return 'documentation';
  return 'other';
}
function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}
function cleanToken(raw) {
  let value = String(raw || '').trim().replaceAll('\\', '/');
  if (!value || EXTERNAL_PREFIX.test(value) || value.startsWith('data:')) return null;
  value = value.split(/[?#]/, 1)[0];
  try { value = decodeURIComponent(value); } catch {}
  return value || null;
}
function resolveLocalReference(source, raw, tracked) {
  const token = cleanToken(raw);
  if (!token) return null;
  const candidates = [];
  const add = value => {
    const normalized = path.posix.normalize(value).replace(/^\.\/+/, '').replace(/^\/+/, '');
    if (normalized && normalized !== '.' && !candidates.includes(normalized)) candidates.push(normalized);
  };
  if (token.startsWith('/')) {
    add('public' + token);
    add(token);
  } else if (token.startsWith('./') || token.startsWith('../')) {
    add(path.posix.join(path.posix.dirname(source), token));
  } else {
    add(path.posix.join(path.posix.dirname(source), token));
    add(token);
    add('public/' + token);
  }
  const extensions = ['.mjs','.js','.cjs','.html','.css','.json','.jsonc','.webmanifest'];
  for (const candidate of candidates) {
    if (tracked.has(candidate)) return candidate;
    for (const extension of extensions) {
      if (tracked.has(candidate + extension)) return candidate + extension;
    }
    const clean = candidate.replace(/\/$/, '');
    for (const indexFile of ['index.mjs','index.js','index.html']) {
      if (tracked.has(clean + '/' + indexFile)) return clean + '/' + indexFile;
    }
  }
  return null;
}
function collectReferences(source, text, tracked) {
  const refs = [];
  const seen = new Set();
  const add = (raw, kind) => {
    const target = resolveLocalReference(source, raw, tracked);
    const token = String(raw || '').trim();
    if (!target || target === source) return;
    const key = target + '|' + kind + '|' + token;
    if (seen.has(key)) return;
    seen.add(key);
    refs.push({ source, target, kind, token: token.slice(0, 240) });
  };
  const patterns = [
    { kind: 'module-import', re: /\b(?:import|export)\s+(?:[^;\n]*?\s+from\s*)?['"]([^'"]+)['"]/g },
    { kind: 'dynamic-import', re: /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g },
    { kind: 'commonjs-require', re: /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g },
    { kind: 'new-url', re: /\bnew\s+URL\s*\(\s*['"]([^'"]+)['"]/g },
    { kind: 'html-attribute', re: /\b(?:src|href|poster|action|data-src|data-href|data-pdf|manifest)\s*=\s*['"]([^'"]+)['"]/gi },
    { kind: 'css-url', re: /url\(\s*['"]?([^)'"\s]+)['"]?\s*\)/gi },
    { kind: 'css-import', re: /@import\s+(?:url\()?['"]([^'"]+)['"]/gi },
    { kind: 'worker-or-fetch', re: /\b(?:new\s+Worker|new\s+SharedWorker|fetch|importScripts)\s*\(\s*['"]([^'"]+)['"]/g },
    { kind: 'cli-command', re: /(?:^|[;&|\s"'])(?:node|npm|npx|python3?|bash|sh)\s+(?:--[a-z-]+\s+)*((?:\.{1,2}\/|[A-Za-z0-9_@.-]+\/)[A-Za-z0-9_@./-]+\.(?:js|mjs|cjs|py|sh))(?=$|[\s;&|"'])/gm },
    { kind: 'markdown-link', re: /(?:\]\(|<)(\.{1,2}\/[^)\s>]+|\/[^)\s>]+)(?:\)|>)/g },
    { kind: 'path-literal', re: /['"]((?:\.{1,2}\/|\/)?[A-Za-z0-9_@%(). -][A-Za-z0-9_@%(). /-]*\.(?:m?js|cjs|css|scss|html?|jsonc?|webmanifest|ya?ml|png|jpe?g|webp|svg|ico|gif|woff2?|ttf|otf|wasm|data|se1|pdf|zip|xml|sql|rules|toml|gradle|properties|md|txt|diff))(?:\?[^'"]*)?['"]/gi }
  ];
  for (const item of patterns) {
    item.re.lastIndex = 0;
    let match;
    while ((match = item.re.exec(text)) !== null) add(match[1], item.kind);
  }
  return refs;
}
function looksEntrypoint(file) {
  const base = path.posix.basename(file).toLowerCase();
  const known = [
    'index.html','admin.html','404.html','manifest.webmanifest','manifest-en.webmanifest',
    'manifest-ta.webmanifest','sw.js','service-worker.js','_worker.js',
    'wrangler.jsonc','render.yaml','firebase.json','package.json','settings.gradle',
    'build.gradle','androidmanifest.xml'
  ];
  return known.includes(base) || file === 'server.js' || file.startsWith('.github/workflows/');
}
function isReviewableCandidate(file, inbound) {
  // Documentation mentions are not runtime consumers. Keep them in the map,
  // but do not let an obsolete README entry hide an unused source candidate.
  const runtimeInbound = inbound.filter(ref => !/\.(?:md|mdx|rst)$/i.test(ref.source));
  if (runtimeInbound.length || looksEntrypoint(file)) return false;
  if (file.startsWith('node_modules/') || file.startsWith('.git/')) return false;
  if (/^(?:test|tests)\//.test(file) || /\/(?:test|tests)\//.test(file)) return false;
  if (file.startsWith('scripts/') || file.includes('/scripts/') || file.startsWith('research/')) return false;
  if (file.startsWith('functions/')) return false;
  if (/^cloudflare\/[^/]+\/scripts\//.test(file)) return false;
  if (file.startsWith('tests/fixtures/') || file.startsWith('test/fixtures/')) return false;
  const kind = kindOf(file);
  if (kind === 'source') return true;
  if (kind === 'asset' && file.startsWith('public/')) return true;
  return false;
}


function cssSplitTopLevel(value, separator) {
  const parts = [];
  let start = 0, quote = '', paren = 0, bracket = 0, brace = 0;
  for (let i = 0; i < value.length; i++) {
    const ch = value[i], next = value[i + 1];
    if (!quote && ch === '/' && next === '*') {
      const close = value.indexOf('*/', i + 2);
      i = close < 0 ? value.length : close + 1;
      continue;
    }
    if (quote) {
      if (ch === '\\') { i++; continue; }
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === '(') paren++;
    else if (ch === ')' && paren) paren--;
    else if (ch === '[') bracket++;
    else if (ch === ']' && bracket) bracket--;
    else if (ch === '{') brace++;
    else if (ch === '}' && brace) brace--;
    else if (ch === separator && !paren && !bracket && !brace) {
      parts.push(value.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(value.slice(start));
  return parts;
}
function cssFindClose(source, openIndex) {
  let depth = 1, quote = '';
  for (let i = openIndex + 1; i < source.length; i++) {
    const ch = source[i], next = source[i + 1];
    if (!quote && ch === '/' && next === '*') {
      const close = source.indexOf('*/', i + 2);
      if (close < 0) return -1;
      i = close + 1;
      continue;
    }
    if (quote) {
      if (ch === '\\') { i++; continue; }
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return i;
  }
  return -1;
}
function cssNormalize(value) {
  return String(value || '').replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ').replace(/\s*([,:;{}>+~])\s*/g, '$1').trim();
}
function cssParseDeclarations(body) {
  const declarations = [];
  for (const part of cssSplitTopLevel(body, ';')) {
    const pair = cssSplitTopLevel(part, ':');
    if (pair.length < 2) continue;
    const property = pair.shift().trim().toLowerCase();
    const value = pair.join(':').trim();
    if (!/^(?:--[a-z0-9_-]+|[a-z-]+)$/i.test(property) || !value) continue;
    declarations.push({
      property,
      value: cssNormalize(value),
      important: /!\s*important\s*$/i.test(value)
    });
  }
  return declarations;
}
function cssExtractRules(source, file) {
  const rules = [];
  function walk(text, contexts = []) {
    let i = 0, segmentStart = 0, quote = '';
    while (i < text.length) {
      const ch = text[i], next = text[i + 1];
      if (!quote && ch === '/' && next === '*') {
        const close = text.indexOf('*/', i + 2);
        if (close < 0) break;
        i = close + 2;
        continue;
      }
      if (quote) {
        if (ch === '\\') { i += 2; continue; }
        if (ch === quote) quote = '';
        i++;
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; i++; continue; }
      if (ch !== '{') {
        if (ch === ';') segmentStart = i + 1;
        i++;
        continue;
      }
      const prelude = cssNormalize(text.slice(segmentStart, i));
      const close = cssFindClose(text, i);
      if (close < 0) break;
      const body = text.slice(i + 1, close);
      if (/^@(media|supports|container|layer|document|scope)\b/i.test(prelude)) {
        walk(body, contexts.concat(prelude));
      } else if (/^@(?:-[a-z]+-)?keyframes\b/i.test(prelude)) {
        // Animation frame selectors are not ordinary cascade selectors.
      } else if (!prelude.startsWith('@')) {
        const declarations = cssParseDeclarations(body);
        if (prelude && declarations.length) rules.push({
          file,
          selector: prelude,
          context: contexts.join(' > ') || '[root]',
          declarations
        });
      } else if (/^@(font-face|page|property)\b/i.test(prelude)) {
        const declarations = cssParseDeclarations(body);
        if (declarations.length) rules.push({
          file,
          selector: prelude,
          context: contexts.join(' > ') || '[root]',
          declarations
        });
      }
      i = close + 1;
      segmentStart = i;
    }
  }
  walk(source);
  return rules;
}

const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0').filter(Boolean).sort();
const trackedSet = new Set(tracked);
const files = [];
const contentByPath = new Map();
const exactGroups = new Map();
const normalizedGroups = new Map();
const extensions = new Map();
const areas = new Map();
const inbound = new Map();
const references = [];
const networkSignals = [];
const cssRulesByFile = new Map();
let totalCssRuleCount = 0;
let totalBytes = 0;
let skippedLargeText = 0;
let binaryCount = 0;

for (const file of tracked) {
  const absolute = path.join(ROOT, file);
  const result = await Promise.all([readFile(absolute), stat(absolute)]);
  const buf = result[0];
  const fileStat = result[1];
  const hash = sha256(buf);
  const ext = extOf(file);
  const kind = kindOf(file);
  totalBytes += fileStat.size;
  extensions.set(ext, (extensions.get(ext) || 0) + 1);
  const area = areaOf(file);
  const areaRow = areas.get(area) || { files: 0, bytes: 0 };
  areaRow.files += 1;
  areaRow.bytes += fileStat.size;
  areas.set(area, areaRow);
  files.push({ path: file, size: fileStat.size, sha256: hash, extension: ext, kind, area });

  const same = exactGroups.get(hash) || [];
  same.push(file);
  exactGroups.set(hash, same);

  const isText = TEXT_EXTENSIONS.has(ext) &&
    !buf.subarray(0, Math.min(buf.length, 8192)).includes(0);
  if (isText && fileStat.size <= MAX_TEXT_BYTES) {
    const text = buf.toString('utf8');
    contentByPath.set(file, text);
    if (ext === 'css' || ext === 'scss') {
      const cssRules = cssExtractRules(text, file);
      cssRulesByFile.set(file, cssRules);
      totalCssRuleCount += cssRules.length;
    }
    if (kind === 'source' || ['json','jsonc','webmanifest','yml','yaml','toml','gradle','properties','xml','rules','py','sh','gs'].includes(ext)) {
      const compact = text
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, '')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (compact.length > 100) {
        const normalizedHash = sha256(Buffer.from(compact));
        const group = normalizedGroups.get(normalizedHash) || [];
        group.push(file);
        normalizedGroups.set(normalizedHash, group);
      }
    }
  } else if (isText) {
    skippedLargeText += 1;
  } else {
    binaryCount += 1;
  }
}

for (const [source, text] of contentByPath) {
  const refs = collectReferences(source, text, trackedSet);
  for (const ref of refs) {
    references.push(ref);
    const list = inbound.get(ref.target) || [];
    list.push(ref);
    inbound.set(ref.target, list);
  }
  if (/\bfetch\s*\(|\baxios\b|XMLHttpRequest|WebSocket|sendBeacon|firebase|razorpay|https?:\/\//i.test(text)) {
    const signals = ['fetch(', 'axios', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'firebase', 'razorpay', 'http(s)']
      .filter(signal => text.toLowerCase().includes(signal.toLowerCase()));
    networkSignals.push({ path: source, signals });
  }
}

const exactDuplicates = [...exactGroups.entries()]
  .filter(([,paths]) => paths.length > 1)
  .map(([hash,paths]) => ({
    sha256: hash,
    size: files.find(file => file.path === paths[0])?.size || 0,
    paths,
    references: paths.map(file => ({
      path: file,
      inbound: (inbound.get(file) || []).map(ref => ({ source: ref.source, kind: ref.kind, token: ref.token }))
    }))
  }))
  .sort((a,b) => b.size - a.size);

const normalizedDuplicates = [...normalizedGroups.entries()]
  .filter(([,paths]) => paths.length > 1)
  .map(([hash,paths]) => ({ normalizedSha256: hash, paths }))
  .filter(group => !group.paths.every(file => exactGroups.get(files.find(f => f.path === file)?.sha256)?.length > 1))
  .sort((a,b) => b.paths.length - a.paths.length);

const cssExactRuleGroups = [];
const cssRepeatedDeclarationGroups = [];
const cssCascadeOverlapGroups = [];
for (const [file, rules] of cssRulesByFile) {
  const bySelectorContext = new Map();
  for (const rule of rules) {
    const key = rule.context + '|' + rule.selector;
    const group = bySelectorContext.get(key) || [];
    group.push(rule);
    bySelectorContext.set(key, group);

    const propertyCounts = new Map();
    for (const declaration of rule.declarations) {
      const declarationKey = declaration.property + '|' + declaration.value + '|' + declaration.important;
      const values = propertyCounts.get(declarationKey) || [];
      values.push(declaration);
      propertyCounts.set(declarationKey, values);
    }
    for (const [declaration, values] of propertyCounts) {
      if (values.length > 1) cssRepeatedDeclarationGroups.push({
        file, selector: rule.selector, context: rule.context,
        declaration, occurrences: values.length
      });
    }
  }

  for (const [key, group] of bySelectorContext) {
    if (group.length < 2) continue;
    const declarationsBySignature = new Map();
    const allProperties = new Set();
    for (const rule of group) {
      const signature = rule.declarations
        .map(item => item.property + ':' + item.value + (item.important ? '!important' : ''))
        .sort().join(';');
      const copies = declarationsBySignature.get(signature) || [];
      copies.push(rule);
      declarationsBySignature.set(signature, copies);
      for (const item of rule.declarations) allProperties.add(item.property);
    }
    const exactCopies = [...declarationsBySignature.entries()].filter(([,copies]) => copies.length > 1);
    for (const [signature,copies] of exactCopies) {
      cssExactRuleGroups.push({
        file, selector: group[0].selector, context: group[0].context,
        occurrences: copies.length, declarations: signature
      });
    }
    const propertyNames = [...allProperties].sort();
    if (!exactCopies.length || declarationsBySignature.size > 1) {
      cssCascadeOverlapGroups.push({
        file, selector: group[0].selector, context: group[0].context,
        ruleCount: group.length, uniqueBodies: declarationsBySignature.size,
        properties: propertyNames
      });
    }
  }
}
const cssAudit = {
  filesScanned: cssRulesByFile.size,
  rulesScanned: totalCssRuleCount,
  exactDuplicateRuleGroups: cssExactRuleGroups.length,
  repeatedDeclarationGroups: cssRepeatedDeclarationGroups.length,
  sameSelectorCascadeGroups: cssCascadeOverlapGroups.length,
  exactDuplicateRules: cssExactRuleGroups,
  repeatedDeclarations: cssRepeatedDeclarationGroups,
  sameSelectorCascadeOverlaps: cssCascadeOverlapGroups
};

const candidates = files
  .filter(file => isReviewableCandidate(file.path, inbound.get(file.path) || []))
  .map(file => ({
    ...file,
    inboundCount: 0,
    warning: file.kind === 'asset'
      ? 'May be loaded by a direct public URL, CMS, external app, or runtime-generated URL.'
      : 'May be an entrypoint, plugin hook, runtime-generated import, or externally referenced module.'
  }));

const topExtensions = [...extensions.entries()].sort((a,b) => b[1]-a[1])
  .map(([extension,count]) => ({extension,count}));
const areaInventory = [...areas.entries()].sort((a,b) => a[0].localeCompare(b[0]))
  .map(([area,row]) => ({area,...row}));

const report = {
  generatedAt: new Date().toISOString(),
  commit: execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
  branch: execFileSync('git',['branch','--show-current'],{encoding:'utf8'}).trim(),
  summary: {
    trackedFiles: files.length,
    directories: new Set(tracked.map(file => path.posix.dirname(file))).size,
    totalBytes,
    totalMiB: Number((totalBytes / 1024 / 1024).toFixed(2)),
    textFilesScanned: contentByPath.size,
    binaryFilesInventoried: binaryCount,
    largeTextFilesNotScanned: skippedLargeText,
    staticReferenceEdges: references.length,
    filesWithInboundReferences: inbound.size,
    exactDuplicateGroups: exactDuplicates.length,
    normalizedDuplicateGroups: normalizedDuplicates.length,
    zeroStaticReferenceCandidates: candidates.length,
    filesWithNetworkSignals: networkSignals.length,
    filesWithoutNetworkSignals: contentByPath.size - networkSignals.length,
    cssFilesScanned: cssAudit.filesScanned,
    cssRulesScanned: cssAudit.rulesScanned,
    cssExactDuplicateRuleGroups: cssAudit.exactDuplicateRuleGroups,
    cssRepeatedDeclarationGroups: cssAudit.repeatedDeclarationGroups,
    cssSameSelectorCascadeGroups: cssAudit.sameSelectorCascadeGroups
  },
  extensions: topExtensions,
  areas: areaInventory,
  exactDuplicates,
  normalizedDuplicates,
  zeroStaticReferenceCandidates: candidates,
  networkSignals,
  cssAudit,
  references,
  files
};

await mkdir(OUT,{recursive:true});
await writeFile(path.join(OUT,'source-reference-map.json'), JSON.stringify(report,null,2));
const md = [
  '# Repository-wide source and dependency/reference audit',
  '',
  'This is a conservative static inventory. A zero-reference candidate is not approved for deletion: direct public URLs, dynamic paths, external consumers and offline caches need manual validation.',
  '',
  '## Summary',
  '',
  '| Metric | Result |',
  '|---|---:|',
  ...Object.entries(report.summary).map(entry => '| ' + entry[0] + ' | ' + entry[1] + ' |'),
  '',
  '## Inventory by application / area',
  '',
  '| Area | Files | Bytes |',
  '|---|---:|---:|',
  ...areaInventory.map(row => '| ' + row.area + ' | ' + row.files + ' | ' + row.bytes + ' |'),
  '',
  '## Extension inventory',
  '',
  '| Extension | Files |',
  '|---|---:|',
  ...topExtensions.map(row => '| ' + row.extension + ' | ' + row.count + ' |'),
  '',
  '## Exact-content duplicate groups',
  '',
  ...exactDuplicates.map((group,index) => {
    const lines = [
      '### ' + (index+1) + '. ' + group.paths.length + ' identical files (' + group.size + ' bytes each)',
      'SHA-256: ' + group.sha256
    ];
    for (const file of group.paths) {
      const refs = inbound.get(file) || [];
      lines.push('- ' + file + ' — ' + refs.length + ' static inbound references' +
        (refs.length ? ': ' + refs.slice(0,8).map(ref => ref.source).join(', ') : ''));
    }
    return lines.join('\n');
  }),
  '## Zero-static-reference candidates — manual review only',
  '',
  ...candidates.map(file => '- ' + file.path + ' (' + file.kind + ', ' + file.size + ' bytes) — ' + file.warning),
  '',
  '## Network/API signal inventory',
  '',
  'No matching network signal means only that the file did not match the scanner patterns; it does not mean unused.',
  '',
  ...networkSignals.map(row => '- ' + row.path + ': ' + row.signals.join(', ')),
  '',
  '## CSS rule-level audit',
  '',
  'Repeated selectors may be legitimate responsive or intentional cascade rules. This report does not delete CSS rules.',
  '',
  '- CSS files scanned: ' + cssAudit.filesScanned,
  '- CSS rules scanned: ' + cssAudit.rulesScanned,
  '- Exact duplicate rule groups: ' + cssAudit.exactDuplicateRuleGroups,
  '- Repeated identical declarations: ' + cssAudit.repeatedDeclarationGroups,
  '- Same-selector cascade overlaps for manual review: ' + cssAudit.sameSelectorCascadeGroups,
  '',
  ...cssExactRuleGroups.map(row => '- Exact duplicate: ' + row.file + ' [' + row.context + '] ' + row.selector + ' (' + row.occurrences + ' copies)'),
  ...cssRepeatedDeclarationGroups.map(row => '- Repeated declaration: ' + row.file + ' [' + row.context + '] ' + row.selector + ' — ' + row.declaration + ' (' + row.occurrences + ' copies)'),
  ...cssCascadeOverlapGroups.map(row => '- Cascade review: ' + row.file + ' [' + row.context + '] ' + row.selector + ' — ' + row.ruleCount + ' rules / properties: ' + row.properties.join(', ')),
  ''
].join('\n');
await writeFile(path.join(OUT,'source-audit-report.md'),md);
console.log(JSON.stringify(report.summary,null,2));
console.log('Exact duplicate groups: ' + exactDuplicates.length);
console.log('Potential zero-reference candidates (manual review only): ' + candidates.length);
console.log('Full map: ' + path.join(OUT,'source-reference-map.json'));
