"""Machine à tractions et dips assistés des salles Basic-Fit (Matrix Aura G3-S60), modélisée dans Blender.

    python tools/machines/dip_chin_assist.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur l'image officielle de la machine. Repère du pratiquant : origine au sol, à 40 cm devant la tour,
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

M = Machine("tractions-assistees")
P = M.pose
tour = Tour(M, (0, 0, 0.400), (0, 0, -1), haut=0.555, np_=15, base=0.530)
loc, TN = tour.loc, tour.TN
tour.arche()
tour.coiffe()
tour.coiffe(arriere=True)
tour.carenage(bas=0.540)
tour.pile()
tour.fiche(-0.157, 0.900)
tour.gourde(1, 1.000)
YA, NA = tour.renvoi()

# ---------- base : longerons, traverses, marches sur leurs poteaux ----------
for s in (-1, 1):
    P("fixe", balaye(lisse([(s * 0.290, 0.095, -0.440), (s * 0.325, 0.095, -0.330), (s * 0.350, 0.095, -0.150), (s * 0.355, 0.095, 0.250), (s * 0.370, 0.095, 0.480), (s * 0.420, 0.095, 0.600)], pas=7), rect(0.052, 0.086, 0.014), Y, (None, "plat")), "orange")
    P("fixe", pave((s * 0.300, 0.190, -0.440), (0.082, 0.350, 0.066), r=0.010), "noir")
    P("fixe", pave((s * 0.300, 0.007, -0.440), (0.140, 0.014, 0.110), r=0.02), "caoutchouc", dens=0.6)
    for y in (0.065, 0.125):
        P("fixe", boulon((s * 0.341, y, -0.440), (s, 0, 0), 0.0100, 0.006), "chrome", dens=0.4)
    e = v(s * 0.79, 0, 0.61)
    c = [(0.105 + 0.062 * math.cos(a), 0.062 * math.sin(a)) for a in np.radians(np.linspace(-90, 90, 14))]
    c += [(-x, y) for x, y in c[::-1]]
    c = np.array(c) if s < 0 else (np.array(c) * [1, -1])[::-1]
    P("fixe", plaque(c, 0.022, (s * 0.300, 0.372, -0.440), e, np.cross(Y, e) * -1), "caoutchouc")
    P("fixe", tourne([(0.050, 0), (0.052, 0.010), (0.024, 0.014), (0.024, 0.060)], (s * 0.430, 0, -0.080), Y, 20), "caoutchouc", dens=0.6)
    P("fixe", balaye([(s * 0.350, 0.080, -0.080), (s * 0.440, 0.080, -0.080)], rect(0.046, 0.040, 0.008), Y, (None, "plat")), "noir")
    P("fixe", pave((s * 0.325, 0.095, 0.400), (0.070, 0.080, 0.090), r=0.008), "orange")
P("fixe", balaye([(-0.300, 0.110, -0.440), (0.300, 0.110, -0.440)], rect(0.044, 0.070, 0.010), Y, (None, None)), "noir")

# ---------- bras du haut : poignées neutres, prise large ----------
for s in (-1, 1):
    P("fixe", pave((s * 0.268, 1.560, 0.400), (0.096, 0.170, 0.096), r=0.012, ch=0.004), "orange")
    for y in (1.500, 1.620):
        P("fixe", boulon((s * 0.268, y, 0.352), (0, 0, -1), 0.0100, 0.007), "chrome", dens=0.4)
    P("fixe", tube(lisse([(s * EC, 1.520, 0.400), (s * 0.300, 1.640, 0.325), (s * 0.325, 1.740, 0.265), (s * 0.345, 1.900, 0.230), (s * 0.360, 2.060, 0.190), (s * 0.360, 2.235, 0.110)], pas=6), 0.0330, 18, (None, "dome")), "noir")
    # prise neutre haute et prise large, inclinée vers le bas
    P("fixe", tube(lisse([(s * 0.355, 2.195, 0.130), (s * 0.330, 2.190, 0.160), (s * 0.285, 2.186, 0.140), (s * 0.270, 2.184, 0.070)], pas=8), 0.0150, 12), "noir")
    manche(P, (s * 0.270, 2.184, 0.075), (s * 0.270, 2.178, -0.190), 0.0170)
    P("fixe", tube([(s * 0.355, 2.200, 0.110), (s * 0.420, 2.194, 0.083)], 0.0150, 12), "noir")
    manche(P, (s * 0.400, 2.197, 0.092), (s * 0.610, 2.140, 0.000), 0.0170)
    # prise neutre basse
    P("fixe", tube(lisse([(s * 0.350, 2.000, 0.205), (s * 0.335, 2.005, 0.255), (s * 0.300, 2.020, 0.275), (s * 0.273, 2.030, 0.230), (s * 0.270, 2.034, 0.140)], pas=8), 0.0150, 12), "noir")
    manche(P, (s * 0.270, 2.034, 0.150), (s * 0.270, 2.044, -0.150), 0.0170)

    # poignées de dips
    P("fixe", pave((s * 0.268, 1.270, 0.400), (0.094, 0.190, 0.094), r=0.012, ch=0.004), "orange")
    P("fixe", tube(lisse([(s * 0.290, 1.215, 0.390), (s * 0.345, 1.235, 0.370), (s * 0.356, 1.280, 0.315), (s * 0.340, 1.290, 0.220), (s * 0.326, 1.290, 0.110)], pas=7), 0.0240, 16, (None, "plat")), "noir")
    P("fixe", cylindre((s * 0.326, 1.290, 0.120), (s * 0.342, 1.290, 0.010), 0.0165, 14), "chrome")
    manche(P, (s * 0.341, 1.290, 0.015), (s * 0.366, 1.290, -0.180), 0.0185)

    # tiges de guidage du chariot
    P("fixe", cylindre((s * 0.236, 0.190, 0.329), (s * 0.236, 1.420, 0.329), 0.0125, 14), "chrome")
    P("fixe", pave((s * 0.245, 0.180, 0.350), (0.070, 0.030, 0.090), r=0.008), "noir")
    P("fixe", pave((s * 0.245, 1.420, 0.355), (0.066, 0.024, 0.090), r=0.008), "noir")
    P("fixe", tourne([(0.014, 0), (0.024, 0.002), (0.024, 0.026), (0.014, 0.028)], (s * 0.236, 0.196, 0.329), Y, 16), "caoutchouc", dens=0.6)

# ---------- chariot : douilles, traverse, plateau des genoux ----------
for s in (-1, 1):
    P("chariot", cylindre((s * 0.236, 0.930, 0.329), (s * 0.236, 1.170, 0.329), 0.0270, 18, 0.004), "noir")
P("chariot", balaye(lisse([(-0.236, 1.050, 0.329), (-0.180, 1.050, 0.290), (0, 1.050, 0.275), (0.180, 1.050, 0.290), (0.236, 1.050, 0.329)], pas=8), rect(0.050, 0.100, 0.016), Y, (None, None)), "noir")
fl = contour([(-0.250, 0.985), (-0.170, 0.915), (-0.060, 0.930), (0.120, 0.975), (0.270, 1.000), (0.285, 1.080), (0.215, 1.095), (0.080, 1.010), (-0.250, 0.998)], [0.01, 0.04, 0.06, 0.05, 0.02, 0.02, 0.03, 0.05, 0.005], 4)
for x in (-0.062, 0.062):
    P("chariot", plaque(fl, 0.008, (x, 0, 0), Z, Y), "noir")
P("chariot", plaque(contour([(-0.185, -0.310), (0.185, -0.310), (0.185, -0.005), (-0.185, -0.005)], 0.03, 4) * [-1, 1], 0.012, (0, 0.992, 0), X, Z), "laque", dens=0.6)
P("chariot", coussin(contour([(-0.325, -0.205), (0.005, -0.205), (0.005, 0.205), (-0.325, 0.205)], 0.040, 6), 0.048, (0, 1.020, 0), Z, X, 0.008), "sellerie", lisse=60)
P("chariot", pave((0.120, 1.110, 0.300), (0.016, 0.070, 0.050), r=0.01), "noir", dens=0.6)
P("chariot", cylindre((0.120, 1.130, 0.300), (0.112, 1.200, 0.306), 0.0090, 10), "chrome", dens=0.6)
INFOS = {
    "chariot": {"course": 0.45, "cables": [[0.112, 1.200, 0.306, 0.040, YA + 0.050, 0.440]]},
    "pile": {"cable": arr(tour.loc(0, tour.yt + 0.044, -0.129)), "haut": arr(tour.loc(0, YA, -0.129)), "course": 0.45, "suit": True},
    "fondu": {"tour": ["face"], "pile": ["face"]},
    "sol": [-0.75, -0.70, 0.75, 0.95],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "chariot"))
