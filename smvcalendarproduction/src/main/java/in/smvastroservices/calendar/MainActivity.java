package in.smvastroservices.calendar;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.ServiceWorkerController;
import android.webkit.ServiceWorkerWebSettings;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

import java.util.Locale;

public class MainActivity extends Activity {
    private static final String APP_ENTRY_PATH = "/horoscope/calendar/";
    private static final String HOME_URL = "https://calendar.smvastroservices.in/horoscope/calendar/?lang=en&source=android-production";
    private static final String OWN_HOST = "calendar.smvastroservices.in";
    private static final String EXTRA_URL = "smv_open_url";
    private static final int FILE_CHOOSER_REQUEST = 6001;
    private static final int LOCATION_PERMISSION_REQUEST = 6002;

    private WebView webView;
    private ProgressBar progress;
    private ValueCallback<Uri[]> fileChooserCallback;
    private GeolocationPermissions.Callback pendingGeolocationCallback;
    private String pendingGeolocationOrigin;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            buildWebView();
            if (savedInstanceState != null) {
                webView.restoreState(savedInstanceState);
                String restoredUrl = webView.getUrl();
                String scopedUrl = normalizeOwnHostEntryUrl(restoredUrl);
                if (scopedUrl != null && !scopedUrl.equals(restoredUrl)) webView.loadUrl(scopedUrl);
            } else {
                webView.loadUrl(resolveStartUrl(getIntent()));
            }
        } catch (Throwable t) {
            showFatalMessage("SMV CALENDAR could not start the Android WebView. Please enable or update Android System WebView/Chrome, then reopen the app.");
        }
    }

    private void buildWebView() {
        FrameLayout root = new FrameLayout(this);
        webView = new WebView(this);
        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setMax(100);

        FrameLayout.LayoutParams webParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT);
        FrameLayout.LayoutParams progressParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(3));
        progressParams.gravity = Gravity.TOP;

        root.addView(webView, webParams);
        root.addView(progress, progressParams);
        setContentView(root);

        WebSettings settings = webView.getSettings();
        // Keep the WebView HTTP cache in normal online-first mode. The website's
        // scoped Service Workers own versioned UI/offline caches and refresh them
        // from the network; never clear WebView or origin storage on app launch.
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        ServiceWorkerWebSettings serviceWorkerSettings =
                ServiceWorkerController.getInstance().getServiceWorkerWebSettings();
        serviceWorkerSettings.setCacheMode(WebSettings.LOAD_DEFAULT);
        serviceWorkerSettings.setBlockNetworkLoads(false);
        settings.setJavaScriptEnabled(true);
        settings.setGeolocationEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowContentAccess(true);
        settings.setAllowFileAccess(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setSupportMultipleWindows(false);
        settings.setLoadsImagesAutomatically(true);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return handleNavigation(request.getUrl());
            }

            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleNavigation(Uri.parse(url));
            }

            @Override
            public void onPageCommitVisible(WebView view, String url) {
                super.onPageCommitVisible(view, url);
                hidePwaInstallUi(view);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                hidePwaInstallUi(view);
                keepSmvProductNavigationInCurrentWebView(view);
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin,
                                                           GeolocationPermissions.Callback callback) {
                if (!isTrustedCalendarOrigin(origin)) {
                    callback.invoke(origin, false, false);
                    return;
                }
                if (hasLocationPermission()) {
                    callback.invoke(origin, true, false);
                    return;
                }

                if (pendingGeolocationCallback != null) {
                    pendingGeolocationCallback.invoke(pendingGeolocationOrigin, false, false);
                }
                pendingGeolocationOrigin = origin;
                pendingGeolocationCallback = callback;
                try {
                    requestPermissions(new String[] {
                            Manifest.permission.ACCESS_FINE_LOCATION,
                            Manifest.permission.ACCESS_COARSE_LOCATION
                    }, LOCATION_PERMISSION_REQUEST);
                } catch (RuntimeException error) {
                    finishGeolocationPermission(false);
                }
            }

            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                progress.setProgress(newProgress);
                progress.setVisibility(newProgress >= 100 ? android.view.View.GONE : android.view.View.VISIBLE);
            }

            @Override
            public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> filePathCallback,
                                             FileChooserParams fileChooserParams) {
                if (fileChooserCallback != null) fileChooserCallback.onReceiveValue(null);
                fileChooserCallback = filePathCallback;
                try {
                    Intent chooser = fileChooserParams.createIntent();
                    startActivityForResult(chooser, FILE_CHOOSER_REQUEST);
                    return true;
                } catch (ActivityNotFoundException ex) {
                    fileChooserCallback = null;
                    return false;
                }
            }
        });

        webView.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> openExternal(Uri.parse(url)));
    }

    private boolean hasLocationPermission() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean isTrustedCalendarOrigin(String origin) {
        try {
            Uri uri = Uri.parse(origin);
            return "https".equalsIgnoreCase(uri.getScheme())
                    && OWN_HOST.equalsIgnoreCase(uri.getHost());
        } catch (Exception ignored) {
            return false;
        }
    }

    private void finishGeolocationPermission(boolean granted) {
        GeolocationPermissions.Callback callback = pendingGeolocationCallback;
        String origin = pendingGeolocationOrigin;
        pendingGeolocationCallback = null;
        pendingGeolocationOrigin = null;
        if (callback != null && origin != null) callback.invoke(origin, granted, false);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != LOCATION_PERMISSION_REQUEST) return;
        finishGeolocationPermission(hasLocationPermission());
    }

    private void hidePwaInstallUi(WebView view) {
        if (view == null) return;
        String script = "(function(){try{" +
                "var id='smv-android-production-hide-pwa-install';" +
                "if(!document.getElementById(id)){" +
                "var s=document.createElement('style');s.id=id;" +
                "s.textContent='#smvInstallAppSection,#smvHoroscopeInstallArea,#smvCalendarInstallArea,#smvHoroscopeAndroidApkSection,#smvCalendarAndroidApkSection,.cal-app-link,.cal-download-app-link{display:none!important;visibility:hidden!important}';" +
                "(document.head||document.documentElement).appendChild(s);" +
                "}" +
                "['smvInstallAppSection','smvHoroscopeInstallArea','smvCalendarInstallArea','smvHoroscopeAndroidApkSection','smvCalendarAndroidApkSection'].forEach(function(x){var e=document.getElementById(x);if(e){e.hidden=true;e.setAttribute('aria-hidden','true');}});" +
                "}catch(e){}})();";
        view.evaluateJavascript(script, null);
    }


    // Cross-product links stay in this APK's current WebView, including anchors
    // that request a new browsing context (target="_blank"). This is Android-only.
    private void keepSmvProductNavigationInCurrentWebView(WebView view) {
        if (view == null) return;
        String script = "(function(){try{" +
                "if(window.__smvAndroidProductNavigationInstalled)return;" +
                "window.__smvAndroidProductNavigationInstalled=true;" +
                "var hosts=Object.create(null);" +
                "['smvastroservices.in','www.smvastroservices.in','horoscope.smvastroservices.in','calendar.smvastroservices.in'].forEach(function(host){hosts[host]=true;});" +
                "document.addEventListener('click',function(event){" +
                "var node=event.target;if(node&&node.nodeType!==1)node=node.parentElement;" +
                "var link=node&&node.closest?node.closest('a[href]'):null;if(!link)return;" +
                "var target;try{target=new URL(link.href,window.location.href);}catch(_){return;}" +
                "var host=target.hostname.toLowerCase();" +
                "if(target.protocol!=='https:'||!hosts[host])return;" +
                "var newContext=(link.getAttribute('target')||'').toLowerCase()==='_blank';" +
                "if(host===window.location.hostname.toLowerCase()&&!newContext)return;" +
                "event.preventDefault();link.removeAttribute('target');window.location.assign(target.href);" +
                "},true);" +
                "}catch(e){}})();";
        view.evaluateJavascript(script, null);
    }

    private boolean handleNavigation(Uri uri) {
        if (uri == null) return false;
        String scheme = lower(uri.getScheme());
        if ("http".equals(scheme) || "https".equals(scheme)) {
            String host = lower(uri.getHost());
            if (isSmvHost(host)) {
                // Keep all first-party SMV product destinations inside this app's current WebView.
                // Installed sibling apps must never capture these in-app navigation taps.
                return false;
            }
            openExternal(uri);
            return true;
        }

        if ("intent".equals(scheme)) {
            try {
                Intent intent = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME);
                startActivity(intent);
            } catch (Exception ignored) {}
            return true;
        }

        openExternal(uri);
        return true;
    }

    private void openExternal(Uri uri) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            startActivity(intent);
        } catch (Exception ignored) {}
    }

    private String normalizeOwnHostEntryUrl(String candidate) {
        if (candidate == null) return null;
        try {
            Uri uri = Uri.parse(candidate);
            String scheme = lower(uri.getScheme());
            String host = lower(uri.getHost());
            String path = uri.getPath();
            if (("https".equals(scheme) || "http".equals(scheme))
                    && OWN_HOST.equals(host)
                    && (path == null || path.isEmpty() || "/".equals(path))) {
                // Keep the document under the /horoscope/calendar/ Service Worker scope.
                return uri.buildUpon().path(APP_ENTRY_PATH).build().toString();
            }
        } catch (Exception ignored) {}
        return candidate;
    }

    private String resolveStartUrl(Intent intent) {
        String candidate = intent == null ? null : intent.getStringExtra(EXTRA_URL);
        if (candidate != null) {
            try {
                Uri uri = Uri.parse(candidate);
                String scheme = lower(uri.getScheme());
                String host = lower(uri.getHost());
                if (("https".equals(scheme) || "http".equals(scheme)) && isSmvHost(host)) {
                    return normalizeOwnHostEntryUrl(candidate);
                }
            } catch (Exception ignored) {}
        }
        return HOME_URL;
    }

    private boolean ownsHost(String host) {
        if (host == null) return false;
        if (OWN_HOST.equals(host)) return true;
        return "smvastroservices.in".equals(OWN_HOST) && "www.smvastroservices.in".equals(host);
    }

    private static boolean isSmvHost(String host) {
        // First-party SMV product hosts plus the SMV Shoopy store (Products) all open
        // inside this app's own WebView, never in an external browser or sibling app.
        return "smvastroservices.in".equals(host)
                || "www.smvastroservices.in".equals(host)
                || "horoscope.smvastroservices.in".equals(host)
                || "calendar.smvastroservices.in".equals(host)
                || "smvastroservices.store.shoopy.in".equals(host);
    }

    private static String lower(String value) {
        return value == null ? "" : value.toLowerCase(Locale.US);
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private void showFatalMessage(String message) {
        TextView text = new TextView(this);
        text.setText(message);
        text.setTextColor(Color.BLACK);
        text.setTextSize(16f);
        text.setGravity(Gravity.CENTER);
        text.setPadding(dp(24), dp(24), dp(24), dp(24));
        setContentView(text);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (webView != null) webView.loadUrl(resolveStartUrl(intent));
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQUEST && fileChooserCallback != null) {
            Uri[] result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            fileChooserCallback.onReceiveValue(result);
            fileChooserCallback = null;
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        if (webView != null) webView.saveState(outState);
        super.onSaveInstanceState(outState);
    }

    @Override
    protected void onPause() {
        if (webView != null) webView.onPause();
        CookieManager.getInstance().flush();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        finishGeolocationPermission(false);
        if (fileChooserCallback != null) {
            fileChooserCallback.onReceiveValue(null);
            fileChooserCallback = null;
        }
        if (webView != null) {
            webView.stopLoading();
            webView.setWebChromeClient(null);
            webView.setWebViewClient(null);
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
