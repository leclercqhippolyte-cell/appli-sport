import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
}

// Clé de signature hors du dépôt : la même clé permet d'installer une nouvelle version par-dessus l'ancienne.
val cle = providers.environmentVariable("APPLI_SPORT_CLE").orNull?.let(::file)

android {
    namespace = "fr.applisport.essai3d"
    compileSdk = 37

    defaultConfig {
        applicationId = "fr.applisport.essai3d"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "0.1"
        ndk { abiFilters += (project.findProperty("abis") as String? ?: "arm64-v8a,armeabi-v7a").split(",") }
    }
    signingConfigs {
        if (cle != null) create("essai") {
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
            signingConfig = signingConfigs.findByName("essai") ?: signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    androidResources { noCompress += listOf("filamat") }
}

kotlin { compilerOptions { jvmTarget.set(JvmTarget.JVM_17) } }

dependencies {
    // seule dépendance : Filament, le moteur 3D de Google
    implementation("com.google.android.filament:filament-android:1.82.0")
}
