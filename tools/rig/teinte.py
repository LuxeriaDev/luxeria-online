"""Couleurs d'un heros : separe la texture d'origine en zones de matiere nettes
(tissu, peau, metal...) et oublie les ombres peintes facette par facette."""
import numpy as np, scipy.sparse as sp
from scipy.ndimage import map_coordinates, uniform_filter
from scipy.sparse.csgraph import connected_components
from sklearn.cluster import KMeans, AgglomerativeClustering

M1 = np.array([[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]])
M2 = np.array([[.2104542553, .7936177850, -.0040720468], [1.9779984951, -2.4285922050, .4505937099], [.0259040371, .7827717662, -.8086757660]])


def to_linear(s): return np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)
def to_srgb(l): l = np.clip(l, 0, 1); return np.where(l <= .0031308, l * 12.92, 1.055 * l ** (1 / 2.4) - .055)
def oklab(srgb): return np.cbrt(to_linear(srgb) @ M1.T) @ M2.T
def from_oklab(L): return to_srgb((L @ np.linalg.inv(M2).T) ** 3 @ np.linalg.inv(M1).T)


def sample(img, uv, blur=0):
    """Texture (H, W, 3) en 0..1 lue aux coordonnees glTF."""
    H, W = img.shape[:2]; out = []
    for c in range(img.shape[2]):
        a = img[..., c] if not blur else uniform_filter(img[..., c], blur, mode='wrap')
        out.append(map_coordinates(a, [uv[:, 1] * H - .5, uv[:, 0] * W - .5], order=1, mode='grid-wrap'))
    return np.stack(out, 1)


def ring(n, F):
    a = np.r_[F[:, 0], F[:, 1], F[:, 2]]; b = np.r_[F[:, 1], F[:, 2], F[:, 0]]
    W = sp.coo_matrix((np.ones(len(a) * 2), (np.r_[a, b], np.r_[b, a])), shape=(n, n)).tocsr(); W.data[:] = 1
    return W


def zones(lab, F, light=.4, gap=.075, k=28, blur=6, small=60, seed=1, log=print):
    """Etiquette de matiere par sommet. light : poids de la clarte face a la teinte ;
    gap : ecart sous lequel deux teintes n'en font qu'une ; small : ilots effaces."""
    n = len(lab); W = ring(n, F); X = lab * [light, 1, 1]
    km = KMeans(k, n_init=3, random_state=seed).fit(X[np.random.default_rng(seed).choice(n, min(n, 40000), replace=False)])
    g = AgglomerativeClustering(None, distance_threshold=gap, linkage='average').fit_predict(km.cluster_centers_)
    d = ((X[:, None] - km.cluster_centers_[None]) ** 2).sum(2); K = g.max() + 1
    D = np.stack([d[:, g == q].min(1) for q in range(K)], 1)
    U = np.exp(-(D - D.min(1, keepdims=True)) / (2 * .03 ** 2)); U /= U.sum(1, keepdims=True); Q = U.copy()
    # voisins de meme couleur : ils votent plus fort
    C = W.tocoo(); w = np.exp(-((X[C.row] - X[C.col]) ** 2).sum(1) / (2 * .05 ** 2)) + .05
    A = sp.coo_matrix((w, (C.row, C.col)), shape=(n, n)).tocsr(); A = sp.diags(1 / np.asarray(A.sum(1)).ravel()) @ A
    for _ in range(blur): Q = U ** .35 * np.exp(3. * (A @ Q)); Q /= Q.sum(1, keepdims=True)
    lb = Q.argmax(1)
    for _ in range(3):                       # ilots minuscules : absorbes par leur entourage
        C = W.tocoo(); same = lb[C.row] == lb[C.col]
        _, cc = connected_components(sp.coo_matrix((np.ones(same.sum()), (C.row[same], C.col[same])), shape=(n, n)))
        sz = np.bincount(cc); bad = sz[cc] < small
        if not bad.any(): break
        V = W @ sp.csr_matrix((np.where(bad, 0., 1.), (np.arange(n), lb)), shape=(n, K)); V = V.toarray()
        for _ in range(12):
            hit = bad & (V.sum(1) > 0); lb[hit] = V[hit].argmax(1); bad &= ~hit
            if not bad.any(): break
            V = (W @ sp.csr_matrix((np.where(bad, 0., 1.), (np.arange(n), lb)), shape=(n, K))).toarray()
    u, lb = np.unique(lb, return_inverse=True)
    log('  zones :', len(u), np.bincount(lb).tolist())
    return lb
