# Appli Sport

Carnet de musculation pour la salle, en appli Android native (Kotlin, Jetpack Compose, 3D avec Filament) : 130 exercices
animés, séances enregistrées, charges retenues selon la position de l'exercice dans la séance, chrono de récupération,
historique détaillé, et mises à jour téléchargées depuis l'appli.

Fabrication, essais et publication : [android/LISEZMOI.md](android/LISEZMOI.md).

L'ancienne appli web (5.0) est arrêtée ; son code reste dans l'historique (commit `ddc191d`). Une sauvegarde exportée depuis
elle se reprend dans l'appli Android (Paramètres > Mes données > Restaurer). La branche `gh-pages` ne sert plus que `apk/`,
lu par l'appli pour ses mises à jour.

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

## Sauvegarde

Le fichier exporté vaut `{ app: "appli-sport", format: 1, version, exported, data }`, avec
`{ v: 3, since, favs, tpls, hist, live, rest, gym, ui, saved }` :

- `hist` : séances terminées, la plus récente d'abord :
  `{ id, at (début, ms), end, dur (s), tpl, name, items: [{ ex, n, g, pos, plan, unit?, assist?, sets: [{ kg, reps, at, rest }] }] }`.
  `pos` = rang de l'exercice parmi ceux du même groupe musculaire ; `reps` = secondes si `unit` vaut `"s"` ;
  avec `assist`, `kg` est l'aide de la machine ; `rest` = récupération après la série (s).
- `tpls` : séances enregistrées `{ id, name, items: [{ ex, sets, reps, kg }] }` ; `favs` : ids d'exercices ;
  `gym.off` : matériel absent ; `gym.rg` : réglages notés par exercice.

## Fichiers

- `android/` : l'appli.
- `data.js` : zones musculaires, groupes, matériel, réglages possibles. `exos.js` : les 130 exercices (description, consignes,
  erreur à éviter, matériel, réglages).
- `fig/`, `figs.js` : image détourée du personnage pour chaque exercice (grande, et petite `p-` pour les listes), dimensions et numéro de série.
- `muscles/`, `muscles.js` : mannequin 3D avec les muscles en couleur, écrits par `node tools/muscles.mjs`, à relancer si le corps 3D
  ou les couleurs `--<groupe>-fort` de `view3d.css` changent.
- `3d/`, `lib/` et les autres `.js` : atelier 3D, décrit ci-dessous. `android/outils/prepare.sh` en tire les fichiers de l'appli.

## Atelier 3D

Les poses et les machines s'écrivent et se contrôlent dans le navigateur, puis sont relevées pour l'appli. `apercu-3d.html` montre
chaque exercice, orientable ; l'ouvrir par un serveur local, par exemple `python3 -m http.server`.

- Collisions : `node tools/controle.mjs collisions [ids]` mesure, sur la peau du personnage, de combien le matériel entre dans chaque membre
  (viser moins de 0,5 cm pour une barre ou un haltère, environ 3 cm pour un coussin écrasé). À relancer si une pose, une machine ou le corps change.
- Contrôle des poses : `node tools/controle.mjs mesures [ids]` liste ce qu'un corps humain ne peut pas faire (portée, poignets, coudes,
  épaules, matériel qui traverse le corps, pieds sous le sol) ; `node tools/controle.mjs planche sortie.jpg ids… --vues=0/8,90/6 --k=0,0.5,1`
  dessine l'exercice (`--zoom=hand.L:0.32` pour les mains). À lancer après toute modification d'une pose ou d'une machine.
- Poignets et coudes : poignet dans l'axe de l'avant-bras (moins de 30° de flexion, 40° d'extension, 20 à 25° de côté), coude sous 145°. Dans une
  pose, `fl` impose la flexion du coude (à donner sur A et sur B, par exemple écartés à coude fixe) ; `M` est un point de passage, la courbe
  est continue. Le pouce se referme autour des prises listées dans `SERRE` (athlete.js) ; `poteau` sert à tenir un montant épais.
- Images des exercices : `node tools/vignettes.mjs [ids]` (Playwright) les refait depuis la 3D ; à relancer pour les exercices dont la machine
  ou la pose change. `tools/vignettes.json` : instant du mouvement montré, si la fin ne convient pas.
- Personnage de l'accueil : `node tools/coucou.mjs [tenue…]` (Playwright) écrit les 44 images de son « coucou » dans chaque tenue
  (`android/app/src/main/assets/coucou/`). Nouvelle tenue : une fonction et son nom dans `TENUES` (`skins.js`), puis une ligne dans
  l'énumération `Tenue` de `Coucou.kt`. Si le cadre change dans `tools/coucou.mjs`, reporter la forme dans `Coucou.kt`.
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

Corps d'athlète aux muscles visibles à travers la peau. L'appli l'affiche, ainsi que `apercu-3d.html`, les vignettes et
le contrôle des poses. L'ancien corps (`3d/body.bin`) fournit le squelette et le mannequin des images de muscles.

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
machines guidées : la correspondance exercice → machine est dans `exos3d.js`. Restent dessinés dans `anims3d.js`
et `exos3d.js` : poulies, bancs, barres, haltères et petits accessoires.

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
des consignes et des outils que Claude utilise pour concevoir ou critiquer un écran. L'appli ne le contient pas. C'est le paquet compact du projet, sans hook ; il se refait avec `node tools/pack.mjs` dans un clone de ce dépôt.
Ses scripts demandent Node 22 et Chrome (`CHROME_PATH`) et écrivent dans `.taste-skill/`, ignoré par git.
