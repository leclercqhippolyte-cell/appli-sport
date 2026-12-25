// Service worker de l'appli : met tous les fichiers en cache pour qu'elle marche sans connexion à la salle.
// Changer VERSION à chaque mise en ligne : le navigateur installe alors la nouvelle version en arrière-plan.
const VERSION = "4.10.0";
const CACHE = "appli-sport-" + VERSION;
const FILES = [
  "./", "index.html", "style.css", "data.js", "exos.js", "body.js", "anims.js", "anim.js", "app.js",
  "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png",
  "fonts/barlow-400.woff2", "fonts/barlow-500.woff2", "fonts/barlow-600.woff2", "fonts/barlow-condensed-600.woff2", "fonts/barlow-condensed-700.woff2",
  // personnage 3D (chargé par l'appli après le premier affichage)
  "view3d.css", "lib/three-lite.js", "anim3d.js", "anims3d.js", "exos3d.js", "machines3d.js", "view3d.js",
  "3d/body.json", "3d/body.bin", "3d/skin.jpg", "3d/normal.png", "3d/zones.png", "3d/hair.png",
  // machines modélisées dans Blender : 4 fichiers par machine
  ...["chest-press", "tirage-vertical", "rowing-assis", "pec-fly",
    "leg-extension", "leg-curl-assis", "leg-curl-allonge", "presse-cuisses",
    "adducteurs", "abducteurs", "presse-epaules", "elevations-laterales", "curl-biceps", "extension-triceps",
    "abdominaux", "lombaires", "dips-assis", "rotation-buste"].flatMap(m => [".json", ".bin", ".webp", "-sol.webp"].map(f => "3d/machines/" + m + f))
];

self.addEventListener("install", e => {
  // cache: "reload" : on prend les fichiers sur le serveur, pas dans le cache HTTP du navigateur
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("appli-sport-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// d'abord le cache (rapide, hors ligne), sinon le réseau ; les pages renvoient l'accueil mis en cache
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      return await fetch(req);
    } catch (err) {
      if (req.mode === "navigate") { const home = await c.match("index.html"); if (home) return home; }
      throw err;
    }
  }));
});
