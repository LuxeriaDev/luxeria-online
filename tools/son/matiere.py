"""Matières sonores : feu, glace, eau, pierre, verre, métal, plasma, feuilles… fabriquées par calcul, à mêler aux vrais instruments.
Tout est en stéréo (n, 2) à 44,1 kHz. S((temps, son[, dB[, panoramique]]), …) superpose."""
import numpy as np
from numba import njit
from scipy.signal import butter, sosfilt
from orchestre import Orchestre, reverb, filtre, SR

_g = [0]
def alea():
    """un hasard différent à chaque appel, mais toujours le même d'une fabrication à l'autre"""
    _g[0] += 1; return np.random.default_rng(_g[0])
def graine(n): _g[0] = n
def T(d): return np.arange(int(d * SR)) / SR
def C(P, d, puis=1.):
    """courbe : [(temps, valeur), …]"""
    t = T(d); return np.interp(t, [p[0] for p in P], [p[1] for p in P]) ** puis
def CF(P, d):
    """courbe de fréquence, droite en octaves"""
    return np.exp(np.interp(T(d), [p[0] for p in P], np.log([p[1] for p in P])))
def duo(x, larg=0.): return np.stack([x, x], 1) if x.ndim == 1 else x
def S(*L, d=None):
    L = [(q + (0., 0.))[:4] if len(q) < 4 else q for q in [tuple(q) for q in L]]; n = max(int(q[0] * SR) + len(q[1]) for q in L) if d is None else int(d * SR); o = np.zeros((n, 2))
    for t, x, db, pan in L:
        x = duo(x); i = int(t * SR); m = min(len(x), n - i); a = (pan * .5 + .5) * np.pi / 2
        if m > 0: o[i:i + m] += x[:m] * 10 ** (db / 20) * np.array([np.cos(a), np.sin(a)]) * 1.414
    return o

@njit(cache=True, fastmath=True)
def _svf(x, f, k, mode):
    y = np.empty_like(x); a = 0.0; b = 0.0
    for i in range(len(x)):
        g = np.tan(np.pi * min(f[i], 20000.0) / 44100.0); a1 = 1.0 / (1.0 + g * (g + k[i])); a2 = g * a1; a3 = g * a2; v3 = x[i] - b; v1 = a1 * a + a2 * v3; v2 = b + a2 * a + a3 * v3; a = 2 * v1 - a; b = 2 * v2 - b
        y[i] = v1 * k[i] if mode == 0 else v2 if mode == 1 else x[i] - k[i] * v1 - v2
    return y
def balaye(x, F, q=1., mode=0):
    """filtre dont la fréquence suit une courbe ; mode 0 bande, 1 grave, 2 aigu"""
    x = duo(x); F = np.broadcast_to(np.asarray(F, float), (len(x),)).copy(); K = np.full(len(x), 1. / q); return np.stack([_svf(x[:, c].copy(), F, K, mode) for c in (0, 1)], 1)
def bruit(d, pente=1., larg=.6, r=None):
    """pente 0 blanc, 1 rose, 2 brun ; larg : part différente à gauche et à droite"""
    r = r or alea(); n = int(d * SR); W = r.normal(0, 1, (n, 3)); W = np.fft.rfft(W, axis=0); f = np.fft.rfftfreq(n, 1 / SR); W *= (1 / np.maximum(f, 30.) ** (pente / 2))[:, None]; w = np.fft.irfft(W, n, axis=0); w /= w.std(0)
    return np.stack([w[:, 0] * np.sqrt(1 - larg) + w[:, 1 + c] * np.sqrt(larg) for c in (0, 1)], 1) * .25

# ---------------- corps d'impact
def boum(f0=160., f1=42., d=.55, v=.05, r=.15, sat=1.6):
    t = T(d); f = f1 + (f0 - f1) * np.exp(-t / v); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / r) * np.minimum(1, t / .0015); return duo(np.tanh(x * sat) / np.tanh(sat) * .8)
def choc(f=1800., q=.7, r=.03, d=.22, larg=.3): t = T(d); return balaye(bruit(d, 0., larg), f, q) * (np.exp(-t / r) * np.minimum(1, t / .0008))[:, None] * 2.4
def explose(d=1.2, f=900., r=.28, grave=1.):
    t = T(d); x = balaye(bruit(d, 1.4, .7), CF([(0, f * 2.2), (.12, f), (d, 90)], d), .6, 1) * np.exp(-t / r)[:, None] * 2.6; y = balaye(bruit(d, 2., .4), 130., .8, 1) * np.exp(-t / (r * 1.7))[:, None] * 3.2 * grave
    return np.tanh(S((0, x), (0, y, -2), (0, boum(130, 34, d, .07, r * .9), 0 if grave else -60)) * 1.5) * .7
def souffle(d=.4, F=((0, 350), (.55, 1900), (1, 500)), pic=.55, q=1.1, pente=.8, larg=.6, raide=2.4):
    """geste dans l'air ; les temps de F et pic sont des fractions de la durée"""
    u = T(d) / d; e = np.where(u < pic, (u / pic) ** raide, np.maximum(0, (1 - u) / (1 - pic)) ** (raide * .8)); return balaye(bruit(d, pente, larg), CF([(a * d, f) for a, f in F], d), q) * e[:, None] * 3.4

# ---------------- grains : crépitements, éclats, bulles, gravats
@njit(cache=True, fastmath=True)
def _grains(o, i0, f, r, a, pan, gl, ph, bruite, circ):
    N = len(o); seed = 1
    for g in range(len(i0)):
        n = int(min(r[g] * 7 * 44100, 44100 * 3)); p = ph[g]; cl = np.cos(pan[g]); cr = np.sin(pan[g]); lp = 0.0; bp = 0.0; w = 2 * np.sin(np.pi * min(f[g], 9000.0) / 44100)
        for i in range(n):
            t = i / 44100.0; e = np.exp(-t / r[g]) * min(1.0, t / 0.0006)
            if bruite:
                seed = (seed * 1103515245 + 12345) & 0x7fffffff; x = seed / 1073741824.0 - 1.0; lp += w * bp; h = x - lp - 0.55 * bp; bp += w * h; y = bp
            else:
                p += 2 * np.pi * f[g] * (1 + gl[g] * t) / 44100.0; y = np.sin(p)
            j = i0[g] + i
            if circ: j %= N
            elif j >= N: break
            v = y * e * a[g]; o[j, 0] += v * cl; o[j, 1] += v * cr
def grains(d, n, f0, f1, r=.004, courbe=((0, 1), (1, 1)), bruite=False, glisse=0., larg=.8, puis=2.5, circ=False, queue=None):
    """n grains tirés au hasard ; courbe : densité dans le temps (fractions de d) ; r : durée d'extinction"""
    a = alea(); u = np.linspace(0, 1, 512); p = np.interp(u, [q[0] for q in courbe], [q[1] for q in courbe]) + 1e-9; c = np.cumsum(p); t = np.interp(a.random(n), c / c[-1], u) * d
    N = int((d + (0 if circ else (r if np.isscalar(r) else r[1]) * 7 if queue is None else queue)) * SR); o = np.zeros((N, 2)); R = np.full(n, r) * a.uniform(.6, 1.5, n) if np.isscalar(r) else np.exp(a.uniform(np.log(r[0]), np.log(r[1]), n))
    _grains(o, (t * SR).astype(np.int64), np.exp(a.uniform(np.log(f0), np.log(f1), n)), R, a.random(n) ** puis, (a.uniform(-larg, larg, n) * .5 + .5) * np.pi / 2, np.full(n, float(glisse)) * a.uniform(.5, 1.5, n), a.uniform(0, 6.28, n), bruite, circ); return o

# ---------------- corps résonants
MODES = dict(verre=(1, 2.32, 4.25, 6.63, 9.38), cristal=(1, 1.506, 2.003, 2.77, 4.07, 5.43), metal=(1, 1.48, 2.08, 2.76, 3.61, 4.52, 5.4, 6.8), barre=(1, 2.756, 5.404, 8.933), bois=(1, 2.42, 3.9), pierre=(1, 1.62, 2.35, 3.1, 4.4), cloche=(.5, 1, 1.19, 1.5, 2, 2.52, 3.01, 4.17))
def sonne(m, f, r=.4, d=None, dur=1., eclat=.6, larg=.35):
    """corps frappé : modes propres d'une matière ; r extinction du mode grave ; eclat : part des aigus"""
    a = alea(); d = d or min(4., r * 6); t = T(d); o = np.zeros((len(t), 2))
    for i, k in enumerate(MODES[m]):
        q = f * k * (1 + a.normal(0, .002));
        if q > 15000: break
        x = np.sin(2 * np.pi * q * t + a.uniform(0, 6.28)) * np.exp(-t * (1 + .55 * i) / r) * eclat ** i; p = a.uniform(-larg, larg) * .5 + .5; o[:, 0] += x * np.cos(p * np.pi / 2); o[:, 1] += x * np.sin(p * np.pi / 2)
    return o * np.minimum(1, t / .001)[:, None] * .7
def eclats(d=.5, n=26, f0=1800, f1=7500, r=(.02, .16), m="verre", courbe=((0, 1), (.25, .45), (1, .05)), larg=.9):
    """bris : beaucoup de petits corps qui sonnent"""
    a = alea(); u = np.linspace(0, 1, 256); p = np.interp(u, *zip(*courbe)) + 1e-9; c = np.cumsum(p); L = []
    for i in range(n): q = np.exp(a.uniform(np.log(r[0]), np.log(r[1]))); L.append((float(np.interp(a.random(), c / c[-1], u) * d), sonne(m, np.exp(a.uniform(np.log(f0), np.log(f1))), q, q * 5, eclat=.5), -3 - 15 * a.random(), a.uniform(-larg, larg)))
    return S(*L)
def pierre(f=190., r=.045, d=.4): a = alea(); return S((0, sonne("pierre", f, r, d, eclat=.8)), (0, boum(f * .9, f * .34, d, .03, r * 1.8), -3), (0, choc(f * 7, .8, .012, .1), -7))
def gravats(d=.7, n=60, f0=500, f1=2600, courbe=((0, 1), (.3, .5), (1, .03))): return S((0, grains(d, n, f0, f1, (.004, .02), courbe, True), 4), (0, grains(d, n // 3, f0 * .4, f0 * 1.3, (.008, .03), courbe, True), 6))
def bulles(d=.6, n=30, f0=380, f1=1500, courbe=((0, 1), (1, .2)), r=(.012, .05), circ=False): return grains(d, n, f0, f1, r, courbe, False, 9., puis=1.6, circ=circ)
def eclabousse(d=.9, f=1300, r=.13, n=46): t = T(d); return S((0, balaye(bruit(d, .5, .8), CF([(0, f * 2.4), (.08, f), (d, f * .5)], d), .7) * (np.exp(-t / r) * np.minimum(1, t / .004))[:, None] * 2.6), (.03, bulles(d * .8, n), -3), (0, boum(190, 70, .3, .04, .08), -7))
def flamme(d=1., e=((0, 0), (.3, 1), (1, 0)), f=700, crepite=40):
    a = alea(); t = T(d); m = 1 + .45 * np.interp(t, np.linspace(0, d, int(d * 22) + 2), a.normal(0, 1, int(d * 22) + 2)); v = C([(q[0] * d, q[1]) for q in e], d) * np.clip(m, .2, 2.4)
    return S((0, balaye(bruit(d, 1.2, .8), f * np.clip(m, .5, 2), .6, 1) * v[:, None] * 2.4), (0, balaye(bruit(d, .4, .8), f * 3.2, .8) * (v ** 1.5)[:, None] * .9), (0, grains(d, int(crepite * d), 1500, 7000, (.001, .006), e, True, puis=3.), 3))
def plasma(d=.5, F=((0, 90), (1, 90)), e=((0, 1), (1, 0)), FF=((0, 900), (1, 900)), q=2.2, sale=.5):
    """arc électrique : dent de scie instable, hachée, dans un filtre qui bouge"""
    a = alea(); t = T(d); n = len(t); k = int(d * 90) + 2; g = np.interp(t, np.linspace(0, d, k), a.normal(0, 1, k)); f = CF([(q_[0] * d, q_[1]) for q_ in F], d) * (1 + .05 * g); p = np.cumsum(f) / SR
    x = np.stack([2 * ((p * m) % 1) - 1 for m in (1., 1.0075)], 1) * .5 + bruit(d, 0., .9) * sale; h = np.interp(t, np.linspace(0, d, int(d * 60) + 2), a.random(int(d * 60) + 2)); x *= (1 - sale * .8 * (h > .62))[:, None]
    return balaye(x, CF([(q_[0] * d, q_[1]) for q_ in FF], d) * (1 + .12 * g), q) * C([(q_[0] * d, q_[1]) for q_ in e], d)[:, None] * 1.6
def feuilles(d=.6, e=((0, 0), (.3, 1), (1, 0)), n=220, f0=2600, f1=9500): return S((0, grains(d, int(n * d), f0, f1, (.002, .012), e, True, puis=1.8), 2), (0, balaye(bruit(d, .2, .9), 5200, .8) * C([(q[0] * d, q[1]) for q in e], d)[:, None] * .5))
def neige(d=.35, n=170, f=1500): return grains(d, int(n * d), f * .5, f * 2.6, (.002, .009), ((0, .4), (.25, 1), (1, .1)), True, puis=1.4) * 1.4
def jet(d=.4, f=2600): u = T(d) / d; return S((0, balaye(bruit(d, 0., .5), f * (1 + .25 * np.sin(u * 40)), 2.) * (np.minimum(1, u * 12) * (1 - u) ** .6)[:, None] * 1.5), (0, bulles(d, 20, 700, 2400, r=(.006, .02)), -5))
def coeur(r=.07): return S((0, boum(88, 46, .3, .03, r), 0), (.17, boum(76, 42, .3, .03, r * .85), -4))

@njit(cache=True, fastmath=True)
def _corde(n, L, exc, amort, clair):
    b = np.zeros(int(L) + 3); m = len(b); y = np.zeros(n); fr = L - int(L); lp = 0.0
    for i in range(min(m, len(exc))): b[i] = exc[i]
    w = 0
    for i in range(n):
        r = (w - int(L)) % m; a = b[r]; c = b[(r - 1) % m]; x = a * (1 - fr) + c * fr; lp = clair * x + (1 - clair) * lp; y[i] = x; b[w] = lp * amort; w = (w + 1) % m
    return y
def guitare(notes, d=1.2, sat=9., r=1.6, clair=.72, etouffe=False, vib=0., glisse=0.):
    """guitare électrique : cordes pincées (Karplus-Strong), saturation, haut-parleur"""
    a = alea(); n = int(d * SR); x = np.zeros(n)
    for j, k in enumerate(notes):
        f = 440 * 2 ** ((k - 69) / 12); q = clair * (.55 if etouffe else 1); L = SR / f - (1 - q) / q; e = a.uniform(-1, 1, int(L) + 2); e = np.convolve(e, np.ones(5) / 5, "same"); e -= e.mean(); s = _corde(n, max(4., L), e, 10 ** (-3 / (f * (r * (.12 if etouffe else 1)))), q); i = int(j * .006 * SR); x[i:] += s[:n - i] / len(notes) ** .7
    if vib or glisse: t = T(d); x = np.interp(np.cumsum(1 + vib * .0045 * np.sin(2 * np.pi * 5.6 * t) * np.minimum(1, t / .35) + glisse * np.exp(-t / .05)), np.arange(n), x, right=0)
    x = duo(x); x = filtre(x, 120, "high", False); y = np.tanh(x * sat + .12) - np.tanh(.12); y = filtre(filtre(y, 85, "high", False), 4300, "low", False, 4); y = y + .7 * balaye(y, 2300, 1.4) - .35 * balaye(y, 480, 1.); c = np.stack([y[:, 0], np.concatenate([np.zeros(410), y[:-410, 1]])], 1); return (y * .7 + c * .5) * .42

# ---------------- vrais instruments
def inst(nom, R, d=1.5, v=.8, **k):
    """note(s) d'un instrument de la banque ; durées en secondes"""
    o = Orchestre(60, .01, boucle=False, queue=d, graine=int(alea().integers(9999))); k.setdefault("jeu", 0.); k.setdefault("pan", 0.); o.joue(nom, R, v=v, **k); return next(iter(o.P.values()))["x"]
def frappe_de(nom, fixe=None, k=0, t=0., f=1., d=1.5, **q): return inst(nom, [(t, d, [60 + k], f)], d, fixe=fixe, **q)
def pluie_de_notes(nom, notes, d=.8, n=14, monte=True, v=.6, queue=1.2, sec=.03, **k):
    """poudre de notes, de plus en plus haut (ou bas)"""
    a = alea(); N = sorted(notes) if monte else sorted(notes)[::-1]; return inst(nom, [(i / n * d + abs(a.normal(0, sec)), .3, [N[int(np.clip(i / n * len(N) + a.normal(0, .7), 0, len(N) - 1))]], a.uniform(.45, 1) * (.55 + .45 * i / n)) for i in range(n)], d + queue, v, **k)
def gamme(lo, hi, C=(2, 4, 7, 9)): return [k for k in range(lo, hi + 1) if k % 12 in C]
def tord(x, P):
    """change la vitesse en cours de route : P = [(seconde, vitesse), …] (hauteur qui monte ou tombe)"""
    n = len(x); v = np.interp(np.arange(n) / SR, *zip(*P)); q = np.concatenate([[0], np.cumsum(v)[:-1]]); return np.stack([np.interp(q, np.arange(n), x[:, c], right=0) for c in (0, 1)], 1)
def envers(x): return x[::-1].copy()
def salle(x, t60=1.1, clair=.9, mix=.35, queue=None): x = np.concatenate([x, np.zeros((int((queue or t60 * .8) * SR), 2))]); return x + mix * reverb(x, t60, clair, False)
def fondu(x, a=.004, b=.05): n = len(x); i = np.arange(n) / SR; return x * (np.minimum(1, i / a) * np.minimum(1, (n / SR - i) / b))[:, None]
def coupe(x, a, b): return fondu(x[int(a * SR):int(b * SR)])

def presence(x):
    """niveau perçu du moment le plus fort (fenêtre de 100 ms)"""
    k = sosfilt(butter(2, 45, "high", fs=SR, output="sos"), x, axis=0); k = k + .58 * sosfilt(butter(1, 1500, "high", fs=SR, output="sos"), k, axis=0); n = int(.1 * SR); p = np.concatenate([np.zeros(n), np.cumsum((k ** 2).sum(1)), np.zeros(1)]); p = (k ** 2).sum(1); c = np.convolve(p, np.ones(n) / n)
    return -.691 + 10 * np.log10(c.max() + 1e-12)
def fini(x, niveau=-16., tete=True, max_=6.):
    """propre et prêt : graves inutiles retirés, silence coupé, niveau commun, crêtes adoucies"""
    x = filtre(duo(x), 34, "high", False); m = np.abs(x).max(1); s = m.max() * 10 ** (-52 / 20); q = np.flatnonzero(m > s); x = x[(max(0, q[0] - 60) if tete else 0):min(len(x), q[-1] + 800)][:int(max_ * SR)]
    for _ in range(3): x = x * 10 ** ((niveau - presence(x)) / 20); x = np.where(np.abs(x) > .7, np.sign(x) * (.7 + .24 * np.tanh((np.abs(x) - .7) / .24)), x)
    return fondu(x, .0008, .04)
