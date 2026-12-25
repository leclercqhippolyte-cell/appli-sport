"""Smith machine (d'après la Matrix Magnum MG-PL62), modélisé dans Blender.

    python tools/machines/smith_machine.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur les images du catalogue Matrix, ramenées aux dimensions du constructeur. Repère : origine au sol, à l'aplomb de la barre,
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

M = Machine("smith")
P = M.pose

XT, XR, ZM = 0.759, 0.747, -0.188
for s in (-1, 1):
    x = s * XT
    patin(P, [(x, 0.045, 0.240), (x, 0.045, -0.860)], 0.080, 0.062)
    # montant profilé, percé d'ergots de verrouillage
    caisson(P, [(x, 0.070, ZM), (x, 2.380, ZM)], 0.110, 0.090, haut=X)
    for dz in (-0.028, 0.028):
        for f in (-1, 1):
            P("fixe", pave((x + f * 0.0455, 1.220, ZM + dz), (0.003, 2.250, 0.012), X, Y, r=0.001), "laque", dens=0.4)
    for i in range(12):
        y = 0.420 + i * 0.155
        P("fixe", cylindre((x - 0.075, y, ZM), (x + 0.056, y, ZM), 0.0110, 12), "chrome", dens=0.5)
    # coiffe et poulies du contrepoids
    c = contour([(0.075, 2.330), (0.075, 2.390), (0.030, 2.445), (-0.250, 2.450), (-0.275, 2.420), (-0.275, 2.345), (-0.130, 2.330)], 0.02, 3)
    P("fixe", plaque(c, 0.110, (x - s * 0.005, 0, 0), Z, Y, ch=0.004), "laque")
    for z in (-0.120, -0.215):
        P("fixe", tourne([(0, -0.001), (0.050, 0), (0.052, 0.006), (0.034, 0.012), (0, 0.013)], (x + s * 0.052, 2.395, z), (s, 0, 0), 24), "noir", dens=0.7)
        P("fixe", boulon((x + s * 0.066, 2.395, z), (s, 0, 0), 0.0120, 0.007), "acier", dens=0.6)
    # tige de guidage et butée réglable
    P("fixe", cylindre((s * XR, 0.075, 0), (s * XR, 2.340, 0), 0.0150, 18), "chrome")
    for y in (0.085, 2.290):
        P("fixe", cylindre((s * XR, y, 0), (s * XR, y + 0.045, 0), 0.0280, 20, 0.004), "caoutchouc", dens=0.7)
    P("fixe", cylindre((s * XR, 0.400, 0), (s * XR, 0.455, 0), 0.0300, 20, 0.004), "chrome", dens=0.8)
    P("fixe", cylindre((s * XR, 0.455, 0), (s * XR, 0.490, 0), 0.0290, 20, 0.004), "caoutchouc", dens=0.7)
    P("fixe", pave((s * (XR - 0.052), 0.425, -0.100), (0.012, 0.045, 0.210), X, Y, r=0.005), "chrome", dens=0.8)
    # montant arrière cintré et broches à disques
    cintre(P, [(x, 2.260, ZM - 0.040), (x, 2.230, -0.380), (x, 2.120, -0.520), (x, 1.920, -0.585), (x, 1.000, -0.680), (x, 0.070, -0.770)], 0.0400, n=20)
    for y, z in ((1.640, -0.614), (1.180, -0.662), (0.730, -0.707), (0.280, -0.750)):
        broche(P, (s * (XT + 0.042), y, z), (s, 0.02, 0), 0.230)
        P("fixe", boulon((s * (XT - 0.040), y, z), (-s, 0, 0), 0.0130, 0.008), "acier", dens=0.6)
    charge(P, (s * (XT + 0.042), 0.280, -0.750), (s, 0.02, 0), 1, 0.200)
    caisson(P, [(s * 0.740, 1.390, -0.640), (s * 0.350, 1.960, -0.592)], 0.050, 0.075, haut=Z)


def arche(y0, y1, z0, z1, h):
    P("fixe", balaye([(XT * math.sin(a) / math.sin(0.95), y0 + (y1 - y0) * (math.cos(a) - math.cos(0.95)) / (1 - math.cos(0.95)), z0 + (z1 - z0) * (1 - abs(a) / 0.95)) for a in np.linspace(-0.95, 0.95, 21)], rect(0.045, h, 0.010), Y, (None, None)), "noir")


arche(2.120, 2.350, ZM - 0.010, ZM + 0.010, 0.095)
arche(1.830, 2.010, -0.592, -0.592, 0.085)

# ---------- barre guidée ----------
YB = 0.800
P("chariot", cylindre((-0.735, YB, 0), (0.735, YB, 0), 0.0145, 18), "chrome")
for s in (-1, 1):
    P("chariot", cylindre((s * XR, YB - 0.110, 0), (s * XR, YB + 0.110, 0), 0.0280, 22, 0.004), "chrome")
    P("chariot", cylindre((s * 0.690, YB, 0), (s * 0.715, YB, 0), 0.0260, 20, 0.004), "acier", dens=0.7)
    # crochet de verrouillage, relevé vers les ergots
    P("chariot", plaque(contour([(0.020, -0.050), (0.030, 0.030), (-0.060, 0.045), (-0.125, 0.150), (-0.165, 0.165), (-0.180, 0.130), (-0.150, 0.110), (-0.085, -0.020), (-0.020, -0.060)], 0.012, 3) + np.array([0, YB]), 0.012, (s * 0.700, 0, 0), Z, Y), "chrome", dens=0.8)
    P("chariot", tourne([(0.045, 0), (0.045, 0.014), (0.0245, 0.016), (0.0245, 0.352), (0.020, 0.358), (0, 0.358)], (s * 0.795, YB, 0), (s, 0, 0), 20), "acier")
    P("chariot", cylindre((s * 0.770, YB, 0), (s * 0.800, YB, 0), 0.0260, 18), "acier", dens=0.7)
    charge(P, (s * 0.795, YB, 0), (s, 0, 0), 2, 0.200, "chariot", recul=0.020)

INFOS = {
    "chariot": {"cables": [], "course": 1, "dir": [0, 1, 0], "y0": YB},
    "fondu": {},
    "sol": [-1.20, -1.10, 1.20, 0.45],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("chariot",))
