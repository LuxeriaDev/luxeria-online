"""Petit orchestre : lit une partition écrite en texte et la joue avec la banque d'instruments (banque.py).
Notation : "A4:1.5 D5:.5 E5:1 F#5 | -:2 D4+A4:2*1.3" = note:durée en temps (gardée d'une note à l'autre), - silence, + accord, * accent.
Percussions : "9..5..7." = une frappe par caractère, 1 à 9 pour la force."""
import os, re, pickle, subprocess, sys
import numpy as np
from numba import njit
from scipy.signal import butter, sosfilt, sosfiltfilt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from banque import lire, SR
BANQUE = os.environ.get("BANQUE", os.path.join(os.path.dirname(os.path.abspath(__file__)), "banque"))
CLS = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
_I, _W = None, {}

def index():
    global _I
    if _I is None: _I = pickle.load(open(os.path.join(BANQUE, "index.pkl"), "rb"))
    return _I

def onde(d):
    if d["f"] not in _W:
        x = lire(d["f"])[d["deb"]:d["fin"]]
        # souffle de salle retiré sous 30 Hz
        _W[d["f"]] = sosfilt(butter(2, 30, "high", fs=SR, output="sos"), x, axis=0).astype(np.float32)
    return _W[d["f"]]

def midi(n):
    m = re.fullmatch(r"([A-G])([#b]?)(-?\d)", n); return CLS[m[1]] + {"": 0, "#": 1, "b": -1}[m[2]] + 12 * (int(m[3]) + 1)

def lit(txt, d=1.):
    """partition -> [(temps, durée, [notes], force)] et longueur"""
    t, R = 0., []
    for w in txt.replace("|", " ").split():
        m = re.fullmatch(r"([^:*]+)(?::([\d.]+))?(?:\*([\d.]+))?", w); d = float(m[2]) if m[2] else d
        if m[1] != "-": R.append((t, d, [midi(n) for n in m[1].split("+")], float(m[3] or 1)))
        t += d
    return R, t

QUAL = {"": (0, 4, 7), "m": (0, 3, 7), "7": (0, 4, 7, 10), "m7": (0, 3, 7, 10), "maj7": (0, 4, 7, 11), "sus4": (0, 5, 7), "sus2": (0, 2, 7), "add9": (0, 4, 7, 14), "m9": (0, 3, 7, 10, 14), "m7b5": (0, 3, 6, 10), "5": (0, 7), "dim": (0, 3, 6), "7sus4": (0, 5, 7, 10), "6": (0, 4, 7, 9), "m6": (0, 3, 7, 9), "maj9": (0, 4, 7, 11, 14)}
def accord(s):
    m = re.fullmatch(r"([A-G][#b]?)([^/]*)(?:/([A-G][#b]?))?", s); r = midi(m[1] + "0") % 12; b = midi(m[3] + "0") % 12 if m[3] else r
    return b, [(r + i) % 12 for i in QUAL[m[2]]]

def grille(txt, mesure=4.):
    """"D | A/C# Bm" -> [(temps, durée, basse, classes)]"""
    R, t = [], 0.
    for bar in txt.split("|"):
        L = bar.split()
        if not L: continue
        for c in L: b, k = accord(c); R.append((t, mesure / len(L), b, k)); t += mesure / len(L)
    return R, t

def suite(L, *T, mesure=4.):
    """plusieurs grilles bout à bout, chacune longue de L temps"""
    return [(t + L * i, d, b, K) for i, x in enumerate(T) for t, d, b, K in grille(x, mesure)[0]]

def nappe(g, n, lo, hi, v=1.):
    """accords tenus, chaque voix va au plus près"""
    prev, R = None, []
    for t, d, b, K in g:
        C = [k for k in range(lo, hi + 1) if k % 12 in K]
        if prev is None:
            m = (lo + hi) / 2; best = sorted(C, key=lambda k: abs(k - m))[:n]
        else:
            best, lib = [], list(C)
            for p in prev:
                if not lib: break
                q = min(lib, key=lambda k: abs(k - p) + (3 if any(k % 12 == b2 % 12 for b2 in best) and len(K) >= n else 0)); best.append(q); lib.remove(q)
        prev = sorted(best); R.append((t, d, prev, v))
    return R

def arpege(g, motif, pas, base, v=1.):
    """motif : degrés de l'accord posés sur plusieurs octaves (0 = basse)"""
    R = []
    for t, d, b, K in g:
        r = base + (b - base) % 12; E = [r] + [k for k in range(r + 1, r + 49) if k % 12 in K]; n = int(round(d / pas))
        for i in range(n):
            q = motif[(int(round(t / pas)) + i) % len(motif)] if len(motif) != n else motif[i]
            if q is not None and q < len(E): R.append((t + i * pas, pas, [E[q]], v * (1.12 if i == 0 else .86 + .1 * (i % 2 == 0))))
    return R

def basse(g, base, motif=((0, 1.),), v=1.):
    """motif : (début en fraction d'accord, durée en fraction[, degré : 0 fondamentale, 7 quinte, 12 octave])"""
    R = []
    for t, d, b, K in g:
        r = base + (b - base) % 12
        for q in motif: R.append((t + q[0] * d, q[1] * d, [r + (q[2] if len(q) > 2 else 0)], v))
    return R

def frappes(txt, pas, tours=1, v=1.):
    s = txt.replace(" ", "").replace("|", ""); return [((i + k * len(s)) * pas, pas, None, int(c) / 9 * v) for k in range(tours) for i, c in enumerate(s) if c != "."]
def decale(R, t, dk=0, v=1.): return [(a + t, d, [k + dk for k in K] if K else K, f * v) for a, d, K, f in R]
def boucle(R, n, L): return [e for i in range(n) for e in decale(R, i * L)]

@njit(cache=True, fastmath=True)
def _joue(out, x, i0, rate, n, g, pl, pr, w, att, rel, tenu, a, b, xf, N):
    """rejoue l'échantillon à la vitesse voulue (interpolation cubique), le tient en boucle fondue, l'éteint et l'ajoute"""
    L = x.shape[0]; pos = 0.0; t0 = tenu; lb = b - a
    for i in range(n):
        p = pos
        if b > 0 and p >= b - xf:
            q = (p - (b - xf)) % (lb - xf); p1 = a + q
            if p < b: u = (p - (b - xf)) / xf; p0 = p
            else:
                u = min(1.0, q / xf); p0 = b - xf + q if q < xf else -1.0
        else: u = -1.0; p1 = 0.0; p0 = p
        s0 = 0.0; s1 = 0.0
        for k in range(2):
            pp = p0 if k == 0 else p1; gg = 1.0
            if u >= 0.0: gg = np.sqrt(max(0.0, 1.0 - u)) if k == 0 else np.sqrt(max(0.0, u))
            elif k == 1: continue
            if pp < 0.0 or gg == 0.0: continue
            j = int(pp); f = pp - j
            if j < 1 or j + 2 >= L: continue
            for c in range(2):
                y0 = x[j - 1, c]; y1 = x[j, c]; y2 = x[j + 1, c]; y3 = x[j + 2, c]
                y = y1 + 0.5 * f * (y2 - y0 + f * (2 * y0 - 5 * y1 + 4 * y2 - y3 + f * (3 * (y1 - y2) + y3 - y0)))
                if c == 0: s0 += gg * y
                else: s1 += gg * y
        e = g
        if i < att: e *= i / att
        if i > tenu: e *= np.exp(-(i - tenu) / rel)
        m = 0.5 * (s0 + s1); d = 0.5 * (s0 - s1) * w; z = (i0 + i) % N
        out[z, 0] += e * (m + d) * pl; out[z, 1] += e * (m - d) * pr; pos += rate
        if b <= 0 and pos >= L - 3: break

# Place de chaque pupitre dans le mélange, en décibels sous la voix principale (mesurés, pas devinés)
CALME = dict(violons=-.5, violons2=-9, cor=0, flute=-1, ocarina=0, alto_bec=-1, tenor_bec=0, hautbois=-4, clarinette=-2, trompette=-4, trombone=-9, trombone2=-11, celli=-2, basse_bec=-8, basson=-12, tuba=-13, altos=-10, altos_trem=-15,
  altos_pizz=-11, violons_pizz=-10, altos_spic=-11, celli_spic=-8, basses=-7, basses_pizz=-6, harpe=-6, kalimba=-8, marimba=-10, glock=-14, carillon=-13, verre=-17, vibra_arco=-17, cloches=-11, carillon_vent=-18, triangle=-19, didgeridoo=-16,
  timbales=-10, grosse_caisse=-10, tambour=-11, tom=-12, tom2=-12, caisse=-15, tambourin=-16, maracas=-18, maracas_g=-18, tambour_bois=-14, congas=-13, claves=-18, bois=-18, enclume=-18, gong=-19, cymbales=-13)
TENDU = dict(CALME, celli_spic=-2, altos_spic=-3, violons_spic=-4, trompette_stac=-6, trombone_stac=-5, cor=-7, timbales=-5, caisse=-6, grosse_caisse=-4, tom=-7, tom2=-4, tambour=-5, tambourin=-12, maracas=-14, tambour_bois=-8, congas=-7, basses_pizz=-1, basson=-9, enclume=-14)

class Orchestre:
    """o = Orchestre(tempo, longueur en temps, boucle) ; o.joue("flute", partition, …) ; o.mixe(fichier)"""
    def __init__(s, bpm, temps, boucle=True, queue=5., graine=1, swing=0.):
        s.spt = 60. / bpm * SR; s.L = int(round(temps * s.spt)); s.boucle = boucle; s.N = s.L if boucle else s.L + int(queue * SR); s.r = np.random.default_rng(graine); s.P = {}; s.swing = swing
    def joue(s, nom, R, db=0., pan=0., rev=.25, larg=.8, v=.7, dyn=None, bus=None, lache=.22, tot=None, court=None, hp=None, lp=None, jeu=.006, fixe=None, oct=0, legato=.05, pres=None):
        """v force de base ; dyn [(temps, force)] ; court durée max d'une note ; fixe motif de nom de fichier (percussions)"""
        if isinstance(R, str): R = lit(R)[0]
        F = index()[nom]; bus = bus or nom
        if fixe: F = [d for d in F if re.search(fixe, os.path.basename(d["f"]))]; assert F, (nom, fixe)
        o = s.P.setdefault(bus, dict(x=np.zeros((s.N, 2)), rev=rev, hp=hp, lp=lp, pres=pres)); ang = (pan * .5 + .5) * np.pi / 2; pl, pr = np.cos(ang) * 1.414, np.sin(ang) * 1.414; tour = {}
        acc = [d for d in F if "k" in d]; vels = sorted(set(d["vel"] for d in F)); G = 10 ** (db / 20)
        entretenu = np.median([d["dur"] for d in F]) > 3.5 and nom in ("violons", "altos", "celli", "basses", "cor", "trompette", "trombone", "tuba", "flute", "hautbois", "clarinette", "basson", "piccolo", "verre", "vibra_arco", "alto_bec", "tenor_bec", "basse_bec", "ocarina", "violons_trem", "altos_trem", "celli_trem")
        for t, d, K, f in R:
            a = np.interp(t, *zip(*dyn)) if dyn else 1.
            for k in (K or [None]):
                f1 = float(np.clip(v * f * a * (1 + s.r.normal(0, .04)), .03, 1.25))
                if k is None or not acc: C = F; rate = 1. if k is None else 2 ** ((k - 60) / 12)
                else:
                    k += oct * 12; m = min(abs(e["k"] - k) for e in acc); C = [e for e in acc if abs(e["k"] - k) == m]
                cible = vels[min(len(vels) - 1, int(f1 * len(vels)))]; dv = min(abs(e["vel"] - cible) for e in C); C = [e for e in C if abs(e["vel"] - cible) == dv]
                c = tour.get((k, cible), s.r.integers(100)); tour[(k, cible)] = c + 1; e = C[c % len(C)]; x = onde(e)
                if k is not None and acc: rate = 2 ** ((k - e["k"] - np.clip(e.get("cents", 0), -70, 70) / 100 + s.r.normal(0, .015)) / 12)
                g = G * f1 ** 1.35 * (.11 / max(e["rms"], 1e-4) if entretenu else .42 / max(e["pic"], 1e-4) ** .97)
                av = min(.11 if entretenu else .012, (e["att"] - e["deb"]) / SR / rate * .75) if tot is None else tot
                i0 = int(t * s.spt + (s.r.normal(0, jeu) - av) * SR)
                if s.swing and abs((t * 2) % 1) < 1e-6 and int(round(t * 2)) % 2: i0 += int(s.swing * s.spt)
                dd = d if court is None else min(d, court); tenu = int(dd * s.spt + av * SR + (legato * SR if entretenu else 0)); rel = lache * SR
                if not entretenu and court is None: tenu = max(tenu, int(.12 * SR)); 
                n = min(int(tenu + rel * 6), s.N - 1); A = B = 0
                if entretenu and tenu * rate > len(x) * .72: A = (e["att"] - e["deb"]) + int(.35 * (len(x) - e["att"] + e["deb"])); B = int(len(x) * .80)
                xf = min(.35 * SR, (B - A) * .3) if B else 1
                _joue(o["x"], x, i0 if s.boucle else max(0, i0), rate, n, g, pl, pr, larg, .004 * SR if not entretenu else .012 * SR, rel, tenu, float(A), float(B), float(xf), s.N)
        return s
    def ajoute(s, bus, x, t, rev=.25):
        """pose un son déjà fabriqué (stéréo) au temps t"""
        o = s.P.setdefault(bus, dict(x=np.zeros((s.N, 2)), rev=rev, hp=None, lp=None, pres=None)); i = (np.arange(len(x)) + int(t * s.spt)) % s.N; np.add.at(o["x"], i, x); return s
    def mixe(s, salle=(2.1, .85), niveau=-17., plan=CALME, rapport=False, **autre):
        S = np.zeros((s.N, 2)); V = np.zeros((s.N, 2)); T = []
        for n, o in s.P.items():
            x = o["x"]; c = autre.get(n, (plan or {}).get(n))
            if c is not None: x = x * 10 ** ((c - 18 - force(x)) / 20)
            if o["hp"]: x = filtre(x, o["hp"], "high", s.boucle)
            if o["lp"]: x = filtre(x, o["lp"], "low", s.boucle)
            if o["pres"]: x = x + (10 ** (o["pres"][1] / 20) - 1) * filtre(filtre(x, o["pres"][0] * .7, "high", s.boucle), o["pres"][0] * 1.5, "low", s.boucle)
            S += x * (1 - .35 * o["rev"]); V += x * o["rev"]; T.append((n, force(x)))
        R = reverb(V, *salle, s.boucle); M = filtre(S + R, 28, "high", s.boucle)
        if rapport: print("  " + " · ".join(f"{n} {l:.0f}" for n, l in sorted(T, key=lambda q: -q[1])), f"· salle {force(R):.0f}")
        return maitre(M, niveau, s.boucle)

def filtre(x, f, t, boucle=True, o=2):
    q = butter(o, f, t, fs=SR, output="sos")
    if boucle: n = min(len(x), SR); return sosfilt(q, np.concatenate([x[-n:], x]), axis=0)[n:]
    return sosfilt(q, x, axis=0)

def force(x):
    """niveau perçu (LUFS, pondération K, fenêtres au-dessus du seuil)"""
    k = sosfilt(butter(2, 38, "high", fs=SR, output="sos"), x, axis=0); h = sosfilt(butter(1, 1500, "high", fs=SR, output="sos"), k, axis=0); k = k + .58 * h
    n = int(.4 * SR); p = (k ** 2).sum(1); q = [p[i:i + n].mean() for i in range(0, max(1, len(p) - n), n // 4)]; q = np.array(q) + 1e-12; L = -.691 + 10 * np.log10(q); g = q[L > -70]
    if not len(g): return -99.
    r = -.691 + 10 * np.log10(g.mean()) - 10; g = g[-.691 + 10 * np.log10(g) > r]; return float(-.691 + 10 * np.log10(g.mean()))

_R = {}
def reverb(x, t60, clair, boucle, avance=.02):
    """grande salle : premières réflexions puis queue de bruit dont les aigus s'éteignent plus vite"""
    k = (t60, clair)
    if k not in _R:
        r = np.random.default_rng(7); n = int(t60 * 1.25 * SR); t = np.arange(n) / SR; h = np.zeros((n, 2))
        for lo, hi, q in ((40, 250, 1.12), (250, 1000, 1.), (1000, 3500, .82 * clair + .1), (3500, 9000, .5 * clair)):
            b = sosfilt(butter(2, [lo, hi], "band", fs=SR, output="sos"), r.normal(0, 1, (n, 2)), axis=0); b *= np.sqrt((hi - lo) / (SR / 2) / (b ** 2).mean()); h += b * np.exp(-6.91 * t / (t60 * q))[:, None] * {40: .55, 250: 1., 1000: .85, 3500: .5}[lo]
        h *= np.minimum(1, t / .035)[:, None]; h /= np.sqrt(SR * t60 / 13.8); e = np.zeros((n, 2))
        for i in range(14): e[int((.007 + .075 * r.random() ** 1.2) * SR), i % 2] += (.32 - .016 * i) * r.choice([-1, 1])
        z = np.zeros((int(avance * SR), 2)); _R[k] = np.concatenate([z, h * 1.05 + e * .5])
    h = _R[k]; N = len(x)
    if boucle:
        H = np.zeros((N, 2)); np.add.at(H, np.arange(len(h)) % N, h); return np.fft.irfft(np.fft.rfft(x, axis=0) * np.fft.rfft(H, axis=0), N, axis=0)
    n = N + len(h); return np.fft.irfft(np.fft.rfft(x, n, axis=0) * np.fft.rfft(h, n, axis=0), n, axis=0)[:N]

@njit(cache=True)
def _limite(p, seuil, ra, rr):
    g = np.ones(len(p)); e = 1.0
    for i in range(len(p)):
        c = 1.0 if p[i] <= seuil else seuil / p[i]
        e = c + (e - c) * (ra if c < e else rr); g[i] = e
    return g
def maitre(M, niveau, boucle):
    """colle légère, niveau commun, plafond à -1 dB"""
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    M = M + .42 * filtre(M, 4200, "high", boucle, 1) + .2 * filtre(M, 110, "low", boucle, 1)
    for _ in range(2):
        p = np.sqrt(uniform_filter1d((M ** 2).sum(1), int(.12 * SR), mode="wrap" if boucle else "nearest")); s = np.percentile(p, 80); M = M / np.maximum(1, (p / s)[:, None]) ** .22
    M = M * 10 ** ((niveau - force(M)) / 20); p = maximum_filter1d(np.abs(M).max(1), int(.006 * SR), mode="wrap" if boucle else "nearest"); g = _limite(np.concatenate([p, p]) if boucle else p, .84, np.exp(-1 / (.0015 * SR)), np.exp(-1 / (.12 * SR))); g = g[len(p):] if boucle else g
    return np.clip(M * g[:, None], -.92, .92)

BORD = .1      # secondes répétées de chaque côté d'une boucle : le lecteur boucle à l'intérieur, sans couture
def ecrit(x, f, kbps=112, boucle=False, mono=False):
    if boucle: n = int(BORD * SR); x = np.concatenate([x[-n:], x, x[:n]])
    if mono: x = x.mean(1, keepdims=True)
    y = (np.clip(x, -1, 1) * 32767 + np.random.default_rng(0).uniform(-.5, .5, x.shape)).astype("<i2"); os.makedirs(os.path.dirname(os.path.abspath(f)), exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(SR), "-ac", str(x.shape[1]), "-i", "-", "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", f"{kbps}k", "-compression_level", "0", f], input=y.tobytes(), check=True)
