"""Construit le personnage 3D de l'appli à partir des actifs MakeHuman (CC0 depuis 2020).

Usage : python3 -I tools/body/build_body.py <dossier du paquet makehuman-data> <dossier de sortie>
Sortie : body.bin (géométrie quantifiée), body.json (squelette, repères, plages), skin.jpg (peau + short peint).
"""
import json
import math
import os
import struct
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mhload  # noqa: E402

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
model = mhload.load_model(os.path.join(SRC, "public/data/models/human_full_size.json"))
get, keys = mhload.load_targets(os.path.join(SRC, "src/json/targets/target-list.json"),
                                os.path.join(SRC, "public/data/targets/targets.bin"), len(model["V"]))

# ---------- morphologie : homme jeune, athlétique ----------
MUSCLE, WEIGHT, HEIGHT, PROP = 0.72, 0.44, 0.56, 1.0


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
for race in ("african", "asian", "caucasian"):
    T[f"macrodetails/{race}-male-young"] = 1 / 3
EXTRA = {"stomach/stomach-pregnant-decr": 0.35}
for k, w in EXTRA.items():
    if any(x.endswith(k + ".target") for x in keys):
        T[k if "/" in k else k] = w

V = model["V"].copy()
for k, w in T.items():
    V += w * get(k)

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

# ---------- cheveux courts (accessoire MakeHuman « short02 », ajusté sur le corps morphé) ----------
HAIR = os.path.join(SRC, "public/data/proxies/hair/short02/short02.json")
hp = mhload.load_proxy(HAIR)
HP = (hp["w"][:, :, None] * V[hp["ref"]]).sum(1) + hp["off"]
nv0, nu0 = len(V), len(model["uvs"])
for vi, mat, ui in hp["faces"]:
    q = [(v + nv0, u + nu0) for v, u in zip(vi, ui)]
    tris[2].append((q[0], q[1], q[2]))
    if len(q) == 4:
        tris[2].append((q[0], q[2], q[3]))
W = np.vstack([W, (hp["w"][:, :, None] * W[hp["ref"]]).sum(1)])
V = np.vstack([V, HP])
NH = np.zeros_like(HP)
a = np.array([[c[0] - nv0 for c in t] for t in tris[2]])
fn = np.cross(HP[a[:, 1]] - HP[a[:, 0]], HP[a[:, 2]] - HP[a[:, 0]])
for k in range(3):
    np.add.at(NH, a[:, k], fn)
NH /= np.maximum(np.linalg.norm(NH, axis=1, keepdims=True), 1e-12)
N = np.vstack([N, NH])
model["uvs"] = np.vstack([model["uvs"], hp["uvs"]])

# ---------- repères (dm, repère MakeHuman : x = gauche du sujet, y = haut, z = avant) ----------
floor = V[used, 1].min()
L = dict(
    floor=floor, top=V[used, 1].max(),
    neck=jh("neck01")[1], clav=jh("clavicle.L")[1], sh=jh("upperarm01.L"), elbow=jh("lowerarm01.L"),
    nip=jt("breast.L"), hip=jh("upperleg01.L"), knee=jh("lowerleg01.L"), ankle=jh("foot.L"),
    eye=(jh("eye.L") + jt("eye.L")) / 2,
)
nav_y = jh("spine03")[1]


def seg_t(p, a, b):
    d = b - a
    return float(np.clip(np.dot(p - a, d) / np.dot(d, d), -0.5, 1.5))


ZONES = ["pec-haut", "pec-mil", "pec-bas", "dos-larg", "dos-ep", "lomb", "traps", "delt-ant", "delt-lat", "delt-post",
         "biceps", "avbras", "tri-lat", "tri-long", "quads", "ischios", "fess", "fess-moy", "adduct", "mollets",
         "abdo-haut", "abdo-bas", "oblic"]
ZI = {z: i + 1 for i, z in enumerate(ZONES)}  # 0 = aucune zone


def group_of(v):
    w = W[v]
    def s(prefixes): return sum(w[bidx[n]] for n in names if any(n.startswith(p) for p in prefixes))
    return dict(arm=s(["shoulder.", "upperarm."]), fore=s(["forearm"]), hand=s(["hand.", "finger"]),
                thigh=s(["thigh."]), shin=s(["shin."]), foot=s(["foot.", "toes."]),
                head=s(["neck", "head"]), clav=s(["clavicle."]))


def zone(v):
    p, n = V[v], N[v]
    x, y, z = p
    side = 1 if x >= 0 else -1
    S = "L" if side > 0 else "R"
    ax = abs(x)
    nx = n[0] * side  # > 0 : vers l'extérieur
    g = group_of(v)
    if g["hand"] > 0.5 or g["foot"] > 0.5 or g["head"] > 0.6:
        return 0
    if g["fore"] > 0.5:
        t = seg_t(p, jh("lowerarm01." + S), jt("lowerarm02." + S))
        return ZI["avbras"] if t < 0.8 else 0
    if g["arm"] > 0.45:
        a, b = jh("upperarm01." + S), jt("upperarm02." + S)
        t = seg_t(p, a, b)
        if t < 0.38 or (y > L["sh"][1] - 0.25 and t < 0.5):
            if n[2] > 0.38:
                return ZI["delt-ant"]
            if n[2] < -0.38:
                return ZI["delt-post"]
            return ZI["delt-lat"]
        if n[2] > 0.25 and t < 0.93:
            return ZI["biceps"]
        if n[2] < -0.15 and t < 0.97:
            return ZI["tri-long"] if nx < 0.15 else ZI["tri-lat"]
        if t > 0.6 and nx > 0.3:
            return ZI["avbras"]
        return ZI["tri-lat"] if n[2] < 0.1 else ZI["biceps"]
    if g["shin"] > 0.5:
        t = seg_t(p, jh("lowerleg01." + S), jt("lowerleg02." + S))
        return ZI["mollets"] if (n[2] < -0.05 and t < 0.72) else 0
    if g["thigh"] > 0.5 and y < L["hip"][1] - 0.6:
        t = seg_t(p, jh("upperleg01." + S), jt("upperleg02." + S))
        if nx < -0.45 and t < 0.7:
            return ZI["adduct"]
        if n[2] < -0.25:
            return ZI["ischios"] if t > 0.22 else ZI["fess"]
        return ZI["quads"] if 0.12 < t < 0.97 else 0
    # tronc
    if y < L["hip"][1] + 0.55 and n[2] < -0.1 and y > L["hip"][1] - 1.5:
        return ZI["fess"]
    if L["hip"][1] < y < L["hip"][1] + 1.0 and nx > 0.55 and n[2] < 0.25:
        return ZI["fess-moy"]
    if n[2] > 0.25:  # face avant
        top = L["clav"] - 0.05
        if L["nip"][1] - 0.55 < y < top and ax < L["sh"][0] - 0.15 and ax > 0.06:
            if y > L["nip"][1] + 0.62:
                return ZI["pec-haut"]
            if y > L["nip"][1] - 0.02:
                return ZI["pec-mil"]
            return ZI["pec-bas"]
        if L["hip"][1] - 0.2 < y < L["nip"][1] - 0.6:
            if ax < 0.72:
                return ZI["abdo-haut"] if y > nav_y else ZI["abdo-bas"]
            return ZI["oblic"]
        return 0
    if n[2] < -0.25:  # face arrière
        if y > L["sh"][1] - 0.45 and ax < L["sh"][0] - 0.2:
            return ZI["traps"]
        if y > L["nip"][1] - 0.4 and ax < 0.95:
            return ZI["dos-ep"]
        if L["hip"][1] + 0.4 < y < nav_y + 0.35 and ax < 0.8:
            return ZI["lomb"]
        if nav_y - 0.3 < y < L["sh"][1] - 0.5:
            return ZI["dos-larg"]
        return 0
    # côtés
    if nav_y - 0.2 < y < L["sh"][1] - 0.7 and n[2] < 0.1:
        return ZI["dos-larg"]
    if L["hip"][1] + 0.3 < y < L["nip"][1] - 0.7:
        return ZI["oblic"]
    if y > L["clav"] - 0.2 and n[1] > 0.3:
        return ZI["traps"]
    return 0


# ---------- sommets dédoublés (position, uv) ----------
uvs = model["uvs"]
remap = {}
P, NN, UV, ZN, GI = [], [], [], [], []
idx = {0: [], 1: [], 2: []}
for g in (0, 1, 2):
    for t in tris[g]:
        for (v, u) in t:
            key = (v, u, g)
            if key not in remap:
                remap[key] = len(P)
                P.append(v)
                UV.append(uvs[u])
            idx[g].append(remap[key])
P = np.array(P)
zcache = {}
Z = np.array([zcache.setdefault(v, zone(v) if v < nv0 else 0) for v in P], dtype=np.uint8)
eyev = set(c[0] for t in tris[1] for c in t)
Z[[i for i, v in enumerate(P) if v in eyev]] = 0

# ---------- unités : mètres, sol à y = 0 ----------
S_ = 0.1
pos = (V[P] - np.array([0, floor, 0])) * S_
nor = N[P]
uv = np.array(UV)
w4 = np.zeros((len(P), 4), dtype=np.uint8)
j4 = np.zeros((len(P), 4), dtype=np.uint8)
for i, v in enumerate(P):
    o = np.argsort(-W[v])[:4]
    ww = W[v][o]
    ww = ww / ww.sum()
    q = np.round(ww * 255).astype(int)
    q[0] += 255 - q.sum()
    j4[i] = o
    w4[i] = q

# œil : couleur par sommet (blanc, iris, pupille) — direction vers l'avant de chaque œil
eyecol = np.zeros((len(P), 3), dtype=np.uint8)
for i, v in enumerate(P):
    if v not in eyev:
        continue
    S = "L" if V[v, 0] > 0 else "R"
    c, f = jh("eye." + S), jt("eye." + S) - jh("eye." + S)
    f = f / np.linalg.norm(f)
    d = V[v] - c
    d = d / np.linalg.norm(d)
    cs = float(np.dot(d, f))
    eyecol[i] = (20, 16, 14) if cs > 0.975 else (92, 62, 40) if cs > 0.9 else (236, 232, 228)

bbmin, bbmax = pos.min(0), pos.max(0)
qpos = np.round((pos - bbmin) / (bbmax - bbmin) * 65535).astype(np.uint16)
qnor = np.round(nor * 127).astype(np.int8)
quv = np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16)
ind = np.array(idx[0] + idx[1] + idx[2], dtype=np.uint16)
assert len(P) < 65536

parts = [("pos", qpos), ("nor", qnor), ("uv", quv), ("ji", j4), ("jw", w4), ("zone", Z), ("eye", eyecol), ("index", ind)]
off, layout, blob = 0, {}, b""
for k, arr in parts:
    b = arr.tobytes()
    pad = (-len(blob)) % 4
    blob += b"\0" * pad
    layout[k] = [len(blob), len(b)]
    blob += b
open(os.path.join(OUT, "body.bin"), "wb").write(blob)

m = lambda a: [round(float(x) * S_, 5) for x in a]
mh = lambda a: [round(float(a[0]) * S_, 5), round(float(a[1] - floor) * S_, 5), round(float(a[2]) * S_, 5)]
bones = [dict(n=b["name"], p=(bidx[b["parent"]] if b["parent"] else -1), h=mh(b["head"]), t=mh(b["tail"])) for b in SK]
lm = dict(eye=mh(L["eye"]), nip=mh(L["nip"]), navel=mh(jh("spine03")), clav=mh(jh("clavicle.L")),
          shoulder=mh(L["sh"]), hip=mh(L["hip"]), knee=mh(L["knee"]), ankle=mh(L["ankle"]),
          chin=mh(jt("jaw")), top=round(float(L["top"] - floor) * S_, 4))
head = dict(version=1, verts=int(len(P)), groups=[[0, len(idx[0])], [len(idx[0]), len(idx[1])], [len(idx[0]) + len(idx[1]), len(idx[2])]], bbox=[m(bbmin / S_), m(bbmax / S_)],
            layout=layout, bones=bones, zones=ZONES, landmarks=lm,
            credit="Personnage dérivé de MakeHuman (makehumancommunity.org), actifs CC0.")
json.dump(head, open(os.path.join(OUT, "body.json"), "w"), ensure_ascii=False, separators=(",", ":"))

# ---------- texture : peau + short peint (cuisson par position) ----------
from PIL import Image, ImageFilter  # noqa: E402

tex = Image.open(os.path.join(SRC, "public/data/skins/young_caucasian_male/textures/young_lightskinned_male_diffuse.png")).convert("RGB")
TS = 1024
tex = tex.resize((TS, TS), Image.LANCZOS)
A = np.asarray(tex).astype(np.float32)
paint = np.zeros((TS, TS), np.float32)
brow = np.zeros((TS, TS), np.float32)
hip_y, knee_y = L["hip"][1], L["knee"][1]
waist_y = hip_y + 0.62
hem_y = hip_y - 0.38 * (hip_y - knee_y)


def shorts(p):  # p : (n, 3) positions au repos
    y = p[:, 1]
    yy = np.where(np.abs(p[:, 0]) > 0, y, y)
    return (yy < waist_y + 0.03 * np.abs(p[:, 0])) & (yy > hem_y - 0.12 * (p[:, 2] < 0)) & (np.abs(p[:, 0]) < 2.4)


def browf(p, n):
    ex = L["eye"]
    dy = p[:, 1] - (ex[1] + 0.3 + 0.05 * (1 - (np.abs(p[:, 0]) - 0.32) ** 2 / 0.09))
    ax = np.abs(p[:, 0])
    return (np.abs(dy) < 0.055) & (ax > 0.1) & (ax < 0.62) & (n[:, 2] > 0.3)


body_tris = np.array([[remap[(c[0], c[1], 0)] for c in t] for t in tris[0]])
for tri in body_tris:
    tuv = uv[tri] * [TS, TS]
    tuv[:, 1] = TS - tuv[:, 1]
    x0, y0 = np.floor(tuv.min(0)).astype(int)
    x1, y1 = np.ceil(tuv.max(0)).astype(int)
    if x1 - x0 > 200 or y1 - y0 > 200:
        continue
    xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
    pts = np.stack([xs.ravel(), ys.ravel()], 1)
    a, b, c = tuv
    den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if abs(den) < 1e-9:
        continue
    l1 = ((b[1] - c[1]) * (pts[:, 0] - c[0]) + (c[0] - b[0]) * (pts[:, 1] - c[1])) / den
    l2 = ((c[1] - a[1]) * (pts[:, 0] - c[0]) + (a[0] - c[0]) * (pts[:, 1] - c[1])) / den
    l3 = 1 - l1 - l2
    e = -0.02
    ok = (l1 >= e) & (l2 >= e) & (l3 >= e)
    if not ok.any():
        continue
    L3 = np.stack([l1, l2, l3], 1)[ok]
    pp = L3 @ V[P[tri]]
    nn = L3 @ N[P[tri]]
    px = pts[ok].astype(int)
    inb = (px[:, 0] >= 0) & (px[:, 0] < TS) & (px[:, 1] >= 0) & (px[:, 1] < TS)
    px, pp, nn = px[inb], pp[inb], nn[inb]
    s = shorts(pp)
    paint[px[s, 1], px[s, 0]] = 1
    bw = browf(pp, nn)
    brow[px[bw, 1], px[bw, 0]] = 1

pm = np.asarray(Image.fromarray((paint * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32)[..., None] / 255
bm = np.asarray(Image.fromarray((brow * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6))).astype(np.float32)[..., None] / 255
lum = A.mean(2, keepdims=True) / 200
short_col = np.array([46, 52, 64], np.float32) * (0.75 + 0.25 * lum)
A = A * (1 - pm) + short_col * pm
A = A * (1 - 0.75 * bm) + np.array([58, 42, 32], np.float32) * 0.75 * bm
Image.fromarray(np.clip(A, 0, 255).astype(np.uint8)).save(os.path.join(OUT, "skin.jpg"), quality=86, optimize=True)

# texture des cheveux (RVBA, découpe par transparence), assombrie en châtain foncé
ht = Image.open(os.path.join(os.path.dirname(HAIR), "textures/short02_diffuse.png")).convert("RGBA").resize((256, 256), Image.LANCZOS)
H_ = np.asarray(ht).astype(np.float32)
H_[..., :3] *= 0.78
Image.fromarray(np.clip(H_, 0, 255).astype(np.uint8)).save(os.path.join(OUT, "hair.png"), optimize=True)

print("sommets", len(P), "triangles", len(ind) // 3, "os", nb, "taille bin", len(blob))
print("hauteur (m)", round(float(L["top"] - floor) * S_, 3))
from collections import Counter  # noqa: E402
print("zones", {ZONES[k - 1]: c for k, c in sorted(Counter(Z.tolist()).items()) if k})
