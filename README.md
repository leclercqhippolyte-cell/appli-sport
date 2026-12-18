# Appli Sport

Carnet de musculation pour la salle, pensé pour le téléphone : 130 exercices animés, séances enregistrées,
charges retenues selon la position de l'exercice dans la séance, chrono de récupération et historique détaillé.

Appli en ligne : https://leclercqhippolyte-cell.github.io/appli-sport/

## Installer l'appli sur le téléphone

- iPhone : ouvrir l'adresse dans Safari, bouton Partager, « Sur l'écran d'accueil », puis « Ajouter ».
- Android : ouvrir l'adresse dans Chrome, menu ⋮, « Installer l'application » (ou « Ajouter à l'écran d'accueil »).

Une fois installée, l'appli s'ouvre en plein écran et marche sans connexion (service worker).
Les données restent sur le téléphone ; Paramètres (roue dentée en haut à droite de l'accueil) > Mes données
permet d'exporter une sauvegarde (fichier JSON) et de la restaurer, par exemple sur un autre téléphone.

## Fonctions

- Bibliothèque de 130 exercices : filtres par muscle, zone, matériel et favoris ; fiche avec animation du mouvement
  (muscles ciblés en rouge) et données techniques affichables d'un geste (angles du coude et de l'épaule,
  inclinaison du buste, direction du mouvement) ; nom précis des machines et réglages habituels.
- Séances enregistrées (recherche, filtre par groupe musculaire) et séance libre.
- En séance : saisie série par série (charge et répétitions, ou durée pour le gainage, ou aide pour les machines
  d'assistance), chrono de récupération, suggestions selon le groupe musculaire (favoris d'abord), pré-remplissage
  avec la charge de la dernière fois à la même position (1er, 2e, 3e exercice du groupe musculaire).
- Fin de séance : mise à jour de la séance suivie, ou création d'une séance avec les exercices faits.
- Paramètres : matériel présent dans la salle (les autres exercices sont masqués), réglages par exercice,
  temps de récupération visé, installation, sauvegarde et restauration.

## Données enregistrées

Clé `appli-sport-v3` du stockage local, objet `{ v: 3, since, favs, tpls, hist, live, rest, gym, ui, saved }` :

- `hist` : séances terminées, la plus récente d'abord :
  `{ id, at (début, ms), end, dur (s), tpl, name, items: [{ ex, n, g, pos, plan, unit?, assist?, sets: [{ kg, reps, at, rest }] }] }`.
  `pos` = rang de l'exercice parmi ceux du même groupe musculaire ; `reps` = secondes si `unit` vaut `"s"` ;
  avec `assist`, `kg` est l'aide de la machine ; `rest` = récupération après la série (s).
- `tpls` : séances enregistrées `{ id, name, items: [{ ex, sets, reps, kg }] }` ; `favs` : ids d'exercices ;
  `gym.off` : matériel absent ; `gym.rg` : réglages notés par exercice.

Le fichier exporté vaut `{ app: "appli-sport", format: 1, version, exported, data }`.

## Fichiers

- `index.html`, `style.css` : page et styles (thèmes clair et sombre).
- `data.js` : zones musculaires, groupes, matériel, réglages possibles.
- `exos.js` : les 130 exercices (description, consignes, erreur à éviter, matériel, réglages).
- `body.js` : silhouette face et dos avec les zones musculaires.
- `anims.js` : poses de chaque animation ; `anim.js` : moteur de dessin et données techniques.
- `app.js` : état, vues, séance en cours, paramètres, sauvegarde.
- `sw.js`, `manifest.webmanifest`, `icons/` : appli installable et hors ligne.
- `fonts/` : polices Barlow et Barlow Condensed (SIL Open Font License, voir `fonts/OFL.txt`).
- `tools/cdp.mjs` : test de bout en bout dans Chrome headless :
  `node tools/cdp.mjs <dossier de l'appli> <dossier des captures> [dark]`.
- `tools/shot.mjs` : capture d'une page HTML quelconque.
- `tools/poses.html` : planche des animations (paramètres `f` = ids, `k` = instants de 0 à 1, `t=1` = données techniques, `c` = colonnes),
  par exemple `node tools/shot.mjs "$PWD/tools/poses.html?f=squat,dc-barre&k=0,0.5,1&t=1" /tmp/poses.png 1400 700` ;
  `tools/rig.js` : positions des articulations d'une animation (`node tools/rig.js squat 0.5`).

## Mettre en ligne une nouvelle version

Changer `VERSION` dans `sw.js` (et dans `app.js` pour l'affichage), puis pousser `main` et la même version
sur `gh-pages`, la branche publiée par GitHub Pages : `git push origin main main:gh-pages`.
L'appli installée propose de recharger dès que la nouvelle version est prête.
