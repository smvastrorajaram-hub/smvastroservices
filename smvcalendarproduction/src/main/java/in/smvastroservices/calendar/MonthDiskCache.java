package in.smvastroservices.calendar;

import android.content.Context;
import android.content.pm.PackageInfo;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Stores finished monthGrid results exactly as the offline engine returned them, so the month
 * calendar appears instantly on the next launch. The key contains the full engine input
 * (date, place, timezone) and the installed app version, so a stored month is always the
 * identical answer the engine would produce again; nothing is recalculated or approximated.
 */
final class MonthDiskCache {
    private static final int KEEP = 8;
    private final File dir;

    MonthDiskCache(Context context) {
        long version = 0;
        try {
            PackageInfo info = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            version = info.lastUpdateTime;
        } catch (Exception ignored) {}
        dir = new File(context.getFilesDir(), "month-cache-" + version);
        if (!dir.isDirectory()) {
            dir.mkdirs();
            File[] parents = context.getFilesDir().listFiles();
            if (parents != null) {
                for (File old : parents) {
                    if (old.isDirectory() && old.getName().startsWith("month-cache-") && !old.equals(dir)) {
                        File[] files = old.listFiles();
                        if (files != null) for (File f : files) f.delete();
                        old.delete();
                    }
                }
            }
        }
    }

    private File file(String key) {
        return new File(dir, Integer.toHexString(key.hashCode()) + "-" + key.length() + ".json");
    }

    JSONObject get(String key) {
        File f = file(key);
        if (!f.isFile()) return null;
        try (FileInputStream in = new FileInputStream(f); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[16 * 1024];
            int n;
            while ((n = in.read(buffer)) != -1) out.write(buffer, 0, n);
            JSONObject wrapper = new JSONObject(new String(out.toByteArray(), StandardCharsets.UTF_8));
            if (!key.equals(wrapper.optString("key"))) return null;
            return wrapper.optJSONObject("model");
        } catch (Exception error) {
            f.delete();
            return null;
        }
    }

    void put(String key, JSONObject model) {
        if (model == null) return;
        try {
            JSONObject wrapper = new JSONObject();
            wrapper.put("key", key);
            wrapper.put("model", model);
            File target = file(key);
            File temp = new File(dir, target.getName() + ".tmp");
            try (FileOutputStream out = new FileOutputStream(temp, false)) {
                out.write(wrapper.toString().getBytes(StandardCharsets.UTF_8));
            }
            if (!temp.renameTo(target)) { target.delete(); temp.renameTo(target); }
            File[] files = dir.listFiles((d, name) -> name.endsWith(".json"));
            if (files != null && files.length > KEEP) {
                java.util.Arrays.sort(files, (a, b) -> Long.compare(a.lastModified(), b.lastModified()));
                for (int i = 0; i < files.length - KEEP; i++) files[i].delete();
            }
        } catch (Exception ignored) {}
    }
}
