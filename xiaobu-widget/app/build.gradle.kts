plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Nomor versi naik otomatis setiap kali GitHub Actions membangun APK.
val runNumber = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()

android {
    namespace = "id.xiaobu.widget"
    compileSdk = 35

    defaultConfig {
        applicationId = "id.xiaobu.widget"
        minSdk = 26
        targetSdk = 35
        versionCode = runNumber
        versionName = "1.0.$runNumber"
    }

    // Kunci tanda tangan tetap, supaya APK versi baru bisa dipasang di atas versi lama
    // tanpa harus uninstall dulu. Ini kunci khusus aplikasi pribadi, bukan untuk Play Store.
    signingConfigs {
        create("xiaobu") {
            storeFile = file("xiaobu-widget.keystore")
            storePassword = "xiaobu-widget"
            keyAlias = "xiaobu"
            keyPassword = "xiaobu-widget"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("xiaobu")
        }
        debug {
            signingConfig = signingConfigs.getByName("xiaobu")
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
        compose = true
    }
    testOptions {
        unitTests.isReturnDefaultValues = true
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation(platform("androidx.compose:compose-bom:2024.12.01"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.glance:glance-appwidget:1.1.1")
    implementation("androidx.work:work-runtime-ktx:2.10.0")
    implementation("androidx.datastore:datastore-preferences:1.1.1")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303")
}
