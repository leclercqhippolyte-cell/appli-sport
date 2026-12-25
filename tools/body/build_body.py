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

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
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
             "torso/torso-muscle-pectoral-incr": 0.5, "torso/torso-muscle-dorsi-incr": 0.4, "torso/torso-vshape-more": 0.3,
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
for race in ("african", "asian", "caucasian"):
    T[f"macrodetails/{race}-male-young"] = 1 / 3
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

# ---------- relief musculaire : normales accentuées ----------
# On compare chaque normale à une normale lissée sur quelques centimètres : l'écart (les reliefs des muscles)
# est amplifié, ce qui creuse visuellement les séparations sans déplacer la peau. Les sillons plus fins
# entre les muscles viennent d'une carte de normales (relief.py, plus bas).
fb = np.array([[c[0] for c in t] for t in tris[0]])
E = np.concatenate([fb[:, [0, 1]], fb[:, [1, 2]], fb[:, [2, 0]]])
E = np.concatenate([E, E[:, ::-1]])
deg = np.maximum(np.bincount(E[:, 0], minlength=len(V)), 1).astype(float)[:, None]


def nbr_mean(X):
    acc = np.zeros_like(X)
    np.add.at(acc, E[:, 0], X[E[:, 1]])
    return acc / deg


bodyv = np.zeros(len(V), bool)
bodyv[fb.ravel()] = True
# ni la tête ni les mains : seulement les muscles (transition douce selon les poids des os)
_hh = W[:, [i for i, n in enumerate(names) if n.startswith(("head", "neck", "hand.", "finger"))]].sum(1)
musc = 1 - np.clip((_hh - 0.25) / 0.5, 0, 1)
N0 = N.copy()  # normales d'origine : les zones musculaires s'en servent
if RELIEF > 0:
    Ns = N.copy()
    for _ in range(10):
        Ns = 0.5 * Ns + 0.5 * nbr_mean(Ns)
        Ns /= np.maximum(np.linalg.norm(Ns, axis=1, keepdims=True), 1e-12)
    Ne = N + RELIEF * musc[:, None] * (N - Ns)
    Ne /= np.maximum(np.linalg.norm(Ne, axis=1, keepdims=True), 1e-12)
    N = np.where(bodyv[:, None], Ne, N)


if os.environ.get("BODY_BASE"):  # corps complet (enveloppes de vêtements comprises) pour tools/body/accessoires.py
    _f = V[used, 1].min()
    np.savez(os.environ["BODY_BASE"], V=V, floor=_f, W=W, names=names, F=fb,
             H=np.array([(b["head"] - [0, _f, 0]) * 0.1 for b in SK]), T=np.array([(b["tail"] - [0, _f, 0]) * 0.1 for b in SK]))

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


import zones as ZM  # noqa: E402

ZONES = ZM.ZONES
# poids par groupe d'os (tronc, clavicule, bras, avant-bras, main, cuisse, jambe, pied, tête) pour chaque sommet
GSEL = dict(torso=lambda b: b == "pelvis" or b.startswith("spine"), clav=lambda b: b.startswith(("clavicle.", "shoulder.")),
            uarm=lambda b: b.startswith("upperarm."), farm=lambda b: b.startswith("forearm"), hand=lambda b: b.startswith(("hand.", "finger")),
            thigh=lambda b: b.startswith("thigh."), shin=lambda b: b.startswith("shin."), foot=lambda b: b.startswith(("foot.", "toes.")),
            head=lambda b: b.startswith(("neck", "head")))
GV = np.stack([W[:, [i for i, nme in enumerate(names) if f(nme)]].sum(1) for f in GSEL.values()], 1)
m_ = lambda a: np.array([float(a[0]) * 0.1, float(a[1] - floor) * 0.1, float(a[2]) * 0.1])
ZL = dict(shoulder=m_(L["sh"]), elbow=m_(jh("lowerarm01.L")), wrist=m_(jh("wrist.L")), hip=m_(L["hip"]), knee=m_(L["knee"]),
          ankle=m_(L["ankle"]))


def zones_at(pp_dm, nn, gg):  # positions en dm (repère MakeHuman) → zones
    nrm = nn / np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9)
    return ZM.zones((pp_dm - np.array([0, floor, 0])) * 0.1, nrm, {k: gg[:, i] for i, k in enumerate(GSEL)}, ZL)


# ---------- sommets dédoublés (position, uv) ----------
uvs = model["uvs"]
remap = {}
P, UV = [], []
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
eyev = set(c[0] for t in tris[1] for c in t)

# ---------- unités : mètres, sol à y = 0 ----------
S_ = 0.1
pos = (V[P] - np.array([0, floor, 0])) * S_
nor = N[P]
uv = np.array(UV)
# tangentes (direction des u croissants) et sens de la bitangente (v croissants) : repère de la carte de normales
tan = np.zeros((len(P), 3))
bit = np.zeros((len(P), 3))
_t = np.array(idx[0]).reshape(-1, 3)
_e1, _e2 = pos[_t[:, 1]] - pos[_t[:, 0]], pos[_t[:, 2]] - pos[_t[:, 0]]
_d1, _d2 = uv[_t[:, 1]] - uv[_t[:, 0]], uv[_t[:, 2]] - uv[_t[:, 0]]
_r = _d1[:, 0] * _d2[:, 1] - _d2[:, 0] * _d1[:, 1]
_r = np.where(np.abs(_r) < 1e-12, 0, 1 / np.where(np.abs(_r) < 1e-12, 1, _r))[:, None]
for k in range(3):
    np.add.at(tan, _t[:, k], (_e1 * _d2[:, 1:] - _e2 * _d1[:, 1:]) * _r)
    np.add.at(bit, _t[:, k], (_e2 * _d1[:, :1] - _e1 * _d2[:, :1]) * _r)
tan -= nor * (tan * nor).sum(1, keepdims=True)
tan /= np.maximum(np.linalg.norm(tan, axis=1, keepdims=True), 1e-12)
tw = np.where((np.cross(nor, tan) * bit).sum(1) < 0, -1.0, 1.0)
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

qtan = np.concatenate([np.round(tan * 127), tw[:, None] * 127], 1).astype(np.int8)
parts = [("pos", qpos), ("nor", qnor), ("tan", qtan), ("uv", quv), ("ji", j4), ("jw", w4), ("eye", eyecol), ("index", ind)]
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
waist_y = hip_y + 0.74  # juste sous le bord du short porté (accessoires.py)
hem_y = hip_y - 0.38 * (hip_y - knee_y)


def shorts(p):  # p : (n, 3) positions au repos
    y = p[:, 1]
    yy = np.where(np.abs(p[:, 0]) > 0, y, y)
    return (yy < waist_y + 0.03 * np.abs(p[:, 0])) & (yy > hem_y - 0.12 * np.clip((0.1 - p[:, 2]) / 0.6, 0, 1)) & (np.abs(p[:, 0]) < 2.4)


def browf(p, n):
    ex = L["eye"]
    dy = p[:, 1] - (ex[1] + 0.3 + 0.05 * (1 - (np.abs(p[:, 0]) - 0.32) ** 2 / 0.09))
    ax = np.abs(p[:, 0])
    return (np.abs(dy) < 0.055) & (ax > 0.1) & (ax < 0.62) & (n[:, 2] > 0.3)


body_tris = np.array([[remap[(c[0], c[1], 0)] for c in t] for t in tris[0]])
TX, TP, TN, TG, TJ, TS3, TT3, TW = [], [], [], [], [], [], [], []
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
    Jt = (V[P[tri]][1:] - V[P[tri]][0]).T * 0.1 @ np.linalg.inv((tuv[1:] - tuv[0]).T)  # dP/d(colonne, ligne), m/px
    pp = L3 @ V[P[tri]]
    nn = L3 @ N0[P[tri]]
    px = pts[ok].astype(int)
    inb = (px[:, 0] >= 0) & (px[:, 0] < TS) & (px[:, 1] >= 0) & (px[:, 1] < TS)
    px, pp, nn = px[inb], pp[inb], nn[inb]
    s = shorts(pp)
    paint[px[s, 1], px[s, 0]] = 1
    TX.append(px); TP.append(pp); TN.append(nn); TG.append(L3[inb] @ GV[P[tri]]); TJ.append(np.repeat(Jt[None], int(inb.sum()), 0))
    TS3.append(L3[inb] @ nor[tri]); TT3.append(L3[inb] @ tan[tri]); TW.append(np.full(int(inb.sum()), tw[tri[0]]))
    bw = browf(pp, nn)
    brow[px[bw, 1], px[bw, 0]] = 1

# ---------- zones musculaires : une zone par texel (contours calculés en 3D, indépendants du maillage) ----------
TX, TP, TN, TG, TJ, TS3, TT3, TW = (np.concatenate(a) for a in (TX, TP, TN, TG, TJ, TS3, TT3, TW))
ZT = zones_at(TP, TN, TG)
zid = np.zeros((TS, TS), np.uint8)
sho = np.zeros((TS, TS), np.uint8)
cov = np.zeros((TS, TS), bool)
zid[TX[:, 1], TX[:, 0]] = ZT
sho[TX[:, 1], TX[:, 0]] = shorts(TP)
cov[TX[:, 1], TX[:, 0]] = True
cov0 = cov.copy()  # texels de la peau (sans la marge)
# sillons entre les muscles (profondeur en mm par texel) et étirement de la texture (px/m)
import relief as RL  # noqa: E402

TPm = (TP - np.array([0, floor, 0])) * 0.1
TNn = TN / np.maximum(np.linalg.norm(TN, axis=1, keepdims=True), 1e-9)
# 4 échantillons par texel (à ±1/4 de pixel) : limites des zones mesurées plus finement
OFS = np.array([[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]])
PD = (TPm[:, None, :] + np.einsum("nij,kj->nki", TJ, OFS)).reshape(-1, 3)
ND, GD = np.repeat(TNn, 4, 0), np.repeat(TG, 4, 0)
ZD = ZM.zones(PD, ND, {k: GD[:, i] for i, k in enumerate(GSEL)}, ZL)
SD = shorts(PD / 0.1 + np.array([0, floor, 0]))
HG = RL.grooves(TPm, TNn, ZT, ZONES, ZL, shorts(TP), (PD, ND, ZD, SD)) * GROOVES if GROOVES > 0 else np.zeros(len(TP))
hg = np.zeros((TS, TS), np.float32)
hg[TX[:, 1], TX[:, 0]] = HG
for _ in range(6):  # marge autour des îlots UV, pour le filtrage dans le shader
    new = np.zeros_like(cov)
    for d in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        c2 = np.roll(cov, d, (0, 1))
        take = ~cov & ~new & c2
        zid[take] = np.roll(zid, d, (0, 1))[take]
        sho[take] = np.roll(sho, d, (0, 1))[take]
        hg[take] = np.roll(hg, d, (0, 1))[take]
        new |= take
    cov |= new
zimg = np.zeros((TS, TS, 3), np.uint8)
zimg[..., 0] = zid * 10
zimg[..., 1] = sho * 255
Image.fromarray(zimg).save(os.path.join(OUT, "zones.png"), optimize=True)

# carte de normales des sillons : pente de la profondeur calculée en 3D (moindres carrés sur les texels voisins,
# coutures comprises), exprimée dans le repère tangent des sommets (tangente, bitangente, normale) que three.js
# interpole : la carte reste continue d'un triangle à l'autre et d'un îlot de texture à l'autre.
from scipy.spatial import cKDTree  # noqa: E402

nrm = np.zeros((TS, TS, 3), np.float32)
nrm[..., 2] = 1
act = np.flatnonzero(HG > 1e-3)
if len(act):
    dd, ii = cKDTree(TPm).query(TPm[act], k=16, distance_upper_bound=0.006)
    ok = np.isfinite(dd)
    ii = np.where(ok, ii, 0)
    n0 = TNn[act]
    ok &= (TNn[ii] * n0[:, None]).sum(-1) > 0.7
    e1 = np.cross(n0, np.where(np.abs(n0[:, 1:2]) < 0.9, [[0, 1, 0]], [[1, 0, 0]]))
    e1 /= np.linalg.norm(e1, axis=1, keepdims=True)
    e2 = np.cross(n0, e1)
    dp = TPm[ii] - TPm[act][:, None]
    Am = np.stack([(dp * e1[:, None]).sum(-1), (dp * e2[:, None]).sum(-1)], -1)  # (m, k, 2) en m
    wt = ok * np.exp(-(np.where(ok, dd, 1) / 0.004) ** 2)
    bm_ = (HG[ii] - HG[act][:, None]) * ok
    AtA = np.einsum("mk,mki,mkj->mij", wt, Am, Am) + 1e-9 * np.eye(2)
    Atb = np.einsum("mk,mki,mk->mi", wt, Am, bm_)
    cf = np.linalg.solve(AtA, Atb[..., None])[..., 0] / 1000  # pente de la profondeur (sans unité)
    gH = cf[:, :1] * e1 + cf[:, 1:] * e2  # gradient 3D de la profondeur ; la surface descend dans ce sens inverse
    ns = TS3[act] / np.maximum(np.linalg.norm(TS3[act], axis=1, keepdims=True), 1e-9)
    tt = TT3[act] - ns * (TT3[act] * ns).sum(1, keepdims=True)
    tt /= np.maximum(np.linalg.norm(tt, axis=1, keepdims=True), 1e-9)
    bb = np.cross(ns, tt) * TW[act][:, None]
    # hauteur h = -profondeur : n = N - grad h = N + grad H → composantes (grad H · T, grad H · B, 1)
    mv = np.stack([(gH * tt).sum(1), (gH * bb).sum(1), np.ones(len(act))], 1)
    nrm[TX[act, 1], TX[act, 0]] = mv / np.linalg.norm(mv, axis=1, keepdims=True)
got = cov0.copy()
for _ in range(6):
    new = np.zeros_like(got)
    for d in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        take = ~got & ~new & np.roll(got, d, (0, 1))
        nrm[take] = np.roll(nrm, d, (0, 1))[take]
        new |= take
    got |= new
Image.fromarray(np.round(nrm * 127.5 + 127.5).astype(np.uint8)).save(os.path.join(OUT, "normal.png"), optimize=True)
if len(sys.argv) > 3:  # échantillons de peau pour la mise au point des zones (tools/body/zones_vue.py)
    np.savez_compressed(sys.argv[3], P=(TP - np.array([0, floor, 0])) * 0.1, N=TN, G=TG, groups=list(GSEL),
                        ZL=json.dumps({k: (v.tolist() if hasattr(v, "tolist") else v) for k, v in ZL.items()}))

pm = np.asarray(Image.fromarray((paint * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32)[..., None] / 255
bm = np.asarray(Image.fromarray((brow * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6))).astype(np.float32)[..., None] / 255
lum = A.mean(2, keepdims=True) / 200
short_col = np.array([46, 52, 64], np.float32) * (0.75 + 0.25 * lum)
A = A * (1 - AO * np.clip(hg / 5, 0, 1) ** 0.8)[..., None]  # ombre au fond des sillons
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
print("texels par zone", {ZONES[k - 1]: int((ZT == k).sum()) for k in range(1, len(ZONES) + 1)})
print("zones.png", os.path.getsize(os.path.join(OUT, "zones.png")), "octets")
