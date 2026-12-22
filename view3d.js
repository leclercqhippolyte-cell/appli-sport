// Visionneuse 3D d'un exercice : caméra orientable (glisser, boutons Face / 3/4 / Profil / Dos),
// lecture en boucle, données techniques (écartement des coudes, angle de poussée, repère sur le corps).
(function () {
  "use strict";
  const T = window.THREE, A3 = window.Anim3D, BD = window.Body3D;
  if (!T || !A3 || !BD) return;
  const R = Math.PI / 180, v3 = BD.v3;
  const PERIOD = 3600;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const ease = x => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
  function mixAt(p) { // même cadence que l'animation 2D : pause, aller, pause, retour
    if (p < 0.12) return 0;
    if (p < 0.5) return ease((p - 0.12) / 0.38);
    if (p < 0.62) return 1;
    return 1 - ease((p - 0.62) / 0.38);
  }
  let ok = null;
  function supported() {
    if (ok != null) return ok;
    try { const c = document.createElement("canvas"); ok = !!c.getContext("webgl2"); } catch (e) { ok = false; }
    return ok;
  }

  let renderer = null, body = null, cur = null, raf = 0, paused = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  let t0 = performance.now(), frozen = 0.05, techOn = false, base = "3d/";
  function getRenderer() {
    if (renderer) return renderer;
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.setClearColor(0x000000, 0);
    return renderer;
  }
  const phase = now => (paused ? frozen : ((now - t0) % PERIOD) / PERIOD);

  // ---------- données techniques (tracées en SVG par-dessus la vue 3D) ----------
  const NS = "http://www.w3.org/2000/svg";
  function arcPts(c, u, v, ang, r, n = 20) { // arc dans le plan (u, v), de u vers v
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = ang * i / n;
      pts.push(c.clone().add(u.clone().multiplyScalar(Math.cos(a) * r)).add(v.clone().multiplyScalar(Math.sin(a) * r)));
    }
    return pts;
  }
  const perp = (a, b) => a.clone().sub(b.clone().multiplyScalar(a.dot(b))).normalize(); // a sans sa composante selon b

  // Chaque mesure ne s'affiche que sous l'angle qui permet de la lire sans déformation :
  // écartement des coudes de face (ou de dos), angles de poussée, de genou et de buste de profil.
  const READ = { flare: "front", push: "side", knee: "side", torso: "side" };
  class Tech {
    constructor(st, svg) {
      this.st = st; this.svg = svg; this.items = [];
      const spec = st.spec.tech || {};
      if (spec.mark) this.items.push(this.mark(spec.mark, spec.flare === "R" ? "L" : "R"));
      if (spec.flare) this.items.push(this.flare(spec.flare === "R" ? "R" : "L", spec.flareK));
      if (spec.push) this.items.push(this.push(spec.push, !!spec.pull));
      if (spec.knee) this.items.push(this.knee(spec.knee === "L" ? "L" : "R"));
      if (spec.torso) this.items.push(this.torso(spec.torso));
      if (!svg) return;
      for (const it of this.items) {
        it.g = document.createElementNS(NS, "g"); it.g.setAttribute("class", "t3 t3-" + it.key);
        it.paths = [];
        it.lab = document.createElementNS(NS, "text"); it.lab.setAttribute("class", "t3l");
        it.g.append(it.lab);
        svg.append(it.g);
      }
    }
    chest() { const q = this.st.F.Qw[this.st.F.ix.spine01]; return { up: v3(0, 1, 0).applyQuaternion(q), fwd: v3(0, 0, 1).applyQuaternion(q) }; }
    // écartement du coude : angle bras / côté du buste, dans le plan frontal du buste.
    // kmax (développés) : la mesure n'a de sens que coudes fléchis, elle s'efface quand les bras se tendent
    flare(S, kmax) {
      const st = this.st;
      const geo = () => {
        const F = st.F, s = F.P("upperarm." + S), e = F.P("forearm." + S), ch = this.chest();
        const ua = e.clone().sub(s); ua.sub(ch.fwd.clone().multiplyScalar(ua.dot(ch.fwd)));
        const down = ch.up.clone().negate(), dn = ua.clone().normalize();
        return { s, down, dn, ang: dn.angleTo(down) };
      };
      const v0 = kmax != null ? Math.round(st.withK(0, geo).ang / R) : null;
      return {
        key: "flare", plane: () => this.chest().fwd,
        draw: () => {
          const { s, down, dn, ang } = geo(), w = perp(dn, down);
          const r = 0.12;
          return {
            v: Math.round(ang / R), txt: v => `${v}°`, legend: v0 != null ? `${v0}°` : null,
            fade: kmax != null ? clamp((kmax - st.k()) / 0.12, 0, 1) : 1,
            lines: [[s, s.clone().add(down.clone().multiplyScalar(0.3))], [s, s.clone().add(dn.clone().multiplyScalar(0.3))]],
            arcs: [arcPts(s, down, w, ang, r)],
            at: s.clone().add(down.clone().multiplyScalar(Math.cos(ang / 2) * (r + 0.07))).add(w.clone().multiplyScalar(Math.sin(ang / 2) * (r + 0.07)))
          };
        }
      };
    }
    // trajectoire de la prise : angle avec l'horizontale ou avec le buste
    push(ref, pull) {
      const st = this.st, gA = st.gripAt(0), gB = st.gripAt(1);
      const lat = st.lateral();
      const d = gB.clone().sub(gA); d.sub(lat.clone().multiplyScalar(d.dot(lat)));
      const dirN = d.clone().normalize();
      return {
        key: "push", plane: () => st.lateral(),
        draw: () => {
          const s = gA.clone(), e = gB.clone(), dv = dirN.clone();
          let refv;
          if (ref === "b") refv = perp(this.chest().up, lat);
          else { refv = v3(dv.x, 0, dv.z); if (refv.lengthSq() < 1e-6) refv = v3(0, 0, 1); refv.normalize(); }
          const ang = dv.angleTo(refv), w = perp(dv, refv), r = 0.12;
          return {
            v: Math.round(ang / R), up: dv.y > 0,
            txt: v => ref === "b" ? `${v}° / buste` : v <= 3 ? "horizontale" : `${v}° ${dv.y > 0 ? "vers le haut" : "vers le bas"}`,
            short: v => (ref !== "b" && v <= 3 ? "0°" : `${v}°`),
            arrows: [[s, e]], dashed: [[s, s.clone().add(refv.clone().multiplyScalar(0.3))]],
            arcs: Number.isFinite(w.x) && ang > 0.03 ? [arcPts(s, refv, w, ang, r)] : [],
            at: s.clone().add(refv.clone().add(dv).normalize().multiplyScalar(r + 0.08))
          };
        }
      };
    }
    // trait de repère horizontal sur le corps ; prolongé jusqu'aux poignées (to) ou vers l'avant (tick)
    mark(m, labSide) {
      const st = this.st, span = m.span || 0.2;
      return {
        key: "mark", plane: () => null,
        draw: () => {
          const L = st.landmark(m.at), p = L.c, lat = st.lateral();
          const a = p.clone().add(lat.clone().multiplyScalar(span)), b = p.clone().sub(lat.clone().multiplyScalar(span));
          const dashed = [[b, a]];
          // prolongement visible de profil : jusqu'aux poignées (to), vers l'avant du buste (tick) ou court trait horizontal
          let tip, kind;
          if (m.to) { const g = st.gripNow(m.to); tip = v3(g.x, p.y, g.z); kind = "to"; }
          else {
            const f = L.fwd.clone(); f.sub(lat.clone().multiplyScalar(f.dot(lat))).normalize();
            if (m.tick) { tip = p.clone().add(f.multiplyScalar(0.2)); kind = m.sous ? "sous" : "tick"; } // sous : étiquette sous la flèche de poussée
            else { f.y = 0; if (f.lengthSq() < 1e-6) f.set(0, 0, 1); tip = p.clone().add(f.normalize().multiplyScalar(0.18)); kind = "stub"; }
          }
          dashed.push([p, tip]);
          return { v: null, txt: () => m.short || m.txt, dashed, ends: labSide === "R" ? [a, b] : [b, a], tip, kind, at: p, hip: st.F.P("pelvis") };
        }
      };
    }
    knee(S) { // genou droit (côté du profil par défaut), ou gauche (jambe avant des fentes)
      const st = this.st;
      return {
        key: "knee", plane: () => st.lateral(),
        draw: () => {
          const F = st.F, h = F.P("thigh." + S), k = F.P("shin." + S), a = F.P("foot." + S);
          const u = h.clone().sub(k).normalize(), w0 = a.clone().sub(k).normalize();
          const ang = u.angleTo(w0), w = perp(w0, u);
          return { v: Math.round(ang / R), txt: v => `${v}°`, arcs: [arcPts(k, u, w, ang, 0.1)], at: k.clone().add(u.clone().add(w0).normalize().multiplyScalar(-0.16)) };
        }
      };
    }
    torso(ref) {
      const st = this.st;
      return {
        key: "torso", plane: () => st.lateral(),
        draw: () => {
          const F = st.F, h = F.P("pelvis"), n = F.P("neck01");
          const d = n.clone().sub(h).normalize();
          const refv = ref === "h" ? v3(d.x, 0, d.z).normalize() : v3(0, 1, 0);
          const ang = d.angleTo(refv), w = perp(d, refv);
          return {
            v: Math.round(ang / R), txt: v => `${v}°`,
            dashed: [[h, h.clone().add(refv.clone().multiplyScalar(0.5))]], lines: [[h, n]],
            arcs: ang > 0.03 ? [arcPts(h, refv, w, ang, 0.24)] : [],
            at: h.clone().add(refv.clone().add(d).normalize().multiplyScalar(0.34))
          };
        }
      };
    }
    // valeurs courantes (sans dessin) : pour la légende et les vérifications
    values() { const o = {}; for (const it of this.items) { const r = it.draw(); if (r.v != null) o[it.key] = r.v; } return o; }
    update(cam, W, H, legend) {
      if (!techOn) { this.svg.style.display = "none"; return; }
      this.svg.style.display = "";
      cam.updateMatrixWorld();
      const vd = v3(); cam.getWorldDirection(vd);
      const P2 = p => { const q = p.clone().project(cam); return [(q.x + 1) / 2 * W, (1 - q.y) / 2 * H]; };
      const path = pts => pts.map((p, i) => { const [x, y] = P2(p); return (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1); }).join("");
      const placed = [];
      for (const it of this.items) {
        const r = it.draw();
        const pl = it.plane();
        const vis = (pl ? smooth01((Math.abs(vd.dot(pl.clone().normalize())) - 0.8) / 0.1) : 1) * (r.fade ?? 1);
        it.g.style.opacity = vis.toFixed(2);
        it.g.style.display = vis < 0.02 ? "none" : "";
        if (legend && r.v != null) { const el = legend.querySelector(`[data-k="${it.key}"]`), val = r.legend || r.txt(r.v); if (el && el.textContent !== val) el.textContent = val; }
        if (vis < 0.02) continue;
        const want = [];
        for (const l of r.lines || []) want.push(["t3s", path(l)]);
        for (const l of r.dashed || []) want.push(["t3d", path(l)]);
        for (const l of r.arcs || []) want.push(["t3a", path(l)]);
        for (const l of r.arrows || []) {
          const [x0, y0] = P2(l[0]), [x1, y1] = P2(l[1]);
          const a = Math.atan2(y1 - y0, x1 - x0), L = 10;
          want.push(["t3s", `M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}`]);
          want.push(["t3h", `M${(x1 - L * Math.cos(a - 0.45)).toFixed(1)} ${(y1 - L * Math.sin(a - 0.45)).toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}L${(x1 - L * Math.cos(a + 0.45)).toFixed(1)} ${(y1 - L * Math.sin(a + 0.45)).toFixed(1)}`]);
        }
        while (it.paths.length < want.length) { const pe = document.createElementNS(NS, "path"); it.g.insertBefore(pe, it.lab); it.paths.push(pe); }
        it.paths.forEach((pe, i) => {
          if (i < want.length) { pe.setAttribute("class", want[i][0]); pe.setAttribute("d", want[i][1]); pe.style.display = ""; }
          else pe.style.display = "none";
        });
        // étiquette : courte sur l'image (le détail est dans la légende)
        it.lab.textContent = r.short ? r.short(r.v) : r.txt(r.v);
        let x, y, anchor = "middle";
        if (r.ends) { // repère : au bout du trait, du côté opposé à l'angle des coudes
          const [e0, e1] = r.ends.map(P2);
          if (Math.abs(e1[0] - e0[0]) > 40) { anchor = e1[0] > e0[0] ? "start" : "end"; x = e1[0] + (e1[0] > e0[0] ? 6 : -6); y = e1[1] + 5; }
          else { // vu de profil : le trait horizontal est vu par la tranche, l'étiquette suit le prolongement
            const p0 = P2(r.at), q = P2(r.tip), dx0 = q[0] - p0[0], dy0 = q[1] - p0[1];
            if (r.kind === "to") { x = (p0[0] + q[0]) / 2; y = (p0[1] + q[1]) / 2 + 19; }
            else if (r.kind === "sous") { anchor = dx0 >= 0 ? "start" : "end"; x = p0[0]; y = p0[1] + 28; }
            else if (r.kind === "stub") { anchor = dx0 >= 0 ? "start" : "end"; x = p0[0] + (dx0 >= 0 ? 4 : -4); y = p0[1] + 20; }
            else if (Math.abs(dx0) > Math.abs(dy0)) { anchor = dx0 > 0 ? "start" : "end"; x = q[0] + (dx0 > 0 ? 6 : -6); y = q[1] + 5; }
            else { const h = P2(r.hip); anchor = h[0] >= q[0] ? "start" : "end"; x = q[0] + (h[0] >= q[0] ? 8 : -8); y = q[1] + 5; }
          }
        } else { [x, y] = P2(r.at); y += 5; }
        it.lab.style.textAnchor = anchor;
        it.lab.setAttribute("x", x.toFixed(1)); it.lab.setAttribute("y", y.toFixed(1));
        // dans le cadre et sans chevauchement avec les étiquettes déjà placées
        let bb = it.lab.getBBox(), dx = 0, dy = 0;
        if (bb.x < 4) dx = 4 - bb.x; else if (bb.x + bb.width > W - 4) dx = W - 4 - bb.x - bb.width;
        if (bb.y < 4) dy = 4 - bb.y; else if (bb.y + bb.height > H - 4) dy = H - 4 - bb.y - bb.height;
        for (let n = 0; n < 6; n++) {
          const b = { x: bb.x + dx - 3, y: bb.y + dy - 2, w: bb.width + 6, h: bb.height + 4 };
          const hit = placed.find(o => b.x < o.x + o.w && o.x < b.x + b.w && b.y < o.y + o.h && o.y < b.y + b.h);
          if (!hit) break;
          dy += (b.y + b.h / 2 >= hit.y + hit.h / 2) ? hit.y + hit.h - b.y : -(b.y + b.h - hit.y);
        }
        if (dx || dy) { it.lab.setAttribute("x", (x + dx).toFixed(1)); it.lab.setAttribute("y", (y + dy).toFixed(1)); }
        placed.push({ x: bb.x + dx - 3, y: bb.y + dy - 2, w: bb.width + 6, h: bb.height + 4 });
      }
    }
  }
  const smooth01 = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  // ---------- montage dans la page ----------
  function mount(host, id, opts = {}) {
    unmount();
    if (!supported() || !A3.has(id)) return null;
    host.classList.add("v3");
    host.innerHTML = "";
    const r = getRenderer();
    const spec = A3.X[id], VIEWS = A3.viewsOf(spec), lie = spec.fam === "lie";
    const wrap = document.createElement("div"); wrap.className = "v3w" + (lie ? " lie" : "");
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("class", "v3o"); svg.setAttribute("aria-hidden", "true"); svg.style.display = "none";
    const views = document.createElement("div"); views.className = "v3v"; views.setAttribute("role", "group"); views.setAttribute("aria-label", "Angle de vue");
    const v0 = VIEWS.find(v => v[0] === (opts.view || spec.view)) || VIEWS[1];
    for (const [k, lab] of VIEWS) {
      const b = document.createElement("button"); b.type = "button"; b.textContent = lab; b.dataset.view = k;
      b.setAttribute("aria-pressed", k === v0[0]);
      views.append(b);
    }
    const msg = document.createElement("p"); msg.className = "v3m"; msg.textContent = "Chargement du personnage…";
    wrap.append(r.domElement, svg, msg);
    host.append(wrap, views);
    const c = cur = { host, wrap, svg, views, id, VIEWS, st: null, az: opts.az ?? v0[2], el: opts.el ?? v0[3], elMax: lie ? 80 : 60, tAz: null, legend: opts.legend || null, dead: false };
    if (opts.az != null) markView(); // angle repris d'un autre montage : le bouton enfoncé est celui de cet angle
    views.addEventListener("click", e => { const b = e.target.closest("button"); if (b) setView(b.dataset.view); });
    // glisser pour tourner autour du personnage ; un appui bref met en pause ou relance
    let drag = null;
    r.domElement.style.touchAction = "pan-y";
    r.domElement.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, az: c.az, el: c.el, moved: false, id: e.pointerId }; };
    r.domElement.onpointermove = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 6) { drag.moved = true; try { r.domElement.setPointerCapture(e.pointerId); } catch (_) { } }
      if (drag.moved) {
        c.az = drag.az - dx * 0.45;
        if (e.pointerType === "mouse") c.el = clamp(drag.el + dy * 0.3, -8, c.elMax);
        c.tAz = null; markView(); kick();
      }
    };
    r.domElement.onpointerup = r.domElement.onpointercancel = e => {
      if (drag && !drag.moved && e.type === "pointerup" && opts.onTap) opts.onTap();
      drag = null;
    };
    A3.load(base, id).then(B => {
      if (c.dead) return;
      body = B;
      c.st = A3.stage(B, id);
      c.tech = new Tech(c.st, svg);
      msg.remove();
      resize(); kick();
    }).catch(err => { msg.textContent = "Le personnage 3D n'a pas pu être chargé."; console.error(err); });
    c.ro = new ResizeObserver(() => { resize(); kick(); });
    c.ro.observe(wrap);
    return c;
  }
  function markView() {
    if (!cur) return;
    const a = ((cur.az % 360) + 360) % 360;
    for (const b of cur.views.querySelectorAll("button")) {
      const v = cur.VIEWS.find(x => x[0] === b.dataset.view)[2];
      const d = Math.abs(((a - v + 540) % 360) - 180);
      b.setAttribute("aria-pressed", d < 12);
    }
  }
  function setView(k) {
    if (!cur) return;
    const v = cur.VIEWS.find(x => x[0] === k);
    if (!v) return;
    let target = v[2];
    while (target - cur.az > 180) target -= 360;
    while (target - cur.az < -180) target += 360;
    cur.tAz = { from: cur.az, to: target, t: performance.now(), fromEl: cur.el, toEl: v[3] };
    for (const b of cur.views.querySelectorAll("button")) b.setAttribute("aria-pressed", b.dataset.view === k);
    kick();
  }
  // vue où se lit une mesure : de face (dessus si allongé) pour les coudes, de profil pour le reste
  function viewFor(key, spec) {
    if (!READ[key]) return null;
    if (READ[key] === "side") return "profil";
    return spec.fam === "lie" ? "dessus" : "face";
  }
  function resize() {
    if (!cur) return;
    const w = cur.wrap.clientWidth, h = cur.wrap.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = w + "px"; renderer.domElement.style.height = h + "px";
    cur.svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    cur.W = w; cur.H = h;
  }
  function frame(now) {
    raf = 0;
    const c = cur;
    if (!c || !c.st || !c.host.isConnected) { if (c && !c.host.isConnected) unmount(); return; }
    let moving = false;
    if (c.tAz) {
      const u = clamp((now - c.tAz.t) / 420, 0, 1), e = ease(u);
      c.az = c.tAz.from + (c.tAz.to - c.tAz.from) * e;
      c.el = c.tAz.fromEl + (c.tAz.toEl - c.tAz.fromEl) * e;
      if (u >= 1) c.tAz = null; else moving = true;
    }
    const k = c.st.spec.alt ? altK(phase(now)) : mixAt(phase(now));
    c.st.set(k);
    c.st.view(c.az, c.el, c.W / c.H);
    c.tech.update(c.st.camera, c.W, c.H, c.legend);
    renderer.render(c.st.scene, c.st.camera);
    if (!paused || moving) raf = requestAnimationFrame(frame);
  }
  // bras alternés : k de 0 à 1 pour le gauche, puis de 2 à 3 pour le droit
  function altK(p) { return p < 0.5 ? mixAt(p * 2) : 2 + mixAt(p * 2 - 1); }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  function unmount() {
    if (!cur) return;
    cur.dead = true;
    if (cur.ro) cur.ro.disconnect();
    if (cur.st) cur.st.dispose && cur.st.dispose();
    cur = null;
    if (raf) cancelAnimationFrame(raf); raf = 0;
  }
  function toggle() {
    const now = performance.now();
    if (paused) { t0 = now - frozen * PERIOD; paused = false; } else { frozen = ((now - t0) % PERIOD) / PERIOD; paused = true; }
    kick();
    return !paused;
  }
  // données techniques : à l'activation, si l'angle de vue courant ne montre aucune mesure, on tourne vers la première
  // fige l'animation à une phase donnée (0 à 1 : départ vers 0,05, fin vers 0,55) ; utile aux vérifications
  function seek(p) { frozen = ((p % 1) + 1) % 1; paused = true; kick(); }
  function tech(on) {
    if (on != null) {
      techOn = !!on;
      if (techOn && cur) {
        const s = A3.X[cur.id].tech || {}, keys = ["flare", "push", "knee", "torso"].filter(k => s[k]);
        const shown = keys.map(k => viewFor(k, A3.X[cur.id])), now = cur.VIEWS.find(v => Math.abs(((((cur.az - v[2]) % 360) + 540) % 360) - 180) < 12);
        if (shown.length && (!now || !shown.includes(now[0]))) setView(shown[0]);
      }
      kick();
    }
    return techOn;
  }
  function legendItems(id) { // pour la liste sous l'animation ; view : angle de vue qui montre la mesure
    const spec = A3.X[id], s = spec && spec.tech;
    if (!s) return [];
    const out = [], pull = !!s.pull, front = spec.fam === "lie" ? "vu de dessus" : "vu de face";
    if (s.mark) out.push({ k: "mark", lab: "Repère", note: s.mark.txt, view: null });
    if (s.flare) out.push({ k: "flare", lab: "Écartement des coudes", note: "angle bras / buste" + (s.flareK != null ? " au départ" : "") + ", " + front, view: viewFor("flare", spec) });
    if (s.push) out.push({ k: "push", lab: pull ? "Angle de tirage" : "Angle de poussée", note: s.push === "b" ? "par rapport au buste, vu de profil" : "par rapport à l'horizontale, vu de profil", view: "profil" });
    if (s.knee) out.push({ k: "knee", lab: s.knee === "L" ? "Angle du genou avant" : "Angle des genoux", note: "vu de profil", view: "profil" });
    if (s.torso) out.push({ k: "torso", lab: "Inclinaison du buste", note: (s.torso === "h" ? "par rapport à l'horizontale" : "par rapport à la verticale") + ", vu de profil", view: "profil" });
    return out;
  }
  // mesures d'un exercice aux instants ks (0 = départ, 1 = fin), sans affichage
  function measure(id, ks = [0, 1]) {
    return A3.load(base, id).then(B => {
      const st = A3.stage(B, id), t = new Tech(st, null), out = {};
      for (const k of ks) { st.set(k); out[k] = t.values(); }
      st.dispose();
      return out;
    });
  }

  window.View3D = {
    supported, has: id => A3.has(id), mount, unmount, toggle, playing: () => !paused, tech, seek, setView, legendItems, measure, setBase: b => { base = b; },
    host: () => (cur ? cur.host : null), // élément où la vue est montée
    angle: () => (cur ? { az: cur.az, el: cur.el } : null), // angle de vue courant, pour le garder d'un montage à l'autre (az, el)
    legend: el => { if (cur) { cur.legend = el || null; kick(); } } // liste où écrire les valeurs des données techniques
  };
})();
