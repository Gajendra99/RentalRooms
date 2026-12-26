import 'package:flutter/services.dart';

class TrackerStatus {
  const TrackerStatus({
    required this.serverUrl,
    required this.deviceId,
    required this.deviceLabel,
    required this.apiToken,
    required this.intervalMinutes,
    required this.trackingEnabled,
    required this.serviceRunning,
    required this.hasForegroundPermission,
    required this.hasBackgroundPermission,
    required this.hasNotificationPermission,
    required this.locationProviderEnabled,
    required this.batteryOptimizationIgnored,
    required this.networkAvailable,
    required this.totalCount,
    required this.pendingCount,
    required this.lastCaptureAtMs,
    required this.lastSyncAtMs,
    required this.lastStatus,
    required this.lastError,
  });

  final String serverUrl;
  final String deviceId;
  final String deviceLabel;
  final String apiToken;
  final int intervalMinutes;
  final bool trackingEnabled;
  final bool serviceRunning;
  final bool hasForegroundPermission;
  final bool hasBackgroundPermission;
  final bool hasNotificationPermission;
  final bool locationProviderEnabled;
  final bool batteryOptimizationIgnored;
  final bool networkAvailable;
  final int totalCount;
  final int pendingCount;
  final int lastCaptureAtMs;
  final int lastSyncAtMs;
  final String lastStatus;
  final String lastError;

  factory TrackerStatus.fromMap(Map<dynamic, dynamic> map) {
    int toInt(dynamic v, [int fallback = 0]) {
      if (v is int) return v;
      if (v is num) return v.toInt();
      return fallback;
    }

    return TrackerStatus(
      serverUrl: (map['serverUrl'] ?? '').toString(),
      deviceId: (map['deviceId'] ?? '').toString(),
      deviceLabel: (map['deviceLabel'] ?? '').toString(),
      apiToken: (map['apiToken'] ?? '').toString(),
      intervalMinutes: toInt(map['intervalMinutes'], 10),
      trackingEnabled: map['trackingEnabled'] == true,
      serviceRunning: map['serviceRunning'] == true,
      hasForegroundPermission: map['hasForegroundPermission'] == true,
      hasBackgroundPermission: map['hasBackgroundPermission'] == true,
      hasNotificationPermission: map['hasNotificationPermission'] == true,
      locationProviderEnabled: map['locationProviderEnabled'] == true,
      batteryOptimizationIgnored: map['batteryOptimizationIgnored'] == true,
      networkAvailable: map['networkAvailable'] == true,
      totalCount: toInt(map['totalCount']),
      pendingCount: toInt(map['pendingCount']),
      lastCaptureAtMs: toInt(map['lastCaptureAt']),
      lastSyncAtMs: toInt(map['lastSyncAt']),
      lastStatus: (map['lastStatus'] ?? 'Idle').toString(),
      lastError: (map['lastError'] ?? '').toString(),
    );
  }
}

class LocationLogEntry {
  const LocationLogEntry({
    required this.clientId,
    required this.latitude,
    required this.longitude,
    required this.accuracy,
    required this.provider,
    required this.batteryPct,
    required this.source,
    required this.recordedAtMs,
    required this.synced,
    required this.lastError,
  });

  final String clientId;
  final double latitude;
  final double longitude;
  final double? accuracy;
  final String? provider;
  final int? batteryPct;
  final String source;
  final int recordedAtMs;
  final bool synced;
  final String? lastError;

  factory LocationLogEntry.fromMap(Map<dynamic, dynamic> map) {
    return LocationLogEntry(
      clientId: (map['clientId'] ?? '').toString(),
      latitude: (map['latitude'] as num?)?.toDouble() ?? 0,
      longitude: (map['longitude'] as num?)?.toDouble() ?? 0,
      accuracy: (map['accuracy'] as num?)?.toDouble(),
      provider: map['provider']?.toString(),
      batteryPct: (map['batteryPct'] as num?)?.toInt(),
      source: (map['source'] ?? 'LIVE').toString(),
      recordedAtMs: (map['recordedAtMs'] as num?)?.toInt() ?? 0,
      synced: map['synced'] == true,
      lastError: map['lastError']?.toString(),
    );
  }
}

class NativeTracker {
  static const MethodChannel _channel =
      MethodChannel('com.personal.location_tracker/native');

  static Future<TrackerStatus> getStatus() async {
    final map = await _channel.invokeMapMethod<dynamic, dynamic>('getStatus');
    return TrackerStatus.fromMap(map ?? const {});
  }

  static Future<void> saveConfig({
    required String serverUrl,
    required String deviceId,
    required String deviceLabel,
    required String apiToken,
    required int intervalMinutes,
  }) async {
    await _channel.invokeMethod('saveConfig', {
      'serverUrl': serverUrl,
      'deviceId': deviceId,
      'deviceLabel': deviceLabel,
      'apiToken': apiToken,
      'intervalMinutes': intervalMinutes,
    });
  }

  static Future<bool> requestForegroundPermissions() async {
    return (await _channel.invokeMethod<bool>('requestForegroundPermissions')) ?? false;
  }

  static Future<bool> requestBackgroundPermission() async {
    return (await _channel.invokeMethod<bool>('requestBackgroundPermission')) ?? false;
  }

  static Future<bool> requestNotificationPermission() async {
    return (await _channel.invokeMethod<bool>('requestNotificationPermission')) ?? false;
  }

  static Future<void> openLocationSettings() async {
    await _channel.invokeMethod('openLocationSettings');
  }

  static Future<void> openAppSettings() async {
    await _channel.invokeMethod('openAppSettings');
  }

  static Future<bool> requestIgnoreBatteryOptimizations() async {
    return (await _channel.invokeMethod<bool>('requestIgnoreBatteryOptimizations')) ?? false;
  }

  static Future<void> startTracking() async {
    await _channel.invokeMethod('startTracking');
  }

  static Future<void> stopTracking() async {
    await _channel.invokeMethod('stopTracking');
  }

  static Future<void> captureNow() async {
    await _channel.invokeMethod('captureNow');
  }

  static Future<Map<dynamic, dynamic>> syncNow() async {
    return (await _channel.invokeMapMethod<dynamic, dynamic>('syncNow')) ?? const {};
  }

  static Future<List<LocationLogEntry>> getRecentLogs({int limit = 50}) async {
    final list = await _channel.invokeListMethod<dynamic>('getRecentLogs', {
      'limit': limit,
    });
    if (list == null) return const [];
    return list
        .whereType<Map<dynamic, dynamic>>()
        .map(LocationLogEntry.fromMap)
        .toList();
  }

  static Future<Map<dynamic, dynamic>> exportAndShare({
    required String format,
    bool pendingOnly = false,
  }) async {
    return (await _channel.invokeMapMethod<dynamic, dynamic>('exportAndShare', {
          'format': format,
          'pendingOnly': pendingOnly,
        })) ??
        const {};
  }
}
