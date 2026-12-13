'use strict';

const { walletLedgerDocId, parseRupeesToPaise } = require('./wallet-service');
const { inspectMessageText } = require('./public/chat-moderation');

const SESSIONS = 'smv_live_sessions';
const BOOKINGS = 'smv_live_bookings';
const WALLETS = 'smv_wallets';
const LEDGER = 'smv_wallet_transactions';
const USERS = 'smv_users';
const ASTROLOGERS = 'smv_astrologers';
const SETTINGS = 'smv_settings';
const DEFAULT_RATE_PAISE = 1000; // Legacy admin display/default only; never used as a Customer's Astrologer rate.
const MAX_SESSION_MINUTES = 1440;
// Keep the initial incoming Call / Chat request visible to the Astrologer for two minutes.
const RING_TIMEOUT_MS = 2 * 60_000;
// Keep the voice-call connection timeout separate from the initial incoming answer window.
const CALL_CONNECT_TIMEOUT_MS = 45_000;
// Give an Astrologer enough time to establish the live Chat after accepting the request.
const CHAT_ACCEPT_TIMEOUT_MS = 5 * 60_000;
const PREPARATION_DURATION_MS = 2 * 60_000 + 15_000;
const DISCONNECT_GRACE_MS = 20_000;
const SCHEDULED_CONNECT_GRACE_MS = 2 * 60_000;
const MAX_MESSAGE_CHARS = 4000;
const MAX_SIGNAL_BYTES = 100_000;

function preparationWindow(acceptedAt = new Date()) {
  const startedAt = acceptedAt instanceof Date ? new Date(acceptedAt.getTime()) : new Date(acceptedAt);
  if (!Number.isFinite(startedAt.getTime())) return null;
  return {
    preparationStartedAt: startedAt,
    preparationUntil: new Date(startedAt.getTime() + PREPARATION_DURATION_MS)
  };
}

function httpError(status, message, code, details) {
  return Object.assign(new Error(message), { httpStatus: status, code, details });
}

function safePaise(value) {
  const n = Number(value ?? 0);
  return Number.isSafeInteger(n) && n >= 0 ? n : 0;
}

function validateLiveBirthDetails(input) {
  const d = input && typeof input === 'object' ? input : {};
  const birthDate = String(d.birthDate || '').trim();
  const birthTime = String(d.birthTime || '').trim();
  const birthPlace = String(d.birthPlace || '').trim();
  const birthGender = String(d.birthGender || '').trim();
  if (!['Male', 'Female', 'Other'].includes(birthGender)) {
    throw httpError(400, 'Choose Male, Female or Other for Customer Gender.', 'LIVE_BIRTH_GENDER_INVALID');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) ||
      !Number.isFinite(Date.parse(birthDate + 'T00:00:00Z')) ||
      new Date(Date.parse(birthDate + 'T00:00:00Z')).toISOString().slice(0, 10) !== birthDate) {
    throw httpError(400, 'Enter a valid Customer Date of Birth.', 'LIVE_BIRTH_DATE_INVALID');
  }
  const indiaToday = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());
  if (birthDate > indiaToday) throw httpError(400, 'Date of Birth cannot be in the future.', 'LIVE_BIRTH_DATE_FUTURE');
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(birthTime)) {
    throw httpError(400, 'Enter a valid Customer Time of Birth.', 'LIVE_BIRTH_TIME_INVALID');
  }
  if (birthPlace.length < 2 || birthPlace.length > 200) {
    throw httpError(400, 'Enter a Customer Birth Place (2–200 characters).', 'LIVE_BIRTH_PLACE_INVALID');
  }
  const latRaw = String(d.birthLatitude ?? '').trim();
  const lonRaw = String(d.birthLongitude ?? '').trim();
  let birthLatitude = null, birthLongitude = null;
  if (latRaw || lonRaw) {
    birthLatitude = Number(latRaw); birthLongitude = Number(lonRaw);
    if (!latRaw || !lonRaw || !Number.isFinite(birthLatitude) || !Number.isFinite(birthLongitude) ||
        birthLatitude < -90 || birthLatitude > 90 || birthLongitude < -180 || birthLongitude > 180) {
      throw httpError(400, 'Birth Place coordinates are invalid. Select a place suggestion or clear the coordinates.', 'LIVE_BIRTH_COORDINATES_INVALID');
    }
  }
  return {
    birthDate, birthTime, birthPlace, birthGender, birthLatitude, birthLongitude,
    birthTimezone: String(d.birthTimezone || '').trim().slice(0, 100)
  };
}

function timestampMillis(value) {
  try {
    if (value && typeof value.toMillis === 'function') return value.toMillis();
    if (value && typeof value.toDate === 'function') return value.toDate().getTime();
    if (value instanceof Date) return value.getTime();
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string') {
      const n = Date.parse(value);
      return Number.isFinite(n) ? n : 0;
    }
  } catch (_) {}
  return 0;
}

function scheduledAppointmentStartAtMs(appointment) {
  const d = appointment || {};
  const date = String(d.preferredDate || '');
  const time = String(d.preferredTime || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return 0;
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const utc = Date.UTC(year, month - 1, day, hour, minute);
  const check = new Date(utc);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return 0;
  return utc - 330 * 60 * 1000; // appointment date/time are India local time (IST)
}

function scheduledAppointmentStartDeadlineMs(appointment) {
  const scheduledAt = scheduledAppointmentStartAtMs(appointment);
  return scheduledAt > 0 ? scheduledAt + SCHEDULED_CONNECT_GRACE_MS : 0;
}

function scheduledConnectionGraceRemainingMs(session, nowMs = Date.now()) {
  const d = session || {};
  if (d.state !== 'connecting' || !d.appointmentId) return 0;
  const connectedAt = timestampMillis(d.connectingAt) || timestampMillis(d.preparationCompletedAt) ||
    timestampMillis(d.acceptedAt) || timestampMillis(d.createdAt);
  const now = Number(nowMs);
  if (!connectedAt || !Number.isFinite(now)) return 0;
  return Math.max(0, connectedAt + SCHEDULED_CONNECT_GRACE_MS - now);
}

function sessionTimerPlan(data, nowMs = Date.now()) {
  const d = data || {};
  let dueAt = 0;
  let reason = '';
  if (d.state === 'preparing') {
    const explicitDeadline = timestampMillis(d.preparationUntil);
    const preparationStart = timestampMillis(d.preparationStartedAt) || timestampMillis(d.acceptedAt);
    dueAt = explicitDeadline || (preparationStart ? preparationStart + PREPARATION_DURATION_MS : 0);
    reason = 'preparation_complete';
  } else if (d.state === 'active') {
    const start = timestampMillis(d.startedAt);
    const minutes = Number(d.minutes || 1);
    if (!start || !Number.isSafeInteger(minutes) || minutes < 1 || minutes > MAX_SESSION_MINUTES) return null;
    dueAt = start + minutes * 60_000;
    reason = 'duration_complete';
  } else if (d.state === 'ringing') {
    const createdAt = timestampMillis(d.createdAt);
    if (!createdAt) return null;
    dueAt = createdAt + RING_TIMEOUT_MS;
    reason = 'no_answer';
  } else if (d.state === 'connecting') {
    const connectedAt = timestampMillis(d.connectingAt) || timestampMillis(d.preparationCompletedAt) ||
      timestampMillis(d.acceptedAt) || timestampMillis(d.createdAt);
    if (!connectedAt) return null;
    dueAt = connectedAt + (d.appointmentId ? SCHEDULED_CONNECT_GRACE_MS : (d.mode === 'chat' ? CHAT_ACCEPT_TIMEOUT_MS : CALL_CONNECT_TIMEOUT_MS));
    reason = 'connection_failed';
  } else {
    return null;
  }
  if (!Number.isFinite(dueAt) || dueAt <= 0) return null;
  const now = Number(nowMs);
  if (!Number.isFinite(now)) return null;
  return { dueAt, reason, delayMs: Math.max(0, dueAt - now) };
}

function scheduledAppointmentStatusForEndedSession(session) {
  if (timestampMillis(session?.startedAt)) return 'completed';
  const reason = String(session?.endReason || '').trim().toLowerCase();
  if (['rejected', 'rejected_by_astrologer'].includes(reason)) return 'rejected';
  if (['connection_failed', 'no_answer', 'missed_by_astrologer', 'scheduled_connection_timeout'].includes(reason)) return 'missed_by_astrologer';
  return 'cancelled';
}

function billableMinutesForElapsedMs(elapsedMs, maximumMinutes) {
  const elapsed = Number(elapsedMs);
  const maximum = Number(maximumMinutes);
  if (!Number.isFinite(elapsed) || elapsed < 0 ||
      !Number.isSafeInteger(maximum) || maximum < 1) return null;
  if (elapsed === 0) return 0;
  // Bill each started minute, but an exact minute boundary remains that minute.
  return Math.min(maximum, Math.max(1, Math.ceil(elapsed / 60_000)));
}

function calculateLiveSessionCharge({ elapsedMs, ratePerMinutePaise, maximumMinutes }) {
  const rate = Number(ratePerMinutePaise);
  const minutes = billableMinutesForElapsedMs(elapsedMs, maximumMinutes);
  if (minutes === null || !Number.isSafeInteger(rate) || rate < 100 || rate > 1_000_000) return null;
  const amountPaise = minutes * rate;
  if (!Number.isSafeInteger(amountPaise)) return null;
  return { elapsedMs: Math.floor(Number(elapsedMs)), billableMinutes: minutes, totalBillableMinutes: minutes, amountPaise };
}

function pricingFromSnapshot(snapshot) {
  const data = snapshot && snapshot.exists ? (snapshot.data() || {}) : {};
  const callRate = Number(data.callRatePaise);
  const chatRate = Number(data.chatRatePaise);
  const maxConcurrent = Number(data.maxConcurrentSessions);
  return {
    callRatePaise: Number.isSafeInteger(callRate) && callRate >= 100 && callRate <= 1_000_000 ? callRate : DEFAULT_RATE_PAISE,
    chatRatePaise: Number.isSafeInteger(chatRate) && chatRate >= 100 && chatRate <= 1_000_000 ? chatRate : DEFAULT_RATE_PAISE,
    maxConcurrentSessions: Number.isSafeInteger(maxConcurrent) && maxConcurrent >= 1 && maxConcurrent <= 3 ? maxConcurrent : 1,
    updatedAt: data.updatedAt || null
  };
}

function commissionFromSnapshot(snapshot) {
  const data = snapshot && snapshot.exists ? (snapshot.data() || {}) : {};
  const astroPercent = Number(data.astroPercent ?? 20);
  const adminPercent = Number(data.adminPercent ?? (100 - astroPercent));
  if (!Number.isFinite(astroPercent) || !Number.isFinite(adminPercent) || astroPercent < 0 || astroPercent > 100 || adminPercent < 0 || adminPercent > 100 || Math.abs(astroPercent + adminPercent - 100) > 0.001) {
    return { astroPercent: 20, adminPercent: 80 };
  }
  return { astroPercent, adminPercent };
}

function frozenBookingCommission(booking, fallback) {
  const astroPercent = Number(booking?.astrologerCommissionPercent);
  const adminPercent = Number(booking?.adminCommissionPercent);
  if (Number.isFinite(astroPercent) && Number.isFinite(adminPercent) && astroPercent >= 0 && astroPercent <= 100 && adminPercent >= 0 && adminPercent <= 100 && Math.abs(astroPercent + adminPercent - 100) <= 0.001) {
    return { astroPercent, adminPercent };
  }
  return fallback;
}

function astrologerRatePaise(astroProfile, mode) {
  const astro = astroProfile || {};
  const kind = String(mode || '').trim().toLowerCase();
  if (!['call', 'chat'].includes(kind)) return null;
  const candidates = kind === 'call'
    ? [astro.callPricePerMinute, astro.pricePerMinute, astro.callRatePerMinute]
    : [astro.chatPricePerMinute, astro.liveChatPricePerMinute, astro.chatRatePerMinute];
  for (const value of candidates) {
    if (value === null || value === undefined || String(value).trim() === '') continue;
    const paise = parseRupeesToPaise(value);
    if (Number.isSafeInteger(paise) && paise >= 100 && paise <= 1_000_000) return paise;
  }
  return null;
}

function maxAffordableMinutes(availableBalancePaise, ratePerMinutePaise) {
  const available = Number(availableBalancePaise);
  const rate = Number(ratePerMinutePaise);
  if (!Number.isSafeInteger(available) || available < 0 ||
      !Number.isSafeInteger(rate) || rate < 100 || rate > 1_000_000) return 0;
  return Math.min(MAX_SESSION_MINUTES, Math.floor(available / rate));
}

function calculateBookingReserveRelease({
  availableBalancePaise, reservedBalancePaise, bonusCreditBalancePaise, reservedBonusCreditPaise,
  releaseAmountPaise, releaseBonusCreditPaise
}) {
  const values = [availableBalancePaise,reservedBalancePaise,bonusCreditBalancePaise,reservedBonusCreditPaise,releaseAmountPaise,releaseBonusCreditPaise].map(Number);
  if (!values.every(Number.isSafeInteger) || values.some(value => value < 0)) return null;
  const [available,reserved,creditAvailable,creditReserved,amount,credit] = values;
  if (reserved < amount || creditReserved < credit) return null;
  const nextAvailable=available+amount,nextReserved=reserved-amount;
  const nextCreditAvailable=creditAvailable+credit,nextCreditReserved=creditReserved-credit;
  const next=[nextAvailable,nextReserved,nextCreditAvailable,nextCreditReserved];
  if(!next.every(Number.isSafeInteger)||next.some(value=>value<0||value>Number.MAX_SAFE_INTEGER)) return null;
  return {availableBalancePaise:nextAvailable,reservedBalancePaise:nextReserved,
    bonusCreditBalancePaise:nextCreditAvailable,reservedBonusCreditPaise:nextCreditReserved,
    releasedAmountPaise:amount,releasedBonusCreditPaise:credit};
}

function safePersonName(...values) {
  for (const value of values) {
    const name = String(value || '').trim().replace(/\s+/g, ' ');
    if (name && name.length <= 120 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(name)) return name;
  }
  return '';
}

function isAstrologerLiveModeEnabled(astroProfile, mode) {
  const astro = astroProfile || {};
  const callEnabled = astro.liveCallEnabled === true;
  const chatEnabled = astro.liveChatEnabled === true;
  const kind = String(mode || '').trim().toLowerCase();
  return kind === 'call' ? callEnabled : kind === 'chat' ? chatEnabled : false;
}

function astrologerManualBusy(astroProfile, activeSessionCountOverride) {
  const astro = astroProfile || {};
  const activeSessionCount = activeSessionCountOverride == null
    ? Number(astro.activeSessionCount || 0)
    : Number(activeSessionCountOverride);
  if (Number.isFinite(activeSessionCount) && activeSessionCount > 0) return false;
  const explicit = String(astro.manualAvailabilityStatus || '').trim().toLowerCase();
  if (explicit) return explicit === 'busy';
  // Older profiles stored a manually chosen Busy only in availabilityStatus.
  return String(astro.availabilityStatus || astro.onlineStatus || '').trim().toLowerCase() === 'busy' &&
    astro.liveSessionBusyManaged !== true;
}

function astrologerAvailabilityStatus(astroProfile, activeSessionCountOverride) {
  const astro = astroProfile || {};
  const activeSessionCount = activeSessionCountOverride == null
    ? Number(astro.activeSessionCount || 0)
    : Number(activeSessionCountOverride);
  if ((Number.isFinite(activeSessionCount) && activeSessionCount > 0) ||
      astrologerManualBusy(astro, activeSessionCount)) return 'busy';
  return astro.liveCallEnabled === true || astro.liveChatEnabled === true ? 'online' : 'offline';
}

function liveSessionSafeView(id, data) {
  const d=data||{};
  return {
    id:String(id),customerUid:String(d.customerUid||''),astrologerUid:String(d.astrologerUid||''),
    astrologerId:String(d.astrologerId||d.astrologerUid||''),
    astrologerName:safePersonName(d.astrologerName,d.astrologerFullName,d.astrologerDisplayName,d.astroName)||'Astrologer',
    customerName:safePersonName(d.customerName,d.customerFullName,d.customerDisplayName)||'Customer',
    appointmentId:String(d.appointmentId||''),
    birthDetails:d.birthDetails&&typeof d.birthDetails==='object'?{
      birthDate:String(d.birthDetails.birthDate||''),birthTime:String(d.birthDetails.birthTime||''),
      birthPlace:String(d.birthDetails.birthPlace||''),
      birthLatitude:d.birthDetails.birthLatitude==null?null:Number(d.birthDetails.birthLatitude),
      birthLongitude:d.birthDetails.birthLongitude==null?null:Number(d.birthDetails.birthLongitude),
      birthTimezone:String(d.birthDetails.birthTimezone||'')
    }:null,
    preparationUntil:timestampMillis(d.preparationUntil)?new Date(timestampMillis(d.preparationUntil)).toISOString():null,
    preparationCompletedAt:timestampMillis(d.preparationCompletedAt)?new Date(timestampMillis(d.preparationCompletedAt)).toISOString():null,
    connectingAt:timestampMillis(d.connectingAt)?new Date(timestampMillis(d.connectingAt)).toISOString():null,
    mode:String(d.mode||''),minutes:Number(d.minutes||0),ratePerMinutePaise:safePaise(d.ratePerMinutePaise),
    reservedAmountPaise:safePaise(d.reservedAmountPaise),reservedBonusCreditPaise:safePaise(d.reservedBonusCreditPaise),
    bonusCreditUsedPaise:safePaise(d.bonusCreditUsedPaise),bonusCreditReleasedPaise:safePaise(d.bonusCreditReleasedPaise),
    status:String(d.status||d.state||''),state:String(d.state||''),
    createdAt:timestampMillis(d.createdAt)?new Date(timestampMillis(d.createdAt)).toISOString():null,
    acceptedAt:timestampMillis(d.acceptedAt)?new Date(timestampMillis(d.acceptedAt)).toISOString():null,
    startedAt:timestampMillis(d.startedAt)?new Date(timestampMillis(d.startedAt)).toISOString():null,
    endedAt:timestampMillis(d.endedAt)?new Date(timestampMillis(d.endedAt)).toISOString():null,
    actualChargePaise:safePaise(d.actualChargePaise),billableMinutes:safePaise(d.billableMinutes),
    releasedAmountPaise:safePaise(d.releasedAmountPaise),endReason:String(d.endReason||''),
    customerReady:d.customerReady===true,astrologerReady:d.astrologerReady===true
  };
}

function createLiveSessionService({ app, db, profileDb = db, FieldValue, crypto, requireUser, isAdminUser, admin, multiProjectFirestore = null }) {
  if (!db || !FieldValue || !crypto || !requireUser || !isAdminUser || !admin || typeof admin.messaging !== 'function') {
    throw new Error('Live Session service requires Firestore, FieldValue, crypto, auth helpers and Firebase Messaging.');
  }

  const walletDomainCutover = multiProjectFirestore?.walletDomainCutoverComplete === true && db !== profileDb;
  const sessionHistoryArchiveWriteDb = !walletDomainCutover && multiProjectFirestore?.enabled &&
    (multiProjectFirestore.sessionHistoryMirrorWritesEnabled || multiProjectFirestore.sessionHistoryBackfillComplete)
    ? multiProjectFirestore.consultationsDb : null;
  const sessionHistoryDb = !walletDomainCutover && multiProjectFirestore?.sessionHistoryBackfillComplete ? multiProjectFirestore.consultationsDb : null;
  const liveDataWriteDb = multiProjectFirestore?.enabled ? multiProjectFirestore.liveDataDb : null;
  const liveDataReadDb = multiProjectFirestore?.liveDataBackfillComplete ? liveDataWriteDb : null;
  const liveDataMirrorWritesEnabled = multiProjectFirestore?.enabled &&
    (multiProjectFirestore.liveDataMirrorWritesEnabled || multiProjectFirestore.liveDataBackfillComplete);
  const eventClients = new Map();
  const timeoutBySession = new Map();
  const timerRetryAttemptsBySession = new Map();
  let timerRestoreRetryAttempt = 0;
  let timerRestoreRetryTimer = null;
  const disconnectByKey = new Map();
  const sessionsByUid = new Map();

  function hash(value) {
    return crypto.createHash('sha256').update(String(value)).digest('hex');
  }
  function numericLiveSessionId(uid, requestId, attempt = 0) {
    const digest = hash('smv-live-session-id:' + uid + ':' + requestId + ':' + attempt);
    return (1_000_000_000n + (BigInt('0x' + digest.slice(0, 16)) % 9_000_000_000n)).toString();
  }

  function sessionRef(id) { return db.collection(SESSIONS).doc(String(id)); }
  const availabilitySyncQueues = new Map();
  async function syncAstrologerAvailabilityToProfile(astrologerUid) {
    const uid = String(astrologerUid || '').trim();
    if (!uid || db === profileDb) return;
    const previous = availabilitySyncQueues.get(uid) || Promise.resolve();
    const current = previous.catch(() => {}).then(async () => {
      const [domainSnap, profileSnap] = await Promise.all([
        db.collection(ASTROLOGERS).doc(uid).get(),
        profileDb.collection(ASTROLOGERS).doc(uid).get()
      ]);
      if (!domainSnap.exists || !profileSnap.exists) return;
      const domainAstro = domainSnap.data() || {};
      const profileAstro = profileSnap.data() || {};
      const activeSessionCount = safePaise(domainAstro.activeSessionCount);
      const availabilityStatus = astrologerAvailabilityStatus({ ...profileAstro, activeSessionCount }, activeSessionCount);
      await profileDb.collection(ASTROLOGERS).doc(uid).set({
        activeSessionCount, availabilityStatus, liveSessionBusyManaged: activeSessionCount > 0,
        updatedAt: FieldValue.serverTimestamp()
      }, { merge: true });
    });
    availabilitySyncQueues.set(uid, current);
    try { await current; }
    finally { if (availabilitySyncQueues.get(uid) === current) availabilitySyncQueues.delete(uid); }
  }
  function annotateSessionStorage(data) {
    const next = { ...data };
    if (sessionHistoryArchiveWriteDb) next.historyArchivedToSecondary = false;
    if (liveDataMirrorWritesEnabled || liveDataReadDb) next.liveAuxStoreReady = true;
    return next;
  }
  async function archiveEndedSessionToSecondary(id, session) {
    if (!sessionHistoryArchiveWriteDb || String(session?.state || '').toLowerCase() !== 'ended') return;
    await sessionHistoryArchiveWriteDb.collection(SESSIONS).doc(String(id))
      .set({ ...session, historyArchivedToSecondary: true }, { merge: true });
    await sessionRef(id).set({ historyArchivedToSecondary: true, updatedAt: nowTimestamp() }, { merge: true });
  }
  async function mirrorLiveRecordToSecondary(sessionId, collectionName, recordId, record, session) {
    if (!liveDataWriteDb || !liveDataMirrorWritesEnabled) return;
    try {
      await liveDataWriteDb.collection(SESSIONS).doc(String(sessionId))
        .collection(collectionName).doc(String(recordId)).set(record, { merge: true });
    } catch (error) {
      // Keep the primary copy authoritative and turn secondary reads off for
      // this session so a delayed/failed mirror can never hide a live message.
      await sessionRef(sessionId).set({ liveAuxStoreReady: false, updatedAt: nowTimestamp() }, { merge: true }).catch(() => {});
      console.warn('[Live Session] Secondary ' + collectionName + ' mirror skipped for ' + sessionId + ':', error?.message || error);
    }
  }
  function bookingRef(id) { return db.collection(BOOKINGS).doc(String(id)); }
  function walletRef(uid) { return db.collection(WALLETS).doc(String(uid)); }
  function astroRef(uid) { return db.collection(ASTROLOGERS).doc(String(uid)); }
  function userRef(uid) { return db.collection(USERS).doc(String(uid)); }
  function pricingRef() { return db.collection(SETTINGS).doc('liveSessionPricing'); }
  function commissionRef() { return db.collection(SETTINGS).doc('commission'); }
  function earningRef(id) { return db.collection('smv_payments').doc('SMV-LIVE-EARN-' + String(id)); }
  function nowTimestamp() { return FieldValue.serverTimestamp(); }
  function notifyAdmin(type, title, message, extra = {}) {
    return profileDb.collection('smv_notifications').add({
      userId: 'admin', audience: 'admin', type, title, message,
      read: false, createdAt: FieldValue.serverTimestamp(), ...extra
    }).catch(error => console.warn('[Live Session] Admin notification skipped:', error?.message || error));
  }

  // Web push tokens are created only by the authenticated Astrologer dashboard.
  // This service uses the existing Firebase Admin app; no client can target another UID.
  async function notifyAstrologerPush(astrologerUid, payload = {}) {
    const uid = String(astrologerUid || '').trim();
    if (!uid) return { sent: 0, failed: 0, registered: 0 };
    try {
      const snap = await profileDb.collection('smv_push_tokens').where('uid', '==', uid).limit(25).get();
      if (snap.empty) return { sent: 0, failed: 0, registered: 0 };
      const title = String(payload.title || 'SMV ASTRO Alert').slice(0, 100);
      const body = String(payload.body || 'Open SMV ASTRO to review the request.').slice(0, 240);
      const data = {
        type: String(payload.type || 'live_alert').slice(0, 40),
        title, body,
        url: '/',
        tag: String(payload.tag || ('smv-live-' + Date.now())).slice(0, 100),
        mode: String(payload.mode || '').slice(0, 12),
        sessionId: String(payload.sessionId || '').slice(0, 180),
        bookingId: String(payload.bookingId || '').slice(0, 180)
      };
      let sent = 0, failed = 0;
      await Promise.all(snap.docs.map(async tokenDoc => {
        const stored = tokenDoc.data() || {};
        const token = String(stored.token || '');
        if (String(stored.uid || '') !== uid || !token) return;
        try {
          await admin.messaging().send({
            token,
            data,
            android: { priority: 'high', ttl: 24 * 60 * 60 * 1000 },
            webpush: { headers: { TTL: '86400', Urgency: 'high' } }
          });
          sent++;
        } catch (error) {
          failed++;
          const code = String(error?.code || '');
          if (['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'].includes(code)) {
            await tokenDoc.ref.delete().catch(() => {});
          }
          console.warn('[Live Push] Delivery failed for an Astrologer device:', code || 'unknown error');
        }
      }));
      return { sent, failed, registered: snap.size };
    } catch (error) {
      console.warn('[Live Push] Notification delivery skipped:', error?.code || error?.message || 'unknown error');
      return { sent: 0, failed: 1, registered: 0 };
    }
  }

  let pricingInitPromise = null;
  async function ensurePricingDocument() {
    if (!pricingInitPromise) {
      pricingInitPromise = db.runTransaction(async tx => {
        const ref = pricingRef();
        const snap = await tx.get(ref);
        if (!snap.exists) {
          tx.create(ref, {
            callRatePaise: DEFAULT_RATE_PAISE,
            chatRatePaise: DEFAULT_RATE_PAISE,
            maxConcurrentSessions: 1,
            currency: 'INR',
            updatedBy: 'system:default',
            updatedAt: nowTimestamp()
          });
        }
      }).catch(error => {
        pricingInitPromise = null;
        throw error;
      });
    }
    return pricingInitPromise;
  }

  async function roleFor(user) {
    if (await isAdminUser(user)) return 'admin';
    const snap = await profileDb.collection(USERS).doc(String(user.uid)).get();
    const role = String(snap.data()?.role || '').trim().toLowerCase();
    if (role === 'astrologer') return 'astrologer';
    // Some existing professional profiles retained an older Customer role during migration.
    // A verified, approved Astrologer document owned by this Firebase UID is authoritative.
    const astroSnap = await profileDb.collection(ASTROLOGERS).doc(String(user.uid)).get();
    if (astroSnap.exists) {
      const astro = astroSnap.data() || {};
      const status = String(astro.status || '').toLowerCase();
      if ((!astro.uid || String(astro.uid) === String(user.uid)) && ['approved', 'active'].includes(status)) return 'astrologer';
    }
    return role === 'customer' ? 'customer' : '';
  }

  function sendTo(uid, payload) {
    const clients = eventClients.get(String(uid));
    if (!clients || !clients.size) return;
    const frame = 'data: ' + JSON.stringify(payload) + '\n\n';
    for (const res of [...clients]) {
      try { res.write(frame); } catch (_) {
        clients.delete(res);
      }
    }
  }

  function sendToParticipants(session, payload) {
    if (!session) return;
    sendTo(session.customerUid, payload);
    sendTo(session.astrologerUid, payload);
  }

  function trackSession(sessionId, customerUid, astrologerUid) {
    for (const uid of [customerUid, astrologerUid]) {
      if (!uid) continue;
      if (!sessionsByUid.has(uid)) sessionsByUid.set(uid, new Set());
      sessionsByUid.get(uid).add(sessionId);
      const timer = disconnectByKey.get(uid + ':' + sessionId);
      if (timer) { clearTimeout(timer); disconnectByKey.delete(uid + ':' + sessionId); }
    }
  }

  function untrackSession(sessionId, customerUid, astrologerUid) {
    for (const uid of [customerUid, astrologerUid]) {
      const set = sessionsByUid.get(uid);
      if (set) {
        set.delete(sessionId);
        if (!set.size) sessionsByUid.delete(uid);
      }
      const timer = disconnectByKey.get(uid + ':' + sessionId);
      if (timer) { clearTimeout(timer); disconnectByKey.delete(uid + ':' + sessionId); }
    }
    const timer = timeoutBySession.get(sessionId);
    if (timer) clearTimeout(timer);
    timeoutBySession.delete(sessionId);
    timerRetryAttemptsBySession.delete(sessionId);
  }

  function scheduleDisconnectEnd(uid, sessionId) {
    const key = uid + ':' + sessionId;
    if (disconnectByKey.has(key)) return;
    const timer = setTimeout(async () => {
      disconnectByKey.delete(key);
      if ((eventClients.get(uid) || new Set()).size) return;
      try {
        const snap = await sessionRef(sessionId).get();
        if (!snap.exists) return;
        const session = snap.data() || {};
        // An Astrologer may close the browser or lock the phone while an incoming
        // request is ringing. Keep that request alive for its existing no-answer
        // timer so the server push can bring the Astrologer back to the app.
        // A Customer disconnect still follows the existing settlement path.
        if (session.state === 'ringing' && String(session.astrologerUid || '') === String(uid)) {
          return;
        }
        const scheduledGraceRemainingMs = scheduledConnectionGraceRemainingMs(session);
        if (scheduledGraceRemainingMs > 0) {
          console.info('[Live Session] Keeping scheduled session open during its connection grace:', JSON.stringify({
            sessionId, uid, remainingMs: scheduledGraceRemainingMs
          }));
          return;
        }
        if (session.state !== 'ended' && session.state !== 'preparing') {
          await endSession(sessionId, '', 'network_disconnect', true);
        }
      } catch (error) {
        console.warn('[Live Session] Disconnect settlement deferred:', error?.message || error);
      }
    }, DISCONNECT_GRACE_MS);
    timer.unref?.();
    disconnectByKey.set(key, timer);
  }

  async function completePreparation(sessionId) {
    const id = String(sessionId || '').trim();
    if (!id) return;
    const ref = sessionRef(id);
    const updated = await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists) return null;
      const data = snap.data() || {};
      if (data.state !== 'preparing') return null;
      const completedAt = new Date();
      const next = {
        state: data.acceptedAt ? 'connecting' : 'ringing',
        preparationCompletedAt: completedAt,
        connectingAt: data.acceptedAt ? completedAt : null,
        updatedAt: nowTimestamp()
      };
      tx.set(ref, next, { merge: true });
      return { ...data, ...next };
    });
    if (!updated) return;
    scheduleSessionTimer(id, updated);
    const view = liveSessionSafeView(id, updated);
    sendTo(updated.customerUid, { type: 'live.session.updated', session: view });
    sendTo(updated.astrologerUid, { type: 'live.session.updated', session: view });
    return view;
  }

  function scheduleSessionTimerRetry(sessionId, data, reason, error) {
    const attempt = (timerRetryAttemptsBySession.get(sessionId) || 0) + 1;
    timerRetryAttemptsBySession.set(sessionId, attempt);
    const retryDelayMs = Math.min(60_000, 5_000 * (2 ** Math.min(attempt - 1, 4)));
    console.error('[Live Session] Timer operation failed; retry queued:', JSON.stringify({
      sessionId, reason, attempt, retryDelayMs,
      errorCode: String(error?.code || ''),
      error: String(error?.message || error || 'Unknown timer operation error')
    }));
    const existing = timeoutBySession.get(sessionId);
    if (existing) clearTimeout(existing);
    const retryTimer = setTimeout(async () => {
      if (timeoutBySession.get(sessionId) === retryTimer) timeoutBySession.delete(sessionId);
      try {
        if (reason === 'preparation_complete') await completePreparation(sessionId);
        else await endSession(sessionId, '', reason, true);
        timerRetryAttemptsBySession.delete(sessionId);
      } catch (retryError) {
        scheduleSessionTimerRetry(sessionId, data, reason, retryError);
      }
    }, retryDelayMs);
    retryTimer.unref?.();
    timeoutBySession.set(sessionId, retryTimer);
  }

  function scheduleSessionTimer(sessionId, data) {
    const existing = timeoutBySession.get(sessionId);
    // Do not replace a backoff retry with an immediate expired-deadline timer.
    if (existing && timerRetryAttemptsBySession.has(sessionId)) return;
    if (existing) clearTimeout(existing);
    timeoutBySession.delete(sessionId);
    const plan = sessionTimerPlan(data);
    if (!plan) return;
    const timer = setTimeout(() => {
      if (timeoutBySession.get(sessionId) === timer) timeoutBySession.delete(sessionId);
      const operation = plan.reason === 'preparation_complete'
        ? completePreparation(sessionId)
        : endSession(sessionId, '', plan.reason, true);
      operation.then(() => timerRetryAttemptsBySession.delete(sessionId))
        .catch(error => scheduleSessionTimerRetry(sessionId, data, plan.reason, error));
    }, plan.delayMs);
    timer.unref?.();
    timeoutBySession.set(sessionId, timer);
  }

  async function loadSessionForParticipant(sessionId, uid) {
    const snap = await sessionRef(sessionId).get();
    if (!snap.exists) throw httpError(404, 'Live session was not found.', 'LIVE_SESSION_NOT_FOUND');
    const data = snap.data() || {};
    if (data.customerUid !== uid && data.astrologerUid !== uid) {
      throw httpError(403, 'This Live Session belongs to another account.', 'LIVE_SESSION_FORBIDDEN');
    }
    const start = timestampMillis(data.startedAt);
    if (data.state === 'active' && start && Date.now() >= start + Number(data.minutes || 1) * 60_000) {
      const result = await endSession(sessionId, '', 'duration_complete', true);
      return { id: sessionId, data: result.session || data };
    }
    return { id: sessionId, data };
  }

  async function getSessionForParticipant(sessionId, uid) {
    const loaded = await loadSessionForParticipant(sessionId, uid);
    return liveSessionSafeView(loaded.id, loaded.data);
  }

  async function reserveInTransaction(tx, { uid, mode, minutes, rate, walletSnapshot, sessionId, reservationType = 'live_session' }) {
    const wallet=walletSnapshot&&walletSnapshot.exists?(walletSnapshot.data()||{}):{};
    const available=safePaise(wallet.availableBalancePaise),reserved=safePaise(wallet.reservedBalancePaise);
    const creditBalance=safePaise(wallet.bonusCreditBalancePaise),reservedCredit=safePaise(wallet.reservedBonusCreditPaise);
    const gross=Number(minutes)*Number(rate);
    if(!Number.isSafeInteger(gross)||gross<0) throw httpError(409,'Session cost is invalid.','LIVE_PRICE_INVALID');
    const creditReserved=Math.min(gross,creditBalance),needed=gross-creditReserved;
    if(!Number.isSafeInteger(needed)||available<needed) throw httpError(409,'Insufficient Wallet balance for the selected duration.','WALLET_INSUFFICIENT_BALANCE',{
      availableBalancePaise:available,requiredBalancePaise:needed,shortfallPaise:needed-available
    });
    const nextAvailable=available-needed,nextReserved=reserved+needed;
    const nextCredit=creditBalance-creditReserved,nextReservedCredit=reservedCredit+creditReserved;
    if(![nextAvailable,nextReserved,nextCredit,nextReservedCredit].every(Number.isSafeInteger)||
       [nextAvailable,nextReserved,nextCredit,nextReservedCredit].some(value=>value<0||value>Number.MAX_SAFE_INTEGER)) {
      throw httpError(409,'Wallet reserve exceeds the supported balance range.','WALLET_BALANCE_OVERFLOW');
    }
    const isBooking=reservationType==='live_booking',ledgerType=isBooking?'live_booking_reserve':'live_session_reserve';
    const now=nowTimestamp();
    tx.set(walletRef(uid),{
      ownerUid:uid,ownerRole:'customer',currency:'INR',availableBalancePaise:nextAvailable,reservedBalancePaise:nextReserved,
      bonusCreditBalancePaise:nextCredit,reservedBonusCreditPaise:nextReservedCredit,
      version:safePaise(wallet.version)+1,createdAt:wallet.createdAt||now,updatedAt:now
    },{merge:true});
    tx.create(db.collection(LEDGER).doc(walletLedgerDocId(ledgerType,sessionId)),{
      ownerUid:uid,ownerRole:'customer',currency:'INR',type:ledgerType,direction:'reserve',amountPaise:needed,
      balanceAfterPaise:nextAvailable,reservedBalanceAfterPaise:nextReserved,
      bonusCreditDeltaPaise:-creditReserved,reservedBonusCreditDeltaPaise:creditReserved,
      bonusCreditBalanceAfterPaise:nextCredit,reservedBonusCreditBalanceAfterPaise:nextReservedCredit,
      idempotencyKey:(isBooking?'live-booking:':'live-session:')+sessionId,
      referenceType:isBooking?'live_booking':'live_session',referenceId:sessionId,
      note:'Wallet reserve for '+(isBooking?'booked Live ':'Live ')+mode+(creditReserved?'; Bonus Credit ₹'+(creditReserved/100).toFixed(2):''),
      status:'posted',createdAt:now
    });
    return {availableBalancePaise:nextAvailable,reservedBalancePaise:nextReserved,reservedAmountPaise:needed,
      bonusCreditBalancePaise:nextCredit,reservedBonusCreditPaise:nextReservedCredit,reservedBonusCreditForSessionPaise:creditReserved};
  }

  function validateActiveAstrologer(astroProfile, expectedUid) {
    const status = String(astroProfile?.status || '').toLowerCase();
    const ownerUid = String(astroProfile?.uid || expectedUid || '');
    if (!['approved', 'active'].includes(status) || ownerUid !== String(expectedUid || '')) {
      throw httpError(409, 'This Astrologer profile is not approved or does not belong to the requested account.', 'LIVE_ASTROLOGER_NOT_APPROVED');
    }
  }

  function makeSession({ id, customerUid, astrologerUid, astroProfile, customerName, birthDetails, mode, minutes, rate, reservedAmount, reservedBonusCreditPaise = 0, state, origin, fingerprint, commission, appointmentId = '' }) {
    const preparation=state==='preparing'?preparationWindow():null;
    const preparationStartedAt=preparation?.preparationStartedAt||null;
    return {
      sessionId:id,customerUid,astrologerUid,appointmentId:String(appointmentId||''),
      astrologerId:astrologerUid,astrologerName:safePersonName(astroProfile.name,astroProfile.fullName,astroProfile.displayName,astroProfile.astrologerName)||'Astrologer',
      customerName:String(customerName||'Customer'),birthDetails:birthDetails||null,
      preparationStartedAt,preparationUntil:preparation?.preparationUntil||null,preparationCompletedAt:null,connectingAt:null,
      mode,minutes,ratePerMinutePaise:rate,reservedAmountPaise:reservedAmount,
      billingModel:'bonus_credit_v1',reservedBonusCreditPaise:safePaise(reservedBonusCreditPaise),
      astrologerCommissionPercent:Number(commission?.astroPercent??20),adminCommissionPercent:Number(commission?.adminPercent??80),
      state,customerReady:false,astrologerReady:false,origin:origin||'direct',payloadFingerprint:fingerprint,
      createdAt:new Date(),updatedAt:nowTimestamp(),acceptedAt:preparationStartedAt,startedAt:null,endedAt:null,
      actualChargePaise:0,billableMinutes:0,releasedAmountPaise:0,bonusCreditUsedPaise:0,bonusCreditReleasedPaise:0
    };
  }

  async function createRequest({ customerUid, astrologerId, mode, minutes, requestId, customerName, birthDetails, appointmentId = '', requireImmediateSession = false }) {
    const uid = String(customerUid || '').trim();
    const astroId = String(astrologerId || '').trim();
    const kind = String(mode || '').trim().toLowerCase();
    const length = Number(minutes);
    const reqId = String(requestId || '').trim();
    const sessionCustomerName = String(customerName || '').trim();
    if (!sessionCustomerName || sessionCustomerName.length > 100 || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sessionCustomerName)) {
      throw httpError(400, 'Enter the Customer name (not an email address).', 'LIVE_CUSTOMER_NAME_INVALID');
    }
    const sessionBirthDetails = validateLiveBirthDetails(birthDetails);
    if (!uid || !astroId || astroId.length > 160) throw httpError(400, 'Select an Astrologer to continue.', 'LIVE_ASTROLOGER_REQUIRED');
    if (!['call', 'chat'].includes(kind)) throw httpError(400, 'Choose Call or Chat.', 'LIVE_MODE_INVALID');
    if (!Number.isSafeInteger(length) || length < 1 || length > MAX_SESSION_MINUTES) {
      throw httpError(400, 'Enter a whole duration from 1 to ' + MAX_SESSION_MINUTES + ' minutes.', 'LIVE_DURATION_INVALID');
    }
    if (reqId.length < 8 || reqId.length > 128) throw httpError(400, 'A valid request ID is required. Please try again.', 'LIVE_REQUEST_ID_INVALID');
    const scheduledAppointmentId = String(appointmentId || '').trim();
    if (scheduledAppointmentId && scheduledAppointmentId.length > 180) throw httpError(400, 'Scheduled booking ID is invalid.', 'LIVE_APPOINTMENT_ID_INVALID');
    const fingerprintPayload = {
      customerUid: uid, astrologerId: astroId, mode: kind, minutes: length,
      customerName: sessionCustomerName, birthDetails: sessionBirthDetails
    };
    const legacyFingerprint = hash(JSON.stringify(fingerprintPayload));
    const fingerprint = hash(JSON.stringify(scheduledAppointmentId
      ? { ...fingerprintPayload, appointmentId: scheduledAppointmentId }
      : fingerprintPayload));
    // Honour idempotent retries created before numeric IDs were introduced.
    const legacyId = hash(uid + ':' + reqId);
    const [legacySessionSnap, legacyBookingSnap] = await Promise.all([
      sessionRef(legacyId).get(), bookingRef(legacyId).get()
    ]);
    if (legacySessionSnap.exists || legacyBookingSnap.exists) {
      const oldSession = legacySessionSnap.exists ? legacySessionSnap.data() || {} : null;
      const oldBooking = legacyBookingSnap.exists ? legacyBookingSnap.data() || {} : null;
      const old = oldSession || oldBooking;
      const canAttachLegacyAppointment = !!scheduledAppointmentId && !old.appointmentId &&
        old.payloadFingerprint === legacyFingerprint;
      if ((old.payloadFingerprint !== fingerprint && !canAttachLegacyAppointment) ||
          old.customerUid !== uid || old.astrologerUid !== astroId) {
        throw httpError(409, 'This request ID was already used for different session details.', 'LIVE_IDEMPOTENCY_CONFLICT');
      }
      if (canAttachLegacyAppointment) {
        const patch = { appointmentId: scheduledAppointmentId, payloadFingerprint: fingerprint, updatedAt: nowTimestamp() };
        await (oldSession ? sessionRef(legacyId) : bookingRef(legacyId)).set(patch, { merge: true });
        Object.assign(old, patch);
      }
      return oldSession
        ? { success: true, kind: 'session', alreadyProcessed: true, session: liveSessionSafeView(legacyId, old) }
        : { success: true, kind: 'booking', alreadyProcessed: true, booking: safeBookingView(legacyId, old) };
    }
    // Stable request keys produce stable ten-digit IDs. Deterministic collision
    // probing keeps the public reference numeric without sacrificing idempotency.
    let id = '';
    for (let attempt = 0; attempt < 32; attempt++) {
      const candidate = numericLiveSessionId(uid, reqId, attempt);
      const [candidateSessionSnap, candidateBookingSnap] = await Promise.all([
        sessionRef(candidate).get(), bookingRef(candidate).get()
      ]);
      const collision = candidateSessionSnap.exists
        ? candidateSessionSnap.data() || {}
        : candidateBookingSnap.exists ? candidateBookingSnap.data() || {} : null;
      if (!collision) { id = candidate; break; }
      if (String(collision.idempotencyRequestId || '') === reqId) {
        if (collision.payloadFingerprint !== fingerprint || collision.customerUid !== uid || collision.astrologerUid !== astroId) {
          throw httpError(409, 'This request ID was already used for different session details.', 'LIVE_IDEMPOTENCY_CONFLICT');
        }
        return candidateSessionSnap.exists
          ? { success: true, kind: 'session', alreadyProcessed: true, session: liveSessionSafeView(candidate, collision) }
          : { success: true, kind: 'booking', alreadyProcessed: true, booking: safeBookingView(candidate, collision) };
      }
    }
    if (!id) throw httpError(503, 'A unique numeric Session ID could not be allocated. Please retry.', 'LIVE_SESSION_ID_EXHAUSTED');
    const sRef = sessionRef(id), bRef = bookingRef(id);
    const aRef = astroRef(astroId), wRef = walletRef(uid), pRef = pricingRef(), cRef = commissionRef();
    // Auth/profile/approval/rates remain authoritative in Project 1; only wallet,
    // live-session records, counters and billing settings share Project 5's transaction.
    const [customerSnap, astroUserSnap, astroProfileSnap] = await Promise.all([
      profileDb.collection(USERS).doc(uid).get(),
      profileDb.collection(USERS).doc(astroId).get(),
      profileDb.collection(ASTROLOGERS).doc(astroId).get()
    ]);
    const txResult = await db.runTransaction(async tx => {
      const [oldSession, oldBooking, astroCounterSnap, walletSnap, pricingSnap, commissionSnap] = await Promise.all([
        tx.get(sRef), tx.get(bRef), tx.get(aRef), tx.get(wRef), tx.get(pRef), tx.get(cRef)
      ]);
      if (oldSession.exists || oldBooking.exists) {
        const old = oldSession.exists ? (oldSession.data() || {}) : (oldBooking.data() || {});
        if (String(old.idempotencyRequestId || '') !== reqId) {
          throw httpError(409, 'A numeric Session ID collision was detected. Retry the request.', 'LIVE_SESSION_ID_COLLISION');
        }
        const canAttachLegacyAppointment = !!scheduledAppointmentId && !old.appointmentId &&
          old.payloadFingerprint === legacyFingerprint;
        if ((old.payloadFingerprint !== fingerprint && !canAttachLegacyAppointment) ||
            old.customerUid !== uid || old.astrologerUid !== astroId) {
          throw httpError(409, 'This request ID was already used for different session details.', 'LIVE_IDEMPOTENCY_CONFLICT');
        }
        if (canAttachLegacyAppointment) {
          const patch = { appointmentId: scheduledAppointmentId, payloadFingerprint: fingerprint, updatedAt: nowTimestamp() };
          tx.set(oldSession.exists ? sRef : bRef, patch, { merge: true });
          Object.assign(old, patch);
        }
        return { kind: oldSession.exists ? 'session' : 'booking', id, data: old, alreadyProcessed: true };
      }
      if (!customerSnap.exists || String(customerSnap.data()?.role || '').toLowerCase() !== 'customer') {
        throw httpError(403, 'Customer login is required to start a Live Session.', 'LIVE_CUSTOMER_REQUIRED');
      }
      if (!astroProfileSnap.exists) throw httpError(404, 'The selected Astrologer was not found.', 'LIVE_ASTROLOGER_NOT_FOUND');
      const currentProfile = astroProfileSnap.data() || {};
      const counter = astroCounterSnap.exists ? (astroCounterSnap.data() || {}) : {};
      const astro = { ...currentProfile, activeSessionCount: safePaise(counter.activeSessionCount) };
      validateActiveAstrologer(astro, astroId);
      if (!isAstrologerLiveModeEnabled(astro, kind)) {
        throw httpError(409,
          'This Astrologer has not enabled Live ' + kind.toUpperCase() + '. Enable that mode to receive requests.',
          'LIVE_MODE_DISABLED');
      }
      const astroUser = astroUserSnap.exists ? (astroUserSnap.data() || {}) : {};
      const astroName = safePersonName(astro.name, astro.fullName, astro.displayName, astro.astrologerName, astroUser.name, astroUser.fullName, astroUser.displayName) || 'Astrologer';
      const pricing = pricingFromSnapshot(pricingSnap);
      const commission = commissionFromSnapshot(commissionSnap);
      const rate = astrologerRatePaise(astro, kind);
      if (!rate) {
        throw httpError(409, (kind === 'call' ? 'Call' : 'Chat') + ' price per minute is not configured for this Astrologer.', 'LIVE_PRICE_UNAVAILABLE');
      }
      const walletData = walletSnap.exists ? (walletSnap.data() || {}) : {};
      const grossRequiredPaise = length * rate;
      const bonusCreditAvailablePaise = Math.min(grossRequiredPaise, safePaise(walletData.bonusCreditBalancePaise));
      const requiredBalancePaise = grossRequiredPaise - bonusCreditAvailablePaise;
      const availableBalancePaise = safePaise(walletData.availableBalancePaise);
      if (!Number.isSafeInteger(requiredBalancePaise) || requiredBalancePaise < 0) {
        throw httpError(409, 'Session cost is invalid.', 'LIVE_PRICE_INVALID');
      }
      if (availableBalancePaise < requiredBalancePaise) {
        throw httpError(409, 'Insufficient Wallet balance for the selected duration.', 'WALLET_INSUFFICIENT_BALANCE', {
          availableBalancePaise, requiredBalancePaise, shortfallPaise: requiredBalancePaise - availableBalancePaise
        });
      }
      const liveCount = safePaise(astro.activeSessionCount);
      if (astrologerManualBusy(astro, liveCount)) {
        throw httpError(409, 'This Astrologer is in Busy mode and is not accepting new Live Call or Chat requests.', 'LIVE_ASTROLOGER_BUSY');
      }
      const availability = astrologerAvailabilityStatus(astro, liveCount);
      // Busy can be session-managed: allow another direct request while the
      // configured concurrent-session capacity still has room. Manual Busy
      // was rejected above and is never queued or reserved.
      const canStartNow = liveCount < pricing.maxConcurrentSessions;
      if (!canStartNow && requireImmediateSession) {
        throw httpError(409, 'The Astrologer has reached the Live Session limit. Finish another session and retry the scheduled Start button.', 'LIVE_ASTROLOGER_BUSY');
      }
      if (!canStartNow) {
        const reserve = await reserveInTransaction(tx, {
          uid, mode: kind, minutes: length, rate, walletSnapshot: walletSnap, sessionId: id, reservationType: 'live_booking'
        });
        const booking = {
          bookingId: id, customerUid: uid, astrologerUid: astroId, astrologerId: astroId,
          astrologerName: astroName, customerName: sessionCustomerName,
          birthDetails: sessionBirthDetails, mode: kind, minutes: length, appointmentId: scheduledAppointmentId,
          ratePerMinutePaise: rate, reservedAmountPaise: reserve.reservedAmountPaise,
          reservedBonusCreditPaise: reserve.reservedBonusCreditForSessionPaise, walletReservationState: 'reserved',
          astrologerCommissionPercent: commission.astroPercent, adminCommissionPercent: commission.adminPercent,
          status: 'pending', origin: 'offline_queue', payloadFingerprint: fingerprint, idempotencyRequestId: reqId,
          createdAt: nowTimestamp(), updatedAt: nowTimestamp(),
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        };
        tx.create(bRef, booking);
        if (availability === 'online' && liveCount >= pricing.maxConcurrentSessions) {
          tx.set(aRef, { availabilityStatus: 'busy', liveSessionBusyManaged: true, updatedAt: nowTimestamp() }, { merge: true });
        }
        return { kind: 'booking', id, data: booking, alreadyProcessed: false, wallet: reserve };
      }
      const customer = customerSnap.data() || {};
      const reserve = await reserveInTransaction(tx, { uid, mode: kind, minutes: length, rate, walletSnapshot: walletSnap, sessionId: id });
      const data = annotateSessionStorage({
        ...makeSession({
          id, customerUid: uid, astrologerUid: astroId, astroProfile: { ...astro, name: astroName },
          customerName: sessionCustomerName, birthDetails: sessionBirthDetails,
          mode: kind, minutes: length, rate, reservedAmount: reserve.reservedAmountPaise,
          reservedBonusCreditPaise: reserve.reservedBonusCreditForSessionPaise,
          state: 'ringing', origin: 'direct', fingerprint, commission, appointmentId: scheduledAppointmentId
        }),
        idempotencyRequestId: reqId
      });
      tx.create(sRef, data);
      const nextCount = liveCount + 1;
      tx.set(aRef, {
        activeSessionCount: nextCount,
        availabilityStatus: nextCount > 0 ? 'busy' : availability,
        liveSessionBusyManaged: nextCount > 0,
        updatedAt: nowTimestamp()
      }, { merge: true });
      return { kind: 'session', id, data, alreadyProcessed: false, wallet: reserve, customerName: customer.name || '' };
    });
    await syncAstrologerAvailabilityToProfile(astroId).catch(error =>
      console.warn('[Live Session] Astrologer availability sync deferred:', error?.message || error));
    if (txResult.kind === 'session') {
      trackSession(id, uid, astroId);
      scheduleSessionTimer(id, txResult.data);
      notifyAdmin('live_session_requested', 'Live ' + kind.toUpperCase() + ' requested',
        sessionCustomerName + ' requested a Live ' + kind.toUpperCase() + ' with ' + String(txResult.data.astrologerName || 'Astrologer') + '.',
        { sessionId: id, customerId: uid, astrologerId: astroId, mode: kind });
      sendTo(astroId, { type: 'live.session.request', session: liveSessionSafeView(id, txResult.data) });
      void notifyAstrologerPush(astroId, {
        type: 'live_request', mode: kind, sessionId: id,
        title: 'Incoming Live ' + kind.toUpperCase(),
        body: 'A Customer is requesting a Live ' + kind.toUpperCase() + '. Open SMV ASTRO to respond.',
        tag: 'smv-session-' + id
      });
      sendTo(uid, { type: 'live.session.updated', session: liveSessionSafeView(id, txResult.data) });
    } else if (txResult.kind === 'booking' && !txResult.alreadyProcessed) {
      notifyAdmin('live_booking_requested', 'Live ' + kind.toUpperCase() + ' booking requested',
        sessionCustomerName + ' booked a Live ' + kind.toUpperCase() + ' with ' + String(txResult.data.astrologerName || 'Astrologer') + '. It will be accepted when the Astrologer is online.',
        { bookingId: id, customerId: uid, astrologerId: astroId, mode: kind });
      sendTo(astroId, { type: 'live.booking.pending', booking: { id, ...txResult.data } });
      void notifyAstrologerPush(astroId, {
        type: 'live_booking', mode: kind, bookingId: id,
        title: 'New Live ' + kind.toUpperCase() + ' Booking',
        body: 'A Customer has requested a Live ' + kind.toUpperCase() + ' booking. Open SMV ASTRO to review.',
        tag: 'smv-booking-' + id
      });
      sendTo(uid, { type: 'live.booking.updated', booking: { id, ...txResult.data } });
    }
    return {
      success: true, kind: txResult.kind, alreadyProcessed: !!txResult.alreadyProcessed,
      session: txResult.kind === 'session' ? liveSessionSafeView(id, txResult.data) : null,
      booking: txResult.kind === 'booking' ? { id, ...txResult.data } : null,
      wallet: txResult.wallet || null
    };
  }

  async function acceptBooking({ bookingId, astrologerUid }) {
    const id = String(bookingId || '').trim();
    const uid = String(astrologerUid || '').trim();
    if (!id || !uid) throw httpError(400, 'Booking ID is required.', 'LIVE_BOOKING_ID_REQUIRED');
    const bRef = bookingRef(id), sRef = sessionRef(id), aRef = astroRef(uid);
    const bookingPreview = await bRef.get();
    if (!bookingPreview.exists) throw httpError(404, 'Pending Live booking was not found.', 'LIVE_BOOKING_NOT_FOUND');
    const previewCustomerUid = String(bookingPreview.data()?.customerUid || '');
    if (!previewCustomerUid) throw httpError(409, 'This booking has no Customer owner and cannot be accepted.', 'LIVE_CUSTOMER_REQUIRED');
    const [astroProfileSnap, astroUserSnap, customerSnap] = await Promise.all([
      profileDb.collection(ASTROLOGERS).doc(uid).get(),
      profileDb.collection(USERS).doc(uid).get(),
      profileDb.collection(USERS).doc(previewCustomerUid).get()
    ]);
    const txResult = await db.runTransaction(async tx => {
      const [bSnap, sSnap, astroCounterSnap, pricingSnap, commissionSnap] = await Promise.all([
        tx.get(bRef), tx.get(sRef), tx.get(aRef), tx.get(pricingRef()), tx.get(commissionRef())
      ]);
      if (!bSnap.exists) throw httpError(404, 'Pending Live booking was not found.', 'LIVE_BOOKING_NOT_FOUND');
      const booking = bSnap.data() || {};
      if (String(booking.customerUid || '') !== previewCustomerUid) {
        throw httpError(409, 'The booking Customer changed during acceptance. Reload the booking and try again.', 'LIVE_BOOKING_CUSTOMER_CHANGED');
      }
      if (booking.astrologerUid !== uid) throw httpError(403, 'This booking belongs to another Astrologer.', 'LIVE_BOOKING_FORBIDDEN');
      if (booking.status === 'accepted' && sSnap.exists) return { id, data: sSnap.data() || {}, alreadyProcessed: true };
      if (booking.status !== 'pending') throw httpError(409, 'This booking is no longer pending.', 'LIVE_BOOKING_NOT_PENDING');
      const created = timestampMillis(booking.createdAt);
      if (created && Date.now() - created > 7 * 24 * 60 * 60 * 1000) {
        await releaseBookingReserveInTransaction(tx, id, booking, 'expired', { endReason: 'booking_expired' });
        return { expired: true, id };
      }
      if (!astroProfileSnap.exists) throw httpError(404, 'Astrologer profile was not found.', 'LIVE_ASTROLOGER_NOT_FOUND');
      const profileAstro = astroProfileSnap.data() || {};
      const astroCounter = astroCounterSnap.exists ? (astroCounterSnap.data() || {}) : {};
      const astro = { ...profileAstro, activeSessionCount: safePaise(astroCounter.activeSessionCount) };
      validateActiveAstrologer(astro, uid);
      if (!isAstrologerLiveModeEnabled(astro, booking.mode)) {
        throw httpError(409,
          'This Astrologer has not enabled Live ' + String(booking.mode || '').toUpperCase() + '. The booking was kept pending.',
          'LIVE_MODE_DISABLED');
      }
      const pricing = pricingFromSnapshot(pricingSnap);
      const commission = frozenBookingCommission(booking, commissionFromSnapshot(commissionSnap));
      const liveCount = safePaise(astro.activeSessionCount);
      const availability = String(astro.availabilityStatus || astro.onlineStatus || 'offline').toLowerCase();
      if (availability !== 'online' || liveCount >= pricing.maxConcurrentSessions) {
        throw httpError(409, 'Set your Astrologer status to Online and finish any active session before accepting this booking.', 'LIVE_ASTROLOGER_BUSY');
      }
      if (sSnap.exists) throw httpError(409, 'A session already exists for this booking.', 'LIVE_BOOKING_SESSION_CONFLICT');
      const wRef = walletRef(booking.customerUid);
      const walletSnap = await tx.get(wRef);
      if (!customerSnap.exists || String(customerSnap.data()?.role || '').toLowerCase() !== 'customer') {
        throw httpError(403, 'The booking Customer account is not available.', 'LIVE_CUSTOMER_REQUIRED');
      }
      const currentRate = astrologerRatePaise(astro, booking.mode);
      // A queued booking freezes the selected Astrologer's per-minute rate.
      // If a legacy booking has no frozen rate, use only that Astrologer's current rate.
      const bookedRate = Number(booking.ratePerMinutePaise);
      const rate = Number.isSafeInteger(bookedRate) && bookedRate >= 100 && bookedRate <= 1_000_000
        ? bookedRate : currentRate;
      const minutes = Number(booking.minutes);
      if (!Number.isSafeInteger(minutes) || minutes < 1 || minutes > MAX_SESSION_MINUTES) {
        throw httpError(409, 'Booking duration is invalid.', 'LIVE_DURATION_INVALID');
      }
      if (!rate) throw httpError(409, 'This Astrologer no longer has a configured per-minute rate for this booking.', 'LIVE_PRICE_UNAVAILABLE');
      const fingerprint = String(booking.payloadFingerprint || hash(id));
      let reserve;
      if (String(booking.walletReservationState || '') === 'reserved') {
        const wallet = walletSnap.exists ? (walletSnap.data() || {}) : {};
        const reservedAmountPaise = Number(booking.reservedAmountPaise);
        const reservedBonusCreditForSessionPaise = safePaise(booking.reservedBonusCreditPaise);
        if (!Number.isSafeInteger(reservedAmountPaise) || reservedAmountPaise < 0 ||
            safePaise(wallet.reservedBalancePaise) < reservedAmountPaise ||
            safePaise(wallet.reservedBonusCreditPaise) < reservedBonusCreditForSessionPaise) {
          throw httpError(409, 'Wallet reserve for this booking does not reconcile. The booking was not accepted.', 'LIVE_BOOKING_WALLET_RESERVE_MISMATCH');
        }
        reserve = {
          availableBalancePaise: safePaise(wallet.availableBalancePaise),
          reservedBalancePaise: safePaise(wallet.reservedBalancePaise),
          reservedAmountPaise,
          bonusCreditBalancePaise: safePaise(wallet.bonusCreditBalancePaise),
          reservedBonusCreditPaise: safePaise(wallet.reservedBonusCreditPaise),
          reservedBonusCreditForSessionPaise
        };
      } else {
        // Backward compatibility: reserve legacy bookings created before prepayment was added.
        reserve = await reserveInTransaction(tx, {
          uid: booking.customerUid, mode: booking.mode, minutes, rate, walletSnapshot: walletSnap,
          sessionId: id, reservationType: 'live_booking'
        });
      }
      const data = annotateSessionStorage(makeSession({
        id, customerUid: booking.customerUid, astrologerUid: uid, astroProfile: astro,
        customerName: booking.customerName || customerSnap.data()?.name || 'Customer',
        birthDetails: booking.birthDetails || null,
        mode: booking.mode, minutes, rate, reservedAmount: reserve.reservedAmountPaise,
        reservedBonusCreditPaise: reserve.reservedBonusCreditForSessionPaise,
        state: 'preparing', origin: 'accepted_booking', fingerprint, commission,
        appointmentId: booking.appointmentId || ''
      }));
      data.acceptedAt = data.preparationStartedAt || new Date();
      tx.create(sRef, data);
      tx.set(bRef, {
        status: 'accepted', sessionId: id, acceptedAt: nowTimestamp(),
        ratePerMinutePaise: rate, reservedAmountPaise: reserve.reservedAmountPaise,
        reservedBonusCreditPaise: reserve.reservedBonusCreditForSessionPaise,
        walletReservationState: 'transferred', updatedAt: nowTimestamp()
      }, { merge: true });
      const nextCount = liveCount + 1;
      tx.set(aRef, {
        activeSessionCount: nextCount,
        availabilityStatus: nextCount > 0 ? 'busy' : availability,
        liveSessionBusyManaged: nextCount > 0,
        updatedAt: nowTimestamp()
      }, { merge: true });
      return { id, data, alreadyProcessed: false, wallet: reserve };
    });
    if (txResult.expired) throw httpError(410, 'This booking has expired.', 'LIVE_BOOKING_EXPIRED');
    void notifyAstrologerPush(uid, {
      type: 'stop_ringing', mode: txResult.data.mode, sessionId: id, bookingId: id,
      title: 'Incoming booking handled', body: 'The Live booking has been handled.',
      tag: 'smv-stop-booking-' + id
    });
    if (!txResult.alreadyProcessed) {
      await syncAstrologerAvailabilityToProfile(uid).catch(error =>
        console.warn('[Live Session] Astrologer availability sync deferred:', error?.message || error));
      trackSession(id, txResult.data.customerUid, txResult.data.astrologerUid);
      scheduleSessionTimer(id, txResult.data);
      if (txResult.data.appointmentId) {
        const appointmentPatch = {
          bookingStatus: 'in_progress', status: 'in_progress', liveSessionId: id,
          updatedAt: FieldValue.serverTimestamp()
        };
        await db.collection('smv_appointments').doc(String(txResult.data.appointmentId)).set(appointmentPatch, { merge: true })
          .catch(error => console.warn('[Live Session] Domain scheduled-booking status update skipped:', error?.message || error));
        if (db !== profileDb) {
          await profileDb.collection('smv_appointments').doc(String(txResult.data.appointmentId)).set(appointmentPatch, { merge: true })
            .catch(error => console.warn('[Live Session] Primary scheduled-booking status sync deferred:', error?.message || error));
        }
      }
      notifyAdmin('live_booking_accepted', 'Live booking accepted',
        String(txResult.data.customerName || 'Customer') + ' Live ' + String(txResult.data.mode || '').toUpperCase() + ' booking was accepted by ' + String(txResult.data.astrologerName || 'Astrologer') + '.',
        { bookingId: id, customerId: txResult.data.customerUid, astrologerId: txResult.data.astrologerUid, mode: txResult.data.mode });
      sendTo(txResult.data.customerUid, { type: 'live.session.request', session: liveSessionSafeView(id, txResult.data) });
      sendTo(txResult.data.astrologerUid, { type: 'live.session.updated', session: liveSessionSafeView(id, txResult.data) });
      sendTo(txResult.data.customerUid, { type: 'live.booking.updated', booking: { id, status: 'accepted', sessionId: id } });
    }
    return { success: true, alreadyProcessed: !!txResult.alreadyProcessed, session: liveSessionSafeView(id, txResult.data), wallet: txResult.wallet || null };
  }

  async function acceptSession(sessionId, astrologerUid) {
    const id = String(sessionId || '').trim(), uid = String(astrologerUid || '').trim();
    const ref = sessionRef(id);
    const result = await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw httpError(404, 'Live session was not found.', 'LIVE_SESSION_NOT_FOUND');
      const session = snap.data() || {};
      if (session.astrologerUid !== uid) throw httpError(403, 'This request belongs to another Astrologer.', 'LIVE_SESSION_FORBIDDEN');
      if (session.state === 'connecting' || session.state === 'active' || (session.state === 'preparing' && !!session.acceptedAt)) return { data: session, alreadyProcessed: true };
      if (session.state !== 'ringing') throw httpError(409, 'This request is no longer ringing.', 'LIVE_SESSION_NOT_RINGING');
      const acceptedAt = new Date();
      const preparation = preparationWindow(acceptedAt);
      if (!preparation) throw httpError(500, 'Unable to start the Horoscope preparation timer.', 'LIVE_PREPARATION_TIMER_INVALID');
      const updated = {
        ...session, state: 'preparing', acceptedAt,
        preparationStartedAt: preparation.preparationStartedAt,
        preparationUntil: preparation.preparationUntil,
        preparationCompletedAt: null, connectingAt: null,
        customerReady: false, astrologerReady: false, updatedAt: nowTimestamp()
      };
      tx.set(ref, {
        state: 'preparing', acceptedAt,
        preparationStartedAt: updated.preparationStartedAt,
        preparationUntil: updated.preparationUntil,
        preparationCompletedAt: null, connectingAt: null,
        customerReady: false, astrologerReady: false, updatedAt: updated.updatedAt
      }, { merge: true });
      return { data: updated, alreadyProcessed: false };
    });
    void notifyAstrologerPush(uid, {
      type: 'stop_ringing', mode: result.data.mode, sessionId: id, bookingId: id,
      title: 'Incoming request handled', body: 'The Live request has been handled.',
      tag: 'smv-stop-session-' + id
    });
    scheduleSessionTimer(id, result.data);
    sendToParticipants(result.data, { type: 'live.session.updated', session: liveSessionSafeView(id, result.data) });
    return { success: true, alreadyProcessed: !!result.alreadyProcessed, session: liveSessionSafeView(id, result.data) };
  }

  async function readySession(sessionId, uid, mediaConnected) {
    const id = String(sessionId || '').trim(), actor = String(uid || '').trim();
    const ref = sessionRef(id);
    const result = await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw httpError(404, 'Live session was not found.', 'LIVE_SESSION_NOT_FOUND');
      const session = snap.data() || {};
      if (session.customerUid !== actor && session.astrologerUid !== actor) throw httpError(403, 'This Live Session belongs to another account.', 'LIVE_SESSION_FORBIDDEN');
      if (session.state === 'ended') throw httpError(409, 'This Live Session has already ended.', 'LIVE_SESSION_ENDED');
      if (!['connecting', 'active'].includes(session.state)) throw httpError(409, 'The other participant has not accepted this session yet.', 'LIVE_SESSION_NOT_ACCEPTED');
      if (session.mode === 'call' && mediaConnected !== true) throw httpError(400, 'Voice Call must be connected before billing starts.', 'LIVE_CALL_NOT_CONNECTED');
      const field = session.customerUid === actor ? 'customerReady' : 'astrologerReady';
      const customerReady = field === 'customerReady' ? true : session.customerReady === true;
      const astrologerReady = field === 'astrologerReady' ? true : session.astrologerReady === true;
      const start = session.state !== 'active' && customerReady && astrologerReady;
      const patch = { [field]: true, updatedAt: nowTimestamp() };
      if (start) {
        patch.state = 'active';
        patch.startedAt = new Date();
        patch.startConfirmedByServer = true;
      }
      tx.set(ref, patch, { merge: true });
      return { data: { ...session, ...patch, customerReady, astrologerReady, state: start ? 'active' : session.state }, started: start };
    });
    if (result.started) {
      trackSession(id, result.data.customerUid, result.data.astrologerUid);
      scheduleSessionTimer(id, result.data);
    }
    sendToParticipants(result.data, { type: 'live.session.updated', session: liveSessionSafeView(id, result.data) });
    return { success: true, started: result.data.state === 'active', session: liveSessionSafeView(id, result.data) };
  }

  async function endSession(sessionId, actorUid, reason, system = false) {
    const id = String(sessionId || '').trim(), actor = String(actorUid || '').trim();
    if (!id) throw httpError(400, 'Live Session ID is required.', 'LIVE_SESSION_ID_REQUIRED');
    const sRef = sessionRef(id);
    const result = await db.runTransaction(async tx => {
      const sSnap = await tx.get(sRef);
      if (!sSnap.exists) throw httpError(404, 'Live session was not found.', 'LIVE_SESSION_NOT_FOUND');
      const session = sSnap.data() || {};
      if (!system && session.customerUid !== actor && session.astrologerUid !== actor) {
        throw httpError(403, 'This Live Session belongs to another account.', 'LIVE_SESSION_FORBIDDEN');
      }
      const wRef = walletRef(session.customerUid), aRef = astroRef(session.astrologerUid), bRef = bookingRef(id);
      const commissionRefDoc = commissionRef(), earningRefDoc = earningRef(id);
      const scheduledAppointmentRef = session.appointmentId
        ? db.collection('smv_appointments').doc(String(session.appointmentId))
        : null;
      const reads = [
        tx.get(wRef), tx.get(aRef), tx.get(bRef), tx.get(pricingRef()), tx.get(commissionRefDoc), tx.get(earningRefDoc)
      ];
      if (scheduledAppointmentRef) reads.push(tx.get(scheduledAppointmentRef));
      const snaps = await Promise.all(reads);
      const [wSnap, aSnap, bSnap, pricingSnap, commissionSnap, earningSnap] = snaps;
      const scheduledAppointmentSnap = scheduledAppointmentRef ? snaps[6] : null;
      const wallet = wSnap.exists ? (wSnap.data() || {}) : {};
      const astro = aSnap.exists ? (aSnap.data() || {}) : {};
      if (session.state === 'ended') {
        if (scheduledAppointmentRef && scheduledAppointmentSnap?.exists) {
          const appointmentStatus = scheduledAppointmentStatusForEndedSession(session);
          const appointment = scheduledAppointmentSnap.data() || {};
          const existingStatus = String(appointment.bookingStatus || appointment.status || '').toLowerCase();
          if (existingStatus !== appointmentStatus || String(appointment.liveSessionId || '') !== id) {
            tx.set(scheduledAppointmentRef, {
              bookingStatus: appointmentStatus, status: appointmentStatus,
              liveSessionId: id, liveEndedAt: session.endedAt || nowTimestamp(), updatedAt: nowTimestamp()
            }, { merge: true });
          }
        }
        return {
          alreadyProcessed: true, session,
          wallet: {
            availableBalancePaise: safePaise(wallet.availableBalancePaise),
            reservedBalancePaise: safePaise(wallet.reservedBalancePaise),
            bonusCreditBalancePaise: safePaise(wallet.bonusCreditBalancePaise),
            reservedBonusCreditPaise: safePaise(wallet.reservedBonusCreditPaise)
          }
        };
      }

      const now = Date.now();
      const startedAt = timestampMillis(session.startedAt);
      const elapsedMs = startedAt ? Math.max(0, now - startedAt) : 0;
      const pricing = calculateLiveSessionCharge({
        elapsedMs, ratePerMinutePaise: safePaise(session.ratePerMinutePaise),
        maximumMinutes: Number(session.minutes || 1)
      });
      if (!pricing) throw httpError(500, 'Unable to calculate the Live Session charge safely.', 'LIVE_BILLING_CALCULATION_FAILED');
      const grossServiceAmountPaise = startedAt ? pricing.amountPaise : 0;
      const reservedBonusCreditPaise = safePaise(session.reservedBonusCreditPaise);
      const bonusCreditUsedPaise = Math.min(grossServiceAmountPaise, reservedBonusCreditPaise);
      const bonusCreditReleasedPaise = reservedBonusCreditPaise - bonusCreditUsedPaise;
      const reservedAmount = safePaise(session.reservedAmountPaise);
      const charge = grossServiceAmountPaise - bonusCreditUsedPaise;
      const release = reservedAmount - charge;
      if (!Number.isSafeInteger(grossServiceAmountPaise) || charge < 0 || release < 0) {
        throw httpError(500, 'Bonus Credit and cash reserves do not reconcile with the Live Session.', 'LIVE_BILLING_CALCULATION_FAILED');
      }

      const currentCommission = commissionFromSnapshot(commissionSnap);
      const savedAstroPercent = Number(session.astrologerCommissionPercent);
      const savedAdminPercent = Number(session.adminCommissionPercent);
      const commission = Number.isFinite(savedAstroPercent) && Number.isFinite(savedAdminPercent) &&
        savedAstroPercent >= 0 && savedAstroPercent <= 100 && savedAdminPercent >= 0 && savedAdminPercent <= 100 &&
        Math.abs(savedAstroPercent + savedAdminPercent - 100) <= 0.001
        ? { astroPercent: savedAstroPercent, adminPercent: savedAdminPercent } : currentCommission;
      const astrologerCommissionPaise = grossServiceAmountPaise > 0 ? Math.round(grossServiceAmountPaise * commission.astroPercent / 100) : 0;
      const adminCommissionPaise = grossServiceAmountPaise - astrologerCommissionPaise;

      const available = safePaise(wallet.availableBalancePaise);
      const reserved = safePaise(wallet.reservedBalancePaise);
      const creditAvailable = safePaise(wallet.bonusCreditBalancePaise);
      const creditReserved = safePaise(wallet.reservedBonusCreditPaise);
      if (reserved < reservedAmount || creditReserved < reservedBonusCreditPaise) {
        throw httpError(409, 'Wallet cash or Bonus Credit reserve does not reconcile with this Live Session. The session was not silently settled.', 'LIVE_WALLET_RESERVE_MISMATCH');
      }
      const nextAvailable = available + release;
      const nextReserved = reserved - reservedAmount;
      const nextCreditAvailable = creditAvailable + bonusCreditReleasedPaise;
      const nextCreditReserved = creditReserved - reservedBonusCreditPaise;
      const nextBalances = [nextAvailable, nextReserved, nextCreditAvailable, nextCreditReserved];
      if (!nextBalances.every(Number.isSafeInteger) ||
          nextBalances.some(value => value < 0 || value > Number.MAX_SAFE_INTEGER)) {
        throw httpError(409, 'Wallet settlement exceeds the supported balance range.', 'WALLET_BALANCE_OVERFLOW');
      }

      const nowServer = nowTimestamp();
      tx.set(wRef, {
        availableBalancePaise: nextAvailable, reservedBalancePaise: nextReserved,
        bonusCreditBalancePaise: nextCreditAvailable, reservedBonusCreditPaise: nextCreditReserved,
        version: safePaise(wallet.version) + 1, updatedAt: nowServer
      }, { merge: true });

      if (charge > 0) {
        const usageRef = db.collection(LEDGER).doc(walletLedgerDocId('live_session_usage', id));
        tx.create(usageRef, {
          ownerUid: session.customerUid, ownerRole: 'customer', currency: 'INR',
          type: 'live_session_usage', direction: 'debit', amountPaise: charge,
          balanceAfterPaise: nextAvailable, reservedBalanceAfterPaise: nextReserved,
          idempotencyKey: 'live-session-usage:' + id, referenceType: 'live_session', referenceId: id,
          note: 'Live ' + session.mode + ' used ' + pricing.billableMinutes + ' started minute(s)',
          status: 'posted', createdAt: nowServer
        });
      }
      if (bonusCreditUsedPaise > 0) {
        const bonusUsedRef = db.collection(LEDGER).doc(walletLedgerDocId('live_session_bonus_credit_used', id));
        tx.create(bonusUsedRef, {
          ownerUid: session.customerUid, ownerRole: 'customer', currency: 'INR',
          type: 'live_session_bonus_credit_used', direction: 'debit', amountPaise: bonusCreditUsedPaise,
          balanceAfterPaise: nextAvailable, reservedBalanceAfterPaise: nextReserved,
          bonusCreditDeltaPaise: 0, reservedBonusCreditDeltaPaise: -bonusCreditUsedPaise,
          bonusCreditBalanceAfterPaise: nextCreditAvailable, reservedBonusCreditBalanceAfterPaise: nextCreditReserved,
          idempotencyKey: 'live-session-bonus-credit-used:' + id, referenceType: 'live_session', referenceId: id,
          note: 'Bonus Credit used for Live ' + session.mode + ' · ₹' + (bonusCreditUsedPaise / 100).toFixed(2),
          status: 'posted', createdAt: nowServer
        });
      }
      if (bonusCreditReleasedPaise > 0) {
        const bonusReleaseRef = db.collection(LEDGER).doc(walletLedgerDocId('live_session_bonus_credit_release', id));
        tx.create(bonusReleaseRef, {
          ownerUid: session.customerUid, ownerRole: 'customer', currency: 'INR',
          type: 'live_session_bonus_credit_release', direction: 'credit', amountPaise: bonusCreditReleasedPaise,
          balanceAfterPaise: nextAvailable, reservedBalanceAfterPaise: nextReserved,
          bonusCreditDeltaPaise: bonusCreditReleasedPaise, reservedBonusCreditDeltaPaise: -bonusCreditReleasedPaise,
          bonusCreditBalanceAfterPaise: nextCreditAvailable, reservedBonusCreditBalanceAfterPaise: nextCreditReserved,
          idempotencyKey: 'live-session-bonus-credit-release:' + id, referenceType: 'live_session', referenceId: id,
          note: 'Unused Bonus Credit returned to Wallet · ₹' + (bonusCreditReleasedPaise / 100).toFixed(2),
          status: 'posted', createdAt: nowServer
        });
      }
      if (release > 0) {
        const releaseRef = db.collection(LEDGER).doc(walletLedgerDocId('live_session_unused_release', id));
        tx.create(releaseRef, {
          ownerUid: session.customerUid, ownerRole: 'customer', currency: 'INR',
          type: 'live_session_unused_release', direction: 'credit', amountPaise: release,
          balanceAfterPaise: nextAvailable, reservedBalanceAfterPaise: nextReserved,
          idempotencyKey: 'live-session-release:' + id, referenceType: 'live_session', referenceId: id,
          note: 'Unused Live ' + session.mode + ' Wallet reserve released', status: 'posted', createdAt: nowServer
        });
      }

      const prevCount = safePaise(astro.activeSessionCount);
      const nextCount = Math.max(0, prevCount - 1);
      const astroPatch = { activeSessionCount: nextCount, updatedAt: nowServer };
      if (String(astro.availabilityStatus || '').toLowerCase() === 'busy' &&
          astro.liveSessionBusyManaged === true && nextCount === 0) {
        astroPatch.availabilityStatus = astrologerAvailabilityStatus(astro, nextCount);
        astroPatch.liveSessionBusyManaged = false;
      }
      tx.set(aRef, astroPatch, { merge: true });

      const requestedReason = String(reason || 'participant_ended').trim().toLowerCase();
      const serverEndReasons = new Set(['duration_complete', 'no_answer', 'connection_failed', 'network_disconnect', 'low_wallet_balance', 'rejected', 'booking_expired']);
      const participantEndReasons = new Set(['participant_ended', 'connection_failed']);
      const finalReason = system
        ? (serverEndReasons.has(requestedReason) ? requestedReason : 'server_ended')
        : (participantEndReasons.has(requestedReason) ? requestedReason : 'participant_ended');
      const finalState = {
        state: 'ended', endedAt: new Date(now), updatedAt: nowServer,
        endedByUid: actor || 'server', endReason: finalReason,
        connectedDurationMs: elapsedMs, billableMinutes: pricing.billableMinutes,
        actualChargePaise: charge, actualServiceAmountPaise: grossServiceAmountPaise,
        bonusCreditUsedPaise, bonusCreditReleasedPaise, releasedAmountPaise: release,
        commissionStatus: grossServiceAmountPaise > 0 ? 'credited' : 'not_applicable',
        astrologerCommissionPercent: commission.astroPercent, adminCommissionPercent: commission.adminPercent,
        astrologerCommissionPaise, adminCommissionPaise,
        astrologerCommissionAmount: astrologerCommissionPaise / 100, adminCommissionAmount: adminCommissionPaise / 100,
        availableBalanceAfterPaise: nextAvailable, reservedBalanceAfterPaise: nextReserved,
        bonusCreditBalanceAfterPaise: nextCreditAvailable, reservedBonusCreditBalanceAfterPaise: nextCreditReserved
      };
      if (grossServiceAmountPaise > 0 && !earningSnap.exists) {
        tx.create(earningRefDoc, {
          paymentId: earningRefDoc.id, type: 'astrologer_earning', source: 'live_session', sourceType: 'live_session',
          sessionId: id, bookingId: session.origin === 'accepted_booking' || session.origin === 'offline_queue' ? id : null,
          customerId: session.customerUid, customerUid: session.customerUid, customerName: session.customerName || 'Customer',
          astrologerId: session.astrologerUid, astrologerName: session.astrologerName || astro.name || 'Astrologer',
          mode: session.mode || 'chat', question: 'Live ' + String(session.mode || 'chat').toUpperCase() + ' with ' + String(session.customerName || 'Customer'),
          grossAmount: grossServiceAmountPaise / 100, grossAmountPaise: grossServiceAmountPaise,
          commissionPercent: commission.astroPercent, commissionAmount: astrologerCommissionPaise / 100,
          earningAmount: astrologerCommissionPaise / 100, earningAmountPaise: astrologerCommissionPaise,
          adminCommissionPercent: commission.adminPercent, adminCommissionAmount: adminCommissionPaise / 100,
          status: 'credited', commissionStatus: 'credited', paymentStatus: 'pending_withdrawal',
          createdAt: nowServer, updatedAt: nowServer
        });
      }
      tx.set(sRef, finalState, { merge: true });
      if (scheduledAppointmentRef && scheduledAppointmentSnap?.exists) {
        const appointmentStatus = scheduledAppointmentStatusForEndedSession({ ...session, ...finalState, endReason: finalReason });
        tx.set(scheduledAppointmentRef, {
          bookingStatus: appointmentStatus, status: appointmentStatus,
          liveSessionId: id, liveEndedAt: nowServer, updatedAt: nowServer
        }, { merge: true });
      }
      if (bSnap.exists) {
        tx.set(bRef, {
          status: startedAt ? 'completed' : (finalReason === 'rejected' ? 'rejected' : 'cancelled'),
          endedAt: nowServer, endReason: finalReason, actualChargePaise: charge,
          releasedAmountPaise: release, bonusCreditReleasedPaise,
          walletReservationState: 'settled', updatedAt: nowServer
        }, { merge: true });
      }
      return {
        alreadyProcessed: false, session: { ...session, ...finalState },
        wallet: {
          availableBalancePaise: nextAvailable, reservedBalancePaise: nextReserved,
          bonusCreditBalancePaise: nextCreditAvailable, reservedBonusCreditPaise: nextCreditReserved
        }
      };
    });
    void notifyAstrologerPush(result.session.astrologerUid, {
      type: 'stop_ringing', mode: result.session.mode, sessionId: id, bookingId: id,
      title: 'Incoming request ended', body: 'The Live request has ended.',
      tag: 'smv-stop-session-' + id
    });
    if (sessionHistoryArchiveWriteDb && result.session?.state === 'ended') {
      void archiveEndedSessionToSecondary(id, result.session).catch(error =>
        console.warn('[Live Session] Secondary history archive deferred:', error?.message || error));
    }
    untrackSession(id, result.session.customerUid, result.session.astrologerUid);
    await syncAstrologerAvailabilityToProfile(result.session.astrologerUid).catch(error =>
      console.warn('[Live Session] Astrologer availability sync deferred:', error?.message || error));
    if (result.session.appointmentId) {
      const appointmentStatus = scheduledAppointmentStatusForEndedSession(result.session);
      const appointmentPatch = {
        bookingStatus: appointmentStatus, status: appointmentStatus, liveSessionId: id,
        liveEndedAt: result.session.endedAt || nowTimestamp(), updatedAt: nowTimestamp()
      };
      await profileDb.collection('smv_appointments').doc(String(result.session.appointmentId))
        .set(appointmentPatch, { merge: true })
        .catch(error => console.warn('[Live Session] Primary scheduled-booking status sync deferred:', error?.message || error));
    }
    if (!result.alreadyProcessed) {
      const endedEvent = {
        type: 'live.session.ended', session: liveSessionSafeView(id, result.session),
        message: String(result.session.endReason || '') === 'low_wallet_balance'
          ? 'Low Wallet Balance — Session ended'
          : (String(result.session.endReason || '') === 'duration_complete'
            ? 'Selected session duration completed.'
            : (String(result.session.endReason || '') === 'connection_failed'
              ? 'Connection failed. Unused Wallet reserve released.'
              : 'Session ended. Unused Wallet reserve released.'))
      };
      sendTo(result.session.customerUid, { ...endedEvent, wallet: result.wallet });
      sendTo(result.session.astrologerUid, endedEvent);
    }
    return {
      success: true, alreadyProcessed: !!result.alreadyProcessed,
      session: liveSessionSafeView(id, result.session), wallet: result.wallet
    };
  }

async function releaseBookingReserveInTransaction(tx, id, booking, status, extra = {}) {
    const patch = { status, updatedAt: nowTimestamp(), ...extra };
    if (String(booking.walletReservationState || '') === 'reserved') {
      const uid = String(booking.customerUid || '').trim();
      if (!uid) throw httpError(409, 'This booking has no Wallet owner for its reservation.', 'LIVE_BOOKING_WALLET_RESERVE_MISMATCH');
      const wRef = walletRef(uid);
      const wSnap = await tx.get(wRef);
      if (!wSnap.exists) throw httpError(409, 'Wallet reserve for this booking is missing. The booking was not silently cancelled.', 'LIVE_BOOKING_WALLET_RESERVE_MISMATCH');
      const wallet = wSnap.data() || {};
      const released = calculateBookingReserveRelease({
        availableBalancePaise: wallet.availableBalancePaise,
        reservedBalancePaise: wallet.reservedBalancePaise,
        bonusCreditBalancePaise: wallet.bonusCreditBalancePaise,
        reservedBonusCreditPaise: wallet.reservedBonusCreditPaise,
        releaseAmountPaise: booking.reservedAmountPaise,
        releaseBonusCreditPaise: booking.reservedBonusCreditPaise
      });
      if (!released) throw httpError(409, 'Wallet cash or Bonus Credit reserve for this booking does not reconcile. No cancellation or refund was silently recorded.', 'LIVE_BOOKING_WALLET_RESERVE_MISMATCH');
      tx.set(wRef, {
        availableBalancePaise: released.availableBalancePaise,
        reservedBalancePaise: released.reservedBalancePaise,
        bonusCreditBalancePaise: released.bonusCreditBalancePaise,
        reservedBonusCreditPaise: released.reservedBonusCreditPaise,
        version: safePaise(wallet.version) + 1, updatedAt: nowTimestamp()
      }, { merge: true });
      if (released.releasedAmountPaise > 0) {
        const ledgerRef = db.collection(LEDGER).doc(walletLedgerDocId('live_booking_unused_release', id));
        tx.create(ledgerRef, {
          ownerUid: uid, ownerRole: 'customer', currency: 'INR',
          type: 'live_booking_unused_release', direction: 'credit',
          amountPaise: released.releasedAmountPaise,
          availableDeltaPaise: released.releasedAmountPaise,
          reservedDeltaPaise: -released.releasedAmountPaise,
          balanceAfterPaise: released.availableBalancePaise,
          reservedBalanceAfterPaise: released.reservedBalancePaise,
          idempotencyKey: 'live-booking-release:' + id, referenceType: 'live_booking', referenceId: id,
          note: 'Unused Wallet cash reserve released for Live ' + String(booking.mode || 'booking'),
          status: 'posted', createdAt: nowTimestamp()
        });
      }
      if (released.releasedBonusCreditPaise > 0) {
        const creditLedgerRef = db.collection(LEDGER).doc(walletLedgerDocId('live_booking_bonus_credit_release', id));
        tx.create(creditLedgerRef, {
          ownerUid: uid, ownerRole: 'customer', currency: 'INR',
          type: 'live_booking_bonus_credit_release', direction: 'credit',
          amountPaise: released.releasedBonusCreditPaise,
          bonusCreditDeltaPaise: released.releasedBonusCreditPaise,
          reservedBonusCreditDeltaPaise: -released.releasedBonusCreditPaise,
          balanceAfterPaise: released.availableBalancePaise,
          reservedBalanceAfterPaise: released.reservedBalancePaise,
          bonusCreditBalanceAfterPaise: released.bonusCreditBalancePaise,
          reservedBonusCreditBalanceAfterPaise: released.reservedBonusCreditPaise,
          idempotencyKey: 'live-booking-bonus-credit-release:' + id,
          referenceType: 'live_booking', referenceId: id,
          note: 'Unused Bonus Credit released for Live ' + String(booking.mode || 'booking'),
          status: 'posted', createdAt: nowTimestamp()
        });
      }
      patch.walletReservationState = 'released';
      patch.releasedAmountPaise = released.releasedAmountPaise;
      patch.bonusCreditReleasedPaise = released.releasedBonusCreditPaise;
      patch.bonusCreditBalanceAfterPaise = released.bonusCreditBalancePaise;
    }
    tx.set(bookingRef(id), patch, { merge: true });
    return { ...booking, ...patch };
  }

async function rejectOrCancel(sessionId, user, reason) {
    const snap = await sessionRef(sessionId).get();
    if (!snap.exists) throw httpError(404, 'Live session was not found.', 'LIVE_SESSION_NOT_FOUND');
    const session = snap.data() || {};
    if (session.state === 'active') throw httpError(409, 'An active session must be ended, not rejected.', 'LIVE_SESSION_ALREADY_ACTIVE');
    if (session.astrologerUid !== user.uid && session.customerUid !== user.uid) {
      throw httpError(403, 'This Live Session belongs to another account.', 'LIVE_SESSION_FORBIDDEN');
    }
    if (reason === 'rejected' && session.astrologerUid !== user.uid) {
      throw httpError(403, 'Only the Astrologer can reject an incoming request.', 'LIVE_SESSION_FORBIDDEN');
    }
    // The route has already authorized this exact participant action. Treat the reason as a trusted workflow result.
    return endSession(sessionId, user.uid, reason, true);
  }

  async function rejectBooking(bookingId, astrologerUid) {
    const id = String(bookingId || '').trim();
    const uid = String(astrologerUid || '').trim();
    if (!id || !uid) throw httpError(400, 'Booking ID is required.', 'LIVE_BOOKING_ID_REQUIRED');
    const ref = bookingRef(id);
    const result = await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw httpError(404, 'Live booking was not found.', 'LIVE_BOOKING_NOT_FOUND');
      const booking = snap.data() || {};
      if (booking.astrologerUid !== uid) throw httpError(403, 'This booking belongs to another Astrologer.', 'LIVE_BOOKING_FORBIDDEN');
      if (booking.status !== 'pending') throw httpError(409, 'Only pending Live bookings can be rejected.', 'LIVE_BOOKING_NOT_PENDING');
      const expiresAt = timestampMillis(booking.expiresAt) || (timestampMillis(booking.createdAt) + 7 * 24 * 60 * 60 * 1000);
      if (expiresAt && Date.now() >= expiresAt) {
        return await releaseBookingReserveInTransaction(tx, id, booking, 'expired', { endReason: 'booking_expired' });
      }
      return await releaseBookingReserveInTransaction(tx, id, booking, 'rejected', { rejectedAt: nowTimestamp(), endReason: 'rejected_by_astrologer' });
    });
    void notifyAstrologerPush(uid, {
      type: 'stop_ringing', sessionId: id, bookingId: id,
      title: 'Incoming booking handled', body: 'The Live booking has been handled.',
      tag: 'smv-stop-booking-' + id
    });
    sendTo(result.customerUid, { type: 'live.booking.updated', booking: { id, status: result.status } });
    sendTo(uid, { type: 'live.booking.updated', booking: { id, status: result.status } });
    return { success: true, booking: safeBookingView(id, result) };
  }

  async function cancelBooking(bookingId, userUid) {
    const id = String(bookingId || '').trim();
    const ref = bookingRef(id);
    const result = await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw httpError(404, 'Live booking was not found.', 'LIVE_BOOKING_NOT_FOUND');
      const booking = snap.data() || {};
      if (booking.customerUid !== userUid) throw httpError(403, 'This booking belongs to another Customer.', 'LIVE_BOOKING_FORBIDDEN');
      if (booking.status !== 'pending') throw httpError(409, 'Only pending bookings can be cancelled.', 'LIVE_BOOKING_NOT_PENDING');
      const expiresAt = timestampMillis(booking.expiresAt) || (timestampMillis(booking.createdAt) + 7 * 24 * 60 * 60 * 1000);
      if (expiresAt && Date.now() >= expiresAt) {
        return { ...(await releaseBookingReserveInTransaction(tx, id, booking, 'expired', { endReason: 'booking_expired' })), bookingId: id };
      }
      return { ...(await releaseBookingReserveInTransaction(tx, id, booking, 'cancelled', { cancelledAt: nowTimestamp() })), bookingId: id };
    });
    void notifyAstrologerPush(result.astrologerUid, {
      type: 'stop_ringing', sessionId: id, bookingId: id,
      title: 'Booking cancelled', body: 'The Customer cancelled the Live booking.',
      tag: 'smv-stop-booking-' + id
    });
    sendTo(result.astrologerUid, { type: 'live.booking.updated', booking: { id, status: result.status } });
    sendTo(result.customerUid, { type: 'live.booking.updated', booking: { id, status: result.status } });
    return { success: true, booking: safeBookingView(id, result) };
  }

  async function sendMessage(sessionId, senderUid, text) {
    const body = String(text || '').trim();
    if (!body || body.length > MAX_MESSAGE_CHARS) {
      throw httpError(400, 'Enter a message of up to 4,000 characters.', 'LIVE_MESSAGE_INVALID');
    }
    const moderation = inspectMessageText(body);
    if (!moderation.allowed && moderation.reason === 'abusive_language') {
      throw httpError(400, moderation.message, 'LIVE_MESSAGE_ABUSIVE_LANGUAGE');
    }
    // The write transaction below re-reads and revalidates the participant/session,
    // so do not perform an extra Firestore read before entering that transaction.
    const sRef = sessionRef(sessionId);
    const msgRef = sRef.collection('messages').doc(crypto.randomUUID());
    const message = {
      messageId: msgRef.id, sessionId: String(sessionId), senderUid,
      text: body, createdAt: new Date()
    };
    let session;
    try {
      session = await db.runTransaction(async tx => {
      const snap = await tx.get(sRef);
      if (!snap.exists) throw httpError(404, 'Live session was not found.', 'LIVE_SESSION_NOT_FOUND');
      const current = snap.data() || {};
      if (current.customerUid !== senderUid && current.astrologerUid !== senderUid) {
        throw httpError(403, 'This Live Session belongs to another account.', 'LIVE_SESSION_FORBIDDEN');
      }
      if (current.mode !== 'chat') throw httpError(409, 'Text messages are available only in a Live Chat session.', 'LIVE_MODE_MISMATCH');
      if (current.state !== 'active') throw httpError(409, 'Messages can only be sent during an active Live Chat.', 'LIVE_SESSION_NOT_ACTIVE');
      const start = timestampMillis(current.startedAt);
      if (!start || Date.now() >= start + Number(current.minutes || 1) * 60_000) {
        throw httpError(409, 'The Live Chat duration has ended.', 'LIVE_SESSION_ENDED');
      }
      tx.create(msgRef, message);
      return current;
      });
    } catch (error) {
      // Preserve the pre-read expiry side effect without paying for a separate
      // participant read on every message send.
      if (error?.code === 'LIVE_SESSION_ENDED') {
        await endSession(sessionId, '', 'duration_complete', true)
          .catch(settlementError => console.warn('[Live Session] Expired chat settlement deferred:', settlementError?.message || settlementError));
      }
      throw error;
    }
    const safe = { id: msgRef.id, sessionId: String(sessionId), senderUid, text: body, createdAt: message.createdAt.toISOString() };
    // Broadcast to both participants. The sender deduplicates its already-rendered
    // response by message ID; the other participant receives the same authoritative event.
    // Durable client reconciliation is the fallback when SSE connections are on different instances.
    sendToParticipants(session, { type: 'live.chat.message', message: safe });
    void mirrorLiveRecordToSecondary(sessionId, 'messages', msgRef.id, message, session)
      .catch(error => console.warn('[Live Session] Message mirror deferred:', error?.message || error));
    return { success: true, message: safe };
  }

  async function signal(sessionId, senderUid, type, payload) {
    const signalType = String(type || '').trim().toLowerCase();
    if (!['offer', 'answer', 'ice'].includes(signalType)) {
      throw httpError(400, 'Unsupported WebRTC signal type.', 'LIVE_SIGNAL_INVALID');
    }
    const serialized = JSON.stringify(payload ?? {});
    if (serialized.length > MAX_SIGNAL_BYTES) throw httpError(413, 'WebRTC signal is too large.', 'LIVE_SIGNAL_TOO_LARGE');
    if (!payload || typeof payload !== 'object') throw httpError(400, 'WebRTC signal payload is invalid.', 'LIVE_SIGNAL_INVALID');
    // The write transaction below re-reads and revalidates the participant/session,
    // so do not perform an extra Firestore read before entering that transaction.
    const sRef = sessionRef(sessionId);
    const signalRef = sRef.collection('signals').doc(crypto.randomUUID());
    const data = {
      signalId: signalRef.id, sessionId: String(sessionId), senderUid, type: signalType,
      payload, createdAt: new Date()
    };
    let session;
    try {
      session = await db.runTransaction(async tx => {
      const snap = await tx.get(sRef);
      if (!snap.exists) throw httpError(404, 'Live session was not found.', 'LIVE_SESSION_NOT_FOUND');
      const current = snap.data() || {};
      if (current.customerUid !== senderUid && current.astrologerUid !== senderUid) {
        throw httpError(403, 'This Live Session belongs to another account.', 'LIVE_SESSION_FORBIDDEN');
      }
      if (current.mode !== 'call') throw httpError(409, 'WebRTC signals are only available for voice calls.', 'LIVE_MODE_MISMATCH');
      if (!['connecting', 'active'].includes(current.state)) throw httpError(409, 'The Live Call is not connecting.', 'LIVE_SESSION_NOT_CONNECTING');
      if (signalType === 'offer' && current.customerUid !== senderUid) {
        throw httpError(403, 'Only the Customer can initiate this WebRTC offer.', 'LIVE_SIGNAL_ROLE_FORBIDDEN');
      }
      if (signalType === 'answer' && current.astrologerUid !== senderUid) {
        throw httpError(403, 'Only the Astrologer can answer this WebRTC offer.', 'LIVE_SIGNAL_ROLE_FORBIDDEN');
      }
      const start = timestampMillis(current.startedAt);
      if (current.state === 'active' && start && Date.now() >= start + Number(current.minutes || 1) * 60_000) {
        throw httpError(409, 'The Live Call duration has ended.', 'LIVE_SESSION_ENDED');
      }
      tx.create(signalRef, data);
      return current;
      });
    } catch (error) {
      // Expired calls still settle through the primary-project billing transaction.
      if (error?.code === 'LIVE_SESSION_ENDED') {
        await endSession(sessionId, '', 'duration_complete', true)
          .catch(settlementError => console.warn('[Live Session] Expired call settlement deferred:', settlementError?.message || settlementError));
      }
      throw error;
    }
    const recipientUid = senderUid === session.customerUid ? session.astrologerUid : session.customerUid;
    sendTo(recipientUid, {
      type: 'live.call.signal',
      signal: { id: signalRef.id, sessionId: String(sessionId), senderUid, type: signalType, payload, createdAt: data.createdAt.toISOString() }
    });
    void mirrorLiveRecordToSecondary(sessionId, 'signals', signalRef.id, data, session)
      .catch(error => console.warn('[Live Session] Signal mirror deferred:', error?.message || error));
    return { success: true, signalId: signalRef.id };
  }

  // Count only sessions which actually reached startedAt. When history is
  // archived, count the primary active/pending rows and the secondary ended rows
  // without double-counting archived primary copies.
  async function countStartedSessionsForAstrologer(astrologerUid) {
    const uid = String(astrologerUid || '').trim();
    if (!uid || uid.length > 160 || uid.includes('/')) return 0;
    const epoch = new Date(0);
    const count = async query => {
      const result = await query.count().get();
      return Math.max(0, Number(result.data()?.count || 0));
    };
    if (!sessionHistoryDb || sessionHistoryDb === db) {
      return count(db.collection(SESSIONS)
        .where('astrologerUid', '==', uid)
        .where('startedAt', '>', epoch));
    }
    const [activePrimary, pendingArchivePrimary, archivedEnded] = await Promise.all([
      count(db.collection(SESSIONS)
        .where('astrologerUid', '==', uid)
        .where('state', 'in', ['preparing', 'ringing', 'connecting', 'active'])
        .where('startedAt', '>', epoch)),
      count(db.collection(SESSIONS)
        .where('astrologerUid', '==', uid)
        .where('state', '==', 'ended')
        .where('historyArchivedToSecondary', '==', false)
        .where('startedAt', '>', epoch)),
      count(sessionHistoryDb.collection(SESSIONS)
        .where('astrologerUid', '==', uid)
        .where('state', '==', 'ended')
        .where('startedAt', '>', epoch))
    ]);
    return activePrimary + pendingArchivePrimary + archivedEnded;
  }

  async function listSessions(uid, role) {
    const field = role === 'astrologer' ? 'astrologerUid' : 'customerUid';
    let rows;
    if (sessionHistoryDb) {
      const [activeSnap, archiveSnap, pendingArchiveSnap] = await Promise.all([
        db.collection(SESSIONS).where(field, '==', uid)
          .where('state', 'in', ['preparing', 'ringing', 'connecting', 'active'])
          .orderBy('createdAt', 'desc').limit(100).get(),
        sessionHistoryDb.collection(SESSIONS).where(field, '==', uid)
          .where('state', '==', 'ended').orderBy('createdAt', 'desc').limit(100).get(),
        db.collection(SESSIONS).where(field, '==', uid)
          .where('state', '==', 'ended').where('historyArchivedToSecondary', '==', false)
          .orderBy('createdAt', 'desc').limit(100).get()
      ]);
      const byId = new Map();
      for (const doc of archiveSnap.docs) byId.set(doc.id, doc.data() || {});
      // Include active primary records and any ended records whose secondary copy
      // is pending/failed. The primary remains authoritative for wallet settlement.
      for (const doc of activeSnap.docs) byId.set(doc.id, doc.data() || {});
      for (const doc of pendingArchiveSnap.docs) byId.set(doc.id, doc.data() || {});
      rows = [...byId.entries()].map(([id, data]) => liveSessionSafeView(id, data));
      rows.sort((a, b) => timestampMillis(b.createdAt) - timestampMillis(a.createdAt));
      rows = rows.slice(0, 100);
    } else {
      const snap = await db.collection(SESSIONS).where(field, '==', uid).limit(100).get();
      rows = snap.docs.map(d => liveSessionSafeView(d.id, d.data() || {}));
      rows.sort((a, b) => timestampMillis(b.createdAt) - timestampMillis(a.createdAt));
    }
    // Runtime timeouts are in-memory. Reconcile persisted deadlines on every
    // participant refresh so a process restart or missed timer cannot leave a
    // Preparing / Ringing / Connecting / Active session stale indefinitely.
    const reconciled = new Map();
    for (const row of rows) {
      if (!['preparing', 'ringing', 'connecting', 'active'].includes(row.state)) continue;
      trackSession(row.id, row.customerUid, row.astrologerUid);
      const plan = sessionTimerPlan(row);
      if (!plan) continue;
      try {
        if (plan.delayMs <= 0) {
          const result = plan.reason === 'preparation_complete'
            ? await completePreparation(row.id)
            : await endSession(row.id, '', plan.reason, true);
          const updatedView = result?.session || result;
          if (updatedView?.state) reconciled.set(row.id, liveSessionSafeView(row.id, updatedView));
          else {
            // A concurrent accept/end won the transaction; return the canonical DB state.
            const fresh = await sessionRef(row.id).get();
            if (fresh.exists) reconciled.set(row.id, liveSessionSafeView(row.id, fresh.data() || {}));
          }
        } else if (!timeoutBySession.has(row.id)) {
          // Re-arm timers for sessions omitted by the bounded process-start restore.
          scheduleSessionTimer(row.id, row);
        }
      } catch (e) {
        console.warn('[Live Session] Deadline reconciliation deferred:', e?.message || e);
      }
    }
    return rows.map(row => reconciled.get(row.id) || row);
  }

  async function expireStaleBookingRows(rows) {
    for (const row of rows) {
      const expiresAt = timestampMillis(row.expiresAt) || (timestampMillis(row.createdAt) + 7 * 24 * 60 * 60 * 1000);
      if (row.status !== 'pending' || !expiresAt || Date.now() < expiresAt) continue;
      try {
        const ref = bookingRef(row.id);
        row.status = await db.runTransaction(async tx => {
          const snap = await tx.get(ref);
          if (!snap.exists) return 'missing';
          const current = snap.data() || {};
          const expiry = timestampMillis(current.expiresAt) || (timestampMillis(current.createdAt) + 7 * 24 * 60 * 60 * 1000);
          if (current.status === 'pending' && expiry && Date.now() >= expiry) {
            await releaseBookingReserveInTransaction(tx, row.id, current, 'expired', { endReason: 'booking_expired' });
            return 'expired';
          }
          return String(current.status || 'missing');
        });
      } catch (error) {
        console.warn('[Live Session] Booking expiry check failed:', error?.message || error);
      }
    }
    return rows;
  }

  function safeBookingView(id, d) {
    return {
      id: String(id), mode: String(d.mode || ''), minutes: Number(d.minutes || 0),
      status: String(d.status || ''), astrologerName: String(d.astrologerName || 'Astrologer'),
      customerName: String(d.customerName || 'Customer'),
      birthDetails: d.birthDetails && typeof d.birthDetails === 'object' ? {
        birthDate: String(d.birthDetails.birthDate || ''),
        birthTime: String(d.birthDetails.birthTime || ''),
        birthPlace: String(d.birthDetails.birthPlace || ''),
        birthGender: String(d.birthDetails.birthGender || '')
      } : null,
      ratePerMinutePaise: safePaise(d.ratePerMinutePaise),
      reservedAmountPaise: safePaise(d.reservedAmountPaise),
      reservedBonusCreditPaise: safePaise(d.reservedBonusCreditPaise),
      bonusCreditReleasedPaise: safePaise(d.bonusCreditReleasedPaise),
      walletReservationState: String(d.walletReservationState || ''),
      actualChargePaise: safePaise(d.actualChargePaise),
      releasedAmountPaise: safePaise(d.releasedAmountPaise),
      endReason: String(d.endReason || ''), sessionId: String(d.sessionId || ''),
      createdAt: timestampMillis(d.createdAt) ? new Date(timestampMillis(d.createdAt)).toISOString() : null,
      acceptedAt: timestampMillis(d.acceptedAt) ? new Date(timestampMillis(d.acceptedAt)).toISOString() : null,
      expiresAt: timestampMillis(d.expiresAt) ? new Date(timestampMillis(d.expiresAt)).toISOString() : null,
      endedAt: timestampMillis(d.endedAt) ? new Date(timestampMillis(d.endedAt)).toISOString() : null
    };
  }

  async function listBookings(astrologerUid) {
    const snap = await db.collection(BOOKINGS).where('astrologerUid', '==', astrologerUid).limit(100).get();
    const rows = snap.docs.map(d => ({ id: d.id, ...(d.data() || {}) }));
    await expireStaleBookingRows(rows);
    return rows.filter(d => String(d.status || '') === 'pending')
      .sort((a, b) => timestampMillis(b.createdAt) - timestampMillis(a.createdAt))
      .map(d => ({ ...safeBookingView(d.id, d), customerUid: String(d.customerUid || '') }));
  }

  async function listCustomerBookings(customerUid) {
    const snap = await db.collection(BOOKINGS).where('customerUid', '==', customerUid).limit(100).get();
    const rows = snap.docs.map(d => ({ id: d.id, ...(d.data() || {}) }));
    await expireStaleBookingRows(rows);
    return rows.sort((a, b) => timestampMillis(b.createdAt) - timestampMillis(a.createdAt))
      .slice(0, 30).map(d => safeBookingView(d.id, d));
  }

  function replyError(res, error, fallback) {
    const status = Number(error?.httpStatus) || 500;
    if (status >= 500) console.error('[Live Session]', error?.stack || error);
    return res.status(status).json({
      success: false,
      error: status >= 500 ? fallback : (error?.message || fallback),
      code: error?.code || 'LIVE_SESSION_ERROR',
      ...(error?.details && typeof error.details === 'object' ? { details: error.details } : {})
    });
  }

  async function requireRole(req, res, allowed) {
    const user = await requireUser(req, res);
    if (!user) return null;
    try {
      const role = await roleFor(user);
      if (!allowed.includes(role)) {
        res.status(403).json({ success: false, error: 'This action is not allowed for your SMV ASTRO role.', code: 'LIVE_ROLE_FORBIDDEN' });
        return null;
      }
      return { user, role };
    } catch (error) {
      replyError(res, error, 'Unable to verify the account role.');
      return null;
    }
  }

  if (!app) throw new Error('Live Session service requires Express app.');

  app.get('/live/push/status', async (req, res) => {
    const auth = await requireRole(req, res, ['astrologer']);
    if (!auth) return;
    try {
      const tokens = await profileDb.collection('smv_push_tokens').where('uid', '==', auth.user.uid).limit(25).get();
      const registeredPlatforms=[...new Set(tokens.docs.map(doc=>String(doc.data()?.platform||'web').toLowerCase()))];
      return res.set('Cache-Control', 'no-store').json({
        success: true, supported: true, registeredDevices: tokens.size,
        registeredPlatforms,
        nativeRegistered: registeredPlatforms.includes('native-android')
      });
    } catch (error) { return replyError(res, error, 'Unable to check Background Alert status.'); }
  });

  app.post('/live/push/register', async (req, res) => {
    const auth = await requireRole(req, res, ['astrologer']);
    if (!auth) return;
    try {
      const token = String(req.body?.token || '').trim();
      if (token.length < 30 || token.length > 8192 || /\s/.test(token)) {
        return res.status(400).json({ success: false, error: 'The browser push token is invalid. Enable Background Alerts again.' });
      }
      const requestedPlatform = String(req.body?.platform || 'web').trim().toLowerCase();
      // v8.6 Native ASTRO sent the legacy reversed spelling. Normalize it so
      // installed devices can register while new APKs use the canonical name.
      const platform = requestedPlatform === 'android-native' ? 'native-android' : requestedPlatform;
      if (!['web', 'native-android'].includes(platform)) {
        return res.status(400).json({ success: false, error: 'Unsupported background alert platform.' });
      }
      const ref = profileDb.collection('smv_push_tokens').doc(hash(token));
      const existing = await ref.get();
      if (existing.exists && String(existing.data()?.uid || '') &&
          String(existing.data()?.uid || '') !== String(auth.user.uid)) {
        return res.status(403).json({ success: false, error: 'This device token is already registered to another account.' });
      }
      await ref.set({
        uid: auth.user.uid, token, platform,
        userAgent: String(req.body?.userAgent || '').slice(0, 500),
        updatedAt: FieldValue.serverTimestamp()
      }, { merge: true });
      return res.set('Cache-Control', 'no-store').json({ success: true, registered: true });
    } catch (error) { return replyError(res, error, 'Unable to register this device for Background Alerts.'); }
  });

  app.post('/live/push/unregister', async (req, res) => {
    const auth = await requireRole(req, res, ['astrologer']);
    if (!auth) return;
    try {
      const token = String(req.body?.token || '').trim();
      if (token.length < 30 || token.length > 8192 || /\s/.test(token)) {
        return res.status(400).json({ success: false, error: 'The browser push token is invalid.' });
      }
      const ref = profileDb.collection('smv_push_tokens').doc(hash(token));
      const snap = await ref.get();
      if (snap.exists && String(snap.data()?.uid || '') !== String(auth.user.uid)) {
        return res.status(403).json({ success: false, error: 'This device token belongs to another account.' });
      }
      if (snap.exists) await ref.delete();
      return res.set('Cache-Control', 'no-store').json({ success: true, unregistered: true });
    } catch (error) { return replyError(res, error, 'Unable to disable Background Alerts for this device.'); }
  });

  app.post('/live/push/test', async (req, res) => {
    const auth = await requireRole(req, res, ['astrologer']);
    if (!auth) return;
    const result = await notifyAstrologerPush(auth.user.uid, {
      type: 'push_test', title: 'SMV ASTRO Test Alert',
      body: 'Background Alerts are enabled on this device. Push delivery reached SMV ASTRO.',
      tag: 'smv-push-test-' + Date.now()
    });
    if (!result.sent) {
      return res.status(503).json({
        success: false,
        error: result.registered
          ? 'The push service did not accept the test alert. Re-enable Background Alerts and try again.'
          : 'No device is registered yet. Tap ENABLE BACKGROUND ALERTS first.'
      });
    }
    return res.set('Cache-Control', 'no-store').json({ success: true, sent: result.sent });
  });

  app.get('/live/pricing', async (_req, res) => {
    try {
      await ensurePricingDocument();
      const snap = await pricingRef().get();
      const p = pricingFromSnapshot(snap);
      return res.set('Cache-Control', 'no-store').json({
        success: true, callRatePaise: p.callRatePaise, chatRatePaise: p.chatRatePaise,
        callRatePerMinute: p.callRatePaise / 100, chatRatePerMinute: p.chatRatePaise / 100,
        maxConcurrentSessions: p.maxConcurrentSessions, currency: 'INR',
        updatedAt: timestampMillis(p.updatedAt) ? new Date(timestampMillis(p.updatedAt)).toISOString() : null
      });
    } catch (error) { return replyError(res, error, 'Unable to load Live Call / Chat prices.'); }
  });

  // Return short-lived TURN REST credentials if staging configures a TURN relay.
  // Without TURN, browsers still attempt STUN; restrictive NAT/firewall networks may fail.
  app.get('/live/ice-config', async (req, res) => {
    const auth = await requireRole(req, res, ['customer', 'astrologer']);
    if (!auth) return;
    const iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
    const turnUrls = String(process.env.LIVE_TURN_URLS || process.env.LIVE_TURN_URL || '')
      .split(',').map(v => v.trim()).filter(v => /^turns?:/i.test(v));
    const sharedSecret = String(process.env.LIVE_TURN_SHARED_SECRET || '');
    let turnConfigured = false;
    if (turnUrls.length && sharedSecret) {
      const expiry = Math.floor(Date.now() / 1000) + 600;
      const username = expiry + ':' + String(auth.user.uid);
      const credential = crypto.createHmac('sha1', sharedSecret).update(username).digest('base64');
      iceServers.push({ urls: turnUrls, username, credential });
      turnConfigured = true;
    }
    return res.set('Cache-Control', 'no-store').json({ success: true, iceServers, turnConfigured, credentialLifetimeSeconds: turnConfigured ? 600 : 0 });
  });

  app.post('/admin/live/pricing', async (req, res) => {
    const auth = await requireRole(req, res, ['admin']);
    if (!auth) return;
    try {
      await ensurePricingDocument();
      const body = req.body || {};
      const currentSnap = await pricingRef().get();
      const current = pricingFromSnapshot(currentSnap);
      const hasCallRate = Object.prototype.hasOwnProperty.call(body, 'callRatePerMinute');
      const hasChatRate = Object.prototype.hasOwnProperty.call(body, 'chatRatePerMinute');
      const callRate = hasCallRate ? parseRupeesToPaise(body.callRatePerMinute) : current.callRatePaise;
      const chatRate = hasChatRate ? parseRupeesToPaise(body.chatRatePerMinute) : current.chatRatePaise;
      const maximum = Number(body.maxConcurrentSessions ?? current.maxConcurrentSessions);
      if ((hasCallRate && (callRate === null || callRate < 100 || callRate > 1_000_000)) ||
          (hasChatRate && (chatRate === null || chatRate < 100 || chatRate > 1_000_000))) {
        return res.status(400).json({ success: false, error: 'Legacy global Call/Chat display rates must be from ₹1.00 to ₹10,000.00 per minute, with up to two decimal places.', code: 'LIVE_PRICE_INVALID' });
      }
      if (!Number.isSafeInteger(maximum) || maximum < 1 || maximum > 3) {
        return res.status(400).json({ success: false, error: 'Maximum concurrent sessions must be between 1 and 3.', code: 'LIVE_CONCURRENCY_INVALID' });
      }
      await pricingRef().set({
        callRatePaise: callRate, chatRatePaise: chatRate, maxConcurrentSessions: maximum,
        currency: 'INR', updatedBy: auth.user.uid, updatedAt: nowTimestamp()
      }, { merge: true });
      return res.set('Cache-Control', 'no-store').json({
        success: true, callRatePaise: callRate, chatRatePaise: chatRate,
        callRatePerMinute: callRate / 100, chatRatePerMinute: chatRate / 100,
        maxConcurrentSessions: maximum
      });
    } catch (error) { return replyError(res, error, 'Unable to save Live Call / Chat prices.'); }
  });

  app.post('/admin/live/commission', async (req, res) => {
    const auth = await requireRole(req, res, ['admin']);
    if (!auth) return;
    try {
      const body = req.body || {};
      const astroPercent = Number(body.astroPercent);
      const adminPercent = Number(body.adminPercent);
      if (!Number.isFinite(astroPercent) || !Number.isFinite(adminPercent) ||
          astroPercent < 0 || astroPercent > 100 || adminPercent < 0 || adminPercent > 100 ||
          Math.abs(astroPercent + adminPercent - 100) > 0.001) {
        return res.status(400).json({
          success: false,
          error: 'Astrologer commission and Admin commission must each be 0–100%, and must add up to 100%.',
          code: 'LIVE_COMMISSION_INVALID'
        });
      }
      await commissionRef().set({
        astroPercent, adminPercent,
        updatedBy: auth.user.uid, updatedAt: nowTimestamp()
      }, { merge: true });
      return res.set('Cache-Control', 'no-store').json({
        success: true, astroPercent, adminPercent
      });
    } catch (error) {
      return replyError(res, error, 'Unable to save Live / Booking commission settings.');
    }
  });

  app.get('/live/events', async (req, res) => {
    const auth = await requireRole(req, res, ['customer', 'astrologer']);
    if (!auth) return;
    const uid = auth.user.uid;
    res.status(200);
    res.set({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    });
    res.flushHeaders?.();
    res.write('retry: 3000\n\n');
    if (!eventClients.has(uid)) eventClients.set(uid, new Set());
    const set = eventClients.get(uid);
    let stopped = false;
    let heartbeat = null;
    const stop = () => {
      if (stopped) return;
      stopped = true;
      if (heartbeat) clearInterval(heartbeat);
      set.delete(res);
      if (!set.size && eventClients.get(uid) === set) eventClients.delete(uid);
      // IncomingMessage "close" can mean the request body completed, which is
      // normal for this long-lived GET. Only response close/abort owns SSE cleanup.
      if (!(eventClients.get(uid) || new Set()).size) {
        for (const id of sessionsByUid.get(uid) || []) scheduleDisconnectEnd(uid, id);
      }
    };
    set.add(res);
    for (const id of sessionsByUid.get(uid) || []) {
      const timer = disconnectByKey.get(uid + ':' + id);
      if (timer) { clearTimeout(timer); disconnectByKey.delete(uid + ':' + id); }
    }
    heartbeat = setInterval(() => {
      if (stopped || res.writableEnded || res.destroyed) return;
      try { res.write(': heartbeat\n\n'); } catch (_) { stop(); }
    }, 20_000);
    heartbeat.unref?.();
    res.on('close', stop);
    res.on('error', stop);
    req.on('aborted', stop);
    if (!stopped) res.write('data: ' + JSON.stringify({ type: 'live.ready', uid }) + '\n\n');
  });

  app.post('/live/scheduled-appointments/:id/start', async (req, res) => {
    const auth = await requireRole(req, res, ['astrologer']);
    if (!auth) return;
    try {
      const appointmentId = String(req.params.id || '').trim();
      if (!appointmentId) return res.status(400).json({ success: false, error: 'Scheduled booking ID is required.' });
      const appointmentRef = profileDb.collection('smv_appointments').doc(appointmentId);
      const domainAppointmentRef = db.collection('smv_appointments').doc(appointmentId);
      const appointmentSnap = await appointmentRef.get();
      if (!appointmentSnap.exists) return res.status(404).json({ success: false, error: 'Scheduled Call/Chat booking was not found.' });
      const appointment = appointmentSnap.data() || {};
      if (db !== profileDb) await domainAppointmentRef.set(appointment, { merge: true });
      const uid = String(auth.user.uid || '');
      if (String(appointment.astrologerUid || '') !== uid) return res.status(403).json({ success: false, error: 'This scheduled booking belongs to another Astrologer.' });
      if (!['scheduled_call_request', 'scheduled_chat_request'].includes(String(appointment.bookingKind || ''))) {
        return res.status(400).json({ success: false, error: 'This record is not a scheduled Call/Chat booking.' });
      }
      const currentStatus = String(appointment.bookingStatus || 'requested').toLowerCase();
      if (!['accepted', 'in_progress', 'waiting_for_online'].includes(currentStatus)) {
        return res.status(409).json({ success: false, error: 'Accept this booking in the Astrologer dashboard before starting it.' });
      }
      if (currentStatus === 'in_progress' && appointment.liveSessionId) {
        const existingSession = await sessionRef(String(appointment.liveSessionId)).get();
        if (existingSession.exists) {
          return res.set('Cache-Control', 'no-store').json({
            success: true, alreadyProcessed: true, kind: 'session',
            session: liveSessionSafeView(existingSession.id, existingSession.data() || {})
          });
        }
      }
      const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(appointment.preferredDate || ''));
      const timeMatch = /^(\d{2}):(\d{2})$/.exec(String(appointment.preferredTime || ''));
      if (!dateMatch || !timeMatch) return res.status(409).json({ success: false, error: 'This booking has an invalid scheduled date/time. Ask the Customer to submit it again.' });
      const year = Number(dateMatch[1]), month = Number(dateMatch[2]), day = Number(dateMatch[3]);
      const hour = Number(timeMatch[1]), minute = Number(timeMatch[2]);
      const utc = Date.UTC(year, month - 1, day, hour, minute);
      const roundTrip = new Date(utc);
      if (roundTrip.getUTCFullYear() !== year || roundTrip.getUTCMonth() !== month - 1 || roundTrip.getUTCDate() !== day || hour > 23 || minute > 59) {
        return res.status(409).json({ success: false, error: 'This booking has an invalid scheduled date/time.' });
      }
      const scheduledAt = utc - 330 * 60 * 1000; // Scheduled appointment times are India local time (IST).
      const startDeadlineAt = scheduledAt + SCHEDULED_CONNECT_GRACE_MS;
      if (Date.now() < scheduledAt && currentStatus !== 'in_progress') {
        return res.status(409).json({ success: false, error: 'The scheduled time has not arrived yet. The Start button becomes available at the booked time.' });
      }
      if (currentStatus === 'accepted' && !appointment.liveSessionId && Date.now() >= startDeadlineAt) {
        const missedPatch = {
          bookingStatus: 'missed_by_astrologer', status: 'missed',
          missedReason: 'astrologer_not_connected_within_grace',
          missedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp()
        };
        await appointmentRef.set(missedPatch, { merge: true });
        if (db !== profileDb) {
          await domainAppointmentRef.set(missedPatch, { merge: true })
            .catch(error => console.warn('[Live Session] Missed scheduled-booking status mirror deferred:', error?.message || error));
        }
        return res.status(409).json({
          success: false, code: 'SCHEDULED_START_WINDOW_EXPIRED', bookingStatus: 'missed_by_astrologer',
          error: 'The 2-minute start window after the scheduled time has passed. This booking is marked as missed because the Astrologer did not start the session in time.'
        });
      }
      const [astroProfileStatusSnap, astroDomainCounterSnap, sessionPricingSnap] = await Promise.all([
        profileDb.collection(ASTROLOGERS).doc(uid).get(),
        db.collection(ASTROLOGERS).doc(uid).get(),
        pricingRef().get()
      ]);
      if (!astroProfileStatusSnap.exists) return res.status(404).json({ success: false, error: 'Astrologer profile was not found.' });
      const astroProfileStatus = astroProfileStatusSnap.data() || {};
      const astroDomainCounter = astroDomainCounterSnap.exists ? (astroDomainCounterSnap.data() || {}) : {};
      const astroStatusData = {
        ...astroProfileStatus,
        activeSessionCount: Number(astroDomainCounter.activeSessionCount ?? astroProfileStatus.activeSessionCount ?? 0)
      };
      const currentAvailability = String(astroProfileStatus.availabilityStatus || astroProfileStatus.onlineStatus || 'offline').toLowerCase();
      if (currentAvailability !== 'online') {
        return res.status(409).json({ success: false, error: 'Set your Astrologer Availability to Online before starting the scheduled Call/Chat. The Customer Wallet will not be reserved until you start.' });
      }
      const sessionPricing = pricingFromSnapshot(sessionPricingSnap);
      const activeSessions = Number(astroStatusData.activeSessionCount || 0);
      if (!Number.isSafeInteger(activeSessions) || activeSessions >= sessionPricing.maxConcurrentSessions) {
        return res.status(409).json({ success: false, error: 'Your Live Session limit is currently full. Finish another session and retry the scheduled Start button.' });
      }
      const minutes = Number(appointment.scheduledMinutes || 5);
      if (!Number.isSafeInteger(minutes) || minutes < 1 || minutes > MAX_SESSION_MINUTES) {
        return res.status(409).json({ success: false, error: 'The scheduled session duration is invalid. Ask the Customer to rebook.' });
      }
      const mode = appointment.bookingKind === 'scheduled_chat_request' ? 'chat' : 'call';
      const requestId = 'smv-scheduled-' + appointmentId;
      let result = await createRequest({
        customerUid: String(appointment.customerUid || ''),
        astrologerId: uid,
        mode,
        minutes,
        requestId,
        customerName: String(appointment.name || ''),
        birthDetails: appointment.birthDetails || {},
        appointmentId,
        requireImmediateSession: true
      });
      // Earlier Start attempts could leave this deterministic request ID as a pending booking.
      // Promote that same reservation into its single authoritative session when capacity is free.
      if (result.kind === 'booking' && result.booking) {
        const promoted = await acceptBooking({
          bookingId: String(result.booking.id || result.booking.bookingId || ''), astrologerUid: uid
        });
        result = { ...result, kind: 'session', session: promoted.session, booking: null, wallet: promoted.wallet || result.wallet };
      }
      if (result.kind === 'session' && result.session && String(result.session.state || '') === 'ringing') {
        // This button is the Astrologer's explicit Start action for an accepted schedule.
        // Move straight into the 3-minute preparation phase instead of showing a second Accept prompt.
        const accepted = await acceptSession(result.session.id, uid);
        result.session = accepted.session;
      }
      const isSession = result.kind === 'session' && !!result.session;
      if (!isSession) {
        throw httpError(409, 'The scheduled Call/Chat did not create a Live Session. Retry Start while the booking window is open.', 'SCHEDULED_SESSION_NOT_CREATED');
      }
      const appointmentPatch = {
        bookingStatus: 'in_progress',
        status: 'in_progress',
        liveSessionId: String(result.session.id || ''),
        liveBookingId: '',
        liveRequestId: requestId,
        scheduledStartedAt: isSession ? FieldValue.serverTimestamp() : null,
        updatedAt: FieldValue.serverTimestamp()
      };
      await domainAppointmentRef.set(appointmentPatch, { merge: true });
      if (db !== profileDb) await appointmentRef.set(appointmentPatch, { merge: true });
      void notifyAstrologerPush(uid, {
        type: 'stop_ringing', mode, sessionId: String(result.session.id || ''),
        bookingId: appointmentId, title: 'Scheduled booking started',
        body: 'The scheduled Live session has started.',
        tag: 'smv-stop-scheduled-' + appointmentId
      });
      return res.set('Cache-Control', 'no-store').json(result);
    } catch (error) { return replyError(res, error, 'Unable to start this scheduled Call/Chat.'); }
  });

  app.post('/live/requests', async (req, res) => {
    const auth = await requireRole(req, res, ['customer']);
    if (!auth) return;
    try {
      const result = await createRequest({
        customerUid: auth.user.uid, astrologerId: req.body?.astrologerId,
        mode: req.body?.mode, minutes: req.body?.minutes, requestId: req.body?.requestId,
        customerName: req.body?.customerName, birthDetails: req.body?.birthDetails
      });
      return res.set('Cache-Control', 'no-store').json(result);
    } catch (error) { return replyError(res, error, 'Unable to create the Live Call / Chat request.'); }
  });

  app.get('/live/sessions', async (req, res) => {
    const auth = await requireRole(req, res, ['customer', 'astrologer']);
    if (!auth) return;
    try {
      const sessions = await listSessions(auth.user.uid, auth.role);
      return res.set('Cache-Control', 'no-store').json({ success: true, sessions });
    } catch (error) { return replyError(res, error, 'Unable to load Live Sessions.'); }
  });

  app.get('/live/sessions/:id', async (req, res) => {
    const auth = await requireRole(req, res, ['customer', 'astrologer']);
    if (!auth) return;
    try {
      const session = await getSessionForParticipant(req.params.id, auth.user.uid);
      return res.set('Cache-Control', 'no-store').json({ success: true, session });
    } catch (error) { return replyError(res, error, 'Unable to load this Live Session receipt.'); }
  });

  app.get('/live/bookings/pending', async (req, res) => {
    const auth = await requireRole(req, res, ['astrologer']);
    if (!auth) return;
    try {
      const bookings = await listBookings(auth.user.uid);
      return res.set('Cache-Control', 'no-store').json({ success: true, bookings });
    } catch (error) { return replyError(res, error, 'Unable to load pending Live bookings.'); }
  });

  app.get('/live/bookings/mine', async (req, res) => {
    const auth = await requireRole(req, res, ['customer']);
    if (!auth) return;
    try {
      const bookings = await listCustomerBookings(auth.user.uid);
      return res.set('Cache-Control', 'no-store').json({ success: true, bookings });
    } catch (error) { return replyError(res, error, 'Unable to load your Live bookings.'); }
  });

  app.post('/live/bookings/:id/accept', async (req, res) => {
    const auth = await requireRole(req, res, ['astrologer']);
    if (!auth) return;
    try {
      const result = await acceptBooking({ bookingId: req.params.id, astrologerUid: auth.user.uid });
      return res.set('Cache-Control', 'no-store').json(result);
    } catch (error) { return replyError(res, error, 'Unable to accept the Live booking.'); }
  });

  app.post('/live/bookings/:id/reject', async (req, res) => {
    const auth = await requireRole(req, res, ['astrologer']);
    if (!auth) return;
    try { return res.json(await rejectBooking(req.params.id, auth.user.uid)); }
    catch (error) { return replyError(res, error, 'Unable to reject this Live booking.'); }
  });

  app.post('/live/bookings/:id/cancel', async (req, res) => {
    const auth = await requireRole(req, res, ['customer']);
    if (!auth) return;
    try { return res.json(await cancelBooking(req.params.id, auth.user.uid)); }
    catch (error) { return replyError(res, error, 'Unable to cancel the Live booking.'); }
  });

  app.post('/live/sessions/:id/accept', async (req, res) => {
    const auth = await requireRole(req, res, ['astrologer']);
    if (!auth) return;
    try {
      const result = await acceptSession(req.params.id, auth.user.uid);
      return res.set('Cache-Control', 'no-store').json(result);
    } catch (error) { return replyError(res, error, 'Unable to accept the incoming Live request.'); }
  });

  app.post('/live/sessions/:id/reject', async (req, res) => {
    const auth = await requireRole(req, res, ['astrologer']);
    if (!auth) return;
    try { return res.json(await rejectOrCancel(req.params.id, auth.user, 'rejected')); }
    catch (error) { return replyError(res, error, 'Unable to reject this Live request.'); }
  });

  app.post('/live/sessions/:id/end', async (req, res) => {
    const auth = await requireRole(req, res, ['customer', 'astrologer']);
    if (!auth) return;
    try {
      const result = await endSession(req.params.id, auth.user.uid, String(req.body?.reason || 'participant_ended').slice(0, 80), false);
      const response = { success: result.success, alreadyProcessed: result.alreadyProcessed, session: liveSessionSafeView(req.params.id, result.session) };
      if (String(result.session?.customerUid || '') === String(auth.user.uid || '')) response.wallet = result.wallet;
      return res.set('Cache-Control', 'no-store').json(response);
    } catch (error) { return replyError(res, error, 'Unable to end the Live Session safely.'); }
  });

  app.post('/live/sessions/:id/ready', async (req, res) => {
    const auth = await requireRole(req, res, ['customer', 'astrologer']);
    if (!auth) return;
    try {
      const result = await readySession(req.params.id, auth.user.uid, req.body?.mediaConnected === true);
      return res.set('Cache-Control', 'no-store').json(result);
    } catch (error) { return replyError(res, error, 'Unable to confirm the Live Session connection.'); }
  });

  app.post('/live/sessions/:id/signal', async (req, res) => {
    const auth = await requireRole(req, res, ['customer', 'astrologer']);
    if (!auth) return;
    try { return res.json(await signal(req.params.id, auth.user.uid, req.body?.type, req.body?.payload)); }
    catch (error) { return replyError(res, error, 'Unable to relay the WebRTC signal.'); }
  });

  app.get('/live/sessions/:id/signals', async (req, res) => {
    const auth = await requireRole(req, res, ['customer', 'astrologer']);
    if (!auth) return;
    try {
      const loaded = await loadSessionForParticipant(req.params.id, auth.user.uid);
      if (loaded.data.mode !== 'call') return res.status(409).json({ success: false, error: 'WebRTC signals are available only for voice calls.' });
      const afterMs = Number(req.query?.afterMs || 0);
      const signalStoreDb = loaded.data.liveAuxStoreReady === true && liveDataReadDb ? liveDataReadDb : db;
      let signalQuery = signalStoreDb.collection(SESSIONS).doc(String(req.params.id)).collection('signals').orderBy('createdAt', afterMs > 0 ? 'asc' : 'desc');
      if (afterMs > 0) signalQuery = signalQuery.where('createdAt', '>=', new Date(Math.max(0, afterMs)));
      const snap = await signalQuery.limit(afterMs > 0 ? 30 : 50).get();
      const signals = snap.docs.map(d => {
        const s = d.data() || {};
        return { id: d.id, sessionId: req.params.id, senderUid: s.senderUid, type: s.type, payload: s.payload, createdAt: timestampMillis(s.createdAt) ? new Date(timestampMillis(s.createdAt)).toISOString() : null };
      }).sort((a, b) => Date.parse(a.createdAt || 0) - Date.parse(b.createdAt || 0));
      return res.set('Cache-Control', 'no-store').json({ success: true, signals });
    } catch (error) { return replyError(res, error, 'Unable to load WebRTC signals.'); }
  });

  app.post('/live/sessions/:id/messages', async (req, res) => {
    const auth = await requireRole(req, res, ['customer', 'astrologer']);
    if (!auth) return;
    try { return res.set('Cache-Control', 'no-store').json(await sendMessage(req.params.id, auth.user.uid, req.body?.text)); }
    catch (error) { return replyError(res, error, 'Unable to send the Live Chat message.'); }
  });

  app.get('/live/sessions/:id/messages', async (req, res) => {
    const auth = await requireRole(req, res, ['customer', 'astrologer']);
    if (!auth) return;
    try {
      const loaded = await loadSessionForParticipant(req.params.id, auth.user.uid);
      if (loaded.data.mode !== 'chat') return res.status(409).json({ success: false, error: 'Messages are available only in Live Chat.' });
      const afterMs = Number(req.query?.afterMs || 0);
      // Initial history may use the completed archive. Incremental reads must use
      // the primary write store so a message is visible before its best-effort mirror finishes.
      const messageStoreDb = afterMs > 0 ? db : (loaded.data.liveAuxStoreReady === true && liveDataReadDb ? liveDataReadDb : db);
      let messageQuery = messageStoreDb.collection(SESSIONS).doc(String(req.params.id)).collection('messages').orderBy('createdAt', afterMs > 0 ? 'asc' : 'desc');
      if (afterMs > 0) messageQuery = messageQuery.where('createdAt', '>=', new Date(Math.max(0, afterMs)));
      const snap = await messageQuery.limit(afterMs > 0 ? 50 : 100).get();
      const messages = snap.docs.map(d => {
        const m = d.data() || {};
        return { id: d.id, sessionId: req.params.id, senderUid: m.senderUid, text: m.text, createdAt: timestampMillis(m.createdAt) ? new Date(timestampMillis(m.createdAt)).toISOString() : null };
      }).sort((a, b) => Date.parse(a.createdAt || 0) - Date.parse(b.createdAt || 0));
      return res.set('Cache-Control', 'no-store').json({ success: true, messages });
    } catch (error) { return replyError(res, error, 'Unable to load Live Chat messages.'); }
  });

  async function restoreTimers() {
    try {
      const snap = await db.collection(SESSIONS).where('state', 'in', ['preparing', 'ringing', 'connecting', 'active']).limit(100).get();
      for (const doc of snap.docs) {
        const d = doc.data() || {};
        trackSession(doc.id, d.customerUid, d.astrologerUid);
        scheduleSessionTimer(doc.id, d);
      }
      timerRestoreRetryAttempt = 0;
      if (timerRestoreRetryTimer) clearTimeout(timerRestoreRetryTimer);
      timerRestoreRetryTimer = null;
      console.info('[Live Session] Active timer restore completed:', JSON.stringify({ count: snap.size }));
    } catch (error) {
      timerRestoreRetryAttempt += 1;
      const retryDelayMs = Math.min(60_000, 5_000 * (2 ** Math.min(timerRestoreRetryAttempt - 1, 4)));
      if (timerRestoreRetryTimer) clearTimeout(timerRestoreRetryTimer);
      const retryTimer = setTimeout(() => {
        if (timerRestoreRetryTimer === retryTimer) timerRestoreRetryTimer = null;
        restoreTimers().catch(retryError => console.warn('[Live Session] Active timer restore retry failed:', retryError?.message || retryError));
      }, retryDelayMs);
      retryTimer.unref?.();
      timerRestoreRetryTimer = retryTimer;
      console.warn('[Live Session] Active timer restore failed; retry queued:', JSON.stringify({
        attempt: timerRestoreRetryAttempt, retryDelayMs,
        errorCode: String(error?.code || ''),
        error: String(error?.message || error || 'Unknown timer restore error')
      }));
    }
  }
  ensurePricingDocument().catch(error => console.warn('[Live Session] Pricing defaults were not persisted yet:', error?.message || error));
  restoreTimers().catch(() => {});

  return { createRequest, acceptBooking, rejectBooking, cancelBooking, acceptSession, readySession, endSession, sendMessage, signal, listSessions, countStartedSessionsForAstrologer, getSessionForParticipant, listBookings, listCustomerBookings, notifyAstrologerPush };
}

function registerLiveSessionRoutes(options) {
  return createLiveSessionService(options);
}

module.exports = {
  registerLiveSessionRoutes,
  createLiveSessionService,
  billableMinutesForElapsedMs,
  calculateLiveSessionCharge,
  pricingFromSnapshot,
  commissionFromSnapshot,
  frozenBookingCommission,
  liveSessionSafeView,
  astrologerRatePaise,
  maxAffordableMinutes,
  calculateBookingReserveRelease,
  sessionTimerPlan,
  preparationWindow,
  scheduledAppointmentStatusForEndedSession,
  scheduledAppointmentStartAtMs,
  scheduledAppointmentStartDeadlineMs,
  scheduledConnectionGraceRemainingMs,
  SCHEDULED_CONNECT_GRACE_MS,
  isAstrologerLiveModeEnabled,
  astrologerManualBusy,
  astrologerAvailabilityStatus,
  MAX_SESSION_MINUTES,
  DEFAULT_RATE_PAISE,
  RING_TIMEOUT_MS,
  CALL_CONNECT_TIMEOUT_MS,
  PREPARATION_DURATION_MS,
  CHAT_ACCEPT_TIMEOUT_MS,
  validateLiveBirthDetails
};
