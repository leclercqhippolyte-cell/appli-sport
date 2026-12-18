// Mesures des exercices 3D (écartement des coudes, angle de poussée…) au départ et à la fin :
// node tools/body/mesure.cjs [ids séparés par des virgules]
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
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage();
  const errs = [];
  p.on("pageerror", e => errs.push("uncaught: " + e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/apercu-3d.html`);
  await p.waitForFunction(() => window.View3D && !document.querySelector(".v3m"), null, { timeout: 120000 });
  const ids = process.argv[2] ? process.argv[2].split(",") : await p.evaluate(() => Object.keys(Anim3D.X));
  for (const id of ids) {
    const r = await p.evaluate(id => View3D.measure(id, [0, 0.5, 1]), id);
    console.log(id.padEnd(18), JSON.stringify(r));
  }
  if (errs.length) console.log(errs.join("\n"));
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
