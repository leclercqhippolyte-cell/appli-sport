// Exercices en 3D : poses (familles debout, assis, allongé), matériel, scène et caméra.
// Dépend de lib/three-lite.js et anim3d.js (window.Body3D).
(function () {
  "use strict";
  const T = window.THREE, BD = window.Body3D;
  if (!T || !BD) return;
  const { v3, bodyQuat } = BD;
  const R = Math.PI / 180;
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---------- interpolation de paramètres (nombres, tableaux, objets) ----------
  // valeurs par défaut des paramètres absents d'une des deux positions
  const DEF = { sq: 0, bk: 0, lean: 0, ptilt: 0, proll: 0, ptwist: 0, roll: 0, twist: 0, nod: 0, hturn: 0, yaw: 0, shrug: 1, prot: 1, lift: 0, z: 0, y: 0, fp: 0, toe2: 0 };
  function mix(a, b, t, key) {
    if (b === undefined) return a;
    if (a === undefined) return key in DEF && typeof b === "number" ? lerp(DEF[key], b, t) : b;
    if (typeof a === "number") return lerp(a, b, t);
    if (Array.isArray(a)) return a.map((x, i) => mix(x, b[i], t));
    if (typeof a === "object" && a) { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = a[k] === undefined && b[k] !== undefined && k in DEF && typeof b[k] === "number" ? lerp(DEF[k], b[k], t) : b[k] === undefined && typeof a[k] === "number" && k in DEF ? lerp(a[k], DEF[k], t) : mix(a[k], b[k], t, k); return o; }
    return t < 0.5 ? a : b;
  }
  const ease = t => t * t * (3 - 2 * t);

  // ---------- repères ----------
  // tangage (pitch, + vers l'avant), roulis (roll, + vers la gauche du sujet), lacet (yaw, + vers sa gauche)
  function frameFrom(pitch = 0, roll = 0, yaw = 0, base) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(pitch * R, yaw * R, -roll * R, "YXZ"));
    if (base) q.premultiply(base);
    return { q, up: v3(0, 1, 0).applyQuaternion(q), fwd: v3(0, 0, 1).applyQuaternion(q), x: v3(1, 0, 0).applyQuaternion(q) };
  }
  const side = S => (S === "L" ? 1 : -1);
  // vecteur [dehors, haut, avant] exprimé dans un repère, côté S
  const inFrame = (a, S, fr) => fr.x.clone().multiplyScalar(a[0] * side(S)).add(fr.up.clone().multiplyScalar(a[1])).add(fr.fwd.clone().multiplyScalar(a[2]));
  // point ou vecteur de la scène donné pour le côté gauche (x vers la gauche du sujet), symétrisé pour le droit
  const mir = (a, S) => v3(a[0] * side(S), a[1], a[2]);
  // jambe placée directement : cheville A (ou point d'appui G sous le pied), orientation du pied fq = [tangage, roulis,
  // lacet] (tangage + : pointe vers le bas), direction du genou kp ; tout en coordonnées de la scène, côté gauche
  function legAt(F, l, S) {
    const fq = l.fq || [0, 0, 0], ff = frameFrom(fq[0], fq[1] * side(S), fq[2] * side(S));
    let a;
    if (l.A) a = mir(l.A, S);
    else if (l.B) { // point d'appui sous la base des orteils (pied sur la pointe, talon levé)
      const ib = F.ix["toes." + S], ia = F.ix["foot." + S];
      a = mir(l.B, S).add(v3(0, 0.035, 0)).sub(F.h0[ib].clone().sub(F.h0[ia]).applyQuaternion(ff.q));
    } else a = F.ankleFor(S, mir(l.G, S), ff.up, ff.fwd);
    const pole = l.kp ? mir(l.kp, S) : v3(0.18 * side(S), 0.1, 1).applyQuaternion(ff.q);
    return { a, pole, up: ff.up, fwd: ff.fwd, toe: l.toe2 || 0 };
  }

  // ---------- construction d'une pose à partir des paramètres ----------
  // p : paramètres interpolés ; F : Figure ; base : orientation du corps (allongé, etc.)
  function buildPose(F, fam, p) {
    const lm = F.lm;
    const g = frameFrom(0, 0, p.yaw || 0, fam.base ? fam.base(p) : null);
    const pelFr = frameFrom(p.ptilt ?? 0, p.proll || 0, p.ptwist || 0, g.q);
    const chFr = frameFrom(p.lean ?? 0, p.roll || 0, p.twist || 0, g.q);
    const hdFr = frameFrom((p.lean ?? 0) + (p.nod || 0), p.roll || 0, (p.twist || 0) + (p.hturn || 0), g.q);
    const pel = fam.pelvis(F, p, g);
    const P = { pel: { p: pel, up: pelFr.up, fwd: pelFr.fwd }, chest: { up: chFr.up, fwd: chFr.fwd }, head: { up: hdFr.up, fwd: hdFr.fwd }, arms: {}, legs: {} };
    // épaule au repos transportée dans le repère du buste (approximation de la position finale)
    const spine01 = F.h0[F.ix.spine01];
    for (const S of ["L", "R"]) {
      const sh = F.h0[F.ix["upperarm." + S]].clone().sub(spine01);
      // position du haut du buste : chaîne vertébrale approchée par la rotation moyenne
      const qmid = pelFr.q.clone().slerp(chFr.q, 0.6);
      const sp = spine01.clone().sub(F.h0[F.ix.pelvis]).applyQuaternion(qmid).add(pel);
      const shW = sh.applyQuaternion(chFr.q).add(sp);
      const a = p["a" + S] || p.a || {};
      let w;
      if (a.world) w = v3(...a.world);
      else if (a.G) w = null; // poignet calculé plus bas pour que la main tienne le point de prise G (scène, côté gauche)
      else if (a.W) w = mir(a.W, S);
      else if (a.hw) w = shW.clone().add(mir(a.hw, S)); // depuis l'épaule, axes de la scène (bras pendants buste penché…)
      else if (a.r || a.rw) { // [angle depuis la verticale basse, angle depuis le côté vers l'avant, distance épaule-poignet,
        // décalage latéral] : trajet en arc, dans le repère du buste (r) ou de la scène (rw)
        const [el, az, rr, lat = 0] = a.r || a.rw;
        const o = [Math.sin(el * R) * Math.cos(az * R) * rr + lat, -Math.cos(el * R) * rr, Math.sin(el * R) * Math.sin(az * R) * rr];
        w = shW.clone().add(a.r ? inFrame(o, S, chFr) : mir(o, S));
      } else if (a.c) { // [flexion du coude, direction du bras dehors / haut / avant (, sens de flexion)] : l'avant-bras
        // tourne autour du coude, vers l'avant du buste ou vers la direction donnée en 5e à 7e valeur
        const [fl, ux, uy, uz, ...bd] = a.c, A0 = F.arm[S];
        const u = inFrame([ux, uy, uz], S, chFr).normalize(), b0 = bd.length === 3 ? inFrame(bd, S, chFr) : chFr.fwd.clone();
        const f = b0.sub(u.clone().multiplyScalar(b0.dot(u))).normalize();
        w = shW.clone().add(u.clone().multiplyScalar(A0.a)).add(u.clone().multiplyScalar(Math.cos(fl * R)).add(f.multiplyScalar(Math.sin(fl * R))).multiplyScalar(A0.b * 0.995));
      } else w = shW.clone().add(inFrame(a.h || [0.02, -0.52, 0.06], S, chFr));
      // e, p, d : dans le repère du buste, ou de la scène si wf (corps suspendu, en appui…)
      const vec = x => (a.wf ? mir(x, S) : inFrame(x, S, chFr));
      const pole = vec(a.e || (a.c ? [0.15, -0.1, -1] : [0.3, -0.2, -1]));
      const palmMode = typeof a.p === "string" ? a.p : null;
      const palm = a.p && !palmMode ? vec(a.p) : null;
      const dir = a.d ? vec(a.d) : null;
      if (a.G) w = wristFor(F, S, mir(a.G, S), dir.clone().normalize(), palm.clone().normalize());
      P.arms[S] = { w, pole, palm, palmMode, dir, grip: a.grip || p.grip || "relax", shrug: a.shrug ?? 1, prot: a.prot ?? 1, lift: a.lift || 0 };
    }
    for (const S of ["L", "R"]) {
      const l = p["l" + S] || p.l || {};
      const leg = l.A || l.G || l.B ? legAt(F, l, S) : fam.leg(F, p, l, S, g, pel, pelFr);
      P.legs[S] = leg;
    }
    return P;
  }

  // familles de position
  const FAM = {
    stand: {
      // debout : bassin abaissé (sq) et reculé (bk), pieds au sol
      pelvis: (F, p, g) => v3(0, F.h0[F.ix.pelvis].y - (p.sq || 0), -(p.bk || 0)).applyQuaternion(g.q).add(v3(...(p.at || [0, 0, 0]))),
      leg: (F, p, l, S, g) => {
        const st = l.st ?? p.st ?? 0.12, toe = (l.toe ?? p.toe ?? 8) * side(S);
        const gz = l.z ?? 0, gy = l.y ?? 0;
        const ff = frameFrom(l.fp || 0, 0, toe + (p.yaw || 0));
        const ground = v3(st * side(S), gy, gz).applyQuaternion(g.q).add(v3(...(p.at || [0, 0, 0])));
        ground.y = gy;
        const a = F.ankleFor(S, ground, ff.up, ff.fwd);
        const pole = v3(0.18 * side(S) * (l.ko ?? 1), 0.1, 1).applyQuaternion(ff.q);
        return { a, pole, up: ff.up, fwd: ff.fwd, toe: l.toe2 || 0 };
      }
    },
    seat: {
      // assis : bassin posé sur un siège de hauteur sh, à z = sz
      pelvis: (F, p, g) => v3(0, (p.sh ?? 0.46) + 0.1, p.sz || 0).applyQuaternion(g.q),
      leg: (F, p, l, S, g) => {
        const st = l.st ?? p.st ?? 0.16, fz = l.z ?? p.fz ?? 0.42, fy = l.y ?? p.fy ?? 0;
        const ff = frameFrom(l.fp ?? p.fp ?? 0, 0, (l.toe ?? 6) * side(S));
        const ground = v3(st * side(S), fy, fz);
        const a = F.ankleFor(S, ground, ff.up, ff.fwd);
        const pole = v3(0.15 * side(S), 0.6, 1).normalize();
        return { a, pole, up: ff.up, fwd: ff.fwd, toe: 0 };
      }
    }
  };

  // allongé sur le dos (inc = inclinaison du dossier en degrés) : tête vers -z, poitrine vers le haut
  FAM.lie = {
    base: p => new T.Quaternion().setFromAxisAngle(v3(1, 0, 0), ((p && p.inc) || 0) * R - Math.PI / 2),
    pelvis: (F, p) => v3(0, (p.bh ?? 0.43) + 0.115, p.pz ?? 0.2),
    leg: (F, p, l, S) => {
      const st = l.st ?? p.st ?? 0.26, fz = l.z ?? p.fz ?? 0.68, fy = l.y ?? 0;
      const ff = frameFrom(0, 0, (l.toe ?? 14) * side(S));
      const a = F.ankleFor(S, v3(st * side(S), fy, fz), ff.up, ff.fwd);
      return { a, pole: v3(0.25 * side(S), 1, 0.3).normalize(), up: ff.up, fwd: ff.fwd, toe: 0 };
    }
  };

  // ---------- matériaux et matériel ----------
  // Machines guidées d'après celles des salles Basic-Fit (photos d'Hippolyte) : tours de charge orange en arche,
  // bras, poutres, sièges et dossiers noirs, plaques noires sous un carénage gris, goupilles et étiquettes jaunes.
  const MAT = {
    steel: new T.MeshStandardMaterial({ color: 0xb9bec6, metalness: 0.75, roughness: 0.32 }),
    dark: new T.MeshStandardMaterial({ color: 0x2b2f36, metalness: 0.3, roughness: 0.55 }),
    orange: new T.MeshStandardMaterial({ color: 0xe85d0c, metalness: 0.25, roughness: 0.32 }),
    black: new T.MeshStandardMaterial({ color: 0x242426, metalness: 0.35, roughness: 0.42 }),
    frame: new T.MeshStandardMaterial({ color: 0x242426, metalness: 0.35, roughness: 0.42 }),
    pad: new T.MeshStandardMaterial({ color: 0x1d1e21, metalness: 0, roughness: 0.72 }),
    plate: new T.MeshStandardMaterial({ color: 0x1d1f24, metalness: 0.1, roughness: 0.6 }),
    stack: new T.MeshStandardMaterial({ color: 0x2c2e32, metalness: 0.45, roughness: 0.45 }),
    panel: new T.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 0.25, roughness: 0.4 }),
    knob: new T.MeshStandardMaterial({ color: 0xf2c000, metalness: 0.05, roughness: 0.42 }),
    white: new T.MeshStandardMaterial({ color: 0xf2f2f0, metalness: 0, roughness: 0.5 }),
    rubber: new T.MeshStandardMaterial({ color: 0x15171b, metalness: 0, roughness: 0.85 }),
    cable: new T.LineBasicMaterial({ color: 0x2a2d33 })
  };
  const UP = v3(0, 1, 0);
  const shadow = m => { m.castShadow = true; m.receiveShadow = true; return m; };
  // cylindre entre deux points (fixe)
  function rod(a, b, r, mat, seg = 16) {
    const m = Rod(r, mat, seg); m.set(a, b); return m;
  }
  // cylindre de longueur 1 étiré entre deux points, repositionnable à chaque image
  function Rod(r, mat, seg = 14) {
    const m = shadow(new T.Mesh(new T.CylinderGeometry(r, r, 1, seg), mat));
    m.set = (a, b) => {
      const d = b.clone().sub(a), L = d.length() || 1e-6;
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(UP, d.divideScalar(L));
      m.scale.set(1, L, 1);
      return m;
    };
    return m;
  }
  // tube carré entre deux points, côté w, orienté par un vecteur « side »
  function Tube(w, mat) {
    const m = shadow(new T.Mesh(new T.BoxGeometry(w, 1, w), mat));
    m.set = (a, b, side) => {
      const d = b.clone().sub(a), L = d.length() || 1e-6, y = d.divideScalar(L);
      const x = (side || v3(1, 0, 0)).clone().sub(y.clone().multiplyScalar((side || v3(1, 0, 0)).dot(y)));
      if (x.lengthSq() < 1e-8) x.set(0, 0, 1).sub(y.clone().multiplyScalar(y.z));
      x.normalize();
      m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y)));
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.scale.set(1, L, 1);
      return m;
    };
    return m;
  }
  function box(w, h, d, mat, pos, rotX = 0) {
    const m = shadow(new T.Mesh(new T.BoxGeometry(w, h, d), mat));
    m.position.copy(pos);
    m.rotation.x = rotX * R;
    return m;
  }
  // tube ovale (section w × d) entre deux points ; « side » oriente la largeur w
  function Oval(w, d, mat, seg = 20) {
    const m = shadow(new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 1, seg), mat));
    m.set = (a, b, side) => {
      const dd = b.clone().sub(a), L = dd.length() || 1e-6, y = dd.divideScalar(L), s0 = side || v3(1, 0, 0);
      const x = s0.clone().sub(y.clone().multiplyScalar(s0.dot(y)));
      if (x.lengthSq() < 1e-8) x.set(0, 0, 1).sub(y.clone().multiplyScalar(y.z));
      x.normalize();
      m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y)));
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.scale.set(w, L, d);
      return m;
    };
    return m;
  }
  const oval = (a, b, w, d, mat, side) => Oval(w, d, mat).set(a, b, side);
  // molette de réglage jaune : tige et bouton, sortant de pos dans la direction dir
  function knob(pos, dir) {
    const g = new T.Group(), u = dir.clone().normalize();
    g.add(rod(pos, pos.clone().add(u.clone().multiplyScalar(0.045)), 0.011, MAT.steel, 10));
    const b = shadow(new T.Mesh(new T.SphereGeometry(0.027, 16, 12), MAT.knob));
    b.position.copy(pos).add(u.multiplyScalar(0.064));
    g.add(b);
    return g;
  }
  // arche : deux montants ovales réunis en haut par un demi-tore, dans le plan x-y (vue de face selon z)
  function arch(hw, h, mat, tw = 0.075, td = 0.11) {
    const g = new T.Group();
    for (const s of [-1, 1]) g.add(oval(v3(s * hw, 0.05, 0), v3(s * hw, h - hw, 0), tw, td, mat, v3(1, 0, 0)));
    const top = shadow(new T.Mesh(new T.TorusGeometry(hw, tw / 2, 10, 28, Math.PI), mat));
    top.position.y = h - hw; top.scale.z = td / tw;
    g.add(top);
    return g;
  }
  // tour de charge (salles Basic-Fit) : arche orange coiffée de noir, pieds orange, plaques noires en bas,
  // carénage gris au-dessus, goupille et étiquette jaunes. Construite face à -z, puis tournée de rotY.
  // m : matériaux, éventuellement estompés { o: orange, k: noir, s: plaques, g: carénage, y: jaune }
  function tower(x, z, h, rotY = 0, m = {}) {
    const g = new T.Group(), hw = 0.2, o = m.o || MAT.orange, k = m.k || MAT.black;
    g.add(arch(hw, h, o));
    for (const s of [-1, 1]) g.add(oval(v3(s * hw, 0.035, -0.19), v3(s * hw, 0.035, 0.19), 0.1, 0.06, o, v3(1, 0, 0)));
    const cap = shadow(new T.Mesh(new T.CylinderGeometry(hw - 0.035, hw - 0.035, 0.15, 24, 1, false, Math.PI / 2, Math.PI), k));
    cap.rotation.x = Math.PI / 2; cap.position.y = h - hw - 0.005;
    g.add(cap);
    g.add(box(0.27, 0.5, 0.14, m.s || MAT.stack, v3(0, 0.33, 0)));
    for (const sz of [-1, 1]) g.add(box(0.31, h - hw - 0.64, 0.012, m.g || MAT.panel, v3(0, (0.6 + h - hw - 0.04) / 2, sz * 0.072)));
    g.add(box(0.06, 0.15, 0.012, m.y || MAT.knob, v3(-hw, 1.15, -0.062)));
    const pin = shadow(new T.Mesh(new T.SphereGeometry(0.016, 12, 8), m.y || MAT.knob));
    pin.position.set(0.05, 0.45, -0.078);
    g.add(pin);
    g.position.set(x, 0, z); g.rotation.y = rotY;
    return g;
  }
  // bras de machine cintré : tube courbe construit une fois (longueur Lr, flèche bx, bz au milieu, prolongé de ext
  // au-delà de J en s'incurvant de ez), placé à chaque image du pivot P au point J ; l'axe x du bras reste horizontal,
  // la longueur s'ajuste par une légère mise à l'échelle ; at() donne un point du bras en coordonnées de la scène
  function Arm(Lr, r, bx, bz, mat, ext = 0, ez = 0) {
    const curve = ext ? new T.CatmullRomCurve3([v3(0, 0, 0), v3(bx / 2, Lr / 2, bz / 2), v3(0, Lr, 0), v3(0, Lr + ext, ez)])
      : new T.QuadraticBezierCurve3(v3(0, 0, 0), v3(bx, Lr / 2, bz), v3(0, Lr, 0));
    const m = shadow(new T.Mesh(new T.TubeGeometry(curve, 32, r, 12, false), mat));
    m.tip = [v3(0, Lr + ext, ez), v3(0, Lr + ext, ez).add(v3(0, ext, ez).normalize().multiplyScalar(0.03))];
    m.at = l => v3(l.x, l.y * m.scale.y, l.z).applyQuaternion(m.quaternion).add(m.position);
    const M = new T.Matrix4();
    m.set = (P, J) => {
      const d = J.clone().sub(P), L = d.length() || 1e-6, y = d.divideScalar(L);
      const x = v3(1, 0, 0).sub(y.clone().multiplyScalar(y.x)).normalize();
      m.quaternion.setFromRotationMatrix(M.makeBasis(x, y, x.clone().cross(y)));
      m.position.copy(P);
      m.scale.set(1, L / Lr, 1);
      return m;
    };
    return m;
  }
  function ball(r, mat) { return shadow(new T.Mesh(new T.SphereGeometry(r, 14, 10), mat)); }
  // disque (poulie, came) d'axe x
  function disc(r, t, mat, pos) {
    const m = shadow(new T.Mesh(new T.CylinderGeometry(r, r, t, 28), mat));
    m.rotation.z = Math.PI / 2; m.position.copy(pos);
    return m;
  }
  // coussin arrondi (pavé aux arêtes adoucies)
  function cushion(w, h, d, pos, rotX = 0, mat = MAT.pad, rr) {
    const g = new T.BoxGeometry(w, h, d, 6, 4, 6);
    const p = g.attributes.position, r = rr ?? Math.min(h, d, w) * 0.45;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const cx = Math.sign(x) * Math.max(0, Math.abs(x) - (w / 2 - r)), cy = Math.sign(y) * Math.max(0, Math.abs(y) - (h / 2 - r)), cz = Math.sign(z) * Math.max(0, Math.abs(z) - (d / 2 - r));
      const l = Math.hypot(cx, cy, cz);
      if (l > r) { const s = r / l; x -= cx - cx * s; y -= cy - cy * s; z -= cz - cz * s; }
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    const m = shadow(new T.Mesh(g, mat));
    m.position.copy(pos); m.rotation.x = rotX * R;
    return m;
  }
  // haltère le long de l'axe y
  function dumbbell(len = 0.3, pr = 0.085) {
    const g = new T.Group();
    g.add(rod(v3(0, -len / 2, 0), v3(0, len / 2, 0), 0.015, MAT.steel));
    for (const s of [-1, 1]) {
      const c = shadow(new T.Mesh(new T.CylinderGeometry(pr, pr, 0.05, 24), MAT.plate));
      c.position.y = s * (len / 2 - 0.05);
      const e = new T.Mesh(new T.CylinderGeometry(pr * 0.55, pr * 0.55, 0.004, 20), MAT.orange);
      e.position.y = s * (len / 2 - 0.023);
      g.add(c, e);
    }
    return g;
  }
  // barre olympique le long de l'axe y ; plateMat permet d'estomper les disques
  function barbell(len = 2.0, plates = [0.225, 0.225], plateMat = MAT.plate) {
    const g = new T.Group();
    g.add(rod(v3(0, -len / 2, 0), v3(0, len / 2, 0), 0.014, MAT.steel));
    for (const s of [-1, 1]) {
      g.add(rod(v3(0, s * 0.62, 0), v3(0, s * 0.66, 0), 0.03, MAT.steel));
      plates.forEach((r, i) => {
        const c = shadow(new T.Mesh(new T.CylinderGeometry(r, r, 0.05, 32), plateMat));
        c.position.y = s * (0.7 + i * 0.055);
        c.userData.plate = true;
        g.add(c);
      });
    }
    return g;
  }

  // point de prise dans la main (au creux des doigts) et axe de la poignée
  function grip(F, S) {
    const iw = F.ix["hand." + S], q = F.Qw[iw], A = F.arm[S];
    const hd = A.hd.clone().applyQuaternion(q), pm = A.palm.clone().applyQuaternion(q), ac = A.ac.clone().applyQuaternion(q);
    const c = F.Pw[iw].clone().add(hd.clone().multiplyScalar(0.075)).add(pm.clone().multiplyScalar(0.028));
    return { c, hd, pm, ac };
  }
  // poignet à viser pour tenir un point de prise donné (main orientée par dir/palm)
  function wristFor(F, S, G, dir, palm) {
    const A = F.arm[S];
    const q = BD.frameQuat(A.hd, A.palm, dir, palm);
    const hd = A.hd.clone().applyQuaternion(q), pm = A.palm.clone().applyQuaternion(q);
    return G.clone().sub(hd.multiplyScalar(0.075)).sub(pm.multiplyScalar(0.028));
  }

  // ---------- catalogue des exercices 3D ----------
  const X = {};
  // repos : debout, bras le long du corps
  X.repos = { fam: "stand", A: { a: { h: [0.03, -0.5, 0.05], p: [-1, 0, 0.15] } }, props: [] };

  X["curl-halteres"] = {
    fam: "stand", alt: true,
    A: { a: { c: [12, 0.08, -1, 0.04], e: [0.05, -0.1, -1], p: "sup", grip: "handle" } },
    B: { a: { c: [128, 0.06, -1, 0.18], e: [0.05, -0.1, -1], p: "sup", grip: "handle", shrug: 0 } },
    props: [["db", "L"], ["db", "R"]], zt: ["biceps"], zs: ["avbras"], view: "34",
    tech: { flare: "L" }
  };
  X["elev-lat"] = {
    fam: "stand",
    A: { lean: 6, a: { r: [10, 60, 0.54], e: [0.3, -0.1, -1], p: [-1, 0, 0.15], grip: "handle" }, sq: 0.02 },
    B: { lean: 6, a: { r: [88, 20, 0.54], e: [0, 0.35, -1], p: [0, -1, 0.15], grip: "handle", shrug: 0.8 }, sq: 0.02 },
    props: [["db", "L"], ["db", "R"]], zt: ["delt-lat"], zs: ["delt-ant", "traps"], view: "face",
    tech: { flare: "L", mark: { at: "epaules", txt: "Montez les mains jusqu'à la hauteur des épaules, pas plus haut", short: "Hauteur des épaules", span: 0.8 } }
  };
  X.squat = {
    fam: "stand",
    A: { st: 0.2, toe: 18, lean: 8, a: { h: [0.16, 0.02, -0.12], e: [0.2, -1, -0.6], p: [0, -0.2, 1], grip: "bar", shrug: 0, prot: 0 } },
    B: { st: 0.2, toe: 18, sq: 0.42, bk: 0.2, lean: 40, ptilt: 30, nod: -25, a: { h: [0.16, 0.02, -0.12], e: [0.2, -1, -0.6], p: [0, -0.2, 1], grip: "bar", shrug: 0, prot: 0 } },
    props: [["barback"]], zt: ["quads"], zs: ["fess", "adduct", "lomb"], view: "34",
    tech: { knee: true, torso: "v" }
  };
  X["dc-convergent"] = {
    fam: "seat",
    A: { sh: 0.45, lean: -8, fz: 0.36, st: 0.17, a: { h: [0.14, -0.225, 0.08], e: [0.72, -0.58, -0.42], p: [0, -0.1, 1], d: [0, 1, 0.15], grip: "handle", shrug: 0.2, prot: 0.3 } },
    B: { sh: 0.45, lean: -8, fz: 0.36, st: 0.17, a: { h: [-0.08, -0.163, 0.462], e: [1, -0.7, -0.1], p: [0, -0.6, 0.8], d: [0, 0.8, 1], grip: "handle", shrug: 0.2, prot: 1 } },
    props: [["press"]], zt: ["pec-mil"], zs: ["pec-bas", "pec-haut", "delt-ant", "tri-lat"], view: "34", views: "gauche",
    tech: { mark: { at: "pec-bas", to: "L", txt: "Réglez le siège : poignées à hauteur du bas des pectoraux", short: "Bas des pectoraux" }, flare: "L", flareK: 0.35, push: "h" }
  };
  X["di-machine"] = {
    fam: "seat",
    A: { sh: 0.44, lean: -26, sz: 0.04, fz: 0.4, st: 0.17, a: { h: [0.14, -0.06, 0.07], e: [0.8, -0.45, -0.45], p: [-0.85, 0, 0.5], grip: "handle", shrug: 0.2, prot: 0.3 } },
    B: { sh: 0.44, lean: -26, sz: 0.04, fz: 0.4, st: 0.17, a: { h: [-0.07, 0.02, 0.5], e: [1, -0.8, -0.1], p: [-0.85, 0, 0.5], grip: "handle", shrug: 0.4, prot: 1 } },
    props: [["press", { pivot: [0.52, 2.08, -0.28] }]], zt: ["pec-haut"], zs: ["pec-mil", "delt-ant", "tri-lat"], view: "34", views: "gauche",
    tech: { mark: { at: "pec-haut", to: "L", txt: "Réglez le siège : poignées à hauteur du haut des pectoraux", short: "Haut des pectoraux" }, flare: "L", flareK: 0.35, push: "h" }
  };
  X["dc-barre"] = {
    fam: "lie",
    A: { bh: 0.43, pz: 0.2, st: 0.27, fz: 0.66, nod: -6, a: { h: [0.17, -0.1, 0.13], e: [0.8, -0.55, -0.45], p: [0, -1, 0.25], grip: "bar", shrug: 0, prot: 0 } },
    B: { bh: 0.43, pz: 0.2, st: 0.27, fz: 0.66, nod: -6, a: { h: [0.16, -0.03, 0.5], e: [1, -0.35, -0.2], p: [0, -1, 0.25], grip: "bar", shrug: 0, prot: 0.6 } },
    props: [["bench"], ["barhands"], ["rack"]], zt: ["pec-mil"], zs: ["pec-bas", "pec-haut", "delt-ant", "tri-lat"], view: "34",
    tech: { mark: { at: "pec-bas", txt: "La barre descend sur le bas des pectoraux", short: "Bas des pectoraux", tick: true }, flare: "L", flareK: 0.35, push: "b" }
  };
  X["tirage-vertical"] = {
    fam: "seat",
    A: { sh: 0.47, lean: -6, fz: 0.3, fy: 0, a: { h: [0.32, 0.5, 0.06], e: [1, 0, -0.1], p: [0, 0.2, 1], grip: "bar", shrug: 1 }, nod: -12 },
    B: { sh: 0.47, lean: -14, fz: 0.3, a: { h: [0.36, -0.03, 0.06], e: [0.6, -1, -0.5], p: [0, 0.3, 1], grip: "bar", shrug: 0 }, nod: -6 },
    props: [["seatM", 0, true], ["pulldown"]], zt: ["dos-larg"], zs: ["biceps", "dos-ep", "delt-post"], view: "34", views: "dos34",
    tech: { mark: { at: "pec-haut", txt: "Tirez la barre jusqu'au haut des pectoraux", short: "Haut des pectoraux", tick: true }, flare: "L", push: "h", pull: true }
  };

  // ---------- angles de vue proposés ----------
  // [clé, libellé, azimut, élévation] : debout ou assis, on tourne autour ; allongé, « Dessus » montre le buste de face
  const VIEWSETS = {
    up: [["face", "Face", 0, 8], ["34", "3/4", 38, 8], ["profil", "Profil", 90, 8], ["dos", "Dos", 180, 8]],
    // vus du côté gauche (machines dont la tour de charge est à droite du pratiquant, comme en salle)
    gauche: [["face", "Face", 0, 8], ["34", "3/4", -38, 8], ["profil", "Profil", -90, 8], ["dos", "Dos", 180, 8]],
    // 3/4 pris de dos (machines dont la tour de charge est devant le pratiquant)
    dos34: [["face", "Face", 0, 8], ["34", "3/4", 145, 10], ["profil", "Profil", 90, 8], ["dos", "Dos", 180, 8]],
    lie: [["dessus", "Dessus", 0, 72], ["34", "3/4", 40, 24], ["profil", "Profil", 90, 6], ["tete", "Tête", 180, 26]]
  };
  const viewsOf = spec => (typeof spec.views === "string" ? VIEWSETS[spec.views] : spec.views) || VIEWSETS[spec.fam === "lie" ? "lie" : "up"];
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const KEYB = ["head", "neck01", "spine01", "spine03", "pelvis", "upperarm.L", "upperarm.R", "forearm.L", "forearm.R", "hand.L", "hand.R", "thigh.L", "thigh.R", "shin.L", "shin.R", "foot.L", "foot.R", "toes.L", "toes.R"];

  // ---------- scène ----------
  function stage(B, id) {
    const spec = X[id] || X.repos;
    const fam = FAM[spec.fam];
    const F = new BD.Figure(B);
    // muscles en rouge (ciblé) et rose (secondaires) : ceux de la fiche de l'exercice, sauf indication contraire
    const exo = typeof EXERCISES !== "undefined" ? EXERCISES.find(e => e.id === id) : null; // eslint-disable-line no-undef
    F.highlight(spec.zt || (exo ? [exo.z] : []), spec.zs || (exo ? exo.s : []));
    const scene = new T.Scene();
    scene.background = null;
    scene.add(new T.HemisphereLight(0xf4f6ff, 0x9a948c, 1.25));
    const key = new T.DirectionalLight(0xffffff, 2.2);
    key.position.set(1.6, 3.2, 2.2);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -1.6; key.shadow.camera.right = 1.6; key.shadow.camera.top = 2.4; key.shadow.camera.bottom = -0.6;
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
    scene.add(key);
    const rim = new T.DirectionalLight(0xdfe8ff, 1.1);
    rim.position.set(-2, 2.2, -2.5);
    scene.add(rim);
    const fill = new T.DirectionalLight(0xfff4ea, 0.7);
    fill.position.set(-2.4, 1.4, 1.2);
    scene.add(fill);
    const ground = new T.Mesh(new T.CircleGeometry(2.2, 48), new T.ShadowMaterial({ opacity: 0.18 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    scene.add(ground);
    scene.add(F.root);
    const dyn = new T.Group(), stat = new T.Group();
    scene.add(dyn, stat);
    const camera = new T.PerspectiveCamera(30, 1, 0.05, 30);
    // matériaux propres à la scène, estompés selon l'angle de vue :
    // « dos » quand on regarde le personnage de dos (dossier, montants), « face » quand on le regarde de face (pile
    // de charge devant lui), « axe » quand on regarde dans l'axe (disques),
    // « cote » quand la pièce est entre la caméra et le personnage (bras de machine du côté de la caméra ;
    // lim : seuils sur le cosinus entre la direction de la caméra et l'axe)
    const fades = [];
    function fade(mat, mode, axis, lim) {
      const m = mat.clone(); m.transparent = true;
      m.userData.fade = { mode, axis: (axis || v3(1, 0, 0)).clone(), lim: lim || [0.3, 0.6] };
      fades.push(m);
      return m;
    }
    function poseAt(k) {
      const A = spec.A, Bk = spec.B || spec.A;
      const at = t => (spec.M ? (t < 0.5 ? mix(A, spec.M, ease(t * 2)) : mix(spec.M, Bk, ease(t * 2 - 1))) : mix(A, Bk, ease(t)));
      if (spec.alt) { // bras alternés : k de 0 à 1 pour le bras gauche, de 2 à 3 pour le droit (sans ambiguïté en k = 1)
        const kl = k <= 1 ? k : 0, kr = k >= 2 ? k - 2 : 0;
        const pl = at(kl), pr = at(kr);
        return { ...pl, aL: pl.a, aR: pr.a };
      }
      return at(k);
    }
    // le matériel est construit une fois ; chaque accessoire renvoie sa fonction de mise à jour.
    // solve(k) met le corps dans la pose k, pour placer le matériel contre lui (dossier, banc…)
    const ctx = { F, dyn, stat, spec, fade, p0: poseAt(0), pose: poseAt, solve: k => F.solve(buildPose(F, fam, poseAt(k))) };
    const ups = [];
    for (const [kind, ...args] of spec.props || []) {
      const fn = PROPS[kind];
      const u = fn && fn(ctx, ...args);
      if (u) ups.push(u);
    }
    let curK = -1;
    function set(k) {
      if (k === curK) return;
      curK = k;
      const p = poseAt(k);
      F.solve(buildPose(F, fam, p));
      for (const u of ups) u(p, k);
    }
    // nuage de points pour le cadrage : os principaux et matériel, sur tout le mouvement
    let cloud = null, bodyFwd = v3(0, 0, 1);
    function sample() {
      const pts = [];
      const add = o => {
        o.updateMatrixWorld(true);
        o.traverse(m => {
          if (!m.isMesh || (m.userData.plate && spec.crop)) return;
          if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
          const bb = m.geometry.boundingBox;
          for (let i = 0; i < 8; i++) pts.push(v3(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(m.matrixWorld));
        });
      };
      const k0 = curK;
      for (const k of spec.alt ? [0, 0.5, 1, 2.5, 3] : [0, 0.5, 1]) {
        set(k);
        for (const n of KEYB) pts.push(F.P(n).clone(), F.tail(n));
        pts.push(F.P("head").clone().add(v3(0, 0.24, 0.02).applyQuaternion(F.Qw[F.ix.head])));
        add(dyn);
      }
      add(stat);
      curK = -1; set(k0 >= 0 ? k0 : 0);
      bodyFwd = v3(0, 0, 1).applyQuaternion(F.Qw[F.ix.spine02]);
      return pts;
    }
    // cadrage : le personnage et son matériel remplissent la vue, quel que soit l'angle
    function fit(az, el, aspect) {
      if (!cloud) cloud = sample();
      const ca = Math.cos(az * R), sa = Math.sin(az * R), ce = Math.cos(el * R), se = Math.sin(el * R);
      const back = v3(-sa * ce, se, ca * ce), right = v3(ca, 0, sa), up = back.clone().cross(right).normalize();
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
      const P = cloud.map(p => { const q = [p.dot(right), p.dot(up), p.dot(back)]; x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); z0 = Math.min(z0, q[2]); z1 = Math.max(z1, q[2]); return q; });
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
      const t = Math.tan(camera.fov * R / 2), m = 0.06;
      let dist = 0.5;
      for (const [x, y, z] of P) dist = Math.max(dist, z - cz + (Math.abs(x - cx) + m) / (t * aspect), z - cz + (Math.abs(y - cy) + m) / t);
      const target = right.clone().multiplyScalar(cx).add(up.clone().multiplyScalar(cy)).add(back.clone().multiplyScalar(cz));
      return { target, back, dist: dist * 1.02, w: x1 - x0, h: y1 - y0 };
    }
    function view(az, el, aspect) {
      const f = fit(az, el, aspect);
      camera.aspect = aspect;
      camera.position.copy(f.target).add(f.back.clone().multiplyScalar(f.dist));
      camera.lookAt(f.target);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      for (const m of fades) {
        const d = m.userData.fade;
        const o = d.mode === "dos" ? 1 - 0.72 * smooth(-0.2, -0.65, f.back.dot(bodyFwd))
          : d.mode === "face" ? 1 - 0.65 * smooth(0.35, 0.85, f.back.dot(bodyFwd)) // pièce devant le personnage
          : d.mode === "cote" ? 1 - 0.75 * smooth(d.lim[0], d.lim[1], f.back.dot(d.axis)) // pièce du côté de la caméra
          : 1 - 0.8 * smooth(0.7, 0.93, Math.abs(f.back.dot(d.axis)));
        m.opacity = o; m.depthWrite = o > 0.97;
      }
    }
    // proportions conseillées pour la vue (largeur / hauteur du contenu vu sous cet angle)
    function ratio(az, el) { const f = fit(az, el, 1); return f.w / Math.max(f.h, 0.1); }
    // repères du corps : point au repos attaché à un os, suivi dans la pose courante
    const LM = {
      "pec-bas": ["spine02", lm => [0, lm.nip.y - 0.045, lm.nip.z - 0.005]],
      "pec-mil": ["spine02", lm => [0, lm.nip.y, lm.nip.z - 0.005]],
      "pec-haut": ["spine01", lm => [0, lm.clav.y - 0.05, lm.nip.z - 0.03]],
      "epaules": ["spine01", lm => [0, lm.shoulder.y, lm.shoulder.z + 0.07]],
      "yeux": ["head", lm => [0, lm.eye.y, lm.eye.z + 0.03]],
      "menton": ["head", lm => [0, lm.chin.y, lm.chin.z + 0.02]],
      "nombril": ["spine04", lm => [0, lm.navel.y, lm.nip.z - 0.02]],
      "hanches": ["pelvis", lm => [0, lm.hip.y, 0.1]]
    };
    function landmark(name) {
      const [bn, f] = LM[name] || LM["pec-mil"];
      const i = F.ix[bn], r = v3(...f(F.lm));
      return { c: r.sub(F.h0[i]).applyQuaternion(F.Qw[i]).add(F.Pw[i]), fwd: v3(0, 0, 1).applyQuaternion(F.Qw[i]) };
    }
    function gripNow(S) {
      if (S === "L" || S === "R") return grip(F, S).c;
      return grip(F, "L").c.add(grip(F, "R").c).multiplyScalar(0.5);
    }
    const gripCache = {};
    function gripAt(k) {
      if (!gripCache[k]) { const k0 = curK; set(k); gripCache[k] = spec.alt ? grip(F, "L").c : gripNow(); if (k0 >= 0) set(k0); }
      return gripCache[k].clone();
    }
    function lateral() { return v3(1, 0, 0).applyQuaternion(frameFrom(0, 0, (spec.A && spec.A.yaw) || 0, fam.base ? fam.base(spec.A) : null).q); }
    function dispose() {
      scene.traverse(o => { if (o.geometry && o !== F.mesh) o.geometry.dispose(); });
      for (const m of fades) m.dispose();
      for (const m of [].concat(F.mesh.material)) m.dispose();
    }
    // exécute fn dans la pose k, puis revient à la pose courante
    function withK(k, fn) { const k0 = curK; set(k); const r = fn(); if (k0 >= 0) set(k0); return r; }
    return { scene, camera, F, set, view, ratio, spec, views: viewsOf(spec), landmark, gripNow, gripAt, lateral, dispose, poseAt, withK, k: () => curK };
  }

  // ---------- accessoires ----------
  // chaque accessoire construit ses objets une fois et renvoie, s'il bouge, une fonction de mise à jour
  const PROPS = {
    db: (c, S) => {
      const d = dumbbell(); c.dyn.add(d);
      return () => { const g = grip(c.F, S); d.position.copy(g.c); d.quaternion.setFromUnitVectors(UP, g.ac.clone().normalize()); };
    },
    // barre tenue à deux mains (sur le dos ou devant) ; les disques s'estompent quand on regarde dans l'axe de la barre
    barback: c => PROPS.barhands(c, [0.225, 0.225, 0.2]),
    barhands: (c, plates = [0.225, 0.225]) => {
      const pm = c.fade(MAT.plate, "axe");
      const bar = barbell(2.1, plates, pm); c.dyn.add(bar);
      return () => {
        const a = grip(c.F, "L").c, b = grip(c.F, "R").c, d = a.clone().sub(b).normalize();
        bar.position.copy(a).add(b).multiplyScalar(0.5);
        bar.quaternion.setFromUnitVectors(UP, d);
        pm.userData.fade.axis.copy(d);
      };
    },
    // siège simple (sans dossier si noBack) : coussin sur colonne ovale, molette de hauteur
    seatM: (c, lean = 0, noBack) => {
      const p = c.p0, sh = p.sh ?? 0.46, sz = p.sz || 0;
      c.stat.add(cushion(0.44, 0.09, 0.42, v3(0, sh - 0.045, sz + 0.02)));
      c.stat.add(oval(v3(0, 0.05, sz + 0.02), v3(0, sh - 0.09, sz + 0.02), 0.075, 0.11, MAT.frame));
      c.stat.add(knob(v3(0.035, sh * 0.58, sz + 0.02), v3(1, 0, 0.35)));
      c.stat.add(oval(v3(-0.26, 0.03, sz + 0.02), v3(0.26, 0.03, sz + 0.02), 0.1, 0.06, MAT.frame, v3(0, 0, 1)));
      if (!noBack) {
        const back = cushion(0.42, 0.64, 0.09, v3(0, sh + 0.36, sz - 0.17), lean, c.fade(MAT.pad, "dos"));
        back.position.z += Math.sin(-lean * R) * 0.3 - 0.02;
        c.stat.add(back);
        c.stat.add(oval(v3(0, sh - 0.06, sz - 0.3), v3(0, sh + 0.5, sz - 0.3 + Math.sin(-lean * R) * 0.5), 0.06, 0.09, c.fade(MAT.frame, "dos")));
      }
    },
    // développé assis à bras convergents, d'après la machine des salles Basic-Fit : bras noirs cintrés qui pivotent
    // en bas, juste devant les pieds (o.pivot absent), ou au-dessus du dossier (o.pivot = [x, y, z], z compté depuis
    // le siège) ; poignées verticales gainées à embout blanc ; dossier haut monté sur un cadre arrière noir en arche ;
    // tour de charge orange à droite, devant, reliée au cadre par une poutre noire à hauteur de poitrine.
    press: (c, o = {}) => {
      const p = c.p0, sh = p.sh ?? 0.46, lean = p.lean ?? 0, sz = p.sz || 0, st = c.stat;
      const over = Array.isArray(o.pivot);
      const pv = over ? v3(o.pivot[0], o.pivot[1], sz + o.pivot[2]) : v3(0.4, 0.1, sz + 0.5);
      const kB = c.fade(MAT.black, "dos"), padB = c.fade(MAT.pad, "dos");
      const right = v3(-1, 0, 0), kR = c.fade(MAT.black, "cote", right);
      // piètement : longeron central du cadre arrière aux pivots (ou à l'avant du siège), pieds transversaux
      const zR = over ? pv.z : sz - 0.44, wR = over ? 0.3 : 0.26, zF = over ? sz + 0.32 : pv.z;
      st.add(oval(v3(0, 0.04, zR - 0.04), v3(0, 0.04, zF), 0.11, 0.07, MAT.black, v3(1, 0, 0)));
      st.add(oval(v3(-wR - 0.04, 0.035, zR), v3(wR + 0.04, 0.035, zR), 0.1, 0.06, kB, v3(0, 0, 1)));
      if (over) st.add(oval(v3(-0.3, 0.035, zF), v3(0.3, 0.035, zF), 0.1, 0.06, MAT.black, v3(0, 0, 1)));
      // siège : chariot noir sur colonne, goupille de réglage jaune à l'avant, cames de part et d'autre
      st.add(cushion(0.44, 0.09, 0.4, v3(0, sh - 0.045, sz + 0.05)));
      st.add(box(0.16, 0.09, 0.3, MAT.black, v3(0, sh - 0.135, sz + 0.03)));
      st.add(oval(v3(0, 0.05, sz - 0.02), v3(0, sh - 0.16, sz - 0.02), 0.08, 0.12, MAT.black));
      st.add(knob(v3(0, sh - 0.15, sz + 0.18), v3(0, -0.15, 1)));
      st.add(oval(v3(-0.2, 0.27, sz - 0.14), v3(0.2, 0.27, sz - 0.14), 0.05, 0.05, MAT.black, v3(0, 1, 0)));
      for (const s of [-1, 1]) {
        st.add(box(0.025, 0.26, 0.3, MAT.black, v3(s * 0.19, 0.16, sz - 0.14)));
        st.add(disc(0.11, 0.035, MAT.black, v3(s * 0.225, 0.27, sz - 0.14)));
        st.add(disc(0.03, 0.045, MAT.steel, v3(s * 0.235, 0.27, sz - 0.14)));
      }
      // dossier haut (appui-tête compris) sur sa poutre, incliné comme le buste
      const u = v3(0, Math.cos(lean * R), Math.sin(lean * R)), bk = v3(0, -u.z, u.y).negate();
      const pc = v3(0, sh + 0.41, sz - 0.19 + Math.sin(-lean * R) * 0.32).add(u.clone().multiplyScalar(0.09));
      st.add(cushion(0.42, 0.94, 0.1, pc, lean, padB, 0.04));
      const b0 = pc.clone().add(bk.clone().multiplyScalar(0.08)), bLow = b0.clone().sub(u.clone().multiplyScalar(0.47)), bTop = b0.clone().add(u.clone().multiplyScalar(0.36));
      st.add(oval(bLow, bTop, 0.07, 0.05, kB, v3(1, 0, 0)));
      st.add(oval(v3(0, sh - 0.12, sz - 0.1), bLow, 0.07, 0.06, kB, v3(1, 0, 0)));
      // cadre arrière : arche noire derrière le dossier (portant les pivots si le bras vient d'en haut)
      const hR = over ? pv.y + 0.12 : sh + 1.02;
      const fr = new T.Group();
      fr.add(arch(wR, hR, kB));
      for (const s of [-1, 1]) fr.add(oval(v3(s * wR, 0.035, -0.16), v3(s * wR, 0.035, 0.16), 0.1, 0.06, kB, v3(1, 0, 0)));
      fr.add(disc(0.055, 0.03, kB, v3(wR + 0.05, 0.62, 0)), disc(0.055, 0.03, kB, v3(wR + 0.05, 0.84, 0)));
      fr.position.z = zR;
      st.add(fr);
      st.add(oval(v3(0, hR - 0.04, zR), bTop.clone().add(bk.clone().multiplyScalar(0.02)), 0.07, 0.06, kB, v3(1, 0, 0)));
      // tour de charge à droite, devant, panneau tourné vers le pratiquant ; poutre à hauteur de poitrine
      const xT = -0.66, zT = sz + 0.6, yB = 0.98;
      st.add(tower(xT, zT, 1.9, -Math.PI / 2, { o: c.fade(MAT.orange, "cote", right), k: kR, s: c.fade(MAT.stack, "cote", right), g: c.fade(MAT.panel, "cote", right), y: c.fade(MAT.knob, "cote", right) }));
      st.add(oval(v3(-wR, yB, zR), v3(xT - 0.04, yB, zR), 0.08, 0.06, kR, v3(0, 0, 1)));
      st.add(oval(v3(xT, yB, zR - 0.04), v3(xT, yB, zT - 0.22), 0.1, 0.07, kR, v3(0, 1, 0)));
      // pivots : en bas, paliers sur une traverse au sol ; en haut, moyeux à embout jaune portés par l'arche
      const xa = over ? wR * Math.sqrt(1 - ((pv.y - hR + wR) / wR) ** 2) : 0;
      if (!over) st.add(oval(v3(-pv.x, 0.06, pv.z), v3(pv.x, 0.06, pv.z), 0.06, 0.07, MAT.black, v3(0, 1, 0)));
      for (const s of [-1, 1]) {
        st.add(disc(over ? 0.06 : 0.065, 0.11, over ? kB : MAT.black, v3(s * pv.x, pv.y, pv.z)));
        if (over) st.add(disc(0.042, 0.02, MAT.knob, v3(s * (pv.x + 0.065), pv.y, pv.z)), oval(v3(s * (xa - 0.02), pv.y, pv.z), v3(s * (pv.x - 0.05), pv.y, pv.z), 0.07, 0.07, kB, v3(0, 1, 0)));
        else st.add(box(0.1, 0.03, 0.2, MAT.rubber, v3(s * pv.x, 0.015, pv.z)));
      }
      // bras mobiles. Venant du bas : tube cintré qui monte au-dessus des mains (embout blanc), poignée horizontale
      // tournée vers l'intérieur, tenue en pronation, embout blanc. Venant d'en haut : tube cintré, crochet jusqu'à
      // une poignée verticale gainée, embout blanc.
      const arms = {};
      for (const S of ["L", "R"]) {
        const s = S === "L" ? 1 : -1;
        const m = c.fade(MAT.black, "cote", v3(s, 0, 0), [0.9, 0.98]);
        const a = over ? Arm(1.0, 0.03, s * 0.07, 0, m) : Arm(0.86, 0.034, 0, -0.12, m, 0.13, -0.035);
        arms[S] = { a, h1: Rod(0.024, m), h2: Rod(0.024, m), k1: ball(0.024, m), j: ball(0.03, m), g: Rod(0.019, MAT.rubber), w: Rod(0.023, MAT.white), t: Rod(0.027, MAT.white) };
        if (!over) { arms[S].h2.visible = arms[S].k1.visible = false; arms[S].j.visible = false; }
        if (over) arms[S].t.visible = false;
        c.dyn.add(...Object.values(arms[S]));
      }
      return () => {
        for (const S of ["L", "R"]) {
          const g = grip(c.F, S), s = S === "L" ? 1 : -1, A = arms[S], P = v3(s * pv.x, pv.y, pv.z);
          if (!over) {
            const out = g.ac.clone().multiplyScalar(g.ac.x * s >= 0 ? 1 : -1).normalize(), at = d => g.c.clone().add(out.clone().multiplyScalar(d));
            const J = at(0.1);
            A.g.set(at(0.055), at(-0.055));
            A.w.set(at(-0.055), at(-0.078));
            A.h1.set(at(0.05), J);
            A.a.set(P, J);
            A.t.set(A.a.at(A.a.tip[0]), A.a.at(A.a.tip[1]));
            continue;
          }
          const ax = g.ac.clone().multiplyScalar(g.ac.y >= 0 ? 1 : -1);
          const top = g.c.clone().add(ax.clone().multiplyScalar(0.085)), bot = g.c.clone().sub(ax.clone().multiplyScalar(0.075));
          A.g.set(bot, top);
          A.w.set(top, top.clone().add(ax.clone().multiplyScalar(0.025)));
          // crochet au-dessus de la poignée, puis vers l'extérieur jusqu'au bras
          const k1 = top.clone().add(ax.clone().multiplyScalar(0.055)), J = k1.clone().add(v3(s * 0.1, 0.02, 0));
          A.h1.set(top, k1); A.k1.position.copy(k1);
          A.h2.set(k1, J); A.j.position.copy(J);
          A.a.set(P, J);
        }
      };
    },
    // banc plat olympique : coussin sur longeron ovale, pieds à patins
    bench: c => {
      const bh = c.p0.bh ?? 0.43;
      c.stat.add(cushion(0.3, 0.09, 1.22, v3(0, bh - 0.045, -0.28)));
      c.stat.add(oval(v3(0, bh - 0.11, -0.84), v3(0, bh - 0.11, 0.27), 0.08, 0.05, MAT.frame, v3(1, 0, 0)));
      for (const z of [0.2, -0.79]) {
        c.stat.add(oval(v3(0, 0.04, z), v3(0, bh - 0.11, z), 0.07, 0.1, MAT.frame));
        c.stat.add(oval(v3(-0.22, 0.03, z), v3(0.22, 0.03, z), 0.09, 0.05, MAT.frame, v3(0, 0, 1)));
      }
    },
    rack: c => { // montants du banc : crochets de barre gainés, porte-disques, traverse basse
      const bh = c.p0.bh ?? 0.43, zr = -0.62;
      for (const s of [-1, 1]) {
        c.stat.add(oval(v3(s * 0.55, 0.03, zr - 0.03), v3(s * 0.55, 1.16, zr + 0.02), 0.06, 0.09, MAT.frame, v3(0, 0, 1)));
        c.stat.add(box(0.05, 0.05, 0.12, MAT.rubber, v3(s * 0.55, bh + 0.62, zr + 0.08)));
        c.stat.add(box(0.05, 0.07, 0.02, MAT.rubber, v3(s * 0.55, bh + 0.655, zr + 0.13)));
        c.stat.add(oval(v3(s * 0.55, 0.03, zr - 0.3), v3(s * 0.55, 0.03, zr + 0.26), 0.1, 0.06, MAT.frame, v3(1, 0, 0)));
        c.stat.add(rod(v3(s * 0.58, 0.32, zr - 0.04), v3(s * 0.8, 0.34, zr - 0.04), 0.025, MAT.frame));
      }
      c.stat.add(oval(v3(-0.55, 0.14, zr - 0.04), v3(0.55, 0.14, zr - 0.04), 0.06, 0.06, MAT.frame, v3(0, 0, 1)));
    },
    // tirage vertical, d'après la machine des salles Basic-Fit : tour de charge orange face au pratiquant, potence noire
    // en A partant des deux montants et portant la poulie au-dessus de lui, boudins de cuisses sur une colonne noire
    // (molette jaune), barre droite à poignées gainées
    // o.handle(c, P) : autre accessoire au bout du câble (renvoie sa mise à jour, qui donne le point d'attache)
    pulldown: (c, o = {}) => {
      const sz = c.p0.sz || 0, z0 = sz + 0.08, zT = sz + 0.84, hT = 2.0;
      const bar = new T.Group();
      bar.add(rod(v3(-0.6, 0, 0), v3(0.6, 0, 0), 0.014, MAT.steel));
      for (const s of [-1, 1]) {
        bar.add(rod(v3(s * 0.6, 0, 0), v3(s * 0.65, -0.1, 0), 0.014, MAT.steel));
        bar.add(rod(v3(s * 0.4, 0, 0), v3(s * 0.62, 0, 0), 0.02, MAT.rubber));
        const e = shadow(new T.Mesh(new T.SphereGeometry(0.02, 12, 8), MAT.rubber)); e.position.set(s * 0.65, -0.1, 0); bar.add(e);
      }
      bar.add(rod(v3(0, 0, 0), v3(0, 0.07, 0), 0.012, MAT.steel));
      const cg = new T.BufferGeometry().setFromPoints([v3(), v3()]);
      const line = new T.Line(cg, MAT.cable);
      c.dyn.add(line);
      if (!o.handle) c.dyn.add(bar);
      // tour et potence devant le pratiquant, estompées quand on le regarde de face
      const fo = c.fade(MAT.orange, "face"), fk = c.fade(MAT.black, "face");
      c.stat.add(tower(0, zT, hT, 0, { o: fo, k: fk, s: c.fade(MAT.stack, "face"), g: c.fade(MAT.panel, "face"), y: c.fade(MAT.knob, "face") }));
      const H = v3(0, 2.3, z0 + 0.02), legs = [];
      for (const s of [-1, 1]) {
        const a = v3(s * 0.2, 1.5, zT - 0.07);
        legs.push(a);
        c.stat.add(box(0.1, 0.12, 0.05, fk, v3(s * 0.2, 1.5, zT - 0.08)));
        c.stat.add(oval(a, H.clone().add(v3(s * 0.03, -0.04, 0.03)), 0.06, 0.085, fk, v3(1, 0, 0)));
      }
      const t = 0.55, ca = legs[0].clone().lerp(H, t), cb = legs[1].clone().lerp(H, t);
      c.stat.add(oval(ca, cb, 0.05, 0.06, fk, v3(0, 1, 0)));
      c.stat.add(box(0.1, 0.12, 0.16, fk, H.clone().add(v3(0, 0.02, 0.06))));
      c.stat.add(disc(0.08, 0.04, fk, H.clone().add(v3(0, -0.03, -0.02))));
      c.stat.add(new T.Line(new T.BufferGeometry().setFromPoints([H.clone().add(v3(0, 0.05, 0.02)), v3(0, hT - 0.08, zT - 0.05)]), MAT.cable));
      // longeron du siège à la tour ; boudins de cuisses sur colonne réglable
      c.stat.add(oval(v3(0, 0.035, sz - 0.2), v3(0, 0.035, zT), 0.11, 0.07, MAT.black, v3(1, 0, 0)));
      const zp = 0.33, yp = 0.71, zc = zT - 0.3;
      c.stat.add(oval(v3(0, 0.05, zc), v3(0, yp + 0.07, zc), 0.07, 0.1, MAT.black));
      c.stat.add(knob(v3(0.035, 0.5, zc), v3(1, 0, 0)));
      c.stat.add(oval(v3(0, yp + 0.07, zc + 0.04), v3(0, yp + 0.07, zp), 0.055, 0.06, MAT.black, v3(1, 0, 0)));
      c.stat.add(rod(v3(-0.06, yp + 0.02, zp), v3(0.06, yp + 0.02, zp), 0.02, MAT.black));
      for (const s of [-1, 1]) {
        const roll = shadow(new T.Mesh(new T.CylinderGeometry(0.065, 0.065, 0.22, 24), MAT.pad));
        roll.position.set(s * 0.16, yp, zp); roll.rotation.z = Math.PI / 2; c.stat.add(roll);
      }
      const hand = o.handle ? o.handle(c, H.clone().add(v3(0, -0.1, -0.02))) : null;
      return () => {
        const a = grip(c.F, "L").c, b = grip(c.F, "R").c, m = a.clone().add(b).multiplyScalar(0.5);
        let top;
        if (hand) top = hand();
        else {
          bar.position.copy(m);
          bar.quaternion.setFromUnitVectors(v3(1, 0, 0), a.clone().sub(b).normalize());
          top = m.clone().add(v3(0, 0.07, 0));
        }
        const pa = cg.attributes.position;
        pa.setXYZ(0, top.x, top.y, top.z); pa.setXYZ(1, H.x, H.y - 0.1, H.z - 0.02); pa.needsUpdate = true;
        cg.computeBoundingSphere();
      };
    }
  };

  // outils de construction du matériel, pour les autres fichiers d'exercices (exos3d.js)
  const K = { v3, R, MAT, UP, shadow, rod, Rod, Tube, box, Oval, oval, knob, arch, tower, Arm, ball, disc, cushion, dumbbell, barbell, grip, wristFor, frameFrom, mir, side };
  window.Anim3D = { stage, has: id => !!X[id], X, PROPS, FAM, VIEWSETS, viewsOf, mix, K, load: base => BD.loadBody(base) };
})();
