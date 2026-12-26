"""Hip thrust à la machine (d'après la Matrix Magnum MG-PL78), modélisé dans Blender.

    python tools/machines/glute_trainer.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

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

M = Machine("hip-thrust")
P = M.pose

# ---------- châssis ----------
for s in (-1, 1):
    P("fixe", balaye(lisse([(s * 0.405, 0.055, 0.010), (s * 0.405, 0.050, -0.600), (s * 0.405, 0.060, -1.290)], pas=7), rect(0.075, 0.085, 0.024, 4), Y, ("dome", "dome")), "noir")
    for z in (-0.060, -1.230):
        P("fixe", pave((s * 0.405, 0.010, z), (0.120, 0.020, 0.085), X, Y, r=0.01), "caoutchouc", dens=0.6)
    caisson(P, [(s * 0.405, 0.090, -1.225), (s * 0.350, 0.690, -1.170)], 0.095, 0.060, haut=Z)
    gousset(P, [(-1.270, 0.085), (-1.120, 0.085), (-1.170, 0.200), (-1.240, 0.200)], s * 0.370, 0.010)
for z in (-0.100, -0.720):
    caisson(P, [(-0.400, 0.060, z), (0.400, 0.060, z)], 0.060, 0.070)
caisson(P, [(-0.385, 0.340, -1.200), (0.385, 0.340, -1.200)], 0.050, 0.060)

# ---------- appui du dos et petit siège ----------
c = contour([(-1.310, 0.640), (-1.150, 0.600), (-1.095, 0.640), (-1.095, 0.735), (-1.140, 0.785), (-1.310, 0.785)], [0.03, 0.03, 0.04, 0.05, 0.05, 0.02], 5)
P("fixe", plaque(c, 0.826, (0, 0, 0), Z, Y, ch=0.012), "sellerie", lisse=60)
P("fixe", pave((0, 0.625, -1.245), (0.700, 0.020, 0.110), X, Y, r=0.004), "laque", dens=0.6)
q = coussin(contour([(-1.130, -0.170), (-0.940, -0.150), (-0.940, 0.150), (-1.130, 0.170)], [0.05, 0.05, 0.05, 0.05], 6), 0.070, (0, 0.400, 0), Z, X, 0.006, lambda z, x: 0.55 * x * x)
P("fixe", q, "sellerie", lisse=60)
caisson(P, [(0, 0.075, -0.740), (0, 0.260, -0.900), (0, 0.395, -1.040)], 0.070, 0.070, haut=X)
caisson(P, [(0, 0.330, -0.965), (0, 0.340, -1.190)], 0.060, 0.050)
broche(P, (-0.440, 0.450, -1.190), (-1, 0.05, 0), 0.200, r=0.0200, col=0.0330)

# ---------- plateau des pieds ----------
A, B = v(0, 0.225, -0.400), v(0, 0.352, 0.180)
e = unit(B - A)
nf = v(0, e[2], -e[1])
L = float(np.linalg.norm(B - A))
P("fixe", plaque(contour([(-0.310, 0), (0.310, 0), (0.335, L * 0.5), (0.300, L), (-0.300, L), (-0.335, L * 0.5)], 0.03, 4), 0.026, A - nf * 0.013, X, e), "caoutchouc")
for i in range(12):
    P("fixe", pave(A + e * (0.045 + i * 0.046) + nf * 0.0006, (0.540, 0.003, 0.010), X, nf, r=0.001), "laque", dens=0.3)
for s in (-1, 1):
    caisson(P, [(s * 0.230, 0.075, -0.100), (s * 0.230, 0.285, -0.020)], 0.090, 0.050, haut=Z)
    caisson(P, [A + e * 0.040 - nf * 0.045 + v(s * 0.230, 0, 0), B - e * 0.040 - nf * 0.045 + v(s * 0.230, 0, 0)], 0.045, 0.040)
    caisson(P, [(s * 0.230, 0.075, -0.700), (s * 0.230, 0.200, -0.370)], 0.045, 0.045)

# ---------- montant droit et sa poignée ----------
XM = -0.440
P("fixe", cylindre((XM, 0.080, -0.505), (XM, 1.085, -0.505), 0.0400, 24, 0.004), "noir")
P("fixe", cylindre((XM, 1.083, -0.505), (XM, 1.095, -0.505), 0.0380, 22), "laque", dens=0.6)
gousset(P, [(-0.600, 0.085), (-0.410, 0.085), (-0.465, 0.220), (-0.545, 0.220)], XM, 0.012)
cintre(P, [(XM, 1.000, -0.535), (XM, 1.055, -0.560), (XM, 1.070, -0.610), (XM, 1.070, -0.640)], 0.0140, n=12)
manche(P, (XM, 1.070, -0.630), (XM, 1.070, -0.760), 0.0175)
# palier du levier, sur le montant arrière droit
caisson(P, [(-0.360, 0.640, -1.190), (-0.440, 0.720, -1.130), (-0.440, 0.900, -1.030)], 0.090, 0.050, haut=Z)
axe(P, (-0.480, 0.875, -1.020), (-0.330, 0.875, -1.020), 0.0420, "fixe")

# ---------- levier : longue barre à droite, rouleau en travers du bassin ----------
XL = -0.375
caisson(P, [(XL, 0.875, -1.020), (XL, 0.905, -0.800), (XL, 0.880, -0.650), (XL, 0.790, -0.560), (XL, 0.775, -0.400), (XL, 0.810, -0.120), (XL, 0.860, 0.090)], 0.055, 0.095, "bascule", pas=6)
broche(P, (XL - 0.030, 0.850, 0.060), (-1, 0, 0), 0.230, "bascule")
charge(P, (XL - 0.030, 0.850, 0.060), (-1, 0, 0), 1, 0.200, "bascule")
cintre(P, [(XL + 0.045, 0.750, -0.310), (XL + 0.045, 0.700, -0.310), (XL + 0.045, 0.700, -0.200), (XL + 0.045, 0.765, -0.200)], 0.0090, "bascule", "acier", n=10)
P("bascule", pave((-0.315, 0.910, -0.620), (0.070, 0.090, 0.110), X, Y, r=0.012), "noir", dens=0.8)
P("bascule", pave((-0.315, 0.975, -0.600), (0.040, 0.040, 0.060), X, Y, r=0.010), "jaune", dens=0.7)
RL = v(0, 0.900, -0.590)
P("bascule", tourne([(0.030, 0), (0.072, 0.002), (0.082, 0.016), (0.084, 0.310), (0.082, 0.604), (0.072, 0.618), (0.030, 0.620)], RL + v(-0.280, 0, 0), X, 32), "sellerie", lisse=60)
P("bascule", cylindre(RL + v(0.336, 0, 0), RL + v(0.356, 0, 0), 0.0450, 24), "noir")
P("bascule", boulon(RL + v(0.356, 0, 0), X, 0.0150, 0.008), "acier", dens=0.6)
P("bascule", balaye(lisse([(0.348, 0.900, -0.590), (0.348, 0.960, -0.605), (0.348, 1.020, -0.590)], pas=6), rect(0.016, 0.060, 0.006), Z, ("plat", "plat")), "noir")
for s in (-1, 1):
    cintre(P, [(s * 0.320, 0.960, -0.600), (s * 0.330, 1.015, -0.600), (s * 0.330, 1.025, -0.560)], 0.0140, "bascule", "noir", n=12)
    manche(P, (s * 0.330, 1.022, -0.575), (s * 0.330, 1.050, -0.440), 0.0175, "bascule")

INFOS = {
    "bascule": {"pivot": [0, 0.875, -1.020], "axe": [1, 0, 0], "angle": 35, "cables": [], "prise": [[0.330, 1.030, -0.545], [0.330, 1.045, -0.465]]},
    "sol": [-0.95, -1.70, 0.80, 0.55],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("bascule",))
