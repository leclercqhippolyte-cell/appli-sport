"""Mollets assis (d'après la Matrix Magnum MG-PL77), modélisé dans Blender.

    python tools/machines/seated_calf.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur les images du catalogue Matrix, ramenées aux dimensions du constructeur. Repère : origine au sol, sous l'arrière du siège,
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

M = Machine("mollets-assis")
P = M.pose

# ---------- socle ----------
for z, h in ((0.050, 0.185), (1.350, 0.360)):
    P("fixe", cylindre((-h, 0.085, z), (h, 0.085, z), 0.0480, 26, 0.004), "noir")
    for s in (-1, 1):
        P("fixe", cylindre((s * h, 0.085, z), (s * (h + 0.008), 0.085, z), 0.0460, 24), "laque", dens=0.7)
        P("fixe", tourne([(0.062, 0), (0.066, 0.004), (0.060, 0.026), (0.046, 0.050), (0, 0.052)], (s * (h - 0.060), 0, z), Y, 22), "caoutchouc")
cintre(P, [(0, 0.090, 0.060), (0, 0.160, 0.140), (0, 0.270, 0.205), (0, 0.440, 0.235)], 0.0480, n=24)
cintre(P, [(0, 0.150, 0.150), (0, 0.120, 0.330), (0, 0.112, 0.560), (0, 0.125, 0.760), (0, 0.100, 1.340)], 0.0440, n=22)
P("fixe", pave((0, 0.435, 0.235), (0.105, 0.030, 0.100), X, Y, r=0.01), "noir")
for x in (-0.056, 0.056):
    gousset(P, [(0.185, 0.420), (0.290, 0.420), (0.290, 0.500), (0.260, 0.535), (0.215, 0.535), (0.185, 0.500)], x, 0.010, r=0.02)
    P("fixe", boulon((x, 0.490, 0.238), (np.sign(x), 0, 0), 0.0170, 0.010), "chrome", dens=0.7)
P("fixe", cylindre((0, 0.110, 1.200), (0, 0.330, 1.190), 0.0400, 22, 0.004), "noir")
P("fixe", cylindre((0, 0.328, 1.190), (0, 0.342, 1.190), 0.0380, 20), "caoutchouc", dens=0.6)
# repose-pieds
c = contour([(-0.280, -0.075), (0.280, -0.075), (0.280, 0.075), (-0.280, 0.075)], 0.03, 5)
d = unit(v(0, 0.030, 0.150))
P("fixe", plaque(c, 0.010, (0, 0.166, 0.740), X, d), "caoutchouc")
for x in (-0.170, 0, 0.170):
    P("fixe", boulon(v(x, 0.171, 0.740), v(0, d[2], -d[1]), 0.0100, 0.004), "acier", dens=0.6)
P("fixe", pave((0, 0.145, 0.740), (0.080, 0.040, 0.100), X, Y, r=0.006), "noir", dens=0.7)
# béquille : elle soutient la barre au repos
P("fixe", pave((-0.075, 0.150, 0.880), (0.050, 0.060, 0.080), X, Y, r=0.01), "noir", dens=0.7)
cintre(P, [(-0.095, 0.150, 0.880), (-0.098, 0.330, 0.895), (-0.100, 0.520, 0.870), (-0.102, 0.700, 0.850)], 0.0170, n=14)
manche(P, (-0.102, 0.690, 0.851), (-0.104, 0.900, 0.835), 0.0190)

# ---------- barre oscillante : siège, appui des cuisses, disques ----------
cintre(P, [(0, 0.500, -0.010), (0, 0.502, 0.240), (0, 0.512, 0.560), (0, 0.535, 0.780), (0, 0.620, 0.960), (0, 0.715, 1.170)], 0.0460, "bascule", bouts=("plat", "plat"), n=24)
P("bascule", cylindre((0, 0.500, -0.022), (0, 0.500, -0.008), 0.0440, 22), "laque", dens=0.7)
P("bascule", pave((0, 0.552, 0.180), (0.090, 0.024, 0.240), X, Y, r=0.006), "noir", dens=0.7)
q = coussin(contour([(0.0, -0.115), (0.360, -0.140), (0.360, 0.140), (0.0, 0.115)], [0.045, 0.06, 0.06, 0.045], 6), 0.062, (0, 0.562, 0), Z, X, 0.008)
P("bascule", q, "sellerie", lisse=60)
caisson(P, [(0, 0.420, 0.620), (0, 0.700, 0.620)], 0.066, 0.066, "bascule", haut=X)
P("bascule", cylindre((0, 0.690, 0.620), (0, 0.955, 0.620), 0.0170, 16), "chrome")
P("bascule", cylindre((0, 0.655, 0.590), (0, 0.655, 0.555), 0.0110, 12), "chrome", dens=0.6)
P("bascule", tourne([(0.010, 0), (0.022, 0.004), (0.025, 0.026), (0, 0.032)], (0, 0.655, 0.560), (0, 0, -1), 16), "jaune", dens=0.7)
P("bascule", cylindre((-0.060, 0.822, 0.612), (0.060, 0.822, 0.612), 0.0300, 20), "chrome")
for s in (-1, 1):
    P("bascule", tourne([(0.030, 0), (0.060, 0.002), (0.068, 0.014), (0.069, 0.140), (0.068, 0.256), (0.060, 0.268), (0.030, 0.270)], (s * 0.045, 0.822, 0.612), (s, 0, 0), 30), "sellerie", lisse=60)
    P("bascule", tourne([(0.034, 0), (0.030, 0.006), (0, 0.007)], (s * 0.314, 0.822, 0.612), (s, 0, 0), 22), "laque", dens=0.6)
    P("bascule", cylindre((0, 0.955, 0.620), (s * 0.090, 0.955, 0.620), 0.0150, 14), "chrome")
    manche(P, (s * 0.070, 0.955, 0.620), (s * 0.190, 0.955, 0.620), 0.0185, "bascule")
    broche(P, (s * 0.060, 0.715, 1.170), (s, 0, 0), 0.330, "bascule")
    charge(P, (s * 0.140, 0.715, 1.170), (s, 0, 0), 2, 0.200, "bascule")

INFOS = {
    "bascule": {"pivot": [0, 0.490, 0.238], "axe": [1, 0, 0], "angle": -10, "cables": [], "prise": [[0.105, 0.955, 0.620], [0.175, 0.955, 0.620]]},
    "sol": [-0.70, -0.40, 0.70, 1.70],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("bascule",))
