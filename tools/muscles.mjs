// Images des muscles, tirées du personnage 3D : un mannequin clair, le muscle peint dans la couleur de son groupe.
//   muscles/<groupe>.webp : gros plan pour les filtres (recherche d'exercices)
//   muscles/corps-face.webp et corps-dos.webp : corps entier ; muscles/face-<zone>.webp et dos-<zone>.webp : calques d'une zone (fiche d'exercice)
// À relancer quand le corps 3D (3d/body.bin, 3d/zones.png) change. Usage : node tools/muscles.mjs
// Demande Playwright. Met aussi à jour muscles.js (liste des calques).
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, statSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg" };
const server = createServer((q, r) => {
  const f = join(root, decodeURIComponent(new URL(q.url, "http://x").pathname));
  if (q.url.startsWith("/athlete.js")) { r.writeHead(404); return r.end(); } // le mannequin des images de muscles reste le corps de 3d/body.bin
  if (!f.startsWith(root) || !existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream" });
  r.end(readFileSync(f));
});
await new Promise(r => server.listen(0, "127.0.0.1", r));

// gros plans : azimut de la caméra (0 = face, 180 = dos), centre visé (mètres), hauteur du cadre, pose des bras,
// z : zones peintes quand le groupe entier brouillerait l'image
const VUES = {
  pecs: { az: 14, at: [0, 1.37, 0], h: 0.74 },
  dos: { az: 180, at: [0, 1.33, 0], h: 0.78 },
  epaules: { az: 28, at: [0.02, 1.42, 0], h: 0.7 },
  biceps: { az: 8, at: [0.34, 1.5, 0], h: 0.46, pose: "flex", z: ["biceps"] },
  triceps: { az: 212, at: [0.27, 1.32, 0], h: 0.5 },
  quads: { az: 18, at: [0, 0.72, 0], h: 0.86 },
  ischios: { az: 198, at: [0, 0.68, 0], h: 0.86 },
  fessiers: { az: 205, at: [0, 0.92, 0], h: 0.72, z: ["fess", "fess-moy"] },
  mollets: { az: 200, at: [0, 0.32, 0], h: 0.72 },
  abdos: { az: 12, at: [0, 1.14, 0], h: 0.74 }
};
// couleurs franches des muscles : --<groupe>-fort dans view3d.css
const css = readFileSync(join(root, "view3d.css"), "utf8");
for (const g in VUES) VUES[g].c = css.match(new RegExp(`--${g}-fort:(#[0-9a-f]{6})`))[1];
const RATIO = 64 / 72; // largeur / hauteur d'une tuile

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await browser.newPage({ reducedMotion: "reduce" });
p.on("pageerror", e => console.error(e.message));
await p.goto(`http://localhost:${server.address().port}/apercu-3d.html`);
await p.waitForFunction(() => window.View3D && document.querySelector("#host canvas") && !document.querySelector("#host .v3m"));
const out = await p.evaluate(async ([VUES, RATIO]) => {
  const T = THREE, v3 = Body3D.v3, R = Math.PI / 180;
  const B = await Body3D.loadBody("3d/"), zones = B.J.zones;
  const F = new Body3D.Figure(B), [skin, eye, hair] = F.mesh.material;
  const peint = { uCol: { value: new T.Color() }, uMask: { value: 0 } };
  const base = skin.onBeforeCompile;
  // mannequin clair, muscle en couleur franche ; en mode calque, la zone seule en blanc sur noir
  skin.onBeforeCompile = s => {
    base(s); Object.assign(s.uniforms, peint);
    s.fragmentShader = "uniform vec3 uCol; uniform float uMask; float zW;\n" + s.fragmentShader
      .replace("diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.48, 0.48), zw.y * 0.55 * k);", "zW = zw.x; diffuseColor.rgb = mix(vec3(0.80, 0.83, 0.88), uCol, zw.x);")
      .replace("diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.10, 0.12), zw.x * 0.75 * k);", "")
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n if (uMask > 0.5) gl_FragColor = vec4(vec3(zW), 1.0);");
  };
  skin.roughness = 0.62; skin.normalScale = new T.Vector2(1.5, 1.5);
  const uni = c => new T.MeshStandardMaterial({ color: c, roughness: 0.7 });
  const yeux = uni("#c3cad6"), chev = new T.MeshStandardMaterial({ color: "#8e9bb0", alphaMap: null, map: B.hair, alphaTest: 0.42, side: T.DoubleSide, roughness: 0.8 });
  chev.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n diffuseColor.rgb = vec3(0.30, 0.34, 0.42);"); };
  const noir = new T.MeshBasicMaterial({ color: 0 });
  const scene = new T.Scene(); scene.add(F.root);
  scene.add(new T.HemisphereLight(0xffffff, 0x9fb0c8, 1.25));
  const soleil = new T.DirectionalLight(0xffffff, 2.3), contre = new T.DirectionalLight(0xffffff, 0.7); scene.add(soleil, soleil.target, contre, contre.target);
  const rd = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  rd.outputColorSpace = T.SRGBColorSpace; rd.toneMapping = T.NeutralToneMapping; rd.setClearColor(0, 0); rd.setPixelRatio(1);
  const cam = new T.PerspectiveCamera(10, 1, 1, 40);

  const pose = flex => {
    const arms = {}, legs = {};
    for (const [S, x] of [["L", 1], ["R", -1]]) {
      arms[S] = flex ? { w: v3(x * 0.36, 1.70, 0.1), pole: v3(x, -0.35, 0), palmMode: "sup", grip: "fist" }
        : { w: v3(x * 0.40, 0.95, 0.06), pole: v3(x * 0.4, 0, -1), palm: v3(-x, 0, 0.1), grip: "relax" };
      legs[S] = { a: F.ankleFor(S, v3(x * 0.13, 0, 0), null, v3(x * 0.2, 0, 1)), pole: v3(x * 0.15, 0, 1), up: v3(0, 1, 0), fwd: v3(x * 0.2, 0, 1) };
    }
    F.solve({ pel: { p: F.h0[F.ix.pelvis].clone().add(v3(0, -0.012, 0)), up: v3(0, 1, 0), fwd: v3(0, 0, 1) }, chest: { up: v3(0, 1, 0), fwd: v3(0, 0, 1) }, arms, legs });
  };
  const vue = (az, at, h, w, H, mask) => {
    const d = v3(Math.sin(az * R), 0.05, Math.cos(az * R)), t = v3(...at), rt = v3(Math.cos(az * R), 0, -Math.sin(az * R));
    const W = Math.round(H * w / h);
    Object.assign(cam, { fov: 2 * Math.atan(h / 24) / R, aspect: w / h }); cam.updateProjectionMatrix();
    cam.position.copy(t).addScaledVector(d, 12); cam.lookAt(t);
    soleil.position.copy(t).addScaledVector(d, 2).addScaledVector(rt, -2).add(v3(0, 2.4, 0)); soleil.target.position.copy(t);
    contre.position.copy(t).addScaledVector(d, 1).addScaledVector(rt, 3).add(v3(0, 0.4, 0)); contre.target.position.copy(t);
    F.mesh.material = mask ? [skin, noir, noir] : [skin, yeux, chev]; peint.uMask.value = mask ? 1 : 0;
    rd.setSize(W * 2, H * 2); rd.render(scene, cam);
    const c = new OffscreenCanvas(W, H), g = c.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingQuality = "high"; g.drawImage(rd.domElement, 0, 0, W, H);
    let n = 0;
    if (mask) { const im = g.getImageData(0, 0, W, H), a = im.data; for (let i = 0; i < a.length; i += 4) { a[i + 3] = a[i + 3] * a[i] / 255; a[i] = a[i + 1] = a[i + 2] = 255; n += a[i + 3] / 255; } g.putImageData(im, 0, 0); }
    return { c, n };
  };
  const b64 = async c => { let t = ""; for (const b of new Uint8Array(await (await c.convertToBlob({ type: "image/webp", quality: 0.86 })).arrayBuffer())) t += String.fromCharCode(b); return btoa(t); };
  const files = {}, calques = { face: [], dos: [] };
  for (const g of GROUPS) {
    const V = VUES[g.id]; pose(V.pose === "flex"); peint.uCol.value.set(V.c); F.highlight(V.z || g.z);
    files[g.id] = await b64(vue(V.az, V.at, V.h, V.h * RATIO, 264).c);
  }
  pose(false);
  for (const [n, az] of [["face", 0], ["dos", 180]]) {
    const o = [az, [0, 0.93, 0], 1.9, 0.98, 520];
    F.highlight([]); files["corps-" + n] = await b64(vue(...o).c);
    for (const z of zones) {
      F.highlight([z]); const r = vue(...o, true);
      if (r.n > 60) { files[n + "-" + z] = await b64(r.c); calques[n].push(z); }
    }
  }
  return { files, calques };
}, [VUES, RATIO]);
await browser.close(); server.close();
rmSync(join(root, "muscles"), { recursive: true, force: true }); mkdirSync(join(root, "muscles"));
for (const [n, d] of Object.entries(out.files)) writeFileSync(join(root, "muscles", n + ".webp"), Buffer.from(d, "base64"));
writeFileSync(join(root, "muscles.js"), `// Écrit par tools/muscles.mjs : calques de zones disponibles de face et de dos.\nconst MUSCLES = ${JSON.stringify(out.calques)};\n`);
console.log(Object.keys(out.files).length + " images", JSON.stringify(out.calques));
