package in.smvastroservices.live;

import org.json.JSONObject;

/** Implemented by each app's Activity. The shared dashboards call back into it for app-level services. */
public interface Host {
    Kit kit();
    SmvApi api();
    SmvEvents events();
    /** Return to the app's own login/home screen. */
    void logout(String message);
    /** Open Razorpay Checkout (Customer / SMV ASTRO only). */
    void openCheckout(JSONObject options, PaymentCallback callback);
    /** Ask for the microphone permission; run the action once granted. */
    void requireMicrophone(Runnable whenGranted);
    /** Brand name used in headers, e.g. "SMV CUSTOMER". */
    String brand();

    interface PaymentCallback {
        void onSuccess(String paymentId, String orderId, String signature);
        void onFailure(String message);
    }
}
