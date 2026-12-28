"""Le Royaume : une fin d'après-midi dorée. L'esplanade du tournoi, le pont, les remparts, la ville et son château ; de l'autre côté, le port et la mer."""
import sys
from batir import *

LEGER = "--leger" in sys.argv
M = Monde("royaume", 23); R = M.rnd
VILLE, EAU, MER = -7.0, -8.6, -8.6; EX, EZ, ER = 14.5, 13.5, 3.0
CREME, ROSE, OR, VIOLET, MARBRE = lin(0xe3cda6), lin(0xc79a86), 0xe9ac38, 0x6a469e, lin(0xe6dac4); TOITS = (0x5f4a9c, 0x74509a, 0x4f549e, 0x9a5078, 0x6b4590)
CANAL = chemin([(24, -80), (25.5, -44), (25, -18), (23.5, -3), (20.5, 8), (16.2, 16.2), (8, 21), (-4, 24), (-20, 24), (-34, 15), (-46, 0), (-62, -8)], 170)
MUR = [(31.5, -22), (30, -5), (26.2, 9), (19.6, 19.6), (9, 26.6), (-5, 29.6), (-21, 29.6)]
CH = np.array([44., 44.]); PH = np.array([-29., -25.])                         # château, colosse du port


def hauteur(x, z):
    r = np.hypot(x, z); s = -(x + z) / math.sqrt(2); v = VILLE + bruit(x, z, .06, 3, graine=2) * .35 + pas(62, 150, r) * (6 + 16 * np.clip(bruit(x, z, .017, 4, graine=4) + .35, 0, 1.3)) * pas(24, 0, s)
    v = v + pas(120, 215, r) * pas(10, -40, s) * (12 + 70 * np.clip(bruit(x, z, .0098, 6, .5, 9, True) + .15, 0, 1) ** 1.4)
    c = np.hypot(x - CH[0], z - CH[1]); v = v + (4.4 - VILLE) * pas(21, 15.2, c + bruit(x, z, .18, 3, graine=6) * 1.6) * pas(120, 60, r)
    k = pas(25.5, 30, s + bruit(x, z, .05, 3, graine=7) * 1.2 - 4 * np.exp(-((x - z) / 26) ** 2)); v = v + (MER - 5 - v) * k                       # mer
    q, _ = proche(x, z, CANAL); k = pas(2.35, 2.95, q); v = np.minimum(v, (MER - 2) + (np.maximum(v, MER - 2) - (MER - 2)) * k)
    d = rectangle(x, z, EX, EZ, ER); return v + (-.10 - v) * pas(.05, -.35, d)


def couleur(x, y, z, pente, N):
    r = np.hypot(x, z); s = -(x + z) / math.sqrt(2); t = bruit(x, z, .3, 3, graine=31) * .5 + .5; c = mix(lin(0xb0926e), lin(0xc9ab80), t); h = mix(lin(0x8a9a4c), lin(0xb9a955), bruit(x, z, .05, 4, graine=32) * .5 + .5); c = mix(c, h, pas(.42, .66, bruit(x, z, .06, 3, graine=33) * .5 + .5 + pas(44, 70, r)))
    j = (np.abs(x - 20) < 4.5) & (np.abs(z + 14) < 14); c = mix(c, lin(0x7f9a4a), j * .9)
    roche = mix(lin(0xb58d78), lin(0x8f7796), pas(40, 150, r)) * (1 + .2 * bruit(x * .4, y * 2 + z * .4, .5, 3, graine=41))[:, None]; c = mix(c, roche, pas(.7, 1.2, pente)); c = mix(c, lin(0xf3d9d2), pas(34, 50, y + bruit(x, z, .08, 3, graine=43) * 9) * pas(1.9, .9, pente)); c = mix(c, lin(0xe6c998), pas(MER + 1.0, MER + .3, y) * (s > 16)); c = mix(c, lin(0x2d6470), pas(MER, MER - 1.2, y))
    return c * (1 + .06 * bruit(x, z, .8, 2, graine=45))[:, None]


k = 1.35 if LEGER else 1.0; P = semis([19, 34, 60, 125, 270], [1.7 * k, 1.05 * k, 2.2 * k, 4.8 * k, 9.5 * k], 2); M.ajoute(relief(P, hauteur, couleur, lambda x, z: rectangle(x, z, EX - .6, EZ - .6, ER) > 0))
sol = lambda x, z: float(hauteur(np.array([x], float), np.array([z], float))[0])
Pe = semis([20, 45, 90, 270], [2.2 * k, 1.6 * k, 4 * k, 14 * k], 7); plat = lambda x, z: np.full(np.shape(x), MER)
E = relief(Pe, plat, lambda x, y, z, p, N: mix(lin(0x5fb8b4), lin(0x245f8e), pas(.1, 2.6, y - hauteur(x, z))), lambda x, z: hauteur(x, z) < MER + .5); E.w = np.clip((MER - hauteur(E.v[:, 0], E.v[:, 2])) / 1.8, 0, 1); M.ajoute(E, "eau")

# ---- esplanade : dallage, soubassement, balustrades
D = 1.5
for i in range(-10, 11):
    for j in range(-10, 11):
        x, z = (i + .5 * 0) * D, j * D
        if rectangle(x, z, EX - .3, EZ - .3, ER) > -.45 or (abs(x) < 6.9 and abs(z) < 4.6): continue
        M.ajoute(quads([[(-.72, 0, .72), (.72, 0, .72), (.72, 0, -.72), (-.72, 0, -.72)]], (ROSE if (i + j) % 2 else lin(0xb98d80)) * R.uniform(.86, 1.05)) if LEGER else bloc(D - .05, .12, D - .05, (ROSE if (i + j) % 2 else lin(0xb48a80)) * R.uniform(.88, 1.05), .03), at=(x, -.02 if LEGER else -.13, z))
def dalle(R, l, p, i, r):
    c = lin(0xd6bf9f) * R.uniform(.50, .60)          # plus sombre que les cases : le plateau reste la zone la plus claire
    if r == 1: return groupe(bloc(l, .22, p, lin(0x6a4a80) * R.uniform(.90, 1.06), .035), bloc(l * .40, .05, p * .40, 0xc48f34, .02).pose((0, .195, 0), math.pi / 4) if i % 2 == 0 else None)
    return bloc(l, .22, p, c, .035)
def coin(R): return [("pierre", groupe(bloc(1.25, .34, 1.25, MARBRE, .06), vasque(R, MARBRE, 1.15).pose((0, .3, 0)))), ("feu", flamme(R, .82).pose((0, 1.62, 0)))]
terrasse(M, dalle, 3, (0,), jeu=.035, y=.045, dy=.004, penche=.002, coins=coin, coin=2.15)
def contour(a, b, r, n):
    """Points et orientations le long d'un rectangle arrondi."""
    L = []; seg = [((-a + r, b), (a - r, b), 0), ((a, b - r), (a, -b + r), math.pi / 2), ((a - r, -b), (-a + r, -b), math.pi), ((-a, -b + r), (-a, b - r), -math.pi / 2)]
    for (p, q, an), (cx, cz) in zip(seg, ((a - r, b - r), (a - r, -b + r), (-a + r, -b + r), (-a + r, b - r))):
        d = math.dist(p, q); m = max(1, int(round(d / n)))
        for i in range(m): u = (i + .5) / m; L.append((p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, an, d / m))
        for i in range(3): t = an + (i + .5) / 3 * math.pi / 2; L.append((cx + math.sin(t) * r, cz + math.cos(t) * r, t, r * math.pi / 6 * 1.06))
    return L
def face(x, z): return math.atan2(x, z)
PONT, ESC = math.pi / 4, -3 * math.pi / 4
def ouvert(x, z, l=3.1): return any(abs(x * math.cos(a) - z * math.sin(a)) < l and x * math.sin(a) + z * math.cos(a) > 0 for a in (PONT, ESC))
for x, z, an, l in contour(EX, EZ, ER, 3.4):
    q = [bloc(l, 7.6, 1.1, lin(0xc8a584), .06, bas=lin(0x8b6a66)).pose((0, -7.7, -.35)), bloc(l, .3, 1.5, CREME, .06).pose((0, -.34, -.3)), bloc(l, .3, 1.35, lin(0xa98568), .06).pose((0, -4.0, -.3)), bloc(.55, 7.2, .5, CREME * .92, .06, bas=lin(0x9a7a70)).pose((l / 2 - .3, -7.7, .3))]
    if l > 2.4: q += [bloc(1.3, 2.3, .2, lin(0x5a4356), .06).pose((-.2, -3.4, .14)), tour([(.65, 0), (.65, .2)], 12, lin(0x5a4356)).pose((-.2, -1.1, .14), rx=math.pi / 2)]
    M.ajoute(groupe(*q), at=(x, 0, z), ry=an)
    if not ouvert(x, z): M.ajoute(balustrade(l - .5 if l > 2.4 else l - .1, MARBRE, pas_=.75 if LEGER else .55), at=(x, -.04, z), ry=an); M.ajoute(groupe(bloc(.55, 1.05, .55, MARBRE, .05), bloc(.68, .12, .68, MARBRE * 1.05, .03).pose((0, 1.03, 0)), tour([(.10, 0), (.24, .14), (.26, .30), (.14, .48), (.02, .56)], 7, OR).pose((0, 1.13, 0))), at=(x + math.cos(an) * l / 2, -.04, z - math.sin(an) * l / 2), ry=an)
# massifs de roses
for sz in (-1, 1):
    for x in (-6.6, 0, 6.6):
        M.ajoute(bloc(4.6, .32, 1.1, MARBRE * .95, .05), at=(x, -.1, sz * 11.75))
        for _ in range(9 if LEGER else 16): p = (x + R.uniform(-2.1, 2.1), .26, sz * 11.75 + R.uniform(-.36, .36)); M.ajoute(feuilles(R, (0, 0, 0), R.uniform(.24, .36), 0x5a8c48, 10, .55, .7, noyau=0, w=.25), "feuille", p); [M.ajoute(feuilles(R, (0, 0, 0), .10, [0xff7f9e, 0xffd9c9, 0xe8506e][R.integers(3)], 5, .8, .8, noyau=0, w=.3), "feuille", (p[0] + R.uniform(-.25, .25), p[1] + R.uniform(.16, .28), p[2] + R.uniform(-.25, .25))) for _ in range(2)]
# champions de pierre à l'entrée du pont et du grand escalier
for a in (PONT, ESC):
    for s in (-1, 1): x, z = math.sin(a) * 15.6 + s * 4.3 * math.cos(a), math.cos(a) * 15.6 - s * 4.3 * math.sin(a); M.ajoute(groupe(bloc(2.5, .3, 2.5, MARBRE * .9, .06), bloc(1.95, .75, 1.95, MARBRE, .08).pose((0, .28, 0)), bloc(2.2, .18, 2.2, MARBRE * 1.05, .05).pose((0, 1.0, 0)), gardien(R, lin(0xdcc7ae), OR).pose((0, 1.18, 0), e=.74)), at=(x, -.08, z), ry=a + math.pi)

# ---- pont, remparts, porte
def en(a, r, l=0.0): return math.sin(a) * r + l * math.cos(a), math.cos(a) * r - l * math.sin(a)
for i in range(9):
    r = 18.4 + i * 1.02; y = -.1 - i * .17; x, z = en(PONT, r); q = [bloc(5.0, .5, 1.04, CREME * R.uniform(.88, 1.02), .05).pose((0, -.5, 0))] + [bloc(.42, .85, 1.0, MARBRE * R.uniform(.93, 1.03), .06).pose((s * 2.4, 0, 0)) for s in (-1, 1)]
    if i in (2, 6): q += [bloc(4.7, 8.4, 1.1, lin(0xb8957c), .1, bas=lin(0x7e6468)).pose((0, -8.8, 0))]
    M.ajoute(groupe(*q), at=(x, y, z), ry=PONT)
    if i in (1, 4, 7):
        for s in (-1, 1): bx, bz = en(PONT, r, s * 2.75); M.plante(banniere(R, 3.6, .85, VIOLET, OR), (bx, y + .1, bz), PONT + math.pi)
for a, b in zip(MUR[:-1], MUR[1:]):
    a, b = np.array(a), np.array(b); d = math.dist(a, b); an = math.atan2(-(b[1] - a[1]), b[0] - a[0]); n = max(1, int(round(d / 6))); g0 = 3.4 if tuple(a) == MUR[3] else 0; g1 = 3.4 if tuple(b) == MUR[3] else 0; u = (b - a) / d; A, L = a + u * g0, d - g0 - g1
    for i in range(n): p = A + u * L * (i + .5) / n; M.ajoute(rempart(R, L / n, 6.6, 1.7, CREME * .92, VIOLET, meurt=not LEGER), at=(p[0], VILLE - .6, p[1]), ry=an + math.pi)
for i, (x, z) in enumerate(MUR):
    if i == 3: continue
    M.ajoute(tourelle(R, 1.7, 8.8, CREME * .95, TOITS[i % 3], 10, OR, ry=face(x, z)), at=(x, VILLE - .7, z)); o = np.array([-x, -z]) / math.hypot(x, z); M.plante(banniere(R, 3.4, 1.1, VIOLET, OR), (x + o[0] * 1.95, VILLE + 2.7, z + o[1] * 1.95), face(-x, -z))
x, z = MUR[3]; porte = groupe(*[tourelle(R, 2.1, 12.5, CREME, TOITS[0], 12, OR, 4, ry=math.pi).pose((s * 3.7, -6.2, 0)) for s in (-1, 1)], bloc(5.4, 5.0, 2.6, CREME * .98, .08).pose((0, 3.6, 0)), arche(R, 3.3, 2.4, 3.0, MARBRE, 11, OR).pose((0, -.3, 0)), bloc(5.4, 6.0, 2.5, CREME * .8, .08).pose((0, -6.3, 0)), creneaux(5.4, 2.8, CREME).pose((0, 8.6, 0)), bloc(5.6, .26, 3.0, OR, .05).pose((0, 8.4, 0)), tour([(.95, 0), (.95, .16), (.70, .2)], 14, OR).pose((0, 6.4, -1.36), rx=-math.pi / 2), tour([(.66, 0), (.66, .06)], 14, 0xffd98a, w=.7).pose((0, 6.4, -1.56), rx=-math.pi / 2), *[bloc(.10, 3.6, .1, 0x3a3040, .02).pose((s * .5, -.2, .4)) for s in range(-3, 4)], bloc(3.4, 3.7, .1, 0xffb75a, .02, w=.35).pose((0, -.2, 1.1)))
M.ajoute(porte, at=(x, -1.55, z), ry=PONT)

# ---- grand escalier et port
x, z = en(ESC, 18.2); M.ajoute(escalier(7.0, 6.7, 8.4, 13, MARBRE * .94), at=(x, -.08, z), ry=ESC)
for i in range(-9, 10):
    for j in range(2): x, z = en(ESC, 27.4 + j * 2.1, i * 2.4); M.ajoute(bloc(2.36, 2.8, 2.06, lin(0xb99c82) * R.uniform(.88, 1.06), .05, bas=lin(0x6f5a62)), at=(x, VILLE - 2.6, z), ry=ESC)
for i in range(-7, 8, 2): x, z = en(ESC, 30.2, i * 2.9); M.ajoute(groupe(tour([(.20, 0), (.16, .5), (.22, .56), (.20, .7)], 7, 0x5a4650)), at=(x, VILLE + .15, z))
x, z = PH; M.ajoute(groupe(bloc(6.4, 3.2, 6.4, lin(0xb99c82), .2, bas=lin(0x5f4f5c)).pose((0, MER - 2.4, 0)), bloc(5.2, 2.0, 5.2, CREME * .9, .15).pose((0, MER + .7, 0)), bloc(5.8, .5, 5.8, OR, .1).pose((0, MER + 2.6, 0)), gardien(R, lin(0xc9b7a4), OR, 0xffe6a0).pose((0, MER + 3.1, 0), e=3.1)), at=(x, 0, z), ry=math.pi / 4)
for a, e in ((-.62, 1.0), (.55, 1.15)):                                                    # brasiers du port
    x, z = en(ESC + a, 30); M.ajoute(vasque(R, lin(0x8f7a80), 2.2, OR, 1.7), at=(x, VILLE + .1, z)); M.ajoute(flamme(R, 1.8), "feu", (x, VILLE + 2.6, z))
for x, z, a, e in ((-19, -34, .5, 1.25), (-37, -14, 1.9, 1.35), (-44, -38, -.4, 1.5), (-26, -58, 1.0, 1.6), (-70, -34, .2, 1.8), (-58, -72, 2.2, 1.9)):
    c, v = bateau(R, e, 0xf7e9d0 if R.random() < .6 else 0xe9b9a0); s, q = math.sin(a), math.cos(a); M.objet("bateau", c, (x, MER - .1, z), tourne="flotte", vitesse=.5, ry=a, houle=.12); M.objet("voile", v, (x, MER - .1, z), tourne="flotte", vitesse=.5, ry=a, houle=.12)
x, z = -66, 6; M.ajoute(groupe(falaise(R, 13, 9, 12, 0x9a7c78, 0x8a9a4c, 9, 4).pose((0, 3.2, 0)), tour([(2.6, 3), (2.2, 5), (1.7, 15), (2.3, 15.6), (2.3, 16.2)], 12, [0xd8c4a8, 0xf0e4d0, 0xf0e4d0, OR]), tour([(1.4, 16.2), (1.4, 18.6)], 8, 0xffd27a, w=1.0), toit(2.1, 2.6, 10, VIOLET, 4, R).pose((0, 18.6, 0))), at=(x, MER, z))

# ---- ville et château
posees = []
def place_ville(x, z): return hauteur(np.array([x]), np.array([z]))[0]
G = semis([84], [4.3 if not LEGER else 5.4], 5)
for x, z in G:
    r = math.hypot(x, z); s = -(x + z) / math.sqrt(2)
    if s > 15 or rectangle(x, z, EX, EZ, ER) < 5 or proche(np.array([x]), np.array([z]), CANAL)[0][0] < 5.6 or math.dist((x, z), CH) < 20.5 or proche(np.array([x]), np.array([z]), np.array(MUR, float))[0][0] < 3.4 or abs(x - z) < 3.6 and x > 0: continue
    if x > 0 and z < 6 and x < 29.5: continue                                                 # jardins
    if bruit(x, z, .06, 3, graine=52) < -.22 or r > 58 and R.random() < .35: continue
    y = place_ville(x, z)
    if y > 6 or y < VILLE - 1: continue
    M.ajoute(maison(R, R.uniform(2.4, 3.3), R.uniform(2.0, 2.6), R.uniform(1.7, 3.6), TOITS[R.integers(5)], [0xf0dfc0, 0xe8cfae, 0xf2e6d2][R.integers(3)], 0x6d4a52, 4, 5, 0xffcf7a, .6, simple=LEGER or r > 31), at=(x, y - .15, z), ry=round(face(x, z) / (TAU / 8)) * TAU / 8 + R.uniform(-.18, .18) + (math.pi / 2 if R.random() < .5 else 0)); posees.append((x, z))
x, z = 6, 45; M.ajoute(groupe(bloc(9, 6, 9, CREME, .1), *[bloc(1.0, 6.6, 1.0, MARBRE, .08).pose((sx * 4.4, 0, sz * 4.4)) for sx in (-1, 1) for sz in (-1, 1)], bloc(9.6, .5, 9.6, OR, .08).pose((0, 5.9, 0)), tour([(3.7, 6.3), (3.7, 8.6), (4.0, 8.7), (4.0, 9.1)], 14, [CREME * .95, MARBRE, OR and lin(OR)]), tour([(3.8, 9.1), (3.7, 10.4), (3.1, 12.0), (2.0, 13.2), (.7, 13.9)], 14, [0x7a5a3a and 0xe0a83a, 0xe9b448, 0xf0c25a, 0xf6d27a]), tour([(.5, 13.8), (.42, 15.2), (.55, 15.3), (.03, 17.4)], 8, MARBRE), *[bloc(1.0, 3.2, .1, 0xffcf7a, .03, w=.6).pose((q * 4.52, 1.6, p * 4.52), a) for q, p, a in QUATRE]), at=(x, sol(x, z) - .2, z), ry=face(x, z) + math.pi)
def chateau():
    c, t, q = CREME, TOITS, []; w = lin(0xf0dcc0)
    q += [bloc(11, 13, 9, c, .12, bas=c * .7), comble(R, 11, 9, 13, 5.2, t[0], 6, 9, c), bloc(7, 9, 7, c * .97, .1).pose((-8.2, 0, 1)), comble(R, 7, 7, 9, 4.2, t[1], 5, 6, c).pose((-8.2, 0, 1)), bloc(7, 10, 7, c * .97, .1).pose((8.2, 0, 1)), comble(R, 7, 7, 10, 4.2, t[2], 5, 6, c).pose((8.2, 0, 1))]
    q += [bloc(.7, 12.2, .9, c * 1.05, .08).pose((x, 0, 4.7)) for x in (-5.2, -2.6, 2.6, 5.2)] + [bloc(1.15, 6.4, .16, 0xffc766, .05, w=.55).pose((x, 3.6, 4.52)) for x in (-3.9, 3.9)]
    q += [tour([(1.9, 0), (1.9, .22), (1.55, .3)], 16, MARBRE).pose((0, 9.2, 4.5), rx=math.pi / 2), tour([(1.5, 0), (1.5, .1)], 16, 0xffb0c0, w=.75).pose((0, 9.2, 4.72), rx=math.pi / 2)] + [bloc(.12, 2.9, .1, MARBRE, .02).pose((0, 7.75, 4.84), rz=0) for _ in range(1)] + [bloc(2.9, .12, .1, MARBRE, .02).pose((0, 9.14, 4.84))]
    q += [arche(R, 2.8, 2.6, 1.6, MARBRE, 11, OR).pose((0, 0, 5.0)), bloc(2.8, 4.2, .1, 0xffb75a, .03, w=.4).pose((0, 0, 4.6))]
    for x, z, r, h, k in ((-6, 5.2, 1.5, 17, 0), (6, 5.2, 1.5, 17, 0), (-6, -5, 1.6, 21, 1), (6, -5, 1.6, 23, 2), (0, -1.5, 2.7, 31, 0), (-12.4, 4.6, 1.3, 13, 2), (12.4, 4.6, 1.3, 14.5, 1), (-12.2, -3, 1.4, 18, 3), (12.2, -3, 1.4, 16, 3)): q.append(tourelle(R, r, h, w * R.uniform(.92, 1.02), t[k], 10 if r < 2 else 14, OR, 4, 5, 0xffcf7a, .6, 3.1).pose((x, 0, z)))
    return groupe(*q)
y = 4.3; M.ajoute(chateau(), at=(CH[0] + 1.5, y, CH[1] + 1.5), ry=PONT + math.pi)
for i in range(9):                                                                          # enceinte haute
    a = PONT + math.pi + (i - 4) * .62; x, z = CH + np.array([math.sin(a), math.cos(a)]) * 15.4; M.ajoute(tourelle(R, 1.5, 7.5, CREME * .9, TOITS[i % 4], 9, OR, 2, 4), at=(x, y - 1.6, z))
    if i < 8: b = a + .31; x, z = CH + np.array([math.sin(b), math.cos(b)]) * 14.8; M.ajoute(rempart(R, 9.0, 4.6, 1.2, CREME * .88, None, False), at=(x, y - 1.4, z), ry=b)
for i in range(46):
    a = PONT + math.pi + R.uniform(-2.6, 2.6); d = R.uniform(15.8, 18.5); x, z = CH + np.array([math.sin(a), math.cos(a)]) * d; b = sol(x, z); t = R.uniform(.45, .95); h = (4.6 - b) * t + 1.0; M.ajoute(falaise(R, R.uniform(3, 5), h + 1.5, R.uniform(2.5, 4), lin(0xb08a78) * R.uniform(.85, 1.1), 0x8a9a4c if R.random() < .6 else None, 7, 3), at=(x, b + h - .8, z), ry=a)

# ---- jardins, arbres
def cypres(e, c): return tube([[0, -.1, 0], [0, .9 * e, 0]], .09 * e, 5, 0x5a4030), feuilles(R, (0, 2.3 * e, 0), .62 * e, c, 24 if LEGER else 40, .55, 3.1, noyau=0 if LEGER else 1, w=.4, plume=.15)
cy = [cypres(e, c) for e, c in ((1.0, 0x4f7a48), (1.25, 0x457050), (.85, 0x5d8446))]; roses = [arbre(R, 4.2, touffes=8, n=16 if LEGER else 28, noyau=0, feuille=c, tronc=0x5a3f3c) for c in (0xf0a0ac, 0xf4bfae)]; boule_ = [arbre(R, 3.0, touffes=5, n=14 if LEGER else 22, feuille=c, racines=0, noyau=0, tronc=0x6b4a38) for c in (0x6f9446, 0x86a04c)]; ronds = [arbre(R, 4.6, touffes=6, n=10 if LEGER else 17, feuille=c, racines=0, noyau=0, pans=5) for c in (0x7d9648, 0xa39a48, 0x5f8648, 0xc0904a)]
def haie(x, z, l, p, ry=0.0):
    y = sol(x, z) - .1; M.ajoute(bloc(l, .8, p, 0x4f7a42, .08, bas=0x2f4f34), at=(x, y, z), ry=ry)
    for _ in range(int(l * p * 5)): u, v = R.uniform(-.5, .5) * l, R.uniform(-.5, .5) * p; M.ajoute(feuilles(R, (0, 0, 0), R.uniform(.16, .26), 0x64904a, 6, .8, .6, noyau=0, w=.12), "feuille", (x + u * math.cos(ry) + v * math.sin(ry), y + .8, z - u * math.sin(ry) + v * math.cos(ry)))
for z in (-24, -16, -8):
    for s in (-1, 1): haie(20 + s * 2.6, z, .7, 5.6)
    haie(20, z - 2.9, 2.6, .7); M.plante(boule_[R.integers(2)], (20, sol(20, z) - .1, z), R.uniform(0, 6), .9)
x, z = 20, -1.6; y = sol(x, z); M.ajoute(groupe(tour([(2.3, 0), (2.3, .5), (2.5, .55), (2.5, .7), (2.1, .7), (2.1, .45)], 14, MARBRE, bouche=False), tour([(.5, 0), (.3, .5), (.25, 1.5), (1.05, 1.9), (1.1, 2.05), (.2, 1.95), (.14, 2.8), (.5, 3.05), (.52, 3.15), (.05, 3.1)], 12, MARBRE)), at=(x, y - .1, z)); M.ajoute(tour([(2.1, 0), (2.1, .01)], 14, 0x6fc4c4, w=.5), "eau", (x, y + .42, z)); [M.ajoute(tube([[0, 3.05, 0], [math.sin(a) * .5, 3.0, math.cos(a) * .5], [math.sin(a) * 1.0, 1.9, math.cos(a) * 1.0], [math.sin(a) * 1.25, .5, math.cos(a) * 1.25]], [.05, .08, .1, .16], 4, 0xcdeef2, w=[0, .3, .6, 1]), "chute", (x, y - .1, z)) for a in np.arange(6) * TAU / 6]
def libre(x, z, d=2.4): return all((x - a) ** 2 + (z - b) ** 2 > d * d for a, b in posees) and proche(np.array([x]), np.array([z]), CANAL)[0][0] > 4.2 and math.dist((x, z), CH) > 20 and proche(np.array([x]), np.array([z]), np.array(MUR, float))[0][0] > 2.6
def place(n, r0, r1, fn, d=2.4, cond=lambda x, z: True):
    k = 0
    for _ in range(n * 14):
        a, r = R.uniform(0, TAU), math.sqrt(R.uniform(r0 * r0, r1 * r1)); x, z = r * math.cos(a), r * math.sin(a); s = -(x + z) / math.sqrt(2)
        if rectangle(x, z, EX, EZ, ER) < 2.2 or s > 19 and r < 60 or not cond(x, z) or not libre(x, z, d): continue
        y = sol(x, z)
        if y < VILLE - .8: continue
        fn(x, y, z); posees.append((x, z)); k += 1
        if k >= n: return
place(26 if LEGER else 44, 18, 40, lambda x, y, z: M.plante(cy[R.integers(3)], (x, y - .1, z), R.uniform(0, 6), R.uniform(.8, 1.3)), 1.9)
place(20 if LEGER else 34, 18, 46, lambda x, y, z: M.plante(roses[R.integers(2)] if R.random() < .5 else ronds[R.integers(4)], (x, y - .1, z), R.uniform(0, 6), R.uniform(.8, 1.15)), 2.6)
loin = [Piece(boule(1)[0] * [1.25, 1.1, 1.25] * (1 + R.uniform(-.13, .13, (42, 1))) + [0, 1.3, 0], boule(1)[1], np.clip(mix(lin(c) * .45, lin(c) * 1.2, boule(1)[0][:, 1] * .5 + .5), 0, 1), boule(1)[0], .3) for c in (0x7f8f45, 0xa8974a, 0x5f7d4a, 0xb98648)]
place(110 if LEGER else 240, 54, 125, lambda x, y, z: M.ajoute(loin[R.integers(4)], "feuille", (x, y - .1, z), R.uniform(0, 6), R.uniform(1.0, 2.1)), 2.6)
for x, z in ((-11.4, 12.2), (11.4, -12.2)): M.plante(roses[0], (x, -.1, z), R.uniform(0, 6), .8)
for x, z in ((-12.9, 4.4), (-12.9, -4.4), (12.9, -4.4), (12.9, 4.4), (-12.9, 0), (12.9, 0)): M.ajoute(tour([(.34, 0), (.46, .5), (.52, .55), (.42, .6)], 8, 0xb0674e), at=(x, -.08, z)); M.plante(boule_[0], (x, .4, z), R.uniform(0, 6), .52)
def nuage(e): n = R.integers(5, 8); return groupe(*[(lambda v, f: Piece(v * [r * 1.3, r * .7, r] * (1 + R.uniform(-.07, .07, (len(v), 1))) + [x, r * .3 + R.uniform(-.1, .1) * e, R.uniform(-.5, .5) * e], f, np.array([1.0, .93, .88]), v, 0))(*boule(1)) for x, r in [((i - n / 2) * e * .95, e * (1.25 - .8 * abs(i / (n - 1) - .5) * 1.6) * R.uniform(.85, 1.1)) for i in range(n)]])
for i in range(13): a = i / 13 * TAU + R.uniform(-.15, .15); r = R.uniform(130, 215); M.ajoute(nuage(R.uniform(7, 14)), "nuage", (r * math.cos(a), R.uniform(26, 62), r * math.sin(a)), -a + math.pi / 2)

SOLEIL = [-.62, .52, .42]; S = np.array(SOLEIL) / np.linalg.norm(SOLEIL)
def ciel(d): return mix(np.array([1.0, .72, .62]) * .95, np.array([.42, .46, .95]) * .95, np.clip(d[:, 1], 0, 1) ** .6) + np.array([1.0, .58, .22]) * (np.clip(d @ S, 0, 1) ** 5)[:, None] * 1.1
M.infos = {"soleil": SOLEIL, "monde": "royaume"}
cuisson(M, SOLEIL, np.array([1.0, .80, .55]) * 2.6, ciel, rayons=48 if LEGER else 72, emet={"feu": 6})
ecrire(M, sys.argv[-1])
