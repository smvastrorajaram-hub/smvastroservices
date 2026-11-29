SMV CALENDAR update - Pancha Pakshi exact time division + Panchangam karyangal + Sarva Muhurtha
===============================================================================================
This folder mirrors the repository: copy the contents of "public/" over your repository's "public/" folder.

public/horoscope/                       (11 files)
  NEW     calendar-karyangal-data.mjs, calendar-muhurta-engine.mjs, calendar-muhurta-day.mjs,
          calendar-muhurta-worker.mjs, calendar-side-worker.mjs,
          calendar-panchangam-sections.mjs, calendar-panchangam-sections.css
  CHANGED daily-calendar.mjs (your latest + small edits), calendar-pancha-pakshi.mjs,
          calendar-pancha-pakshi-panel.mjs, calendar-pancha-pakshi.css
  calendar-worker.mjs is NOT changed.
public/horoscope/horoscope-form.js      birth-year guard fix, applied to YOUR latest file
public/horoscope/calendar/sw.js         7 new Calendar files added to both precache lists, cache release bumped
public/horoscope/sw.js, public/sw.js    cache release bumped (same release name as calendar/sw.js)

New cache release: smv-pancha-pakshi-sookshma-sarva-muhurtha-20261130-v5
If the old name "smv-pancha-pakshi-rating-table-outline-20261129-v4" appears anywhere else in the repository
(for example Cloudflare _worker.js, _headers or ?v= query strings in HTML), change it to the new one too.

tests/ is optional and must stay outside public/ (not deployed).
