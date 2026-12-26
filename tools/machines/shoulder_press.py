"""Presse épaules des salles Basic-Fit (Matrix Aura G3-S20), modélisée dans Blender.

    python tools/machines/shoulder_press.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur l'image Basic-Fit de la machine ; châssis commun dans epaules.py. Demande le module bpy
(pip install bpy) et Pillow.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atelier import Machine, arrondi, boulon, contour, cylindre, lisse, plaque, tourne, tube, unit, v  # noqa: E402
from epaules import chassis, contour_dossier  # noqa: E402
from pieces import X, Y, Z, arr, bouchon, dossier, manche, voute  # noqa: E402

M = Machine("presse-epaules")
P = M.pose
tour, YA, q = chassis(M, (0.930, -0.330), (-0.060, 0.400, 0.460, 0.180, 0.115, 0.09, 0.034))

# ---------- dossier incliné et appui-tête ----------
dd = unit(v(0, 0.478, -0.157))
dossier(P, contour_dossier(0.495), (0, 0.452, -0.088), dd)
dossier(P, voute(0.125, 0.120, 0.305, 0.120), (0, 0.938, -0.268), unit(v(0, 0.290, -0.093)))
for y, z0, z1 in ((0.560, -0.215, -0.170), (0.820, -0.300, -0.260), (1.020, -0.350, -0.340)):
    P("fixe", cylindre((0, y, z0 - 0.02), (0, y + 0.012, z1 - 0.01), 0.028, 12), "noir", dens=0.5)
P("fixe", tube([(0, 0.900, -0.320), (0, 1.120, -0.392)], 0.0200, 12), "noir", dens=0.6)

# ---------- tête du poteau arrière : goussets et axe des bras ----------
PY, PZ = 1.000, -0.865
g = contour([(-0.700, 0.660), (-0.765, 0.660), (-0.800, 0.745), (-0.850, 0.775), (-0.890, 0.870), (-0.965, 0.940), (-0.985, 1.050), (-0.545, 1.050), (-0.500, 0.990), (-0.330, 0.935), (-0.330, 0.875), (-0.585, 0.880), (-0.665, 0.780)],
            [0.02, 0.02, 0.02, 0.02, 0.03, 0.03, 0.03, 0.06, 0.05, 0.01, 0.01, 0.06, 0.05], 4)[::-1]
for s in (-1, 1):
    P("fixe", plaque(g, 0.010, (s * 0.036, 0, 0), Z, Y), "noir")
P("fixe", cylindre((-0.175, PY, PZ), (0.175, PY, PZ), 0.0470, 22), "noir")
for s in (-1, 1):
    bouchon(P, v(s * 0.180, PY, PZ), v(s, 0, 0), 0.0460)
    for z, y in ((-0.780, 0.985), (-0.640, 1.010)):
        P("fixe", boulon((s * 0.041, y, z), (s, 0, 0), 0.0120, 0.008), "chrome", dens=0.5)

# ---------- bras (gauche ; le droit est son symétrique) : tube oblique, poignée coudée ----------
RB = 0.0270
A, B = v(0.105, 1.062, -0.945), v(0.570, 1.040, -0.070)
u = unit(B - A)
P("bras", cylindre((0.060, PY, PZ), (0.120, PY, PZ), 0.0520, 22), "noir")
P("bras", plaque(contour([(PZ - 0.045, PY - 0.03), (PZ + 0.06, PY - 0.01), (PZ + 0.10, 1.050), (PZ - 0.06, 1.050)], 0.02, 3), 0.030, (0.108, 0, 0), Z, Y), "noir")
P("bras", tube([A, B], RB, 18, (None, None)), "noir")
bouchon(P, A, -u, RB, "bras")
bouchon(P, B, u, RB, "bras")
S = A + u * 0.880                       # noix de réglage de la poignée
P("bras", cylindre(S + v(0.040, 0.004, 0), S - v(0.085, -0.012, 0), 0.0330, 18), "noir")
P("bras", tourne([(0.008, 0), (0.010, 0.012), (0.021, 0.018), (0.021, 0.030), (0.013, 0.036), (0, 0.037)], S + v(0, 0.026, 0), Y, 16), "laque", dens=0.6)
C = v(0.295, 1.092, S[2] + 0.030)
D = v(0.272, 1.010, 0.160)
c = arrondi([S - v(0.060, -0.010, 0), S - v(0.100, -0.016, 0), C, D], [0.02, 0.050], 12)
P("bras", tube(c, 0.0170, 16, (None, None)), "caoutchouc")
w = unit(D - C)
P("bras", tourne([(0.017, 0), (0.0205, 0.002), (0.0205, 0.028), (0.018, 0.032), (0, 0.033)], D - w * 0.030, w, 18), "chrome", dens=0.7)
G0, G1 = S - v(0.105, -0.017, -0.002), S - v(0.165, -0.026, -0.009)

# ---------- renvoi vers la tour : disque, arbre et bielle sous le siège ----------
Q = v(-0.590, 0.425, -0.115)
a = unit(v(0, 0.360, -0.150) - Q)
P("fixe", tourne([(0, 0), (0.118, 0), (0.124, 0.005), (0.124, 0.060), (0.118, 0.066), (0, 0.066)], Q - a * 0.03, a, 34), "laque")
P("fixe", cylindre(Q, (0, 0.360, -0.150), 0.0200, 14), "noir")
P("fixe", tube(lisse([q - v(0, 0.045, 0), Q + v(0, 0.124, 0)], pas=9), 0.0040, 6), "caoutchouc", dens=0.3)
P("fixe", tube([(0.050, 0.360, -0.150), (0.050, 0.930, -0.790)], 0.0110, 10), "noir", dens=0.6)
P("fixe", plaque(contour([(-0.180, 0.330), (-0.120, 0.330), (-0.110, 0.400), (-0.190, 0.400)], 0.015, 3), 0.110, (0, 0, 0), Z, Y), "noir", dens=0.6)

INFOS = {
    "bras": {"pivot": [0, PY, PZ], "axe": [-1, 0, 0], "angle": 47, "prise": [arr(G0 + v(0.02, 0, 0)), arr(G1)],
             "neutre": [arr(C + (D - C) * 0.62), arr(C + (D - C) * 0.98)]},
    "pile": {"cable": arr(tour.loc(0, tour.yt + 0.044, -0.129)), "haut": arr(tour.loc(0, YA, -0.129)), "course": 0.36},
    "fondu": {"tour": ["cote", [-1, 0, 0]], "pile": ["cote", [-1, 0, 0]]},
    "sol": [-1.15, -1.10, 0.70, 0.75],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "bras"))
