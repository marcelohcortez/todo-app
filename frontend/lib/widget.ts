import { registerPlugin } from "@capacitor/core";
import { apiBase, isNativeApp } from "./native";
import { getSessionToken } from "./session";

// Native side of the home-screen widgets (frontend/android, KeepTrackWidgetPlugin.java). The widgets run outside
// the WebView, so they need their own copy of the sign-in token and the API address, and a nudge whenever the
// data changes. On the website these calls do nothing.
interface KeepTrackWidgetPlugin {
  setSession(options: { token: string | null; apiBase: string }): Promise<void>;
  refresh(): Promise<void>;
}

const KeepTrackWidget = registerPlugin<KeepTrackWidgetPlugin>("KeepTrackWidget");

/** Copies the current sign-in token (or clears it when signed out) to the widgets. */
export function syncWidgetSession(): void {
  if (!isNativeApp()) return;
  KeepTrackWidget.setSession({ token: getSessionToken(), apiBase: apiBase() }).catch(() => {});
}

/** Asks the widgets to reload their items. */
export function refreshWidgets(): void {
  if (!isNativeApp()) return;
  KeepTrackWidget.refresh().catch(() => {});
}
