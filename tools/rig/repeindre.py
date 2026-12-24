"""python repeindre.py <hero> <dossier> [taille] : meme modele, texture repeinte.
Lit les tableaux de brut.mjs (source Tripo entiere) et ecrit, pour rig.mjs,
<hero>-n{pos,nor,uv,idx}.bin, -net.png (peinture ; alpha = 1 - part d'equipe / 2) et
-masque.png (luminance : ton de cette part ; ecart du bleu : rugosite). La forme ne change
pas : memes facettes, seulement debarrassees des rayures que la lumiere accrochait."""
import ctypes, json, sys, time, numpy as np
from pathlib import Path
from PIL import Image
from scipy.spatial import cKDTree
import meshoptimizer as mo, trimesh, xatlas
from surface import *
from teinte import oklab, from_oklab
import peinture
from peinture import Pts
from bras import detach, release

Image.MAX_IMAGE_PIXELS = None


def rays(P, F): return trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(P, F, process=False), scale_to_box=False)._scene


def occlusion(P, N, F, n=72, reach=.2, seed=2):
    R = rays(P, F); g = np.random.default_rng(seed); s = 0
    for _ in range(n):
        d = g.normal(size=P.shape); d /= np.linalg.norm(d, axis=1)[:, None]; d = d + N; d /= np.linalg.norm(d, axis=1)[:, None]
        i = R.run(np.float32(P + N * .0014), np.float32(d), dists=np.full(len(P), reach, 'f4'), query='DISTANCE'); s = s + np.where(i < reach * .999, (1 - i / reach) ** 1.5, 0)
    return s / n


def reachable(P, F, n=420, seed=5):
    """Facettes visibles d'au moins une direction : les doublures enfermees, qui
    percaient la surface par eclats, sont retirees."""
    R = rays(P, F); nf, _, C = face_geo(P, F); g = np.random.default_rng(seed); free = np.zeros(len(F), bool); left = np.arange(len(F)); k = 0
    while k < n and len(left):
        d = g.normal(size=(len(left), 3)); d /= np.linalg.norm(d, axis=1)[:, None]; d = d + nf[left] * .9; d /= np.linalg.norm(d, axis=1)[:, None]
        i = R.run(np.float32(C[left] + nf[left] * .0004), np.float32(d), dists=np.full(len(left), 3., 'f4'), query='DISTANCE'); free[left[i > 2.99]] = True; left = left[i <= 2.99]; k += 1
    # une facette isolee entre deux visibles reste : pas de trou
    v = np.zeros(len(P)); np.add.at(v, F[free].ravel(), 1); return free | ((v[F] > 0).sum(1) >= 2)


def in_front(P, F, pts, up=.0025):
    d = np.zeros_like(pts, 'f4'); d[:, 2] = 1
    return rays(P, F).run(np.float32(pts + d * up), d, dists=np.full(len(pts), 1., 'f4'), query='DISTANCE') >= .999


def flatten(P, F, d, id, say):
    """Petites bosses sous un dessin (cils, iris, paupieres) : la peau y est refaite dans la
    continuite de celle qui l'entoure. Zones : <hero>-plat.png. Rend sommets, normales, poids."""
    from scipy.ndimage import binary_dilation, gaussian_filter, map_coordinates, distance_transform_edt; from scipy.sparse import coo_matrix, identity; from scipy.sparse.linalg import spsolve
    f = d / f'{id}-plat.png'
    if not f.exists(): return P, None, 0
    J = json.loads((d / f'{id}-visage.json').read_text()); x0, y0, x1, y1 = J['box']; w, h = x1 - x0, y1 - y0; E = np.asarray(Image.open(f).convert('L').resize((w, h), Image.BOX), 'f4') / 255
    Z = depth(P, F, (x0 + .5 + np.arange(w)) / 1000, (y1 - .5 - np.arange(h)) / 1000); Z = np.where(Z > -8, Z * 1000, -9000.)
    hole = binary_dilation(E > .02); fixed = peinture.connected(Z, [(y1 - y, x - x0) for x, y in J['vu']], 4.) & ~hole; dom = hole | fixed; num = np.full(dom.shape, -1); num[dom] = np.arange(dom.sum())
    # surface la moins courbee possible, accrochee a la peau visible autour
    q = np.nonzero(dom[1:-1, 1:-1] & dom[:-2, 1:-1] & dom[2:, 1:-1] & dom[1:-1, :-2] & dom[1:-1, 2:]); i, j = q[0] + 1, q[1] + 1; r = np.arange(len(i)); L = coo_matrix((np.r_[np.full(len(i), -4.), np.ones(4 * len(i))], (np.tile(r, 5), np.r_[num[i, j], num[i - 1, j], num[i + 1, j], num[i, j - 1], num[i, j + 1]])), (len(i), dom.sum())).tocsc()
    v = fixed[dom]; U, V = L[:, ~v], L[:, v]; z = np.zeros(dom.sum()); z[v] = Z[fixed]; z[~v] = spsolve((U.T @ U + 1e-7 * identity(U.shape[1])).tocsc(), -U.T @ (V @ z[v]) + 1e-7 * z[v].mean()); S = np.zeros(Z.shape); S[dom] = z
    n = distance_transform_edt(~dom, return_distances=False, return_indices=True); S = S[n[0], n[1]]; gyv, gxv = np.gradient(gaussian_filter(S, 1.)); E = np.clip(gaussian_filter(E, .5) * 1.6, 0, 1)
    c = [y1 - .5 - P[:, 1] * 1000, P[:, 0] * 1000 - x0 - .5]; at = lambda A, o=1: map_coordinates(A, c, order=o, mode='nearest'); zs, k = at(S, 3), at(E); e = P[:, 2] * 1000 - zs
    k = np.where((np.abs(P[:, 0] * 1000 - (x0 + x1) / 2) < w / 2) & (np.abs(P[:, 1] * 1000 - (y0 + y1) / 2) < h / 2) & (e > -7) & (e < 14), k, 0); Q = P.copy(); Q[:, 2] -= e * k / 1000
    m = np.stack([-at(gxv), at(gyv), np.ones(len(P))], 1); say(f'aplani {(k > .5).sum()} sommets, bosses de {e[k > .5].min():.1f} a {e[k > .5].max():.1f} milliemes'); return Q, m / np.linalg.norm(m, axis=1)[:, None], k


def depth(P, F, gx, gy):
    """Profondeur z de la surface vue de face, aux colonnes gx et lignes gy (-9 : rien)."""
    x, y = np.meshgrid(gx, gy); O = np.stack([x, y, np.full(x.shape, 2.)], -1).reshape(-1, 3).astype('f4'); D = np.zeros_like(O); D[:, 2] = -1
    t = rays(P, F).run(O, D, dists=np.full(len(O), 5., 'f4'), query='DISTANCE').reshape(x.shape); return np.where(t < 4.9, 2 - t, -9.)


def simplify(P, F, att, w, tris):
    z = ctypes.c_size_t; out = np.zeros(F.size, 'u4'); err = np.zeros(1, 'f4'); att = np.ascontiguousarray(att, 'f4')
    c = mo.simplify_with_attributes(out, F.astype('u4').ravel(), P.astype('f4'), att, np.array(w, 'f4'), z(F.size), z(len(P)), z(12), z(4 * att.shape[1]), z(att.shape[1]),
                                    target_index_count=z(tris * 3), target_error=ctypes.c_float(.05), options=ctypes.c_uint(0), result_error=err)
    f = out[:c].reshape(-1, 3).astype(int); u, f = np.unique(f, return_inverse=True); return u, f.reshape(-1, 3), err[0]


def unwrap(q, n, f, face, dens, size):
    """Le visage d'un seul tenant, vu de face et plus fin ; le reste par pieces."""
    at = xatlas.Atlas(); parts = []
    for sel, k in ((face, dens), (~face, 1.)):
        if not sel.any(): continue
        u, g = np.unique(f[sel], return_inverse=True); g = g.reshape(-1, 3); pp = q[u] * k
        if sel is face: pp = np.c_[pp[:, :2], np.zeros(len(pp))]
        at.add_mesh(pp.astype('f4'), g.astype('u4'), None if sel is face else n[u].astype('f4')); parts.append(u)
    co = xatlas.ChartOptions(); co.max_cost = 6.; co.max_iterations = 2; co.normal_deviation_weight = 1.2
    po = xatlas.PackOptions(); po.padding = max(3, size // 400); po.resolution = size; po.bilinear = True; po.create_image = False
    at.generate(co, po); us, fs, src, b = [], [], [], 0
    for i, u in enumerate(parts): vm, ix, uv = at[i]; us.append(uv); fs.append(ix.astype(int) + b); src.append(u[vm]); b += len(vm)
    return np.concatenate(us), np.concatenate(fs), np.concatenate(src), at.chart_count, at.utilization


def spread(img, M):
    from scipy.ndimage import distance_transform_edt
    i = distance_transform_edt(~M, return_distances=False, return_indices=True); return img[i[0], i[1]]


def main(id, dir, size=2048, tris=25000):
    """taille = 0 : ne refait que la peinture, sur la surface deja preparee."""
    H = peinture.HEROS[id]; d = Path(dir); size = int(size); t0 = time.time(); say = lambda *a: print(f'  {time.time() - t0:5.1f}s', *a, flush=True); print(id, flush=True)
    keepf = d / f'{id}-surface.npz'
    if not size: return finish(id, d, H, say, dict(np.load(keepf)))
    rd = lambda k, t, w: np.fromfile(d / f'{id}-{k}.bin', t).reshape(-1, w)
    P0, F0, uv0 = rd('pos', 'f4', 3).astype('f8'), rd('idx', 'u4', 3).astype(np.int64), rd('uv', 'f4', 2).astype('f8')
    P, F, kept, inv = weld(P0, F0); _ok = np.zeros(len(F0), bool); _ok[kept] = True; p = Pts(P); V = H['visage']; zone = V['zone'](p)

    keep = reachable(P, F); F = F[keep]; say(f'{(~keep).sum()} facettes enfermees retirees sur {len(keep)}'); own = len(F); Fk = np.nonzero(_ok)[0][keep]; arm = free = None
    img = np.asarray(Image.open(d / f'{id}-base.png').convert('RGB'), 'f4') / 255; K = len(img)
    cfg = d / f'{id}-reglages.json'; cfg = json.loads(cfg.read_text()) if cfg.exists() else {}
    if cfg.get('hang'): P, F, arm = detach(P, F, cfg['hang'], say); zone = V['zone'](Pts(P))
    if cfg.get('rest'): t = (uv0[F0[Fk]].mean(1)[:, ::-1] * K).astype(int).clip(0, K - 1); P, F, free = release(P, F, oklab(img[t[:, 0], t[:, 1]]), cfg['rest'], say); zone = V['zone'](Pts(P))

    # ---- forme : la meme, sans les rayures ; visage eclaire par une surface plus calme
    P, Nz, flat = flatten(P, F, d, id, say)
    Q, nf = clean_facets(P, F, clamp=np.where(zone, .003, .0022)); N = vertex_normals(Q, F, nf)
    if zone.any():
        calm = relax(Q, F, V.get('calme', 26), relax(zone.astype(float), F, 3) > .3); a = relax(zone.astype(float), F, 10)[:, None] * V.get('doux', .85)
        N = N * (1 - a) + vertex_normals(calm, F) * a
        if Nz is not None: N = N * (1 - flat[:, None]) + Nz * flat[:, None]
        N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
    say('forme : ecart moyen %.5f, max %.4f' % ((e := np.linalg.norm(Q - P, axis=1)).mean(), e.max()))
    ao = relax(occlusion(Q, N, F), F, 2); cav = np.zeros(len(P))
    for it, g in ((3, 1.), (10, .8), (30, .6)): cav += g * ((relax(Q, F, it) - Q) * N).sum(1) / (.0011 * np.sqrt(it))
    say('lumiere')

    # ---- allegement et depliage
    used, f, err = simplify(Q, F, N, [.35] * 3, tris); q3, n3 = Q[used], N[used]
    f, holes = close_holes(q3, f); f, turned, left = unfold(q3, f); say(f'{holes} trous fermes, {turned} eclats redresses, {left} restants')
    fn, _, fc = face_geo(q3, f); face = V['zone'](Pts(fc)) & (fn[:, 2] > V.get('front', .25)) & (n3[f][:, :, 2].min(1) > .05) & in_front(Q, F, fc)
    if face.any():
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1); t = np.tile(np.arange(len(f)), 3); o = np.lexsort(e.T); e, t = e[o], t[o]; s = (e[1:] == e[:-1]).all(1); a, b = t[:-1][s], t[1:][s]; k = face[a] & face[b]
        _, cc = connected_components(coo_matrix((np.ones(k.sum()), (a[k], b[k])), shape=(len(f),) * 2)); face &= cc == np.bincount(cc[face]).argmax()
    cn = corner_normals(q3, f, n3, np.isin(np.arange(len(q3)), f[face]), H.get('pli', 42)); cn = np.concatenate([cn[face], cn[~face]]).reshape(-1, 3)
    uv, fl, src, charts, fill = unwrap(q3, n3, f, face, V.get('dens', 3.2), size)
    _, i, j = np.unique(np.c_[fl.ravel(), np.round(cn * 50)].astype(np.int64), axis=0, return_index=True, return_inverse=True); nv = fl.ravel()[i]; fl = j.reshape(-1, 3).astype(np.int64); uv, src, vn = uv[nv], used[src[nv]], cn[i]
    say(f'{len(f)} triangles, {len(uv)} sommets, {charts} pieces, rempli {fill * 100:.0f} %, ecart {err:.4f}')

    # ---- peinture d'origine, relue sur la surface
    T, B = raster(uv0, F0[Fk], K); M = T >= 0; T, B = T[M], B[M]; Fi = F[:own]
    side = free if free is not None else np.zeros(len(P)); half = lerp((side > .5).astype('f4'), Fi, T, B) > .5; sP, sN = lerp(Q, Fi, T, B), lerp(N, Fi, T, B); sC = np.c_[oklab(img[M]).astype('f4'), lerp(np.c_[ao, cav], Fi, T, B)]; G = Grid(sP, .0016)
    T, B = raster(uv.astype('f8'), fl, size); M = T >= 0; T, B = T[M], B[M]
    X, Nx = lerp(Q[src], fl, T, B), lerp(vn, fl, T, B); Nx /= np.maximum(np.linalg.norm(Nx, axis=1), 1e-6)[:, None]
    fine = np.zeros(len(uv), bool); fine[np.unique(fl[:face.sum()])] = True if face.any() else False; onface = lerp(fine.astype('f4'), fl, T, B) > .5
    step = np.where(onface, .2, .62) * .001 * 2048 / size; C, tot = gather(X, Nx, step * .75, G, sP, sN, sC, .0032); miss = np.nonzero(tot < 1e-6)[0]
    own_ = lerp((side[src] > .5).astype('f4'), fl, T, B)[miss] > .5
    for k in (False, True):   # parties refermees : teintes du bord, chacune de son cote
        m, q = miss[own_ == k], half[::7] == k
        if len(m): g, j = cKDTree(sP[::7][q]).query(X[m], k=24, workers=-1); g = 1 / (g + 1e-4) ** 2; C[m] = (sC[::7][q][j] * g[:, :, None]).sum(1) / g.sum(1)[:, None]
    say(f'{len(X) / 1e6:.1f} M texels, {len(miss)} sans voisin direct')
    D = dict(X=X, N=Nx, C=C, step=step, onface=onface, M=M, Q=Q.astype('f4'), F=F.astype('i4')); np.savez(keepf, **D)
    for k, v in (('nbras', arm), ('nlibre', free)):
        if v is not None: v[src].astype('f4').tofile(d / f'{id}-{k}.bin')
    for k, v in (('npos', Q[src].astype('f4')), ('nnor', vn.astype('f4')), ('nuv', uv.astype('f4')), ('nidx', fl.astype('u4'))): v.tofile(d / f'{id}-{k}.bin')
    finish(id, d, H, say, D)


def finish(id, d, H, say, D):
    M, X = D['M'], D['X']; size = len(M); C = D['C']; P, F = np.fromfile(d / f'{id}-npos.bin', 'f4').reshape(-1, 3), np.fromfile(d / f'{id}-nidx.bin', 'u4').reshape(-1, 3).astype('i4')
    rgb, mask, tag = peinture.paint(dict(id=id, H=H, X=X, N=D['N'], C=C[:, :3], ao=C[:, 3], cav=C[:, 4], step=D['step'], onface=D['onface'], lab=D.get('lab'), dir=d, say=say, skin=Skin(X, D['N'], .0016), depth=lambda gx, gy: depth(P, F, gx, gy)))
    def save(a, nm, r=None):
        I = np.zeros((size, size, a.shape[1]), 'f4'); I[M] = a; im = Image.fromarray((np.clip(spread(I, M), 0, 1) * 255 + .5).astype('u1')); (im if r is None else im.resize((r, r), Image.BOX)).save(d / f'{id}-{nm}.png', compress_level=1)
    part, rough, tone = mask.T; T = np.zeros(M.shape, 'f4'); T[M] = tone; W = M.copy(); W[M] = part > .05
    if W.any(): tone = spread(T, W)[M]
    # luminance : ton d'equipe ; ecart du bleu : rugosite (le format d'image garde la luminance entiere)
    y = .2 + .6 * tone; b = (rough - .5) * .36; save(np.c_[y, y - .1942 * b, y + b], 'masque', size // 2)
    save(np.c_[rgb, 1 - part * .5], 'net'); save(tag, 'etiq', size // 2); say('fini')


if __name__ == '__main__': main(*sys.argv[1:4])
