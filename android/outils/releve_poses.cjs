// Relève dans l'appli web le mouvement de la chest press, pour que l'appli Android le joue à l'identique :
// place de chaque os sur tout le mouvement, nuage de points du cadrage, muscles ciblés.
//   node android/outils/releve_poses.cjs <dossier de travail> [--images]   (--images : vues web de comparaison)
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const RACINE = path.join(__dirname, "..", ".."), OUT = process.argv[2], EXO = "dc-convergent", N = 41;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css" };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = http.createServer((q, r) => {
    const f = path.join(RACINE, decodeURIComponent(q.url.split("?")[0]));
    if (!f.startsWith(RACINE) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
  }).listen(0);
  const nav = await chromium.launch(), page = await nav.newPage({ viewport: { width: 500, height: 900 } });
  await page.goto(`http://localhost:${srv.address().port}/apercu-3d.html#${EXO}`);
  const d = await page.evaluate(async ([id, N]) => {
    const B = await Anim3D.load("3d/", id), st = Anim3D.stage(B, id), F = st.F, T = THREE, poses = [];
    for (let i = 0; i < N; i++) {
      st.set(i / (N - 1));
      F.names.forEach((_, j) => { // sommet au repos p -> q·p + t
        const q = F.Qw[j], t = F.h0[j].clone().applyQuaternion(q).negate().add(F.Pw[j]);
        poses.push(q.x, q.y, q.z, q.w, t.x, t.y, t.z);
      });
    }
    const nuage = [], dyn = st.scene.children.filter(o => o.isGroup && o !== F.root), os = ["head", "neck01", "spine01", "spine03", "pelvis", ...["upperarm", "forearm", "hand", "thigh", "shin", "foot", "toes"].flatMap(n => [n + ".L", n + ".R"])];
    for (const k of [0, 0.5, 1]) { // mêmes points que sample() de anims3d.js
      st.set(k); st.scene.updateMatrixWorld(true);
      for (const n of os) nuage.push(...F.P(n).toArray(), ...F.tail(n).toArray());
      nuage.push(...F.P("head").clone().add(new T.Vector3(0, 0.24, 0.02).applyQuaternion(F.Qw[F.ix.head])).toArray());
      for (const g of dyn) g.traverse(m => {
        if (!m.isMesh || m.userData.horsCadre) return;
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        const b = m.geometry.boundingBox;
        for (let i = 0; i < 8; i++) nuage.push(...new T.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(m.matrixWorld).toArray());
      });
    }
    const X = Anim3D.X[id], Z = B.J.zones, ix = l => l.map(n => Z.indexOf(n) + 1);
    return { n: N, poses, nuage, buste: new T.Vector3(0, 0, 1).applyQuaternion(F.Qw[F.ix.spine02]).toArray(), cibles: ix(X.zt), secondaires: ix(X.zs), place: X.props[0][2].pos, m: [X.A.m, X.B.m], vues: st.views };
  }, [EXO, N]);
  fs.writeFileSync(path.join(OUT, "poses.json"), JSON.stringify(d));
  console.log("os", d.poses.length / 7 / N, "points", d.nuage.length / 3, JSON.stringify({ ...d, poses: 0, nuage: 0 }));
  if (process.argv.includes("--images")) for (const [v, p] of [["34", 0.05], ["face", 0.55], ["profil", 0.05], ["dos", 0.3]]) {
    await page.evaluate(([v, p]) => { View3D.seek(p); View3D.setView(v); }, [v, p]);
    await page.waitForTimeout(2500);
    await page.locator(".v3w").screenshot({ path: path.join(OUT, `web-${v}.png`) });
  }
  await nav.close(); srv.close();
})();
