// Référentiel de l'appli : zones musculaires, groupes, matériel et réglages.
// Les exercices sont dans exos.js.

const ZONES = {
  "pec-haut": ["Haut", "Haut des pectoraux"],
  "pec-mil": ["Milieu", "Milieu des pectoraux"],
  "pec-bas": ["Bas", "Bas des pectoraux"],
  "dos-larg": ["Largeur", "Grand dorsal (largeur du dos)"],
  "dos-ep": ["Épaisseur", "Milieu du dos (épaisseur)"],
  "lomb": ["Lombaires", "Lombaires"],
  "traps": ["Trapèzes", "Trapèzes"],
  "delt-ant": ["Avant", "Avant de l'épaule"],
  "delt-lat": ["Côté", "Côté de l'épaule"],
  "delt-post": ["Arrière", "Arrière de l'épaule"],
  "biceps": ["Biceps", "Biceps"],
  "avbras": ["Brachial", "Brachial et avant-bras"],
  "tri-lat": ["Chef latéral", "Triceps, chef latéral"],
  "tri-long": ["Chef long", "Triceps, chef long"],
  "quads": ["Quadriceps", "Quadriceps"],
  "ischios": ["Ischios", "Ischio-jambiers"],
  "fess": ["Grand fessier", "Grand fessier"],
  "fess-moy": ["Moyen fessier", "Moyen fessier (côté de la hanche)"],
  "adduct": ["Adducteurs", "Adducteurs (intérieur des cuisses)"],
  "mollets": ["Mollets", "Mollets"],
  "abdo-haut": ["Haut", "Haut des abdominaux"],
  "abdo-bas": ["Bas", "Bas des abdominaux"],
  "oblic": ["Obliques", "Obliques"]
};

// a : forme avec article ; with : groupes souvent travaillés dans la même séance (suggestions)
const GROUPS = [
  { id: "pecs", a: "les pectoraux", n: "Pectoraux", z: ["pec-haut", "pec-mil", "pec-bas"], with: ["epaules", "triceps"] },
  { id: "dos", a: "le dos", n: "Dos", z: ["dos-larg", "dos-ep", "lomb", "traps"], with: ["biceps", "epaules"] },
  { id: "epaules", a: "les épaules", n: "Épaules", z: ["delt-ant", "delt-lat", "delt-post"], with: ["triceps", "pecs"] },
  { id: "biceps", a: "les biceps", n: "Biceps", z: ["biceps", "avbras"], with: ["dos", "triceps"] },
  { id: "triceps", a: "les triceps", n: "Triceps", z: ["tri-lat", "tri-long"], with: ["pecs", "biceps"] },
  { id: "quads", a: "les quadriceps", n: "Quadriceps", z: ["quads"], with: ["ischios", "fessiers"] },
  { id: "ischios", a: "les ischio-jambiers", n: "Ischio-jambiers", z: ["ischios"], with: ["fessiers", "quads"] },
  { id: "fessiers", a: "les fessiers", n: "Fessiers", z: ["fess", "fess-moy", "adduct"], with: ["ischios", "quads"] },
  { id: "mollets", a: "les mollets", n: "Mollets", z: ["mollets"], with: ["quads", "ischios"] },
  { id: "abdos", a: "les abdos", n: "Abdos", z: ["abdo-haut", "abdo-bas", "oblic"], with: [] }
];

// Matériel : n = nom complet (fiche), s = nom court (listes), k = catégories de filtre, cat = rubrique de « Ma salle »
const EQUIP_LIST = [
  { id: "chest-press", n: "Presse à pectoraux (chest press)", s: "Chest press", k: ["Machine"], cat: "machine" },
  { id: "chest-press-conv", n: "Chest press convergente (les bras se rejoignent)", s: "Chest press convergente", k: ["Machine"], cat: "machine" },
  { id: "chest-press-incl", n: "Chest press inclinée (développé incliné à la machine)", s: "Chest press inclinée", k: ["Machine"], cat: "machine" },
  { id: "chest-press-decl", n: "Chest press déclinée", s: "Chest press déclinée", k: ["Machine"], cat: "machine" },
  { id: "pec-deck", n: "Pec deck (butterfly et oiseau)", s: "Pec deck", k: ["Machine"], cat: "machine" },
  { id: "shoulder-press", n: "Presse à épaules", s: "Presse à épaules", k: ["Machine"], cat: "machine" },
  { id: "elev-lat-machine", n: "Machine à élévations latérales", s: "Élévations latérales machine", k: ["Machine"], cat: "machine" },
  { id: "smith", n: "Smith machine (barre guidée)", s: "Smith machine", k: ["Machine", "Barre"], cat: "machine" },
  { id: "row-machine", n: "Rowing assis à la machine (appui poitrine)", s: "Rowing machine", k: ["Machine"], cat: "machine" },
  { id: "tbar", n: "Rowing barre en T (T-bar)", s: "Barre en T", k: ["Machine", "Barre"], cat: "machine" },
  { id: "pulldown-conv", n: "Tirage vertical convergent (machine à leviers)", s: "Tirage convergent", k: ["Machine"], cat: "machine" },
  { id: "high-row", n: "Rowing haut (high row, machine à leviers)", s: "Rowing haut", k: ["Machine"], cat: "machine" },
  { id: "low-row", n: "Rowing bas convergent (machine à leviers)", s: "Rowing bas", k: ["Machine"], cat: "machine" },
  { id: "pullover-machine", n: "Machine à pull-over", s: "Pull-over machine", k: ["Machine"], cat: "machine" },
  { id: "lombaires-machine", n: "Machine à lombaires (extension du dos assise)", s: "Machine à lombaires", k: ["Machine"], cat: "machine" },
  { id: "assist", n: "Tractions et dips assistés (machine à contrepoids)", s: "Machine d'assistance", k: ["Machine"], cat: "machine" },
  { id: "curl-machine", n: "Machine à biceps (curl assis)", s: "Machine à biceps", k: ["Machine"], cat: "machine" },
  { id: "triceps-machine", n: "Machine à triceps (extension assise)", s: "Machine à triceps", k: ["Machine"], cat: "machine" },
  { id: "dips-machine", n: "Machine à dips assis", s: "Dips machine", k: ["Machine"], cat: "machine" },
  { id: "presse", n: "Presse à cuisses 45°", s: "Presse à cuisses", k: ["Machine"], cat: "machine" },
  { id: "presse-horiz", n: "Presse à cuisses horizontale (assise)", s: "Presse horizontale", k: ["Machine"], cat: "machine" },
  { id: "hack", n: "Hack squat", s: "Hack squat", k: ["Machine"], cat: "machine" },
  { id: "pendulum", n: "Pendulum squat", s: "Pendulum squat", k: ["Machine"], cat: "machine" },
  { id: "leg-ext", n: "Leg extension", s: "Leg extension", k: ["Machine"], cat: "machine" },
  { id: "leg-curl", n: "Leg curl allongé", s: "Leg curl allongé", k: ["Machine"], cat: "machine" },
  { id: "leg-curl-assis", n: "Leg curl assis", s: "Leg curl assis", k: ["Machine"], cat: "machine" },
  { id: "leg-curl-debout", n: "Leg curl debout (une jambe)", s: "Leg curl debout", k: ["Machine"], cat: "machine" },
  { id: "abducteurs", n: "Machine à abducteurs", s: "Abducteurs", k: ["Machine"], cat: "machine" },
  { id: "adducteurs", n: "Machine à adducteurs", s: "Adducteurs", k: ["Machine"], cat: "machine" },
  { id: "hip-thrust-machine", n: "Machine à hip thrust", s: "Hip thrust machine", k: ["Machine"], cat: "machine" },
  { id: "glute-machine", n: "Machine à fessiers (extension de hanche)", s: "Machine à fessiers", k: ["Machine"], cat: "machine" },
  { id: "mollets", n: "Machine à mollets debout", s: "Mollets debout", k: ["Machine"], cat: "machine" },
  { id: "mollets-assis", n: "Machine à mollets assis", s: "Mollets assis", k: ["Machine"], cat: "machine" },
  { id: "abdos-machine", n: "Machine à abdominaux (crunch assis)", s: "Machine à abdos", k: ["Machine"], cat: "machine" },
  { id: "rotation-machine", n: "Machine de rotation du buste", s: "Rotation du buste", k: ["Machine"], cat: "machine" },
  { id: "tirage-vertical", n: "Tirage vertical (poulie haute avec siège)", s: "Tirage vertical", k: ["Machine", "Poulie"], cat: "poulie" },
  { id: "tirage-horizontal", n: "Tirage horizontal (poulie basse assise)", s: "Tirage horizontal", k: ["Machine", "Poulie"], cat: "poulie" },
  { id: "vis-a-vis", n: "Poulie vis-à-vis", s: "Vis-à-vis", k: ["Poulie"], cat: "poulie" },
  { id: "poulie", n: "Poulie réglable simple", s: "Poulie", k: ["Poulie"], cat: "poulie" },
  { id: "barre", n: "Barre olympique et disques", s: "Barre", k: ["Barre"], cat: "libre" },
  { id: "ez", n: "Barre EZ", s: "Barre EZ", k: ["Barre"], cat: "libre" },
  { id: "halteres", n: "Haltères", s: "Haltères", k: ["Haltères"], cat: "libre" },
  { id: "kettlebell", n: "Kettlebell", s: "Kettlebell", k: ["Haltères"], cat: "libre" },
  { id: "banc-plat", n: "Banc plat", s: "Banc plat", k: ["Banc"], cat: "libre" },
  { id: "banc-incl", n: "Banc inclinable", s: "Banc inclinable", k: ["Banc"], cat: "libre" },
  { id: "banc-decl", n: "Banc déclinable", s: "Banc décliné", k: ["Banc"], cat: "libre" },
  { id: "pupitre", n: "Pupitre à biceps (Larry Scott)", s: "Pupitre", k: ["Banc"], cat: "libre" },
  { id: "banc-lomb", n: "Banc à lombaires (45°)", s: "Banc à lombaires", k: ["Banc"], cat: "libre" },
  { id: "banc-abdos", n: "Banc à abdos décliné (rouleaux pour les pieds)", s: "Banc à abdos", k: ["Banc"], cat: "libre" },
  { id: "rack", n: "Rack à squat", s: "Rack", k: [], cat: "libre" },
  { id: "traction", n: "Barre de traction", s: "Barre de traction", k: [], cat: "barres" },
  { id: "dips", n: "Barres parallèles (dips)", s: "Barres parallèles", k: [], cat: "barres" },
  { id: "chaise-romaine", n: "Chaise romaine (relevés de jambes)", s: "Chaise romaine", k: [], cat: "barres" },
  { id: "roue", n: "Roue abdominale", s: "Roue abdo", k: [], cat: "barres" }
];
const EQUIP_CATS = [["machine", "Machines guidées"], ["poulie", "Poulies"], ["libre", "Poids libres et bancs"], ["barres", "Barres fixes et accessoires"]];
const FILTERS = ["Machine", "Poulie", "Barre", "Haltères", "Banc", "Poids du corps"];

// Réglages notés par exercice : [libellé, libellé court, exemple]
const REGLAGES = {
  siege: ["Hauteur du siège", "Siège", "ex. 4"],
  dossier: ["Position du dossier", "Dossier", "ex. cran 2"],
  incl: ["Inclinaison du banc", "Inclinaison", "ex. 30°"],
  prise: ["Écartement des prises", "Prises", "ex. large"],
  poulie: ["Hauteur de la poulie", "Poulie", "ex. cran 12"],
  boudins: ["Position des boudins", "Boudins", "ex. trou 3"],
  pieds: ["Position des pieds", "Pieds", "ex. milieu, largeur d'épaules"],
  supports: ["Hauteur des supports", "Supports", "ex. trou 8"],
  butee: ["Butée (amplitude)", "Butée", "ex. 2"],
  epaules: ["Hauteur des appuis d'épaules", "Appuis", "ex. 5"],
  accessoire: ["Poignée ou accessoire", "Poignée", "ex. corde"],
  plateau: ["Position du plateau ou de la plateforme", "Plateau", "ex. cran 3"],
  aide: ["Contrepoids d'assistance", "Aide", "ex. 25 kg"],
  appui: ["Appui poitrine", "Appui", "ex. cran 4"],
  note: ["Note libre", "Note", "ex. machine près des vestiaires"]
};

