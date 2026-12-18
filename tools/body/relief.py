"""Relief musculaire du personnage 3D : sillons entre les muscles.

Chaque texel de peau reçoit une profondeur de sillon (mm). Les sillons suivent les limites entre zones
voisines de zones.py (distance en 3D au texel le plus proche de l'autre zone : pas de couture UV), et
quelques lignes anatomiques : ligne blanche et intersections tendineuses des abdominaux, sternum,
gouttière de la colonne, séparations des quadriceps et des deux jumeaux du mollet.
build_body.py en tire une carte de normales (normal.png) et un léger ombrage des creux peint dans la peau.
"""
import numpy as np
from scipy.spatial import cKDTree

import zones as ZM

# zones regroupées par muscle : pas de sillon entre les faisceaux d'un même muscle
GROUP = {"pec-haut": "pec", "pec-mil": "pec", "pec-bas": "pec", "delt-ant": "delt", "delt-lat": "delt",
         "delt-post": "delt", "tri-lat": "tri", "tri-long": "tri", "abdo-haut": "abdo", "abdo-bas": "abdo"}

# sillons entre groupes voisins : (groupe A, groupe B, profondeur en mm, demi-largeur en mm, condition)
# « 0 » = peau sans zone (sternum, côtes, aisselle, genou…). La condition porte sur chaque texel (C : coordonnées).
PAIRS = [
    ("pec", "delt", 4.5, 9, None),                                    # sillon delto-pectoral
    ("pec", "0", 5.5, 10, lambda C: (C.X > 0.022) & (C.y < 1.455)),   # bord inférieur et pli de l'aisselle
    ("pec", "abdo", 5.5, 10, None),
    ("pec", "oblic", 4.0, 10, None),
    ("pec", "dos-larg", 3.0, 10, None),
    ("delt", "biceps", 3.5, 9, None),
    ("delt", "tri", 3.5, 9, None),
    ("delt", "avbras", 3.0, 9, None),
    ("delt", "traps", 2.0, 10, None),
    ("delt", "dos-ep", 2.6, 10, None),
    ("delt", "dos-larg", 2.2, 10, None),
    ("delt", "0", 2.5, 9, lambda C: C.y < 1.47),
    ("biceps", "tri", 2.6, 8, None),                                  # sillons bicipitaux
    ("biceps", "avbras", 2.2, 8, None),
    ("biceps", "0", 2.0, 8, None),
    ("tri-lat", "tri-long", 1.6, 7, None),                            # fer à cheval du triceps
    ("tri", "avbras", 1.5, 8, None),
    ("tri", "0", 1.5, 8, None),
    ("abdo", "0", 3.0, 8, lambda C: C.y < 1.285),                     # bords du grand droit
    ("abdo", "oblic", 3.0, 8, None),
    ("oblic", "0", 3.5, 10, lambda C: C.front & (C.y < 1.085)),       # pli de l'aine (ligne en V)
    ("oblic", "fess-moy", 2.0, 10, None),
    ("dos-larg", "dos-ep", 1.8, 11, None),
    ("dos-larg", "lomb", 2.2, 12, None),
    ("dos-larg", "traps", 1.8, 10, None),
    ("traps", "dos-ep", 1.8, 11, None),
    ("lomb", "0", 2.0, 12, lambda C: C.y > 0.99),
    ("quads", "adduct", 3.0, 10, None),                               # couturier
    ("quads", "ischios", 2.0, 11, None),
    ("quads", "0", 3.0, 10, None),                                    # au-dessus de la rotule
    ("quads", "fess-moy", 2.0, 10, None),
    ("ischios", "adduct", 2.0, 9, None),
    ("ischios", "mollets", 2.0, 9, None),
    ("ischios", "0", 2.0, 9, None),
    ("ischios", "fess", 5.0, 11, None),                               # pli fessier
    ("adduct", "0", 2.0, 9, None),
    ("mollets", "0", 3.0, 10, None),                                  # contour des jumeaux
    ("fess", "fess-moy", 2.0, 10, None),
]


class _C:  # coordonnées utiles aux conditions
    def __init__(self, P):
        self.x, self.y, self.z = P[:, 0], P[:, 1], P[:, 2]
        self.X = np.abs(self.x)
        self.front = self.z >= np.interp(self.y, ZM.ZC_Y, ZM.ZC_Z)


def _near(PA, NA, PB, NB, R):
    """Distance (m) de chaque point A au point B le plus proche dont la normale est compatible (inf au-delà de R)."""
    if len(PA) == 0 or len(PB) == 0:
        return np.full(len(PA), np.inf)
    d, i = cKDTree(PB).query(PA, k=6, distance_upper_bound=R)
    ok = np.isfinite(d)
    i = np.where(ok, i, 0)
    ok &= (NA[:, None, :] * NB[i]).sum(-1) > 0.25  # pas de l'autre côté d'un pli (bras contre le tronc…)
    return np.where(ok, d, np.inf).min(1)


def _box(P, Q, R):  # points de P dans la boîte englobante de Q élargie de R
    lo, hi = Q.min(0) - R, Q.max(0) + R
    return np.all((P >= lo) & (P <= hi), 1)


def grooves(P, N, Z, zones, L, shorts, dense):
    """P, N : (n, 3) positions (m) et normales des texels au repos ; Z : zone (0 = aucune) ; zones : noms ;
    L : repères (côté gauche, m) ; shorts : texels sous le short ; dense : (P, N, Z, short) des mêmes texels
    échantillonnés plus finement (4 points par texel), pour mesurer les distances aux limites sans marches
    d'escalier (sinon des hachures apparaissent le long des sillons). Renvoie la profondeur de sillon (mm, ≥ 0)."""
    n = len(P)
    C = _C(P)
    PD, ND, ZD, SD = dense
    G_ = np.array(["0"] + [GROUP.get(z, z) for z in zones])
    N_ = np.array(["0"] + list(zones))
    grp, name, grpD, nameD = G_[Z], N_[Z], G_[ZD], N_[ZD]
    H = np.zeros(n)

    # Les sillons qui se croisent ou se côtoient se combinent par une norme 3 (union lisse) : un maximum ferait
    # des arêtes vives là où deux profils se croisent (lignes claires au milieu d'un sillon double).
    def groove(sel, d, depth, w):  # profil gaussien de demi-largeur w (mm)
        np.add.at(H, sel, (depth * np.exp(-(d * 1000 / w) ** 2)) ** 3)

    for a, b, depth, w, cond in PAIRS:
        R = 3 * w / 1000
        ia, ib = np.flatnonzero((grp == a) | (name == a)), np.flatnonzero((grp == b) | (name == b))
        ja, jb = np.flatnonzero((grpD == a) | (nameD == a)), np.flatnonzero((grpD == b) | (nameD == b))
        if len(ja) == 0 or len(jb) == 0:
            continue
        ok = cond(C) if cond is not None else np.ones(n, bool)
        for s, o in ((ia, jb), (ib, ja)):  # texels d'un groupe → échantillons fins de l'autre
            s = s[_box(P[s], PD[o], R)]
            o = o[_box(PD[o], P[s], R)] if len(s) else o[:0]
            if len(s) == 0 or len(o) == 0:
                continue
            d = _near(P[s], N[s], PD[o], ND[o], R)
            fin = np.isfinite(d) & ok[s]
            groove(s[fin], d[fin], depth, w)

    side = np.where(C.x >= 0, 1.0, -1.0)
    mir = lambda p: np.stack([p[0] * side, np.full(n, p[1]), np.full(n, p[2])], 1)
    fwd = np.tile([0, 0, 1.0], (n, 1))
    fade = lambda v, a, b, c, d: ZM.sstep(a, b, v) * (1 - ZM.sstep(c, d, v))
    ab = grp == "abdo"

    # ligne blanche (plus marquée au-dessus du nombril) et intersections tendineuses : les « tablettes »
    sel = C.front & (ab | (C.X < 0.012)) & (C.y > 0.95) & (C.y < 1.30)
    groove(sel, C.X[sel], 1.0 + 2.0 * ZM.sstep(1.05, 1.13, C.y[sel]) * (1 - ZM.sstep(1.27, 1.30, C.y[sel])), 6.5)
    for y0 in (1.118, 1.183, 1.247):
        dy = np.abs(C.y - (y0 + 0.05 * C.X))
        sel = C.front & ab & (dy < 0.025)
        groove(sel, dy[sel], 2.6, 7)
    # sternum, entre les pectoraux
    sel = C.front & (C.y > 1.28) & (C.y < 1.49) & (C.X < 0.04)
    groove(sel, C.X[sel], 3.5 * fade(C.y[sel], 1.29, 1.33, 1.44, 1.48), 12)
    # gouttière de la colonne, entre les érecteurs (plus profonde aux lombaires)
    sel = ~C.front & (C.y > 0.96) & (C.y < 1.48) & (C.X < 0.045)
    groove(sel, C.X[sel], (2.5 + 2.0 * (1 - ZM.sstep(1.18, 1.30, C.y[sel]))) * fade(C.y[sel], 0.97, 1.02, 1.40, 1.47), 11)

    # quadriceps : droit antérieur / vaste externe, et larme du vaste interne
    tT, thT, rT = ZM.limb(P, mir(L["hip"]), mir(L["knee"]), fwd, side)
    q = name == "quads"
    for th_line, a0, a1, b0, b1 in ((32 - 18 * tT, 0.22, 0.35, 0.75, 0.86), (-34 + 22 * ZM.sstep(0.6, 0.9, tT), 0.56, 0.64, 0.86, 0.91)):
        d = rT * np.abs(np.radians(((thT - th_line + 180) % 360) - 180))
        sel = q & (d < 0.025)
        groove(sel, d[sel], 2.2 * fade(tT[sel], a0, a1, b0, b1), 8)
    # mollet : sillon entre le jumeau interne et le jumeau externe
    tS, thS, rS = ZM.limb(P, mir(L["knee"]), mir(L["ankle"]), fwd, side)
    dev = ((thS + 360) % 360) - 180
    d = rS * np.abs(np.radians(dev))
    sel = (name == "mollets") & (d < 0.025)
    groove(sel, d[sel], 2.2 * fade(tS[sel], 0.06, 0.14, 0.34, 0.44), 7)

    H = np.cbrt(H)
    # rien sous le short, avec un fondu de 2,5 cm autour
    if SD.any():
        ds = np.full(n, np.inf)
        ns = ~shorts
        ds[ns] = _near(P[ns], N[ns], PD[SD], ND[SD], 0.03)
        H *= np.where(shorts, 0.0, ZM.sstep(0.002, 0.025, np.where(np.isfinite(ds), ds, 1.0)))
    return H
