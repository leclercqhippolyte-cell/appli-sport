"""Machine à élévations latérales des salles Basic-Fit (Matrix Aura G3-S21), modélisée dans Blender.

    python tools/machines/lateral_raise.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur l'image officielle de la machine ; châssis commun dans epaules.py. Demande le module bpy
(pip install bpy) et Pillow.
"""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atelier import Machine, balaye, boulon, contour, coussin, cylindre, lisse, plaque, rect, tourne, tube, unit, v  # noqa: E402
from epaules import ZP, chassis, contour_dossier  # noqa: E402
from pieces import X, Y, Z, arr, bouchon, dossier, manche, poutre, voute  # noqa: E402

M = Machine("elevations-laterales")
P = M.pose
tour, YA, q = chassis(M, (0.930, -0.190), (-0.070, 0.285, 0.452, 0.185, 0.175, 0.02, 0.018))

# ---------- dossier et appui-tête ----------
dossier(P, contour_dossier(0.475), (0, 0.468, -0.030), unit(v(0, 0.475, -0.058)))
dossier(P, voute(0.122, 0.112, 0.285, 0.115, 0.024), (0, 0.968, -0.104), unit(v(0, 0.281, -0.049)))
for y in (0.560, 0.820):
    P("fixe", cylindre((0, y, -0.100 - y * 0.10), (0, y + 0.008, -0.085), 0.028, 12), "noir", dens=0.5)
P("fixe", tube([(0, 0.900, -0.185), (0, 1.140, -0.200)], 0.0200, 12), "noir", dens=0.6)

# ---------- tambours des bras, portés par une traverse devant le poteau arrière ----------
# axe des bras à hauteur des épaules du personnage (1,82 m) : 17 cm au-dessus de l'image, sinon la poignée tourne dans la main
PX, PY, PZ = 0.185, 1.055, -0.300
P("fixe", tube([(0, 0.780, ZP), (0, PY, ZP)], 0.0355, 18, (None, "dome")), "noir")
poutre(P, [(0, PY - 0.045, ZP + 0.01), (0, PY - 0.045, PZ - 0.115)], 0.050, 0.080)
poutre(P, [(-0.200, PY, PZ - 0.130), (0.200, PY, PZ - 0.130)], 0.044, 0.086, bouts=("plat", "plat"))
poutre(P, [(0, PY - 0.035, PZ - 0.115), (0, PY - 0.035, -0.185)], 0.036, 0.060)
for s in (-1, 1):
    P("fixe", cylindre((s * PX, PY, PZ - 0.165), (s * PX, PY, PZ - 0.040), 0.0420, 20), "noir")
    P("fixe", tourne([(0, 0), (0.092, 0), (0.096, 0.004), (0.096, 0.026), (0.092, 0.030), (0, 0.030)], (s * 0.070, PY + 0.125, PZ - 0.150), Z, 28), "laque", dens=0.7)

# ---------- bras (gauche ; le droit est son symétrique) : tambour, tube cintré, coussin du coude, poignée ----------
C = v(PX, PY, PZ)
P("bras", tourne([(0, 0), (0.156, 0), (0.160, 0.004), (0.160, 0.052), (0.156, 0.056), (0, 0.056)], C - v(0, 0, 0.040), Z, 40), "noir")
P("bras", tourne([(0.144, 0.0), (0.160, 0.0), (0.161, 0.003), (0.159, 0.007), (0.145, 0.007), (0.144, 0.004)], C + v(0, 0, 0.0165), Z, 40), "chrome", dens=0.8)
P("bras", plaque([(0.143 * math.cos(a), 0.143 * math.sin(a)) for a in np.radians(np.arange(0, 360, 10))], 0.006, C + v(0, 0, 0.018), X, Y), "laque")
for a in np.radians((20, 80, 140, 200, 260, 320)):
    P("bras", boulon(C + v(0.152 * math.cos(a), 0.152 * math.sin(a), 0.023), Z, 0.0060, 0.003), "acier", dens=0.4)
RB = 0.0255
E = v(0.385, 0.935, 0.440)
t = lisse([(0.187, 0.960, -0.335), (0.232, 0.845, -0.335), (0.315, 0.750, -0.300), (0.375, 0.705, -0.215), (0.393, 0.722, -0.110), (0.392, 0.790, 0.060), (0.388, 0.862, 0.248), E], pas=7)
P("bras", tube(t, RB, 16, (None, None)), "noir")
f = unit(E - v(0.393, 0.722, -0.110))
bouchon(P, E, f, RB, "bras")
# coussin allongé contre l'extérieur de l'avant-bras et du coude
fn = unit(np.cross(X, f))  # perpendiculaire à l'avant-bras, vers le haut
o = v(0.337, 0.812, 0.170) - fn * 0.012
ov = np.array([(0.165 * np.sign(math.cos(a)) * abs(math.cos(a)) ** 0.75, 0.062 * np.sign(math.sin(a)) * abs(math.sin(a)) ** 0.75) for a in np.radians(np.arange(0, 360, 15))])
P("bras", coussin(ov, 0.058, o, f, fn, 0.010), "sellerie", lisse=60)
P("bras", plaque(ov * 0.9, 0.010, o + v(0.032, 0, 0), f, fn), "laque", dens=0.6)
for s in (-0.09, 0.09):
    P("bras", cylindre(o + f * s + v(0.030, 0, 0), o + f * s + v(0.056, 0.006, 0), 0.0120, 10), "noir", dens=0.5)
    P("bras", boulon(o + f * s + v(0.037, 0.030, 0), X, 0.0095, 0.006), "chrome", dens=0.5)
# patte chromée et poignée verticale
S = v(0.387, 0.905, 0.375)
P("bras", cylindre(S - fn * 0.045, S + fn * 0.045, 0.0120, 12), "chrome", dens=0.6)
P("bras", tourne([(0.010, 0), (0.020, 0.004), (0.020, 0.018), (0.012, 0.024), (0, 0.025)], S + fn * 0.030, fn, 14), "laque", dens=0.6)
G0, G1 = v(0.216, 0.828, 0.372), v(0.218, 0.965, 0.348)
P("bras", balaye(lisse([S - fn * 0.040, (0.330, 0.842, 0.392), (0.255, 0.818, 0.386), tuple(G0 - v(0.012, 0.012, -0.002))], pas=8), rect(0.036, 0.008, 0.003, 1), Y), "chrome")
manche(P, G0 - v(0, 0.006, -0.001), G1, 0.0175, "bras")

INFOS = {
    "bras": {"pivot": arr(C), "axe": [0, 0, 1], "angle": 78, "prise": [arr(G0 + (G1 - G0) * 0.25), arr(G0 + (G1 - G0) * 0.75)]},
    "pile": {"cable": arr(tour.loc(0, tour.yt + 0.044, -0.129)), "haut": arr(tour.loc(0, YA, -0.129)), "course": 0.36},
    "fondu": {"tour": ["cote", [-1, 0, 0]], "pile": ["cote", [-1, 0, 0]]},
    "sol": [-1.15, -1.10, 0.70, 0.75],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "bras"))
