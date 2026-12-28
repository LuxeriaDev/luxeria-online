"""Ambiances des lieux, en boucles sans couture : ce que l'on entend quand la musique se tait.
Usage : BANQUE=<dossier> python ambiances.py <sortie> [noms…]"""
import sys, os, time
from concurrent.futures import ProcessPoolExecutor
from matiere import *
from orchestre import ecrit, force, filtre
D = 28.

FOND, SUJET = -8., 13.      # le vent se fait oublier, ce qui vit passe devant (mesuré sur les spectres)
class Lieu:
    def __init__(s, t60, clair): s.n = int(D * SR); s.sec = np.zeros((s.n, 2)); s.loin = np.zeros((s.n, 2)); s.salle = (t60, clair)
    def pose(s, t, x, db=0., pan=0., loin=.5):
        """loin : 0 tout près, 1 noyé dans l'air du lieu"""
        x = duo(x); a = (pan * .5 + .5) * np.pi / 2; y = x * 10 ** ((db + SUJET) / 20) * np.array([np.cos(a), np.sin(a)]) * 1.414; i = (np.arange(len(y)) + int(t * SR)) % s.n; np.add.at(s.sec, i, y * (1 - .7 * loin)); np.add.at(s.loin, i, y * loin); return s
    def fond(s, x, db=0.): s.sec += x[:s.n] * 10 ** ((db + FOND) / 20); return s
    def fini(s, niveau): M = filtre(s.sec + reverb(s.loin, *s.salle, True), 45, "high", True); M *= 10 ** ((niveau - force(M)) / 20); return np.where(np.abs(M) > .5, np.sign(M) * (.5 + .3 * np.tanh((np.abs(M) - .5) / .3)), M)
def onde_lente(r, n=5, lo=.35, hi=1.):
    """variation sans fin : quelques sinus qui tiennent un nombre entier de fois dans la boucle"""
    t = np.arange(int(D * SR)) / SR / D; x = sum(np.sin(2 * np.pi * (k * t + r.random())) / k ** .5 for k in r.integers(1, 9, n)); x = (x - x.min()) / (x.max() - x.min()); return lo + (hi - lo) * x
def vent(r, f0=260, f1=900, q=.8, pente=1.):
    """le bruit et le filtre font deux tours, on garde le second : la boucle se referme"""
    x = bruit(D, pente, .9, r); m = onde_lente(r); f = f0 * (f1 / f0) ** m; y = balaye(np.concatenate([x, x]), np.concatenate([f, f]), q)[len(x):]; return y * (m ** 1.3)[:, None] * 3
def pepie(notes, d, r, pur=.12, haut=1.):
    """chant d'oiseau : [(début, durée, fréquence de départ, d'arrivée[, trille])]"""
    n = int(d * SR); o = np.zeros(n)
    for q in notes:
        a, l, f, g = q[:4]; t = np.arange(int(l * SR)) / SR; F = (f * (g / f) ** (t / l)) * haut
        if len(q) > 4: F = F * (1 + .06 * np.sin(2 * np.pi * q[4] * t))
        p = 2 * np.pi * np.cumsum(F) / SR; e = np.sin(np.pi * np.minimum(1, t / l)) ** .7; x = (np.sin(p) + pur * np.sin(2 * p)) * e * r.uniform(.7, 1); i = int(a * SR); m = min(len(x), n - i); o[i:i + m] += x[:m]
    return duo(o * .5)

def vallee():
    r = np.random.default_rng(31); graine(9000); L = Lieu(1.8, .9); L.fond(vent(r, 300, 1100), -17).fond(vent(r, 2200, 5200, .7, .4), -31)
    o = grains(D, 5200, 420, 2100, (.006, .03), ((0, 1), (1, 1)), False, 8., circ=True); e = bruit(D, .7, .9, r); e = filtre(filtre(e, 700, "high", True), 3600, "low", True); L.fond(o, -19).fond(e, -27)
    mes = lambda: pepie([(i * .17, .1, 5900 - 1100 * (i % 2), 5600 - 1000 * (i % 2)) for i in range(r.integers(4, 9))], 1.8, r)
    merle = lambda: pepie([(t, l, f, g, *([28] if k else [])) for t, l, f, g, k in ((0, .22, 2100, 2500, 0), (.27, .18, 2700, 2200, 0), (.5, .34, 1900, 2050, 0), (.9, .16, 3100, 3600, 1), (1.1, .2, 3500, 2900, 1))], 1.6, r, .2, r.uniform(.92, 1.08))
    trille = lambda: pepie([(i * .058, .046, 4700 + 60 * i, 6100 + 40 * i) for i in range(r.integers(10, 20))], 1.6, r)
    for t in (1.1, 6.3, 13.8, 20.9): L.pose(t + r.uniform(-.4, .4), merle(), -25 - 5 * r.random(), r.uniform(-.8, .8), .75)
    for t in (3.7, 9.1, 11.6, 17.2, 24.4): L.pose(t, mes(), -31 - 4 * r.random(), r.uniform(-.9, .9), .7)
    for t in (5.2, 15.4, 22.7, 26.2): L.pose(t, trille(), -33 - 4 * r.random(), r.uniform(-.9, .9), .7)
    for t in (8.3, 19.6): L.pose(t, pepie([(0, .22, 660, 640), (.42, .34, 520, 505)], .9, r, .05), -29, .6 if t < 10 else -.6, .95)      # un coucou, très loin
    return L.fini(-25)
def royaume():
    r = np.random.default_rng(32); graine(9100); L = Lieu(3., .75); L.fond(vent(r, 240, 820, 1.), -14).fond(vent(r, 900, 1800, 5., .8), -29)
    for t in np.cumsum(r.uniform(1.6, 3.4, 11)):      # bannières qui claquent
        d = r.uniform(.8, 1.7); u = T(d) / d; b = bruit(d, .8, .3); L.pose(t % D, balaye(b, 520, .8) * ((np.abs(np.sin(np.pi * u * d * r.uniform(5, 8))) ** 5) * np.sin(np.pi * u) ** .6)[:, None], -20 - 5 * r.random(), r.uniform(-.9, .9), .45)
    for t, k in ((2.6, "D4"), (5., "D4"), (17.4, "A3")): L.pose(t, filtre(inst("cloches", f"{k}:2.", 5., .5, lache=1.6), 1900, "low", False), -23, -.45, 1.)
    for t in (9.4, 10.1, 10.8, 11.5, 21.3, 22.): L.pose(t, filtre(frappe_de("enclume", "Hit1_v1", -2, d=1.2), 3200, "low", False), -37, .7, 1.)
    for t in (7.4, 14.2, 25.1): L.pose(t, pepie([(i * .11, .09, 3900 + 500 * r.random(), 3300) for i in range(7)], 1.2, r, .5), -38, r.uniform(-.8, .8), .9)
    return L.fini(-25)
def foret():
    r = np.random.default_rng(33); graine(9200); L = Lieu(2.6, .7); L.fond(vent(r, 220, 700), -18).fond(vent(r, 2600, 5600, .7, .3), -27); t = np.arange(int(D * SR)) / SR
    for f, c, k, p in ((4300, 19, 3, -.6), (4710, 22, 2, .5), (3890, 16, 4, .1)):      # grillons
        q = np.round(c * D) / D; w = np.round(k / 4 * D) / D; a = np.maximum(0, np.sin(2 * np.pi * q * t)) ** 2 * (np.sin(2 * np.pi * w * t + r.random() * 6) > -.2); a = filtre(duo(a), 60, "low", True)[:, 0]; L.pose(0, np.sin(2 * np.pi * np.round(f * D) / D * t) * a * onde_lente(r, 3, .1), -36, p, .4)
    for q in np.sort(r.uniform(0, D, 26)): f = r.uniform(620, 1900); d = .12; u = T(d); L.pose(q, duo(np.sin(2 * np.pi * np.cumsum(f * (1 + 2.6 * u)) / SR) * np.exp(-u / .022)), -26 - 9 * r.random(), r.uniform(-.9, .9), .9)      # gouttes
    hou = lambda: S((0, pepie([(0, .42, 372, 352)], .5, r, .08)), (.62, pepie([(0, .16, 350, 356)], .3, r, .08), -4), (.84, pepie([(0, .16, 356, 350)], .3, r, .08), -3), (1.1, pepie([(0, .75, 366, 338, 5)], .9, r, .08), 0))
    for t0, p, g in ((4.4, -.7, -24), (18.9, .75, -29)): L.pose(t0, hou(), g, p, 1.)
    for t0 in (11.2, 25.4): L.pose(t0, S(*[(i * .062, filtre(frappe_de("tambour_bois", "Hi_MedM_v1", 5, d=.2), 2600, "low", False), -abs(i - 6) * .8) for i in range(14)]), -31, .4, 1.)      # un pic
    for t0 in (8.2, 15.7, 22.3): L.pose(t0, feuilles(1.3, ((0, 0), (.4, 1), (1, 0)), 130), -32, r.uniform(-.8, .8), .5)
    return L.fini(-26)
def arene():
    r = np.random.default_rng(34); graine(9300); L = Lieu(3.6, .65); x = bruit(D, 2., .8, r); L.fond(filtre(x, 110, "low", True) * onde_lente(r)[:, None], -4).fond(vent(r, 140, 420, 1.2), -13); m = onde_lente(r, 5, .3)
    L.fond(grains(D, 900, 1300, 6500, (.001, .007), ((0, 1), (1, 1)), True, puis=4., circ=True), -4); f = bruit(D, 1.3, .9, r); L.fond(filtre(f, 620, "low", True) * m[:, None], -19)
    t = np.arange(int(D * SR)) / SR; h = sum(np.sin(2 * np.pi * np.round(q * D) / D * t + r.random() * 6) * onde_lente(r, 3, .05) * a for q, a in ((130.8, .5), (131.3, .4), (196., .35), (196.6, .3), (392., .12), (587.3, .06))); L.pose(0, h, -38, 0., .6)      # les runes bourdonnent
    for t0, k in ((6.3, "C6"), (15.8, "G5"), (23.9, "D6")): L.pose(t0, inst("vibra_arco", f"{k}:2.4", 4., .4), -31, r.uniform(-.7, .7), 1.)
    for t0 in (3.1, 12.4, 19.7): L.pose(t0, filtre(S(*[(i * r.uniform(.05, .09), sonne("metal", 900 + 260 * r.random(), .05, .3), -4 * r.random()) for i in range(7)]), 3400, "low", False), -37, r.uniform(-.8, .8), 1.)
    for t0 in (9.5, 10.2, 26.1): L.pose(t0, filtre(frappe_de("grosse_caisse", "hit_pp1", -4, d=2.5), 220, "low", False), -13, 0., 1.)
    return L.fini(-25)
def sanctuaire():
    r = np.random.default_rng(35); graine(9400); L = Lieu(3.2, .95); L.fond(vent(r, 380, 1500, .9), -25).fond(vent(r, 3000, 6500, .7, .3), -31); G = gamme(86, 103, (2, 4, 6, 9))
    for t0 in np.sort(r.uniform(0, D, 17)): L.pose(t0, inst("glock" if r.random() < .5 else "verre" if r.random() < .3 else "carillon", [(0, .8, [int(r.choice(G if r.random() < .7 else [81, 86]))], 1.)], 2.4, .3, lache=.8), -29 - 8 * r.random(), r.uniform(-.9, .9), .85)
    for t0 in (7.2, 20.6): L.pose(t0, frappe_de("carillon_vent", "slowAsc1" if t0 < 10 else "slowDesc1", 0, d=8.), -35, .3 if t0 < 10 else -.4, .8)
    return L.fini(-27)

TOUT = [vallee, royaume, foret, arene, sanctuaire]
def un(f): t = time.time(); return f.__name__, f(), time.time() - t
if __name__ == "__main__":
    with ProcessPoolExecutor(4) as P:
        for n, x, dt in P.map(un, [f for f in TOUT if not sys.argv[2:] or f.__name__ in sys.argv[2:]]): f = f"{sys.argv[1]}/ambiance-{n}.mp3"; ecrit(x, f, 64, boucle=True); print(f"{n:11s} {len(x) / SR:.1f} s {force(x):.1f} LUFS pic {np.abs(x).max():.2f} {os.path.getsize(f) / 1e3:.0f} ko ({dt:.0f} s) couture {np.abs(x[0] - x[-1]).max():.4f}")
