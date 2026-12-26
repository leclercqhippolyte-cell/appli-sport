// Tenues du personnage de l'accueil, posées sur « Athlète » (athlete.js), et son geste « coucou ».
// Chargé seulement par tools/coucou.mjs, qui en fait les images de l'appli. Nouvelle tenue : une fonction ici, son nom dans TENUES.
(function () {
  "use strict";
  const T = window.THREE, A3 = window.Anim3D, v3 = (x, y, z) => new T.Vector3(x, y, z), PI = Math.PI;
  let graine = 7; const alea = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
  const brasR = { r: [11, 20, 0.5], e: [0.4, 0, -1], p: [-1, 0, 0.1], grip: "relax", shrug: 0 };
  const coucou = droit => ({
    fam: "stand", zt: ["aucune"], zs: ["aucune"], views: "face",
    A: { sq: 0.012, st: 0.13, toe: 12, nod: -2, roll: 1.6, hturn: 4, aL: { W: [0.285, 1.675, 0.17], e: [0.5, -1, -0.1], p: [0, 0, 1], d: [-0.42, 1, 0], grip: "flat", shrug: 0.4 }, aR: droit },
    B: { sq: 0.004, st: 0.13, toe: 12, nod: -2, roll: -1.6, hturn: -2, aL: { W: [0.455, 1.655, 0.17], e: [0.5, -1, -0.1], p: [0, 0, 1], d: [0.5, 1, 0], grip: "flat", shrug: 0.4 }, aR: droit }
  });
  A3.X["coucou-athlete"] = coucou(brasR);
  A3.X["coucou-noel"] = coucou({ W: [0.33, 1.06, 0.17], e: [0.4, 0, -1], p: [-1, 0, 0], d: [0, -0.55, 0.8], grip: "handle", shrug: 0 });

  const mat = (c, r = 0.9, m = 0, o) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, envMap: window.Machines3D ? window.Machines3D.studio() : null, envMapIntensity: 0.45, ...o });
  // amas de boules : fourrure et barbe
  function amas(pts, m) {
    const im = new T.InstancedMesh(new T.SphereGeometry(1, 12, 9), m, pts.length), M = new T.Matrix4(), q = new T.Quaternion();
    pts.forEach(([p, r, e = [1, 1, 1], d], i) => { if (d) q.setFromUnitVectors(v3(0, 1, 0), d.clone().normalize()); else q.identity(); im.setMatrixAt(i, M.compose(p, q, v3(r * e[0], r * e[1], r * e[2]))); });
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false; return im;
  }
  // couronne de fourrure : centre, demi-axes, épaisseur, inclinaison
  function couronne(c, rx, rz, ep, m, rot) {
    const pts = [], n = Math.round(2 * PI * Math.max(rx, rz) / ep * 5);
    for (let i = 0; i < n; i++) {
      const a = 2 * PI * i / n + alea() * 0.1, b = alea() * 2 * PI, d = v3(Math.cos(a), 0, Math.sin(a));
      const p = v3(d.x * rx, 0, d.z * rz).addScaledVector(d, Math.cos(b) * ep * 0.5); p.y += Math.sin(b) * ep * 0.65;
      if (rot) p.applyEuler(rot); pts.push([p.add(c), ep * (0.5 + alea() * 0.2)]);
    }
    return amas(pts, m);
  }

  function noel(st) {
    for (const o of st.scene.children) if (o.isDirectionalLight && o.castShadow) o.shadow.normalBias = 0.03;
    const F = st.F, sur = (os, ...o) => { const i = F.ix[os], g = new T.Group(); g.position.copy(F.h0[i]).negate(); g.add(...o); F.bones[i].add(g); return g; };
    const rouge = mat(0xb00d17, 0.82), blanc = mat(0xf6f3ee, 1), poil = mat(0xf4f1ec, 0.95), noir = mat(0x17171a, 0.42), or = mat(0xe9b33a, 0.28, 0.75);
    // débardeur rouge à bord blanc, peint sur la peau
    const peau = F.mesh.material[0], avant = peau.onBeforeCompile, g = F.mesh.geometry;
    g.setAttribute("repos", new T.BufferAttribute(F.peau.p0, 3));
    peau.onBeforeCompile = s => {
      avant(s);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 repos; varying vec3 vRepos;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRepos = repos;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vRepos; float gTissu;").replace("diffuseColor.rgb = c;", `diffuseColor.rgb = c;
  { float ax = abs(vRepos.x), y = vRepos.y, z = vRepos.z;
    float bras = mix(0.225, 0.138, smoothstep(1.27, 1.43, y)) - ax;                       // emmanchure
    float col = (z > 0.02 ? 1.36 : 1.44) + pow(ax / 0.105, 2.6) * 0.115 - y;               // encolure
    float bord = min(bras, col); gTissu = smoothstep(-0.0012, 0.0012, bord) * step(1.0, y);
    vec3 t = mix(vec3(0.86, 0.84, 0.80), vec3(0.40, 0.007, 0.013), smoothstep(0.0125, 0.0145, bord));
    t *= 0.95 + 0.05 * sin(y * 1500.0);
    float joue = 1.0 - smoothstep(0.012, 0.034, length(vec2(ax - 0.046, y - 1.662))); if (z > 0.08) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.20, 0.17), joue * 0.55);
    float nez = 1.0 - smoothstep(0.008, 0.021, length(vec2(ax, y - 1.664))); if (z > 0.12) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.07, 0.06), nez * 0.85);
    diffuseColor.rgb = mix(diffuseColor.rgb, t, gTissu); }`)
        .replace("float roughnessFactor = mix(roughness, 0.40, gNu);", "float roughnessFactor = mix(mix(roughness, 0.40, gNu), 0.88, gTissu);");
    };
    peau.customProgramCacheKey = () => "noel"; peau.needsUpdate = true;
    F.pieces.shorts.material.color.set(0xb00d17); F.pieces.shoes.material.map = null; F.pieces.shoes.material.color.set(0x17171a); F.pieces.hair.material.color.set(0xd8d5cf); F.pieces.brows.visible = false;

    // ceinture
    const cein = new T.Mesh(new T.CylinderGeometry(1, 1, 0.052, 64, 1, true), mat(0x17171a, 0.42, 0, { side: T.DoubleSide })); cein.scale.set(0.186, 1, 0.147); cein.position.set(0, 1.066, 0.026); cein.castShadow = true;
    const boucle = new T.Mesh(new T.TorusGeometry(0.036, 0.0075, 10, 4), or); boucle.rotation.z = PI / 4; boucle.scale.set(1.15, 1.15, 1.2); const bg = new T.Group(); bg.add(boucle); bg.scale.set(1.15, 0.95, 1); bg.position.set(0, 1.066, 0.178);
    sur("pelvis", cein, bg);
    // revers du short, poignets, bottes
    for (const [S, s] of [["L", 1], ["R", -1]]) {
      sur("thigh." + S, couronne(v3(s * 0.127, 0.772, 0.032), 0.108, 0.122, 0.022, blanc));
      const k = F.h0[F.ix["shin." + S]], a = F.h0[F.ix["foot." + S]], p = t => a.clone().lerp(k, t), h = p(0.62), d = k.clone().sub(a).normalize();
      const tige = new T.Mesh(new T.CylinderGeometry(0.071, 0.058, a.distanceTo(k) * 0.62, 32), noir); tige.position.copy(p(0.31)); tige.position.z -= 0.012; tige.quaternion.setFromUnitVectors(v3(0, 1, 0), d); tige.castShadow = true;
      h.z -= 0.012; sur("shin." + S, tige, couronne(h, 0.072, 0.072, 0.017, blanc));
      const w = F.h0[F.ix["hand." + S]], e = F.h0[F.ix["forearm2." + S]], u = w.clone().sub(e).normalize(), rot = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(v3(0, 1, 0), u));
      const man = new T.Mesh(new T.CylinderGeometry(0.036, 0.043, 0.075, 28), rouge); man.position.copy(w).addScaledVector(u, -0.062); man.quaternion.setFromEuler(rot); man.castShadow = true;
      sur("forearm2." + S, man, couronne(w.clone().addScaledVector(u, -0.02), 0.036, 0.036, 0.0125, blanc, rot));
    }

    // visage : barbe, moustache, sourcils, lunettes
    const b = [];
    for (let i = 0; i < 620; i++) { // coque d'une grosse barbe, des oreilles à la poitrine
      const a = (alea() * 2 - 1) * PI * 0.56, t = Math.pow(alea(), 0.85), y = 1.672 - t * 0.255;
      const l = 0.083 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, t - 0.22) / 0.8, 2.1))) + 0.004, prof = 0.052 + 0.044 * Math.sin(Math.min(1, t * 1.5) * PI / 2) - 0.03 * t;
      if (t < 0.17 && Math.abs(a) < 0.92) continue;                                  // laisse la bouche et les joues libres
      const p = v3(Math.sin(a) * l * 1.04, y, 0.062 + Math.cos(a) * (prof + l * 0.42));
      b.push([p, 0.0125 + alea() * 0.0085, [0.85, 1.5, 0.85], v3(-Math.sin(a) * 0.25 + (alea() - 0.5) * 0.9, 1, (alea() - 0.5) * 0.5)]);
    }
    const mo = [];
    for (const s of [-1, 1]) for (let i = 0; i < 26; i++) { // deux pointes qui rebiquent
      const t = i / 25, x = s * (0.004 + t * 0.079), y = 1.6405 - Math.sin(t * PI * 0.8) * 0.017 + Math.pow(t, 3) * 0.041, r = 0.0165 * Math.pow(1 - t, 0.55) * (0.62 + 0.55 * Math.sin(Math.min(1, t * 2.2) * PI / 2)) + 0.0035;
      mo.push([v3(x, y, 0.186 - t * t * 0.036), r, [1.25, 0.92, 0.9]]);
    }
    const so = [];
    for (const s of [-1, 1]) for (let i = 0; i < 13; i++) { const t = i / 12; so.push([v3(s * (0.014 + t * 0.042), 1.7225 + Math.sin(t * PI * 0.85) * 0.0085, 0.1655 - t * t * 0.022), 0.0066 - Math.abs(t - 0.4) * 0.004, [1.2, 0.95, 0.9], v3(s * 0.4, 1, 0)]); }
    const lun = [];
    for (const s of [-1, 1]) { const o = new T.Mesh(new T.TorusGeometry(0.0235, 0.0019, 10, 40), or); o.position.set(s * 0.0325, 1.692, 0.1735); o.rotation.y = s * 0.2; lun.push(o); }
    const pont = new T.Mesh(new T.TorusGeometry(0.0095, 0.0017, 8, 20, PI), or); pont.position.set(0, 1.694, 0.179); lun.push(pont);
    sur("head", amas(b, poil), amas(mo, blanc), amas(so, blanc), ...lun);

    // bonnet : fourrure, cône souple qui retombe, pompon
    const incl = new T.Euler(-0.2, 0, -0.05), base = v3(0, 1.757, 0.047);
    const tissu = mat(0xb00d17, 0.85, 0, { side: T.DoubleSide }), NA = 40, NT = 26, geo = new T.BufferGeometry(), P = new Float32Array((NA + 1) * (NT + 1) * 3), I = [];
    for (let j = 0; j < NT; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i; I.push(a, a + NA + 1, a + 1, a + 1, a + NA + 1, a + NA + 2); }
    geo.setAttribute("position", new T.BufferAttribute(P, 3)); geo.setIndex(new T.BufferAttribute(new Uint16Array(I), 1));
    const cone = new T.Mesh(geo, tissu); cone.castShadow = cone.receiveShadow = true; cone.frustumCulled = false;
    const boule = []; for (let i = 0; i < 90; i++) { const d = v3(alea() - 0.5, alea() - 0.5, alea() - 0.5).normalize(); boule.push([d.multiplyScalar(0.022), 0.011 + alea() * 0.004]); }
    const pompon = amas(boule, blanc);
    sur("head", couronne(base, 0.087, 0.112, 0.021, blanc, incl), cone, pompon);
    function bonnet(b) { // b : balancement du pompon (radians)
      const qi = new T.Quaternion().setFromEuler(incl), C = [base.clone(), base.clone().add(v3(-0.004, 0.075, -0.012)), v3(-0.035 + b * 0.02, 1.915, 0.02)];
      const c3 = C[2], dir = v3(-Math.cos(0.42 - b), -Math.sin(0.42 - b), 0.1); C.push(c3.clone().add(v3(-0.055 + b * 0.02, 0.004 + b * 0.02, 0.012)), c3.clone().add(v3(-0.055, 0, 0.012)).addScaledVector(dir, 0.085));
      const cu = new T.CatmullRomCurve3(C, false, "catmullrom", 0.5);
      for (let j = 0; j <= NT; j++) {
        const t = j / NT, p = cu.getPoint(t), d = cu.getTangent(t), q = new T.Quaternion().setFromUnitVectors(v3(0, 1, 0), d); if (t < 0.3) q.slerp(qi, 1 - t / 0.3);
        const k = Math.pow(1 - t, 0.8) * 0.94 + 0.09;
        for (let i = 0; i <= NA; i++) { const a = 2 * PI * i / NA, pli = 1 + 0.05 * Math.sin(a * 5 + t * 9) * Math.sin(t * PI), o = v3(Math.cos(a) * 0.09 * k * pli, 0, Math.sin(a) * (0.115 - 0.025 * t) * k * pli).applyQuaternion(q).add(p); P.set([o.x, o.y, o.z], (j * (NA + 1) + i) * 3); }
      }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); pompon.position.copy(cu.getPoint(1)).addScaledVector(dir, 0.014);
    }

    // haltère « sucre d'orge » à boules de Noël
    const ht = new T.Group(), can = document.createElement("canvas"); can.width = can.height = 64; const x = can.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 64, 64); x.fillStyle = "#d3121d"; x.beginPath(); x.moveTo(0, 0); x.lineTo(32, 0); x.lineTo(64, 32); x.lineTo(64, 64); x.lineTo(0, 0); x.moveTo(0, 32); x.lineTo(32, 64); x.lineTo(0, 64); x.fill();
    const tx = new T.CanvasTexture(can); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(2, 4); tx.colorSpace = T.SRGBColorSpace;
    const barre = new T.Mesh(new T.CylinderGeometry(0.015, 0.015, 0.2, 20), mat(0xffffff, 0.35, 0, { map: tx })); ht.add(barre);
    for (const s of [-1, 1]) { const o = new T.Mesh(new T.SphereGeometry(0.062, 36, 24), mat(0x0f8a4b, 0.16, 0.35, { envMapIntensity: 1 })); o.position.y = s * 0.135; o.castShadow = true; const an = new T.Mesh(new T.TorusGeometry(0.0625, 0.005, 10, 48), or); an.position.y = s * 0.135; an.rotation.x = PI / 2; const ca = new T.Mesh(new T.CylinderGeometry(0.02, 0.024, 0.02, 20), or); ca.position.y = s * 0.2; ht.add(o, an, ca); }
    st.scene.add(ht);
    return { maj: b => { bonnet(b); const p = A3.K.grip(F, "R"); ht.position.copy(p.c); ht.quaternion.setFromUnitVectors(v3(0, 1, 0), p.ac.clone().normalize()); } };
  }
  window.TENUES = { athlete: null, noel };
})();
