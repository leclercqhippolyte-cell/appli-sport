// Relève dans l'atelier 3D (scripts à la racine du dépôt) tout ce que l'appli Android joue sans refaire les calculs : pour chaque exercice, la place des os
// et des pièces du matériel sur tout le mouvement, le matériel dessiné par le code, le cadrage et les données techniques.
// Les machines de 3d/machines ne sont pas recopiées : on note seulement quelle pièce bouge et comment.
//   node android/outils/releve.cjs <dossier de travail> [ids…]
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const RACINE = path.join(__dirname, "..", ".."), OUT = process.argv[2], IDS = process.argv.slice(3), N = 25;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg" };
const SCRIPTS = ["lib/three-lite.js", "data.js", "exos.js", "anim3d.js", "anims3d.js", "exos3d.js", "machines3d.js", "athlete.js", "view3d.js"];
// deux fonctions internes sont rendues visibles : le nuage de points du cadrage et le calcul des données techniques
const OUVRE = {
  "anims3d.js": [["return { scene, camera, F, set,", "return { sample, dyn, stat, fades, scene, camera, F, set,"]],
  "view3d.js": [["window.View3D = {", "window.View3D = { Tech,"]]
};

// ---------- dans la page ----------
function prepare() {
  const T = THREE, X = Anim3D.X, noms = new Map(), J = {};
  const base = Anim3D.PROPS.machine;
  Anim3D.PROPS.machine = (c, nom, o) => { c.machines = [...(c.machines || []), nom]; window.enCours.push([nom, !!(o && o.retourne)]); return base(c, nom, o); };
  const b64 = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  const f32 = l => b64(new Float32Array(l));
  const signe = M => M.map(m => m.map(x => (Math.abs(x) < 5e-6 ? 0 : x).toFixed(5)).join()).join("|");
  const nomMat = m => { // nom de la matière : celui de MAT qui a la même couleur et la même rugosité
    for (const [k, v] of Object.entries(Anim3D.K.MAT)) if (m.color && v.color.getHex() === m.color.getHex() && v.roughness === m.roughness) return k;
    return "";
  };
  Body3D.sansCorrection = true; // la peau est corrigée dans l'appli (trois/Peau.kt) : ici, seuls les os comptent
  window.releve = async (id, N) => {
    window.enCours = [];
    const B = await Anim3D.load("3d/", id), st = Anim3D.stage(B, id), F = st.F, spec = X[id];
    for (const [nom] of window.enCours) J[nom] = J[nom] || await (await fetch(`3d/machines/${nom}.json`)).json();
    const ks = []; // bras alternés : k de 0 à 1, puis de 2 à 3
    for (const d of spec.alt ? [0, 2] : [0]) for (let i = 0; i < N; i++) ks.push(d + i / (N - 1));
    const tech = new View3D.Tech(st, null), os = [], objets = [], mesures = tech.items.map(() => []);
    for (const r of [st.stat, st.dyn]) r.traverse(m => {
      if ((!m.isMesh && !m.isLine) || !m.visible) return;
      for (let p = m; p; p = p.parent) if (!p.visible) return;
      objets.push({ m, M: [], fige: r === st.stat });
    });
    const U = new T.Vector3(0, 1, 0), v = (a, i) => new T.Vector3(a.getX(i), a.getY(i), a.getZ(i));
    for (const k of ks) {
      st.set(k); st.scene.updateMatrixWorld(true);
      F.names.forEach((_, j) => { // sommet au repos p -> q·p + t
        const q = F.Qw[j], t = F.h0[j].clone().applyQuaternion(q).negate().add(F.Pw[j]);
        os.push(q.x, q.y, q.z, q.w, t.x, t.y, t.z);
      });
      for (const o of objets) {
        let w = o.m.matrixWorld;
        if (o.m.isLine) { // câble dessiné d'un trait : cylindre de hauteur 1 étiré entre ses deux bouts
          const p = o.m.geometry.attributes.position, a = v(p, 0), d = v(p, 1).sub(a), L = d.length() || 1e-6;
          w = new T.Matrix4().compose(a.addScaledVector(d, 0.5), new T.Quaternion().setFromUnitVectors(U, d.clone().divideScalar(L)), new T.Vector3(1, L, 1));
        }
        o.M.push(w.clone());
      }
      tech.items.forEach((it, i) => {
        const r = it.draw(), P = l => l.flatMap(p => p.toArray()), pl = it.plane();
        mesures[i].push({
          v: r.v, txt: r.txt(r.v), court: r.short ? r.short(r.v) : r.txt(r.v), legende: r.legend || null, fondu: r.fade ?? 1, plan: pl ? pl.normalize().toArray() : null,
          traits: (r.lines || []).map(P), pointilles: (r.dashed || []).map(P), arcs: (r.arcs || []).map(P), fleches: (r.arrows || []).map(P),
          en: r.at.toArray(), bouts: r.ends ? P(r.ends) : null, pointe: r.tip ? r.tip.toArray() : null, genre: r.kind || null, hanche: r.hip ? r.hip.toArray() : null
        });
      });
    }
    // regroupe les objets qui bougent ensemble et s'estompent ensemble
    const lots = new Map(), cyl = new T.CylinderGeometry(0.0032, 0.0032, 1, 8), palette = [], sols = [];
    const estompe = m => { const f = m.userData.fade; return f ? { mode: f.mode, axe: f.axis.toArray(), lim: f.lim } : null; };
    for (const { m, M } of objets) {
      const g = m.isLine ? cyl : m.geometry;
      if (m.userData.horsCadre) { // ombre au sol d'une machine : [centre x, centre z, demi-largeur, demi-profondeur, sens]
        const b = new T.Box3().setFromBufferAttribute(g.attributes.position), e = M[0].elements, s = e[0] < 0 ? -1 : 1;
        sols.push([e[12], e[14], b.max.x, b.max.y, s]); continue;
      }
      const inv = M[0].clone().invert(), R = M.map(x => x.clone().multiply(inv)), bouge = R.some(x => x.elements.some((e, i) => Math.abs(e - (i % 5 ? 0 : 1)) > 2e-5));
      const f = estompe(m.material), lire = x => [0, 4, 8, 12, 1, 5, 9, 13, 2, 6, 10, 14].map(i => x.elements[i]);
      if (g.attributes.matiere) { // pièce d'une machine Blender
        const [nom] = window.enCours.find(([n]) => J[n].groupes.some(q => q[1] === g.attributes.position.count && q[2] === g.index.count));
        const q = J[nom].groupes.find(q => q[1] === g.attributes.position.count && q[2] === g.index.count);
        lots.set("m" + lots.size, { machine: nom, groupe: q[0], fondu: f, ombre: m.receiveShadow, M: M.some(x => signe([lire(x)]) !== signe([lire(M[0])])) ? M.map(lire) : [lire(M[0])] });
        continue;
      }
      const mv = bouge ? R.map(lire) : null, cle = (mv ? signe(mv) : "fixe") + JSON.stringify(f);
      if (!lots.has(cle)) lots.set(cle, { fondu: f, ombre: true, M: mv, P: [], N: [], C: [], I: [], n: 0 });
      const L = lots.get(cle), mat = m.isLine ? Anim3D.K.MAT.rubber : m.material, c = [mat.color.getHex(), mat.roughness ?? 0.6, mat.metalness ?? 0, nomMat(mat)], kc = JSON.stringify(c);
      let ip = palette.findIndex(p => JSON.stringify(p) === kc); if (ip < 0) ip = palette.push(c) - 1;
      const p = g.attributes.position, nn = g.attributes.normal, nm = new T.Matrix3().getNormalMatrix(M[0]), inverse = M[0].determinant() < 0;
      for (let i = 0; i < p.count; i++) {
        L.P.push(...v(p, i).applyMatrix4(M[0]).toArray()); L.N.push(...v(nn, i).applyMatrix3(nm).normalize().toArray()); L.C.push(ip);
      }
      const ix = g.index ? [...g.index.array] : [...Array(p.count).keys()];
      for (let i = 0; i < ix.length; i += 3) L.I.push(L.n + ix[i], L.n + ix[i + (inverse ? 2 : 1)], L.n + ix[i + (inverse ? 1 : 2)]);
      L.n += p.count;
    }
    const nuage = st.sample().flatMap(p => p.toArray());
    st.set(0);
    const ZN = B.J.zones, ix = l => l.map(n => ZN.indexOf(n) + 1), e = EXERCISES.find(x => x.id === id);
    const r = {
      id, n: ks.length, alterne: !!spec.alt, os: f32(os), nuage: f32(nuage), buste: new T.Vector3(0, 0, 1).applyQuaternion(F.Qw[F.ix.spine02]).toArray(),
      cibles: ix(spec.zt || [e.z]), secondaires: ix(spec.zs || e.s), vues: st.views, vue: (st.views.find(q => q[0] === spec.view) || st.views[1])[0], allonge: spec.fam === "lie",
      machines: window.enCours, sols, palette, spec: spec.accessoires ?? null,
      lots: [...lots.values()].map(l => ({ ...l, M: l.M && f32(l.M.flat()), ...(l.P && { P: f32(l.P), N: f32(l.N), C: b64(new Uint8Array(l.C)), I: b64(new Uint32Array(l.I)) }) })),
      legende: View3D.legendItems(id), mesures: tech.items.map((it, i) => ({ cle: it.key, etapes: mesures[i] }))
    };
    st.dispose();
    return r;
  };
  return EXERCISES.map(e => e.id).filter(id => X[id]);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split("?")[0]);
    if (u === "/") { r.writeHead(200, { "content-type": "text/html" }); return r.end("<!doctype html><meta charset=utf-8>" + SCRIPTS.map(s => `<script src="${s}"></script>`).join("")); }
    const f = path.join(RACINE, u);
    if (!f.startsWith(RACINE) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    let b = fs.readFileSync(f);
    for (const [a, c] of OUVRE[u.slice(1)] || []) { const t = b.toString(); if (!t.includes(a)) throw new Error(`${u} a changé : « ${a} » introuvable`); b = t.replace(a, c); }
    r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(b);
  }).listen(0);
  const nav = await chromium.launch(), adr = `http://localhost:${srv.address().port}/`;
  let file = null, faits = 0;
  await Promise.all([0, 1, 2].map(async () => {
    const page = await nav.newPage();
    page.on("pageerror", e => console.error("page :", e.message));
    await page.goto(adr);
    const tous = await page.evaluate(prepare);
    file = file || (IDS.length ? IDS : tous);
    for (let id; (id = file.shift());) {
      try { fs.writeFileSync(path.join(OUT, id + ".json"), JSON.stringify(await page.evaluate(([i, n]) => window.releve(i, n), [id, N]))); faits++; }
      catch (e) { console.error(id, ":", e.message.split("\n").slice(0, 3).join(" ")); process.exitCode = 1; }
    }
  }));
  console.log(faits, "exercices relevés");
  await nav.close(); srv.close();
})();
