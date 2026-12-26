package com.personal.location_tracker

import android.Manifest
import android.annotation.SuppressLint
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.os.BatteryManager
import android.os.Build
import android.os.Bundle
import android.os.CancellationSignal
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class LocationTrackingService : Service() {

    companion object {
        const val ACTION_START = "com.personal.location_tracker.ACTION_START"
        const val ACTION_STOP = "com.personal.location_tracker.ACTION_STOP"
        const val ACTION_TICK = "com.personal.location_tracker.ACTION_TICK"
        const val ACTION_SYNC_ONLY = "com.personal.location_tracker.ACTION_SYNC_ONLY"

        private const val CHANNEL_ID = "location_tracking_channel"
        private const val NOTIFICATION_ID = 4109
        private const val ALARM_REQUEST_CODE = 9001
        private const val FIX_TIMEOUT_MS = 25_000L

        @Volatile
        var isRunning: Boolean = false
            private set

        fun startService(context: Context, action: String = ACTION_START) {
            val intent = Intent(context, LocationTrackingService::class.java).apply {
                this.action = action
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                ContextCompat.startForegroundService(context, intent)
            } else {
                context.startService(intent)
            }
        }

        fun stopService(context: Context) {
            TrackingPrefs.setTrackingEnabled(context, false)
            cancelNextAlarm(context)
            context.stopService(Intent(context, LocationTrackingService::class.java))
        }

        fun hasForegroundLocationPermission(context: Context): Boolean {
            val fine = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.ACCESS_FINE_LOCATION
            ) == PackageManager.PERMISSION_GRANTED
            val coarse = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.ACCESS_COARSE_LOCATION
            ) == PackageManager.PERMISSION_GRANTED
            return fine || coarse
        }

        fun isLocationProviderEnabled(context: Context): Boolean {
            val lm = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
                ?: return false
            val gps = try {
                lm.isProviderEnabled(LocationManager.GPS_PROVIDER)
            } catch (_: Exception) {
                false
            }
            val network = try {
                lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)
            } catch (_: Exception) {
                false
            }
            return gps || network
        }

        private fun cancelNextAlarm(context: Context) {
            val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
            val pi = buildTickPendingIntent(context)
            am.cancel(pi)
        }

        private fun buildTickPendingIntent(context: Context): PendingIntent {
            val intent = Intent(context, LocationTrackingService::class.java).apply {
                action = ACTION_TICK
            }
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
            return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                PendingIntent.getForegroundService(context, ALARM_REQUEST_CODE, intent, flags)
            } else {
                PendingIntent.getService(context, ALARM_REQUEST_CODE, intent, flags)
            }
        }
    }

    private val executor = Executors.newSingleThreadExecutor()
    private val mainHandler = Handler(Looper.getMainLooper())
    private val isCapturing = AtomicBoolean(false)
    private var networkCallback: ConnectivityManager.NetworkCallback? = null
    private val handlerTickRunnable = Runnable {
        if (TrackingPrefs.isTrackingEnabled(this)) {
            scheduleNextTick()
            captureAndSync()
        }
    }

    override fun onCreate() {
        super.onCreate()
        isRunning = true
        ensureNotificationChannel()
        registerConnectivityCallback()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val action = intent?.action ?: ACTION_START

        if (action == ACTION_STOP) {
            TrackingPrefs.setTrackingEnabled(this, false)
            mainHandler.removeCallbacks(handlerTickRunnable)
            cancelNextAlarm(this)
            TrackingPrefs.setLastStatus(this, "Stopped by user")
            stopForegroundCompat()
            stopSelf()
            return START_NOT_STICKY
        }

        if (!hasForegroundLocationPermission(this)) {
            TrackingPrefs.setLastStatus(this, "Location permission missing")
            startForegroundWithText("Location permission needed — tap to open app", openLocationSettings = false)
            stopForegroundCompat()
            stopSelf()
            return START_NOT_STICKY
        }

        startForegroundWithText(buildStatusLine(), openLocationSettings = !isLocationProviderEnabled(this))

        when (action) {
            ACTION_SYNC_ONLY -> {
                executor.execute {
                    val result = LocationSyncClient.flushPending(this)
                    val pending = result.remainingPending
                    updateNotification("Synced ${result.uploadedCount} · Pending offline: $pending", false)
                }
            }
            ACTION_START, ACTION_TICK -> {
                TrackingPrefs.setTrackingEnabled(this, true)
                scheduleNextTick()
                captureAndSync()
            }
        }

        return START_STICKY
    }

    override fun onDestroy() {
        isRunning = false
        mainHandler.removeCallbacks(handlerTickRunnable)
        unregisterConnectivityCallback()
        if (!TrackingPrefs.isTrackingEnabled(this)) {
            cancelNextAlarm(this)
        }
        executor.shutdownNow()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun scheduleNextTick() {
        val intervalMs = TrackingPrefs.getIntervalMinutes(this) * 60_000L

        // In-process handler tick keeps short test intervals (e.g. 1 min) accurate while the foreground service is alive
        mainHandler.removeCallbacks(handlerTickRunnable)
        mainHandler.postDelayed(handlerTickRunnable, intervalMs)

        // AlarmManager acts as a Doze-safe backup wakeup
        val triggerAt = SystemClock.elapsedRealtime() + intervalMs
        val am = getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
        val pi = buildTickPendingIntent(this)
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi)
            } else {
                am.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi)
            }
        } catch (_: Exception) {
            // Fall back to repeating alarm if restricted
            am.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi)
        }
    }

    private fun captureAndSync() {
        if (!isCapturing.compareAndSet(false, true)) return

        if (!hasForegroundLocationPermission(this)) {
            isCapturing.set(false)
            TrackingPrefs.setLastStatus(this, "Location permission missing")
            updateNotification("Location permission needed", false)
            return
        }

        if (!isLocationProviderEnabled(this)) {
            isCapturing.set(false)
            TrackingPrefs.setLastStatus(this, "GPS/Location is OFF — turn on in Settings")
            updateNotification("Location is OFF — tap to enable in Settings", true)
            // Still try draining any older queued offline rows if network is available
            executor.execute {
                LocationSyncClient.flushPending(this)
            }
            return
        }

        val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager
        val wakeLock = pm?.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "LocationTracker::CaptureLock")
        wakeLock?.acquire(FIX_TIMEOUT_MS + 15_000L)

        requestBestLocation { location ->
            executor.execute {
                try {
                    if (location != null) {
                        val db = LocationDbHelper.getInstance(this)
                        val clientId = UUID.randomUUID().toString()
                        val recordedAtMs = if (location.time > 0L) location.time else System.currentTimeMillis()
                        val batteryPct = getBatteryPercentage()

                        db.insertLocation(
                            clientId = clientId,
                            deviceId = TrackingPrefs.getDeviceId(this),
                            deviceLabel = TrackingPrefs.getDeviceLabel(this),
                            latitude = location.latitude,
                            longitude = location.longitude,
                            accuracy = if (location.hasAccuracy()) location.accuracy.toDouble() else null,
                            altitude = if (location.hasAltitude()) location.altitude else null,
                            speed = if (location.hasSpeed()) location.speed.toDouble() else null,
                            provider = location.provider,
                            batteryPct = batteryPct,
                            source = "LIVE",
                            recordedAtMs = recordedAtMs
                        )

                        val timeStr = formatTime(recordedAtMs)
                        TrackingPrefs.setLastCapture(this, recordedAtMs, "Captured at $timeStr (${location.provider ?: "loc"})")

                        val syncResult = LocationSyncClient.flushPending(this, liveClientId = clientId)
                        val statusText = if (syncResult.remainingPending == 0) {
                            "Last fix $timeStr · All synced"
                        } else {
                            "Last fix $timeStr · ${syncResult.remainingPending} queued offline"
                        }
                        TrackingPrefs.setLastStatus(this, statusText)
                        updateNotification(statusText, false)
                    } else {
                        TrackingPrefs.setLastStatus(this, "Could not obtain GPS fix (will retry next cycle)")
                        LocationSyncClient.flushPending(this)
                        updateNotification(buildStatusLine(), false)
                    }
                } finally {
                    if (wakeLock?.isHeld == true) wakeLock.release()
                    isCapturing.set(false)
                }
            }
        }
    }

    @SuppressLint("MissingPermission")
    private fun requestBestLocation(callback: (Location?) -> Unit) {
        val lm = getSystemService(Context.LOCATION_SERVICE) as? LocationManager
        if (lm == null) {
            callback(null)
            return
        }

        val gpsEnabled = try {
            lm.isProviderEnabled(LocationManager.GPS_PROVIDER)
        } catch (_: Exception) {
            false
        }
        val netEnabled = try {
            lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)
        } catch (_: Exception) {
            false
        }

        val provider = when {
            gpsEnabled -> LocationManager.GPS_PROVIDER
            netEnabled -> LocationManager.NETWORK_PROVIDER
            else -> {
                callback(null)
                return
            }
        }

        val completed = AtomicBoolean(false)
        val finish: (Location?) -> Unit = { loc ->
            if (completed.compareAndSet(false, true)) {
                callback(loc ?: getRecentLastKnown(lm))
            }
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val cancelSignal = CancellationSignal()
            val timeoutRunnable = Runnable {
                cancelSignal.cancel()
                finish(null)
            }
            mainHandler.postDelayed(timeoutRunnable, FIX_TIMEOUT_MS)

            try {
                lm.getCurrentLocation(
                    provider,
                    cancelSignal,
                    mainExecutor
                ) { location ->
                    mainHandler.removeCallbacks(timeoutRunnable)
                    if (location != null) {
                        finish(location)
                    } else if (provider == LocationManager.GPS_PROVIDER && netEnabled) {
                        // One quick fallback to network provider inside the same timeout
                        try {
                            lm.getCurrentLocation(
                                LocationManager.NETWORK_PROVIDER,
                                null,
                                mainExecutor
                            ) { netLoc -> finish(netLoc) }
                        } catch (_: Exception) {
                            finish(null)
                        }
                    } else {
                        finish(null)
                    }
                }
            } catch (_: Exception) {
                mainHandler.removeCallbacks(timeoutRunnable)
                finish(null)
            }
        } else {
            val listener = object : LocationListener {
                override fun onLocationChanged(location: Location) {
                    try {
                        lm.removeUpdates(this)
                    } catch (_: Exception) {
                    }
                    finish(location)
                }

                @Deprecated("Deprecated in Java")
                override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
                override fun onProviderEnabled(provider: String) {}
                override fun onProviderDisabled(provider: String) {}
            }

            val timeoutRunnable = Runnable {
                try {
                    lm.removeUpdates(listener)
                } catch (_: Exception) {
                }
                finish(null)
            }
            mainHandler.postDelayed(timeoutRunnable, FIX_TIMEOUT_MS)

            try {
                @Suppress("DEPRECATION")
                lm.requestSingleUpdate(provider, listener, Looper.getMainLooper())
            } catch (_: Exception) {
                mainHandler.removeCallbacks(timeoutRunnable)
                finish(null)
            }
        }
    }

    @SuppressLint("MissingPermission")
    private fun getRecentLastKnown(lm: LocationManager): Location? {
        val candidates = listOf(
            LocationManager.GPS_PROVIDER,
            LocationManager.NETWORK_PROVIDER,
            LocationManager.PASSIVE_PROVIDER
        )
        var best: Location? = null
        val maxAgeMs = 10 * 60_000L
        val now = System.currentTimeMillis()
        for (p in candidates) {
            val loc = try {
                lm.getLastKnownLocation(p)
            } catch (_: Exception) {
                null
            } ?: continue
            if (now - loc.time > maxAgeMs) continue
            if (best == null || loc.time > best.time) {
                best = loc
            }
        }
        return best
    }

    private fun getBatteryPercentage(): Int? {
        return try {
            val bm = getSystemService(Context.BATTERY_SERVICE) as? BatteryManager ?: return null
            val pct = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
            if (pct in 0..100) pct else null
        } catch (_: Exception) {
            null
        }
    }

    private fun registerConnectivityCallback() {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return
        val request = NetworkRequest.Builder()
            .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
            .build()
        val cb = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                executor.execute {
                    val db = LocationDbHelper.getInstance(this@LocationTrackingService)
                    if (db.getPendingCount() > 0) {
                        val res = LocationSyncClient.flushPending(this@LocationTrackingService)
                        if (res.uploadedCount > 0) {
                            updateNotification(
                                "Back online · Synced ${res.uploadedCount} · Pending: ${res.remainingPending}",
                                false
                            )
                        }
                    }
                }
            }
        }
        try {
            cm.registerNetworkCallback(request, cb)
            networkCallback = cb
        } catch (_: Exception) {
        }
    }

    private fun unregisterConnectivityCallback() {
        val cb = networkCallback ?: return
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return
        try {
            cm.unregisterNetworkCallback(cb)
        } catch (_: Exception) {
        }
        networkCallback = null
    }

    private fun ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Background Location Tracking",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Shows when periodic location tracking is active."
                setShowBadge(false)
            }
            val nm = getSystemService(NotificationManager::class.java)
            nm?.createNotificationChannel(channel)
        }
    }

    private fun buildNotification(text: String, openLocationSettings: Boolean): Notification {
        val targetIntent = if (openLocationSettings) {
            Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)
        } else {
            Intent(this, MainActivity::class.java)
        }.apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }

        val flags = PendingIntent.FLAG_UPDATE_CURRENT or
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
        val pendingIntent = PendingIntent.getActivity(this, 0, targetIntent, flags)

        val stopIntent = Intent(this, LocationTrackingService::class.java).apply {
            action = ACTION_STOP
        }
        val stopPending = PendingIntent.getService(this, 1, stopIntent, flags)

        val intervalMin = TrackingPrefs.getIntervalMinutes(this)
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Location Tracker Active (every ${intervalMin}m)")
            .setContentText(text)
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(pendingIntent)
            .addAction(android.R.drawable.ic_media_pause, "Stop", stopPending)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }

    private fun startForegroundWithText(text: String, openLocationSettings: Boolean) {
        val notification = buildNotification(text, openLocationSettings)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    private fun updateNotification(text: String, openLocationSettings: Boolean) {
        val nm = getSystemService(NotificationManager::class.java) ?: return
        nm.notify(NOTIFICATION_ID, buildNotification(text, openLocationSettings))
    }

    private fun stopForegroundCompat() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE)
        } else {
            @Suppress("DEPRECATION")
            stopForeground(true)
        }
    }

    private fun buildStatusLine(): String {
        val pending = LocationDbHelper.getInstance(this).getPendingCount()
        val total = LocationDbHelper.getInstance(this).getTotalCount()
        return if (pending > 0) {
            "Saved: $total · Queued offline: $pending"
        } else {
            "Saved: $total · All synced"
        }
    }

    private fun formatTime(epochMs: Long): String =
        SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date(epochMs))
}
