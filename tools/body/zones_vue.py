"""Vue à plat des zones musculaires, pour les mettre au point sans passer par le navigateur.

Usage : python3 -I tools/body/zones_vue.py <texels.npz> <sortie.png> [mm par pixel] [vues] [cadre u0,u1,v0,v1]
texels.npz vient de build_body.py (3e argument). Vues : face, dos, gauche, droite, dessus (défaut : face,dos,gauche).
Chaque vue est une projection orthogonale de la peau au repos, quadrillée tous les 5 cm (repère en mètres).
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zones as ZM  # noqa: E402

src, out = sys.argv[1], sys.argv[2]
mm = float(sys.argv[3]) if len(sys.argv) > 3 else 2.5
views = (sys.argv[4] if len(sys.argv) > 4 else "face,dos,gauche").split(",")
crop = [float(c) for c in sys.argv[5].split(",")] if len(sys.argv) > 5 and sys.argv[5] != "-" else None
relief = sys.argv[6] if len(sys.argv) > 6 else ""  # relief (lumière rasante), ny ou nx (pente) : zones en contour seulement
D = np.load(src)
P, N, G = D["P"], D["N"], D["G"]
ZL = {k: (np.array(v) if isinstance(v, list) else v) for k, v in json.loads(str(D["ZL"])).items()}
groups = list(D["groups"])
N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
Z = ZM.zones(P, N, {k: G[:, i] for i, k in enumerate(groups)}, ZL)


def pal(i):
    h = (i * 0.618034) % 1
    s = 0.5 + 0.4 * (i % 2)
    v = 0.95 - 0.3 * ((i // 2) % 2)
    p = np.abs(((h + np.array([0, 2 / 3, 1 / 3])) % 1) * 6 - 3)
    return v * (1 + (np.clip(p - 1, 0, 1) - 1) * s)


PAL = np.array([[0.86, 0.72, 0.62]] + [pal(i) for i in range(1, 32)])
# vue : (axe horizontal de l'image, axe vertical, axe de profondeur vers la caméra)
VIEWS = dict(face=(np.array([1, 0, 0]), np.array([0, 1, 0]), np.array([0, 0, 1])),
             dos=(np.array([-1, 0, 0]), np.array([0, 1, 0]), np.array([0, 0, -1])),
             gauche=(np.array([0, 0, -1]), np.array([0, 1, 0]), np.array([1, 0, 0])),
             droite=(np.array([0, 0, 1]), np.array([0, 1, 0]), np.array([-1, 0, 0])),
             dessus=(np.array([-1, 0, 0]), np.array([0, 0, -1]), np.array([0, 1, 0])))
s = mm / 1000
panels = []
for name in views:
    U, Vv, W = VIEWS[name]
    u, v, w = P @ U, P @ Vv, P @ W
    u0, u1, v0, v1 = crop or (u.min() - 0.03, u.max() + 0.03, v.min() - 0.03, v.max() + 0.03)
    ins = (u >= u0) & (u < u1) & (v > v0) & (v <= v1)
    u, v, w = np.where(ins, u, u0), np.where(ins, v, v1), np.where(ins, w, -1e9)
    Wd, Hd = int((u1 - u0) / s) + 1, int((v1 - v0) / s) + 1
    r = max(1, int(round(3.4 / mm)))  # chaque échantillon couvre environ 3 mm de peau
    off = [(a, b) for a in range(-r // 2, r - r // 2) for b in range(-r // 2, r - r // 2)]
    cx0 = ((u - u0) / s).astype(int)
    cy0 = ((v1 - v) / s).astype(int)
    idx = np.tile(np.arange(len(u)), len(off))
    cx = np.clip(np.concatenate([cx0 + a for a, b in off]), 0, Wd - 1)
    cy = np.clip(np.concatenate([cy0 + b for a, b in off]), 0, Hd - 1)
    u, v, w = u[idx], v[idx], w[idx]
    o = np.lexsort((w, cy, cx))  # dernier = plus proche de la caméra
    key = cy[o] * Wd + cx[o]
    last = np.r_[key[1:] != key[:-1], True]
    sel = o[last]
    sel = sel[w[sel] > -1e8]
    zb = np.full((Hd, Wd), -1, np.int32)
    img = np.full((Hd, Wd, 3), 0.97)
    src_i = idx[sel]
    lam = np.clip(0.35 + 0.65 * (N[src_i] @ (0.8 * W + 0.45 * Vv) / np.linalg.norm(0.8 * W + 0.45 * Vv)), 0.2, 1)
    zb[cy[sel], cx[sel]] = Z[src_i]
    img[cy[sel], cx[sel]] = PAL[Z[src_i]] * lam[:, None]
    if relief:
        Ld = 0.55 * W + 0.6 * Vv + 0.45 * U
        sh = np.clip(N[src_i] @ (Ld / np.linalg.norm(Ld)), 0, 1) ** 1.6
        if relief in ("ny", "nx"):
            sh = np.clip(0.5 + 1.6 * (N[src_i] @ (Vv if relief == "ny" else U)), 0, 1)
        img[cy[sel], cx[sel]] = (0.12 + 0.88 * sh)[:, None] * np.array([0.95, 0.9, 0.85])
    # contours des zones
    edge = np.zeros((Hd, Wd), bool)
    edge[:, 1:] |= (zb[:, 1:] != zb[:, :-1]) & (zb[:, 1:] >= 0) & (zb[:, :-1] >= 0)
    edge[1:, :] |= (zb[1:, :] != zb[:-1, :]) & (zb[1:, :] >= 0) & (zb[:-1, :] >= 0)
    if relief:
        img[edge] = (0.9, 0.1, 0.1)
    else:
        img[edge] *= 0.35
    im = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
    dr = ImageDraw.Draw(im)
    # quadrillage tous les 5 cm (repère du corps : x, y, z en m)
    ax_h = "x" if abs(U[0]) else "z"
    step = 0.05 if not crop else 0.02
    for k in np.arange(np.ceil(u0 / step) * step, u1, step):
        X = int((k - u0) / s)
        major = abs(k / 0.1 - round(k / 0.1)) < 1e-6
        dr.line([(X, 0), (X, Hd)], fill=(60, 60, 200) if abs(k) < 1e-6 else (110, 110, 130) if major else (175, 175, 190), width=1)
        if major or not crop:
            dr.text((X + 2, 2), f"{ax_h}{k * (U[0] + U[2]):+.2f}", fill=(30, 30, 90))
    for k in np.arange(np.ceil(v0 / step) * step, v1, step):
        Y = int((v1 - k) / s)
        if name == "dessus":
            lab = f"z{-k:+.2f}"
        else:
            lab = f"{k:.2f}"
        major = abs(k / 0.1 - round(k / 0.1)) < 1e-6
        dr.line([(0, Y), (Wd, Y)], fill=(110, 110, 130) if major else (175, 175, 190), width=1)
        dr.text((2, Y + 1), lab, fill=(30, 30, 90))
    dr.text((Wd // 2 - 20, Hd - 14), name, fill=(0, 0, 0))
    panels.append(im)
Wt = sum(p.width for p in panels) + 8 * (len(panels) - 1)
Ht = max(p.height for p in panels)
sheet = Image.new("RGB", (Wt, Ht + 70), (255, 255, 255))
x = 0
for p in panels:
    sheet.paste(p, (x, 0))
    x += p.width + 8
# légende
dr = ImageDraw.Draw(sheet)
for i, n in enumerate(ZM.ZONES):
    X, Y = 6 + (i % 8) * 150, Ht + 6 + (i // 8) * 20
    dr.rectangle([X, Y, X + 14, Y + 14], fill=tuple(int(c * 255) for c in PAL[i + 1]))
    dr.text((X + 18, Y + 2), f"{i + 1} {n}", fill=(0, 0, 0))
sheet.save(out)
print(out, sheet.size, {n: int((Z == i + 1).sum()) for i, n in enumerate(ZM.ZONES)})
