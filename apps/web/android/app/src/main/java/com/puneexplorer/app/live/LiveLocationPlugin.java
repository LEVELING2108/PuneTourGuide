package com.puneexplorer.app.live;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.List;

/**
 * The app's side of {@link LiveLocationService} (apps/web/src/lib/nativeLive.ts).
 *
 * prepare(): start the service now, while the app is on screen (Android refuses to start
 * location sharing from the background, and SOS opens the dialler straight after).
 * publish()/unpublish(): add or remove a session. Events: "status", "location", "stopped".
 */
@CapacitorPlugin(
    name = "LiveLocation",
    permissions = {@Permission(alias = "notifications", strings = {Manifest.permission.POST_NOTIFICATIONS})}
)
public class LiveLocationPlugin extends Plugin implements LiveLocationService.Listener {

    @Override
    public void load() {
        LiveLocationService.listener = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (LiveLocationService.listener == this) LiveLocationService.listener = null;
    }

    /** Starts the service (or refreshes its texts) and keeps it up briefly with nothing to publish yet. */
    @PluginMethod
    public void prepare(PluginCall call) {
        LiveLocationService.holdUntil = Math.max(LiveLocationService.holdUntil, System.currentTimeMillis() + 90_000);
        ensureStarted(call);
    }

    @PluginMethod
    public void publish(PluginCall call) {
        String sessionId = call.getString("sessionId");
        String socketUrl = call.getString("socketUrl");
        String token = call.getString("token");
        if (sessionId == null || socketUrl == null || token == null || !socketUrl.startsWith("wss://") && !socketUrl.startsWith("ws://")) {
            call.reject("sessionId, socketUrl (ws/wss) and token are required", "BAD_INPUT");
            return;
        }
        Double lat = call.getDouble("lat");
        Double lng = call.getDouble("lng");
        if (lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) LiveLocationService.seed(lat, lng);
        LiveLocationService.wanted.put(sessionId, new LiveLocationService.Target(socketUrl, token));
        ensureStarted(call);
    }

    @PluginMethod
    public void unpublish(PluginCall call) {
        String sessionId = call.getString("sessionId");
        if (sessionId != null) LiveLocationService.wanted.remove(sessionId);
        syncRunning();
        call.resolve();
    }

    @PluginMethod
    public void stopAll(PluginCall call) {
        LiveLocationService.wanted.clear();
        LiveLocationService.holdUntil = 0;
        syncRunning();
        call.resolve();
    }

    /** Which sessions the service is publishing right now. */
    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("running", LiveLocationService.running != null);
        r.put("sessionIds", new JSArray(LiveLocationService.wanted.keySet()));
        call.resolve(r);
    }

    /** Android 13+: the notification needs permission. Sharing works either way; only the notification is hidden. */
    @PluginMethod
    public void requestNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || getPermissionState("notifications") == PermissionState.GRANTED) {
            resolveNotifications(call);
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationsResult");
    }

    @PermissionCallback
    private void notificationsResult(PluginCall call) {
        resolveNotifications(call);
    }

    private void resolveNotifications(PluginCall call) {
        JSObject r = new JSObject();
        r.put(
            "granted",
            Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || getPermissionState("notifications") == PermissionState.GRANTED
        );
        call.resolve(r);
    }

    private void ensureStarted(PluginCall call) {
        Context c = getContext();
        if (!LiveLocationService.hasLocationPermission(c)) {
            call.reject("Location permission is not granted", "NO_LOCATION");
            return;
        }
        LiveLocationService svc = LiveLocationService.running;
        if (svc != null) {
            // Already running: no new start (which Android may refuse from the background)
            getBridge().executeOnMainThread(svc::sync);
            call.resolve();
            return;
        }
        Intent i = new Intent(c, LiveLocationService.class)
            .putExtra(LiveLocationService.EXTRA_TITLE, call.getString("title"))
            .putExtra(LiveLocationService.EXTRA_TEXT, call.getString("text"))
            .putExtra(LiveLocationService.EXTRA_STOP, call.getString("stop"))
            .putExtra(LiveLocationService.EXTRA_CHANNEL, call.getString("channel"));
        try {
            ContextCompat.startForegroundService(c, i);
            call.resolve();
        } catch (RuntimeException e) {
            // e.g. ForegroundServiceStartNotAllowedException: the app is in the background
            call.reject("Android did not allow live location to start", "NOT_ALLOWED");
        }
    }

    private void syncRunning() {
        LiveLocationService svc = LiveLocationService.running;
        if (svc != null) getBridge().executeOnMainThread(svc::sync);
    }

    @Override
    public void onStatus(String sessionId, String state) {
        JSObject e = new JSObject();
        e.put("sessionId", sessionId);
        e.put("state", state);
        notifyListeners("status", e);
    }

    @Override
    public void onLocation(double lat, double lng, @Nullable Float acc) {
        JSObject e = new JSObject();
        e.put("lat", lat);
        e.put("lng", lng);
        if (acc != null) e.put("acc", acc);
        notifyListeners("location", e);
    }

    @Override
    public void onStopped(List<String> sessionIds, boolean byUser) {
        JSObject e = new JSObject();
        e.put("sessionIds", new JSArray(sessionIds));
        e.put("byUser", byUser);
        notifyListeners("stopped", e, true);
    }
}
