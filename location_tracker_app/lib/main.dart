import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'native_tracker.dart';

void main() {
  runApp(const LocationTrackerApp());
}

class LocationTrackerApp extends StatelessWidget {
  const LocationTrackerApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Location Tracker',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorSchemeSeed: const Color(0xFF2563EB),
        useMaterial3: true,
        brightness: Brightness.light,
      ),
      darkTheme: ThemeData(
        colorSchemeSeed: const Color(0xFF2563EB),
        useMaterial3: true,
        brightness: Brightness.dark,
      ),
      home: const TrackerHomePage(),
    );
  }
}

class TrackerHomePage extends StatefulWidget {
  const TrackerHomePage({super.key});

  @override
  State<TrackerHomePage> createState() => _TrackerHomePageState();
}

class _TrackerHomePageState extends State<TrackerHomePage> with WidgetsBindingObserver {
  static const String _defaultServerUrl = 'https://rentalrooms-delta.vercel.app';

  final _serverUrlCtrl = TextEditingController(text: _defaultServerUrl);
  final _deviceIdCtrl = TextEditingController();
  final _deviceLabelCtrl = TextEditingController();
  final _apiTokenCtrl = TextEditingController();
  final _intervalCtrl = TextEditingController(text: '1');

  TrackerStatus? _status;
  List<LocationLogEntry> _logs = const [];
  bool _loading = true;
  bool _busy = false;
  bool _initializedFields = false;
  Timer? _refreshTimer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _refresh();
    _refreshTimer = Timer.periodic(const Duration(seconds: 15), (_) => _refresh(silent: true));
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _refreshTimer?.cancel();
    _serverUrlCtrl.dispose();
    _deviceIdCtrl.dispose();
    _deviceLabelCtrl.dispose();
    _apiTokenCtrl.dispose();
    _intervalCtrl.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _refresh(silent: true);
    }
  }

  void _showMessage(String message, {bool error = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: error ? Colors.red.shade700 : null,
      ),
    );
  }

  Future<void> _refresh({bool silent = false}) async {
    if (!silent) setState(() => _loading = true);
    try {
      final status = await NativeTracker.getStatus();
      final logs = await NativeTracker.getRecentLogs(limit: 40);
      if (!_initializedFields) {
        _serverUrlCtrl.text =
            status.serverUrl.isNotEmpty ? status.serverUrl : _defaultServerUrl;
        _deviceIdCtrl.text = status.deviceId;
        _deviceLabelCtrl.text = status.deviceLabel;
        _apiTokenCtrl.text = status.apiToken;
        _intervalCtrl.text = status.intervalMinutes.toString();
        _initializedFields = true;
      }
      if (mounted) {
        setState(() {
          _status = status;
          _logs = logs;
          _loading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() => _loading = false);
        if (!silent) _showMessage('Error reading tracker status: $e', error: true);
      }
    }
  }

  Future<void> _runAction(Future<void> Function() action) async {
    setState(() => _busy = true);
    try {
      await action();
    } on PlatformException catch (e) {
      _showMessage(e.message ?? e.code, error: true);
    } catch (e) {
      _showMessage(e.toString(), error: true);
    } finally {
      if (mounted) setState(() => _busy = false);
      await _refresh(silent: true);
    }
  }

  Future<void> _saveConfig() async {
    final interval = int.tryParse(_intervalCtrl.text.trim()) ?? 1;
    await _runAction(() async {
      await NativeTracker.saveConfig(
        serverUrl: _serverUrlCtrl.text.trim(),
        deviceId: _deviceIdCtrl.text.trim(),
        deviceLabel: _deviceLabelCtrl.text.trim(),
        apiToken: _apiTokenCtrl.text.trim(),
        intervalMinutes: interval.clamp(1, 1440),
      );
      _showMessage('Configuration saved.');
    });
  }

  Future<void> _toggleTracking(bool start) async {
    await _runAction(() async {
      if (start) {
        final interval = int.tryParse(_intervalCtrl.text.trim()) ?? 1;
        await NativeTracker.saveConfig(
          serverUrl: _serverUrlCtrl.text.trim(),
          deviceId: _deviceIdCtrl.text.trim(),
          deviceLabel: _deviceLabelCtrl.text.trim(),
          apiToken: _apiTokenCtrl.text.trim(),
          intervalMinutes: interval.clamp(1, 1440),
        );
        await NativeTracker.startTracking();
        _showMessage('Background tracking started (every ${interval.clamp(1, 1440)} min).');
      } else {
        await NativeTracker.stopTracking();
        _showMessage('Background tracking stopped.');
      }
    });
  }

  Future<void> _syncNow() async {
    await _runAction(() async {
      final res = await NativeTracker.syncNow();
      final uploaded = res['uploadedCount'] ?? 0;
      final remaining = res['remainingPending'] ?? 0;
      final err = res['error']?.toString();
      if (err != null && err.isNotEmpty) {
        _showMessage('Synced $uploaded · Pending $remaining · $err', error: true);
      } else {
        _showMessage('Synced $uploaded queued point(s). Remaining: $remaining.');
      }
    });
  }

  Future<void> _export(String format, {bool pendingOnly = false}) async {
    await _runAction(() async {
      final res = await NativeTracker.exportAndShare(
        format: format,
        pendingOnly: pendingOnly,
      );
      final count = res['count'] ?? 0;
      final name = res['fileName'] ?? '';
      _showMessage('Exported $count point(s) to $name');
    });
  }

  String _formatEpoch(int ms) {
    if (ms <= 0) return '—';
    final dt = DateTime.fromMillisecondsSinceEpoch(ms).toLocal();
    String two(int n) => n.toString().padLeft(2, '0');
    return '${dt.year}-${two(dt.month)}-${two(dt.day)} ${two(dt.hour)}:${two(dt.minute)}';
  }

  @override
  Widget build(BuildContext context) {
    final s = _status;
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Location Tracker'),
        actions: [
          IconButton(
            onPressed: _busy ? null : () => _refresh(),
            icon: const Icon(Icons.refresh),
            tooltip: 'Refresh',
          ),
        ],
      ),
      body: _loading && s == null
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                if (s != null) _buildStatusCard(s, theme),
                const SizedBox(height: 12),
                if (s != null) _buildPermissionsCard(s, theme),
                const SizedBox(height: 12),
                _buildConfigCard(theme),
                const SizedBox(height: 12),
                _buildExportCard(theme),
                const SizedBox(height: 12),
                _buildRecentLogsCard(theme),
              ],
            ),
    );
  }

  Widget _buildStatusCard(TrackerStatus s, ThemeData theme) {
    final active = s.serviceRunning || s.trackingEnabled;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(
                  active ? Icons.gps_fixed : Icons.gps_off,
                  color: active ? Colors.green : Colors.grey,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    active ? 'Tracking Active (every ${s.intervalMinutes}m)' : 'Tracking Stopped',
                    style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600),
                  ),
                ),
                FilledButton(
                  onPressed: _busy ? null : () => _toggleTracking(!active),
                  style: FilledButton.styleFrom(
                    backgroundColor: active ? Colors.red.shade600 : null,
                  ),
                  child: Text(active ? 'Stop' : 'Start'),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Wrap(
              spacing: 12,
              runSpacing: 8,
              children: [
                _statChip('Saved (SQLite)', '${s.totalCount}'),
                _statChip(
                  'Queued Offline',
                  '${s.pendingCount}',
                  highlight: s.pendingCount > 0 ? Colors.amber.shade700 : null,
                ),
                _statChip(
                  'GPS/Location',
                  s.locationProviderEnabled ? 'ON' : 'OFF',
                  highlight: s.locationProviderEnabled ? Colors.green.shade700 : Colors.red.shade700,
                ),
                _statChip(
                  'Network',
                  s.networkAvailable ? 'Online' : 'Offline',
                  highlight: s.networkAvailable ? Colors.green.shade700 : Colors.amber.shade800,
                ),
              ],
            ),
            const SizedBox(height: 12),
            Text('Status: ${s.lastStatus}', style: theme.textTheme.bodySmall),
            Text('Last capture: ${_formatEpoch(s.lastCaptureAtMs)}', style: theme.textTheme.bodySmall),
            Text('Last sync: ${_formatEpoch(s.lastSyncAtMs)}', style: theme.textTheme.bodySmall),
            if (s.lastError.isNotEmpty) ...[
              const SizedBox(height: 4),
              Text(
                'Last error: ${s.lastError}',
                style: theme.textTheme.bodySmall?.copyWith(color: Colors.red.shade700),
              ),
            ],
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _busy ? null : () => _runAction(() => NativeTracker.captureNow()),
                    icon: const Icon(Icons.my_location, size: 18),
                    label: const Text('Capture Now'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _busy ? null : _syncNow,
                    icon: const Icon(Icons.cloud_upload_outlined, size: 18),
                    label: const Text('Sync Queue'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _statChip(String label, String value, {Color? highlight}) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: Colors.grey.withValues(alpha: 0.35)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontSize: 10, color: Colors.grey)),
          Text(
            value,
            style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: highlight),
          ),
        ],
      ),
    );
  }

  Widget _buildPermissionsCard(TrackerStatus s, ThemeData theme) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'One-Time Setup Checklist',
              style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 8),
            _checkRow(
              'Location Permission (While using)',
              s.hasForegroundPermission,
              'Grant',
              () => _runAction(() => NativeTracker.requestForegroundPermissions()),
            ),
            _checkRow(
              'Background Location (Allow all the time)',
              s.hasBackgroundPermission,
              'Allow',
              () => _runAction(() => NativeTracker.requestBackgroundPermission()),
            ),
            _checkRow(
              'Notifications (Android 13+)',
              s.hasNotificationPermission,
              'Allow',
              () => _runAction(() => NativeTracker.requestNotificationPermission()),
            ),
            _checkRow(
              'Device Location / GPS Enabled',
              s.locationProviderEnabled,
              'Settings',
              () => _runAction(() => NativeTracker.openLocationSettings()),
            ),
            _checkRow(
              'Battery Optimization Exempt',
              s.batteryOptimizationIgnored,
              'Exempt',
              () => _runAction(() => NativeTracker.requestIgnoreBatteryOptimizations()),
            ),
          ],
        ),
      ),
    );
  }

  Widget _checkRow(String title, bool ok, String actionLabel, VoidCallback onPressed) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Icon(
            ok ? Icons.check_circle : Icons.radio_button_unchecked,
            color: ok ? Colors.green : Colors.orange,
            size: 20,
          ),
          const SizedBox(width: 8),
          Expanded(child: Text(title, style: const TextStyle(fontSize: 13))),
          if (!ok)
            TextButton(
              onPressed: _busy ? null : onPressed,
              child: Text(actionLabel),
            ),
        ],
      ),
    );
  }

  Widget _buildConfigCard(ThemeData theme) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Server & Device Configuration',
              style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _serverUrlCtrl,
              decoration: const InputDecoration(
                labelText: 'Server URL (HTTPS)',
                hintText: 'https://rentalrooms-delta.vercel.app',
                helperText: 'Live map: https://rentalrooms-delta.vercel.app/admin/locations',
                border: OutlineInputBorder(),
                isDense: true,
              ),
              keyboardType: TextInputType.url,
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _apiTokenCtrl,
              decoration: const InputDecoration(
                labelText: 'Bearer Token (LOCATION_DEVICE_TOKEN)',
                border: OutlineInputBorder(),
                isDense: true,
              ),
              obscureText: true,
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _deviceIdCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Device ID',
                      border: OutlineInputBorder(),
                      isDense: true,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                SizedBox(
                  width: 110,
                  child: TextField(
                    controller: _intervalCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Interval (min)',
                      border: OutlineInputBorder(),
                      isDense: true,
                    ),
                    keyboardType: TextInputType.number,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _deviceLabelCtrl,
              decoration: const InputDecoration(
                labelText: 'Device Label',
                hintText: 'My Personal Phone',
                border: OutlineInputBorder(),
                isDense: true,
              ),
            ),
            const SizedBox(height: 10),
            SizedBox(
              width: double.infinity,
              child: FilledButton.tonal(
                onPressed: _busy ? null : _saveConfig,
                child: const Text('Save Configuration'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildExportCard(ThemeData theme) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Recovery File Export (SQLite)',
              style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 4),
            Text(
              'Export local records and upload them in Admin → Locations → Recovery File Map.',
              style: theme.textTheme.bodySmall,
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                OutlinedButton.icon(
                  onPressed: _busy ? null : () => _export('json'),
                  icon: const Icon(Icons.download, size: 18),
                  label: const Text('Export All (JSON)'),
                ),
                OutlinedButton.icon(
                  onPressed: _busy ? null : () => _export('csv'),
                  icon: const Icon(Icons.table_chart_outlined, size: 18),
                  label: const Text('Export All (CSV)'),
                ),
                OutlinedButton.icon(
                  onPressed: _busy ? null : () => _export('json', pendingOnly: true),
                  icon: const Icon(Icons.cloud_off, size: 18),
                  label: const Text('Pending Only (JSON)'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildRecentLogsCard(ThemeData theme) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Recent Local SQLite Records (${_logs.length})',
              style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 8),
            if (_logs.isEmpty)
              Text('No coordinates recorded yet.', style: theme.textTheme.bodySmall)
            else
              ..._logs.map(
                (entry) => ListTile(
                  dense: true,
                  contentPadding: EdgeInsets.zero,
                  leading: Icon(
                    entry.synced ? Icons.cloud_done : Icons.schedule,
                    color: entry.synced ? Colors.green : Colors.orange,
                    size: 20,
                  ),
                  title: Text(
                    '${entry.latitude.toStringAsFixed(6)}, ${entry.longitude.toStringAsFixed(6)}',
                    style: const TextStyle(fontFamily: 'monospace', fontSize: 12),
                  ),
                  subtitle: Text(
                    '${_formatEpoch(entry.recordedAtMs)}'
                    '${entry.accuracy != null ? ' · ±${entry.accuracy!.round()}m' : ''}'
                    '${entry.batteryPct != null ? ' · ${entry.batteryPct}%' : ''}'
                    '${entry.provider != null ? ' · ${entry.provider}' : ''}',
                    style: const TextStyle(fontSize: 11),
                  ),
                  trailing: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                    decoration: BoxDecoration(
                      color: entry.synced
                          ? Colors.green.withValues(alpha: 0.15)
                          : Colors.orange.withValues(alpha: 0.2),
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: Text(
                      entry.synced ? 'SYNCED' : 'QUEUED',
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w600,
                        color: entry.synced ? Colors.green.shade800 : Colors.orange.shade900,
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
