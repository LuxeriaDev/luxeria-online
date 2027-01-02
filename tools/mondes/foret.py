"""La Forêt : la lumière tombe entre des arbres géants. Un temple englouti où dort un visage de pierre ; en face, l'Arbre-Mère, habité et illuminé."""
import sys
from batir import *

LEGER = "--leger" in sys.argv
M = Monde("foret", 37); R = M.rnd
EAU = -2.5; MOUSSE, MOUSSE2, HUMUS, FEUILLES = lin(0x5d8a3e), lin(0x33643c), lin(0x5a4430), lin(0x95602e); PIERRE = lin(0x8c948a); TURQ, OR, SEVE = 0x5ff0d0, 0xd9a441, 0xd8f27a
RUI = chemin([(60, -34), (40, -27), (25, -21), (17, -15.5), (4, -14.5), (-9, -17), (-19, -9), (-20.5, 3), (-17, 13), (-8, 18), (4, 19.5), (13, 24), (15, 36), (28, 60)], 150)
ETANGS = ((-19.5, 14.5, 6.0), (19, -18.5, 5.4), (3, 24.5, 4.6))
TETE, MERE = np.array([17.6, 16.4]), np.array([-23.5, -20.5])
GEANTS = [(20.5, -3.5, 2.5), (-3, -23.5, 2.7), (-22.5, 6.5, 2.4), (-12.5, 25, 2.9), (29, 9, 2.6), (10.5, 31, 2.5), (30.5, -17, 3.0), (12, -29, 2.6), (-32, -4, 2.6), (-33, 21, 3.1), (-19, -37, 2.8), (36, 28, 3.1), (-2, 41, 3.0), (44, -3, 2.8), (30, -36, 3.2), (-45, -20, 3.0), (-27, 40, 3.2), (24, 46, 3.0), (-46, 12, 2.7), (0, -44, 3.0)]
SOLEIL = [-.42, .84, -.34]


def hauteur(x, z):
    r = np.hypot(x, z); d = rectangle(x, z, 10.8, 10.6, 5.5) + bruit(x, z, .16, 3, graine=3) * 1.4
    v = -1.5 + bruit(x, z, .055, 4, graine=5) * 1.7 + pas(34, 90, r) * (5 + 6 * bruit(x, z, .03, 3, graine=6)) + bruit(x, z, .22, 3, graine=8) * .35
    for gx, gz, gr in GEANTS + [(*MERE, 5.2)]: v = v + 1.15 * np.exp(-((x - gx) ** 2 + (z - gz) ** 2) / (gr * 2.2) ** 2)
    h = v * pas(-.3, 5.5, d) - .04; q, _ = proche(x, z, RUI); lit = EAU - 1.0; k = pas(1.3, 4.6, q + bruit(x, z, .35, 2, graine=9) * .8); h = np.minimum(h, lit + (np.maximum(h, lit) - lit) * k)
    for cx, cz, cr in ETANGS: k = pas(cr * .55, cr + 2.2, np.hypot(x - cx, z - cz) + bruit(x, z, .3, 2, graine=10) * 1.1); h = np.minimum(h, lit + (np.maximum(h, lit) - lit) * k)
    t = np.hypot(x - TETE[0], z - TETE[1]); return h + (-1.0 - h) * pas(8.4, 6.6, t)


def couleur(x, y, z, pente, N):
    r = np.hypot(x, z); t = bruit(x, z, .16, 4, graine=31) * .5 + .5; c = mix(MOUSSE2, MOUSSE, t); c = mix(c, lin(0x8fa646), pas(.6, .9, bruit(x, z, .11, 3, graine=33) * .5 + .5) * .5); c = mix(c, HUMUS, pas(.50, .78, bruit(x, z, .12, 4, graine=34) * .5 + .5) * .85); c = mix(c, FEUILLES, pas(.6, .82, bruit(x, z, .3, 4, graine=36) * .5 + .5) * .5)
    c = mix(c, HUMUS * .9, pas(.6, 1.1, pente)); c = mix(c, lin(0x8a7a52), pas(EAU + .7, EAU + .2, y)); c = mix(c, lin(0x1f5a52), pas(EAU, EAU - .8, y)); c = mix(c, lin(0x2c5a48), pas(40, 90, r) * .6)
    return c * (1 + .09 * bruit(x, z, .9, 2, graine=45))[:, None]


k = 1.35 if LEGER else 1.0; P = semis([12, 27, 50, 110], [.9 * k, 1.0 * k, 1.9 * k, 4.6 * k], 2); M.ajoute(relief(P, hauteur, couleur)); sol = lambda x, z: float(hauteur(np.array([x], float), np.array([z], float))[0])
Pe = semis([16, 32, 64], [1.4 * k, 1.3 * k, 2.4 * k], 7); eau_ = lambda x, z: np.full(np.shape(x), EAU)
E = relief(Pe, eau_, lambda x, y, z, p, N: mix(lin(0x58d8b8), lin(0x146a72), pas(.1, 1.1, y - hauteur(x, z))), lambda x, z: hauteur(x, z) < EAU + .3); E.w = np.clip((EAU - hauteur(E.v[:, 0], E.v[:, 2])) / 1.1, 0, 1); M.ajoute(E, "eau")


# ---- arbres géants
def tronc(r, h, lobes=6, n=17, m=11, c=0x6a4c3a, courbe=.06, evase=1.7, mousse=.9):
    """Fût cannelé qui s'évase en contreforts ; mousse sur les reliefs bas et à l'ombre."""
    c = lin(c); a = np.arange(n) / n * TAU; f = R.uniform(0, 6); y = np.r_[0, .25, .6, 1.1, 1.9, 3.2, np.linspace(5.2, h, m - 6)]; b = R.uniform(0, TAU); V, C = [], []
    for i, q in enumerate(y):
        l = (.5 + .5 * np.cos(lobes * a + f)) ** 1.6; rr = r * (1.0 - .42 * (q / h) ** .8) * (1 + evase * np.exp(-q / (.62 * r)) * (.25 + l) + .10 * np.cos(lobes * 2 * a + f + q * .22) + .05 * np.sin(a * 5 + q)); d = courbe * h * math.sin(q / h * 2.4) ** 2
        V.append(np.c_[np.sin(a) * rr + d * math.sin(b), np.full(n, q - .5), np.cos(a) * rr + d * math.cos(b)]); t = (.62 + .55 * l + .10 * np.sin(a * 9 + q * 2.1))[:, None] * (.70 + .30 * min(1, q / 2)); K = c * t; v = np.clip(bruit(a * r * 1.2, np.full(n, q * .6 + f * 9), .45, 3, graine=71) * .9 + .75 - q / 11, 0, 1)[:, None] * mousse; C.append(K + (lin(0x5c8f3c) * (.7 + .5 * l)[:, None] - K) * v)
    V, C = np.concatenate(V), np.concatenate(C); j = np.roll(np.arange(n), -1); F = [np.stack(q, 1) for i in range(len(y) - 1) for q in ((i * n + np.arange(n), i * n + j, (i + 1) * n + j), (i * n + np.arange(n), (i + 1) * n + j, (i + 1) * n + np.arange(n)))]
    return Piece(V, np.concatenate(F), np.clip(C, 0, 1)), np.array([courbe * h * math.sin(2.4) ** 2 * math.sin(b), h - .5, courbe * h * math.sin(2.4) ** 2 * math.cos(b)])


def racine(x, z, a, L, r, c=0x5f4636, arc=0.0):
    """Racine qui serpente et suit le sol ; arc : elle l'enjambe."""
    n = 8; P = []; w = R.uniform(-.5, .5)
    for i in range(n): u = i / (n - 1); b = a + w * math.sin(u * 4) + .25 * math.sin(u * 9 + x); q = np.array([x + math.sin(b) * L * u, z + math.cos(b) * L * u]); P.append([q[0], sol(*q) + r * (1 - u) * .55 + arc * math.sin(u * math.pi) + (.9 * r * (1 - u) ** 3), q[1]])
    M.ajoute(tube(P, r * np.linspace(1, .16, n), 6, np.array([mix(lin(c), lin(0x55853c), .55 * abs(math.sin(i * 1.7 + x))) * (1 - .3 * i / n) for i in range(n)])))


ecorce = (0x6f5040, 0x5f4a44, 0x7a5a3e); portes = []
for i, (x, z, r) in enumerate(GEANTS):
    y = sol(x, z); h = R.uniform(19, 25); loin = math.hypot(x, z) > 38; t, top = tronc(r, h, int(R.integers(5, 8)), 11 if loin or LEGER else 17, 9 if loin or LEGER else 11, ecorce[i % 3]); M.ajoute(t, at=(x, y, z))
    for j in range(3 if loin else 6): racine(x + 0, z, j / (3 if loin else 6) * TAU + R.uniform(-.4, .4), R.uniform(2.6, 4.6) * r * .9, r * R.uniform(.22, .36), ecorce[i % 3])
    for j in range(4):
        a = j / 4 * TAU + R.uniform(-.5, .5); L = R.uniform(4, 8); o = np.array([x, y, z]) + top * [1, R.uniform(.68, .95), 1]; e = o + [math.sin(a) * L, R.uniform(1.5, 4), math.cos(a) * L]; M.ajoute(tube([o, (o + e) / 2 + [0, .6, 0], e], [r * .30, r * .2, r * .07], 5, lin(ecorce[i % 3]) * .8))
    if not loin and i % 2 == 0:                                                             # polypores luisants
        for j in range(5): a, q = R.uniform(0, TAU), R.uniform(.6, 3.4); rr = r * (1.02 + .9 * math.exp(-q / (.62 * r))); s = R.uniform(.35, .75); M.ajoute(groupe(tour([(.05, 0), (s, .10), (s * .8, .24), (.05, .34)], 8, np.array([lin(TURQ), lin(0xe0bd86), lin(0xb98d5c)]), w=0), tour([(.05, -.005), (s * .97, .085)], 8, TURQ, bouche=False, w=.5)), at=(x + math.sin(a) * rr, y + q, z + math.cos(a) * rr))
    if not loin and i % 2: portes.append((x, y, z, r))
def fenetre_ronde(e=1.0): return groupe(tour([(.42 * e, 0), (.42 * e, .12), (.30 * e, .16)], 10, 0x9a6a3c).pose(rx=math.pi / 2), tour([(.31 * e, 0), (.31 * e, .10)], 10, 0xffd98a, w=.95).pose((0, 0, .02), rx=math.pi / 2), bloc(.06 * e, .62 * e, .05, 0x6b4327, .01).pose((0, -.31 * e, .13)), bloc(.62 * e, .06 * e, .05, 0x6b4327, .01).pose((0, -.03 * e, .13)))
def lanterne(e=1.0): return groupe(tour([(.03, 0), (.16 * e, -.10 * e), (.17 * e, -.14 * e)], 6, 0x6b4a2a, bouche=False), tour([(.10 * e, -.46 * e), (.14 * e, -.32 * e), (.12 * e, -.14 * e)], 6, 0xffc766, w=1.0), tour([(.05, -.52 * e), (.13 * e, -.46 * e)], 6, 0x6b4a2a))
for x, y, z, r in portes[:5]:                                                               # maisons dans les troncs
    a = math.atan2(-x, -z)
    for d, q, e in ((.15, 1.6, 1.0), (-.5, 2.6, .8), (.75, 3.3, .7)): b = a + d; rr = r * (1.0 + .95 * math.exp(-q / (.62 * r)) * .55) + .05; M.ajoute(fenetre_ronde(e), at=(x + math.sin(b) * rr, y + q, z + math.cos(b) * rr), ry=b)

# ---- Arbre-Mère : portes, escalier en spirale, sève lumineuse
x, z = MERE; y = sol(x, z); t, top = tronc(5.0, 34, 9, 27, 13, 0x7a5844, .02, 1.25, .7); M.ajoute(t, at=(x, y, z)); a0 = math.atan2(-x, -z)
ray = lambda q: 5.0 * (1 + 1.25 * math.exp(-q / 3.1) * .62) + .12
for i in range(11): racine(x, z, a0 + (i - 5) * .55, R.uniform(9, 15) if abs(i - 5) > 1 else 10.5, R.uniform(.8, 1.25), 0x6d4f3e, R.uniform(.4, 1.6) if i % 3 == 0 else 0)
for s in range(4):                                                                          # veines de sève
    P = [(x + math.sin(a0 + s * 1.25 - 1.9 + q * .13 + .05 * math.sin(q * .9 + s)) * (ray(q) - .02), y + q, z + math.cos(a0 + s * 1.25 - 1.9 + q * .13 + .05 * math.sin(q * .9 + s)) * (ray(q) - .02)) for q in np.linspace(.2, 17, 26)]; M.ajoute(tube(P, np.linspace(.13, .04, 26), 4, SEVE, w=np.linspace(.30, .10, 26)))
M.ajoute(groupe(arche(R, 1.9, 1.7, .6, 0x9a7a54, 9, OR), bloc(1.9, 2.6, .2, 0x7a4c28, .04).pose((0, 0, -.1)), bloc(1.7, .1, .1, OR, .02).pose((0, .8, .05)), bloc(1.7, .1, .1, OR, .02).pose((0, 1.9, .05)), tour([(.42, 0), (.42, .08)], 10, 0xffd98a, w=1.0).pose((0, 2.0, .08), rx=math.pi / 2)), at=(x + math.sin(a0) * ray(1.2), y + .5, z + math.cos(a0) * ray(1.2)), ry=a0)
for i in range(34):
    q = .5 + i * .27; b = a0 + .55 + i * .17; rr = ray(q); M.ajoute(bloc(1.5, .14, .62, lin(0x8f6a42) * R.uniform(.85, 1.15), .03), at=(x + math.sin(b) * (rr + .45), y + q, z + math.cos(b) * (rr + .45)), ry=b + math.pi / 2 * 0)
    if i % 4 == 0: M.ajoute(tube([[0, 0, 0], [0, .95, 0]], .05, 5, 0x6b4a2a), at=(x + math.sin(b) * (rr + 1.05), y + q, z + math.cos(b) * (rr + 1.05)))
    if i % 8 == 0: M.ajoute(lanterne(1.5), at=(x + math.sin(b) * (rr + 1.05), y + q + 1.65, z + math.cos(b) * (rr + 1.05)))
for d, q, e in ((-.5, 3.2, 1.3), (-.95, 5.2, 1.1), (.35, 5.6, 1.5), (1.0, 7.6, 1.2), (-.2, 8.4, 1.3), (-.75, 9.6, 1.0), (.55, 11, 1.2)): b = a0 + d; M.ajoute(fenetre_ronde(e * 1.2), at=(x + math.sin(b) * ray(q) * .985, y + q, z + math.cos(b) * ray(q) * .985), ry=b)
for i in range(7): a = i / 7 * TAU; o = np.array([x, y + 24, z]); e = o + [math.sin(a) * 13, R.uniform(1, 5), math.cos(a) * 13]; M.ajoute(tube([o, (o + e) / 2 + [0, 1.5, 0], e], [1.5, 1.0, .3], 6, 0x6d4f3e))

# ---- le visage endormi
def visage():
    n, m = (30, 38) if LEGER else (44, 56); u, v = np.meshgrid(np.linspace(-1.02, 1.02, n), np.linspace(-1.28, 1.22, m)); a = np.abs(u); g = lambda x, s: np.exp(-(x / s) ** 2)
    z = 1.05 * np.sqrt(np.clip(1 - .80 * (u / 1.05) ** 2 - .62 * (v / 1.32) ** 2, .015, 1)); z += .10 * g(v - .36 + .10 * a, .09) * g(a - .34, .34); z -= .17 * g(a - .37, .21) * g(v - .17, .13); z += .15 * g(a - .37, .17) * g(v - .14, .10); z -= .07 * g(v - (.06 - .05 * np.cos((a - .37) * 6)), .022) * g(a - .37, .19)
    z += .36 * g(u, .11 + .05 * pas(.35, -.25, v)) * pas(.42, -.20, v) * pas(-.36, -.24, v); z += .13 * g(a - .145, .075) * g(v + .20, .075); z += .13 * g(v + .50 - .03 * g(a - .07, .06), .058) * g(u, .30); z += .13 * g(v + .645, .062) * g(u, .24); z -= .08 * g(v + .568 + .05 * a * a, .020) * g(u, .36); z += .12 * g(u, .26) * g(v + .96, .17); z += .05 * g(a - .55, .22) * g(v + .28, .22)
    base = 1.05 * np.sqrt(np.clip(1 - .80 * (u / 1.05) ** 2 - .62 * (v / 1.32) ** 2, .015, 1)); bosse = (z - base) * 4; V = np.stack([u * 3.6, v * 3.9, z * 3.2], -1).reshape(-1, 3); i = np.arange((n - 1) * (m - 1)); i = i + i // (n - 1); F = np.concatenate([np.stack([i, i + 1, i + n + 1], 1), np.stack([i, i + n + 1, i + n], 1)]); y = v.ravel(); c = PIERRE * (1 + .13 * bruit(u.ravel() * 4, y * 4, 1.2, 3, graine=81))[:, None]
    joint = np.minimum(np.abs((y * 3.9 + 20) % 1.55 - .77), np.abs((u.ravel() * 3.6 + (np.floor((y * 3.9 + 20) / 1.55 + .5) % 2) * 1.1 + 20) % 2.2 - 1.1) * 1.0); c = c * (1 - .22 * pas(.07, .02, joint))[:, None] * (1 + .35 * np.clip(bosse, -1, .6)).ravel()[:, None]; mo = pas(.62, .80, bruit(u.ravel() * 3, y * 3, .8, 4, graine=83) * .5 + .5 + .20 * pas(.5, 1.15, y) + .16 * pas(-.8, -1.2, y) + .12 * pas(.6, 1.0, np.abs(u.ravel())) - .18 * np.exp(-(u.ravel() / .5) ** 2 - ((y + .1) / .6) ** 2)); c = mix(c, lin(0x5c8f3c), mo * .8)
    q = [Piece(V, F, np.clip(c, 0, 1))]
    for s in (-1, 1): q += [bloc(.75, 3.6, 1.1, PIERRE * .95, .16).pose((s * 3.75, -1.9, .2)), bloc(.95, .8, 1.3, PIERRE * 1.05, .14).pose((s * 3.8, -2.6, .25)), tour([(.34, 0), (.34, .14)], 10, OR).pose((s * 3.8, -2.2, .95), rx=math.pi / 2)]
    for i in range(9): t = (i - 4) / 4; h = 1.5 + .9 * (1 - abs(t)); q.append(bloc(.94, h, 1.0, PIERRE * R.uniform(.9, 1.08), .10).pose((t * 3.5, 3.0 + .25 * (1 - t * t), 1.75 * (1 - .62 * t * t)), t * .62)); q.append(tour([(.26, 0), (.26, .12), (.14, .16)], 8, TURQ, w=.55).pose((t * 3.5 + math.sin(t * .62) * .5, 3.0 + .25 * (1 - t * t) + h * .45, 1.75 * (1 - .62 * t * t) + math.cos(t * .62) * .5), t * .62, rx=math.pi / 2))
    q.append(tour([(3.3, -4.6), (3.7, -2), (3.6, 2), (3.0, 4.1), (1.4, 5.0)], 12, PIERRE * .8).pose((0, 0, -1.2))); return groupe(*q)
a = math.atan2(-TETE[0], -TETE[1]); M.ajoute(visage(), at=(TETE[0], .35, TETE[1]), ry=a, rx=-.68, rz=.09, e=1.12)
u, w = np.array([math.cos(a), -math.sin(a)]), np.array([math.sin(a), math.cos(a)])
for i in range(3): p = TETE + w * (6.3 + i * 1.0); M.ajoute(groupe(*[bloc(R.uniform(1.5, 2.1), .34, 1.05, PIERRE * R.uniform(.85, 1.08), .06).pose((x, R.uniform(-.03, .03), 0), rz=R.normal(0, .015)) for x in np.arange(-4.4, 4.5, 2.0)]), at=(p[0], -.62 - i * .22, p[1]), ry=a)
for s, d, h, q in ((-1, 4.2, 6.2, False), (1, 4.4, 3.0, True), (-1, 7.6, 3.6, True), (1, 7.8, 6.8, False), (-1, 1.0, 7.0, False), (1, .8, 2.2, True)): p = TETE + u * s * (6.4 + (d > 6) * -.6) + w * d; M.ajoute(colonne(R, h, .62, PIERRE * R.uniform(.92, 1.08), 9, q), at=(p[0], sol(*p) - .2, p[1]), rz=R.normal(0, .03)); M.ajoute(feuilles(R, (0, h * .98 + (.5 if not q else 0), 0), .85, 0x4d8a42, 16, .5, .5, noyau=0, w=.3), "feuille", (p[0], sol(*p) - .2, p[1]))
for _ in range(16): p = TETE + u * R.uniform(-9, 9) + w * R.uniform(2, 9.5); M.ajoute(rocher(R, *R.uniform(.5, 1.5, 3), PIERRE * .95, 14, 0x5c8f3c) if R.random() < .5 else bloc(R.uniform(.7, 1.4), R.uniform(.4, .7), R.uniform(.6, 1.0), PIERRE * .95, .07), at=(p[0], sol(*p) - .1, p[1]), ry=R.uniform(0, 6), rz=R.normal(0, .15))
for i in range(13):                                                                         # lianes sur le front
    p = TETE + u * R.uniform(-4, 4) + w * R.uniform(-1.4, .4); h = R.uniform(2.6, 5.4); M.ajoute(tube([[0, 4.9, 0], [R.uniform(-.2, .2), 4.9 - h * .5, .8], [R.uniform(-.3, .3), 4.9 - h, 1.1]], .06, 4, 0x4d7d35), at=(p[0], 0, p[1]), ry=a); [M.ajoute(feuilles(R, (0, 0, 0), .24, 0x5fa046, 5, .9, .7, noyau=0, w=.4), "feuille", (p[0] + w[0] * (.5 + .4 * t), 4.9 - h * t, p[1] + w[1] * (.5 + .4 * t))) for t in (.2, .45, .7, .95)]

# ---- tronc tombé, pont de bois
P = np.array([[-24, 1.0, 21], [-19.5, .7, 16.5], [-14.4, .4, 11.4]]); M.ajoute(tube(P, [1.35, 1.2, 1.0], 10, np.array([mix(lin(0x6b5040), lin(0x55853c), k) for k in (.5, .7, .35)]))); M.ajoute(tour([(1.0, 0), (.62, .02)], 10, 0xcaa06a).pose(rx=math.pi / 2), at=(-14.38, .4, 11.38), ry=math.pi * .75); M.ajoute(tour([(.6, 0), (.0, .02)], 10, 0x8a6238).pose(rx=math.pi / 2), at=(-14.35, .4, 11.35), ry=math.pi * .75)
def pont(a, b, n=15):
    a, b = np.array(a, float), np.array(b, float); D = math.dist(a, b); an = math.atan2(b[0] - a[0], b[1] - a[1]); ya, yb = sol(*a) + .25, sol(*b) + .25
    for i in range(n): t = (i + .5) / n; p = a + (b - a) * t; M.ajoute(bloc(1.7, .11, D / n * .84, lin(0x94703f) * R.uniform(.8, 1.2), .02), at=(p[0], ya + (yb - ya) * t - math.sin(t * math.pi) * .45, p[1]), ry=an, rz=R.normal(0, .02))
    for s in (-1, 1):
        c, d = math.cos(an) * .85 * s, -math.sin(an) * .85 * s; L = [(a[0] + (b[0] - a[0]) * t + c, ya + (yb - ya) * t - math.sin(t * math.pi) * .45 + .85 - .25 * math.sin(t * math.pi), a[1] + (b[1] - a[1]) * t + d) for t in np.linspace(0, 1, 9)]; M.ajoute(tube(L, .045, 4, 0xb89a62)); [M.ajoute(tube([(p[0], p[1] - .8, p[2]), p], .025, 3, 0xb89a62)) for p in L[1:-1]]; [M.ajoute(tube([(p[0], p[1] - 1.5, p[2]), (p[0], p[1] + .3, p[2])], .11, 6, 0x6b4a2a)) for p in (L[0], L[-1])]; M.ajoute(lanterne(1.1), at=(L[0][0], L[0][1] + .95, L[0][2]))
pont((11, -11.6), (13.6, -20.6)); pont((-16, -2), (-24.6, 1.4))

# ---- champignons, fougères, fleurs, lianes
def champignon(h, r, c, lueur=TURQ, n=11):
    c = lin(c); b = R.uniform(-.12, .12) * h; pied = tube([[0, -.1, 0], [b * .4, h * .5, 0], [b, h * .93, 0]], [r * .26, r * .17, r * .20], 7, np.array([lin(0xd8c8a8) * .7, lin(0xe6dac0), lin(0xf0e6d0)]))
    q = [pied, tour([(r * .22, 0), (r * .97, r * .10)], n, lin(lueur), bouche=False, w=.85).pose((b, h * .90, 0)), tour([(r * .97, r * .10), (r * 1.0, r * .20), (r * .84, r * .46), (r * .50, r * .70), (r * .1, r * .80)], n, np.array([c * .7, c, c * 1.12, c * 1.22])).pose((b, h * .90, 0))]
    for i in range(6 if n > 8 else 3): a, t = i * 2.4, (.55 if i % 2 else .78); q.append(tour([(r * .13, 0), (r * .08, r * .05)], 6, 0xfff2d8, w=.12).pose((b + math.sin(a) * r * t, h * .90 + r * (.60 if i % 2 else .40), math.cos(a) * r * t), a, rx=.55 if i % 2 else .95))
    return groupe(*q)
grands = [champignon(h, r, c, l) for h, r, c, l in ((3.6, 1.7, 0x9a4f8c, 0xc98aff), (2.6, 1.35, 0x3f8f96, TURQ), (4.6, 2.1, 0xb8553a, 0xffb86a), (2.0, 1.1, 0x7a5ab8, 0xb8a0ff))]; petits = [champignon(h, r, c, l, 7) for h, r, c, l in ((.42, .22, 0x3f8f96, TURQ), (.6, .28, 0x9a4f8c, 0xd8a0ff), (.34, .2, 0xc8683a, 0xffc27a))]
def fougere(n=8, L=.95, c=0x5a9a3c, seg=5):
    c = lin(c); V, F, C, N, W = [], [], [], [], []
    for i in range(n):
        a = i / n * TAU + R.uniform(-.25, .25); d, b = np.array([math.sin(a), 0, math.cos(a)]), np.array([math.cos(a), 0, -math.sin(a)]); l = L * R.uniform(.75, 1.1); T = [d * l * u + [0, l * (.95 * u - 1.05 * u * u) + .03, 0] for u in np.linspace(0, 1, seg + 1)]; s = R.uniform(.82, 1.15)
        for j in range(seg):
            for q in (-1, 1): g = l * .30 * math.sin((j + 1.1) / (seg + .6) * math.pi) ** .8; k = len(V); m = (T[j] + T[j + 1]) / 2; V += [T[j], m + b * q * g + d * g * .45 - [0, g * .22, 0], T[j + 1]]; F.append((k, k + 1, k + 2)); u = j / seg; C += [c * .55 * s, c * (1.0 + .5 * u) * s, c * (.7 + .4 * u) * s]; N += [d * .3 + [0, .95, 0]] * 3; W += [.5 * u, .4 + .5 * u, .5 * (u + .2)]
    return Piece(V, F, np.clip(np.array(C), 0, 1), N, np.array(W) * .8)
foug = [fougere(6 if LEGER else 8, L, c, 4 if LEGER else 5) for L, c in ((1.0, 0x5a9a3c), (1.35, 0x458a48), (.8, 0x86a83e))]
posees = [(x, z, r * 2.0) for x, z, r in GEANTS] + [(*MERE, 9.5), (*TETE, 7.5)]
def libre(x, z, d): return all((x - a) ** 2 + (z - b) ** 2 > (d + r) ** 2 for a, b, r in posees)
def place(n, r0, r1, fn, d, humide=False, garde=True, bord=1.4):
    k = 0
    for _ in range(n * 14):
        a, r = R.uniform(0, TAU), math.sqrt(R.uniform(r0 * r0, r1 * r1)); x, z = r * math.cos(a), r * math.sin(a); y = sol(x, z)
        if rectangle(x, z, 7.5, 7.5, 0) < bord + .8 or (y < EAU + .25) != humide or not libre(x, z, d): continue
        fn(x, y, z)
        if garde: posees.append((x, z, d))
        k += 1
        if k >= n: return
place(11, 13, 34, lambda x, y, z: M.ajoute(grands[R.integers(4)], at=(x, y - .1, z), ry=R.uniform(0, 6), e=R.uniform(.75, 1.2)), 1.5)
place(34 if LEGER else 60, 11, 34, lambda x, y, z: [M.ajoute(petits[R.integers(3)], at=(x + R.uniform(-.5, .5), y - .04, z + R.uniform(-.5, .5)), ry=R.uniform(0, 6), e=R.uniform(.7, 1.7)) for _ in range(3)], .4)
place(90 if LEGER else 190, 10.5, 44, lambda x, y, z: M.ajoute(foug[R.integers(3)], "feuille", (x, y - .03, z), R.uniform(0, 6), R.uniform(.8, 1.6)), .35)
place(40, 11, 46, lambda x, y, z: M.ajoute(rocher(R, *(R.uniform(.6, 2.2) * R.uniform(.7, 1.2, 3)), PIERRE * .8, 18, 0x5c8f3c), at=(x, y - .1, z), ry=R.uniform(0, 6)), .9)
place(26, 12, 40, lambda x, y, z: M.ajoute(feuilles(R, (0, .35, 0), R.uniform(.55, 1.1), [0x3f7d40, 0x55903c, 0x2f6a4c][R.integers(3)], 14 if LEGER else 24, .5, .75, noyau=0, w=.35), "feuille", (x, y, z)), .8)
def nenuphar(x, y, z):
    s = R.uniform(.28, .6); M.ajoute(tour([(s, 0), (s * .9, .03)], 9, lin(0x5aa04a) * R.uniform(.8, 1.2)), at=(x, EAU + .03, z), ry=R.uniform(0, 6))
    if R.random() < .45: M.ajoute(groupe(*[Piece([(-.07, .04, 0), (.07, .04, 0), (0, .22, .2)], [(0, 1, 2), (0, 2, 1)], [lin(0xff9ad0), lin(0xff9ad0), lin(0xffd8f0)], None, .55).pose(ry=q) for q in np.arange(7) / 7 * TAU]), at=(x, EAU + .05, z), e=s * 2.4)
place(46, 11, 30, nenuphar, .45, True)
for _ in range(420 if LEGER else 760):                                                      # lisière de la clairière
    x, z = R.uniform(-13.5, 13.5), R.uniform(-13.5, 13.5)
    if rectangle(x, z, 7.5, 5, 0) < 1.75 or sol(x, z) < EAU + .2 or not libre(x, z, -.5): continue
    c = "" if abs(z) > 9.4 or abs(x) > 9.4 and abs(z) < 4 else "-10"; q = R.random(); y = sol(x, z)
    if q < .55: M.ajoute(herbes(R, [0x5d8a3e, 0x7a9a42, 0x3f7a44][R.integers(3)], 5, R.uniform(.2, .42), .16), "feuille" + c, (x, y - .02, z))
    elif q < .72: M.ajoute(fleur(R, [0x9adfff, 0xf4f0ff, 0xc9a0ff][R.integers(3)], h=R.uniform(.16, .3), coeur=0xffe9a0), "feuille" + c, (x, y - .02, z), R.uniform(0, 6))
    elif q < .84: M.ajoute(petits[R.integers(3)], "pierre" + c, (x, y - .03, z), R.uniform(0, 6), R.uniform(.4, .8))
    elif q < .93: M.ajoute(foug[2], "feuille" + c, (x, y - .03, z), R.uniform(0, 6), R.uniform(.35, .6))
    else: M.ajoute(rocher(R, *R.uniform(.25, .7, 3), PIERRE * .85, 14, 0x5c8f3c), "pierre" + c, (x, y - .04, z), R.uniform(0, 6))

# ---- terrasse : dalles moussues, totems à runes
def dalle(R, l, p, i, r): return bloc(l * R.uniform(.90, 1), .22, p * R.uniform(.90, 1), mix(PIERRE * R.uniform(.72, 1.0), lin(0x5c8f3c), R.uniform(0, .55) ** 1.4), .05)
def totem(R):
    h = R.uniform(1.0, 1.35); c = PIERRE * .85; q = [bloc(.95, .3, .95, c * .85, .07), tour([(.40, .25), (.36, h * .5), (.42, h * .55), (.34, h), (.46, h + .1), (.40, h + .3), (.1, h + .48)], 7, np.array([c, c * .8, c * 1.05, c * .9, c * 1.1, c]), jit=.06, rnd=R)]
    for a in range(4): q.append(bloc(.12, .40, .06, TURQ, .02, w=.6).pose((.35 * math.sin(a * TAU / 4), .36, .35 * math.cos(a * TAU / 4)), a * TAU / 4)); q.append(tour([(.10, 0), (.10, .06)], 6, TURQ, w=.6).pose((.37 * math.sin(a * TAU / 4), h * .80, .37 * math.cos(a * TAU / 4)), a * TAU / 4, rx=math.pi / 2))
    return [("pierre", groupe(*q)), ("feuille", feuilles(R, (.1, h + .32, 0), .3, 0x4d8a42, 12, .55, .5, noyau=0, w=0))]
terrasse(M, dalle, 2, (.10, .5), dy=.03, penche=.018, coins=totem)

# ---- la voûte et les profondeurs
def ouvert(x, y, z):
    t = y / SOLEIL[1]
    if math.hypot(x - TETE[0] - SOLEIL[0] * t, z - TETE[1] - SOLEIL[2] * t) < 8.5 or math.hypot(x - MERE[0] + 4 - SOLEIL[0] * t, z - MERE[1] - 4 - SOLEIL[2] * t) < 5: return True
    return math.hypot(x - SOLEIL[0] * t, z - SOLEIL[2] * t) < 13.5 or math.hypot(x, z) < 9.5
nv = 60 if LEGER else 104; posv = 0
for i in range(nv * 6):
    a, r = R.uniform(0, TAU), math.sqrt(R.uniform(80, 46 ** 2)); x, z, y = r * math.cos(a), r * math.sin(a), R.uniform(15.5, 24)
    if ouvert(x, y, z): continue
    M.ajoute(feuilles(R, (0, 0, 0), R.uniform(3.0, 5.2), [0x3f7d3c, 0x57923c, 0x2f6a44, 0x7aa03c][R.integers(4)], 20 if LEGER else 34, .42, .55, noyau=1, w=.35), "feuille", (x, y, z), R.uniform(0, 6)); posv += 1
    if R.random() < .5: L = R.uniform(4, 10); M.ajoute(tube([(x, y - 1, z), (x + R.uniform(-.5, .5), y - 1 - L * .5, z), (x + R.uniform(-.4, .4), y - 1 - L, z)], .06, 3, 0x4d7d35)); [M.ajoute(feuilles(R, (0, 0, 0), .32, 0x5fa046, 5, .9, 1.0, noyau=0, w=.6), "feuille", (x, y - 1 - L * t, z)) for t in (.35, .7, 1.0)]
    if posv >= nv: break
for i in range(90 if LEGER else 150):
    a, r = i * 2.39996, R.uniform(47, 100); x, z = r * math.cos(a), r * math.sin(a); y = sol(x, z); M.ajoute(tour([(R.uniform(2.6, 3.4), -1), (R.uniform(1.3, 1.9), 3), (R.uniform(.9, 1.3), 26)], 7, lin(0x4a4038) * R.uniform(.7, 1.1), bouche=False), at=(x, y, z)); v, f = boule(1); M.ajoute(Piece(v * [8, 4.5, 8] * (1 + R.uniform(-.16, .16, (len(v), 1))), f, np.clip(mix(lin(0x1f4a34), lin(0x4d8a42), v[:, 1] * .5 + .5), 0, 1), v, .2), "feuille", (x, y + R.uniform(17, 26), z), R.uniform(0, 6), R.uniform(.8, 1.2))

S = np.array(SOLEIL) / np.linalg.norm(SOLEIL)
def ciel(d): return mix(np.array([.55, .95, .74]) * .95, np.array([.62, .98, .80]) * 1.2, np.clip(d[:, 1], 0, 1) ** .6) + np.array([.9, .85, .4]) * (np.clip(d @ S, 0, 1) ** 6)[:, None]
M.infos = {"soleil": SOLEIL, "monde": "foret"}
cuisson(M, SOLEIL, np.array([1.0, .93, .66]) * 3.0, ciel, rayons=48 if LEGER else 80, ombre=10, flou=.05, emet={"pierre": 2.2})
ecrire(M, sys.argv[-1])
