"""Presse à cuisses assise des salles Basic-Fit (Matrix Aura G3-S70), modélisée dans Blender.

    python tools/machines/leg_press.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur l'image officielle de la machine, dont l'angle de prise de vue a été retrouvé à partir de
la tour de charge et des dimensions du constructeur (210,1 × 124,6 × 184,6 cm). Le plateau est porté par deux paires de
bielles parallèles : il s'éloigne en arc de cercle sans tourner. Origine : au sol, sous l'arrière de l'assise ; le
pratiquant regarde vers +z, la tour est à sa droite. Demande le module bpy (pip install bpy) et Pillow.
"""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atelier import Machine, arrondi, balaye, boulon, contour, courbe, coussin, cylindre, lisse, pave, pied, plaque, poulie, rect, tourne, tube, unit, v  # noqa: E402
from tour import EC, Tour  # noqa: E402

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
M = Machine("presse-cuisses")
P = M.pose

# ---------- tour de charge, à droite du pratiquant ----------
tour = Tour(M, (-0.546, 0, 0.100), X, haut=0.096)
loc = tour.loc
tour.arche()
tour.socle(-0.200)
tour.coiffe()
tour.coiffe(arriere=True)
tour.carenage()
tour.pile()
tour.gourde(-1, 1.120)
YA, NA = tour.renvoi()
# traverse vers le carter avant, bridée au montant
zt = 0.100 + EC
P("tour", pave((-0.485, 0.325, zt + 0.010), (0.062, 0.120, 0.150), X, Y, 0.012, 0.004), "orange")
for y in (0.300, 0.348):
    P("tour", boulon((-0.452, y, zt + 0.040), X, 0.010, 0.007), "acier", dens=0.6)
P("fixe", balaye([(-0.485, 0.325, zt + 0.050), (-0.360, 0.325, 0.560), (-0.120, 0.320, 0.640)], rect(0.054, 0.086, 0.012), Y, (None, None)), "noir")

# ---------- longerons : rail chromé du siège, tube bas, poteau arrière ----------
P("fixe", balaye([(0, 0.238, 0.600), (0, 0.238, -0.740)], rect(0.090, 0.096, 0.008, 2), Y, (None, None)), "chrome")
P("fixe", balaye([(0, 0.046, 0.600), (0, 0.046, -0.760)], rect(0.052, 0.052, 0.020), Y, (None, None)), "noir")
P("fixe", tourne([(0.034, 0), (0.044, 0.004), (0.044, 0.036), (0.034, 0.040)], (0, 0.046, -0.540), Z, 20), "caoutchouc", dens=0.6)
P("fixe", tube([(0, 0.012, -0.790), (0, 0.352, -0.790)], 0.0430, 20, (None, "dome")), "noir")
P("fixe", pied(0, -0.790, 0.043), "caoutchouc", dens=0.6)
sabot = contour([(-0.760, 0.165), (-0.760, 0.302), (-0.600, 0.302), (-0.600, 0.250), (-0.680, 0.165)], [0, 0, 0.012, 0.03, 0.03], 4)
for s in (-1, 1):
    P("fixe", plaque(sabot, 0.008, (s * 0.050, 0, 0), Z, Y), "noir")
    for z in (-0.640, -0.700):
        P("fixe", boulon((s * 0.054, 0.236, z), (s, 0, 0), 0.0125, 0.007), "chrome", dens=0.6)
P("fixe", poulie((0, 0.128, -0.655), Y, 0.055, 0.030, 24), "laque")
P("fixe", tube([(0.040, 0.128, -0.640), (0.040, 0.125, 0.560)], 0.0045, 6), "caoutchouc", dens=0.3)

# ---------- carter avant et socle des bielles ----------
LC = 0.200  # largeur du carter
carter = contour([(0.900, 0.075), (0.560, 0.010), (0.505, 0.250), (0.500, 0.420), (0.590, 0.532), (0.700, 0.530), (0.800, 0.410), (1.020, 0.120)],
                 [0.02, 0.05, 0.12, 0.13, 0.10, 0.10, 0.10, 0.04], 6)
for s in (-1, 1):
    P("fixe", plaque(carter, 0.012, (s * LC / 2, 0, 0), Z, Y), "noir")
    for z, y in ((0.652, 0.470), (0.752, 0.330), (0.640, 0.285), (0.575, 0.285), (0.712, 0.205), (0.715, 0.125)):
        P("fixe", boulon((s * (LC / 2 + 0.006), y, z), (s, 0, 0), 0.0100, 0.006), "acier", dens=0.6)
P("fixe", plaque(contour([(0.900, 0.090), (0.575, 0.025), (0.520, 0.250), (0.515, 0.415), (0.598, 0.517), (0.692, 0.515), (0.790, 0.400), (1.000, 0.125)],
                         [0.02, 0.05, 0.12, 0.13, 0.10, 0.10, 0.10, 0.04], 6), LC - 0.014, (0, 0, 0), Z, Y), "laque", dens=0.6)
P("fixe", balaye([(0, 0.008, 0.560), (0, 0.008, 1.290)], rect(0.400, 0.014, 0.004, 1), Y), "noir")
flanc = contour([(0.750, 0.008), (1.285, 0.008), (1.270, 0.050), (1.215, 0.094), (0.850, 0.094)], [0, 0.01, 0.03, 0.03, 0.08], 4)
for s in (-1, 1):
    P("fixe", plaque(flanc, 0.010, (s * 0.195, 0, 0), Z, Y), "noir")

# ---------- chariot du siège : deux flancs de tôle, bouton de réglage ----------
fl = contour([(-0.312, 0.028), (0.102, 0.022), (0.105, 0.150), (0.190, 0.165), (0.290, 0.245), (0.338, 0.336), (0.260, 0.340), (0.165, 0.425), (-0.040, 0.405), (-0.180, 0.420), (-0.330, 0.700), (-0.388, 0.690)],
             [0.02, 0.02, 0.01, 0.10, 0.10, 0.015, 0.02, 0.06, 0.10, 0.10, 0.03, 0.02], 5)
for s in (-1, 1):
    P("fixe", plaque(fl, 0.010, (s * 0.135, 0, 0), Z, Y), "noir")
    for z, y in ((0.110, 0.305), (0.080, 0.165), (-0.275, 0.175), (-0.285, 0.310)):
        P("fixe", boulon((s * 0.140, y, z), (s, 0, 0), 0.0100, 0.006), "acier", dens=0.6)
P("fixe", balaye([(0, 0.040, 0.100), (0, 0.040, -0.305)], rect(0.262, 0.030, 0.006, 2), Y), "noir", dens=0.7)
P("fixe", balaye([(0, 0.310, 0.310), (0, 0.310, -0.350)], rect(0.262, 0.030, 0.006, 2), Y), "noir", dens=0.7)
P("fixe", pave((0, 0.500, -0.356), (0.262, 0.340, 0.012), X, Y), "noir", dens=0.7)
P("fixe", cylindre((0.100, 0.325, 0.298), (0.100, 0.378, 0.298), 0.0125, 12), "chrome", dens=0.6)
P("fixe", tourne([(0.012, 0), (0.014, 0.010), (0.030, 0.020), (0.031, 0.030), (0.022, 0.035), (0, 0.036)], (0.100, 0.376, 0.298), Y, 18), "jaune")

# ---------- longeron cintré, assise, dossier et appui-tête ----------
lg = lisse([(0, 0.432, 0.280), (0, 0.418, 0.120), (0, 0.424, -0.020), (0, 0.470, -0.112), (0, 0.560, -0.180), (0, 0.800, -0.310), (0, 1.232, -0.545)], pas=6)
P("fixe", tube(lg, 0.0400, 18, ("dome", "dome")), "noir")
hs = courbe([(-0.075, 0.560), (0.000, 0.528), (0.090, 0.530), (0.180, 0.545), (0.262, 0.528)])
P("fixe", coussin(contour([(-0.070, -0.165), (0.120, -0.215), (0.270, -0.185), (0.270, 0.185), (0.120, 0.215), (-0.070, 0.165)], [0.06, 0.20, 0.09, 0.09, 0.20, 0.06], 6), 0.055, (0, 0.465, 0), Z, X, 0.005,
                  lambda z, x: hs(z) - 0.520 + 0.25 * x * x), "sellerie", lisse=60)
P("fixe", plaque(contour([(-0.050, -0.140), (0.230, -0.140), (0.230, 0.140), (-0.050, 0.140)], 0.04, 4), 0.012, (0, 0.460, 0), Z, X), "laque", dens=0.5)
D0, D1 = v(0, 0.555, -0.090), v(0, 1.010, -0.295)
dd = unit(D1 - D0)
dn = v(0, -dd[2], dd[1])
hd = np.linalg.norm(D1 - D0)
larg = [(0, 0.135), (0.180, 0.128), (0.330, 0.165), (hd, 0.135)]
droite = [(-x, y) for y, x in larg]
c = contour(droite + [(-x, y) for x, y in droite[::-1]], [0.05, 0.25, 0.20, 0.05, 0.05, 0.20, 0.25, 0.05], 5)
P("fixe", coussin(c, 0.052, D0 - dn * 0.056, X, dd, 0.008, lambda x, y: 0.014 * math.exp(-((y - 0.17) / 0.11) ** 2)), "sellerie", lisse=60)
T0 = v(0, 1.030, -0.352) - dn * 0.012
P("fixe", coussin(contour([(-0.120, 0), (0.120, 0), (0.120, 0.265), (-0.120, 0.265)], [0.04, 0.04, 0.085, 0.085], 6), 0.050, T0 - dn * 0.030, X, unit(v(0, 1, -0.55)), 0.008), "sellerie", lisse=60)
for y, z in ((0.640, -0.200), (0.930, -0.350), (1.080, -0.425), (1.200, -0.490)):
    P("fixe", balaye([(-0.055, y, z - 0.008), (0.055, y, z - 0.008)], rect(0.040, 0.050, 0.006, 2), dn), "noir", dens=0.6)
for s in (-1, 1):  # poignées de part et d'autre de l'assise
    u = arrondi([(s * 0.140, 0.385, -0.140), (s * 0.235, 0.392, -0.135), (s * 0.262, 0.520, -0.045), (s * 0.262, 0.566, 0.140)], [0.030, 0.050], 14)
    P("fixe", tube(u, 0.0140, 12, (None, None)), "noir")
    a, b = v(s * 0.262, 0.536, 0.018), v(s * 0.262, 0.567, 0.146)
    d, H = unit(b - a), np.linalg.norm(b - a)
    P("fixe", tourne([(0.013, 0), (0.0215, 0.001), (0.0215, 0.010), (0.018, 0.012)], a, d, 18), "chrome", dens=0.7)
    P("fixe", tourne([(0.018, 0.011), (0.0195, H * 0.5), (0.018, H - 0.034)], a, d, 18), "caoutchouc")
    P("fixe", tourne([(0.018, H - 0.036), (0.0215, H - 0.034), (0.0215, H - 0.004), (0.019, H), (0, H + 0.001)], a, d, 18), "chrome", dens=0.7)

# ---------- bielles et plateau mobiles ----------
A0, A1 = v(0, 0.050, 1.142), v(0, 0.873, 0.697)   # bielle avant : axe au sol, axe sous le plateau
B0, B1 = v(0, 0.056, 1.220), v(0, 0.879, 0.775)   # bielle arrière, parallèle
for g, p0, p1, x, r in (("bascule", A0, A1, 0.128, 0.0300), ("bascule2", B0, B1, 0.080, 0.0240)):
    coude = p0 + v(0, 0.430, -0.075)
    for s in (-1, 1):
        t = [p + v(s * x, 0, 0) for p in (p0, p0 + (coude - p0) * 0.5, p0 + (coude - p0) * 0.85, coude + v(0, 0.050, -0.030), p1 + (coude - p1) * 0.6, p1)]
        P(g, tube(lisse(t, pas=7), r, 16, (None, None)), "noir")
        P(g, cylindre(p0 + v(s * (x - 0.034), 0, 0), p0 + v(s * (x + 0.036), 0, 0), r + 0.010, 20), "noir")
        P(g, cylindre(p1 + v(s * (x - 0.034), 0, 0), p1 + v(s * (x + 0.036), 0, 0), r + 0.010, 20), "noir")
        if g == "bascule":
            for q in (p0, p1):
                P(g, tourne([(0, 0), (0.032, 0), (0.034, 0.002), (0.034, 0.006), (0, 0.007)], q + v(s * (x + 0.036), 0, 0), (s, 0, 0), 20), "chrome", dens=0.7)
    P(g, cylindre(p0 + v(-0.180, 0, 0), p0 + v(0.180, 0, 0), 0.016, 12), "acier", dens=0.4)
    P(g, cylindre(p0 + v(-x, 0.430, -0.105), p0 + v(x, 0.430, -0.105), 0.022, 12), "noir", dens=0.6)
flasque = contour([(0.775, 0.800), (0.690, 0.800), (0.545, 0.785), (0.545, 1.080), (0.640, 1.010), (0.800, 0.935), (0.825, 0.860)], [0.05, 0.05, 0.01, 0.01, 0.10, 0.06, 0.06], 5)
for s in (-1, 1):
    P("plateau", plaque(flasque, 0.012, (s * 0.052, 0, 0), Z, Y), "noir")
    P("plateau", cylindre(A1 + v(s * 0.050, 0, 0), A1 + v(s * 0.098, 0, 0), 0.026, 16), "noir", dens=0.6)
P("plateau", cylindre(B1 + v(-0.060, 0, 0), B1 + v(0.060, 0, 0), 0.026, 16), "noir", dens=0.6)
pl = contour([(-0.200, 0.680), (0.200, 0.680), (0.285, 0.920), (0.215, 1.170), (0.105, 1.180), (0, 1.115), (-0.105, 1.180), (-0.215, 1.170), (-0.285, 0.920)],
             [0.05, 0.05, 0.35, 0.05, 0.05, 0.08, 0.05, 0.05, 0.35], 6)
P("plateau", plaque(pl, 0.034, (0, 0, 0.505), X, Y, ch=0.004), "noir")
pc = pl.mean(0)
P("plateau", plaque((pl - pc) * 0.955 + pc, 0.006, (0, 0, 0.4855), X, Y), "caoutchouc")
for y in np.arange(0.735, 1.120, 0.032):  # stries antidérapantes
    l = 0.19 + 0.065 * math.cos((y - 0.92) / 0.26 * 1.2)
    P("plateau", balaye([(-l, y, 0.4825), (l, y, 0.4825)], rect(0.010, 0.004, 0.001, 1), Y), "caoutchouc", dens=0.4)
P("plateau", tube(arrondi([(-0.050, 1.120, 0.500), (-0.050, 1.205, 0.500), (0.050, 1.205, 0.500), (0.050, 1.120, 0.500)], 0.022, 18), 0.0085, 10, (None, None)), "chrome")

arr = lambda p: np.round(p, 4).tolist()  # noqa: E731
INFOS = {
    "bascule": {"pivot": arr(A0), "axe": [1, 0, 0], "angle": 20.5, "cables": []},
    "bascule2": {"pivot": arr(B0), "axe": [1, 0, 0], "angle": 20.5, "cables": []},
    "plateau": arr(A1),
    "poignee": [arr((0.262, 0.545, 0.050)), arr((0.262, 0.557, 0.105))],
    "pile": {"cable": arr(tour.loc(0, tour.yt + 0.044, -0.129)), "haut": arr(tour.loc(0, YA, -0.129)), "course": 0.34},
    "fondu": {"tour": ["cote", [-1, 0, 0]], "pile": ["cote", [-1, 0, 0]]},
    "sol": [-1.00, -1.00, 0.50, 1.50],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "bascule", "bascule2", "plateau"))
