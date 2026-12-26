"""Pull-over à la machine (d'après la Matrix Magnum Hammer Strength PL-PO), modélisé dans Blender.

    python tools/machines/pullover.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur les images du catalogue Matrix, ramenées aux dimensions du constructeur. Repère : origine au sol, sous le bassin du pratiquant,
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

M = Machine("pullover")
P = M.pose

# ---------- deux flancs : montant avant cintré, montant arrière, traverses ----------
XF = 0.620
for s in (-1, 1):
    x = s * XF
    caisson(P, [(x, 0.015, 0.720), (x, 0.900, 0.230), (x, 1.330, -0.010), (x, 1.480, -0.120), (x, 1.560, -0.290), (x, 1.590, -0.560)], 0.055, 0.080, haut=X, pas=5)
    caisson(P, [(x, 0.015, -0.520), (x, 1.620, -0.520)], 0.055, 0.080, haut=X)
    caisson(P, [(x, 0.300, 0.540), (x, 0.300, -0.500)], 0.050, 0.075)
    caisson(P, [(x, 1.030, -0.500), (x, 1.480, -0.150)], 0.050, 0.065)
    caisson(P, [(x, 1.040, 0.120), (x, 1.040, -0.500)], 0.050, 0.075)
    for z in (0.720, -0.520):
        P("fixe", pave((x, 0.008, z), (0.150, 0.016, 0.110), X, Y, r=0.01), "noir", dens=0.7)
    broche(P, (s * (XF + 0.035), 1.020, -0.525), (s, 0.02, 0), 0.240)
    charge(P, (s * (XF + 0.035), 1.020, -0.525), (s, 0.02, 0), 1, 0.200)
    axe(P, (s * 0.445, 1.040, -0.200), (s * (XF + 0.020), 1.040, -0.200), 0.0340, "fixe")
for y, z in ((0.300, 0.330), (0.300, -0.400), (1.180, -0.520), (0.980, -0.520)):
    caisson(P, [(-XF, y, z), (XF, y, z)], 0.055, 0.075)

# ---------- siège, dossier incliné, appui-tête ----------
sd = unit(v(0, 0.070, 0.420))
P("fixe", coussin(contour([(-0.150, 0), (0.150, 0), (0.215, 0.280), (0.190, 0.440), (-0.190, 0.440), (-0.215, 0.280)], [0.04, 0.04, 0.10, 0.08, 0.08, 0.10], 5), 0.065, v(0, 0.425, -0.110), X * np.array(-1), sd, 0.012), "sellerie", lisse=60)
caisson(P, [(0, 0.415, -0.060), (0, 0.460, 0.250)], 0.090, 0.045)
caisson(P, [(0, 0.300, 0.310), (0, 0.440, 0.110)], 0.065, 0.060, haut=X)
dd = unit(v(0, 0.900, -0.430))
o = v(0, 0.560, -0.155)
dn = dossier(P, contour([(-0.140, 0), (0.140, 0), (0.160, 0.300), (0.145, 0.580), (-0.145, 0.580), (-0.160, 0.300)], [0.05, 0.05, 0.12, 0.05, 0.05, 0.12], 5), o, dd, ep=0.065)
P("fixe", coussin(contour([(-0.130, 0), (0.130, 0), (0.120, 0.150), (-0.120, 0.150)], 0.035, 5), 0.080, o + dd * 0.600 - dn * 0.055, X, dd, 0.016), "sellerie", lisse=60)
caisson(P, [(0, 0.310, -0.080), o + dd * 0.060 - dn * 0.105, o + dd * 0.700 - dn * 0.105], 0.065, 0.055, haut=X, pas=4)
caisson(P, [o + dd * 0.560 - dn * 0.120, (0, 0.980, -0.500)], 0.060, 0.060)

# ---------- bras : coussins des coudes, barre des mains, contrepoids ----------
C = v(0, 1.040, -0.200)
u = unit(v(0, math.cos(math.radians(15)), -math.sin(math.radians(15))))   # bras au départ, au-dessus de la tête
f = v(0, -u[2], u[1])                                                     # face avant du bras
f = f if f[2] > 0 else -f
H = C + u * 0.330 - f * 0.250
for s in (-1, 1):
    x = v(s * 0.420, 0, 0)
    caisson(P, [C + x - u * 0.200, C + x + u * 0.420], 0.045, 0.065, "bascule", haut=f)
    P("bascule", tourne([(0, -0.020), (0.105, -0.020), (0.110, -0.012), (0.110, 0.012), (0.105, 0.020), (0, 0.020)], C + x + v(s * 0.045, 0, 0), X, 32), "noir", dens=0.8)
    P("bascule", pave(C + x - u * 0.225 - v(s * 0.010, 0, 0), (0.100, 0.150, 0.110), X, u, r=0.015), "noir", dens=0.8)
    k = contour([(-0.060, -0.095), (0.060, -0.095), (0.060, 0.095), (-0.060, 0.095)], 0.035, 5)
    m = C + v(s * 0.300, 0, 0) + u * 0.300 + f * 0.125
    P("bascule", coussin(k, 0.070, m, X * np.array(-1.0), u, 0.012), "sellerie", lisse=60)
    P("bascule", pave(m + f * 0.012, (0.100, 0.150, 0.014), X, u, r=0.005), "laque", dens=0.6)
    caisson(P, [C + x + u * 0.300 + f * 0.040, m + f * 0.020 + v(s * 0.030, 0, 0)], 0.030, 0.050, "bascule")
    cintre(P, [C + x + u * 0.400 - f * 0.010, C + v(s * 0.400, 0, 0) + u * 0.390 - f * 0.120, v(s * 0.260, 0, 0) + H, v(s * 0.180, 0, 0) + H], 0.0140, "bascule", n=14)
P("bascule", cylindre(H - v(0.200, 0, 0), H + v(0.200, 0, 0), 0.0170, 18), "caoutchouc")

# ---------- levier des disques (moitié gauche) : il monte quand on tire ----------
LV = v(0.560, 0.720, 0.330)
P("bras", cylindre(LV - v(0.040, 0, 0), LV + v(0.050, 0, 0), 0.0300, 20), "noir")
caisson(P, [LV - v(0.020, 0, 0), (0.520, 0.560, -0.360)], 0.045, 0.075, "bras")
broche(P, (0.500, 0.565, -0.340), (-1, 0, 0), 0.220, "bras")
charge(P, (0.500, 0.565, -0.340), (-1, 0, 0), 1, 0.160, "bras")

INFOS = {
    "bascule": {"pivot": arr(C), "axe": [1, 0, 0], "angle": 165, "cables": [], "prise": [arr(H + v(0.080, 0, 0)), arr(H + v(0.170, 0, 0))]},
    "bras": {"pivot": arr(LV), "axe": [1, 0, 0], "angle": 20},
    "sol": [-1.0, -0.90, 1.0, 0.95],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("bascule", "bras"))
