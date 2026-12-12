package com.etukas.app;

import android.content.res.Configuration;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.core.view.WindowCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            WebSettings settings = webView.getSettings();
            settings.setUseWideViewPort(true);
            settings.setLoadWithOverviewMode(true);
            settings.setBuiltInZoomControls(false);
            settings.setDisplayZoomControls(false);
        }
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);

        if (getBridge() != null && getBridge().getWebView() != null) {
            final String orientation =
                newConfig.orientation == Configuration.ORIENTATION_LANDSCAPE
                    ? "landscape"
                    : "portrait";
            final String js = String.format(
                "window.dispatchEvent(new CustomEvent('etukas-native-viewport-change', { detail: { platform: 'android', orientation: '%s', smallestScreenWidthDp: %d, widthDp: %d, heightDp: %d } }));",
                orientation,
                newConfig.smallestScreenWidthDp,
                newConfig.screenWidthDp,
                newConfig.screenHeightDp
            );
            getBridge().getWebView().post(() -> getBridge().getWebView().evaluateJavascript(js, null));
        }
    }
}
