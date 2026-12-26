"""Rééquilibre les trois zones des pectoraux dans 3d/athlete/zones.png.

Le faisceau claviculaire de l'atlas n'est qu'un liseré sous la clavicule : sur les développés inclinés, le muscle visé ne se
voyait presque pas. Tout ce qui est au-dessus d'une ligne passant à mi-chemin entre le mamelon et la clavicule le rejoint, et le
milieu descend jusqu'au mamelon.
"""
import json
import os

import numpy as np
from PIL import Image

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../3d/athlete/")
J = json.load(open(D + "athlete.json"))
p, L, b = J["parts"]["skin"], J["parts"]["skin"]["layout"], open(D + "athlete.bin", "rb").read()
lire = lambda k, t, m: np.frombuffer(b, t, p["n"] * m, L[k][0]).reshape(-1, m)
lo, hi = map(np.array, p["bbox"])
pos, uv = lo + (hi - lo) * lire("pos", "<u2", 3) / 65535, lire("uv", "<f4", 2)
tri = np.frombuffer(b, "<u2", L["index"][1], L["index"][0]).reshape(-1, 3)

im = np.array(Image.open(D + "zones.png"))
n = im.shape[0]
zone = (im[..., 0].astype(int) + 5) // 10
HAUT, MIL, BAS = (J["zones"].index(z) + 1 for z in ("pec-haut", "pec-mil", "pec-bas"))
bas = J["landmarks"]["nip"][1] + 0.012
limite = (J["landmarks"]["nip"][1] + J["landmarks"]["clav"][1]) / 2 + 0.006
P = np.stack([uv[:, 0] * n, (1 - uv[:, 1]) * n], 1)
compte = lambda: [int((zone == z).sum()) for z in (HAUT, MIL, BAS)]
avant = compte()
for t in tri:
    q = P[t]
    x0, y0, x1, y1 = *np.floor(q.min(0)).astype(int) - 1, *np.ceil(q.max(0)).astype(int) + 1
    x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, n), min(y1, n)
    if pos[t, 1].max() < bas or pos[t, 1].min() > 1.6 or not np.isin(zone[y0:y1, x0:x1], (MIL, BAS)).any():
        continue
    M = np.array([q[1] - q[0], q[2] - q[0]]).T
    if abs(np.linalg.det(M)) < 1e-9:
        continue
    Y, X = np.mgrid[y0:y1, x0:x1]
    s = np.linalg.inv(M) @ np.stack([X.ravel() + 0.5 - q[0, 0], Y.ravel() + 0.5 - q[0, 1]])
    dedans = (s[0] > -0.02) & (s[1] > -0.02) & (s.sum(0) < 1.02)
    h = pos[t[0], 1] + s[0] * (pos[t[1], 1] - pos[t[0], 1]) + s[1] * (pos[t[2], 1] - pos[t[0], 1])
    # la ligne descend un peu vers le sternum, comme les fibres
    a = np.abs(pos[t[0], 0] + s[0] * (pos[t[1], 0] - pos[t[0], 0]) + s[1] * (pos[t[2], 0] - pos[t[0], 0]))
    for ok, de, vers in ((dedans & (h > bas), BAS, MIL), (dedans & (h > limite - 0.03 + 0.25 * a), MIL, HAUT)):
        yy, xx = Y.ravel()[ok], X.ravel()[ok]
        g = zone[yy, xx] == de
        zone[yy[g], xx[g]] = vers
        im[yy[g], xx[g], :3] = vers * 10
Image.fromarray(im).save(D + "zones.png", optimize=True)
print("haut, milieu, bas :", avant, "puis", compte())
