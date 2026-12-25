"""ARK : squelette taille os par os d'apres sa planche (tete, cotes, bassin, mains, pieds, massue), crete et cape d'equipe.
python ark.py <dossier> ; puis node assembler.mjs ark <dossier> [sortie.glb]"""
import sys
from facettes import *

J = dict(hips=(None, (0, .455, 0)), spine=('hips', (0, .518, -.012)), chest=('spine', (0, .585, -.015)), neck=('chest', (0, .712, -.012)), head=('neck', (0, .772, -.006)), jaw=('head', (0, .803, 0)))
for s, g in (('L', 1), ('R', -1)):
    J |= {'shoulder' + s: ('chest', (.06 * g, .684, -.008)), 'upperArm' + s: ('shoulder' + s, (.137 * g, .672, -.008)), 'foreArm' + s: ('upperArm' + s, (.272 * g, .672, -.008)), 'hand' + s: ('foreArm' + s, (.402 * g, .672, -.008)),
          'thigh' + s: ('hips', (.070 * g, .425, 0)), 'shin' + s: ('thigh' + s, (.080 * g, .255, .002)), 'foot' + s: ('shin' + s, (.088 * g, .098, -.004)), 'toe' + s: ('foot' + s, (.100 * g, .028, .078))}
J |= dict(capeL=('chest', (.078, .665, -.058)), capeM=('chest', (0, .660, -.078)), capeR=('chest', (-.078, .665, -.058)))
GARDE = dict(hips=(2, 0, 0), spine=(3, 0, 0), chest=(1, 0, 0), neck=(-2, 0, 0), head=(-2, 0, 0), jaw=(12, 0, 0), uaL=(0, 0, -76), faL=(0, -18, 0), haL=(60, 0, 0), uaR=(5, 8, -83), faR=(0, -133, 0), thL=(-10, 0, 5), skL=(15, 0, 0), thR=(-6, 0, 5), skR=(12, 0, 0))

OS = [(8, 12, 9, 5), (39, 46, 38, 23), (68, 78, 66, 42), (99, 115, 98, 65), (123, 143, 122, 81), (141, 163, 140, 95), (158, 180, 156, 111), (173, 195, 171, 126), (196, 216, 195, 154), (222, 238, 222, 188), (250, 252, 243, 220)]
OR = [(5, 9, 5, 1), (21, 31, 20, 2), (36, 51, 35, 4), (52, 73, 51, 7), (73, 101, 71, 12), (92, 126, 89, 15), (119, 162, 116, 18), (142, 189, 140, 27), (158, 206, 157, 37), (180, 226, 180, 64), (215, 246, 216, 128)]
LAITON = [(8, 12, 8, 4), (45, 56, 43, 25), (90, 108, 89, 55), (130, 150, 129, 84), (170, 189, 168, 116), (215, 230, 214, 166)]
MATS = dict(os=dict(rampe=OS, base=141, facette=15, pente=8, arete=40, halo=6, fil=.0011, grain=1.7, fissures=34, lumiere=62, pres=.74, loin=.66, rough=.82), dent=dict(rampe=OS, base=164, lumiere=50, facette=4, arete=16, halo=4, pente=3, points=8, pres=.75, rough=.6),
            fond=dict(rampe=OS, base=13, facette=2, lumiere=12, arete=4, halo=0, points=0, rough=.95),
            crete=dict(rampe=OR, base=134, facette=9, lumiere=52, arete=26, halo=4, fil=.0011, fissures=26, points=-14, grain=1.4, eq=1, rough=.62), cape=dict(rampe=OR, base=136, facette=15, pente=6, lumiere=44, arete=24, halo=3, fil=.0010, fissures=14, points=14, grain=.7, creux=.18, pres=.46, loin=.45, eq=1, rough=.85),
            laiton=dict(rampe=LAITON, base=118, facette=8, arete=44, halo=12, rough=.45))
C = Atelier('ark', J, MATS, GARDE); # le ton suit la peinture : l'or de la planche est rendu tel quel (look.tons dans heroes3d.js)
C.ton = ((20, 190), (0, 1.)); os_ = lambda b, *m, deux=False: C.pose(b, 'os', *m, deux=deux); mir = lambda p: p * A(-1, 1, 1)


# ---------------------------------------------------------------- crane et machoire
def tete():
    S2 = lambda L: [(x * g, y, z) for g in (1, -1) for x, y, z in L]
    k = caillou((0, .8330, .0015), (.0575, .0492, .0530), 84, 2.2, 3, jit=.028, avec=S2([(.0465, .8465, .0335), (.0265, .8490, .0505), (.0080, .8480, .0555), (.0560, .8300, .0190), (.0570, .8130, .0230), (.0490, .8065, .0420), (.0290, .8080, .0560), (.0070, .8180, .0610)]))      # dome, sourcils et pommettes d'un seul tenant
    maxi = coque(S2([(.0340, .8230, .0500), (.0120, .8250, .0590), (.0460, .8060, .0470), (.0250, .8060, .0665), (.0070, .8060, .0705), (.0385, .7895, .0500), (.0225, .7890, .0690), (.0065, .7890, .0745), (.0340, .7895, .0080), (.0340, .8150, .0080)]))
    nez = coque([(.0030, .8270, .0598), (-.0030, .8270, .0598), (.0100, .8120, .0655), (-.0100, .8120, .0655), (.0036, .8060, .0738), (-.0036, .8060, .0738), (.0120, .7990, .0715), (-.0120, .7990, .0715), (0, .81, .050)])
    joue = coque([(.0380, .8180, .0500), (.0390, .7960, .0515), (.0535, .8150, .0350), (.0510, .7985, .0385), (.0592, .8180, .0060), (.0582, .8085, .0070), (.0555, .8190, -.0130), (.0550, .8120, -.0130), (.0440, .8180, 0), (.0440, .8080, .0050)])
    H = k + maxi + nez + joue + joue.mirror((1, 0, 0))
    orb = coque([(x, y, z) for z, w, h in ((.095, .0150, .0190), (.022, .0108, .0128)) for x, y in ((.0300 + sx * (w - (.0034 if v else 0)), .8285 + sy * (h - (0 if v else .0034))) for sx in (-1, 1) for sy in (-1, 1) for v in (0, 1))])
    H = H - orb - orb.mirror((1, 0, 0)); os_('head', H)
    for g in (1, -1): C.pose('head', 'fond', bloc((.0300 * g, .8285, .0215), (.0120, .0140, .0022), .001))
    dents('head', .0378, .0375, .0385, 8, .7920, .7738, 1); C.pose('head', 'fond', coque(S2([(.029, .7895, .050), (.012, .7895, .066), (.033, .7895, -.004), (.027, .784, .048), (.010, .784, .062), (.031, .784, -.004)])), bloc((0, .7665, .001), (.0405, .0245, .0035)))
    os_('head', caillou((0, .789, -.010), (.026, .012, .022), 20, 2.4, 8))


def dents(b, a, z0, r, n, y0, y1, g, tr=lambda x: x):
    q = np.linspace(-1.2, 1.2, 400); E = np.c_[a * np.sin(q), z0 + r * np.cos(q)]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(E, axis=0), axis=1))]; w = np.interp(np.abs(np.arange(n) - (n - 1) / 2), [.5, 1.5, 2.5, 3.5], [1.16, 1.02, .94, .86]); w = w / w.sum() * l[-1]; c = np.cumsum(w) - w / 2
    for i in range(n):
        s = np.interp(c[i], l, q); p = A(a * np.sin(s), 0, z0 + r * np.cos(s)); o = unit(A(np.sin(s) / a, 0, np.cos(s) / r)); y = y0 + (y1 - y0) * A(0, .45, .84, 1); h = .0052; P = [tr(p + A(0, v, 0)) for v in y]
        C.pose(b, 'dent', fut(P, [(h * .8, w[i] * .47), (h, w[i] * .49), (h * .92, w[i] * .455), (h * .55, w[i] * .33)], ref=tr(p + o) - tr(p), carre=.55, jit=.03, seed=i + n + int(y0 * 999), dome=.12))


def machoire():
    ouv = Ro.from_euler('x', -12, degrees=True).as_matrix(); piv = A(*J['jaw'][1]); tr = lambda x: (np.asarray(x, float) - piv) @ ouv.T + piv; m = lambda q: q.transform(np.c_[ouv, piv - ouv @ piv])
    p = [(.0478, .766, .002), (.0462, .7500, .018), (.0405, .7400, .040), (.0265, .7335, .0605), (.0095, .7315, .0705)]; Q = p + [tuple(mir(A(*x))) for x in p[::-1]]; r = [(.0120, .0056), (.0138, .0066), (.0145, .0072), (.0150, .0078), (.0152, .0084)]
    corps = fut(Q, r + r[::-1], 7, (0, 1, 0), jit=.05, seed=4) + caillou((0, .7275, .0645), (.0255, .0125, .0125), 28, 2.8, 6)
    for g in (1, -1): corps = corps + fut([(.0482 * g, .757, .004), (.0500 * g, .782, .002), (.0515 * g, .806, -.004)], [(.0125, .0048), (.0098, .0044), (.0055, .0040)], 6, (0, 0, 1), seed=7) + fut([(.0485 * g, .770, .010), (.0490 * g, .790, .0150), (.0488 * g, .8045, .0190)], [(.0075, .0042), (.0052, .0036), (.0026, .0026)], 6, (0, 0, 1), seed=8)
    os_('jaw', m(corps)); dents('jaw', .0335, .0360, .0365, 8, .7410, .7568, -1, tr)
    C.pose('jaw', 'fond', m(coque([(x * g, y, z) for g in (1, -1) for x, y, z in ((.027, .7445, .046), (.011, .7445, .062), (.036, .752, .008), (.027, .738, .046), (.011, .738, .060), (.036, .745, .008))])))


def crete():
    c = A(0, .831, -.002)
    def lame(a, s, R, w, e, g):
        a, s = np.radians(a), np.radians(s); d = A(np.sin(s), np.cos(a) * np.cos(s), np.sin(a) * np.cos(s)); t = A(0, -np.sin(a), np.cos(a)); r = A(.040, .60 * R, R - .003, R); C.pose('head', 'crete', fut(c + d * r[:, None] + t * rng(g).normal(size=(4, 1)) * .0010, [(e * .42, w * .72), (e * .80, w * .95), (e, w), (e * .87, w * .87)], ref=t, carre=.11, jit=.03, seed=g, dome=.03))
    for i, (a, R, w) in enumerate(zip((17, 1, -15, -31, -47, -63, -79, -95, -111, -127, -142), (.150, .168, .164, .152, .139, .127, .117, .110, .104, .097, .087), (.0205, .0212, .0205, .0198, .0192, .0188, .0184, .0180, .0176, .0168, .0155))): lame(a, 1.2 * (-1) ** i, R * (1 + .02 * (-1) ** i), w, R * .122, i)
    for g in (1, -1):
        for i, (a, s, R) in enumerate(((11, 11, .124), (-7, 15, .143), (-23, 20, .131))): lame(a + 1.5 * g, s * g, R * (1 + .025 * g * (-1) ** i), .0135, R * .118, 20 + i + 10 * g)


# ---------------------------------------------------------------- tronc
def vertebre(b, c, rx, rz, h, e=1, g=0):
    c = A(*c); os_(b, fut([c + A(0, h * k, 0) for k in (-1, -.62, 0, .62, 1)], [(rz * k, rx * k) for k in (.84, 1, .86, 1, .84)], ref=(0, 0, 1), carre=.55, jit=.05, seed=g, dome=.1), bloc(c + A(0, -.001, -rz - .006), (.0045, h * .55, .0095), .0015))
    for s in (1, -1): os_(b, bloc(c + A(s * (rx + .0055 * e), 0, -rz * .35), (.0085 * e, h * .46, .0052), .0016, rot=Ro.from_euler('z', 8 * s, degrees=True).as_matrix()))


def tronc():
    for i, (b, y) in enumerate((('neck', .778), ('neck', .759), ('neck', .740), ('chest', .720))): vertebre(b, (0, y, -.010 - .002 * i), .0165, .0135, .0084, .6, i)
    for i, (b, y) in enumerate((('spine', .558), ('spine', .532), ('hips', .506), ('hips', .480), ('hips', .456))): vertebre(b, (0, y, -.012), .0242, .0195, .0127, 1, 10 + i)
    for i, y in enumerate((.605, .632, .660)): vertebre('chest', (0, y, -.036), .017, .013, .0115, 1, 20 + i)
    os_('chest', fut([(0, .676, .058), (0, .662, .0655), (0, .636, .0705), (0, .608, .0720), (0, .585, .0690), (0, .567, .0630)], [(.0215, .0075), (.0225, .0090), (.0180, .0090), (.0172, .0088), (.0165, .0085), (.0105, .0065)], ref=(1, 0, 0), carre=.55, jit=.06, seed=31))
    for i, (yf, ys, yb, a, zf) in enumerate(((.655, .650, .672, .086, .058), (.634, .607, .640, .097, .066), (.611, .577, .610, .099, .068), (.590, .543, .582, .090, .063))):
        q = np.radians([6, 26, 47, 69, 92, 116, 140, 166]); x = a * np.sin(q) ** .80; z = np.where(np.cos(q) > 0, zf, .054) * np.cos(q); f = lisse(0, 1, q / (np.pi / 2)); y = np.where(q < np.pi / 2, yf + (ys - yf) * f, ys + (yb - ys) * lisse(0, 1, (q - np.pi / 2) / (np.pi / 2)))
        os_('chest', fut(np.c_[x, y, z], [(.0098, .0066), (.0116, .0068), (.0130, .0072), (.0138, .0076), (.0134, .0072), (.0116, .0064), (.0100, .0058), (.0085, .0052)], ref=(0, 1, 0), carre=.62, jit=.06, seed=40 + i), deux=True)
    os_('chest', caillou((.058, .6585, .0440), (.043, .0225, .0150), 36, 2.4, 9, Ro.from_euler('yz', [36, -6], degrees=True).as_matrix()), fut([(.012, .678, .058), (.062, .694, .046), (.116, .692, .010)], [.0095, .0080, .0095], 6, (0, 1, 0), seed=12), caillou((.074, .640, -.043), (.032, .040, .008), 26, 2.3, 13, Ro.from_euler('y', 24, degrees=True).as_matrix()), deux=True)
    C.pose('chest', 'fond', caillou((0, .612, .003), (.077, .060, .047), 44, 2.3, 14))
    # bassin : deux ailes en arc, le pubis en ecu, le sacrum
    os_('hips', fut([(.006, .432, .047), (.032, .4365, .050), (.060, .452, .040), (.083, .474, .016), (.090, .484, -.014), (.070, .480, -.040), (.034, .466, -.050), (.004, .458, -.048)], [(.0180, .0140), (.0210, .0160), (.0225, .0170), (.0220, .0165), (.0205, .0150), (.0175, .0120), (.0175, .0115), (.0170, .0120)], 7, (0, 1, 0), jit=.09, seed=15), caillou((.058, .424, .006), (.026, .026, .028), 28, 2.3, 16), caillou((.0800, .4760, .002), (.0245, .0290, .0360), 34, 2.3, 17), deux=True)
    os_('hips', coque([(x * g, y, z) for g in (1, -1) for x, y, z in ((.050, .452, .042), (.045, .420, .047), (.022, .372, .036), (.014, .450, .060), (.012, .405, .063), (.036, .450, .004), (.018, .378, .006), (.034, .392, .034))]))


# ---------------------------------------------------------------- bras, mains, massue
def bras():
    grand = lambda q, k, h=A(*J['handL'][1]): q.transform(np.c_[np.eye(3) * k, h * (1 - k)])
    s = A(*J['upperArmL'][1]); e = A(*J['foreArmL'][1]); h = A(*J['handL'][1]); X = lambda o, *q: [o + A(*v) for v in q]
    gros = lambda q, o, k: q.transform(np.c_[np.diag([1., k, k]), o * A(0, 1 - k, 1 - k)]); C.gros = gros
    os_('upperArmL', caillou(s + A(.001, .001, 0), (.0405, .0415, .0400), 52, 2.1, 21, jit=.035), fut(X(s, (.020, -.002, 0), (.038, -.002, 0), (.060, 0, 0), (.084, 0, 0), (.106, 0, 0), (.124, 0, 0)), [.0330, .0305, .0270, .0255, .0280, .0315], 7, seed=22), caillou(e + A(0, 0, .015), (.0275, .0300, .0240), 32, 2.4, 23), caillou(e + A(-.001, 0, -.016), (.0270, .0285, .0230), 30, 2.4, 24), deux=True)
    os_('foreArmL', caillou(e + A(.027, 0, .0145), (.0190, .0205, .0185), 26, 2.3, 25), caillou(e + A(.026, 0, -.0150), (.0200, .0215, .0185), 26, 2.3, 26), fut(X(e, (.028, 0, .0140), (.050, .001, .0150), (.074, .001, .0150), (.096, 0, .0145), (.110, 0, .0140)), [.0190, .0172, .0160, .0168, .0190], 7, seed=27),
        fut(X(e, (.028, 0, -.0145), (.050, 0, -.0135), (.074, 0, -.0130), (.096, 0, -.0130), (.110, 0, -.0130)), [.0195, .0176, .0162, .0168, .0188], 7, seed=28), fut(X(e, (.090, 0, 0), (.104, 0, 0), (.119, 0, 0), (.129, 0, 0)), [(.0300, .0190), (.0355, .0235), (.0385, .0255), (.0290, .0190)], 7, (0, 0, 1), seed=29), deux=True)
    Z = (.0245, .0083, -.0079, -.0235); poing = caillou(h + A(.010, 0, 0), (.0170, .0155, .0285), 26, 2.6, 30); G = [poing]; os_('handR', poing.mirror((1, 0, 0)))
    for i, z in enumerate(Z):      # main gauche ouverte, doigts un peu plies
        k = h + A(.057 + (0, .004, .001, -.006)[i], .001, z); G.append(phalange(h + A(.013, .001, z * .74), k, .0088, .0080, seed=i)); a = -10; l = (.95, 1.06, 1.0, .82)[i]
        for j, (L, w) in enumerate(((.0320, .0076), (.0240, .0072), (.0200, .0066))): a -= (6, 15, 16)[j]; n = k + L * l * A(np.cos(np.radians(a)), np.sin(np.radians(a)), z * (.9, .3, -.5)[j]); G.append(phalange(k, n, w * 1.02, w, seed=10 * i + j)); k = n
    k = h + A(.010, -.004, .025)
    for j, (d, L, w) in enumerate((((.62, -.22, .75), .030, .0090), ((.86, -.36, .36), .025, .0084), ((.90, -.42, .06), .021, .0076))): n = k + unit(A(*d)) * L; G.append(phalange(k, n, w, w, seed=60 + j)); k = n
    os_('handL', *[grand(m, 1.17) for m in G])
    c = h + A(.050, -.0275, 0); q = lambda a, z, r=.0312: c + A(r * np.cos(np.radians(a)), r * np.sin(np.radians(a)), z); D = []      # main droite (batie a gauche puis retournee) : fermee sur la massue
    for i, z in enumerate((.0250, .0083, -.0084, -.0248)):
        P = [q(v, z + d) for v, d in ((80, 0), (14, 0), (-54, .001), (-112, .001))]; D += [phalange(h + A(.012, .002, z * .76), P[0], .0086, .0080, seed=70 + i)] + [phalange(P[j], P[j + 1], (.0074, .0070, .0064)[j], .0079, unit(P[j] + P[j + 1] - 2 * c - A(0, 0, 2 * z)), seed=80 + 4 * i + j) for j in range(3)]
    P = [h + A(.010, -.004, .026), q(166, .040), q(226, .042), q(282, .036)]; D += [phalange(P[j], P[j + 1], .0082, .0088, unit(P[j] + P[j + 1] - 2 * c) if j else (0, 1, 0), seed=99 + j) for j in range(3)]
    for m in D: os_('handR', grand(m, 1.08).mirror((1, 0, 0)))
    ax = lambda z, x=0, y=0: c + A(x, y, z); M = [fut([ax(z) for z in (-.108, -.080, -.045, 0, .045, .095, .150, .205, .250, .285)], [.0275, .0235, .0212, .0205, .0202, .0205, .0212, .0228, .0258, .0300], 7, (0, 1, 0), jit=.05, seed=33)]
    M += [caillou(ax(-.127, .020, .004), (.0320, .0320, .0325), 40, 2.15, 34, jit=.03), caillou(ax(-.122, -.018, -.004), (.0315, .0310, .0310), 38, 2.15, 35, jit=.03), caillou(ax(.312, .013, .004), (.0330, .0325, .0330), 42, 2.15, 36, jit=.03), caillou(ax(.305, -.013, -.004), (.0320, .0320, .0310), 38, 2.15, 37, jit=.03)]
    os_('handR', *[grand(m, 1.08).mirror((1, 0, 0)) for m in M])


# ---------------------------------------------------------------- jambes et pieds
def jambes():
    Y = (.460, .447, .420, .388, .354, .320, .293, .277); L = [(.066 + .012 * (.46 - y) / .19, y, .001) for y in Y]
    os_('thighL', fut(L, [.0230, .0385, .0440, .0400, .0335, .0305, .0335, .0330], 8, jit=.08, seed=41), caillou((.0790, .2600, 0), (.0410, .0260, .0370), 44, 2.7, 42), caillou((.079, .2635, .0340), (.0225, .0225, .0125), 24, 2.4, 44), deux=True)
    Y = (.243, .230, .206, .176, .146, .122, .106, .094); os_('shinL', fut([(.080 + .008 * (.243 - y) / .15, y, 0) for y in Y], [.0370, .0435, .0385, .0330, .0338, .0425, .0490, .0380], 8, jit=.08, seed=45), deux=True)
    a = A(*J['footL'][1]); R = Ro.from_euler('y', 9, degrees=True).as_matrix(); T = lambda q: q.transform(np.c_[R, A(a[0], 0, a[2])]); sol = lambda q: q.trim_by_plane((0, 1, 0), 0.)
    xs = (-.0545, -.0150, .0150, .0425, .0675); w = (.0238, .0150, .0136, .0124, .0110); H = (.0400, .0345, .0325, .0300, .0270); zt = (.150, .152, .144, .133, .119)
    os_('footL', T(caillou((0, .0800, .001), (.0440, .0290, .0410), 36, 2.5, 51)), T(sol(fut([(0, .094, -.004), (0, .066, -.008), (0, .032, -.012), (0, .006, -.013), (0, -.010, -.013)], [(.0350, .0370), (.0400, .0415), (.0440, .0445), (.0455, .0455), (.0440, .0440)], 9, jit=.05, seed=52))),
        T(coque([(x * g, y, z) for g in (1, -1) for x, y, z in ((.037, .090, .016), (.033, .087, .032), (.036, 0, -.030), (.050, .066, .040))] + [(-.066, .050, .066), (.064, .043, .060), (-.074, .034, .078), (.074, .027, .066), (-.075, 0, .079), (.075, 0, .067), (-.030, .049, .080), (.020, .047, .082)])), deux=True)
    for i, x in enumerate(xs):
        z0 = zt[i] - .072; h = H[i]; os_('footL', T(fut([(x * .50, .083, .018), (x * .72, .068, .040), (x * .92, .045 + h * .10, z0 - .014), (x, .024 + h * .30, z0 + .004)], [(.0090, w[i] * .80), (.0125, w[i] * .88), (.0135, w[i] * .97), (.0125, w[i] * 1.0)], ref=(0, 1, 0), carre=.55, jit=.06, seed=53 + i)), deux=True)
        os_('toeL', T(sol(fut([(x, h * .53, z0 + v) for v in (-.002, .004, .018, .031, .036)], [(h * .40, w[i] * .82), (h * .52, w[i] * .97), (h * .43, w[i] * .84), (h * .50, w[i] * .95), (h * .40, w[i] * .80)], ref=(0, 1, 0), carre=.42, jit=.04, seed=60 + i, dome=.1))), T(sol(bloc((x, h * .43, z0 + .0535), (w[i], h * .44, .0185), .0030, (.95, .90)))), deux=True)


# ---------------------------------------------------------------- col, agrafe, cape
def etoffe():
    t = A(0, .15, .30, .50, .70, .85, 1); I = A((.004, .7045, .066), (.027, .717, .061), (.047, .738, .041), (.056, .760, -.002), (.047, .776, -.037), (.026, .782, -.052), (0, .782, -.057)); O = A((.004, .6770, .074), (.052, .681, .069), (.100, .697, .049), (.143, .719, -.003), (.124, .714, -.055), (.074, .688, -.083), (0, .655, -.092))
    from scipy.interpolate import PchipInterpolator as Pc
    fi, fo, fb = Pc(t, I), Pc(t, O), Pc(t, A((0, .006, .008), (.004, .012, .010), (.008, .018, .008), (.010, .022, 0), (.006, .014, -.012), (.003, .008, -.018), (0, .004, -.018)))
    g = rng(71); na, nv = 21, 8; UV = [(a / na + (g.uniform(-.012, .012) if 0 < a < na and 0 < v < nv else 0), v / nv + (g.uniform(-.022, .022) if 0 < a < na and 0 < v < nv else 0)) for a in range(na + 1) for v in range(nv + 1)]; UV = np.array(UV)
    def S(uv):
        a, v = uv[:, 0], uv[:, 1][:, None]; i, o = fi(a), fo(a); m = (i + o) / 2 + fb(a); X = (1 - v) ** 2 * i + 2 * v * (1 - v) * m + v * v * o; n = np.cross(o - i, fi(np.clip(a + .02, 0, 1)) - fi(np.clip(a - .02, 0, 1))); n /= np.linalg.norm(n, axis=1)[:, None]; n *= np.sign((n * fb(a)).sum(1))[:, None]
        return X + n * (np.interp(a, (0, .12, .4, 1), (.0040, .0095, .0165, .0170)) * (np.abs(np.sin(np.pi * (3 * v[:, 0] + .35 * np.sin(5 * a)))) - .75) * np.clip(6 * v[:, 0], 0, 1))[:, None]
    ix = lambda a, v: a * (nv + 1) + v; B = [ix(a, 0) for a in range(na + 1)] + [ix(na, v) for v in range(1, nv + 1)] + [ix(a, nv) for a in range(na - 1, -1, -1)] + [ix(0, v) for v in range(nv - 1, 0, -1)]; col = nappe(S, UV, np.array(B), .0065); C.pose('chest', 'cape', col, col.mirror((1, 0, 0)))
    a = A(0, .694, .0775); R = Ro.from_euler('x', -12, degrees=True).as_matrix(); T = lambda q: q.transform(np.c_[R * 1.14, a]); q = np.arange(16) * np.pi / 8; disque = lambda r, z: [(r * np.cos(v), r * np.sin(v), z) for v in q]
    rond = coque(disque(.0190, -.007) + disque(.0218, -.003) + disque(.0218, .0035) + disque(.0192, .0065)) - coque(disque(.0158, .0035) + disque(.0166, .0090)); v = np.arange(8) * np.pi / 4 + np.pi / 2; e = np.where(np.arange(8) % 2 == 0, .0148, .0056); b = np.c_[e * np.cos(v), e * np.sin(v)]
    C.pose('chest', 'laiton', T(rond + maille(np.concatenate([np.c_[b, np.full(8, .0030)], [[0, 0, .0085], [0, 0, .0020]]]), [(i, (i + 1) % 8, 8) for i in range(8)] + [((i + 1) % 8, i, 9) for i in range(8)]))); C.pose('chest', 'laiton', caillou((.0335, .7050, .0725), (.0068, .0068, .0060), 22, 2.1, 72), deux=True)
    # cape : grandes pointes, etoffe froissee en triangles ; chaque pointe porte une arete, chaque creux un pli, qui s'effacent en montant
    g = rng(73); bas = A((-1., .172), (-.90, .226), (-.80, .156), (-.69, .232), (-.58, .147), (-.47, .224), (-.35, .136), (-.18, .243), (.02, .113), (.22, .241), (.40, .126), (.55, .230), (.68, .149), (.78, .228), (.87, .146), (.94, .224), (1., .163)); lx, ly = .15, .56; v = lambda y: (.730 - y) / ly; pli = lambda u: np.interp(u, bas[:, 0], np.where(np.arange(len(bas)) % 2 == 0, 1., -1.))
    k = np.arange(1, len(bas) - 1); haut = lambda i: v(bas[i, 1]) - (.036 if bas[i, 1] < .13 else .046) - (v(bas[i, 1]) - (v(bas[i - 1, 1]) + v(bas[i + 1, 1])) / 2)      # pied de l'arete de chaque pointe, un peu au-dessus des creux
    bout = {i: haut(i) for i in k if i % 2 == 0}; cote = [.74, .62, .50, .38, .26, .13]; B = [(u, bout.get(i, v(y)) if 0 < i < len(bas) - 1 else .86) for i, (u, y) in enumerate(bas)] + [(1., q) for q in cote] + [(u, 0.) for u in np.linspace(1, -1, 7)] + [(-1., q) for q in cote[::-1]]
    pt = [(bas[i, 0] * (1 - .02 * z) + g.uniform(-.008, .008), q + g.uniform(-.014, .014)) for z, (q, L) in enumerate(((.715, k), (.585, (2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14)), (.455, (2, 4, 6, 7, 8, 9, 10, 12, 14)))) for i in L]; plat = len(B) + len(pt)      # rangs du bas alignes sur les pointes et les creux ; patron tasse a cet endroit : les triangles suivent les plis
    for q, m, o in ((.10, 6, .5), (.215, 6, .3), (.335, 7, .6)): pt += [(u + g.uniform(-.06, .06), q + g.uniform(-.022, .022)) for u in ((np.arange(m) + o) / m * 2 - 1) if abs(u) < .94]
    fin = [(u, v(y)) for i, (u, y) in enumerate(bas) if i in bout] + [(-1., v(bas[0, 1])), (1., v(bas[-1, 1]))]; nb = len(B) + len(pt); T = [t for z, i in enumerate(bout) for t in ((i - 1, nb + z, i), (nb + z, i + 1, i))] + [(0, nb + len(bout), 1), (len(bas) - 1, len(bas) - 2, nb + len(bout) + 1)]
    UV = np.concatenate([B, pt, fin]); UV = np.c_[UV[:, 0] * lx, np.where(UV[:, 1] < .4, ly * UV[:, 1], .4 * ly + .13 * (UV[:, 1] - .4))]; froisse = g.uniform(-.0064, .0064, len(UV)); froisse[nb:] *= .2; froisse[len(B):plat] *= .75
    def S(p):
        u, h = p[:, 0] / lx, np.where(p[:, 1] < .4 * ly, p[:, 1] / ly, .4 + (p[:, 1] - .4 * ly) / .13); a = u * 1.22; w = .118 + .094 * np.clip(h, 0, 1.1) ** .9; e = .052 - .010 * h; X = np.c_[w * np.sin(a) / np.sin(1.22), .730 - ly * h, -.080 - .066 * np.clip((h - .05) / .95, 0, 1) ** .7 + e * (1 - np.cos(a)) / (1 - np.cos(1.22))]
        N = np.c_[e * np.sin(a) / (1 - np.cos(1.22)), 0 * a, -w * np.cos(a) / np.sin(1.22)]; N /= np.linalg.norm(N, axis=1)[:, None]; bord = lisse(.55, .80, np.abs(u)); return X + N * ((pli(u) * (.0015 + (.0125 - .003 * bord) * np.clip((h - .30 * (1 - bord)) / .75, 0, 1.1) ** 1.3) + .0050 * np.clip(1 - np.abs(u - .02) / .22, 0, 1) + froisse) * lisse(.15, .30, h))[:, None]
    C.pose('chest', 'cape', nappe(S, UV, np.arange(len(B)), .0060, pointes=T))


def poids(P, b, Jt, Wt, ix):
    """La cape pend du col : chest en haut, puis capeL, capeM et capeR selon la largeur."""
    j = (b == 'chest') & (P[:, 1] < .70); j &= C.etoffe(P); p = P[j]; k = lisse(.690, .560, p[:, 1]) * .97; u = np.clip(p[:, 0] / .105, -1, 1); l, r = np.clip(u, 0, 1), np.clip(-u, 0, 1)
    Jt[j] = [ix('chest'), ix('capeL'), ix('capeM'), ix('capeR')]; Wt[j] = np.c_[1 - k, k * l, k * (1 - l - r), k * r]


def retouche(c):
    X, m, b = c['X'], c['mat'], c['os']; L = c['L']; o = (b == 'head') & (m == 'os') & (np.abs(np.abs(X[:, 0]) - .030) < .0142) & (np.abs(X[:, 1] - .8285) < .0172) & (X[:, 2] < .062) & (X[:, 2] > .012)
    L[o] *= .13 + .87 * lisse(.030, .060, X[o, 2])                                                        # orbites : noires au fond
    f = (m == 'cape') & (c['N'][:, 2] > .15) & (X[:, 1] < .655) & (X[:, 2] < -.03); L[f] = L[f] * .50; c['rough'][f] = .95                      # doublure de la cape
    p = (b == 'chest') & (m == 'os') & (X[:, 2] < .035); L[p] *= .62 + .38 * lisse(-.03, .035, X[p, 2])                                         # cotes : le dos dans l'ombre


if __name__ == '__main__':
    tete(); machoire(); crete(); tronc(); bras(); jambes(); n = {k: len(v) for k, v in C.pieces.items()}; etoffe(); q = C.pieces[('chest', 'cape')][-1].to_mesh(); arbre = cKDTree(np.asarray(q.vert_properties)[:, :3]); C.etoffe = lambda P: arbre.query(P)[0] < 4e-4
    C.ecrit(sys.argv[1], poids=poids, retouche=retouche, ouvre=('jaw', 12), dens={'head': 1.6, 'jaw': 1.6, ('head', 'crete'): 1.25, 'handL': 1.15, 'handR': 1.1, ('chest', 'laiton'): 2.2, ('chest', 'cape'): 1.1, ('chest', 'fond'): .3, ('head', 'fond'): .6, ('jaw', 'fond'): .6})
