package in.smvastroservices.live;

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

/** Native Android Google account picker shared by the three standalone role apps. */
public final class GoogleSignIn {
    public interface Callback {
        void onSuccess(String googleIdToken);
        void onError(String message);
    }

    private static final AtomicBoolean IN_PROGRESS = new AtomicBoolean(false);
    private static final String TAG = "SMVGoogleSignIn";
    private static final Executor MAIN = command -> new Handler(Looper.getMainLooper()).post(command);

    private GoogleSignIn() { }

    public static void start(Activity activity, String webClientId, Callback callback) {
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
            callback.onError("Sign-in is unavailable. Reopen the app and try again.");
            return;
        }
        if (webClientId == null || webClientId.trim().isEmpty()) {
            callback.onError("Google sign-in is not configured for this build.");
            return;
        }
        if (!IN_PROGRESS.compareAndSet(false, true)) {
            callback.onError("A sign-in request is already open.");
            return;
        }
        try {
            // This is the explicit Sign in with Google button flow.
            // GetGoogleIdOption is the account-picker / bottom-sheet flow.
            GetSignInWithGoogleOption option =
                    new GetSignInWithGoogleOption.Builder(webClientId).build();
            GetCredentialRequest request = new GetCredentialRequest.Builder()
                    .addCredentialOption(option)
                    .build();
            CredentialManager manager = CredentialManager.create(activity);
            manager.getCredentialAsync(
                    activity,
                    request,
                    new CancellationSignal(),
                    MAIN,
                    new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                        @Override public void onResult(GetCredentialResponse response) {
                            try {
                                Credential credential = response == null ? null : response.getCredential();
                                if (!(credential instanceof CustomCredential)
                                        || !GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                                    if (!activity.isFinishing() && !activity.isDestroyed()) {
                                        callback.onError("Google did not return a supported account. Please try again.");
                                    }
                                    return;
                                }
                                GoogleIdTokenCredential google =
                                        GoogleIdTokenCredential.createFrom(((CustomCredential) credential).getData());
                                String token = google.getIdToken();
                                if (token == null || token.trim().isEmpty()) {
                                    callback.onError("Google returned an empty sign-in token.");
                                    return;
                                }
                                if (!activity.isFinishing() && !activity.isDestroyed()) {
                                    callback.onSuccess(token);
                                }
                            } catch (Throwable error) {
                                Log.w(TAG, "Unable to parse Google sign-in credential.", error);
                                if (!activity.isFinishing() && !activity.isDestroyed()) {
                                    callback.onError("Google sign-in could not be completed: " + error);
                                }
                            } finally {
                                IN_PROGRESS.set(false);
                            }
                        }
                        @Override public void onError(GetCredentialException error) {
                            try {
                                Log.w(TAG, "Google sign-in request failed: " + error.getClass().getSimpleName(), error);
                                if (!activity.isFinishing() && !activity.isDestroyed()) {
                                    callback.onError(error instanceof GetCredentialCancellationException
                                            ? "Google sign-in was cancelled."
                                            : "Google sign-in could not start ("
                                                    + error.getClass().getSimpleName()
                                                    + "). Update Google Play services and try again.");
                                }
                            } finally {
                                IN_PROGRESS.set(false);
                            }
                        }
                    });
        } catch (Throwable error) {
            IN_PROGRESS.set(false);
            Log.w(TAG, "Unable to start Google sign-in.", error);
            if (!activity.isFinishing() && !activity.isDestroyed()) {
                callback.onError("Unable to open Google sign-in ("
                        + error.getClass().getSimpleName() + ": " + error.getMessage()
                        + "). Please update Google Play services and try again.");
            }
        }
    }
}
