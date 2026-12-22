/* =========================================================================
   Luxeria — héros animés : personnalité, poses et chorégraphies.
   Format des poses : voir l'en-tête de anim3d.js.
   ========================================================================= */
(function () {
  "use strict";
  if (!window.LuxAnim) return;
  var PI2 = Math.PI * 2, sin = Math.sin, cos = Math.cos, max = Math.max;

  /* ------------------------------ BRAUT --------------------------------
     Bête cornue, lourde et fière. Se tient voûté, épaules hautes, poings
     prêts. Marche chaloupée ; course à grandes foulées ; frappe griffes. */

  /* bras plié contre le torse (poing sur le plastron) */
  var BEAT = { ua: [-38, -30, -48], fa: [0, -128, 0] }, OPEN = { ua: [-18, 10, -28], fa: [0, -95, 0] };
  function gait(u, A, K, k0, lean, arm, bob) {
    var a = u * PI2, c = cos(a), s = sin(a);
    return {
      hips: [lean * 0.4, -9 * c, 4 * s], pos: [0.022 * s, 0, 0], air: bob * Math.abs(s),
      spine: [lean * 0.7, 5 * c, -4 * s], chest: [lean * 0.6, 12 * c, -4 * s], neck: [-lean * 0.7, -4 * c, 0], head: [-lean * 0.9, -5 * c, 3 * s],
      thL: [-A * c - 8 - K * 0.25 * max(0, -s), 0, 5], thR: [A * c - 8 - K * 0.25 * max(0, s), 0, 5],
      skL: [k0 + K * max(0, -s), 0, 0], skR: [k0 + K * max(0, s), 0, 0],
      ftL: 26 * max(0, -c) * (0.5 + 0.5 * max(0, -s)) - 12 * max(0, c), ftR: 26 * max(0, c) * (0.5 + 0.5 * max(0, s)) - 12 * max(0, -c),
      uaL: [arm * c - 6, 0, -62], uaR: [-arm * c - 6, 0, -62],
      faL: [0, -34 - arm * 0.6 * max(0, -c), 0], faR: [0, -34 - arm * 0.6 * max(0, c), 0]
    };
  }

  LuxAnim.define("braut", {
    height: 1.55,
    speed: { walk: 1.7, run: 3.0 }, runFrom: 4,       // cases/s ; course dès 4 cases
    stride: { walk: 1.34, run: 1.8 },                // cases parcourues par cycle
    reach: 0.62,                                      // distance gardée à l'impact
    look: { metal: 0, rough: 0.82, saturation: 1.12, rim: [0.55, 0.42, 0.75], heat: [1.0, 0.3, 0.04] },
    solids: [
      { b: "foot", p: [0, -0.085, -0.08] }, { b: "toe", p: [0, -0.03, 0.06] }, { b: "shin", p: [0, 0, 0], r: 0.05 },
      { b: "hand", p: [0.05, 0, 0], r: 0.035 }, { b: "foreArm", p: [0, 0, 0], r: 0.045 },
      { b: "head", p: [0, 0.03, 0.05], r: 0.09 }, { b: "chest", p: [0, 0, 0.06], r: 0.07 }, { b: "hips", p: [0, 0, 0], r: 0.09 }
    ],
    stance: {
      hips: [8, 0, 0], spine: [9, 0, 0], chest: [8, 0, 0], neck: [-8, 0, 0], head: [-12, 0, 0],
      sh: [0, 0, 4], ua: [-12, 0, -58], fa: [0, -42, 0], ha: [0, -8, -8], th: [-26, 0, 6], sk: [34, 0, 0], ft: 0
    },
    clips: {
      idle: { dur: 4.8, loop: true, fn: function (u) {
        var b = sin(u * PI2 * 2), s = sin(u * PI2), look = Math.pow(max(0, sin(u * PI2 - 0.6)), 4);
        return {
          hips: [8, 0, 1.5 * s], pos: [0.008 * s, 0, 0], spine: [9 - 1.5 * b, 0, -1.5 * s], chest: [8 - 3 * b, 3 * s, 0],
          neck: [-8 + 1.5 * b, 6 * look, 0], head: [-12 + 2 * b, 16 * look, 4 * look],
          sh: [0, 0, 4 + 4 * b], ua: [-12 + 2 * s, 0, -58 + 3 * b], fa: [0, -42 - 5 * b, 0], ha: [0, -8 - 10 * max(0, s), -8],
          th: [-26 - 1.5 * b, 0, 6], sk: [34 + 3 * b, 0, 0]
        };
      } },
      walk: { dur: 1, loop: true, fn: function (u) { return gait(u, 34, 56, 14, 16, 30, 0); } },
      run: { dur: 0.6, loop: true, fn: function (u) { return gait(u, 50, 84, 20, 30, 54, 0.07); } },

      /* Griffe bondissante : recul, saut, balayage droit, retour d'un pas */
      attack: { dur: 1.15, marks: { swing: 0.40, contact: 0.50, land: 0.55 }, keys: [
        { t: 0 },
        { t: 0.24, ease: "out", root: -0.12, hips: [14, -14, 0], spine: [16, -14, 0], chest: [8, -34, 0], neck: [-14, 26, 0], head: [-14, 26, 0],
          uaR: [38, 0, -22], faR: [0, -78, 0], uaL: [-48, -20, -48], faL: [0, -58, 0], th: [-48, 0, 8], sk: [66, 0, 0] },
        { t: 0.40, ease: "in", root: 0.62, air: 0.15, hips: [6, -6, 0], spine: [2, -10, 0], chest: [-6, -30, 0], neck: [-4, 22, 0], head: [-6, 20, 0],
          uaR: [12, 10, 14], faR: [0, -58, 0], uaL: [-20, 0, -40], faL: [0, -40, 0], thL: [-52, 0, 6], skL: [40, 0, 0], thR: [18, 0, 6], skR: [40, 0, 0], ftR: 30 },
        { t: 0.50, ease: "lin", root: 1, air: 0.02, hips: [16, 14, 0], spine: [16, 14, 0], chest: [10, 36, 0], neck: [-14, -28, 0], head: [-16, -26, 0],
          uaR: [0, -86, -4], faR: [0, -14, 0], haR: [0, -10, 0], uaL: [28, 0, -48], faL: [0, -50, 0], thL: [-48, 0, 6], skL: [44, 0, 0], thR: [22, 0, 6], skR: [22, 0, 0], ftR: 28 },
        { t: 0.66, ease: "out", root: 1, hips: [20, 20, 0], spine: [20, 18, 0], chest: [14, 44, 0], neck: [-18, -34, 0], head: [-18, -32, 0],
          uaR: [-8, -112, -44], faR: [0, -36, 0], uaL: [34, 0, -46], faL: [0, -56, 0], thL: [-56, 0, 6], skL: [58, 0, 0], thR: [20, 0, 6], skR: [30, 0, 0], ftR: 30 },
        { t: 0.90, root: 0.35, air: 0.05, hips: [6, 4, 0], chest: [6, 10, 0], th: [-34, 0, 7], sk: [48, 0, 0] },
        { t: 1.15, root: 0 }
      ] },

      /* Frappe dévastatrice (attaque chargée) : saut, deux poings au sol */
      slam: { dur: 1.75, marks: { swing: 0.62, contact: 0.74, land: 0.74 }, keys: [
        { t: 0 },
        { t: 0.32, ease: "out", root: -0.15, hips: [26, 0, 0], spine: [24, 0, 0], chest: [16, 0, 0], neck: [-24, 0, 0], head: [-26, 0, 0],
          ua: [38, 0, -58], fa: [0, -48, 0], th: [-72, 0, 10], sk: [94, 0, 0] },
        { t: 0.58, ease: "out", root: 0.7, air: 0.46, hips: [-12, 0, 0], spine: [-16, 0, 0], chest: [-18, 0, 0], neck: [10, 0, 0], head: [8, 0, 0],
          ua: [-172, 0, -76], fa: [0, -44, 0], th: [-30, 0, 8], sk: [78, 0, 0], ft: 38 },
        { t: 0.74, ease: "in", root: 1, hips: [34, 0, 0], spine: [32, 0, 0], chest: [22, 0, 0], neck: [-28, 0, 0], head: [-30, 0, 0],
          ua: [-66, 0, -74], fa: [0, -12, 0], th: [-86, 0, 14], sk: [84, 0, 0] },
        { t: 1.05, ease: "out", root: 1, hips: [38, 0, 0], spine: [34, 0, 0], chest: [24, 0, 0], neck: [-26, 0, 0], head: [-34, 0, 0],
          ua: [-60, 0, -74], fa: [0, -16, 0], th: [-92, 0, 14], sk: [90, 0, 0] },
        { t: 1.42, root: 0.3, air: 0.05, hips: [10, 0, 0], ua: [-20, 0, -50], th: [-38, 0, 8], sk: [52, 0, 0] },
        { t: 1.75, root: 0 }
      ] },

      /* Capacité : se frappe le torse, se ramasse, puis rugit */
      special: { dur: 2.7, marks: { b1: 0.5, b2: 0.7, b3: 0.9, b4: 1.1, roar: 1.66 }, keys: [
        { t: 0 },
        { t: 0.34, ease: "out", hips: [2, 0, 0], spine: [-4, 0, 0], chest: [-8, 0, 0], neck: [-2, 0, 0], head: [2, 0, 0], ua: OPEN.ua, fa: OPEN.fa, th: [-22, 0, 10], sk: [28, 0, 0] },
        { t: 0.50, ease: "in", hips: [2, 0, 2], spine: [-4, 0, 0], chest: [-6, 10, 0], head: [4, -8, 0], neck: [0, 0, 0], uaR: BEAT.ua, faR: BEAT.fa, uaL: OPEN.ua, faL: OPEN.fa, th: [-22, 0, 10], sk: [28, 0, 0] },
        { t: 0.70, hips: [2, 0, -2], spine: [-4, 0, 0], chest: [-6, -10, 0], head: [4, 8, 0], neck: [0, 0, 0], uaL: BEAT.ua, faL: BEAT.fa, uaR: OPEN.ua, faR: OPEN.fa, th: [-22, 0, 10], sk: [28, 0, 0] },
        { t: 0.90, hips: [2, 0, 2], spine: [-4, 0, 0], chest: [-6, 10, 0], head: [4, -8, 0], neck: [0, 0, 0], uaR: BEAT.ua, faR: BEAT.fa, uaL: OPEN.ua, faL: OPEN.fa, th: [-22, 0, 10], sk: [28, 0, 0] },
        { t: 1.10, hips: [2, 0, -2], spine: [-4, 0, 0], chest: [-6, -10, 0], head: [4, 8, 0], neck: [0, 0, 0], uaL: BEAT.ua, faL: BEAT.fa, uaR: OPEN.ua, faR: OPEN.fa, th: [-22, 0, 10], sk: [28, 0, 0] },
        { t: 1.46, ease: "out", hips: [24, 0, 0], spine: [26, 0, 0], chest: [18, 0, 0], neck: [6, 0, 0], head: [10, 0, 0], ua: [-34, -34, -62], fa: [0, -96, 0], th: [-66, 0, 12], sk: [84, 0, 0] },
        { t: 1.66, ease: "back", hips: [-2, 0, 0], spine: [-14, 0, 0], chest: [-20, 0, 0], neck: [-8, 0, 0], head: [-18, 0, 0], sh: [0, 0, 10], ua: [6, 22, -14], fa: [0, -52, 0], th: [-30, 0, 16], sk: [34, 0, 0] },
        { t: 2.20, ease: "lin", hips: [0, 0, 0], spine: [-10, 0, 0], chest: [-16, 0, 0], neck: [-10, 0, 0], head: [-14, 0, 0], sh: [0, 0, 12], ua: [2, 18, -20], fa: [0, -58, 0], th: [-34, 0, 16], sk: [40, 0, 0] },
        { t: 2.70 }
      ] },

      hit: { dur: 0.62, keys: [
        { t: 0 },
        { t: 0.09, ease: "out", pos: [0, 0, -0.07], hips: [-8, 8, 0], spine: [-16, 10, 0], chest: [-14, 16, 0], neck: [14, -10, 0], head: [22, -14, 6], ua: [-40, -14, -34], fa: [0, -70, 0], th: [-18, 0, 8], sk: [34, 0, 0] },
        { t: 0.26, pos: [0, 0, -0.05], hips: [14, 4, 0], spine: [18, 6, 0], chest: [12, 8, 0], neck: [-4, 0, 0], head: [-6, -4, 0], ua: [-44, -20, -54], fa: [0, -84, 0], th: [-42, 0, 8], sk: [58, 0, 0] },
        { t: 0.62 }
      ] },

      /* Vacille, tombe à genoux, s'effondre face contre terre */
      defeat: { dur: 1.9, looseFeet: true, marks: { knees: 0.72, fall: 1.36 }, keys: [
        { t: 0 },
        { t: 0.22, ease: "out", hips: [-10, 10, 0], spine: [-14, 10, 0], chest: [-14, 12, 0], neck: [10, 0, 0], head: [18, 0, 8], ua: [-14, 10, -28], fa: [0, -40, 0], th: [-8, 0, 8], sk: [26, 0, 0] },
        { t: 0.72, ease: "in", hips: [0, 4, 0], spine: [14, 0, 0], chest: [16, 0, 0], neck: [14, 0, 0], head: [22, 0, 0], ua: [-4, 0, -74], fa: [0, -14, 0], th: [-4, 0, 8], sk: [104, 0, 0], ft: 40 },
        { t: 0.95, hips: [6, 0, 0], spine: [16, 0, 0], chest: [16, 0, 0], neck: [16, 0, 0], head: [22, 0, 0], ua: [-4, 0, -76], fa: [0, -14, 0], th: [-10, 0, 8], sk: [106, 0, 0], ft: 40 },
        { t: 1.36, ease: "in", hips: [84, 0, 6], spine: [4, 0, 0], chest: [2, 0, 0], neck: [-6, 0, 0], head: [-14, 24, 0], ua: [0, 0, 6], fa: [0, 0, 50], th: [2, 0, 10], sk: [22, 0, 0], ft: 50 },
        { t: 1.9, ease: "out", hips: [86, 0, 6], spine: [2, 0, 0], chest: [2, 0, 0], neck: [-4, 0, 0], head: [-6, 44, 0], ua: [0, 0, 12], fa: [0, 0, 70], th: [2, 0, 12], sk: [6, 0, 0], ft: 56 }
      ] },

      /* Bondit poings levés, puis se martèle le torse */
      victory: { dur: 2.6, loop: true, keys: [
        { t: 0 },
        { t: 0.26, ease: "out", hips: [18, 0, 0], spine: [18, 0, 0], ua: [28, 0, -56], th: [-58, 0, 8], sk: [78, 0, 0] },
        { t: 0.52, ease: "out", air: 0.3, hips: [-4, 0, 0], spine: [-10, 0, 0], chest: [-12, 0, 0], neck: [-6, 0, 0], head: [-14, 0, 0], ua: [-160, 0, -62], fa: [0, -34, 0], th: [-14, 0, 10], sk: [40, 0, 0], ft: 34 },
        { t: 0.80, ease: "in", hips: [10, 0, 0], spine: [6, 0, 0], chest: [-4, 0, 0], head: [-14, 0, 0], ua: [-150, 0, -56], fa: [0, -60, 0], th: [-44, 0, 10], sk: [60, 0, 0] },
        { t: 1.15, hips: [2, 0, 0], spine: [-6, 0, 0], chest: [-10, 0, 0], head: [-10, 0, 0], ua: [-146, 0, -50], fa: [0, -70, 0], th: [-24, 0, 10], sk: [30, 0, 0] },
        { t: 1.42, ease: "in", hips: [2, 0, 2], spine: [-4, 0, 0], chest: [-6, 10, 0], uaR: BEAT.ua, faR: BEAT.fa, uaL: OPEN.ua, faL: OPEN.fa, th: [-22, 0, 10], sk: [28, 0, 0] },
        { t: 1.62, hips: [2, 0, -2], spine: [-4, 0, 0], chest: [-6, -10, 0], uaL: BEAT.ua, faL: BEAT.fa, uaR: OPEN.ua, faR: OPEN.fa, th: [-22, 0, 10], sk: [28, 0, 0] },
        { t: 1.82, hips: [2, 0, 2], spine: [-4, 0, 0], chest: [-6, 10, 0], uaR: BEAT.ua, faR: BEAT.fa, uaL: OPEN.ua, faL: OPEN.fa, th: [-22, 0, 10], sk: [28, 0, 0] },
        { t: 2.02, hips: [2, 0, -2], spine: [-4, 0, 0], chest: [-6, -10, 0], uaL: BEAT.ua, faL: BEAT.fa, uaR: OPEN.ua, faR: OPEN.fa, th: [-22, 0, 10], sk: [28, 0, 0] },
        { t: 2.60 }
      ] }
    }
  });
})();
