// Vignettes des exercices : le personnage 3D détouré, en deux tailles (fig/<id>.webp en grand, fig/p-<id>.webp pour les listes).
// À relancer pour les exercices dont la pose ou la machine 3D a changé.
// Usage : node tools/vignettes.mjs [id id…]     (sans id : tous les exercices en 3D)
// Demande Playwright. Met aussi à jour figs.js (dimensions des images, numéro de série du cache).
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const GRAND = 640, PETIT = 216;
// instant du mouvement montré (0,05 : départ, 0,55 : fin) quand la fin ne suffit pas à reconnaître l'exercice
const PHASE = existsSync(join(root, "tools/vignettes.json")) ? JSON.parse(readFileSync(join(root, "tools/vignettes.json"), "utf8")) : {};
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg" };
const server = createServer((q, r) => {
  const f = join(root, decodeURIComponent(new URL(q.url, "http://x").pathname));
  if (!f.startsWith(root) || !existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream" });
  r.end(readFileSync(f));
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
mkdirSync(join(root, "fig"), { recursive: true });

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
async function open() {
  const p = await browser.newPage({ viewport: { width: 480, height: 700 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
  await p.goto(`http://localhost:${server.address().port}/apercu-3d.html`);
  await p.waitForFunction(() => window.View3D && document.querySelector("#host canvas") && !document.querySelector("#host .v3m"));
  await p.addStyleTag({ content: ".v3w{height:400px!important}.v3v,.poster{visibility:hidden!important}html,body,figure,main,#host,.v3w,div{background:transparent!important;border-color:transparent!important}.v3v,figcaption,.tipx,.credit,header,select,h1,p{visibility:hidden!important}" });
  return p;
}
const first = await open();
const all = await first.evaluate(() => EXERCISES.map(e => e.id).filter(id => View3D.has(id)));
const asked = process.argv.slice(2), ids = asked.length ? asked.filter(id => all.includes(id)) : all;
const old = existsSync(join(root, "figs.js")) ? readFileSync(join(root, "figs.js"), "utf8") : "";
const dims = asked.length && old ? JSON.parse(old.match(/FIGS = (\{.*\})/)[1]) : {};
let n = 0;
async function work(p) {
  while (n < ids.length) {
    const id = ids[n++];
    await p.evaluate(([id, ph]) => { View3D.mount(document.querySelector("#host"), id, {}); View3D.seek(ph); }, [id, PHASE[id] ?? 0.55]);
    await p.waitForFunction(() => !document.querySelector("#host .v3m"));
    await p.waitForTimeout(500);
    const png = await p.locator("#host canvas").screenshot({ omitBackground: true });
    // rogne les bords transparents, puis réduit
    const out = await p.evaluate(async ([b64, sizes]) => {
      const im = await createImageBitmap(await (await fetch("data:image/png;base64," + b64)).blob());
      const c = new OffscreenCanvas(im.width, im.height), g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, im.width, im.height).data;
      let x0 = im.width, y0 = im.height, x1 = 0, y1 = 0;
      for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (d[(y * im.width + x) * 4 + 3] > 90) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const w = x1 - x0 + 1, h = y1 - y0 + 1, res = [];
      // l'ombre au sol s'efface vers les bords, pour ne pas finir en ligne droite
      const im2 = g.getImageData(x0, y0, w, h), a = im2.data, F = 90;
      for (let y = Math.round(h * 0.5); y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4 + 3;
        if (a[i] < 130) a[i] *= Math.min(1, x / F, (w - 1 - x) / F, (h - 1 - y) / 40);
      }
      const src = new OffscreenCanvas(w, h); src.getContext("2d").putImageData(im2, 0, 0);
      for (const s of sizes) {
        const k = Math.min(1, s / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k), o = new OffscreenCanvas(W, H), q = o.getContext("2d");
        q.imageSmoothingQuality = "high"; q.drawImage(src, 0, 0, W, H);
        const u = new Uint8Array(await (await o.convertToBlob({ type: "image/webp", quality: 0.82 })).arrayBuffer());
        let t = ""; for (const b of u) t += String.fromCharCode(b);
        res.push([W, H, btoa(t)]);
      }
      return res;
    }, [png.toString("base64"), [GRAND, PETIT]]);
    writeFileSync(join(root, "fig", id + ".webp"), Buffer.from(out[0][2], "base64"));
    writeFileSync(join(root, "fig", "p-" + id + ".webp"), Buffer.from(out[1][2], "base64"));
    dims[id] = [out[0][0], out[0][1]];
    if (n % 10 === 0) console.log(`${n} / ${ids.length}`);
  }
}
await Promise.all([work(first), ...await Promise.all([open(), open()].slice(0, ids.length > 4 ? 2 : 0)).then(l => l.map(work))]);
await browser.close(); server.close();
const sorted = Object.fromEntries(all.filter(id => dims[id]).map(id => [id, dims[id]]));
writeFileSync(join(root, "figs.js"), `// Écrit par tools/vignettes.mjs : largeur et hauteur des images fig/<id>.webp ; FIGV change à chaque nouvelle série (cache du service worker).\nconst FIGV = "${Date.now().toString(36)}";\nconst FIGS = ${JSON.stringify(sorted)};\n`);
console.log(`${ids.length} exercices, ${Object.keys(sorted).length} au total`);
