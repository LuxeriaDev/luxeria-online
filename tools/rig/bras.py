"""Bras sculptes le long du corps : la source les soude au manteau par endroits. On coupe au
creux du contact, on referme les deux cotes, puis on leve le bras a l'horizontale comme ceux des
autres modeles. Le lever est l'inverse exact du mouvement du squelette : bras baisses, le heros
retrouve sa forme d'origine. Reglages : `hang` dans heroes.mjs."""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, maximum_flow, breadth_first_order
from surface import face_geo, relax, edges, loops, web

fade = lambda G, y: (lambda t: 1 - t * t * (3 - 2 * t))(np.clip((y - G['y'][0] + G['y'][1]) / (2 * G['y'][1]), 0, 1))


def cut(P, F, near, on, off, tint=None):
    """Coupe la moins chere entre deux graines de facettes : elle suit les creux du contact et, si les
    teintes sont donnees, le changement de couleur. Rend les facettes du cote `on`."""
    nf, _, C = face_geo(P, F); f, g, h = edges(F); k = near[f] | near[g]; f, g, h = f[k], g[k], h[k]; L = np.linalg.norm(P[h[:, 0]] - P[h[:, 1]], axis=1); a = np.arccos(np.clip((nf[f] * nf[g]).sum(1), -1, 1)); hollow = (nf[f] * (C[g] - C[f])).sum(1) > 0
    L = L * np.where(hollow, np.exp(-a / .35), 1) * (1 if tint is None else np.exp(-np.linalg.norm(tint[f] - tint[g], axis=1) / .06)); cost = np.maximum((L * 1e6).astype(np.int64), 1); n = len(F); s, t = n, n + 1; big = 2 ** 29; b = np.unique(np.concatenate([f, g])); out = b[~near[b]]
    i, j = np.unique(np.r_[np.nonzero(on & near)[0], out[on[out]]]), np.unique(np.r_[np.nonzero(off & near)[0], out[off[out]]]); M = coo_matrix((np.r_[cost, cost, np.full(len(i) + len(j), big)], (np.r_[f, g, np.full(len(i), s), j], np.r_[g, f, i, np.full(len(j), t)])), (n + 2, n + 2)).tocsr().astype(np.int32)
    R = M - maximum_flow(M, s, t).flow; R.data = (R.data > 0).astype(np.int32); R.eliminate_zeros(); r = np.zeros(n + 2, bool); r[breadth_first_order(R, s, return_predecessors=False)] = True; return r[:n]


def side(P, F, G):
    """Facettes du bras."""
    _, _, C = face_geo(P, F); y, z, ax = C[:, 1], C[:, 2], np.abs(C[:, 0]); E = np.array(G['edge']); xe = np.interp(y, E[:, 0], E[:, 1]); near = (y > G['low'] - .02) & (y < G['y'][0] + 2.5 * G['y'][1]) & (ax > .03)
    arm = near & (y > G['low'] + .004) & (y < G['y'][0] - .5 * G['y'][1]) & (ax > xe + .012) & ((y < .57) | ((z > G['z'][0]) & (z < G['z'][1]))); return cut(P, F, near, arm, ~near | (ax < xe - np.where(z > .055, .032, .012)))   # le pouce passe devant


def split(P, F, on, pick, low=0):
    """Separe les deux cotes le long des bords choisis par `pick(sommets)`, au-dela de |x| = low ; rend
    aussi les trous a refermer. Un bord qui s'arrete en route est ferme par une corde entre ses bouts."""
    f, g, h = edges(F); k = (on[f] != on[g]) & (np.abs(P[h, 0]).min(1) >= low); f, g, h = f[k], g[k], h[k]; n, l = connected_components(coo_matrix((np.ones(len(h)), (h[:, 0], h[:, 1])), (len(P),) * 2)); l = l[h[:, 0]]; k = np.zeros(len(h), bool)
    for c in np.unique(l): k[l == c] = pick(P[h[l == c]])
    f, g, h, l = f[k], g[k], h[k], l[k]; ends = np.bincount(h.ravel(), minlength=len(P)) == 1; v = np.unique(h); v = v[~ends[v]]; new = np.arange(len(P)); new[v] = len(P) + np.arange(len(v)); F = F.copy(); m = on[:, None] & (new[F] != F); F[m] = new[F[m]]
    # sens de parcours : celui de la facette f ; de l'autre cote il est inverse
    a = on[f][:, None]; arm = np.where(a, new[h], new[h[:, ::-1]]); body = np.where(a, h[:, ::-1], h)
    def close(H):
        Z = [H]
        for c in np.unique(l):
            q = H[l == c]; s, e = np.setdiff1d(q[:, 0], q[:, 1]), np.setdiff1d(q[:, 1], q[:, 0])
            if len(s): assert len(s) == 1 == len(e), 'bord ouvert en plusieurs endroits'; Z.append(np.c_[e, s])
        return np.concatenate(Z)
    return np.r_[P, P[v]], F, [close(arm), close(body)]


def cap(P, F, H, step=.004):
    """Referme chaque trou par une calotte tendue, en anneaux de plus en plus petits."""
    V, T, n = [P], [F], len(P)
    for q in loops(H):
        ring = np.array(q); X = P[ring]; c = X.mean(0); r = np.linalg.norm(X - c, axis=1).mean(); k = max(1, int(r / step)); prev, m = ring, len(ring)
        for i in range(1, k):
            Y = X + (c - X) * i / k; Y = .5 * Y + .25 * (np.roll(Y, 1, 0) + np.roll(Y, -1, 0)); V.append(Y); cur = n + np.arange(m); n += m
            a, b, u, w = prev, np.roll(prev, -1), cur, np.roll(cur, -1); T += [np.c_[b, a, u], np.c_[b, u, w]]; prev = cur
        V.append(c[None]); T.append(np.c_[np.roll(prev, -1), prev, np.full(m, n)]); n += 1
    return np.concatenate(V), np.concatenate(T).astype(np.int64)


def turn(G):
    """Rotation la plus courte de l'axe du bras vers +x."""
    d = np.subtract(G['tip'], G['at']); d = d / np.linalg.norm(d); u = np.array([0, d[2], -d[1]]); s = np.linalg.norm(u); u /= s; c = d[0]; K = np.array([[0, -u[2], u[1]], [u[2], 0, -u[0]], [-u[1], u[0], 0]]); return np.eye(3) + s * K + (1 - c) * K @ K


def detach(P, F, G, say):
    """Rend sommets, facettes (celles d'origine d'abord, dans l'ordre) et poids du bras."""
    n = len(F); on = side(P, F, G); P, F, H = split(P, F, on, lambda q: q[:, 0, 1].max() < G['y'][0] - .02); low = P[H[0].ravel()] if len(H[0]) else P[:0]
    for h in H: P, F = cap(P, F, h.tolist())
    # une calotte suit le cote qu'elle referme
    w = np.zeros(len(P)); w[F[:n][on].ravel()] = 1; e = np.concatenate([F[n:][:, [0, 1]], F[n:][:, [1, 2]]]); _, l = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(P),) * 2)); m = np.zeros(l.max() + 1); np.maximum.at(m, l, w); w = np.where(np.isin(np.arange(len(P)), F[n:]), m[l], w)
    # aisselle : la manche rejoint le corps, le poids s'y eteint en douceur
    f, g, h = edges(F); k = np.isin(f, np.nonzero(on)[0]) != np.isin(g, np.nonzero(on)[0]); k &= P[h[:, 0], 1] > G['y'][0] - .02; seam = np.zeros(len(P)); seam[h[k].ravel()] = 1; w *= fade(G, P[:, 1]); w = relax(w, F, 14, relax(seam, F, 5) > .004)
    s = np.where(P[:, 0] < 0, -1., 1.); X = P * np.c_[s, np.ones((len(P), 2))]; at = np.array(G['at']); B = (1 - w)[:, None, None] * np.eye(3) + w[:, None, None] * turn(G).T; X = np.where(w[:, None] > 1e-4, np.linalg.solve(B, (X - at)[:, :, None])[:, :, 0] + at, X)
    say(f'bras : {on.sum()} facettes, {len(loops(H[0].tolist()))} contacts coupes, {len(F) - n} facettes pour refermer'); return X * np.c_[s, np.ones((len(P), 2))], F, w


def release(P, F, tint, L, say):
    """Tresses couchees sur l'epaule et soudees a elle : coupees au creux du contact, refermees, un peu
    soulevees. L['axes'] : [x, y, z, rayon] le long de chacune, cote x > 0. Rend sommets, facettes et
    poids : 1 suit la tete, -1 (etoffe dessous) reste au buste."""
    n = len(F); _, _, C = face_geo(P, F); ax, y, z = np.abs(C[:, 0]), C[:, 1], C[:, 2]; b = L['box']; near = (ax > b[0]) & (ax < b[1]) & (y > b[2]) & (y < b[3]) & (z > b[4]) & (z < b[5]); d, low = np.full(n, 9.), np.zeros(n, bool)
    for A in map(np.array, L['axes']):
        cy, cz, r = (np.interp(ax, A[:, 0], A[:, k]) for k in (1, 2, 3)); q = np.hypot(y - cy, z - cz) / r; m = (ax > A[0, 0] - .012) & (ax < A[-1, 0] + .004) & (q < d); d[m], low[m] = q[m], (y < cy - .3 * r)[m]
    hair = (tint[:, 1] < -.005) & (tint[:, 2] < -.04); on = near & (((d < 1.25) & ~low) | (hair & (y > b[3] - .017)) | ((ax < b[0] + .033) & (z > -.028) & (z < -.006) & (y > .768)))
    off = near & ~on & (((d > 1.9) & ((tint[:, 1] > .02) | (y < .752))) | ((z < -.058) & (ax < .135) & (y < .768)) | (y < b[2] + .01)); on |= ~near & (y > b[3] - .015); off |= ~near & ~on & (ax > b[0] + .005)
    k = cut(P, F, near, on, off, tint); x0 = b[0] + .017
    # petites taches d'un cote au milieu de l'autre : elles rejoignent leur entourage
    f, g, h = edges(F); e = k[f] == k[g]; _, c = connected_components(coo_matrix((np.ones(e.sum()), (f[e], g[e])), (n, n))); small = near & (np.bincount(c)[c] < 300); k ^= small
    P, F, H = split(P, F, k, lambda q: np.abs(q[:, :, 0]).max() > .15 and q[:, :, 1].mean() < b[3] - .015, x0)
    side_ = np.zeros(len(P)); side_[F[~k & near].ravel()] = -1; side_[F[k & near].ravel()] = 1
    for q in H: F = np.r_[F, *(web(P, r) for r in loops(q.tolist()))]
    X = np.abs(P[:, 0]); t = np.clip((X - b[0] - .017) / .024, 0, 1); w = side_ * t * t * (3 - 2 * t); up = np.clip(X - .10, 0, None) * L['raise'] * (w > 0) * np.clip((P[:, 2] + .03) / .008, 0, 1); P = P + np.c_[0 * X, up, 0 * X]
    say(f'tresses : {k.sum()} facettes, {len(H[0])} aretes coupees, {len(F) - n} facettes pour refermer'); return P, F, w
