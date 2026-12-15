import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const astro = read('smvastroproduction/src/main/java/in/smvastroservices/smvastro/MainActivity.java');
const nativeBridge = read('smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeWebBridge.java');
const astroWorkflow = read('.github/workflows/build-smv-astro-production-apk.yml');
const horoscope = read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
const horoscopeIndex = read('public/horoscope/index.html');
const reportPage = read('public/horoscope/report-print.html');
const reportScript = read('public/horoscope/report-print.js');
const reportStore = read('public/horoscope/report-store.mjs');

test('SMV ASTRO Blog detail links open in the external browser only for validated public content URLs', () => {
  assert.match(astro, /target\.pathname===\'\/content\.html\'/);
  assert.match(astro, /target\.searchParams\.has\(\'id\'\)/);
  assert.match(astro, /SMVNativeCalls\.openPublicContent\(target\.href\)/);
  assert.match(nativeBridge, /openPublicContent: function \(url\) \{ send\(\'openPublicContent\', \'\', url\); \}/);
  assert.match(nativeBridge, /if \("openPublicContent"\.equals\(action\)\)/);
  assert.match(nativeBridge, /new Intent\(Intent\.ACTION_VIEW, uri\)/);
  assert.match(nativeBridge, /"\/content\.html"\.equals\(uri\.getPath\(\)\)/);
  assert.match(nativeBridge, /uri\.getQueryParameter\("id"\)/);
  assert.match(nativeBridge, /isTrustedOrigin\(uri\)/);
  assert.match(nativeBridge, /id\.matches\("\[A-Za-z0-9_-\]\{1,128\}"\)/);
});

test('SMV ASTRO Blog new-window taps always avoid unsupported WebView popup windows', () => {
  assert.ok(astro.includes("'smvastroservices.pages.dev'"), 'Pages.dev is recognized by the native navigation guard');
  assert.match(astro, /SMVNativePublicContent&&typeof window\.SMVNativePublicContent\.openBlog==='function'/);
  assert.match(astro, /event\.preventDefault\(\);/);
  assert.match(astro, /window\.location\.assign\(target\.href\);return;/);
  assert.ok(nativeBridge.includes('webView.addJavascriptInterface(new PublicContentBridge(context), "SMVNativePublicContent")'),
    'A direct JavaScript bridge is installed before checking optional WebMessageListener support');
  assert.match(nativeBridge, /@JavascriptInterface\s+public void openBlog\(String rawUrl\)/);
  assert.ok(nativeBridge.includes('"https://smvastroservices.pages.dev"'),
    'The exact Pages.dev host is trusted for this public content operation');
  assert.match(nativeBridge, /"smvastroservices\.pages\.dev"\.equalsIgnoreCase\(host\)/);
  assert.match(nativeBridge, /id\.matches\("\[A-Za-z0-9_-\]\{1,128\}"\)/);
});

test('SMV ASTRO PDF route guard matches the real redirected report URL and preserves the legacy route', () => {
  assert.ok(astro.includes("webView.addJavascriptInterface(new NativePdfBridge(), \"SMVAstroNativePdf\")"), "ASTRO native PDF bridge is installed");
  assert.ok(astro.includes("@JavascriptInterface\n        public void viewPdf()"), "View PDF native action remains");
  assert.ok(astro.includes("@JavascriptInterface\n        public void downloadPdf()"), "Download PDF native action remains");
  assert.ok(astro.includes("@JavascriptInterface\n        public void viewLiveReceiptPdf()"), "Live receipt has a versioned native print entry point.");
  assert.ok(astro.includes("@JavascriptInterface\n        public void downloadLiveReceiptPdf()"), "Live receipt download has a dedicated native entry point.");
  assert.ok(astro.includes("\"horoscope.smvastroservices.in\".equals(host)"), "Only the canonical Horoscope host is accepted");
  assert.ok(astro.includes("\"/report-print.html\".equals(path)"), "Canonical saved-report route is accepted");
  assert.ok(astro.includes("ownsHost(host)"), "Legacy own-host route remains explicitly supported");
  assert.ok(astro.includes("\"/horoscope/report-print.html\".equals(path)"), "Exact legacy report route is supported");
  assert.ok(astro.includes("(port == -1 || port == 443)"), "Only default HTTPS or port 443 is accepted");
  assert.ok(horoscopeIndex.includes("https://horoscope.smvastroservices.in/"), "The Horoscope shell redirects to the canonical host");
  assert.ok(reportStore.includes("report-print.html?mode="), "The saved-report handoff uses the relative print route");
  assert.ok(astro.includes('NativeWebBridge.install(this, webView)'), 'Existing FCM and native Google sign-in bridge must remain installed');
});

test('SMV ASTRO PDF buttons call native bridge through a document capture listener', () => {
  assert.match(astro, /document\.addEventListener\('click',clickHandler,true\)/);
  assert.match(astro, /target\.closest\?target\.closest\('#printNow,#smvAstroAndroidPdfDownload'\)/);
  assert.match(astro, /event\.stopImmediatePropagation\(\)/);
  assert.match(astro, /var bridge=window\.SMVAstroNativePdf/);
  assert.match(astro, /bridge\.viewPdf\(\)/);
  assert.match(astro, /bridge\.downloadPdf\(\)/);
  assert.match(astro, /window\.print=function\(\)\{invoke\(false\);\}/);
  assert.match(reportScript, /button\.onclick=\(\)=>\{document\.title=reportPdfTitle\(report\);window\.print\(\);\}/);
  assert.match(reportStore, /location\.assign\(\`report-print\.html\?mode=/);
});

test('SMV ASTRO PDF preview and Save as PDF use Android A4 Print Framework', () => {
  assert.match(astro, /getSystemService\(Context\.PRINT_SERVICE\)/);
  assert.match(astro, /PrintAttributes\.MediaSize\.ISO_A4/);
  assert.match(astro, /new PrintAttributes\.Resolution\([^)]*300, 300\)/);
  assert.match(astro, /webView\.createPrintDocumentAdapter\(jobName\)/);
  assert.match(astro, /printManager\.print\(jobName,/);
  assert.match(astro, /SMV ASTRO Horoscope PDF View/);
  assert.match(astro, /SMV ASTRO Horoscope PDF Download/);
  assert.match(astro, /Choose ‘Save as PDF’/);
});

test('SMV ASTRO Live Receipt PDF uses a safe native print border without changing Horoscope PDF margins', () => {
  assert.ok(astro.includes('.setMinMargins(liveReceipt ? new PrintAttributes.Margins(250, 250, 250, 250) : PrintAttributes.Margins.NO_MARGINS)'),
    'Only Live Session receipt PDFs receive standard printable edge margins.');
  assert.ok(astro.includes('PrintAttributes.Margins.NO_MARGINS'),
    'Existing Horoscope PDF output retains its previous zero-minimum-margin setting.');
});

test('SMV ASTRO Live Session ended receipt opens the trusted Android native Print page', () => {
  const livePage = read('public/live-session-receipt.html');
  const liveLoader = read('public/live-session-receipt.mjs');
  const frontend = read('public/smvastro.mjs');
  assert.match(astro, /private boolean isAstroLiveReceiptPageUrl\(String rawUrl\)/);
  assert.ok(astro.includes('"/live-session-receipt.html".equals(path)'), 'Only the dedicated receipt route is accepted by the native bridge.');
  assert.match(astro, /boolean liveReceipt = isAstroLiveReceiptPageUrl\(currentUrl\)/);
  assert.match(astro, /SMV ASTRO Live Session Receipt/);
  assert.match(astro, /webView\.createPrintDocumentAdapter\(jobName\)/);
  assert.ok(frontend.includes("window.location.assign('/live-session-receipt.html?session='+encodeURIComponent(id));"));
  assert.ok(frontend.includes("sessionStorage.setItem('smv_live_receipt_'+id,bill);"));
  assert.ok(livePage.includes('live-session-receipt.mjs'));
  assert.ok(liveLoader.includes("sessionStorage.getItem(key)||''"));
  assert.ok(liveLoader.includes('document.write(receipt)'));
  assert.ok(frontend.includes("typeof b.viewLiveReceiptPdf===&quot;function&quot;"), 'The page invokes only the dedicated Live receipt native bridge, preventing older Horoscope-only APKs from receiving a misrouted call.');
  assert.ok(astro.includes('isAstroHoroscopePrintPageUrl(currentUrl)'), 'The existing Horoscope native PDF route remains supported.');
  assert.ok(astro.includes('private void openAstroLiveReceiptPdf(boolean download)'), 'The Live receipt bridge enforces its own exact-path guard before opening PrintManager.');
});
test('SMV ASTRO Android mobile and print layouts format charts and wide tables', () => {
  assert.match(reportPage, /report-print\.css/);
  assert.match(astro, /@media screen and \(max-width:720px\)/);
  assert.match(astro, /smv-android-table-scroll/);
  assert.match(astro, /smv-android-wide-table/);
  assert.match(astro, /min-width:900px!important/);
  assert.match(astro, /south-indian-chart/);
  assert.match(astro, /MutationObserver/);
  assert.match(astro, /applyAstroHoroscopeReportLayout\(view, url\)/);
  assert.match(astro, /var printCss='@media print\{/);
  assert.match(astro, /smv-android-table-scroll[^']*overflow:visible!important/);
  assert.match(astro, /table\.smv-android-wide-table\{width:100%!important;min-width:0!important/);
  assert.match(astro, /south-indian-chart\{display:grid!important;width:132mm!important/);
  assert.match(astro, /sbc-grid-full\{width:174mm!important/);
});

test('SMV ASTRO PDF fix does not clear website state or alter SMV HOROSCOPE app source', () => {
  assert.doesNotMatch(astro, /webView\.clearCache\s*\(/);
  assert.doesNotMatch(astro, /localStorage\.clear|sessionStorage\.clear|caches\.delete/);
  assert.doesNotMatch(horoscope, /SMVAstroNativePdf|smvAstroAndroidPdfDownload|applyAstroHoroscopeReportLayout/);
  assert.ok(astro.includes('webView.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> openExternal(Uri.parse(url)))'),
    'Existing SMV ASTRO download routing must remain intact');
});

test('SMV ASTRO production workflow runs native PDF regression checks and still releases only the ASTRO app', () => {
  assert.match(astroWorkflow, /test\/android-astro-pdf-native\.test\.mjs/);
  assert.match(astroWorkflow, /smvastroproduction\/\*\*/);
  assert.match(astroWorkflow, /node scripts\/next-android-release-version\.mjs astro/);
  assert.match(astroWorkflow, /:smvastroproduction:assembleRelease/);
  assert.match(astroWorkflow, /smv-astro-apk-\$\{\{ env\.SMV_ANDROID_VERSION_NAME \}\}-run-/);
  assert.match(astroWorkflow, /SMV_ANDROID_KEY_ALIAS/);
  assert.match(astroWorkflow, /apksigner" verify --verbose --print-certs/);
  const horoscopeCalendarWorkflow = read('.github/workflows/build-smv-horoscope-calendar-production-apks.yml');
  assert.equal(horoscopeCalendarWorkflow.includes('smvastroproduction/src/main/java/in/smvastroservices/smvastro/MainActivity.java'), false,
    'ASTRO-only Java changes must not trigger the Horoscope/Calendar production workflow');
});
