// Scène 3D de la page de présentation : le personnage et les machines de l'appli, commandés par le défilement.
// Un seul canevas transparent, fixe, posé entre le fond et le texte des chapitres. Chaque prise de vue n'est
// dessinée que dans son rectangle (celui du chapitre visible, ou d'un disque ouvert).
// Dépend des fichiers 3D de l'appli : three-lite, anim3d, anims3d, exos3d, machines3d.
(function () {
  "use strict";
  const T = window.THREE, A3 = window.Anim3D, R = Math.PI / 180, FOV = 26;
  const cadre = document.getElementById("scene");
  let rendu = null, W = 0, H = 0, finesse = 1, base = "../3d/";
  const scenes = new Map(); // nom de la prise -> { etat, st }

  function possible() {
    if (!T || !A3) return false;
    try { return !!document.createElement("canvas").getContext("webgl2"); } catch (e) { return false; }
  }
  function demarre(b) {
    base = b || base;
    rendu = new T.WebGLRenderer({ canvas: cadre, antialias: true, alpha: true, powerPreference: "high-performance" });
    rendu.outputColorSpace = T.SRGBColorSpace;
    rendu.toneMapping = T.NeutralToneMapping;
    rendu.shadowMap.enabled = true;
    rendu.shadowMap.type = T.PCFShadowMap;
    rendu.setClearColor(0x000000, 0);
    rendu.autoClear = false;
    taille();
  }
  function taille() {
    if (!rendu) return;
    W = cadre.clientWidth; H = cadre.clientHeight;
    rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, W < 800 ? 2 : 1.5) * finesse);
    rendu.setSize(W, H, false);
  }

  function allege() { if (finesse < 0.7) return false; finesse *= 0.8; taille(); return true; }

  // Le corps devient une statue de plâtre, et le muscle travaillé prend sa couleur dans l'appli. On part du matériau de
  // l'appli : si son programme change un jour, les remplacements ne s'appliquent plus et la peau d'origine s'affiche.
  function statue(st, teinte) {
    const F = st.F, mats = [].concat(F.mesh.material), peau = mats[0], avant = peau.onBeforeCompile;
    const u = { lpT: { value: new T.Color(teinte) }, lpP: { value: new T.Color(0xf3f1ee) }, lpS: { value: new T.Color(0x11213b) } };
    peau.onBeforeCompile = s => {
      avant.call(peau, s);
      Object.assign(s.uniforms, u);
      s.fragmentShader = s.fragmentShader
        .replace("uniform float zoneDbg;", "uniform float zoneDbg;\nuniform vec3 lpT; uniform vec3 lpP; uniform vec3 lpS;")
        .replace("float k = 1.0 - 0.15 * zw.z;", "float k = 1.0; float lu = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));\n  diffuseColor.rgb = lpP * clamp(0.62 + 0.9 * lu, 0.55, 1.0);\n  diffuseColor.rgb = mix(diffuseColor.rgb, lpS, zw.z);")
        .replace("vec3(0.93, 0.48, 0.48), zw.y * 0.55", "lpT, zw.y * 0.42")
        .replace("vec3(0.86, 0.10, 0.12), zw.x * 0.75", "lpT, zw.x * 0.96");
    };
    peau.customProgramCacheKey = () => "statue";
    peau.roughness = 0.72;
    if (mats[1]) { mats[1].vertexColors = false; mats[1].color.set(0xe9e6e1); }
    if (mats[2]) { mats[2].map = mats[2].map; mats[2].color.set(0x11213b); }
  }
  // disques de la barre aux couleurs des muscles
  function disques(st, couleurs, rayon = 1) {
    const l = [];
    st.scene.traverse(o => { if (o.isMesh && o.userData.plate) l.push(o); });
    const n = l.length / 2;
    l.forEach((o, i) => { o.material = new T.MeshStandardMaterial({ color: couleurs[(i % n) % couleurs.length], roughness: 0.42 }); o.scale.set(rayon, 1, rayon); });
  }

  // prise de vue : { exo, teinte, disques: couleurs, rayon des disques, sansCorps }
  function prepare(nom, p) {
    if (scenes.has(nom)) return scenes.get(nom);
    const s = { etat: "charge", st: null, p };
    scenes.set(nom, s);
    s.pret = A3.load(base, p.exo).then(B => {
      const st = A3.stage(B, p.exo);
      st.camera.fov = FOV;
      if (p.sansCorps) st.F.root.visible = false; else statue(st, p.teinte);
      if (p.disques) disques(st, p.disques, p.rayon);
      s.st = st; s.etat = "pret"; s.frais = true;
      return s;
    }).catch(e => { s.etat = "erreur"; console.error(e); });
    return s;
  }
  // compile les programmes et envoie les textures avant le premier affichage, pour ne pas saccader en défilant
  function chauffe(nom) { const s = scenes.get(nom); if (s && s.st && s.frais) { s.frais = false; s.st.set(0); s.st.view(0, 5, 1); rendu.compile(s.st.scene, s.st.camera); } }

  // les cartes d'ombre des scènes quittées depuis 3 s sont rendues à la carte graphique
  function menage() {
    const t = performance.now();
    for (const s of scenes.values()) if (s.vu && t - s.vu > 3000) { s.vu = 0; s.st.scene.traverse(o => { if (o.isLight && o.shadow && o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; } }); }
  }
  function debut() { menage(); rendu.setScissorTest(false); rendu.clear(); rendu.setScissorTest(true); }
  // c : { az, el, vise: [x, y, z], haut: mètres visibles sur la hauteur du canevas, ax, ay: place du point visé dans le
  // canevas (0 à 1) } ; r : rectangle { x, y, w, h } en pixels de la fenêtre
  function dessine(nom, k, c, r) {
    const s = scenes.get(nom);
    if (!s || !s.st || r.w < 1 || r.h < 1) return null;
    s.vu = performance.now();
    const st = s.st, cam = st.camera;
    st.set(k);
    st.view(c.az, c.el, 1); // pièces estompées selon l'angle ; le cadrage est refait dessous
    const d = c.haut / 2 / Math.tan(FOV / 2 * R), az = c.az * R, el = c.el * R;
    cam.fov = FOV; cam.aspect = W / H; cam.near = Math.max(0.05, d - 6); cam.far = d + 8;
    cam.position.set(c.vise[0] - Math.sin(az) * Math.cos(el) * d, c.vise[1] + Math.sin(el) * d, c.vise[2] + Math.cos(az) * Math.cos(el) * d);
    cam.lookAt(c.vise[0], c.vise[1], c.vise[2]);
    cam.setViewOffset(W, H, (0.5 - c.ax) * W, (0.5 - c.ay) * H, W, H);
    cam.updateMatrixWorld();
    rendu.setViewport(0, 0, W, H);
    rendu.setScissor(r.x, H - r.y - r.h, r.w, r.h);
    rendu.clear();
    rendu.render(st.scene, cam);
    return st;
  }
  // point de la scène -> pixels de la fenêtre, avec la caméra du dernier dessin
  function projette(st, p) {
    const q = p.clone().project(st.camera);
    return [(q.x + 1) / 2 * W, (1 - q.y) / 2 * H];
  }

  window.Scene3D = { possible, demarre, taille, allege, prepare, chauffe, debut, dessine, projette, scenes, T, dims: () => [W, H] };
})();
