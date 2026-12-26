"""Tirage vertical à leviers des salles Basic-Fit (Matrix Aura G3-S33), modélisée dans Blender.

    python tools/machines/diverging_lat.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur l'image officielle de la machine. Repère du pratiquant : origine au sol, sous le siège,
z vers l'avant, x vers sa gauche. Demande le module bpy (pip install bpy) et Pillow.
"""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atelier import Machine, balaye, boulon, contour, coussin, cylindre, lisse, pave, pied, plaque, poulie, rect, tourne, tube, unit, v  # noqa: E402
from pieces import X, Y, Z, arr, colonne, dossier, manche, patte, poutre, siege, voute  # noqa: E402
from tour import EC, Tour  # noqa: E402

M = Machine("tirage-leviers")
P = M.pose
tour = Tour(M, (0, 0, 1.053), (0, 0, -1), haut=0.34, np_=21)
loc, TN = tour.loc, tour.TN
tour.arche()
tour.socle(-0.170)
tour.coiffe()
tour.coiffe(arriere=True)
tour.carenage()
tour.pile()
tour.fiche(-0.157, 1.180)
tour.gourde(1, 1.225)
YA, NA = tour.renvoi()

# ---------- châssis : poutre, poteau du siège, poteau des boudins relié aux montants ----------
P("fixe", tube([(0, 0.012, 0), (0, 0.380, 0)], 0.0400, 18), "noir")
P("fixe", pied(0, 0, 0.0400), "caoutchouc", dens=0.6)
poutre(P, [(0, 0.105, 0), (0, 0.105, 0.985)], 0.050, 0.094)
for y, z0, m in ((0.105, 0.940, "orange"), (0.410, 0.640, "noir")):
    zt = 1.053
    P("fixe", tube(lisse([(-EC, y, zt), (-EC * 0.93, y, zt - (zt - z0) * 0.35), (-EC * 0.62, y, zt - (zt - z0) * 0.72), (-0.060, y, z0), (0.060, y, z0), (EC * 0.62, y, zt - (zt - z0) * 0.72), (EC * 0.93, y, zt - (zt - z0) * 0.35), (EC, y, zt)], pas=7), 0.0300, 16), m)
P("fixe", balaye(lisse([(0, 0.110, 0.620), (0, 0.320, 0.622), (0, 0.460, 0.585), (0, 0.555, 0.480), (0, 0.610, 0.300)], pas=6), rect(0.050, 0.074, 0.012), X, (None, "plat")), "noir")
siege(P, -0.190, 0.150, 0.420, 0.155, 0.175, pente=-0.02, bosse=0.016, ep=0.064, creux=0.018)
P("fixe", pave((0, 0.352, -0.020), (0.170, 0.012, 0.200), r=0.01), "laque", dens=0.6)

# boudins des cuisses, en V ouvert vers le haut, 4 cm plus haut que sur l'image (cuisses du personnage)
for s in (-1, 1):
    a, b = v(s * 0.020, 0.630, 0.270), v(s * 0.325, 0.712, 0.285)
    P("fixe", tube([(0, 0.624, 0.268), a + (b - a) * 0.1], 0.0190, 12), "noir")
    H = np.linalg.norm(b - a)
    P("fixe", tourne([(0, 0.012), (0.046, 0.014), (0.060, 0.030), (0.074, 0.110), (0.078, 0.180), (0.074, 0.250), (0.062, H - 0.012), (0.046, H), (0.018, H + 0.001), (0.016, H + 0.004), (0, H + 0.005)], a, unit(b - a), 28), "sellerie", lisse=60)

# ---------- arceau du haut, poulies, ceinture des axes ----------
A0, A1 = v(0, 1.360, 1.010), unit(v(0, 0.760, -0.560))
arc = [A0 + v(s * EC, 0, 0) + A1 * h for s, h in ((-1, 0.0), (-1, 0.30), (-1, 0.56))]
arc += [A0 + A1 * (0.660 + 0.262 * math.sin(a)) + v(-(EC + 0.004) * math.cos(a), 0, 0) for a in np.radians(np.arange(0, 181, 15))]
arc += [A0 + v(EC, 0, 0) + A1 * h for h in (0.56, 0.30, 0.0)]
P("fixe", tube(lisse(arc, pas=7), 0.0350, 18), "noir")
for s in (-1, 1):
    P("fixe", pave((s * EC, 1.430, 1.000), (0.060, 0.230, 0.090), r=0.02, ch=0.004), "noir")
    q = v(s * 0.170, 1.915, 0.530)
    P("fixe", poulie(q, (1, 0, 0.35 * s), 0.056), "laque")
    P("fixe", tube([q, v(s * 0.262, 1.895, 0.612)], 0.0120, 10), "noir", dens=0.6)
    P("fixe", tube([q + v(0, 0.054, 0.010), (s * 0.035, YA + 0.050, 1.040)], 0.0035, 6), "caoutchouc", dens=0.3)
P("fixe", balaye(lisse([(-EC, 1.330, 1.030), (-EC, 1.270, 0.965), (-0.225, 1.225, 0.915), (-0.120, 1.215, 0.895), (0.120, 1.215, 0.895), (0.225, 1.225, 0.915), (EC, 1.270, 0.965), (EC, 1.330, 1.030)], pas=8), rect(0.040, 0.062, 0.010), Y, (None, None)), "noir")

# ---------- leviers (gauche ; le droit est son symétrique) : axe penché, tube, poignée tournée vers l'intérieur ----------
PV, AX = v(0.170, 0.990, 1.050), unit(v(1, 0.200, 0))
P("fixe", cylindre(PV - AX * 0.050, PV + AX * 0.110, 0.0190, 14), "noir")
P("fixe", cylindre((PV + AX * 0.110) * [-1, 1, 1], (PV - AX * 0.050) * [-1, 1, 1], 0.0190, 14), "noir")
P("bras", tourne([(0.020, -0.045), (0.036, -0.043), (0.036, 0.043), (0.020, 0.045)], PV, AX, 20), "noir")
P("bras", tourne([(0, 0), (0.026, 0), (0.026, 0.010), (0.012, 0.014), (0, 0.022)], PV - AX * 0.050, -AX, 18), "chrome", dens=0.6)
H = v(0.217, 1.800, 0.372)
P("bras", tube(lisse([PV + v(0, 0.010, -0.010), (0.198, 1.120, 0.948), (0.236, 1.420, 0.690), (0.230, 1.640, 0.505), H], pas=7), 0.0260, 16, (None, None)), "noir")
f = unit(H - v(0.230, 1.640, 0.505))
P("bras", tube([H - f * 0.075, H + f * 0.018], 0.0305, 18, ("plat", "dome")), "noir")
P("bras", boulon(H + v(0.006, 0.030, -0.006), Y, 0.0110, 0.016), "chrome", dens=0.5)
A, B = v(0.200, 1.768, 0.388), v(0.030, 1.768, 0.420)
manche(P, A, B, 0.0170, "bras")
INFOS = {
    "bras": {"pivot": arr(PV), "axe": arr(-AX), "angle": 45, "prise": [arr(A + (B - A) * 0.75), arr(A + (B - A) * 0.15)], "cables": [[0.170, 1.930, 0.475, 0.217, 1.835, 0.372]]},
    "pile": {"cable": arr(tour.loc(0, tour.yt + 0.044, -0.129)), "haut": arr(tour.loc(0, YA, -0.129)), "course": 0.40},
    "fondu": {"tour": ["face"], "pile": ["face"]},
    "sol": [-0.75, -0.55, 0.75, 1.55],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "bras"))
