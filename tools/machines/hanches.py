"""Châssis commun aux machines à adducteurs et à abducteurs Matrix Aura des salles Basic-Fit : tour basse face au
pratiquant, base, arche arrière qui porte le dossier, siège, poignées, axes des bras et disque de réglage.

Relevé sur l'image officielle de la machine à abducteurs, puis contrôlé sur celle de la machine à adducteurs.
Repère du pratiquant : origine au sol, entre les pieds de l'arche arrière, z vers l'avant (la tour), x vers sa gauche.
"""
import math

import numpy as np

from atelier import arrondi, balaye, boulon, contour, coussin, cylindre, lisse, pave, pied, plaque, poulie, rect, tourne, tube, unit, v
from pieces import dossier, manche, voute
from tour import EC, Tour

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
XA, ZA = 0.138, 0.225  # axes verticaux des bras, sous les hanches
ZT = 1.252             # avancée de la tour


def chassis(M):
    """Pose le châssis dans la machine M. Renvoie la tour et la hauteur de sa poulie haute."""
    P = M.pose
    tour = Tour(M, (0, 0, ZT), (0, 0, -1), haut=-0.245, base=0.195)
    tour.arche()
    tour.coiffe()
    tour.coiffe(arriere=True)
    tour.carenage()
    tour.pile()
    tour.gourde(-1, 0.945)
    YA, _ = tour.renvoi()
    P("tour", poulie((0, 0.215, ZT - 0.045), X, 0.052), "laque")
    P("tour", balaye([(0, 0.150, ZT - 0.045), (0, 0.260, ZT - 0.045)], rect(0.070, 0.030, 0.006, 1), X), "orange", dens=0.5)

    # arche arrière et tube du dossier, sciés en biais
    RA = 0.2557
    c = [(-RA, 0.012, 0), (-RA, 0.180, 0)] + [(-RA * math.cos(a), 0.278 + 0.256 * math.sin(a), 0) for a in np.radians(np.arange(0, 181, 12))] + [(RA, 0.180, 0), (RA, 0.012, 0)]
    P("fixe", tube(lisse(c, pas=8), 0.040, 18, (None, None)), "noir")
    for s in (-1, 1):
        P("fixe", pied(s * RA, 0, 0.0405), "caoutchouc", dens=0.7)
    b, h = v(0, 0.545, -0.020), v(0, 1.120, -0.284)
    dd = unit(h - b)
    dn = v(0, -dd[2], dd[1])  # vers le dos du pratiquant
    P("fixe", tube([b, h], 0.0385, 18, (None, "plat")), "noir")

    # base : longerons cintrés, traverse des axes, capot
    for s in (-1, 1):
        lon = [(s * 0.244, 0.062, 0.020), (s * 0.222, 0.075, 0.280), (s * 0.180, 0.092, 0.540), (s * 0.176, 0.100, 0.680), (s * 0.205, 0.112, 0.900), (s * EC, 0.118, ZT - 0.010)]
        P("fixe", balaye(lisse(lon, pas=9), rect(0.046, 0.090, 0.012), Y, (None, None)), "noir")
        P("fixe", plaque(contour([(0.020, 0.020), (0.150, 0.020), (0.185, 0.070), (0.150, 0.122), (0.020, 0.122)], 0.014, 3), 0.054, (s * 0.240, 0, 0), Z, Y), "noir")
        P("fixe", plaque(contour([(ZT - 0.030, 0.050), (ZT - 0.200, 0.055), (ZT - 0.235, 0.110), (ZT - 0.200, 0.172), (ZT - 0.030, 0.172)], 0.014, 3), 0.058, (s * 0.250, 0, 0), Z, Y), "orange")
        for z, y in ((0.070, 0.070), (0.115, 0.074), (ZT - 0.120, 0.112), (ZT - 0.165, 0.112)):
            P("fixe", boulon((s * (0.268 if z < 1 else 0.280), y, z), (s, 0, 0), 0.0110, 0.009), "chrome", dens=0.6)
    P("fixe", balaye([(-0.225, 0.085, ZA), (0.225, 0.085, ZA)], rect(0.070, 0.060, 0.026, 4), Y, (None, None)), "noir")
    for z0, z1, y0, y1, l0, l1 in ((0.440, 0.800, 0.158, 0.172, 0.166, 0.158), (0.800, 1.160, 0.172, 0.186, 0.158, 0.172)):
        t = [(l0, z0), (l1, z1), (-l1, z1), (-l0, z0)]
        P("fixe", plaque(contour(t, 0.006, 2), 0.070, (0, (y0 + y1) / 2, 0), X, Z, ch=0.004), "laque")
    P("fixe", plaque(contour([(0.040, 0.100), (0.190, 0.100), (0.166, 0.440), (0.040, 0.440)], 0.006, 2), 0.060, (0, 0.128, 0), X, Z, ch=0.004), "laque")

    # axes des bras, disque de réglage à droite et son levier
    for s in (-1, 1):
        P("fixe", cylindre((s * XA, 0.090, ZA), (s * XA, 0.560, ZA), 0.0270, 18), "noir")
    disque = lambda x, y, r, h: tourne([(0, 0), (r - 0.006, 0), (r, 0.004), (r, 0.010), (r - 0.007, 0.013), (r - 0.007, h - 0.013), (r, h - 0.010), (r, h - 0.004), (r - 0.006, h), (0, h)], (x, y, ZA), Y, 36)  # noqa: E731
    P("fixe", disque(-XA, 0.128, 0.170, 0.066), "laque")
    P("fixe", plaque(contour([(-XA - 0.028, 0.110), (-0.262, 0.250), (-0.262, 0.330), (-0.225, 0.330), (-XA + 0.028, 0.200)], 0.014, 3), 0.008, (0, 0.200, 0), X, Z), "laque", dens=0.6)
    lev = arrondi([(-0.248, 0.200, 0.306), (-0.248, 0.375, 0.306), (-0.248, 0.505, 0.612)], [0.060], 12)
    P("fixe", tube(lev, 0.0115, 12, (None, None)), "noir")
    manche(P, v(-0.248, 0.430, 0.434), v(-0.248, 0.508, 0.618))
    for x in (-0.050, 0.050):
        P("fixe", pave((-XA + x, 0.215, ZA - 0.095), (0.012, 0.050, 0.030), r=0.004), "noir", dens=0.6)
    P("fixe", cylindre((-XA - 0.085, 0.222, ZA - 0.095), (-XA + 0.085, 0.222, ZA - 0.095), 0.0125, 12), "chrome", dens=0.6)
    P("fixe", cylindre((-XA - 0.042, 0.222, ZA - 0.095), (-XA + 0.042, 0.222, ZA - 0.095), 0.0180, 12), "noir", dens=0.6)

    # siège : bosse centrale entre les cuisses, plateau boulonné, poignées en U (6 cm plus haut que sur l'image, pour les bras du personnage)
    def dessus(z, x):
        bosse = 0.050 * math.exp(-(x / 0.050) ** 2) * math.exp(-((z - 0.335) / 0.115) ** 2)
        return 0.628 + bosse - 0.010 * math.exp(-((z - 0.130) / 0.09) ** 2) - (0.020 * ((z - 0.400) / 0.07) ** 2 if z > 0.400 else 0) - 0.590

    P("fixe", coussin(contour([(0.000, -0.195), (0.250, -0.215), (0.462, -0.165), (0.462, 0.165), (0.250, 0.215), (0.000, 0.195)], [0.05, 0.10, 0.06, 0.06, 0.10, 0.05], 6), 0.070, (0, 0.590, 0), Z, X, 0.004,
                      dessus, lambda z, x: -0.032), "sellerie", lisse=60)
    P("fixe", plaque(contour([(-0.150, 0.040), (0.150, 0.040), (0.120, 0.400), (-0.120, 0.400)], 0.03, 3), 0.012, (0, 0.553, 0), X, Z), "laque", dens=0.6)
    P("fixe", pave((0, 0.528, ZA), (0.170, 0.044, 0.120), r=0.010, ch=0.003), "noir", dens=0.6)
    for y in (0.500, 0.480):
        P("fixe", plaque(contour([(-0.185, ZA - 0.055), (0.185, ZA - 0.055), (0.185, ZA + 0.055), (-0.185, ZA + 0.055)], 0.030, 4), 0.010, (0, y, 0), X, Z), "noir", dens=0.7)
    for s in (-1, 1):
        for x in (0.045, 0.095):
            for z in (-0.035, 0.035):
                P("fixe", boulon((s * x, 0.505, ZA + z), Y, 0.0095, 0.014), "chrome", dens=0.5)
        u = arrondi([(s * 0.060, 0.462, ZA), (s * 0.150, 0.466, 0.175), (s * 0.250, 0.550, 0.085), (s * 0.250, 0.642, 0.110), (s * 0.250, 0.666, 0.360)], [0.05, 0.045, 0.045], 12)
        P("fixe", tube(u, 0.0125, 12, (None, None)), "noir")
        manche(P, v(s * 0.250, 0.652, 0.215), v(s * 0.250, 0.668, 0.372))

    # dossier : dos arrondi en haut, attaches en tôle
    D0 = b + dd * 0.125 + dn * 0.122
    dossier(P, voute(0.150, 0.150, 0.545, 0.150), D0, dd, 0.066)
    D0 = D0 - dn * 0.033
    for t in (0.115, 0.375):
        P("fixe", plaque(contour([(-0.085, t - 0.030), (0.085, t - 0.030), (0.085, t + 0.030), (-0.085, t + 0.030)], 0.026, 4), 0.026, D0 - dn * 0.050, X, dd), "noir", dens=0.6)
        for s in (-1, 1):
            P("fixe", boulon(D0 - dn * 0.063 + dd * t + v(s * 0.066, 0, 0), -dn, 0.010, 0.006), "chrome", dens=0.5)
    return tour, YA


def bras(M, phi, ext, pad, bout):
    """Bras de gauche (celui de droite est son symétrique), écarté de phi degrés vers l'extérieur.

    ext : 1 = coussin tourné vers l'extérieur (adducteurs), -1 = vers l'intérieur (abducteurs), et repose-pieds du même
    côté ; pad : (début, fin, bas, haut, rayon du haut) du coussin le long du bras ; bout : longueur du tube des pieds.
    """
    P = M.pose
    a = math.radians(phi)
    r, n = v(math.sin(a), 0, math.cos(a)), v(math.cos(a), 0, -math.sin(a)) * ext
    o = v(XA, 0, ZA)
    q = lambda s, y, e=0.0: o + r * s + v(0, y, 0) + n * e  # noqa: E731
    P("bras", cylindre(q(0, 0.425), q(0, 0.478), 0.0330, 18), "noir")
    P("bras", tourne([(0, 0), (0.106, 0), (0.112, 0.004), (0.112, 0.010), (0.105, 0.013), (0.105, 0.045), (0.112, 0.048), (0.112, 0.054), (0.106, 0.058), (0, 0.058)], q(0, 0.355), Y, 30), "laque")
    P("bras", pave(q(0.060, 0.384), (0.100, 0.046, 0.090), n, Y, r=0.010, ch=0.003), "laque", dens=0.6)
    SB = 0.235
    P("bras", tube([q(0.020, 0.452), q(SB, 0.452)], 0.0270, 16, (None, "dome")), "noir")
    c = arrondi([q(SB, 0.690), q(SB, 0.330), q(bout, 0.245)], [0.110], 10)
    P("bras", tube(c, 0.0270, 16, (None, "plat")), "noir")
    s0, s1, y0, y1, R = pad
    ct = contour([(s0, y0), (s1, y0), (s1, y1), (s0, y1)], [0.030, 0.030, R, R * 0.75], 8)
    e = 0.034
    P("bras", plaque(ct * [0.96, 0.96] + [(s0 + s1) * 0.02, (y0 + y1) * 0.02], 0.012, q(0, 0, e), r, Y), "laque", dens=0.7)
    P("bras", coussin(ct, 0.062, q(0, 0, e + 0.036), r, Y, 0.012), "sellerie", lisse=60)
    P("bras", plaque(contour([(SB - 0.030, y0 - 0.045), (s1 - 0.040, y0 - 0.035), (s1 - 0.030, y0 + 0.03), (SB - 0.030, y0 + 0.03)], 0.016, 3), 0.008, q(0, 0, 0.026), r, Y), "noir", dens=0.6)
    for s, y in ((SB + 0.05, y0 + 0.07), (s1 - 0.07, y0 + 0.07), ((s0 + s1) / 2, y1 - 0.06)):
        P("bras", boulon(q(s, y, e - 0.006), -n, 0.0095, 0.006), "chrome", dens=0.5)
    for k in (bout - 0.140, bout - 0.020):  # repose-pieds : deux manches entre lesquels se cale la semelle
        y = 0.330 + (0.245 - 0.330) * (k - SB) / (bout - SB)
        P("bras", cylindre(q(k, y, 0.015), q(k, y, 0.060), 0.0130, 12), "noir", dens=0.6)
        manche(P, q(k, y, 0.045), q(k, y, 0.215), 0.0190, "bras")
    return q


def infos(tour, YA, angle, sol):
    A = lambda p: np.round(p, 4).tolist()  # noqa: E731
    return {
        "bras": {"pivot": [XA, 0, ZA], "axe": [0, 1, 0], "angle": angle},
        "poignee": [A((0.250, 0.6555, 0.252)), A((0.250, 0.6635, 0.330))],
        "pile": {"cable": A(tour.loc(0, tour.yt + 0.044, -0.129)), "haut": A(tour.loc(0, YA, -0.129)), "course": 0.24},
        "fondu": {"tour": ["face"], "pile": ["face"]},
        "sol": sol,
    }
