"""Zones musculaires du personnage 3D, dessinées d'après l'anatomie.

Chaque point de la peau (au repos, en mètres : x = gauche du sujet, y = haut, z = avant, sol à y = 0)
reçoit une zone d'après sa position et l'os qui le porte. Les contours sont des courbes lisses, et non
les arêtes du maillage : build_body.py les peint dans une texture (zones.png), texel par texel.

- Tronc : contours tracés en vue de face (moitié avant du corps) et de dos (moitié arrière), côté gauche,
  repris en miroir. Courbes de Catmull-Rom passant par les points de contrôle ci-dessous (x, y en m).
- Membres : coordonnées le long de l'os (t : 0 à l'articulation du haut, 1 à celle du bas) et angle autour
  de l'os (0 = avant, +90 = extérieur, ±180 = arrière, -90 = intérieur).
Mise au point : python3 -I tools/body/zones_vue.py (vues à plat quadrillées).
"""
import numpy as np

ZONES = ["pec-haut", "pec-mil", "pec-bas", "dos-larg", "dos-ep", "lomb", "traps", "delt-ant", "delt-lat", "delt-post",
         "biceps", "avbras", "tri-lat", "tri-long", "quads", "ischios", "fess", "fess-moy", "adduct", "mollets",
         "abdo-haut", "abdo-bas", "oblic"]
ZI = {z: i + 1 for i, z in enumerate(ZONES)}  # 0 = aucune zone

# ---------- contours du tronc (côté gauche ; x = distance au plan médian) ----------
FRONT = {
    # grand pectoral : sternum, clavicule, sillon delto-pectoral, pli de l'aisselle, bord inférieur
    "pec": [(0.011, 1.326), (0.011, 1.40), (0.011, 1.473), (0.04, 1.479), (0.08, 1.485), (0.112, 1.488),
            (0.129, 1.474), (0.148, 1.450), (0.168, 1.425), (0.188, 1.401), (0.206, 1.378), (0.199, 1.360),
            (0.181, 1.343), (0.158, 1.327), (0.132, 1.316), (0.104, 1.310), (0.076, 1.308), (0.047, 1.311),
            (0.024, 1.318)],
    # grand droit de l'abdomen : ligne blanche, rebord costal, ligne semi-lunaire, pubis
    "abdo": [(0.006, 0.930), (0.006, 1.120), (0.006, 1.296), (0.03, 1.298), (0.055, 1.293), (0.073, 1.284),
             (0.083, 1.268), (0.084, 1.24), (0.081, 1.19), (0.078, 1.15), (0.074, 1.10), (0.068, 1.05),
             (0.058, 1.005), (0.045, 0.962), (0.031, 0.936), (0.018, 0.929)],
    # oblique externe : de la ligne semi-lunaire au flanc, au-dessus du pli de l'aine (ligne en V)
    "oblic": [(0.096, 1.262), (0.095, 1.20), (0.092, 1.15), (0.088, 1.10), (0.082, 1.05), (0.077, 1.012),
              (0.098, 1.026), (0.122, 1.047), (0.142, 1.064), (0.165, 1.074), (0.26, 1.074), (0.26, 1.258),
              (0.18, 1.262), (0.15, 1.268), (0.12, 1.268)],
    # trapèze vu de face : pente entre le cou et l'acromion, au-dessus de la clavicule
    "traps": [(0.052, 1.585), (0.058, 1.548), (0.08, 1.534), (0.11, 1.523), (0.145, 1.512), (0.178, 1.505),
              (0.198, 1.503), (0.215, 1.52), (0.215, 1.66), (0.052, 1.66)],
    # moyen fessier et tenseur du fascia lata, moitié avant de la hanche
    "fess-moy": [(0.152, 1.030), (0.166, 1.062), (0.26, 1.066), (0.26, 0.905), (0.185, 0.905), (0.165, 0.94),
                 (0.152, 0.985)],
}
BACK = {
    # trapèze (parties haute et moyenne) : nuque, épaules, épine de l'omoplate
    "traps": [(0.0, 1.600), (0.03, 1.596), (0.05, 1.580), (0.064, 1.558), (0.10, 1.536), (0.15, 1.517),
              (0.19, 1.507), (0.21, 1.50), (0.195, 1.486), (0.178, 1.476), (0.158, 1.464), (0.132, 1.450), (0.10, 1.433),
              (0.077, 1.420), (0.05, 1.410), (0.02, 1.402), (0.0, 1.400)],
    # milieu du dos : bas du trapèze (en V), rhomboïdes, sous-épineux et petit rond
    "dos-ep": [(0.0, 1.400), (0.02, 1.402), (0.05, 1.410), (0.077, 1.420), (0.10, 1.433), (0.132, 1.450),
               (0.158, 1.464), (0.176, 1.466), (0.182, 1.444), (0.177, 1.412), (0.167, 1.382), (0.154, 1.352), (0.134, 1.322),
               (0.111, 1.292), (0.095, 1.270), (0.074, 1.244), (0.05, 1.212), (0.03, 1.182), (0.012, 1.156),
               (0.0, 1.145)],
    # grand dorsal et grand rond : de l'aisselle au bassin, bord interne le long du trapèze puis de l'aponévrose
    "dos-larg": [(0.095, 1.270), (0.111, 1.292), (0.134, 1.322), (0.154, 1.352), (0.167, 1.382), (0.182, 1.392),
                 (0.21, 1.388), (0.26, 1.384), (0.26, 1.062), (0.162, 1.058), (0.145, 1.058), (0.124, 1.072),
                 (0.100, 1.096), (0.075, 1.122), (0.05, 1.140), (0.03, 1.150), (0.012, 1.156), (0.03, 1.182),
                 (0.05, 1.212), (0.074, 1.244)],
    # érecteurs du rachis (lombaires) : deux colonnes de part et d'autre de la colonne
    "lomb": [(0.007, 0.978), (0.007, 1.10), (0.007, 1.178), (0.022, 1.196), (0.04, 1.192), (0.052, 1.17),
             (0.060, 1.13), (0.063, 1.08), (0.061, 1.03), (0.052, 0.998), (0.034, 0.980), (0.018, 0.974)],
    # grand fessier : sacrum, crête, grand trochanter, pli fessier
    "fess": [(0.006, 0.846), (0.006, 0.92), (0.006, 0.982), (0.03, 0.993), (0.056, 0.996), (0.086, 0.989),
             (0.115, 0.974), (0.14, 0.954), (0.159, 0.930), (0.172, 0.905), (0.180, 0.878), (0.181, 0.858),
             (0.172, 0.842), (0.155, 0.834), (0.128, 0.829), (0.098, 0.828), (0.068, 0.830), (0.040, 0.835),
             (0.020, 0.840)],
    # moyen fessier : entre la crête iliaque et le bord du grand fessier
    "fess-moy": [(0.060, 0.998), (0.086, 0.989), (0.115, 0.974), (0.14, 0.954), (0.159, 0.930), (0.172, 0.905),
                 (0.180, 0.878), (0.205, 0.89), (0.26, 0.93), (0.26, 1.045), (0.168, 1.052), (0.142, 1.048),
                 (0.112, 1.034), (0.083, 1.016)],
}


def spline(pts, n=10):
    """Courbe fermée de Catmull-Rom (centripète) passant par les points de contrôle."""
    P = np.array(pts, float)
    m = len(P)
    out = []
    for i in range(m):
        p0, p1, p2, p3 = P[i - 1], P[i], P[(i + 1) % m], P[(i + 2) % m]
        d = lambda a, b: max(np.linalg.norm(b - a) ** 0.5, 1e-6)
        t0, t1 = 0.0, d(p0, p1)
        t2 = t1 + d(p1, p2)
        t3 = t2 + d(p2, p3)
        for t in np.linspace(t1, t2, n, endpoint=False):
            a1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1
            a2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
            a3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
            b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2
            b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
            out.append((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2)
    return np.array(out)


def inside(X, Y, poly):
    """Points (X, Y) à l'intérieur du contour fermé poly (règle pair-impair)."""
    res = np.zeros(len(X), bool)
    x0, y0 = poly[:, 0], poly[:, 1]
    x1, y1 = np.roll(x0, -1), np.roll(y0, -1)
    lo, hi = Y.min(), Y.max()
    for a, b, c, d in zip(x0, y0, x1, y1):
        if max(b, d) < lo or min(b, d) > hi or b == d:
            continue
        cr = ((b > Y) != (d > Y)) & (X < (c - a) * (Y - b) / (d - b) + a)
        res ^= cr
    return res


_SPL = {}


def region(side, name, X, Y):
    key = (side, name)
    if key not in _SPL:
        _SPL[key] = spline((FRONT if side == "f" else BACK)[name])
    return inside(X, Y, _SPL[key])


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def bump(x, c, w):  # bosse lisse centrée en c, demi-largeur w
    return np.clip(1 - ((x - c) / w) ** 2, 0, 1) ** 2


def limb(P, a, b, ant_hint, side):
    """Coordonnées d'un segment de membre : t (0 en a, 1 en b), angle autour de l'axe
    (0 = avant, +90 = extérieur, ±180 = arrière, -90 = intérieur, en degrés) et distance à l'axe (m)."""
    d = b - a
    L2 = (d ** 2).sum(-1, keepdims=True)
    v = P - a
    t = (v * d).sum(-1, keepdims=True) / L2
    r = v - t * d
    dn = d / np.sqrt(L2)
    ant = ant_hint - (ant_hint * dn).sum(-1, keepdims=True) * dn
    ant = ant / np.linalg.norm(ant, axis=-1, keepdims=True)
    lat = np.cross(dn, ant)
    flip = np.sign(lat[..., :1]) * side[:, None]  # l'extérieur pointe du côté du membre
    lat = lat * np.where(flip == 0, 1, flip)
    th = np.degrees(np.arctan2((r * lat).sum(-1), (r * ant).sum(-1)))
    return t[:, 0], th, np.linalg.norm(r, axis=-1)


# milieu du tronc en profondeur (z) selon la hauteur : sépare la moitié avant de la moitié arrière
ZC_Y = [0.80, 0.92, 1.00, 1.08, 1.12, 1.24, 1.36, 1.44, 1.52, 1.56, 1.60, 1.64]
ZC_Z = [0.024, 0.018, 0.019, 0.032, 0.039, 0.034, 0.030, 0.024, 0.017, 0.031, 0.067, 0.071]


def zones(P, N, G, L):
    """P, N : (n, 3) positions (m) et normales au repos ; G : dict groupe -> (n,) poids ; L : repères (côté gauche, m)."""
    n = len(P)
    Z = np.zeros(n, np.uint8)
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    side = np.where(x >= 0, 1.0, -1.0)
    X = np.abs(x)
    ny = N[:, 1]
    mir = lambda p: np.stack([p[0] * side, np.full(n, p[1]), np.full(n, p[2])], 1)
    front = z >= np.interp(y, ZC_Y, ZC_Z)
    back = ~front
    # Les limites entre parties du corps sont géométriques (plans, cylindres), jamais un seuil sur les poids
    # des os : ces poids suivent les arêtes du maillage et donneraient des bords en dents de scie.
    NA, NB = np.array([0, 1.53, 0.0]), np.array([0, 1.70, 0.035])
    _, _, rN = limb(P, np.tile(NA, (n, 1)), np.tile(NB, (n, 1)), np.tile([0, 0, 1.0], (n, 1)), side)
    neck = (y > 1.53) & (rN < 0.068)

    # ---------- bras : deltoïde, biceps, triceps, brachial, avant-bras ----------
    S, E, W = mir(L["shoulder"]), mir(L["elbow"]), mir(L["wrist"])
    tA, thA, rA = limb(P, S, E, np.tile([0, 0, 1.0], (n, 1)), side)
    tF, thF, rF = limb(P, E, W, np.tile([0, 0, 1.0], (n, 1)), side)
    on_arm = (tA > 0.08) & (tA < 1.1) & (rA < 0.075) | (tF > -0.1) & (tF < 1.2) & (rF < 0.07)
    dist = np.linalg.norm(P - S, axis=1)
    # deltoïde : calotte de l'épaule, pointe (insertion) sur l'extérieur du bras ; pas sous l'aisselle
    dth = np.abs(((thA - 90 + 180) % 360) - 180)  # écart angulaire à l'extérieur du bras
    tD = 0.12 + 0.34 * np.cos(np.radians(np.clip(dth, 0, 180)) * 0.5) ** 4
    no_pit = np.abs(((thA + 95 + 180) % 360) - 180) > 52  # creux de l'aisselle exclu
    dl = (X > 0.12) & (tA < tD) & (tA > -0.6) & no_pit & (dist < 0.16) & ~neck
    # de face, le bord supérieur du deltoïde suit la clavicule (le trapèze est au-dessus et en arrière)
    clav_y = 1.481 + 0.026 * np.clip((X - 0.02) / 0.18, 0, 1) ** 1.2
    dl &= ~(front & (X < 0.205) & (y > clav_y) & (z > 0.03))
    Z[dl] = ZI["delt-lat"]
    Z[dl & (thA > -60) & (thA < 38)] = ZI["delt-ant"]
    Z[dl & ((thA > 132) | (thA < -128))] = ZI["delt-post"]
    up = (tA > -0.05) & (tA < 1.02) & (rA < 0.085) & ~dl
    # biceps : fuseau à l'avant du bras
    bw = 52 * np.clip(np.sin(np.pi * np.clip((tA - 0.18) / 0.76, 0, 1)), 0, 1) ** 0.5
    Z[up & (np.abs(thA + 6) < bw) & (tA > 0.18) & (tA < 0.94)] = ZI["biceps"]
    # brachial : bande externe dans la moitié basse du bras
    Z[up & (thA + 6 >= bw) & (thA < 102) & (tA > 0.46) & (tA < 0.96)] = ZI["avbras"]
    # triceps : chef latéral à l'arrière-extérieur, chef long à l'arrière-intérieur, tendon commun en bas
    tw = 36 * np.clip(np.sin(np.pi * np.clip((tA - 0.1) / 0.66, 0, 1)), 0, 1) ** 0.6
    back_arm = up & ((thA >= 102) | (thA <= -118)) & (tA > 0.06) & (tA < 0.93)
    Z[back_arm] = ZI["tri-long"]
    Z[back_arm & (thA >= 102) & (thA < 140 + tw) & (tA > 0.16) & (tA < 0.8)] = ZI["tri-lat"]
    # avant-bras : corps des muscles (deux tiers du haut), plus longs côté pouce
    f_end = 0.62 + 0.12 * np.cos(np.radians(thF - 60)).clip(0, 1)
    Z[(tF > -0.06) & (tF < f_end) & (rF < 0.07)] = ZI["avbras"]

    # ---------- jambes ----------
    H, K, A = mir(L["hip"]), mir(L["knee"]), mir(L["ankle"])
    tT, thT, rT = limb(P, H, K, np.tile([0, 0, 1.0], (n, 1)), side)
    leg = (tT > -0.15) & (tT < 1.0) & (rT < 0.14) & (y < 1.0) & ~on_arm
    # pli de l'aine (de face) : les quadriceps commencent sous la ligne en V
    groin = 0.905 + 0.55 * np.clip(X - 0.04, 0, 0.14)
    below_groin = y < groin - 0.012
    # quadriceps : bord interne le long du couturier (spirale), larme du vaste interne près du genou
    qL = 100 - 8 * sstep(0.6, 0.95, tT) - 40 * sstep(0.74, 0.88, tT)  # bas du vaste externe arrondi
    qM = -(18 + 40 * sstep(0.1, 0.55, tT) + 30 * bump(tT, 0.84, 0.13))
    q_end = 0.875 + 0.07 * bump(thT, -65, 42) - 0.03 * bump(thT, 70, 50)  # au-dessus de la rotule, larme interne plus bas
    Z[leg & (thT < qL) & (thT > qM) & (tT > 0.02) & (tT < q_end) & below_groin] = ZI["quads"]
    # adducteurs : triangle de l'intérieur de la cuisse, large à l'aine
    adw = 62 * np.clip(1 - tT / 0.7, 0, 1) ** 0.7
    Z[leg & (thT <= qM) & (np.abs(thT + 112) < adw) & (tT > -0.1) & (y < groin + 0.01)] = ZI["adduct"]
    # ischio-jambiers : arrière de la cuisse, deux tendons qui s'écartent au-dessus du genou
    hw = 40 + 24 * sstep(0.08, 0.4, tT) - 8 * sstep(0.7, 1.0, tT)
    gap = 24 * sstep(0.72, 0.99, tT) ** 0.8  # creux du jarret : les tendons interne et externe s'écartent
    dpost = 180 - np.abs(thT)
    Z[leg & (dpost < hw) & (dpost > gap) & (tT > 0.06) & (tT < 0.99)] = ZI["ischios"]
    # mollets : jumeaux (l'interne descend plus bas) et soléaire sur les côtés
    tS, thS, rS = limb(P, K, A, np.tile([0, 0, 1.0], (n, 1)), side)
    shin = (tS > 0) & (tS < 1) & (rS < 0.1)
    cpost = 180 - np.abs(thS)
    dev = ((thS + 360) % 360) - 180  # écart à l'arrière du mollet : < 0 côté externe, > 0 côté interne
    # bas des jumeaux en cœur (l'interne plus bas, creux au milieu), soléaire plus bas sur les côtés
    c_end = 0.49 + 0.09 * bump(dev, 38, 42) + 0.03 * bump(dev, -38, 42) - 0.04 * bump(dev, 0, 16) + 0.09 * sstep(58, 85, np.abs(dev))
    c_top = 0.025 + 0.07 * (np.abs(dev) / 90) ** 2
    cw = 84 * np.clip(np.sin(np.pi * np.clip((tS + 0.02) / 0.76, 0, 1)), 0, 1) ** 0.4
    Z[shin & (cpost < cw) & (tS > c_top) & (tS < c_end)] = ZI["mollets"]

    # ---------- tronc, moitié avant ----------
    fr = front & ~on_arm & ~neck & (y > 0.85)
    Z[fr & region("f", "oblic", X, y)] = ZI["oblic"]
    ab = fr & region("f", "abdo", X, y)
    Z[ab & (y >= 1.11)] = ZI["abdo-haut"]
    Z[ab & (y < 1.11)] = ZI["abdo-bas"]
    Z[fr & region("f", "fess-moy", X, y)] = ZI["fess-moy"]
    # grand pectoral : trois faisceaux en éventail vers l'humérus (haut = claviculaire, bas = costal)
    pc = fr & ~((tF > -0.1) & (rF < 0.07)) & region("f", "pec", X, y)
    IX, IY = 0.26, 1.398
    s_h = (1.437 - IY) / (IX - 0.011)
    s_b = (1.356 - IY) / (IX - 0.011)
    rel = (y - IY) / np.maximum(IX - X, 1e-3)
    Z[pc] = ZI["pec-mil"]
    Z[pc & (rel > s_h)] = ZI["pec-haut"]
    Z[pc & (rel < s_b)] = ZI["pec-bas"]
    Z[fr & (ny > 0.2) & region("f", "traps", X, y)] = ZI["traps"]

    # ---------- tronc, moitié arrière ----------
    bk = back & ~on_arm & ~neck & (y > 0.78)
    Z[bk & region("b", "dos-larg", X, y)] = ZI["dos-larg"]
    Z[bk & region("b", "lomb", X, y)] = ZI["lomb"]
    Z[bk & region("b", "dos-ep", X, y)] = ZI["dos-ep"]
    Z[back & ~on_arm & (y < 1.625) & region("b", "traps", X, y)] = ZI["traps"]
    Z[bk & region("b", "fess-moy", X, y)] = ZI["fess-moy"]
    Z[bk & region("b", "fess", X, y)] = ZI["fess"]

    # pas de zone sur les mains, les pieds, la tête
    Z[(G["hand"] > 0.5) | (G["foot"] > 0.5) | (y > 1.625) | neck & front] = 0
    return Z
