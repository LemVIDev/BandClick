plugins {
    id("com.android.application") version "8.9.2"
    id("org.jetbrains.kotlin.android") version "2.1.20"
}
android {
    namespace = "com.lemvi.bandclick"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.lemvi.bandclick"
        minSdk = 26
        targetSdk = 35
        versionCode = 16
        versionName = "2.0.0-rc13"
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
