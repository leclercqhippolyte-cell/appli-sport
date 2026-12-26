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
      d.position.copy(mid(a.c, b.c)).add(v3(0, mode === "goblet" ? -0.075 : -0.11, 0)); // goblet : mains sous le disque du haut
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
    if (o.rollers) { // décliné : un boudin sous le creux du genou, l'autre devant les chevilles ([hauteur, z] de chacun)
      const [g, d] = o.rollers;
      st.add(oval(v3(0, 0.04, g[1] + 0.02), v3(0, g[0], g[1]), 0.07, 0.09, MAT.frame), oval(v3(0, g[0] - 0.1, g[1]), v3(0, d[0], d[1]), 0.05, 0.05, MAT.frame));
      for (const [y, z] of [g, d]) {
        st.add(rod(v3(-0.23, y, z), v3(0.23, y, z), 0.014, MAT.steel));
        for (const s of [-1, 1]) {
          const ro = shadow(new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.2, 20), MAT.pad)); ro.rotation.z = Math.PI / 2; ro.position.set(s * 0.13, y, z); st.add(ro);
        }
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

  // ---------- poulies (vis-à-vis des salles Basic-Fit) ----------
  // poste réglable : tour de charge orange tournée vers le pratiquant (face : direction horizontale de la tour vers lui),
  // rail noir devant la tour, chariot et poulie à la hauteur y ; renvoie le point de sortie du câble
  function post(c, x, z, y, face, fm) {
    const f = face.clone().normalize(), rot = Math.atan2(-f.x, -f.z);
    const m = fm ? { o: c.fade(MAT.orange, ...fm), k: c.fade(MAT.black, ...fm), s: c.fade(MAT.stack, ...fm), g: c.fade(MAT.panel, ...fm), y: c.fade(MAT.knob, ...fm) } : {};
    const k = m.k || MAT.black, st = c.stat;
    st.add(tower(x, z, 2.15, rot, m));
    const r = v3(x, 0, z).add(f.clone().multiplyScalar(0.19)), side = v3(-f.z, 0, f.x);
    st.add(oval(v3(r.x, 0.05, r.z), v3(r.x, 2.1, r.z), 0.075, 0.075, k));
    st.add(oval(v3(x, 2.04, z), v3(r.x, 2.04, r.z), 0.07, 0.06, k, v3(0, 1, 0)));
    st.add(oval(v3(x, 0.035, z), v3(r.x, 0.035, r.z).add(f.clone().multiplyScalar(0.1)), 0.1, 0.06, k, v3(0, 1, 0)));
    const car = r.clone().add(f.clone().multiplyScalar(0.06)); car.y = y;
    const cb = box(0.11, 0.2, 0.11, k, car); cb.rotation.y = rot; st.add(cb);
    const pin = ball(0.022, m.y || MAT.knob); pin.position.copy(car).add(side.clone().multiplyScalar(0.07)).add(v3(0, 0.06, 0)); st.add(pin);
    const wh = shadow(new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.03, 20), k));
    wh.position.copy(car).add(f.clone().multiplyScalar(0.08)); wh.quaternion.setFromUnitVectors(UP, side); st.add(wh);
    return car.clone().add(f.clone().multiplyScalar(0.13));
  }
  // câble : ligne mise à jour à chaque image entre la poulie et le point d'attache
  function cableLine(c) {
    const g = new T.BufferGeometry().setFromPoints([v3(), v3()]), l = new T.Line(g, MAT.cable);
    c.dyn.add(l);
    return (a, b) => { const p = g.attributes.position; p.setXYZ(0, a.x, a.y, a.z); p.setXYZ(1, b.x, b.y, b.z); p.needsUpdate = true; g.computeBoundingSphere(); };
  }
  // accessoires au bout du câble ; chacun renvoie le point d'attache du câble
  function attach(c, kind, P, S) {
    const F = c.F, dyn = c.dyn;
    if (kind === "strap") { // sangle de cheville
      const cuff = shadow(new T.Mesh(new T.CylinderGeometry(0.055, 0.055, 0.07, 16, 1, true), MAT.black)); cuff.material = MAT.black; dyn.add(cuff);
      const ring = ball(0.015, MAT.steel); dyn.add(ring);
      return () => {
        const a = F.P("foot." + S).clone().add(F.P("shin." + S).clone().sub(F.P("foot." + S)).multiplyScalar(0.12)), d = F.P("shin." + S).clone().sub(F.P("foot." + S)).normalize();
        cuff.position.copy(a); cuff.quaternion.setFromUnitVectors(UP, d);
        const to = P.clone().sub(a).normalize(), r = a.clone().add(to.multiplyScalar(0.07)); ring.position.copy(r); return r;
      };
    }
    if (kind === "handle") { // poignée en D, tenue par une main
      const gb = Rod(0.016, MAT.rubber), s1 = Rod(0.008, MAT.black), s2 = Rod(0.008, MAT.black), ring = ball(0.014, MAT.steel);
      dyn.add(gb, s1, s2, ring);
      return () => {
        const g = grip(F, S), ac = g.ac.clone().normalize(), a = g.c.clone().add(ac.clone().multiplyScalar(0.065)), b = g.c.clone().sub(ac.clone().multiplyScalar(0.065));
        gb.set(a, b);
        const to = P.clone().sub(g.c).normalize(), r = g.c.clone().add(to.multiplyScalar(0.11));
        s1.set(a, r); s2.set(b, r); ring.position.copy(r); return r;
      };
    }
    if (kind === "ball") { const b = ball(0.02, MAT.black); dyn.add(b); return () => { const g = grip(F, S).c; b.position.copy(g); return g; }; }
    if (kind === "bar") { // barre droite courte, câble au milieu
      const bar = Rod(0.014, MAT.steel), gl = Rod(0.018, MAT.rubber), gr = Rod(0.018, MAT.rubber), sw = Rod(0.012, MAT.black);
      dyn.add(bar, gl, gr, sw);
      return () => {
        const a = grip(F, "L").c, b = grip(F, "R").c, m = mid(a, b), d = a.clone().sub(b).normalize();
        bar.set(m.clone().add(d.clone().multiplyScalar(0.27)), m.clone().sub(d.clone().multiplyScalar(0.27)));
        gl.set(a.clone().add(d.clone().multiplyScalar(0.07)), a.clone().sub(d.clone().multiplyScalar(0.05)));
        gr.set(b.clone().add(d.clone().multiplyScalar(0.05)), b.clone().sub(d.clone().multiplyScalar(0.07)));
        const to = P.clone().sub(m).normalize(), r = m.clone().add(to.multiplyScalar(0.06)); sw.set(m, r); return r;
      };
    }
    if (kind === "rope") { // corde à deux brins, embouts noirs sous les mains
      const r1 = Rod(0.013, MAT.black), r2 = Rod(0.013, MAT.black), k1 = ball(0.025, MAT.black), k2 = ball(0.025, MAT.black), j = ball(0.02, MAT.steel);
      dyn.add(r1, r2, k1, k2, j);
      return () => {
        const a = grip(F, "L"), b = grip(F, "R"), m = mid(a.c, b.c), to = P.clone().sub(m).normalize();
        const J = m.clone().add(to.multiplyScalar(0.2));
        const ea = a.c.clone().add(a.c.clone().sub(J).normalize().multiplyScalar(0.05)), eb = b.c.clone().add(b.c.clone().sub(J).normalize().multiplyScalar(0.05));
        r1.set(ea, J); r2.set(eb, J); k1.position.copy(ea); k2.position.copy(eb); j.position.copy(J); return J;
      };
    }
    if (kind === "vbar") { // triangle (prise serrée, paumes face à face)
      const g1 = Rod(0.017, MAT.rubber), g2 = Rod(0.017, MAT.rubber), v1 = Rod(0.012, MAT.steel), v2 = Rod(0.012, MAT.steel), j = ball(0.018, MAT.steel);
      dyn.add(g1, g2, v1, v2, j);
      return () => {
        const a = grip(F, "L"), b = grip(F, "R"), m = mid(a.c, b.c), to = P.clone().sub(m).normalize();
        const J = m.clone().add(to.clone().multiplyScalar(0.16));
        for (const [gg, G, V] of [[a, g1, v1], [b, g2, v2]]) { const ac = gg.ac.clone().normalize(); G.set(gg.c.clone().add(ac.clone().multiplyScalar(0.06)), gg.c.clone().sub(ac.clone().multiplyScalar(0.06))); V.set(gg.c.clone().add(ac.multiplyScalar(ac.dot(to) > 0 ? 0.06 : -0.06)), J); }
        j.position.copy(J); return J;
      };
    }
    return () => grip(F, S || "L").c;
  }
  // une poulie : o.at = [x, z] du poste, o.y hauteur de la poulie, o.face (vers le pratiquant), o.att accessoire,
  // o.S main ou cheville, o.fade ["face"] ou ["cote", axe]
  PROPS.pulley = (c, o) => {
    const face = o.face ? v3(...o.face) : v3(-o.at[0], 0, -o.at[1]);
    const P = post(c, o.at[0], o.at[1], o.y, face, o.fade);
    const at = attach(c, o.att || "handle", P, o.S || "L"), line = cableLine(c);
    return () => line(P, at());
  };
  // vis-à-vis : deux postes de part et d'autre (x = ±o.x), une poignée par main ; o.cross : câbles croisés
  PROPS.crossover = (c, o = {}) => {
    const x = o.x ?? 1.3, z = o.z ?? 0, ups = [];
    for (const s of [1, -1]) {
      const P = post(c, s * x, z, o.y, v3(-s, 0, 0), ["cote", v3(s, 0, 0), [0.55, 0.85]]);
      const S = (s > 0) !== !!o.cross ? "L" : "R";
      const at = attach(c, o.att || "handle", P, S), line = cableLine(c);
      ups.push(() => line(P, at()));
    }
    if (o.bar) { c.stat.add(oval(v3(-x, 2.1, z), v3(x, 2.1, z), 0.08, 0.08, MAT.black, v3(0, 1, 0))); }
    return () => ups.forEach(u => u());
  };

  // tapis de sol
  PROPS.mat = (c, o = {}) => { c.stat.add(cushion(o.W ?? 0.6, 0.012, o.L ?? 1.8, v3(o.x || 0, 0.006, o.z || 0), 0, MAT.rubber, 0.005)); };

  // tirage horizontal : longue poutre au sol, siège bas, cale-pieds incliné, tour devant avec poulie basse
  PROPS.rowcable = (c, o = {}) => {
    const p = c.p0, sh = p.sh ?? 0.43, sz = p.sz || 0, st = c.stat, zT = sz + 1.3, zP = sz + 0.98;
    st.add(tower(0, zT, 2.1, 0, { o: c.fade(MAT.orange, "face"), k: c.fade(MAT.black, "face"), s: c.fade(MAT.stack, "face"), g: c.fade(MAT.panel, "face"), y: c.fade(MAT.knob, "face") }));
    st.add(oval(v3(0, 0.05, sz - 0.45), v3(0, 0.05, zT - 0.1), 0.13, 0.08, MAT.black, v3(1, 0, 0)));
    st.add(oval(v3(-0.3, 0.035, sz - 0.4), v3(0.3, 0.035, sz - 0.4), 0.1, 0.06, MAT.black, v3(0, 0, 1)));
    st.add(cushion(0.34, 0.09, 0.5, v3(0, sh - 0.045, sz - 0.04)));
    st.add(oval(v3(0, 0.08, sz - 0.04), v3(0, sh - 0.09, sz - 0.04), 0.08, 0.12, MAT.black));
    // cale-pieds : deux plaques inclinées de part et d'autre du câble
    for (const s2 of [-1, 1]) {
      const pl = box(0.16, 0.36, 0.025, MAT.black, v3(s2 * 0.15, 0.3, sz + 0.86)); pl.rotation.x = -0.45; st.add(pl);
      st.add(oval(v3(s2 * 0.15, 0.06, sz + 0.92), v3(s2 * 0.15, 0.3, sz + 0.9), 0.05, 0.05, MAT.black));
    }
    const P = v3(0, o.y ?? 0.42, zP);
    st.add(oval(v3(0, 0.06, zP), v3(0, P.y - 0.03, zP), 0.07, 0.07, MAT.black));
    st.add(disc(0.05, 0.03, MAT.black, P.clone().add(v3(0, -0.03, 0.03))));
    const at = attach(c, o.att || "vbar", P), line = cableLine(c);
    return () => line(P, at());
  };

  // ---------- poids du corps ----------
  // station tractions, dips et relevés de genoux (chaise romaine) : montants noirs derrière le dossier, appuis
  // d'avant-bras à poignées, repose-pieds, barre de traction en haut, à l'avant ; zb : z des montants
  PROPS.vkr = (c, o = {}) => {
    const zb = o.zb ?? -0.42, st = c.stat, k = o.fade ? c.fade(MAT.black, ...o.fade) : MAT.black, pad = o.fade ? c.fade(MAT.pad, ...o.fade) : MAT.pad;
    const yA = 1.28, zA0 = zb + 0.12, zA1 = zb + 0.58, yBar = 2.28, zBar = zb + 0.85; // barre en avant des appuis
    for (const s of [-1, 1]) {
      st.add(oval(v3(s * 0.3, 0.04, zb), v3(s * 0.3, yBar + 0.05, zb), 0.08, 0.08, k));
      st.add(oval(v3(s * 0.3, 0.035, zb - 0.35), v3(s * 0.3, 0.035, zb + 0.75), 0.1, 0.06, k, v3(1, 0, 0)));
      st.add(oval(v3(s * 0.3, yA - 0.06, zb), v3(s * 0.27, yA - 0.06, zA1), 0.06, 0.06, k, v3(1, 0, 0)));
      st.add(cushion(0.13, 0.07, zA1 - zA0 - 0.06, v3(s * 0.27, yA - 0.01, (zA0 + zA1) / 2 - 0.03), 0, pad, 0.03));
      st.add(oval(v3(s * 0.27, yA - 0.07, zA1), v3(s * 0.27, yA + 0.08, zA1 + 0.02), 0.05, 0.05, MAT.rubber));
      st.add(oval(v3(s * 0.3, yBar, zb), v3(s * 0.3, yBar, zBar), 0.07, 0.07, k, v3(1, 0, 0)));
      st.add(oval(v3(s * 0.3, 0.36, zb), v3(s * 0.25, 0.36, zb + 0.32), 0.05, 0.05, k, v3(1, 0, 0)));
      st.add(box(0.12, 0.02, 0.16, MAT.rubber, v3(s * 0.22, 0.375, zb + 0.28)));
      // poignées de traction inclinées aux extrémités de la barre
      st.add(rod(v3(s * 0.62, yBar, zBar), v3(s * 0.78, yBar - 0.05, zBar + 0.16), 0.016, MAT.rubber));
    }
    st.add(rod(v3(-0.62, yBar, zBar), v3(0.62, yBar, zBar), 0.016, MAT.steel));
    st.add(oval(v3(-0.3, 1.9, zb), v3(0.3, 1.9, zb), 0.07, 0.07, k, v3(0, 1, 0)));
    st.add(cushion(0.3, 0.62, 0.08, v3(0, 1.24, zb + 0.08), 0, pad, 0.03));
    st.add(oval(v3(-0.3, 0.9, zb), v3(0.3, 0.9, zb), 0.06, 0.06, k, v3(0, 1, 0)));
  };
  // barres parallèles (dips) : deux barres horizontales sur poteaux
  PROPS.dipbars = (c, o = {}) => {
    const y = o.y ?? 1.22, x = o.x ?? 0.27, z0 = o.z0 ?? -0.4, z1 = o.z1 ?? 0.36, st = c.stat, k = MAT.black;
    for (const s of [-1, 1]) {
      st.add(rod(v3(s * x, y, z0 + 0.05), v3(s * x, y, z1 - 0.05), 0.022, MAT.rubber));
      st.add(oval(v3(s * x, y, z0), v3(s * x, y, z1), 0.045, 0.045, k, v3(1, 0, 0)));
      for (const z of [z0, z1]) {
        st.add(oval(v3(s * x, 0.04, z), v3(s * x, y + 0.02, z), 0.06, 0.06, k));
        st.add(oval(v3(s * (x - 0.14), 0.03, z), v3(s * (x + 0.14), 0.03, z), 0.07, 0.05, k, v3(0, 1, 0)));
      }
      st.add(oval(v3(s * x, 0.32, z0), v3(s * x, 0.32, z1), 0.05, 0.05, k, v3(1, 0, 0)));
    }
  };
  // roue abdominale tenue à deux mains
  PROPS.wheel = c => {
    const g = new T.Group(), w = shadow(new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 0.07, 28), MAT.black));
    w.rotation.z = Math.PI / 2; g.add(w);
    g.add(disc(0.05, 0.075, MAT.orange, v3()));
    g.add(rod(v3(-0.2, 0, 0), v3(0.2, 0, 0), 0.014, MAT.steel));
    for (const s of [-1, 1]) g.add(rod(v3(s * 0.06, 0, 0), v3(s * 0.19, 0, 0), 0.02, MAT.rubber));
    c.dyn.add(g);
    return () => { const a = grip(c.F, "L").c, b = grip(c.F, "R").c; g.position.copy(mid(a, b)); g.position.y = Math.max(0.09, g.position.y); };
  };
  // disque tenu à deux mains (rotations russes)
  PROPS.plate2 = c => {
    const d = shadow(new T.Mesh(new T.CylinderGeometry(0.13, 0.13, 0.03, 28), MAT.plate)); c.dyn.add(d);
    return () => {
      const a = grip(c.F, "L"), b = grip(c.F, "R"), m = mid(a.c, b.c), ab = a.c.clone().sub(b.c), r = Math.min(0.16, Math.max(0.1, ab.length() / 2));
      const ax = ab.normalize(), n = m.clone().sub(c.F.P("spine03"));
      n.sub(ax.clone().multiplyScalar(n.dot(ax))).normalize(); // face tournée vers le buste, tranche dans les mains
      d.position.copy(m);
      d.scale.set(r / 0.13, 1, r / 0.13);
      d.quaternion.setFromUnitVectors(UP, n);
    };
  };

  // ---------- catalogue ----------
  const BAR = { grip: "bar", shrug: 0.6 };
  // bras pendants, prise en pronation devant les cuisses (barre)
  const hang = (x = 0.02, z = 0.11, y = -0.525) => ({ h: [x, y, z], e: [0.15, 0, -1], p: [0, 0, -1], ...BAR });

  // curls
  X["curl-barre"] = {
    fam: "stand",
    A: { a: { c: [10, 0, -1, 0.09], e: [0.05, -0.1, -1], p: "sup", grip: "bar" } },
    B: { a: { c: [132, 0, -1, 0.2], e: [0.05, -0.1, -1], p: "sup", grip: "bar", shrug: 0 } },
    props: [["ez"]], view: "34", tech: { flare: "L" }
  };
  X["curl-marteau"] = {
    fam: "stand",
    A: { a: { c: [10, 0.21, -1, 0.04], e: [0.05, -0.1, -1], p: [-1, 0, 0], grip: "handle" } },
    B: { a: { c: [130, 0.1, -1, 0.18], e: [0.05, -0.1, -1], p: [-1, 0, 0], grip: "handle", shrug: 0 } },
    props: [["db", "L"], ["db", "R"]], view: "34", tech: { flare: "L" }
  };
  X["curl-inverse"] = {
    fam: "stand",
    A: { a: { c: [10, 0, -1, 0.185], e: [0.05, -0.1, -1], p: "pro", grip: "bar" } },
    B: { a: { c: [125, 0, -1, 0.2], e: [0.05, -0.1, -1], p: "pro", grip: "bar", shrug: 0 } },
    props: [["ez"]], view: "34", tech: { flare: "L" }
  };
  // épaules debout
  X["elev-front"] = {
    fam: "stand",
    A: { a: { r: [23, 82, 0.54], e: [0.6, -0.6, 0], p: [0, 0, -1], grip: "handle", fl: 14 } },
    B: { a: { r: [88, 82, 0.54], e: [0.6, -0.6, 0], p: [0, -1, 0], grip: "handle", fl: 12 } },
    props: [["db", "L"], ["db", "R"]], view: "profil",
    tech: { mark: { at: "epaules", txt: "Montez les mains jusqu'à la hauteur des épaules", short: "Hauteur des épaules", tick: true } }
  };
  X["shrug-barre"] = {
    fam: "stand",
    A: { a: hang(0.03, 0.16) },
    B: { a: { ...hang(0.03, 0.16, -0.44), lift: 34 } },
    props: [["barhands"]], view: "face"
  };
  X["shrug-halteres"] = {
    fam: "stand",
    A: { a: { h: [0.09, -0.52, 0.02], e: [0.3, 0, -1], p: [-1, 0, 0.1], grip: "handle", shrug: 0.6 } },
    B: { a: { h: [0.09, -0.45, 0.02], e: [0.3, 0, -1], p: [-1, 0, 0.1], grip: "handle", lift: 26 } },
    props: [["db", "L"], ["db", "R"]], view: "face"
  };
  X["tirage-menton"] = {
    fam: "stand",
    A: { a: { G: [0.19, 0.86, 0.175], e: [1, 0, -0.3], wf: true, p: [0, 0, -1], d: [0, -1, 0], grip: "bar" } },
    B: { a: { G: [0.19, 1.34, 0.18], e: [1, 0.7, -0.1], wf: true, p: [0, -0.2, -1], d: [-0.6, -0.7, 0], grip: "bar" } },
    props: [["barhands", [0.16]]], view: "34",
    tech: { mark: { at: "epaules", txt: "Coudes plus hauts que les mains, sans dépasser la hauteur des épaules", short: "Hauteur des épaules", span: 0.6 }, flare: "L" }
  };
  X["dev-militaire-barre"] = {
    fam: "stand",
    A: { st: 0.13, nod: -6, a: { h: [0.07, 0.035, 0.18], e: [0.35, -1, 0.5], p: [0, 0.2, 1], d: [0, 1, -0.25], grip: "bar", shrug: 0.5 } },
    B: { st: 0.13, a: { h: [0.071, 0.555, 0.022], e: [0.91, -0, 0.41], p: [-0.02, 0.08, 1.02], d: [-0, 0.98, 0.22], grip: "bar" } },
    M: { st: 0.13, nod: -8, a: { h: [0.07, 0.308, 0.201], e: [0.36, -0.82, 0.44], p: [0.02, 0.34, 0.96], d: [-0, 0.98, -0.24], grip: "bar", shrug: 0.8 } },
    props: [["barhands", [0.225, 0.2]]], view: "34",
    tech: { mark: { at: "menton", txt: "La barre part sous le menton, au-dessus du milieu du pied", short: "Menton", tick: true }, push: "h" }
  };
  // ---------- buste penché, soulevés de terre (bras pendants : main sous l'épaule, axes de la scène) ----------
  const HW = (x, z, y = -0.545) => ({ hw: [x, y, z], e: [0.2, 0.3, -1], wf: true, p: [0, 0, -1], grip: "bar", shrug: 0.4 });
  X["oiseau-halteres"] = {
    fam: "stand",
    A: { st: 0.13, sq: 0.07, bk: 0.2, lean: 72, ptilt: 62, nod: -20, a: { rw: [6, 60, 0.53], e: [0.6, 0.4, -0.2], wf: true, p: [-1, 0, 0.2], grip: "handle", shrug: 0.3, fl: 22 } },
    B: { st: 0.13, sq: 0.07, bk: 0.2, lean: 72, ptilt: 62, nod: -20, a: { rw: [84, 12, 0.53], e: [0.2, 1, -0.4], wf: true, p: [0, -1, 0.2], grip: "handle", shrug: 0.3, prot: 0, fl: 20 } },
    props: [["db", "L"], ["db", "R"]], view: "34",
    tech: { torso: "v" }
  };
  X["rowing-barre"] = {
    fam: "stand",
    A: { st: 0.13, sq: 0.1, bk: 0.2, lean: 48, ptilt: 40, nod: -22, a: { ...HW(0.04, 0.025) } },
    B: { st: 0.13, sq: 0.1, bk: 0.2, lean: 48, ptilt: 40, nod: -22, a: { hw: [0.045, -0.2225, -0.13], e: [0.25, 0.5, -1], wf: true, p: [0, -0.5, -1], grip: "bar", shrug: 0.4, prot: 0 } },
    props: [["barhands"]], view: "profil",
    tech: { torso: "v", flare: "L", push: "b", pull: true }
  };
  X["rowing-yates"] = {
    fam: "stand",
    A: { st: 0.13, sq: 0.08, bk: 0.12, lean: 28, ptilt: 22, nod: -10, a: { ...HW(0.04, 0.0275), p: [0, 0, 1] } },
    B: { st: 0.13, sq: 0.08, bk: 0.12, lean: 28, ptilt: 22, nod: -10, a: { hw: [0.04, -0.37, -0.1], e: [0.15, 0.3, -1], wf: true, p: [0, 0.3, 1], grip: "bar", shrug: 0.4, prot: 0 } },
    props: [["ez"]], view: "profil",
    tech: { torso: "v", flare: "L", push: "b", pull: true }
  };
  X.sdt = {
    fam: "stand",
    A: { st: 0.12, toe: 10, sq: 0.36, bk: 0.29, lean: 58, ptilt: 50, nod: -30, a: { G: [0.29, 0.225, 0.13], wf: true, p: [0, 0, -1], d: [0, -1, 0], grip: "bar", e: [0.2, 0.3, -1], shrug: 0.4 }, l: { ko: 0.8 } },
    B: { st: 0.12, toe: 10, sq: 0, bk: 0, lean: -3, ptilt: -2, nod: 0, a: { G: [0.29, 0.9, 0.16], wf: true, p: [0.04, -0.26, -0.96], d: [-0.01, -0.96, 0.26], grip: "bar", e: [0.18, 0.28, -0.94], shrug: 0.2 } }, M: { st: 0.12, toe: 10, sq: 0.2, bk: 0.2, lean: 38, ptilt: 32, nod: -22, a: { G: [0.29, 0.54, 0.22], wf: true, p: [0, 0, -1], d: [0, -1, 0], grip: "bar", e: [0.2, 0.3, -1], shrug: 0.3 }, l: { ko: 0.8 } },
    props: [["barhands"]], view: "profil", crop: true,
    tech: { knee: true, torso: "v" }
  };
  X["sdt-roumain"] = {
    fam: "stand",
    A: { st: 0.12, sq: 0.02, bk: 0.02, lean: -2, ptilt: -2, a: { G: [0.22, 0.9, 0.16], wf: true, p: [0.06, -0.41, -0.91], d: [-0.01, -0.91, 0.41], grip: "bar", e: [0.2, 0.28, -0.94], shrug: 0.3 } },
    B: { st: 0.12, sq: 0.07, bk: 0.2, lean: 68, ptilt: 64, nod: -26, a: { G: [0.22, 0.49, 0.15], wf: true, p: [0, 0, -1], d: [0, -1, 0], grip: "bar", e: [0.2, 0.3, -1], shrug: 0.3 } },
    props: [["barhands"]], view: "profil", crop: true,
    tech: { knee: true, torso: "v" }
  };
  X["sdt-roumain-halteres"] = {
    fam: "stand",
    A: { st: 0.12, sq: 0.02, bk: 0.02, lean: -2, ptilt: -2, a: { G: [0.2, 0.89, 0.23], wf: true, p: [0.05, -0.32, -0.95], d: [-0.01, -0.95, 0.32], grip: "handle", e: [0.2, 0.28, -0.94], shrug: 0.3 } },
    B: { st: 0.12, sq: 0.07, bk: 0.2, lean: 68, ptilt: 64, nod: -26, a: { G: [0.2, 0.51, 0.2], wf: true, p: [0.02, -0.11, -0.99], d: [-0, -0.99, 0.11], grip: "handle", e: [0.23, 0.28, -0.93], shrug: 0.3 } },
    props: [["db", "L"], ["db", "R"]], view: "profil",
    tech: { knee: true, torso: "v" }
  };
  X["sdt-jambes-tendues"] = {
    fam: "stand",
    A: { st: 0.11, sq: 0.0, bk: 0.0, lean: -2, ptilt: -2, a: { G: [0.24, 0.93, 0.15], wf: true, p: [0.06, -0.41, -0.91], d: [-0.01, -0.91, 0.41], grip: "bar", e: [0.21, 0.29, -0.94], shrug: 0.3 } },
    B: { st: 0.11, sq: 0.02, bk: 0.17, lean: 84, ptilt: 70, nod: -18, a: { G: [0.24, 0.45, 0.17], wf: true, p: [0, 0, -1], d: [0, -1, 0], grip: "bar", e: [0.2, 0.3, -1], shrug: 0.3 } },
    props: [["barhands"]], view: "profil", crop: true,
    tech: { knee: true, torso: "v" }
  };
  X["good-morning"] = {
    fam: "stand",
    A: { st: 0.15, toe: 10, a: { h: [0.16, 0.02, -0.12], e: [0.5, -1, -0.5], p: [0, -0.2, 1], grip: "bar", shrug: 0, prot: 0 } },
    B: { st: 0.15, toe: 10, sq: 0.06, bk: 0.2, lean: 72, ptilt: 64, nod: -25, a: { h: [0.16, 0.02, -0.12], e: [0.5, -1, -0.5], p: [0, -0.2, 1], grip: "bar", shrug: 0, prot: 0 } },
    props: [["barback"]], view: "profil", tech: { knee: true, torso: "v" }
  };
  X["sdt-sumo"] = {
    fam: "stand",
    A: { st: 0.3, toe: 35, sq: 0.44, bk: 0.12, lean: 48, ptilt: 38, nod: -20, a: { G: [0.16, 0.225, 0.17], wf: true, p: [0, 0, -1], d: [0, -1, 0], grip: "bar", e: [0.2, 0.3, -1], shrug: 0.3 }, l: { ko: 3.4 } },
    B: { st: 0.3, toe: 35, sq: 0.02, bk: 0, lean: -2, ptilt: -2, a: { G: [0.16, 0.855, 0.14], wf: true, p: [0, 0, -1], d: [0, -1, 0], grip: "bar", e: [0.2, 0.3, -1], shrug: 0.3 } },
    props: [["barhands"]], view: "34", crop: true,
    tech: { knee: true, torso: "v" }
  };

  // ---------- squats et fentes ----------
  X["front-squat"] = {
    fam: "stand",
    A: { st: 0.18, toe: 16, lean: 4, nod: -4, aL: { h: [-0.27, 0.1, 0.135], e: [0.1, -0.25, 1], p: [0, -1, 0.25], grip: "relax", shrug: 0.4, prot: 1 }, aR: { h: [-0.27, 0.13, 0.125], e: [0.1, 0.25, 1], p: [0, -1, 0.25], grip: "relax", shrug: 0.4, prot: 1 } },
    B: { st: 0.18, toe: 16, sq: 0.49, bk: 0.14, lean: 22, ptilt: 22, nod: -20, aL: { h: [-0.27, 0.1, 0.135], e: [0.1, -0.25, 1], p: [0, -1, 0.25], grip: "relax", shrug: 0.4, prot: 1 }, aR: { h: [-0.27, 0.13, 0.125], e: [0.1, 0.25, 1], p: [0, -1, 0.25], grip: "relax", shrug: 0.4, prot: 1 }, l: { ko: 1.2 } },
    props: [["barhands", [0.225, 0.2]]], view: "34", tech: { knee: true, torso: "v" }
  };
  X["squat-goblet"] = {
    fam: "stand",
    A: { st: 0.2, toe: 20, lean: 3, a: { h: [-0.12, -0.07, 0.2], e: [0.25, -1, -0.1], p: [-1, 0.35, 0], grip: "handle", shrug: 0.3 } },
    B: { st: 0.2, toe: 20, sq: 0.48, bk: 0.1, lean: 20, ptilt: 22, nod: -12, a: { h: [-0.12, -0.07, 0.2], e: [0.25, -1, -0.1], p: [-1, 0.35, 0], grip: "handle", shrug: 0.3 }, l: { ko: 1.5 } },
    props: [["db2", "goblet"]], view: "34", tech: { knee: true, torso: "v" }
  };
  X["kb-swing"] = {
    fam: "stand",
    A: { st: 0.2, toe: 14, sq: 0.13, bk: 0.22, lean: 62, ptilt: 56, nod: -28, a: { G: [0.05, 0.6, -0.16], d: [0, -0.7, -0.7], e: [0.6, -0.5, -0.3], wf: true, p: [0, 0.7, -0.7], grip: "bar", shrug: 0.4, fl: 6 }, l: { ko: 1.2 } },
    B: { st: 0.2, toe: 14, sq: 0, bk: 0, lean: -4, ptilt: -6, a: { G: [0.05, 1.4, 0.64], d: [0, -0.05, 1], e: [0.6, -0.5, -0.3], wf: true, p: [0, -1, 0], grip: "bar", shrug: 0.4, fl: 6 } },
    M: { st: 0.2, toe: 14, sq: 0.05, bk: 0.07, lean: 22, ptilt: 20, nod: -12, a: { G: [0.05, 0.84, 0.42], d: [0, -0.9, 0.45], e: [0.6, -0.5, -0.3], wf: true, p: [0, -0.45, -0.9], grip: "bar", shrug: 0.4, fl: 6 }, l: { ko: 1.1 } },
    props: [["kb"]], view: "profil", tech: { torso: "v" }
  };
  // fentes : jambe gauche devant, droite derrière sur la pointe du pied
  const lunge = (sq, bk, lean, zF, zB, fp, toe2) => ({ st: 0.1, sq, bk, lean, ptilt: lean * 0.6, lL: { z: zF, st: 0.1 }, lR: { B: [0.1, 0.02, zB], fq: [fp, 0, 0], toe2, kp: [0.05, -0.2, 1] } });
  const dbHang = { a: { h: [0.13, -0.52, 0.03], e: [0.3, 0, -1], p: [-1, 0, 0.1], grip: "handle", shrug: 0.5 } };
  X.fentes = {
    fam: "stand",
    A: { ...lunge(0.1, -0.02, 2, 0.38, -0.34, 44, 44), ...dbHang },
    B: { ...lunge(0.42, -0.03, 6, 0.38, -0.34, 60, 60), ...dbHang },
    props: [["db", "L"], ["db", "R"]], view: "profil", tech: { knee: "L", torso: "v" }
  };
  X["fentes-marchees"] = {
    fam: "stand",
    A: { ...lunge(0.13, -0.04, 4, 0.45, -0.37, 48, 48), ...dbHang },
    B: { ...lunge(0.43, -0.06, 10, 0.45, -0.37, 62, 62), ...dbHang },
    props: [["db", "L"], ["db", "R"]], view: "profil", tech: { knee: "L", torso: "v" }
  };
  // mollets : debout sur la jambe gauche, l'avant du pied sur une marche, haltère à gauche, main droite sur un appui
  X["mollets-unilateral"] = {
    fam: "stand",
    A: { at: [0, 0.058, 0], lL: { B: [0.1, 0.14, 0.13], fq: [-20, 0, 6] }, lR: { A: [0.12, 0.42, -0.2], fq: [30, 0, 0], kp: [0, 0, 1] }, aL: { h: [0.1, -0.52, 0.03], e: [0.3, 0, -1], p: [-1, 0, 0.1], grip: "handle" }, aR: { G: [0.405, 1.12, 0.4], wf: true, e: [0.5, -0.8, -0.6], p: [-0.83, 0, 0.55], d: [0.52, -0.42, 0.79], grip: "bar" } },
    B: { at: [0, 0.112, 0], lL: { B: [0.1, 0.14, 0.13], fq: [30, 0, 6] }, lR: { A: [0.12, 0.47, -0.2], fq: [30, 0, 0], kp: [0, 0, 1] }, aL: { h: [0.1, -0.52, 0.03], e: [0.3, 0, -1], p: [-1, 0, 0.1], grip: "handle" }, aR: { G: [0.405, 1.12, 0.4], wf: true, e: [0.5, -0.8, -0.6], p: [-0.83, 0, 0.55], d: [0.52, -0.42, 0.79], grip: "bar" } },
    props: [["db", "L"], ["step", { h: 0.1, z: 0.06, d: 0.34, w: 0.6, x: 0.06, rail: [-0.41, 0.4] }]], view: "profil"
  };
  // extension nuque : un haltère à deux mains, coudes pointés vers le haut
  X["ext-nuque"] = {
    fam: "stand",
    A: { a: { h: [-0.1, 0.06, -0.18], e: [0.3, 1, 0.5], p: [-1, 0, 0.7], grip: "handle", shrug: 0.7, fl: 134 } },
    M: { a: { h: [-0.075, 0.35, -0.185], e: [0.35, 0.8, 0.7], p: [-1, 0, 0.7], grip: "handle", shrug: 0.7, fl: 72 } },
    B: { a: { h: [-0.11, 0.5, -0.13], e: [0.5, 0.4, 1], p: [-1, 0, 0.7], grip: "handle", shrug: 0.8, fl: 16 } },
    props: [["db2"]], view: "profil"
  };

  // ---------- sur banc ----------
  // allongé sur banc plat : coudes, prise
  const LIE = { bh: 0.43, pz: 0.2, st: 0.27, fz: 0.66, nod: -6 };
  X["dc-halteres"] = {
    fam: "lie",
    A: { ...LIE, a: { h: [0.23, -0.11, 0.13], e: [0.8, -0.6, -0.5], p: [0, -1, 0.3], grip: "handle", shrug: 0, prot: 0 } },
    B: { ...LIE, a: { h: [0.03, 0.0, 0.56], e: [1, -0.4, -0.2], p: [0, -1, 0.3], grip: "handle", shrug: 0, prot: 0.7 } },
    props: [["benchA", { flat: true }], ["db", "L"], ["db", "R"]], view: "34",
    tech: { mark: { at: "pec-mil", txt: "Haltères sur les côtés de la poitrine, au niveau du milieu des pectoraux", short: "Milieu des pectoraux", tick: true }, flare: "L", flareK: 0.35, push: "b" }
  };
  X["dc-serre"] = {
    fam: "lie",
    A: { ...LIE, a: { h: [0.06, -0.12, 0.14], e: [0.35, -0.8, -0.5], p: [0, -1, 0.25], grip: "bar", shrug: 0, prot: 0 } },
    B: { ...LIE, a: { h: [0.05, -0.04, 0.55], e: [0.6, -0.6, -0.2], p: [0, -1, 0.25], grip: "bar", shrug: 0, prot: 0.6 } },
    M: { ...LIE, a: { h: [0.073, -0.08, 0.345], e: [0.475, -0.7, -0.35], p: [0, -1, 0.25], grip: "bar", shrug: 0, prot: 0.3 } },
    props: [["bench"], ["barhands"], ["rack"]], view: "34",
    tech: { mark: { at: "pec-bas", txt: "La barre descend sur le bas des pectoraux, coudes près du buste", short: "Bas des pectoraux", tick: true }, flare: "L", flareK: 0.35, push: "b" }
  };
  // incliné : assis, buste allongé à 40° de l'horizontale
  const INC = { sh: 0.46, sz: 0.02, lean: -50, ptilt: -24, fz: 0.46, st: 0.22, nod: 18 };
  X["di-barre"] = {
    fam: "seat",
    A: { ...INC, a: { h: [0.215, -0.08, 0.15], e: [0.8, -0.6, -0.45], p: [0, -1, 0.3], grip: "bar", shrug: 0, prot: 0 } },
    B: { ...INC, a: { h: [0.2, 0.02, 0.525], e: [1, -0.35, -0.2], p: [0, -1, 0.3], grip: "bar", shrug: 0, prot: 0.6 } },
    M: { ...INC, a: { h: [0.229, -0.03, 0.3375], e: [0.9, -0.475, -0.325], p: [0, -1, 0.3], grip: "bar", shrug: 0, prot: 0.3 } },
    props: [["benchA", { rack: true }], ["barhands"]], view: "34", views: "up",
    tech: { mark: { at: "pec-haut", txt: "La barre descend sur le haut des pectoraux", short: "Haut des pectoraux", tick: true }, flare: "L", flareK: 0.35, push: "h" }
  };
  X["di-halteres"] = {
    fam: "seat",
    A: { ...INC, a: { h: [0.23, -0.07, 0.13], e: [0.8, -0.6, -0.5], p: [0, -1, 0.3], grip: "handle", shrug: 0, prot: 0 } },
    B: { ...INC, a: { h: [0.03, 0.02, 0.56], e: [1, -0.4, -0.2], p: [0, -1, 0.3], grip: "handle", shrug: 0, prot: 0.7 } },
    props: [["benchA"], ["db", "L"], ["db", "R"]], view: "34",
    tech: { mark: { at: "pec-haut", txt: "Haltères sur les côtés du haut des pectoraux", short: "Haut des pectoraux", tick: true }, flare: "L", flareK: 0.35, push: "h" }
  };
  // décliné : tête plus basse que le bassin, chevilles calées sous les boudins
  const DEC = { inc: -17, bh: 0.5, pz: 0.25, nod: -8, lL: { A: [0.13, 0.4, 0.72], fq: [10, 0, 6], kp: [0.15, 1, 0.3] }, lR: { A: [0.13, 0.4, 0.72], fq: [10, 0, 6], kp: [0.15, 1, 0.3] } };
  X["dd-barre"] = {
    fam: "lie",
    A: { ...DEC, a: { h: [0.215, -0.15, 0.14], e: [0.8, -0.55, -0.45], p: [0, -1, 0.25], grip: "bar", shrug: 0, prot: 0 } },
    B: { ...DEC, a: { h: [0.2, -0.06, 0.52], e: [1, -0.35, -0.2], p: [0, -1, 0.25], grip: "bar", shrug: 0, prot: 0.6 } },
    M: { ...DEC, a: { h: [0.227, -0.105, 0.33], e: [0.9, -0.45, -0.325], p: [0, -1, 0.25], grip: "bar", shrug: 0, prot: 0.3 } },
    props: [["benchA", { flat: true, front: 0.22, L: 1.12, rollers: [[0.47, 0.53], [0.47, 0.81]], rack: true }], ["barhands"]], view: "34",
    tech: { mark: { at: "pec-bas", txt: "La barre descend sur le bas des pectoraux", short: "Bas des pectoraux", tick: true }, flare: "L", flareK: 0.35, push: "b" }
  };
  // écartés : bras légèrement fléchis, trajet en arc (r dans le repère du buste : avant = vers le plafond)
  X["ecarte-halteres"] = {
    fam: "lie",
    A: { ...LIE, a: { r: [92, -8, 0.5], e: [0, -0.5, -1], p: [-0.3, 0, 1], grip: "handle", shrug: 0, prot: 0, fl: 28 } },
    B: { ...LIE, a: { r: [90, 88, 0.53, -0.11], e: [0.3, -0.6, -0.6], p: [-1, 0, 0.2], grip: "handle", shrug: 0, prot: 0.6, fl: 22 } },
    props: [["benchA", { flat: true }], ["db", "L"], ["db", "R"]], view: "34",
    tech: { mark: { at: "epaules", txt: "Descendez les coudes jusqu'à la hauteur des épaules, pas plus bas", short: "Hauteur des épaules", tick: true } }
  };
  X["ecarte-incline"] = {
    fam: "seat",
    A: { ...INC, a: { r: [92, -8, 0.5], e: [0, -0.5, -1], p: [-0.3, 0, 1], grip: "handle", shrug: 0, prot: 0, fl: 28 } },
    B: { ...INC, a: { r: [90, 88, 0.53, -0.11], e: [0.3, -0.6, -0.6], p: [-1, 0, 0.2], grip: "handle", shrug: 0, prot: 0.6, fl: 22 } },
    props: [["benchA"], ["db", "L"], ["db", "R"]], view: "34",
    tech: { mark: { at: "epaules", txt: "Descendez les coudes jusqu'à la hauteur des épaules, pas plus bas", short: "Hauteur des épaules", tick: true } }
  };
  // pull-over : un haltère à deux mains, bras presque tendus, de derrière la tête au-dessus de la poitrine
  X.pullover = {
    fam: "lie",
    A: { ...LIE, a: { r: [196, 90, 0.5, -0.15], e: [1, 0, 1], p: [-1, 0, 0], grip: "handle", shrug: 0.6 } },
    B: { ...LIE, a: { r: [92, 90, 0.5, -0.15], e: [1, 0, 1], p: [-1, 0, 0], grip: "handle", shrug: 0, prot: 0.6 } },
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
    A: { sh: 0.46, sz: 0.02, lean: -45, ptilt: -20, fz: 0.46, st: 0.22, nod: 14, a: { c: [8, 0.21, -0.71, -0.5], e: [0.05, -0.1, -1], p: "sup", grip: "handle", shrug: 0 } },
    B: { sh: 0.46, sz: 0.02, lean: -45, ptilt: -20, fz: 0.46, st: 0.22, nod: 14, a: { c: [128, 0.21, -0.71, -0.5], e: [0.05, -0.1, -1], p: "sup", grip: "handle", shrug: 0 } },
    props: [["benchA"], ["db", "L"], ["db", "R"]], view: "profil", tech: { flare: "L" }
  };
  // assis, dossier presque vertical
  const UPR = { sh: 0.46, sz: 0.02, lean: -9, ptilt: -6, fz: 0.42, st: 0.275 };
  X["dev-militaire"] = {
    fam: "seat",
    A: { ...UPR, a: { h: [0.27, 0.21, 0.05], e: [1, -0.7, 0.1], p: [0, 0, 1], grip: "handle", shrug: 0.5, fl: 105 } },
    B: { ...UPR, a: { h: [0.06, 0.54, 0.03], e: [1, 0, 0], p: [0, 0, 1], grip: "handle", shrug: 1, fl: 18 } },
    props: [["benchA", { L: 0.78, gap: 0.09 }], ["db", "L"], ["db", "R"]], view: "face",
    tech: { mark: { at: "menton", txt: "Haltères à hauteur du menton au départ", short: "Menton", span: 0.5 }, flare: "L", flareK: 0.35 }
  };
  X["dev-arnold"] = {
    fam: "seat",
    A: { ...UPR, a: { h: [0.015, 0.03, 0.185], e: [0.15, -1, 0.6], p: [-0.3, 0, -1], grip: "handle", shrug: 0.4, fl: 134 } },
    M: { ...UPR, a: { h: [0.2, 0.15, 0.14], e: [1, -0.7, 0.1], p: [-1, 0, -0.2], grip: "handle", shrug: 0.5, fl: 108 } },
    B: { ...UPR, a: { h: [0.08, 0.54, 0.03], e: [1, 0, 0], p: [-0.3, 0, 1], grip: "handle", shrug: 1, fl: 18 } },
    props: [["benchA", { L: 0.78, gap: 0.09 }], ["db", "L"], ["db", "R"]], view: "face"
  };
  // assis au bout du banc, buste penché, coude gauche calé contre l'intérieur de la cuisse
  X["curl-concentre"] = {
    fam: "seat",
    A: { sh: 0.44, lean: 32.5, ptilt: 12, fz: 0.41, st: 0.34, nod: -10, l: { toe: 22 }, aL: { c: [12, 0.01, -0.84, 1.18], e: [0.1, 0, -1], p: "sup", grip: "handle", shrug: 0.3 }, aR: { W: [0.269, 0.592, 0.38], e: [0.51, -0.57, -0.65], p: [0.04, -0.96, 0.26], d: [-0.01, -0.12, 1.07], grip: "relax" } },
    B: { sh: 0.44, lean: 32.5, ptilt: 12, fz: 0.41, st: 0.34, nod: -10, l: { toe: 22 }, aL: { c: [130, 0.01, -0.84, 1.18], e: [0.1, 0, -1], p: "sup", grip: "handle", shrug: 0.3 }, aR: { W: [0.269, 0.592, 0.38], e: [0.51, -0.57, -0.65], p: [0.04, -0.96, 0.26], d: [-0.01, -0.12, 1.07], grip: "relax" } },
    props: [["fbench", { z: -0.38 }], ["db", "L"]], view: "34", views: "gauche"
  };
  // un genou et une main sur le banc (côté droit), buste à l'horizontale
  const KNEEL = { sq: 0.04, lean: 78, ptilt: 61, nod: -8, lL: { st: 0.2, z: 0.12, ko: 1 }, lR: { A: [0.13, 0.55, -0.42], fq: [70, 0, 0], kp: [0, -1, 0.5] },
    aR: { W: [0.17, 0.478, 0.5], e: [0.2, 0, -1], wf: true, p: [0, -1, 0], d: [0.2, 0, 1], grip: "flat" } };
  X.kickback = {
    fam: "stand",
    A: { ...KNEEL, aL: { hw: [0.12, -0.23, -0.27], e: [0.05, 0.7, -0.7], wf: true, p: [-1, 0, 0], grip: "handle", shrug: 0.3, prot: 0 } },
    B: { ...KNEEL, aL: { hw: [0.14, -0.02, -0.54], e: [0.05, 0.7, -0.7], wf: true, p: [-1, 0, 0], grip: "handle", shrug: 0.3, prot: 0 } },
    props: [["fbench", { x: -0.2, z: 0.05, L: 1.2 }], ["db", "L"]], view: "profil", views: "gauche"
  };
  X["rowing-haltere"] = {
    fam: "stand",
    A: { ...KNEEL, aL: { hw: [0.0, -0.58, 0.01], e: [0.1, 0.4, -1], wf: true, p: [-1, 0, 0], grip: "handle", shrug: 0.2 } },
    B: { ...KNEEL, aL: { hw: [0.13, -0.15, -0.17], e: [0.1, 0.4, -1], wf: true, p: [-1, 0, 0], grip: "handle", shrug: 0.2, prot: 0 } },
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
    A: { inc: 30, bh: 0.2, pz: 0.054, st: 0.2, fz: 0.5, nod: 8, a: { G: [0.3, 0.545, 0.15], wf: true, e: [1, 0, 0], p: [0, -1, 0], d: [-0.2, -0.2, 1], grip: "bar", shrug: 0.3 } },
    B: { inc: 3, bh: 0.38, pz: 0.05, st: 0.2, fz: 0.5, nod: 18, a: { G: [0.3, 0.64, 0.09], wf: true, e: [1, 0, 0], p: [0, -1, 0], d: [-0.2, -0.2, 1], grip: "bar", shrug: 0.3 } },
    props: [["fbench", { z: -0.47, rot: 90, L: 1.2, y: 0.42 }], ["barhands"]], view: "profil", views: "up",
    tech: { knee: true, torso: "h" }
  };
  // squat bulgare : dessus du pied arrière posé sur le banc en travers
  const bulg = (sq, bk, lean) => ({ st: 0.1, sq, bk, lean, ptilt: lean * 0.7, lL: { z: 0.3, st: 0.11 }, lR: { A: [0.1, 0.495, -0.55], fq: [150, 0, 0], kp: [0.05, -0.4, 1] } });
  X["squat-bulgare"] = {
    fam: "stand",
    A: { ...bulg(0.1, 0.08, 6), ...dbHang },
    B: { ...bulg(0.4, 0.1, 16), ...dbHang },
    props: [["fbench", { z: -0.66, rot: 90 }], ["db", "L"], ["db", "R"]], view: "profil",
    tech: { knee: "L", torso: "v" }
  };
  // montée sur banc : pied gauche sur le banc, on monte, le pied droit rejoint le banc
  X["step-up"] = {
    fam: "stand",
    A: { at: [0, -0.04, 0.0], lean: 10, ptilt: 8, lL: { G: [0.1, 0.44, 0.38] }, lR: { G: [0.1, 0, -0.04] }, ...dbHang },
    M: { at: [0, 0.32, 0.24], lean: 6, ptilt: 4, lL: { G: [0.1, 0.44, 0.38] }, lR: { G: [0.12, 0.5, 0.06] }, ...dbHang },
    B: { at: [0, 0.44, 0.38], lean: 0, lL: { G: [0.1, 0.44, 0.38] }, lR: { G: [0.1, 0.44, 0.38] }, ...dbHang },
    props: [["fbench", { z: 0.42, rot: 90 }], ["db", "L"], ["db", "R"]], view: "profil", tech: { knee: "L" }
  };
  // dips entre deux bancs : mains au bord du banc de derrière, talons sur celui de devant
  X["dips-banc"] = {
    fam: "stand",
    A: { at: [0, -0.455, 0.1], lean: 2, l: { A: [0.1, 0.51, 1.0], fq: [-70, 0, 4], kp: [0, 1, 0.1] }, a: { W: [0.245, 0.521, -0.042], e: [0.1, 0, -1], wf: true, p: [-0.1, -0.78, -0.61], d: [-0.04, -1.01, 0.48], grip: "handle", shrug: 0.2 } },
    B: { at: [0, -0.62, 0.12], lean: 6, l: { A: [0.1, 0.51, 1.0], fq: [-70, 0, 4], kp: [0, 1, 0.1] }, a: { W: [0.243, 0.518, -0.059], e: [0.13, 0, -0.99], wf: true, p: [-0.07, -0.9, -0.43], d: [-0.02, -0.88, 0.68], grip: "handle", shrug: 0 } },
    props: [["fbench", { z: -0.2, rot: 90 }], ["fbench", { z: 1.05, rot: 90 }]], view: "profil",
    tech: { flare: "L" }
  };

  // ---------- poulies ----------
  const STAG = { sq: 0.025, lL: { z: 0.2, st: 0.12 }, lR: { z: -0.2, st: 0.12, toe: 12 } }; // pieds décalés
  X["ecarte-poulie"] = {
    fam: "stand",
    A: { ...STAG, lean: 14, ptilt: 8, a: { r: [104, -18, 0.5], e: [0.2, -0.3, -1], p: [0, 0.1, 1], grip: "handle", shrug: 0.6, fl: 28 } },
    B: { ...STAG, lean: 14, ptilt: 8, a: { r: [50, 88, 0.48, -0.095], e: [0.6, -0.3, -1], p: [-1, -0.2, 0.2], grip: "handle", shrug: 0.3, prot: 1, fl: 24 } },
    props: [["crossover", { y: 1.95, z: 0.3 }]], view: "34",
    tech: { mark: { at: "nombril", txt: "Rapprochez les mains devant le bas du ventre", short: "Bas du ventre", span: 0.35 } }
  };
  X["ecarte-poulie-mi"] = {
    fam: "stand",
    A: { ...STAG, lean: 6, a: { r: [90, -14, 0.5], e: [0.2, -0.4, -1], p: [0, 0, 1], grip: "handle", shrug: 0.5, fl: 28 } },
    B: { ...STAG, lean: 6, a: { r: [86, 88, 0.48, -0.095], e: [0.6, -0.5, -1], p: [-1, 0, 0.2], grip: "handle", shrug: 0.4, prot: 1, fl: 24 } },
    props: [["crossover", { y: 1.35, z: -0.15 }]], view: "34",
    tech: { mark: { at: "pec-mil", txt: "Poulies et mains à hauteur du milieu des pectoraux", short: "Milieu des pectoraux", span: 0.5 } }
  };
  X["ecarte-poulie-basse"] = {
    fam: "stand",
    A: { ...STAG, lean: 4, a: { r: [32, 0, 0.5], e: [0.3, -0.3, -1], p: [0, 0.4, 1], grip: "handle", shrug: 0.3, fl: 26 } },
    B: { ...STAG, lean: 4, a: { r: [104, 88, 0.48, -0.095], e: [0.6, -0.6, -0.5], p: [-1, 0.3, 0.2], grip: "handle", shrug: 0.7, prot: 1, fl: 24 } },
    props: [["crossover", { y: 0.3, z: -0.15 }]], view: "34",
    tech: { mark: { at: "pec-haut", txt: "Mains rapprochées à hauteur du haut des pectoraux", short: "Haut des pectoraux", span: 0.5 } }
  };
  // oiseau : câbles croisés, bras ouverts à l'horizontale
  X["oiseau-poulie"] = {
    fam: "stand",
    A: { st: 0.15, a: { r: [88, 84, 0.5, -0.3], e: [1, -0.2, -0.5], p: [0, -1, 0], grip: "fist", shrug: 0.4, prot: 1, fl: 22 } },
    M: { st: 0.15, a: { r: [89, 42, 0.52], e: [0.5, -0.2, -1], p: [0, -1, 0.1], grip: "fist", shrug: 0.4, prot: 0.5, fl: 21 } },
    B: { st: 0.15, a: { r: [90, -6, 0.53], e: [0, -0.4, -1], p: [0, -1, 0.2], grip: "fist", shrug: 0.4, prot: 0, fl: 20 } },
    props: [["crossover", { y: 1.55, z: 0.25, cross: true, att: "ball" }]], view: "dos", views: "dos34",
    tech: { mark: { at: "epaules", txt: "Bras ouverts à hauteur des épaules", short: "Hauteur des épaules", span: 0.6 } }
  };
  // double biceps aux poulies hautes : bras à l'horizontale et immobiles, avant-bras vers les tempes
  X["curl-poulie-haute"] = {
    fam: "stand",
    A: { st: 0.15, a: { c: [20, 1, 0.08, 0.02, 0, 1, 0.1], e: [0, -1, -0.3], p: "sup", grip: "handle", shrug: 0.7 } },
    B: { st: 0.15, a: { c: [118, 1, 0.08, 0.02, 0, 1, 0.1], e: [0, -1, -0.3], p: "sup", grip: "handle", shrug: 0.7 } },
    props: [["crossover", { y: 1.95, z: 0, bar: true }]], view: "face",
    tech: { flare: "L" }
  };
  // poulie devant le pratiquant (tour face à lui)
  const FRONT = (y, att, z = 0.72) => ["pulley", { at: [0, z], y, att, fade: ["face"] }];
  X["ext-poulie"] = {
    fam: "stand",
    A: { st: 0.13, lean: 8, ptilt: 4, a: { c: [98, 0, -1, 0.14], e: [0.05, -0.1, -1], p: "pro", grip: "bar", shrug: 0.3 } },
    B: { st: 0.13, lean: 8, ptilt: 4, a: { c: [6, 0, -1, 0.31], e: [0.05, -0.1, -1], p: "pro", grip: "bar", shrug: 0.3 } },
    props: [FRONT(2.0, "bar", 0.8)], view: "profil", views: "dos34", tech: { flare: "L" }
  };
  X["ext-corde"] = {
    fam: "stand",
    A: { st: 0.13, lean: 8, ptilt: 4, a: { c: [100, 0.04, -1, 0.14], e: [0.05, -0.1, -1], p: [-1, 0, 0], grip: "handle", shrug: 0.3 } },
    B: { st: 0.13, lean: 8, ptilt: 4, a: { c: [6, 0.07, -1, 0.27, 0.4, 0, 1], e: [0.05, -0.1, -1], p: [-0.7, 0, -0.7], grip: "handle", shrug: 0.3 } },
    props: [FRONT(2.0, "rope", 0.8)], view: "profil", views: "dos34", tech: { flare: "L" }
  };
  X["curl-poulie"] = {
    fam: "stand",
    A: { st: 0.13, a: { c: [10, 0, -1, 0.09], e: [0.05, -0.1, -1], p: "sup", grip: "bar" } },
    B: { st: 0.13, a: { c: [130, 0, -1, 0.18], e: [0.05, -0.1, -1], p: "sup", grip: "bar", shrug: 0 } },
    props: [FRONT(0.18, "bar", 0.8)], view: "profil", tech: { flare: "L" }
  };
  // tirage bras tendus : le mouvement vient de l'épaule
  X["tirage-bras-tendus"] = {
    fam: "stand",
    A: { st: 0.14, sq: 0.04, bk: 0.08, lean: 24, ptilt: 16, a: { r: [135, 90, 0.54, -0.01], e: [1, 0.1, 0], p: [0, -0.7, 0.7], grip: "bar", shrug: 1, fl: 18 } },
    B: { st: 0.14, sq: 0.04, bk: 0.08, lean: 24, ptilt: 16, a: { r: [29, 90, 0.54, -0.01], e: [1, 0.1, -0.4], p: [0, -0.3, -1], grip: "bar", shrug: 0.3, fl: 14 } },
    props: [FRONT(2.05, "bar", 1.0)], view: "profil", views: "dos34", tech: { torso: "v" }
  };
  // face pull : corde à hauteur du visage, coudes hauts et écartés
  X["face-pull"] = {
    fam: "stand",
    A: { ...STAG, lean: -4, a: { h: [-0.1, 0.1, 0.5], e: [0.95, 0.05, -0.31], p: [0, -1, 0], grip: "handle", shrug: 0.6, prot: 1 } },
    B: { ...STAG, lean: -4, a: { h: [0.12, 0.15, 0.15], e: [1, 0.15, -0.6], p: [-0.3, 0, 1], grip: "handle", shrug: 0.6, prot: 0 } },
    props: [FRONT(1.72, "rope", 0.95)], view: "34", views: "dos34",
    tech: { mark: { at: "yeux", txt: "Corde tirée vers le visage, poulie à hauteur des yeux", short: "Hauteur des yeux", span: 0.4 }, flare: "L" }
  };
  // extension au-dessus de la tête : dos à la poulie, buste penché, corde derrière la tête
  X["ext-poulie-nuque"] = {
    fam: "stand",
    A: { ...STAG, lean: 34, ptilt: 24, sq: 0.04, nod: -18, a: { c: [-138, -0.12, 0.92, 0.32], e: [0.15, 0.4, 1], p: [-1, 0, 0], grip: "handle", shrug: 0.7, fl: 132 } },
    B: { ...STAG, lean: 34, ptilt: 24, sq: 0.04, nod: -18, a: { c: [-6, -0.12, 0.92, 0.32], e: [0.15, 0.4, 1], p: [-1, 0, 0], grip: "handle", shrug: 0.7, fl: 12 } },
    props: [["pulley", { at: [0, -0.75], y: 1.65, att: "rope", fade: ["dos"] }]], view: "profil"
  };
  // élévation latérale à la poulie basse : bras droit, câble venant de la gauche
  X["elev-lat-poulie"] = {
    fam: "stand",
    A: { st: 0.13, roll: 4, aR: { r: [19, 96, 0.53, -0.12], e: [0.3, -0.1, -1], p: [-1, 0, 0.2], grip: "handle", shrug: 0.4, fl: 18 }, aL: { G: [0.638, 1.14, 0.256], wf: true, e: [0.3, -1, -0.2], p: [-0.5, 0, 0.85], d: [0.85, -0.1, 0.5], grip: "poteau", shrug: 0.4 } },
    B: { st: 0.13, roll: 4, aR: { r: [86, 18, 0.53], e: [0, 0.35, -1], p: [0, -1, 0.2], grip: "handle", shrug: 0.8, fl: 16 }, aL: { G: [0.638, 1.14, 0.256], wf: true, e: [0.3, -1, -0.2], p: [-0.5, 0, 0.85], d: [0.85, -0.1, 0.5], grip: "poteau", shrug: 0.4 } },
    props: [["pulley", { at: [0.82, 0.34], y: 0.18, att: "handle", S: "R", fade: ["cote", v3(1, 0, 0)] }]], view: "face",
    tech: { flare: "R", mark: { at: "epaules", txt: "Montez la main jusqu'à la hauteur de l'épaule", short: "Hauteur des épaules", span: 0.8 } }
  };
  // crunch à genoux : corde tenue de part et d'autre de la tête, le buste s'enroule
  const KNEE2 = { at: [0, -0.39, 0], l: { A: [0.12, 0.075, -0.44], fq: [155, 0, 0], kp: [0, -1, 0.4] } };
  X["crunch-poulie"] = {
    fam: "stand",
    A: { ...KNEE2, lean: 22, ptilt: 6, nod: 10, a: { h: [-0.085, 0.22, 0.215], e: [0.3, -1, 0.6], p: [-1, 0, 0], d: [0, 1, 0], grip: "handle", shrug: 0.5 } },
    B: { ...KNEE2, lean: 82, ptilt: 16, nod: 22, a: { h: [-0.085, 0.22, 0.215], e: [0.3, -1, 0.6], p: [-1, 0, 0], d: [0, 1, 0], grip: "handle", shrug: 0.5 } },
    props: [["mat", { z: -0.1, L: 1.0 }], FRONT(2.0, "rope", 1.2)], view: "profil", tech: { torso: "v" }
  };
  // bûcheron : de la poulie haute à droite vers la hanche gauche, en tournant le buste
  X.bucheron = {
    fam: "stand",
    A: { st: 0.2, toe: 14, twist: -32, ptwist: -12, hturn: -8, aL: { world: [-0.34, 1.56, 0.36], e: [0.5, -1, 0.3], p: [0, 0, -1], grip: "handle", shrug: 1 }, aR: { world: [-0.4, 1.54, 0.3], e: [-1, -0.6, -0.3], p: [-0.5, 0, 1], grip: "handle", shrug: 1 } },
    B: { st: 0.2, toe: 14, twist: 36, ptwist: 14, hturn: 10, sq: 0.12, lean: 16, ptilt: 8, aL: { world: [0.35, 0.945, 0.33], e: [0.5, -1, 0.3], p: [0, 0, -1], grip: "handle", shrug: 0.5 }, aR: { world: [0.24, 0.92, 0.36], e: [-1, -0.6, -0.3], p: [-0.5, 0, 1], grip: "handle", shrug: 0.5 } },
    props: [["pulley", { at: [-0.95, 0.15], y: 2.0, att: "handle", S: "L", fade: ["cote", v3(-1, 0, 0)] }]], view: "face"
  };
  // kickback fessier : sangle à la cheville droite, mains sur la tour
  X["kickback-poulie"] = {
    fam: "stand",
    A: { lean: 22, ptilt: 12, sq: 0.03, lL: { st: 0.1, ko: 1 }, lR: { A: [0.1, 0.13, 0.08], fq: [10, 0, 0], kp: [0, 0, 1] }, aL: { G: [0.011, 1.27, 0.593], wf: true, e: [0.3, -1, 0], p: [-0.94, 0, -0.34], d: [-0.34, 0.05, 0.94], grip: "poteau", shrug: 0.3 }, aR: { G: [0.011, 1.15, 0.593], wf: true, e: [0.3, -1, 0], p: [-0.94, 0, -0.34], d: [-0.34, 0.05, 0.94], grip: "poteau", shrug: 0.3 } },
    B: { lean: 28, ptilt: 16, sq: 0.03, lL: { st: 0.1, ko: 1 }, lR: { A: [0.1, 0.27, -0.52], fq: [42, 0, 0], kp: [0, 0, 1] }, aL: { G: [0.011, 1.27, 0.593], wf: true, e: [0.3, -1, 0], p: [-0.94, 0, -0.34], d: [-0.34, 0.05, 0.94], grip: "poteau", shrug: 0.3 }, aR: { G: [0.011, 1.15, 0.593], wf: true, e: [0.3, -1, 0], p: [-0.94, 0, -0.34], d: [-0.34, 0.05, 0.94], grip: "poteau", shrug: 0.3 } },
    props: [["pulley", { at: [0, 0.78], y: 0.15, att: "strap", S: "R", fade: ["face"] }]], view: "profil", tech: { torso: "v" }
  };

  X["tirage-horizontal"] = {
    fam: "seat",
    A: { sh: 0.43, fz: 0.74, fy: 0.2, fp: -32, st: 0.14, lean: 20, ptilt: 16, nod: -10, a: { h: [-0.12, -0.03, 0.52], e: [0.25, -0.3, -1], p: [-1, 0, 0], grip: "handle", shrug: 0.4, prot: 1 } },
    B: { sh: 0.43, fz: 0.74, fy: 0.2, fp: -32, st: 0.14, lean: -6, ptilt: -4, a: { h: [-0.1, -0.27, 0.13], e: [0.25, -0.3, -1], p: [-1, 0, 0], grip: "handle", shrug: 0.2, prot: 0 } },
    props: [["rowcable"]], view: "profil", views: "dos34",
    tech: { torso: "v", push: "b", pull: true }
  };
  // Smith machine : trajectoire verticale guidée
  X["dc-smith"] = {
    fam: "lie",
    A: { ...LIE, a: { h: [0.215, -0.12, 0.14], e: [0.8, -0.55, -0.45], p: [0, -1, 0.25], grip: "bar", shrug: 0, prot: 0 } },
    B: { ...LIE, a: { h: [0.2, -0.12, 0.52], e: [1, -0.35, -0.2], p: [0, -1, 0.25], grip: "bar", shrug: 0, prot: 0.6 } },
    M: { ...LIE, a: { h: [0.227, -0.12, 0.33], e: [0.9, -0.45, -0.325], p: [0, -1, 0.25], grip: "bar", shrug: 0, prot: 0.3 } },
    props: [["benchA", { flat: true }], ["machine", "smith", { suit: true }]], view: "34",
    tech: { mark: { at: "pec-bas", txt: "Placez le banc pour que la barre arrive sur le bas des pectoraux", short: "Bas des pectoraux", tick: true }, flare: "L", flareK: 0.35 }
  };
  X["di-smith"] = {
    fam: "seat",
    A: { ...INC, a: { h: [0.215, -0.07, 0.15], e: [0.8, -0.6, -0.45], p: [0, -1, 0.3], grip: "bar", shrug: 0, prot: 0 } },
    B: { ...INC, a: { h: [0.2, 0.24, 0.455], e: [1, -0.35, -0.2], p: [0, -1, 0.3], grip: "bar", shrug: 0, prot: 0.6 } },
    M: { ...INC, a: { h: [0.232, 0.085, 0.3025], e: [0.9, -0.475, -0.325], p: [0, -1, 0.3], grip: "bar", shrug: 0, prot: 0.3 } },
    props: [["benchA"], ["machine", "smith", { suit: true }]], view: "34",
    tech: { mark: { at: "pec-haut", txt: "La barre arrive sur le haut des pectoraux", short: "Haut des pectoraux", tick: true }, flare: "L", flareK: 0.35 }
  };
  X["dev-smith"] = {
    fam: "seat",
    A: { ...UPR, nod: -6, a: { h: [0.17, 0.06, 0.17], e: [0.7, -1, 0.3], p: [0, 0.1, 1], d: [0, 1, -0.2], grip: "bar", shrug: 0.5 } },
    B: { ...UPR, a: { h: [0.16, 0.53, 0.24], e: [1, -0.2, 0.2], p: [0, 0.1, 1], d: [0, 1, 0], grip: "bar", shrug: 1 } },
    props: [["benchA", { L: 0.78, gap: 0.09 }], ["machine", "smith", { suit: true }]], view: "34",
    tech: { mark: { at: "menton", txt: "Placez le banc pour que la barre descende juste devant le menton", short: "Menton", tick: true } }
  };
  X["squat-smith"] = {
    fam: "stand",
    A: { st: 0.2, toe: 14, lL: { z: 0.16 }, lR: { z: 0.16 }, a: { h: [0.16, 0.02, -0.12], e: [0.2, -1, -0.6], p: [0, -0.2, 1], grip: "bar", shrug: 0, prot: 0 } },
    B: { st: 0.2, toe: 14, lL: { z: 0.16 }, lR: { z: 0.16 }, sq: 0.42, bk: 0.22, lean: 24, ptilt: 22, nod: -16, a: { h: [0.16, 0.02, -0.12], e: [0.2, -1, -0.6], p: [0, -0.2, 1], grip: "bar", shrug: 0, prot: 0 } },
    props: [["machine", "smith", { suit: true }]], view: "34", views: "up",
    tech: { knee: true, torso: "v" }
  };
  // rowing inversé sous la barre de la Smith : corps gainé, pivot aux talons
  X["tractions-australiennes"] = {
    fam: "lie",
    A: { inc: 15.5, bh: 0.21, pz: 0.18, nod: -10, l: { A: [0.12, 0.085, 1.06], fq: [-62, 0, 4], kp: [0, 1, 0] }, a: { W: [0.3, 0.93, -0.02], e: [0.6, -0.3, 0], wf: true, p: [0, 0, 1], d: [0, 1, 0], grip: "bar", shrug: 0.6 } },
    B: { inc: 30.5, bh: 0.43, pz: 0.27, nod: -10, l: { A: [0.12, 0.085, 1.06], fq: [-62, 0, 4], kp: [0, 1, 0] }, a: { W: [0.299, 0.925, -0.001], e: [0.51, -0.68, 0.53], wf: true, p: [0.04, 0.24, 0.97], d: [-0, 0.97, -0.24], grip: "bar", shrug: 0.2, prot: 0 } },
    props: [["machine", "smith", { suit: 1.0, pos: [0, 0, -0.02] }]], view: "34", views: "up",
    tech: { torso: "h", flare: "L" }
  };

  // ---------- pompes et gainage : à plat ventre (lie, inc proche de 180 : tête vers +z) ----------
  // corps gainé de la cheville (z = -0.6, y = 0.12) aux épaules ; mains au sol sous les épaules
  const TOES = { A: [0.1, 0.143, -0.6], fq: [72, 0, 0], toe2: 62, kp: [0, -1, 0] };
  const pushA = { inc: 157.9, bh: 0.345, pz: 0.242, nod: 8, l: TOES };
  const pushB = { inc: 174.4, bh: 0.1, pz: 0.311, nod: 8, l: TOES };
  const HANDF = { e: [0.5, 0.5, -0.7], wf: true, p: [0, -1, 0], d: [0, 0, 1], grip: "flat", shrug: 0.3 };
  X.pompes = {
    fam: "lie",
    A: { ...pushA, a: { W: [0.27, 0.05, 0.69], ...HANDF, prot: 1 } },
    B: { ...pushB, a: { W: [0.271, 0.059, 0.694], e: [0.37, 0.5, -0.78], wf: true, p: [-0.02, -0.99, -0.13], d: [-0, -0.13, 0.99], grip: "flat", shrug: 0.3, prot: 0 } },
    props: [["mat", { z: 0.1 }]], view: "profil", views: "up",
    tech: { flare: "L", mark: { at: "pec-mil", txt: "Mains au sol à hauteur du milieu des pectoraux", short: "Milieu des pectoraux", tick: true } }
  };
  X["pompes-serrees"] = {
    fam: "lie",
    A: { ...pushA, a: { W: [0.15, 0.05, 0.67], ...HANDF, e: [0.2, 0.3, -1], d: [-0.15, 0, 1], prot: 1 } },
    B: { ...pushB, a: { W: [0.15, 0.05, 0.67], ...HANDF, e: [0.12, 0.3, -1], d: [-0.15, 0, 1], prot: 0 } },
    props: [["mat", { z: 0.1 }]], view: "profil", views: "up", tech: { flare: "L" }
  };
  // pieds sur le banc : chevilles à 0.56 m
  const TOESB = { A: [0.1, 0.575, -0.6], fq: [80, 0, 0], toe2: 60, kp: [0, -1, 0] };
  X["pompes-surelevees"] = {
    fam: "lie",
    A: { inc: 176.1, bh: 0.505, pz: 0.3075, nod: 6, l: TOESB, a: { W: [0.26, 0.05, 0.74], ...HANDF, prot: 1 } },
    B: { inc: 192.5, bh: 0.249, pz: 0.284, nod: 0, l: TOESB, a: { W: [0.26, 0.048, 0.739], e: [0.26, 0.45, -0.85], wf: true, p: [0, -1, 0.03], d: [-0, 0.03, 1], grip: "flat", shrug: 0.3, prot: 0 } },
    props: [["fbench", { z: -0.62, rot: 90 }]], view: "profil", views: "up", tech: { flare: "L" }
  };
  // gainage : sur les avant-bras, immobile
  X.gainage = {
    fam: "lie",
    A: { inc: 171.7, bh: 0.177, pz: 0.31, nod: 4, l: TOES, a: { W: [0.123, 0.074, 0.982], e: [-0.08, -0.96, -0.27], wf: true, p: [-0.51, -0.79, -0.07], d: [-0.04, -0.06, 1], grip: "fist", shrug: 0.3, prot: 0.5 } },
    props: [["mat", { z: 0.15 }]], view: "profil", views: "up",
    tech: { torso: "h" }
  };
  // gainage latéral : sur l'avant-bras droit, corps de profil, pieds l'un sur l'autre
  X["gainage-lateral"] = {
    fam: "lie",
    A: { inc: 17.4, yaw: -90, bh: 0.2705, pz: 0.124, nod: 0,
      lL: { A: [0, 0.16, 0.99], fq: [0, -90, -90], kp: [-1, 0, 0] }, lR: { A: [0, 0.07, 0.98], fq: [0, 90, 90], kp: [1, 0, 0] },
      aR: { W: [0.305, 0.08, -0.391], e: [-0.68, -0.69, -0.24], wf: true, p: [-0.14, -0.99, 0.02], d: [0.99, -0.14, 0], grip: "fist", shrug: 0.3, prot: 0.5 },
      aL: { W: [-0.022, 0.625, 0.041], e: [0.86, 0.45, -0.23], wf: true, p: [0.06, -1, -0.03], d: [-1, -0.07, 0.3], grip: "flat", shrug: 0.5 } },
    props: [["mat", { z: 0.3 }]], view: "face",
    views: [["face", "Face", 90, 6], ["34", "3/4", 125, 18], ["dessus", "Dessus", 90, 70], ["dos", "Dos", -90, 8]],
    tech: { torso: "h" }
  };
  // ---------- au sol, sur le dos ----------
  const FLOOR = { bh: 0, pz: 0.2, st: 0.14, fz: 0.76 };
  const TEMPES = { h: [-0.13, 0.17, 0.0], e: [1, 0.2, -0.3], p: [-1, 0, 0], d: [0, 1, 0.2], grip: "relax", shrug: 0.6 };
  X.crunch = {
    fam: "lie",
    A: { ...FLOOR, nod: 8, a: { h: [-0.035, 0.17, -0.055], e: [1, -0.2, 0.15], p: [-0.55, 0, 0.85], d: [-0.9, 0.2, -0.35], grip: "relax", shrug: 0.6 } },
    B: { ...FLOOR, lean: 28, nod: 12, a: { h: [-0.035, 0.185, -0.035], e: [1, -0.2, 0.15], p: [-0.55, 0, 0.85], d: [-0.9, 0.2, -0.35], grip: "relax", shrug: 0.6 } },
    props: [["mat", { z: -0.05 }]], view: "profil", views: "up", tech: { torso: "h" }
  };
  X["crunch-inverse"] = {
    fam: "lie",
    A: { bh: 0, pz: 0.2, nod: 4, l: { A: [0.1, 0.54, 0.62], fq: [-40, 0, 0], kp: [0, 1, 0.2] }, a: { W: [0.27, 0.044, 0.147], e: [1, -0.2, -0.29], wf: true, p: [0.02, -0.99, 0.14], d: [-0, 0.14, 0.99], grip: "flat" } },
    B: { bh: 0.02, pz: 0.16, ptilt: 34, nod: 8, l: { A: [0.1, 0.84, 0.18], fq: [-10, 0, 0], kp: [0, 0.6, -0.8] }, a: { W: [0.27, 0.055, 0.15], e: [1, -0.2, -0.33], wf: true, p: [0, -1, 0], d: [0, 0, 1], grip: "flat" } },
    props: [["mat", { z: -0.05 }]], view: "profil", views: "up"
  };
  X["releve-jambes-sol"] = {
    fam: "lie",
    A: { bh: 0, pz: 0.2, nod: 6, l: { A: [0.09, 0.2, 1.1], fq: [-90, 0, 0], kp: [0, 1, 0] }, a: { W: [0.27, 0.044, 0.147], e: [1, -0.2, -0.29], wf: true, p: [0.02, -0.99, 0.14], d: [-0, 0.14, 0.99], grip: "flat" } },
    M: { bh: 0, pz: 0.2, nod: 6, ptilt: 6, l: { A: [0.09, 0.76, 0.85], fq: [-135, 0, 0], kp: [0, 1, 0] }, a: { W: [0.27, 0.044, 0.147], e: [1, -0.2, -0.32], wf: true, p: [0.02, -0.99, 0.14], d: [-0, 0.14, 0.99], grip: "flat" } },
    B: { bh: 0, pz: 0.2, nod: 6, ptilt: 12, l: { A: [0.09, 1.02, 0.3], fq: [-180, 0, 0], kp: [0, 1, 0] }, a: { W: [0.27, 0.05, 0.148], e: [1, -0.2, -0.34], wf: true, p: [0.01, -1, 0.07], d: [-0, 0.07, 1], grip: "flat" } },
    props: [["mat", { z: 0.1 }]], view: "profil", views: "up"
  };
  // pont fessier : épaules au sol, le bassin monte
  X["pont-fessier"] = {
    fam: "lie",
    A: { inc: -6, bh: 0.03, pz: 0.2, st: 0.16, fz: 0.7, nod: 6, a: { W: [0.281, 0.068, 0.206], e: [0.94, -0.26, -0.23], wf: true, p: [-0.03, -0.98, -0.18], d: [-0, -0.18, 0.98], grip: "flat" } },
    B: { inc: -26.5, bh: 0.215, pz: 0.154, st: 0.16, fz: 0.7, nod: 24, a: { W: [0.28, 0.057, 0.201], e: [0.91, -0.34, -0.24], wf: true, p: [-0, -1, -0.03], d: [-0, -0.03, 1], grip: "flat" } },
    props: [["mat", { z: 0.05 }]], view: "profil", views: "up", tech: { torso: "h" }
  };
  // rotations russes : assis au sol, buste incliné, pieds décollés, un disque tourné d'un côté à l'autre
  const TWIST = { inc: 52, bh: 0, pz: 0, ptilt: 8, l: { A: [0.12, 0.16, 0.55], fq: [20, 0, 0], kp: [0, 1, 0.3] } };
  const PLATE = { h: [-0.06, -0.2, 0.32], e: [0.6, -1, 0], p: [-1, 0, 0], d: [0, 0.3, 1], grip: "handle", shrug: 0.3 };
  X["russian-twist"] = {
    fam: "lie",
    A: { ...TWIST, twist: -40, ptwist: -8, hturn: -12, a: PLATE },
    B: { ...TWIST, twist: 40, ptwist: 8, hturn: 12, a: PLATE },
    props: [["mat"], ["plate2"]], view: "34",
    views: [["face", "Face", 0, 14], ["34", "3/4", 38, 16], ["profil", "Profil", 90, 8], ["dessus", "Dessus", 0, 70]]
  };
  // superman : à plat ventre, bras tendus devant, on lève bras et jambes
  X.superman = {
    fam: "lie",
    A: { inc: 180, bh: 0.12, pz: 0.0, lean: -3, nod: 0, l: { A: [0.1, 0.09, -0.88], fq: [170, 0, 0], kp: [0, -1, 0] }, a: { W: [0.22, 0.09, 1.05], e: [0.3, 1, 0], wf: true, p: [0, -1, 0], d: [0, 0, 1], grip: "flat", shrug: 1 } },
    B: { inc: 180, bh: 0.12, pz: 0.0, lean: -18, ptilt: 4, nod: -4, l: { A: [0.1, 0.33, -0.86], fq: [170, 0, 0], kp: [0, -1, 0] }, a: { W: [0.22, 0.42, 1.03], e: [0.3, 1, 0], wf: true, p: [0, -1, 0], d: [0, 0, 1], grip: "flat", shrug: 1 } },
    props: [["mat", { z: 0.1, L: 2.2 }]], view: "profil", views: "up"
  };
  // roue abdominale : à genoux, on déroule jusqu'à l'horizontale
  const KNW = { l: { A: [0.12, 0.075, -0.44], fq: [165, 0, 0], kp: [0, -1, 0.3] } };
  X.roue = {
    fam: "stand",
    A: { ...KNW, at: [0, -0.466, 0.08], lean: 68, ptilt: 26, nod: -10, a: { W: [0.13, 0.17, 0.52], e: [0.3, 0.3, -1], wf: true, p: [0, -0.3, -1], d: [0, -1, 0.2], grip: "bar", shrug: 0.5 } },
    M: { ...KNW, at: [0, -0.535, 0.24], lean: 76, ptilt: 52, nod: -10, a: { W: [0.129, 0.167, 0.96], e: [0.3, 0.28, -0.91], wf: true, p: [0.04, -0.55, -0.89], d: [-0.01, -0.86, 0.64], grip: "bar", shrug: 0.8 } },
    B: { ...KNW, at: [0, -0.615, 0.37], lean: 84, ptilt: 70, nod: -12, a: { W: [0.129, 0.155, 1.32], e: [0.26, 0.27, -0.93], wf: true, p: [0.07, -0.68, -0.79], d: [-0.02, -0.63, 1.05], grip: "bar", shrug: 1 } },
    props: [["mat", { z: 0.3, L: 2.0 }], ["wheel"]], view: "profil", tech: { torso: "h" }
  };

  // ---------- suspendu ou en appui : tour multifonction (barre de traction, chaise romaine), barres parallèles ----------
  const TB = [0.43, 2.28]; // barre de traction de la tour : z, hauteur
  const dangle = (y, z, o = {}) => ({ A: [0.08, y, z], fq: [35, 0, 0], kp: [0, 0, 1], ...o });
  const PRON = { e: [1, -0.6, -0.2], wf: true, p: [0, 0, 1], d: [0, 1, 0], grip: "bar" };
  X.tractions = {
    fam: "stand",
    A: { at: [0, 0.19, 0.38], nod: -14, l: dangle(0.255, 0.46), a: { G: [0.4, TB[1], TB[0]], ...PRON, shrug: 0.7 } },
    B: { at: [0, 0.66, 0.38], lean: -12, ptilt: -4, nod: -20, l: dangle(0.745, 0.47), a: { G: [0.4, TB[1], TB[0]], ...PRON, e: [1, -0.6, 0], shrug: 0.3, prot: 0 } },
    props: [["vkr", { fade: ["dos"] }]], view: "34", views: "up",
    tech: { flare: "L", torso: "v" }
  };
  const SUPI = { e: [0.2, -1, 0.3], wf: true, p: [0, 0, -1], d: [0, 1, 0], grip: "bar" };
  X["tractions-supination"] = {
    fam: "stand",
    A: { at: [0, 0.163, 0.4], nod: -4, l: dangle(0.25, 0.48), a: { G: [0.23, TB[1], TB[0]], ...SUPI, shrug: 0.7 } },
    B: { at: [0, 0.645, 0.355], lean: -10, ptilt: -4, nod: -14, l: dangle(0.765, 0.47), a: { G: [0.23, 2.28, 0.43], e: [0.01, -0.95, 0.31], wf: true, p: [-0.01, 0.06, -1], d: [0, 1, 0.06], grip: "bar", shrug: 0.3, prot: 0 } },
    M: { at: [0, 0.39, 0.39], nod: -9, l: { A: [0.08, 0.492, 0.475], fq: [35, 0, 0], kp: [0, 0, 1] }, a: { G: [0.23, 2.28, 0.43], e: [0.033, -0.951, 0.307], wf: true, p: [0.011, -0.073, -0.998], d: [0, 0.998, -0.073], grip: "bar", shrug: 0.5, prot: 0 }, lean: -10, ptilt: -4 },
    props: [["vkr", { fade: ["dos"] }]], view: "34", views: "up",
    tech: { mark: { at: "menton", txt: "Montez jusqu'à passer le menton au-dessus de la barre", short: "Menton", tick: true }, torso: "v" }
  };
  // relevé de genoux suspendu à la barre
  X["releve-jambes"] = {
    fam: "stand",
    A: { at: [0, 0.183, 0.38], nod: -4, l: dangle(0.255, 0.46), a: { G: [0.4, TB[1], TB[0]], ...PRON, shrug: 0.8 } },
    B: { at: [0, 0.205, 0.38], lean: 4, ptilt: -26, nod: 6, l: dangle(0.8, 0.9, { fq: [30, 0, 0], kp: [0, 0.2, 1] }), a: { G: [0.4, TB[1], TB[0]], ...PRON, shrug: 0.8 } },
    props: [["vkr", { fade: ["dos"] }]], view: "profil", views: "up", tech: { torso: "v" }
  };
  // chaise romaine : avant-bras sur les appuis, dos contre le dossier
  const VKRA = { G: [0.27, 1.315, 0.2], e: [0, -1, -0.5], wf: true, p: [-1, 0, 0], d: [0, 0, 1], grip: "handle", shrug: 0.4 };
  X["releve-genoux-chaise"] = {
    fam: "stand",
    A: { at: [0, 0.184, -0.17], nod: 0, l: dangle(0.25, -0.1), a: VKRA },
    B: { at: [0, 0.184, -0.17], lean: 6, ptilt: -25, nod: 8, l: dangle(0.82, 0.38, { fq: [30, 0, 0], kp: [0, 0.2, 1] }), a: VKRA },
    props: [["vkr", { fade: ["dos"] }]], view: "profil", views: "up", tech: { torso: "v" }
  };
  // dips aux barres parallèles : prise neutre, poignet au-dessus de la barre
  const DIPG = { G: [0.27, 1.22, 0], wf: true, p: [-1, 0, 0], d: [0, -1, 0], grip: "handle" };
  X.dips = {
    fam: "stand",
    A: { at: [0, 0.42, -0.194], lean: 25, ptilt: 10, nod: 8, l: dangle(0.91, -0.58, { fq: [40, 0, 0], kp: [0, -0.3, 1] }), a: { ...DIPG, e: [0.4, 0, -1], shrug: 0, prot: 0.3 } },
    B: { at: [0, 0.229, -0.096], lean: 40, ptilt: 18, nod: 12, l: dangle(0.72, -0.48, { fq: [40, 0, 0], kp: [0, -0.3, 1] }), a: { G: [0.27, 1.22, 0], wf: true, p: [-1, 0.04, 0.01], d: [-0.04, -1, 0], grip: "handle", e: [0.45, 0, -0.9], shrug: 0.3, prot: 0 } },
    props: [["dipbars"]], view: "profil", views: "up",
    tech: { torso: "v", flare: "L" }
  };
  X["dips-triceps"] = {
    fam: "stand",
    A: { at: [0, 0.378, -0.035], lean: 5, nod: 2, l: dangle(0.6, -0.3, { fq: [40, 0, 0], kp: [0, -0.3, 1] }), a: { ...DIPG, e: [0.15, 0, -1], shrug: 0, prot: 0.3 } },
    B: { at: [0, 0.126, 0.074], lean: 10, ptilt: 4, nod: 4, l: dangle(0.35, -0.2, { fq: [40, 0, 0], kp: [0, -0.3, 1] }), a: { G: [0.27, 1.22, 0], wf: true, p: [-0.98, 0.18, 0.03], d: [-0.18, -0.98, 0], grip: "handle", e: [0.46, 0.03, -0.89], shrug: 0.3, prot: 0 } },
    props: [["dipbars"]], view: "profil", views: "up",
    tech: { torso: "v", flare: "L" }
  };

  // =====================================================================================================
  // ---------- machines guidées (salles Basic-Fit) : tours de charge orange, cadres et bras noirs ----------
  const chestAxes = F => { const q = F.Qw[F.ix.spine02], up = v3(0, 1, 0).applyQuaternion(q), fw = v3(0, 0, 1).applyQuaternion(q); return { ax: v3(0, up.y, up.z).normalize(), nrm: v3(0, fw.y, fw.z).normalize() }; };
  // coussin orienté : centre, axe de la longueur (L), normale de l'épaisseur (th)
  function padAt(w, L, th, center, along, normal, mat = MAT.pad, r = 0.035) {
    const m = cushion(w, L, th, center, 0, mat, r), y = along.clone().normalize(), z = normal.clone().sub(y.clone().multiplyScalar(normal.dot(y))).normalize();
    m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(y.clone().cross(z), y, z));
    return m;
  }
  const roller = (len = 0.24, r = 0.06) => { const m = shadow(new T.Mesh(new T.CylinderGeometry(r, r, len, 24), MAT.pad)); return m; };
  const setRoller = (m, pos, axis) => { m.position.copy(pos); m.quaternion.setFromUnitVectors(UP, axis.clone().normalize()); };
  // siège de machine sous le bassin (pose de départ) : coussin, colonne noire à molette jaune, pied ; dossier (back)
  // ou appui de poitrine (chest) le long du buste
  function mseat(c, o = {}) {
    c.solve(o.k ?? 0);
    const F = c.F, st = c.stat, pel = F.P("pelvis").clone(), ys = o.ys ?? pel.y - 0.1, zs = pel.z + (o.dz ?? 0.05), sl = o.sl ?? 0.4;
    const { ax, nrm } = chestAxes(F), out = { ys, zs, ax, nrm }, fr = o.frame || MAT.black;
    if (!o.noSeat) {
      st.add(cushion(0.42, 0.09, sl, v3(0, ys - 0.045, zs)));
      st.add(box(0.16, 0.06, 0.26, MAT.black, v3(0, ys - 0.12, zs)));
      st.add(oval(v3(0, 0.05, zs - 0.03), v3(0, ys - 0.15, zs - 0.03), 0.08, 0.12, fr));
      st.add(knob(v3(0, Math.max(0.2, ys * 0.55), zs + 0.03), v3(0, 0, 1)));
      st.add(oval(v3(-0.27, 0.035, zs - 0.03), v3(0.27, 0.035, zs - 0.03), 0.1, 0.06, fr, v3(0, 0, 1)));
      st.add(oval(v3(0, 0.035, zs - 0.4), v3(0, 0.035, zs + (o.railF ?? 0.45)), 0.11, 0.07, fr, v3(1, 0, 0)));
    }
    if (o.back) { // dossier du bas des reins au-dessus des épaules (ou de la tête), sur une poutre jusqu'au longeron
      const th = 0.09, b0 = F.P("spine02").clone().sub(nrm.clone().multiplyScalar(o.gap ?? 0.115)); b0.x = 0;
      const t0 = (ys + 0.05 - b0.y) / Math.max(ax.y, 0.3), t1 = t0 + (o.backL ?? 0.8);
      const pt = t => b0.clone().add(ax.clone().multiplyScalar(t)).sub(nrm.clone().multiplyScalar(th / 2));
      st.add(padAt(0.4, t1 - t0, th, pt((t0 + t1) / 2), ax, nrm, c.fade(MAT.pad, "dos")));
      const kB = c.fade(MAT.black, "dos"), lo = pt(t0 + 0.1).sub(nrm.clone().multiplyScalar(0.08)), hi = pt(t1 - 0.12).sub(nrm.clone().multiplyScalar(0.08));
      st.add(oval(lo, hi, 0.07, 0.05, kB, v3(1, 0, 0)));
      st.add(oval(v3(0, 0.035, lo.z - 0.12), lo, 0.08, 0.06, kB, v3(1, 0, 0)));
      st.add(oval(v3(0, ys - 0.12, zs - 0.12), lo, 0.07, 0.05, kB, v3(1, 0, 0)));
      out.back = { lo, hi, top: pt(t1), z: Math.min(lo.z, hi.z) - 0.05 };
    }
    if (o.chest) { // appui de poitrine devant le sternum, porté par une colonne vers l'avant
      const th = 0.09, c0 = F.P("spine02").clone().add(nrm.clone().multiplyScalar(0.125 + th / 2)).add(ax.clone().multiplyScalar(o.chestUp ?? 0.03)); c0.x = 0;
      st.add(padAt(0.34, o.chestL ?? 0.4, th, c0, ax, nrm.clone().negate(), c.fade(MAT.pad, "face")));
      const kF = c.fade(fr, "face"), b = c0.clone().add(nrm.clone().multiplyScalar(th / 2 + 0.04));
      const foot = v3(0, 0.035, b.z + 0.25);
      st.add(oval(b, v3(0, b.y - 0.25, b.z + 0.12), 0.07, 0.06, kF, v3(1, 0, 0)));
      st.add(oval(v3(0, b.y - 0.25, b.z + 0.12), foot, 0.08, 0.06, kF, v3(1, 0, 0)));
      st.add(knob(v3(0.04, b.y - 0.3, b.z + 0.14), v3(1, 0, 0)));
      out.chest = { c: c0, z: b.z + 0.04 };
    }
    return out;
  }



  // pupitre : coussin incliné sous les bras (pose de départ) ; lever : machine à came alignée sur les coudes, poignées
  // au bout de leviers (curl, extension des triceps)
  PROPS.preacher = (c, o = {}) => {
    mseat(c, { sl: 0.36, railF: 0.6 });
    const F = c.F, st = c.stat;
    const sL = F.P("upperarm.L"), eL = F.P("forearm.L"), sR = F.P("upperarm.R"), eR = F.P("forearm.R");
    const u = eL.clone().add(eR).sub(sL).sub(sR); u.x = 0; u.normalize();
    let n = v3(1, 0, 0).cross(u); if (n.y < 0) n.negate();
    const mid = sL.clone().add(eL).add(sR).add(eR).multiplyScalar(0.25); mid.x = 0;
    const L = o.L ?? 0.36, cen = mid.clone().sub(n.clone().multiplyScalar(0.095)).add(u.clone().multiplyScalar(o.u ?? 0.04));
    st.add(padAt(o.w ?? 0.56, L, 0.08, cen, u, n));
    const under = cen.clone().sub(n.clone().multiplyScalar(0.08)), foot = v3(0, 0.035, under.z + 0.05);
    st.add(oval(under, foot, 0.08, 0.11, MAT.black), oval(v3(-0.25, 0.035, foot.z), v3(0.25, 0.035, foot.z), 0.1, 0.06, MAT.black, v3(0, 0, 1)));
    st.add(knob(under.clone().lerp(foot, 0.5).add(v3(0.04, 0, 0)), v3(1, 0, 0)));
  };

  X["curl-pupitre"] = {
    fam: "seat",
    A: { sh: 0.56, lean: 12, fz: 0.32, st: 0.18, nod: 10, sz: -0.08, a: { c: [18, 0, -0.5, 1.37], p: "sup", grip: "bar", shrug: 0.5 } },
    B: { sh: 0.56, lean: 12, fz: 0.32, st: 0.18, nod: 10, sz: -0.08, a: { c: [117, 0, -0.5, 1.37], p: "sup", grip: "bar", shrug: 0.5 } },
    props: [["preacher", { L: 0.3, u: 0.22 }], ["ez"]], view: "profil", views: "up"
  };

  // ---------- machines pour les jambes ----------
  // banc à 45° : appui des hanches, repose-pieds, boudin derrière les chevilles
  PROPS.hyper45 = c => {
    const F = c.F, st = c.stat; c.solve(1); // corps gainé : le buste est dans l'axe des jambes
    const { ax, nrm } = chestAxes(F), a = F.P("thigh.L").clone().lerp(F.P("shin.L"), 0.5), legN = nrm.clone();
    const pc = v3(0, a.y, a.z).add(legN.clone().multiplyScalar(0.165));
    st.add(padAt(0.38, 0.26, 0.09, pc, ax, legN.clone().negate()));
    const an = F.P("foot.L"), yF = an.y - 0.08, zF = an.z;
    st.add(box(0.44, 0.03, 0.3, MAT.black, v3(0, yF - 0.015, zF + 0.04)), box(0.44, 0.006, 0.3, MAT.rubber, v3(0, yF + 0.003, zF + 0.04)));
    const back = ax.clone().multiplyScalar(-1).add(legN.clone().multiplyScalar(-1)).normalize();
    const rc = an.clone().add(v3(0, 0.07, -0.09)); rc.x = 0; const r = roller(0.36, 0.055); setRoller(r, rc, v3(1, 0, 0)); st.add(r);
    const beamLo = v3(0, yF - 0.06, zF + 0.05), beamHi = pc.clone().add(legN.clone().multiplyScalar(0.1));
    st.add(oval(beamLo, beamHi, 0.09, 0.07, MAT.black, v3(1, 0, 0)), oval(rc.clone().add(v3(0.2, 0, 0)), v3(0.2, yF - 0.04, rc.z), 0.04, 0.04, MAT.black), oval(rc.clone().add(v3(-0.2, 0, 0)), v3(-0.2, yF - 0.04, rc.z), 0.04, 0.04, MAT.black));
    st.add(oval(v3(0, 0.04, beamLo.z - 0.05), beamLo, 0.08, 0.06, MAT.black), oval(v3(0, 0.04, beamHi.z + 0.12), beamHi, 0.08, 0.06, MAT.black, v3(1, 0, 0)));
    for (const z of [beamLo.z - 0.05, beamHi.z + 0.12]) st.add(oval(v3(-0.3, 0.035, z), v3(0.3, 0.035, z), 0.1, 0.06, MAT.black, v3(0, 0, 1)));
    for (const sx of [-1, 1]) st.add(rod(pc.clone().add(v3(sx * 0.24, 0.0, 0.08)), pc.clone().add(v3(sx * 0.24, 0.07, 0.05)), 0.018, MAT.rubber));
    void back;
  };

  const CROSS = { h: [-0.2, -0.12, 0.13], e: [0.5, -0.7, 0.2], p: [0, 0, -1], d: [-0.7, 0.7, 0], grip: "relax", shrug: 0.4 };
  X["extension-lombaires"] = {
    fam: "lie",
    A: { inc: 135, bh: 0.731, pz: 0.246, ptilt: 62, lean: 72, nod: 12, l: { A: [0.1, 0.21, -0.39], fq: [0, 0, 0], kp: [0, -0.7, 0.7] }, a: CROSS },
    B: { inc: 135, bh: 0.731, pz: 0.246, ptilt: 0, lean: 0, nod: 0, l: { A: [0.1, 0.21, -0.39], fq: [0, 0, 0], kp: [0, -0.7, 0.7] }, a: CROSS },
    props: [["hyper45"]], view: "profil", views: "up", tech: { torso: "h" }
  };
  X["crunch-decline"] = {
    fam: "lie",
    A: { ...DEC, bh: 0.475, nod: 6, a: { h: [-0.035, 0.17, -0.055], e: [1, -0.2, 0.15], p: [-0.55, 0, 0.85], d: [-0.9, 0.2, -0.35], grip: "relax", shrug: 0.6 } },
    B: { ...DEC, bh: 0.475, lean: 30, nod: 12, a: { h: [-0.035, 0.185, -0.035], e: [1, -0.2, 0.15], p: [-0.55, 0, 0.85], d: [-0.9, 0.2, -0.35], grip: "relax", shrug: 0.6 } },
    props: [["benchA", { flat: true, front: 0.22, L: 1.12, rollers: [[0.47, 0.53], [0.47, 0.81]] }]], view: "profil", views: "up", tech: { torso: "h" }
  };
  A3.K.attach = attach; // accessoires de poulie, aussi pour machines3d.js
})();
