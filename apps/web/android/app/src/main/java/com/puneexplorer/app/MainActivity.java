package com.puneexplorer.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;
import com.puneexplorer.app.auth.GoogleSignInPlugin;
import com.puneexplorer.app.live.LiveLocationPlugin;
import com.puneexplorer.app.phone.PhoneToolsPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // The app's own plugins register before the bridge starts
        registerPlugin(LiveLocationPlugin.class);
        registerPlugin(PhoneToolsPlugin.class);
        registerPlugin(GoogleSignInPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
