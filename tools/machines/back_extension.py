"""Machine à lombaires des salles Basic-Fit (Matrix Aura G3-S52), modélisée dans Blender.

    python tools/machines/back_extension.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur l'image officielle de la machine. Repère du pratiquant : origine au sol, à la verticale du siège,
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

M = Machine("lombaires")
P = M.pose
tour = Tour(M, (-0.459, 0, 0.644), (0.809, 0, -0.588), haut=0)
loc, TN = tour.loc, tour.TN
tour.arche()
tour.socle(-0.170)
tour.coiffe()
tour.coiffe(arriere=True)
tour.carenage()
tour.pile()
tour.fiche(-0.157, 1.180)
tour.gourde(-1, 0.905)
YA, NA = tour.renvoi()

# ---------- châssis : poteau de l'axe C, pieds avant A et arrière B sous le siège, poutres vers la tour ----------
A, B, C = v(0, 0, 0.233), v(0.008, 0, -0.163), v(-0.338, 0, -0.140)
KX, KY, KZ = -0.420, 0.855, -0.100  # axe du levier, à hauteur des hanches
a = loc(EC, 0.140, 0.010)
poutre(P, lisse([a, a + TN * 0.150, (-0.430, 0.140, 0.080), C + v(0, 0.140, 0)], pas=7), 0.048, 0.088)
patte(P, a + TN * 0.025, TN, 0.085, 0.096, 0.058, "orange")
a = loc(EC, 0.665, 0.010)
poutre(P, lisse([a, a + TN * 0.090, (-0.500, 0.665, 0.130), (-0.400, 0.665, -0.100)], pas=7), 0.044, 0.080)
patte(P, a + TN * 0.015, TN, 0.070, 0.088, 0.054, "orange", bouts=1)
a = loc(EC, 0.430, 0)
P("fixe", tube(lisse([a, (-0.520, 0.440, 0.235), (-0.485, 0.420, 0.180), (-0.470, 0.350, 0.150), (-0.465, 0.150, 0.140)], pas=7), 0.0330, 16), "noir")
P("fixe", tube([C + v(0, 0.012, 0), (-0.345, 0.500, -0.110), (-0.352, 0.810, -0.070)], 0.0370, 18, (None, "dome")), "noir")
P("fixe", tube([B + v(0, 0.012, 0), (0.004, 0.180, -0.150), (0, 0.600, -0.085)], 0.0360, 18), "noir")
P("fixe", tube([A + v(0, 0.012, 0), A + v(0, 0.540, 0.020)], 0.0370, 18), "noir")
for q in (A, B, C):
    P("fixe", pied(q[0], q[2], 0.0375), "caoutchouc", dens=0.6)
poutre(P, [A + v(0, 0.130, 0), B + v(0, 0.130, 0)], 0.046, 0.082)
poutre(P, [C + v(0, 0.170, 0), B + v(0, 0.170, 0.010)], 0.046, 0.082)
poutre(P, [(-0.342, 0.500, -0.110), (0.002, 0.500, -0.100)], 0.044, 0.076)
patte(P, C + v(0.035, 0.170, 0), X, 0.080, 0.090, 0.056, "noir")
P("fixe", plaque(contour([(0.215, 0.260), (0.330, 0.400), (0.235, 0.520), (0.215, 0.500)], [0.01, 0.01, 0.01, 0.01], 3), 0.012, (0, 0, 0), Z, Y), "noir")

# tube du siège et du repose-pieds, coulisse chromée
d = unit(v(0, -0.46, 0.49))
H = v(0, 0.520, 0.300)
P("fixe", tube(lisse([(0, 0.655, -0.250), (0, 0.610, -0.090), (0, 0.560, 0.170), H + v(0, 0.012, -0.030), H + d * 0.060, H + d * 0.215], pas=7), 0.0380, 18, ("dome", None)), "noir")
P("fixe", tourne([(0.038, 0), (0.044, 0.003), (0.044, 0.022), (0.030, 0.026)], H + d * 0.205, d, 20), "laque")
P("fixe", cylindre(H + d * 0.20, H + d * 0.655, 0.0265, 18), "chrome")
G = H + d * 0.400  # chariot du repose-pieds
P("fixe", cylindre(G - d * 0.055, G + d * 0.075, 0.0370, 20), "noir")
q = G + v(0.034, 0.020, 0.010)
P("fixe", cylindre(q, q + v(0.040, 0.012, 0), 0.0070, 10), "chrome", dens=0.5)
P("fixe", tourne([(0.010, 0), (0.021, 0.006), (0.021, 0.018), (0.010, 0.024), (0, 0.025)], q + v(0.034, 0.010, 0), (0.96, 0.28, 0), 18), "jaune")
R = G + v(0, 0.030, 0.050)  # milieu du plateau
e = unit(v(0, 0.30, 0.95))
P("fixe", plaque(contour([(-0.190, -0.130), (0.190, -0.130), (0.190, 0.130), (-0.190, 0.130)], 0.030, 5), 0.010, R, X, e), "laque")
P("fixe", plaque(contour([(-0.180, -0.120), (0.180, -0.120), (0.180, 0.120), (-0.180, 0.120)], 0.026, 4), 0.004, R + unit(v(0, 0.95, -0.30)) * 0.007, X, e), "caoutchouc")
for s in (-1, 1):
    t = lisse([G + v(s * 0.030, 0.000, 0), R + v(s * 0.050, 0.030, -0.010), R + v(s * 0.058, 0.115, -0.045), R + v(s * 0.090, 0.160, -0.040), R + v(s * 0.150, 0.165, -0.020), R + v(s * 0.200, 0.160, -0.005)], pas=7)
    P("fixe", tube(t, 0.0190, 14, (None, None)), "caoutchouc")
    P("fixe", tourne([(0.019, 0), (0.0215, 0.002), (0.0215, 0.022), (0.018, 0.025), (0, 0.026)], t[-1], unit(t[-1] - t[-2]), 16), "chrome", dens=0.7)

# ---------- siège creusé, poignées, coussin lombaire ----------
siege(P, -0.250, 0.150, 0.745, 0.165, 0.180, pente=-0.02, bosse=0.022, ep=0.085, creux=0.022)
for s in (-1, 1):
    a, b = v(s * 0.290, 0.752, 0.050), v(s * 0.290, 0.757, 0.215)
    P("fixe", tube(lisse([(s * 0.110, 0.645, -0.060), (s * 0.200, 0.640, -0.090), (s * 0.255, 0.660, -0.080), (s * 0.282, 0.725, -0.010), a, a + (b - a) * 0.2], pas=7), 0.0130, 12), "noir")
    manche(P, a, b, 0.0170)
    P("fixe", pave((s * 0.215, 0.752, -0.330), (0.070, 0.080, 0.110), Z, Y, r=0.018, ch=0.005), "laque")
    P("fixe", boulon((s * 0.252, 0.735, -0.345), (s, 0, 0), 0.0100, 0.007), "chrome", dens=0.5)
poutre(P, [(-0.215, 0.735, -0.335), (0.215, 0.735, -0.335)], 0.070, 0.022)
P("fixe", tube([(0, 0.655, -0.240), (0, 0.735, -0.330)], 0.0260, 14), "noir")
P("fixe", tourne([(0, 0), (0.045, 0.002), (0.062, 0.018), (0.070, 0.060), (0.074, 0.180), (0.070, 0.300), (0.062, 0.342), (0.045, 0.358), (0, 0.360)], (-0.180, 0.835, -0.310), X, 28), "sellerie", lisse=60)

# ---------- levier : came, bras, boudin du haut du dos, contrepoids ----------
P("fixe", cylindre((KX - 0.075, KY, KZ), (KX + 0.075, KY, KZ), 0.0240, 16), "noir")
P("fixe", plaque(contour([(KZ - 0.060, 0.640), (KZ + 0.050, 0.640), (KZ + 0.060, KY + 0.030), (KZ + 0.020, KY + 0.062), (KZ - 0.050, KY + 0.050)], [0.02, 0.02, 0.03, 0.03, 0.03], 5), 0.050, (KX + 0.052, 0, 0), Z, Y), "noir")
came = contour([(0.400, 0.780), (0.340, 0.842), (0.245, 0.914), (0.110, 0.968), (0.030, 1.004), (-0.110, 0.903), (-0.155, 0.840), (-0.085, 0.622), (0.010, 0.620), (0.110, 0.538), (0.225, 0.560), (0.290, 0.670)], [0.03, 0.05, 0.08, 0.05, 0.02, 0.03, 0.04, 0.02, 0.03, 0.03, 0.05, 0.04], 5)
P("bascule", plaque(came, 0.012, (-0.545, 0, 0), Z, Y), "laque")
arc = [(KZ + 0.330 * math.cos(a), KY + 0.150 * math.sin(a) + 0.02) for a in np.radians(np.arange(-20, 100, 10))]
P("bascule", balaye([(-0.520, y, z) for z, y in arc], rect(0.034, 0.040, 0.004, 1), X), "noir", dens=0.7)
P("bascule", tourne([(0.010, 0), (0.021, 0.006), (0.021, 0.018), (0.010, 0.024), (0, 0.025)], (-0.500, 0.955, 0.045), X, 18), "jaune")
P("bascule", cylindre((-0.540, KY, KZ), (KX - 0.02, KY, KZ), 0.0420, 20), "noir")
E = v(KX, 1.255, -0.240)
P("bascule", balaye([(KX, KY - 0.03, KZ + 0.008), E], rect(0.040, 0.072, 0.010), X, (None, None)), "noir")
P("bascule", tourne([(0.012, 0), (0.026, 0.004), (0.027, 0.016), (0.020, 0.022), (0, 0.023)], (KX + 0.078, KY, KZ), X, 20), "jaune")
P("bascule", boulon((KX + 0.100, KY, KZ), X, 0.0110, 0.006), "chrome", dens=0.5)
P("bascule", tourne([(0, 0), (0.072, 0), (0.076, 0.003), (0.076, 0.009), (0.072, 0.012), (0, 0.012)], v(KX - 0.034, 1.222, -0.215), X, 30), "laque")
for a in np.radians(np.arange(60, 260, 25)):
    P("bascule", boulon((KX - 0.021, 1.222 + 0.060 * math.sin(a), -0.215 - 0.060 * math.cos(a) * -1), X, 0.0050, 0.003), "acier", dens=0.4)
P("bascule", plaque(contour([(-0.180, 1.175), (-0.330, 1.270), (-0.345, 1.335), (-0.300, 1.350), (-0.190, 1.280)], [0.03, 0.02, 0.02, 0.02, 0.03], 4), 0.014, (KX + 0.026, 0, 0), Z, Y), "noir")
P("bascule", tourne([(0.010, 0), (0.021, 0.006), (0.021, 0.018), (0.010, 0.024), (0, 0.025)], (KX + 0.034, 1.245, -0.212), X, 18), "jaune")
P("bascule", cylindre((KX - 0.01, 1.310, -0.312), (-0.330, 1.310, -0.312), 0.0200, 16), "chrome", dens=0.7)
P("bascule", tourne([(0, 0), (0.040, 0.002), (0.056, 0.016), (0.062, 0.050), (0.073, 0.220), (0.077, 0.400), (0.074, 0.590), (0.068, 0.670), (0.052, 0.700), (0.026, 0.706), (0.024, 0.710), (0, 0.711)], (-0.355, 1.310, -0.312), X, 30), "sellerie", lisse=60)
t = lisse([(KX, KY + 0.005, KZ), (KX, 0.868, -0.020), (KX, 0.862, 0.060), (KX, 0.810, 0.120), (KX, 0.640, 0.200)], pas=7)
P("bascule", tube(t, 0.0240, 16, (None, "plat")), "noir")
P("bascule", cylindre((KX - 0.090, 0.630, 0.205), (KX + 0.090, 0.630, 0.205), 0.0560, 26), "noir")
# câble
q = loc(EC, 0.390, 0.095)
P("fixe", poulie(q, tour.TU, 0.042), "laque")
P("fixe", plaque(contour([(0.020, -0.045), (0.120, -0.045), (0.120, 0.045), (0.020, 0.060)], 0.012, 3) + [0, 0.390], 0.006, loc(EC, 0, 0) + tour.TU * 0.020, TN, Y), "orange", dens=0.6)
P("fixe", tube([q + TN * 0.038, (-0.530, 0.700, 0.240)], 0.0035, 6), "caoutchouc", dens=0.3)
P("fixe", tube([loc(0.030, YA - 0.02, -NA + 0.050), q - TN * 0.038], 0.0035, 6), "caoutchouc", dens=0.3)
INFOS = {
    "bascule": {"pivot": [0, KY, KZ], "axe": [-1, 0, 0], "angle": 50, "cables": []},
    "poignee": [[0.290, 0.752, 0.075], [0.290, 0.757, 0.190]],
    "pile": {"cable": arr(tour.loc(0, tour.yt + 0.044, -0.129)), "haut": arr(tour.loc(0, YA, -0.129)), "course": 0.30},
    "fondu": {"tour": ["cote", [-0.7, 0, 0.7]], "pile": ["cote", [-0.7, 0, 0.7]]},
    "sol": [-1.10, -0.80, 0.65, 1.25],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "bascule"))
