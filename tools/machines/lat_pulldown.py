"""Tirage vertical des salles Basic-Fit (Matrix Aura G3-S30), modélisé dans Blender.

    python tools/machines/lat_pulldown.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur la photo d'Hippolyte, dont l'angle de prise de vue a été retrouvé à partir des dimensions
du constructeur (139,5 × 120 × 221,5 cm). Origine : au sol, entre les montants de la tour ; le pratiquant est assis
vers z = -1 et regarde vers +z, face à la tour. Demande le module bpy (pip install bpy) et Pillow.
"""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atelier import Machine, arrondi, balaye, boulon, contour, courbe, coussin, cylindre, lisse, pave, plaque, poulie, rect, soudure, surface, tourne, tube, unit, v  # noqa: E402
from tour import EC, NC, RT, Tour  # noqa: E402

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
M = Machine("tirage-vertical")
P = M.pose
cote = lambda s, p: v(s * p[0], p[1], p[2])  # noqa: E731  s = 1 : côté gauche du pratiquant ; -1 : côté droit

# ---------- tour de charge, face au pratiquant ----------
tour = Tour(M, (0, 0, 0), (0, 0, -1), haut=0.386)
t_arche = tour.arche(pieds=False)
tour.coiffe()
tour.coiffe(arriere=True)
tour.carenage()
tour.pile()
tour.fiche(-0.212, 1.035)


def coque(s, y0, y1, a0, a1, ep=0.006):
    """Platine cintrée qui épouse un montant ; angles depuis l'avant, positifs vers l'extérieur de la machine."""
    def point(i, j):
        a = math.radians(a0 + (a1 - a0) * i)
        return v(s * (EC + (RT + ep) * math.sin(a)), y0 + (y1 - y0) * j, -(RT + ep) * math.cos(a))
    P("tour", surface((lambda i, j: point(1 - i, j)) if s > 0 else point, 10, 1, ep), "noir")


def vis(s, y, a, ep=0.006):
    n = v(s * math.sin(math.radians(a)), 0, -math.cos(math.radians(a)))
    P("tour", boulon(v(s * EC, y, 0) + n * (RT + ep), n, 0.0085, 0.006), "acier", dens=0.6)


for s in (-1, 1):
    P("tour", plaque(contour([(-0.062, -0.075), (0.062, -0.075), (0.062, 0.080), (-0.062, 0.080)], 0.045, 5), 0.012, (s * EC, 0.007, 0), Z, X), "orange")
    coque(s, 1.400, 1.645, -88, 88)
    coque(s, 0.344, 0.463, -88, 88)
    for y in (1.425, 1.620):
        for a in (-52, 52):
            vis(s, y, a)
    vis(s, 0.404, 52)
# étrier orange de la poutre : deux flasques arrondies boulonnées, de part et d'autre
etrier = contour([(-0.200, 0.156), (-0.165, 0.052), (-0.085, 0.040), (0.140, 0.040), (0.180, 0.075), (0.180, 0.150)], [0.03, 0.05, 0.03, 0.03, 0.03, 0.02], 4)
for s in (-1, 1):
    P("tour", plaque(etrier, 0.008, (s * 0.038, 0, 0), Z, Y), "orange")
    for z in (-0.135, 0.127):
        P("tour", boulon((s * 0.042, 0.095, z), (s, 0, 0), 0.0125, 0.008), "acier", dens=0.7)

YA, ZA = tour.renvoi()   # poulie du haut, dans l'axe de la machine

# ---------- potence : deux tubes en A, des montants jusqu'à la poulie au-dessus du pratiquant ----------
RP = 0.036
YB, ZB, RB = 2.092, -0.700, 0.086   # axe et rayon du carter de la poulie
ligne = [(0.276, 1.500, -0.040), (0.254, 1.600, -0.123), (0.232, 1.700, -0.208), (0.188, 1.900, -0.378), (0.166, 2.000, -0.463), (0.146, 2.080, -0.528), (0.120, 2.140, -0.580), (0.088, 2.170, -0.622), (0.060, 2.176, -0.672)]
tubes = {}
for s in (-1, 1):
    tubes[s] = P("tour", tube(lisse([cote(s, p) for p in ligne], pas=7), RP, 16, (None, "dome"), dome=0.3), "noir")
    gousset = [cote(s, (EC, y, z)) for y, z in ((1.418, -0.046), (1.470, -0.046))]
    P("tour", balaye([gousset[0], cote(s, (0.250, 1.610, -0.120))], rect(0.040, 0.050, 0.010), Z, (None, None)), "noir", dens=0.6)
    P("tour", plaque(contour([(ZB + 0.075, YB + 0.055), (ZB + 0.055, YB + 0.112), (ZB - 0.010, YB + 0.112), (ZB - 0.022, YB - 0.010), (ZB + 0.022, YB - 0.022)], 0.018, 3), 0.008, (s * 0.0225, 0, 0), Z, Y), "noir")
P("tour", balaye([(-0.215, 1.686, -0.192), (0.215, 1.686, -0.192)], rect(0.050, 0.072, 0.012), Y, (None, None)), "noir")
for s in (-1, 1):
    P("tour", soudure(tubes[s], (s * 0.12, 1.686, -0.192), (s, 0, 0), 0.034, ep=0.004), "noir", dens=0.5)
P("tour", poulie((0, YB, ZB), X, 0.074, 0.022, cachee=True), "laque")
for s in (-1, 1):
    P("tour", tourne([(0, 0), (RB, 0), (RB + 0.001, 0.002), (RB - 0.002, 0.005), (0, 0.006)], (s * 0.0125, YB, ZB), (s, 0, 0), 28), "noir")
    P("tour", boulon((s * 0.0185, YB, ZB), (s, 0, 0), 0.0100, 0.006), "chrome", dens=0.6)
P("tour", tube([(0, YB + 0.055, ZB + 0.050), (0, YA + 0.054, ZA - 0.016)], 0.0035, 6), "caoutchouc", dens=0.4)

# ---------- accessoires des montants ----------
# porte-accessoires cylindrique, sur le montant gauche
P("tour", tourne([(0, 0), (0.040, 0), (0.046, 0.006), (0.046, 0.030), (0.0485, 0.032), (0.0485, 0.105), (0.040, 0.128), (0.022, 0.140), (0, 0.143)], (EC - 0.025, 0.762, -0.045), (-1, 0, 0), 20), "laque")
# porte-gourde sur le montant droit, vers l'intérieur
P("tour", pave((-EC + 0.012, 1.004, -0.045), (0.070, 0.130, 0.070), X, Y, 0.012, 0.005), "laque")
P("tour", tourne([(0, 0), (0.038, 0), (0.042, 0.005), (0.043, 0.118), (0.038, 0.118), (0.036, 0.012), (0, 0.011)], (-0.168, 0.942, -0.060), Y, 16), "laque")
P("tour", plaque(contour([(-0.020, -0.080), (0.020, -0.080), (0.020, 0.080), (-0.020, 0.080)], 0.003, 1), 0.002, (-EC + 0.004, 0.636, -RT - 0.0005), (-1, 0, 0), Y), "blanc", dens=0.4)

# ---------- poutre au sol, barre médiane et colonne des boudins ----------
poutre = P("fixe", balaye([(0, 0.078, -0.905), (0, 0.078, 0.040)], rect(0.056, 0.104, 0.012), Y, (None, "plat")), "noir")
col = lisse([(0, 0.100, -0.312), (0, 0.250, -0.312), (0, 0.380, -0.330), (0, 0.500, -0.362), (0, 0.590, -0.400), (0, 0.652, -0.470), (0, 0.662, -0.560), (0, 0.655, -0.640)], pas=8)
P("fixe", balaye(col, rect(0.050, 0.092, 0.012), (0, 0.15, 1), (None, "plat")), "noir")
for s in (-1, 1):
    P("tour", tube(arrondi([(s * EC, 0.404, -0.030), (s * 0.235, 0.404, -0.085), (0, 0.424, -0.315)], 0.12), 0.030, 14), "noir")

# boudins coniques, petit bout au centre ; dessous à l'horizontale
YR, ZR, IN = 0.632, -0.680, 0.034   # axe au petit bout (4 cm plus haut que sur la photo, pour les cuisses du personnage)
P("fixe", cylindre((-0.09, YR, ZR), (0.09, YR, ZR), 0.016, 12), "chrome", dens=0.6)
P("fixe", pave((0, YR + 0.010, ZR + 0.022), (0.036, 0.075, 0.085), X, Y, 0.012), "noir", dens=0.7)
for s in (-1, 1):
    axe = unit(v(s, 0.115, 0))
    o = v(s * IN, YR, ZR)
    P("fixe", tourne([(0, -0.006), (0.040, -0.006), (0.042, -0.004), (0.042, 0.002), (0.030, 0.003)], o, axe, 20), "chrome", dens=0.6)
    P("fixe", tourne([(0.030, 0.002), (0.038, 0.004), (0.042, 0.012), (0.074, 0.250), (0.0755, 0.266), (0.071, 0.284), (0.058, 0.298), (0.036, 0.306), (0, 0.309)], o, axe, 26), "sellerie", lisse=60)
# poignée de réglage en anneau, sur le bras des boudins
P("fixe", tube(arrondi([(0, 0.670, -0.560), (0, 0.748, -0.545), (0, 0.748, -0.475), (0, 0.670, -0.470)], 0.034, 15), 0.0075, 8), "laque", dens=0.6)
P("fixe", tourne([(0.012, 0), (0.017, 0.004), (0.017, 0.018), (0.010, 0.024), (0, 0.025)], (0.024, 0.590, -0.402), X, 14), "jaune")

# ---------- siège : selle posée sur un poteau fixe ----------
ZS = -0.900
P("fixe", tube([(0, 0.008, ZS), (0, 0.312, ZS)], 0.037, 18), "noir")
P("fixe", soudure(poutre, (0, 0.078, ZS + 0.10), Z, 0.030), "noir", dens=0.4)
P("fixe", plaque(contour([(-0.215, -0.030), (-0.05, -0.052), (0.05, -0.052), (0.215, -0.030), (0.215, 0.030), (0.05, 0.052), (-0.05, 0.052), (-0.215, 0.030)], [0.028, 0.05, 0.05, 0.028, 0.028, 0.05, 0.05, 0.028], 4), 0.012, (0, 0.007, ZS), X, (0, 0, -1)), "noir")
for s in (-1, 1):
    P("fixe", boulon((s * 0.172, 0.013, ZS), Y, 0.010, 0.007), "acier", dens=0.6)


haut_selle = courbe([(-1.12, 0.390), (-1.05, 0.380), (-0.96, 0.364), (-0.87, 0.357), (-0.78, 0.350), (-0.70, 0.332)])
bas_selle = courbe([(-1.12, 0.334), (-1.06, 0.318), (-1.00, 0.305), (-0.90, 0.303), (-0.80, 0.305), (-0.70, 0.302)])
P("fixe", coussin(contour([(-0.700, -0.095), (-0.700, 0.095), (-0.920, 0.185), (-1.115, 0.190), (-1.115, -0.190), (-0.920, -0.185)], [0.07, 0.07, 0.14, 0.085, 0.085, 0.14], 6), 0.050, (0, 0.305, 0), Z, X, 0.004,
                  lambda z, x: haut_selle(z) - 0.359 + 0.25 * x * x, lambda z, x: bas_selle(z) - 0.305), "sellerie", lisse=60)
P("fixe", pave((0, 0.302, -0.905), (0.20, 0.012, 0.22), r=0.004), "laque", dens=0.5)

# ---------- barre longue : milieu chromé, poignées gainées, bouts coudés ; chaîne et butée du câble ----------
BY, BZ = 1.560, -0.830
bar = lambda x, dy: v(x, BY + dy, BZ)  # noqa: E731
fil_g = lambda x: 0.0 if x < 0.36 else -(x - 0.36) * math.tan(math.radians(17))  # noqa: E731
P("barre", cylindre(bar(-0.115, 0), bar(0.115, 0), 0.0125, 14), "chrome")
for s in (-1, 1):
    P("barre", tube(arrondi([bar(s * 0.105, 0), bar(s * 0.36, 0), bar(s * 0.600, fil_g(0.600))], 0.10, 6), 0.0165, 14, ("plat", "plat")), "caoutchouc")
    b, a = bar(s * 0.600, fil_g(0.600)), unit(v(s, -math.tan(math.radians(17)), 0))
    P("barre", tourne([(0.012, 0), (0.0185, 0.001), (0.0185, 0.010), (0.013, 0.015), (0, 0.016)], b, a, 14), "chrome", dens=0.7)
    P("barre", tourne([(0.0125, -0.002), (0.0175, -0.001), (0.0175, 0.008), (0.0125, 0.010)], bar(s * 0.098, 0), (s, 0, 0), 14), "chrome", dens=0.6)
P("barre", plaque(contour([(-0.020, -0.018), (0.020, -0.018), (0.011, 0.040), (-0.011, 0.040)], 0.008, 3), 0.007, bar(0, 0.012), X, Y), "chrome", dens=0.7)
for i in range(6):  # maillons
    o, e = bar(0, 0.056 + i * 0.0185), ((1, 0, 0), (0, 0, 1))[i % 2]
    m = [o + v(*e) * 0.0062 * math.cos(t) + v(0, 0.0125, 0) * math.sin(t) for t in np.arange(9) * math.pi / 4]
    P("barre", tube(m, 0.0026, 5), "chrome", dens=0.5)
P("barre", tourne([(0, 0), (0.008, 0), (0.017, 0.010), (0.0195, 0.022), (0.017, 0.034), (0.008, 0.044), (0, 0.046)], bar(0, 0.162), Y, 16), "caoutchouc")
prise = [bar(0.40, fil_g(0.40)), bar(0.50, fil_g(0.50))]

arr = lambda p: np.round(p, 4).tolist()  # noqa: E731
INFOS = {
    "pile": {"cable": arr(tour.loc(0, tour.yt + 0.044, NC)), "haut": arr((0, YA, 0.129)), "course": 0.50},
    "barre": {"centre": arr(bar(0, 0)), "cable": arr(bar(0, 0.206)), "poulie": arr((0, YB, ZB)), "rayon": 0.0735, "prise": [arr(q) for q in prise]},
    "fondu": {"tour": ["face"], "pile": ["face"]},
    "sol": [-0.75, -1.45, 0.75, 0.55],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "barre"))
