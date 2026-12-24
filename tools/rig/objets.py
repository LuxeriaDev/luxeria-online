"""Objets absents des sculptures (le generateur ne les a pas vus) : modeles a la main d'apres les planches.
Chacun rend (points, facettes, couleur(points, normales, facette)) dans son propre repere : champions.py dit ou il se porte."""
import numpy as np

rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255


def fine(P, F, h):
    """Facettes coupees jusqu'a la taille voulue, sommets confondus reunis ; rend aussi la facette d'origine."""
    T = np.asarray(P, float)[np.asarray(F)]; o = np.arange(len(T))
    while True:
        l = np.linalg.norm(T - np.roll(T, -1, 1), axis=2); big = l.max(1) > h
        if not big.any(): break
        k = l[big].argmax(1); t = T[big]; i = np.arange(len(t)); a, b, c = t[i, k], t[i, (k + 1) % 3], t[i, (k + 2) % 3]; m = (a + b) / 2
        T = np.concatenate([T[~big], np.stack([a, m, c], 1), np.stack([m, b, c], 1)]); o = np.r_[o[~big], o[big], o[big]]
    _, i, j = np.unique(np.round(T.reshape(-1, 3) * 2e5).astype(np.int64), axis=0, return_index=True, return_inverse=True); f = j.reshape(-1, 3); g = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2]); return T.reshape(-1, 3)[i], f[g], o[g]


def solide(parts, h=.009):
    """Assemblage de pieces fermees : [(points, facettes, teinte ou couleur(points, normales))]."""
    P, F, K, n = [], [], [], 0
    for i, (p, f, _) in enumerate(parts):
        q, g, _ = fine(p, f, h); P.append(q); F.append(g + n); K.append(np.full(len(g), i)); n += len(q)
    P, F, K = np.concatenate(P), np.concatenate(F), np.concatenate(K)
    def color(x, m, t):
        C = np.zeros((len(x), 3))
        for i, (_, _, k) in enumerate(parts): w = K[t] == i; C[w] = rgb(k) if isinstance(k, str) else k(x[w], m[w])
        return C
    return P, F, color


def barre(a, b, r, k=8, flat=(1, 1), phase=.5):
    """Prisme a k pans le long d'un chemin (points a, b ou liste), rayon par point."""
    Q = np.asarray([a, b] if b is not None else a, float); r = np.broadcast_to(np.asarray(r, float), len(Q)); d = np.gradient(Q, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; u = np.cross(d[0], [0, 0, 1.] if abs(d[0][2]) < .9 else [0, 1., 0]); R = []; g = (np.arange(k) + phase) / k * 2 * np.pi
    for q, e, s in zip(Q, d, r): u = u - (u @ e) * e; u /= np.linalg.norm(u); v = np.cross(e, u); R.append(q + s * (np.cos(g)[:, None] * u * flat[0] + np.sin(g)[:, None] * v * flat[1]))
    return loft(R)


def inside(poly, x):
    """Points du plan a l'interieur d'un contour."""
    a, b = poly, np.roll(poly, -1, 0); n = np.zeros(len(x), int)
    for (ax, ay), (bx, by) in zip(a, b):
        w = (ay > x[:, 1]) != (by > x[:, 1]); n += w & (x[:, 0] < (bx - ax) * (x[:, 1] - ay) / ((by - ay) or 1e-12) + ax)
    return n % 2 == 1


def join(*parts):
    P, F, n = [], [], 0
    for p, f in parts: P.append(np.asarray(p, float)); F.append(np.asarray(f) + n); n += len(p)
    return np.concatenate(P), np.concatenate(F)


def loft(rings, ends=(True, True)):
    """Peau tendue sur des anneaux de meme nombre de points (sens direct vu de la fin), fermee aux bouts."""
    R = np.asarray(rings, float); m, k, _ = R.shape; P = R.reshape(-1, 3); F = []
    for i in range(m - 1):
        a = i * k + np.arange(k); b = i * k + np.roll(np.arange(k), -1); F += [np.c_[a, b, b + k], np.c_[a, b + k, a + k]]
    n = len(P); P = np.concatenate([P, R[0].mean(0)[None], R[-1].mean(0)[None]]); a = np.arange(k); b = np.roll(a, -1)
    if ends[0]: F.append(np.c_[b, a, np.full(k, n)])
    if ends[1]: F.append(np.c_[(m - 1) * k + a, (m - 1) * k + b, np.full(k, n + 1)])
    return P, np.concatenate(F)


def box(c, d, bevel=0., R=np.eye(3)):
    """Boite aux aretes cassees : centre c, dimensions d."""
    x, y, z = np.asarray(d) / 2; b = bevel; ring = lambda x, y, z: [(x - b, -y, z), (x, -y + b, z), (x, y - b, z), (x - b, y, z), (-x + b, y, z), (-x, y - b, z), (-x, -y + b, z), (-x + b, -y, z)]
    P, F = loft([ring(x - b, y - b, -z), ring(x, y, -z + b), ring(x, y, z - b), ring(x - b, y - b, z)]) if b else loft([[(x, -y, s * z), (x, y, s * z), (-x, y, s * z), (-x, -y, s * z)] for s in (-1, 1)]); return P @ np.asarray(R).T + c, F


def bouclier(d):
    """GUARD : ecu d'acier sombre, bande rouge, etoile ; face vers -z (dans le dos)."""
    half = np.array([(0, .826), (.022, .818), (.083, .816), (.09, .8), (.107, .688), (.088, .585), (.067, .49), (.043, .405), (.012, .352), (0, .345)]); out = np.concatenate([half, half[1:-1][::-1] * [-1, 1]]); c = np.array([0, .62])
    inn = np.concatenate([(h := np.array([(0, .797), (.02, .796), (.068, .795), (.073, .787), (.084, .687), (.067, .592), (.047, .498), (.025, .418), (.004, .378), (0, .374)])), h[1:-1][::-1] * [-1, 1]]); z = lambda q, e: -(.126 + e) - .014 * (1 - np.abs(q[:, 0]) / .107)
    at = lambda q, zz: np.c_[q, np.broadcast_to(zz, len(q))]; rings = [at(out * .985 + c * .015, -.108), at(out, -.113), at(out, z(out, -.004)), at(out * .985 + c * .015, z(out, 0)), at(inn * 1.01 - c * .01, z(inn, 0)), at(inn, z(inn, -.006))]
    P, F = loft(rings, (True, False)); n = len(P); k = len(out); base = 5 * k; m = len(half); seam = np.arange(m); ridge = [base] + [n + i for i in range(m - 2)] + [base + m - 1]; yy = inn[1:m - 1, 1]; r = np.c_[yy * 0, yy]; P = np.concatenate([P, at(r, z(r, -.006))]); G = []
    for i in range(m - 1): a, b, u, v = base + i, base + i + 1, ridge[i], ridge[i + 1]; G += [(a, b, v), (a, v, u)]; a, b = base + (k - i) % k, base + k - i - 1; G += [(b, a, u), (b, u, v)]
    F = np.concatenate([F, np.array(G)]); F = F[[len(set(f)) == 3 for f in F.tolist()]]
    if np.einsum('ij,ij->i', P[F[:, 0]], np.cross(P[F[:, 1]], P[F[:, 2]])).sum() < 0: F = F[:, ::-1]
    sangles = [(box((s * .098, .692, -.131), (.044, .03, .03), .004)) for s in (1, -1)]; dos = [box((0, .66, -.104), (.13, .026, .01), .003), box((0, .56, -.104), (.1, .026, .01), .003)]; b = np.array([(0, 0)])
    def color(x, n, t):
        X, Y, Z = x.T; C = np.tile(rgb('2a2628'), (len(x), 1)); front = Z < -.119
        rim = ~inside(inn, x[:, :2]); C[rim] = rgb('8a8280'); C[~front & ~rim] = rgb('30241d'); red = front & ~rim & (np.abs(X) < np.interp(Y, [.374, .5, .69, .8], [.003, .011, .016, .0155])); C[red] = rgb('6b151a')
        star = front & ((np.abs(X) / .056) ** .55 + (np.abs(Y - .697) / np.where(Y > .697, .06, .068)) ** .55 < 1); C[star] = rgb('cfc6c2'); C[(np.abs(X) > .074) & (np.abs(Y - .692) < .0165) & (Z < -.116)] = rgb('482c1e'); C[(Z > -.1105) & (np.abs(X) < .066) & ((np.abs(Y - .66) < .014) | (np.abs(Y - .56) < .014))] = rgb('482c1e')
        C[(np.hypot(np.abs(X) - .098, Y - .692) < .0055) & (Z < -.143)] = rgb('a09794'); return C
    o = np.array([0, .62, -.125]); P, F = join((P, F), *sangles, *dos); P, F, _ = fine(P, F, .009); return P - o, F, lambda x, n, t: color(x + o, n, t)


def poignard(d):
    """RANIUM : garde noire, pierre et lame vertes. Prise a l'origine, lame vers +z."""
    lame = loft([[(-.0125, 0, z0), (0, -.0032, z0), (.0125, 0, z0), (0, .0032, z0)] for z0 in (.036,)] + [[(-w, 0, z), (0, -e, z), (w, 0, z), (0, e, z)] for z, w, e in ((.05, .0135, .0036), (.15, .0125, .0034), (.178, .008, .0026), (.2, .0006, .0005))])
    vert = lambda x, n: np.where((np.abs(x[:, 0]) < .0022)[:, None], rgb('8df5c0'), np.where((x[:, 0] > 0)[:, None], rgb('2fbf80'), rgb('1a8f60')))
    return solide([(*lame, vert), (*box((0, 0, .032), (.05, .012, .009), .002), '2a262c'), (*box((.021, 0, .037), (.008, .011, .01), .002), '3a343c'), (*box((-.021, 0, .037), (.008, .011, .01), .002), '3a343c'), (*barre((0, 0, -.036), (0, 0, .03), .0062, 6), '2c272e'), (*barre((0, 0, -.018), (0, 0, -.013), .0074, 6), '5a4a40'), (*barre((0, 0, .008), (0, 0, .013), .0074, 6), '5a4a40'), (*barre([(0, 0, -.052), (0, 0, -.045), (0, 0, -.036), (0, 0, -.032)], None, (.002, .0095, .0095, .004), 6), '2fbf80')], .006)


def fourreau(d):
    """RANIUM : l'etui, qui reste a la ceinture."""
    return solide([(*loft([[(-w, -.0085, z), (w, -.0085, z), (w, -.0045, z), (-w, -.0045, z)] for z, w in ((.04, .012), (.17, .011), (.2, .008))]), '2b272d'), (*loft([[(-w, -.0095, z), (w, -.0095, z), (w, -.0035, z), (-w, -.0035, z)] for z, w in ((.188, .0105), (.21, .0085), (.218, .003))]), '8a5a40'), (*box((0, -.006, .06), (.03, .009, .012), .002), '3a343c')], .008)


def rat(d):
    """RANIUM : assis sur son epaule gauche."""
    corps = [(0, -.012, -.034, .009), (0, -.007, -.026, .021), (0, -.001, -.012, .028), (0, .009, .004, .0265), (0, .02, .015, .021), (0, .029, .022, .0185), (0, .031, .033, .0165), (0, .027, .044, .0105), (0, .024, .052, .0035)]
    gris = lambda x, n: np.where(((x[:, 1] < .012) & (x[:, 2] > .012) | (x[:, 2] > .046))[:, None], rgb('86797c'), rgb('5e5358')); oeil = lambda s: (*barre((s * .0125, .037, .036), (s * .0158, .038, .037), .0034, 6), '0d0b0e')
    oreille = lambda s: (*barre((s * .017, .047, .02), (s * .0185, .0475, .0235), .0125, 8), lambda x, n: np.where(((n[:, 2] > .3) & (np.hypot(x[:, 0] - s * .0185, x[:, 1] - .0475) < .0092))[:, None], rgb('e79a94'), rgb('6d5f64')))
    patte = lambda x, y, z, r: (*barre([(x, y, z - r * 1.4), (x, y, z), (x, y, z + r * 1.6)], None, (r * .6, r, r * .5), 6), 'e0958f'); queue = [(.0, -.016, -.03), (.012, -.021, -.046), (.034, -.016, -.054), (.05, .004, -.05), (.05, .026, -.044), (.058, .04, -.04)]
    return solide([(*barre([c[:3] for c in corps], None, [c[3] for c in corps], 8), gris), oreille(1), oreille(-1), oeil(1), oeil(-1), patte(.0075, .008, .034, .0045), patte(-.0075, .008, .034, .0045), patte(.015, -.023, .012, .006), patte(-.015, -.023, .012, .006), (*barre(queue, None, (.0045, .004, .0034, .0028, .0022, .001), 6), 'dd8d88'), (*barre((0, .0245, .05), (0, .025, .0545), .0024, 6), 'e58f8c')], .006)


def fusil(d):
    """DICRUM : fusil de precision, canon vers +z, viseur au-dessus."""
    n, g = '1d1c20', '2a292e'; lens = lambda x, m: np.where((np.abs(m[:, 2]) > .8)[:, None], rgb('55c98c'), rgb(n))
    return solide([(*barre((0, .012, .06), (0, .012, .235), .0075, 8), n), (*barre([(0, .012, .2), (0, .012, .206), (0, .012, .262), (0, .012, .268)], None, (.012, .0155, .0155, .0125), 8), g), (*barre((0, .012, .222), (0, .012, .228), .0168, 8), n), (*barre((0, .012, .242), (0, .012, .248), .0168, 8), n), (*box((0, .004, .012), (.023, .036, .12), .004), g), (*box((0, .008, .105), (.021, .024, .085), .004), n), (*box((0, .024, .09), (.012, .006, .11), .001), g),
        (*loft([[(-.009, y0, z), (.009, y0, z), (.009, y1, z), (-.009, y1, z)] for z, y0, y1 in ((-.172, -.036, .016), (-.16, -.038, .018), (-.1, -.018, .016), (-.045, -.012, .014))]), n), (*box((0, -.01, -.173), (.021, .056, .009), .003), g), (*box((0, -.03, -.028), (.015, .034, .018), .003, [[1, 0, 0], [0, .94, -.34], [0, .34, .94]]), n), (*box((0, -.027, .024), (.014, .034, .026), .003), n), (*box((0, -.019, .0), (.006, .003, .03)), n),
        (*barre([(0, .046, .035), (0, .046, .05), (0, .046, .058), (0, .046, .112), (0, .046, .122), (0, .046, .142)], None, (.0125, .0125, .009, .009, .0145, .0145), 8), lens), (*box((0, .034, .066), (.01, .014, .012), .001), g), (*box((0, .034, .106), (.01, .014, .012), .001), g), (*barre((0, .053, .085), (0, .061, .085), .0055, 6), g), (*box((.0135, .008, -.01), (.007, .007, .03), .001), 'b03a30')], .008)


def sac(d):
    """DICRUM : sac a dos, avec ses pattes rouges et son embleme."""
    b = 'c0372d'; logo = lambda x, n: np.where(((x[:, 2] < -.03) & (((np.abs(x[:, 0]) < (.052 - x[:, 1]) * .62) & (np.abs(x[:, 0]) > (.052 - x[:, 1]) * .62 - .0055) & (x[:, 1] > .018)) | ((x[:, 1] < .012) & (x[:, 1] > .007) & (np.abs(x[:, 0]) < .013)) | ((x[:, 1] < .003) & (np.abs(x[:, 0]) < (x[:, 1] + .008) * 1.1))))[:, None], rgb('ddd6d0'), rgb('232226'))
    P = [(*box((0, -.012, -.002), (.15, .15, .064), .012), '232226'), (*box((0, .034, -.008), (.142, .085, .07), .013), logo), (*box((0, -.085, -.002), (.135, .03, .056), .01), '18171a'), (*box((0, .079, .012), (.07, .016, .02), .005), '18171a')]
    for s in (1, -1): P += [(*box((s * .049, .01, -.044), (.017, .11, .008), .002), '18171a'), (*box((s * .049, .006, -.05), (.0125, .034, .007), .002), b), (*box((s * .049, -.03, -.049), (.02, .018, .007), .002), 'b7aba6'), (*box((s * .049, -.03, -.0515), (.012, .01, .005), .001), '232226'), (*box((s * .08, -.03, -.002), (.016, .07, .04), .005), '1d1c20'), (*box((s * .087, -.005, -.006), (.008, .026, .01), .002), b)]
    return solide(P, .009)


def tete(d):
    """SE7EN : tete d'emoticone, boule a facettes dont la face est plate ; ses traits viennent de emoji.mjs."""
    n = 20; g = np.arange(n) / n * 2 * np.pi; R = [np.c_[r * np.cos(g + (i % 2) * np.pi / n), r * np.sin(g + (i % 2) * np.pi / n), np.full(n, z)] for i, (r, z) in enumerate(((.02, .0555), (.054, .0555), (.0665, .044), (.0735, .018), (.0725, -.012), (.0605, -.04), (.0385, -.0605), (.012, -.0695)))]
    return solide([(*loft(R[::-1]), lambda x, m: rgb('dca552') * (.95 + .07 * m[:, 1:2]))], .012)


def jeton(d):
    """SE7EN : jeton de casino au revers, pique d'or sur fond noir."""
    r = .0225
    def k(x, m):
        u, v = x[:, 0] / r, x[:, 1] / r; q = np.hypot(u, v); a = np.floor((np.arctan2(v, u) / (2 * np.pi) + .53) * 12) % 2 == 0; w = v + .02
        pique = (np.hypot(np.abs(u) - .165, w + .07) < .185) | ((np.abs(u) < (.46 - w) * .62) & (w > -.02) & (np.abs(u) < .33)) | ((np.abs(u) < .045 + np.clip(-w - .2, 0, 1) * .55) & (w < 0) & (w > -.42))
        return np.where(((q > .76) & a | (np.abs(q - .7) < .045) | pique)[:, None], rgb('d9a441'), rgb('1a181b'))
    return solide([(*barre([(0, 0, -.005), (0, 0, .0015), (0, 0, .0035)], None, (r, r, r * .93), 18), k)], .005)


def losange(d):
    """SE7EN : losange d'or au dos de la ceinture."""
    P = lambda s, z: [(s * .72, 0, z), (0, s, z), (-s * .72, 0, z), (0, -s, z)]
    return solide([(*loft([P(.021, -.003), P(.021, .002)]), 'd9a441'), (*loft([P(.0145, .0), P(.0145, .0035)]), '1a181b')], .006)


def boule(c, r, n=1, bosse=.05, graine=0):
    """Boule taillee a facettes (icosaedre coupe n fois), un peu irreguliere."""
    g = (1 + 5 ** .5) / 2; P = np.array([(-1, g, 0), (1, g, 0), (-1, -g, 0), (1, -g, 0), (0, -1, g), (0, 1, g), (0, -1, -g), (0, 1, -g), (g, 0, -1), (g, 0, 1), (-g, 0, -1), (-g, 0, 1)], float)
    F = np.array([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]); P /= np.linalg.norm(P[0])
    for _ in range(n):
        T = P[F]; m = (T + np.roll(T, -1, 1)) / 2; a, b, k = T[:, 0], T[:, 1], T[:, 2]; ab, bk, ka = m[:, 0], m[:, 1], m[:, 2]
        Q = np.concatenate([np.stack(t, 1) for t in ((a, ab, ka), (ab, b, bk), (ka, bk, k), (ab, bk, ka))]).reshape(-1, 3); _, i, j = np.unique(np.round(Q * 1e5).astype(np.int64), axis=0, return_index=True, return_inverse=True); P, F = Q[i] / np.linalg.norm(Q[i], axis=1)[:, None], j.reshape(-1, 3)
    return P * (1 + np.random.default_rng(graine).uniform(-bosse, bosse, (len(P), 1))) * r + np.asarray(c, float), F


def ruban(P, N, w, e):
    """Sangle plate le long d'un chemin ferme ou non : points, normales, largeur, epaisseur."""
    P, N = np.asarray(P, float), np.asarray(N, float); N /= np.linalg.norm(N, axis=1)[:, None]; t = np.gradient(P, axis=0); b = np.cross(t, N); b /= np.linalg.norm(b, axis=1)[:, None]
    return loft([[p - b_ * w / 2 - n * e / 2, p + b_ * w / 2 - n * e / 2, p + b_ * w / 2 + n * e / 2, p - b_ * w / 2 + n * e / 2] for p, b_, n in zip(P, b, N)])


OR = lambda x, m: rgb('b5984f') * (1 + .16 * m[:, 1:2] + .05 * m[:, :1])


def macaron(d):
    """BETTA : un macaron de cheveux, a larges facettes comme sur la planche."""
    return solide([(*boule((0, 0, 0), .0465, 1, .075, 5), lambda x, m: rgb('3f271e') * (1 + .14 * m[:, 1:2] + .1 * m[:, :1] + .3 * ((np.round(m, 2) @ np.array([12.9, 78.2, 37.7])) % 1 - .5)[:, None]))], .01)


def sacoche(d):
    """BETTA : sacoche de hanche pleine de billes d'or, rabat vers +z."""
    q = lambda w, k, y: [(-w, y, -k), (w, y, -k), (w, y, k), (-w, y, k)]; C, G = '262322', '1a1717'
    P = [(*loft([q(.032, .017, -.04), q(.038, .0225, -.033), q(.0425, .025, .018), q(.0425, .025, .028)]), C), (*loft([q(.044, .0268, .0245), q(.0445, .0272, .032)]), '342e2c'), (*box((0, .004, .0262), (.066, .044, .007), .002), '342e2c'), (*box((0, -.0275, .024), (.05, .012, .006), .001), G)]
    P += [(*loft([[(-.0115, .004, z), (.0115, .004, z), (0, -.0165, z)][::-1] for z in (.0285, .0335)]), OR), (*box((.026, -.012, .0305), (.007, .02, .004), .001), OR)]
    for s in (1, -1): P += [(*box((s * .0445, .016, 0), (.007, .034, .017), .0015), G), (*box((s * .0465, .027, 0), (.006, .009, .02), .001), OR)]
    for i, (x, y, z, r) in enumerate(((-.0255, .038, .006, .0165), (.0045, .0405, .0105, .0175), (.029, .0375, .003, .0155), (-.0105, .0425, -.0125, .0155), (.0185, .0455, -.01, .0155), (-.002, .058, .0, .0145))): P.append((*boule((x, y, z), r, 1, .03, i), OR))
    return solide(P, .008)


def bandouliere(d):
    """BETTA : de l'epaule droite a la hanche gauche, devant et dans le dos."""
    a = [(-.05, .7845, -.012), (-.0475, .768, .034), (-.034, .74, .0625), (-.012, .705, .0715), (.012, .668, .0685), (.036, .628, .0605), (.062, .592, .0455), (.0835, .567, .012), (.088, .561, -.02)]; b = [(-.05, .7845, -.012), (-.0485, .772, -.045), (-.036, .742, -.0565), (-.01, .704, -.0565), (.014, .666, -.0475), (.036, .632, -.0435), (.058, .602, -.0445), (.076, .578, -.046)]
    n = lambda P: [(x * .9, .55 if i == 0 else .12, z * 1.1 + (0 if i else 1e-3)) for i, (x, y, z) in enumerate(P)]; C = '262322'
    return solide([(*ruban(a, n(a), .0165, .0055), C), (*ruban(b, n(b), .0165, .0055), C), (*box((-.001, .6875, .0725), (.021, .0165, .005), .001, repere((0, .1, 1), (-.55, .84, 0)).T), OR), (*box((-.001, .6875, .0738), (.0125, .0095, .005), .001, repere((0, .1, 1), (-.55, .84, 0)).T), C)], .008)


def bourse(d):
    """BETTA : petite bourse de ceinture."""
    return solide([(*box((0, 0, 0), (.044, .05, .027), .004), '262322'), (*box((0, .013, .003), (.047, .022, .028), .003), '342e2c'), (*box((0, .0, .0175), (.009, .012, .003), .001), OR)], .008)


def coeur(d):
    """BETTA : pendentif en coeur."""
    t = np.linspace(0, 2 * np.pi, 15)[:-1]; H = np.c_[16 * np.sin(t) ** 3, 13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)] / 17; k = lambda s, z: np.c_[H * s, np.full(len(H), z)][::-1]
    return solide([(*loft([k(.0135, -.002), k(.0135, .001), k(.007, .005)]), OR)], .005)


def nez(d):
    """CALIX : le nez rouge."""
    return solide([(*boule((0, 0, 0), .0088, 2, 0), lambda x, m: rgb('a81420') * (1 + .16 * m[:, 1:2]))], .004)


def pendentif(d):
    """CALIX : losange d'or au bout d'un pan ou du chapeau ; l'origine est l'attache."""
    k = lambda r, y: [(r, y, 0), (0, y, -r), (-r, y, 0), (0, y, r)][::-1]
    return solide([(*loft([k(.0008, -.0105), k(.0125, -.0265), k(.0008, -.0525)]), OR), (*loft([k(.0035, .004), k(.0045, -.004), k(.0028, -.013)]), lambda x, m: OR(x, m) * .8)], .006)


def canon(d):
    """FAKIE : tube noir a coeur violet, bouche vers +y ; la fente lumineuse regarde vers -z."""
    n, g, v = '3a343f', '49424e', lambda x, m: np.where((np.abs(((x[:, 1] * 60) % 1) - .5) < .2)[:, None], rgb('b26bff'), rgb('8d3dff')); ring = lambda y0, y1, r, c: (*barre([(0, y0, 0), (0, y0 + .004, 0), (0, y1 - .004, 0), (0, y1, 0)], None, (r - .004, r, r, r - .004), 10), c)
    bouche = lambda x, m: np.where(((m[:, 1] > .8) & (np.hypot(x[:, 0], x[:, 2]) < .026))[:, None], rgb('8d3dff'), rgb(g)); P = [(*barre((0, -.19, 0), (0, .15, 0), .0345, 10), n), ring(.168, .206, .043, bouche), (*barre((0, .146, 0), (0, .172, 0), .0375, 10), v), ring(.108, .15, .0445, g), ring(.03, .05, .0405, g), ring(-.072, -.05, .042, g), ring(-.16, -.112, .042, g), ring(-.206, -.168, .0435, n), (*barre((0, -.172, 0), (0, -.156, 0), .037, 10), v)]
    zig = [(0, .108), (.004, .085), (-.003, .062), (.004, .04), (0, .02), (.005, 0), (-.003, -.02), (.003, -.045), (0, -.075), (.002, -.112)]; w = [.004, .0055, .004, .006, .0075, .008, .0065, .005, .0045, .003]
    for a in (0, 2.1, -2.1):
        c, s = np.cos(a), np.sin(a); M = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); R = [[(x - e, y, -.0325), (x + e, y, -.0325), (x + e * .6, y, -.0372), (x - e * .6, y, -.0372)] for (x, y), e in zip(zig, w)]; p, f = loft(R[::-1]); P.append((p @ M.T, f, lambda x, m: np.tile(rgb('a552ff'), (len(x), 1))))
        for y in (.08, -.03, -.135): P.append((*box(np.array([.019, y, -.031]) @ M.T, (.013, .05, .012), .003, M), g))
    return solide(P, .008)


def harnais(d):
    """FAKIE : le socle du tube, sangle dans le dos."""
    tri = lambda y: lambda x: (np.abs(x[:, 0]) < (y + .017 - x[:, 1]) * .6) & (np.abs(x[:, 0]) > (y + .017 - x[:, 1]) * .6 - .005) & (x[:, 1] > y - .01) | (np.abs(x[:, 1] - y + .008) < .002) & (np.abs(x[:, 0]) < .014)
    logo = lambda x, n: np.where(((x[:, 2] < -.012) & (tri(.03)(x) | tri(-.026)(x)))[:, None], rgb('a79ca6'), rgb('3a343f'))
    return solide([(*box((0, 0, 0), (.066, .14, .034), .006), logo), (*box((0, .074, .002), (.05, .02, .028), .004), '2f2a33'), (*box((0, -.088, .0), (.15, .022, .03), .005), '2f2a33'), (*box((.0, .055, .002), (.12, .02, .026), .005), '2f2a33')], .009)


def repere(z, y):
    """Axes d'un objet porte (lignes x, y, z) : son axe z donne, y au plus pres."""
    z = np.asarray(z, float); z = z / np.linalg.norm(z); y = np.asarray(y, float); y = y - (y @ z) * z; y /= np.linalg.norm(y); return np.stack([np.cross(y, z), y, z])


def droit(y, z):
    """Meme chose, l'axe y donne et z au plus pres."""
    y = np.asarray(y, float); y = y / np.linalg.norm(y); z = np.asarray(z, float); z = z - (z @ y) * y; z /= np.linalg.norm(z); return np.stack([np.cross(y, z), y, z])
