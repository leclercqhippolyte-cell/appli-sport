"""Range le personnage, la machine, le mouvement et l'éclairage dans les ressources de l'appli Android.

    python android/outils/emballe.py <dossier poses> <dossier machine> <cmgen> [ressources]

- <dossier poses> : poses.json de releve_poses.cjs ; <dossier machine> : fichiers de machine_hd.py ;
- <cmgen> : outil de Filament (com.google.android.filament:cmgen, même version que la bibliothèque).
Tous les fichiers binaires sont en petit-boutiste. scene.json décrit leur contenu. Demande numpy et Pillow.
"""
import json
import os
import struct
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image, ImageFilter

ICI = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(ICI, "..", "..", "3d")
POSES, MACH, CMGEN = sys.argv[1:4]
OUT = sys.argv[4] if len(sys.argv) > 4 else os.path.join(ICI, "..", "app", "src", "main", "assets", "3d")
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
o4 = np.argsort(-W, 1, kind="stable")[:, :4]
w4 = np.take_along_axis(W, o4, 1)
w4 = np.round(w4 / w4.sum(1, keepdims=True) * 255).astype(int)
w4[:, 0] += 255 - w4.sum(1)
couleur = np.c_[np.round(oeil * 255), np.full(len(pos), 255)]
ecrit("corps.vtx", entrelace(pos.astype("<f4"), quaternions(nor, tan[:, :3], tan[:, 3]), np.round(np.clip(uv, 0, 1) * 65535).astype("<u2"),
                             o4.astype("u1"), w4.astype("u1"), couleur.astype("u1")))
ecrit("corps.idx", np.concatenate(I).astype("<u4").tobytes())
scene["corps"] = {"sommets": len(pos), "indices": int(sum(map(len, I))), "groupes": groupes, "os": len(J["bones"])}
print("personnage", len(pos), "sommets", sum(map(len, I)) // 3, "triangles")
for f in ("skin.jpg", "hair.png", "zones.png", "normal.png"):
    ecrit(f, open(os.path.join(WEB, f), "rb").read())

# ---------- mouvement ----------
D = json.load(open(os.path.join(POSES, "poses.json")))
Q = np.array(D["poses"], "<f4").reshape(D["n"], -1, 7)
for i in range(1, len(Q)):  # même hémisphère d'une pose à l'autre, pour l'interpolation
    s = (Q[i, :, :4] * Q[i - 1, :, :4]).sum(-1) < 0
    Q[i, s, :4] *= -1
ecrit("poses.bin", Q.tobytes())
CP = np.array(D["place"])
scene["poses"] = D["n"]
scene["nuage"] = [round(x, 4) for x in D["nuage"]]
scene.update(buste=D["buste"], cibles=D["cibles"], secondaires=D["secondaires"], m=D["m"], vues=D["vues"])

# ---------- machine (repère de la scène ; le bras droit est le symétrique du gauche) ----------
MJ = json.load(open(os.path.join(MACH, "chest-press.json")))
Z = np.load(os.path.join(MACH, "chest-press.npz"))
lots, V, I = {}, [], []
for g in dict.fromkeys(k[:-2] for k in Z.files):
    for miroir in ([False, True] if g == "bras" else [False]):
        S, ix = Z[g + ".S"].astype(np.float64), Z[g + ".I"].astype(np.int64)
        p, nn = S[:, :3] + CP, S[:, 3:6]
        if miroir:
            p, nn, ix = p * [-1, 1, 1], nn * [-1, 1, 1], ix.reshape(-1, 3)[:, ::-1].ravel()
        ref = np.where(np.abs(nn[:, 1:2]) < 0.9, [[0.0, 1, 0]], [[1.0, 0, 0]])
        lots["bras_d" if miroir else g] = {"debut": sum(map(len, I)), "indices": len(ix), "min": p.min(0).round(4).tolist(), "max": p.max(0).round(4).tolist()}
        I.append(ix + sum(map(len, V)))
        V.append(np.c_[p, nn, np.cross(ref, nn), S[:, 6:]])
V = np.concatenate(V)
m4 = np.zeros((len(V), 4), "u1")
m4[:, 0] = V[:, 11]
ecrit("machine.vtx", entrelace(V[:, :3].astype("<f4"), quaternions(V[:, 3:6], V[:, 6:9], np.ones(len(V))),
                               np.round(np.clip(V[:, 9:11], 0, 1) * 65535).astype("<u2"), m4))
ecrit("machine.idx", np.concatenate(I).astype("<u4").tobytes())
br, pi, ch = MJ["bras"], MJ["pile"], MJ["chariot"]
dec = lambda a: (np.array(a) + CP).round(4).tolist()  # noqa: E731
sx, sz = CP[0], CP[2]
scene["machine"] = {"sommets": len(V), "indices": int(sum(map(len, I))), "lots": lots, "matieres": MJ["palette"],
                    "bras": {"pivot": dec(br["pivot"]), "axe": br["axe"], "angle": br["angle"]},
                    "pile": {"cable": dec(pi["cable"]), "haut": dec(pi["haut"]), "course": pi["course"]},
                    "chariot": {"cables": [dec(c[:3]) + dec(c[3:]) for c in ch["cables"]], "course": ch["course"]},
                    "sol": [MJ["sol"][0] + sx, MJ["sol"][1] + sz, MJ["sol"][2] + sx, MJ["sol"][3] + sz]}
print("machine", len(V), "sommets", sum(map(len, I)) // 3, "triangles")
for s, q in (("ombre", 88), ("sol", 85)):
    f = os.path.join(MACH, f"chest-press-{s}.png")
    if os.path.exists(f):
        Image.open(f).convert("L").save(os.path.join(OUT, f"machine-{s}.webp"), quality=q, method=6)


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
json.dump(scene, open(os.path.join(OUT, "scene.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
for f in sorted(os.listdir(OUT)):
    print(f"{f:22s}{os.path.getsize(os.path.join(OUT, f)) / 1024:9.1f} Ko")
