"""Pierres taillées : la matière de l'interface.

    python tools/ui/pierres.py            réécrit le bloc « pierres » de phone.css
    python tools/ui/pierres.py essai.html page d'essai avec toutes les pierres

Chaque panneau et chaque bouton est un cristal en taille émeraude : une table au
centre, deux rangées de facettes autour, une monture d'or. Une pierre est une image
découpée en neuf (`border-image`) : elle garde ses angles à toutes les tailles et ne
prend pas de place dans la page. La lumière vient d'en haut à gauche ; la seconde
rangée la renvoie à l'opposé, comme dans un vrai cristal.

Dans phone.css :  border-image: var(--or) 40 fill / 18px;   background: none;
Un visage :       border-image: var(--cadre) 40 / 14px;     (sans `fill` : l'image reste visible)
"""
import re, sys
from pathlib import Path

N, S = 120, 40                                  # côté de l'image, tranche des angles
LUM = {"h": 1.0, "hg": .92, "g": .62, "bg": .34, "b": .10, "bd": 0.0, "d": .24, "hd": .70}


def melange(a, b, k):
    a, b = [[int(c[i:i + 2], 16) for i in (1, 3, 5)] for c in (a, b)]
    return "#%02x%02x%02x" % tuple(round(x + (y - x) * k) for x, y in zip(a, b))


def teinte(c, k):
    """k de 0 (sombre) à 1 (clair) dans la suite de couleurs c."""
    x = k * (len(c) - 1); i = min(len(c) - 2, int(x))
    return melange(c[i], c[i + 1], x - i)


def octogone(d, cut):
    c = max(0.0, cut - d * .586); a, b = d, N - d
    return [(a + c, a), (b - c, a), (b, a + c), (b, b - c), (b - c, b), (a + c, b), (a, b - c), (a, a + c)]


def forme(points):
    return "M" + "L".join("%g %g" % (round(x, 1), round(y, 1)) for x, y in points) + "z"


def anneau(d0, d1, cut, couleur):
    """Huit facettes entre deux octogones."""
    A, B, s = octogone(d0, cut), octogone(d1, cut), ""
    for i, cote in enumerate(("h", "hd", "d", "bd", "b", "bg", "g", "hg")):
        j = (i + 1) % 8
        s += "<path fill='%s' d='%s'/>" % (couleur(cote), forme([A[i], A[j], B[j], B[i]]))
    return s


def cadre(cut, monture, larg, ombre=5):
    """La monture seule : elle se pose sur un visage (`border-image` sans `fill`)."""
    s = anneau(0, 1.8, cut, lambda c: "#04101e") + anneau(1.8, 1.8 + larg * .62, cut, lambda c: teinte(monture, LUM[c])) + anneau(1.8 + larg * .62, 1.8 + larg, cut, lambda c: teinte(monture, .08 + .5 * (1 - LUM[c])))
    s += "<path fill='none' stroke='#04101e' stroke-opacity='.45' stroke-width='%g' d='%s'/>" % (ombre, forme(octogone(1.8 + larg + ombre / 2, cut)))
    coins = "".join("<path fill='#04101e' d='M%g %gL%g %gL%g %gz'/>" % t for t in ((0, 0, cut, 0, 0, cut), (N, 0, N, cut, N - cut, 0), (N, N, N - cut, N, N, N - cut), (0, N, 0, N - cut, cut, N)))
    return "<svg xmlns='http://www.w3.org/2000/svg' width='%d' height='%d' viewBox='0 0 %d %d'>%s</svg>" % (N, N, N, N, coins + s)


def pierre(cut, monture, facettes, suite, table, monture_l=2.2, alpha=1, reflet=.16, creux=False):
    """cut : coin ; monture : couleurs de l'or (ou None) ; facettes : deux largeurs ; suite : du plus sombre au plus clair."""
    def lum(c, inverse):
        k = LUM[c]; k = 1 - k if inverse else k
        return 1 - k if creux else k
    d, s = 0, ""
    s += "<path fill='#020a14' fill-opacity='%g' d='%s'/>" % (.62 * alpha + .1, forme(octogone(0, cut))); d = 1.6
    if monture:
        s += anneau(d, d + monture_l, cut, lambda c: teinte(monture, lum(c, False))); d += monture_l
    op = "" if alpha == 1 else " fill-opacity='%g'" % alpha
    fond = octogone(d, cut)
    s += "<g%s>" % op
    s += anneau(d, d + facettes[0], cut, lambda c: teinte(suite, .12 + .88 * lum(c, False))); d += facettes[0]
    s += anneau(d, d + facettes[1], cut, lambda c: teinte(suite, .10 + .50 * lum(c, True))); d += facettes[1]
    s += "</g>"
    T = octogone(d, cut)
    s += "<path fill='url(#t)' d='%s'/>" % forme(T)
    if reflet:                                      # une face plus claire en travers de la table
        a, b = d, N - d
        s += "<path fill='#fff' fill-opacity='%g' d='M%g %gL%g %gL%g %gL%g %gz'/>" % (reflet, *T[7], *T[0], a + (b - a) * .62, a, a, a + (b - a) * .62)
    g = "".join("<stop offset='%g' stop-color='%s' stop-opacity='%g'/>" % t for t in table)
    return ("<svg xmlns='http://www.w3.org/2000/svg' width='%d' height='%d' viewBox='0 0 %d %d'><defs><linearGradient id='t' x2='0' y2='1'>%s</linearGradient></defs>%s</svg>" % (N, N, N, N, g, s))


OR = ["#6d3f10", "#c98a2c", "#ffd277", "#fff6d2"]
ETAIN = ["#0b2136", "#2c5674", "#79b3cf", "#d9f4ff"]
SAPHIR = ["#081f36", "#14476c", "#2f86b4", "#8fdcff"]
AIGUE = ["#0a4358", "#1c86a3", "#4cd0e6", "#e2fdff"]
TOPAZE = ["#8a4d12", "#d98f2c", "#ffce63", "#fffbe0"]
RUBIS = ["#4a0f1c", "#a52a3c", "#ee6a70", "#ffd9d0"]
EQUIPES = {"a": ["#7a4508", "#d18a16", "#ffcb45", "#fff3c0"], "b": ["#34107a", "#6d35d0", "#a873ff", "#eadcff"], "c": ["#0d4a2a", "#1f8a50", "#4fd08a", "#d6ffe6"], "d": ["#0c3270", "#1f66c4", "#5aa6ff", "#d8eaff"]}


def toutes():
    P = {
        # panneaux : verre de nuit dans une monture d'or fine
        "plaque": pierre(20, OR, (4, 3), SAPHIR, [(0, "#123a5c", .95), (.4, "#0b2947", .95), (1, "#07192e", .97)], 1.8, reflet=.045),
        "voile": pierre(18, None, (3, 2), SAPHIR, [(0, "#0d2f4d", .86), (1, "#06182b", .9)], alpha=.9, reflet=.04),
        # boutons
        "or": pierre(22, None, (9, 6), TOPAZE, [(0, "#ffdf8c", 1), (.5, "#ffcb5c", 1), (1, "#f2ae3a", 1)], reflet=.30),
        "nuit": pierre(22, None, (8, 5), SAPHIR, [(0, "#24648f", 1), (.5, "#1b5279", 1), (1, "#123c5e", 1)], reflet=.10),
        "eau": pierre(22, None, (8, 5), AIGUE, [(0, "#2d9dbb", 1), (.5, "#2388a8", 1), (1, "#176c8b", 1)], reflet=.16),
        "rubis": pierre(22, None, (8, 5), RUBIS, [(0, "#c8424f", 1), (1, "#8c2233", 1)], reflet=.14),
        # case vide : la même taille, en creux
        "ecrin": pierre(18, None, (5, 3), ["#04101e", "#0b2540", "#1a4a6c", "#3f86a6"], [(0, "#04111f", .82), (1, "#0a2440", .72)], alpha=.92, reflet=0, creux=True),
        # choisi : aigue-marine sertie d'or
        "choix": pierre(22, OR, (7, 4), AIGUE, [(0, "#2d9dbb", 1), (.5, "#2388a8", 1), (1, "#176c8b", 1)], 4.5, reflet=.16),
    }
    P["cadre"] = cadre(13, ETAIN, 7)
    P["cadre-or"] = cadre(13, OR, 11)
    for e, c in EQUIPES.items():
        P["gemme-" + e] = pierre(24, None, (7, 5), c, [(0, teinte(c, .30), .97), (1, teinte(c, .10), .97)], reflet=.10)
    return P


def uri(svg):
    return 'url("data:image/svg+xml,' + svg.replace("#", "%23").replace("<", "%3C").replace(">", "%3E") + '")'


if __name__ == "__main__":
    P = toutes(); racine = Path(__file__).resolve().parents[2]
    bloc = ".phone {\n" + "".join("  --%s: %s;\n" % (n, uri(s)) for n, s in P.items()) + "}\n"
    if len(sys.argv) > 1:
        cases = "".join("<p style='border-image:var(--%s) 40 fill / 18px'>%s</p>" % (n, n) for n in P)
        Path(sys.argv[1]).write_text("<meta charset=utf-8><html class=phone><style>" + bloc + "body{background:linear-gradient(#5e8fb8,#c7b0a0);font:700 18px serif;color:#fff;display:flex;flex-wrap:wrap;gap:16px;padding:20px}p{margin:0;width:220px;height:52px;display:grid;place-items:center}p:nth-child(-n+2){height:180px;width:300px}</style><body>" + cases)
        print("page d'essai :", sys.argv[1])
    else:
        f = racine / "phone.css"; s = f.read_text(encoding="utf8")
        debut, fin = "/* pierres : début (tools/ui/pierres.py) */\n", "/* pierres : fin */\n"
        s = re.sub(re.escape(debut) + r".*?" + re.escape(fin), lambda m: debut + bloc + fin, s, flags=re.S)
        assert debut in s, "bloc « pierres » absent de phone.css"
        f.write_text(s, encoding="utf8"); print("phone.css :", len(bloc), "octets de pierres")
