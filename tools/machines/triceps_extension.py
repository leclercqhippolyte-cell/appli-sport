"""Machine à triceps des salles Basic-Fit (Matrix Aura G3-S45), modélisée dans Blender.

    python tools/machines/triceps_extension.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur l'image officielle de la machine ; châssis commun dans pupitre.py. Demande le module bpy
(pip install bpy) et Pillow.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atelier import Machine, boulon, cylindre, lisse, tourne, tube, unit, v  # noqa: E402
from pieces import X, Y, Z, arr, manche  # noqa: E402
from pupitre import XB, chassis  # noqa: E402

M = Machine("extension-triceps")
P = M.pose
KY, KZ = 0.855, 0.455
PUPITRE = [(0.505, 0.735), (0.478, 0.772), (0.300, 0.908), (0.235, 0.912), (0.195, 0.872), (0.190, 0.765), (0.215, 0.738), (0.350, 0.726), (0.352, 0.756),
           (0.245, 0.768), (0.243, 0.852), (0.285, 0.860), (0.468, 0.718)]
tour, YA = chassis(M, PUPITRE, KY, KZ, 0.875)

# ---------- levier : contrepoids, bras coudé, manchon et poignées à collerette ----------
XL = XB - 0.055
d = unit(v(0, 0.275, 0.130))
P("bascule", cylindre((XL - 0.035, KY, KZ), (XL + 0.035, KY, KZ), 0.0380, 18), "noir")
P("bascule", cylindre(v(XL, KY, KZ) - d * 0.030, v(XL, KY, KZ) - d * 0.110, 0.0230, 14), "noir")
P("bascule", cylindre(v(XL - 0.085, KY, KZ) - d * 0.118, v(XL + 0.085, KY, KZ) - d * 0.118, 0.0440, 22), "noir")
C = v(0, 1.150, 0.590)
t = lisse([v(XL, KY, KZ) + d * 0.02, v(XL, KY, KZ) + d * 0.230, (XL + 0.004, 1.118, 0.580), (XL + 0.050, 1.147, 0.590), (XL + 0.120, 1.150, 0.590), (0.060, 1.150, 0.590)], pas=6)
P("bascule", tube(t, 0.0225, 16, (None, None)), "noir")
P("bascule", cylindre(C - v(0.080, 0, 0), C + v(0.066, 0, 0), 0.0280, 18), "noir")
P("bascule", tourne([(0.028, 0), (0.0285, 0.003), (0.024, 0.006), (0.010, 0.006), (0.010, 0.002), (0, 0.002)], C + v(0.066, 0, 0), X, 20), "chrome", dens=0.7)
P("bascule", cylindre(C + v(-0.020, 0.026, 0), C + v(-0.020, 0.050, 0), 0.0120, 12), "laque", dens=0.6)
P("bascule", cylindre(C + v(-0.045, 0.050, 0), C + v(0.008, 0.050, 0), 0.0100, 12), "laque", dens=0.6)
for s in (-1, 1):
    a, b = v(s * 0.180, 1.186, 0.492), v(s * 0.184, 1.222, 0.352)
    w = unit(b - a)
    P("bascule", tube(lisse([C + v(s * 0.010, 0, -0.010), C + v(s * 0.060, 0.006, -0.040), a - w * 0.045 - v(s * 0.030, 0, 0), a, a + w * 0.030], pas=7), 0.0140, 12, (None, None)), "noir")
    P("bascule", tourne([(0.014, 0), (0.036, 0.001), (0.038, 0.005), (0.036, 0.009), (0.014, 0.010)], a, w, 24), "noir")
    manche(P, a + w * 0.008, b, 0.0170, "bascule")
A, B = v(0.180, 1.186, 0.492), v(0.184, 1.222, 0.352)

INFOS = {
    "bascule": {"pivot": [0, KY, KZ], "axe": [1, 0, 0], "angle": 112, "cables": [], "prise": [arr(A + (B - A) * 0.25), arr(A + (B - A) * 0.8)]},
    "pile": {"cable": arr(tour.loc(0, tour.yt + 0.044, -0.129)), "haut": arr(tour.loc(0, YA, -0.129)), "course": 0.36},
    "fondu": {"tour": ["cote", [-0.7, 0, 0.7]], "pile": ["cote", [-0.7, 0, 0.7]]},
    "sol": [-1.10, -0.50, 0.50, 1.35],
}

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "bascule"))
