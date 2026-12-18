// Moteur des animations : figure 2D (profil, face, dos ou dessus) dessinée en SVG,
// avec muscles ciblés en couleur et données techniques (angles, inclinaisons, trajectoire).
// Les poses viennent de anims.js (window.ANIMS) : A = départ, B = arrivée, M = pose intermédiaire facultative.
// Repère : viewBox 0 0 200 160, sol à y = 148, angles en degrés (0 = vers la droite, 90 = vers le bas).
(function () {
"use strict";
const T = 40, NECK = 13, UA = 22, FA = 21, TH = 28, SH = 27, FOOT = 9, GY = 148, CX = 100, PERIOD = 3600;
const OFF = [-3, -2.5]; // décalage des membres du côté opposé (profondeur)
const R = Math.PI / 180;
const SPECS = window.ANIMS || {};

// ---------- géométrie ----------
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = v => Math.hypot(v[0], v[1]);
const unit = v => { const l = len(v) || 1e-6; return [v[0] / l, v[1] / l]; };
const dirv = deg => [Math.cos(deg * R), Math.sin(deg * R)];
const at = (p, d, l) => [p[0] + d[0] * l, p[1] + d[1] * l];
const mir = p => [2 * CX - p[0], p[1]];
const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) / R;
const nrm = a => ((((a + 180) % 360) + 360) % 360) - 180;
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
function rotP(p, c, deg) { const s = Math.sin(deg * R), k = Math.cos(deg * R), x = p[0] - c[0], y = p[1] - c[1]; return [c[0] + x * k - y * s, c[1] + x * s + y * k]; }
function ik(a, p, l1, l2, pole) {
  const dx = p[0] - a[0], dy = p[1] - a[1], d0 = Math.hypot(dx, dy) || 1e-6, u = [dx / d0, dy / d0];
  const d = Math.min(Math.max(d0, Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  let n = [-u[1], u[0]];
  if (n[0] * pole[0] + n[1] * pole[1] < 0) n = [-n[0], -n[1]];
  return [[a[0] + u[0] * x + n[0] * h, a[1] + u[1] * x + n[1] * h], at(a, u, d)];
}
function fk(a, an, l1, l2) { const j = at(a, dirv(an[0]), l1); return [j, at(j, dirv(an[1]), l2)]; }
// angle intérieur en j entre j→a et j→b (0 à 180)
const jang = (j, a, b) => Math.abs(nrm(ang(j, b) - ang(j, a)));

// ---------- squelette ----------
function hands(J, P, F) {
  for (const s of ["", "2"]) {
    const E = J["elbow" + s], W = J["hand" + s], a = ang(E, W) - F * ((s && P.wa2 != null ? P.wa2 : P.wa) || 0);
    J["hdir" + s] = dirv(a);
    J["grip" + s] = at(W, dirv(a), 3);
  }
}
function side(spec, P) {
  const F = spec.F || 1, d = dirv(P.t), n = [-d[1] * F, d[0] * F];
  const tw = v => [d[0] * v[0] + n[0] * v[1], d[1] * v[0] + n[1] * v[1]];
  const H = P.h, S = at(H, d, T), us = P.us ?? 1, fs = P.fs ?? 1;
  const hdir = dirv(P.t + F * (P.nk || 0));
  const target = (s, far) => {
    if (far && P.hd2) return P.hd2;
    const o = far ? OFF : [0, 0];
    if (P.hd) return add(P.hd, o);
    if (P.hdo) return add(add(S, P.hdo), o);
    if (P.hdT) return add(add(S, tw(P.hdT)), o);
    return add(S, [0, 40]);
  };
  const arm = (s, far) => {
    const ar = far ? P.ar2 || (P.hd2 ? null : P.ar) : P.ar;
    if (ar) return fk(s, ar, UA * us, FA * fs);
    const pole = (far && P.eb2) || P.eb || (P.ebT ? tw(P.ebT) : [0, 1]);
    return ik(s, target(s, far), UA * us, FA * fs, pole);
  };
  const leg = (h, far) => {
    const lg = far ? P.lg2 || (P.ft2 ? null : P.lg) : P.lg;
    if (lg) return fk(h, lg, TH, SH);
    let tg = far && P.ft2 ? P.ft2 : P.ft ? P.ft : P.ftH ? add(H, P.ftH) : add(H, [0, 54]);
    if (far && !P.ft2) tg = add(tg, OFF);
    return ik(h, tg, TH, SH, (far && P.kb2) || P.kb || [F, 0]);
  };
  const foot = (K, A, far) => {
    const fo = far && P.fo2 != null ? P.fo2 : far && P.fr2 != null ? ang(K, A) + P.fr2 : P.fo != null ? P.fo : ang(K, A) + (P.fr ?? -90 * F);
    return dirv(fo);
  };
  const S2 = add(S, OFF), H2 = add(H, OFF);
  const [E, W] = arm(S, false), [K, A] = leg(H, false), [E2, W2] = arm(S2, true), [K2, A2] = leg(H2, true);
  const J = { v: "side", F, d, n, hu: hdir, hip: H, shoulder: S, head: at(S, hdir, NECK), elbow: E, hand: W, knee: K, ankle: A,
    shoulder2: S2, hip2: H2, elbow2: E2, hand2: W2, knee2: K2, ankle2: A2, fdir: foot(K, A, false), fdir2: foot(K2, A2, true) };
  J.toe = at(A, J.fdir, FOOT); J.toe2 = at(A2, J.fdir2, FOOT);
  hands(J, P, F);
  return J;
}
function front(spec, P) {
  const cw = Math.cos((P.tw || 0) * R); // torsion du buste : les épaules se rapprochent de l'axe
  const S = [CX + 15 * cw, P.sy], H = [CX + 8, P.hy], us = P.us ?? 1, fs = P.fs ?? 1;
  const arm = (k) => {
    const sw = k ? P.sw2 ?? P.sw : P.sw, ar = k ? P.ar2 || (P.hd2 ? null : P.ar) : P.ar, hd = k ? P.hd2 || P.hd : P.hd;
    if (sw != null) { // balayage : 0 = bras sur le côté, 90 = bras pointé vers l'observateur (projection oblique)
      const bend = (k ? P.bend2 ?? P.bend : P.bend) ?? 0, a = sw * R, b = (sw + bend) * R, dy = P.dy ?? 0;
      const E = [S[0] + UA * Math.cos(a), S[1] + UA * Math.sin(a) * 0.3 + dy / 2];
      return [E, [E[0] + FA * Math.cos(b), E[1] + FA * Math.abs(Math.sin(b)) * 0.3 + dy / 2]];
    }
    if (ar) return fk(S, ar, UA * us, FA * fs);
    return ik(S, hd || [S[0] + 4, S[1] + 40], UA * us, FA * fs, (k && P.eb2) || P.eb || [0, 1]);
  };
  const leg = k => {
    const kn = k ? P.kn2 || P.kn : P.kn, ft = (k ? P.ft2 || P.ft : P.ft) || [H[0] + 2, GY - 4];
    return kn ? [kn, ft] : ik(H, ft, TH, SH, (k && P.kb2) || P.kb || [1, 0]);
  };
  const [E, W] = arm(0), [E2m, W2m] = arm(1), [K, A] = leg(0), [K2m, A2m] = leg(1);
  const J = { v: "front", F: 1, cw, shoulder: S, hip: H, head: [CX, P.hdy ?? P.sy - 14], elbow: E, hand: W, knee: K, ankle: A,
    shoulder2: mir(S), hip2: mir(H), elbow2: mir(E2m), hand2: mir(W2m), knee2: mir(K2m), ankle2: mir(A2m) };
  for (const s of ["", "2"]) { const a = ang(J["elbow" + s], J["hand" + s]); J["hdir" + s] = dirv(a); J["grip" + s] = at(J["hand" + s], dirv(a), 2.6); }
  return J;
}
function rig(spec, P) {
  const J = spec.v === "side" ? side(spec, P) : front(spec, P);
  if (P.rot) { // rotation de toute la figure (gainage latéral…)
    const c = P.rc || [CX, 100];
    for (const k in J) if (Array.isArray(J[k]) && J[k].length === 2 && !/^(d|n|hu|hdir|fdir|hdir2|fdir2)$/.test(k)) J[k] = add(rotP(J[k], c, P.rot), P.rt || [0, 0]);
    for (const k of ["hu", "hdir", "hdir2", "fdir", "fdir2", "d", "n"]) if (J[k]) J[k] = rotP(J[k], [0, 0], P.rot);
    J.rot = P.rot;
  }
  return J;
}

// ---------- tracés ----------
const f1 = v => (Math.round(v * 10) / 10).toString();
const fp = p => `${f1(p[0])} ${f1(p[1])}`;
function smooth(pts) { // courbe fermée passant par les points (Catmull-Rom)
  const n = pts.length;
  let s = `M${fp(pts[0])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    s += `C${fp([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6])} ${fp([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6])} ${fp(p2)}`;
  }
  return s + "Z";
}
const poly = pts => "M" + pts.map(fp).join("L") + "Z";

// Profils des segments : [t, largeur côté avant, largeur côté arrière]
const PROF = {
  ua: [[0, 4.1, 4.3], [0.2, 4.4, 4.6], [0.5, 4.1, 4.3], [0.8, 3.4, 3.5], [1, 3.0, 3.0]],
  fa: [[0, 3.0, 3.0], [0.22, 3.4, 3.2], [0.6, 2.6, 2.5], [1, 2.0, 2.0]],
  th: [[0, 6.4, 6.6], [0.2, 6.6, 6.3], [0.55, 5.8, 5.5], [0.85, 4.5, 4.3], [1, 4.1, 4.0]],
  sh: [[0, 4.0, 4.0], [0.14, 3.5, 4.9], [0.33, 3.2, 5.4], [0.62, 2.7, 3.3], [1, 2.2, 2.4]]
};
const PROFF = { // vue de face : largeurs symétriques
  ua: [[0, 4.6, 4.6], [0.2, 4.5, 4.5], [0.55, 4.0, 4.0], [0.85, 3.3, 3.3], [1, 3.0, 3.0]],
  fa: [[0, 3.1, 3.1], [0.25, 3.5, 3.5], [0.65, 2.6, 2.6], [1, 2.1, 2.1]],
  th: [[0, 6.8, 6.8], [0.2, 6.4, 6.4], [0.55, 5.6, 5.6], [0.85, 4.4, 4.4], [1, 4.1, 4.1]],
  sh: [[0, 4.0, 4.0], [0.18, 4.5, 4.5], [0.4, 4.4, 4.4], [0.72, 3.0, 3.0], [1, 2.4, 2.4]]
};
// cadre local d'un segment : u le long du segment, nf côté avant (profil) ou côté extérieur (face)
function frame(A, B, nfOf) { const v = sub(B, A), L = len(v) || 1e-6, u = [v[0] / L, v[1] / L]; return { A, L, u, nf: nfOf(u) }; }
const wAt = (prof, t, k) => { // largeur interpolée (k = 1 avant, 2 arrière)
  if (t <= prof[0][0]) return prof[0][k];
  for (let i = 1; i < prof.length; i++) if (t <= prof[i][0]) { const a = prof[i - 1], b = prof[i], r = (t - a[0]) / (b[0] - a[0]); return a[k] + (b[k] - a[k]) * r; }
  return prof[prof.length - 1][k];
};
function segShape(fr, prof) {
  const { A, L, u, nf } = fr, pts = [], P = (t, v) => at(at(A, u, t * L), nf, v);
  const f0 = prof[0], f1_ = prof[prof.length - 1], r0 = (f0[1] + f0[2]) / 2, r1 = (f1_[1] + f1_[2]) / 2;
  const c0 = P(0, (f0[1] - f0[2]) / 2), c1 = P(1, (f1_[1] - f1_[2]) / 2);
  for (const a of [225, 180, 135]) pts.push(add(c0, add([u[0] * r0 * Math.cos(a * R), u[1] * r0 * Math.cos(a * R)], [-nf[0] * r0 * Math.sin(a * R), -nf[1] * r0 * Math.sin(a * R)])));
  for (const p of prof) pts.push(P(p[0], p[1]));
  for (const a of [45, 0, -45]) pts.push(add(c1, add([u[0] * r1 * Math.cos(a * R), u[1] * r1 * Math.cos(a * R)], [-nf[0] * r1 * Math.sin(a * R), -nf[1] * r1 * Math.sin(a * R)])));
  for (let i = prof.length - 1; i >= 0; i--) pts.push(P(prof[i][0], -prof[i][2]));
  return smooth(pts);
}
// muscle sur un segment : entre t0 et t1, de la largeur a0 à a1 (−1 = bord arrière ou intérieur, 1 = bord avant ou extérieur)
function segMuscle(fr, prof, m) {
  const [t0, t1, a0, a1] = m, { A, L, u, nf } = fr, pts = [], N = 6;
  const P = (t, a) => { const w = a >= 0 ? wAt(prof, t, 1) : wAt(prof, t, 2); return at(at(A, u, t * L), nf, a * (w - 0.7)); };
  for (let i = 0; i <= N; i++) { const t = t0 + (t1 - t0) * i / N, s = Math.sin(Math.PI * i / N); pts.push(P(t, a1 - (a1 - a1 * 0.92) * (1 - s))); }
  for (let i = N - 1; i > 0; i--) { const t = t0 + (t1 - t0) * i / N, s = Math.sin(Math.PI * i / N); pts.push(P(t, a1 + (a0 - a1) * (0.25 + 0.75 * s))); }
  return smooth(pts);
}

// ---------- muscles : zone → régions de la figure ----------
// profil : [segment, t0, t1, a0, a1] (a : −1 arrière … 1 avant) ; buste : ["T", u0, u1, v0, v1] (u en unités le long du buste)
const ZG = { "pec-haut": "pec", "pec-mil": "pec", "pec-bas": "pec", "abdo-haut": "abs", "abdo-bas": "abs" };
// zones à dessiner, dans l'ordre : formes de base des groupes (rose), puis zones secondaires, puis zone ciblée
function zoneList(zt, zs) {
  const out = [], seen = new Set(), push = (z, c) => { if (!seen.has(z)) { seen.add(z); out.push([z, c]); } };
  for (const z of [...zt, ...zs]) if (ZG[z]) push(ZG[z], "mu2");
  for (const z of zs) if (!zt.includes(z)) push(z, "mu2");
  for (const z of zt) { seen.delete(z); push(z, "mu1"); }
  return out;
}
const MS = {
  "pec": [["T", 23.5, 39.5, 2.4, 1]], "abs": [["T", 0, 25.5, 3.4, 1]],
  "pec-haut": [["T", 33, 39.5, 1.6, 1]], "pec-mil": [["T", 28.5, 36.5, 1.8, 1]], "pec-bas": [["T", 24.5, 32.5, 2.2, 1]],
  "abdo-haut": [["T", 15, 25, 3.2, 1]], "abdo-bas": [["T", 1, 15, 3, 1]], "oblic": [["T", 3, 24, -2.8, 2.6, "c"]],
  "dos-larg": [["T", 16, 34, -0.5, -1]], "dos-ep": [["T", 24, 37, -3.6, -1]], "lomb": [["T", 3, 18, -2.6, -1]],
  "traps": [["T", 35, 43, -2.2, -1]], "fess": [["T", -8, 7, -1.5, -1]], "fess-moy": [["T", 1, 10, -4.5, 0.5, "c"]],
  "delt-ant": [["ua", -0.12, 0.38, 0.05, 1]], "delt-lat": [["ua", -0.15, 0.36, -0.75, 0.75]], "delt-post": [["ua", -0.12, 0.38, -1, -0.05]],
  "biceps": [["ua", 0.3, 0.86, 0.05, 1]], "tri-lat": [["ua", 0.2, 0.84, -1, -0.15]], "tri-long": [["ua", 0.14, 0.8, -1, -0.05]],
  "avbras": [["fa", 0.04, 0.62, -0.2, 1]], "quads": [["th", 0.12, 0.9, 0.05, 1]], "ischios": [["th", 0.14, 0.9, -1, -0.05]],
  "adduct": [["th", 0.1, 0.62, -0.5, 0.35]], "mollets": [["sh", 0.06, 0.55, -1, -0.05]]
};
// vue de face (f) et de dos (b) : buste en coordonnées (x depuis l'axe, fraction de la hauteur épaules → hanches)
const MF = {
  "pec": [["P", [[1.2, 0.08], [6, 0.065], [11.4, 0.1], [12.6, 0.2], [11.6, 0.33], [8, 0.405], [4, 0.415], [1.2, 0.385]]]],
  "abs": [["P", [[0.7, 0.44], [5.3, 0.45], [5.6, 0.7], [5, 0.98], [0.7, 1.02]]]],
  "pec-haut": [["P", [[1.6, 0.095], [6, 0.08], [11.2, 0.11], [12.1, 0.17], [6.5, 0.175], [1.6, 0.2]]]],
  "pec-mil": [["P", [[1.6, 0.2], [6.5, 0.175], [12.1, 0.17], [12.2, 0.235], [7, 0.3], [1.6, 0.3]]]],
  "pec-bas": [["P", [[1.6, 0.3], [7, 0.3], [12.2, 0.235], [11.5, 0.33], [8, 0.395], [4, 0.405], [1.6, 0.375]]]],
  "abdo-haut": [["P", [[0.7, 0.44], [5.2, 0.45], [5.5, 0.65], [0.7, 0.65]]]],
  "abdo-bas": [["P", [[0.7, 0.67], [5.4, 0.67], [5, 0.98], [0.7, 1.02]]]],
  "oblic": [["P", [[6.3, 0.47], [10.6, 0.52], [10.5, 0.8], [8.2, 0.95], [6.1, 0.9]]]],
  "traps": [["P", [[4.4, -0.07], [10.5, -0.035], [8.6, 0.01], [4.6, 0.01]]]],
  "delt-ant": [["ua", -0.15, 0.36, -0.95, 0.1]], "delt-lat": [["ua", -0.15, 0.36, 0.1, 1]],
  "biceps": [["ua", 0.28, 0.86, -0.6, 0.6]], "avbras": [["fa", 0.04, 0.6, -0.6, 0.6]],
  "quads": [["th", 0.1, 0.88, -0.45, 0.85]], "adduct": [["th", 0.05, 0.6, -1, -0.3]],
  "fess-moy": [["P", [[9.4, 0.84], [11.4, 0.88], [12.1, 0.98], [11.2, 1.07], [9.6, 1.0]]]]
};
const MB = {
  "traps": [["P", [[0, -0.1], [4.4, -0.07], [11, -0.03], [6.2, 0.12], [2.6, 0.32], [0, 0.44]]]],
  "dos-ep": [["P", [[0.8, 0.12], [6.4, 0.14], [7, 0.32], [2.8, 0.44], [0.8, 0.44]]]],
  "dos-larg": [["P", [[7.4, 0.22], [12.3, 0.27], [11.6, 0.5], [7.6, 0.78], [3.6, 0.82], [5.6, 0.5]]]],
  "lomb": [["P", [[0.6, 0.6], [4.6, 0.62], [5.2, 0.94], [0.6, 0.98]]]],
  "fess": [["P", [[0.8, 1.0], [9.6, 0.98], [11.9, 1.12], [10, 1.33], [5, 1.37], [0.8, 1.3]]]],
  "fess-moy": [["P", [[6, 0.85], [11, 0.87], [11.9, 0.99], [8, 1.02]]]],
  "delt-post": [["ua", -0.15, 0.36, -0.9, 0.9]], "tri-lat": [["ua", 0.16, 0.84, 0.0, 0.85]], "tri-long": [["ua", 0.12, 0.8, -0.85, 0.2]],
  "avbras": [["fa", 0.04, 0.6, -0.6, 0.6]], "ischios": [["th", 0.12, 0.9, -0.7, 0.7]], "mollets": [["sh", 0.08, 0.55, -0.9, 0.9]],
  "adduct": [["th", 0.05, 0.5, -1, -0.45]]
};
// contour du buste de profil (u le long du buste depuis la hanche, v vers l'avant)
const TORSO_S = [[-6, 2.5], [0, 5.6], [6, 6.6], [14, 6.9], [21, 6.8], [26, 7.8], [31, 9.0], [35.5, 8.4], [39.5, 5.6], [42, 2.6],
  [42, -3.2], [39.5, -6.3], [34, -7.8], [27, -7.6], [20, -6.4], [13, -5.4], [6, -6.6], [0.5, -8.6], [-4.5, -8.2], [-8, -4.6], [-8.6, 0]];
// contour du buste de face (moitié droite, x depuis l'axe, y en fraction épaules → hanches)
const TORSO_F = [[4.0, -0.1], [8.5, -0.06], [13.2, -0.01], [13.6, 0.12], [12.4, 0.27], [12.3, 0.42], [10.8, 0.66], [11.2, 0.84], [12.0, 0.98], [10.5, 1.1], [3.0, 1.14], [0, 1.17]];
// tête de profil (u vers le haut de la tête, v vers le visage)
const HEAD_S = [[7.6, 0], [5.8, 5.2], [3.2, 6.4], [0.6, 8.0], [-0.6, 6.6], [-2.4, 6.6], [-4.8, 5.4], [-6.2, 2.6], [-5, -0.5], [-3.6, -5.4], [1.5, -7.4], [5.5, -5]];
const PELVIS_S = [[-6, 2.5], [0, 5.6], [6, 6.6], [11, 6.85], [11, -5.6], [6, -6.6], [0.5, -8.6], [-4.5, -8.2], [-8, -4.6], [-8.6, 0]];
const HAIR_S = [[8.0, 0.4], [6.9, 3.6], [5.2, 4.9], [5.6, 2.4], [3.9, -1.6], [0.6, -4.6], [-2.8, -6.0], [1.4, -7.8], [5.8, -5.3]];

function torsoMap(J, cv) {
  const H = J.hip, S = J.shoulder, F = J.F, M = add(mid(H, S), [-J.n[0] * cv, -J.n[1] * cv]);
  const t0 = unit(sub(M, H)), t1 = unit(sub(S, M));
  return (u, v) => {
    const s = u / T;
    let p, tan;
    if (s <= 0) { tan = t0; p = at(H, tan, u); }
    else if (s >= 1) { tan = t1; p = at(S, tan, u - T); }
    else {
      const a = 1 - s;
      p = [a * a * H[0] + 2 * a * s * M[0] + s * s * S[0], a * a * H[1] + 2 * a * s * M[1] + s * s * S[1]];
      tan = unit([2 * a * (M[0] - H[0]) + 2 * s * (S[0] - M[0]), 2 * a * (M[1] - H[1]) + 2 * s * (S[1] - M[1])]);
    }
    return at(p, [-tan[1] * F, tan[0] * F], v);
  };
}
function frontMap(J) { // buste de face : x latéral, y fraction épaules → hanches (rétréci en haut si le buste tourne)
  const Ms = mid(J.shoulder, J.shoulder2), Mh = mid(J.hip, J.hip2), down = unit(sub(Mh, Ms)), L = len(sub(Mh, Ms)), lat = [-down[1], down[0]], cw = J.cw ?? 1;
  return (x, y) => at(at(Ms, lat, -x * (cw + (1 - cw) * Math.min(1, Math.max(0, y)))), down, y * L);
}

// ---------- accessoires ----------
const L_ = (a, b, w, c) => ["line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], "stroke-width": w }, c];
const C_ = (p, r, c) => ["circle", { cx: p[0], cy: p[1], r }, c];
const LAYER = { plate: "m", db: "f", dbh: "f", dbv: "f", kb: "f", db2: "f", dbe2: "f", bar2: "f", bbf: "f", handle2: "f", rope: "f", wheel: "f", vbar: "f", plateT: "m", dba: "f", barend: "f", vh: "f", dbv2: "f", platem: "f", pad2: "f" };
function plateAt(out, c, r) { out.push(C_(c, r, "apl"), C_(c, r * 0.62, "apl2"), C_(c, Math.min(2.4, r * 0.3), "ahub")); }
function prop(p, J, out) {
  const k = p[0], jn = p[1] === "hand" ? "grip" : p[1] === "hand2" ? "grip2" : p[1], j = typeof p[1] === "string" ? J[jn] || J[p[1]] : null;
  switch (k) {
    case "rect": out.push(["rect", { x: p[1], y: p[2], width: p[3], height: p[4], rx: Math.min(3, p[4] / 2) }, "ae"]); break;
    case "line": out.push(L_([p[1], p[2]], [p[3], p[4]], p[5] || 4, "ael")); break;
    case "circ": out.push(C_([p[1], p[2]], p[3], "ae")); break;
    case "post2": out.push(L_([p[1], p[2]], [p[1], p[3]], p[4], "ael"), L_([2 * CX - p[1], p[2]], [2 * CX - p[1], p[3]], p[4], "ael")); break;
    case "plate": plateAt(out, add(j, [p[2], p[3]]), p[4]); break;
    case "db": { // haltère vu de bout
      const c = j, r = p[2] || 5.2, pts = [];
      for (let i = 0; i < 6; i++) pts.push(at(c, dirv(30 + i * 60), r));
      out.push(["path", { d: poly(pts) }, "apl"], C_(c, 1.6, "ahub"));
      break;
    }
    case "dbh": case "dbv": { // haltère de côté : perpendiculaire à l'avant-bras (dbh) ou vertical (dbv)
      const u = k === "dbv" ? [1, 0] : J[p[1] === "hand" ? "hdir" : p[1] === "hand2" ? "hdir2" : "hdir"], n = [-u[1], u[0]], a = at(j, n, -7.5), b = at(j, n, 7.5);
      out.push(L_(a, b, 2.4, "abar"));
      for (const e of [a, b]) { const c = at(e, n, e === a ? -1.5 : 1.5); out.push(["rect", { x: c[0] - 3, y: c[1] - 4.6, width: 6, height: 9.2, rx: 1.6, transform: `rotate(${f1(ang([0, 0], n))} ${f1(c[0])} ${f1(c[1])})` }, "apl"]); }
      break;
    }
    case "kb": { const c = add(j, [0, 6.5]); out.push(["path", { d: `M${fp(add(j, [-3.4, 1]))}Q${fp(add(j, [0, -5]))} ${fp(add(j, [3.4, 1]))}` }, "akh"], C_(c, 6.2, "apl"), C_(add(c, [0, -1]), 1.4, "ahub")); break; }
    case "db2": for (const h of [J.grip, J.grip2]) { out.push(L_([h[0] - 8, h[1]], [h[0] + 8, h[1]], 2.4, "abar"), ["rect", { x: h[0] - 11, y: h[1] - 4.6, width: 4.5, height: 9.2, rx: 1.5 }, "apl"], ["rect", { x: h[0] + 6.5, y: h[1] - 4.6, width: 4.5, height: 9.2, rx: 1.5 }, "apl"]); } break;
    case "dbe2": for (const h of [J.grip, J.grip2]) { const pts = []; for (let i = 0; i < 6; i++) pts.push(at(h, dirv(i * 60), 5)); out.push(["path", { d: poly(pts) }, "apl"], C_(h, 1.6, "ahub")); } break;
    case "cable": { const q = [p[1], p[2]], g = J[p[3] === "hand" ? "grip" : p[3]] || J[p[3]]; out.push(L_(q, g, 1.2, "ac"), C_(q, 3.6, "apul"), C_(q, 1.2, "ahub")); break; }
    case "cable2": out.push(L_([p[1], p[2]], J.grip, 1.2, "ac"), L_([2 * CX - p[1], p[2]], J.grip2, 1.2, "ac"), C_([p[1], p[2]], 3.6, "apul"), C_([2 * CX - p[1], p[2]], 3.6, "apul")); break;
    case "cablec": { const m = mid(J.grip, J.grip2); out.push(L_([p[1], p[2]], m, 1.2, "ac")); break; }
    case "bar2": { const y = (J.grip[1] + J.grip2[1]) / 2; out.push(L_([J.grip2[0] - p[1], y], [J.grip[0] + p[1], y], 3, "abar")); break; }
    case "bbf": { // barre vue de face : barre + disques aux extrémités
      const y = (J.grip[1] + J.grip2[1]) / 2, e = p[1] || 34, h = p[2] || 22, x1 = J.grip2[0] - e, x2 = J.grip[0] + e;
      out.push(L_([x1 - 6, y], [x2 + 6, y], 2.6, "abar"), ["rect", { x: x1 - 4, y: y - h / 2, width: 5, height: h, rx: 1.6 }, "apl"], ["rect", { x: x2 - 1, y: y - h / 2, width: 5, height: h, rx: 1.6 }, "apl"]);
      break;
    }
    case "handle2": for (const h of [J.grip, J.grip2]) out.push(L_([h[0], h[1] - 5], [h[0], h[1] + 5], 3, "abar")); break;
    case "vbar": { const g = J.grip; out.push(L_(at(g, [1, 0], -4), at(g, [1, 0], 4), 3, "abar")); break; }
    case "rope": { const g = J.grip; out.push(L_(add(g, [-1.5, -2]), add(g, [1.5, 4]), 2.6, "arope")); break; }
    case "pad": out.push(C_(add(j, [p[2], p[3]]), p[4], "ae")); break;
    case "padl": { const kj = p[1] === "ankle2" ? J.knee2 : J.knee, u = unit(sub(j, kj)), n = [-u[1], u[0]]; out.push(C_(at(at(j, u, p[2]), n, p[3]), p[4], "ae")); break; }
    case "padt": { const kj = J[p[5] || "hip"], u = unit(sub(j, kj)), n = [-u[1], u[0]]; out.push(C_(at(at(j, u, p[2]), n, p[3]), p[4], "ae")); break; }
    case "platform": { const c = add(j, [p[4], p[5]]), u = dirv(p[2]), a = at(c, u, -p[3] / 2), b = at(c, u, p[3] / 2); out.push(L_(a, b, 5, "ael")); break; }
    case "hline": out.push(L_([p[3], j[1] + p[2]], [j[0], j[1] + p[2]], p[4], "ael")); break;
    case "stack": { // pile de charges d'une machine
      const [x, y, w, h] = p.slice(1, 5);
      out.push(["rect", { x, y, width: w, height: h, rx: 1.5 }, "astk"]);
      for (let yy = y + 3; yy < y + h - 1; yy += 3.2) out.push(L_([x + 1.2, yy], [x + w - 1.2, yy], 0.7, "astl"));
      break;
    }
    case "rails": out.push(L_([p[1], p[2]], [p[1], p[3]], 1.6, "ael"), L_([p[1] + (p[4] || 6), p[2]], [p[1] + (p[4] || 6), p[3]], 1.6, "ael")); break;
    case "wheel": out.push(C_(add(j, [0, 3.5]), 6.2, "apl"), C_(add(j, [0, 3.5]), 2, "ahub")); break;
    case "lever": { // barre pivotant au sol (rowing T) : pivot, prise, dépassement, rayon du disque
      const pv = [p[1], p[2]], g = J[p[3] === "hand" || !p[3] ? "grip" : p[3]], e = at(g, unit(sub(g, pv)), p[4] ?? 6);
      out.push(L_(pv, e, 2.8, "abar")); plateAt(out, e, p[5] || 10); break;
    }
    case "box": out.push(["rect", { x: p[1], y: p[2], width: p[3], height: p[4], rx: 2 }, "abox"]); break;
    case "padline": out.push(L_([p[1], p[2]], [p[3], p[4]], p[5] || 6, "aep")); break; // coussin allongé
    case "link": out.push(L_([p[1], p[2]], add(J[p[3] === "hand" ? "grip" : p[3]], [p[5] || 0, p[6] || 0]), p[4] || 3, "abar")); break; // levier de machine
    case "jline": { const q = J[jn]; out.push(L_(add(q, [p[2], p[3]]), add(q, [p[4], p[5]]), p[6] || 6, p[7] === "bar" ? "abar" : "aep")); break; } // coussin ou barre lié à une articulation
    case "plateT": plateAt(out, at(at(J.shoulder, J.d, p[1]), J.n, p[2]), p[3] || 12); break; // barre posée sur le buste (repère du buste)
    case "barend": out.push(C_(j, p[2] || 2.2, "abar")); break; // barre vue de bout
    case "vh": out.push(L_(add(j, [0, -5]), add(j, [0, 5]), 3, "abar")); break; // poignée verticale
    case "dba": { // haltère dans l'axe de l'avant-bras (pull-over)
      const u = J[jn === "grip2" ? "hdir2" : "hdir"], c = at(j, u, 4), a = at(c, u, -7), b = at(c, u, 7), n = [-u[1], u[0]];
      out.push(L_(a, b, 2.4, "abar"));
      for (const e of [a, b]) { const q = at(e, u, e === a ? -1.5 : 1.5); out.push(["rect", { x: q[0] - 3, y: q[1] - 4.6, width: 6, height: 9.2, rx: 1.6, transform: `rotate(${f1(ang([0, 0], u) + 90)} ${f1(q[0])} ${f1(q[1])})` }, "apl"]); }
      void n; break;
    }
    case "pad2": for (const [q, sx] of [[J[p[1]], 1], [J[p[1] + "2"], -1]]) out.push(C_(add(q, [p[2] * sx, p[3]]), p[4], "ae")); break;
    case "sled": { const d = J.d, n = J.n, a = add(add(J.hip, [d[0] * p[1], d[1] * p[1]]), [-n[0] * p[3], -n[1] * p[3]]), b = add(add(J.hip, [d[0] * p[2], d[1] * p[2]]), [-n[0] * p[3], -n[1] * p[3]]); out.push(L_(a, b, p[4] || 6, "aep")); break; }
    case "dbv2": for (const h of [J.grip, J.grip2]) out.push(L_([h[0], h[1] - 7], [h[0], h[1] + 7], 2.4, "abar"), ["rect", { x: h[0] - 4.6, y: h[1] - 11, width: 9.2, height: 4.5, rx: 1.5 }, "apl"], ["rect", { x: h[0] - 4.6, y: h[1] + 6.5, width: 9.2, height: 4.5, rx: 1.5 }, "apl"]); break;
    case "platem": plateAt(out, mid(J.grip, J.grip2), p[1] || 9); break;
    case "hbar2": { const y = (J[p[1]][1] + J[p[1] + "2"][1]) / 2 + p[2]; out.push(L_([J[p[1] + "2"][0] - p[3], y], [J[p[1]][0] + p[3], y], p[4] || 5, "aep")); break; }
  }
}

// ---------- corps ----------
function bodyParts(spec, J, P) {
  const zt = spec.zt || [], zs = spec.zs || [], s = [], ZL = zoneList(zt, zs);
  const near = { b: "bd", o: "bo" }, far = { b: "bdf", o: null };
  const group = (paths, c, mlist) => { if (c.o) for (const d of paths) s.push(["path", { d }, c.o]); for (const d of paths) s.push(["path", { d }, c.b]); for (const m of mlist) s.push(m); };
  if (J.v === "side") {
    const F = J.F, nfL = u => [F * u[1], -F * u[0]];
    const limb = (A, B, pr) => frame(A, B, nfL);
    const segM = (fr, key, far_) => {
      const out = [];
      for (const [z, c] of ZL) for (const m of MS[z] || []) if (m[0] === key) out.push(["path", { d: segMuscle(fr, PROF[key], m.slice(1)) }, c + (far_ ? " far" : "")]);
      return out;
    };
    const footD = (A, fd) => { const sd = F > 0 ? [-fd[1], fd[0]] : [fd[1], -fd[0]], P_ = (u, v) => at(at(A, fd, u), sd, v);
      return smooth([P_(-1.2, -2.4), P_(-3.3, 0.6), P_(-2.6, 3.5), P_(3.5, 3.7), P_(8.6, 3.3), P_(10.6, 2.3), P_(10, 0.6), P_(5, -0.6), P_(1.8, -2.6)]); };
    const handD = (W, hd) => { const c = at(W, hd, 3), n = [-hd[1], hd[0]], P_ = (u, v) => at(at(c, hd, u), n, v);
      return smooth([P_(-3.2, -2.1), P_(0.5, -2.6), P_(3.6, -1.6), P_(3.9, 1.2), P_(1, 2.6), P_(-3, 2.1)]); };
    const leg = (H, K, A, fd, far_) => {
      const t = limb(H, K), sh = limb(K, A);
      return [[segShape(t, PROF.th), segShape(sh, PROF.sh), footD(A, fd)], [...segM(t, "th", far_), ...segM(sh, "sh", far_)]];
    };
    const arm = (S, E, W, hd, far_) => {
      const ua = limb(S, E), fa = limb(E, W);
      return [[segShape(ua, PROF.ua), segShape(fa, PROF.fa), handD(W, hd)], [...segM(ua, "ua", far_), ...segM(fa, "fa", far_)]];
    };
    const [lp2, lm2] = leg(J.hip2, J.knee2, J.ankle2, J.fdir2, true), [ap2, am2] = arm(J.shoulder2, J.elbow2, J.hand2, J.hdir2, true);
    // buste, cou et tête
    const tm = torsoMap(J, P.cv || 0), hu = J.hu, // axe de la tête (J.hdir = direction de la main)
      hv = [-hu[1] * F, hu[0] * F], HP = (u, v) => at(at(J.head, hu, u), hv, v);
    const torso = smooth(TORSO_S.map(([u, v]) => tm(u, v)));
    const neck = poly([tm(39, 3.4), tm(39, -3.8), HP(-4.4, -3.6), HP(-5.4, 2.4)]);
    const head = smooth(HEAD_S.map(([u, v]) => HP(u, v)));
    const tmus = [];
    for (const [z, c] of ZL) for (const m of MS[z] || []) if (m[0] === "T") {
      const [, u0, u1, v0, v1, mode] = m, pts = [], N = 7;
      // v0 = profondeur intérieure (unités depuis l'axe ; si |v0| ≤ 1 : fraction), v1 = ±1 côté avant/arrière ; mode c = bande centrale
      const edge = u => { const sgn = v1 > 0 ? 1 : -1; let best = 0; for (let i = 0; i < TORSO_S.length; i++) { const a = TORSO_S[i], b = TORSO_S[(i + 1) % TORSO_S.length]; if ((a[1] > 0) === (sgn > 0) && (b[1] > 0) === (sgn > 0) && ((a[0] - u) * (b[0] - u) <= 0) && a[0] !== b[0]) best = a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0]); } return best || sgn * 5; };
      if (mode === "c") { for (let i = 0; i <= N; i++) { const u = u0 + (u1 - u0) * i / N, s_ = Math.sin(Math.PI * i / N); pts.push(tm(u, v1 * (0.4 + 0.6 * s_))); } for (let i = N - 1; i > 0; i--) { const u = u0 + (u1 - u0) * i / N, s_ = Math.sin(Math.PI * i / N); pts.push(tm(u, v0 * (0.4 + 0.6 * s_))); } }
      else {
        for (let i = 0; i <= N; i++) { const u = u0 + (u1 - u0) * i / N, e = edge(u), s_ = Math.sin(Math.PI * i / N); pts.push(tm(u, e - Math.sign(e) * (0.7 + 0.5 * (1 - s_)))); }
        for (let i = N - 1; i > 0; i--) { const u = u0 + (u1 - u0) * i / N, e = edge(u), s_ = Math.sin(Math.PI * i / N), inner = Math.sign(e) * Math.abs(v0); pts.push(tm(u, e - (e - inner) * (0.2 + 0.8 * s_) - Math.sign(e) * 0.7)); }
      }
      tmus.push(["path", { d: smooth(pts) }, c, undefined, u0]);
    }
    const [lp, lm] = leg(J.hip, J.knee, J.ankle, J.fdir, false), [ap, am] = arm(J.shoulder, J.elbow, J.hand, J.hdir, false);
    const pelvis = smooth(PELVIS_S.map(([u, v]) => tm(u, v))), low = tmus.filter(m => m[4] < 11);
    return { far: () => { group(lp2, far, lm2); group(ap2, far, am2); },
      body: () => {
        group([torso, neck, head], near, tmus.map(m => m.slice(0, 3)));
        s.push(["path", { d: smooth(HAIR_S.map(([u, v]) => HP(u, v))) }, "hair"], ["ellipse", { cx: HP(0.2, -1.8)[0], cy: HP(0.2, -1.8)[1], rx: 1.3, ry: 2.0, transform: `rotate(${f1(ang([0, 0], hu) + 90)} ${f1(HP(0.2, -1.8)[0])} ${f1(HP(0.2, -1.8)[1])})` }, "ear"]);
      },
      near: () => { group(lp, near, lm); s.push(["path", { d: pelvis }, "bd"], ...low.map(m => m.slice(0, 3))); group(ap, near, am); }, s };
  }
  // vue de face, de dos ou de dessus
  const back = !!spec.back, MM = back ? MB : MF, tm = frontMap(J);
  const latOf = right => u => (right ? [u[1], -u[0]] : [-u[1], u[0]]);
  const segM = (fr, key, right) => {
    const out = [];
    for (const [z, c] of ZL) for (const m of MM[z] || []) if (m[0] === key) out.push(["path", { d: segMuscle(fr, PROFF[key], m.slice(1)) }, c]);
    return out;
  };
  const limbF = (A, B, key, right) => { const fr = frame(A, B, latOf(right)); return [segShape(fr, PROFF[key]), segM(fr, key, right)]; };
  const footF = A => smooth([add(A, [-2.6, -1.5]), add(A, [2.6, -1.5]), add(A, [3.6, 3.4]), add(A, [0, 4.2]), add(A, [-3.6, 3.4])]);
  const handF = (W, hd) => { const c = at(W, hd, 2.6); return ["ellipse", { cx: c[0], cy: c[1], rx: 2.7, ry: 3.4, transform: `rotate(${f1(ang([0, 0], hd) - 90)} ${f1(c[0])} ${f1(c[1])})` }]; };
  const legs = [], legM = [], arms = [], armM = [];
  for (const [H, K, A, right] of [[J.hip, J.knee, J.ankle, true], [J.hip2, J.knee2, J.ankle2, false]]) {
    const [a, am] = limbF(H, K, "th", right), [b, bm] = limbF(K, A, "sh", right);
    legs.push(a, b, footF(A)); legM.push(...am, ...bm);
  }
  const handEls = [];
  for (const [S, E, W, hd, right] of [[J.shoulder, J.elbow, J.hand, J.hdir, true], [J.shoulder2, J.elbow2, J.hand2, J.hdir2, false]]) {
    const [a, am] = limbF(S, E, "ua", right), [b, bm] = limbF(E, W, "fa", right);
    arms.push(a, b); armM.push(...am, ...bm); handEls.push(handF(W, hd));
  }
  const pts = [...TORSO_F, ...TORSO_F.slice(0, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => tm(x, y));
  const torso = smooth(pts), Ms = mid(J.shoulder, J.shoulder2), down = unit(sub(mid(J.hip, J.hip2), Ms));
  const hc = J.head, neck = poly([at(Ms, [-down[1], down[0]], 3.6), at(Ms, [down[1], -down[0]], 3.6), add(at(hc, [down[1], -down[0]], 3.2), [0, 0]), at(hc, [-down[1], down[0]], 3.2)].map(p => p));
  const ha = ang([0, 0], down) - 90;
  const head = ["ellipse", { cx: hc[0], cy: hc[1], rx: 6.2, ry: 7.6, transform: `rotate(${f1(ha)} ${f1(hc[0])} ${f1(hc[1])})` }];
  const tmus = [];
  for (const [z, c] of ZL) for (const m of MM[z] || []) if (m[0] === "P") {
    tmus.push(["path", { d: smooth(m[1].map(([x, y]) => tm(x, y))) }, c], ["path", { d: smooth(m[1].map(([x, y]) => tm(-x, y))) }, c]);
  }
  const hidden = back && (P.sw ?? 0) > 45;
  const armsG = () => { for (const d of arms) s.push(["path", { d }, "bo"]); for (const h of handEls) s.push([h[0], h[1], "bo"]); for (const d of arms) s.push(["path", { d }, hidden ? "bdf" : "bd"]); for (const h of handEls) s.push([h[0], h[1], hidden ? "bdf" : "bd"]); if (!hidden) s.push(...armM); };
  return { s, hidden,
    far: () => { if (hidden) armsG(); },
    body: () => {
      const legsG = () => { for (const d of legs) s.push(["path", { d }, "bo"]); for (const d of legs) s.push(["path", { d }, "bd"]); s.push(...legM); };
      if (!spec.legsFront) legsG(); // legsFront : genoux devant le buste (assis face à l'observateur)
      s.push(["path", { d: neck }, "bo"], ["path", { d: torso }, "bo"], [head[0], head[1], "bo"], ["path", { d: neck }, "bd"], ["path", { d: torso }, "bd"], [head[0], head[1], "bd"], ...tmus);
      const hairY = back ? 3.2 : -2.2, hc2 = at(hc, down, -7.6 + 2.2), r = back ? 7.4 : 6.6;
      s.push(["path", { d: back ? `M${fp(at(hc, [-down[1], down[0]], 6.3))}A6.3 7.7 ${f1(ha)} 1 1 ${fp(at(hc, [down[1], -down[0]], 6.3))}Q${fp(at(hc, down, hairY + 4.6))} ${fp(at(hc, [-down[1], down[0]], 6.3))}Z` : `M${fp(at(at(hc, [-down[1], down[0]], 6.2), down, -1))}A6.2 7.6 ${f1(ha)} 0 1 ${fp(at(at(hc, [down[1], -down[0]], 6.2), down, -1))}Q${fp(at(hc, down, -4.4))} ${fp(at(at(hc, [-down[1], down[0]], 6.2), down, -1))}Z` }, "hair"]);
      if (spec.legsFront) legsG();
      void hc2; void r;
    },
    near: () => { if (!hidden) armsG(); } };
}

function scene(spec, P, J) {
  const out = { b: [], m: [], f: [] };
  for (const p of spec.props || []) {
    const last = p[p.length - 1], lay = typeof last === "string" && /^[bmf]$/.test(last) ? last : LAYER[p[0]] || "b";
    prop(p, J, out[lay]);
  }
  const parts = bodyParts(spec, J, P), s = parts.s;
  if (spec.ground !== false) s.push(L_([6, GY], [194, GY], 1.4, "ag"));
  s.push(...out.b);
  parts.far();
  s.push(...out.m);
  parts.body();
  parts.near();
  s.push(...out.f);
  return s;
}

// ---------- données techniques ----------
// Quand un segment du bras est raccourci (us / fs < 1), il sort du plan du dessin : l'angle affiché est l'angle réel (3D).
const OUT = (v, L) => Math.sqrt(Math.max(0, L * L - v[0] * v[0] - v[1] * v[1]));
const acosD = c => Math.acos(Math.max(-1, Math.min(1, c))) / R;
function elbowA(S, E, W, P) {
  if ((P.us ?? 1) > 0.995 && (P.fs ?? 1) > 0.995) return jang(E, S, W);
  const a = sub(S, E), b = sub(W, E);
  return acosD((a[0] * b[0] + a[1] * b[1] - OUT(a, UA) * OUT(b, FA)) / (UA * FA));
}
function shoulderA(J, P) {
  const ref = J.v === "side" ? sub(J.hip, J.shoulder) : [0, 10];
  if ((P.us ?? 1) > 0.995) return jang(J.shoulder, add(J.shoulder, ref), J.elbow);
  const e = sub(J.elbow, J.shoulder), r = unit(ref);
  return acosD((r[0] * e[0] + r[1] * e[1]) / UA);
}
const MET = {
  elbow: { lab: "Coude", v: (J, P) => elbowA(J.shoulder, J.elbow, J.hand, P), arc: J => [J.elbow, J.shoulder, J.hand, 6] },
  elbow2: { lab: "Coude", v: (J, P) => elbowA(J.shoulder2, J.elbow2, J.hand2, P), arc: J => [J.elbow2, J.shoulder2, J.hand2, 6] },
  knee: { lab: "Genou", v: J => jang(J.knee, J.hip, J.ankle), arc: J => [J.knee, J.hip, J.ankle, 7] },
  knee2: { lab: "Genou arrière", v: J => jang(J.knee2, J.hip2, J.ankle2), arc: J => [J.knee2, J.hip2, J.ankle2, 7] },
  hip: { lab: "Hanche", v: J => jang(J.hip, J.shoulder, J.knee), arc: J => [J.hip, J.shoulder, J.knee, 9] },
  shoulder: { lab: "Épaule", v: (J, P) => shoulderA(J, P), arc: J => [J.shoulder, J.v === "side" ? J.hip : [J.shoulder[0], J.shoulder[1] + 10], J.elbow, 8] },
  ankle: { lab: "Cheville", v: J => jang(J.ankle, J.knee, J.toe), arc: J => [J.ankle, J.knee, J.toe, 5.5] },
  sw: { lab: "Bras", v: (J, P) => P.sw ?? 0 },
  thigh: { lab: "Cuisse / verticale", v: J => Math.abs(nrm(ang(J.hip, J.knee) - 90)), arc: J => [J.hip, [J.hip[0], J.hip[1] + 10], J.knee, 10] },
  wrist: { lab: "Poignet", sn: "négatif : extension, positif : flexion", v: J => -J.F * nrm(ang(J.hand, J.grip) - ang(J.elbow, J.hand)), arc: J => [J.hand, at(J.hand, unit(sub(J.hand, J.elbow)), 6), J.grip, 5] },
  torso: { lab: "Buste" },
  body: { lab: "Corps" },
  path: { lab: "Trajectoire" }
};
const REFN = { h: "l'horizontale", hs: "l'horizontale (négatif : épaules sous les hanches)", v: "la verticale", t: "l'axe du buste" };
function torsoInfo(J, ref) {
  const a = ang(J.hip, J.shoulder), up = nrm(a + 90), v = Math.abs(up); // 0 = buste vertical
  if (ref === "hs") return 90 - v; // signé : positif quand les épaules sont plus hautes que les hanches
  return ref === "h" ? Math.abs(90 - v) : v;
}
function bodyInfo(J) { const a = ang(J.ankle, J.shoulder); return Math.abs(nrm(a)) > 90 ? 180 - Math.abs(nrm(a)) : Math.abs(nrm(a)); }
function metVal(m, J, P, spec) {
  if (m.k === "torso") return torsoInfo(J, m.ref);
  if (m.k === "body") return bodyInfo(J);
  return MET[m.k].v(J, P);
}
function techList(spec) {
  return (spec.tech || []).map(t => (typeof t === "string" ? { k: t } : t)).map(m => {
    if (m.k === "torso" && !m.ref) {
      const J0 = rig(spec, pose(spec, 0)), J1 = rig(spec, pose(spec, 1));
      m.ref = (torsoInfo(J0, "v") + torsoInfo(J1, "v")) / 2 > 55 ? "h" : "v";
    }
    return m;
  });
}
function loadPt(spec, J) { const l = spec.load || "grip"; return l === "grip" && J.v === "front" ? mid(J.grip, J.grip2) : J[l]; }
function pathInfo(spec) {
  const pts = [];
  for (let i = 0; i <= 20; i++) { const k = i / 20; pts.push(loadPt(spec, rig(spec, pose(spec, k)))); }
  if (spec.con === "BA") pts.reverse();
  const a = pts[0], b = pts[pts.length - 1], dv = sub(b, a), aH = Math.atan2(Math.abs(dv[1]), Math.abs(dv[0])) / R;
  const J0 = rig(spec, pose(spec, spec.con === "BA" ? 1 : 0)), td = J0.v === "side" ? unit(sub(J0.shoulder, J0.hip)) : [0, -1];
  const c = Math.abs(dv[0] * td[0] + dv[1] * td[1]) / (len(dv) || 1), aT = Math.acos(Math.min(1, c)) / R;
  return { pts, a, b, aH, aT, J0 };
}
const deg = v => `${Math.round(v) < 0 ? "\u2212" + Math.abs(Math.round(v)) : Math.round(v)}°`;
function arcD(c, a1, a2, r) {
  const d = nrm(a2 - a1), p1 = at(c, dirv(a1), r), p2 = at(c, dirv(a1 + d), r);
  return `M${fp(p1)}A${r} ${r} 0 0 ${d > 0 ? 1 : 0} ${fp(p2)}`;
}
function label(out, p, txt, boxes, away) {
  const w = txt.length * 3.3 + 3, hit = q => boxes.some(b => Math.abs(b[0] - q[0]) < (b[2] + w) / 2 + 1 && Math.abs(b[1] - q[1]) < 8.6);
  for (let i = 0; i < 6 && hit(p); i++) p = at(p, away || [0, -1], 5);
  boxes.push([p[0], p[1], w]);
  out.push(["rect", { x: p[0] - w / 2, y: p[1] - 4, width: w, height: 7.6, rx: 2.6 }, "tbg"], ["text", { x: p[0], y: p[1] + 2 }, "tt", txt]);
}
function techShapes(spec, P, J, info) {
  const out = [], boxes = [];
  for (const m of info.list.slice(0, 3)) {
    if (m.k === "path") {
      const pi = info.path, pts = pi.pts;
      out.push(["path", { d: "M" + pts.map(fp).join("L") }, "tkd"]);
      const e = pts[pts.length - 1], pe = pts[pts.length - 3] || pts[0], u = unit(sub(e, pe)), n = [-u[1], u[0]];
      out.push(["path", { d: poly([at(e, u, 2.2), add(at(e, u, -3), [n[0] * 2.4, n[1] * 2.4]), add(at(e, u, -3), [-n[0] * 2.4, -n[1] * 2.4])]) }, "tka"]);
      const dv = sub(pi.b, pi.a), ad = ang([0, 0], dv);
      let ra;
      if ((m.ref || "h") === "t") { const td = J.v === "side" ? ang(J.hip, J.shoulder) : -90; ra = Math.abs(nrm(td - ad)) > 90 ? td + 180 : td; }
      else ra = Math.abs(nrm(0 - ad)) > 90 ? 180 : 0;
      out.push(L_(pi.a, at(pi.a, dirv(ra), 13), 0.9, "tkr"), ["path", { d: arcD(pi.a, ra, ad, 9) }, "tk"]);
      label(out, at(pi.a, dirv(ra + nrm(ad - ra) / 2), 17), `${Math.round((m.ref || "h") === "t" ? pi.aT : pi.aH)}°`, boxes, dirv(ra + nrm(ad - ra) / 2));
      continue;
    }
    if (m.k === "torso" || m.k === "body") {
      const base = m.k === "torso" ? J.hip : J.ankle, tip = m.k === "torso" ? J.shoulder : J.shoulder, ta = ang(base, tip);
      const ra = m.ref === "h" || m.ref === "hs" || m.k === "body" ? (Math.abs(nrm(ta)) > 90 ? 180 : 0) : -90;
      out.push(L_(base, at(base, dirv(ra), 24), 0.9, "tkr"), ["path", { d: arcD(base, ra, ta, 15) }, "tk"]);
      label(out, at(base, dirv(ra + nrm(ta - ra) / 2), 23), deg(metVal(m, J, P, spec)), boxes, dirv(ra + nrm(ta - ra) / 2));
      continue;
    }
    if (m.k === "sw") continue;
    const [c, a, b, r] = MET[m.k].arc(J), a1 = ang(c, a), a2 = ang(c, b);
    out.push(["path", { d: arcD(c, a1, a2, r) }, "tk"]);
    const mida = a1 + nrm(a2 - a1) / 2;
    label(out, at(c, dirv(mida), r + 7.5), deg(metVal(m, J, P, spec)), boxes, dirv(mida));
  }
  return out;
}
function legend(spec, info) {
  return info.list.map(m => {
    if (m.k === "path") {
      const pi = info.path, ref = m.ref || "h";
      return { k: m.k, lab: m.lab || MET.path.lab, val: `${Math.round(ref === "t" ? pi.aT : pi.aH)}°`, note: `par rapport à ${REFN[ref]}${ref === "h" ? ` · ${Math.round(pi.aT)}° par rapport au buste` : ""}` };
    }
    const vals = [];
    for (let i = 0; i <= 20; i++) { const k = i / 20; vals.push(metVal(m, rig(spec, pose(spec, k)), pose(spec, k), spec)); }
    const lo = Math.round(Math.min(...vals)), hi = Math.round(Math.max(...vals));
    const lab = m.lab || (m.k === "torso" ? "Buste" : MET[m.k].lab);
    const range = `de ${deg(lo)} à ${deg(hi)}`;
    let note = m.k === "torso" || m.k === "body" ? `par rapport à ${REFN[m.k === "body" ? "h" : m.ref]}${hi - lo > 2 ? ` : ${range}` : ""}` : hi - lo > 2 ? range : "angle constant";
    if (MET[m.k] && MET[m.k].sn) note += ` (${MET[m.k].sn})`;
    return { k: m.k, lab, note, live: true, m };
  });
}

// ---------- interpolation ----------
// valeurs neutres : une clé absente de la pose de départ part de cette valeur (sinon elle reste constante)
const DEF = { us: 1, fs: 1, nk: 0, cv: 0, wa: 0, wa2: 0, rot: 0, tw: 0, bend: 0, dy: 0 };
function lerpPose(A, B, k) {
  const o = {};
  for (const key of new Set([...Object.keys(A), ...Object.keys(B)])) {
    const a = key in A ? A[key] : key in DEF ? DEF[key] : B[key], b = key in B ? B[key] : a;
    o[key] = Array.isArray(a) && Array.isArray(b) ? a.map((v, i) => v + (b[i] - v) * k) : typeof a === "number" && typeof b === "number" ? a + (b - a) * k : k < 0.5 ? a : b;
  }
  return o;
}
function pose(spec, k) {
  const A = spec.A, B = { ...A, ...spec.B };
  if (!spec.M) return lerpPose(A, B, k);
  const M = { ...A, ...spec.M };
  return k < 0.5 ? lerpPose(A, M, k * 2) : lerpPose(M, B, (k - 0.5) * 2);
}

// ---------- rendu SVG ----------
const NS = "http://www.w3.org/2000/svg";
function paint(svg, list) {
  let kids = svg.children;
  if (kids.length !== list.length || list.some((x, i) => kids[i].tagName !== x[0] || kids[i].getAttribute("class") !== x[2])) {
    svg.textContent = "";
    for (const x of list) { const el = document.createElementNS(NS, x[0]); el.setAttribute("class", x[2]); svg.appendChild(el); }
    kids = svg.children;
  }
  list.forEach((x, i) => {
    const el = kids[i];
    for (const a in x[1]) { const v = x[1][a]; el.setAttribute(a, typeof v === "number" ? Math.round(v * 10) / 10 : v); }
    if (x[3] != null && el.textContent !== x[3]) el.textContent = x[3];
  });
}
const cache = {};
function infoOf(id) {
  if (cache[id]) return cache[id];
  const spec = SPECS[id], list = techList(spec), path = list.some(m => m.k === "path") ? pathInfo(spec) : null;
  const info = { list, path };
  info.leg = legend(spec, info);
  return (cache[id] = info);
}
let techOn = false;
function draw(svg, id, k, leg) {
  const spec = SPECS[id];
  if (!spec) return;
  const P = pose(spec, k), J = rig(spec, P), list = scene(spec, P, J);
  if (techOn && spec.tech) {
    const info = infoOf(id);
    list.push(...techShapes(spec, P, J, info));
    if (leg) for (const [i, it] of info.leg.entries()) if (it.live) { const el = leg.querySelector(`[data-m="${i}"]`); if (el) { const v = deg(metVal(it.m, J, P, spec)); if (el.textContent !== v) el.textContent = v; } }
  }
  paint(svg, list);
}

// ---------- lecture en boucle ----------
const ease = x => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
function mixAt(p) {
  if (p < 0.12) return 0;
  if (p < 0.5) return ease((p - 0.12) / 0.38);
  if (p < 0.62) return 1;
  return 1 - ease((p - 0.62) / 0.38);
}
let cur = null, raf = 0, t0 = performance.now(), frozen = 0.05;
let paused = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
const phase = now => (paused ? frozen : ((now - t0) % PERIOD) / PERIOD);
function loop(now) {
  raf = 0;
  if (!cur || !cur.svg.isConnected) { cur = null; return; }
  draw(cur.svg, cur.id, mixAt(phase(now)), cur.leg);
  if (!paused) raf = requestAnimationFrame(loop);
}
function restart() { if (raf) cancelAnimationFrame(raf); raf = 0; if (cur) loop(performance.now()); }
const escH = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function fillLegend(el, id) {
  if (!el) return;
  const spec = SPECS[id];
  if (!techOn || !spec || !spec.tech) { el.hidden = true; el.innerHTML = ""; return; }
  const info = infoOf(id);
  el.innerHTML = info.leg.map((it, i) => `<li><span class="tn">${escH(it.lab)}</span><b class="tv"${it.live ? ` data-m="${i}"` : ""}>${escH(it.val || "")}</b><span class="tr">${escH(it.note)}</span></li>`).join("") + (spec.tn ? `<li class="tip">${escH(spec.tn)}</li>` : "");
  el.hidden = false;
}

window.Anim = {
  has: id => !!SPECS[id],
  cap: id => (SPECS[id] ? SPECS[id].cap || (SPECS[id].v === "front" ? (SPECS[id].back ? "Vue de dos" : "Vue de face") : "Vue de profil") : ""),
  hasTech: id => !!(SPECS[id] && SPECS[id].tech && SPECS[id].tech.length),
  mount(svg, id, leg) { cur = { svg, id, leg }; fillLegend(leg, id); restart(); },
  toggle() {
    const now = performance.now();
    if (paused) { t0 = now - frozen * PERIOD; paused = false; } else { frozen = ((now - t0) % PERIOD) / PERIOD; paused = true; }
    restart();
    return !paused;
  },
  playing: () => !paused,
  tech(on) { if (on != null) { techOn = !!on; if (cur) { fillLegend(cur.leg, cur.id); restart(); } } return techOn; },
  info: id => (SPECS[id] && SPECS[id].tech ? infoOf(id).leg.map(l => ({ lab: l.lab, note: l.note, val: l.val })) : []),
  draw(svg, id, k, leg) { draw(svg, id, k, leg); }, // pour les tests : Anim.draw(svg, id, 0 = départ … 1 = arrivée)
  rig: (id, k) => rig(SPECS[id], pose(SPECS[id], k)), // pour les tests : positions des articulations
  ids: () => Object.keys(SPECS)
};
})();
