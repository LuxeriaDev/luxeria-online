"""Champions sculptes par TRELLIS.2 : squelette, poids, objets portes (lu par sculpture.py et squelettes.py ;
les champs sont decrits dans squelettes.py). Unites : hauteur 1, regard +z, main gauche +x."""
import numpy as np
from peinture import ell
import objets
from objets import repere

haut = lambda y: (lambda p: p.y > y)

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
