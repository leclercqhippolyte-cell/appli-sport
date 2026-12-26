"""Chest press classique des salles Basic-Fit (Matrix Aura G3-S10), modélisée dans Blender.

    python tools/machines/chest_press_haut.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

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

M = Machine("chest-press-haut")
P = M.pose
tour = Tour(M, (-0.788, 0, -0.053), (0.819, 0, -0.574), haut=-0.245)
loc, TN = tour.loc, tour.TN
tour.arche()
tour.socle(-0.170)
tour.coiffe()
tour.coiffe(arriere=True)
tour.carenage()
tour.pile()
tour.fiche(-0.157, 0.960)
tour.gourde(1, 0.945)
YA, NA = tour.renvoi()

# ---------- châssis : tube du dossier cintré jusqu'à l'axe des bras, montant arrière, poutres vers la tour ----------
ZD, ZA = -0.270, -0.940
P("fixe", tube(lisse([(0, 0.012, ZD), (0, 0.440, -0.430), (0, 1.210, -0.690), (0, 1.360, -0.745), (0, 1.480, -0.785), (0, 1.590, -0.795), (0, 1.690, -0.755), (0, 1.800, -0.650)], pas=6), 0.0390, 18), "noir")
P("fixe", tube(lisse([(0, 0.012, ZA), (0, 0.600, ZA), (0, 1.060, ZA), (0, 1.140, -0.925), (0, 1.205, -0.880), (0, 1.262, -0.735)], pas=7), 0.0390, 18), "noir")
for z in (ZD, ZA):
    P("fixe", pied(0, z, 0.0395), "caoutchouc", dens=0.6)
a = loc(EC, 0.790, 0.010)
poutre(P, lisse([a, a + TN * 0.100 + v(0, 0, -0.030), (-0.300, 0.790, -0.720), (0, 0.790, ZA)], pas=7), 0.048, 0.088)
patte(P, a + TN * 0.020, TN, 0.095, 0.096, 0.058, "orange")
patte(P, (-0.036, 0.790, ZA + 0.026), (-0.82, 0, 0.57), 0.090, 0.096, 0.058, "noir")
a = loc(EC, 0.135, 0.010)
poutre(P, lisse([a, a + TN * 0.150, (-0.550, 0.135, -0.400), (-0.250, 0.135, -0.330), (0, 0.135, -0.330)], pas=7), 0.048, 0.088)
patte(P, a + TN * 0.025, TN, 0.095, 0.096, 0.058, "orange")
poutre(P, [(0, 0.135, -0.310), (0, 0.135, ZA)], 0.046, 0.082)
poutre(P, [(0, 0.160, -0.320), (0, 0.160, -0.060)], 0.044, 0.076)
colonne(P, (0, 0, 0), (0, 0.330, -0.115), (0, 0.440, -0.155), r=0.0380, cote=1)
siege(P, -0.340, 0.020, 0.500, 0.175, 0.160, pente=0.10, bosse=0.014, ep=0.060, creux=0.016)
g = contour([(-0.660, 0.175), (-0.585, 0.175), (-0.560, 0.270), (-0.510, 0.300), (-0.470, 0.270), (-0.445, 0.175), (-0.370, 0.175), (-0.420, 0.420), (-0.500, 0.450), (-0.590, 0.360)], [0, 0, 0.04, 0.04, 0.04, 0, 0, 0.03, 0.04, 0.09], 4)
for x in (-0.030, 0.030):
    P("fixe", plaque(g, 0.008, (x, 0, 0), Z, Y), "noir")

# ---------- dossier galbé et appui-tête, inclinés de 18 degrés ----------
dd = unit(v(0, 0.470, -0.156))
h = [(0.095, 0), (0.100, 0.085), (0.126, 0.120), (0.152, 0.175), (0.154, 0.230), (0.128, 0.285), (0.106, 0.325), (0.106, 0.410), (0.102, 0.495)]
bord = lisse([(x, y, 0) for x, y in h], pas=9)[:, :2]
c = contour(np.vstack([bord, [(-x, y) for x, y in bord[::-1]]]), [0.022] + [0] * (len(bord) - 2) + [0.022] * 2 + [0] * (len(bord) - 2) + [0.022], 4)
o = v(0, 0.470, -0.322)
dn = dossier(P, c, o, dd, ep=0.062)
dossier(P, voute(0.118, 0.106, 0.290, 0.115, 0.024), o + dd * 0.515, dd, ep=0.062)
for s in (0.10, 0.40, 0.62):
    q = o + dd * s - dn * 0.064
    P("fixe", cylindre(q, q - dn * 0.050, 0.0240, 12), "noir", dens=0.5)

# ---------- came sous le siège et câble de la tour ----------
Q = v(-0.690, 0.440, -0.400)
P("fixe", tourne([(0, 0), (0.138, 0), (0.144, 0.005), (0.144, 0.034), (0.138, 0.039), (0, 0.039)], Q, X, 38), "noir")
P("fixe", cylindre(Q, (0, 0.440, -0.425), 0.0190, 14), "noir")
q = loc(EC, 0.440, 0)
for y in (0.350, 0.540):
    P("fixe", tube(lisse([v(q[0], y, q[2]), v(q[0], y, q[2]) + TN * 0.060, (Q[0] - 0.030, 0.440 + (y - 0.440) * 0.35, Q[2])], pas=8), 0.0160, 10), "noir", dens=0.6)
P("fixe", tube([loc(0.030, YA - 0.02, -NA + 0.050), Q + v(0.018, 0.020, 0.140)], 0.0035, 6), "caoutchouc", dens=0.3)

# ---------- arceau des bras : axe en haut, deux entretoises, poignées à double prise ----------
KY, KZ = 1.830, -0.470
P("fixe", plaque(contour([(-0.825, 1.792), (-0.440, 1.796), (-0.430, 1.862), (-0.600, 1.905), (-0.780, 1.905), (-0.830, 1.870)], [0.03, 0.03, 0.02, 0.05, 0.04, 0.04], 5), 0.088, (0, 0, 0), Z, Y), "noir")
P("fixe", boulon((0.045, 1.868, -0.640), X, 0.0170, 0.008), "laque", dens=0.6)
P("bascule", cylindre((-0.165, KY, KZ), (0.165, KY, KZ), 0.0330, 20), "noir")
arc = [(0.520, 0.940, -0.318), (0.514, 1.050, -0.322), (0.495, 1.210, -0.332), (0.460, 1.400, -0.350), (0.392, 1.560, -0.372), (0.258, 1.684, -0.398), (0.110, 1.735, -0.412)]
P("bascule", tube(lisse(arc + [(-x, y, z) for x, y, z in arc[::-1]], pas=6), 0.0285, 18, ("plat", "plat")), "noir")
for s in (-1, 1):
    P("bascule", tube([(s * 0.108, KY - 0.004, KZ + 0.004), (s * 0.096, 1.735, -0.402)], 0.0245, 14, ("dome", None)), "noir")
    t = lisse([(s * 0.512, 0.990, -0.322), (s * 0.480, 0.992, -0.302), (s * 0.400, 1.012, -0.284), (s * 0.335, 1.018, -0.275), (s * 0.296, 0.995, -0.271), (s * 0.284, 0.945, -0.270), (s * 0.284, 0.850, -0.270)], pas=7)
    P("bascule", tube(t, 0.0165, 14), "caoutchouc")
    P("bascule", tourne([(0.0165, 0), (0.0205, 0.002), (0.0205, 0.012), (0.0165, 0.014)], (s * 0.482, 0.990, -0.303), (-s, 0.1, 0.24), 16), "chrome", dens=0.7)
    P("bascule", tourne([(0.0165, 0), (0.0200, 0.002), (0.0200, 0.024), (0.0165, 0.027), (0, 0.028)], (s * 0.284, 0.852, -0.270), (0, -1, 0), 16), "chrome", dens=0.7)
P("bascule", pave((0, 1.665, -0.415), (0.130, 0.080, 0.050), X, unit(v(0, 1, 0.3)), r=0.02, ch=0.005), "noir")
# levier du câble, reculé de 32° par rapport à l'image : bras poussés, il passe derrière la tête et non dedans
def recul(p, a=math.radians(32), libre=False):
    y, z = (p[1], p[2]) if libre else (p[1] - KY, p[2] - KZ)
    y, z = y * math.cos(a) + z * math.sin(a), z * math.cos(a) + y * math.sin(a)
    return (p[0], y, z) if libre else (p[0], y + KY, z + KZ)


P("bascule", balaye([(0, 1.690, -0.440), recul((0, 1.480, -0.585))], rect(0.040, 0.034, 0.006), X), "noir")
P("bascule", tourne([(0, 0), (0.052, 0), (0.056, 0.004), (0.056, 0.044), (0.052, 0.048), (0, 0.048)], recul((-0.024, 1.425, -0.628)), X, 26), "laque")
P("bascule", plaque(contour([recul((0, y, z))[:0:-1] for z, y in ((-0.700, 1.390), (-0.640, 1.370), (-0.560, 1.440), (-0.560, 1.500), (-0.610, 1.510))], 0.02, 3), 0.060, (0, 0, 0), Z, Y), "noir")
P("bascule", cylindre(recul((0, 1.505, -0.545)), recul((0, 1.478, -0.490)), 0.0100, 12), "noir", dens=0.6)
P("bascule", tourne([(0.010, 0), (0.021, 0.006), (0.021, 0.018), (0.010, 0.024), (0, 0.025)], recul((0, 1.478, -0.490)), recul((0, -0.44, 0.90), libre=True), 18), "jaune")
P("fixe", tube([(0, 1.380, -0.655), (0, 1.260, -0.655)], 0.0040, 6), "caoutchouc", dens=0.3)
INFOS = {
    "bascule": {"pivot": [0, KY, KZ], "axe": [-1, 0, 0], "angle": 27, "cables": [], "prise": [[0.450, 1.000, -0.297], [0.345, 1.018, -0.277]]},
    "pile": {"cable": arr(tour.loc(0, tour.yt + 0.044, -0.129)), "haut": arr(tour.loc(0, YA, -0.129)), "course": 0.32},
    "fondu": {"tour": ["cote", [-0.7, 0, 0.7]], "pile": ["cote", [-0.7, 0, 0.7]]},
    "sol": [-1.20, -1.35, 0.65, 0.65],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "bascule"))
