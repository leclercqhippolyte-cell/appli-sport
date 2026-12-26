// Personnage de l'accueil : les images de son « coucou », dans chaque tenue de skins.js
// (android/app/src/main/assets/coucou/<tenue>/00.webp… et tete.webp pour le choix dans Paramètres).
// Usage : node tools/coucou.mjs [tenue…]     (demande Playwright)
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), ".."), sortie = join(root, "android/app/src/main/assets/coucou");
// cadre en mètres (gauche, droite, bas, haut) et pixels par mètre : la forme de l'image (594 × 1008) est reprise dans Coucou.kt
const CADRE = [-0.46, 0.60, 0.2, 2.0], PPM = 560, N = 44, IPS = 24;

// la main va et vient trois fois ; le pompon suit avec du retard, comme un ressort
const doux = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const instants = []; let b = 0, v = 0;
for (let i = 0; i < N; i++) {
  const t = i / IPS, k = 0.5 + 0.5 * doux(t / 0.22) * doux((1.5 - t) / 0.25) * Math.sin(4 * Math.PI * t);
  if (i) for (let j = 0; j < 10; j++) { v += (-170 * (b + 1.1 * (k - 0.5)) - 7 * v) / 240; b += v / 240; }
  instants.push([k, b * doux((N - 1 - i) / 10)]);
}

const TYPES = { ".js": "text/javascript", ".json": "application/json", ".webp": "image/webp", ".png": "image/png" };
const page = `<!doctype html><meta charset="utf-8"><body>${["data.js", "exos.js", "lib/three-lite.js", "anim3d.js", "anims3d.js", "exos3d.js", "machines3d.js", "athlete.js", "skins.js"].map(f => `<script src="/${f}"></script>`).join("")}`;
const server = createServer((q, r) => {
  const u = decodeURIComponent(new URL(q.url, "http://x").pathname), f = join(root, u);
  if (u === "/") { r.writeHead(200, { "content-type": "text/html" }); return r.end(page); }
  if (!f.startsWith(root) || !existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream" }); r.end(readFileSync(f));
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });

async function rend(tenue) {
  const p = await browser.newPage();
  p.on("pageerror", e => { throw e; });
  await p.goto(`http://localhost:${server.address().port}/`);
  await p.evaluate(async ([tenue, [x0, x1, y0, y1], ppm]) => {
    const T = THREE, st = Anim3D.stage(await Anim3D.load("/3d/"), TENUES[tenue] ? "coucou-" + tenue : "coucou-athlete"), habit = TENUES[tenue] && TENUES[tenue](st);
    const R = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), D = 7, W = Math.round((x1 - x0) * ppm), H = Math.round((y1 - y0) * ppm);
    R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.setClearColor(0, 0); R.setSize(W * 2, H * 2);
    const c = st.camera; c.fov = 2 * Math.atan((y1 - y0) / 2 / D) * 180 / Math.PI; c.aspect = W / H; c.position.set((x0 + x1) / 2, (y0 + y1) / 2, D + 0.1); c.lookAt((x0 + x1) / 2, (y0 + y1) / 2, 0.1); c.updateProjectionMatrix();
    // pris deux fois trop grand puis réduit, pour des bords nets
    window.image = async (k, b, z) => {
      st.set(k, 0.2, 0); if (habit) habit.maj(b); st.scene.updateMatrixWorld(true); R.render(st.scene, c);
      const [sx, sy, sw, sh, w] = z || [0, 0, W * 2, H * 2, W], h = Math.round(w * sh / sw), o = new OffscreenCanvas(w, h), g = o.getContext("2d");
      g.imageSmoothingQuality = "high"; g.drawImage(R.domElement, sx, sy, sw, sh, 0, 0, w, h);
      let t = ""; for (const x of new Uint8Array(await (await o.convertToBlob({ type: "image/webp", quality: 0.8 })).arrayBuffer())) t += String.fromCharCode(x);
      return btoa(t);
    };
  }, [tenue, CADRE, PPM]);
  const d = join(sortie, tenue); mkdirSync(d, { recursive: true });
  const ecrit = (f, t) => { writeFileSync(join(d, f), Buffer.from(t, "base64")); return Buffer.byteLength(t, "base64"); };
  let total = 0;
  for (let i = 0; i < N; i++) total += ecrit(String(i).padStart(2, "0") + ".webp", await p.evaluate(([k, b]) => image(k, b), instants[i]));
  // buste, pour la vignette du choix
  const m = 2 * PPM, z = [(-0.4 - CADRE[0]) * m, (CADRE[3] - 1.985) * m, 0.92 * m, 0.745 * m, 480];
  ecrit("tete.webp", await p.evaluate(z => image(0.5, 0, z), z));
  console.log(`${tenue} : ${N} images, ${Math.round(total / 1024)} Ko`);
  await p.close();
}
const toutes = [...readFileSync(join(root, "skins.js"), "utf8").match(/window\.TENUES = \{(.*)\}/)[1].matchAll(/(\w+)(?=\s*[:,}]|\s*$)/g)].map(m => m[1]).filter(x => x !== "null"), voulues = process.argv.slice(2);
await Promise.all((voulues.length ? voulues : toutes).map(rend));
await browser.close(); server.close();
