import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

const root = "smvastroproduction/src/main/java/in/smvastroservices/smvastro/";
const astro = read(root + "NativeAstroDashboardActivity.java");
const notifications = read(root + "NativeCallNotifications.java");
const incomingUi = read(root + "IncomingCallActivity.java");
const ringtoneService = read(root + "IncomingCallRingtoneService.java");
const pushService = read(root + "NativePushMessagingService.java");
const astrologer = read(root + "AstroAstrologerDashboard.java");
const customer = read(root + "AstroCustomerDashboard.java");
const manifest = read("smvastroproduction/src/main/AndroidManifest.xml");
const gradle = read("smvastroproduction/build.gradle");
const liveRoom = read("smvlive/src/main/java/in/smvastroservices/live/LiveRoom.java");
const voice = read("smvlive/src/main/java/in/smvastroservices/live/SmvVoice.java");
const renderPush = read("live-session-service.js");
const cloudflarePush = read("cloudflare/backend-api/src/legacy-route-parity-gap-routes.mjs");

test("Native incoming notification preserves the request ID and routes into Astrologer acceptance UI", () => {
  assert.match(notifications, /putExtra\(EXTRA_TYPE,type\)/);
  assert.match(notifications, /putExtra\(EXTRA_SESSION_ID,sessionId\)/);
  assert.match(notifications, /putExtra\(EXTRA_BOOKING_ID,bookingId\)/);
  assert.match(incomingUi, /mainIntent\(this,type,mode,sessionId,bookingId\)/);
  assert.match(astro, /onNewIntent\(Intent intent\)/);
  assert.match(astro, /captureIncomingRequest\(intent\)/);
  assert.match(astro, /routePendingIncomingRequest\(\)/);
  assert.match(astro, /astrologerDash\.openIncomingRequest\(type, mode, session, booking\)/);
  assert.match(astrologer, /public void openIncomingRequest\(String type, String mode, String sessionId, String bookingId\)/);
  assert.match(astrologer, /showIncomingLiveBooking\(match\)/);
  assert.match(astrologer, /showIncomingScheduledBooking\(match\)/);
  assert.match(incomingUi, /choose Accept or Reject/);
  assert.doesNotMatch(incomingUi, /controls are not part of this static build/);
});

test("Live and scheduled booking requests show the matching Accept / Reject / Start controls", () => {
  assert.ok(astrologer.includes('"live.booking.pending".equals(type)'));
  assert.ok(astrologer.includes('showIncomingLiveBooking(booking)'));
  assert.match(astrologer, /kit\.boxButton\(box, "Accept"/);
  assert.match(astrologer, /kit\.boxButton\(box, "Reject"/);
  assert.match(astrologer, /private void showIncomingScheduledBooking\(JSONObject booking\)/);
  assert.match(astrologer, /startScheduledAppointment\(encoded\)/);
  assert.match(astrologer, /startRing\("scheduled_booking"/);
  assert.match(astrologer, /api\.get\("\/astrologer\/appointments"\)/);
});

test("FCM and foreground SSE use one keyed looping Native Android ringtone service", () => {
  assert.match(pushService, /IncomingCallRingtoneService\.startFor\(/);
  assert.match(pushService, /"stop_ringing"\.equals\(type\)/);
  assert.match(astrologer, /IncomingCallRingtoneService\.startFor\(/);
  assert.match(astrologer, /IncomingCallRingtoneService\.stopFor\(/);
  assert.match(ringtoneService, /public static void startFor\(/);
  assert.match(ringtoneService, /player\.setLooping\(true\)/);
  assert.match(ringtoneService, /RING_TIMEOUT_MILLIS/);
  assert.match(ringtoneService, /sameSession/);
  assert.doesNotMatch(astrologer, /RingtoneManager\.getActualDefaultRingtoneUri/);
  assert.match(manifest, /android:launchMode="singleTop"/);
  assert.match(manifest, /android:name="\.IncomingCallRingtoneService"/);
});

test("Android 10 incoming alerts prefer the native looping Ringtone player and retain fallback cleanup", () => {
  assert.match(ringtoneService, /private Ringtone nativeRingtone/);
  assert.match(ringtoneService, /nativeRingtone != null && nativeRingtone\.isPlaying\(\)/);
  assert.match(ringtoneService, /Build\.VERSION\.SDK_INT >= 28/);
  assert.match(ringtoneService, /RingtoneManager\.getRingtone\(this, ringtone\)/);
  assert.match(ringtoneService, /candidate\.setLooping\(true\)/);
  assert.match(ringtoneService, /candidate\.play\(\)/);
  assert.match(ringtoneService, /nativeRingtone\.stop\(\)/);
  assert.match(ringtoneService, /player\.setLooping\(true\)/);
});

test("SMV ASTRO Native requests notification and microphone permissions", () => {
  assert.match(manifest, /android\.permission\.POST_NOTIFICATIONS/);
  assert.match(manifest, /android\.permission\.RECORD_AUDIO/);
  assert.match(astro, /requestPermissions\(new String\[\]\{android\.Manifest\.permission\.POST_NOTIFICATIONS\}/);
  assert.match(astro, /requestPermissions\(new String\[\]\{android\.Manifest\.permission\.RECORD_AUDIO\}/);
  assert.match(astro, /final String displayMessage = safeMessage/);
});

test("Customer and Astrologer use the same native WebRTC LiveRoom with the correct offerer role", () => {
  assert.match(customer, /new LiveRoom\(host, session, true/);
  assert.match(astrologer, /new LiveRoom\(host, session, false/);
  assert.match(liveRoom, /host\.requireMicrophone\(/);
  assert.match(liveRoom, /api\.get\("\/live\/ice-config"\)/);
  assert.match(liveRoom, /new SmvVoice\(kit\.activity, isCustomer/);
  assert.match(liveRoom, /api\.post\("\/live\/sessions\/" \+ enc\(id\) \+ "\/signal"/);
  assert.match(liveRoom, /api\.post\("\/live\/sessions\/" \+ enc\(id\) \+ "\/ready"/);
  assert.match(gradle, /implementation "io\.getstream:stream-webrtc-android:1\.3\.8"/);
});

test("Native WebRTC builds the audio peer, exchanges SDP and ICE, enables remote audio and permits retry after failure", () => {
  assert.match(voice, /PeerConnectionFactory\.builder\(\)\.createPeerConnectionFactory\(\)/);
  assert.match(voice, /peer\.addTrack\(audioTrack/);
  assert.match(voice, /createOffer\(/);
  assert.match(voice, /createAnswer\(/);
  assert.match(voice, /setRemoteDescription\(/);
  assert.match(voice, /addIceCandidate\(/);
  assert.match(voice, /enableRemoteAudio\(/);
  assert.match(voice, /remote instanceof AudioTrack/);
  assert.match(liveRoom, /SmvVoice failedVoice = voice/);
  assert.match(liveRoom, /voice = null/);
  assert.match(liveRoom, /tap Connect to retry/);
});

test("Native FCM registration uses the backend platform and old v8.6 tokens remain compatible", () => {
  assert.match(astro, /put\("platform", "native-android"\)/);
  assert.match(astro, /if \("astrologer"\.equals\(sessionRole\)\) registerPush\(\)/);
  assert.doesNotMatch(astro, /android-native/);
  assert.match(renderPush, /requestedPlatform === 'android-native' \? 'native-android' : requestedPlatform/);
  assert.match(cloudflarePush, /requestedPlatform === 'android-native' \? 'native-android' : requestedPlatform/);
  assert.match(renderPush, /\['web', 'native-android'\]\.includes\(platform\)/);
  assert.match(cloudflarePush, /\['web', 'native-android'\]\.includes\(platform\)/);
});

test("Astrologer dashboard no longer exposes ringtone or push diagnosis controls after correction", () => {
  assert.doesNotMatch(astrologer, /Test Ringtone|Check Ringtone Settings|ringtoneDiagnostic|liveEventStatus|pushRegistrationStatus/);
  assert.doesNotMatch(astro, /setPushRegistrationStatus|setEventConnectionState/);
  assert.doesNotMatch(ringtoneService, /ACTION_TEST_RING|startTest\(Context context\)/);
  assert.doesNotMatch(notifications, /buildRingtoneTestNotification/);
});
