// Personnage 3D (three.js) : chargement du corps, squelette, résolution des poses, rendu.
// Le corps et les cheveux viennent de MakeHuman (actifs CC0) : voir tools/body/build_body.py.
// Repère : mètres, sol en y = 0, le personnage regarde vers +z au repos, +x = sa gauche.
(function () {
  "use strict";
  const T = window.THREE;
  if (!T) return;

  const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const V = a => new T.Vector3(a[0], a[1], a[2]);
  const R = Math.PI / 180;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const _m = new T.Matrix4(), _m2 = new T.Matrix4();

  // rotation qui amène le repère (d0, r0) sur (d, r) ; d = axe principal, r = axe de référence
  function frameQuat(d0, r0, d, r, out = new T.Quaternion()) {
    const a = d0.clone().normalize(), b = r0.clone().sub(a.clone().multiplyScalar(r0.dot(a))).normalize();
    const c = d.clone().normalize(), e = r.clone().sub(c.clone().multiplyScalar(r.dot(c))).normalize();
    _m.makeBasis(a, b, a.clone().cross(b));
    _m2.makeBasis(c, e, c.clone().cross(e));
    _m2.multiply(_m.transpose());
    return out.setFromRotationMatrix(_m2);
  }
  // repère « tronc » : Y → haut, Z → avant
  const Y0 = v3(0, 1, 0), Z0 = v3(0, 0, 1), X0 = v3(1, 0, 0);
  const bodyQuat = (up, fwd) => frameQuat(Y0, Z0, up, fwd);

  // ---------- chargement ----------
  // sommets quantifiés (même disposition pour body.bin et accessoires.bin)
  function geometrie(J, buf) {
    const L = J.layout, n = J.verts;
    const qp = new Uint16Array(buf, L.pos[0], n * 3), qn = new Int8Array(buf, L.nor[0], n * 3), qu = new Uint16Array(buf, L.uv[0], n * 2);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), tan = new Float32Array(n * 4);
    const qt = new Int8Array(buf, L.tan[0], n * 4);
    for (let i = 0; i < n * 4; i++) tan[i] = qt[i] / 127;
    const [b0, b1] = J.bbox;
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = b0[k] + (b1[k] - b0[k]) * qp[i * 3 + k] / 65535;
      nor[i * 3 + k] = qn[i * 3 + k] / 127;
    }
    for (let i = 0; i < n * 2; i++) uv[i] = qu[i] / 65535;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    g.setAttribute("normal", new T.BufferAttribute(nor, 3));
    g.setAttribute("uv", new T.BufferAttribute(uv, 2));
    g.setAttribute("tangent", new T.BufferAttribute(tan, 4));
    g.setAttribute("skinIndex", new T.BufferAttribute(new Uint8Array(buf, L.ji[0], n * 4), 4));
    g.setAttribute("skinWeight", new T.BufferAttribute(new Uint8Array(buf, L.jw[0], n * 4), 4, true));
    if (L.eye) g.setAttribute("color", new T.BufferAttribute(new Uint8Array(buf, L.eye[0], n * 3), 3, true));
    g.setIndex(new T.BufferAttribute(new Uint16Array(buf, L.index[0], L.index[1] / 2), 1));
    return g;
  }
  let bodyP = null;
  const REV = "4";  // à changer quand les fichiers de 3d/ changent (évite un mélange d'anciens et de nouveaux fichiers en cache)
  function loadBody(base) {
    if (bodyP) return bodyP;
    const u = f => base + f + "?v=" + REV;
    const img = f => new Promise((ok, ko) => new T.TextureLoader().load(u(f), ok, undefined, ko));
    const lit = (f, k) => fetch(u(f)).then(r => { if (!r.ok) throw new Error(r.status); return r[k](); });
    const json = f => lit(f, "json"), bin = f => lit(f, "arrayBuffer");
    bodyP = Promise.all([
      json("body.json"), bin("body.bin"),
      img("skin.jpg"), img("hair.png"), img("zones.png"), img("normal.png"),
      json("accessoires.json"), bin("accessoires.bin"), img("accessoires.webp"), img("accessoires-zones.png")
    ]).then(([J, buf, tex, hair, zmap, nmap, AJ, abuf, atex, azones]) => {
      for (const t of [tex, hair, atex]) { t.colorSpace = T.SRGBColorSpace; t.flipY = true; t.anisotropy = 4; }
      // sillons entre les muscles : carte de normales, dans le repère (tangente, bitangente, normale) des sommets
      nmap.colorSpace = T.NoColorSpace; nmap.flipY = true; nmap.anisotropy = 4;
      // carte des zones : numéro lu texel par texel (pas de filtrage ni de conversion de couleur)
      for (const t of [zmap, azones]) {
        t.flipY = true; t.generateMipmaps = false; t.colorSpace = T.NoColorSpace;
        t.minFilter = t.magFilter = T.NearestFilter;
      }
      const g = geometrie(J, buf);
      for (const [s, c] of J.groups) g.addGroup(s, c, g.groups.length);
      g.computeBoundingSphere();
      const acc = { g: geometrie(AJ, abuf), groupes: AJ.groupes, tex: atex, zmap: azones };
      return { J, g, tex, hair, zmap, nmap, acc };
    });
    return bodyP;
  }

  // ---------- matériau de peau : surbrillance des muscles ciblés ----------
  // zones.png donne la zone de chaque texel (rouge = numéro × 10, vert = short). Les contours sont donc ceux
  // des formes anatomiques de tools/body/zones.py, et non les arêtes du maillage ; un filtrage bilinéaire
  // sur 4 points, élargi selon la taille du pixel à l'écran, adoucit le bord sans l'élargir.
  const ZONE_GLSL = `
uniform sampler2D zoneMap;
uniform float zoneT[32];
uniform float zoneS[32];
uniform float zoneDbg;
int zoneId(ivec2 p) {
  vec4 c = texelFetch(zoneMap, clamp(p, ivec2(0), textureSize(zoneMap, 0) - 1), 0);
  return clamp(int(c.r * 25.5 + 0.5), 0, 31);
}
vec3 zoneAt(ivec2 p) {
  vec4 c = texelFetch(zoneMap, clamp(p, ivec2(0), textureSize(zoneMap, 0) - 1), 0);
  int id = clamp(int(c.r * 25.5 + 0.5), 0, 31);
  return vec3(zoneT[id], zoneS[id], c.g);
}
vec3 zoneBil(vec2 t) {
  vec2 f = fract(t);
  ivec2 i = ivec2(floor(t));
  return mix(mix(zoneAt(i), zoneAt(i + ivec2(1, 0)), f.x), mix(zoneAt(i + ivec2(0, 1)), zoneAt(i + ivec2(1, 1)), f.x), f.y);
}
vec3 zonePal(int id) {
  float h = fract(float(id) * 0.618034), s = 0.5 + 0.4 * float(id % 2), v = 0.95 - 0.3 * float((id / 2) % 2);
  vec3 p = abs(fract(vec3(h) + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return v * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), s);
}
`;
  const ZONE_FRAG = `#include <map_fragment>
{
  vec2 tz = vMapUv * vec2(textureSize(zoneMap, 0)) - 0.5;
  vec2 ex = 0.3 * dFdx(tz), ey = 0.3 * dFdy(tz);
  vec3 zw = 0.25 * (zoneBil(tz + ex + ey) + zoneBil(tz + ex - ey) + zoneBil(tz - ex + ey) + zoneBil(tz - ex - ey));
  float k = 1.0 - 0.15 * zw.z;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.48, 0.48), zw.y * 0.55 * k);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.10, 0.12), zw.x * 0.75 * k);
  if (zoneDbg > 0.5) { int id = zoneId(ivec2(floor(tz + 0.5))); if (id > 0) diffuseColor.rgb = zonePal(id); }
}`;
  // les accessoires passent par la même matière (zu0 : zones allumées, communes avec la peau)
  function skinMaterial(tex, zmap, nmap, zu0) {
    const m = new T.MeshStandardMaterial({ map: tex, normalMap: nmap || null, roughness: nmap ? 0.58 : 0.82, metalness: 0 });
    const zu = { zoneT: { value: new Float32Array(32) }, zoneS: { value: new Float32Array(32) }, zoneDbg: { value: 0 }, ...zu0, zoneMap: { value: zmap } };
    m.userData.zu = zu;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, zu);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + ZONE_GLSL)
        .replace("#include <map_fragment>", ZONE_FRAG);
    };
    return m;
  }

  // ---------- personnage ----------
  // Accessoires (3d/accessoires.*) portés par défaut ; la ceinture de force est réservée à certains exercices (ceinture: true).
  // nu: true : sans vêtements (mannequin des images de muscles).
  const TENUE = ["chaussures", "short", "gants", "montre"];
  class Figure {
    constructor(B, { nu = false, ceinture = false } = {}) {
      this.B = B;
      const J = B.J;
      this.names = J.bones.map(b => b.n);
      this.ix = Object.fromEntries(this.names.map((n, i) => [n, i]));
      this.par = J.bones.map(b => b.p);
      this.h0 = J.bones.map(b => V(b.h));
      this.t0 = J.bones.map(b => V(b.t));
      this.bones = J.bones.map((b, i) => {
        const o = new T.Bone();
        o.name = b.n;
        const p = b.p < 0 ? this.h0[i] : this.h0[i].clone().sub(this.h0[b.p]);
        o.position.copy(p);
        return o;
      });
      this.bones.forEach((o, i) => { if (this.par[i] >= 0) this.bones[this.par[i]].add(o); });
      this.root = new T.Group();
      this.root.add(this.bones[0]);
      this.root.updateMatrixWorld(true);
      const skel = new T.Skeleton(this.bones);
      const mats = [skinMaterial(B.tex, B.zmap, B.nmap), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.25 }),
        new T.MeshStandardMaterial({ map: B.hair, alphaTest: 0.42, side: T.DoubleSide, roughness: 0.8 })];
      this.mesh = new T.SkinnedMesh(B.g, mats);
      this.zu = mats[0].userData.zu;
      this.mesh.add(this.bones[0]);
      this.mesh.bind(skel);
      this.mesh.castShadow = true;
      this.mesh.frustumCulled = false;
      this.root.add(this.mesh);
      if (nu) { // la peau cachée par les vêtements est rangée juste après la peau visible
        const g = B.g.clone(); g.clearGroups();
        const [vis, eye, hair] = B.J.groups;
        g.addGroup(vis[0], vis[1] + B.J.cache[1], 0); g.addGroup(...eye, 1); g.addGroup(...hair, 2);
        this.mesh.geometry = g;
      } else {
        const g = B.acc.g.clone(); g.clearGroups();
        for (const a of B.acc.groupes) if (TENUE.includes(a.nom) || (ceinture && a.nom === "ceinture")) g.addGroup(a.debut, a.nombre, 0);
        const m = skinMaterial(B.acc.tex, B.acc.zmap, null, this.zu);
        m.side = T.DoubleSide; // l'intérieur du short se voit par l'ourlet
        this.tenue = new T.SkinnedMesh(g, [m]);
        this.tenue.bind(skel, this.mesh.bindMatrix);
        this.tenue.castShadow = true;
        this.tenue.frustumCulled = false;
        this.root.add(this.tenue);
      }
      this.Qw = this.names.map(() => new T.Quaternion());
      this.Pw = this.h0.map(p => p.clone());
      this.lm = Object.fromEntries(Object.entries(J.landmarks).map(([k, v]) => [k, Array.isArray(v) ? V(v) : v]));
      this._restData();
    }
    _restData() {
      const h = n => this.h0[this.ix[n]], t = n => this.t0[this.ix[n]];
      this.arm = {}; this.leg = {};
      for (const S of ["L", "R"]) {
        const s0 = h("upperarm." + S), e0 = h("forearm." + S), w0 = h("hand." + S), k0 = t("hand." + S);
        const i0 = h("finger2-1." + S), p0 = h("finger5-1." + S);
        const hd = k0.clone().sub(w0).normalize(), ac = i0.clone().sub(p0).normalize();
        const side = S === "L" ? 1 : -1;
        const palm = hd.clone().cross(ac).multiplyScalar(side).normalize();
        this.arm[S] = {
          a: e0.distanceTo(s0), b: w0.distanceTo(e0), ud: e0.clone().sub(s0).normalize(), fd: w0.clone().sub(e0).normalize(),
          n0: e0.clone().sub(s0).cross(w0.clone().sub(e0)).normalize(), hd, palm, ac, side
        };
        const H0 = h("thigh." + S), K0 = h("shin." + S), A0 = h("foot." + S);
        this.leg[S] = { a: K0.distanceTo(H0), b: A0.distanceTo(K0), td: K0.clone().sub(H0).normalize(), sd: A0.clone().sub(K0).normalize(), n0: X0.clone(), ankle: A0.clone() };
      }
    }
    // position monde de la tête d'un os, d'après la rotation monde du parent
    _place(i) {
      const p = this.par[i];
      if (p < 0) return;
      this.Pw[i].copy(this.h0[i]).sub(this.h0[p]).applyQuaternion(this.Qw[p]).add(this.Pw[p]);
    }
    _set(n, q) { const i = this.ix[n]; this.Qw[i].copy(q); this._place(i); return i; }
    _apply() {
      for (let i = 0; i < this.bones.length; i++) {
        const b = this.bones[i], p = this.par[i];
        if (p < 0) { b.quaternion.copy(this.Qw[i]); b.position.copy(this.Pw[i]); }
        else b.quaternion.copy(this.Qw[p]).invert().multiply(this.Qw[i]);
      }
    }
    P(n) { return this.Pw[this.ix[n]]; }
    tail(n) { const i = this.ix[n]; return this.t0[i].clone().sub(this.h0[i]).applyQuaternion(this.Qw[i]).add(this.Pw[i]); }
    // ---------- résolution d'une pose ----------
    // P = { pel: {p, up, fwd}, chest: {up, fwd}, head: {up, fwd}, arms: {L: {w, pole, palm, dir?, grip}}, legs: {L: {a, pole, up, fwd, toe}} }
    solve(P) {
      const ix = this.ix;
      const qp = bodyQuat(P.pel.up, P.pel.fwd), qc = bodyQuat(P.chest.up, P.chest.fwd);
      const ip = ix.pelvis;
      this.Qw[ip].copy(qp);
      this.Pw[ip].copy(P.pel.p);
      ["spine05", "spine04", "spine03", "spine02", "spine01"].forEach((n, k) => this._set(n, qp.clone().slerp(qc, (k + 1) / 5)));
      const qh = P.head ? bodyQuat(P.head.up, P.head.fwd) : qc.clone();
      ["neck01", "neck02", "neck03", "head"].forEach((n, k) => this._set(n, qc.clone().slerp(qh, (k + 1) / 4)));
      for (const S of ["L", "R"]) this._arm(S, P.arms[S], qc);
      for (const S of ["L", "R"]) this._leg(S, P.legs[S], qp);
      this._apply();
      this.root.updateMatrixWorld(true);
    }
    // ceinture scapulaire : clavicule élevée de e et avancée de pr, omoplate (os « shoulder ») élevée en plus de es ;
    // renvoie la position de la tête de l'humérus
    _girdle(S, qc, e, es, pr) {
      const R0 = this.arm[S], iu = this.ix["upperarm." + S];
      const dq = new T.Quaternion().setFromAxisAngle(Z0, e * R * R0.side).multiply(new T.Quaternion().setFromAxisAngle(Y0, -pr * R * R0.side));
      const qcl = qc.clone().multiply(dq);
      this._set("clavicle." + S, qcl);
      const qsh = qcl.clone().multiply(new T.Quaternion().setFromAxisAngle(Z0, es * R * R0.side));
      this._set("shoulder." + S, qsh);
      this.Qw[iu].copy(qsh); this._place(iu);
      return this.Pw[iu].clone();
    }
    // coude d'un bras à deux segments (épaule Sw, poignet visé Wt, côté vers lequel pointe le coude : pole)
    _ik2(R0, Sw, Wt, pole0) {
      const tw = Wt.clone().sub(Sw);
      const d = clamp(tw.length(), Math.abs(R0.a - R0.b) + 1e-3, R0.a + R0.b - 1e-4), u = tw.normalize();
      const x = (R0.a * R0.a - R0.b * R0.b + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, R0.a * R0.a - x * x));
      const pole = pole0.clone().sub(u.clone().multiplyScalar(pole0.dot(u)));
      if (pole.lengthSq() < 1e-8) pole.copy(Y0).negate();
      pole.normalize();
      return { E: Sw.clone().add(u.clone().multiplyScalar(x)).add(pole.clone().multiplyScalar(hh)), W: Sw.clone().add(u.clone().multiplyScalar(d)), pole, u };
    }
    _arm(S, A, qc) {
      const ix = this.ix, R0 = this.arm[S], qci = qc.clone().invert();
      // avancée de l'épaule selon la position de la main ; élévation selon celle de l'humérus (rythme scapulo-huméral :
      // la clavicule et l'omoplate montent avec le bras, d'environ un tiers de son élévation au-delà de 25°)
      const sh0 = this.h0[ix["upperarm." + S]].clone().sub(this.h0[ix["spine01"]]).applyQuaternion(qc).add(this.Pw[ix.spine01]);
      const rel = A.w.clone().sub(sh0).applyQuaternion(qci);
      const len = rel.length() || 1;
      const pr = clamp(rel.z / len * 14, -12, 14) * (A.prot ?? 1);
      const S0 = this._girdle(S, qc, 0, 0, pr);
      const hu = this._ik2(R0, S0, A.w, A.pole).E.sub(S0).applyQuaternion(qci).normalize();
      const elevH = Math.acos(clamp(-hu.y, -1, 1)) / R;
      const tot = clamp((elevH - 25) * 0.42, -3, 32) * (A.shrug ?? 1) + (A.lift || 0); // lift : haussement d'épaules voulu
      const Sw = this._girdle(S, qc, tot * 0.4, tot * 0.6, pr);
      // IK à deux segments
      const { E, W, pole, u } = this._ik2(R0, Sw, A.w, A.pole);
      let n = E.clone().sub(Sw).cross(W.clone().sub(E));
      if (n.lengthSq() < 1e-6) n = pole.clone().cross(u);
      n.normalize();
      const qu = frameQuat(R0.ud, R0.n0, E.clone().sub(Sw), n);
      this._set("upperarm." + S, qu);
      const fdir = W.clone().sub(E).normalize();
      const qf = frameQuat(R0.fd, R0.n0, fdir, n);
      this._set("forearm." + S, qf);
      // main : direction (poignet neutre par défaut) et paume
      const hdir = (A.dir ? A.dir.clone() : fdir.clone()).normalize();
      // paume : direction donnée, ou tournée vers le pli du coude (« sup », supination), à l'opposé (« pro »), ou neutre
      let inner = Sw.clone().sub(E); inner.sub(fdir.clone().multiplyScalar(inner.dot(fdir)));
      if (inner.lengthSq() < 1e-8) inner = pole.clone().negate().sub(fdir.clone().multiplyScalar(-pole.dot(fdir)));
      const palm = A.palmMode === "sup" && inner.lengthSq() > 1e-6 ? inner.normalize() : A.palmMode === "pro" && inner.lengthSq() > 1e-6 ? inner.normalize().negate() : (A.palm || n.clone()).clone();
      const qhd = frameQuat(R0.hd, R0.palm, hdir, palm);
      // torsion de l'avant-bras : la moitié de la rotation de la main autour de l'axe de l'avant-bras
      const qrel = qf.clone().invert().multiply(qhd);
      const ax = R0.fd.clone();
      const tw2 = twistAbout(qrel, ax);
      const q2 = qf.clone().multiply(new T.Quaternion().identity().slerp(tw2, 0.5));
      this._set("forearm2." + S, q2);
      this._set("hand." + S, qhd);
      this._fingers(S, qhd, A.grip || "relax");
    }
    _fingers(S, qh, grip) {
      const R0 = this.arm[S];
      const G = GRIPS[grip] || GRIPS.relax;
      const curlAx = R0.hd.clone().cross(R0.palm).normalize();
      for (let f = 1; f <= 5; f++) {
        let acc = 0;
        for (let p = 1; p <= 3; p++) {
          const n = `finger${f}-${p}.${S}`, i = this.ix[n];
          const ang = (f === 1 ? G.t : G.f)[p - 1] * (f === 1 ? 1 : 1 + (f - 3) * 0.04);
          acc += ang;
          let ax = curlAx;
          if (f === 1) { // le pouce s'enroule autour d'un axe propre
            const d = this.t0[i].clone().sub(this.h0[i]).normalize();
            const long = R0.hd.clone().multiplyScalar(R0.side); // symétrique d'une main à l'autre
            ax = d.clone().cross(R0.palm).normalize().lerp(long, 0.35).normalize();
          }
          const q = qh.clone().multiply(new T.Quaternion().setFromAxisAngle(ax, acc * R));
          this._set(n, q);
        }
      }
    }
    _leg(S, Lg, qp) {
      const ix = this.ix, R0 = this.leg[S];
      const it = ix["thigh." + S];
      this.Qw[it].copy(qp); this._place(it);
      const H = this.Pw[it].clone();
      const qft = bodyQuat(Lg.up || Y0, Lg.fwd || Z0);
      // cheville : point d'appui + décalage tourné avec le pied
      const A = Lg.a.clone();
      const tw = A.clone().sub(H);
      const d = clamp(tw.length(), Math.abs(R0.a - R0.b) + 1e-3, R0.a + R0.b - 1e-4), u = tw.normalize();
      const x = (R0.a * R0.a - R0.b * R0.b + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, R0.a * R0.a - x * x));
      const pole = Lg.pole.clone().sub(u.clone().multiplyScalar(Lg.pole.dot(u)));
      if (pole.lengthSq() < 1e-8) pole.copy(Z0);
      pole.normalize();
      const K = H.clone().add(u.clone().multiplyScalar(x)).add(pole.clone().multiplyScalar(hh));
      const Af = H.clone().add(u.clone().multiplyScalar(d));
      let n = K.clone().sub(H).cross(Af.clone().sub(K));
      if (n.lengthSq() < 1e-6) n = pole.clone().cross(u);
      n.normalize();
      this._set("thigh." + S, frameQuat(R0.td, R0.n0, K.clone().sub(H), n));
      this._set("shin." + S, frameQuat(R0.sd, R0.n0, Af.clone().sub(K), n));
      this._set("foot." + S, qft);
      const toe = new T.Quaternion().setFromAxisAngle(X0, -(Lg.toe || 0) * R);
      this._set("toes." + S, qft.clone().multiply(toe));
    }
    // position de la cheville pour un pied posé (point sous la cheville, orientation du pied)
    ankleFor(S, ground, up, fwd) {
      const q = bodyQuat(up || Y0, fwd || Z0);
      const a0 = this.leg[S].ankle;
      return v3(0, a0.y, 0).applyQuaternion(q).add(ground);
    }
    // muscles ciblés (rouge) et secondaires (rose), par nom de zone (body.json : zones)
    highlight(target, second) {
      const Z = this.B.J.zones, zt = this.zu.zoneT.value, zs = this.zu.zoneS.value;
      zt.fill(0); zs.fill(0);
      for (const n of second || []) { const i = Z.indexOf(n) + 1; if (i > 0) zs[i] = 1; }
      for (const n of target || []) { const i = Z.indexOf(n) + 1; if (i > 0) { zt[i] = 1; zs[i] = 0; } }
    }
    zoneDebug(on) { this.zu.zoneDbg.value = on ? 1 : 0; }
  }

  // part de rotation autour d'un axe (décomposition torsion / balancement)
  function twistAbout(q, axis) {
    const r = v3(q.x, q.y, q.z), p = axis.clone().multiplyScalar(r.dot(axis));
    const t = new T.Quaternion(p.x, p.y, p.z, q.w);
    if (t.lengthSq() < 1e-12) return new T.Quaternion();
    return t.normalize();
  }

  // angles de flexion des doigts (degrés) : f = doigts, t = pouce
  const GRIPS = {
    relax: { f: [12, 16, 10], t: [4, 8, 6] },
    open: { f: [0, 2, 2], t: [0, 0, 0] },
    bar: { f: [62, 82, 52], t: [26, 34, 30] },
    handle: { f: [58, 80, 50], t: [24, 32, 28] },
    fist: { f: [82, 96, 66], t: [30, 40, 32] },
    flat: { f: [-4, 0, 0], t: [-6, 0, 0] }
  };

  window.Body3D = { loadBody, Figure, frameQuat, bodyQuat, twistAbout, GRIPS, v3 };
})();
