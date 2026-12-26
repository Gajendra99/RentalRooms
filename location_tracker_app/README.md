# Location Tracker App (Flutter + Native Kotlin)

Personal background location tracker built with **zero third-party Flutter location/SQLite plugins** — all background scheduling, SQLite storage, offline retry, export/share, and reboot recovery live inside native Android Kotlin code.

## What's Inside

- `android/app/src/main/kotlin/com/personal/location_tracker/LocationTrackingService.kt` — Foreground service (`foregroundServiceType="location"`) that wakes every 10 minutes (configurable) via `AlarmManager.setAndAllowWhileIdle`, captures a fresh fix using `LocationManager` (GPS with network fallback + recent last-known fallback), saves to SQLite first, uploads over HTTPS, and flushes queued offline rows automatically whenever internet reconnects (`ConnectivityManager.NetworkCallback`).
- `LocationDbHelper.kt` — Native Android `SQLiteOpenHelper` (`location_tracker.db`) storing every point with unique `client_id` and `synced` status, plus `.json` / `.csv` recovery file export.
- `LocationSyncClient.kt` — Built-in `HttpURLConnection` batch uploader to `POST /api/v1/locations` with `Authorization: Bearer <LOCATION_DEVICE_TOKEN>`.
- `BootReceiver.kt` — Automatically restarts the foreground service after device reboot or app update if tracking was enabled.
- `TrackingPrefs.kt` — Stores config and status in `SharedPreferences`.
- `MainActivity.kt` — `MethodChannel("com.personal.location_tracker/native")` bridge for Flutter UI, permission prompts, Settings shortcuts, and `FileProvider` share sheet export.
- `lib/main.dart` & `lib/native_tracker.dart` — Clean Flutter UI for one-time setup, status dashboard, recovery file export, and recent SQLite history.

## Important Android Behavior

- Uses standard Android permissions granted once during setup: **Location (While using)**, **Background Location (Allow all the time)**, **Notifications (Android 13+)**, and optional **Battery Optimization exemption**.
- Displays Android's required ongoing foreground-service notification while tracking is active (with a **Stop** action).
- If device Location/GPS is turned off, the service does **not** silently toggle system settings — it records the status, updates the notification so you can tap to open Location Settings, and automatically resumes capturing once Location is enabled again.

## Setup & Build

Since `flutter` CLI was not present in the authoring environment, initialize the remaining Flutter Android Gradle scaffold files in this folder on your machine:

```bash
cd location_tracker_app
# Generates missing android/gradlew, build.gradle(.kts), styles.xml, ic_launcher, etc.
# without overwriting our custom AndroidManifest.xml, lib/, or Kotlin files.
flutter create --org com.personal --project-name location_tracker --platforms=android .
```

> Confirm `android/app/build.gradle` (or `build.gradle.kts`) uses `namespace` and `applicationId` `"com.personal.location_tracker"`, matching our Kotlin package.

Then build and install:

```bash
flutter run
# or release APK:
flutter build apk --release
```

## Backend Configuration (Next.js / RentalRooms)

1. Add a long random secret to your server `.env.local` (and hosting provider env vars):
   ```env
   LOCATION_DEVICE_TOKEN="<your-long-random-token>"
   ```
2. Push the new Prisma model `DeviceLocationLog`:
   ```bash
   npx prisma generate
   npx prisma db push
   ```
3. In the Flutter app, enter your **HTTPS Server URL**, **Bearer Token**, **Device Label**, and **Interval (10 min)**, complete the one-time setup checklist, and tap **Start**.
4. View the live path in **Admin → Locations** (`/admin/locations`), and upload any exported `.json`/`.csv` recovery file in the separate **Recovery File Map** section.
