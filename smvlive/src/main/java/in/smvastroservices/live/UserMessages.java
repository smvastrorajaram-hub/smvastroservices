package in.smvastroservices.live;

import org.json.JSONArray;
import org.json.JSONObject;
import java.util.Locale;

/** Converts technical API and payment failures into concise messages safe for Native UI. */
public final class UserMessages {
    private UserMessages() { }

    public static String fromException(Throwable error) {
        if (error == null) return "Something went wrong. Please try again.";
        if (error instanceof SmvApi.ApiException) {
            SmvApi.ApiException api = (SmvApi.ApiException) error;
            return friendly(api.getMessage(), api.status, api.code);
        }
        return friendly(error.getMessage(), 0, "");
    }

    public static String friendly(String raw, int httpStatus, String errorCode) {
        String original = raw == null ? "" : raw.trim();
        String details = extract(original);
        String combined = (original + " " + details + " " + (errorCode == null ? "" : errorCode)).toUpperCase(Locale.US);
        if (containsAny(combined, "INVALID_LOGIN_CREDENTIALS", "INVALID_PASSWORD", "EMAIL_NOT_FOUND", "INVALID_EMAIL"))
            return "Email or password is incorrect. Check your details and try again.";
        if (combined.contains("USER_DISABLED")) return "This account is disabled. Contact SMV support.";
        if (containsAny(combined, "TOO_MANY_ATTEMPTS", "TOO_MANY_REQUESTS"))
            return "Too many attempts. Please wait a moment and try again.";
        if (containsAny(combined, "INVALID_ID_TOKEN", "TOKEN_EXPIRED", "AUTH_TOKEN_INVALID", "NO_REFRESH"))
            return "Your session has expired. Please sign in again.";
        if (containsAny(combined, "ADMIN ACCESS DENIED", "FORBIDDEN"))
            return "You do not have permission to complete this action.";
        if (containsAny(combined, "NETWORK ERROR", "UNKNOWNHOSTEXCEPTION", "CONNECTEXCEPTION", "SOCKETTIMEOUTEXCEPTION"))
            return "Connection unavailable. Check your internet connection and try again.";

        if ("PRIVATE_CHAT_FORM_INVALID".equalsIgnoreCase(errorCode) && !original.isEmpty()) {
            return original.length() > 360 ? original.substring(0, 357) + "..." : original;
        }
        boolean structured = looksStructured(original);
        String candidate = details.trim();
        if (structured || looksTechnical(original)) {
            if (!candidate.isEmpty() && !looksTechnical(candidate) && !looksStructured(candidate)
                    && !candidate.equalsIgnoreCase("undefined")) {
                return candidate.length() > 180 ? candidate.substring(0, 177) + "..." : candidate;
            }
            return statusMessage(httpStatus);
        }
        if (!original.isEmpty() && !original.equalsIgnoreCase("undefined")
                && !looksTechnical(original) && !looksStructured(original)) {
            return original.length() > 180 ? original.substring(0, 177) + "..." : original;
        }
        return statusMessage(httpStatus);
    }

    /** Safe wording for Razorpay SDK checkout and cancel callbacks. */
    public static String payment(String raw, int sdkCode) {
        String original = raw == null ? "" : raw.trim();
        String details = extract(original);
        String combined = (original + " " + details).toLowerCase(Locale.US);
        if (containsAny(combined, "cancel", "cancelled", "canceled", "dismissed", "user_closed", "user closed"))
            return "Payment was cancelled. You can try again whenever you are ready.";
        if (containsAny(combined, "insufficient_funds", "insufficient funds", "low_balance"))
            return "Payment could not be completed because the payment method has insufficient funds.";
        if (containsAny(combined, "network", "timeout", "timed out", "connection"))
            return "The payment service is temporarily unavailable. If money was deducted, check your wallet before trying again.";
        if (containsAny(combined, "authentication", "payment_authentication", "otp", "verification_failed"))
            return "Payment authentication could not be completed. Please try again.";
        return "Payment could not be completed. If money was deducted, check your wallet before trying again.";
    }

    private static String statusMessage(int status) {
        if (status == 401) return "Your session has expired. Please sign in again.";
        if (status == 403) return "You do not have permission to complete this action.";
        if (status == 404) return "The requested information is not available.";
        if (status == 408 || status == 429) return "The service is busy. Please wait a moment and try again.";
        if (status >= 500) return "The service is temporarily unavailable. Please try again later.";
        return "Something went wrong. Please try again.";
    }

    private static String extract(String raw) {
        if (!looksStructured(raw)) return raw;
        try {
            if (raw.trim().startsWith("{")) return collect(new JSONObject(raw), 0);
            if (raw.trim().startsWith("[")) return collect(new JSONArray(raw), 0);
        } catch (Exception ignored) { }
        return "";
    }

    private static String collect(Object value, int depth) {
        if (depth > 4 || value == null || value == JSONObject.NULL) return "";
        StringBuilder out = new StringBuilder();
        if (value instanceof JSONObject) {
            JSONObject object = (JSONObject) value;
            for (String key : new String[]{"description", "userMessage", "message", "error_description", "reason", "code"}) {
                Object child = object.opt(key);
                if (child instanceof String || child instanceof Number) append(out, String.valueOf(child));
            }
            Object nested = object.opt("error");
            if (nested instanceof JSONObject || nested instanceof JSONArray) append(out, collect(nested, depth + 1));
        } else if (value instanceof JSONArray) {
            JSONArray array = (JSONArray) value;
            for (int i = 0; i < array.length() && i < 4; i++) append(out, collect(array.opt(i), depth + 1));
        }
        return out.toString();
    }

    private static void append(StringBuilder target, String value) {
        if (value == null || value.trim().isEmpty() || "undefined".equalsIgnoreCase(value.trim())) return;
        if (target.length() > 0) target.append(' ');
        target.append(value.trim());
    }

    private static boolean looksStructured(String value) {
        if (value == null) return false;
        String text = value.trim();
        return (text.startsWith("{") && text.endsWith("}")) || (text.startsWith("[") && text.endsWith("]"));
    }

    private static boolean looksTechnical(String value) {
        if (value == null) return true;
        String text = value.trim();
        if (text.isEmpty() || looksStructured(text)) return true;
        String upper = text.toUpperCase(Locale.US);
        return upper.contains("FIREBASE") || upper.contains("RAZORPAY") || upper.contains("FIRESTORE")
                || upper.contains("HTTP ") || upper.contains("EXCEPTION") || upper.contains("STACKTRACE")
                || upper.contains("BAD_REQUEST_ERROR") || upper.contains("PAYMENT_ERROR")
                || upper.contains("UNDEFINED") || upper.matches("[A-Z0-9_]{8,}");
    }

    private static boolean containsAny(String source, String... values) {
        for (String value : values) if (source.contains(value)) return true;
        return false;
    }
}
