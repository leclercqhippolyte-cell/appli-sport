"""Presse à cuisses à 45° (d'après la Matrix Magnum MG-PL70), modélisé dans Blender.

    python tools/machines/leg_press_45.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur les images du catalogue Matrix, ramenées aux dimensions du constructeur. Repère : origine au sol, sous la barre d'appui arrière,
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

M = Machine("presse-45")
P = M.pose

# ---------- châssis ----------
R = unit(v(0, 0.884, 0.669))  # direction des rails
RP = v(0, 0.060, 1.015)


def rail(y, x=0.0, d=0.0):
    """Point du rail à la hauteur y, décalé de d vers le haut, à angle droit."""
    n = v(0, R[2], -R[1])
    p = RP + R * ((y - RP[1]) / R[1]) + n * d
    return v(x, p[1], p[2])


patin(P, [(-0.395, 0.045, 0.0), (0.395, 0.045, 0.0)], 0.090, 0.066)
patin(P, [(-0.580, 0.045, 2.190), (0.580, 0.045, 2.190)], 0.090, 0.066)
for s in (-1, 1):
    caisson(P, [(s * 0.325, 0.070, 0.030), (s * 0.480, 0.070, 2.180)], 0.058, 0.070)
    caisson(P, [rail(0.070, s * 0.335), rail(1.270, s * 0.335)], 0.075, 0.095, haut=X)
    caisson(P, [(s * 0.500, 0.075, 2.190), (s * 0.490, 0.700, 2.120), (s * 0.440, 1.310, 1.990)], 0.080, 0.075, haut=X)
    caisson(P, [(s * 0.335, 1.240, 1.910), (s * 0.440, 1.240, 2.000)], 0.050, 0.070)
    P("fixe", cylindre(rail(0.190, s * 0.415, 0.010), rail(1.200, s * 0.415, 0.010), 0.0125, 14), "chrome")
    P("fixe", cylindre(rail(0.190, s * 0.385, -0.045), rail(1.200, s * 0.385, -0.045), 0.0125, 14), "chrome")
    for y in (0.170, 1.200):
        caisson(P, [rail(y, s * 0.350), rail(y, s * 0.430)], 0.040, 0.090)
    for y in (0.420, 0.620, 0.820):  # crans de sécurité
        a = rail(y, 0, 0.0)
        P("fixe", plaque(contour([(-0.030, -0.045), (0.050, -0.045), (0.010, 0.060)], 0.006, 2), 0.010, (s * 0.440, a[1], a[2]), R, v(0, R[2], -R[1])), "acier", dens=0.7)
    # butée réglable et poignée de verrouillage, à portée de main
    P("fixe", pave(rail(0.470, s * 0.300, 0.045), (0.050, 0.095, 0.050), X, R, r=0.008), "jaune", dens=0.7)
    P("fixe", cylindre(rail(0.520, s * 0.300, 0.045), rail(0.520, s * 0.240, 0.060), 0.0140, 12), "jaune", dens=0.6)
    cintre(P, [rail(0.170, s * 0.400), (s * 0.410, 0.300, 1.030), (s * 0.410, 0.365, 0.960), (s * 0.410, 0.375, 0.900)], 0.0140, mat="chrome", n=12)
    manche(P, (s * 0.410, 0.374, 0.910), (s * 0.410, 0.366, 0.760), 0.0175)
    for y, z in ((0.800, 2.110), (0.330, 2.165)):  # râteliers à disques
        broche(P, (s * 0.540, y, z), (s, 0.03, 0), 0.290)
        charge(P, (s * 0.540, y, z), (s, 0.03, 0), 3, 0.200)
P("fixe", balaye(lisse([(-0.440, 1.235, 2.020), (0, 1.285, 2.035), (0.440, 1.235, 2.020)], pas=7), rect(0.030, 0.110, 0.010), Y, ("plat", "plat")), "noir")
caisson(P, [(-0.330, 0.130, 1.045), (0.330, 0.130, 1.045)], 0.060, 0.070)

# ---------- siège et dossier inclinés ----------
caisson(P, [(0, 0.070, 0.030), (0, 0.075, 1.040)], 0.080, 0.080)
dd = unit(v(0, 0.315, -0.620))
o = v(0, 0.170, 0.640)
k = contour([(-0.225, 0), (0.225, 0), (0.235, 0.260), (0.150, 0.640), (0.130, 0.700), (-0.130, 0.700), (-0.150, 0.640), (-0.235, 0.260)], [0.05, 0.05, 0.12, 0.08, 0.03, 0.03, 0.08, 0.12], 5)
dn = dossier(P, k, o, dd, ep=0.070)
P("fixe", coussin(contour([(-0.150, 0), (0.150, 0), (0.135, 0.190), (-0.135, 0.190)], 0.035, 4), 0.080, o + dd * 0.712 - dn * 0.055, X, dd, 0.014), "sellerie", lisse=60)
caisson(P, [o + dd * 0.060 - dn * 0.105, o + dd * 0.820 - dn * 0.105], 0.070, 0.050, haut=Z)
caisson(P, [(0, 0.080, 0.045), (0, 0.300, 0.020), (0, 0.440, -0.030)], 0.060, 0.060, haut=X)
P("fixe", cylindre((0, 0.175, 0.045), (-0.080, 0.175, 0.045), 0.0110, 12), "chrome", dens=0.6)
P("fixe", tourne([(0.010, 0), (0.022, 0.004), (0.024, 0.030), (0, 0.036)], (-0.075, 0.175, 0.045), (-1, 0, 0), 16), "jaune", dens=0.7)
sd = unit(v(0, 0.100, 0.350))
P("fixe", coussin(contour([(-0.215, 0), (0.215, 0), (0.190, 0.350), (-0.190, 0.350)], [0.03, 0.03, 0.06, 0.06], 5), 0.070, v(0, 0.112, 0.655), X * np.array(-1), sd, 0.012), "sellerie", lisse=60)
caisson(P, [(0, 0.115, 0.700), (0, 0.185, 0.960)], 0.200, 0.030)

# ---------- chariot : plateau, cadre, broches ----------
C = v(0, 1.215, 1.530)
e = unit(v(0, 0.510, -0.300))
n = unit(np.cross(X, e))
n = n if n[2] < 0 else -n
c = contour([(-0.250, -0.295), (0.250, -0.295), (0.275, -0.060), (0.352, 0.090), (0.345, 0.225), (0.200, 0.290), (-0.200, 0.290), (-0.345, 0.225), (-0.352, 0.090), (-0.275, -0.060)], [0.02, 0.02, 0.04, 0.05, 0.05, 0.10, 0.10, 0.05, 0.05, 0.04], 4)
P("chariot", plaque(c, 0.034, C - n * 0.017, X, e), "caoutchouc")
for i in range(15):
    t = -0.265 + i * 0.036
    l = 0.500 if t < -0.05 else 0.660 if 0.06 < t < 0.235 else 0.580 if t < 0.10 else 0.460
    P("chariot", pave(C + e * t + n * 0.0008, (l, 0.004, 0.010), X, n, r=0.001), "laque", dens=0.3)
cintre(P, [C + e * 0.320 + n * 0.055 + v(-0.275, -0.035, 0.0), C + e * 0.320 + n * 0.040, C + e * 0.320 + n * 0.055 + v(0.275, -0.035, 0.0)], 0.0150, "chariot", "chrome", ("dome", "dome"), 14)
for s in (-1, 1):
    P("chariot", cylindre(C + e * 0.250 - n * 0.030 + v(s * 0.120, 0, 0), C + e * 0.320 + n * 0.045 + v(s * 0.120, 0, 0), 0.0100, 10), "chrome", dens=0.6)
    caisson(P, [rail(0.930, s * 0.265, 0.050), rail(1.340, s * 0.265, 0.050)], 0.055, 0.090, "chariot", haut=X)
    for y in (0.950, 1.200):  # douilles sur les tiges
        P("chariot", cylindre(rail(y - 0.050, s * 0.415, 0.010), rail(y + 0.050, s * 0.415, 0.010), 0.0270, 18, 0.004), "noir")
        caisson(P, [rail(y, s * 0.265, 0.075), rail(y, s * 0.415, 0.075), rail(y, s * 0.415, 0.030)], 0.050, 0.030, "chariot", haut=R, pas=4)
    caisson(P, [C + e * 0.150 - n * 0.040 + v(s * 0.190, 0, 0), rail(1.300, s * 0.255, 0.050)], 0.045, 0.060, "chariot")
    caisson(P, [C - e * 0.230 - n * 0.040 + v(s * 0.200, 0, 0), rail(0.960, s * 0.255, 0.050)], 0.045, 0.060, "chariot")
    broche(P, (s * 0.480, 1.165, 1.820), (s, 0, 0), 0.360, "chariot")
    charge(P, (s * 0.480, 1.165, 1.820), (s, 0, 0), 2, 0.200, "chariot")
    broche(P, (s * 0.075, 1.560, 1.880), (s, 0, 0), 0.240, "chariot")
    charge(P, (s * 0.075, 1.560, 1.880), (s, 0, 0), 1, 0.200, "chariot")
caisson(P, [(-0.470, 1.165, 1.820), (0.470, 1.165, 1.820)], 0.070, 0.070, "chariot")
caisson(P, [(0, 1.165, 1.820), (0, 1.380, 1.850), (0, 1.590, 1.880)], 0.070, 0.060, "chariot", haut=X)
caisson(P, [(-0.265, 1.330, 1.830), (0.265, 1.330, 1.830)], 0.050, 0.060, "chariot")

INFOS = {
    "chariot": {"cables": [], "course": 0.60, "dir": arr(-R)},
    "fondu": {"chariot": ["dos"]},
    "sol": [-1.05, -0.35, 1.05, 2.45],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("chariot",))
