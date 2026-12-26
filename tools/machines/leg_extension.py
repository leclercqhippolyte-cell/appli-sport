"""Leg extension des salles Basic-Fit (Matrix Aura G3-S71), modélisée dans Blender.

    python tools/machines/leg_extension.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur l'image officielle de la machine, dont l'angle de prise de vue a été retrouvé à partir de
la tour de charge et des dimensions du constructeur (121,5 × 111,5 × 175 cm) ; couleurs de l'image publiée par
Basic-Fit. Le siège est tourné de 22° par rapport à la tour. Origine : au sol, sous l'arrière du dossier ; le
pratiquant regarde vers +z, la tour est à sa droite. Demande le module bpy (pip install bpy) et Pillow.
"""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atelier import Machine, balaye, boulon, contour, cylindre, lisse, plaque, rect, tourne, tube, unit, v  # noqa: E402
from jambes import KY, KZ, XC, X, Y, Z, chassis  # noqa: E402
from tour import EC  # noqa: E402

M = Machine("leg-extension")
P = M.pose
tour, YA, NA = chassis(M)
loc = tour.loc

# ---------- bloc de l'axe, à droite des genoux : caisson, secteur de réglage, arceau de protection ----------
P("fixe", plaque(contour([(0.700, 0.780), (0.700, 0.440), (0.985, 0.420), (1.085, 0.500), (1.040, 0.780)], [0.02, 0.03, 0.05, 0.08, 0.10], 5), 0.090, (XC - 0.090, 0, 0), Z, Y, ch=0.004), "laque")
P("fixe", cylindre((XC - 0.150, KY, KZ), (XC + 0.030, KY, KZ), 0.040, 20), "noir")
ar = [loc(-EC, 0.985, 0.010), (XC - 0.170, 0.968, 0.860), (XC - 0.130, 0.930, 0.980), (XC - 0.120, 0.860, 1.075), (XC - 0.120, 0.760, 1.120), (XC - 0.120, 0.640, 1.090), (XC - 0.115, 0.540, 0.990), (XC - 0.080, 0.480, 0.900)]
P("fixe", tube(lisse(ar, pas=8), 0.0270, 14, (None, None)), "orange")
rs, sec = 0.205, []
for a in np.radians(np.linspace(-35, 215, 26)):
    sec.append((KZ + 0.015 + rs * math.cos(a), KY + 0.015 + rs * math.sin(a)))
P("fixe", plaque(np.array(sec), 0.012, (XC - 0.024, 0, 0), Z, Y), "laque")
bande = [(KZ + r * math.cos(a), KY + r * math.sin(a)) for r, A in ((0.185, np.radians(np.linspace(28, 100, 9))), (0.145, np.radians(np.linspace(100, 28, 9)))) for a in A]
P("fixe", plaque(contour(bande, 0.004, 2), 0.004, (XC - 0.015, 0, 0), Z, Y), "chrome")
for a in np.radians((36, 50, 64, 78, 92)):
    P("fixe", cylindre((XC - 0.014, KY + 0.165 * math.sin(a), KZ + 0.165 * math.cos(a)), (XC - 0.011, KY + 0.165 * math.sin(a), KZ + 0.165 * math.cos(a)), 0.0095, 10), "laque", dens=0.4)
# courroie de la pile vers le bloc
P("fixe", tube([loc(-0.040, YA - 0.020, -NA + 0.030), (XC - 0.130, 0.790, 0.800)], 0.0040, 6), "caoutchouc", dens=0.3)
P("fixe", plaque(contour([(0.640, 0.780), (0.640, 0.470), (0.760, 0.470), (0.760, 0.780)], 0.015, 3), 0.180, (XC - 0.130, 0, 0), Z, Y, ch=0.004), "laque", dens=0.7)

# ---------- levier mobile : bras, contrepoids, boudin sous les tibias ----------
Q = v(XC + 0.030, KY, KZ)
B1 = v(XC + 0.030, 0.405, 1.040)
P("bascule", tourne([(0, 0), (0.030, 0), (0.034, 0.006), (0.034, 0.030), (0, 0.030)], Q - v(0.010, 0, 0), X, 20), "noir")
P("bascule", tourne([(0.022, 0), (0.030, 0.006), (0.031, 0.018), (0.024, 0.025), (0, 0.026)], Q + v(0.020, 0, 0), X, 20), "jaune")
P("bascule", cylindre(Q + v(0.004, 0.004, -0.010), Q + v(0.004, 0.012, 0.230), 0.0290, 16), "noir")
P("bascule", cylindre(Q + v(0.004, 0.012, 0.226), Q + v(0.004, 0.013, 0.262), 0.0330, 16), "caoutchouc")
P("bascule", balaye([Q + v(0, -0.004, 0), B1], rect(0.052, 0.026, 0.006, 2), X), "noir")
P("bascule", plaque(contour([(1.005, 0.440), (1.075, 0.440), (1.145, 0.348), (1.125, 0.293), (1.070, 0.298), (0.995, 0.385)], [0.03, 0.03, 0.035, 0.035, 0.035, 0.03], 5), 0.030, (XC + 0.046, 0, 0), Z, Y), "noir")
P("bascule", boulon((XC + 0.062, 0.408, 1.040), X, 0.016, 0.010, 12), "chrome", dens=0.6)
RY, RZ = 0.330, 1.090
P("bascule", cylindre((XC + 0.020, RY, RZ), (-0.225, RY, RZ), 0.029, 14), "noir")
P("bascule", tourne([(0, 0), (0.060, 0), (0.074, 0.014), (0.076, 0.040), (0.076, 0.440), (0.074, 0.466), (0.060, 0.480), (0.046, 0.481), (0.046, 0.478), (0, 0.478)], (-0.240, RY, RZ), X, 28), "sellerie", lisse=50)
# bras de réglage qui suit le secteur
rg = v(XC + 0.004, KY + 0.165 * math.sin(math.radians(50)), KZ + 0.165 * math.cos(math.radians(50)))
P("bascule", balaye([Q + v(-0.012, 0, 0), rg], rect(0.040, 0.012, 0.004, 2), X), "noir", dens=0.7)
P("bascule", tourne([(0.010, 0), (0.012, 0.012), (0.028, 0.018), (0.029, 0.030), (0.020, 0.036), (0, 0.037)], rg, X, 18), "jaune")

arr = lambda p: np.round(p, 4).tolist()  # noqa: E731
INFOS = {
    "bascule": {"pivot": [0, KY, KZ], "axe": [-1, 0, 0], "angle": 85, "cables": [], "boudin": [0, RY, RZ], "rayon": 0.076},
    "poignee": [arr((0.268, 0.545, 0.643)), arr((0.268, 0.567, 0.705))],
    "pile": {"cable": arr(tour.loc(0, tour.yt + 0.044, -0.129)), "haut": arr(tour.loc(0, YA, -0.129)), "course": 0.36},
    "fondu": {"tour": ["cote", [-1, 0, 0]], "pile": ["cote", [-1, 0, 0]]},
    "sol": [-1.15, -0.45, 0.50, 1.40],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "bascule"))
