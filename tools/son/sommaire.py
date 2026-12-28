"""Complète sons.json avec la longueur exacte des musiques, des ambiances et des pièces jouées une fois.
Usage : python sommaire.py <dossier des MP3>. À relancer après musiques.py ou ambiances.py."""
import sys, os, json, subprocess
SR, BORD = 44100, .1                      # BORD : les boucles se répètent un peu à chaque bout (orchestre.py)
UNE_FOIS = ("victoire", "defaite", "versus", "combat")
D = sys.argv[1]; p = os.path.join(D, "sons.json"); J = json.load(open(p)) if os.path.exists(p) else {}
def longueur(f): return len(subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout) / 2 / SR
M, A, U = {}, {}, {}
for f in sorted(os.listdir(D)):
    n, ext = os.path.splitext(f)
    if ext != ".mp3" or n in ("interface", "jeu") or n.startswith("champion-"): continue
    s = longueur(os.path.join(D, f))
    if n in UNE_FOIS: U[n] = round(s, 3)
    elif n.startswith("ambiance-"): A[n[9:]] = round(s - 2 * BORD, 5)
    else: M[n] = round(s - 2 * BORD, 5)
J.update(musiques=M, ambiances=A, jingles=U)
json.dump(J, open(p, "w"), separators=(",", ":"), sort_keys=True)
print(M, A, U, sep="\n")
