"""Mollets debout (d'après la Matrix Magnum MG-PL76), modélisé dans Blender.

    python tools/machines/standing_calf.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur les images du catalogue Matrix, ramenées aux dimensions du constructeur. Repère : origine au sol, sous les épaules du pratiquant,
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

M = Machine("mollets-debout")
P = M.pose

# ---------- socle : longerons galbés, marche, montants ----------
for s in (-1, 1):
    P("fixe", balaye(lisse([(s * 0.405, 0.060, 0.060), (s * 0.385, 0.062, 0.500), (s * 0.360, 0.080, 1.000), (s * 0.345, 0.085, 1.350)], pas=7), rect(0.065, 0.085, 0.024, 4), Y, ("dome", "dome")), "noir")
    for z, x in ((0.130, 0.402), (1.280, 0.346)):
        P("fixe", pave((s * x, 0.012, z), (0.110, 0.024, 0.080), X, Y, r=0.01), "caoutchouc", dens=0.6)
    caisson(P, [(s * 0.125, 1.370, 1.180), (s * 0.125, 0.760, 1.165), (s * 0.330, 0.110, 1.290)], 0.110, 0.055, haut=Z, pas=5)
    P("fixe", boulon((s * 0.158, 1.235, 1.225), (s, 0, 0), 0.0170, 0.010), "acier", dens=0.6)
    P("fixe", boulon((s * 0.158, 0.800, 1.165), (s, 0, 0), 0.0170, 0.010), "chrome", dens=0.6)
for y in (1.300, 0.640):
    caisson(P, [(-0.125, y, 1.180), (0.125, y, 1.180)], 0.050, 0.090)
caisson(P, [(-0.345, 0.085, 1.300), (0.345, 0.085, 1.300)], 0.050, 0.070)
P("fixe", plaque(contour([(-0.370, 0.150), (0.370, 0.150), (0.370, 0.350), (-0.370, 0.350)], 0.02, 3), 0.012, (0, 0.219, 0), X, Z), "caoutchouc")
P("fixe", plaque(contour([(-0.370, 0.090), (0.370, 0.090), (0.370, 0.222), (-0.370, 0.222)], 0.02, 3), 0.012, (0, 0, 0.156), X, Y), "noir")
for x in (-0.250, 0.250):
    P("fixe", boulon((x, 0.226, 0.250), Y, 0.0110, 0.005), "acier", dens=0.6)
    gousset(P, [(0.160, 0.060), (0.340, 0.060), (0.340, 0.212), (0.160, 0.212)], x * 1.4, 0.010)
for s in (-1, 1):
    cintre(P, [(s * 0.090, 0.150, 0.280), (s * 0.090, 0.150, 0.480), (s * 0.085, 0.215, 0.700), (s * 0.080, 0.440, 0.970), (s * 0.080, 0.640, 1.150)], 0.0320)

# ---------- balancier des épaules ----------
PV = v(0, 1.240, 1.240)
axe(P, (-0.240, 1.240, 1.240), (0.240, 1.240, 1.240), 0.0360, "bascule")
for s in (-1, 1):
    x = s * 0.185
    cintre(P, [(x, 1.240, 1.240), (x, 1.560, 0.790), (x, 1.735, 0.530), (x, 1.800, 0.400), (x, 1.795, 0.270), (x, 1.660, -0.160)], 0.0330, "bascule", bouts=(None, "plat"), n=20)
    P("bascule", tourne([(0.034, 0), (0.036, 0.003), (0.036, 0.012), (0.034, 0.015)], (x, 1.673, -0.118), unit(v(0, 0.300, 0.950)), 20), "jaune", dens=0.6)
    d = unit(v(0, 0.100, 0.400))
    dn = v(0, d[2], -d[1])
    P("bascule", coussin(contour([(-0.200, -0.058), (0.200, -0.058), (0.200, 0.058), (-0.200, 0.058)], 0.03, 5), 0.085, v(x, 1.640, 0.040), d, X, 0.012), "sellerie", lisse=60)
    P("bascule", pave(v(x, 1.646, 0.040) + dn * 0.006, (0.360, 0.012, 0.090), d, dn, r=0.004), "laque", dens=0.6)
    P("bascule", cylindre(v(x, 1.650, 0.080), v(x, 1.735, 0.080), 0.0110, 10), "acier", dens=0.6)
caisson(P, [(-0.185, 1.600, 0.720), (0.185, 1.600, 0.720)], 0.060, 0.070, "bascule")
caisson(P, [(-0.185, 1.740, 0.400), (0.185, 1.740, 0.400)], 0.045, 0.045, "bascule")
P("bascule", cylindre((-0.060, 1.545, 0.610), (0.060, 1.545, 0.610), 0.0200, 14), "chrome")
for x in (-0.045, 0.045):
    gousset(P, [(0.560, 1.520), (0.640, 1.510), (0.740, 1.600), (0.660, 1.630)], x, 0.010, "bascule")
# bielle télescopique, réglage de hauteur
a, b = v(0, 1.545, 0.610), v(0, 0.735, 0.880)
u = unit(b - a)
P("bascule", cylindre(a, a + u * 0.200, 0.0200, 16), "chrome")
P("bascule", cylindre(a + u * 0.130, b, 0.0280, 18, 0.004), "noir")
P("bascule", cylindre(a + u * 0.200, a + u * 0.200 + v(-0.030, -0.010, -0.060), 0.0110, 10), "chrome", dens=0.6)
P("bascule", tourne([(0.010, 0), (0.022, 0.004), (0.024, 0.026), (0, 0.032)], a + u * 0.200 + v(-0.030, -0.010, -0.060), (-0.4, -0.15, -0.9), 16), "jaune", dens=0.7)

# ---------- levier des disques (moitié gauche ; la droite est son symétrique) ----------
LV = v(0, 0.930, 1.150)
caisson(P, [(0.034, 0.930, 1.150), (0.034, 0.710, 0.880), (0.034, 0.500, 0.640)], 0.045, 0.090, "bras")
P("bras", cylindre((0, 0.930, 1.150), (0.150, 0.930, 1.150), 0.0280, 18), "noir")
P("bras", cylindre((0.012, 0.735, 0.880), (0.075, 0.735, 0.880), 0.0160, 14), "chrome", dens=0.7)
P("bras", cylindre((0, 0.500, 0.650), (0.130, 0.500, 0.650), 0.0340, 18), "noir")
broche(P, (0.130, 0.500, 0.650), X, 0.260, "bras")
charge(P, (0.130, 0.500, 0.650), X, 2, 0.200, "bras")

INFOS = {
    "bascule": {"pivot": arr(PV), "axe": [1, 0, 0], "angle": 10, "cables": []},
    "bras": {"pivot": arr(LV), "axe": [1, 0, 0], "angle": 17},
    "sol": [-0.80, -0.55, 0.80, 1.75],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("bascule", "bras"))
