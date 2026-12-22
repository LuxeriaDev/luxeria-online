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
  }
};
