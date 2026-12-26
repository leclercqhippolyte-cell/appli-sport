# Appli Sport pour Android

Appli native : Kotlin et Jetpack Compose, 3D avec Filament. Elle reprend les vues, les règles et le format de sauvegarde
de l'appli web 5.0. Bibliothèques : seulement celles de Google et de JetBrains (Compose, Room, Filament).

## Fabriquer l'APK

Il faut un JDK 17 ou plus, Node avec Playwright, Python avec numpy, et le SDK Android (`platforms;android-37.1`), indiqué
par `ANDROID_HOME` ou `local.properties`.

    android/outils/prepare.sh                       # exercices, 3D et images, relevés dans l'atelier 3D (10 s)
    cd android && ./gradlew :app:assembleRelease    # app/build/outputs/apk/release/
    ./gradlew :app:testDebugUnitTest                # essais des règles

La clé de signature n'est jamais dans le dépôt : `APPLI_SPORT_CLE` (fichier, alias `essai`) et `APPLI_SPORT_CLE_MDP`
(mot de passe). Android refuse une mise à jour signée avec une autre clé : la garder précieusement.
`-Pabis=x86_64` fabrique l'APK pour un téléphone virtuel ; par défaut, `arm64-v8a` seulement.

## Publier une mise à jour

L'appli lit `apk/version.json` sur le site du projet (au plus toutes les six heures, ou à la demande dans Paramètres),
télécharge l'APK, vérifie son empreinte et le confie à l'installateur d'Android.

1. Augmenter `versionCode` et `versionName` dans `app/build.gradle.kts`, fabriquer l'APK avec la clé.
2. `python3 android/outils/publie.py "Ce qui change."` écrit `apk/appli-sport-<version>.apk` et `apk/version.json`.
3. Ajouter le dossier `apk/` à la branche `gh-pages`, qui ne contient rien d'autre. C'est ce geste qui propose la
   version aux téléphones.

Pour essayer sans publier : `-Ppublication=https://…/apk/` change l'adresse lue par l'appli.

## Code (`app/src/main/kotlin/fr/applisport`)

- `donnees/` : `Catalogue` (exercices), `Etat` (toutes les données), `Regles` (calculs, sans affichage), `Base` (Room),
  `Depot` (état en mémoire, écrit aussitôt en base), `Sauvegarde` (JSON de l'appli web, plus `ui.nom`, le prénom).
- `ui/` : `Pilote` (navigation et actions), une page par fichier, `Composants`, `Theme`.
- `trois/` : `Exo3D` (lecture d'un exercice), `Studio` (scène Filament), `Vue3D` (affichage et gestes).
- `systeme/` : `Chrono` (notification et vibration de la récup), `MiseAJour`.

Accueil : une ouverture qui salue, avec la séance libre, des chiffres, les sept derniers jours (l'icône du coin agrandit au mois et revient à la
semaine), les séries de la semaine par muscle (`Regles.comptes`), puis « Mes séances », dont un appui ouvre l'aperçu (`Apercu`) avec le bouton pour démarrer, sans en proposer une. Un nom de séance peut être long : il s'écrit à côté des boutons, jamais dedans. La
couleur d'un jour est celle du muscle du premier exercice réellement fait (`Regles.couleur`). La légende des couleurs tient dans une bulle ouverte
par une petite icône (`Bulle.kt`), partout où des barres ou des jours sont en couleurs. Le personnage fait coucou au toucher, dans la tenue choisie dans
Paramètres (`Coucou.kt`, images de `tools/coucou.mjs`).

Séance en cours : `Appli.kt` (`Rond`) la rappelle par un rond que l'on déplace au doigt, sur toutes les autres pages. Hors de l'appli, la
notification de `Chrono` demande à être une « Live Update » d'Android 16 : chrono dans la barre d'état, près de la caméra.
Avant Android 16, elle reste une notification permanente. L'îlot propre à Xiaomi (`miui.focus.param`) n'est pas utilisé :
Xiaomi le réserve aux applis qu'il a approuvées.

## 3D

L'atelier 3D (scripts à la racine du dépôt) sert à écrire les poses et les machines. `outils/releve.cjs` l'ouvre, monte chaque exercice et
relève la place des os et des pièces ; `outils/emballe.py` les compacte dans `assets/3d` ; `outils/donnees.cjs` écrit
`donnees.json`. Ces fichiers ne sont pas dans le dépôt : relancer `prepare.sh` dès qu'une pose, une machine, le corps ou
une image change.

Les matières (`materiaux/*.mat`) sont compilées avec l'outil `matc` de la même version que `filament-android` :
`sh android/materiaux/compile.sh <matc>`. Changer de version de Filament impose de les recompiler.
