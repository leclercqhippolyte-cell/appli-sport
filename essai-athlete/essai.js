// Page d'essai : le même exercice avec le personnage actuel, le nouvel athlète ou ses muscles à nu.
(function () {
  "use strict";
  const T = window.THREE, A3 = window.Anim3D, At = window.Athlete, $ = s => document.querySelector(s);
  const LISTE = ["dc-convergent", "tirage-vertical", "rowing-machine", "pec-deck"];
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), doux = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  // une répétition : pause, effort (1,2 s), tenue, retour freiné (2,3 s)
  const T1 = 0.35, T2 = 1.55, T3 = 1.95, FIN = 4.25;
  function rythme(t) {
    if (t < T1) return { k: 0, e: 0.25 * t / T1, air: 1 };
    if (t < T2) { const u = (t - T1) / (T2 - T1); return { k: doux(Math.pow(u, 0.85)), e: 0.25 + 0.75 * doux(u * 3), air: 1 - 2 * doux(u) }; }
    if (t < T3) return { k: 1, e: 1, air: -1 };
    const u = (t - T3) / (FIN - T3); return { k: 1 - (0.35 * u + 0.65 * doux(u)), e: 1 - 0.75 * doux(u), air: -1 + 2 * doux(u) };
  }
  // chest press : pouce refermé sous la poignée, dos plus près du dossier, épaules moins avancées en fin de poussée
  window.Body3D.GRIPS.presse = { f: [58, 80, 50], t: [70, 10, 5], o: [10, 40, 50] };
  const prise0 = A3.X["dc-convergent"].A.a.grip, avancee0 = A3.X["dc-convergent"].B.a.prot;
  function reglePose(neuf) { // le personnage actuel garde la pose de l'appli
    const x = A3.X["dc-convergent"]; for (const q of [x.A, x.B]) { q.a.grip = neuf ? "presse" : prise0; q.sz = neuf ? -0.025 : 0; } x.B.a.prot = neuf ? 0.55 : avancee0;
  }
  const canvas = $("#c"), r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.NeutralToneMapping;
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.setClearColor(0, 0);
  let mode = "peau", exo = LISTE[0], st = null, az = -54, el = 8, but = null, zoom = 0, zoomBut = 0, t = 0, avant = 0, lecture = !matchMedia("(prefers-reduced-motion: reduce)").matches, demande = 0, tour = 0;
  function eclaire(s) { // lumière plus contrastée : clé chaude, contre-jour froid
    s.traverse(o => {
      if (o.isHemisphereLight) o.intensity = 0.85;
      if (o.isDirectionalLight && o.castShadow) { o.intensity = 2.7; o.color.set(0xfff3e6); o.shadow.mapSize.set(2048, 2048); o.shadow.normalBias = 0.012; o.shadow.radius = 4; o.shadow.intensity = 0.8; }
      else if (o.isDirectionalLight && o.position.z < 0) { o.intensity = 2.1; }
    });
  }
  async function monte() {
    const moi = ++tour; $("#etat").hidden = false;
    try {
      const neuf = mode !== "avant", [vieux, B] = await Promise.all([A3.load("../3d/", exo), neuf ? At.load("3d/") : null]);
      if (moi !== tour) return;
      if (st) { if (st.F.libere) st.F.libere(); st.dispose(); }
      reglePose(neuf); At.actif(neuf); st = A3.stage(neuf ? B : vieux, exo); At.actif(false);
      st.set(0);
      if (neuf) { eclaire(st.scene); { const d = performance.now(); st.F.prepare(st); window.duree = Math.round(performance.now() - d); } st.F.ecorche(mode === "muscles" ? 1 : 0); }
      $("#etat").hidden = true; taille(); dessine();
    } catch (e) { console.error(e); $("#etat").textContent = "Le personnage n'a pas pu être chargé."; }
  }
  function taille() { const v = $("#vue"); r.setSize(v.clientWidth, v.clientHeight, false); }
  function image() {
    if (!st) return;
    const q = rythme(t);
    st.set(q.k); if (st.F.anime) st.F.anime(q.k, q.e, q.air);
    const w = canvas.clientWidth, h = canvas.clientHeight; st.view(az, el, w / h);
    if (zoom > 0.001) { // rapproche la caméra du buste
      const c = st.camera, p = st.F.P("spine01").clone().lerp(st.F.P("spine03"), 0.25), d = c.position.clone().sub(p), n = d.clone().normalize();
      const b = n.multiplyScalar(1.12 / Math.tan(c.fov * Math.PI / 360) * 0.55 / Math.min(1, w / h)).add(p), dir = c.getWorldDirection(new T.Vector3()).multiplyScalar(d.length()).add(c.position);
      c.position.lerp(b, zoom); c.lookAt(dir.lerp(p, zoom)); c.updateMatrixWorld();
    }
    r.render(st.scene, st.camera);
  }
  function boucle(now) {
    demande = 0; const dt = Math.min(0.05, (now - avant) / 1000); avant = now; let encore = lecture;
    if (lecture) t = (t + dt) % FIN;
    if (but) { const u = clamp((now - but.t) / 450, 0, 1), e = doux(u); az = but.a + (but.b - but.a) * e; el = but.c + (but.d - but.c) * e; if (u < 1) encore = true; else but = null; }
    if (Math.abs(zoomBut - zoom) > 0.002) { zoom += (zoomBut - zoom) * Math.min(1, dt * 9); encore = true; } else zoom = zoomBut;
    image(); if (encore) dessine();
  }
  function dessine() { if (!demande) { if (!lecture && !but) avant = performance.now() - 16; demande = requestAnimationFrame(boucle); } }
  const presse = (el_, f) => { for (const b of el_.querySelectorAll("button")) b.setAttribute("aria-pressed", f(b)); };
  function vues() {
    const box = $("#vues"); box.textContent = ""; const L = A3.viewsOf(A3.X[exo]), v = L.find(x => x[0] === A3.X[exo].view) || L[1]; az = v[2]; el = v[3];
    for (const [k, nom, a, e] of L) { const b = document.createElement("button"); b.textContent = nom; b.setAttribute("aria-pressed", k === v[0]);
      b.addEventListener("click", () => { let f = a; while (f - az > 180) f -= 360; while (f - az < -180) f += 360; but = { a: az, b: f, c: el, d: e, t: performance.now() }; presse(box, x => x === b); dessine(); }); box.append(b); }
  }
  for (const id of LISTE) { const o = document.createElement("option"); o.value = id; o.textContent = EXERCISES.find(e => e.id === id).n; $("#exo").append(o); }
  $("#exo").addEventListener("change", e => { exo = e.target.value; vues(); monte(); });
  $("#modes").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const m = b.dataset.m, simple = m !== "avant" && mode !== "avant"; mode = m; presse($("#modes"), x => x === b);
    if (simple && st && st.F.ecorche) { st.F.ecorche(m === "muscles" ? 1 : 0); dessine(); } else monte(); });
  $("#zoom").addEventListener("click", e => { zoomBut = zoomBut ? 0 : 1; e.target.setAttribute("aria-pressed", !!zoomBut); dessine(); });
  $("#lire").addEventListener("click", e => { lecture = !lecture; e.target.textContent = lecture ? "Pause" : "Lecture"; dessine(); });
  let g = null;
  canvas.addEventListener("pointerdown", e => { g = { x: e.clientX, y: e.clientY, az, el }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", e => { if (!g) return; az = g.az - (e.clientX - g.x) * 0.45; if (e.pointerType === "mouse") el = clamp(g.el + (e.clientY - g.y) * 0.3, -8, 60); but = null; presse($("#vues"), () => false); dessine(); });
  for (const n of ["pointerup", "pointercancel"]) canvas.addEventListener(n, () => { g = null; });
  new ResizeObserver(() => { taille(); dessine(); }).observe($("#vue"));
  if (!lecture) $("#lire").textContent = "Lecture";
  // pour les vérifications : image figée à l'instant s (en secondes)
  window.Essai = { r, fige: (s, a, z) => { lecture = false; t = s; if (a != null) az = a; if (z != null) zoom = zoomBut = z; but = null; image(); }, pret: () => $("#etat").hidden, stage: () => st, FIN };
  vues(); monte();
})();
