// Service worker de l'appli : met tous les fichiers en cache pour qu'elle marche sans connexion à la salle.
// Changer VERSION à chaque mise en ligne : le navigateur installe alors la nouvelle version en arrière-plan.
importScripts("figs.js", "muscles.js", "data.js"); // FIGS, FIGV : images des exercices et leur numéro de série ; MUSCLES : calques des muscles ; GROUPS
const VERSION = "5.0.0";
const CACHE = "appli-sport-" + VERSION;
// images des exercices : cache à part, gardé d'une version à l'autre tant que FIGV ne change pas
const PICS = "appli-sport-fig-" + FIGV;
const FILES = [
  "./", "index.html", "style.css", "data.js", "exos.js", "body.js", "figs.js", "muscles.js", "anims.js", "anim.js", "app.js",
  "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png",
  "fonts/figtree.woff2", "fonts/anybody.woff2",
  // images des muscles : un gros plan par groupe, le corps entier et ses calques
  ...[...GROUPS.map(g => g.id), "corps-face", "corps-dos", ...Object.entries(MUSCLES).flatMap(([n, l]) => l.map(z => n + "-" + z))].map(n => `muscles/${n}.webp`),
  // personnage 3D (chargé par l'appli après le premier affichage)
  "view3d.css", "lib/three-lite.js", "anim3d.js", "anims3d.js", "exos3d.js", "machines3d.js", "view3d.js",
  "3d/body.json", "3d/body.bin", "3d/skin.jpg", "3d/normal.png", "3d/zones.png", "3d/hair.png",
  "3d/accessoires.json", "3d/accessoires.bin", "3d/accessoires.webp", "3d/accessoires-zones.png",
  // machines modélisées dans Blender : 4 fichiers par machine
  ...["chest-press", "tirage-vertical", "rowing-assis", "pec-fly",
    "leg-extension", "leg-curl-assis", "leg-curl-allonge", "presse-cuisses",
    "adducteurs", "abducteurs", "presse-epaules", "elevations-laterales", "curl-biceps", "extension-triceps",
    "abdominaux", "lombaires", "dips-assis", "rotation-buste",
    "chest-press-haut", "tirage-leviers", "tractions-assistees",
    "rowing-haut", "rowing-bas", "barre-t", "pendulum", "presse-45", "hack-squat", "mollets-debout", "mollets-assis", "hip-thrust", "fessiers",
    "developpe-incline", "developpe-decline", "smith", "pullover", "leg-curl-debout"].flatMap(m => [".json", ".bin", ".webp", "-sol.webp"].map(f => "3d/machines/" + m + f))
];

self.addEventListener("install", e => {
  // cache: "reload" : on prend les fichiers sur le serveur, pas dans le cache HTTP du navigateur
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});

// les images arrivent par petits paquets, sans retarder ni empêcher l'installation ; celles qui manquent se rangent au premier affichage
async function loadPics() {
  const c = await caches.open(PICS), have = new Set((await c.keys()).map(r => r.url)), ids = Object.keys(FIGS);
  const want = [...ids.map(id => `fig/p-${id}.webp`), ...ids.map(id => `fig/${id}.webp`)].map(f => new URL(f, self.registration.scope).href).filter(u => !have.has(u));
  while (want.length) await Promise.all(want.splice(0, 8).map(u => c.add(new Request(u, { cache: "reload" })).catch(() => {})));
}

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("appli-sport-") && k !== CACHE && k !== PICS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
  loadPics();
});

// d'abord le cache (rapide, hors ligne), sinon le réseau ; les pages renvoient l'accueil mis en cache
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  const pic = /\/fig\/[^/]+\.webp$/.test(new URL(req.url).pathname);
  e.respondWith(caches.open(pic ? PICS : CACHE).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (pic && res.ok) c.put(req, res.clone());
      return res;
    } catch (err) {
      if (req.mode === "navigate") { const home = await c.match("index.html"); if (home) return home; }
      throw err;
    }
  }));
});
