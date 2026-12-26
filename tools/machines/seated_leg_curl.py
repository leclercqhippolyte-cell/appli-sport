"""Leg curl assis des salles Basic-Fit (Matrix Aura G3-S72), modélisé dans Blender.

    python tools/machines/seated_leg_curl.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur l'image officielle de la machine, dont l'angle de prise de vue a été retrouvé à partir de
la tour de charge ; châssis commun avec la leg extension (jambes.py). Demande le module bpy (pip install bpy) et Pillow.
"""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atelier import Machine, arrondi, balaye, boulon, contour, coussin, cylindre, lisse, plaque, poulie, rect, tourne, tube, unit, v  # noqa: E402
from jambes import KY, KZ, XC, X, Y, Z, chassis  # noqa: E402
from tour import EC  # noqa: E402

M = Machine("leg-curl-assis")
P = M.pose
tour, YA, NA = chassis(M)
loc = tour.loc

# ---------- bloc de l'axe : caisson, arceau de protection, secteur de réglage ----------
P("fixe", plaque(contour([(0.760, 0.960), (0.720, 0.430), (0.950, 0.420), (1.180, 0.640), (1.170, 0.985)], [0.03, 0.03, 0.10, 0.08, 0.03], 5), 0.070, (XC - 0.120, 0, 0), Z, Y, ch=0.004), "laque")
P("fixe", cylindre((XC - 0.160, KY, KZ), (XC - 0.020, KY, KZ), 0.040, 20), "noir")
ar = [loc(-EC, 1.045, 0.010), (XC - 0.170, 1.035, 1.020), (XC - 0.130, 1.000, 1.180), (XC - 0.120, 0.920, 1.262), (XC - 0.120, 0.800, 1.280), (XC - 0.120, 0.560, 1.265), (XC - 0.110, 0.470, 1.150), (XC - 0.080, 0.450, 0.980)]
P("fixe", tube(lisse(ar, pas=8), 0.0270, 14, (None, None)), "orange")
P("fixe", plaque(contour([(0.880, 0.930), (0.930, 0.700), (1.090, 0.700), (1.150, 0.915), (1.030, 0.965)], [0.03, 0.03, 0.03, 0.03, 0.05], 5), 0.012, (XC - 0.060, 0, 0), Z, Y), "laque")
bande = [(KZ + r * math.cos(a), KY + r * math.sin(a)) for r, A in ((0.235, np.radians(np.linspace(48, 108, 9))), (0.195, np.radians(np.linspace(108, 48, 9)))) for a in A]
P("fixe", plaque(contour(bande, 0.006, 2), 0.004, (XC - 0.050, 0, 0), Z, Y), "chrome")
for a in np.radians((54, 66, 78, 90, 102)):
    q = v(XC - 0.049, KY + 0.215 * math.sin(a), KZ + 0.215 * math.cos(a))
    P("fixe", cylindre(q, q + v(0.003, 0, 0), 0.0100, 10), "laque", dens=0.4)
P("fixe", poulie((XC - 0.045, 0.958, 0.840), X, 0.058, 0.026, 22), "laque")
P("fixe", boulon((XC - 0.030, 0.958, 0.840), X, 0.012, 0.007, 10), "acier", dens=0.6)
P("fixe", tube([loc(-0.040, YA - 0.020, -NA + 0.030), (XC - 0.045, 1.010, 0.815)], 0.0040, 6), "caoutchouc", dens=0.3)

# ---------- appui de cuisses réglable : tube cintré du châssis, bielle percée, barre et poignées ----------
XB = XC + 0.040
arc = [(-0.120, 0.450, 0.780), (-0.300, 0.500, 0.810), (XB - 0.030, 0.570, 0.860), (XB - 0.040, 0.650, 0.900), (XB - 0.040, 0.730, 0.895), (XB - 0.040, 0.790, 0.850), (XB - 0.030, 0.815, 0.780)]
P("fixe", tube(lisse(arc, pas=8), 0.0250, 14, (None, "dome")), "noir")
bielle = contour([(0.815, 0.745), (0.885, 0.745), (0.895, 0.860), (0.880, 0.960), (0.840, 1.070), (0.770, 1.055), (0.800, 0.950), (0.825, 0.860)], [0.034, 0.034, 0.15, 0.15, 0.036, 0.036, 0.15, 0.15], 5)
P("fixe", plaque(bielle, 0.010, (XB, 0, 0), Z, Y), "chrome")
for y, z in ((0.780, 0.850), (0.835, 0.858), (0.955, 0.848), (0.985, 0.838), (1.012, 0.828), (1.038, 0.812)):
    P("fixe", cylindre((XB + 0.004, y, z), (XB + 0.0065, y, z), 0.0080, 10), "laque", dens=0.4)
YB, ZB = 0.915, 0.870  # 5 cm plus haut que sur l'image, pour les cuisses du personnage
P("fixe", cylindre((XB - 0.010, YB, ZB), (0.215, YB, ZB), 0.0250, 18), "noir")
P("fixe", cylindre((XB + 0.045, YB + 0.004, ZB - 0.010), (XB + 0.045, YB + 0.020, ZB + 0.195), 0.0380, 20), "noir")
P("fixe", tourne([(0.012, 0), (0.028, 0.010), (0.029, 0.022), (0.020, 0.030), (0, 0.031)], (XB - 0.006, YB + 0.010, ZB), (-1, 0, 0), 16), "jaune")
P("fixe", coussin(contour([(-0.200, 0.800), (0.200, 0.800), (0.200, 0.965), (-0.200, 0.965)], 0.030, 5), 0.055, (0, 0.807, 0), X, (0, 0, 1), 0.006), "sellerie", lisse=60)
P("fixe", plaque(contour([(-0.180, 0.815), (0.180, 0.815), (0.180, 0.950), (-0.180, 0.950)], 0.02, 4), 0.010, (0, 0.873, 0), X, Z), "laque", dens=0.5)
for s in (-1, 1):
    a, b = v(s * 0.105, YB + 0.018, ZB + 0.006), v(s * 0.105, 1.043, ZB + 0.062)
    d, H = unit(b - a), np.linalg.norm(b - a)
    P("fixe", tourne([(0.012, 0), (0.0210, 0.001), (0.0210, 0.012), (0.017, 0.014)], a, d, 18), "chrome", dens=0.7)
    P("fixe", tourne([(0.017, 0.013), (0.0185, H * 0.5), (0.017, H - 0.030)], a, d, 18), "caoutchouc")
    P("fixe", tourne([(0.017, H - 0.032), (0.0205, H - 0.030), (0.0205, H - 0.004), (0.018, H), (0, H + 0.001)], a, d, 18), "chrome", dens=0.7)
    P("fixe", boulon((s * 0.130, 0.878, ZB - 0.030), Y, 0.010, 0.012, 8), "chrome", dens=0.5)

# ---------- levier mobile : bras, réglage de longueur, boudin sous les mollets ----------
XL = XC - 0.005
Q, R = v(XL, KY, KZ), v(XL, 0.600, 1.335)
P("bascule", cylindre(Q - v(0.020, 0, 0), Q + v(0.050, 0, 0), 0.0330, 18), "noir")
P("bascule", tourne([(0.022, 0), (0.030, 0.006), (0.031, 0.018), (0.024, 0.025), (0, 0.026)], Q + v(0.048, 0, 0), X, 20), "jaune")
P("bascule", balaye([Q, R], rect(0.056, 0.030, 0.006, 2), X), "noir")
rg = v(XC - 0.040, KY + 0.215 * math.sin(math.radians(60)), KZ + 0.215 * math.cos(math.radians(60)))
P("bascule", balaye([Q + v(-0.030, 0, 0), rg], rect(0.050, 0.012, 0.004, 2), X), "noir", dens=0.7)
P("bascule", tourne([(0.010, 0), (0.012, 0.012), (0.028, 0.018), (0.029, 0.030), (0.020, 0.036), (0, 0.037)], rg, X, 18), "jaune")
dq = R + v(-0.020, 0.010, 0.050)
P("bascule", tourne([(0, 0), (0.078, 0), (0.080, 0.003), (0.080, 0.009), (0.078, 0.012), (0, 0.012)], dq, X, 28), "chrome")
for a in np.radians(np.arange(150, 361, 30)):
    q = dq + v(0.012, 0.062 * math.sin(a), 0.062 * math.cos(a))
    P("bascule", cylindre(q, q + v(0.003, 0, 0), 0.0070, 8), "laque", dens=0.4)
P("bascule", plaque(contour([(-0.045, -0.040), (0.060, -0.040), (0.060, 0.045), (-0.045, 0.045)], 0.030, 5), 0.034, R + v(0.012, 0.004, 0.020), Z, Y), "noir")
P("bascule", tourne([(0.010, 0), (0.012, 0.012), (0.028, 0.018), (0.029, 0.030), (0.020, 0.036), (0, 0.037)], dq + v(0.014, 0.058, 0.020), X, 18), "jaune")
P("bascule", boulon(R + v(0.030, 0, 0), X, 0.016, 0.010, 12), "chrome", dens=0.6)
RY, RZ = 0.548, 1.292
P("bascule", balaye([R + v(0.030, 0, 0), (XL + 0.045, RY, RZ)], rect(0.075, 0.026, 0.010, 2), X), "noir")
P("bascule", cylindre((XL + 0.030, RY, RZ), (-0.225, RY, RZ), 0.029, 14), "noir")
P("bascule", tourne([(0, 0), (0.060, 0), (0.074, 0.014), (0.076, 0.040), (0.076, 0.440), (0.074, 0.466), (0.060, 0.480), (0.046, 0.481), (0.046, 0.478), (0, 0.478)], (-0.240, RY, RZ), X, 28), "sellerie", lisse=50)

arr = lambda p: np.round(p, 4).tolist()  # noqa: E731
INFOS = {
    "bascule": {"pivot": [0, KY, KZ], "axe": [1, 0, 0], "angle": 85, "cables": []},
    "poignee": [arr((0.105, 0.963, ZB + 0.026)), arr((0.105, 1.013, ZB + 0.048))],
    "pile": {"cable": arr(tour.loc(0, tour.yt + 0.044, -0.129)), "haut": arr(tour.loc(0, YA, -0.129)), "course": 0.36},
    "fondu": {"tour": ["cote", [-1, 0, 0]], "pile": ["cote", [-1, 0, 0]]},
    "sol": [-1.15, -0.45, 0.50, 1.60],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "bascule"))
