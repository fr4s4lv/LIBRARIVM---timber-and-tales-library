// The status bar of iPhone/iPad (time, battery): hidden while the bookcase is on the whole screen.
import { Capacitor, registerPlugin } from "@capacitor/core";

interface ScreenChromePlugin {
  setStatusBarHidden(o: { hidden: boolean }): Promise<void>;
}

const plugin =
  Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("ScreenChrome")
    ? registerPlugin<ScreenChromePlugin>("ScreenChrome")
    : null;

let current = false;
export function setStatusBarHidden(hidden: boolean) {
  if (!plugin || hidden === current) return;
  current = hidden;
  void plugin.setStatusBarHidden({ hidden }).catch(() => undefined);
}
