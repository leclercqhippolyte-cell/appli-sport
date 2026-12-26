// Partie navigateur de tools/controle.mjs : planches et mesures d'un exercice.
(function () {
  "use strict";
  const T = window.THREE, A3 = window.Anim3D, BD = window.Body3D, { v3 } = BD, D = 180 / Math.PI;
  const ang = (a, b) => a.angleTo(b) * D;
  let R0 = null;
  function rendu(t) {
    if (!R0) {
      R0 = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      R0.outputColorSpace = T.SRGBColorSpace; R0.toneMapping = T.NeutralToneMapping;
      R0.shadowMap.enabled = true; R0.shadowMap.type = T.PCFShadowMap; R0.setClearColor(0xf1f2f4, 1);
    }
    R0.setPixelRatio(1); R0.setSize(t, t);
    return R0;
  }
  const phases = (spec, ks) => (spec.alt ? [0, 1] : ks);
  async function planche(ids, o) {
    const t = o.t, blocs = [];
    for (const id of ids) {
      const st = A3.stage(await A3.load("3d/", id), id), r = rendu(t);
      const vues = o.vues || st.views.map(v => [v[2], v[3]]), ks = phases(st.spec, o.ks);
      const c = document.createElement("canvas"), g = c.getContext("2d");
      c.width = t * vues.length; c.height = t * ks.length + 18;
      g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, 18); g.fillStyle = "#000"; g.font = "bold 14px sans-serif"; g.fillText(id, 4, 14);
      ks.forEach((k, i) => vues.forEach(([az, el], j) => {
        st.set(k); st.view(az, el, 1);
        if (o.zoom) {
          const p = st.F.P(o.zoom[0]), cam = st.camera, d = cam.position.clone().sub(p).normalize();
          const a = az / D, e = el / D; d.set(-Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
          cam.position.copy(p).add(d.multiplyScalar(o.zoom[1] / Math.tan(cam.fov / 2 / D))); cam.lookAt(p); cam.updateMatrixWorld();
        }
        r.render(st.scene, st.camera);
        g.drawImage(r.domElement, j * t, 18 + i * t);
      }));
      st.dispose(); blocs.push(c);
    }
    const nc = Math.min(o.cols || 1, blocs.length), w = Math.max(...blocs.map(b => b.width)), h = Math.max(...blocs.map(b => b.height)), f = document.createElement("canvas");
    f.width = (w + 6) * nc; f.height = h * Math.ceil(blocs.length / nc);
    const g = f.getContext("2d");
    blocs.forEach((b, i) => g.drawImage(b, (i % nc) * (w + 6), Math.floor(i / nc) * h));
    return f.toDataURL("image/jpeg", 0.85).split(",")[1];
  }

  // capsules du corps, pour repérer le matériel qui traverse un membre ou le buste
  const CAPS = [["head", "head", 0.075], ["forearm", "hand", 0.03], ["upperarm", "forearm", 0.038], ["thigh", "shin", 0.055], ["shin", "foot", 0.04]];
  async function mesures(id) {
    const st = A3.stage(await A3.load("3d/", id), id), F = st.F, out = {}, spec = st.spec;
    // garde le pire de chaque anomalie sur le mouvement
    const note = (cle, val, txt, k) => { if (!out[cle] || Math.abs(val) > Math.abs(out[cle][0])) out[cle] = [val, `${txt} (k = ${k})`]; };
    const cibles = {};
    const cotes = spec.alt || !["aL", "aR", "lL", "lR"].some(c => spec.A[c] || (spec.B && spec.B[c])) ? ["L"] : ["L", "R"]; // pose symétrique : un côté suffit
    const arm0 = F._arm.bind(F), leg0 = F._leg.bind(F);
    F._arm = (S, A, q) => { const w = A.w.clone(); arm0(S, A, q); cibles["a" + S] = spec.drive ? w : A.w.clone(); } /* coude imposé (fl) : la main libre a une cible recalculée */;
    F._leg = (S, L, q) => { cibles["l" + S] = L.a.clone(); leg0(S, L, q); };
    const ks = spec.alt ? [0, 0.25, 0.5, 0.75, 1] : [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];
    let prev = null; const ecarts = [], pt = v3();
    const pos = F.mesh.geometry.attributes.position, pas = 7;
    // os qui se retourne d'un coup entre deux instants voisins
    const avant = {};
    for (let i = 0; i <= 24; i++) {
      st.set(i / 24);
      let pire = 25, os = "";
      for (const n in F.ix) { const q = F.Qw[F.ix[n]], t = avant[n] ? q.angleTo(avant[n]) * D : 0; if (t > pire + 1) { pire = t; os = n; } avant[n] = q.clone(); }
      if (os) note("saut", pire, `${os} tourne de ${pire.toFixed(0)}° en 1/24 du mouvement`, (i / 24).toFixed(2));
    }
    st.set(0.01); // la scène est déjà en k = 0 : sans ce détour, la première pose ne serait pas relevée
    for (const k of ks) {
      st.set(k);
      const qc = F.Qw[F.ix.spine01], qci = qc.clone().invert(), qp = F.Qw[F.ix.pelvis], qpi = qp.clone().invert();
      const up = q => v3(0, 1, 0).applyQuaternion(q);
      const dos = ang(up(qp), up(qc)); if (dos > 45) note("dos", dos, `dos plié de ${dos.toFixed(0)}° entre bassin et buste`, k);
      const cou = ang(up(F.Qw[F.ix.head]), up(qc)); if (cou > 45) note("cou", cou, `cou plié de ${cou.toFixed(0)}°`, k);
      for (const S of cotes) {
        const s = S === "L" ? 1 : -1, sh = F.P("upperarm." + S), el = F.P("forearm." + S), wr = F.P("hand." + S), A0 = F.arm[S];
        const dm = cibles["a" + S].distanceTo(wr); if (dm > 0.008) note("portee" + S, dm, `main ${S} à ${(dm * 100).toFixed(1)} cm de sa cible (bras trop court)`, k);
        const u = el.clone().sub(sh).normalize(), f = wr.clone().sub(el).normalize(), coude = ang(u, f);
        if (coude > 148) note("coude" + S, coude, `coude ${S} fléchi de ${coude.toFixed(0)}°`, k);
        // rotation de l'épaule : avant-bras comparé à sa position neutre, transportée depuis le bras pendant
        const ul = u.clone().applyQuaternion(qci), sw = new T.Quaternion().setFromUnitVectors(v3(0, -1, 0), ul);
        if (coude > 25) {
          const fl = f.clone().applyQuaternion(qci).applyQuaternion(sw.clone().invert()); // repère bras pendant
          const ext = Math.atan2(fl.x * s, fl.z) * D; // + : rotation externe
          const elev = ang(ul, v3(0, -1, 0)), plan = Math.atan2(ul.z, ul.x * s) * D; // 0 = côté, 90 = devant
          if (elev < 150 && (ext > 100 || ext < -95)) note("rot" + S, ext, `épaule ${S} : rotation ${ext > 0 ? "externe" : "interne"} de ${Math.abs(ext).toFixed(0)}°`, k);
          if (elev > 60 && elev < 120 && plan < -35) note("arr" + S, plan, `bras ${S} trop en arrière (${plan.toFixed(0)}°)`, k);
        }
        const hd = A0.hd.clone().applyQuaternion(F.Qw[F.ix["hand." + S]]), pm = A0.palm.clone().applyQuaternion(F.Qw[F.ix["hand." + S]]);
        const poignet = ang(f, hd), dansPlan = Math.asin(Math.max(-1, Math.min(1, f.clone().cross(hd).dot(pm)))) * D;
        if (poignet > 55) note("poignet" + S, poignet, `poignet ${S} cassé de ${poignet.toFixed(0)}°`, k);
        else if (Math.abs(dansPlan) > 32) note("devie" + S, dansPlan, `poignet ${S} dévié de côté de ${Math.abs(dansPlan).toFixed(0)}°`, k);
        // pronation : rotation de la main autour de l'avant-bras, 0 = pouce vers le biceps
        if (coude > 20) {
          const n = u.clone().cross(f).normalize(); // axe du coude
          const p2 = pm.clone().sub(f.clone().multiplyScalar(pm.dot(f))).normalize(), int = u.clone().negate(); int.sub(f.clone().multiplyScalar(int.dot(f))).normalize();
          const pr = Math.atan2(p2.dot(n) * -s, p2.dot(int)) * D; // 0 : paume vers le biceps (supination), ±90 neutre
          out["_pr" + S + k] = [0, ""]; (st.pr = st.pr || []).push(`${S}${k}:${pr.toFixed(0)}`);
          if (pr > 15 && pr < 165) note("pron" + S, pr, `avant-bras ${S} tourné du mauvais côté (${pr.toFixed(0)}°)`, k);
        }
        const hi = F.P("thigh." + S), kn = F.P("shin." + S), an = F.P("foot." + S);
        const dl = cibles["l" + S].distanceTo(an); if (dl > 0.008) note("jambe" + S, dl, `pied ${S} à ${(dl * 100).toFixed(1)} cm de sa cible (jambe trop courte)`, k);
        const cu = kn.clone().sub(hi).normalize(), ti = an.clone().sub(kn).normalize(), genou = ang(cu, ti);
        if (genou > 145) note("genou" + S, genou, `genou ${S} fléchi de ${genou.toFixed(0)}°`, k);
        const cl = cu.clone().applyQuaternion(qpi), hf = Math.atan2(cl.z, -cl.y) * D, ab = Math.asin(cl.x * s) * D;
        if (hf < -25 && hf > -170) note("ext" + S, hf, `hanche ${S} en extension de ${(-hf).toFixed(0)}°`, k);
        if (hf > 130) note("fl" + S, hf, `hanche ${S} fléchie de ${hf.toFixed(0)}°`, k);
        if (ab > 50 || ab < -25) note("ab" + S, ab, `cuisse ${S} écartée de ${ab.toFixed(0)}°`, k);
        // pied par rapport au tibia : 0 = à angle droit, + = pointe tendue
        const pf = F.Qw[F.ix["foot." + S]], orteil = v3(0, 0, 1).applyQuaternion(pf), cheville = ang(ti, orteil);
        const fl2 = 90 - cheville; // + pointe tendue (plantaire)
        if (fl2 > 58 || fl2 < -38) note("chev" + S, fl2, `cheville ${S} ${fl2 > 0 ? "tendue" : "fléchie"} de ${Math.abs(fl2).toFixed(0)}°`, k);
        const tors = Math.asin(Math.max(-1, Math.min(1, orteil.dot(cu.clone().cross(ti).normalize())))) * D;
        if (genou > 20 && Math.abs(tors) > 35) note("tors" + S, tors, `pied ${S} tourné de ${Math.abs(tors).toFixed(0)}° par rapport au genou`, k);
      }
      // mains reliées par une barre : écart constant
      const gl = st.gripNow("L"), gr = st.gripNow("R"); ecarts.push(gl.distanceTo(gr));
      // vitesse des coudes : saut entre deux images
      const E = ["forearm.L", "forearm.R", "shin.L", "shin.R"].map(n => F.P(n).clone());
      if (prev && !spec.alt) E.forEach((e, i) => { const d = e.distanceTo(prev[i]); if (d > 0.2) note("saut" + i, d, `${i < 2 ? "coude" : "genou"} qui saute de ${(d * 100).toFixed(0)} cm`, k); });
      prev = E;
      // peau sous le sol, matériel traversé
      let bas = 0, bn = "";
      st.scene.updateMatrixWorld(true); F.mesh.skeleton.update();
      for (let i = 0; i < pos.count; i += pas) { F.mesh.getVertexPosition(i, pt); pt.applyMatrix4(F.mesh.matrixWorld); if (pt.y < bas) { bas = pt.y; bn = F.names[F.mesh.geometry.attributes.skinIndex.getX(i)]; } }
      if (bas < -0.015) note("sol", bas, `peau ${(-bas * 100).toFixed(1)} cm sous le sol (${bn})`, k);
      const caps = [];
      for (const [a, b, r] of CAPS) for (const S of a === "head" ? [""] : cotes.map(c => "." + c)) { const p = F.P(a + S).clone(), q = a === "head" ? F.P("head").clone().add(v3(0, 0.13, 0.02).applyQuaternion(F.Qw[F.ix.head])) : F.P(b + S).clone(); if (a === "head") p.lerp(q, 0.4); if (a === "forearm") q.lerp(p, 0.25); caps.push([a + S, p, q, r]); }
      for (const [a, b, r] of [["pelvis", "spine03", 0.08], ["spine03", "spine01", 0.085]]) caps.push(["buste", F.P(a).clone(), F.P(b).clone(), r]);
      const w = v3();
      const loin = (a, b) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, px = w.x - a.x, py = w.y - a.y, pz = w.z - a.z, t = Math.min(1, Math.max(0, (px * x + py * y + pz * z) / (x * x + y * y + z * z))); return Math.hypot(px - x * t, py - y * t, pz - z * t); };
      for (const gp of [st.scene.children.filter(o => o.isGroup && o !== F.root)].flat()) gp.traverse(m => {
        if (!m.isMesh || m.userData.horsCadre || !m.visible) return;
        const P = m.geometry.attributes.position, I = m.geometry.index, n = I ? I.count : P.count, v = [v3(), v3(), v3()];
        if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
        const fin = m.geometry.type === "CylinderGeometry" || m.geometry.type === "BoxGeometry"; // grandes faces : points intérieurs
        for (let i = 0; i < n; i += 3) {
          for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(P, I ? I.getX(i + j) : i + j).applyMatrix4(m.matrixWorld);
          const N = fin ? Math.min(14, Math.ceil(Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])) / 0.05)) : 1;
          for (let x = 0; x <= N; x++) for (let y = 0; y <= N - x; y++) {
            w.copy(v[0]).multiplyScalar(x / N).addScaledVector(v[1], y / N).addScaledVector(v[2], (N - x - y) / N);
            for (const [nom, a, b, r] of caps) { const d = r - loin(a, b); if (d > 0.02) note("mat" + nom, d, `matériel ${(d * 100).toFixed(1)} cm dans ${nom} en [${w.toArray().map(x => x.toFixed(2))}]`, k); }
          }
        }
      });
    }
    const e0 = Math.min(...ecarts), e1 = Math.max(...ecarts), barre = (spec.props || []).some(p => ["barhands", "ez", "barback", "kb", "wheel", "db2", "smith"].includes(p[0]) || ["bar", "vbar"].includes((p[1] || {}).att));
    if (barre && e1 - e0 > 0.02) out.barre = [0, `mains qui glissent sur la barre : écart de ${(e0 * 100).toFixed(1)} à ${(e1 * 100).toFixed(1)} cm`];
    const res = Object.entries(out).filter(([c]) => c[0] !== "_").map(([, v]) => v[1]);
    st.dispose();
    return res;
  }
  // Collisions : points de la surface du matériel situés à l'intérieur de la peau (maillage réel, pose par pose).
  // Rend, par membre et par pièce, la profondeur la plus grande en cm. Les mains (prise) sont comptées à part.
  const MEMBRE = n => /finger|thumb|metacarpal|^hand/.test(n) ? "main" : /arm/.test(n) ? "bras" : /thigh|leg|shin/.test(n) ? "jambe" : /foot|toe/.test(n) ? "pied" : /head|neck|jaw|eye/.test(n) ? "tête" : "buste";
  async function collisions(id, { ks = [0, 0.25, 0.5, 0.75, 1], pas = 0.012, seuil = 0.006, vetement = 0.006, debut, apres } = {}) {
    const st = A3.stage(await A3.load("3d/", id), id), F = st.F, geo = F.mesh.geometry, nb = geo.attributes.position.count, ind = geo.index, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
    if (debut) debut(st);
    const C = 0.02, cle = (a, b) => (a + 500) * 1000 + b + 500, S = new Float32Array(nb * 3), pt = v3(), out = {};
    const os = Array.from({ length: nb }, (_, i) => { let m = 0, j = 0; for (let q = 0; q < 4; q++) { const w = sw.getComponent(i, q); if (w > m) { m = w; j = q; } } const n = F.names[si.getComponent(i, j)]; return [MEMBRE(n), /\.R$/.test(n) ? "D" : /\.L$/.test(n) ? "G" : ""]; });
    for (const k of ks) {
      st.set(k); if (apres) apres(st, k);
      st.scene.updateMatrixWorld(true); F.mesh.skeleton.update();
      const lo = [9, 9, 9], hi = [-9, -9, -9], som = new Map(), tri = new Map(), N = new Float32Array(nb * 3);
      for (let i = 0; i < nb; i++) { F.mesh.getVertexPosition(i, pt); pt.applyMatrix4(F.mesh.matrixWorld); S.set([pt.x, pt.y, pt.z], i * 3); }
      // la peau est épaissie de quelques millimètres : short, chaussures
      for (let t = 0; t < ind.count; t += 3) {
        const a = ind.getX(t) * 3, b = ind.getX(t + 1) * 3, c = ind.getX(t + 2) * 3, u = [0, 1, 2].map(j => S[b + j] - S[a + j]), v = [0, 1, 2].map(j => S[c + j] - S[a + j]);
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        for (const i of [a, b, c]) for (let j = 0; j < 3; j++) N[i + j] += n[j];
      }
      for (let i = 0; i < nb; i++) {
        const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1, q = [];
        for (let a = 0; a < 3; a++) { q[a] = S[i * 3 + a] += N[i * 3 + a] / l * vetement; lo[a] = Math.min(lo[a], q[a]); hi[a] = Math.max(hi[a], q[a]); }
        const c = q.map(x => Math.floor(x / 0.03)).join(); (som.get(c) || som.set(c, []).get(c)).push(i);
      }
      for (let t = 0; t < ind.count; t += 3) { // triangles rangés par colonne (y, z), pour lancer des rayons selon x
        const a = ind.getX(t) * 3, b = ind.getX(t + 1) * 3, c = ind.getX(t + 2) * 3;
        const y0 = Math.floor(Math.min(S[a + 1], S[b + 1], S[c + 1]) / C), y1 = Math.floor(Math.max(S[a + 1], S[b + 1], S[c + 1]) / C), z0 = Math.floor(Math.min(S[a + 2], S[b + 2], S[c + 2]) / C), z1 = Math.floor(Math.max(S[a + 2], S[b + 2], S[c + 2]) / C);
        for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) { const q = cle(y, z); (tri.get(q) || tri.set(q, []).get(q)).push(a, b, c); }
      }
      const dedans = (x, y, z) => {
        const L = tri.get(cle(Math.floor(y / C), Math.floor(z / C))); if (!L) return false; let n = 0, m = 0; // rayons des deux côtés : un seul peut se tromper au ras d'une arête
        for (let i = 0; i < L.length; i += 3) {
          const a = L[i], b = L[i + 1], c = L[i + 2], ay = S[a + 1] - y, az = S[a + 2] - z, by = S[b + 1] - y, bz = S[b + 2] - z, cy = S[c + 1] - y, cz = S[c + 2] - z;
          const u = by * cz - bz * cy, v = cy * az - cz * ay, w = ay * bz - az * by;
          if (!((u > 0 && v > 0 && w > 0) || (u < 0 && v < 0 && w < 0))) continue;
          if ((u * S[a] + v * S[b] + w * S[c]) / (u + v + w) > x) n += u > 0 ? 1 : -1; else m += u > 0 ? 1 : -1;
        }
        return n !== 0 && m !== 0;
      };
      const proche = (x, y, z) => { // distance à la peau et membre touché
        const c = [x, y, z].map(q => Math.floor(q / 0.03)); let d = 1, j = -1;
        for (let r = 1; r <= 5; r++) {
          for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let e = -r; e <= r; e++) { if (r > 1 && Math.max(Math.abs(a), Math.abs(b), Math.abs(e)) < r) continue; const L = som.get([c[0] + a, c[1] + b, c[2] + e].join()); if (L) for (const i of L) { const q = Math.hypot(S[i * 3] - x, S[i * 3 + 1] - y, S[i * 3 + 2] - z); if (q < d) { d = q; j = i; } } }
          if (d < r * 0.03) break;
        }
        return [d, j];
      };
      const v = [v3(), v3(), v3()], w = v3(), vus = new Set();
      for (const gp of st.scene.children.filter(o => o.isGroup && o !== F.root)) gp.traverse(m => {
        if (!m.isMesh || m.isSkinnedMesh || m.userData.horsCadre || !m.visible) return;
        const P = m.geometry.attributes.position, I = m.geometry.index, n = I ? I.count : P.count;
        const coul = m.material.color ? m.material.color.getHexString() : "";
        for (let i = 0; i < n; i += 3) {
          for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(P, I ? I.getX(i + j) : i + j).applyMatrix4(m.matrixWorld);
          let hors = false; for (const a of ["x", "y", "z"]) { const q = "xyz".indexOf(a); if (Math.min(v[0][a], v[1][a], v[2][a]) > hi[q] || Math.max(v[0][a], v[1][a], v[2][a]) < lo[q]) hors = true; } if (hors) continue;
          const D = Math.max(1, Math.min(60, Math.ceil(Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])) / pas)));
          for (let x = 0; x <= D; x++) for (let y = 0; y <= D - x; y++) {
            w.copy(v[0]).multiplyScalar(x / D).addScaledVector(v[1], y / D).addScaledVector(v[2], (D - x - y) / D);
            const c = Math.round(w.x / 0.008) + "," + Math.round(w.y / 0.008) + "," + Math.round(w.z / 0.008) + m.id; if (vus.has(c)) continue; vus.add(c);
            if (!dedans(w.x, w.y, w.z)) continue;
            const [d, j] = proche(w.x, w.y, w.z); if (j < 0 || d < seuil) continue;
            if ((w.x - S[j * 3]) * N[j * 3] + (w.y - S[j * 3 + 1]) * N[j * 3 + 1] + (w.z - S[j * 3 + 2]) * N[j * 3 + 2] > 0) continue; // du côté extérieur de la peau la plus proche
            const e = os[j].join(" ").trim() + "|" + (m.name || gp.name || m.geometry.type) + "#" + coul;
            if (!out[e] || d > out[e].d) out[e] = { d, k, p: [w.x, w.y, w.z].map(q => +q.toFixed(2)) };
          }
        }
      });
    }
    st.dispose();
    return Object.entries(out).map(([e, o]) => ({ membre: e.split("|")[0], piece: e.split("|")[1], cm: +(o.d * 100).toFixed(1), k: o.k, p: o.p })).sort((a, b) => b.cm - a.cm);
  }
  window.Controle = { planche, mesures, collisions };
})();
