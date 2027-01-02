"""Banque d'instruments : lit les échantillons CC0 (VSCO 2 CE, VCSL), mesure la vraie hauteur, l'attaque et le niveau
de chaque note, et garde un index. Usage : python banque.py <dossier des dépôts>  (écrit index.pkl à côté)."""
import sys, os, re, glob, pickle, subprocess, warnings
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from scipy.io import wavfile
from scipy.signal import resample_poly
warnings.filterwarnings("ignore")
SR = 44100
NOTE = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
# nom : (dépôt, dossier, motif de fichier, accordé ?)
INSTR = {
 "violons": ("vsco", "Strings/Violin Section/susVib", "", 1), "violons_spic": ("vsco", "Strings/Violin Section/Spic", "", 1), "violons_pizz": ("vsco", "Strings/Violin Section/Pizz", "", 1), "violons_trem": ("vsco", "Strings/Violin Section/Trem", "", 1),
 "altos": ("vsco", "Strings/Viola Section/susvib", "", 1), "altos_spic": ("vsco", "Strings/Viola Section/spic", "", 1), "altos_pizz": ("vsco", "Strings/Viola Section/pizz", "", 1), "altos_trem": ("vsco", "Strings/Viola Section/trem", "", 1),
 "celli": ("vsco", "Strings/Cello Section/susvib", "", 1), "celli_spic": ("vsco", "Strings/Cello Section/spic", "", 1), "celli_pizz": ("vsco", "Strings/Cello Section/pizzT", "", 1), "celli_trem": ("vsco", "Strings/Cello Section/trem", "", 1),
 "basses": ("vsco", "Strings/Solo Contrabass/SusVib", "", 1), "basses_spic": ("vsco", "Strings/Solo Contrabass/Spic", "", 1), "basses_pizz": ("vsco", "Strings/Solo Contrabass/Pizz", "", 1),
 "cor": ("vsco", "Brass/F Horn/sus", "", 1), "cor_stac": ("vsco", "Brass/F Horn/stac", "", 1), "trompette": ("vsco", "Brass/Trumpet/sus", "", 1), "trompette_stac": ("vsco", "Brass/Trumpet/stac", "", 1),
 "trombone": ("vsco", "Brass/Tenor Trombone/sus", "", 1), "trombone_stac": ("vsco", "Brass/Tenor Trombone/stac", "", 1), "tuba": ("vsco", "Brass/Tuba/sus", "", 1), "tuba_stac": ("vsco", "Brass/Tuba/stac", "", 1),
 "flute": ("vsco", "Woodwinds/Flute/susvib", "", 1), "flute_stac": ("vsco", "Woodwinds/Flute/stac", "", 1), "hautbois": ("vsco", "Woodwinds/Oboe/Vib", "", 1), "hautbois_stac": ("vsco", "Woodwinds/Oboe/Stacc", "", 1),
 "clarinette": ("vsco", "Woodwinds/Clarinet/susLong", "", 1), "clarinette_stac": ("vsco", "Woodwinds/Clarinet/stac", "", 1), "basson": ("vsco", "Woodwinds/Bassoon/vib", "", 1), "basson_stac": ("vsco", "Woodwinds/Bassoon/stac", "", 1),
 "piccolo": ("vsco", "Woodwinds/Piccolo/Sus", "", 1),
 "harpe": ("vcsl", "Chordophones/Composite Chordophones/Concert Harp", "", 1), "dantranh": ("vcsl", "Chordophones/Zithers/Dan Tranh", "Normal|Pluck|Sus", 1), "psalterion": ("vcsl", "Chordophones/Zithers/Psaltery, Bowed and Plucked", "", 1),
 "verre": ("vcsl", "Idiophones/Friction Idiophones/Wine Glasses", "ain", 1), "kalimba": ("vcsl", "Idiophones/Plucked Idiophones/Kalimba, Kenya", "", 1), "kalimba2": ("vcsl", "Idiophones/Plucked Idiophones/Kalimba, Tanzania", "", 1),
 "glock": ("vcsl", "Idiophones/Struck Idiophones/Glockenspiel", "", 1), "carillon": ("vcsl", "Idiophones/Struck Idiophones/Hand Chimes", "", 1), "tubes": ("vcsl", "Idiophones/Struck Idiophones/Tubular Glockenspiel", "", 1), "cloches": ("vcsl", "Idiophones/Struck Idiophones/Tubular Bells 1", "", 1),
 "vibra": ("vcsl", "Idiophones/Struck Idiophones/Vibraphone", "soft|med|hard", 1), "vibra_arco": ("vcsl", "Idiophones/Struck Idiophones/Vibraphone", "bowed", 1), "marimba": ("vcsl", "Idiophones/Struck Idiophones/Marimba", "", 1), "xylo": ("vcsl", "Idiophones/Struck Idiophones/Xylophone", "", 1), "balafon": ("vcsl", "Idiophones/Struck Idiophones/Balafon", "", 1),
 "alto_bec": ("vcsl", "Aerophones/Edge-blown Aerophones/Baroque Alto Recorder", "SusVib", 1), "tenor_bec": ("vcsl", "Aerophones/Edge-blown Aerophones/Baroque Tenor Recorder", "SusVib", 1), "basse_bec": ("vcsl", "Aerophones/Edge-blown Aerophones/Baroque Bass Recorder", "SusVib", 1), "alto_bec_stac": ("vcsl", "Aerophones/Edge-blown Aerophones/Baroque Alto Recorder", "Stac", 1),
 "ocarina": ("vcsl", "Aerophones/Edge-blown Aerophones/Ocarina, Typical/Sustains", "SusVib", 1), "didgeridoo": ("vcsl", "Aerophones/Lip Aerophones/Didgeridoo", "", 0),
}
for n, d in dict(enclume="Anvil", arbre_cloches="Bell Tree", frein="Brake Drum", cymbales="Clash Cymbals 1", mains="Claps", claves="Claves", flexatone="Flexatone", gong="Gong 1", clochettes="Hand Bells, Nepalese", carillon_vent="Mark Trees", crecelle="Ratchet",
  maracas="Shaker, Small", maracas_g="Shaker, Large", fouet="Slapstick", grelots="Sleigh Bells", tambour_bois="Slit Drum", cymbale="Suspended Cymbal 1", tambourin="Tambourine 1", triangle="Triangles", vibraslap="Vibraslap", bois="Woodblock").items(): INSTR[n] = ("vcsl", "Idiophones/Struck Idiophones/" + d, "", 0)
for n, d in dict(grosse_caisse="Bass Drum 2", bongos="Bongos", congas="Conga", darbuka="Darbuka", tambour="Frame Drum", caisse="Snare Drum, Rope Tension", timbales="Timpani 1", tom="Tom 1", tom2="Tom 2").items(): INSTR[n] = ("vcsl", "Membranophones/Struck Membranophones/" + d, "", 0)
INSTR["ocean"] = ("vcsl", "Membranophones/Other Membranophones/Ocean Drum", "", 0)

def lire(f):
    """wav -> flottants stéréo 44,1 kHz"""
    sr, x = wavfile.read(f)
    x = x.astype(np.float32) / (np.iinfo(x.dtype).max if x.dtype.kind == "i" else 1)
    if x.ndim == 1: x = np.stack([x, x], 1)
    x = x[:, :2]
    if sr != SR:
        from math import gcd
        g = gcd(sr, SR); x = resample_poly(x, SR // g, sr // g, axis=0).astype(np.float32)
    return x

FUTS = {"1": 41.55, "2": 46.55, "3": 49.4, "4": 52.45, "5": 54.6}      # timbales : note du mode principal de chaque fût, mesurée (la quinte du dessus sonne parfois plus fort)
OCT = (-24, -12, 0, 12, 24, 36)
def pics(m):
    """spectre d'amplitude ; e(hz) = plus fort pic à moins d'un demi-ton"""
    n = min(len(m), SR); A = np.abs(np.fft.rfft(m[:n] * np.hanning(n), 4 * SR)); A /= A.max() + 1e-12
    return A, lambda f: 0. if f > 18000 or f < 18 else float(A[max(1, int(f * 4 * .972)):int(f * 4 * 1.029) + 2].max())

def octaves(m, nom):
    """note chaque octave possible : une bonne fondamentale a des harmoniques impaires et rien entre elles"""
    A, e = pics(m); R = []
    for o in OCT:
        f = 440 * 2 ** ((nom + o - 69) / 12); imp = e(f) + .6 * e(3 * f) + .4 * e(5 * f); sous = e(f / 2) + .6 * e(1.5 * f) + .4 * e(2.5 * f); pair = e(2 * f) + .5 * e(4 * f)
        R.append((imp - 1.4 * sous) / (imp + sous + .5 * pair + .02))
    return R

def justesse(m, k):
    """écart en cents, mesuré sur les premières harmoniques les plus nettes"""
    A, e = pics(m); f = 440 * 2 ** ((k - 69) / 12); c, w = [], []
    for h in (1, 2, 3, 4):
        a, b = int(f * h * 4 * .966), int(f * h * 4 * 1.035) + 2
        if b >= len(A) - 1 or a < 2: continue
        i = a + int(A[a:b].argmax()); y0, y1, y2 = np.log(A[i - 1:i + 2] + 1e-9); d = .5 * (y0 - y2) / (y0 - 2 * y1 + y2 - 1e-9)
        c.append(1200 * np.log2((i + np.clip(d, -1, 1)) / 4 / (f * h))); w.append(float(A[i]) / h)
    if not c: return 0.
    o = np.argsort(c); cw = np.cumsum(np.array(w)[o]); return float(np.array(c)[o][np.searchsorted(cw, cw[-1] / 2)])

def fiche(a):
    nom, f, accord = a
    try: x = lire(f)
    except Exception as e: return None
    m = x.mean(1); e = np.sqrt(np.convolve(m ** 2, np.ones(441) / 441, "same")); pic = float(e.max())
    if pic < 1e-5: return None
    deb = int(np.argmax(e > pic * .02)); deb0 = int(np.argmax(e > pic * .02)); att = deb0 + int(np.argmax(e[deb0:] > .5 * max(np.median(e[deb0:deb0 + int(1.5 * SR)]), .12 * pic))); fin = len(e) - int(np.argmax(e[::-1] > pic * .004))
    b = os.path.basename(f); d = dict(f=f, deb=max(0, deb - 60), att=att, fin=fin, pic=pic, rms=float(np.sqrt((m[att:att + SR // 2] ** 2).mean())), dur=(fin - deb) / SR)
    g = re.search(r"(?:^|_)([A-G])(#?)(-?\d)(?=[_.])", b)
    if g:
        cible = NOTE[g[1]] + (1 if g[2] else 0) + 12 * (int(g[3]) + 1); d["nom"] = cible
        if accord:
            d["oct"] = octaves(m[att + 1200:], cible); d["cs"] = [justesse(m[att + 1200:], cible + o) for o in OCT]
    v = re.search(r"_(?:v|vl)(\d)", b); w = re.search(r"_(ppp|pp|p|mp|mf|f|ff|fff)\d?[_.]|(quiet|soft|medium|med|loud|hard)", b)
    d["vel"] = int(v[1]) if v else {"ppp": 1, "pp": 1, "p": 1, "mp": 2, "mf": 2, "f": 3, "ff": 4, "fff": 4, "quiet": 1, "soft": 1, "medium": 2, "med": 2, "loud": 3, "hard": 3}.get((w[1] or w[2]) if w else "", 2)
    return nom, d

if __name__ == "__main__":
    D = sys.argv[1]; T = []
    for n, (dep, dos, mot, acc) in INSTR.items():
        F = [f for f in glob.glob(glob.escape(os.path.join(D, dep, dos)) + "/**/*.wav", recursive=True) if not mot or re.search(mot, f[len(D):])]
        T += [(n, f, acc) for f in sorted(F)]
    I = {}
    with ProcessPoolExecutor(4) as P:
        for r in P.map(fiche, T, chunksize=12):
            if r: I.setdefault(r[0], []).append(r[1])
    for n, L in I.items():                          # une seule octave par instrument : celle que ses notes désignent ensemble
        K = [d for d in L if "oct" in d]
        if not K: continue
        S = np.median([d["oct"] for d in K], 0); o = int(S.argmax())
        for d in K: d["k"] = d["nom"] + OCT[o]; d["cents"] = d["cs"][o]; d["v"] = d["oct"][o]; del d["oct"], d["cs"]
        K[0]["octave"] = (OCT[o], np.round(S, 2).tolist())
    for d in I.get("timbales", []): d["k"] = FUTS[re.search(r"Timpani(\d)", d["f"].split("/")[-1])[1]]; d["cents"] = 0.
    pickle.dump(I, open(os.path.join(D, "index.pkl"), "wb"))
    for n, L in I.items():
        K = [d for d in L if "k" in d]
        print(f"{n:15s} {len(L):4d}", (f"notes {min(d['k'] for d in K)}–{max(d['k'] for d in K)} octave {K[0].get('octave', '')} cents {np.median([abs(d['cents']) for d in K]):.0f} max {max(abs(d['cents']) for d in K):.0f}" if K else ""), f"durée {np.median([d['dur'] for d in L]):.1f}s attaque {np.median([(d['att']-d['deb'])/SR*1000 for d in L]):.0f}ms vel {sorted(set(d['vel'] for d in L))}")
