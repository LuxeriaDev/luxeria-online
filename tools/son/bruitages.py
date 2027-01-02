"""Bruitages de Luxeria : interface, plateau et une palette par champion (timbre, geste, impact, capacité).
Usage : BANQUE=<dossier> python bruitages.py <sortie> [noms…]. Chaque palette est une seule piste MP3 (« planche ») et sons.json dit où commence chaque son.
Les notes sont prises dans ré, mi, sol, la : elles vont avec toutes les musiques (l'Arène les baisse d'un ton).
Les instants suivent les animations de heroes3d.js : un geste culmine à l'instant du contact."""
import sys, os, json, time, subprocess
from concurrent.futures import ProcessPoolExecutor
from matiere import *
from orchestre import ecrit

HAUT, MILIEU, GRAVE = gamme(79, 100), gamme(67, 90), gamme(38, 62)
def punch(f=1., c=1500, db=0): return S((0, boum(170 * f, 48 * f, .32, .028, .075, 2.2), db), (0, choc(c, .7, .016, .12), db - 3), (0, frappe_de("congas", "Tumba_HitN_v3", -3, d=.4), db - 7))
def lourd(f=1.): return S((0, boum(135 * f, 36 * f, .9, .06, .24, 2.4)), (0, explose(1., 700, .16), -4), (0, frappe_de("grosse_caisse", "hit_ff", 0, d=1.2, lache=.35), -2), (0, choc(1300, .6, .02, .15), -5))
def cloche_douce(k, r=.5, db=0): return inst("carillon", [(0, r, [k], 1)], 1.6, .55, lache=.6, db=db)

# ------------------------------------------------------------------ interface
def interface():
    R = {}
    for i, (b, k) in enumerate((("wood_click3_vl1", 5), ("wood_click_mp", 7), ("wood_click3_vl2", 4))): R[f"clic{i + 1}"] = (S((0, frappe_de("bois", b, k, d=.12), 2), (0, sonne("verre", (1760, 1976, 1568)[i], .035, .16), -13)), -31)
    R["valide"] = (S((0, frappe_de("bois", "wood_click_f_rr1", 3, d=.12), -4), (0, inst("harpe", "D5:.07 A5:.3", 1., .7)), (.07, sonne("verre", 1760, .16, .6), -15)), -26)
    R["retour"] = (S((0, frappe_de("bois", "wood_click_mp", -2, d=.12), -2), (0, inst("harpe", "A4:.07 D4:.2", .7, .5), -2), (0, souffle(.16, ((0, 1500), (1, 500)), .3), -20)), -29)
    R["onglet"] = (S((0, souffle(.15, ((0, 900), (.5, 2600), (1, 1500)), .5, 1.4), -13), (.07, inst("kalimba", "A4:.2", .5, .7)), (.07, sonne("verre", 1760, .06, .3), -16)), -29)
    R["ouvre"] = (S((0, souffle(.32, ((0, 500), (.7, 2400), (1, 2000)), .6, 1.), -12), (.05, inst("harpe", "D4:.05 A4:.05 D5:.05 E5:.3", 1., .55)), (.16, sonne("verre", 2349, .14, .5), -19)), -28)
    R["ferme"] = (S((0, souffle(.26, ((0, 2200), (1, 500)), .3, 1.), -12), (.02, inst("harpe", "E5:.05 D5:.05 A4:.05 D4:.2", .8, .45))), -30)
    R["oui"] = (S((0, frappe_de("bois", "wood_click_ff", 6, d=.1), -3), (.03, inst("kalimba", "D5:.2", .5, .7))), -28)
    R["non"] = (S((0, frappe_de("bois", "wood_click_ff", 1, d=.1), -3), (.03, inst("kalimba", "A4:.2", .5, .6))), -29)
    R["refus"] = (S((0, frappe_de("tambour_bois", "Lo_MedM_v3", -3, d=.25)), (.11, frappe_de("tambour_bois", "Lo_MedM_v2", -5, d=.25), -1), (0, boum(120, 70, .16, .03, .05), -10)), -25)
    R["choix"] = (S((0, punch(.9, 1200), -3), (0, inst("harpe", "D4+A4+D5:.6", 1.6, .8)), (.02, eclats(.45, 18, 2400, 8000, (.03, .14)), -15), (0, frappe_de("timbales", "3_Hit_v4", 0, d=.9), -5), (.05, cloche_douce(81, .6), -9)), -20)
    R["choix_autre"] = (S((0, punch(.8, 900), -3), (0, inst("harpe", "D3+A3+D4:.5", 1.2, .7)), (0, frappe_de("timbales", "1_Hit_v3", 0, d=.9), -4)), -24)
    R["tic"] = (S((0, frappe_de("claves", "claves_mp", -5, d=.12)), (0, sonne("verre", 1174, .03, .12), -14)), -31)
    R["tic_fort"] = (S((0, frappe_de("claves", "claves_ff", -3, d=.16)), (0, sonne("cristal", 1174, .09, .35), -7), (0, boum(130, 62, .2, .03, .06), -6)), -24)
    R["avis"] = (S((0, inst("carillon", "A5:.09 D6:.4", 1.4, .5, lache=.5)), (0, souffle(.2, ((0, 900), (1, 3000)), .5), -20)), -27)
    for i in (1, 2): graine(40 + i); R[f"page{i}"] = (S((0, souffle(.34, ((0, 1300), (.4, 3600), (1, 2200)), .35, .7, 0.2, .8, 1.4)), (.02, grains(.3, 60, 1500, 6000, (.001, .005), ((0, .3), (.3, 1), (1, .1)), True), 1), (.27, frappe_de("bois", "wood_click_pp_rr1", -9, d=.1), -8)), -28)
    R["parole1"] = (S((0, inst("kalimba", "E5:.07 G5:.1", .3, .5)), (0, frappe_de("bois", "wood_click_pp_rr2", 9, d=.06), -4)), -33); R["parole2"] = (S((0, inst("kalimba", "G5:.07 D5:.1", .3, .5)), (0, frappe_de("bois", "wood_click_pp_rr3", 8, d=.06), -4)), -33)
    R["trouve"] = (salle(S((0, inst("cor", "D4:.14 A4:.14 D5:.7", 1.8, .75)), (0, inst("harpe", "D4:.07 A4:.07 D5:.07 E5:.07 A5:.6", 1.6, .7), -2), (.28, frappe_de("timbales", "3_Hit_v3", 0, d=.8), -6)), 1.4, .9, .3), -21)
    R["parti"] = (salle(S((0, inst("clarinette", "A4:.16 E4:.16 D4:.5", 1.3, .5)), (.32, frappe_de("timbales", "1_Hit_v2", 0, d=.8), -8)), 1.2, .8, .3), -26); R["lie"] = (S((0, inst("carillon", "D5:.1 E5:.1 A5:.5", 1.6, .5, lache=.5)), (.2, inst("harpe", "D4+A4:.5", 1.2, .5), -4)), -26)
    R["etoile"] = (salle(S((0, pluie_de_notes("glock", HAUT, .5, 14)), (.45, inst("carillon", "D6+A6:.8", 2., .7, lache=.8)), (.45, frappe_de("arbre_cloches", "Stroke_4", 0, d=1.6), -8), (.45, boum(150, 60, .4), -9)), 1.6, 1., .35), -22)
    R["gagne"] = (salle(S((0, pluie_de_notes("harpe", gamme(50, 90, (2, 4, 6, 9, 11)), .7, 22, v=.75)), (.62, inst("cor", "A3+D4+F#4:1.3", 2.4, .75)), (.62, inst("trompette", "A4:.24 D5:.12 E5:.24 F#5:.8", 2.4, .7), -3), (.62, frappe_de("timbales", "3_Hit_v4", 0, d=1.6), -4), (.62, frappe_de("cymbales", "crash1_mp1", 0, d=2.2, hp=400), -11), (.7, pluie_de_notes("glock", gamme(86, 103, (2, 4, 6, 9)), .7, 14), -10)), 2.2, 1., .35), -19)
    R["jouer"] = (salle(S((0, souffle(.3, ((0, 300), (.8, 2600), (1, 1800)), .8, .9), -9), (.2, inst("cor", "A3+D4:.15 D4+A4:.9", 2., .85)), (.2, inst("harpe", "A3:.05 D4:.05 E4:.05 F#4:.05 A4:.05 D5:.05 F#5:.7", 1.8, .8)), (.35, frappe_de("timbales", "3_Hit_v4", 0, d=1.4), -2), (.35, punch(.8, 1000), -4), (.36, frappe_de("cymbales", "crash1_pp1", 0, d=1.8, hp=500), -8)), 1.8, .95, .3), -19)
    R["pret"] = (salle(S((0, frappe_de("tambour", "HDrumL_Hit_v3_rr1", -2, d=.7)), (0, boum(150, 48, .5), -2), (0, inst("trombone_stac", "D3+A3:.3", .9, .8), -3), (.02, sonne("metal", 880, .16, .7), -14)), 1.2, .9, .25), -19)
    return R

# ------------------------------------------------------------------ plateau
def jeu():
    R = {}
    for i in range(4):
        graine(100 + i); R[f"pas_herbe{i + 1}"] = (S((0, grains(.1, 46, 1400, 6500, (.001, .006), ((0, 1), (.4, .7), (1, .1)), True, puis=1.6), 2), (0, boum(105 + 8 * i, 58, .16, .02, .035), -7), (0, choc(700, .8, .012, .08), -9)), -34)
        graine(110 + i); R[f"pas_pierre{i + 1}"] = (S((0, frappe_de("bois", ("wood_click_f_rr1", "wood_click_f_rr2", "wood_click2_mp", "wood_click_mp")[i], -9 + i, d=.09), -2), (0, boum(130 + 9 * i, 66, .14, .016, .03), -4), (0, choc(2100 + 250 * i, 1.2, .008, .06), -7), (.012, grains(.05, 8, 900, 3000, (.002, .006), ((0, 1), (1, .2)), True), -2)), -33)
        graine(120 + i); R[f"pas_mousse{i + 1}"] = (S((0, feuilles(.13, ((0, .5), (.25, 1), (1, 0)), 420, 1200, 4200), 0), (0, boum(92 + 7 * i, 50, .2, .025, .05), -4), (.01, grains(.05, 5, 500, 1500, (.004, .01), ((0, 1), (1, 1)), True), -1)), -34)
    graine(130); R["selection"] = (S((0, inst("harpe", "D4+A4:.4", 1., .6)), (.02, sonne("cristal", 1174, .16, .6), -14), (0, frappe_de("tambour", "HDrumS_HitMuted_v2_rr1", 0, d=.3), -5)), -27)
    R["cible"] = (S((0, inst("kalimba", "E5:.15", .5, .6)), (0, frappe_de("bois", "wood_click_mp", 4, d=.1), -6)), -31)
    R["tour"] = (salle(S((0, inst("cor", "A3:.13 D4:.6", 1.6, .7)), (0, inst("harpe", "A4:.13 D5:.5", 1.4, .7), -1), (.13, frappe_de("timbales", "3_Hit_v3", 0, d=1.), -5), (.13, cloche_douce(81), -10)), 1.5, .9, .3), -21)
    R["tour_autre"] = (salle(S((0, frappe_de("tambour", "HDrumL_Hit_v2_rr1", -3, d=.7)), (.14, frappe_de("tambour", "HDrumL_Hit_v2_rr2", -3, d=.7), -3), (0, inst("tuba", "D2:.4", 1., .5), -6)), 1.3, .8, .25), -27)
    R["soin"] = (salle(S((0, inst("harpe", "D5:.06 E5:.06 A5:.06 D6:.5", 1.4, .6)), (.12, inst("carillon", "A5+D6:.6", 1.6, .4, lache=.6), -6), (0, balaye(bruit(.7, .6), CF([(0, 1500), (.7, 6000)], .7), 1.) * C([(0, 0), (.2, 1), (.7, 0)], .7)[:, None], -15)), 1.4, 1., .35), -24)
    R["poison"] = (S((0, bulles(.6, 26, 180, 720, ((0, 1), (1, .3)), (.02, .07))), (0, balaye(bruit(.6, 0., .8), CF([(0, 5200), (.6, 2600)], .6), 1.4) * C([(0, 0), (.08, 1), (.6, 0)], .6)[:, None], -13), (0, inst("basson", "E2:.18 D2:.3", .8, .5), -10)), -25)
    R["feu"] = (S((0, flamme(.75, ((0, 0), (.12, 1), (.45, .5), (1, 0)), 800, 60)), (0, choc(900, .6, .04, .3), -4), (0, boum(140, 60, .3), -8)), -23)
    R["vitesse"] = (S((0, souffle(.55, ((0, 400), (.7, 4200), (1, 5000)), .65, 1.3, .5), -4), (.05, pluie_de_notes("psalterion", gamme(70, 90), .3, 8, v=.6, queue=.6), -4), (.3, sonne("verre", 2637, .12, .5), -14)), -25)
    R["vide"] = (salle(S((0, envers(souffle(.6, ((0, 1600), (1, 90)), .2, 1.4)), -3), (.4, boum(90, 30, .8, .15, .25)), (0, inst("verre", "D5:.7", 1.2, .5), -12)), 1.6, .6, .3), -24)
    R["garde"] = (S((0, sonne("metal", 620, .22, 1.), -3), (0, sonne("cristal", 1480, .12, .5), -9), (0, choc(2600, .9, .014, .1), -4), (0, boum(210, 90, .2, .02, .05), -5)), -20)
    R["arrivee"] = (salle(S((0, envers(eclats(.55, 34, 1600, 7000, (.02, .1), courbe=((0, 1), (1, .15)))), -5), (.1, souffle(.5, ((0, 400), (.9, 3200), (1, 1200)), .85, 1.), -9), (.62, punch(.85, 1100), -2), (.62, inst("harpe", "D4+A4:.4", 1.1, .7), -3), (.63, eclats(.35, 14, 2200, 8000, (.02, .12)), -13)), 1.2, 1., .25), -22)
    R["ko"] = (salle(S((0, lourd(.95)), (0, eclats(.8, 44, 1100, 6500, (.03, .22)), -7), (0, frappe_de("timbales", "1_Hit_v4", 0, d=1.6), -2), (.03, inst("trombone", "D2+A2:.5", 1.4, .8), -7), (.05, gravats(.9, 70, 500, 2400), -7)), 1.9, .85, .3), -14)
    R["mur_touche"] = (S((0, pierre(150, .05)), (0, gravats(.5, 40), -2), (0, punch(.8, 900), -4)), -19); R["mur_casse"] = (S((0, lourd(.9), -2), (0, pierre(110, .08, .6)), (.02, gravats(1.1, 150, 350, 2200)), (.25, pierre(140, .05), -7, -.4), (.42, pierre(170, .05), -10, .4)), -15)
    R["objectif"] = (salle(S((0, sonne("cloche", 330, .9, 2.4), 0), (0, sonne("cristal", 1318, .3, 1.2), -9), (0, punch(.8, 1400), -3), (.01, eclats(.4, 20, 2200, 8000), -11)), 1.6, 1., .3), -16)
    R["alerte"] = (salle(S((0, inst("cloches", "D4:1.2", 2.6, .7, lache=1.)), (.42, inst("cloches", "D4:1.2", 2.4, .6, lache=1.), -2), (0, inst("trombone", "D3+A3:.25 -:.17 D3+A3:.4", 1.2, .7), -6), (0, frappe_de("timbales", "1_Hit_v3", 0, d=1.), -4)), 1.8, .8, .3), -20)
    R["objectif_detruit"] = (salle(S((0, lourd(.8), 1), (0, sonne("cloche", 165, 1.6, 4.), -2), (.02, eclats(1.6, 90, 900, 7000, (.04, .4)), -4), (.08, gravats(1.4, 120), -6), (.5, frappe_de("cymbales", "crash1_ff2", 0, d=2.6, hp=300), -8), (.02, frappe_de("arbre_cloches", "Stroke_1_", -5, d=2.), -9)), 2.6, .9, .35), -13, 4.5)
    R["feu_avance"] = (salle(S((0, flamme(2.2, ((0, 0), (.45, 1), (.7, .7), (1, 0)), 520, 50)), (0, inst("trombone", "D2:.9 E2:.9", 2.6, .7), -5), (.9, explose(1.3, 600, .3), -5), (.9, frappe_de("timbales", "1_Hit_v4", 0, d=1.4), -3), (0, frappe_de("tom2", "RollS_v2", 0, d=1., lache=.1), -14)), 1.8, .8, .25), -19)
    R["terrain"] = (salle(S((0, balaye(bruit(1.3, 1.6, .7), CF([(0, 140), (.8, 420), (1.3, 150)], 1.3), .9) * C([(0, 0), (.3, 1), (1., .8), (1.3, 0)], 1.3)[:, None], 6), (.1, gravats(1.1, 90, 300, 1500, ((0, .3), (.7, 1), (1, .1)))), (1.12, pierre(95, .1, .7), 1), (1.12, frappe_de("timbales", "2_Hit_v3", 0, d=1.), -5)), 1.3, .8, .2), -19)
    R["portail"] = (salle(S((0, balaye(bruit(1.1, .7, .9), CF([(0, 300), (.6, 2200), (1.1, 700)], 1.1), 3.) * C([(0, 0), (.5, 1), (1.1, 0)], 1.1)[:, None], 2), (0, inst("vibra_arco", "D5:1.", 1.8, .7), -6), (0, inst("verre", "A5:1.", 1.6, .6), -10)), 1.8, .9, .35), -23)
    for i in range(3): graine(150 + i); R[f"artifice{i + 1}"] = (salle(S((0, explose(1.1, (800, 1200, 600)[i], .2)), (.03, grains(1.3, 240, 2400, 8000, (.002, .012), ((0, .2), (.15, 1), (1, .02)), True), -1), (.02, pluie_de_notes("glock", HAUT, .7, 12, False), -14)), 2.4, .8, .45), -21)
    R["fusee"] = (S((0, balaye(bruit(.9, .2, .5), CF([(0, 700), (.9, 3800)], .9), 5.) * C([(0, .2), (.3, 1), (.9, 0)], .9)[:, None], 6)), -31)
    R["soir"] = (salle(S((0, inst("celli", "D3+A3:2.2", 3.4, .55, lache=.7)), (.2, inst("verre", "A5:2.", 3., .5), -9), (.3, frappe_de("carillon_vent", "slowDesc1", -3, d=2.6), -12), (0, frappe_de("gong", "gong_p", -3, d=3.), -12)), 2.8, .7, .45), -25, 5.)
    R["remplace"] = (salle(S((0, inst("cor", "D4:.12 A3:.12 D4:.5", 1.4, .65)), (.24, punch(.9, 1200), -5), (.24, frappe_de("tambour", "HDrumL_Hit_v2_rr1", 0, d=.8), -4)), 1.4, .9, .25), -22)
    R["final"] = (salle(S((0, lourd(.75), 2), (0, frappe_de("grosse_caisse", "hit_ff", -4, d=2.2), 0), (0, frappe_de("cymbales", "crash1_ff3", -3, d=2.6, hp=250), -7), (0, inst("trombone", "D2+A2+D3:.9", 2., 1.), -5), (.04, eclats(1.2, 50, 900, 6000, (.04, .3)), -10)), 2.8, .8, .4), -13, 4.)
    R["releve"] = (salle(S((0, inst("celli", "D3:.5 E3:.5 A3:1.4", 3.2, .6)), (1., inst("cor", "A3+D4:1.3", 2.6, .5), -3), (1., inst("harpe", "D4:.08 A4:.08 D5:.08 E5:.08 A5:.8", 2., .5), -5)), 2.4, .8, .4), -23, 4.)
    # pluie de PRINCE : une boucle parfaite de six secondes (tirages circulaires)
    graine(170); d = 6.; o = S((0, balaye(bruit(d, .3, .9), 3400., .5), -6), d=d); o = np.concatenate([o, o]); n = int(d * SR); o = o[n - n // 2:2 * n - n // 2]; u = np.linspace(0, 1, 4000); o[:4000] *= 1.; b = grains(d, 1500, 2600, 9000, (.001, .004), ((0, 1), (1, 1)), True, circ=True); c = grains(d, 260, 700, 2200, (.003, .012), ((0, 1), (1, 1)), False, 6., circ=True); w = bruit(d, .4, .95); w = filtre(filtre(w, 900, "high", True), 7000, "low", True)
    R["pluie"] = (S((0, w, -3), (0, b, 5), (0, c, -3), d=d), -31, 6.2, True)
    return R

# ------------------------------------------------------------------ les vingt champions
def aie(nom, n, v=.8, chute=.72, db=0, **k): return S((0, tord(inst(nom, n, .6, v, **k), [(0, 1.05), (.06, 1.), (.3, chute)]), db), (0, punch(1., 1300), -9))
def chute(x, d=1.1, bas=.45): return tord(x, [(0, 1.), (.25, .92), (d, bas)])

def braut():
    feu = lambda d, *e: flamme(d, e or ((0, 0), (.15, 1), (1, 0)), 620, 55); t = lambda R, d=1.4, v=.9, **k: S((0, inst("trombone", R, d, v, **k)), (0, inst("tuba", R, d, v, **k), -4))
    R = dict(nom=(salle(S((0, t("D2:.14 D2:.14 A2:.7", 1.7)), (0, frappe_de("tom2", "HitS_v4_rr1", 0, d=.6)), (.14, frappe_de("tom2", "HitS_v4_rr2", 0, d=.6)), (.28, lourd(1.), -3), (.28, feu(1.1), -5)), 1.4, .8, .22), -16),
      elan=(S((.05, souffle(.55, ((0, 160), (.8, 900), (1, 300)), .8, .9, 1.2), 3), (.08, tord(t("D2:.35", .8, .7), [(0, .85), (.4, 1.12)]), -7), (.3, feu(.35, (0, 0), (.6, 1), (1, 0)), -6)), -24),
      cast=(S((0, feu(1.7, (0, 0), (.3, .15), (.85, 1), (1, .6)), -3), *[(q, S((0, frappe_de("tom2", "HitS_v4", -4, d=.5)), (0, boum(120, 44, .4, .04, .1), 1), (0, choc(700, .7, .02, .1), -6)), -4 + i) for i, q in enumerate((.5, .7, .9, 1.1))], (.55, tord(t("D2:1.05", 1.5, .7), [(0, .8), (1.1, 1.3)]), -4), (1.1, frappe_de("cymbale", "cresc_1.5s", 0, d=.62, tot=0, lache=.03), -12)), -20),
      pouvoir=(salle(S((0, np.tanh(3 * t("D2+A2:.75", 1.6, 1.1)) * .55), (0, feu(1.5, (0, .7), (.1, 1), (1, 0)), 2), (0, lourd(.9), -1), (0, frappe_de("cymbales", "crash1_mf1", -3, d=1.8, hp=350), -12)), 1.8, .8, .28), -14),
      bond=(S((.04, feu(.7, (0, 0), (.9, 1), (1, .2)), -4), *[(q, S((0, boum(110, 45, .3, .03, .07)), (0, choc(500, .7, .02, .1), -5)), -3 + 2 * i) for i, q in enumerate((.26, .44, .6))], (.74, souffle(.55, ((0, 180), (.5, 700), (1, 1700)), .85, .9, 1.1), 5), (.7, tord(t("D2:.5", .9, .8), [(0, .8), (.55, 1.5)]), -6)), -19),
      ecrase=(salle(S((0, lourd(.72), 4), (0, frappe_de("grosse_caisse", "hit_ff", -5, d=2.2), 2), (0, feu(1.5, (0, .8), (.06, 1), (1, 0)), 3), (.02, gravats(1.2, 140, 300, 1900), 1), (0, t("D2:.6", 1.3, 1.1), -4), (.03, pierre(85, .1, .8), 0)), 2., .75, .3), -10.5),
      aie=(aie("trombone", "A2:.25", .9, .7), -23), ko=(salle(S((0, chute(t("A2:.9", 1.7, .9))), (.72, boum(110, 40, .5), -2), (0, feu(1.2, (0, .6), (1, 0)), -8)), 1.6, .7, .3), -20))
    for i in (1, 2): graine(1010 + i); R[f"coup{i}"] = (S((0, punch(.8, 1000)), (0, explose(.7, 900, .1), -3), (0, feu(.6, (0, 1), (1, 0)), -3), (0, frappe_de("tom2", f"HitS_v4_rr{i}", -2, d=.5), -4)), -15)
    return R

def scrab():
    gl = lambda d=.5, n=30, **k: eclats(d, n, 2200, 9500, (.012, .1), "verre", **k); cr = lambda d=.4, n=60: grains(d, n, 1800, 8000, (.001, .005), ((0, .3), (.7, 1), (1, .2)), True)
    R = dict(nom=(salle(S((0, inst("glock", "D6:.09 A5:.09 E6:.6", 1.3, .8)), (0, inst("xylo", "D5:.09 A4:.09 E5:.2", .8, .7), -4), (.18, gl(.5, 26), -7), (.18, inst("verre", "A5:.8", 1.4, .6), -8)), 1.3, 1., .3), -19),
      elan=(S((.02, cr(.36, 50), 0), (.05, sonne("verre", 1760, .16, .5), -14), (.2, souffle(.42, ((0, 1200), (.45, 5200), (1, 2600)), .5, 1.6, .2), -2), (.4, gl(.3, 10), -13)), -25),
      cast=(salle(S((.1, balaye(bruit(1.2, .3, .9), CF([(0, 700), (1.1, 5200)], 1.2), 1.6) * C([(0, 0), (.8, 1), (1.2, .1)], 1.2)[:, None], -2), (.2, pluie_de_notes("glock", HAUT, .95, 16, v=.5), -9), (.2, inst("verre", "D5+A5:1.", 1.4, .7), -7), (.3, cr(.9, 90), -4), (1.22, frappe_de("mains", "SoloClap_vl4", 5, d=.12), 0), (1.22, sonne("verre", 2349, .25, .8), -7), (1.24, souffle(.36, ((0, 900), (.8, 6500), (1, 7000)), .8, 1.3, .2), -2)), 1.3, 1., .25), -21),
      pouvoir=(salle(S((0, sonne("cristal", 587, .7, 1.9), -4), (0, gl(.9, 60)), (0, lourd(1.15), -5), (0, cr(.8, 160), 2), (.05, sonne("verre", 1174, .6, 1.8), -9), (.12, frappe_de("arbre_cloches", "Stroke_6", 3, d=1.2), -13)), 1.7, 1., .3), -14.5),
      aie=(aie("xylo", "A5:.2", .9, .8), -23), ko=(salle(S((0, inst("glock", "E6:.1 D6:.1 A5:.1 G5:.1 E5:.5", 1.4, .7)), (.1, gl(.9, 40, courbe=((0, .4), (.4, 1), (1, .05))), -4), (.4, boum(120, 50, .4), -6)), 1.6, .9, .35), -20))
    for i in (1, 2): graine(1110 + i); R[f"coup{i}"] = (S((0, punch(1.15, 2600), -1), (0, gl(.45, 30), 0), (0, choc(5200, .8, .018, .12), -3), (0, sonne("cristal", 1174 * (1, 1.122)[i - 1], .14, .6), -9)), -16)
    return R

def vini():
    R = dict(nom=(salle(S((0, inst("vibra", "A4:.1 D5:.1 E5:.1 A5:.8", 1.6, .8)), (0, inst("violons_pizz", "D4:.1 -:.1 A4:.2 D5:.3", 1., .8), -3), (.3, pluie_de_notes("glock", HAUT, .45, 11), -10), (.3, sonne("cristal", 1760, .3, 1.2), -13)), 1.5, 1., .32), -19),
      elan=(S((.14, souffle(.5, ((0, 600), (.72, 3400), (1, 1200)), .72, 1.5, .5), 0), (.2, pluie_de_notes("glock", HAUT, .3, 8, queue=.4), -10)), -26),
      cast=(salle(S((.2, pluie_de_notes("vibra", gamme(57, 88), 1.2, 18, v=.6, queue=.8), -2), (.3, balaye(bruit(1.15, .4, .9), CF([(0, 900), (1.1, 6500)], 1.15), 2.) * C([(0, 0), (1.05, 1), (1.15, 0)], 1.15)[:, None], -6), (1., inst("verre", "A5:.5", .8, .8), -7), (.95, envers(sonne("cristal", 1174, .22, .5)), -9)), 1.4, 1., .3), -22),
      pouvoir=(salle(S((0, sonne("cristal", 880, .9, 2.4), -2), (0, inst("vibra", "D5+A5+E6:1.2", 2.2, .8), -1), (0, pluie_de_notes("glock", HAUT, .6, 16), -7), (0, punch(1.1, 2400), -8), (.02, frappe_de("arbre_cloches", "Stroke_10", 2, d=1.6), -12)), 2., 1., .35), -17),
      reflet=(S((.16, sonne("cristal", 1760, .16, .6), -5), (.12, envers(souffle(.22, ((0, 5000), (1, 900)), .2, 1.4, .2)), -4), (.34, souffle(.3, ((0, 5200), (1, 1400)), .15, 3., .1), 0), (.34, sonne("verre", 2349, .2, .6), -8), (.34, inst("vibra", "A5:.06 E5:.06 D5:.2", .8, .8), -5)), -19),
      aie=(aie("vibra", "A5:.25", .9, .8), -23), ko=(salle(S((0, chute(inst("vibra", "A5:.12 E5:.12 D5:.12 A4:.8", 1.6, .8), 1.4, .6)), (.05, eclats(.9, 34, 1800, 8000), -8), (.5, boum(120, 50, .4), -6)), 1.7, .9, .35), -20))
    for i in (1, 2): graine(1210 + i); R[f"coup{i}"] = (S((0, punch(1.05, 2200)), (0, pluie_de_notes("glock", HAUT, .16, 6, queue=.5), -9), (0, sonne("cristal", 1318 * (1, .89)[i - 1], .16, .6), -9), (0, choc(3800, .8, .02, .12), -6)), -16)
    return R

def koga():
    dt = lambda R, d=1.4, v=.85: inst("dantranh", R, d, v); croque = lambda f=1.: S((0, grains(.13, 60, 900 * f, 5200 * f, (.001, .006), ((0, 1), (.3, .5), (.45, 1), (1, .1)), True, puis=1.5), 4), (0, balaye(bruit(.16, .4), CF([(0, 2400 * f), (.16, 700 * f)], .16), 1.2) * C([(0, 0), (.01, 1), (.16, 0)], .16)[:, None], 0), (.05, bulles(.16, 9, 500, 1400), -7)); jus = lambda: S((0, eclabousse(.5, 1500, .07, 24)), (0, croque(), -1))
    R = dict(nom=(salle(S((0, dt("D3:.1 A3:.1 D4:.1 E4:.7", 1.6)), (.3, frappe_de("tambour", "HDrumL_Hit_v3_rr1", -2, d=.8), -3), (.3, boum(120, 46, .5), -5), (.3, frappe_de("claves", "claves_ff", -4, d=.2), -9)), 1.3, .9, .25), -18),
      elan=(S((.06, souffle(.55, ((0, 420), (.7, 2300), (1, 700)), .72, 1.3, .8), 1), (.05, dt("A2:.06 D3:.2", .7, .5), -8)), -26), loin=(S((.14, tord(plasma(.01), [(0, 1)]), -90), *[(.22 + i * .075, souffle(.11, ((0, 700), (.5, 2100), (1, 900)), .5, 1.6, .6), -2 - i) for i in range(6)], (.2, dt("D4:.06 A3:.2", .8, .5), -9)), -26),
      croque=(S((0, croque(1.)), (.13, croque(1.15), -6)), -24), boit=(balaye(bruit(.55, .3, .4), CF([(0, 500), (.45, 1900), (.55, 2300)], .55), 5.) * (C([(0, 0), (.1, 1), (.45, .8), (.55, 0)], .55) * (1 + .6 * np.sin(T(.55) * 170)))[:, None], -28),
      cast=(salle(S((.1, inst("celli", "D3:1.3", 1.8, .5), -5), (.5, dt("D3:.2 E3:.2 A3:.2 D4:.4", 1.4, .7), -2), (.95, frappe_de("tambour", "HDrumL_Hit_v3_rr2", -3, d=.6), -3), (1.05, souffle(.45, ((0, 300), (.9, 2600), (1, 900)), .92, 1.2), 0)), 1.4, .8, .3), -22),
      pouvoir=(salle(S((0, lourd(.9), -1), (0, jus(), 0), (0, dt("D3+A3+D4:.9", 1.8, 1.), -4), (.03, gravats(.8, 70), -5), (.02, frappe_de("tambour", "HDrumL_Hit_v3_rr1", -5, d=1.), -2)), 1.7, .85, .3), -15),
      aie=(aie("dantranh", "A3:.25", .9, .75), -23), ko=(salle(S((0, chute(dt("E4:.12 D4:.12 A3:.12 D3:1.", 1.8), 1.5, .55)), (.4, croque(), -6), (.5, boum(120, 45, .5), -4)), 1.5, .8, .3), -20))
    for i in (1, 2): graine(1310 + i); R[f"coup{i}"] = (S((0, punch(1., 1700)), (0, jus(), -1), (0, frappe_de("tambour", f"HDrumS_Hit_v3_rr{i}", 0, d=.5), -5)), -15.5)
    return R

def jay():
    ka = lambda R, d=1.3, v=.8: inst("kalimba", R, d, v); fe = feuilles
    R = dict(nom=(salle(S((0, ka("D4:.1 G4:.1 A4:.1 D5:.5", 1.4)), (.3, inst("ocarina", "A5:.12 D6:.5", 1.2, .6), -5), (.1, fe(.9, ((0, 0), (.3, 1), (1, 0)), 160), -11), (.3, frappe_de("tambour_bois", "Hi_MedM_v2", 0, d=.4), -6)), 1.4, .9, .3), -19),
      elan=(S((.05, fe(.62, ((0, 0), (.7, 1), (1, .1)), 300), -2), (.14, souffle(.45, ((0, 500), (.78, 2300), (1, 900)), .78, 1.2), 0)), -26), loin=(S((.02, tord(inst("vibra_arco", "D5:.4", .7, .8), [(0, .9), (.4, 1.35)]), -5), (.05, balaye(bruit(.4, .3), CF([(0, 700), (.36, 4200)], .4), 3.) * C([(0, 0), (.34, 1), (.4, 0)], .4)[:, None], -3), (.42, plasma(.4, ((0, 420), (1, 330)), ((0, 1), (.7, .7), (1, 0)), ((0, 3600), (1, 1500)), 2.6, .25), 0), (.42, sonne("verre", 1174, .16, .5), -9)), -22),
      cast=(salle(S((.25, fe(1.4, ((0, 0), (.5, .7), (.9, 1), (1, .4)), 240), -5), (.35, ka("D4:.18 E4:.18 G4:.18 A4:.18 D5:.18 E5:.18 G5:.2", 1.6, .6), -2), (.3, balaye(bruit(1.4, .6, .9), CF([(0, 400), (1.3, 3000)], 1.4), 1.8) * C([(0, 0), (1.3, 1), (1.4, 0)], 1.4)[:, None], -7), (1.12, S((0, boum(130, 48, .5)), (0, frappe_de("tambour_bois", "Lo_MedM_v3", -5, d=.4), -2)), -3)), 1.4, .9, .28), -22),
      pouvoir=(salle(S((0, pluie_de_notes("harpe", gamme(50, 88), .65, 20, v=.7, queue=1.6)), (.1, inst("ocarina", "D5+A5:1.1", 2., .6), -5), (.1, ka("D4+A4+D5:.8", 1.8), -3), (0, fe(1.3, ((0, .5), (.2, 1), (1, 0)), 260), -7), (0, boum(110, 52, .5), -6), (.35, inst("carillon", "E6+A6:.9", 1.8, .4, lache=.8), -10)), 1.9, 1., .35), -18.5),
      aie=(aie("ocarina", "D6:.2", .8, .78), -24), ko=(salle(S((0, chute(inst("ocarina", "A5:.16 E5:.16 D5:.9", 1.7, .6), 1.4, .7)), (.1, fe(1.3, ((0, .2), (.4, 1), (1, 0)), 260), -4), (.75, boum(110, 48, .5), -5)), 1.6, .85, .35), -21))
    for i in (1, 2): graine(1410 + i); R[f"coup{i}"] = (S((0, punch(1.05, 1500)), (0, fe(.45, ((0, 1), (.2, .8), (1, 0)), 420), -2), (0, frappe_de("tambour_bois", ("Hi_MedM_v3", "Lo_MedM_v3")[i - 1], 0, d=.35), -4), (0, frappe_de("marimba", None, 0, d=.1), -60)), -16)
    return R

def ad():
    ps = lambda R, d=1.4, v=.7: inst("psalterion", R, d, v, oct=0); ch = lambda R, d=1.6, v=.5: inst("carillon", R, d, v, lache=.6)
    R = dict(nom=(salle(S((0, ps("D5:.1 A5:.1 E5:.1 D6:.7", 1.6)), (.3, ch("A5:.8"), -6), (.3, inst("harpe", "D4+A4:.8", 1.6, .6), -3)), 1.6, 1., .35), -20),
      elan=(S((.04, sonne("verre", 1976, .07, .3), -10), (.12, souffle(.5, ((0, 700), (.74, 3600), (1, 1500)), .74, 1.6, .4), 0)), -27), loin=(S((.08, sonne("verre", 1976, .08, .3), -9), (.36, souffle(.36, ((0, 4200), (1, 1500)), .18, 2.6, .2), 0), (.36, ps("A5:.2", .6, .6), -9)), -25),
      cast=(salle(S((.18, sonne("verre", 1174, .3, .9), -7), (.3, bulles(.8, 60, 300, 2200, ((0, .3), (1, 1)), (.01, .04)), -4), (.5, tord(sonne("verre", 587, .7, 1.), [(0, .8), (.8, 1.7)]), -9), (1.12, sonne("verre", 2637, .05, .2), -3), (1.22, sonne("verre", 2637, .05, .2), -6), (.6, ps("D5:.25 E5:.25 A5:.25 D6:.3", 1.4, .5), -6)), 1.4, 1., .28), -23),
      pouvoir=(salle(S((0, jet(.4, 3000), -7), (.04, inst("harpe", "D4:.05 A4:.05 D5:.05 E5:.05 A5:.05 D6:1.", 2., .75)), (.1, ch("D5+A5+E6:1.2", 2.2, .6), -3), (.1, inst("flute", "A5:.9", 1.8, .4), -8), (.05, balaye(bruit(1.1, .4, .9), CF([(0, 1800), (1.1, 7500)], 1.1), 1.) * C([(0, 0), (.25, 1), (1.1, 0)], 1.1)[:, None], -13)), 2., 1., .4), -19),
      aie=(aie("psalterion", "D6:.2", .9, .8), -24), ko=(salle(S((0, chute(ps("D6:.14 A5:.14 E5:.14 D5:.9", 1.7), 1.5, .7)), (.1, eclats(.6, 16, 1800, 6000), -11), (.7, boum(115, 50, .4), -6)), 1.7, .9, .35), -21))
    for i in (1, 2): graine(1510 + i); R[f"coup{i}"] = (S((0, punch(1.15, 2100), -1), (0, eclats(.25, 12, 2400, 7000, (.02, .08)), -7), (.01, jet(.2, 3200), -8), (0, choc(4300, 1., .012, .08), -4), (0, ps(("E5:.15", "A5:.15")[i - 1], .5, .8), -8)), -17)
    return R

def cazou():
    ba = lambda R, d=1.4, v=.8, **k: inst("basson", R, d, v, **k); om = lambda d=.6, p=.7: S((0, envers(balaye(bruit(d, 1., .9), CF([(0, 1400), (d, 160)], d), 1.6) * np.exp(-T(d) / (d * .35))[:, None]), 3)); fil = lambda n=4, p=.07: S(*[(i * p, frappe_de("bois", ("wood_click3_vl1", "wood_click2_mp", "wood_click_mp")[i % 3], 2 - 2 * (i % 3), d=.08), -2 * (i % 2), (-1) ** i * .5) for i in range(n)])
    R = dict(nom=(salle(S((0, ba("A2:.13 D3:.13 E3:.13 D3:.7", 1.7)), (0, fil(5, .1), -5), (.38, inst("verre", "A5:.8", 1.4, .5), -11), (.2, om(.6), -9)), 1.8, .7, .35), -19),
      elan=(S((0, om(.44), 0), (.4, souffle(.3, ((0, 2600), (1, 500)), .2, 1.4, .5), 0), (.06, fil(3, .09), -9)), -24),
      cast=(salle(S((0, om(.34), -2), (.3, fil(9, .085), -2), (.3, tord(ba("D2:1.1", 1.6, .7), [(0, .9), (1.2, 1.35)]), -4), (.35, inst("vibra_arco", "E5:.9", 1.6, .6), -8), (.95, souffle(.75, ((0, 220), (.6, 1300), (1, 380)), .6, 1.3, .9), 2)), 1.7, .7, .3), -21),
      pouvoir=(salle(S((0, lourd(.85), -2), (0, ba("D2+A2:.6", 1.4, 1.), -3), (0, balaye(bruit(.8, .9, .9), CF([(0, 1800), (.8, 200)], .8), 1.3) * np.exp(-T(.8) / .2)[:, None], 1), (.05, fil(4, .06), -6), (.02, inst("vibra_arco", "D4:.8", 1.5, .5), -10)), 1.9, .7, .35), -16),
      aie=(aie("basson", "E3:.25", .9, .7), -23), ko=(salle(S((.0, S((0, sonne("barre", 740, .06, .3)), (0, choc(3000, 1., .01, .06))), -8), (0, chute(ba("E3:.16 D3:.16 A2:1.", 1.8), 1.5, .5)), (.3, fil(8, .09), -4), (.62, boum(110, 45, .5), -4)), 1.9, .7, .35), -20))
    for i in (1, 2): graine(1610 + i); R[f"coup{i}"] = (S((0, punch(.95, 1100)), (0, S((0, frappe_de("fouet", f"slapstick_rr{i}", -4, d=.25))), -6), (0, balaye(bruit(.45, .9, .9), CF([(0, 2200), (.45, 220)], .45), 1.6) * np.exp(-T(.45) / .1)[:, None], 1), (0, ba(("D2:.2", "E2:.2")[i - 1], .5, 1.), -7)), -16)
    return R

def abyss():
    bas = lambda R, d=1.5, v=.9: S((0, inst("marimba", R, d, v)), (0, inst("tuba", R, d, v * .8), -5)); ea = eclabousse
    R = dict(nom=(salle(S((0, bas("D2:.16 A2:.16 D2:.7", 1.7)), (0, frappe_de("didgeridoo", "Short1", -3, d=.4), -6), (.32, ea(1., 900, .2), -5), (.32, boum(100, 36, .7, .06, .2), -4)), 1.7, .7, .3), -17),
      elan=(S((0, balaye(bruit(.75, .8, .8), CF([(0, 200), (.36, 1300), (.75, 700)], .75), .9) * C([(0, 0), (.36, 1), (.75, .2)], .75)[:, None], 3), (.1, bulles(.6, 40, 250, 1100), -3)), -23),
      cast=(salle(S((.1, souffle(.36, ((0, 150), (1, 420)), .8, .9, 1.4), 0), (.44, S((0, lourd(.85)), (0, ea(.7, 800, .14), -3)), -2), (.62, balaye(bruit(.95, .7, .95), CF([(0, 260), (.9, 2400)], .95), 2.2) * (C([(0, 0), (.85, 1), (.95, .3)], .95) * (1 + .5 * np.sin(2 * np.pi * np.cumsum(CF([(0, 5), (.95, 13)], .95)) / SR)))[:, None], 4), (.62, bulles(.9, 90, 260, 1700, ((0, .4), (1, 1))), -3), (.62, tord(inst("tuba", "D2:.9", 1.3, .7), [(0, .85), (.9, 1.3)]), -6)), 1.6, .8, .28), -18),
      pouvoir=(salle(S((0, sonne("cristal", 294, 1., 2.6), 0), (0, sonne("cristal", 880, .5, 1.6), -7), (0, lourd(.9), -3), (0, inst("tuba", "D2:.9", 1.6, .9), -5), (.02, grains(.7, 90, 1800, 7000, (.002, .008), ((0, 1), (1, .1)), True), -1)), 2., .95, .35), -15.5),
      brise=(salle(S((0, eclats(.9, 60, 700, 5200, (.04, .3), "cristal"), 0), (0, punch(.8, 1200), -2), (.02, gravats(.6, 50, 900, 3600), -4)), 1.6, 1., .3), -16),
      aie=(aie("tuba", "A2:.3", .9, .72), -22), ko=(salle(S((0, chute(bas("A2:.2 D2:1.1", 2.), 1.6, .55)), (.1, ea(1.3, 700, .3), -4), (.7, lourd(.8), -5)), 2., .7, .35), -18))
    for i in (1, 2): graine(1710 + i); R[f"coup{i}"] = (S((0, punch(.8, 900)), (0, ea(.8, (1100, 1400)[i - 1], .13), 0), (0, lourd(1.), -8)), -15)
    return R

def prince():
    g = guitare; D3, A3, D4, E4, G4, A4, D5, E5, A5 = 50, 57, 62, 64, 67, 69, 74, 76, 81; dl = lambda x, t=.27, n=2, f=-9: S((0, x), *[(t * (i + 1), x, f * (i + 1), (-1) ** i * .5) for i in range(n)])
    R = dict(nom=(dl(S((0, g([D4], .14)), (.13, g([E4], .14)), (.26, g([G4], .14)), (.39, g([A4], .9, vib=1.)), (.39, g([D3, A3], .9, r=1.2), -6), (.39, frappe_de("caisse", "low_sn_Main_vl3", 0, d=.4), -6)), .26, 2, -11), -17),
      elan=(S((.12, souffle(.5, ((0, 400), (.72, 2100), (1, 700)), .72, 1.2), 0), (.1, g([D3], .4, etouffe=True), -10)), -25), loin=(S((.1, g([D3, A3], .24, etouffe=True), -3), (.34, dl(g([D4, A4], .6, r=.8), .19, 1, -12), 0), (.34, souffle(.35, ((0, 2400), (1, 900)), .2, 2.), -5)), -20),
      cast=(salle(S((.2, frappe_de("mains", "SoloClap_vl3", 6, d=.1), -2), (.3, g([D3], .2, etouffe=True), -8), (.55, g([D3], .2, etouffe=True), -6), (.78, g([A3], .2, etouffe=True), -5), (.98, g([D3, A3, D4], 1.35, r=2.), 0), (.98, frappe_de("grosse_caisse", "hit_f", 0, d=.8), -2), (1.3, g([A4], .27, 9, glisse=-.05), -1), (1.56, g([D5], .27, glisse=-.05), -1), (1.82, g([E5], .5, vib=1.4, glisse=-.09), 0)), 1.6, .9, .25), -18),
      pouvoir=(salle(S((0, explose(2.2, 500, .55, 1.3), 1), (0, g([D3, A3, D4], 2.4, r=3.), -2), (0, g([A5], 2.1, r=3., vib=1.5, glisse=-.06), -5), (.1, balaye(bruit(2.4, .3, .95), 3000., .5) * C([(0, 0), (.6, 1), (1.6, .8), (2.4, 0)], 2.4)[:, None], -9), (.35, explose(1.4, 350, .4), -7, .6)), 2.2, .85, .35), -15, 4.),
      aie=(S((0, g([A4], .35, glisse=.25)), (0, punch(1., 1400), -7)), -23), ko=(salle(S((0, tord(g([D3, A3, D4], 1.7, r=2.5), [(0, 1.), (.3, .95), (1.6, .35)])), (.55, boum(110, 45, .5), -3), (.5, g([D3], .3, etouffe=True), -8)), 1.7, .8, .3), -20))
    for i in (1, 2): graine(1810 + i); R[f"coup{i}"] = (S((0, punch(1., 1600)), (0, g([(D3, E4)[i - 1], (A3, A4)[i - 1]], .5, r=.7), -4), (0, frappe_de("caisse", "hi_sn_Main_vl4", 0, d=.35), -7), (0, choc(2800, .8, .02, .12), -6)), -16)
    return R

def xixz():
    ch = lambda d=.6, a=70, b=70, e=((0, 1), (1, 0)): plasma(d, ((0, a), (1, b)), e, ((0, 500), (.5, 1500), (1, 500)), 1.8, .3); me = lambda f=440, r=.3: S((0, sonne("metal", f, r, r * 4)), (0, choc(2400, .9, .012, .1), -4))
    R = dict(nom=(salle(S((0, inst("trombone_stac", "D2:.14 D2:.14 A2:.3", 1., .9)), (0, inst("tuba", "D2:.14 D2:.14 A2:.5", 1.2, .9), -3), (.28, me(294, .5), -5), (.28, ch(.9, 110, 55), -5), (.28, boum(120, 40, .6), -3)), 1.5, .8, .25), -17),
      elan=(S((.08, ch(.4, 60, 140, ((0, 0), (.85, 1), (1, .3))), 0), (.12, souffle(.45, ((0, 260), (.76, 1300), (1, 500)), .76, 1., 1.), 1)), -23), loin=(S((.06, ch(.32, 70, 170, ((0, 0), (.9, 1), (1, .2))), 0), (.36, ch(.45, 190, 120, ((0, 1), (.6, .7), (1, 0))), 1), (.36, sonne("metal", 660, .14, .5), -9), (.36, souffle(.4, ((0, 2200), (1, 700)), .2, 1.6), -2)), -20),
      garde=(S((0, me(370, .35), 0), (0, ch(.6, 130, 65), -2), (0, boum(180, 70, .3), -4)), -18), aie=(S((0, aie("tuba", "D3:.25", .9, .7)), (0, ch(.25, 200, 80), -4)), -22),
      ko=(salle(S((0, ch(1.5, 150, 30, ((0, 1), (.6, .6), (1, 0))), 0), (.0, chute(inst("trombone", "A2:.9", 1.6, .8), 1.4, .5), -4), (.5, me(220, .5), -5), (.8, lourd(.8), -5), (.86, me(262, .3), -8)), 1.8, .75, .3), -18))
    R["cast"] = R["garde"]; R["pouvoir"] = R["garde"]
    for i in (1, 2): graine(1910 + i); R[f"coup{i}"] = (S((0, punch(.8, 1100)), (0, me((330, 294)[i - 1], .22), -3), (0, ch(.45, 240, 70), -1), (0, explose(.5, 1000, .07), -6)), -15)
    return R

def ark():
    ta = lambda k=0, v="v3_rr1", d=.9: frappe_de("tambour", "HDrumL_Hit_" + v, k, d=d); bl = lambda R, d=1.2, v=.85: inst("balafon", R, d, v)
    R = dict(nom=(salle(S((0, ta()), (.16, ta(2, "v2_rr1")), (.3, ta(-3)), (0, bl("D4:.16 A4:.14 D4:.4", 1.2), -4), (.3, inst("tuba", "D2:.6", 1.2, .8), -5), (.3, pierre(110, .08, .6), -6)), 1.5, .75, .25), -17),
      elan=(S((.12, souffle(.62, ((0, 140), (.75, 800), (1, 260)), .75, .9, 1.3), 4), (.1, frappe_de("maracas_g", "Shake1U_rr1", 0, d=.5), -13)), -23),
      cast=(salle(S((.1, souffle(.8, ((0, 200), (.4, 900), (.75, 500), (1, 1300)), .92, 1., 1.1), 3), (.3, ta(0, "v2_rr1"), -6), (.5, ta(0, "v2_rr2"), -4), (.68, ta(2, "v3_rr2"), -3), (.86, lourd(.78), 2), (.86, gravats(.6, 70, 300, 1700), 0)), 1.5, .75, .25), -16),
      pouvoir=(salle(S((0, balaye(bruit(.7, 1.6, .7), CF([(0, 160), (.5, 460), (.7, 200)], .7), .9) * C([(0, 0), (.1, 1), (.55, .8), (.7, 0)], .7)[:, None], 7), (0, gravats(.7, 120, 350, 2000, ((0, 1), (.7, .8), (1, .1)))), (.14, pierre(130, .06), -2, -.4), (.3, pierre(150, .06), -1, .4), (.46, pierre(100, .09, .6), 1), (.46, frappe_de("tambour_bois", "Lo_MedM_v3", -7, d=.4), -3), (.46, inst("tuba", "D2:.5", 1., .8), -7)), 1.4, .75, .22), -16),
      aie=(aie("balafon", "A4:.25", .9, .7), -22), ko=(salle(S((0, chute(inst("tuba", "A2:.9", 1.6, .8), 1.4, .55)), (0, bl("A4:.13 E4:.13 D4:.5", 1.), -4), (.5, lourd(.8), -3), (.75, sonne("bois", 420, .05, .3), -5), (.92, sonne("bois", 390, .05, .3), -9)), 1.6, .75, .3), -18))
    for i in (1, 2): graine(2010 + i); R[f"coup{i}"] = (S((0, punch(.75, 850), 1), (0, sonne("bois", (300, 340)[i - 1], .06, .4), -2), (0, gravats(.5, 50, 500, 2400), -1), (0, ta(-2, f"v3_rr{i}"), -4)), -15)
    return R

def fakie():
    pl = lambda d=.4, a=220, b=90, e=((0, 1), (1, 0)), F=((0, 2600), (1, 700)): plasma(d, ((0, a), (1, b)), e, F, 3., .2); vi = lambda R, d=1.3, v=.8: inst("vibra", R, d, v)
    R = dict(nom=(salle(S((0, vi("D5:.08 A4:.08 D5:.08 E5:.08 A5:.6", 1.4)), (.32, pl(.7, 440, 110), -5), (0, frappe_de("congas", "Quinto_HitN_v3", 4, d=.3), -5), (.16, frappe_de("congas", "Quinto_HitN_v2", 6, d=.3), -7), (.32, punch(1.1, 2000), -5)), 1.3, 1., .28), -18),
      elan=(S((.28, tord(pl(.3, 160, 520, ((0, 0), (.9, 1), (1, .2)), ((0, 600), (1, 3400))), [(0, 1), (1, 1)]), -3), (.56, pl(.35, 900, 160, ((0, 1), (1, 0)), ((0, 5200), (1, 900))), 2), (.56, choc(2600, .8, .02, .1), -4), (.56, boum(260, 80, .25, .03, .06), -4)), -19),
      cast=(salle(S((.52, S((0, boum(140, 50, .4)), (0, choc(900, .7, .02, .12), -5)), -2), (.55, vi("D4:.12 A4:.12 D5:.12 E5:.12 A5:.2", 1.2, .6), -5), (.6, balaye(bruit(.75, .5, .95), CF([(0, 300), (.7, 3600)], .75), 3.) * C([(0, 0), (.68, 1), (.75, 0)], .75)[:, None], 3), (.8, pl(.5, 70, 210, ((0, 0), (.95, 1), (1, 0)), ((0, 500), (1, 2600))), -1), (.75, envers(sonne("cristal", 880, .25, .55)), -7)), 1.6, .95, .3), -19),
      pouvoir=(salle(S((0, tord(pl(.5, 700, 70), [(0, 1)]), 0), (0, lourd(1.1), -4), (0, souffle(.5, ((0, 5200), (1, 260)), .06, 2.), 0), (.05, vi("A5+E5:.1 D5+A4:.7", 1.6, .8), -4), (.02, eclats(.5, 18, 2400, 8000), -10)), 1.9, .95, .35), -16),
      aie=(S((0, aie("vibra", "E5:.2", .9, .75)), (0, pl(.2, 500, 150), -8)), -23), ko=(salle(S((0, pl(1.3, 420, 40, ((0, 1), (.5, .5), (1, 0))), -2), (0, chute(vi("A5:.12 E5:.12 D5:.7", 1.5), 1.3, .55), -2), (.65, boum(115, 45, .5), -3)), 1.6, .85, .3), -20))
    for i in (1, 2): graine(2110 + i); R[f"coup{i}"] = (S((0, punch(1.1, 2200), -1), (0, pl(.4, (520, 600)[i - 1], 80), 0), (0, explose(.4, 1500, .05), -5)), -16)
    return R

def guard():
    fe = lambda f=520, r=.35, d=None: S((0, sonne("metal", f, r, d)), (0, choc(3000, .9, .01, .08), -5)); en = lambda q="Hit1_v3", k=-4, d=1.: frappe_de("enclume", q, k, d=d)
    R = dict(nom=(salle(S((0, inst("cor", "D3:.16 A3:.16 D4:.8", 1.8, .85)), (0, inst("trombone", "D3:.32 D3:.8", 1.8, .6), -5), (.32, frappe_de("timbales", "3_Hit_v4", 0, d=1.2), -3), (.32, en(), -10), (.32, fe(440, .4), -10)), 1.7, .8, .28), -17),
      elan=(S((.1, balaye(bruit(.24, 0., .5), CF([(0, 3000), (.24, 6800)], .24), 3.) * C([(0, 0), (.16, 1), (.24, 0)], .24)[:, None], -7), (.14, souffle(.6, ((0, 180), (.72, 1000), (1, 320)), .72, .9, 1.2), 3)), -23),
      cast=(salle(S((.16, balaye(bruit(.5, 0., .5), CF([(0, 2200), (.5, 6500)], .5), 4.) * C([(0, 0), (.35, 1), (.5, 0)], .5)[:, None], -5), (.4, inst("cor", "D3:.4 A3:.45", 1.5, .7), -2), (.86, fe(660, .4), -7), (1., souffle(.26, ((0, 300), (1, 900)), .85, .9, 1.2), 2), (1.24, S((0, lourd(.8)), (0, fe(330, .5), -3), (0, en("Hit2_v3", -7), -7)), 1)), 1.6, .85, .28), -16),
      pouvoir=(salle(S((0, sonne("verre", 587, 1.3, 2.6), -2), (0, sonne("cristal", 880, .9, 2.2), -6), (0, balaye(bruit(1.1, .4, .95), CF([(0, 700), (.6, 5200), (1.1, 6500)], 1.1), 2.4) * C([(0, 0), (.5, 1), (1.1, 0)], 1.1)[:, None], -4), (0, inst("verre", "A5:1.2", 2., .8), -5), (.05, inst("cor", "D4+A4:.9", 1.8, .6), -5), (.55, sonne("verre", 2349, .5, 1.4), -10)), 2., 1., .35), -18),
      aie=(S((0, aie("cor", "D4:.25", .9, .75)), (0, fe(500, .12), -8)), -22), ko=(salle(S((0, chute(inst("cor", "A3:.18 E3:.18 D3:.9", 1.8, .8), 1.5, .6)), (.45, fe(290, .5), -4), (.62, lourd(.8), -3), (.7, fe(350, .3), -8), (.9, fe(410, .2), -12)), 1.8, .75, .3), -18))
    for i in (1, 2): graine(2210 + i); R[f"coup{i}"] = (S((0, punch(.78, 1200)), (0, fe((370, 415)[i - 1], .28), -2), (0, en(("Hit1_v2", "Hit2_v2")[i - 1], -5, .8), -7), (0, grains(.35, 30, 3000, 9000, (.002, .01), ((0, 1), (1, 0))), -8)), -15)
    return R

def calix():
    ch = lambda R, d=1.6, v=.6: inst("carillon", R, d, v, lache=.6); mg = lambda d=.6, a=1200, b=6000: balaye(bruit(d, .4, .95), CF([(0, a), (d, b)], d), 2.) * C([(0, 0), (d * .5, 1), (d, 0)], d)[:, None]
    R = dict(nom=(salle(S((0, ch("D5:.12 G5:.12 A5:.12 E6:.9", 1.8)), (.1, inst("harpe", "D4:.06 A4:.06 D5:.06 A5:.8", 1.6, .6), -4), (.36, frappe_de("arbre_cloches", "Stroke_3", 0, d=1.6), -12), (.36, inst("verre", "D5:.8", 1.5, .5), -9)), 1.8, 1., .38), -20),
      elan=(S((.08, pluie_de_notes("glock", HAUT, .4, 9, queue=.4), -9), (.1, mg(.42, 700, 4200), 0), (.52, souffle(.35, ((0, 4600), (1, 1300)), .15, 2.2, .3), 0), (.52, ch("A5:.2", .8), -8)), -23),
      cast=(salle(S((.15, pluie_de_notes("harpe", gamme(50, 86), .8, 18, v=.6, queue=.8), -2), (.2, mg(.85, 500, 4800), 0), (.2, inst("vibra_arco", "D5:.8", 1.5, .6), -8), (.98, souffle(.28, ((0, 1200), (1, 5200)), .8, 1.8, .3), 0)), 1.6, 1., .3), -22),
      pouvoir=(salle(S((0, sonne("cloche", 587, .9, 2.4), -4), (0, ch("D5+A5+E6:1.", 2.2, .8), -1), (0, lourd(1.1), -6), (0, frappe_de("arbre_cloches", "Stroke_10", 0, d=1.8), -9), (0, mg(1., 1000, 7000), -3), (.03, pluie_de_notes("glock", HAUT, .6, 14), -11)), 2., 1., .38), -17.5),
      aie=(aie("carillon", "E6:.2", .9, .8), -24), ko=(salle(S((0, chute(ch("E6:.13 A5:.13 G5:.13 D5:.9", 1.8), 1.5, .65)), (.2, mg(.9, 4200, 500), -4), (.7, boum(115, 48, .5), -5)), 1.8, .85, .38), -21))
    for i in (1, 2): graine(2310 + i); R[f"coup{i}"] = (S((0, punch(1.1, 1900), -1), (0, ch(("A5+E6:.2", "G5+D6:.2")[i - 1], .9, .9), -5), (0, mg(.35, 5000, 900), -1), (0, eclats(.3, 12, 2600, 8000), -12)), -17)
    return R

def ranium():
    bu = lambda d=.5, n=30: bulles(d, n, 160, 900, ((0, 1), (1, .3)), (.015, .06)); xy = lambda R, d=1., v=.8: inst("xylo", R, d, v); sif = lambda d=.6: balaye(bruit(d, 0., .8), CF([(0, 6500), (d, 3000)], d), 1.6) * C([(0, 0), (.04, 1), (d, 0)], d)[:, None]; lame = lambda: S((0, sonne("barre", 1660, .1, .5), -7), (0, balaye(bruit(.16, 0., .4), CF([(0, 7500), (.16, 3200)], .16), 2.4) * C([(0, 0), (.015, 1), (.16, 0)], .16)[:, None], 2))
    R = dict(nom=(salle(S((0, xy("E4:.09 -:.05 E4:.09 G4:.09 D4:.3", 1.)), (0, inst("basson", "E2:.23 G2:.09 D2:.5", 1.2, .7), -4), (.32, bu(.6, 26), -4), (.3, frappe_de("vibraslap", "rr1", 0, d=.9), -14)), 1.3, .9, .25), -19),
      elan=(S((.08, lame(), -7), (.12, souffle(.36, ((0, 900), (.68, 4200), (1, 1800)), .68, 1.8, .3), 0)), -25),
      cast=(salle(S((.15, bu(.9, 46), 0), (.3, sif(.8), -8), (.25, xy("D4:.14 E4:.14 G4:.14 A4:.14 D5:.1", 1.2, .5), -6), (.92, souffle(.42, ((0, 500), (.8, 3800), (1, 1200)), .82, 1.5, .5), 3)), 1.3, .9, .22), -22),
      pouvoir=(salle(S((0, punch(1., 1700)), (0, lame(), -1), (.02, sif(1.1), -3), (.04, bu(.9, 50), 2), (.02, frappe_de("flexatone", "flexatone_slap1", -5, d=.8), -12), (0, inst("basson", "D2:.5", 1., .9), -6)), 1.4, .9, .25), -16),
      aie=(aie("xylo", "G4:.2", .9, .75), -23), ko=(salle(S((0, xy("A4:.09 G4:.09 E4:.09 D4:.3", 1., .7)), (.05, chute(inst("basson", "E3:.9", 1.5, .7), 1.3, .5), -3), (.3, bu(.9, 40), -4), (.6, boum(115, 48, .5), -4)), 1.5, .85, .3), -20))
    for i in (1, 2): graine(2410 + i); R[f"coup{i}"] = (S((0, punch(1.15, 2000), -1), (0, lame(), 0), (.01, bu(.35, 14), -2), (0, sif(.3), -9)), -16.5)
    return R

def rapido():
    gr = lambda q="Hit_rr1", d=.8: frappe_de("grelots", q, 0, d=d); ne = lambda d=.5, f=1500: neige(d, 260, f); gl = lambda d=.5, e=((0, 0), (.5, 1), (1, 0)): S((0, balaye(bruit(d, .2, .7), CF([(0, 1500), (d * .6, 3800), (d, 2200)], d), 1.2) * C([(a * d, b) for a, b in e], d)[:, None], 0), (0, ne(d, 1800), -6))
    R = dict(nom=(salle(S((0, inst("violons_spic", "D5:.09 D5:.09 E5:.09 A5:.3", 1., .85)), (0, gr("sleighbell2_hit_2", 1.), -5), (.27, gr("sleighbell2_hit_loud", 1.2), -4), (.27, ne(.5), -3), (.27, punch(1.1, 1800), -6)), 1.3, 1., .28), -19),
      elan=(S((.1, gl(.5, ((0, 0), (.75, 1), (1, .1))), 0), (.1, gr("Hit_rr2", .6), -14)), -25), glisse=(S((.06, gl(.5, ((0, 0), (.3, .7), (.85, 1), (1, .2))), 2), (.2, gr("sleighbell2_hit_2", .7), -11), (.25, souffle(.3, ((0, 600), (1, 3000)), .85, 1.2), 0)), -21), glisse2=(S((.04, gl(.72, ((0, 0), (.3, .7), (.9, 1), (1, .2))), 2), (.36, souffle(.4, ((0, 500), (1, 3800)), .9, 1.2), 3), (.36, gr("sleighbell2_hit_loud", .8), -8)), -20),
      cast=(salle(S((.2, gl(.4), -4), (.26, gr("sleighbell2_hit_2", .8), -8), (.5, souffle(.2, ((0, 500), (1, 1500)), .85, 1.), 0), (.66, S((0, punch(.85, 1000)), (0, ne(.45, 1200), 1)), 0), (.7, balaye(bruit(.4, .4, .95), CF([(0, 700), (.36, 4200)], .4), 1.6) * C([(0, 0), (.34, 1), (.4, 0)], .4)[:, None], 0)), 1.3, 1., .25), -20),
      pouvoir=(salle(S((0, balaye(bruit(1.4, .5, .95), CF([(0, 2600), (.5, 1200), (.9, 3400), (1.4, 900)], 1.4), 1.8) * C([(0, .4), (.15, 1), (.9, .7), (1.4, 0)], 1.4)[:, None], 4), (0, gr("sleighbell2_shake1", 1.4), -5), (0, inst("violons_spic", "D5:.08 E5:.08 A5:.08 D6:.3", 1., .85), -4), (0, ne(1., 1700), -4), (0, boum(130, 50, .5), -4)), 1.6, 1., .3), -18),
      aie=(aie("violons_spic", "A5:.2", .9, .8), -23), ko=(salle(S((0, inst("violons_pizz", "A5:.1 E5:.1 D5:.1 A4:.3", 1., .8)), (.1, gl(.8, ((0, .3), (.4, 1), (1, 0))), -3), (.5, S((0, boum(120, 48, .5)), (0, ne(.5, 1100), 0)), -2), (.5, gr("sleighbell2_hit_2", .9), -8)), 1.5, .9, .3), -20))
    for i in (1, 2): graine(2510 + i); R[f"coup{i}"] = (S((0, punch(1.05, 1800)), (0, ne(.4, (1400, 1800)[i - 1]), 1), (0, gr(f"Hit_rr{i}", .5), -13), (0, choc(3600, .7, .02, .1), -5)), -16)
    return R

def se7en():
    pi = lambda d=.5, n=10: eclats(d, n, 2600, 6200, (.03, .12), "barre", ((0, 1), (1, .3))); cu = lambda R, d=1.2, v=.85: S((0, inst("trompette_stac", R, d, v)), (0, inst("trombone_stac", R.replace("5", "4").replace("4:", "4:") if False else R, d, v, oct=-1), -4)); de = lambda n=5, p=.07: S(*[(i * p * (1 + .12 * i), frappe_de("bois", ("wood_click_ff", "wood_click3_vl2", "wood_click_f_rr1")[i % 3], -3 + 2 * (i % 3), d=.08), -1.5 * i, (-1) ** i * .4) for i in range(n)])
    roue = lambda: S(*[(t, frappe_de("bois", "wood_click3_vl1", 5 + (i % 2), d=.05), -4 + 3 * t) for i, t in enumerate(np.cumsum(np.geomspace(.028, .13, 15)) - .028)])
    R = dict(nom=(salle(S((0, cu("D4:.1 -:.05 D4:.1 E4:.1 A4:.4", 1.2)), (.35, pi(.7, 14), -7), (.35, frappe_de("vibraslap", "rr2", 0, d=1.), -13), (0, de(4, .08), -7), (.35, punch(1., 1500), -5)), 1.3, .95, .25), -18),
      elan=(S((.12, souffle(.5, ((0, 420), (.76, 2100), (1, 700)), .76, 1.2), 1), (.1, de(3), -10)), -25),
      cast=(S((.16, de(4, .05), -3), (.4, souffle(.2, ((0, 900), (1, 2600)), .6, 1.6), -4), (.5, roue(), 0), (.5, frappe_de("caisse", "low_sn_Main_vl1", 0, d=.3), -14), (.6, inst("violons_pizz", "D4:.15 E4:.15 D4:.15 E4:.15 G4:.15", 1., .5), -9)), -24),
      pouvoir=(salle(S((0, sonne("cloche", 1174, .5, 1.6), -5), (0, cu("A4+D5:.35", 1., .85), -2), (.03, pi(.6, 14), -6), (0, punch(1., 1500), -6)), 1.4, 1., .28), -19),
      perdu=(salle(S((0, tord(inst("trombone", "E3:.3 D3:.9", 1.6, .8), [(0, 1), (.35, 1), (1.3, .72)])), (0, frappe_de("flexatone", "flexatone_slap2", -7, d=.8), -14), (0, punch(.9, 900), -5)), 1.3, .85, .25), -20),
      gros_lot=(salle(S((0, cu("D4:.09 D4:.09 D4:.09 A4:.5 -:.05 D5:.7", 2., .95)), (.27, pi(1.4, 44), -4), (0, frappe_de("cymbales", "crash1_mf2", 0, d=2., hp=400), -9), (0, lourd(.9), -4), (.3, pluie_de_notes("glock", HAUT, 1., 22), -8)), 1.8, 1., .3), -15.5),
      lancer=(S((.3, frappe_de("mains", "SoloClap_vl4", 3, d=.1), -2), (.32, souffle(.34, ((0, 2600), (1, 500)), .75, 1.2), 1)), -21), de=(salle(S((0, lourd(.85), 1), (0, sonne("bois", 250, .07, .4), 0), (.12, pierre(170, .05), -7), (.03, pi(.7, 16), -7)), 1.5, .85, .25), -14),
      aie=(aie("trompette_stac", "A4:.2", .8, .75), -23), ko=(salle(S((0, tord(inst("trombone", "A3:.25 G3:.25 E3:.25 D3:.8", 2., .75), [(0, 1), (.9, 1), (1.7, .7)])), (.6, pi(.9, 20), -7), (.75, boum(115, 46, .5), -3)), 1.5, .85, .3), -20, 4.))
    for i in (1, 2): graine(2610 + i); R[f"coup{i}"] = (S((0, punch(.95, 1500), 1), (0, pi(.35, 7), -7), (0, frappe_de("congas", "Conga_HitN_v3", -2, d=.4), -5)), -15.5)
    return R

def betta():
    ha = lambda R, d=1.5, v=.7: inst("harpe", R, d, v); fl = lambda R, d=1.4, v=.6: inst("alto_bec", R, d, v); po = lambda d=.6: S((0, pluie_de_notes("glock", HAUT, d * .7, 10, queue=.6), -6), (0, balaye(bruit(d, .3, .95), CF([(0, 2200), (d, 7800)], d), 1.4) * C([(0, 0), (d * .3, 1), (d, 0)], d)[:, None], -9))
    R = dict(nom=(salle(S((0, ha("D4:.07 A4:.07 D5:.07 E5:.07 A5:.8")), (.28, fl("D5:.12 E5:.12 A5:.7", 1.6), -2), (.28, po(.8), -8)), 1.7, 1., .35), -20),
      elan=(S((.1, eclats(.3, 8, 2600, 6000, (.03, .1), "barre"), -9), (.44, souffle(.36, ((0, 1200), (.4, 3200), (1, 1500)), .3, 1.6, .4), 0), (.44, ha("A4:.05 D5:.2", .8, .6), -6)), -25),
      cast=(salle(S((.15, po(.9), -2), (.22, ha("D4:.12 E4:.12 G4:.12 A4:.12 D5:.12 E5:.3", 1.6, .6), 0), (.98, souffle(.44, ((0, 900), (.8, 3600), (1, 2600)), .8, 1.6, .4), -1), (1., tord(inst("verre", "A5:.4", .9, .7), [(0, .9), (.45, 1.25)]), -7)), 1.6, 1., .3), -23),
      pouvoir=(salle(S((0, pluie_de_notes("harpe", gamme(50, 90), .5, 18, v=.75, queue=1.6)), (.05, fl("A5:.9", 1.8, .6), -4), (.05, inst("carillon", "D5+A5:1.", 2., .5, lache=.8), -5), (0, po(1.1), -5), (0, boum(120, 56, .4), -8)), 1.9, 1., .38), -19),
      aie=(aie("alto_bec", "D6:.2", .8, .8), -24), ko=(salle(S((0, chute(fl("A5:.16 E5:.16 D5:.8", 1.6), 1.4, .7)), (.1, pluie_de_notes("harpe", gamme(50, 86), .7, 16, False, .55), -3), (.7, boum(115, 50, .4), -5), (.3, eclats(.7, 16, 2600, 6000, (.03, .12), "barre"), -10)), 1.7, .9, .35), -21))
    for i in (1, 2): graine(2710 + i); R[f"coup{i}"] = (S((0, punch(1.1, 1700), -1), (0, ha(("D4+A4:.15", "E4+A4:.15")[i - 1], .7, .95), -4), (0, eclats(.3, 9, 2600, 6500, (.02, .09), "barre"), -8), (0, po(.35), -8)), -17)
    return R

def moms():
    vb = lambda R, d=1.8, v=.7: inst("vibra", R, d, v, lache=.5); ce = lambda R, d=1.8, v=.6: inst("celli", R, d, v, lache=.4)
    R = dict(nom=(salle(S((0, vb("D4:.14 A4:.14 D5:.14 E5:.9", 2.)), (.28, ce("D3+A3:.9", 1.8), -4), (.28, coeur(), -3)), 1.6, .85, .32), -19),
      elan=(S((.1, balaye(bruit(.4, .6), CF([(0, 400), (.36, 2200)], .4), 1.6) * C([(0, 0), (.34, 1), (.4, .1)], .4)[:, None], 0), (.46, souffle(.32, ((0, 2600), (1, 900)), .2, 1.6), 0), (.46, vb("A4:.2", .8), -8)), -24),
      cast=(salle(S((.3, coeur(), 0), (.83, coeur(), 2), (.3, ce("D3:.6 E3:.7", 1.8, .6), -3), (.83, vb("D4:.18 A4:.18 D5:.18 E5:.3", 1.6, .55), -3), (.96, balaye(bruit(.62, .6, .9), CF([(0, 500), (.6, 3000)], .62), 1.5) * C([(0, 0), (.56, 1), (.62, 0)], .62)[:, None], -5)), 1.6, .85, .3), -21),
      pouvoir=(salle(S((0, coeur(.09), 2), (.02, vb("D4+A4+E5+A5:1.4", 2.6, .8), 0), (.02, ce("D3+A3+E4:1.5", 2.6, .7), -2), (.05, inst("harpe", "D4:.05 A4:.05 D5:.05 E5:.05 A5:1.", 2.2, .6), -4), (.5, coeur(.08), -3), (.1, inst("flute", "E5:.6 A5:.8", 2.2, .4), -8)), 2.1, .9, .38), -19),
      aie=(aie("vibra", "D5:.25", .8, .75), -24), ko=(salle(S((0, chute(ce("A3:.2 E3:.2 D3:1.", 2.), 1.7, .75)), (0, vb("A4:.2 E4:.2 D4:.8", 1.8, .5), -3), (.35, coeur(), -2), (.95, coeur(.05), -7), (.8, boum(110, 46, .5), -5)), 1.8, .8, .38), -20))
    for i in (1, 2): graine(2810 + i); R[f"coup{i}"] = (S((0, punch(.95, 1300)), (0, coeur(.06), -3), (0, vb(("D4+A4:.2", "E4+A4:.2")[i - 1], .9, .95), -5), (0, balaye(bruit(.3, .5), CF([(0, 3600), (.3, 700)], .3), 1.4) * np.exp(-T(.3) / .07)[:, None], -2)), -16.5)
    return R

def dicrum():
    def feu(k=1., d=1.6): return S((0, choc(2400, .5, .03 * k, .3), 4), (0, explose(d, 1500, .12 * k), 2), (0, boum(210, 44, .5, .03, .13 * k, 3.), 2), (0, frappe_de("fouet", "slapstick_rr3", -3, d=.3), -3), *[(.16 * (i + 1), balaye(explose(.8, 700, .1), 900 - 200 * i, .8), -13 - 5 * i, (-1) ** i * .7) for i in range(3)])
    clic = lambda: S((0, sonne("barre", 1240, .02, .12), -3), (0, choc(3800, 1.2, .006, .05), 0)); si = lambda R, d=1.6, v=.6: inst("ocarina", R, d, v, oct=0); ep = lambda: S(*[(i * .05, sonne("barre", 3300 + 260 * (i % 3), .05, .2), -6 - 2 * i) for i in range(4)])
    R = dict(nom=(salle(S((0, si("A5:.11 D6:.11 A5:.11 D6:.7", 1.7)), (.33, frappe_de("fouet", "slapstick_rr1", 0, d=.4), -5), (.33, ep(), -9), (.33, inst("dantranh", "D3+A3:.6", 1.4, .8), -4), (0, frappe_de("tambour", "HDrumS_HitMuted_v2_rr1", 0, d=.4), -8)), 1.8, .9, .35), -19),
      elan=(S((.06, ep(), -12), (.1, clic(), -7), (.42, feu(.7, 1.), 0)), -14),
      cast=(salle(S((.1, clic(), -6), (.12, tord(inst("violons", "D5:1.05", 1.4, .5), [(0, .98), (1.1, 1.04)]), -9), (.14, sonne("verre", 2349, .3, 1.), -17), *[(q, S((0, frappe_de("claves", "claves_mp", -7, d=.1)), (0, boum(90, 50, .2, .03, .06), 2)), -5) for q in (.3, .55, .75, .9, 1.02)]), 1.4, .9, .25), -24),
      pouvoir=(salle(S((0, feu(1.7, 2.2), 2), (0, lourd(.85), -2), (.3, S((0, sonne("barre", 2800, .12, .5)), (.13, sonne("barre", 3100, .1, .4), -4), (.2, sonne("barre", 2950, .08, .3), -8)), -12), (.02, frappe_de("cymbales", "crash1_mp1", 0, d=1.8, hp=600), -15)), 2.2, .8, .3), -11.5),
      aie=(aie("ocarina", "A5:.2", .8, .78), -24), ko=(salle(S((0, chute(si("D6:.14 A5:.14 E5:.9", 1.6), 1.4, .65)), (.45, inst("dantranh", "D3:.6", 1.2, .7), -4), (.7, boum(115, 46, .5), -4), (.75, ep(), -12)), 1.8, .85, .35), -21))
    for i in (1, 2): graine(2910 + i); R[f"coup{i}"] = (S((0, punch(1.1, 2300)), (0, choc(3200, .7, .02, .12), 0), (0, gravats(.3, 24, 1200, 5000), -4), (0, sonne("barre", (2500, 2200)[i - 1], .04, .2), -10)), -16)
    return R

HEROS = [braut, scrab, vini, koga, jay, ad, cazou, abyss, prince, xixz, ark, fakie, guard, calix, ranium, rapido, se7en, betta, moms, dicrum]
TOUT = [interface, jeu] + HEROS
MARQUE, VIDE = .04, .07      # un « clac » de repère en tête : le jeu mesure le décalage du décodeur ; puis du silence entre les sons
def planche(f):
    t0 = time.time(); graine(5000 + 97 * TOUT.index(f)); R = f(); X, M, t = [], {}, .2; tete = np.zeros((int(.2 * SR), 2)); tete[int(MARQUE * SR)] = .9; X.append(tete)
    for n, q in R.items():
        x, niv = q[0], q[1]; b = len(q) > 3
        if b: x = filtre(x, 200, "high", True); x = x * 10 ** ((niv - presence(x)) / 20); x = np.concatenate([x[-int(.05 * SR):], x, x[:int(.05 * SR)]]); M[n] = [round(t + .05, 4), round(len(q[0]) / SR, 4), 1]
        else: x = fini(x, niv, n[:4] not in ("elan", "loin", "cast", "bond", "refl", "glis", "lanc"), q[2] if len(q) > 2 else 3.2); M[n] = [round(t, 4), round(len(x) / SR, 3)]
        X.append(x); v = np.zeros((int(VIDE * SR), 2)); X.append(v); t += (len(x) + len(v)) / SR
    return f.__name__, np.concatenate(X), M, time.time() - t0
if __name__ == "__main__":
    D = sys.argv[1]; L = [f for f in TOUT if not sys.argv[2:] or f.__name__ in sys.argv[2:]]; J = {}; p = os.path.join(D, "sons.json")
    if os.path.exists(p): J = json.load(open(p))
    with ProcessPoolExecutor(4) as P:
        for n, x, M, dt in P.map(planche, L):
            f = f"{D}/{'' if n in ('interface', 'jeu') else 'champion-'}{n}.mp3"; ecrit(x, f, 96); J[n] = M; print(f"{n:10s} {len(M):2d} sons {len(x) / SR:5.1f} s {os.path.getsize(f) / 1e3:4.0f} ko ({dt:.0f} s)", flush=True)
    json.dump(J, open(p, "w"), separators=(",", ":"), sort_keys=True)
