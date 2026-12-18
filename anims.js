// Poses des animations, lues par anim.js. Pour chaque exercice :
// v : "side" (profil) ou "front" (face ; back: true = de dos) ; F : -1 si la figure regarde vers la gauche
// (allongée sur le dos tête à droite, inclinée vers la gauche…) ; props : matériel ; A, B (et M) : poses ;
// tech : données techniques affichées ; con : sens de l'effort ("AB" ou "BA") ; load : point qui porte la charge.
// Pose de profil : h hanche, t angle du buste, hd / hdo / hdT cible de la main (absolue, depuis l'épaule, repère du buste),
// ar angles du bras, eb / ebT direction du coude, ft cible de la cheville, lg angles de la jambe, kb direction du genou,
// fo angle du pied, cv courbure du dos, nk inclinaison de la tête ; suffixe 2 = membre du côté opposé.
// Pose de face : sy épaules, hy hanches, hd / ar / sw bras, kn genou, ft cheville, rot rotation de la figure.
(function () {
"use strict";
const STAND = { h: [99, 89.5], t: -90, ft: [100, 144], kb: [1, 0], fo: 0 };
const A = {};
const clone = o => JSON.parse(JSON.stringify(o));
// variante d'une animation : les poses A, B et M sont fusionnées, le reste remplacé
function V(base, over) {
  const b = clone(A[base]), o = clone(over);
  for (const k of ["A", "B", "M"]) if (o[k]) { b[k] = { ...(b[k] || {}), ...o[k] }; delete o[k]; }
  return Object.assign(b, o);
}

// ---------- pectoraux ----------
A["dc-barre"] = { v: "side", F: -1, props: [["rect", 40, 110.5, 100, 6], ["line", 50, 116.5, 50, 148, 4], ["line", 130, 116.5, 130, 148, 4], ["plate", "hand", 0, 0, 11]],
  A: { h: [78, 103], t: 0, hd: [118, 61], eb: [-0.3, 1], ft: [52, 144], kb: [-1, -1], fo: 180 }, B: { hd: [111, 93] },
  tech: ["elbow", "path"], con: "BA", tn: "Barre au-dessus du bas des pectoraux en bas, au-dessus des épaules bras tendus." };
A["di-halteres"] = { v: "side", F: -1, props: [["line", 55, 120, 88, 120, 6], ["line", 85.5, 117, 130.5, 79, 6], ["line", 68, 123, 68, 148, 4], ["line", 112, 97, 112, 148, 4], ["db", "hand"]],
  A: { h: [78, 108], t: -40, hd: [108.6, 41], eb: [-0.3, 1], ft: [45, 144], kb: [-1, -1], fo: 180 }, B: { hd: [103.5, 76], us: 0.71 },
  tech: ["elbow", { k: "torso", ref: "h", lab: "Banc" }, "path"], con: "BA" };
A["ecarte-poulie"] = { v: "front", props: [["post2", 186, 6, 148, 4], ["cable2", 182, 12], ["handle2"]],
  A: { sy: 52, hy: 92, ar: [-5, 5], ft: [112, 144], kb: [1, 0] }, B: { ar: [105, 115] },
  tech: ["shoulder", "path"] };
A["pec-deck"] = { v: "front", props: [["rect", 86, 30, 28, 72], ["rect", 78, 100, 44, 7], ["line", 100, 107, 100, 148, 5], ["handle2"]],
  A: { sy: 56, hy: 96, sw: 0, bend: 30, dy: 2, kn: [113, 108], ft: [114, 144] }, B: { sw: 88 },
  tech: [{ k: "sw", lab: "Bras / plan des épaules" }] };
A["dips"] = { v: "side", props: [["line", 58, 84, 150, 84, 5], ["line", 66, 84, 66, 148, 4], ["line", 142, 84, 142, 148, 4]],
  A: { h: [91.6, 77.5], t: -70, hd: [104, 82], eb: [-1, -0.3], ft: [70, 115], kb: [1, 0.3], fr: -40 }, B: { h: [98.3, 96.6], t: -50, ft: [78, 132] },
  tech: ["elbow", "torso", "path"], con: "BA", load: "shoulder" };

// ---------- dos ----------
A["tractions"] = { v: "front", back: true, ground: false, props: [["line", 34, 20, 166, 20, 4]],
  A: { sy: 58.9, hy: 98.9, hd: [136, 22], eb: [1, 1], kn: [109, 125], ft: [105, 143] }, B: { sy: 22, hy: 62, kn: [109, 88], ft: [105, 106] },
  tech: ["elbow", "path"], load: "shoulder" };
A["tirage-vertical"] = { v: "front", back: true, props: [["stack", 92, 2, 16, 22], ["cablec", 100, 2], ["bar2", 10], ["rect", 80, 108, 40, 7], ["line", 100, 115, 100, 148, 5], ["rect", 84, 99, 32, 7, "f"]],
  A: { sy: 62, hy: 102, hd: [136, 25], eb: [0.4, 1], kn: [113, 112], ft: [114, 144] }, B: { hd: [140, 60] },
  tech: ["elbow", "path"] };
A["rowing-barre"] = { v: "side", props: [["plate", "hand", 0, 0, 12]],
  A: { h: [82, 95], t: -35, hd: [114, 114], eb: [-0.3, -1], ft: [100, 144], kb: [1, 0], fo: 0 }, B: { hd: [100, 96] },
  tech: ["elbow", "torso", { k: "path", ref: "t" }] };
A["tirage-horizontal"] = { v: "side", props: [["rect", 30, 119, 92, 6], ["line", 40, 125, 40, 148, 4], ["line", 114, 125, 114, 148, 4], ["line", 124, 100, 124, 128, 4], ["line", 152, 18, 152, 148, 5], ["cable", 152, 108, "hand"], ["vbar", "f"]],
  A: { h: [66, 112], t: -78, hd: [112, 93], eb: [0, 1], ft: [118, 114], kb: [0, -1], fo: -75 }, B: { t: -92, hd: [82, 98], eb: [-1, 0.2] },
  tech: ["elbow", "torso", { k: "path", ref: "t" }] };
A["sdt"] = { v: "side", props: [["plate", "hand", 0, 0, 13]],
  A: { h: [73.4, 113], t: -30, hd: [103, 135], eb: [0, 1], ft: [98, 144], kb: [1, -0.3], fo: 0 }, B: { h: [96, 90], t: -88, hd: [98, 92] },
  tech: ["hip", "knee", "torso"] };

// ---------- épaules ----------
A["dev-militaire"] = { v: "front", props: [["rect", 88, 44, 24, 60], ["rect", 78, 108, 44, 7], ["line", 100, 115, 100, 148, 5], ["db2"]],
  A: { sy: 62, hy: 102, hd: [138, 58], eb: [0.3, 1], kn: [113, 112], ft: [114, 144] }, B: { hd: [121, 20] },
  tech: ["elbow", "shoulder", "path"] };
A["elev-lat"] = { v: "front", props: [["dbe2"]],
  A: { sy: 52, hy: 92, ar: [80, 84], ft: [112, 144], kb: [1, 0] }, B: { ar: [-4, 6] },
  tech: ["shoulder", "elbow"] };
A["oiseau-machine"] = { v: "front", back: true, cap: "Vue de dos", props: [["rect", 86, 36, 28, 64], ["rect", 78, 102, 44, 7], ["line", 100, 109, 100, 148, 5], ["handle2"]],
  A: { sy: 56, hy: 96, sw: 92, bend: 12, dy: 2, kn: [113, 108], ft: [114, 144] }, B: { sw: 0, bend: 6 },
  tech: [{ k: "sw", lab: "Bras / plan des épaules" }] };
A["face-pull"] = { v: "side", props: [["line", 188, 6, 188, 148, 5], ["cable", 184, 40, "hand"], ["rope"]],
  A: { ...STAND, hd: [140, 46], eb: [0, 1] }, B: { hd: [101, 38], eb: [-0.2, -1], us: 0.6, fs: 0.85 },
  tech: ["elbow", "shoulder", { k: "path", ref: "t" }] };

// ---------- biceps ----------
A["curl-barre"] = { v: "side", props: [["plate", "hand", 0, 0, 8, "f"]],
  A: { ...STAND, ar: [95, 92] }, B: { ar: [95, -62] },
  tech: ["elbow", "shoulder"], tn: "Coudes collés au buste : l'angle de l'épaule reste presque constant." };
A["curl-marteau"] = V("curl-barre", { props: [["dbh", "hand"]] });
A["curl-incline"] = { v: "side", props: [["line", 74, 120, 104, 120, 6], ["line", 79.5, 117, 51.5, 69, 6], ["line", 88, 123, 88, 148, 4], ["db", "hand"]],
  A: { h: [84, 110], t: -120, ar: [90, 90], ft: [118, 144], kb: [0, -1], fo: 0 }, B: { ar: [90, -62] },
  tech: ["elbow", "shoulder", { k: "torso", ref: "h", lab: "Banc" }] };

// ---------- triceps ----------
A["ext-poulie"] = { v: "side", props: [["line", 134, 4, 134, 148, 5], ["cable", 130, 10, "hand"], ["vbar", "f"]],
  A: { ...STAND, t: -84, ar: [86, -20] }, B: { ar: [86, 85] },
  tech: ["elbow", "shoulder"] };
A["ext-nuque"] = { v: "side", props: [["db", "hand", 5.2, "m"]],
  A: { ...STAND, ar: [-95, 120] }, B: { ar: [-95, 272] },
  tech: ["elbow", "shoulder"] };
A["barre-front"] = { v: "side", F: -1, props: [["rect", 40, 110.5, 100, 6], ["line", 50, 116.5, 50, 148, 4], ["line", 130, 116.5, 130, 148, 4], ["plate", "hand", 0, 0, 8, "f"]],
  A: { h: [78, 103], t: 0, ar: [-80, -88], ft: [52, 144], kb: [-1, -1], fo: 180 }, B: { ar: [-80, 41] },
  tech: ["elbow", "shoulder"], con: "BA" };

// ---------- quadriceps ----------
A["squat"] = { v: "side", props: [["plate", "hand", 0, 0, 13]],
  A: { h: [99, 89.5], t: -88, hd: [96.6, 48.5], eb: [-1, 1], us: 0.8, fs: 0.85, ft: [100, 144], kb: [1, 0], fo: 0 }, B: { h: [74, 118], t: -52, hd: [94.2, 85.5], kb: [1, -0.2] },
  tech: ["knee", "hip", "torso"], con: "BA" };
A["presse"] = { v: "side", props: [["line", 97, 119, 161, 55, 5], ["line", 140, 76, 140, 148, 4], ["line", 104, 112, 104, 148, 4], ["line", 64, 128, 19, 102, 6], ["line", 60, 128, 86, 128, 6], ["line", 50, 121, 50, 148, 4], ["platform", "ankle", 45, 34, 2.6, -9.3], ["plate", "ankle", 18, -14, 9]],
  A: { h: [70, 118], t: -150, hd: [60, 126], eb: [0, 1], ft: [97.2, 90.8], kb: [-0.5, -1], fo: -135 }, B: { ft: [107.8, 80.2] },
  tech: ["knee", "hip", { k: "path", lab: "Poussée" }], load: "ankle" };
A["leg-ext"] = { v: "side", props: [["rect", 62, 107, 46, 6], ["line", 71, 105, 67, 51, 6], ["line", 80, 113, 80, 148, 4], ["line", 112, 113, 112, 148, 4], ["circ", 108, 101, 3], ["padl", "ankle", -3, -7, 5]],
  A: { h: [80, 100], t: -94, hd: [84, 104], eb: [0, 1], lg: [0, 95] }, B: { lg: [0, -5] },
  tech: ["knee"] };

// ---------- ischios ----------
A["leg-curl"] = { v: "side", props: [["rect", 58, 105.5, 112, 6], ["line", 66, 111.5, 66, 148, 4], ["line", 162, 111.5, 162, 148, 4], ["padl", "ankle", -4, 6.5, 5]],
  A: { h: [88, 98], t: 0, ar: [25, 20], us: 0.6, lg: [180, 180] }, B: { lg: [180, 295] },
  tech: ["knee"] };
A["sdt-roumain"] = { v: "side", props: [["plate", "hand", 0, 0, 13]],
  A: { h: [98, 91], t: -88, hd: [100, 92], eb: [0, 1], ft: [96, 144], kb: [1, 0], fo: 0 }, B: { h: [77, 94], t: -18, hd: [113, 123] },
  tech: ["hip", "knee", "torso"], con: "BA" };

// ---------- fessiers ----------
A["hip-thrust"] = { v: "side", props: [["rect", 26, 124, 40, 6], ["line", 32, 130, 32, 148, 4], ["line", 60, 130, 60, 148, 4], ["plate", "hand", 0, 0, 12]],
  A: { h: [91.9, 137.2], t: -148, hd: [94, 129], eb: [0, -1], ft: [126, 144], kb: [0.3, -1], fo: 0 }, B: { h: [98, 116], t: -180, hd: [100, 108] },
  tech: ["hip", "knee", { k: "torso", ref: "h" }] };

// ---------- mollets ----------
A["mollets-debout"] = { v: "side", props: [["rect", 100, 141, 26, 7], ["line", 136, 10, 136, 148, 5], ["hline", "shoulder", -6, 136, 4], ["pad", "shoulder", 2, -7, 4.5]],
  A: { h: [95, 87], t: -90, hd: [104, 44], eb: [0.3, 1], ft: [96, 141], kb: [1, 0], fo: -20 }, B: { h: [99, 75.5], hd: [108, 32.5], ft: [100.8, 129.8], fo: 66 },
  tech: ["ankle"] };

// ---------- abdos ----------
A["crunch"] = { v: "side", F: -1, props: [],
  A: { h: [88, 139], t: 0, hdT: [6, -4], ebT: [1, 0.2], ft: [54, 144], kb: [0, -1], fo: 180 }, B: { t: -28, cv: 4, nk: 12 },
  tech: [{ k: "torso", ref: "h" }, "hip"] };
A["releve-jambes"] = { v: "side", ground: false, props: [["line", 60, 4, 140, 4, 4]],
  A: { h: [100, 88], t: -90, hd: [100, 6], eb: [0, 1], lg: [90, 90] }, B: { h: [103, 87], t: -96, lg: [-18, 72], cv: 3 },
  tech: ["hip", "knee"] };

// ======================================================================
// Bibliothèque élargie (V3)
// ======================================================================
const BENCH = [["rect", 40, 110.5, 100, 6], ["line", 50, 116.5, 50, 148, 4], ["line", 130, 116.5, 130, 148, 4]];
const INCL = [["line", 55, 120, 88, 120, 6], ["line", 85.5, 117, 130.5, 79, 6], ["line", 68, 123, 68, 148, 4], ["line", 112, 97, 112, 148, 4]];
const ROWB = [["rect", 34, 118.5, 102, 6], ["line", 42, 124.5, 42, 148, 4], ["line", 128, 124.5, 128, 148, 4]];
// corps gainé (pompes, gainage…) : chevilles en a, corps incliné de deg degrés au-dessus de l'horizontale
const plank = (a, deg) => { const r = deg * Math.PI / 180; return { h: [a[0] + 55 * Math.cos(r), a[1] - 55 * Math.sin(r)], t: -deg, lg: [180 - deg, 180 - deg] }; };
const SPLANK = { tech: ["elbow", "body", { k: "path", lab: "Trajectoire des épaules" }], con: "BA", load: "shoulder" };

// ---------- pectoraux ----------
A["dc-barre"].B.us = 0.55;
A["dc-halteres"] = V("dc-barre", { props: [...BENCH, ["db", "hand"]], B: { hd: [113, 98], us: 0.5 },
  tn: "Haltères descendus sur les côtés de la poitrine, coudes à environ 45° du buste." });
A["dc-smith"] = V("dc-barre", { props: [["rails", 109.5, 8, 148, 5], ...BENCH, ["plate", "hand", 0, 0, 11]], A: { hd: [112, 61] }, B: { hd: [112, 93] },
  tn: "Trajectoire verticale guidée : placez le banc pour que la barre arrive sur le bas des pectoraux." });
A["di-barre"] = V("di-halteres", { props: [...INCL, ["plate", "hand", 0, 0, 11]], B: { hd: [103.5, 74], us: 0.6 },
  tn: "Barre sur le haut des pectoraux en bas, au-dessus des épaules bras tendus." });
A["di-smith"] = V("di-barre", { props: [["rails", 102.5, 6, 148, 5], ...INCL, ["plate", "hand", 0, 0, 11]], A: { hd: [105, 41] }, B: { hd: [105, 74] },
  tn: "Trajectoire verticale guidée : la barre arrive sur le haut des pectoraux." });
A["dd-barre"] = { v: "side", F: -1, props: [["padline", 59, 104, 116, 122.6, 6], ["line", 64, 106, 64, 148, 4], ["line", 110, 121, 110, 148, 4], ["line", 50, 92, 50, 148, 4], ["circ", 48.5, 93, 4], ["circ", 46.5, 111, 3.6], ["plate", "hand", 0, 0, 11]],
  A: { h: [70, 96], t: 18, hd: [108, 66], eb: [-0.3, 1], lg: [200, 95], fo: 175 }, B: { hd: [101, 93], us: 0.55 },
  tech: ["elbow", "path"], con: "BA", tn: "Tête plus basse que le bassin ; la barre descend sur le bas des pectoraux." };
A["chest-press"] = { v: "side", props: [["padline", 68, 104, 66.5, 52, 6], ["rect", 58, 108, 44, 6], ["line", 80, 114, 80, 148, 4], ["link", 112, 14, "hand", 3], ["vh", "hand"]],
  A: { h: [80, 100], t: -92, hd: [99, 66], eb: [-1, 0.4], us: 0.7, ft: [112, 144], kb: [1, 0], fo: 0 }, B: { hd: [118, 67.5], us: 1 },
  tech: ["elbow", "path"], tn: "Poignées à hauteur du milieu des pectoraux, dos plaqué au dossier." };
A["pompes"] = { v: "side", props: [],
  A: { ...plank([40, 139], 22.9), hd: [125, 144.5], eb: [-1, -1], us: 0.85, wa: 86, fo: 72 }, B: { ...plank([40, 139], 4.8), us: 0.7 },
  ...SPLANK, tn: "Corps gainé et aligné ; coudes à environ 45° du buste." };
A["pompes-surelevees"] = { v: "side", props: [["box", 14, 125.5, 36, 22.5]],
  A: { ...plank([36, 116], 7.9), hd: [127, 144.5], eb: [-1, -1], us: 0.85, wa: 86, fo: 70 }, B: { ...plank([36, 116], -8), us: 0.7 },
  ...SPLANK, tn: "Pieds sur un banc : plus les pieds sont hauts, plus le haut des pectoraux travaille." };
A["dips-assistes"] = { v: "side", props: [["line", 58, 84, 150, 84, 5], ["line", 66, 84, 66, 148, 4], ["line", 142, 84, 142, 148, 4], ["jline", "knee", -24, 6.5, 4, 6.5, 6], ["link", 46, 148, "knee", 3, -16, 9]],
  A: { h: [92.3, 78.6], t: -70, hd: [104, 82], eb: [-1, -0.3], ft: [68, 107], kb: [1, 0.3], fo: 160 }, B: { h: [98.3, 96.6], t: -50, ft: [74, 125] },
  tech: ["elbow", "torso", "path"], con: "BA", load: "shoulder", tn: "Genoux sur la plateforme : la machine compense une partie du poids du corps." };
A["ecarte-halteres"] = { v: "front", cap: "Vue de dessus", ground: false, props: [["rect", 84, 20, 32, 88], ["dbv2"]],
  A: { sy: 46, hy: 86, hdy: 32, sw: 88, bend: 14, dy: 2, kn: [112, 111], ft: [115, 121] }, B: { sw: 4, bend: 22 },
  tech: [{ k: "sw", lab: "Bras / plan des épaules" }], tn: "Coudes légèrement fléchis et fixes ; descendez jusqu'à l'horizontale des épaules." };
A["ecarte-incline"] = V("ecarte-halteres", { cap: "Vue de dessus · banc incliné", props: [["rect", 84, 26, 32, 56], ["rect", 82, 82, 36, 22], ["dbv2"]],
  A: { sy: 52, hy: 84, hdy: 39, kn: [112, 108], ft: [115, 118] } });
A["ecarte-poulie-mi"] = { v: "front", props: [["post2", 186, 6, 148, 4], ["cable2", 182, 56], ["handle2"]],
  A: { sy: 52, hy: 92, sw: 0, bend: 16, dy: 0, ft: [112, 144], kb: [1, 0] }, B: { sw: 84, bend: 22 },
  tech: [{ k: "sw", lab: "Bras / plan des épaules" }], tn: "Poulies à hauteur de poitrine : rapprochez les mains devant le sternum." };
A["ecarte-poulie-basse"] = { v: "front", props: [["post2", 186, 6, 148, 4], ["cable2", 182, 140], ["handle2"]],
  A: { sy: 52, hy: 92, hd: [139, 88], eb: [1, 0.3], ft: [112, 144], kb: [1, 0] }, B: { hd: [106, 62], us: 0.45, fs: 0.5, eb: [1, 0.5] },
  tech: ["shoulder", "path"], load: "hand", tn: "De bas en haut, mains rapprochées à hauteur du haut des pectoraux, bras légèrement fléchis." };
A["pullover"] = { v: "side", F: -1, props: [...BENCH, ["dba", "hand"]],
  A: { h: [78, 103], t: 0, hd: [117, 63], eb: [-1, 0], ft: [52, 144], kb: [-1, -1], fo: 180 }, B: { hd: [157, 98], eb: [0.2, -1] },
  tech: ["shoulder", "elbow"], tn: "Bras presque tendus ; descendez derrière la tête sans cambrer le bas du dos." };

// ---------- dos ----------
A["tractions-supination"] = { v: "side", ground: false, props: [["circ", 112, 20, 3, "f"]],
  A: { h: [103.2, 99.9], t: -86, hd: [111, 23], eb: [1, 0.6], ft: [88, 136], kb: [1, 0.2], fo: 40 }, B: { h: [94.7, 67.1], t: -78, eb: [1, 0.8], ft: [80, 104] },
  tech: ["elbow", "path"], load: "shoulder", tn: "Prise paumes vers vous à largeur d'épaules : montez jusqu'à passer le menton au-dessus de la barre." };
A["tractions-assistees"] = V("tractions-supination", { ground: true, props: [["circ", 112, 20, 3, "f"], ["jline", "knee", -24, 6.5, 4, 6.5, 6], ["link", 150, 148, "knee", 3, 4, 9]],
  A: { ft: [78, 128.5], kb: [1, 0.3], fo: 170 }, B: { ft: [69.5, 95.5] },
  tn: "Genoux sur la plateforme : la machine compense une partie du poids du corps. Prise large, paumes vers l'avant." });
A["tirage-serre"] = { v: "side", props: [["line", 128, 4, 128, 148, 5], ["cable", 100, 4, "hand"], ["rect", 60, 112, 44, 6], ["line", 80, 118, 80, 148, 4], ["pad", "knee", 0, -7.5, 4, "f"], ["vbar", "f"]],
  A: { h: [86, 104], t: -98, hd: [97, 26], eb: [0.3, 1], ft: [110, 144], kb: [1, 0], fo: 0 }, B: { t: -104, hd: [92, 66], eb: [-0.6, 1] },
  tech: ["elbow", "torso", "path"], tn: "Tirez le triangle vers le haut de la poitrine, coudes le long du buste." };
A["tirage-bras-tendus"] = { v: "side", props: [["line", 162, 6, 162, 148, 5], ["cable", 158, 14, "hand"], ["vbar", "f"]],
  A: { h: [96, 90], t: -78, ar: [-25, -22], ft: [100, 144], kb: [1, 0], fo: 0 }, B: { ar: [98, 88] },
  tech: ["shoulder", "elbow", "torso"], tn: "Bras quasi tendus du début à la fin : le mouvement vient de l'épaule." };
A["rowing-yates"] = V("rowing-barre", { A: { h: [88, 92], t: -65, hd: [108, 98], eb: [-1, -0.3], ft: [96, 144] }, B: { hd: [100, 86] },
  tn: "Buste plus redressé qu'au rowing classique, barre tirée vers le bas du ventre." });
A["rowing-haltere"] = { v: "side", props: [...ROWB, ["dbh", "hand"]],
  A: { h: [80, 89], t: -23.6, hd: [118, 114], eb: [0.2, 1], ft: [86, 143.5], kb: [1, 0], fo: 0, lg2: [90, 180], fo2: 180, hd2: [124, 111.5], eb2: [1, 0] },
  B: { hd: [103, 92], eb: [-0.4, -1] },
  tech: ["elbow", { k: "torso", ref: "h" }, { k: "path", ref: "t" }], tn: "Dos plat, tirez l'haltère vers la hanche en gardant le coude près du buste." };
A["rowing-tbar"] = { v: "side", props: [["lever", 34, 146, "hand", 5, 11]],
  A: { h: [84, 94], t: -40, hd: [117, 110], eb: [-0.3, -1], ft: [102, 144], kb: [1, 0], fo: 0 }, B: { hd: [110, 86] },
  tech: ["elbow", "torso", { k: "path", ref: "t" }], tn: "Dos plat et genoux fléchis ; ramenez la poignée vers le bas de la poitrine." };
A["rowing-machine"] = { v: "side", props: [["rect", 60, 112, 40, 6], ["line", 80, 118, 80, 148, 4], ["padline", 96, 56, 96, 88, 7], ["line", 150, 40, 150, 148, 5], ["link", 150, 96, "hand", 3], ["vh", "hand"]],
  A: { h: [80, 104], t: -88, hd: [121, 70], eb: [0, 1], ft: [114, 144], kb: [1, 0], fo: 0 }, B: { hd: [94, 72], eb: [-1, 0.3] },
  tech: ["elbow", "path"], tn: "Poitrine contre l'appui ; tirez en serrant les omoplates." };
A["tractions-australiennes"] = { v: "side", F: -1, props: [["line", 108, 80, 108, 148, 3], ["circ", 108, 80, 2.6]],
  A: { ...plank([30, 141], 11.7), hd: [108, 83], eb: [0, 1], fo: -75 }, B: { ...plank([30, 141], 29.7) },
  tech: ["elbow", "body", "path"], load: "shoulder", tn: "Corps gainé et droit, tirez la poitrine jusqu'à la barre." };
A["extension-lombaires"] = { v: "side", props: [["padline", 87.7, 90.7, 74.3, 104.1, 6], ["line", 74, 106, 86, 148, 4], ["line", 34, 126.8, 44.6, 137.4, 3], ["line", 39, 133, 30, 148, 4], ["circ", 38.6, 118, 3.5]],
  A: { h: [78.9, 86.1], t: -45, lg: [135, 135], fo: 45, hdT: [-8, 6], ebT: [-0.4, 1] }, B: { t: 50 },
  tech: [{ k: "torso", ref: "hs" }, "hip"], con: "BA", tn: "Remontez jusqu'à l'alignement jambes-buste, sans hyperextension." };
A["superman"] = { v: "side", props: [],
  A: { h: [74, 140], t: 0, ar: [2, 1], lg: [180, 180], fo: 160, nk: -10 }, B: { t: -12, ar: [-20, -22], lg: [192, 190], nk: -8 },
  tech: [{ k: "torso", ref: "h" }], tn: "Regard vers le sol, nuque dans l'alignement ; levez bras et jambes sans à-coup." };
A["shrug-barre"] = { v: "front", props: [["bbf", 34, 22]],
  A: { sy: 52, hy: 92, hdy: 37, ar: [87, 89], ft: [112, 144], kb: [1, 0] }, B: { sy: 46.5 },
  tech: ["elbow"], tn: "Bras tendus : seules les épaules montent vers les oreilles, sans rouler." };
A["shrug-halteres"] = V("shrug-barre", { props: [["dbe2"]], A: { ar: [84, 90] } });

// ---------- épaules ----------
A["dev-militaire-barre"] = { v: "side", props: [["plate", "hand", 0, 0, 12]],
  A: { ...STAND, hd: [107, 48], eb: [1, 0.3], nk: 0 }, M: { hd: [104.5, 29], nk: -16 }, B: { hd: [100, 9], eb: [1, -0.2], nk: 0 },
  tech: ["elbow", "path"], tn: "Barre au-dessus du milieu du pied ; la tête recule légèrement pour laisser passer la barre." };
A["dev-arnold"] = { v: "front", props: [["rect", 88, 44, 24, 60], ["rect", 78, 108, 44, 7], ["line", 100, 115, 100, 148, 5], ["db2"]],
  A: { sy: 62, hy: 102, hd: [112, 44], us: 0.3, eb: [0.2, 1], kn: [113, 112], ft: [114, 144] }, M: { hd: [132, 40], us: 0.75, eb: [1, 1] }, B: { hd: [121, 20], us: 1, eb: [0.3, 1] },
  tech: ["elbow", "shoulder"], tn: "Partez paumes vers vous devant le visage, ouvrez les coudes en tournant les poignets puis poussez." };
A["presse-epaules"] = { v: "side", props: [["padline", 69, 106, 67, 50, 6], ["rect", 58, 112, 42, 6], ["line", 80, 118, 80, 148, 4], ["vh", "hand"]],
  A: { h: [80, 104], t: -92, hd: [88, 60], eb: [0.6, 1], ft: [110, 144], kb: [1, 0], fo: 0 }, B: { hd: [89, 23], eb: [1, 0.2] },
  tech: ["elbow", "path"], tn: "Dos plaqué au dossier, poignées au niveau des épaules au départ." };
A["dev-smith"] = { v: "side", props: [["rails", 91, 6, 148, 5], ["padline", 71, 106, 70, 52, 6], ["rect", 58, 112, 42, 6], ["line", 78, 118, 78, 148, 4], ["plate", "hand", 0, 0, 11]],
  A: { h: [82, 104], t: -90, hd: [93.5, 63], eb: [1, 0.3], ft: [112, 144], kb: [1, 0], fo: 0 }, B: { hd: [93.5, 24], eb: [1, -0.2] },
  tech: ["elbow", "path"], tn: "Placez le banc pour que la barre descende juste devant le menton." };
A["elev-lat-poulie"] = { v: "front", props: [["line", 52, 20, 52, 148, 5], ["cable", 56, 140, "hand"], ["vh", "hand"]],
  A: { sy: 52, hy: 92, ar: [100, 98], hd2: [148, 78], eb2: [1, 0.3], ft: [112, 144], kb: [1, 0] }, B: { ar: [-6, 2] },
  tech: ["shoulder", "elbow"], tn: "Montez le bras sur le côté jusqu'à l'horizontale, coude légèrement fléchi." };
A["elev-front"] = { v: "side", props: [["db", "hand"], ["db", "hand2", 5.2, "m"]],
  A: { ...STAND, ar: [94, 90] }, B: { ar: [-4, -6] },
  tech: ["shoulder", "elbow"], tn: "Montez jusqu'à hauteur des épaules, sans balancer le buste." };
A["tirage-menton"] = { v: "front", props: [["bbf", 30, 20]],
  A: { sy: 52, hy: 92, hd: [107, 93], eb: [1, 0], ft: [112, 144], kb: [1, 0] }, B: { hd: [110, 58], eb: [1, -0.2], us: 0.85 },
  tech: ["shoulder", "elbow"], tn: "Coudes plus hauts que les mains, sans dépasser la hauteur des épaules." };
A["oiseau-halteres"] = { v: "front", back: true, cap: "Vue de dos, buste penché", props: [["dbe2"]],
  A: { sy: 76, hy: 90, hdy: 67, ar: [84, 92], kn: [112, 117], ft: [113, 144] }, B: { ar: [-6, 6] },
  tech: ["shoulder", "elbow"], tn: "Buste presque parallèle au sol, coudes légèrement fléchis : montez les bras sur les côtés." };
A["oiseau-poulie"] = { v: "front", back: true, props: [["post2", 186, 6, 148, 4], ["cable2", 18, 56]],
  A: { sy: 52, hy: 92, sw: 90, bend: 10, dy: 2, ft: [112, 144], kb: [1, 0] }, B: { sw: 0, bend: 6 },
  tech: [{ k: "sw", lab: "Bras / plan des épaules" }], tn: "Câbles croisés : ouvrez les bras à l'horizontale en serrant les omoplates." };

// ---------- biceps ----------
A["curl-halteres"] = { v: "side", props: [["db", "hand"], ["dbh", "hand2", "m"]],
  A: { ...STAND, ar: [95, 92], ar2: [93, 90] }, B: { ar: [95, -62] },
  tech: ["elbow", "shoulder"], tn: "Un bras après l'autre ; tournez la paume vers le haut en montant." };
A["curl-pupitre"] = { v: "side", props: [["padline", 80, 74.6, 93.4, 89.4, 6], ["line", 94, 92, 98, 148, 4], ["rect", 56, 114, 34, 6], ["line", 72, 120, 72, 148, 4], ["plate", "hand", 0, 0, 7, "f"]],
  A: { h: [76, 106], t: -80, ar: [48, 70], ft: [100, 144], kb: [1, 0], fo: 0 }, B: { ar: [48, -75] },
  tech: ["elbow"], tn: "L'arrière du bras reste plaqué sur le pupitre ; descendez sans verrouiller le coude." };
A["curl-concentre"] = { v: "side", props: [["rect", 40, 113, 60, 6], ["line", 48, 119, 48, 148, 4], ["line", 92, 119, 92, 148, 4], ["db", "hand"]],
  A: { h: [74, 106], t: -50, ar: [88, 92], ft: [103, 144], kb: [1, 0], fo: 0 }, B: { ar: [88, -58] },
  tech: ["elbow"], tn: "Coude calé contre l'intérieur de la cuisse ; seul l'avant-bras bouge." };
A["curl-poulie"] = { v: "side", props: [["line", 152, 30, 152, 148, 5], ["cable", 147, 140, "hand"], ["barend", "hand"]],
  A: { ...STAND, ar: [95, 92] }, B: { ar: [95, -62] },
  tech: ["elbow", "shoulder"], tn: "Coudes fixes contre le buste ; la poulie garde la tension tout au long du mouvement." };
A["curl-poulie-haute"] = { v: "front", props: [["post2", 186, 6, 148, 4], ["cable2", 182, 34], ["handle2"]],
  A: { sy: 52, hy: 92, ar: [-12, -12], ft: [112, 144], kb: [1, 0] }, B: { ar: [-10, -128] },
  tech: ["elbow"], tn: "Bras à l'horizontale et immobiles, ramenez les poignées vers les tempes." };
A["curl-inverse"] = V("curl-barre", { tn: "Prise en pronation (paumes vers le bas) : poignets dans l'alignement des avant-bras." });
A["curl-poignets"] = { v: "side", props: [["rect", 44, 113, 56, 6], ["line", 50, 119, 50, 148, 4], ["line", 94, 119, 94, 148, 4], ["plate", "hand", 0, 0, 6, "f"]],
  A: { h: [72, 106], t: -58, ar: [100, 8], wa: -40, ft: [104, 144], kb: [1, 0], fo: 0 }, B: { wa: 50 },
  tech: ["wrist"], tn: "Avant-bras posés sur les cuisses ; seul le poignet bouge." };

// ---------- triceps ----------
A["dc-serre"] = V("dc-barre", { A: { eb: [-1, 1] }, B: { hd: [108, 94], us: 0.85 }, tn: "Prise à largeur d'épaules, coudes près du buste." });
A["dips-triceps"] = V("dips", { A: { h: [101.2, 79.4], t: -86, ft: [90, 118] }, B: { h: [93.8, 93.8], t: -84, ft: [84, 132] },
  tn: "Buste droit et coudes vers l'arrière pour cibler les triceps." });
A["dips-banc"] = { v: "side", props: [["rect", 34, 117, 52, 6], ["line", 40, 123, 40, 148, 4], ["line", 80, 123, 80, 148, 4]],
  A: { h: [86, 110], t: -88, hd: [82, 112], eb: [-1, 0], ft: [130, 143], kb: [0, -1], fo: -60 }, B: { h: [86.5, 124], t: -86 },
  tech: ["elbow", "shoulder"], con: "BA", load: "shoulder", tn: "Mains au bord du banc, dos près du banc ; descendez jusqu'à environ 90° aux coudes." };
A["pompes-serrees"] = V("pompes", { A: { hd: [121, 144.5], us: 0.95 }, B: { us: 0.9 }, tn: "Mains sous les épaules, coudes le long du buste." });
A["ext-couchee-halteres"] = V("barre-front", { props: [...BENCH, ["dbh", "hand"]], tn: "Coudes fixes pointés vers le plafond ; les haltères descendent de chaque côté de la tête." });
A["ext-corde"] = V("ext-poulie", { props: [["line", 134, 4, 134, 148, 5], ["cable", 130, 10, "hand"], ["rope"]], B: { ar: [86, 88] },
  tn: "Écartez les extrémités de la corde en bas du mouvement, coudes collés au buste." });
A["ext-poulie-nuque"] = { v: "side", props: [["line", 48, 30, 48, 148, 5], ["cable", 52, 66, "hand"], ["rope"]],
  A: { h: [92, 93], t: -62, ar: [-58, 167], ft: [116, 142], kb: [1, 0], fo: 0, ft2: [78, 141.5], kb2: [1, 0], fo2: -10 }, B: { ar: [-58, 308] },
  tech: ["elbow", "shoulder"], tn: "Coudes fixes près de la tête, buste penché en avant et gainé." };
A["kickback"] = { v: "side", props: [...ROWB, ["dbh", "hand"]],
  A: { h: [80, 89], t: -23.6, ar: [162, 72], ft: [86, 143.5], kb: [1, 0], fo: 0, lg2: [90, 180], fo2: 180, hd2: [124, 111.5], eb2: [1, 0] }, B: { ar: [162, 166] },
  tech: ["elbow", "shoulder"], tn: "Bras collé au buste et immobile ; tendez complètement le coude." };

// ---------- quadriceps ----------
A["front-squat"] = { v: "side", props: [["plateT", 4, 7.5, 13]],
  A: { h: [99, 89.5], t: -89, hdT: [8, 2.5], ebT: [0, 1], wa: -70, ft: [100, 144], kb: [1, 0], fo: 0 }, B: { h: [78, 120], t: -66, kb: [1, -0.2] },
  tech: ["knee", "hip", "torso"], con: "BA", tn: "Coudes hauts, buste plus droit qu'au squat arrière." };
A["squat-smith"] = V("squat", { props: [["rails", 93, 6, 148, 5], ["plate", "hand", 0, 0, 13]], A: { ft: [106, 144] }, B: { h: [80, 116], t: -60, hd: [96.6, 86] },
  tn: "Pieds légèrement en avant de la barre ; la barre descend à la verticale." });
A["squat-goblet"] = { v: "side", props: [["dbv", "hand"]],
  A: { h: [99, 89.5], t: -89, hdT: [-4, 12], ebT: [-1, -0.3], fs: 0.85, ft: [100, 144], kb: [1, 0], fo: 0 }, B: { h: [78, 122], t: -64, kb: [1, -0.25] },
  tech: ["knee", "hip", "torso"], con: "BA", tn: "Haltère contre la poitrine, coudes entre les genoux en bas." };
A["hack-squat"] = { v: "side", props: [["line", 57, 59.6, 106.4, 130.1, 3], ["line", 106.4, 130.1, 106.4, 148, 4], ["sled", -6, 44, 10.5, 6], ["line", 110, 147, 134, 141, 5]],
  A: { h: [98, 92], t: -125, hdT: [3, 1], ebT: [-1, 0.5], ft: [118, 139], kb: [1, -0.3], fo: -12 }, B: { h: [110.6, 110] },
  tech: ["knee", "hip"], con: "BA", tn: "Dos plaqué au dossier, genoux dans l'axe des pieds." };
A["fentes"] = { v: "side", props: [["dbh", "hand"], ["dbh", "hand2", "m"]],
  A: { h: [98, 97], t: -88, hdo: [1, 41], eb: [0, 1], ft: [127, 144], kb: [1, 0], fo: 0, ft2: [65.5, 140], kb2: [0, 1], fo2: 40 }, B: { h: [99, 118] },
  tech: ["knee", "knee2", "torso"], con: "BA", tn: "Genou avant au-dessus de la cheville ; le genou arrière descend près du sol." };
A["fentes-marchees"] = V("fentes", { tn: "À chaque pas, ramenez la jambe arrière devant pour enchaîner la fente suivante." });
A["squat-bulgare"] = { v: "side", props: [["rect", 26, 120, 40, 6], ["line", 32, 126, 32, 148, 4], ["line", 60, 126, 60, 148, 4], ["dbh", "hand"], ["dbh", "hand2", "m"]],
  A: { h: [96, 96], t: -86, hdo: [1, 41], eb: [0, 1], ft: [118, 144], kb: [1, 0], fo: 0, ft2: [57, 116], kb2: [0, 1], fo2: 172 }, B: { h: [96, 118], t: -80 },
  tech: ["knee", "torso"], con: "BA", tn: "Pied arrière posé sur le banc ; descendez à la verticale, buste légèrement penché." };
A["step-up"] = { v: "side", props: [["box", 104, 116, 44, 32], ["dbh", "hand"], ["dbh", "hand2", "m"]],
  A: { h: [98, 100], t: -80, hdo: [2, 41], eb: [0, 1], ft: [121, 112], kb: [1, -0.3], fo: 0, ft2: [93, 141.5], kb2: [1, 0], fo2: 0 },
  M: { h: [110, 78], t: -84, ft2: [98, 118], kb2: [1, 0.3], fo2: 20 },
  B: { h: [118, 58.5], t: -88, ft2: [114, 112], fo2: 0 },
  tech: ["knee", "hip"], tn: "Poussez sur la jambe posée sur le banc, sans vous aider de la jambe d'appui." };

// ---------- ischios ----------
A["sdt-roumain-halteres"] = V("sdt-roumain", { props: [["db", "hand"], ["db", "hand2", 5.2, "m"]] });
A["sdt-jambes-tendues"] = V("sdt-roumain", { B: { h: [79, 91], t: -12, hd: [117, 128] }, tn: "Jambes presque tendues ; la barre descend le long des jambes, dos plat." });
A["good-morning"] = { v: "side", props: [["plateT", 1.5, -8.5, 13]],
  A: { h: [99, 89.5], t: -88, hdT: [0.5, -6], ebT: [-1, -0.6], ft: [100, 144], kb: [1, 0], fo: 0 }, B: { h: [83, 94], t: -12, kb: [1, -0.15] },
  tech: ["hip", "knee", "torso"], con: "BA", tn: "Barre sur les trapèzes, genoux légèrement fléchis ; penchez-vous en poussant les hanches vers l'arrière." };
A["leg-curl-assis"] = { v: "side", props: [["padline", 62, 100, 58, 52, 6], ["rect", 52, 106, 56, 6], ["line", 76, 112, 76, 148, 4], ["pad", "knee", -7, -7.5, 4.2], ["padl", "ankle", -2, 5.5, 4.2]],
  A: { h: [74, 98], t: -96, hd: [80, 104], eb: [0, 1], lg: [0, 2] }, B: { lg: [0, 92] },
  tech: ["knee"], tn: "Cuisses bloquées sous le coussin ; ramenez les talons sous le siège." };

// ---------- fessiers ----------
A["pont-fessier"] = { v: "side", props: [],
  A: { h: [96, 138.2], t: 178, nk: 2, ar: [5, 1], ft: [124, 143], kb: [0, -1], fo: 0 }, B: { h: [90.6, 119.6], t: 150, nk: 30 },
  tech: ["hip", "knee", { k: "torso", ref: "h" }], tn: "Poussez dans les talons et serrez les fessiers en haut, sans cambrer." };
A["sdt-sumo"] = { v: "front", props: [["bbf", 40, 30]],
  A: { sy: 84, hy: 112, hdy: 71, hd: [111, 126], eb: [1, 0], kn: [134, 120], ft: [140, 144] }, B: { sy: 58, hy: 98, hdy: 44, hd: [111, 99], kn: [124, 121] },
  tech: ["path"], tn: "Pieds larges, pointes vers l'extérieur ; genoux dans l'axe des pieds, dos plat." };
A["kb-swing"] = { v: "side", props: [["kb", "hand"]],
  A: { h: [82, 95], t: -32, ar: [112, 108], ft: [100, 144], kb: [1, 0], fo: 0 }, B: { h: [99, 90], t: -90, ar: [-4, -6] },
  tech: ["hip", "torso"], tn: "Le mouvement vient des hanches : bras relâchés, fessiers serrés en haut." };
A["kickback-poulie"] = { v: "side", props: [["line", 150, 20, 150, 148, 5], ["cable", 146, 141, "ankle"], ["pad", "ankle", 0, 0, 2.6]],
  A: { h: [96, 92], t: -68, hd: [143, 84], eb: [0, 1], lg: [100, 96], fr: -80, ft2: [96, 141.5], kb2: [1, 0], fo2: 0 }, B: { lg: [148, 140] },
  tech: ["thigh", "knee"], tn: "Buste fixe et gainé : la jambe part vers l'arrière sans cambrer le bas du dos." };
A["abduction"] = { v: "front", props: [["rect", 86, 34, 28, 66], ["rect", 76, 100, 48, 7], ["line", 100, 107, 100, 148, 5], ["pad2", "knee", 6.5, 0, 3.8]],
  A: { sy: 56, hy: 96, hd: [128, 98], eb: [1, 0], kn: [106, 112], ft: [107, 144] }, B: { kn: [132, 110], ft: [126, 144] },
  tn: "Dos contre le dossier, écartez les genoux en contrôlant le retour." };
A["adduction"] = V("abduction", { props: [["rect", 86, 34, 28, 66], ["rect", 76, 100, 48, 7], ["line", 100, 107, 100, 148, 5], ["pad2", "knee", -6.5, 0, 3.8]],
  A: { kn: [132, 110], ft: [126, 144] }, B: { kn: [106, 112], ft: [107, 144] }, tn: "Serrez les cuisses en contrôlant, sans vous aider du buste." });

// ---------- mollets ----------
A["mollets-assis"] = { v: "side", props: [["rect", 56, 112, 46, 6], ["line", 76, 118, 76, 148, 4], ["rect", 110, 131, 16, 17], ["jline", "knee", -12, -6.5, 4, -6.5, 6]],
  A: { h: [80, 104], t: -90, hd: [100, 96], eb: [0, 1], ft: [108.8, 131.8], kb: [1, -0.4], fo: -25 }, B: { ft: [109.6, 122.8], fo: 35 },
  tech: ["ankle"], tn: "Amplitude complète : talons bas en étirement, puis montez sur la pointe des pieds." };
A["mollets-presse"] = { v: "side", props: [["line", 97, 119, 161, 55, 5], ["line", 140, 76, 140, 148, 4], ["line", 104, 112, 104, 148, 4], ["line", 64, 128, 19, 102, 6], ["line", 60, 128, 86, 128, 6], ["line", 50, 121, 50, 148, 4], ["platform", "toe", 45, 34, 2, -2], ["plate", "toe", 16, -16, 9]],
  A: { h: [70, 118], t: -150, hd: [60, 126], eb: [0, 1], ft: [107.5, 80.5], kb: [-0.5, -1], fo: -160 }, B: { fo: -105 },
  tech: ["ankle"], tn: "Jambes presque tendues : seules les chevilles travaillent, poussez avec l'avant du pied." };
A["mollets-unilateral"] = { v: "side", props: [["rect", 100, 141, 26, 7], ["line", 128, 10, 128, 148, 5], ["dbh", "hand"]],
  A: { h: [95, 87], t: -90, hdo: [1, 41], eb: [0, 1], ft: [96, 141], kb: [1, 0], fo: -20, lg2: [96, 140], hd2: [124, 66], eb2: [0, 1] }, B: { h: [99, 75.5], ft: [100.8, 129.8], fo: 66 },
  tech: ["ankle"], tn: "Une jambe à la fois, l'autre main sur un appui pour l'équilibre." };

// ---------- abdos ----------
A["crunch-machine"] = { v: "side", props: [["padline", 68, 106, 66, 56, 6], ["rect", 56, 112, 44, 6], ["line", 78, 118, 78, 148, 4], ["pad", "shoulder", 5, -3, 4, "f"]],
  A: { h: [80, 104], t: -94, hdT: [2, 5], ebT: [-0.6, 1], ft: [104, 142], kb: [1, 0], fo: 0 }, B: { t: -48, cv: 5, nk: 14 },
  tech: [{ k: "torso", ref: "v" }, "hip"], tn: "Enroulez le buste en contractant les abdos, sans tirer avec les bras." };
A["crunch-poulie"] = { v: "side", props: [["line", 158, 2, 158, 148, 5], ["cable", 154, 8, "hand"], ["rope"]],
  A: { h: [96, 116], t: -70, hdT: [2, 5], ebT: [0.3, 1], lg: [90, 180], fo: 160, nk: 0 }, B: { t: 12, cv: 6, nk: 20 },
  tech: [{ k: "torso", ref: "hs" }, "hip"], tn: "Hanches fixes : enroulez le dos pour rapprocher les coudes des cuisses." };
A["crunch-inverse"] = { v: "side", props: [],
  A: { h: [96, 138.2], t: 180, ar: [5, 1], lg: [-92, 2], fo: -80 }, B: { h: [94.3, 127.9], t: 163, lg: [-145, -62], nk: 17 },
  tech: ["hip", { k: "torso", ref: "h" }], tn: "Enroulez le bassin vers la poitrine, sans élan des jambes." };
A["releve-jambes-sol"] = { v: "side", props: [],
  A: { h: [96, 138.2], t: 180, ar: [5, 1], lg: [-4, -4], fo: -70 }, B: { lg: [-86, -84] },
  tech: ["hip"], tn: "Bas du dos plaqué au sol ; redescendez lentement sans poser les pieds." };
A["releve-genoux-chaise"] = { v: "side", props: [["padline", 88, 40, 88, 84, 6], ["padline", 97, 70.5, 128, 70.5, 6], ["line", 88, 84, 88, 148, 4], ["line", 124, 73, 124, 148, 4]],
  A: { h: [100, 82], t: -90, ar: [90, 0], lg: [92, 90], fo: 20 }, B: { h: [101, 80], t: -94, lg: [-22, 78], cv: 2 },
  tech: ["hip", "knee"], tn: "Dos plaqué au dossier, montez les genoux vers la poitrine sans balancer." };
A["roue"] = { v: "side", props: [["wheel", "hand"]],
  A: { h: [73.6, 116.1], t: -35, hd: [108, 134], eb: [0.3, -1], lg: [85, 180], fo: 160 }, B: { h: [98.9, 127.9], t: -8, hd: [172, 136.5], lg: [144.9, 180] },
  tech: ["hip", { k: "torso", ref: "h" }], tn: "Gainage maximal : avancez seulement tant que le bas du dos reste neutre." };
A["gainage"] = { v: "side", props: [],
  A: { ...plank([30, 140], 10.9), fo: 65, ar: [90, 0] }, B: {},
  tech: ["body", "hip", "elbow"], tn: "Position tenue : corps aligné des chevilles aux épaules, abdos et fessiers serrés." };
A["gainage-lateral"] = { v: "front", props: [],
  A: { sy: 52, hy: 92, ar: [21.7, 60], fs: 0.25, ar2: [-3, -3], kn: [102, 118], ft: [101, 144], rot: 68.3, rc: [100, 100], rt: [-7, 25] }, B: {},
  tech: ["body"], tn: "Bassin haut : épaules, hanches et chevilles alignées." };
A["russian-twist"] = { v: "front", legsFront: true, props: [["platem", 8]],
  A: { sy: 92, hy: 134, hdy: 78, tw: 35, hd: [120, 106], hd2: [80, 106], eb: [1, 1], eb2: [-1, 1], kn: [125, 119], ft: [117, 142] }, B: { tw: -35, hd: [80, 106], hd2: [120, 106] },
  tn: "Buste incliné vers l'arrière, dos droit : la rotation vient du buste, pas seulement des bras." };
A["bucheron"] = { v: "front", props: [["line", 186, 6, 186, 148, 4], ["cablec", 182, 12], ["circ", 182, 12, 3.6]],
  A: { sy: 52, hy: 92, tw: 60, hd: [130, 38], hd2: [70, 38], eb: [1, 0], eb2: [-1, 0], ft: [124, 144], kb: [1, 0] }, B: { sy: 60, hy: 98, tw: -60, hd: [88, 97], hd2: [112, 97], eb: [0, 1], eb2: [0, 1] },
  tech: ["path"], tn: "Bras quasi tendus : la rotation vient du buste et des hanches, gainage serré." };

// ---------- machines ajoutées (V3.1) ----------
A["dc-convergent"] = V("chest-press", { tn: "Poignées à hauteur du bas des pectoraux ; elles se rapprochent en fin de poussée, dos plaqué au dossier." });
A["di-machine"] = { v: "side", props: [["line", 62, 98, 64, 148, 4], ["padline", 73.8, 106.7, 49.4, 67.7, 6], ["rect", 60, 108, 40, 6], ["line", 80, 114, 80, 148, 4], ["link", 30, 30, "hand", 3], ["vh", "hand"]],
  A: { h: [78, 104], t: -122, hdT: [-6, 16], ebT: [-1, -0.2], us: 0.72, ft: [112, 144], kb: [1, 0], fo: 0 }, B: { hdT: [-2, 40], us: 1 },
  tech: ["elbow", "path", { k: "torso", ref: "v", lab: "Dossier" }], tn: "Poignées au départ à hauteur du haut des pectoraux ; poussez vers le haut et vers l'avant, dos plaqué au dossier." };
A["dd-machine"] = { v: "side", props: [["padline", 68, 104, 66.5, 52, 6], ["rect", 58, 108, 44, 6], ["line", 80, 114, 80, 148, 4], ["link", 124, 22, "hand", 3], ["vh", "hand"]],
  A: { h: [80, 100], t: -98, hdT: [-12, 16], ebT: [-1, -0.3], us: 0.75, ft: [112, 144], kb: [1, 0], fo: 0 }, B: { hdT: [-22, 34], us: 1 },
  tech: ["elbow", "path"], tn: "Poignées à hauteur du bas de la poitrine ; poussez vers l'avant et vers le bas." };
A["tirage-convergent"] = V("tirage-vertical", { tn: "Poignées séparées : tirez les coudes vers le bas et vers l'arrière, poitrine sortie." });
A["rowing-bas"] = V("rowing-machine", { A: { hd: [121, 82] }, B: { hd: [95, 86] }, tn: "Poitrine contre l'appui ; tirez vers le bas du ventre en serrant les omoplates." });
A["rowing-haut"] = { v: "side", props: [["rect", 60, 112, 40, 6], ["line", 80, 118, 80, 148, 4], ["pad", "knee", 0, -6, 3.6], ["line", 150, 20, 150, 148, 5], ["link", 150, 24, "hand", 3], ["vh", "hand"]],
  A: { h: [80, 104], t: -90, hd: [108, 30], eb: [0.3, 1], ft: [114, 144], kb: [1, 0], fo: 0 }, B: { hd: [94, 66], eb: [-1, 0.3] },
  tech: ["elbow", "path"], tn: "Cuisses calées, buste droit : tirez les coudes vers le bas et l'arrière jusqu'à hauteur des épaules." };
A["lombaires-machine"] = { v: "side", props: [["rect", 56, 112, 44, 6], ["line", 78, 118, 78, 148, 4], ["link", 70, 108, "shoulder", 3, -6, 2], ["pad", "shoulder", -6, 2, 4.2, "f"]],
  A: { h: [80, 104], t: -55, hdT: [2, 6], ebT: [-0.6, 1], ft: [104, 142], kb: [1, 0], fo: 0 }, B: { t: -98 },
  tech: [{ k: "torso", ref: "v" }, "hip"], tn: "Le rouleau reste au milieu du dos ; redressez-vous jusqu'à la verticale, pas plus loin." };
A["elev-lat-machine"] = { v: "front", props: [["rect", 80, 108, 40, 7], ["line", 100, 115, 100, 148, 5], ["pad2", "elbow", 0, 0, 3.4]],
  A: { sy: 62, hy: 102, ar: [80, 84], kn: [113, 112], ft: [114, 144] }, B: { ar: [-4, 6] },
  tech: ["shoulder"], tn: "Coudes contre les appuis : montez jusqu'à la hauteur des épaules, sans hausser les épaules." };
A["curl-machine"] = V("curl-pupitre", { props: [["padline", 80, 74.6, 93.4, 89.4, 6], ["line", 94, 92, 98, 148, 4], ["rect", 56, 114, 34, 6], ["line", 72, 120, 72, 148, 4], ["link", 97.6, 82.9, "hand", 3], ["vh", "hand"]],
  tn: "Coudes alignés avec l'axe de la machine et plaqués sur l'appui ; seuls les avant-bras bougent." });
A["ext-triceps-machine"] = V("curl-machine", { A: { ar: [48, -75] }, B: { ar: [48, 70] }, tn: "Coudes calés sur l'appui et alignés avec l'axe ; tendez les bras sans décoller les coudes." });
A["dips-machine"] = { v: "side", props: [["padline", 68, 104, 66.5, 52, 6], ["rect", 58, 108, 44, 6], ["line", 80, 114, 80, 148, 4], ["vh", "hand"]],
  A: { h: [80, 100], t: -92, hd: [90, 88], eb: [-1, 0.2], ft: [112, 144], kb: [1, 0], fo: 0 }, B: { hd: [84, 102] },
  tech: ["elbow", "path"], tn: "Coudes vers l'arrière, le long du corps ; poussez jusqu'à tendre les bras." };
A["presse-horizontale"] = { v: "side", props: [["line", 45, 92, 40, 148, 4], ["padline", 61.7, 112.5, 38.7, 72.7, 6], ["rect", 52, 114, 32, 6], ["line", 68, 120, 68, 148, 4], ["line", 150, 76, 150, 148, 5], ["link", 150, 96, "ankle", 3, 3.5, -4], ["platform", "ankle", 90, 24, 3.5, -4]],
  A: { h: [66, 110], t: -120, hd: [72, 112], eb: [0, 1], ft: [96, 96], kb: [0.4, -1], fo: -80 }, B: { ft: [118, 100] },
  tech: ["knee", "hip"], load: "ankle", tn: "Genoux à 90° au départ, bas du dos plaqué au dossier ; poussez sans verrouiller les genoux." };
A["pendulum-squat"] = V("hack-squat", { tn: "Épaules sous les appuis, dos plaqué : descendez aussi bas que possible, talons au sol." });
A["hip-thrust-machine"] = V("hip-thrust", { props: [["rect", 26, 124, 40, 6], ["line", 32, 130, 32, 148, 4], ["line", 60, 130, 60, 148, 4], ["pad", "hip", 0, -6, 4.5]] });
A["fessiers-machine"] = V("kickback-poulie", { props: [["line", 150, 40, 150, 148, 5], ["link", 104, 100, "ankle", 3], ["pad", "ankle", -2, 0, 3]],
  tn: "Buste contre l'appui et gainé : poussez la jambe vers l'arrière sans cambrer le bas du dos." });
A["leg-curl-debout"] = { v: "side", props: [["line", 138, 40, 138, 148, 5], ["pad", "knee", 5, -9, 3.6], ["link", 98, 118, "ankle", 3, -4, 2], ["pad", "ankle", -4, 2, 2.8], ["vh", "hand"]],
  A: { ...STAND, t: -86, hd: [128, 80], eb: [0, 1], lg: [92, 92], ft2: [96, 144], kb2: [1, 0], fo2: 0 }, B: { lg: [96, 200] },
  tech: ["knee"], tn: "Cuisse plaquée contre l'appui, genou aligné avec l'axe : seul le tibia bouge." };

A["pullover-machine"] = { v: "side", props: [["padline", 68, 104, 66.5, 52, 6], ["rect", 58, 108, 44, 6], ["line", 80, 114, 80, 148, 4], ["pad", "elbow", -1, 1, 3.4, "f"]],
  A: { h: [80, 100], t: -92, ar: [-76, -166], ft: [112, 144], kb: [1, 0], fo: 0 }, B: { ar: [62, -28] },
  tech: ["shoulder"], tn: "Axe de la machine à hauteur des épaules, coudes sur les appuis : ramenez les coudes vers le ventre sans tirer avec les mains." };
A["crunch-decline"] = { v: "side", F: -1, props: [["padline", 56, 97.6, 140, 131.5, 6], ["line", 64, 101, 64, 148, 4], ["line", 130, 127.5, 130, 148, 4], ["pad", "ankle", -3, -4, 3]],
  A: { h: [80, 96], t: 22, hdT: [6, -4], ebT: [1, 0.2], ft: [49.7, 97], kb: [0, -1], fo: -160 }, B: { t: -12, cv: 4, nk: 12 },
  tech: [{ k: "torso", ref: "h" }, "hip"], tn: "Pieds calés sous les rouleaux : enroulez le buste vers les genoux sans tirer sur la nuque, puis redescendez lentement." };
A["rotation-buste"] = { v: "front", props: [["rect", 80, 108, 40, 7], ["line", 100, 115, 100, 148, 5]],
  A: { sy: 62, hy: 102, tw: 40, hd: [117, 84], hd2: [98, 84], eb: [1, 0.6], eb2: [-1, 0.6], kn: [113, 112], ft: [114, 144] }, B: { tw: -40, hd: [102, 84], hd2: [83, 84] },
  tn: "Bassin calé, dos droit : tournez lentement le buste, sans élan, sur une amplitude confortable." };

// muscles colorés sur la figure : zone ciblée (rouge) et zones secondaires (rose)
if (typeof EXERCISES !== "undefined") for (const e of EXERCISES) if (A[e.id]) { A[e.id].zt = [e.z]; A[e.id].zs = e.s || []; }
window.ANIMS = A;
window.ANIM_STAND = STAND;
})();
