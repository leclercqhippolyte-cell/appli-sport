// Appli Sport V3. État persistant S (séances, historique complet, favoris, séance en cours,
// salle : matériel absent et réglages notés) et état d'interface U (vue, filtres, brouillon).
// Rendu par vues, actions via data-a.
{
"use strict";

const VERSION = "5.0";
const KEY = "appli-sport-v3";
const OLD_KEY = "appli-sport-proto-v1"; // prototype (V1, V2) : seuls la salle et les réglages personnels sont repris
const DAY = 864e5;
const RING = 2 * Math.PI * 52;
const EXI = Object.fromEntries(EXERCISES.map(e => [e.id, e]));
const GRI = Object.fromEntries(GROUPS.map(g => [g.id, g]));
const EQ = Object.fromEntries(EQUIP_LIST.map(q => [q.id, q]));
const ex = id => EXI[id];
const grp = id => GRI[id];
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pnum = s => { const n = parseFloat(String(s ?? "").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const num = n => (Math.round(n * 100) / 100).toLocaleString("fr-FR");
const kgf = n => (n ? `${num(n)}\u00a0kg` : "PDC");
const mmss = s => { s = Math.max(0, Math.floor(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const ord = n => (n === 1 ? "1er" : `${n}e`);
const ordF = n => (n === 1 ? "1re" : `${n}e`);
const plural = (n, w) => `${n} ${w}${n > 1 ? "s" : ""}`;
const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const lc = s => s.charAt(0).toLowerCase() + s.slice(1);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const isBW = id => !!ex(id).bw;
const isTime = id => !!(ex(id) && ex(id).time); // durée en secondes au lieu de répétitions
const isAssist = id => !!(ex(id) && ex(id).assist); // charge = aide de la machine (moins = plus dur)
const exName = (id, it) => (ex(id) ? ex(id).n : (it && it.n) || "Exercice");
const kgL = (kg, id) => (isAssist(id) ? `aide ${num(kg)}\u00a0kg` : kgf(kg));
const repL = (r, id) => (isTime(id) ? `${r}\u00a0s` : `${r}`);
const zoneShort = e => (grp(e.g).z.length > 1 ? ZONES[e.z][0].toLowerCase() : "");
const dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const dateF = t => cap(new Date(t).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }));
function rel(t) {
  const n = Math.round((dayStart(Date.now()) - dayStart(t)) / DAY);
  if (n <= 0) return "aujourd'hui";
  if (n === 1) return "hier";
  if (n < 7) return `il y a ${n} jours`;
  return "le " + new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}
// séries d'un exercice : « 60 kg × 10 · 9 · 8 », « 45 s · 40 s » (gainage), « aide 25 kg × 8 · 7 »
function fmtSets(sets, id) {
  if (!sets.length) return "";
  const t = isTime(id), r = s => repL(s.reps, id);
  if (sets.every(s => s.kg === sets[0].kg)) return t && !sets[0].kg ? sets.map(r).join(" · ") : `${kgL(sets[0].kg, id)} × ${sets.map(r).join(" · ")}`;
  return sets.map(s => `${kgL(s.kg, id)} × ${r(s)}`).join(" · ");
}
// meilleure série : la plus lourde, ou la moins assistée
const topSet = (sets, id) => sets.reduce((a, b) => (isAssist(id) ? b.kg < a.kg : b.kg > a.kg) ? b : a);
const fr = h => h.replace(/ ([:;!?»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
// tonnage : charges × répétitions, sans les exercices assistés ni ceux en durée
const vol = items => items.reduce((a, i) => a + (isAssist(i.ex) || isTime(i.ex) ? 0 : i.sets.reduce((b, s) => b + s.kg * s.reps, 0)), 0);
const planTxt = x => `${x.sets} × ${repL(x.reps, x.ex)}${x.kg ? " · " + kgL(x.kg, x.ex) : ""}`;

const P = d => `<svg viewBox="0 0 24 24" class="i" aria-hidden="true"><path d="${d}"/></svg>`;
// roue dentée à 8 dents (icône des paramètres)
function gearPath() {
  const pts = [], at = (r, t) => `${(12 + r * Math.cos(t)).toFixed(2)} ${(12 + r * Math.sin(t)).toFixed(2)}`;
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; pts.push(at(7.1, a - 0.34), at(9.9, a - 0.2), at(9.9, a + 0.2), at(7.1, a + 0.34)); }
  return `M${pts.join("L")}ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0`;
}
const IC = {
  gear: P(gearPath()),
  angle: P("M4 20h16M4 20 15 6M11 20A7 7 0 0 0 8.3 14.5"),
  find: P("M17.5 11a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM16 16l4.5 4.5"),
  back: P("M15 5 8 12l7 7"),
  star: P("M12 3.5 14.6 9l6 .6-4.5 4 1.3 5.9L12 16.6l-5.4 2.9 1.3-5.9-4.5-4 6-.6z"),
  home: P("M4 11l8-7 8 7v9h-5.5v-6h-5v6H4z"),
  dumb: P("M7.2 6.5h1.1a1.2 1.2 0 0 1 1.2 1.2v8.6a1.2 1.2 0 0 1-1.2 1.2H7.2A1.2 1.2 0 0 1 6 16.3V7.7a1.2 1.2 0 0 1 1.2-1.2ZM15.7 6.5h1.1A1.2 1.2 0 0 1 18 7.7v8.6a1.2 1.2 0 0 1-1.2 1.2h-1.1a1.2 1.2 0 0 1-1.2-1.2V7.7a1.2 1.2 0 0 1 1.2-1.2ZM2.5 12H6M9.5 12h5M18 12h3.5"),
  list: P("M6 4h12a2 2 0 0 1 2 2v2.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM6 13.5h12a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2.5a2 2 0 0 1 2-2Z"),
  hist: P("M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0ZM12 7v5.2l3.5 2"),
  chev: P("m9 6 6 6-6 6"),
  save: P("M12 4v11m-5-5 5 5 5-5M5 20h14"),
  load: P("M12 20V9m-5 5 5-5 5 5M5 4h14"),
  play: P("M8 5.5v13l10.5-6.5z"),
  pause: P("M9 5.5v13M15 5.5v13"),
  up: P("m6 14 6-6 6 6"),
  down: P("m6 10 6 6 6-6"),
  x: P("M6 6l12 12M18 6 6 18"),
  plus: P("M12 5v14M5 12h14"),
  minus: P("M5 12h14"),
  check: P("m5 12 5 5 9-10")
};

// ---------- état ----------
let S = null;
// filtres d'une liste d'exercices ; auto : le muscle a été présélectionné par l'appli, une recherche l'enlève
const noF = (g = "") => ({ q: "", g, z: "", eq: "", fav: false, all: false, auto: !!g });
// f : filtres de la page Exercices ; pick : choix d'un exercice, avec ses filtres fp, pour la séance en cours ("live"),
// pour une séance en édition ("tpl") ou à la place de l'exercice swap d'une séance passée ("hist")
const U = { v: "home", tab: "home", back: [], sc: {}, f: noF(), fp: noF(), tq: "", tg: "", pick: null, id: null, draft: null, open: null, kg: 20, reps: 10, pf: null, p0: "", edit: false, fc: "new", fn: "", rgId: null, swap: null };
const flt = () => (U.pick ? U.fp : U.f);
let undoFn = null;

// Données de l'appli (version 3) :
// favs : ids d'exercices ; tpls : séances enregistrées { id, name, items: [{ ex, sets, reps, kg }] } ;
// hist : séances terminées, la plus récente d'abord : { id, at (début), end, dur (s), tpl, name,
//   items: [{ ex, n, g, pos, plan, sets: [{ kg, reps (secondes si l'exercice est en durée), at, rest (s) }] }] } ;
// live : séance en cours ; gym : off (matériel absent), rg (réglages par exercice) ; rest : récup visée (s).
const fresh = () => ({ v: 3, since: Date.now(), favs: [], tpls: [], hist: [], live: null, rest: 90, gym: { off: {}, rg: {} }, ui: { tech: false }, saved: null });
// réglages d'exemple du prototype, à ne pas reprendre
const PROTO_RG = { "pec-deck": "4|2", "tirage-vertical": "cran 3|large", "di-halteres": "30°", "presse": "cran 2|milieu, largeur de hanches", "squat": "trou 8" };
function fromProto(o) {
  const s = fresh();
  if (!o || typeof o !== "object") return s;
  if (o.gym && o.gym.off) for (const q of Object.keys(o.gym.off)) if (EQ[q]) s.gym.off[q] = true;
  if (o.gym && o.gym.rg) for (const [id, r] of Object.entries(o.gym.rg)) if (ex(id) && r && Object.values(r).join("|") !== PROTO_RG[id]) s.gym.rg[id] = r;
  if (o.rest >= 15 && o.rest <= 600) s.rest = o.rest;
  return s;
}
// complète et assainit des données chargées ou importées ; null si ce ne sont pas des données de l'appli
function migrate(s) {
  if (!s || typeof s !== "object" || s.v !== 3) return null;
  const d = fresh();
  for (const k of Object.keys(d)) if (s[k] == null) s[k] = d[k];
  for (const k of ["favs", "tpls", "hist"]) if (!Array.isArray(s[k])) s[k] = [];
  s.gym = { off: { ...(s.gym && s.gym.off) }, rg: { ...(s.gym && s.gym.rg) } };
  s.ui = { ...d.ui, ...s.ui };
  s.favs = s.favs.filter(id => ex(id));
  s.tpls = s.tpls.filter(t => t && t.id && Array.isArray(t.items)).map(t => ({ ...t, items: t.items.filter(x => ex(x.ex)) }));
  s.hist = s.hist.filter(h => h && Array.isArray(h.items));
  if (s.live && !Array.isArray(s.live.items)) s.live = null;
  if (s.live) { s.live.items = s.live.items.filter(x => ex(x.ex)); s.live.i = Math.max(0, Math.min(s.live.i || 0, s.live.items.length - 1)); }
  return s;
}

let saveT = null;
function flush() { clearTimeout(saveT); saveT = null; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* stockage indisponible : l'appli marche en mémoire */ } }
function save() { clearTimeout(saveT); saveT = setTimeout(flush, 200); }
function load() {
  try {
    const s = migrate(JSON.parse(localStorage.getItem(KEY)));
    if (s) return s;
    const o = localStorage.getItem(OLD_KEY);
    if (o) { const n = fromProto(JSON.parse(o)); localStorage.setItem(KEY, JSON.stringify(n)); localStorage.removeItem(OLD_KEY); return n; }
  } catch (e) { /* données illisibles ou stockage indisponible */ }
  return null;
}

// ---------- matériel de la salle et réglages ----------
const has = q => !S.gym.off[q];
const needOk = n => (Array.isArray(n) ? n.some(has) : has(n));
const avail = e => e.need.every(needOk);
const missing = e => e.need.filter(n => !needOk(n));
// nom du matériel ; pour « l'un ou l'autre », on garde celui présent dans la salle
function needName(n, short) {
  const k = short ? "s" : "n";
  if (!Array.isArray(n)) return EQ[n][k];
  const ok = n.filter(has);
  return (ok.length ? ok : n).map((q, i) => (i ? lc(EQ[q][k]) : EQ[q][k])).join(" ou ");
}
const eqShort = e => (e.need.length ? e.need.map(n => needName(n, true)).join(", ") + (e.bw ? ", poids du corps" : "") : "Poids du corps");
const kindsOf = e => new Set([...e.need.flat().flatMap(q => EQ[q].k), ...(e.bw ? ["Poids du corps"] : [])]);
const rgFields = e => [...e.rg, "note"];
function rgText(id) {
  const r = S.gym.rg[id], e = ex(id);
  if (!r) return "";
  return [...e.rg.filter(f => r[f]).map(f => `${REGLAGES[f][1]} ${r[f]}`), ...(r.note ? [r.note] : [])].join(" · ");
}

// ---------- historique ----------
// exercice tel qu'il est gardé dans une séance terminée ; setPos lui donne ensuite son rang
const histItem = (id, plan, sets) => { const e = ex(id); return { ex: id, n: e.n, g: e.g, pos: 0, plan, sets, ...(e.time && { unit: "s" }), ...(e.assist && { assist: true }) }; };
// rang de chaque exercice parmi ceux du même groupe musculaire, dans l'ordre de la séance
function setPos(items) { const cnt = {}; for (const i of items) { const g = (ex(i.ex) || i).g; i.pos = cnt[g] = (cnt[g] || 0) + 1; } return items; }
function usual(id, pos) {
  for (const h of S.hist) for (const it of h.items) if (it.ex === id && it.pos === pos && it.sets.length) return { ...it, at: h.at };
  return null;
}
function lastOf(id) {
  for (const h of S.hist) for (const it of h.items) if (it.ex === id && it.sets.length) return { ...it, at: h.at };
  return null;
}
// dernière fois à chaque position (1er, 2e… exercice du groupe musculaire)
function byPos(id) {
  const m = new Map();
  for (const h of S.hist) for (const it of h.items) if (it.ex === id && it.sets.length) {
    const r = m.get(it.pos);
    if (r) r.n++; else m.set(it.pos, { pos: it.pos, sets: it.sets, at: h.at, n: 1 });
  }
  return [...m.values()].sort((a, b) => a.pos - b.pos);
}
// valeurs prévues pour un exercice ajouté à une séance enregistrée, à la position pos
function tplItem(id, pos) {
  const u = usual(id, pos), l = u || lastOf(id), t = l && topSet(l.sets, id);
  return { ex: id, sets: u ? u.sets.length : 3, reps: t ? t.reps : isTime(id) ? 30 : 10, kg: t ? t.kg : isBW(id) || isTime(id) ? 0 : 20 };
}
// mêmes exercices, dans le même ordre
const sameEx = (a, b) => a.map(x => x.ex).join() === b.map(x => x.ex).join();
const samePos = (items, g) => items.filter(x => ex(x.ex).g === g).length + 1;
const lastDone = id => (S.hist.find(h => h.tpl === id) || {}).at || null;
function nextTpl() {
  let best = null, bt = Infinity;
  for (const t of S.tpls) { const l = lastDone(t.id) || 0; if (l < bt) { bt = l; best = t; } }
  return best;
}
function zonesOf(items) {
  const on = new Set(), sec = new Set();
  for (const x of items) { const e = ex(x.ex); on.add(e.z); e.s.forEach(z => sec.add(z)); }
  return [[...on], [...sec].filter(z => !on.has(z))];
}
const groupsOf = items => cap([...new Set(items.map(x => grp(ex(x.ex).g).n.toLowerCase()))].join(", "));
const estMin = T => Math.max(10, Math.round(T.items.reduce((a, x) => a + x.sets * (45 + S.rest), 0) / 300) * 5);

// ---------- séance en cours ----------
function startLive(tplId, ids) {
  const T = S.tpls.find(t => t.id === tplId);
  S.live = {
    start: Date.now(), tpl: T ? T.id : null, name: T ? T.name : "Séance libre", i: 0, rest: null,
    items: T ? T.items.map(x => ({ u: uid(), ex: x.ex, t: { sets: x.sets, reps: x.reps, kg: x.kg }, sets: [] }))
      : (ids || []).map(id => ({ u: uid(), ex: id, t: null, sets: [] }))
  };
  U.pf = null; U.edit = false;
  save();
}
// rang de l'exercice k parmi les exercices du même groupe (ordre réel de réalisation)
function posOf(k) {
  const L = S.live, it = L.items[k], g = ex(it.ex).g;
  const started = L.items.filter(x => ex(x.ex).g === g && x.sets.length).sort((a, b) => a.sets[0].at - b.sets[0].at);
  return it.sets.length ? started.indexOf(it) + 1 : started.length + 1;
}
// position que prendrait un exercice ajouté maintenant (séance en cours ou séance en édition)
function pickPos(e) {
  if (U.pick === "tpl" && U.draft) return samePos(U.draft.items, e.g);
  if (S.live) return S.live.items.filter(x => x.sets.length && ex(x.ex).g === e.g).length + 1;
  return 1;
}
const doneItems = () => S.live.items.filter(x => x.sets.length).sort((a, b) => a.sets[0].at - b.sets[0].at);
function prep() {
  const L = S.live, it = L.items[L.i];
  if (!it) return;
  const n = it.sets.length, pos = posOf(L.i), key = `${it.u}:${n}:${pos}`;
  if (U.pf === key) return;
  U.pf = key;
  const u = usual(it.ex, pos), l = lastOf(it.ex);
  const src = (n && it.sets[n - 1]) || (u && u.sets[0]) || (it.t && { kg: it.t.kg, reps: it.t.reps }) || (l && l.sets[0]) || { kg: isBW(it.ex) || isTime(it.ex) ? 0 : 20, reps: isTime(it.ex) ? 30 : 10 };
  U.kg = src.kg; U.reps = src.reps; U.p0 = `${src.kg}:${src.reps}`;
}
// l'historique a changé pendant une séance : la saisie pré-remplie est refaite, sauf si elle a été modifiée à la main
function reprep() { if (`${pnum(U.kg)}:${pnum(U.reps)}` === U.p0) U.pf = null; }
function addToLive(id) {
  if (!S.live) startLive(null, []);
  const L = S.live, j = L.items.findIndex(x => x.ex === id);
  if (j >= 0 && L.items[j].sets.length) { L.i = j; return; }
  let item = { u: uid(), ex: id, t: null, sets: [] };
  if (j >= 0) { item = L.items.splice(j, 1)[0]; if (j < L.i) L.i--; }
  const cur = L.items[L.i];
  const at = !cur ? L.items.length : cur.sets.length ? L.i + 1 : L.i;
  L.items.splice(at, 0, item);
  L.i = at;
  U.pf = null;
}
function endRest() {
  const L = S.live;
  if (!L || !L.rest) return;
  const it = L.items.find(x => x.u === L.rest.uid), set = it && it.sets[L.rest.s];
  if (set) set.rest = Math.round((Date.now() - L.rest.at) / 1000);
  L.rest = null;
}
// groupe du dernier exercice fait, sinon de l'exercice affiché : c'est lui que l'on continue
function liveGroup() {
  const L = S.live, end = x => x.sets[x.sets.length - 1].at;
  const it = doneItems().sort((a, b) => end(b) - end(a))[0] || L.items[L.i];
  return it ? ex(it.ex).g : "";
}
// classe des exercices pour la séance en cours : favoris, zones pas encore faites, exercices déjà pratiqués, puis le reste ;
// ceux qui sont déjà dans la séance (it) viennent à la fin
function suggest(list) {
  const done = doneItems().map(x => ex(x.ex));
  return list.map(e => {
    const it = S.live.items.find(x => x.ex === e.id), fav = S.favs.includes(e.id), pos = pickPos(e);
    const newZ = done.some(d => d.g === e.g) && !done.some(d => d.g === e.g && d.z === e.z);
    const u = usual(e.id, pos), l = u ? null : lastOf(e.id);
    return { e, it, fav, newZ, u, l, pos, sc: (it ? -1000 : 0) + (fav ? 100 : 0) + (newZ ? 10 : 0) + (u ? 4 : l ? 2 : 0) };
  }).sort((a, b) => b.sc - a.sc);
}
const liveClock = () => `${Math.floor((Date.now() - S.live.start) / 60000)} min`;
const barText = () => (S.live.rest ? `Récup ${mmss((Date.now() - S.live.rest.at) / 1000)} · ${liveClock()}` : `En cours · ${liveClock()}`);

// ---------- briques visuelles : une couleur par muscle, une barre chargée par séance ----------
const col = g => `--c:var(--${grp(g) ? g : "neutre"})`;
const gOf = i => (ex(i.ex) || i).g; // i : exercice d'une séance (l'exercice peut avoir disparu de la base)
const FIG = typeof FIGS === "object" ? FIGS : {};
// personnage 3D détouré (fig/, écrit par tools/vignettes.mjs) ; la silhouette le remplace si l'image manque
function pic(id, big, cls = "") {
  const d = FIG[id], e = ex(id);
  if (!d) return e ? body([e.z], e.s, SIDE[e.z], cls) : "";
  const k = big ? 1 : 216 / Math.max(...d);
  return `<img class="pic ${cls}" data-vt="fig" src="fig/${big ? "" : "p-"}${id}.webp" width="${Math.round(d[0] * k)}" height="${Math.round(d[1] * k)}" alt="" decoding="async"${big ? "" : ' loading="lazy"'} draggable="false">`;
}
// mannequin 3D de face et de dos : zone ciblée en couleur franche, muscles secondaires en plus clair
function corps(e) {
  const vue = n => `<span><img src="muscles/corps-${n}.webp" width="268" height="520" alt="" draggable="false">${[[e.z, ""], ...e.s.map(z => [z, "sec"])].filter(([z]) => MUSCLES[n].includes(z)).map(([z, c]) => `<i class="${c}" style="--m:url(muscles/${n}-${z}.webp)"></i>`).join("")}</span>`;
  return `<div class="corps" role="img" aria-label="${esc("Zone ciblée : " + ZONES[e.z][1])}">${vue("face")}${vue("dos")}</div>`;
}
const thumb = id => `<span class="th" style="${col(gOf({ ex: id }))}">${pic(id)}</span>`;
// grande figure posée au bord du champ de couleur ; wide : exercice allongé
const cutout = id => `<div class="cut${FIG[id] && FIG[id][0] > FIG[id][1] * 1.12 ? " wide" : ""}">${pic(id, true)}</div>`;
const PLH = [16, 24, 32, 42, 52, 60];
const plH = n => PLH[Math.min(5, Math.max(0, n))];
// barre chargée : un disque par exercice, couleur = muscle, hauteur = nombre de séries ; done : false = à faire (contour)
function plates(items, { k = 1, w = 15, max = 330, cls = "" } = {}) {
  const wd = Math.max(5, Math.min(w, Math.floor((max - 46) / Math.max(1, items.length)) - 4));
  return `<span class="brl ${cls}" data-vt="bar" aria-hidden="true" style="--h:${Math.round(60 * k)}px;--w:${wd}px">${items.map((x, n) => `<i class="pl${x.done === false ? " todo" : ""}" style="${col(gOf(x))};height:${Math.round(plH(x.n) * k)}px;--n:${n}"></i>`).join("")}</span>`;
}
const tplBar = (items, o) => plates(items.map(x => ({ ex: x.ex, n: x.sets })), o);
const doneBar = (items, o) => plates(items.map(x => ({ ex: x.ex, g: x.g, n: x.sets.length })), o);
const dot = i => `<i class="dot" style="${col(gOf(i))}"></i>`;
// exercice qui illustre une séance : le mieux cadré parmi ceux du premier muscle
function coverOf(items) {
  const g = items.length ? ex(items[0].ex).g : "", same = items.filter(x => ex(x.ex).g === g).map(x => x.ex);
  return same.find(id => FIG[id] && FIG[id][1] / FIG[id][0] > 0.8 && FIG[id][1] / FIG[id][0] < 1.5) || same[0];
}
// muscle dont la page prend la couleur (barre d'état du téléphone comprise) ; vide : fond clair
function pageG() {
  const L = S.live;
  if (U.v === "home") { const nt = L ? null : nextTpl(), it = L ? L.items[L.i] : nt && nt.items[0]; return it ? ex(it.ex).g : L ? "neutre" : "epaules"; }
  if (U.v === "live" && !U.edit) return L.items[L.i] ? ex(L.items[L.i].ex).g : "";
  return U.v === "fiche" ? ex(U.id).g : "";
}

// ---------- vues ----------
const chip = (a, id, label, on, icon) => `<button class="chip" data-a="${a}" data-id="${esc(id)}" aria-pressed="${on}">${icon || ""}${esc(label)}</button>`;
const favBtn = id => `<button class="ico star" data-a="fav" data-id="${id}" aria-pressed="${S.favs.includes(id)}" aria-label="Favori">${IC.star}</button>`;
const backBtn = (label = "Retour") => `<button class="ico" data-a="back" aria-label="${label}">${IC.back}</button>`;
const titleBar = (t, right = "") => `<header class="top bar">${backBtn()}<h1 class="sm">${t}</h1>${right}</header>`;
const searchBox = (id, ph, v, label) => `<label class="find">${IC.find}<input id="${id}" type="search" placeholder="${ph}" value="${esc(v)}" autocomplete="off" enterkeyhint="search" aria-label="${label}"></label>`;
const tplRow = t => {
  const last = lastDone(t.id);
  return `<li class="row ses" data-key="t-${esc(t.id)}" data-row="${esc(t.id)}"><button class="grow left" data-a="tpl" data-id="${esc(t.id)}"><b>${esc(t.name)}</b><span class="mut">${esc(groupsOf(t.items)) || "Aucun exercice"}</span><span class="mut">${plural(t.items.length, "exercice")}${last ? `, ${rel(last)}` : ""}</span>${tplBar(t.items, { k: 0.72, w: 14, max: 220 })}</button><button class="btn" data-a="start" data-id="${esc(t.id)}" aria-label="Démarrer ${esc(t.name)}">Démarrer</button></li>`;
};

function vHome() {
  const L = S.live, nt = L ? null : nextTpl();
  const free = '<button class="btn big" data-a="free">Séance libre</button>';
  const head = `<header class="top home"><div class="tx"><h1>Appli Sport</h1><p>${esc(cap(new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })))}</p></div><button class="ico gear" data-a="settings" aria-label="Paramètres">${IC.gear}</button></header>`;
  const hero = (t, p, id, inner) => `<section class="hero" style="${col(pageG())}"><div class="field">${head}<div class="h-txt"><h2${t.length > 16 ? ' class="long"' : ""}>${esc(t)}</h2><p>${p}</p></div>${id ? cutout(id) : ""}</div><div class="sheet">${inner}</div></section>`;
  let h;
  if (L) {
    const done = L.items.filter(x => x.sets.length).length, it = L.items[L.i];
    h = hero(L.name, `Séance en cours<br>depuis ${liveClock()}`, it ? it.ex : null,
      `${L.items.length ? `<div class="barl">${plates(L.items.map(x => ({ ex: x.ex, n: planned(x), done: !!x.sets.length })), { w: 19, max: 200 })}<span class="mut">${done} exercice${done > 1 ? "s" : ""} fait${done > 1 ? "s" : ""}<br>sur ${L.items.length}</span></div>` : ""}
      ${it ? `<p class="now">${dot(it)}<b>${esc(ex(it.ex).n)}</b></p>` : ""}<div class="h-acts one"><button class="btn big pri" data-a="resume">Reprendre la séance</button></div>`);
  } else if (nt) {
    const last = lastDone(nt.id);
    h = hero(nt.name, `Séance conseillée${last ? `<br>faite ${rel(last)}` : ""}`, nt.items.length ? coverOf(nt.items) : null,
      `<div class="barl">${tplBar(nt.items, { w: 19, max: 230 })}<span class="mut">${plural(nt.items.length, "exercice")}<br>environ ${estMin(nt)} min</span></div>
      <ol class="h-list">${nt.items.map(x => `<li>${dot(x)}<span>${esc(ex(x.ex).n)}</span><b>${planTxt(x)}</b></li>`).join("")}</ol>
      <div class="h-acts"><button class="btn big pri" data-a="start" data-id="${esc(nt.id)}">Démarrer</button>${free}</div>`);
  } else {
    h = hero("Créez votre première séance", "", "elev-lat", `<p class="lead">Choisissez vos exercices à l'avance, ou lancez une séance libre et enregistrez-la à la fin.</p>
      <div class="h-acts one"><button class="btn big pri" data-a="newtpl">Créer une séance</button>${free}</div>`).replace('class="field"', 'class="field first"');
  }
  const others = S.tpls.filter(t => t !== nt);
  if (others.length) h += `<h2 class="sec-t">${nt ? "Autres séances" : "Mes séances"}</h2><ul class="list">${others.map(tplRow).join("")}</ul>`;
  const lh = S.hist[0];
  if (lh) h += `<h2 class="sec-t">Dernière séance</h2><ul class="list">${histRow(lh, false)}</ul>`;
  return h;
}

// recherche : tous les mots doivent être trouvés, dans n'importe quel ordre, sans tenir compte des accents ni du pluriel
function matches(e) {
  const { q, g, z, eq, fav } = flt(), w = norm(q).split(/\s+/).filter(Boolean).map(x => (x.length > 3 ? x.replace(/s$/, "") : x));
  if ((g && e.g !== g) || (z && e.z !== z) || (eq && !kindsOf(e).has(eq)) || (fav && !S.favs.includes(e.id))) return false;
  const t = w.length ? norm(`${e.n} ${grp(e.g).n} ${ZONES[e.z][1]} ${e.need.flat().map(q => EQ[q].n).join(" ")} ${[...kindsOf(e)].join(" ")}`) : "";
  return w.every(x => t.includes(x));
}
const filtered = () => EXERCISES.filter(e => matches(e) && (flt().all || avail(e)));
// nom suivi de l'étoile des favoris, qui ne passe jamais seule à la ligne
const nm = n => esc(n).replace("vis-à-vis", '<span class="nw">vis-à-vis</span>');
function favName(n) {
  const i = n.lastIndexOf(" ") + 1;
  return `${nm(n.slice(0, i))}<span class="fv">${esc(n.slice(i))} <span role="img" aria-label="Favori">${IC.star}</span></span>`;
}
// s : suggestion pendant la séance (voir suggest) ; k : rang dans la liste, pour l'arrivée en cascade
function exRow(e, k, s) {
  const zs = zoneShort(e), ok = avail(e), line = (a, b) => `<span class="ph">${a}${b ? ` <b>${b}</b>` : ""}</span>`;
  let extra = "";
  if (s) {
    extra = (s.newZ && !s.it && zs ? `<span class="ph new">${esc(cap(zs))} : pas encore fait</span>` : "")
      + (s.it ? line(`Déjà dans la séance${s.it.sets.length ? " :" : ""}`, fmtSets(s.it.sets, e.id))
        : s.u ? line(`${cap(rel(s.u.at))}, même position :`, fmtSets(s.u.sets, e.id))
        : s.l ? line(`${cap(rel(s.l.at))}, en ${ordF(s.l.pos)} position :`, fmtSets(s.l.sets, e.id)) : "");
  } else if (U.pick && U.pick !== "hist") {
    const pos = pickPos(e), u = usual(e.id, pos);
    extra = u ? line(`En ${ordF(pos)} position :`, fmtSets(u.sets, e.id)) : line(`Jamais fait en ${ordF(pos)} position`);
  }
  if (!ok) extra += '<span class="ph new">Pas dans ma salle</span>';
  return `<li class="row exr${ok ? "" : " dim"}" data-row="${e.id}" style="--n:${Math.min(k, 9)}"><button class="grow left exb" data-a="fiche" data-id="${e.id}">${thumb(e.id)}<span class="tx"><b>${s && s.fav ? favName(e.n) : nm(e.n)}</b><span class="mut">${esc(grp(e.g).n)}${zs ? ", " + esc(zs) : ""}</span>${extra || `<span class="mut">${esc(eqShort(e))}</span>`}</span></button>${isSwapped(e.id) ? '<span class="tag">Actuel</span>' : U.pick ? `<button class="btn pri add" data-a="pickadd" data-id="${e.id}">${U.pick === "hist" ? "Choisir" : s && s.it ? "Y aller" : "Ajouter"}</button>` : favBtn(e.id)}</li>`;
}
function fillLib() {
  const ul = $("#exlist");
  if (!ul) return;
  const all = flt().all, list = filtered(), hid = all ? 0 : EXERCISES.filter(e => matches(e) && !avail(e)).length, off = EXERCISES.some(e => !avail(e));
  $("#excount").textContent = !list.length ? "" : U.pick === "live" && list.length > 1 ? `Suggestions d'abord (${list.length})` : plural(list.length, "exercice");
  const rows = U.pick === "live" ? suggest(list).map((s, k) => exRow(s.e, k, s)) : (U.pick === "hist" ? nearFirst(list) : list).map((e, k) => exRow(e, k));
  ul.innerHTML = fr(rows.join("") || '<li class="mut none">Aucun exercice ne correspond. Essayez un autre filtre.</li>');
  $("#exhid").innerHTML = fr(hid ? `${plural(hid, "exercice")} masqué${hid > 1 ? "s" : ""} : matériel absent de votre salle. <button class="link" data-a="fall">Afficher</button>`
    : all && off ? `Les exercices impossibles dans votre salle sont affichés. <button class="link" data-a="fall">Les masquer</button>` : "");
}
const zoneChips = () => {
  const f = flt(), g = f.g && grp(f.g);
  return g && g.z.length > 1 ? `<div class="chips" role="group" aria-label="Zone du muscle">${chip("fz", "", "Toutes les zones", !f.z)}${g.z.map(z => chip("fz", z, ZONES[z][0], f.z === z)).join("")}</div>` : "";
};
const kitChips = () => `<div class="chips" role="group" aria-label="Matériel et favoris">${chip("favf", "", "Favoris", flt().fav, IC.star)}${FILTERS.map(x => chip("fe", x, x, flt().eq === x)).join("")}</div>`;
// met à jour les filtres sans redessiner la page : les tuiles et la liste s'animent
function refilter() {
  const f = flt();
  for (const b of document.querySelectorAll(".mus button")) b.setAttribute("aria-pressed", b.dataset.id === f.g);
  const z = $("#fz"), html = fr(zoneChips()), sc = $("#fe .chips").scrollLeft;
  if (z.innerHTML !== html) z.innerHTML = html;
  $("#fe").innerHTML = kitChips(); $("#fe .chips").scrollLeft = sc;
  $("#fall").classList.toggle("off", !f.g);
  fillLib(); pulse("#exlist", "cascade");
}
// recherche, filtres et liste (remplie par fillLib)
const exBrowser = () => `<div class="filters">
    ${searchBox("q", "Rechercher : développé, poulie…", flt().q, "Rechercher un exercice")}
    <div class="mus" role="group" aria-label="Muscle ciblé">${GROUPS.map(g => `<button data-a="fg" data-id="${g.id}" style="${col(g.id)}" aria-pressed="${flt().g === g.id}"><i><img src="muscles/${g.id}.webp" width="235" height="264" alt="" draggable="false"></i><span>${g.id === "ischios" ? "Ischios" : g.n}</span></button>`).join("")}</div>
    <div id="fz">${zoneChips()}</div><div id="fe">${kitChips()}</div>
  </div><div class="cnt"><p class="mut" id="excount"></p><button class="link${flt().g ? "" : " off"}" id="fall" data-a="fg" data-id="">Tous les muscles</button></div><ul class="list" id="exlist"></ul><p class="note" id="exhid"></p>`;
function vLib() {
  const head = U.pick === "hist" ? titleBar("Choisir le bon exercice") + `<p class="mut intro">${swapNote()}</p>`
    : U.pick ? titleBar("Choisir un exercice") : `<header class="top"><h1>Exercices</h1></header>`;
  return head + exBrowser();
}

function vFiche() {
  const e = ex(U.id), g = grp(e.g), L = S.live, rs = rgText(e.id), miss = missing(e), ps = byPos(e.id), mine = [];
  for (const h of S.hist) for (const it of h.items) if (it.ex === e.id && mine.length < 4) mine.push({ ...it, at: h.at });
  // rang de l'exercice dans la séance en cours s'il y est déjà (affiché, ou retrouvé dans le choix), et sa position
  const k = !L || (U.pick && U.pick !== "live") ? -1 : U.pick ? L.items.findIndex(x => x.ex === e.id) : L.items[L.i] && L.items[L.i].ex === e.id ? L.i : -1;
  const sw = U.pick === "hist", pp = k >= 0 ? posOf(k) : U.pick && !sw ? pickPos(e) : 0;
  // la 3D arrive juste après le premier affichage : en attendant, l'image du personnage ; l'animation 2D si la 3D est impossible
  const d3 = has3D(e.id), wait = !d3 && v3state < 2 && FIG[e.id], d2 = !d3 && !wait && window.Anim && Anim.has(e.id), on = d3 ? View3D.playing() : d2 && Anim.playing();
  const tech = (d3 ? View3D.legendItems(e.id).length : d2 && Anim.hasTech(e.id)) ? `<button class="techb" id="atech" data-a="atech" aria-pressed="${!!S.ui.tech}" aria-controls="anim-leg">${IC.angle}<span>Données techniques</span><i class="sw"></i></button><ol class="tech" id="anim-leg" aria-label="Données techniques du mouvement" hidden></ol>` : "";
  const playB = d3 || d2 ? `<button class="ico play" id="aplay" data-a="aplay" aria-label="${on ? "Mettre l'animation en pause" : "Lancer l'animation"}">${on ? IC.pause : IC.play}</button>` : "";
  const stage = `<figure class="field stage${d3 || wait ? "" : " flat"}">${FIG[e.id] && !d2 ? `<div class="poster">${pic(e.id, true)}</div>` : ""}
    ${d3 ? `<div id="anim-3d" role="img" aria-label="${esc("Personnage en 3D : " + e.n + ". Glissez pour tourner autour.")}"></div>` : d2 ? `<svg id="anim-svg" viewBox="0 0 200 160" data-a="aplay" role="img" aria-label="${esc("Animation du mouvement : " + e.n)}"></svg>` : ""}
    ${playB}</figure>`;
  const eq = e.need.map(n => `<span${needOk(n) ? "" : ' class="off"'}>${esc(needName(n))}${needOk(n) ? "" : " : absent de ma salle"}</span>`).join("")
    + (e.bw ? `<span>${e.need.length ? "Poids du corps" : "Aucun : poids du corps"}</span>` : "");
  const rg = (rs ? `<span>${esc(rs)}</span>` : `<span class="mut">${e.rg.length ? "À noter : " + esc(e.rg.map(f => REGLAGES[f][1].toLowerCase()).join(", ")) : "Rien de noté"}</span>`)
    + `<button class="link" data-a="rgedit" data-id="${e.id}">${rs ? "Modifier" : "Noter mes réglages"}</button>`;
  const pu = U.pick && usual(e.id, pp);
  const call = sw ? `<p class="callout">${isSwapped(e.id) ? "C'est l'exercice actuellement noté dans cette séance." : swapNote()}</p>`
    : U.pick && k >= 0 ? `<p class="callout">Déjà dans la séance${L.items[k].sets.length ? ` : <b>${fmtSets(L.items[k].sets, e.id)}</b>` : ""}.</p>`
    : U.pick ? `<p class="callout">Ajouté maintenant, ce serait le ${ord(pp)} exercice pour ${esc(g.a)}. ${pu ? `Dernière fois à cette position (${rel(pu.at)}) : <b>${fmtSets(pu.sets, e.id)}</b>.` : "Jamais fait à cette position."}</p>` : "";
  const acts = isSwapped(e.id) ? "" : sw ? `<button class="btn big pri" data-a="pickadd" data-id="${e.id}">Choisir cet exercice</button>`
    : U.pick ? `<button class="btn big pri" data-a="pickadd" data-id="${e.id}">${U.pick === "tpl" ? "Ajouter à la séance" : k >= 0 ? "Aller à cet exercice" : "Ajouter à ma séance en cours"}</button>`
    : `<button class="btn big pri" data-a="${L ? "addlive" : "freewith"}" data-id="${e.id}">${L ? "Faire maintenant" : "Démarrer avec cet exercice"}</button><button class="btn bare" data-a="totpl" data-id="${e.id}">Ajouter à une séance enregistrée</button>`;
  return `<div class="page pf" style="${col(e.g)}"><header class="top bar">${backBtn()}<span class="ht" aria-hidden="true">${esc(e.n)}</span>${favBtn(e.id)}</header>${stage}
  <div class="sheet"><h1 class="big">${esc(e.n)}</h1><p class="lead">${esc(e.d)}</p>${call}${tech}
  <dl class="facts"><dt>Muscle</dt><dd>${esc(g.n)}${zoneShort(e) ? ", " + esc(zoneShort(e)) : ""}</dd><dt>Matériel</dt><dd>${eq}</dd><dt>Réglages</dt><dd>${rg}</dd></dl>
  ${miss.length ? `<p class="warn">Ce matériel n'est pas coché dans votre salle : l'exercice ne vous est pas proposé. <button class="link" data-a="gym">Modifier ma salle</button></p>` : ""}
  <h2 class="mt">${isTime(e.id) ? "Mes durées selon la position" : "Mes charges selon la position"}</h2>
  <p class="mut intro">Rang de l'exercice parmi ceux pour ${esc(g.a)} dans la séance.</p>
  ${ps.length ? `<ul class="pos">${ps.map((p, n) => `<li${p.pos === pp ? ' class="cur"' : ""}><span class="pn"><i style="--s:${Math.max(44, 74 - 12 * n)}px">${ord(p.pos)}</i></span><span class="tx"><b>${fmtSets(p.sets, e.id)}</b><span class="mut">${cap(rel(p.at))}, ${p.n} fois à cette position${p.pos === pp ? (k >= 0 ? " (position actuelle)" : " (position si vous l'ajoutez)") : ""}</span></span></li>`).join("")}</ul>` : `<p class="mut">Pas encore fait : vos ${isTime(e.id) ? "durées" : "charges"} apparaîtront ici après la première séance.</p>`}
  <h2 class="mt">Muscles travaillés</h2>
  <div class="duo" style="--f:var(--${e.g}-fort)"><div class="fig">${corps(e)}<div class="cap"><span>Face</span><span>Dos</span></div></div>
    <div class="zl"><p class="mut key">Zone ciblée</p><p><b>${esc(ZONES[e.z][1])}</b></p>${e.s.length ? `<p class="mut key sec">Aussi sollicités</p>${e.s.map(z => `<p>${esc(ZONES[z][1])}</p>`).join("")}` : ""}</div></div>
  <h2 class="mt">Bien l'exécuter</h2><ol class="how">${e.how.map(s => `<li>${esc(s)}</li>`).join("")}</ol>
  <p class="warn"><b>À éviter :</b> ${esc(e.err)}</p>
  <h2 class="mt">Mes dernières fois</h2>${mine.length ? `<ul class="last">${mine.map(m => `<li><span class="mut">${esc(dateF(m.at))}, ${ord(m.pos)} exercice pour ${esc(g.a)}</span><b>${fmtSets(m.sets, e.id)}</b></li>`).join("")}</ul>` : '<p class="mut">Pas encore fait.</p>'}
  </div>${acts ? `<div class="actions stick">${acts}</div>` : ""}</div>`;
}

function vTpls() {
  const used = GROUPS.filter(g => S.tpls.some(t => t.items.some(x => ex(x.ex).g === g.id)));
  return `<header class="top"><h1>Séances</h1></header>
  ${S.tpls.length ? `<div class="filters">${searchBox("tq", "Rechercher une séance ou un exercice", U.tq, "Rechercher une séance")}
    <div class="chips" role="group" aria-label="Groupe musculaire ciblé">${chip("tg", "", "Tous les muscles", !U.tg)}${used.map(g => chip("tg", g.id, g.n, U.tg === g.id)).join("")}</div></div>` : ""}
  <p class="mut" id="tcount"></p><ul class="list" id="tlist"></ul>
  <div class="actions stick"><button class="btn big pri" data-a="newtpl">${IC.plus}Créer une séance</button></div>`;
}
function fillTpls() {
  const ul = $("#tlist");
  if (!ul) return;
  const n = norm(U.tq.trim()), g = U.tg;
  let list = S.tpls.filter(t => (!n || norm(`${t.name} ${t.items.map(x => ex(x.ex).n).join(" ")}`).includes(n)) && (!g || t.items.some(x => ex(x.ex).g === g)));
  if (g) list = list.map(t => [t, t.items.filter(x => ex(x.ex).g === g).length]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  $("#tcount").textContent = n || g ? (list.length ? `${plural(list.length, "séance")}${g ? " pour " + grp(g).a : ""}` : "") : "";
  ul.innerHTML = fr(list.map(tplRow).join("") || `<li class="mut none">${S.tpls.length ? "Aucune séance ne correspond." : "Aucune séance enregistrée. Créez-en une : chaque exercice y ajoute un disque à la barre."}</li>`);
}
// rang de l'exercice k parmi ceux du même groupe dans la séance en édition
function draftPos(items, k) { const g = ex(items[k].ex).g; let n = 0; for (let i = 0; i <= k; i++) if (ex(items[i].ex).g === g) n++; return n; }
function posHint(it, k, pos) {
  const u = usual(it.ex, pos);
  if (u) {
    const t = topSet(u.sets, it.ex);
    return `<span class="ph">${cap(rel(u.at))}, même position : <b>${fmtSets(u.sets, it.ex)}</b>${t.kg !== it.kg ? ` <button class="link" data-a="use" data-k="${k}" data-id="${t.kg}">Reprendre ${t.kg ? kgL(t.kg, it.ex) : "0 kg"}</button>` : ""}</span>`;
  }
  const l = lastOf(it.ex);
  return `<span class="ph">${l ? `Jamais fait en ${ordF(pos)} position. En ${ordF(l.pos)} position (${rel(l.at)}) : ${fmtSets(l.sets, it.ex)}` : "Jamais fait"}</span>`;
}
// clé stable d'un exercice dans une liste que l'on réordonne (le même exercice peut y être deux fois)
const keyOf = (items, k) => `${items[k].ex}-${items.slice(0, k).filter(x => x.ex === items[k].ex).length}`;
const mvBtns = (a, k, n) => `<button class="ico" data-a="${a[0]}" data-k="${k}"${k ? "" : " disabled"} aria-label="Monter">${IC.up}</button><button class="ico" data-a="${a[1]}" data-k="${k}"${k < n - 1 ? "" : " disabled"} aria-label="Descendre">${IC.down}</button>`;
const draftBar = () => { const d = U.draft.items, n = d.reduce((a, x) => a + x.sets, 0); return d.length ? `${tplBar(d, { w: 19, max: 250 })}<span class="mut">${plural(n, "série")}</span>` : ""; };
function vTpl() {
  const d = U.draft, n = d.items.length;
  const rows = d.items.map((it, k) => {
    const e = ex(it.ex), pos = draftPos(d.items, k);
    return `<li class="card" style="${col(e.g)}" data-key="${keyOf(d.items, k)}"><div class="grow tx"><b>${esc(e.n)}</b><span>${ord(pos)} exercice pour ${esc(grp(e.g).a)}</span>${posHint(it, k, pos)}
    <div class="trio"><label>Séries<input id="d-${k}-sets" data-in="sets" data-k="${k}" inputmode="numeric" autocomplete="off" value="${it.sets}"></label><label>${isTime(it.ex) ? "Secondes" : "Reps"}<input id="d-${k}-reps" data-in="reps" data-k="${k}" inputmode="numeric" autocomplete="off" value="${it.reps}"></label><label>${isAssist(it.ex) ? "Aide (kg)" : "Kg"}<input id="d-${k}-kg" data-in="kg" data-k="${k}" inputmode="decimal" autocomplete="off" value="${num(it.kg)}"></label></div></div>
    <div class="mv">${mvBtns(["up", "down"], k, n)}<button class="ico" data-a="rm" data-k="${k}" aria-label="Retirer">${IC.x}</button></div></li>`;
  }).join("");
  return `${titleBar(d.id ? "Modifier la séance" : "Nouvelle séance")}
  <label class="fld">Nom de la séance<input id="tpl-name" value="${esc(d.name)}" maxlength="60" placeholder="Ex. Haut du corps" autocomplete="off"></label>
  <div class="barl" id="dbar">${draftBar()}</div>
  <ol class="list cards">${rows || '<li class="mut none">Aucun exercice pour l\'instant. Ajoutez-les dans l\'ordre de passage, avec les séries, les répétitions et la charge prévues.</li>'}</ol>
  ${d.id ? '<button class="btn danger wide" data-a="tpldel">Supprimer la séance</button>' : ""}
  <div class="actions stick two"><button class="btn big" data-a="tpladd" aria-label="Ajouter un exercice">${IC.plus}Exercice</button><button class="btn big pri" data-a="tplsave">Enregistrer</button></div>`;
}

// séries prévues pour un exercice de la séance en cours (au moins celles déjà faites)
function planned(it) { const u = it.t ? null : usual(it.ex, 1) || lastOf(it.ex); return Math.max(it.t ? it.t.sets : u ? u.sets.length : 3, it.sets.length); }
let fillWas = {}; // remplissage affiché de chaque disque, pour animer seulement ce qui change
function liveBar() {
  const L = S.live;
  return `<nav class="load${L.items.length > 6 ? " many" : ""}" data-vt="bar" aria-label="Exercices de la séance">${L.items.map((x, k) => {
    const n = planned(x), r = x.sets.length ? (k === L.i ? x.sets.length / n : 1) : 0, was = fillWas[x.u] ?? r;
    fillWas[x.u] = r;
    return `<button class="plate${k === L.i ? " cur" : ""}${x.sets.length ? " done" : ""}" data-a="go" data-k="${k}" data-key="p-${x.u}" style="${col(ex(x.ex).g)}"${k === L.i ? ' aria-current="step"' : ""} aria-label="${esc(ex(x.ex).n)}, ${x.sets.length ? plural(x.sets.length, "série") + (x.sets.length > 1 ? " faites" : " faite") : "à faire"}"><i style="height:${plH(n) * 0.9}px"><u class="${was !== r ? "fill" : ""}" style="--a:${was};--b:${r}"></u>${x.sets.length && k !== L.i ? IC.check : ""}</i></button>`;
  }).join("")}<button class="plate more" data-a="sug" aria-label="Ajouter un exercice"><i>${IC.plus}</i></button></nav>`;
}
function restPanel() {
  const el = (Date.now() - S.live.rest.at) / 1000, go = el >= S.rest;
  return `<section class="rest${go ? " go" : ""}" id="rest" aria-label="Récupération">
    <div class="ringw"><svg class="ring" viewBox="0 0 120 120" aria-hidden="true"><circle class="tr" cx="60" cy="60" r="52"/><circle class="pg" id="ring" cx="60" cy="60" r="52" stroke-dasharray="${RING.toFixed(1)}" style="stroke-dashoffset:${(RING * (1 - Math.min(1, el / S.rest))).toFixed(1)}"/></svg>
    <div class="rt"><b id="rest-t">${mmss(el)}</b><span id="rest-l">${go ? "C'est reparti" : "Récupération"}</span></div></div>
    <div class="tg"><button class="btn" data-a="rt-" aria-label="Objectif moins 15 secondes">−15 s</button><span>Objectif <b id="rest-goal">${mmss(S.rest)}</b></span><button class="btn" data-a="rt+" aria-label="Objectif plus 15 secondes">+15 s</button></div>
    <button class="btn big pri" data-a="resumeset">Reprendre</button></section>`;
}
function editList() {
  const L = S.live, n = L.items.length;
  return `<h2 class="ttl">Modifier la séance</h2><p class="mut intro">Changez l'ordre, retirez ou ajoutez des exercices. Ceux déjà commencés restent.</p>
  <ol class="rail">${L.items.map((x, k) => `<li data-key="${x.u}" style="${col(ex(x.ex).g)}"><span class="rp"><i class="${x.sets.length ? "" : "todo"}" style="width:${plH(planned(x)) + 4}px"></i></span><div class="grow tx"><b>${esc(ex(x.ex).n)}</b><span class="mut">${x.sets.length ? `${plural(x.sets.length, "série")} faite${x.sets.length > 1 ? "s" : ""}` : "À faire"}</span></div>
    ${mvBtns(["lup", "ldown"], k, n)}${x.sets.length ? '<span class="ico"></span>' : `<button class="ico" data-a="lrm" data-k="${k}" aria-label="Retirer">${IC.x}</button>`}</li>`).join("")}</ol>
  <div class="actions stick"><button class="btn big" data-a="sug">${IC.plus}Ajouter un exercice</button><button class="btn big pri" data-a="edit">Terminé</button></div>`;
}
function vLive() {
  const L = S.live, it = L.items[L.i];
  const head = `<header class="top bar"><button class="ico" data-a="min" aria-label="Revenir à l'accueil (la séance continue)">${IC.back}</button>
    <div class="grow tx"><b>${esc(L.name)}</b><span class="mut" id="l-clock">${liveClock()}</span></div>
    ${U.edit ? "" : '<button class="btn" data-a="edit">Modifier</button>'}</header>`;
  if (U.edit) return head + editList();
  if (!it) return head + `<div class="empty"><h2 class="ttl">Séance libre</h2><p>Choisissez votre premier exercice : l'appli vous proposera la suite.</p><button class="btn big pri" data-a="sug">Choisir un exercice</button><button class="btn big" data-a="fin">Finir ma séance</button></div>`;
  const e = ex(it.ex), g = grp(e.g), pos = posOf(L.i), u = usual(it.ex, pos), l = u ? null : lastOf(it.ex), zs = zoneShort(e), rs = rgText(e.id);
  const total = (it.t && it.t.sets) || (u && u.sets.length) || 0;
  const ref = u ? `<p><span class="mut">${cap(rel(u.at))}, même position</span> <b>${fmtSets(u.sets, it.ex)}</b></p>`
    : l ? `<p><span class="mut">Jamais fait à cette position. ${cap(rel(l.at))}, en ${ordF(l.pos)} position</span> <b>${fmtSets(l.sets, it.ex)}</b></p>`
    : `<p class="mut">Première fois : partez sur une ${isTime(it.ex) ? "durée" : "charge"} confortable.</p>`;
  const rgl = rs ? `<p><span class="mut">Réglages</span> <b>${esc(rs)}</b> <button class="link" data-a="rgedit" data-id="${e.id}">Modifier</button></p>`
    : e.rg.length ? `<p><button class="link" data-a="rgedit" data-id="${e.id}">Noter mes réglages</button></p>` : "";
  const n = it.sets.length + 1, tm = isTime(it.ex), as = isAssist(it.ex);
  const sets = it.sets.length ? `<ol class="sets" aria-label="Séries faites">${it.sets.map((s, k) => `<li><span class="mut">Série ${k + 1}</span><b>${fmtSets([s], it.ex)}</b><span class="mut">${s.rest != null ? "récup " + mmss(s.rest) : L.rest && L.rest.uid === it.u && L.rest.s === k ? "récup en cours" : ""}</span><button class="ico" data-a="delset" data-k="${k}" aria-label="Supprimer la série ${k + 1}">${IC.x}</button></li>`).join("")}</ol>` : "";
  const foot = `<div class="lfoot"><button class="btn${total && it.sets.length >= total && !L.rest ? " pri" : ""}" data-a="next">${L.i < L.items.length - 1 ? "Exercice suivant" : "Et ensuite ?"}</button><button class="btn" data-a="fin">Finir ma séance</button></div>`;
  if (L.rest) return `<div class="page livep resting field" style="${col(e.g)}">${head}<div class="tray">${liveBar()}</div><button class="ex-n rn" data-a="fiche" data-id="${e.id}">${esc(e.n)}</button>${restPanel()}${sets}${foot}</div>`;
  return `<div class="page livep" style="${col(e.g)}">${head}
  <button class="field lf" data-a="fiche" data-id="${e.id}" aria-label="Voir la fiche et l'animation : ${esc(e.n)}"><span class="lt"><span class="ex-n${e.n.length > 34 ? " long" : ""}">${esc(e.n)}</span><span>${ord(pos)} exercice pour ${esc(g.a)}${zs ? ", " + esc(zs) : ""}</span></span>${cutout(e.id)}</button>
  <div class="sheet">${liveBar()}<div class="refs">${ref}${rgl}</div>
  <section class="inp" aria-label="Série à enregistrer">
    <p class="sn"><b>Série ${n}${total ? ` sur ${total}` : ""}</b><span class="mut">${total && n > total ? "série en plus" : it.t ? `Prévu : ${planTxt({ ...it.t, ex: it.ex })}` : ""}</span></p>
    <div class="steps">
      <div class="step"><label><input id="in-kg" inputmode="decimal" autocomplete="off" value="${num(pnum(U.kg))}" aria-label="${as ? "Aide de la machine en kilos" : "Charge en kilos"}"><span>${as ? "kg d'aide" : "kg"}</span></label><button data-a="kg-" aria-label="Retirer 2,5 kg">${IC.minus}</button><button data-a="kg+" aria-label="Ajouter 2,5 kg">${IC.plus}</button></div>
      <div class="step"><label><input id="in-reps" inputmode="numeric" autocomplete="off" value="${Math.round(pnum(U.reps))}" aria-label="${tm ? "Durée en secondes" : "Répétitions"}"><span>${tm ? "secondes" : "reps"}</span></label><button data-a="r-" aria-label="${tm ? "5 secondes de moins" : "Une répétition de moins"}">${IC.minus}</button><button data-a="r+" aria-label="${tm ? "5 secondes de plus" : "Une répétition de plus"}">${IC.plus}</button></div>
    </div>
    <button class="btn big pri" data-a="recup">Série faite · Récup</button></section>${sets}${foot}</div></div>`;
}

// choix du prochain exercice pendant la séance : mêmes filtres que la page Exercices, liste classée par suggest
function vSug() {
  const started = S.live.items.some(x => x.sets.length);
  return `${titleBar(started ? "Et maintenant ?" : "Par quoi commencer ?")}${exBrowser()}${started ? '<div class="actions"><button class="btn big" data-a="fin">Finir ma séance</button></div>' : ""}`;
}

const radio = (v, label) => `<label class="opt"><input type="radio" name="fc" id="fc-${v}" value="${v}"${U.fc === v ? " checked" : ""}>${label}</label>`;
const nameField = () => `<label class="fld">Nom de la séance<input id="fin-name" value="${esc(U.fn)}" maxlength="60" autocomplete="off"></label>`;
function vFin() {
  const L = S.live, done = doneItems();
  const head = `<header class="top bar">${backBtn("Retour à la séance")}<h1 class="sm">Fin de séance</h1></header>`;
  if (!done.length) return head + '<div class="empty"><p>Aucune série enregistrée pour l\'instant.</p><button class="btn big pri" data-a="resume">Revenir à la séance</button><button class="btn danger" data-a="discard">Abandonner la séance</button></div>';
  const min = Math.max(1, Math.round((Date.now() - L.start) / 60000)), nsets = done.reduce((a, x) => a + x.sets.length, 0), v = vol(done);
  const T = S.tpls.find(t => t.id === L.tpl);
  let q = "";
  if (T) {
    const plan = T.items.map(x => x.ex), did = done.map(x => x.ex);
    if (plan.join() !== did.join()) {
      const add = did.filter(x => !plan.includes(x)), skip = plan.filter(x => !did.includes(x)), names = l => l.map(id => esc(ex(id).n)).join(", ");
      q = `<section class="q"><h2>Vous avez changé la séance prévue</h2>
        <p class="mut">${add.length ? `Ajouté : ${names(add)}. ` : ""}${skip.length ? `Pas fait : ${names(skip)}.` : ""}${add.length || skip.length ? "" : "L'ordre des exercices a changé."}</p>
        ${radio("upd", `Mettre à jour « ${esc(T.name)} »`)}${radio("keep", "Garder la séance telle quelle")}${radio("new", "Enregistrer comme nouvelle séance")}${U.fc === "new" ? nameField() : ""}</section>`;
    }
  } else {
    q = `<section class="q"><h2>Enregistrer ces exercices comme séance ?</h2><p class="mut">Vous pourrez la relancer telle quelle la prochaine fois.</p>
      ${radio("new", "Oui, créer une séance")}${radio("none", "Non merci")}${U.fc === "new" ? nameField() : ""}</section>`;
  }
  const big = v ? [num(v), "kg soulevés"] : [nsets, `série${nsets > 1 ? "s" : ""}`];
  return head + `<section class="total"><div class="sum"><p class="tot"><b data-count="${v || nsets}">${big[0]}</b><span>${big[1]}</span></p><p><b>${min}</b> min<br><b>${done.length}</b> exercice${done.length > 1 ? "s" : ""}<br><b>${nsets}</b> série${nsets > 1 ? "s" : ""}</p></div>${doneBar(done, { k: 1.7, cls: "wide" })}</section>
  <div class="sheet"><ul class="did">${done.map(x => `<li>${dot(x)}<span>${esc(ex(x.ex).n)}</span><b>${fmtSets(x.sets, x.ex)}</b></li>`).join("")}</ul>
  ${q}</div><div class="actions stick"><button class="btn big pri" data-a="finish">Terminer et enregistrer</button><button class="btn bare" data-a="resume">Revenir à la séance</button></div>`;
}

// récupération moyenne entre les séries d'un exercice
function restAvg(sets) {
  const r = sets.map(x => x.rest).filter(x => x != null);
  return r.length ? ` <span class="mut nw">récup moyenne ${mmss(r.reduce((a, b) => a + b, 0) / r.length)}</span>` : "";
}
function histRow(h, open) {
  const nsets = h.items.reduce((a, i) => a + i.sets.length, 0), v = vol(h.items);
  return `<li class="row col hrow${open ? " open" : ""}" data-key="h-${esc(h.id)}" data-row="${esc(h.id)}" style="${col(h.items[0] ? gOf(h.items[0]) : "")}"><button class="left" data-a="hopen" data-id="${esc(h.id)}" aria-expanded="${!!open}"><span class="tx"><span class="mut">${esc(dateF(h.at))}, ${Math.max(1, Math.round(h.dur / 60))} min</span><b>${esc(h.name)}</b><span class="mut">${plural(nsets, "série")}${v ? `, ${num(v)} kg soulevés` : ""}</span></span>${doneBar(h.items, { k: 0.72, w: 14, max: 170 })}</button>
  ${open ? `<div class="hin"><ol class="hd">${h.items.map((i, k) => { const gg = grp(gOf(i)), n = esc(exName(i.ex, i)); return `<li><div class="tx"><b>${n}</b>${gg ? `<span class="mut">${ord(i.pos)} exercice pour ${esc(gg.a)}</span>` : ""}<span>${fmtSets(i.sets, i.ex)}${restAvg(i.sets)}</span></div><button class="link" data-a="swap" data-id="${esc(h.id)}" data-k="${k}" aria-label="Changer l'exercice : ${n}">Changer</button></li>`; }).join("")}</ol><button class="btn danger" data-a="hdel" data-id="${esc(h.id)}">Supprimer cette séance</button></div>` : ""}</li>`;
}
function vHist() {
  const n30 = S.hist.filter(h => h.at > Date.now() - 30 * DAY).length;
  return `<header class="top"><h1>Historique</h1></header>
  ${S.hist.length ? `<p class="mut intro">${plural(n30, "séance")} sur les 30 derniers jours, ${S.hist.length} en tout</p>` : ""}
  <ul class="list">${S.hist.map(h => histRow(h, U.open === h.id)).join("") || '<li class="mut none">Aucune séance terminée pour l\'instant. Chaque séance terminée s\'affichera ici avec sa barre, sa durée, les charges et les temps de récupération.</li>'}</ul>`;
}

// ---------- paramètres (icône en haut à droite de l'accueil) ----------
const navRow = (a, title, sub) => `<li class="row"><button class="grow left go" data-a="${a}"><span class="tx"><b>${title}</b><span class="mut">${sub}</span></span>${IC.chev}</button></li>`;
const APP_URL = "https://leclercqhippolyte-cell.github.io/appli-sport/";
const topLevel = (() => { try { return window.self === window.top; } catch (e) { return false; } })();
const standalone = () => !!((window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone);
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const dateLong = t => new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
let installEv = null; // invitation à installer proposée par le navigateur (Chrome, Android)
function vSet() {
  const nEq = EQUIP_LIST.filter(q => has(q.id)).length, nEx = EXERCISES.filter(avail).length, nRg = Object.keys(S.gym.rg).length, nh = S.hist.length, nt = S.tpls.length;
  let inst = "";
  if (topLevel && !standalone()) {
    inst = `<h2 class="sec-t">Installer l'appli</h2><div class="inst">${installEv
      ? `<p class="mut">Ajoutez-la à votre écran d'accueil : elle s'ouvre en plein écran et marche sans connexion.</p><button class="btn big pri" data-a="install">Installer l'appli</button>`
      : isIOS
        ? `<p class="mut">Pour l'ouvrir en plein écran depuis l'écran d'accueil, même sans connexion :</p><ol><li>Ouvrez cette page dans Safari.</li><li>Touchez le bouton Partager (carré avec une flèche vers le haut).</li><li>Choisissez « Sur l'écran d'accueil », puis « Ajouter ».</li></ol>`
        : `<p class="mut">Pour l'ouvrir en plein écran depuis l'écran d'accueil, même sans connexion :</p><ol><li>Ouvrez le menu du navigateur (⋮ dans Chrome).</li><li>Choisissez « Installer l'application » ou « Ajouter à l'écran d'accueil ».</li></ol>`}</div>`;
  }
  const backup = topLevel
    ? `${S.saved ? `<p class="mut">Dernière sauvegarde exportée ${rel(S.saved)}.</p>` : ""}<div class="pair"><button class="btn" data-a="export" aria-label="Exporter une sauvegarde">${IC.save}Exporter</button><button class="btn" data-a="import" aria-label="Restaurer une sauvegarde">${IC.load}Restaurer</button></div><button class="btn danger wide" data-a="wipe">Tout effacer</button><input type="file" id="imp" accept=".json,application/json" hidden>`
    : `<p class="mut">L'appli à installer sur votre téléphone : <a class="link" href="${APP_URL}" target="_blank" rel="noopener">${APP_URL.replace("https://", "")}</a></p><button class="btn danger wide" data-a="wipe">Tout effacer</button>`;
  return `${titleBar("Paramètres")}
  <ul class="list">${navRow("gym", "Ma salle", `${nEq} équipements sur ${EQUIP_LIST.length}, ${nEx} exercices faisables sur ${EXERCISES.length}`)}
  ${navRow("rgs", "Mes réglages", nRg ? `Réglages notés pour ${plural(nRg, "exercice")}` : "Hauteur du siège, prises, poulie, inclinaison…")}</ul>
  <section class="setrow"><h2>Récupération visée</h2>
    <div class="tg"><button class="btn" data-a="rt-" aria-label="Moins 15 secondes">−15 s</button><b class="bign" id="set-rest">${mmss(S.rest)}</b><button class="btn" data-a="rt+" aria-label="Plus 15 secondes">+15 s</button></div>
    <p class="mut">Le chrono vibre une fois ce temps atteint.</p></section>
  ${inst}
  <h2 class="sec-t">Mes données</h2>
  <p class="mut">${nh ? `${plural(nh, "séance")} dans l'historique depuis le ${dateLong(S.hist[nh - 1].at)}` : "Historique vide"}, ${plural(nt, "séance")} enregistrée${nt > 1 ? "s" : ""}, ${plural(S.favs.length, "favori")}.</p>
  ${topLevel ? `<p class="mut">Tout est gardé sur ce téléphone, avec le détail de chaque série. Exportez une sauvegarde de temps en temps pour ne rien perdre et pour retrouver vos données sur un autre appareil.</p>` : ""}
  ${backup}<p class="ver">Appli Sport, version ${VERSION}</p>`;
}
function vGym() {
  return `${titleBar("Ma salle")}
  <p class="mut intro">Décochez le matériel absent de votre salle : les exercices qui en ont besoin ne vous seront plus proposés.</p>
  <p class="feas"><b id="gym-n">${EXERCISES.filter(avail).length}</b><span><b>exercices faisables</b><br>sur ${EXERCISES.length}</span></p>
  ${EQUIP_CATS.map(([c, label]) => `<h2 class="sec-t">${label}</h2><ul class="list">${EQUIP_LIST.filter(q => q.cat === c).map(q => {
    const names = EXERCISES.filter(e => e.need.flat().includes(q.id)).map(e => e.n);
    const used = names.length > 3 ? `${names.slice(0, 2).join(", ")} et ${names.length - 2} autres` : names.join(", ");
    return `<li class="row"><label class="chk"><span class="tx"><b>${esc(q.n)}</b><span class="mut">${esc(used)}</span></span><input type="checkbox" class="sw" id="eq-${q.id}" data-eq="${q.id}"${has(q.id) ? " checked" : ""}></label></li>`;
  }).join("")}</ul>`).join("")}`;
}
function vRgs() {
  const parts = GROUPS.map(g => {
    const list = EXERCISES.filter(e => e.g === g.id && e.rg.length && avail(e));
    if (!list.length) return "";
    return `<h2 class="sec-t">${esc(g.n)}</h2><ul class="list">${list.map(e => {
      const rs = rgText(e.id);
      return `<li class="row exr"><button class="grow left exb" data-a="rgedit" data-id="${e.id}">${thumb(e.id)}<span class="tx"><b>${esc(e.n)}</b><span class="mut">${esc(eqShort(e))}</span><span class="${rs ? "ph" : "mut"}">${rs ? `<b>${esc(rs)}</b>` : "À noter : " + esc(e.rg.map(f => REGLAGES[f][1].toLowerCase()).join(", "))}</span></span></button></li>`;
    }).join("")}</ul>`;
  }).join("");
  return `${titleBar("Mes réglages")}
  <p class="mut intro">Notez le réglage que vous utilisez d'habitude : il s'affiche à côté du matériel sur la fiche de l'exercice et pendant la séance.</p>${parts}`;
}

// ---------- mouvement ----------
// Un passage d'une page à l'autre = une transition de vue (View Transitions) : la page glisse, s'ouvre depuis la ligne touchée
// ou se remplit de couleur, et deux éléments voyagent d'une page à l'autre : le personnage (fig) et la barre (bar).
// Sans prise en charge, ou si le téléphone demande moins d'animations, l'affichage est immédiat.
const ROOT = document.documentElement;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let vtDir = "", vtNow = null, vtTr = null, vtNamed = [];
const seen = el => { if (!el) return false; const r = el.getBoundingClientRect(), m = $("#main").getBoundingClientRect(); return r.width > 0 && r.bottom > m.top + 20 && r.top < m.bottom - 20; };
function vtTag(scope) {
  for (const el of vtNamed) el.style.viewTransitionName = "";
  vtNamed = [];
  if (scope) for (const n of ["fig", "bar"]) { const el = scope.querySelector(`[data-vt="${n}"]`); if (seen(el)) { el.style.viewTransitionName = n; vtNamed.push(el); } }
}
function vtFrom(el) { // ligne d'où la page s'ouvre, ou vers laquelle elle se referme
  const m = $("#main").getBoundingClientRect(), r = el.getBoundingClientRect(), st = ROOT.style;
  st.setProperty("--it", Math.max(0, r.top - m.top) + "px"); st.setProperty("--ib", Math.max(0, m.bottom - r.bottom) + "px");
}
const rowOf = id => id && document.querySelector(`#main .row[data-row="${CSS.escape(id)}"]`);
function move(fn, src) {
  if (vtNow) vtNow(); // deux appuis très rapprochés : le premier s'applique d'abord
  if (!document.startViewTransition || calm() || document.visibilityState !== "visible") { fn(); return; }
  vtDir = "";
  const m = $("#main"), row = src && src.closest(".row"), mr = m.getBoundingClientRect(), sr = src && src.getBoundingClientRect(), was = U.v;
  const bid = was === "fiche" ? U.id : was === "tpl" && U.draft ? U.draft.id : "";
  if (sr) { ROOT.style.setProperty("--x", sr.left + sr.width / 2 - mr.left + "px"); ROOT.style.setProperty("--y", sr.top + sr.height / 2 - mr.top + "px"); }
  if (row) vtFrom(row);
  vtTag(row && row.querySelector("[data-vt]") ? row : m);
  const run = vtNow = () => {
    if (vtNow !== run) return;
    vtNow = null; fn();
    if (vtDir === "fwd" && row) vtDir = "open";
    else if (was + U.v === "homelive" || was + U.v === "livehome") vtDir = "melt"; // même couleur, même personnage, même barre : tout se fond
    const to = vtDir === "back" && rowOf(bid);
    if (to && seen(to)) { vtFrom(to); vtDir = "close"; vtTag(to); } else vtTag(["lib", "sug", "tpls", "hist"].includes(U.v) ? null : m);
    ROOT.dataset.nav = vtDir;
  };
  let t;
  try { t = document.startViewTransition(run); } catch (e) { run(); return; }
  vtTr = t;
  t.ready.catch(() => {}); // transition sautée (appui suivant, page masquée) : l'affichage est déjà à jour
  t.updateCallbackDone.catch(e => console.error(e));
  t.finished.catch(() => {}).then(() => { if (vtTr !== t) return; vtTr = null; vtTag(null); delete ROOT.dataset.nav; });
}
// relance une animation CSS (classe) sur un élément
function pulse(sel, cls) { const el = $(sel); if (!el || calm()) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
let fx = ""; // effet du prochain rendu : "move" (les lignes glissent à leur nouvelle place), "set" (une série vient d'être notée), "enter"
function rects() { const m = new Map(); for (const el of document.querySelectorAll("#main [data-key]")) m.set(el.dataset.key, el.getBoundingClientRect()); return m; }
function slide(was) {
  for (const el of document.querySelectorAll("#main [data-key]")) {
    const a = was.get(el.dataset.key), b = el.getBoundingClientRect();
    if (!a) el.animate([{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" });
    else if (Math.abs(a.top - b.top) + Math.abs(a.left - b.left) > 1) el.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: "none" }], { duration: 340, easing: "cubic-bezier(.2,.9,.25,1)" });
  }
}
function countUp() { // total de la fin de séance
  const el = $("[data-count]"), to = el && Number(el.dataset.count), txt = el && el.textContent, t0 = performance.now();
  if (!el || calm()) return;
  const step = now => { const p = Math.min(1, (now - t0) / 900), e = 1 - Math.pow(1 - p, 3); el.textContent = p < 1 ? num(Math.round(to * e)) : txt; if (p < 1 && el.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
// taille des grands chiffres : ils tiennent toujours dans leur moitié d'écran
const fitNum = i => { if (i) i.style.setProperty("--z", { 1: 1, 2: 1, 3: 0.94, 4: 0.8, 5: 0.66 }[i.value.length] || 0.55); };
function roll(i, d) { fitNum(i); if (!calm()) i.animate([{ transform: `translateY(${d * 16}px)`, opacity: 0.15 }, { transform: "none", opacity: 1 }], { duration: 190, easing: "cubic-bezier(.2,.9,.3,1)" }); }

// ---------- rendu ----------
const VIEWS = { home: vHome, lib: vLib, fiche: vFiche, tpls: vTpls, tpl: vTpl, live: vLive, sug: vSug, fin: vFin, hist: vHist, set: vSet, gym: vGym, rgs: vRgs };
const FOCUS = ["live", "sug", "fin"];
const TABS = [["home", "Accueil", IC.home], ["lib", "Exercices", IC.dumb], ["tpls", "Séances", IC.list], ["hist", "Historique", IC.hist]];
function render() {
  if (FOCUS.includes(U.v) && !S.live) U.v = "home";
  if (U.v === "fiche" && !ex(U.id)) U.v = "lib";
  if (U.v === "tpl" && !U.draft) U.v = "tpls";
  if (U.v === "live" && !U.edit) prep();
  const m = $("#main"), st = m.scrollTop, fe = document.activeElement, fid = fe && /^(checkbox|radio)$/.test(fe.type) ? fe.id : "";
  const was = fx === "move" && !calm() ? rects() : null, lb = $(".load") ? $(".load").scrollLeft : 0;
  m.innerHTML = fr((VIEWS[U.v] || vHome)());
  m.dataset.v = U.v; m.dataset.fx = calm() ? "" : fx; fx = "";
  m.scrollTop = st;
  if (fid) { const el = document.getElementById(fid); if (el) el.focus({ preventScroll: true }); }
  if (U.v === "lib" || U.v === "sug") fillLib();
  if (U.v === "tpls") fillTpls();
  if (was) slide(was);
  if (U.v === "fiche") {
    const h = $("#anim-3d"), s = $("#anim-svg");
    if (h) mount3D(h, U.id);
    else if (s && window.Anim) { Anim.tech(!!S.ui.tech); Anim.mount(s, U.id, $("#anim-leg")); }
  }
  if (!v3state) (window.requestIdleCallback || setTimeout)(load3D);
  for (const c of m.querySelectorAll(".chips")) {
    const a = c.querySelector('[aria-pressed="true"]');
    if (a && a.offsetLeft + a.offsetWidth > c.clientWidth) c.scrollLeft = a.offsetLeft - 24;
  }
  const load = $(".load"), cur = load && load.querySelector(".cur");
  if (cur) { load.scrollLeft = lb; if (cur.offsetLeft < load.scrollLeft || cur.offsetLeft + cur.offsetWidth > load.scrollLeft + load.clientWidth - 56) load.scrollLeft = cur.offsetLeft - load.clientWidth / 2 + 30; }
  fitNum($("#in-kg")); fitNum($("#in-reps"));
  tint(); tabs(); bar(); wake(); onScroll();
}
// la barre d'état du téléphone prend la couleur du haut de la page
function tint() {
  const g = pageG(), c = getComputedStyle(ROOT).getPropertyValue(g ? "--" + g : "--fond").trim();
  $("#app").style.setProperty("--haut", c);
  for (const t of document.querySelectorAll('meta[name="theme-color"]')) t.content = c;
}
function onScroll() { const m = $("#main"); m.classList.toggle("down", m.scrollTop > (U.v === "fiche" ? 330 : 6)); }
function tabs() {
  const t = $("#tabs"), hide = FOCUS.includes(U.v) || U.v === "fiche" || !!U.pick;
  t.hidden = hide;
  if (hide) return;
  if (TABS.some(x => x[0] === U.v)) U.tab = U.v;
  t.innerHTML = TABS.map(([v, l, i]) => `<button data-a="tab" data-id="${v}"${U.tab === v ? ' aria-current="page"' : ""}>${i}<span>${l}</span></button>`).join("");
}
function bar() {
  const b = $("#bar"), L = S.live;
  if (!L || U.v === "home" || FOCUS.includes(U.v) || U.pick) { b.className = ""; b.innerHTML = ""; return; }
  b.className = "on";
  b.innerHTML = fr(`${L.items[L.i] ? dot(L.items[L.i]) : ""}<div class="grow tx"><b>${esc(L.name)}</b><span id="bar-t">${barText()}</span></div><button class="btn" data-a="resume">Reprendre</button>`);
}
function top() { $("#main").scrollTop = 0; }
function nav(v, reset, dir) {
  vtDir = dir || "fwd";
  U.sc[U.v] = $("#main").scrollTop;
  if (reset) { U.back = []; U.pick = null; } else if (U.v !== v) U.back.push(U.v);
  U.v = v; render(); top();
}
function back() {
  const prev = U.back.pop() || (S.live ? "live" : U.tab);
  if (U.pick && !["lib", "sug", "fiche"].includes(prev)) U.pick = null;
  U.v = prev; vtDir = "back"; render();
  $("#main").scrollTop = U.sc[prev] || 0;
}
let toastT = null;
function toast(msg, undo, label = "Annuler") {
  const t = $("#toast");
  undoFn = undo || null;
  t.innerHTML = fr(`<span>${esc(msg)}</span>${undo ? `<button class="btn" data-a="undo">${esc(label)}</button>` : ""}`);
  t.className = "on";
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.className = ""; undoFn = null; }, undo ? 6000 : 2600);
}
function sheet(html) { const s = $("#sheet"); s.innerHTML = fr(`<div class="sh" role="dialog" aria-modal="true">${html}</div>`); s.hidden = false; const b = s.querySelector("button"); if (b) b.focus({ preventScroll: true }); }
function closeSheet() {
  const s = $("#sheet");
  if (!s.hidden && !calm()) { // la feuille redescend : une copie inerte joue la sortie
    const g = s.cloneNode(true); g.removeAttribute("id"); g.className = "sheet-out"; g.inert = true;
    for (const x of g.querySelectorAll("[id],[data-a],[name]")) { x.removeAttribute("id"); x.removeAttribute("data-a"); x.removeAttribute("name"); }
    document.body.append(g); setTimeout(() => g.remove(), 260);
  }
  s.hidden = true; s.innerHTML = ""; U.rgId = null;
}
const confirmSheet = (title, text, act, label) => sheet(`<h2>${title}</h2><p>${text}</p><button class="btn big pri" data-a="${act}">${label}</button><button class="btn" data-a="close">Annuler</button>`);

// ---------- actions ----------
function setKg(v) { const d = v < pnum(U.kg) ? -1 : 1, i = $("#in-kg"); U.kg = Math.max(0, Math.round(v * 100) / 100); if (i) { i.value = num(U.kg); roll(i, d); } }
function setReps(v) { const d = v < pnum(U.reps) ? -1 : 1, i = $("#in-reps"); U.reps = Math.max(1, Math.round(v)); if (i) { i.value = U.reps; roll(i, d); } }
// pas des boutons ± : 1 répétition, ou 5 secondes pour un exercice en durée
const stepR = () => { const L = S.live, it = L && L.items[L.i]; return it && isTime(it.ex) ? 5 : 1; };
function moveIn(arr, k, d) { const j = k + d; if (j < 0 || j >= arr.length) return false; [arr[k], arr[j]] = [arr[j], arr[k]]; return true; }
function busy() {
  const L = S.live, d = L.items.filter(x => x.sets.length).length;
  sheet(`<h2>Une séance est déjà en cours</h2><p>« ${esc(L.name)} », ${d} exercice${d > 1 ? "s" : ""} fait${d > 1 ? "s" : ""}. Reprenez-la, ou terminez-la avant d'en démarrer une autre.</p><button class="btn big pri" data-a="resume">Reprendre la séance</button><button class="btn" data-a="fin">Finir la séance en cours</button><button class="btn" data-a="close">Annuler</button>`);
}
// enregistre la séance terminée avec tout son détail (pour les statistiques et les courbes)
function finish() {
  const L = S.live;
  L.rest = null; // pas de récupération après la dernière série
  const done = doneItems();
  if (!done.length) return;
  const end = Date.now();
  const items = setPos(done.map(x => histItem(x.ex, x.t || null, x.sets.map(s => ({ kg: s.kg, reps: s.reps, at: s.at, rest: s.rest })))));
  const asTpl = items.map(x => { const t = topSet(x.sets, x.ex); return { ex: x.ex, sets: x.sets.length, reps: t.reps, kg: t.kg }; });
  const T = S.tpls.find(t => t.id === L.tpl), same = T && sameEx(T.items, items);
  let tpl = T ? T.id : null, name = L.name, msg = "Séance enregistrée";
  if (T && !same && U.fc === "upd") { T.items = asTpl; msg = `Séance « ${T.name} » mise à jour`; }
  if (U.fc === "new" && !same) {
    const nm = (U.fn || "").trim() || "Nouvelle séance", t = { id: uid(), name: nm, items: asTpl };
    S.tpls.push(t); msg = `Séance « ${nm} » créée`;
    if (!T) { tpl = t.id; name = nm; }
  }
  S.hist.unshift({ id: uid(), at: L.start, end, dur: Math.round((end - L.start) / 1000), tpl, name, items });
  S.live = null; U.edit = false; U.tab = "home";
  flush(); nav("home", true, "back"); toast(msg);
}
function rgSave() {
  const e = ex(U.rgId);
  if (!e) { closeSheet(); return; }
  const r = {};
  for (const f of rgFields(e)) { const i = $("#rg-" + f), v = i ? i.value.trim() : ""; if (v) r[f] = v; }
  if (Object.keys(r).length) S.gym.rg[e.id] = r; else delete S.gym.rg[e.id];
  closeSheet(); save(); render(); toast(`Réglages enregistrés : ${e.n}`);
}

// ---------- changer l'exercice d'une séance passée : U.pick = "hist", U.swap = { id: séance, k: rang de l'exercice } ----------
// Ts : séances enregistrées qui contiennent le même exercice, si elles sont liées à cette séance (suivie, ou créée à la fin)
function swapCtx() {
  const h = U.swap && S.hist.find(x => x.id === U.swap.id), it = h && h.items[U.swap.k];
  return it ? { h, it, k: U.swap.k, Ts: S.tpls.filter(t => t.items.some(x => x.ex === it.ex) && (t.id === h.tpl || sameEx(t.items, h.items))) } : null;
}
// liste où l'exercice k devient make(k) ; si id y est déjà ailleurs, les deux n'en font plus qu'un (join), à la place du premier
function putEx(items, k, id, make, join) {
  const r = items.slice(), j = items.findIndex((x, n) => n !== k && x.ex === id);
  if (j < 0) r[k] = make(items[k]);
  else { r[Math.min(j, k)] = join(items[k], items[j]); r.splice(Math.max(j, k), 1); }
  return r;
}
// remplace l'exercice en gardant les séries, comme si le bon avait été choisi pendant la séance ; renvoie de quoi annuler
function swapEx({ h, k, it, Ts }, id, fixTpl) {
  const undo = [h, ...Ts].map(o => [o, o.items]);
  h.items = setPos(putEx(h.items.map(x => ({ ...x })), k, id, a => histItem(id, a.plan, a.sets),
    (a, b) => histItem(id, b.plan || a.plan, [...a.sets, ...b.sets].sort((x, y) => x.at - y.at))));
  if (fixTpl) for (const t of Ts) t.items = putEx(t.items, t.items.findIndex(x => x.ex === it.ex), id, a => ({ ...a, ex: id }), (a, b) => ({ ...topSet([a, b], id), ex: id, sets: a.sets + b.sets }));
  return () => { for (const [o, items] of undo) o.items = items; };
}
// l'exercice à remplacer d'abord, puis ceux qui se font avec le même matériel : les plus faciles à confondre
function nearFirst(list) {
  const c = swapCtx(), a = c && ex(c.it.ex), eq = a ? a.need.flat() : [];
  const near = e => (e === a ? 2 : e.need.flat().some(q => eq.includes(q)) || (e.bw && a && a.bw) ? 1 : 0);
  return list.slice().sort((x, y) => near(y) - near(x));
}
const isSwapped = id => { const c = U.pick === "hist" && swapCtx(); return !!c && c.it.ex === id; };
const swapNote = () => { const c = swapCtx(); return c ? `À la place de « ${esc(exName(c.it.ex, c.it))} ». ${c.it.sets.length > 1 ? "Séries conservées" : "Série conservée"} : <b class="blk">${fmtSets(c.it.sets, c.it.ex)}</b>` : ""; };
function askSwap(id) {
  const c = swapCtx(), e = ex(id);
  if (!c || !e) return;
  const { h, k, it, Ts } = c, twin = h.items.find((x, n) => n !== k && x.ex === id), notes = [];
  if (twin) notes.push(`Cet exercice est déjà dans la séance (${plural(twin.sets.length, "série")}) : toutes les séries seront réunies.`);
  if (isTime(id) !== (it.unit === "s")) notes.push(isTime(id) ? "Cet exercice se compte en secondes : vos répétitions deviennent des secondes." : "Cet exercice se compte en répétitions : vos secondes deviennent des répétitions.");
  if (isAssist(id) !== !!it.assist) notes.push(isAssist(id) ? "La charge notée devient l'aide de la machine." : "L'aide notée devient la charge soulevée.");
  // coché d'office si l'exercice n'était pas prévu : c'est cette erreur qui l'a mis dans la séance enregistrée
  const fix = Ts.length ? `<label class="chk"><span class="tx"><b>Corriger aussi ${Ts.length > 1 ? "les séances enregistrées" : "la séance enregistrée"}</b><span class="mut">${Ts.map(t => `« ${esc(t.name)} »`).join(", ")}</span></span><input type="checkbox" class="sw" id="swap-tpl"${it.plan ? "" : " checked"}></label>` : "";
  sheet(`<h2>Changer l'exercice ?</h2>
    <div class="swap"><div>${thumb(it.ex)}<span class="mut">Avant</span><b>${esc(exName(it.ex, it))}</b></div><div>${thumb(id)}<span class="mut">Après</span><b>${esc(e.n)}</b></div></div>
    <p><b>${fmtSets(it.sets, id)}</b><br>${it.sets.length > 1 ? "Vos séries sont conservées et serviront" : "Votre série est conservée et servira"} de référence pour le nouvel exercice.</p>${notes.map(t => `<p>${t}</p>`).join("")}
    ${fix}<button class="btn big pri" data-a="swapok" data-id="${e.id}">Changer l'exercice</button><button class="btn" data-a="close">Annuler</button>`);
}

// ---------- sauvegarde : export et restauration d'un fichier JSON ----------
let pending = null;
const coarse = () => !!(window.matchMedia && matchMedia("(pointer: coarse)").matches);
function exportData() {
  flush();
  const d = new Date(), p2 = n => String(n).padStart(2, "0");
  const name = `appli-sport-sauvegarde-${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}.json`;
  const json = JSON.stringify({ app: "appli-sport", format: 1, version: VERSION, exported: d.toISOString(), data: S });
  const done = () => { S.saved = Date.now(); save(); if (U.v === "set") render(); };
  let file = null;
  try { file = new File([json], name, { type: "application/json" }); } catch (e) { /* File indisponible */ }
  // sur téléphone : feuille de partage (Enregistrer dans Fichiers, Drive, mail…) ; sinon téléchargement
  if (file && coarse() && navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: "Sauvegarde Appli Sport" })
      .then(() => { done(); toast("Sauvegarde exportée"); })
      .catch(err => { if (!err || err.name !== "AbortError") { download(json, name); done(); } });
    return;
  }
  download(json, name); done();
}
function download(json, name) {
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast("Sauvegarde téléchargée");
}
function readBackup(file) {
  const r = new FileReader();
  r.onload = () => {
    let o = null;
    try { o = JSON.parse(r.result); } catch (e) { o = null; }
    const d = o && o.app === "appli-sport" ? migrate(o.data) : null;
    if (!d) { toast("Ce fichier n'est pas une sauvegarde d'Appli Sport"); return; }
    pending = d;
    const nh = d.hist.length, nt = d.tpls.length, at = Date.parse(o.exported);
    confirmSheet("Restaurer cette sauvegarde ?", `Sauvegarde${at ? " du " + dateLong(at) : ""} : ${plural(nh, "séance")} dans l'historique, ${plural(nt, "séance")} enregistrée${nt > 1 ? "s" : ""}, ${plural(d.favs.length, "favori")}. Elle remplace toutes les données actuelles de ce téléphone.`, "importok", "Restaurer");
  };
  r.onerror = () => toast("Lecture du fichier impossible");
  r.readAsText(file);
}

const ACT = {
  tab: id => {
    const at = v => TABS.findIndex(x => x[0] === v), d = at(id) - at(TABS.some(x => x[0] === U.v) ? U.v : U.tab);
    U.pick = null; U.edit = false; U.tab = id; nav(id, true, d > 0 ? "right" : d < 0 ? "left" : "back");
  },
  back: () => back(),
  close: () => closeSheet(),
  undo: () => { if (undoFn) { undoFn(); undoFn = null; $("#toast").className = ""; fx = "move"; save(); render(); } },
  fav: id => { const i = S.favs.indexOf(id); if (i >= 0) S.favs.splice(i, 1); else S.favs.push(id);
    save();
    for (const b of document.querySelectorAll(`[data-a="fav"][data-id="${id}"]`)) { b.setAttribute("aria-pressed", i < 0); b.classList.toggle("pop", i < 0); }
    if (i >= 0 && flt().fav) fillLib();
  },
  fiche: id => { U.id = id; nav("fiche"); },
  settings: () => nav("set"),
  atech: () => {
    S.ui.tech = !S.ui.tech; save();
    if ($("#anim-3d")) { View3D.tech(S.ui.tech); const l = $("#anim-leg"); if (l) l.hidden = !S.ui.tech; }
    else if (window.Anim) Anim.tech(S.ui.tech);
    const b = $("#atech"); if (b) b.setAttribute("aria-pressed", S.ui.tech);
  },
  aplay: () => {
    const d3 = !!$("#anim-3d");
    if (!d3 && !window.Anim) return;
    const on = d3 ? View3D.toggle() : Anim.toggle(), b = $("#aplay");
    if (b) { b.innerHTML = on ? IC.pause : IC.play; b.setAttribute("aria-label", on ? "Mettre l'animation en pause" : "Lancer l'animation"); }
  },
  fg: id => { const f = flt(); f.g = f.g === id ? "" : id; f.z = ""; f.auto = false; refilter(); },
  fz: id => { const f = flt(); f.z = f.z === id ? "" : id; f.auto = false; refilter(); },
  fe: id => { const f = flt(); f.eq = f.eq === id ? "" : id; refilter(); },
  favf: () => { const f = flt(); f.fav = !f.fav; refilter(); },
  fall: () => { const f = flt(); f.all = !f.all; fillLib(); },
  tg: id => {
    U.tg = U.tg === id ? "" : id;
    for (const b of document.querySelectorAll('[data-a="tg"]')) b.setAttribute("aria-pressed", b.dataset.id === U.tg);
    fillTpls(); pulse("#tlist", "cascade");
  },
  start: id => { if (S.live) return busy(); startLive(id); nav("live", true); },
  free: () => { if (S.live) return busy(); startLive(null); nav("live", true); ACT.sug(); },
  freewith: id => { if (S.live) return busy(); startLive(null, [id]); nav("live", true); },
  addlive: id => { addToLive(id); save(); nav("live", true); },
  resume: () => { closeSheet(); U.edit = false; nav("live", true); },
  min: () => { U.edit = false; U.tab = "home"; nav("home", true, "back"); },
  totpl: id => {
    U.id = id;
    sheet(`<h2>Ajouter à quelle séance ?</h2><p>${esc(ex(id).n)} sera ajouté à la fin, avec la charge de la dernière fois à cette position.</p>${S.tpls.map(t => `<button class="btn" data-a="totplok" data-id="${esc(t.id)}">${esc(t.name)}</button>`).join("") || "<p>Aucune séance enregistrée.</p>"}<button class="btn" data-a="close">Annuler</button>`);
  },
  totplok: tid => {
    const T = S.tpls.find(t => t.id === tid), id = U.id;
    if (!T) return;
    T.items.push(tplItem(id, samePos(T.items, ex(id).g)));
    closeSheet(); save(); toast(`Ajouté à « ${T.name} »`, () => T.items.pop());
  },
  edit: () => { U.edit = !U.edit; vtDir = U.edit ? "up" : "drop"; render(); top(); },
  go: (_, k) => { const L = S.live; vtDir = k > L.i ? "right" : k < L.i ? "left" : ""; L.i = k; save(); render(); top(); },
  "kg-": () => setKg(pnum(U.kg) - 2.5),
  "kg+": () => setKg(pnum(U.kg) + 2.5),
  "r-": () => setReps(pnum(U.reps) - stepR()),
  "r+": () => setReps(pnum(U.reps) + stepR()),
  recup: () => {
    const L = S.live, it = L.items[L.i], kg = Math.max(0, pnum(U.kg)), reps = Math.round(pnum(U.reps));
    if (reps < 1) { toast(isTime(it.ex) ? "Indiquez la durée tenue" : "Indiquez au moins 1 répétition"); return; }
    it.sets.push({ kg, reps, rest: null, at: Date.now() });
    L.rest = { at: Date.now(), uid: it.u, s: it.sets.length - 1, buzz: false };
    fx = "set"; vtDir = "flood"; save(); render(); top();
  },
  resumeset: () => { endRest(); vtDir = "drain"; save(); render(); top(); },
  "rt-": () => { S.rest = Math.max(15, S.rest - 15); save(); const b = $("#set-rest"); if (b) b.textContent = mmss(S.rest); else tick(); },
  "rt+": () => { S.rest = Math.min(600, S.rest + 15); save(); const b = $("#set-rest"); if (b) b.textContent = mmss(S.rest); else tick(); },
  delset: (_, k) => {
    const L = S.live, it = L.items[L.i], s = it.sets[k], r = L.rest ? { ...L.rest } : null;
    it.sets.splice(k, 1);
    if (L.rest && L.rest.uid === it.u) { if (L.rest.s === k) L.rest = null; else if (L.rest.s > k) L.rest.s--; }
    save(); render();
    toast(`Série ${k + 1} supprimée`, () => { it.sets.splice(k, 0, s); L.rest = r; });
  },
  next: () => { const L = S.live; if (L.i < L.items.length - 1) { L.i++; vtDir = "right"; save(); render(); top(); } else ACT.sug(); },
  sug: () => { U.edit = false; U.pick = "live"; U.fp = noF(liveGroup()); nav("sug"); },
  pickadd: id => {
    if (U.pick === "hist") askSwap(id);
    else if (U.pick === "tpl" && U.draft) {
      U.draft.items.push(tplItem(id, samePos(U.draft.items, ex(id).g)));
      U.pick = null; U.back = ["tpls"]; U.v = "tpl"; vtDir = "back"; render();
      $("#main").scrollTop = 1e6;
      toast(`${ex(id).n} ajouté`);
    } else { U.pick = null; addToLive(id); save(); nav("live", true); }
  },
  lup: (_, k) => { const L = S.live, cur = L.items[L.i]; if (moveIn(L.items, k, -1)) { L.i = L.items.indexOf(cur); fx = "move"; save(); render(); } },
  ldown: (_, k) => { const L = S.live, cur = L.items[L.i]; if (moveIn(L.items, k, 1)) { L.i = L.items.indexOf(cur); fx = "move"; save(); render(); } },
  lrm: (_, k) => {
    const L = S.live, cur = L.items[L.i], [x] = L.items.splice(k, 1);
    L.i = cur === x ? Math.min(k, Math.max(0, L.items.length - 1)) : L.items.indexOf(cur);
    fx = "move"; save(); render();
    toast(`${ex(x.ex).n} retiré`, () => { L.items.splice(k, 0, x); L.i = L.items.indexOf(cur); });
  },
  fin: () => {
    const L = S.live;
    if (!L) return;
    const T = S.tpls.find(t => t.id === L.tpl);
    U.fc = T ? "upd" : "new";
    U.fn = T ? `${T.name} (variante)` : `Séance du ${new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`;
    closeSheet(); U.edit = false; fx = "enter"; nav("fin"); countUp();
  },
  finish: () => finish(),
  discard: () => confirmSheet("Abandonner la séance ?", "Les séries saisies ne seront pas enregistrées.", "discardok", "Abandonner"),
  discardok: () => { const L = S.live; S.live = null; closeSheet(); save(); U.tab = "home"; nav("home", true, "back"); toast("Séance abandonnée", () => { S.live = L; }); },
  newtpl: () => { U.draft = { id: null, name: "", items: [] }; nav("tpl"); },
  tpl: id => { const t = S.tpls.find(x => x.id === id); if (!t) return; U.draft = JSON.parse(JSON.stringify(t)); nav("tpl"); },
  tpladd: () => { U.pick = "tpl"; U.fp = noF(); nav("lib"); },
  up: (_, k) => { if (moveIn(U.draft.items, k, -1)) { fx = "move"; render(); } },
  down: (_, k) => { if (moveIn(U.draft.items, k, 1)) { fx = "move"; render(); } },
  rm: (_, k) => { const [x] = U.draft.items.splice(k, 1); fx = "move"; render(); toast(`${ex(x.ex).n} retiré`, () => U.draft && U.draft.items.splice(k, 0, x)); },
  use: (kg, k) => { const it = U.draft && U.draft.items[k]; if (it) { it.kg = pnum(kg); render(); } },
  tplsave: () => {
    const d = U.draft;
    d.name = d.name.trim() || "Ma séance";
    if (!d.items.length) { toast("Ajoutez au moins un exercice"); return; }
    if (d.id) { const i = S.tpls.findIndex(t => t.id === d.id); if (i >= 0) S.tpls[i] = d; else S.tpls.push(d); }
    else { d.id = uid(); S.tpls.push(d); }
    U.draft = null; U.tab = "tpls"; save(); nav("tpls", true, "back"); toast(`Séance « ${d.name} » enregistrée`);
  },
  tpldel: () => confirmSheet(`Supprimer « ${esc(U.draft.name)} » ?`, "L'historique des séances déjà faites est conservé.", "tpldelok", "Supprimer"),
  tpldelok: () => {
    const i = S.tpls.findIndex(t => t.id === U.draft.id);
    closeSheet();
    if (i < 0) return;
    const [t] = S.tpls.splice(i, 1);
    U.draft = null; save(); nav("tpls", true, "back");
    toast(`Séance « ${t.name} » supprimée`, () => S.tpls.splice(i, 0, t));
  },
  hopen: id => { U.open = U.open === id ? null : id; if (U.v !== "hist") { U.tab = "hist"; nav("hist", true); } else { fx = "move"; render(); } },
  hdel: id => {
    const h = S.hist.find(x => x.id === id), T = h && S.tpls.find(t => t.id === h.tpl);
    if (h) confirmSheet("Supprimer cette séance ?", `« ${esc(h.name)} » (${lc(dateF(h.at))}) sera retirée de l'historique, et ses charges ne serviront plus de référence.${T ? ` La séance enregistrée « ${esc(T.name)} » reste dans l'onglet Séances.` : ""}`, "hdelok", "Supprimer");
  },
  hdelok: () => {
    const i = S.hist.findIndex(h => h.id === U.open); // le bouton n'est affiché que dans la séance ouverte
    closeSheet();
    if (i < 0) return;
    const [h] = S.hist.splice(i, 1);
    U.open = null; reprep(); fx = "move"; save(); render();
    toast("Séance supprimée", () => { S.hist.splice(i, 0, h); U.open = h.id; reprep(); });
  },
  swap: (id, k) => {
    U.swap = { id, k };
    const c = swapCtx(), e = c && (ex(c.it.ex) || c.it);
    if (!c) return;
    U.pick = "hist"; U.fp = noF(grp(e.g) ? e.g : ""); nav("lib");
  },
  swapok: id => {
    const c = swapCtx(), box = $("#swap-tpl"), fix = !!(box && box.checked);
    closeSheet();
    if (!c) return;
    const undo = swapEx(c, id, fix);
    U.open = c.h.id; reprep(); save();
    nav("hist", true, "back"); $("#main").scrollTop = U.sc.hist || 0;
    toast(fix ? "Exercice changé, séance enregistrée aussi" : "Exercice changé", () => { undo(); reprep(); });
  },
  gym: () => nav("gym"),
  rgs: () => nav("rgs"),
  rgedit: id => {
    const e = ex(id), r = S.gym.rg[id] || {};
    if (!e) return;
    sheet(`<h2>Mes réglages</h2><p>${esc(e.n)} · ${esc(eqShort(e))}</p>
      ${rgFields(e).map(f => `<label class="fld">${esc(REGLAGES[f][0])}<input id="rg-${f}" value="${esc(r[f] || "")}" placeholder="${esc(REGLAGES[f][2])}" maxlength="40" autocomplete="off"></label>`).join("")}
      <button class="btn big pri" data-a="rgsave">Enregistrer</button><button class="btn" data-a="close">Annuler</button>`);
    U.rgId = id;
  },
  rgsave: () => rgSave(),
  wipe: () => confirmSheet("Tout effacer ?", "Séances enregistrées, historique, favoris et réglages seront supprimés de ce téléphone. Le matériel coché pour votre salle reste. Exportez d'abord une sauvegarde si vous voulez pouvoir les retrouver.", "wipeok", "Tout effacer"),
  wipeok: () => { S = { ...fresh(), rest: S.rest, ui: S.ui, gym: { off: S.gym.off, rg: {} } }; closeSheet(); flush(); U.tab = "home"; nav("home", true, "back"); toast("Tout est effacé"); },
  export: () => exportData(),
  import: () => { const i = $("#imp"); if (i) { i.value = ""; i.click(); } },
  importok: () => {
    if (!pending) return closeSheet();
    S = pending; pending = null; S.live = S.live || null;
    closeSheet(); flush(); U.tab = "home"; U.back = []; nav("home", true); toast("Sauvegarde restaurée");
  },
  install: async () => {
    const ev = installEv;
    if (!ev) return;
    installEv = null;
    try { ev.prompt(); const r = await ev.userChoice; if (r && r.outcome === "accepted") toast("Appli installée"); } catch (e) { /* invitation refusée par le navigateur */ }
    if (U.v === "set") render();
  }
};

// ---------- chrono, écran allumé ----------
function tick() {
  const L = S && S.live;
  if (!L) return;
  const c = $("#l-clock"); if (c) c.textContent = liveClock();
  const bt = $("#bar-t"); if (bt) bt.textContent = barText();
  if (!L.rest) return;
  const el = (Date.now() - L.rest.at) / 1000, go = el >= S.rest, t = $("#rest-t");
  if (t) {
    t.textContent = mmss(el);
    $("#ring").style.strokeDashoffset = (RING * (1 - Math.min(1, el / S.rest))).toFixed(1);
    $("#rest").classList.toggle("go", go);
    $("#rest-l").textContent = go ? "C'est reparti" : "Récupération";
    $("#rest-goal").textContent = mmss(S.rest);
  }
  if (go && !L.rest.buzz) { L.rest.buzz = true; try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) { /* vibration indisponible */ } }
}
let wl = null, wlOff = false;
async function wake() {
  try {
    if (S.live && !wl && !wlOff && document.visibilityState === "visible" && navigator.wakeLock) {
      wl = await navigator.wakeLock.request("screen");
      wl.addEventListener("release", () => { wl = null; });
    } else if (!S.live && wl) { const w = wl; wl = null; await w.release(); }
  } catch (e) { wl = null; wlOff = true; }
}

// ---------- évènements ----------
// actions qui changent de page (ou d'exercice, ou qui lancent la récup) : jouées dans une transition
const MOVES = new Set("tab back fiche settings start free freewith addlive resume min edit go recup resumeset next sug pickadd fin finish discardok newtpl tpl tpladd tplsave tpldelok swap swapok gym rgs wipeok importok".split(" "));
$("#main").addEventListener("scroll", onScroll, { passive: true });
document.addEventListener("click", e => {
  const b = e.target.closest("[data-a]");
  if (!b) { if (e.target.id === "sheet") closeSheet(); return; }
  if (b.disabled) return;
  const a = b.dataset.a, f = ACT[a], act = () => f(b.dataset.id, Number(b.dataset.k));
  if (vtNow) vtNow();
  if (f) (MOVES.has(a) ? move(act, b) : act());
});
document.addEventListener("input", e => {
  const t = e.target;
  if (t.id === "q") {
    const f = flt();
    f.q = t.value;
    if (f.auto && f.q.trim()) { f.g = f.z = ""; f.auto = false; refilter(); return; } // chercher partout, pas seulement dans le muscle présélectionné
    fillLib();
  }
  else if (t.id === "tq") { U.tq = t.value; fillTpls(); }
  else if (t.id === "in-kg") { U.kg = t.value; fitNum(t); }
  else if (t.id === "in-reps") { U.reps = t.value; fitNum(t); }
  else if (t.id === "tpl-name" && U.draft) U.draft.name = t.value;
  else if (t.id === "fin-name") U.fn = t.value;
  else if (t.dataset.in && U.draft) {
    const it = U.draft.items[Number(t.dataset.k)], f = t.dataset.in;
    if (it) it[f] = f === "kg" ? Math.max(0, pnum(t.value)) : Math.max(1, Math.round(pnum(t.value)));
    if (it && f === "sets") $("#dbar").innerHTML = fr(draftBar());
  }
});
document.addEventListener("change", e => {
  const t = e.target;
  if (t.name === "fc") { U.fc = t.value; render(); }
  else if (t.dataset.eq) { if (t.checked) delete S.gym.off[t.dataset.eq]; else S.gym.off[t.dataset.eq] = true; save(); $("#gym-n").textContent = EXERCISES.filter(avail).length; pulse("#gym-n", "bump"); }
  else if (t.id === "imp" && t.files && t.files[0]) readBackup(t.files[0]);
});
document.addEventListener("focusin", e => { if (e.target.id === "in-kg" || e.target.id === "in-reps") e.target.select(); });
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !$("#sheet").hidden) closeSheet();
  else if (e.key === "Enter" && U.rgId && e.target.id && e.target.id.startsWith("rg-")) { e.preventDefault(); rgSave(); }
  else if (e.key === "Enter" && e.target.type === "search") e.target.blur(); // range le clavier du téléphone pour voir la liste
});
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); else if (S) wake(); });
addEventListener("pagehide", () => { if (S) flush(); });
setInterval(tick, 500);

// ---------- appli installable : service worker (hors ligne, mises à jour), stockage durable ----------
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEv = e; if (S && U.v === "set") render(); });
addEventListener("appinstalled", () => { installEv = null; if (S && U.v === "set") render(); });
function pwa() {
  if (!topLevel) return;
  if (standalone() && navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(p => p || navigator.storage.persist()).catch(() => {});
  if (!("serviceWorker" in navigator) || !/^(https:|http:\/\/(localhost|127\.0\.0\.1)[:/])/.test(location.href)) return;
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (had) toast("Nouvelle version de l'appli prête", () => location.reload(), "Recharger"); });
  navigator.serviceWorker.register("sw.js").then(reg => {
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
  }).catch(() => { /* hors ligne indisponible : l'appli marche quand même */ });
}

// ---------- personnage 3D : chargé après le premier affichage ; l'animation 2D reste là où la 3D n'existe pas ----------
const V3FILES = ["lib/three-lite.js", "anim3d.js", "anims3d.js", "exos3d.js", "machines3d.js", "view3d.js"];
let v3state = 0, v3host = null, v3id = ""; // 0 : pas chargée, 1 : en cours, 2 : prête, 3 : impossible sur cet appareil
function load3D() {
  if (v3state) return;
  v3state = 1;
  const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "view3d.css"; document.head.append(css);
  let n = 0;
  for (const f of V3FILES) {
    const sc = document.createElement("script"); sc.src = f; sc.async = false;
    sc.onload = () => { if (++n < V3FILES.length) return; v3state = window.View3D && View3D.supported() ? 2 : 3; if (v3state === 2 && U.v === "fiche" && View3D.has(U.id)) render(); };
    sc.onerror = () => { v3state = 3; };
    document.body.append(sc);
  }
}
function has3D(id) { return v3state === 2 && View3D.has(id); }
// la vue déjà montée pour cet exercice est reprise telle quelle (angle, pause) quand la fiche se redessine
function mount3D(h, id) {
  if (v3host && v3id === id && View3D.host() === v3host) h.replaceWith(v3host);
  else { v3host = h; v3id = id; View3D.mount(h, id, { onTap: () => ACT.aplay() }); }
  const l = $("#anim-leg");
  if (l) {
    l.innerHTML = View3D.legendItems(id).map(it => `<li${it.view ? ` class="tvw" tabindex="0" role="button" data-view="${it.view}"` : ""}><span class="tn">${esc(it.lab)}</span><b class="tv" data-k="${it.k}"></b><span class="tr">${esc(it.note)}</span></li>`).join("");
    l.onclick = ev => { const li = ev.target.closest("[data-view]"); if (li) View3D.setView(li.dataset.view); };
    l.onkeydown = ev => { const li = ev.target.closest("[data-view]"); if (li && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); View3D.setView(li.dataset.view); } };
    l.hidden = !S.ui.tech;
  }
  View3D.legend(l);
  View3D.tech(!!S.ui.tech);
}

// ---------- démarrage (garde l'état si la page est republiée) ----------
let booted = false;
function boot(d) {
  if (booted) return;
  booted = true;
  d = d || {};
  S = migrate(d.S) || load() || fresh();
  if (d.U) Object.assign(U, d.U);
  U.f = { ...noF(), ...U.f }; U.fp = { ...noF(), ...U.fp };
  if (U.tq == null) U.tq = "";
  if (U.tg == null) U.tg = "";
  if (!TABS.some(x => x[0] === U.tab)) U.tab = "home";
  if (!VIEWS[U.v]) U.v = "home";
  fx = "enter"; render();
  save();
  pwa();
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ S, U }));
if (hot && hot.ready) { hot.ready(boot); setTimeout(() => boot({}), 1500); } else boot(hot && hot.data);
}
