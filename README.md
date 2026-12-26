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

## Appli Android native

Le dossier `android/` contient la version native (Kotlin, Jetpack Compose, 3D avec Filament) : mêmes fonctions, nouvel
accueil avec calendrier et rythme des entraînements, vibration de fin de récupération écran éteint, et mises à jour
téléchargées depuis l'appli. Elle reprend les séances de l'appli web par sa sauvegarde (Exporter, puis Restaurer).
Fabrication et publication : [android/LISEZMOI.md](android/LISEZMOI.md).

## Fonctions

- Bibliothèque de 130 exercices : recherche et filtres par muscle, zone, matériel et favoris ; fiche avec animation du mouvement
  (muscles ciblés colorés) et données techniques affichables d'un geste (angles du coude et de l'épaule,
  inclinaison du buste, direction du mouvement) ; nom précis des machines et réglages habituels.
- Séances enregistrées (recherche, filtre par groupe musculaire) et séance libre.
- En séance : saisie série par série (charge et répétitions, ou durée pour le gainage, ou aide pour les machines
  d'assistance), chrono de récupération, pré-remplissage avec la charge de la dernière fois à la même position
  (1er, 2e, 3e exercice du groupe musculaire).
- Choix de l'exercice en séance (« Par quoi commencer ? », « Et maintenant ? ») : même recherche et mêmes filtres que la
  bibliothèque, avec le muscle en cours présélectionné et les suggestions en tête (favoris, zones pas encore faites,
  exercices déjà pratiqués). Un appui ouvre la fiche, « Ajouter » met l'exercice dans la séance.
- Fin de séance : mise à jour de la séance suivie, ou création d'une séance avec les exercices faits.
- Historique : détail de chaque séance (charges, récupération moyenne). Dans une séance ouverte :
  - « Changer » remplace un exercice noté par erreur, en gardant ses séries (charges, répétitions, heures, récupérations).
    Les rangs sont refaits, et la séance enregistrée liée (suivie, ou créée à la fin) peut être corrigée en même temps ;
    si le bon exercice est déjà dans la séance, les séries sont réunies.
  - « Supprimer cette séance » la retire de l'historique ; les séances enregistrées ne changent pas.

  Dans les deux cas : confirmation, puis annulation possible quelques secondes. Les charges de la dernière fois, la séance
  conseillée et les compteurs suivent, y compris la saisie pré-remplie d'une séance en cours.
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

- `index.html`, `style.css` : page, styles et animations (thèmes clair et sombre).
- `data.js` : zones musculaires, groupes, matériel, réglages possibles.
- `exos.js` : les 130 exercices (description, consignes, erreur à éviter, matériel, réglages).
- `body.js` : silhouette simplifiée, montrée si l'image d'un exercice manque.
- `anims.js` : poses de chaque animation ; `anim.js` : moteur de dessin et données techniques.
- `app.js` : état, vues, séance en cours, paramètres, sauvegarde.
- `sw.js`, `manifest.webmanifest`, `icons/` : appli installable et hors ligne.
- `fig/`, `figs.js` : image détourée du personnage pour chaque exercice (grande, et petite `p-` pour les listes), dimensions et numéro de série.
- `muscles/`, `muscles.js` : mannequin 3D avec les muscles en couleur : un gros plan par groupe (filtres), le corps entier et un calque par zone
  (fiches). Écrits par `node tools/muscles.mjs`, à relancer si le corps 3D ou les couleurs `--<groupe>-fort` de `style.css` changent.
- `fonts/` : polices Figtree (textes) et Anybody (grands chiffres), SIL Open Font License, voir `fonts/OFL-*.txt`.
- `tools/cdp.mjs` : test de bout en bout dans Chrome headless :
  `node tools/cdp.mjs <dossier de l'appli> <dossier des captures> [dark]`.
- `tools/shot.mjs` : capture d'une page HTML quelconque.
- `tools/poses.html` : planche des animations (paramètres `f` = ids, `k` = instants de 0 à 1, `t=1` = données techniques, `c` = colonnes),
  par exemple `node tools/shot.mjs "$PWD/tools/poses.html?f=squat,dc-barre&k=0,0.5,1&t=1" /tmp/poses.png 1400 700` ;
  `tools/rig.js` : positions des articulations d'une animation (`node tools/rig.js squat 0.5`).

## Design (version 5)

- Une couleur par muscle (`--pecs`, `--dos`… dans `style.css`), toujours accompagnée du nom ; le bleu nuit est réservé au texte et aux actions.
  `.field` est un champ de couleur : son texte reste foncé dans les deux thèmes.
- La barre chargée (`plates`, `liveBar` dans `app.js`) : une séance = une barre, un disque par exercice, hauteur = nombre de séries,
  plein = fait, contour = à faire.
- Changements de page (`move` dans `app.js`) : View Transitions. `vtDir` choisit le mouvement (`fwd`, `back`, `open` depuis une ligne, `flood`
  pour la récup…) ; les éléments `data-vt="fig"` et `data-vt="bar"` voyagent d'une page à l'autre. Sans prise en charge, ou avec le réglage
  « réduire les animations » du téléphone, tout s'affiche sans mouvement. Une action qui change de page s'ajoute à `MOVES`.
- Collisions : `node tools/controle.mjs collisions [ids]` mesure, sur la peau du personnage, de combien le matériel entre dans chaque membre
  (viser moins de 0,5 cm pour une barre ou un haltère, environ 3 cm pour un coussin écrasé). À relancer si une pose, une machine ou le corps change.
- Contrôle des poses : `node tools/controle.mjs mesures [ids]` liste ce qu'un corps humain ne peut pas faire (portée, poignets, coudes,
  épaules, matériel qui traverse le corps, pieds sous le sol) ; `node tools/controle.mjs planche sortie.jpg ids… --vues=0/8,90/6 --k=0,0.5,1`
  dessine l'exercice (`--zoom=hand.L:0.32` pour les mains). À lancer après toute modification d'une pose ou d'une machine.
- Poignets et coudes : poignet dans l'axe de l'avant-bras (moins de 30° de flexion, 40° d'extension, 20 à 25° de côté), coude sous 145°. Dans une
  pose, `fl` impose la flexion du coude (à donner sur A et sur B, par exemple écartés à coude fixe) ; `M` est un point de passage, la courbe
  est continue. Le pouce se referme autour des prises listées dans `SERRE` (athlete.js) ; `poteau` sert à tenir un montant épais.
- Images des exercices : `node tools/vignettes.mjs [ids]` (Playwright) les refait depuis la 3D ; à relancer pour les exercices dont la machine
  ou la pose change. `tools/vignettes.json` : instant du mouvement montré, si la fin ne convient pas. Le service worker les garde dans un cache
  à part, renouvelé quand `FIGV` change.

## Personnage 3D (aperçu, en cours de validation)

Page `apercu-3d.html` : un homme en 3D sur 7 exercices, vue orientable (glisser, ou boutons Face, 3/4, Profil, Dos ;
Dessus et Tête pour les exercices allongés) et données techniques projetées sur l'image : écartement des coudes
(lu de face, ou de dessus allongé), angle de poussée ou de tirage (lu de profil), angles des genoux et du buste,
trait de repère sur le corps (bas des pectoraux, hauteur des épaules…). Chaque angle ne s'affiche que sous l'angle
de vue qui permet de le lire ; la légende sous l'image donne les valeurs et tourne la vue d'un appui.

- `lib/three-lite.js` : three.js r187 réduit aux modules utilisés (licence MIT, `lib/THREE-LICENSE.txt`).
- `3d/body.bin`, `3d/body.json`, `3d/skin.jpg`, `3d/hair.png`, `3d/zones.png`, `3d/normal.png` : corps (homme musclé et sec),
  squelette simplifié (60 os), peau avec short peint, cheveux courts, zones musculaires, sillons entre les muscles.
  Dérivés de MakeHuman (makehumancommunity.org), actifs CC0 depuis 2020, par
  `python3 -I tools/body/build_body.py <paquet npm makehuman-data> <dossier de sortie>` (numpy, pillow, scipy ;
  `tools/body/mhload.py` lit les fichiers ; `BODY_MORPH='{"muscle": 1, …}'` permet d'essayer d'autres réglages).
  Après une modification, changer `REV` dans `anim3d.js` et le `?v=` des scripts dans `apercu-3d.html`.
- Muscles dessinés : `tools/body/relief.py` creuse des sillons le long des limites entre muscles voisins (zones ci-dessous)
  et de quelques lignes anatomiques (ligne blanche et « tablettes » des abdominaux, sternum, colonne, quadriceps, mollets) ;
  `build_body.py` en tire une carte de normales (`3d/normal.png`, dans le repère des tangentes rangées dans `body.bin`)
  et une légère ombre au fond des sillons, peinte dans la peau.
- Zones musculaires : `tools/body/zones.py` les dessine d'après l'anatomie (contours du tronc en courbes lisses vus de face
  et de dos, formes des membres le long des os) ; `build_body.py` en fait une texture, `3d/zones.png` (rouge = numéro de
  zone × 10, vert = short), que le shader de la peau lit texel par texel : les contours ne dépendent pas du maillage.
  Mise au point sans navigateur : `python3 -I tools/body/zones_vue.py <texels.npz> <sortie.png>` (vues à plat quadrillées ;
  `texels.npz` est écrit par `build_body.py` donné avec un 3e argument) ; dans le navigateur, `look.html?dbg=1` colore chaque zone.
- `anim3d.js` : chargement du corps, résolution des poses (cinématique inverse des bras et des jambes, mains, doigts).
- `anims3d.js` : exercices 3D (positions de départ et de fin), matériel (haltères, barre, banc, machines), scène et cadrage.
  Les machines guidées reprennent la forme de celles des salles Basic-Fit (Matrix, d'après les photos du site Basic-Fit) :
  tour de charge orange en arche (pile noire, carénage gris, étiquette et goupille jaunes), bras, cadres et coussins noirs.
  Développés à la machine (`press`) : bras cintrés qui pivotent en bas devant les pieds et montent au-dessus des mains (poignées
  horizontales, embouts blancs), dossier haut sur une arche arrière, tour à droite reliée par une poutre à hauteur de poitrine
  (vues prises du côté gauche, `views: "gauche"`) ; incliné : pivots au-dessus du dossier. Développé convergent : voir
  « Machines modélisées dans Blender ».
- `view3d.js`, `view3d.css` : visionneuse (rotation, angles de vue, lecture en boucle, données techniques).
- `tools/body/apercu.cjs` : captures de l'aperçu sous tous les angles (`node tools/body/apercu.cjs <dossier> [dark] [ids] [phase]`) ;
  `tools/body/mesure.cjs` : angles mesurés au départ et à la fin de chaque exercice ; `tools/body/look.html` + `look.cjs` : planche de poses.

## Personnage « Athlète »

Corps d'athlète aux muscles visibles à travers la peau. L'appli Android l'affiche, ainsi que `apercu-3d.html`, les vignettes et
le contrôle des poses. L'appli web en ligne (`index.html`) garde l'ancien corps (`3d/body.bin`).

- Même squelette et mêmes poses que `anim3d.js` et `anims3d.js` : les exercices ne sont pas réécrits. Les chevilles sont
  relevées de l'épaisseur des semelles.
- `athlete.js`, chargé après `machines3d.js`, remplace le corps partout ; sans lui, l'ancien revient. Pour quelques poses clés de
  chaque exercice, la peau est lissée puis retrouve son relief (« delta mush »), ce qui évite les plis pincés ; le short
  est écarté de la peau. Les muscles ciblés gonflent à l'effort, et le short se teinte au-dessus de ceux qu'il cache.
- Android : `trois/Peau.kt` fait la même correction (hors du fil d'affichage), `trois/Corps.kt` dessine le personnage,
  `android/outils/emballe.py` range ses fichiers, `android/materiaux/` contient ses matières (peau, short, piece, cils, cheveux).
- `3d/athlete/` : géométrie et textures, refaites par `bash tools/body/athlete/fabrique.sh [dossier de travail]` (npm, et
  `pip install bpy numpy scipy pillow`). Étapes : corps, recalage sur l'atlas, muscle situé sous chaque point de la peau,
  textures, pièces, petites textures.
- Sources : MakeHuman et ses textures (CC0) ; muscles BodyParts3D, © The Database Center for Life Science, CC BY 4.0,
  modifiés. Ce crédit doit rester visible partout où ce personnage est affiché.

## Machines modélisées dans Blender

Chest press convergente (`chest-press`), tirage vertical et tirage serré (`tirage-vertical`), rowing assis (`rowing-assis`),
pec fly et oiseau (`pec-fly`, tournée d'un demi-tour pour l'oiseau), leg extension (`leg-extension`), leg curl assis
(`leg-curl-assis`), leg curl allongé (`leg-curl-allonge`), presse à cuisses horizontale (`presse-cuisses`), et toutes les autres
machines guidées : la correspondance exercice → machine est la liste `MACHINES` de `tools/cdp.mjs`. Restent dessinés dans `anims3d.js`
et `exos3d.js` : poulies, bancs, barres, haltères et petits accessoires. Une machine n'est lue qu'à l'ouverture de sa fiche ; `sw.js` met ses quatre fichiers en cache (liste à
compléter pour chaque machine).

- `tools/machines/atelier.py` : outils de modélisation communs (tubes cintrés, coussins, plaques arrondies, poulies, boulons,
  pieds), calcul des ombres de contact et export compact. `tools/machines/tour.py` : la tour de charge, commune à toutes.
  Un fichier par machine, avec les cotes relevées sur la photo de la salle ou sur l'image officielle du
  modèle : `chest_press.py`, `lat_pulldown.py`, `seated_row.py`, `pec_fly.py`, `leg_extension.py` et `seated_leg_curl.py`
  (châssis commun dans `jambes.py`), `prone_leg_curl.py`, `leg_press.py`, etc. Pièces partagées : `pieces.py`, `hanches.py`,
  `epaules.py`, `pupitre.py`, `disques.py` (disques et broches des machines à charge libre). Blender s'installe comme module Python, sans interface :
  `pip install bpy numpy pillow scipy` (essayé avec Python 3.13 et bpy 5.3.1), puis par exemple
  `python tools/machines/pec_fly.py` (écrit dans `3d/machines/` ; `--sans-ombres` pour un essai rapide,
  `--blend fichier.blend` pour ouvrir le modèle dans Blender).
- Repère du modèle : mètres, y vers le haut, z vers l'avant du pratiquant, x vers sa gauche. Bras de gauche seulement :
  celui de droite est obtenu par symétrie.
- `3d/machines/<nom>.bin` (géométrie compressée), `<nom>.json` (groupes, couleurs, pivots et courses des pièces mobiles),
  `<nom>.webp` (ombres de contact), `<nom>-sol.webp` (ombre au sol). Après une modification, changer `REV` dans `machines3d.js`.
- `machines3d.js` : lecture de ces fichiers, matériau commun (couleurs par matière, reflets d'un petit studio), pièces mobiles
  (bras, barre, bascule, câbles, pile, chariot). `prise(nom, pos)` donne l'option `drive` d'un exercice : les mains suivent les poignées ;
  un chariot coulisse selon `chariot.dir` (vers le bas par défaut) ; `["machine", "smith", { suit: true }]` : la machine se place à
  l'aplomb des mains et la barre guidée suit leur hauteur (`suit: 1.0` = barre fixe à cette hauteur, en mètres) ;
  `levier(nom, pos, cheville, angle)` : mains sur des poignées fixes, chevilles menées par le levier ou le plateau.
  Se charge après `exos3d.js` et avant `view3d.js`.

## Skill de design pour Claude

`.claude/skills/design-taste-frontend/` : Taste Skill 2.6.0 (github.com/Leonxlnx/taste-skill, commit `bada7b7`, licence MIT),
des consignes et des outils que Claude utilise pour concevoir ou critiquer un écran. L'appli ne le charge pas et `sw.js` ne le met
pas en cache. C'est le paquet compact du projet, sans hook ; il se refait avec `node tools/pack.mjs` dans un clone de ce dépôt.
Ses scripts demandent Node 22 et Chrome (`CHROME_PATH`) et écrivent dans `.taste-skill/`, ignoré par git.

## Mettre en ligne une nouvelle version

Changer `VERSION` dans `sw.js` (et dans `app.js` pour l'affichage), puis pousser `main` et la même version
sur `gh-pages`, la branche publiée par GitHub Pages : `git push origin main main:gh-pages`.
L'appli installée propose de recharger dès que la nouvelle version est prête.
