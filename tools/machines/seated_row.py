"""Rowing assis à bras divergents des salles Basic-Fit (Matrix Aura G3-S34), modélisé dans Blender.

    python tools/machines/seated_row.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes, cotes, axe et course des bras relevés sur les photos d'Hippolyte (départ et fin du mouvement), dont l'angle de
prise de vue a été retrouvé par calcul. Origine : au sol, entre les montants de la tour ; le pratiquant est assis vers
z = -0,8 et regarde vers +z, face à la tour. Demande le module bpy (pip install bpy) et Pillow.
"""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atelier import Machine, arrondi, balaye, boulon, contour, courbe, coussin, cylindre, lisse, pave, pied, plaque, poulie, rect, soudure, tourne, tube, unit, v  # noqa: E402
from tour import EC, NC, RT, Tour  # noqa: E402

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
M = Machine("rowing-assis")
P = M.pose

# ---------- tour de charge, face au pratiquant ; base cintrée du côté du carénage ----------
tour = Tour(M, (0, 0, 0), (0, 0, -1), haut=0.106)
t_arche = tour.arche()
tour.socle(-0.250)
tour.coiffe()
tour.coiffe(arriere=True)
tour.carenage()
tour.pile()
tour.fiche(-0.212, 1.035)
YA, ZA = tour.renvoi()
P("tour", balaye([(-EC, 1.392, 0), (EC, 1.392, 0)], rect(0.052, 0.120, 0.012), Y, (None, None)), "orange")
P("tour", pave((-EC + 0.012, 1.004, -0.045), (0.070, 0.130, 0.070), X, Y, 0.012, 0.005), "laque")
P("tour", tourne([(0, 0), (0.038, 0), (0.042, 0.005), (0.043, 0.118), (0.038, 0.118), (0.036, 0.012), (0, 0.011)], (-0.168, 0.942, -0.060), Y, 16), "laque")

# ---------- potence : caisson oblique, de la tour jusqu'aux pivots des bras ----------
LP = 0.106
caisson = contour([(0.010, 1.252), (-0.812, 1.888), (-0.868, 1.944), (-0.826, 1.992), (-0.772, 1.976), (0.010, 1.366)], [0, 0.10, 0.030, 0.030, 0.10, 0], 4)
P("potence", plaque(caisson, LP, (0, 0, 0), Z, Y, ch=0.006), "orange")
PIVY, PIVZ = 1.872, -0.734
for s in (-1, 1):
    P("potence", tourne([(0, 0), (0.024, 0), (0.024, 0.006), (0.021, 0.009), (0.013, 0.009), (0.012, 0.006), (0, 0.006)], (s * LP / 2, PIVY, PIVZ), (s, 0, 0), 18), "chrome", dens=0.7)
P("potence", plaque(contour([(-0.016, -0.075), (0.016, -0.075), (0.016, 0.075), (-0.016, 0.075)], 0.015, 4), 0.002, (0, 1.893, -0.6655), X, unit(v(0, 0.61, -0.782))), "noir", dens=0.4)
# poulies de renvoi : l'une sur le dessus, tenue par un étrier orange, l'autre au pied de la potence
Y1, Z1, Y0, Z0 = 1.679, -0.307, 1.493, -0.125
P("potence", poulie((0, Y1, Z1), X, 0.045, 0.028, 22), "laque")
P("potence", poulie((0, Y0, Z0), X, 0.045, 0.028, 22), "laque")
for s in (-1, 1):
    P("potence", boulon((s * 0.016, Y1, Z1), (s, 0, 0), 0.0105, 0.006, 12), "chrome", dens=0.6)
    P("potence", boulon((s * 0.016, Y0, Z0), (s, 0, 0), 0.0105, 0.006, 12), "chrome", dens=0.6)
etrier = [(0, Y1 - 0.100, Z1 - 0.055), (0, Y1 - 0.010, Z1 - 0.058 + 0.004), (0, Y1 + 0.052, Z1 + 0.010), (0, Y1 + 0.010, Z1 + 0.056), (0, Y1 - 0.130, Z1 + 0.050)]
P("potence", balaye(arrondi(etrier, 0.045, 18), rect(0.034, 0.007, 0.002, 1), (0, 0.6, 0.8), (None, None)), "orange", dens=0.7)
P("potence", tube([(0, Y0 + 0.043, Z0 + 0.010), (0, YA - 0.030, ZA - 0.045)], 0.0035, 6), "caoutchouc", dens=0.3)

# ---------- mât cintré, longeron, colonne du siège ----------
RM = 0.0355
mat = P("potence", tube(arrondi([(0, 1.362, -0.034), (0, 1.140, -0.318), (0, 0.012, -0.646)], 0.24, 8), RM, 18), "orange")
P("fixe", pied(0, -0.646, 0.036), "caoutchouc", dens=0.6)
P("fixe", balaye([(0, 0.075, 0.010), (0, 0.075, -0.628)], rect(0.070, 0.086, 0.014), Y, (None, None)), "orange")
P("fixe", soudure(mat, (0, 0.075, -0.560), (0, 0, -1), 0.036, ep=0.004), "orange", dens=0.4)
ZS = -0.910
P("fixe", tube([(0, 0.012, ZS), (0, 0.332, ZS)], 0.0355, 18), "orange")
P("fixe", pied(0, ZS, 0.036), "caoutchouc", dens=0.6)
P("fixe", balaye([(0, 0.157, -0.610), (0, 0.157, ZS)], rect(0.050, 0.072, 0.012), Y, (None, None)), "orange")
P("fixe", tourne([(0.036, 0), (0.044, 0.003), (0.045, 0.022), (0.036, 0.030), (0, 0.031)], (0, 0.330, ZS), Y, 20), "laque")
P("fixe", cylindre((0, 0.345, ZS), (0, 0.470, ZS), 0.0165, 14), "chrome")
P("fixe", plaque(contour([(-0.940, 0.330), (-0.985, 0.330), (-0.990, 0.290), (-0.950, 0.250), (-0.930, 0.250), (-0.930, 0.330)], [0, 0.014, 0.04, 0.02, 0, 0], 4), 0.030, (0, 0, 0), Z, Y), "orange", dens=0.7)
P("fixe", boulon((0.015, 0.284, -0.966), X, 0.009, 0.005), "acier", dens=0.5)
P("fixe", tourne([(0.010, 0), (0.014, 0.003), (0.014, 0.014), (0.009, 0.019), (0, 0.020)], (0, 0.318, ZS + 0.035), Z, 14), "jaune", dens=0.7)
# renvoi bas : poulie sous sa tôle orange, derrière la tour
P("fixe", tourne([(0, -0.024), (0.098, -0.024), (0.102, -0.018), (0.102, 0.018), (0.098, 0.024), (0, 0.024)], (0, 0.128, -0.145), X, 28), "laque")
for s in (-1, 1):
    P("fixe", tourne([(0, 0), (0.090, 0), (0.090, 0.004), (0.084, 0.007), (0, 0.007)], (s * 0.0235, 0.128, -0.145), (s, 0, 0), 28), "orange")

# selle : longue et plate, relevée à l'arrière
haut_s = courbe([(-1.125, 0.540), (-1.06, 0.552), (-0.95, 0.548), (-0.82, 0.532), (-0.70, 0.520)])
bas_s = courbe([(-1.125, 0.492), (-1.02, 0.478), (-0.85, 0.466), (-0.70, 0.462)])
P("fixe", coussin(contour([(-0.690, -0.120), (-0.690, 0.120), (-0.860, 0.160), (-1.122, 0.175), (-1.122, -0.175), (-0.860, -0.160)], [0.09, 0.09, 0.2, 0.075, 0.075, 0.2], 6), 0.060, (0, 0.468, 0), Z, X, 0.004,
                  lambda z, x: haut_s(z) - 0.532, lambda z, x: bas_s(z) - 0.468), "sellerie", lisse=60)
P("fixe", pave((0, 0.466, ZS), (0.18, 0.012, 0.20), r=0.004), "laque", dens=0.5)

# ---------- appui de poitrine réglable : fourreau orange au travers du mât ----------
YP = 0.869
P("fixe", soudure(mat, (0, YP, -0.500), Z, 0.036, ep=0.004), "orange", dens=0.4)
P("fixe", cylindre((0, YP, -0.366), (0, YP, -0.534), 0.0365, 20), "orange")
for a, b in ((-0.342, -0.372), (-0.528, -0.562)):
    P("fixe", cylindre((0, YP, a), (0, YP, b), 0.044, 20, 0.006), "laque")
P("fixe", pave((0, YP, -0.312), (0.036, 0.042, 0.066), X, Y, 0.006), "noir", dens=0.6)
P("fixe", cylindre((0, YP, -0.300), (0, YP, -0.602), 0.020, 14), "chrome", dens=0.6)
P("fixe", cylindre((0, 0.895, -0.517), (0, 0.958, -0.517), 0.0115, 12), "orange", dens=0.7)
P("fixe", tourne([(0.006, 0), (0.007, 0.012), (0.018, 0.016), (0.019, 0.022), (0.016, 0.026), (0, 0.027)], (0, 0.956, -0.517), Y, 16), "jaune")
P("fixe", boulon((0.0365, YP, -0.517), X, 0.008, 0.005), "acier", dens=0.5)
silhouette = contour([(-0.100, -0.148), (0.100, -0.148), (0.085, 0.020), (0.100, 0.145), (-0.100, 0.145), (-0.085, 0.020)], [0.075, 0.075, 0.20, 0.05, 0.05, 0.20], 6)
P("fixe", plaque(silhouette * [0.86, 0.93], 0.008, (0, 0.862, -0.602), (-1, 0, 0), Y), "gris")
galbe = courbe([(-0.15, 0.010), (-0.09, 0.012), (0.0, 0.002), (0.08, 0.0), (0.15, -0.002)])
P("fixe", coussin(silhouette, 0.052, (0, 0.862, -0.606), (-1, 0, 0), Y, 0.006, lambda x, y: galbe(y) + 0.35 * x * x), "sellerie", lisse=60)

# ---------- bras (gauche ; le droit est son symétrique dans l'appli), en position de départ ----------
PIV, AX, ANGLE = v(0.040, PIVY, PIVZ + 0.04), unit(v(0.991, 0.073, 0.110)), 23.2
V1, V2, J, C = v(0.097, 1.467, -0.565), v(0.151, 1.275, -0.223), v(0.150, 1.098, -0.180), v(0.158, 0.862, -0.142)
P("bras", tube(arrondi([(0.036, 1.850, -0.690), V1, V2, J, C], [0.13, 0.10, 0.4], 8), 0.0188, 16, (None, None)), "noir")
g = unit(C - J)
P("bras", tourne([(0.0190, 0), (0.0212, 0.002), (0.0212, np.linalg.norm(C - J) - 0.050), (0.019, np.linalg.norm(C - J) - 0.049)], J + g * 0.040, g, 16), "caoutchouc")
P("bras", tourne([(0.019, -0.012), (0.0215, -0.0115), (0.0215, 0.010), (0.018, 0.014), (0, 0.015)], C, g, 16), "blanc", dens=0.8)
# poignée oblique, vers le pratiquant et l'extérieur
H0 = J + g * 0.012
h = unit(v(0.80, -0.10, -0.60))
P("bras", cylindre(H0, H0 + h * 0.040, 0.0150, 12), "noir", dens=0.6)
P("bras", tourne([(0.015, 0.026), (0.0175, 0.027), (0.0182, 0.100), (0.0175, 0.156), (0.015, 0.158)], H0, h, 16), "caoutchouc")
P("bras", tourne([(0.015, 0.156), (0.0195, 0.1565), (0.0195, 0.168), (0.015, 0.172), (0, 0.173)], H0, h, 16), "chrome", dens=0.8)

# ---------- bascule : traverse et poulie mobile, tirées par les bras ----------
P("bascule", pave((0, 1.612, -0.590), (0.190, 0.060, 0.036), X, Y, 0.010), "noir")
P("bascule", plaque(contour([(-0.600, 1.590), (-0.515, 1.605), (-0.505, 1.665), (-0.600, 1.640)], [0, 0.03, 0.03, 0], 4), 0.044, (0, 0, 0), Z, Y), "noir")
P("bascule", poulie((0, 1.635, -0.539), X, 0.044, 0.064, 22), "laque")
for s in (-1, 1):
    P("bascule", boulon((s * 0.034, 1.635, -0.539), (s, 0, 0), 0.0105, 0.006, 12), "chrome", dens=0.6)

arr = lambda p: np.round(p, 4).tolist()  # noqa: E731
INFOS = {
    "bras": {"pivot": arr(PIV), "axe": np.round(AX, 5).tolist(), "angle": ANGLE, "prise": [arr(H0 + h * 0.055), arr(H0 + h * 0.135)], "debout": [arr(J + g * 0.060), arr(J + g * 0.150)]},
    "bascule": {"pivot": [0, PIVY, round(PIVZ + 0.04, 4)], "axe": [1, 0, 0], "angle": ANGLE, "cables": [[0, Y1 + 0.043, Z1 - 0.010, 0, 1.675, -0.525], [0, Y0 - 0.020, Z0 - 0.040, 0, 1.593, -0.549]]},
    "pile": {"cable": arr(tour.loc(0, tour.yt + 0.044, NC)), "haut": arr((0, YA, 0.129)), "course": 0.36},
    "fondu": {"tour": ["face"], "potence": ["face"], "pile": ["face"]},
    "sol": [-0.70, -1.45, 0.70, 0.60],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "bras", "bascule"))
