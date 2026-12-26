"""Machine à dips assis des salles Basic-Fit (Matrix Aura G3-S42), modélisée dans Blender.

    python tools/machines/triceps_press.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur l'image officielle de la machine. Repère du pratiquant : origine au sol, au pied de la colonne du siège,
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

M = Machine("dips-assis")
P = M.pose
tour = Tour(M, (-0.663, 0, 0.187), (0.788, 0, -0.616), haut=0)
loc, TN = tour.loc, tour.TN
tour.arche()
tour.socle(-0.170)
tour.coiffe()
tour.coiffe(arriere=True)
tour.carenage()
tour.pile()
tour.fiche(-0.157, 1.180)
YA, NA = tour.renvoi()

# ---------- châssis : poteau arrière cintré jusqu'au haut du dossier, poteau du dossier, poutres vers la tour ----------
ZD, ZA = -0.254, -0.697
P("fixe", tube(lisse([(0, 0.012, ZA), (0, 0.400, ZA), (0, 0.760, ZA), (0, 0.880, ZA + 0.020), (0, 0.985, ZA + 0.095), (0, 1.060, ZA + 0.200), (0, 1.255, -0.170)], pas=7), 0.0380, 18), "noir")
P("fixe", tube([(0, 0.012, ZD), (0, 0.480, ZD), (0, 1.285, -0.135)], 0.0370, 18, (None, "dome")), "noir")
for z in (ZD, ZA):
    P("fixe", pied(0, z, 0.0385), "caoutchouc", dens=0.6)
for y, fin in ((0.690, -0.560), (0.135, -0.300)):
    a = loc(EC, y, 0.010)
    poutre(P, lisse([a, a + TN * 0.150, a + TN * 0.360 + v(0, 0, -0.010), (-0.180, y, (fin - 0.20) / 2 - 0.02), (0, y, fin)], pas=7), 0.048, 0.088)
    patte(P, a + TN * 0.025, TN, 0.095, 0.096, 0.058, "orange")
poutre(P, [(0, 0.690, -0.240), (0, 0.600, ZA)], 0.046, 0.082)
poutre(P, [(0, 0.135, ZD), (0, 0.135, ZA)], 0.046, 0.082)
poutre(P, [(0, 0.190, ZD), (0, 0.190, 0.030)], 0.044, 0.078)
colonne(P, (0, 0, 0), (0, 0.345, 0.070), (0, 0.420, 0.085), r=0.0380, cote=1)
siege(P, -0.110, 0.225, 0.485, 0.165, 0.160, pente=0.05, bosse=0.012, ep=0.060, creux=0.014)

# ---------- dossier galbé et appui-tête, penchés vers l'avant ----------
dd = unit(v(0, 0.470, 0.082))
g = [(0.085, 0), (0.092, 0.085), (0.120, 0.120), (0.150, 0.175), (0.153, 0.230), (0.128, 0.285), (0.104, 0.325), (0.104, 0.400), (0.100, 0.485)]
bord = lisse([(x, y, 0) for x, y in g], pas=9)[:, :2]
c = contour(np.vstack([bord, [(-x, y) for x, y in bord[::-1]]]), [0.022] + [0] * (len(bord) - 2) + [0.022] * 2 + [0] * (len(bord) - 2) + [0.022], 4)
dn = dossier(P, c, (0, 0.480, -0.128), dd, ep=0.062)
dossier(P, voute(0.112, 0.100, 0.300, 0.110, 0.024), v(0, 0.480, -0.128) + dd * 0.505, dd, ep=0.062)
for h in (0.10, 0.40, 0.62):
    q = v(0, 0.480, -0.128) + dd * h - dn * 0.064
    P("fixe", cylindre(q, q - dn * 0.060, 0.0240, 12), "noir", dens=0.5)

# ---------- came et disque derrière le dossier ----------
XC = -0.200
sect = [(-0.080, 0.700)] + [(-0.300 + 0.300 * math.cos(a), 0.700 + 0.290 * math.sin(a)) for a in np.radians(np.arange(10, 171, 10))] + [(-0.590, 0.700)]
P("fixe", plaque(sect, 0.012, (XC + 0.060, 0, 0), Z, Y), "laque")
P("fixe", tourne([(0, 0), (0.128, 0), (0.134, 0.005), (0.134, 0.030), (0.128, 0.035), (0, 0.035)], (XC - 0.045, 0.900, -0.060), X, 36), "noir")
P("fixe", cylindre((XC - 0.060, 0.900, -0.060), (XC + 0.110, 0.900, -0.060), 0.0200, 14), "noir")
P("fixe", poulie((-0.070, 0.750, -0.420), X, 0.050), "laque")
q = loc(EC, 0.860, 0.080)
P("fixe", poulie(q, tour.TU, 0.045), "laque")
P("fixe", plaque(contour([(0.020, -0.090), (0.080, -0.060), (0.110, 0.030), (0.070, 0.090), (0.020, 0.090)], 0.015, 3) + [0, 0.860], 0.008, loc(EC, 0, 0) + tour.TU * 0.022, TN, Y), "orange", dens=0.6)
P("fixe", tube([q - v(0, 0.044, 0), (XC - 0.020, 0.780, -0.060)], 0.0035, 6), "caoutchouc", dens=0.3)
P("fixe", tube([loc(0.030, YA - 0.02, -NA + 0.050), q - TN * 0.042], 0.0035, 6), "caoutchouc", dens=0.3)

# ---------- leviers : axe derrière le poteau arrière, bras coudés, poignées, contrepoids ----------
KY, KZ = 0.535, -0.765
P("fixe", cylindre((0, 0.350, ZA), (0, 0.545, ZA), 0.0470, 22), "noir")
P("fixe", plaque(contour([(ZA - 0.030, 0.360), (ZA - 0.115, 0.360), (ZA - 0.130, 0.420), (ZA - 0.115, KY + 0.030), (ZA - 0.050, KY + 0.045), (ZA - 0.030, 0.500)][::-1], 0.020, 4), 0.100, (0, 0, 0), Z, Y), "noir")
P("bascule", cylindre((-0.232, KY, KZ), (0.232, KY, KZ), 0.0200, 16), "noir")
for s in (-1, 1):
    x = s * 0.230
    P("bascule", tourne([(0.022, 0), (0.026, 0.004), (0.024, 0.016), (0, 0.020)], (x, KY, KZ), (s, 0, 0), 18), "laque", dens=0.7)
    t = lisse([(x, KY, KZ), (x + s * 0.004, 0.600, -0.560), (x + s * 0.012, 0.655, -0.350), (x + s * 0.022, 0.685, -0.258), (x + s * 0.034, 0.745, -0.225), (x + s * 0.052, 0.775, -0.170), (x + s * 0.066, 0.812, -0.075)], pas=6)
    P("bascule", tube(t, 0.0250, 16, (None, "plat")), "noir")
    a, b = v(s * 0.296, 0.806, -0.090), v(s * 0.302, 0.918, 0.155)
    w = unit(b - a)
    P("bascule", tube([a, b + w * 0.02], 0.0165, 14), "noir")
    P("bascule", tourne([(0.017, 0), (0.028, 0.002), (0.028, 0.030), (0.025, 0.034), (0.017, 0.036)], a - w * 0.010, w, 18), "laque", dens=0.7)
    P("bascule", boulon(a + v(s * 0.027, 0.006, 0.006), (s, 0, 0), 0.0090, 0.006), "chrome", dens=0.5)
    # poignée évasée
    n = 9
    ax = lisse([b - w * 0.010, b + w * 0.060, b + w * 0.115 + v(0, -0.004, 0), b + w * 0.150 + v(0, -0.012, 0)], pas=6)
    P("bascule", tube(ax, 0.0215, 16, (None, "dome")), "caoutchouc")
    P("bascule", tourne([(0.0215, 0), (0.030, 0.004), (0.034, 0.014), (0.030, 0.024), (0.0215, 0.030)], b - w * 0.012, w, 20), "caoutchouc")
P("bascule", tube([(0, KY, KZ), (0, 0.548, -0.900), (0, 0.555, -1.030)], 0.0230, 14), "noir")
P("bascule", cylindre((-0.145, 0.555, -1.040), (0.145, 0.555, -1.040), 0.0500, 26), "noir")
A, B = v(0.302, 0.918, 0.155), v(0.303, 0.967, 0.262)
INFOS = {
    "bascule": {"pivot": [0, KY, KZ], "axe": [1, 0, 0], "angle": 23, "cables": [], "prise": [arr(A), arr(B)]},
    "pile": {"cable": arr(tour.loc(0, tour.yt + 0.044, -0.129)), "haut": arr(tour.loc(0, YA, -0.129)), "course": 0.30},
    "fondu": {"tour": ["cote", [-0.7, 0, 0.7]], "pile": ["cote", [-0.7, 0, 0.7]]},
    "sol": [-1.25, -1.35, 0.60, 0.95],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "bascule"))
