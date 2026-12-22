// Machines modélisées dans Blender (tools/machines) : lecture des fichiers de 3d/machines, matériau commun
// (couleurs par matière, ombres de contact calculées, reflets d'un studio) et pièces mobiles.
// À charger après anims3d.js et exos3d.js, avant view3d.js.
(function () {
  "use strict";
  const T = window.THREE, A3 = window.Anim3D;
  if (!T || !A3) return;
  const { v3, Rod, MAT } = A3.K, X = A3.X;
  const REV = 1; // à changer quand un fichier de 3d/machines change
  const parc = {}; // machines chargées, par nom

  // ---------- lecture ----------
  async function ouvre(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(url + " : " + r.status);
    return r;
  }
  // suites d'octets écrites par exporte() (tools/machines/atelier.py), compressées en gzip
  async function octets(url) {
    const r = await ouvre(url);
    return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  }
  function deplie(o, J) {
    const nv = J.groupes.reduce((s, g) => s + g[1], 0), ni = J.groupes.reduce((s, g) => s + g[2], 0);
    let at = 0;
    const deux = n => { const a = at, b = at + n; at += 2 * n; return i => o[a + i] | o[b + i] << 8; };
    const suite16 = n => { const f = deux(n), r = new Int32Array(n); for (let i = 0, s = 0; i < n; i++) { const z = f(i); s += z & 1 ? -(z + 1) / 2 : z / 2; r[i] = s; } return r; };
    const suite8 = n => { const a = at, r = new Uint8Array(n); at += n; for (let i = 0, s = 0; i < n; i++) { s = s + o[a + i] & 255; r[i] = s; } return r; };
    const ind = deux(ni), P = [0, 1, 2].map(() => suite16(nv)), N = [0, 1, 2].map(() => suite8(nv)), M = suite8(nv), U = [0, 1].map(() => suite16(nv));
    const [b0, b1] = J.bbox, G = {};
    let v0 = 0, i0 = 0;
    for (const [nom, n, m] of J.groupes) {
      const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Uint16Array(n * 2), mat = new Float32Array(n), ix = new Uint16Array(m);
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 3; k++) { pos[i * 3 + k] = b0[k] + (b1[k] - b0[k]) * P[k][v0 + i] / 16383; nor[i * 4 + k] = N[k][v0 + i]; }
        uv[i * 2] = U[0][v0 + i] * 8; uv[i * 2 + 1] = U[1][v0 + i] * 8; mat[i] = M[v0 + i];
      }
      for (let i = 0, neuf = 0; i < m; i++) { const e = ind(i0 + i); ix[i] = neuf - e; if (!e) neuf++; }
      const g = G[nom] = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(pos, 3));
      g.setAttribute("normal", new T.BufferAttribute(nor, 4, true));
      g.setAttribute("uv", new T.BufferAttribute(uv, 2, true));
      g.setAttribute("matiere", new T.BufferAttribute(mat, 1));
      g.setIndex(new T.BufferAttribute(ix, 1));
      g.computeBoundingBox(); g.computeBoundingSphere();
      v0 += n; i0 += m;
    }
    return G;
  }
  function charge(base, nom) {
    if (parc[nom]) return parc[nom].p;
    const u = f => base + "machines/" + nom + f + "?v=" + REV;
    const img = f => new Promise((ok, ko) => new T.TextureLoader().load(u(f), ok, undefined, ko));
    const m = parc[nom] = {};
    m.p = Promise.all([ouvre(u(".json")).then(r => r.json()), octets(u(".bin")), img(".webp"), img("-sol.webp")]).then(([J, o, ombre, sol]) => {
      for (const t of [ombre, sol]) t.colorSpace = T.NoColorSpace;
      ombre.anisotropy = 4;
      sol.flipY = false; // première ligne de l'image = arrière de la machine, comme sur le plan posé au sol
      return Object.assign(m, { J, G: deplie(o, J), ombre, sol, mat: materiau(J, ombre) });
    });
    m.p.catch(() => { delete parc[nom]; });
    return m.p;
  }

  // ---------- reflets : petit studio (sol clair, plafond, bandes lumineuses verticales, projecteurs) ----------
  let env = null;
  function studio() {
    if (env) return env;
    const W = 128, H = 64, px = new Uint16Array(W * H * 4);
    const demi = x => { // nombre à virgule sur 16 bits
      if (x < 6.2e-5) return 0;
      const e = Math.floor(Math.log2(x));
      return (e + 15 << 10) + Math.min(1023, Math.round((x / 2 ** e - 1) * 1024));
    };
    const doux = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    // [azimut (0 = devant le pratiquant, 90 = à sa gauche), demi-largeur, hauteur du bas, hauteur du haut, intensité]
    const lampes = [[58, 9, -12, 58, 5], [118, 12, 5, 62, 2.6], [-62, 10, -8, 58, 3.4], [-140, 16, 0, 55, 2.4], [8, 20, 48, 66, 7], [170, 24, 50, 70, 4], [88, 5, 38, 52, 12], [30, 5, 36, 50, 12]];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const el = ((j + 0.5) / H - 0.5) * 180, th = ((i + 0.5) / W - 0.5) * 360; // th = atan2(z, x)
      const az = 90 - th;
      let l = el < 0 ? 0.34 + 0.2 * doux(-4, -50, el) : 0.42 + 0.35 * doux(5, 80, el);
      for (const [a, w, b, h, f] of lampes) {
        const d = Math.abs(((az - a) % 360 + 540) % 360 - 180);
        l += f * (1 - doux(w * 0.7, w * 1.25, d)) * doux(b - 5, b + 3, el) * (1 - doux(h - 3, h + 5, el));
      }
      const o = (j * W + i) * 4;
      px[o] = demi(l); px[o + 1] = demi(l * 0.995); px[o + 2] = demi(l * 0.985); px[o + 3] = 15360; // 15360 = 1
    }
    env = new T.DataTexture(px, W, H, T.RGBAFormat, 1016); // 1016 = demi-précision, 303 = projection équirectangulaire
    env.mapping = 303; env.magFilter = env.minFilter = T.LinearFilter; env.colorSpace = T.LinearSRGBColorSpace; env.needsUpdate = true;
    return env;
  }

  // ---------- matériau : un seul pour toute la machine, la matière de chaque sommet donne couleur, rugosité et métal ----------
  function materiau(J, ombre) {
    const pal = J.palette.map(([c, r]) => { const k = new T.Color(c); return new T.Vector4(k.r, k.g, k.b, r); }), metal = J.palette.map(p => p[2]);
    const n = pal.length, m = new T.MeshStandardMaterial({ aoMap: ombre, aoMapIntensity: 1, envMap: studio(), envMapIntensity: 0.75 });
    m.userData.compile = s => {
      s.uniforms.palette = { value: pal }; s.uniforms.metaux = { value: metal };
      s.vertexShader = s.vertexShader
        .replace("#include <common>", `#include <common>\nattribute float matiere; uniform vec4 palette[${n}]; uniform float metaux[${n}]; varying vec4 vMat; varying float vMetal;`)
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nint iMat = int(matiere + 0.5); vMat = palette[iMat]; vMetal = metaux[iMat];");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec4 vMat; varying float vMetal;")
        // l'ombre de contact joue à plein sur la lumière ambiante (aoMap) et en partie sur les lampes
        .replace("#include <color_fragment>", "diffuseColor.rgb = vMat.rgb * mix(0.45, 1.0, texture2D(aoMap, vAoMapUv).r);")
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vMat.a;")
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vMetal;");
    };
    return m;
  }

  // ---------- matériel ----------
  // machine complète ; p.m (0 au départ, 1 en fin de mouvement) commande les bras, la pile de charge et les poulies
  A3.PROPS.machine = (c, nom, o = {}) => {
    const { J, G, mat, sol } = parc[nom];
    const grp = new T.Group();
    grp.position.set(...(o.pos || [0, 0, 0]));
    c.stat.add(grp);
    const mt = (...a) => {
      const m = a.length ? c.fade(mat, ...a) : mat.clone(); // clone() ne reprend pas la modification du programme
      m.onBeforeCompile = mat.userData.compile; m.customProgramCacheKey = () => "machine" + J.palette.length;
      return m;
    };
    const piece = (g, m) => { const q = new T.Mesh(G[g], m); q.castShadow = q.receiveShadow = true; grp.add(q); return q; };
    const droite = v3(-1, 0, 0), dos = mt("dos"), tour = mt("cote", droite), mbras = mt();
    piece("fixe", mt()); piece("dos", dos);
    const pile = piece("pile", tour), chariot = piece("chariot", dos);
    for (const q of [pile, piece("tour", tour)]) q.receiveShadow = false; // tôle galbée : l'ombre portée des tubes y laisse des stries
    // ombre de contact au sol
    const [x0, z0, x1, z1] = J.sol;
    const tache = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), new T.MeshBasicMaterial({ color: 0x000000, alphaMap: sol, transparent: true, opacity: 0.5, depthWrite: false }));
    tache.rotation.x = -Math.PI / 2; tache.position.set((x0 + x1) / 2, 0.003, (z0 + z1) / 2); tache.renderOrder = -1; tache.userData.horsCadre = true;
    grp.add(tache);
    // bras : le droit est le symétrique du gauche
    const piv = v3(...J.bras.pivot), axe = v3(...J.bras.axe), miroir = new T.Group();
    miroir.scale.x = -1; grp.add(miroir);
    const bras = [1, -1].map(s => {
      const q = piece("bras", mbras);
      q.matrixAutoUpdate = false;
      if (s < 0) miroir.add(q);
      return q;
    });
    // câbles : pile -> poulie du haut, chariot -> cadre
    const fil = (g, a, b) => { const r = Rod(0.0032, g === "pile" ? c.fade(MAT.rubber, "cote", droite) : c.fade(MAT.rubber, "dos"), 6); r.castShadow = false; grp.add(r); return { r, a: v3(...a), b: v3(...b) }; };
    const fp = fil("pile", J.pile.cable, J.pile.haut), fc = J.chariot.cables.map(q => fil("chariot", q.slice(0, 3), q.slice(3)));
    const M = new T.Matrix4(), M1 = new T.Matrix4();
    return p => {
      const t = p.m || 0;
      M.makeTranslation(piv.x, piv.y, piv.z).multiply(M1.makeRotationAxis(axe, t * J.bras.angle * Math.PI / 180)).multiply(M1.makeTranslation(-piv.x, -piv.y, -piv.z));
      for (const q of bras) { q.matrix.copy(M); q.matrixWorldNeedsUpdate = true; }
      const h = t * J.pile.course, b = -t * J.chariot.course;
      pile.position.y = h; chariot.position.y = b;
      fp.r.set(fp.a.clone().add(v3(0, h, 0)), fp.b);
      for (const f of fc) f.r.set(f.a.clone().add(v3(0, b, 0)), f.b);
    };
  };
  // la main gauche suit la poignée du bras : point de prise et orientation, pour une position p.m du mouvement
  // (d et p de la pose donnent l'orientation souhaitée, ajustée pour que la main entoure la poignée)
  function prise(nom, pos) {
    return p => {
      const { bras } = parc[nom].J, th = (p.m || 0) * bras.angle * Math.PI / 180, axe = v3(...bras.axe), piv = v3(...bras.pivot);
      const [a, b] = bras.prise.map(q => v3(...q).sub(piv).applyAxisAngle(axe, th).add(piv));
      const u = b.clone().sub(a).normalize(), g = a.add(b).multiplyScalar(0.5).add(v3(...pos));
      const paume = v3(...p.a.p), d = v3(...p.a.d);
      paume.sub(u.clone().multiplyScalar(paume.dot(u))).normalize();
      d.sub(u.clone().multiplyScalar(d.dot(u))); d.sub(paume.clone().multiplyScalar(d.dot(paume))).normalize();
      return { ...p, a: { ...p.a, G: g.toArray(), p: paume.toArray(), d: d.toArray(), wf: true } };
    };
  }

  // ---------- chargement avec le personnage ----------
  const charge0 = A3.load;
  A3.load = (base, id) => Promise.all([charge0(base, id), ...((X[id] && X[id].props) || []).filter(q => q[0] === "machine").map(q => charge(base, q[1]))]).then(r => r[0]);

  // ---------- exercices ----------
  window.Body3D.GRIPS.machine = { f: [58, 80, 50], t: [80, 60, 60] }; // poignée tenue pouce refermé dessous
  const CP = [0, 0, -0.665]; // chest press convergente : place de la machine par rapport au bassin
  X["dc-convergent"] = {
    fam: "seat", drive: prise("chest-press", CP),
    A: { m: 0, sh: 0.542, lean: -20, ptilt: -14, nod: 1, st: 0.14, fz: 0.46, a: { e: [0.8, -1, -0.4], p: [0, -0.45, 1], d: [0, 1, 0.45], grip: "machine", shrug: 0.2, prot: 0.3 } },
    B: { m: 1.22, sh: 0.542, lean: -20, ptilt: -14, nod: 1, st: 0.14, fz: 0.46, a: { e: [1, -0.8, -0.1], p: [0, -0.9, 0.8], d: [0, 0.8, 0.9], grip: "machine", shrug: 0.2, prot: 1 } },
    props: [["machine", "chest-press", { pos: CP }]], zt: ["pec-mil"], zs: ["pec-bas", "pec-haut", "delt-ant", "tri-lat"], view: "34", views: [["face", "Face", 0, 8], ["34", "3/4", -54, 8], ["profil", "Profil", -90, 8], ["dos", "Dos", 180, 8]],
    tech: { mark: { at: "pec-bas", tick: true, sous: true, txt: "Réglez le siège : poignées en face du bas des pectoraux", short: "Bas des pectoraux" }, flare: "L", flareK: 0.35, push: "h" }
  };

  window.Machines3D = { charge, parc, studio };
})();
