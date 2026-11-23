import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mapEmbeddedProductPath } from '../public/_worker.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('Production Horoscope and Calendar use their own stable Play Store application IDs', () => {
  const settings = read('settings.gradle');
  assert.match(settings, /include\(["'].*:smvhoroscopeproduction.*:smvcalendarproduction.*["']\)/);

  const products = [
    {
      module: 'smvhoroscopeproduction',
      packageName: 'in.smvastroservices.horoscope',
      homeUrl: 'https://smvastroservices.in/horoscope/?lang=en&source=android-production',
      label: 'SMV HOROSCOPE',
      launcherPrefix: 'smv_horoscope'
    },
    {
      module: 'smvcalendarproduction',
      packageName: 'in.smvastroservices.calendar',
      homeUrl: 'https://smvastroservices.in/horoscope/calendar/?lang=en&source=android-production',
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
    assert.ok(activity.includes(product.homeUrl));
    assert.ok(activity.includes('private static final String OWN_HOST = "smvastroservices.in"'));
    assert.doesNotMatch(activity, /launchSibling|packageForHost|getLaunchIntentForPackage/);
    assert.ok(strings.includes('<string name="app_name">' + product.label + '</string>'));
    assert.doesNotMatch(activity, /android-test-standalone/);
  }
});

test('All three production apps keep every SMV product URL inside their own WebView', () => {
  const activities = [
    'smvastroproduction/src/main/java/in/smvastroservices/smvastro/MainActivity.java',
    'smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/MainActivity.java',
    'smvcalendarproduction/src/main/java/in/smvastroservices/calendar/MainActivity.java'
  ];
  for (const file of activities) {
    const source = read(file);
    const start = source.indexOf('private boolean handleNavigation');
    const end = source.indexOf('private void openExternal', start);
    const navigation = source.slice(start, end);
    assert.match(navigation, /if \(isSmvHost\(host\)\) \{[\s\S]*?return false;/, file);
    assert.doesNotMatch(navigation, /launchSibling|packageForHost|getLaunchIntentForPackage/, file);
    assert.doesNotMatch(source, /launchSibling|packageForHost|getLaunchIntentForPackage/, file);
  }
  const astroManifest = read('smvastroproduction/src/main/AndroidManifest.xml');
  assert.doesNotMatch(astroManifest, /<queries>|in\.smvastroservices\.(?:horoscope|calendar)/);
});

test('Product links use embedded paths and do not force another browser window', () => {
  const astro = read('public/index.html');
  const calendar = read('public/horoscope/calendar/index.html');
  assert.ok(astro.includes('href="/horoscope/"'));
  assert.ok(astro.includes('href="/horoscope/calendar/"'));
  assert.ok(calendar.includes('href="https://smvastroservices.in/" target="_self"'));
  assert.ok(calendar.includes('href="https://horoscope.smvastroservices.in/" target="_self"'));
  const calendarActivity = read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/MainActivity.java');
  assert.ok(calendarActivity.includes('host.endsWith(".smvastroservices.in")'));
  for (const html of [astro, calendar]) {
    assert.doesNotMatch(html, /<a\b(?=[^>]*href="(?:https:\/\/)?(?:www\.)?(?:smvastroservices\.in|horoscope\.smvastroservices\.in|calendar\.smvastroservices\.in)[^"]*")[^>]*target="_blank"/i);
  }
});

test('Native product WebViews do not show PWA install prompts on their embedded main-domain routes', () => {
  const horoscopeActivity = read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/MainActivity.java');
  const calendarActivity = read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/MainActivity.java');
  const horoscopePwa = read('public/horoscope/pwa.js');
  const calendarPwa = read('public/horoscope/calendar/calendar-pwa.mjs');
  assert.ok(horoscopeActivity.includes('https://smvastroservices.in/horoscope/?lang=en&source=android-production'));
  assert.ok(calendarActivity.includes('https://smvastroservices.in/horoscope/calendar/?lang=en&source=android-production'));
  assert.match(horoscopePwa, /new URLSearchParams\(location\.search\)\.get\('source'\)!=='android-production'/);
  assert.match(calendarPwa, /new URLSearchParams\(location\.search\)\.get\('source'\)!=='android-production'/);
});

test('Pages Worker maps Horoscope and Calendar product hosts to embedded asset directories', () => {
  const worker = read('public/_worker.js');
  assert.ok(worker.includes("const HOROSCOPE_HOST = 'horoscope.smvastroservices.in'"));
  assert.ok(worker.includes("const CALENDAR_HOST = 'calendar.smvastroservices.in'"));
  assert.ok(worker.includes("return '/horoscope/index.html'"));
  assert.equal(mapEmbeddedProductPath('horoscope.smvastroservices.in', '/'), '/horoscope/index.html');
  assert.equal(mapEmbeddedProductPath('horoscope.smvastroservices.in', '/index.html'), '/horoscope/index.html');
  assert.equal(mapEmbeddedProductPath('horoscope.smvastroservices.in', '/horoscope'), '/horoscope/index.html');
  assert.equal(mapEmbeddedProductPath('horoscope.smvastroservices.in', '/horoscope/'), '/horoscope/index.html');
  assert.equal(mapEmbeddedProductPath('horoscope.smvastroservices.in', '/horoscope/index.html'), '/horoscope/index.html');
  assert.equal(mapEmbeddedProductPath('horoscope.smvastroservices.in', '/horoscope/assets/logo.png'), '/horoscope/assets/logo.png');
  assert.equal(mapEmbeddedProductPath('calendar.smvastroservices.in', '/'), '/horoscope/calendar/index.html');
  assert.equal(mapEmbeddedProductPath('calendar.smvastroservices.in', '/horoscope/'), '/horoscope/');
  assert.ok(worker.includes("return '/horoscope/calendar/index.html'"));
  assert.ok(worker.includes("return '/horoscope' + path"));
  const horoscope = read('public/horoscope/index.html');
  const calendar = read('public/horoscope/calendar/index.html');
  assert.doesNotMatch(horoscope, /location\.replace\('https:\/\/horoscope\.smvastroservices\.in/);
  assert.doesNotMatch(calendar, /location\.replace\('https:\/\/calendar\.smvastroservices\.in/);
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
  const daily = read('public/horoscope/daily-calendar.mjs');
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
  assert.match(daily, /const pagesDevHost=location\.hostname==='smvastroservices\.pages\.dev'/);
  assert.match(daily, /calendarAppPage&&pagesDevHost\?' hidden aria-hidden="true"':''/);
  assert.match(daily, /if\(calendarAppPage&&!pagesDevHost\)/);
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

  assert.ok(horoscope.includes('class="smv-android-apk-section"'));
  assert.ok(calendar.includes('class="smv-android-apk-section"'));
  assert.ok(horoscope.includes('src="assets/android-app-icon-horoscope-source.png'));
  assert.ok(calendar.includes('src="../assets/android-app-icon-calendar-source.png'));
  assert.ok(horoscope.includes('android-apk-icons.css'));
  assert.ok(calendar.includes('android-apk-icons.css'));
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
  assert.match(calendarTheme, /cal-download-app-link \.cal-app-badge\{display:none\}/);
  assert.ok(read('public/horoscope/daily-calendar.mjs').includes("'#smvCalendarAndroidApkSection'"));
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
