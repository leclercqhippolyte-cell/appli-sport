"""Pendulum squat (d'après la Matrix Magnum MG-PL80), modélisé dans Blender.

    python tools/machines/pendulum_squat.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur les images du catalogue Matrix, ramenées aux dimensions du constructeur. Repère : origine au sol, dans le plan de symétrie du pratiquant,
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

M = Machine("pendulum")
P = M.pose

# ---------- châssis : portique avant, mât droit, poutres, poteau arrière ----------
XF = -0.480
patin(P, [(-0.640, 0.040, 0.700), (-0.300, 0.040, 0.760), (0.300, 0.040, 0.760), (0.640, 0.040, 0.700)], 0.110, 0.060)
patin(P, [(-0.640, 0.040, -0.700), (-0.300, 0.040, -0.750), (0.300, 0.040, -0.750), (0.640, 0.040, -0.700)], 0.110, 0.060)
for x in (XF, 0.440):
    caisson(P, [(x, 0.050, 0.745), (x, 1.600, 0.745)], 0.150, 0.062, haut=X)
for y in (1.400, 0.830):
    caisson(P, [(XF, y, 0.745), (0.440, y, 0.745)], 0.060, 0.090)
caisson(P, [(XF, 0.030, 0.020), (XF, 1.790, 0.020)], 0.115, 0.062, haut=X)
P("fixe", pied(XF, 0.020, 0.040), "caoutchouc", dens=0.6)
caisson(P, [(XF, 0.115, 0.690), (XF, 0.115, -0.720)], 0.062, 0.100)
caisson(P, [(XF, 1.420, 0.690), (XF, 1.420, 0.060)], 0.060, 0.115)
caisson(P, [(XF, 0.960, 0.690), (XF, 0.690, 0.075)], 0.060, 0.120)
caisson(P, [(XF, 0.690, -0.030), (XF, 0.480, -0.480), (XF + 0.060, 0.430, -0.600), (-0.320, 0.400, -0.680), (-0.220, 0.390, -0.700)], 0.060, 0.115)
caisson(P, [(XF, 0.150, -0.440), (XF, 0.480, -0.440)], 0.100, 0.055, haut=X)
caisson(P, [(-0.200, 0.040, -0.570), (-0.200, 0.750, -0.920)], 0.100, 0.075, haut=X)
P("fixe", pave((-0.200, 0.725, -0.840), (0.075, 0.050, 0.130), X, unit(v(0, 1, 0.25)), r=0.01), "noir")
P("fixe", pave((-0.200, 0.630, -0.760), (0.075, 0.050, 0.110), X, unit(v(0, 1, 0.35)), r=0.01), "noir")
P("fixe", cylindre((-0.200, 0.640, -0.770), (-0.200, 0.720, -0.800), 0.0200, 12), "noir", dens=0.6)
for y in (1.450, 0.920, 0.380):  # râtelier à disques
    broche(P, (0.475, y, 0.760), (1, 0.05, 0), 0.250, col=0.0420)
for y in (0.920, 0.380):
    charge(P, (0.475, y, 0.760), (1, 0.05, 0), 2, 0.200)
# arrêt du bras sur le mât
broche(P, (XF + 0.045, 1.735, 0.040), (1, 0, 0), 0.120, r=0.0170, col=0.0230)
P("fixe", cylindre((XF, 1.455, -0.045), (0.180, 1.455, -0.045), 0.0190, 14), "noir")
P("fixe", tourne([(0.019, 0), (0.030, 0.004), (0.030, 0.014), (0, 0.018)], (0.180, 1.455, -0.045), X, 18), "noir", dens=0.6)
P("fixe", plaque(contour([(-0.060, 1.440), (0.010, 1.440), (0.060, 1.560), (0.020, 1.640), (-0.020, 1.600), (0.000, 1.540), (-0.050, 1.500)], 0.015, 3), 0.012, (XF + 0.060, 0, 0), Z, Y), "laque", dens=0.7)

# ---------- plateau des pieds, incliné et réglable ----------
F0, F1 = v(0, 0.285, 0.120), v(0, 0.650, 0.560)
e = unit(F1 - F0)
nf = unit(np.cross(e, X))
nf = nf if nf[1] > 0 else -nf
L = np.linalg.norm(F1 - F0)
c = contour([(-0.420, 0.0), (0.420, 0.0), (0.470, 0.100), (0.470, L * 0.60), (0.380, L), (-0.380, L), (-0.470, L * 0.60), (-0.470, 0.100)], 0.04, 4)
P("fixe", plaque(c, 0.030, F0 - nf * 0.015, X, e), "caoutchouc")
for k in range(9):
    t = 0.070 + k * 0.055
    P("fixe", pave(F0 + e * t + nf * 0.0006, (0.780, 0.003, 0.010), X, nf, r=0.001), "laque", dens=0.3)
for s in (-1, 1):
    caisson(P, [F0 + v(s * 0.200, -0.050, 0.030), F1 + v(s * 0.200, -0.050, 0.010)], 0.045, 0.040)
    caisson(P, [(s * 0.200, 0.230, 0.150), (s * 0.200, 0.085, 0.700)], 0.045, 0.045)
    caisson(P, [(s * 0.200, 0.200, 0.300), (s * 0.200, 0.320, 0.720)], 0.045, 0.045)
    P("fixe", cylindre((s * 0.060, 0.590, 0.500), (s * 0.060, 0.400, 0.790), 0.0110, 10), "acier")
    P("fixe", plaque(contour([(0.760, 0.440), (0.830, 0.480), (0.890, 0.350), (0.850, 0.300), (0.790, 0.330)], 0.015, 3), 0.008, (s * 0.075, 0, 0), Z, Y), "chrome", dens=0.7)
P("fixe", cylindre((-0.230, 0.232, 0.150), (0.230, 0.232, 0.150), 0.0200, 14), "noir")
cintre(P, [(-0.130, 0.640, 0.580), (-0.130, 0.740, 0.585), (-0.100, 0.780, 0.585), (0.100, 0.780, 0.585), (0.130, 0.740, 0.585), (0.130, 0.640, 0.580)], 0.0120, n=12)

# ---------- balancier : axe, poutre droite, cadre des coussins, broches ----------
PV = v(0, 1.640, 0.740)
axe(P, (-0.390, 1.640, 0.740), (0.360, 1.640, 0.740), 0.0430, "bascule")
for x in (-0.420, 0.390):
    gousset(P, [(0.680, 1.580), (0.810, 1.580), (0.810, 1.650), (0.770, 1.700), (0.710, 1.700), (0.680, 1.650)], x, 0.012, r=0.03)
XB = -0.240
caisson(P, [(XB, 1.425, 1.185), (XB, 1.560, 0.850), (XB, 1.635, 0.720), (XB, 1.625, 0.560), (XB, 1.545, 0.080), (XB, 1.380, -1.190)], 0.052, 0.118, "bascule", pas=5)
cintre(P, [(0.165, 1.640, 0.740), (0.165, 1.625, 0.560), (0.120, 1.600, 0.420), (-0.080, 1.575, 0.260), (XB, 1.555, 0.120)], 0.0330, "bascule")
broche(P, (XB + 0.045, 1.470, 1.160), (1, 0.04, 0), 0.300, "bascule")
broche(P, (XB + 0.045, 1.385, -1.150), (1, 0.06, 0), 0.450, "bascule")
charge(P, (XB + 0.045, 1.385, -1.150), (1, 0.06, 0), 2, 0.200, "bascule")
cintre(P, [(XB, 1.420, -0.900), (0.080, 1.420, -0.915), (0.200, 1.422, -0.880), (0.255, 1.432, -0.780), (0.258, 1.462, -0.430)], 0.0300, "bascule", bouts=(None, "plat"))
for s in (-1, 1):  # coussins d'épaules et poignées
    k = contour([(-0.050, 0), (0.050, 0), (0.055, 0.265), (-0.055, 0.265)], 0.03, 4)
    P("bascule", coussin(k, 0.095, (s * 0.165, 1.345, -0.680), X, unit(v(0, 0.12, 1)), 0.014), "sellerie", lisse=60)
    P("bascule", pave((s * 0.165, 1.412, -0.550), (0.085, 0.030, 0.180), X, unit(v(0, 1, -0.12)), r=0.01), "noir", dens=0.6)
    cintre(P, [(s * 0.225, 1.448, -0.715), (s * 0.330, 1.452, -0.705), (s * 0.360, 1.458, -0.675), (s * 0.362, 1.463, -0.630)], 0.0140, "bascule", n=12)
    manche(P, (s * 0.362, 1.462, -0.640), (s * 0.362, 1.482, -0.480), 0.0175, "bascule")
dd = unit(v(0, 0.640, -0.230))
k = contour([(-0.185, 0), (0.185, 0), (0.235, 0.340), (0.175, 0.680), (-0.175, 0.680), (-0.235, 0.340)], [0.05, 0.05, 0.12, 0.05, 0.05, 0.12], 5)
dn = dossier(P, k, (0, 0.725, -0.470), dd, ep=0.075, groupe="bascule")
o = v(0, 0.725, -0.470)
caisson(P, [o + dd * 0.050 - dn * 0.110, o + dd * 0.690 - dn * 0.110], 0.080, 0.050, "bascule", haut=Z)
P("bascule", coussin(contour([(-0.120, 0), (0.120, 0), (0.105, 0.105), (-0.105, 0.105)], 0.03, 4), 0.070, o + dd * 0.700 - dn * 0.030, X, dd, 0.012), "sellerie", lisse=60)
caisson(P, [(-0.060, 1.412, -0.860), (-0.060, 1.412, -0.920)], 0.070, 0.070, "bascule")

INFOS = {
    "bascule": {"pivot": arr(PV), "axe": [1, 0, 0], "angle": 45, "cables": [], "prise": [[0.362, 1.465, -0.610], [0.362, 1.480, -0.510]]},
    "fondu": {"fixe": ["face"]},
    "sol": [-0.90, -1.45, 0.95, 1.45],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("bascule",))
