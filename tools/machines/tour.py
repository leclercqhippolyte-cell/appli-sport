"""Tour de charge commune aux machines Matrix Aura des salles Basic-Fit : arche orange, coiffe noire, carénage,
pile de charge et ses tiges, fiche d'exercice.

Relevée sur la photo de la chest press, puis contrôlée sur celle du tirage vertical : même tour, arche plus haute.
Repère de la tour (`loc`) : a = largeur, y = hauteur, n = vers l'avant (côté coiffe et fiche).
"""
import math

import numpy as np

from atelier import Piece, aplat, balaye, boulon, contour, cylindre, lisse, pave, pied, plaque, poulie, rect, soudure, surface, tourne, tube, unit, v

RT = 0.042    # rayon des gros tubes
EC = 0.268    # demi-écart des montants
NC = -0.129   # plan de la pile de charge, derrière les montants
Y = (0, 1, 0)


class Tour:
    """Tour de charge posée dans la machine M.

    milieu : point au sol entre les montants ; avant : direction horizontale de la face avant ; haut : surhauteur de
    l'arche par rapport à la chest press ; base : surhauteur de la pile, posée alors sur une seconde traverse ;
    np_ : nombre de plaques, dont lev suivent le mouvement (groupe « pile »).
    """

    PAS, Y0 = 0.0212, 0.172  # épaisseur d'une plaque, bas de la pile

    def __init__(self, M, milieu, avant, haut=0.0, np_=18, lev=6, base=0.0):
        self.P, self.O, self.TN = M.pose, v(*milieu), unit(v(*avant))
        self.TU = unit(np.cross(Y, self.TN))
        self.haut, self.NP, self.LEV, self.base, self.Y0 = haut, np_, lev, base, self.Y0 + base
        self.yt = self.Y0 + np_ * self.PAS + 0.095  # milieu de la tête de la pile
        self.yp = 1.505 + haut                      # axe de la poulie du haut

    def loc(self, a, y, n=0.0):
        return self.O + self.TU * a + v(0, y, 0) + self.TN * n

    def recul(self, y):
        """Recul du haut de l'arche, comme sur la vraie machine."""
        y = y - self.haut
        return 0 if y < 1.23 else 0.37 * (y - 1.23) ** 2 / 0.32 if y < 1.39 else 0.37 * (y - 1.31)

    def arche(self, pieds=True):
        """Tube cintré, pieds et traverses du bas. Renvoie le tube, pour y souder d'autres pièces."""
        P, loc, recul, H = self.P, self.loc, self.recul, self.haut
        c = [loc(-EC, 0.012), loc(-EC, 0.6)] + [loc(-EC, y + H, -recul(y + H)) for y in (1.20, 1.28, 1.34, 1.40)]
        for a in np.radians(np.arange(8, 175, 12.62)):
            y = 1.42 + 0.286 * math.sin(a) + H
            c.append(loc(-EC * math.cos(a), y, -recul(y)))
        c += [loc(EC, y + H, -recul(y + H)) for y in (1.40, 1.34, 1.28, 1.20)] + [loc(EC, 0.6), loc(EC, 0.012)]
        t = P("tour", tube(lisse(c, pas=8.5), RT, 18), "orange")
        for s in (-1, 1):
            q = loc(s * EC, 0)
            if pieds:
                P("tour", pied(q[0], q[2]), "caoutchouc", dens=0.7)
            P("tour", soudure(t, loc(s * (EC - 0.09), 0.112), self.TU * s, 0.036, ep=0.004), "orange", dens=0.6)
        P("tour", balaye([loc(-EC, 0.112), loc(EC, 0.112)], rect(0.052, 0.098, 0.012), Y, (None, None)), "orange")
        P("tour", balaye([loc(-EC * 0.8, 0.052), loc(EC * 0.8, 0.052)], rect(0.040, 0.020, 0.004, 1), Y), "caoutchouc", dens=0.5)
        b = self.base
        if b:
            P("tour", balaye([loc(-EC, 0.103 + b, 0.004), loc(EC, 0.103 + b, 0.004)], rect(0.052, 0.084, 0.012), Y, (None, None)), "orange")
        P("tour", balaye([loc(-0.150, 0.150 + b, NC), loc(0.150, 0.150 + b, NC)], rect(0.100, 0.022, 0.005, 1), Y), "noir", dens=0.6)
        P("tour", balaye([loc(0, 0.128 + b, -0.02), loc(0, 0.128 + b, NC - 0.03)], rect(0.10, 0.04, 0.005, 1), Y, (None, "plat")), "noir", dens=0.4)
        return t

    def socle(self, n, y=0.088):
        """Base cintrée vers l'arrière de la tour (n < 0) : bandeau orange d'un montant à l'autre, et son pied."""
        P, loc = self.P, self.loc
        P("tour", balaye([loc(-EC * math.cos(a), y, n * math.sin(a) ** 0.8) for a in np.radians(np.linspace(0, 180, 17))], rect(0.045, 0.086, 0.014), Y, (None, None)), "orange")
        q = loc(0, 0, n * 0.9)
        P("tour", cylindre(q + v(0, 0.010, 0), q + v(0, 0.080, 0), 0.030, 14), "orange", dens=0.7)
        P("tour", pied(q[0], q[2], 0.030), "caoutchouc", dens=0.6)

    def renvoi(self):
        """Support orange de la poulie du haut : deux flasques pendues sous l'arche. Renvoie la hauteur de l'axe et son retrait."""
        P, y0, n0 = self.P, 1.463 + self.haut, 0.075
        f = contour([(n0 - 0.022, -0.066), (n0 + 0.055, -0.066), (n0 + 0.055, 0.125), (n0 - 0.040, 0.125), (n0 - 0.080, 0.005)], [0.045, 0.012, 0, 0, 0.05], 5)
        for a in (-0.024, 0.024):
            P("tour", plaque(f, 0.006, self.loc(a, y0), -self.TN, Y), "orange")
            P("tour", boulon(self.loc(a * 1.12, y0, -n0), self.TU * a, 0.011, 0.007), "laque", dens=0.6)
        P("tour", poulie(self.loc(0, y0, -n0), self.TU, 0.056, cachee=True), "laque")
        return y0, n0

    def coiffe(self, arriere=False):
        """Coiffe noire devant le haut de l'arche, avec son écusson ; arriere : la même au dos."""
        P, H = self.P, self.haut
        dos = -1 if arriere else 1

        def point(s, t):
            a = math.radians(29 + 122 * s)
            ox, oy = -EC * math.cos(a), 1.42 + 0.286 * math.sin(a)
            bx, by = -0.236 * math.cos(math.pi * s), 1.553 + 0.040 * math.sin(math.pi * s)
            k = 1.06 if t < 0.12 else 1.045 if t < 0.26 else None
            if k:  # retombée sur le devant du tube
                x, y, n = ox * k, 1.42 + (oy - 1.42) * k, (0.024 if t < 0.12 else 0.043)
            else:
                u = (t - 2 / 7) * 1.4
                x, y = ox + (bx - ox) * u, oy + (by - oy) * u
                n = 0.049 + 0.018 * math.sin(math.pi / 2 * min(1, u * 1.35)) - (0.016 if u > 0.98 else 0)
            return self.loc(x, y + H, dos * n - self.recul(min(y, 1.70) + H))

        P("tour", surface(lambda s, t: point(s if arriere else 1 - s, t), 18, 7, 0.006), "laque", lisse=50)
        nb = unit(self.TN * dos + v(0, 0.37 * dos, 0))
        eb = unit(np.cross(Y, nb))
        cb = self.loc(0, 1.652 + H, 0.0660 * dos - self.recul(1.652 + H))
        ovale = np.array([(0.086 * math.cos(q), 0.0185 * math.sin(q)) for q in np.arange(20) * math.pi / 10])
        P("tour", plaque(ovale, 0.005, cb, eb, np.cross(nb, eb), ch=0.001), "orange", dens=0.7)
        P("tour", aplat([(-0.052, -0.006), (0.052, -0.006), (0.052, 0.006), (-0.052, 0.006)], cb + nb * 0.0032, eb, np.cross(nb, eb)), "blanc", dens=0.5)

    def carenage(self, mat="fume", bas=0.100):
        """Tôle galbée derrière la pile, tenue par des entretoises ; bas : hauteur de son bord inférieur."""
        def point(s, t):
            a = -0.305 + 0.61 * s
            r = max(0.0, abs(a) - 0.185)
            haut_ = 1.452 + self.haut - (0.12 - math.sqrt(max(0.0, 0.12 ** 2 - r * r)))
            return self.loc(a, bas + (haut_ - bas) * t, -0.072 - 0.150 * (1 - (a / 0.305) ** 2))

        self.P("tour", surface(lambda s, t: point(1 - s, t), 18, 2, 0.005), mat, dens=0.45, lisse=60)
        for a in (-0.268, 0.268):
            for y in (0.055 + bas, 0.568 + bas):
                self.P("tour", cylindre(self.loc(a, y, -0.02), self.loc(a * 1.04, y, -0.098), 0.012, 8), "caoutchouc", dens=0.5)

    def gourde(self, s, y=1.180):
        """Porte-gourde et crochet à serviette sur le côté d'un montant (s = -1 ou 1 selon a) ; y : hauteur du milieu."""
        c = contour([(0.020, -0.068), (0.118, -0.068), (0.128, -0.010), (0.112, 0.020), (0.020, 0.066)], [0, 0.03, 0.02, 0.05, 0.01], 4)
        crochet = contour([(0.110, -0.062), (0.172, -0.062), (0.180, -0.050), (0.180, -0.006), (0.168, -0.006), (0.162, -0.040), (0.110, -0.040)], [0, 0.012, 0.006, 0.005, 0.005, 0.006, 0], 4)
        o = self.loc(s * EC, y, 0)
        self.P("tour", plaque(c, 0.088, o, self.TU * s, Y, ch=0.004), "laque")
        self.P("tour", plaque(crochet, 0.030, o, self.TU * s, Y, ch=0.003), "laque")

    def plaques(self, i0, i1, g):
        """Plaques i0 à i1 de la pile, d'un seul tenant, avec leurs étiquettes."""
        PAS, Y0, loc, P = self.PAS, self.Y0, self.loc, self.P
        c = np.array([(-0.135, -0.055), (0.135, -0.055), (0.135, 0.055), (-0.135, 0.055)])
        per = np.r_[0, np.cumsum(np.linalg.norm(np.roll(c, -1, 0) - c, axis=1))]
        niv = [(k, h) for i in range(i0, i1) for k, h in ((0.985, i * PAS), (1, i * PAS + 0.0015), (1, (i + 1) * PAS - 0.0025), (0.985, (i + 1) * PAS - 0.001))]
        V = [loc(-x * k, Y0 + h, NC + y * (1 - (1 - k) * 2.2)) for k, h in niv for x, y in c]
        F, UV = [], []
        for r in range(len(niv) - 1):
            for j in range(4):
                m = (j + 1) % 4
                F.append((r * 4 + j, r * 4 + m, r * 4 + 4 + m, r * 4 + 4 + j))
                UV.append([(per[j], niv[r][1]), (per[j + 1], niv[r][1]), (per[j + 1], niv[r + 1][1]), (per[j], niv[r + 1][1])])
        n = len(V) - 4
        F += [(3, 2, 1, 0), (n, n + 1, n + 2, n + 3)]
        UV += [[(x + 0.2, y - 0.1) for x, y in c[::-1]], [(x + 0.5, y - 0.1) for x, y in c]]
        P(g, Piece(V, F, UV), "fonte", dens=0.7)
        for i in range(i0, i1):  # étiquette et trou de goupille de chaque plaque
            for a, l, m in ((-0.052, 0.024, "blanc"), (0.026, 0.010, "gris")):
                P(g, aplat([(-l / 2, -0.004), (l / 2, -0.004), (l / 2, 0.004), (-l / 2, 0.004)], loc(a, Y0 + (i + 0.47) * PAS, NC + 0.0556), self.TU, Y), m, dens=0.3)

    def pile(self):
        """Plaques fixes et tiges (tour), puis plaques soulevées, tige, tête et goupille (groupe mobile « pile »)."""
        P, loc, yt = self.P, self.loc, self.yt
        self.plaques(0, self.NP - self.LEV, "tour")
        self.plaques(self.NP - self.LEV, self.NP, "pile")
        yh, ht = self.Y0 + self.NP * self.PAS, 1.560 + self.haut
        for a in (-0.1035, 0.1035):
            P("tour", cylindre(loc(a, 0.160 + self.base, NC), loc(a, ht, NC), 0.0095, 10), "chrome")
            P("pile", cylindre(loc(a, yh, NC), loc(a, yh + 0.030, NC), 0.017, 12), "caoutchouc", dens=0.6)
        P("tour", balaye([loc(-0.16, ht + 0.005, NC), loc(0.16, ht + 0.005, NC)], rect(0.05, 0.020, 0.004, 1), Y), "noir", dens=0.4)
        P("pile", cylindre(loc(0, yh, NC), loc(0, yt, NC), 0.011, 10), "chrome", dens=0.6)
        P("pile", pave(loc(0, yt, NC), (0.105, 0.088, 0.066), -self.TU, Y, r=0.024, ch=0.004), "laque")
        P("pile", cylindre(loc(0.04, yt + 0.004, NC + 0.03), loc(0.155, yt + 0.004, NC + 0.03), 0.0075, 8), "chrome", dens=0.7)
        P("pile", tourne([(0.012, 0), (0.016, 0.004), (0.016, 0.016), (0.011, 0.022), (0, 0.023)], loc(0.150, yt + 0.004, NC + 0.03), self.TU, 12), "laque", dens=0.7)
        yg = self.Y0 + (self.NP - self.LEV + 0.5) * self.PAS
        P("pile", cylindre(loc(0, yg, NC + 0.050), loc(0, yg, NC + 0.086), 0.0075, 8), "chrome", dens=0.5)
        P("pile", tourne([(0.013, 0), (0.019, 0.006), (0.019, 0.020), (0.012, 0.028), (0, 0.029)], loc(0, yg, NC + 0.082), self.TN, 14), "jaune")

    def fiche(self, a=-0.157, y=1.053):
        """Fiche d'exercice : panneau noir, triangle jaune, deux dessins et un texte réduits à des aplats."""
        P, TU, O = self.P, self.TU, self.loc(a, y, 0.020)
        P("tour", plaque(contour([(-0.070, -0.170), (0.070, -0.170), (0.070, 0.170), (-0.070, 0.170)], 0.008, 2), 0.008, O, -TU, Y), "laque")

        def dessin(pts, mat, n=0.0046):
            P("tour", aplat(pts, O + self.TN * n, TU, Y), mat, dens=0.3)

        def cadre(x0, x1, y0, y1):
            return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]

        dessin([(-0.062, 0.159), (0.012, 0.159), (-0.062, 0.082)], "jaune")
        for h in (0.065, -0.041):
            dessin(cadre(0.002, 0.050, h - 0.040, h - 0.032), "gris")                                                  # base de la machine
            dessin([(0.038, h - 0.034), (0.046, h - 0.034), (0.050, h + 0.030), (0.042, h + 0.030)], "gris")           # dossier
            dessin([(0.018, h - 0.012), (0.036, h - 0.012), (0.040, h + 0.026), (0.026, h + 0.026)], "jaune", 0.0052)  # buste
            dessin(cadre(-0.014, 0.022, h - 0.014, h - 0.004), "blanc", 0.0056)                                        # cuisses
            dessin(cadre(0.026, 0.040, h + 0.030, h + 0.045), "blanc")                                                 # tête
        dessin(cadre(-0.054, 0.054, -0.145, -0.101), "gris")
