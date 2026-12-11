-- Allow deliberate rollback uploads for all three SMV production APKs.
-- Current release selection and protected deletion use D1 insertion order (id),
-- while app/versionCode uniqueness keeps each historical download URL stable.
DROP TRIGGER IF EXISTS android_app_releases_monotonic_version;
DROP TRIGGER IF EXISTS android_app_releases_astro_monotonic_version;
