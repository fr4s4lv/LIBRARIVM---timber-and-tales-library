package com.timberandtales.librarium;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

/**
 * Librarium on Android: the app's own plugins (voices, shared folder, biometric unlock, files
 * from other apps, status bar) and the Back button, which first closes the open panel.
 */
public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ScreenChromePlugin.class);
        registerPlugin(VoicePlugin.class);
        registerPlugin(VaultBiometryPlugin.class);
        registerPlugin(SyncFolderPlugin.class);
        registerPlugin(IncomingFilesPlugin.class);
        super.onCreate(savedInstanceState);
        IncomingFilesPlugin.receive(this, getIntent());

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() == null) {
                    finishNow();
                    return;
                }
                final WebView web = getBridge().getWebView();
                // the page closes its open panel or menu first (see src/lib/android-back.ts)
                web.evaluateJavascript(
                    "(function(){try{return !!(window.__librariumBack&&window.__librariumBack());}catch(e){return false;}})()",
                    value -> {
                        if ("true".equals(value)) return;
                        if (web.canGoBack()) web.goBack();
                        else finishNow();
                    }
                );
            }

            private void finishNow() {
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
                setEnabled(true);
            }
        });
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        IncomingFilesPlugin.receive(this, intent);
    }
}
