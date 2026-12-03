// Source: MUHURTHAM PUSHKARA.pdf, pages 28–30 (2026–2028 tables).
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
  '2026-06-17': { goodTime: '06:00–07:30', thaliTime: '07:05–07:15' },
  '2026-06-18': { goodTime: '08:00–09:00', thaliTime: '08:28–08:40' },
  '2026-06-24': { goodTime: '09:00–09:30', thaliTime: null },
  '2026-06-25': { goodTime: '08:00–09:00', thaliTime: '(08:45–08:55)' },
  '2026-08-23': { goodTime: '06:00–07:30', thaliTime: '07:10–07:20' },
  '2026-09-13': { goodTime: '08:30–10:00', thaliTime: '09:35–09:45' },
  '2026-11-11': { goodTime: '09:00–10:30', thaliTime: '10:20–10:30' },
  '2026-11-13': { goodTime: '09:00–10:30', thaliTime: '10:10–10:20' },
  '2026-11-15': { goodTime: '07:30–08:30', thaliTime: '(07:40–07:50)' },
  '2026-11-16': { goodTime: '06:30–07:30', thaliTime: '06:50–07:00' },
  '2026-11-20': { goodTime: '08:30–10:00', thaliTime: '09:45–09:55' },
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
  '2027-04-11': { goodTime: '06:30–08:00', thaliTime: '07:35–07:46' },

  // 2027–2028 table: printed pages 29–30. These are the PDF's final
  // Pushkara Navamsa (thali-tying) Lagna intervals, not its broader good-time
  // column. Keep only dates already classified as annual Subha Muhurtham.
  '2027-04-18': { thaliTime: '08:38–08:50' },
  '2027-04-23': { thaliTime: '08:20–08:30' },
  '2027-04-26': { thaliTime: '09:45–09:58' },
  '2027-05-09': { thaliTime: '07:17–07:28' },
  '2027-05-12': { thaliTime: '05:33–05:43' },
  '2027-05-16': { thaliTime: '09:11–09:22' },
  '2027-05-17': { thaliTime: '06:44–06:54' },
  '2027-05-19': { thaliTime: '06:36–06:46' },
  '2027-05-26': { thaliTime: '06:09–06:19' },
  '2027-05-27': { thaliTime: '09:55–10:05' },
  '2027-06-07': { thaliTime: '(07:00–07:10)' },
  '2027-06-10': { thaliTime: '09:00–09:12' },
  '2027-06-13': { thaliTime: '07:21–07:32' },
  '2027-06-17': { thaliTime: '(10:40–10:50)' },
  '2027-06-24': { thaliTime: '08:05–08:15' },
  '2027-06-25': { thaliTime: '06:34–06:44' },
  '2027-07-09': { thaliTime: '10:07–10:18' },
  '2027-07-14': { thaliTime: '06:47–07:00' },
  '2027-08-23': { thaliTime: '07:10–07:23' },
  '2027-08-27': { thaliTime: '06:54–07:04' },
  '2027-08-29': { thaliTime: '06:48–06:58' },
  '2027-09-03': { thaliTime: '06:27–06:37' },
  '2027-09-05': { thaliTime: '06:19–06:30' },
  '2027-09-12': { thaliTime: '05:52–06:00' },
  '2027-09-13': { thaliTime: '10:08–10:18' },
  '2027-10-20': { thaliTime: '07:12–07:24' },
  '2027-10-22': { thaliTime: '07:04–07:16' },
  '2027-10-27': { thaliTime: '07:12–07:24' },
  '2027-11-08': { thaliTime: '06:25–06:37' },
  '2027-11-10': { thaliTime: '06:18–06:30' },
  '2027-11-11': { thaliTime: '07:56–08:08' },
  '2027-11-12': { thaliTime: '10:15–10:27' },
  '2027-11-18': { thaliTime: '09:52–10:00' },
  '2027-11-25': { thaliTime: '05:18–05:30' },
  '2027-12-02': { thaliTime: '08:56–09:08' },
  '2027-12-08': { thaliTime: '10:07–10:19' },
  '2027-12-09': { thaliTime: '08:29–08:42' },
  '2027-12-10': { thaliTime: '10:00–10:10' }
});

// Last-column Lagna signs transcribed from MUHURTHAM PUSHKARA.pdf (pages 28–30).
// Index order follows Calendar's standard Aries..Pisces sign list.
const PDF_LAGNA_INDEX = Object.freeze({
 '2026-04-20':0,'2026-04-23':1,'2026-04-30':1,'2026-05-08':1,'2026-05-13':1,
 '2026-05-14':2,'2026-05-18':2,'2026-05-28':2,'2026-05-29':1,'2026-06-17':2,
 '2026-06-18':3,'2026-06-24':3,'2026-06-25':3,'2026-08-23':4,'2026-09-13':6,
 '2026-11-11':8,'2026-11-13':8,'2026-11-15':7,'2026-11-16':7,'2026-11-20':8,
 '2026-12-04':8,'2026-12-06':8,'2026-12-13':8,
 '2027-01-20':8,'2027-01-28':11,'2027-02-08':10,'2027-02-10':11,'2027-02-11':10,
 '2027-02-18':11,'2027-02-25':0,'2027-02-26':0,'2027-03-04':11,'2027-03-11':0,
 '2027-03-17':1,'2027-03-18':1,'2027-03-24':1,'2027-03-25':1,'2027-04-04':1,
 '2027-04-08':1,'2027-04-11':0,'2027-04-18':1,'2027-04-23':1,'2027-04-26':2,
 '2027-05-09':1,'2027-05-12':0,'2027-05-16':2,'2027-05-17':1,'2027-05-19':1,
 '2027-05-26':1,'2027-05-27':3,'2027-06-07':2,'2027-06-10':3,'2027-06-13':2,
 '2027-06-17':4,'2027-06-24':3,'2027-06-25':2,'2027-07-09':4,'2027-07-14':3,
 '2027-08-23':4,'2027-08-27':4,'2027-08-29':4,'2027-09-03':4,'2027-09-05':4,
 '2027-09-12':4,'2027-09-13':6,'2027-10-20':6,'2027-10-22':6,'2027-10-27':6,
 '2027-11-08':6,'2027-11-10':6,'2027-11-11':7,'2027-11-12':8,'2027-11-18':8,
 '2027-11-25':6
});

export function getPushkaraMuhurtham(date, isPublishedSubhaDate = false) {
  if (!isPublishedSubhaDate || !/^202[67]-\d{2}-\d{2}$/.test(String(date || ''))) return null;
  const row = PUSHKARA_ROWS[date];
  return row ? { date, ...row, lagnaIndex: Number.isInteger(PDF_LAGNA_INDEX[date]) ? PDF_LAGNA_INDEX[date] : null, source: 'MUHURTHAM PUSHKARA.pdf', sourcePages: date >= '2027-06-17' ? [30] : date >= '2027-04-18' ? [29] : [28, 29] } : null;
}

export function getPushkaraMuhurthamDates() {
  return Object.keys(PUSHKARA_ROWS);
}
