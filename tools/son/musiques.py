"""Musiques de Luxeria, composées pour le jeu : un seul thème (la ré mi fa#, puis si la), décliné par lieu.
Usage : BANQUE=<dossier> python musiques.py <sortie> [noms…]. Chaque terrain a deux pistes de même longueur : le calme et la tension."""
import sys, time
from orchestre import *
from concurrent.futures import ProcessPoolExecutor

SCINT = r"Hit_v1|Hit_v2"
def montee(o, t, bpm, db=-12, quoi="2s"):
    """cymbale qui enfle et culmine au temps t"""
    d = {"1.5s": 1.5, "2s": 2., "4s": 4., "7.5s": 7.5}[quoi]; o.joue("cymbale", [(t - d * bpm / 60, 8, None, 1.)], db=db, fixe="cresc_" + quoi, rev=.45, jeu=0, bus="cymbales", hp=300)
def roule(o, t, d, note, db=-8, f=.7):
    """roulement de timbale qui enfle jusqu'au temps t + d"""
    n = int(d * 6); o.joue("timbales", [(t + i * d / n, d / n * 2, [note], (.25 + .75 * i / n) * f) for i in range(n)], db=db, rev=.4, fixe="Hit", jeu=.004, bus="timbales")

# ---------------------------------------------------------------- accueil
def theme():
    o = Orchestre(80, 128, graine=3)
    A = "D | G/D | Bm7 | A/C# | D/F# | G | Em7 A7 | D"; B = "Bm | F#m | G | D | Em | F#m | G | Asus4 A"; C = "D | G/B | Bm7 | A/C# | D/F# | G | Em7 A7 | Bm A/C#"; Z = "Gmaj7 | D/F# | Em7 | D | Gmaj7 | F#m7 | Em7 | A7sus4"
    g = suite(32, A, B, C, Z)
    P = "A4:1.5 D5:.5 E5:1 F#5:1 | B5:2 A5:2 | F#5:1.5 E5:.5 D5:1 B4:1 | E5:4 | A4:1.5 D5:.5 E5:1 F#5:1 | B5:1.5 C#6:.5 D6:1 A5:1 | G5:1.5 F#5:.5 E5:1 C#5:1 | D5:4"
    Q = "D4:2 C#4:1 D4:1 | A3:3 C#4:1 | B3:2 A3:1 B3:1 | F#3:3 A3:1 | G3:1 A3:1 B3:1 D4:1 | C#4:2 F#4:2 | E4:1 D4:1 B3:2 | D4:2 C#4:2"
    vie = [(0, .7), (32, .8), (60, .95), (64, 1.), (92, .95), (100, .7), (127, .62)]
    o.joue("flute", P, db=0, pan=-.12, rev=.36, v=.62); o.joue("hautbois", "-:16 | F#4:1.5 A4:.5 A4:1 D5:1 | D5:2 E5:2 | B4:2 G4:1 A4:1 | F#4:4", db=-7, pan=.18, rev=.36, v=.55)
    o.joue("cor", decale(lit(Q)[0], 32), db=1, pan=-.25, rev=.42, v=.6)
    o.joue("clarinette", decale(lit("-:4 | -:1 C#5:.5 F#5:.5 A5:1 F#5:1 | -:4 | -:1 A4:.5 D5:.5 F#5:1 E5:1 | -:4 | -:4 | B4:1 D5:1 G5:2 | -:4")[0], 32), db=-4, pan=.22, rev=.36, v=.6); o.joue("flute", decale(lit("-:28 | -:2 E5:.5 F#5:.5 G5:.5 A5:.5")[0], 32), db=-2, rev=.36, v=.7)
    o.joue("violons", decale(lit(P)[0], 64), db=2, pan=-.3, rev=.3, v=.85); o.joue("violons", decale(lit(P)[0], 64, -12), db=-3, pan=-.15, rev=.3, v=.8, bus="violons2"); o.joue("cor", decale(lit(P)[0], 64, -12), db=-1, pan=-.25, rev=.42, v=.8)
    o.joue("trompette", decale(lit("-:16 | A4:1.5 D5:.5 E5:1 F#5:1 | B4:2 D5:2 | B4:2 G4:1 A4:1 | F#4:2 E4:2")[0], 64), db=-6, pan=.25, rev=.4, v=.6)
    o.joue("celli", decale(lit("F#3:2 A3:2 | B3:2 D4:2 | D4:2 C#4:1 B3:1 | C#4:3 A3:1 | A3:2 F#3:2 | G3:2 B3:2 | B3:2 G3:2 | D3:2 C#3:2")[0], 64), db=-3, pan=.3, rev=.3, v=.75)
    o.joue("harpe", arpege(g, [0, 2, 3, 4, 5, 4, 3, 2], .5, 38), db=-6, pan=.28, rev=.34, v=.6, dyn=vie, lache=.9)
    o.joue("altos", nappe([q for q in g if q[0] >= 16], 3, 53, 70), db=-13, pan=.2, rev=.34, v=.55, dyn=vie, lache=.35); o.joue("celli", nappe([q for q in g if 16 <= q[0] < 64 or q[0] >= 96], 2, 45, 60), db=-14, pan=.32, rev=.34, v=.5, dyn=vie, lache=.35)
    o.joue("basses", basse([q for q in g if q[0] >= 16], 31), db=-9, pan=.12, rev=.24, v=.6, dyn=vie, lache=.3)
    o.joue("trombone", nappe([q for q in g if 64 <= q[0] < 96], 3, 46, 62), db=-13, pan=.35, rev=.42, v=.5)
    o.joue("verre", [(0, 8, [81], 1), (8, 8, [78], .9), (96, 8, [83], .9), (104, 8, [81], .9), (112, 8, [83], .9)], db=-21, pan=-.4, rev=.5, v=.5, lache=.8)
    o.joue("carillon", "D5:4*1.2 -:4 F#5:4 -:4 A5:4 -:4 G5:4 D5:4 | -:32 | D6:4 -:4 D6:4 -:4 A5:4 -:4 B5:4 A5:4 | F#6:4*1.1 A5:4 E6:4 D6:4 F#6:4 A5:4 B5:4 D6:4", db=-13, pan=.35, rev=.45, v=.6, lache=1.4)
    o.joue("glock", decale(lit("-:1 F#5:.5 G5:.5 A5:2 | -:4 | -:1 E5:.5 F#5:.5 G5:2 | D5:4 | -:1 F#5:.5 G5:.5 A5:1 D6:1 | C#6:4 | -:1 G5:.5 A5:.5 B5:1 G5:1 | E5:4")[0], 96), db=-13, pan=-.3, rev=.48, v=.55, oct=1, lache=1.2)
    o.joue("flute", decale(lit("F#5:4 | A5:2 F#5:2 | G5:3 E5:1 | F#5:4 | B4:2 D5:2 | C#5:3 E5:1 | D5:2 B4:2 | A4:4*.8")[0], 96), db=-5, pan=-.12, rev=.4, v=.5)
    roule(o, 60, 4, 45, -9); montee(o, 64, 80, -11, "4s")
    o.joue("timbales", decale(lit("D3:4*1.1 -:4 B2:4*.8 -:4 D3:4 G2:4 A2:3 A2:1*.7 B2:4*.8")[0], 64), db=-8, rev=.42, v=.75, fixe="Hit", bus="timbales")
    o.joue("grosse_caisse", [(64, 4, None, 1.), (80, 4, None, .8)], db=-8, rev=.4, fixe="hit_(mf|mp)", v=.6); o.joue("triangle", [(t, 2, None, .5) for t in range(64, 96, 4)], db=-22, pan=.4, rev=.4, fixe="Triangle3_Hit_")
    return dict(theme=(o.mixe((2.5, .9), -18), 112))

# ---------------------------------------------------------------- Vallée : 6/8, matin clair (temps = croche)
def vallee():
    A = "G | C/G | G | D/F# | Em | C | Am7 D | G"; A2 = "G | C/G | G | D/F# | Em | C | Am7 D | G D"; B = "Em | Bm | C | G/B | Am | Em | F | D"; I = "G | C | G/B | D | Em | C | Am7 | D7sus4 D7"
    g = suite(48, A, A2, B, A, I, mesure=6.); N = 240
    M = "D5:3 B4:2 C5:1 | D5:2 E5:1 D5:3 | D5:1 E5:1 F#5:1 G5:3 | F#5:2 E5:1 D5:3 | B4:3 E5:2 D5:1 | C5:2 D5:1 E5:3 | D5:2 C5:1 B4:2 A4:1 | G4:6"
    T = "G5:3 F#5:2 E5:1 | D5:3 B4:3 | E5:2 D5:1 C5:3 | D5:6 | C5:2 D5:1 E5:3 | G5:2 F#5:1 E5:3 | A5:3 F5:3 | F#5:3 A5:3"
    H = "D4:2 G4:1 A4:2 B4:1 | E5:3 D5:3 | B4:2 A4:1 G4:3 | A4:6 | D4:2 G4:1 A4:2 B4:1 | E5:2 D5:1 C5:3 | C5:2 B4:1 A4:3 | A4:3 F#4:3"
    o = Orchestre(216, N, graine=5)
    o.joue("ocarina", M, db=-1, pan=-.12, rev=.32, v=.7); o.joue("alto_bec", decale(lit(M)[0], 48, 12), db=-4, pan=-.12, rev=.32, v=.7); o.joue("clarinette", decale(lit("B4:3 G4:2 A4:1 | G4:3 G4:3 | B4:1 C5:1 D5:1 B4:3 | A4:3 F#4:3 | G4:3 G4:2 F#4:1 | E4:3 G4:3 | F#4:2 A4:1 F#4:3 | G4:3 A4:3")[0], 48), db=-6, pan=.2, rev=.3, v=.55)
    o.joue("violons", decale(lit(T)[0], 96), db=-2, pan=-.28, rev=.32, v=.6); o.joue("hautbois", decale(lit(T)[0], 96), db=-8, pan=.1, rev=.32, v=.5)
    o.joue("ocarina", decale(lit(M)[0], 144), db=-2, pan=-.12, rev=.32, v=.7); o.joue("violons", decale(lit(M)[0], 144, 12), db=-10, pan=-.28, rev=.34, v=.5, bus="violons2")
    o.joue("cor", decale(lit(H)[0], 192), db=0, pan=-.25, rev=.42, v=.6); o.joue("flute", decale(lit("-:6 | -:3 G5:1 A5:1 B5:1 | D6:3 B5:3 | -:3 A5:1 F#5:1 A5:1 | G5:6 | -:3 G5:1 E5:1 G5:1 | A5:3 C6:3 | D6:3 C6:3")[0], 192), db=-6, pan=.15, rev=.38, v=.5)
    o.joue("basses_pizz", [(t + q, 2, [31 + (b - 31) % 12 + (7 if q % 6 and d == 6 else 0)], 1 if q % 6 == 0 else .7) for t, d, b, K in g for q in range(0, int(d), 3)], db=-7, pan=.1, rev=.2, v=.7)
    v3 = nappe(g, 3, 55, 72); o.joue("altos_pizz", [(t + q, 1, K, .8 if q % 3 == 1 else .6) for t, d, K, f in v3 for q in range(int(d)) if q % 3], db=-15, pan=.28, rev=.24, v=.6); o.joue("violons_pizz", [(t + q, 1, [K[-1] + 12], .7) for t, d, K, f in v3 for q in range(int(d)) if q % 6 == 5], db=-15, pan=-.35, rev=.26, v=.6)
    o.joue("harpe", arpege(g, [0, 3, 4, 5, 6, 5], 1, 43), db=-10, pan=.35, rev=.32, v=.55, lache=.7, dyn=[(0, .8), (96, 1), (240, .9)]); o.joue("altos", nappe([q for q in g if q[0] >= 96], 2, 55, 69), db=-19, pan=.2, rev=.34, v=.45); o.joue("celli", nappe([q for q in g if q[0] >= 96], 1, 45, 57), db=-16, pan=.3, rev=.3, v=.5)
    o.joue("tambourin", frappes("7..4.5" * 40, 1), db=-24, pan=.35, rev=.25, v=.55, fixe="Hit|Shake"); o.joue("tambour", frappes("8..5..8..5.4" * 20, 1), db=-15, pan=-.1, rev=.25, v=.6, fixe="HDrumL_Hit_|HDrumS_HitM"); o.joue("maracas", frappes("635536" * 40, 1), db=-29, pan=-.4, rev=.15, v=.6, fixe="Low|High")
    o.joue("glock", [(t, 3, [79], .6) for t in range(0, N, 24)] + [(t + 9, 3, [83], .5) for t in range(0, N, 24)], db=-20, pan=-.3, rev=.45, v=.5, oct=1, lache=1.); o.joue("carillon_vent", [(94, 12, None, .6), (190, 12, None, .6)], db=-22, pan=.3, rev=.4, fixe="asc1|slowAsc")
    a = o.mixe((1.8, .95), -19)
    o = Orchestre(216, N, graine=6); r = nappe(g, 3, 55, 72)
    o.joue("altos_spic", [(t + q, 1, [K[(q * 2) % 3]], 1. if q % 3 == 0 else .62) for t, d, K, f in r for q in range(int(d))], db=-6, pan=.25, rev=.22, v=.7); o.joue("celli_spic", [(t + q, 1, [36 + (b - 36) % 12 + (0 if q % 3 == 0 else 12)], 1. if q % 3 == 0 else .6) for t, d, b, K in g for q in range(int(d)) if q % 3 != 1], db=-5, pan=.3, rev=.2, v=.75)
    o.joue("tom2", frappes("9..5.69.75..", 1, 20), db=-9, pan=-.15, rev=.3, v=.65, fixe="HitS"); o.joue("tambour", frappes("9.45.49.4564", 1, 20), db=-9, pan=.15, rev=.25, v=.7, fixe="Hit_"); o.joue("grosse_caisse", frappes("8...........", 1, 20), db=-10, rev=.3, v=.6, fixe="hit_m"); o.joue("cor", basse(g, 43), db=-9, pan=-.25, rev=.42, v=.55); o.joue("tambourin", frappes("5.36.3", 1, 40), db=-20, pan=.4, rev=.2, v=.7, fixe="Hit|Shake")
    return dict(vallee=(a, 96), vallee_tension=(o.mixe((1.8, .95), -21, TENDU), 72))

# ---------------------------------------------------------------- Royaume : noble et nostalgique
def royaume():
    A = "Dm | Bb | Gm7 | C | F/A | Bb | Gm A7 | Dm"; B = "F | C/E | Dm | Bb | F/A | Bb | Gm7 C7 | F A7"; C = "Dm | Bb | Gm7 | C | F/A | Bb | Gm A7 | D A7sus4"
    g = suite(32, A, B, C); N = 96
    M = "A3:1.5 D4:.5 E4:1 F4:1 | Bb4:2 A4:2 | G4:1.5 F4:.5 D4:1 F4:1 | E4:3 C4:1 | C4:1.5 F4:.5 G4:1 A4:1 | D5:2 C5:2 | Bb4:1.5 A4:.5 G4:1 E4:1 | D4:4"
    T = "A4:2 C5:1 F5:1 | G5:3 F5:.5 E5:.5 | F5:2 D5:1 A4:1 | D5:3 C5:.5 Bb4:.5 | A4:2 C5:1 F5:1 | G5:1.5 F5:.5 D5:2 | Bb4:1 D5:1 C5:1 E5:1 | F5:2 E5:2"
    o = Orchestre(84, N, graine=8)
    o.joue("celli", M, db=2, pan=.22, rev=.32, v=.75); o.joue("cor", decale(lit(T)[0], 32, -12), db=0, pan=-.25, rev=.42, v=.65); o.joue("hautbois", decale(lit(T)[0], 32), db=-6, pan=.12, rev=.36, v=.55); o.joue("trompette", decale(lit("-:16 | A4:2 C5:1 F5:1 | D5:2 Bb4:2 | Bb4:2 G4:1 Bb4:1 | A4:2 A4:2")[0], 32), db=-9, pan=.28, rev=.45, v=.45)
    o.joue("violons", decale(lit(M)[0][:-1] + [(28, 4, [midi("F#4")], 1)], 64, 12), db=1, pan=-.3, rev=.32, v=.75); o.joue("celli", decale(lit(M)[0][:-1] + [(28, 4, [midi("D4")], 1)], 64), db=-4, pan=.22, rev=.32, v=.65)
    o.joue("harpe", arpege(g, [0, 2, 3, 4, 5, 4, 3, 2], .5, 38), db=-8, pan=.35, rev=.34, v=.55, lache=.8); o.joue("altos", nappe(g, 3, 53, 69), db=-15, pan=.15, rev=.34, v=.5, lache=.35); o.joue("violons", nappe([q for q in g if 32 <= q[0] < 64], 2, 65, 77), db=-19, pan=-.35, rev=.36, v=.4, bus="violons2")
    o.joue("basses", basse(g, 29), db=-9, pan=.1, rev=.24, v=.55, lache=.3); o.joue("trombone", nappe([q for q in g if q[0] >= 32], 2, 46, 60), db=-18, pan=.35, rev=.42, v=.4); o.joue("basson", basse([q for q in g if 32 <= q[0] < 64], 41), db=-14, pan=-.1, rev=.3, v=.5)
    o.joue("timbales", "D3:4*.8 -:12 A2:4*.7 -:8 D3:4*.7 F2:4 -:12 A2:4*.7 -:8 C3:2 A2:2 D3:4 -:12 A2:4*.8 -:8 D3:2 A2:2", db=-12, rev=.42, v=.6, fixe="Hit", bus="timbales"); o.joue("caisse", frappes("6..34.4.6..34.44", .5, 8), db=-25, pan=.1, rev=.35, v=.4, fixe="low_ns", dyn=[(0, 0), (31, 0), (32, 1), (96, 1)])
    o.joue("cloches", [(0, 6, [62], .8), (32, 6, [65], .8), (64, 6, [62], .8)], db=-15, pan=-.4, rev=.55, v=.5, lache=2.); o.joue("carillon", "F5:4 -:4 D5:4 E5:4 A5:4 -:4 -:4 A5:4 | -:32 | A5:4 -:4 F5:4 G5:4 C6:4 -:4 -:4 F#5:4", db=-17, pan=.4, rev=.48, v=.5, lache=1.3); montee(o, 64, 84, -17, "4s"); montee(o, 32, 84, -20, "2s")
    a = o.mixe((2.8, .85), -19)
    o = Orchestre(84, N, graine=9); r = nappe(g, 3, 60, 76)
    o.joue("celli_spic", [(t + q * .5, .5, [36 + (b - 36) % 12 + (12 if q % 4 == 3 else 0)], 1. if q % 2 == 0 else .6) for t, d, b, K in g for q in range(int(d * 2))], db=-5, pan=.3, rev=.22, v=.75); o.joue("violons_spic", [(t + q * .5, .5, [K[(0, 1, 2, 1)[q % 4]]], 1. if q % 4 == 0 else .6) for t, d, K, f in r for q in range(int(d * 2))], db=-9, pan=-.3, rev=.25, v=.65)
    o.joue("caisse", frappes("9.346.467.346.66" + "9.346.467.669999", .25, 12), db=-11, pan=.1, rev=.32, v=.6, fixe="(low|hi)_sn"); o.joue("timbales", [(t + q, 1, [41 + (b - 41) % 12], f) for t, d, b, K in g for q, f in ((0, 1.), (1.5, .6), (3, .7)) if q < d], db=-8, rev=.4, v=.7, fixe="Hit", bus="timbales"); o.joue("grosse_caisse", frappes("8.......5.......", .5, 12), db=-9, rev=.35, v=.6, fixe="hit_m")
    o.joue("trompette_stac", [(t + q, .5, [K[-1], K[-2]], f) for t, d, K, f0 in r for q, f in ((0, 1.), (.75, .6), (1, .8)) if t % 8 >= 4 and q < d], db=-10, pan=.25, rev=.4, v=.6); o.joue("cor", nappe(g, 2, 50, 64), db=-11, pan=-.25, rev=.42, v=.55)
    return dict(royaume=(a, 96), royaume_tension=(o.mixe((2.8, .85), -21, TENDU), 72))

# ---------------------------------------------------------------- Forêt : lumière filtrée, sanctuaire oublié
def foret():
    A = "Em | Em | A/E | Em | Em | Am7 | C | D"; B = "G | D/F# | Em7 | A | C | D | Em | Em"; C = "Cmaj7 | Bm7 | Am7 | Em | Cmaj7 | F#m7b5 | B7sus4 | B7"
    g = suite(32, A, B, C); N = 96
    M = "-:1 B4:1 E5:1 F#5:1 | G5:2.5 F#5:.5 E5:1 -:1 | C#5:3 E5:1 | B4:4 | -:1 B4:1 E5:1 G5:1 | A5:2.5 G5:.5 E5:1 -:1 | G5:2 E5:2 | F#5:3 -:1"
    T = "D5:1.5 G5:.5 A5:1 B5:1 | A5:3 F#5:1 | G5:1.5 F#5:.5 E5:1 B4:1 | C#5:4 | E5:1.5 D5:.5 C5:1 E5:1 | A5:2 F#5:2 | E5:4 | -:4"
    U = "E3:1.5 G3:.5 B3:1 E4:1 | D4:3 B3:1 | C4:1.5 B3:.5 A3:2 | G3:2 E3:2 | E3:1.5 G3:.5 B3:1 G4:1 | F#4:2 E4:1 C4:1 | B3:2 E4:2 | D#4:2 F#4:2"
    o = Orchestre(74, N, graine=11)
    o.joue("tenor_bec", M, db=-1, pan=-.1, rev=.45, v=.6); o.joue("alto_bec", decale(lit(T)[0], 32), db=-4, pan=-.1, rev=.45, v=.6); o.joue("basse_bec", decale(lit("B4:2 D5:2 | F#4:4 | B4:2 G4:2 | A4:4 | G4:2 G4:2 | F#4:4 | G4:4 | B4:4")[0], 32), db=-10, pan=.2, rev=.42, v=.5); o.joue("celli", decale(lit(U)[0], 64), db=0, pan=.2, rev=.36, v=.65)
    K8 = [0, 4, 2, 5, 3, 4, 2, 6]; o.joue("kalimba", [(t + q * .5, .5, [min(83, max(59, k))], (1., .6, .75, .55, .9, .6, .75, .6)[q % 8]) for t, d, b, K in g for q in range(int(d * 2)) for k in [([x for x in range(59, 84) if x % 12 in K][K8[q % 8] % len([x for x in range(59, 84) if x % 12 in K])])]], db=-9, pan=.3, rev=.36, v=.7, lache=.9)
    o.joue("marimba", [(t + q, .8, [40 + (b - 40) % 12 + (0, 7, 12)[i]], f) for t, d, b, K in g for i, (q, f) in enumerate(((0, 1.), (1.5, .6), (2.5, .7)))], db=-11, pan=-.25, rev=.34, v=.55); o.joue("harpe", [(t, 3, [k for k in range(64, 90) if k % 12 in K][1:5:1][i:i + 1], .7) for t0, d, b, K in g for i in range(4) for t in [t0 + 2 + i * .25] if t0 % 8 == 4], db=-12, pan=.4, rev=.42, v=.5, lache=1.)
    o.joue("verre", [(t, 8, [k], .8) for t, k in ((0, 83), (8, 81), (16, 83), (24, 79), (32, 83), (40, 79), (48, 79), (56, 83), (64, 83), (72, 79), (80, 79), (88, 81))], db=-23, pan=-.45, rev=.55, v=.5, lache=.9); o.joue("altos_trem", nappe(g, 2, 55, 67), db=-23, pan=.3, rev=.4, v=.3, lache=.5); o.joue("violons", [(64, 8, [76], .5), (72, 8, [79], .5), (80, 8, [76], .5), (88, 8, [75], .5)], db=-19, pan=-.35, rev=.42, v=.35, lache=.6)
    o.joue("basses", basse(g, 28), db=-11, pan=.1, rev=.28, v=.5, lache=.4); o.joue("vibra_arco", [(t, 7, [k], .7) for t, k in ((4, 76), (20, 83), (36, 74), (52, 76), (68, 78), (84, 81))], db=-21, pan=.45, rev=.5, v=.5, lache=1.2)
    o.joue("tambour_bois", frappes("5..3..4.....3...", .5, 12), db=-20, pan=-.3, rev=.35, v=.5); o.joue("maracas_g", frappes("4...3...", .5, 24), db=-27, pan=.35, rev=.25, v=.5, fixe="Shake"); o.joue("carillon_vent", [(30, 10, None, .5), (62, 12, None, .5), (94, 10, None, .5)], db=-24, pan=-.35, rev=.5, fixe="slow|random")
    a = o.mixe((2.6, .7), -19)
    o = Orchestre(74, N, graine=12); r = nappe(g, 3, 52, 68)
    o.joue("basses_pizz", [(t + q, .5, [28 + (b - 28) % 12 + k], f) for t, d, b, K in g for q, k, f in ((0, 0, 1.), (.75, 0, .6), (1.5, 12, .7), (2, 0, .9), (2.75, 7, .6), (3.5, 12, .7))], db=-4, pan=.1, rev=.22, v=.75); o.joue("celli_spic", [(t + q * .25, .25, [K[(0, 2, 1, 2)[q % 4]]], (1., .5, .6, .8, .5, .6, .9, .5)[q % 8]) for t, d, K, f in r for q in range(int(d * 4)) if q % 8 not in (1, 5)], db=-9, pan=.3, rev=.25, v=.65)
    o.joue("tambour_bois", frappes("9..5..7.4.6.7.5.", .25, 24), db=-10, pan=-.25, rev=.28, v=.7); o.joue("congas", frappes("7.34.46.7.34.665", .25, 24), db=-11, pan=.25, rev=.25, v=.65, fixe="Tumba_HitN|Conga_HitN"); o.joue("tambour", frappes("9.....4.8...5...", .25, 24), db=-9, rev=.3, v=.7, fixe="HDrumL_Hit_"); o.joue("maracas", frappes("5243524352435264", .25, 24), db=-23, pan=.4, rev=.15, v=.6, fixe="Low|High"); o.joue("basson", basse(g, 41), db=-13, pan=-.2, rev=.34, v=.5)
    return dict(foret=(a, 96), foret_tension=(o.mixe((2.6, .7), -21, TENDU), 72))

# ---------------------------------------------------------------- Arène : crépuscule, tambours, chœur de cuivres
def arene():
    A = "Cm | Ab | Fm | G | Cm | Ab | Fm G | Cm"; B = "Db | Cm | Db | Cm | Fm | Cm | Db | G"; C = "Cm | Ab | Bb | Cm | Ab | Bb | G | G7"; D = "Cm | Cm | Ab | Ab | Fm | Fm | G | G"
    g = suite(32, D, A, B, C); N = 128
    M = "G3:1.5 C4:.5 D4:1 Eb4:1 | Ab4:2 G4:2 | F4:1.5 Eb4:.5 C4:1 Ab3:1 | D4:3 B3:1 | G3:1.5 C4:.5 D4:1 Eb4:1 | C5:2 Ab4:2 | Ab4:1.5 G4:.5 F4:1 D4:1 | C4:4"
    T = "F4:1 Ab4:1 Db5:2 | C5:2 G4:2 | F4:1 Ab4:1 Db5:1 F5:1 | Eb5:2 C5:2 | Ab4:1.5 G4:.5 F4:1 C5:1 | G4:3 Eb4:1 | F4:1 Ab4:1 Db5:2 | D5:2 B4:2"
    U = "C5:1.5 Eb5:.5 G5:2 | F5:1 Eb5:1 C5:2 | D5:1.5 F5:.5 Bb5:2 | G5:4 | C5:1.5 Eb5:.5 Ab5:2 | F5:1 D5:1 Bb4:2 | B4:2 D5:2 | F5:2 D5:2"
    o = Orchestre(100, N, graine=14)
    o.joue("cor", decale(lit(M)[0], 32), db=1, pan=-.22, rev=.45, v=.7); o.joue("trombone", decale(lit(M)[0], 32, -12), db=-7, pan=.3, rev=.42, v=.55); o.joue("clarinette", decale(lit(T)[0], 64), db=-3, pan=.15, rev=.42, v=.6); o.joue("violons", decale(lit(T)[0], 64), db=-7, pan=-.3, rev=.4, v=.5); o.joue("violons", decale(lit(U)[0], 96), db=-1, pan=-.3, rev=.4, v=.7); o.joue("celli", decale(lit(U)[0], 96, -24), db=-6, pan=.25, rev=.36, v=.7)
    o.joue("cloches", [(0, 7, [60], 1.), (16, 7, [68], .8), (48, 7, [60], .8), (64, 7, [61], .9), (80, 7, [65], .8), (96, 7, [60], .9), (120, 7, [67], .8)], db=-10, pan=-.35, rev=.6, v=.6, lache=2.5)
    o.joue("celli_spic", [(t + q * .5, .5, [36 + (b - 36) % 12 + dk], f) for t, d, b, K in g for q in range(int(d * 2)) for dk, f in [((0, 0, None, 12, None, 0, 7, None)[q % 8], (1., .6, 0, .8, 0, .7, .6, 0)[q % 8])] if dk is not None], db=-9, pan=.3, rev=.28, v=.65); o.joue("basses", basse(g, 28), db=-9, pan=.1, rev=.28, v=.55, lache=.3)
    o.joue("altos_trem", nappe(g, 2, 55, 68), db=-19, pan=.25, rev=.42, v=.4, lache=.4); o.joue("tuba", basse([q for q in g if q[0] >= 32], 34), db=-15, pan=.2, rev=.4, v=.45); o.joue("trombone", nappe([q for q in g if q[0] >= 64], 2, 48, 60), db=-17, pan=.35, rev=.42, v=.4, bus="trombone2")
    o.joue("didgeridoo", [(t, 8, [60 + 0], .8) for t in (0, 16, 64, 80)], db=-20, pan=-.2, rev=.35, fixe="Sus", v=.6, lp=900); o.joue("grosse_caisse", frappes("8.....5.7.......", .5, 16), db=-9, rev=.4, v=.6, fixe="hit_(mf|mp|f)"); o.joue("tom2", frappes("....5.....4.6.5.", .5, 16), db=-13, pan=.25, rev=.35, v=.55, fixe="HitS"); o.joue("tambour", frappes("....4...6..4....", .5, 16), db=-13, pan=-.3, rev=.35, v=.55, fixe="HDrumL_Hit")
    o.joue("gong", [(0, 16, None, .5), (64, 16, None, .5)], db=-21, rev=.5, fixe="gong_(mf|p)"); o.joue("vibra_arco", [(t, 7, [k], .7) for t, k in ((8, 84), (24, 80), (72, 77), (88, 77), (104, 80), (112, 79))], db=-21, pan=.45, rev=.55, v=.5, lache=1.4); montee(o, 32, 100, -17, "4s"); montee(o, 96, 100, -16, "4s"); roule(o, 92, 4, 43, -13)
    a = o.mixe((3.2, .75), -19)
    o = Orchestre(100, N, graine=15); r = nappe(g, 3, 60, 77)
    o.joue("violons_spic", [(t + q * .25, .25, [K[(0, 1, 2, 1, 0, 2, 1, 2)[q % 8]]], 1. if q % 4 == 0 else .55) for t, d, K, f in r for q in range(int(d * 4))], db=-8, pan=-.3, rev=.28, v=.65); o.joue("altos_spic", [(t + q * .5, .5, [K[0] - 12], 1. if q % 2 == 0 else .65) for t, d, K, f in r for q in range(int(d * 2))], db=-10, pan=.25, rev=.28, v=.7)
    o.joue("tom2", frappes("9..5.69...7.6677", .25, 32), db=-7, pan=.2, rev=.32, v=.7, fixe="HitS"); o.joue("tom", frappes("..6...5..67...56", .25, 32), db=-10, pan=-.25, rev=.32, v=.65, fixe="HitS"); o.joue("grosse_caisse", frappes("9.....6.8.......", .25, 32), db=-7, rev=.35, v=.7, fixe="hit_(f|mf)"); o.joue("caisse", frappes("....7..3....8.34", .25, 32), db=-13, pan=.05, rev=.35, v=.6, fixe="low_(sn|ns)"); o.joue("enclume", frappes("............6...", .5, 16), db=-20, pan=.4, rev=.45, v=.5, fixe="Hit1|Hit2")
    o.joue("trombone_stac", [(t + q, .5, [K[0] - 12, K[1] - 12], f) for t, d, K, f0 in r for q, f in ((0, 1.), (1.5, .7), (2.5, .8)) if q < d and t % 16 < 12], db=-10, pan=.3, rev=.42, v=.6); o.joue("cor", nappe(g, 2, 51, 65), db=-12, pan=-.25, rev=.45, v=.6)
    return dict(arene=(a, 96), arene_tension=(o.mixe((3.2, .75), -21, TENDU), 72))

# ---------------------------------------------------------------- draft et avant-match
def draft():
    A = "Bm | Bm | G | A | Bm | Em | G | F#7sus4"; B = "D | A/C# | Bm | G | Em | Bm | G | A"; g = suite(32, A, B); r = nappe(g, 3, 59, 74)
    o = Orchestre(108, 64, graine=17)
    o.joue("violons_pizz", [(t + q * .5, .5, [K[(0, 1, 2, 1, 2, 0, 1, 2)[q % 8]]], 1. if q % 4 == 0 else .65) for t, d, K, f in r for q in range(int(d * 2))], db=-7, pan=-.28, rev=.28, v=.65); o.joue("marimba", [(t + q, .5, [k - 12 for k in K[:2]], f) for t, d, K, f0 in r for q, f in ((.5, .7), (1.5, .8), (2.75, .6), (3.5, .7)) if q < d], db=-11, pan=.3, rev=.28, v=.55); o.joue("basses_pizz", [(t + q, 1, [31 + (b - 31) % 12 + k], f) for t, d, b, K in g for q, k, f in ((0, 0, 1.), (1.5, 0, .6), (2, 7, .8), (3.5, 12, .5)) if q < d], db=-6, pan=.1, rev=.22, v=.7)
    o.joue("clarinette", "F#4:1.5 B4:.5 C#5:1 D5:1 | F#5:3 -:1 | -:4 | -:4 | F#4:1.5 B4:.5 C#5:1 D5:1 | G5:2 E5:1 -:1 | -:4 | -:4", db=-3, pan=.12, rev=.34, v=.55); o.joue("flute", "-:8 | D5:.5 B4:.5 D5:.5 G5:.5 F#5:1 D5:1 | E5:3 -:1 | -:8 | D5:.5 B4:.5 D5:.5 G5:.5 B5:1 G5:1 | F#5:2 E5:1 C#5:1", db=-5, pan=-.15, rev=.36, v=.55)
    o.joue("cor", decale(lit("A3:1.5 D4:.5 E4:1 F#4:1 | A4:2 E4:2 | F#4:1.5 E4:.5 D4:1 B3:1 | D4:4 | G3:1.5 B3:.5 E4:1 G4:1 | F#4:3 D4:1 | D4:2 E4:1 G4:1 | E4:4")[0], 32), db=0, pan=-.22, rev=.42, v=.65); o.joue("altos_spic", [(t + q * .5, .5, [K[1]], 1. if q % 2 == 0 else .6) for t, d, K, f in r for q in range(int(d * 2)) if t >= 32], db=-13, pan=.25, rev=.26, v=.6); o.joue("celli", nappe(g, 1, 43, 57), db=-15, pan=.3, rev=.32, v=.5); o.joue("harpe", arpege(g, [0, 3, 4, 5], 1., 42), db=-13, pan=.4, rev=.36, v=.5, lache=.8)
    o.joue("claves", frappes("...4...3..4.....", .5, 8), db=-25, pan=.35, rev=.3, v=.5); o.joue("bois", frappes("5.3.4.3.", .5, 16), db=-25, pan=-.35, rev=.25, v=.5); o.joue("tambour", frappes("7..4..5.7..4.45.", .5, 8), db=-13, rev=.3, v=.6, fixe="Hit_"); o.joue("grosse_caisse", frappes("7.......", .5, 16), db=-13, rev=.35, v=.5, fixe="hit_m"); o.joue("maracas", frappes("5343", .5, 32), db=-28, pan=.4, rev=.15, v=.6, fixe="Low|High"); montee(o, 32, 108, -20, "2s"); montee(o, 64, 108, -20, "2s")
    return dict(draft=(o.mixe((1.9, .85), -19), 96))

# ---------------------------------------------------------------- récits de l'histoire
def recit():
    A = "Dm9 | Bbmaj7 | F/A | C | Gm7 | Dm/F | Bbmaj7 | A7sus4 A7"; B = "Bbmaj7 | C | Am7 | Dm | Gm7 | F/A | Bbmaj7 | C7sus4 A7"; g = suite(32, A, B)
    o = Orchestre(66, 64, graine=19)
    o.joue("harpe", arpege(g, [0, 2, 4, 3, 5, 4, 3, 2], .5, 38), db=-3, pan=.25, rev=.42, v=.55, lache=1.1); o.joue("clarinette", "-:4 | -:1 D5:1 F5:1 A5:1 | G5:1.5 F5:.5 C5:2 | E5:3 -:1 | D5:1.5 Bb4:.5 G4:1 Bb4:1 | A4:3 -:1 | -:1 D5:1 F5:1 E5:1 | D5:2 C#5:2", db=-3, pan=-.12, rev=.42, v=.5)
    o.joue("celli", decale(lit("F3:1.5 Bb3:.5 C4:1 D4:1 | G4:2 E4:2 | C4:1.5 D4:.5 E4:1 G4:1 | F4:3 D4:1 | Bb3:1.5 D4:.5 F4:1 D4:1 | C4:3 A3:1 | F4:1.5 E4:.5 D4:2 | E4:2 C#4:2")[0], 32), db=0, pan=.18, rev=.38, v=.55); o.joue("altos", nappe(g, 3, 53, 69), db=-17, pan=.1, rev=.42, v=.4, lache=.6); o.joue("basses", basse(g, 29), db=-13, pan=.1, rev=.3, v=.45, lache=.5)
    o.joue("carillon", "A5:4 -:4 C6:4 -:4 Bb5:4 -:4 D6:4 -:4 F5:4 -:4 E5:4 -:4 D5:4 -:4 F5:4 -:4", db=-15, pan=.42, rev=.52, v=.5, lache=1.6); o.joue("glock", decale(lit("-:3 A5:.5 F5:.5 | -:4 | -:3 E5:.5 G5:.5 | -:4 | -:3 F5:.5 D5:.5 | -:4 | -:3 A5:.5 F5:.5 | -:4")[0], 32), db=-19, pan=-.35, rev=.5, v=.45, oct=1, lache=1.2); o.joue("verre", [(t, 8, [k], .7) for t, k in ((0, 81), (8, 81), (16, 82), (24, 81), (32, 82), (40, 81), (48, 82), (56, 82))], db=-25, pan=-.45, rev=.55, v=.45, lache=1.)
    return dict(recit=(o.mixe((2.8, .85), -20), 96))

# ---------------------------------------------------------------- fins de partie et annonces (sans boucle)
def fins():
    R = {}; o = Orchestre(104, 26, boucle=False, queue=3.5, graine=21); g = grille("D | G/D | Bm Em7 | A7 | D | D")[0]
    M = "A4:1.5 D5:.5 E5:1 F#5:1 | B5:2 A5:1 F#5:1 | F#5:1 D5:1 G5:1 E5:1 | C#5:1 E5:1 A5:2 | D6:6*1.1"
    o.joue("trompette", M, db=0, pan=.2, rev=.38, v=.85); o.joue("violons", decale(lit(M)[0], 0), db=-1, pan=-.3, rev=.32, v=.9); o.joue("cor", decale(lit(M)[0], 0, -12), db=0, pan=-.22, rev=.42, v=.85); o.joue("trombone", nappe(g[:-1] + [(20, 4, 2, [2, 6, 9])], 3, 46, 62), db=-7, pan=.32, rev=.4, v=.7); o.joue("altos", nappe(g, 3, 55, 72), db=-11, pan=.15, rev=.34, v=.7); o.joue("celli", basse(g, 38), db=-7, pan=.3, rev=.3, v=.75); o.joue("basses", basse(g, 26 + 2), db=-7, pan=.1, rev=.25, v=.7); o.joue("tuba", basse(g, 34), db=-10, pan=.2, rev=.36, v=.6)
    o.joue("harpe", arpege(g, [0, 2, 3, 4, 5, 6, 5, 4], .5, 38), db=-9, pan=.35, rev=.4, v=.65, lache=1.); o.joue("harpe", [(16 + i * .11, 2, [k], .5 + i / 40) for i, k in enumerate(k for k in range(50, 94) if k % 12 in (2, 4, 6, 9, 11))][:20], db=-7, pan=.35, rev=.4, v=.7, lache=1.4); o.joue("timbales", "D3:1.5*1.1 D3:.5*.6 D3:1*.7 A2:1*.8 | D3:4 | B2:2 E3:2 | A2:1.5 A2:.5*.7 A2:1*.8 A2:1 | D3:4*1.2", db=-6, rev=.4, v=.8, fixe="Hit", bus="timbales"); roule(o, 14, 2, 45, -9); montee(o, 16, 104, -9, "1.5s"); o.joue("cymbales", [(16, 8, None, 1.)], db=-11, rev=.45, v=.8, hp=250, fixe="crash1_(mf|ff)"); o.joue("grosse_caisse", [(0, 4, None, .8), (16, 4, None, 1.)], db=-6, rev=.4, v=.7, fixe="hit_(mf|f)"); o.joue("glock", decale(lit("-:16 | D6:.5 A5:.5 F#5:.5 D5:.5 A5:4")[0], 0), db=-13, pan=-.3, rev=.45, v=.6, oct=1, lache=1.4)
    R["victoire"] = (o.mixe((2.4, .9), -16, TENDU, cor=-2, trompette=-1, trombone=-7, cymbales=-9), 112)
    o = Orchestre(66, 17, boucle=False, queue=3.5, graine=22); g = grille("Dm | Bb | Gm7 A7sus4 | Bbmaj7")[0]
    o.joue("celli", "A3:1.5 D4:.5 E4:1 F4:1 | D4:2.5 C4:.5 Bb3:1 | A3:1 G3:1 E3:1 A3:1 | F3:1.5 A3:.5 D4:3", db=1, pan=.1, rev=.42, v=.65); o.joue("harpe", arpege(g, [0, 2, 3, 4, 5, 4, 3, 2], .5, 38), db=-7, pan=.3, rev=.44, v=.45, lache=1.2); o.joue("altos", nappe(g, 3, 53, 67), db=-14, pan=.2, rev=.42, v=.45, lache=.6); o.joue("basses", basse(g, 29), db=-10, pan=.1, rev=.32, v=.5, lache=.6); o.joue("clarinette", "-:8 | D4:2 E4:2 | D4:1 F4:1 A4:3", db=-8, pan=-.2, rev=.44, v=.45); o.joue("carillon", "-:12 | -:2 F5:1 A5:1 D6:2", db=-13, pan=.4, rev=.5, v=.5, lache=1.6); o.joue("timbales", [(0, 4, [50], .6)], db=-11, rev=.45, fixe="Hit", bus="timbales")
    R["defaite"] = (o.mixe((2.8, .8), -18), 96)
    # choc de l'avant-match : montée, coups d'orchestre, tenue
    o = Orchestre(120, 11, boucle=False, queue=2.5, graine=23); C = [(0, 1, [50, 57, 62], 1.), (1.5, .5, [50, 57, 62], .8), (2, 1, [50, 58, 62], 1.), (3.5, .5, [48, 55, 60], .8), (4, 4, [50, 57, 62, 66], 1.1)]
    for n, k, db, p in (("trombone", -12, -2, .3), ("cor", 0, -1, -.22), ("altos", 0, -8, .2), ("celli", -12, -4, .3)): o.joue(n, [(t, d, [q + k for q in K], f) for t, d, K, f in C], db=db - 5, pan=p, rev=.38, v=.85)
    o.joue("trompette", [(t, d, [K[-1] + 12 if len(K) > 3 else K[-1]], f) for t, d, K, f in C], db=-5, pan=.2, rev=.4, v=.8); o.joue("violons", [(t, d, [K[-1] + 12], f) for t, d, K, f in C], db=-6, pan=-.3, rev=.34, v=.9); o.joue("timbales", [(t, d, [K[0] - 0], f) for t, d, K, f in C], db=-3, rev=.4, v=.9, fixe="Hit", bus="timbales"); roule(o, 2.9, 1.1, 45, -8); o.joue("tom2", frappes("9..67.8.9.67.878", .25), db=-6, pan=.2, rev=.35, v=.8, fixe="HitS"); o.joue("grosse_caisse", [(0, 2, None, 1.), (2, 2, None, .9), (4, 4, None, 1.)], db=-3, rev=.4, v=.9, fixe="hit_(f|mf)"); o.joue("cymbales", [(4, 8, None, .9)], db=-12, rev=.45, hp=250, fixe="crash1_(mf|ff)"); montee(o, 4, 120, -10, "1.5s")
    R["versus"] = (o.mixe((2.2, .85), -15, TENDU, cor=-1, trombone=-2, trompette=-3, violons=-4, celli=-4, timbales=-3, tom2=-3, cymbales=-9), 96)
    # "Combat !"
    o = Orchestre(120, 5, boucle=False, queue=1.8, graine=24)
    o.joue("cor", "D4+A4:.5*.9 D4+A4:.5*.9 D4+A4+D5:2", db=0, pan=-.22, rev=.4, v=.85); o.joue("trombone", "D3+A3:.5 D3+A3:.5 D3+A3:2", db=-4, pan=.3, rev=.4, v=.8); o.joue("trompette", "-:1 A4+D5:2", db=-5, pan=.2, rev=.4, v=.8); o.joue("timbales", "D3:.5 D3:.5 D3:2*1.2", db=-2, rev=.4, v=.9, fixe="Hit", bus="timbales"); o.joue("grosse_caisse", [(0, 1, None, .8), (1, 2, None, 1.)], db=-2, rev=.35, v=.9, fixe="hit_(f|mf)"); o.joue("cymbales", [(1, 4, None, .8)], db=-14, rev=.4, hp=300, fixe="crash1_mf")
    R["combat"] = (o.mixe((1.9, .85), -15, TENDU, cor=0, trombone=-3, trompette=-3, timbales=-2, grosse_caisse=-3, cymbales=-12), 96)
    return R

TOUT = [theme, vallee, royaume, foret, arene, draft, recit, fins]
def un(f): t = time.time(); r = f(); return f.__name__, r, time.time() - t
if __name__ == "__main__":
    D = sys.argv[1]; L = [f for f in TOUT if not sys.argv[2:] or f.__name__ in sys.argv[2:]]
    with ProcessPoolExecutor(4) as P:
        for nom, R, dt in P.map(un, L):
            for n, (x, k) in R.items():
                b = nom != "fins"; ecrit(x, f"{D}/{n}.mp3", k, boucle=b); print(f"{n:16s} {len(x) / SR:6.1f} s  {force(x):5.1f} LUFS  pic {abs(x).max():.2f}  {os.path.getsize(f'{D}/{n}.mp3') / 1e6:.2f} Mo  ({dt:.0f} s)", flush=True)
