"""Machine à fessiers debout (d'après la Matrix S78), modélisée dans Blender.

    python tools/machines/glute.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur les images du catalogue Matrix ; tour de charge basse des machines Aura. Repère du pratiquant :
origine au sol, sous son bassin, z vers l'avant (les coussins des coudes), x vers sa gauche ; la tour est à sa droite.
Demande le module bpy (pip install bpy) et Pillow.
"""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atelier import Machine, balaye, boulon, contour, coussin, cylindre, lisse, pave, pied, plaque, rect, tourne, tube, unit, v  # noqa: E402
from disques import axe, caisson, cintre, gousset  # noqa: E402
from pieces import X, Y, Z, arr, manche, patte  # noqa: E402
from tour import EC, Tour  # noqa: E402

M = Machine("fessiers")
P = M.pose
tour = Tour(M, (-0.500, 0, 0.130), X, haut=-0.245)
loc, TN = tour.loc, tour.TN
tour.arche()
tour.socle(-0.170)
tour.coiffe()
tour.coiffe(arriere=True)
tour.carenage()
tour.pile()
tour.fiche(-0.157, 0.960)
YA, NA = tour.renvoi()

# ---------- plateau du pied d'appui, au bord arrière rabattu ----------
c = contour([(-0.290, -0.400), (0.290, -0.400), (0.290, 0.420), (-0.290, 0.420)], 0.03, 4)
P("fixe", plaque(c, 0.034, (0, 0.108, 0), X * np.array(-1), Z), "caoutchouc")
for i in range(18):
    P("fixe", pave((0, 0.1262, -0.350 + i * 0.043), (0.520, 0.003, 0.010), X, Y, r=0.001), "laque", dens=0.3)
P("fixe", balaye([(-0.285, 0.098, -0.405), (0.285, 0.098, -0.405)], rect(0.020, 0.080, 0.006), unit(v(0, 1, 0.8)), ("plat", "plat")), "noir")
for s in (-1, 1):
    caisson(P, [(s * 0.180, 0.066, -0.370), (s * 0.180, 0.066, 0.400)], 0.050, 0.050)
    for z in (-0.300, 0.330):
        P("fixe", pied(s * 0.180, z, 0.034), "caoutchouc", dens=0.6)
for z in (-0.080, 0.330):
    caisson(P, [(-0.480, 0.112, z), (0.200, 0.066, z)], 0.060, 0.070)

# ---------- potence des coussins : tube cintré, entretoise vers la tour ----------
XP = -0.060
cintre(P, [(XP, 0.070, 0.300), (XP, 0.070, 0.620), (XP, 0.110, 0.740), (XP, 0.240, 0.800), (XP, 0.420, 0.810), (XP, 1.120, 0.790)], 0.0420, n=22, bouts=(None, "dome"))
P("fixe", pied(XP, 0.560, 0.036), "caoutchouc", dens=0.6)
a = loc(-EC, 1.020, 0.0)
caisson(P, [(XP, 1.030, 0.790), (-0.300, 1.030, 0.740), (a[0] + 0.030, 1.030, a[2] + 0.050), (a[0], 1.030, a[2])], 0.050, 0.085)
caisson(P, [(XP, 0.760, 0.800), (XP, 1.040, 0.560)], 0.050, 0.075, haut=X)
caisson(P, [(XP, 1.085, 0.790), (XP, 1.050, 0.440)], 0.055, 0.060)
caisson(P, [(-0.200, 1.072, 0.560), (0.200, 1.072, 0.560)], 0.055, 0.045)
f = unit(v(0, 0.120, 0.340))
fn = v(0, f[2], -f[1])
for s in (-1, 1):  # coussins des coudes, légèrement en gouttière
    q = contour([(-0.085, -0.180), (0.085, -0.180), (0.075, 0.170), (-0.075, 0.170)], [0.05, 0.05, 0.04, 0.04], 5)
    P("fixe", coussin(q, 0.060, v(s * 0.185, 1.115, 0.520), X * np.array(-1.0), f, 0.004, lambda x, y: 0.9 * x * x), "sellerie", lisse=60)
    P("fixe", pave(v(s * 0.185, 1.105, 0.520), (0.130, 0.280, 0.012), X, f, r=0.006), "laque", dens=0.6)
    cintre(P, [(s * 0.185, 1.090, 0.560), (s * 0.185, 1.150, 0.720), (s * 0.185, 1.200, 0.790), (s * 0.185, 1.250, 0.800)], 0.0150, n=12)
    manche(P, (s * 0.185, 1.235, 0.797), (s * 0.185, 1.400, 0.830), 0.0175)
    P("fixe", cylindre((s * 0.185, 1.090, 0.500), (s * 0.185, 0.960, 0.470), 0.0160, 14), "caoutchouc")
    P("fixe", cylindre((s * 0.185, 0.962, 0.4705), (s * 0.185, 0.945, 0.4665), 0.0175, 14), "chrome", dens=0.7)
P("fixe", cylindre((XP + 0.030, 1.000, 0.600), (XP + 0.080, 1.000, 0.600), 0.0110, 12), "chrome", dens=0.6)
P("fixe", tourne([(0.010, 0), (0.022, 0.004), (0.024, 0.026), (0, 0.032)], (XP + 0.075, 1.000, 0.600), X, 16), "jaune", dens=0.7)

# ---------- mât du bras, derrière la tour ----------
XM, YP, ZP = -0.420, 1.480, -0.330
b = loc(EC, 1.050, 0.0)
for y in (1.120, 0.900):
    caisson(P, [(b[0], y, b[2]), (XM - 0.040, y, ZP + 0.010)], 0.060, 0.080)
caisson(P, [(XM - 0.040, 0.860, ZP), (XM - 0.040, 1.530, ZP)], 0.080, 0.050, haut=Z)
P("fixe", tourne([(0.0, -0.012), (0.100, -0.012), (0.104, -0.006), (0.104, 0.006), (0.100, 0.012), (0.0, 0.012)], (XM - 0.085, 1.010, ZP + 0.110), X, 36), "laque")
axe(P, (XM - 0.075, YP, ZP), (XM + 0.075, YP, ZP), 0.0340, "fixe")

# ---------- bras oscillant : montant et barre de poussée du pied ----------
XA = XM + 0.028
caisson(P, [(XA, 1.535, ZP), (XA, 0.700, ZP), (XA + 0.010, 0.640, ZP - 0.010)], 0.080, 0.050, "bascule", haut=Z)
caisson(P, [(XA, 0.690, ZP), (XA + 0.050, 0.640, ZP), (XA + 0.120, 0.630, ZP)], 0.060, 0.075, "bascule")
q = contour([(-0.300, -0.048), (0.120, -0.040), (0.120, 0.040), (-0.300, 0.048)], [0.02, 0.038, 0.038, 0.02], 6)
P("bascule", coussin(q, 0.058, (0, 0.632, ZP - 0.030), X, Y, 0.010), "caoutchouc", lisse=60)
P("bascule", pave((-0.100, 0.632, ZP - 0.036), (0.400, 0.070, 0.016), X, Y, r=0.006), "noir", dens=0.7)

INFOS = {
    "bascule": {"pivot": [0, YP, ZP], "axe": [1, 0, 0], "angle": 42, "cables": []},
    "pile": {"cable": arr(tour.loc(0, tour.yt + 0.044, -0.129)), "haut": arr(tour.loc(0, YA, -0.129)), "course": 0.30},
    "fondu": {"tour": ["cote", [-1, 0, 0]], "pile": ["cote", [-1, 0, 0]]},
    "sol": [-0.98, -0.80, 0.55, 1.10],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "bascule"))
