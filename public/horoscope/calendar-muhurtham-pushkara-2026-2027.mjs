// Source: MUHURTHAM PUSHKARA.pdf, pages 28–29 (2026–2027 table).
// Rows are restricted to dates already present in the published annual Subha Muhurtham list.
// goodTime is the printed morning time range; thaliTime is the printed Pushkara Navamsa time.
// Parentheses and unavailable ("—") entries are preserved as source qualifiers.
const PUSHKARA_ROWS = Object.freeze({
  '2026-04-20': { goodTime: '06:00–07:30', thaliTime: '07:00–07:10' },
  '2026-04-23': { goodTime: '07:30–09:00', thaliTime: '08:20–08:30' },
  '2026-04-30': { goodTime: '07:30–08:30', thaliTime: '07:50–08:00' },
  '2026-05-08': { goodTime: '06:30–08:00', thaliTime: '07:20–07:30' },
  '2026-05-13': { goodTime: '06:30–07:30', thaliTime: '07:00–07:12' },
  '2026-05-14': { goodTime: '08:00–09:30', thaliTime: '09:18–09:30' },
  '2026-05-18': { goodTime: '09:00–10:00', thaliTime: '09:33–09:45' },
  '2026-05-28': { goodTime: '08:00–09:00', thaliTime: '08:24–08:36' },
  '2026-05-29': { goodTime: '05:30–06:30', thaliTime: '05:56–06:08' },
  '2026-06-04': { goodTime: '07:30–08:30', thaliTime: '07:55–08:07' },
  '2026-06-07': { goodTime: '08:00–08:30', thaliTime: '08:15–08:25' },
  '2026-06-17': { goodTime: '06:00–07:30', thaliTime: '07:05–07:15' },
  '2026-06-18': { goodTime: '08:00–09:00', thaliTime: '08:28–08:40' },
  '2026-06-24': { goodTime: '09:00–09:30', thaliTime: null },
  '2026-06-25': { goodTime: '08:00–09:00', thaliTime: '(08:45–08:55)' },
  '2026-07-02': { goodTime: '07:30–09:00', thaliTime: '(08:17–08:19)' },
  '2026-07-05': { goodTime: '05:30–06:30', thaliTime: '06:22–06:30' },
  '2026-07-12': { goodTime: '09:00–10:00', thaliTime: '09:55–10:00' },
  '2026-08-23': { goodTime: '06:00–07:30', thaliTime: '07:10–07:20' },
  '2026-08-30': { goodTime: '07:30–09:00', thaliTime: '08:15–08:25' },
  '2026-08-31': { goodTime: '09:30–10:30', thaliTime: '(09:45–09:55)' },
  '2026-09-07': { goodTime: '09:30–10:30', thaliTime: '10:00–10:12' },
  '2026-09-13': { goodTime: '08:30–10:00', thaliTime: '09:35–09:45' },
  '2026-11-01': { goodTime: '06:00–07:30', thaliTime: '06:55–07:05' },
  '2026-11-11': { goodTime: '09:00–10:30', thaliTime: '10:20–10:30' },
  '2026-11-13': { goodTime: '09:00–10:30', thaliTime: '10:10–10:20' },
  '2026-11-15': { goodTime: '07:30–08:30', thaliTime: '(07:40–07:50)' },
  '2026-11-16': { goodTime: '06:30–07:30', thaliTime: '06:50–07:00' },
  '2026-11-20': { goodTime: '08:30–10:00', thaliTime: '09:45–09:55' },
  '2026-11-29': { goodTime: '08:30–09:30', thaliTime: '09:10–09:20' },
  '2026-12-04': { goodTime: '08:00–09:00', thaliTime: '08:50–09:00' },
  '2026-12-06': { goodTime: '07:30–08:30', thaliTime: '08:40–08:50' },
  '2026-12-13': { goodTime: '07:00–08:30', thaliTime: '08:15–08:25' },
  '2027-01-20': { goodTime: '05:00–06:00', thaliTime: '05:43–05:56' },
  '2027-01-28': { goodTime: '09:30–11:00', thaliTime: '09:52–10:02' },
  '2027-02-08': { goodTime: '07:00–07:30', thaliTime: '(07:04–07:14)' },
  '2027-02-10': { goodTime: '09:00–10:00', thaliTime: '(09:35–09:45)' },
  '2027-02-11': { goodTime: '08:00–08:30', thaliTime: '08:12–08:22' },
  '2027-02-18': { goodTime: '08:30–09:30', thaliTime: '08:29–08:39' },
  '2027-02-25': { goodTime: '09:30–11:00', thaliTime: '10:32–10:42' },
  '2027-02-26': { goodTime: '09:30–10:00', thaliTime: '(09:40–09:50)' },
  '2027-03-04': { goodTime: '08:00–08:30', thaliTime: '(08:08–08:18)' },
  '2027-03-11': { goodTime: '08:30–10:00', thaliTime: '09:37–09:47' },
  '2027-03-17': { goodTime: '10:00–11:00', thaliTime: '10:18–10:29' },
  '2027-03-18': { goodTime: '10:00–11:00', thaliTime: '10:41–10:54' },
  '2027-03-24': { goodTime: '09:30–10:30', thaliTime: '10:16–10:28' },
  '2027-03-25': { goodTime: '09:30–11:00', thaliTime: '10:13–10:26' },
  '2027-04-04': { goodTime: '09:00–10:00', thaliTime: '09:33–09:45' },
  '2027-04-08': { goodTime: '08:30–10:00', thaliTime: '09:17–09:30' },
  '2027-04-11': { goodTime: '06:30–08:00', thaliTime: '07:35–07:46' }
});

export function getPushkaraMuhurtham(date, isPublishedSubhaDate = false) {
  if (!isPublishedSubhaDate || !/^202[67]-\\d{2}-\\d{2}$/.test(String(date || ''))) return null;
  const row = PUSHKARA_ROWS[date];
  return row ? { date, ...row, source: 'MUHURTHAM PUSHKARA.pdf', sourcePages: [28, 29] } : null;
}

export function getPushkaraMuhurthamDates() {
  return Object.keys(PUSHKARA_ROWS);
}
