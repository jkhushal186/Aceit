plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val releaseStorePath = System.getenv("ACEIT_KEYSTORE_PATH") ?: "missing-release-key.p12"
val releaseStorePassword = System.getenv("ACEIT_KEYSTORE_PASSWORD") ?: "missing"
val releaseKeyAlias = System.getenv("ACEIT_KEY_ALIAS") ?: "aceit"

android {
    namespace = "com.aceit.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.aceit.app"
        minSdk = 26
        targetSdk = 35
        versionCode = 2
        versionName = "1.1"
    }

    signingConfigs {
        create("release") {
            storeFile = file(releaseStorePath)
            storeType = "PKCS12"
            storePassword = releaseStorePassword
            keyAlias = releaseKeyAlias
            keyPassword = releaseStorePassword
        }
    }

    buildTypes {
        getByName("release") {
            signingConfig = signingConfigs.getByName("release")
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.activity:activity:1.10.0")
    implementation("org.nanohttpd:nanohttpd:2.3.1")
}
