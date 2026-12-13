package in.smvastroservices.smvastro;

import android.app.Activity;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import java.util.concurrent.Executor;
import java.util.concurrent.atomic.AtomicBoolean;

/** Native Android Google account picker for the SMV ASTRO Native dashboard app. */
final class AstroNativeGoogleSignIn {
    interface Callback { void onSuccess(String googleIdToken); void onError(String message); }
    private static final AtomicBoolean IN_PROGRESS = new AtomicBoolean(false);
    private static final String TAG = "SMVAstroGoogleSignIn";
    private static final Executor MAIN = command -> new Handler(Looper.getMainLooper()).post(command);
    private AstroNativeGoogleSignIn() { }

    static void start(Activity activity, String webClientId, Callback callback) {
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
            callback.onError("Google Sign-In இப்போது கிடைக்கவில்லை. App-ஐ மீண்டும் திறந்து முயற்சிக்கவும்."); return;
        }
        if (webClientId == null || webClientId.trim().isEmpty()) {
            callback.onError("இந்த SMV ASTRO build-ல் Google Sign-In அமைக்கப்படவில்லை."); return;
        }
        if (!IN_PROGRESS.compareAndSet(false, true)) {
            callback.onError("Google Sign-In கோரிக்கை ஏற்கனவே திறந்துள்ளது."); return;
        }
        try {
            GetSignInWithGoogleOption option = new GetSignInWithGoogleOption.Builder(webClientId).build();
            GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
            CredentialManager manager = CredentialManager.create(activity);
            manager.getCredentialAsync(activity, request, new CancellationSignal(), MAIN,
                    new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                        @Override public void onResult(GetCredentialResponse response) {
                            try {
                                Credential credential = response == null ? null : response.getCredential();
                                if (!(credential instanceof CustomCredential)
                                        || !GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                                    if (!activity.isFinishing() && !activity.isDestroyed()) callback.onError("Google account கிடைக்கவில்லை. மீண்டும் முயற்சிக்கவும்.");
                                    return;
                                }
                                GoogleIdTokenCredential google = GoogleIdTokenCredential.createFrom(((CustomCredential) credential).getData());
                                String token = google.getIdToken();
                                if (token == null || token.trim().isEmpty()) { callback.onError("Google ID token கிடைக்கவில்லை."); return; }
                                if (!activity.isFinishing() && !activity.isDestroyed()) callback.onSuccess(token);
                            } catch (Exception error) {
                                Log.w(TAG, "Unable to parse Google sign-in credential.", error);
                                if (!activity.isFinishing() && !activity.isDestroyed()) callback.onError("Google Sign-In முடிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.");
                            } finally { IN_PROGRESS.set(false); }
                        }
                        @Override public void onError(GetCredentialException error) {
                            try {
                                Log.w(TAG, "Google sign-in failed: " + error.getClass().getSimpleName(), error);
                                if (!activity.isFinishing() && !activity.isDestroyed()) callback.onError(
                                        error instanceof GetCredentialCancellationException ? "Google Sign-In ரத்து செய்யப்பட்டது."
                                        : "Google Sign-In தொடங்க முடியவில்லை. Google Play services-ஐ புதுப்பித்து முயற்சிக்கவும்.");
                            } finally { IN_PROGRESS.set(false); }
                        }
                    });
        } catch (Exception error) {
            IN_PROGRESS.set(false);
            Log.w(TAG, "Unable to start Google sign-in.", error);
            if (!activity.isFinishing() && !activity.isDestroyed()) callback.onError("Google Sign-In திறக்க முடியவில்லை. Google Play services-ஐ சரிபார்க்கவும்.");
        }
    }
}
