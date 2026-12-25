// Contrôle de l'exécution des exercices en 3D : planches (plusieurs angles, plusieurs instants) et mesures du corps.
// Usage : node tools/controle.mjs mesures [id…]            écrit les anomalies de chaque exercice
//         node tools/controle.mjs collisions [id…]        matériel à l'intérieur de la peau, en cm (--min=1, --mains=1 pour compter les prises)
//         node tools/controle.mjs planche sortie.jpg id…   une ligne par instant, une colonne par angle
//         options : --k=0,0.5,1  --vues=0/8,90/4,38/12 (azimut/élévation)  --zoom=hand.L:0.35 (os : rayon en m)  --t=300 (taille d'une case)  --cols=2 (exercices côte à côte)
// Demande Playwright.
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2), opt = Object.fromEntries(args.filter(a => a.startsWith("--")).map(a => a.slice(2).split("=")));
const [mode, ...rest] = args.filter(a => !a.startsWith("--"));
const TYPES = { ".html": "text/html", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg" };
const server = createServer((q, r) => {
  const f = join(root, decodeURIComponent(new URL(q.url, "http://x").pathname));
  if (q.url === "/vide") { r.writeHead(200, { "content-type": "text/html" }); return r.end("<!doctype html><body></body>"); }
  if (!f.startsWith(root) || !existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream" });
  r.end(readFileSync(f));
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
page.on("pageerror", e => console.error("page :", e.message));
await page.goto(`http://localhost:${server.address().port}/vide`);
for (const f of ["data.js", "exos.js", "lib/three-lite.js", "anim3d.js", "anims3d.js", "exos3d.js", "machines3d.js", "tools/controle-page.js"]) await page.addScriptTag({ url: "/" + f });
if (opt.corps) { // --corps=dossier : personnage d'essai (athlete.js et son dossier 3d/)
  await page.addScriptTag({ url: `/${opt.corps}/athlete.js` });
  await page.evaluate(d => { Athlete.actif(true); window.CorpsEssai = () => Athlete.load(d + "/3d/"); }, "/" + opt.corps);
}
const all = await page.evaluate(() => EXERCISES.map(e => e.id).filter(id => Anim3D.has(id)));
try {
  if (mode === "mesures") {
    const [i, n] = (opt.part || "0/1").split("/").map(Number); // --part=0/3 : un tiers des exercices
    const ids = (rest.length ? rest : all).filter((_, j) => j % n === i);
    for (const id of ids) {
      const m = await page.evaluate(id => Controle.mesures(id), id);
      console.log(`${id} : ${m.length ? "\n  " + m.join("\n  ") : "rien à signaler"}`);
    }
  } else if (mode === "collisions") {
    const [i, n] = (opt.part || "0/1").split("/").map(Number);
    for (const id of (rest.length ? rest : all).filter((_, j) => j % n === i)) {
      const m = (await page.evaluate(([id, o]) => Controle.collisions(id, o), [id, opt.k ? { ks: opt.k.split(",").map(Number) } : {}])).filter(c => c.cm >= +(opt.min || 1) && (opt.mains || c.membre.slice(0, 4) !== "main"));
      console.log(`${id} : ${m.length ? "\n  " + m.map(c => `${c.cm} cm dans ${c.membre} [${c.p}] k=${c.k} ${c.piece}`).join("\n  ") : "aucune"}`);
    }
  } else {
    const [out, ...ids] = rest, z = opt.zoom && opt.zoom.split(":");
    const o = { ks: (opt.k || "0,0.5,1").split(",").map(Number), vues: opt.vues && opt.vues.split(",").map(v => v.split("/").map(Number)), zoom: z && [z[0], +(z[1] || 0.35)], t: +(opt.t || 300), cols: +(opt.cols || 1) };
    const b64 = await page.evaluate(([ids, o]) => Controle.planche(ids, o), [ids, o]);
    writeFileSync(out, Buffer.from(b64, "base64"));
  }
} finally { await browser.close(); server.close(); }
