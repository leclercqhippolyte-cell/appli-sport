"""Pec fly / oiseau des salles Basic-Fit (Matrix Aura G3-S22), modélisé dans Blender.

    python tools/machines/pec_fly.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur la photo d'Hippolyte, dont l'angle de prise de vue a été retrouvé à partir de la tour de
charge ; le haut de la machine, hors du cadre, vient de l'image du catalogue Matrix (moyeux à doubles cames). Origine : au sol, entre les
montants de la tour ; le pratiquant est assis vers z = 0,9 et regarde vers +z, dos à la tour (pec fly), ou vers la tour
(oiseau). Demande le module bpy (pip install bpy) et Pillow.
"""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atelier import Machine, arrondi, balaye, boulon, contour, courbe, coussin, cylindre, lisse, pave, plaque, poulie, rect, soudure, tourne, tube, unit, v  # noqa: E402
from tour import EC, NC, Tour  # noqa: E402

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
M = Machine("pec-fly")
P = M.pose

# ---------- tour de charge, derrière le siège ----------
tour = Tour(M, (0, 0, 0), (0, 0, 1), haut=0.170)
tour.arche(pieds=False)
tour.socle(0.150, 0.158)
tour.coiffe()
tour.coiffe(arriere=True)
tour.carenage()
tour.pile()
tour.fiche(-0.130, 0.945)
for s in (-1, 1):
    P("tour", plaque(contour([(-0.075, -0.075), (0.075, -0.075), (0.075, 0.075), (-0.075, 0.075)], 0.03, 5), 0.012, (s * EC, 0.007, 0), Z, X), "orange")
P("tour", balaye([(-EC, 1.292, 0), (EC, 1.292, 0)], rect(0.050, 0.062, 0.012), Y, (None, None)), "orange")
YA, ZA = tour.renvoi()
# poulies jumelles vers les cames : une de chaque côté du câble de la pile
for s in (-1, 1):
    P("tour", poulie((s * 0.068, YA, -ZA + 0.060), X, 0.052, 0.024, 20), "laque")
    P("tour", plaque(contour([(-0.060, -0.055), (0.060, -0.055), (0.060, 0.075), (-0.060, 0.075)], 0.045, 5), 0.005, (s * 0.086, YA, -ZA + 0.060), Z, Y), "orange", dens=0.7)
# porte-gourde sur le côté du montant gauche
quart = contour([(0.030, 1.115), (0.158, 1.115), (0.158, 1.150), (0.146, 1.150), (0.140, 1.128), (0.132, 1.128), (0.118, 1.195), (0.030, 1.240)], [0, 0.008, 0.005, 0.005, 0.004, 0.004, 0.07, 0.02], 4)
P("tour", plaque(quart + [EC, 0], 0.088, (0, 0, 0), X, Y, ch=0.004), "laque")

# ---------- cadre du dossier : tube incliné qui se cintre au-dessus de la tête, relié à la tour ----------
RC = 0.036
cintre = [(0, 0.012, 0.840), (0, 0.932, 0.545), (0, 1.250, 0.443), (0, 1.420, 0.402), (0, 1.560, 0.400), (0, 1.670, 0.428), (0, 1.755, 0.505), (0, 1.798, 0.620), (0, 1.822, 0.760), (0, 1.838, 0.925)]
cadre = P("cadre", tube(lisse(cintre, pas=7), RC, 18, (None, "dome")), "noir")
P("cadre", balaye([(0, 1.300, 0.020), (0, 1.300, 0.430)], rect(0.050, 0.078, 0.010), Y, (None, None)), "noir")
P("cadre", soudure(cadre, (0, 1.300, 0.330), Z, 0.034, ep=0.004), "noir", dens=0.4)
patte = contour([(0.005, -0.046), (0.105, -0.046), (0.118, 0.010), (0.118, 0.034), (0.005, 0.034)], [0, 0.04, 0.02, 0.012, 0], 4)
for s in (-1, 1):
    P("tour", plaque(patte, 0.007, (s * 0.029, 1.292, 0), Z, Y), "orange")
    for z in (0.052, 0.098):
        P("tour", boulon((s * 0.0325, 1.310, z), (s, 0, 0), 0.009, 0.006), "acier", dens=0.6)
# poutre basse, boulonnée au bandeau de la tour
bas = lisse([(0, 0.162, 0.130), (0, 0.166, 0.300), (0, 0.176, 0.420), (0, 0.206, 0.580), (0, 0.240, 0.752)], pas=6)
P("fixe", balaye(bas, rect(0.052, 0.094, 0.012), Y, (None, None)), "noir")
P("fixe", pave((0, 0.160, 0.182), (0.064, 0.098, 0.040), X, Y, 0.010), "laque")
for y in (0.140, 0.180):
    for s in (-1, 1):
        P("fixe", boulon((s * 0.032, y, 0.182), (s, 0, 0), 0.0095, 0.006), "acier", dens=0.6)

# ---------- moyeux des bras : bandeau bas, cames à câble, grande tôle en huit au sommet ----------
PX, PZ = 0.180, 0.860


def huit(r0, r1, creux):
    """Contour en huit : un disque sur chaque moyeu (rayons r0 à droite, r1 à gauche), taille creusée entre les deux."""
    n = 26
    a0, a1 = math.acos((PX - 0.075) / r0) if r0 > PX - 0.075 else 0.6, math.acos((PX - 0.075) / r1) if r1 > PX - 0.075 else 0.6
    g = [(PX + r1 * math.cos(a), r1 * math.sin(a)) for a in np.linspace(-math.pi + a1, math.pi - a1, n)]
    d = [(-PX + r0 * math.cos(a), r0 * math.sin(a)) for a in np.linspace(a0, 2 * math.pi - a0, n)]
    return np.array(g + [(0, creux)] + d + [(0, -creux)])


P("cadre", plaque(contour(huit(0.082, 0.082, 0.046), 0.02, 3), 0.050, (0, 1.752, PZ), X, (0, 0, -1), ch=0.006), "noir")
P("cadre", plaque(contour(huit(0.138, 0.120, 0.060), 0.03, 3), 0.009, (0, 1.900, PZ), X, (0, 0, -1), ch=0.003), "noir")
for s, r in ((-1, 0.132), (1, 0.124)):
    P("cadre", cylindre((s * PX, 1.775, PZ), (s * PX, 1.897, PZ), 0.0270, 18), "noir")
    P("cadre", tourne([(0.020, 0), (r, 0), (r + 0.004, 0.003), (r + 0.004, 0.006), (r - 0.005, 0.009), (r - 0.005, 0.015), (r + 0.004, 0.018), (r + 0.004, 0.021), (r, 0.024), (0.020, 0.024)], (s * PX, 1.832, PZ), Y, 40), "noir")
    P("cadre", boulon((s * PX, 1.9045, PZ), Y, 0.0150, 0.007), "acier", dens=0.6)
    P("cadre", tube([(s * 0.068, YA + 0.050, -0.012), (s * (PX - 0.110), 1.844, PZ - 0.062)], 0.0035, 6), "caoutchouc", dens=0.3)

# ---------- siège : colonne réglable sur platine ----------
ZS = 0.966
P("fixe", plaque(contour([(-0.165, -0.040), (-0.100, -0.068), (0.100, -0.068), (0.165, -0.040), (0.165, 0.040), (0.100, 0.068), (-0.100, 0.068), (-0.165, 0.040)], 0.012, 3), 0.012, (0, 0.007, ZS), X, (0, 0, -1)), "noir")
P("fixe", tourne([(0.038, 0), (0.052, 0), (0.053, 0.006), (0.040, 0.014), (0.037, 0.022)], (0, 0.012, 0.838), Y, 18), "noir", dens=0.5)
P("fixe", tube([(0, 0.012, ZS), (0, 0.330, ZS)], 0.0365, 18), "noir")
P("fixe", balaye([(0, 0.153, 0.800), (0, 0.153, ZS)], rect(0.046, 0.080, 0.010), Y, (None, None)), "noir")
P("fixe", tourne([(0.0365, 0), (0.044, 0.003), (0.045, 0.024), (0.037, 0.031), (0, 0.032)], (0, 0.326, ZS), Y, 20), "laque")
P("fixe", cylindre((0, 0.340, ZS), (0, 0.415, ZS), 0.0205, 14), "chrome")
P("fixe", plaque(contour([(0.990, 0.325), (1.052, 0.325), (1.052, 0.300), (1.018, 0.252), (0.990, 0.252)], [0, 0.012, 0.045, 0.02, 0], 5), 0.030, (0, 0, 0), Z, Y), "noir", dens=0.7)
P("fixe", boulon((-0.015, 0.282, 1.018), (-1, 0, 0), 0.010, 0.005), "acier", dens=0.5)
P("fixe", balaye(arrondi([(-0.030, 0.396, 1.030), (-0.075, 0.386, 1.045), (-0.150, 0.384, 1.060)], 0.03), rect(0.024, 0.010, 0.004, 2), Y), "jaune", dens=0.8)
haut_s = courbe([(0.755, 0.498), (0.83, 0.492), (0.92, 0.482), (1.02, 0.476), (1.13, 0.474), (1.24, 0.462)])
bas_s = courbe([(0.755, 0.430), (0.86, 0.414), (1.00, 0.412), (1.12, 0.418), (1.24, 0.422)])
P("fixe", coussin(contour([(1.245, -0.150), (1.245, 0.150), (0.960, 0.195), (0.762, 0.185), (0.762, -0.185), (0.960, -0.195)], [0.085, 0.085, 0.25, 0.07, 0.07, 0.25], 6), 0.058, (0, 0.414, 0), Z, X, 0.005,
                  lambda z, x: haut_s(z) - 0.477 + 0.20 * x * x, lambda z, x: bas_s(z) - 0.414), "sellerie", lisse=60)
P("fixe", pave((0, 0.412, ZS), (0.20, 0.012, 0.22), r=0.004), "laque", dens=0.5)

# ---------- dossier : coussin galbé, porté par deux entretoises ----------
D0 = v(0, 0.640, 0.790)
dd = unit(v(0, 1.0, -0.205))
dn = v(0, -dd[2], dd[1])
for y, z0, z1 in ((0.905, 0.560, 0.712), (0.700, 0.620, 0.755)):
    P("dossier", balaye([(0, y, z0), (0, y, z1)], rect(0.046, 0.046, 0.008), Y, (None, "plat")), "noir", dens=0.7)
larg = [(0, 0.128), (0.300, 0.120), (0.440, 0.142), (0.530, 0.126)]
droite = [(-x, y) for y, x in larg]
c = contour(droite + [(-x, y) for x, y in droite[::-1]], [0.055, 0.30, 0.10, 0.055, 0.055, 0.10, 0.30, 0.055], 5)
P("dossier", coussin(c, 0.058, D0 - dn * 0.045, (-1, 0, 0) if np.cross((-1, 0, 0), dd) @ dn > 0 else X, dd, 0.009, lambda x, y: 0.016 * math.exp(-((y - 0.16) / 0.12) ** 2)), "sellerie", lisse=60)
P("dossier", plaque(np.c_[c[:, 0] * 0.9, 0.265 + (c[:, 1] - 0.265) * 0.93], 0.010, D0 - dn * 0.049, X, dd), "laque", dens=0.5)

# ---------- bras (gauche ; le droit est son symétrique dans l'appli), ouvert comme sur la photo ----------
PIV = v(PX, 1.650, PZ)
P("bras", tourne([(0, 0), (0.046, 0), (0.0525, 0.006), (0.0525, 0.044), (0.047, 0.052), (0.028, 0.054), (0.028, 0.122)], (PX, 1.606, PZ), Y, 24), "noir")
P("bras", tourne([(0.026, 0), (0.118, 0), (0.121, 0.003), (0.121, 0.009), (0.118, 0.012), (0.026, 0.012)], (PX, 1.800, PZ), Y, 38), "noir")
for a in np.radians(np.arange(-20, 141, 20)):
    P("bras", tourne([(0, 0), (0.0065, 0), (0.0065, 0.002), (0, 0.002)], (PX + 0.104 * math.sin(a), 1.8115, PZ + 0.104 * math.cos(a)), Y, 8), "laque", dens=0.3)
tir = v(PX, 1.800, PZ) + v(0.058, 0, 0.082)
P("bras", tourne([(0.012, 0), (0.012, 0.026), (0.008, 0.028), (0.009, 0.036), (0.022, 0.044), (0.024, 0.052), (0.017, 0.062), (0, 0.063)], tir, (0, -1, 0), 18), "jaune")
RB = 0.0255
CH = v(0.520, 1.622, 0.955)   # articulation du bras pendant
P("bras", tube(lisse([(0.190, 1.634, 0.862), (0.250, 1.650, 0.868), (0.330, 1.656, 0.890), (0.420, 1.645, 0.922), (0.490, 1.630, 0.946)], pas=7), RB, 16, (None, "plat")), "noir")
ax = unit(v(0.530, 0, 0.140))
nx = v(-ax[2], 0, ax[0])
for s in (-1, 1):
    P("bras", plaque(contour([(-0.070, 0.004), (0.004, -0.026), (0.030, -0.004), (0.024, 0.024), (-0.060, 0.044)], [0.02, 0.025, 0.026, 0.02, 0.02], 4), 0.006, CH + nx * s * 0.030, ax, Y), "chrome")
    P("bras", boulon(CH + nx * s * 0.033, nx * s, 0.012, 0.007), "acier", dens=0.6)
pend = lisse([CH, (0.523, 1.560, 0.956), (0.535, 1.480, 0.962), (0.572, 1.390, 0.970), (0.628, 1.300, 0.976), (0.676, 1.215, 0.982), (0.702, 1.140, 0.986), (0.711, 1.085, 0.988)], pas=6)
P("bras", tube(pend, RB, 16, ("dome", "plat")), "noir")
J, G0, G1 = v(0.709, 1.110, 0.987), v(0.713, 1.085, 0.988), v(0.708, 0.900, 0.993)
g = unit(G1 - G0)
P("bras", cylindre(G0 - g * 0.005, G0 + g * 0.045, 0.0185, 14), "noir", dens=0.6)


def poignee(a, b, r=0.0190):
    """Poignée gainée entre deux bagues claires."""
    d, L = unit(b - a), np.linalg.norm(b - a)
    P("bras", tourne([(r - 0.004, 0), (r + 0.0025, 0.001), (r + 0.0025, 0.012), (r - 0.001, 0.014)], a, d, 18), "blanc", dens=0.7)
    P("bras", tourne([(r - 0.001, 0.013), (r, L * 0.5), (r - 0.001, L - 0.022)], a, d, 18), "caoutchouc")
    P("bras", tourne([(r - 0.001, L - 0.022), (r + 0.0025, L - 0.021), (r + 0.0025, L - 0.003), (r - 0.001, L), (0, L + 0.001)], a, d, 18), "blanc")


poignee(G0 + g * 0.035, G1)
h = unit(v(0.097, 0.0, -0.192))
P("bras", cylindre(J, J + h * 0.040, 0.0150, 12), "noir", dens=0.6)
H0, H1 = J + h * 0.030, J + h * 0.205
poignee(H0, H1)
P("bras", tourne([(0.010, 0.018), (0.012, 0.030), (0.021, 0.034), (0.0225, 0.040), (0.0225, 0.056), (0.018, 0.062), (0, 0.063)], v(0.709, 1.130, 0.988), -h, 18), "laque")

arr = lambda p: np.round(p, 4).tolist()  # noqa: E731
INFOS = {
    "bras": {"pivot": arr(PIV), "axe": [0, -1, 0], "angle": 88, "prise": [arr(G0 + g * 0.060), arr(G0 + g * 0.150)], "prise2": [arr(H0 + h * 0.045), arr(H0 + h * 0.125)]},
    "pile": {"cable": arr(tour.loc(0, tour.yt + 0.044, NC)), "haut": arr((0, YA, -0.129)), "course": 0.42},
    "fondu": {"tour": ["dos"], "pile": ["dos"], "cadre": ["dos"], "dossier": ["dos"]},
    "sol": [-0.80, -0.55, 0.80, 1.60],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "bras"))
