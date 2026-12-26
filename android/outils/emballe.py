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


# ---------- personnage « Athlète » (3d/athlete, fait par tools/body/athlete) ----------
# Peau et short, que l'appli corrige à chaque pose (trois/Peau.kt) : corps-souple.vtx ; le reste, qui suit seulement les os : corps-fixe.vtx.
ATHLETE = os.path.join(WEB, "athlete")
J = json.load(open(os.path.join(ATHLETE, "athlete.json")))
buf = open(os.path.join(ATHLETE, "athlete.bin"), "rb").read()
# gonflement des muscles à l'effort (mm), comme FORT dans athlete.js
FORCE = {"pec-mil": 7, "pec-bas": 7, "pec-haut": 5, "biceps": 9, "tri-lat": 6, "tri-long": 6, "dos-larg": 6, "delt-ant": 4, "delt-lat": 4, "delt-post": 4,
         "dos-ep": 4, "quads": 6, "ischios": 5, "mollets": 5, "fess": 5}


def piece(nom):
    p = J["parts"][nom]
    lit = lambda k, t, d: np.frombuffer(buf, t, p["n"] * d, p["layout"][k][0]).reshape(p["n"], d)  # noqa: E731
    b0, b1 = np.array(p["bbox"])
    debut, nombre = p["layout"]["index"]
    # l'os qui compte le plus en premier : dans l'appli, chaque sommet de la peau corrigée ne suit que celui-là
    poids = lit("jw", "u1", 4)
    o = np.argsort(-poids.astype(int), 1, kind="stable")
    return {"pos": b0 + (b1 - b0) * lit("pos", "<u2", 3) / 65535, "nor": lit("nor", "i1", 3) / 127, "tan": lit("tan", "i1", 4), "uv": lit("uv", "<f4", 2),
            "os": np.take_along_axis(lit("ji", "u1", 4), o, 1), "poids": np.take_along_axis(poids, o, 1), "idx": np.frombuffer(buf, "<u2", nombre, debut).astype(np.int64)}


groupes, IDX = {}, []


def range_pieces(noms):
    P, at = [], 0
    for nom in noms:
        p = piece(nom)
        i = p["idx"].reshape(-1, 3)
        groupes[nom] = [sum(map(len, IDX)), J["vus"] if nom == "skin" else i.size, at, len(p["pos"])]  # indices dessinés, sommets
        IDX.append((i + at).ravel())
        P.append(p)
        at += len(p["pos"])
    assert at < 65536
    return P, {k: np.concatenate([p[k] for p in P]) for k in ("pos", "nor", "tan", "uv", "os", "poids")}


(peau, _), S = range_pieces(["skin", "shorts"])
ecrit("corps-souple.vtx", entrelace(S["pos"].astype("<f4"), S["tan"], S["uv"], S["os"], S["poids"], np.tile(np.array([255, 0, 0, 0], "u1"), (len(S["pos"]), 1))))
_, S = range_pieces(["eyes", "brows", "lashes", "hair", "shoes"])
ecrit("corps-fixe.vtx", entrelace(S["pos"].astype("<f4"), quaternions(S["nor"], S["tan"][:, :3] / 127, S["tan"][:, 3]), S["uv"], S["os"], S["poids"]))
ecrit("corps.idx", np.concatenate(IDX).astype("<u2").tobytes())
# pour chaque sommet de peau : numéro de muscle, et part qui ne suit que les os (mains, pieds, tête)
z = np.asarray(Image.open(os.path.join(ATHLETE, "zones.png")).convert("RGB"))
h, l = z.shape[:2]
u, v = peau["uv"].T
zone = np.round(z[np.clip((1 - v) * h, 0, h - 1).astype(int), np.clip(u * l, 0, l - 1).astype(int), 0] / 10).astype("u1")
raide = np.array([b["n"].startswith(("hand", "finger", "head", "neck02", "neck03", "toes")) for b in J["bones"]])
ecrit("corps-muscles.bin", entrelace(zone, np.round((peau["poids"] / 255 * raide[peau["os"]]).sum(1) * 255).astype("u1")))
scene["corps"] = {"os": len(J["bones"]), "groupes": groupes, "force": [0] + [FORCE.get(n, 0) for n in J["zones"]]}
print("personnage", sum(g[3] for g in groupes.values()), "sommets", sum(g[1] for g in groupes.values()) // 3, "triangles")
for f in ("peau", "peau-n", "muscles", "muscles-n", "yeux", "sourcils", "cils", "chaussures"):
    ecrit(f"{f}.webp", open(os.path.join(ATHLETE, f + ".webp"), "rb").read())
ecrit("zones.png", open(os.path.join(ATHLETE, "zones.png"), "rb").read())

# ---------- exercices : place des os et des pièces, matériel dessiné par le code, cadrage, données techniques ----------
b64 = lambda t, d: np.frombuffer(base64.b64decode(t), d)  # noqa: E731
deux = lambda a: (a & 255).astype(np.uint8).tobytes() + (a >> 8 & 255).astype(np.uint8).tobytes()  # noqa: E731
zig = lambda a: np.where(a < 0, -2 * a - 1, 2 * a)  # noqa: E731
# écarts ramenés sur 16 bits : le lecteur garde les 16 bits bas de la somme et retrouve la valeur exacte
suite16 = lambda a: deux(zig((np.diff(a.astype(np.int64), prepend=0) + 32768 & 65535) - 32768))  # noqa: E731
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
         "buste": D["buste"], "cibles": D["cibles"], "secondaires": D["secondaires"], "vues": D["vues"], "vue": D["vue"], "allonge": D["allonge"],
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
