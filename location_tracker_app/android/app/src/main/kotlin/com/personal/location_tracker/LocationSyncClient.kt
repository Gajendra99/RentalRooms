package com.personal.location_tracker

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL

data class SyncResult(
    val uploadedCount: Int,
    val remainingPending: Int,
    val error: String? = null
)

object LocationSyncClient {
    private const val MAX_BATCH = 100
    private const val CONNECT_TIMEOUT_MS = 15_000
    private const val READ_TIMEOUT_MS = 20_000

    fun isNetworkAvailable(context: Context): Boolean {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            ?: return false
        val network = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(network) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    /**
     * Drains queued unsynced rows from SQLite in batches of up to 100 points.
     * Safe to call from background threads; idempotent via clientId on the server.
     */
    fun flushPending(context: Context, liveClientId: String? = null): SyncResult {
        val db = LocationDbHelper.getInstance(context)
        val serverUrl = TrackingPrefs.getServerUrl(context)
            .trim()
            .trimEnd('/')
            .ifEmpty { BuildConfig.DEFAULT_SERVER_URL }
        val encryptionKey = TrackingPrefs.getEncryptionKey().trim()

        if (encryptionKey.length != 64) {
            val msg = "Encryption key not configured in app build (stored locally)."
            TrackingPrefs.setLastError(context, msg)
            return SyncResult(0, db.getPendingCount(), msg)
        }

        if (serverUrl.isEmpty()) {
            val msg = "Server URL not configured (stored locally)."
            TrackingPrefs.setLastError(context, msg)
            return SyncResult(0, db.getPendingCount(), msg)
        }

        if (!isNetworkAvailable(context)) {
            val msg = "No internet connection (queued locally)."
            TrackingPrefs.setLastError(context, msg)
            return SyncResult(0, db.getPendingCount(), msg)
        }

        val endpoint = "$serverUrl/api/v1/locations"
        var totalUploaded = 0

        while (true) {
            val batch = db.getPendingLocations(MAX_BATCH)
            if (batch.isEmpty()) break

            val clientIds = batch.map { it.clientId }
            try {
                val pointsArray = JSONArray()
                for (row in batch) {
                    val src = if (liveClientId != null && row.clientId == liveClientId) {
                        "LIVE"
                    } else {
                        "OFFLINE_SYNC"
                    }
                    pointsArray.put(row.toJsonObject(overrideSource = src))
                }

                val body = JSONObject().apply {
                    put("deviceId", TrackingPrefs.getDeviceId(context))
                    put("deviceLabel", TrackingPrefs.getDeviceLabel(context))
                    put("points", pointsArray)
                }

                val encryptedEnvelope = PayloadCrypto.encryptJson(body.toString(), encryptionKey)

                val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = CONNECT_TIMEOUT_MS
                    readTimeout = READ_TIMEOUT_MS
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                    setRequestProperty("Accept", "application/json")
                }

                conn.outputStream.use { os ->
                    os.write(encryptedEnvelope.toString().toByteArray(Charsets.UTF_8))
                }

                val code = conn.responseCode
                val stream = if (code in 200..299) conn.inputStream else conn.errorStream
                val rawResponseText = stream?.use { s ->
                    BufferedReader(InputStreamReader(s, Charsets.UTF_8)).readText()
                } ?: ""
                conn.disconnect()

                val responseText = try {
                    PayloadCrypto.decryptIfEnvelope(rawResponseText, encryptionKey)
                } catch (_: Exception) {
                    rawResponseText
                }

                if (code !in 200..299) {
                    val err = "HTTP $code: ${responseText.take(180)}"
                    db.updateError(clientIds, err)
                    TrackingPrefs.setLastError(context, err)
                    return SyncResult(totalUploaded, db.getPendingCount(), err)
                }

                val accepted = parseAcceptedIds(responseText, clientIds)
                val now = System.currentTimeMillis()
                db.markSynced(accepted, now)
                TrackingPrefs.setLastSync(context, now)
                totalUploaded += accepted.size

                if (batch.size < MAX_BATCH) break
            } catch (e: Exception) {
                val err = e.message ?: "Network error while syncing"
                db.updateError(clientIds, err)
                TrackingPrefs.setLastError(context, err)
                return SyncResult(totalUploaded, db.getPendingCount(), err)
            }
        }

        return SyncResult(totalUploaded, db.getPendingCount(), null)
    }

    private fun parseAcceptedIds(responseText: String, fallback: List<String>): List<String> {
        return try {
            val json = JSONObject(responseText)
            val data = json.optJSONObject("data") ?: return fallback
            val arr = data.optJSONArray("acceptedClientIds") ?: return fallback
            val ids = mutableListOf<String>()
            for (i in 0 until arr.length()) {
                val id = arr.optString(i)
                if (id.isNotEmpty()) ids.add(id)
            }
            if (ids.isEmpty()) fallback else ids
        } catch (_: Exception) {
            fallback
        }
    }
}
