package com.personal.location_tracker

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        if (
            action != Intent.ACTION_BOOT_COMPLETED &&
            action != Intent.ACTION_MY_PACKAGE_REPLACED
        ) {
            return
        }

        if (
            TrackingPrefs.isTrackingEnabled(context) &&
            LocationTrackingService.hasForegroundLocationPermission(context)
        ) {
            LocationTrackingService.startService(context, LocationTrackingService.ACTION_START)
        }
    }
}
