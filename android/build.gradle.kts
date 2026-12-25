buildscript {
    repositories { google(); mavenCentral() }
    dependencies {
        // version de Kotlin utilisée par le plugin Android (celle de Filament)
        classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:2.4.0")
    }
}
plugins {
    id("com.android.application") version "9.5.3" apply false // comprend la compilation de Kotlin
}
