package in.smvastroservices.smvastro;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import com.google.firebase.messaging.FirebaseMessaging;

import org.json.JSONObject;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.lang.ref.WeakReference;

public final class NativeWebBridge {
    private static final String LOG_TAG = "SMVNativeBridge";
    private static final Set<String> TRUSTED_ORIGINS = new HashSet<>(Arrays.asList(
        "https://smvastroservices.in",
        "https://www.smvastroservices.in",
        "https://smvastroservices.pages.dev"
    ));

    private static final String BOOTSTRAP_SCRIPT = """
        (function () {
          'use strict';
          var nativeBridge = window.SMVNativeBridge;
          if (!nativeBridge || typeof nativeBridge.postMessage !== 'function') return;
          var token = '';
          function send(action, requestId, url) {
            try {
              var request = { action: action };
              if (requestId) request.requestId = String(requestId);
              if (url) request.url = String(url).slice(0, 2048);
              nativeBridge.postMessage(JSON.stringify(request));
            } catch (_) {}
          }
          window.SMVNativeCalls = {
            isNativeApp: function () { return true; },
            getFcmToken: function () { return token; },
            requestTokenRefresh: function () { send('refreshToken'); },
            signInWithGoogle: function (requestId) { send('googleSignIn', requestId); },
            openPublicContent: function (url) { send('openPublicContent', '', url); }
          };
          nativeBridge.onmessage = function (event) {
            try {
              var message = JSON.parse(String(event.data || '{}'));
              if (message.type === 'googleIdToken') {
                var idToken = String(message.idToken || '').trim();
                if (idToken) window.dispatchEvent(new CustomEvent('smv:native-google-token', {
                  detail: { requestId: String(message.requestId || ''), idToken: idToken }
                }));
                return;
              }
              if (message.type === 'googleSignInError') {
                window.dispatchEvent(new CustomEvent('smv:native-google-error', {
                  detail: { requestId: String(message.requestId || ''), message: String(message.message || 'Google Sign-In failed.') }
                }));
                return;
              }
              if (message.type !== 'token') return;
              token = String(message.token || '').trim();
              if (token && typeof window.__smvNativeFcmTokenReady === 'function') {
                window.__smvNativeFcmTokenReady(token);
              }
            } catch (_) {}
          };
          send('getToken');
        })();
        """;

    private NativeWebBridge() {}

    public static void install(Context context, WebView webView) {
        // Keep Blog new-window routing available even on Android System WebView
        // versions that do not support WEB_MESSAGE_LISTENER.
        webView.addJavascriptInterface(new PublicContentBridge(context), "SMVNativePublicContent");
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            Log.w(LOG_TAG, "Native bridge unavailable; update Android System WebView to enable it.");
            return;
        }

        WebViewCompat.addWebMessageListener(
            webView,
            "SMVNativeBridge",
            TRUSTED_ORIGINS,
            (view, message, sourceOrigin, isMainFrame, replyProxy) -> {
                if (!isMainFrame || !isTrustedOrigin(sourceOrigin)) return;
                handleMessage(context, message, replyProxy);
            }
        );

        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(webView, BOOTSTRAP_SCRIPT, TRUSTED_ORIGINS);
        } else {
            Log.w(LOG_TAG, "Document-start JavaScript unavailable; native website bridge is disabled on this WebView.");
        }
    }

    private static boolean isTrustedOrigin(Uri origin) {
        if (origin == null || !"https".equalsIgnoreCase(origin.getScheme())) return false;
        String host = origin.getHost();
        return "smvastroservices.in".equalsIgnoreCase(host)
            || "www.smvastroservices.in".equalsIgnoreCase(host)
            || "smvastroservices.pages.dev".equalsIgnoreCase(host);
    }

    public static final class PublicContentBridge {
        private final WeakReference<Context> contextReference;

        PublicContentBridge(Context context) {
            contextReference = new WeakReference<>(context);
        }

        @JavascriptInterface
        public void openBlog(String rawUrl) {
            Context context = contextReference.get();
            if (context != null) openPublicContentInBrowser(context, rawUrl);
        }
    }

    private static void handleMessage(Context context, WebMessageCompat message, JavaScriptReplyProxy replyProxy) {
        try {
            JSONObject request = new JSONObject(message == null ? "" : message.getData());
            String action = request.optString("action", "");
            if ("googleSignIn".equals(action)) {
                String requestId = request.optString("requestId", "");
                if (requestId.length() > 80 || requestId.trim().isEmpty()) {
                    Log.w(LOG_TAG, "Rejected a Google sign-in request with an invalid request ID.");
                    return;
                }
                NativeGoogleSignIn.start(context instanceof Activity ? (Activity) context : null,
                        replyProxy, requestId);
                return;
            }
            if ("openPublicContent".equals(action)) {
                openPublicContentInBrowser(context, request.optString("url", ""));
                return;
            }
            if (!"getToken".equals(action) && !"refreshToken".equals(action)) return;

            String saved = context.getSharedPreferences(SmvAstroApplication.PUSH_PREFS, Context.MODE_PRIVATE)
                .getString(NativePushMessagingService.PREF_TOKEN, "");
            if ("getToken".equals(action) && saved != null && !saved.trim().isEmpty()) {
                postToken(replyProxy, saved.trim());
                return;
            }

            NativePushMessagingService.refreshToken(context, token -> postToken(replyProxy, token));
        } catch (Exception error) {
            Log.w(LOG_TAG, "Rejected invalid native bridge message.", error);
        }
    }

    private static void openPublicContentInBrowser(Context context, String rawUrl) {
        try {
            if (rawUrl == null || rawUrl.length() > 2048) return;
            Uri uri = Uri.parse(rawUrl);
            String id = uri.getQueryParameter("id");
            int port = uri.getPort();
            if (!isTrustedOrigin(uri) || (port != -1 && port != 443)
                    || !"/content.html".equals(uri.getPath())
                    || uri.getUserInfo() != null
                    || id == null || !id.matches("[A-Za-z0-9_-]{1,128}")) {
                Log.w(LOG_TAG, "Rejected an untrusted public content URL.");
                return;
            }
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            if (!(context instanceof Activity)) intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
        } catch (Exception error) {
            Log.w(LOG_TAG, "Could not open the public Blog page in the browser.", error);
        }
    }

    private static void postToken(JavaScriptReplyProxy replyProxy, String token) {
        try {
            JSONObject response = new JSONObject();
            response.put("type", "token");
            response.put("token", token == null ? "" : token);
            replyProxy.postMessage(response.toString());
        } catch (Exception error) {
            Log.w(LOG_TAG, "Could not return the FCM token to the app page.", error);
        }
    }
}
