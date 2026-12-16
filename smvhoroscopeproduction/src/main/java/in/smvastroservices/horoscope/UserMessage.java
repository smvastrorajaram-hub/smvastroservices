package in.smvastroservices.horoscope;

/** Plain-language error text. Raw engine/JSON/exception text is never shown to the user. */
final class UserMessage {
    private UserMessage() {}

    static String of(Throwable error, boolean en) {
        StringBuilder all = new StringBuilder();
        for (Throwable t = error; t != null; t = t.getCause()) {
            all.append(t.getClass().getSimpleName()).append(' ').append(t.getMessage()).append(' ');
        }
        String m = all.toString().toLowerCase(java.util.Locale.ROOT);
        if (m.contains("date must") || m.contains("calendar date") || m.contains("date range"))
            return en ? "Please enter a valid birth date (DD/MM/YYYY, years 0000–3000)."
                    : "சரியான பிறந்த தேதியை உள்ளிடவும் (DD/MM/YYYY, ஆண்டு 0000–3000).";
        if (m.contains("time must") || m.contains("24-hour"))
            return en ? "Please enter a valid birth time (HH:MM:SS)."
                    : "சரியான பிறந்த நேரத்தை உள்ளிடவும் (HH:MM:SS).";
        if (m.contains("latitude") || m.contains("longitude") || m.contains("timezone")
                || m.contains("time zone") || m.contains("numberformat"))
            return en ? "Please select the birth place from the list."
                    : "பட்டியலிலிருந்து பிறந்த இடத்தைத் தேர்வு செய்யவும்.";
        if (m.contains("sandbox") || m.contains("webview"))
            return en ? "Please update Android System WebView and try again."
                    : "Android System WebView-ஐப் புதுப்பித்து மீண்டும் முயற்சிக்கவும்.";
        return en ? "Could not complete this. Please check the entered details and try again."
                : "செயலை முடிக்க முடியவில்லை. உள்ளிட்ட விவரங்களைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.";
    }
}
