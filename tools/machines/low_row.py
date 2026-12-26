"""Rowing bas à leviers (d'après la Matrix Magnum MG-PL38), modélisé dans Blender.

    python tools/machines/low_row.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur les images du catalogue Matrix, ramenées aux dimensions du constructeur. Repère : origine au sol, au milieu du châssis,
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

M = Machine("rowing-bas")
P = M.pose

# ---------- châssis : patins, montants, arcs latéraux ----------
for s in (-1, 1):
    patin(P, [(s * 0.575, 0.040, -0.620), (s * 0.625, 0.040, 0.050), (s * 0.575, 0.040, 0.760)])
    cintre(P, [(s * 0.460, 0.070, 0.450), (s * 0.360, 0.250, 0.430), (s * 0.235, 0.440, 0.402), (s * 0.200, 0.560, 0.395), (s * 0.200, 0.900, 0.395), (s * 0.200, 1.620, 0.395)], 0.0420)
    cintre(P, [(s * 0.195, 0.640, 0.390), (s * 0.360, 0.610, 0.270), (s * 0.470, 0.540, 0.170), (s * 0.530, 0.400, 0.115), (s * 0.565, 0.240, 0.085), (s * 0.605, 0.065, 0.050)], 0.0380)
    P("fixe", pave((s * 0.200, 0.620, 0.395), (0.092, 0.170, 0.096), r=0.02), "noir", dens=0.7)
    broche(P, (s * 0.515, 0.420, 0.160), (s * 0.35, 0.02, 0.90), 0.210)
    broche(P, (s * 0.250, 0.835, 0.430), (s * 0.55, 0.03, 0.80), 0.160)
    # butée de caoutchouc du bras
    P("fixe", pave((s * 0.200, 1.140, 0.330), (0.060, 0.090, 0.090), r=0.012), "noir")
    P("fixe", pave((s * 0.200, 1.160, 0.262), (0.060, 0.100, 0.050), X, unit(v(0, 1, 0.3)), r=0.015), "caoutchouc")
    for x in (0.090, 0.330):
        P("fixe", plaque(contour([(0.470, 1.600), (0.330, 1.570), (0.295, 1.590), (0.290, 1.625), (0.370, 1.670), (0.440, 1.700), (0.490, 1.670)], 0.025, 4), 0.010, (s * x, 0, 0), Z, Y), "noir")
cintre(P, [(-0.330, 1.645, 0.425), (0.330, 1.645, 0.425)], 0.0480, bouts=("plat", "plat"))
cintre(P, [(-0.460, 0.080, 0.450), (0.460, 0.080, 0.450)], 0.0330)
cintre(P, [(-0.600, 0.075, -0.300), (0.600, 0.075, -0.300)], 0.0360)
cintre(P, [(-0.200, 0.965, 0.395), (0.200, 0.965, 0.395)], 0.0380)

# ---------- colonne de l'appui de poitrine, siège ----------
cintre(P, [(0, 0.060, -0.325), (0, 0.480, -0.292), (0, 0.780, -0.262), (0, 0.880, -0.225), (0, 0.935, -0.155), (0, 0.950, -0.060), (0, 0.950, 0.150), (0, 0.950, 0.395)], 0.0360)
t = unit(v(0, 0.250, 0.062))
n = unit(np.cross(t, X))
c = voute(0.098, 0.070, 0.265, 0.050, 0.030)
o = v(0, 0.830, -0.385)
P("fixe", coussin(c, 0.066, o + n * -0.033 * (1 if n[2] < 0 else -1), (-1, 0, 0), t, 0.014), "sellerie", lisse=60)
P("fixe", plaque(c * [0.9, 0.94] + [0, 0.008], 0.010, o + v(0, 0, 0.074), (-1, 0, 0), t), "laque", dens=0.5)
caisson(P, [(0, 0.905, -0.230), (0, 0.945, -0.310)], 0.055, 0.070)
caisson(P, [(0, 0.262, -0.262), (0, 0.285, -0.590)], 0.060, 0.120)
colonne(P, (0, 0.085, -0.640), (0, 0.375, -0.605), (0, 0.480, -0.595), r=0.0400, cote=1, sabot=False)
siege(P, -0.810, -0.390, 0.535, 0.165, 0.150, pente=-0.09, bosse=0.0, ep=0.062, creux=0.012)
manche(P, (0, 0.980, 0.115), (0, 1.170, 0.115), 0.0165)

# ---------- bras (gauche ; le droit est son symétrique) ----------
PV = v(0.210, 1.610, 0.330)
axe(P, PV - v(0.112, 0, 0), PV + v(0.112, 0, 0), 0.0420)
cintre(P, [(0.205, 1.610, 0.330), (0.300, 1.565, 0.060), (0.395, 1.505, -0.240)], 0.0420, "bras", bouts=(None, "plat"))
E = v(0.385, 1.512, -0.205)
DB = unit(v(0.94, 0.10, 0.28))
P("bras", cylindre(E - DB * 0.040, E + DB * 0.040, 0.0300, 18, 0.004), "noir")
broche(P, E + DB * 0.060, DB, 0.330, "bras")
charge(P, E + DB * 0.060, DB, 1, 0.200, "bras")
cintre(P, [(0.380, 1.485, -0.180), (0.300, 1.150, 0.055), (0.240, 0.865, 0.255)], 0.0330, "bras")
cintre(P, [(0.262, 1.560, 0.165), (0.262, 1.440, 0.235), (0.262, 1.340, 0.262), (0.262, 1.240, 0.240), (0.262, 1.020, 0.158)], 0.0320, "bras")
# deux prises : couchée et debout
cintre(P, [(0.120, 0.862, 0.240), (0.240, 0.862, 0.262), (0.310, 0.862, 0.272)], 0.0185, "bras", n=14)
cintre(P, [(0.300, 0.862, 0.272), (0.345, 0.855, 0.276), (0.368, 0.820, 0.270), (0.372, 0.780, 0.250), (0.350, 0.748, 0.232), (0.315, 0.742, 0.226)], 0.0135, "bras", n=12)
manche(P, (0.322, 0.742, 0.227), (0.135, 0.742, 0.215), 0.0175, "bras")
cintre(P, [(0.130, 0.862, 0.242), (0.090, 0.856, 0.226), (0.068, 0.825, 0.210), (0.072, 0.790, 0.203)], 0.0135, "bras", n=12)
manche(P, (0.071, 0.800, 0.204), (0.088, 0.645, 0.170), 0.0170, "bras")

INFOS = {
    "bras": {"pivot": arr(PV), "axe": [1, 0, 0], "angle": 36, "prise": [[0.290, 0.742, 0.225], [0.180, 0.742, 0.218]]},
    "fondu": {"bras": ["face"], "fixe": ["face"]},
    "sol": [-0.95, -1.00, 0.95, 0.95],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("bras",))
