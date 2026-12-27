"""Architecture commune aux mondes : maisons, tours, remparts, statues, vasques, bannières. Devant = +z, posé sur y = 0."""
from forge import *

QUATRE = [(math.sin(a), math.cos(a), a) for a in np.arange(4) * TAU / 4]


def rangee(n, l, fn):
    """n copies réparties sur une longueur l, centrées. fn(i, x) -> pièce."""
    return [fn(i, ((i + .5) / n - .5) * l) for i in range(n)]


def maison(R, l=2.6, p=2.0, h=1.5, toitc=0xc8553a, mur=0xf0e2c4, bois=0x7a4f2e, rangs=5, tuiles=7, fenetre=0xffd27a, eclat=.55, simple=False):
    """Maison à colombages. simple : pour les quartiers vus de loin."""
    b, q = lin(bois), []; q.append(bloc(l + .16, .34, p + .16, 0x9a9088, .05)); q.append(bloc(l, h, p, mur, .03).pose((0, .3, 0)))
    if not simple:
        for sx in (-1, 1):
            for sz in (-1, 1): q.append(bloc(.15, h + .02, .15, b, .02).pose((sx * l / 2, .3, sz * p / 2)))
            q.append(bloc(.1, .1, p, b, .015).pose((sx * l / 2, .3 + h * .52, 0)))
        for sz in (-1, 1): q.append(bloc(l, .1, .1, b, .015).pose((0, .3 + h * .52, sz * p / 2)))
    q.append(comble(R, l, p, .3 + h, p * .62, toitc, rangs, tuiles, mur, b if not simple else None))
    if not simple or R.random() < .5: q.append(bloc(.34, .9, .34, 0x9a8a80, .04).pose((l * .26, .3 + h + p * .34, p * .14)))
    f = lin(fenetre); o = .3 + h * .36
    for sx, sz in ((-.24, 1), (.24, 1), (-.24, -1), (.24, -1)):
        if simple: X, Z = sx * l, sz * (p / 2 + .012); w = [(X - .17 * sz, o, Z), (X + .17 * sz, o, Z), (X + .17 * sz, o + .44, Z), (X - .17 * sz, o + .44, Z)]; q.append(quads([w], f, eclat))
        else: q.append(bloc(.36, .42, .06, f, .02, w=eclat).pose((sx * l, o, sz * p / 2))); q.append(bloc(.46, .07, .1, b, .01).pose((sx * l, o + .42, sz * (p / 2 + .02))))
    if not simple: q.append(bloc(.44, .78, .07, 0x6b4327, .02).pose((0, .3, p / 2)))
    return groupe(*q)


def comble(R, l, p, y, H, toitc, rangs, tuiles, mur, bois=None, deborde=.5):
    """Toit à deux pentes, en rangs de tuiles irrégulières, avec ses pignons."""
    c = lin(toitc); T, K, q = [], [], []
    for sz in (-1, 1):
        for i in range(rangs):
            u0, u1 = i / rangs, (i + 1) / rangs; a0, a1 = (1.22 - 1.22 * u0) * p / 2, (1.22 - 1.22 * u1) * p / 2 - .02; y0, y1 = y - .16 + (H + .16) * u0 + .05, y - .16 + (H + .16) * u1
            for j in range(tuiles): x0, x1 = (-.5 + j / tuiles) * (l + deborde), (-.5 + (j + 1) / tuiles) * (l + deborde); w = [(x0, y0, sz * a0), (x1, y0, sz * a0), (x1, y1, sz * a1), (x0, y1, sz * a1)]; T.append(w if sz > 0 else w[::-1]); K.append(c * R.uniform(.82, 1.16))
    q.append(quads(T, np.clip(K, 0, 1)))
    for sx in (-1, 1):
        w = [(sx * l / 2, y, p / 2), (sx * l / 2, y, -p / 2), (sx * l / 2, y + H, 0)]; q.append(Piece(w, [(0, 1, 2) if sx > 0 else (0, 2, 1)], lin(mur) * .9))
        if bois is not None: q.append(bloc(.12, .12, .3, bois, .02).pose((sx * (l / 2 + .2), y + H - .05, 0)))
    return groupe(*q)


def creneaux(l, p, c, pas_=.62, h=.42, b=.05):
    """Merlons sur les deux bords d'un mur de longueur l (axe x) et d'épaisseur p."""
    n = max(1, int(round(l / pas_ / 2))); return groupe(*[x for sz in (-1, 1) for x in rangee(n, l, lambda i, x: bloc(l / n * .56, h, .22, lin(c) * 1.05, b).pose((x, 0, sz * (p / 2 - .11))))])


def rempart(R, l, h, p, c, bandeau=None, meurt=True):
    """Pan de muraille droit : talus, assises, corniche, merlons."""
    c = lin(c); q = [bloc(l, h * .16, p * 1.35, c * .82, .1), bloc(l, h, p, c, .05, bas=c * .62), bloc(l, .24, p * 1.28, c * 1.08, .06).pose((0, h - .1, 0)), creneaux(l, p * 1.28, c).pose((0, h + .14, 0))]
    for y in (.38, .66):
        for sz in (-1, 1): q += rangee(max(1, int(l / 1.4)), l, lambda i, x: bloc(R.uniform(.5, .9), .16, .06, c * R.uniform(.88, 1.14), .02).pose((x + R.uniform(-.3, .3), h * y, sz * p / 2)))
    if meurt: q += [bloc(.12, .62, .05, c * .22, .01).pose((x, h * .5, sz * (p / 2 + .01))) for x in ((-.25 * l, .25 * l) if l > 3 else (0,)) for sz in (-1, 1)]
    if bandeau is not None: q.append(bloc(l, .12, p * 1.32, bandeau, .03).pose((0, h - .34, 0)))
    return groupe(*q)


def tourelle(R, r, h, c, toitc, n=10, or_=0xf0b840, etages=3, rangs=5, fenetre=0xffcf7a, eclat=.55, pointe=2.5, ry=0.0):
    """Tour ronde : fruit, bandeaux, encorbellement, merlons, toit de tuiles, épi doré."""
    c = lin(c); K = [c * .74, c * .96, c * 1.0, c * 1.1, c * 1.02]; q = [tour([(r * 1.22, 0), (r * 1.02, h * .10), (r * .95, h * .80), (r * 1.20, h * .87), (r * 1.20, h * .95)], n, np.array(K[:4]), jit=.05, rnd=R)]
    q += [bloc(TAU * r * 1.2 / n * .52, .16 * r + .16, .2, c * 1.12, .04).pose((r * 1.12 * math.sin(a), h * .95, r * 1.12 * math.cos(a)), a) for a in (np.arange(n) + .5) / n * TAU]
    q.append(tour([(r * 1.04, h * .42), (r * 1.04, h * .42 + .16)], n, c * 1.12, bouche=True)); q.append(toit(r * 1.12, r * pointe, n, toitc, rangs, R, .3).pose((0, h * .95 + .05, 0)))
    y = h * .95 + r * pointe; q.append(tour([(.02, 0), (.10 * r + .05, .12), (.10 * r + .05, .26), (.03, .4), (.015, .55 * r + .5)], 5, or_).pose((0, y - .08, 0)))
    f = lin(fenetre)
    for e in range(etages):
        yy = h * (.22 + .5 * e / max(1, etages - 1)); rr = r * (1.0 - .07 * (.22 + .5 * e / max(1, etages - 1)))
        for a in (e * .9 + np.arange(3) * TAU / 3 + ry): q.append(bloc(.20 * r + .10, .42 * r + .12, .1, f, .03, w=eclat).pose((rr * math.sin(a), yy, rr * math.cos(a)), a)); q.append(bloc(.28 * r + .12, .08, .16, c * 1.2, .02).pose((rr * math.sin(a), yy + .42 * r + .12, rr * math.cos(a)), a))
    return groupe(*q)


def flamme(R, e=1.0, c=0xffb060):
    """Trois langues de feu ; la couche « feu » les fait danser."""
    V, F, W = [], [], []
    for i in range(4):
        a = i * 2.4; o = np.array([math.sin(a), 0, math.cos(a)]) * .10 * (i > 0) * e; h = (1.0 if i == 0 else R.uniform(.5, .75)) * e; r = (.26 if i == 0 else .15) * e
        for y, k in ((0, .75), (.28, 1.0), (.62, .55), (1.0, 0)):
            V += [o + [math.sin(b) * r * k, y * h, math.cos(b) * r * k] for b in np.arange(5) / 5 * TAU]; W += [y] * 5
        s = i * 20; F += [t for m in range(3) for j in range(5) for t in ((s + m * 5 + j, s + m * 5 + (j + 1) % 5, s + m * 5 + 5 + (j + 1) % 5), (s + m * 5 + j, s + m * 5 + 5 + (j + 1) % 5, s + m * 5 + 5 + j))]
    return Piece(V, F, lin(c), None, W)


def vasque(R, c, h=1.6, or_=0xd9a441, e=1.0):
    """Pied de pierre et coupe ; la flamme se pose à (0, h + .22·e, 0)."""
    c = lin(c); return groupe(tour([(.52 * e, 0), (.46 * e, .16), (.20 * e, .3), (.16 * e, h * .8), (.26 * e, h * .86)], 7, np.array([c * .8, c, c, c * 1.1])), tour([(.22 * e, h * .86), (.52 * e, h + .16 * e), (.56 * e, h + .26 * e), (.44 * e, h + .22 * e), (.1, h + .12 * e)], 9, or_, bouche=False))


def banniere(R, h=4.0, l=1.0, c=0x6b3fb0, c2=0xf0b840, tombe=.62, mat=0xb98a4a, n=6):
    """(mât, tissu) : le tissu ondule, attaché par le haut."""
    c, c2 = lin(c), lin(c2); q = [tube([[0, 0, 0], [0, h, 0]], [.07, .05], 5, mat), bloc(l * 1.12, .07, .07, mat, .015).pose((0, h - .25, .06)), tour([(.02, 0), (.10, .1), (.10, .2), (.01, .45)], 5, c2).pose((0, h, 0))]; V, F, C, N, W = [], [], [], [], []
    for i in range(n + 1):
        u = i / n; y = h - .24 - u * h * tombe
        for j in range(5):
            v = j / 4 - .5; pointe = (.5 - abs(v)) * l * .55 * (i == n); V.append((v * l, y - pointe, .09)); k = c2 if abs(v) > .4 or i in (1,) else c; C.append(k * (1.05 - .15 * u)); N.append((0, .25, 1)); W.append(.62 * u)
    for i in range(n):
        for j in range(4): a = i * 5 + j; F += [(a, a + 5, a + 6), (a, a + 6, a + 1)]
    for sx in (-1, 1):                                                                       # emblème : losange doré
        k = len(V); y = h - .24 - h * tombe * .48; V += [(0, y + .26 * l, .10), (sx * .17 * l, y, .10), (0, y - .26 * l, .10)]; C += [c2 * 1.1] * 3; N += [(0, .25, 1)] * 3; W += [.40 * .62, .48 * .62, .56 * .62]; F.append((k, k + 1, k + 2) if sx < 0 else (k, k + 2, k + 1))
    return groupe(*q), Piece(V, F, np.clip(C, 0, 1), np.array(N) / 1.031, W)


def escalier(l, h, p, n, c, joues=True):
    """Descend vers +z depuis y = 0."""
    c = lin(c); q = [bloc(l, h * (1 - i / n) , p / n + .04, c * (1.0 if i % 2 else .94), .035).pose((0, -h, (i + .5) * p / n)) for i in range(n)]
    if joues: q += [bloc(.5, h * (1 - (i + .4) / 4) + .5, p / 4 * 1.02, c * 1.04, .06).pose((sx * (l / 2 + .22), -h, (i + .5) * p / 4)) for i in range(4) for sx in (-1, 1)]
    return groupe(*q)


def balustre(c, h=.62): c = lin(c); return tour([(.10, 0), (.10, .07), (.055, .14), (.115, .30), (.05, .50), (.09, h)], 6, c, bouche=False)


def balustrade(l, c, or_=None, pas_=.5):
    """Balustrade droite de longueur l (axe x), hauteur .95."""
    c = lin(c); n = max(1, int(round(l / pas_))); return groupe(bloc(l, .16, .42, c * .9, .04), *[x.pose((0, .15, 0)) for x in rangee(n, l, lambda i, x: balustre(c).pose((x, 0, 0)))], bloc(l, .15, .38, c * 1.06, .05).pose((0, .77, 0)))


def colonne(R, h, r, c, n=9, casse=False, cannele=True):
    c = lin(c); q = [bloc(r * 2.8, r * .55, r * 2.8, c * .92, .05), tour([(r * 1.25, r * .5), (r * 1.25, r * .8), (r, r * 1.0)], n, c)]; m = max(2, int(h / 1.1)); y = r
    for i in range(m):
        d = (h - r * 1.6) / m; q.append(tour([(r * (1 - .02 * i), y), (r * (1 - .02 * i), y + d * .97), (r * (.93 - .02 * i), y + d)], n, c * R.uniform(.9, 1.08), ry=R.uniform(-.05, .05), jit=.05, rnd=R)); y += d
    if not casse: q += [tour([(r * .95, y), (r * 1.45, y + r * .5)], n, c * 1.05), bloc(r * 3.1, r * .45, r * 3.1, c * 1.08, .05).pose((0, y + r * .5, 0))]
    return groupe(*q)


def arche(R, l, h, p, c, n=11, clef=None):
    """Arc plein cintre en claveaux entre deux piliers ; l : ouverture, h : hauteur des piliers."""
    c = lin(c); r = l / 2 + .32; q = [bloc(.72, h, p, c, .06, bas=c * .65).pose((s * r, 0, 0)) for s in (-1, 1)]
    for i in range(n): t = (i + .5) / n * math.pi; q.append(bloc(r * math.pi / n * 1.10, .66, p * (1.12 if clef is not None and i == n // 2 else 1), (c if clef is None or i != n // 2 else lin(clef)) * R.uniform(.92, 1.1), .05).pose((-math.cos(t) * r, h + math.sin(t) * r - .30, 0), rz=t - math.pi / 2))
    return groupe(*q)


def gardien(R, c, or_=0xd9a441, yeux=0xffd27a, cornes=False, eclat=.8):
    """Statue de chevalier en robe, mains posées sur l'épée ; environ 5 de haut sans socle."""
    c = lin(c); d = c * .78; o = lin(or_); q = [tour([(1.02, 0), (.92, .35), (.70, 1.5), (.60, 2.35), (.74, 3.05), (.62, 3.45), (.26, 3.62)], 9, np.array([d, c, c, c * 1.05, c * 1.08, c]), jit=.06, rnd=R), tour([(.655, 2.22), (.665, 2.42)], 9, o)]
    for i in range(7): a = -1.1 + i * .366; q.append(bloc(.12, 1.9, .10, c * (.8 if i % 2 else 1.1), .03).pose((math.sin(a) * .80, .14, math.cos(a) * .80), a, rx=-.13))      # plis
    for s in (-1, 1):
        v, f = boule(1); q.append(Piece(v * [.42, .34, .40] + [s * .74, 3.26, 0], f, c * 1.1)); q.append(tour([(.44, -.02), (.47, .10), (.3, .2)], 8, o).pose((s * .76, 3.32, 0), rz=-s * .25))
        q.append(tube([[s * .84, 3.16, .02], [s * .80, 2.55, .42], [s * .12, 2.42, .86]], [.23, .20, .15], 7, c)); q.append(tour([(.17, 0), (.21, .3)], 7, d).pose((s * .30, 2.44, .78), rz=s * 1.25))
    q += [bloc(.17, 2.35, .07, lin(0xd8dde6) if not cornes else c * 1.15, .03).pose((0, .02, .92)), bloc(.62, .12, .14, o, .03).pose((0, 2.28, .92)), tour([(.055, 0), (.055, .32), (.11, .36), (.11, .48), (.03, .54)], 6, o).pose((0, 2.38, .92))]
    q += [tour([(.30, 0), (.38, .22), (.38, .52), (.27, .74), (.08, .84)], 8, np.array([c * .95, c * 1.05, c * 1.1, c * 1.12]), ry=.2).pose((0, 3.58, .04)), bloc(.10, .62, .12, o, .03).pose((0, 3.74, .40), rx=-.08)]
    q += [bloc(.17, .055, .05, yeux, .01, w=eclat).pose((s * .15, 4.00, .375), s * .25) for s in (-1, 1)]
    if cornes: q += [tube([[s * .30, 4.10, 0], [s * .72, 4.28, -.02], [s * .92, 4.75, .06]], [.12, .09, .02], 6, o) for s in (-1, 1)]
    else: q += [tour([(.40, 4.18), (.42, 4.30)], 8, o)] + [tour([(.06, 0), (.005, .24)], 4, o).pose((.40 * math.sin(a), 4.28, .04 + .40 * math.cos(a))) for a in np.arange(8) / 8 * TAU]
    q.append(quads([[(-.72, 3.35, -.36), (-.98, .15, -.95), (.98, .15, -.95), (.72, 3.35, -.36)], [(.72, 3.35, -.30), (.98, .15, -.88), (-.98, .15, -.88), (-.72, 3.35, -.30)]], d))
    return groupe(*q)


def bateau(R, e=1.0, voile=0xf6e8cc, coque=0x7a4a2a, raie=0x6b3fb0):
    """(coque, voiles)."""
    c = lin(coque); S = [(-2.6, .35, 1.35), (-1.6, .78, .92), (0, .92, .78), (1.5, .74, .86), (2.7, .06, 1.32)]; V, F = [], []
    for x, l, y in S: V += [(x, y, l), (x, y - .1, l * 1.05), (x * .9, -.25, l * .35), (x * .9, -.25, -l * .35), (x, y - .1, -l * 1.05), (x, y, -l)]
    for i in range(4):
        for j in range(5): a = i * 6 + j; F += [(a, a + 1, a + 7), (a, a + 7, a + 6)]
    q = [Piece(V, F, np.array([c * k for k in (1.5, 1.2, .6, .6, 1.2, 1.5)] * 5)), quads([[(-2.4, .62, .3), (-2.4, .62, -.3), (2.2, .62, -.1), (2.2, .62, .1)][::-1], [(-1.6, .62, .74), (1.5, .62, .70), (1.5, .62, -.70), (-1.6, .62, -.74)]], lin(0xb98a55)), Piece([(-2.6, 1.35, .35), (-2.6, 1.35, -.35), (-2.34, -.25, -.12), (-2.34, -.25, .12)], [(0, 1, 2), (0, 2, 3)], c), tube([[0, .4, 0], [0, 4.4, 0]], [.10, .05], 6, 0x6b4327), tube([[0, 3.7, -1.35], [0, 3.7, 1.35]], .05, 5, 0x6b4327), tube([[2.5, 1.2, 0], [3.6, 1.8, 0]], [.07, .03], 5, 0x6b4327)]
    V, F, C, N, W = [], [], [], [], []; n = 5
    for i in range(n + 1):
        for j in range(5): u, w = i / n, j / 4 - .5; g = math.sin(u * math.pi) * .6 * (1 - (2 * w) ** 2 * .5); V.append((.12 + g, 3.68 - u * 2.35, w * 2.6 * (1 + .08 * u))); C.append(lin(raie if i == 2 else voile)); N.append((1, .1, 0)); W.append(.25 * math.sin(u * math.pi))
    for i in range(n):
        for j in range(4): a = i * 5 + j; F += [(a, a + 5, a + 6), (a, a + 6, a + 1)]
    return groupe(*q).pose(e=e), Piece(V, F, C, N, W).pose(e=e)
