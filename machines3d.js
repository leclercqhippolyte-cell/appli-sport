// Machines modélisées dans Blender (tools/machines) : lecture des fichiers de 3d/machines, matériau commun
// (couleurs par matière, ombres de contact calculées, reflets d'un studio) et pièces mobiles.
// À charger après anims3d.js et exos3d.js, avant view3d.js.
(function () {
  "use strict";
  const T = window.THREE, A3 = window.Anim3D;
  if (!T || !A3) return;
  const { v3, Rod, MAT } = A3.K, X = A3.X;
  const REV = 3; // à changer quand un fichier de 3d/machines change
  const parc = {}; // machines chargées, par nom
  const H0 = 0.986; // hauteur du bassin debout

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
  // Machine complète. Groupes : « fixe » et tout autre nom = pièces immobiles ; mobiles, commandés par la pose :
  //   bras (p.m, de 0 au départ à 1 en fin de mouvement ; le droit est le symétrique du gauche), pile et chariot (p.m),
  //   barre (p.barre = [y, z] du milieu de la barre dans la scène ; suspendue au câble).
  // J.fondu : pièces estompées selon l'angle de vue. o.accessoire(c, P) : autre accessoire au bout du câble, à la place de la
  // barre (renvoie sa mise à jour, qui donne le point d'attache).
  const DROITE = v3(-1, 0, 0), FONDU = { dos: ["dos"], chariot: ["dos"], tour: ["cote", DROITE], pile: ["cote", DROITE] };
  // o.retourne : machine tournée d'un demi-tour (le pratiquant s'assied dans l'autre sens).
  A3.PROPS.machine = (c, nom, o = {}) => {
    const { J, G, mat, sol } = parc[nom], fondu = { ...(J.fondu || FONDU) }, pos = v3(...(o.pos || [0, 0, 0]));
    const grp = new T.Group(), mats = {}, P = {}, ups = [];
    grp.position.copy(pos);
    if (o.retourne) { // ce qui était derrière lui passe devant
      grp.rotation.y = Math.PI;
      for (const g in fondu) fondu[g] = fondu[g][0] === "dos" ? ["face"] : fondu[g][0] === "face" ? ["dos"] : fondu[g];
    }
    c.stat.add(grp);
    const mt = g => { // un matériau par façon de s'estomper
      const f = fondu[g], cle = f ? f[0] : "";
      if (mats[cle]) return mats[cle];
      const m = mats[cle] = f ? c.fade(mat, f[0], Array.isArray(f[1]) ? v3(...f[1]) : f[1]) : mat.clone(); // clone() ne reprend pas la modification du programme
      m.onBeforeCompile = mat.userData.compile; m.customProgramCacheKey = () => "machine" + J.palette.length;
      return m;
    };
    const piece = (g, parent = grp) => { const q = new T.Mesh(G[g], mt(g)); q.castShadow = q.receiveShadow = true; parent.add(q); return q; };
    for (const g in G) if (g !== "bras" && !(g === "barre" && o.accessoire)) P[g] = piece(g);
    for (const g of ["pile", "tour"]) if (P[g]) P[g].receiveShadow = false; // tôle galbée : l'ombre portée des tubes y laisse des stries
    // ombre de contact au sol
    const [x0, z0, x1, z1] = J.sol;
    const tache = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), new T.MeshBasicMaterial({ color: 0x000000, alphaMap: sol, transparent: true, opacity: 0.5, depthWrite: false }));
    tache.rotation.x = -Math.PI / 2; tache.position.set((x0 + x1) / 2, 0.003, (z0 + z1) / 2); tache.renderOrder = -1; tache.userData.horsCadre = true;
    grp.add(tache);
    const caout = {}, fil = (g, a, b) => {
      const cle = fondu[g] ? fondu[g][0] : "";
      const r = Rod(0.0032, caout[cle] = caout[cle] || (fondu[g] ? c.fade(MAT.rubber, fondu[g][0], Array.isArray(fondu[g][1]) ? v3(...fondu[g][1]) : fondu[g][1]) : MAT.rubber), 6);
      r.castShadow = false; grp.add(r);
      return { r, a: a && v3(...a), b: b && v3(...b) };
    };
    if (G.bras) {
      const piv = v3(...J.bras.pivot), axe = v3(...J.bras.axe), miroir = new T.Group(), M = new T.Matrix4(), M1 = new T.Matrix4();
      miroir.scale.x = -1; grp.add(miroir);
      const bras = [piece("bras"), piece("bras", miroir)], fs = (J.bras.cables || []).flatMap(q => [1, -1].map(s => ({ s, ...fil("bras", [s * q[0], q[1], q[2]], q.slice(3)) })));
      for (const q of bras) q.matrixAutoUpdate = false;
      ups.push(p => {
        M.makeTranslation(piv.x, piv.y, piv.z).multiply(M1.makeRotationAxis(axe, (p.m || 0) * J.bras.angle * Math.PI / 180)).multiply(M1.makeTranslation(-piv.x, -piv.y, -piv.z));
        for (const q of bras) { q.matrix.copy(M); q.matrixWorldNeedsUpdate = true; }
        for (const f of fs) { const b = f.b.clone().applyMatrix4(M); b.x *= f.s; f.r.set(f.a, b); }
      });
    }
    if (G.pile) { // la pile monte, son câble se raccourcit
      const f = fil("pile", J.pile.cable, J.pile.haut);
      ups.push(p => { const h = Math.max(0, (p.m || 0) - (J.pile.suit ? 0 : c.p0.m || 0)) * J.pile.course; // suit : la hauteur dépend de la seule pose (assistance)
        P.pile.position.y = h; f.r.set(f.a.clone().add(v3(0, h, 0)), f.b); });
    }
    if (G.chariot) { // poulies mobiles qui descendent, ou chariot guidé le long de rails (dir)
      const sens = v3(...(J.chariot.dir || [0, -1, 0]));
      const fs = J.chariot.cables.map(q => fil("chariot", q.slice(0, 3), q.slice(3)));
      if (o.suit) { // barre guidée tenue à deux mains : sa hauteur est celle des mains (ou o.suit, si c'est un nombre)
        const main = () => { const [a, b] = ["L", "R"].map(S => A3.K.grip(c.F, S).c); return a.clone().add(b).multiplyScalar(0.5); };
        const z = o.pos ? o.pos[2] : [0, 1].reduce((t, k) => { c.solve(k); return t + main().z / 2; }, 0);
        grp.position.z = z;
        ups.push(() => { P.chariot.position.y = (typeof o.suit === "number" ? o.suit : main().y) - J.chariot.y0; });
      } else ups.push(p => { const b = sens.clone().multiplyScalar((p.m || 0) * J.chariot.course); P.chariot.position.copy(b); for (const f of fs) f.r.set(f.a.clone().add(b), f.b); });
    }
    for (const nom of ["bascule", "bascule2"]) if (G[nom]) { // pièce qui tourne autour d'un axe, tirée par ses câbles
      const { pivot, axe, angle, cables } = J[nom], piv = v3(...pivot), ax = v3(...axe), g = P[nom], fs = cables.map(q => fil(nom, q.slice(0, 3), q.slice(3)));
      ups.push(p => {
        const t = (p.m || 0) * angle * Math.PI / 180;
        g.quaternion.setFromAxisAngle(ax, t); g.position.copy(piv).sub(piv.clone().applyAxisAngle(ax, t));
        for (const f of fs) f.r.set(f.a, f.b.clone().sub(piv).applyAxisAngle(ax, t).add(piv));
      });
    }
    if (G.plateau) ups.push(p => P.plateau.position.copy(avance(J, p))); // porté par des bielles parallèles : il se déplace sans tourner
    if (G.barre) {
      const f = fil(""), poulie = v3(...J.barre.poulie), acc = o.accessoire && o.accessoire(c, poulie.clone().add(pos).add(v3(0, 0, -J.barre.rayon)));
      if (!acc) P.barre.matrixAutoUpdate = false;
      ups.push(p => {
        if (acc) { const q = acc().sub(pos); f.r.set(q, tangente(J, q)); return; }
        const M = poseBarre(J, p, pos), q = v3(...J.barre.cable).applyMatrix4(M);
        P.barre.matrix.copy(M); P.barre.matrixWorldNeedsUpdate = true;
        f.r.set(q, tangente(J, q));
      });
    }
    return p => { for (const u of ups) u(p); };
  };
  // déplacement du plateau d'une presse : son attache tourne avec la bielle, le plateau garde son inclinaison
  function avance(J, p) {
    const { pivot, axe, angle } = J.bascule, a = v3(...J.plateau), piv = v3(...pivot);
    return a.clone().sub(piv).applyAxisAngle(v3(...axe), (p.m || 0) * angle * Math.PI / 180).add(piv).sub(a);
  }
  // point où le câble venu de q quitte la poulie, du côté du pratiquant (dans le plan de symétrie)
  function tangente(J, q) {
    const [, y, z] = J.barre.poulie, r = J.barre.rayon, dy = q.y - y, dz = q.z - z, d = Math.hypot(dy, dz);
    const a = Math.atan2(dz, dy) - Math.acos(r / d), b = Math.atan2(dz, dy) + Math.acos(r / d), t = Math.sin(a) < Math.sin(b) ? a : b;
    return v3(0, y + r * Math.cos(t), z + r * Math.sin(t));
  }
  // place de la barre dans la machine : son milieu est donné par la pose, elle pend dans l'axe du câble
  function poseBarre(J, p, pos) {
    const m = v3(0, p.barre[0] - pos.y, p.barre[1] - pos.z), haut = tangente(J, m).sub(m).normalize();
    return new T.Matrix4().makeTranslation(m.x, m.y, m.z)
      .multiply(new T.Matrix4().makeRotationX(Math.atan2(haut.z, haut.y)))
      .multiply(new T.Matrix4().makeTranslation(...J.barre.centre.map(x => -x)));
  }
  // la main gauche suit la poignée (du bras ou de la barre) : point de prise et orientation, pour la pose p
  // (d et p de la pose donnent l'orientation souhaitée, ajustée pour que la main entoure la poignée)
  // o.cle : nom de la prise dans le fichier de la machine ; o.retourne : comme pour PROPS.machine
  function prise(nom, pos, { cle = "prise", retourne } = {}) {
    return p => {
      const { J } = parc[nom], o = v3(...pos), M = new T.Matrix4();
      const tenu = J.poignee ? null : [J.bras, J.bascule].find(q => q && q[cle]); // pièce tenue : un bras, un levier commun aux deux mains, ou la barre
      if (tenu) {
        const axe = v3(...tenu.axe), piv = v3(...tenu.pivot);
        M.makeTranslation(piv.x, piv.y, piv.z).multiply(new T.Matrix4().makeRotationAxis(axe, (p.m || 0) * tenu.angle * Math.PI / 180)).multiply(new T.Matrix4().makeTranslation(-piv.x, -piv.y, -piv.z));
      } else if (J.barre) M.copy(poseBarre(J, p, o));
      else if (J.chariot && J.chariot.prise) M.makeTranslation(...J.chariot.dir.map(x => x * (p.m || 0) * J.chariot.course)); // poignées portées par le chariot
      const [a, b] = (J.poignee || (tenu || J.barre || J.chariot)[cle]).map(q => v3(...q).applyMatrix4(M));
      if (retourne) { a.z = -a.z; b.z = -b.z; } // demi-tour, puis symétrique : la main gauche tient l'autre bras
      const u = b.clone().sub(a).normalize(), g = a.add(b).multiplyScalar(0.5).add(o);
      const paume = v3(...p.a.p), d = v3(...p.a.d);
      paume.sub(u.clone().multiplyScalar(paume.dot(u))).normalize();
      d.sub(u.clone().multiplyScalar(d.dot(u))); d.sub(paume.clone().multiplyScalar(d.dot(paume))).normalize();
      return { ...p, a: { ...p.a, G: g.toArray(), p: paume.toArray(), d: d.toArray(), wf: true } };
    };
  }

  // machine à jambes : les mains tiennent les poignées fixes, les chevilles suivent le levier (groupe « bascule » ou « bras »).
  // Sur une presse, les pieds suivent le plateau. cheville : place de la cheville gauche et pied.fq [tangage, roulis, lacet] quand p.m = 0
  function levier(nom, pos, cheville, fq) {
    const mains = prise(nom, pos);
    return p => {
      const { J } = parc[nom];
      if (J.plateau) return { ...mains(p), l: { ...p.l, A: v3(...cheville).add(avance(J, p)).toArray(), fq } };
      const { pivot, axe, angle } = J.bascule || J.bras, t = (p.m || 0) * angle, piv = v3(...pivot).add(v3(...pos));
      const a = v3(...cheville).sub(piv).applyAxisAngle(v3(...axe), t * Math.PI / 180).add(piv);
      return { ...mains(p), l: { ...p.l, A: a.toArray(), fq: [fq[0] + axe[0] * t, fq[1], fq[2] + axe[1] * t] } };
    };
  }

  // ---------- chargement avec le personnage ----------
  const charge0 = A3.load;
  A3.load = (base, id) => Promise.all([charge0(base, id), ...((X[id] && X[id].props) || []).filter(q => q[0] === "machine").map(q => charge(base, q[1]))]).then(r => r[0]);

  // ---------- exercices ----------
  window.Body3D.GRIPS.machine = { f: [58, 80, 50], t: [80, 60, 60] }; // poignée tenue pouce refermé dessous
  window.Body3D.GRIPS.barre = { f: [66, 88, 56], t: [52, 46, 38] }; // barre épaisse, doigts et pouce refermés
  const CP = [0, 0, -0.665]; // chest press convergente : place de la machine par rapport au bassin
  X["dc-convergent"] = {
    fam: "seat", drive: prise("chest-press", CP),
    A: { m: 0.25, sh: 0.542, lean: -20, ptilt: -14, nod: 1, st: 0.15, fz: 0.52, sz: 0.015, a: { e: [0.39, -0.91, -0.13], p: [0, -0.9, 1], d: [0, 1, 0.9], grip: "machine", shrug: 0.2, prot: 0.3 } },
    B: { m: 1.22, sh: 0.542, lean: -20, ptilt: -14, nod: 1, st: 0.15, fz: 0.52, sz: 0.015, a: { e: [0.62, -0.77, -0.15], p: [-0.43, -1.09, -0.24], d: [0.18, -0.32, 1.15], grip: "machine", shrug: 0.2, prot: 1 } },
    M: { m: 0.735, sh: 0.542, lean: -20, ptilt: -14, nod: 1, st: 0.15, fz: 0.52, sz: 0.015, a: { e: [0.09, -0.98, -0.16], p: [-0.14, -1, 0.54], d: [0.07, 0.53, 1.01], grip: "machine", shrug: 0.2, prot: 0.65 } },
    props: [["machine", "chest-press", { pos: CP }]], zt: ["pec-mil"], zs: ["pec-bas", "pec-haut", "delt-ant", "tri-lat"], view: "34", views: [["face", "Face", 0, 8], ["34", "3/4", -54, 8], ["profil", "Profil", -90, 8], ["dos", "Dos", 180, 8]],
    tech: { mark: { at: "pec-bas", tick: true, sous: true, txt: "Réglez le siège : poignées en face du bas des pectoraux", short: "Bas des pectoraux" }, flare: "L", flareK: 0.35, push: "h" }
  };

  const TV = [0, 0, 1.05], TVV = [["face", "Face", 0, 8], ["34", "3/4", -130, 8], ["profil", "Profil", -90, 8], ["dos", "Dos", 180, 8]]; // tirage vertical
  X["tirage-vertical"] = {
    fam: "seat", drive: prise("tirage-vertical", TV),
    A: { m: 0, barre: [1.58, 0.22], sh: 0.385, lean: 0, fz: 0.495, fy: 0, st: 0.2, nod: -12, sz: -0.0575, a: { e: [1, 0, -0.1], p: [0, -0.5, 1], d: [0, 1, 0.5], grip: "barre", shrug: 1 } },
    B: { m: 1, barre: [0.975, 0.14], sh: 0.385, lean: -10, fz: 0.495, fy: 0, st: 0.2, nod: -6, sz: -0.0575, a: { e: [0.57, -0.81, -0.16], p: [-0.04, -0.47, 0.97], d: [-0, 0.97, 0.47], grip: "barre", shrug: 0 } },
    props: [["machine", "tirage-vertical", { pos: TV }]], zt: ["dos-larg"], zs: ["biceps", "dos-ep", "delt-post"], view: "34", views: TVV,
    tech: { mark: { at: "pec-haut", txt: "Tirez la barre jusqu'au haut des pectoraux", short: "Haut des pectoraux", tick: true }, flare: "L", push: "h", pull: true }
  };
  X["tirage-serre"] = {
    fam: "seat",
    A: { m: 0, sh: 0.36, lean: -4, fz: 0.42, st: 0.2, nod: -12, sz: -0.05, a: { h: [-0.13, 0.52, 0.27], e: [1, -0.6, 0.2], p: [-1, 0, 0], grip: "machine", shrug: 1 } },
    B: { m: 1, sh: 0.36, lean: -16, fz: 0.42, st: 0.2, nod: -6, sz: -0.05, a: { h: [-0.12, -0.12, 0.17], e: [0.5, -1, -0.5], p: [-1, 0, 0], grip: "machine", shrug: 0, prot: 0 } },
    props: [["machine", "tirage-vertical", { pos: TV, accessoire: (c, P) => A3.K.attach(c, "vbar", P) }]], view: "34", views: TVV,
    tech: { mark: { at: "pec-haut", txt: "Tirez le triangle jusqu'au haut de la poitrine", short: "Haut de la poitrine", tick: true }, push: "h", pull: true }
  };
  const RA = [0, 0, 0.86]; // rowing assis
  X["rowing-machine"] = {
    fam: "seat", drive: prise("rowing-assis", RA, { cle: "debout" }),
    A: { m: 0.1, sh: 0.515, lean: 6, fz: 0.36, st: 0.16, nod: -4, a: { e: [0.23, -0.84, -0.5], p: [-0.91, -0.1, -0.39], d: [-0.39, -0.03, 0.92], grip: "machine", shrug: 0.4, prot: 1 } },
    B: { m: 1, sh: 0.515, lean: 3, fz: 0.36, st: 0.16, nod: -4, a: { e: [0.67, -0.68, -0.3], p: [-0.99, 0.04, -0.11], d: [-0.11, -0.01, 0.99], grip: "machine", shrug: 0.2, prot: 0 } },
    props: [["machine", "rowing-assis", { pos: RA }]], zt: ["dos-ep"], zs: ["dos-larg", "delt-post", "biceps"], view: "34", views: [["face", "Face", 0, 8], ["34", "3/4", 128, 8], ["profil", "Profil", 90, 8], ["dos", "Dos", 180, 8]],
    tech: { mark: { at: "pec-bas", to: "L", txt: "Réglez le siège : poignées à hauteur du bas de la poitrine", short: "Bas de la poitrine" }, push: "h", pull: true }
  };
  const PF = [0, 0, -0.84], PFR = [0, 0, 0.965]; // pec fly, et oiseau face au dossier
  X["pec-deck"] = {
    fam: "seat", drive: prise("pec-fly", PF),
    A: { m: 0, sh: 0.47, lean: -8, fz: 0.42, st: 0.17, sz: 0.04, a: { e: [0.26, -0.36, -0.9], p: [-0.3, 0.06, 0.95], d: [0.92, -0.02, 0.4], grip: "machine", shrug: 0.4, prot: 0 } },
    B: { m: 0.97, sh: 0.47, lean: -8, fz: 0.42, st: 0.17, sz: 0.04, a: { e: [0.91, -0.41, -0.09], p: [-0.96, 0.12, -0.26], d: [-0.26, 0.03, 0.97], grip: "machine", shrug: 0.4, prot: 1 } },
    props: [["machine", "pec-fly", { pos: PF }]], zt: ["pec-mil"], zs: ["delt-ant"], view: "34", views: "gauche",
    tech: { mark: { at: "pec-mil", txt: "Réglez le siège : poignées à hauteur de la poitrine", short: "Hauteur de la poitrine" }, flare: "L" }
  };
  X["oiseau-machine"] = {
    fam: "seat", drive: prise("pec-fly", PFR, { retourne: true }),
    A: { m: -1.2, sh: 0.47, lean: 8, fz: 0.3, st: 0.2, nod: 4, a: { e: [0.8, -0, -0.6], p: [-0.99, 0, -0.1], d: [-0.1, -0, 0.99], grip: "machine", shrug: 0.5, prot: 1 } },
    B: { m: -0.2, sh: 0.47, lean: 8, fz: 0.3, st: 0.2, nod: 4, a: { e: [0.2, -0, -0.98], p: [-0.24, 0.04, 0.97], d: [0.95, 0.03, 0.33], grip: "machine", shrug: 0.5, prot: 0 } },
    props: [["machine", "pec-fly", { pos: PFR, retourne: true }]], zt: ["delt-post"], zs: ["dos-ep", "traps"], view: "34", views: [["face", "Face", 0, 8], ["34", "3/4", 145, 10], ["profil", "Profil", 90, 8], ["dos", "Dos", 180, 8]],
    tech: { mark: { at: "epaules", txt: "Réglez le siège : poignées à hauteur des épaules", short: "Hauteur des épaules", span: 0.8 } }
  };

  // vues de trois quarts et de profil prises du côté gauche : la tour, à droite du pratiquant, reste derrière lui
  const cote = (az, haut = 8) => [["face", "Face", 0, haut], ["34", "3/4", az, haut + 2], ["profil", "Profil", -90, 8], ["dos", "Dos", 180, haut + 2]];
  const PG = { e: [0.4, 0, -1], p: [-1, 0, 0], d: [0, -1, 0.4], grip: "machine", shrug: 0.4 }; // mains sur les poignées du siège
  const LE = [0, 0, -0.45]; // leg extension
  X["leg-ext"] = {
    fam: "seat", drive: levier("leg-extension", LE, [0.1, 0.275, 0.52], [0, 0, 0]),
    A: { m: 0, sh: 0.51, lean: -25, ptilt: -10, nod: 14, sz: 0.065, l: { kp: [0, 0.3, 1] }, a: { e: [0.46, 0.02, -0.89], p: [-0.96, 0.27, 0.07], d: [-0.24, -0.97, 0.41], grip: "machine", shrug: 0.4 } },
    B: { m: 1, sh: 0.51, lean: -25, ptilt: -10, nod: 14, sz: 0.065, l: { kp: [0, 1, 0.2] }, a: { e: [0.46, 0.02, -0.89], p: [-0.96, 0.27, 0.07], d: [-0.24, -0.97, 0.41], grip: "machine", shrug: 0.4 } },
    props: [["machine", "leg-extension", { pos: LE }]], view: "34", views: cote(-48), tech: { knee: true }
  };

  const LC = [0, 0, -0.45], PGC = { e: [0.6, -1, -0.4], p: [-1, 0, 0], d: [0, 0.2, 1], grip: "machine", shrug: 0.3 }; // leg curl assis
  X["leg-curl-assis"] = {
    fam: "seat", drive: levier("leg-curl-assis", LC, [0.1, 0.665, 0.96], [-78, 0, 0]),
    A: { m: 0, sh: 0.48, lean: -25, ptilt: -10, nod: 14, sz: 0.06, l: { kp: [0, 1, 0.1] }, a: { e: [0.98, -0.13, 0.17], p: [-0.94, 0.28, -0.18], d: [-0.12, 0.22, 0.99], grip: "machine", shrug: 0.3 } },
    B: { m: 1, sh: 0.48, lean: -25, ptilt: -10, nod: 14, sz: 0.06, l: { kp: [0, 0.3, 1] }, a: { e: [0.98, -0.13, 0.17], p: [-0.94, 0.28, -0.18], d: [-0.12, 0.22, 0.99], grip: "machine", shrug: 0.3 } },
    props: [["machine", "leg-curl-assis", { pos: LC }]], view: "34", views: cote(-48), tech: { knee: true }
  };

  const PC = [0, 0, 0.13]; // presse à cuisses assise
  X["presse-horizontale"] = {
    fam: "seat", drive: levier("presse-cuisses", PC, [0.12, 0.9, 0.525], [-88, 0, 0]),
    A: { m: 0.12, sh: 0.54, lean: -28, ptilt: -14, nod: 16, sz: 0.075, l: { kp: [0.1, 1, 0.2] }, a: PG },
    B: { m: 1, sh: 0.54, lean: -28, ptilt: -14, nod: 16, sz: 0.075, l: { kp: [0.1, 1, 0.2] }, a: PG },
    props: [["machine", "presse-cuisses", { pos: PC }]], view: "34", views: cote(-62), tech: { knee: true }
  };

  const LA = [0, 0, -0.02], PGL = { e: [0.5, -1, -0.3], p: [-1, 0, 0], d: [0, 0.2, 1], grip: "machine", shrug: 0.5 }; // leg curl allongé
  X["leg-curl"] = {
    fam: "lie", drive: levier("leg-curl-allonge", LA, [0.09, 0.4, -0.6], [115, 0, 0]),
    A: { m: 0, inc: 180, bh: 0.67, pz: 0.235, nod: -14, l: { kp: [0, -1, 0] }, a: { e: [0.14, -0.93, -0.33], p: [-0.95, -0.29, -0.1], d: [-0.16, 0.18, 0.99], grip: "machine", shrug: 0.5 } },
    B: { m: 1, inc: 180, bh: 0.67, pz: 0.235, nod: -14, l: { kp: [0, -1, 0] }, a: { e: [0.14, -0.93, -0.33], p: [-0.95, -0.29, -0.1], d: [-0.16, 0.18, 0.99], grip: "machine", shrug: 0.5 } },
    props: [["machine", "leg-curl-allonge", { pos: LA }]], view: "34", views: cote(-62, 14), tech: { knee: true }
  };

  const HA = [0, 0, -0.06], VH = [["face", "Face", 0, 22], ["34", "3/4", 38, 14], ["profil", "Profil", 90, 8], ["dos", "Dos", 180, 14]]; // adducteurs et abducteurs
  const PGH = { e: [0.6, 0, -1], p: [-1, 0, 0], d: [0, -1, 0.4], grip: "machine", shrug: -0.6, prot: 0.6 };
  X.adduction = {
    fam: "seat", drive: levier("adducteurs", HA, [0.44, 0.5, 0.6225], [-6, 0, 20]),
    A: { m: -0.225, sh: 0.65, lean: -12, ptilt: -8, nod: 12, sz: 0.06, l: { kp: [1.35, 0.6, 1] }, a: PGH },
    B: { m: 0.7, sh: 0.65, lean: -12, ptilt: -8, nod: 12, sz: 0.06, l: { kp: [0.85, 0.6, 1] }, a: PGH },
    props: [["machine", "adducteurs", { pos: HA }]], view: "34", views: VH
  };
  X.abduction = {
    fam: "seat", drive: levier("abducteurs", HA, [0.26, 0.395, 0.705], [-6, 0, 15]),
    A: { m: 0, sh: 0.65, lean: -12, ptilt: -8, nod: 12, sz: 0.06, l: { kp: [0.65, 0.6, 1] }, a: PGH },
    B: { m: 0.9, sh: 0.65, lean: -12, ptilt: -8, nod: 12, sz: 0.06, l: { kp: [1.15, 0.6, 1] }, a: PGH },
    props: [["machine", "abducteurs", { pos: HA }]], view: "34", views: VH
  };

  const PE = [0, 0, 0.09], ELM = [0, 0, 0.03];  // presse épaules, élévations latérales
  X["presse-epaules"] = {
    fam: "seat", drive: prise("presse-epaules", PE, { cle: "neutre" }),
    A: { m: 0.3, sh: 0.5275, lean: -18, ptilt: -8, fz: 0.42, st: 0.18, nod: 8, sz: 0.06, a: { e: [0.7, -1, 0.35], p: [-1, 0, 0], d: [0, 1, 0], grip: "machine", shrug: 0.4 } },
    B: { m: 1.05, sh: 0.5275, lean: -18, ptilt: -8, fz: 0.42, st: 0.18, nod: 8, sz: 0.06, a: { e: [0.54, -0.31, 0.78], p: [-0.9, 0.44, -0.05], d: [0.44, 0.9, 0.05], grip: "machine", shrug: 1 } },
    props: [["machine", "presse-epaules", { pos: PE }]], view: "34", views: cote(-48),
    tech: { mark: { at: "yeux", txt: "Réglez le siège : poignées à hauteur des épaules, on redescend jusqu'aux oreilles", short: "Hauteur des oreilles" }, flare: "L", flareK: 0.35, push: "h" }
  };
  X["elev-lat-machine"] = {
    fam: "seat", drive: prise("elevations-laterales", ELM),
    A: { m: 0, sh: 0.52, lean: -1, ptilt: -4, fz: 0.36, st: 0.2, sz: 0.0975, a: { e: [0.69, -0.71, -0.17], p: [-0.95, 0, -0.68], d: [-0.08, 0.19, 1], grip: "machine", shrug: 0.3 } },
    B: { m: 1, sh: 0.52, lean: -1, ptilt: -4, fz: 0.36, st: 0.2, sz: 0.0975, a: { e: [0.99, -0.05, -0.1], p: [-0.01, -1.03, -0.55], d: [0.01, 0.05, 1], grip: "machine", shrug: 0.8 } },
    props: [["machine", "elevations-laterales", { pos: ELM }]], view: "34", views: cote(-48),
    tech: { flare: "L", mark: { at: "epaules", txt: "Montez les coudes jusqu'à la hauteur des épaules", short: "Hauteur des épaules", span: 0.8 } }
  };

  const CB = [0, 0, -0.095], ET = [0, 0, -0.095]; // biceps et triceps au pupitre
  X["curl-machine"] = {
    fam: "seat", drive: prise("curl-biceps", CB),
    A: { m: 0.5, sh: 0.61, lean: 28, fz: 0.33, st: 0.18, nod: 10, sz: -0.093, a: { e: [0.1, -1, 0.2], p: [0, 0.8, 0.6], d: [0, -0.6, 0.8], grip: "machine", shrug: 0.4 } },
    B: { m: 1, sh: 0.61, lean: 28, fz: 0.33, st: 0.18, nod: 10, sz: -0.1, a: { e: [0.1, -1, 0.2], p: [0, 0.2, -1], d: [0, 1, 0.2], grip: "machine", shrug: 0.4 } },
    props: [["machine", "curl-biceps", { pos: CB }]], view: "34", views: cote(-52)
  };
  X["ext-triceps-machine"] = {
    fam: "seat", drive: prise("extension-triceps", ET),
    A: { m: 0, sh: 0.575, lean: 29, fz: 0.315, st: 0.18, nod: 8, sz: -0.045, a: { e: [0.1, -1, 0.2], p: [-1, 0, 0], d: [0, 1, 0], grip: "machine", shrug: 0.4 } },
    B: { m: 1, sh: 0.575, lean: 29, fz: 0.315, st: 0.18, nod: 8, sz: -0.045, a: { e: [0.1, -1, 0.2], p: [-1, 0, 0], d: [0, -0.6, 0.8], grip: "machine", shrug: 0.4 } },
    props: [["machine", "extension-triceps", { pos: ET }]], view: "34", views: cote(-52)
  };

  const AB = [0, 0, 0.32], ABA = { e: [0.9, -0.8, 1], p: [-1, 0, 0], d: [0, 0.3, -1], grip: "machine", shrug: 0.7 }; // abdominaux
  X["crunch-machine"] = {
    fam: "seat", drive: prise("abdominaux", AB),
    A: { m: 0, sh: 0.475, lean: -23, ptilt: -8, nod: 14, fz: 0.44, st: 0.15, sz: 0.105, a: { e: [0.36, -0.53, 0.77], p: [-1, -0.02, 0.02], d: [-0.02, 0.3, -1], grip: "machine", shrug: 0.7 } },
    B: { m: 1, sh: 0.475, lean: 27, ptilt: 2, nod: 10, fz: 0.44, st: 0.15, sz: 0.105, a: { e: [0.57, -0.51, 0.64], p: [-0.95, -0.18, 0.25], d: [-0.3, 0.77, -0.56], grip: "machine", shrug: 0.7 } },
    props: [["machine", "abdominaux", { pos: AB }]], view: "34", views: cote(-52), tech: { torso: "v" }
  };
  const LO = [0, 0, 0.14], LOA = { e: [0.5, -0.4, -1], p: [-1, 0, 0], d: [0, -0.3, 1], grip: "machine", shrug: 0.4 }; // lombaires
  const LOL = { A: [0.1, 0.405, 0.6775], fq: [-12, 0, 0], kp: [0.1, 1, 0.3] };
  X["lombaires-machine"] = {
    fam: "seat", drive: prise("lombaires", LO),
    A: { m: -0.72, sh: 0.785, lean: 49, ptilt: 12, nod: 2, sz: 0.09, l: LOL, a: LOA },
    B: { m: 0.2, sh: 0.785, lean: 3, ptilt: -4, nod: 4, sz: 0.09, l: LOL, a: LOA },
    props: [["machine", "lombaires", { pos: LO }]], view: "34", views: cote(-52), tech: { torso: "v" }
  };
  const DA = [0, 0, -0.03], DAA = { e: [1, -0.2, -0.8], p: [-1, 0, 0], d: [0, -1, 0], grip: "machine" }; // dips assis
  X["dips-machine"] = {
    fam: "seat", drive: prise("dips-assis", DA),
    A: { m: 0.42, sh: 0.535, lean: 17, fz: 0.4, st: 0.17, sz: 0.03, a: { e: [0.93, 0.07, -0.36], p: [-0.99, 0.1, -0.04], d: [-0.1, -1, -0], grip: "machine", shrug: 0.6, prot: 0.3 } },
    B: { m: 1.05, sh: 0.535, lean: 13, fz: 0.4, st: 0.17, sz: 0.03, a: { ...DAA, shrug: 0, prot: 0.2 } },
    M: { m: 0.735, sh: 0.535, lean: 15, fz: 0.4, st: 0.17, sz: 0.03, a: { e: [0.958, 0.134, -0.254], p: [-0.993, 0.084, -0.028], d: [-0.084, -0.998, -0.001], grip: "machine", shrug: 0.3, prot: 0.25 } },
    props: [["machine", "dips-assis", { pos: DA }]], view: "34", views: cote(-52), tech: { flare: "L" }
  };
  const RB = [0, 0, 0.1], RBA = { h: [0.12, -0.24, 0.34], e: [0.6, -1, 0], p: [0, -1, 0], d: [-0.4, 0, 0.9], grip: "relax", shrug: 0.5 }; // rotation du buste
  const RBL = { A: [0.24, 0.24, 0.6], fq: [0, 0, 8], kp: [0.7, 0.6, 0.6] };
  X["rotation-buste"] = {
    fam: "seat",
    A: { m: -1, sh: 0.64, twist: -40, hturn: 25, sz: 0.03, l: RBL, aL: { h: [-0.1, -0.25, 0.27], e: [1, -0.5, -0.1], p: [0.15, 0, -1], d: [-1, 0.05, -0.05], grip: "relax", shrug: 0.5 }, aR: { h: [-0.1, -0.265, 0.235], e: [1, -0.5, -0.1], p: [0.15, 0, -1], d: [-1, 0.05, -0.05], grip: "relax", shrug: 0.5 } },
    B: { m: 1, sh: 0.64, twist: 40, hturn: -25, sz: 0.03, l: RBL, aL: { h: [-0.1, -0.25, 0.27], e: [1, -0.5, -0.1], p: [0.15, 0, -1], d: [-1, 0.05, -0.05], grip: "relax", shrug: 0.5 }, aR: { h: [-0.1, -0.265, 0.235], e: [1, -0.5, -0.1], p: [0.15, 0, -1], d: [-1, 0.05, -0.05], grip: "relax", shrug: 0.5 } },
    props: [["machine", "rotation-buste", { pos: RB }]], view: "34", views: [["face", "Face", 0, 14], ["34", "3/4", -128, 14], ["profil", "Profil", -90, 8], ["dos", "Dos", 180, 10]]
  };

  const CH = [0, 0, 0.3]; // chest press classique, bras suspendus à un axe au-dessus de la tête
  X["chest-press"] = {
    fam: "seat", drive: prise("chest-press-haut", CH),
    A: { m: 0.62, sh: 0.61, lean: -8, ptilt: -8, nod: 22, st: 0.15, fz: 0.4, sz: 0.0675, a: { e: [0.66, -0.74, -0.15], p: [-0.16, -1.04, 0.72], d: [-0.01, 0.73, 1.05], grip: "machine", shrug: 0.2, prot: 0.2 } },
    B: { m: 1.75, sh: 0.61, lean: -8, ptilt: -8, nod: 22, st: 0.15, fz: 0.4, sz: 0.0675, a: { e: [0.6, -0.8, 0.01], p: [0.06, -0.68, 1.08], d: [0, 1.08, 0.68], grip: "machine", shrug: 0.2, prot: 1 } },
    props: [["machine", "chest-press-haut", { pos: CH }]], view: "34", views: cote(-52),
    tech: { mark: { at: "pec-mil", to: "L", txt: "Réglez le siège : poignées à hauteur du milieu de la poitrine", short: "Milieu de la poitrine" }, flare: "L", flareK: 0.35, push: "h" }
  };
  // tour devant le pratiquant : trois quarts arrière
  const DV = [["face", "Face", 0, 14], ["34", "3/4", -128, 12], ["profil", "Profil", -90, 8], ["dos", "Dos", 180, 10]];
  const TC = [0, 0, 0.05]; // tirage vertical à leviers
  X["tirage-convergent"] = {
    fam: "seat", drive: prise("tirage-leviers", TC),
    A: { m: 0.3, sh: 0.45, lean: 5, fz: 0.2, st: 0.17, nod: -10, sz: -0.11, a: { e: [0.36, -0.9, 0.23], p: [-0.03, 0.03, 1.02], d: [0.01, 0.99, 0.17], grip: "machine", shrug: 1 } },
    B: { m: 0.94, sh: 0.45, lean: -11, fz: 0.2, st: 0.17, nod: -4, sz: -0.11, a: { e: [0.23, -0.97, 0.01], p: [-0.08, -0.06, 1.04], d: [-0.01, 0.94, 0.34], grip: "machine", shrug: 0, prot: 0 } },
    props: [["machine", "tirage-leviers", { pos: TC }]], view: "34", views: DV,
    tech: { mark: { at: "epaules", txt: "Tirez jusqu'à ce que les mains arrivent près des épaules", short: "Hauteur des épaules", span: 0.8 }, flare: "L", push: "h", pull: true }
  };
  // tractions et dips assistés : à genoux sur le plateau, face à la tour ; p.m = descente du plateau
  const TA = [0, 0, -0.02], genoux = (y, z) => ({ A: [0.1, y, z], fq: [70, 0, 0], kp: [0, -0.2, 1] });
  X["tractions-assistees"] = {
    fam: "stand",
    A: { m: 0.98, at: [0, 0.155, -0.09], nod: -4, l: genoux(0.65, -0.46), a: { G: [0.51, 2.167, 0.024], e: [1, -0, 0.02], p: [0.04, 0.27, 0.96], d: [-0.01, 0.96, -0.27], wf: true, grip: "bar", shrug: 0.7 } },
    B: { m: 0, at: [0, 0.56, -0.09], lean: -10, nod: -10, l: genoux(1.095, -0.46), a: { G: [0.51, 2.167, 0.024], e: [1, -0.45, 0.45], p: [-0.08, -0.54, 0.84], d: [-0.02, 0.84, 0.54], wf: true, grip: "bar", shrug: 0.3, prot: 0 } },
    props: [["machine", "tractions-assistees", { pos: TA }]], view: "34", views: DV,
    tech: { flare: "L", torso: "v" }
  };
  const DP = [0, 0, 0.14], DPA = { G: [0.355, 1.312, 0.05], p: [-0.75, -0.7, 0], d: [0.7, -0.75, 0], wf: true, grip: "machine" };
  X["dips-assistes"] = {
    fam: "stand",
    A: { m: 0.3, at: [0, 0.47, -0.066], lean: 15, ptilt: 6, nod: 6, l: genoux(0.965, -0.51), a: { G: [0.355, 1.312, 0.05], p: [-0.83, -0.6, 0.02], d: [0.6, -0.83, 0], wf: true, grip: "machine", e: [0.34, 0, -0.94], shrug: 0, prot: 0.3 } },
    B: { m: 0.71, at: [0, 0.285, 0.026], lean: 20, ptilt: 10, nod: 10, l: genoux(0.78, -0.42), a: { G: [0.355, 1.312, 0.05], p: [-0.95, -0.37, 0.06], d: [0.37, -0.96, 0.01], wf: true, grip: "machine", e: [0.55, 0.03, -0.84], shrug: 0.3, prot: 0 } },
    props: [["machine", "tractions-assistees", { pos: DP }]], view: "34", views: DV,
    tech: { torso: "v", flare: "L" }
  };

  // ---------- machines à disques ----------
  {
    const VAP = [["face", "Face", 0, 10], ["34", "3/4", 145, 12], ["profil", "Profil", 90, 8], ["dos", "Dos", 180, 10]]; // appui devant le pratiquant
    const RH = [0, 0, -0.04]; // rowing haut
    X["rowing-haut"] = {
      fam: "seat", drive: prise("rowing-haut", RH),
      A: { m: 0.4, sh: 0.61, lean: 16, fz: 0.4, st: 0.17, nod: -14, sz: 0, a: { e: [0.81, -0.59, 0.01], p: [-0.01, -0.6, 0.94], d: [-0.02, 0.94, 0.6], grip: "machine", shrug: 1, prot: 1 } },
      B: { m: 1, sh: 0.61, lean: -2, fz: 0.4, st: 0.17, nod: -4, sz: 0, a: { e: [0.3, -0.75, -0.59], p: [-0.04, -0.74, 0.9], d: [-0.03, 0.9, 0.74], grip: "machine", shrug: 0.1, prot: 0 } },
      props: [["machine", "rowing-haut", { pos: RH }]], view: "34", views: [["face", "Face", 0, 10], ["34", "3/4", 58, 12], ["profil", "Profil", 90, 8], ["dos", "Dos", 180, 10]],
      tech: { push: "h", pull: true, flare: "L" }
    };
    const RB = [0, 0, 0.55]; // rowing bas
    X["rowing-bas"] = {
      fam: "seat", drive: prise("rowing-bas", RB),
      A: { m: 0.295, sh: 0.585, lean: 14, fz: 0.37, st: 0.17, nod: -8, sz: -0.0225, a: { e: [0.78, -0.59, -0.2], p: [-0.02, -0.98, -0.22], d: [-0.01, -0.22, 0.98], grip: "machine", shrug: 0.4, prot: 1 } },
      B: { m: 1, sh: 0.585, lean: 5, fz: 0.37, st: 0.17, nod: -4, sz: -0.0225, a: { e: [0.35, -0.45, -0.82], p: [0, -0.99, 0.43], d: [0, 0.43, 0.99], grip: "machine", shrug: 0.1, prot: 0 } },
      props: [["machine", "rowing-bas", { pos: RB }]], view: "34", views: VAP,
      tech: { mark: { at: "pec-bas", to: "L", txt: "Réglez le siège : poignées à hauteur du bas des côtes", short: "Bas des côtes" }, push: "h", pull: true }
    };
    const BT = [0, 0, -0.32], BTL = { A: [0.24, 0.345, -0.02], fq: [-5, 12, 0], kp: [0.2, 0, 1] }; // barre en T, debout sur les plateaux
    X["rowing-tbar"] = {
      fam: "stand", drive: prise("barre-t", BT),
      A: { m: 0.26, at: [0, 0.05, -0.24], lean: 62, ptilt: 52, nod: -34, l: BTL, a: { e: [0.3, 0, -1], p: [-1, 0, 0], d: [0, -1, 0.2], grip: "machine", shrug: 0.4, prot: 1 } },
      B: { m: 1, at: [0, 0.05, -0.24], lean: 58, ptilt: 50, nod: -32, l: BTL, a: { e: [0.4, 0.3, -1], p: [-1, 0, 0], d: [0, -0.8, 0.6], grip: "machine", shrug: 0.2, prot: 0 } },
      props: [["machine", "barre-t", { pos: BT }]], view: "profil", views: "up",
      tech: { torso: "v", knee: true }
    };
    // squat au pendulum : le bassin et le buste suivent le balancier (t = angle du bras, en degrés, vers le haut)
    const PS = [0, 0, 0.3], pend = t => {
      const r = t * Math.PI / 180, y = -0.885, z = -1.074;
      return { m: t / 45, at: [0, 1.64 + y * Math.cos(r) - z * Math.sin(r) - H0, 0.74 + y * Math.sin(r) + z * Math.cos(r) + PS[2]], lean: -17.8 + t };
    };
    const PSL = { A: [0.14, 0.39, 0.425], fq: [-40, 8, 0], kp: [0.2, 1, 0.5] }, PSA = { e: [0.8, -1, 0.1], p: [-0.6, 0, 1], d: [0, 1, 0.2], grip: "machine", shrug: 0.4 };
    X["pendulum-squat"] = {
      fam: "stand", drive: prise("pendulum", PS),
      A: { ...pend(8), ptilt: -14, nod: 8, l: PSL, a: PSA },
      M: { ...pend(-2), ptilt: -26, nod: 14, l: PSL, a: PSA },
      B: { ...pend(-12), ptilt: -38, nod: 22, l: PSL, a: PSA },
      props: [["machine", "pendulum", { pos: PS }]], view: "34", views: "up", tech: { knee: true }
    };
    // ---------- lot 6 : jambes, mollets et fessiers ----------
    // presse 45° : les chevilles suivent le plateau, qui coulisse le long des rails
    const P45 = [0, 0, -0.64], PRESSV = [["profil", "Profil", 90, 8], ["34", "3/4", 120, 22], ["dessus", "Dessus", 95, 55], ["gauche", "Gauche", -120, 22]];
    const P45L = { inc: 28.5, bh: 0.215, pz: 0, nod: 16 }, P45A = { G: [0.405, 0.375, 0.15], wf: true, e: [0.8, 0.3, -0.6], p: [-0.25, -0.95, 0], d: [0.72, -0.2, 0.68], grip: "machine", shrug: 0 };
    const pousse = m => ({ ...P45L, m, l: { A: [0.13, 1.074 - 0.4784 * m, 0.886 - 0.3621 * m], fq: [-120, 8, 0], kp: [0.35, 0.8, -0.6] }, a: P45A });
    X.presse = { fam: "lie", A: pousse(0.93), B: pousse(0.47), props: [["machine", "presse-45", { pos: P45 }]], view: "profil", views: PRESSV, tech: { knee: true } };
    X["mollets-presse"] = {
      fam: "lie",
      A: { ...P45L, m: 0.5, l: { B: [0.12, 0.708, 0.776], fq: [-140, 0, 0], kp: [0.15, 0.8, -0.6] }, a: P45A },
      B: { ...P45L, m: 0.4, l: { B: [0.12, 0.756, 0.812], fq: [-92, 0, 0], kp: [0.15, 0.8, -0.6] }, a: P45A },
      props: [["machine", "presse-45", { pos: P45 }]], view: "profil", views: PRESSV
    };
    // hack squat : le corps descend avec le chariot, le long des rails
    const HS = [0, 0, 1.0], hack = m => ({ m, at: [0, 1.127 - 0.5372 * m - H0, -0.56 + 0.5927 * m], lean: -46 });
    const HSL = { A: [0.14, 0.552, 0.57], fq: [-54, 8, 0], kp: [0.2, 1, 0.5] }, HSA = { e: [0.25, -1, 0.4], p: [-1, 0, 0], d: [0, 0.69, -0.72], grip: "machine", shrug: 0.4 };
    X["hack-squat"] = {
      fam: "stand", drive: prise("hack-squat", HS),
      A: { ...hack(0.5), ptilt: -44, nod: 26, l: HSL, a: { e: [0.16, -0.29, 0.94], p: [-0.71, 0.7, 0.1], d: [0.41, 0.52, -0.74], grip: "machine", shrug: 0.4 } },
      B: { ...hack(1), ptilt: -38, nod: 30, l: HSL, a: { e: [0.23, -0.32, 0.92], p: [-0.69, 0.72, 0.1], d: [0.42, 0.51, -0.75], grip: "machine", shrug: 0.4 } },
      props: [["machine", "hack-squat", { pos: HS }]], view: "profil", views: "up", tech: { knee: true }
    };
    const MDL = { B: [0.11, 0.25, 0.19], kp: [0, 0, 1] }, MDA = { e: [0.8, -1, 0], p: [-1, 0.2, 0], d: [0, 1, 0.5], grip: "machine", shrug: 0.4, wf: true };
    X["mollets-debout"] = {
      fam: "stand",
      A: { m: 0.42, at: [0, 0.185, 0.08], l: { ...MDL, fq: [-22, 0, 0] }, a: { e: [0.62, -0.78, 0], p: [-1.01, 0.08, -0.09], d: [-0.16, 1, 0.48], grip: "machine", shrug: 0.4, wf: true, G: [0.2, 1.845, 0.43] } },
      B: { m: 0.78, at: [0, 0.26, 0.08], l: { ...MDL, fq: [32, 0, 0] }, a: { e: [0.62, -0.78, 0], p: [-1.01, 0.11, -0.06], d: [-0.11, 1, 0.49], grip: "machine", shrug: 0.4, wf: true, G: [0.2, 1.895, 0.46] } },
      props: [["machine", "mollets-debout"]], view: "profil", views: "up"
    };
    const MA = [0, 0, -0.17], MAL = { B: [0.13, 0.191, 0.615], kp: [0, 0.3, 1] }, MAA = { e: [0.8, -0.8, -0.3], p: [0, -1, 0], d: [0, 0, 1], grip: "machine", shrug: 0.2 };
    X["mollets-assis"] = {
      fam: "seat", drive: prise("mollets-assis", MA),
      A: { m: -0.3, sh: 0.6, lean: 4, nod: 6, l: { ...MAL, fq: [-22, 0, 0] }, a: { e: [0.21, -0.86, -0.46], p: [-0.02, -0.99, -0.11], d: [-0, -0.11, 0.99], grip: "machine", shrug: 0.2 } },
      B: { m: 0.9, sh: 0.6, lean: 0, nod: 6, l: { ...MAL, B: [0.13, 0.205, 0.615], fq: [23, 0, 0] }, a: { e: [0.22, -0.84, -0.49], p: [0.02, -0.99, 0.11], d: [-0, 0.11, 0.99], grip: "machine", shrug: 0.2 } },
      props: [["machine", "mollets-assis", { pos: MA }]], view: "profil", views: "up"
    };
    const HT = [0, 0, 0.7], HTL = { A: [0.17, 0.35, 0.53], fq: [-12, 10, 0], kp: [0.25, 1, 0.3] }, HTA = { e: [0.3, -1, -0.2], grip: "relax", shrug: 0.2, prot: 0.6, wf: true };
    // mains posées sur le boudin, qu'elles accompagnent pendant la montée
    const boudin = p => { const t = (4.75 - p.m * 35) * Math.PI / 180, r = 0.423, h = 0.09; return { ...p, a: { ...p.a, G: [0.2, 0.875 + r * Math.sin(t) + h, r * Math.cos(t) - 0.32], p: [0, -1, 0.35], d: [-0.2, 0.35, 1] } }; };
    X["hip-thrust-machine"] = {
      fam: "lie", drive: boudin,
      A: { m: 0.415, inc: 34, bh: 0.345, pz: 0.06, nod: -14, l: HTL, a: { e: [0.6, -0.75, -0.27], grip: "relax", shrug: 0.2, prot: 0.6, wf: true } },
      M: { m: 0.095, inc: 21.5, bh: 0.532, pz: 0.0475, nod: 6, l: HTL, a: { e: [0.62, -0.74, -0.25], grip: "relax", shrug: 0.2, prot: 0.6, wf: true } },
      B: { m: -0.375, inc: 3, bh: 0.69, pz: 0.05, nod: 26, l: HTL, a: { e: [0.66, -0.68, -0.33], grip: "relax", shrug: 0.2, prot: 0.6, wf: true } },
      props: [["machine", "hip-thrust", { pos: HT }]], view: "profil", views: "up", tech: { knee: true, torso: "h" }
    };
    // fessiers debout : la jambe droite pousse la barre vers l'arrière, avant-bras sur les coussins
    const FE = { at: [0, 0.11, 0], lean: 32, ptilt: 24, nod: -16 }, FEA = { W: [0.185, 1.32, 0.81], wf: true, e: [0.3, -1, -0.4], p: [-1, 0, 0], d: [0, 0, 1], grip: "machine", shrug: 0.3 };
    const FEL = { A: [0.1, 0.2, -0.03], fq: [0, 6, 0], kp: [0.1, 0, 1] };
    X["fessiers-machine"] = {
      fam: "stand",
      A: { ...FE, m: 0, lL: FEL, lR: { A: [0.09, 0.63, -0.225], fq: [80, 0, 0], kp: [0, -0.4, 1] }, a: FEA },
      B: { ...FE, m: 0.9, ptilt: 34, lL: FEL, lR: { A: [0.09, 0.8, -0.76], fq: [118, 0, 0], kp: [0, -1, 0.4] }, a: FEA },
      props: [["machine", "fessiers"]], view: "gauche", views: [["gauche", "Profil", -90, 8], ["34", "3/4", -50, 14], ["face", "Face", 0, 10], ["dos", "Dos", 180, 10]]
    };
    // ---------- fin du lot 6 ----------
    // ---------- lot 7 : développés, pull-over, leg curl debout, Smith machine ----------
    const DI = [0, 0, -1.369], DIA = { p: [-1, 0, 0.1], d: [0, 0.6, 0.8], grip: "machine" };
    X["di-machine"] = {
      fam: "seat", drive: prise("developpe-incline", DI),
      A: { m: 0.3, sh: 0.535, sz: -0.07, lean: -36, ptilt: -34, fz: 0.42, st: 0.2, nod: 14, a: { p: [-1, -0.01, 0.07], d: [-0.03, 0.6, 0.8], grip: "machine", e: [0.55, -0.75, -0.36], shrug: 0.1, prot: 0.2 } },
      B: { m: 1.45, sh: 0.535, sz: -0.07, lean: -36, ptilt: -34, fz: 0.42, st: 0.2, nod: 14, a: { ...DIA, e: [1, -0.6, 0], shrug: 0.3, prot: 1 } },
      M: { m: 0.875, sh: 0.535, sz: -0.07, lean: -36, ptilt: -34, fz: 0.42, st: 0.2, nod: 14, a: { p: [-0.973, -0.168, -0.181], d: [-0.321, 0.542, 0.777], grip: "machine", e: [0.703, -0.696, -0.145], shrug: 0.2, prot: 0.6 } },
      props: [["machine", "developpe-incline", { pos: DI }]], zt: ["pec-haut"], zs: ["pec-mil", "delt-ant", "tri-lat"], view: "34", views: "gauche",
      tech: { mark: { at: "pec-haut", to: "L", txt: "Réglez le siège : poignées à hauteur du haut des pectoraux", short: "Haut des pectoraux" }, flare: "L", flareK: 0.35, push: "h" }
    };
    const DD = [0, 0, -0.046], DDA = { p: [-1, 0, 0.2], d: [0, 0.1, 1], grip: "machine" };
    X["dd-machine"] = {
      fam: "seat", drive: prise("developpe-decline", DD),
      A: { m: 0.1, sh: 0.63, sz: 0, lean: -38, ptilt: -30, fz: 0.44, st: 0.19, nod: 16, a: { p: [-1, 0.02, 0.18], d: [-0.02, 0.09, 1], grip: "machine", e: [0.46, -0.39, -0.79], shrug: 0, prot: 0.2 } },
      B: { m: 0.9, sh: 0.63, sz: 0, lean: -38, ptilt: -30, fz: 0.44, st: 0.19, nod: 16, a: { p: [-1.01, 0.06, 0.08], d: [-0.11, 0.07, 1], grip: "machine", e: [0.69, -0.6, -0.4], shrug: 0.1, prot: 1 } },
      props: [["machine", "developpe-decline", { pos: DD }]], view: "34", views: "gauche",
      tech: { mark: { at: "pec-bas", to: "L", txt: "Réglez le siège : poignées à hauteur du bas de la poitrine", short: "Bas de la poitrine" }, flare: "L", flareK: 0.35, push: "h" }
    };
    const PO = { sh: 0.5, sz: -0.02, lean: -28, ptilt: -22, fz: 0.42, st: 0.17 };
    X["pullover-machine"] = {
      fam: "seat", drive: prise("pullover", [0, 0, 0]),
      A: { ...PO, m: 0, nod: 6, sh: 0.58, sz: 0.03, lean: -33, a: { e: [0.34, 0.53, 0.77], p: [0.02, 0.98, -0.2], d: [-0.02, -0.2, -0.98], grip: "machine", shrug: 1 } },
      M: { ...PO, m: 0.55, nod: 8, sh: 0.58, sz: 0.03, lean: -33, a: { e: [0.26, -0.76, 0.59], p: [-0.01, -0.09, 1], d: [0.01, 1, 0.09], grip: "machine", shrug: 0.4 } },
      B: { ...PO, m: 1, nod: 10, sh: 0.58, sz: 0.03, lean: -33, a: { e: [0.29, -0.52, -0.81], p: [-0.02, -0.99, -0.14], d: [0.01, -0.14, 0.99], grip: "machine", shrug: 0 } },
      props: [["machine", "pullover"]], view: "34", views: "up", tech: { torso: "v" }
    };
    const LCA = { G: [0.2, 1.115, 0.435], wf: true, e: [0.6, -1, -0.2], p: [-1, 0, 0], d: [0, 0, 1], grip: "machine", shrug: 0.3 };
    X["leg-curl-debout"] = {
      fam: "stand",
      A: { m: 0, at: [0, 0, -0.085], lean: 16, ptilt: 10, nod: -8, lL: { st: 0.1, z: 0.05 }, lR: { A: [0.1, 0.11, -0.02], fq: [8, 0, 0], kp: [0, 0, 1] }, a: LCA },
      M: { m: 0.46, at: [0, 0, -0.085], lean: 16, ptilt: 10, nod: -8, lL: { st: 0.1, z: 0.05 }, lR: { A: [0.1, 0.2, -0.36], fq: [52, 0, 0], kp: [0, 0, 1] }, a: LCA }, // la cheville décrit un arc autour du genou
      B: { m: 0.95, at: [0, 0, -0.085], lean: 16, ptilt: 10, nod: -8, lL: { st: 0.1, z: 0.05 }, lR: { A: [0.1, 0.56, -0.47], fq: [96, 0, 0], kp: [0, -0.2, 1] }, a: LCA },
      props: [["machine", "leg-curl-debout"]], view: "profil", views: "up", tech: { knee: true }
    };
    // ---------- fin du lot 7 ----------
  }

  window.Machines3D = { charge, parc, studio };
})();
