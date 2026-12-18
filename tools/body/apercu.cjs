// Captures de l'aperçu 3D, exercice par exercice et sous chaque angle de vue, données techniques affichées :
// node tools/body/apercu.cjs <dossier de sortie> [dark] [ids séparés par des virgules] [phase]   (DPR=2 : écran haute densité ; TECH=0 : sans données techniques)
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "../..");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".bin": "application/octet-stream", ".jpg": "image/jpeg", ".png": "image/png", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const srv = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split("?")[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
(async () => {
  const out = process.argv[2], dark = process.argv[3] === "dark";
  const only = process.argv[4] && process.argv[4] !== "-" ? process.argv[4].split(",") : null, phase = +(process.argv[5] || 0.05);
  fs.mkdirSync(out, { recursive: true });
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: +(process.env.DPR || 1), colorScheme: dark ? "dark" : "light" });
  const errs = [];
  p.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
  p.on("pageerror", e => errs.push("uncaught: " + e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/apercu-3d.html`);
  await p.waitForFunction(() => !document.querySelector(".v3m"), null, { timeout: 120000 });
  await p.waitForTimeout(800);
  await (await p.$("#fig")).screenshot({ path: path.join(out, "0-depart.png") });
  const ids = only || await p.$$eval(".chip", l => l.map(b => b.dataset.id));
  let first = true;
  for (const id of ids) {
    await p.click(`.chip[data-id="${id}"]`);
    await p.waitForFunction(() => !document.querySelector(".v3m"), null, { timeout: 60000 });
    await p.evaluate(ph => View3D.seek(ph), phase);
    if (first && process.env.TECH !== "0") await p.click("#atech");
    first = false;
    const views = await p.$$eval(".v3v button", l => l.map(b => b.dataset.view));
    for (const v of views) {
      await p.click(`.v3v button[data-view="${v}"]`);
      await p.waitForTimeout(700);
      await (await p.$("#fig")).screenshot({ path: path.join(out, `${id}-${v}.png`) });
    }
  }
  // glisser pour tourner (dernier exercice)
  const c = await p.$(".v3w canvas"), bb = await c.boundingBox();
  await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.mouse.move(bb.x + bb.width / 2 - 120, bb.y + bb.height / 2, { steps: 8 }); await p.mouse.up();
  await p.waitForTimeout(500);
  await (await p.$("#fig")).screenshot({ path: path.join(out, "9-glisse.png") });
  console.log(errs.length ? errs.join("\n") : "aucune erreur JS");
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
