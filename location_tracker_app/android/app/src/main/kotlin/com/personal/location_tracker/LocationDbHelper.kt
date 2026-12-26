package com.personal.location_tracker

import android.content.ContentValues
import android.content.Context
import android.database.Cursor
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

data class LocationRecord(
    val id: Long,
    val clientId: String,
    val deviceId: String,
    val deviceLabel: String,
    val latitude: Double,
    val longitude: Double,
    val accuracy: Double?,
    val altitude: Double?,
    val speed: Double?,
    val provider: String?,
    val batteryPct: Int?,
    val source: String,
    val recordedAtMs: Long,
    val synced: Boolean,
    val syncedAtMs: Long?,
    val lastError: String?
) {
    fun toIsoUtc(epochMs: Long): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
        sdf.timeZone = TimeZone.getTimeZone("UTC")
        return sdf.format(Date(epochMs))
    }

    fun toJsonObject(overrideSource: String? = null): JSONObject = JSONObject().apply {
        put("clientId", clientId)
        put("deviceId", deviceId)
        put("deviceLabel", deviceLabel)
        put("latitude", latitude)
        put("longitude", longitude)
        if (accuracy != null) put("accuracy", accuracy)
        if (altitude != null) put("altitude", altitude)
        if (speed != null) put("speed", speed)
        if (!provider.isNullOrEmpty()) put("provider", provider)
        if (batteryPct != null) put("batteryPct", batteryPct)
        put("source", overrideSource ?: source)
        put("recordedAt", toIsoUtc(recordedAtMs))
        put("synced", synced)
        if (syncedAtMs != null && syncedAtMs > 0L) put("syncedAt", toIsoUtc(syncedAtMs))
        if (!lastError.isNullOrEmpty()) put("lastError", lastError)
    }

    fun toMap(): Map<String, Any?> = mapOf(
        "id" to id,
        "clientId" to clientId,
        "deviceId" to deviceId,
        "deviceLabel" to deviceLabel,
        "latitude" to latitude,
        "longitude" to longitude,
        "accuracy" to accuracy,
        "altitude" to altitude,
        "speed" to speed,
        "provider" to provider,
        "batteryPct" to batteryPct,
        "source" to source,
        "recordedAtMs" to recordedAtMs,
        "recordedAt" to toIsoUtc(recordedAtMs),
        "synced" to synced,
        "syncedAtMs" to syncedAtMs,
        "lastError" to lastError
    )
}

class LocationDbHelper(context: Context) :
    SQLiteOpenHelper(context.applicationContext, DB_NAME, null, DB_VERSION) {

    companion object {
        private const val DB_NAME = "location_tracker.db"
        private const val DB_VERSION = 1
        private const val TABLE = "location_logs"

        @Volatile
        private var instance: LocationDbHelper? = null

        fun getInstance(context: Context): LocationDbHelper =
            instance ?: synchronized(this) {
                instance ?: LocationDbHelper(context).also { instance = it }
            }
    }

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE $TABLE (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                client_id TEXT UNIQUE NOT NULL,
                device_id TEXT NOT NULL,
                device_label TEXT NOT NULL,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                accuracy REAL,
                altitude REAL,
                speed REAL,
                provider TEXT,
                battery_pct INTEGER,
                source TEXT NOT NULL DEFAULT 'LIVE',
                recorded_at INTEGER NOT NULL,
                synced INTEGER NOT NULL DEFAULT 0,
                synced_at INTEGER,
                last_error TEXT
            )
            """.trimIndent()
        )
        db.execSQL("CREATE INDEX idx_location_logs_synced ON $TABLE(synced, recorded_at)")
        db.execSQL("CREATE INDEX idx_location_logs_recorded ON $TABLE(recorded_at DESC)")
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        // Keep data safe across future schema migrations
    }

    fun insertLocation(
        clientId: String,
        deviceId: String,
        deviceLabel: String,
        latitude: Double,
        longitude: Double,
        accuracy: Double?,
        altitude: Double?,
        speed: Double?,
        provider: String?,
        batteryPct: Int?,
        source: String,
        recordedAtMs: Long
    ): Long {
        val values = ContentValues().apply {
            put("client_id", clientId)
            put("device_id", deviceId)
            put("device_label", deviceLabel)
            put("latitude", latitude)
            put("longitude", longitude)
            if (accuracy != null) put("accuracy", accuracy) else putNull("accuracy")
            if (altitude != null) put("altitude", altitude) else putNull("altitude")
            if (speed != null) put("speed", speed) else putNull("speed")
            if (provider != null) put("provider", provider) else putNull("provider")
            if (batteryPct != null) put("battery_pct", batteryPct) else putNull("battery_pct")
            put("source", source)
            put("recorded_at", recordedAtMs)
            put("synced", 0)
        }
        return writableDatabase.insertWithOnConflict(
            TABLE,
            null,
            values,
            SQLiteDatabase.CONFLICT_IGNORE
        )
    }

    fun getPendingLocations(limit: Int = 100): List<LocationRecord> {
        val list = mutableListOf<LocationRecord>()
        readableDatabase.rawQuery(
            "SELECT * FROM $TABLE WHERE synced = 0 ORDER BY recorded_at ASC LIMIT ?",
            arrayOf(limit.toString())
        ).use { c ->
            while (c.moveToNext()) list.add(cursorToRecord(c))
        }
        return list
    }

    fun getRecentLocations(limit: Int = 50): List<LocationRecord> {
        val list = mutableListOf<LocationRecord>()
        readableDatabase.rawQuery(
            "SELECT * FROM $TABLE ORDER BY recorded_at DESC LIMIT ?",
            arrayOf(limit.toString())
        ).use { c ->
            while (c.moveToNext()) list.add(cursorToRecord(c))
        }
        return list
    }

    fun getAllLocations(pendingOnly: Boolean = false): List<LocationRecord> {
        val list = mutableListOf<LocationRecord>()
        val sql = if (pendingOnly) {
            "SELECT * FROM $TABLE WHERE synced = 0 ORDER BY recorded_at ASC"
        } else {
            "SELECT * FROM $TABLE ORDER BY recorded_at ASC"
        }
        readableDatabase.rawQuery(sql, null).use { c ->
            while (c.moveToNext()) list.add(cursorToRecord(c))
        }
        return list
    }

    fun markSynced(clientIds: List<String>, syncedAtMs: Long) {
        if (clientIds.isEmpty()) return
        val db = writableDatabase
        db.beginTransaction()
        try {
            val values = ContentValues().apply {
                put("synced", 1)
                put("synced_at", syncedAtMs)
                put("last_error", "")
            }
            for (cid in clientIds) {
                db.update(TABLE, values, "client_id = ?", arrayOf(cid))
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    fun updateError(clientIds: List<String>, error: String) {
        if (clientIds.isEmpty()) return
        val db = writableDatabase
        db.beginTransaction()
        try {
            val values = ContentValues().apply {
                put("last_error", error.take(240))
            }
            for (cid in clientIds) {
                db.update(TABLE, values, "client_id = ?", arrayOf(cid))
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    fun getTotalCount(): Int {
        readableDatabase.rawQuery("SELECT COUNT(*) FROM $TABLE", null).use { c ->
            return if (c.moveToFirst()) c.getInt(0) else 0
        }
    }

    fun getPendingCount(): Int {
        readableDatabase.rawQuery("SELECT COUNT(*) FROM $TABLE WHERE synced = 0", null).use { c ->
            return if (c.moveToFirst()) c.getInt(0) else 0
        }
    }

    fun exportToJson(outFile: File, pendingOnly: Boolean = false): Int {
        val rows = getAllLocations(pendingOnly)
        val arr = JSONArray()
        for (row in rows) {
            arr.put(row.toJsonObject())
        }
        val root = JSONObject().apply {
            put("exportedAt", formatIsoNow())
            put("pendingOnly", pendingOnly)
            put("count", rows.size)
            put("points", arr)
        }
        outFile.parentFile?.mkdirs()
        outFile.writeText(root.toString(2), Charsets.UTF_8)
        return rows.size
    }

    fun exportToCsv(outFile: File, pendingOnly: Boolean = false): Int {
        val rows = getAllLocations(pendingOnly)
        val sb = StringBuilder()
        sb.appendLine(
            "clientId,deviceId,deviceLabel,latitude,longitude,accuracy,altitude,speed,provider,batteryPct,source,recordedAt,synced"
        )
        for (r in rows) {
            sb.append(csvEscape(r.clientId)).append(',')
                .append(csvEscape(r.deviceId)).append(',')
                .append(csvEscape(r.deviceLabel)).append(',')
                .append(r.latitude).append(',')
                .append(r.longitude).append(',')
                .append(r.accuracy?.toString() ?: "").append(',')
                .append(r.altitude?.toString() ?: "").append(',')
                .append(r.speed?.toString() ?: "").append(',')
                .append(csvEscape(r.provider ?: "")).append(',')
                .append(r.batteryPct?.toString() ?: "").append(',')
                .append(csvEscape(r.source)).append(',')
                .append(csvEscape(r.toIsoUtc(r.recordedAtMs))).append(',')
                .append(if (r.synced) "true" else "false")
                .append('\n')
        }
        outFile.parentFile?.mkdirs()
        outFile.writeText(sb.toString(), Charsets.UTF_8)
        return rows.size
    }

    private fun csvEscape(value: String): String {
        val needsQuotes = value.contains(',') || value.contains('"') || value.contains('\n')
        if (!needsQuotes) return value
        return "\"${value.replace("\"", "\"\"")}\""
    }

    private fun formatIsoNow(): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
        sdf.timeZone = TimeZone.getTimeZone("UTC")
        return sdf.format(Date())
    }

    private fun cursorToRecord(c: Cursor): LocationRecord {
        fun optDouble(col: String): Double? {
            val idx = c.getColumnIndexOrThrow(col)
            return if (c.isNull(idx)) null else c.getDouble(idx)
        }
        fun optInt(col: String): Int? {
            val idx = c.getColumnIndexOrThrow(col)
            return if (c.isNull(idx)) null else c.getInt(idx)
        }
        fun optLong(col: String): Long? {
            val idx = c.getColumnIndexOrThrow(col)
            return if (c.isNull(idx)) null else c.getLong(idx)
        }
        fun optString(col: String): String? {
            val idx = c.getColumnIndexOrThrow(col)
            return if (c.isNull(idx)) null else c.getString(idx)
        }

        return LocationRecord(
            id = c.getLong(c.getColumnIndexOrThrow("id")),
            clientId = c.getString(c.getColumnIndexOrThrow("client_id")),
            deviceId = c.getString(c.getColumnIndexOrThrow("device_id")),
            deviceLabel = c.getString(c.getColumnIndexOrThrow("device_label")),
            latitude = c.getDouble(c.getColumnIndexOrThrow("latitude")),
            longitude = c.getDouble(c.getColumnIndexOrThrow("longitude")),
            accuracy = optDouble("accuracy"),
            altitude = optDouble("altitude"),
            speed = optDouble("speed"),
            provider = optString("provider"),
            batteryPct = optInt("battery_pct"),
            source = c.getString(c.getColumnIndexOrThrow("source")),
            recordedAtMs = c.getLong(c.getColumnIndexOrThrow("recorded_at")),
            synced = c.getInt(c.getColumnIndexOrThrow("synced")) == 1,
            syncedAtMs = optLong("synced_at"),
            lastError = optString("last_error")
        )
    }
}
