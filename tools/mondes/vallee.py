"""La Vallée : un matin clair. Le plateau domine une rivière, un village au moulin, un aqueduc en ruine et de hautes montagnes."""
import sys
from batir import *

LEGER = "--leger" in sys.argv
M = Monde("vallee", 11); R = M.rnd
EAU = -6.4; HERBE, HERBE2, ROCHE, MIEL = lin(0x86ab55), lin(0x55884a), lin(0x9a8f86), lin(0xc09a6a)
RIV = chemin([(118, 96), (92, 82), (70, 58), (52, 44), (40, 24), (31, 10), (25, -6), (29, -24), (44, -40), (70, -52), (120, -60)], 160)
BRAS = chemin([(40, 24), (28, 20), (17, 19), (4, 19.5), (-10, 21), (-24, 29), (-34, 44), (-38, 70), (-60, 110)], 140)
ROUTE = chemin([(-11, -4), (-17, -8), (-24, -9), (-33, -16), (-47, -20), (-70, -40)], 90); ROUTE2 = chemin([(33, 30), (24, 26.5), (14, 28), (6, 33), (0, 44), (6, 60)], 90)


def hauteur(x, z):
    r = np.hypot(x, z); d = rectangle(x, z, 11.2, 10.2, 4.5) + bruit(x, z, .17, 3, graine=3) * 1.3
    v = -4.9 + bruit(x, z, .033, 4, graine=5) * 2.6 + bruit(x, z, .12, 3, graine=6) * .7 + pas(42, 115, r) * (9 + 13 * bruit(x, z, .017, 4, graine=8))
    a = np.arctan2(z, x); doux = np.clip(np.cos(a + 2.55), 0, 1) ** 1.5; large = 1.5 + 11 * doux
    v = v + 2.2 * doux * pas(40, 14, r); h = v * pas(0, 1, d / large) - .03
    g = pas(98, 185, r) * (14 + 78 * np.clip(bruit(x, z, .0105, 6, .5, 21, True) + .12, 0, 1) ** 1.35) * (1 - .8 * np.exp(-((a - .72) / .16) ** 2) * pas(150, 110, r)); h = h + g
    for L, l in ((RIV, 4.6), (BRAS, 3.4)):
        q, u = proche(x, z, L); k = pas(l * .55, l + 4.5, q + bruit(x, z, .3, 2, graine=9) * .8); lit = EAU - 1.5 + (pas(.24, .0, u) * 14 if L is RIV else 0); h = np.minimum(h, lit + (np.maximum(h, lit) - lit) * k)
    for L in (ROUTE, ROUTE2):
        q, u = proche(x, z, L); k = pas(2.6, .8, q); h = h - .12 * k
    return h


def couleur(x, y, z, pente, N):
    r = np.hypot(x, z); t = bruit(x, z, .09, 4, graine=31) * .5 + .5; c = mix(HERBE2, HERBE, t); c = mix(c, lin(0xb3b765), pas(.55, .95, bruit(x, z, .045, 3, graine=33) * .5 + .5) * .6); c = mix(c, lin(0x3f7a4c), pas(.52, .8, bruit(x, z, .13, 3, graine=35) * .5 + .5) * .55); c = mix(c, lin(0x4f8a52), pas(60, 130, r) * .5)
    # champs en damier au couchant du plateau et derrière le village
    for cx, cz, ray, an in ((-44, -4, 21, .35), (8, 62, 19, -.5), (52, -14, 13, .9)):
        u, w = (x - cx) * math.cos(an) + (z - cz) * math.sin(an), -(x - cx) * math.sin(an) + (z - cz) * math.cos(an); i, j = np.floor(u / 7.5), np.floor(w / 5.5); s = np.abs(np.sin(i * 12.99 + j * 78.2) * 43758.5) % 1; P = np.array([lin(q) for q in (0xe0c25a, 0xb9cf5c, 0x93ab58, 0xd8a94a, 0xa7c75a, 0xc98f4a)]); f = P[(s * 6).astype(int) % 6]; bord = np.minimum(np.abs(u / 7.5 - np.round(u / 7.5)) * 7.5, np.abs(w / 5.5 - np.round(w / 5.5)) * 5.5)
        c = mix(c, f, pas(ray, ray - 4, np.hypot(x - cx, z - cz)) * pas(.25, .8, bord) * (pente < .5))
    roche = mix(MIEL, ROCHE, pas(40, 130, r)); roche = roche * (1 + .18 * bruit(x * .4, y * 2.2 + z * .4, .5, 3, graine=41))[:, None]; c = mix(c, roche, pas(.62, 1.05, pente + bruit(x, z, .3, 2, graine=42) * .2)); c = mix(c, lin(0xe9f2fb), pas(36, 50, y + bruit(x, z, .08, 3, graine=43) * 9) * pas(1.9, .9, pente))
    q = np.minimum(proche(x, z, RIV)[0], proche(x, z, BRAS)[0]); c = mix(c, lin(0xe2cd94), pas(EAU + 1.1, EAU + .35, y) * (r < 95)); c = mix(c, lin(0x2f6b6a), pas(EAU - .1, EAU - 1.2, y) * (r < 110))
    for L in (ROUTE, ROUTE2):
        q, _ = proche(x, z, L); c = mix(c, lin(0xc9a873), pas(1.5, .7, q + bruit(x, z, .8, 2, graine=44) * .4))
    return c * (1 + .07 * bruit(x, z, .7, 2, graine=45))[:, None]


# ---- sol, falaises, eau
k = 1.35 if LEGER else 1.0
P = semis([13, 30, 58, 120, 270], [.95 * k, 1.15 * k, 2.1 * k, 4.6 * k, 9.5 * k], 2); M.ajoute(relief(P, hauteur, couleur))
sol = lambda x, z: float(hauteur(np.array([x], float), np.array([z], float))[0])
for i in range(150):
    a = i / 150 * TAU; u = np.array([math.cos(a), math.sin(a)]); lo, hi = 6.0, 20.0
    for _ in range(26):
        m = (lo + hi) / 2; lo, hi = (m, hi) if rectangle(*(u * m), 11.2, 10.2, 4.5) + bruit(*(u * m), .17, 3, graine=3) * 1.3 < .55 else (lo, m)
    p = u * lo; bas = sol(*(u * (lo + 2.6)))
    if bas > -3.2: continue
    for e in range(2 if i % 2 else 1):
        q = u * (lo + .15 + e * R.uniform(.9, 1.5)); t = -.10 - e * R.uniform(.9, 2.4) - R.uniform(0, .25); h = t - bas + 1.6; M.ajoute(falaise(R, R.uniform(1.7, 2.7), h, R.uniform(1.4, 2.2), MIEL * R.uniform(.88, 1.12), 0x7ba350 if e == 0 or R.random() < .5 else None), at=(q[0], t, q[1]), ry=-a + R.uniform(-.4, .4))
        if e == 0 and i % 3 == 0:                      # gazon qui déborde
            for _ in range(4): b = u * (lo + R.uniform(.75, 1.15)) + np.array([-u[1], u[0]]) * R.uniform(-.8, .8); M.ajoute(herbes(R, 0x639648, 5, .5, .25), "feuille", at=(b[0], t - .12, b[1]))
Pe = semis([14, 40, 75, 135], [1.6 * k, 1.9 * k, 3.4 * k, 6 * k], 7); nivel = lambda x, z: np.where(proche(x, z, RIV)[1] < .24, EAU + pas(.24, .0, proche(x, z, RIV)[1]) * 14, EAU) * 1.0
def dans(x, z): return (hauteur(x, z) < nivel(x, z) + .5) & (np.minimum(proche(x, z, RIV)[0], proche(x, z, BRAS)[0]) < 11)
def teinte_eau(x, y, z, pente, N): return mix(lin(0x5fd8d0), lin(0x1b7fa6), pas(.1, 1.5, y - hauteur(x, z)))
E = relief(Pe, nivel, teinte_eau, dans); E.w = np.clip((E.v[:, 1] - hauteur(E.v[:, 0], E.v[:, 2])) / 1.6, 0, 1); M.ajoute(E, "eau")

# ---- cascade au fond, chutes depuis le plateau
def chute(x, z, haut, bas, l, a, n=9):
    u, d = np.array([-math.sin(a), 0, math.cos(a)]), np.array([math.cos(a), 0, math.sin(a)]); y = np.linspace(0, 1, n); A = [np.array([x, haut, z]) + d * (1 - (1 - t) ** 2) * (haut - bas) * .16 - [0, (haut - bas) * t ** 1.4, 0] for t in y]; V, F, W = [], [], []
    for i, p in enumerate(A):
        for s in (-1, -.35, .35, 1): V.append(p + u * s * l * (1 + .15 * y[i]) / 2 + d * (.25 if abs(s) < .5 else 0)); W.append(y[i])
    for i in range(n - 1):
        for j in range(3): q = i * 4 + j; F += [(q, q + 1, q + 5), (q, q + 5, q + 4)]
    M.ajoute(Piece(V, F, lin(0xbfeef5), None, W), "chute")
    for _ in range(7): q = A[-1] + u * R.uniform(-.6, .6) * l + d * R.uniform(-.2, .9); M.ajoute(rocher(R, *R.uniform(.7, 1.6, 3), MIEL * .9), at=(q[0], bas - .1, q[2]), ry=R.uniform(0, 6))
chute(11.9, 6.2, -.35, EAU, 1.7, .55); chute(-3.2, 11.6, -.35, EAU, 1.3, 1.5)
for t, l in ((.05, 9), (.115, 8), (.175, 7)):
    p = RIV[int(t * 159)]; q = RIV[int(t * 159) + 3]; a = math.atan2(q[1] - p[1], q[0] - p[0]); y0 = float(nivel(np.array([p[0]]), np.array([p[1]]))[0]); chute(p[0], p[1], y0 + 3.2, y0 - 2.4, l, a)

# ---- maisons, moulin, pont, aqueduc
VILLAGE = [(24.5, 24.5, .5), (28.5, 27.5, .1), (22, 29.5, -.5), (26.5, 32, .9), (31.5, 32, -.2), (18.5, 26.8, .2), (30, 22.5, 1.3), (35.5, 28.5, .6), (20, 34, .3), (25, 37.5, -.6), (33, 37, .2)]
for i, (x, z, a) in enumerate(VILLAGE): M.ajoute(maison(R, R.uniform(2.3, 3.0), R.uniform(1.8, 2.3), R.uniform(1.35, 1.8), [0xc8553a, 0xb7472f, 0xd26a42][i % 3]), at=(x, sol(x, z) - .15, z), ry=a)
x, z = 27.6, 23.6; y = sol(x, z) - .1; M.ajoute(groupe(bloc(1.5, 4.4, 1.5, 0xe9dcc0, .06), bloc(1.7, .2, 1.7, 0x9a9088, .05).pose((0, 4.3, 0)), toit(1.3, 2.4, 4, 0x3f7f9a, 5, R).pose((0, 4.5, 0), math.pi / 4), *[bloc(.42, .8, .08, 0xffd27a, .02, w=.6).pose((.72 * math.sin(a), 3.1, .72 * math.cos(a)), a) for a in np.arange(4) * TAU / 4], tour([(.05, 0), (.05, .7)], 5, 0xf0c25a).pose((0, 6.8, 0))), at=(x, y, z), ry=.3)
def moulin(x, z, e=1.0):
    y = sol(x, z) - .1; M.ajoute(groupe(tour([(1.5, 0), (1.42, .5), (1.05, 3.4), (1.12, 3.5), (1.12, 3.7)], 10, [0x9a9088, 0xf3e7cf, 0xe2d3b2, 0xc9b48c], jit=.05, rnd=R), toit(1.3, 1.5, 10, 0xb7472f, 4, R).pose((0, 3.7, 0)), bloc(.6, 1.0, .1, 0x6b4327, .03).pose((0, 0, 1.45)), *[bloc(.36, .42, .1, 0xffd27a, .02, w=.6).pose((1.22 * math.sin(a), 1.9, 1.22 * math.cos(a)), a) for a in (0, 2.1, 4.2)], tour([(.13, 0), (.10, .7)], 6, 0x6b4327).pose((0, 3.55, 1.0), rx=math.pi / 2)), at=(x, y, z), e=e, ry=.75)
    A = [tour([(.24, -.12), (.26, .06), (.10, .24)], 6, 0x8a5a34).pose(rx=math.pi / 2)]
    for i in range(4):
        q = [bloc(.09, 2.7, .09, 0x7a4f2e, .015)]; T, K = [], []
        for j in range(5): T.append([(.08, .5 + j * .44, .03), (.66, .5 + j * .44, .03), (.66, .9 + j * .44, .03), (.08, .9 + j * .44, .03)]); T.append([(.66, .5 + j * .44, .01), (.08, .5 + j * .44, .01), (.08, .9 + j * .44, .01), (.66, .9 + j * .44, .01)]); K += [lin(0xf6ead0) * R.uniform(.9, 1.05)] * 2
        q.append(quads(T, np.clip(K, 0, 1))); A.append(groupe(*q).pose(rz=i * TAU / 4))
    s, c = math.sin(.75), math.cos(.75); M.objet("moulin", groupe(*A).pose(e=e), (x + s * 1.72 * e, y + 3.55 * e, z + c * 1.72 * e), tourne="z", vitesse=.55, ry=.75)
moulin(13.5, 33.5, 1.25); moulin(-31, -7, 1.15)
def pont(a, b, l=1.6):
    a, b = np.array(a, float), np.array(b, float); D = math.dist(a, b); an = math.atan2(b[0] - a[0], b[1] - a[1]); n = 14; y = max(sol(*a), sol(*b)) + .1; q = []
    for i in range(n):
        u = (i + .5) / n; h = math.sin(u * math.pi) * 1.0; q.append(bloc(l, .34, D / n * 1.04, lin(0xb8aa94) * R.uniform(.9, 1.1), .05).pose((0, h - .3, (u - .5) * D)))
        for s in (-1, 1): q.append(bloc(.2, .46, D / n * .92, lin(0xcabda6) * R.uniform(.9, 1.1), .05).pose((s * l / 2, h, (u - .5) * D)))
    for u in (.3, .7):
        q.append(bloc(l * 1.1, 4.0, .8, 0xa89a86, .08).pose((0, -3.6, (u - .5) * D)))
    M.ajoute(groupe(*q), at=((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2), ry=an)
pont((22.5, 14.2), (25.8, 21.2)); pont((-22, 22.5), (-26.5, 32))
def aqueduc(a, b, n, h, casse=()):
    a, b = np.array(a, float), np.array(b, float); an = math.atan2(b[0] - a[0], b[1] - a[1]); D = math.dist(a, b) / n; c = lin(0xd3bf98)
    for i in range(n + 1):
        p = a + (b - a) * i / n; y = sol(*p) - .6; H = h - y; q = [bloc(1.7, .8, 1.7, c * .85, .1), bloc(1.25, H, 1.25, c, .1, bas=c * .6)]
        if i in casse: q = [bloc(1.7, .8, 1.7, c * .85, .1), bloc(1.25, H * R.uniform(.35, .6), 1.25, c, .22, bas=c * .6)]
        M.ajoute(groupe(*q), at=(p[0], y, p[1]), ry=an)
        if i == n or i in casse or i + 1 in casse:
            for _ in range(5): s = p + R.uniform(-2.5, 2.5, 2); M.ajoute(rocher(R, *R.uniform(.6, 1.5, 3), c * .95, 14), at=(s[0], sol(*s), s[1]), ry=R.uniform(0, 6))
            if i == n or i in casse: continue
        m = p + (b - a) / n / 2; q = []; r = D / 2 - .5; w = 9
        for j in range(w): t = (j + .5) / w * math.pi; q.append(bloc(1.15, .62, r * math.pi / w * 1.12, c * R.uniform(.9, 1.1), .06).pose((0, h - r + math.sin(t) * r - .05, -math.cos(t) * r), rx=-(t - math.pi / 2)))
        for j in range(4): q.append(bloc(1.25, .62, D / 4 * .985, c * R.uniform(.92, 1.08), .06).pose((0, h + .5, (j - 1.5) * D / 4)))
        for s in (-1, 1): q.append(bloc(.24, .4, D * .99, c * 1.05, .04).pose((s * .52, h + 1.1, 0)))
        if i + 1 not in casse: M.ajoute(groupe(*q), at=(m[0], 0, m[1]), ry=an)
aqueduc((47, 8), (12, 49), 9, 3.6, (3, 7)); aqueduc((-60, 8), (-34, -48), 9, 3.8, (4, 5))

# ---- végétation
gros = [arbre(R, 5.4, touffes=9, n=20 if LEGER else 36, noyau=0 if LEGER else 1, feuille=c) for c in (0x5f9840, 0x4c8a48, 0x7aa146)]; moyens = [arbre(R, 4.2, touffes=6, n=10 if LEGER else 17, noyau=0, feuille=c, racines=0, pans=5) for c in (0x4f8c44, 0x669c46, 0x437f4c, 0x8aa64e)]; rose = arbre(R, 4.4, touffes=9, n=20 if LEGER else 34, feuille=0xe89ab4, tronc=0x5a3f38); pins = [sapin(R, 5.2, etages=6, n=9, feuille=c) for c in (0x3d7d58, 0x2f6d50)]
loin = []
for c in (0x4a8048, 0x5a8c4a, 0x3a7250):
    v, f = boule(1); q = [Piece(v * [1.25, 1.15, 1.25] * (1 + R.uniform(-.13, .13, (len(v), 1))) + [0, 1.35, 0], f, np.clip(mix(lin(c) * .45, lin(c) * 1.2, v[:, 1] * .5 + .5), 0, 1), v, .3)]; v, f = boule(0); q.append(Piece(v * .8 + [.9, .9, .3], f, lin(c), v, .3)); loin.append(groupe(*q))
cone = [Piece(np.vstack([[(math.sin(a) * r, y, math.cos(a) * r) for a in np.arange(6) / 6 * TAU] for r, y in ((1.05, .3), (.42, 1.7))] + [[(0, 3.3, 0)]]), [(i, (i + 1) % 6, 6 + (i + 1) % 6) for i in range(6)] + [(i, 6 + (i + 1) % 6, 6 + i) for i in range(6)] + [(6 + i, 6 + (i + 1) % 6, 12) for i in range(6)], np.repeat([lin(c) * .5, lin(c), lin(c) * 1.4], [6, 6, 1], 0), np.vstack([[(math.sin(a), .5, math.cos(a)) for a in np.arange(6) / 6 * TAU]] * 2 + [[(0, 1, 0)]]), .3) for c in (0x3d7d58, 0x35705a)]
def libre(x, z, eau=2.2): h = sol(x, z); return h > EAU + .8 and min(proche(np.array([x]), np.array([z]), L)[0][0] for L in (ROUTE, ROUTE2)) > 1.8 and all(math.hypot(x - a, z - b) > 2.6 for a, b, _ in VILLAGE) and math.hypot(x - 13.5, z - 33.5) > 3 and math.hypot(x + 31, z + 7) > 3
def pentu(x, z): return abs(sol(x + .6, z) - sol(x - .6, z)) + abs(sol(x, z + .6) - sol(x, z - .6))
posees = []
def place(n, r0, r1, seuil, fn, ecart, essais=9):
    k = 0
    for _ in range(n * essais):
        a, r = R.uniform(0, TAU), math.sqrt(R.uniform(r0 * r0, r1 * r1)); x, z = r * math.cos(a), r * math.sin(a)
        if rectangle(x, z, 11.6, 10.6, 4.5) < 1.6 or bruit(x, z, .05, 3, graine=61) < seuil or not libre(x, z) or pentu(x, z) > 1.1 or any((x - p) ** 2 + (z - q) ** 2 < ecart ** 2 for p, q in posees[-260:]): continue
        fn(x, sol(x, z), z); posees.append((x, z)); k += 1
        if k >= n: break
place(22, 15, 34, -.35, lambda x, y, z: M.plante(gros[R.integers(3)], (x, y - .1, z), R.uniform(0, 6), R.uniform(.8, 1.15)), 3.4)
place(44 if LEGER else 82, 18, 58, -.05, lambda x, y, z: M.plante(moyens[R.integers(4)] if R.random() < .72 else pins[R.integers(2)], (x, y - .1, z), R.uniform(0, 6), R.uniform(.75, 1.3)), 2.3)
place(190 if LEGER else 380, 52, 125, .0, lambda x, y, z: M.ajoute((loin[R.integers(3)] if y < 9 + R.uniform(-3, 3) else cone[R.integers(2)]), "feuille", (x, y - .1, z), R.uniform(0, 6), R.uniform(1.1, 2.0)), 2.6, 5)
for x, z, e in ((-9.6, -9.0, .92), (-12.6, 8.6, .8), (10.8, -9.6, .85)): M.plante(rose if x > 0 or z > 0 else gros[0], (x, sol(x, z) - .1, z), R.uniform(0, 6), e)

# ---- bord du plateau : bas, sans cacher une case
def bord(x, z): return rectangle(x, z, 7.5, 5, 0) > 1.7 and rectangle(x, z, 11.2, 10.2, 4.5) < -.5
for _ in range(520 if LEGER else 900):
    x, z = R.uniform(-11, 11), R.uniform(-10, 10)
    if not bord(x, z): continue
    c = "feuille" + ("" if abs(z) > 9.4 or abs(x) > 9.4 and abs(z) < 4 else "-10"); q = R.random()
    if q < .62: M.ajoute(herbes(R, [0x7ba350, 0x93ab58, 0x639648][R.integers(3)], 5, R.uniform(.18, .34), .14), c, (x, -.02, z))
    elif q < .86: M.ajoute(fleur(R, [0xff7a9a, 0xfff6ea, 0xffc23d, 0xb58aff, 0xff9a5a][int(bruit(x, z, .2, 2, graine=71) * 5 + 7) % 5], h=R.uniform(.18, .32)), c, (x, -.02, z), R.uniform(0, 6))
    elif q < .93: M.ajoute(feuilles(R, (0, .16, 0), R.uniform(.2, .38), 0x4f8c44, 18, .5, .75, w=.3), c, (x, -.02, z))
    else: M.ajoute(rocher(R, *R.uniform(.25, .7, 3), MIEL * 1.02, 14, 0x7ba350), "pierre" + c[7:], (x, -.03, z), R.uniform(0, 6))
# ---- la vieille terrasse des duels : dalles usées, bornes gravées aux quatre angles
PIERRE = lin(0xb9ab90)
def dalle(R, l, p, i, r): return bloc(l * R.uniform(.93, 1), .22, p * R.uniform(.93, 1), PIERRE * R.uniform(.80, 1.10) * [1, 1.0, .97 + .06 * R.random()], .045)
def borne(R):
    h = R.uniform(.8, 1.15); c = PIERRE * .95; q = [bloc(1.0, .26, 1.0, c * .85, .06), bloc(.62, h, .62, c, .09, bas=c * .6).pose((0, .24, 0), rz=R.uniform(-.03, .03)), bloc(.78, .2, .78, c * 1.08, .06).pose((0, .22 + h, 0))]
    for a in range(4): q.append(bloc(.16, .34, .03, 0x7fe0c8, .01, w=.42).pose((.315 * math.sin(a * TAU / 4), .24 + h * .32, .315 * math.cos(a * TAU / 4)), a * TAU / 4))
    q.append(feuilles(R, (R.uniform(-.25, .25), .30 + h, .1), .26, 0x4f8c44, 12, .5, .5, w=0, noyau=0)); return [('pierre', groupe(*q[:-1])), ('feuille', q[-1])]
terrasse(M, dalle, 2, (.04, .42), dy=.022, penche=.012, coins=borne)
for i in range(5): a = i / 5 * TAU + .3; M.ajoute(bloc(.42, R.uniform(.5, 1.15), .3, 0xb8ad9c, .07), at=(-12.0 + math.sin(a) * .95 * .8, -.05, 6.6 + math.cos(a) * .95 * .8), ry=a + R.uniform(-.2, .2), rz=R.uniform(-.12, .12))      # petit cercle de pierres

# ---- montagnes flottantes et nuages
def ilot(x, y, z, e, chutes=True):
    q = [falaise(R, 6 * e, 5.5 * e, 5 * e, ROCHE * 1.05, 0x7ba350, 9, 4), falaise(R, 3.5 * e, 7.5 * e, 3 * e, ROCHE * .95, None, 7, 4).pose((.4 * e, -.6 * e, .2 * e))]; q[0].v[:, [0, 2]] *= (1 - .75 * pas(0, -5.5 * e, q[0].v[:, 1]))[:, None]; q[1].v[:, [0, 2]] *= (1 - .85 * pas(0, -8 * e, q[1].v[:, 1]))[:, None]; M.ajoute(groupe(*q), at=(x, y, z), ry=R.uniform(0, 6))
    for _ in range(5): a = R.uniform(0, 6); M.plante(moyens[R.integers(4)], (x + math.cos(a) * 1.5 * e, y - .1, z + math.sin(a) * 1.4 * e), a, e * R.uniform(.35, .55))
ilot(58, 22, 66, 2.0); ilot(-70, 26, -40, 2.4); ilot(20, 30, 92, 1.8); ilot(-46, 20, 62, 1.6); ilot(84, 27, -30, 2.2)
def nuage(e): q = []; n = R.integers(5, 8); return groupe(*[(lambda v, f: Piece(v * [r * 1.25, r * .78, r] * (1 + R.uniform(-.07, .07, (len(v), 1))) + [x, r * .35 + R.uniform(-.1, .1) * e, R.uniform(-.5, .5) * e], f, 1.0 * np.ones(3) * .97, v, 0))(*boule(1)) for x, r in [((i - n / 2) * e * .95, e * (1.25 - .8 * abs(i / (n - 1) - .5) * 1.6) * R.uniform(.85, 1.1)) for i in range(n)]])
for i in range(15): a = i / 15 * TAU + R.uniform(-.15, .15); r = R.uniform(120, 205); M.ajoute(nuage(R.uniform(6, 13)), "nuage", (r * math.cos(a), R.uniform(24, 58), r * math.sin(a)), -a + math.pi / 2)

SOLEIL = [-.55, .74, -.38]
def ciel(d): return mix(np.array([.62, .80, 1.0]) * .92, np.array([.30, .52, .95]) * 1.0, np.clip(d[:, 1], 0, 1) ** .6) + np.array([.55, .42, .22]) * (np.clip(d @ (np.array(SOLEIL) / np.linalg.norm(SOLEIL)), 0, 1) ** 6)[:, None]
M.infos = {"soleil": SOLEIL, "monde": "vallee"}
cuisson(M, SOLEIL, np.array([1.0, .90, .72]) * 2.35, ciel, rayons=48 if LEGER else 72)
ecrire(M, sys.argv[-1])
