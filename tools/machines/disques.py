"""Pièces communes aux machines à disques Matrix Magnum : tubes cintrés, patins au sol, broches chromées, disques, axes."""
import math

import numpy as np

from atelier import balaye, boulon, contour, cylindre, lisse, pave, plaque, rect, tourne, tube, unit, v

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def cintre(P, pts, r=0.0380, g="fixe", mat="noir", bouts=(None, None), n=18, pas=7):
    """Tube rond passant par pts, cintres adoucis."""
    return P(g, tube(lisse(pts, pas=pas) if len(pts) > 2 else pts, r, n, bouts), mat)


def caisson(P, pts, l=0.050, h=0.100, g="fixe", mat="noir", haut=Y, bouts=("plat", "plat"), pas=7):
    """Tube rectangulaire : l en largeur, h le long de haut."""
    return P(g, balaye(lisse(pts, pas=pas) if len(pts) > 2 else pts, rect(l, h, 0.012), haut, bouts), mat)


def patin(P, pts, l=0.080, h=0.056):
    """Longeron posé au sol, aux flancs ronds, avec une semelle à chaque bout."""
    q = [v(*p) for p in pts]
    P("fixe", balaye(lisse(q, pas=7) if len(q) > 2 else q, rect(l, h, 0.024, 4), Y, ("dome", "dome")), "noir")
    for a, b in ((q[0], q[1]), (q[-1], q[-2])):
        d = unit(b - a)
        P("fixe", pave((a[0] + d[0] * 0.045, 0.005, a[2] + d[2] * 0.045), (0.105, 0.010, 0.075), d, Y, r=0.01), "caoutchouc", dens=0.6)


def broche(P, a, d, L=0.300, g="fixe", r=0.0245, col=0.0400):
    """Broche porte-disques chromée : bague noire en a, tige de longueur L vers d."""
    a, d = v(*a), unit(v(*d))
    P(g, tourne([(col * 0.75, -0.020), (col, -0.016), (col, 0.030), (col * 0.9, 0.036), (r, 0.037)], a, d, 20), "noir", dens=0.8)
    P(g, tourne([(r, 0.036), (r, L - 0.012), (r - 0.004, L - 0.004), (r - 0.010, L), (0, L)], a, d, 18), "chrome")


def disque(P, c, d, R=0.200, ep=0.040, g="fixe", poignees=True):
    """Disque de fonte centré en c, d'axe d : jante, voile en creux, moyeu, trois poignées en relief."""
    c, d = v(*c), unit(v(*d))
    h = ep / 2
    w = h * 0.45
    P(g, tourne([(0.026, -h), (0.050, -h), (0.056, -w), (R - 0.040, -w), (R - 0.030, -h), (R - 0.006, -h), (R, -h + 0.006), (R, h - 0.006), (R - 0.006, h), (R - 0.030, h), (R - 0.040, w), (0.056, w), (0.050, h), (0.026, h)], c, d, 40), "caoutchouc")
    if poignees:
        e = unit(np.cross(d, Y) if abs(d[1]) < 0.9 else np.cross(d, X))
        f = np.cross(d, e)
        rm = (R - 0.040 + 0.056) / 2
        for a in np.radians((90, 210, 330)):
            u, t = e * math.cos(a) + f * math.sin(a), -e * math.sin(a) + f * math.cos(a)
            for s in (-1, 1):
                k = contour([(-0.034, -0.013), (0.034, -0.013), (0.034, 0.013), (-0.034, 0.013)], 0.012, 4)
                P(g, plaque(k if s > 0 else k, 0.002, c + u * rm + d * s * (w + 0.0008), t, u), "laque", dens=0.5)


def charge(P, a, d, n=1, R=0.200, g="fixe", ep=0.040, recul=0.040):
    """n disques enfilés sur une broche, contre sa bague."""
    a, d = v(*a), unit(v(*d))
    for i in range(n):
        disque(P, a + d * (recul + ep / 2 + i * (ep + 0.002)), d, R, ep, g)


def axe(P, a, b, r=0.0400, g="bras", bout="chrome"):
    """Fourreau d'articulation de a à b, écrou à chaque bout."""
    a, b = v(*a), v(*b)
    d = unit(b - a)
    P(g, cylindre(a, b, r, 22, 0.004), "noir")
    for q, s in ((a, -1), (b, 1)):
        P(g, boulon(q, d * s, 0.0150, 0.009), bout, dens=0.6)


def gousset(P, pts, x, ep=0.008, g="fixe", mat="noir", r=0.01):
    """Tôle verticale dans le plan x = constante ; pts en (z, y)."""
    P(g, plaque(contour(pts, r, 3), ep, (x, 0, 0), Z, Y), mat)
