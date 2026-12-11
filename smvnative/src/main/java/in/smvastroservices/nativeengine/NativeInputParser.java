package in.smvastroservices.nativeengine;

import org.json.JSONObject;

import android.text.Editable;
import android.text.TextWatcher;
import android.text.method.DigitsKeyListener;
import android.widget.EditText;

import java.util.Calendar;
import java.util.Date;
import java.util.GregorianCalendar;
import java.util.Locale;
import java.util.TimeZone;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class NativeInputParser {
    private static final Pattern DATE = Pattern.compile("^(\\d{2})/(\\d{2})/(\\d{3,4})$");
    private static final Pattern TIME_24 = Pattern.compile("^(\\d{1,2}):([0-5]\\d):([0-5]\\d)$");
    private static final Pattern TIME_12 = Pattern.compile("^(0?[1-9]|1[0-2]):([0-5]\\d):([0-5]\\d)\\s*(AM|PM)$", Pattern.CASE_INSENSITIVE);

    private NativeInputParser() {}

    /** Adds DD/MM/YYYY typing separators while preserving three-digit years. */
    public static void attachDateMask(EditText field) {
        attachMask(field, false);
    }

    /** Adds HH:MM:SS separators and retains an optional AM/PM suffix. */
    public static void attachTimeMask(EditText field) {
        attachMask(field, true);
    }

    private static void attachMask(EditText field, boolean time) {
        if (!time) {
            // The default TYPE_CLASS_NUMBER key listener filters out '/' even when
            // the TextWatcher inserts it. Keep the numeric keyboard but allow the
            // DD/MM/YYYY separator through the input filter.
            field.setKeyListener(DigitsKeyListener.getInstance("0123456789/"));
        }
        final boolean[] changing = {false};
        field.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override public void afterTextChanged(Editable editable) {
                if (changing[0]) return;
                String raw = editable.toString();
                String digits = raw.replaceAll("[^0-9]", "");
                if (time) {
                    if (digits.length() > 6) digits = digits.substring(0, 6);
                } else if (digits.length() > 8) {
                    digits = digits.substring(0, 8);
                }
                StringBuilder formatted = new StringBuilder();
                for (int i = 0; i < digits.length(); i++) {
                    if (time) {
                        if (i == 2 || i == 4) formatted.append(':');
                    } else if (i == 2 || i == 4) {
                        formatted.append('/');
                    }
                    formatted.append(digits.charAt(i));
                }
                if (time && digits.length() == 6) {
                    String suffix = raw.toUpperCase(Locale.US).replaceAll("[^APM]", "");
                    if (suffix.startsWith("AM")) formatted.append(" AM");
                    else if (suffix.startsWith("PM")) formatted.append(" PM");
                    else if (suffix.equals("A") || suffix.equals("P")) formatted.append(' ').append(suffix);
                }
                String next = formatted.toString();
                if (!next.equals(raw)) {
                    changing[0] = true;
                    editable.replace(0, editable.length(), next);
                    field.setSelection(editable.length());
                    changing[0] = false;
                }
            }
        });
        // The initial value (including a value restored by Android) is set before
        // this watcher is attached. Re-apply it once so DD/MM/YYYY is formatted on
        // first display as well as during subsequent typing.
        String initial = field.getText().toString();
        if (!initial.isEmpty()) field.setText(initial);
    }

    public static JSONObject createInput(String dateText, String timeText, String latitudeText,
                                         String longitudeText, String timezoneText, String language,
                                         String name) throws Exception {
        int[] date = parseDate(dateText);
        int[] time = parseTime(timeText);
        double latitude = Double.parseDouble(latitudeText.trim());
        double longitude = Double.parseDouble(longitudeText.trim());
        if (!Double.isFinite(latitude) || latitude < -90 || latitude > 90) {
            throw new IllegalArgumentException("Latitude must be between -90 and 90.");
        }
        if (!Double.isFinite(longitude) || longitude < -180 || longitude > 180) {
            throw new IllegalArgumentException("Longitude must be between -180 and 180.");
        }

        String timezoneId = timezoneText == null ? "" : timezoneText.trim();
        boolean knownZone = false;
        for (String id : TimeZone.getAvailableIDs()) {
            if (id.equals(timezoneId)) { knownZone = true; break; }
        }
        if (!knownZone) throw new IllegalArgumentException("Enter a valid IANA timezone, for example Asia/Kolkata.");

        GregorianCalendar wall = new GregorianCalendar(TimeZone.getTimeZone("UTC"), Locale.US);
        wall.setGregorianChange(new Date(Long.MIN_VALUE));
        wall.setLenient(false);
        wall.clear();
        wall.set(date[0], date[1] - 1, date[2], time[0], time[1], time[2]);
        long wallAsUtc = wall.getTimeInMillis();
        int offsetMinutes = TimeZone.getTimeZone(timezoneId).getOffset(wallAsUtc) / 60000;

        JSONObject input = new JSONObject();
        input.put("name", name == null ? "" : name.trim());
        input.put("date", String.format(Locale.US, "%04d-%02d-%02d", date[0], date[1], date[2]));
        input.put("time", String.format(Locale.US, "%02d:%02d:%02d", time[0], time[1], time[2]));
        input.put("lat", latitude);
        input.put("lon", longitude);
        input.put("timezone", timezoneId);
        input.put("timeZone", timezoneId);
        input.put("utcOffsetMinutes", offsetMinutes);
        input.put("language", "ta".equalsIgnoreCase(language) ? "ta" : "en");
        return input;
    }

    private static int[] parseDate(String value) {
        Matcher match = DATE.matcher(value == null ? "" : value.trim());
        if (!match.matches()) throw new IllegalArgumentException("Date must be DD/MM/YYYY or DD/MM/YYY.");
        int day = Integer.parseInt(match.group(1));
        int month = Integer.parseInt(match.group(2));
        int year = Integer.parseInt(match.group(3));
        if (year < 600 || year > 2999 || month < 1 || month > 12) {
            throw new IllegalArgumentException("Supported date range is year 600–2999.");
        }
        boolean leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
        int[] monthDays = {31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31};
        if (day < 1 || day > monthDays[month - 1]) throw new IllegalArgumentException("Invalid calendar date.");
        return new int[]{year, month, day};
    }

    private static int[] parseTime(String value) {
        String raw = value == null ? "" : value.trim();
        Matcher twentyFour = TIME_24.matcher(raw);
        if (twentyFour.matches()) {
            int hour = Integer.parseInt(twentyFour.group(1));
            if (hour > 23) throw new IllegalArgumentException("24-hour time must be between 00:00:00 and 23:59:59.");
            return new int[]{hour, Integer.parseInt(twentyFour.group(2)), Integer.parseInt(twentyFour.group(3))};
        }
        Matcher twelve = TIME_12.matcher(raw);
        if (twelve.matches()) {
            int hour = Integer.parseInt(twelve.group(1)) % 12;
            if ("PM".equalsIgnoreCase(twelve.group(4))) hour += 12;
            return new int[]{hour, Integer.parseInt(twelve.group(2)), Integer.parseInt(twelve.group(3))};
        }
        throw new IllegalArgumentException("Time must be hh:mm:ss AM/PM or HH:mm:ss.");
    }
}
