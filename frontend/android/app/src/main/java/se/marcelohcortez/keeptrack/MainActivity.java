package se.marcelohcortez.keeptrack;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Must be registered before the bridge starts.
        registerPlugin(KeepTrackWidgetPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
