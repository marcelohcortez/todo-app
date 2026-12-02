package se.marcelohcortez.keeptrack;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import se.marcelohcortez.keeptrack.widget.WidgetStore;
import se.marcelohcortez.keeptrack.widget.WidgetSync;

/**
 * Lets the web app hand the home-screen widgets their sign-in token and API address, and ask them to reload.
 * The web side calls this from frontend/lib/widget.ts; it is a no-op on the website.
 */
@CapacitorPlugin(name = "KeepTrackWidget")
public class KeepTrackWidgetPlugin extends Plugin {

    @PluginMethod
    public void setSession(PluginCall call) {
        String token = call.getString("token");
        String apiBase = call.getString("apiBase", "");
        new WidgetStore(getContext()).setSession(token, apiBase);
        WidgetSync.refreshAll(getContext());
        call.resolve();
    }

    @PluginMethod
    public void refresh(PluginCall call) {
        WidgetSync.refreshAll(getContext());
        call.resolve();
    }
}
