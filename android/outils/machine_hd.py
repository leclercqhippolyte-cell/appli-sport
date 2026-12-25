"""Version fine d'une machine de tools/machines pour l'appli Android : deux fois plus de facettes sur les pièces rondes,
normales sur 16 bits et ombres de contact en 2048 pixels.

    python android/outils/machine_hd.py chest_press <dossier de travail> [--sans-ombres]

Écrit <nom>.npz (sommets et triangles par groupe), <nom>.json (palette, pièces mobiles), <nom>-ombre.png et <nom>-sol.png.
Demande bpy, numpy et Pillow. Le résultat est ensuite rangé dans les ressources de l'appli par emballe.py.
"""
import functools
import importlib
import inspect
import json
import os
import sys

import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, "..", "..", "tools", "machines"))
import atelier  # noqa: E402

FACETTES = {"rond": "n", "rect": "n", "contour": "n", "tube": "n", "tourne": "n", "cylindre": "n", "poulie": "n", "boulon": "n", "pied": "n"}
PAS = {"arrondi": "pas", "lisse": "pas"}  # degrés entre deux points d'un arrondi


def affine(nom, cle, change):
    """Remplace une fonction de l'atelier par la même, avec un réglage de finesse modifié."""
    f = getattr(atelier, nom)
    sig = inspect.signature(f)

    @functools.wraps(f)
    def g(*a, **k):
        b = sig.bind(*a, **k)
        b.apply_defaults()
        if g.actif:  # une fonction appelée par une autre fonction de l'atelier est déjà affinée par elle
            b.arguments[cle] = change(b.arguments[cle])
        avant = [(h, h.actif) for h in AFFINES]
        for h in AFFINES:
            h.actif = False
        try:
            return f(*b.args, **b.kwargs)
        finally:
            for h, v in avant:
                h.actif = v
    g.actif = True
    AFFINES.append(g)
    setattr(atelier, nom, g)


AFFINES = []
for nom_, cle_ in FACETTES.items():
    affine(nom_, cle_, lambda n: n * 2)
for nom_, cle_ in PAS.items():
    affine(nom_, cle_, lambda p: p / 1.6)


def releve(o):
    """Triangles d'un objet Blender : position, normale, coordonnées de texture et matière, sommets identiques réunis."""
    me = o.data
    me.calc_loop_triangles()
    nt, nl = len(me.loop_triangles), len(me.loops)

    def lit(source, champ, n, dim, typ=np.float32):
        a = np.empty(n * dim, typ)
        source.foreach_get(champ, a)
        return a.reshape(n, dim) if dim > 1 else a
    coins = lit(me.loop_triangles, "loops", nt * 3, 1, np.int32)
    poly = lit(me.loop_triangles, "polygon_index", nt, 1, np.int32)
    pos = lit(me.vertices, "co", len(me.vertices), 3)[lit(me.loops, "vertex_index", nl, 1, np.int32)][coins]
    nor = lit(me.corner_normals, "vector", nl, 3)[coins]
    uv = lit(me.uv_layers[0].data, "uv", nl, 2)[coins]
    mat = np.repeat(lit(me.attributes["mat"].data, "value", len(me.polygons), 1, np.int32)[poly], 3)
    ax = lambda a: np.c_[a[:, 0], a[:, 2], -a[:, 1]]  # noqa: E731  repère de Blender -> repère de l'appli
    S = np.c_[ax(pos), ax(nor), uv, mat].astype(np.float32)
    cle = np.round(S * [1e5, 1e5, 1e5, 2e3, 2e3, 2e3, 3e4, 3e4, 1]).astype(np.int64)
    _, prem, inv = np.unique(cle, axis=0, return_index=True, return_inverse=True)
    ordre = np.argsort(prem)
    rang = np.empty_like(ordre)
    rang[ordre] = np.arange(len(ordre))
    return S[prem[ordre]], rang[inv.ravel()].astype(np.uint32)


def main():
    from PIL import Image
    module, sortie = sys.argv[1], sys.argv[2]
    os.makedirs(sortie, exist_ok=True)
    mod = importlib.import_module(module)
    M, infos = mod.M, mod.INFOS
    M.assemble()
    M.deplie(0.002)
    T = {}
    for g, o in M.obj.items():
        S, I = releve(o)
        T[g + ".S"], T[g + ".I"] = S, I
        print(f"{g:10s} {len(S):6d} sommets {len(I) // 3:6d} triangles")
    np.savez(os.path.join(sortie, M.nom + ".npz"), **T)
    with open(os.path.join(sortie, M.nom + ".json"), "w", encoding="utf-8") as f:
        json.dump({"palette": {k: list(c) for k, c in atelier.PALETTE.items()}, **infos}, f)
    if "--sans-ombres" not in sys.argv:
        im, sol = M.cuit_ombres(2048, 96, 0.45, mobiles=("bras", "pile", "chariot"), sol=(*infos["sol"], 512))
        Image.fromarray(im).save(os.path.join(sortie, M.nom + "-ombre.png"))
        Image.fromarray(255 - sol).save(os.path.join(sortie, M.nom + "-sol.png"))


if __name__ == "__main__":
    main()
