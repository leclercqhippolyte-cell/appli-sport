// Personnage « Athlète » : même squelette et mêmes poses que le corps d'anim3d.js, mais corps, peau, tenue et muscles
// refaits (tools/body/athlete), peau corrigée dans chaque pose et muscles qui gonflent à l'effort.
// À charger en dernier (après machines3d.js) : toutes les scènes utilisent alors ce personnage. Sans ce fichier, l'ancien revient.
(function () {
  "use strict";
  const T = window.THREE, BD = window.Body3D, A3 = window.Anim3D;
  if (!T || !BD || !A3) return;
  const v3 = BD.v3, Ancien = BD.Figure;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  // ---------- chargement ----------
  let lu = null;
  function load(base) {
    if (lu) return lu;
    const img = (f, srgb) => new Promise((ok, ko) => new T.TextureLoader().load(base + f, t => {
      t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 4; ok(t);
    }, undefined, ko));
    const lit = f => fetch(base + f).then(r => { if (!r.ok) throw new Error(f + " : " + r.status); return r; });
    lu = Promise.all([lit("athlete.json").then(r => r.json()), lit("athlete.bin").then(r => r.arrayBuffer()),
      img("peau.webp", 1), img("peau-n.webp"), img("muscles.webp", 1), img("muscles-n.webp"), img("zones.png"),
      img("yeux.webp", 1), img("sourcils.webp", 1), img("cils.webp", 1), img("chaussures.webp", 1)
    ]).then(([J, buf, peau, peauN, musc, muscN, zones, yeux, sourcils, cils, chaussures]) => {
      zones.generateMipmaps = false; zones.minFilter = zones.magFilter = T.NearestFilter;
      const G = {};
      for (const [nom, p] of Object.entries(J.parts)) {
        const L = p.layout, n = p.n, [lo, hi] = p.bbox, g = G[nom] = new T.BufferGeometry();
        const q = new Uint16Array(buf, L.pos[0], n * 3), pos = new Float32Array(n * 3);
        for (let i = 0; i < n * 3; i++) pos[i] = lo[i % 3] + (hi[i % 3] - lo[i % 3]) * q[i] / 65535;
        const f8 = (k, m) => Float32Array.from(new Int8Array(buf, L[k][0], n * m), x => x / 127);
        g.setAttribute("position", new T.BufferAttribute(pos, 3));
        g.setAttribute("normal", new T.BufferAttribute(f8("nor", 3), 3));
        g.setAttribute("tangent", new T.BufferAttribute(f8("tan", 4), 4));
        g.setAttribute("uv", new T.BufferAttribute(new Float32Array(buf, L.uv[0], n * 2), 2));
        g.setAttribute("skinIndex", new T.BufferAttribute(new Uint8Array(buf, L.ji[0], n * 4), 4));
        g.setAttribute("skinWeight", new T.BufferAttribute(new Uint8Array(buf, L.jw[0], n * 4), 4, true));
        g.setIndex(new T.BufferAttribute(new Uint16Array(buf, L.index[0], L.index[1]), 1));
        g.computeBoundingSphere();
      }
      const t = { peau, peauN, musc, muscN, zones, yeux, sourcils, cils, chaussures };
      return { J, G, t, g: G.skin, tex: peau, hair: cils, zmap: zones, nmap: peauN, zoneDe: zoneDeSommet(G.skin, zones) };
    });
    return lu;
  }
  function zoneDeSommet(g, tex) { // numéro de zone musculaire de chaque sommet
    const im = tex.image, c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
    const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data, uv = g.attributes.uv, r = new Uint8Array(uv.count);
    for (let i = 0; i < uv.count; i++) {
      const u = clamp(Math.floor(uv.getX(i) * c.width), 0, c.width - 1), v = clamp(Math.floor((1 - uv.getY(i)) * c.height), 0, c.height - 1);
      r[i] = Math.round(d[(v * c.width + u) * 4] / 10);
    }
    return r;
  }

  // ---------- peau et muscles ----------
  const GLSL = `
uniform sampler2D zoneMap, muscMap, muscNor; uniform float zoneT[32]; uniform float zoneS[32]; uniform float ecorche, effort;
vec2 gRev; float gNu;
vec2 zoneAt(ivec2 p) { int id = clamp(int(texelFetch(zoneMap, clamp(p, ivec2(0), textureSize(zoneMap, 0) - 1), 0).r * 25.5 + 0.5), 0, 31); return vec2(zoneT[id], zoneS[id]); }
vec2 zoneBil(vec2 t) { vec2 f = fract(t); ivec2 i = ivec2(floor(t));
  return mix(mix(zoneAt(i), zoneAt(i + ivec2(1, 0)), f.x), mix(zoneAt(i + ivec2(0, 1)), zoneAt(i + ivec2(1, 1)), f.x), f.y); }
`;
  const CARTE = `
{
  vec2 tz = vMapUv * vec2(textureSize(zoneMap, 0)) - 0.5; vec2 z = vec2(0.0);
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) z += zoneBil(tz + 1.6 * vec2(float(a), float(b)));
  z = smoothstep(0.25, 0.75, z / 9.0); gRev = z;
  vec3 peau = texture2D(map, vMapUv).rgb, mu = texture2D(muscMap, vMapUv).rgb;
  float l = dot(mu, vec3(0.35, 0.45, 0.2));
  vec3 vif = mu * mix(vec3(1.05, 0.72, 0.66), vec3(1.75, 0.62, 0.5), effort);        // muscle ciblé : rouge vif, plus intense à l'effort
  vec3 doux = mix(vec3(l), mu, 0.62) * vec3(1.55, 1.22, 1.12);                        // muscle secondaire : rosé
  vec3 repos = mix(vec3(l), mu, 0.16) * vec3(1.75, 1.68, 1.62) + 0.02;                // autres muscles, vue « muscles » : gris rosé
  float tete = texture2D(zoneMap, vMapUv).g;
  vec3 fond = mix(peau, mix(repos, peau * 0.95, tete), ecorche);
  gNu = max(max(z.x, z.y * mix(0.62, 1.0, ecorche)), ecorche * (1.0 - tete));
  vec3 c = mix(fond, mix(peau, doux, mix(0.62, 1.0, ecorche)), z.y); c = mix(c, vif, z.x);
  diffuseColor.rgb = c;
}`;
  // lumière diffusée sous la peau : le rouge déborde dans l'ombre (éclairage « enveloppant » par couleur)
  const PHYS = T.ShaderChunk.lights_physical_pars_fragment.replace(
    /float dotNL = saturate\( dot\( geometryNormal, directLight\.direction \) \);\s*vec3 irradiance = dotNL \* directLight\.color;/,
    `float brutNL = dot( geometryNormal, directLight.direction ); float dotNL = saturate( brutNL );
	vec3 enrobe = vec3( 0.30, 0.12, 0.07 ); vec3 diffuNL = saturate( ( brutNL + enrobe ) / ( 1.0 + enrobe ) );
	vec3 irradiance = mix( vec3( dotNL ), diffuNL, 0.85 ) * directLight.color;`);
  function matPeau(B, env) {
    const m = new T.MeshStandardMaterial({ map: B.t.peau, normalMap: B.t.peauN, roughness: 0.52, envMap: env, envMapIntensity: 0.38 });
    const zu = { zoneMap: { value: B.t.zones }, muscMap: { value: B.t.musc }, muscNor: { value: B.t.muscN }, zoneT: { value: new Float32Array(32) }, zoneS: { value: new Float32Array(32) },
      zoneDbg: { value: 0 }, ecorche: { value: 0 }, effort: { value: 0.5 } };
    m.userData.zu = zu;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, zu);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + GLSL).replace("#include <map_fragment>", CARTE)
        .replace("#include <normal_fragment_maps>", `vec3 mapN = mix(texture2D(normalMap, vNormalMapUv).xyz, texture2D(muscNor, vNormalMapUv).xyz, gNu) * 2.0 - 1.0;
	mapN.xy *= normalScale; normal = normalize(tbn * mapN);
	{ vec3 V = normalize(vViewPosition); float nv = dot(normal, V); if (nv < 0.12) normal = normalize(normal + V * (0.12 - nv)); }`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness, 0.40, gNu);")
        .replace("#include <lights_physical_pars_fragment>", PHYS);
    };
    return m;
  }
  function matShort(env) { // tissu : fine trame et plis
    const m = new T.MeshStandardMaterial({ color: 0x23262d, roughness: 0.86, side: T.DoubleSide, envMap: env, envMapIntensity: 0.3 });
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 vise; varying vec2 vVise; varying vec3 vRep;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRep = position; vVise = vise;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vVise; varying vec3 vRep;")
        .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>
	{ float a = atan(vRep.x - sign(vRep.x) * 0.11, vRep.z) ; float b = vRep.y;
	  float pli = sin(a * 7.0 + b * 26.0 + 2.0 * sin(b * 19.0)) * 0.13 + sin(a * 15.0 - b * 40.0) * 0.06;
	  normal = normalize(normal + pli * normalize(cross(normal, vec3(0.12, 1.0, 0.05)))); }`)
        .replace("#include <map_fragment>", `diffuseColor.rgb *= 0.92 + 0.08 * sin(vRep.y * 2600.0) * sin((vRep.x + vRep.z) * 2600.0);
  // muscles travaillés sous le tissu : teinte rouge ou rosée
  { vec2 z = smoothstep(0.3, 0.7, vVise); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.11, 0.11), z.y * 0.6); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.44, 0.015, 0.02), z.x * 0.82); }`);
    };
    return m;
  }

  function matCheveux(zones, env) { // cheveux ras : chaque coque garde les brins qui montent jusqu'à elle
    const m = new T.MeshStandardMaterial({ color: 0x2a1e16, roughness: 0.75, envMap: env, envMapIntensity: 0.25 });
    m.onBeforeCompile = s => {
      s.uniforms.crane = { value: zones };
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vCr;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvCr = uv;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec2 vCr; uniform sampler2D crane;
float brin(vec2 p) { vec2 i = floor(p), f = fract(p) - 0.5; vec3 h = fract(sin(vec3(dot(i, vec2(127.1, 311.7)), dot(i, vec2(269.5, 183.3)), dot(i, vec2(419.2, 371.9)))) * 43758.5453); return (0.35 + 0.65 * h.z) * (1.0 - smoothstep(0.1, 0.62, length(f + (h.xy - 0.5) * 0.5))); }`)
        .replace("#include <map_fragment>", `float q = floor(vCr.x); vec2 u = vec2(vCr.x - q, vCr.y); float k = texture2D(crane, u).b;
  float d = max(brin(u * 620.0), brin(u * 620.0 + 0.37)); if (d * k < 0.10 + q * 0.13) discard;
  diffuseColor.rgb *= 0.65 + 0.28 * q;`);
    };
    return m;
  }

  // ---------- peau corrigée ----------
  // Le squelette seul pince et aplatit la peau aux articulations. Pour quelques poses du mouvement, la peau est lissée
  // puis son relief d'origine lui est rendu (« delta mush ») ; l'écart, ramené au repos, est ajouté avant le squelette.
  const NK = 6, LISSE = 14;
  class Peau {
    constructor(g, base) {
      if (base) { Object.assign(this, base); this.g = g; this.pos = []; this.nor = []; return; } // mêmes sommets, déjà étudiés
      const P = g.attributes.position, n = P.count, map = new Map(), w = this.w = new Uint32Array(n);
      this.g = g; this.n = n; this.p0 = P.array.slice(); this.n0 = g.attributes.normal.array.slice();
      let m = 0;
      for (let i = 0; i < n; i++) { // sommets confondus (coutures de texture)
        const k = [0, 1, 2].map(j => Math.round(P.array[i * 3 + j] * 2e4)).join();
        if (!map.has(k)) map.set(k, m++);
        w[i] = map.get(k);
      }
      this.m = m;
      const vo = Array.from({ length: m }, () => new Set()), I = g.index.array; this.F = new Uint32Array(I.length);
      for (let i = 0; i < I.length; i++) this.F[i] = w[I[i]];
      for (let i = 0; i < I.length; i += 3) for (let a = 0; a < 3; a++) { vo[this.F[i + a]].add(this.F[i + (a + 1) % 3]); vo[this.F[i + (a + 1) % 3]].add(this.F[i + a]); }
      this.dep = new Uint32Array(m + 1); vo.forEach((s, i) => { this.dep[i + 1] = this.dep[i] + s.size; });
      this.vois = new Uint32Array(this.dep[m]); vo.forEach((s, i) => { let a = this.dep[i]; for (const x of s) this.vois[a++] = x; });
      const R = this.R = new Float32Array(m * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) R[w[i] * 3 + k] = this.p0[i * 3 + k];
      const S = this.lisse(R); this.choisit(S); const Q = this.reperes(S), D = this.D = new Float32Array(m * 3);
      for (let i = 0; i < m; i++) for (let k = 0; k < 3; k++) { let s = 0; for (let j = 0; j < 3; j++) s += (R[i * 3 + j] - S[i * 3 + j]) * Q[i * 9 + k * 3 + j]; D[i * 3 + k] = s; }
      this.pos = []; this.nor = [];
    }
    lisse(X, nb = LISSE, c = 1) {
      let A = Float32Array.from(X), B = new Float32Array(A.length); const s = c === 1 ? 3 : 1;
      for (let t = 0; t < nb; t++) {
        for (let i = 0; i < this.m; i++) {
          const a = this.dep[i], b = this.dep[i + 1], q = 1 / (b - a || 1);
          for (let k = 0; k < s; k++) { let x = 0; for (let j = a; j < b; j++) x += A[this.vois[j] * s + k]; B[i * s + k] = 0.4 * A[i * s + k] + 0.6 * x * q; }
        }
        [A, B] = [B, A];
      }
      return A;
    }
    normales(X) {
      const N = new Float32Array(this.m * 3), F = this.F;
      for (let i = 0; i < F.length; i += 3) {
        const a = F[i] * 3, b = F[i + 1] * 3, c = F[i + 2] * 3;
        const ux = X[b] - X[a], uy = X[b + 1] - X[a + 1], uz = X[b + 2] - X[a + 2], vx = X[c] - X[a], vy = X[c + 1] - X[a + 1], vz = X[c + 2] - X[a + 2];
        const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
        for (const j of [a, b, c]) { N[j] += x; N[j + 1] += y; N[j + 2] += z; }
      }
      for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
      return N;
    }
    choisit(X) { // le voisin le plus écarté dans le plan de la peau orientera le repère local ; une arête presque parallèle à la normale le ferait tourner au hasard
      const N = this.normales(X); this.ar = new Uint32Array(this.m);
      for (let i = 0; i < this.m; i++) {
        let mieux = 0; this.ar[i] = i;
        for (let v = this.dep[i]; v < this.dep[i + 1]; v++) {
          const j = this.vois[v], d = [0, 1, 2].map(k => X[j * 3 + k] - X[i * 3 + k]), h = d[0] * N[i * 3] + d[1] * N[i * 3 + 1] + d[2] * N[i * 3 + 2], l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 - h * h;
          if (l > mieux) { mieux = l; this.ar[i] = j; }
        }
      }
    }
    reperes(X) { // repère local de chaque sommet : normale et arête choisie au repos
      const N = this.normales(X), Q = new Float32Array(this.m * 9);
      for (let i = 0; i < this.m; i++) {
        const j = this.ar[i] * 3, a = i * 3, n = [N[a], N[a + 1], N[a + 2]];
        let t = [X[j] - X[a], X[j + 1] - X[a + 1], X[j + 2] - X[a + 2]]; const d = t[0] * n[0] + t[1] * n[1] + t[2] * n[2];
        t = t.map((x, k) => x - d * n[k]); const l = Math.hypot(...t) || 1; t = t.map(x => x / l);
        Q.set([...n, ...t, n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]], i * 9);
      }
      return Q;
    }
    pose(F, garde) { // une pose clé : position et normale corrigées, dans la pose de repos
      const { n, w, m } = this, sk = this.g.attributes.skinIndex.array, sw = this.g.attributes.skinWeight.array;
      const M = F.bones.map((b, i) => new T.Matrix4().multiplyMatrices(b.matrixWorld, F.inv[i]).elements);
      const A = new Float32Array(m * 12), X = new Float32Array(m * 3), vu = new Uint8Array(m);
      for (let i = 0; i < n; i++) {
        const j = w[i]; if (vu[j]) continue; vu[j] = 1;
        for (let q = 0; q < 4; q++) { const p = sw[i * 4 + q] / 255; if (!p) continue; const e = M[sk[i * 4 + q]]; for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) A[j * 12 + c * 3 + r] += p * e[c * 4 + r]; }
        for (let r = 0; r < 3; r++) X[j * 3 + r] = A[j * 12 + r] * this.R[j * 3] + A[j * 12 + 3 + r] * this.R[j * 3 + 1] + A[j * 12 + 6 + r] * this.R[j * 3 + 2] + A[j * 12 + 9 + r];
      }
      const S = this.lisse(X), Q = this.reperes(S), D = this.D, Y = new Float32Array(m * 3);
      for (let i = 0; i < m; i++) for (let k = 0; k < 3; k++) { const v = S[i * 3 + k] + D[i * 3] * Q[i * 9 + k] + D[i * 3 + 1] * Q[i * 9 + 3 + k] + D[i * 3 + 2] * Q[i * 9 + 6 + k]; Y[i * 3 + k] = X[i * 3 + k] + (v - X[i * 3 + k]) * (garde ? garde[i] : 1); }
      if (this.corps) this.ecarte(Y);
      const N = this.normales(Y), Rp = new Float32Array(m * 3), Rn = new Float32Array(m * 3), M3 = new T.Matrix3(), v = v3();
      for (let i = 0; i < m; i++) {
        const a = A.subarray(i * 12, i * 12 + 12); M3.set(a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]);
        const inv = M3.clone().invert(); v.set(Y[i * 3] - a[9], Y[i * 3 + 1] - a[10], Y[i * 3 + 2] - a[11]).applyMatrix3(inv); Rp.set([v.x, v.y, v.z], i * 3);
        v.set(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]).applyMatrix3(inv).normalize(); Rn.set([v.x, v.y, v.z], i * 3);
      }
      this.pos.push(Rp); this.nor.push(Rn); this.monde = Y; this.mondeN = N;
    }
    suit(corps, nb = 8) { // tissu posé sur la peau : sommets de peau les plus proches au repos
      this.corps = corps; this.nb = nb; const R = this.R, C = corps.R, v = this.proches = new Uint32Array(this.m * nb);
      for (let i = 0; i < this.m; i++) {
        const L = [];
        for (let j = 0; j < corps.m; j++) { const d = (C[j * 3] - R[i * 3]) ** 2 + (C[j * 3 + 1] - R[i * 3 + 1]) ** 2 + (C[j * 3 + 2] - R[i * 3 + 2]) ** 2; if (d < 0.01 && (L.length < nb || d < L[L.length - 1][0])) { L.push([d, j]); L.sort((a, b) => a[0] - b[0]); if (L.length > nb) L.pop(); } }
        for (let q = 0; q < nb; q++) v[i * nb + q] = (L[q] || L[0])[1];
      }
    }
    ecarte(Y, jeu = 0.006) { // rien de la peau ne dépasse du tissu
      const S = this.corps.monde, N = this.corps.mondeN, nb = this.nb;
      for (let t = 0; t < 3; t++) { // l'écart à rattraper est lissé avant d'être appliqué : le tissu glisse sans se froisser
        let D = new Float32Array(this.m * 3);
        for (let i = 0; i < this.m; i++) {
          let f = 0, g = 0;
          for (let q = 0; q < nb; q++) {
            const j = this.proches[i * nb + q] * 3, e = jeu - ((Y[i * 3] - S[j]) * N[j] + (Y[i * 3 + 1] - S[j + 1]) * N[j + 1] + (Y[i * 3 + 2] - S[j + 2]) * N[j + 2]);
            if (e > f && e < 0.05) { f = e; g = j; }
          }
          for (let k = 0; k < 3; k++) D[i * 3 + k] = N[g + k] * f;
        }
        D = this.lisse(D, 5);
        for (let i = 0; i < Y.length; i++) Y[i] += D[i] * 1.25;
      }
    }
    applique(k, bosse) { // interpole entre les poses clés ; bosse : gonflement par sommet (m)
      const d = k >= 2 && this.pos.length > NK ? NK : 0; // bras alternés : 2 à 3 pour le bras droit
      const x = clamp(d ? k - 2 : k, 0, 1) * (NK - 1), u = Math.min(NK - 2, Math.floor(x)), f = x - u, a = u + d, P0 = this.pos[a], P1 = this.pos[a + 1], N0 = this.nor[a], N1 = this.nor[a + 1];
      const p = this.g.attributes.position, q = this.g.attributes.normal, P = p.array, N = q.array, w = this.w;
      for (let i = 0; i < this.n; i++) {
        const j = w[i] * 3, b = bosse ? bosse[w[i]] : 0, o = i * 3;
        for (let c = 0; c < 3; c++) { const nn = N0[j + c] + (N1[j + c] - N0[j + c]) * f; N[o + c] = nn; P[o + c] = P0[j + c] + (P1[j + c] - P0[j + c]) * f + nn * b; }
      }
      p.needsUpdate = q.needsUpdate = true;
    }
  }

  // ---------- personnage ----------
  const PINCE = [[0.5, 0.7, 0.35], [0.55, 0.75, -0.25], [0.75, 0.05, -0.65]];
  const SERRE = { bar: PINCE, handle: PINCE, machine: PINCE, barre: PINCE, fist: PINCE, poteau: [[0.5, 0.7, 0.5], [0.7, 0.7, -0.05], [0.95, 0.3, -0.1]] };
  class Figure extends Ancien {
    constructor(B) {
      super(B);
      // la peau et le short changent à chaque image : positions et normales propres à cette scène
      const libre = g => { const c = new T.BufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) c.setAttribute(n, n === "position" || n === "normal" ? a.clone() : a); c.setIndex(g.index); c.boundingSphere = g.boundingSphere; return c; };
      this.g = { skin: libre(B.G.skin), shorts: libre(B.G.shorts) };
      this.mesh.geometry = this.g.skin;
      this.inv = this.h0.map(h => new T.Matrix4().makeTranslation(-h.x, -h.y, -h.z));
      for (const S of ["L", "R"]) this.leg[S].ankle.y += B.J.sole; // épaisseur de la semelle
      const env = window.Machines3D ? window.Machines3D.studio() : null, t = B.t;
      const cut = (map, o) => new T.MeshStandardMaterial({ map, alphaTest: 0.35, side: T.DoubleSide, roughness: 0.7, envMap: env, envMapIntensity: 0.25, ...o });
      const M = { skin: matPeau(B, env), eyes: new T.MeshStandardMaterial({ map: t.yeux, roughness: 0.12, envMap: env, envMapIntensity: 0.7 }), brows: cut(t.sourcils, { transparent: true, alphaTest: 0.05, depthWrite: false }),
        lashes: cut(t.cils, { transparent: true, alphaTest: 0.05, depthWrite: false }), hair: matCheveux(t.zones, env), shorts: matShort(env), shoes: new T.MeshStandardMaterial({ map: t.chaussures, roughness: 0.7, envMap: env, envMapIntensity: 0.4 }) };
      this.mesh.material = [M.skin]; this.mesh.geometry.addGroup(0, B.J.vus, 0);
      this.mesh.receiveShadow = true;
      this.zu = M.skin.userData.zu; this.pieces = {};
      for (const nom of ["eyes", "brows", "lashes", "hair", "shorts", "shoes"]) {
        const q = this.pieces[nom] = new T.SkinnedMesh(this.g[nom] || B.G[nom], M[nom]);
        q.bind(this.mesh.skeleton, this.mesh.bindMatrix); q.frustumCulled = false; q.castShadow = !/brows|lashes|eyes/.test(nom); q.receiveShadow = true;
        this.root.add(q);
      }
      this.B2 = B;
    }
    // pouce : autour d'une poignée, il passe sous la prise et se referme sur l'index ; sinon, mêmes angles que dans anim3d.js,
    // mais symétriques (l'axe d'origine n'est juste qu'à gauche)
    _fingers(S, qh, grip) {
      super._fingers(S, qh, grip);
      const G = BD.GRIPS[grip] || BD.GRIPS.relax, R0 = this.arm[S], long = R0.hd.clone().multiplyScalar(R0.side), serre = SERRE[grip];
      const cote = this.h0[this.ix["finger2-1." + S]].clone().sub(this.h0[this.ix["finger5-1." + S]]); // vers le pouce
      cote.addScaledVector(R0.hd, -cote.dot(R0.hd)).addScaledVector(R0.palm, -cote.dot(R0.palm)).normalize();
      let a = 0;
      for (let p = 1; p <= 3; p++) {
        const n = `finger1-${p}.${S}`, i = this.ix[n], os = this.t0[i].clone().sub(this.h0[i]).normalize(), q = new T.Quaternion();
        if (serre) { // direction de chaque phalange : [vers les doigts, côté paume, côté pouce]
          const [x, y, z] = serre[p - 1];
          q.setFromUnitVectors(os, R0.hd.clone().multiplyScalar(x).addScaledVector(R0.palm, y).addScaledVector(cote, z).normalize());
        } else {
          a += G.t[p - 1] * Math.PI / 180;
          q.setFromAxisAngle(os.cross(R0.palm).normalize().lerp(long, 0.35).normalize(), a);
        }
        this._set(n, qh.clone().multiply(q));
      }
    }
    // prépare la peau pour le mouvement de la scène st (poses clés de k = 0 à 1)
    prepare(st) {
      if (BD.sansCorrection) return; // relevé des poses pour Android
      const g = this.g, zone = this.B2.zoneDe, zt = this.zu.zoneT.value, zs = this.zu.zoneS.value;
      const E = this.B2.etude ||= (() => { const p = new Peau(this.B2.G.skin), t = new Peau(this.B2.G.shorts); t.suit(p); return { p, t }; })();
      this.peau = new Peau(g.skin, E.p); this.tissu = new Peau(g.shorts, E.t); this.tissu.corps = this.peau;
      const p = this.peau, sk = g.skin.attributes, os = this.names, fixe = i => /^(hand|finger|head|neck0[23]|toes)/.test(os[i]);
      const garde = new Float32Array(p.m), gonfle = new Float32Array(p.m), souffle = new Float32Array(p.m);
      const FORT = { "pec-mil": 7, "pec-bas": 7, "pec-haut": 5, biceps: 9, "tri-lat": 6, "tri-long": 6, "dos-larg": 6, "delt-ant": 4, "delt-lat": 4, "delt-post": 4, "dos-ep": 4, quads: 6, ischios: 5, mollets: 5, fess: 5 };
      const noms = this.B.J.zones;
      for (let i = 0; i < p.n; i++) {
        let f = 0, th = 0; for (let q = 0; q < 4; q++) { const j = sk.skinIndex.array[i * 4 + q], w = sk.skinWeight.array[i * 4 + q] / 255; if (fixe(j)) f += w; if (/^spine0[12]$/.test(os[j])) th += w; }
        const j = p.w[i], z = zone[i]; garde[j] = 1 - clamp(f * 1.6, 0, 1); gonfle[j] = (zt[z] ? 1 : zs[z] ? 0.6 : 0) * (FORT[noms[z - 1]] || 0) / 1000;
        souffle[j] = th * (p.p0[i * 3 + 2] > 0 ? 1 : 0.2) * clamp((1.42 - p.p0[i * 3 + 1]) / 0.1, 0, 1);
      }
      this.garde = p.lisse(garde, 4, 0); this.gonfle = p.lisse(gonfle, 7, 0); this.souffle = p.lisse(souffle, 6, 0); this.bosse = new Float32Array(p.m);
      // le short se teinte au-dessus des muscles travaillés : moyenne des sommets de peau voisins
      const t = this.tissu, zp = new Uint8Array(p.m), vise = new Float32Array(t.n * 2);
      for (let i = 0; i < p.n; i++) if (zone[i]) zp[p.w[i]] = zone[i];
      for (let i = 0; i < t.n; i++) for (let q = 0; q < t.nb; q++) { const z = zp[t.proches[t.w[i] * t.nb + q]]; vise[i * 2] += zt[z] / t.nb; vise[i * 2 + 1] += zs[z] / t.nb; }
      g.shorts.setAttribute("vise", new T.BufferAttribute(vise, 2));
      const k0 = st.k();
      for (let i = 0; i < NK * (st.spec.alt ? 2 : 1); i++) { st.set(i % NK / (NK - 1) + (i < NK ? 0 : 2)); this.root.updateMatrixWorld(true); p.pose(this, this.garde); this.tissu.pose(this); }
      st.set(k0 >= 0 ? k0 : 0);
    }
    // k : position dans le mouvement, effort : 0 à 1, air : -1 (poumons vides) à 1 (pleins)
    anime(k, effort, air) {
      if (!this.peau) return;
      const c = 0.25 + 0.75 * (k >= 2 ? k - 2 : k); // un muscle qui se raccourcit s'épaissit
      for (let i = 0; i < this.bosse.length; i++) this.bosse[i] = this.gonfle[i] * c * (0.55 + 0.45 * effort) + this.souffle[i] * air * 0.0045;
      this.peau.applique(k, this.bosse); this.tissu.applique(k);
      this.zu.effort.value = effort;
    }
    ecorche(x) { this.zu.ecorche.value = x; }
    libere() { for (const q of Object.values(this.pieces)) q.material.dispose(); for (const g of Object.values(this.g)) g.dispose(); }
  }

  // ---------- branchement ----------
  BD.loadBody = base => load(base + "athlete/");
  BD.Figure = Figure;
  const scene0 = A3.stage;
  A3.stage = (B, id) => {
    const st = scene0(B, id), F = st.F, set = st.set, dispose = st.dispose;
    for (const o of st.scene.children) { // lumière plus contrastée : clé chaude, contre-jour froid
      if (o.isHemisphereLight) o.intensity = 0.85;
      else if (o.isDirectionalLight && o.castShadow) { o.intensity = 2.7; o.color.set(0xfff3e6); o.shadow.normalBias = 0.012; o.shadow.intensity = 0.8; }
      else if (o.isDirectionalLight && o.position.z < 0) o.intensity = 2.1;
    }
    F.prepare(st);
    st.set = (k, effort = 0.8, air = 0) => { set(k); F.anime(k, effort, air); };
    st.dispose = () => { dispose(); F.libere(); };
    st.set(0);
    return st;
  };
  window.Athlete = { load, Figure, Peau };
})();
