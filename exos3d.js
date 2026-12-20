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
    const x = o.x ?? 1.15, z = o.z ?? 0, ups = [];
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
  // Smith machine : quatre montants orange réunis en haut, deux tiges de guidage, barre guidée verticalement
  // (suit la prise des mains, à z fixe) ; o.y : barre immobile à cette hauteur (rowing inversé)
  PROPS.smith = (c, o = {}) => {
    const F = c.F;
    const gz = k => { c.solve(k); return mid(grip(F, "L").c, grip(F, "R").c); };
    const g0 = gz(0), g1 = gz(1), zr = o.z ?? (g0.z + g1.z) / 2, xs = 0.78, xr = 0.6, H = 2.25, st = c.stat;
    const fo = c.fade(MAT.orange, "cote", v3(-1, 0, 0), [0.75, 0.95]), fo2 = c.fade(MAT.orange, "cote", v3(1, 0, 0), [0.75, 0.95]);
    for (const [s, m] of [[1, fo2], [-1, fo]]) {
      for (const dz of [-0.36, 0.36]) st.add(oval(v3(s * xs, 0.04, zr + dz), v3(s * xs, H, zr + dz), 0.07, 0.07, m));
      st.add(oval(v3(s * xs, H, zr - 0.4), v3(s * xs, H, zr + 0.4), 0.07, 0.07, m, v3(1, 0, 0)));
      st.add(oval(v3(s * xs, 0.035, zr - 0.5), v3(s * xs, 0.035, zr + 0.5), 0.1, 0.06, MAT.black, v3(1, 0, 0)));
      st.add(rod(v3(s * xr, 0.06, zr), v3(s * xr, H - 0.04, zr), 0.014, MAT.steel));
      st.add(oval(v3(s * xr, H - 0.04, zr), v3(s * xs, H - 0.04, zr), 0.05, 0.05, m, v3(0, 1, 0)));
      st.add(oval(v3(s * xr, 0.06, zr), v3(s * xs, 0.06, zr), 0.05, 0.05, MAT.black, v3(0, 1, 0)));
    }
    st.add(oval(v3(-xs, H, zr - 0.36), v3(xs, H, zr - 0.36), 0.07, 0.07, MAT.black, v3(0, 1, 0)));
    st.add(oval(v3(-xs, H, zr + 0.36), v3(xs, H, zr + 0.36), 0.07, 0.07, MAT.black, v3(0, 1, 0)));
    const bar = new T.Group(), pm = c.fade(MAT.plate, "axe", v3(1, 0, 0));
    bar.add(rod(v3(-1.0, 0, 0), v3(1.0, 0, 0), 0.015, MAT.steel));
    for (const s of [-1, 1]) {
      const sl = box(0.06, 0.12, 0.06, MAT.black, v3(s * xr, 0, 0)); bar.add(sl);
      bar.add(box(0.03, 0.05, 0.07, MAT.black, v3(s * (xr - 0.06), -0.04, -0.04)));
      bar.add(rod(v3(s * 0.66, 0, 0), v3(s * 0.7, 0, 0), 0.03, MAT.steel));
      const d = shadow(new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.045, 32), pm)); d.rotation.z = Math.PI / 2; d.position.x = s * 0.74; d.userData.plate = true; bar.add(d);
    }
    c.dyn.add(bar);
    return () => {
      const y = o.y ?? mid(grip(F, "L").c, grip(F, "R").c).y;
      bar.position.set(0, y, zr);
    };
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
  // machine d'assistance (tractions, dips) : tour orange derrière, coussin pour les genoux qui suit les genoux
  PROPS.assist = (c, o = {}) => {
    const zt = o.zt ?? -0.62, st = c.stat, F = c.F;
    st.add(tower(0, zt, 2.3, Math.PI, { o: c.fade(MAT.orange, "dos"), k: c.fade(MAT.black, "dos"), s: c.fade(MAT.stack, "dos"), g: c.fade(MAT.panel, "dos"), y: c.fade(MAT.knob, "dos") }));
    const k = MAT.black, yT = 2.22;
    for (const s of [-1, 1]) {
      st.add(oval(v3(s * 0.42, 0.04, zt + 0.12), v3(s * 0.42, yT, zt + 0.12), 0.08, 0.08, k));
      st.add(oval(v3(s * 0.42, yT, zt + 0.12), v3(s * 0.42, yT, zt + 0.62), 0.07, 0.07, k, v3(1, 0, 0)));
      st.add(rod(v3(s * 0.42, yT, zt + 0.62), v3(s * 0.62, yT - 0.06, zt + 0.66), 0.017, MAT.rubber));
      st.add(oval(v3(s * 0.42, 1.25, zt + 0.12), v3(s * 0.26, 1.25, zt + 0.7), 0.06, 0.06, k, v3(1, 0, 0)));
      st.add(rod(v3(s * 0.26, 1.25, zt + 0.55), v3(s * 0.26, 1.25, zt + 0.78), 0.018, MAT.rubber));
      st.add(oval(v3(s * 0.42, 0.035, zt - 0.2), v3(s * 0.42, 0.035, zt + 0.95), 0.1, 0.06, k, v3(1, 0, 0)));
      st.add(box(0.1, 0.03, 0.2, k, v3(s * 0.2, 0.3, zt + 0.7)));
    }
    st.add(oval(v3(-0.42, yT, zt + 0.12), v3(0.42, yT, zt + 0.12), 0.07, 0.07, k, v3(0, 1, 0)));
    // coussin des genoux sur son bras mobile
    const pad = cushion(0.42, 0.09, 0.3, v3(), 0, MAT.pad, 0.035), arm = Rod(0.04, MAT.black);
    c.dyn.add(pad, arm);
    return () => {
      const kn = mid(F.P("shin.L"), F.P("shin.R")), y = kn.y - 0.09;
      pad.position.set(0, y - 0.045, kn.z - 0.08);
      arm.set(v3(0, y - 0.09, kn.z - 0.08), v3(0, y - 0.09, zt + 0.18));
    };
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

  // ---------- poulies ----------
  const STAG = { lL: { z: 0.2, st: 0.12 }, lR: { z: -0.2, st: 0.12, toe: 12 } }; // pieds décalés
  X["ecarte-poulie"] = {
    fam: "stand",
    A: { ...STAG, lean: 14, ptilt: 8, a: { r: [104, -18, 0.5], e: [0.2, -0.3, -1], p: [0, 0.1, 1], grip: "handle", shrug: 0.6 } },
    B: { ...STAG, lean: 14, ptilt: 8, a: { r: [52, 82, 0.48, -0.13], e: [0.6, -0.3, -1], p: [-1, -0.2, 0.2], grip: "handle", shrug: 0.3, prot: 1 } },
    props: [["crossover", { y: 1.95, z: -0.15 }]], view: "34",
    tech: { mark: { at: "nombril", txt: "Rapprochez les mains devant le bas du ventre", short: "Bas du ventre", span: 0.35 } }
  };
  X["ecarte-poulie-mi"] = {
    fam: "stand",
    A: { ...STAG, lean: 6, a: { r: [90, -14, 0.5], e: [0.2, -0.4, -1], p: [0, 0, 1], grip: "handle", shrug: 0.5 } },
    B: { ...STAG, lean: 6, a: { r: [86, 84, 0.48, -0.13], e: [0.6, -0.5, -1], p: [-1, 0, 0.2], grip: "handle", shrug: 0.4, prot: 1 } },
    props: [["crossover", { y: 1.35, z: -0.15 }]], view: "34",
    tech: { mark: { at: "pec-mil", txt: "Poulies et mains à hauteur du milieu des pectoraux", short: "Milieu des pectoraux", span: 0.5 } }
  };
  X["ecarte-poulie-basse"] = {
    fam: "stand",
    A: { ...STAG, lean: 4, a: { r: [32, 0, 0.5], e: [0.3, -0.3, -1], p: [0, 0.4, 1], grip: "handle", shrug: 0.3 } },
    B: { ...STAG, lean: 4, a: { r: [104, 82, 0.48, -0.13], e: [0.6, -0.6, -0.5], p: [-1, 0.3, 0.2], grip: "handle", shrug: 0.7, prot: 1 } },
    props: [["crossover", { y: 0.3, z: -0.15 }]], view: "34",
    tech: { mark: { at: "pec-haut", txt: "Mains rapprochées à hauteur du haut des pectoraux", short: "Haut des pectoraux", span: 0.5 } }
  };
  // oiseau : câbles croisés, bras ouverts à l'horizontale
  X["oiseau-poulie"] = {
    fam: "stand",
    A: { st: 0.15, a: { r: [88, 84, 0.47, -0.36], e: [0.2, 1, -0.4], p: [0, -1, 0], grip: "fist", shrug: 0.4, prot: 1 } },
    B: { st: 0.15, a: { r: [86, -6, 0.52], e: [0, 1, -0.6], p: [0, -1, 0.2], grip: "fist", shrug: 0.4, prot: 0 } },
    props: [["crossover", { y: 1.55, z: 0.25, cross: true, att: "ball" }]], view: "dos", views: "dos34",
    tech: { mark: { at: "epaules", txt: "Bras ouverts à hauteur des épaules", short: "Hauteur des épaules", span: 0.6 } }
  };
  // double biceps aux poulies hautes : bras à l'horizontale et immobiles, avant-bras vers les tempes
  X["curl-poulie-haute"] = {
    fam: "stand",
    A: { st: 0.15, a: { c: [6, 1, 0.08, 0.02, 0, 1, 0.1], e: [0, -1, -0.3], p: "sup", grip: "handle", shrug: 0.7 } },
    B: { st: 0.15, a: { c: [118, 1, 0.08, 0.02, 0, 1, 0.1], e: [0, -1, -0.3], p: "sup", grip: "handle", shrug: 0.7 } },
    props: [["crossover", { y: 1.95, z: 0, bar: true }]], view: "face",
    tech: { flare: "L" }
  };
  // poulie devant le pratiquant (tour face à lui)
  const FRONT = (y, att, z = 0.72) => ["pulley", { at: [0, z], y, att, fade: ["face"] }];
  X["ext-poulie"] = {
    fam: "stand",
    A: { st: 0.13, lean: 8, ptilt: 4, a: { c: [98, 0.05, -1, 0.14], e: [0.05, -0.1, -1], p: "pro", grip: "bar", shrug: 0.3 } },
    B: { st: 0.13, lean: 8, ptilt: 4, a: { c: [6, 0.05, -1, 0.1], e: [0.05, -0.1, -1], p: "pro", grip: "bar", shrug: 0.3 } },
    props: [FRONT(2.0, "bar", 0.62)], view: "profil", views: "dos34", tech: { flare: "L" }
  };
  X["ext-corde"] = {
    fam: "stand",
    A: { st: 0.13, lean: 8, ptilt: 4, a: { c: [100, 0.04, -1, 0.14], e: [0.05, -0.1, -1], p: [-1, 0, 0], grip: "handle", shrug: 0.3 } },
    B: { st: 0.13, lean: 8, ptilt: 4, a: { c: [4, 0.07, -1, 0.1, 0.4, 0, 1], e: [0.05, -0.1, -1], p: [-0.7, 0, -0.7], grip: "handle", shrug: 0.3 } },
    props: [FRONT(2.0, "rope", 0.62)], view: "profil", views: "dos34", tech: { flare: "L" }
  };
  X["curl-poulie"] = {
    fam: "stand",
    A: { st: 0.13, a: { c: [10, 0.06, -1, 0.06], e: [0.05, -0.1, -1], p: "sup", grip: "bar" } },
    B: { st: 0.13, a: { c: [130, 0.05, -1, 0.18], e: [0.05, -0.1, -1], p: "sup", grip: "bar", shrug: 0 } },
    props: [FRONT(0.18, "bar", 0.62)], view: "profil", tech: { flare: "L" }
  };
  // tirage bras tendus : le mouvement vient de l'épaule
  X["tirage-bras-tendus"] = {
    fam: "stand",
    A: { st: 0.14, sq: 0.04, bk: 0.08, lean: 24, ptilt: 16, a: { r: [150, 90, 0.52, -0.02], e: [0.3, 0.2, -1], p: "pro", grip: "bar", shrug: 1 } },
    B: { st: 0.14, sq: 0.04, bk: 0.08, lean: 24, ptilt: 16, a: { r: [16, 90, 0.52, -0.02], e: [0.3, 0.2, -1], p: "pro", grip: "bar", shrug: 0.3 } },
    props: [FRONT(2.05, "bar", 0.78)], view: "profil", views: "dos34", tech: { torso: "v" }
  };
  // face pull : corde à hauteur du visage, coudes hauts et écartés
  X["face-pull"] = {
    fam: "stand",
    A: { ...STAG, lean: -4, a: { h: [-0.1, 0.1, 0.5], e: [0.8, 0.2, -0.3], p: [-1, 0, 0], grip: "handle", shrug: 0.6, prot: 1 } },
    B: { ...STAG, lean: -4, a: { h: [0.1, 0.17, 0.03], e: [1, 0.15, -0.6], p: [-0.3, 0, 1], grip: "handle", shrug: 0.6, prot: 0 } },
    props: [FRONT(1.72, "rope", 0.95)], view: "34", views: "dos34",
    tech: { mark: { at: "yeux", txt: "Corde tirée vers le visage, poulie à hauteur des yeux", short: "Hauteur des yeux", span: 0.4 }, flare: "L" }
  };
  // extension au-dessus de la tête : dos à la poulie, buste penché, corde derrière la tête
  X["ext-poulie-nuque"] = {
    fam: "stand",
    A: { ...STAG, lean: 34, ptilt: 24, sq: 0.04, nod: -18, a: { c: [-138, -0.12, 0.92, 0.32], e: [0.15, 0.4, 1], p: [-1, 0, 0], grip: "handle", shrug: 0.7 } },
    B: { ...STAG, lean: 34, ptilt: 24, sq: 0.04, nod: -18, a: { c: [-6, -0.12, 0.92, 0.32], e: [0.15, 0.4, 1], p: [-1, 0, 0], grip: "handle", shrug: 0.7 } },
    props: [["pulley", { at: [0, -0.75], y: 1.65, att: "rope", fade: ["dos"] }]], view: "profil"
  };
  // élévation latérale à la poulie basse : bras droit, câble venant de la gauche
  X["elev-lat-poulie"] = {
    fam: "stand",
    A: { st: 0.13, roll: 4, aR: { r: [14, 96, 0.53, -0.12], e: [0.3, -0.1, -1], p: [-1, 0, 0.2], grip: "handle", shrug: 0.4 }, aL: { W: [0.5, 1.05, 0.15], e: [0.3, -1, 0], p: [0, 0, 1], grip: "handle" } },
    B: { st: 0.13, roll: 4, aR: { r: [86, 18, 0.53], e: [0, 0.35, -1], p: [0, -1, 0.2], grip: "handle", shrug: 0.8 }, aL: { W: [0.5, 1.05, 0.15], e: [0.3, -1, 0], p: [0, 0, 1], grip: "handle" } },
    props: [["pulley", { at: [0.82, 0.1], y: 0.18, att: "handle", S: "R", fade: ["cote", v3(1, 0, 0)] }]], view: "face",
    tech: { flare: "R", mark: { at: "epaules", txt: "Montez la main jusqu'à la hauteur de l'épaule", short: "Hauteur des épaules", span: 0.8 } }
  };
  // crunch à genoux : corde tenue de part et d'autre de la tête, le buste s'enroule
  const KNEE2 = { at: [0, -0.39, 0], l: { A: [0.12, 0.075, -0.44], fq: [165, 0, 0], kp: [0, -1, 0.4] } };
  X["crunch-poulie"] = {
    fam: "stand",
    A: { ...KNEE2, lean: 22, ptilt: 6, nod: 10, a: { h: [-0.1, 0.16, 0.2], e: [0.3, -1, 0.6], p: [-1, 0, 0], d: [0, 1, 0], grip: "handle", shrug: 0.5 } },
    B: { ...KNEE2, lean: 82, ptilt: 16, nod: 18, a: { h: [-0.1, 0.16, 0.2], e: [0.3, -1, 0.6], p: [-1, 0, 0], d: [0, 1, 0], grip: "handle", shrug: 0.5 } },
    props: [["mat", { z: -0.1, L: 1.0 }], FRONT(2.0, "rope", 0.66)], view: "profil", tech: { torso: "v" }
  };
  // bûcheron : de la poulie haute à droite vers la hanche gauche, en tournant le buste
  X.bucheron = {
    fam: "stand",
    A: { st: 0.2, toe: 14, twist: -32, ptwist: -12, hturn: -8, aL: { world: [-0.42, 1.62, 0.32], e: [0.5, -1, 0.3], p: [0, 0, -1], grip: "handle", shrug: 1 }, aR: { world: [-0.48, 1.6, 0.26], e: [-0.5, -1, -0.3], p: [0, 0, 1], grip: "handle", shrug: 1 } },
    B: { st: 0.2, toe: 14, twist: 36, ptwist: 14, hturn: 10, sq: 0.06, aL: { world: [0.34, 0.86, 0.3], e: [0.5, -1, 0.3], p: [0, 0, -1], grip: "handle", shrug: 0.5 }, aR: { world: [0.27, 0.85, 0.33], e: [-0.5, -1, -0.3], p: [0, 0, 1], grip: "handle", shrug: 0.5 } },
    props: [["pulley", { at: [-0.95, 0.15], y: 2.0, att: "handle", S: "L", fade: ["cote", v3(-1, 0, 0)] }]], view: "face"
  };
  // kickback fessier : sangle à la cheville droite, mains sur la tour
  X["kickback-poulie"] = {
    fam: "stand",
    A: { lean: 22, ptilt: 12, sq: 0.03, lL: { st: 0.1, ko: 1 }, lR: { A: [0.1, 0.13, 0.08], fq: [10, 0, 0], kp: [0, 0, 1] }, a: { W: [0.17, 1.2, 0.52], e: [0.3, -1, -0.3], p: [0, 0, 1], grip: "handle" } },
    B: { lean: 28, ptilt: 16, sq: 0.03, lL: { st: 0.1, ko: 1 }, lR: { A: [0.1, 0.5, -0.6], fq: [40, 0, 0], kp: [0, -0.3, 1] }, a: { W: [0.17, 1.2, 0.52], e: [0.3, -1, -0.3], p: [0, 0, 1], grip: "handle" } },
    props: [["pulley", { at: [0, 0.78], y: 0.15, att: "strap", S: "R", fade: ["face"] }]], view: "profil", tech: { torso: "v" }
  };

  X["tirage-horizontal"] = {
    fam: "seat",
    A: { sh: 0.43, fz: 0.74, fy: 0.2, fp: -32, st: 0.14, lean: 20, ptilt: 16, nod: -10, a: { h: [-0.12, -0.08, 0.52], e: [0.25, -0.3, -1], p: [-1, 0, 0], grip: "handle", shrug: 0.4, prot: 1 } },
    B: { sh: 0.43, fz: 0.74, fy: 0.2, fp: -32, st: 0.14, lean: -6, ptilt: -4, a: { h: [-0.1, -0.33, 0.13], e: [0.25, -0.3, -1], p: [-1, 0, 0], grip: "handle", shrug: 0.2, prot: 0 } },
    props: [["rowcable"]], view: "profil", views: "dos34",
    tech: { torso: "v", push: "b", pull: true }
  };
  X["tirage-serre"] = {
    fam: "seat",
    A: { sh: 0.47, lean: -6, fz: 0.3, nod: -12, a: { h: [-0.13, 0.5, 0.12], e: [0.6, 0, -0.2], p: [-1, 0, 0], grip: "handle", shrug: 1 } },
    B: { sh: 0.47, lean: -16, fz: 0.3, nod: -6, a: { h: [-0.12, -0.12, 0.17], e: [0.2, -1, -0.6], p: [-1, 0, 0], grip: "handle", shrug: 0, prot: 0 } },
    props: [["seatM", 0, true], ["pulldown", { handle: (c, P) => attach(c, "vbar", P) }]], view: "34", views: "dos34",
    tech: { mark: { at: "pec-haut", txt: "Tirez le triangle jusqu'au haut de la poitrine", short: "Haut de la poitrine", tick: true }, push: "h", pull: true }
  };
  // Smith machine : trajectoire verticale guidée
  X["dc-smith"] = {
    fam: "lie",
    A: { ...LIE, a: { h: [0.17, -0.08, 0.13], e: [0.8, -0.55, -0.45], p: [0, -1, 0.25], grip: "bar", shrug: 0, prot: 0 } },
    B: { ...LIE, a: { h: [0.16, -0.08, 0.5], e: [1, -0.35, -0.2], p: [0, -1, 0.25], grip: "bar", shrug: 0, prot: 0.6 } },
    props: [["benchA", { flat: true }], ["smith"]], view: "34",
    tech: { mark: { at: "pec-bas", txt: "Placez le banc pour que la barre arrive sur le bas des pectoraux", short: "Bas des pectoraux", tick: true }, flare: "L", flareK: 0.35 }
  };
  X["di-smith"] = {
    fam: "seat",
    A: { ...INC, a: { h: [0.17, -0.05, 0.14], e: [0.8, -0.6, -0.45], p: [0, -1, 0.3], grip: "bar", shrug: 0, prot: 0 } },
    B: { ...INC, a: { h: [0.16, 0.26, 0.5], e: [1, -0.35, -0.2], p: [0, -1, 0.3], grip: "bar", shrug: 0, prot: 0.6 } },
    props: [["benchA"], ["smith"]], view: "34",
    tech: { mark: { at: "pec-haut", txt: "La barre arrive sur le haut des pectoraux", short: "Haut des pectoraux", tick: true }, flare: "L", flareK: 0.35 }
  };
  X["dev-smith"] = {
    fam: "seat",
    A: { ...UPR, nod: -6, a: { h: [0.17, 0.06, 0.17], e: [0.7, -1, 0.3], p: [0, 0.1, 1], d: [0, 1, -0.2], grip: "bar", shrug: 0.5 } },
    B: { ...UPR, a: { h: [0.16, 0.53, 0.24], e: [1, -0.2, 0.2], p: [0, 0.1, 1], d: [0, 1, 0], grip: "bar", shrug: 1 } },
    props: [["benchA", { L: 0.78 }], ["smith"]], view: "34",
    tech: { mark: { at: "menton", txt: "Placez le banc pour que la barre descende juste devant le menton", short: "Menton", tick: true } }
  };
  X["squat-smith"] = {
    fam: "stand",
    A: { st: 0.2, toe: 14, lL: { z: 0.16 }, lR: { z: 0.16 }, a: { h: [0.16, 0.02, -0.12], e: [0.2, -1, -0.6], p: [0, -0.2, 1], grip: "bar", shrug: 0, prot: 0 } },
    B: { st: 0.2, toe: 14, lL: { z: 0.16 }, lR: { z: 0.16 }, sq: 0.42, bk: 0.22, lean: 24, ptilt: 22, nod: -16, a: { h: [0.16, 0.02, -0.12], e: [0.2, -1, -0.6], p: [0, -0.2, 1], grip: "bar", shrug: 0, prot: 0 } },
    props: [["smith"]], view: "34", views: "up",
    tech: { knee: true, torso: "v" }
  };
  // rowing inversé sous la barre de la Smith : corps gainé, pivot aux talons
  X["tractions-australiennes"] = {
    fam: "lie",
    A: { inc: 15.5, bh: 0.21, pz: 0.18, nod: -10, l: { A: [0.12, 0.085, 1.06], fq: [-62, 0, 4], kp: [0, 1, 0] }, a: { W: [0.3, 0.93, -0.02], e: [0.6, -0.3, 0], wf: true, p: [0, 0, -1], d: [0, 1, 0], grip: "bar", shrug: 0.6 } },
    B: { inc: 30.5, bh: 0.43, pz: 0.27, nod: -10, l: { A: [0.12, 0.085, 1.06], fq: [-62, 0, 4], kp: [0, 1, 0] }, a: { W: [0.3, 0.93, -0.02], e: [0.6, -0.3, 0], wf: true, p: [0, 0, -1], d: [0, 1, 0], grip: "bar", shrug: 0.2, prot: 0 } },
    props: [["smith", { y: 1.0, z: -0.02 }]], view: "profil", views: "up",
    tech: { torso: "h", flare: "L" }
  };

  // ---------- pompes et gainage : à plat ventre (lie, inc proche de 180 : tête vers +z) ----------
  // corps gainé de la cheville (z = -0.6, y = 0.12) aux épaules ; mains au sol sous les épaules
  const TOES = { A: [0.1, 0.12, -0.6], fq: [72, 0, 0], toe2: 62, kp: [0, -1, 0] };
  const pushA = { inc: 157.15, bh: 0.36, pz: 0.242, nod: 8, l: TOES };
  const pushB = { inc: 175.7, bh: 0.074, pz: 0.311, nod: 8, l: TOES };
  const HANDF = { e: [0.5, 0.5, -0.7], wf: true, p: [0, -1, 0], d: [0, 0, 1], grip: "flat", shrug: 0.3 };
  X.pompes = {
    fam: "lie",
    A: { ...pushA, a: { W: [0.27, 0.05, 0.69], ...HANDF, prot: 1 } },
    B: { ...pushB, a: { W: [0.27, 0.05, 0.69], ...HANDF, prot: 0 } },
    props: [["mat", { z: 0.1 }]], view: "profil", views: "up",
    tech: { flare: "L", mark: { at: "pec-mil", txt: "Mains au sol à hauteur du milieu des pectoraux", short: "Milieu des pectoraux", tick: true } }
  };
  X["pompes-serrees"] = {
    fam: "lie",
    A: { ...pushA, a: { W: [0.13, 0.05, 0.67], ...HANDF, e: [0.2, 0.3, -1], prot: 1 } },
    B: { ...pushB, a: { W: [0.13, 0.05, 0.67], ...HANDF, e: [0.2, 0.3, -1], prot: 0 } },
    props: [["mat", { z: 0.1 }]], view: "profil", views: "up", tech: { flare: "L" }
  };
  // pieds sur le banc : chevilles à 0.56 m
  const TOESB = { A: [0.1, 0.56, -0.6], fq: [80, 0, 0], toe2: 60, kp: [0, -1, 0] };
  X["pompes-surelevees"] = {
    fam: "lie",
    A: { inc: 175.34, bh: 0.517, pz: 0.3075, nod: 6, l: TOESB, a: { W: [0.26, 0.05, 0.74], ...HANDF, prot: 1 } },
    B: { inc: 192.5, bh: 0.249, pz: 0.284, nod: 0, l: TOESB, a: { W: [0.26, 0.05, 0.74], ...HANDF, prot: 0 } },
    props: [["fbench", { z: -0.62, rot: 90 }]], view: "profil", views: "up", tech: { flare: "L" }
  };
  // gainage : sur les avant-bras, immobile
  X.gainage = {
    fam: "lie",
    A: { inc: 171.7, bh: 0.177, pz: 0.31, nod: 4, l: TOES, a: { W: [0.12, 0.07, 0.98], e: [0.1, -1, -0.2], wf: true, p: [-0.5, -0.8, 0], d: [0, 0, 1], grip: "fist", shrug: 0.3, prot: 0.5 } },
    props: [["mat", { z: 0.15 }]], view: "profil", views: "up",
    tech: { torso: "h" }
  };
  // gainage latéral : sur l'avant-bras droit, corps de profil, pieds l'un sur l'autre
  X["gainage-lateral"] = {
    fam: "lie",
    A: { inc: 17.4, yaw: -90, bh: 0.2705, pz: 0.124, nod: 0,
      lL: { A: [0, 0.16, 0.99], fq: [0, -90, -90], kp: [-1, 0, 0] }, lR: { A: [0, 0.07, 0.98], fq: [0, 90, 90], kp: [1, 0, 0] },
      aR: { W: [0.3, 0.045, -0.39], e: [-1, -1, 0], wf: true, p: [0, -1, 0], d: [1, 0, 0], grip: "fist", shrug: 0.3, prot: 0.5 },
      aL: { W: [-0.02, 0.62, 0.04], e: [1, 0.4, -0.3], wf: true, p: [0, -1, 0], d: [-1, 0, 0.3], grip: "flat", shrug: 0.5 } },
    props: [["mat", { z: 0.3 }]], view: "face",
    views: [["face", "Face", 90, 6], ["34", "3/4", 125, 18], ["dessus", "Dessus", 90, 70], ["dos", "Dos", -90, 8]],
    tech: { torso: "h" }
  };
  // ---------- au sol, sur le dos ----------
  const FLOOR = { bh: 0, pz: 0.2, st: 0.14, fz: 0.76 };
  const TEMPES = { h: [-0.13, 0.17, 0.0], e: [1, 0.2, -0.3], p: [-1, 0, 0], d: [0, 1, 0.2], grip: "relax", shrug: 0.6 };
  X.crunch = {
    fam: "lie",
    A: { ...FLOOR, nod: 8, a: TEMPES },
    B: { ...FLOOR, lean: 28, nod: 12, a: TEMPES },
    props: [["mat", { z: -0.05 }]], view: "profil", views: "up", tech: { torso: "h" }
  };
  X["crunch-inverse"] = {
    fam: "lie",
    A: { bh: 0, pz: 0.2, nod: 4, l: { A: [0.1, 0.54, 0.62], fq: [-40, 0, 0], kp: [0, 1, 0.2] }, a: { W: [0.26, 0.04, 0.15], e: [0.5, 1, 0], wf: true, p: [0, -1, 0], d: [0, 0, 1], grip: "flat" } },
    B: { bh: 0.02, pz: 0.16, ptilt: 34, nod: 8, l: { A: [0.1, 0.84, 0.18], fq: [-10, 0, 0], kp: [0, 0.6, -0.8] }, a: { W: [0.26, 0.04, 0.15], e: [0.5, 1, 0], wf: true, p: [0, -1, 0], d: [0, 0, 1], grip: "flat" } },
    props: [["mat", { z: -0.05 }]], view: "profil", views: "up"
  };
  X["releve-jambes-sol"] = {
    fam: "lie",
    A: { bh: 0, pz: 0.2, nod: 6, l: { A: [0.09, 0.2, 1.1], fq: [-90, 0, 0], kp: [0, 1, 0] }, a: { W: [0.26, 0.04, 0.15], e: [0.5, 1, 0], wf: true, p: [0, -1, 0], d: [0, 0, 1], grip: "flat" } },
    M: { bh: 0, pz: 0.2, nod: 6, ptilt: 6, l: { A: [0.09, 0.76, 0.85], fq: [-135, 0, 0], kp: [0, 1, 0] }, a: { W: [0.26, 0.04, 0.15], e: [0.5, 1, 0], wf: true, p: [0, -1, 0], d: [0, 0, 1], grip: "flat" } },
    B: { bh: 0, pz: 0.2, nod: 6, ptilt: 12, l: { A: [0.09, 1.02, 0.3], fq: [-180, 0, 0], kp: [0, 1, 0] }, a: { W: [0.26, 0.04, 0.15], e: [0.5, 1, 0], wf: true, p: [0, -1, 0], d: [0, 0, 1], grip: "flat" } },
    props: [["mat", { z: 0.1 }]], view: "profil", views: "up"
  };
  // pont fessier : épaules au sol, le bassin monte
  X["pont-fessier"] = {
    fam: "lie",
    A: { inc: -6, bh: 0.03, pz: 0.2, st: 0.16, fz: 0.7, nod: 6, a: { W: [0.27, 0.04, 0.26], e: [0.5, 1, 0], wf: true, p: [0, -1, 0], d: [0, 0, 1], grip: "flat" } },
    B: { inc: -26.5, bh: 0.195, pz: 0.154, st: 0.16, fz: 0.7, nod: 24, a: { W: [0.27, 0.04, 0.26], e: [0.5, 1, 0], wf: true, p: [0, -1, 0], d: [0, 0, 1], grip: "flat" } },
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
    A: { inc: 180, bh: 0.0, pz: 0.0, nod: 0, l: { A: [0.1, 0.08, -0.88], fq: [170, 0, 0], kp: [0, -1, 0] }, a: { W: [0.22, 0.08, 1.12], e: [0.3, 1, 0], wf: true, p: [0, -1, 0], d: [0, 0, 1], grip: "flat", shrug: 1 } },
    B: { inc: 180, bh: 0.0, pz: 0.0, lean: -14, ptilt: 4, nod: -4, l: { A: [0.1, 0.26, -0.86], fq: [170, 0, 0], kp: [0, -1, 0] }, a: { W: [0.22, 0.34, 1.06], e: [0.3, 1, 0], wf: true, p: [0, -1, 0], d: [0, 0, 1], grip: "flat", shrug: 1 } },
    props: [["mat", { z: 0.1, L: 2.2 }]], view: "profil", views: "up"
  };
  // roue abdominale : à genoux, on déroule jusqu'à l'horizontale
  const KNW = { l: { A: [0.12, 0.075, -0.44], fq: [165, 0, 0], kp: [0, -1, 0.3] } };
  X.roue = {
    fam: "stand",
    A: { ...KNW, at: [0, -0.466, 0.08], lean: 62, ptilt: 22, nod: -10, a: { W: [0.13, 0.17, 0.52], e: [0.3, 0.3, -1], wf: true, p: [0, -0.3, -1], d: [0, -1, 0.2], grip: "bar", shrug: 0.5 } },
    M: { ...KNW, at: [0, -0.56, 0.24], lean: 76, ptilt: 52, nod: -10, a: { W: [0.13, 0.17, 0.92], e: [0.3, 0.3, -1], wf: true, p: [0, -0.3, -1], d: [0, -1, 0.4], grip: "bar", shrug: 0.8 } },
    B: { ...KNW, at: [0, -0.651, 0.37], lean: 84, ptilt: 70, nod: -12, a: { W: [0.13, 0.17, 1.28], e: [0.3, 0.3, -1], wf: true, p: [0, -0.3, -1], d: [0, -1, 0.7], grip: "bar", shrug: 1 } },
    props: [["mat", { z: 0.3, L: 2.0 }], ["wheel"]], view: "profil", tech: { torso: "h" }
  };

  // ---------- suspendu ou en appui : tour multifonction (barre de traction, chaise romaine), barres parallèles ----------
  const TB = [0.43, 2.28]; // barre de traction de la tour : z, hauteur
  const dangle = (y, z, o = {}) => ({ A: [0.08, y, z], fq: [35, 0, 0], kp: [0, 0, 1], ...o });
  const PRON = { e: [1, -0.6, -0.2], wf: true, p: [0, 0, 1], d: [0, 1, 0], grip: "bar" };
  X.tractions = {
    fam: "stand",
    A: { at: [0, 0.17, 0.38], nod: -4, l: dangle(0.255, 0.46), a: { G: [0.4, TB[1], TB[0]], ...PRON, shrug: 0.7 } },
    B: { at: [0, 0.66, 0.38], lean: -12, ptilt: -4, nod: -10, l: dangle(0.745, 0.47), a: { G: [0.4, TB[1], TB[0]], ...PRON, e: [1, -0.6, 0], shrug: 0.3, prot: 0 } },
    props: [["vkr", { fade: ["dos"] }]], view: "34", views: "up",
    tech: { flare: "L", torso: "v" }
  };
  const SUPI = { e: [0.2, -1, 0.3], wf: true, p: [0, 0, -1], d: [0, 1, 0], grip: "bar" };
  X["tractions-supination"] = {
    fam: "stand",
    A: { at: [0, 0.19, 0.4], nod: -4, l: dangle(0.275, 0.48), a: { G: [0.23, TB[1], TB[0]], ...SUPI, shrug: 0.7 } },
    B: { at: [0, 0.68, 0.38], lean: -10, ptilt: -4, nod: -10, l: dangle(0.765, 0.47), a: { G: [0.23, TB[1], TB[0]], ...SUPI, shrug: 0.3, prot: 0 } },
    props: [["vkr", { fade: ["dos"] }]], view: "34", views: "up",
    tech: { mark: { at: "menton", txt: "Montez jusqu'à passer le menton au-dessus de la barre", short: "Menton", tick: true }, torso: "v" }
  };
  // relevé de genoux suspendu à la barre
  X["releve-jambes"] = {
    fam: "stand",
    A: { at: [0, 0.17, 0.38], nod: -4, l: dangle(0.255, 0.46), a: { G: [0.4, TB[1], TB[0]], ...PRON, shrug: 0.8 } },
    B: { at: [0, 0.17, 0.38], lean: 4, ptilt: -26, nod: 6, l: dangle(0.78, 0.9, { fq: [30, 0, 0], kp: [0, 0.2, 1] }), a: { G: [0.4, TB[1], TB[0]], ...PRON, shrug: 0.8 } },
    props: [["vkr", { fade: ["dos"] }]], view: "profil", views: "up", tech: { torso: "v" }
  };
  // chaise romaine : avant-bras sur les appuis, dos contre le dossier
  const VKRA = { G: [0.27, 1.29, 0.17], e: [0, -1, -0.5], wf: true, p: [-1, 0, 0], d: [0, 0, 1], grip: "handle", shrug: 0.4 };
  X["releve-genoux-chaise"] = {
    fam: "stand",
    A: { at: [0, 0.164, -0.17], nod: 0, l: dangle(0.25, -0.1), a: VKRA },
    B: { at: [0, 0.164, -0.17], lean: 6, ptilt: -25, nod: 8, l: dangle(0.82, 0.38, { fq: [30, 0, 0], kp: [0, 0.2, 1] }), a: VKRA },
    props: [["vkr", { fade: ["dos"] }]], view: "profil", views: "up", tech: { torso: "v" }
  };
  // dips aux barres parallèles : prise neutre, poignet au-dessus de la barre
  const DIPG = { G: [0.27, 1.22, 0], wf: true, p: [-1, 0, 0], d: [0, -1, 0], grip: "handle" };
  X.dips = {
    fam: "stand",
    A: { at: [0, 0.42, -0.194], lean: 25, ptilt: 10, nod: 8, l: dangle(0.91, -0.58, { fq: [40, 0, 0], kp: [0, -0.3, 1] }), a: { ...DIPG, e: [0.4, 0, -1], shrug: 0, prot: 0.3 } },
    B: { at: [0, 0.229, -0.096], lean: 40, ptilt: 18, nod: 12, l: dangle(0.72, -0.48, { fq: [40, 0, 0], kp: [0, -0.3, 1] }), a: { ...DIPG, e: [0.4, 0, -1], shrug: 0.3, prot: 0 } },
    props: [["dipbars"]], view: "profil", views: "up",
    tech: { torso: "v", flare: "L" }
  };
  X["dips-triceps"] = {
    fam: "stand",
    A: { at: [0, 0.378, -0.035], lean: 5, nod: 2, l: dangle(0.6, -0.3, { fq: [40, 0, 0], kp: [0, -0.3, 1] }), a: { ...DIPG, e: [0.15, 0, -1], shrug: 0, prot: 0.3 } },
    B: { at: [0, 0.126, 0.074], lean: 10, ptilt: 4, nod: 4, l: dangle(0.35, -0.2, { fq: [40, 0, 0], kp: [0, -0.3, 1] }), a: { ...DIPG, e: [0.15, 0, -1], shrug: 0.3, prot: 0 } },
    props: [["dipbars"]], view: "profil", views: "up",
    tech: { torso: "v", flare: "L" }
  };
  // machine d'assistance : à genoux sur l'appui
  const kneel = (y, z) => ({ A: [0.1, y, z], fq: [70, 0, 0], kp: [0, -0.2, 1] });
  X["tractions-assistees"] = {
    fam: "stand",
    A: { at: [0, 0.155, -0.03], nod: -4, l: kneel(0.65, -0.46), a: { G: [0.52, 2.19, 0.02], ...PRON, shrug: 0.7 } },
    B: { at: [0, 0.6, -0.03], lean: -10, nod: -10, l: kneel(1.095, -0.46), a: { G: [0.52, 2.19, 0.02], ...PRON, e: [1, -0.6, 0], shrug: 0.3, prot: 0 } },
    props: [["assist"]], view: "34", views: "up",
    tech: { flare: "L", torso: "v" }
  };
  X["dips-assistes"] = {
    fam: "stand",
    A: { at: [0, 0.422, -0.066], lean: 15, ptilt: 6, nod: 6, l: kneel(0.93, -0.51), a: { ...DIPG, G: [0.26, 1.25, 0.05], e: [0.35, 0, -1], shrug: 0, prot: 0.3 } },
    B: { at: [0, 0.212, 0.036], lean: 30, ptilt: 14, nod: 10, l: kneel(0.72, -0.41), a: { ...DIPG, G: [0.26, 1.25, 0.05], e: [0.35, 0, -1], shrug: 0.3, prot: 0 } },
    props: [["assist"]], view: "profil", views: "up",
    tech: { torso: "v", flare: "L" }
  };

  // =====================================================================================================
  // ---------- machines guidées (salles Basic-Fit) : tours de charge orange, cadres et bras noirs ----------
  const fadeSet = (c, mode, axis, lim) => ({ o: c.fade(MAT.orange, mode, axis, lim), k: c.fade(MAT.black, mode, axis, lim), s: c.fade(MAT.stack, mode, axis, lim), g: c.fade(MAT.panel, mode, axis, lim), y: c.fade(MAT.knob, mode, axis, lim) });
  const chestAxes = F => { const q = F.Qw[F.ix.spine02], up = v3(0, 1, 0).applyQuaternion(q), fw = v3(0, 0, 1).applyQuaternion(q); return { ax: v3(0, up.y, up.z).normalize(), nrm: v3(0, fw.y, fw.z).normalize() }; };
  // coussin orienté : centre, axe de la longueur (L), normale de l'épaisseur (th)
  function padAt(w, L, th, center, along, normal, mat = MAT.pad, r = 0.035) {
    const m = cushion(w, L, th, center, 0, mat, r), y = along.clone().normalize(), z = normal.clone().sub(y.clone().multiplyScalar(normal.dot(y))).normalize();
    m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(y.clone().cross(z), y, z));
    return m;
  }
  const hub = (pos, axis, r = 0.06, t = 0.09, mat = MAT.black) => { const m = shadow(new T.Mesh(new T.CylinderGeometry(r, r, t, 24), mat)); m.position.copy(pos); m.quaternion.setFromUnitVectors(UP, axis.clone().normalize()); return m; };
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
  // tour de charge : x, z, orientation du panneau (0 = vers -z), mode d'estompage
  const stackT = (c, x, z, rot, mode, axis, h = 1.95) => c.stat.add(tower(x, z, h, rot, mode ? fadeSet(c, mode, axis) : {}));

  // développé épaules : pivots derrière le dossier, bras cintrés qui viennent tenir des poignées horizontales
  PROPS.spress = (c, o = {}) => {
    const s0 = mseat(c, { back: true, backL: 0.98 }), F = c.F, st = c.stat;
    const zP = s0.back.z - 0.16, yP = F.P("upperarm.L").y + (o.dy ?? 0.12), xP = 0.38, kB = c.fade(MAT.black, "dos");
    for (const sx of [-1, 1]) {
      st.add(oval(v3(sx * xP, 0.04, zP - 0.05), v3(sx * xP, yP + 0.1, zP - 0.05), 0.08, 0.1, kB));
      st.add(oval(v3(sx * (xP + 0.14), 0.035, zP - 0.05), v3(sx * (xP - 0.14), 0.035, zP - 0.05), 0.1, 0.06, kB, v3(0, 1, 0)));
      st.add(hub(v3(sx * (xP + 0.06), yP, zP), v3(1, 0, 0), 0.07, 0.1, kB));
      st.add(disc(0.04, 0.02, MAT.knob, v3(sx * (xP + 0.12), yP, zP)));
    }
    st.add(oval(v3(-xP, yP + 0.08, zP - 0.05), v3(xP, yP + 0.08, zP - 0.05), 0.07, 0.07, kB, v3(0, 1, 0)));
    stackT(c, 0, zP - 0.55, Math.PI, "dos");
    st.add(oval(v3(0, 1.0, zP - 0.05), v3(0, 1.0, zP - 0.4), 0.08, 0.06, kB, v3(0, 1, 0)));
    const arms = {};
    for (const S of ["L", "R"]) {
      const m = c.fade(MAT.black, "cote", v3(S === "L" ? 1 : -1, 0, 0), [0.9, 0.98]);
      arms[S] = { a: Arm(0.7, 0.03, 0, 0.1, m), g: Rod(0.02, MAT.rubber), e: Rod(0.023, MAT.white), j: Rod(0.026, m) };
      c.dyn.add(...Object.values(arms[S]));
    }
    return () => {
      for (const S of ["L", "R"]) {
        const g = grip(F, S), sx = S === "L" ? 1 : -1, A = arms[S];
        const out = g.ac.clone().multiplyScalar(g.ac.x * sx >= 0 ? 1 : -1).normalize(), at = d => g.c.clone().add(out.clone().multiplyScalar(d));
        A.g.set(at(-0.065), at(0.06)); A.e.set(at(-0.065), at(-0.085));
        const J = at(0.1); A.j.set(at(0.055), J);
        A.a.set(v3(sx * (xP + 0.1), yP, zP), J);
      }
    };
  };
  // pec deck / oiseau : pivots verticaux au-dessus des épaules, bras noirs qui descendent jusqu'aux poignées verticales ;
  // rev : assis face à l'appui de poitrine (oiseau), la tour est alors devant
  PROPS.fly = (c, o = {}) => {
    const rev = !!o.rev, s0 = mseat(c, rev ? { chest: true, chestL: 0.42 } : { back: true, backL: 0.9 }), F = c.F, st = c.stat;
    const sh = F.P("upperarm.L"), yT = sh.y + (o.dy ?? 0.5), xP = Math.abs(sh.x) * (o.kx ?? 0.95), zP = sh.z;
    const mode = rev ? "face" : "dos", kM = c.fade(MAT.black, mode);
    const zT = rev ? s0.chest.z + 0.5 : s0.back.z - 0.42;
    stackT(c, 0, zT, rev ? 0 : Math.PI, mode, null, 2.1);
    // potence : poutre de la tour aux pivots, traverse portant les deux moyeux
    st.add(oval(v3(0, yT + 0.1, zT + (rev ? -0.1 : 0.1)), v3(0, yT + 0.1, zP), 0.09, 0.07, kM, v3(0, 1, 0)));
    st.add(oval(v3(-xP - 0.05, yT + 0.1, zP), v3(xP + 0.05, yT + 0.1, zP), 0.08, 0.07, kM, v3(0, 1, 0)));
    for (const sx of [-1, 1]) st.add(hub(v3(sx * xP, yT + 0.03, zP), UP, 0.06, 0.16, kM), hub(v3(sx * xP, yT + 0.12, zP), UP, 0.035, 0.04, MAT.knob));
    const arms = {};
    for (const S of ["L", "R"]) {
      arms[S] = { h: Rod(0.032, MAT.black), v: Rod(0.03, MAT.black), k: ball(0.032, MAT.black), g: Rod(0.02, MAT.rubber), e: Rod(0.023, MAT.white) };
      c.dyn.add(...Object.values(arms[S]));
    }
    return () => {
      for (const S of ["L", "R"]) {
        const g = grip(F, S), sx = S === "L" ? 1 : -1, A = arms[S], P = v3(sx * xP, yT - 0.02, zP);
        const ax = g.ac.clone().multiplyScalar(g.ac.y >= 0 ? 1 : -1).normalize();
        const top = g.c.clone().add(ax.clone().multiplyScalar(0.085)), bot = g.c.clone().sub(ax.clone().multiplyScalar(0.075));
        A.g.set(bot, top); A.e.set(bot, bot.clone().sub(ax.clone().multiplyScalar(0.025)));
        const H = v3(top.x, P.y, top.z);
        A.v.set(top, H); A.k.position.copy(H); A.h.set(P, H);
      }
    };
  };
  // élévations latérales : appui de poitrine, pivots devant les épaules (axe avant-arrière), coussins sur le côté des coudes
  PROPS.latM = (c, o = {}) => {
    const s0 = mseat(c, { chest: true, chestL: 0.36, chestUp: -0.02 }), F = c.F, st = c.stat;
    const sh = F.P("upperarm.L"), xP = Math.abs(sh.x), yP = sh.y, zP = s0.chest.z + 0.16, kF = c.fade(MAT.black, "face");
    stackT(c, 0, zP + 0.5, 0, "face");
    st.add(oval(v3(-xP, yP, zP + 0.05), v3(xP, yP, zP + 0.05), 0.08, 0.08, kF, v3(0, 1, 0)));
    st.add(oval(v3(0, yP, zP + 0.05), v3(0, yP, zP + 0.4), 0.08, 0.07, kF, v3(0, 1, 0)));
    for (const sx of [-1, 1]) st.add(hub(v3(sx * xP, yP, zP), v3(0, 0, 1), 0.065, 0.1, kF), hub(v3(sx * xP, yP, zP - 0.055), v3(0, 0, 1), 0.035, 0.02, MAT.knob));
    const arms = {};
    for (const S of ["L", "R"]) {
      arms[S] = { pad: cushion(0.09, 0.09, 0.22, v3(), 0, MAT.pad, 0.03), r1: Rod(0.025, MAT.black), r2: Rod(0.03, MAT.black), g: Rod(0.02, MAT.rubber) };
      c.dyn.add(...Object.values(arms[S]));
    }
    return () => {
      for (const S of ["L", "R"]) {
        const sx = S === "L" ? 1 : -1, A = arms[S], s = F.P("upperarm." + S), e = F.P("forearm." + S);
        const u = e.clone().sub(s); u.z = 0; u.normalize();
        const n = v3(-u.y * sx, u.x * sx, 0); if (n.x * sx < 0) n.negate();
        const pc = e.clone().sub(u.clone().multiplyScalar(0.05)).add(n.clone().multiplyScalar(0.085));
        A.pad.position.copy(pc); A.pad.rotation.set(0, 0, Math.atan2(n.y, n.x) - Math.PI / 2);
        const f = pc.clone().add(v3(0, 0, 0.1)), Q = v3(pc.x, pc.y, zP);
        A.r1.set(f, Q); A.r2.set(Q, v3(sx * xP, yP, zP));
        const g = grip(F, S), ax = g.ac.clone().multiplyScalar(g.ac.y >= 0 ? 1 : -1);
        A.g.set(g.c.clone().sub(ax.clone().multiplyScalar(0.07)), g.c.clone().add(ax.clone().multiplyScalar(0.07)));
      }
    };
  };

  // développés à la machine : même machine que le développé convergent (bras qui pivotent en bas)
  X["chest-press"] = {
    fam: "seat",
    A: { sh: 0.45, lean: -8, fz: 0.36, st: 0.17, a: { h: [0.15, -0.2, 0.08], e: [0.72, -0.58, -0.42], p: [0, -0.1, 1], d: [0, 1, 0.15], grip: "handle", shrug: 0.2, prot: 0.3 } },
    B: { sh: 0.45, lean: -8, fz: 0.36, st: 0.17, a: { h: [0.11, -0.17, 0.47], e: [1, -0.7, -0.1], p: [0, -0.3, 1], d: [0, 1, 0.3], grip: "handle", shrug: 0.2, prot: 1 } },
    props: [["press"]], view: "34", views: "gauche",
    tech: { mark: { at: "pec-mil", to: "L", txt: "Réglez le siège : poignées à hauteur du milieu de la poitrine", short: "Milieu de la poitrine" }, flare: "L", flareK: 0.35, push: "h" }
  };
  X["dd-machine"] = {
    fam: "seat",
    A: { sh: 0.5, lean: -8, fz: 0.36, st: 0.17, a: { h: [0.15, -0.3, 0.07], e: [0.6, -0.75, -0.4], p: [0, -0.3, 1], d: [0, 1, 0.3], grip: "handle", shrug: 0.1, prot: 0.3 } },
    B: { sh: 0.5, lean: -8, fz: 0.36, st: 0.17, a: { h: [0.09, -0.44, 0.38], e: [1, -0.9, -0.1], p: [0, -0.6, 0.8], d: [0, 0.8, 0.6], grip: "handle", shrug: 0.1, prot: 1 } },
    props: [["press"]], view: "34", views: "gauche",
    tech: { mark: { at: "pec-bas", to: "L", txt: "Réglez le siège : poignées à hauteur du bas de la poitrine", short: "Bas de la poitrine" }, flare: "L", flareK: 0.35, push: "h" }
  };
  X["presse-epaules"] = {
    fam: "seat",
    A: { sh: 0.46, lean: -6, fz: 0.4, st: 0.18, nod: -4, a: { h: [0.12, 0.08, 0.1], e: [0.8, -0.6, 0.1], p: [0, 0.1, 1], d: [0, 1, -0.05], grip: "handle", shrug: 0.4 } },
    B: { sh: 0.46, lean: -6, fz: 0.4, st: 0.18, nod: -4, a: { h: [0.08, 0.5, 0.13], e: [1, -0.2, 0.1], p: [0, 0.1, 1], d: [0, 1, -0.05], grip: "handle", shrug: 1 } },
    props: [["spress"]], view: "34",
    tech: { mark: { at: "yeux", txt: "Réglez le siège : poignées à hauteur des épaules, on redescend jusqu'aux oreilles", short: "Hauteur des oreilles" }, flare: "L", flareK: 0.35, push: "h" }
  };
  // pec deck : bras presque tendus qui décrivent un arc autour des épaules
  X["pec-deck"] = {
    fam: "seat",
    A: { sh: 0.5, lean: -2, fz: 0.4, st: 0.17, a: { r: [78, -8, 0.53], e: [0.2, -1, -0.5], p: [0.15, 0, 1], d: [0, 1, 0], grip: "handle", shrug: 0.4, prot: 0 } },
    B: { sh: 0.5, lean: -2, fz: 0.4, st: 0.17, a: { r: [80, 108, 0.53], e: [0.6, -1, -0.2], p: [-0.95, 0, -0.3], d: [0, 1, 0], grip: "handle", shrug: 0.4, prot: 1 } },
    props: [["fly"]], view: "34",
    tech: { mark: { at: "pec-mil", txt: "Réglez le siège : poignées à hauteur de la poitrine", short: "Hauteur de la poitrine" }, flare: "L" }
  };
  X["oiseau-machine"] = {
    fam: "seat",
    A: { sh: 0.46, lean: 6, fz: 0.3, st: 0.2, nod: 4, a: { r: [82, 100, 0.54], e: [0.5, 0.2, -1], p: [-0.98, 0, -0.17], d: [0, 1, 0], grip: "handle", shrug: 0.5, prot: 1 } },
    B: { sh: 0.46, lean: 6, fz: 0.3, st: 0.2, nod: 4, a: { r: [84, -6, 0.54], e: [0.2, 0.2, -1], p: [0.09, 0, 1], d: [0, 1, 0], grip: "handle", shrug: 0.5, prot: 0 } },
    props: [["fly", { rev: true }]], view: "34", views: "dos34",
    tech: { mark: { at: "epaules", txt: "Réglez le siège : poignées à hauteur des épaules", short: "Hauteur des épaules", span: 0.8 } }
  };
  X["elev-lat-machine"] = {
    fam: "seat",
    A: { sh: 0.5, lean: 4, fz: 0.32, st: 0.2, a: { h: [0.07, -0.263, 0.27], e: [0.3, -1, -0.3], wf: false, p: [-1, 0, 0], d: [0, 0, 1], grip: "handle", shrug: 0.4 } },
    B: { sh: 0.5, lean: 4, fz: 0.32, st: 0.2, a: { h: [0.27, -0.01, 0.27], e: [1, 0, -0.3], p: [-1, 0, 0], d: [0, 0, 1], grip: "handle", shrug: 0.8 } },
    props: [["latM"]], view: "34", views: "dos34",
    tech: { flare: "L", mark: { at: "epaules", txt: "Montez les coudes jusqu'à la hauteur des épaules", short: "Hauteur des épaules", span: 0.8 } }
  };

  // centre de prise des deux mains (ou d'une main) à l'instant k
  const gripsAt = (c, k) => { c.solve(k); return { L: grip(c.F, "L").c.clone(), R: grip(c.F, "R").c.clone() }; };
  // pivot d'un bras de machine équidistant des prises de départ et d'arrivée : hauteur y donnée (on cherche z) ou z donné
  function pivotFor(a, b, o) {
    if (o.y != null) { const yp = o.y, zp = ((b.y - yp) ** 2 - (a.y - yp) ** 2 + b.z ** 2 - a.z ** 2) / (2 * (b.z - a.z || 1e-6)); return v3(a.x, yp, zp); }
    const zp = o.z, yp = ((b.z - zp) ** 2 - (a.z - zp) ** 2 + b.y ** 2 - a.y ** 2) / (2 * (b.y - a.y || 1e-6));
    return v3(a.x, yp, zp);
  }
  // boudins de cuisses sur colonne (tirages, rowing haut)
  function thighRollers(c) {
    const F = c.F, st = c.stat, h = F.P("thigh.L"), k = F.P("shin.L"), p = h.clone().lerp(k, 0.72), y = p.y + 0.14, z = p.z, zc = z + 0.28;
    st.add(oval(v3(0, 0.05, zc), v3(0, y + 0.07, zc), 0.07, 0.1, MAT.black));
    st.add(knob(v3(0.035, y * 0.62, zc), v3(1, 0, 0)));
    st.add(oval(v3(0, y + 0.07, zc + 0.03), v3(0, y + 0.07, z), 0.055, 0.06, MAT.black, v3(1, 0, 0)));
    st.add(rod(v3(-0.06, y + 0.02, z), v3(0.06, y + 0.02, z), 0.02, MAT.black));
    for (const s of [-1, 1]) { const r = roller(0.22, 0.065); setRoller(r, v3(s * 0.16, y, z), v3(1, 0, 0)); st.add(r); }
    return zc;
  }
  // rowings et tirages à bras pivotants : siège (appui de poitrine ou boudins de cuisses), tour devant, bras unique
  // (orange, d'après la machine Basic-Fit : il descend du haut de la tour et porte deux poignées) ou un bras par main
  PROPS.rowM = (c, o = {}) => {
    const s0 = mseat(c, { chest: o.chest, chestL: 0.38, frame: o.orange ? MAT.orange : null, railF: o.railF }), F = c.F, st = c.stat;
    if (o.thigh) { c.solve(0); thighRollers(c); }
    const g0 = gripsAt(c, 0), g1 = gripsAt(c, 1);
    const armM = o.orange ? MAT.orange : MAT.black, piv = {};
    if (o.single) {
      const a = g0.L.clone().add(g0.R).multiplyScalar(0.5), b = g1.L.clone().add(g1.R).multiplyScalar(0.5);
      a.y += 0.14; b.y += 0.14;
      piv.L = piv.R = pivotFor(a, b, o.pz != null ? { z: o.pz } : { y: o.py ?? 1.95 }); piv.L.x = 0;
    } else for (const S of ["L", "R"]) {
      const sx = S === "L" ? 1 : -1, P = pivotFor(g0[S], g1[S], o.pz != null ? { z: o.pz } : { y: o.py ?? 1.95 });
      P.x = sx * (o.px ?? Math.abs(g0[S].x) + 0.06); piv[S] = P;
    }
    const zT = Math.max(piv.L.z, piv.R.z) + (o.dT ?? 0.32), kF = c.fade(MAT.black, "face"), oF = c.fade(MAT.orange, "face");
    stackT(c, 0, zT, 0, "face", null, Math.max(1.95, piv.L.y + 0.2));
    // potence de la tour jusqu'aux pivots
    const P0 = o.single ? piv.L : v3(0, piv.L.y, piv.L.z), frM = o.orange ? oF : kF;
    st.add(oval(v3(0, P0.y + 0.06, zT - 0.12), v3(0, P0.y + 0.06, P0.z), 0.09, 0.08, frM, v3(0, 1, 0)));
    if (o.single) st.add(hub(P0, v3(1, 0, 0), 0.075, 0.16, frM), hub(P0.clone().add(v3(0.09, 0, 0)), v3(1, 0, 0), 0.04, 0.02, MAT.knob));
    else {
      st.add(oval(v3(piv.R.x, P0.y + 0.06, P0.z), v3(piv.L.x, P0.y + 0.06, P0.z), 0.08, 0.08, frM, v3(0, 1, 0)));
      for (const S of ["L", "R"]) st.add(hub(piv[S], v3(1, 0, 0), 0.06, 0.1, frM));
    }
    if (o.chest) st.add(oval(v3(0, 0.035, s0.chest.z + 0.25), v3(0, 0.035, zT - 0.1), 0.11, 0.07, o.orange ? MAT.orange : MAT.black, v3(1, 0, 0)));
    const parts = { arm: Arm(0.9, 0.034, 0, o.single ? -0.12 : 0.1, armM) };
    for (const S of ["L", "R"]) parts[S] = { g: Rod(0.02, MAT.rubber), e: Rod(0.023, MAT.white), j: Rod(0.025, armM), a: o.single ? null : Arm(0.9, 0.032, 0, 0.12, armM) };
    if (o.single) c.dyn.add(parts.arm, ball(0.001, armM));
    for (const S of ["L", "R"]) c.dyn.add(parts[S].g, parts[S].e, parts[S].j, ...(parts[S].a ? [parts[S].a] : []));
    const cross = Rod(0.028, armM); if (o.single) c.dyn.add(cross);
    return () => {
      const J = {};
      for (const S of ["L", "R"]) {
        const g = grip(F, S), sx = S === "L" ? 1 : -1, A = parts[S];
        const vert = Math.abs(g.ac.y) > 0.5, ax = g.ac.clone().multiplyScalar(vert ? (g.ac.y >= 0 ? 1 : -1) : (g.ac.x * sx >= 0 ? 1 : -1)).normalize();
        A.g.set(g.c.clone().sub(ax.clone().multiplyScalar(0.065)), g.c.clone().add(ax.clone().multiplyScalar(0.065)));
        A.e.set(g.c.clone().sub(ax.clone().multiplyScalar(0.065)), g.c.clone().sub(ax.clone().multiplyScalar(0.088)));
        J[S] = g.c.clone().add(ax.clone().multiplyScalar(0.12));
        A.j.set(g.c.clone().add(ax.clone().multiplyScalar(0.06)), J[S]);
        if (A.a) A.a.set(piv[S], J[S]);
      }
      if (o.single) {
        const M = J.L.clone().add(J.R).multiplyScalar(0.5).add(v3(0, 0.02, 0));
        cross.set(J.L, J.R);
        parts.arm.set(piv.L, M);
      }
    };
  };
  // pull-over : came alignée sur les épaules, coussins devant les coudes, barre tenue par les mains
  PROPS.pullM = c => {
    const s0 = mseat(c, { back: true, backL: 0.92 }), F = c.F, st = c.stat;
    const sh = F.P("upperarm.L"), xH = Math.abs(sh.x) + 0.12, yH = sh.y, zH = sh.z, kB = c.fade(MAT.black, "dos");
    for (const sx of [-1, 1]) {
      st.add(oval(v3(sx * (xH + 0.06), 0.04, zH - 0.1), v3(sx * (xH + 0.06), yH + 0.12, zH - 0.1), 0.07, 0.09, kB));
      st.add(oval(v3(sx * (xH + 0.06), 0.035, zH - 0.4), v3(sx * (xH + 0.06), 0.035, zH + 0.3), 0.1, 0.06, kB, v3(1, 0, 0)));
      st.add(hub(v3(sx * (xH + 0.03), yH, zH), v3(1, 0, 0), 0.1, 0.06, MAT.black), hub(v3(sx * (xH + 0.065), yH, zH), v3(1, 0, 0), 0.04, 0.02, MAT.knob));
    }
    st.add(oval(v3(-xH - 0.06, yH + 0.1, zH - 0.1), v3(xH + 0.06, yH + 0.1, zH - 0.1), 0.07, 0.07, kB, v3(0, 1, 0)));
    stackT(c, 0.0, s0.back.z - 0.5, Math.PI, "dos");
    const parts = {};
    for (const S of ["L", "R"]) { parts[S] = { pad: cushion(0.1, 0.09, 0.2, v3(), 0, MAT.pad, 0.03), r1: Rod(0.028, MAT.black), r2: Rod(0.028, MAT.black) }; c.dyn.add(...Object.values(parts[S])); }
    const bar = Rod(0.014, MAT.steel), gl = Rod(0.019, MAT.rubber), gr = Rod(0.019, MAT.rubber); c.dyn.add(bar, gl, gr);
    return () => {
      for (const S of ["L", "R"]) {
        const sx = S === "L" ? 1 : -1, A = parts[S], s = F.P("upperarm." + S), e = F.P("forearm." + S);
        const u = e.clone().sub(s); u.x = 0; u.normalize();
        const m = v3(1, 0, 0).cross(u);
        const pc = e.clone().sub(u.clone().multiplyScalar(0.06)).add(m.clone().multiplyScalar(0.075));
        A.pad.position.copy(pc); A.pad.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(v3(1, 0, 0), m, v3(1, 0, 0).cross(m)));
        const Q = v3(sx * (xH + 0.03), pc.y, pc.z);
        A.r1.set(pc.clone().add(v3(sx * 0.05, 0, 0)), Q); A.r2.set(Q, v3(sx * (xH + 0.03), yH, zH));
      }
      const a = grip(F, "L").c, b = grip(F, "R").c, d = a.clone().sub(b).normalize();
      bar.set(a.clone().add(d.clone().multiplyScalar(0.08)), b.clone().sub(d.clone().multiplyScalar(0.08)));
      gl.set(a.clone().sub(d.clone().multiplyScalar(0.05)), a.clone().add(d.clone().multiplyScalar(0.05)));
      gr.set(b.clone().sub(d.clone().multiplyScalar(0.05)), b.clone().add(d.clone().multiplyScalar(0.05)));
    };
  };
  // barre en T (landmine) : pivot au sol derrière le pratiquant, poignée en V sous la barre, disques au bout
  PROPS.tbar = (c, o = {}) => {
    const F = c.F, st = c.stat, P = v3(0, 0.05, o.z ?? -1.6);
    st.add(box(0.2, 0.06, 0.2, MAT.black, v3(0, 0.03, P.z)));
    st.add(hub(P, v3(1, 0, 0), 0.04, 0.12, MAT.steel));
    const bar = Rod(0.016, MAT.steel), sleeve = Rod(0.026, MAT.steel), h = new T.Group();
    for (const s of [-1, 1]) h.add(rod(v3(s * 0.045, -0.09, -0.07), v3(s * 0.045, -0.09, 0.07), 0.017, MAT.rubber), rod(v3(s * 0.045, -0.09, 0.07), v3(0, 0, 0.03), 0.01, MAT.steel), rod(v3(s * 0.045, -0.09, -0.07), v3(0, 0, -0.03), 0.01, MAT.steel));
    const pl = [0, 1].map(() => { const m = shadow(new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.035, 28), MAT.plate)); return m; });
    c.dyn.add(bar, sleeve, h, ...pl);
    return () => {
      const a = grip(F, "L").c, b = grip(F, "R").c, m = a.clone().add(b).multiplyScalar(0.5).add(v3(0, 0.09, 0)), d = m.clone().sub(P).normalize();
      const end = m.clone().add(d.clone().multiplyScalar(0.12)), tip = end.clone().add(d.clone().multiplyScalar(0.3));
      bar.set(P, end); sleeve.set(end, tip);
      h.position.copy(m); h.quaternion.setFromUnitVectors(v3(0, 0, 1), v3(0, d.y, d.z).normalize());
      pl.forEach((p, i) => { p.position.copy(end).add(d.clone().multiplyScalar(0.06 + i * 0.04)); p.quaternion.setFromUnitVectors(UP, d); });
    };
  };

  X["rowing-machine"] = {
    fam: "seat",
    A: { sh: 0.47, lean: 8, fz: 0.42, st: 0.17, nod: -6, a: { h: [-0.04, -0.14, 0.5], e: [0.3, -1, -0.2], p: [-1, 0, 0], d: [0, 0, 1], grip: "handle", shrug: 0.4, prot: 1 } },
    B: { sh: 0.47, lean: 8, fz: 0.42, st: 0.17, nod: -6, a: { h: [0.0, -0.16, 0.13], e: [0.4, -0.5, -1], p: [-1, 0, 0], d: [0, 0, 1], grip: "handle", shrug: 0.2, prot: 0 } },
    props: [["rowM", { chest: true, single: true, orange: true, py: 1.95 }]], view: "34", views: "dos34",
    tech: { mark: { at: "pec-bas", to: "L", txt: "Réglez le siège : poignées à hauteur du bas de la poitrine", short: "Bas de la poitrine" }, push: "h", pull: true }
  };
  X["rowing-bas"] = {
    fam: "seat",
    A: { sh: 0.45, lean: 6, fz: 0.42, st: 0.17, nod: -6, a: { h: [-0.02, -0.27, 0.46], e: [0.2, -1, -0.2], p: [-1, 0, 0], d: [0, 0, 1], grip: "handle", shrug: 0.4, prot: 1 } },
    B: { sh: 0.45, lean: 6, fz: 0.42, st: 0.17, nod: -6, a: { h: [0.02, -0.3, 0.06], e: [0.2, -0.6, -1], p: [-1, 0, 0], d: [0, 0, 1], grip: "handle", shrug: 0.2, prot: 0 } },
    props: [["rowM", { chest: true, py: 1.85 }]], view: "34", views: "dos34",
    tech: { mark: { at: "pec-bas", to: "L", txt: "Réglez le siège : poignées à hauteur du bas des côtes", short: "Bas des côtes" }, push: "h", pull: true }
  };
  X["rowing-haut"] = {
    fam: "seat",
    A: { sh: 0.47, lean: -4, fz: 0.32, st: 0.16, nod: -10, a: { h: [0.1, 0.44, 0.26], e: [1, -0.2, 0], p: [-1, 0, 0], d: [0, 0.85, 0.5], grip: "handle", shrug: 1 } },
    B: { sh: 0.47, lean: -8, fz: 0.32, st: 0.16, nod: -6, a: { h: [0.1, 0.0, 0.12], e: [0.4, -1, -0.6], p: [-1, 0, 0], d: [0, 0.5, 0.85], grip: "handle", shrug: 0.1, prot: 0 } },
    props: [["rowM", { thigh: true, py: 1.45 }]], view: "34", views: "dos34",
    tech: { push: "h", pull: true, flare: "L" }
  };
  X["tirage-convergent"] = {
    fam: "seat",
    A: { sh: 0.47, lean: -6, fz: 0.3, st: 0.16, nod: -12, a: { h: [0.3, 0.44, 0.05], e: [1, 0, -0.1], p: [0, 0.3, 1], d: [0, 1, -0.1], grip: "handle", shrug: 1 } },
    B: { sh: 0.47, lean: -14, fz: 0.3, st: 0.16, nod: -6, a: { h: [0.3, 0.0, 0.05], e: [0.6, -1, -0.4], p: [0, 0.3, 1], d: [0, 1, -0.2], grip: "handle", shrug: 0, prot: 0 } },
    props: [["rowM", { thigh: true, pz: 0.78 }]], view: "34", views: "dos34",
    tech: { mark: { at: "epaules", txt: "Tirez jusqu'à ce que les mains arrivent près des épaules", short: "Hauteur des épaules", span: 0.8 }, flare: "L", push: "h", pull: true }
  };
  X["pullover-machine"] = {
    fam: "seat",
    A: { sh: 0.46, lean: -4, fz: 0.4, st: 0.17, nod: -2, a: { c: [90, 0.12, 0.996, 0.087, -0.3, 0, 1], e: [1, 0, -0.3], p: [0, -1, 0], d: [0, 0, 1], grip: "bar", shrug: 1 } },
    M: { sh: 0.46, lean: -4, fz: 0.4, st: 0.17, nod: -2, a: { c: [85, 0.12, 0.174, 0.985, -0.3, 0, 1], e: [1, -0.3, 0], p: [0, -1, -0.2], d: [0, -0.2, 1], grip: "bar", shrug: 0.6 } },
    B: { sh: 0.46, lean: -4, fz: 0.4, st: 0.17, nod: -2, a: { c: [70, 0.12, -0.906, 0.423, -0.3, 0, 1], e: [1, 0, -0.3], p: [0, -1, -0.3], d: [0, -0.3, 1], grip: "bar", shrug: 0.2 } },
    props: [["pullM"]], view: "profil", views: "up", tech: { torso: "v" }
  };
  X["rowing-tbar"] = {
    fam: "stand",
    A: { st: 0.24, toe: 14, sq: 0.12, bk: 0.2, lean: 45, ptilt: 40, nod: -28, a: { G: [0.045, 0.6, 0.15], wf: true, e: [0.3, 0, -1], p: [-1, 0, 0], d: [0, -1, 0.2], grip: "handle", shrug: 0.4, prot: 1 } },
    B: { st: 0.24, toe: 14, sq: 0.12, bk: 0.2, lean: 42, ptilt: 38, nod: -26, a: { G: [0.045, 0.9, 0.03], wf: true, e: [0.4, 0.3, -1], p: [-1, 0, 0], d: [0, -0.8, 0.6], grip: "handle", shrug: 0.2, prot: 0 } },
    props: [["tbar"]], view: "profil", views: "up",
    tech: { torso: "v", knee: true }
  };

  // pupitre : coussin incliné sous les bras (pose de départ) ; lever : machine à came alignée sur les coudes, poignées
  // au bout de leviers (curl, extension des triceps)
  PROPS.preacher = (c, o = {}) => {
    mseat(c, { sl: 0.36, railF: 0.6 });
    const F = c.F, st = c.stat;
    const sL = F.P("upperarm.L"), eL = F.P("forearm.L"), sR = F.P("upperarm.R"), eR = F.P("forearm.R");
    const u = eL.clone().add(eR).sub(sL).sub(sR); u.x = 0; u.normalize();
    let n = v3(1, 0, 0).cross(u); if (n.y < 0) n.negate();
    const mid = sL.clone().add(eL).add(sR).add(eR).multiplyScalar(0.25); mid.x = 0;
    const L = o.L ?? 0.36, cen = mid.clone().sub(n.clone().multiplyScalar(0.095)).add(u.clone().multiplyScalar(o.du ?? 0.04));
    st.add(padAt(o.w ?? 0.56, L, 0.08, cen, u, n));
    const under = cen.clone().sub(n.clone().multiplyScalar(0.08)), foot = v3(0, 0.035, under.z + 0.05);
    st.add(oval(under, foot, 0.08, 0.11, MAT.black), oval(v3(-0.25, 0.035, foot.z), v3(0.25, 0.035, foot.z), 0.1, 0.06, MAT.black, v3(0, 0, 1)));
    st.add(knob(under.clone().lerp(foot, 0.5).add(v3(0.04, 0, 0)), v3(1, 0, 0)));
    if (!o.lever) return;
    const E = eL.clone().add(eR).multiplyScalar(0.5), xH = Math.abs(eL.x) + 0.17;
    stackT(c, 0, E.z + 0.7, 0, "face");
    for (const sx of [-1, 1]) {
      st.add(hub(v3(sx * xH, E.y, E.z), v3(1, 0, 0), 0.09, 0.05, MAT.black), hub(v3(sx * (xH + 0.03), E.y, E.z), v3(1, 0, 0), 0.035, 0.02, MAT.knob));
      st.add(oval(v3(sx * (xH + 0.05), E.y, E.z), v3(sx * (xH + 0.05), E.y - 0.12, E.z + 0.25), 0.07, 0.07, MAT.black, v3(1, 0, 0)));
    }
    st.add(oval(v3(-xH - 0.05, E.y - 0.12, E.z + 0.25), v3(xH + 0.05, E.y - 0.12, E.z + 0.25), 0.07, 0.07, MAT.black, v3(0, 1, 0)));
    st.add(oval(v3(0, E.y - 0.12, E.z + 0.25), v3(0, E.y - 0.12, E.z + 0.6), 0.07, 0.07, MAT.black, v3(0, 1, 0)));
    const parts = {};
    for (const S of ["L", "R"]) { parts[S] = { r1: Rod(0.028, MAT.black), r2: Rod(0.022, MAT.black), g: Rod(0.02, MAT.rubber), e: Rod(0.023, MAT.white) }; c.dyn.add(...Object.values(parts[S])); }
    return () => {
      for (const S of ["L", "R"]) {
        const sx = S === "L" ? 1 : -1, A = parts[S], g = grip(F, S);
        const ax = g.ac.clone().multiplyScalar(g.ac.x * sx >= 0 ? 1 : -1).normalize();
        const a = g.c.clone().sub(ax.clone().multiplyScalar(0.06)), b = g.c.clone().add(ax.clone().multiplyScalar(0.06));
        A.g.set(a, b); A.e.set(a, a.clone().sub(ax.clone().multiplyScalar(0.022)));
        const Q = v3(sx * xH, b.y, b.z);
        A.r2.set(b, Q); A.r1.set(v3(sx * xH, E.y, E.z), Q);
      }
    };
  };
  // dips assis : leviers qui pivotent derrière le dossier, poignées le long du corps
  PROPS.dipM = c => {
    const s0 = mseat(c, { back: true, backL: 0.86 }), F = c.F, st = c.stat;
    const g0 = gripsAt(c, 0), g1 = gripsAt(c, 1), kB = c.fade(MAT.black, "dos");
    const P = {};
    for (const S of ["L", "R"]) { P[S] = pivotFor(g0[S], g1[S], { z: s0.back.z - 0.02 }); P[S].x = (S === "L" ? 1 : -1) * (Math.abs(g0[S].x) + 0.12); }
    stackT(c, 0, Math.min(P.L.z, s0.back.z) - 0.45, Math.PI, "dos");
    for (const S of ["L", "R"]) {
      const p = P[S], sx = S === "L" ? 1 : -1;
      st.add(oval(v3(p.x + sx * 0.05, 0.04, p.z), v3(p.x + sx * 0.05, p.y + 0.05, p.z), 0.08, 0.1, kB));
      st.add(oval(v3(p.x + sx * 0.05, 0.035, p.z - 0.25), v3(p.x + sx * 0.05, 0.035, p.z + 0.5), 0.1, 0.06, kB, v3(1, 0, 0)));
      st.add(hub(p, v3(1, 0, 0), 0.065, 0.1, kB), hub(p.clone().add(v3(sx * 0.055, 0, 0)), v3(1, 0, 0), 0.035, 0.02, MAT.knob));
    }
    st.add(oval(v3(P.R.x - 0.05, P.L.y + 0.05, P.L.z), v3(P.L.x + 0.05, P.L.y + 0.05, P.L.z), 0.07, 0.07, kB, v3(0, 1, 0)));
    const parts = {};
    for (const S of ["L", "R"]) { parts[S] = { a: Arm(0.5, 0.032, 0, 0.06, MAT.black), j: Rod(0.025, MAT.black), g: Rod(0.02, MAT.rubber), e: Rod(0.023, MAT.white) }; c.dyn.add(...Object.values(parts[S])); }
    return () => {
      for (const S of ["L", "R"]) {
        const g = grip(F, S), A = parts[S], ax = g.ac.clone().multiplyScalar(g.ac.z >= 0 ? 1 : -1).normalize();
        const a = g.c.clone().sub(ax.clone().multiplyScalar(0.065)), b = g.c.clone().add(ax.clone().multiplyScalar(0.065));
        A.g.set(a, b); A.e.set(b, b.clone().add(ax.clone().multiplyScalar(0.022)));
        const J = a.clone().sub(ax.clone().multiplyScalar(0.05));
        A.j.set(a, J); A.a.set(P[S], J);
      }
    };
  };

  X["curl-pupitre"] = {
    fam: "seat",
    A: { sh: 0.56, lean: 14, fz: 0.32, st: 0.18, nod: 10, a: { c: [22, 0.05, -0.72, 0.69], p: "sup", grip: "bar", shrug: 0.5 } },
    B: { sh: 0.56, lean: 14, fz: 0.32, st: 0.18, nod: 10, a: { c: [122, 0.05, -0.72, 0.69], p: "sup", grip: "bar", shrug: 0.5 } },
    props: [["preacher"], ["ez"]], view: "profil", views: "up"
  };
  X["curl-machine"] = {
    fam: "seat",
    A: { sh: 0.56, lean: 12, fz: 0.32, st: 0.18, nod: 8, a: { c: [18, 0.08, -0.6, 0.8], p: "sup", grip: "handle", shrug: 0.5 } },
    B: { sh: 0.56, lean: 12, fz: 0.32, st: 0.18, nod: 8, a: { c: [125, 0.08, -0.6, 0.8], p: "sup", grip: "handle", shrug: 0.5 } },
    props: [["preacher", { lever: true }]], view: "profil", views: "up"
  };
  X["ext-triceps-machine"] = {
    fam: "seat",
    A: { sh: 0.52, lean: 6, fz: 0.34, st: 0.18, nod: 4, a: { c: [128, 0.08, -0.35, 0.94, 0, 1, 0], p: [-1, 0, 0], grip: "handle", shrug: 0.5 } },
    B: { sh: 0.52, lean: 6, fz: 0.34, st: 0.18, nod: 4, a: { c: [12, 0.08, -0.35, 0.94, 0, 1, 0], p: [-1, 0, 0], grip: "handle", shrug: 0.5 } },
    props: [["preacher", { lever: true, du: 0.02 }]], view: "profil", views: "up"
  };
  X["dips-machine"] = {
    fam: "seat",
    A: { sh: 0.46, lean: -4, fz: 0.4, st: 0.17, a: { h: [0.07, -0.3, 0.06], e: [0.1, 0, -1], wf: false, p: [-1, 0, 0], d: [0, -1, 0.1], grip: "handle", shrug: 0.6, prot: 0.3 } },
    B: { sh: 0.46, lean: -4, fz: 0.4, st: 0.17, a: { h: [0.07, -0.52, 0.04], e: [0.1, 0, -1], p: [-1, 0, 0], d: [0, -1, 0.1], grip: "handle", shrug: 0, prot: 0 } },
    props: [["dipM"]], view: "profil", views: "up", tech: { flare: "L" }
  };

  // ---------- machines pour les jambes ----------
  // levier dont l'axe passe par le genou (côté droit), boudin devant (front) ou derrière le bas du tibia ; legs : jambes concernées
  function kneeLever(c, o = {}) {
    const F = c.F, st = c.stat, legs = o.legs || ["L", "R"];
    c.solve(o.k ?? 0);
    const K0 = legs.map(S => F.P("shin." + S)).reduce((a, b) => a.add(b), v3()).multiplyScalar(1 / legs.length);
    const xH = legs.length === 2 ? -(Math.abs(F.P("shin.R").x) + 0.2) : F.P("shin." + legs[0]).x - 0.18, H = v3(xH, K0.y, K0.z);
    st.add(hub(H, v3(1, 0, 0), 0.1, 0.06, MAT.black), hub(H.clone().add(v3(-0.035, 0, 0)), v3(1, 0, 0), 0.04, 0.02, MAT.knob));
    const len = legs.length === 2 ? 0.36 : 0.22, rl = roller(len, 0.06), r1 = Rod(0.03, MAT.black), r2 = Rod(0.025, MAT.black);
    c.dyn.add(rl, r1, r2);
    return { H, K0, update: () => {
      const P = v3(), n = v3();
      for (const S of legs) {
        const k = F.P("shin." + S), a = F.P("foot." + S), sd = a.clone().sub(k).normalize(), nn = sd.clone().cross(v3(1, 0, 0)).normalize();
        P.add(k.clone().lerp(a, o.at ?? 0.8)); n.add(nn);
      }
      P.multiplyScalar(1 / legs.length); n.normalize(); if (o.back) n.negate();
      const cen = P.add(n.multiplyScalar(0.115)); if (legs.length === 2) cen.x = 0;
      setRoller(rl, cen, v3(1, 0, 0));
      const end = v3(cen.x - len / 2, cen.y, cen.z), Q = v3(xH, cen.y, cen.z);
      r2.set(end, Q); r1.set(H, Q);
    } };
  }
  PROPS.legExt = c => {
    const s0 = mseat(c, { back: true, backL: 0.72, railF: 0.3 }), L = kneeLever(c, { at: 0.82 });
    stackT(c, 0.8, s0.back.z + 0.1, Math.PI / 2, "cote", v3(1, 0, 0));
    c.stat.add(oval(v3(0.72, 0.035, s0.zs), v3(0, 0.035, s0.zs), 0.1, 0.06, MAT.black, v3(0, 1, 0)));
    for (const sx of [-1, 1]) c.stat.add(rod(v3(sx * 0.27, s0.ys - 0.04, s0.zs - 0.12), v3(sx * 0.27, s0.ys - 0.04, s0.zs + 0.12), 0.018, MAT.rubber), oval(v3(sx * 0.27, s0.ys - 0.04, s0.zs - 0.12), v3(sx * 0.2, s0.ys - 0.1, s0.zs - 0.12), 0.04, 0.04, MAT.black, v3(0, 1, 0)));
    c.stat.add(oval(L.H.clone().add(v3(-0.03, 0, 0)), v3(L.H.x - 0.03, 0.035, L.H.z - 0.1), 0.07, 0.07, MAT.black, v3(1, 0, 0)));
    return L.update;
  };
  PROPS.legCurlSeat = c => {
    const s0 = mseat(c, { back: true, backL: 0.72, railF: 0.3 }), L = kneeLever(c, { at: 0.86, back: true }), F = c.F;
    stackT(c, 0.8, s0.back.z + 0.1, Math.PI / 2, "cote", v3(1, 0, 0));
    c.stat.add(oval(v3(0.72, 0.035, s0.zs), v3(0, 0.035, s0.zs), 0.1, 0.06, MAT.black, v3(0, 1, 0)));
    c.solve(0);
    const k = F.P("shin.L").clone().add(F.P("shin.R")).multiplyScalar(0.5), tp = v3(0, k.y + 0.14, k.z - 0.12), r = roller(0.38, 0.06);
    setRoller(r, tp, v3(1, 0, 0)); c.stat.add(r);
    c.stat.add(rod(v3(-0.19, tp.y, tp.z), v3(L.H.x, tp.y, tp.z), 0.025, MAT.black), oval(v3(L.H.x, tp.y, tp.z), L.H.clone().add(v3(0, 0.05, -0.05)), 0.06, 0.06, MAT.black, v3(1, 0, 0)));
    c.stat.add(oval(L.H.clone().add(v3(-0.03, 0, 0)), v3(L.H.x - 0.03, 0.035, L.H.z - 0.1), 0.07, 0.07, MAT.black, v3(1, 0, 0)));
    for (const sx of [-1, 1]) c.stat.add(rod(v3(sx * 0.27, s0.ys - 0.04, s0.zs - 0.12), v3(sx * 0.27, s0.ys - 0.04, s0.zs + 0.12), 0.018, MAT.rubber));
    return L.update;
  };
  // leg curl allongé : banc (genoux juste au-delà du bord), poignées à l'avant
  PROPS.legCurlLie = c => {
    const F = c.F, st = c.stat; c.solve(0);
    const k = F.P("shin.L"), pel = F.P("pelvis"), y = pel.y - 0.1, z0 = k.z + 0.08, z1 = F.P("upperarm.L").z + 0.18;
    st.add(cushion(0.34, 0.09, z1 - z0, v3(0, y - 0.045, (z0 + z1) / 2)));
    st.add(oval(v3(0, y - 0.13, z0 + 0.05), v3(0, y - 0.13, z1 + 0.25), 0.09, 0.06, MAT.black, v3(1, 0, 0)));
    for (const z of [z0 + 0.15, z1 - 0.05]) { st.add(oval(v3(0, 0.04, z), v3(0, y - 0.13, z), 0.08, 0.1, MAT.black)); st.add(oval(v3(-0.25, 0.035, z), v3(0.25, 0.035, z), 0.1, 0.06, MAT.black, v3(0, 0, 1))); }
    for (const sx of [-1, 1]) st.add(oval(v3(sx * 0.2, y - 0.13, z1 + 0.15), v3(sx * 0.2, y + 0.07, z1 + 0.15), 0.035, 0.035, MAT.black), rod(v3(sx * 0.2, y + 0.07, z1 + 0.15), v3(sx * 0.2, y + 0.2, z1 + 0.15), 0.019, MAT.rubber));
    const L = kneeLever(c, { at: 0.85, back: true });
    stackT(c, 0.82, L.K0.z - 0.1, Math.PI / 2, "cote", v3(1, 0, 0));
    st.add(oval(L.H.clone().add(v3(-0.03, 0, 0)), v3(L.H.x - 0.03, 0.035, L.H.z + 0.12), 0.07, 0.07, MAT.black, v3(1, 0, 0)));
    return L.update;
  };
  // leg curl debout (jambe droite) : appui de cuisse, boudin derrière la cheville, poignées devant
  PROPS.legCurlStand = c => {
    const F = c.F, st = c.stat; c.solve(0);
    const k = F.P("shin.R"), h = F.P("thigh.R"), tp = h.clone().lerp(k, 0.78).add(v3(0, 0, 0.12));
    st.add(padAt(0.16, 0.2, 0.08, tp, v3(0, 1, 0), v3(0, 0, -1)));
    const g = grip(F, "L").c.clone().add(grip(F, "R").c).multiplyScalar(0.5), zf = Math.max(tp.z + 0.06, g.z + 0.05);
    st.add(oval(tp.clone().add(v3(0, 0, 0.06)), v3(tp.x, tp.y, zf), 0.06, 0.06, MAT.black, v3(1, 0, 0)));
    st.add(oval(v3(0, 0.04, zf), v3(0, g.y + 0.05, zf), 0.08, 0.1, MAT.black), oval(v3(-0.28, 0.035, zf), v3(0.28, 0.035, zf), 0.1, 0.06, MAT.black, v3(0, 0, 1)));
    st.add(oval(v3(tp.x, tp.y, zf), v3(0, tp.y, zf), 0.06, 0.06, MAT.black, v3(0, 1, 0)));
    for (const S of ["L", "R"]) { const q = grip(F, S).c; st.add(rod(q.clone().add(v3(0, -0.07, 0)), q.clone().add(v3(0, 0.07, 0)), 0.019, MAT.rubber), oval(q.clone().add(v3(0, -0.07, 0)), v3(q.x, q.y - 0.07, zf), 0.04, 0.04, MAT.black, v3(0, 1, 0))); }
    st.add(box(0.4, 0.05, 0.5, MAT.black, v3(0.05, 0.025, 0.0)));
    const L = kneeLever(c, { at: 0.86, back: true, legs: ["R"] });
    stackT(c, 0.85, 0.1, Math.PI / 2, "cote", v3(1, 0, 0));
    st.add(oval(L.H.clone().add(v3(-0.03, 0, 0)), v3(L.H.x - 0.03, 0.035, L.H.z + 0.1), 0.07, 0.07, MAT.black, v3(1, 0, 0)));
    return L.update;
  };
  // mollets assis : boudin sur le bas des cuisses (levier qui pivote devant), marche sous l'avant des pieds
  PROPS.calfSeat = c => {
    const s0 = mseat(c, { railF: 0.8 }), F = c.F, st = c.stat; c.solve(0);
    const b = F.P("toes.L"), zb = b.z, ys = 0.1;
    st.add(box(0.5, ys, 0.2, MAT.black, v3(0, ys / 2, zb + 0.07)), box(0.5, 0.008, 0.2, MAT.rubber, v3(0, ys + 0.004, zb + 0.07)));
    const k = F.P("shin.L").clone().add(F.P("shin.R")).multiplyScalar(0.5), H = v3(0, 0.3, k.z + 0.42);
    for (const sx of [-1, 1]) st.add(hub(v3(sx * 0.3, H.y, H.z), v3(1, 0, 0), 0.06, 0.08, MAT.black), oval(v3(sx * 0.3, 0.035, H.z - 0.15), v3(sx * 0.3, 0.035, H.z + 0.25), 0.1, 0.06, MAT.black, v3(1, 0, 0)), oval(v3(sx * 0.3, 0.04, H.z), v3(sx * 0.3, H.y, H.z), 0.07, 0.07, MAT.black));
    stackT(c, 0, H.z + 0.45, 0, "face");
    const pad = roller(0.4, 0.065), r = [Rod(0.03, MAT.black), Rod(0.03, MAT.black)], bar = Rod(0.025, MAT.black);
    c.dyn.add(pad, ...r, bar);
    return () => {
      const kk = F.P("shin.L").clone().add(F.P("shin.R")).multiplyScalar(0.5), cen = v3(0, kk.y + 0.12, kk.z - 0.09);
      setRoller(pad, cen, v3(1, 0, 0));
      [-1, 1].forEach((sx, i) => r[i].set(v3(sx * 0.3, H.y, H.z), v3(sx * 0.24, cen.y, cen.z)));
      bar.set(v3(-0.24, cen.y, cen.z), v3(0.24, cen.y, cen.z));
    };
  };
  // mollets debout : marche, appuis d'épaules sur un chariot qui coulisse sur deux montants devant
  PROPS.calfStand = c => {
    const F = c.F, st = c.stat; c.solve(0);
    const zb = F.P("toes.L").z, sh = F.P("upperarm.L"), zr = sh.z + 0.42;
    st.add(box(0.6, 0.15, 0.24, MAT.black, v3(0, 0.075, zb + 0.09)), box(0.6, 0.008, 0.24, MAT.rubber, v3(0, 0.154, zb + 0.09)));
    st.add(box(0.8, 0.03, 0.9, MAT.black, v3(0, 0.015, zb + 0.2)));
    for (const sx of [-1, 1]) st.add(oval(v3(sx * 0.25, 0.04, zr), v3(sx * 0.25, 2.05, zr), 0.07, 0.09, MAT.black));
    st.add(oval(v3(-0.25, 2.05, zr), v3(0.25, 2.05, zr), 0.07, 0.07, MAT.black, v3(0, 1, 0)));
    stackT(c, 0, zr + 0.4, 0, "face");
    const pads = [cushion(0.1, 0.08, 0.24, v3(), 0, MAT.pad, 0.03), cushion(0.1, 0.08, 0.24, v3(), 0, MAT.pad, 0.03)], car = box(0.56, 0.18, 0.08, MAT.black, v3());
    const arms = [Rod(0.025, MAT.black), Rod(0.025, MAT.black)], gr = [Rod(0.019, MAT.rubber), Rod(0.019, MAT.rubber)];
    c.dyn.add(...pads, car, ...arms, ...gr);
    return () => {
      const s = F.P("upperarm.L"), y = s.y + 0.1;
      [-1, 1].forEach((sx, i) => {
        pads[i].position.set(sx * 0.12, y, s.z - 0.02);
        arms[i].set(v3(sx * 0.12, y + 0.04, s.z + 0.1), v3(sx * 0.2, y + 0.04, zr - 0.05));
        const g = grip(F, sx > 0 ? "L" : "R").c; gr[i].set(g.clone().add(v3(0, -0.07, 0)), g.clone().add(v3(0, 0.07, 0)));
      });
      car.position.set(0, y, zr - 0.05);
    };
  };
  // abduction / adduction : bras de jambes qui pivotent sous les hanches, coussins contre les genoux, repose-pieds
  PROPS.hipM = (c, o = {}) => {
    const s0 = mseat(c, { back: true, backL: 0.78, railF: 0.2 }), F = c.F, st = c.stat;
    stackT(c, 0, s0.back.z - 0.4, Math.PI, "dos");
    const parts = {};
    for (const S of ["L", "R"]) { parts[S] = { pad: cushion(0.07, 0.16, 0.2, v3(), 0, MAT.pad, 0.03), arm: Rod(0.035, MAT.black), up: Rod(0.03, MAT.black), foot: box(0.12, 0.025, 0.26, MAT.black, v3()), hub: hub(v3(), UP, 0.05, 0.08, MAT.black) }; c.dyn.add(...Object.values(parts[S])); }
    return () => {
      for (const S of ["L", "R"]) {
        const sx = S === "L" ? 1 : -1, A = parts[S], h = F.P("thigh." + S), k = F.P("shin." + S), a = F.P("foot." + S);
        const d = k.clone().sub(h); d.y = 0; d.normalize();
        const lat = v3(d.z, 0, -d.x).multiplyScalar(sx); // vers l'extérieur
        const side = o.out ? lat : lat.clone().negate();
        const pc = k.clone().add(side.clone().multiplyScalar(0.085)).add(d.clone().multiplyScalar(-0.04)); pc.y -= 0.02;
        A.pad.position.copy(pc); A.pad.rotation.set(0, Math.atan2(d.x, d.z), 0);
        const P = v3(h.x, s0.ys - 0.16, h.z), lo = v3(pc.x, P.y, pc.z);
        A.hub.position.copy(P); A.arm.set(P, lo); A.up.set(lo, pc.clone().add(v3(0, -0.06, 0)));
        A.foot.position.set(a.x, a.y - 0.085, a.z + 0.03); A.foot.rotation.set(0, Math.atan2(d.x, d.z), 0);
      }
    };
  };

  X["leg-ext"] = {
    fam: "seat",
    A: { sh: 0.5, lean: -10, ptilt: -4, nod: 4, l: { A: [0.1, 0.13, 0.42], fq: [0, 0, 0], kp: [0, 0.3, 1] }, a: { W: [0.27, 0.52, 0.04], wf: true, e: [0.4, 0, -1], p: [-1, 0, 0], d: [0, -0.4, 1], grip: "handle", shrug: 0.4 } },
    B: { sh: 0.5, lean: -10, ptilt: -4, nod: 4, l: { A: [0.1, 0.62, 0.91], fq: [-75, 0, 0], kp: [0, 1, 0.2] }, a: { W: [0.27, 0.52, 0.04], wf: true, e: [0.4, 0, -1], p: [-1, 0, 0], d: [0, -0.4, 1], grip: "handle", shrug: 0.4 } },
    props: [["legExt"]], view: "profil", views: "up", tech: { knee: true }
  };
  X["leg-curl-assis"] = {
    fam: "seat",
    A: { sh: 0.5, lean: -12, ptilt: -4, nod: 4, l: { A: [0.1, 0.44, 0.86], fq: [-65, 0, 0], kp: [0, 1, 0.1] }, a: { W: [0.27, 0.52, 0.04], wf: true, e: [0.4, 0, -1], p: [-1, 0, 0], d: [0, -0.4, 1], grip: "handle", shrug: 0.4 } },
    B: { sh: 0.5, lean: -12, ptilt: -4, nod: 4, l: { A: [0.1, 0.2, 0.32], fq: [10, 0, 0], kp: [0, 0.3, 1] }, a: { W: [0.27, 0.52, 0.04], wf: true, e: [0.4, 0, -1], p: [-1, 0, 0], d: [0, -0.4, 1], grip: "handle", shrug: 0.4 } },
    props: [["legCurlSeat"]], view: "profil", views: "up", tech: { knee: true }
  };
  const PRONE = { inc: 180, bh: 0.605, pz: 0.3, nod: -14 }, PRONEA = { W: [0.2, 0.69, 1.02], e: [0.5, -1, -0.3], wf: true, p: [-1, 0, 0], d: [0, 0, 1], grip: "handle", shrug: 0.5 };
  X["leg-curl"] = {
    fam: "lie",
    A: { ...PRONE, l: { A: [0.09, 0.69, -0.6], fq: [90, 0, 0], kp: [0, -1, 0] }, a: PRONEA },
    B: { ...PRONE, l: { A: [0.09, 1.155, -0.09], fq: [210, 0, 0], kp: [0, -1, 0] }, a: PRONEA },
    props: [["legCurlLie"]], view: "profil", views: "up", tech: { knee: true }
  };
  X["leg-curl-debout"] = {
    fam: "stand",
    A: { lean: 8, ptilt: 6, lL: { st: 0.1 }, lR: { A: [0.1, 0.13, 0.0], fq: [10, 0, 0], kp: [0, 0, 1] }, a: { h: [-0.04, -0.28, 0.3], e: [0.3, -1, -0.3], p: [-1, 0, 0], d: [0, 0, 1], grip: "handle", shrug: 0.4 } },
    B: { lean: 8, ptilt: 6, lL: { st: 0.1 }, lR: { A: [0.1, 0.6, -0.38], fq: [100, 0, 0], kp: [0, -0.2, 1] }, a: { h: [-0.04, -0.28, 0.3], e: [0.3, -1, -0.3], p: [-1, 0, 0], d: [0, 0, 1], grip: "handle", shrug: 0.4 } },
    props: [["legCurlStand"]], view: "profil", views: "up", tech: { knee: true }
  };
  X["mollets-assis"] = {
    fam: "seat",
    A: { sh: 0.55, lean: 6, nod: 6, l: { B: [0.11, 0.1, 0.5], fq: [-22, 0, 0], kp: [0, 0.3, 1] }, a: { W: [0.2, 0.78, 0.36], wf: true, e: [0.5, -1, -0.3], p: [0, -1, 0], d: [0, -0.2, 1], grip: "handle", shrug: 0.4 } },
    B: { sh: 0.55, lean: 6, nod: 6, l: { B: [0.11, 0.1, 0.5], fq: [32, 0, 0], kp: [0, 0.3, 1] }, a: { W: [0.2, 0.84, 0.36], wf: true, e: [0.5, -1, -0.3], p: [0, -1, 0], d: [0, -0.2, 1], grip: "handle", shrug: 0.4 } },
    props: [["calfSeat"]], view: "profil", views: "up"
  };
  X["mollets-debout"] = {
    fam: "stand",
    A: { at: [0, 0.105, 0], l: { B: [0.1, 0.15, 0.1], fq: [-22, 0, 0], kp: [0, 0, 1] }, a: { h: [0.0, 0.08, 0.2], e: [0.5, -1, -0.2], p: [-1, 0, 0], d: [0, 0.3, 1], grip: "handle", shrug: 0.6 } },
    B: { at: [0, 0.158, 0], l: { B: [0.1, 0.15, 0.1], fq: [32, 0, 0], kp: [0, 0, 1] }, a: { h: [0.0, 0.08, 0.2], e: [0.5, -1, -0.2], p: [-1, 0, 0], d: [0, 0.3, 1], grip: "handle", shrug: 0.6 } },
    props: [["calfStand"]], view: "profil", views: "up"
  };
  const HIPA = { W: [0.3, 0.5, 0.05], wf: true, e: [0.4, 0, -1], p: [-1, 0, 0], d: [0, -0.3, 1], grip: "handle", shrug: 0.4 };
  const legIn = { A: [0.1, 0.25, 0.56], fq: [0, 0, 0], kp: [0, 0.3, 1] }, legOut = { A: [0.42, 0.25, 0.46], fq: [0, 0, 35], kp: [0.57, 0.3, 0.82] };
  X.abduction = {
    fam: "seat",
    A: { sh: 0.5, lean: -16, ptilt: -6, nod: 6, l: legIn, a: HIPA },
    B: { sh: 0.5, lean: -16, ptilt: -6, nod: 6, l: legOut, a: HIPA },
    props: [["hipM", { out: true }]], view: "face", views: "up"
  };
  X.adduction = {
    fam: "seat",
    A: { sh: 0.5, lean: -16, ptilt: -6, nod: 6, l: legOut, a: HIPA },
    B: { sh: 0.5, lean: -16, ptilt: -6, nod: 6, l: legIn, a: HIPA },
    props: [["hipM"]], view: "face", views: "up"
  };

  // levier dont l'axe passe par une articulation (hanche, taille) : coussin ou boudin placé par pad(F) à chaque image
  function jointLever(c, H, pad, o = {}) {
    const st = c.stat, F = c.F;
    st.add(hub(H, v3(1, 0, 0), 0.09, 0.06, MAT.black), hub(H.clone().add(v3(Math.sign(H.x) * 0.035, 0, 0)), v3(1, 0, 0), 0.04, 0.02, MAT.knob));
    const rl = o.cushion ? cushion(o.cushion[0], o.cushion[1], o.cushion[2], v3(), 0, MAT.pad, 0.03) : roller(o.len ?? 0.3, 0.065), r1 = Rod(0.03, MAT.black), r2 = Rod(0.025, MAT.black);
    c.dyn.add(rl, r1, r2);
    return () => {
      const q = pad(F), cen = q.c;
      if (o.cushion) { rl.position.copy(cen); rl.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(v3(1, 0, 0), q.n.clone().cross(v3(1, 0, 0)), q.n)); }
      else setRoller(rl, cen, v3(1, 0, 0));
      const half = o.cushion ? o.cushion[0] / 2 : (o.len ?? 0.3) / 2, end = v3(cen.x + Math.sign(H.x - cen.x) * half, cen.y, cen.z), Q = v3(H.x, cen.y, cen.z);
      r2.set(end, Q); r1.set(H, Q);
    };
  }
  // derrière le dos (dos du buste), à hauteur de spine02
  const behindBack = (F, d = 0.185) => { const { nrm } = chestAxes(F), c0 = F.P("spine02").clone().sub(nrm.clone().multiplyScalar(d)); c0.x = 0; return { c: c0, n: nrm.clone() }; };
  // hip thrust : dossier fixe sous les omoplates, coussin de hanches au bout d'un levier qui pivote devant
  PROPS.thrustM = c => {
    const F = c.F, st = c.stat; c.solve(0);
    const sh = F.P("spine03"), yB = 0.42, zB = sh.z - 0.05;
    st.add(cushion(1.0, 0.1, 0.26, v3(0, yB - 0.05, zB)), oval(v3(-0.4, 0.04, zB - 0.02), v3(-0.4, yB - 0.1, zB - 0.02), 0.07, 0.07, MAT.black), oval(v3(0.4, 0.04, zB - 0.02), v3(0.4, yB - 0.1, zB - 0.02), 0.07, 0.07, MAT.black));
    st.add(oval(v3(-0.4, 0.035, zB - 0.25), v3(-0.4, 0.035, zB + 1.1), 0.1, 0.06, MAT.black, v3(1, 0, 0)), oval(v3(0.4, 0.035, zB - 0.25), v3(0.4, 0.035, zB + 1.1), 0.1, 0.06, MAT.black, v3(1, 0, 0)));
    st.add(box(0.9, 0.02, 0.6, MAT.rubber, v3(0, 0.01, F.P("foot.L").z)));
    const H = v3(0, 0.32, zB + 1.05);
    for (const sx of [-1, 1]) st.add(oval(v3(sx * 0.4, 0.04, H.z), v3(sx * 0.4, H.y, H.z), 0.08, 0.08, MAT.black), hub(v3(sx * 0.4, H.y, H.z), v3(1, 0, 0), 0.07, 0.1, MAT.black));
    const pad = cushion(0.46, 0.09, 0.2, v3(), 0, MAT.pad, 0.035), arms = [Arm(0.8, 0.032, 0, 0.12, MAT.black), Arm(0.8, 0.032, 0, 0.12, MAT.black)], bar = Rod(0.028, MAT.black), hs = [Rod(0.019, MAT.rubber), Rod(0.019, MAT.rubber)];
    const horn = rod(v3(-0.55, H.y, H.z), v3(0.55, H.y, H.z), 0.025, MAT.steel), pl = [-1, 1].map(sx => { const d = disc(0.2, 0.04, MAT.plate, v3(sx * 0.5, H.y, H.z)); return d; });
    st.add(horn, ...pl);
    c.dyn.add(pad, ...arms, bar, ...hs);
    return () => {
      const { ax, nrm } = chestAxes(F), pel = F.P("pelvis"), cen = pel.clone().add(nrm.clone().multiplyScalar(0.16)).add(ax.clone().multiplyScalar(-0.04)); cen.x = 0;
      pad.position.copy(cen); pad.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(v3(1, 0, 0), nrm, v3(1, 0, 0).cross(nrm)));
      bar.set(v3(-0.4, cen.y, cen.z), v3(0.4, cen.y, cen.z));
      [-1, 1].forEach((sx, i) => { arms[i].set(v3(sx * 0.4, H.y, H.z), v3(sx * 0.4, cen.y, cen.z)); const g = grip(F, sx > 0 ? "L" : "R"); hs[i].set(g.c.clone().add(v3(0, 0, -0.06)), g.c.clone().add(v3(0, 0, 0.06))); });
    };
  };
  // extension de hanche debout (jambe droite) : appui de poitrine, levier derrière la cuisse, axe à la hanche
  PROPS.gluteM = c => {
    mseat(c, { noSeat: true, chest: true, chestL: 0.36 });
    const F = c.F, st = c.stat; c.solve(0);
    const h = F.P("thigh.R"), H = v3(h.x - 0.24, h.y, h.z);
    st.add(box(0.5, 0.04, 0.6, MAT.black, v3(0.1, 0.02, 0.05)));
    st.add(oval(v3(H.x - 0.03, 0.035, H.z), H.clone().add(v3(-0.03, 0, 0)), 0.08, 0.08, MAT.black));
    for (const S of ["L", "R"]) { const q = grip(F, S).c; st.add(rod(q.clone().add(v3(0, 0, -0.07)), q.clone().add(v3(0, 0, 0.07)), 0.019, MAT.rubber), oval(q.clone().add(v3(0, 0, 0.07)), v3(q.x, 0.04, q.z + 0.12), 0.04, 0.04, MAT.black)); }
    stackT(c, 0.85, 0.1, Math.PI / 2, "cote", v3(1, 0, 0));
    return jointLever(c, H, F => { const a = F.P("thigh.R"), b = F.P("shin.R"), d = b.clone().sub(a).normalize(), n = d.clone().cross(v3(1, 0, 0)).normalize(); return { c: a.clone().lerp(b, 0.72).sub(n.multiplyScalar(0.12)), n }; }, { len: 0.22 });
  };
  // crunch à la machine : poignées au-dessus des épaules sur des leviers qui pivotent à hauteur de taille
  PROPS.crunchM = c => {
    const s0 = mseat(c, { back: true, backL: 0.66 }), F = c.F, st = c.stat; c.solve(0);
    const w = F.P("spine01"), xH = 0.34, H = { L: v3(xH, w.y, w.z), R: v3(-xH, w.y, w.z) };
    for (const S of ["L", "R"]) st.add(hub(H[S], v3(1, 0, 0), 0.08, 0.06, MAT.black), oval(v3(H[S].x * 1.1, 0.04, H[S].z), H[S].clone().multiplyScalar(1).add(v3(Math.sign(H[S].x) * 0.03, 0, 0)), 0.07, 0.07, MAT.black));
    const a = F.P("foot.L"); const r = roller(0.36, 0.055); setRoller(r, v3(0, a.y + 0.09, a.z + 0.06), v3(1, 0, 0)); st.add(r);
    st.add(oval(v3(0, 0.04, a.z + 0.14), v3(0, a.y + 0.09, a.z + 0.06), 0.05, 0.05, MAT.black));
    stackT(c, 0.85, s0.zs - 0.2, Math.PI / 2, "cote", v3(1, 0, 0));
    const parts = {};
    for (const S of ["L", "R"]) { parts[S] = { a: Arm(0.6, 0.03, 0, -0.08, MAT.black), g: Rod(0.02, MAT.rubber) }; c.dyn.add(parts[S].a, parts[S].g); }
    return () => {
      for (const S of ["L", "R"]) {
        const g = grip(F, S), ax = g.ac.clone().multiplyScalar(g.ac.y >= 0 ? 1 : -1).normalize(), lo = g.c.clone().sub(ax.clone().multiplyScalar(0.07));
        parts[S].g.set(lo, g.c.clone().add(ax.clone().multiplyScalar(0.07)));
        parts[S].a.set(H[S], v3(H[S].x, lo.y, lo.z).lerp(lo, 0.6));
      }
    };
  };
  // rotation du buste : appui de poitrine et poignées qui tournent avec le buste, axe vertical au-dessus de la tête
  PROPS.rotM = c => {
    const s0 = mseat(c, {}), F = c.F, st = c.stat; c.solve(0);
    const sp = F.P("spine02"), yT = F.P("head").y + 0.3, top = v3(0, yT, sp.z), post = v3(0, yT, sp.z - 0.42);
    st.add(oval(v3(0, 0.04, post.z), post, 0.09, 0.11, MAT.black), oval(post, top, 0.08, 0.08, MAT.black, v3(0, 1, 0)), hub(top, UP, 0.08, 0.1, MAT.black), hub(top.clone().add(v3(0, 0.055, 0)), UP, 0.04, 0.02, MAT.knob));
    st.add(oval(v3(0, 0.035, post.z - 0.2), v3(0, 0.035, post.z + 0.4), 0.11, 0.07, MAT.black, v3(1, 0, 0)));
    for (const S of ["L", "R"]) { const k = F.P("shin." + S), r = roller(0.16, 0.055); setRoller(r, k.clone().add(v3(0, -0.03, 0.1)), v3(1, 0, 0)); st.add(r); }
    st.add(oval(v3(0, 0.04, F.P("shin.L").z + 0.2), v3(0, F.P("shin.L").y - 0.03, F.P("shin.L").z + 0.2), 0.06, 0.08, MAT.black), rod(v3(-0.2, F.P("shin.L").y - 0.03, F.P("shin.L").z + 0.16), v3(0.2, F.P("shin.L").y - 0.03, F.P("shin.L").z + 0.16), 0.02, MAT.black));
    stackT(c, 0.85, s0.zs - 0.35, Math.PI / 2, "cote", v3(1, 0, 0));
    const pad = cushion(0.34, 0.36, 0.09, v3(), 0, MAT.pad, 0.035), up = Rod(0.03, MAT.black), over = Rod(0.03, MAT.black), hs = [Rod(0.02, MAT.rubber), Rod(0.02, MAT.rubber)], hb = [Rod(0.022, MAT.black), Rod(0.022, MAT.black)];
    c.dyn.add(pad, up, over, ...hs, ...hb);
    return () => {
      const q = F.Qw[F.ix.spine02], fw = v3(0, 0, 1).applyQuaternion(q); fw.y = 0; fw.normalize();
      const cen = F.P("spine02").clone().add(fw.clone().multiplyScalar(0.18)); cen.y -= 0.02;
      pad.position.copy(cen); pad.rotation.set(0, Math.atan2(fw.x, fw.z), 0);
      const t1 = cen.clone().add(fw.clone().multiplyScalar(0.07)), t2 = v3(t1.x, yT, t1.z);
      up.set(t1, t2); over.set(t2, top);
      [["L", 0], ["R", 1]].forEach(([S, i]) => { const g = grip(F, S), ax = g.ac.clone().multiplyScalar(g.ac.y >= 0 ? 1 : -1); hs[i].set(g.c.clone().sub(ax.clone().multiplyScalar(0.07)), g.c.clone().add(ax.clone().multiplyScalar(0.07))); hb[i].set(g.c.clone().add(ax.clone().multiplyScalar(0.07)), t1.clone().lerp(t2, 0.12)); });
    };
  };
  // banc à 45° : appui des hanches, repose-pieds, boudin derrière les chevilles
  PROPS.hyper45 = c => {
    const F = c.F, st = c.stat; c.solve(0);
    const { ax, nrm } = chestAxes(F), a = F.P("thigh.L").clone().lerp(F.P("shin.L"), 0.16), legN = nrm.clone();
    const pc = v3(0, a.y, a.z).add(legN.clone().multiplyScalar(0.125));
    st.add(padAt(0.38, 0.26, 0.09, pc, ax, legN.clone().negate()));
    const an = F.P("foot.L"), yF = an.y - 0.08, zF = an.z;
    st.add(box(0.44, 0.03, 0.3, MAT.black, v3(0, yF - 0.015, zF + 0.04)), box(0.44, 0.006, 0.3, MAT.rubber, v3(0, yF + 0.003, zF + 0.04)));
    const back = ax.clone().multiplyScalar(-1).add(legN.clone().multiplyScalar(-1)).normalize();
    const rc = an.clone().add(v3(0, 0.07, -0.09)); rc.x = 0; const r = roller(0.36, 0.055); setRoller(r, rc, v3(1, 0, 0)); st.add(r);
    const beamLo = v3(0, yF - 0.06, zF + 0.05), beamHi = pc.clone().add(legN.clone().multiplyScalar(0.1));
    st.add(oval(beamLo, beamHi, 0.09, 0.07, MAT.black, v3(1, 0, 0)), oval(rc.clone().add(v3(0.2, 0, 0)), v3(0.2, yF - 0.04, rc.z), 0.04, 0.04, MAT.black), oval(rc.clone().add(v3(-0.2, 0, 0)), v3(-0.2, yF - 0.04, rc.z), 0.04, 0.04, MAT.black));
    st.add(oval(v3(0, 0.04, beamLo.z - 0.05), beamLo, 0.08, 0.06, MAT.black), oval(v3(0, 0.04, beamHi.z + 0.12), beamHi, 0.08, 0.06, MAT.black, v3(1, 0, 0)));
    for (const z of [beamLo.z - 0.05, beamHi.z + 0.12]) st.add(oval(v3(-0.3, 0.035, z), v3(0.3, 0.035, z), 0.1, 0.06, MAT.black, v3(0, 0, 1)));
    for (const sx of [-1, 1]) st.add(rod(pc.clone().add(v3(sx * 0.24, 0.0, 0.08)), pc.clone().add(v3(sx * 0.24, 0.12, 0.08)), 0.018, MAT.rubber));
    void back;
  };
  // extension du dos assis : boudin derrière le dos sur un levier dont l'axe passe par les hanches
  PROPS.backExtM = c => {
    const s0 = mseat(c, { railF: 0.6 }), F = c.F, st = c.stat; c.solve(0);
    const h = F.P("thigh.R"), H = v3(h.x - 0.24, h.y, h.z);
    const k = F.P("shin.L").clone().add(F.P("shin.R")).multiplyScalar(0.5), tp = v3(0, k.y + 0.12, k.z - 0.15), r = roller(0.38, 0.06); setRoller(r, tp, v3(1, 0, 0)); st.add(r);
    st.add(oval(v3(0, 0.04, tp.z + 0.12), v3(0, tp.y, tp.z + 0.1), 0.06, 0.08, MAT.black), rod(v3(-0.2, tp.y, tp.z), v3(0.2, tp.y, tp.z + 0.0), 0.02, MAT.black));
    const a = F.P("foot.L"); st.add(box(0.5, 0.03, 0.3, MAT.black, v3(0, a.y - 0.09, a.z + 0.04)), oval(v3(0, 0.035, s0.zs), v3(0, a.y - 0.1, a.z + 0.04), 0.08, 0.05, MAT.black, v3(1, 0, 0)));
    st.add(oval(v3(H.x - 0.03, 0.035, H.z), H.clone().add(v3(-0.03, 0, 0)), 0.08, 0.08, MAT.black));
    stackT(c, 0.85, s0.zs - 0.3, Math.PI / 2, "cote", v3(1, 0, 0));
    return jointLever(c, H, F => behindBack(F, 0.19), { len: 0.32 });
  };
  // presse à cuisses à 45° : dossier incliné, chariot sur deux rails, plateau sous les pieds (balls : sous l'avant des pieds)
  PROPS.press45 = (c, o = {}) => {
    const s0 = mseat(c, { back: true, backL: 0.86, railF: 0.3 }), F = c.F, st = c.stat;
    const r = v3(0, Math.SQRT1_2, Math.SQRT1_2), m = v3(0, Math.SQRT1_2, -Math.SQRT1_2);
    const feet = () => { const pts = o.balls ? ["toes.L", "toes.R"] : ["foot.L", "foot.R"]; return F.P(pts[0]).clone().add(F.P(pts[1])).multiplyScalar(0.5); };
    c.solve(1); const f1 = feet(); c.solve(0); const f0 = feet();
    // le chariot glisse sur les rails : position le long des rails donnée par les pieds, plateau sous l'avant des pieds (balls) ou sous les pieds entiers
    const mB = o.balls ? Math.min(f0.dot(m), f1.dot(m)) + 0.16 : f0.dot(m) - 0.06, rOff = o.balls ? 0.06 : 0.1;
    const lo = f0.clone().sub(r.clone().multiplyScalar(0.5)).sub(m.clone().multiplyScalar(0.3)), hi = f0.clone().add(r.clone().multiplyScalar(1.0)).sub(m.clone().multiplyScalar(0.3));
    for (const sx of [-1, 1]) {
      st.add(oval(v3(sx * 0.28, lo.y, lo.z), v3(sx * 0.28, hi.y, hi.z), 0.07, 0.1, MAT.black, v3(1, 0, 0)));
      st.add(oval(v3(sx * 0.28, 0.04, hi.z), v3(sx * 0.28, hi.y, hi.z), 0.08, 0.08, MAT.black));
      st.add(oval(v3(sx * 0.28, 0.035, s0.zs - 0.3), v3(sx * 0.28, 0.035, hi.z + 0.2), 0.1, 0.06, MAT.black, v3(1, 0, 0)));
    }
    st.add(oval(v3(-0.28, 0.035, hi.z), v3(0.28, 0.035, hi.z), 0.1, 0.06, MAT.black, v3(0, 0, 1)), oval(v3(-0.28, lo.y, lo.z), v3(0.28, lo.y, lo.z), 0.07, 0.07, MAT.black, v3(0, 1, 0)));
    st.add(oval(v3(0, 0.04, lo.z), v3(0, lo.y, lo.z), 0.08, 0.08, MAT.black));
    for (const sx of [-1, 1]) st.add(rod(v3(sx * 0.27, s0.ys - 0.03, s0.zs - 0.1), v3(sx * 0.27, s0.ys - 0.03, s0.zs + 0.14), 0.018, MAT.rubber));
    const sled = new T.Group(), q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(v3(-1, 0, 0), m, r.clone().negate())); // repère direct : z vers le pratiquant
    sled.add(box(0.62, 0.52, 0.04, MAT.black, v3(0, 0.08, 0)), box(0.62, 0.52, 0.006, MAT.rubber, v3(0, 0.08, 0.023)));
    for (const sx of [-1, 1]) {
      // flancs du chariot ; disques en haut et en arrière du plateau, pour laisser voir les pieds de profil
      sled.add(box(0.035, 0.6, 0.4, MAT.orange, v3(sx * 0.33, 0.02, -0.21)));
      sled.add(rod(v3(sx * 0.35, 0.2, -0.3), v3(sx * 0.62, 0.2, -0.3), 0.025, MAT.steel));
      const d = shadow(new T.Mesh(new T.CylinderGeometry(0.225, 0.225, 0.04, 28), MAT.plate)); d.rotation.z = Math.PI / 2; d.position.set(sx * 0.46, 0.2, -0.3); sled.add(d);
    }
    sled.add(box(0.7, 0.05, 0.4, MAT.orange, v3(0, -0.28, -0.21)));
    sled.quaternion.copy(q); c.dyn.add(sled);
    return () => { const f = feet(); sled.position.copy(r).multiplyScalar(f.dot(r) + rOff).add(m.clone().multiplyScalar(mB)); sled.position.x = 0; };
  };
  // presse horizontale : dossier incliné, plateau vertical sur un chariot qui recule vers la tour
  PROPS.pressH = c => {
    const s0 = mseat(c, { back: true, backL: 0.84, railF: 1.3 }), F = c.F, st = c.stat;
    c.solve(1); const fB = F.P("foot.L").clone().add(F.P("foot.R")).multiplyScalar(0.5), zT = fB.z + 0.55;
    stackT(c, 0, zT, 0, "face");
    st.add(oval(v3(0, 0.36, s0.zs + 0.2), v3(0, 0.36, zT - 0.15), 0.08, 0.08, MAT.black, v3(0, 1, 0)), oval(v3(0, 0.035, s0.zs + 0.2), v3(0, 0.36, s0.zs + 0.2), 0.08, 0.08, MAT.black));
    for (const sx of [-1, 1]) st.add(rod(v3(sx * 0.27, s0.ys - 0.03, s0.zs - 0.1), v3(sx * 0.27, s0.ys - 0.03, s0.zs + 0.14), 0.018, MAT.rubber));
    const plate = new T.Group();
    plate.add(box(0.6, 0.62, 0.04, MAT.black, v3(0, 0, 0)), box(0.6, 0.62, 0.006, MAT.rubber, v3(0, 0, -0.023)), box(0.08, 0.3, 0.3, MAT.black, v3(0, -0.4, 0.14)));
    c.dyn.add(plate);
    return () => { const f = F.P("foot.L").clone().add(F.P("foot.R")).multiplyScalar(0.5); plate.position.set(0, f.y + 0.06, f.z + 0.1); plate.rotation.x = -0.17; };
  };
  // hack squat : dossier et appuis d'épaules sur un chariot qui glisse sur des rails à 45°, plateau incliné
  PROPS.hackM = (c, o = {}) => {
    const F = c.F, st = c.stat;
    const padAtK = k => { c.solve(k); return behindBack(F, 0.165).c; };
    const p0 = padAtK(0), p1 = padAtK(1);
    c.solve(0);
    const an = F.P("foot.L").clone().add(F.P("foot.R")).multiplyScalar(0.5);
    st.add(padAt(0.62, 0.5, 0.05, v3(0, an.y - 0.1, an.z + 0.07), v3(0, Math.sin(o.plate ?? 0.33), -Math.cos(o.plate ?? 0.33)).negate(), v3(0, Math.cos(o.plate ?? 0.33), Math.sin(o.plate ?? 0.33)), MAT.black, 0.01));
    st.add(box(0.8, 0.04, 1.6, MAT.black, v3(0, 0.02, an.z - 0.4)));
    const parts = { back: cushion(0.4, 0.7, 0.09, v3(), 0, MAT.pad, 0.035), sh: [cushion(0.12, 0.08, 0.24, v3(), 0, MAT.pad, 0.03), cushion(0.12, 0.08, 0.24, v3(), 0, MAT.pad, 0.03)], fr: Rod(0.035, MAT.black), hs: [Rod(0.02, MAT.rubber), Rod(0.02, MAT.rubber)] };
    c.dyn.add(parts.back, ...parts.sh, parts.fr, ...parts.hs);
    if (o.pend) { // pendule : levier depuis un pivot en arrière, en haut
      const P = pivotFor(p0, p1, { z: o.pz ?? -1.05 });
      st.add(oval(v3(-0.45, 0.04, P.z), v3(-0.45, P.y, P.z), 0.09, 0.1, MAT.black), oval(v3(0.45, 0.04, P.z), v3(0.45, P.y, P.z), 0.09, 0.1, MAT.black), oval(v3(-0.45, P.y, P.z), v3(0.45, P.y, P.z), 0.08, 0.08, MAT.black, v3(0, 1, 0)));
      st.add(hub(P, v3(1, 0, 0), 0.08, 0.24, MAT.black));
      stackT(c, 0.85, P.z + 0.3, Math.PI / 2, "cote", v3(1, 0, 0));
      const lev = Arm(1.0, 0.04, 0, -0.15, MAT.black); c.dyn.add(lev);
      parts.lev = (cen, n) => lev.set(P, cen.clone().sub(n.clone().multiplyScalar(0.07)));
    } else {
      const dir = p1.clone().sub(p0).normalize(), back = v3(0, -dir.z, dir.y); if (back.z > 0) back.negate();
      const a = p0.clone().sub(dir.clone().multiplyScalar(0.55)).add(back.clone().multiplyScalar(0.12)), b = p1.clone().add(dir.clone().multiplyScalar(0.35)).add(back.clone().multiplyScalar(0.12));
      for (const sx of [-1, 1]) st.add(oval(v3(sx * 0.2, a.y, a.z), v3(sx * 0.2, b.y, b.z), 0.07, 0.07, MAT.black, v3(1, 0, 0)));
      st.add(oval(v3(-0.3, 0.04, a.z), v3(-0.2, a.y, a.z), 0.08, 0.08, MAT.black), oval(v3(0.3, 0.04, a.z), v3(0.2, a.y, a.z), 0.08, 0.08, MAT.black));
      stackT(c, 0.85, a.z, Math.PI / 2, "cote", v3(1, 0, 0));
    }
    return () => {
      const { ax, nrm } = chestAxes(F), q = behindBack(F, 0.165), cen = q.c.clone().add(ax.clone().multiplyScalar(0.06));
      parts.back.position.copy(cen); parts.back.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(v3(1, 0, 0), ax, v3(1, 0, 0).cross(ax)));
      const s = F.P("upperarm.L");
      [-1, 1].forEach((sx, i) => { parts.sh[i].position.set(sx * 0.13, s.y + 0.09, s.z); parts.sh[i].quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(v3(1, 0, 0), ax, v3(1, 0, 0).cross(ax))); });
      parts.fr.set(cen.clone().add(ax.clone().multiplyScalar(0.34)).sub(nrm.clone().multiplyScalar(0.06)), cen.clone().sub(ax.clone().multiplyScalar(0.36)).sub(nrm.clone().multiplyScalar(0.06)));
      [["L", 0], ["R", 1]].forEach(([S, i]) => { const g = grip(F, S), ax2 = g.ac.clone().multiplyScalar(g.ac.y >= 0 ? 1 : -1); parts.hs[i].set(g.c.clone().sub(ax2.clone().multiplyScalar(0.07)), g.c.clone().add(ax2.clone().multiplyScalar(0.07))); });
      if (parts.lev) parts.lev(cen, nrm);
    };
  };

  X["hip-thrust-machine"] = {
    fam: "lie",
    A: { inc: 30, bh: 0.14, pz: 0.08, st: 0.2, fz: 0.5, nod: -20, a: { W: [0.33, 0.39, 0.2], e: [0.6, 0.5, -0.2], wf: true, p: [-1, 0, 0], d: [0, 0.2, 1], grip: "handle", shrug: 0.3 } },
    B: { inc: 3, bh: 0.38, pz: 0.05, st: 0.2, fz: 0.5, nod: -40, a: { W: [0.33, 0.64, 0.1], e: [0.6, 0.5, -0.2], wf: true, p: [-1, 0, 0], d: [0, 0.2, 1], grip: "handle", shrug: 0.3 } },
    props: [["thrustM"]], view: "profil", views: "up", tech: { knee: true, torso: "h" }
  };
  X["fessiers-machine"] = {
    fam: "stand",
    A: { lean: 35, ptilt: 22, sq: 0.03, bk: 0.05, nod: -18, lL: { st: 0.1 }, lR: { A: [0.1, 0.37, 0.22], fq: [20, 0, 0], kp: [0, 0, 1] }, a: { W: [0.24, 1.08, 0.42], wf: true, e: [0.3, -1, -0.3], p: [-1, 0, 0], d: [0, 0, 1], grip: "handle", shrug: 0.4 } },
    B: { lean: 35, ptilt: 22, sq: 0.03, bk: 0.05, nod: -18, lL: { st: 0.1 }, lR: { A: [0.1, 0.19, -0.49], fq: [60, 0, 0], kp: [0, -0.3, 1] }, a: { W: [0.24, 1.08, 0.42], wf: true, e: [0.3, -1, -0.3], p: [-1, 0, 0], d: [0, 0, 1], grip: "handle", shrug: 0.4 } },
    props: [["gluteM"]], view: "profil", views: "up"
  };
  const CRUNCHA = { h: [-0.07, 0.14, 0.04], e: [0.3, -0.6, 1], p: [-1, 0, 0], d: [0, 1, 0.1], grip: "handle", shrug: 0.6 };
  X["crunch-machine"] = {
    fam: "seat",
    A: { sh: 0.48, lean: 0, fz: 0.45, fy: 0.0, st: 0.15, nod: 2, a: CRUNCHA },
    B: { sh: 0.48, lean: 32, ptilt: 6, fz: 0.45, fy: 0.0, st: 0.15, nod: 12, a: CRUNCHA },
    props: [["crunchM"]], view: "profil", views: "up", tech: { torso: "v" }
  };
  const ROTA = { h: [-0.1, -0.15, 0.3], e: [0.5, -1, -0.3], p: [-1, 0, 0], d: [0, 0, 1], grip: "handle", shrug: 0.4 };
  X["rotation-buste"] = {
    fam: "seat",
    A: { sh: 0.5, fz: 0.42, st: 0.14, a: ROTA },
    B: { sh: 0.5, fz: 0.42, st: 0.14, twist: 48, hturn: 8, a: ROTA },
    props: [["rotM"]], view: "34", views: "up"
  };
  const CROSS = { h: [-0.2, -0.12, 0.13], e: [0.5, -0.7, 0.2], p: [0, 0, -1], d: [-0.7, 0.7, 0], grip: "relax", shrug: 0.4 };
  X["extension-lombaires"] = {
    fam: "lie",
    A: { inc: 135, bh: 0.731, pz: 0.246, ptilt: 70, lean: 82, nod: 12, l: { A: [0.1, 0.21, -0.39], fq: [0, 0, 0], kp: [0, -0.7, 0.7] }, a: CROSS },
    B: { inc: 135, bh: 0.731, pz: 0.246, ptilt: 0, lean: 0, nod: 0, l: { A: [0.1, 0.21, -0.39], fq: [0, 0, 0], kp: [0, -0.7, 0.7] }, a: CROSS },
    props: [["hyper45"]], view: "profil", views: "up", tech: { torso: "h" }
  };
  X["lombaires-machine"] = {
    fam: "seat",
    A: { sh: 0.48, lean: 34, ptilt: 16, nod: 10, fz: 0.48, fy: 0.08, st: 0.15, a: CROSS },
    B: { sh: 0.48, lean: -8, ptilt: -4, nod: 0, fz: 0.48, fy: 0.08, st: 0.15, a: CROSS },
    props: [["backExtM"]], view: "profil", views: "up", tech: { torso: "v" }
  };
  X["crunch-decline"] = {
    fam: "lie",
    A: { ...DEC, nod: 6, a: TEMPES },
    B: { ...DEC, lean: 40, nod: 16, a: TEMPES },
    props: [["benchA", { flat: true, front: 0.22, L: 1.12, rollers: [0.48, 0.66] }]], view: "profil", views: "up", tech: { torso: "h" }
  };
  // presses à cuisses : le plateau cache le pratiquant de face, d'où un 3/4 pris de derrière
  const PRESSV = [["profil", "Profil", 90, 8], ["34", "3/4", 120, 22], ["dessus", "Dessus", 95, 55], ["gauche", "Gauche", -120, 22]];
  const P45 = { inc: 30, bh: 0.335, pz: 0, nod: 14 }, P45A = { W: [0.3, 0.46, 0.1], wf: true, e: [0.5, 0, -1], p: [-1, 0, 0], d: [0, -0.2, 1], grip: "handle", shrug: 0.4 };
  X.presse = {
    fam: "lie",
    A: { ...P45, l: { A: [0.12, 0.874, 0.424], fq: [-135, 0, 0], kp: [0.15, 0.7, -0.7] }, a: P45A },
    B: { ...P45, l: { A: [0.12, 1.09, 0.64], fq: [-135, 0, 0], kp: [0.15, 0.7, -0.7] }, a: P45A },
    props: [["press45"]], view: "profil", views: PRESSV, tech: { knee: true }
  };
  X["mollets-presse"] = {
    fam: "lie",
    A: { ...P45, l: { A: [0.12, 1.092, 0.642], fq: [-146, 0, 0], kp: [0.15, 0.7, -0.7] }, a: P45A },
    B: { ...P45, l: { A: [0.12, 1.092, 0.642], fq: [-86, 0, 0], kp: [0.15, 0.7, -0.7] }, a: P45A },
    props: [["press45", { balls: true }]], view: "profil", views: PRESSV
  };
  X["presse-horizontale"] = {
    fam: "seat",
    A: { sh: 0.45, lean: -22, ptilt: -10, nod: 10, l: { A: [0.12, 0.66, 0.6], fq: [-80, 0, 0], kp: [0.1, 1, 0.2] }, a: { W: [0.3, 0.5, 0.06], wf: true, e: [0.5, 0, -1], p: [-1, 0, 0], d: [0, -0.3, 1], grip: "handle", shrug: 0.4 } },
    B: { sh: 0.45, lean: -22, ptilt: -10, nod: 10, l: { A: [0.12, 0.66, 0.9], fq: [-80, 0, 0], kp: [0.1, 1, 0.2] }, a: { W: [0.3, 0.5, 0.06], wf: true, e: [0.5, 0, -1], p: [-1, 0, 0], d: [0, -0.3, 1], grip: "handle", shrug: 0.4 } },
    props: [["pressH"]], view: "profil", views: PRESSV, tech: { knee: true }
  };
  const HACKA = { h: [0.13, 0.1, 0.08], e: [0.6, -1, 0.2], p: [-1, 0, 0], d: [0, 0.3, 1], grip: "handle", shrug: 0.5 };
  X["hack-squat"] = {
    fam: "stand",
    A: { at: [0, -0.019, -0.161], lean: -45, ptilt: -40, nod: 22, l: { A: [0.12, 0.14, 0.2], fq: [-18, 0, 0], kp: [0.15, 0, 1] }, a: HACKA },
    B: { at: [0, -0.276, 0.096], lean: -45, ptilt: -30, nod: 22, l: { A: [0.12, 0.14, 0.2], fq: [-18, 0, 0], kp: [0.15, 0, 1] }, a: HACKA },
    props: [["hackM"]], view: "profil", views: "up", tech: { knee: true }
  };
  X["pendulum-squat"] = {
    fam: "stand",
    A: { at: [0, -0.017, -0.1], lean: -18, ptilt: -12, nod: 8, l: { A: [0.12, 0.14, 0.25], fq: [-14, 0, 0], kp: [0.15, 0, 1] }, a: HACKA },
    B: { at: [0, -0.42, 0.06], lean: -8, ptilt: 8, nod: 0, l: { A: [0.12, 0.14, 0.25], fq: [-14, 0, 0], kp: [0.15, 0, 1] }, a: HACKA },
    props: [["hackM", { pend: true, plate: 0.25 }]], view: "profil", views: "up", tech: { knee: true }
  };
})();
