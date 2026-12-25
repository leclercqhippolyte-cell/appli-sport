"""Châssis commun aux machines à biceps et à triceps Matrix Aura des salles Basic-Fit : tour basse à l'avant droit du
pratiquant, poutres, pupitre pour les bras, axe des coudes et siège réglable.

Relevé sur les images officielles des deux machines. Repère du pratiquant : origine au sol, sous la colonne du siège, z vers
l'avant, x vers sa gauche.
"""
import math

import numpy as np

from atelier import balaye, boulon, contour, cylindre, lisse, pied, plaque, poulie, rect, tourne, tube, unit, v
from pieces import X, Y, Z, colonne, patte, poutre, siege
from tour import EC, Tour

XB = -0.290  # face du bloc de l'axe des coudes, à droite du pupitre


def chassis(M, pupitre, KY, KZ, YC):
    """Pose le châssis. pupitre : profil (z, y) du coussin ; KY, KZ : axe des coudes ; YC : milieu du cadre de la came."""
    P = M.pose
    b = math.radians(39)
    tour = Tour(M, (-0.560, 0, 0.775), (math.cos(b), 0, -math.sin(b)), haut=-0.245)
    loc, TN = tour.loc, tour.TN
    tour.arche()
    tour.socle(-0.170)
    tour.coiffe()
    tour.coiffe(arriere=True)
    tour.carenage()
    tour.pile()
    tour.fiche(-0.157, 0.960)
    tour.gourde(-1, 0.945)
    YA, NA = tour.renvoi()

    # base : une poutre par montant de la tour, la gauche passe par le poteau du pupitre
    a = loc(-EC, 0.112, 0.010)
    poutre(P, lisse([a, a + TN * 0.200, a + TN * 0.300 + v(0.010, 0, -0.040), (0, 0.112, 0.360), (0, 0.112, 0.275)], pas=7), 0.048, 0.088)
    patte(P, a + TN * 0.030, TN, 0.085, 0.096, 0.058, "orange")
    a = loc(EC, 0.112, 0.010)
    poutre(P, lisse([a, a + TN * 0.260, a + TN * 0.380 + v(0.020, 0, -0.010), (-0.150, 0.112, 0.120), (0, 0.112, 0.010)], pas=7), 0.048, 0.088)
    patte(P, a + TN * 0.030, TN, 0.085, 0.096, 0.058, "orange")
    poutre(P, [(0, 0.112, 0.265), (0, 0.112, 0)], 0.046, 0.082)
    patte(P, (0, 0.112, 0.300), (0, 0, 1), 0.085, 0.096, 0.058, "noir")

    # poteau du pupitre, repose-pieds
    zs = [p[0] for p in pupitre]
    ybas = min(p[1] for p in pupitre)
    P("fixe", tube(lisse([(0, 0.012, 0.265), (0, 0.400, 0.265), (0, 0.560, 0.270), (0, ybas + 0.06, 0.300)], pas=6), 0.0345, 18, (None, None)), "noir")
    P("fixe", pied(0, 0.265, 0.0355), "caoutchouc", dens=0.6)
    for s in (-1, 1):
        P("fixe", tube([(0, 0.150, 0.300), (s * 0.245, 0.150, 0.300)], 0.0200, 14, (None, "dome")), "caoutchouc")

    # pupitre : coussin replié du côté de la poitrine, flasques sombres
    P("fixe", plaque(contour(pupitre, [0.016, 0.03, 0.05, 0.035, 0.035, 0.02, 0.02, 0.012, 0.012, 0.015, 0.02, 0.03, 0.012], 5), 0.420, (0, 0, 0), Z, Y, ch=0.016), "sellerie", lisse=70)
    i = pupitre
    P("fixe", plaque(contour([i[12], i[11], i[10], i[9], i[8]][::-1], 0.012, 3), 0.360, (0, 0, 0), Z, Y), "laque", dens=0.6)
    for s in (-1, 1):
        P("fixe", boulon((s * 0.180, (i[10][1] + i[9][1]) / 2, i[9][0] + 0.055), (s, 0, 0), 0.0090, 0.006), "chrome", dens=0.5)

    # cadre de la came, dans le prolongement du montant droit de la tour, et bloc de l'axe
    q = lambda n, y: loc(EC, y, n)  # noqa: E731
    c = lisse([q(0.010, YC + 0.170), q(0.250, YC + 0.170), q(0.345, YC + 0.130), q(0.395, YC), q(0.345, YC - 0.130), q(0.250, YC - 0.170), q(0.010, YC - 0.170)], pas=8)
    P("fixe", tube(c, 0.0230, 14, (None, None)), "orange")
    P("fixe", plaque(contour([(0.010, -0.155), (0.250, -0.155), (0.360, -0.080), (0.360, 0.080), (0.250, 0.155), (0.010, 0.155)], 0.05, 4) + [0, YC], 0.008, loc(EC, 0, 0) - tour.TU * 0.006, TN, Y), "laque", dens=0.6)
    P("fixe", tourne([(0, 0), (0.118, 0), (0.122, 0.004), (0.122, 0.020), (0.118, 0.024), (0, 0.024)], q(0.205, YC) - tour.TU * 0.038, tour.TU, 34), "noir")
    P("fixe", tube([loc(0.030, YA - 0.02, -NA + 0.050), q(0.105, YC - 0.05) - tour.TU * 0.028], 0.0040, 6), "caoutchouc", dens=0.3)
    e = q(0.330, 0)  # bout du cadre
    fl = contour([(KZ + 0.045, KY - 0.045), (KZ + 0.045, KY + 0.045), (e[2] - 0.010, KY + 0.075), (e[2] - 0.010, KY - 0.060)][::-1], [0.03, 0.03, 0.04, 0.04][::-1], 5)
    P("fixe", plaque(fl, 0.010, (XB, 0, 0), Z, Y), "noir")
    P("fixe", plaque(fl, 0.010, (XB - 0.130, 0, 0), Z, Y), "noir")
    P("fixe", balaye([(XB, KY + 0.005, e[2] - 0.006), (e[0] - 0.02, KY + 0.005, e[2] - 0.006)], rect(0.012, 0.130, 0.003, 1), Y), "noir")
    P("fixe", cylindre((XB - 0.140, KY, KZ), (XB + 0.010, KY, KZ), 0.0240, 16), "noir")
    P("fixe", balaye([(XB, KY - 0.010, e[2] + 0.020), (-0.170, i[12][1] + 0.03, e[2] + 0.030)], rect(0.090, 0.040, 0.008), Z, (None, None)), "noir")
    P("fixe", tourne([(0.020, 0), (0.030, 0.004), (0.031, 0.016), (0.024, 0.022), (0, 0.023)], (XB + 0.006, KY, KZ), X, 20), "jaune")
    P("fixe", boulon((XB + 0.028, KY, KZ), X, 0.0110, 0.006), "chrome", dens=0.5)

    # siège creusé, réglable
    colonne(P, (0, 0, 0), (0, 0.330, 0), (0, 0.470, 0))
    siege(P, -0.195, 0.195, 0.530, 0.165, 0.175, pente=0.05, bosse=0.012, ep=0.058, creux=0.016)
    return tour, YA
