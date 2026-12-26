package com.personal.location_tracker

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MainActivity : FlutterActivity() {
    companion object {
        private const val CHANNEL = "com.personal.location_tracker/native"
        private const val REQ_FOREGROUND_LOCATION = 3001
        private const val REQ_BACKGROUND_LOCATION = 3002
        private const val REQ_NOTIFICATIONS = 3003
    }

    private var pendingPermissionResult: MethodChannel.Result? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, CHANNEL)
            .setMethodCallHandler { call, result ->
                handleCall(call, result)
            }
    }

    private fun handleCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "getConfig" -> result.success(TrackingPrefs.getConfigMap(this))

            "saveConfig" -> {
                val serverUrl = call.argument<String>("serverUrl") ?: ""
                val deviceId = call.argument<String>("deviceId") ?: ""
                val deviceLabel = call.argument<String>("deviceLabel") ?: ""
                val apiToken = call.argument<String>("apiToken") ?: ""
                val intervalMinutes = call.argument<Int>("intervalMinutes") ?: 10
                TrackingPrefs.saveConfig(this, serverUrl, deviceId, deviceLabel, apiToken, intervalMinutes)
                result.success(TrackingPrefs.getConfigMap(this))
            }

            "getStatus" -> {
                val db = LocationDbHelper.getInstance(this)
                val map = TrackingPrefs.getConfigMap(this).toMutableMap()
                map["serviceRunning"] = LocationTrackingService.isRunning
                map["hasForegroundPermission"] = LocationTrackingService.hasForegroundLocationPermission(this)
                map["hasBackgroundPermission"] = hasBackgroundPermission()
                map["hasNotificationPermission"] = hasNotificationPermission()
                map["locationProviderEnabled"] = LocationTrackingService.isLocationProviderEnabled(this)
                map["batteryOptimizationIgnored"] = isBatteryOptimizationIgnored()
                map["networkAvailable"] = LocationSyncClient.isNetworkAvailable(this)
                map["totalCount"] = db.getTotalCount()
                map["pendingCount"] = db.getPendingCount()
                result.success(map)
            }

            "requestForegroundPermissions" -> {
                if (LocationTrackingService.hasForegroundLocationPermission(this)) {
                    result.success(true)
                    return
                }
                pendingPermissionResult = result
                ActivityCompat.requestPermissions(
                    this,
                    arrayOf(
                        Manifest.permission.ACCESS_FINE_LOCATION,
                        Manifest.permission.ACCESS_COARSE_LOCATION
                    ),
                    REQ_FOREGROUND_LOCATION
                )
            }

            "requestBackgroundPermission" -> {
                if (hasBackgroundPermission()) {
                    result.success(true)
                    return
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    if (!LocationTrackingService.hasForegroundLocationPermission(this)) {
                        result.error("PERMISSION_ORDER", "Grant foreground location permission first.", null)
                        return
                    }
                    pendingPermissionResult = result
                    ActivityCompat.requestPermissions(
                        this,
                        arrayOf(Manifest.permission.ACCESS_BACKGROUND_LOCATION),
                        REQ_BACKGROUND_LOCATION
                    )
                } else {
                    result.success(true)
                }
            }

            "requestNotificationPermission" -> {
                if (hasNotificationPermission()) {
                    result.success(true)
                    return
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    pendingPermissionResult = result
                    ActivityCompat.requestPermissions(
                        this,
                        arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                        REQ_NOTIFICATIONS
                    )
                } else {
                    result.success(true)
                }
            }

            "openLocationSettings" -> {
                startActivity(Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS))
                result.success(true)
            }

            "openAppSettings" -> {
                val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                    data = Uri.fromParts("package", packageName, null)
                }
                startActivity(intent)
                result.success(true)
            }

            "requestIgnoreBatteryOptimizations" -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !isBatteryOptimizationIgnored()) {
                    val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
                        data = Uri.parse("package:$packageName")
                    }
                    try {
                        startActivity(intent)
                    } catch (_: Exception) {
                        startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
                    }
                }
                result.success(isBatteryOptimizationIgnored())
            }

            "startTracking" -> {
                if (!LocationTrackingService.hasForegroundLocationPermission(this)) {
                    result.error("NO_PERMISSION", "Grant location permission before starting tracking.", null)
                    return
                }
                LocationTrackingService.startService(this, LocationTrackingService.ACTION_START)
                result.success(true)
            }

            "stopTracking" -> {
                LocationTrackingService.stopService(this)
                result.success(true)
            }

            "captureNow" -> {
                if (!LocationTrackingService.hasForegroundLocationPermission(this)) {
                    result.error("NO_PERMISSION", "Grant location permission first.", null)
                    return
                }
                LocationTrackingService.startService(this, LocationTrackingService.ACTION_TICK)
                result.success(true)
            }

            "syncNow" -> {
                Thread {
                    val sync = LocationSyncClient.flushPending(this)
                    runOnUiThread {
                        result.success(
                            mapOf(
                                "uploadedCount" to sync.uploadedCount,
                                "remainingPending" to sync.remainingPending,
                                "error" to sync.error
                            )
                        )
                    }
                }.start()
            }

            "getRecentLogs" -> {
                val limit = call.argument<Int>("limit") ?: 50
                val logs = LocationDbHelper.getInstance(this)
                    .getRecentLocations(limit.coerceIn(1, 500))
                    .map { it.toMap() }
                result.success(logs)
            }

            "exportAndShare" -> {
                val format = (call.argument<String>("format") ?: "json").lowercase(Locale.US)
                val pendingOnly = call.argument<Boolean>("pendingOnly") ?: false
                try {
                    val db = LocationDbHelper.getInstance(this)
                    val stamp = SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(Date())
                    val ext = if (format == "csv") "csv" else "json"
                    val prefix = if (pendingOnly) "locations_pending_" else "locations_all_"
                    val exportDir = File(filesDir, "exports")
                    val outFile = File(exportDir, "$prefix$stamp.$ext")
                    val count = if (ext == "csv") {
                        db.exportToCsv(outFile, pendingOnly)
                    } else {
                        db.exportToJson(outFile, pendingOnly)
                    }

                    val uri = FileProvider.getUriForFile(
                        this,
                        "$packageName.fileprovider",
                        outFile
                    )
                    val mime = if (ext == "csv") "text/csv" else "application/json"
                    val shareIntent = Intent(Intent.ACTION_SEND).apply {
                        type = mime
                        putExtra(Intent.EXTRA_STREAM, uri)
                        putExtra(Intent.EXTRA_SUBJECT, "Location Recovery Export ($count points)")
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    startActivity(Intent.createChooser(shareIntent, "Export Location Recovery File"))

                    result.success(
                        mapOf(
                            "fileName" to outFile.name,
                            "filePath" to outFile.absolutePath,
                            "count" to count
                        )
                    )
                } catch (e: Exception) {
                    result.error("EXPORT_FAILED", e.message ?: "Failed to export file", null)
                }
            }

            else -> result.notImplemented()
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        val pending = pendingPermissionResult ?: return
        pendingPermissionResult = null

        val granted = when (requestCode) {
            REQ_FOREGROUND_LOCATION -> LocationTrackingService.hasForegroundLocationPermission(this)
            REQ_BACKGROUND_LOCATION -> hasBackgroundPermission()
            REQ_NOTIFICATIONS -> hasNotificationPermission()
            else -> false
        }
        pending.success(granted)
    }

    private fun hasBackgroundPermission(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.ACCESS_BACKGROUND_LOCATION
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    private fun hasNotificationPermission(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    private fun isBatteryOptimizationIgnored(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            val pm = getSystemService(POWER_SERVICE) as? PowerManager
            pm?.isIgnoringBatteryOptimizations(packageName) ?: false
        } else {
            true
        }
    }
}
