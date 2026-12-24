"""Calculs sur la surface d'un modele (numba) : nettoyage des facettes, lecture et
filtrage de la peinture directement sur la forme 3D, sans se soucier des coutures."""
import numpy as np
from numba import njit, prange


# ---------------------------------------------------------------- maillage
def weld(P, F, eps=2e-5):
    """Soude les sommets dedoubles par les coutures de la texture."""
    k = np.round(P / eps).astype(np.int64); _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    f = inv[F]; ok = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0])
    # deux facettes dos a dos sur les memes sommets : un eclat sans epaisseur, retire
    k = np.unique(np.sort(f, 1), axis=0, return_inverse=True)[1].ravel(); ok &= np.bincount(k)[k] == 1
    return P[i], f[ok], np.nonzero(ok)[0], inv


def edges(F):
    """Aretes communes a deux facettes : facettes f, g et sommets a, b (sens de f)."""
    h = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); t = np.tile(np.arange(len(F)), 3); s = np.sort(h, 1); o = np.lexsort((s[:, 1], s[:, 0])); s, h, t = s[o], h[o], t[o]
    i = np.nonzero((s[1:] == s[:-1]).all(1))[0]; return t[i], t[i + 1], h[i]


def loops(H):
    """Boucles fermees d'aretes orientees ; une boucle en huit est rendue en deux."""
    nxt = {}
    for a, b in H: nxt.setdefault(a, []).append(b)
    out = []
    while nxt:
        a = next(iter(nxt)); path, at = [a], {a: 0}
        while True:
            q = nxt.get(path[-1])
            if not q: break
            b = q.pop()
            if not q: del nxt[path[-1]]
            if b in at:
                i = at[b]; out.append(path[i:])
                for v in path[i + 1:]: del at[v]
                path = path[:i + 1]
                if len(path) == 1 and b not in nxt: break
            else: at[b] = len(path); path.append(b)
    return [q for q in out if len(q) > 2]


@njit(cache=True)
def _web(X, thin):
    """Meilleure facon de couvrir une boucle de facettes : aire la plus petite, sans aiguilles."""
    n = len(X); W = np.zeros((n, n)); K = np.full((n, n), -1); d = lambda a, b: (X[a, 0] - X[b, 0]) ** 2 + (X[a, 1] - X[b, 1]) ** 2 + (X[a, 2] - X[b, 2]) ** 2
    for g in range(2, n):
        for i in range(n - g):
            k = i + g; best = 1e18; at = -1; e = d(i, k)
            for m in range(i + 1, k):
                p, q = d(i, m), d(m, k); a = .25 * max(4 * e * p - (e + p - q) ** 2, 0.) ** .5; w = W[i, m] + W[m, k] + a + thin * (e + p + q)
                if w < best: best = w; at = m
            W[i, k] = best; K[i, k] = at
    out = np.empty((n - 2, 3), np.int64); st = [(0, n - 1)]; c = 0
    while len(st):
        i, k = st.pop(); m = K[i, k]
        if m < 0: continue
        out[c] = (k, m, i); c += 1; st.append((i, m)); st.append((m, k))
    return out[:c]


def web(P, loop, thin=.06):
    """Facettes qui referment une boucle de sommets (dans le sens des facettes voisines)."""
    q = np.asarray(loop); return q[_web(P[q].astype('f8'), thin)]


def close_holes(P, F, most=.12):
    """Petits trous (tour plus court que `most`) refermes sur place."""
    h = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); s = np.sort(h, 1); _, i, c = np.unique(s, axis=0, return_index=True, return_counts=True); out = [F]; n = 0
    for q in loops(h[i[c == 1]].tolist()):
        X = P[q]
        if np.linalg.norm(X - np.roll(X, 1, 0), axis=1).sum() < most: out.append(web(P, q)); n += 1
    return np.concatenate(out), n


def _odd(P, F):
    """Facettes retournees contre leurs voisines ; rend aussi les facettes voisines par arete."""
    E = {}
    for k in range(3): E.update(zip(zip(F[:, k].tolist(), F[:, (k + 1) % 3].tolist()), range(len(F))))
    nf = face_geo(P, F)[0]; g = np.array([[E.get((int(f[(k + 1) % 3]), int(f[k])), t) for k in range(3)] for t, f in enumerate(F)]); dot = (nf[:, None] * nf[g]).sum(2)
    return np.nonzero(((dot < -.1).sum(1) >= 2) & (dot.max(1) < .6))[0], g, nf, E


def unfold(P, F, rounds=10, short=.005):
    """Eclats retournes contre toutes leurs voisines : la lumiere y passait en fins traits. On tourne
    l'arete qui remet les deux facettes du meme cote que ce qui les entoure ; a defaut, on fond leur
    plus petit cote."""
    F = F.copy(); total = 0
    def nrm(a, b, c): n = np.cross(P[b] - P[a], P[c] - P[a]); return n / max(np.linalg.norm(n), 1e-15)
    for turn in range(rounds):
        bad, g, nf, E = _odd(P, F); done = 0; busy = set()
        for t in bad:
            if t in busy or busy & set(g[t].tolist()): continue
            r = nf[g[t]].sum(0); r /= max(np.linalg.norm(r), 1e-9); best = (.15, None)
            for k in range(3):
                a, b, o = (int(F[t, (k + j) % 3]) for j in range(3)); u = int(g[t, k]); d = int(F[u].sum()) - a - b
                if u == t or d == o or (o, d) in E or (d, o) in E: continue
                v = min(nrm(o, a, d) @ r, nrm(o, d, b) @ r)
                if v > best[0]: best = (v, (a, b, o, d, u))
            if best[1] is None: continue
            a, b, o, d, u = best[1]; F[t], F[u] = (o, a, d), (o, d, b); busy |= {int(t), u}; done += 1; E.pop((a, b), 0); E.pop((b, a), 0)
            for x, y, z in ((o, a, t), (a, d, t), (d, o, t), (o, d, u), (d, b, u), (b, o, u)): E[x, y] = z
        # fusion du petit cote, si rien d'autre ne se retourne autour
        bad, g, nf, _ = _odd(P, F); st, af = around(F, len(P)); fan = lambda v: af[st[v]:st[v + 1]]; busy = set(); goto = np.arange(len(P)); wrong = np.zeros(len(F), bool); wrong[bad] = True
        for t in bad:
            for k in np.argsort([np.linalg.norm(P[F[t, k]] - P[F[t, (k + 1) % 3]]) for k in range(3)]):
                a, b = int(F[t, k]), int(F[t, (k + 1) % 3]); A, B = set(F[fan(a)].ravel().tolist()), set(F[fan(b)].ravel().tolist())
                if np.linalg.norm(P[a] - P[b]) > short: break
                if len(A & B) != 4 or busy & (A | B): continue
                for x, y in ((a, b), (b, a)):
                    q = [f for f in fan(x) if y not in F[f]]; n1 = [nrm(*(P_ if P_ != x else y for P_ in map(int, F[f]))) for f in q]
                    if all(wrong[f] or n @ nf[f] > .35 for f, n in zip(q, n1)): goto[x] = y; busy |= A | B; done += 1; break
                if goto[a] != a or goto[b] != b: break
        F = goto[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; total += done
        if not done: break
    return F, total, len(bad)


def face_geo(P, F):
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; n = np.cross(b - a, c - a); l = np.linalg.norm(n, axis=1)
    return n / np.maximum(l, 1e-14)[:, None], l / 2, (a + b + c) / 3


def vertex_normals(P, F, nf=None):
    """Normales ponderees par l'angle ; nf : normales de facettes deja nettoyees."""
    if nf is None: nf = face_geo(P, F)[0]
    N = np.zeros_like(P)
    for k in range(3):
        a, b, c = P[F[:, k]], P[F[:, (k + 1) % 3]], P[F[:, (k + 2) % 3]]; u, v = b - a, c - a
        w = np.arccos(np.clip((u * v).sum(1) / np.maximum(np.linalg.norm(u, axis=1) * np.linalg.norm(v, axis=1), 1e-14), -1, 1))
        for d in range(3): N[:, d] += np.bincount(F[:, k], w * nf[:, d], len(P))
    return N / np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]


def around(F, n):
    """Facettes autour de chaque sommet (CSR)."""
    v = F.ravel(); o = np.argsort(v, kind='stable'); st = np.zeros(n + 1, np.int64); np.add.at(st, v + 1, 1)
    return np.cumsum(st), (o // 3).astype(np.int64)


@njit(parallel=True, cache=True)
def _bilateral(F, C, A, Nf, st, af, sc, sr):
    out = np.empty_like(Nf); m = len(F)
    for f in prange(m):
        x = y = z = 0.; seen = np.empty(96, np.int64); k = 0
        for q in range(3):
            v = F[f, q]
            for j in range(st[v], st[v + 1]):
                g = af[j]; dup = False
                for t in range(k):
                    if seen[t] == g: dup = True; break
                if dup or k >= 96: continue
                seen[k] = g; k += 1
                d = (C[f, 0] - C[g, 0]) ** 2 + (C[f, 1] - C[g, 1]) ** 2 + (C[f, 2] - C[g, 2]) ** 2
                e = (Nf[f, 0] - Nf[g, 0]) ** 2 + (Nf[f, 1] - Nf[g, 1]) ** 2 + (Nf[f, 2] - Nf[g, 2]) ** 2
                w = A[g] * np.exp(-d / (2 * sc * sc) - e / (2 * sr * sr)); x += w * Nf[g, 0]; y += w * Nf[g, 1]; z += w * Nf[g, 2]
        l = max((x * x + y * y + z * z) ** .5, 1e-14); out[f, 0] = x / l; out[f, 1] = y / l; out[f, 2] = z / l
    return out


@njit(parallel=True, cache=True)
def _follow(P, F, Nf, st, af, P0, clamp):
    Q = np.empty_like(P)
    for v in prange(len(P)):
        dx = dy = dz = 0.; n = st[v + 1] - st[v]
        for j in range(st[v], st[v + 1]):
            f = af[j]; a, b, c = F[f, 0], F[f, 1], F[f, 2]
            t = sum([Nf[f, k] * ((P[a, k] + P[b, k] + P[c, k]) / 3 - P[v, k]) for k in range(3)]); dx += t * Nf[f, 0]; dy += t * Nf[f, 1]; dz += t * Nf[f, 2]
        n = max(n, 1); q = (P[v, 0] + dx / n, P[v, 1] + dy / n, P[v, 2] + dz / n)
        e = ((q[0] - P0[v, 0]) ** 2 + (q[1] - P0[v, 1]) ** 2 + (q[2] - P0[v, 2]) ** 2) ** .5; s = min(1., clamp[v] / max(e, 1e-12))
        for k in range(3): Q[v, k] = P0[v, k] + (q[k] - P0[v, k]) * s
    return Q


def clean_facets(P, F, it=10, sr=.32, clamp=.0022, rounds=2):
    """Memes facettes, memes aretes, sans les bosses ni les rayures : les normales sont
    lissees entre facettes presque paralleles, puis les sommets suivent d'un cheveu."""
    st, af = around(F, len(P)); Q = P.copy(); cl = np.broadcast_to(np.asarray(clamp, float), len(P)).copy(); nf = None
    for _ in range(rounds):
        nf, A, C = face_geo(Q, F); sc = 2.2 * np.sqrt(np.median(A))
        for _ in range(it): nf = _bilateral(F, C, A, nf, st, af, sc, sr)
        for _ in range(12): Q = _follow(Q, F, nf, st, af, P, cl)
    return Q, nf


@njit(parallel=True, cache=True)
def _ring_mean(X, F, st, af, sel):
    out = X.copy()
    for v in prange(len(X)):
        if not sel[v]: continue
        s = np.zeros(X.shape[1]); n = 0
        for j in range(st[v], st[v + 1]):
            for q in range(3):
                u = F[af[j], q]
                if u != v:
                    n += 1
                    for k in range(X.shape[1]): s[k] += X[u, k]
        if n:
            for k in range(X.shape[1]): out[v, k] = s[k] / n
    return out


def relax(X, F, it, sel=None):
    """Moyennes de voisinage repetees, sur les sommets choisis."""
    st, af = around(F, len(X)); one = X.ndim == 1; X = X.reshape(len(X), -1).astype(float); sel = np.ones(len(X), bool) if sel is None else sel
    for _ in range(it): X = .5 * X + .5 * _ring_mean(X, F, st, af, sel)
    return X[:, 0] if one else X


@njit(parallel=True, cache=True)
def _corners(F, nf, A, N, keep, st, af, cos, out):
    for f in prange(len(F)):
        for k in range(3):
            v = F[f, k]; x = y = z = 0.
            if keep[v] and N[v, 0] * nf[f, 0] + N[v, 1] * nf[f, 1] + N[v, 2] * nf[f, 2] > .2:
                for q in range(3): out[f, k, q] = N[v, q]
                continue
            for j in range(st[v], st[v + 1]):
                g = af[j]
                if g == f or nf[g, 0] * nf[f, 0] + nf[g, 1] * nf[f, 1] + nf[g, 2] * nf[f, 2] > cos: x += A[g] * nf[g, 0]; y += A[g] * nf[g, 1]; z += A[g] * nf[g, 2]
            l = max((x * x + y * y + z * z) ** .5, 1e-14); x /= l; y /= l; z /= l; d = N[v, 0] * x + N[v, 1] * y + N[v, 2] * z
            if d > .9: x, y, z = N[v, 0], N[v, 1], N[v, 2]
            out[f, k, 0] = x; out[f, k, 1] = y; out[f, k, 2] = z


def corner_normals(P, F, N, keep, angle=42):
    """Normales par coin de facette : adoucies sur une surface, franches sur un pli."""
    nf, A, _ = face_geo(P, F); st, af = around(F, len(P)); out = np.zeros((len(F), 3, 3)); _corners(F, nf, A, N, keep, st, af, np.cos(np.radians(angle)), out); return out


# ---------------------------------------------------------------- depliage
@njit(cache=True)
def raster(uv, F, size):
    """Triangle et coordonnees barycentriques de chaque texel couvert."""
    T = np.full((size, size), -1, np.int32); B = np.zeros((size, size, 2), np.float32); best = np.full((size, size), -1e9, np.float32)
    for t in range(len(F)):
        ax, ay = uv[F[t, 0], 0] * size - .5, uv[F[t, 0], 1] * size - .5; bx, by = uv[F[t, 1], 0] * size - .5, uv[F[t, 1], 1] * size - .5; cx, cy = uv[F[t, 2], 0] * size - .5, uv[F[t, 2], 1] * size - .5
        d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(d) < 1e-12: continue
        x0, x1 = max(0, int(np.floor(min(ax, bx, cx)))), min(size - 1, int(np.ceil(max(ax, bx, cx)))); y0, y1 = max(0, int(np.floor(min(ay, by, cy)))), min(size - 1, int(np.ceil(max(ay, by, cy))))
        e = .75 / abs(d) * max(abs(by - cy) + abs(cx - bx), abs(cy - ay) + abs(ax - cx), abs(ay - by) + abs(bx - ax)); e = min(e, .6)
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d; v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d; w = 1 - u - v; m = min(u, v, w)
                if m >= -e and m > best[y, x] and (m >= 0 or best[y, x] < 0): best[y, x] = m; T[y, x] = t; B[y, x, 0] = u; B[y, x, 1] = v
    return T, B


def lerp(attr, F, T, B):
    """Attribut de sommet lu aux texels (T, B deja reduits aux texels couverts)."""
    u, v = B[:, 0:1], B[:, 1:2]; f = F[T]; a = attr.reshape(len(attr), -1).astype('f4')
    r = a[f[:, 0]] * u + a[f[:, 1]] * v + a[f[:, 2]] * (1 - u - v); return r[:, 0] if attr.ndim == 1 else r


# ---------------------------------------------------------------- nuage de points
class Grid:
    """Cases cubiques : voisins proches de n'importe quel point de la surface."""
    def __init__(s, P, cell):
        s.cell = cell; s.lo = P.min(0) - cell * 1.5; s.dim = (np.ceil((P.max(0) - s.lo) / cell) + 3).astype(np.int64)
        k = s.key(P); s.order = np.argsort(k, kind='stable'); k = k[s.order]; s.keys, st = np.unique(k, return_index=True); s.start = np.r_[st, len(P)].astype(np.int64)
        off = np.array([(x * s.dim[1] + y) * s.dim[2] + z for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1)]); s.near = s.find(s.keys[:, None] + off)

    def key(s, P): q = np.floor((P - s.lo) / s.cell).astype(np.int64); return (q[:, 0] * s.dim[1] + q[:, 1]) * s.dim[2] + q[:, 2]

    def find(s, k): i = np.minimum(np.searchsorted(s.keys, k), len(s.keys) - 1); return np.where(s.keys[i] == k, i, -1).astype(np.int32)

    def around(s, P):
        """Cases voisines pour des points quelconques, groupees : (numero de groupe, table)."""
        k = s.key(P); u, inv = np.unique(k, return_inverse=True)
        off = np.array([(x * s.dim[1] + y) * s.dim[2] + z for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1)]); return inv.astype(np.int32).ravel(), s.find(u[:, None] + off)


@njit(parallel=True, cache=True, fastmath=True)
def _gather(Pq, Nq, sq, grp, tab, order, start, Ps, Ns, Cs, r2, out, tot):
    m = Cs.shape[1]
    for i in prange(len(Pq)):
        x, y, z = Pq[i, 0], Pq[i, 1], Pq[i, 2]; a, b, c = Nq[i, 0], Nq[i, 1], Nq[i, 2]; g = 1 / (2 * sq[i] * sq[i]); acc = np.zeros(m, np.float64); W = 0.; lim = min(r2, 12 * sq[i] * sq[i])
        for t in range(27):
            e = tab[grp[i], t]
            if e < 0: continue
            for j in range(start[e], start[e + 1]):
                dx, dy, dz = Ps[j, 0] - x, Ps[j, 1] - y, Ps[j, 2] - z; h = dx * a + dy * b + dz * c; d = dx * dx + dy * dy + dz * dz - h * h + .15 * h * h
                if d > lim: continue
                n = Ns[j, 0] * a + Ns[j, 1] * b + Ns[j, 2] * c
                if n < .1: continue
                w = np.exp(-d * g) * n * n; W += w
                for k in range(m): acc[k] += w * Cs[j, k]
        tot[i] = W
        if W > 0:
            for k in range(m): out[i, k] = acc[k] / W


def gather(Pq, Nq, sq, G, Ps, Ns, Cs, r):
    """Valeurs du nuage source au voisinage de chaque point demande (noyau gaussien d'ecart sq)."""
    grp, tab = G.around(Pq); out = np.zeros((len(Pq), Cs.shape[1]), 'f4'); tot = np.zeros(len(Pq), 'f4'); o = G.order
    _gather(Pq.astype('f4'), Nq.astype('f4'), np.broadcast_to(np.asarray(sq, 'f4'), len(Pq)).copy(), grp, tab, o, G.start, Ps[o].astype('f4'), Ns[o].astype('f4'), Cs[o].astype('f4'), r * r, out, tot)
    return out, tot


@njit(parallel=True, cache=True, fastmath=True)
def _shift(P, N, C, R, start, near, cellof, sp, sr, out):
    """Un pas de decalage vers la couleur dominante : gomme les bavures, garde les bords francs."""
    m = C.shape[1]; mr = R.shape[1]; g = 1 / (2 * sr * sr)
    for i in prange(len(P)):
        acc = np.zeros(m, np.float64); W = 0.; q = 1 / (2 * sp[i] * sp[i]); lim = 6 * sp[i] * sp[i]
        for t in range(27):
            e = near[cellof[i], t]
            if e < 0: continue
            for j in range(start[e], start[e + 1]):
                d = (P[j, 0] - P[i, 0]) ** 2 + (P[j, 1] - P[i, 1]) ** 2 + (P[j, 2] - P[i, 2]) ** 2
                if d > lim: continue
                if N[i, 0] * N[j, 0] + N[i, 1] * N[j, 1] + N[i, 2] * N[j, 2] < .1: continue
                h = 0.
                for k in range(mr): h += (R[i, k] - R[j, k]) ** 2
                w = np.exp(-d * q - h * g); W += w
                for k in range(m): acc[k] += w * C[j, k]
        for k in range(m): out[i, k] = acc[k] / W if W > 0 else C[i, k]


class Skin:
    """Points de la texture finale, ranges par cases : filtres repetes sans refaire le tri."""
    def __init__(s, P, N, cell):
        s.G = Grid(P, cell); s.o = s.G.order; s.P = P[s.o].astype('f4'); s.N = N[s.o].astype('f4'); s.cellof = np.repeat(np.arange(len(s.G.keys), dtype=np.int32), np.diff(s.G.start))

    def shift(s, C, sp, sr, it=1, guide=None):
        """C : valeurs a filtrer ; guide : couleurs qui decident qui se ressemble (C par defaut)."""
        C = np.ascontiguousarray(C.reshape(len(C), -1)[s.o], 'f4'); R = C if guide is None else np.ascontiguousarray(guide.reshape(len(C), -1)[s.o], 'f4')
        sp = np.broadcast_to(np.asarray(sp, 'f4'), len(C)); sp = np.ascontiguousarray(sp[s.o] if sp.strides[0] else sp.copy())
        for _ in range(it):
            out = np.empty_like(C); _shift(s.P, s.N, C, C if guide is None else R, s.G.start, s.G.near, s.cellof, sp, sr, out); C = out
        r = np.empty_like(C); r[s.o] = C; return r


# ---------------------------------------------------------------- bruit et traits
@njit(cache=True, fastmath=True)
def _h(i, j, k):
    n = (i * 73856093) ^ (j * 19349663) ^ (k * 83492791); n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) & 0xffff) / 65535.


@njit(cache=True, fastmath=True)
def _noise(x, y, z):
    i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); a, b, c = x - i, y - j, z - k; a, b, c = a * a * (3 - 2 * a), b * b * (3 - 2 * b), c * c * (3 - 2 * c); r = 0.
    for p in range(2):
        for q in range(2):
            for s in range(2): r += (a if p else 1 - a) * (b if q else 1 - b) * (c if s else 1 - c) * _h(i + p, j + q, k + s)
    return r


@njit(parallel=True, cache=True, fastmath=True)
def strokes(P, D, freq, length, n, seed):
    """Coups de pinceau : bruit etire le long de la direction D, valeur centree sur 0."""
    out = np.empty(len(P), np.float32); o = seed * 17.13
    for i in prange(len(P)):
        s = w = 0.
        for t in range(-n, n + 1):
            u = t / n; k = 1 - u * u; q = u * length; s += k * _noise((P[i, 0] + D[i, 0] * q) * freq + o, (P[i, 1] + D[i, 1] * q) * freq + 3.1, (P[i, 2] + D[i, 2] * q) * freq + 7.7); w += k
        out[i] = s / w - .5
    return out


@njit(parallel=True, cache=True, fastmath=True)
def noise(P, freq, seed):
    out = np.empty(len(P), np.float32); o = seed * 11.7
    for i in prange(len(P)): out[i] = _noise(P[i, 0] * freq + o, P[i, 1] * freq + 1.3, P[i, 2] * freq + 5.9) * .65 + _noise(P[i, 0] * freq * 2.1 + o, P[i, 1] * freq * 2.1, P[i, 2] * freq * 2.1) * .35 - .5
    return out
