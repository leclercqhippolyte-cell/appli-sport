"""Châssis commun à la leg extension et au leg curl assis Matrix Aura des salles Basic-Fit : tour de charge à droite du
pratiquant, base, siège relevé vers les genoux, dossier sur glissière, poignées.

Relevé sur l'image officielle de la leg extension, puis contrôlé sur celle du leg curl assis. Le siège est tourné de 22°
par rapport à la tour. Repère du pratiquant : origine au sol, sous l'arrière du dossier, z vers l'avant, x vers sa gauche.
"""
import math

import numpy as np

from atelier import arrondi, balaye, boulon, contour, courbe, coussin, cylindre, lisse, pied, plaque, rect, tourne, tube, unit, v
from tour import Tour

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
BIAIS = math.radians(22)
KY, KZ, XC = 0.690, 0.965, -0.440  # axe des genoux (hauteur, avancée), plan du bloc mécanique


def chassis(M):
    """Pose le châssis dans la machine M. Renvoie la tour, la hauteur et le recul de sa poulie haute."""
    P = M.pose
    # tour de charge, à droite du pratiquant
    tour = Tour(M, (-0.677, 0, 0.356), (math.cos(BIAIS), 0, math.sin(BIAIS)))
    loc = tour.loc
    tour.arche()
    tour.coiffe()
    tour.coiffe(arriere=True)
    tour.carenage()
    tour.pile()
    tour.fiche(0.180, 1.030)
    tour.gourde(-1)
    YA, NA = tour.renvoi()

    # base : deux poteaux avant parallèles à la tour, longerons, traverse basse
    RP = 0.0335
    NF = 0.494  # distance des poteaux avant à la tour
    for s in (-1, 1):
        P("fixe", balaye([loc(s * 0.268, 0.100, 0.020), loc(s * 0.282, 0.100, NF)], rect(0.050, 0.092, 0.012), Y, (None, None)), "orange" if s < 0 else "noir")
    P("fixe", balaye([loc(-0.282, 0.100, NF), loc(0.282, 0.100, NF)], rect(0.048, 0.096, 0.012), Y, (None, None)), "noir")
    for y in (0.080, 0.122):
        P("fixe", boulon(loc(0.055, y, NF + 0.024), tour.TN, 0.011, 0.008), "acier", dens=0.6)
    # poteau avant (orange), cintré vers le bloc de l'axe ; poteau arrière (noir), cintré jusqu'à la glissière du dossier
    pa = [loc(-0.282, 0.012, NF), loc(-0.282, 0.330, NF), loc(-0.284, 0.440, NF - 0.004), loc(-0.305, 0.520, NF - 0.020), loc(-0.352, 0.572, NF - 0.050), loc(-0.420, 0.592, NF - 0.090)]
    P("fixe", tube(lisse(pa, pas=8), RP, 16, (None, None)), "orange")
    pr = [loc(0.282, 0.012, NF), loc(0.284, 0.370, NF), loc(0.302, 0.452, NF), loc(0.345, 0.520, NF), loc(0.600, 0.800, NF)]
    mat = P("fixe", tube(lisse(pr, pas=8), RP, 16, (None, None)), "noir")
    for a in (-0.282, 0.282):
        q = loc(a, 0, NF)
        P("fixe", pied(q[0], q[2], 0.0345), "caoutchouc", dens=0.6)
    # jambe avant, sous le milieu du siège, sur sa platine
    ja = [(0, 0.012, 0.915), (0, 0.075, 0.862), (0, 0.160, 0.790), (0, 0.255, 0.712), (0, 0.340, 0.682), (0, 0.410, 0.700), (0, 0.465, 0.740)]
    P("fixe", tube(lisse(ja, pas=7), 0.0325, 16, (None, None)), "noir")
    P("fixe", plaque(contour([(-0.075, 0.850), (0.075, 0.850), (0.075, 0.985), (-0.075, 0.985)], 0.014, 3), 0.012, (0, 0.007, 0), X, Z), "noir")
    # longeron oblique du bloc d'axe au poteau arrière, traverse vers la tour
    P("fixe", balaye([(-0.085, 0.452, 0.985), (-0.030, 0.265, 0.470)], rect(0.058, 0.066, 0.014), Y, (None, None)), "orange")
    P("fixe", balaye([loc(-0.268, 0.480, 0.010), (-0.120, 0.448, 0.950)], rect(0.050, 0.080, 0.012), Y, (None, None)), "orange")

    # siège : assise relevée vers les genoux, un peu moins que sur l'image pour laisser le creux du genou libre
    hs = courbe([(0.440, 0.452), (0.560, 0.476), (0.700, 0.507), (0.840, 0.543), (0.890, 0.562), (0.920, 0.569), (0.955, 0.555)])
    bs = courbe([(0.440, 0.390), (0.600, 0.426), (0.840, 0.484), (0.900, 0.500), (0.955, 0.510)])
    P("fixe", coussin(contour([(0.450, -0.205), (0.955, -0.245), (0.955, 0.245), (0.450, 0.205)], [0.055, 0.030, 0.030, 0.055], 5), 0.060, (0, 0.500, 0), Z, X, 0.004,
                      lambda z, x: hs(z) - 0.560, lambda z, x: bs(z) - 0.500), "sellerie", lisse=60)
    P("fixe", balaye(lisse([(0, 0.372, 0.460), (0, 0.407, 0.600), (0, 0.460, 0.820), (0, 0.480, 0.890)]), rect(0.300, 0.018, 0.005, 2), Y), "laque", dens=0.6)
    P("fixe", balaye([(0, 0.315, 0.372), (0, 0.440, 0.830)], rect(0.052, 0.066, 0.012), Y, (None, "plat")), "noir")
    for s in (-1, 1):  # poignées en U de part et d'autre du siège
        u = arrondi([(s * 0.050, 0.372, 0.655), (s * 0.268, 0.360, 0.612), (s * 0.268, 0.352, 0.545), (s * 0.268, 0.514, 0.556), (s * 0.268, 0.578, 0.735)], [0.040, 0.045, 0.035], 14)
        P("fixe", tube(u, 0.0125, 12, (None, None)), "noir")
        a, b = v(s * 0.268, 0.530, 0.600), v(s * 0.268, 0.581, 0.744)
        d, L = unit(b - a), np.linalg.norm(b - a)
        P("fixe", tourne([(0.012, 0), (0.0205, 0.001), (0.0205, 0.014), (0.017, 0.016)], a, d, 18), "chrome", dens=0.7)
        P("fixe", tourne([(0.017, 0.015), (0.0185, L * 0.5), (0.017, L - 0.034)], a, d, 18), "caoutchouc")
        P("fixe", tourne([(0.017, L - 0.036), (0.0205, L - 0.034), (0.0205, L - 0.004), (0.018, L), (0, L + 0.001)], a, d, 18), "chrome", dens=0.7)

    # dossier et sa glissière réglable
    D0, D1 = v(0, 0.597, 0.430), v(0, 1.066, 0.196)
    dd = unit(D1 - D0)
    dn = v(0, -dd[2], dd[1])  # vers le dos du pratiquant : face avant du coussin
    hd = np.linalg.norm(D1 - D0)
    P("fixe", coussin(contour([(-0.135, 0), (0.135, 0), (0.150, hd - 0.030), (0.090, hd), (-0.090, hd), (-0.150, hd - 0.030)], [0.035, 0.035, 0.045, 0.10, 0.10, 0.045], 6), 0.045, D0 - dn * 0.050, X, dd, 0.008), "sellerie", lisse=60)
    P("fixe", plaque(contour([(-0.115, 0.030), (0.115, 0.030), (0.125, hd - 0.040), (-0.125, hd - 0.040)], 0.03, 4), 0.010, D0 - dn * 0.056, X, dd), "laque", dens=0.5)
    P("fixe", balaye([(0, 0.834, 0.262), (0, 0.834, -0.190)], rect(0.040, 0.046, 0.005, 2), Y), "chrome")
    P("fixe", balaye([(0, 0.834, 0.170), (0, 0.834, -0.080)], rect(0.066, 0.076, 0.012), Y), "noir")
    P("fixe", balaye([(0, 0.834, -0.062), (0, 0.834, -0.092)], rect(0.086, 0.096, 0.020), Y), "caoutchouc")
    P("fixe", cylindre((0, 0.868, 0.022), (0, 0.926, 0.022), 0.0135, 12), "laque", dens=0.6)
    P("fixe", tourne([(0.012, 0), (0.014, 0.012), (0.030, 0.022), (0.031, 0.032), (0.022, 0.037), (0, 0.038)], (0, 0.924, 0.022), Y, 18), "jaune")
    return tour, YA, NA
