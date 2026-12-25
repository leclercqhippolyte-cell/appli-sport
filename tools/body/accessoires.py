"""Accessoires du personnage : chaussures et chaussettes, short, gants, montre, ceinture de force.

Usage :
  BODY_BASE=base.npz python3 -I tools/body/build_body.py <paquet makehuman-data> <sortie>
  python3 -I tools/body/accessoires.py <paquet makehuman-data> base.npz [dossier 3d de l'appli]
Sortie : accessoires.bin / .json (même disposition que body.bin, mêmes os, un groupe de triangles par accessoire),
accessoires.webp (couleur), accessoires-zones.png (zones musculaires sous le short, comme zones.png). Range aussi
les triangles de peau cachés par les vêtements après les visibles, dans body.bin et body.json (champ « cache »).
Dépendances : numpy, pillow, scipy.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
from scipy.spatial import cKDTree

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import mhload  # noqa: E402

SRC, BASE = sys.argv[1:3]
OUT = sys.argv[3] if len(sys.argv) > 3 else os.path.join(ICI, "..", "..", "3d")
PX = os.path.join(SRC, "public/data/proxies/")
B = np.load(BASE)
Vdm, W = B["V"], B["W"]
V = (Vdm - [0, float(B["floor"]), 0]) * 0.1  # mètres, sol à 0
names = [str(x) for x in B["names"]]
ix = {n: i for i, n in enumerate(names)}
H, T = B["H"], B["T"]
TS = 1024  # planche de textures


# ---------- outils de maillage ----------
def tris(faces):
    vi, ui = [], []
    for v, _, u in faces:
        for q in ((0, 1, 2), (0, 2, 3))[:len(v) - 2]:
            vi.append([v[i] for i in q])
            ui.append([u[i] for i in q])
    return np.array(vi), np.array(ui)


def normals(P, F):
    N = np.zeros_like(P)
    f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    for k in range(3):
        np.add.at(N, F[:, k], f)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)


def coupe(F, P, Wx, s):
    """Garde la partie s < 0 (s : une valeur par sommet) ; les triangles traversés sont recoupés. Rend aussi le bord."""
    P, Wx, cache, out = [*P], [*Wx], {}, []

    def mid(i, j):
        k = (min(i, j), max(i, j))
        if k not in cache:
            t = s[k[0]] / (s[k[0]] - s[k[1]])
            P.append(P[k[0]] * (1 - t) + P[k[1]] * t)
            Wx.append(Wx[k[0]] * (1 - t) + Wx[k[1]] * t)
            cache[k] = len(P) - 1
        return cache[k]
    for t in F:
        q = []
        for i in range(3):
            a, b = t[i], t[(i + 1) % 3]
            ia, ib = s[a] < 0, s[b] < 0
            if ia:
                q.append(a)
            if ia != ib:
                q.append(mid(a, b))
        out += [(q[0], q[i], q[i + 1]) for i in range(1, len(q) - 1)]
    return np.array(out), np.array(P), np.array(Wx), set(cache.values())


def subdivise(F, P, Wx, bords):
    P, Wx, c, o = [*P], [*Wx], {}, []

    def m(i, j):
        k = (min(i, j), max(i, j))
        if k not in c:
            P.append((P[i] + P[j]) / 2)
            Wx.append((Wx[i] + Wx[j]) / 2)
            c[k] = len(P) - 1
            for h in bords:
                if i in h and j in h and abs(P[i][1] - P[j][1]) < 1e-9:
                    h.add(c[k])
        return c[k]
    for a, b, d in F:
        x, y, z = m(a, b), m(b, d), m(d, a)
        o += [(a, x, z), (x, b, y), (z, y, d), (x, y, z)]
    return np.array(o), np.array(P), np.array(Wx)


def ourlet(P, F, U, Wx, N, ep):
    """Épaisseur visible au bord : une bande qui rentre de ep vers la peau. U : coordonnées par coin."""
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    u = np.concatenate([U[:, [0, 1]], U[:, [1, 2]], U[:, [2, 0]]])
    vus = {(a, b) for a, b in e}
    ko = np.array([(b, a) not in vus for a, b in e])
    e, u = e[ko], u[ko]
    b, inv = np.unique(e, return_inverse=True)
    inv = inv.reshape(-1, 2) + len(P)
    F2 = np.concatenate([np.stack([e[:, 1], e[:, 0], inv[:, 0]], 1), np.stack([e[:, 1], inv[:, 0], inv[:, 1]], 1)])
    U2 = np.concatenate([np.stack([u[:, 1], u[:, 0], u[:, 0]], 1), np.stack([u[:, 1], u[:, 0], u[:, 1]], 1)])
    return np.vstack([P, P[b] - N[b] * ep]), np.concatenate([F, F2]), np.concatenate([U, U2]), np.vstack([Wx, Wx[b]])


def tuile(uv, x, y, w, h):
    """Range des coordonnées 0-1 dans un rectangle de la planche (pixels, origine en haut), avec 3 px de marge."""
    uv = np.clip(uv, 0, 1)
    return np.stack([(x + 3 + uv[..., 0] * (w - 6)) / TS, 1 - (y + h - 3 - uv[..., 1] * (h - 6)) / TS], -1)


model = mhload.load_model(os.path.join(SRC, "public/data/models/human_full_size.json"))
bF, _ = tris([f for f in model["faces"] if model["mats"][f[1]] == "body"])
bN, bv = normals(V, bF), np.unique(bF)
arbre = cKDTree(V[bv])
parts = {}  # nom -> positions, triangles, coordonnées par coin, poids

# ---------- chaussures et chaussettes ----------
prox = mhload.load_proxy(PX + "clothes/shoes05/shoes05.json")
P = ((prox["w"][:, :, None] * Vdm[prox["ref"]]).sum(1) + prox["off"] - [0, float(B["floor"]), 0]) * 0.1
F, Ui = tris(prox["faces"])
w = (np.clip(prox["w"], 0, None)[:, :, None] * W[prox["ref"]]).sum(1)
w /= w.sum(1, keepdims=True)
haut = P[:, 1].max()
SEM = 0.034  # la semelle est remontée au-dessus du sol : aucune pose à décaler
y0 = P[:, 1].min()
P[:, 1] = np.where(P[:, 1] < SEM, SEM * (P[:, 1] - y0) / (SEM - y0), P[:, 1])
Nc = normals(P, F)
P += Nc * 0.0022 * (np.clip((P[:, 1] - 0.09) / 0.06, 0, 1) * (P[:, 1] > 0.09))[:, None]  # la chaussette passe au-dessus de la peau
P[:, 1] = np.minimum(P[:, 1], haut)
parts["chaussures"] = (P, F, tuile(prox["uvs"][Ui], 0, 0, 512, 512), w)

# ---------- short : enveloppe « tights » de MakeHuman, recoupée, lissée, écartée du corps ----------
F, _ = tris([f for f in model["faces"] if model["mats"][f[1]] == "helper-tights"])
hanche, genou = H[ix["thigh.L"]], H[ix["shin.L"]]
taille, bas = hanche[1] + 0.085, hanche[1] - 0.47 * (hanche[1] - genou[1])
c = V[F].mean(1)
F = F[(c[:, 1] < taille + 0.06) & (c[:, 1] > bas - 0.06) & (np.abs(c[:, 0]) < 0.32)]
F, P, w, h1 = coupe(F, V, W, V[:, 1] - taille)
F, P, w, h2 = coupe(F, P, w, bas - P[:, 1])
F, P, w = subdivise(F, P, w, (h1, h2))
us = np.unique(F)
E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
E = np.unique(np.concatenate([E, E[:, ::-1]]), axis=0)
deg = np.bincount(E[:, 0], minlength=len(P)).clip(1)[:, None]
bord = np.array(sorted(h1 | h2))
bord = bord[np.isin(bord, us)]
ybord = P[bord, 1].copy()


def lisse(X, n, lam=0.6):
    for _ in range(n):
        A = np.zeros_like(X)
        np.add.at(A, E[:, 0], X[E[:, 1]])
        X = X + lam * (A / deg - X) * (np.bincount(us, minlength=len(X)) > 0)[:, None]
        if X.shape[1] == 3:
            X[bord, 1] = ybord
    return X


P = lisse(P, 14)
N = normals(P, F)
t = np.clip((taille - P[:, 1]) / (taille - bas), 0, 1)
P += N * (0.0055 + 0.0045 * t[:, None] ** 1.2)
P[bord, 1] = ybord
for _ in range(3):  # la peau ne dépasse nulle part
    j = bv[arbre.query(P[us])[1]]
    s = ((P[us] - V[j]) * bN[j]).sum(1)
    P[us] += bN[j] * np.clip(0.0045 - s, 0, 0.03)[:, None]
    P = lisse(P, 1, 0.4)
w = lisse(w, 2)


# une moitié de planche par jambe, déroulée autour de l'axe de la cuisse : chaque texel ne sert qu'à un point du short
def axe_cuisse(p):
    k = (hanche[1] - p[..., 1]) / (hanche[1] - genou[1])
    return hanche[0] + k * (genou[0] - hanche[0]), hanche[2] + k * (genou[2] - hanche[2])


q = P[F]
g = q.mean(1)[:, 0] > 0
q[..., 0] = np.maximum(np.where(g[:, None], q[..., 0], -q[..., 0]), 0)
cx, cz = axe_cuisse(q)
an = np.arctan2(q[..., 2] - cz, q[..., 0] - cx) / (2 * np.pi) + 0.5  # 0 et 1 : entrejambe ; 0,5 : couture extérieure
an = np.where((np.ptp(an, axis=1) > 0.5)[:, None] & (an < 0.5), an + 1, an)
uv = np.stack([an / 1.12, (q[..., 1] - bas) / (taille - bas)], -1)
U = np.where(g[:, None, None], tuile(uv, 512, 0, 256, 512), tuile(uv, 768, 0, 256, 512))
P, F, U, w = ourlet(P, F, U, w, normals(P, F), 0.006)
parts["short"] = (P, F, U, w)

# ---------- gants (mitaines d'entraînement) : la peau de la main, décalée, coupée au poignet et avant la 1re phalange ----------
main = W[:, [i for i, n in enumerate(names) if n.startswith(("hand.", "finger"))]].sum(1)
s = np.full(len(V), 1.0)
for S in "LR":
    cote = (V[:, 0] > 0) == (S == "L")
    o = H[ix["hand." + S]]
    axe = T[ix["hand." + S]] - o
    axe /= np.linalg.norm(axe)
    sp = -((V - o) @ axe + 0.004)  # négatif au-delà du poignet
    doigts = [[ix[f"finger{k}-{p}.{S}"] for p in (1, 2, 3)] for k in range(1, 6)]
    dw = np.stack([W[:, d].sum(1) for d in doigts], 1)
    k = dw.argmax(1)
    sf = np.full(len(V), -0.05)
    for f in range(5):
        a, b = H[doigts[f][0]], H[doigts[f][1]]
        d = b - a
        L = np.linalg.norm(d)
        m = (k == f) & (dw.max(1) > 0.35)
        sf[m] = ((V[m] - a) @ d / L - (0.95 if f == 0 else 0.80) * L)
    ok = cote & (main > 0.05)
    s[ok] = np.maximum(sp, sf)[ok]
F = bF[(s[bF] < 0).any(1) & (main[bF] > 0.05).all(1)]
F, P, w, _ = coupe(F, V, W, s)
N = normals(P, F)
Pg = P + N * 0.0024
U = np.zeros((len(F), 3, 2))
for S in "LR":
    a, b, r5 = H[ix["hand." + S]], T[ix["hand." + S]], H[ix["finger5-1." + S]]
    hd = (b - a) / np.linalg.norm(b - a)
    ac = H[ix["finger2-1." + S]] - r5
    ac -= hd * (ac @ hd)
    ac /= np.linalg.norm(ac)
    paume = np.cross(hd, ac) * (1 if S == "L" else -1)
    m = (P[F].mean(1)[:, 0] > 0) == (S == "L")
    p = P[F[m]] - a
    uv = np.stack([(p @ ac) / 0.16 + 0.5, (p @ hd) / 0.16 + 0.05], -1)
    fn = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]) @ paume
    U[m] = np.where((fn > 0)[:, None, None], tuile(uv, 0, 512, 256, 256), tuile(uv, 256, 512, 256, 256))
parts["gants"] = ourlet(Pg, F, U, w, normals(P, F), 0.0024)


# ---------- anneaux ajustés sur la peau (montre, ceinture) ----------
def contour(o, axe, e1, e2, demi, n, choix):
    """Rayon de la peau autour d'un os, par angle, sur une tranche de demi-largeur donnée."""
    d = V[bv[choix]] - o
    d = d[np.abs(d @ axe) < demi]
    a, r = np.arctan2(d @ e2, d @ e1), np.hypot(d @ e1, d @ e2)
    th = np.arange(n) * 2 * np.pi / n
    ray = np.array([r[np.abs((a - x + np.pi) % (2 * np.pi) - np.pi) < 2.6 * np.pi / n].max(initial=0) for x in th])
    bon = ray > 0
    ray = np.interp(th, th[bon], ray[bon], period=2 * np.pi)
    return th, nd.gaussian_filter1d(ray, n / 40, mode="wrap")


def anneau(o, axe, e1, e2, th, profil):
    """profil(th) : liste de (rayon, hauteur le long de l'axe), section fermée du ruban ; coordonnées (angle, hauteur)."""
    n, sec = len(th), profil(th)
    m = len(sec)
    pts = np.stack([o + (r[:, None] * (np.cos(th)[:, None] * e1 + np.sin(th)[:, None] * e2)) + axe * np.reshape(h, (-1, 1)) for r, h in sec])
    P = pts.reshape(-1, 3)
    F, U = [], []
    hm = np.array([np.broadcast_to(np.ravel(h), n) for _, h in sec])
    v = (hm - hm.min()) / (hm.max() - hm.min())
    for i in range(m):
        i2 = (i + 1) % m
        for j in range(n):
            j2 = (j + 1) % n
            a, b, c_, d = i * n + j, i * n + j2, i2 * n + j2, i2 * n + j
            ua, ub = j / n, (j + 1) / n
            F += [(a, b, c_), (a, c_, d)]
            U += [[(ua, v[i, j]), (ub, v[i, j2]), (ub, v[i2, j2])], [(ua, v[i, j]), (ub, v[i2, j2]), (ua, v[i2, j])]]
    F, U = np.array(F), np.array(U)
    q = P[F]
    fn = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
    ext = np.linalg.norm(np.cross(q.mean(1) - o, axe), axis=1)
    face = F[:, 0] < n  # première bande : la face extérieure
    if (np.einsum("ij,ij->i", fn, q.mean(1) - o)[face] < 0).mean() > 0.5:
        F, U = F[:, ::-1], U[:, ::-1]
    del ext
    return P, F, U


def boite(o, e1, e2, e3, rx, ry, h, n=40, exp=2.0):
    """Boîtier à bords arrondis : disque (exp 2) ou rectangle arrondi (exp plus grand), hauteur h selon e3."""
    th = np.arange(n) * 2 * np.pi / n
    cx, sx = np.cos(th), np.sin(th)
    x, y = np.sign(cx) * np.abs(cx) ** (2 / exp), np.sign(sx) * np.abs(sx) ** (2 / exp)
    P, F, uv = [], [], []
    niveaux = [(1.0, 0.0), (1.0, 0.78), (0.93, 1.0), (0.86, 1.0), (0.84, 0.93), (0.0, 0.93)]
    for k, z in niveaux:
        P.append(o + (x * rx * k)[:, None] * e1 + (y * ry * k)[:, None] * e2 + e3 * h * z)
        uv.append(np.stack([0.5 + x * k * 0.5, 0.5 + y * k * 0.5], 1))
    for i in range(len(niveaux) - 1):
        for j in range(n):
            j2 = (j + 1) % n
            a, b, c_, d = i * n + j, i * n + j2, (i + 1) * n + j2, (i + 1) * n + j
            F += [(a, b, c_), (a, c_, d)] if i < len(niveaux) - 2 else [(a, b, c_)]
    P, uv, F = np.concatenate(P), np.concatenate(uv), np.array(F)
    if np.cross(e1, e2) @ e3 < 0:
        F = F[:, ::-1]
    return P, F, uv[F]


def assemble(*morceaux):
    P, F, U, w, n = [], [], [], [], 0
    for p, f, u, ww in morceaux:
        P.append(p); F.append(f + n); U.append(u); w.append(ww)
        n += len(p)
    return np.concatenate(P), np.concatenate(F), np.concatenate(U), np.concatenate(w)


# montre : poignet gauche, cadran sur le dos du poignet
a, b = H[ix["forearm2.L"]], H[ix["hand.L"]]
axe = (b - a) / np.linalg.norm(b - a)
o = b - axe * 0.034
ac = H[ix["finger2-1.L"]] - H[ix["finger5-1.L"]]
dos = -np.cross(T[ix["hand.L"]] - b, ac)
dos -= axe * (dos @ axe)
dos /= np.linalg.norm(dos)
e2 = np.cross(axe, dos)
pres = np.abs(V[bv][:, 0] - o[0]) < 0.12
th, r = contour(o, axe, dos, e2, 0.014, 56, pres)
wm = W[bv][pres][np.linalg.norm(V[bv][pres] - o, axis=1) < 0.045].mean(0)
r1, r2 = r + 0.0008, r + 0.0032
brP, brF, brU = anneau(o, axe, dos, e2, th, lambda t: [(r2, -0.0095), (r2, 0.0095), (r1, 0.0095), (r1, -0.0095)])
bo = o + dos * (r[0] - 0.0005)
moP, moF, moU = boite(bo, axe, e2, dos, 0.0205, 0.0205, 0.0105)
parts["montre"] = assemble((brP, brF, tuile(brU, 512, 512, 256, 128), np.repeat(wm[None], len(brP), 0)),
                           (moP, moF, tuile(moU, 768, 512, 128, 128), np.repeat(wm[None], len(moP), 0)))

# ceinture de force : au creux de la taille, plus haute dans le dos
o = np.array([0, taille + 0.052, 0.0])
o[2] = V[bv][(np.abs(V[bv][:, 1] - o[1]) < 0.02) & (np.abs(V[bv][:, 0]) < 0.05)][:, 2].mean()
ez, ex, ey = np.array([0, 0, 1.0]), np.array([1.0, 0, 0]), np.array([0, 1.0, 0])
tronc = np.abs(V[bv][:, 0]) < 0.24
th, r = contour(o, ey, ez, ex, 0.012, 96, tronc)
rb, rh = (contour(o + ey * y_, ey, ez, ex, 0.012, 96, tronc)[1] for y_ in (-0.036, 0.036))  # évasée comme la taille
hh = 0.036 + 0.014 * (0.5 - 0.5 * np.cos(th)) ** 1.5
r2 = r + 0.010
ceP, ceF, ceU = anneau(o, ey, ez, ex, th, lambda t: [(rb + 0.010, -hh), (r2, 0 * hh), (rh + 0.010, hh), (rh + 0.002, hh), (rb + 0.002, -hh)])


def suit(p, k=40):  # poids lissés de la peau la plus proche
    d, j = cKDTree(V[bv][tronc]).query(p, k=k)
    ww = W[bv][tronc][j].mean(1)
    return ww / ww.sum(1, keepdims=True)


bcP, bcF, bcU = boite(o + ez * (max(r2[0], rb[0] + 0.010, rh[0] + 0.010) - 0.002), ex, ey, ez, 0.030, 0.036, 0.008, exp=6)
parts["ceinture"] = assemble((ceP, ceF, tuile(ceU, 512, 640, 512, 128), suit(ceP)),
                             (bcP, bcF, tuile(bcU, 896, 512, 128, 128), np.repeat(suit(bcP.mean(0)[None]), len(bcP), 0)))


# ---------- textures ----------
def cuit(P, F, U, valeurs, taille_=TS):
    """Remplit l'image (n canaux) avec des valeurs par sommet interpolées ; rend aussi le masque."""
    im, vu = np.zeros((taille_, taille_, valeurs.shape[1]), np.float32), np.zeros((taille_, taille_), bool)
    for f, u in zip(F, U):
        q = np.stack([u[:, 0] * taille_, (1 - u[:, 1]) * taille_], 1)
        lo, hi = np.floor(q.min(0)).astype(int) - 1, np.ceil(q.max(0)).astype(int) + 1
        xs, ys = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1))
        p = np.stack([xs.ravel(), ys.ravel()], 1) + 0.5
        d = (q[1, 1] - q[2, 1]) * (q[0, 0] - q[2, 0]) + (q[2, 0] - q[1, 0]) * (q[0, 1] - q[2, 1])
        if abs(d) < 1e-9:
            continue
        l1 = ((q[1, 1] - q[2, 1]) * (p[:, 0] - q[2, 0]) + (q[2, 0] - q[1, 0]) * (p[:, 1] - q[2, 1])) / d
        l2 = ((q[2, 1] - q[0, 1]) * (p[:, 0] - q[2, 0]) + (q[0, 0] - q[2, 0]) * (p[:, 1] - q[2, 1])) / d
        L = np.stack([l1, l2, 1 - l1 - l2], 1)
        ok = (L > -0.04).all(1) & (p > 0).all(1) & (p < taille_).all(1)
        k = p[ok].astype(int)
        im[k[:, 1], k[:, 0]] = L[ok] @ valeurs[f]
        vu[k[:, 1], k[:, 0]] = True
    return im, vu


def etale(im, vu):  # marge autour des îlots
    j = nd.distance_transform_edt(~vu, return_distances=False, return_indices=True)
    return im[j[0], j[1]]


pal = lambda *c: np.array(c, np.float32)  # noqa: E731
lis = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))  # noqa: E731
img = np.zeros((TS, TS, 3), np.float32) + 40
yy, xx = np.mgrid[0:TS, 0:TS].astype(np.float32)
rng = np.random.default_rng(3)
grain = nd.gaussian_filter(rng.normal(size=(TS, TS)), 0.7).astype(np.float32)
trame = 0.5 * np.sin(xx * np.pi / 2) * np.sin(yy * np.pi / 2)

# chaussures : semelle claire, dessus anthracite (relief de la photo d'origine, sans dessin ni logo), chaussette blanche
P, F, U, _ = parts["chaussures"]
pm, vu = cuit(P, F, U, P)
pm = etale(pm, vu)
d = os.path.join(PX, "clothes/shoes05")
src = [os.path.join(r_, f) for r_, _, fs in os.walk(d) for f in fs if "diffuse" in f.lower() or f.lower().endswith((".png", ".jpg"))]
src = sorted(src, key=os.path.getsize)[-1] if src else None
rel = np.zeros((TS, TS), np.float32)
if src:
    a = np.asarray(Image.open(src).convert("L").resize((512, 512), Image.LANCZOS)).astype(np.float32)
    rel[:512, :512] = np.clip(a - nd.gaussian_filter(a, 9), -22, 22)
y = pm[..., 1]
chaussette = haut - 0.045
dessus = pal(52, 55, 62) + rel[..., None] * 0.7 + grain[..., None] * 3
sem = pal(226, 226, 222) - 26 * lis(0.4, 1, np.sin(y / 0.0045 * np.pi) ** 8)[..., None]
liseré = pal(216, 62, 48)
z = pm[..., 2]
ch = np.where((y < 0.004)[..., None], pal(70, 72, 76), sem)
k = lis(0.0245, 0.0255, y)[..., None]
ch = ch * (1 - k) + liseré * k
k = lis(0.0285, 0.0295, y)[..., None]
ch = ch * (1 - k) + dessus * k
k = lis(chaussette - 0.0015, chaussette + 0.0015, y)[..., None]
ch = ch * (1 - k) + (pal(232, 232, 230) + 9 * np.sin(np.arctan2(pm[..., 2], np.abs(pm[..., 0]) - 0.2) * 60)[..., None]) * k
img[:512, :512] = ch[:512, :512]

# short : bleu nuit, ceinture élastique, couture et bande claire sur le côté, ourlet surpiqué
P, F, U, _ = parts["short"]
pm, vu = cuit(P, F, U, P)
pm = etale(pm, vu)[:512, 512:]
q = np.stack([np.abs(pm[..., 0]), pm[..., 1], pm[..., 2]], -1)
cx, cz = axe_cuisse(q)
y = q[..., 1]
col = np.zeros((512, 512, 3), np.float32) + pal(40, 47, 64) + (trame[:512, :512] * 5 + grain[:512, 512:] * 3.5)[..., None]
m = (lis(0.0095, 0.0105, 0.020 - np.abs(q[..., 2] - cz)) * (q[..., 0] > cx))[..., None]
col = col * (1 - m) + pal(224, 226, 230) * m
m = lis(-0.032, -0.030, y - taille)[..., None]
col = col * (1 - m) + (pal(28, 33, 46) + 7 * np.sin(np.arange(512) * 1.4)[None, :, None]) * m
col[(np.abs(y - bas - 0.018) < 0.0008) & ((np.arange(512) % 6) < 4)[None]] += 38
img[:512, 512:] = col

# gants : paume en cuir gris, dos en maille noire avec un empiècement
for x0, paume in ((0, True), (256, False)):
    c = np.zeros((256, 256, 3), np.float32)
    v = 1 - np.arange(256)[:, None] / 256
    if paume:
        c += pal(74, 76, 82) + grain[512:768, x0:x0 + 256][..., None] * 7
        c -= 16 * lis(0.8, 1, np.abs(np.sin(v * 9 * np.pi)))[..., None]
    else:
        c += pal(38, 40, 45) + (np.sin(xx[:256, :256] * np.pi / 2) * np.sin(yy[:256, :256] * np.pi / 2) * 9)[..., None]
    k = lis(0.0, 0.01, 0.135 - v) * np.ones((1, 256))  # serrage au poignet
    c = c * (1 - k[..., None]) + pal(24, 25, 28) * k[..., None]
    k = (np.abs(v - 0.14) < 0.008) * np.ones((1, 256))
    c = c * (1 - k[..., None]) + liseré * k[..., None]
    img[512:768, x0:x0 + 256] = c

# montre : bracelet noir, cadran affichant l'heure
img[512:640, 512:768] = pal(26, 27, 30) + 5 * (np.abs(yy[:128, :256] - 64) < 40)[..., None]
from PIL import ImageDraw, ImageFont  # noqa: E402

cad = Image.new("RGB", (512, 512), (46, 48, 53))
dr = ImageDraw.Draw(cad)
dr.ellipse((36, 36, 476, 476), fill=(8, 10, 14))
dr.arc((70, 70, 442, 442), -90, 150, fill=(216, 62, 48), width=22)
dr.text((256, 256), "18:30", fill=(238, 240, 244), font=ImageFont.load_default(size=110), anchor="mm")
# dans la tuile : u le long du bras (vers la main), v en travers ; l'heure se lit dans le sens de la main
img[512:640, 768:896] = np.asarray(cad.transpose(Image.FLIP_LEFT_RIGHT).resize((128, 128), Image.LANCZOS)).astype(np.float32)
boucle = np.zeros((128, 128, 3), np.float32) + pal(150, 152, 158)
m = (np.abs(yy[:128, :128] - 64) < 34) & (np.abs(xx[:128, :128] - 64) < 34)
boucle[m] = pal(34, 33, 34)
boucle[(np.abs(yy[:128, :128] - 64) < 5) & (xx[:128, :128] > 26)] = pal(170, 172, 178)
img[512:640, 896:1024] = boucle

# ceinture : cuir noir, double surpiqûre
c = np.zeros((128, 512, 3), np.float32) + pal(44, 40, 39) + grain[640:768, 512:][..., None] * 6
v = np.arange(128)
for l in (14, 20, 107, 113):
    c[(np.abs(v - l) < 1)[:, None] & ((np.arange(512) % 7) < 5)[None]] = pal(150, 132, 112)
img[640:768, 512:] = c
img = img[:768]  # planche utile : 1024 x 768
for k in parts:  # hauteur utile de la planche
    P, F, U, w = parts[k]
    U = U.copy()
    U[..., 1] = 1 - (1 - U[..., 1]) * TS / 768
    parts[k] = (P, F, U, w)
Image.fromarray(np.uint8(np.clip(img, 0, 255))).save(os.path.join(OUT, "accessoires.webp"), quality=88, method=6)

# zones musculaires sous le short : la zone de la peau la plus proche, comme sur l'ancien short peint
J = json.load(open(os.path.join(OUT, "body.json")))
buf = open(os.path.join(OUT, "body.bin"), "rb").read()
L = J["layout"]
bp = np.frombuffer(buf, np.uint16, J["verts"] * 3, L["pos"][0]).reshape(-1, 3) / 65535 * (np.array(J["bbox"][1]) - J["bbox"][0]) + J["bbox"][0]
bu = np.frombuffer(buf, np.uint16, J["verts"] * 2, L["uv"][0]).reshape(-1, 2) / 65535
npeau = J["groups"][0][1] + J.get("cache", [0, 0])[1]
sk = np.frombuffer(buf, np.uint16, L["index"][1] // 2, L["index"][0])[:npeau].reshape(-1, 3)
zc = bp[sk].mean(1)
zt = sk[(zc[:, 1] > bas - 0.06) & (zc[:, 1] < taille + 0.06) & (np.abs(zc[:, 0]) < 0.33)]
zp, zv = cuit(bp, zt, bu[zt], bp)
xp, xz = zp[zv], np.asarray(Image.open(os.path.join(OUT, "zones.png")).convert("RGB"))[zv][:, 0] // 10
P, F, U, _ = parts["short"]
U1 = U.copy()
U1[..., 1] = 1 - (1 - U[..., 1]) * 768 / TS
pm, vu = cuit(P, F, U1, P)
zi = np.zeros((TS, TS), np.uint8)
j = cKDTree(xp).query(pm[vu])[1]
zi[vu] = xz[j]
plein = np.zeros((TS, TS), np.uint8)
plein[:512, 512:] = etale(zi, vu)[:512, 512:]
# contours adoucis : vote majoritaire autour de chaque texel
zi = np.stack([nd.uniform_filter((plein == k).astype(np.float32), 13) for k in range(24)]).argmax(0).astype(np.uint8)
Image.fromarray(np.stack([zi * 10, (zi > 0) * 255, zi * 0], -1).astype(np.uint8)[:768]).save(os.path.join(OUT, "accessoires-zones.png"), optimize=True)

# ---------- écriture : même disposition que body.bin ----------
Pt, Nt, Ut, Wt, It, groupes, n0 = [], [], [], [], [], [], 0
for nom in ("chaussures", "short", "gants", "montre", "ceinture"):
    P, F, U, w = parts[nom]
    N = normals(P, F)
    if nom in ("montre", "ceinture"):  # arêtes franches : normale de chaque face quand elle s'écarte trop
        fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
        Nc = np.zeros((*F.shape, 3))
        par = [[] for _ in P]
        for i, f in enumerate(F):
            for v in f:
                par[v].append(i)
        for i, f in enumerate(F):
            for k_, v in enumerate(f):
                vo = np.array(par[v])
                Nc[i, k_] = fn[vo[fn[vo] @ fn[i] > 0.6]].sum(0)
        Nc /= np.linalg.norm(Nc, axis=-1, keepdims=True) + 1e-12
    else:
        Nc = N[F]
    cle = np.concatenate([F.reshape(-1, 1), np.round(U.reshape(-1, 2) * 65535), np.round(Nc.reshape(-1, 3) * 100)], 1).astype(np.int64)
    _, un, inv = np.unique(cle, axis=0, return_index=True, return_inverse=True)
    fv = F.reshape(-1)[un]
    Pt.append(P[fv]); Nt.append(Nc.reshape(-1, 3)[un]); Ut.append(U.reshape(-1, 2)[un]); Wt.append(w[fv])
    I = inv.reshape(-1, 3)
    I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
    groupes.append(dict(nom=nom, debut=sum(len(x) for x in It) * 3, nombre=int(I.size)))
    It.append(I + n0)
    n0 += len(fv)
    print(nom, len(fv), "sommets", len(I), "triangles", "bornes", P[np.unique(F)].min(0).round(3), P[np.unique(F)].max(0).round(3))
P, N, U, w, I = (np.concatenate(a) for a in (Pt, Nt, Ut, Wt, It))
e1, e2 = P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]
d1, d2 = U[I[:, 1]] - U[I[:, 0]], U[I[:, 2]] - U[I[:, 0]]
dt = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]
rr = np.where(np.abs(dt) < 1e-12, 0, 1 / np.where(np.abs(dt) < 1e-12, 1, dt))[:, None]
ta, bi = np.zeros_like(P), np.zeros_like(P)
for k in range(3):
    np.add.at(ta, I[:, k], (e1 * d2[:, 1:] - e2 * d1[:, 1:]) * rr)
    np.add.at(bi, I[:, k], (e2 * d1[:, :1] - e1 * d2[:, :1]) * rr)
ta -= N * (ta * N).sum(1, keepdims=True)
nul = np.linalg.norm(ta, axis=1) < 1e-9
ta[nul] = np.cross(N[nul], [0.3, 0.9, 0.1])
ta /= np.linalg.norm(ta, axis=1, keepdims=True) + 1e-12
tw = np.where((np.cross(N, ta) * bi).sum(1) < 0, -1, 1)
o4 = np.argsort(-w, 1)[:, :4]
q4 = np.take_along_axis(w, o4, 1)
q4 = np.round(q4 / q4.sum(1, keepdims=True) * 255).astype(int)
q4[:, 0] += 255 - q4.sum(1)
lo, hi = P.min(0), P.max(0)
blob, layout = b"", {}
for k, arr in (("pos", np.round((P - lo) / (hi - lo) * 65535).astype(np.uint16)), ("nor", np.round(N * 127).astype(np.int8)),
               ("tan", np.round(np.column_stack([ta, tw]) * 127).astype(np.int8)), ("uv", np.round(np.clip(U, 0, 1) * 65535).astype(np.uint16)),
               ("ji", o4.astype(np.uint8)), ("jw", q4.astype(np.uint8)), ("index", I.astype(np.uint16))):
    blob += b"\0" * (-len(blob) % 4)
    layout[k] = [len(blob), arr.nbytes]
    blob += arr.tobytes()
assert len(P) < 65536
open(os.path.join(OUT, "accessoires.bin"), "wb").write(blob)
json.dump(dict(version=1, verts=len(P), bbox=[lo.round(5).tolist(), hi.round(5).tolist()], layout=layout, groupes=groupes,
               credit="Chaussures et short dérivés de MakeHuman (CC0)."), open(os.path.join(OUT, "accessoires.json"), "w"),
          ensure_ascii=False, separators=(",", ":"))

# ---------- peau cachée par les vêtements : rangée après la peau visible ----------
fj, fb = os.path.join(OUT, "body.json"), os.path.join(OUT, "body.bin")
J, buf = json.load(open(fj)), bytearray(open(fb, "rb").read())
L = J["layout"]
bp = np.frombuffer(bytes(buf), np.uint16, J["verts"] * 3, L["pos"][0]).reshape(-1, 3) / 65535 * (np.array(J["bbox"][1]) - J["bbox"][0]) + J["bbox"][0]
idx = np.frombuffer(bytes(buf), np.uint16, L["index"][1] // 2, L["index"][0]).copy()
np_ = J["groups"][0][1] + J.get("cache", [0, 0])[1]
sk = idx[:np_].reshape(-1, 3)
cache = (bp[:, 1] < haut - 0.012) | ((bp[:, 1] < taille - 0.018) & (bp[:, 1] > bas + 0.03) & (np.abs(bp[:, 0]) < 0.32))
ko = cache[sk].all(1)
idx[:np_] = np.concatenate([sk[~ko], sk[ko]]).ravel()
buf[L["index"][0]:L["index"][0] + L["index"][1]] = idx.tobytes()
J["groups"][0] = [0, int((~ko).sum()) * 3]
J["cache"] = [int((~ko).sum()) * 3, int(ko.sum()) * 3]
open(fb, "wb").write(buf)
json.dump(J, open(fj, "w"), ensure_ascii=False, separators=(",", ":"))
print("peau visible", J["groups"][0][1] // 3, "cachée", J["cache"][1] // 3, "octets", len(blob))
