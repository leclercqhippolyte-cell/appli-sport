// Test de bout en bout de l'appli dans Chrome headless (protocole CDP), servie en local par un petit serveur HTTP
// (le service worker et le mode hors ligne ne marchent qu'en http://localhost ou en https).
// Usage : node tools/cdp.mjs <dossier de l'appli> <dossier des captures> [dark]
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from "node:fs";
import { join, extname, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const [, , appDir, outDir, theme] = process.argv;
const root = resolve(appDir);
mkdirSync(outDir, { recursive: true });
const dlDir = resolve(outDir, "telechargements");
rmSync(dlDir, { recursive: true, force: true });
mkdirSync(dlDir, { recursive: true });

// exercices sur une machine modélisée dans Blender : [exercice, machine de 3d/machines]
const MACHINES = [["dc-convergent", "chest-press"], ["tirage-vertical", "tirage-vertical"], ["rowing-machine", "rowing-assis"], ["pec-deck", "pec-fly"], ["oiseau-machine", "pec-fly"],
  ["leg-ext", "leg-extension"], ["leg-curl-assis", "leg-curl-assis"], ["leg-curl", "leg-curl-allonge"], ["presse-horizontale", "presse-cuisses"],
  ["adduction", "adducteurs"], ["abduction", "abducteurs"], ["presse-epaules", "presse-epaules"], ["elev-lat-machine", "elevations-laterales"],
  ["curl-machine", "curl-biceps"], ["ext-triceps-machine", "extension-triceps"], ["crunch-machine", "abdominaux"], ["lombaires-machine", "lombaires"],
  ["dips-machine", "dips-assis"], ["rotation-buste", "rotation-buste"],
  ["chest-press", "chest-press-haut"], ["tirage-convergent", "tirage-leviers"], ["tractions-assistees", "tractions-assistees"], ["dips-assistes", "tractions-assistees"],
  ["rowing-haut", "rowing-haut"], ["rowing-bas", "rowing-bas"], ["rowing-tbar", "barre-t"], ["pendulum-squat", "pendulum"], ["presse", "presse-45"], ["mollets-presse", "presse-45"],
  ["hack-squat", "hack-squat"], ["mollets-debout", "mollets-debout"], ["mollets-assis", "mollets-assis"], ["hip-thrust-machine", "hip-thrust"], ["fessiers-machine", "fessiers"],
  ["di-machine", "developpe-incline"], ["dd-machine", "developpe-decline"], ["pullover-machine", "pullover"], ["leg-curl-debout", "leg-curl-debout"],
  ["dc-smith", "smith"], ["di-smith", "smith"], ["dev-smith", "smith"], ["squat-smith", "smith"], ["tractions-australiennes", "smith"]];

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webmanifest": "application/manifest+json", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain" };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p.endsWith("/")) p += "index.html";
  const f = join(root, p);
  if (!f.startsWith(root) || !existsSync(f)) { res.writeHead(404); res.end("introuvable"); return; }
  res.writeHead(200, { "Content-Type": TYPES[extname(f)] || "application/octet-stream", "Cache-Control": "no-cache" });
  res.end(readFileSync(f));
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const base = `http://localhost:${server.address().port}/`;

const port = 9333 + Math.floor(Math.random() * 500);
const chrome = spawn("google-chrome", ["--headless=new", "--no-sandbox", "--disable-gpu", `--remote-debugging-port=${port}`,
  "--user-data-dir=/tmp/cdp-profile-" + port, "--window-size=390,844", "about:blank"], { stdio: "ignore" });

let ws, id = 0;
const pending = new Map(), logs = [];
async function connect() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find(t => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch (e) { /* pas encore prêt */ }
    await sleep(200);
  }
  throw new Error("Chrome ne répond pas");
}
function send(method, params = {}) {
  return new Promise((res, rej) => {
    const i = ++id;
    pending.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
}
async function evalJs(expr) {
  const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error("JS: " + JSON.stringify(r.exceptionDetails).slice(0, 400));
  return r.result.value;
}
let nShot = 0;
async function shot(name) {
  const r = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(`${outDir}/${String(++nShot).padStart(2, "0")}-${name}.png`, Buffer.from(r.data, "base64"));
}
const click = sel => evalJs(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (!b) throw new Error("introuvable: " + ${JSON.stringify(sel)});
  const vt = document.startViewTransition; let t = null; // changement de page animé : attendre que la nouvelle page soit affichée
  if (vt) document.startViewTransition = f => (t = vt.call(document, f));
  try { b.click(); } finally { if (vt) document.startViewTransition = vt; }
  return t ? t.updateCallbackDone.then(() => true) : true; })()`);
const has = sel => evalJs(`!!document.querySelector(${JSON.stringify(sel)})`);
const text = sel => evalJs(`((document.querySelector(${JSON.stringify(sel)}) || {}).textContent || "").replace(/[\\u00a0\\u202f]/g, " ")`);
const val = sel => evalJs(`document.querySelector(${JSON.stringify(sel)}).value`);
const type = (sel, v) => evalJs(`(() => { const i = document.querySelector(${JSON.stringify(sel)}); i.value = ${JSON.stringify(v)}; i.dispatchEvent(new Event("input", { bubbles: true })); return true; })()`);
const data = () => evalJs(`JSON.parse(localStorage.getItem("appli-sport-v3"))`);
const flush = () => evalJs(`new Promise(r => { dispatchEvent(new Event("pagehide")); setTimeout(() => r(true), 50); })`);
async function load(url = base) { await send("Page.navigate", { url }); await sleep(1400); }
// une série : charge, répétitions (ou secondes), puis Série faite · Récup et Reprendre
async function set(kg, reps) {
  if (kg != null) await type("#in-kg", String(kg));
  if (reps != null) await type("#in-reps", String(reps));
  await click('[data-a="recup"]'); await sleep(120);
  await click('[data-a="resumeset"]'); await sleep(120);
}
async function pick(exId) { // depuis la séance : ajouter un exercice précis, tous muscles confondus
  if (!(await has("#exlist"))) { await click('[data-a="sug"]'); await sleep(150); }
  await click('[data-a="fg"][data-id=""]'); await sleep(150);
  await click(`[data-a="pickadd"][data-id="${exId}"]`); await sleep(200);
}
// liste d'exercices affichée : libellés des filtres, ids dans l'ordre
const chips = () => evalJs(`[...document.querySelectorAll(".chips")].map(c => [...c.querySelectorAll(".chip")].map(b => b.textContent).join(",")).join(" / ")`);
const listed = () => evalJs(`[...document.querySelectorAll('#exlist [data-a="fiche"]')].map(b => b.dataset.id)`);
const pressed = () => evalJs(`[...document.querySelectorAll('.mus button[aria-pressed="true"], .chip[aria-pressed="true"]')].map(b => b.textContent.trim()).join(",")`);

ws = new WebSocket(await connect());
await new Promise(r => ws.addEventListener("open", r));
ws.addEventListener("message", ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
  if (m.method === "Runtime.exceptionThrown") logs.push("EXCEPTION " + JSON.stringify(m.params.exceptionDetails).slice(0, 600));
  if (m.method === "Runtime.consoleAPICalled") logs.push("console." + m.params.type + " " + m.params.args.map(a => a.value ?? a.description).join(" "));
  if (m.method === "Log.entryAdded" && m.params.entry.level === "error") logs.push("log " + m.params.entry.text + " " + (m.params.entry.url || ""));
});
await send("Runtime.enable");
await send("Page.enable");
await send("Log.enable");
await send("DOM.enable");
await send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: dlDir });
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
// thème clair : avec les animations ; thème sombre : comme sur un téléphone réglé pour moins d'animations
if (theme === "dark") await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }, { name: "prefers-reduced-motion", value: "reduce" }] });

const results = [];
const check = (label, cond) => { results.push(`${cond ? "OK  " : "FAIL"} ${label}`); };
try {
  // ---------- reprise des données du prototype : seules la salle et les réglages personnels restent ----------
  await load(base + "manifest.webmanifest"); // même origine, sans l'appli (sinon elle réécrit ses données en quittant la page)
  await evalJs(`localStorage.clear(); localStorage.setItem("appli-sport-proto-v1", JSON.stringify({ v: 1, demo: true, favs: ["dc-barre"], tpls: [{ id: "t-push", name: "Push", items: [{ ex: "dc-barre", sets: 4, reps: 8, kg: 70 }] }], hist: [{ id: "h0", at: Date.now() - 864e5, tpl: "t-push", name: "Push", dur: 3000, items: [{ ex: "dc-barre", pos: 1, sets: [{ kg: 70, reps: 8, rest: 90 }] }] }], live: null, rest: 120, gym: { off: { dips: true }, rg: { "pec-deck": { siege: "4", butee: "2" }, "leg-ext": { siege: "3" } } } })); true`);
  await load();
  let d = await data();
  check("prototype : séances, historique et favoris d'exemple supprimés", d && d.v === 3 && !d.tpls.length && !d.hist.length && !d.favs.length);
  check("prototype : matériel de la salle et réglage personnel gardés, réglage d'exemple retiré", d.gym.off.dips === true && d.gym.rg["leg-ext"] && !d.gym.rg["pec-deck"] && d.rest === 120);
  check("prototype : ancienne clé effacée", (await evalJs(`localStorage.getItem("appli-sport-proto-v1")`)) === null);

  // ---------- premier lancement : appli vide ----------
  await load(base + "manifest.webmanifest");
  await evalJs(`localStorage.clear(); true`);
  await load();
  await shot("accueil-vide");
  check("accueil vide : « Créez votre première séance »", (await text(".hero h2")).includes("première séance"));
  check("accueil : roue dentée des paramètres en haut à droite", await has('.top.home .gear[data-a="settings"]'));
  check("4 onglets, sans Paramètres", (await evalJs(`document.querySelectorAll("#tabs button").length`)) === 4 && !(await text("#tabs")).includes("Paramètres"));
  const proto = /exemple|prototype|étape \d|pour tester|Réinitialiser/i;
  check("aucune phrase de prototype (accueil)", !proto.test(await text("#main")));

  // ---------- bibliothèque ----------
  await click('#tabs [data-id="lib"]'); await sleep(200);
  check("bibliothèque : 130 exercices", (await text("#excount")).startsWith("130"));
  await click('[data-a="fg"][data-id="pecs"]'); await sleep(150);
  const nPecs = await text("#excount");
  await click('[data-a="fz"][data-id="pec-haut"]'); await sleep(150);
  const nHaut = await text("#excount");
  check(`filtres pectoraux (${nPecs}) puis haut (${nHaut})`, parseInt(nPecs) > parseInt(nHaut) && parseInt(nHaut) >= 4);
  await shot("biblio-filtre");
  await click('[data-a="fz"][data-id=""]'); await click('[data-a="fe"][data-id="Machine"]'); await sleep(100);
  const chipsPecs = await chips(), pecsMachine = (await listed()).sort().join();
  await click('[data-a="fe"][data-id="Machine"]'); await click('[data-a="fg"][data-id=""]'); await sleep(100);
  const chipsAll = await chips();
  await type("#q", "poulie"); await sleep(100);
  check("recherche « poulie » : " + (await text("#excount")), parseInt(await text("#excount")) >= 10);
  await type("#q", "développé haltères"); await sleep(100);
  check("recherche : mots séparés, accents (« développé haltères »)", (await listed()).includes("di-halteres"));
  await type("#q", "Poulies"); await sleep(100);
  check("recherche : pluriel et majuscule (« Poulies »)", (await listed()).includes("ecarte-poulie"));
  await type("#q", ""); await sleep(100);
  await click('[data-a="fav"][data-id="curl-marteau"]'); await sleep(100);

  // ---------- fiche : personnage 3D, données techniques ; animation 2D pour les exercices pas encore en 3D ----------
  const ready3d = async () => { for (let i = 0; i < 60; i++) { if (await evalJs(`!!document.querySelector("#anim-3d canvas") && !document.querySelector("#anim-3d .v3m")`)) return true; await sleep(150); } return false; };
  await click('[data-a="fiche"][data-id="dc-barre"]'); await sleep(300);
  check("fiche : personnage 3D chargé", await ready3d());
  check("fiche : boutons d'angle de vue (Face, 3/4, Profil…)", (await evalJs(`[...document.querySelectorAll("#anim-3d .v3v button")].map(b => b.textContent).join(",")`)).includes("Profil"));
  check("fiche : bouton Données techniques, éteint", (await evalJs(`document.querySelector("#atech").getAttribute("aria-pressed")`)) === "false" && (await evalJs(`document.querySelector("#anim-leg").hidden`)));
  await click("#atech"); await sleep(900);
  const leg = await text("#anim-leg"), n1 = await evalJs(`[...document.querySelectorAll("#anim-3d .v3o path")].filter(p => p.style.display !== "none" && p.closest("g").style.display !== "none").length`);
  check(`données techniques affichées (${n1} tracés) : ${leg.slice(0, 90)}`, n1 > 0 && leg.includes("°") && !(await evalJs(`document.querySelector("#anim-leg").hidden`)));
  await shot("fiche-donnees-techniques");
  const lv = await evalJs(`[...document.querySelectorAll("#anim-leg li[data-view]")].map(l => l.dataset.view).find(v => document.querySelector('#anim-3d .v3v button[data-view="' + v + '"][aria-pressed="false"]')) || ""`);
  if (lv) await click(`#anim-leg li[data-view="${lv}"]`); await sleep(700);
  check(`légende : un appui tourne la vue vers l'angle de la mesure (${lv})`, !!lv && await evalJs(`document.querySelector('#anim-3d .v3v button[data-view="${lv}"]').getAttribute("aria-pressed") === "true"`));
  if (theme === "dark") { await click("#aplay"); await sleep(100); } // moins d'animations : le personnage est à l'arrêt au départ
  await click("#aplay"); await sleep(100);
  check("fiche : pause de l'animation", (await evalJs(`document.querySelector("#aplay").getAttribute("aria-label")`)).includes("Lancer"));
  await click('[data-a="fav"]').catch(() => null); await sleep(200);
  check("vue 3D gardée quand la fiche se redessine (angle, pause)", (await evalJs(`document.querySelector('#anim-3d .v3v button[data-view="${lv}"]').getAttribute("aria-pressed") === "true" && !!document.querySelector("#anim-3d canvas")`)) && (await evalJs(`document.querySelector("#aplay").getAttribute("aria-label")`)).includes("Lancer"));
  await click('[data-a="fav"]').catch(() => null); await sleep(100);
  await click("#aplay"); await sleep(100);
  await flush();
  check("choix des données techniques mémorisé", (await data()).ui.tech === true);
  await click('[data-a="back"]'); await sleep(150);
  await click('[data-a="fiche"][data-id="squat"]'); await sleep(300);
  check("données techniques restées affichées sur une autre fiche", (await ready3d()) && !(await evalJs(`document.querySelector("#anim-leg").hidden`)) && (await sleep(600), await text("#anim-leg")).includes("°"));
  await click("#atech"); await sleep(200);
  check("un clic masque les données techniques", await evalJs(`getComputedStyle(document.querySelector("#anim-leg")).display === "none"`));
  await click('[data-a="back"]'); await sleep(150);
  const machine3d = nom => evalJs(`!!(window.Machines3D && (Machines3D.parc["${nom}"] || {}).mat)`);
  for (const [id, nom] of MACHINES) {
    await click(`[data-a="fiche"][data-id="${id}"]`); await sleep(300);
    check(`fiche : machine modélisée dans Blender chargée (${id})`, (await ready3d()) && await machine3d(nom));
    await click('[data-a="back"]'); await sleep(150);
  }
  const id2d = await evalJs(`(typeof EXERCISES !== "undefined" ? EXERCISES : []).map(e => e.id).find(id => !View3D.has(id) && window.Anim && Anim.has(id)) || ""`);
  if (id2d) {
    await click('#tabs [data-id="lib"]').catch(() => null); await sleep(150);
    await evalJs(`(() => { const b = document.querySelector('[data-a="fiche"][data-id="${id2d}"]'); if (b) b.click(); return true; })()`); await sleep(300);
    check(`exercice pas encore en 3D (${id2d}) : animation 2D`, (await evalJs(`(document.querySelector("#anim-svg") || { children: [] }).children.length`)) > 10 && !(await has("#anim-3d")));
    await click('[data-a="back"]'); await sleep(150);
  } else check("tous les exercices animés sont en 3D", true);

  // ---------- séance libre : poids, durée (gainage), machine d'assistance ----------
  await click('#tabs [data-id="home"]'); await sleep(150);
  await click('.hero [data-a="free"]'); await sleep(200);
  check("séance libre : choix du premier exercice", (await text(".top h1")).includes("Par quoi commencer"));
  check("séance libre : recherche et mêmes filtres que la page Exercices", (await has("#q")) && (await chips()) === chipsAll && (await pressed()) === "");
  check("séance libre : tous les exercices, le favori d'abord", (await listed()).length === 130 && (await listed())[0] === "curl-marteau" && (await has("#exlist li:first-child .fv")));
  await click('[data-a="fg"][data-id="pecs"]'); await sleep(100);
  await click('[data-a="fe"][data-id="Machine"]'); await sleep(100);
  check("séance libre : pectoraux à la machine, mêmes zones et mêmes exercices que la page Exercices", (await chips()) === chipsPecs && (await listed()).sort().join() === pecsMachine);
  await shot("seance-libre-filtres");
  await click('[data-a="favf"]'); await sleep(100);
  check("séance libre : aucun exercice pour ces filtres", (await listed()).length === 0 && (await text("#exlist")).includes("Aucun exercice ne correspond"));
  await click('[data-a="favf"]'); await click('[data-a="fe"][data-id="Machine"]'); await sleep(100);
  await click('[data-a="fiche"][data-id="dc-barre"]'); await sleep(300);
  check("séance libre : la fiche s'ouvre, bouton d'ajout visible sans défiler", await evalJs(`(() => { const r = document.querySelector('.actions [data-a="pickadd"]').getBoundingClientRect(); return r.top > 0 && r.bottom <= innerHeight; })()`));
  await click('[data-a="back"]'); await sleep(150);
  check("séance libre : filtres gardés au retour de la fiche", (await pressed()) === "Pectoraux,Toutes les zones" && (await listed()).length === parseInt(nPecs));
  await click('[data-a="pickadd"][data-id="dc-barre"]'); await sleep(200);
  check("séance : développé couché affiché", (await text(".ex-n")).includes("couché"));
  check("séance : première fois", (await text(".livep")).includes("Première fois"));
  await set(60, 10); await set(60, 8);
  await shot("seance-series");
  // et ensuite : muscle en cours présélectionné, sauf pour une recherche
  await click('[data-a="next"]'); await sleep(150);
  check("et maintenant : muscle en cours présélectionné, les dix muscles toujours visibles", (await text(".top h1")).includes("Et maintenant") && (await pressed()) === "Pectoraux,Toutes les zones" && (await evalJs(`document.querySelectorAll(".mus button").length`)) === 10);
  check("et maintenant : zone pas encore faite proposée d'abord", (await text("#exlist li:first-child")).includes("pas encore fait"));
  check("et maintenant : exercice déjà fait en dernier, avec ses séries", (await listed()).pop() === "dc-barre" && (await text("#exlist li:last-child")).includes("Déjà dans la séance : 60 kg × 10 · 8"));
  await shot("seance-et-maintenant");
  await click('[data-a="pickadd"][data-id="dc-barre"]'); await sleep(150);
  check("et maintenant : « Y aller » revient à l'exercice déjà fait, sans doublon", (await text(".ex-n")).includes("couché") && (await evalJs(`document.querySelectorAll(".sets li").length`)) === 2 && (await evalJs(`document.querySelectorAll(".plate:not(.more)").length`)) === 1);
  await click('[data-a="next"]'); await sleep(150);
  await type("#q", "curl marteau"); await sleep(100);
  check("et maintenant : une recherche porte sur tous les muscles", (await pressed()) === "" && (await listed()).join() === "curl-marteau");
  await type("#q", ""); await sleep(100);
  await pick("di-halteres");
  check("2e exercice pour les pectoraux", (await text(".livep")).includes("2e exercice pour les pectoraux"));
  await set(24, 10);
  await pick("gainage");
  check("gainage : saisie en secondes", (await text(".inp")).includes("secondes"));
  await type("#in-reps", "40"); await click('[data-a="r+"]'); await sleep(50);
  check("gainage : bouton + ajoute 5 s", (await val("#in-reps")) === "45");
  await set(0, null);
  check("gainage : série affichée « 45 s »", (await text(".sets")).includes("45 s"));
  await shot("seance-gainage");
  await pick("tractions-assistees");
  check("tractions assistées : charge = aide", (await text(".inp")).includes("kg d'aide"));
  await type("#in-kg", "25"); await type("#in-reps", "8");
  await click('[data-a="recup"]'); await sleep(900);
  check("récup : le cadran garde sa taille une fois l'objectif atteint", await evalJs(`(() => { const r = document.querySelector("#rest"), w = () => document.querySelector(".ringw").offsetWidth, a = w(); r.classList.add("go"); const b = w(); r.classList.remove("go"); return a > 200 && a === b; })()`));
  // dernière série : on finit pendant la récup
  check("tractions assistées : « aide 25 kg × 8 »", (await text(".sets")).includes("aide 25 kg × 8"));
  await click('[data-a="fin"]'); await sleep(1400); // le total défile jusqu'à sa valeur
  await shot("fin-seance-libre");
  check("fin : 4 exercices, proposition de créer une séance", (await text(".sum")).includes("4") && (await text(".q h2")).includes("Enregistrer ces exercices"));
  check("fin : tonnage sans gainage ni aide (60×10 + 60×8 + 24×10 = 1 320 kg)", (await text(".sum")).replace(/\s/g, "").includes("1320"));
  await type("#fin-name", "Haut du corps");
  await click('[data-a="finish"]'); await sleep(250);
  d = await data();
  const h = d.hist[0], it0 = h && h.items[0];
  check("historique : durée, fin, nom et détail par série enregistrés", h && h.end >= h.at && h.dur >= 0 && h.name === "Haut du corps" && it0.n && it0.g === "pecs" && it0.pos === 1 && it0.sets.length === 2 && it0.sets[0].at > 0 && it0.sets[0].rest != null);
  check("historique : gainage en secondes, aide signalée", h.items.some(i => i.ex === "gainage" && i.unit === "s" && i.sets[0].reps === 45) && h.items.some(i => i.ex === "tractions-assistees" && i.assist));
  check("historique : pas de récup après la dernière série", h.items[3].sets[0].rest == null);
  check("séance « Haut du corps » créée", d.tpls.some(t => t.name === "Haut du corps" && t.items.length === 4));

  // ---------- séance enregistrée : pré-remplissage à la même position ----------
  check("accueil : séance conseillée = Haut du corps", (await text(".hero h2")).includes("Haut du corps"));
  check("accueil : programme avec la durée du gainage", (await text(".h-list")).includes("1 × 45 s"));
  await click('.hero [data-a="start"]'); await sleep(250);
  check("pré-remplissage 60 kg en 1re position : " + (await val("#in-kg")), (await val("#in-kg")) === "60");
  check("référence de la dernière fois à cette position", (await text(".livep")).includes("même position"));
  check("séance prévue affichée", (await text(".livep")).includes("Prévu : 2 × 10 · 60 kg"));
  await set(62.5, 9);
  await click('[data-a="fin"]'); await sleep(200);
  check("fin : séance pas suivie exactement", (await text(".q h2")).includes("changé la séance prévue"));
  await click("#fc-keep"); await sleep(100);
  await click('[data-a="finish"]'); await sleep(250);
  check("séance gardée telle quelle", (await data()).tpls.find(t => t.name === "Haut du corps").items.length === 4);

  // ---------- éditeur de séance : charge de la dernière fois à la même position ----------
  await click('#tabs [data-id="tpls"]'); await sleep(150);
  await click('[data-a="newtpl"]'); await sleep(150);
  await type("#tpl-name", "Pecs");
  await click('[data-a="tpladd"]'); await sleep(150);
  await click('[data-a="fg"][data-id="pecs"]'); await sleep(100);
  await click('[data-a="pickadd"][data-id="di-halteres"]'); await sleep(150);
  check("éditeur : 1re position, valeur reprise de la 2e position (24 kg)", (await val("#d-0-kg")) === "24" && (await text("#main .list li:nth-child(1) .ph")).includes("Jamais fait en 1re position"));
  await click('[data-a="tpladd"]'); await sleep(150);
  await click('[data-a="pickadd"][data-id="dc-barre"]'); await sleep(150);
  await click('[data-a="up"][data-k="1"]'); await sleep(150);
  check("éditeur : développé incliné en 2e position → 24 kg", (await text("#main .list li:nth-child(2) .ph")).includes("24 kg"));
  await shot("editeur");
  await click('[data-a="tplsave"]'); await sleep(500);
  check("séance Pecs enregistrée", (await data()).tpls.some(t => t.name === "Pecs" && t.items[0].ex === "dc-barre"));
  await type("#tq", "pecs"); await sleep(100);
  check("séances : recherche", (await evalJs(`document.querySelectorAll("#tlist [data-a=tpl]").length`)) === 1);
  await type("#tq", ""); await sleep(100);

  // ---------- historique ----------
  await click('#tabs [data-id="hist"]'); await sleep(150);
  check("historique : 2 séances", (await text(".intro")).includes("2 séances"));
  await evalJs(`document.querySelectorAll('[data-a="hopen"]')[1].click(); true`); await sleep(150);
  await shot("historique");
  check("historique : détail avec récup moyenne", (await text(".hd")).includes("récup moyenne"));
  check("aucune phrase de prototype (historique)", !proto.test(await text("#main")));

  // ---------- supprimer une séance de l'historique ----------
  const hopen = k => evalJs(`document.querySelectorAll('[data-a="hopen"]')[${k}].click(); true`);
  const hids = async () => { await flush(); return (await data()).hist.map(h => h.id).join(); };
  const del = async () => { await click('[data-a="hdel"]'); await sleep(100); await click('[data-a="hdelok"]'); await sleep(150); };
  const ids0 = await hids();
  check("suppression : bouton dans la séance ouverte seulement", (await evalJs(`document.querySelectorAll('[data-a="hdel"]').length`)) === 1);
  await click('[data-a="hdel"]'); await sleep(150);
  await shot("historique-suppression");
  check("suppression : confirmation, la séance enregistrée reste", (await text("#sheet")).includes("Supprimer cette séance") && (await text("#sheet")).includes("« Haut du corps » reste dans l'onglet Séances"));
  await click('[data-a="close"]'); await sleep(100);
  check("suppression : « Annuler » ne change rien", (await hids()) === ids0);
  // avec une séance en cours, dont la charge pré-remplie vient de la séance supprimée
  await click('#tabs [data-id="home"]'); await sleep(150);
  await click('.hero [data-a="start"]'); await sleep(250);
  check("séance en cours : 62,5 kg pré-remplis, comme la dernière fois", (await val("#in-kg")) === "62,5" && (await val("#in-reps")) === "9");
  await click('[data-a="min"]'); await sleep(100);
  await click('#tabs [data-id="hist"]'); await sleep(100);
  await hopen(0); await sleep(100);
  await del();
  check("suppression : la bonne séance est retirée, compteurs à jour", (await hids()) === ids0.split(",")[1] && (await text(".intro")).includes("1 en tout"));
  await click('#bar [data-a="resume"]'); await sleep(200);
  check("séance en cours : charge et référence de la fois d'avant (60 kg)", (await val("#in-kg")) === "60" && (await val("#in-reps")) === "10" && (await text(".livep")).includes("60 kg × 10 · 8"));
  await click('[data-a="undo"]'); await sleep(200);
  check("suppression annulée : séance remise à sa place, 62,5 kg de nouveau proposés", (await hids()) === ids0 && (await val("#in-kg")) === "62,5");
  await type("#in-kg", "70");
  await click('[data-a="min"]'); await sleep(100);
  await click('#tabs [data-id="hist"]'); await sleep(100);
  await del();
  await click('#bar [data-a="resume"]'); await sleep(200);
  check("séance en cours : une charge saisie à la main est gardée", (await val("#in-kg")) === "70" && (await text(".livep")).includes("60 kg × 10 · 8"));
  await click('[data-a="undo"]'); await sleep(150);
  await click('[data-a="fin"]'); await sleep(150);
  await click('[data-a="discard"]'); await sleep(100);
  await click('[data-a="discardok"]'); await sleep(200);
  check("historique complet pour la suite", (await hids()) === ids0 && (await data()).live === null);

  // ---------- changer l'exercice d'une séance passée ----------
  const snap = async () => { await flush(); const x = await data(); return { hist: x.hist, tpls: x.tpls }; };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const swap = async (k, exId, muscle) => { // « Changer » sur l'exercice k de la séance ouverte, puis « Choisir »
    await click(`[data-a="swap"][data-k="${k}"]`); await sleep(150);
    if (muscle != null) { await click(`[data-a="fg"][data-id="${muscle}"]`); await sleep(100); }
    await click(`[data-a="pickadd"][data-id="${exId}"]`); await sleep(150);
  };
  const haut = l => l.find(t => t.name === "Haut du corps");
  const avant = await snap(), src = avant.hist[1];
  let ap;
  await click('#tabs [data-id="hist"]'); await sleep(150);
  await hopen(1); await sleep(100);
  check("changer : un bouton par exercice de la séance ouverte", (await evalJs(`document.querySelectorAll('[data-a="swap"]').length`)) === src.items.length && src.items.length === 4);
  await click('[data-a="swap"][data-k="1"]'); await sleep(200);
  await shot("changer-choix");
  check("changer : même muscle présélectionné, exercice et séries rappelés", (await pressed()) === "Pectoraux,Toutes les zones" && (await text(".intro")).includes("« Développé incliné aux haltères »") && (await text(".intro")).includes("24 kg × 10"));
  check("changer : exercice actuel en tête et pas proposé, puis ceux au même matériel", (await listed())[0] === "di-halteres" && (await text("#exlist li:first-child")).includes("Actuel") && !(await has('[data-a="pickadd"][data-id="di-halteres"]')) && (await listed())[1] === "dc-halteres");
  await click('[data-a="back"]'); await sleep(150);
  check("changer : le retour ramène à la séance ouverte", (await has('[data-a="hdel"]')) && !(await evalJs(`document.querySelector("#tabs").hidden`)));
  await click('[data-a="swap"][data-k="1"]'); await sleep(150);
  await click('[data-a="fiche"][data-id="ecarte-poulie"]'); await sleep(300);
  check("changer : la fiche s'ouvre avec le rappel et le bouton de choix", (await text(".callout")).includes("À la place de « Développé incliné aux haltères »") && (await text(".actions")).trim() === "Choisir cet exercice");
  await click('[data-a="pickadd"]'); await sleep(150);
  await shot("changer-confirmation");
  const conf = await text("#sheet");
  check("changer : confirmation avec avant, après, séries et séance enregistrée", ["Développé incliné aux haltères", "Écarté à la poulie vis-à-vis", "24 kg × 10", "« Haut du corps »"].every(x => conf.includes(x)) && (await evalJs(`document.querySelector("#swap-tpl").checked`)));
  await click('[data-a="close"]'); await sleep(100);
  check("changer : « Annuler » ne change rien", same(await snap(), avant));
  await click('[data-a="pickadd"]'); await sleep(150);
  await click('[data-a="swapok"]'); await sleep(200);
  ap = await snap();
  check("changer : exercice remplacé, séries intactes (charges, répétitions, heures, récups)", ap.hist[1].items[1].ex === "ecarte-poulie" && ap.hist[1].items[1].n.startsWith("Écarté à la poulie") && ap.hist[1].items[1].pos === 2 && same(ap.hist[1].items[1].sets, src.items[1].sets));
  check("changer : autres exercices et autres séances intacts", same(ap.hist[0], avant.hist[0]) && same({ ...ap.hist[1], items: 0 }, { ...src, items: 0 }) && [0, 2, 3].every(k => same(ap.hist[1].items[k], src.items[k])));
  check("changer : séance enregistrée corrigée, les autres non", same(haut(ap.tpls).items, haut(avant.tpls).items.map(x => (x.ex === "di-halteres" ? { ...x, ex: "ecarte-poulie" } : x))) && same(ap.tpls.filter(t => t.name !== "Haut du corps"), avant.tpls.filter(t => t.name !== "Haut du corps")));
  check("changer : retour à la séance ouverte, à jour", (await text(".hd")).includes("Écarté à la poulie vis-à-vis") && !(await text(".hd")).includes("Développé incliné"));
  await click('#tabs [data-id="lib"]'); await sleep(100);
  await click('[data-a="fiche"][data-id="ecarte-poulie"]'); await sleep(150);
  check("changer : les charges comptent pour le nouvel exercice", (await text(".pos")).includes("24 kg × 10"));
  await click('[data-a="back"]'); await sleep(100);
  await click('[data-a="fiche"][data-id="di-halteres"]'); await sleep(150);
  check("changer : et plus pour l'ancien", (await text("#main")).includes("Pas encore fait"));
  await click('[data-a="undo"]'); await sleep(150);
  check("changer, puis annuler : tout revient comme avant", same(await snap(), avant));
  await click('[data-a="back"]'); await sleep(100);

  // autre muscle, pendant une séance en cours dont la charge pré-remplie vient de la séance corrigée
  await click('#tabs [data-id="home"]'); await sleep(150);
  await click('.hero [data-a="start"]'); await sleep(250);
  const kg0 = await val("#in-kg");
  await click('[data-a="min"]'); await sleep(100);
  await click('#tabs [data-id="hist"]'); await sleep(100);
  await hopen(0); await sleep(100);
  await swap(0, "ext-corde", "triceps");
  check("changer : exercice prévu dans la séance enregistrée, correction proposée mais pas cochée", !(await evalJs(`document.querySelector("#swap-tpl").checked`)));
  await click('[data-a="swapok"]'); await sleep(150);
  ap = await snap();
  check("changer de muscle : groupe et rang refaits, séance enregistrée gardée", ap.hist[0].items[0].g === "triceps" && ap.hist[0].items[0].pos === 1 && same(ap.tpls, avant.tpls));
  await click('#bar [data-a="resume"]'); await sleep(200);
  check(`séance en cours : charge de la fois d'avant (${kg0} → 60 kg)`, kg0 === "62,5" && (await val("#in-kg")) === "60");
  await click('[data-a="undo"]'); await sleep(200);
  check("changement annulé : 62,5 kg de nouveau proposés", (await val("#in-kg")) === "62,5" && same(await snap(), avant));
  await click('[data-a="fin"]'); await sleep(150);
  await click('[data-a="discard"]'); await sleep(100);
  await click('[data-a="discardok"]'); await sleep(200);

  // exercice déjà dans la séance : séries réunies ; rangs des autres refaits
  await click('#tabs [data-id="hist"]'); await sleep(150);
  if ((await evalJs(`document.querySelectorAll('[data-a="swap"]').length`)) !== 4) { await hopen(1); await sleep(100); }
  await swap(1, "dc-barre");
  check("changer pour un exercice déjà fait : prévenu que les séries seront réunies", (await text("#sheet")).includes("déjà dans la séance (2 séries)"));
  await click('[data-a="swapok"]'); await sleep(150);
  ap = await snap();
  check("changer pour un exercice déjà fait : une seule ligne, 3 séries dans l'ordre", ap.hist[1].items.map(x => x.ex).join() === "dc-barre,gainage,tractions-assistees" && same(ap.hist[1].items[0].sets, [...src.items[0].sets, ...src.items[1].sets]) && haut(ap.tpls).items.length === 3 && haut(ap.tpls).items[0].sets === 3 && haut(ap.tpls).items[0].kg === 60);
  await click('[data-a="undo"]'); await sleep(150);
  await swap(0, "ext-poulie", "triceps");
  await click('[data-a="swapok"]'); await sleep(150);
  ap = await snap();
  check("changer de muscle : l'exercice suivant pour les pectoraux devient le 1er", ap.hist[1].items[1].ex === "di-halteres" && ap.hist[1].items[1].pos === 1 && (await text(".hd")).includes("1er exercice pour les pectoraux"));
  await click('[data-a="undo"]'); await sleep(150);

  // unités différentes : prévenu avant de confirmer
  await swap(2, "crunch");
  check("changer un exercice en durée : secondes et répétitions signalées", (await text("#sheet")).includes("vos secondes deviennent des répétitions") && (await text("#sheet")).includes("PDC × 45"));
  await click('[data-a="close"]'); await click('[data-a="back"]'); await sleep(150);
  await swap(3, "tirage-vertical");
  check("changer un exercice assisté : l'aide devient la charge", (await text("#sheet")).includes("L'aide notée devient la charge soulevée") && (await text("#sheet")).includes("25 kg × 8") && !(await text("#sheet")).includes("aide 25"));
  await click('[data-a="close"]'); await click('[data-a="back"]'); await sleep(150);
  check("historique et séances enregistrées inchangés pour la suite", same(await snap(), avant) && (await data()).live === null);

  // ---------- paramètres derrière la roue dentée ----------
  await click('#tabs [data-id="home"]'); await sleep(150);
  await click(".gear"); await sleep(200);
  await shot("parametres");
  check("paramètres : titre et retour", (await text(".top h1")).includes("Paramètres") && (await has('.top [data-a="back"]')));
  check("paramètres : onglet Accueil actif", (await evalJs(`document.querySelector('#tabs [aria-current="page"]').dataset.id`)) === "home");
  check("paramètres : aide à l'installation", (await text(".inst")).includes("écran d'accueil"));
  check("aucune phrase de prototype (paramètres)", !proto.test(await text("#main")));
  await click('[data-a="gym"]'); await sleep(150);
  const g0 = parseInt((await text("#gym-n")));
  await click("#eq-pec-deck"); await sleep(100);
  check(`ma salle : décocher le pec deck retire des exercices (${g0} → ${parseInt(await text("#gym-n"))})`, parseInt(await text("#gym-n")) < g0);
  await click("#eq-pec-deck"); await sleep(100);
  await click('[data-a="back"]'); await sleep(150);
  await click('[data-a="rgs"]'); await sleep(150);
  await click('[data-a="rgedit"][data-id="pec-deck"]'); await sleep(150);
  await type("#rg-siege", "5");
  await click('[data-a="rgsave"]'); await sleep(150);
  check("mes réglages : siège 5", (await text("#main")).includes("Siège 5"));
  await click('[data-a="back"]'); await sleep(150);
  await click('[data-a="back"]'); await sleep(150);
  check("retour des paramètres vers l'accueil", await has(".top.home"));
  await click(".gear"); await sleep(150);

  // ---------- sauvegarde : export, effacement, restauration ----------
  await click('[data-a="export"]'); await sleep(800);
  const files = readdirSync(dlDir).filter(f => f.endsWith(".json"));
  check("export : fichier de sauvegarde téléchargé " + files.join(", "), files.length === 1 && files[0].startsWith("appli-sport-sauvegarde-"));
  const backup = files.length ? JSON.parse(readFileSync(join(dlDir, files[0]), "utf8")) : null;
  check("export : contenu complet", backup && backup.app === "appli-sport" && backup.data.hist.length === 2 && backup.data.tpls.length === 2);
  // supprimer toutes les séances une à une (la restauration, plus bas, les ramène)
  await click('#tabs [data-id="hist"]'); await sleep(150);
  for (let k = 0; k < 2; k++) { if (!(await has('[data-a="hdel"]'))) { await hopen(0); await sleep(100); } await del(); }
  check("suppression de la dernière séance : historique vide", (await hids()) === "" && (await text("#main")).includes("Aucune séance terminée"));
  await click('#tabs [data-id="home"]'); await sleep(150);
  check("accueil : plus de dernière séance, séances enregistrées gardées", !(await text("#main")).includes("Dernière séance") && (await text(".hero h2")).includes("Haut du corps") && (await data()).tpls.length === 2);
  await click(".gear"); await sleep(150);
  await click('[data-a="wipe"]'); await sleep(150);
  await click('[data-a="wipeok"]'); await sleep(200);
  d = await data();
  check("tout effacer : historique et séances vides", !d.hist.length && !d.tpls.length);
  await click(".gear"); await sleep(150);
  const { root: docRoot } = await send("DOM.getDocument", { depth: 1 });
  const { nodeId } = await send("DOM.querySelector", { nodeId: docRoot.nodeId, selector: "#imp" });
  await send("DOM.setFileInputFiles", { nodeId, files: [join(dlDir, files[0])] });
  await sleep(400);
  check("restauration : confirmation avec le contenu", (await text("#sheet")).includes("2 séances dans l'historique"));
  await shot("restauration");
  await click('[data-a="importok"]'); await sleep(250);
  d = await data();
  check("restauration : données revenues", d.hist.length === 2 && d.tpls.length === 2 && d.gym.rg["pec-deck"].siege === "5");

  // ---------- appli installable et hors ligne ----------
  const man = await evalJs(`fetch("manifest.webmanifest").then(r => r.json())`);
  check("manifeste : nom, plein écran, icônes 192 et 512", man.name === "Appli Sport" && man.display === "standalone" && man.icons.some(i => i.sizes === "512x512" && i.purpose === "maskable"));
  const sw = await evalJs(`navigator.serviceWorker.ready.then(r => !!r.active)`);
  const keys = await evalJs(`caches.keys()`);
  check("service worker actif, fichiers en cache : " + keys.join(", "), sw && keys.some(k => k.startsWith("appli-sport-")));
  await load();
  check("page contrôlée par le service worker", await evalJs(`!!navigator.serviceWorker.controller`));
  server.close(); server.closeAllConnections();
  await load();
  check("hors ligne (serveur arrêté) : l'appli s'ouvre avec ses données", (await evalJs(`document.querySelectorAll("#tabs button").length`)) === 4 && (await text("#main")).includes("Haut du corps"));
  check("hors ligne : polices chargées", await evalJs(`document.fonts.ready.then(() => document.fonts.check("700 20px 'Figtree'"))`));
  await click('#tabs [data-id="lib"]'); await sleep(150);
  await click('[data-a="fiche"][data-id="squat"]'); await sleep(300);
  check("hors ligne : personnage 3D chargé", await ready3d());
  await click('[data-a="back"]'); await sleep(150);
  for (const [id, nom] of MACHINES) {
    await click(`[data-a="fiche"][data-id="${id}"]`); await sleep(300);
    check(`hors ligne : machine modélisée dans Blender chargée (${id})`, (await ready3d()) && await machine3d(nom));
    await click('[data-a="back"]'); await sleep(150);
  }

  // ---------- choix d'un exercice : filtres à part de ceux de la page Exercices ----------
  check("page Exercices : filtres de la séance non repris", (await pressed()) === "" && (await val("#q")) === "");

  // ---------- largeur : pas de défilement horizontal ----------
  for (const v of ["home", "lib", "tpls", "hist"]) {
    await click(`#tabs [data-id="${v}"]`); await sleep(150);
    const w = await evalJs(`[document.documentElement.scrollWidth, document.querySelector("#main").scrollWidth, innerWidth].join("/")`);
    const [a, b, c] = w.split("/").map(Number);
    check(`pas de débordement horizontal (${v}) ${w}`, a <= c && b <= c);
  }
  await click('#tabs [data-id="home"]'); await sleep(150);
  await shot("accueil");
  await click(".gear"); await sleep(150);
  const w3 = await evalJs(`[document.querySelector("#main").scrollWidth, innerWidth].join("/")`);
  check("pas de débordement horizontal (paramètres) " + w3, Number(w3.split("/")[0]) <= Number(w3.split("/")[1]));
} catch (e) {
  results.push("ERREUR " + e.message);
  try { await shot("zz-erreur"); } catch (_) { /* ignore */ }
}
console.log(results.join("\n"));
const real = logs.filter(l => !/favicon|ERR_CONNECTION_REFUSED|Failed to load resource/.test(l));
console.log(real.length ? "LOGS:\n" + real.join("\n") : "Aucune erreur JS");
ws.close();
chrome.kill();
server.close();
process.exit(0);
