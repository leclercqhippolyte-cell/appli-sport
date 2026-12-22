"""Atelier : pièces de machines de musculation construites dans Blender (module bpy), pour l'appli.

Les pièces (tubes cintrés, poutres, plaques chanfreinées, poulies, coussins, soudures) sont décrites dans le repère
de l'appli : mètres, x = gauche du pratiquant, y = haut, z = devant lui. Blender a son axe z vers le haut :
le point (x, y, z) de l'appli y est rangé en (x, -z, y).

Chaque pièce porte sa couleur (PALETTE) et ses coordonnées de texture en mètres ; `assemble` réunit les pièces par
groupe (un groupe = un objet de l'appli), `cuit_ombres` calcule avec Cycles les ombres de contact entre les pièces,
et `exporte` écrit les fichiers lus par machines3d.js.
"""
import argparse
import gzip
import json
import math
import os

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon

# couleur (sRVB), rugosité, métal : relevés sur les photos des machines Basic-Fit
PALETTE = {
    "orange": (0xE05C00, 0.20, 0.0),      # peinture brillante des tours
    "noir": (0x252624, 0.40, 0.10),       # peinture satinée des cadres et des bras
    "laque": (0x18191A, 0.22, 0.0),       # plastique noir brillant (coiffe, porte-gourde, tube des poignées)
    "sellerie": (0x282927, 0.55, 0.0),    # coussins
    "caoutchouc": (0x161717, 0.78, 0.0),
    "fonte": (0x1B1C1E, 0.50, 0.25),      # plaques de charge
    "chrome": (0xDFE1E4, 0.16, 1.0),
    "acier": (0xB4B7BB, 0.34, 0.9),       # visserie, câbles gainés
    "blanc": (0xF2F1EC, 0.38, 0.0),
    "jaune": (0xF2B211, 0.36, 0.0),       # réglages
    "carenage": (0x938E84, 0.42, 0.0),
    "gris": (0x8F9294, 0.55, 0.0),
    "fume": (0x65635A, 0.30, 0.0),        # carénage fumé, vu à contre-jour
}

R = math.pi / 180
v = lambda *a: np.array(a, float)  # noqa: E731
unit = lambda a: a / (np.linalg.norm(a) or 1.0)  # noqa: E731


class Piece:
    """Maillage d'une pièce : sommets (repère de l'appli), faces, coordonnées de texture par coin de face (mètres)."""

    def __init__(self, V=None, F=None, UV=None):
        self.V = np.zeros((0, 3)) if V is None else np.asarray(V, float)
        self.F = F or []
        self.UV = UV or []

    def __add__(self, o):
        n = len(self.V)
        return Piece(np.vstack([self.V, o.V]), self.F + [tuple(i + n for i in f) for f in o.F], self.UV + o.UV)

    def deplace(self, d):
        return Piece(self.V + np.asarray(d, float), list(self.F), list(self.UV))

    def bvh(self):
        return BVHTree.FromPolygons([tuple(p) for p in self.V], self.F)


# ---------- lignes ----------
def arrondi(pts, rayons, pas=11):
    """Ligne brisée dont les coins sont remplacés par des arcs (tube cintré) ; rayons : un par sommet intérieur."""
    P = [np.asarray(p, float) for p in pts]
    if not isinstance(rayons, (list, tuple)):
        rayons = [rayons] * (len(P) - 2)
    out = [P[0]]
    for i, r in enumerate(rayons, 1):
        a, b, c = P[i - 1], P[i], P[i + 1]
        u, w = unit(a - b), unit(c - b)
        ang = math.acos(np.clip(np.dot(u, w), -1, 1))
        turn = math.pi - ang
        if turn < 1e-3:
            continue
        d = min(r * math.tan(turn / 2), 0.49 * np.linalg.norm(a - b), 0.49 * np.linalg.norm(c - b))
        r = d / math.tan(turn / 2)
        o = b + unit(u + w) * (r / math.cos(turn / 2))
        e0 = b + u * d - o
        e1 = unit(np.cross(np.cross(e0, b + w * d - o), e0)) * r
        n = max(2, math.ceil(turn / (pas * R)))
        out += [o + e0 * math.cos(turn * k / n) + e1 * math.sin(turn * k / n) for k in range(n + 1)]
    out.append(P[-1])
    return np.array(out)


def lisse(pts, pas=9, n=400):
    """Courbe lisse passant par les points (Catmull-Rom), ramenée au nombre de points utile : un par `pas` degrés."""
    P = np.asarray(pts, float)
    P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    t = np.r_[0, np.cumsum(np.sqrt(np.linalg.norm(np.diff(P, axis=0), axis=1)))]
    D = []
    for i in range(1, len(P) - 2):
        for s in np.linspace(t[i], t[i + 1], max(8, n // len(P)), endpoint=False):
            A = [P[k] + (P[k + 1] - P[k]) * (s - t[k]) / (t[k + 1] - t[k]) for k in (i - 1, i, i + 1)]
            B = [A[k] + (A[k + 1] - A[k]) * (s - t[i - 1 + k]) / (t[i + 1 + k] - t[i - 1 + k]) for k in (0, 1)]
            D.append(B[0] + (B[1] - B[0]) * (s - t[i]) / (t[i + 1] - t[i]))
    D = np.array(D + [P[-2]])
    T = np.diff(D, axis=0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    out, last = [D[0]], T[0]
    for k in range(1, len(T)):
        if math.acos(np.clip(np.dot(last, T[k]), -1, 1)) > pas * R:
            out.append(D[k])
            last = T[k]
    out.append(D[-1])
    return np.array(out)


def rond(r, n=18):
    a = np.arange(n) * 2 * math.pi / n
    return np.c_[r * np.cos(a), r * np.sin(a)]


def rect(w, h, r, n=3):
    """Section rectangulaire à coins arrondis, tournée dans le sens direct."""
    out = []
    for cx, cy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for k in range(n + 1):
            a = (a0 + 90 * k / n) * R
            out.append((cx * (w / 2 - r) + r * math.cos(a), cy * (h / 2 - r) + r * math.sin(a)))
    return np.array(out)


def contour(pts, r, n=4):
    """Polygone plan (sens direct) aux coins arrondis de rayon r (nombre, ou un rayon par sommet)."""
    P = [np.r_[np.asarray(p, float), 0] for p in pts]
    m = len(P)
    rs = r if isinstance(r, (list, tuple)) else [r] * m
    out = []
    for i in range(m):
        a, b, c = P[i - 1], P[i], P[(i + 1) % m]
        if not rs[i]:
            out.append(b[:2])
            continue
        q = arrondi([(a + b) / 2, b, (b + c) / 2], [rs[i]], pas=90 / n)
        out += [x[:2] for x in q[1:-1]] or [b[:2]]
    return np.array(out)


def courbe(pts):
    """Relief défini par des points (position, hauteur), lissé : renvoie la fonction hauteur(position)."""
    z, h = np.array(pts, float).T
    fin = np.linspace(z[0], z[-1], 80)
    g = np.interp(fin, z, h)
    for _ in range(30):
        g[1:-1] = (g[:-2] + 2 * g[1:-1] + g[2:]) / 4
    return lambda q: float(np.interp(q, fin, g))


def aire(c):
    """Aire signée d'un contour plan : positive s'il tourne dans le sens direct."""
    return 0.5 * np.sum(c[:, 0] * np.roll(c[:, 1], -1) - np.roll(c[:, 0], -1) * c[:, 1])


# ---------- volumes ----------
def _reperes(P, haut=None):
    T = np.gradient(P, axis=0) if len(P) > 2 else np.repeat((P[1] - P[0])[None], 2, 0)
    if len(P) > 2:  # tangente = bissectrice des deux segments voisins
        S = np.diff(P, axis=0)
        S /= np.linalg.norm(S, axis=1)[:, None]
        T = np.vstack([S[0], S[:-1] + S[1:], S[-1]])
    T /= np.linalg.norm(T, axis=1)[:, None]
    out = []
    if haut is not None:  # poutre plate : sa hauteur reste orientée selon « haut »
        for t in T:
            b = unit(np.asarray(haut, float) - np.dot(haut, t) * t)
            out.append((np.cross(b, t), b, t))
        return out
    ref = v(0, 1, 0) if abs(T[0][1]) < 0.9 else v(1, 0, 0)
    b = unit(ref - np.dot(ref, T[0]) * T[0])
    for t in T:  # transport parallèle : pas de vrille
        b = unit(b - np.dot(b, t) * t)
        out.append((np.cross(b, t), b, t))
    return out


def balaye(pts, sec, haut=None, bouts=("plat", "plat"), ch=0.0025, dome=0.6, coupe=1.0):
    """Balaye une section le long d'une ligne. bouts : "plat" (chanfreiné), "dome" ou None (caché dans une autre pièce).

    coupe : longueur au-delà de laquelle le dépliage est coupé en tronçons, pour mieux remplir l'image des ombres."""
    P, n = np.asarray(pts, float), len(sec)
    fr = _reperes(P, haut)
    per = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.vstack([sec, sec[:1]]), axis=0), axis=1))]
    lon = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    ring = lambda c, f, s: [c + a * s * f[0] + h * s * f[1] for a, h in sec]  # noqa: E731
    V = [p for c, f in zip(P, fr) for p in ring(c, f, 1)]
    F, UV = [], []

    def strip(i0, i1, v0, v1, dx=0.0):
        for j in range(n):
            k = (j + 1) % n
            F.append((i0 + j, i0 + k, i1 + k, i1 + j))
            UV.append([(per[j] + dx, v0), (per[j + 1] + dx, v0), (per[j + 1] + dx, v1), (per[j] + dx, v1)])
    part = lon[-1] / max(1, math.ceil(lon[-1] / coupe - 0.35))
    decal = lambda i: min(lon[i] + lon[i + 1], 1.999 * lon[-1]) / 2 // part * (per[-1] + 0.02)  # noqa: E731  tronçon du segment i
    for i in range(len(P) - 1):
        strip(i * n, (i + 1) * n, lon[i], lon[i + 1], decal(i))
    rad = np.abs(sec).max(0).min()
    for end, kind in enumerate(bouts):
        if not kind:
            continue
        i = 0 if end == 0 else len(P) - 1
        c, f, s = P[i], fr[i], -1 if end == 0 else 1
        steps = [(1 - ch / rad, ch)] if kind == "plat" else [(math.cos(a * R), dome * rad * math.sin(a * R)) for a in (28, 56, 78)]
        prev, d, dx = i * n, 0.0, decal(max(i - 1, 0))
        for q, h in steps:
            idx = len(V)
            V += ring(c + f[2] * s * h, f, q)
            v0 = lon[i] + s * d
            d += math.hypot(h, (1 - q) * rad) * 0.5 + 0.0015
            if s > 0:
                strip(prev, idx, v0, lon[i] + d, dx)
            else:
                strip(idx, prev, lon[i] - d, v0, dx)
            prev = idx
        ctr = len(V)
        V.append(c + f[2] * s * (steps[-1][1] + (0 if kind == "plat" else 0.02 * rad)))
        q = steps[-1][0]
        off = np.array([per[-1] * 0.5 + end * rad * 2.4, lon[-1] + rad * 1.3 + 0.03])
        for j in range(n):
            k = (j + 1) % n
            a, b = (prev + j, prev + k) if s > 0 else (prev + k, prev + j)
            F.append((a, b, ctr))
            pa, pb = (sec[j], sec[k]) if s > 0 else (sec[k], sec[j])
            UV.append([tuple(off + pa * q), tuple(off + pb * q), tuple(off)])
    return Piece(V, F, UV)


def tube(pts, r, n=18, bouts=(None, None), **k):
    return balaye(pts, rond(r, n), None, bouts, **k)


def _base(axe):
    a = unit(np.asarray(axe, float))
    ref = v(0, 1, 0) if abs(a[1]) < 0.9 else v(0, 0, 1)
    e1 = unit(np.cross(ref, a))
    return e1, np.cross(a, e1), a


def tourne(profil, o, axe, n=24):
    """Pièce de révolution. profil : points (rayon, hauteur) du centre du dessous au centre du dessus, par l'extérieur."""
    e1, e2, a = _base(axe)
    o = np.asarray(o, float)
    pr = np.asarray(profil, float)
    lon = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))]
    rm = pr[:, 0].max()
    V, idx, F, UV = [], [], [], []
    for r, h in pr:
        if r < 1e-6:
            idx.append([len(V)] * n)
            V.append(o + h * a)
        else:
            idx.append(list(range(len(V), len(V) + n)))
            V += [o + r * (math.cos(t) * e1 + math.sin(t) * e2) + h * a for t in np.arange(n) * 2 * math.pi / n]
    du = 2 * math.pi * rm / n
    for i in range(len(pr) - 1):
        for j in range(n):
            k = (j + 1) % n
            f = [(idx[i][j], (j * du, lon[i])), (idx[i][k], ((j + 1) * du, lon[i])),
                 (idx[i + 1][k], ((j + 1) * du, lon[i + 1])), (idx[i + 1][j], (j * du, lon[i + 1]))]
            if pr[i, 0] < 1e-6:
                f = [f[0], f[2], f[3]]
            elif pr[i + 1, 0] < 1e-6:
                f = [f[0], f[1], f[2]]
            F.append(tuple(x[0] for x in f))
            UV.append([x[1] for x in f])
    return Piece(V, F, UV)


def cylindre(a, b, r, n=16, ch=0.002):
    """Cylindre chanfreiné entre deux points."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    L = np.linalg.norm(b - a)
    ch = min(ch, r * 0.4, L * 0.3)
    return tourne([(0, 0), (r - ch, 0), (r, ch), (r, L - ch), (r - ch, L), (0, L)], a, b - a, n)


def plaque(cont, ep, o, e1, e2, trous=(), ch=0.0015):
    """Plaque plane découpée : contour et trous dans le plan (e1, e2) passant par o, centrée en épaisseur."""
    e1, e2, o = unit(np.asarray(e1, float)), unit(np.asarray(e2, float)), np.asarray(o, float)
    e3 = np.cross(e1, e2)
    loops = [np.asarray(cont, float)] + [np.asarray(t, float) for t in trous]
    loops = [c if (aire(c) > 0) == (i == 0) else c[::-1] for i, c in enumerate(loops)]
    V, F, UV, tops, bots, ins = [], [], [], [], [], []
    y0 = loops[0][:, 1].max() + 0.01
    for c in loops:
        n = len(c)
        d = np.roll(c, -1, 0) - c
        d /= np.linalg.norm(d, axis=1)[:, None]
        nr = np.c_[-d[:, 1], d[:, 0]]
        m = nr + np.roll(nr, 1, 0)
        m /= np.maximum(np.sum(m * m, axis=1) / 2, 0.5)[:, None]
        inn = c + m * ch
        ins.append(inn)
        lev = [(inn, -ep / 2), (c, -ep / 2 + ch), (c, ep / 2 - ch), (inn, ep / 2)]
        s = len(V)
        for q, h in lev:
            V += [o + x * e1 + y * e2 + h * e3 for x, y in q]
        per = np.r_[0, np.cumsum(np.linalg.norm(np.roll(c, -1, 0) - c, axis=1))]
        hs = [0, ch * 1.4, ep - ch * 0.6, ep + ch * 0.8]
        for i in range(3):
            for j in range(n):
                k = (j + 1) % n
                F.append((s + i * n + j, s + i * n + k, s + (i + 1) * n + k, s + (i + 1) * n + j))
                UV.append([(per[j], y0 + hs[i]), (per[j + 1], y0 + hs[i]), (per[j + 1], y0 + hs[i + 1]), (per[j], y0 + hs[i + 1])])
        y0 += ep + 0.008
        bots += list(range(s, s + n))
        tops += list(range(s + 3 * n, s + 4 * n))
    flat = np.vstack(ins)
    larg = loops[0][:, 0].max() - loops[0][:, 0].min() + 0.01
    for t in tessellate_polygon([[Vector((x, y, 0)) for x, y in c] for c in ins]):
        a, b, c = flat[list(t)]
        if (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0:
            t = t[::-1]
        F.append(tuple(tops[i] for i in t))
        UV.append([tuple(flat[i]) for i in t])
        F.append(tuple(bots[i] for i in t[::-1]))
        UV.append([(flat[i][0] + larg, flat[i][1]) for i in t[::-1]])
    return Piece(V, F, UV)


def pave(c, d, e1=(1, 0, 0), e2=(0, 1, 0), r=0.004, ch=0.0015):
    """Pavé de dimensions d (selon e1, e2, e1 × e2) centré en c."""
    return plaque(contour([(-d[0] / 2, -d[1] / 2), (d[0] / 2, -d[1] / 2), (d[0] / 2, d[1] / 2), (-d[0] / 2, d[1] / 2)], r, 2), d[2], c, e1, e2, ch=ch)


def coussin(cont, ep, o, e1, e2, bombe=0.012, dessus=None, dessous=None, bord=0.022):
    """Coussin gainé : contour plan arrondi, flancs légèrement renflés, passepoil, dessus bombé.

    ep : épaisseur au bord ; dessus(x, y) et dessous(x, y) : reliefs ajoutés (selle, appui-tête…).
    """
    e1, e2, o = unit(np.asarray(e1, float)), unit(np.asarray(e2, float)), np.asarray(o, float)
    e3 = np.cross(e1, e2)
    c = np.asarray(cont, float)
    c = c if aire(c) > 0 else c[::-1]
    n = len(c)
    mid = (c.max(0) + c.min(0)) / 2
    half = (c.max(0) - c.min(0)) / 2
    long = 1 if half[1] > half[0] else 0
    core = np.tile(mid, (n, 1))  # segment médian vers lequel se resserrent les anneaux
    lim = max(half[long] - half[1 - long] * 0.9, 0)
    core[:, long] = np.clip(c[:, long], mid[long] - lim, mid[long] + lim)
    dist = np.linalg.norm(c - core, axis=1).max()
    # anneaux, du dessous vers le dessus : retrait depuis le bord (négatif vers l'extérieur), hauteur, part du relief du dessus
    rows = [(0.012, 0.0, 0), (0.002, 0.003, 0), (0, 0.010, 0.1), (0, ep - bord * 1.05, 0.6),
            (-0.0021, ep - bord * 0.98, 0.62), (-0.0021, ep - bord * 0.80, 0.65), (0.0012, ep - bord * 0.72, 0.7),
            (0.0055, ep - bord * 0.30, 0.85), (0.0140, ep - bord * 0.06, 1), (0.034, ep + bombe * 0.45, 1), (0.064, ep + bombe * 0.85, 1), (min(0.1, 0.72 * dist), ep + bombe, 1)]
    V, k = [], []
    for ret, h, part in rows:
        q = c + (core - c) * (ret / dist)
        for x, y in q:
            z = h + part * (dessus(x, y) if dessus else 0) + (1 - part) * (dessous(x, y) if dessous else 0)
            V.append(o + x * e1 + y * e2 + z * e3)
        k.append(q)
    per = np.r_[0, np.cumsum(np.linalg.norm(np.roll(c, -1, 0) - c, axis=1))]
    F, UV = [], []
    ys = c[:, 1].max() + 0.012
    hs = np.r_[0, np.cumsum([np.linalg.norm(V[(i + 1) * n] - V[i * n]) for i in range(len(rows) - 1)])]
    for i in range(len(rows) - 1):
        for j in range(n):
            m = (j + 1) % n
            F.append((i * n + j, i * n + m, (i + 1) * n + m, (i + 1) * n + j))
            if i >= 6:  # dessus : projection plane ; flancs : bande déroulée
                UV.append([tuple(k[i][j]), tuple(k[i][m]), tuple(k[i + 1][m]), tuple(k[i + 1][j])])
            else:
                UV.append([(per[j], ys + hs[i]), (per[j + 1], ys + hs[i]), (per[j + 1], ys + hs[i + 1]), (per[j], ys + hs[i + 1])])
    larg = c[:, 0].max() - c[:, 0].min() + 0.012
    der = (len(rows) - 1) * n
    F += [tuple(range(n))[::-1], tuple(range(der, der + n))]
    UV += [[(x + larg, y) for x, y in k[0][::-1]], [tuple(q) for q in k[-1]]]
    return Piece(V, F, UV)


def surface(f, nu, nv, ep=0.0):
    """Tôle ou coque : f(s, t) -> point, s et t de 0 à 1 ; ep : épaisseur (la face arrière suit la normale)."""
    G = np.array([[f(i / nu, j / nv) for i in range(nu + 1)] for j in range(nv + 1)], float)
    du = np.gradient(G, axis=1)
    dv = np.gradient(G, axis=0)
    N = np.cross(du, dv)
    N /= np.maximum(np.linalg.norm(N, axis=2), 1e-9)[..., None]
    lu = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G[nv // 2], axis=0), axis=1))]
    lv = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G[:, nu // 2], axis=0), axis=1))]
    w = nu + 1
    V = list(G.reshape(-1, 3))
    F, UV = [], []
    for j in range(nv):
        for i in range(nu):
            q = (j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i)
            F.append(q)
            UV.append([(lu[i], lv[j]), (lu[i + 1], lv[j]), (lu[i + 1], lv[j + 1]), (lu[i], lv[j + 1])])
    if ep:
        b = len(V)
        V += list((G - N * ep).reshape(-1, 3))
        dx = lu[-1] + 0.02
        for j in range(nv):
            for i in range(nu):
                q = (b + j * w + i, b + (j + 1) * w + i, b + (j + 1) * w + i + 1, b + j * w + i + 1)
                F.append(q)
                UV.append([(dx + lu[i], lv[j]), (dx + lu[i], lv[j + 1]), (dx + lu[i + 1], lv[j + 1]), (dx + lu[i + 1], lv[j])])
        bord = [i for i in range(nu)] + [j * w + nu for j in range(nv)] + [nv * w + i for i in range(nu, 0, -1)] + [j * w for j in range(nv, 0, -1)]
        s = 0.0
        for x, y in zip(bord, bord[1:] + bord[:1]):
            L = np.linalg.norm(V[x] - V[y])
            F.append((x, b + x, b + y, y))
            UV.append([(s, -0.012), (s, -0.012 - ep), (s + L, -0.012 - ep), (s + L, -0.012)])
            s += L
    return Piece(V, F, UV)


def soudure(cible, c, axe, r, n=16, ep=0.0045, recul=0.25):
    """Cordon de soudure au raccord d'un tube (centre c, direction axe vers la cible, rayon r) sur d'autres pièces."""
    arbre = cible.bvh()
    e1, e2, a = _base(axe)
    c = np.asarray(c, float)
    L = []
    for t in np.arange(n) * 2 * math.pi / n:
        d = math.cos(t) * e1 + math.sin(t) * e2
        hit, nor, _, _ = arbre.ray_cast(Vector(c + d * r - a * recul), Vector(a), recul * 2.2)
        if hit is None:
            return Piece()
        nor = np.array(nor)
        nor = nor if np.dot(nor, a) < 0 else -nor
        L.append(np.array(hit) + 0.25 * ep * unit(d + nor))
    L = np.array(L)
    m, k = len(L), 4
    V, F, UV = [], [], []
    for i in range(m):
        t = unit(L[(i + 1) % m] - L[i - 1])
        x = unit(np.cross(t, a))
        y = np.cross(t, x)
        V += [L[i] + ep * (math.cos(q) * x + math.sin(q) * y) for q in np.arange(k) * 2 * math.pi / k]
    pas = 2 * math.pi * r / m
    for i in range(m):
        for j in range(k):
            q, w = (i + 1) % m, (j + 1) % k
            F.append((i * k + j, i * k + w, q * k + w, q * k + j))
            UV.append([(i * pas, j * ep), (i * pas, (j + 1) * ep), ((i + 1) * pas, (j + 1) * ep), ((i + 1) * pas, j * ep)])
    p = Piece(V, F, UV)
    A, B, C = (p.V[[f[i] for f in F]] for i in range(3))
    cen = np.repeat(L, k, 0)
    if np.sum(np.cross(B - A, C - A) * (A - cen)) < 0:  # faces vers l'extérieur du cordon
        p.F = [f[::-1] for f in p.F]
        p.UV = [u[::-1] for u in p.UV]
    return p


# ---------- pièces courantes ----------
def poulie(o, axe, r, ep=0.026, n=20, cachee=False):
    """Poulie à gorge : moyeu, voile en creux, jante. cachee : version simple, pour une poulie prise entre deux flasques."""
    h = ep / 2
    if cachee:
        moitie = [(r - 0.001, h), (r, h * 0.75), (r - 0.006, 0)]
    else:
        moitie = [(0.013, h + 0.003), (r * 0.40, h * 0.60), (r * 0.76, h * 0.60), (r * 0.86, h), (r - 0.001, h), (r, h * 0.75), (r - 0.006, 0)]
    pr = [(0, -moitie[0][1])] + [(a, -b) for a, b in moitie] + moitie[-2::-1] + [(0, moitie[0][1])]
    return tourne(pr, o, axe, n)


def boulon(o, axe, r=0.010, h=0.006, n=8):
    """Tête de vis et sa rondelle."""
    return tourne([(r * 1.3, 0), (r * 1.3, h * 0.35), (r, h * 0.4), (r * 0.8, h), (0, h)], o, axe, n)


def pied(x, z, r=0.0425, n=18):
    """Patin de caoutchouc au bout d'un montant, posé au sol."""
    return tourne([(r * 1.45, 0), (r * 1.46, 0.013), (r * 1.12, 0.021), (r * 1.08, 0.036), (r * 0.99, 0.037)], (x, 0, z), (0, 1, 0), n)


def aplat(pts, o, e1, e2):
    """Marquage : polygone plan sans épaisseur, tourné vers e1 × e2."""
    c = np.asarray(pts, float)
    c = c if aire(c) > 0 else c[::-1]
    e1, e2 = unit(np.asarray(e1, float)), unit(np.asarray(e2, float))
    return Piece([np.asarray(o, float) + x * e1 + y * e2 for x, y in c], [tuple(range(len(c)))], [[tuple(q) for q in c]])


# ---------- assemblage, ombres, export ----------
def comble(val, plein):
    """Étend les valeurs connues d'une image carrée aux pixels vides, de proche en proche (évite les liserés aux coutures)."""
    if plein.all() or len(val) < 2:
        return val
    p = plein.astype(np.float32)
    bloc = lambda a: a.reshape(len(a) // 2, 2, len(a) // 2, 2).sum((1, 3))  # noqa: E731
    n = bloc(p)
    petit = comble(bloc(val * p) / np.maximum(n, 1), n > 0)
    return np.where(plein, val, petit.repeat(2, 0).repeat(2, 1))


class Machine:
    def __init__(self, nom):
        self.nom = nom
        self.groupes = {}
        bpy.ops.wm.read_factory_settings(use_empty=True)

    def pose(self, groupe, piece, mat, lisse=42, dens=1.0):
        """Ajoute une pièce à un groupe ; dens : finesse des ombres (1 = normale), réduite pour les pièces peu visibles."""
        if len(piece.F):
            self.groupes.setdefault(groupe, []).append((piece, mat, lisse, dens))
        return piece

    def assemble(self):
        """Un objet Blender par groupe : couleurs, arêtes vives, normales pondérées, dépliage réuni sur une seule image."""
        self.obj = {}
        for g, items in self.groupes.items():
            objs = []
            for p, mat, lisse_, dens in items:
                me = bpy.data.meshes.new(g)
                me.from_pydata([(a, -c, b) for a, b, c in p.V], [], p.F)
                uv = me.uv_layers.new(name="UV")
                uv.data.foreach_set("uv", (np.array([q for f in p.UV for q in f]) * dens).ravel())
                me.attributes.new("mat", "INT", "FACE").data.foreach_set("value", [list(PALETTE).index(mat)] * len(p.F))
                me.shade_smooth()
                me.set_sharp_from_angle(angle=lisse_ * R)
                o = bpy.data.objects.new(g, me)
                bpy.context.scene.collection.objects.link(o)
                objs.append(o)
            for o in bpy.context.scene.objects:
                o.select_set(o in objs)
            bpy.context.view_layer.objects.active = objs[0]
            if len(objs) > 1:
                bpy.ops.object.join()
            o = bpy.context.view_layer.objects.active
            o.name = g
            m = o.modifiers.new("normales", "WEIGHTED_NORMAL")
            m.keep_sharp, m.weight = True, 60
            bpy.ops.object.modifier_apply(modifier=m.name)
            self.obj[g] = o
        return self.obj

    def deplie(self, marge=0.0035):
        """Range toutes les pièces dépliées sur une même image, à la même échelle."""
        for o in bpy.context.scene.objects:
            o.select_set(o in self.obj.values())
        bpy.context.view_layer.objects.active = next(iter(self.obj.values()))
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.select_all(action="SELECT")
        bpy.ops.uv.pack_islands(rotate=True, rotate_method="CARDINAL", scale=True, margin_method="FRACTION", margin=marge, shape_method="CONCAVE")
        bpy.ops.object.mode_set(mode="OBJECT")

    def cuit_ombres(self, taille=1024, essais=96, portee=0.45, mobiles=(), sol=None):
        """Ombres de contact (occultation ambiante) calculées par Cycles ; les groupes mobiles sont calculés à part.

        sol : (x0, z0, x1, z1, pixels) pour l'ombre de contact au sol des groupes fixes. Renvoie les images (tableaux 0-255)."""
        sc = bpy.context.scene
        sc.render.engine = "CYCLES"
        sc.cycles.device = "CPU"
        sc.cycles.samples = essais
        sc.cycles.use_denoising = False
        if sc.world is None:
            sc.world = bpy.data.worlds.new("monde")
        sc.world.light_settings.distance = portee
        me = bpy.data.meshes.new("sol")
        x0, z0, x1, z1 = sol[:4] if sol else (-3, -3, 3, 3)
        me.from_pydata([(x0, -z0, 0), (x0, -z1, 0), (x1, -z1, 0), (x1, -z0, 0)], [], [(0, 1, 2, 3)])
        me.uv_layers.new(name="UV").data.foreach_set("uv", [0, 0, 0, 1, 1, 1, 1, 0])
        plan = bpy.data.objects.new("sol", me)
        sc.collection.objects.link(plan)

        def cuisson(objs, px, marge):
            """Image d'occultation des objets donnés : (valeurs 0-1, pixels couverts), lignes du haut vers le bas."""
            im = bpy.data.images.new("ombre", px, px, alpha=True)
            im.colorspace_settings.name = "Non-Color"
            mat = bpy.data.materials.new("cuisson")
            mat.use_nodes = True
            nd = mat.node_tree.nodes.new("ShaderNodeTexImage")
            nd.image = im
            mat.node_tree.nodes.active = nd
            for o in sc.objects:
                o.select_set(o in objs)
                if o in objs:
                    o.data.materials.clear()
                    o.data.materials.append(mat)
            sc.view_layers[0].objects.active = objs[0]
            bpy.ops.object.bake(type="AO", margin=marge, use_clear=True)
            a = np.empty(px * px * 4, np.float32)
            im.pixels.foreach_get(a)
            a = a.reshape(px, px, 4)[::-1]
            return np.clip(a[..., 0], 0, 1), a[..., 3] > 0.5

        mob = [self.obj[g] for g in mobiles if g in self.obj]
        fixes = [o for o in self.obj.values() if o not in mob]
        for o in mob:
            o.hide_render = True
        val, plein = cuisson(fixes, taille, 5)
        ims = cuisson([plan], sol[4], 0)[0] if sol else None
        plan.hide_render = True
        for o in mob:
            for x in self.obj.values():
                x.hide_render = x is not o
            w, q = cuisson([o], taille, 5)
            val = np.where(q & ~plein, w, val)
            plein |= q
        for x in self.obj.values():
            x.hide_render = False
        bpy.data.objects.remove(plan)
        for _ in range(2):  # adoucit le grain du calcul, sans mélanger les pièces voisines
            for ax in (0, 1):
                s, n = val * plein, plein.astype(np.float32)
                flou = lambda a: 2 * a + np.roll(a, 1, ax) + np.roll(a, -1, ax)  # noqa: B023, E731
                val = np.where(plein, flou(s) / np.maximum(flou(n), 1), val)
        octets = lambda a: (a * 255 + 0.5).astype(np.uint8)  # noqa: E731
        return octets(comble(val, plein)), (octets(ims) if sol else None)

    def triangles(self):
        n = {}
        for g, o in self.obj.items():
            o.data.calc_loop_triangles()
            n[g] = len(o.data.loop_triangles)
        return n

    def exporte(self, dossier, infos):
        """Écrit <nom>.bin et <nom>.json (tailles, groupes, palette, infos propres à la machine).

        Le .bin, compressé (gzip), contient des suites d'octets lues par machines3d.js. Pour les triangles : écart entre
        l'indice et le premier sommet pas encore utilisé. Pour les sommets : position (14 bits), normale (8 bits),
        matière et coordonnées de texture (13 bits), en écarts avec le sommet précédent. Les nombres de 16 bits sont
        rangés en deux suites : octets faibles, puis octets forts.
        """
        lots = []
        for g, o in self.obj.items():
            me = o.data
            me.calc_loop_triangles()
            nt, nl = len(me.loop_triangles), len(me.loops)

            def lit(source, champ, n, dim, typ=np.float64):
                a = np.empty(n * dim, typ)
                source.foreach_get(champ, a)
                return a.reshape(n, dim) if dim > 1 else a
            coins = lit(me.loop_triangles, "loops", nt * 3, 1, np.int32)
            poly = lit(me.loop_triangles, "polygon_index", nt, 1, np.int32)
            pos = lit(me.vertices, "co", len(me.vertices), 3)[lit(me.loops, "vertex_index", nl, 1, np.int32)]
            nor = lit(me.corner_normals, "vector", nl, 3)
            uv = lit(me.uv_layers[0].data, "uv", nl, 2)
            mat = lit(me.attributes["mat"].data, "value", len(me.polygons), 1, np.int32)
            appli = lambda a: np.c_[a[:, 0], a[:, 2], -a[:, 1]]  # noqa: E731  repère de Blender -> repère de l'appli
            lots.append((g, appli(pos)[coins], appli(nor)[coins], uv[coins], np.repeat(mat[poly], 3)))
        b0 = np.min([x[1].min(0) for x in lots], 0)
        b1 = np.max([x[1].max(0) for x in lots], 0)
        IND, SOM, groupes = [], [], []
        for g, pos, nor, uv, mat in lots:
            rec = np.c_[np.round((pos - b0) / (b1 - b0) * 16383), np.round(nor * 127), mat, np.round(np.clip(uv, 0, 1) * 8191)].astype(np.int32)
            _, prem, inv = np.unique(rec, axis=0, return_index=True, return_inverse=True)
            ordre = np.argsort(prem)  # sommets rangés dans l'ordre où les triangles les utilisent
            rang = np.empty_like(ordre)
            rang[ordre] = np.arange(len(ordre))
            ind = rang[inv.ravel()]
            assert len(ordre) < 65536
            neuf = np.r_[0, np.maximum.accumulate(ind)[:-1] + 1]  # premier sommet pas encore utilisé
            IND.append(neuf - ind)
            SOM.append(rec[prem[ordre]])
            groupes.append([g, len(ordre), len(ind)])
        ecart = lambda a: np.diff(a, prepend=0)  # noqa: E731
        deux = lambda a: (a & 255).astype(np.uint8).tobytes() + (a >> 8 & 255).astype(np.uint8).tobytes()  # noqa: E731
        zig = lambda a: np.where(a < 0, -2 * a - 1, 2 * a)  # noqa: E731  signe rangé dans le bit faible
        som = np.concatenate(SOM)
        brut = deux(np.concatenate(IND))
        for k in range(som.shape[1]):
            d = ecart(som[:, k])
            brut += deux(zig(d)) if k in (0, 1, 2, 7, 8) else (d & 255).astype(np.uint8).tobytes()
        os.makedirs(dossier, exist_ok=True)
        with open(os.path.join(dossier, self.nom + ".bin"), "wb") as f:
            f.write(gzip.compress(brut, 9, mtime=0))
        J = {"v": 1, "bbox": [np.round(b0, 5).tolist(), np.round(b1, 5).tolist()], "groupes": groupes,
             "palette": [list(c) for c in PALETTE.values()], **infos}
        with open(os.path.join(dossier, self.nom + ".json"), "w", encoding="utf-8") as f:
            json.dump(J, f, ensure_ascii=False, separators=(",", ":"))
        return J

    def construit(self, infos, mobiles=()):
        """Ligne de commande d'un fichier de machine : [dossier de sortie] [--sans-ombres] [--blend fichier.blend]."""
        from PIL import Image
        ici = os.path.dirname(os.path.abspath(__file__))
        ap = argparse.ArgumentParser()
        ap.add_argument("sortie", nargs="?", default=os.path.join(ici, "..", "..", "3d", "machines"))
        ap.add_argument("--sans-ombres", action="store_true")
        ap.add_argument("--blend", help="enregistre aussi la scène Blender")
        a = ap.parse_args()
        self.assemble()
        self.deplie()
        J = self.exporte(a.sortie, infos)
        if not a.sans_ombres:
            im, sol = self.cuit_ombres(1024, 128, 0.45, mobiles=mobiles, sol=(*infos["sol"], 256))
            Image.fromarray(im).save(os.path.join(a.sortie, self.nom + ".webp"), quality=78, method=6)
            Image.fromarray(255 - sol).save(os.path.join(a.sortie, self.nom + "-sol.webp"), quality=70, method=6)
        if a.blend:
            bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.blend))
        tri = self.triangles()
        print("triangles", sum(tri.values()), tri, "| sommets", sum(g[1] for g in J["groupes"]))
        for f in sorted(os.listdir(a.sortie)):
            if f.startswith(self.nom):
                print(f"{f:28s} {os.path.getsize(os.path.join(a.sortie, f)) / 1024:7.1f} Ko")
