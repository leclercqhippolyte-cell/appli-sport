"""Développé décliné à la machine (d'après la Matrix Magnum MG-PL15), modélisé dans Blender.

    python tools/machines/decline_press.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur les images du catalogue Matrix, ramenées aux dimensions du constructeur. Repère : origine au sol, sous le bas du dossier,
z vers l'avant du pratiquant, x vers sa gauche. Demande le module bpy (pip install bpy) et Pillow.
"""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atelier import Machine, balaye, boulon, contour, coussin, cylindre, lisse, pave, pied, plaque, rect, tourne, tube, unit, v  # noqa: E402,F401
from disques import axe, broche, caisson, charge, cintre, disque, gousset, patin  # noqa: E402,F401
from pieces import X, Y, Z, arr, colonne, dossier, manche, siege, voute  # noqa: E402,F401

M = Machine("developpe-decline")
P = M.pose

BI = math.radians(18)  # biais des axes : les poignées se rapprochent en avançant
# ---------- châssis ----------
for s in (-1, 1):
    x = s * 0.540
    P("fixe", balaye(lisse([(x, 0.050, 0.670), (x, 0.045, 0.0), (x, 0.055, -0.790)], pas=7), rect(0.080, 0.075, 0.024, 4), Y, ("dome", "dome")), "noir")
    for z in (0.590, -0.710):
        P("fixe", pave((x, 0.010, z), (0.120, 0.020, 0.080), X, Y, r=0.01), "caoutchouc", dens=0.6)
    cintre(P, [(x, 0.070, -0.600), (x, 0.220, -0.520), (x, 0.440, -0.385), (x, 0.640, -0.340), (x, 1.200, -0.340), (x, 1.850, -0.340)], 0.0440, n=22)
    cintre(P, [(x, 0.070, 0.530), (x, 0.350, 0.400), (x, 0.600, 0.270), (x, 0.720, 0.150), (x, 0.765, -0.020), (x, 0.770, -0.320)], 0.0400, n=20)
    broche(P, (s * 0.580, 0.745, -0.180), (s, 0.03, 0), 0.230)
    broche(P, (s * 0.580, 0.420, 0.370), (s, 0.03, 0), 0.230)
    c0 = v(s * 0.540, 1.880, -0.310)
    d = v(s * math.cos(BI), 0, math.sin(BI))
    P("fixe", balaye([c0 - d * 0.090, c0 + d * 0.105], rect(0.100, 0.100, 0.034, 4), Y, ("dome", "dome")), "noir")
    P("fixe", boulon(c0 + v(0, 0, 0.051), Z, 0.0160, 0.010), "acier", dens=0.6)
    P("fixe", pave((s * 0.500, 1.290, -0.270), (0.060, 0.080, 0.100), X, Y, r=0.012), "noir", dens=0.8)
    P("fixe", pave((s * 0.500, 1.290, -0.212), (0.050, 0.070, 0.016), X, Y, r=0.008), "caoutchouc", dens=0.7)
for y in (1.690, 1.030):
    cintre(P, [(-0.530, y, -0.340), (-0.200, y, -0.352), (0.200, y, -0.352), (0.530, y, -0.340)], 0.0350, n=18)
caisson(P, [(-0.530, 0.330, -0.440), (0.530, 0.330, -0.440)], 0.060, 0.090)
caisson(P, [(-0.530, 0.065, 0.080), (0.530, 0.065, 0.080)], 0.080, 0.060)
for x in (-0.050, 0.050):
    gousset(P, [(-0.080, 0.050), (0.110, 0.050), (0.110, 0.100), (0.040, 0.215), (-0.050, 0.200)], x, 0.012, r=0.02)
    P("fixe", boulon((x * 1.12, 0.140, 0.010), (np.sign(x), 0, 0), 0.0150, 0.009), "acier", dens=0.6)

# ---------- dossier et siège ----------
o = v(0, 0.475, 0.0)
dd = unit(v(0, 0.745, -0.460))
k = contour([(-0.105, 0), (0.105, 0), (0.135, 0.300), (0.110, 0.860), (-0.110, 0.860), (-0.135, 0.300)], [0.04, 0.04, 0.12, 0.05, 0.05, 0.12], 5)
dn = dossier(P, k, o, dd, ep=0.065)
caisson(P, [(0, 0.120, 0.080), o + dd * 0.300 - dn * 0.100, o + dd * 0.780 - dn * 0.100], 0.065, 0.060, haut=X, pas=4)
caisson(P, [o + dd * 0.700 - dn * 0.120, (0, 1.030, -0.390)], 0.060, 0.070)
P("fixe", cylindre(o + dd * 0.560 - dn * 0.130, v(0, 0.900, -0.420), 0.0220, 16), "chrome", dens=0.7)
sd = unit(v(0, 0.090, 0.350))
sn = v(0, sd[2], -sd[1])
P("fixe", coussin(contour([(-0.130, 0), (0.130, 0), (0.160, 0.160), (0.130, 0.360), (-0.130, 0.360), (-0.160, 0.160)], [0.04, 0.04, 0.10, 0.06, 0.06, 0.10], 5), 0.062, v(0, 0.435, 0.050), X * np.array(-1), sd, 0.012), "sellerie", lisse=60)
q = v(0, 0.435, 0.050) + sd * 0.180
P("fixe", cylindre(q, q - sn * 0.180, 0.0300, 20), "noir")
P("fixe", cylindre(q - sn * 0.120, (0, 0.075, q[2] + 0.120), 0.0400, 22, 0.004), "noir")
P("fixe", pave(q - sn * 0.170 + v(0, 0, 0.010), (0.110, 0.080, 0.105), X, sn, r=0.02), "noir", dens=0.8)
P("fixe", pave(q - sn * 0.170 + v(0.092, 0, 0.020), (0.075, 0.018, 0.026), X, Y, r=0.008), "jaune", dens=0.7)
caisson(P, [q - sn * 0.190, (0, 0.200, 0.030)], 0.060, 0.070)
caisson(P, [(0, 0.065, 0.100), (0, 0.065, 0.400)], 0.070, 0.055)

# ---------- bras (moitié gauche ; le droit est son symétrique) ----------
PV = v(0.540, 1.880, -0.310)
cintre(P, [PV + v(0, -0.010, 0.035), (0.530, 1.230, 0.310)], 0.0420, "bras", bouts=(None, "plat"), n=22)
P("bras", cylindre((0.530, 1.232, 0.308), (0.5298, 1.222, 0.3175), 0.0400, 20), "laque", dens=0.6)
P("bras", tourne([(0.043, 0), (0.0445, 0.002), (0.0445, 0.008), (0.043, 0.010)], (0.530, 1.250, 0.291), unit(v(0, -0.65, 0.62)), 20), "jaune", dens=0.6)
cintre(P, [(0.525, 1.270, 0.270), (0.440, 0.900, -0.020)], 0.0360, "bras", bouts=(None, "plat"), n=20)
cintre(P, [(0.520, 1.780, -0.215), (0.510, 1.250, -0.180), (0.500, 1.080, -0.150), (0.480, 1.000, -0.060), (0.460, 0.990, 0.040)], 0.0290, "bras", n=18)
broche(P, (0.560, 1.300, 0.260), X, 0.260, "bras")
charge(P, (0.560, 1.300, 0.260), X, 1, 0.200, "bras")
cintre(P, [(0.440, 0.965, 0.020), (0.330, 0.962, 0.045), (0.280, 0.940, 0.060), (0.268, 0.890, 0.065)], 0.0160, "bras", n=14)
manche(P, (0.268, 0.905, 0.064), (0.330, 0.745, 0.066), 0.0180, "bras")

INFOS = {
    "bras": {"pivot": arr(PV), "axe": [math.cos(BI), 0, math.sin(BI)], "angle": -20, "prise": [[0.284, 0.865, 0.0645], [0.314, 0.785, 0.0655]]},
    "sol": [-0.95, -1.0, 0.95, 0.90],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("bras",))
