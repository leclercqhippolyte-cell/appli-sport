"""Développé incliné à la machine (d'après la Matrix Magnum MG-PL14), modélisé dans Blender.

    python tools/machines/incline_press.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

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

M = Machine("developpe-incline")
P = M.pose

BI = math.radians(15)  # biais des axes : les poignées se rapprochent en montant
# ---------- châssis ----------
patin(P, [(-0.690, 0.045, 0.0), (0.690, 0.045, 0.0)], 0.085, 0.066)
caisson(P, [(-0.360, 0.060, 0.080), (0.360, 0.060, 0.080)], 0.070, 0.060)
patin(P, [(-0.480, 0.045, 1.378), (0.480, 0.045, 1.378)], 0.090, 0.066)
caisson(P, [(0, 0.095, 1.360), (0, 0.440, 0.260)], 0.080, 0.125)
for x in (-0.050, 0.050):
    gousset(P, [(1.300, 0.060), (1.460, 0.060), (1.460, 0.190), (1.390, 0.210), (1.300, 0.170)], x, 0.012, r=0.02)
    P("fixe", boulon((x * 1.12, 0.125, 1.410), (np.sign(x), 0, 0), 0.0150, 0.009), "acier", dens=0.6)
for s in (-1, 1):
    caisson(P, [(s * 0.385, 0.075, 0.030), (s * 0.420, 0.900, 0.200), (s * 0.440, 1.010, 0.255), (s * 0.480, 1.240, 0.265)], 0.095, 0.055, haut=X)
    # butées qui portent les bras au repos
    cintre(P, [(s * 0.400, 0.430, 0.110), (s * 0.360, 0.530, 0.330), (s * 0.310, 0.640, 0.560), (s * 0.290, 0.720, 0.660), (s * 0.290, 0.810, 0.690), (s * 0.310, 0.930, 0.690)], 0.0320)
    P("fixe", cylindre((s * 0.310, 0.925, 0.690), (s * 0.311, 0.965, 0.690), 0.0360, 20, 0.004), "caoutchouc", dens=0.7)
    for y, z in ((0.780, 0.170), (0.320, 0.075)):
        broche(P, (s * 0.440, y, z), (s, 0.04, -0.10), 0.240)
    # palier du bras
    c0 = v(s * 0.480, 1.240, 0.265)
    d = v(s * math.cos(BI), 0, math.sin(BI))
    P("fixe", balaye([c0 - d * 0.075, c0 + d * 0.095], rect(0.090, 0.090, 0.030, 4), Y, ("dome", "dome")), "noir")
    P("fixe", boulon(c0 + v(0, 0, 0.046), Z, 0.0160, 0.010), "acier", dens=0.6)
caisson(P, [(-0.330, 0.520, 0.310), (0.330, 0.520, 0.310)], 0.060, 0.070)
caisson(P, [(-0.440, 1.080, 0.245), (0.440, 1.080, 0.245)], 0.050, 0.075)

# ---------- dossier réglable et siège ----------
o = v(0, 0.375, 1.335)
dd = unit(v(0, 0.695, -0.505))
k = contour([(-0.135, 0), (0.135, 0), (0.150, 0.250), (0.130, 0.850), (-0.130, 0.850), (-0.150, 0.250)], [0.04, 0.04, 0.10, 0.05, 0.05, 0.10], 5)
dn = dossier(P, k, o, dd, ep=0.070)
caisson(P, [o - dd * 0.420 - dn * 0.105, o + dd * 0.560 - dn * 0.105], 0.070, 0.060, haut=X)
a, b = o + dd * 0.400 - dn * 0.140, v(0, 0.440, 0.480)
u = unit(b - a)
P("fixe", cylindre(a, a + u * 0.300, 0.0190, 16), "chrome")
P("fixe", cylindre(a + u * 0.150, b, 0.0300, 20, 0.004), "noir")
P("fixe", boulon(a + v(0.040, 0, 0), X, 0.0150, 0.009), "acier", dens=0.6)
gousset(P, [(0.420, 0.400), (0.560, 0.380), (0.520, 0.500), (0.460, 0.500)], 0.036, 0.010)
gousset(P, [(0.420, 0.400), (0.560, 0.380), (0.520, 0.500), (0.460, 0.500)], -0.036, 0.010)
P("fixe", tourne([(0.010, 0), (0.024, 0.004), (0.027, 0.026), (0, 0.032)], a + u * 0.330 + v(0.034, 0.012, 0), (1, 0.4, 0), 16), "jaune", dens=0.7)
sd = unit(v(0, 0.200, 0.300))
P("fixe", coussin(contour([(-0.170, 0), (0.170, 0), (0.150, 0.350), (-0.150, 0.350)], [0.04, 0.04, 0.06, 0.06], 5), 0.062, v(0, 0.330, 1.440), X * np.array(-1), sd, 0.012), "sellerie", lisse=60)
sn = v(0, sd[2], -sd[1])
q = v(0, 0.330, 1.440) + sd * 0.200
P("fixe", cylindre(q, q - sn * 0.160, 0.0300, 20), "noir")
P("fixe", cylindre(q - sn * 0.110, q - sn * 0.370, 0.0400, 22, 0.004), "noir")
P("fixe", pave(q - sn * 0.150, (0.115, 0.080, 0.105), X, sn, r=0.02), "noir", dens=0.8)
P("fixe", pave(q - sn * 0.150 + v(0.095, 0.0, 0.010), (0.075, 0.018, 0.026), X, Y, r=0.008), "jaune", dens=0.7)
caisson(P, [q - sn * 0.180, (0, 0.130, 1.430)], 0.060, 0.080)

# ---------- bras (moitié gauche ; le droit est son symétrique) ----------
PV = v(0.480, 1.240, 0.265)
caisson(P, [PV + v(0, 0.000, 0.040), (0.470, 1.190, 0.460), (0.445, 1.110, 0.730), (0.420, 1.040, 0.920), (0.415, 0.995, 1.145)], 0.062, 0.088, "bras", pas=6)
P("bras", pave((0.415, 0.994, 1.150), (0.064, 0.090, 0.010), X, Y, r=0.02), "laque", dens=0.7)
P("bras", pave((0.415, 1.032, 1.149), (0.066, 0.006, 0.013), X, Y, r=0.002), "jaune", dens=0.6)
P("bras", pave((0.360, 0.990, 0.740), (0.060, 0.050, 0.090), X, Y, r=0.010), "caoutchouc", dens=0.7)
broche(P, (0.490, 1.105, 0.690), X, 0.260, "bras")
charge(P, (0.490, 1.105, 0.690), X, 2, 0.200, "bras")
cintre(P, [(0.395, 1.000, 1.060), (0.300, 1.005, 1.070), (0.255, 1.000, 1.095), (0.253, 0.985, 1.125)], 0.0160, "bras", n=14)
P("bras", cylindre((0.388, 1.000, 1.060), (0.374, 1.001, 1.0615), 0.0210, 16), "chrome", dens=0.7)
manche(P, (0.253, 0.990, 1.115), (0.285, 0.880, 1.265), 0.0180, "bras")

INFOS = {
    "bras": {"pivot": arr(PV), "axe": [math.cos(BI), 0, math.sin(BI)], "angle": -28, "prise": [[0.262, 0.960, 1.155], [0.278, 0.905, 1.231]]},
    "sol": [-1.0, -0.30, 1.0, 2.10],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("bras",))
