"""Machine à abducteurs des salles Basic-Fit (Matrix Aura G3-S75), modélisée dans Blender.

    python tools/machines/hip_abductor.py [dossier de sortie, 3d/machines par défaut] [--sans-ombres] [--blend fichier.blend]

Formes et cotes relevées sur l'image officielle de la machine ; châssis commun dans hanches.py. Demande le module bpy
(pip install bpy) et Pillow.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atelier import Machine  # noqa: E402
from hanches import bras, chassis, infos  # noqa: E402

M = Machine("abducteurs")
tour, YA = chassis(M)
bras(M, 15.0, -1, (0.235, 0.475, 0.565, 0.840, 0.115), 0.640)
INFOS = infos(tour, YA, 34, [-0.80, -0.45, 0.80, 1.65])

if __name__ == "__main__":
    M.construit(INFOS, mobiles=("pile", "bras"))
