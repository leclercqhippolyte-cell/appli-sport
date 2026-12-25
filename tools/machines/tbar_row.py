"""Rowing barre en T (d'après la Matrix Magnum MG-PL35), modélisé dans Blender.

    python tools/machines/tbar_row.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur les images du catalogue Matrix, ramenées aux dimensions du constructeur. Repère : origine au sol, au milieu de la barre,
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

M = Machine("barre-t")
P = M.pose

# ---------- base : patins cintrés, traverse avant, plateaux des pieds ----------
for s in (-1, 1):
    patin(P, [(s * 0.170, 0.045, -1.060), (s * 0.172, 0.045, -0.700), (s * 0.195, 0.048, -0.350), (s * 0.250, 0.050, 0.030), (s * 0.350, 0.048, 0.430), (s * 0.480, 0.042, 0.750)], 0.110, 0.062)
    P("fixe", plaque(contour([(0.480, 0.082), (0.480, 0.265), (0.600, 0.282), (0.600, 0.082)], 0.005, 2), 0.070, (s * 0.235, 0, 0), Z, Y), "noir")
    P("fixe", plaque(contour([(0.170, 0.230), (0.480, 0.255), (0.480, 0.090), (0.440, 0.085)], 0.005, 2), 0.010, (s * 0.235, 0, 0), Z, Y), "noir")
    k = contour([(0.155, 0.040), (0.382, 0.040), (0.420, 0.420), (0.475, 0.600), (0.155, 0.600)], [0.03, 0.03, 0.2, 0.03, 0.03], 5) * [s, 1]
    k = k if s < 0 else k[::-1]
    e1, e2 = unit(v(1, s * 0.055, 0)), unit(v(0, 0.095, 1))
    P("fixe", plaque(k, 0.012, (0, 0.226, 0), e1, e2), "caoutchouc")
    for x, z in ((0.200, 0.115), (0.320, 0.115), (0.200, 0.560), (0.320, 0.560)):
        P("fixe", boulon(v(0, 0.2325, 0) + e1 * s * x + e2 * z, np.cross(e2, e1), 0.0075, 0.003), "chrome", dens=0.4)
    # pied de l'axe arrière
    gousset(P, [(-1.010, 0.075), (-0.855, 0.075), (-0.900, 0.265), (-0.935, 0.290), (-0.970, 0.265)], s * 0.140, 0.012, r=0.02)
    P("fixe", cylindre((s * 0.455, 0.075, 0.640), (s * 0.455, 0.120, 0.640), 0.0075, 8), "noir", dens=0.5)
    P("fixe", tube(lisse([(s * 0.455, 0.118, 0.640), (s * 0.462, 0.130, 0.660), (s * 0.480, 0.130, 0.700), (s * 0.487, 0.075, 0.715)], pas=8), 0.0075, 8), "noir", dens=0.5)
caisson(P, [(-0.380, 0.055, 0.540), (0.380, 0.055, 0.540)], 0.080, 0.058)
P("fixe", pave((0, 0.055, 0.590), (0.250, 0.075, 0.030), r=0.01), "noir")
P("fixe", pave((0, 0.170, -0.950), (0.270, 0.110, 0.008), r=0.01), "noir")
P("fixe", pave((0, 0.355, -1.010), (0.165, 0.100, 0.006), X, unit(v(0, 0.8, -0.6)), r=0.012), "laque", dens=0.7)

# ---------- levier : axe arrière, barre, mât et ses prises, manchon des disques ----------
PV = v(0, 0.255, -0.935)
axe(P, PV - v(0.130, 0, 0), PV + v(0.130, 0, 0), 0.0350, "bascule")
P("bascule", plaque(contour([(-0.105, 0.010), (0.105, 0.010), (0.030, 0.190), (-0.030, 0.190)], 0.01, 3), 0.008, PV, X, unit(v(0, 0.045, 1))), "noir")
caisson(P, [PV + v(0, 0, 0.020), (0, 0.330, 0.690)], 0.056, 0.060, "bascule", bouts=(None, "plat"))
S0, S1 = v(0, 0.330, 0.690), v(0, 0.347, 1.075)
P("bascule", tourne([(0.030, -0.110), (0.0400, -0.106), (0.0400, 0.018), (0.034, 0.024), (0.0245, 0.025)], S0, S1 - S0, 22), "noir")
P("bascule", tourne([(0.0245, 0.020), (0.0245, 0.372), (0.021, 0.380), (0, 0.381)], S0, S1 - S0, 20), "chrome")
for i in range(2):
    disque(P, S0 + unit(S1 - S0) * (0.048 + i * 0.044), S1 - S0, 0.200, 0.042, "bascule")
caisson(P, [(0, 0.082, 0.665), (0, 0.522, 0.632)], 0.100, 0.044, "bascule", haut=Z)
P("bascule", plaque(contour([(-0.158, 0.545), (0.158, 0.545), (0.158, 0.500), (0.050, 0.395), (-0.050, 0.395), (-0.158, 0.500)], [0.004, 0.004, 0.02, 0.02, 0.02, 0.02], 3), 0.012, (0, 0, 0.650), X, Y), "noir")
P("bascule", pave((0, 0.522, 0.632), (0.318, 0.042, 0.048), r=0.008), "noir")
for s in (-1, 1):
    cintre(P, [(s * 0.140, 0.522, 0.632), (s * 0.185, 0.521, 0.630), (s * 0.235, 0.519, 0.612)], 0.0145, "bascule", n=12)
    manche(P, (s * 0.225, 0.519, 0.616), (s * 0.465, 0.514, 0.528), 0.0175, "bascule")
    P("bascule", cylindre((s * 0.080, 0.518, 0.632), (s * 0.092, 0.512, 0.592), 0.0145, 12), "noir", dens=0.6)
    manche(P, (s * 0.090, 0.513, 0.600), (s * 0.132, 0.492, 0.460), 0.0175, "bascule")
    P("bascule", boulon((s * 0.070, 0.522, 0.657), Z, 0.0120, 0.005), "acier", dens=0.5)
P("bascule", tube(lisse([(0, 0.450, 0.618), (0, 0.448, 0.588), (0, 0.415, 0.568), (0, 0.382, 0.590), (0, 0.378, 0.622)], pas=9), 0.0065, 8), "chrome", dens=0.6)
P("bascule", pave((0.034, 0.375, 0.400), (0.008, 0.032, 0.185), r=0.008), "chrome", dens=0.7)

INFOS = {
    "bascule": {"pivot": arr(PV), "axe": [-1, 0, 0], "angle": 19, "cables": [], "prise": [[0.096, 0.510, 0.580], [0.123, 0.497, 0.490]]},
    "fondu": {},
    "sol": [-0.75, -1.25, 0.75, 1.25],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("bascule",))
