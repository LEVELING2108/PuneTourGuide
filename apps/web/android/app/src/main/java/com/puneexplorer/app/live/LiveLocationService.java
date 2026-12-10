package com.puneexplorer.app.live;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

import com.puneexplorer.app.R;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.WebSocket;
import okhttp3.WebSocketListener;

/**
 * Keeps an SOS or a live trip share going with the screen off (TECH_DESIGN §9.5 / §9.6, Android).
 *
 * A foreground service with a visible notification: it reads GPS itself and publishes to the safety
 * service over the same WebSocket protocol as the web app ({"type":"auth","token":…} first, then
 * {lat,lng,acc} at most every 3 s, the last fix again every 15 s, reconnecting with backoff).
 * It runs only while a session is being shared (or for a short moment while SOS creates one),
 * never asks for "all the time" location, and stops itself after 14 hours.
 */
public class LiveLocationService extends Service {
    static final String ACTION_STOP = "com.puneexplorer.app.live.STOP";
    static final String EXTRA_TITLE = "title";
    static final String EXTRA_CHANNEL = "channel";
    static final String EXTRA_TEXT = "text";
    static final String EXTRA_STOP = "stop";

    private static final String CHANNEL_ID = "live_location";
    private static final int NOTIFICATION_ID = 112;
    private static final long MIN_INTERVAL_MS = 3_000;
    private static final long HEARTBEAT_MS = 15_000;
    private static final long MAX_RUN_MS = TimeUnit.HOURS.toMillis(14);
    /** How long the service waits for SOS to create its session before giving up. */
    private static final long HOLD_MS = 90_000;
    /** The safety service closes with 4404 when the session is unknown or has ended. */
    private static final int CODE_SESSION_GONE = 4404;

    /** What the plugin wants published: sessionId → where and how. */
    static final Map<String, Target> wanted = new ConcurrentHashMap<>();
    /** Until when the service stays up with nothing to publish (SOS is still creating its session). */
    static volatile long holdUntil = 0;
    static volatile String title = "Sharing your live location";
    static volatile String text = "Your contacts can follow you on a map.";
    static volatile String stopLabel = "Stop";
    /** The name Android shows for this kind of notification in the app's settings. */
    static volatile String channelName = "Live location shared";
    static volatile Listener listener;
    static volatile LiveLocationService running;
    /** The app's last known position, sent until the service gets its own first fix. */
    static volatile JSONObject seedFix;

    static void seed(double lat, double lng) {
        JSONObject fix = new JSONObject();
        try {
            fix.put("lat", lat);
            fix.put("lng", lng);
        } catch (JSONException ignored) {
            return;
        }
        seedFix = fix;
    }

    interface Listener {
        void onStatus(String sessionId, String state);

        void onLocation(double lat, double lng, @Nullable Float acc);

        /** The notification's Stop button, or the 14-hour limit. */
        void onStopped(List<String> sessionIds, boolean byUser);
    }

    static final class Target {
        final String socketUrl;
        final String token;

        Target(String socketUrl, String token) {
            this.socketUrl = socketUrl;
            this.token = token;
        }
    }

    private final Map<String, Publisher> publishers = new ConcurrentHashMap<>();
    private final Handler main = new Handler(Looper.getMainLooper());
    private OkHttpClient http;
    private LocationManager locations;
    private PowerManager.WakeLock wake;
    private volatile JSONObject last;
    private long startedAt;
    private boolean listening;

    private final LocationListener onFix = new LocationListener() {
        @Override
        public void onLocationChanged(@NonNull Location l) {
            JSONObject fix = new JSONObject();
            try {
                fix.put("lat", l.getLatitude());
                fix.put("lng", l.getLongitude());
                if (l.hasAccuracy()) fix.put("acc", l.getAccuracy());
            } catch (JSONException ignored) {
                return;
            }
            last = fix;
            Listener li = listener;
            if (li != null) li.onLocation(l.getLatitude(), l.getLongitude(), l.hasAccuracy() ? l.getAccuracy() : null);
            for (Publisher p : publishers.values()) p.sendIfDue();
        }

        // Older Android versions call these; nothing to do.
        @Override
        public void onProviderEnabled(@NonNull String provider) {}

        @Override
        public void onProviderDisabled(@NonNull String provider) {}
    };

    private final Runnable heartbeat = new Runnable() {
        @Override
        public void run() {
            for (Publisher p : publishers.values()) p.send();
            if (System.currentTimeMillis() - startedAt > MAX_RUN_MS) {
                stopAll(false);
                return;
            }
            if (publishers.isEmpty() && System.currentTimeMillis() > holdUntil) {
                shutdown();
                return;
            }
            main.postDelayed(this, HEARTBEAT_MS);
        }
    };

    static boolean hasLocationPermission(Context c) {
        return ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        running = this;
        startedAt = System.currentTimeMillis();
        http = new OkHttpClient.Builder().pingInterval(20, TimeUnit.SECONDS).connectTimeout(15, TimeUnit.SECONDS).build();
        locations = (LocationManager) getSystemService(LOCATION_SERVICE);
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "PuneExplorer:live");
        wake.setReferenceCounted(false);
    }

    @Override
    public int onStartCommand(@Nullable Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopAll(true);
            return START_NOT_STICKY;
        }
        if (intent != null) {
            if (intent.getStringExtra(EXTRA_TITLE) != null) title = intent.getStringExtra(EXTRA_TITLE);
            if (intent.getStringExtra(EXTRA_TEXT) != null) text = intent.getStringExtra(EXTRA_TEXT);
            if (intent.getStringExtra(EXTRA_STOP) != null) stopLabel = intent.getStringExtra(EXTRA_STOP);
            if (intent.getStringExtra(EXTRA_CHANNEL) != null) channelName = intent.getStringExtra(EXTRA_CHANNEL);
        }
        try {
            int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q ? ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION : 0;
            ServiceCompat.startForeground(this, NOTIFICATION_ID, notification(), type);
        } catch (RuntimeException e) {
            // No location permission, or Android refused a start from the background: the web app
            // keeps publishing on its own while it is open.
            for (String id : wanted.keySet()) report(id, "failed");
            shutdown();
            return START_NOT_STICKY;
        }
        startLocation();
        wake.acquire(MAX_RUN_MS);
        main.removeCallbacks(heartbeat);
        main.postDelayed(heartbeat, HEARTBEAT_MS);
        sync();
        // Not restarted by the system after being killed: the share's state lives in the app.
        return START_NOT_STICKY;
    }

    /** Connects new sessions and drops removed ones; stops when nothing is left to do. */
    void sync() {
        for (Map.Entry<String, Target> e : wanted.entrySet()) {
            Publisher p = publishers.get(e.getKey());
            if (p == null || !p.target.token.equals(e.getValue().token)) {
                if (p != null) p.close();
                Publisher np = new Publisher(e.getKey(), e.getValue());
                publishers.put(e.getKey(), np);
                np.connect();
            }
        }
        for (String id : new ArrayList<>(publishers.keySet())) {
            if (!wanted.containsKey(id)) {
                Publisher p = publishers.remove(id);
                if (p != null) p.close();
                report(id, "stopped");
            }
        }
        if (publishers.isEmpty() && System.currentTimeMillis() > holdUntil) shutdown();
    }

    private void startLocation() {
        if (listening || !hasLocationPermission(this)) return;
        try {
            for (String provider : new String[] {LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER}) {
                if (locations.getAllProviders().contains(provider)) {
                    locations.requestLocationUpdates(provider, MIN_INTERVAL_MS, 0f, onFix, Looper.getMainLooper());
                }
            }
            listening = true;
        } catch (SecurityException ignored) {
            // Permission was taken away while running: nothing to publish.
        }
    }

    /** Stop button in the notification (byUser) or the 14-hour limit. */
    private void stopAll(boolean byUser) {
        List<String> ids = new ArrayList<>(wanted.keySet());
        wanted.clear();
        holdUntil = 0;
        for (Publisher p : publishers.values()) p.close();
        publishers.clear();
        Listener li = listener;
        if (li != null) li.onStopped(ids, byUser);
        shutdown();
    }

    private void shutdown() {
        main.removeCallbacks(heartbeat);
        if (listening) locations.removeUpdates(onFix);
        listening = false;
        if (wake.isHeld()) wake.release();
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        for (Publisher p : publishers.values()) p.close();
        publishers.clear();
        if (listening) locations.removeUpdates(onFix);
        if (wake != null && wake.isHeld()) wake.release();
        main.removeCallbacksAndMessages(null);
        seedFix = null;
        if (running == this) running = null;
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private Notification notification() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            // Creating it again only renames it (for a language change); importance stays as the person set it.
            NotificationChannel ch = new NotificationChannel(CHANNEL_ID, channelName, NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        int immutable = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0;
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent openApp = open == null ? null : PendingIntent.getActivity(this, 0, open, immutable | PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent stop = PendingIntent.getService(this, 1, new Intent(this, LiveLocationService.class).setAction(ACTION_STOP), immutable);
        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_live)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setContentIntent(openApp)
            .addAction(0, stopLabel, stop)
            .build();
    }

    private void report(String sessionId, String state) {
        Listener li = listener;
        if (li != null) li.onStatus(sessionId, state);
    }

    /** One session's socket: authenticate first, then fixes; reconnect with backoff while wanted. */
    private final class Publisher extends WebSocketListener {
        final String sessionId;
        final Target target;
        private WebSocket ws;
        private volatile boolean open;
        private volatile boolean closed;
        private long lastSent;
        private int retry;

        Publisher(String sessionId, Target target) {
            this.sessionId = sessionId;
            this.target = target;
        }

        void connect() {
            if (closed) return;
            report(sessionId, retry == 0 ? "connecting" : "reconnecting");
            ws = http.newWebSocket(new Request.Builder().url(target.socketUrl).build(), this);
        }

        synchronized void sendIfDue() {
            if (System.currentTimeMillis() - lastSent >= MIN_INTERVAL_MS) send();
        }

        synchronized void send() {
            JSONObject fix = last != null ? last : seedFix;
            if (!open || fix == null || ws == null) return;
            if (ws.send(fix.toString())) lastSent = System.currentTimeMillis();
        }

        void close() {
            closed = true;
            open = false;
            if (ws != null) ws.close(1000, null);
        }

        @Override
        public void onOpen(@NonNull WebSocket socket, @NonNull Response response) {
            if (closed) {
                socket.close(1000, null);
                return;
            }
            JSONObject auth = new JSONObject();
            try {
                auth.put("type", "auth");
                auth.put("token", target.token);
            } catch (JSONException ignored) {
                return;
            }
            socket.send(auth.toString());
            open = true;
            retry = 0;
            report(sessionId, "live");
            send();
        }

        // Messages from the server are what watchers see (our own fixes, "ended"): nothing to do.
        @Override
        public void onMessage(@NonNull WebSocket socket, @NonNull String message) {}

        @Override
        public void onClosed(@NonNull WebSocket socket, int code, @NonNull String reason) {
            dropped(code);
        }

        @Override
        public void onFailure(@NonNull WebSocket socket, @NonNull Throwable t, @Nullable Response response) {
            dropped(0);
        }

        private void dropped(int code) {
            open = false;
            if (closed) return;
            if (code == CODE_SESSION_GONE) {
                // The session ended elsewhere (cancelled, expired): stop sharing it.
                main.post(() -> {
                    wanted.remove(sessionId);
                    report(sessionId, "ended");
                    sync();
                });
                return;
            }
            report(sessionId, "reconnecting");
            long delay = Math.min(30_000L, 1_000L << Math.min(retry++, 5));
            main.postDelayed(this::connect, delay);
        }
    }
}
