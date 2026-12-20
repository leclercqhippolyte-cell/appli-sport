// Exercices en 3D (suite) : matériel courant et catalogue, ajoutés à Anim3D (anims3d.js).
(function () {
  "use strict";
  const A3 = window.Anim3D, T = window.THREE;
  if (!A3 || !T) return;
  const { v3, R, MAT, UP, shadow, rod, Rod, box, oval, knob, arch, tower, Arm, ball, disc, cushion, dumbbell, barbell, grip, mir } = A3.K;
  const X = A3.X, PROPS = A3.PROPS;
  const mid = (a, b) => a.clone().add(b).multiplyScalar(0.5);

  // ---------- matériel libre ----------
  // kettlebell : poignée à mi-chemin des deux mains (ou dans une main), boule pendue dans l'axe des mains
  function kettlebell() {
    const g = new T.Group();
    const bell = shadow(new T.Mesh(new T.SphereGeometry(0.105, 24, 18), MAT.plate)); bell.scale.y = 0.92; bell.position.y = -0.17; g.add(bell);
    const foot = shadow(new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.02, 20), MAT.plate)); foot.position.y = -0.265; g.add(foot);
    const h = shadow(new T.Mesh(new T.TorusGeometry(0.075, 0.014, 10, 24, Math.PI), MAT.plate)); h.position.y = -0.07; g.add(h);
    const e = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.004, 20), MAT.orange); e.rotation.x = Math.PI / 2; e.position.set(0, -0.17, 0.1); g.add(e);
    return g;
  }
  PROPS.kb = (c, S) => {
    const k = kettlebell(); c.dyn.add(k);
    return () => {
      const F = c.F;
      if (S === "L" || S === "R") { const g = grip(F, S); k.position.copy(g.c); k.quaternion.setFromUnitVectors(UP, g.hd.clone().negate()); return; }
      const a = grip(F, "L"), b = grip(F, "R"), m = mid(a.c, b.c), dn = a.hd.clone().add(b.hd).normalize();
      // poignée horizontale entre les mains, boule dans l'axe des mains
      const x = a.c.clone().sub(b.c).normalize(), y = dn.clone().negate(); y.sub(x.clone().multiplyScalar(y.dot(x))).normalize();
      k.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y)));
      k.position.copy(m).add(y.clone().multiplyScalar(0.07));
    };
  };
  // barre EZ (courte, à poignées coudées) tenue à deux mains
  PROPS.ez = (c, plates = [0.16]) => {
    const pm = c.fade(MAT.plate, "axe");
    const g = new T.Group();
    const add = (a, b, r = 0.013) => g.add(rod(v3(...a), v3(...b), r, MAT.steel));
    // le long de y : coudes de la barre autour des mains (y = ±0.25)
    add([0, -0.16, 0], [0, 0.16, 0]);
    for (const s of [-1, 1]) {
      add([0, s * 0.16, 0], [0.025, s * 0.21, 0]); add([0.025, s * 0.21, 0], [-0.025, s * 0.29, 0]); add([-0.025, s * 0.29, 0], [0, s * 0.33, 0]);
      add([0, s * 0.33, 0], [0, s * 0.36, 0], 0.025); add([0, s * 0.36, 0], [0, s * 0.62, 0], 0.025);
      plates.forEach((r, i) => { const d = shadow(new T.Mesh(new T.CylinderGeometry(r, r, 0.04, 28), pm)); d.position.y = s * (0.4 + i * 0.045); d.userData.plate = true; g.add(d); });
    }
    c.dyn.add(g);
    return () => {
      const a = grip(c.F, "L").c, b = grip(c.F, "R").c, d = a.clone().sub(b);
      const w = d.length() / 0.5; d.normalize();
      g.position.copy(mid(a, b)); g.quaternion.setFromUnitVectors(UP, d); g.scale.set(1, Math.max(0.85, Math.min(1.25, w)), 1);
      pm.userData.fade.axis.copy(d);
    };
  };
  // un haltère tenu verticalement à deux mains, paumes sous le disque du haut (extension nuque)
  // mode "hd" : haltère dans l'axe des mains, paumes contre le disque du haut (pull-over)
  PROPS.db2 = (c, mode) => {
    const d = dumbbell(0.3, 0.09); c.dyn.add(d);
    return () => {
      const a = grip(c.F, "L"), b = grip(c.F, "R");
      if (mode === "hd") { const dir = a.hd.clone().add(b.hd).normalize(); d.quaternion.setFromUnitVectors(UP, dir); d.position.copy(mid(a.c, b.c)).add(dir.multiplyScalar(0.1)); return; }
      d.position.copy(mid(a.c, b.c)).add(v3(0, -0.11, 0));
    };
  };
  // marche (bloc à mollets) de z à z + d, et barre d'appui
  PROPS.step = (c, o = {}) => {
    const h = o.h ?? 0.1, z = o.z ?? 0.06, w = o.w ?? 0.5, d = o.d ?? 0.3;
    c.stat.add(cushion(w, h, d, v3(o.x || 0, h / 2, z + d / 2), 0, MAT.black, 0.02));
    if (o.rail) { const x = o.rail[0], zr = o.rail[1]; c.stat.add(oval(v3(x, 0.02, zr), v3(x, 1.25, zr), 0.05, 0.05, MAT.black)); c.stat.add(box(0.22, 0.04, 0.22, MAT.black, v3(x, 0.02, zr))); }
  };

  // ---------- bancs ----------
  // banc réglable des salles (coussins noirs, cadre noir, pieds à patins), ajusté au corps dans la pose de départ :
  // dossier sous le dos, dans l'axe du buste ; assise sous le bassin (o.flat : un seul long coussin, banc plat ou
  // décliné). o.rack : montants à crochets à hauteur de la barre bras tendus ; o.rollers : boudins pour les jambes (décliné)
  PROPS.benchA = (c, o = {}) => {
    c.solve(o.k ?? 0);
    const F = c.F, qc = F.Qw[F.ix.spine02], up = v3(0, 1, 0).applyQuaternion(qc), fwd = v3(0, 0, 1).applyQuaternion(qc);
    const pel = F.P("pelvis").clone(), th = 0.085, W = 0.29;
    const ax = v3(0, up.y, up.z).normalize(), nrm = v3(0, fwd.y, fwd.z).normalize();
    const b0 = F.P("spine02").clone().sub(nrm.clone().multiplyScalar(o.gap ?? 0.115)); b0.x = 0;
    const tP = pel.clone().sub(b0).dot(ax);
    const kB = o.flat ? MAT.black : c.fade(MAT.black, "dos"), padB = o.flat ? MAT.pad : c.fade(MAT.pad, "dos");
    const st = c.stat, pt = t => b0.clone().add(ax.clone().multiplyScalar(t)), under = (p, d) => p.clone().sub(nrm.clone().multiplyScalar(d));
    // coussin le long du dossier : axe y du coussin selon ax, épaisseur selon la normale
    const padAlong = (t0, t1, mat) => { const m = cushion(W, t1 - t0, th, under(pt((t0 + t1) / 2), th / 2), 0, mat, 0.035); m.rotation.x = Math.atan2(ax.z, ax.y); st.add(m); return m; };
    let zF, zR, lowB, highB;
    if (o.flat) {
      const t0 = tP - (o.front ?? 0.3), t1 = t0 + (o.L ?? 1.18);
      padAlong(t0, t1, MAT.pad);
      lowB = under(pt(t0 + 0.12), th); highB = under(pt(t1 - 0.14), th);
      zF = lowB.z; zR = highB.z;
      for (const p of [lowB, highB]) {
        st.add(oval(v3(0, 0.04, p.z), v3(0, p.y - 0.01, p.z), 0.07, 0.1, MAT.frame));
        st.add(oval(v3(-0.22, 0.03, p.z), v3(0.22, 0.03, p.z), 0.09, 0.05, MAT.frame, v3(0, 0, 1)));
        for (const s of [-1, 1]) st.add(box(0.07, 0.02, 0.08, MAT.rubber, v3(s * 0.22, 0.01, p.z)));
      }
      st.add(oval(v3(0, Math.min(lowB.y, highB.y) - 0.07, lowB.z), v3(0, Math.min(lowB.y, highB.y) - 0.07, highB.z), 0.08, 0.05, MAT.frame, v3(1, 0, 0)));
    } else {
      // assise horizontale sous le bassin, dossier depuis l'assise jusqu'au-dessus des épaules
      const ys = pel.y - (o.seatDrop ?? 0.1), zs = pel.z + 0.07, sl = o.seatL ?? 0.38;
      st.add(cushion(W + 0.02, th, sl, v3(0, ys - th / 2, zs), o.seat || 0, MAT.pad, 0.035));
      const t0 = Math.max(tP + 0.02, (ys + 0.02 - b0.y) / Math.max(ax.y, 0.2)), t1 = t0 + (o.L ?? 0.82);
      padAlong(t0, t1, padB);
      lowB = under(pt(t0 + 0.05), th + 0.02); highB = under(pt(t1 - 0.25), th + 0.02);
      zF = zs + sl / 2 + 0.06; zR = Math.min(lowB.z - 0.5, highB.z - 0.05);
      const yb = 0.12;
      st.add(oval(v3(0, yb, zR), v3(0, yb, zF), 0.08, 0.05, MAT.frame, v3(1, 0, 0)));
      st.add(oval(v3(0, yb, zs), v3(0, ys - th - 0.02, zs), 0.07, 0.07, MAT.frame));
      st.add(box(0.16, 0.04, sl * 0.7, MAT.frame, v3(0, ys - th - 0.02, zs)));
      // cadre du dossier (sous le coussin), articulé près de l'assise, et béquille réglable sur la poutre
      const topB = under(pt(t1 - 0.06), th + 0.02), midB = lowB.clone().lerp(topB, 0.45);
      st.add(oval(v3(0, ys - th - 0.03, zs - sl / 2 + 0.04), lowB, 0.07, 0.05, kB, v3(1, 0, 0)));
      st.add(oval(lowB, topB, 0.07, 0.05, kB, v3(1, 0, 0)));
      st.add(oval(v3(0, yb + 0.02, Math.min(midB.z, lowB.z) - 0.3), midB, 0.055, 0.04, kB, v3(1, 0, 0)));
      for (const [z, m] of [[zF, MAT.frame], [zR, kB]]) {
        st.add(oval(v3(-0.24, 0.035, z), v3(0.24, 0.035, z), 0.09, 0.06, m, v3(0, 0, 1)));
        for (const s of [-1, 1]) st.add(box(0.07, 0.02, 0.08, MAT.rubber, v3(s * 0.24, 0.01, z)));
      }
      st.add(oval(v3(0, 0.035, zR), v3(0, yb, zR + 0.02), 0.07, 0.06, kB));
      st.add(oval(v3(0, 0.035, zF), v3(0, yb, zF - 0.02), 0.07, 0.06, MAT.frame));
    }
    if (o.rollers) { // décliné : boudins devant l'assise, pour caler les chevilles
      const r = o.rollers;
      st.add(oval(v3(0, 0.04, r[1] - 0.12), v3(0, r[0] - 0.05, r[1]), 0.07, 0.09, MAT.frame));
      for (const dy of [0, -0.15]) for (const s of [-1, 1]) {
        const ro = shadow(new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.2, 20), MAT.pad)); ro.rotation.z = Math.PI / 2; ro.position.set(s * 0.13, r[0] + dy, r[1] + dy * 0.2); st.add(ro);
      }
    }
    if (o.rack) { // montants et crochets à hauteur de la barre bras tendus
      c.solve(1);
      // montants derrière la tête, crochets avancés jusqu'à l'aplomb de la barre
      const g = mid(grip(F, "L").c, grip(F, "R").c), yh = g.y + 0.03, xs = 0.56;
      const zr = Math.min(g.z - 0.07, F.P("head").z - 0.2, highB.z - 0.08), zh = g.z - 0.03;
      for (const s of [-1, 1]) {
        st.add(oval(v3(s * xs, 0.03, zr), v3(s * xs, yh + 0.22, zr), 0.06, 0.09, MAT.frame, v3(0, 0, 1)));
        st.add(oval(v3(s * xs, yh - 0.04, zr), v3(s * xs, yh - 0.04, zh + 0.02), 0.045, 0.05, MAT.frame, v3(1, 0, 0)));
        st.add(box(0.05, 0.05, 0.1, MAT.rubber, v3(s * xs, yh - 0.02, zh)));
        st.add(box(0.05, 0.07, 0.02, MAT.rubber, v3(s * xs, yh + 0.015, zh + 0.05)));
        st.add(oval(v3(s * xs, 0.03, zr - 0.3), v3(s * xs, 0.03, zr + 0.26), 0.1, 0.06, MAT.frame, v3(1, 0, 0)));
      }
      st.add(oval(v3(-xs, 0.14, zr), v3(xs, 0.14, zr), 0.06, 0.06, MAT.frame, v3(0, 0, 1)));
    }
  };

  // banc plat posé librement : centre (x, z), hauteur du coussin y, longueur L, tourné de rot degrés (90 : en travers)
  PROPS.fbench = (c, o = {}) => {
    const g = new T.Group(), y = o.y ?? 0.44, L = o.L ?? 1.2, th = 0.085;
    g.add(cushion(0.29, th, L, v3(0, y - th / 2, 0), 0, MAT.pad, 0.035));
    g.add(oval(v3(0, y - th - 0.06, -L / 2 + 0.12), v3(0, y - th - 0.06, L / 2 - 0.12), 0.08, 0.05, MAT.frame, v3(1, 0, 0)));
    for (const z of [-L / 2 + 0.14, L / 2 - 0.14]) {
      g.add(oval(v3(0, 0.04, z), v3(0, y - th - 0.01, z), 0.07, 0.1, MAT.frame));
      g.add(oval(v3(-0.22, 0.03, z), v3(0.22, 0.03, z), 0.09, 0.05, MAT.frame, v3(0, 0, 1)));
      for (const s of [-1, 1]) g.add(box(0.07, 0.02, 0.08, MAT.rubber, v3(s * 0.22, 0.01, z)));
    }
    g.position.set(o.x || 0, 0, o.z || 0); g.rotation.y = (o.rot || 0) * R;
    c.stat.add(g);
  };

  // ---------- catalogue ----------
  const BAR = { grip: "bar", shrug: 0.6 };
  // bras pendants, prise en pronation devant les cuisses (barre)
  const hang = (x = 0.02, z = 0.11, y = -0.525) => ({ h: [x, y, z], e: [0.15, 0, -1], p: [0, 0, -1], ...BAR });

  // curls
  X["curl-barre"] = {
    fam: "stand",
    A: { a: { c: [10, 0.06, -1, 0.06], e: [0.05, -0.1, -1], p: "sup", grip: "bar" } },
    B: { a: { c: [132, 0.05, -1, 0.2], e: [0.05, -0.1, -1], p: "sup", grip: "bar", shrug: 0 } },
    props: [["ez"]], view: "34", tech: { flare: "L" }
  };
  X["curl-marteau"] = {
    fam: "stand",
    A: { a: { c: [10, 0.05, -1, 0.04], e: [0.05, -0.1, -1], p: [-1, 0, 0], grip: "handle" } },
    B: { a: { c: [130, 0.04, -1, 0.18], e: [0.05, -0.1, -1], p: [-1, 0, 0], grip: "handle", shrug: 0 } },
    props: [["db", "L"], ["db", "R"]], view: "34", tech: { flare: "L" }
  };
  X["curl-inverse"] = {
    fam: "stand",
    A: { a: { c: [10, 0.06, -1, 0.06], e: [0.05, -0.1, -1], p: "pro", grip: "bar" } },
    B: { a: { c: [125, 0.05, -1, 0.2], e: [0.05, -0.1, -1], p: "pro", grip: "bar", shrug: 0 } },
    props: [["ez"]], view: "34", tech: { flare: "L" }
  };
  // épaules debout
  X["elev-front"] = {
    fam: "stand",
    A: { a: { r: [8, 78, 0.54], e: [0.6, -0.6, 0], p: [0, 0, -1], grip: "handle" } },
    B: { a: { r: [88, 78, 0.54], e: [0.6, -0.6, 0], p: [0, -1, 0], grip: "handle" } },
    props: [["db", "L"], ["db", "R"]], view: "profil",
    tech: { mark: { at: "epaules", txt: "Montez les mains jusqu'à la hauteur des épaules", short: "Hauteur des épaules", tick: true } }
  };
  X["shrug-barre"] = {
    fam: "stand",
    A: { a: hang(0.03, 0.1) },
    B: { a: { ...hang(0.03, 0.1, -0.44), lift: 34 } },
    props: [["barhands"]], view: "face"
  };
  X["shrug-halteres"] = {
    fam: "stand",
    A: { a: { h: [0.04, -0.525, 0.02], e: [0.3, 0, -1], p: [-1, 0, 0.1], grip: "handle", shrug: 0.6 } },
    B: { a: { h: [0.04, -0.455, 0.02], e: [0.3, 0, -1], p: [-1, 0, 0.1], grip: "handle", lift: 26 } },
    props: [["db", "L"], ["db", "R"]], view: "face"
  };
  X["tirage-menton"] = {
    fam: "stand",
    A: { a: { h: [-0.08, -0.52, 0.11], e: [0.4, 0, -1], p: [0, 0, -1], grip: "bar" } },
    B: { a: { h: [-0.1, -0.08, 0.13], e: [1, 0.5, -0.3], p: [0, -0.4, -1], d: [0, -1, 0.2], grip: "bar" } },
    props: [["ez"]], view: "34",
    tech: { mark: { at: "epaules", txt: "Coudes plus hauts que les mains, sans dépasser la hauteur des épaules", short: "Hauteur des épaules", span: 0.6 }, flare: "L" }
  };
  X["dev-militaire-barre"] = {
    fam: "stand",
    A: { st: 0.13, nod: -6, a: { h: [0.07, 0.02, 0.14], e: [0.35, -1, 0.5], p: [0, 0.2, 1], d: [0, 1, -0.25], grip: "bar", shrug: 0.5 } },
    B: { st: 0.13, a: { h: [0.07, 0.535, 0.02], e: [1, 0, 0], p: [0, 0.2, 1], d: [0, 1, 0.1], grip: "bar" } },
    props: [["barhands", [0.225, 0.2]]], view: "34",
    tech: { mark: { at: "menton", txt: "La barre part sous le menton, au-dessus du milieu du pied", short: "Menton", tick: true }, push: "h" }
  };
  // ---------- buste penché, soulevés de terre (bras pendants : main sous l'épaule, axes de la scène) ----------
  const HW = (x, z, y = -0.545) => ({ hw: [x, y, z], e: [0.2, 0.3, -1], wf: true, p: [0, 0, -1], grip: "bar", shrug: 0.4 });
  X["oiseau-halteres"] = {
    fam: "stand",
    A: { st: 0.13, sq: 0.07, bk: 0.2, lean: 72, ptilt: 62, nod: -20, a: { rw: [6, 60, 0.53], e: [0.6, 0.4, -0.2], wf: true, p: [-1, 0, 0.2], grip: "handle", shrug: 0.3 } },
    B: { st: 0.13, sq: 0.07, bk: 0.2, lean: 72, ptilt: 62, nod: -20, a: { rw: [84, 12, 0.53], e: [0.2, 1, -0.4], wf: true, p: [0, -1, 0.2], grip: "handle", shrug: 0.3, prot: 0 } },
    props: [["db", "L"], ["db", "R"]], view: "34",
    tech: { torso: "v" }
  };
  X["rowing-barre"] = {
    fam: "stand",
    A: { st: 0.13, sq: 0.1, bk: 0.2, lean: 48, ptilt: 40, nod: -22, a: { ...HW(0.04, 0.01) } },
    B: { st: 0.13, sq: 0.1, bk: 0.2, lean: 48, ptilt: 40, nod: -22, a: { hw: [0.07, -0.2, -0.17], e: [0.25, 0.5, -1], wf: true, p: [0, -0.5, -1], grip: "bar", shrug: 0.4, prot: 0 } },
    props: [["barhands"]], view: "profil",
    tech: { torso: "v", flare: "L", push: "b", pull: true }
  };
  X["rowing-yates"] = {
    fam: "stand",
    A: { st: 0.13, sq: 0.08, bk: 0.12, lean: 28, ptilt: 22, nod: -10, a: { ...HW(0.04, 0.02), p: [0, 0, 1] } },
    B: { st: 0.13, sq: 0.08, bk: 0.12, lean: 28, ptilt: 22, nod: -10, a: { hw: [0.06, -0.3, -0.2], e: [0.15, 0.3, -1], wf: true, p: [0, 0.3, 1], grip: "bar", shrug: 0.4, prot: 0 } },
    props: [["ez"]], view: "profil",
    tech: { torso: "v", flare: "L", push: "b", pull: true }
  };
  X.sdt = {
    fam: "stand",
    A: { st: 0.12, toe: 10, sq: 0.36, bk: 0.29, lean: 58, ptilt: 50, nod: -30, a: { ...HW(0.065, -0.03) }, l: { ko: 0.8 } },
    B: { st: 0.12, toe: 10, sq: 0, bk: 0, lean: -3, ptilt: -2, nod: 0, a: { ...HW(0.065, 0.03), shrug: 0.2 } }, M: { st: 0.12, toe: 10, sq: 0.2, bk: 0.2, lean: 38, ptilt: 32, nod: -22, a: { ...HW(0.065, -0.02), shrug: 0.3 }, l: { ko: 0.8 } },
    props: [["barhands"]], view: "profil", crop: true,
    tech: { knee: true, torso: "v" }
  };
  X["sdt-roumain"] = {
    fam: "stand",
    A: { st: 0.12, sq: 0.02, bk: 0.02, lean: -2, ptilt: -2, a: { ...HW(0.03, 0.05), shrug: 0.2 } },
    B: { st: 0.12, sq: 0.07, bk: 0.2, lean: 68, ptilt: 64, nod: -26, a: { ...HW(0.03, 0.0) } },
    props: [["barhands"]], view: "profil", crop: true,
    tech: { knee: true, torso: "v" }
  };
  X["sdt-roumain-halteres"] = {
    fam: "stand",
    A: { st: 0.12, sq: 0.02, bk: 0.02, lean: -2, ptilt: -2, a: { ...HW(0.0, 0.06), grip: "handle", shrug: 0.2 } },
    B: { st: 0.12, sq: 0.07, bk: 0.2, lean: 68, ptilt: 64, nod: -26, a: { ...HW(0.0, 0.01), grip: "handle" } },
    props: [["db", "L"], ["db", "R"]], view: "profil",
    tech: { knee: true, torso: "v" }
  };
  X["sdt-jambes-tendues"] = {
    fam: "stand",
    A: { st: 0.11, sq: 0.0, bk: 0.0, lean: -2, ptilt: -2, a: { ...HW(0.03, 0.05), shrug: 0.2 } },
    B: { st: 0.11, sq: 0.02, bk: 0.17, lean: 84, ptilt: 70, nod: -18, a: { ...HW(0.03, 0.03) } },
    props: [["barhands"]], view: "profil", crop: true,
    tech: { knee: true, torso: "v" }
  };
  X["good-morning"] = {
    fam: "stand",
    A: { st: 0.15, toe: 10, a: { h: [0.16, 0.02, -0.12], e: [0.2, -1, -0.6], p: [0, -0.2, 1], grip: "bar", shrug: 0, prot: 0 } },
    B: { st: 0.15, toe: 10, sq: 0.06, bk: 0.2, lean: 72, ptilt: 64, nod: -25, a: { h: [0.16, 0.02, -0.12], e: [0.2, -1, -0.6], p: [0, -0.2, 1], grip: "bar", shrug: 0, prot: 0 } },
    props: [["barback"]], view: "profil", tech: { knee: true, torso: "v" }
  };
  X["sdt-sumo"] = {
    fam: "stand",
    A: { st: 0.3, toe: 35, sq: 0.38, bk: 0.08, lean: 34, ptilt: 26, nod: -20, a: { ...HW(-0.06, 0.0) }, l: { ko: 1.6 } },
    B: { st: 0.3, toe: 35, sq: 0.02, bk: 0, lean: -2, ptilt: -2, a: { ...HW(-0.06, 0.03), shrug: 0.2 } },
    props: [["barhands"]], view: "34", crop: true,
    tech: { knee: true, torso: "v" }
  };

  // ---------- squats et fentes ----------
  X["front-squat"] = {
    fam: "stand",
    A: { st: 0.18, toe: 16, lean: 4, a: { h: [0.1, 0.07, 0.09], e: [0.45, 0.15, 1], p: [0, 1, 0], d: [-0.1, 0.45, -1], grip: "bar", shrug: 0.4, prot: 0.6 } },
    B: { st: 0.18, toe: 16, sq: 0.45, bk: 0.12, lean: 22, ptilt: 22, nod: -12, a: { h: [0.1, 0.07, 0.09], e: [0.45, 0.15, 1], p: [0, 1, 0], d: [-0.1, 0.45, -1], grip: "bar", shrug: 0.4, prot: 0.6 }, l: { ko: 1.2 } },
    props: [["barhands", [0.225, 0.2]]], view: "34", tech: { knee: true, torso: "v" }
  };
  X["squat-goblet"] = {
    fam: "stand",
    A: { st: 0.2, toe: 20, lean: 3, a: { h: [-0.14, -0.2, 0.2], e: [0.2, -1, 0.1], p: [-0.7, 0.6, 0], d: [0.1, 0.4, 0.3], grip: "handle", shrug: 0.3 } },
    B: { st: 0.2, toe: 20, sq: 0.48, bk: 0.1, lean: 20, ptilt: 22, nod: -12, a: { h: [-0.14, -0.2, 0.2], e: [0.2, -1, 0.1], p: [-0.7, 0.6, 0], d: [0.1, 0.4, 0.3], grip: "handle", shrug: 0.3 }, l: { ko: 1.5 } },
    props: [["kb"]], view: "34", tech: { knee: true, torso: "v" }
  };
  X["kb-swing"] = {
    fam: "stand",
    A: { st: 0.2, toe: 14, sq: 0.13, bk: 0.22, lean: 62, ptilt: 56, nod: -28, a: { r: [8, 100, 0.5, -0.17], e: [0.3, 0, -1], p: [-1, 0, 0], grip: "handle", shrug: 0.4 }, l: { ko: 1.2 } },
    B: { st: 0.2, toe: 14, sq: 0, bk: 0, lean: -4, ptilt: -6, a: { r: [92, 100, 0.5, -0.17], e: [0.3, 0, -1], p: [-1, 0, 0], grip: "handle", shrug: 0.4 } },
    props: [["kb"]], view: "profil", tech: { torso: "v" }
  };
  // fentes : jambe gauche devant, droite derrière sur la pointe du pied
  const lunge = (sq, bk, lean, zF, zB, fp, toe2) => ({ st: 0.1, sq, bk, lean, ptilt: lean * 0.6, lL: { z: zF, st: 0.1 }, lR: { B: [0.1, 0, zB], fq: [fp, 0, 0], toe2, kp: [0.05, -0.2, 1] } });
  const dbHang = { a: { h: [0.04, -0.52, 0.03], e: [0.3, 0, -1], p: [-1, 0, 0.1], grip: "handle", shrug: 0.5 } };
  X.fentes = {
    fam: "stand",
    A: { ...lunge(0.04, -0.05, 2, 0.42, -0.38, 40, 40), ...dbHang },
    B: { ...lunge(0.4, -0.08, 6, 0.42, -0.38, 52, 52), ...dbHang },
    props: [["db", "L"], ["db", "R"]], view: "profil", tech: { knee: "L", torso: "v" }
  };
  X["fentes-marchees"] = {
    fam: "stand",
    A: { ...lunge(0.05, -0.08, 4, 0.5, -0.42, 44, 44), ...dbHang },
    B: { ...lunge(0.42, -0.1, 10, 0.5, -0.42, 56, 56), ...dbHang },
    props: [["db", "L"], ["db", "R"]], view: "profil", tech: { knee: "L", torso: "v" }
  };
  // mollets : debout sur la jambe gauche, l'avant du pied sur une marche, haltère à gauche, main droite sur un appui
  X["mollets-unilateral"] = {
    fam: "stand",
    A: { at: [0, 0.068, 0], lL: { B: [0.1, 0.1, 0.13], fq: [-20, 0, 6] }, lR: { A: [0.12, 0.42, -0.2], fq: [30, 0, 0], kp: [0, 0, 1] }, aL: { h: [0.04, -0.52, 0.03], e: [0.3, 0, -1], p: [-1, 0, 0.1], grip: "handle" }, aR: { W: [0.45, 1.1, 0.38], e: [1, -0.5, -0.5], p: [-0.3, 0, 1], grip: "handle" } },
    B: { at: [0, 0.122, 0], lL: { B: [0.1, 0.1, 0.13], fq: [30, 0, 6] }, lR: { A: [0.12, 0.47, -0.2], fq: [30, 0, 0], kp: [0, 0, 1] }, aL: { h: [0.04, -0.52, 0.03], e: [0.3, 0, -1], p: [-1, 0, 0.1], grip: "handle" }, aR: { W: [0.45, 1.16, 0.38], e: [1, -0.5, -0.5], p: [-0.3, 0, 1], grip: "handle" } },
    props: [["db", "L"], ["step", { h: 0.1, z: 0.06, d: 0.34, w: 0.6, x: 0.06, rail: [-0.45, 0.42] }]], view: "profil"
  };
  // extension nuque : un haltère à deux mains, coudes pointés vers le haut
  X["ext-nuque"] = {
    fam: "stand",
    A: { a: { c: [-142, -0.22, 1, 0.12], e: [0.2, 0.5, 1], p: [-1, 0, 0.3], grip: "handle", shrug: 0.7 } },
    B: { a: { c: [-12, -0.22, 1, 0.12], e: [0.2, 0.5, 1], p: [-1, 0, 0.3], grip: "handle", shrug: 0.7 } },
    props: [["db2"]], view: "profil"
  };

  // ---------- sur banc ----------
  // allongé sur banc plat : coudes, prise
  const LIE = { bh: 0.43, pz: 0.2, st: 0.27, fz: 0.66, nod: -6 };
  X["dc-halteres"] = {
    fam: "lie",
    A: { ...LIE, a: { h: [0.2, -0.08, 0.1], e: [0.8, -0.6, -0.5], p: [0, -1, 0.3], grip: "handle", shrug: 0, prot: 0 } },
    B: { ...LIE, a: { h: [0.06, 0.0, 0.52], e: [1, -0.4, -0.2], p: [0, -1, 0.3], grip: "handle", shrug: 0, prot: 0.7 } },
    props: [["benchA", { flat: true }], ["db", "L"], ["db", "R"]], view: "34",
    tech: { mark: { at: "pec-mil", txt: "Haltères sur les côtés de la poitrine, au niveau du milieu des pectoraux", short: "Milieu des pectoraux", tick: true }, flare: "L", flareK: 0.35, push: "b" }
  };
  X["dc-serre"] = {
    fam: "lie",
    A: { ...LIE, a: { h: [0.06, -0.12, 0.14], e: [0.35, -0.8, -0.5], p: [0, -1, 0.25], grip: "bar", shrug: 0, prot: 0 } },
    B: { ...LIE, a: { h: [0.05, -0.04, 0.53], e: [0.6, -0.6, -0.2], p: [0, -1, 0.25], grip: "bar", shrug: 0, prot: 0.6 } },
    props: [["bench"], ["barhands"], ["rack"]], view: "34",
    tech: { mark: { at: "pec-bas", txt: "La barre descend sur le bas des pectoraux, coudes près du buste", short: "Bas des pectoraux", tick: true }, flare: "L", flareK: 0.35, push: "b" }
  };
  // incliné : assis, buste allongé à 40° de l'horizontale
  const INC = { sh: 0.46, sz: 0.02, lean: -50, ptilt: -24, fz: 0.46, st: 0.22, nod: 18 };
  X["di-barre"] = {
    fam: "seat",
    A: { ...INC, a: { h: [0.17, -0.06, 0.14], e: [0.8, -0.6, -0.45], p: [0, -1, 0.3], grip: "bar", shrug: 0, prot: 0 } },
    B: { ...INC, a: { h: [0.16, 0.02, 0.52], e: [1, -0.35, -0.2], p: [0, -1, 0.3], grip: "bar", shrug: 0, prot: 0.6 } },
    props: [["benchA", { rack: true }], ["barhands"]], view: "34", views: "up",
    tech: { mark: { at: "pec-haut", txt: "La barre descend sur le haut des pectoraux", short: "Haut des pectoraux", tick: true }, flare: "L", flareK: 0.35, push: "h" }
  };
  X["di-halteres"] = {
    fam: "seat",
    A: { ...INC, a: { h: [0.2, -0.04, 0.1], e: [0.8, -0.6, -0.5], p: [0, -1, 0.3], grip: "handle", shrug: 0, prot: 0 } },
    B: { ...INC, a: { h: [0.06, 0.02, 0.52], e: [1, -0.4, -0.2], p: [0, -1, 0.3], grip: "handle", shrug: 0, prot: 0.7 } },
    props: [["benchA"], ["db", "L"], ["db", "R"]], view: "34",
    tech: { mark: { at: "pec-haut", txt: "Haltères sur les côtés du haut des pectoraux", short: "Haut des pectoraux", tick: true }, flare: "L", flareK: 0.35, push: "h" }
  };
  // décliné : tête plus basse que le bassin, chevilles calées sous les boudins
  const DEC = { inc: -17, bh: 0.5, pz: 0.25, nod: -8, lL: { A: [0.13, 0.4, 0.72], fq: [10, 0, 6], kp: [0.15, 1, 0.3] }, lR: { A: [0.13, 0.4, 0.72], fq: [10, 0, 6], kp: [0.15, 1, 0.3] } };
  X["dd-barre"] = {
    fam: "lie",
    A: { ...DEC, a: { h: [0.17, -0.12, 0.13], e: [0.8, -0.55, -0.45], p: [0, -1, 0.25], grip: "bar", shrug: 0, prot: 0 } },
    B: { ...DEC, a: { h: [0.16, -0.06, 0.5], e: [1, -0.35, -0.2], p: [0, -1, 0.25], grip: "bar", shrug: 0, prot: 0.6 } },
    props: [["benchA", { flat: true, front: 0.22, L: 1.12, rollers: [0.48, 0.66], rack: true }], ["barhands"]], view: "34",
    tech: { mark: { at: "pec-bas", txt: "La barre descend sur le bas des pectoraux", short: "Bas des pectoraux", tick: true }, flare: "L", flareK: 0.35, push: "b" }
  };
  // écartés : bras légèrement fléchis, trajet en arc (r dans le repère du buste : avant = vers le plafond)
  X["ecarte-halteres"] = {
    fam: "lie",
    A: { ...LIE, a: { r: [92, -8, 0.5], e: [0, -0.5, -1], p: [-0.3, 0, 1], grip: "handle", shrug: 0, prot: 0 } },
    B: { ...LIE, a: { r: [90, 80, 0.5], e: [0.3, -0.6, -0.6], p: [-1, 0, 0.2], grip: "handle", shrug: 0, prot: 0.6 } },
    props: [["benchA", { flat: true }], ["db", "L"], ["db", "R"]], view: "34",
    tech: { mark: { at: "epaules", txt: "Descendez les coudes jusqu'à la hauteur des épaules, pas plus bas", short: "Hauteur des épaules", tick: true } }
  };
  X["ecarte-incline"] = {
    fam: "seat",
    A: { ...INC, a: { r: [92, -8, 0.5], e: [0, -0.5, -1], p: [-0.3, 0, 1], grip: "handle", shrug: 0, prot: 0 } },
    B: { ...INC, a: { r: [90, 80, 0.5], e: [0.3, -0.6, -0.6], p: [-1, 0, 0.2], grip: "handle", shrug: 0, prot: 0.6 } },
    props: [["benchA"], ["db", "L"], ["db", "R"]], view: "34",
    tech: { mark: { at: "epaules", txt: "Descendez les coudes jusqu'à la hauteur des épaules, pas plus bas", short: "Hauteur des épaules", tick: true } }
  };
  // pull-over : un haltère à deux mains, bras presque tendus, de derrière la tête au-dessus de la poitrine
  X.pullover = {
    fam: "lie",
    A: { ...LIE, a: { r: [196, 90, 0.5, -0.15], e: [0.6, 0.2, -0.3], p: [-1, 0, 0], grip: "handle", shrug: 0.6 } },
    B: { ...LIE, a: { r: [92, 90, 0.5, -0.15], e: [0.6, -0.6, 0], p: [-1, 0, 0], grip: "handle", shrug: 0, prot: 0.6 } },
    props: [["benchA", { flat: true }], ["db2", "hd"]], view: "profil", views: "lie",
    tech: { mark: { at: "yeux", txt: "En bas, les bras restent dans le prolongement du buste, sans cambrer", short: "Hauteur des yeux", tick: true } }
  };
  // extensions couchées : bras verticaux, seul l'avant-bras bouge
  X["barre-front"] = {
    fam: "lie",
    A: { ...LIE, a: { c: [-105, 0.02, 0.28, 1], e: [0.1, -1, 0.1], p: "pro", grip: "bar", shrug: 0, prot: 0.4 } },
    B: { ...LIE, a: { c: [-8, 0.02, 0.28, 1], e: [0.1, -1, 0.1], p: "pro", grip: "bar", shrug: 0, prot: 0.4 } },
    props: [["benchA", { flat: true }], ["ez"]], view: "profil", views: "lie",
    tech: { mark: { at: "yeux", txt: "La barre descend vers le front, coudes fixes", short: "Front", tick: true } }
  };
  X["ext-couchee-halteres"] = {
    fam: "lie",
    A: { ...LIE, a: { c: [-112, 0.05, 0.2, 1], e: [0.1, -1, 0.1], p: [-1, 0, 0], grip: "handle", shrug: 0, prot: 0.4 } },
    B: { ...LIE, a: { c: [-8, 0.05, 0.2, 1], e: [0.1, -1, 0.1], p: [-1, 0, 0], grip: "handle", shrug: 0, prot: 0.4 } },
    props: [["benchA", { flat: true }], ["db", "L"], ["db", "R"]], view: "profil", views: "lie"
  };

  X["curl-incline"] = {
    fam: "seat",
    A: { sh: 0.46, sz: 0.02, lean: -45, ptilt: -20, fz: 0.46, st: 0.22, nod: 14, a: { c: [8, 0.07, -0.71, -0.7], e: [0.05, -0.1, -1], p: "sup", grip: "handle", shrug: 0 } },
    B: { sh: 0.46, sz: 0.02, lean: -45, ptilt: -20, fz: 0.46, st: 0.22, nod: 14, a: { c: [128, 0.07, -0.71, -0.62], e: [0.05, -0.1, -1], p: "sup", grip: "handle", shrug: 0 } },
    props: [["benchA"], ["db", "L"], ["db", "R"]], view: "profil", tech: { flare: "L" }
  };
  // assis, dossier presque vertical
  const UPR = { sh: 0.46, sz: 0.02, lean: -9, ptilt: -6, fz: 0.42, st: 0.2 };
  X["dev-militaire"] = {
    fam: "seat",
    A: { ...UPR, a: { h: [0.27, 0.21, 0.05], e: [1, -0.7, 0.1], p: [0, 0, 1], grip: "handle", shrug: 0.5 } },
    B: { ...UPR, a: { h: [0.08, 0.54, 0.03], e: [1, 0, 0], p: [0, 0, 1], grip: "handle", shrug: 1 } },
    props: [["benchA", { L: 0.78 }], ["db", "L"], ["db", "R"]], view: "face",
    tech: { mark: { at: "menton", txt: "Haltères à hauteur du menton au départ", short: "Menton", span: 0.5 }, flare: "L", flareK: 0.35 }
  };
  X["dev-arnold"] = {
    fam: "seat",
    A: { ...UPR, a: { h: [-0.06, 0.1, 0.18], e: [0.15, -1, 0.6], p: [0, 0, -1], grip: "handle", shrug: 0.4 } },
    M: { ...UPR, a: { h: [0.24, 0.17, 0.05], e: [1, -0.7, 0.1], p: [0, 0, 1], grip: "handle", shrug: 0.5 } },
    B: { ...UPR, a: { h: [0.08, 0.54, 0.03], e: [1, 0, 0], p: [0, 0, 1], grip: "handle", shrug: 1 } },
    props: [["benchA", { L: 0.78 }], ["db", "L"], ["db", "R"]], view: "face"
  };
  // assis au bout du banc, buste penché, coude gauche calé contre l'intérieur de la cuisse
  X["curl-concentre"] = {
    fam: "seat",
    A: { sh: 0.44, lean: 34, ptilt: 12, fz: 0.42, st: 0.3, nod: -10, l: { toe: 22 }, aL: { c: [6, -0.14, -0.84, 0.52], e: [0.1, 0, -1], p: "sup", grip: "handle", shrug: 0.3 }, aR: { W: [0.27, 0.6, 0.4], e: [1, 0, -0.3], p: [0, -1, 0], d: [0, -0.4, 1], grip: "relax" } },
    B: { sh: 0.44, lean: 34, ptilt: 12, fz: 0.42, st: 0.3, nod: -10, l: { toe: 22 }, aL: { c: [138, -0.14, -0.84, 0.52], e: [0.1, 0, -1], p: "sup", grip: "handle", shrug: 0.3 }, aR: { W: [0.27, 0.6, 0.4], e: [1, 0, -0.3], p: [0, -1, 0], d: [0, -0.4, 1], grip: "relax" } },
    props: [["fbench", { z: -0.38 }], ["db", "L"]], view: "34", views: "gauche"
  };
  // un genou et une main sur le banc (côté droit), buste à l'horizontale
  const KNEEL = { sq: 0.06, lean: 84, ptilt: 66, nod: -8, lL: { st: 0.2, z: 0.12, ko: 1 }, lR: { A: [0.13, 0.52, -0.42], fq: [70, 0, 0], kp: [0, -1, 0.5] },
    aR: { W: [0.17, 0.5, 0.46], e: [-0.4, 0, -1], wf: true, p: [0, -1, 0], d: [0, 0, 1], grip: "flat" } };
  X.kickback = {
    fam: "stand",
    A: { ...KNEEL, aL: { hw: [0.0, -0.28, -0.27], e: [0.05, 0.7, -0.7], wf: true, p: [-1, 0, 0], grip: "handle", shrug: 0.3, prot: 0 } },
    B: { ...KNEEL, aL: { hw: [0.02, -0.07, -0.54], e: [0.05, 0.7, -0.7], wf: true, p: [-1, 0, 0], grip: "handle", shrug: 0.3, prot: 0 } },
    props: [["fbench", { x: -0.2, z: 0.05, L: 1.2 }], ["db", "L"]], view: "profil", views: "gauche"
  };
  X["rowing-haltere"] = {
    fam: "stand",
    A: { ...KNEEL, aL: { hw: [0.0, -0.545, 0.01], e: [0.1, 0.4, -1], wf: true, p: [-1, 0, 0], grip: "handle", shrug: 0.2 } },
    B: { ...KNEEL, aL: { hw: [0.03, -0.15, -0.17], e: [0.1, 0.4, -1], wf: true, p: [-1, 0, 0], grip: "handle", shrug: 0.2, prot: 0 } },
    props: [["fbench", { x: -0.2, z: 0.05, L: 1.2 }], ["db", "L"]], view: "profil", views: "gauche",
    tech: { torso: "h", push: "b", pull: true }
  };
  // assis au bout du banc, avant-bras posés sur les cuisses, paumes vers le haut : seul le poignet bouge
  X["curl-poignets"] = {
    fam: "seat",
    A: { sh: 0.44, lean: 30, ptilt: 10, fz: 0.42, st: 0.17, nod: -14, a: { W: [0.13, 0.56, 0.5], e: [0.2, -0.2, -1], wf: true, d: [0, -0.75, 0.66], p: [0, 0.66, 0.75], grip: "bar", shrug: 0.3 } },
    B: { sh: 0.44, lean: 30, ptilt: 10, fz: 0.42, st: 0.17, nod: -14, a: { W: [0.13, 0.56, 0.5], e: [0.2, -0.2, -1], wf: true, d: [0, 0.6, 0.8], p: [0, 0.8, -0.6], grip: "bar", shrug: 0.3 } },
    props: [["fbench", { z: -0.38 }], ["barhands", [0.15]]], view: "profil"
  };
  // hip thrust : haut du dos sur le banc en travers, pieds au sol, barre sur les hanches
  X["hip-thrust"] = {
    fam: "lie",
    A: { inc: 30, bh: 0.14, pz: 0.08, st: 0.2, fz: 0.5, nod: -20, a: { W: [0.28, 0.4, 0.2], e: [0.6, 0.5, -0.2], wf: true, p: [0, -1, 0], grip: "bar", shrug: 0.3 } },
    B: { inc: 3, bh: 0.38, pz: 0.05, st: 0.2, fz: 0.5, nod: -40, a: { W: [0.28, 0.63, 0.15], e: [0.6, 0.5, -0.2], wf: true, p: [0, -1, 0], grip: "bar", shrug: 0.3 } },
    props: [["fbench", { z: -0.47, rot: 90, L: 1.2, y: 0.42 }], ["barhands"]], view: "profil", views: "up",
    tech: { knee: true, torso: "h" }
  };
  // squat bulgare : dessus du pied arrière posé sur le banc en travers
  const bulg = (sq, bk, lean) => ({ st: 0.1, sq, bk, lean, ptilt: lean * 0.7, lL: { z: 0.3, st: 0.11 }, lR: { A: [0.1, 0.5, -0.62], fq: [158, 0, 0], kp: [0.05, -0.4, 1] } });
  X["squat-bulgare"] = {
    fam: "stand",
    A: { ...bulg(0.03, 0.1, 6), ...dbHang },
    B: { ...bulg(0.36, 0.14, 14), ...dbHang },
    props: [["fbench", { z: -0.66, rot: 90 }], ["db", "L"], ["db", "R"]], view: "profil",
    tech: { knee: "L", torso: "v" }
  };
  // montée sur banc : pied gauche sur le banc, on monte, le pied droit rejoint le banc
  X["step-up"] = {
    fam: "stand",
    A: { at: [0, -0.04, 0.0], lean: 10, ptilt: 8, lL: { G: [0.1, 0.44, 0.38] }, lR: { G: [0.1, 0, -0.04] }, ...dbHang },
    M: { at: [0, 0.32, 0.24], lean: 6, ptilt: 4, lL: { G: [0.1, 0.44, 0.38] }, lR: { G: [0.12, 0.3, 0.1] }, ...dbHang },
    B: { at: [0, 0.44, 0.38], lean: 0, lL: { G: [0.1, 0.44, 0.38] }, lR: { G: [0.1, 0.44, 0.38] }, ...dbHang },
    props: [["fbench", { z: 0.42, rot: 90 }], ["db", "L"], ["db", "R"]], view: "profil", tech: { knee: "L" }
  };
  // dips entre deux bancs : mains au bord du banc de derrière, talons sur celui de devant
  X["dips-banc"] = {
    fam: "stand",
    A: { at: [0, -0.33, 0.06], lean: 2, lL: { A: [0.1, 0.51, 0.98], fq: [-70, 0, 4] }, a: { W: [0.19, 0.5, -0.07], e: [0.1, 0, -1], p: [0, -1, 0], d: [0, -0.2, 1], grip: "handle", shrug: 0.2 } },
    B: { at: [0, -0.58, 0.08], lean: 8, lL: { A: [0.1, 0.51, 0.98], fq: [-70, 0, 4] }, a: { W: [0.19, 0.5, -0.07], e: [0.1, 0, -1], p: [0, -1, 0], d: [0, -0.2, 1], grip: "handle", shrug: -0.6 } },
    props: [["fbench", { z: -0.2, rot: 90 }], ["fbench", { z: 1.05, rot: 90 }]], view: "profil",
    tech: { flare: "L" }
  };

})();
