"""Atelier des mondes : formes à facettes, relief, lumière cuite, écriture en GLB.

Repère du jeu : x vers la droite, y vers le haut, z vers le joueur ; une case = 1 ; le dessus du sol
du plateau est à y = 0. Les couleurs sont manipulées en linéaire et rangées en sRGB.
Chaque sommet porte : couleur, part de soleil reçue, lumière indirecte (ciel et rebonds), et une
valeur libre (éclat pour la pierre, balancement pour le feuillage). Voir README.md."""
import json, math, re, struct, sys
import numpy as np, numba as nb
from multiprocessing import get_context
from scipy.spatial import ConvexHull, Delaunay

TAU = math.tau


# ------------------------------------------------------------------ couleurs et hasard

def lin(h):
    """Code hexadécimal -> couleur linéaire."""
    if not isinstance(h, (int, np.integer)):
        return np.asarray(h, float)
    c = np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def srgb8(c):
    c = np.clip(c, 0, 1)
    return np.round(np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055) * 255).astype(np.uint8)


def mix(a, b, k):
    k = np.asarray(k, float)
    return a + (b - a) * (k[..., None] if k.ndim and np.ndim(a) else k)


def pas(a, b, x):
    """Passage doux de 0 à 1 entre a et b."""
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


@nb.njit(cache=True, fastmath=True)
def _bruit(x, z, f, octaves, gain, graine, crete, sortie):
    for i in range(x.size):
        s = 0.0; amp = 1.0; tot = 0.0; q = f
        for o in range(octaves):
            u = x[i] * q + o * 17.31; v = z[i] * q - o * 9.77
            a = math.floor(u); b = math.floor(v); fu = u - a; fv = v - b
            wu = fu * fu * fu * (fu * (fu * 6 - 15) + 10); wv = fv * fv * fv * (fv * (fv * 6 - 15) + 10)
            g = 0.0
            for di in range(2):
                for dj in range(2):
                    n = (int(a) + di) * 374761393 + (int(b) + dj) * 668265263 + (graine + o * 131) * 1274126177
                    n = (n ^ ((n >> 13) & 0x7FFFF)) * 1274126177
                    n = n ^ ((n >> 16) & 0xFFFF)
                    an = (n & 0xFFFF) / 65536.0 * 6.283185307
                    d = math.cos(an) * (fu - di) + math.sin(an) * (fv - dj)
                    g += d * (wu if di else 1 - wu) * (wv if dj else 1 - wv)
            g *= 1.5
            s += amp * ((1 - abs(g) * 2) if crete else g); tot += amp; amp *= gain; q *= 2.03
        sortie[i] = s / tot


def bruit(x, z, f=0.1, octaves=4, gain=0.5, graine=0, crete=False):
    """Bruit continu, environ -1 à 1 ; crete=True donne des arêtes de montagne."""
    x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float))
    s = np.empty(x.size); _bruit(x.ravel().copy(), z.ravel().copy(), f, octaves, gain, graine, crete, s)
    return s.reshape(x.shape)


# ------------------------------------------------------------------ pièces et assemblages

class Piece:
    """Petit maillage. c : couleur par sommet ; n : normale douce par sommet (feuillage) ; w : valeur libre."""
    __slots__ = ("v", "f", "c", "n", "w")

    def __init__(s, v, f, c, n=None, w=0.0):
        s.v = np.asarray(v, float).reshape(-1, 3); s.f = np.asarray(f, np.int64).reshape(-1, 3); k = len(s.v)
        s.c = np.broadcast_to(np.asarray(c, float), (k, 3)).copy(); s.n = None if n is None else np.asarray(n, float).reshape(-1, 3)
        s.w = np.broadcast_to(np.asarray(w, float), (k,)).copy()

    def pose(s, at=(0, 0, 0), ry=0.0, e=1.0, teinte=None, rx=0.0, rz=0.0):
        e = np.broadcast_to(np.asarray(e, float), (3,)); R = rot(ry, rx, rz)
        c = s.c if teinte is None else np.clip(s.c * np.asarray(teinte, float), 0, 1)
        n = None if s.n is None else (s.n / e) @ R.T
        f = s.f if np.prod(e) > 0 else s.f[:, ::-1]
        return Piece((s.v * e) @ R.T + np.asarray(at, float), f, c, n, s.w)

    def eclate(s):
        """Un sommet par coin de facette."""
        i = s.f.ravel(); return Piece(s.v[i], np.arange(len(i)).reshape(-1, 3), s.c[i], None if s.n is None else s.n[i], s.w[i])


def rot(ry=0.0, rx=0.0, rz=0.0):
    a, b, c = math.cos(ry), math.sin(ry), 0
    Y = np.array([[a, 0, b], [0, 1, 0], [-b, 0, a]]); a, b = math.cos(rx), math.sin(rx)
    X = np.array([[1, 0, 0], [0, a, -b], [0, b, a]]); a, b = math.cos(rz), math.sin(rz)
    return Y @ X @ np.array([[a, -b, 0], [b, a, 0], [0, 0, 1]])


def groupe(*p):
    p = [q for q in p if q is not None and len(q.v)]; k = np.cumsum([0] + [len(q.v) for q in p])
    n = None if all(q.n is None for q in p) else np.concatenate([q.n if q.n is not None else normales(q.v, q.f) for q in p])
    return Piece(np.concatenate([q.v for q in p]), np.concatenate([q.f + k[i] for i, q in enumerate(p)]), np.concatenate([q.c for q in p]), n, np.concatenate([q.w for q in p]))


def normales(v, f):
    a = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n = np.zeros_like(v)
    for k in range(3):
        np.add.at(n, f[:, k], a)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def quads(q, c, w=0.0):
    """q : (n,4,3) sens trigonométrique vu de face ; c : couleur par face, par coin ou unique."""
    q = np.asarray(q, float).reshape(-1, 4, 3); n = len(q); c = np.asarray(c, float)
    c = np.broadcast_to(c[:, None] if c.ndim == 2 else c, (n, 4, 3)).reshape(-1, 3); i = np.arange(n)[:, None] * 4
    w = np.asarray(w, float); w = np.broadcast_to(w[:, None] if w.ndim == 1 else w, (n, 4)).reshape(-1)
    return Piece(q.reshape(-1, 3), np.concatenate([i + [0, 1, 2], i + [0, 2, 3]]), c, None, w)


# ------------------------------------------------------------------ volumes simples

def bloc(l, h, p, c, b=0.04, haut=None, bas=None, arete=1.28, sol=False, w=0.0):
    """Bloc taillé, posé sur y = 0, arêtes abattues et plus claires (usure)."""
    c = lin(c); haut = c * 1.12 if haut is None else lin(haut); bas = c * 0.72 if bas is None else lin(bas); b = min(b, l * .45, h * .45, p * .45)
    if b < .026:                                                                            # petite pièce : simple boîte, l'arête ne se verrait pas
        X, Z = l / 2, p / 2; return quads([[(X, 0, Z), (X, 0, -Z), (X, h, -Z), (X, h, Z)], [(-X, 0, -Z), (-X, 0, Z), (-X, h, Z), (-X, h, -Z)], [(-X, 0, Z), (X, 0, Z), (X, h, Z), (-X, h, Z)], [(X, 0, -Z), (-X, 0, -Z), (-X, h, -Z), (X, h, -Z)], [(-X, h, Z), (X, h, Z), (X, h, -Z), (-X, h, -Z)]], np.clip([[bas, bas, c, c]] * 4 + [[haut] * 4], 0, 1), w)
    X, Y, Z = l / 2, h, p / 2; x, z = X - b, Z - b; y0, y1 = (b if sol else 0), Y - b; A = np.clip(c * arete, 0, 1); H = np.clip(haut * arete, 0, 1); Q, C = [], []
    def q(pts, *k):
        Q.append(pts); C.append(k if len(k) == 4 else k * 4)
    for sx in (1, -1):
        q([(sx * X, y0, sx * z), (sx * X, y0, -sx * z), (sx * X, y1, -sx * z), (sx * X, y1, sx * z)], bas, bas, c, c)
        q([(-sx * x, y0, sx * Z), (sx * x, y0, sx * Z), (sx * x, y1, sx * Z), (-sx * x, y1, sx * Z)], bas, bas, c, c)
        q([(sx * X, y1, sx * z), (sx * X, y1, -sx * z), (sx * x, Y, -sx * z), (sx * x, Y, sx * z)], A, A, H, H)
        q([(-sx * x, y1, sx * Z), (sx * x, y1, sx * Z), (sx * x, Y, sx * z), (-sx * x, Y, sx * z)], A, A, H, H)
        for sz in (1, -1):
            a = [(sx * X, y0, sz * z), (sx * X, y1, sz * z), (sx * x, y1, sz * Z), (sx * x, y0, sz * Z)]
            q(a if sx * sz > 0 else a[::-1], *((bas, A, A, bas) if sx * sz > 0 else (bas, A, A, bas)))
    q([(-x, Y, z), (x, Y, z), (x, Y, -z), (-x, Y, -z)], haut)
    if sol:
        q([(-x, 0, -z), (x, 0, -z), (x, 0, z), (-x, 0, z)], bas)
    P = quads(np.array(Q), np.array(C), w); t = []
    for sx in (1, -1):
        for sz in (1, -1):
            a = [(sx * X, y1, sz * z), (sx * x, Y, sz * z), (sx * x, y1, sz * Z)]
            t.append(a if sx * sz > 0 else a[::-1])
    return groupe(P, Piece(np.array(t).reshape(-1, 3), np.arange(12).reshape(4, 3), H, None, w))


def tour(profil, n, c, ry=0.0, bouche=True, w=0.0, plat=True, jit=0.0, rnd=None):
    """Solide de révolution à n pans. profil : (rayon, hauteur) de bas en haut ; c : couleur, ou une par tranche."""
    P = np.asarray(profil, float); a = ry + (np.arange(n) + .5) / n * TAU; S = np.stack([np.sin(a), np.cos(a)], 1); m = len(P) - 1
    c = np.asarray(c, float) if not isinstance(c, (int, list)) else (np.array([lin(k) for k in c]) if isinstance(c, list) else lin(c))
    c = np.broadcast_to(c if c.ndim == 2 else c[None], (m, 3)); q, k = [], []
    for i in range(m):
        (r0, y0), (r1, y1) = P[i], P[i + 1]; A = np.c_[S[:, 0] * r0, np.full(n, y0), S[:, 1] * r0]; B = np.c_[S[:, 0] * r1, np.full(n, y1), S[:, 1] * r1]; j = np.roll(np.arange(n), -1)
        q.append(np.stack([A, A[j], B[j], B], 1)); t = c[i] * (1 + (rnd.uniform(-jit, jit, n)[:, None] if jit else np.zeros((n, 1)))); k.append(t)
    O = quads(np.concatenate(q), np.clip(np.concatenate(k), 0, 1), w)
    if bouche and P[-1][0] > 1e-3:
        r, y = P[-1]; V = np.c_[S[:, 0] * r, np.full(n, y), S[:, 1] * r]; O = groupe(O, Piece(np.vstack([V, [0, y, 0]]), [(i, (i + 1) % n, n) for i in range(n)], np.clip(c[-1] * 1.1, 0, 1), None, w))
    return O


def toit(r, h, n, c, rangs=5, rnd=None, galbe=0.18, w=0.0):
    """Toit conique à rangs de tuiles qui se recouvrent."""
    c = lin(c); rnd = rnd or np.random.default_rng(3); q, k = [], []; t = np.linspace(0, 1, rangs + 1)
    R = lambda u: r * ((1 - u) + galbe * u * (1 - u) * -1.2)
    a = (np.arange(n) + .5) / n * TAU
    for i in range(rangs):
        r0, r1, y0, y1 = R(t[i]) * 1.045, R(t[i + 1]) * .985, h * t[i], h * t[i + 1] + h * .012; d = (i % 2) * .5 / n * TAU * 0
        A = np.c_[np.sin(a + d) * r0, np.full(n, y0), np.cos(a + d) * r0]; B = np.c_[np.sin(a + d) * r1, np.full(n, y1), np.cos(a + d) * r1]; j = np.roll(np.arange(n), -1); C = A * [1 / 1.045 * .985, 1, 1 / 1.045 * .985]; C[:, 1] -= h * .02
        s = 1 + rnd.uniform(-.13, .13, n)
        for m in range(n):
            q.append([A[m], A[j[m]], B[j[m]], B[m]]); k.append([c * s[m] * .82, c * s[m] * .82, c * s[m] * 1.16, c * s[m] * 1.16]); q.append([C[m], C[j[m]], A[j[m]], A[m]]); k.append([c * .45] * 4)
    return quads(np.array(q), np.clip(np.array(k), 0, 1), w)


def rocher(rnd, l=1.0, h=1.0, p=1.0, c=0x8b8580, n=20, mousse=None, enfonce=0.25, vif=0.10):
    """Caillou taillé : enveloppe convexe de points jetés sur un ovoïde, posé et un peu enfoncé."""
    c = lin(c); d = rnd.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; d *= rnd.uniform(.82, 1.0, (n, 1)); d = np.sign(d) * np.abs(d) ** .8
    H = ConvexHull(d); v = d * [l / 2, h / 2, p / 2]; f = H.simplices.copy(); m = v[f]; o = np.einsum('ij,ij->i', np.cross(m[:, 1] - m[:, 0], m[:, 2] - m[:, 0]), m.mean(1)) < 0; f[o] = f[o][:, ::-1]
    m = v[f]; N = np.cross(m[:, 1] - m[:, 0], m[:, 2] - m[:, 0]); N /= np.linalg.norm(N, axis=1)[:, None]; k = c * (1 + rnd.uniform(-vif, vif, len(f)))[:, None] * (1 + .10 * N[:, 1:2])
    if mousse is not None:
        k = mix(k, lin(mousse) * (1 + rnd.uniform(-.1, .1, len(f)))[:, None], (N[:, 1] > .55).astype(float) * .85)
    i = f.ravel(); V = v[i]; V[:, 1] += h * (.5 - enfonce)
    return Piece(V, np.arange(len(i)).reshape(-1, 3), np.clip(np.repeat(k, 3, 0), 0, 1))


def falaise(rnd, l, h, p, c, herbe=None, pans=7, etages=4, vif=.13):
    """Pan de roche dressé : colonne irrégulière à grandes facettes, coiffée ou non d'herbe. Sommet à y = 0."""
    c = lin(c); a = (np.arange(pans) + rnd.uniform(-.3, .3, pans)) / pans * TAU; r = rnd.uniform(.78, 1.08, pans); ys = np.r_[0, -.10, np.sort(rnd.uniform(-.85, -.2, etages - 1)), -1.0] * h; ks = np.r_[.90, 1.0, rnd.uniform(.88, 1.1, etages - 1), 1.12]
    R = []
    for i, (y, k) in enumerate(zip(ys, ks)):
        yy = np.full(pans, y) + (rnd.uniform(-.05, .05, pans) * h if 1 < i <= etages else 0)
        R.append(np.c_[np.sin(a) * r * l / 2 * k * rnd.uniform(.94, 1.06, pans), yy, np.cos(a) * r * p / 2 * k * rnd.uniform(.94, 1.06, pans)])
    j = np.roll(np.arange(pans), -1); q, k = [], []; ton = 1 + rnd.uniform(-vif, vif, pans)
    for i in range(len(R) - 1):
        q.append(np.stack([R[i + 1], R[i + 1][j], R[i][j], R[i]], 1)); d = ys[min(i, len(ys) - 1)] / -h; z = c * (ton * (1 + rnd.uniform(-.05, .05, pans)))[:, None] * (1.22 if i == 0 else 1.05 - .42 * d); k.append(z if herbe is None or i else lin(herbe) * .8 * np.ones((pans, 1)))
    O = quads(np.concatenate(q), np.clip(np.concatenate(k), 0, 1)); T = R[0]
    return groupe(O, Piece(np.vstack([T, T.mean(0)]), [(i, (i + 1) % pans, pans) for i in range(pans)], np.clip((lin(herbe) if herbe is not None else c * 1.2) * (1 + rnd.uniform(-.05, .05)), 0, 1)))


def tube(pts, r, n, c, w=0.0, fin=True, aplat=1.0):
    """Tube à n pans le long de pts, rayon par point (tronc, racine, corde)."""
    pts = np.asarray(pts, float); m = len(pts); r = np.broadcast_to(np.asarray(r, float), (m,)); c = np.asarray(lin(c)); c = np.broadcast_to(c if c.ndim == 2 else c[None], (m, 3)); t = np.gradient(pts, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]
    u = np.cross(t[0], [0, 0, 1.0] if abs(t[0][2]) < .9 else [1.0, 0, 0]); u /= np.linalg.norm(u); R = []; a = np.arange(n) / n * TAU
    for i in range(m):
        u = u - t[i] * (u @ t[i]); u /= np.linalg.norm(u); b = np.cross(t[i], u); R.append(pts[i] + (np.cos(a)[:, None] * u + np.sin(a)[:, None] * b * aplat) * r[i])
    V = np.concatenate(R); j = np.roll(np.arange(n), -1); F = []
    for i in range(m - 1):
        A, B = i * n + np.arange(n), (i + 1) * n + np.arange(n); F += [np.stack([A, A[j], B[j]], 1), np.stack([A, B[j], B], 1)]
    w = np.broadcast_to(np.asarray(w, float), (m,))
    return Piece(V, np.concatenate(F), np.repeat(c, n, 0), None, np.repeat(w, n))


# ------------------------------------------------------------------ végétation

def feuilles(rnd, centre, rayon, c, n=60, taille=.34, sy=.8, noyau=1, clair=1.35, sombre=.42, w=1.0, plume=.35):
    """Touffe : un noyau sombre couvert de feuilles en losange qui se recouvrent (comme la fourrure de BRAUT)."""
    c = lin(c); O = np.asarray(centre, float); i = np.arange(n) + .5; y = 1 - 1.72 * i / n; ph = i * 2.39996 + rnd.uniform(0, 6); q = np.sqrt(np.clip(1 - y * y, 0, 1)); D = np.c_[np.cos(ph) * q, y, np.sin(ph) * q] + rnd.normal(0, .09, (n, 3)); D /= np.linalg.norm(D, axis=1)[:, None]
    R = rayon * rnd.uniform(.86, 1.06, n)[:, None]; P = O + D * R * [1, sy, 1]; bas = np.array([0, -1.0, 0]) + rnd.normal(0, .35, (n, 3)); T = bas - D * np.einsum('ij,ij->i', bas, D)[:, None]; T /= np.maximum(np.linalg.norm(T, axis=1), 1e-6)[:, None]; B = np.cross(D, T); s = taille * rayon * rnd.uniform(.75, 1.25, n)[:, None]
    a = P - T * s * .55; b = P + B * s * .5 + D * s * .06; d = P - B * s * .5 + D * s * .06; e = P + T * s * .95 + D * s * plume; m = P + D * s * .20
    V = np.stack([a, b, m, d, e], 1); g = np.clip((D[:, 1] * .5 + .5) * .8 + rnd.uniform(0, .28, n), 0, 1)[:, None]; k = mix(c * sombre, c * clair, g[:, 0] ** 1.2); K = np.stack([k * .72, k, k * 1.1, k * .94, k * 1.28], 1); I = np.arange(n)[:, None] * 5
    F = np.concatenate([I + [0, 2, 1], I + [0, 3, 2], I + [1, 2, 4], I + [2, 3, 4]]); f = Piece(V.reshape(-1, 3), F, np.clip(K.reshape(-1, 3), 0, 1), np.repeat(D, 5, 0), np.tile([.6, .8, .8, .8, 1.0], n) * w)
    m0 = f.v[f.f]; N = np.cross(m0[:, 1] - m0[:, 0], m0[:, 2] - m0[:, 0]); bad = np.einsum('ij,ij->i', N, f.n[f.f[:, 0]]) < 0; f.f[bad] = f.f[bad][:, ::-1]
    if noyau is None:
        return f
    v, F2 = boule(noyau); return groupe(Piece(O + v * rayon * .86 * [1, sy, 1], F2, np.clip(mix(c * sombre * .55, c * .75, np.clip(v[:, 1] * .5 + .5, 0, 1)), 0, 1), v, .6 * w), f)


_B = {}
def boule(k):
    if k not in _B:
        t = (1 + 5 ** .5) / 2; v = np.array([(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)], float)
        f = np.array([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)])
        for _ in range(k):
            e = {}; V = list(v); G = []
            def m(a, b):
                q = (min(a, b), max(a, b))
                if q not in e: e[q] = len(V); V.append((V[a] + V[b]) / 2)
                return e[q]
            for a, b, c in f: x, y, z = m(a, b), m(b, c), m(c, a); G += [(a, x, z), (b, y, x), (c, z, y), (x, y, z)]
            v, f = np.array(V), np.array(G)
        _B[k] = (v / np.linalg.norm(v, axis=1)[:, None], f)
    return _B[k]


def arbre(rnd, h=5.0, tronc=0x6b4a2e, feuille=0x5c9a3e, touffes=9, n=46, large=.36, racines=5, penche=.12, pans=7, nu=.42, noyau=1):
    """Feuillu : tronc courbe évasé, branches, touffes étagées. Renvoie (bois, feuillage)."""
    r = h * .052; a = rnd.uniform(0, TAU); y = np.linspace(0, 1, 6); dx = np.sin(y * 2.2 + rnd.uniform(0, 2)) * penche * h; axe = np.c_[(dx - dx[0]) * math.cos(a), y * h * .74, (dx - dx[0]) * math.sin(a)]; ct = lin(tronc)
    bois = [tube(axe, r * np.array([1.75, 1.08, .88, .76, .6, .34]), pans, np.array([ct * .6, ct * .85, ct, ct, ct * .9, ct * .8]))]
    for i in range(racines):
        b = a + i / racines * TAU + rnd.uniform(-.3, .3); L = r * rnd.uniform(3.0, 4.6); d = np.array([math.cos(b), 0, math.sin(b)]); bois.append(tube([d * r * .6 + [0, r * 1.7, 0], d * L * .5 + [0, r * .7, 0], d * L + [0, -r * .4, 0]], [r * .75, r * .5, r * .16], 5, np.array([ct * .8, ct * .7, ct * .5])))
    F = []; haut = axe[-1]; R = h * large
    for i in range(touffes):
        if i == 0: p, q = haut + [0, R * .38, 0], R * .62
        else:
            t = i / max(1, touffes - 1); b = i * 2.39996 + a; k = R * (1.0 - .45 * t) * rnd.uniform(.72, 1.0); p = np.array([haut[0] + math.cos(b) * k, h * (nu + .16 + .40 * t) + rnd.uniform(-.03, .03) * h, haut[2] + math.sin(b) * k]); q = R * rnd.uniform(.40, .56)
            j = min(4, 2 + int(3 * t)); bois.append(tube([axe[j], (axe[j] + p) / 2 + [0, h * .015, 0], p], [r * .42, r * .3, r * .1], 5, ct * .75))
        F.append(feuilles(rnd, p, q, lin(feuille) * rnd.uniform(.86, 1.14), n, w=.25 + .75 * p[1] / h, noyau=noyau))
    return groupe(*bois), groupe(*F)


def sapin(rnd, h=5.0, tronc=0x5a3d28, feuille=0x2f6f52, etages=7, n=11, large=.26):
    """Conifère : jupes de rameaux retombants."""
    ct, cf = lin(tronc), lin(feuille); bois = tube([[0, -.1, 0], [0, h * .35, 0], [0, h * .92, 0]], [h * .034, h * .024, h * .006], 6, np.array([ct * .6, ct, ct])); V, F, C, N, W = [], [], [], [], []
    for e in range(etages):
        u = e / (etages - 1); y = h * (.20 + .74 * u ** .92); R = h * large * (1 - u * .86) * rnd.uniform(.93, 1.07); m = max(6, int(round(n * (1 - .4 * u)))); tomb = R * (.62 - .2 * u)
        for i in range(m):
            a = (i + (e % 2) * .5 + rnd.uniform(-.16, .16)) / m * TAU; d = np.array([math.sin(a), 0, math.cos(a)]); b = np.array([d[2], 0, -d[0]]); l = R * rnd.uniform(.9, 1.1); g = l * TAU / m * .62; o = np.array([0, y + h * .075 * (1 - u * .5), 0]); k = len(V)
            V += [o, d * l * .58 + b * g * .8 + [0, y - tomb * .30, 0], d * l * .60 + [0, y - tomb * .14, 0], d * l * .58 - b * g * .8 + [0, y - tomb * .30, 0], d * l + [0, y - tomb * .78, 0]]; F += [(k, k + 2, k + 1), (k, k + 3, k + 2), (k + 1, k + 2, k + 4), (k + 2, k + 3, k + 4)]
            s = rnd.uniform(.85, 1.15) * (.72 + .5 * u); C += [cf * .45 * s, cf * .95 * s, cf * 1.05 * s, cf * .9 * s, cf * 1.5 * s]; N += [d * .75 + [0, .66, 0]] * 5; W += [.1 * u, .5, .5, .5, .9]
    f = Piece(V, F, np.clip(np.array(C), 0, 1), N, np.array(W) * .8); m0 = f.v[f.f]; bad = np.einsum('ij,ij->i', np.cross(m0[:, 1] - m0[:, 0], m0[:, 2] - m0[:, 0]), f.n[f.f[:, 0]]) < 0; f.f[bad] = f.f[bad][:, ::-1]
    return bois, f


def herbes(rnd, c, n=6, h=.32, r=.16, clair=1.6):
    """Touffe de brins."""
    c = lin(c); V, F, C, W = [], [], [], []
    for i in range(n):
        a = rnd.uniform(0, TAU); q = r * rnd.uniform(.1, 1) ** .5; o = np.array([math.sin(a) * q, 0, math.cos(a) * q]); b = rnd.uniform(0, TAU); d = np.array([math.sin(b), 0, math.cos(b)]) * h * .09; H = h * rnd.uniform(.6, 1.1); p = o + [math.sin(a) * H * .45, H, math.cos(a) * H * .45]; k = len(V); V += [o - d, o + d, p]; F.append((k, k + 1, k + 2)); s = rnd.uniform(.85, 1.15); C += [c * .6 * s] * 2 + [c * clair * s]; W += [0, 0, .8]
    return Piece(V, F, np.clip(np.array(C), 0, 1), np.tile([0, 1.0, 0], (len(V), 1)), W)


def fleur(rnd, c, tige=0x4d7d35, h=.3, t=.07, coeur=0xffe28a):
    c = lin(c); g = lin(tige); d = rnd.uniform(-.05, .05, 2); S = np.array([d[0], h, d[1]]); V = [(-.012, 0, 0), (.012, 0, 0), S]; C = [g * .6, g * .6, g]; F = [(0, 1, 2)]; W = [0, 0, .7]
    for i in range(5):
        a = i / 5 * TAU; k = len(V); u = np.array([math.sin(a), .35, math.cos(a)]) * t; b = np.array([math.cos(a), 0, -math.sin(a)]) * t * .5; V += [S, S + u * .7 + b, S + u * 1.25, S + u * .7 - b]; C += [lin(coeur), c, c * 1.15, c]; F += [(k, k + 1, k + 2), (k, k + 2, k + 3)]; W += [.7] * 4
    return Piece(V, F, np.clip(np.array(C), 0, 1), np.tile([0, 1.0, 0], (len(V), 1)), W)


def terrasse(M, dalle, rangs=2, manque=(0, .45), jeu=.05, y=.05, dy=.03, penche=.02, coins=None, coin=1.75):
    """Dalles posées autour du plateau, pour les deux tailles de carte (couches « pierre-10 » et « pierre-15 »).
    dalle(rnd, l, p, i, rang) -> pièce haute de .22 ; coins(rnd) -> [(couche, pièce)] dressées aux quatre angles."""
    R = M.rnd
    for nom, b in (("-10", 5.0), ("-15", 7.5)):
        for r in range(rangs):
            A, B = 7.54 + r, b + .04 + r; trou = manque[min(r, len(manque) - 1)]
            # chaque côté va d'un angle à l'autre en tournant : les quatre coins sont remplis une seule fois
            for L, large, pt in ((2 * A + 1, 0, lambda t: (t - A, -B - .5)), (2 * B + 1, 1, lambda t: (A + .5, t - B)), (2 * A + 1, 0, lambda t: (A - t, B + .5)), (2 * B + 1, 1, lambda t: (-A - .5, B - t))):
                n = int(round(L)); e = L / n
                for i in range(n):
                    if R.random() < trou: continue
                    x, z = pt((i + .5) * e); l, p = (1.0, e) if large else (e, 1.0); M.ajoute(dalle(R, l - jeu, p - jeu, i, r), "pierre" + nom, (x, y - .22 + R.uniform(-dy, dy), z), rx=R.normal(0, penche), rz=R.normal(0, penche))
        if coins is not None:
            for sx in (-1, 1):
                for sz in (-1, 1):
                    for c, q in coins(R): M.ajoute(q, c + nom, (sx * (7.5 + coin), -.03, sz * (b + coin)), math.atan2(sx, sz))


# ------------------------------------------------------------------ relief

def semis(rayons, pas_, graine=1, forme=None):
    """Points de moins en moins serrés vers le lointain : (rayon, écart) par couronne."""
    rnd = np.random.default_rng(graine); P = []; r0 = 0
    for r1, e in zip(rayons, pas_):
        n = int(math.ceil(r1 / e)) + 2; i, j = np.meshgrid(np.arange(-n, n + 1), np.arange(-n, n + 1)); x = (i + (j % 2) * .5) * e; z = j * e * .866; p = np.c_[x.ravel(), z.ravel()] + rnd.uniform(-.27, .27, (x.size, 2)) * e; d = np.hypot(p[:, 0], p[:, 1]); P.append(p[(d >= r0) & (d < r1)]); r0 = r1
    a = np.arange(96) / 96 * TAU; P.append(np.c_[np.cos(a), np.sin(a)] * r0)
    return np.concatenate(P)


def relief(pts, hauteur, couleur, garde=None):
    """Triangule pts et pose le relief. couleur(x, y, z, pente, N) -> (n,3). garde(x, z) -> triangles conservés."""
    T = Delaunay(pts).simplices; h = hauteur(pts[:, 0], pts[:, 1]); v = np.c_[pts[:, 0], h, pts[:, 1]]; m = v[T]; o = np.cross(m[:, 1] - m[:, 0], m[:, 2] - m[:, 0])[:, 1] < 0; T[o] = T[o][:, ::-1]
    if garde is not None:
        g = pts[T].mean(1); T = T[garde(g[:, 0], g[:, 1])]
    N = normales(v, T); pente = np.sqrt(np.clip(1 - N[:, 1] ** 2, 0, 1)) / np.maximum(N[:, 1], .05); u, i = np.unique(T, return_inverse=True)
    return Piece(v[u], i.reshape(-1, 3), np.clip(couleur(v[:, 0], v[:, 1], v[:, 2], pente, N)[u], 0, 1))


def chemin(pts, n=200):
    """Courbe lisse (Catmull-Rom) passant par pts."""
    P = np.asarray(pts, float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); m = len(P) - 3; u = np.linspace(0, m - 1e-6, n); i = u.astype(int); t = (u - i)[:, None]; a, b, c, d = P[i], P[i + 1], P[i + 2], P[i + 3]
    return .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (-a + 3 * b - 3 * c + d) * t ** 3)


@nb.njit(cache=True, fastmath=True)
def _proche(x, z, L, d, u):
    m = len(L) - 1
    for k in range(x.size):
        best = 1e18; bu = 0.0
        for i in range(m):
            ax, az = L[i, 0], L[i, 1]; ex, ez = L[i + 1, 0] - ax, L[i + 1, 1] - az; t = ((x[k] - ax) * ex + (z[k] - az) * ez) / max(1e-9, ex * ex + ez * ez); t = min(1.0, max(0.0, t)); p, q = x[k] - ax - ex * t, z[k] - az - ez * t; r = p * p + q * q
            if r < best: best = r; bu = (i + t) / m
        d[k] = math.sqrt(best); u[k] = bu


def proche(x, z, ligne):
    """Distance à une ligne brisée, et avancement (0 à 1) du point le plus proche."""
    x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float)); L = np.ascontiguousarray(np.asarray(ligne, float)[:, [0, -1]]); d, u = np.empty(x.size), np.empty(x.size); _proche(x.ravel().copy(), z.ravel().copy(), L, d, u)
    return d.reshape(x.shape), u.reshape(x.shape)


def rectangle(x, z, a, b, r=0.0):
    """Distance signée à un rectangle arrondi de demi-côtés a et b (négative dedans)."""
    p, q = np.abs(x) - a + r, np.abs(z) - b + r
    return np.hypot(np.maximum(p, 0), np.maximum(q, 0)) + np.minimum(np.maximum(p, q), 0) - r


# ------------------------------------------------------------------ monde et lumière

class Monde:
    """Collecte les pièces par couche : « pierre » (facettes) et « feuille » (normales douces, balancement)."""

    def __init__(s, nom, graine=1):
        s.nom, s.rnd, s.couches, s.objets, s.infos, s.compte = nom, np.random.default_rng(graine), {}, [], {}, {}

    def ajoute(s, piece, couche="pierre", at=(0, 0, 0), ry=0.0, e=1.0, teinte=None, rx=0.0, rz=0.0):
        if piece is None or not len(piece.v): return
        s.couches.setdefault(couche, []).append(piece.pose(at, ry, e, teinte, rx, rz)); f = sys._getframe(1)
        while f.f_code.co_filename == __file__ and f.f_back: f = f.f_back
        s.compte[f.f_lineno] = s.compte.get(f.f_lineno, 0) + len(piece.f)

    def plante(s, couple, at, ry=0.0, e=1.0, teinte=None):
        s.ajoute(couple[0], "pierre", at, ry, e); s.ajoute(couple[1], "feuille", at, ry, e, teinte)

    def objet(s, nom, piece, at=(0, 0, 0), **extra):
        """Élément animé à part (moulin, nuage…) : gardé dans son propre repère."""
        s.objets.append((nom, piece, np.asarray(at, float), extra))


_S = {}
def _tir(k):
    """Un paquet de sommets : soleil vu et facettes touchées par les rayons du ciel."""
    a, b = k; P, N, L, D, sol = _S["P"][a:b], _S["N"][a:b], _S["L"], _S["D"], _S["sc"]; m = b - a; o = (P + N * .02 + [0, .004, 0]).astype(np.float32); vu = np.zeros(m)
    for j in range(len(L)):
        ok = (N @ L[j]) > -.15; h = np.full(m, -1)
        if ok.any(): h[ok] = sol.run(o[ok], np.broadcast_to(L[j], (int(ok.sum()), 3)).astype(np.float32).copy())
        vu += h < 0
    u = np.where(np.abs(N[:, 1:2]) < .9, [[0, 1.0, 0]], [[1.0, 0, 0]]); u = np.cross(u, N); u /= np.linalg.norm(u, axis=1)[:, None]; w = np.cross(N, u); H = np.empty((m, len(D)), np.int32); ang = _S["A"][a:b]; ca, sa = np.cos(ang)[:, None], np.sin(ang)[:, None]; V = np.empty((m, len(D), 3), np.float32)
    for j, (x, y, z) in enumerate(D):
        V[:, j] = u * (x * ca - y * sa) + w * (x * sa + y * ca) + N * z
    H = sol.run(np.repeat(o, len(D), 0), V.reshape(-1, 3)).reshape(m, len(D))
    return vu / len(L), H, V


def cuisson(M, soleil, cs, ciel, rayons=72, ombre=8, rebonds=3, flou=.03, doux=1, verbeux=True, ecran=None, emet=None):
    """Lumière du monde : soleil (visibilité), ciel et rebonds. ciel(directions) -> éclairement reçu de là.
    emet : lumière propre des couches (« feu », « lave »…) ; pour « pierre », la valeur libre dit quelles facettes brillent."""
    from embreex import rtcore_scene as rt; from embreex.mesh_construction import TriangleMesh
    lots = [(c, groupe(*p)) for c, p in M.couches.items()] + [("objet", o[1].pose(o[2])) for o in M.objets]; k = np.cumsum([0] + [len(q.v) for _, q in lots]); V = np.concatenate([q.v for _, q in lots]); F = np.concatenate([q.f + k[i] for i, (_, q) in enumerate(lots)]); C = np.concatenate([q.c for _, q in lots])
    N = np.concatenate([q.n if q.n is not None else normales(q.v, q.f) for _, q in lots]); q = np.linalg.norm(N, axis=1); N[q < 1e-6] = [0, 1.0, 0]; N /= np.maximum(q, 1e-6)[:, None] * (q >= 1e-6)[:, None] + (q < 1e-6)[:, None]; sc = rt.EmbreeScene(); TriangleMesh(sc, V[F].astype(np.float32))
    if ecran is not None: TriangleMesh(sc, np.asarray(ecran, np.float32))
    L = np.asarray(soleil, float); L /= np.linalg.norm(L); g = np.random.default_rng(5); Ls = L + g.normal(0, flou, (ombre, 3)); Ls /= np.linalg.norm(Ls, axis=1)[:, None]; i = np.arange(rayons) + .5; r = np.sqrt(i / rayons); a = i * 2.39996; D = np.c_[r * np.cos(a), r * np.sin(a), np.sqrt(1 - r * r)]
    _S.update(P=V, N=N, L=Ls, D=D, sc=sc, A=g.uniform(0, TAU, len(V))); n = 6000; paquets = [(a, min(a + n, len(V))) for a in range(0, len(V), n)]; vu = np.zeros(len(V)); E = np.zeros((len(V), 3)); H = np.empty((len(V), rayons), np.int32); S0 = np.zeros((len(V), 3))
    with get_context("fork").Pool(4) as pool:
        for (a, b), (x, h, d) in zip(paquets, pool.imap(_tir, paquets)):
            vu[a:b] = x; H[a:b] = h; rate = h < 0; s = ciel(d[rate].astype(float)); t = np.zeros((b - a, 3)); np.add.at(t, np.nonzero(rate)[0], s); S0[a:b] = t / rayons
    m = V[F]; Nf = np.cross(m[:, 1] - m[:, 0], m[:, 2] - m[:, 0]); Nf /= np.maximum(np.linalg.norm(Nf, axis=1), 1e-12)[:, None]; cs = np.asarray(cs, float); Cf = C[F].mean(1); nf = len(F); Dir = vu[F].mean(1)[:, None] * np.clip(Nf @ L, 0, None)[:, None] * cs
    emet = dict({"pierre": 1.5}, **(emet or {})); Lum = np.concatenate([(q.w[q.f].mean(1) if c[:6] == "pierre" else np.ones(len(q.f))) * emet.get(re.sub("-1[05]$", "", c), 0) for c, q in lots])[:, None] * Cf
    E = S0.copy(); T = np.clip(H, 0, nf - 1); hors = (H < 0) | (H >= nf)
    for _ in range(rebonds):
        B = Cf * (Dir + E[F].mean(1)) + Lum; G = np.zeros_like(E)
        for c in range(3): q = B[:, c][T]; q[hors] = 0; G[:, c] = q.mean(1)
        E = S0 + G
    if doux:
        for _ in range(doux):
            for q in (E,):
                s = np.zeros_like(q); w = np.zeros(len(V))
                for a, b in ((0, 1), (1, 2), (2, 0)):
                    np.add.at(s, F[:, a], q[F[:, b]]); np.add.at(s, F[:, b], q[F[:, a]]); np.add.at(w, F[:, a], 1); np.add.at(w, F[:, b], 1)
                q[:] = q * .5 + .5 * s / np.maximum(w, 1)[:, None]
    M.lum = []
    for i, (c, q) in enumerate(lots): a, b = k[i], k[i + 1]; M.lum.append((c, q, N[a:b], vu[a:b], E[a:b]))
    if verbeux: print("%s : %d sommets, %d triangles ; lignes les plus lourdes : %s" % (M.nom, len(V), len(F), ", ".join("%d (%dk)" % (a, b / 1000) for a, b in sorted(M.compte.items(), key=lambda q: -q[1])[:9])))
    return M


# ------------------------------------------------------------------ écriture

def ecrire(M, fichier, secteurs=8, anneaux=(24, 70), echelle_e=2.6):
    """GLB compact : positions sur 16 bits, couleur + soleil, indirecte + valeur libre ; un objet par couronne et par secteur."""
    import meshoptimizer as mo
    J = {"asset": {"version": "2.0", "generator": "Luxeria tools/mondes"}, "extensionsUsed": ["KHR_mesh_quantization", "EXT_meshopt_compression"], "extensionsRequired": ["KHR_mesh_quantization", "EXT_meshopt_compression"], "scene": 0, "scenes": [{"nodes": []}], "nodes": [], "meshes": [], "accessors": [], "bufferViews": [], "buffers": [], "extras": dict(M.infos, echelle=echelle_e)}; bruts = [0]; out = bytearray()
    def vue(data, count, stride, mode, cible):
        while len(out) % 4: out.append(0)
        enc = mo.encode_vertex_buffer(data, count, stride) if mode == "ATTRIBUTES" else mo.encode_index_buffer(data, count, int(data.max()) + 1); enc = bytes(enc); o = len(out); out.extend(enc); L = count * stride; J["bufferViews"].append({"buffer": 1, "byteOffset": bruts[0], "byteLength": L, **({"byteStride": stride} if mode == "ATTRIBUTES" else {}), "target": cible, "extensions": {"EXT_meshopt_compression": {"buffer": 0, "byteOffset": o, "byteLength": len(enc), "byteStride": stride, "count": count, "mode": mode}}}); bruts[0] += (L + 3) // 4 * 4; return len(J["bufferViews"]) - 1
    def acc(**k): J["accessors"].append(k); return len(J["accessors"]) - 1
    def ecris(nom, q, N, vu, E, feuille, at=None, extra=None):
        f = q.f.astype(np.uint32).ravel(); f = np.asarray(optimise(f, len(q.v)), np.uint32); u, inv = np.unique(f, return_inverse=True); prem = np.full(len(u), len(f)); np.minimum.at(prem, inv, np.arange(len(f))); o = np.argsort(prem); rang = np.empty_like(o); rang[o] = np.arange(len(o)); f = rang[inv].astype(np.uint32); u = u[o]; v = q.v[u]; a, b = v.min(0), v.max(0); s = float(max((b - a).max(), 1e-3)); m = len(u)
        P = np.zeros((m, 4), np.uint16); P[:, :3] = np.round((v - a) / s * 65535); A = np.c_[srgb8(q.c[u]), np.round(np.clip(vu[u], 0, 1) * 255).astype(np.uint8)]; G = np.c_[np.round(np.sqrt(np.clip(E[u] / echelle_e, 0, 1)) * 255), np.round(np.clip(q.w[u], 0, 1) * 255)].astype(np.uint8)
        at_ = {"POSITION": acc(bufferView=vue(P, m, 8, "ATTRIBUTES", 34962), componentType=5123, normalized=True, count=m, type="VEC3", min=[0, 0, 0], max=[int(round(float(x) * 65535)) for x in ((b - a) / s)]), "_TEINTE": acc(bufferView=vue(A, m, 4, "ATTRIBUTES", 34962), componentType=5121, normalized=True, count=m, type="VEC4"), "_LUEUR": acc(bufferView=vue(G, m, 4, "ATTRIBUTES", 34962), componentType=5121, normalized=True, count=m, type="VEC4")}
        if feuille: Q = np.zeros((m, 4), np.int8); Q[:, :3] = np.round(np.clip(N[u], -1, 1) * 127); at_["NORMAL"] = acc(bufferView=vue(Q, m, 4, "ATTRIBUTES", 34962), componentType=5120, normalized=True, count=m, type="VEC3")
        i16 = m < 65536; J["meshes"].append({"name": nom, "primitives": [{"attributes": at_, "indices": acc(bufferView=vue(f.astype(np.uint16) if i16 else f, len(f), 2 if i16 else 4, "TRIANGLES", 34963), componentType=5123 if i16 else 5125, count=len(f), type="SCALAR"), "mode": 4}]})
        J["nodes"].append({"name": nom, "mesh": len(J["meshes"]) - 1, "translation": [float(x) for x in (a if at is None else a + at)], "scale": [s] * 3, "extras": dict(extra or {}, genre="feuille" if feuille else "pierre", **({"pivot": [float(x) for x in at]} if at is not None else {}))}); J["scenes"][0]["nodes"].append(len(J["nodes"]) - 1)
    def optimise(f, n):
        d = np.empty_like(f); mo.optimize_vertex_cache(d, f, len(f), n); return d
    j = 0
    for c, q, N, vu, E in M.lum:
        if c == "objet":
            nom, p, at, extra = M.objets[j]; j += 1; ecris(nom, p, N, vu, E, p.n is not None, at, extra); continue
        g = q.v[q.f].mean(1); d = np.hypot(g[:, 0], g[:, 2]); an = np.digitize(d, anneaux); se = np.where(an == 0, 0, ((np.arctan2(g[:, 0], g[:, 2]) / TAU + .5) * secteurs).astype(int) % secteurs)
        for a in range(len(anneaux) + 1):
            for s in range(secteurs):
                k = (an == a) & (se == s)
                if k.sum() < 1: continue
                f = q.f[k]; u, inv = np.unique(f, return_inverse=True); ecris("%s-%d-%d" % (c, a, s), Piece(q.v[u], inv.reshape(-1, 3), q.c[u], None, q.w[u]), N[u], vu[u], E[u], c.startswith("feuille"), None, {"couche": c, "anneau": a})
    while len(out) % 4: out.append(0)
    J["buffers"] = [{"byteLength": len(out)}, {"byteLength": bruts[0], "extensions": {"EXT_meshopt_compression": {"fallback": True}}}]; js = json.dumps(J, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4)
    open(fichier, "wb").write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(out)) + struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(out), 0x004E4942) + bytes(out)); print("%s : %.2f Mo, %d objets" % (fichier, (len(out) + len(js)) / 1e6, len(J["nodes"])))
