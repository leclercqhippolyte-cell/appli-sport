"""Rowing haut à leviers (d'après la Matrix Magnum MG-PL37), modélisé dans Blender.

    python tools/machines/high_row.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur les images du catalogue Matrix, ramenées aux dimensions du constructeur. Repère : origine au sol, sous le siège,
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

M = Machine("rowing-haut")
P = M.pose

# ---------- châssis : patins, montants doubles, traverses ----------
for s in (-1, 1):
    patin(P, [(s * 0.640, 0.040, -0.850), (s * 0.655, 0.040, -0.450), (s * 0.640, 0.040, -0.060)])
    cintre(P, [(s * 0.560, 0.060, -0.540), (s * 0.500, 0.560, -0.540), (s * 0.500, 1.200, -0.540), (s * 0.500, 1.400, -0.540)], bouts=(None, "plat"))
    cintre(P, [(s * 0.615, 0.060, -0.205), (s * 0.525, 0.440, -0.285), (s * 0.510, 0.560, -0.290), (s * 0.505, 1.280, -0.290), (s * 0.505, 1.420, -0.262), (s * 0.505, 1.520, -0.175), (s * 0.505, 1.600, -0.040)], 0.0400)
    cintre(P, [(s * 0.500, 1.300, -0.540), (s * 0.505, 1.300, -0.290)])
    cintre(P, [(s * 0.075, 0.420, -0.540), (s * 0.075, 0.280, -0.470), (s * 0.072, 0.130, -0.370), (s * 0.068, 0.085, -0.230), (s * 0.055, 0.080, -0.060)], 0.0330)
    cintre(P, [(s * 0.640, 0.085, -0.130), (s * 0.300, 0.080, -0.150), (0, 0.080, -0.150)], 0.0300)
    for y in (1.000, 0.420):
        broche(P, (s * 0.240, y, -0.580), (0, 0.06, -1), 0.250)
    for y in (0.430, 0.520):  # crochets à élastiques
        P("fixe", cylindre((s * 0.535, y, -0.290), (s * 0.590, y, -0.290), 0.0070, 8), "noir", dens=0.5)
    P("fixe", cylindre((s * 0.590, 0.423, -0.290), (s * 0.590, 0.527, -0.290), 0.0070, 8), "noir", dens=0.5)
    # chape de l'axe du bras
    for x in (0.392, 0.592):
        gousset(P, [(-0.110, 1.600), (0.045, 1.575), (0.055, 1.640), (0.020, 1.790), (-0.045, 1.815), (-0.095, 1.760)], s * x, 0.010, r=0.03)
for y in (1.000, 0.420):
    cintre(P, [(-0.500, y, -0.540), (0.500, y, -0.540)], 0.0350)
cintre(P, [(-0.610, 1.612, -0.030), (-0.300, 1.602, -0.030), (0.300, 1.602, -0.030), (0.610, 1.612, -0.030)], 0.0450, bouts=("plat", "plat"))
caisson(P, [(0, 0.070, -0.260), (0, 0.070, 0.870)], 0.080, 0.100)
P("fixe", pied(0, 0.080, 0.040), "caoutchouc", dens=0.6)
P("fixe", pave((0, 0.006, 0.850), (0.130, 0.012, 0.070), r=0.01), "caoutchouc", dens=0.6)
P("fixe", pave((0.420, 1.100, -0.545), (0.080, 0.160, 0.006), r=0.01), "laque", dens=0.6)

# ---------- siège, montant avant, appui de poitrine, boudins des cuisses ----------
colonne(P, (0, 0.110, 0.055), (0, 0.360, 0.075), (0, 0.480, 0.085), r=0.0400, cote=-1, sabot=False)
siege(P, -0.120, 0.290, 0.545, 0.180, 0.140, pente=-0.07, bosse=0.0, ep=0.062, creux=0.012)
cintre(P, [(0, 0.030, 0.862), (0, 0.130, 0.862), (0, 0.240, 0.840), (0, 0.560, 0.722), (0, 0.840, 0.618), (0, 0.930, 0.560), (0, 0.970, 0.480), (0, 0.970, 0.420)], 0.0370)
cintre(P, [(0, 0.110, 0.400), (0, 0.300, 0.400), (0, 0.395, 0.450), (0, 0.440, 0.540), (0, 0.480, 0.745)], 0.0240)
c = voute(0.098, 0.070, 0.300, 0.060, 0.026)
P("fixe", coussin(c, 0.070, (0, 0.820, 0.376), (-1, 0, 0), (0, 1, 0), 0.012), "sellerie", lisse=60)
P("fixe", plaque(c * [0.9, 0.94] + [0, 0.009], 0.010, (0, 0.820, 0.415), (-1, 0, 0), (0, 1, 0)), "laque", dens=0.5)

cintre(P, [(0, 0.880, 0.625), (0, 0.900, 0.670), (0, 0.950, 0.690), (0, 0.985, 0.690)], 0.0130, n=12)
manche(P, (0, 0.980, 0.690), (0, 1.205, 0.690), 0.0165)
P("fixe", pave((0, 0.905, 0.640), (0.010, 0.070, 0.090), r=0.02), "noir", dens=0.6)
caisson(P, [(0, 0.675, 0.420), (0, 0.675, 0.640)], 0.050, 0.050)
for x in (-0.034, 0.034):
    P("fixe", plaque(contour([(0.560, 0.700), (0.590, 0.740), (0.650, 0.745), (0.690, 0.590), (0.560, 0.585), (0.540, 0.640)], 0.02, 3), 0.007, (x, 0, 0), Z, Y), "laque", dens=0.7)
P("fixe", cylindre((-0.034, 0.690, 0.570), (-0.075, 0.690, 0.570), 0.0080, 10), "chrome", dens=0.5)
P("fixe", tourne([(0.010, 0), (0.023, 0.005), (0.023, 0.022), (0.010, 0.028), (0, 0.029)], (-0.072, 0.690, 0.570), (-1, 0, 0), 18), "jaune")
for s in (-1, 1):
    a, b = v(s * 0.030, 0.720, 0.400), v(s * 0.330, 0.820, 0.385)
    L = np.linalg.norm(b - a)
    P("fixe", tourne([(0, 0), (0.062, 0.002), (0.070, 0.014), (0.071, L * 0.5), (0.070, L - 0.014), (0.062, L - 0.002), (0, L)], a, unit(b - a), 28), "sellerie", lisse=60)
P("fixe", cylindre((-0.040, 0.720, 0.405), (0.040, 0.720, 0.405), 0.045, 18), "noir", dens=0.6)

# ---------- bras (gauche ; le droit est son symétrique) ----------
PV = v(0.492, 1.755, -0.045)
axe(P, PV - v(0.092, 0, 0), PV + v(0.092, 0, 0), 0.0400)
B = [(0.495, 1.400, -0.690), (0.494, 1.620, -0.340), (0.490, 1.815, -0.040), (0.470, 1.930, 0.130), (0.400, 2.035, 0.290), (0.330, 2.085, 0.390), (0.255, 2.100, 0.520), (0.175, 2.105, 0.850)]
cintre(P, B, 0.0400, "bras", bouts=("plat", "plat"), pas=6)
P("bras", tourne([(0.041, 0), (0.0425, 0.002), (0.0425, 0.010), (0.034, 0.016), (0, 0.018)], v(0.175, 2.105, 0.846), unit(v(-0.080, 0.005, 0.330)), 22), "chrome")
P("bras", pave((0.492, 1.790, -0.050), (0.070, 0.060, 0.100), r=0.02), "noir", dens=0.7)
BR, DB = v(0.480, 1.500, -0.530), unit(v(-0.90, 0.10, -0.34))
P("bras", cylindre((0.545, 1.490, -0.505), BR + DB * 0.05, 0.0300, 18, 0.004), "noir")
broche(P, BR + DB * 0.080, DB, 0.290, "bras")
charge(P, BR + DB * 0.080, DB, 1, 0.170, "bras")
# étrier, émerillon et poignée
K = v(0.187, 2.062, 0.800)
P("bras", pave(K, (0.052, 0.050, 0.040), r=0.012), "laque", dens=0.7)
P("bras", cylindre(K - v(0.036, 0.010, 0), K + v(0.036, -0.010, 0), 0.0090, 10), "chrome", dens=0.6)
P("bras", tube([K - v(0, 0.010, 0), (0.187, 1.940, 0.800)], 0.0110, 12, ("dome", None)), "chrome")
P("bras", tourne([(0, 0), (0.022, 0), (0.0240, 0.004), (0.0240, 0.022), (0.020, 0.026), (0.0225, 0.028), (0.0225, 0.078), (0.018, 0.086), (0, 0.087)], (0.187, 1.868, 0.800), Y, 18), "laque")
P("bras", tourne([(0, -0.001), (0.0215, -0.001), (0.0245, 0.003), (0.0245, 0.022), (0.021, 0.024)], (0.187, 1.866, 0.800), Y, 18), "chrome", dens=0.7)
cintre(P, [(0.205, 1.920, 0.800), (0.262, 1.908, 0.802), (0.302, 1.862, 0.806), (0.302, 1.815, 0.803), (0.272, 1.775, 0.797), (0.235, 1.766, 0.790)], 0.0125, "bras", n=12)
manche(P, (0.240, 1.766, 0.791), (0.092, 1.766, 0.765), 0.0175, "bras")

INFOS = {
    "bras": {"pivot": arr(PV), "axe": [1, 0, 0], "angle": 52, "prise": [[0.222, 1.766, 0.788], [0.135, 1.766, 0.773]]},
    "fondu": {"bras": ["dos"], "fixe": ["dos"]},
    "sol": [-0.85, -1.00, 0.85, 1.05],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("bras",))
