"""Champions sculptes par TRELLIS.2 : squelette, poids, objets portes (lu par sculpture.py et squelettes.py ;
les champs sont decrits dans squelettes.py). Unites : hauteur 1, regard +z, main gauche +x."""
import numpy as np
from peinture import ell
import objets
from objets import repere

haut = lambda y: (lambda p: p.y > y)

# RANIUM : tunique et cape, tout ce qui pend autour de la culotte
CAPE = lambda p: (p.y > .2) & (p.y < .5) & np.where(p.y < .37, (p.ax > .155) | (p.z < -.068) | (p.z > .09), (p.x / .11) ** 2 + ((p.z - .022) / .07) ** 2 > 1) | (p.y >= .5) & (p.y < .66) & (p.z < -.045)

class Dessus:
    """Manteau colle au pantalon : reconnu par son rang (au-dela de la premiere coque depuis l'axe), pas par sa couleur.
    `axes` : [(y, x, z)] de la jambe gauche ; au-dessus de `entre`, l'axe est celui du corps. `apprend` lit la coque,
    puis l'objet sert de condition, pour la coque comme pour les cavites. `large` : |x| permis selon y (les mains n'en sont pas)."""
    N, H = 180, .002

    def __init__(s, haut, entre, bas, axes, large, marge=.005): s.A, s.large, s.marge = np.array(sorted(axes)), np.array(large), marge; s.zones = [(entre, haut, 0), (bas, entre, 1), (bas, entre, -1)]

    def polaire(s, p):
        for k, (lo, hi, m) in enumerate(s.zones):
            i = np.nonzero((p.y >= lo) & (p.y < hi) & (p.ax < np.interp(p.y, *s.large.T)) & ((m == 0) | (p.x * m > 0)))[0]; dx, dz = p.x[i] - m * np.interp(p.y[i], s.A[:, 0], s.A[:, 1]), p.z[i] - np.interp(p.y[i], s.A[:, 0], s.A[:, 2])
            yield k, i, (p.y[i] - lo) / s.H, (np.arctan2(dz, dx * (m or 1)) / (2 * np.pi) + .5) * s.N, np.hypot(dx, dz)

    def apprend(s, p):
        from scipy.ndimage import median_filter
        s.R = {}
        for k, i, h, a, r in s.polaire(p):
            R = np.full((int((s.zones[k][1] - s.zones[k][0]) / s.H) + 2, s.N), 9.); np.minimum.at(R, (h.astype(int), a.astype(int) % s.N), r); s.R[k] = median_filter(np.concatenate([R[:, -8:], R, R[:, :8]], 1), (9, 7), mode='nearest')

    def __call__(s, p):
        from scipy.ndimage import map_coordinates
        out = np.zeros(len(p.y), bool)
        for k, i, h, a, r in s.polaire(p): out[i] = r > map_coordinates(s.R[k], [h - .5, a + 7.5], order=1, mode='nearest') + s.marge
        return out


# DICRUM : pans de la cape, autour du pantalon
MANTEAU = Dessus(.525, .405, .19, [(.2, .08, .005), (.32, .06, .005), (.4, .048, .01), (.53, 0, .012)], [(.38, .18), (.395, .121), (.44, .1125), (.5, .0955), (.53, .09)])
# CALIX : meches (violet terne), manches en cloche, robe (hors des jambes), et panneau du dos remis d'aplomb
MECHE = lambda p: ~MANCHE(p) & ~((p.y > .832) & (((p.x - .01) / .064) ** 2 + ((p.z - .02) / .068) ** 2 > 1)) & (p.y > .53) & (p.y < .87) & (p.b < -.004) & (p.l < .52) & (p.vif < .335 * p.l) & ~((p.y > .765) & (p.z > .03) & (np.abs(p.x - .015) < .03)) & ((p.y > .765) | (p.z < -.034) | (p.ax > .1) | ((p.ax > .07) & (p.z > .03)) | ((p.z > .03) & (p.ax > np.interp(p.y, [.69, .725, .765], [.075, .05, .028]))))
MANCHE = lambda p: (p.y > .55) & (p.y < .745) & ((p.ax - np.interp(p.y, [.56, .6, .64, .7, .74], [.1, .1, .086, .066, .058])) ** 2 + (p.z - .003) ** 2 < np.interp(p.y, [.55, .6, .63, .65, .7, .74], [.074, .074, .07, .05, .029, .025]) ** 2) & (p.z > -.058)
CLOCHE = lambda p: MANCHE(p) & (p.y < .715) & (p.ax > np.interp(p.y, [.56, .567, .575, .6, .64, .68, .715], [.09, .068, .056, .05, .046, .049, .058]))
CUISSE = lambda p: (p.ax - .036) ** 2 + (p.z - np.interp(p.y, [.27, .36, .42, .47], [-.003, .018, .022, .022])) ** 2 < np.interp(p.y, [.19, .22, .27, .36, .42, .5], [.045, .036, .03, .04, .05, .053]) ** 2
ROBE = lambda p: (p.y > .19) & (p.y < .5) & (p.ax < np.interp(p.y, [.36, .4, .42, .5], [.21, .136, .127, .108])) & ~CUISSE(p)
SOUS_ROBE = [(0, .195), (.19, .5, CUISSE), (.47, .505, lambda p: (p.x / .086) ** 2 + ((p.z - .02) / .054) ** 2 < 1), (.5, .645, lambda p: (p.ax < np.interp(p.y, [.5, .535, .55, .565, .58, .6, .64], [.102, .09, .084, .078, .052, .045, .05])) & (p.z > np.interp(p.y, [.5, .54, .56, .64], [-.08, -.05, -.045, -.036]))),
    (.64, .765, lambda p: (p.z > np.interp(p.y, [.64, .68, .69, .74, .75], [-.036, -.036, -.046, -.046, -.03])) & ~((p.ax > .07) & (p.z > .032)) & (p.ax < .125)), (.765, .93, lambda p: ((p.x - .014) / .056) ** 2 + ((p.z - .022) / .066) ** 2 < 1)]


class Ourlet:
    """Bord d'une manche en cloche : la distance le long du bras ou elle s'arrete, apprise pour chaque direction."""
    def __init__(o, a, b, lab, r): o.a = np.array(a); o.u = np.array(b) - o.a; o.u /= np.linalg.norm(o.u); o.lab, o.r, o.bord = lab, r, {}
    def __call__(o, p, lo, hi):
        out = np.zeros(len(p.x), bool); d = np.stack([p.ax, p.y, p.z], 1) - o.a; t = d @ o.u; q = d - t[:, None] * o.u; e = np.cross(o.u, [0, 0, 1.]); e /= np.linalg.norm(e); k = ((np.arctan2(q @ e, q[:, 2]) / np.pi + 1) * 18).astype(int) % 36
        for s, l in ((1, o.lab[0]), (-1, o.lab[1])):
            m = (p.lab == l) & (np.linalg.norm(q, axis=1) > o.r) & (t > .05) & (p.y > .552)
            if s not in o.bord: b = np.array([np.percentile(t[m & (k == i)], 99.5) if (m & (k == i)).sum() > 30 else np.nan for i in range(36)]); g = np.isfinite(b); b = np.interp(np.arange(36), np.nonzero(g)[0], b[g], period=36); o.bord[s] = np.median([np.roll(b, n) for n in (-1, 0, 1)], 0)
            f = o.bord[s][k] - t; out |= m & (f > lo) & (f < hi)
        return out


GALON = Ourlet((.058, .728, .006), (.096, .602, .002), (2, 3), .026)


def PANNEAU(P):
    k = np.clip((np.interp(P[:, 1], [.3, .36, .42, .47], [-.09, -.075, -.052, -.048]) - P[:, 2]) / .012 + .5, 0, 1) * np.maximum(0, .47 - P[:, 1]); b = np.maximum(np.clip((P[:, 1] - .829) / .008, 0, 1), np.clip((P[:, 1] - .812) / .006, 0, 1) * np.clip((P[:, 2] - .088) / .01, 0, 1)) * np.clip((.93 - P[:, 1]) / .03, 0, 1) * np.maximum(0, P[:, 2] - .04)
    return P + np.stack([-.43 * k, .27 * b, 0 * k], 1).astype(P.dtype)                    # et le bord du chapeau, releve devant : la planche montre les yeux


# BETTA : bras, pres de la taille
AVANT = lambda p: (p.y > .585) & (p.y < .73) & (p.ax > np.interp(p.y, [.585, .6, .65, .72], [.081, .076, .0635, .0585]))
# BETTA : laiton du generateur (la peau en est proche)
DORE = lambda p: ((p.y > .895) & (p.z > .025)) | ((p.y > .54) & (p.y < .597) & (p.ax < .032) & (p.z > .055)) | ((p.y > .36) & (p.y < .425) & (p.ax < .128)) | ((p.y > .06) & (p.y < .125))
# SE7EN : pans du manteau, autour du pantalon
TRENCH = Dessus(.565, .47, .285, [(.29, .072, -.005), (.4, .055, .005), (.47, .048, .01), (.565, 0, .02)], [(.29, .16), (.4, .135), (.44, .125), (.5, .115), (.565, .094)])
# FAKIE : manches, bras le long du corps
BRAS = lambda p: (p.y > .47) & (p.y < .745) & (p.ax > np.interp(p.y, [.47, .5, .54, .57, .6, .64, .68, .745], [.112, .108, .098, .084, .077, .069, .0635, .066]))


CHAMPIONS = {
    'rapido': dict(
        debug=1, axe=(.3, .41),
        tronc=dict(hips=(.475, .0), spine=(.55, -.005), chest=(.64, -.01), neck=(.79, .005), head=(.835, .025)),
        bras=[(.055, .765, -.015), (.113, .757, -.04), (.153, .628, -.035), (.165, .497, -.005), (.15, .41, .005)],
        rayons=(.06, .055, .045, .04),
        jambe=[(.058, .455, .0), (.088, .275, -.008), (.103, .095, -.035), (.116, .035, .045)], rayonsJ=(.075, .075, .06, .06),
        jambeL=[(.058, .455, .0), (.085, .275, -.018), (.1, .095, -.068), (.112, .035, .012)], jambeR=[(.058, .455, .0), (.09, .275, .002), (.105, .095, -.002), (.12, .035, .078)],
        entre=.445, volumes=[(lambda p: p.y > .79, 1)],
        # la planche, dans son dos : detachee, ses deux attaches retirees
        objets=dict(board=dict(parent='chest', garde=lambda p: ((p.z < -.1385) & (p.y > .4)) | ((p.z < -.1) & (p.x < -.114) & (p.y > .79)), place=(.004, .66, -.149), axes=[(-.786, -.618, 0), (-.618, .786, 0), (0, 0, -1)])),
        peinture=dict(
            mats=dict(
                veste=dict(src=['eed388', 'e6c97c', 'f5e09a', 'cfb468', '77683c'], ou=lambda p: (p.y > .47) & (p.y < .91) & (p.z > -.137), eq=(1, .3, .96), rough=.86, relief=1.2),
                noir=dict(src=['080808', '101012', '1c1c20'], rough=.8, relief=1.4, ton=(.12, 1, 0)),
                semelle=dict(petit=8, src=['a0a0a0', '888888', 'b4b4b4', '5c5c5c'], ou=lambda p: p.y < .1, rough=.7),
                verre=dict(petit=8, src=['f06a10', 'ff9628', 'd24606', 'ffb450'], ou=lambda p: (p.y > .84) & (p.y < .93) & (p.z > .05), rough=.32, relief=.5),
                planche=dict(petit=8, src=['606060', '4a4a4a', '787878', '303030'], ou=lambda p: p.z < -.137, rough=.45)),
            pli=16, visage=dict(zone=lambda p: (p.y > .845) & (p.y < .925) & (p.ax < .075) & (p.z > .06), front=.15, dens=1.8, doux=0)),
        faux=lambda p: (p.y > .14) & (p.l > .55) & (p.vif < .055),
        retire=lambda p: (p.z < -.05) & (p.z > -.1385) & (p.y > .5) & (p.y < .79) & (p.ax < .13) & (p.l < .6) & (p.vif < .06)),

    'ranium': dict(
        decale=(0, .05), tronc=dict(hips=(.45, .0), spine=(.52, .0), chest=(.6, .0), neck=(.7, .0), head=(.725, .0)),
        bras=[(.055, .665, .0), (.105, .665, .0), (.175, .65, .005), (.25, .637, .005), (.335, .633, .005)], rayons=(.06, .07, .09, .03),
        jambe=[(.06, .42, .01), (.08, .235, .0), (.09, .085, -.005), (.1, .03, .075)], rayonsJ=(.09, .06, .06, .06),
        entre=.43, jupe=.47, eclat=1500, triangles=30000, fondu=dict(menton=(.04, .05, .012)),
        # un objet invente derriere lui ; rat et queue refaits par objets.py ; bouts de lanieres caches sous la cape
        ote=lambda p: (p.z < -.1685) | ((p.x - .105) ** 2 + (p.y - .724) ** 2 + (p.z - .025) ** 2 < .038 ** 2) | ((p.x > .125) & (p.y > .675) & (p.y < .76) & (p.z < -.036)) | ((p.x > .125) & (p.y > .692) & (p.y < .757)) | ((p.x > .162) & (p.y > .692) & (p.y < .79)),
        retire=lambda p: ((p.z < -.035) & (p.y > .36) & (p.y < .6) & (p.ax < .125) & (p.b < .07)) | ((p.x > .125) & (p.y > .735) & (p.y < .8) & (p.a > .045) & (p.z < .05)),
        # tunique et cape pendent autour de la culotte
        coques=[(CAPE, 1)], volumes=[(CAPE, 1)],
        os=dict(skirtF=('hips', (0, .5, .08)), skirtL=('hips', (.1, .5, -.03)), skirtR=('hips', (-.1, .5, -.03)), skirtB=('hips', (0, .5, -.08))),
        pans=dict(haut=(.5, .035), angles=[('skirtB', -180), ('skirtR', -110), ('skirtR', -60), ('skirtF', -30), ('skirtF', 30), ('skirtL', 60), ('skirtL', 110), ('skirtB', 180)]),
        objets=dict(
            rat=dict(parent='chest', modele=objets.rat, place=(.105, .716, .012)),
            dagger=dict(parent='hips', modele=objets.poignard, place=(.112, .572, .07), axes=objets.repere((.213, -.968, -.133), (.9, 0, .45))),
            etui=dict(suit='hips', modele=objets.fourreau, place=(.112, .572, .07), axes=objets.repere((.213, -.968, -.133), (.9, 0, .45)))),
        peinture=dict(
            mats=dict(
                robe=dict(src=['a18210', '846a0d', 'b8950b', '655108', '4e3d0a', '25210e'], eq=(1, .3, .96), rough=.86, relief=1.2, ton=(.04, 1.02, -20)),
                broderie=dict(petit=8, src=['c4ab69', 'd9c27e', 'b09a5c'], ou=lambda p: p.y > .2, eq=(.55, .72, 1.), rough=.8, relief=.8, ton=(.08, 1.05, -10)),
                cheveux=dict(src=['131516', '0b0d0e'], ou=lambda p: p.y > .68, rough=.7, relief=1.3, ton=(.05, 1, 0)),
                meches=dict(petit=8, src=['12633e', '0d3f2a', '1e8a58'], ou=lambda p: p.y > .68, rough=.6, relief=1.2, ton=(.05, 1.1, 0)),
                peau=dict(src=['f7bb98', 'c58d71', 'a87460'], rough=.75, relief=.6, ton=(-.01, 1, 6)),
                cuir=dict(src=['2c2026', '493e39', '1d1418'], ou=lambda p: p.y < .66, rough=.6, relief=1.1, ton=(.07, 1.1, 0)),
                boucle=dict(petit=8, src=['746a5e', '98826f'], ou=lambda p: (p.y > .04) & (p.y < .66), rough=.5, ton=(.05, 1, 0)),
                semelle=dict(src=['98826f', 'b39c84', 'c4ab69'], ou=lambda p: p.y < .045, rough=.85, ton=(.1, 1, -14)),
                rat=dict(petit=8, src=['86797c', '5e5358', '0d0b0e', 'e2a398'], ou=lambda p: (p.x > .06) & (p.y > .685) & (p.y < .79) & (p.z < .08), rough=.8),
                lame=dict(petit=8, src=['8df5c0', '2fbf80', '1a8f60'], ou=lambda p: (p.x > .08) & (p.y < .66) & (p.z > -.02), rough=.28, relief=.4)),
            pli=16, visage=dict(zone=lambda p: (p.y > .738) & (p.y < .885) & (p.ax < .078) & (p.z > .035), front=.1, dens=2.6, doux=.5))),
    'fakie': dict(
        tronc=dict(hips=(.5, .01), spine=(.575, .01), chest=(.66, .0), neck=(.775, -.005), head=(.81, .0)),
        bras=[(.045, .755, -.005), (.078, .735, -.005), (.12, .625, .01), (.158, .525, .02), (.18, .455, .02)], rayons=(.045, .045, .05, .025),
        jambe=[(.045, .465, .012), (.063, .29, .012), (.076, .105, .0), (.088, .03, .065)], rayonsJ=(.07, .065, .06, .055),
        entre=.455, jupe=.5, meches=.815, volume=3.5, triangles=30000, fondu=dict(menton=(.035, .055, .01)),
        # sac et tube du generateur : refaits par objets.py
        ote=lambda p: ((p.y > .527) & (p.y < .79) & (p.z < -.0515)) | ((p.y > .49) & (p.y <= .527) & (p.z < -.07)) | ((p.y >= .79) & (p.y < .87) & (p.z < -.088)),
        retire=lambda p: (p.z < -.036) & (p.y > .5) & (p.y < .775) & (p.ax < .065) & (p.l < .55),
        recolore=[(lambda p: (p.z < -.02) & (p.ax < .075) & (p.y > .5) & (p.y < .785), 'e5e2e7'), (lambda p: (p.y < .47) & (p.y > .2) & (p.l > .5), 'dedae4')],
        faux=lambda p: (p.y > .74) & (p.y < .815) & (p.ax < .026) & (p.z > 0) & (p.vif < .03),
        rentre=[(lambda p: np.clip((p.ax - .07) / .025, 0, 1) * np.clip((p.y - .25) / .03, 0, 1) * (p.z < .09), .022)],          # poches du pantalon, sous la blouse
        coques=[(lambda p: (p.y > .47) & (p.y < .79), 1), (lambda p: BRAS(p) & (p.x > 0), 2), (lambda p: BRAS(p) & (p.x < 0), 3), (lambda p: (p.y < .52) & (p.y > .2) & (p.ax < np.where(p.y > .47, .1, .15)) & (p.l > .5), 1), (lambda p: (p.y > .775) & (p.y < .84) & (p.l < .45) & (p.vif > .012) & (p.b > .002) & ((p.ax > .045) | (p.z < -.03)), 6), (lambda p: (p.y > .77) & (p.y < .9) & (p.ax < .04) & (p.z > 0) & (p.l > .45), 1)],
        volumes=[(lambda p: (p.y > .74) & (p.y < .86) & (p.ax < .036) & (p.z > -.02), 1)],
        os=dict(skirtFL=('hips', (.06, .5, .08)), skirtFR=('hips', (-.06, .5, .08)), skirtL=('hips', (.1, .5, .0)), skirtR=('hips', (-.1, .5, .0)), skirtB=('hips', (0, .5, -.06))),
        pans=dict(haut=(.5, .035), sauf=lambda p: (p.x / .092) ** 2 + ((p.z - .012) / .068) ** 2 < 1, angles=[('skirtB', -180), ('skirtR', -100), ('skirtFR', -45), ('skirtFL', 45), ('skirtL', 100), ('skirtB', 180)]),
        graines=dict(head=lambda p: (p.lab == 6) | (p.y > .845)),
        objets=dict(
            tube=dict(parent='chest', modele=objets.canon, place=(.062, .65, -.13), axes=objets.droit((.2, .975, -.05), (0, 0, 1))),
            harnais=dict(suit='chest', modele=objets.harnais, place=(0, .675, -.062))),
        peinture=dict(
            mats=dict(
                blouse=dict(src=['e5e2e7', 'c9c6d5', 'a9a8c0', '8181a8'], ou=lambda p: (p.y > .26) & (p.y < .815), eq=(.32, .8, 1.), rough=.86, relief=1.1, ton=(.02, 1.2, 0)),
                chemise=dict(src=['372152', '241238', '4a2c6b'], ou=lambda p: (p.y > .55) & (p.y < .79) & (p.z > .0), eq=(1, .3, .96), rough=.85, ton=(.07, 1, 0)),
                sombre=dict(src=['302933', '1d181f', '3c3a39', '434240'], ou=lambda p: p.y < .8, rough=.7, relief=1.1, ton=(.08, 1.3, 0)),
                cheveux=dict(src=['372729', '453230', '5a4240'], ou=lambda p: p.y > .77, rough=.7, relief=1.3, ton=(.07, 1.8, -8)),
                peau=dict(src=['dab0a3', 'a68b84', 'c89a8c'], rough=.75, relief=.6, ton=(.05, 1.15, 0)),
                lunettes=dict(petit=8, src=['0c0c0c', '161413'], ou=lambda p: (p.y > .825) & (p.y < .88) & (p.z > .02), rough=.32, relief=.5, ton=(.05, 1, 0)),
                semelle=dict(src=['6c6b71', '8f8d95'], ou=lambda p: p.y < .1, rough=.85, ton=(.12, 1.6, -10)),
                lueur=dict(petit=8, src=['b26bff', '8d3dff'], ou=lambda p: p.z < -.05, eq=(1, .45, 1.), rough=.2, relief=.3)),
            pli=16, visage=dict(zone=lambda p: (p.y > .798) & (p.y < .9) & (p.ax < .05) & (p.z > .05), front=.1, dens=2.6, doux=.5))),
    'dicrum': dict(
        tronc=dict(hips=(.5, .005), spine=(.57, .005), chest=(.655, .0), neck=(.765, .0), head=(.8, .005)),
        bras=[(.05, .73, -.01), (.088, .715, -.01), (.118, .605, -.01), (.145, .505, -.003), (.152, .425, -.003)], rayons=(.05, .05, .055, .03),
        jambe=[(.045, .47, .005), (.062, .29, .005), (.086, .105, -.005), (.092, .03, .06)], rayonsJ=(.075, .07, .06, .055),
        entre=.405, jupe=.53, eclat=800, triangles=27200, fondu=dict(menton=(.03, .05, .01)),
        # sac et fusil du generateur : refaits par objets.py
        retire=lambda p: (p.a > .045) & (p.z > .06) & (p.y < .688) & (p.y > .55),
        ote=lambda p: ((p.y > .525) & (p.y < .61) & (p.z < -.02) & (p.ax < .0785) & ((p.x / .0775) ** 2 + ((p.z - .012) / .0695) ** 2 > 1.03)) | ((p.y > .505) & (p.y < .745) & (p.z < np.interp(p.y, [.505, .56, .62, .66, .7, .745], [-.0665, -.0585, -.0685, -.078, -.0835, -.088]))) | ((p.y >= .745) & (p.y < .79) & (p.z < -.1) & (p.ax > .03)),
        recolore=[(lambda p: (p.z < -.05) & (p.ax < .075) & (p.y > .51) & (p.y < .75), '3b4036'), (lambda p: (p.y > .86) & (p.y < .937) & (p.l < .3) & ~((p.ax < .075) & (p.y < .885) & (p.z > .02)), '34392e')],
        rang=MANTEAU, coques=[(lambda p: MANTEAU(p) & ((p.y > .26) | (p.vif > .009)), 1)], volumes=[(lambda p: MANTEAU(p) & (p.y > .25), 1)],
        os=dict(skirtFL=('hips', (.06, .51, .08)), skirtFR=('hips', (-.06, .51, .08)), skirtL=('hips', (.09, .51, .0)), skirtR=('hips', (-.09, .51, .0)), skirtB=('hips', (0, .51, -.06))),
        pans=dict(haut=(.51, .035), sauf=lambda p: (p.x / .094) ** 2 + ((p.z - .012) / .067) ** 2 < 1, angles=[('skirtB', -180), ('skirtR', -100), ('skirtFR', -45), ('skirtFL', 45), ('skirtL', 100), ('skirtB', 180)]),
        graines=dict(head=lambda p: (p.y > .825) | ((p.y > .79) & (p.z > -.025)), chest=lambda p: (p.y > .7) & (p.y < .8) & (p.z < -.045)),
        objets=dict(
            rifle=dict(parent='chest', modele=objets.fusil, place=(.054, .621, -.08), axes=objets.repere((.3, .94, -.19), (.2, -.26, -.95))),
            sac=dict(suit='chest', modele=objets.sac, place=(0, .628, -.103))),
        peinture=dict(
            mats=dict(
                camo=dict(src=['393d33', '2e312a', '45493f', '565850', '252622'], ou=lambda p: p.y > .1, eq=(1, .16, .92), rough=.88, relief=1.4, ecart=1.35, ton=(.14, 1.8, -8), taches=dict(pas=.05, tons=[(.2, -.1, (.004, -.004)), (.14, -.17, (.012, -.006)), (.17, .11, (.012, .012))])),
                noir=dict(src=['181819', '1d1d1e', '141415', '0f0f0f', '090909', '232227'], rough=.72, relief=1.1, ton=(.075, 1, 0), nuance=(.007, -.016)),
                rouge=dict(petit=8, src=['5e0f0c', '7a1814', '3d0806'], ou=lambda p: p.y > .5, rough=.6, ton=(.13, 1.35, 0)),
                metal=dict(petit=8, src=['797976', '9a9a96', 'c0c0bc'], ou=lambda p: p.y > .05, rough=.45, ton=(.04, 1, 0)),
                semelle=dict(src=['797976', '5b5a58', '9a9a96'], ou=lambda p: p.y < .05, rough=.9, ton=(.17, 1, 0), nuance=(.008, .022)),
                verre=dict(petit=8, src=['2f4a12', '1c2c0c', '263218', '4a7a14'], ou=lambda p: (p.y > .81) & (p.y < .875) & (p.ax < .06) & (p.z > .05), rough=.3, relief=.4, ton=(.12, .8, 14))),
            pli=16, visage=dict(zone=lambda p: (p.y > .77) & (p.y < .9) & (p.ax < .075) & (p.z > .03), front=.1, dens=2.2, doux=0))),
    'se7en': dict(
        tronc=dict(hips=(.55, .01), spine=(.615, .01), chest=(.7, .0), neck=(.84, .0), head=(.865, .008)),
        bras=[(.05, .79, -.01), (.097, .775, -.01), (.138, .66, -.01), (.148, .545, .0), (.158, .455, .0)], rayons=(.05, .05, .052, .03),
        jambe=[(.045, .53, .01), (.07, .3, -.005), (.09, .085, -.015), (.1, .02, .055)], rayonsJ=(.07, .06, .06, .05),
        entre=.47, jupe=.575, eclat=800, triangles=27000,
        # demi-tete creuse refaite par objets.py ; plaques inventees entre les bras et le manteau
        # et le manteau, ferme devant par le generateur, s'ouvre comme sur la planche
        ote=lambda p: (p.y > .872) | ((p.y > .835) & (p.z > .028) & (p.ax < .045)) | ((p.y > .835) & (p.z > .042))
            | ((p.y > .27) & (p.y < .562) & (p.z > np.interp(p.y, [.32, .38, .44, .5, .562], [.047, .058, .0665, .0825, .0885])) & (p.ax < np.interp(p.y, [.3, .36, .5, .562], [.108, .103, .088, .07]))) | ((p.y > .44) & (p.y < .66) & ((p.ax / np.interp(p.y, [.44, .5, .56, .62], [.12, .11, .093, .09])) ** 4 + ((p.z - np.interp(p.y, [.44, .5, .56, .62], [0, .005, .016, .025])) / np.interp(p.y, [.44, .5, .56, .62], [.102, .09, .078, .074])) ** 4 > 1.03)
            & (((p.ax - np.interp(p.y, [.44, .5, .52, .535, .56, .62], [.16, .162, .16, .15, .147, .138])) / np.interp(p.y, [.512, .532], [.03, .045])) ** 2 + ((p.z - np.interp(p.y, [.53, .56, .62], [0, .01, -.004])) / np.interp(p.y, [.52, .55, .62], [.062, .05, .053])) ** 2 > 1.02)) | ((p.y > .8) & (p.y < .84) & (p.ax < .05) & (p.z > .05)),
        retire=lambda p: (p.x > .035) & (p.x < .108) & (p.y > .698) & (p.y < .775) & (p.z > .055) & ((p.l < .5) | (p.vif > .04)),
        faux=lambda p: (p.y > .76) & (p.y < .872) & (p.vif > .03) & ((p.ax > .024) | (p.y > .84)),
        recolore=[(lambda p: (p.y > .07) & (p.y < .48) & (p.l > .28), '221e21', 4), (lambda p: (p.y > .07) & (p.y < .48) & (p.l > .28), '221e21', 5), (lambda p: (p.y > .46) & (p.y < .564) & (p.z > .03) & (p.ax < np.interp(p.y, [.46, .564], [.09, .068])) & (p.l > .3), '221e21'), (lambda p: (p.x > .03) & (p.x < .11) & (p.y > .69) & (p.y < .785) & (p.z > .05) & ((p.l < .5) | (p.vif > .04)), 'a49d9b')],
        rang=TRENCH, coques=[(TRENCH, 1)], volumes=[(TRENCH, 1)],
        os=dict(skirtL=('hips', (.095, .555, .0)), skirtR=('hips', (-.095, .555, .0)), skirtB=('hips', (0, .555, -.05))),
        pans=dict(haut=(.55, .035), sauf=lambda p: (p.x / .092) ** 4 + ((p.z - .018) / .07) ** 4 < 1, angles=[('skirtB', -180), ('skirtR', -100), ('skirtL', 100), ('skirtB', 180)]),
        graines=dict(chest=lambda p: p.y > .8),
        objets=dict(
            tete=dict(suit='head', modele=objets.tete, place=(0, .927, .014)),
            jeton=dict(suit='chest', modele=objets.jeton, place=(.07, .735, .087), axes=objets.repere((.22, .1, .97), (0, 1, 0))),
            losange=dict(suit='hips', modele=objets.losange, place=(0, .622, -.0465), axes=objets.repere((0, 0, -1), (0, 1, 0)))),
        peinture=dict(
            mats=dict(
                manteau=dict(src=['a9a2a0', '888589', '9d9999', '939090', '7e7d7e', '676767'], ou=lambda p: (p.y > .28) & (p.y < .88) & ~((p.y > .77) & (p.ax < np.interp(p.y, [.77, .85], [.03, .046])) & (p.z > .0)), eq=(.92, .3, 1.), rough=.86, relief=1.2, ton=(.03, 1, 0), nuance=(.013, .013)),
                sombre=dict(src=['1f1c1d', '161516', '363230', '0b0a0b'], ou=lambda p: p.y < .86, rough=.72, relief=1.1, ton=(.075, 1, 0), nuance=(.013, -.01)),
                chemise=dict(petit=8, src=['d0cccc', 'bdb9b9', 'a9a2a0', '888589'], ou=lambda p: (p.y > .765) & (p.ax < .05) & (p.z > .0), rough=.8, ton=(.05, 1, 0), nuance=(.006, .004)),
                cravate=dict(src=['902828', '7a2020', 'a83030', '5a1616'], ou=lambda p: (p.y > .66) & (p.ax < .035) & (p.z > .02), eq=(1, .12, .7), rough=.6, ton=(-.01, 1, 0)),
                dore=dict(petit=8, src=['735c2b', 'a18a66', 'd9a441', 'b08a3a'], ou=lambda p: ((p.y > .52) & (p.y < .84)) | (p.y < .08), rough=.36, ton=(.04, 1.1, 0)),
                main=dict(src=['c49c36', 'd6ab0a', 'e0b400', 'a88400'], ou=lambda p: (p.y > .42) & (p.y < .56) & (p.ax > .12), rough=.65, ton=(.03, .82, -6)),
                tete=dict(src=['dca552', 'c3914a', 'e4b060'], ou=lambda p: p.y > .84, rough=.62, relief=.8)),
            pli=16, visage=dict(zone=lambda p: p.y > 2, front=.1, dens=2., doux=0))),
    'betta': dict(
        tronc=dict(hips=(.53, .008), spine=(.6, .01), chest=(.69, .008), neck=(.785, -.012), head=(.825, -.005)),
        bras=[(.035, .765, -.008), (.064, .757, -.01), (.09, .645, -.017), (.116, .55, -.008), (.138, .455, .0)], rayons=(.04, .034, .03, .024),
        jambe=[(.045, .5, .01), (.06, .32, .0), (.08, .115, -.008), (.088, .025, .05)], rayonsJ=(.07, .065, .06, .055),
        entre=.455, triangles=29000, eclat=900, fondu=dict(menton=(.03, .05, .01)),
        coques=[(lambda p: AVANT(p) & (p.x > 0), 2), (lambda p: AVANT(p) & (p.x < 0), 3)],
        # macarons, bourses, billes et bouts de sangle du generateur : refaits par objets.py, a leur place de la planche
        ote=lambda p: ((p.y > .597) & (p.y < .641) & (p.ax < .0715) & ((p.x / .055) ** 2 + ((p.z - .021) / .037) ** 2 > 1.12)) | ((p.x > .0775) & (p.x < .1) & (p.y > .535) & (p.y < .6) & (p.z > -.045) & (((p.ax - np.interp(p.y, [.52, .58, .625], [.125, .105, .094])) / .0265) ** 2 + ((p.z + np.interp(p.y, [.52, .58, .625], [.003, .015, .018])) / .028) ** 2 > 1.05)) | ((p.z < .028) & (p.y > .905) & ((p.x / .066) ** 2 + ((p.y - .9) / .0715) ** 2 > 1.03)) | ((p.z < -.082) & (p.y > .86) & (p.y < .94))
            | ((p.y > .485) & (p.y < .625) & (p.z > -.02) & (p.ax > .028) & ((p.x / .084) ** 2 + ((p.z - .01) / .0585) ** 2 > 1.02) & (((p.ax - np.interp(p.y, [.52, .58, .625], [.125, .105, .094])) / .029) ** 2 + ((p.z + np.interp(p.y, [.52, .58, .625], [.003, .015, .018])) / .03) ** 2 > 1.05) & ~((p.y > .59) & (p.ax > .066) & (p.z < .012)))
            | ((p.y > .605) & (p.y < .775) & (p.ax < .062) & (p.z > np.interp(p.y, [.6, .65, .72, .75, .775], [.062, .0635, .0675, .062, .05]))) | ((p.y > .605) & (p.y < .77) & (p.ax < .07) & (p.z < np.interp(p.y, [.6, .65, .72, .77], [-.034, -.0262, -.0458, -.046]))),
        recolore=[(lambda p: (p.y > .652) & (p.y < .775) & (p.ax < .058) & ((p.z > .03) | (p.z < -.02)) & ((p.vif < .0245) | (p.l > .4)), '162c31'), (lambda p: (p.y > .68) & (p.y < .775) & (p.ax < .056) & (p.z < -.03) & (p.vif < .0245), '162c31', 2), (lambda p: (p.y > .68) & (p.y < .775) & (p.ax < .056) & (p.z < -.03) & (p.vif < .0245), '162c31', 3), (lambda p: (p.y > .6) & (p.y <= .652) & (p.ax < .06) & (p.vif < .05), '945d3b'), (lambda p: (p.y > .47) & (p.y < .572) & (p.ax > .028) & (p.ax < .09) & ((p.vif < .022) | (p.l > .4)) & (p.z > -.02), '162c31')],
        faux=lambda p: (p.y > .815) & (p.y < .905) & (p.z > .02) & (p.ax < np.interp(p.y, [.815, .84, .86, .875, .89, .905], [.03, .0455, .0445, .037, .0165, .004])) & ((p.l < .38) | (p.vif < .055)) | ((p.y > .47) & (p.y < .57) & (p.ax > .028) & (p.ax < .092) & (p.z > -.03) & ((p.vif < .02) | (p.l > .4))),
        graines=dict(head=lambda p: (p.y > .845) | ((p.y > .785) & (p.ax > .034))),
        os=dict(bag=('hips', (.092, .572, -.05)), bunL=('head', (.058, .938, -.03)), bunR=('head', (-.058, .938, -.03))),
        objets=dict(
            macaronL=dict(suit='bunL', modele=objets.macaron, place=(.0755, .955, -.034)), macaronR=dict(suit='bunR', modele=objets.macaron, place=(-.0755, .955, -.034), axes=((-1, 0, 0), (0, 1, 0), (0, 0, -1))),
            sacoche=dict(suit='bag', modele=objets.sacoche, place=(.097, .524, -.058), axes=objets.repere((.74, .0, -.67), (.06, 1, 0))),
            bandouliere=dict(suit='chest', modele=objets.bandouliere, place=(0, 0, 0)), coeur=dict(suit='chest', modele=objets.coeur, place=(0, .757, .0625), axes=objets.repere((0, .25, 1), (0, 1, 0))),
            bourse=dict(suit='hips', modele=objets.bourse, place=(-.066, .56, .0445), axes=objets.repere((-.62, 0, .78), (0, 1, 0)))),
        peinture=dict(
            mats=dict(
                tenue=dict(src=['162c31', '142529', '111e21', '1d3a40'], ou=lambda p: (p.y > .13) & (p.y < .812), eq=(1, .2, .92), rough=.86, relief=1.25, ton=(.09, .9, 0)),
                peau=dict(src=['945d3b', '754c31', 'a87048', '5f3c28'], ou=lambda p: ~(DORE(p) | (p.y > .91)), rough=.72, relief=.7, ton=(.07, 1.05, 0)),
                cheveux=dict(src=['3f271e', '2e1c16', '4a3026'], ou=lambda p: p.y > .775, rough=.75, relief=1.3, ton=(.085, .95, 0)),
                cuir=dict(src=['262322', '201d1f', '111312', '070709', '342e2c'], rough=.68, relief=1.1, ton=(.09, 1, 0), nuance=(.004, .002)),
                laiton=dict(petit=8, src=['8d6d4c', 'a07c56', 'b39169', '533c30', 'cfae8c'], ou=lambda p: DORE(p), rough=.36, relief=.9, ton=(.05, 1.5, 4)),
                dore=dict(petit=8, src=['b5984f', '9a8142', 'cfb060'], ou=lambda p: (p.y > .47) & (p.y < .78), rough=.34, relief=.9, ton=(.03, .95, -8)),
                semelle=dict(src=['675b59', '7d716e', '534845'], ou=lambda p: p.y < .08, rough=.85, ton=(.13, 1.3, 0))),
            pli=16, visage=dict(zone=lambda p: (p.y > .81) & (p.y < .905) & (p.ax < .05) & (p.z > .025), front=.1, dens=2.7, doux=.5))),
    'calix': dict(
        tronc=dict(hips=(.505, .018), spine=(.59, .028), chest=(.665, .02), neck=(.752, .01), head=(.785, .014)),
        bras=[(.032, .742, .008), (.058, .728, .008), (.094, .604, .0), (.139, .505, .0), (.17, .42, .004)], rayons=(.036, .05, .028, .032),
        jambe=[(.036, .49, .02), (.036, .315, .012), (.037, .105, -.004), (.043, .025, .05)], rayonsJ=(.055, .045, .04, .05),
        entre=.468, jupe=.49, meches=.8, triangles=28400, eclat=700, tranches=SOUS_ROBE, fondu=dict(menton=(.035, .035, .012)), gauchi=PANNEAU, miroir=lambda p: (p.z > .03) & (p.y > .385) & (p.y < .575) & (p.ax < .12) & ~MANCHE(p),
        # planche : robe ouverte en chevron, une seule pointe par botte, regard degage ; pendentifs refaits par objets.py
        ote=lambda p: ((p.z > np.interp(p.y, [.3, .36, .4, .42, .5], [.1, .093, .083, .077, .075]) - np.maximum(0, p.ax - .05) * .5) & (p.y < .51) & (p.ax < np.minimum((.503 - p.y) / .77, .1)))
            | ((p.x > .0) & (p.y > .45) & (p.y < .545) & (p.z > .03) & ((p.x / np.interp(p.y, [.45, .485, .5, .52, .545], [.104, .096, .09, .081, .07])) ** 2 + ((p.z - np.interp(p.y, [.45, .5, .52, .545], [.014, .017, .02, .024])) / np.interp(p.y, [.45, .485, .5, .52, .545], [.083, .078, .073, .065, .056])) ** 2 > 1.05))
            | ((p.y < .1) & (p.ax > .0665)) | ((p.y < .2) & (p.ax > .135)) | ((p.y < .302) & (p.z < -.12)) | ((p.x < -.08) & (p.y > .868) & (p.y < .922))
            | ((p.x < -.084) & (p.y > .742) & (p.y < .79)) | ((p.y > .79) & (p.y < .8365) & (p.x > -.03) & (p.x < np.where(p.y < .804, .004, .025)) & (p.z > .003 + np.interp(p.x, [-.03, -.022, -.015, -.005, .005, .015, .025], [.045, .056, .065, .071, .074, .077, .076]))
            | ((p.x - .015) ** 2 + (p.y - .7945) ** 2 + (p.z - .091) ** 2 < .0118 ** 2)),
        coques=[(lambda p: MECHE(p), 6), (lambda p: CLOCHE(p) & (p.x > 0), 2), (lambda p: CLOCHE(p) & (p.x < 0), 3), (lambda p: ROBE(p), 1)],
        volumes=[(lambda p: ROBE(p), 1), (lambda p: (p.y > .53) & (p.y < .83) & (p.z < np.interp(p.y, [.54, .7, .76, .8], [-.045, -.034, -.014, -.004])), 6), (lambda p: (p.y > .565) & (p.y < .83) & (p.ax > .062) & ~MANCHE(p), 6)],
        recolore=[(lambda p: (p.z > .045) & (p.y > .485) & (p.y < .545) & (p.x > .004) & (p.x < .092) & (p.b > -.01), '3b0a50'), 
],
        # galons et losange redessines au texel : bords nets
        retouche=[(lambda p: (p.lab == 1) & (np.abs(p.x - .015) < .013) & (p.y > .781) & (p.y < .807) & (p.z > .055), 'dccad6'), (lambda p: (p.lab == 1) & (p.z > .035) & (p.ax < .1) & (p.y > .425) & (p.b > -.03) & (np.abs(p.y - .5075 + .77 * p.ax) < .03), '3b0a50'), (lambda p: (p.lab == 1) & (p.z > .035) & (p.ax < .1) & (np.abs(p.y - .5085 + .77 * p.ax) < .0085), 'b98f50'),
            (lambda p: GALON(p, .013, .034) & ((p.b > -.03) | (p.l < .22)), '3b0a50'), (lambda p: GALON(p, -1, .013), 'b98f50'),
            (lambda p: (p.z < -.03) & (np.abs(p.x - .026) / .046 + np.abs(p.y - .463) / .082 < 1), '561678'), (lambda p: (p.z < -.03) & (p.ax / .0315 + np.abs(p.y - .447) / .0565 < 1), 'b98f50'), (lambda p: (p.z < -.03) & (p.ax / .0205 + np.abs(p.y - .447) / .0365 < 1), '7a2f9a'), (lambda p: (p.z < -.03) & (p.ax / .0205 + np.abs(p.y - .447) / .0365 < 1) & ((p.x > 0) ^ (p.y > .447)), '591579')],
        faux=lambda p: (p.l < .155) | (CLOCHE(p) & (p.l < .215) & (p.b < 0)) | ((p.y > .768) & (p.y < .838) & (p.x < -.0205) & (p.l > .55)) | ((p.y > .766) & (p.y < .842) & (p.z > .03) & (np.abs(p.x - .015) < np.interp(p.y, [.766, .775, .785, .8, .842], [.012, .022, .031, .034, .034])) & ((p.l < .62) | (p.vif > .07)) & ((p.x - .015) ** 2 + (p.y - .794) ** 2 + (p.z - .085) ** 2 > .0095 ** 2)),
        graines=dict(hat=lambda p: (p.x < -.035) & (p.y > np.interp(p.x, [-.1, -.05, -.035], [.875, .935, .955])), hairB=lambda p: (p.lab == 6) & (p.y < .69) & (p.ax < .035) & (p.z < 0), hairL=lambda p: (p.lab == 6) & (p.y < .71) & (p.x > .075), hairR=lambda p: (p.lab == 6) & (p.y < .71) & (p.x < -.075),
            head=lambda p: ((p.y > .815) & (p.x > -.03) & (p.y < .94)) | ((p.y > .815) & (p.y < .87)) | ((p.y > .77) & (p.z > .035) & (p.lab == 1)), armL=lambda p: (p.lab == 2) & (p.y < .705), armR=lambda p: (p.lab == 3) & (p.y < .705)),
        os=dict(hairL=('head', (.05, .8, -.01)), hairR=('head', (-.04, .8, -.01)), hairB=('head', (.008, .8, -.035)), hat=('head', (.0, .958, -.005)), skirtL=('hips', (.065, .5, .015)), skirtR=('hips', (-.065, .5, .015)), skirtB=('hips', (0, .5, -.04))),
        pans=dict(haut=(.488, .03), axe=.018, doublure=.005, sauf=lambda p: (p.x / .078) ** 2 + ((p.z - .02) / .052) ** 2 < 1, angles=[('skirtB', -180), ('skirtR', -100), ('skirtR', -30), ('skirtL', 30), ('skirtL', 100), ('skirtB', 180)]),
        objets=dict(nez=dict(suit='head', modele=objets.nez, place=(.015, .7945, .0845)), pointeL=dict(suit='skirtL', modele=objets.pendentif, place=(.173, .2, .002)), pointeR=dict(suit='skirtR', modele=objets.pendentif, place=(-.173, .2, .002)), pointeB=dict(suit='skirtB', modele=objets.pendentif, place=(-.001, .306, -.15)), pointeH=dict(suit='hat', modele=objets.pendentif, place=(-.1, .927, .0))),
        peinture=dict(
            mats=dict(
                tenue=dict(src=['3b0a50', '2c053d', '1e0329', '591579', '4c1264', '7a2f9a'], ou=lambda p: (p.lab != 6) | (p.y > .85), eq=(1, .14, .9), rough=.84, relief=1.25, ton=(.075, .95, -8)),
                cheveux=dict(src=['3b1e35', '2d1427', '4e284e', '66366d'], ou=lambda p: (p.lab == 6) | ((p.y > .765) & (p.y < .885)), rough=.72, relief=1.3, ton=(.1, 1.9, -16)),
                collant=dict(src=['4e284e', '66366d', '3b1e35', '2d1427'], ou=lambda p: (p.y > .17) & (p.y < .505) & ~ROBE(p), rough=.8, relief=1, ton=(.12, 1.4, -12), taches=dict(pas=.034, tons=[(.3, .055, (0, 0)), (.22, -.05, (0, 0))])),
                dore=dict(petit=8, src=['c39855', 'a27845', '825a39', '573724', 'b5984f', '9a8142'], rough=.36, relief=.45, ecart=.62, ton=(.03, 1, 0)),
                peau=dict(src=['dbcad6', 'bea0a0', 'a08088'], ou=lambda p: p.y > .41, rough=.7, relief=.5, ton=(-.01, 1.15, -12)),
                nez=dict(petit=8, src=['5a0008', '8a0e25', 'c01028', 'bd223a'], ou=lambda p: (p.y > .78) & (p.y < .81) & (np.abs(p.x - .015) < .012) & (p.z > .06), rough=.22, relief=.3, ton=(.0, 1.05, 0))),
            pli=16, visage=dict(zone=lambda p: (p.y > .762) & (p.y < .848) & (np.abs(p.x - .015) < .046) & (p.z > .03), front=.1, dens=2.7, doux=.5))),
    'guard': dict(
        axe=(.45, .6), tronc=dict(hips=(.5, .0), spine=(.58, .0), chest=(.67, .0), neck=(.815, -.01), head=(.845, -.005)),
        bras=[(.07, .785, -.01), (.13, .765, -.012), (.19, .64, -.02), (.235, .525, .0), (.25, .44, .005)], rayons=(.07, .055, .05, .045),
        jambe=[(.06, .47, .0), (.08, .245, .005), (.088, .085, -.015), (.1, .03, .06)], rayonsJ=(.08, .065, .055, .055),
        entre=.44, jupe=.5, aisselle=.08, triangles=30000, tranches=[(0, .44), (.5, 1)], creux=[(((-.055, .828, .02), (.055, .9, .1)), 9)], fondu=dict(menton=(.035, .055, .012)),
        # le tabard pend devant et derriere, libre des jambes ; bourses a la ceinture
        coques=[(lambda p: (p.y < .56) & (p.y > .2) & (p.ax < .165) & ((p.y > .275) | (np.abs(p.z) > .085)) & ((p.l > .5) | (p.vif > .045)), 1), (lambda p: (p.y > .45) & (p.y < .62) & (p.ax > .1) & (p.ax < np.where(p.y < .54, .15, .137)), 1),
            (lambda p: (p.y > .6) & (p.ax < .128) & (p.vif > .03) & (p.l < .45), 1)],
        # dos cache par le bouclier sur la planche : le tabard s'y prolonge
        retire=lambda p: (p.z < -.0995) & (p.y > .525) & (p.y < .815) & (p.ax < .08),
        recolore=[(lambda p: (p.z < -.02) & (p.ax < .105) & (p.y > .605) & (p.y < .79), 'c1b8b6'), (lambda p: (np.abs(p.z) < .065) & (p.ax > .08) & (p.ax < .15) & (p.y > .6) & (p.y < .735), 'c1b8b6'), (lambda p: (p.z < -.02) & (p.ax < .03) & (p.y > .605) & (p.y < .79), '6e1414'), (lambda p: (p.z < -.02) & (p.ax < .1) & (p.y > .55) & (p.y < .605), '54301e')],
        os=dict(skirtF=('hips', (0, .54, .06)), skirtB=('hips', (0, .54, -.06))),
        pans=dict(haut=(.53, .03), sauf=lambda p: (np.abs(p.z) < .055) & (p.ax < .06), angles=[('skirtB', -180), ('skirtB', -105), ('skirtF', -75), ('skirtF', 75), ('skirtB', 105), ('skirtB', 180)]),
        objets=dict(shield=dict(parent='chest', modele=objets.bouclier, place=(0, .62, -.135))),
        peinture=dict(
            mats=dict(
                acier=dict(src=['8a8381', '706a69', '9a9291', '5b5555', 'aaa19f'], rough=.42, relief=1.1, ton=(.05, 1, 0)),
                sombre=dict(src=['242122', '1c1715', '13100e', '3f3939'], rough=.8, relief=1.2, ton=(.07, 1, 0)),
                blanc=dict(src=['c1b8b6', 'e4e1d4', 'd2c9c6'], ou=lambda p: (p.y > .22) & (p.y < .83), rough=.85, ton=(.08, 1.2, 0)),
                rouge=dict(src=['641317', '3d080a', '2f0507', '8a1c22'], eq=(1, .3, .96), rough=.8, ton=(.1, 1.2, 0)),
                cuir=dict(src=['41291c', '5a3826', '2f1c12'], rough=.62, ton=(.07, 1.15, 0))),
            pli=16, visage=dict(zone=lambda p: (p.y > .8) & (p.ax < .075) & (p.z > .0), front=.15, dens=2.2, doux=0))),
}
