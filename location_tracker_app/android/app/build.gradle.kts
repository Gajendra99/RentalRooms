import java.util.Properties

plugins {
    id("com.android.application")
    id("kotlin-android")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

val localProperties = Properties().apply {
    val file = rootProject.file("local.properties")
    if (file.exists()) {
        file.inputStream().use { load(it) }
    }
}

val rootEnvProperties = Properties().apply {
    val envFile = rootProject.file("../../.env.local")
    if (envFile.exists()) {
        envFile.readLines().forEach { line ->
            val trimmed = line.trim()
            if (trimmed.isEmpty() || trimmed.startsWith("#")) return@forEach
            val idx = trimmed.indexOf('=')
            if (idx <= 0) return@forEach
            val key = trimmed.substring(0, idx).trim()
            var value = trimmed.substring(idx + 1).trim()
            if (value.length >= 2 && value.startsWith("\"") && value.endsWith("\"")) {
                value = value.substring(1, value.length - 1)
            }
            setProperty(key, value)
        }
    }
}

fun buildConfigString(key: String, fallback: String): String {
    val value = (project.findProperty(key) as String?)
        ?: localProperties.getProperty(key)
        ?: fallback
    val escaped = value.trim().replace("\\", "\\\\").replace("\"", "\\\"")
    return "\"$escaped\""
}

val encryptionKeyHex = (
    (project.findProperty("location.encryptionKey") as String?)
        ?: localProperties.getProperty("location.encryptionKey")
        ?: rootEnvProperties.getProperty("API_PAYLOAD_ENCRYPTION_KEY")
        ?: ""
).trim()

val defaultIntervalMinutes = (
    (project.findProperty("location.intervalMinutes") as String?)
        ?: localProperties.getProperty("location.intervalMinutes")
        ?: "1"
).toIntOrNull()?.coerceIn(1, 1440) ?: 1

android {
    namespace = "com.personal.location_tracker"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }

    kotlinOptions {
        jvmTarget = JavaVersion.VERSION_11.toString()
    }

    buildFeatures {
        buildConfig = true
    }

    defaultConfig {
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "com.personal.location_tracker"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName

        buildConfigField(
            "String",
            "DEFAULT_SERVER_URL",
            buildConfigString("location.serverUrl", "https://rentalrooms-delta.vercel.app")
        )
        buildConfigField(
            "String",
            "DEFAULT_ENCRYPTION_KEY",
            "\"${encryptionKeyHex.replace("\\", "\\\\").replace("\"", "\\\"")}\""
        )
        buildConfigField("int", "DEFAULT_INTERVAL_MINUTES", defaultIntervalMinutes.toString())
    }

    buildTypes {
        release {
            // TODO: Add your own signing config for the release build.
            // Signing with the debug keys for now, so `flutter run --release` works.
            signingConfig = signingConfigs.getByName("debug")
        }
    }
}

flutter {
    source = "../.."
}
