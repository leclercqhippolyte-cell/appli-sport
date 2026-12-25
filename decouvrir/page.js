// Page de présentation : chaque chapitre lit son avancement (0 à 1) dans le défilement, et en déduit la pose du
// personnage, la caméra et l'état de ce qui l'entoure. Le défilement reste celui du navigateur.
{
  const $ = s => document.querySelector(s), S3 = window.Scene3D, html = document.documentElement;
  const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mel = (a, b, t) => a + (b - a) * t;
  const part = (x, a, b) => borne((x - a) / (b - a)), doux = t => t * t * (3 - 2 * t), R = Math.PI / 180;
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mmss = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
  const nb = n => Math.round(n).toLocaleString("fr-FR").replace(/\u202f/g, "\u00a0");
  const ecrit = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  const debutPage = performance.now();
  const titre = $("#titre");
  let libre = {}, W = innerWidth, H = innerHeight, petit = W <= 800, trois = false, horloge = 0;

  // ---------- chapitres ----------
  const chap = [...document.querySelectorAll(".ch")].map(el => ({ el, id: el.id, p: 0, but: 0, haut: 0, taille: 1 }));
  const C = Object.fromEntries(chap.map(c => [c.id, c]));
  // en mouvement réduit, chaque chapitre tient sur un écran et montre directement son résultat
  const FIXE = { debut: 0.6, seance: 0, technique: 0.36, muscles: 0, ordre: 0, salle: 0.5, historique: 1, "hors-ligne": 1, fin: 1 };
  if (calme) for (const c of chap) { c.el.style.setProperty("--n", 1); c.p = c.but = FIXE[c.id]; }
  function mesure() {
    W = innerWidth; H = innerHeight; petit = W <= 800;
    for (const c of chap) { c.haut = c.el.offsetTop; c.taille = c.el.offsetHeight; }
    // place laissée libre par les textes, pour y poser le personnage
    const bas = e => e.offsetTop + e.offsetHeight, tete = $(".tete").offsetHeight;
    libre = { tete, titre: titre.offsetHeight, pieds: $(".accroche").offsetTop - 8, s0: bas($("#seance .texte")) + 6, s1: H - $("#tel").offsetHeight, t1: $("#technique .texte").offsetTop - 4, f1: $(".bilan").offsetTop - 6 };
  }
  // va à un moment d'un chapitre
  function va(id, p) {
    const c = C[id];
    if (calme) { c.but = c.p = p; if (Math.abs(scrollY - c.haut) > H / 2) scrollTo(0, c.haut); return; }
    scrollTo({ top: c.haut + p * (c.taille - H) + 1, behavior: "smooth" });
  }

  // ---------- barre des chapitres ----------
  const HAUT = [26, 36, 30, 40, 32, 28, 36, 26, 32];
  chap.forEach((c, i) => {
    const li = document.createElement("li"), a = document.createElement("a"), s = document.createElement("span");
    a.href = "#" + c.id; a.style.setProperty("--h", HAUT[i] + "px"); s.textContent = c.el.dataset.nom;
    a.append(s); li.append(a); $("#barre").append(li); c.lien = a;
  });
  function barre() {
    const y = 34;
    let ici = 0;
    chap.forEach((c, i) => { if (c.haut <= scrollY + H * 0.5) ici = i; });
    chap.forEach((c, i) => { c.lien.classList.toggle("mis", i < ici || (i === ici && c.but > 0.85)); c.lien.classList.toggle("ici", i === ici); if (i === ici) c.lien.setAttribute("aria-current", "true"); else c.lien.removeAttribute("aria-current"); });
    const sous = chap.find(c => scrollY + y >= c.haut && scrollY + y < c.haut + c.taille);
    html.classList.toggle("nuit", !sous || sous.el.classList.contains("sombre"));
    html.style.setProperty("--fd", sous ? getComputedStyle(sous.el).getPropertyValue("--c") : "");
  }

  // ---------- répétitions faites en défilant ----------
  let reps = 0;
  const arme = {};
  function rep(nom, k) { if (k < 0.2) arme[nom] = true; else if (k > 0.9 && arme[nom]) { arme[nom] = false; reps++; } }

  // ---------- orientation : souris, et glisser pour tourner ----------
  let sx = 0, sxl = 0, tour = 0, prise = null;
  addEventListener("pointermove", e => {
    if (e.pointerType === "mouse") sx = e.clientX / W * 2 - 1;
    if (prise && e.pointerId === prise.id) tour = prise.t - (e.clientX - prise.x) * 0.45;
  }, { passive: true });
  addEventListener("pointerdown", e => { if (!e.target.closest("button,a,.tel")) prise = { id: e.pointerId, x: e.clientX, t: tour }; });
  for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => { prise = null; });

  // ---------- prises de vue ----------
  const TEINTE = { pecs: "#ff4f36", dos: "#1583ea", epaules: "#ef8a00", biceps: "#ee6a00", triceps: "#ec3f8c", quads: "#0fa35d", ischios: "#6fa300", fessiers: "#8348e6", mollets: "#067f73", abdos: "#0797a8" };
  // exercice montré, angle, point visé, hauteur et largeur du sujet (m)
  const MUSCLES = [
    ["pecs", "pec-deck", -35, [-0.1, 1.0, -0.2], 2.3, 2.1], ["dos", "tirage-vertical", -140, [-0.1, 1.05, 0.4], 2.5, 1.9], ["epaules", "elev-lat", 14, [0, 0.95, 0], 2.15, 2.0],
    ["biceps", "curl-halteres", 32, [0, 0.95, 0], 2.15, 1.3], ["triceps", "ext-poulie-nuque", -60, [0.1, 1.02, 0.35], 2.35, 2.2], ["quads", "front-squat", 35, [0, 0.95, 0], 2.2, 2.1],
    ["ischios", "leg-curl-debout", 130, [0, 0.95, 0.1], 2.25, 1.6], ["fessiers", "kb-swing", 118, [0, 0.95, 0.2], 2.15, 1.7], ["mollets", "mollets-debout", 150, [0, 1.05, 0.1], 2.4, 1.6], ["abdos", "releve-jambes", 45, [0, 1.25, 0], 2.7, 2.0]
  ];
  const PARC = [["chest-press-conv", "dc-convergent", -54, [-0.32, 0.95, -0.25], 2.5], ["tirage-vertical", "tirage-vertical", -130, [0, 1.05, 0.6], 2.2], ["row-machine", "rowing-machine", 128, [-0.15, 1.0, 0.45], 2.2], ["pec-deck", "pec-deck", -35, [0.1, 1.0, -0.45], 2.2]];

  function prises() {
    const f = [["debut", { exo: "dev-militaire-barre", teinte: TEINTE.epaules, disques: ["#ff8370", "#62b8ff"] }], ["seance", { exo: "di-halteres", teinte: TEINTE.pecs }], ["technique", { exo: "squat", teinte: TEINTE.quads, disques: ["#ff8370"], rayon: 0.62 }]];
    for (const [g, exo] of MUSCLES) f.push(["m-" + g, { exo, teinte: TEINTE[g] }]);
    for (const [q, exo] of PARC) f.push(["q-" + q, { exo, sansCorps: true }]);
    f.push(["fin", { exo: "sdt", teinte: TEINTE.dos, disques: ["#ff8370", "#ffcd38"] }]);
    return f;
  }
  // une scène après l'autre, pour garder la page fluide ; celles du chapitre à l'écran d'abord
  const file = [];
  async function charge() {
    for (const p of prises()) file.push(p);
    while (file.length) {
      const [nom, p] = file.shift(), s = S3.prepare(nom, p);
      await s.pret;
      S3.chauffe(nom); sale = true;
      await new Promise(r => (window.requestIdleCallback || setTimeout)(r, { timeout: 200 }));
    }
  }
  const presse = nom => { const i = file.findIndex(f => f[0] === nom); if (i > 0) file.unshift(...file.splice(i, 1)); };

  // dessins demandés pour cette image
  let vues = [], signature = "", sale = true;
  function vue(nom, k, c, r, apres) { presse(nom); vues.push({ nom, k, c, r, apres }); }
  function rectChapitre(c) {
    const y = Math.max(0, c.haut - scrollY), b = Math.min(S3.dims()[1], c.haut + c.taille - scrollY);
    return { x: 0, y, w: W, h: b - y };
  }
  // caméra : ppm = pixels par mètre
  const cam = (az, el, vise, ppm, ax, ay) => { const h = S3.dims()[1]; return { az: az + sxl * 6 + tour, el, vise, haut: h / ppm, ax, ay: ay * H / h }; };

  // ---------- 1. début : la barre porte le titre ----------
  function debut(c) {
    const k = doux(part(c.p, 0.04, 0.55)), z = petit ? 0 : doux(part(c.p, 0.05, 0.62));
    rep("debut", k);
    $("#geste").style.opacity = 1 - part(c.p, 0.1, 0.25);
    if (!trois) return;
    // bras tendus, le haut des disques est à 2,5 m : le titre doit encore tenir sous l'en-tête
    const ppm0 = petit ? Math.min(W / 1.8, (libre.pieds - libre.tete - libre.titre) / 2.47) : Math.min(H / 2.35, W / 2.2);
    const ppm = petit ? ppm0 : mel(ppm0, Math.min((0.965 * H - libre.tete) / (2.47 + libre.titre / ppm0), W / 2.2), z);
    const ay = petit ? (libre.pieds - ppm) / H : mel(0.57 + 0.66 * ppm / H, 0.965 - ppm / H, z);
    vue("debut", borne(k + (k < 0.02 && !calme ? 0.012 * (1 + Math.sin(horloge * 1.8)) : 0)), cam(0, 3, [0, 1, 0], ppm, 0.5, ay), rectChapitre(c), st => {
      // le bas du titre repose sur les disques
      const b = st.gripNow(), y = S3.projette(st, b.setX(0).setY(b.y + 0.232))[1] - (rectChapitre(c).y);
      titre.style.transform = `translateY(${(y - titre.offsetHeight).toFixed(1)}px) scale(${(ppm / ppm0).toFixed(4)})`;
      titre.style.visibility = "visible";
    });
  }

  // ---------- 2. séance d'exemple sur le téléphone ----------
  const tel = { kg: 26, rep: 10, cle: "" }, SER = [[0, 0.17, 0.33], [0.33, 0.5, 0.66], [0.66, 0.84, 1]]; // début de la série, fin, fin de la récup
  function moment(p) {
    for (let i = 0; i < 3; i++) { const [a, b, f] = SER[i]; if (p < b) return { i, ph: "serie", u: part(p, a, b) }; if (i < 2 && p < f) return { i, ph: "recup", u: part(p, b, f) }; }
    return { i: 2, ph: "fini", u: 1 };
  }
  function seance(c) {
    const m = moment(c.p), k = m.ph === "serie" ? (1 - Math.cos(m.u * 6 * Math.PI)) / 2 : 0;
    rep("seance", k);
    const cle = [m.i, m.ph, tel.kg, tel.rep].join();
    if (cle !== tel.cle) {
      tel.cle = cle;
      const faites = m.i + (m.ph === "serie" ? 0 : 1);
      $("#t-saisie").hidden = m.ph === "recup"; $("#t-saisie").style.display = m.ph === "recup" ? "none" : "";
      $("#t-recup").hidden = m.ph !== "recup";
      ecrit($("#t-serie"), m.ph === "fini" ? "3 séries faites" : `Série ${m.i + 1} sur 3`);
      ecrit($("#t-kg"), String(tel.kg)); ecrit($("#t-rep"), String(tel.rep));
      ecrit($("#t-go"), m.ph === "recup" ? "Reprendre" : m.ph === "fini" ? "Exercice suivant" : "Série faite · Récup");
      $("#t-barre s").style.transform = `scaleY(${faites / 3})`;
      const ol = $("#t-faites");
      while (ol.children.length > faites) ol.lastChild.remove();
      while (ol.children.length < faites) { const li = document.createElement("li"); li.innerHTML = "<span></span><b class=num></b><span></span>"; ol.append(li); }
      [...ol.children].forEach((li, i) => { ecrit(li.children[0], "Série " + (i + 1)); ecrit(li.children[1], `${tel.kg} kg × ${tel.rep}`); ecrit(li.children[2], i === faites - 1 && m.ph === "recup" ? "récup en cours" : i < 2 ? "récup " + ["1:28", "1:31"][i] : ""); });
    }
    if (m.ph === "recup") { const t = m.u * [88, 91][m.i]; ecrit($("#t-temps"), mmss(t)); $("#t-arc").style.strokeDashoffset = 1 - borne(t / 90); }
    if (!trois) return;
    const ppm = petit ? Math.min(W / 1.75, (libre.s1 - libre.s0) / 1.62) : Math.min(H / 2.3, W / 3.6);
    vue("seance", k, cam(mel(44, 18, c.p) , 6, [0, 0.72, -0.05], ppm, petit ? 0.5 : 0.37, petit ? (libre.s0 + ppm * 0.86) / H : 0.635), rectChapitre(c));
  }
  $("#t-go").addEventListener("click", () => { const m = moment(C.seance.but); if (m.ph === "serie") va("seance", SER[m.i][1] + 0.012); else if (m.ph === "recup") va("seance", SER[m.i][2] + 0.005); else va("technique", 0); });
  for (const b of document.querySelectorAll("[data-pas]")) b.addEventListener("click", () => { const q = b.dataset.pas; tel[q] = borne(tel[q] + +b.dataset.v, q === "kg" ? 2 : 1, q === "kg" ? 60 : 30); });

  // ---------- 3. technique : angles calculés sur le personnage ----------
  const NS = "http://www.w3.org/2000/svg", mes = $("#mesures");
  const trace = { genou: [], buste: [] };
  for (const q in trace) for (const cl of ["sec", "tr", "pt"]) { const e = document.createElementNS(NS, "path"); e.setAttribute("class", cl); mes.append(e); trace[q].push(e); }
  const legende = ["Genou", "Buste"].map(() => { const t = document.createElementNS(NS, "text"); mes.append(t); return t; });
  // angle au point o entre les directions vers a et b, dessiné à l'écran (rayon r)
  function coin(els, o, a, b, r, L) {
    const ua = Math.atan2(a[1] - o[1], a[0] - o[0]), ub = Math.atan2(b[1] - o[1], b[0] - o[0]);
    let d = ub - ua; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const pt = (t, q) => (o[0] + Math.cos(t) * q).toFixed(1) + " " + (o[1] + Math.sin(t) * q).toFixed(1), O = o[0].toFixed(1) + " " + o[1].toFixed(1);
    els[0].setAttribute("d", `M${O}L${pt(ua, r)}A${r} ${r} 0 0 ${d > 0 ? 1 : 0} ${pt(ub, r)}Z`);
    els[1].setAttribute("d", `M${pt(ub, L)}L${O}M${pt(ua, r)}A${r} ${r} 0 0 ${d > 0 ? 1 : 0} ${pt(ub, r)}`);
    els[2].setAttribute("d", `M${O}L${pt(ua, L)}`);
    return ua + d / 2;
  }
  function technique(c) {
    // deux descentes : la page descend, il descend
    const k = c.p < 0.55 ? doux(part(c.p, 0.08, 0.36)) * (1 - doux(part(c.p, 0.42, 0.55))) : doux(part(c.p, 0.62, 0.9));
    rep("technique", k);
    if (!trois) return;
    const ppm = petit ? Math.min(W / 1.5, (libre.t1 - libre.tete) / 2.05) : Math.min(H / 2.2, W / 3), az = mel(38, 90, doux(part(c.p, 0, 0.16)));
    vue("technique", k, cam(az, 4, [0, 0.95, 0], ppm, petit ? 0.5 : 0.6, petit ? (libre.t1 - ppm * 0.95) / H : 0.52), rectChapitre(c), st => {
      const y0 = rectChapitre(c).y, F = st.F, P = n => { const q = S3.projette(st, F.P(n)); return [q[0], q[1] - y0]; };
      const h = F.P("thigh.R"), g = F.P("shin.R"), a = F.P("foot.R"), b = F.P("pelvis"), n = F.P("neck01");
      const genou = h.clone().sub(g).angleTo(a.clone().sub(g)) / R, buste = n.clone().sub(b).angleTo(new S3.T.Vector3(0, 1, 0)) / R;
      ecrit($("#angle"), Math.round(genou) + "°");
      const face = part(Math.abs(Math.sin((az + sxl * 6 + tour) * R)), 0.88, 0.96);
      mes.style.visibility = face > 0.05 ? "visible" : "hidden"; mes.style.opacity = $("#technique").classList.contains("sans-tech") ? "" : face;
      const pg = P("shin.R"), ph = P("thigh.R"), pa = P("foot.R"), pb = P("pelvis"), pn = P("neck01"), r = ppm * 0.13;
      coin(trace.genou, pg, pa, ph, r, ppm * 0.4); trace.genou[2].setAttribute("d", `M${pg.join(" ")}L${pa.join(" ")}`);
      coin(trace.buste, pb, [pb[0], pb[1] - 100], pn, r * 1.5, ppm * 0.5);
      const pose = (t, x, y, s, an) => { t.setAttribute("x", x); t.setAttribute("y", y); t.setAttribute("text-anchor", an); ecrit(t, s); };
      pose(legende[0], Math.min(pg[0] + r + 14, W - 104), pg[1] + 6, `Genou ${Math.round(genou)}°`, "start");
      pose(legende[1], pb[0] - r * 0.6 - (petit ? 0 : 10), pb[1] - ppm * 0.42, `Buste ${Math.round(buste)}°`, "end");
    });
  }
  $("#tech").addEventListener("click", e => { const b = e.currentTarget, on = b.getAttribute("aria-checked") !== "true"; b.setAttribute("aria-checked", on); $("#technique").classList.toggle("sans-tech", !on); mes.style.opacity = on ? 1 : ""; });

  // ---------- 4. dix disques, dix muscles ----------
  const EXO = Object.fromEntries(EXERCISES.map(e => [e.id, e]));
  const bandes = MUSCLES.map(([g, exo], i) => {
    const G = GROUPS.find(x => x.id === g), n = EXERCISES.filter(e => e.g === g).length, b = document.createElement("button");
    b.type = "button"; b.className = "disque"; b.style.setProperty("--d", `var(--${g})`); b.setAttribute("aria-label", `${G.n}, ${n} exercices`);
    b.innerHTML = `<span class="v"></span><span class="o"><b></b><i><strong></strong><span></span></i></span>`;
    b.querySelector(".v").textContent = G.n; b.querySelector(".o b").textContent = G.n === "Ischio-jambiers" ? "Ischios" : G.n;
    b.querySelector("strong").textContent = n; b.querySelector("i span").textContent = "exercices, dont " + EXO[exo].n.toLowerCase();
    b.addEventListener("click", () => va("muscles", 0.03 + i / 9 * 0.94));
    $("#disques").append(b);
    return { b, n, v: b.querySelector(".v"), o: b.querySelector(".o"), t: b.querySelector(".o b") };
  });
  let zone = {};
  function mesureDisques() {
    const t = $(".titre-m"), y0 = t.offsetTop + t.offsetHeight + (petit ? 14 : 26), y1 = H - (petit ? 14 : 28), ferme = petit ? 27 : borne(W * 0.036, 34, 58), e = petit ? 5 : 9, bord = petit ? 0 : W * 0.034;
    const long = (petit ? y1 - y0 : W - 2 * bord) - 9 * e, ouvert = long - 10 * ferme;
    zone = { y0, y1, ferme, e, bord, ouvert };
    $("#disques").style.setProperty("--my", (y0 + y1) / 2);
    $("#disques").style.setProperty("--dy", y0 - 14);
    const lo = petit ? W - 36 : ouvert + ferme;
    for (const d of bandes) {
      d.o.style.setProperty("--ow", lo + "px");
      d.t.style.fontSize = "100px"; d.t.style.right = "auto";
      const l = d.t.offsetWidth; d.t.style.right = "";
      d.t.style.fontSize = Math.min(100 * lo * 0.94 / l, petit ? 74 : (y1 - y0) * 0.36) + "px";
    }
  }
  function muscles(c) {
    const f = calme ? Math.round((c.p - 0.03) / 0.94 * 9) : part(c.p, 0.03, 0.97) * 9, z = zone, epais = petit ? W - 36 : z.y1 - z.y0;
    const w = bandes.map((_, i) => doux(1 - part(Math.abs(i - f), 0.3, 0.7))), som = w.reduce((a, b) => a + b, 0) || 1;
    const rc = rectChapitre(c), oy = c.haut <= scrollY ? Math.min(0, c.haut + c.taille - scrollY - H) : c.haut - scrollY;
    let at = petit ? z.y0 : z.bord;
    bandes.forEach((d, i) => {
      const o = w[i] / som, l = z.ferme + o * z.ouvert, h = epais * mel(0.42 + 0.4 * (d.n - 4) / 19, 1, o), g = MUSCLES[i];
      const x = petit ? (W - h) / 2 : at, y = petit ? at : (z.y0 + z.y1) / 2 - h / 2, bw = petit ? h : l, bh = petit ? l : h;
      at += l + z.e;
      d.b.style.width = bw + "px"; d.b.style.height = bh + "px"; d.b.style.transform = `translate(${x}px,${y}px)`;
      d.v.style.opacity = 1 - part(o, 0, 0.18); d.o.style.opacity = part(o, 0.12, 0.5); d.o.children[1].style.opacity = part(o, 0.7, 0.95);
      d.b.setAttribute("aria-pressed", o > 0.6);
      if (o < 0.03) return;
      const u = borne(i - f, -0.5, 0.5), k = (1 + Math.cos(u * 4 * Math.PI)) / 2;
      if (o > 0.9) rep("m" + i, k);
      if (!trois) return;
      const ow = petit ? W - 36 : z.ouvert + z.ferme, oh = petit ? z.ouvert + z.ferme : epais, ppm = Math.min(oh * 0.9 / g[4], ow * 0.92 / g[5]);
      const Y = Math.max(rc.y, y + oy), B = Math.min(rc.y + rc.h, y + oy + bh);
      const alt = A3alt(g[1]) ? (u > 0 ? k : 2 + k) : k;
      vue("m-" + g[0], alt, cam(g[2] - u * 46, 5, g[3], ppm, (x + bw / 2) / W, (y + oy + bh * (petit ? 0.5 : 0.53)) / H), { x, y: Y, w: bw, h: B - Y });
    });
  }
  const A3alt = id => !!(window.Anim3D && Anim3D.X[id] && Anim3D.X[id].alt);

  // ---------- 5. charge selon la position ----------
  const POS = [["72,5", "8, 8, 8 et 7 répétitions, en 1er exercice"], ["67,5", "9, 8 et 8 répétitions, en 2e exercice"], ["60", "10 et 9 répétitions, en 3e exercice"]];
  const roue = $(".roue"), RANG = ["dc", "a", "b"];
  $("#grosse").innerHTML = '<div class="dc">Développé couché</div><div>Développé incliné</div><div>Écarté à la poulie</div>';
  roue.setAttribute("aria-hidden", "true");
  for (const ch of "72,5") { const s = document.createElement("span"); s.innerHTML = ch === "," ? "<i>,</i>" : [..."0123456789"].map(x => `<i>${x}</i>`).join(""); roue.append(s); }
  let pos = -1;
  function place(n) {
    if (n === pos) return;
    pos = n;
    [...roue.children].forEach((s, j) => { const x = POS[n][0][j]; s.classList.toggle("vide", x === undefined); if (x && x !== ",") for (const i of s.children) i.style.transform = `translateY(${-x * 100}%)`; });
    ecrit($("#reps"), POS[n][1]);
    [...$("#choix").children].forEach((b, i) => b.setAttribute("aria-pressed", i === n));
    grosses();
  }
  function grosses() {
    const g = $("#grosse"), l = petit ? W * 0.25 : Math.min(W * 0.125, 220), e = petit ? 8 : 14, x0 = petit ? (W - 3 * l - 2 * e) / 2 : W * 0.056;
    g.style.setProperty("--gl", l + "px"); g.style.setProperty("--gy", (petit ? 54 : 80) + "%"); g.style.setProperty("--gb", petit ? "100%" : x0 + 3 * l + 2 * e + 46 + "px");
    const hs = petit ? [0.27, 0.22, 0.2] : [0.6, 0.5, 0.43], ordre = pos === 0 ? [0, 1, 2] : pos === 1 ? [1, 0, 2] : [2, 0, 1];
    [...g.children].forEach((d, i) => { d.style.height = hs[i] * H + "px"; d.style.transform = `translate(${x0 + ordre[i] * (l + e)}px,-50%)`; });
  }
  function ordre(c) { place(calme ? Math.max(0, Math.round(c.p * 2)) : c.p < 0.34 ? 0 : c.p < 0.67 ? 1 : 2); }
  [...$("#choix").children].forEach((b, i) => b.addEventListener("click", () => va("ordre", [0.12, 0.5, 0.86][i])));

  // ---------- 6. matériel de la salle ----------
  const absent = new Set(), bas = {};
  function bouton(q, hote) {
    const E = EQUIP_LIST.find(e => e.id === q), b = document.createElement("button");
    b.type = "button"; b.setAttribute("aria-pressed", "true");
    if (hote.id === "machines") { const s = document.createElement("span"); s.textContent = E.s; b.append(s); } else b.textContent = E.s;
    b.addEventListener("click", () => { if (!absent.delete(q)) absent.add(q); b.setAttribute("aria-pressed", !absent.has(q)); compte(); });
    hote.append(b);
    return b;
  }
  const cases = PARC.map(([q]) => { bas[q] = 0; return bouton(q, $("#machines")); });
  for (const q of ["halteres", "barre", "banc-plat", "poulie", "vis-a-vis"]) bouton(q, $("#libre"));
  // même règle que l'appli : un exercice reste si chaque matériel nécessaire est là (une liste = l'un ou l'autre)
  const la = n => (Array.isArray(n) ? n.some(q => !absent.has(q)) : !absent.has(n));
  let montre = 130, faisables = EXERCISES.length;
  function compte() { faisables = EXERCISES.filter(e => e.need.every(la)).length; ecrit($("#faisables"), faisables + " exercices faisables."); if (calme) montre = faisables; }
  function salle(c) {
    montre += Math.sign(faisables - montre) * Math.min(Math.abs(faisables - montre), 1);
    ecrit($("#compte"), String(montre));
    PARC.forEach(([q, , az, vise, larg], i) => {
      const but = absent.has(q) ? 1 : 0;
      bas[q] = calme ? but : Math.abs(but - bas[q]) < 0.004 ? but : mel(bas[q], but, 0.14);
      if (!trois || bas[q] > 0.99) return;
      const r = cases[i].getBoundingClientRect(), rc = rectChapitre(c), pied = 58, y = Math.max(r.top, rc.y), b = Math.min(r.bottom - pied, rc.y + rc.h);
      const h = r.height - pied, ppm = Math.min(h / 2.45, r.width / larg * 1.08);
      vue("q-" + q, 0, cam(az + mel(-32, 32, c.p), 7, vise, ppm, (r.left + r.width / 2) / W, (r.bottom - pied - ppm * 1.2 + bas[q] * h * 1.1) / H), { x: Math.max(0, r.left - 10), y, w: r.width + 20, h: b - y });
    });
  }

  // ---------- 7. mur des séances (exemple) ----------
  const mur = $("#mur"), mx = mur.getContext("2d"), css = getComputedStyle(html), coul = g => css.getPropertyValue("--" + g).trim();
  const TYPES = [["Haut du corps", [["pecs", 4], ["pecs", 3], ["dos", 4], ["dos", 3], ["epaules", 3], ["triceps", 3]], 9100, 60], ["Dos et biceps", [["dos", 4], ["dos", 4], ["dos", 3], ["biceps", 3], ["biceps", 3]], 7900, 58], ["Jambes", [["quads", 4], ["quads", 4], ["ischios", 3], ["fessiers", 3], ["mollets", 4]], 12100, 64], ["Épaules et abdos", [["epaules", 4], ["epaules", 4], ["epaules", 3], ["abdos", 3]], 5200, 47]];
  const seances = Array.from({ length: 46 }, (_, i) => {
    const t = TYPES[(i * 3 + 1) % 4], a = (i * 37 % 11) / 11, d = new Date(2026, 8, 7 + Math.round(i * 107 / 45));
    return { nom: t[0], d, dis: t[1].filter((_, j) => !(j === t[1].length - 1 && i % 5 === 2)), kg: Math.round(t[2] * (0.8 + 0.2 * i / 45) * (0.95 + 0.1 * a) / 5) * 5, min: t[3] + (i * 7 % 9) - 4 };
  });
  let survol = -1, murCle = "";
  function grille() {
    const cols = petit ? 4 : 8, rangs = Math.ceil(46 / cols), g = petit ? 14 : W * 0.034, y0 = H * (petit ? 0.33 : 0.41), y1 = H - (petit ? 172 : 62);
    return { cols, g, y0, cw: (W - 2 * g) / cols, ch: (y1 - y0) / rangs };
  }
  function historique(c) {
    const cle = [c.p.toFixed(4), survol, W, H].join();
    if (cle === murCle) return;
    murCle = cle;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (mur.width !== Math.round(mur.clientWidth * dpr) || mur.height !== Math.round(mur.clientHeight * dpr)) { mur.width = Math.round(mur.clientWidth * dpr); mur.height = Math.round(mur.clientHeight * dpr); }
    mx.setTransform(dpr, 0, 0, dpr, 0, 0); mx.clearRect(0, 0, W, H);
    const G = grille(), rebond = t => { const s = 1.4; t -= 1; return t * t * ((s + 1) * t + s) + 1; };
    let kg = 0, n = 0;
    seances.forEach((s, i) => {
      const t = part(c.p, 0.02 + i / 46 * 0.68, 0.02 + i / 46 * 0.68 + 0.16);
      if (t <= 0) return;
      if (t > 0.75) { kg += s.kg; n++; }
      const x = G.g + (i % G.cols) * G.cw + (1 - doux(part(t, 0, 0.5))) * W, y = G.y0 + (Math.floor(i / G.cols) + 0.5) * G.ch, l = G.cw * 0.86, gros = i === survol ? 1.16 : 1;
      mx.fillStyle = "#aab8c8"; mx.beginPath(); mx.roundRect(x, y - 3, l, 6, 3); mx.fill();
      mx.fillStyle = "#7f90a4"; mx.beginPath(); mx.roundRect(x + l * 0.09, y - G.ch * 0.16, l * 0.035, G.ch * 0.32, 2); mx.fill();
      const pw = l * 0.112;
      s.dis.forEach(([m, q], j) => {
        const u = part(t, 0.35 + j * 0.07, 0.65 + j * 0.07);
        if (u <= 0) return;
        const h = G.ch * (0.34 + q * 0.14) * gros, dy = -(1 - rebond(u)) * G.ch * 2.4;
        mx.globalAlpha = part(u, 0, 0.25); mx.fillStyle = coul(m); mx.beginPath(); mx.roundRect(x + l * 0.16 + j * (pw + l * 0.03), y - h / 2 + dy, pw, h, Math.min(6, pw * 0.35)); mx.fill(); mx.globalAlpha = 1;
      });
    });
    ecrit($("#total"), nb(kg)); ecrit($("#nbs"), String(n));
    const s = seances[survol >= 0 ? survol : Math.max(0, n - 1)];
    ecrit($("#lecture"), n ? `${s.d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, x => x.toUpperCase())} : ${s.nom}, ${s.min} min, ${nb(s.kg)} kg. Données d'exemple.` : "");
  }
  mur.addEventListener("pointermove", e => { const G = grille(), x = Math.floor((e.offsetX - G.g) / G.cw), y = Math.floor((e.offsetY - G.y0) / G.ch), i = y * G.cols + x; survol = x >= 0 && x < G.cols && y >= 0 && i < 46 ? i : -1; });
  mur.addEventListener("pointerleave", () => { survol = -1; });

  // ---------- 8. les barres du réseau tombent, le chrono reste ----------
  const antennes = [...$("#reseau").children];
  antennes.forEach((a, i) => a.style.setProperty("--h", 34 + i * 22));
  function horsLigne(c) {
    ecrit($("#chrono"), mmss((performance.now() - debutPage) / 1000));
    antennes.forEach((a, j) => {
      const t = part(c.p, 0.1 + (3 - j) * 0.15, 0.36 + (3 - j) * 0.15), s = j % 2 ? 1 : -1;
      a.style.transform = `translate(${s * t * 6}vw,${t * t * 130}vh) rotate(${s * t * t * 38}deg)`;
      a.style.transformOrigin = s > 0 ? "100% 100%" : "0 100%";
    });
  }

  // ---------- 9. la barre se repose ----------
  let pose = null, bouge = 0;
  function fin(c) {
    const k = 1 - doux(part(c.p, 0.12, 0.6)), pose1 = k < 0.015;
    if (pose1 !== pose) {
      const e = $("#choc"), t = $("#fini");
      e.classList.toggle("fin-attend", !pose1);
      ecrit(t.children[0], pose1 ? "Séance" : "Reposez"); ecrit(t.children[1], pose1 ? "terminée." : "la barre.");
      if (pose1 && pose !== null && !calme) { for (const x of [e, t]) { x.classList.remove("choc"); void x.offsetWidth; x.classList.add("choc"); } bouge = performance.now(); }
      pose = pose1;
    }
    ecrit($("#b-reps"), String(reps)); ecrit($("#b-duree"), mmss((performance.now() - debutPage) / 1000)); ecrit($("#b-metres"), (chemin / 96 * 0.0254).toFixed(1).replace(".", ",") + " m");
    if (!trois) return;
    const ppm = petit ? Math.min(W / 2.0, H / 3.4) : Math.min(H / 2.55, W / 2.9), q = (performance.now() - bouge) / 420;
    vue("fin", k, cam(mel(-24, 14, c.p), 6, [0, 1, 0], ppm, 0.5, (petit ? libre.f1 / H : 0.93) - ppm / H + (q < 1 ? Math.sin(q * 15) * (1 - q) * 0.012 : 0)), rectChapitre(c));
  }

  // ---------- boucle ----------
  const FAIRE = { debut, seance, technique, muscles, ordre, salle, historique, "hors-ligne": horsLigne, fin };
  let rendue = 0, lent = 16, baisse = 0, chemin = 0, sy = scrollY, avant = performance.now();
  function image(t) {
    requestAnimationFrame(image);
    const dt = Math.min(0.05, (t - avant) / 1000); avant = t; horloge += dt;
    chemin += Math.abs(scrollY - sy); if (scrollY !== sy) barre(); sy = scrollY;
    sxl += (sx - sxl) * (1 - Math.exp(-dt * 5));
    if (!prise) tour *= Math.exp(-dt * 3);
    if (Math.abs(tour) < 0.05) tour = 0;
    vues = [];
    for (const c of chap) {
      const vu = c.haut < scrollY + H + 40 && c.haut + c.taille > scrollY - 40;
      if (!calme) c.but = borne((scrollY - c.haut) / Math.max(1, c.taille - H));
      // l'avancement suit le défilement avec un léger élan
      c.p = calme || !vu || Math.abs(c.but - c.p) < 0.00004 ? c.but : mel(c.p, c.but, 1 - Math.exp(-dt * 11));
      if (vu) FAIRE[c.id](c);
    }
    if (!trois) return;
    const sig = vues.map(v => [v.nom, v.k.toFixed(4), v.c.az.toFixed(2), v.c.haut.toFixed(3), v.c.ax.toFixed(4), v.c.ay.toFixed(4), Object.values(v.r).map(Math.round)].join()).join("|");
    if (sig === signature && !sale) return;
    // téléphone trop lent : l'image perd un peu de finesse plutôt que de la fluidité
    if (t - rendue < 200) { lent = lent * 0.92 + (t - rendue) * 0.08; if (lent > 30 && t - baisse > 1500 && S3.allege()) { baisse = t; lent = 16; } }
    rendue = t;
    signature = sig; sale = false;
    S3.debut();
    for (const v of vues) { const st = S3.dessine(v.nom, v.k, v.c, v.r); if (st && v.apres) v.apres(st); }
  }
  function tout() { mesure(); mesureDisques(); if (trois) S3.taille(); if (pos >= 0) grosses(); murCle = ""; sale = true; barre(); }

  html.classList.toggle("trois", trois = !!S3 && S3.possible());
  html.classList.toggle("sans3d", !trois);
  if (trois) { S3.demarre(document.body.dataset.trois || "../3d/"); titre.style.visibility = "hidden"; charge(); setTimeout(() => { if (titre.style.visibility === "hidden") titre.style.visibility = "visible"; }, 2500); }
  tout(); compte(); place(0);
  if (document.fonts) document.fonts.ready.then(tout);
  let large = innerWidth, haute = innerHeight;
  addEventListener("resize", () => { if (petit && innerWidth === large && Math.abs(innerHeight - haute) < 140) { H = innerHeight; return; } large = innerWidth; haute = innerHeight; tout(); });
  window.Page = { va, C, S3 };
  requestAnimationFrame(image);
}
