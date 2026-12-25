"""Peinture de chaque heros, posee sur la texture d'origine : bords francs, ombres et
aretes legeres, dessin des yeux, masque des couleurs d'equipe. Le dessin d'origine
commande toujours ; on ne repeint jamais une matiere d'une couleur unie.
Unites : hauteur 1, regard +z, main gauche +x.

mats, par matiere : src, couleurs de la texture d'origine qui la designent ; ou, endroit
permis ; eq=(part, ton sombre, ton clair), teinte d'equipe (0 : garde ses couleurs) ;
gomme, bavures a effacer ;
rough, finition (de .32 a 1 ; en dessous de .3 : lumiere propre des yeux) ; ton=(clarte,
vivacite, virage en degres), retouche globale. mot : texte ecrit sur un sac (voir etiquette)."""
import numpy as np
from PIL import Image
from teinte import oklab, from_oklab
from surface import *

hx = lambda h: np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255.
step_ = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


class Pts:
    """Coordonnees pour les conditions : p.x, p.ax (|x|), p.y, p.z."""
    def __init__(s, P): s.x, s.y, s.z = P.T; s.ax = np.abs(s.x)


def ell(p, x, y, rx, ry): return ((p.x - x) / rx) ** 2 + ((p.y - y) / ry) ** 2 < 1
def eyes(x, y, rx, ry): return lambda p: ((p.ax - x) / rx) ** 2 + ((p.y - y) / ry) ** 2 < 1


def label(c, C, p):
    """Matiere de chaque texel : teinte la plus proche parmi celles permises, puis accord du voisinage."""
    H, sk, st = c['H'], c['skin'], c['step']; names = list(H['mats']); w = np.array([H.get('light', .5), 1, 1], 'f4'); D = np.full((len(C), len(names)), 9., 'f4'); Cw = C * w
    for k, m in enumerate(names):
        q = H['mats'][m]
        for s in q['src']: D[:, k] = np.minimum(D[:, k], np.linalg.norm(Cw - (oklab(hx(s)) * w).astype('f4'), axis=1) - q.get('bias', 0))
        if q.get('ou') is not None: D[~np.broadcast_to(q['ou'](p), len(C)), k] = 9.
    U = np.exp(-(D - D.min(1, keepdims=True)) / .02)
    U /= U.sum(1, keepdims=True); no = D > 8
    for r, g in ((3., .05), (4., .07), (4., .10)):
        U = sk.shift(U, np.minimum(st * r, .0008), g, 1, C); U[no] = 0; U /= np.maximum(U.sum(1, keepdims=True), 1e-9)
    lb = U.argmax(1)
    # ilots : les petites taches prennent la matiere qui domine autour d'elles
    i = coarse(c['X'], .0016); G = Grid(c['X'][i], .006); on = np.eye(len(names), dtype='f4')
    for _ in range(H.get('calme', 2)):
        V, _t = gather(c['X'][i], c['N'][i], .003, G, c['X'][i], c['N'][i], on[lb[i]], .006); V2, tot = gather(c['X'], c['N'], .0012, G, c['X'][i], c['N'][i], V, .006); V2[no] = 0
        weak = (V2[np.arange(len(lb)), lb] < H.get('tache', .2)) & (V2.max(1) > .5); lb = np.where(weak, V2.argmax(1), lb)
    lb = islands(c, lb, names, i)
    for m, f in H.get('force', []): lb[f(p, lambda *a: np.isin(lb, [names.index(q) for q in a]))] = names.index(m)
    return lb, names


def islands(c, lb, names, i):
    """Une tache isolee plus petite que `ilot` points (cases de 1,6 millieme) prend la matiere qui
    l'entoure ; `petit` abaisse ce seuil pour les matieres faites de petites pieces."""
    from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    H, X = c['H'], c['X']; P = X[i]; T = cKDTree(P); e = T.query_pairs(.0031, output_type='ndarray'); e = e[(c['N'][i][e[:, 0]] * c['N'][i][e[:, 1]]).sum(1) > -.2]; l = lb[i].copy(); big = np.array([H['mats'][m].get('petit', H.get('ilot', 90)) for m in names])
    for _ in range(3):
        k = l[e[:, 0]] == l[e[:, 1]]; _n, cc = connected_components(coo_matrix((np.ones(k.sum()), (e[k, 0], e[k, 1])), shape=(len(P),) * 2)); z = np.bincount(cc); weak = z[cc] < big[l]
        if not weak.any(): break
        q = np.r_[e[~k], e[~k][:, ::-1]]; q = q[weak[q[:, 0]] & ~weak[q[:, 1]]]
        if not len(q): break
        V = np.zeros((_n, len(names))); np.add.at(V, (cc[q[:, 0]], l[q[:, 1]]), 1); w = weak & (V[cc].sum(1) > 0); l[w] = V[cc[w]].argmax(1)
    out = lb.copy(); old = lb[i]
    for q in np.unique(old[l != old]):
        k, t = np.nonzero(old == q)[0], np.nonzero(lb == q)[0]; j = cKDTree(P[k]).query(X[t], workers=-1)[1]; out[t] = l[k[j]]
    return out


def coarse(X, cell):
    k = np.floor(X / cell).astype(np.int64); return np.unique((k[:, 0] * 4099 + k[:, 1]) * 4099 + k[:, 2], return_index=True)[1]


def wide(c, V, r, cell=.0035):
    """Moyenne large (r) d'une valeur sur la surface, calculee sur un nuage reduit."""
    X, N = c['X'], c['N']; i = coarse(X, cell); G = Grid(X[i], r * 1.6); V = V.reshape(len(V), -1)
    a, _ = gather(X[i], N[i], r * .6, G, X[i], N[i], V[i], r * 1.6); G2 = Grid(X[i], cell * 2.2); b, t = gather(X, N, cell * .9, G2, X[i], N[i], a, cell * 2.2)
    b = np.where(t[:, None] > 0, b, V); return b[:, 0] if b.shape[1] == 1 else b


def regarnir(I, W):
    """Remplit ce qui manque (W nul) depuis son bord : moyennes emboitees, puis lissage."""
    from scipy.ndimage import gaussian_filter, zoom
    lv = [(I * W[..., None], W.astype('f4'))]
    while min(lv[-1][1].shape) > 3:
        a, w = (np.pad(v, [(0, v.shape[0] % 2), (0, v.shape[1] % 2)] + [(0, 0)] * (v.ndim - 2)) for v in lv[-1]); b = a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]; t = w[::2, ::2] + w[1::2, ::2] + w[::2, 1::2] + w[1::2, 1::2]
        k = np.minimum(t, 1) / np.maximum(t, 1e-6); lv.append((b * k[..., None], t * k))
    a, w = lv[-1]; out = a / np.maximum(w, 1e-6)[..., None]; out[w < 1e-6] = (a.sum((0, 1)) / max(w.sum(), 1e-6))
    for a, w in lv[-2::-1]:
        up = np.repeat(np.repeat(out, 2, 0), 2, 1)[:a.shape[0], :a.shape[1]]; up = gaussian_filter(up, (1, 1, 0)); out = a + up * (1 - w)[..., None]
    hole = W < 1
    for r in (9, 6, 4, 2.5, 1.5):
        g = gaussian_filter(out, (r, r, 0), mode='nearest'); out[hole] = g[hole]
    return out


def connected(Z, seeds, step):
    """Surface vue de face d'un seul tenant depuis des cases de depart, sans saut de profondeur."""
    sh = lambda A, d, q: np.roll(A, q, d); R = np.zeros(Z.shape, bool)
    for v, u in seeds: v, u = int(v), int(u); R[v, u] = Z[v, u] > -8
    while True:
        n = R.sum()
        for d, q in AROUND: R |= sh(R, d, q) & (np.abs(Z - sh(Z, d, q)) < step) & (Z > -8)
        if R.sum() == n: return R


AROUND = [(0, 1), (0, -1), (1, 1), (1, -1)]


def matte(c, C, part):
    """Part d'equipe au bord d'une matiere : dosee selon le melange des deux couleurs voisines."""
    sk, st = c['skin'], c['step']; soft = sk.shift(part[:, None], np.minimum(st * 1.2, .0005), 9., 1)[:, 0]; r = np.minimum(st * 3.2, .0009); z = np.zeros((len(C), 1), 'f4'); hi = (part > .5).astype('f4')[:, None]
    A = sk.shift(np.c_[C * hi, hi, C * (1 - hi), 1 - hi, part[:, None] * hi, part[:, None] * (1 - hi)], r, 9., 1, z); a, b = A[:, 3:4], A[:, 7:8]; m = (a[:, 0] > .06) & (b[:, 0] > .06)
    c1, c0 = A[:, :3] / np.maximum(a, 1e-4), A[:, 4:7] / np.maximum(b, 1e-4); d = c1 - c0; q = (d * d).sum(1); m &= q > .004; t = np.clip(((C - c0) * d).sum(1) / np.maximum(q, 1e-6), 0, 1); t = np.clip((t - .12) / .76, 0, 1)
    p1, p0 = A[:, 8] / np.maximum(a[:, 0], 1e-4), A[:, 9] / np.maximum(b[:, 0], 1e-4); return np.where(m, p0 + (p1 - p0) * t, soft)


class Visage:
    """Retouches de visages.mjs. Elles ne touchent que la surface du visage vue de face :
    on part des points `vu` et on s'arrete aux sauts de profondeur (meche, sourcil en relief)."""
    CELL = .0002

    def __init__(s, c):
        import json; from scipy.spatial import cKDTree
        f = c['dir'] / f"{c['id']}-visage.json"; s.i = np.zeros(0, int); X, N = c['X'], c['N']
        if not f.exists(): return
        J = json.loads(f.read_text()); s.clair = J.get('clair', 0); s.x0, y0, x1, s.y1 = np.array(J['box']) / 1000; e = s.CELL; s.dir, s.id, s.X = c['dir'], c['id'], X; s.W, s.H = int(round((x1 - s.x0) / e)), int(round((s.y1 - y0) / e))
        Z = c['depth'](s.x0 + e * (np.arange(s.W) + .5), s.y1 - e * (np.arange(s.H) + .5)); cell = lambda P: (np.clip((s.y1 - P[:, 1]) / e, 0, s.H - 1).astype(int), np.clip((P[:, 0] - s.x0) / e, 0, s.W - 1).astype(int)); seeds = np.array(J['vu']) / 1000
        box = (X[:, 0] > s.x0) & (X[:, 0] < x1) & (X[:, 1] > y0) & (X[:, 1] < s.y1); i = np.nonzero(box & (N[:, 2] > .04))[0]; v, u = cell(X[i]); q = X[i, 2] - Z[v, u]; near = np.abs(q) < .0004 + .0003 / np.maximum(N[i, 2], .1)
        def pick(R):
            for d, w in AROUND: R = R | (np.roll(R, w, d) & (np.abs(Z - np.roll(Z, w, d)) < .001))
            a = i[near & R[v, u]]; b = i[~near & (q < 0)]; t = a[::3]
            if not len(t): return a
            # la meme peau, cachee de face mais visible de cote (derriere une meche)
            g, j = cKDTree(X[t]).query(X[b], distance_upper_bound=.0035, workers=-1); ok = g < .0035; ok[ok] = (N[b[ok]] * N[t[j[ok]]]).sum(1) > .3; return np.r_[a, b[ok]]
        s.i = pick(connected(Z, zip(*cell(seeds)), .0009)); s.eye = s.i
        if s.has('champ'): K = s.image('champ', 'L', 1)[..., 0] > .5; m = K[cell(seeds)]; s.eye = pick(connected(np.where(K, Z, -9.), zip(*cell(seeds[m])), .0009))
        # dessous d'une arcade : cache de face, ou vu par la tranche
        k = np.nonzero(box & (N[:, 2] > -.75))[0]; v, u = cell(X[k]); q = Z[v, u] - X[k, 2]; s.under = k[(Z[v, u] > -8) & (q < .024) & ((q > .0012) | (N[k, 2] < .3))]

    def has(s, name): return (s.dir / f'{s.id}-{name}.png').exists()

    def uv(s, k): return np.stack([(s.y1 - s.X[k, 1]) / s.CELL, (s.X[k, 0] - s.x0) / s.CELL])

    def at(s, I, k):
        from scipy.ndimage import map_coordinates
        r = I.shape[0] / s.H; c = s.uv(k) * r - .5; return np.stack([map_coordinates(I[..., j], c, order=1, mode='nearest') for j in range(I.shape[2])], 1)

    def image(s, name, mode, px):
        """Image du dessin, px points par case."""
        im = Image.open(s.dir / f'{s.id}-{name}.png').convert(mode).resize((int(s.W * px), int(s.H * px)), Image.BOX); a = np.asarray(im, 'f4') / 255; return a if a.ndim == 3 else a[..., None]

    def efface(s, C):
        """Couleurs (oklab) sans les bavures : zones effacees, regarnies depuis leur bord."""
        if not len(s.i): return C
        E = s.image('efface', 'L', .4)[..., 0]
        if E.max() < .1: return C
        h, w = E.shape; v, u = np.clip(s.uv(s.i) * h / s.H, 0, [[h - 1], [w - 1]]).astype(int); k = v * w + u; n = np.bincount(k, minlength=E.size); I = np.stack([np.bincount(k, C[s.i, j], E.size) for j in range(3)], 1) / np.maximum(n, 1)[:, None]
        m = (n.reshape(h, w) > 0) & (E < .02)
        if s.clair: m &= I[:, 0].reshape(h, w) > s.clair; E = E * s.image('champ', 'L', .4)[..., 0]              # monture de lunettes : ni effacee, ni prise pour de la peau
        I = regarnir(I.reshape(h, w, 3).astype('f4'), m.astype('f4')); a = s.at(E[..., None], s.i); C = C.copy(); C[s.i] = C[s.i] * (1 - a) + s.at(I, s.i) * a; return C

    def pose(s, rgb, mask):
        """Dessin des yeux, de la bouche et des sourcils, avec sa part de couleur d'equipe."""
        if not len(s.i): return rgb, mask
        rgb, mask = rgb.copy(), mask.copy()
        for k, art, team in ((s.under, 'cache', 'cachem'), (s.eye, 'visage', 'regard')):
            if not s.has(art) or not len(k): continue
            V, Q = s.at(s.image(art, 'RGBa', 1.2), k), s.at(s.image(team, 'RGBa', 1.2), k); a = V[:, 3:]; m = mask[k]; rgb[k] = rgb[k] * (1 - a) + V[:, :3]
            mask[k] = np.c_[m[:, :1] * (1 - a) + Q[:, :1], m[:, 1:2] * (1 - a) + (.3 if art == 'visage' else .9) * a - .3 * Q[:, 1:2], m[:, 2:] * (1 - a) + Q[:, 2:3]]
        return rgb, mask


def gommer(c, C, spots):
    """Bavures du corps : dans chaque boule (x, y, z, rayon, en milliemes) la couleur revient a celle
    qui domine autour. `spots` peut donner une etendue (rx, ry, rz) a la place du rayon."""
    X, N = c['X'], c['N']; C = C.copy()
    for x, y, z, r in spots:
        e = np.linalg.norm((X - np.array([x, y, z]) / 1000) / (np.array(r) / 1000), axis=1); i = np.nonzero(e < 1.7)[0]; k = i[e[i] < 1.12]; ring = i[(e[i] > 1.05)]
        if not len(k) or len(ring) < 20: continue
        ring = ring[::max(1, len(ring) // 6000)]; med = np.median(C[ring], 0); ring = ring[np.linalg.norm(C[ring] - med, axis=1) < .075]; R = float(np.max(r)) / 1000
        for q in np.array_split(k, len(k) // 1500 + 1):
            d = ((X[q][:, None] - X[ring][None]) ** 2).sum(2); w = np.exp(-d / (2 * (R * .55) ** 2)) * np.clip((N[q] @ N[ring].T), .02, 1); a = np.clip((1.12 - e[q]) / .3, 0, 1)[:, None]; C[q] = C[q] * (1 - a) + (w @ C[ring]) / w.sum(1)[:, None] * a
    return C


LETTRES = dict(L=[[(0, 1), (0, 0), (1, 0)]], U=[[(0, 1), (0, 0), (1, 0), (1, 1)]], X=[[(0, 1), (1, 0)], [(0, 0), (1, 1)]], E=[[(1, 1), (0, 1), (0, 0), (1, 0)], [(0, .5), (.85, .5)]],
               R=[[(0, 0), (0, 1), (1, 1), (1, .48), (0, .48)], [(.42, .48), (1, 0)]], I=[[(0, 0), (0, 1)]], A=[[(0, 0), (0, 1), (1, 1), (1, 0)], [(0, .42), (1, .42)]])


def etiquette(c, C, E):
    """Mot ecrit sur le flanc gauche (le sac de SCRAB portait des signes illisibles). E : mot, cadre
    [u0, v0, u1, v1] du mot et marge a effacer (milliemes, u = -z, v = y), pente, couleur."""
    from PIL import ImageDraw; from scipy.ndimage import map_coordinates, gaussian_filter
    X, N = c['X'] * 1000, c['N']; u0, v0, u1, v1 = E['cadre']; m = E['marge']; u, v = -X[:, 2], X[:, 1] - E['pente'] * (-X[:, 2] - (u0 + u1) / 2); k = np.nonzero((N[:, 0] > .3) & (u > u0 - m) & (u < u1 + m) & (v > v0 - m) & (v < v1 + m))[0]; k = k[X[k, 0] > np.percentile(X[k, 0], 99) - 30]
    g = 2.5; w, h = int((u1 - u0 + 2 * m) * g), int((v1 - v0 + 2 * m) * g); pu, pv = (u[k] - u0 + m) * g - .5, (v1 + m - v[k]) * g - .5; q = np.clip(np.round(pv), 0, h - 1).astype(int) * w + np.clip(np.round(pu), 0, w - 1).astype(int); L = C[k, 0]
    ink = L > np.median(L) + .09; n = np.bincount(q, minlength=w * h); A = np.stack([np.bincount(q, C[k, j], w * h) for j in range(3)], 1) / np.maximum(n, 1)[:, None]; bad = gaussian_filter((np.bincount(q, ink, w * h) > 0).reshape(h, w).astype('f4'), 1.2) > .06
    fond = regarnir(A.reshape(h, w, 3).astype('f4'), ((n.reshape(h, w) > 0) & ~bad).astype('f4')); new = np.stack([map_coordinates(fond[..., j], [pv, pu], order=1, mode='nearest') for j in range(3)], 1); s = 24; im = Image.new('L', (int((u1 - u0 + 2 * m) * s), int((v1 - v0 + 2 * m) * s))); d = ImageDraw.Draw(im); e = E['trait']; H = v1 - v0 - e
    big = [.0 if a == 'I' else 1. for a in E['mot']]; gap = E['jeu']; f = (u1 - u0 - gap * (len(big) - 1) - e * len(big)) / sum(big); x = u0 + e / 2
    for a, b in zip(E['mot'], big):
        for t in LETTRES[a]:
            P = [((x + px * f * b - u0 + m) * s, (v1 + m - (v0 + e / 2 + py * H)) * s) for px, py in t]; d.line(P, fill=255, width=int(e * s))
            for px, py in P: d.rectangle([px - e * s / 2, py - e * s / 2, px + e * s / 2, py + e * s / 2], fill=255)
        x += f * b + e + gap
    I = gaussian_filter(np.asarray(im, 'f4') / 255, .28 * s); a = map_coordinates(I, [(v1 + m - v[k]) * s, (u[k] - u0 + m) * s], order=1)[:, None]; rim = np.minimum(np.minimum(u[k] - u0 + m, u1 + m - u[k]), np.minimum(v[k] - v0 + m, v1 + m - v[k])); z = np.clip(rim / 1.5, 0, 1)[:, None]
    C = C.copy(); C[k] = C[k] * (1 - z) + new * z; C[k] = C[k] * (1 - a) + oklab(hx(E['teinte'])) * a; return C


def taches(X, C, pas, tons, graine=4):
    """Camouflage : plaques anguleuses de `pas` ; tons = [(part des plaques, clarte, (a, b))]."""
    from scipy.spatial import cKDTree
    r = np.random.default_rng(graine); lo, hi = X.min(0) - pas, X.max(0) + pas; n = int(np.prod((hi - lo) / pas)); e = np.array([1, .62, 1]); G = r.uniform(lo, hi, (n, 3)); u = r.random(n)[cKDTree(G * e).query(X * e, workers=-1)[1]]; C = C.copy(); s = 0
    for part, dl, ab in tons: k = (u >= s) & (u < s + part); C[k] += np.array([dl, *ab]); s += part
    return C


def paint(c):
    H, X, N, sk, st, say = c['H'], c['X'], c['N'], c['skin'], c['step'], c['say']; p = Pts(X); p.n = N; n = len(X); p.lab = c['lab'] if c.get('lab') is not None else np.zeros(n)
    # 1. bavures du visage effacees, puis bords francs : chaque texel glisse vers la couleur voisine dominante
    face = Visage(c); raw = gommer(c, face.efface(c['C']), H.get('gomme', [])); raw = etiquette(c, raw, H['mot']) if 'mot' in H else raw; say(f'visage : {len(face.i)} points')
    C = sk.shift(raw, np.minimum(st * 2.1, .0007), .045, 2); C = np.where(c['onface'][:, None], raw * .5 + C * .5, C); say('bords')
    lb, names = label(c, C, p); mats = [H['mats'][m] for m in names]; get = lambda k, d: np.array([m.get(k, d) for m in mats], 'f4')[lb]
    say('matieres : ' + ', '.join(f'{m} {k / n * 100:.1f}' for m, k in zip(names, np.bincount(lb, minlength=len(names)))))

    # 2. relief peint : un peu plus de contraste, creux colores, aretes eclairees
    base = wide(c, C[:, 0], .012); k = get('relief', 1.); C[:, 0] += (C[:, 0] - base) * .22 * k * ~c['onface']
    a, v = np.clip(c['ao'] * 1.5 - .12, 0, 1) * k, c['cav']; calm = 1 - .75 * c['onface']
    dark = a * .13 + np.clip(v - .25, 0, 1.2) * .075 * k * calm; lite = np.clip(-v - .25, 0, 1.4) * .05 * k * calm
    C[:, 0] = np.clip(C[:, 0] * (1 - dark) + lite * (.35 + .65 * C[:, 0]), 0, 1); C[:, 1:] *= (1 + dark * .35 - lite * .4)[:, None]
    t = get('ton', (0, 1, 0)).reshape(n, 3); w = np.deg2rad(t[:, 2]); C[:, 0] += t[:, 0]; C[:, 1:] = np.c_[C[:, 1] * np.cos(w) - C[:, 2] * np.sin(w), C[:, 1] * np.sin(w) + C[:, 2] * np.cos(w)] * t[:, 1:2]
    for q, m in enumerate(mats):                                              # ecart : contraste autour du ton median ; nuance : teinte ajoutee (oklab)
        if 'ecart' in m and (j := lb == q).any(): C[j, 0] = (C[j, 0] - np.median(C[j, 0])) * m['ecart'] + np.median(C[j, 0])
    for q, m in enumerate(mats):
        if 'taches' in m and (j := np.nonzero(lb == q)[0]).size: C[j] = taches(X[j], C[j], **m['taches'])
    C[:, 1:] += get('nuance', (0, 0)).reshape(n, 2)
    rough = get('rough', .85); eq = get('eq', (0, 0, 1)).reshape(n, 3)

    # 3. ton d'equipe : la clarte peinte de chaque matiere, etalee entre ses deux tons
    tone = np.zeros(n, 'f4')
    for q in range(len(names)):
        j = lb == q
        if j.any() and mats[q].get('eq'): lo, hi = np.percentile(C[j, 0], (4, 96)); tone[j] = np.clip((C[j, 0] - lo) / max(hi - lo, .06), -.15, 1.15) * (mats[q]['eq'][2] - mats[q]['eq'][1]) + mats[q]['eq'][1]
    part = matte(c, C, eq[:, 0])
    rgb = np.clip(from_oklab(C), 0, 1).astype('f4'); rgb, mask = face.pose(rgb, np.c_[part, np.clip(rough, .32, 1), np.clip(tone, 0, 1)].astype('f4'))
    pal = np.array([hx(h) for h in ('e6194b', '3cb44b', 'ffe119', '4363d8', 'f58231', '911eb4', '46f0f0', 'f032e6', 'bcf60c', 'fabebe', '008080', 'e6beff')], 'f4'); tag = pal[lb % 12] * (.45 + .55 * C[:, :1])
    return rgb, mask, tag


# CAZOU : la manche, sous la pelerine
manche = lambda p: ((p.ax > .1) & (p.y > .585) & (p.y < .665) & (np.abs(p.z) < .046)) | ((p.ax > .145) & (p.ax < .195) & (p.y > .55))
HEROS = {
    'braut': dict(
        mats=dict(
            poil=dict(src=['8f4422', '863d1c', '9d5636', '6f323b', '5f2a14'], eq=(1, .16, .8), rough=.95, relief=1.5, ton=(.055, 1.28, 3)),
            creme=dict(petit=30, src=['f9d9c2', 'edc8b2', 'e3b190'], ou=lambda p: ~((p.y > .5) & (p.y < .76) & (p.ax < .13)), rough=.85),
            gilet=dict(src=['671d9a', '7720af', '5d1c88', '8a2cc4'], ou=lambda p: (p.y > .47) & (p.y < .79) & (p.ax < .15), eq=(1, .04, .44), rough=.8, relief=1.6),
            sangle=dict(src=['351f5a', '431f69'], ou=lambda p: (p.y > .47) & (p.y < .79) & (p.ax < .15), eq=(1, 0, .2), rough=.75, relief=1.3),
            boucle=dict(petit=8, src=['cfd8e0', 'aab4c2', '8d97aa'], ou=lambda p: (p.y > .62) & (p.y < .76) & (p.ax < .12), rough=.4)),
        gomme=[(9, 828, 134, (5, 6, 9))],
        visage=dict(zone=lambda p: (p.y > .735) & (p.y < .862) & (p.ax < .078) & (p.z > .045), front=.25)),
    'vini': dict(
        mats=dict(
            cheveux=dict(src=['ee7695', 'fbb4d8', 'ba4d64', 'f694bc', '903a55'], ou=lambda p: (p.y > .745) & ~((p.ax < .05) & (p.z > .05) & (p.y < .86)), eq=(1, .3, .98), rough=.72, relief=1.2),
            peau=dict(src=['db8c71', 'f0b394', 'b36660', 'f7cdb4'], ou=lambda p: ((p.ax > .1) & (p.y > .6) & (p.y < .76)) | ((p.y < .43) & (p.ax > .03)) | ((p.y > .69) & (p.y < .9) & (p.z > -.03) & (p.ax < .075)) | ((p.y > .6) & (p.y < .8) & (p.z < 0) & (p.ax < .08)), rough=.85, relief=.6),
            robe=dict(src=['f694bc', 'cb6999', 'aa4c79', 'fbb4d8', 'ba4d64', '903a55'], ou=lambda p: (p.y < .765) & (p.y > .15), eq=(1, .28, .95), rough=.8),
            soulier=dict(src=['f694bc', 'cb6999', 'aa4c79', '703061', 'ba4d64'], ou=lambda p: p.y < .15, eq=(1, .2, .82), rough=.55),
            blanc=dict(petit=8, src=['fbd9e9', 'bf8ea2', 'e5c3d4', 'e8d8ec', 'd8c0dc'], ou=lambda p: (p.y > .33) & (p.y < .76) & (p.z > -.02), rough=.85),
            corset=dict(src=['84556f', '703061', '6a3560', '5a2a78', '7a3a8c'], ou=lambda p: (p.y > .5) & (p.y < .77) & (p.ax < .1), eq=(1, .06, .5), rough=.7),
            or_=dict(petit=8, src=['f8d7b1', 'eec58a', 'd9a05c', 'f8e08c'], ou=lambda p: ((p.y < .775) | ((p.y < .825) & (p.ax > .05))) & ~((p.y > .66) & (p.ax > .1) & (p.ax < .24)), rough=.4)),
        visage=dict(zone=lambda p: (p.y > .768) & (p.y < .905) & (p.ax < .07) & (p.z > .035), front=.2)),
    'abyss': dict(
        mats=dict(
            peau=dict(src=['9d99ec', '7670ce', '4f45a2'], ou=lambda p: ((p.y > .53) & (p.ax < .1) & (p.z > .0)) | ((p.ax > .165) & (p.y > .55)) | ((p.x < 0) & (p.y < .33)) | (p.y > .89), eq=(.94, .42, .97), rough=.85, relief=.9),
            bande=dict(src=['3b267c', '261756', '151037', '4a2a9a', '5a3f98', '6b4fa6', '7d62b4', '8a6a9c'], ou=lambda p: (p.x < -.02) & (p.y < .2), eq=(1, .04, .6), rough=.9),
            cheveux=dict(src=['245698', '357fc1', '152d63', '1f6fae'], ou=lambda p: p.y > .4, eq=(1, .16, .8), rough=.8, relief=1.2),
            manteau=dict(src=['3b267c', '261756', '151037', '4a2a9a'], ou=lambda p: ~((p.x < -.02) & (p.y < .2)), eq=(1, .02, .38), rough=.9, relief=1.2),
            or_=dict(petit=8, src=['9f6d7d', 'cc9692', 'e7b9a0', 'b58595', '8c6080', 'c98a62', 'a8673f'], bias=.012, ou=lambda p: ~((p.x > .03) & (p.y < .32) & (p.y > .2)) & ~((p.x < 0) & (p.y < .107)), rough=.45),
            gemme=dict(petit=8, src=['8646e8', '5823ba', 'a46cf0'], ou=lambda p: ~((p.y > .25) & (p.y < .45) & (p.ax < .06) & (p.z > 0)) | (np.abs(p.x) / .017 + np.abs(p.y - .352) / .036 < 1) | (np.abs(p.ax - .019) / .012 + np.abs(p.y - .34) / .02 < 1), eq=(1, .5, 1), rough=.34),
            etoffe=dict(petit=8, src=['c9a7c4', 'b898bc', 'd8bcd4'], ou=lambda p: (p.y > .25) & (p.y < .53) & (p.z > 0) & (p.ax < .13), eq=(.55, .8, 1), rough=.85),
            bois=dict(petit=8, src=['6c4152', '3f2748', '8a5560', '7a4632'], ou=lambda p: (p.x > .03) & (p.y < .33), rough=.85)),
        gomme=[(0, 400, 145, (7, 14, 8)), (23, 357, 150, (6, 7, 8))],
        visage=dict(zone=lambda p: (p.y > .77) & (p.y < .853) & (p.ax < .052) & (p.z > .05), front=.2, dens=4.2)),
    'xixz': dict(
        mats=dict(
            combi=dict(src=['15121f', '221c30', '352d46', '483e5e'], rough=.88, relief=1.3),
            blanc=dict(petit=8, src=['eadbf9', 'e2d4f4', 'c4b4e4', 'a898cc'], ou=lambda p: ((p.y > .79) & (p.ax < .075) & (p.z > -.01)) | ((p.y > .61) & (p.y < .797) & (p.ax < .14) & (p.z > .0)) | ((p.ax > .2) & (p.y > .6) & (p.y < .775)) | ((p.ax > .24) & (p.y > .6)) | (p.y < .118), eq=(.45, .84, 1), rough=.45),
            violet=dict(src=['5622b1', '9a4ef6', '732ce0', '3c178a', 'b66ef8', 'ce8ffb'], eq=(1, .16, .92), rough=.42)),
        light=.3, visage=dict(zone=lambda p: (p.y > .797) & (p.y < .962) & (p.ax < .068) & (p.z > .02), front=.12, dens=2.6)),
    'jay': dict(
        mats=dict(
            feuille=dict(src=['69733e', '798443', '8e9a4f', 'a6b160', 'bdc87b', '818c63', 'a4ac81', '49512e', '586136', '3b4126'], ou=lambda p: ~(ell(p, -.002, .752, .1, .092) & (p.z > .03)), eq=(1, .12, .86), rough=.8, relief=1.2, ton=(.045, 1.6, 14)),
            ecorce=dict(src=['3e3330', '635549', '89786b', 'a08c74', '2a2220'], rough=.92, relief=1.2, ou=lambda p: (p.y > .16) & (((p.ax > .1) & (p.y < .655)) | (p.y < .42) | (ell(p, -.002, .752, .112, .104) & (p.z > .0)))),
            oeil=dict(src=['5719a6', '7d2ee0', 'd8d0e4', '9a4cf0', 'f0ecf4', '100818'], ou=lambda p: ell(p, -.001, .748, .056, .05) & (p.z > .03), rough=.34, relief=.4)),
        visage=dict(zone=lambda p: ell(p, -.001, .748, .085, .082) & (p.z > .03), front=.2, dens=2.6)),
    'ad': dict(
        mats=dict(
            robe=dict(src=['fcf18d', 'f4d76d', 'caaa54', '85642d'], ou=lambda p: (p.y > .37) & (p.y < .79) & ~((p.y > .737) & (p.ax > .042) & (p.ax < .09) & (p.z > -.02)), eq=(1, .46, 1), rough=.88),
            cheveux=dict(src=['57332a', '794b43', 'a36a5c', 'be908d', '2e1d1d', '3f2d32'], ou=lambda p: (p.y > .765) | ((p.y > .732) & (p.ax > .042) & (p.ax < .09)), rough=.75),
            peau=dict(src=['f2ab93', 'fce0d0', 'd78169'], ou=lambda p: ((p.ax > .24) & (p.y > .6)) | (p.y > .74), rough=.85, relief=.6),
            collant=dict(src=['2e1d1d', '3f2d32', '57332a', '794b43'], ou=lambda p: (p.y > .12) & (p.y < .46), rough=.85),
            botte=dict(src=['3f2d32', '57454d', '7c6c75', '2e1d1d'], ou=lambda p: p.y < .118, rough=.6),
            coiffe=dict(petit=8, src=['ffffff', 'e9e4ec', 'ccacaf', 'b8b4c4', 'd0342c', 'e03030', 'b01818'], ou=lambda p: (p.y > .925) & (p.z > -.03), rough=.8),
            etui=dict(petit=8, src=['2e1d1d', '3f2d32', '57454d'], ou=lambda p: (p.y > .44) & (p.y < .66) & (p.x < -.05) & (p.x > -.18), rough=.6),
            verre=dict(petit=8, src=['ccacaf', 'e8dcdc', 'b9a4a8', 'c0342c', 'b02a2a', 'd05048'], ou=lambda p: (p.y > .5) & (p.y < .66) & (p.x < -.07) & (p.x > -.16), rough=.34)),
        visage=dict(zone=lambda p: (p.y > .776) & (p.y < .925) & (p.ax < .066) & (p.z > .03), front=.2)),
    'cazou': dict(
        mats=dict(
            manteau=dict(src=['3a256b', '2b1a53', '4c3282', '6945a6', '7a58b4'], ou=lambda p: (~((p.y > .53) & (p.y < .588) & (p.ax < .115)) | ell(p, .033, .552, .022, .022)) & ~manche(p), eq=(1, .06, .66), rough=.92, relief=1.2),
            lisere=dict(petit=8, src=['c3a6e2', 'b79fd6', 'a88cc8', '9a80c0', 'd8cce6'], bias=.02, ou=lambda p: ~((p.y > .86) & (p.z < .06)) & (p.y > .055) & ~manche(p) & ~((p.y > .53) & (p.ax > .145)) & ~((p.y > .345) & (p.y < .54) & (p.z > .05) & (p.ax < .095)) & ~((p.y > .53) & (p.y < .588)) & ~ell(p, .042, .73, .032, .034), eq=(.95, .62, .98), rough=.85),
            noir=dict(src=['1a122a', '0f091a', '2d233f', '3a3050'], ou=lambda p: ~manche(p), rough=.92),
            blanc=dict(petit=8, src=['c8bfce', 'b1a2be', 'e4deea'], ou=lambda p: (p.y < .055) | ((p.y > .335) & (p.y < .54) & (p.z > .05) & (p.ax < .1)) | ell(p, .033, .552, .036, .036) | ell(p, .042, .73, .032, .034) | manche(p) | ((p.ax > .19) & (p.ax < .215) & (p.y > .55)), rough=.85)),
        gomme=[(133, 405, 38, (30, 12, 22)), (-133, 405, 38, (30, 12, 22))],
        visage=dict(zone=lambda p: (p.y > .782) & (p.y < .9) & (p.ax < .062) & (p.z > .02), front=.12)),
    'prince': dict(
        mats=dict(
            veste=dict(src=['2f145c', '401d78', '1e0c3a', '683da2', '986ec7'], ou=lambda p: p.y > .077 + .25 * p.z, eq=(1, .05, .62), rough=.72, relief=1.2, ton=(.03, 1.25, 0)),
            cheveux=dict(src=['100d14', '28222d', '484254', '6e647a'], ou=lambda p: (p.y > .56) & (p.ax < .16) & ((p.y > .775) | (p.z < 0) | (p.ax > .05)), rough=.62, relief=1.2),
            visage=dict(src=['ab8b66', 'd2b388', '82664b', 'c9ae94', 'e9cdb4'], ou=lambda p: (p.y > .765) & (p.ax < .075), rough=.85, relief=.7),
            main=dict(src=['59402c', 'ab8b66', '82664b', 'd2b388'], ou=lambda p: p.ax > .33, rough=.85, relief=.8),
            blanc=dict(petit=8, src=['9d8ea6', 'cdc0d2', 'e6deea'], ou=lambda p: ((p.y < .545) & (p.ax > .05)) | ((p.ax > .3) & (p.ax < .42)) | ((p.y > .62) & (p.y < .72) & (p.z > .04) & (p.x > .02)), rough=.7),
            semelle=dict(src=['9d8ea6', 'cdc0d2', '6e647a', '484254'], ou=lambda p: p.y < .032, rough=.7),
            soulier=dict(src=['28222d', '2f145c', '1e0c3a', '484254', '401d78', '683da2', '986ec7'], ou=lambda p: (p.y < .1) & (p.y > .02), eq=(1, .02, .5), rough=.55, ton=(.03, 1.25, 0)),
            ceinture=dict(petit=8, src=['100d14', '28222d'], ou=lambda p: (p.y > .52) & (p.y < .565) & (p.ax < .1), rough=.5),
            zip=dict(petit=8, src=['c9a45c', 'a9772c', 'e0c07c'], ou=lambda p: (p.y > .55) & (p.y < .77) & (p.ax < .012) & (p.z > 0), rough=.38),
            clou=dict(petit=8, src=['b8acc0', 'cdc0d2', '9d8ea6', 'c8b088'], ou=lambda p: (p.y > .66) & (p.y < .8) & (p.ax > .03) & (p.ax < .17) & (p.z > -.03), rough=.34)),
        visage=dict(zone=lambda p: (p.y > .785) & (p.y < .912) & (p.ax < .056) & (p.z > .02), front=.2)),
    'scrab': dict(
        mats=dict(
            peau=dict(src=['f9e338', 'f2c410', 'dc9d09', 'fbf67f'], ou=lambda p: p.y < .71, eq=(1, .4, 1), rough=.75, relief=.9),
            cheveux=dict(src=['f9e338', 'f2c410', 'fbf67f', 'dc9d09'], ou=lambda p: (p.y > .7) & (p.y < .9), eq=(1, .42, 1), rough=.7),
            visage=dict(src=['ad7007', '5d3b14', 'c98a10'], bias=.02, ou=lambda p: (p.y > .7) & (p.y < .86) & (p.z > -.01) & (p.ax < .07), eq=(1, .24, .72), rough=.85, relief=.6),
            bleu=dict(src=['2c2a5f', '171738', '423f79', '29274a', '0f0d20'], eq=(1, 0, .24), rough=.92, relief=1.2),
            logo=dict(petit=8, src=['3f66c8', '4a78e6', '5b86e8'], ou=lambda p: (p.y > .5) & (p.y < .69) & (p.ax < .09) & (p.z > 0), eq=(1, .26, .62), rough=.85),
            blanc=dict(petit=8, src=['cfc9e8', 'b5aeda', 'e6e1f3', '908bc0'], eq=(.3, .86, 1), rough=.88)),
        mot=dict(mot='LUXERIA', cadre=(-46, 512.6, 38, 522.6), marge=5, pente=-.036, trait=2.3, jeu=2.5, teinte='dcd8ee'),
        visage=dict(zone=lambda p: (p.y > .712) & (p.y < .852) & (p.ax < .068) & (p.z > .02), front=.15)),
    'koga': dict(
        mats=dict(
            maillot=dict(src=['eaca64', 'd0ab47', 'ad862f', '8c621d'], ou=lambda p: (p.y > .47) & (p.y < .8) & (p.ax < .245), eq=(1, .4, .92), rough=.92, relief=1.2),
            peau=dict(src=['603714', 'b77740', '402509', '221106', '8c5a30'], ou=lambda p: ((p.ax > .18) & (p.y > .6)) | ((p.y > .765) & (p.ax < .066)), rough=.8, relief=.7),
            or_=dict(petit=8, src=['402509', '8c621d', 'ad862f', 'eaca64', 'd0ab47'], bias=.03, ou=lambda p: (p.x < -.262) & (p.y > .6), rough=.38),
            pantalon=dict(src=['4d4b51', '373539', '6a6870'], ou=lambda p: (p.y > .03) & (p.y < .52), rough=.94, relief=1.5),
            soulier=dict(src=['201f20', '090907', '141414'], ou=lambda p: p.y < .11, rough=.6),
            pasteque=dict(src=['97b65f', '748f5a', '465f26', '232e02', 'b8d070'], ou=lambda p: p.y > .812, eq=(1, .06, .74), rough=.55, relief=.9),
            ecorce=dict(src=['e8dcae', 'd8cc98', 'f4ecc8', 'c8b880'], ou=lambda p: (p.y > .8) & (p.z > .072), rough=.8),
            chair=dict(src=['c01010', '901010', 'd83020', '6a0a08'], ou=lambda p: (p.y > .8), rough=.6),
            cheveux=dict(src=['090907', '101012'], ou=lambda p: (p.y > .8) & (p.ax < .05) & (p.z < .12), rough=.8)),
        gomme=[(29, 599, -70, (27, 17, 45)), (-30, 582, -70, (17, 15, 45))],
        visage=dict(zone=lambda p: (p.y > .797) & (p.y < .936) & (p.ax < .05) & (p.z > .03), front=.15)),
}
