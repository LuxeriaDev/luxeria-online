"""L'Arène : un crépuscule magique. Une arène antique suspendue au-dessus du vide, sa douve d'énergie, quatre gardiens colossaux, un public d'âmes."""
import sys
from batir import *

LEGER = "--leger" in sys.argv
M = Monde("arene", 53); R = M.rnd
BAS, FLUX = -6.6, -3.7; BASALTE, DALLE, PIERRE = lin(0x4e4660), lin(0x675c7c), lin(0x8d7f9a); OR, MAGIE, RUNE, BRAISE = 0xd99a3c, 0xb43cff, 0xff9a4a, 0xffa050
SOLEIL = [-.50, .70, .50]; DIAG = [math.pi / 4 + i * math.pi / 2 for i in range(4)]; AXES = [i * math.pi / 2 for i in range(4)]
def en(a, r, l=0.0): return math.sin(a) * r + l * math.cos(a), math.cos(a) * r - l * math.sin(a)
def ecart(a, L): return min(abs((a - b + math.pi) % TAU - math.pi) for b in L)

# ---- sol : couronnes de basalte, anneau de runes, fissures d'énergie
r = 4.9
while r < 14.0:
    n = int(round(TAU * (r + .65) / 1.75))
    for i in range(n):
        a = (i + .5 * (int(r * 2) % 2)) / n * TAU; x, z = en(a, r + .65)
        if abs(x) < 7.2 and abs(z) < 5.6: continue
        t = mix(BASALTE, DALLE, R.uniform(.2, 1)) * R.uniform(.88, 1.12); M.ajoute(bloc(TAU * (r + .65) / n - .06, .4, 1.24, t, .045, bas=t * .4), at=(x, -.43 + R.uniform(-.03, .02) - (.10 if R.random() < .06 else 0), z), ry=a, rx=R.normal(0, .008), rz=R.normal(0, .008))
    r += 1.3
def glyphe(R, e=1.0):
    """Rune : trois à cinq traits lumineux tirés d'une petite grille."""
    P = [(-.5, -.5), (0, -.5), (.5, -.5), (-.5, 0), (0, 0), (.5, 0), (-.5, .5), (0, .5), (.5, .5)]; q = []; k = [int(j) for j in R.permutation(9)[:R.integers(4, 6)]]
    for a, b in zip(k[:-1], k[1:]): (x0, z0), (x1, z1) = P[a], P[b]; l = math.hypot(x1 - x0, z1 - z0); q.append(((x0 + x1) / 2 * e, (z0 + z1) / 2 * e, l * e + .06, math.atan2(-(z1 - z0), x1 - x0)))
    return q
def runes(R, c, e, y, w=.6, ep=.07): return groupe(*[bloc(l, .03, ep * e / .4, c, .008, w=w).pose((x, y, z), a) for x, z, l, a in glyphe(R, e)])
for i in range(28): a = (i + .5) / 28 * TAU; x, z = en(a, 13.95); M.ajoute(groupe(bloc(2.6, .30, 1.0, BASALTE * .8, .05).pose((0, -.30, 0)), runes(R, RUNE if i % 2 else 0xff6ad0, .5, -.02, .55)), at=(x, .03, z), ry=a)
for r0, w in ((13.38, .05), (14.52, .05)):
    A = np.arange(97) / 96 * TAU; V = [(math.sin(a) * q, .018, math.cos(a) * q) for a in A for q in (r0, r0 + w)]; M.ajoute(Piece(V, [t for i in range(96) for t in ((i * 2, i * 2 + 1, i * 2 + 3), (i * 2, i * 2 + 3, i * 2 + 2))], lin(RUNE), None, .5))
for a0, r1, s in ((.35, 9.4, 1), (2.1, 9.8, -1), (3.6, 9.0, 1), (5.2, 9.6, -1), (1.15, 11, 1), (4.45, 10.8, -1)):
    P = []; q = 14.3; a = a0
    while q > r1: P.append(en(a, q)); q -= R.uniform(.5, .9); a += R.uniform(-.055, .06) * 1.2
    L = np.array(P); d = np.gradient(L, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; o = np.c_[-d[:, 1], d[:, 0]]; w = np.linspace(.16, .02, len(L))[:, None]; V = np.concatenate([np.c_[(L + o * w * k)[:, 0], np.full(len(L), .012), (L + o * w * k)[:, 1]] for k in (1, -1)]); n = len(L); F = [t for i in range(n - 1) for t in ((i, i + 1, n + i + 1), (i, n + i + 1, n + i))]; M.ajoute(Piece(V, F, lin(0xe06aff), None, .7)); M.ajoute(Piece(V, [f[::-1] for f in F], lin(0xe06aff), None, .7))

# ---- rebord, douve d'énergie
for i in range(40):
    a = (i + .5) / 40 * TAU
    if ecart(a, AXES) < .16: continue
    x, z = en(a, 15.0); h = R.uniform(.55, .75) if R.random() > .16 else R.uniform(.1, .3); q = [bloc(2.32, 7.2 + h, .95, BASALTE * R.uniform(.9, 1.12), .08, bas=BASALTE * .35).pose((0, -7.2, 0))]
    if h > .5: q.append(bloc(2.38, .16, 1.15, PIERRE * R.uniform(.9, 1.05), .05).pose((0, h - .04, 0)))
    if i % 2 == 0 and h > .5: q.append(bloc(.5, .5, .06, RUNE, .02, w=.35).pose((0, -1.4, .46), rz=math.pi / 4))
    M.ajoute(groupe(*q), at=(x, 0, z), ry=a)
for i in range(16): a = (i + .5) / 16 * TAU; x, z = en(a, 15.0); M.ajoute(groupe(bloc(.9, 1.15, 1.05, PIERRE, .08), tour([(.30, 1.12), (.42, 1.45), (.34, 1.42)], 7, OR)), at=(x, 0, z), ry=a); M.ajoute(flamme(R, .72, BRAISE if i % 2 else 0xff70d0), "feu", (x, 1.38, z))
n = 96 if LEGER else 132; V, F, W = [], [], []
for q, w in ((15.2, 0), (15.9, .6), (17.8, 1), (19.8, 1), (20.9, .5), (21.6, 0)): V += [(math.sin(a) * q, FLUX, math.cos(a) * q) for a in np.arange(n) / n * TAU]; W += [w] * n
F = [t for k in range(5) for i in range(n) for t in ((k * n + i, (k + 1) * n + i, (k + 1) * n + (i + 1) % n), (k * n + i, (k + 1) * n + (i + 1) % n, k * n + (i + 1) % n))]; M.ajoute(Piece(V, F, lin(MAGIE), None, W), "lave")
for _ in range(34): a = R.uniform(0, TAU); x, z = en(a, R.uniform(16, 21)); s = R.uniform(.5, 1.7); M.ajoute(rocher(R, s, s * R.uniform(.8, 1.8), s, BASALTE * R.uniform(.7, 1), 16), at=(x, FLUX - .2, z), ry=a)

# ---- gardiens colossaux, debout dans la douve
for i, a in enumerate(DIAG): x, z = en(a, 18.0); M.ajoute(groupe(gardien(R, lin(0x857894), OR, 0xffb45a if i % 2 else 0xff7ae0, cornes=True, eclat=1.0).pose((0, 0, 0), e=1.95), bloc(5.4, 2.2, 5.4, BASALTE, .3).pose((0, -1.6, 0))), at=(x, BAS + .7, z), ry=a + math.pi); M.ajoute(runes(R, 0xff8ae8, 1.0, 0, .8, .09).pose(rx=math.pi / 2), at=(x - math.sin(a) * 1.62, -1.9, z - math.cos(a) * 1.62), ry=a + math.pi)

# ---- ponts et portes
for a in AXES:
    for i in range(6): q = 14.9 + (i + .5) * 1.16; x, z = en(a, q); M.ajoute(groupe(bloc(3.5, .5, 1.12, DALLE * R.uniform(.88, 1.1), .06).pose((0, -.52, 0)), *[bloc(.4, .62, 1.1, PIERRE * R.uniform(.88, 1.06), .06).pose((s * 1.72, -.1, 0)) for s in (-1, 1)], runes(R, RUNE, .5, -.01, .5) if i % 2 == 0 else None), at=(x, .03, z), ry=a)
    for q in (16.6, 19.6): x, z = en(a, q); M.ajoute(bloc(3.2, 7, .9, BASALTE, .12, bas=BASALTE * .3), at=(x, -7.4, z), ry=a)
    x, z = en(a, 22.5); M.ajoute(groupe(arche(R, 3.0, 2.6, 2.2, PIERRE, 11, OR), *[tour([(1.15, -7), (1.0, -5), (.92, 4.6), (1.2, 5.0), (1.2, 5.7)], 9, [BASALTE * .7, DALLE, PIERRE * .9, PIERRE], jit=.06, rnd=R).pose((s * 3.05, 0, 0)) for s in (-1, 1)], bloc(5.0, 1.7, 2.0, DALLE, .1).pose((0, 4.6, 0)), runes(R, RUNE, 1.1, 0, .8, .10).pose((0, 5.45, -1.02), rx=-math.pi / 2), bloc(3.2, 4.2, .1, 0x3a1450, .02, w=.25).pose((0, -.1, .8)), *[bloc(.10, 4.0, .1, 0x2a2034, .02).pose((q * .5, -.1, -.2)) for q in range(-3, 4)], bloc(7.4, 6.6, 2.6, BASALTE * .8, .1).pose((0, -7.0, .4))), at=(x, 0, z), ry=a)
    for s in (-1, 1): bx, bz = en(a, 22.5, s * 3.05); M.ajoute(flamme(R, 1.35, BRAISE), "feu", (bx, 5.75, bz))

# ---- gradins : pans entiers et pans écroulés
NS, NR = 56, 9; niveau = np.zeros(NS, int)
for i in range(NS):
    a = (i + .5) / NS * TAU; k = 9 - 5.4 * np.exp(-(ecart(a, [math.pi * 1.78]) / .30) ** 2) - 6.2 * np.exp(-(ecart(a, [.62]) / .24) ** 2) - 4.5 * np.exp(-(ecart(a, [2.6]) / .26) ** 2) - 5.6 * np.exp(-(ecart(a, [3.95]) / .30) ** 2); niveau[i] = int(np.clip(round(k + R.uniform(-.8, .8)), 2, NR))
def ame(R):
    h = R.uniform(.55, .8); c = [0x7ad8ff, 0xb58aff, 0xff9ae0, 0x9affe0][R.integers(4)]; v, f = boule(0); return groupe(tour([(.24, 0), (.20, h * .55), (.07, h * .78)], 5, c, bouche=False), Piece(v * .15 + [0, h * .98, 0], f, lin(c)))
for i in range(NS):
    a = (i + .5) / NS * TAU; porte = ecart(a, AXES) < .15
    x, z = en(a, 22.6)
    if not porte:
        w = TAU * 22.0 / NS; q = [bloc(w, 5.6, 1.6, DALLE * R.uniform(.85, 1.05), .08, bas=BASALTE * .4).pose((0, -7.0, -.1)), bloc(w * 1.02, .3, 1.9, PIERRE, .06).pose((0, -1.5, -.1))]
        if i % 2 == 0: q += [bloc(w * .5, 2.3, .2, lin(0x2c1838), .06).pose((0, -4.6, -.88)), tour([(w * .25, 0), (w * .25, .2)], 10, lin(0x2c1838)).pose((0, -2.3, -.98), rx=math.pi / 2), bloc(w * .30, 1.5, .1, 0xff8a4a, .04, w=.30).pose((0, -4.4, -.94))]
        M.ajoute(groupe(*q), at=(x, 0, z), ry=a)
        if i % 4 == 1: bx, bz = en(a, 21.5); M.plante(banniere(R, 4.6, 1.3, 0x5a2a86 if i % 8 == 1 else 0x8a2f5a, OR, .80), (bx, -5.4, bz), a + math.pi)
    for k in range(niveau[i]):
        if porte and k < 5: continue
        q = 23.6 + k * 1.75; y = -1.2 + k * .98 + max(0, k - 5) * .22; w = TAU * q / NS * 1.01; x, z = en(a, q); casse = k == niveau[i] - 1 and niveau[i] < NR; h = 2.2 if k else 6.0
        M.ajoute(bloc(w * (R.uniform(.55, .9) if casse else 1), h, 1.80, (DALLE if k % 2 else PIERRE * .92) * R.uniform(.84, 1.08), .07, bas=BASALTE * .45), at=(x, y - h, z), ry=a + (R.normal(0, .06) if casse else 0), rz=R.normal(0, .05) if casse else 0)
        if not casse:
            for _ in range(R.integers(0, 2 if LEGER else 3)): l = R.uniform(-.42, .42) * w; sx, sz = en(a, q - .15, l); M.ajoute(ame(R), "ame", (sx, y + .02, sz), a + math.pi + R.uniform(-.3, .3), R.uniform(1.0, 1.35)); M.couches["ame"][-1].w[:] = R.random()
    q = 23.6 + NR * 1.75
    if niveau[i] == NR:                                                                     # galerie haute
        x, z = en(a, q); w = TAU * q / NS; y = 8.4; M.ajoute(groupe(bloc(w * 1.01, 14, 2.2, BASALTE * 1.1, .1, bas=BASALTE * .3).pose((0, -14, 0)), *([colonne(R, 5.4, .42, PIERRE * R.uniform(.85, 1.05), 7).pose((-w / 2, 0, -.4))] if i % 2 else [bloc(.9, 5.6, 1.0, DALLE, .08).pose((-w / 2, 0, 0))]), bloc(w * 1.02, .9, 1.9, PIERRE * R.uniform(.9, 1.05), .1).pose((0, 5.5, -.1)), bloc(w * 1.02, .3, 2.3, OR, .06).pose((0, 6.35, -.1))), at=(x, y, z), ry=a)
        if i % 7 == 3: M.ajoute(flamme(R, 1.8, BRAISE), "feu", (x, y + 6.7, z)); M.ajoute(vasque(R, PIERRE, .3, OR, 1.4), at=(x, y + 6.5, z))
    elif R.random() < .85:                                                                  # éboulis
        for _ in range(3): d = 23.6 + niveau[i] * 1.75 + R.uniform(-.6, 1.6); x, z = en(a + R.uniform(-.05, .05), d); y = -1.2 + niveau[i] * .8 - 1.2; M.ajoute(rocher(R, *R.uniform(1.0, 2.6, 3), DALLE * R.uniform(.7, 1), 14), at=(x, y, z), ry=R.uniform(0, 6))

# ---- cristaux, anneau de runes, fragments suspendus
def cristal(R, h, c, n=5):
    q = []
    for i in range(n):
        a = i * 2.4; k = 1.0 if i == 0 else R.uniform(.35, .7); H, s = h * k, h * .15 * (.7 + .5 * k); q.append(tour([(s * .75, 0), (s, H * .22), (s * .86, H * .74), (.01, H)], 6, np.array([lin(c) * .55, lin(c), lin(c) * 1.5]), w=.42).pose((math.sin(a) * h * .16 * (i > 0), -.1, math.cos(a) * h * .16 * (i > 0)), a, rx=R.uniform(.15, .5) * (i > 0)))
    return groupe(*q)
CR = [cristal(R, h, c, n) for h, c, n in ((2.6, 0x9a5cff, 6), (1.8, 0xff6ad8, 5), (3.6, 0x7a6cff, 7), (1.2, 0xff9a5a, 4))]
for _ in range(20): a = R.uniform(0, TAU); x, z = en(a, R.choice([15.9, 21.2]) + R.uniform(-.3, .3)); M.ajoute(CR[R.integers(4)], at=(x, FLUX - .1, z), ry=a, e=R.uniform(.7, 1.3))
for i in range(NS):
    if niveau[i] < NR - 1 and R.random() < .75: a = (i + .5) / NS * TAU; x, z = en(a, 23.6 + niveau[i] * 1.75 + .4); M.ajoute(CR[R.integers(3)], at=(x, -1.4 + niveau[i] * .86, z), ry=a, e=R.uniform(1.0, 1.9))
A = []
for i in range(18): a = i / 18 * TAU; x, z = en(a, 11.5); A.append(groupe(bloc(3.7, .9, .8, PIERRE * .9, .10).pose((0, -.45, 0)), bloc(3.75, .14, .92, OR, .03).pose((0, .36, 0)), bloc(3.75, .14, .92, OR, .03).pose((0, -.52, 0)), runes(R, RUNE if i % 2 else 0xff7ae0, .62, 0, .9, .08).pose((0, -.02, -.42), rx=-math.pi / 2), runes(R, RUNE if i % 2 else 0xff7ae0, .62, 0, .9, .08).pose((0, -.02, .42), rx=math.pi / 2)).pose((x, 0, z), a))
M.objet("anneau", groupe(*A), (0, 14.5, 0), tourne="y", vitesse=.05, houle=.25)
for i in range(11):
    a = R.uniform(0, TAU); q, y, e = R.uniform(40, 74), R.uniform(4, 22), R.uniform(.9, 2.2); x, z = en(a, q)
    b = falaise(R, 3.6, 3.8, 3.2, BASALTE * 1.6, 0x8a7a9c, 7, 3); b.v[:, [0, 2]] *= (1 - .8 * pas(0, -3.6, b.v[:, 1]))[:, None]; M.objet("fragment", groupe(b, CR[i % 4].pose((.4, 0, .2), e=.6), bloc(1.0, .9, .8, PIERRE, .08).pose((-.8, 0, -.5), .4)).pose(e=e), (x, y, z), tourne="flotte", vitesse=.2, ry=R.uniform(0, 6), houle=R.uniform(.3, .8))

# ---- dehors : mer de brume, aiguilles de pierre
def hauteur(x, z): r = np.hypot(x, z); return -15 + bruit(x, z, .03, 4, graine=5) * 4 + pas(60, 180, r) * 10 * np.clip(bruit(x, z, .02, 4, graine=6) + .4, 0, 1)
P = semis([48, 100, 240], [7, 7, 14], 3); M.ajoute(relief(P, hauteur, lambda x, y, z, p, N: mix(lin(0x3a2a50), lin(0x6a3a68), bruit(x, z, .05, 3, graine=8) * .5 + .5), lambda x, z: np.hypot(x, z) > 40))
for i in range(70):
    a, q = i * 2.39996, R.uniform(58, 175); x, z = en(a, q); h = R.uniform(16, 42) * (.6 + q / 170); s = h * R.uniform(.16, .26); n = 7; t = lin(0x54406a) * R.uniform(.8, 1.2); k = tour([(s * 1.4, -4), (s, h * .18), (s * .78, h * .45), (s * .42, h * .78), (.05, h)], n, np.array([t * .8, t, t * 1.1, t * 1.35]), jit=.12, rnd=R); k.v[:, 0] += np.sin(k.v[:, 1] * .09 + i) * s * .35; M.ajoute(k, at=(x, -15, z), ry=R.uniform(0, 6))
def nuage(e): n = R.integers(5, 8); return groupe(*[(lambda v, f: Piece(v * [r * 1.6, r * .5, r] * (1 + R.uniform(-.07, .07, (len(v), 1))) + [x, r * .2 + R.uniform(-.1, .1) * e, R.uniform(-.5, .5) * e], f, np.array([.80, .52, .72]), v, 0))(*boule(1)) for x, r in [((i - n / 2) * e * .95, e * (1.25 - .8 * abs(i / (n - 1) - .5) * 1.6) * R.uniform(.85, 1.1)) for i in range(n)]])
for i in range(20): a = i / 20 * TAU + R.uniform(-.15, .15); q = R.uniform(70, 200); M.ajoute(nuage(R.uniform(6, 14)), "nuage", (q * math.cos(a), R.uniform(-9, 6) if i % 2 else R.uniform(24, 60), q * math.sin(a)), -a + math.pi / 2)

# ---- bordure du plateau
def dalle(R, l, p, i, r):
    c = mix(BASALTE, DALLE, .55) * R.uniform(.88, 1.1); q = [bloc(l, .22, p, c if r else PIERRE * R.uniform(.80, .95), .045)]
    if r and i % 3 == 1: q.append(runes(R, RUNE if i % 2 else 0xff6ad0, .44, .212, .55))
    return groupe(*q)
def coin(R): return [("pierre", groupe(bloc(1.3, .5, 1.3, BASALTE * 1.1, .08), vasque(R, PIERRE, 1.1, OR).pose((0, .45, 0)), *[bloc(.42, .20, .04, RUNE, .02, w=.6).pose((.655 * math.sin(a), .15, .655 * math.cos(a)), a) for a in AXES])), ("feu", flamme(R, .9, BRAISE).pose((0, 1.75, 0)))]
terrasse(M, dalle, 2, (0, .05), jeu=.045, y=.05, dy=.012, penche=.006, coins=coin)

S = np.array(SOLEIL) / np.linalg.norm(SOLEIL)
def ciel(d): return mix(np.array([.95, .48, .52]) * .85, np.array([.34, .24, .80]) * .95, np.clip(d[:, 1], 0, 1) ** .55) + np.array([1.0, .45, .28]) * (np.clip(d @ S, 0, 1) ** 4)[:, None]
M.infos = {"soleil": SOLEIL, "monde": "arene"}
cuisson(M, SOLEIL, np.array([1.0, .76, .66]) * 2.3, ciel, rayons=48 if LEGER else 80, emet={"feu": 7, "lave": 3.2, "pierre": 2.0})
ecrire(M, sys.argv[-1])
