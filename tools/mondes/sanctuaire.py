"""Le Sanctuaire : l'accueil du jeu. Un podium de cristal au-dessus d'une mer de nuages ; au loin, les quatre terres de Luxeria en îles suspendues.
Vu d'un seul côté (caméra vers -z, longue focale) : rien n'est construit derrière elle."""
import sys
from batir import *

LEGER = "--leger" in sys.argv
M = Monde("sanctuaire", 71); R = M.rnd
MARBRE, BLEU, NUIT, ROCHE, OR, CYAN = lin(0xc3cade), lin(0x6485c0), lin(0x44609a), lin(0x7f7f96), 0xe9b34a, 0x46e0ff
SOLEIL = [-.72, .52, .34]; SOL = -.46
def en(a, r): return math.sin(a) * r, -math.cos(a) * r                                       # a = 0 : droit devant la caméra
def vers(az, d): a = math.radians(az); return math.sin(a) * d, -math.cos(a) * d
def anneau(r, l, y, c, w, n=72, pose=0): A = np.arange(n + 1) / n * TAU; V = [(math.sin(a) * q, y, math.cos(a) * q) for a in A for q in (r, r + l)]; return Piece(V, [t for i in range(n) for t in ((i * 2, i * 2 + 1, i * 2 + 3), (i * 2, i * 2 + 3, i * 2 + 2))], lin(c), None, w)
def gemme(profil, n, C, W):
    """Prisme taillé : couleur et lumière montent en dégradé de la base à la pointe."""
    t = tour(profil, n, lin(0xffffff)); y = np.clip(t.v[:, 1], 0, None); h = [q[1] for q in profil]; t.c = np.clip(np.stack([np.interp(y, h, np.asarray(C)[:, k]) for k in range(3)], 1) * (.86 + .28 * (np.arange(len(y)) // 4 % 2))[:, None], 0, 1); t.w = np.interp(y, h, W); return t
def cristal(R, h, c, n=5, w=.20, serre=1.0):
    q = []
    for i in range(n):
        a = i * 2.4 + R.uniform(-.3, .3); k = 1.0 if i == 0 else R.uniform(.32, .72); H, s = h * k, h * .15 * (.7 + .5 * k)
        q.append(gemme([(s * .72, 0), (s, H * .20), (s * .84, H * .74), (.01, H)], 6, [lin(c) * .30, lin(c) * .62, lin(c) * 1.05, mix(lin(c), 1, .55)], [w * .3, w * .6, w, w * 2.4]).pose((math.sin(a) * h * .17 * (i > 0) * serre, -.1, math.cos(a) * h * .17 * (i > 0) * serre), a, rx=R.uniform(.12, .5) * (i > 0)))
    return groupe(*q)

# ---- podium : trois marches, filets d'or, anneau de lumière
for r, y0, y1, c in ((1.72, SOL, -.31, BLEU), (1.38, -.31, -.155, MARBRE), (1.05, -.155, 0, BLEU * 1.12)):
    M.ajoute(tour([(r, y0), (r, y1 - .035), (r - .035, y1)], 32, c)); M.ajoute(anneau(r - .13, .035, y1 + .003, OR, 0))
    for i in range(16): a = (i + .5) / 16 * TAU; M.ajoute(bloc(.26, .055, .03, CYAN, .008, w=.85), at=(math.sin(a) * (r - .008), (y0 + y1) / 2 - .03, math.cos(a) * (r - .008)), ry=a)
M.ajoute(anneau(.74, .03, .004, CYAN, .8)); M.ajoute(anneau(1.21, .022, -.151, CYAN, .7))
for i in range(12): a = i / 12 * TAU; M.ajoute(bloc(.05, .012, .20 if i % 3 else .30, OR, .003), at=(math.sin(a) * .86, .001, math.cos(a) * .86), ry=a)

# ---- terrasse : couronnes de dalles, bord ébréché, roche dessous
r = 1.78
while r < 6.6:
    n = int(round(TAU * (r + .52) / 1.12))
    for i in range(n):
        a = (i + .5 * (int(r) % 2)) / n * TAU + .06; x, z = en(a, r + .52)
        if z > 3.0 or r > 5.2 and R.random() < .34: continue
        t = mix(MARBRE, BLEU, (.10 if (i + int(r)) % 2 else .52) + R.uniform(-.06, .10)) * R.uniform(.90, 1.06); M.ajoute(bloc(TAU * (r + .52) / n - .035, .34, 1.0, t, .032, bas=t * .4), at=(x, SOL - .34 + R.uniform(-.014, .010), z), ry=-a, rx=R.normal(0, .004), rz=R.normal(0, .004))
        if r > 2 and i % 4 == 1 and r < 5: M.ajoute(bloc(.34, .012, .34, OR if i % 8 == 1 else CYAN, .003, w=0 if i % 8 == 1 else .5), at=(x, SOL + .002, z), ry=-a + math.pi / 4)
    r += 1.04
b = falaise(R, 13.4, 9, 13.4, ROCHE, None, 17, 4); b.v[:, [0, 2]] *= (1 - .7 * pas(-1, -9, b.v[:, 1]))[:, None]; M.ajoute(b, at=(0, SOL - .36, 0))
for az, d, h, c, n in ((-31, 5.6, 1.55, 0x2a9fe0, 8), (-23, 6.5, .95, 0x6a7cf0, 6), (29, 5.6, 1.5, 0x2a9fe0, 7), (21, 6.6, .85, 0x7a6cf0, 5), (-41, 4.8, 1.0, 0x38b8f0, 5), (41, 4.7, 1.2, 0x3a8cf0, 6), (-5, 6.7, .42, 0x38c8f0, 4), (9, 6.8, .5, 0x6a7cf0, 4), (-14, 6.6, .55, 0x48bcf0, 5)):
    x, z = vers(az, d); M.ajoute(cristal(R, h, c, n), at=(x, SOL, z), ry=R.uniform(0, 6))
    for _ in range(3): M.ajoute(rocher(R, *R.uniform(.25, .6, 3), ROCHE * R.uniform(.9, 1.3), 14), at=(x + R.uniform(-.7, .7), SOL, z + R.uniform(-.5, .5)), ry=R.uniform(0, 6))
for az, d, h, casse in ((-45, 6.0, 3.3, False), (-27, 7.4, 1.3, True), (36, 6.6, 3.3, False), (25, 7.4, 1.2, True)):
    x, z = vers(az, d); M.ajoute(colonne(R, h, .30, MARBRE, 9, casse), at=(x, SOL - .05, z), ry=R.uniform(0, 1))
    if not casse: M.ajoute(cristal(R, .8, CYAN, 4, .7, .7), at=(x, SOL + h - .05, z)); M.ajoute(anneau(.36, .06, 0, OR, 0, 18), at=(x, SOL + h * .55, z))
for az0, az1, d in ((-44, -29, 6.3), (28, 45, 6.3)):
    a = math.radians((az0 + az1) / 2); x, z = math.sin(a) * d, -math.cos(a) * d; M.ajoute(balustrade(d * math.radians(az1 - az0), MARBRE), at=(x, SOL, z), ry=-a)

# ---- îles
def ile(x, y, z, r, h, roche, herbe, pans=12):
    a = falaise(R, 2 * r, h * .62, 1.8 * r, roche, herbe, pans, 4); a.v[:, [0, 2]] *= (1 - .72 * pas(-.4, -h * .62, a.v[:, 1]))[:, None]; b = falaise(R, 1.15 * r, h, 1.1 * r, np.asarray(roche) * .9, None, 8, 4); b.v[:, [0, 2]] *= (1 - .86 * pas(-h * .2, -h, b.v[:, 1]))[:, None]; b.v[:, 1] -= .6
    M.ajoute(groupe(a, b), at=(x, y, z), ry=R.uniform(0, 6))
def chute(x, y, z, l, h, n=9):
    V, F, W = [], [], []
    for i in range(n):
        t = i / (n - 1)
        for s in (-1, -.35, .35, 1): V.append((x + s * l * (1 + .5 * t) / 2, y - h * t ** 1.3, z + .5 + 1.2 * (1 - (1 - t) ** 2) + (.25 if abs(s) < .5 else 0))); W.append(t)
    for i in range(n - 1):
        for j in range(3): q = i * 4 + j; F += [(q, q + 1, q + 5), (q, q + 5, q + 4)]
    M.ajoute(Piece(V, F, lin(0xcaf2ff), None, W), "chute")
petits = [arbre(R, 3.4, feuille=c, touffes=5, n=12 if LEGER else 20, racines=3, noyau=0) for c in (0x6fae4a, 0x8dbb4e, 0x4f9a56, 0xf2a0b8)]

# le Cœur de Luxeria : la flèche de cristal d'où vient la lumière
cx, cz = vers(-11.6, 74); cy = -6.2; ile(cx, cy, cz, 10.5, 17, ROCHE * 1.05, 0x86b070, 14)
H = 14.6; M.ajoute(gemme([(1.5, 0), (1.95, 2.6), (1.55, 9.2), (.02, H)], 8, [lin(0x1f7fd0), lin(0x36b8f4), lin(0x7fe4ff), lin(0xe4fbff)], [.30, .42, .62, 1.1]), at=(cx, cy, cz), ry=.3)
for i, (a, d, h, inc) in enumerate(((.5, 2.5, 7.6, .16), (1.9, 2.4, 6.0, .22), (3.0, 2.9, 4.4, .34), (4.0, 2.5, 8.6, .13), (5.3, 2.7, 5.2, .28), (.0, 4.0, 3.0, .4), (2.5, 4.2, 2.6, .45), (4.7, 4.3, 3.4, .4))):
    M.ajoute(gemme([(h * .11, 0), (h * .145, h * .2), (h * .115, h * .7), (.02, h)], 6, [lin(0x1f6fc8), lin(0x35a8f0), lin(0x74d8ff), lin(0xd4f6ff)], [.25, .36, .52, .9]).pose((0, 0, d), 0, rx=inc), at=(cx, cy - .2, cz), ry=a)
for i in range(9):
    a = i / 9 * TAU + .2; x, z = cx + math.sin(a) * 6.9, cz + math.cos(a) * 6.9; M.ajoute(groupe(arche(R, 2.2, 2.3, .9, MARBRE, 9, OR), *[bloc(.75, 2.6, .95, MARBRE, .08).pose((s * 1.5, 0, 0)) for s in (-1, 1)]) if i % 3 else colonne(R, R.uniform(2, 4), .42, MARBRE, 8, i % 2 == 0), at=(x, cy - .1, z), ry=a)
for r1, y, v, inc in ((5.2, 5.4, .10, 0), (3.9, 8.6, -.16, 0)):
    q = []
    for i in range(14): a = i / 14 * TAU; w = TAU * r1 / 14; q.append(groupe(bloc(w * .80, .34, .30, MARBRE, .05), bloc(w * .5, .10, .33, CYAN if i % 2 else 0xffd27a, .01, w=1.0).pose((0, .12, 0))).pose((math.sin(a) * r1, 0, math.cos(a) * r1), a))
    M.objet("anneau", groupe(*q), (cx, cy + y, cz), tourne="y", vitesse=v, houle=.18)
chute(cx - 3.2, cy, cz + 9.0, 1.7, 9); chute(cx + 4.4, cy - .1, cz + 8.0, 1.1, 8)
for _ in range(7): a = R.uniform(-1.4, 1.4); M.plante(petits[R.integers(4)], (cx + math.sin(a) * 8.6, cy - .1, cz + math.cos(a) * 7.4), a, R.uniform(.5, .8))

# le Royaume : château aux toits violets
x0, z0 = vers(-19.6, 56); y0 = -4.4; ile(x0, y0, z0, 5.8, 11, ROCHE * 1.1, 0x9ab070, 12); PI, PO = lin(0xead9bd), 0x7a55c8
for dx, dz, r1, h, p in ((0, -1.2, 1.35, 6.4, 3.4), (-2.6, .3, .95, 4.2, 2.6), (2.5, .2, .95, 4.8, 2.7), (-1.3, 2.4, .72, 2.9, 2.0), (1.4, 2.5, .72, 2.9, 2.0)): M.ajoute(tourelle(R, r1, h, PI, PO, 9, 0xf0b840, 3, 4, pointe=p), at=(x0 + dx, y0 - .1, z0 + dz), ry=R.uniform(0, 1))
for dx, dz, l, a in ((0, 2.45, 2.2, 0), (-2.0, 1.4, 2.2, -1.0), (2.0, 1.4, 2.2, 1.0), (-1.3, -.5, 2.6, .5), (1.3, -.5, 2.6, -.5)): M.ajoute(rempart(R, l, 2.0, .7, PI * .95), at=(x0 + dx, y0 - .1, z0 + dz), ry=a)
for s in (-1, 1): M.plante(banniere(R, 3.0, .8, 0x6b3fb0), (x0 + s * .9, y0, z0 + 3.6), 0)
for _ in range(6): a = R.uniform(-1.6, 1.6); M.plante(petits[3 if R.random() < .5 else 1], (x0 + math.sin(a) * 4.7, y0 - .1, z0 + math.cos(a) * 4.2), a, R.uniform(.32, .5))
chute(x0 + 3.4, y0, z0 + 3.9, .8, 6)

# la Forêt : l'arbre-monde
x0, z0 = vers(-5.7, 104); y0 = -5.2; ile(x0, y0, z0, 7.6, 13, lin(0x6d7466), 0x4f8f4c, 12); M.plante(arbre(R, 14.5, 0x6a4a32, 0x3f9a62, 14, 26 if LEGER else 48, .40, 8, .06), (x0, y0 - .2, z0), 1.0)
for i in range(8): a = i * 2.4; M.plante(petits[2], (x0 + math.sin(a) * 5.4, y0 - .1, z0 + math.cos(a) * 4.8), a, R.uniform(.7, 1.1))

# la Vallée : moulin, maisons, cascade
x0, z0 = vers(6.6, 60); y0 = -4.6; ile(x0, y0, z0, 5.4, 10.5, lin(0x9b8a72), 0x7fb552, 12)
mx, mz = x0 + .8, z0 - .6; M.ajoute(groupe(tour([(1.15, 0), (1.08, .4), (.80, 3.1), (.88, 3.2), (.88, 3.4)], 10, [0x9a9088, 0xf3e7cf, 0xe2d3b2, 0xc9b48c], jit=.05, rnd=R), toit(1.05, 1.3, 10, 0xb7472f, 4, R).pose((0, 3.4, 0)), bloc(.5, .85, .1, 0x6b4327, .03).pose((0, 0, 1.1)), tour([(.11, 0), (.08, .6)], 6, 0x6b4327).pose((0, 3.25, .75), rx=math.pi / 2)), at=(mx, y0 - .1, mz)); A = []
for i in range(4):
    T, K = [], []
    for j in range(5): T.append([(.07, .4 + j * .42, .03), (.58, .4 + j * .42, .03), (.58, .78 + j * .42, .03), (.07, .78 + j * .42, .03)]); K.append(lin(0xf6ead0) * R.uniform(.9, 1.05))
    A.append(groupe(bloc(.08, 2.5, .08, 0x7a4f2e, .015), quads(T, np.clip(K, 0, 1))).pose(rz=i * TAU / 4))
M.objet("moulin", groupe(*A), (mx, y0 + 3.15, mz + 1.36), tourne="z", vitesse=.5)
for dx, dz, a, c in ((-2.2, .8, .5, 0xc8553a), (-3.2, -1.0, -.3, 0xd26a42), (2.7, 1.2, -.6, 0xb7472f), (-.6, 2.6, .2, 0xc8553a)): M.ajoute(maison(R, 1.7, 1.3, 1.0, c, rangs=4, tuiles=5), at=(x0 + dx, y0 - .12, z0 + dz), ry=a)
for _ in range(8): a = R.uniform(-2, 2); M.plante(petits[R.integers(3)], (x0 + math.sin(a) * 4.5, y0 - .1, z0 + math.cos(a) * 3.9), a, R.uniform(.35, .6))
chute(x0 - 1.8, y0, z0 + 4.4, .9, 7)

# l'Arène : gradins circulaires et anneau de runes, haut dans le ciel
x0, z0 = vers(4.6, 128); y0 = 2.6; ile(x0, y0, z0, 8.6, 13, lin(0x5d5272), 0x6f6288, 12); q = []
for k in range(4):
    for i in range(20):
        a = (i + .5) / 20 * TAU; rr = 4.6 + k * 1.0
        if k > 1 and i in (3, 4, 13): continue
        q.append(bloc(TAU * rr / 20 * .98, 1.2 + k * .95, 1.0, lin(0x86769c) * R.uniform(.88, 1.1), .06).pose((math.sin(a) * rr, 0, math.cos(a) * rr), a))
M.ajoute(groupe(*q), at=(x0, y0 - .3, z0)); M.ajoute(anneau(5.6, .5, 0, 0xc86bff, 1.0, 40), at=(x0, y0 + 6.4, z0)); q = []
for i in range(12): a = i / 12 * TAU; q.append(groupe(bloc(2.2, .8, .6, lin(0x8d7f9a), .08), bloc(1.2, .28, .66, 0xd070ff, .02, w=1.2).pose((0, .26, 0))).pose((math.sin(a) * 6.4, 0, math.cos(a) * 6.4), a))
M.objet("anneau", groupe(*q), (x0, y0 + 6.2, z0), tourne="y", vitesse=.07, houle=.2)

# ---- éclats suspendus, navires du ciel
for az, d, y, e in ((-24, 12, 2.0, .42), (-16.5, 16, 2.7, .5), (13.8, 13, 2.35, .32), (9.8, 20, 2.9, .42), (-29, 20, 3.4, .8), (-6.2, 26, 3.6, .5)):
    x, z = vers(az, d); b = falaise(R, 1.5, 1.6, 1.3, ROCHE * 1.1, 0x8fb0d8, 7, 3); b.v[:, [0, 2]] *= (1 - .8 * pas(0, -1.6, b.v[:, 1]))[:, None]; M.objet("fragment", groupe(b, cristal(R, 1.1, [0x46e0ff, 0x7a8cff, 0x38b8ff][R.integers(3)], 4, .6)).pose(e=e), (x, y, z), tourne="flotte", vitesse=.2, ry=R.uniform(0, 6), houle=R.uniform(.08, .2))
for az, d, y, e, a, c in ((-15.2, 44, -.3, .62, .9, 0xf6e8cc), (2.6, 74, 1.5, .8, -2.4, 0xf2d2a8), (-3.4, 60, -3.4, .6, 2.6, 0xf6e8cc)):
    x, z = vers(az, d); q, v = bateau(R, e, c); M.objet("bateau", q, (x, y, z), tourne="flotte", vitesse=.5, ry=a, houle=.22); M.objet("voile", v, (x, y, z), tourne="flotte", vitesse=.5, ry=a, houle=.22)

# ---- mer de nuages
def nuage(e, c=.97): n = R.integers(5, 8); return groupe(*[(lambda v, f: Piece(v * [r * 1.35, r * .72, r] * (1 + R.uniform(-.07, .07, (len(v), 1))) + [x, r * .3 + R.uniform(-.1, .1) * e, R.uniform(-.5, .5) * e], f, np.ones(3) * c, v, 0))(*boule(1)) for x, r in [((i - n / 2) * e * .95, e * (1.25 - .8 * abs(i / (n - 1) - .5) * 1.6) * R.uniform(.85, 1.1)) for i in range(n)]])
for i in range(30 if LEGER else 46): az, d = R.uniform(-34, 30), R.uniform(24, 150) ** 1.0; x, z = vers(az, d); M.ajoute(nuage(1.3 + d * .030), "nuage", (x, -8.0 - d * .050 + R.uniform(-1.4, .6), z), -math.radians(az))
for i, (az, y, e) in enumerate(((-27, 17, 5.5), (-15, 8, 3.6), (-1.5, 19, 4.6), (9, 12, 5.0), (16, 21, 4.4), (-21, 3, 4.0), (3.5, 5, 3.2))): d = 190 + 8 * i; x, z = vers(az, d); M.ajoute(nuage(e), "nuage", (x, y, z), -math.radians(az))
for i in range(16): az, d = -34 + i * 4.2 + R.uniform(-1.5, 1.5), R.uniform(150, 230); x, z = vers(az, d); h = R.uniform(14, 34); s = h * R.uniform(.30, .42); t = lin(0x7f9ad8) * R.uniform(.9, 1.1); M.ajoute(tour([(s, -4), (s * .72, h * .3), (s * .36, h * .7), (.05, h)], 6, np.array([t * .8, t, t * 1.4]), jit=.18, rnd=R), at=(x, -20, z), ry=R.uniform(0, 6))

S = np.array(SOLEIL) / np.linalg.norm(SOLEIL)
def ciel(d): return mix(np.array([.92, .84, .92]) * .92, np.array([.32, .52, 1.0]) * 1.0, np.clip(d[:, 1], 0, 1) ** .55) + np.array([1.0, .66, .36]) * .8 * (np.clip(d @ S, 0, 1) ** 4)[:, None]
M.infos = {"soleil": SOLEIL, "monde": "sanctuaire"}
cuisson(M, SOLEIL, np.array([1.0, .84, .62]) * 2.3, ciel, rayons=48 if LEGER else 72, emet={"pierre": 1.7})
ecrire(M, sys.argv[-1])
