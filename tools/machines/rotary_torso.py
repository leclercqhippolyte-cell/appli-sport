"""Machine à rotation du buste des salles Basic-Fit (Matrix Aura G3-S55), modélisée dans Blender.

    python tools/machines/rotary_torso.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur l'image officielle de la machine. Repère du pratiquant : origine au sol, sur l'axe de rotation,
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

M = Machine("rotation-buste")
P = M.pose
tour = Tour(M, (0.032, 0, 0.940), (0, 0, -1), haut=0, base=0.195)
loc, TN = tour.loc, tour.TN
tour.arche()
tour.socle(-0.170)
tour.coiffe()
tour.coiffe(arriere=True)
tour.carenage()
tour.pile()
tour.fiche(-0.157, 1.180)
tour.gourde(-1, 1.215)
YA, NA = tour.renvoi()

# ---------- colonne, pieds cintrés, poutre vers la tour ----------
P("fixe", cylindre((0, 0.022, 0), (0, 0.345, 0), 0.0365, 22), "noir")
P("fixe", cylindre((0, 0.120, 0), (0, 0.128, 0), 0.0520, 22), "noir", dens=0.6)
for s in (-1, 1):
    P("fixe", tube(lisse([(0, 0.232, 0), (s * 0.110, 0.238, 0), (s * 0.190, 0.232, 0), (s * 0.250, 0.200, 0), (s * 0.286, 0.140, 0), (s * 0.294, 0.080, 0), (s * 0.294, 0.012, 0)], pas=7), 0.0320, 16), "noir")
    P("fixe", pied(s * 0.294, 0, 0.0325), "caoutchouc", dens=0.6)
    for y in (0.045, 0.080):
        P("fixe", boulon((s * 0.036, y, 0), (s, 0, 0), 0.0080, 0.008), "chrome", dens=0.4)
a = v(0.080, 0.262, 0.930)
P("fixe", balaye([(0.300, 0.250, 0.940), (-0.236, 0.250, 0.940)], rect(0.052, 0.086, 0.012), Y, (None, None)), "orange")
poutre(P, [a, (0, 0.262, 0)], 0.056, 0.092)
patte(P, a - v(0, 0, 0.020), (-0.085, 0, -0.996), 0.090, 0.100, 0.066, "orange")
P("fixe", tube([(0.010, 0.012, 0.300), (0.010, 0.240, 0.300)], 0.0300, 14), "noir")
P("fixe", pied(0.010, 0.300, 0.0305), "caoutchouc", dens=0.5)
# barre basse, repose-pieds, plateau d'accès
poutre(P, [(0.055, 0.120, 0.760), (0.010, 0.120, 0.300)], 0.044, 0.060)
for z, x in ((0.700, 0.050), (0.480, 0.028)):
    P("fixe", tube([(x, 0.120, z), (x, 0.240, z)], 0.0190, 12), "noir", dens=0.6)
for s in (-1, 1):
    P("fixe", tube([(0.030, 0.130, 0.500), (0.030 + s * 0.260, 0.130, 0.520)], 0.0200, 14, (None, "dome")), "caoutchouc")
P("fixe", plaque(contour([(-0.260, -0.190), (0.150, -0.190), (0.190, -0.060), (0.150, 0.120), (-0.150, 0.120), (-0.260, 0.020)], 0.050, 5), 0.008, (0, 0.140, 0), X, (0, 0, -1)), "laque")
P("fixe", cylindre((0.060, 0.060, 0.130), (0.060, 0.135, 0.130), 0.0360, 18), "noir", dens=0.6)

# ---------- siège sur son tube cintré, coussins des cuisses en V ----------
P("fixe", tube(lisse([(0.008, 0.250, 0.290), (0.008, 0.330, 0.285), (0.006, 0.420, 0.240), (0.004, 0.478, 0.150), (0.002, 0.490, 0.050), (0, 0.490, -0.120)], pas=7), 0.0350, 18, (None, "dome")), "noir")
siege(P, -0.200, 0.190, 0.605, 0.175, 0.185, pente=-0.03, bosse=0.020, ep=0.062, creux=0.022)
P("fixe", tube(lisse([(0.012, 0.262, 0.330), (0.013, 0.330, 0.365), (0.014, 0.420, 0.390), (0.014, 0.560, 0.390)], pas=7), 0.0310, 16, (None, "dome")), "noir")
for s in (-1, 1):
    h = math.radians(30)
    e1 = v(s * math.sin(h), 0, math.cos(h))  # du creux des cuisses vers les genoux
    cc = contour([(-0.135, -0.120), (0.145, -0.120), (0.145, 0.020), (0.090, 0.115), (-0.040, 0.125), (-0.135, 0.050)], [0.030, 0.030, 0.080, 0.070, 0.080, 0.080], 7)
    o = v(0.014 + s * 0.100, 0.585, 0.375)
    ext = np.cross(e1, Y)  # vers la droite du déplacement
    if ext[0] * s < 0:
        cc, e1 = (cc * [-1, 1])[::-1], -e1
    P("fixe", coussin(cc, 0.060, o, e1, Y, 0.012), "sellerie", lisse=60)
    P("fixe", cylindre((0.014, 0.560, 0.385), o, 0.0220, 12), "noir", dens=0.5)

# ---------- partie tournante : tube en équerre, dossier, appuis des bras ----------
RP = 0.350  # distance du montant à l'axe
P("fixe", tourne([(0, 0), (0.185, 0), (0.188, 0.003), (0.188, 0.009), (0.185, 0.012), (0, 0.012)], (0, 0.325, 0), Y, 40), "laque")
for a in np.radians(np.arange(150, 392, 12)):
    P("fixe", cylindre((0.165 * math.cos(a), 0.3365, 0.165 * math.sin(a)), (0.165 * math.cos(a), 0.3385, 0.165 * math.sin(a)), 0.0065, 8), "gris", dens=0.4)
P("bascule", tourne([(0.030, 0), (0.044, 0.004), (0.044, 0.024), (0.030, 0.028)], (0, 0.344, 0), Y, 22), "noir")
P("bascule", tube(lisse([(0, 0.402, 0.105), (0, 0.402, 0), (0, 0.402, -0.180), (0, 0.415, -0.265), (0, 0.465, -0.330), (0, 0.550, -RP), (0, 0.800, -RP), (0, 1.195, -RP)], pas=7), 0.0400, 20, ("dome", "dome")), "noir")
P("bascule", tourne([(0.034, 0), (0.034, 0.016), (0.012, 0.018), (0.012, 0.042), (0, 0.043)], (0, 0.436, 0), Y, 18), "laque", dens=0.6)
dossier(P, voute(0.150, 0.150, 0.315, 0.150, 0.030, n=8), (0, 0.925, -0.215), unit(v(0, 1, -0.02)), ep=0.075, groupe="bascule")
for y in (0.985, 1.115):
    P("bascule", pave((0, y, -0.306), (0.170, 0.036, 0.040), r=0.006), "noir", dens=0.6)
    for s in (-1, 1):
        P("bascule", boulon((s * 0.100, y, -0.302), (0, 0, -1), 0.0100, 0.007), "chrome", dens=0.4)
for s in (-1, 1):
    h = math.radians(50)
    w = v(s * math.sin(h), 0, math.cos(h))
    a = v(0, 0.872, -RP)
    b = a + w * 0.640
    P("bascule", tube([a, b], 0.0240, 16, (None, "dome")), "noir")
    # coussin arrondi posé sur le tube
    t0, t1 = a + w * 0.270 + v(0, 0.035, 0), a + w * 0.660 + v(0, 0.035, 0)
    P("bascule", tourne([(0, 0), (0.040, 0.002), (0.056, 0.016), (0.062, 0.045), (0.064, 0.195), (0.062, 0.345), (0.056, 0.374), (0.040, 0.388), (0, 0.390)], t0, unit(t1 - t0), 26), "sellerie", lisse=60)

# câble : poulies au pied de la tour
P("fixe", poulie((0.105, 0.150, 0.880), Z, 0.048), "laque")
P("fixe", tube([(0.105, 0.150, 0.880), (0.105, 0.300, 0.900)], 0.0040, 6), "caoutchouc", dens=0.3)
INFOS = {
    "bascule": {"pivot": [0, 0, 0], "axe": [0, 1, 0], "angle": 40, "cables": []},
    "pile": {"cable": arr(tour.loc(0, tour.yt + 0.044, -0.129)), "haut": arr(tour.loc(0, YA, -0.129)), "course": 0.32},
    "fondu": {"tour": ["face"], "pile": ["face"]},
    "sol": [-0.75, -0.80, 0.85, 1.45],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "bascule"))
