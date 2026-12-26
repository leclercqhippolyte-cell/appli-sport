"""Leg curl allongé des salles Basic-Fit (Matrix Aura G3-S73), modélisé dans Blender.

    python tools/machines/prone_leg_curl.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur l'image officielle de la machine, dont l'angle de prise de vue a été retrouvé à partir de
la tour de charge. Le banc est tourné de 39° par rapport à la tour. Origine : au sol, sous le pied central du banc ; le
pratiquant est à plat ventre, tête vers +z, la tour est à sa droite. Demande le module bpy (pip install bpy) et Pillow.
"""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atelier import Machine, arrondi, balaye, boulon, contour, coussin, cylindre, lisse, pied, plaque, poulie, rect, tourne, tube, unit, v  # noqa: E402
from tour import EC, Tour  # noqa: E402

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
M = Machine("leg-curl-allonge")
P = M.pose
BIAIS = math.radians(39.4)

# ---------- tour de charge, à droite du pratiquant ----------
tour = Tour(M, (-0.553, 0, 0.497), (math.cos(BIAIS), 0, -math.sin(BIAIS)))
loc = tour.loc
tour.arche()
tour.socle(-0.200)
tour.coiffe()
tour.coiffe(arriere=True)
tour.carenage()
tour.pile()
tour.fiche(-0.180, 1.030)
tour.gourde(1, 1.160)
YA, NA = tour.renvoi()

# ---------- bâti : poutre avant, poteau cintré sous la poitrine, pied central, poteau arrière ----------
ZA = 0.705
P("fixe", balaye([(0, 0.084, ZA), (0, 0.084, 0)], rect(0.056, 0.098, 0.012), Y, (None, None)), "noir")
ta = [(0, 0.012, ZA), (0, 0.110, ZA), (0, 0.200, 0.700), (0, 0.300, 0.655), (0, 0.420, 0.570), (0, 0.560, 0.455)]
P("fixe", tube(lisse(ta, pas=8), 0.0335, 16, (None, None)), "noir")
P("fixe", pied(0, ZA, 0.0345), "caoutchouc", dens=0.6)
P("fixe", tube([(0, 0.012, 0), (0, 0.500, 0)], 0.0400, 18, (None, None)), "noir")
P("fixe", plaque(contour([(-0.085, -0.050), (0.085, -0.050), (0.085, 0.050), (-0.085, 0.050)], 0.014, 3), 0.012, (0, 0.007, 0), X, (0, 0, -1)), "noir")
CX = -0.660
P("fixe", tube([(CX, 0.012, 0.010), (CX, 0.560, 0.010)], 0.0335, 16, (None, None)), "orange")
P("fixe", pied(CX, 0.010, 0.0345), "caoutchouc", dens=0.6)
P("fixe", balaye([(-0.030, 0.150, 0), (CX, 0.120, 0.010)], rect(0.050, 0.090, 0.012), Y, (None, None)), "orange")
pr = loc(EC, 0.230, 0.010)
P("fixe", balaye([pr, (-0.030, 0.205, 0.010)], rect(0.046, 0.080, 0.012), Y, (None, None)), "orange")
q = loc(-EC, 0.100, 0.020)
P("fixe", balaye([q, (0, 0.100, ZA - 0.020)], rect(0.046, 0.090, 0.012), Y, (None, None)), "orange")
for y in (0.105, 0.300):
    P("fixe", boulon((0.040, y, 0.004), X, 0.0110, 0.008), "chrome", dens=0.6)
# gousset plié sous les deux coussins
gousset = contour([(-0.040, 0.440), (-0.080, 0.490), (0.265, 0.585), (0.560, 0.528), (0.540, 0.490), (0.390, 0.500), (0.250, 0.490), (0.060, 0.420)], [0.01, 0.01, 0.05, 0.01, 0.01, 0.08, 0.15, 0.03], 5)
for s in (-1, 1):
    P("fixe", plaque(gousset, 0.008, (s * 0.052, 0, 0), Z, Y), "noir")

# ---------- coussins : hanches, poitrine, avant-bras ----------
def couche(z0, y0, z1, y1, l0, l1, ep, mat_r=0.030):
    """Coussin incliné du point bas-arrière au point avant, donnés sur le dessus ; l0, l1 : demi-largeurs."""
    a, b = v(0, y0, z0), v(0, y1, z1)
    e2 = unit(b - a)
    n = v(0, e2[2], -e2[1])
    H = np.linalg.norm(b - a)
    P("fixe", coussin(contour([(l0, 0), (l1, H), (-l1, H), (-l0, 0)], mat_r, 5), ep, a - n * ep, unit(np.cross(e2, n)), e2, 0.005), "sellerie", lisse=60)
    P("fixe", plaque(contour([(l0 - 0.03, 0.03), (l1 - 0.03, H - 0.03), (-l1 + 0.03, H - 0.03), (-l0 + 0.03, 0.03)], 0.02, 3), 0.010, a - n * (ep + 0.004), unit(np.cross(e2, n)), e2), "laque", dens=0.5)


couche(-0.112, 0.547, 0.274, 0.636, 0.185, 0.185, 0.050)
couche(0.320, 0.638, 0.592, 0.576, 0.150, 0.170, 0.048)
for s in (-1, 1):
    a, b = v(0, 0.400, 0.598), v(0, 0.436, 0.846)
    e2 = unit(b - a)
    n = v(0, e2[2], -e2[1])
    H = np.linalg.norm(b - a)
    c = contour([(0.060, 0), (0.060, H), (-0.060, H), (-0.060, 0)], 0.028, 5)
    P("fixe", coussin(c, 0.052, a - n * 0.054 + v(s * 0.140, 0, 0), unit(np.cross(e2, n)), e2, 0.006), "sellerie", lisse=60)
    # tube coudé qui porte le coussin et la poignée
    t = arrondi([(0, 0.330, 0.610), (s * 0.140, 0.328, 0.612), (s * 0.140, 0.362, 0.880), (s * 0.102, 0.378, 0.945), (s * 0.100, 0.500, 0.963)], [0.040, 0.050, 0.030], 14)
    P("fixe", tube(t, 0.0130, 12, (None, None)), "noir")
    a, b = v(s * 0.100, 0.412, 0.950), v(s * 0.100, 0.558, 0.976)
    d, H = unit(b - a), np.linalg.norm(b - a)
    P("fixe", tourne([(0.012, 0), (0.0210, 0.001), (0.0210, 0.012), (0.017, 0.014)], a, d, 18), "chrome", dens=0.7)
    P("fixe", tourne([(0.017, 0.013), (0.0185, H * 0.5), (0.017, H - 0.030)], a, d, 18), "caoutchouc")
    P("fixe", tourne([(0.017, H - 0.032), (0.0205, H - 0.030), (0.0205, H - 0.004), (0.018, H), (0, H + 0.001)], a, d, 18), "chrome", dens=0.7)

# ---------- bloc de l'axe des genoux, à droite : caisson, secteur de réglage, arceau, gaine de la courroie ----------
KY, KZ, XC = 0.606, -0.190, -0.345
P("fixe", plaque(contour([(0.050, 0.500), (-0.060, 0.470), (-0.200, 0.455), (-0.355, 0.620), (-0.330, 0.760), (-0.190, 0.840), (-0.060, 0.790), (0.050, 0.660)], [0.02, 0.02, 0.03, 0.05, 0.10, 0.12, 0.12, 0.05], 5), 0.012, (XC - 0.020, 0, 0), Z, Y), "laque")
P("fixe", plaque(contour([(0.040, 0.520), (-0.250, 0.520), (-0.310, 0.640), (-0.190, 0.800), (0.040, 0.650)], [0.02, 0.03, 0.05, 0.10, 0.05], 5), 0.100, (XC - 0.080, 0, 0), Z, Y, ch=0.004), "laque", dens=0.7)
P("fixe", cylindre((XC - 0.140, KY, KZ), (XC + 0.010, KY, KZ), 0.038, 20), "noir")
ab = np.radians(np.linspace(25, 172, 15))
P("fixe", balaye([(XC - 0.030, KY + 0.250 * math.sin(a), KZ - 0.250 * math.cos(a)) for a in ab], rect(0.060, 0.010, 0.003, 1), (0, 0.7, -0.7), (None, None)), "noir")
P("fixe", tube(lisse([loc(EC, 0.985, 0.010), (XC - 0.140, 0.935, 0.080), (XC - 0.060, 0.800, -0.020)], pas=8), 0.0270, 14, (None, None)), "orange")
bande = [(KZ - r * math.cos(a), KY + r * math.sin(a)) for r, A in ((0.215, np.radians(np.linspace(48, 104, 9))), (0.175, np.radians(np.linspace(104, 48, 9)))) for a in A]
P("fixe", plaque(contour(bande, 0.006, 2), 0.004, (XC - 0.011, 0, 0), Z, Y), "chrome")
for a in np.radians((52, 64, 74, 84, 94)):
    q = v(XC - 0.010, KY + 0.195 * math.sin(a), KZ - 0.195 * math.cos(a))
    P("fixe", cylindre(q, q + v(0.003, 0, 0), 0.0090, 10), "laque", dens=0.4)
P("fixe", tube([(XC - 0.060, 0.560, 0.075), (XC - 0.060, 0.725, 0.075)], 0.0450, 18, (None, "plat")), "laque")
P("fixe", tube([loc(0.040, YA - 0.020, -NA + 0.030), (XC - 0.060, 0.724, 0.075)], 0.0040, 6), "caoutchouc", dens=0.3)
P("fixe", cylindre((XC - 0.060, 0.560, 0.060), (CX, 0.540, 0.010), 0.026, 14), "orange", dens=0.7)
pg = [(XC + 0.075, 0.685, -0.142), (XC + 0.070, 0.560, -0.118), (XC + 0.055, 0.400, -0.082), (XC + 0.030, 0.260, -0.050), (XC, 0.185, -0.036), (XC - 0.070, 0.165, -0.015), (CX, 0.170, 0.010)]
P("fixe", tube(lisse(pg, pas=8), 0.0230, 14, ("dome", None)), "noir")

# ---------- levier mobile : bras, réglage, boudin derrière les chevilles ----------
XL = XC + 0.030
Q, R = v(XL, KY, KZ), v(XL, 0.585, -0.592)
P("bascule", cylindre(Q - v(0.025, 0, 0), Q + v(0.020, 0, 0), 0.0320, 18), "noir")
P("bascule", tourne([(0.022, 0), (0.030, 0.006), (0.031, 0.018), (0.024, 0.025), (0, 0.026)], Q + v(0.018, 0, 0), X, 20), "jaune")
P("bascule", balaye([Q, R], rect(0.056, 0.028, 0.006, 2), X), "noir")
P("bascule", cylindre(Q + v(-0.010, 0.030, 0.030), Q + v(-0.010, 0.028, 0.200), 0.0230, 14), "noir")
P("bascule", balaye([Q + v(-0.010, 0.020, 0), Q + v(-0.010, 0.030, 0.060)], rect(0.060, 0.022, 0.005, 1), X), "noir", dens=0.7)
a = math.radians(62)
rg = v(XC - 0.002, KY + 0.195 * math.sin(a), KZ - 0.195 * math.cos(a))
P("bascule", balaye([Q + v(-0.026, 0, 0), rg], rect(0.050, 0.010, 0.004, 1), X), "noir", dens=0.7)
P("bascule", tourne([(0.010, 0), (0.012, 0.010), (0.027, 0.016), (0.028, 0.028), (0.020, 0.034), (0, 0.035)], rg, X, 18), "jaune")
dq = R + v(-0.022, 0.008, -0.030)
P("bascule", tourne([(0, 0), (0.078, 0), (0.080, 0.003), (0.080, 0.009), (0.078, 0.012), (0, 0.012)], dq, X, 28), "chrome")
for a in np.radians(np.arange(100, 281, 26)):
    q = dq + v(0.012, 0.062 * math.cos(a), 0.062 * math.sin(a) * -1)
    P("bascule", cylindre(q, q + v(0.003, 0, 0), 0.0075, 8), "laque", dens=0.4)
P("bascule", tourne([(0.010, 0), (0.012, 0.010), (0.027, 0.016), (0.028, 0.028), (0.020, 0.034), (0, 0.035)], dq + v(0.012, 0.060, 0.010), X, 18), "jaune")
RY, RZ = 0.482, -0.522
P("bascule", balaye([R + v(0.026, 0, 0), (XL + 0.030, RY, RZ)], rect(0.080, 0.022, 0.008, 2), X), "noir")
P("bascule", boulon(R + v(0.036, 0, 0), X, 0.015, 0.009, 12), "chrome", dens=0.6)
P("bascule", cylindre((XL + 0.030, RY, RZ), (-0.190, RY, RZ), 0.028, 14), "noir")
P("bascule", tourne([(0, 0), (0.060, 0), (0.073, 0.014), (0.075, 0.040), (0.075, 0.370), (0.073, 0.396), (0.060, 0.410), (0.046, 0.411), (0.046, 0.408), (0, 0.408)], (-0.205, RY, RZ), X, 28), "sellerie", lisse=50)

arr = lambda p: np.round(p, 4).tolist()  # noqa: E731
INFOS = {
    "bascule": {"pivot": [0, KY, KZ], "axe": [1, 0, 0], "angle": 105, "cables": []},
    "poignee": [arr((0.100, 0.448, 0.956)), arr((0.100, 0.505, 0.967))],
    "pile": {"cable": arr(tour.loc(0, tour.yt + 0.044, -0.129)), "haut": arr(tour.loc(0, YA, -0.129)), "course": 0.36},
    "fondu": {"tour": ["cote", [-1, 0, 0]], "pile": ["cote", [-1, 0, 0]]},
    "sol": [-1.10, -0.70, 0.40, 1.20],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "bascule"))
