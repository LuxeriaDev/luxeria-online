"""Squelettes et poids des champions sculptes par TRELLIS.2 (bras le long du corps, manteaux, objets portes).
Unites : hauteur 1, regard +z, main gauche +x. Les articulations sont donnees dans la pose sculptee ; la
matrice de liaison porte l'ecart avec la pose en T, ou toutes les rotations sont nulles comme dans anim3d.js.

tronc : hauteurs et profondeurs des os hips, spine, chest, neck, head. bras : epaule, haut du bras, coude,
poignet, bout des doigts (gauche ; brasR si le droit differe), et rayons de la manche. jambe : hanche, genou,
cheville, orteils. entre : hauteur de l'entrejambe. pans : etoffe repartie par angle autour du corps.
rigide : zones qui suivent un seul os. os : os en plus, avec leur parent. objets : voir sculpture.py."""
import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree
from surface import relax, vertex_normals
from peinture import Pts, ell

st = lambda c, w, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - c + w) / (2 * w), 0, 1))     # 0 -> 1 autour de c, demi-largeur w
unit = lambda v: v / max(np.linalg.norm(v), 1e-9)


def tube(P, N, pts, r):
    """Le long d'une ligne brisee : abscisse, distance rapportee au rayon, normale tournee vers l'exterieur."""
    best = np.full(len(P), 1e9); T, D, O = np.zeros(len(P)), np.full(len(P), 1e9), np.zeros(len(P)); s = 0.
    for a, b, ra, rb in zip(pts[:-1], pts[1:], r[:-1], r[1:]):
        d = b - a; l = np.linalg.norm(d); t = ((P - a) @ d) / (l * l); lo = -.6 if s == 0 else 0.; q = np.clip(t, lo, 1.); v = P - a - q[:, None] * d; e = np.linalg.norm(v, axis=1); k = e / (ra + (rb - ra) * np.clip(q, 0, 1)); m = k < best
        best[m] = k[m]; D[m] = k[m]; T[m] = s + q[m] * l; O[m] = (N[m] * v[m]).sum(1) / np.maximum(e[m], 1e-6); s += l
    return T, D, O


def blend(P, F, seeds, fold=False):
    """Part de chaque region : 1 sur ses graines, 0 sur celles des autres, le plus doux possible entre les deux
    en suivant la surface (une manche posee contre la veste ne la touche pas)."""
    n = len(P); K = len(seeds); lab = np.full(n, -1)
    for k, s in enumerate(seeds): lab[s] = k
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); w = 1 / np.maximum(np.linalg.norm(P[e[:, 0]] - P[e[:, 1]], axis=1), 2e-4)
    if fold: N = vertex_normals(P, F); d = P[e[:, 1]] - P[e[:, 0]]; c = ((N[e[:, 1]] - N[e[:, 0]]) * d).sum(1) / np.maximum((d * d).sum(1), 1e-10); w = w * np.exp(-np.clip(-c * .004, 0, 1.2) * 5)       # les plis rentrants separent
    A = coo_matrix((np.r_[w, w], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr()
    from scipy.sparse.csgraph import connected_components
    _, c = connected_components(A, directed=False); has = np.zeros(c.max() + 1, bool); has[c[lab >= 0]] = True; far = (lab < 0) & ~has[c]
    if far.any(): t = np.nonzero(lab >= 0)[0]; lab[far] = lab[t[cKDTree(P[t]).query(P[far], workers=-1)[1]]]      # piece isolee : comme sa voisine
    u = lab < 0; W = np.zeros((n, K)); W[~u, lab[~u]] = 1
    if u.any():
        deg = np.asarray(A.sum(1)).ravel(); L = (diags(deg[u] * (1 + 1e-9)) - A[u][:, u]).tocsc(); W[u] = splu(L, permc_spec='MMD_AT_PLUS_A', diag_pivot_thresh=0., options=dict(SymmetricMode=True)).solve(np.asarray((A[u][:, ~u] @ W[~u])))
    W = np.clip(W, 0, 1); return W / np.maximum(W.sum(1), 1e-9)[:, None]


def turn(a, b):
    """Plus petite rotation qui mene a sur b."""
    v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)


def frames(S):
    """Os : nom, parent, place sculptee, orientation sculptee, place en pose en T."""
    B = []; at = {}; T = {}
    def add(n, p, x, R=np.eye(3), t=None): x = np.array(x, float); at[n] = x; T[n] = x if t is None else np.array(t, float); B.append((n, p, x, R, T[n]))
    for n, p in (('hips', None), ('spine', 'hips'), ('chest', 'spine'), ('neck', 'chest'), ('head', 'neck')): y, z = S['tronc'][n]; add(n, p, (0, y, z))
    for s, g in (('L', 1), ('R', -1)):
        A = np.array(S['brasR'] if s == 'R' and 'brasR' in S else S['bras'], float); A[:, 0] = np.abs(A[:, 0]) * g if not ('brasR' in S and s == 'R') else A[:, 0]
        add('shoulder' + s, 'chest', A[0]); u, f, h = [unit(A[i + 1] - A[i]) for i in (1, 2, 3)]; bent = np.degrees(np.arccos(np.clip(u @ f, -1, 1)))
        def basis(d, ref): x = d * g; z = unit(ref - (ref @ x) * x); return np.stack([x, np.cross(z, x), z], 1)
        z0 = np.array([0, 0, 1.]); ref = f if bent > 25 else z0; Ru = basis(u, ref); Rf = basis(f, np.cross(f * g, Ru[:, 1])) if bent > 25 else basis(f, z0); Rh = basis(h, Rf[:, 2]); t = A[1].copy()
        for n, p, i, R in (('upperArm', 'shoulder', 1, Ru), ('foreArm', 'upperArm', 2, Rf), ('hand', 'foreArm', 3, Rh)):
            if i > 1: t = t + np.array([g * np.linalg.norm(A[i] - A[i - 1]), 0, 0])
            add(n + s, p + s, A[i], R, t)
        rest = np.array(S['jambe'], float) * [g, 1, 1]; L = np.array(S.get('jambe' + s, rest), float); L[:, 0] = np.abs(L[:, 0]) * g      # jambe : symetrique ; jambeL, jambeR : telles que sculptees
        for i, (n, p) in enumerate((('thigh', 'hips'), ('shin', 'thigh'), ('foot', 'shin'), ('toe', 'foot'))): add(n + s, p + s if p != 'hips' else p, L[i], turn(unit(rest[i + 1] - rest[i]), unit(L[i + 1] - L[i])) if i < 2 else np.eye(3), rest[i])
    for n, (p, x) in S.get('os', {}).items(): add(n, p, x, t=T[p] + np.array(x) - at[p])
    for n, o in S.get('objets', {}).items(): 'suit' in o or add(n, o['parent'], o['place'], np.array(o.get('axes', np.eye(3)), float).T)
    return B


def bind(id, P, N, F, part, names, lab, gap, say):
    from champions import CHAMPIONS
    S = CHAMPIONS[id]; p = Pts(P); p.n = N; p.lab = lab; body = part == 0; Bn = frames(S); ix = {b[0]: i for i, b in enumerate(Bn)}; at = {b[0]: b[2] for b in Bn}; n = len(P); W = np.zeros((n, len(Bn)), 'f4'); add = lambda b, v: W.__setitem__((slice(None), ix[b]), W[:, ix[b]] + v)
    tb = {}; y0 = S['entre']
    for s in 'LR':
        a = np.array([at['upperArm' + s], at['foreArm' + s], at['hand' + s], (np.array(S['brasR'][4]) if s == 'R' and 'brasR' in S else np.array(S['bras'][4]) * [1 if s == 'L' else -1, 1, 1])]); tb['arm' + s] = tube(P, N, a, S['rayons'])
        l = np.array([at['thigh' + s], at['shin' + s], at['foot' + s], [at['foot' + s][0], 0, at['foot' + s][2]]]); tb['leg' + s] = tube(P, N, l, S['rayonsJ'])
    L1 = np.linalg.norm(at['foreArmL'] - at['upperArmL']); p.tube = tb
    # graines de chaque region
    seeds = {}; ex = S.get('graines', {})
    for s in 'LR': t = tb['arm' + s][0]; seeds['arm' + s] = body & (lab == (2 if s == 'L' else 3)) & (t > S.get('manche', .3) * L1)
    arm = seeds['armL'] | seeds['armR']; near = np.minimum(tb['armL'][1], tb['armR'][1])
    for s, g in (('L', 1), ('R', -1)): seeds['leg' + s] = body & (lab == (4 if s == 'L' else 5)) & (p.y < y0 - .012) & (p.x * g > 0)
    for r, f in ex.items():
        m = body & f(p); [q.__iand__(~m) for q in seeds.values()]; seeds[r] = m
    used = np.any(list(seeds.values()), 0); seeds['tronc'] = body & ~used & (lab == 1) & (p.y > y0 + S.get('marge', .03)) & (gap > S.get('fonduEpaule', .045)) if 'tronc' not in seeds else seeds['tronc']; none = lambda p: p.x > 9
    if 'pans' in S: K = S['pans']; y1, y2 = K['haut'][0] - K['haut'][1], K['haut'][0] + K['haut'][1]; seeds['tronc'] &= (p.y > y2) | K.get('sauf', none)(p); seeds['pans'] = body & ~used & (lab == 1) & (p.y < y1) & (near > 1.2) & ~K.get('sauf', none)(p)      # jupe, manteau
    order = list(seeds); R = np.zeros((n, len(order))); b = np.nonzero(body)[0]; inv = np.full(n, -1); inv[b] = np.arange(len(b)); f = inv[F]; f = f[(f >= 0).all(1)]; R[b] = blend(P[b], f, [seeds[k][b] for k in order]); R = dict(zip(order, R.T)); say('regions : ' + ', '.join(f'{k} {v.sum() / body.sum() * 100:.0f} %' for k, v in R.items()))
    # le long de chaque chaine
    def chain(w, v, parts):
        r = w.copy()
        for i, (bn, c) in enumerate(parts): k = st(*parts[i + 1][1], v) if i + 1 < len(parts) else 0.; add(bn, r * (1 - k)); r = r * k
    fd = S.get('fondu', {})
    for s, g in (('L', 1), ('R', -1)):
        t = tb['arm' + s][0]; la = [np.linalg.norm(at['foreArm' + s] - at['upperArm' + s]), np.linalg.norm(at['hand' + s] - at['foreArm' + s])]
        chain(R['arm' + s], t, [('shoulder' + s, 0), ('upperArm' + s, fd.get('epaule', (.0, .03))), ('foreArm' + s, (la[0], fd.get('coude', .034))), ('hand' + s, (la[0] + la[1], fd.get('poignet', .016)))])
        w = R['leg' + s]; an = at['foot' + s]; k = 1 - st(an[1] + fd.get('cheville', (.012, .02))[0], fd.get('cheville', (.012, .02))[1], P[:, 1]); chain(w * (1 - k), -P[:, 1], [('thigh' + s, 0), ('shin' + s, (-at['shin' + s][1], fd.get('genou', .04)))])
        tz = st(at['toe' + s][2], .018, P[:, 2]); add('foot' + s, w * k * (1 - tz)); add('toe' + s, w * k * tz)
    y = P[:, 1] + (fd['menton'][0] * st(fd['menton'][1], fd['menton'][2], P[:, 2]) if 'menton' in fd else 0.); g = lambda b, w: (at[b][1], fd.get(b, w))
    chain(R['tronc'], y, [('hips', 0), ('spine', g('spine', .035)), ('chest', g('chest', .035)), ('neck', g('neck', .02)), ('head', g('head', .02))])
    if 'pans' in R:
        K = S['pans']; w = R['pans']; top = 1 - st(*K['haut'], P[:, 1]); add(K.get('sur', 'hips'), w * (1 - top)); w = w * top; a = np.degrees(np.arctan2(P[:, 0], P[:, 2] - K.get('axe', 0.))); Z = K['angles']
        for (A, a0), (C, a1) in zip(Z[:-1], Z[1:]): m = (a >= a0) & (a < a1 + 1e-6); u = st(.5, .5, (a - a0) / (a1 - a0)); add(A, w * m * (1 - u)); add(C, w * m * u)
    for r, v in R.items():
        if r in ix: add(r, v)                                        # region du nom d'un os : elle le suit d'un bloc
        elif r in S.get('chaines', {}): S['chaines'][r](p, v, add, st)
    W[b] = np.clip(relax(W[b], f, 3), 0, 1); W[~body] = 0
    for i, nm in enumerate(names):
        if i: W[part == i, ix[S['objets'][nm].get('suit', nm)]] = 1                      # suit : fixe a un os du corps
    bones = []; rest = {}; go = []; from scipy.spatial.transform import Rotation as Ro
    pose = lambda R, x: np.block([[np.array(R, float), np.array(x, float)[:, None]], [np.zeros((1, 3)), np.ones((1, 1))]])
    for nm, pa, x, Rm, t in Bn:
        M = pose(Rm, x); free = nm in S.get('objets', {}); rest[nm] = rest[pa] @ np.linalg.inv(pose(*[(b[3], b[2]) for b in Bn if b[0] == pa][0])) @ M if free else pose(np.eye(3), t); L = np.linalg.inv(rest[pa]) @ rest[nm] if pa else rest[nm]
        bones.append(dict(n=nm, p=pa, t=L[:3, 3].round(6).tolist(), r=Ro.from_matrix(L[:3, :3]).as_quat().round(6).tolist(), ibm=np.linalg.inv(M).T.ravel().round(7).tolist())); go.append(rest[nm] @ np.linalg.inv(M))
    # bras a l'horizontale : un point tire hors de la peau (fil sous l'aisselle) reprend les poids de ses voisins
    go = np.array(go)[:, :3]; H = np.c_[P, np.ones(n)]; spread = lambda V: sum(V[:, i:i + 1] * (H @ go[i].T) for i in range(len(go))); thorn = np.zeros(n, bool)
    for _ in range(12):
        X = spread(W); d = np.linalg.norm(X - relax(X, F, 1), axis=1) - 2 * np.linalg.norm(P - relax(P, F, 1), axis=1); bad = body & (d > .0012)
        if not bad.any(): break
        thorn |= bad; bad = relax(bad.astype(float), F, 3) > .02; W = np.clip(relax(W, F, 8, bad & body), 0, 1); W /= np.maximum(W.sum(1), 1e-9)[:, None]
    say(f'{thorn.sum()} points lisses sous les bras, {bad.sum()} restants'); J = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, J, 1); w[w < .012] = 0; w /= w.sum(1, keepdims=True); V = np.zeros_like(W); np.put_along_axis(V, J, w.astype('f4'), 1)
    return J, w, bones, spread(V)
