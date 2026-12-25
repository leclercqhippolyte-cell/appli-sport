"""Machine à biceps des salles Basic-Fit (Matrix Aura G3-S40), modélisée dans Blender.

    python tools/machines/biceps_curl.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur l'image officielle de la machine ; châssis commun dans pupitre.py. Demande le module bpy
(pip install bpy) et Pillow.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atelier import Machine, boulon, cylindre, lisse, tourne, tube, unit, v  # noqa: E402
from pieces import X, Y, Z, arr, manche  # noqa: E402
from pupitre import XB, chassis  # noqa: E402

M = Machine("curl-biceps")
P = M.pose
KY, KZ = 0.985, 0.450
PUPITRE = [(0.505, 0.925), (0.475, 0.962), (0.300, 1.030), (0.235, 1.032), (0.195, 0.995), (0.190, 0.890), (0.215, 0.862), (0.350, 0.850), (0.352, 0.880),
           (0.245, 0.893), (0.243, 0.975), (0.285, 0.982), (0.470, 0.905)]
tour, YA = chassis(M, PUPITRE, KY, KZ, 1.000)

# ---------- levier : contrepoids, bras coudé, manchon et poignées en V ----------
XL = XB - 0.055
d = unit(v(0, -0.62, 0.52))
P("bascule", cylindre((XL - 0.035, KY, KZ), (XL + 0.035, KY, KZ), 0.0380, 18), "noir")
P("bascule", cylindre(v(XL, KY, KZ) - d * 0.030, v(XL, KY, KZ) - d * 0.110, 0.0230, 14), "noir")
P("bascule", cylindre(v(XL - 0.085, KY, KZ) - d * 0.128, v(XL + 0.105, KY, KZ) - d * 0.128, 0.0480, 22), "noir")
C = v(0, 0.735, 0.665)
t = lisse([v(XL, KY, KZ) + d * 0.02, v(XL, KY, KZ) + d * 0.200, (XL + 0.004, 0.768, 0.640), (XL + 0.050, 0.737, 0.664), (XL + 0.120, 0.735, 0.665), (0.110, 0.735, 0.665)], pas=6)
P("bascule", tube(t, 0.0225, 16, (None, None)), "noir")
P("bascule", cylindre(C - v(0.060, 0, 0), C + v(0.118, 0, 0), 0.0280, 18), "noir")
P("bascule", tourne([(0.028, 0), (0.0285, 0.003), (0.024, 0.006), (0.010, 0.006), (0.010, 0.002), (0, 0.002)], C + v(0.118, 0, 0), X, 20), "chrome", dens=0.7)
P("bascule", cylindre(C + v(0.030, 0.026, 0), C + v(0.030, 0.050, 0), 0.0120, 12), "laque", dens=0.6)
P("bascule", cylindre(C + v(0.005, 0.050, 0), C + v(0.058, 0.050, 0), 0.0100, 12), "laque", dens=0.6)
for s in (-1, 1):
    a, b = v(s * 0.080, 0.738, 0.722), v(s * 0.232, 0.742, 0.806)
    P("bascule", tube(lisse([C + v(s * 0.010, 0, 0.010), C + v(s * 0.030, 0.001, 0.036), a, a + (b - a) * 0.2], pas=7), 0.0140, 12, (None, None)), "noir")
    manche(P, a, b, 0.0170, "bascule")
A, B = v(0.080, 0.738, 0.722), v(0.232, 0.742, 0.806)

INFOS = {
    "bascule": {"pivot": [0, KY, KZ], "axe": [-1, 0, 0], "angle": 112, "cables": [], "prise": [arr(A + (B - A) * 0.25), arr(A + (B - A) * 0.8)]},
    "pile": {"cable": arr(tour.loc(0, tour.yt + 0.044, -0.129)), "haut": arr(tour.loc(0, YA, -0.129)), "course": 0.36},
    "fondu": {"tour": ["cote", [-0.7, 0, 0.7]], "pile": ["cote", [-0.7, 0, 0.7]]},
    "sol": [-1.10, -0.50, 0.50, 1.35],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "bascule"))
