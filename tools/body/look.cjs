// Capture de la planche 3D : node tools/body/look.cjs "<requête>" <sortie.png> [largeur]
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "../..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".bin": "application/octet-stream", ".jpg": "image/jpeg", ".png": "image/png", ".css": "text/css" };
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split("?")[0]);
  const f = path.join(ROOT, u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
(async () => {
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  const port = srv.address().port;
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: +(process.argv[4] || 1200), height: 600 } });
  const errs = [];
  p.on("console", m => { if (m.type() === "error" || m.type() === "warning") errs.push(m.text()); });
  p.on("pageerror", e => errs.push("uncaught: " + e.message));
  await p.goto(`http://127.0.0.1:${port}/tools/body/look.html?${process.argv[2]}`);
  await p.waitForFunction(() => document.title === "ok" || document.title === "erreur", null, { timeout: 120000 });
  await p.screenshot({ path: process.argv[3], fullPage: true });
  console.log(await p.title(), errs.length ? errs.slice(0, 8).join("\n") : "aucune erreur JS");
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
