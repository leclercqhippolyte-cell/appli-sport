"""Hack squat (d'après la Matrix Magnum MG-PL71), modélisé dans Blender.

    python tools/machines/hack_squat.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur les images du catalogue Matrix, ramenées aux dimensions du constructeur. Repère : origine au sol, sous la barre d'appui avant,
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

M = Machine("hack-squat")
P = M.pose

# ---------- châssis ----------
R = unit(v(0, 1.450, -1.600))  # direction des rails, vers le haut
RP = v(0, 0.050, -0.600)
N = v(0, -R[2], R[1])


def rail(t, x=0.0, d=0.0):
    p = RP + R * t + N * d
    return v(x, p[1], p[2])


patin(P, [(-0.430, 0.045, -0.040), (0.430, 0.045, -0.040)], 0.085, 0.066)
patin(P, [(-0.590, 0.045, -2.200), (0.590, 0.045, -2.200)], 0.085, 0.066)
for s in (-1, 1):
    caisson(P, [(s * 0.400, 0.070, -0.060), (s * 0.500, 0.070, -2.190)], 0.050, 0.075)
    cintre(P, [rail(0.0, s * 0.395), rail(2.160, s * 0.395)], 0.0440, bouts=(None, "plat"), n=22)
    P("fixe", cylindre(rail(2.155, s * 0.395), rail(2.168, s * 0.395), 0.0400, 20), "laque", dens=0.7)
    caisson(P, [(s * 0.510, 0.080, -2.190), (s * 0.475, 0.500, -2.140), (s * 0.455, 0.900, -2.110), (s * 0.445, 1.390, -2.080)], 0.080, 0.058, haut=X)
    P("fixe", boulon((s * 0.480, 1.360, -2.085), (s, 0, 0), 0.0150, 0.009), "acier", dens=0.6)
    broche(P, (s * 0.500, 0.540, -2.135), (s, 0.03, 0), 0.210)
    P("fixe", cylindre(rail(0.330, s * 0.330, -0.030), rail(1.980, s * 0.330, -0.030), 0.0130, 14), "chrome")
    for t in (0.330, 1.950):
        P("fixe", pave(rail(t, s * 0.345, -0.030), (0.090, 0.060, 0.050), X, R, r=0.01), "noir", dens=0.7)
    P("fixe", cylindre(rail(0.360, s * 0.330, -0.030), rail(0.480, s * 0.330, -0.030), 0.0280, 18, 0.004), "noir")
    P("fixe", cylindre(rail(0.480, s * 0.330, -0.030), rail(0.510, s * 0.330, -0.030), 0.0250, 18, 0.004), "caoutchouc", dens=0.7)
    cintre(P, [rail(0.420, s * 0.330, -0.040), rail(0.420, s * 0.300, -0.110)], 0.0110, n=10)
    # supports du plateau
    caisson(P, [(s * 0.290, 0.075, -0.040), (s * 0.290, 0.640, -0.150)], 0.050, 0.050, haut=X)
    caisson(P, [(s * 0.300, 0.250, -0.520), (s * 0.380, 0.110, -0.640)], 0.050, 0.060)
caisson(P, [(-0.445, 1.250, -2.105), (0.445, 1.250, -2.105)], 0.050, 0.080)
caisson(P, [(-0.500, 0.070, -2.140), (0.500, 0.070, -2.140)], 0.050, 0.060)
caisson(P, [(-0.390, 0.095, -0.640), (0.390, 0.095, -0.640)], 0.050, 0.070)

# ---------- plateau des pieds, relevé vers l'avant ----------
F0, F1 = v(0, 0.265, -0.545), v(0, 0.720, -0.215)
e = unit(F1 - F0)
nf = unit(v(0, -e[2], e[1])) * -1
nf = nf if nf[1] > 0 else -nf
L = float(np.linalg.norm(F1 - F0))
c = contour([(-0.330, 0), (0.330, 0), (0.400, 0.140), (0.400, L - 0.090), (0.330, L), (-0.330, L), (-0.400, L - 0.090), (-0.400, 0.140)], 0.04, 4)
P("fixe", plaque(c, 0.026, F0 - nf * 0.013, X, e), "caoutchouc")
for i in range(12):
    P("fixe", pave(F0 + e * (0.045 + i * 0.043) + nf * 0.0006, (0.640, 0.003, 0.009), X, nf, r=0.001), "laque", dens=0.3)
for s in (-1, 1):
    caisson(P, [F0 + v(s * 0.300, 0, 0) - nf * 0.050 - e * 0.020, F1 + v(s * 0.300, 0, 0) - nf * 0.050 - e * 0.030], 0.045, 0.045)
for t in (0.120, 0.430):
    caisson(P, [F0 + e * t - nf * 0.050 + v(-0.300, 0, 0), F0 + e * t - nf * 0.050 + v(0.300, 0, 0)], 0.040, 0.040)
cintre(P, [F1 + v(-0.330, 0.004, 0.006), F1 + v(0.330, 0.004, 0.006)], 0.0160, bouts=("dome", "dome"), n=12)

# ---------- chariot : dossier, épaulières, poignées, disques ----------
o = v(0, 0.860, -1.470)
dd = unit(v(0, 0.460, -0.480))
k = contour([(-0.185, 0), (0.185, 0), (0.200, 0.080), (0.185, 0.640), (-0.185, 0.640), (-0.200, 0.080)], [0.04, 0.04, 0.05, 0.05, 0.05, 0.05], 5)
dn = dossier(P, k, o, dd, ep=0.065, groupe="chariot")
P("chariot", coussin(contour([(-0.115, 0), (0.115, 0), (0.100, 0.190), (-0.100, 0.190)], 0.03, 4), 0.060, o + dd * 0.665 - dn * 0.040, X, dd, 0.012), "sellerie", lisse=60)
for s in (-1, 1):
    caisson(P, [o + dd * 0.020 - dn * 0.100 + v(s * 0.130, 0, 0), o + dd * 0.860 - dn * 0.100 + v(s * 0.130, 0, 0)], 0.050, 0.055, "chariot", haut=X)
    # épaulière : coussin épais, à angle droit du dossier, face d'appui vers le bas
    g = o + dd * 0.790 + v(s * 0.165, 0, 0)
    P("chariot", coussin(contour([(-0.052, -0.030), (0.052, -0.030), (0.052, 0.235), (-0.052, 0.235)], 0.03, 4), 0.085, g + dd * 0.085, X, dn * 1.0, 0.012) if False else coussin(contour([(-0.052, -0.030), (0.052, -0.030), (0.052, 0.235), (-0.052, 0.235)], 0.03, 4), 0.085, g + dd * 0.085, X * np.array(-1), dn, 0.012), "sellerie", lisse=60)
    P("chariot", pave(g + dd * 0.095 + dn * 0.090, (0.080, 0.220, 0.016), X, dn, r=0.006), "laque", dens=0.6)
    cintre(P, [o + dd * 0.860 - dn * 0.090 + v(s * 0.130, 0, 0), g + dd * 0.125 - dn * 0.060, g + dd * 0.125 + dn * 0.030, g + dd * 0.110 + dn * 0.120], 0.0200, "chariot", n=14)
    # poignée latérale
    a = v(s * 0.330, 1.330, -1.870)
    cintre(P, [o + dd * 0.560 - dn * 0.095 + v(s * 0.140, 0, 0), a + v(-s * 0.060, -0.040, 0.0), a, a + v(0, 0.080, 0.010)], 0.0150, "chariot", n=12)
    manche(P, a + v(0, 0.060, 0.008), a + v(0, 0.260, 0.032), 0.0175, "chariot")
    for t in (1.230, 1.620):  # douilles
        P("chariot", cylindre(rail(t - 0.055, s * 0.330, -0.030), rail(t + 0.055, s * 0.330, -0.030), 0.0270, 18, 0.004), "noir")
        caisson(P, [rail(t, s * 0.330, 0.000), rail(t, s * 0.130, 0.000)], 0.050, 0.045, "chariot")
    caisson(P, [rail(1.460, s * 0.130, -0.070), rail(1.460, s * 0.470, -0.070)], 0.070, 0.070, "chariot")
    m = rail(1.460, s * 0.480, -0.070)
    broche(P, m, (s, 0, 0), 0.300, "chariot")
    charge(P, m, (s, 0, 0), 2, 0.200, "chariot")

INFOS = {
    "chariot": {"cables": [], "course": 0.80, "dir": arr(-R), "prise": [[0.330, 1.430, -1.858], [0.330, 1.560, -1.842]]},
    "sol": [-1.0, -2.50, 1.0, 0.30],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("chariot",))
