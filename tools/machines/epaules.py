"""Châssis commun à la presse épaules et à la machine à élévations latérales Matrix Aura des salles Basic-Fit : tour basse
à droite du pratiquant, deux poutres, poteau arrière, siège réglable et dossier.

Relevé sur l'image Basic-Fit de la presse épaules, puis contrôlé sur l'image officielle des élévations latérales. Repère du
pratiquant : origine au sol, sous le montant du dossier, z vers l'avant, x vers sa gauche. Tour tournée de 57,5° vers lui.
"""
import math

import numpy as np

from atelier import balaye, contour, lisse, pied, plaque, poulie, rect, tube, unit, v
from pieces import X, Y, Z, colonne, patte, poutre, siege
from tour import EC, Tour

ZP = -0.715  # poteau arrière


def chassis(M, montant, assise):
    """Pose le châssis. montant : haut du montant du dossier (y, z) ; assise : (z0, z1, y, l0, l1, pente, bosse)."""
    P = M.pose
    b = math.radians(32.5)
    tour = Tour(M, (-0.709, 0, 0.165), (math.cos(b), 0, -math.sin(b)), haut=-0.245)
    loc = tour.loc
    tour.arche()
    tour.socle(-0.170)
    tour.coiffe()
    tour.coiffe(arriere=True)
    tour.carenage()
    tour.pile()
    tour.fiche(-0.157, 0.960)
    tour.gourde(1, 0.990)
    YA, NA = tour.renvoi()

    # poteau arrière et poutres : la haute file droit, la basse passe par le montant du dossier
    P("fixe", tube([(0, 0.012, ZP), (0, 0.800, ZP)], 0.0355, 18, (None, "plat")), "noir")
    P("fixe", pied(0, ZP, 0.0365), "caoutchouc", dens=0.6)
    a, c = loc(EC, 0.636, 0.010), v(0, 0.636, ZP)
    d = unit(c - a)
    poutre(P, [a + d * 0.05, c - d * 0.02], 0.048, 0.086)
    patte(P, a + d * 0.030, d, 0.085, 0.094, 0.058, "orange")
    patte(P, c - d * 0.030, -d, 0.095, 0.094, 0.058, "noir")
    a, m = loc(EC, 0.162, 0.010), v(0, 0.140, -0.040)
    t = lisse([a, a + v(0.145, 0, -0.045), (-0.360, 0.158, -0.080), (-0.150, 0.150, -0.045), m], pas=7)
    poutre(P, t, 0.048, 0.086)
    patte(P, a + unit(v(0.145, 0, -0.045)) * 0.030, (0.145, 0, -0.045), 0.085, 0.094, 0.058, "orange")
    poutre(P, [(0, 0.140, -0.050), (0, 0.140, ZP + 0.02)], 0.050, 0.094)
    poutre(P, [(0, 0.140, 0.225), (0, 0.140, -0.020)], 0.046, 0.080)

    # montant du dossier, son raidisseur, siège réglable
    P("fixe", tube([(0, 0.012, 0), (0, *montant)], 0.0355, 18, (None, "plat")), "noir")
    P("fixe", pied(0, 0, 0.0365), "caoutchouc", dens=0.6)
    k = (0.405 - 0.012) / (montant[0] - 0.012)
    P("fixe", balaye(lisse([(0, 0.405, montant[1] * k - 0.01), (0, 0.390, -0.215), (0, 0.300, -0.330), (0, 0.170, -0.400)], pas=8), rect(0.030, 0.050, 0.008), X, (None, None)), "noir")
    y = assise[2]
    colonne(P, (0, 0, 0.283), (0, 0.300, 0.190), (0, y - 0.055, 0.190 - (y - 0.355) * 0.31))
    siege(P, *assise[:3], *assise[3:5], pente=assise[5], bosse=assise[6])

    # poulies de renvoi au pied de la tour
    q = loc(0.060, 0.470, 0.075)
    P("fixe", poulie(q, tour.TU, 0.045), "laque")
    P("fixe", plaque(contour([(-0.090, -0.050), (0.050, -0.050), (0.050, 0.050), (-0.090, 0.050)], 0.02, 3), 0.012, q + tour.TU * 0.022, tour.TN, Y), "orange", dens=0.6)
    P("fixe", tube([loc(0.060, YA - 0.02, -NA + 0.050), q + tour.TN * -0.044], 0.0040, 6), "caoutchouc", dens=0.3)
    return tour, YA, q


SEIN = [(0.122, 0), (0.122, 0.085), (0.178, 0.150), (0.180, 0.235), (0.122, 0.320), (0.114, 0.500)]  # demi-largeurs du dossier


def contour_dossier(H):
    """Dossier galbé : large au niveau des reins, étroit entre les omoplates."""
    d = SEIN[:-1] + [(SEIN[-1][0], H)]
    return contour(d + [(-x, y) for x, y in d[::-1]], [0.030, 0.045, 0.060, 0.060, 0.050, 0.028, 0.028, 0.050, 0.060, 0.060, 0.045, 0.030], 5)
