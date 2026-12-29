package com.timberandtales.librarium;

import android.app.Activity;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** The status bar (time, battery): hidden while the bookcase fills the whole screen. */
@CapacitorPlugin(name = "ScreenChrome")
public class ScreenChromePlugin extends Plugin {

    @PluginMethod
    public void setStatusBarHidden(PluginCall call) {
        final boolean hidden = Boolean.TRUE.equals(call.getBoolean("hidden", false));
        final Activity activity = getActivity();
        activity.runOnUiThread(() -> {
            WindowInsetsControllerCompat c = WindowCompat.getInsetsController(
                activity.getWindow(),
                activity.getWindow().getDecorView()
            );
            c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            if (hidden) c.hide(WindowInsetsCompat.Type.statusBars());
            else c.show(WindowInsetsCompat.Type.statusBars());
            call.resolve();
        });
    }
}
