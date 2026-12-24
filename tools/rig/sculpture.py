"""python sculpture.py <heros> <dossier> [taille] : sculpture de TRELLIS.2 (voir tools/sculpture)
-> surface allegee, depliee, peinte, avec son squelette et ses poids ; rig.mjs en fait le GLB.
Lit <heros>-1024.npz (v, f) et <heros>-vox.npz (c, a : couleur de chaque voxel), ecrit les memes
fichiers que repeindre.py, plus <heros>-os.json (os, places, poses de liaison), -njoints et -nweights."""
import json, sys, time, numpy as np
from numba import njit
from pathlib import Path
from scipy.spatial import cKDTree
from surface import *
from teinte import oklab
from repeindre import occlusion, simplify, unwrap, in_front, finish, raster
import peinture
from peinture import Pts
from champions import CHAMPIONS
from squelettes import bind, frames

turn = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)     # TRELLIS : z en haut -> y en haut, regard +z


def miroir(S, q, x):
    """Le cote droit du modele (x < 0) recopie sur le gauche dans une zone : devant de robe que le generateur a rendu bancal."""
    v, c, a = q['v'], x['c'].astype(np.int64), x['a']
    if 'miroir' not in S: return v, c, a
    T = frame(S, v); p = Pts(place(T, (c + .5) / 1024 - .5)); z = S['miroir'](p); r, l = z & (p.x < 0), z & (p.x >= 0)
    v2, c2 = v[r].copy(), c[r].copy(); v2[:, 0] = 2 * T[0] - v2[:, 0]; c2[:, 0] = np.round((2 * T[0] - ((c2[:, 0] + .5) / 1024 - .5) + .5) * 1024 - .5); return np.concatenate([v[~l], v2]), np.concatenate([c[~l], c2]), np.concatenate([a[~l], a[r]])


class Repere(np.ndarray):
    gauchi = None


def frame(S, v):
    """Repere du jeu : pieds a y = 0, hauteur 1, axe du corps au centre du bassin."""
    P = turn(v); lo, hi = P.min(0), P.max(0); k = 1 / (hi[1] - lo[1]); y = (P[:, 1] - lo[1]) * k; m = (y > S.get('axe', (.3, .5))[0]) & (y < S.get('axe', (.3, .5))[1])
    if 'coupe' in S: q = (P - [0, lo[1], 0]) * k; m &= ~S['coupe'](Pts(q - [0, 0, 0]))
    x = (P[m, 0].min() + P[m, 0].max()) / 2; z = (np.percentile(P[m, 2], 2) + np.percentile(P[m, 2], 98)) / 2; dx, dz = S.get('decale', (0, 0)); T = np.array([x + dx / k, lo[1], z + dz / k, k]).view(Repere); T.gauchi = S.get('gauchi'); return T


@njit(cache=True)
def _flood(S):
    """1 : matiere (coque et interieur), 0 : dehors. Le vide entre par le coin de la grille et s'arrete a la coque."""
    X, Y, Z = S.shape; O = np.zeros(S.shape, np.uint8); O[0, 0, 0] = 1; more = True
    while more:
        more = False
        for way in range(2):
            for a in range(X):
                x = a if way == 0 else X - 1 - a
                for b in range(Y):
                    y = b if way == 0 else Y - 1 - b
                    for c in range(Z):
                        z = c if way == 0 else Z - 1 - c
                        if S[x, y, z] or O[x, y, z]: continue
                        if (x and O[x - 1, y, z]) or (x + 1 < X and O[x + 1, y, z]) or (y and O[x, y - 1, z]) or (y + 1 < Y and O[x, y + 1, z]) or (z and O[x, y, z - 1]) or (z + 1 < Z and O[x, y, z + 1]): O[x, y, z] = 1; more = True
    for x in range(X):
        for y in range(Y):
            for z in range(Z): O[x, y, z] = 1 - O[x, y, z]
    return O


def _close(S, gap):
    """Coque epaissie de `gap` cases le temps de verser le vide : il ne passe plus par les fissures."""
    from scipy.ndimage import maximum_filter
    if not gap: return _flood(S)
    out = 1 - _flood(maximum_filter(S, 2 * gap + 1))
    for _ in range(gap): out = maximum_filter(out, 3) & (1 - S)
    return 1 - out


@njit(cache=True)
def _join(M, G):
    """Deux cases qui ne se touchent que par une arete : la voisine est remplie (surface sans arete a quatre faces)."""
    X, Y, Z = M.shape; n = 1; tot = 0
    while n:
        n = 0
        for x in range(1, X - 2):
            for y in range(1, Y - 2):
                for z in range(1, Z - 2):
                    for (dx, dy, dz), (ex, ey, ez) in (((1, 0, 0), (0, 1, 0)), ((1, 0, 0), (0, 0, 1)), ((0, 1, 0), (0, 0, 1))):
                        a, b, c, d = M[x, y, z], M[x + dx, y + dy, z + dz], M[x + ex, y + ey, z + ez], M[x + dx + ex, y + dy + ey, z + dz + ez]
                        if a and d and not b and not c: M[x + dx, y + dy, z + dz] = 1; G[x + dx, y + dy, z + dz] = G[x, y, z]; n += 1
                        elif b and c and not a and not d: M[x, y, z] = 1; G[x, y, z] = G[x + dx, y + dy, z + dz]; n += 1
        tot += n
    return tot


@njit(cache=True)
def _spread(I, L):
    """Etiquettes propagees de proche en proche, toutes a la meme allure : la frontiere passe a mi-chemin."""
    X, Y, Z = I.shape; n = 0; h = 0; Q = np.empty((np.count_nonzero(I) + 1, 3), np.int16)
    for x in range(X):
        for y in range(Y):
            for z in range(Z):
                if not I[x, y, z]: L[x, y, z] = 0
                elif L[x, y, z]: Q[n, 0] = x; Q[n, 1] = y; Q[n, 2] = z; n += 1
    while h < n:
        x, y, z = Q[h]; h += 1
        for dx, dy, dz in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
            a, b, c = x + dx, y + dy, z + dz
            if 0 <= a < X and 0 <= b < Y and 0 <= c < Z and I[a, b, c] and not L[a, b, c]: L[a, b, c] = L[x, y, z]; Q[n, 0] = a; Q[n, 1] = b; Q[n, 2] = c; n += 1
    return L


@njit(cache=True)
def _contact(G, W):
    """Cases qui touchent un autre membre : place, genre de contact (table W), les deux etiquettes."""
    X, Y, Z = G.shape; n = 0; out = np.empty((1 << 23, 6), np.int16)
    for x in range(1, X - 1):
        for y in range(1, Y - 1):
            for z in range(1, Z - 1):
                a = G[x, y, z]; w = 0; m = 0
                if not a: continue
                for dx in range(-1, 2):
                    for dy in range(-1, 2):
                        for dz in range(-1, 2):
                            b = G[x + dx, y + dy, z + dz]
                            if b and b != a and W[a, b] > w: w = W[a, b]; m = b
                if w and n < len(out): out[n, 0] = x; out[n, 1] = y; out[n, 2] = z; out[n, 3] = w; out[n, 4] = a; out[n, 5] = m; n += 1
    return out[:n].copy()


@njit(cache=True)
def _air(M, q, r=8):
    """Part de vide autour d'une case. Au fond d'une fente (sous un bras), le generateur n'a rien vu : ses couleurs y sont fausses."""
    out = np.zeros(len(q), np.float32); X, Y, Z = M.shape
    for i in range(len(q)):
        n = k = 0
        for x in range(q[i, 0] - r, q[i, 0] + r + 1, 2):
            for y in range(q[i, 1] - r, q[i, 1] + r + 1, 2):
                for z in range(q[i, 2] - r, q[i, 2] + r + 1, 2): n += 1; k += not (0 <= x < X and 0 <= y < Y and 0 <= z < Z) or not M[x, y, z]
        out[i] = k / n
    return out


@njit(cache=True)
def _seen(M, q, r):
    """Case de coque proche du dehors : les parois cachees (manche contre veste) n'ont pas de forme sure."""
    out = np.zeros(len(q), np.bool_)
    for i in range(len(q)):
        x, y, z = q[i]
        for dx in range(-r, r + 1):
            for dy in range(-r, r + 1):
                for dz in range(-r, r + 1):
                    if not M[x + dx, y + dy, z + dz]: out[i] = True
    return out


@njit(cache=True)
def _grow(K, r):
    q = np.argwhere(K); X, Y, Z = K.shape; B = K.copy()
    for i in range(len(q)): x, y, z = q[i]; B[max(x - r, 0):x + r + 1, max(y - r, 0):y + r + 1, max(z - r, 0):z + r + 1] = 1
    return B


@njit(cache=True)
def _thin(M, K, r):
    """Lamelle jamais vue (paroi cachee, reste de taille), trop mince pour porter une surface : elle deviendrait un fil."""
    X, Y, Z = M.shape; A = M.copy()
    for want in [1] * r + [0] * r:                                            # retrecit r fois, puis regonfle r fois
        B = A.copy()
        for x in range(1, X - 1):
            for y in range(1, Y - 1):
                for z in range(1, Z - 1):
                    if A[x, y, z] == want and M[x, y, z] and (A[x - 1:x + 2, y - 1:y + 2, z - 1:z + 2] != want).any(): B[x, y, z] = 1 - want
        A = B
    n = 0
    for x in range(X):
        for y in range(Y):
            for z in range(Z):
                if M[x, y, z] and not A[x, y, z] and not K[x, y, z]: M[x, y, z] = 0; n += 1
    return n


def place(T, a):
    """TRELLIS -> jeu ; `gauchi` (facultatif) remet d'aplomb une piece que le generateur a posee de travers."""
    P = (turn(a) - np.asarray(T[:3])) * float(T[3]); f = getattr(T, 'gauchi', None); return f(P) if f else P


back = lambda T, P: (lambda b: np.stack([b[:, 0], -b[:, 2], b[:, 1]], 1))(P / T[3] + T[:3])


def limbs(I, T, box, S):
    """Quel membre occupe chaque cavite : 1 tronc et tete, 2 bras gauche, 3 bras droit, 4 jambe gauche, 5 jambe droite. Lu depuis les os."""
    at = {b[0]: np.array(b[2], float) for b in frames(S)}; c = np.argwhere(I); X = place(T, box[:3] + (c + .5) * box[3]); lab = np.zeros(len(c), np.uint8)
    def line(p, q, r, a=0.): d = q - p; t = np.clip((X - p) @ d / (d @ d), a, 1); return np.linalg.norm(X - p - t[:, None] * d, axis=1) < r
    tip = lambda k: np.array(S['brasR'][4]) if k == 'R' and 'brasR' in S else np.array(S['bras'][4]) * [1 if k == 'L' else -1, 1, 1]
    for a, b in (('hips', 'spine'), ('spine', 'chest'), ('chest', 'neck'), ('neck', 'head')): lab[line(at[a], at[b], .03)] = 1
    lab[line(at['head'], at['head'] + [0, .08, 0], .04)] = 1; ra, rl = S['rayons'], S['rayonsJ']
    for k, m, j in (('L', 2, 4), ('R', 3, 5)):
        lab[line(at['thigh' + k], at['shin' + k], rl[0] * .5, .35) | line(at['shin' + k], at['foot' + k], rl[1] * .5) | line(at['foot' + k], at['toe' + k], rl[2] * .5)] = j
        lab[line(at['upperArm' + k], at['foreArm' + k], ra[0] * .5, .3) | line(at['foreArm' + k], at['hand' + k], ra[1] * .5) | line(at['hand' + k], tip(k), ra[2] * .5)] = m
    for z, m in S.get('volumes', []): lab[z(Pts(X))] = m
    L = np.zeros(I.shape, np.uint8); L[tuple(c.T)] = lab; return _spread(I, L), at


def solid(id, S, v, c, A, T, d, say, res=1024):
    """La sculpture devient un plein, case par case : la grille du generateur laisse des fissures, des doublures, et soude
    ce qui se touche. On remplit sa coque, on y taille ce qui doit bouger a part (manche posee contre la veste, gant contre
    la cuisse, objet porte), puis on tend la surface sur les points d'origine. Chaque piece est donc fermee d'emblee."""
    lo = c.min(0) - 14; q = (c - lo).astype(np.int64); dim = tuple(int(x) for x in q.max(0) + 15); K = np.zeros(dim, np.uint8); K[tuple(q.T)] = 1; keep = d / f'{id}-plein.npz'
    if keep.exists(): M = np.unpackbits(np.load(keep)['M'], count=int(np.prod(dim))).reshape(dim)
    else:
        for gap in (3,) if 'tranches' in S else (3, 5, 7):                    # jusqu'a ce que le vide n'entre plus (visiere, cols ouverts)
            M = _close(K, gap); say(f'coque fermee a {gap} cases pres : {M.sum() / 1e6:.1f} M cases')
            if M.sum() > S.get('volume', 6) * len(q): break
        # corps ouvert en bas (tabard, manteau sans doublure) : chaque tranche horizontale est remplie dans son contour
        from scipy.ndimage import binary_closing, binary_fill_holes
        for y0, y1, *zone in S.get('tranches', []):                           # zone : partie du contour a remplir (jambe sous une robe...)
            for k in range(*np.clip((back(T, np.array([[0, y0, 0], [0, y1, 0]], float))[:, 2] + .5) * res - lo[2], 0, dim[2]).astype(int)):
                a = K[:, :, k] > 0
                if zone: i = np.argwhere(a); w = i[~zone[0](Pts(place(T, (np.c_[i, np.full(len(i), k)] + lo + .5) / res - .5)))]; a[tuple(w.T)] = False
                b = binary_closing(a, np.ones((3, 3)), S.get('pontage', 6)); M[:, :, k] |= binary_fill_holes(b) & ~(b & ~a)
        if 'tranches' in S: say(f'tranches remplies : {M.sum() / 1e6:.1f} M cases')
        np.savez(keep, M=np.packbits(M))
    for (a, b), n in S.get('creux', []):                                      # fentes a garder ouvertes : (deux coins), profondeur en cases
        i = (back(T, np.array([a, b], float)) + .5) * res - lo; g = tuple(slice(int(max(u, 1)), int(w)) for u, w in zip(i.min(0), i.max(0))); o = 1 - M[g]
        from scipy.ndimage import maximum_filter
        for _ in range(n): o = maximum_filter(o, 3) & (1 - K[g]) | o
        M[g] = 1 - o
    at = lambda i: place(T, (i + lo + .5) / res - .5); seen = _seen(M, q, 2); air = _air(M, q); pc = tint(at(q), A)
    if S.get('rang'): S['rang'].apprend(pc)
    if S.get('faux'): air[S['faux'](pc)] = 0                                 # teintes que la planche n'a pas : jamais vues
    if S.get('retire'):                                                       # sangle, eclat : efface, la surface se referme dessous
        g = S['retire'](pc); seen &= ~g; r = S.get('fond', 3)
        for o in np.ndindex((2 * r + 1,) * 3): M[tuple((q[g] + np.array(o) - r).T)] = 0
        K *= M
    # cavites : interieur sans la coque, par cases de trois ; une manche contre une veste y reste a part
    t = [n // 3 * 3 for n in dim]; g = lambda B, op: op(op(op(B[:t[0], :t[1], :t[2]].reshape(t[0] // 3, 3, t[1] // 3, 3, t[2] // 3, 3), 5), 3), 1); cav = g(M, np.min) & (1 - g(K, np.max)); box = np.r_[lo / res - .5, 3 / res]
    L, J = limbs(cav, T, box, S); G = np.zeros(dim, np.uint8); G[:t[0], :t[1], :t[2]] = L.repeat(3, 0).repeat(3, 1).repeat(3, 2)
    from scipy.ndimage import label
    for z, m in S.get('coques', []):                                         # vetement mince, sans cavite : etiquette donnee a sa coque, miettes exclues
        w = q[z(pc)]; b = np.zeros([n // 3 + 1 for n in dim], bool); b[tuple((w // 3).T)] = True; k, _ = label(b, np.ones((3, 3, 3))); n = np.bincount(k.ravel()); G[tuple(w[n[k[tuple((w // 3).T)]] > S.get('miettes', 400)].T)] = m
    _spread(M, G); names = [(11 + n, o['garde']) for n, o in enumerate(S.get('objets', {}).values()) if 'garde' in o]
    for a in range(0, dim[0], 24):
        i = np.argwhere(M[a:a + 24]) + [a, 0, 0]
        if len(i) and (names or S.get('ote')):
            w = Pts(at(i))
            if S.get('ote'): g = S['ote'](w); M[tuple(i[g].T)] = 0; G[tuple(i[g].T)] = 0
            for n, k in names: g = k(w) & (M[tuple(i.T)] > 0); G[tuple(i[g].T)] = n
    # ---- contacts tailles : 1 bras et tronc (sauf l'epaule), 2 toujours, 3 entre les jambes, 4 jambe et vetement
    W = np.zeros((32, 32), np.uint8); W[2:4, 1] = W[1, 2:4] = 1; W[2:4, 4:8] = W[4:8, 2:4] = 2; W[2, 3] = W[3, 2] = 2; W[4, 5] = W[5, 4] = 3; W[4:6, 1] = W[1, 4:6] = 4; W[6:, :] = W[:, 6:] = 2; W[6:10, 1] = W[1, 6:10] = 5
    i = _contact(G, W); x = at(i[:, :3].astype(np.int64)); w = i[:, 3]; cut = w == 2; opened = {}
    for k, m in (('L', 2), ('R', 3)): u = J['foreArm' + k] - J['upperArm' + k]; e = (w == 1) & ((i[:, 4] == m) | (i[:, 5] == m)); far = (x - J['upperArm' + k]) @ u / (u @ u) > S.get('aisselle', .3); cut |= e & far; o = x[e & ~far]; opened[m] = o if len(o) else J['upperArm' + k][None]
    y = x[:, 1]; cut |= (w == 3) & (y < S['entre'] - .01); cut |= (w == 4) & (y < S.get('jupe', -1)); cut |= (w == 5) & (y < S.get('meches', -1)); k = tuple(i[cut, :3].astype(np.int64).T); M[k] = 0; G[k] = 0; _join(M, G); K[:] = 0; K[tuple(q[seen].T)] = 1; fin = _thin(M, _grow(K, 3), 2); G *= M
    say(f'plein : {M.sum() / 1e6:.1f} M cases, {cut.sum()} taillees aux contacts, {fin} en lamelles')
    # ---- surface : un carre entre chaque case pleine et vide
    Q = []; key = lambda p: (p[:, 0] * (dim[1] + 1) + p[:, 1]) * (dim[2] + 1) + p[:, 2]
    for ax in range(3):
        u, w = [np.eye(3, dtype=np.int64)[(ax + k) % 3] for k in (1, 2)]; e = np.eye(3, dtype=np.int64)[ax]; D = np.diff(M.astype(np.int8), axis=ax)
        for sg in (1, -1): p = np.argwhere(D == -sg) + e; k = [key(p), key(p + u), key(p + u + w), key(p + w)]; Q.append(np.stack(k if sg > 0 else k[::-1], 1))
    Q = np.concatenate(Q); u, f = np.unique(Q, return_inverse=True); f = f.reshape(-1, 4); C = np.stack([u // ((dim[1] + 1) * (dim[2] + 1)), u // (dim[2] + 1) % (dim[1] + 1), u % (dim[2] + 1)], 1)
    # coin de grille -> moyenne des points d'origine des cases de coque qui le touchent
    num = np.full(dim, -1, np.int32); e = np.nonzero(seen & (M[tuple(q.T)] > 0))[0]; num[tuple(q[e].T)] = e; s = np.zeros((len(C), 3)); n = np.zeros(len(C)); lab = np.zeros(len(C), np.uint8)
    for o in np.ndindex(2, 2, 2): k = tuple((C - o).T); i = num[k]; m = i >= 0; s[m] += v[i[m]]; n[m] += 1; lab = np.maximum(lab, G[k])
    g = G[tuple(q.T)]; vu = seen & (air > S.get('air', .32))
    for z, h, *m in S.get('recolore', []): vu |= z(pc) & (g == (m or [1])[0])
    P = np.where(n[:, None] > 0, s / np.maximum(n, 1)[:, None], (C + lo) / res - .5); F = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
    # plis, fissures et contacts : aucun point d'origine, la surface y est tendue entre ses bords
    w = n == 0; w[F[w[F].any(1)].ravel()] = True; P = relax(P, F, 40, w); return place(T, P + vertex_normals(P, F) * .25 / res), F, lab, np.where(vu, g, 0), opened


tint = lambda X, C: (lambda q: (setattr(q, 'l', C[:, 0]), setattr(q, 'a', C[:, 1]), setattr(q, 'b', C[:, 2]), setattr(q, 'vif', np.hypot(C[:, 1], C[:, 2])), q)[4])(Pts(X))     # p.l clarte, p.vif vivacite, p.a vert-rose, p.b bleu-jaune


def light(P, F, n):
    import ctypes, meshoptimizer as mo
    out = np.zeros(F.size, 'u4'); err = np.zeros(1, 'f4'); c = mo.simplify(out, F.astype('u4').ravel(), P.astype('f4'), target_index_count=n * 3, target_error=.01, options=0, result_error=err); f = out[:c].reshape(-1, 3).astype(np.int64); u, f = np.unique(f, return_inverse=True); return u, f.reshape(-1, 3), float(err[0])


def small(P, F, least=60):
    """Eclats detaches, trop petits pour se voir."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    _, c = connected_components(coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), shape=(len(P),) * 2), directed=False); n = np.bincount(c[F[:, 0]], minlength=c.max() + 1); return n[c[F[:, 0]]] >= least


def compact(P, F, *more): u, f = np.unique(F, return_inverse=True); return (P[u], f.reshape(-1, 3)) + tuple(m[u] for m in more)


def pieces(id, S, d, say):
    """Corps, membres decolles et objets portes, chacun ferme (400 000 facettes au plus), et le nuage des couleurs.
    Rend aussi la piece et le membre de chaque point, et sa distance a l'attache de l'epaule."""
    q, x = np.load(d / f'{id}-1024.npz'), np.load(d / f'{id}-vox.npz'); vv, cc, aa = miroir(S, q, x); v = vv.astype('f8'); T = frame(S, v); sC = oklab(aa[:, :3].astype('f4') / 255).astype('f4'); P, F, lab, sL, opened = solid(id, S, v, cc, sC, T, d, say); say(f'peau : {len(F)} facettes')
    if (lab == 0).any() and (lab > 0).any(): m = lab > 0; lab[~m] = lab[m][cKDTree(P[m]).query(P[~m], workers=-1)[1]]      # ilot sans cavite : comme son voisin
    u, F, e = light(P, F, 420000); P, lab = P[u], lab[u]; k = small(P, F, S.get('eclat', 400)); say(f'allege a {len(F)}, ecart {e:.5f}, {(~k).sum()} facettes en eclats'); P, F, lab = compact(P, F[k], lab)
    N = vertex_normals(P, F); k = sL > 0; sP, sC, sL = place(T, v[k]), sC[k], sL[k]; g, i = cKDTree(P).query(sP, workers=-1); k = g < .006; sP, sN, sC, sL = sP[k].astype('f4'), N[i[k]].astype('f4'), sC[k], sL[k]; names = ['']
    for z, h, *m in S.get('recolore', []): g = z(tint(sP, sC)) & (sL == (m or [1])[0]); sC[g] = oklab(np.array([[int(h[j:j + 2], 16) / 255 for j in (0, 2, 4)]], 'f4')).astype('f4')      # zone que la planche cache (dos sous un bouclier) : couleur donnee
    part = np.maximum(lab.astype(int) - 10, 0)
    for k, o in S.get('objets', {}).items():
        names.append(k)
        if 'garde' in o: continue
        p, f, c = o['modele'](d); E = np.array(o.get('axes', np.eye(3)), float); O = np.array(o['place'], float); p = p @ E + O; F = np.concatenate([F, f + len(P)]); P = np.concatenate([P, p]); n = len(names) - 1; part = np.r_[part, np.full(len(p), n)]; lab = np.r_[lab, np.full(len(p), 10 + n)]
        m = o.get('points', 260000); g = np.random.default_rng(1); ar = np.linalg.norm(np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]), axis=1); t = g.choice(len(f), m, p=ar / ar.sum()); u = g.random((m, 2)); u = np.where(u.sum(1, keepdims=True) > 1, 1 - u, u)
        X = p[f[t, 0]] + (p[f[t, 1]] - p[f[t, 0]]) * u[:, :1] + (p[f[t, 2]] - p[f[t, 0]]) * u[:, 1:]; y = face_geo(p, f)[0][t]; sP = np.concatenate([sP, X.astype('f4')]); sN = np.concatenate([sN, y.astype('f4')]); sC = np.concatenate([sC, oklab(c((X - O) @ E.T, y @ E.T, t)).astype('f4')]); sL = np.r_[sL, np.full(m, 10 + n)]
    return P, F, part, np.where(lab > 10, 1, np.maximum(lab, 1)).astype(int), names, sP, sN, sC, sL, np.min([cKDTree(o).query(P, workers=-1)[0] for o in opened.values()], 0)


def main(id, dir, size=2048, tris=25000):
    S = CHAMPIONS[id]; H = S['peinture']; d = Path(dir); size = int(size); t0 = time.time(); say = lambda *a: print(f'  {time.time() - t0:5.1f}s', *a, flush=True); print(id, flush=True)
    keepf = d / f'{id}-surface.npz'
    if not size: return finish(id, d, H, say, dict(np.load(keepf)))
    P, F, part, lab, names, sP, sN, sC, sL, gap = pieces(id, S, d, say)

    if 'pans' in S:                                                           # etoffe mince : la doublure s'ecarte, elle ne percera pas l'endroit
        K = S['pans']; N = vertex_normals(P, F); r = np.c_[P[:, 0], P[:, 2] - K.get('axe', 0.)]; r /= np.maximum(np.linalg.norm(r, axis=1), 1e-6)[:, None]; w = (part == 0) & (lab == 1) & (P[:, 1] < K['haut'][0]) & (N[:, 0] * r[:, 0] + N[:, 2] * r[:, 1] < -.25)
        P = P + N * relax(w.astype(float), F, 4)[:, None] * K.get('doublure', .006)

    for z, h in S.get('rentre', []):                                          # jambe sous un manteau : amincie, elle ne le percera pas
        q = Pts(P); w = z(q) * ((lab == 4) | (lab == 5)) * (part == 0); J = np.array(S['jambe']); a = np.stack([np.interp(-P[:, 1], -J[:, 1], J[:, k]) for k in (0, 2)], 1); r = np.c_[q.ax - a[:, 0], P[:, 2] - a[:, 1]]; r /= np.maximum(np.linalg.norm(r, axis=1), 1e-6)[:, None]
        P = P - np.c_[r[:, 0] * np.sign(P[:, 0]), 0 * w, r[:, 1]] * relax(w.astype(float), F, 6)[:, None] * h

    # ---- forme : facettes nettes, visage plus calme
    V = H['visage']; zone = V['zone'](Pts(P)) & (part == 0); Q, nf = clean_facets(P, F, clamp=.0016); N = vertex_normals(Q, F, nf)
    if zone.any():
        calm = relax(Q, F, V.get('calme', 26), relax(zone.astype(float), F, 3) > .3); a = relax(zone.astype(float), F, 10)[:, None] * V.get('doux', .85); N = N * (1 - a) + vertex_normals(calm, F) * a; N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
    ao = relax(occlusion(Q, N, F), F, 2); cav = np.zeros(len(P))
    for it, g in ((3, 1.), (10, .8), (30, .6)): cav += g * ((relax(Q, F, it) - Q) * N).sum(1) / (.0011 * np.sqrt(it))
    J, W, bones, XT = bind(id, Q, N, F, part, names, lab, gap, say)

    # ---- allegement et depliage
    used, f, err = simplify(Q, F, np.c_[N, XT], [S.get('facettes', .35)] * 3 + [S.get('tendu', 1.)] * 3, S.get('triangles', tris)); q3, n3 = Q[used], N[used]      # XT : la forme bras leves compte autant
    f, holes = close_holes(q3, f); f, turned, left = unfold(q3, f); say(f'{holes} trous fermes, {turned} eclats redresses, {left} restants')
    fn, _, fc = face_geo(q3, f); face = V['zone'](Pts(fc)) & (fn[:, 2] > V.get('front', .25)) & (n3[f][:, :, 2].min(1) > .05) & in_front(Q, F, fc) & (part[used][f].max(1) == 0)
    if face.any():
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1); t = np.tile(np.arange(len(f)), 3); o = np.lexsort(e.T); e, t = e[o], t[o]; s = (e[1:] == e[:-1]).all(1); a, b = t[:-1][s], t[1:][s]; k = face[a] & face[b]
        _, cc = connected_components(coo_matrix((np.ones(k.sum()), (a[k], b[k])), shape=(len(f),) * 2)); face &= cc == np.bincount(cc[face]).argmax()
    cn = corner_normals(q3, f, n3, np.isin(np.arange(len(q3)), f[face]), H.get('pli', 42)); cn = np.concatenate([cn[face], cn[~face]]).reshape(-1, 3)
    if S.get('debug'): np.savez(d / f'{id}-avant.npz', q3=q3, n3=n3, f=f, face=face)
    uv, fl, src, charts, fill = unwrap(q3, n3, f, face, V.get('dens', 3.2), size)
    _, i, j = np.unique(np.c_[fl.ravel(), np.round(cn * 50)].astype(np.int64), axis=0, return_index=True, return_inverse=True); nv = fl.ravel()[i]; fl = j.reshape(-1, 3).astype(np.int64); uv, src, vn = uv[nv], used[src[nv]], cn[i]
    say(f'{len(f)} triangles, {len(uv)} sommets, {charts} pieces, rempli {fill * 100:.0f} %, ecart {err:.4f}')

    # ---- couleurs des voxels, relues sur la surface
    # chaque membre ne lit que ses propres couleurs : les nuages sont ecartes les uns des autres
    apart = lambda X, k: X + np.c_[k * 1.5, k * 0, k * 0].astype('f4'); tl = np.where(part > 0, 10 + part, lab); sA = apart(sP, sL); G = Grid(sA, .0036); T, B = raster(uv.astype('f8'), fl, size); M = T >= 0; T, B = T[M], B[M]
    X, Nx = lerp(Q[src], fl, T, B), lerp(vn, fl, T, B); Nx /= np.maximum(np.linalg.norm(Nx, axis=1), 1e-6)[:, None]
    fine = np.zeros(len(uv), bool); fine[np.unique(fl[:face.sum()])] = bool(face.any()); onface = lerp(fine.astype('f4'), fl, T, B) > .5; step = np.where(onface, .2, .62) * .001 * 2048 / size
    XA = apart(X, tl[src[fl[T, 0]]]); C, tot = gather(XA, Nx, np.maximum(step, .0007), G, sA, sN, sC, .0036); miss = np.nonzero(tot < 1e-6)[0]
    if len(miss): g, j = cKDTree(sA[::3]).query(XA[miss], k=12, workers=-1); g = 1 / (g + 1e-4) ** 2; C[miss] = (sC[::3][j] * g[:, :, None]).sum(1) / g.sum(1)[:, None]
    tx = tl[src[fl[T, 0]]]                                                   # retouche : galon, motif, redessines au texel (l'etiquette est dans p.lab)
    for z, h in S.get('retouche', []): p = tint(X, C); p.lab = tx; C[z(p)] = oklab(np.array([[int(h[j:j + 2], 16) / 255 for j in (0, 2, 4)]], 'f4')).astype('f4')
    if S.get('planches'): import planches; C = planches.pose(id, d, S, X, Nx, C, Q, F, say)
    say(f'{len(X) / 1e6:.1f} M texels, {len(miss)} sans voisin direct')
    D = dict(X=X, N=Nx, C=np.c_[C, lerp(ao.astype('f4')[src], fl, T, B), lerp(cav.astype('f4')[src], fl, T, B)], step=step, onface=onface, M=M, lab=tx.astype('u1'), Q=Q.astype('f4'), F=F.astype('i4'), part=lerp(part[src].astype('f4'), fl, T, B)); np.savez(keepf, **D)
    for k, v in (('npos', Q[src].astype('f4')), ('nnor', vn.astype('f4')), ('nuv', uv.astype('f4')), ('nidx', fl.astype('u4')), ('njoints', J[src].astype('u1')), ('nweights', W[src].astype('f4'))): v.tofile(d / f'{id}-{k}.bin')
    (d / f'{id}-os.json').write_text(json.dumps(bones)); finish(id, d, H, say, D)


if __name__ == '__main__': main(*sys.argv[1:4])
