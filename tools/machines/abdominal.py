"""Machine à abdominaux des salles Basic-Fit (Matrix Aura G3-S51), modélisée dans Blender.

    python tools/machines/abdominal.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur l'image officielle de la machine. Repère du pratiquant : origine au sol, au pied de la colonne du siège,
z vers l'avant, x vers sa gauche. Demande le module bpy (pip install bpy) et Pillow.
"""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atelier import Machine, balaye, boulon, contour, coussin, cylindre, lisse, pave, pied, plaque, poulie, rect, tourne, tube, unit, v  # noqa: E402
from pieces import X, Y, Z, arr, colonne, dossier, manche, patte, poutre, siege, voute  # noqa: E402
from tour import EC, Tour  # noqa: E402

M = Machine("abdominaux")
P = M.pose
tour = Tour(M, (-0.467, 0, 0.410), (0.848, 0, -0.530), haut=-0.245)
loc, TN = tour.loc, tour.TN
tour.arche()
tour.socle(-0.170)
tour.coiffe()
tour.coiffe(arriere=True)
tour.carenage()
tour.pile()
tour.fiche(-0.157, 0.960)
tour.gourde(1, 0.945)
YA, NA = tour.renvoi()

# ---------- châssis : deux poutres vers le poteau de l'axe, cadre arrière, siège ----------
A = v(-0.467, 0, -0.359)  # poteau de l'axe
B = v(0.014, 0, -0.377)   # poteau du dossier
for y in (0.632, 0.140):
    a = loc(EC, y, 0.010)
    poutre(P, lisse([a, a + TN * 0.110, (-0.500, y, -0.080), A + v(0, y, 0)], pas=7), 0.048, 0.088)
    patte(P, a + TN * 0.025, TN, 0.085, 0.096, 0.058, "orange")
P("fixe", tube([A + v(0, 0.012, 0), A + v(0, 0.900, 0)], 0.0400, 18, (None, "dome")), "noir")
P("fixe", tube([B + v(0, 0.012, 0), B + v(0, 0.560, 0)], 0.0400, 18, (None, "dome")), "noir")
for q in (A, B):
    P("fixe", pied(q[0], q[2], 0.0400), "caoutchouc", dens=0.6)
for y in (0.130, 0.420):
    poutre(P, [A + v(0, y, 0), B + v(0, y, 0)], 0.046, 0.082)
poutre(P, [B + v(0, 0.130, 0), (0.004, 0.130, -0.040)], 0.044, 0.078)
colonne(P, (0, 0, 0), (0, 0.265, -0.066), (0, 0.345, -0.086), r=0.0400, cote=1)
siege(P, -0.300, 0.045, 0.405, 0.170, 0.160, pente=0.05, bosse=0.010, ep=0.058, creux=0.014)

# ---------- dossier du bas ----------
dossier(P, voute(0.200, 0.180, 0.290, 0.050, 0.030), (0, 0.460, -0.285), unit(v(0, 0.275, -0.085)), ep=0.062)
poutre(P, [B + v(0, 0.540, -0.005), (0.004, 0.600, -0.385)], 0.090, 0.060)

# ---------- levier : came, dossier du haut, poignées et coussins des coudes ----------
KY, KZ = 0.850, -0.359
for x in (-0.530, -0.404):
    P("bascule", cylindre((x - 0.012, KY, KZ), (x + 0.012, KY, KZ), 0.0480, 22), "noir")
P("bascule", cylindre((-0.560, KY, KZ), (-0.380, KY, KZ), 0.0200, 14), "chrome", dens=0.6)
came = [(KZ + 0.205 * math.cos(a), 0.700 + 0.205 * math.sin(a)) for a in np.radians(np.arange(0, 360, 12))]
for x in (-0.535, -0.560):
    P("bascule", plaque(came, 0.006, (x, 0, 0), Z, Y), "laque")
P("bascule", plaque([(KZ + (q[0] - KZ) * 0.93, 0.700 + (q[1] - 0.700) * 0.93) for q in came], 0.020, (-0.5475, 0, 0), Z, Y), "noir", dens=0.7)
P("bascule", tube([(-0.400, KY - 0.01, KZ), (-0.345, 0.975, -0.420)], 0.0290, 16, (None, "dome")), "noir")
P("bascule", cylindre((-0.385, 0.975, -0.420), (-0.120, 0.975, -0.485), 0.0300, 18), "noir")
P("bascule", tourne([(0.030, 0), (0.028, 0.004), (0, 0.005)], (-0.385, 0.975, -0.420), (-0.97, 0, 0.24), 18), "chrome", dens=0.6)
hd = unit(v(0, 0.215, -0.185))
dn = dossier(P, voute(0.200, 0.190, 0.285, 0.050, 0.030), (0, 0.820, -0.395), hd, ep=0.066, groupe="bascule")
P("bascule", pave(v(0, 0.905, -0.470) - dn * 0.045, (0.300, 0.110, 0.030), X, hd), "noir", dens=0.6)
P("bascule", cylindre((-0.255, 0.885, -0.560), (0.255, 0.885, -0.560), 0.0290, 18), "noir")
for s in (-1, 1):
    P("bascule", tourne([(0.029, 0), (0.030, 0.004), (0.026, 0.010), (0, 0.011)], (s * 0.255, 0.885, -0.560), (s, 0, 0), 18), "caoutchouc", dens=0.6)
    x = s * 0.210
    t = lisse([(x, 1.180, -0.580), (x, 1.130, -0.640), (x, 1.060, -0.662), (x, 0.980, -0.640), (x, 0.885, -0.560), (x, 0.800, -0.440), (x, 0.785, -0.385), (x * 1.06, 0.825, -0.325), (x * 1.22, 0.930, -0.265), (x * 1.33, 1.080, -0.195), (x * 1.33, 1.170, -0.160)], pas=7)
    P("bascule", tube(t, 0.0180, 14, (None, "plat")), "noir")
    P("bascule", tourne([(0.018, 0), (0.0215, 0.002), (0.0215, 0.012), (0.018, 0.014)], (x, 1.172, -0.590), (0, 0.60, 0.80), 16), "chrome", dens=0.6)
    g = lisse([(x, 1.178, -0.582), (x, 1.215, -0.520), (x, 1.250, -0.478), (x, 1.300, -0.456), (x, 1.405, -0.437)], pas=7)
    P("bascule", tube(g, 0.0205, 14, (None, None)), "caoutchouc")
    P("bascule", tourne([(0.0205, 0), (0.0235, 0.002), (0.0235, 0.028), (0.020, 0.031), (0, 0.032)], (x, 1.400, -0.438), (0, 0.985, 0.17), 16), "chrome", dens=0.7)
    # coussin du coude, incliné vers le pratiquant
    e = unit(v(0, 0.250, 0.125))
    c = np.array([(0.062 * np.sign(math.cos(a)) * abs(math.cos(a)) ** 0.6, 0.145 * np.sign(math.sin(a)) * abs(math.sin(a)) ** 0.75) for a in np.radians(np.arange(0, 360, 12))])
    o = v(s * 0.280, 1.135, -0.150)
    n = unit(v(0, -0.125, 0.250))  # vers l'avant, côté platine
    P("bascule", coussin(c, 0.052, o, -v(*X), e, 0.012), "sellerie", lisse=60)
    P("bascule", plaque(c * 0.88, 0.008, o + n * 0.003, X, e), "laque", dens=0.6)
    for h in (-0.070, 0.070):
        for w in (-0.022, 0.022):
            P("bascule", boulon(o + e * h + v(w, 0, 0) + n * 0.007, n, 0.0085, 0.006), "chrome", dens=0.4)
# câble : du bas de la came à la poulie du montant, puis au haut de la tour
q = loc(EC, 0.300, 0.085)
P("fixe", poulie(q, tour.TU, 0.042), "laque")
P("fixe", plaque(contour([(0.020, -0.030), (0.110, -0.040), (0.110, 0.035), (0.020, 0.060)], 0.012, 3) + [0, 0.300], 0.006, loc(EC, 0, 0) + tour.TU * 0.020, TN, Y), "orange", dens=0.6)
P("fixe", tube([q - v(0, 0.040, 0), (-0.5475, 0.510, -0.300)], 0.0035, 6), "caoutchouc", dens=0.3)
P("fixe", tube([loc(0.030, YA - 0.02, -NA + 0.050), q + TN * -0.038], 0.0035, 6), "caoutchouc", dens=0.3)
INFOS = {
    "bascule": {"pivot": [0, KY, KZ], "axe": [1, 0, 0], "angle": 42, "cables": [], "prise": [[0.210, 1.270, -0.466], [0.210, 1.375, -0.442]]},
    "pile": {"cable": arr(tour.loc(0, tour.yt + 0.044, -0.129)), "haut": arr(tour.loc(0, YA, -0.129)), "course": 0.30},
    "fondu": {"tour": ["cote", [-0.7, 0, 0.7]], "pile": ["cote", [-0.7, 0, 0.7]]},
    "sol": [-1.05, -1.00, 0.55, 0.95],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "bascule"))
