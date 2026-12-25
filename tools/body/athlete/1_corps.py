"""Construit le personnage 3D de l'appli à partir des actifs MakeHuman (CC0 depuis 2020).

Usage : python3 -I tools/body/build_body.py <dossier du paquet makehuman-data> <dossier de sortie> [texels.npz]
Sortie : body.bin (géométrie quantifiée), body.json (squelette, repères, plages), skin.jpg (peau + short peint),
hair.png (cheveux), zones.png (zone musculaire de chaque texel : R = numéro × 10, V = short),
normal.png (sillons entre les muscles, carte de normales). Dépendances : numpy, pillow, scipy.
"""
import json
import math
import os
import struct
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import mhload  # noqa: E402

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
model = mhload.load_model(os.path.join(SRC, "public/data/models/human_full_size.json"))
get, keys = mhload.load_targets(os.path.join(SRC, "src/json/targets/target-list.json"),
                                os.path.join(SRC, "public/data/targets/targets.bin"), len(model["V"]))

# ---------- morphologie : homme jeune, musclé et sec ----------
# Essais : BODY_MORPH='{"muscle": 1, "weight": 0.3, "extra": {...}, "relief": 1.2, "grooves": 1}' remplace ces réglages.
_M = json.loads(os.environ.get("BODY_MORPH", "{}"))
MUSCLE, WEIGHT, HEIGHT, PROP = _M.get("muscle", 1.0), _M.get("weight", 0.30), 0.56, 1.0
RELIEF = _M.get("relief", 1.2)  # accentuation des reliefs du maillage dans les normales (0 = aucune)
GROOVES = _M.get("grooves", 1.0)  # profondeur des sillons entre les muscles (tools/body/relief.py ; 0 = aucun)
AO = _M.get("ao", 0.07)  # ombre peinte au fond des sillons (part de la couleur retirée à 5 mm de profondeur)
# cibles MakeHuman de détail (« {s} » : côtés gauche et droit) : pectoraux, dorsaux, épaules, bras et jambes plus musclés
EXTRA_DEF = {"stomach/stomach-pregnant-decr": 0.35, "stomach/stomach-tone-incr": 0.6,
             "torso/torso-muscle-pectoral-incr": 0.5, "torso/torso-muscle-dorsi-incr": 0.4, "torso/torso-vshape-more": 0.12,
             "armslegs/{s}-upperarm-muscle-incr": 0.5, "armslegs/{s}-upperarm-shoulder-muscle-incr": 0.5,
             "armslegs/{s}-lowerarm-muscle-incr": 0.3, "armslegs/{s}-upperleg-muscle-incr": 0.4,
             "armslegs/{s}-lowerleg-muscle-incr": 0.4}


def lerp_w(v, names):  # v dans [0, 1] → poids des cibles min / moyen / max
    if v < 0.5:
        a = (0.5 - v) / 0.5
        return {names[0]: a, names[1]: 1 - a}
    a = (v - 0.5) / 0.5
    return {names[1]: 1 - a, names[2]: a}


mw = lerp_w(MUSCLE, ["minmuscle", "averagemuscle", "maxmuscle"])
ww = lerp_w(WEIGHT, ["minweight", "averageweight", "maxweight"])
T = {}
for mu, a in mw.items():
    for we, b in ww.items():
        w = a * b
        if w <= 0:
            continue
        T[f"macrodetails/universal-male-young-{mu}-{we}"] = w
        if PROP > 0.5:
            T[f"macrodetails/proportions/male-young-{mu}-{we}-idealproportions"] = w * (PROP - 0.5) * 2
        if HEIGHT > 0.5:
            T[f"macrodetails/height/male-young-{mu}-{we}-maxheight"] = w * (HEIGHT - 0.5) * 2
        elif HEIGHT < 0.5:
            T[f"macrodetails/height/male-young-{mu}-{we}-minheight"] = w * (0.5 - HEIGHT) * 2
T["macrodetails/caucasian-male-young"] = 0.72
T["macrodetails/caucasian-male-old"] = 0.18
T["macrodetails/african-male-young"] = 0.10
VIS = {"head/head-square": .35, "chin/chin-width-max": .25, "chin/chin-prominent-more": .3, "chin/chin-jaw-drop-more": .15, "neck/neck-scale-horiz-more": .5, "neck/neck-scale-depth-more": .4,
       "head/head-scale-horiz-less": .1, "mouth/mouth-scale-horiz-incr": .15, "cheek/{s}-cheek-volume-deflate": .35, "cheek/{s}-cheek-bones-out": .2, "eyebrows/eyebrows-trans-depth-more": .4,
       "eyes/{s}-eye-height2-min": .35, "eyebrows/eyebrows-trans-vert-less": .3, "mouth/mouth-upperlip-volume-deflate": .2}
for k_, w_ in VIS.items():
    for S_1 in (("l", "r") if "{s}" in k_ else ("",)):
        T[k_.replace("{s}", S_1)] = w_
EXTRA = {}
for k, w in _M.get("extra", EXTRA_DEF).items():
    for S in (("l", "r") if "{s}" in k else ("",)):
        EXTRA[k.replace("{s}", S)] = w
for k, w in EXTRA.items():
    assert any(x.endswith(k + ".target") for x in keys), k
    T[k] = w

V = model["V"].copy()
for k, w in T.items():
    V += w * get(k)

V *= 0.9868  # même stature que le personnage actuel : les poses des exercices restent valables
# ---------- articulations (centres des groupes de sommets, comme MakeHuman) ----------
J = {k: V[np.array(v)].mean(0) for k, v in model["joints"].items()}
jh = lambda b: J[b + "____head"]
jt = lambda b: J[b + "____tail"]

# hiérarchie MakeHuman d'origine (pour regrouper les os mineurs)
B = model["bones"]
bn = [b["name"] for b in B]
oparent = {}
for i, n in enumerate(bn):
    if n.endswith("____head"):
        p = B[i]["parent"]
        oparent[n[:-8]] = bn[p] if p >= 0 else None

# ---------- squelette simplifié ----------
SK = []  # (nom, parent, tête, queue, os d'origine)


def add(name, parent, head, tail, orig):
    SK.append(dict(name=name, parent=parent, head=np.asarray(head, float), tail=np.asarray(tail, float), orig=orig))


hipc = (jh("upperleg01.L") + jh("upperleg01.R")) / 2
add("pelvis", None, hipc, jh("spine05"), ["root", "pelvis.L", "pelvis.R"])
prev = "pelvis"
for s in ("spine05", "spine04", "spine03", "spine02", "spine01"):
    add(s, prev, jh(s), jt(s), [s] + (["breast.L", "breast.R"] if s == "spine02" else []))
    prev = s
for s in ("neck01", "neck02", "neck03"):
    add(s, prev, jh(s), jt(s), [s])
    prev = s
add("head", "neck03", jh("head"), jt("head"), ["head"])
for S in ("L", "R"):
    add("clavicle." + S, "spine01", jh("clavicle." + S), jt("clavicle." + S), ["clavicle." + S])
    add("shoulder." + S, "clavicle." + S, jh("shoulder01." + S), jt("shoulder01." + S), ["shoulder01." + S])
    add("upperarm." + S, "shoulder." + S, jh("upperarm01." + S), jt("upperarm02." + S), ["upperarm01." + S, "upperarm02." + S])
    add("forearm." + S, "upperarm." + S, jh("lowerarm01." + S), jt("lowerarm01." + S), ["lowerarm01." + S])
    add("forearm2." + S, "forearm." + S, jh("lowerarm02." + S), jt("lowerarm02." + S), ["lowerarm02." + S])
    mid = (jt("metacarpal2." + S) + jt("metacarpal3." + S)) / 2
    add("hand." + S, "forearm2." + S, jh("wrist." + S), mid, ["wrist." + S] + [f"metacarpal{i}.{S}" for i in range(1, 5)])
    for f in range(1, 6):
        par = "hand." + S
        for p in range(1, 4):
            b = f"finger{f}-{p}.{S}"
            add(b, par, jh(b), jt(b), [b])
            par = b
    add("thigh." + S, "pelvis", jh("upperleg01." + S), jt("upperleg02." + S), ["upperleg01." + S, "upperleg02." + S])
    add("shin." + S, "thigh." + S, jh("lowerleg01." + S), jt("lowerleg02." + S), ["lowerleg01." + S, "lowerleg02." + S])
    add("foot." + S, "shin." + S, jh("foot." + S), jt("foot." + S), ["foot." + S])
    toes = [n[:-8] for n in bn if n.startswith("toe") and n.endswith("." + S + "____head")]
    add("toes." + S, "foot." + S, jt("foot." + S), jt("toe3-3." + S), toes)

names = [b["name"] for b in SK]
bidx = {n: i for i, n in enumerate(names)}
omap = {}
for i, b in enumerate(SK):
    for o in b["orig"]:
        omap[o] = i


def mapped(o):  # os d'origine → os simplifié (en remontant la hiérarchie)
    while o is not None and o not in omap:
        o = oparent.get(o)
    return omap[o] if o is not None else bidx["head"]


# ---------- maillage : corps + yeux ----------
mats = model["mats"]
keep = {"body": 0, "helper-l-eye": 1, "helper-r-eye": 1}
tris = {0: [], 1: [], 2: []}
for vi, mat, ui in model["faces"]:
    g = keep.get(mats[mat])
    if g is None:
        continue
    q = list(zip(vi, ui))
    tris[g].append((q[0], q[1], q[2]))
    if len(q) == 4:
        tris[g].append((q[0], q[2], q[3]))

# normales lissées sur le maillage indexé par position
used = sorted({c[0] for g in (0, 1) for t in tris[g] for c in t})
N = np.zeros_like(V)
for g in (tris[0], tris[1]):
    a = np.array([[c[0] for c in t] for t in g])
    fn = np.cross(V[a[:, 1]] - V[a[:, 0]], V[a[:, 2]] - V[a[:, 0]])
    for k in range(3):
        np.add.at(N, a[:, k], fn)
N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)

# poids de peau regroupés
si, sw = model["si"], model["sw"]
nb = len(SK)
W = np.zeros((len(V), nb))
for v in range(len(V)):
    for k in range(4):
        w = sw[v, k]
        if w > 0:
            W[v, mapped(bn[si[v, k]][:-8])] += w
W /= np.maximum(W.sum(1, keepdims=True), 1e-12)


fl=V[used,1].min(); f=np.array([[c[0] for c in t] for t in tris[0]])
np.save('b/Vdm.npy',V);np.savez('b/base.npz',eyeL=(jh('eye.L')-[0,fl,0])*.1,eyeLt=(jt('eye.L')-[0,fl,0])*.1,fl=fl,V=(V-[0,fl,0])*.1,F=f,W=W,names=names,H=np.array([(b['head']-[0,fl,0])*.1 for b in SK]),T=np.array([(b['tail']-[0,fl,0])*.1 for b in SK]))
