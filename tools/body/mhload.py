"""Lecture des données MakeHuman (paquet npm makehuman-data, actifs CC0 depuis 2020).

Usage : importé par build_body.py. Ne lance aucun code venant du paquet : il ne lit que du JSON et un binaire.
"""
import json
import numpy as np


def parse_faces(F, nuv):
    """Faces au format JSON three.js 3.1 : liste (indices sommets, matériau, indices uv)."""
    faces = []
    i = 0
    while i < len(F):
        t = F[i]; i += 1
        n = 4 if t & 1 else 3
        vi = F[i:i + n]; i += n
        mat = -1
        if t & 2:
            mat = F[i]; i += 1
        if t & 4:
            i += nuv
        ui = None
        if t & 8:
            ui = F[i:i + n]; i += n
            i += n * (nuv - 1)
        if t & 16:
            i += 1
        if t & 32:
            i += n
        if t & 64:
            i += 1
        if t & 128:
            i += n
        faces.append((vi, mat, ui))
    return faces


def load_proxy(path):
    """Accessoire MakeHuman (cheveux…) : chaque sommet suit 3 sommets du corps (poids) plus un décalage."""
    d = json.load(open(path))
    md = d["metadata"]
    return dict(ref=np.array(md["ref_vIdxs"], dtype=np.int64), w=np.array(md["weights"], dtype=np.float64),
                off=np.array(md["offsets"], dtype=np.float64), uvs=np.array(d["uvs"][0], dtype=np.float64).reshape(-1, 2),
                faces=parse_faces(d["faces"], len(d["uvs"])), nverts=len(d["vertices"]) // 3)


def load_model(path):
    d = json.load(open(path))
    V = np.array(d["vertices"], dtype=np.float64).reshape(-1, 3)
    uvs = np.array(d["uvs"][0], dtype=np.float64).reshape(-1, 2)
    faces = parse_faces(d["faces"], len(d["uvs"]))
    mats = [m["DbgName"] for m in d["materials"]]
    bones = d["bones"]
    si = np.array(d["skinIndices"], dtype=np.int64).reshape(-1, 4)
    sw = np.array(d["skinWeights"], dtype=np.float64).reshape(-1, 4)
    meta = d["metadata"]
    return dict(V=V, uvs=uvs, faces=faces, mats=mats, bones=bones, si=si, sw=sw, joints=meta["joint_pos_idxs"])


def load_targets(list_path, bin_path, nverts):
    keys = sorted(json.load(open(list_path))["targets"].keys())
    n = nverts * 3
    mm = np.memmap(bin_path, dtype=np.int16, mode="r", shape=(len(keys), n))
    index = {k: j for j, k in enumerate(keys)}

    def get(name):
        k = name if name.startswith("data/") else "data/targets/" + name
        if not k.endswith(".target"):
            k += ".target"
        return np.asarray(mm[index[k]], dtype=np.float64).reshape(-1, 3) * 1e-3

    return get, keys
