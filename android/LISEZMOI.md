# Essai 3D natif (Android)

Petite appli Kotlin qui affiche le personnage animé sur la chest press, pour comparer avec la 3D web.
Seule dépendance : [Filament](https://github.com/google/filament), le moteur 3D de Google. L'interface utilise
directement les vues d'Android.

## Fabriquer l'APK

Il faut un JDK 17 ou plus et le SDK Android (`platforms/android-37`), indiqué par `ANDROID_HOME` ou `local.properties`.

    cd android && ./gradlew :app:assembleRelease

L'APK sort dans `app/build/outputs/apk/release/`. Sans clé, il est signé avec la clé de débogage de la machine. Pour
pouvoir installer une version par-dessus une autre, donner toujours la même clé (alias `essai`) avec les variables
`APPLI_SPORT_CLE` (fichier) et `APPLI_SPORT_CLE_MDP` (mot de passe). La clé ne va jamais dans le dépôt.

## Code

- `MainActivity.kt` : écran, boutons d'angle, cadence affichée.
- `Vue3D.kt` : boucle d'affichage et gestes (glisser, pincer, deux doigts, toucher, toucher deux fois).
- `Studio.kt` : scène Filament (corps, machine, matières, lumière, caméra). Même cadrage et même cadence que `view3d.js`.
- `Donnees.kt` : lecture de `assets/3d`.
- `materiaux/*.mat` : matières (peau, machine, sol…), compilées dans `assets/materiaux`.

Le mouvement est relevé dans l'appli web (41 poses, interpolées) : le calcul des poses de `anim3d.js` n'est pas porté en Kotlin.

## Refaire les ressources

Outils `matc` et `cmgen` de Filament : Maven Central, `com.google.android.filament:matc` et `:cmgen`, de la même version
que `filament-android` dans `app/build.gradle.kts`. Changer de version impose de recompiler les matières.

    node android/outils/releve_poses.cjs /tmp/poses              # mouvement, depuis l'appli web (Playwright)
    python android/outils/machine_hd.py chest_press /tmp/machine # machine deux fois plus fine (bpy), environ 2 min
    python android/outils/emballe.py /tmp/poses /tmp/machine <cmgen>
    android/materiaux/compile.sh <matc>
