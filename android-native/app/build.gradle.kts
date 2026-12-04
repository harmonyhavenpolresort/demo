import groovy.json.JsonSlurper

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val versionManifestFile = file("../../public/version.json")
var resolvedVersionCode = 2
var resolvedVersionName = "1.1.0"
if (versionManifestFile.exists()) {
    try {
        val parsed = JsonSlurper().parse(versionManifestFile) as? Map<*, *>
        val vc = (parsed?.get("versionCode") as? Number)?.toInt()
        val vn = parsed?.get("versionName") as? String
        if (vc != null && vc > 0) resolvedVersionCode = vc
        if (!vn.isNullOrBlank()) resolvedVersionName = vn
    } catch (_: Exception) {
    }
}

val appCommitRaw = (System.getenv("APP_COMMIT") ?: "").replace("\"", "")
val appBuiltAtMs = (System.getenv("APP_BUILT_AT_MS") ?: "0").toLongOrNull() ?: 0L

val releaseKeystoreFile = file("release.keystore")
val ksPassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
val ksAlias = System.getenv("ANDROID_KEY_ALIAS")
val ksKeyPassword = System.getenv("ANDROID_KEY_PASSWORD")
val hasReleaseSigning =
    releaseKeystoreFile.exists() &&
    !ksPassword.isNullOrBlank() &&
    !ksAlias.isNullOrBlank() &&
    !ksKeyPassword.isNullOrBlank()

android {
    namespace = "com.harmonyhaven.booking"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.harmonyhaven.booking"
        minSdk = 24
        targetSdk = 35
        versionCode = resolvedVersionCode
        versionName = resolvedVersionName
        buildConfigField(
            "String",
            "APPS_SCRIPT_URL",
            "\"https://script.google.com/macros/s/AKfycbwVlppuXRJcjUgeMWRXl4MLGGpFdtEEK-5bl82sFT53BtetFUlJQzErSnPNSIfW0pXp/exec\""
        )
        buildConfigField("String", "APP_COMMIT", "\"$appCommitRaw\"")
        buildConfigField("long", "APP_BUILT_AT_MS", "${appBuiltAtMs}L")
    }

    if (hasReleaseSigning) {
        signingConfigs {
            create("release") {
                storeFile = releaseKeystoreFile
                storePassword = ksPassword
                keyAlias = ksAlias
                keyPassword = ksKeyPassword
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            if (hasReleaseSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        buildConfig = true
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.work:work-runtime-ktx:2.10.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
}
