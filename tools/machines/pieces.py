"""Pièces communes aux machines Matrix Aura des salles Basic-Fit : poignées, coussins à dos rond, colonne de siège réglable,
siège, poutres boulonnées. Chaque fonction pose ses pièces avec P = Machine.pose.
"""
import math

import numpy as np

from atelier import aplat, balaye, boulon, contour, coussin, cylindre, pave, pied, plaque, rect, tourne, tube, unit, v

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
arr = lambda p: np.round(p, 4).tolist()  # noqa: E731


def manche(P, a, b, r=0.0170, groupe="fixe"):
    """Poignée de caoutchouc entre deux bagues chromées, de a à b (bout)."""
    d, H = unit(v(*b) - v(*a)), np.linalg.norm(v(*b) - v(*a))
    P(groupe, tourne([(r * 0.7, 0), (r + 0.004, 0.001), (r + 0.004, 0.013), (r, 0.015)], a, d, 18), "chrome", dens=0.7)
    P(groupe, tourne([(r, 0.014), (r + 0.001, H * 0.5), (r, H - 0.026)], a, d, 18), "caoutchouc")
    P(groupe, tourne([(r, H - 0.028), (r + 0.004, H - 0.026), (r + 0.004, H - 0.003), (r + 0.001, H), (0, H + 0.001)], a, d, 18), "chrome", dens=0.7)


def voute(bas, haut, H, R, r=0.030, n=9):
    """Contour d'un coussin à sommet rond : demi-largeurs en bas et en haut, hauteur H, hauteur R de l'arrondi."""
    coin = [(bas - r + r * math.sin(a), r - r * math.cos(a)) for a in np.radians((0, 30, 60, 90))]
    dome = [(haut * math.cos(a), H - R + R * math.sin(a)) for a in np.radians(np.linspace(0, 180, 2 * n + 1))]
    return np.array(coin + dome + [(-x, y) for x, y in coin[::-1]])


def dossier(P, c, o, dd, ep=0.058, groupe="fixe", bombe=0.012, dessus=None):
    """Coussin de contour c (x vers la gauche, y le long de dd) dont la face avant passe par o, et son support."""
    dd = unit(v(*dd))
    dn = unit(np.cross(X, dd))
    m = c.mean(0)
    P(groupe, coussin(c, ep, v(*o) - dn * ep / 2, X, dd, bombe, dessus), "sellerie", lisse=60)
    P(groupe, plaque(m + (c - m) * 0.92, 0.010, v(*o) - dn * (ep + 0.002), X, dd), "laque", dens=0.5)
    return dn


def patte(P, a, d, L=0.075, h=0.092, ep=0.064, mat="orange", groupe="fixe", bouts=2):
    """Manchon boulonné au bout d'une poutre : de a, sur la longueur L dans la direction horizontale d."""
    a, d = v(*a), unit(v(*d))
    c = contour([(0, -h / 2), (L * 0.8, -h / 2), (L, h * 0.15), (L * 0.86, h / 2), (0, h / 2)], [0, 0.012, 0.02, 0.012, 0], 3)
    P(groupe, plaque(c, ep, a, d, Y), mat)
    n = np.cross(d, Y)
    for k in range(bouts):
        t = L * (0.28 + 0.36 * k)
        for s in (-1, 1):
            P(groupe, boulon(a + d * t + n * s * ep / 2, n * s, 0.0100, 0.007), "chrome", dens=0.5)
            P(groupe, boulon(a + d * t + n * s * 0.012 + v(0, h / 2, 0), Y, 0.0080, 0.012), "chrome", dens=0.4)


def colonne(P, a, b, haut, r=0.0365, cote=-1, sabot=True):
    """Colonne de siège réglable : fourreau de a (sol) à b, tige chromée jusqu'à haut, levier jaune du côté donné (x)."""
    a, b, haut = v(*a), v(*b), v(*haut)
    d = unit(b - a)
    P("fixe", tube([a + d * 0.012, b], r, 18, (None, None)), "noir")
    if sabot:
        P("fixe", pied(a[0], a[2], r + 0.001), "caoutchouc", dens=0.6)
    P("fixe", tourne([(r, 0), (r + 0.010, 0.003), (r + 0.011, 0.024), (r + 0.001, 0.031), (0, 0.032)], b - d * 0.006, d, 20), "laque")
    P("fixe", cylindre(b + d * 0.02, haut, 0.0190, 14), "chrome")
    n = unit(np.cross(X, d))
    P("fixe", aplat([(-0.007, -0.006), (0.007, -0.006), (0, 0.007)], b - d * -0.010 + n * (r + 0.0115), X, d), "jaune", dens=0.4)
    q = b - d * 0.075
    P("fixe", plaque(contour([(-0.045, -0.040), (0.045, -0.040), (0.045, 0.030), (0.020, 0.048), (-0.045, 0.048)], [0.02, 0.02, 0.03, 0.03, 0.02], 4), 0.034, q + v(-cote * r, 0, 0), n, d, ch=0.004), "laque", dens=0.7)
    l0 = q + v(cote * (r - 0.005), 0, 0)
    P("fixe", cylindre(l0, l0 + v(cote * 0.035, 0.004, 0) + n * 0.012, 0.0055, 8), "chrome", dens=0.5)
    P("fixe", pave(l0 + v(cote * 0.070, 0.006, 0) + n * 0.014, (0.078, 0.013, 0.034), r=0.006, ch=0.003), "jaune")


def siege(P, z0, z1, y, l0, l1, pente=0.0, bosse=0.0, ep=0.054, creux=0.010, o=(0, 0, 0), avant=1):
    """Assise de z0 (arrière) à z1 (avant), à la hauteur y ; l0, l1 : demi-largeurs arrière et avant."""
    zm = (z0 + z1) / 2
    lm = max(l0, l1) * 1.03

    def dessus(z, x):
        g = bosse * math.exp(-(x / 0.050) ** 2) * math.exp(-((z - (z0 + 0.72 * (z1 - z0))) / 0.10) ** 2)
        chute = 0.020 * max(0.0, (z - z1 + 0.09) / 0.09) ** 2
        return ep / 2 + pente * (z - zm) + g - creux * math.exp(-((z - z0 - 0.35 * (z1 - z0)) / 0.09) ** 2) + 0.18 * x * x - chute

    c = [(z0, -l0), (zm, -lm), (z1, -l1), (z1, l1), (zm, lm), (z0, l0)]
    P("fixe", coussin(contour(c, [0.05, 0.12, 0.07, 0.07, 0.12, 0.05], 6), ep, (o[0], y - ep / 2 + o[1], o[2]), Z, X, 0.004, dessus, lambda z, x: pente * (z - zm) - ep * 0.45), "sellerie", lisse=60)
    P("fixe", plaque(contour([(-l0 * 0.75, z0 + 0.04), (l0 * 0.75, z0 + 0.04), (l1 * 0.75, z1 - 0.05), (-l1 * 0.75, z1 - 0.05)], 0.03, 3), 0.012, (o[0], y - ep - 0.002, o[2]), X, Z), "laque", dens=0.5)


def bouchon(P, a, d, r, groupe="fixe"):
    """Embout de caoutchouc au bout d'un tube de rayon r."""
    P(groupe, tourne([(r + 0.001, -0.014), (r + 0.003, -0.012), (r + 0.003, 0.004), (r - 0.002, 0.009), (0, 0.010)], a, d, 18), "caoutchouc", dens=0.7)


def poutre(P, pts, l=0.048, h=0.092, mat="noir", groupe="fixe", bouts=(None, None)):
    """Poutre rectangulaire aux arêtes rondes le long de pts."""
    P(groupe, balaye(pts, rect(l, h, 0.012), Y, bouts), mat)
