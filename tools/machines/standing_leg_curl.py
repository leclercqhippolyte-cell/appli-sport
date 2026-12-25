"""Leg curl debout (d'après la Matrix Magnum Legend Fitness 3175), modélisé dans Blender.

    python tools/machines/standing_leg_curl.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur les images du catalogue Matrix, ramenées aux dimensions du constructeur. Repère : origine au sol, entre les pieds du pratiquant,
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

M = Machine("leg-curl-debout")
P = M.pose

# ---------- cadre : poteau, traverses, plaque des pieds ----------
ZP = 0.430
P("fixe", pave((-0.090, 0.005, 0.010), (0.600, 0.010, 0.430), X, Y, r=0.002), "acier")
for i in range(9):  # tôle larmée
    for j in range(6):
        w = unit(v(1, 0, 1 if (i + j) % 2 else -1))
        P("fixe", pave((-0.350 + i * 0.065, 0.0105, -0.165 + j * 0.070), (0.032, 0.003, 0.007), w, Y, r=0.001), "acier", dens=0.3)
caisson(P, [(0, 0.012, ZP), (0, 0.950, ZP)], 0.070, 0.070, haut=X)
caisson(P, [(0, 0.045, ZP), (-0.360, 0.045, ZP)], 0.070, 0.070)
caisson(P, [(0, 0.045, ZP), (0, 0.045, 0.150)], 0.070, 0.070)
caisson(P, [(-0.360, 0.012, ZP), (-0.360, 0.640, ZP)], 0.070, 0.070, haut=X)
caisson(P, [(-0.360, 0.045, ZP), (-0.470, 0.045, 0.250), (-0.520, 0.045, -0.140)], 0.070, 0.070, pas=3)
caisson(P, [(-0.030, 0.620, ZP), (-0.360, 0.620, ZP), (-0.480, 0.620, 0.080)], 0.060, 0.070, pas=3)
caisson(P, [(-0.480, 0.070, 0.100), (-0.480, 0.600, 0.060)], 0.075, 0.065, haut=X)
P("fixe", pave((-0.485, 0.045, -0.145), (0.012, 0.012, 0.012), X, Y), "caoutchouc", dens=0.4)

# ---------- traverse et poignées ----------
caisson(P, [(-0.225, 0.985, ZP), (0.225, 0.985, ZP)], 0.065, 0.080)
for s in (-1, 1):
    P("fixe", pave((s * 0.227, 0.985, ZP), (0.006, 0.078, 0.063), X, Y, r=0.002), "caoutchouc", dens=0.5)
    P("fixe", cylindre((s * 0.180, 1.020, ZP), (s * 0.188, 1.060, ZP + 0.006), 0.0140, 14), "chrome", dens=0.7)
    P("fixe", tourne([(0.0165, 0), (0.0185, 0.004), (0.0185, 0.130), (0.015, 0.142), (0, 0.146)], (s * 0.187, 1.052, ZP + 0.005), unit(v(s * 0.15, 1, 0.12)), 18), "caoutchouc")

# ---------- coussin des cuisses ----------
k = contour([(-0.235, -0.130), (0.235, -0.130), (0.235, 0.130), (-0.235, 0.130)], 0.045, 6)
P("fixe", coussin(k, 0.080, (-0.050, 0.655, 0.200), X * np.array(-1.0), Y, 0.014), "sellerie", lisse=60)
P("fixe", pave((-0.050, 0.655, 0.206), (0.400, 0.200, 0.014), X, Y, r=0.004), "laque", dens=0.6)
for y in (0.620,):
    caisson(P, [(0, y, ZP), (0, y, 0.210)], 0.060, 0.070)

# ---------- levier : axe à hauteur du genou, rouleau derrière la cheville, disque ----------
PV = v(-0.545, 0.535, 0.020)
for x in (-0.500, -0.610):
    P("fixe", tourne([(0.022, -0.016), (0.046, -0.014), (0.048, 0), (0.046, 0.014), (0.022, 0.016)], (x, 0.535, 0.020), X, 24), "noir", dens=0.8)
    P("fixe", pave((x, 0.590, 0.040), (0.030, 0.070, 0.080), X, Y, r=0.008), "noir", dens=0.7)
P("fixe", pave((-0.550, 0.625, 0.055), (0.150, 0.014, 0.110), X, Y, r=0.004), "noir", dens=0.7)
P("bascule", cylindre((-0.635, 0.535, 0.020), (-0.475, 0.535, 0.020), 0.0190, 18), "chrome")
caisson(P, [(-0.555, 0.545, 0.020), (-0.570, 0.230, -0.060)], 0.045, 0.065, "bascule", haut=Z)
for x in (-0.545, -0.600):
    P("bascule", plaque(contour([(-0.085, 0.270), (-0.035, 0.270), (-0.070, 0.110), (-0.125, 0.110)], 0.015, 3), 0.008, (x, 0, 0), Z, Y), "noir", dens=0.7)
P("bascule", boulon((-0.606, 0.245, -0.063), (-1, 0, 0), 0.0140, 0.009), "acier", dens=0.6)
P("bascule", cylindre((-0.610, 0.140, -0.100), (0.115, 0.140, -0.100), 0.0125, 14), "chrome")
P("bascule", tourne([(0.018, 0), (0.052, 0.002), (0.060, 0.014), (0.061, 0.230), (0.060, 0.446), (0.052, 0.458), (0.018, 0.460)], (-0.360, 0.140, -0.100), X, 30), "sellerie", lisse=60)
P("bascule", tourne([(0.030, 0), (0.030, 0.006), (0.014, 0.008), (0.014, 0.016), (0, 0.017)], (0.100, 0.140, -0.100), X, 20), "chrome", dens=0.7)
broche(P, (-0.610, 0.420, -0.015), (-1, 0.02, 0), 0.200, "bascule")
charge(P, (-0.610, 0.420, -0.015), (-1, 0.02, 0), 1, 0.140, "bascule")

INFOS = {
    "bascule": {"pivot": arr(PV), "axe": [1, 0, 0], "angle": 100, "cables": []},
    "sol": [-0.95, -0.45, 0.45, 0.75],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("bascule",))
