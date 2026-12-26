package com.personal.location_tracker

import android.content.Context
import android.os.Build
import java.util.UUID

object TrackingPrefs {
    private const val PREFS_NAME = "location_tracker_prefs"

    val DEFAULT_SERVER_URL: String = BuildConfig.DEFAULT_SERVER_URL
    val DEFAULT_ENCRYPTION_KEY: String = BuildConfig.DEFAULT_ENCRYPTION_KEY
    val DEFAULT_INTERVAL_MINUTES: Int = BuildConfig.DEFAULT_INTERVAL_MINUTES

    private const val KEY_SERVER_URL = "server_url"
    private const val KEY_DEVICE_ID = "device_id"
    private const val KEY_DEVICE_LABEL = "device_label"
    private const val KEY_INTERVAL_MINUTES = "interval_minutes"
    private const val KEY_TRACKING_ENABLED = "tracking_enabled"
    private const val KEY_LAST_CAPTURE_AT = "last_capture_at"
    private const val KEY_LAST_SYNC_AT = "last_sync_at"
    private const val KEY_LAST_STATUS = "last_status"
    private const val KEY_LAST_ERROR = "last_error"

    private fun prefs(context: Context) =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun getServerUrl(context: Context): String {
        val saved = prefs(context).getString(KEY_SERVER_URL, "")?.trim()?.trimEnd('/') ?: ""
        return if (saved.isNotEmpty()) saved else DEFAULT_SERVER_URL
    }

    fun getDeviceId(context: Context): String {
        val p = prefs(context)
        val existing = p.getString(KEY_DEVICE_ID, null)?.trim()
        if (!existing.isNullOrEmpty()) return existing
        val generated = "android-${UUID.randomUUID().toString().take(8)}"
        p.edit().putString(KEY_DEVICE_ID, generated).apply()
        return generated
    }

    fun getDeviceLabel(context: Context): String {
        val p = prefs(context)
        val existing = p.getString(KEY_DEVICE_LABEL, null)?.trim()
        if (!existing.isNullOrEmpty()) return existing
        val model = "${Build.MANUFACTURER} ${Build.MODEL}".trim()
        return if (model.isNotEmpty()) model else getDeviceId(context)
    }

    fun getEncryptionKey(): String = DEFAULT_ENCRYPTION_KEY

    fun getIntervalMinutes(context: Context): Int =
        prefs(context).getInt(KEY_INTERVAL_MINUTES, DEFAULT_INTERVAL_MINUTES).coerceIn(1, 1440)

    fun isTrackingEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_TRACKING_ENABLED, false)

    fun setTrackingEnabled(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_TRACKING_ENABLED, enabled).apply()
    }

    fun saveConfig(
        context: Context,
        serverUrl: String,
        deviceId: String,
        deviceLabel: String,
        intervalMinutes: Int
    ) {
        val cleanId = deviceId.trim().ifEmpty { getDeviceId(context) }
        val cleanUrl = serverUrl.trim().trimEnd('/')
        prefs(context).edit()
            .putString(KEY_SERVER_URL, cleanUrl)
            .putString(KEY_DEVICE_ID, cleanId)
            .putString(KEY_DEVICE_LABEL, deviceLabel.trim())
            .putInt(KEY_INTERVAL_MINUTES, intervalMinutes.coerceIn(1, 1440))
            .apply()
    }

    fun setLastCapture(context: Context, epochMs: Long, status: String) {
        prefs(context).edit()
            .putLong(KEY_LAST_CAPTURE_AT, epochMs)
            .putString(KEY_LAST_STATUS, status)
            .apply()
    }

    fun setLastSync(context: Context, epochMs: Long) {
        prefs(context).edit()
            .putLong(KEY_LAST_SYNC_AT, epochMs)
            .putString(KEY_LAST_ERROR, "")
            .apply()
    }

    fun setLastStatus(context: Context, status: String) {
        prefs(context).edit().putString(KEY_LAST_STATUS, status).apply()
    }

    fun setLastError(context: Context, error: String) {
        prefs(context).edit().putString(KEY_LAST_ERROR, error).apply()
    }

    fun getConfigMap(context: Context): Map<String, Any> {
        val url = getServerUrl(context)
        val rawError = prefs(context).getString(KEY_LAST_ERROR, "") ?: ""
        val cleanError = if (url.isNotEmpty() && rawError.startsWith("Server URL not configured")) {
            prefs(context).edit().putString(KEY_LAST_ERROR, "").apply()
            ""
        } else {
            rawError
        }
        return mapOf(
            "serverUrl" to url,
            "deviceId" to getDeviceId(context),
            "deviceLabel" to getDeviceLabel(context),
            "intervalMinutes" to getIntervalMinutes(context),
            "trackingEnabled" to isTrackingEnabled(context),
            "lastCaptureAt" to prefs(context).getLong(KEY_LAST_CAPTURE_AT, 0L),
            "lastSyncAt" to prefs(context).getLong(KEY_LAST_SYNC_AT, 0L),
            "lastStatus" to (prefs(context).getString(KEY_LAST_STATUS, "Idle") ?: "Idle"),
            "lastError" to cleanError
        )
    }
}
