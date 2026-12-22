"""Chest press convergente des salles Basic-Fit (Matrix Aura G3-S13), modélisée dans Blender.

    python tools/machines/chest_press.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur la photo d'Hippolyte : l'angle de prise de vue a été retrouvé à partir des dimensions du
constructeur (128 × 155 × 175 cm), puis chaque pièce mesurée dans la photo. Origine : au sol, sous le pied arrière ;
le pratiquant est assis vers z = 0,76 et regarde vers +z. Demande le module bpy (pip install bpy) et Pillow.
"""
import argparse
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atelier import (Machine, Piece, aplat, arrondi, balaye, boulon, contour, coussin, cylindre, lisse, pave, pied, plaque, poulie, rect, soudure, surface, tourne, tube, unit, v)  # noqa: E402

RT = 0.042  # rayon des gros tubes
X, Y = (1, 0, 0), (0, 1, 0)

M = Machine("chest-press")
P = M.pose

# ---------- cadre arrière : tube du dossier incliné et montant cintré, réunis en haut ----------
D0, D1 = v(0, 0.012, 0.692), v(0, 1.213, 0.245)
dd = unit(D1 - D0)              # direction du tube du dossier
dn = v(0, -dd[2], dd[1])        # normale au dossier, vers le pratiquant
sur = lambda s, t, x=0.0: D0 + dd * s + dn * t + v(x, 0, 0)  # noqa: E731  point repéré le long du dossier
t_dos = P("dos", tube([D0 + dd * 0.005, D1], RT, 18, (None, "dome"), dome=0.35), "noir")
t_mont = P("dos", tube(lisse([(0, 0.012, 0), (0, 0.45, 0), (0, 0.86, 0), (0, 0.94, 0.005), (0, 1.01, 0.028), (0, 1.066, 0.070), (0, 1.107, 0.124), (0, 1.132, 0.185), (0, 1.150, 0.262)]), RT, 18), "noir")
P("dos", soudure(t_dos, (0, 1.140, 0.215), (0, 0.22, 0.97), RT), "noir")
for z in (0.0, 0.692):
    P("dos", pied(0, z), "caoutchouc", dens=0.7)

# longeron et son prolongement jusqu'aux pivots
longeron = P("fixe", balaye([(0, 0.094, 0.030), (0, 0.094, 0.690)], rect(0.058, 0.094, 0.014), Y, (None, None)), "noir")
P("fixe", balaye([(0, 0.094, 0.690), (0, 0.094, 0.900)], rect(0.050, 0.060, 0.012), Y, (None, "plat")), "noir")
P("fixe", soudure(longeron, (0, 0.20, 0.622), -dd, RT + 0.001), "noir")


# coussins : dossier cintré à la taille en bas, appui-tête qui s'avance vers le haut
def dossier(s0, s1, larg, t0, ep, rayons, dessus=None, dessous=None):
    """Coussin fixé au tube du dossier entre s0 et s1 ; larg : (hauteur, demi-largeur) de bas en haut."""
    droite = [(-x, y) for y, x in larg]
    c = contour(droite + [(-x, y) for x, y in droite[::-1]], list(rayons) + list(rayons)[::-1], 5)
    e1 = v(*X) if np.dot(np.cross(X, dd), dn) > 0 else -v(*X)
    P("dos", coussin(c, ep, sur(s0, t0), e1, dd, 0.009, dessus, dessous), "sellerie", lisse=60)
    h = s1 - s0
    P("dos", plaque(np.c_[c[:, 0] * 0.9, h / 2 + (c[:, 1] - h / 2) * 0.93], 0.010, sur(s0, t0 - 0.004), e1, dd), "laque", dens=0.5)


dossier(0.470, 0.962, [(0, 0.150), (0.27, 0.134), (0.41, 0.157), (0.492, 0.140)], 0.054, 0.062, [0.055, 0.30, 0.09, 0.05],
        lambda x, y: 0.013 * math.exp(-((y - 0.38) / 0.10) ** 2) + 0.004 * math.exp(-(y / 0.09) ** 2))
dossier(0.984, 1.256, [(0, 0.138), (0.272, 0.118)], 0.058, 0.060, [0.055, 0.055], lambda x, y: 0.045 * max(0, y / 0.272) ** 1.35, lambda x, y: 0.020 * y / 0.272)
P("dos", pave(sur(1.15, 0.055), (0.09, 0.13, 0.055), X, dd), "noir", dens=0.5)
P("dos", pave(sur(0.372, 0.050), (0.030, 0.215, 0.036), X, dd), "noir", dens=0.7)  # glissière devant le tube, sous le dossier

# poulie de renvoi sous le coude du montant, tiges de guidage chromées et leur platine
P("dos", poulie((-0.058, 1.109, 0.175), X, 0.066), "laque")
P("dos", cylindre((-0.075, 1.109, 0.175), (0.050, 1.109, 0.175), 0.010, 8), "acier", dens=0.5)
for x in (-0.030, 0.030):
    P("dos", cylindre((x, 0.135, 0.126), (x, 0.812, 0.126), 0.0095, 10), "chrome")
P("dos", pave((0, 0.812, 0.085), (0.094, 0.012, 0.115)), "noir", dens=0.6)
# poulies basses, de part et d'autre du longeron
P("dos", poulie((0.052, 0.082, 0.086), X, 0.062), "laque")
P("dos", plaque(contour([(0.040, 0.020), (0.125, 0.020), (0.135, 0.135), (0.030, 0.135)], 0.02), 0.006, (0.073, 0, 0), (0, 0, 1), Y), "noir", dens=0.6)
P("dos", boulon((0.076, 0.082, 0.086), X), "acier", dens=0.6)
P("dos", poulie((-0.052, 0.138, 0.182), X, 0.058), "laque")
# ancrage du câble : tendeur chromé
P("dos", cylindre((0.030, 1.040, 0.062), (0.030, 0.965, 0.062), 0.007, 8), "chrome", dens=0.5)
P("dos", boulon((0.036, 1.052, 0.058), X, 0.012, 0.016), "acier", dens=0.5)
fil = lambda a, b, g="dos": P(g, tube([a, b], 0.0032, 5), "caoutchouc", dens=0.4)  # noqa: E731
fil((0.0, 0.330, 0.352), (-0.050, 1.120, 0.240))  # came -> poulie haute

# chariot des poulies mobiles (il descend quand on pousse)
for y in (0.652, 0.540):
    P("chariot", poulie((0, y, 0.080), X, 0.054, cachee=True), "laque")
    P("chariot", boulon((0.024, y, 0.080), X), "acier", dens=0.6)
for x in (-0.021, 0.021):
    P("chariot", plaque(contour([(0.050, 0.505), (0.110, 0.505), (0.142, 0.520), (0.142, 0.672), (0.110, 0.687), (0.050, 0.687)], 0.02, 3), 0.006, (x, 0, 0), (0, 0, 1), Y), "noir", dens=0.7)
for x in (-0.030, 0.030):
    P("chariot", cylindre((x, 0.497, 0.126), (x, 0.692, 0.126), 0.016, 12), "caoutchouc", dens=0.7)

# ---------- cames : deux disques entre deux plaques en A posées sur le longeron ----------
P("fixe", poulie((0.013, 0.316, 0.440), X, 0.086, 0.022, 28), "noir")
P("fixe", poulie((-0.013, 0.316, 0.430), X, 0.086, 0.022, 28, cachee=True), "noir")
piedA = contour([(0.312, 0.138), (0.384, 0.138), (0.402, 0.186), (0.430, 0.204), (0.460, 0.186), (0.488, 0.138), (0.552, 0.138), (0.517, 0.215), (0.474, 0.300), (0.424, 0.345), (0.372, 0.300), (0.334, 0.215)],
                [0, 0, 0.02, 0.02, 0.02, 0, 0, 0.05, 0.05, 0.045, 0.05, 0.05], 3)
for x in (-0.036, 0.036):
    P("fixe", plaque(piedA, 0.008, (x, 0, 0), (0, 0, 1), Y), "noir")
P("fixe", boulon((0.040, 0.294, 0.424), X, 0.013, 0.010), "acier")
for y, z in ((0.349, 0.475), (0.343, 0.408), (0.290, 0.500)):
    P("fixe", boulon((0.022, y, z), X, 0.011, 0.014), "acier")
# bielle entre les pivots et les cames
P("fixe", cylindre((-0.046, 0.232, 0.770), (-0.046, 0.176, 0.556), 0.0055, 8), "acier", dens=0.6)
for y, z in ((0.232, 0.770), (0.203, 0.660)):
    P("fixe", boulon((-0.050, y, z), X, 0.012, 0.012), "acier", dens=0.6)


# ---------- assise : selle galbée, bras oscillant, colonne télescopique et manette jaune ----------
# siège réglé 4 cm plus haut que sur la photo : poignées en face du bas des pectoraux pour le personnage de l'appli
col0, col1 = v(0, 0.120, 0.930), v(0, 0.425, 0.812)
cu = unit(col1 - col0)          # axe de la colonne : le siège monte le long de cet axe
SI = cu * 0.04 / cu[1]


def courbe(pts):
    """Relief défini par des points (z, hauteur), lissé."""
    z, h = np.array(pts, float).T
    fin = np.linspace(z[0], z[-1], 80)
    g = np.interp(fin, z, h)
    for _ in range(30):
        g[1:-1] = (g[:-2] + 2 * g[1:-1] + g[2:]) / 4
    return lambda q: float(np.interp(q, fin, g))


haut_selle = courbe([(0.71, 0.502), (0.76, 0.516), (0.82, 0.526), (0.88, 0.518), (0.94, 0.503), (0.99, 0.503), (1.04, 0.510)])
bas_selle = courbe([(0.71, 0.435), (0.79, 0.431), (0.83, 0.440), (0.88, 0.459), (0.94, 0.466), (0.99, 0.474), (1.04, 0.480)])
# contour dans le plan (z, x) : la normale z × x est vers le haut
P("fixe", coussin(contour([(1.032, -0.150), (1.032, 0.150), (0.715, 0.205), (0.715, -0.205)], [0.075, 0.075, 0.055, 0.055], 6), 0.070, v(0, 0.434, 0) + SI, (0, 0, 1), X, 0.006,
                  lambda z, x: haut_selle(z) - 0.509 + 0.20 * x * x, lambda z, x: bas_selle(z) - 0.434), "sellerie", lisse=60)
P("fixe", pave(v(0, 0.428, 0.800) + SI, (0.20, 0.014, 0.13), r=0.01), "laque", dens=0.6)
for x in (-0.030, 0.030):
    P("fixe", balaye(arrondi([v(x, 0.420, 0.850) + SI, v(x, 0.412, 0.765) + SI, (x, 0.352, 0.592)], 0.06), rect(0.013, 0.032, 0.004, 1), Y, ("plat", None)), "noir", dens=0.6)
P("fixe", cylindre(col0, col0 + cu * 0.240, 0.030, 16), "noir")
P("fixe", tourne([(0.036, 0), (0.038, 0.004), (0.038, 0.030), (0.034, 0.036), (0, 0.037)], col0 + cu * 0.230, cu, 16), "laque")
P("fixe", cylindre(col0 + cu * 0.25, col1 + SI, 0.0235, 14), "chrome")
P("fixe", balaye([(0.047, 0.298, 0.906), (0.056, 0.309, 0.832)], rect(0.010, 0.027, 0.004, 2), Y, ("plat", "plat")), "jaune")
P("fixe", cylindre((-0.006, 0.300, 0.906), (0.044, 0.298, 0.906), 0.0075, 8), "chrome", dens=0.6)
P("fixe", tourne([(0, -0.022), (0.066, -0.022), (0.073, -0.016), (0.073, 0.016), (0.066, 0.022), (0, 0.022)], (0, 0.364, 0.738), X, 24), "noir")

# ---------- pivots des bras, devant les pieds : axes ouverts de 23° vers l'extérieur ----------
PIV = v(0.138, 0.055, 1.085)
AX = unit(v(1.0, 0.118, 0.424))
av = unit(np.cross(AX, Y))      # horizontale, perpendiculaire à l'axe, vers l'avant
hv = unit(np.cross(av, AX))     # perpendiculaire à l'axe et à av, vers le haut
flasque = contour([(-0.105, -0.029), (0, -0.029), (0.0, 0.029), (-0.105, 0.029)], 0.0285, 4)
BUT = PIV - av * 0.105          # butée de caoutchouc, derrière le pivot
TRA = v(0.240, 0.113, 0.966)    # bout de la traverse
for s in (1, -1):
    f = (lambda p: p) if s > 0 else (lambda p: v(-p[0], p[1], p[2]))
    for k in (-0.082, 0.112):
        P("fixe", plaque(flasque, 0.009, f(PIV + AX * k), f(av), f(hv)), "noir")
    P("fixe", cylindre(f(BUT - AX * 0.090), f(BUT + AX * 0.132), 0.027, 16, 0.006), "caoutchouc")
    P("fixe", balaye([f(TRA - AX * 0.250), f(TRA)], rect(0.052, 0.078, 0.010), Y, (None, "plat")), "noir")
    P("fixe", boulon(f(PIV + AX * 0.116), f(AX), 0.0140, 0.007, 12), "blanc")

# ---------- bras (gauche ; le droit est son symétrique dans l'appli), en position de départ ----------
P("bras", tourne([(0, -0.076), (0.028, -0.076), (0.034, -0.070), (0.034, 0.098), (0.029, 0.106), (0, 0.107)], PIV, AX, 18), "noir")
ligne = lisse([PIV + v(0.006, 0.004, 0), (0.200, 0.103, 1.072), (0.262, 0.149, 1.058), (0.374, 0.223, 1.039), (0.475, 0.302, 1.016), (0.553, 0.387, 0.986), (0.597, 0.481, 0.947),
               (0.609, 0.584, 0.898), (0.600, 0.695, 0.841), (0.576, 0.811, 0.779), (0.5552, 0.933, 0.7138)], pas=7)
P("bras", tube(ligne, 0.0288, 16), "noir")
P("bras", tube([(0.5565, 0.922, 0.7192), (0.545, 1.017, 0.672)], 0.0305, 16, ("plat", "plat"), ch=0.003), "noir")  # manchon des poignées
RU, CU, RL, CL = v(0.461, 1.110, 0.757), v(0.334, 1.152, 0.784), v(0.450, 0.984, 0.694), v(0.326, 1.024, 0.712)
gu, gl = unit(CU - RU), unit(CL - RL)
P("bras", tube(lisse([(0.547, 0.985, 0.690), (0.545, 1.030, 0.716), (0.535, 1.066, 0.737), (0.512, 1.091, 0.749), RU - gu * 0.012, RU, RU + gu * 0.02], pas=12), 0.0160, 12), "laque")
P("bras", tube([(0.5525, 0.951, 0.7035), RL + gl * 0.02], 0.0160, 12), "laque")
for a, b, g in ((RU, CU, gu), (RL, CL, gl)):
    L = np.linalg.norm(b - a)
    P("bras", tourne([(0.016, 0), (0.022, 0), (0.0235, 0.002), (0.0235, 0.008), (0.0210, 0.010)], a, g, 16), "blanc")
    P("bras", tourne([(0.0208, 0.0095), (0.0215, L * 0.5), (0.0208, L - 0.012)], a, g, 16), "caoutchouc")
    P("bras", tourne([(0.0205, L - 0.012), (0.0232, L - 0.0115), (0.0235, L - 0.004), (0.0205, L), (0, L + 0.002)], a, g, 16), "blanc")

# ---------- tour de charge, tournée de 34° vers le pratiquant ----------
TO, TU, TN = v(-0.733, 0, 0.9325), unit(v(-0.296, 0, -0.449)), unit(v(0.449, 0, -0.296))  # milieu, largeur, avant
loc = lambda a, y, n=0.0: TO + TU * a + v(0, y, 0) + TN * n  # noqa: E731
EC = 0.268    # demi-écart des montants
NC = -0.129   # plan de la pile de charge, derrière les montants


def recul(y):
    """Recul du haut de l'arche, comme sur la vraie machine."""
    return 0 if y < 1.23 else 0.37 * (y - 1.23) ** 2 / 0.32 if y < 1.39 else 0.37 * (y - 1.31)


arche = [loc(-EC, 0.012), loc(-EC, 0.6)] + [loc(-EC, y, -recul(y)) for y in (1.20, 1.28, 1.34, 1.40)]
arche += [loc(-EC * math.cos(a), 1.42 + 0.286 * math.sin(a), -recul(1.42 + 0.286 * math.sin(a))) for a in np.radians(np.arange(8, 175, 12.62))]
arche += [loc(EC, y, -recul(y)) for y in (1.40, 1.34, 1.28, 1.20)] + [loc(EC, 0.6), loc(EC, 0.012)]
t_arche = P("tour", tube(lisse(arche, pas=8.5), RT, 18), "orange")
for s in (-1, 1):
    q = loc(s * EC, 0)
    P("tour", pied(q[0], q[2]), "caoutchouc", dens=0.7)
    P("tour", soudure(t_arche, loc(s * (EC - 0.09), 0.112), TU * s, 0.036, ep=0.004), "orange", dens=0.6)
P("tour", balaye([loc(-EC, 0.112), loc(EC, 0.112)], rect(0.052, 0.098, 0.012), Y, (None, None)), "orange")
P("tour", balaye([loc(-EC * 0.8, 0.052), loc(EC * 0.8, 0.052)], rect(0.040, 0.020, 0.004, 1), Y), "caoutchouc", dens=0.5)
P("tour", balaye([loc(-0.150, 0.150, NC), loc(0.150, 0.150, NC)], rect(0.100, 0.022, 0.005, 1), Y), "noir", dens=0.6)
P("tour", balaye([loc(0, 0.128, -0.02), loc(0, 0.128, NC - 0.03)], rect(0.10, 0.04, 0.005, 1), Y, (None, "plat")), "noir", dens=0.4)


# coiffe noire devant le haut de l'arche, avec son écusson
def coiffe(s, t):
    a = math.radians(29 + 122 * s)
    ox, oy = -EC * math.cos(a), 1.42 + 0.286 * math.sin(a)
    bx, by = -0.236 * math.cos(math.pi * s), 1.553 + 0.040 * math.sin(math.pi * s)
    k = 1.06 if t < 0.12 else 1.045 if t < 0.26 else None
    if k:  # retombée sur le devant du tube
        x, y, n = ox * k, 1.42 + (oy - 1.42) * k, (0.024 if t < 0.12 else 0.043)
    else:
        u = (t - 2 / 7) * 1.4
        x, y = ox + (bx - ox) * u, oy + (by - oy) * u
        n = 0.049 + 0.018 * math.sin(math.pi / 2 * min(1, u * 1.35)) - (0.016 if u > 0.98 else 0)
    return loc(x, y, n - recul(min(y, 1.70)))


P("tour", surface(lambda s, t: coiffe(1 - s, t), 18, 7, 0.006), "laque", lisse=50)
nb = unit(TN + v(0, 0.37, 0))
eb = unit(np.cross(Y, nb))
cb = loc(0, 1.652, 0.0660 - recul(1.652))
P("tour", plaque(np.array([(0.086 * math.cos(q), 0.0185 * math.sin(q)) for q in np.arange(20) * math.pi / 10]), 0.005, cb, eb, np.cross(nb, eb), ch=0.001), "orange", dens=0.7)
P("tour", aplat([(-0.052, -0.006), (0.052, -0.006), (0.052, 0.006), (-0.052, 0.006)], cb + nb * 0.0032, eb, np.cross(nb, eb)), "blanc", dens=0.5)


# carénage : tôle galbée derrière la pile, tenue par des entretoises
def carenage(s, t):
    a = -0.305 + 0.61 * s
    r = max(0.0, abs(a) - 0.185)
    haut_ = 1.452 - (0.12 - math.sqrt(max(0.0, 0.12 ** 2 - r * r)))
    return loc(a, 0.100 + (haut_ - 0.100) * t, -0.072 - 0.150 * (1 - (a / 0.305) ** 2))


P("tour", surface(lambda s, t: carenage(1 - s, t), 18, 2, 0.005), "carenage", dens=0.45, lisse=60)
for a in (-0.268, 0.268):
    for y in (0.155, 0.668):
        P("tour", cylindre(loc(a, y, -0.02), loc(a * 1.04, y, -0.098), 0.012, 8), "caoutchouc", dens=0.5)

# pile de charge : plaques fixes et tiges, puis plaques soulevées, tige et tête (groupe mobile)
NP, PAS, Y0 = 18, 0.0212, 0.172
LEV = 6


def plaques(i0, i1, g):
    c = np.array([(-0.135, -0.055), (0.135, -0.055), (0.135, 0.055), (-0.135, 0.055)])
    per = np.r_[0, np.cumsum(np.linalg.norm(np.roll(c, -1, 0) - c, axis=1))]
    niv = [(k, h) for i in range(i0, i1) for k, h in ((0.985, i * PAS), (1, i * PAS + 0.0015), (1, (i + 1) * PAS - 0.0025), (0.985, (i + 1) * PAS - 0.001))]
    V = [loc(-x * k, Y0 + h, NC + y * (1 - (1 - k) * 2.2)) for k, h in niv for x, y in c]
    F, UV = [], []
    for r in range(len(niv) - 1):
        for j in range(4):
            m = (j + 1) % 4
            F.append((r * 4 + j, r * 4 + m, r * 4 + 4 + m, r * 4 + 4 + j))
            UV.append([(per[j], niv[r][1]), (per[j + 1], niv[r][1]), (per[j + 1], niv[r + 1][1]), (per[j], niv[r + 1][1])])
    n = len(V) - 4
    F += [(3, 2, 1, 0), (n, n + 1, n + 2, n + 3)]
    UV += [[(x + 0.2, y - 0.1) for x, y in c[::-1]], [(x + 0.5, y - 0.1) for x, y in c]]
    P(g, Piece(V, F, UV), "fonte", dens=0.7)
    for i in range(i0, i1):  # étiquette et trou de goupille de chaque plaque
        for a, l, m in ((-0.052, 0.024, "blanc"), (0.026, 0.010, "gris")):
            P(g, aplat([(-l / 2, -0.004), (l / 2, -0.004), (l / 2, 0.004), (-l / 2, 0.004)], loc(a, Y0 + (i + 0.47) * PAS, NC + 0.0556), TU, Y), m, dens=0.3)


plaques(0, NP - LEV, "tour")
plaques(NP - LEV, NP, "pile")
yh = Y0 + NP * PAS
for a in (-0.1035, 0.1035):
    P("tour", cylindre(loc(a, 0.160, NC), loc(a, 1.560, NC), 0.0095, 10), "chrome")
    P("pile", cylindre(loc(a, yh, NC), loc(a, yh + 0.030, NC), 0.017, 12), "caoutchouc", dens=0.6)
P("tour", balaye([loc(-0.16, 1.565, NC), loc(0.16, 1.565, NC)], rect(0.05, 0.020, 0.004, 1), Y), "noir", dens=0.4)
yt = yh + 0.095  # milieu de la tête
P("pile", cylindre(loc(0, yh, NC), loc(0, yt, NC), 0.011, 10), "chrome", dens=0.6)
P("pile", pave(loc(0, yt, NC), (0.105, 0.088, 0.066), -TU, Y, r=0.024, ch=0.004), "laque")
P("pile", cylindre(loc(0.04, yt + 0.004, NC + 0.03), loc(0.155, yt + 0.004, NC + 0.03), 0.0075, 8), "chrome", dens=0.7)
P("pile", tourne([(0.012, 0), (0.016, 0.004), (0.016, 0.016), (0.011, 0.022), (0, 0.023)], loc(0.150, yt + 0.004, NC + 0.03), TU, 12), "laque", dens=0.7)
yg = Y0 + (NP - LEV + 0.5) * PAS
P("pile", cylindre(loc(0, yg, NC + 0.050), loc(0, yg, NC + 0.086), 0.0075, 8), "chrome", dens=0.5)
P("pile", tourne([(0.013, 0), (0.019, 0.006), (0.019, 0.020), (0.012, 0.028), (0, 0.029)], loc(0, yg, NC + 0.082), TN, 14), "jaune")

# poulie du haut, dans le plan du câble qui repart vers le bas du cadre
pb = v(-0.690, 0.150, 0.600)
vers = unit((pb - loc(0, 0.150, NC)) * [1, 0, 1])
ax_p = unit(np.cross(Y, vers) if np.cross(Y, vers)[0] > 0 else np.cross(vers, Y))
ph = loc(0, 1.505, NC) + vers * 0.0605
P("tour", poulie(ph, ax_p, 0.0625, 0.028, 22), "laque")
P("tour", boulon(ph + ax_p * 0.017, ax_p, 0.012, 0.004, 12), "blanc", dens=0.7)
P("tour", plaque(contour([(-0.030, -0.030), (0.030, -0.030), (0.045, 0.130), (-0.045, 0.130)], 0.02, 3), 0.008, ph - ax_p * 0.022, vers, Y), "noir", dens=0.5)
P("tour", poulie(pb, (0.42, 0, 0.91), 0.046, 0.024, 16), "laque", dens=0.7)
fil(ph + vers * 0.059 + v(0, 0.010, 0), pb + v(-0.02, 0.040, 0.012), "tour")

# fiche d'exercice : panneau noir, triangle jaune, deux dessins et un texte réduits à des aplats
FI = loc(-0.157, 0, 0.020)
P("tour", plaque(contour([(-0.070, -0.170), (0.070, -0.170), (0.070, 0.170), (-0.070, 0.170)], 0.008, 2), 0.008, FI + v(0, 1.053, 0), -TU, Y), "laque")
fiche = lambda pts, mat, n=0.0046: P("tour", aplat(pts, FI + TN * n, TU, Y), mat, dens=0.3)  # noqa: E731
cadre = lambda a, b, c, d: [(a, c), (b, c), (b, d), (a, d)]  # noqa: E731
fiche([(-0.062, 1.212), (0.012, 1.212), (-0.062, 1.135)], "jaune")
for y in (1.118, 1.012):
    fiche(cadre(0.002, 0.050, y - 0.040, y - 0.032), "gris")                                                 # base de la machine
    fiche([(0.038, y - 0.034), (0.046, y - 0.034), (0.050, y + 0.030), (0.042, y + 0.030)], "gris")          # dossier
    fiche([(0.018, y - 0.012), (0.036, y - 0.012), (0.040, y + 0.026), (0.026, y + 0.026)], "jaune", 0.0052)  # buste
    fiche(cadre(-0.014, 0.022, y - 0.014, y - 0.004), "blanc", 0.0056)                                       # cuisses
    fiche(cadre(0.026, 0.040, y + 0.030, y + 0.045), "blanc")                                                # tête
fiche(cadre(-0.054, 0.054, 0.908, 0.952), "gris")

# porte-gourde sur le montant avant
P("tour", tourne([(0, 0), (0.040, 0), (0.046, 0.006), (0.047, 0.114), (0.041, 0.112), (0.039, 0.012), (0, 0.011)], loc(-0.352, 1.140, 0.020), Y, 16), "laque")
P("tour", pave(loc(-0.300, 1.195, 0.028), (0.070, 0.100, 0.050), -TU, Y, r=0.012, ch=0.004), "laque", dens=0.6)

# liaisons avec le cadre : poutre haute coudée (patte orange boulonnée) et poutre basse
P("tour", balaye(arrondi([(-0.790, 0.790, 0.660), (-0.790, 0.790, 0.448), (0, 0.790, 0.004)], 0.10), rect(0.050, 0.098, 0.012), Y, ("plat", None)), "noir")
patte = contour([(0.560, -0.056), (0.735, -0.056), (0.735, 0.058), (0.560, 0.058)], [0.040, 0, 0, 0.040], 4)
for x in (-0.761, -0.819):
    P("tour", plaque(patte, 0.007, (x, 0.792, 0), (0, 0, 1), Y), "orange")
for z in (0.600, 0.655):
    P("tour", boulon((-0.7575, 0.788, z), X, 0.0105, 0.007), "acier")
P("tour", soudure(t_mont, (-0.10, 0.790, 0.060), (0.10, 0, -0.056), 0.036, ep=0.004), "noir", dens=0.6)
P("tour", balaye([(-0.872, 0.111, 0.699), (0, 0.102, 0.288)], rect(0.052, 0.092, 0.012), Y, (None, None)), "noir")


def main():
    ici = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser()
    ap.add_argument("sortie", nargs="?", default=os.path.join(ici, "..", "..", "3d", "machines"))
    ap.add_argument("--sans-ombres", action="store_true")
    ap.add_argument("--blend", help="enregistre aussi la scène Blender")
    a = ap.parse_args()
    import bpy
    from PIL import Image
    M.assemble()
    M.deplie()
    infos = {
        "bras": {"pivot": np.round(PIV, 4).tolist(), "axe": np.round(AX, 5).tolist(), "angle": 25.1, "prise": [np.round(RL, 4).tolist(), np.round(CL, 4).tolist()]},
        "pile": {"cable": np.round(loc(0, yt + 0.044, NC), 4).tolist(), "haut": np.round(loc(0, 1.505, NC), 4).tolist(), "course": 0.28},
        "chariot": {"cables": [[0, 0.690, 0.062, 0.030, 0.968, 0.062], [0, 0.690, 0.110, -0.050, 1.109, 0.112]], "course": 0.13},
        "sol": [-1.45, -0.35, 1.05, 1.65],
    }
    J = M.exporte(a.sortie, infos)
    if not a.sans_ombres:
        im, sol = M.cuit_ombres(1024, 128, 0.45, mobiles=("bras", "pile", "chariot"), sol=(-1.45, -0.35, 1.05, 1.65, 256))
        Image.fromarray(im).save(os.path.join(a.sortie, M.nom + ".webp"), quality=78, method=6)
        Image.fromarray(255 - sol).save(os.path.join(a.sortie, M.nom + "-sol.webp"), quality=70, method=6)
    if a.blend:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.blend))
    tri = M.triangles()
    print("triangles", sum(tri.values()), tri, "| sommets", sum(g[1] for g in J["groupes"]))
    for f in sorted(os.listdir(a.sortie)):
        print(f"{f:28s} {os.path.getsize(os.path.join(a.sortie, f)) / 1024:7.1f} Ko")


if __name__ == "__main__":
    main()
