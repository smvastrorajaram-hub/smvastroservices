-- Allow deliberate rollback uploads for HOROSCOPE and CALENDAR.
-- SMV ASTRO keeps its existing increasing-only versionCode policy.
DROP TRIGGER IF EXISTS android_app_releases_monotonic_version;

CREATE TRIGGER IF NOT EXISTS android_app_releases_astro_monotonic_version
BEFORE INSERT ON android_app_releases
WHEN NEW.app_id = 'astro'
  AND NEW.version_code <= COALESCE(
    (SELECT MAX(version_code) FROM android_app_releases WHERE app_id = 'astro'),
    1000
  )
BEGIN
  SELECT RAISE(ABORT, 'VERSION_CODE_NOT_INCREASING');
END;
