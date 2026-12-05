import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('Production Horoscope and Calendar use their own stable Play Store application IDs', () => {
  const settings = read('settings.gradle');
  assert.match(settings, /include\(["'].*:smvhoroscopeproduction.*:smvcalendarproduction.*["']\)/);

  const products = [
    {
      module: 'smvhoroscopeproduction',
      packageName: 'in.smvastroservices.horoscope',
      host: 'horoscope.smvastroservices.in',
      label: 'SMV HOROSCOPE',
      launcherPrefix: 'smv_horoscope'
    },
    {
      module: 'smvcalendarproduction',
      packageName: 'in.smvastroservices.calendar',
      host: 'calendar.smvastroservices.in',
      label: 'SMV CALENDAR',
      launcherPrefix: 'smv_calendar'
    }
  ];

  for (const product of products) {
    const gradle = read(product.module + '/build.gradle');
    const manifest = read(product.module + '/src/main/AndroidManifest.xml');
    const activityPath = product.module === 'smvhoroscopeproduction'
      ? 'smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/MainActivity.java'
      : 'smvcalendarproduction/src/main/java/in/smvastroservices/calendar/MainActivity.java';
    const activity = read(activityPath);
    const strings = read(product.module + '/src/main/res/values/strings.xml');
    assert.match(gradle, new RegExp('namespace "' + product.packageName.replaceAll('.', '\\.') + '"'));
    assert.match(gradle, new RegExp('applicationId "' + product.packageName.replaceAll('.', '\\.') + '"'));
    assert.match(gradle, /SMV_ANDROID_KEYSTORE_PATH/);
    assert.match(gradle, /SMV_ANDROID_KEYSTORE_PASSWORD/);
    assert.match(gradle, /SMV_ANDROID_KEY_ALIAS/);
    assert.match(gradle, /SMV_ANDROID_KEY_PASSWORD/);
    assert.match(gradle, /versionName appVersionName/);
    assert.match(gradle, /versionCode appVersionCode/);
    assert.ok(manifest.includes('android:icon="@mipmap/' + product.launcherPrefix + '_launcher"'));
    assert.ok(manifest.includes('android:roundIcon="@mipmap/' + product.launcherPrefix + '_launcher_round"'));
    assert.match(manifest, /android:name=".MainActivity"/);
    assert.match(activity, new RegExp('package ' + product.packageName.replaceAll('.', '\\.') + ';'));
    assert.ok(activity.includes('https://' + product.host + '/?lang=en&source=android-production'));
    assert.ok(activity.includes(product.host), 'The production Activity must allow its dedicated product host.');
    assert.ok(strings.includes('<string name="app_name">' + product.label + '</string>'));
    assert.doesNotMatch(activity, /android-test-standalone/);
  }
});

test('All three production Android apps keep every first-party SMV destination inside the current WebView', () => {
  const activities = [
    read('smvastroproduction/src/main/java/in/smvastroservices/smvastro/MainActivity.java'),
    read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/MainActivity.java'),
    read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/MainActivity.java')
  ];
  const hosts = [
    'smvastroservices.in',
    'www.smvastroservices.in',
    'horoscope.smvastroservices.in',
    'calendar.smvastroservices.in'
  ];

  for (const activity of activities) {
    const routeStart = activity.indexOf('private boolean handleNavigation(Uri uri)');
    const routeEnd = activity.indexOf('private void openExternal(Uri uri)', routeStart);
    assert.ok(routeStart >= 0, 'Each Activity must define its WebView navigation handler.');
    assert.ok(routeEnd > routeStart, 'The navigation handler must remain separate from external URL handling.');
    const handler = activity.slice(routeStart, routeEnd);

    assert.ok(handler.includes('if (isSmvHost(host)) {'));
    assert.ok(handler.includes('return false;'),
      'First-party SMV links must stay in the current WebView.');
    assert.ok(activity.includes('private static boolean isSmvHost(String host)'));
    for (const host of hosts) assert.ok(activity.includes('"' + host + '"'));
    assert.doesNotMatch(handler, /launchSibling|getLaunchIntentForPackage|packageForHost/);
    assert.ok(activity.includes('private void openExternal(Uri uri)'));
    assert.ok(activity.includes('private String resolveStartUrl(Intent intent)'));
    assert.ok(activity.includes('&& isSmvHost(host)) return candidate;'));
  }
});

test('SMV ASTRO and SMV CALENDAR production APKs keep cross-product buttons inside their current WebView', () => {
  const activities = [
    ['SMV ASTRO', read('smvastroproduction/src/main/java/in/smvastroservices/smvastro/MainActivity.java')],
    ['SMV CALENDAR', read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/MainActivity.java')]
  ];
  const hosts = [
    'smvastroservices.in',
    'www.smvastroservices.in',
    'horoscope.smvastroservices.in',
    'calendar.smvastroservices.in'
  ];

  for (const [name, activity] of activities) {
    assert.ok(activity.includes('keepSmvProductNavigationInCurrentWebView(view);'),
      name + ' must install its Android-only product navigation guard after each page load.');
    const start = activity.indexOf('private void keepSmvProductNavigationInCurrentWebView(WebView view)');
    const end = activity.indexOf('private boolean handleNavigation(Uri uri)', start);
    assert.ok(start >= 0 && end > start, name + ' must define a separate product navigation helper.');
    const helper = activity.slice(start, end);
    assert.match(helper, /document\.addEventListener\('click'/);
    assert.match(helper, /new URL\(link\.href,window\.location\.href\)/);
    assert.match(helper, /target\.protocol!=='https:'/);
    assert.match(helper, /event\.preventDefault\(\)/);
    assert.match(helper, /link\.removeAttribute\('target'\)/);
    assert.match(helper, /window\.location\.assign\(target\.href\)/);
    for (const host of hosts) {
      assert.ok(helper.includes("'" + host + "'"), name + ' must allow ' + host + ' in its current WebView.');
    }
  }

  const horoscopeActivity = read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/MainActivity.java');
  assert.equal(horoscopeActivity.includes('keepSmvProductNavigationInCurrentWebView'), false,
    'The requested in-app navigation change is limited to SMV ASTRO and SMV CALENDAR APKs.');

  const astroHtml = read('public/index.html');
  const calendarHtml = read('public/horoscope/calendar/index.html');
  assert.ok(astroHtml.includes('href="https://calendar.smvastroservices.in/"'));
  assert.ok(astroHtml.includes('href="https://horoscope.smvastroservices.in/"'));
  assert.ok(calendarHtml.includes('href="https://smvastroservices.in/"'));
  assert.ok(calendarHtml.includes('href="https://horoscope.smvastroservices.in/"'));
});

test('SMV ASTRO and SMV CALENDAR navigation targets use canonical standalone product hosts', () => {
  const astroHtml = read('public/index.html');
  const calendarHtml = read('public/horoscope/calendar/index.html');
  assert.ok(astroHtml.includes('href="https://calendar.smvastroservices.in/"'));
  assert.ok(astroHtml.includes('href="https://horoscope.smvastroservices.in/"'));
  assert.ok(calendarHtml.includes('href="https://smvastroservices.in/"'));
  assert.ok(calendarHtml.includes('href="https://horoscope.smvastroservices.in/"'));
  assert.ok(calendarHtml.includes('class="calendar-product-nav"'));
});

test('Existing Horoscope and Calendar QA APK modules remain test-only and keep their package IDs', () => {
  assert.match(read('smvhoroscope/build.gradle'), /applicationId "in\.smvastr[o]services\.horoscope\.test"/);
  assert.match(read('smvcalendar/build.gradle'), /applicationId "in\.smvastr[o]services\.calendar\.test"/);
});

test('HOROSCOPE and CALENDAR production launchers use lowercase icon PNGs scaled to 58dp', () => {
  const script = read('prepare-smv-horoscope-calendar-production-icons.sh');
  const helper = read('tools/prepare_android_launcher_icons.py');
  const workflow = read('.github/workflows/build-smv-horoscope-calendar-production-apks.yml');
  const sources = [
    ['icon/horoscope_512.png', 'smvhoroscopeproduction', 'smv_horoscope'],
    ['icon/calendar_512.png', 'smvcalendarproduction', 'smv_calendar']
  ];

  for (const [source, module, resourcePrefix] of sources) {
    const data = fs.readFileSync(path.join(root, source));
    assert.deepEqual([...data.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(data.readUInt32BE(16), 512);
    assert.equal(data.readUInt32BE(20), 512);
    assert.ok(data.length < 700000, source + ' must remain below 700 KB');
    assert.ok(script.includes('copy_product_icon "' + source + '" ' + module + ' ' + resourcePrefix));
    assert.ok(workflow.includes(source));
  }

  assert.ok(script.includes('python3 tools/prepare_android_launcher_icons.py'));
  assert.ok(script.includes('--content-dp 58'));
  assert.ok(helper.includes('CANVAS_DP = 108.0'));
  assert.ok(helper.includes('TARGET_DP = 58.0'));
  assert.ok(helper.includes('58.0 <= args.content_dp <= 58.0'));
  assert.equal(script.includes('cmp -s "$source_icon" "$asset"'), false);
  assert.equal(script.includes('prepare-icons.sh'), false);
  assert.equal(script.includes('SmvProductLauncherIconGenerator'), false);
  assert.equal(script.includes('ICON/SMV'), false);
  assert.equal(workflow.includes('ICON/SMV'), false);
  assert.ok(workflow.includes('tools/prepare_android_launcher_icons.py'));
  assert.equal(script.includes('public/horoscope/'), false);
});
test('Public Horoscope and Calendar APK cards point to the verified Cloudflare release Worker', () => {
  const controller = read('public/horoscope/android-apk-download.mjs');
  const horoscopeHtml = read('public/horoscope/index.html');
  const calendarHtml = read('public/horoscope/calendar/index.html');
  const publicApiConfig = '<script id="smv-apk-release-api-config">window.SMV_APK_RELEASE_API_URL = window.SMV_APK_RELEASE_API_URL || "https://smv-astro-apk-release-api.astroservices.workers.dev";</script>';

  assert.ok(controller.includes("window.SMV_APK_RELEASE_API_URL || ''"));
  assert.ok(controller.includes('if (!configured) return null'));
  assert.ok(controller.includes("allowedWorkerOrigin = 'https://smv-astro-apk-release-api.astroservices.workers.dev'"));
  assert.ok(horoscopeHtml.includes(publicApiConfig), 'Horoscope must configure the public APK release Worker');
  assert.ok(calendarHtml.includes(publicApiConfig), 'Calendar must configure the public APK release Worker');
  assert.ok(horoscopeHtml.indexOf(publicApiConfig) < horoscopeHtml.indexOf('./android-apk-download.mjs'));
  assert.ok(calendarHtml.indexOf(publicApiConfig) < calendarHtml.indexOf('../android-apk-download.mjs'));
  assert.ok(horoscopeHtml.includes('smvHoroscopeAndroidApkSection'));
  assert.ok(calendarHtml.includes('smvCalendarAndroidApkSection'));
  assert.ok(horoscopeHtml.includes('id="smvHoroscopeInstallArea"') && horoscopeHtml.includes('id="installApp"'));
  assert.ok(calendarHtml.includes('id="smvCalendarInstallArea"') && calendarHtml.includes('id="calInstall"'));
  assert.ok(horoscopeHtml.includes('rel="manifest"'));
  assert.ok(horoscopeHtml.includes('pwa.js'));
  assert.ok(calendarHtml.includes('calendar-pwa.mjs'));
});

test('The production release workflow compiles both apps, signs with the existing certificate and publishes separate artifacts', () => {
  const workflow = read('.github/workflows/build-smv-horoscope-calendar-production-apks.yml');
  assert.match(workflow, /:smvhoroscopeproduction:assembleRelease/);
  assert.match(workflow, /:smvcalendarproduction:assembleRelease/);
  assert.match(workflow, /SMV_ANDROID_KEYSTORE_BASE64/);
  assert.match(workflow, /smvastro-release/);
  assert.ok(workflow.includes("github.ref == 'refs/heads/main'"));
  assert.match(workflow, /SMV_HOROSCOPE_ANDROID_VERSION_NAME/);
  assert.match(workflow, /SMV_CALENDAR_ANDROID_VERSION_NAME/);
  assert.ok(workflow.includes('inputs.horoscope_version_name'));
  assert.ok(workflow.includes('inputs.calendar_version_name'));
  assert.match(workflow, /APK Signature Scheme v2/);
  assert.match(workflow, /7a3be159218a38083986dec117c0bd281b3ef42bda65f2bb7b8c9946b5293401/);
  assert.match(workflow, /SMV-HOROSCOPE-PERMANENT-RELEASE-APK/);
  assert.match(workflow, /SMV-CALENDAR-PERMANENT-RELEASE-APK/);
  assert.match(workflow, /if-no-files-found: error/);
});

test('Admin Dashboard exposes separate upload, version history, refresh and delete managers for all three signed apps', () => {
  const html = read('public/index.html');
  const frontend = read('public/smvastro.mjs');
  for (const id of [
    'adminAndroidAppUpload', 'adminAndroidAppHistory',
    'adminHoroscopeAndroidAppUpload', 'adminHoroscopeAndroidAppHistory',
    'adminCalendarAndroidAppUpload', 'adminCalendarAndroidAppHistory'
  ]) assert.ok(html.includes('id="' + id + '"'), 'missing Admin APK manager control: ' + id);
  assert.match(frontend, /SMV_ADMIN_ANDROID_APPS/);
  assert.match(frontend, /loadAdminAndroidAppReleaseFor/);
  assert.match(frontend, /uploadAdminAndroidAppFor/);
  assert.match(frontend, /deleteAdminAndroidAppVersionFor/);
  assert.match(frontend, /admin\/android-apps\/horoscope/);
  assert.match(frontend, /admin\/android-apps\/calendar/);
  assert.match(frontend, /DELETE OLD APK/);
  assert.match(frontend, /current published version cannot be deleted/i);
});

test('Horoscope and Calendar expose independent Pages.dev PWA install controls while retaining .in APK cards', () => {
  const horoscope = read('public/horoscope/index.html');
  const calendar = read('public/horoscope/calendar/index.html');
  const apkController = read('public/horoscope/android-apk-download.mjs');
  const astroApkController = read('public/android-app-install.js');
  assert.ok(apkController.includes('release.versionName'));
  assert.ok(apkController.includes('release.versionCode'));
  assert.ok(apkController.includes("heading.textContent = appName;"));
  assert.equal(apkController.includes('release.uploadedAt'), false);
  assert.equal(apkController.includes('release.storageProvider'), false);
  assert.ok(apkController.includes("download.textContent = 'DOWNLOAD APK'"));
  const horoscopePwa = read('public/horoscope/pwa.js');
  const calendarPwa = read('public/horoscope/calendar/calendar-pwa.mjs');

  assert.ok(horoscope.includes('id="smvHoroscopeAndroidApkSection"'));
  assert.ok(calendar.includes('id="smvCalendarAndroidApkSection"'));
  assert.ok(horoscope.includes('android-apk-download.mjs'));
  assert.ok(calendar.includes('../android-apk-download.mjs'));
  assert.ok(horoscope.includes('id="smvHoroscopeInstallArea"'));
  assert.ok(horoscope.includes('id="installApp"'));
  assert.ok(horoscope.includes('src="./assets/pwa-horoscope-512.png"'));
  assert.ok(calendar.includes('id="smvCalendarInstallArea"'));
  assert.ok(calendar.includes('id="calInstall"'));
  assert.ok(calendar.includes('src="../assets/pwa-calendar-192.svg"'));
  assert.match(horoscopePwa, /installUiEnabled=location\.hostname!=='horoscope\.smvastroservices\.in'/);
  assert.match(calendarPwa, /installUiEnabled=location\.hostname!=='calendar\.smvastroservices\.in'/);
  assert.match(astroApkController, /if \(pagesDevHost\)/);
  assert.match(apkController, /if \(isPagesDevHost\)/);
  assert.match(calendarPwa, /if\(location\.hostname==='smvastroservices\.pages\.dev'\)\{/);
  assert.match(calendarPwa, /if\(location\.hostname==='smvastroservices\.pages\.dev'\)[\s\S]*?const area=document\.getElementById\('smvCalendarInstallArea'\)/);
  assert.match(calendarPwa, /const installUiEnabled=location\.hostname!=='calendar\.smvastroservices\.in'&&!localProductionLighthouse/);
  assert.match(calendarPwa, /if\(!installUiEnabled\)\{hide\(\);return;\}/);
  assert.match(calendar, /host==='smvastroservices\.pages\.dev'\|\|host\.endsWith\('\.smvastroservices\.pages\.dev'\)/);
  assert.match(apkController, /const isPagesDevHost = location\.hostname === 'smvastroservices\.pages\.dev'/);
  assert.match(astroApkController, /const pagesDevHost = location\.hostname === 'smvastroservices\.pages\.dev'/);
  assert.match(apkController, /public\/android-apps\/\' \+ appId/);
  assert.match(apkController, /in\.smvastroservices\.horoscope/);
  assert.match(apkController, /in\.smvastroservices\.calendar/);
  assert.match(apkController, /downloadUrl/);
  assert.match(horoscopePwa, /serviceWorker\.register/);
  assert.match(calendarPwa, /serviceWorker\.register/);
  assert.ok(horoscope.includes('rel="manifest"'));
  assert.ok(calendar.includes('rel="manifest"'));
  assert.ok(calendar.includes('calendarManifest'));
});

test('Horoscope and Calendar bottom Android app cards reuse the SMV ASTRO icon-card presentation', () => {
  const horoscope = read('public/horoscope/index.html');
  const calendar = read('public/horoscope/calendar/index.html');
  const sharedStyles = read('public/horoscope/horoscope.css');
  const cardIconStyles = read('public/horoscope/android-apk-icons.css');
  const calendarTheme = read('public/horoscope/calendar-theme.css');
  const calendarRenderer = read('public/horoscope/calendar-renderer.css');

  assert.ok(horoscope.includes('class="smv-android-apk-section"'));
  assert.ok(calendar.includes('class="smv-android-apk-section"'));
  assert.ok(horoscope.includes('src="assets/android-app-icon-horoscope-source.png'));
  assert.ok(calendar.includes('data-src="../assets/android-app-icon-calendar-source.png'));
  assert.ok(horoscope.includes('android-apk-icons.css'));
  assert.ok(!calendar.includes('android-apk-icons.css'));
  assert.match(calendarRenderer, /smv-android-apk-icon-wrap\{flex:0 0 72px;width:72px;height:72px/);
  assert.match(calendarRenderer, /smv-android-apk-icon-wrap,\.smv-android-apk-icon-wrap img\{width:64px;height:64px\}/);
  assert.match(cardIconStyles, /width:\s*64px/);
  assert.match(cardIconStyles, /width:\s*72px/);
  assert.ok(horoscope.includes('SMV HOROSCOPE</h2>'));
  assert.ok(calendar.includes('SMV CALENDAR</h2>'));
  assert.equal(horoscope.includes('OFFICIAL SIGNED ANDROID APPLICATION'), false);
  assert.equal(calendar.includes('OFFICIAL SIGNED ANDROID APPLICATION'), false);
  assert.equal(horoscope.includes('data-apk-status'), false);
  assert.equal(calendar.includes('data-apk-status'), false);
  assert.ok(horoscope.includes('>DOWNLOAD APK</a>'));
  assert.ok(calendar.includes('>DOWNLOAD APK</a>'));
  for (const html of [horoscope, calendar]) {
    assert.ok(html.includes('class="smv-android-apk-main"'));
    assert.ok(html.includes('class="smv-android-apk-icon-wrap"'));
    assert.ok(html.includes('class="smv-android-apk-copy"'));
    assert.ok(html.includes('class="smv-android-apk-actions"'));
    assert.ok(html.includes('class="smv-android-apk-download"'));
    assert.equal(html.includes('data-apk-version'), false,
      'HOROSCOPE and CALENDAR cards must not display version metadata');
    assert.equal(html.includes('data-apk-status'), false);
    assert.ok(html.includes('data-apk-download'));
    assert.ok(html.indexOf('class="smv-android-apk-main"') < html.indexOf('class="smv-android-apk-actions"'),
      'The Download option must remain below the icon and existing message');
  }
  assert.ok(sharedStyles.includes('.smv-android-apk-main'));
  assert.ok(sharedStyles.includes('white-space:nowrap'));
  assert.ok(sharedStyles.includes('.smv-android-apk-icon-wrap'));
  assert.ok(sharedStyles.includes('.smv-android-apk-copy h2'));
  assert.ok(sharedStyles.includes('.smv-android-apk-download{display:block'));
  assert.ok(sharedStyles.includes('background:#fff;color:#e90046'));
  assert.ok(calendarRenderer.includes('.smv-android-apk-section{'));
  assert.ok(calendarRenderer.includes('.smv-android-apk-card{'));
  assert.ok(calendarRenderer.includes('.smv-android-apk-main{'));
  assert.ok(calendarRenderer.includes('.smv-android-apk-actions{'));
  assert.ok(calendar.includes("document.getElementById('smvCalendarAndroidApkSection')"));
  assert.match(calendar, /devCard\.hidden=true;devCard\.setAttribute\('aria-hidden','true'\)/);
  assert.equal(JSON.parse(read('public/horoscope/manifest-en.webmanifest')).scope, '/horoscope/');
  assert.equal(JSON.parse(read('public/horoscope/calendar/manifest-en.webmanifest')).scope, '/horoscope/calendar/');
});

test('Public APK download controller accepts only signed metadata from the dedicated APK Worker origin', () => {
  const controller = read('public/horoscope/android-apk-download.mjs');
  assert.match(controller, /credentials: 'omit'/);
  assert.match(controller, /mode: 'cors'/);
  assert.match(controller, /expectedPackage/);
  assert.match(controller, /release\.appId !== appId/);
  assert.match(controller, /release\.packageName !== expectedPackage/);
  assert.match(controller, /url\.origin !== origin/);
  assert.match(controller, /url\.pathname !== expectedPath/);
  assert.match(controller, /window\.SMV_APK_RELEASE_API_URL/);
  assert.match(controller, /AbortSignal\.timeout/);
});


test('All three production Android WebViews use network-first Service Worker cache mode without clearing user data', () => {
  const products = [
    'smvastroproduction/src/main/java/in/smvastroservices/smvastro/MainActivity.java',
    'smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/MainActivity.java',
    'smvcalendarproduction/src/main/java/in/smvastroservices/calendar/MainActivity.java'
  ];
  for (const path of products) {
    const activity = read(path);
    assert.ok(activity.includes('import android.webkit.ServiceWorkerController;'), path + ' must enable the platform Service Worker controller');
    assert.ok(activity.includes('import android.webkit.ServiceWorkerWebSettings;'), path + ' must configure Service Worker cache policy');
    assert.ok(activity.includes('settings.setCacheMode(WebSettings.LOAD_DEFAULT);'), path + ' must retain normal online-first WebView HTTP cache');
    assert.ok(activity.includes('ServiceWorkerController.getInstance().getServiceWorkerWebSettings()'), path + ' must configure the Service Worker runtime');
    assert.ok(activity.includes('serviceWorkerSettings.setCacheMode(WebSettings.LOAD_DEFAULT);'), path + ' must keep Service Worker requests online-first');
    assert.ok(activity.includes('serviceWorkerSettings.setBlockNetworkLoads(false);'), path + ' must allow online refresh');
    assert.doesNotMatch(activity, /(?:webView|WebView)\.clearCache\s*\(/, path + ' must not clear WebView storage on launch');
    assert.doesNotMatch(activity, /localStorage\.clear|sessionStorage\.clear|caches\.delete/, path + ' must not clear web app or customer data');
  }
});


test('SMV CALENDAR Android alone requests device location and grants WebView geolocation only to its own HTTPS origin', () => {
  const calendarManifest = read('smvcalendarproduction/src/main/AndroidManifest.xml');
  const calendarActivity = read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/MainActivity.java');
  assert.ok(calendarManifest.includes('android.permission.ACCESS_COARSE_LOCATION'));
  assert.ok(calendarManifest.includes('android.permission.ACCESS_FINE_LOCATION'));
  assert.ok(calendarActivity.includes('settings.setGeolocationEnabled(true)'));
  assert.ok(calendarActivity.includes('onGeolocationPermissionsShowPrompt'));
  assert.ok(calendarActivity.includes('isTrustedCalendarOrigin(origin)'));
  assert.ok(calendarActivity.includes('"https".equalsIgnoreCase(uri.getScheme())'));
  assert.ok(calendarActivity.includes('OWN_HOST.equalsIgnoreCase(uri.getHost())'));
  assert.ok(calendarActivity.includes('requestPermissions(new String[] {'));
  assert.ok(calendarActivity.includes('Manifest.permission.ACCESS_FINE_LOCATION'));
  assert.ok(calendarActivity.includes('Manifest.permission.ACCESS_COARSE_LOCATION'));
  assert.ok(calendarActivity.includes('finishGeolocationPermission(hasLocationPermission())'));
  assert.ok(calendarActivity.includes('callback.invoke(origin, true, false)'));

  const otherManifests = [
    read('smvastroproduction/src/main/AndroidManifest.xml'),
    read('smvhoroscopeproduction/src/main/AndroidManifest.xml')
  ];
  for (const manifest of otherManifests) {
    assert.doesNotMatch(manifest, /android\.permission\.ACCESS_(?:COARSE|FINE)_LOCATION/,
      'Location permission must be added to SMV CALENDAR only.');
  }
  const otherActivities = [
    read('smvastroproduction/src/main/java/in/smvastroservices/smvastro/MainActivity.java'),
    read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/MainActivity.java')
  ];
  for (const activity of otherActivities) {
    assert.doesNotMatch(activity, /setGeolocationEnabled|onGeolocationPermissionsShowPrompt/,
      'The Calendar geolocation bridge must not change ASTRO or HOROSCOPE.');
  }
});




test('Cloudflare Pages serves each product folder internally without redirecting the browser root', async () => {
  const source = read('public/_worker.js');
  const originalHtmlRewriter = globalThis.HTMLRewriter;

  class TestHTMLRewriter {
    constructor() { this.handlers = []; }
    on(selector, handler) {
      this.handlers.push({ selector, handler });
      return this;
    }
    transform(response) {
      return response.text().then(body => {
        for (const entry of this.handlers) {
          if (entry.selector !== 'head') continue;
          const additions = [];
          entry.handler.element({ prepend(value) { additions.push(value); } });
          body = body.replace('<head>', '<head>' + additions.join(''));
        }
        return new Response(body, { status: response.status, headers: response.headers });
      });
    }
  }

  globalThis.HTMLRewriter = TestHTMLRewriter;
  try {
    const moduleUrl = 'data:text/javascript;base64,' + Buffer.from(source, 'utf8').toString('base64');
    const { default: worker } = await import(moduleUrl);
    const products = [
      ['horoscope.smvastroservices.in', '/horoscope/'],
      ['calendar.smvastroservices.in', '/horoscope/calendar/']
    ];

    for (const [host, expectedPath] of products) {
      let assetRequestUrl = null;
      const response = await worker.fetch(new Request('https://' + host + '/?lang=ta'), {
        ASSETS: {
          fetch: async request => {
            assetRequestUrl = new URL(request.url);
            return new Response('<html><head><title>SMV</title></head><body>product</body></html>', {
              status: 200,
              headers: { 'Content-Type': 'text/html; charset=utf-8' }
            });
          }
        }
      });

      assert.equal(assetRequestUrl.hostname, host);
      assert.equal(assetRequestUrl.pathname, expectedPath);
      assert.equal(assetRequestUrl.search, '?lang=ta');
      assert.match(await response.text(), new RegExp('<base href="' + expectedPath + '">'));
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('Location'), null);
    }

    let headAssetPath = null;
    const headResponse = await worker.fetch(
      new Request('https://calendar.smvastroservices.in/', { method: 'HEAD' }),
      {
        ASSETS: {
          fetch: async request => {
            headAssetPath = new URL(request.url).pathname;
            return new Response(null, {
              status: 200,
              headers: { 'Content-Type': 'text/html; charset=utf-8' }
            });
          }
        }
      }
    );
    assert.equal(headAssetPath, '/horoscope/calendar/');
    assert.equal(headResponse.status, 200);
  } finally {
    if (originalHtmlRewriter === undefined) delete globalThis.HTMLRewriter;
    else globalThis.HTMLRewriter = originalHtmlRewriter;
  }
});
test('Standalone Horoscope and Calendar hosts keep their root browser URL while serving the correct Pages product folder', () => {
  const worker = read('public/_worker.js');
  const astroHtml = read('public/index.html');
  const horoscopeHtml = read('public/horoscope/index.html');
  const calendarHtml = read('public/horoscope/calendar/index.html');

  assert.ok(worker.includes("'horoscope.smvastroservices.in': '/horoscope/'"));
  assert.ok(worker.includes("'calendar.smvastroservices.in': '/horoscope/calendar/'"));
  assert.ok(worker.includes("const methodCanServe = request.method === 'GET' || request.method === 'HEAD';"));
  assert.ok(worker.includes('const productEntryPath = PRODUCT_HOST_ENTRY_PATHS[url.hostname.toLowerCase()];'));
  assert.ok(worker.includes("if (methodCanServe && productEntryPath && url.pathname === '/')"));
  assert.ok(worker.includes('const assetUrl = new URL(request.url);'));
  assert.ok(worker.includes('assetUrl.pathname = productEntryPath;'));
  assert.ok(worker.includes('new Request(assetUrl.toString(), request)'));
  assert.ok(worker.includes("new HTMLRewriter()"));
  assert.ok(worker.includes(".on('head',"));
  assert.ok(worker.includes("element.prepend('<base href=\"' + productEntryPath + '\">', { html: true });"));
  assert.ok(worker.includes("contentType.toLowerCase().includes('text/html')"));
  assert.ok(worker.includes("request.method === 'HEAD'"));
  assert.equal(worker.includes('Response.redirect('), false,
    'Custom product host root requests must not redirect the browser to an internal Pages path.');

  assert.ok(astroHtml.includes('href="https://calendar.smvastroservices.in/"'));
  assert.ok(astroHtml.includes('href="https://horoscope.smvastroservices.in/"'));
  assert.ok(horoscopeHtml.includes('<link rel="canonical" href="https://horoscope.smvastroservices.in/">'));
  assert.ok(calendarHtml.includes('<link rel="canonical" href="https://calendar.smvastroservices.in/">'));
  assert.ok(calendarHtml.includes('href="https://horoscope.smvastroservices.in/"'));
});

test('QA/test Android apps also keep every first-party SMV destination inside their own WebView', () => {
  const activities = [
    read('smvastro/src/main/java/in/smvastroservices/test/MainActivity.java'),
    read('smvcalendar/src/main/java/in/smvastroservices/calendar/test/MainActivity.java'),
    read('smvhoroscope/src/main/java/in/smvastroservices/horoscope/test/MainActivity.java')
  ];

  for (const activity of activities) {
    const routeStart = activity.indexOf('private boolean handleNavigation(Uri uri)');
    const routeEnd = activity.indexOf('private void openExternal(Uri uri)', routeStart);
    assert.ok(routeStart >= 0 && routeEnd > routeStart);
    const handler = activity.slice(routeStart, routeEnd);

    assert.ok(handler.includes('if (isSmvHost(host)) {'));
    assert.ok(handler.includes('return false;'),
      'First-party SMV links must stay in the current WebView.');
    assert.doesNotMatch(activity, /launchSibling|getLaunchIntentForPackage|packageForHost|siblingPackage/);
    assert.ok(activity.includes('&& isSmvHost(host)) return candidate;'));
  }
});

test('Every Android app opens the SMV Shoopy store inside its own WebView', () => {
  const activities = [
    'smvastro/src/main/java/in/smvastroservices/test/MainActivity.java',
    'smvcalendar/src/main/java/in/smvastroservices/calendar/test/MainActivity.java',
    'smvhoroscope/src/main/java/in/smvastroservices/horoscope/test/MainActivity.java',
    'smvastroproduction/src/main/java/in/smvastroservices/smvastro/MainActivity.java',
    'smvcalendarproduction/src/main/java/in/smvastroservices/calendar/MainActivity.java',
    'smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/MainActivity.java'
  ].map(read);

  for (const activity of activities) {
    const start = activity.indexOf('private static boolean isSmvHost(String host)');
    const end = activity.indexOf('}', start);
    assert.ok(start >= 0 && end > start);
    assert.ok(activity.slice(start, end).includes('"smvastroservices.store.shoopy.in".equals(host)'),
      'The SMV Shoopy store host must be allowed inside the WebView.');
  }
});
