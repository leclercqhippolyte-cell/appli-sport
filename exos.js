// Bibliothèque d'exercices. Chaque exercice : id, n (nom), g (groupe), z (zone ciblée), s (zones secondaires),
// need (matériel requis ; un tableau interne = l'un ou l'autre), bw (poids du corps), rg (réglages),
// time (durée en secondes au lieu de répétitions), assist (charge = aide de la machine),
// d (description), how (étapes d'exécution), err (erreur à éviter).
const EXERCISES = [
  {
    id: "dc-barre", n: "Développé couché à la barre", g: "pecs", z: "pec-mil", s: ["delt-ant", "tri-lat"], need: ["barre", "banc-plat"], rg: ["supports", "prise"],
    d: "L'exercice de base pour la force et la masse des pectoraux.",
    how: [
      "Allongez-vous sur le banc, les yeux sous la barre, pieds bien à plat au sol.",
      "Serrez les omoplates et gardez une légère cambrure, fesses sur le banc.",
      "Prise un peu plus large que les épaules : descendez la barre en contrôle jusqu'au bas des pectoraux.",
      "Poussez en expirant, coudes à environ 45° du buste."
    ],
    err: "Rebondir sur la poitrine ou décoller les fesses du banc."
  },
  {
    id: "dc-halteres", n: "Développé couché aux haltères", g: "pecs", z: "pec-mil", s: ["delt-ant", "tri-lat"], need: ["halteres", "banc-plat"], rg: [],
    d: "Plus d'amplitude qu'à la barre, et chaque bras travaille de façon indépendante.",
    how: [
      "Asseyez-vous au bout du banc, haltères sur les cuisses, puis allongez-vous en les ramenant au-dessus de la poitrine.",
      "Omoplates serrées, pieds à plat, paumes vers vos pieds.",
      "Descendez les haltères sur les côtés de la poitrine, coudes à environ 45° du buste.",
      "Poussez en rapprochant légèrement les haltères au-dessus des épaules."
    ],
    err: "Descendre les coudes bien plus bas que le banc : l'épaule est mise en danger."
  },
  {
    id: "dc-smith", n: "Développé couché à la Smith machine", g: "pecs", z: "pec-mil", s: ["delt-ant", "tri-lat"], need: ["smith", "banc-plat"], rg: ["prise", "butee"],
    d: "Trajectoire guidée : pratique pour pousser lourd sans partenaire grâce aux butées de sécurité.",
    how: [
      "Placez le banc pour que la barre descende sur le bas des pectoraux.",
      "Réglez les butées de sécurité juste au-dessus de la poitrine.",
      "Déverrouillez la barre d'un quart de tour et descendez en contrôle.",
      "Poussez, puis reverrouillez la barre en fin de série."
    ],
    err: "Mal placer le banc : la barre arrive sur le cou ou sur le ventre."
  },
  {
    id: "di-barre", n: "Développé incliné à la barre", g: "pecs", z: "pec-haut", s: ["delt-ant", "tri-lat"], need: ["barre", "banc-incl"], rg: ["incl", "supports", "prise"],
    d: "La version barre du développé incliné, pour charger lourd le haut des pectoraux.",
    how: [
      "Réglez le banc entre 30 et 45°, barre sur les supports à hauteur de bras tendus.",
      "Prise un peu plus large que les épaules, omoplates serrées.",
      "Descendez la barre en contrôle jusqu'au haut de la poitrine, sous les clavicules.",
      "Poussez à la verticale en gardant les fesses sur le banc."
    ],
    err: "Faire rebondir la barre sur la poitrine ou cambrer à l'excès pour finir la répétition."
  },
  {
    id: "di-halteres", n: "Développé incliné aux haltères", g: "pecs", z: "pec-haut", s: ["delt-ant", "tri-lat"], need: ["halteres", "banc-incl"], rg: ["incl"],
    d: "Cible le haut des pectoraux, avec une grande amplitude grâce aux haltères.",
    how: [
      "Réglez le banc entre 30 et 45°.",
      "Haltères au-dessus des épaules, paumes vers l'avant, omoplates serrées.",
      "Descendez lentement jusqu'à sentir l'étirement des pectoraux.",
      "Remontez en rapprochant les haltères, sans les cogner."
    ],
    err: "Incliner le banc trop haut : les épaules prennent le relais."
  },
  {
    id: "di-smith", n: "Développé incliné à la Smith machine", g: "pecs", z: "pec-haut", s: ["delt-ant", "tri-lat"], need: ["smith", "banc-incl"], rg: ["incl", "butee"],
    d: "Le haut des pectoraux avec une barre guidée, pour travailler seul en sécurité.",
    how: [
      "Banc incliné à 30°, placé pour que la barre arrive sous les clavicules.",
      "Réglez les butées et déverrouillez la barre.",
      "Descendez jusqu'au haut de la poitrine, coudes légèrement rentrés.",
      "Poussez sans verrouiller brutalement les coudes."
    ],
    err: "Incliner le banc à plus de 45° : ce sont les épaules qui travaillent."
  },
  {
    id: "dd-barre", n: "Développé décliné à la barre", g: "pecs", z: "pec-bas", s: ["tri-lat", "delt-ant"], need: ["barre", "banc-decl"], rg: ["incl", "prise"],
    d: "Le banc décliné place l'effort sur le bas des pectoraux et ménage les épaules.",
    how: [
      "Calez les jambes sous les boudins, tête plus basse que le bassin.",
      "Décrochez la barre bras tendus, avec l'aide d'un partenaire si possible.",
      "Descendez jusqu'au bas des pectoraux, avant-bras verticaux.",
      "Poussez en gardant les omoplates serrées."
    ],
    err: "Rester longtemps tête en bas entre les séries : redressez-vous pour récupérer."
  },
  {
    id: "chest-press", n: "Développé assis à la machine (chest press)", g: "pecs", z: "pec-mil", s: ["delt-ant", "tri-lat"], need: ["chest-press"], rg: ["siege", "dossier"],
    d: "Mouvement guidé et facile à apprendre, parfait pour finir les pectoraux en sécurité.",
    how: [
      "Réglez le siège pour que les poignées soient à hauteur du milieu de la poitrine.",
      "Dos et tête contre le dossier, omoplates serrées.",
      "Poussez jusqu'à avoir les bras presque tendus.",
      "Revenez lentement jusqu'à l'étirement, sans laisser retomber les charges."
    ],
    err: "Décoller les épaules du dossier en fin de poussée."
  },
  {
    id: "dc-convergent", n: "Développé convergent à la machine", g: "pecs", z: "pec-mil", s: ["delt-ant", "tri-lat"], need: ["chest-press-conv"], rg: ["siege", "dossier"],
    d: "Les bras de la machine se rapprochent en fin de poussée, comme avec des haltères : contraction maximale des pectoraux.",
    how: [
      "Réglez le siège pour que les poignées arrivent à hauteur du bas des pectoraux.",
      "Dos et tête contre le dossier, omoplates serrées, pieds à plat.",
      "Poussez en rapprochant les poignées jusqu'à avoir les bras presque tendus.",
      "Revenez lentement jusqu'à sentir l'étirement des pectoraux."
    ],
    err: "Laisser les épaules avancer en fin de poussée : elles doivent rester plaquées au dossier."
  },
  {
    id: "di-machine", n: "Développé incliné à la machine", g: "pecs", z: "pec-haut", s: ["delt-ant", "tri-lat"], need: ["chest-press-incl"], rg: ["siege", "dossier"],
    d: "La version guidée du développé incliné, souvent convergente : le haut des pectoraux sans avoir à stabiliser la charge.",
    how: [
      "Réglez le siège pour que les poignées partent à hauteur du haut des pectoraux.",
      "Dos plaqué au dossier incliné, omoplates serrées, pieds à plat.",
      "Poussez vers le haut et vers l'avant en rapprochant les poignées, sans verrouiller les coudes.",
      "Redescendez lentement jusqu'à ce que les mains reviennent au niveau de la poitrine."
    ],
    err: "Siège trop bas : la poussée part des épaules plutôt que du haut des pectoraux."
  },
  {
    id: "dd-machine", n: "Développé décliné à la machine", g: "pecs", z: "pec-bas", s: ["tri-lat", "delt-ant"], need: ["chest-press-decl"], rg: ["siege"],
    d: "Poussée vers l'avant et vers le bas : elle cible le bas des pectoraux.",
    how: [
      "Réglez le siège pour que les poignées soient à hauteur du bas de la poitrine.",
      "Dos contre le dossier, poitrine sortie.",
      "Poussez vers l'avant et vers le bas jusqu'à avoir les bras presque tendus.",
      "Revenez lentement, coudes un peu plus bas que les épaules."
    ],
    err: "Hausser les épaules pendant la poussée."
  },
  {
    id: "pompes", n: "Pompes", g: "pecs", z: "pec-mil", s: ["tri-lat", "delt-ant", "abdo-haut"], need: [], bw: true, rg: [],
    d: "Le classique au poids du corps, faisable partout.",
    how: [
      "Mains au sol un peu plus larges que les épaules, corps gainé de la tête aux talons.",
      "Descendez la poitrine près du sol, coudes à environ 45° du buste.",
      "Poussez en gardant le bassin aligné."
    ],
    err: "Laisser le bassin s'affaisser ou les fesses monter."
  },
  {
    id: "pompes-surelevees", n: "Pompes pieds surélevés", g: "pecs", z: "pec-haut", s: ["delt-ant", "tri-lat"], need: ["banc-plat"], bw: true, rg: [],
    d: "Pieds sur un banc, corps incliné vers le bas : plus difficile, et davantage de haut des pectoraux.",
    how: [
      "Pieds posés sur le banc, mains au sol sous les épaules.",
      "Corps gainé, regard vers le sol.",
      "Descendez jusqu'à frôler le sol, puis poussez."
    ],
    err: "Creuser le bas du dos."
  },
  {
    id: "dips", n: "Dips buste penché", g: "pecs", z: "pec-bas", s: ["tri-lat", "delt-ant"], need: ["dips"], bw: true, rg: [],
    d: "Exercice au poids du corps pour le bas des pectoraux et les triceps.",
    how: [
      "Bras tendus sur les barres parallèles, buste penché vers l'avant.",
      "Descendez en écartant légèrement les coudes, jusqu'à avoir les bras parallèles au sol.",
      "Remontez en poussant fort, sans verrouiller brutalement les coudes."
    ],
    err: "Descendre trop bas quand les épaules sont sensibles."
  },
  {
    id: "dips-assistes", n: "Dips assistés à la machine", g: "pecs", z: "pec-bas", s: ["tri-lat", "delt-ant"], need: ["assist"], assist: true, rg: ["aide"],
    d: "Le contrepoids de la machine allège le corps : idéal pour apprendre les dips.",
    how: [
      "Choisissez l'aide : plus le contrepoids est lourd, plus c'est facile.",
      "Genoux sur l'appui, bras tendus sur les poignées, buste légèrement penché.",
      "Descendez jusqu'à avoir les bras parallèles au sol.",
      "Remontez sans verrouiller brutalement les coudes."
    ],
    err: "Garder trop d'aide : diminuez-la au fil des séances."
  },
  {
    id: "ecarte-halteres", n: "Écarté couché aux haltères", g: "pecs", z: "pec-mil", s: ["delt-ant"], need: ["halteres", "banc-plat"], rg: [],
    d: "Isolation des pectoraux en étirement, avec des charges modérées.",
    how: [
      "Allongé, haltères au-dessus de la poitrine, paumes face à face.",
      "Gardez les coudes légèrement fléchis et fixes.",
      "Ouvrez les bras en arc de cercle jusqu'à sentir l'étirement.",
      "Refermez en serrant les pectoraux, comme pour enlacer un arbre."
    ],
    err: "Charger trop lourd et transformer l'écarté en développé."
  },
  {
    id: "ecarte-incline", n: "Écarté incliné aux haltères", g: "pecs", z: "pec-haut", s: ["delt-ant"], need: ["halteres", "banc-incl"], rg: ["incl"],
    d: "L'écarté sur banc incliné cible le haut des pectoraux.",
    how: [
      "Banc entre 30 et 45°, haltères au-dessus des épaules, paumes face à face.",
      "Coudes légèrement fléchis et fixes.",
      "Ouvrez lentement jusqu'à l'étirement, haltères à hauteur d'épaules.",
      "Remontez en arc de cercle en contractant le haut des pectoraux."
    ],
    err: "Descendre les haltères plus bas que les épaules."
  },
  {
    id: "pec-deck", n: "Pec deck (butterfly)", g: "pecs", z: "pec-mil", s: ["delt-ant"], need: ["pec-deck"], rg: ["siege", "butee"],
    d: "Isolation guidée du milieu des pectoraux, idéale en fin de séance.",
    how: [
      "Réglez le siège pour que les poignées soient à hauteur de poitrine.",
      "Dos plaqué au dossier, coudes légèrement fléchis.",
      "Rapprochez les bras devant vous et marquez une pause en contraction.",
      "Revenez lentement sans laisser les charges se toucher."
    ],
    err: "Avancer les épaules en fin de mouvement."
  },
  {
    id: "ecarte-poulie", n: "Écarté à la poulie vis-à-vis (de\u00a0haut\u00a0en\u00a0bas)", g: "pecs", z: "pec-bas", s: ["delt-ant"], need: ["vis-a-vis"], rg: ["poulie", "accessoire"],
    d: "Isolation des pectoraux avec une tension constante. Poulies en position haute pour cibler le bas.",
    how: [
      "Poulies en haut, faites un pas en avant, buste légèrement penché.",
      "Bras presque tendus, coudes légèrement fléchis et fixes.",
      "Ramenez les mains vers le bas, devant le bassin, en contractant les pectoraux.",
      "Revenez lentement jusqu'à l'étirement, sans dépasser la ligne des épaules."
    ],
    err: "Plier les coudes pendant le mouvement : l'exercice devient un développé."
  },
  {
    id: "ecarte-poulie-mi", n: "Écarté à la poulie à hauteur de poitrine", g: "pecs", z: "pec-mil", s: ["delt-ant"], need: ["vis-a-vis"], rg: ["poulie", "accessoire"],
    d: "Poulies à hauteur d'épaules : tension constante sur le milieu des pectoraux.",
    how: [
      "Poulies réglées à hauteur d'épaules, un pas en avant.",
      "Bras ouverts, coudes légèrement fléchis, buste fixe.",
      "Ramenez les mains devant la poitrine en serrant les pectoraux.",
      "Revenez lentement jusqu'à ce que les mains soient dans l'alignement des épaules."
    ],
    err: "Laisser les poulies tirer les bras trop loin en arrière."
  },
  {
    id: "ecarte-poulie-basse", n: "Écarté à la poulie basse (de\u00a0bas\u00a0en\u00a0haut)", g: "pecs", z: "pec-haut", s: ["delt-ant"], need: ["vis-a-vis"], rg: ["poulie", "accessoire"],
    d: "Poulies en position basse : les mains montent vers le haut de la poitrine pour cibler le haut des pectoraux.",
    how: [
      "Poulies au plus bas, un pas en avant, buste droit.",
      "Bras le long du corps, paumes vers l'avant, coudes légèrement fléchis.",
      "Montez les mains en arc de cercle jusqu'à hauteur du menton, devant vous.",
      "Redescendez lentement en gardant la tension."
    ],
    err: "Hausser les épaules en fin de mouvement."
  },
  {
    id: "pullover", n: "Pull-over à l'haltère", g: "pecs", z: "pec-mil", s: ["dos-larg", "tri-long"], need: ["halteres", "banc-plat"], rg: [],
    d: "Étire et travaille en même temps les pectoraux et le grand dorsal.",
    how: [
      "Allongé sur le banc, tenez un haltère à deux mains au-dessus de la poitrine.",
      "Coudes légèrement fléchis et fixes.",
      "Descendez l'haltère derrière la tête en arc de cercle jusqu'à l'étirement.",
      "Ramenez-le au-dessus de la poitrine en serrant les pectoraux."
    ],
    err: "Plier les coudes en descendant : ce sont alors les triceps qui travaillent."
  },
  {
    id: "tractions", n: "Tractions", g: "dos", z: "dos-larg", s: ["biceps", "avbras"], need: ["traction"], bw: true, rg: ["prise"],
    d: "Le grand classique pour la largeur du dos.",
    how: [
      "Prise en pronation, un peu plus large que les épaules.",
      "Partez bras tendus, épaules abaissées.",
      "Tirez la poitrine vers la barre, coudes vers les hanches.",
      "Redescendez lentement jusqu'à l'extension complète."
    ],
    err: "Se balancer ou s'arrêter à mi-amplitude."
  },
  {
    id: "tractions-supination", n: "Tractions en supination", g: "dos", z: "dos-larg", s: ["biceps", "avbras"], need: ["traction"], bw: true, rg: ["prise"],
    d: "Paumes vers vous : plus de biceps, et souvent plus facile que les tractions en pronation.",
    how: [
      "Suspendez-vous, mains à largeur d'épaules, paumes vers vous.",
      "Abaissez les épaules et serrez les abdos.",
      "Tirez jusqu'à passer le menton au-dessus de la barre.",
      "Redescendez lentement jusqu'aux bras tendus."
    ],
    err: "Se balancer pour gagner des répétitions."
  },
  {
    id: "tractions-assistees", n: "Tractions assistées à la machine", g: "dos", z: "dos-larg", s: ["biceps", "delt-post"], need: ["assist"], assist: true, rg: ["aide", "prise"],
    d: "Le contrepoids vous aide à monter : la bonne étape pour progresser vers les tractions.",
    how: [
      "Choisissez l'aide : plus le contrepoids est lourd, plus c'est facile.",
      "Genoux sur l'appui, prise large, paumes vers l'avant.",
      "Tirez la poitrine vers la barre en abaissant les coudes.",
      "Redescendez lentement jusqu'aux bras tendus."
    ],
    err: "Garder toujours la même aide : diminuez-la dès que les séries passent facilement."
  },
  {
    id: "tirage-vertical", n: "Tirage vertical prise large", g: "dos", z: "dos-larg", s: ["biceps", "delt-post"], need: ["tirage-vertical"], rg: ["boudins", "prise", "accessoire"],
    d: "Alternative guidée aux tractions, réglable à votre niveau.",
    how: [
      "Cuisses bloquées sous les boudins, prise large en pronation.",
      "Buste légèrement incliné en arrière, poitrine sortie.",
      "Tirez la barre vers le haut de la poitrine en abaissant les coudes.",
      "Remontez lentement en gardant les épaules basses."
    ],
    err: "Tirer derrière la nuque ou avec un grand élan du buste."
  },
  {
    id: "tirage-serre", n: "Tirage vertical prise serrée (triangle)", g: "dos", z: "dos-larg", s: ["biceps", "dos-ep"], need: ["tirage-vertical"], rg: ["boudins", "accessoire"],
    d: "La poignée triangle rapproche les mains et allonge l'amplitude.",
    how: [
      "Accrochez la poignée triangle, cuisses calées sous les boudins.",
      "Buste légèrement penché en arrière, poitrine sortie.",
      "Tirez la poignée vers le haut de la poitrine en serrant les omoplates.",
      "Remontez lentement jusqu'aux bras tendus."
    ],
    err: "Se pencher en arrière à chaque répétition pour tirer avec le poids du corps."
  },
  {
    id: "tirage-convergent", n: "Tirage vertical à la machine convergente", g: "dos", z: "dos-larg", s: ["biceps", "delt-post"], need: ["pulldown-conv"], rg: ["siege", "boudins"],
    d: "Deux poignées indépendantes qui descendent en arc : le grand dorsal travaille sur toute son amplitude.",
    how: [
      "Réglez le siège pour que les cuisses soient bien calées sous les boudins.",
      "Saisissez les poignées bras tendus, poitrine sortie.",
      "Tirez les coudes vers le bas et vers l'arrière jusqu'à ce que les mains arrivent près des épaules.",
      "Remontez lentement jusqu'à l'étirement complet."
    ],
    err: "Tirer avec les bras en arrondissant le dos."
  },
  {
    id: "rowing-haut", n: "Rowing haut à la machine (high row)", g: "dos", z: "dos-larg", s: ["dos-ep", "biceps", "delt-post"], need: ["high-row"], rg: ["siege", "boudins"],
    d: "Tirage de haut en bas et vers l'arrière, entre le tirage vertical et le rowing.",
    how: [
      "Réglez le siège pour que les poignées soient au-dessus de la tête, bras tendus.",
      "Cuisses calées, buste droit, poitrine sortie.",
      "Tirez les coudes vers le bas et vers l'arrière jusqu'à ce que les mains arrivent à hauteur des épaules.",
      "Remontez lentement jusqu'à l'étirement."
    ],
    err: "Basculer le buste en arrière pour finir le mouvement."
  },
  {
    id: "pullover-machine", n: "Pull-over à la machine", g: "dos", z: "dos-larg", s: ["pec-bas", "tri-long"], need: ["pullover-machine"], rg: ["siege"],
    d: "Les bras tournent autour de l'épaule sans plier les coudes : le grand dorsal travaille sans les biceps.",
    how: [
      "Réglez le siège pour que les épaules soient alignées avec l'axe de rotation de la machine.",
      "Coudes contre les appuis, mains posées sur la barre.",
      "Ramenez les bras vers l'avant et vers le bas jusqu'au ventre en poussant avec les coudes.",
      "Remontez lentement les bras au-dessus de la tête."
    ],
    err: "Tirer avec les mains : la poussée vient des coudes."
  },
  {
    id: "tirage-bras-tendus", n: "Tirage bras tendus à la poulie", g: "dos", z: "dos-larg", s: ["tri-long", "abdo-haut"], need: [["poulie", "vis-a-vis"]], rg: ["poulie", "accessoire"],
    d: "Isole le grand dorsal sans les biceps : parfait en échauffement ou en fin de séance.",
    how: [
      "Poulie haute, barre droite ou corde, reculez d'un pas.",
      "Buste légèrement penché, bras presque tendus devant vous.",
      "Abaissez la barre jusqu'aux cuisses en gardant les bras tendus.",
      "Remontez lentement jusqu'à hauteur des yeux."
    ],
    err: "Plier les coudes : le mouvement devient un tirage classique."
  },
  {
    id: "rowing-barre", n: "Rowing barre buste penché", g: "dos", z: "dos-ep", s: ["dos-larg", "delt-post", "biceps"], need: ["barre"], rg: ["prise"],
    d: "Développe l'épaisseur du dos : rhomboïdes, trapèzes et grand dorsal.",
    how: [
      "Pieds largeur de hanches, genoux fléchis, buste penché à environ 45°, dos droit.",
      "Prise en pronation un peu plus large que les épaules.",
      "Tirez la barre vers le nombril en serrant les omoplates.",
      "Redescendez en contrôle sans arrondir le dos."
    ],
    err: "Arrondir le bas du dos ou se redresser pour tricher."
  },
  {
    id: "rowing-yates", n: "Rowing barre prise inversée (Yates)", g: "dos", z: "dos-ep", s: ["dos-larg", "biceps"], need: [["barre", "ez"]], rg: ["prise"],
    d: "Buste plus redressé et paumes vers l'avant : davantage de bas des dorsaux et de biceps.",
    how: [
      "Prise en supination à largeur d'épaules, genoux légèrement fléchis.",
      "Buste penché d'environ 30° vers l'avant, dos plat.",
      "Tirez la barre vers le nombril en ramenant les coudes près du corps.",
      "Redescendez lentement jusqu'aux bras tendus."
    ],
    err: "Utiliser l'élan des jambes et du buste."
  },
  {
    id: "rowing-haltere", n: "Rowing unilatéral à l'haltère", g: "dos", z: "dos-ep", s: ["dos-larg", "delt-post", "biceps"], need: ["halteres", "banc-plat"], rg: [],
    d: "Un bras après l'autre, avec un appui sur le banc pour protéger le dos.",
    how: [
      "Genou et main du même côté sur le banc, dos plat.",
      "L'haltère pend sous l'épaule, bras tendu.",
      "Tirez l'haltère vers la hanche en gardant le coude près du corps.",
      "Redescendez lentement jusqu'à l'étirement."
    ],
    err: "Tourner le buste pour monter l'haltère."
  },
  {
    id: "rowing-tbar", n: "Rowing barre en T", g: "dos", z: "dos-ep", s: ["dos-larg", "delt-post", "biceps"], need: ["tbar"], rg: ["accessoire"],
    d: "Permet de charger lourd sur l'épaisseur du dos avec un buste stable.",
    how: [
      "Pieds de chaque côté de la barre, genoux fléchis, dos plat.",
      "Buste penché à environ 45°, bras tendus.",
      "Tirez la poignée vers le bas de la poitrine en serrant les omoplates.",
      "Redescendez en contrôle sans arrondir le dos."
    ],
    err: "Arrondir le dos, ou se redresser pour finir le mouvement."
  },
  {
    id: "rowing-machine", n: "Rowing assis à la machine", g: "dos", z: "dos-ep", s: ["dos-larg", "delt-post", "biceps"], need: ["row-machine"], rg: ["siege", "appui"],
    d: "La machine guide le mouvement et soutient la poitrine : tout l'effort va dans le dos.",
    how: [
      "Réglez le siège pour que les poignées soient à hauteur du bas de la poitrine.",
      "Poitrine contre l'appui, bras tendus.",
      "Tirez les coudes vers l'arrière en serrant les omoplates.",
      "Revenez lentement sans décoller la poitrine de l'appui."
    ],
    err: "Décoller la poitrine de l'appui pour s'aider du buste."
  },
  {
    id: "rowing-bas", n: "Rowing bas à la machine convergente", g: "dos", z: "dos-ep", s: ["dos-larg", "biceps", "delt-post"], need: ["low-row"], rg: ["siege", "appui"],
    d: "Tirage horizontal vers le bas du ventre : épaisseur du dos et bas des dorsaux.",
    how: [
      "Réglez le siège pour que les poignées soient à hauteur du bas des côtes, poitrine contre l'appui.",
      "Bras tendus, dos droit.",
      "Tirez les coudes vers l'arrière le long du corps en serrant les omoplates.",
      "Revenez lentement en laissant les épaules s'avancer un peu."
    ],
    err: "Décoller la poitrine de l'appui pour s'aider du buste."
  },
  {
    id: "tirage-horizontal", n: "Tirage horizontal à la poulie basse", g: "dos", z: "dos-ep", s: ["dos-larg", "biceps"], need: ["tirage-horizontal"], rg: ["accessoire", "pieds"],
    d: "Rowing assis et guidé pour le milieu du dos.",
    how: [
      "Assis, pieds sur les cale-pieds, genoux légèrement fléchis, dos droit.",
      "Tirez la poignée vers le bas du ventre en serrant les omoplates.",
      "Gardez le buste fixe, sans balancier.",
      "Revenez bras tendus en laissant les omoplates s'écarter."
    ],
    err: "Basculer le buste d'avant en arrière."
  },
  {
    id: "tractions-australiennes", n: "Rowing inversé (tractions australiennes)", g: "dos", z: "dos-ep", s: ["dos-larg", "biceps", "delt-post"], need: [["rack", "smith"]], bw: true, rg: ["supports"],
    d: "Tirage au poids du corps sous une barre basse : facile à doser en changeant l'inclinaison du corps.",
    how: [
      "Barre réglée à hauteur de hanches dans le rack ou la Smith machine.",
      "Allongez-vous dessous, mains un peu plus larges que les épaules, talons au sol.",
      "Corps gainé, tirez la poitrine jusqu'à la barre.",
      "Redescendez lentement jusqu'aux bras tendus."
    ],
    err: "Laisser les hanches tomber : le corps doit rester droit comme une planche."
  },
  {
    id: "sdt", n: "Soulevé de terre", g: "dos", z: "lomb", s: ["fess", "ischios", "traps"], need: ["barre"], rg: ["prise"],
    d: "Mouvement global de force pour toute la chaîne arrière.",
    how: [
      "Barre au-dessus du milieu du pied, pieds largeur de hanches.",
      "Saisissez la barre : dos plat, poitrine sortie, épaules au-dessus de la barre.",
      "Poussez dans le sol en gardant la barre collée aux jambes.",
      "Verrouillez hanches et genoux en haut, puis redescendez en reculant les hanches."
    ],
    err: "Arrondir le dos : baissez la charge si ça arrive."
  },
  {
    id: "extension-lombaires", n: "Extension lombaires au banc à 45°", g: "dos", z: "lomb", s: ["fess", "ischios"], need: ["banc-lomb"], bw: true, rg: ["boudins"],
    d: "Renforce le bas du dos, les fessiers et les ischios.",
    how: [
      "Réglez l'appui pour que le bassin dépasse juste du coussin.",
      "Pieds calés, bras croisés sur la poitrine.",
      "Descendez le buste en gardant le dos plat.",
      "Remontez jusqu'à aligner le buste avec les jambes, sans cambrer davantage."
    ],
    err: "Remonter au-delà de l'alignement en creusant le dos."
  },
  {
    id: "lombaires-machine", n: "Extension du dos à la machine", g: "dos", z: "lomb", s: ["fess", "ischios"], need: ["lombaires-machine"], rg: ["siege", "boudins"],
    d: "Les lombaires travaillent assis, avec une charge réglable et une amplitude contrôlée.",
    how: [
      "Réglez le siège pour que le rouleau soit au milieu du dos, pieds bien calés.",
      "Bras croisés sur la poitrine, buste penché vers l'avant.",
      "Redressez le buste en poussant le rouleau vers l'arrière jusqu'à la verticale.",
      "Revenez lentement vers l'avant."
    ],
    err: "Partir trop loin en arrière : on s'arrête quand le buste est droit."
  },
  {
    id: "superman", n: "Superman au sol", g: "dos", z: "lomb", s: ["fess", "delt-post"], need: [], bw: true, rg: [],
    d: "Renforcement du bas du dos au poids du corps, sans matériel.",
    how: [
      "Allongé sur le ventre, bras tendus devant vous.",
      "Décollez en même temps les bras, la poitrine et les jambes.",
      "Tenez une à deux secondes en serrant les fessiers.",
      "Reposez lentement."
    ],
    err: "Relever la tête vers l'arrière : gardez le regard vers le sol."
  },
  {
    id: "shrug-barre", n: "Shrugs à la barre", g: "dos", z: "traps", s: ["avbras"], need: ["barre"], rg: ["prise"],
    d: "La version barre permet de charger plus lourd sur les trapèzes.",
    how: [
      "Barre tenue devant les cuisses, prise à largeur d'épaules.",
      "Bras tendus, montez les épaules vers les oreilles.",
      "Marquez une pause en haut.",
      "Redescendez en contrôle."
    ],
    err: "Plier les coudes pour tirer : seuls les trapèzes doivent travailler."
  },
  {
    id: "shrug-halteres", n: "Shrugs aux haltères", g: "dos", z: "traps", s: ["avbras"], need: ["halteres"], rg: [],
    d: "Haussements d'épaules pour développer les trapèzes.",
    how: [
      "Debout, un haltère dans chaque main, bras tendus le long du corps.",
      "Montez les épaules le plus haut possible vers les oreilles.",
      "Marquez une pause d'une seconde en haut.",
      "Redescendez lentement."
    ],
    err: "Faire rouler les épaules : le mouvement est vertical."
  },
  {
    id: "dev-militaire-barre", n: "Développé militaire debout à la barre", g: "epaules", z: "delt-ant", s: ["delt-lat", "tri-lat", "traps"], need: ["barre", "rack"], rg: ["supports", "prise"],
    d: "Le grand classique pour la force des épaules, debout et gainé.",
    how: [
      "Barre au niveau des clavicules, prise un peu plus large que les épaules.",
      "Fessiers et abdos serrés, pieds à largeur de hanches.",
      "Poussez la barre à la verticale en reculant légèrement la tête.",
      "Redescendez en contrôle jusqu'au haut de la poitrine."
    ],
    err: "Cambrer fortement le bas du dos pour pousser."
  },
  {
    id: "dev-militaire", n: "Développé militaire assis aux haltères", g: "epaules", z: "delt-ant", s: ["delt-lat", "tri-lat"], need: ["halteres", "banc-incl"], rg: ["incl"],
    d: "Exercice de base pour des épaules fortes, surtout l'avant.",
    how: [
      "Assis, dossier presque vertical, haltères à hauteur d'oreilles.",
      "Paumes vers l'avant, abdos gainés, dos contre le dossier.",
      "Poussez les haltères au-dessus de la tête sans les cogner.",
      "Redescendez lentement jusqu'à hauteur des oreilles."
    ],
    err: "Trop cambrer le bas du dos."
  },
  {
    id: "dev-arnold", n: "Développé Arnold", g: "epaules", z: "delt-ant", s: ["delt-lat", "tri-lat"], need: ["halteres", "banc-incl"], rg: ["incl"],
    d: "Une rotation des poignets pendant la poussée, pour travailler l'épaule sous plusieurs angles.",
    how: [
      "Assis, dossier vertical, haltères devant le visage, paumes vers vous.",
      "Poussez en tournant les poignets pour finir paumes vers l'avant.",
      "Bras presque tendus au-dessus de la tête.",
      "Redescendez en refaisant la rotation inverse."
    ],
    err: "Aller trop vite : la rotation doit rester contrôlée."
  },
  {
    id: "presse-epaules", n: "Développé épaules à la machine", g: "epaules", z: "delt-ant", s: ["delt-lat", "tri-lat"], need: ["shoulder-press"], rg: ["siege"],
    d: "Version guidée du développé militaire, facile à charger en sécurité.",
    how: [
      "Réglez le siège pour que les poignées soient à hauteur d'épaules.",
      "Dos contre le dossier, abdos serrés.",
      "Poussez jusqu'à avoir les bras presque tendus.",
      "Redescendez lentement jusqu'à hauteur d'oreilles."
    ],
    err: "Décoller le bas du dos du dossier."
  },
  {
    id: "dev-smith", n: "Développé épaules à la Smith machine", g: "epaules", z: "delt-ant", s: ["delt-lat", "tri-lat"], need: ["smith", "banc-incl"], rg: ["incl", "butee"],
    d: "Développé assis à la barre guidée : stable et sécurisé grâce aux butées.",
    how: [
      "Banc presque vertical, placé pour que la barre passe devant le visage.",
      "Prise un peu plus large que les épaules, butées réglées.",
      "Descendez la barre jusqu'au menton.",
      "Poussez à la verticale sans verrouiller brutalement."
    ],
    err: "Placer le banc trop loin : la barre descend devant la poitrine."
  },
  {
    id: "elev-lat", n: "Élévations latérales", g: "epaules", z: "delt-lat", s: ["traps"], need: ["halteres"], rg: [],
    d: "L'exercice clé pour élargir les épaules.",
    how: [
      "Debout, haltères le long du corps, coudes légèrement fléchis.",
      "Montez les bras sur les côtés jusqu'à l'horizontale, coudes devant les mains.",
      "Marquez une seconde de pause en haut, puis redescendez lentement."
    ],
    err: "Hausser les épaules ou s'aider de l'élan du corps."
  },
  {
    id: "elev-lat-machine", n: "Élévations latérales à la machine", g: "epaules", z: "delt-lat", s: ["traps"], need: ["elev-lat-machine"], rg: ["siege"],
    d: "Le côté de l'épaule isolé avec une tension constante, sans balancer le buste.",
    how: [
      "Réglez le siège pour que les épaules soient alignées avec l'axe des bras de la machine.",
      "Avant-bras ou coudes contre les appuis, buste droit.",
      "Montez les coudes sur les côtés jusqu'à la hauteur des épaules.",
      "Redescendez lentement sans laisser les charges se toucher."
    ],
    err: "Hausser les épaules : ce sont alors les trapèzes qui travaillent."
  },
  {
    id: "elev-lat-poulie", n: "Élévation latérale à la poulie", g: "epaules", z: "delt-lat", s: ["traps"], need: [["poulie", "vis-a-vis"]], rg: ["poulie", "accessoire"],
    d: "La poulie garde l'épaule sous tension sur toute l'amplitude.",
    how: [
      "Poulie basse, poignée dans la main opposée à la poulie.",
      "Bras devant le bassin, coude légèrement fléchi.",
      "Montez le bras sur le côté jusqu'à hauteur d'épaule.",
      "Redescendez lentement."
    ],
    err: "Pencher le buste pour aider le bras à monter."
  },
  {
    id: "elev-front", n: "Élévations frontales aux haltères", g: "epaules", z: "delt-ant", s: ["delt-lat", "pec-haut"], need: ["halteres"], rg: [],
    d: "Isole l'avant de l'épaule.",
    how: [
      "Debout, haltères devant les cuisses, paumes vers vous.",
      "Montez un bras tendu devant vous jusqu'à hauteur d'épaule.",
      "Redescendez lentement et alternez les bras.",
      "Gardez le buste immobile."
    ],
    err: "Balancer le buste pour monter les haltères."
  },
  {
    id: "tirage-menton", n: "Rowing menton", g: "epaules", z: "delt-lat", s: ["traps", "biceps"], need: [["ez", "barre"]], rg: ["prise"],
    d: "Développe le côté des épaules et les trapèzes.",
    how: [
      "Barre devant les cuisses, prise à largeur d'épaules (pas plus serrée).",
      "Tirez la barre le long du corps en montant les coudes.",
      "Arrêtez quand les coudes arrivent à hauteur des épaules.",
      "Redescendez en contrôle."
    ],
    err: "Prise trop serrée ou barre montée trop haut : l'épaule se coince."
  },
  {
    id: "oiseau-halteres", n: "Oiseau buste penché aux haltères", g: "epaules", z: "delt-post", s: ["dos-ep", "traps"], need: ["halteres"], rg: [],
    d: "Isole l'arrière des épaules, souvent oublié.",
    how: [
      "Buste penché presque à l'horizontale, dos plat, genoux légèrement fléchis.",
      "Haltères sous les épaules, coudes légèrement fléchis.",
      "Écartez les bras sur les côtés jusqu'à hauteur d'épaules.",
      "Redescendez lentement."
    ],
    err: "Serrer d'abord les omoplates : ce sont les épaules qui doivent ouvrir les bras."
  },
  {
    id: "oiseau-machine", n: "Oiseau à la machine", g: "epaules", z: "delt-post", s: ["dos-ep", "traps"], need: ["pec-deck"], rg: ["siege", "butee"],
    d: "Cible l'arrière des épaules, souvent négligé.",
    how: [
      "Assis face au dossier, poignées à hauteur d'épaules.",
      "Bras presque tendus, ouvrez-les vers l'arrière jusqu'à l'alignement avec le corps.",
      "Revenez lentement sans laisser les charges se toucher."
    ],
    err: "Serrer fort les omoplates : le travail passe alors au dos."
  },
  {
    id: "oiseau-poulie", n: "Oiseau à la poulie vis-à-vis", g: "epaules", z: "delt-post", s: ["dos-ep", "traps"], need: ["vis-a-vis"], rg: ["poulie"],
    d: "Câbles croisés à hauteur d'épaules : tension continue sur l'arrière des épaules.",
    how: [
      "Poulies à hauteur d'épaules, câbles croisés devant vous.",
      "Bras tendus devant la poitrine.",
      "Écartez les bras en arrière jusqu'à les aligner avec les épaules.",
      "Revenez lentement."
    ],
    err: "Tirer avec les bras pliés : gardez-les presque tendus."
  },
  {
    id: "face-pull", n: "Face pull", g: "epaules", z: "delt-post", s: ["traps", "dos-ep"], need: [["poulie", "vis-a-vis"]], rg: ["poulie", "accessoire"],
    d: "Renforce l'arrière des épaules et protège les articulations.",
    how: [
      "Corde à hauteur du visage, prise en pronation, un pas en arrière.",
      "Tirez la corde vers le front en écartant les mains.",
      "Finissez coudes hauts, mains de chaque côté de la tête.",
      "Revenez lentement, bras tendus."
    ],
    err: "Tirer vers le cou avec les coudes bas."
  },
  {
    id: "curl-barre", n: "Curl à la barre", g: "biceps", z: "biceps", s: ["avbras"], need: [["ez", "barre"]], rg: ["prise"],
    d: "L'exercice de base pour le volume des biceps.",
    how: [
      "Debout, prise en supination largeur d'épaules, coudes collés au corps.",
      "Montez la barre en fléchissant les coudes, sans les avancer.",
      "Contractez en haut, puis redescendez lentement jusqu'à l'extension."
    ],
    err: "Balancer le buste pour monter la charge."
  },
  {
    id: "curl-halteres", n: "Curl alterné aux haltères", g: "biceps", z: "biceps", s: ["avbras"], need: ["halteres"], rg: [],
    d: "Un bras après l'autre, avec rotation du poignet pour bien contracter le biceps.",
    how: [
      "Debout, haltères le long du corps, paumes vers les cuisses.",
      "Montez un haltère en tournant la paume vers le haut.",
      "Coude fixe le long du buste.",
      "Redescendez lentement et alternez."
    ],
    err: "Avancer le coude ou balancer le buste."
  },
  {
    id: "curl-marteau", n: "Curl marteau", g: "biceps", z: "avbras", s: ["biceps"], need: ["halteres"], rg: [],
    d: "Prise neutre : travaille le brachial et l'avant-bras, pour des bras plus épais.",
    how: [
      "Debout, haltères le long du corps, paumes face à face.",
      "Montez en gardant la prise neutre et les coudes fixes.",
      "Redescendez lentement, un bras après l'autre ou les deux ensemble."
    ],
    err: "Faire tourner les poignets."
  },
  {
    id: "curl-incline", n: "Curl incliné aux haltères", g: "biceps", z: "biceps", s: ["avbras"], need: ["halteres", "banc-incl"], rg: ["incl"],
    d: "La position inclinée étire le chef long du biceps.",
    how: [
      "Banc incliné entre 45 et 60°, bras pendants derrière le buste.",
      "Montez les haltères en supination sans avancer les coudes.",
      "Redescendez jusqu'à l'extension complète."
    ],
    err: "Décoller le dos du banc."
  },
  {
    id: "curl-pupitre", n: "Curl au pupitre", g: "biceps", z: "biceps", s: ["avbras"], need: [["ez", "barre"],"pupitre"], rg: ["siege"],
    d: "Les bras posés sur le pupitre empêchent de tricher : isolation stricte du biceps.",
    how: [
      "Réglez le siège pour que les aisselles touchent le haut du pupitre.",
      "Bras à plat sur le coussin, barre en supination.",
      "Montez la barre sans décoller les coudes.",
      "Redescendez lentement jusqu'à avoir les bras presque tendus."
    ],
    err: "Tendre brutalement les bras en bas : risque pour le tendon."
  },
  {
    id: "curl-machine", n: "Curl à la machine", g: "biceps", z: "biceps", s: ["avbras"], need: ["curl-machine"], rg: ["siege"],
    d: "Bras calés sur le pupitre de la machine : les biceps travaillent sans tricher.",
    how: [
      "Réglez le siège pour que l'arrière des bras repose à plat sur le pupitre, coudes alignés avec l'axe.",
      "Saisissez les poignées bras presque tendus.",
      "Montez les poignées vers les épaules en gardant les coudes sur l'appui.",
      "Redescendez lentement sans verrouiller les coudes."
    ],
    err: "Décoller les coudes ou le buste pour monter la charge."
  },
  {
    id: "curl-concentre", n: "Curl concentré", g: "biceps", z: "biceps", s: ["avbras"], need: ["halteres", "banc-plat"], rg: [],
    d: "Assis, coude calé contre la cuisse : la meilleure contraction du biceps.",
    how: [
      "Assis au bout du banc, jambes écartées.",
      "Coude calé contre l'intérieur de la cuisse, bras tendu.",
      "Montez l'haltère vers l'épaule en tournant la paume vers vous.",
      "Redescendez lentement."
    ],
    err: "Bouger l'épaule pour aider le mouvement."
  },
  {
    id: "curl-poulie", n: "Curl à la poulie basse", g: "biceps", z: "biceps", s: ["avbras"], need: [["poulie", "vis-a-vis"]], rg: ["poulie", "accessoire"],
    d: "Tension constante sur le biceps, même en haut du mouvement.",
    how: [
      "Poulie basse, barre droite ou EZ, un pas en arrière.",
      "Coudes le long du corps, paumes vers le haut.",
      "Montez la barre vers les épaules.",
      "Redescendez lentement sans tendre brutalement les bras."
    ],
    err: "Se pencher en arrière pour s'aider."
  },
  {
    id: "curl-poulie-haute", n: "Curl à la poulie haute (double biceps)", g: "biceps", z: "biceps", s: ["avbras"], need: ["vis-a-vis"], rg: ["poulie"],
    d: "Bras écartés à l'horizontale, comme la pose de culturiste : contraction maximale.",
    how: [
      "Poulies hautes, une poignée dans chaque main, au centre du vis-à-vis.",
      "Bras tendus sur les côtés, à hauteur d'épaules.",
      "Pliez les coudes pour amener les mains vers les oreilles.",
      "Revenez lentement en gardant les coudes à hauteur d'épaules."
    ],
    err: "Laisser descendre les coudes pendant le mouvement."
  },
  {
    id: "curl-inverse", n: "Curl inversé", g: "biceps", z: "avbras", s: ["biceps"], need: [["ez", "barre"]], rg: ["prise"],
    d: "Paumes vers le bas : travaille le brachial et les avant-bras.",
    how: [
      "Prise en pronation à largeur d'épaules.",
      "Coudes fixes le long du corps.",
      "Montez la barre vers les épaules, poignets alignés.",
      "Redescendez lentement."
    ],
    err: "Casser les poignets vers le bas."
  },
  {
    id: "curl-poignets", n: "Flexion des poignets", g: "biceps", z: "avbras", s: [], need: [["barre", "halteres"],"banc-plat"], rg: [],
    d: "Renforce les avant-bras et la poigne.",
    how: [
      "Assis, avant-bras posés sur les cuisses ou le banc, poignets dans le vide.",
      "Paumes vers le haut, laissez la barre descendre dans les doigts.",
      "Enroulez les poignets vers le haut.",
      "Redescendez lentement."
    ],
    err: "Soulever les avant-bras : seuls les poignets bougent."
  },
  {
    id: "dc-serre", n: "Développé couché prise serrée", g: "triceps", z: "tri-lat", s: ["pec-mil", "delt-ant"], need: ["barre", "banc-plat"], rg: ["supports", "prise"],
    d: "Le développé couché mains rapprochées : excellent pour la force des triceps.",
    how: [
      "Prise à largeur d'épaules, pas plus serrée.",
      "Coudes près du corps pendant la descente.",
      "Touchez le bas de la poitrine.",
      "Poussez en gardant les coudes rentrés."
    ],
    err: "Mains trop rapprochées : les poignets souffrent."
  },
  {
    id: "dips-triceps", n: "Dips buste droit (triceps)", g: "triceps", z: "tri-lat", s: ["pec-bas", "delt-ant"], need: ["dips"], bw: true, rg: [],
    d: "Buste vertical et coudes serrés pour cibler les triceps.",
    how: [
      "Bras tendus sur les barres, buste droit.",
      "Coudes serrés près du corps.",
      "Descendez jusqu'à avoir les coudes à 90°.",
      "Remontez jusqu'aux bras tendus."
    ],
    err: "Pencher le buste en avant : les pectoraux prennent le relais."
  },
  {
    id: "dips-machine", n: "Dips assis à la machine", g: "triceps", z: "tri-lat", s: ["pec-bas", "delt-ant"], need: ["dips-machine"], rg: ["siege"],
    d: "Le mouvement des dips, assis et avec une charge réglable.",
    how: [
      "Réglez le siège pour que les poignées soient à hauteur du bas des côtes.",
      "Dos contre le dossier, coudes dirigés vers l'arrière.",
      "Poussez les poignées vers le bas jusqu'à avoir les bras tendus le long du corps.",
      "Remontez lentement jusqu'à ce que les coudes forment un angle droit."
    ],
    err: "Écarter les coudes sur les côtés."
  },
  {
    id: "dips-banc", n: "Dips entre deux bancs", g: "triceps", z: "tri-lat", s: ["delt-ant"], need: ["banc-plat"], bw: true, rg: [],
    d: "Version accessible des dips, mains sur un banc.",
    how: [
      "Mains au bord du banc derrière vous, doigts vers l'avant.",
      "Jambes tendues devant, talons au sol ou sur un second banc.",
      "Descendez le bassin en pliant les coudes jusqu'à 90°.",
      "Remontez en poussant sur les paumes."
    ],
    err: "Descendre trop bas : l'avant de l'épaule est en tension."
  },
  {
    id: "pompes-serrees", n: "Pompes prise serrée", g: "triceps", z: "tri-lat", s: ["pec-mil", "delt-ant"], need: [], bw: true, rg: [],
    d: "Mains rapprochées sous la poitrine : les triceps travaillent davantage.",
    how: [
      "Mains rapprochées sous la poitrine, index et pouces formant un losange.",
      "Corps gainé, coudes qui frôlent le buste.",
      "Descendez la poitrine vers les mains.",
      "Poussez jusqu'aux bras tendus."
    ],
    err: "Écarter les coudes vers l'extérieur."
  },
  {
    id: "barre-front", n: "Barre au front", g: "triceps", z: "tri-long", s: ["tri-lat"], need: [["ez", "barre"],"banc-plat"], rg: ["prise"],
    d: "Isolation des triceps allongé : le chef long travaille en étirement.",
    how: [
      "Allongé sur un banc plat, barre (idéalement EZ) tenue bras tendus au-dessus du front.",
      "Fléchissez les coudes pour descendre la barre vers le front, coudes pointés vers le plafond.",
      "Remontez en tendant les bras sans bouger les coudes."
    ],
    err: "Écarter les coudes ou descendre trop vite."
  },
  {
    id: "ext-couchee-halteres", n: "Extension couchée aux haltères", g: "triceps", z: "tri-long", s: ["tri-lat"], need: ["halteres", "banc-plat"], rg: [],
    d: "Comme la barre au front, avec un haltère dans chaque main pour laisser les poignets libres.",
    how: [
      "Allongé, haltères au-dessus des épaules, paumes face à face.",
      "Bras fixes, descendez les haltères de chaque côté de la tête.",
      "Tendez les bras sans bouger les coudes.",
      "Contrôlez la descente."
    ],
    err: "Écarter les coudes."
  },
  {
    id: "ext-nuque", n: "Extension nuque à l'haltère", g: "triceps", z: "tri-long", s: ["tri-lat"], need: ["halteres"], rg: [],
    d: "Bras au-dessus de la tête : étire et cible le chef long du triceps.",
    how: [
      "Assis ou debout, un haltère tenu à deux mains au-dessus de la tête.",
      "Descendez l'haltère derrière la nuque, coudes pointés vers le haut.",
      "Remontez en tendant les bras."
    ],
    err: "Écarter les coudes vers l'extérieur."
  },
  {
    id: "ext-poulie", n: "Extension triceps à la poulie haute (barre)", g: "triceps", z: "tri-lat", s: ["tri-long"], need: [["poulie", "vis-a-vis"]], rg: ["poulie", "accessoire"],
    d: "Isolation simple et efficace des triceps.",
    how: [
      "Face à la poulie, barre ou corde en main, coudes collés au corps.",
      "Poussez vers le bas jusqu'à l'extension complète des bras.",
      "Remontez lentement jusqu'à ce que les avant-bras dépassent l'horizontale."
    ],
    err: "Décoller les coudes du buste."
  },
  {
    id: "ext-corde", n: "Extension triceps à la corde", g: "triceps", z: "tri-lat", s: ["tri-long"], need: [["poulie", "vis-a-vis"]], rg: ["poulie"],
    d: "La corde permet d'écarter les mains en bas pour une contraction complète.",
    how: [
      "Poulie haute avec la corde, buste légèrement penché.",
      "Coudes collés au corps, avant-bras à l'horizontale.",
      "Poussez vers le bas en écartant les mains en fin de mouvement.",
      "Remontez lentement jusqu'à l'horizontale."
    ],
    err: "Décoller les coudes du corps."
  },
  {
    id: "ext-triceps-machine", n: "Extension des triceps à la machine", g: "triceps", z: "tri-lat", s: ["tri-long"], need: ["triceps-machine"], rg: ["siege"],
    d: "Coudes calés sur l'appui, seuls les avant-bras bougent : les triceps travaillent isolés.",
    how: [
      "Réglez le siège pour que les coudes soient alignés avec l'axe de la machine.",
      "Arrière des bras sur l'appui, poignées près des épaules.",
      "Tendez les bras en poussant les poignées vers le bas et vers l'avant.",
      "Revenez lentement jusqu'à ce que les avant-bras touchent presque les bras."
    ],
    err: "Décoller les coudes de l'appui."
  },
  {
    id: "ext-poulie-nuque", n: "Extension au-dessus de la tête à la poulie", g: "triceps", z: "tri-long", s: ["tri-lat"], need: [["poulie", "vis-a-vis"]], rg: ["poulie", "accessoire"],
    d: "Bras au-dessus de la tête : le chef long du triceps est étiré et bien sollicité.",
    how: [
      "Dos à la poulie, corde au-dessus de la tête, un pied en avant.",
      "Buste penché, coudes près de la tête et pointés vers l'avant.",
      "Tendez les bras vers l'avant et le haut.",
      "Revenez lentement derrière la tête."
    ],
    err: "Écarter les coudes."
  },
  {
    id: "kickback", n: "Kickback à l'haltère", g: "triceps", z: "tri-lat", s: ["tri-long"], need: ["halteres", "banc-plat"], rg: [],
    d: "Isolation du triceps buste penché, bras parallèle au sol.",
    how: [
      "Genou et main en appui sur le banc, dos plat.",
      "Bras collé au buste et parallèle au sol, coude plié à 90°.",
      "Tendez l'avant-bras vers l'arrière.",
      "Revenez lentement à 90°."
    ],
    err: "Laisser le coude descendre pendant l'extension."
  },
  {
    id: "squat", n: "Squat à la barre", g: "quads", z: "quads", s: ["fess", "ischios", "lomb"], need: ["barre", "rack"], rg: ["supports", "pieds"],
    d: "Le mouvement roi pour les jambes et les fessiers.",
    how: [
      "Barre sur les trapèzes, pieds largeur d'épaules, pointes légèrement ouvertes.",
      "Gainez les abdos, inspirez, puis descendez en poussant les hanches en arrière.",
      "Genoux dans l'axe des pieds, descendez au moins jusqu'à la parallèle.",
      "Remontez en poussant dans le sol, dos droit."
    ],
    err: "Laisser les genoux rentrer vers l'intérieur."
  },
  {
    id: "front-squat", n: "Squat avant (front squat)", g: "quads", z: "quads", s: ["fess", "abdo-haut"], need: ["barre", "rack"], rg: ["supports", "pieds"],
    d: "Barre devant les épaules : buste plus droit et quadriceps davantage sollicités.",
    how: [
      "Barre posée sur l'avant des épaules, coudes hauts.",
      "Pieds à largeur d'épaules, pointes légèrement ouvertes.",
      "Descendez en gardant le buste droit et les coudes hauts.",
      "Remontez en poussant dans le sol."
    ],
    err: "Laisser tomber les coudes : la barre glisse vers l'avant."
  },
  {
    id: "squat-smith", n: "Squat à la Smith machine", g: "quads", z: "quads", s: ["fess", "ischios"], need: ["smith"], rg: ["butee", "pieds"],
    d: "Trajectoire guidée pour se concentrer sur les jambes en sécurité.",
    how: [
      "Barre sur le haut du dos, pieds légèrement en avant de la barre.",
      "Déverrouillez la barre, buste droit.",
      "Descendez jusqu'aux cuisses parallèles au sol.",
      "Remontez, puis reverrouillez en fin de série."
    ],
    err: "Pieds sous la barre : les genoux partent trop loin en avant."
  },
  {
    id: "squat-goblet", n: "Goblet squat", g: "quads", z: "quads", s: ["fess", "adduct"], need: [["halteres", "kettlebell"]], rg: [],
    d: "Charge tenue contre la poitrine : le squat le plus simple à apprendre.",
    how: [
      "Tenez un haltère ou un kettlebell contre la poitrine.",
      "Pieds un peu plus larges que les épaules.",
      "Descendez entre les genoux en gardant le buste droit.",
      "Remontez en poussant dans les talons."
    ],
    err: "Laisser les genoux rentrer vers l'intérieur."
  },
  {
    id: "hack-squat", n: "Hack squat", g: "quads", z: "quads", s: ["fess"], need: ["hack"], rg: ["epaules", "pieds"],
    d: "Dos calé contre le dossier : on charge lourd les quadriceps sans solliciter le dos.",
    how: [
      "Dos et épaules contre les appuis, pieds au milieu du plateau.",
      "Déverrouillez les sécurités.",
      "Descendez jusqu'à avoir les genoux à 90° au moins.",
      "Remontez sans verrouiller complètement les genoux."
    ],
    err: "Décoller les talons du plateau."
  },
  {
    id: "pendulum-squat", n: "Pendulum squat", g: "quads", z: "quads", s: ["fess"], need: ["pendulum"], rg: ["epaules", "pieds"],
    d: "Le chariot suit un arc de cercle : une descente profonde qui charge les quadriceps en épargnant le dos.",
    how: [
      "Épaules sous les appuis, dos contre le dossier, pieds au milieu de la plateforme.",
      "Déverrouillez la sécurité.",
      "Descendez en pliant les genoux aussi bas que possible, genoux dans l'axe des pieds.",
      "Remontez en poussant sur toute la plante des pieds."
    ],
    err: "Décoller les talons en bas du mouvement."
  },
  {
    id: "presse", n: "Presse à cuisses", g: "quads", z: "quads", s: ["fess"], need: ["presse"], rg: ["dossier", "pieds"],
    d: "Travail lourd des cuisses, en sécurité.",
    how: [
      "Dos et bassin bien plaqués, pieds largeur de hanches au milieu de la plateforme.",
      "Déverrouillez, puis descendez jusqu'à environ 90° aux genoux.",
      "Poussez avec les talons sans verrouiller les genoux en haut."
    ],
    err: "Décoller le bassin du siège en bas du mouvement."
  },
  {
    id: "presse-horizontale", n: "Presse à cuisses horizontale", g: "quads", z: "quads", s: ["fess", "ischios"], need: ["presse-horiz"], rg: ["dossier", "pieds"],
    d: "Presse assise : le siège ou la plateforme coulisse à l'horizontale, plus douce pour le dos.",
    how: [
      "Réglez le dossier pour que les genoux soient pliés à environ 90° au départ.",
      "Pieds à plat sur la plateforme, largeur de hanches, bas du dos contre le dossier.",
      "Poussez jusqu'à avoir les jambes presque tendues.",
      "Revenez lentement sans décoller le bassin."
    ],
    err: "Verrouiller les genoux en fin de poussée."
  },
  {
    id: "fentes", n: "Fentes avant aux haltères", g: "quads", z: "quads", s: ["fess", "ischios"], need: ["halteres"], rg: [],
    d: "Une jambe après l'autre : équilibre, quadriceps et fessiers.",
    how: [
      "Debout, un haltère dans chaque main.",
      "Faites un grand pas en avant.",
      "Descendez jusqu'à ce que le genou arrière frôle le sol.",
      "Repoussez sur la jambe avant pour revenir."
    ],
    err: "Faire un pas trop court : le genou avant dépasse largement la pointe du pied."
  },
  {
    id: "fentes-marchees", n: "Fentes marchées", g: "quads", z: "quads", s: ["fess", "ischios"], need: ["halteres"], rg: [],
    d: "Les fentes en avançant, pas après pas.",
    how: [
      "Haltères en main, faites un grand pas en avant.",
      "Descendez le genou arrière près du sol.",
      "Poussez sur la jambe avant et enchaînez avec l'autre jambe.",
      "Gardez le buste droit tout du long."
    ],
    err: "Regarder ses pieds : le dos s'arrondit."
  },
  {
    id: "squat-bulgare", n: "Squat bulgare", g: "quads", z: "quads", s: ["fess", "adduct"], need: ["halteres", "banc-plat"], rg: ["pieds"],
    d: "Fente avec le pied arrière sur un banc : très efficace pour les quadriceps et les fessiers.",
    how: [
      "Dos au banc, posez le dessus du pied arrière dessus.",
      "Pied avant assez loin pour garder le genou au-dessus de la cheville.",
      "Descendez à la verticale jusqu'à avoir la cuisse avant parallèle au sol.",
      "Remontez en poussant sur le talon avant."
    ],
    err: "Placer le pied avant trop près du banc."
  },
  {
    id: "step-up", n: "Montées sur banc", g: "quads", z: "quads", s: ["fess"], need: ["halteres", "banc-plat"], rg: [],
    d: "Monter sur un banc une jambe à la fois : simple et fonctionnel.",
    how: [
      "Face au banc, posez un pied entier dessus.",
      "Montez en poussant sur ce pied, sans élan de la jambe arrière.",
      "Tenez-vous droit sur le banc.",
      "Redescendez en contrôle."
    ],
    err: "Pousser avec la jambe restée au sol."
  },
  {
    id: "leg-ext", n: "Leg extension", g: "quads", z: "quads", s: [], need: ["leg-ext"], rg: ["dossier", "boudins"],
    d: "Isolation des quadriceps.",
    how: [
      "Réglez le dossier pour aligner les genoux avec l'axe de la machine.",
      "Tendez les jambes jusqu'en haut et marquez une pause.",
      "Redescendez lentement."
    ],
    err: "Donner des à-coups."
  },
  {
    id: "sdt-roumain", n: "Soulevé de terre roumain", g: "ischios", z: "ischios", s: ["fess", "lomb"], need: ["barre"], rg: ["prise"],
    d: "Étire et renforce les ischio-jambiers et les fessiers.",
    how: [
      "Debout, barre en mains, genoux légèrement fléchis et fixes.",
      "Descendez la barre le long des cuisses en reculant les hanches, dos plat.",
      "Arrêtez-vous quand l'arrière des cuisses est bien étiré.",
      "Remontez en poussant les hanches vers l'avant."
    ],
    err: "Arrondir le dos pour descendre plus bas."
  },
  {
    id: "sdt-roumain-halteres", n: "Soulevé de terre roumain aux haltères", g: "ischios", z: "ischios", s: ["fess", "lomb"], need: ["halteres"], rg: [],
    d: "Le roumain avec des haltères, plus facile à placer et à doser.",
    how: [
      "Haltères devant les cuisses, genoux légèrement fléchis.",
      "Poussez les hanches en arrière en glissant les haltères le long des jambes.",
      "Descendez jusqu'au milieu des tibias, dos plat.",
      "Remontez en serrant les fessiers."
    ],
    err: "Plier les genoux comme pour un squat."
  },
  {
    id: "sdt-jambes-tendues", n: "Soulevé de terre jambes tendues", g: "ischios", z: "ischios", s: ["lomb", "fess"], need: ["barre"], rg: ["prise"],
    d: "Jambes presque tendues : étirement maximal des ischios.",
    how: [
      "Debout, barre devant les cuisses, genoux à peine fléchis.",
      "Descendez la barre en poussant les hanches en arrière, dos plat.",
      "Allez jusqu'à l'étirement sans arrondir le dos.",
      "Remontez en serrant les fessiers."
    ],
    err: "Arrondir le dos pour descendre plus bas."
  },
  {
    id: "good-morning", n: "Good morning", g: "ischios", z: "ischios", s: ["lomb", "fess"], need: ["barre", "rack"], rg: ["supports"],
    d: "Barre sur le dos, flexion des hanches : ischios et lombaires.",
    how: [
      "Barre sur le haut du dos comme pour un squat, genoux légèrement fléchis.",
      "Poussez les hanches en arrière en penchant le buste, dos plat.",
      "Descendez jusqu'à un buste presque horizontal ou jusqu'à l'étirement.",
      "Remontez en serrant les fessiers."
    ],
    err: "Charger trop lourd : commencez léger."
  },
  {
    id: "leg-curl", n: "Leg curl allongé", g: "ischios", z: "ischios", s: ["mollets"], need: ["leg-curl"], rg: ["boudins"],
    d: "Isolation des ischio-jambiers.",
    how: [
      "Allongé sur le ventre, boudin juste au-dessus des talons.",
      "Fléchissez les jambes en gardant le bassin collé au banc.",
      "Redescendez lentement sans laisser retomber la charge."
    ],
    err: "Décoller les hanches."
  },
  {
    id: "leg-curl-assis", n: "Leg curl assis", g: "ischios", z: "ischios", s: ["mollets"], need: ["leg-curl-assis"], rg: ["dossier", "boudins"],
    d: "La version assise du leg curl : les ischios travaillent en position étirée.",
    how: [
      "Réglez le dossier pour aligner le genou avec l'axe de la machine.",
      "Boudin du bas au-dessus des talons, boudin du haut sur les cuisses.",
      "Ramenez les talons sous le siège.",
      "Remontez lentement."
    ],
    err: "Décoller les cuisses du siège."
  },
  {
    id: "leg-curl-debout", n: "Leg curl debout", g: "ischios", z: "ischios", s: ["mollets"], need: ["leg-curl-debout"], rg: ["boudins"],
    d: "Une jambe à la fois, debout : les ischio-jambiers travaillent sans que le bassin bouge.",
    how: [
      "Cuisse contre l'appui, rouleau juste au-dessus du talon.",
      "Mains sur les poignées, buste droit.",
      "Ramenez le talon vers les fessiers sans décoller la cuisse.",
      "Redescendez lentement."
    ],
    err: "Monter la hanche pour finir le mouvement."
  },
  {
    id: "hip-thrust", n: "Hip thrust", g: "fessiers", z: "fess", s: ["ischios"], need: ["barre", "banc-plat"], rg: [],
    d: "Le meilleur exercice pour charger lourd les fessiers.",
    how: [
      "Haut du dos contre le banc, barre sur les hanches avec une mousse.",
      "Pieds à plat, largeur de hanches, genoux à 90° en haut du mouvement.",
      "Montez les hanches en serrant les fessiers, menton rentré.",
      "Redescendez en contrôle."
    ],
    err: "Cambrer le bas du dos au lieu de serrer les fessiers."
  },
  {
    id: "hip-thrust-machine", n: "Hip thrust à la machine", g: "fessiers", z: "fess", s: ["ischios"], need: ["hip-thrust-machine"], rg: ["siege"],
    d: "Le hip thrust sans barre à installer : la ceinture ou le coussin appuie sur le bassin.",
    how: [
      "Haut du dos contre l'appui, coussin ou ceinture sur le bassin.",
      "Pieds à plat, tibias verticaux en haut du mouvement.",
      "Montez le bassin en serrant les fessiers jusqu'à l'alignement épaules-genoux.",
      "Redescendez lentement."
    ],
    err: "Cambrer le bas du dos en haut au lieu de serrer les fessiers."
  },
  {
    id: "pont-fessier", n: "Pont fessier au sol", g: "fessiers", z: "fess", s: ["ischios"], need: [], bw: true, rg: [],
    d: "Au poids du corps ou avec un disque : l'exercice de base des fessiers.",
    how: [
      "Allongé sur le dos, genoux pliés, pieds à plat.",
      "Montez le bassin en poussant dans les talons.",
      "Serrez les fessiers une seconde en haut, corps aligné des épaules aux genoux.",
      "Redescendez sans poser complètement les fesses."
    ],
    err: "Cambrer le bas du dos au lieu de serrer les fessiers."
  },
  {
    id: "sdt-sumo", n: "Soulevé de terre sumo", g: "fessiers", z: "fess", s: ["quads", "adduct", "lomb"], need: ["barre"], rg: ["prise", "pieds"],
    d: "Pieds très écartés : plus de fessiers et d'adducteurs, et un dos plus droit.",
    how: [
      "Pieds très écartés, pointes ouvertes, barre contre les tibias.",
      "Mains à l'intérieur des genoux, dos plat, poitrine sortie.",
      "Poussez dans le sol en écartant les genoux.",
      "Verrouillez en serrant les fessiers, puis redescendez en contrôle."
    ],
    err: "Laisser les genoux rentrer vers l'intérieur."
  },
  {
    id: "kb-swing", n: "Swing au kettlebell", g: "fessiers", z: "fess", s: ["ischios", "lomb"], need: ["kettlebell"], rg: [],
    d: "Mouvement explosif des hanches : fessiers, ischios et cardio.",
    how: [
      "Pieds un peu plus écartés que les épaules, kettlebell à deux mains.",
      "Envoyez le kettlebell entre les jambes en poussant les hanches en arrière.",
      "Projetez les hanches vers l'avant pour le faire monter à hauteur de poitrine.",
      "Laissez-le redescendre et enchaînez."
    ],
    err: "Soulever avec les bras : c'est la hanche qui donne l'élan."
  },
  {
    id: "kickback-poulie", n: "Kickback fessier à la poulie", g: "fessiers", z: "fess", s: ["ischios"], need: [["poulie", "vis-a-vis"]], rg: ["poulie", "accessoire"],
    d: "Une jambe après l'autre, isolation du grand fessier.",
    how: [
      "Sangle à la cheville, poulie basse, face à la machine.",
      "Buste légèrement penché, mains sur le montant.",
      "Poussez la jambe vers l'arrière en serrant le fessier.",
      "Revenez lentement sans poser le pied."
    ],
    err: "Cambrer le dos pour monter la jambe plus haut."
  },
  {
    id: "fessiers-machine", n: "Extension de hanche à la machine (fessiers)", g: "fessiers", z: "fess", s: ["ischios"], need: ["glute-machine"], rg: ["appui"],
    d: "Une jambe pousse le levier vers l'arrière : le grand fessier travaille isolé.",
    how: [
      "Buste contre l'appui, mains sur les poignées.",
      "Pied ou arrière de la cuisse contre le levier, selon la machine.",
      "Poussez la jambe vers l'arrière jusqu'à l'alignement avec le buste.",
      "Revenez lentement sans relâcher la tension."
    ],
    err: "Cambrer le bas du dos pour aller plus loin."
  },
  {
    id: "abduction", n: "Abduction à la machine", g: "fessiers", z: "fess-moy", s: ["fess"], need: ["abducteurs"], rg: ["butee"],
    d: "Écarter les jambes contre la résistance : moyen fessier et côté des hanches.",
    how: [
      "Assis, dos contre le dossier, coussins à l'extérieur des genoux.",
      "Écartez les jambes le plus possible.",
      "Marquez une pause.",
      "Revenez lentement sans laisser les charges se toucher."
    ],
    err: "Aller trop vite et laisser les charges claquer."
  },
  {
    id: "adduction", n: "Adduction à la machine", g: "fessiers", z: "adduct", s: [], need: ["adducteurs"], rg: ["butee"],
    d: "Serrer les jambes contre la résistance : renforce l'intérieur des cuisses.",
    how: [
      "Assis, coussins à l'intérieur des genoux, réglez l'écartement de départ.",
      "Serrez les jambes jusqu'au contact des coussins.",
      "Marquez une pause.",
      "Revenez lentement jusqu'à l'écartement de départ."
    ],
    err: "Choisir un écartement de départ trop grand."
  },
  {
    id: "mollets-debout", n: "Mollets debout à la machine", g: "mollets", z: "mollets", s: [], need: ["mollets"], rg: ["epaules"],
    d: "Renforce les mollets.",
    how: [
      "Épaules sous les appuis, avant des pieds sur la marche.",
      "Descendez les talons au maximum pour étirer.",
      "Montez sur la pointe des pieds et tenez une seconde."
    ],
    err: "Rebondir en bas du mouvement."
  },
  {
    id: "mollets-assis", n: "Mollets assis à la machine", g: "mollets", z: "mollets", s: [], need: ["mollets-assis"], rg: ["boudins"],
    d: "Genoux pliés : cible le soléaire, la partie profonde du mollet.",
    how: [
      "Assis, avant des pieds sur la marche, boudins sur les genoux.",
      "Descendez les talons le plus bas possible.",
      "Montez sur la pointe des pieds au maximum.",
      "Marquez une pause en haut."
    ],
    err: "Enchaîner des demi-répétitions rapides."
  },
  {
    id: "mollets-presse", n: "Mollets à la presse", g: "mollets", z: "mollets", s: [], need: ["presse"], rg: ["dossier"],
    d: "La presse à cuisses sert aussi aux mollets, avec une charge lourde.",
    how: [
      "Assis à la presse, seul l'avant des pieds sur le bas du plateau.",
      "Jambes tendues sans verrouiller les genoux.",
      "Poussez avec la pointe des pieds le plus loin possible.",
      "Revenez lentement jusqu'à l'étirement."
    ],
    err: "Laisser les pieds glisser du plateau : gardez les sécurités à portée de main."
  },
  {
    id: "mollets-unilateral", n: "Mollets debout unilatéral à l'haltère", g: "mollets", z: "mollets", s: [], need: ["halteres"], rg: [],
    d: "Sur une marche, une jambe à la fois, avec un haltère.",
    how: [
      "Avant du pied sur une marche, haltère dans la main du même côté.",
      "Tenez-vous à un support avec l'autre main.",
      "Descendez le talon, puis montez sur la pointe au maximum.",
      "Changez de jambe."
    ],
    err: "Plier le genou pour pousser."
  },
  {
    id: "crunch", n: "Crunch au sol", g: "abdos", z: "abdo-haut", s: ["oblic"], need: [], bw: true, rg: [],
    d: "Exercice simple pour le haut des abdominaux.",
    how: [
      "Allongé, genoux fléchis, mains aux tempes.",
      "Enroulez le haut du dos en rapprochant les côtes du bassin.",
      "Redescendez lentement sans reposer complètement la tête."
    ],
    err: "Tirer sur la nuque avec les mains."
  },
  {
    id: "crunch-decline", n: "Crunch sur banc décliné", g: "abdos", z: "abdo-haut", s: ["abdo-bas"], need: ["banc-abdos"], bw: true, rg: ["incl"],
    d: "La pente du banc rend le crunch plus difficile : plus le banc est incliné, plus c'est dur.",
    how: [
      "Calez les pieds sous les rouleaux et allongez-vous, tête vers le bas.",
      "Mains sur la poitrine ou derrière les oreilles.",
      "Enroulez le buste jusqu'à décoller le haut du dos, en expirant.",
      "Redescendez lentement sans reposer complètement la tête."
    ],
    err: "Tirer sur la nuque avec les mains."
  },
  {
    id: "crunch-machine", n: "Crunch à la machine", g: "abdos", z: "abdo-haut", s: ["abdo-bas"], need: ["abdos-machine"], rg: ["siege"],
    d: "Crunch guidé avec charge réglable.",
    how: [
      "Réglez le siège, pieds calés, mains sur les poignées.",
      "Enroulez le buste vers l'avant en contractant les abdos.",
      "Marquez une pause.",
      "Revenez lentement."
    ],
    err: "Tirer avec les bras."
  },
  {
    id: "crunch-poulie", n: "Crunch à la poulie haute", g: "abdos", z: "abdo-haut", s: ["oblic"], need: [["poulie", "vis-a-vis"]], rg: ["poulie", "accessoire"],
    d: "À genoux face à la poulie : enroulement du buste avec charge.",
    how: [
      "À genoux face à la poulie haute, corde tenue de chaque côté de la tête.",
      "Enroulez le buste vers le bas en rapprochant les côtes du bassin.",
      "Les hanches restent fixes.",
      "Remontez lentement."
    ],
    err: "Tirer avec les bras, ou s'asseoir sur les talons."
  },
  {
    id: "crunch-inverse", n: "Crunch inversé", g: "abdos", z: "abdo-bas", s: ["abdo-haut"], need: [], bw: true, rg: [],
    d: "On enroule le bassin vers la poitrine au lieu de monter le buste.",
    how: [
      "Allongé, genoux pliés à 90° au-dessus des hanches.",
      "Enroulez le bassin pour décoller les fesses du sol.",
      "Redescendez lentement."
    ],
    err: "Utiliser l'élan des jambes."
  },
  {
    id: "releve-jambes", n: "Relevé de jambes suspendu", g: "abdos", z: "abdo-bas", s: ["oblic"], need: ["traction"], bw: true, rg: [],
    d: "Cible le bas des abdominaux.",
    how: [
      "Suspendu à la barre, bras tendus, corps immobile.",
      "Montez les genoux, ou les jambes tendues, en enroulant le bassin.",
      "Redescendez lentement sans vous balancer."
    ],
    err: "Utiliser l'élan."
  },
  {
    id: "releve-genoux-chaise", n: "Relevé de genoux à la chaise romaine", g: "abdos", z: "abdo-bas", s: ["oblic"], need: ["chaise-romaine"], bw: true, rg: [],
    d: "Dos calé contre le dossier : des relevés de jambes sans balancement.",
    how: [
      "Avant-bras sur les appuis, dos contre le dossier, jambes pendantes.",
      "Remontez les genoux vers la poitrine en enroulant le bassin.",
      "Redescendez lentement sans vous balancer."
    ],
    err: "Balancer les jambes pour prendre de l'élan."
  },
  {
    id: "releve-jambes-sol", n: "Relevé de jambes allongé", g: "abdos", z: "abdo-bas", s: [], need: [], bw: true, rg: [],
    d: "Au sol, jambes tendues : cible le bas des abdominaux.",
    how: [
      "Allongé sur le dos, mains sous les fesses ou le long du corps.",
      "Montez les jambes tendues jusqu'à la verticale.",
      "Redescendez lentement sans toucher le sol."
    ],
    err: "Creuser le bas du dos : gardez-le plaqué au sol."
  },
  {
    id: "roue", n: "Roue abdominale", g: "abdos", z: "abdo-haut", s: ["abdo-bas", "dos-larg"], need: ["roue"], bw: true, rg: [],
    d: "Un des exercices de gainage les plus exigeants.",
    how: [
      "À genoux, mains sur la roue sous les épaules.",
      "Roulez vers l'avant en gardant le dos plat et les abdos serrés.",
      "Allez aussi loin que possible sans creuser le dos.",
      "Revenez en contractant les abdos."
    ],
    err: "Creuser le bas du dos en fin de mouvement."
  },
  {
    id: "gainage", n: "Gainage (planche)", g: "abdos", z: "abdo-haut", s: ["abdo-bas", "oblic"], need: [], bw: true, time: true, rg: [],
    d: "Renforce toute la sangle abdominale en position statique.",
    how: [
      "Appui sur les avant-bras et la pointe des pieds.",
      "Corps aligné de la tête aux talons, abdos et fessiers serrés.",
      "Respirez normalement et tenez la position."
    ],
    err: "Laisser le bassin s'affaisser, ou le monter trop haut."
  },
  {
    id: "gainage-lateral", n: "Gainage latéral", g: "abdos", z: "oblic", s: ["abdo-haut"], need: [], bw: true, time: true, rg: [],
    d: "La planche sur le côté, pour les obliques.",
    how: [
      "Sur le côté, appui sur l'avant-bras, coude sous l'épaule.",
      "Montez le bassin pour aligner le corps.",
      "Tenez, puis changez de côté."
    ],
    err: "Laisser tomber la hanche."
  },
  {
    id: "russian-twist", n: "Rotations russes (russian twist)", g: "abdos", z: "oblic", s: ["abdo-haut"], need: [], bw: true, rg: [],
    d: "Rotations du buste en position assise : obliques et gainage.",
    how: [
      "Assis, buste incliné en arrière, pieds au sol ou décollés.",
      "Mains jointes, ou un disque, devant la poitrine.",
      "Tournez le buste d'un côté puis de l'autre.",
      "Gardez le dos droit."
    ],
    err: "Bouger seulement les bras : c'est le buste qui tourne."
  },
  {
    id: "bucheron", n: "Bûcheron à la poulie", g: "abdos", z: "oblic", s: ["abdo-haut"], need: [["poulie", "vis-a-vis"]], rg: ["poulie", "accessoire"],
    d: "Rotation en diagonale, de haut en bas : obliques et gainage.",
    how: [
      "Poulie haute, de profil, poignée tenue à deux mains.",
      "Bras tendus, tirez en diagonale vers la hanche opposée.",
      "Le mouvement vient de la rotation du buste.",
      "Revenez lentement."
    ],
    err: "Plier les bras : ils doivent rester presque tendus."
  },
  {
    id: "rotation-buste", n: "Rotation du buste à la machine", g: "abdos", z: "oblic", s: ["abdo-haut"], need: ["rotation-machine"], rg: ["siege"],
    d: "Le buste tourne contre une charge réglable : les obliques travaillent en contrôle.",
    how: [
      "Asseyez-vous, jambes calées, bassin bloqué.",
      "Poitrine contre l'appui, bras sur les poignées.",
      "Tournez le buste d'un côté en expirant, sans bouger le bassin.",
      "Revenez lentement au centre, puis changez de côté."
    ],
    err: "Tourner vite en laissant l'élan faire le travail."
  }

];
