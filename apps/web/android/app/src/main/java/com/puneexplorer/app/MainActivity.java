package com.puneexplorer.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;
import com.puneexplorer.app.live.LiveLocationPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // The app's own plugins register before the bridge starts
        registerPlugin(LiveLocationPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
