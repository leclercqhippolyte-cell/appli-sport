// Appli Sport V3. État persistant S (séances, historique complet, favoris, séance en cours,
// salle : matériel absent et réglages notés) et état d'interface U (vue, filtres, brouillon).
// Rendu par vues, actions via data-a.
{
"use strict";

const VERSION = "4.10";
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
  back: P("M15 5 8 12l7 7"),
  star: P("M12 3.5 14.6 9l6 .6-4.5 4 1.3 5.9L12 16.6l-5.4 2.9 1.3-5.9-4.5-4 6-.6z"),
  home: P("M4 11 12 4l8 7v9h-5v-6H9v6H4z"),
  dumb: P("M7 7v10M4 9v6M17 7v10M20 9v6M7 12h10"),
  list: P("M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1"),
  hist: P("M4 19h16M5 15l4-4 3 3 7-7"),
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
const groupsOf = items => [...new Set(items.map(x => grp(ex(x.ex).g).n))].join(", ");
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
// muscles proposés pendant la séance : celui en cours, ceux qui vont avec, ceux déjà travaillés, puis les autres
function liveGroups() {
  const g = liveGroup();
  return [...new Set([...(g ? [g, ...grp(g).with] : []), ...doneItems().map(x => ex(x.ex).g), ...GROUPS.map(x => x.id)])].map(grp);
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

// ---------- vues ----------
const chip = (a, id, label, on, icon) => `<button class="chip" data-a="${a}" data-id="${esc(id)}" aria-pressed="${on}">${icon || ""}${esc(label)}</button>`;
const favBtn = id => `<button class="ico star" data-a="fav" data-id="${id}" aria-pressed="${S.favs.includes(id)}" aria-label="Favori">${IC.star}</button>`;
const backBtn = (label = "Retour") => `<button class="ico" data-a="back" aria-label="${label}">${IC.back}</button>`;
const tplRow = t => {
  const last = lastDone(t.id);
  return `<li class="row"><button class="grow left" data-a="tpl" data-id="${esc(t.id)}"><b>${esc(t.name)}</b><span class="mut">${plural(t.items.length, "exercice")} · ${esc(groupsOf(t.items))}${last ? " · " + rel(last) : ""}</span></button><button class="btn pri" data-a="start" data-id="${esc(t.id)}">Démarrer</button></li>`;
};

function vHome() {
  const L = S.live, nt = L ? null : nextTpl();
  const free = '<button class="btn big ghost" data-a="free">Séance libre</button>';
  let h = `<header class="top home"><div class="tx"><h1>Appli Sport</h1><p class="mut">${esc(cap(new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })))}</p></div><button class="ico gear" data-a="settings" aria-label="Paramètres">${IC.gear}</button></header>`;
  if (L) {
    const done = L.items.filter(x => x.sets.length).length, [on, sec] = zonesOf(L.items);
    h += `<section class="hero"><div class="h-txt"><p class="kick">Séance en cours depuis ${liveClock()}</p><h2>${esc(L.name)}</h2><p>${done} exercice${done > 1 ? "s" : ""} fait${done > 1 ? "s" : ""} sur ${L.items.length}</p></div>
      <div class="h-fig">${body(on, sec, "fb", "", "Muscles de la séance")}</div>
      <div class="h-acts one"><button class="btn big inv" data-a="resume">Reprendre la séance</button></div></section>`;
  } else if (nt) {
    const last = lastDone(nt.id), [on, sec] = zonesOf(nt.items);
    h += `<section class="hero"><div class="h-txt"><p class="kick">Séance conseillée${last ? " · faite " + rel(last) : ""}</p><h2>${esc(nt.name)}</h2><p>${plural(nt.items.length, "exercice")} · environ ${estMin(nt)} min</p></div>
      <div class="h-fig">${body(on, sec, "fb", "", "Muscles travaillés par cette séance")}</div>
      <ol class="h-list">${nt.items.map(x => `<li><span>${esc(ex(x.ex).n)}</span><b>${planTxt(x)}</b></li>`).join("")}</ol>
      <div class="h-acts"><button class="btn big inv" data-a="start" data-id="${esc(nt.id)}">Démarrer</button>${free}</div></section>`;
  } else {
    h += `<section class="hero"><div class="h-txt"><p class="kick">Pour commencer</p><h2>Créez votre première séance</h2><p>Ou lancez une séance libre et enregistrez-la à la fin.</p></div>
      <div class="h-fig">${body([], [], "fb")}</div>
      <div class="h-acts"><button class="btn big inv" data-a="newtpl">Créer une séance</button>${free}</div></section>`;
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
function favName(n) {
  const i = n.lastIndexOf(" ") + 1;
  return `${esc(n.slice(0, i))}<span class="fv">${esc(n.slice(i))} <span role="img" aria-label="Favori">${IC.star}</span></span>`;
}
// s : suggestion pendant la séance (voir suggest)
function exRow(e, s) {
  const zs = zoneShort(e), ok = avail(e);
  let extra = "";
  if (s) {
    const ref = s.it ? `Déjà dans la séance${s.it.sets.length ? ` : <b>${fmtSets(s.it.sets, e.id)}</b>` : ""}`
      : s.u ? `À cette position (${rel(s.u.at)}) : <b>${fmtSets(s.u.sets, e.id)}</b>`
      : s.l ? `En ${ordF(s.l.pos)} position (${rel(s.l.at)}) : <b>${fmtSets(s.l.sets, e.id)}</b>` : "";
    extra = (s.newZ && !s.it && zs ? `<span class="tags sm"><span class="tag">Zone pas encore faite : ${esc(zs)}</span></span>` : "") + (ref ? `<span class="ph">${ref}</span>` : "");
  } else if (U.pick && U.pick !== "hist") {
    const pos = pickPos(e), u = usual(e.id, pos);
    extra = `<span class="ph">En ${ordF(pos)} position : ${u ? `<b>${fmtSets(u.sets, e.id)}</b>` : "jamais fait"}</span>`;
  }
  if (!ok) extra += '<span class="tags sm"><span class="tag">Pas dans ma salle</span></span>';
  return `<li class="row${ok ? "" : " dim"}"><button class="grow left exb" data-a="fiche" data-id="${e.id}">${body([e.z], e.s, SIDE[e.z], "mini")}<span class="tx"><b>${s && s.fav ? favName(e.n) : esc(e.n)}</b><span class="mut">${esc(grp(e.g).n)}${zs ? " · " + esc(zs) : ""} · ${esc(eqShort(e))}</span>${extra}</span></button>${isSwapped(e.id) ? '<span class="tag">Actuel</span>' : U.pick ? `<button class="btn pri" data-a="pickadd" data-id="${e.id}">${U.pick === "hist" ? "Choisir" : s && s.it ? "Y aller" : "Ajouter"}</button>` : favBtn(e.id)}</li>`;
}
function fillLib() {
  const ul = $("#exlist");
  if (!ul) return;
  const all = flt().all, list = filtered(), hid = all ? 0 : EXERCISES.filter(e => matches(e) && !avail(e)).length, off = EXERCISES.some(e => !avail(e));
  $("#excount").textContent = list.length ? plural(list.length, "exercice") : "";
  const rows = U.pick === "live" ? suggest(list).map(s => exRow(s.e, s)) : (U.pick === "hist" ? nearFirst(list) : list).map(e => exRow(e));
  ul.innerHTML = fr(rows.join("") || '<li class="mut">Aucun exercice ne correspond. Essayez un autre filtre.</li>');
  $("#exhid").innerHTML = fr(hid ? `${plural(hid, "exercice")} masqué${hid > 1 ? "s" : ""} : matériel absent de votre salle. <button class="link" data-a="fall">Afficher</button>`
    : all && off ? `Les exercices impossibles dans votre salle sont affichés. <button class="link" data-a="fall">Les masquer</button>` : "");
}
function filterChips() {
  const f = flt(), g = f.g && grp(f.g), groups = U.pick === "live" ? liveGroups() : GROUPS;
  return `<div class="chips" role="group" aria-label="Muscle ciblé">${chip("fg", "", "Tous les muscles", !f.g)}${groups.map(x => chip("fg", x.id, x.n, f.g === x.id)).join("")}</div>
    ${g && g.z.length > 1 ? `<div class="chips" role="group" aria-label="Zone du muscle">${chip("fz", "", "Toutes les zones", !f.z)}${g.z.map(z => chip("fz", z, ZONES[z][0], f.z === z)).join("")}</div>` : ""}
    <div class="chips" role="group" aria-label="Matériel et favoris">${chip("favf", "", "Favoris", f.fav, IC.star)}${FILTERS.map(x => chip("fe", x, x, f.eq === x)).join("")}</div>`;
}
// recherche, filtres et liste (remplie par fillLib)
const exBrowser = () => `<div class="filters">
    <input id="q" type="search" placeholder="Rechercher : développé, poulie…" value="${esc(flt().q)}" autocomplete="off" aria-label="Rechercher un exercice">
    <div id="fchips">${filterChips()}</div>
  </div><p class="mut" id="excount"></p><ul class="list" id="exlist"></ul><p class="note" id="exhid"></p>`;
function vLib() {
  const head = U.pick === "hist" ? `<header class="top bar">${backBtn()}<h1 class="sm">Choisir le bon exercice</h1></header><p class="mut intro">${swapNote()}</p>`
    : U.pick ? `<header class="top bar">${backBtn()}<h1 class="sm">Choisir un exercice</h1></header>` : `<header class="top"><h1>Exercices</h1></header>`;
  return head + exBrowser();
}

function vFiche() {
  const e = ex(U.id), g = grp(e.g), L = S.live, rs = rgText(e.id), miss = missing(e), ps = byPos(e.id), mine = [];
  for (const h of S.hist) for (const it of h.items) if (it.ex === e.id && mine.length < 4) mine.push({ ...it, at: h.at });
  // rang de l'exercice dans la séance en cours s'il y est déjà (affiché, ou retrouvé dans le choix), et sa position
  const k = !L || (U.pick && U.pick !== "live") ? -1 : U.pick ? L.items.findIndex(x => x.ex === e.id) : L.items[L.i] && L.items[L.i].ex === e.id ? L.i : -1;
  const sw = U.pick === "hist", pp = k >= 0 ? posOf(k) : U.pick && !sw ? pickPos(e) : 0;
  const d3 = has3D(e.id), on = d3 ? View3D.playing() : window.Anim && Anim.playing();
  const tech = (d3 ? View3D.legendItems(e.id).length : window.Anim && Anim.hasTech(e.id)) ? `<button class="techb" id="atech" data-a="atech" aria-pressed="${!!S.ui.tech}" aria-controls="anim-leg">${IC.angle}Données techniques</button>` : "";
  const playB = `<button class="ico" id="aplay" data-a="aplay" aria-label="${on ? "Mettre l'animation en pause" : "Lancer l'animation"}">${on ? IC.pause : IC.play}</button>`;
  const leg = tech ? '<ol class="tech" id="anim-leg" aria-label="Données techniques du mouvement" hidden></ol>' : "";
  const anim = d3 ? `<figure class="anim a3d"><div id="anim-3d" role="img" aria-label="${esc("Personnage en 3D : " + e.n + ". Glissez pour tourner autour.")}"></div>
    <figcaption><span>Glissez pour tourner</span>${tech}${playB}</figcaption>${leg}</figure>`
    : window.Anim && Anim.has(e.id) ? `<figure class="anim"><svg id="anim-svg" viewBox="0 0 200 160" data-a="aplay" role="img" aria-label="${esc("Animation du mouvement : " + e.n)}"></svg>
    <figcaption><span>${Anim.cap(e.id)}</span>${tech}${playB}</figcaption>${leg}</figure>` : "";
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
    : `<button class="btn big pri" data-a="${L ? "addlive" : "freewith"}" data-id="${e.id}">${L ? "Faire maintenant" : "Démarrer une séance avec"}</button><button class="btn" data-a="totpl" data-id="${e.id}">Ajouter à une séance enregistrée</button>`;
  return `<header class="top bar">${backBtn()}<h1 class="sm">${esc(e.n)}</h1>${favBtn(e.id)}</header>
  ${anim}<p class="lead">${esc(e.d)}</p>
  <dl class="facts"><dt>Muscle</dt><dd>${esc(g.n)}</dd><dt>Matériel</dt><dd>${eq}</dd><dt>Réglages</dt><dd>${rg}</dd></dl>
  ${miss.length ? `<p class="warn">Ce matériel n'est pas coché dans votre salle : l'exercice ne vous est pas proposé. <button class="link" data-a="gym">Modifier ma salle</button></p>` : ""}
  ${call}<h2 class="mt">${isTime(e.id) ? "Mes durées selon la position" : "Mes charges selon la position"}</h2>
  <p class="mut intro">Position : rang de l'exercice parmi ceux pour ${esc(g.a)} dans la séance.</p>
  ${ps.length ? `<ul class="pos">${ps.map(p => `<li${p.pos === pp ? ' class="cur"' : ""}><span class="pn">${ord(p.pos)}</span><span class="tx"><b>${fmtSets(p.sets, e.id)}</b><span class="mut">${cap(rel(p.at))} · ${p.n} fois à cette position${p.pos === pp ? (k >= 0 ? " · position actuelle" : " · position si vous l'ajoutez") : ""}</span></span></li>`).join("")}</ul>` : `<p class="mut">Pas encore fait : vos ${isTime(e.id) ? "durées" : "charges"} apparaîtront ici après la première séance.</p>`}
  <h2 class="mt">Muscles travaillés</h2>
  <div class="duo"><div class="fig">${body([e.z], e.s, "fb", "", esc("Zone ciblée : " + ZONES[e.z][1]))}<div class="cap"><span>Face</span><span>Dos</span></div></div>
    <div class="zl"><p class="d">Zone ciblée</p><p class="tags"><span class="tag on">${esc(ZONES[e.z][1])}</span></p>${e.s.length ? `<p class="d">Aussi sollicités</p><p class="tags">${e.s.map(z => `<span class="tag sec">${esc(ZONES[z][1])}</span>`).join("")}</p>` : ""}</div></div>
  <h2 class="mt">Bien l'exécuter</h2><ol class="how">${e.how.map(s => `<li>${esc(s)}</li>`).join("")}</ol>
  <p class="warn"><b>À éviter :</b> ${esc(e.err)}</p>
  <h2 class="mt">Mes dernières fois</h2>${mine.length ? `<ul class="hd">${mine.map(m => `<li><span class="d">${esc(dateF(m.at))} · ${ord(m.pos)} exercice pour ${esc(g.a)}</span><b>${fmtSets(m.sets, e.id)}</b></li>`).join("")}</ul>` : '<p class="mut">Pas encore fait.</p>'}
  ${acts ? `<div class="actions${U.pick ? " stick" : ""}">${acts}</div>` : ""}`;
}

function vTpls() {
  const used = GROUPS.filter(g => S.tpls.some(t => t.items.some(x => ex(x.ex).g === g.id)));
  return `<header class="top"><h1>Séances</h1></header>
  ${S.tpls.length ? `<div class="filters"><input id="tq" type="search" placeholder="Rechercher une séance ou un exercice" value="${esc(U.tq)}" autocomplete="off" aria-label="Rechercher une séance">
    <div class="chips" role="group" aria-label="Groupe musculaire ciblé">${chip("tg", "", "Tous les muscles", !U.tg)}${used.map(g => chip("tg", g.id, g.n, U.tg === g.id)).join("")}</div></div>` : ""}
  <p class="mut" id="tcount"></p><ul class="list" id="tlist"></ul>
  <div class="actions"><button class="btn big" data-a="newtpl">${IC.plus}Créer une séance</button></div>`;
}
function fillTpls() {
  const ul = $("#tlist");
  if (!ul) return;
  const n = norm(U.tq.trim()), g = U.tg;
  let list = S.tpls.filter(t => (!n || norm(`${t.name} ${t.items.map(x => ex(x.ex).n).join(" ")}`).includes(n)) && (!g || t.items.some(x => ex(x.ex).g === g)));
  if (g) list = list.map(t => [t, t.items.filter(x => ex(x.ex).g === g).length]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  $("#tcount").textContent = n || g ? (list.length ? `${plural(list.length, "séance")}${g ? " pour " + grp(g).a : ""}` : "") : "";
  ul.innerHTML = fr(list.map(tplRow).join("") || `<li class="mut">${S.tpls.length ? "Aucune séance ne correspond." : "Aucune séance enregistrée."}</li>`);
}
// rang de l'exercice k parmi ceux du même groupe dans la séance en édition
function draftPos(items, k) { const g = ex(items[k].ex).g; let n = 0; for (let i = 0; i <= k; i++) if (ex(items[i].ex).g === g) n++; return n; }
function posHint(it, k, pos) {
  const u = usual(it.ex, pos);
  if (u) {
    const t = topSet(u.sets, it.ex);
    return `<span class="ph">Dernière fois à cette position (${rel(u.at)}) : <b>${fmtSets(u.sets, it.ex)}</b>${t.kg !== it.kg ? ` <button class="link" data-a="use" data-k="${k}" data-id="${t.kg}">Reprendre ${t.kg ? kgL(t.kg, it.ex) : "0 kg"}</button>` : ""}</span>`;
  }
  const l = lastOf(it.ex);
  return `<span class="ph mut">${l ? `Jamais fait en ${ordF(pos)} position. En ${ordF(l.pos)} position (${rel(l.at)}) : ${fmtSets(l.sets, it.ex)}` : "Jamais fait"}</span>`;
}
function vTpl() {
  const d = U.draft, n = d.items.length;
  const rows = d.items.map((it, k) => {
    const e = ex(it.ex), pos = draftPos(d.items, k);
    return `<li class="row"><div class="grow tx"><b>${k + 1}. ${esc(e.n)}</b><span class="mut">${ord(pos)} exercice pour ${esc(grp(e.g).a)}</span>${posHint(it, k, pos)}
    <div class="trio"><label>Séries<input id="d-${k}-sets" data-in="sets" data-k="${k}" inputmode="numeric" autocomplete="off" value="${it.sets}"></label><label>${isTime(it.ex) ? "Secondes" : "Reps"}<input id="d-${k}-reps" data-in="reps" data-k="${k}" inputmode="numeric" autocomplete="off" value="${it.reps}"></label><label>${isAssist(it.ex) ? "Aide (kg)" : "Kg"}<input id="d-${k}-kg" data-in="kg" data-k="${k}" inputmode="decimal" autocomplete="off" value="${num(it.kg)}"></label></div></div>
    <div class="mv"><button class="ico" data-a="up" data-k="${k}"${k ? "" : " disabled"} aria-label="Monter">${IC.up}</button><button class="ico" data-a="down" data-k="${k}"${k < n - 1 ? "" : " disabled"} aria-label="Descendre">${IC.down}</button><button class="ico" data-a="rm" data-k="${k}" aria-label="Retirer">${IC.x}</button></div></li>`;
  }).join("");
  return `<header class="top bar">${backBtn()}<h1 class="sm">${d.id ? "Modifier la séance" : "Nouvelle séance"}</h1></header>
  <label class="fld">Nom de la séance<input id="tpl-name" value="${esc(d.name)}" maxlength="60" placeholder="Ex. Haut du corps" autocomplete="off"></label>
  <p class="mut intro" style="margin-top:12px">Dans l'ordre de passage : séries, répétitions et charge prévues. Pour chaque exercice, la charge de la dernière fois à la même position.</p>
  <ol class="list">${rows || '<li class="mut">Aucun exercice pour l\'instant.</li>'}</ol>
  <div class="actions"><button class="btn big" data-a="tpladd">${IC.plus}Ajouter un exercice</button><button class="btn big pri" data-a="tplsave">Enregistrer la séance</button>${d.id ? '<button class="btn danger" data-a="tpldel">Supprimer la séance</button>' : ""}</div>`;
}

function restPanel() {
  const el = (Date.now() - S.live.rest.at) / 1000, go = el >= S.rest;
  return `<section class="rest${go ? " go" : ""}" id="rest" aria-label="Récupération">
    <div class="ringw"><svg class="ring" viewBox="0 0 120 120" aria-hidden="true"><circle class="tr" cx="60" cy="60" r="52"/><circle class="pg" id="ring" cx="60" cy="60" r="52" stroke-dasharray="${RING.toFixed(1)}" style="stroke-dashoffset:${(RING * (1 - Math.min(1, el / S.rest))).toFixed(1)}"/></svg>
    <div class="rt"><b id="rest-t">${mmss(el)}</b><span id="rest-l">${go ? "C'est reparti" : "Récupération"}</span></div></div>
    <div class="tg"><button class="btn" data-a="rt-" aria-label="Objectif moins 15 secondes">−15 s</button><span>Objectif <b id="rest-goal">${mmss(S.rest)}</b></span><button class="btn" data-a="rt+" aria-label="Objectif plus 15 secondes">+15 s</button></div>
    <button class="btn big sec" data-a="resumeset">Reprendre</button></section>`;
}
function editList() {
  const L = S.live, n = L.items.length;
  return `<p class="mut intro">Changez l'ordre, retirez ou ajoutez des exercices. Ceux déjà commencés restent dans la séance.</p>
  <ol class="list">${L.items.map((x, k) => `<li class="row"><div class="grow tx"><b>${esc(ex(x.ex).n)}</b><span class="mut">${x.sets.length ? `${plural(x.sets.length, "série")} faite${x.sets.length > 1 ? "s" : ""}` : "À faire"}</span></div>
    <button class="ico" data-a="lup" data-k="${k}"${k ? "" : " disabled"} aria-label="Monter">${IC.up}</button><button class="ico" data-a="ldown" data-k="${k}"${k < n - 1 ? "" : " disabled"} aria-label="Descendre">${IC.down}</button>${x.sets.length ? '<span class="ico"></span>' : `<button class="ico" data-a="lrm" data-k="${k}" aria-label="Retirer">${IC.x}</button>`}</li>`).join("")}</ol>
  <div class="actions"><button class="btn big" data-a="sug">${IC.plus}Ajouter un exercice</button><button class="btn big pri" data-a="edit">Terminé</button></div>`;
}
function vLive() {
  const L = S.live;
  const head = `<header class="top bar"><button class="ico" data-a="min" aria-label="Revenir à l'accueil (la séance continue)">${IC.back}</button>
    <div class="grow tx"><b>${esc(L.name)}</b><span class="mut" id="l-clock">${liveClock()}</span></div>
    <button class="btn" data-a="edit" aria-pressed="${U.edit}">${U.edit ? "Terminé" : "Modifier"}</button></header>`;
  if (U.edit) return head + editList();
  const it = L.items[L.i];
  if (!it) return head + `<div class="empty"><h2>Séance libre</h2><p class="mut">Choisissez votre premier exercice : l'appli vous proposera la suite.</p><button class="btn big pri" data-a="sug">Choisir un exercice</button><button class="btn" data-a="fin">Finir ma séance</button></div>`;
  const pills = `<nav class="pills" aria-label="Exercices de la séance">${L.items.map((x, k) => `<button class="pill${k === L.i ? " cur" : ""}${x.sets.length ? " done" : ""}" data-a="go" data-k="${k}"${k === L.i ? ' aria-current="step"' : ""}>${x.sets.length ? IC.check : ""}${esc(ex(x.ex).n)}</button>`).join("")}<button class="pill" data-a="sug">${IC.plus}Ajouter</button></nav>`;
  const e = ex(it.ex), g = grp(e.g), pos = posOf(L.i), u = usual(it.ex, pos), l = u ? null : lastOf(it.ex), zs = zoneShort(e), rs = rgText(e.id);
  const total = (it.t && it.t.sets) || (u && u.sets.length) || 0;
  const ref = u ? `<p class="ref">Dernière fois à cette position (${rel(u.at)}) : <b>${fmtSets(u.sets, it.ex)}</b></p>`
    : l ? `<p class="ref">Jamais fait à cette position. En ${ordF(l.pos)} position (${rel(l.at)}) : <b>${fmtSets(l.sets, it.ex)}</b></p>`
    : `<p class="ref mut">Première fois : partez sur une ${isTime(it.ex) ? "durée" : "charge"} confortable.</p>`;
  const plan = it.t ? `<p class="ref mut">Prévu : ${planTxt({ ...it.t, ex: it.ex })}</p>` : "";
  const rgl = rs ? `<p class="rgl">Réglages : ${esc(rs)} <button class="link" data-a="rgedit" data-id="${e.id}">Modifier</button></p>`
    : e.rg.length ? `<p class="rgl"><button class="link" data-a="rgedit" data-id="${e.id}">Noter mes réglages</button></p>` : "";
  const card = `<section class="exc"><div class="grow"><h1 class="ex-n">${esc(e.n)}</h1>
    <p class="mut">${esc(g.n)}${zs ? " · " + esc(zs) : ""} · ${ord(pos)} exercice pour ${esc(g.a)}</p>${ref}${plan}${rgl}</div>
    <button class="figbtn" data-a="fiche" data-id="${e.id}" aria-label="Voir la fiche et l'animation de l'exercice">${body([e.z], e.s, SIDE[e.z])}</button></section>`;
  const n = it.sets.length + 1, tm = isTime(it.ex), as = isAssist(it.ex);
  const act = L.rest ? restPanel() : `<section class="inp" aria-label="Série à enregistrer">
    <p class="sn"><span>Série ${n}${total ? ` sur ${total}` : ""}</span>${total && n > total ? '<span class="mut">série en plus</span>' : ""}</p>
    <div class="steps">
      <div class="step"><button data-a="kg-" aria-label="Retirer 2,5 kg">${IC.minus}</button><label><input id="in-kg" inputmode="decimal" autocomplete="off" value="${num(pnum(U.kg))}" aria-label="${as ? "Aide de la machine en kilos" : "Charge en kilos"}"><span>${as ? "kg d'aide" : "kg"}</span></label><button data-a="kg+" aria-label="Ajouter 2,5 kg">${IC.plus}</button></div>
      <div class="step"><button data-a="r-" aria-label="${tm ? "5 secondes de moins" : "Une répétition de moins"}">${IC.minus}</button><label><input id="in-reps" inputmode="numeric" autocomplete="off" value="${Math.round(pnum(U.reps))}" aria-label="${tm ? "Durée en secondes" : "Répétitions"}"><span>${tm ? "secondes" : "reps"}</span></label><button data-a="r+" aria-label="${tm ? "5 secondes de plus" : "Une répétition de plus"}">${IC.plus}</button></div>
    </div>
    <button class="btn big pri" data-a="recup">Série faite · Récup</button></section>`;
  const sets = it.sets.length ? `<ol class="sets" aria-label="Séries faites">${it.sets.map((s, k) => `<li><span class="mut">Série ${k + 1}</span><b>${fmtSets([s], it.ex)}</b><span class="mut">${s.rest != null ? "récup " + mmss(s.rest) : L.rest && L.rest.uid === it.u && L.rest.s === k ? "récup en cours" : ""}</span><button class="ico" data-a="delset" data-k="${k}" aria-label="Supprimer la série ${k + 1}">${IC.x}</button></li>`).join("")}</ol>` : "";
  const foot = `<div class="lfoot"><button class="btn${total && it.sets.length >= total ? " sec" : ""}" data-a="next">${L.i < L.items.length - 1 ? "Exercice suivant" : "Et ensuite ?"}</button><button class="btn" data-a="fin">Finir ma séance</button></div>`;
  return head + pills + card + act + sets + foot;
}

// choix du prochain exercice pendant la séance : mêmes filtres que la page Exercices, liste classée par suggest
function vSug() {
  const started = S.live.items.some(x => x.sets.length);
  return `<header class="top bar">${backBtn()}<h1 class="sm">${started ? "Et maintenant ?" : "Par quoi commencer ?"}</h1></header>
  ${exBrowser()}${started ? '<div class="actions"><button class="btn" data-a="fin">Finir ma séance</button></div>' : ""}`;
}

const radio = (v, label) => `<label class="opt"><input type="radio" name="fc" id="fc-${v}" value="${v}"${U.fc === v ? " checked" : ""}>${label}</label>`;
const nameField = () => `<label class="fld">Nom de la séance<input id="fin-name" value="${esc(U.fn)}" maxlength="60" autocomplete="off"></label>`;
function vFin() {
  const L = S.live, done = doneItems();
  const head = `<header class="top bar">${backBtn("Retour à la séance")}<h1 class="sm">Fin de séance</h1></header>`;
  if (!done.length) return head + '<div class="empty"><p>Aucune série enregistrée pour l\'instant.</p><button class="btn big" data-a="resume">Revenir à la séance</button><button class="btn danger" data-a="discard">Abandonner la séance</button></div>';
  const min = Math.max(1, Math.round((Date.now() - L.start) / 60000)), nsets = done.reduce((a, x) => a + x.sets.length, 0);
  const T = S.tpls.find(t => t.id === L.tpl);
  let q = "";
  if (T) {
    const plan = T.items.map(x => x.ex), did = done.map(x => x.ex);
    if (plan.join() !== did.join()) {
      const add = did.filter(x => !plan.includes(x)), skip = plan.filter(x => !did.includes(x));
      q = `<section class="q"><h2>Vous n'avez pas suivi exactement « ${esc(T.name)} »</h2>
        <ul class="diff">${add.map(id => `<li>Ajouté : ${esc(ex(id).n)}</li>`).join("")}${skip.map(id => `<li>Pas fait : ${esc(ex(id).n)}</li>`).join("")}${add.length || skip.length ? "" : "<li>Ordre des exercices changé</li>"}</ul>
        ${radio("upd", "Mettre à jour la séance avec ce que j'ai fait")}${radio("keep", "Garder la séance telle quelle")}${radio("new", "Enregistrer comme nouvelle séance")}${U.fc === "new" ? nameField() : ""}</section>`;
    }
  } else {
    q = `<section class="q"><h2>Enregistrer ces exercices comme séance ?</h2><p class="mut">Vous pourrez la relancer telle quelle la prochaine fois.</p>
      ${radio("new", "Oui, créer une séance")}${radio("none", "Non merci")}${U.fc === "new" ? nameField() : ""}</section>`;
  }
  return head + `<section class="sum"><div><b>${min}</b><span>min</span></div><div><b>${done.length}</b><span>exercice${done.length > 1 ? "s" : ""}</span></div><div><b>${nsets}</b><span>série${nsets > 1 ? "s" : ""}</span></div><div><b>${num(vol(done))}</b><span>kg soulevés</span></div></section>
  <ul class="list">${done.map(x => `<li class="row"><div class="grow tx"><b>${esc(ex(x.ex).n)}</b><span class="mut">${fmtSets(x.sets, x.ex)}</span></div></li>`).join("")}</ul>
  ${q}<div class="actions"><button class="btn big pri" data-a="finish">Terminer et enregistrer</button><button class="btn" data-a="resume">Revenir à la séance</button></div>`;
}

// récupération moyenne entre les séries d'un exercice
function restAvg(sets) {
  const r = sets.map(x => x.rest).filter(x => x != null);
  return r.length ? `<span class="mut">Récup moyenne ${mmss(r.reduce((a, b) => a + b, 0) / r.length)}</span>` : "";
}
function histRow(h, open) {
  const nsets = h.items.reduce((a, i) => a + i.sets.length, 0), v = vol(h.items);
  return `<li class="row col"><button class="left" data-a="hopen" data-id="${esc(h.id)}" aria-expanded="${!!open}"><span class="d">${esc(dateF(h.at))} · ${Math.max(1, Math.round(h.dur / 60))} min</span><b>${esc(h.name)}</b><span class="mut">${plural(h.items.length, "exercice")} · ${plural(nsets, "série")}${v ? ` · ${num(v)} kg soulevés` : ""}</span></button>
  ${open ? `<ol class="hd ed">${h.items.map((i, k) => { const gg = grp((ex(i.ex) || i).g), n = esc(exName(i.ex, i)); return `<li><div class="tx"><b>${n}</b>${gg ? `<span class="mut">${ord(i.pos)} exercice pour ${esc(gg.a)}</span>` : ""}<span>${fmtSets(i.sets, i.ex)}</span>${restAvg(i.sets)}</div><button class="link" data-a="swap" data-id="${esc(h.id)}" data-k="${k}" aria-label="Changer l'exercice : ${n}">Changer</button></li>`; }).join("")}</ol><button class="btn danger" data-a="hdel" data-id="${esc(h.id)}">Supprimer cette séance</button>` : ""}</li>`;
}
function vHist() {
  const n30 = S.hist.filter(h => h.at > Date.now() - 30 * DAY).length;
  return `<header class="top"><h1>Historique</h1></header>
  ${S.hist.length ? `<p class="mut intro">${plural(n30, "séance")} sur les 30 derniers jours · ${plural(S.hist.length, "séance")} en tout</p>` : ""}
  <ul class="list">${S.hist.map(h => histRow(h, U.open === h.id)).join("") || '<li class="mut">Aucune séance terminée pour l\'instant. Chaque séance terminée s\'affichera ici avec sa durée, les charges et les temps de récupération.</li>'}</ul>`;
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
      ? `<p>Ajoutez l'appli à votre écran d'accueil : elle s'ouvre en plein écran et marche sans connexion.</p><button class="btn big pri" data-a="install">Installer l'appli</button>`
      : isIOS
        ? `<p>Pour l'ouvrir en plein écran depuis l'écran d'accueil, même sans connexion :</p><ol><li>Ouvrez cette page dans Safari.</li><li>Touchez le bouton Partager (carré avec une flèche vers le haut).</li><li>Choisissez « Sur l'écran d'accueil », puis « Ajouter ».</li></ol>`
        : `<p>Pour l'ouvrir en plein écran depuis l'écran d'accueil, même sans connexion :</p><ol><li>Ouvrez le menu du navigateur (⋮ dans Chrome).</li><li>Choisissez « Installer l'application » ou « Ajouter à l'écran d'accueil ».</li></ol>`}</div>`;
  }
  const backup = topLevel
    ? `${S.saved ? `<p class="mut">Dernière sauvegarde exportée ${rel(S.saved)}.</p>` : ""}<div class="actions"><button class="btn" data-a="export">${IC.save}Exporter une sauvegarde</button><button class="btn" data-a="import">${IC.load}Restaurer une sauvegarde</button><button class="btn danger" data-a="wipe">Tout effacer</button></div><input type="file" id="imp" accept=".json,application/json" hidden>`
    : `<p class="mut">L'appli à installer sur votre téléphone : <a class="link" href="${APP_URL}" target="_blank" rel="noopener">${APP_URL.replace("https://", "")}</a></p><div class="actions"><button class="btn danger" data-a="wipe">Tout effacer</button></div>`;
  return `<header class="top bar">${backBtn()}<h1 class="sm">Paramètres</h1></header>
  <ul class="list">${navRow("gym", "Ma salle", `${nEq} équipements sur ${EQUIP_LIST.length} · ${nEx} exercices faisables sur ${EXERCISES.length}`)}
  ${navRow("rgs", "Mes réglages", nRg ? `Réglages notés pour ${plural(nRg, "exercice")}` : "Hauteur du siège, prises, poulie, inclinaison…")}</ul>
  <h2 class="sec-t">Récupération</h2>
  <div class="setrow"><div class="tx"><b>Temps visé entre deux séries</b><span class="mut">Le chrono vibre une fois ce temps atteint.</span></div>
    <div class="tg"><button class="btn" data-a="rt-" aria-label="Moins 15 secondes">−15 s</button><b class="bign">${mmss(S.rest)}</b><button class="btn" data-a="rt+" aria-label="Plus 15 secondes">+15 s</button></div></div>
  ${inst}
  <h2 class="sec-t">Mes données</h2>
  <p class="mut">${nh ? `${plural(nh, "séance")} dans l'historique depuis le ${dateLong(S.hist[nh - 1].at)}` : "Historique vide"} · ${plural(nt, "séance")} enregistrée${nt > 1 ? "s" : ""} · ${plural(S.favs.length, "favori")}.</p>
  ${topLevel ? `<p class="mut">Tout est gardé sur ce téléphone, avec le détail de chaque série (charge, répétitions, heure, récupération). Exportez une sauvegarde de temps en temps pour ne rien perdre et pour retrouver vos données sur un autre appareil.</p>` : ""}
  ${backup}<p class="ver">Appli Sport · version ${VERSION}</p>`;
}
function vGym() {
  const nEx = EXERCISES.filter(avail).length;
  return `<header class="top bar">${backBtn()}<h1 class="sm">Ma salle</h1></header>
  <p class="mut intro">Décochez le matériel absent de votre salle : les exercices qui en ont besoin ne vous seront plus proposés. <b id="gym-n">${nEx} exercices faisables sur ${EXERCISES.length}.</b></p>
  ${EQUIP_CATS.map(([c, label]) => `<h2 class="sub">${label}</h2><ul class="list">${EQUIP_LIST.filter(q => q.cat === c).map(q => {
    const names = EXERCISES.filter(e => e.need.flat().includes(q.id)).map(e => e.n);
    const used = names.length > 3 ? `${names.slice(0, 2).join(", ")} et ${names.length - 2} autres` : names.join(", ");
    return `<li><label class="opt chk"><input type="checkbox" id="eq-${q.id}" data-eq="${q.id}"${has(q.id) ? " checked" : ""}><span class="tx"><b>${esc(q.n)}</b><span class="mut">${esc(used)}</span></span></label></li>`;
  }).join("")}</ul>`).join("")}`;
}
function vRgs() {
  const parts = GROUPS.map(g => {
    const list = EXERCISES.filter(e => e.g === g.id && e.rg.length && avail(e));
    if (!list.length) return "";
    return `<h2 class="sub">${esc(g.n)}</h2><ul class="list">${list.map(e => {
      const rs = rgText(e.id);
      return `<li class="row"><button class="grow left" data-a="rgedit" data-id="${e.id}"><b>${esc(e.n)}</b><span class="mut">${esc(eqShort(e))}</span><span class="${rs ? "rgv" : "mut"}">${rs ? esc(rs) : "À noter : " + esc(e.rg.map(f => REGLAGES[f][1].toLowerCase()).join(", "))}</span></button></li>`;
    }).join("")}</ul>`;
  }).join("");
  return `<header class="top bar">${backBtn()}<h1 class="sm">Mes réglages</h1></header>
  <p class="mut intro">Notez le réglage que vous utilisez d'habitude : il s'affiche à côté du matériel sur la fiche de l'exercice et pendant la séance.</p>${parts}`;
}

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
  m.innerHTML = fr((VIEWS[U.v] || vHome)());
  m.scrollTop = st;
  if (fid) { const el = document.getElementById(fid); if (el) el.focus({ preventScroll: true }); }
  if (U.v === "lib" || U.v === "sug") fillLib();
  if (U.v === "tpls") fillTpls();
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
  tabs(); bar(); wake();
}
function tabs() {
  const t = $("#tabs"), hide = FOCUS.includes(U.v) || !!U.pick;
  t.hidden = hide;
  if (hide) return;
  if (TABS.some(x => x[0] === U.v)) U.tab = U.v;
  t.innerHTML = TABS.map(([v, l, i]) => `<button data-a="tab" data-id="${v}"${U.tab === v ? ' aria-current="page"' : ""}>${i}<span>${l}</span></button>`).join("");
}
function bar() {
  const b = $("#bar"), L = S.live;
  if (!L || FOCUS.includes(U.v) || U.pick) { b.className = ""; b.innerHTML = ""; return; }
  b.className = "on";
  b.innerHTML = fr(`<div class="grow tx"><b>${esc(L.name)}</b><span id="bar-t">${barText()}</span></div><button class="btn pri" data-a="resume">Reprendre</button>`);
}
function top() { $("#main").scrollTop = 0; }
function nav(v, reset) {
  U.sc[U.v] = $("#main").scrollTop;
  if (reset) { U.back = []; U.pick = null; } else if (U.v !== v) U.back.push(U.v);
  U.v = v; render(); top();
}
function back() {
  const prev = U.back.pop() || (S.live ? "live" : U.tab);
  if (U.pick && !["lib", "sug", "fiche"].includes(prev)) U.pick = null;
  U.v = prev; render();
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
function sheet(html) { const s = $("#sheet"); s.innerHTML = fr(`<div class="sh" role="dialog" aria-modal="true">${html}</div>`); s.hidden = false; const b = s.querySelector("button"); if (b) b.focus(); }
function closeSheet() { const s = $("#sheet"); s.hidden = true; s.innerHTML = ""; U.rgId = null; }
const confirmSheet = (title, text, act, label) => sheet(`<h2>${title}</h2><p>${text}</p><button class="btn big pri" data-a="${act}">${label}</button><button class="btn" data-a="close">Annuler</button>`);

// ---------- actions ----------
function setKg(v) { U.kg = Math.max(0, Math.round(v * 100) / 100); const i = $("#in-kg"); if (i) i.value = num(U.kg); }
function setReps(v) { U.reps = Math.max(1, Math.round(v)); const i = $("#in-reps"); if (i) i.value = U.reps; }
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
  flush(); nav("home", true); toast(msg);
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
  const fix = Ts.length ? `<label class="opt chk"><input type="checkbox" id="swap-tpl"${it.plan ? "" : " checked"}><span class="tx"><b>Corriger aussi ${Ts.length > 1 ? "les séances enregistrées" : "la séance enregistrée"}</b><span class="mut">${Ts.map(t => `« ${esc(t.name)} »`).join(", ")}</span></span></label>` : "";
  sheet(`<h2>Changer l'exercice ?</h2>
    <dl class="facts"><dt>Avant</dt><dd class="mut">${esc(exName(it.ex, it))}</dd><dt>Après</dt><dd>${esc(e.n)}</dd><dt>Séries</dt><dd>${fmtSets(it.sets, id)}</dd></dl>
    <p>${it.sets.length > 1 ? "Vos séries sont conservées et serviront" : "Votre série est conservée et servira"} de référence pour le nouvel exercice.</p>${notes.map(t => `<p>${t}</p>`).join("")}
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
  tab: id => { U.pick = null; U.edit = false; U.tab = id; nav(id, true); },
  back: () => back(),
  close: () => closeSheet(),
  undo: () => { if (undoFn) { undoFn(); undoFn = null; $("#toast").className = ""; save(); render(); } },
  fav: id => { const i = S.favs.indexOf(id); if (i >= 0) S.favs.splice(i, 1); else S.favs.push(id); save(); render(); },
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
  fg: id => { const f = flt(); f.g = f.g === id ? "" : id; f.z = ""; f.auto = false; render(); },
  fz: id => { const f = flt(); f.z = f.z === id ? "" : id; f.auto = false; render(); },
  fe: id => { const f = flt(); f.eq = f.eq === id ? "" : id; render(); },
  favf: () => { const f = flt(); f.fav = !f.fav; render(); },
  fall: () => { const f = flt(); f.all = !f.all; fillLib(); },
  tg: id => { U.tg = U.tg === id ? "" : id; render(); },
  start: id => { if (S.live) return busy(); startLive(id); nav("live", true); },
  free: () => { if (S.live) return busy(); startLive(null); nav("live", true); ACT.sug(); },
  freewith: id => { if (S.live) return busy(); startLive(null, [id]); nav("live", true); },
  addlive: id => { addToLive(id); save(); nav("live", true); },
  resume: () => { closeSheet(); U.edit = false; nav("live", true); },
  min: () => { U.edit = false; U.tab = "home"; nav("home", true); },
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
  edit: () => { U.edit = !U.edit; render(); top(); },
  go: (_, k) => { S.live.i = k; save(); render(); top(); },
  "kg-": () => setKg(pnum(U.kg) - 2.5),
  "kg+": () => setKg(pnum(U.kg) + 2.5),
  "r-": () => setReps(pnum(U.reps) - stepR()),
  "r+": () => setReps(pnum(U.reps) + stepR()),
  recup: () => {
    const L = S.live, it = L.items[L.i], kg = Math.max(0, pnum(U.kg)), reps = Math.round(pnum(U.reps));
    if (reps < 1) { toast(isTime(it.ex) ? "Indiquez la durée tenue" : "Indiquez au moins 1 répétition"); return; }
    it.sets.push({ kg, reps, rest: null, at: Date.now() });
    L.rest = { at: Date.now(), uid: it.u, s: it.sets.length - 1, buzz: false };
    save(); render();
  },
  resumeset: () => { endRest(); save(); render(); },
  "rt-": () => { S.rest = Math.max(15, S.rest - 15); save(); if (U.v === "set") render(); else tick(); },
  "rt+": () => { S.rest = Math.min(600, S.rest + 15); save(); if (U.v === "set") render(); else tick(); },
  delset: (_, k) => {
    const L = S.live, it = L.items[L.i], s = it.sets[k], r = L.rest ? { ...L.rest } : null;
    it.sets.splice(k, 1);
    if (L.rest && L.rest.uid === it.u) { if (L.rest.s === k) L.rest = null; else if (L.rest.s > k) L.rest.s--; }
    save(); render();
    toast(`Série ${k + 1} supprimée`, () => { it.sets.splice(k, 0, s); L.rest = r; });
  },
  next: () => { const L = S.live; if (L.i < L.items.length - 1) { L.i++; save(); render(); top(); } else ACT.sug(); },
  sug: () => { U.edit = false; U.pick = "live"; U.fp = noF(liveGroup()); nav("sug"); },
  pickadd: id => {
    if (U.pick === "hist") askSwap(id);
    else if (U.pick === "tpl" && U.draft) {
      U.draft.items.push(tplItem(id, samePos(U.draft.items, ex(id).g)));
      U.pick = null; U.back = ["tpls"]; U.v = "tpl"; render();
      $("#main").scrollTop = 1e6;
      toast(`${ex(id).n} ajouté`);
    } else { U.pick = null; addToLive(id); save(); nav("live", true); }
  },
  lup: (_, k) => { const L = S.live, cur = L.items[L.i]; if (moveIn(L.items, k, -1)) { L.i = L.items.indexOf(cur); save(); render(); } },
  ldown: (_, k) => { const L = S.live, cur = L.items[L.i]; if (moveIn(L.items, k, 1)) { L.i = L.items.indexOf(cur); save(); render(); } },
  lrm: (_, k) => {
    const L = S.live, cur = L.items[L.i], [x] = L.items.splice(k, 1);
    L.i = cur === x ? Math.min(k, Math.max(0, L.items.length - 1)) : L.items.indexOf(cur);
    save(); render();
    toast(`${ex(x.ex).n} retiré`, () => { L.items.splice(k, 0, x); L.i = L.items.indexOf(cur); });
  },
  fin: () => {
    const L = S.live;
    if (!L) return;
    const T = S.tpls.find(t => t.id === L.tpl);
    U.fc = T ? "upd" : "new";
    U.fn = T ? `${T.name} (variante)` : `Séance du ${new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`;
    closeSheet(); U.edit = false; nav("fin");
  },
  finish: () => finish(),
  discard: () => confirmSheet("Abandonner la séance ?", "Les séries saisies ne seront pas enregistrées.", "discardok", "Abandonner"),
  discardok: () => { const L = S.live; S.live = null; closeSheet(); save(); U.tab = "home"; nav("home", true); toast("Séance abandonnée", () => { S.live = L; }); },
  newtpl: () => { U.draft = { id: null, name: "", items: [] }; nav("tpl"); },
  tpl: id => { const t = S.tpls.find(x => x.id === id); if (!t) return; U.draft = JSON.parse(JSON.stringify(t)); nav("tpl"); },
  tpladd: () => { U.pick = "tpl"; U.fp = noF(); nav("lib"); },
  up: (_, k) => { if (moveIn(U.draft.items, k, -1)) render(); },
  down: (_, k) => { if (moveIn(U.draft.items, k, 1)) render(); },
  rm: (_, k) => { const [x] = U.draft.items.splice(k, 1); render(); toast(`${ex(x.ex).n} retiré`, () => U.draft && U.draft.items.splice(k, 0, x)); },
  use: (kg, k) => { const it = U.draft && U.draft.items[k]; if (it) { it.kg = pnum(kg); render(); } },
  tplsave: () => {
    const d = U.draft;
    d.name = d.name.trim() || "Ma séance";
    if (!d.items.length) { toast("Ajoutez au moins un exercice"); return; }
    if (d.id) { const i = S.tpls.findIndex(t => t.id === d.id); if (i >= 0) S.tpls[i] = d; else S.tpls.push(d); }
    else { d.id = uid(); S.tpls.push(d); }
    U.draft = null; U.tab = "tpls"; save(); nav("tpls", true); toast(`Séance « ${d.name} » enregistrée`);
  },
  tpldel: () => confirmSheet(`Supprimer « ${esc(U.draft.name)} » ?`, "L'historique des séances déjà faites est conservé.", "tpldelok", "Supprimer"),
  tpldelok: () => {
    const i = S.tpls.findIndex(t => t.id === U.draft.id);
    closeSheet();
    if (i < 0) return;
    const [t] = S.tpls.splice(i, 1);
    U.draft = null; save(); nav("tpls", true);
    toast(`Séance « ${t.name} » supprimée`, () => S.tpls.splice(i, 0, t));
  },
  hopen: id => { U.open = U.open === id ? null : id; if (U.v !== "hist") { U.tab = "hist"; nav("hist", true); } else render(); },
  hdel: id => {
    const h = S.hist.find(x => x.id === id), T = h && S.tpls.find(t => t.id === h.tpl);
    if (h) confirmSheet("Supprimer cette séance ?", `« ${esc(h.name)} » (${lc(dateF(h.at))}) sera retirée de l'historique, et ses charges ne serviront plus de référence.${T ? ` La séance enregistrée « ${esc(T.name)} » reste dans l'onglet Séances.` : ""}`, "hdelok", "Supprimer");
  },
  hdelok: () => {
    const i = S.hist.findIndex(h => h.id === U.open); // le bouton n'est affiché que dans la séance ouverte
    closeSheet();
    if (i < 0) return;
    const [h] = S.hist.splice(i, 1);
    U.open = null; reprep(); save(); render();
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
    nav("hist", true); $("#main").scrollTop = U.sc.hist || 0;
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
  wipeok: () => { S = { ...fresh(), rest: S.rest, ui: S.ui, gym: { off: S.gym.off, rg: {} } }; closeSheet(); flush(); U.tab = "home"; nav("home", true); toast("Tout est effacé"); },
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
document.addEventListener("click", e => {
  const b = e.target.closest("[data-a]");
  if (!b) { if (e.target.id === "sheet") closeSheet(); return; }
  if (b.disabled) return;
  const f = ACT[b.dataset.a];
  if (f) f(b.dataset.id, Number(b.dataset.k));
});
document.addEventListener("input", e => {
  const t = e.target;
  if (t.id === "q") {
    const f = flt();
    f.q = t.value;
    if (f.auto && f.q.trim()) { f.g = f.z = ""; f.auto = false; $("#fchips").innerHTML = filterChips(); } // chercher partout, pas seulement dans le muscle présélectionné
    fillLib();
  }
  else if (t.id === "tq") { U.tq = t.value; fillTpls(); }
  else if (t.id === "in-kg") U.kg = t.value;
  else if (t.id === "in-reps") U.reps = t.value;
  else if (t.id === "tpl-name" && U.draft) U.draft.name = t.value;
  else if (t.id === "fin-name") U.fn = t.value;
  else if (t.dataset.in && U.draft) {
    const it = U.draft.items[Number(t.dataset.k)], f = t.dataset.in;
    if (it) it[f] = f === "kg" ? Math.max(0, pnum(t.value)) : Math.max(1, Math.round(pnum(t.value)));
  }
});
document.addEventListener("change", e => {
  const t = e.target;
  if (t.name === "fc") { U.fc = t.value; render(); }
  else if (t.dataset.eq) { if (t.checked) delete S.gym.off[t.dataset.eq]; else S.gym.off[t.dataset.eq] = true; save(); render(); }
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
  render();
  save();
  pwa();
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ S, U }));
if (hot && hot.ready) { hot.ready(boot); setTimeout(() => boot({}), 1500); } else boot(hot && hot.data);
}
