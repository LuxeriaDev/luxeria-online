/* Reperes anatomiques, en unites de hauteur (pieds 0, sommet 1), regard +Z,
   main gauche +X. Seul le cote gauche est decrit, le droit est en miroir.
   `blend` = [centre, demi-largeur] de la transition entre deux os. */
export const HEROES = {
  braut: {
    joints: {
      hips: [0, .46, .015], spine: [0, .55, .015], chest: [0, .635, .015], neck: [0, .765, .025], head: [0, .795, .035],
      shoulder: [.05, .70, .01], upperArm: [.115, .695, .012], foreArm: [.245, .695, .012], hand: [.385, .70, .02],
      thigh: [.072, .435, .015], shin: [.09, .265, .02], foot: [.125, .085, -.045], toe: [.15, .03, .055]
    },
    blend: {
      spine: [.52, .04], chest: [.605, .04], neck: [.762, .016], head: [.79, .018],
      shoulder: [.085, .03], upperArm: [.125, .028], foreArm: [.245, .035], hand: [.39, .02],
      leg: [.445, .055], shin: [.275, .045], foot: [.09, .03], toe: [.05, .03]
    },
    armY: [.60, .775],            // bande verticale occupee par les bras en T-pose
    chin: { z: [.08, .12], drop: .055 },  // le museau descend devant le cou
    /* Proportions cartoon : tete, mains et pieds renforces */
    scale: { head: 1.16, hand: 1.28, foot: 1.06, chest: 1.05 },
    tris: 25000, tex: 1024
  },
  scrab: {
    joints: {
      hips: [0, .43, 0], spine: [0, .50, 0], chest: [0, .585, 0], neck: [0, .70, -.005], head: [0, .73, -.01],
      shoulder: [.04, .66, -.005], upperArm: [.088, .655, -.005], foreArm: [.20, .652, -.002], hand: [.278, .652, 0],
      thigh: [.058, .405, .005], shin: [.077, .235, .003], foot: [.10, .075, -.015], toe: [.115, .025, .04]
    },
    blend: {
      spine: [.475, .035], chest: [.555, .035], neck: [.70, .010], head: [.722, .010],
      shoulder: [.07, .022], upperArm: [.10, .024], foreArm: [.205, .022], hand: [.282, .016],
      leg: [.40, .045], shin: [.235, .035], foot: [.085, .03], toe: [.035, .025]
    },
    armY: [.585, .712],
    tail: { z: -.075, y: [.31, .47] },   // pan arriere du t-shirt : suit le bassin, pas les jambes
    scale: { head: 1.14, hand: 1.3, foot: 1.12 },
    tris: 25000, tex: 1024
  },
  vini: {
    joints: {
      hips: [0, .47, .025], spine: [0, .56, .025], chest: [0, .635, .025], neck: [0, .737, .02], head: [0, .768, .025],
      shoulder: [.036, .685, .025], upperArm: [.08, .685, .027], foreArm: [.19, .685, .028], hand: [.272, .67, .03],
      thigh: [.052, .42, .045], shin: [.085, .25, .03], foot: [.097, .09, .015], toe: [.102, .03, .085]
    },
    blend: {
      spine: [.545, .025], chest: [.615, .025], neck: [.737, .010], head: [.762, .008],
      shoulder: [.06, .018], upperArm: [.082, .02], foreArm: [.19, .022], hand: [.272, .014],
      leg: [.385, .03], shin: [.25, .035], foot: [.105, .025], toe: [.075, .025]
    },
    armY: [.625, .757],
    hair: { y: .742, z: -.018, top: .757 },    // chignon et boucles d'oreilles : suivent la tete
    /* Robe : cinq pans autour des hanches, puis traine et rubans.
       `legs` = axe [y, x, z] des jambes sous le tissu, rayon r. */
    skirt: {
      top: [.50, .045], axis: .03, legs: [[.18, .09, .025], [.26, .083, .027], [.30, .07, .038], [.38, .055, .045]], r: .052,
      panels: [['skirtB', -180], ['skirtR', -100], ['skirtFR', -36], ['skirtFL', 36], ['skirtL', 100], ['skirtB', 180]],
      joints: { skirtB: [0, .545, -.03], skirtL: [.065, .545, .02], skirtR: [-.065, .545, .02], skirtFL: [.04, .545, .085], skirtFR: [-.04, .545, .085],
        trainB: [0, .36, -.10], trainL: [.155, .36, .035], trainR: [-.155, .36, .035] },
      low: [.355, .04]
    },
    scale: { head: 1.1, hand: 1.2, foot: 1.05 },
    tris: 25000, tex: 1024
  },
  koga: {
    joints: {
      hips: [0, .50, -.005], spine: [0, .575, -.005], chest: [0, .665, -.005], neck: [0, .79, -.012], head: [0, .815, -.005],
      shoulder: [.045, .755, -.01], upperArm: [.105, .745, -.012], foreArm: [.235, .735, .002], hand: [.355, .728, .035],
      thigh: [.062, .465, -.005], shin: [.10, .26, -.015], foot: [.125, .085, -.045], toe: [.135, .03, .05]
    },
    blend: {
      spine: [.555, .035], chest: [.635, .035], neck: [.79, .010], head: [.81, .007],
      shoulder: [.075, .025], upperArm: [.108, .026], foreArm: [.235, .028], hand: [.352, .018],
      leg: [.435, .05], shin: [.265, .045], foot: [.085, .025], toe: [.045, .03]
    },
    armY: [.675, .80], lowHand: .64,
    chin: { z: [.045, .06], drop: .012 },
    /* pasteque et gantelet dore (main droite) legerement exageres */
    scale: { head: 1.16, handL: 1.2, handR: 1.45, foot: 1.06 },
    tris: 25000, tex: 1024
  },
  jay: {
    joints: {
      hips: [0, .42, .005], spine: [0, .485, .005], chest: [0, .555, .005], neck: [0, .652, .005], head: [0, .672, .005],
      shoulder: [.05, .60, 0], upperArm: [.105, .595, 0], foreArm: [.23, .592, 0], hand: [.385, .585, .015],
      thigh: [.062, .40, .018], shin: [.08, .235, .025], foot: [.095, .09, .005], toe: [.125, .03, .07]
    },
    blend: {
      spine: [.465, .03], chest: [.53, .03], neck: [.652, .009], head: [.667, .008],
      shoulder: [.115, .022], upperArm: [.128, .022], foreArm: [.23, .028], hand: [.385, .02],
      leg: [.395, .04], shin: [.235, .035], foot: [.10, .03], toe: [.06, .03]
    },
    armY: [.52, .652],
    hair: { y: .672, z: -.03, top: .668 },     // feuillage de la tete, jusqu'aux pointes laterales
    /* Pagne de feuilles : cinq pans souples autour des hanches */
    skirt: {
      top: [.435, .035], axis: .01, bare: .262, legs: [[.26, .078, .03], [.32, .07, .026], [.40, .062, .02]], r: .036,
      panels: [['skirtB', -180], ['skirtR', -100], ['skirtFR', -36], ['skirtFL', 36], ['skirtL', 100], ['skirtB', 180]],
      joints: { skirtB: [0, .46, -.05], skirtL: [.075, .46, .01], skirtR: [-.075, .46, .01], skirtFL: [.04, .46, .07], skirtFR: [-.04, .46, .07] },
      low: [0, .01]
    },
    scale: { head: 1.05, hand: 1.18, foot: 1.0 },
    tris: 25000, tex: 1024
  },
  ad: {
    joints: {
      hips: [0, .50, .008], spine: [0, .58, .015], chest: [0, .645, .015], neck: [0, .748, .005], head: [0, .778, .005],
      shoulder: [.036, .70, .005], upperArm: [.082, .695, .003], foreArm: [.20, .69, 0], hand: [.322, .688, .01],
      thigh: [.052, .455, .01], shin: [.07, .285, .012], foot: [.09, .105, -.022], toe: [.105, .03, .045]
    },
    blend: {
      spine: [.56, .03], chest: [.625, .03], neck: [.752, .010], head: [.778, .009],
      shoulder: [.066, .02], upperArm: [.088, .022], foreArm: [.20, .028], hand: [.324, .008],
      leg: [.45, .03], shin: [.285, .04], foot: [.115, .025], toe: [.04, .025]
    },
    armY: [.622, .738],
    chin: { z: [.048, .06], drop: .045 },              // menton et meches de devant
    hair: { y: .772, z: -.038, top: .772 },
    /* Blouse : pans souples sous les hanches ; l'etui de la seringue reste solidaire du bassin */
    skirt: {
      top: [.475, .03], axis: .01, bare: .378, legs: [[.38, .058, .012], [.42, .056, .012], [.48, .05, .01]], r: .043,
      panels: [['skirtB', -180], ['skirtR', -100], ['skirtFR', -36], ['skirtFL', 36], ['skirtL', 100], ['skirtB', 180]],
      joints: { skirtB: [0, .50, -.05], skirtL: [.085, .50, .01], skirtR: [-.085, .50, .01], skirtFL: [.04, .50, .085], skirtFR: [-.04, .50, .085] },
      low: [0, .01]
    },
    scale: { head: 1.13, hand: 1.3, foot: 1.05 },
    tris: 25000, tex: 1024
  },
  cazou: {
    joints: {
      hips: [0, .475, .005], spine: [0, .55, .008], chest: [0, .625, .005], neck: [0, .75, -.005], head: [0, .79, 0],
      shoulder: [.05, .675, 0], upperArm: [.105, .655, 0], foreArm: [.19, .655, 0], hand: [.277, .655, 0],
      thigh: [.058, .435, .015], shin: [.085, .27, .008], foot: [.092, .095, -.01], toe: [.115, .03, .055]
    },
    blend: {
      spine: [.54, .03], chest: [.61, .03], neck: [.752, .018], head: [.797, .010],
      shoulder: [0, .01], upperArm: [0, .01], foreArm: [.19, .022], hand: [.277, .012],
      leg: [.45, .03], shin: [.265, .045], foot: [.108, .025], toe: [.05, .03]
    },
    armY: [2, 2],
    /* Modele bras le long du corps : `edge` = [y, |x|] de la frontiere avec le
       manteau, `y` = fondu a l'epaule, `z` = tranche du bras sous la pelerine. */
    hang: { at: [.105, .655, 0], tip: [.147, .40, .05], y: [.625, .035], low: .394, z: [-.042, .048],
      edge: [[.394, .1365], [.42, .1335], [.44, .1225], [.46, .1145], [.49, .103], [.52, .0885], [.56, .0803], [.60, .0785], [.70, .08]] },
    chin: { z: [.04, .06], drop: .01 },
    skirt: {
      top: [.475, .03], axis: .01, bare: .222,
      legs: [[.222, .09, .005, .10], [.28, .085, .006, .086], [.33, .065, .012, .072], [.40, .056, .018, .062], [.52, .045, .02, .055]], r: .06,
      panels: [['skirtB', -180], ['skirtR', -105], ['skirtFR', -32], ['skirtFL', 32], ['skirtL', 105], ['skirtB', 180]],
      joints: { skirtB: [0, .50, -.06], skirtL: [.095, .50, .005], skirtR: [-.095, .50, .005], skirtFL: [.045, .50, .085], skirtFR: [-.045, .50, .085],
        trainB: [0, .37, -.095], trainL: [.135, .37, -.02], trainR: [-.135, .37, -.02] },
      low: [.355, .045]
    },
    scale: { head: 1.12, hand: 1.35, foot: 1.05 },
    tris: 25000, tex: 1024
  },
  abyss: {
    joints: {
      hips: [0, .43, .01], spine: [0, .51, .015], chest: [0, .60, .01], neck: [0, .745, .02], head: [0, .775, .025],
      shoulder: [.055, .69, 0], upperArm: [.135, .69, 0], foreArm: [.28, .685, 0], hand: [.415, .668, .01],
      thigh: [.082, .385, .01], shin: [.10, .215, .012], foot: [.115, .075, -.02], toe: [.125, .03, .07]
    },
    blend: {
      spine: [.50, .04], chest: [.585, .04], neck: [.748, .014], head: [.772, .012],
      shoulder: [.115, .03], upperArm: [.15, .03], foreArm: [.28, .035], hand: [.415, .018],
      leg: [.40, .045], shin: [.215, .035], foot: [.085, .03], toe: [.075, .03]
    },
    armY: [.59, .775],
    chin: { z: [.05, .09], drop: .02 },
    peg: 'L',                                   // jambe de bois : pas de cheville
    /* Tresses : hors de l'ellipse du manteau, dans le dos ; racines sur la tete */
    locks: { rx: .15, rz: .105, z: .01, r: [1.12, .06], low: .405, top: [.745, .035], arm: [.58, .765, -.078], side: [.075, .04],
      /* deux tresses couchees sur chaque epaule, soudees au manteau : axes [x, y, z, rayon] ; bras.py les libere */
      rest: { box: [.075, .21, .735, .80, -.085, .04], raise: .28, axes: [
        [[.10, .795, 0, .017], [.112, .789, 0, .017], [.125, .785, -.001, .016], [.135, .781, -.003, .015], [.145, .777, -.005, .0145], [.155, .772, -.007, .0115], [.165, .769, -.006, .011], [.175, .7695, -.008, .01], [.182, .769, -.0085, .0085], [.193, .768, -.009, .006]],
        [[.115, .785, -.047, .016], [.135, .775, -.048, .017], [.145, .772, -.049, .017], [.155, .771, -.051, .016], [.165, .768, -.056, .0135], [.175, .768, -.062, .0105], [.182, .768, -.065, .009], [.205, .768, -.069, .009]]] } },
    extra: { lockB: ['chest', [0, .74, -.09]], lockL: ['chest', [.12, .74, -.07]], lockR: ['chest', [-.12, .74, -.07]], antL: ['head', [.045, .925, .045]], antR: ['head', [-.045, .925, .045]] },
    antenna: { y: [.945, .02], x: [.033, .008] },
    skirt: {
      top: [.455, .035], axis: .01, bare: .20,
      legs: [[.20, .10, .02, .125], [.30, .088, .012, .115], [.335, .085, .01, .11], [.352, .085, .01, .086], [.40, .06, .01, .075], [.50, .045, .01, .06]],
      panels: [['skirtB', -180], ['skirtR', -95], ['skirtFR', -42], ['skirtF', -20], ['skirtF', 20], ['skirtFL', 42], ['skirtL', 95], ['skirtB', 180]],
      joints: { skirtB: [0, .48, -.09], skirtL: [.145, .48, .01], skirtR: [-.145, .48, .01], skirtFL: [.12, .48, .10], skirtFR: [-.12, .48, .10], skirtF: [0, .48, .13] },
      low: [0, .01]
    },
    scale: { head: 1.10, hand: 1.30, foot: 1.05 },
    tris: 25000, tex: 1024
  },
  prince: {
    joints: {
      hips: [0, .50, .01], spine: [0, .575, .015], chest: [0, .65, .012], neck: [0, .775, 0], head: [0, .80, .005],
      shoulder: [.045, .71, 0], upperArm: [.105, .708, -.003], foreArm: [.235, .706, -.005], hand: [.378, .692, -.003],
      thigh: [.055, .455, .012], shin: [.08, .27, 0], foot: [.095, .085, -.01], toe: [.11, .03, .06]
    },
    blend: {
      spine: [.57, .025], chest: [.63, .03], neck: [.775, .010], head: [.797, .009],
      shoulder: [.09, .022], upperArm: [.112, .022], foreArm: [.235, .03], hand: [.378, .010],
      leg: [.455, .03], shin: [.27, .04], foot: [.075, .02], toe: [.055, .03]
    },
    armY: [.645, .757],
    chin: { z: [.055, .08], drop: .015 },
    hair: { y: .785, z: .005, top: .803 },
    /* Longue criniere : libre dans le dos, sous la nuque */
    locks: { rx: .13, rz: .075, z: .015, r: [1.15, .05], low: .555, top: [.80, .04], arm: [.64, .775, -.055], side: [.05, .03] },
    extra: { lockB: ['chest', [0, .80, -.07]], lockL: ['chest', [.075, .80, -.06]], lockR: ['chest', [-.075, .80, -.06]] },
    scale: { head: 1.13, hand: 1.30, foot: 1.06 },
    tris: 25000, tex: 1024
  },
  xixz: {
    joints: {
      hips: [0, .53, -.01], spine: [0, .605, -.01], chest: [0, .665, -.01], neck: [0, .83, -.015], head: [0, .86, -.01],
      shoulder: [.065, .775, -.025], upperArm: [.145, .775, -.03], foreArm: [.255, .75, .02], hand: [.322, .725, .08],
      thigh: [.085, .485, -.01], shin: [.13, .28, -.03], foot: [.145, .105, -.05], toe: [.20, .03, .05]
    },
    blend: {
      spine: [.60, .025], chest: [.655, .02], neck: [.83, .012], head: [.852, .008],
      shoulder: [.115, .02], upperArm: [.135, .02], foreArm: [.255, .02], hand: [.322, .010],
      leg: [.465, .035], shin: [.28, .045], foot: [.125, .02], toe: [.055, .03]
    },
    armY: [.672, .852],
    chin: { z: [.045, .07], drop: .01 },
    scale: { head: 1.10, hand: 1.30, foot: 1.0 },
    tris: 25000, tex: 1024
  }
};
