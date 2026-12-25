import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
    id("com.google.devtools.ksp")
}

// Clé de signature hors du dépôt : la même clé permet d'installer une nouvelle version par-dessus l'ancienne.
val cle = providers.environmentVariable("APPLI_SPORT_CLE").orNull?.let(::file)

android {
    namespace = "fr.applisport"
    compileSdk = 37
    compileSdkMinor = 1

    defaultConfig {
        applicationId = "fr.applisport.app"
        minSdk = 26
        targetSdk = 36
        versionCode = 60000 // 6.0.0 : à augmenter à chaque version publiée, sinon l'appli ne la propose pas
        versionName = "6.0"
        // où l'appli cherche ses mises à jour ; -Ppublication=… pour un essai
        buildConfigField("String", "PUBLICATION", "\"${project.findProperty("publication") ?: "https://leclercqhippolyte-cell.github.io/appli-sport/apk/"}\"")
        ndk { abiFilters += (project.findProperty("abis") as String? ?: "arm64-v8a").split(",") }
    }
    signingConfigs {
        if (cle != null) create("appli") {
            storeFile = cle
            storePassword = providers.environmentVariable("APPLI_SPORT_CLE_MDP").get()
            keyAlias = "essai"
            keyPassword = storePassword
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            signingConfig = signingConfigs.findByName("appli") ?: signingConfigs.getByName("debug")
        }
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    testOptions { unitTests.isReturnDefaultValues = true }
}

kotlin { compilerOptions { jvmTarget.set(JvmTarget.JVM_17) } }

ksp { arg("room.schemaLocation", "$projectDir/schemas") }

dependencies {
    // interface : Compose, l'outil officiel de Google (sans Material : le dessin est le nôtre)
    implementation(platform("androidx.compose:compose-bom:2026.12.00"))
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.animation:animation")
    implementation("androidx.activity:activity-compose:1.13.1")
    // données sur le téléphone : Room, au-dessus du SQLite d'Android
    implementation("androidx.room:room-runtime:2.8.5")
    ksp("androidx.room:room-compiler:2.8.5")
    // 3D : Filament, le moteur de Google
    implementation("com.google.android.filament:filament-android:1.82.0")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20250517") // org.json fait partie d'Android ; il manque sur le PC des tests
}
