"""Range le personnage, les 130 exercices et l'éclairage dans les ressources de l'appli Android.

    python android/outils/emballe.py <dossier de releve.cjs> [cmgen] [ressources]

- <dossier de releve.cjs> : un fichier JSON par exercice ;
- [cmgen] : outil de Filament, seulement pour refaire l'éclairage et les grains (sinon « - » : ils sont gardés).
Tous les fichiers binaires sont en petit-boutiste. corps.json et exos/<id>.json décrivent leur contenu. Demande numpy, scipy et Pillow.
"""
import base64
import glob
import json
import os
import struct
import subprocess
import sys
import tempfile
import zlib

import numpy as np
from PIL import Image
from scipy.spatial import ConvexHull

ICI = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(ICI, "..", "..", "3d")
POSES, CMGEN = sys.argv[1], (sys.argv + ["-"])[2]
OUT = sys.argv[3] if len(sys.argv) > 3 else os.path.join(ICI, "..", "app", "src", "main", "assets", "3d")
os.makedirs(OUT, exist_ok=True)
ecrit = lambda nom, b: open(os.path.join(OUT, nom), "wb").write(b)  # noqa: E731
unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)  # noqa: E731
scene = {}


def quaternions(n, t, w):
    """Repère (tangente, bitangente, normale) en quaternion, w négatif si le repère est retourné (convention de Filament)."""
    n = unit(n)
    t = unit(t - n * (t * n).sum(1, keepdims=True))
    b = np.cross(n, t)
    m00, m10, m20 = t.T
    m01, m11, m21 = b.T
    m02, m12, m22 = n.T
    q = np.stack([np.sqrt(np.maximum(0, 1 + m00 - m11 - m22)), np.sqrt(np.maximum(0, 1 - m00 + m11 - m22)),
                  np.sqrt(np.maximum(0, 1 - m00 - m11 + m22)), np.sqrt(np.maximum(0, 1 + m00 + m11 + m22))], 1) / 2
    # signes relatifs, à partir de la plus grande composante
    g = q.argmax(1)
    S = np.array([[m00 * 0 + 1, m01 + m10, m02 + m20, m21 - m12], [m01 + m10, m00 * 0 + 1, m12 + m21, m02 - m20],
                  [m02 + m20, m12 + m21, m00 * 0 + 1, m10 - m01], [m21 - m12, m02 - m20, m10 - m01, m00 * 0 + 1]])
    q *= np.where(S[g, :, np.arange(len(g))] < 0, -1, 1)
    q = unit(q)
    q = np.where(q[:, 3:] < 0, -q, q)
    q[:, 3] = np.maximum(q[:, 3], 1 / 32767)  # w ne doit pas être nul : son signe porte le sens
    q = np.where(w[:, None] < 0, -q, q)
    return np.round(q * 32767).astype("<i2")


def entrelace(*cols):
    return np.concatenate([np.ascontiguousarray(c).view(np.uint8).reshape(len(c), -1) for c in cols], 1).tobytes()


# ---------- personnage : maillage du web, affiné une fois (silhouette et visage plus lisses) ----------
J = json.load(open(os.path.join(WEB, "body.json")))
buf = open(os.path.join(WEB, "body.bin"), "rb").read()
L, n = J["layout"], J["verts"]
lit = lambda k, t, d: np.frombuffer(buf, t, n * d, L[k][0]).reshape(n, d).astype(np.float64)  # noqa: E731
b0, b1 = np.array(J["bbox"])
pos = b0 + (b1 - b0) * lit("pos", "<u2", 3) / 65535
nor, tan, uv = unit(lit("nor", "i1", 3)), lit("tan", "i1", 4) / 127, lit("uv", "<u2", 2) / 65535
ji, jw, oeil = lit("ji", "u1", 4).astype(int), lit("jw", "u1", 4) / 255, lit("eye", "u1", 3) / 255
W = np.zeros((n, len(J["bones"])))
np.add.at(W, (np.arange(n)[:, None], ji), jw)
idx = np.frombuffer(buf, "<u2", L["index"][1] // 2, L["index"][0]).astype(np.int64)


def affine(tri):
    """Coupe chaque triangle en quatre ; les nouveaux sommets suivent la courbure donnée par les normales (Phong)."""
    global pos, nor, tan, uv, W, oeil
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])
    u, inv = np.unique(np.sort(e, 1), axis=0, return_inverse=True)
    a, b = u.T
    m = (pos[a] + pos[b]) / 2
    pa = m - nor[a] * ((m - pos[a]) * nor[a]).sum(1, keepdims=True)
    pb = m - nor[b] * ((m - pos[b]) * nor[b]).sum(1, keepdims=True)
    doux = ((nor[a] * nor[b]).sum(1, keepdims=True) > 0.3) * 0.6
    N0 = len(pos)
    pos = np.r_[pos, m + ((pa + pb) / 2 - m) * doux]
    nor = np.r_[nor, unit(nor[a] + nor[b])]
    tan = np.r_[tan, np.c_[unit(tan[a, :3] + tan[b, :3] + 1e-6), tan[a, 3:]]]
    uv, W, oeil = (np.r_[x, (x[a] + x[b]) / 2] for x in (uv, W, oeil))
    k = N0 + inv.reshape(3, -1).T
    return np.concatenate([np.c_[tri[:, 0], k[:, 0], k[:, 2]], np.c_[k[:, 0], tri[:, 1], k[:, 1]],
                           np.c_[k[:, 2], k[:, 1], tri[:, 2]], np.c_[k[:, 0], k[:, 1], k[:, 2]]])


groupes, I = [], []
for g, (s, c) in enumerate(J["groups"]):
    t = idx[s:s + c].reshape(-1, 3)
    if g < 2:  # peau et yeux ; les mèches de cheveux restent plates
        t = affine(t)
    groupes.append([sum(map(len, I)), t.size])
    I.append(t.ravel())
# seulement les sommets dessinés : la peau cachée par les vêtements est laissée de côté
gardes, tous = np.unique(np.concatenate(I), return_inverse=True)
pos, nor, tan, uv, W, oeil = (x[gardes] for x in (pos, nor, tan, uv, W, oeil))
couleur = np.c_[np.round(oeil * 255), np.full(len(pos), 255)]


def sommets(pos, nor, tan, uv, W, couleur):
    o4 = np.argsort(-W, 1, kind="stable")[:, :4]
    w4 = np.take_along_axis(W, o4, 1)
    w4 = np.round(w4 / w4.sum(1, keepdims=True) * 255).astype(int)
    w4[:, 0] += 255 - w4.sum(1)
    return entrelace(pos.astype("<f4"), quaternions(nor, tan[:, :3], tan[:, 3]), np.round(np.clip(uv, 0, 1) * 65535).astype("<u2"),
                     o4.astype("u1"), w4.astype("u1"), couleur.astype("u1"))


corps = sommets(pos, nor, tan, uv, W, couleur)

# ---------- tenue (3d/accessoires.*) : même squelette, rangée à la suite ----------
A = json.load(open(os.path.join(WEB, "accessoires.json")))
abuf = open(os.path.join(WEB, "accessoires.bin"), "rb").read()
na = A["verts"]
lis = lambda k, t, d: np.frombuffer(abuf, t, na * d, A["layout"][k][0]).reshape(na, d).astype(np.float64)  # noqa: E731
a0, a1 = np.array(A["bbox"])
Wa = np.zeros((na, len(J["bones"])))
np.add.at(Wa, (np.arange(na)[:, None], lis("ji", "u1", 4).astype(int)), lis("jw", "u1", 4) / 255)
tenue = sommets(a0 + (a1 - a0) * lis("pos", "<u2", 3) / 65535, unit(lis("nor", "i1", 3)), lis("tan", "i1", 4) / 127, lis("uv", "<u2", 2) / 65535, Wa, np.full((na, 4), 255))
ia = np.frombuffer(abuf, "<u2", A["layout"]["index"][1] // 2, A["layout"]["index"][0]).astype(np.int64)
ecrit("corps.vtx", corps + tenue)
ecrit("corps.idx", np.r_[tous.ravel(), ia + len(pos)].astype("<u4").tobytes())
scene["corps"] = {"sommets": len(pos) + na, "indices": len(tous.ravel()) + len(ia), "groupes": groupes, "os": len(J["bones"]),
                  "tenue": {g["nom"]: [g["debut"] + len(tous.ravel()), g["nombre"]] for g in A["groupes"]}}
print("personnage", len(pos), "+", na, "sommets", (len(tous.ravel()) + len(ia)) // 3, "triangles")
for f in ("skin.jpg", "hair.png", "zones.png", "normal.png", "accessoires.webp", "accessoires-zones.png"):
    ecrit(f, open(os.path.join(WEB, f), "rb").read())

# ---------- exercices : place des os et des pièces, matériel dessiné par le code, cadrage, données techniques ----------
b64 = lambda t, d: np.frombuffer(base64.b64decode(t), d)  # noqa: E731
deux = lambda a: (a & 255).astype(np.uint8).tobytes() + (a >> 8 & 255).astype(np.uint8).tobytes()  # noqa: E731
zig = lambda a: np.where(a < 0, -2 * a - 1, 2 * a)  # noqa: E731
suite16 = lambda a: deux(zig(np.diff(a.astype(np.int64), prepend=0)))  # noqa: E731
mm = lambda l: None if l is None else [round(x * 1000) for x in l]  # noqa: E731


def geometrie(lots):
    """Même codage que les machines (exporte() de tools/machines/atelier.py) : relu par le même code dans l'appli."""
    P = [b64(l["P"], "<f4").reshape(-1, 3).astype(np.float64) for l in lots]
    b0, b1 = np.min([p.min(0) for p in P], 0), np.max([p.max(0) for p in P], 0)
    b1 = np.maximum(b1, b0 + 1e-3)
    IND, SOM, groupes = [], [], []
    for l, p in zip(lots, P):
        ix = b64(l["I"], "<u4").astype(np.int64)
        rec = np.c_[np.round((p - b0) / (b1 - b0) * 16383), np.round(b64(l["N"], "<f4").reshape(-1, 3) * 127), b64(l["C"], "u1"), np.zeros((len(p), 2))].astype(np.int32)[ix]
        _, prem, inv = np.unique(rec, axis=0, return_index=True, return_inverse=True)
        ordre = np.argsort(prem)
        rang = np.empty_like(ordre)
        rang[ordre] = np.arange(len(ordre))
        ind = rang[inv.ravel()]
        assert len(ordre) < 65536
        IND.append(np.r_[0, np.maximum.accumulate(ind)[:-1] + 1] - ind)
        SOM.append(rec[prem[ordre]])
        groupes.append([f"lot{len(groupes)}", len(ordre), len(ind)])
    som, brut = np.concatenate(SOM), deux(np.concatenate(IND))
    for k in range(9):
        brut += suite16(som[:, k]) if k in (0, 1, 2, 7, 8) else (np.diff(som[:, k], prepend=0) & 255).astype(np.uint8).tobytes()
    return brut, [b0.round(5).tolist(), b1.round(5).tolist()], groupes


os.makedirs(os.path.join(OUT, "exos"), exist_ok=True)
total = 0
for f in sorted(glob.glob(os.path.join(POSES, "*.json"))):
    D = json.load(open(f, encoding="utf-8"))
    n = D["n"]
    Q = b64(D["os"], "<f4").reshape(n, -1, 7).copy()
    for i in range(1, n):  # même hémisphère d'une pose à l'autre, pour l'interpolation
        s = (Q[i, :, :4] * Q[i - 1, :, :4]).sum(-1) < 0
        Q[i, s, :4] *= -1
    assert np.abs(Q[..., 4:]).max() < 4, D["id"]
    E = np.round(Q * ([32767] * 4 + [8191] * 3)).astype(np.int32)
    blocs = [suite16(E.transpose(1, 2, 0).ravel())]  # suite des poses, os par os
    M = np.concatenate([b64(l["M"], "<f4") for l in D["lots"] if l["M"]] or [np.zeros(0, "<f4")])
    propres = [l for l in D["lots"] if "P" in l]
    lots, at = [], 0
    for l in D["lots"]:
        m = len(b64(l["M"], "<f4")) // 12 if l["M"] else 0
        lots.append({**({"machine": l["machine"], "groupe": l["groupe"]} if "machine" in l else {"groupe": f"lot{propres.index(l)}"}),
                     "ombre": l["ombre"], "fondu": l["fondu"], "places": m, "debut": at})
        at += m
    blocs.append(M.astype("<f4").tobytes())
    geo = None
    if propres:
        g, bbox, groupes = geometrie(propres)
        blocs.append(g)
        geo = {"bbox": bbox, "groupes": groupes}
    P = np.unique(b64(D["nuage"], "<f4").reshape(-1, 3).round(3), axis=0).astype(np.float64)
    P = P[ConvexHull(P, qhull_options="QJ").vertices]
    for m in D["mesures"]:  # les textes qui ne changent pas ne sont écrits qu'une fois
        for e in m["etapes"]:
            for k in ("traits", "pointilles", "arcs", "fleches"):
                e[k] = [mm(x) for x in e[k]]
            for k in ("plan", "en", "bouts", "pointe", "hanche"):
                e[k] = mm(e[k])
            for k in [k for k, v in e.items() if v is None or v == []]:
                del e[k]
    J = {"n": n, "alterne": D["alterne"], "tailles": [len(b) for b in blocs], "lots": lots, "geo": geo, "palette": D["palette"], "nuage": [mm(p) for p in P],
         "buste": D["buste"], "cibles": D["cibles"], "secondaires": D["secondaires"], "vues": D["vues"], "vue": D["vue"], "allonge": D["allonge"], "ceinture": D["ceinture"],
         "machines": D["machines"], "sols": D["sols"], "legende": D["legende"], "mesures": D["mesures"]}
    ecrit(f"exos/{D['id']}.bin", b"".join(blocs))
    t = json.dumps(J, ensure_ascii=False, separators=(",", ":")).encode()
    ecrit(f"exos/{D['id']}.json", t)
    total += len(zlib.compress(t)) + len(zlib.compress(b"".join(blocs)))
print("exercices", total // 1024, "Ko compressés")

if CMGEN == "-":
    json.dump(scene, open(os.path.join(OUT, "corps.json"), "w"), separators=(",", ":"))
    sys.exit()

# ---------- grains (cartes de normales qui se répètent) : similicuir et pores de la peau, toile du short ----------
def carte(h, force):
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * force, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * force
    return np.round(unit(np.stack([-dx, dy, np.ones_like(h)], -1)) * 127.5 + 127.5).astype("u1")


def cellules(px, nb, graine):
    """Distance aux deux points les plus proches (carreau répétable) : plis entre les grains du cuir."""
    r = np.random.default_rng(graine)
    k = int(nb ** 0.5)
    gx, gy = np.meshgrid(np.arange(k), np.arange(k))
    pts = (np.stack([gx, gy], -1).reshape(-1, 2) + r.uniform(0.05, 0.95, (k * k, 2))) / k
    pts = np.concatenate([pts + [a, b] for a in (-1, 0, 1) for b in (-1, 0, 1)])
    y, x = np.mgrid[0:px, 0:px] / px
    from scipy.spatial import cKDTree
    d, _ = cKDTree(pts).query(np.stack([x, y], -1).reshape(-1, 2), k=2)
    return ((d[:, 1] - d[:, 0]) * k).reshape(px, px)


cuir = np.clip(cellules(512, 1600, 1) / 0.35, 0, 1) ** 0.7
pores = np.clip(cellules(512, 3600, 2) / 0.45, 0, 1) ** 0.5
Image.fromarray(carte(cuir, 1.1)).save(os.path.join(OUT, "grain-cuir.png"))
Image.fromarray(carte(pores, 0.8)).save(os.path.join(OUT, "grain-peau.png"))
y, x = np.mgrid[0:128, 0:128] / 128 * 2 * np.pi * 8
toile = np.maximum(np.sin(x) * (np.sin(y / 2) > 0), np.sin(y) * (np.sin(x / 2) > 0))
Image.fromarray(carte(toile, 0.6)).save(os.path.join(OUT, "grain-toile.png"))


# ---------- éclairage : studio photo (grands panneaux lumineux), préparé par cmgen ----------
def studio(w=1024, h=512):
    el = (0.5 - (np.arange(h) + 0.5) / h)[:, None] * 180
    az = ((np.arange(w) + 0.5) / w)[None] * 360 - 180
    doux = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))  # noqa: E731
    l = np.where(el < 0, 0.50 + 0.12 * doux(-4, -50, el), 0.42 + 0.45 * doux(5, 80, el)) * np.ones((h, w))
    c = l[..., None] * [1.0, 0.995, 0.985]
    # azimut (0 = devant le pratiquant, 90 = à sa gauche), demi-largeur, bas, haut, intensité, teinte
    for a, dw, b, t, f, k in [(52, 17, -4, 52, 5.5, (1, 0.985, 0.96)), (-58, 12, -6, 58, 4.2, (1, 0.99, 0.97)), (128, 13, 0, 60, 3.6, (0.95, 0.98, 1)),
                              (-132, 16, 0, 56, 4.0, (0.94, 0.97, 1)), (4, 26, 58, 78, 6.0, (1, 1, 1)), (180, 26, 56, 74, 4.0, (0.97, 0.99, 1))]:
        d = np.abs((az - a + 540) % 360 - 180)
        m = (1 - doux(dw * 0.86, dw * 1.06, d)) * doux(b - 2, b + 2, el) * (1 - doux(t - 2, t + 2, el))
        c = c + (f * m * (0.75 + 0.25 * doux(b, t, el)))[..., None] * k
    return c.astype(np.float32)


def hdr(f, c):
    m = c.max(-1)
    e = np.ceil(np.log2(np.maximum(m, 1e-9)))
    px = np.concatenate([np.clip(c / 2 ** e[..., None] * 256, 0, 255), (e + 128)[..., None]], -1).astype("u1")
    open(f, "wb").write(b"#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y %d +X %d\n" % c.shape[:2] + px.tobytes())


with tempfile.TemporaryDirectory() as tmp:
    # Filament : le centre de l'image regarde vers -z, la droite vers +x
    c = studio()
    c = np.roll(c[:, ::-1], c.shape[1] // 2, 1)
    f = os.path.join(tmp, "studio.hdr")
    hdr(f, c)
    subprocess.run([CMGEN, "-q", "-x", tmp, "--format=ktx", "--size=256", "--ibl-samples=512", f], check=True)
    d = [x for x, _, fs in os.walk(tmp) if any("_ibl.ktx" in y for y in fs)][0]
    b = open(os.path.join(d, [x for x in os.listdir(d) if x.endswith("_ibl.ktx")][0]), "rb").read()
    en = struct.unpack("<13I", b[12:64])
    typ, fmt, interne, px, niveaux, cles = en[1], en[3], en[4], en[6], en[11], en[12]
    kv = b[64:64 + cles]
    sh = kv[kv.index(b"sh\0") + 3:].split(b"\0")[0].split()
    p, blocs = 64 + cles, b""
    for k in range(niveaux):  # chaque niveau : taille d'une face, puis les six faces
        t = struct.unpack("<I", b[p:p + 4])[0]
        assert t == max(1, px >> k) ** 2 * 4, (k, t)
        blocs += b[p + 4:p + 4 + 6 * t]
        p += 4 + 6 * t
    ecrit("studio.bin", blocs)
    scene["studio"] = {"taille": px, "niveaux": niveaux, "sh": [round(float(x), 6) for x in sh]}
    print("studio", px, niveaux, hex(typ), hex(fmt), hex(interne), scene["studio"]["sh"][:3])
json.dump(scene.pop("studio"), open(os.path.join(OUT, "studio.json"), "w"), separators=(",", ":"))
json.dump(scene, open(os.path.join(OUT, "corps.json"), "w"), separators=(",", ":"))
