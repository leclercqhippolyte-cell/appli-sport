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
  PROPS.db2 = c => {
    const d = dumbbell(0.3, 0.09); c.dyn.add(d);
    return () => {
      const a = grip(c.F, "L"), b = grip(c.F, "R");
      d.position.copy(mid(a.c, b.c)).add(v3(0, -0.11, 0));
    };
  };
  // marche (bloc à mollets) de z à z + d, et barre d'appui
  PROPS.step = (c, o = {}) => {
    const h = o.h ?? 0.1, z = o.z ?? 0.06, w = o.w ?? 0.5, d = o.d ?? 0.3;
    c.stat.add(cushion(w, h, d, v3(o.x || 0, h / 2, z + d / 2), 0, MAT.black, 0.02));
    if (o.rail) { const x = o.rail[0], zr = o.rail[1]; c.stat.add(oval(v3(x, 0.02, zr), v3(x, 1.25, zr), 0.05, 0.05, MAT.black)); c.stat.add(box(0.22, 0.04, 0.22, MAT.black, v3(x, 0.02, zr))); }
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

})();
