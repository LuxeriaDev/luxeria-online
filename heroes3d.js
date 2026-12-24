/* =========================================================================
   Luxeria — héros animés : personnalité, poses et chorégraphies.
   Format des poses : voir l'en-tête de anim3d.js.
   ========================================================================= */
(function () {
  "use strict";
  if (!window.LuxAnim) return;
  var PI2 = Math.PI * 2, sin = Math.sin, cos = Math.cos, max = Math.max;

  /* Taille d'un héros en mètres, choisie par l'utilisateur -> hauteur en cases. Les
     écarts sont adoucis : un géant ne cache pas les cases voisines, un petit reste
     lisible sur téléphone. `stride` (longueur de foulée) suit cette hauteur. */
  function tall(m) { return Math.round(1.54 * Math.pow(m / 1.73, 0.8) * 100) / 100; }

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
    height: tall(2.05),
    speed: { walk: 1.7, run: 3.0 }, runFrom: 4,       // cases/s ; course dès 4 cases
    stride: { walk: 1.52, run: 2.04 },                // cases parcourues par cycle
    look: { rim: [0.55, 0.42, 0.75], heat: [1.0, 0.3, 0.04], glow: 0xff6a14 },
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
    },

    /* ---- chorégraphies (visuel seulement) ---- */
    attack: function (k, m, a) {
      var L = Math.max(0, a.dist - 0.62), hx = a.px + a.dx * (L + 0.42), hz = a.pz + a.dz * (L + 0.42);
      a.heavy = !!(a.tok && a.tok.buffs && a.tok.buffs.braut);
      if (a.heavy) return { clip: "slam", lunge: L, marks: { contact: function () { k.land(a); k.slam(hx, hz); k.stop(0.11); k.shake(0.2); } } };
      return { clip: "attack", lunge: L, marks: {
        swing: function () { k.claws(hx, 0.86, hz); },
        contact: function () { k.land(a); k.ring(a.x, 0.7, a.z, 0xffd9a0, 0.7, 0.28, 0.03); k.dust(a.px + a.dx * L, a.pz + a.dz * L, 5, 0.4); k.stop(0.06); k.shake(0.05); }
      } };
    },
    special: function (k, m, a) {
      function beat() { k.shake(0.035); k.ring(a.px + sin(m.yaw) * 0.25, 1.0, a.pz + cos(m.yaw) * 0.25, 0xffb060, 0.55, 0.22, 0.02); }
      return { clip: "special", fade: 0.12, cine: { title: "Frappe dévastatrice", color: "#ff7a22", at: 1.35 }, marks: {
        b1: beat, b2: beat, b3: beat, b4: beat,
        roar: function () {
          a.lit = true; k.shake(0.13);
          for (var q = 0; q < 3; q++) k.ring(a.px, 0.9 - q * 0.05, a.pz, q % 2 ? 0xffd27a : 0xff6a1c, 2.4, 0.6, 0.03, q * 0.13);
          k.ring(a.px, 0.13, a.pz, 0xff7a22, 2.6, 0.8, 0.05); k.flames(m, 26, 1.1); k.dust(a.px, a.pz, 9, 0.9);
        }
      } };
    },
    aura: function (tok, m, a) {
      if (a && a.kind === "special") return a.lit ? 1.5 : 0;
      if (a && a.heavy) return a.wait.done ? 0 : 0.8;
      return tok && tok.buffs && tok.buffs.braut ? 0.8 : 0;
    },
    tick: function (k, m, a, aura, now) {
      if (aura && !(a && a.kind === "special") && now - (m.emberAt || 0) > 240 && !k.busy()) { m.emberAt = now; k.flames(m, 1, 0.7); }
    }
  });

  /* ------------------------------ SCRAB --------------------------------
     Gamin gobelin, bonnet vissé sur la tête : nerveux, moqueur, bondissant.
     De loin il lance un éclat comme une boule de neige ; au contact il
     claque le sol et fait jaillir des pointes. Gel : il claque des doigts. */

  function scamper(u) {
    var p = gait(u, 34, 66, 12, 8, 36, 0.03), a = u * PI2;
    p.head = [-6 + 4 * sin(2 * a), -4 * cos(a), 7 * sin(a)];
    p.ua = p.fa = undefined; delete p.ua; delete p.fa;
    p.uaL = [36 * cos(a) - 4, 0, -56]; p.uaR = [-36 * cos(a) - 4, 0, -56];
    p.faL = [0, -62, 0]; p.faR = [0, -62, 0];
    return p;
  }
  function dash(u) {                                   // bras rejetés en arrière
    var p = gait(u, 50, 92, 18, 40, 0, 0.09), a = u * PI2;
    p.uaL = [64 + 5 * sin(2 * a), 0, -66]; p.uaR = [64 - 5 * sin(2 * a), 0, -66];
    p.faL = [0, -8, 0]; p.faR = [0, -8, 0];
    return p;
  }

  LuxAnim.define("scrab", {
    height: tall(1.50), aimed: true,
    speed: { walk: 2.0, run: 3.8 }, runFrom: 4,
    stride: { walk: 1.16, run: 1.41 },
    look: { rim: [0.35, 0.65, 1.0], heat: [0.12, 0.6, 1.0], glow: 0x2fa8ff },
    solids: [
      { b: "foot", p: [0, -0.075, -0.045] }, { b: "toe", p: [0, -0.025, 0.06] }, { b: "shin", p: [0, 0, 0], r: 0.035 },
      { b: "hand", p: [0.04, 0, 0], r: 0.02 }, { b: "foreArm", p: [0, 0, 0], r: 0.03 },
      { b: "head", p: [0, 0.12, -0.05], r: 0.10 }, { b: "chest", p: [0, 0, 0], r: 0.075 }, { b: "hips", p: [0, 0, 0], r: 0.09 }
    ],
    stance: {
      hips: [4, 0, 0], spine: [6, 0, 0], chest: [4, 0, 0], neck: [-4, 0, 0], head: [-8, 0, 0],
      sh: [0, 0, 2], ua: [-8, 0, -60], fa: [0, -58, 0], ha: [0, 0, -10], th: [-24, 0, 7], sk: [36, 0, 0], ft: 0
    },
    clips: {
      /* sautille d'un pied sur l'autre, coups d'œil rapides */
      idle: { dur: 3.6, loop: true, fn: function (u) {
        var h = sin(u * PI2 * 4), s = sin(u * PI2 * 2), g = sin(u * PI2), look = g > 0 ? Math.min(1, g * 3) : -Math.min(1, -g * 3);
        return {
          hips: [4, 0, 4 * s], pos: [0.014 * s, 0, 0], air: 0.012 * max(0, h), spine: [6, 0, -3 * s], chest: [4 + 1.5 * h, 5 * s, -2 * s],
          neck: [-4, 8 * look, 0], head: [-8 + 2 * h, 14 * look, -5 * s], sh: [0, 0, 3 + 3 * h],
          uaL: [-14 + 8 * s, 0, -60], uaR: [-14 - 8 * s, 0, -60], fa: [0, -66 - 8 * h, 0], ha: [0, -12 * h, -10],
          thL: [-24 - 3 * h - 3 * s, 0, 7], thR: [-24 - 3 * h + 3 * s, 0, 7], sk: [36 + 6 * h, 0, 0]
        };
      } },
      walk: { dur: 1, loop: true, fn: scamper },
      run: { dur: 0.5, loop: true, fn: dash },

      /* Lancer : armé jambe levée, bras fouetté, l'éclat part de la main */
      attack: { dur: 1.0, marks: { form: 0.08, throw: 0.40 }, keys: [
        { t: 0 },
        { t: 0.24, ease: "out", root: -0.1, hips: [-6, -30, 0], spine: [-6, -14, 0], chest: [-6, -30, 0], neck: [2, 34, 0], head: [0, 36, 0],
          uaR: [0, 42, 24], faR: [0, -82, 0], uaL: [0, -62, -6], faL: [0, -12, 0], thL: [-82, 0, 6], skL: [88, 0, 0], ftL: 16, thR: [4, 0, 6], skR: [10, 0, 0] },
        { t: 0.40, ease: "in", root: 0.5, hips: [12, 16, 0], spine: [12, 12, 0], chest: [8, 30, 0], neck: [-10, -26, 0], head: [-12, -26, 0],
          uaR: [0, -78, 18], faR: [0, -16, 0], uaL: [30, 0, -50], faL: [0, -50, 0], thL: [-52, 0, 6], skL: [42, 0, 0], thR: [24, 0, 6], skR: [26, 0, 0], ftR: 34 },
        { t: 0.56, ease: "out", root: 0.6, hips: [22, 26, 0], spine: [20, 16, 0], chest: [14, 40, 0], neck: [-20, -34, 0], head: [-20, -36, 0],
          uaR: [0, -112, -34], faR: [0, -26, 0], uaL: [40, 0, -44], faL: [0, -40, 0], thL: [-62, 0, 6], skL: [58, 0, 0], thR: [34, 0, 6], skR: [46, 0, 0], ftR: 44 },
        { t: 1.0, root: 0 }
      ] },

      /* Au contact : saute et plaque sa paume au sol */
      near: { dur: 1.05, marks: { form: 0.05, slap: 0.42 }, keys: [
        { t: 0 },
        { t: 0.24, ease: "out", root: 0.1, air: 0.36, hips: [-8, -20, 0], spine: [-8, -8, 0], chest: [-8, -20, 0], neck: [4, 20, 0], head: [6, 20, 0],
          uaR: [-165, 0, -66], faR: [0, -34, 0], uaL: [20, 0, -30], faL: [0, -40, 0], thL: [-70, 0, 8], skL: [92, 0, 0], thR: [-20, 0, 8], skR: [84, 0, 0], ft: 30 },
        { t: 0.42, ease: "in", root: 1, hips: [40, 18, 0], spine: [34, 10, 0], chest: [22, 18, 0], neck: [-34, -18, 0], head: [-34, -18, 0],
          uaR: [-46, 0, -80], faR: [0, -4, 0], uaL: [70, 0, -30], faL: [0, -10, 0], thL: [-104, 0, 16], skL: [106, 0, 0], thR: [-60, 0, 18], skR: [104, 0, 0], ftR: 34 },
        { t: 0.66, ease: "lin", root: 1, hips: [42, 18, 0], spine: [34, 10, 0], chest: [22, 18, 0], neck: [-36, -18, 0], head: [-38, -18, 6],
          uaR: [-46, 0, -80], faR: [0, -4, 0], uaL: [64, 0, -34], faL: [0, -14, 0], thL: [-106, 0, 16], skL: [108, 0, 0], thR: [-62, 0, 18], skR: [106, 0, 0], ftR: 34 },
        { t: 0.86, root: 0.3, air: 0.08, hips: [6, 0, 0], th: [-40, 0, 8], sk: [60, 0, 0] },
        { t: 1.05, root: 0 }
      ] },

      /* Cible à choisir : il fait tourner le froid entre ses paumes */
      cast: { dur: 1.2, loop: true, fn: function (u) {
        var s = sin(u * PI2), c = cos(u * PI2);
        return { hips: [2, 0, 3 * s], spine: [4, 0, 0], chest: [2, 8 * s, 0], head: [-2, -6 * s, 6 * c], sh: [0, 0, 5],
          uaL: [-48 + 8 * s, -22, -54], uaR: [-48 - 8 * s, -22, -54], fa: [0, -78 + 6 * c, 0], air: 0.015 * max(0, sin(u * PI2 * 2)), th: [-28, 0, 9], sk: [42, 0, 0] };
      } },

      /* Gel : inspire le froid, tournoie, claque des doigts vers la cible */
      special: { dur: 3.2, marks: { gather: 0.2, snap: 1.22, contact: 1.58 }, keys: [
        { t: 0 },
        { t: 0.40, ease: "out", hips: [16, 0, 0], spine: [16, 0, 0], chest: [12, 0, 0], neck: [-6, 0, 0], head: [-6, 0, 0], ua: [-52, -34, -54], fa: [0, -96, 0], th: [-60, 0, 12], sk: [86, 0, 0] },
        { t: 0.66, ease: "out", air: 0.16, hips: [-4, 180, 0], spine: [-6, 0, 0], chest: [-6, 0, 0], head: [0, 0, 0], ua: [0, 0, 8], fa: [0, -20, 0], thL: [-66, 0, 4], skL: [96, 0, 0], thR: [-8, 0, 4], skR: [30, 0, 0], ft: 36 },
        { t: 0.92, ease: "in", hips: [10, 360, 0], spine: [8, 0, 0], chest: [4, -16, 0], neck: [-4, 10, 0], head: [-6, 8, 0], uaR: [0, 14, 40], faR: [0, -76, 0], uaL: [-10, 0, -50], faL: [0, -84, 0], th: [-52, 0, 12], sk: [74, 0, 0] },
        { t: 1.10, hips: [2, 360, 0], spine: [-2, 0, 0], chest: [-6, -20, 0], neck: [0, 12, 0], head: [2, 10, -6], uaR: [0, 10, 46], faR: [0, -70, 0], uaL: [-10, 0, -50], faL: [0, -84, 0], th: [-24, 0, 10], sk: [34, 0, 0] },
        { t: 1.24, ease: "in", hips: [10, 374, 0], spine: [8, 6, 0], chest: [6, 24, 0], neck: [-8, -20, 0], head: [-10, -20, 0], uaR: [0, -80, 4], faR: [0, -6, 0], haR: [0, 0, -24], uaL: [26, 0, -46], faL: [0, -60, 0], thL: [-46, 0, 8], skL: [44, 0, 0], thR: [14, 0, 8], skR: [18, 0, 0], ftR: 16 },
        { t: 1.95, ease: "lin", hips: [10, 374, 0], spine: [8, 6, 0], chest: [6, 24, 0], neck: [-8, -20, 0], head: [-10, -20, 8], uaR: [0, -78, 2], faR: [0, -8, 0], haR: [0, 0, -24], uaL: [26, 0, -46], faL: [0, -60, 0], thL: [-46, 0, 8], skL: [44, 0, 0], thR: [14, 0, 8], skR: [18, 0, 0], ftR: 16 },
        { t: 2.40, hips: [0, 360, 4], spine: [-4, 0, 0], chest: [-8, 0, 0], neck: [0, 0, 0], head: [-6, 0, 14], sh: [0, 0, 16], ua: [-24, 0, -46], fa: [0, -78, 0], ha: [0, 0, 30] },
        { t: 2.80, hips: [0, 360, -3], spine: [-4, 0, 0], chest: [-8, 0, 0], head: [-6, 0, -10], sh: [0, 0, 14], ua: [-24, 0, -48], fa: [0, -78, 0], ha: [0, 0, 26] },
        { t: 3.20, hips: [4, 360, 0] }
      ] },

      hit: { dur: 0.6, keys: [
        { t: 0 },
        { t: 0.10, ease: "out", air: 0.1, pos: [0, 0, -0.09], hips: [-14, 24, 0], spine: [-16, 10, 0], chest: [-12, 16, 0], neck: [12, -14, 0], head: [24, -20, 12], ua: [-30, 0, 6], fa: [0, -40, 0], thL: [-46, 0, 8], skL: [40, 0, 0], thR: [-14, 0, 8], skR: [50, 0, 0], ft: 14 },
        { t: 0.30, pos: [0, 0, -0.07], hips: [14, 12, 0], spine: [18, 0, 0], chest: [10, 0, 0], head: [2, -8, 0], ua: [-46, -26, -56], fa: [0, -92, 0], th: [-54, 0, 10], sk: [74, 0, 0] },
        { t: 0.6 }
      ] },

      /* Tournoie, tombe assis, s'étale sur le dos */
      defeat: { dur: 1.9, looseFeet: true, keys: [
        { t: 0 },
        { t: 0.40, ease: "out", air: 0.06, hips: [-8, 200, 6], spine: [-10, 0, 0], chest: [-8, 0, 0], head: [14, 0, 14], ua: [0, 0, -4], fa: [0, -30, 0], thL: [-30, 0, 8], skL: [40, 0, 0], thR: [-6, 0, 8], skR: [30, 0, 0] },
        { t: 0.78, ease: "lin", hips: [-14, 360, 0], spine: [6, 0, 0], chest: [8, 0, 0], head: [10, 0, -10], ua: [-20, 0, -30], fa: [0, -40, 0], th: [-40, 0, 12], sk: [52, 0, 0] },
        { t: 1.06, ease: "in", hips: [-26, 360, 0], spine: [20, 0, 0], chest: [16, 0, 0], neck: [6, 0, 0], head: [14, 0, 8], ua: [30, 0, -60], fa: [0, -10, 0], th: [-64, 0, 16], sk: [12, 0, 0], ft: -6 },
        { t: 1.24, hips: [-26, 360, 0], spine: [18, 0, 0], chest: [14, 0, 0], head: [6, 0, -12], ua: [30, 0, -60], fa: [0, -10, 0], th: [-64, 0, 16], sk: [12, 0, 0], ft: -6 },
        { t: 1.56, ease: "in", hips: [-86, 360, 0], spine: [-2, 0, 0], chest: [-2, 0, 0], neck: [4, 0, 0], head: [8, 0, 0], ua: [0, 0, 4], fa: [0, 0, 20], th: [-6, 0, 18], sk: [8, 0, 0], ft: 8 },
        { t: 1.90, ease: "out", hips: [-88, 360, 0], spine: [0, 0, 0], chest: [0, 0, 0], neck: [2, 0, 0], head: [4, 26, 0], ua: [0, 0, -6], fa: [0, 0, 14], th: [-3, 0, 18], sk: [4, 0, 0], ft: 14 }
      ] },

      /* Vrille en l'air, poing levé, puis nargue */
      victory: { dur: 2.4, loop: true, keys: [
        { t: 0 },
        { t: 0.24, ease: "out", hips: [16, -20, 0], spine: [14, 0, 0], ua: [30, 0, -50], th: [-62, 0, 9], sk: [88, 0, 0] },
        { t: 0.52, ease: "out", air: 0.5, hips: [-6, 180, 0], spine: [-6, 0, 0], head: [-10, 0, 0], uaR: [0, 0, 78], faR: [0, -10, 0], uaL: [-10, 0, -40], faL: [0, -90, 0], thL: [-72, 0, 5], skL: [104, 0, 0], thR: [-6, 0, 5], skR: [36, 0, 0], ft: 34 },
        { t: 0.82, ease: "in", hips: [8, 360, 0], uaR: [0, 0, 70], faR: [0, -20, 0], th: [-46, 0, 10], sk: [64, 0, 0] },
        { t: 1.20, hips: [2, 360, 5], spine: [0, 0, 0], head: [-8, 0, 12], uaR: [0, 0, 74], faR: [0, -16, 0], uaL: [-10, 0, -50], faL: [0, -96, 0] },
        { t: 1.55, hips: [2, 360, -5], spine: [0, 0, 0], head: [-8, 0, -12], uaL: [0, 0, 74], faL: [0, -16, 0], uaR: [-10, 0, -50], faR: [0, -96, 0] },
        { t: 1.90, hips: [2, 360, 5], spine: [0, 0, 0], head: [-8, 0, 12], uaR: [0, 0, 74], faR: [0, -16, 0], uaL: [-10, 0, -50], faL: [0, -96, 0] },
        { t: 2.40, hips: [4, 360, 0] }
      ] }
    },

    attack: function (k, m, a) {
      function form() { var h = k.handPos(m, "handR"); k.snow(h.x, h.y, h.z, 5, 0.12, 0.45); }
      if (a.cells <= 1) {
        var L = max(0, a.dist - 0.72);
        return { clip: "near", lunge: L, marks: { form: form, slap: function () {
          var x = a.px + a.dx * (L + 0.28), z = a.pz + a.dz * (L + 0.28);
          k.spikes(x, z, a.x, a.z); k.ring(x, 0.15, z, 0x8fe4ff, 1.1, 0.35, 0.03); k.shake(0.06); k.stop(0.05); k.land(a);
        } } };
      }
      return { clip: "attack", lunge: 0.16, marks: { form: form, throw: function () {
        k.shard(k.handPos(m, "handR"), a.x, 0.8, a.z, function () { k.iceBurst(a.x, 0.8, a.z, 9, 1); k.shake(0.04); k.stop(0.04); k.land(a); });
      } } };
    },
    special: function (k, m, a) {
      return { clip: "special", cine: { title: "Gel", color: "#46c4ff", at: 0.95, pan: 1.36 }, marks: {
        gather: function () { k.snow(a.px, 0.8, a.pz, 22, 0.8, 1.0); k.ring(a.px, 0.14, a.pz, 0x7fdcff, 1.4, 0.7, 0.03); },
        snap: function () { a.lit = true; var h = k.handPos(m, "handR"); k.ring(h.x, h.y, h.z, 0xeafcff, 0.5, 0.25, 0.03); k.frostZone(a.px, a.pz, 3, 1.5); k.shake(0.05); },
        contact: function () { k.land(a); k.spikes(a.x - a.dx * 0.5, a.z - a.dz * 0.5, a.x, a.z); k.iceBurst(a.x, 0.7, a.z, 18, 1.5); k.shake(0.14); }
      } };
    },
    aura: function (tok, m, a) {
      if (a && a.kind === "special") return a.lit ? 0.35 : 1.1;
      if (a && a.wait && !a.wait.done) return 0.55;
      return m.charging ? 0.8 : 0;
    },
    tick: function (k, m, a, aura, now) {
      if (m.charging && now - (m.emberAt || 0) > 160 && !k.busy()) { m.emberAt = now; var h = k.handPos(m, "handR"); k.snow(h.x, h.y, h.z, 2, 0.25, 0.6); }
    }
  });

  /* ------------------------------ VINI ---------------------------------
     Diva aux étoiles, perchée sur ses talons : port de tête haut, main sur
     la hanche, démarche de défilé. Frappe d'une pirouette du talon. Reflet :
     des miroirs l'entourent, puis renvoient le coup en arc-en-ciel. */

  var HIP = { ua: [24, 0, -46], fa: [0, -14, -84], ha: [0, 0, 20] };        // main sur la hanche
  function catwalk(u) {
    var a = u * PI2, c = cos(a), s = sin(a);
    return {
      hips: [0, -14 * c, 8 * s], pos: [0.02 * s, 0, 0], air: 0.008 * Math.abs(s),
      spine: [-2, 7 * c, -6 * s], chest: [-4, 13 * c, -6 * s], neck: [0, -3 * c, 2 * s], head: [2, -4 * c, 3 * s],
      thL: [-29 * c - 3 - 14 * max(0, -s), 0, -4], thR: [29 * c - 3 - 14 * max(0, s), 0, -4],
      skL: [7 + 46 * max(0, -s), 0, 0], skR: [7 + 46 * max(0, s), 0, 0],
      ftL: 28 * max(0, -c) * (0.5 + 0.5 * max(0, -s)) - 6 * max(0, c), ftR: 28 * max(0, c) * (0.5 + 0.5 * max(0, s)) - 6 * max(0, -c),
      uaL: [22 * c, 0, -60], uaR: [-22 * c, 0, -60], fa: [0, -20, 0], ha: [0, 0, 26]
    };
  }
  function flounce(u) {                                /* course légère, bras en ailes */
    var a = u * PI2, c = cos(a), s = sin(a);
    return {
      hips: [10, -10 * c, 6 * s], pos: [0.012 * s, 0, 0], air: 0.07 * Math.abs(s), spine: [4, 6 * c, -4 * s], chest: [0, 10 * c, -4 * s],
      neck: [-6, 0, 0], head: [-6, -4 * c, 5 * s],
      thL: [-44 * c - 10 - 16 * max(0, -s), 0, 2], thR: [44 * c - 10 - 16 * max(0, s), 0, 2],
      skL: [12 + 84 * max(0, -s), 0, 0], skR: [12 + 84 * max(0, s), 0, 0],
      ftL: 34 * max(0, -c), ftR: 34 * max(0, c), uaL: [26 + 12 * c, 0, -36], uaR: [26 - 12 * c, 0, -36], fa: [0, -24, 0], ha: [0, 0, 36]
    };
  }
  function lift(k, from) { return function (th) { return max(0, -th - from) * k; }; }

  LuxAnim.define("vini", {
    height: tall(1.60), reflect: true,
    speed: { walk: 1.7, run: 3.0 }, runFrom: 4,
    stride: { walk: 1.09, run: 1.53 },
    look: { rim: [1.0, 0.6, 0.85], heat: [1.0, 0.45, 0.85], glow: 0xff7ac8 },
    solids: [
      { b: "foot", p: [0, -0.09, -0.012] }, { b: "toe", p: [0, -0.03, 0.045] }, { b: "shin", p: [0, 0, 0], r: 0.035 },
      { b: "hand", p: [0.03, 0, 0], r: 0.015 }, { b: "foreArm", p: [0, 0, 0], r: 0.025 },
      { b: "head", p: [0, 0.10, -0.03], r: 0.13 }, { b: "chest", p: [0, 0, 0], r: 0.07 }, { b: "hips", p: [0, 0, 0], r: 0.09 }
    ],
    cloth: [
      { b: "skirtFL", tip: [0.05, -0.17, 0.04], out: [0.25, 0, 1], legs: "L", push: lift(0.95, 14), k: 260, c: 15 },
      { b: "skirtFR", tip: [-0.05, -0.17, 0.04], out: [-0.25, 0, 1], legs: "R", push: lift(0.95, 14), k: 260, c: 15 },
      { b: "skirtL", tip: [0.09, -0.19, 0.015], legs: "L", push: lift(0.22, 20), k: 150, c: 10 },
      { b: "skirtR", tip: [-0.09, -0.19, 0.015], legs: "R", push: lift(0.22, 20), k: 150, c: 10 },
      { b: "skirtB", tip: [0, -0.19, -0.07], legs: "LR", push: function (th) { return max(0, th - 4) * 0.7; }, k: 150, c: 10 },
      { b: "trainB", tip: [0, -0.18, -0.05], legs: "LR", push: function (th, sk) { return max(0, th + sk - 22) * 0.45; }, k: 90, c: 7, max: 45 },
      { b: "trainL", tip: [0.07, -0.18, 0.03], k: 80, c: 5, max: 50 },
      { b: "trainR", tip: [-0.07, -0.18, 0.03], k: 80, c: 5, max: 50 }
    ],
    stance: {
      hips: [0, -10, 4], spine: [-2, 0, -4], chest: [-4, 4, -3], neck: [0, 4, 1], head: [2, 4, 2],
      sh: [0, 0, -2], uaL: HIP.ua, faL: HIP.fa, haL: HIP.ha, uaR: [6, 0, -62], faR: [0, -22, 0], haR: [0, 0, 26],
      thL: [-12, 0, 4], thR: [2, 0, 2], skL: [16, 0, 0], skR: [3, 0, 0], ft: 0
    },
    clips: {
      /* hanche qui balance, tête haute, elle rejette ses boucles */
      idle: { dur: 5, loop: true, fn: function (u) {
        var s = sin(u * PI2), b = sin(u * PI2 * 2), f = Math.pow(max(0, sin(u * PI2 - 0.8)), 6);
        return {
          hips: [0, -10 + 3 * s, 4 + 3 * s], pos: [0.012 * s, 0, 0], spine: [-2, 0, -4 - 2 * s], chest: [-4 - 2 * b, 4, -3 - 2 * s],
          neck: [0, 4 - 8 * f, 1], head: [2 - 10 * f, 4 - 22 * f, 2 + 12 * f], sh: [0, 0, -2 + 2 * b],
          uaL: [24, 0, -46 + 1.5 * b], uaR: [6 - 4 * s, 0, -60 + 3 * b], faR: [0, -24 - 8 * max(0, s), 0], haR: [0, 0, 26 + 8 * b],
          thL: [-12 - 2 * s, 0, 4], skL: [16 + 4 * s, 0, 0]
        };
      } },
      walk: { dur: 1, loop: true, fn: catwalk },
      run: { dur: 0.55, loop: true, fn: flounce },

      /* Pirouette puis coup de talon, retour en révérence */
      attack: { dur: 1.2, marks: { sweep: 0.36, contact: 0.5 }, keys: [
        { t: 0 },
        { t: 0.18, ease: "out", root: 0, hips: [4, 46, 0], spine: [4, 14, 0], chest: [2, 26, 0], neck: [-2, -34, 0], head: [-2, -36, 0], ua: [-30, -30, -20], fa: [0, -84, 0], ha: [0, 0, 0], th: [-34, 0, 4], sk: [54, 0, 0] },
        { t: 0.36, ease: "in", root: 0.7, hips: [-4, -150, 0], spine: [-2, 0, 0], chest: [-2, -10, 0], neck: [0, 0, 0], head: [0, -20, 0], ua: [0, 0, 6], fa: [0, -20, 0], ha: [0, 0, 20], thL: [-4, 0, 2], skL: [8, 0, 0], ftL: 30, thR: [-58, 0, 26], skR: [88, 0, 0], ftR: 0 },
        { t: 0.50, ease: "out", root: 1, hips: [-20, -326, 0], spine: [2, -6, 0], chest: [4, -10, 0], neck: [6, -10, 0], head: [10, -14, 0], uaL: [10, 0, 14], uaR: [40, 0, -12], fa: [0, -12, 0], ha: [0, 0, 26], thL: [16, 0, 0], skL: [6, 0, 0], ftL: 24, thR: [-82, 0, 12], skR: [4, 0, 0], ftR: -58 },
        { t: 0.68, ease: "lin", root: 1, hips: [-20, -340, 0], spine: [2, -4, 0], chest: [4, -8, 0], neck: [6, -4, 0], head: [10, -8, 0], uaL: [10, 0, 16], uaR: [40, 0, -10], fa: [0, -12, 0], ha: [0, 0, 30], thL: [16, 0, 0], skL: [6, 0, 0], ftL: 22, thR: [-80, 0, 10], skR: [8, 0, 0], ftR: -54 },
        { t: 0.90, root: 0.3, hips: [2, -366, 0], spine: [2, 0, 0], chest: [0, 0, 0], uaL: [10, 0, -10], faL: [0, -20, -20], uaR: [10, 0, -30], thR: [-26, 0, 3], skR: [34, 0, 0], thL: [-8, 0, 3], skL: [18, 0, 0] },
        { t: 1.2, root: 0, hips: [0, -370, 4] }
      ] },

      /* Reflet : salut, vrille bras au ciel, pose de star — les miroirs naissent */
      special: { dur: 3.0, marks: { gather: 0.25, rise: 1.0, shine: 1.42 }, keys: [
        { t: 0 },
        { t: 0.42, ease: "out", hips: [14, 0, 0], spine: [12, 0, 0], chest: [8, 0, 0], neck: [6, 0, 0], head: [16, 0, 0], ua: [0, 0, -24], fa: [0, -10, 0], ha: [0, 0, 34], thL: [-46, 0, 4], skL: [66, 0, 0], thR: [-6, 0, 2], skR: [58, 0, 0], ftR: 38 },
        { t: 0.66, hips: [10, 0, 0], spine: [8, 0, 0], chest: [4, 0, 0], neck: [2, 0, 0], head: [8, 0, 0], ua: [-46, -46, -34], fa: [0, -92, 0], ha: [0, 0, 0], th: [-36, 0, 3], sk: [58, 0, 0] },
        { t: 1.06, ease: "lin", hips: [-2, 420, 0], spine: [-4, 0, 0], chest: [-8, 0, 0], neck: [-4, 0, 0], head: [-14, 0, 0], ua: [-10, 0, 50], fa: [0, -14, 16], ha: [0, 0, 14], thL: [0, 0, 1], skL: [2, 0, 0], ftL: 30, thR: [-40, 0, 16], skR: [92, 0, 0], ftR: 40 },
        { t: 1.42, ease: "out", hips: [0, 706, 7], spine: [-4, 0, -6], chest: [-8, 8, -6], neck: [0, 4, 2], head: [0, 2, 8], uaR: [-14, 0, 48], faR: [0, -8, 14], haR: [0, 0, 12], uaL: HIP.ua, faL: HIP.fa, haL: HIP.ha, thL: [-20, 0, 5], skL: [26, 0, 0], thR: [3, 0, 3], skR: [2, 0, 0], ft: 0 },
        { t: 2.05, ease: "lin", hips: [0, 712, 8], spine: [-4, 0, -6], chest: [-9, 8, -7], neck: [0, 4, 2], head: [-2, 2, 10], uaR: [-14, 0, 51], faR: [0, -8, 14], haR: [0, 0, 12], uaL: HIP.ua, faL: HIP.fa, haL: HIP.ha, thL: [-22, 0, 5], skL: [28, 0, 0], thR: [3, 0, 3], skR: [2, 0, 0] },
        { t: 2.45, hips: [0, 712, 5], chest: [-4, 6, -4], head: [2, 6, 10], uaR: [-52, -26, -40], faR: [0, -122, 0], haR: [0, 0, 20] },
        { t: 3.0, hips: [0, 710, 4] }
      ] },

      /* Renvoi : elle encaisse, croise les bras, ouvre les paumes */
      reflect: { dur: 1.05, marks: { flash: 0.2, fire: 0.34 }, keys: [
        { t: 0 },
        { t: 0.18, ease: "out", pos: [0, 0, -0.05], hips: [8, 0, 0], spine: [10, 0, 0], chest: [6, 0, 0], neck: [0, 0, 0], head: [8, 0, 0], ua: [-54, -44, -30], fa: [0, -78, 0], ha: [0, 0, 0], thL: [-36, 0, 4], thR: [-20, 0, 4], sk: [44, 0, 0] },
        { t: 0.34, ease: "in", pos: [0, 0, 0.03], hips: [2, 0, 0], spine: [-2, 0, 0], chest: [-6, 0, 0], neck: [0, 0, 0], head: [-6, 0, 0], ua: [0, -74, 2], fa: [0, -6, 0], ha: [0, 0, 40], thL: [-36, 0, 4], skL: [34, 0, 0], thR: [18, 0, 3], skR: [12, 0, 0], ftR: 18 },
        { t: 0.62, ease: "lin", pos: [0, 0, 0.03], hips: [2, 0, 0], spine: [-3, 0, 0], chest: [-8, 0, 0], neck: [0, 0, 0], head: [-8, 0, 0], ua: [0, -70, 4], fa: [0, -8, 0], ha: [0, 0, 44], thL: [-36, 0, 4], skL: [34, 0, 0], thR: [18, 0, 3], skR: [12, 0, 0], ftR: 18 },
        { t: 1.05 }
      ] },

      hit: { dur: 0.65, keys: [
        { t: 0 },
        { t: 0.10, ease: "out", pos: [0, 0, -0.07], hips: [-10, 16, 0], spine: [-10, 6, 0], chest: [-14, 12, 0], neck: [10, 10, 0], head: [10, 34, 14], uaL: [-24, 0, -4], faL: [0, -50, 0], uaR: [-10, 0, 10], faR: [0, -60, 0], ha: [0, 0, 30], thL: [-28, 0, 4], skL: [24, 0, 0], thR: [-6, 0, 3], skR: [28, 0, 0], ft: 12 },
        { t: 0.34, pos: [0, 0, -0.05], hips: [6, 6, 0], spine: [8, 0, 0], chest: [6, 0, 0], neck: [4, 0, 0], head: [8, 14, 6], uaL: [10, 0, -36], faL: [0, -30, 0], uaR: [-44, -40, -42], faR: [0, -104, 0], thL: [-34, 0, 4], thR: [-22, 0, 3], sk: [46, 0, 0] },
        { t: 0.65 }
      ] },

      /* Évanouissement de tragédienne : main au front, genoux, puis au sol */
      defeat: { dur: 2.3, looseFeet: true, keys: [
        { t: 0 },
        { t: 0.45, ease: "out", hips: [-6, 10, 4], spine: [-8, 0, 0], chest: [-12, 0, 0], neck: [-6, 0, 0], head: [-16, 0, 10], uaR: [-52, -34, 22], faR: [0, -128, 0], haR: [0, 0, 10], uaL: [10, 0, -10], faL: [0, -10, 0], haL: [0, 0, 24], thL: [-6, 0, 3], skL: [12, 0, 0], thR: [4, 0, 3], skR: [6, 0, 0] },
        { t: 0.80, ease: "lin", hips: [-6, -10, -5], spine: [-8, 0, 0], chest: [-12, 0, 0], neck: [-6, 0, 0], head: [-18, 0, -10], uaR: [-52, -34, 22], faR: [0, -128, 0], haR: [0, 0, 10], uaL: [10, 0, -4], faL: [0, -10, 0], haL: [0, 0, 24], thL: [-10, 0, 3], skL: [20, 0, 0], thR: [-2, 0, 3], skR: [14, 0, 0] },
        { t: 1.16, ease: "in", hips: [-4, 0, 0], spine: [4, 0, 4], chest: [2, 0, 4], neck: [0, 0, 0], head: [6, 0, 12], uaR: [-50, -34, 14], faR: [0, -124, 0], uaL: [14, 0, -40], faL: [0, -10, 0], thL: [-14, 0, 5], skL: [110, 0, 0], thR: [-10, 0, 5], skR: [108, 0, 0], ft: 30 },
        { t: 1.36, hips: [0, 0, 6], spine: [8, 0, 6], chest: [6, 0, 6], neck: [4, 0, 4], head: [12, 0, 12], uaR: [-44, -34, 0], faR: [0, -118, 0], uaL: [14, 0, -44], faL: [0, -10, 0], thL: [-16, 0, 5], skL: [112, 0, 0], thR: [-12, 0, 5], skR: [110, 0, 0], ft: 30 },
        { t: 1.82, ease: "in", hips: [0, 0, -82], spine: [6, 0, -4], chest: [6, 0, 0], neck: [4, 0, 6], head: [6, 0, 14], uaR: [-30, -10, 64], faR: [0, -50, 0], uaL: [-50, 0, -40], faL: [0, -40, 0], thL: [-44, 0, -2], skL: [66, 0, 0], thR: [-26, 0, 2], skR: [58, 0, 0], ft: 26 },
        { t: 2.30, ease: "out", hips: [0, 0, -86], spine: [8, 0, 0], chest: [8, 0, 0], neck: [6, 0, 2], head: [10, 0, 4], uaR: [-20, 0, 80], faR: [0, -36, 0], uaL: [-62, 0, -44], faL: [0, -36, 0], thL: [-52, 0, -3], skL: [72, 0, 0], thR: [-28, 0, 2], skR: [60, 0, 0], ft: 30 }
      ] },

      /* Pirouette, baiser soufflé, pose */
      victory: { dur: 3.4, loop: true, keys: [
        { t: 0 },
        { t: 0.3, ease: "out", hips: [4, -40, 0], ua: [-20, -20, -36], fa: [0, -60, 0], ha: [0, 0, 0], th: [-28, 0, 3], sk: [46, 0, 0] },
        { t: 0.9, ease: "io", hips: [-2, 350, 0], spine: [-4, 0, 0], chest: [-6, 0, 0], head: [-6, 0, 0], ua: [0, 0, 60], fa: [0, -20, 14], ha: [0, 0, 14], thL: [0, 0, 1], skL: [2, 0, 0], ftL: 30, thR: [-36, 0, 14], skR: [84, 0, 0], ftR: 36 },
        { t: 1.35, ease: "out", hips: [2, 356, 6], spine: [2, 0, -4], chest: [0, 0, -4], head: [4, 0, 6], uaR: [-46, -34, -30], faR: [0, -132, 0], haR: [0, 0, 10], uaL: HIP.ua, faL: HIP.fa, haL: HIP.ha },
        { t: 1.75, ease: "io", hips: [8, 356, 6], spine: [6, 0, -4], chest: [2, 10, -4], head: [-4, 0, 8], uaR: [-8, -62, 0], faR: [0, -16, 0], haR: [0, 0, 44], uaL: HIP.ua, faL: HIP.fa, haL: HIP.ha, thL: [-16, 0, 4], skL: [18, 0, 0], thR: [8, 0, 3], skR: [40, 0, 0], ftR: 40 },
        { t: 2.3, ease: "lin", hips: [6, 356, 6], spine: [4, 0, -4], chest: [0, 10, -4], head: [-4, 0, 10], uaR: [-8, -54, 8], faR: [0, -18, 0], haR: [0, 0, 44], uaL: HIP.ua, faL: HIP.fa, haL: HIP.ha, thL: [-16, 0, 4], skL: [18, 0, 0], thR: [8, 0, 3], skR: [40, 0, 0], ftR: 40 },
        { t: 3.4, hips: [0, 350, 4] }
      ] }
    },

    attack: function (k, m, a) {
      var L = max(0, a.dist - 0.7), x = a.px + a.dx * L, z = a.pz + a.dz * L;
      return { clip: "attack", lunge: L, marks: {
        sweep: function () { k.ribbon(x, z, Math.atan2(a.dx, a.dz), 0.72, 0.42, 0.92); },
        contact: function () { k.land(a); k.stars(a.x - a.dx * 0.2, 0.8, a.z - a.dz * 0.2, 12, 1.1); k.ring(a.x, 0.75, a.z, 0xffc2e6, 0.7, 0.28, 0.03); k.stop(0.06); k.shake(0.06); }
      } };
    },
    special: function (k, m, a) {
      return { clip: "special", fade: 0.14, cine: { title: "Reflet", color: "#ff8fd0", at: 1.3 }, marks: {
        gather: function () { k.ring(a.px, 0.14, a.pz, 0xffb3e0, 1.3, 0.7, 0.03); k.stars(a.px, 0.25, a.pz, 8, 0.8, 0.9); },
        rise: function () { k.stars(a.px, 0.9, a.pz, 10, 0.9, 0.9); },
        shine: function () { a.lit = true; k.shake(0.05); k.ring(a.px, 0.14, a.pz, 0xc9a6ff, 1.9, 0.6, 0.04); k.stars(a.px, 1.3, a.pz, 18, 1.5, 1.0); }
      } };
    },
    reflect: function (k, m, a) {
      return { clip: "reflect", fade: 0.06, marks: {
        flash: function () { k.ring(a.px + a.dx * 0.4, 0.95, a.pz + a.dz * 0.4, 0xffffff, 0.6, 0.2, 0.03); },
        fire: function () {
          a.lit = true;
          var h = k.handPos(m, "handL").add(k.handPos(m, "handR")).multiplyScalar(0.5);
          k.prism(h, a.x, 0.85, a.z, function () { k.land(a); k.mirrorBurst(a.x, 0.8, a.z, 8, 1); k.stop(0.06); k.shake(0.08); });
        }
      } };
    },
    aura: function (tok, m, a) {
      if (a && a.kind === "special") return a.lit ? 0.7 : 0.25;
      if (a && a.kind === "reflect") return 0.9;
      return 0;
    }
  });

  /* ------------------------------ KOGA ---------------------------------
     Flâneur au casque de pastèque, gantelet d'or à la main droite. Rien ne
     le presse : il dodeline sur sa musique. De loin il lance une tranche en
     boomerang puis la croque ; de près, le gantelet. Saccage est passif : le
     soin se voit à chaque coup, la case laissée à sa mort a sa cinématique. */

  function swagger(u) {
    var p = gait(u, 28, 48, 12, -4, 0, 0.012), a = u * PI2, c = cos(a), s = sin(a), b = cos(2 * a);
    p.hips = [-3, -8 * c, 7 * s]; p.spine = [6 + 2 * b, 6 * c, -7 * s]; p.chest = [8 + 2 * b, 12 * c, -6 * s];
    p.neck = [2, -4 * c, 3 * s]; p.head = [-4 + 6 * b, -6 * c, 5 * s];
    p.sh = [0, 0, -2]; p.uaL = [16 * c, 0, -66]; p.uaR = [-26 * c + 4, 0, -62]; p.faL = [0, -16, 0]; p.faR = [0, -34 - 16 * max(0, c), 0]; p.ha = [0, 0, -8];
    return p;
  }
  function hustle(u) {                                 /* court en tenant sa pastèque */
    var p = gait(u, 46, 82, 18, 18, 40, 0.06), c = cos(u * PI2);
    p.uaL = [-8, 0, 62]; p.faL = [0, -10, 78]; p.haL = [0, 0, 24];
    p.uaR = [-52 * c, 0, -62]; p.faR = [0, -78, 0]; p.head = [-12, 0, 6 + 4 * c];
    return p;
  }

  LuxAnim.define("koga", {
    height: tall(1.91), drain: true,
    speed: { walk: 1.6, run: 3.1 }, runFrom: 4,
    stride: { walk: 1.40, run: 1.94 },
    look: { rim: [0.34, 0.38, 0.28], heat: [1.0, 0.72, 0.15], glow: 0xffc93a },
    solids: [
      { b: "foot", p: [0, -0.085, -0.055] }, { b: "toe", p: [0, -0.03, 0.055] }, { b: "shin", p: [0, 0, 0], r: 0.06 },
      { b: "hand", p: [0.05, 0, 0], r: 0.02 }, { b: "foreArm", p: [0, 0, 0], r: 0.03 },
      { b: "head", p: [0, 0.09, 0], r: 0.1 }, { b: "chest", p: [0, 0, 0], r: 0.07 }, { b: "hips", p: [0, 0, 0], r: 0.08 }
    ],
    stance: {
      hips: [-4, 0, 3], spine: [7, 0, -2], chest: [9, 0, -1], neck: [4, 0, 0], head: [-8, 0, 0],
      sh: [0, 0, -3], ua: [2, 0, -66], fa: [0, -18, 0], ha: [0, 0, -8], thL: [-10, 0, 3], thR: [-2, 0, 5], skL: [16, 0, 0], skR: [6, 0, 0], ft: 0
    },
    clips: {
      /* dodeline sur 8 temps, tape du pied, claque son gantelet */
      idle: { dur: 5.2, loop: true, fn: function (u) {
        var b = Math.pow(0.5 + 0.5 * cos(u * PI2 * 8), 1.5), s = sin(u * PI2 * 2), g = Math.pow(max(0, sin(u * PI2 - 0.5)), 5);
        return {
          hips: [-4, 0, 3 * s], pos: [0.014 * s, 0, 0], spine: [7, 0, -3 * s], chest: [9 + 2 * b, 3 * s, -2 * s],
          neck: [4 + 3 * b, 0, 2 * s], head: [-10 + 9 * b, 5 * s, 5 * s], sh: [0, 0, -3 + 2 * b],
          uaL: [2, 0, -66 + 2 * b], uaR: [2 - 46 * g, -14 * g, -66 + 6 * g], faR: [0, -18 - 74 * g, 0], haR: [0, -14 * b * g, -8 + 10 * b * g],
          thL: [-10 - 2 * b, 0, 3], skL: [16 + 4 * b, 0, 0], skR: [6 + 2 * b, 0, 0], thR: [-2 - b, 0, 5], ftL: -16 * b
        };
      } },
      walk: { dur: 1, loop: true, fn: swagger },
      run: { dur: 0.55, loop: true, fn: hustle },

      /* Gantelet : pas glissé, crochet d'or en revers complet */
      attack: { dur: 1.3, marks: { contact: 0.46, absorb: 0.95 }, keys: [
        { t: 0 },
        { t: 0.26, ease: "out", root: -0.1, hips: [2, -32, 0], spine: [8, -14, 0], chest: [6, -32, 0], neck: [0, 34, 0], head: [-6, 36, 0],
          uaR: [44, 0, -34], faR: [0, -96, 0], uaL: [-44, -20, -44], faL: [0, -70, 0], thL: [-24, 0, 6], skL: [34, 0, 0], thR: [-10, 0, 8], skR: [40, 0, 0] },
        { t: 0.46, ease: "in", root: 1, hips: [14, 30, 0], spine: [12, 18, 0], chest: [8, 38, 0], neck: [-8, -36, 0], head: [-10, -36, 0],
          uaR: [0, -84, 4], faR: [0, -12, 0], haR: [0, 0, 0], uaL: [40, 0, -50], faL: [0, -70, 0], thL: [-48, 0, 6], skL: [46, 0, 0], thR: [26, 0, 6], skR: [20, 0, 0], ftR: 30 },
        { t: 0.62, ease: "out", root: 1, hips: [16, 38, 0], spine: [14, 20, 0], chest: [10, 44, 0], neck: [-10, -40, 0], head: [-10, -40, 0],
          uaR: [0, -104, -4], faR: [0, -26, 0], haR: [0, 0, 0], uaL: [44, 0, -50], faL: [0, -76, 0], thL: [-52, 0, 6], skL: [54, 0, 0], thR: [26, 0, 6], skR: [26, 0, 0], ftR: 32 },
        { t: 0.95, root: 0.1, hips: [-6, 0, 3], spine: [2, 0, 0], chest: [-4, 0, 0], neck: [0, 0, 0], head: [-14, 0, 0], ua: [-10, 0, -52], fa: [0, -62, 0], thL: [-10, 0, 3], skL: [16, 0, 0] },
        { t: 1.3, root: 0 }
      ] },

      /* Tranche boomerang (main gauche), rattrapée puis croquée */
      far: { dur: 1.6, marks: { throw: 0.34, bite: 1.14 }, keys: [
        { t: 0 },
        { t: 0.20, ease: "out", hips: [-2, 34, 0], spine: [4, 12, 0], chest: [4, 30, 0], neck: [0, -34, 0], head: [-6, -36, 0], uaL: [10, 34, -8], faL: [0, -96, 0], uaR: [-30, -20, -48], faR: [0, -40, 0], thL: [-4, 0, 6], skL: [22, 0, 0], thR: [-26, 0, 6], skR: [32, 0, 0] },
        { t: 0.34, ease: "in", hips: [6, -24, 0], spine: [8, -12, 0], chest: [6, -30, 0], neck: [-4, 28, 0], head: [-8, 30, 0], uaL: [0, -62, 4], faL: [0, -8, 0], haL: [0, 0, 10], uaR: [26, 0, -52], faR: [0, -30, 0], thL: [12, 0, 6], skL: [14, 0, 0], ftL: 20, thR: [-36, 0, 6], skR: [38, 0, 0] },
        { t: 0.48, ease: "out", hips: [8, -30, 0], spine: [8, -14, 0], chest: [6, -34, 0], neck: [-4, 32, 0], head: [-8, 34, 0], uaL: [0, -92, -6], faL: [0, -30, 0], uaR: [26, 0, -52], faR: [0, -30, 0], thL: [12, 0, 6], skL: [18, 0, 0], ftL: 22, thR: [-38, 0, 6], skR: [42, 0, 0] },
        { t: 0.86, ease: "io", hips: [-4, 0, 3], spine: [4, 0, 0], chest: [2, 0, 0], neck: [0, 0, 0], head: [-6, 0, 0], uaL: [-10, -46, 6], faL: [0, -34, 0], haL: [0, 0, 16], uaR: [2, 0, -62] },
        { t: 1.04, ease: "out", hips: [-6, 0, 3], spine: [6, 0, 0], chest: [6, 0, 0], neck: [6, 0, 0], head: [6, 6, 0], uaL: [-44, -34, -26], faL: [0, -124, 0], haL: [0, -20, 0] },
        { t: 1.14, ease: "in", hips: [-6, 0, 3], spine: [6, 0, 0], chest: [8, 0, 0], neck: [8, 0, 0], head: [14, 6, 0], uaL: [-46, -34, -22], faL: [0, -128, 0], haL: [0, -20, 0] },
        { t: 1.28, hips: [-6, 0, 3], chest: [2, 0, 0], neck: [0, 0, 0], head: [-14, 4, -4], uaL: [-30, -20, -44], faL: [0, -96, 0] },
        { t: 1.6 }
      ] },

      /* Capacité passive : il toque sur son casque, l'air de dire « déjà actif » */
      special: { dur: 1.5, keys: [
        { t: 0 },
        { t: 0.35, ease: "out", head: [0, -8, 8], neck: [4, 0, 4], uaR: [-14, 0, 40], faR: [0, -20, 82], haR: [0, 0, 20] },
        { t: 0.47, head: [4, -8, 2], uaR: [-14, 0, 48], faR: [0, -20, 92], haR: [0, 0, 30] },
        { t: 0.60, head: [0, -8, 8], uaR: [-14, 0, 40], faR: [0, -20, 82], haR: [0, 0, 20] },
        { t: 0.72, head: [4, -8, 2], uaR: [-14, 0, 48], faR: [0, -20, 92], haR: [0, 0, 30] },
        { t: 1.05, head: [-10, 0, -6], ua: [-20, 0, -44], fa: [0, -70, 0], ha: [0, 0, 26], sh: [0, 0, 12] },
        { t: 1.5 }
      ] },

      hit: { dur: 0.6, keys: [
        { t: 0 },
        { t: 0.10, ease: "out", pos: [0, 0, -0.07], hips: [-10, 14, 0], spine: [-10, 6, 0], chest: [-10, 12, 0], neck: [12, -10, 0], head: [22, -24, 14], ua: [-24, 0, -20], fa: [0, -40, 0], thL: [-34, 0, 5], skL: [34, 0, 0], thR: [-6, 0, 5], skR: [34, 0, 0], ft: 8 },
        { t: 0.30, pos: [0, 0, -0.05], hips: [6, 6, 0], spine: [10, 0, 0], chest: [10, 0, 0], head: [-4, -6, -8], uaL: [-10, 0, 40], faL: [0, -20, 84], uaR: [-20, 0, -50], faR: [0, -60, 0], thL: [-30, 0, 5], skL: [46, 0, 0], thR: [-18, 0, 5], skR: [40, 0, 0] },
        { t: 0.6 }
      ] },

      /* Saccage : dernier haussement d'épaules, poing d'or au sol, puis la chute */
      defeat: { dur: 3.2, looseFeet: true, marks: { raise: 0.95, seed: 1.5 }, keys: [
        { t: 0 },
        { t: 0.28, ease: "out", hips: [-6, 12, 0], spine: [-6, 0, 0], chest: [-8, 0, 0], head: [16, -14, 12], ua: [-20, 0, -26], fa: [0, -40, 0], thL: [-26, 0, 5], skL: [34, 0, 0], thR: [-4, 0, 5], skR: [26, 0, 0] },
        { t: 0.62, hips: [-2, 0, -4], spine: [6, 0, 3], chest: [6, 0, 3], neck: [2, 0, 4], head: [-6, 0, 14], sh: [0, 0, 16], ua: [-20, 0, -48], fa: [0, -76, 0], ha: [0, 0, 30] },
        { t: 0.82, ease: "lin", hips: [-2, 0, -4], spine: [6, 0, 3], chest: [6, 0, 3], neck: [2, 0, 4], head: [-4, 0, 16], sh: [0, 0, 17], ua: [-20, 0, -48], fa: [0, -76, 0], ha: [0, 0, 32] },
        { t: 1.18, ease: "out", hips: [-8, -14, 0], spine: [-10, -6, 0], chest: [-14, -12, 0], neck: [-4, 8, 0], head: [-10, 8, 0], uaR: [-20, 0, 74], faR: [0, -20, 16], haR: [0, 0, 0], uaL: [-20, 0, -40], faL: [0, -30, 0], thL: [-20, 0, 5], skL: [26, 0, 0], thR: [8, 0, 5], skR: [10, 0, 0] },
        { t: 1.50, ease: "in", hips: [34, 10, 0], spine: [32, 6, 0], chest: [22, 14, 0], neck: [-30, -8, 0], head: [-28, -10, 0], uaR: [-58, 0, -76], faR: [0, -6, 0], uaL: [44, 0, -44], faL: [0, -30, 0], thL: [-100, 0, 14], skL: [104, 0, 0], thR: [-24, 0, 8], skR: [112, 0, 0], ftR: 40, ftL: -36 },
        { t: 2.05, ease: "lin", hips: [36, 10, 0], spine: [34, 6, 0], chest: [22, 14, 0], neck: [-28, -8, 0], head: [-22, -10, 0], uaR: [-58, 0, -78], faR: [0, -6, 0], uaL: [40, 0, -48], faL: [0, -30, 0], thL: [-102, 0, 14], skL: [106, 0, 0], thR: [-26, 0, 8], skR: [114, 0, 0], ftR: 40, ftL: -38 },
        { t: 2.50, ease: "in", hips: [10, 10, -60], spine: [10, 0, -6], chest: [8, 0, -4], neck: [4, 0, 4], head: [8, 0, 10], uaR: [-30, 0, 20], faR: [0, -30, 0], uaL: [-30, 0, -40], faL: [0, -40, 0], thL: [-50, 0, 0], skL: [70, 0, 0], thR: [-24, 0, 4], skR: [60, 0, 0], ft: 20 },
        { t: 2.85, ease: "in", hips: [0, 10, -86], spine: [6, 0, 0], chest: [6, 0, 0], neck: [2, 0, 2], head: [6, 0, 6], uaR: [-20, 0, 66], faR: [0, -24, 0], uaL: [-50, 0, -46], faL: [0, -30, 0], thL: [-46, 0, 0], skL: [64, 0, 0], thR: [-20, 0, 4], skR: [44, 0, 0], ft: 24 },
        { t: 3.2, hips: [0, 10, -87], spine: [6, 0, 0], chest: [6, 0, 0], neck: [2, 0, 2], head: [8, 0, 2], uaR: [-20, 0, 70], faR: [0, -24, 0], uaL: [-52, 0, -48], faL: [0, -30, 0], thL: [-48, 0, 0], skL: [66, 0, 0], thR: [-20, 0, 4], skR: [44, 0, 0], ft: 24 }
      ] },

      /* Petite danse : deux pas à gauche, deux à droite, poing d'or au ciel */
      victory: { dur: 3.2, loop: true, fn: function (u) {
        var s = sin(u * PI2 * 2), b = Math.abs(sin(u * PI2 * 4)), d = u < 0.5 ? 1 : -1, e = Math.min(1, 6 * Math.abs(sin(u * PI2))), up = e * (d > 0 ? 1 : 0), dn = e * (d < 0 ? 1 : 0);
        return {
          hips: [-2, 10 * s, 9 * s], pos: [0.05 * s, 0, 0], air: 0.03 * b, spine: [4, 0, -9 * s], chest: [4 + 4 * b, 8 * s, -6 * s], neck: [0, 0, 4 * s], head: [-10 + 10 * b, 0, 9 * s],
          uaR: [-10 * dn, -20 * dn, -56 + 130 * up], faR: [0, -30 - 50 * dn, 14 * up], uaL: [-30 * up, -20 * up, -60 + 24 * up], faL: [0, -40 - 50 * (up + dn), 0],
          thL: [-16 - 16 * b, 0, 7], thR: [-16 - 16 * b, 0, 7], skL: [28 + 26 * b, 0, 0], skR: [28 + 26 * b, 0, 0]
        };
      } }
    },

    attack: function (k, m, a) {
      if (a.cells > 1) {
        return { clip: "far", lunge: 0, marks: { throw: function () {
          k.slice(m, "handL", a.x, 0.85, a.z, 0.52, 0.80, function () { k.land(a); k.juice(a.x, 0.85, a.z, 18, 1); k.shake(0.04); k.stop(0.04); });
        }, bite: function () { var h = k.handPos(m, "handL"); k.juice(h.x, h.y, h.z, 7, 0.5); k.absorb(m); } } };
      }
      var L = max(0, a.dist - 0.68), x = a.x - a.dx * 0.22, z = a.z - a.dz * 0.22;
      return { clip: "attack", lunge: L, marks: {
        contact: function () {
          k.land(a); k.fist(x, 0.95, z, 0.46); k.juice(x, 0.9, z, 12, 0.9); k.stop(0.08); k.shake(0.09);
          if (k.draining(m)) k.sip(m, a.x, 0.9, a.z, 0.55);
        },
        absorb: function () { k.absorb(m); }
      } };
    },
    special: function () { return { clip: "special", marks: {} }; },
    legacy: function (k, m, type) {
      var x = m.tx, z = m.tz, name = { fire: "case en feu", heal: "case soin", speed: "case de vitesse", block: "case vide" }[type];
      m.lastGlow = 0;
      return { cine: { title: name ? "Saccage : " + name : "Saccage", color: "#ffc93a", at: 1.05, dur: 2.9 }, marks: {
        raise: function () { m.lastGlow = 1.2; },
        seed: function () { m.lastGlow = 0; k.reveal(m); k.burst(x, z, type); k.juice(x, 0.3, z, 16, 1.2); k.shake(0.18); k.stop(0.1); if (type === "block") m.sink = 1.5; }
      } };
    },
    aura: function (tok, m, a) { return a && a.kind === "attack" && a.wait && !a.wait.done && a.cells <= 1 ? 0.7 : 0; }
  });

  /* ------------------------------- JAY ---------------------------------
     Petit esprit des bois : un seul œil, immense et curieux, un corps de
     feuilles qui frissonne. Timide, il observe tout. De loin, l'œil tire ;
     de près, il pirouette dans ses feuilles. Son aura fait pousser un jardin. */

  function toddle(u) {
    var p = gait(u, 30, 58, 14, 4, 0, 0.03), a = u * PI2, c = cos(a), s = sin(a);
    p.hips = [2, -10 * c, 9 * s]; p.spine = [4, 5 * c, -8 * s]; p.chest = [3, 9 * c, -5 * s]; p.neck = [0, -3 * c, 3 * s]; p.head = [-4, -4 * c, 9 * s];
    p.uaL = [14 * c, 0, -44]; p.uaR = [-14 * c, 0, -44]; p.fa = [0, -30, 0]; p.faL = [0, -30, 0]; p.faR = [0, -30, 0]; p.ha = [0, 0, 26];
    return p;
  }
  function scamper(u) {                                 /* penché, bras au vent */
    var p = gait(u, 48, 86, 18, 26, 0, 0.07), c = cos(u * PI2), s = sin(u * PI2);
    p.uaL = [54, 0, -34 + 6 * s]; p.uaR = [54, 0, -34 - 6 * s]; p.faL = p.faR = [0, 8, 0]; p.ha = [0, 0, -12 + 10 * c]; p.head = [-24, -4 * c, 5 * s];
    return p;
  }

  LuxAnim.define("jay", {
    height: tall(1.40), eye: [0, 0.115, 0.14],
    speed: { walk: 1.6, run: 3.0 }, runFrom: 4,
    stride: { walk: 0.97, run: 1.29 },
    look: { rim: [0.2, 0.36, 0.14], heat: [0.45, 1.0, 0.2], glow: 0x9dff4a },
    solids: [
      { b: "foot", p: [0, -0.09, -0.09] }, { b: "toe", p: [0, -0.03, 0.08] }, { b: "shin", p: [0, 0, 0], r: 0.04 },
      { b: "hand", p: [0.05, 0, 0], r: 0.03 }, { b: "foreArm", p: [0.08, 0, 0], r: 0.04 },
      { b: "head", p: [0, 0.12, 0], r: 0.15 }, { b: "chest", p: [0, 0, 0], r: 0.09 }, { b: "hips", p: [0, 0, 0], r: 0.09 }
    ],
    cloth: [
      { b: "skirtFL", tip: [0.05, -0.15, 0.05], out: [0.25, 0, 1], legs: "L", push: lift(0.85, 12), k: 210, c: 9 },
      { b: "skirtFR", tip: [-0.05, -0.15, 0.05], out: [-0.25, 0, 1], legs: "R", push: lift(0.85, 12), k: 210, c: 9 },
      { b: "skirtL", tip: [0.07, -0.14, 0.01], legs: "L", push: lift(0.2, 18), k: 150, c: 7 },
      { b: "skirtR", tip: [-0.07, -0.14, 0.01], legs: "R", push: lift(0.2, 18), k: 150, c: 7 },
      { b: "skirtB", tip: [0, -0.17, -0.05], legs: "LR", push: function (th) { return max(0, th - 4) * 0.8; }, k: 150, c: 7 }
    ],
    stance: {
      hips: [2, 0, 0], spine: [3, 0, 0], chest: [3, 0, 0], neck: [0, 0, 0], head: [-4, 0, 0],
      sh: [0, 0, 0], ua: [-8, 0, -52], fa: [0, -34, 0], ha: [0, 0, 8], th: [-12, 0, 5], sk: [20, 0, 0], ft: 0
    },
    clips: {
      /* respire, penche la tête, suit une feuille du regard, s'ébroue */
      idle: { dur: 6, loop: true, fn: function (u) {
        var b = sin(u * PI2 * 3), s = sin(u * PI2), L = Math.pow(max(0, sin(u * PI2)), 3), R = Math.pow(max(0, -sin(u * PI2 + 0.5)), 3), sh = Math.pow(max(0, cos(u * PI2)), 30), z = sin(u * PI2 * 42) * sh;
        return {
          hips: [2, 0, 3 * s], pos: [0.012 * s, 0, 0], spine: [3 - b, 6 * L - 6 * R, -3 * s], chest: [3 - 2 * b, 8 * L - 8 * R + 6 * z, 0],
          neck: [0, 8 * L - 8 * R, 0], head: [-4 + 2 * b - 8 * R, 24 * L - 20 * R + 9 * z, 16 * L - 18 * R], sh: [0, 0, 3 * b],
          uaL: [-8 - 14 * R, 0, -52 + 3 * b + 8 * sh], uaR: [-8 - 14 * L, 0, -52 + 3 * b + 8 * sh], faL: [0, -34 - 46 * R - 4 * b, 0], faR: [0, -34 - 46 * L - 4 * b, 0], ha: [0, 0, 8 + 8 * b],
          th: [-12 - 2 * b, 0, 5], sk: [20 + 4 * b, 0, 0]
        };
      } },
      walk: { dur: 1, loop: true, fn: toddle },
      run: { dur: 0.52, loop: true, fn: scamper },

      /* Pirouette : tour complet, feuilles tranchantes */
      attack: { dur: 1.25, marks: { spin: 0.24, contact: 0.49 }, keys: [
        { t: 0 },
        { t: 0.24, ease: "out", root: -0.08, hips: [6, 62, 0], spine: [8, 16, 0], chest: [6, 20, 0], neck: [0, -30, 0], head: [-6, -52, 0],
          uaL: [30, 0, -30], uaR: [-50, -40, -34], faL: [0, -40, 0], faR: [0, -50, 0], th: [-40, 0, 6], sk: [62, 0, 0] },
        { t: 0.45, ease: "lin", root: 1, air: 0.10, hips: [6, -170, 0], spine: [4, -14, 0], chest: [2, -18, 0], neck: [0, 0, 0], head: [-4, 10, 0],
          ua: [0, 0, 6], fa: [0, -6, 0], ha: [0, 0, 0], thL: [-30, 0, 10], skL: [50, 0, 0], thR: [4, 0, 14], skR: [26, 0, 0] },
        { t: 0.66, ease: "out", root: 0.9, air: 0, hips: [8, -345, 0], spine: [6, -8, 0], chest: [4, -10, 0], head: [-6, 0, 0], ua: [0, 0, -4], fa: [0, -14, 0], th: [-34, 0, 9], sk: [52, 0, 0] },
        { t: 0.86, root: 0.35, hips: [4, -360, 6], spine: [6, 0, -4], chest: [4, 0, 0], head: [2, 6, 12], ua: [-10, 0, -26], fa: [0, -40, 0], th: [-22, 0, 7], sk: [36, 0, 0] },
        { t: 1.25, root: 0, hips: [2, -360, 0] }
      ] },

      /* Rayon : il se penche, l'œil enfle, recul au tir */
      far: { dur: 1.3, marks: { charge: 0.05, fire: 0.42 }, keys: [
        { t: 0 },
        { t: 0.30, ease: "out", hips: [-6, 0, 0], spine: [-10, 0, 0], chest: [-12, 0, 0], neck: [-6, 0, 0], head: [-10, 0, 0], ua: [36, 0, -30], fa: [0, -40, 0], ha: [0, 0, 20], thL: [-24, 0, 6], skL: [30, 0, 0], thR: [4, 0, 6], skR: [16, 0, 0] },
        { t: 0.44, ease: "in", root: 0, pos: [0, 0, 0.05], hips: [12, 0, 0], spine: [14, 0, 0], chest: [10, 0, 0], neck: [-14, 0, 0], head: [-18, 0, 0], ua: [54, 0, -16], fa: [0, -10, 0], ha: [0, 0, -14], thL: [-40, 0, 6], skL: [38, 0, 0], thR: [18, 0, 6], skR: [20, 0, 0], ftR: 22 },
        { t: 0.74, ease: "lin", pos: [0, 0, 0.02], hips: [10, 0, 0], spine: [12, 0, 0], chest: [8, 0, 0], neck: [-12, 0, 0], head: [-15, 0, 0], ua: [50, 0, -18], fa: [0, -12, 0], ha: [0, 0, -10], thL: [-38, 0, 6], skL: [36, 0, 0], thR: [16, 0, 6], skR: [20, 0, 0], ftR: 20 },
        { t: 0.94, hips: [-2, 0, 0], spine: [0, 0, 0], chest: [-2, 0, 0], neck: [0, 0, 0], head: [4, 10, 12], ua: [-6, 0, -46], fa: [0, -44, 0] },
        { t: 1.3 }
      ] },

      /* Aura : il recueille la sève, la confie au sol, et tout fleurit */
      special: { dur: 3.3, marks: { gather: 0.35, plant: 1.12, bloom: 1.72 }, keys: [
        { t: 0 },
        { t: 0.40, ease: "out", hips: [-4, 0, 0], spine: [-4, 0, 0], chest: [-6, 0, 0], neck: [6, 0, 0], head: [14, 0, 8], ua: [-34, -38, -46], fa: [0, -78, 0], ha: [0, -10, 30] },
        { t: 0.80, ease: "io", hips: [-6, 0, 0], spine: [-6, 0, 0], chest: [-8, 0, 0], neck: [-4, 0, 0], head: [-14, 0, -4], ua: [-50, -34, 14], fa: [0, -40, 0], ha: [0, 0, 30], th: [-6, 0, 6], sk: [10, 0, 0] },
        { t: 1.12, ease: "in", hips: [34, 0, 0], spine: [26, 0, 0], chest: [16, 0, 0], neck: [-22, 0, 0], head: [-30, 0, 0], ua: [-64, -14, -66], fa: [0, -6, 0], ha: [0, 0, 30], th: [-92, 0, 16], sk: [112, 0, 0], ft: 10 },
        { t: 1.50, ease: "lin", hips: [36, 0, 0], spine: [27, 0, 0], chest: [17, 0, 0], neck: [-20, 0, 0], head: [-24, 0, 6], ua: [-66, -14, -68], fa: [0, -6, 0], ha: [0, 0, 34], th: [-96, 0, 17], sk: [118, 0, 0], ft: 12 },
        { t: 1.78, ease: "out", air: 0.16, hips: [-8, 0, 0], spine: [-10, 0, 0], chest: [-14, 0, 0], neck: [-4, 0, 0], head: [-14, 0, 0], ua: [0, 14, 40], fa: [0, -8, 14], ha: [0, 0, 16], th: [-14, 0, 14], sk: [30, 0, 0] },
        { t: 2.02, ease: "in", air: 0, hips: [0, 0, 0], spine: [-4, 0, 0], chest: [-10, 0, 0], neck: [-2, 0, 0], head: [-10, 0, 0], ua: [0, 14, 30], fa: [0, -14, 14], ha: [0, 0, 10], th: [-34, 0, 12], sk: [52, 0, 0] },
        { t: 2.35, hips: [-2, 0, 4], spine: [-4, 6, -4], chest: [-10, 8, 0], head: [-6, 16, 12], ua: [-6, 8, 18], fa: [0, -26, 14], ha: [0, 0, 18], th: [-14, 0, 8], sk: [22, 0, 0] },
        { t: 2.80, hips: [-2, 0, -4], spine: [-2, -6, 4], chest: [-6, -8, 0], head: [-2, -16, -12], ua: [-8, 0, 2], fa: [0, -34, 10], ha: [0, 0, 22], th: [-12, 0, 7], sk: [20, 0, 0] },
        { t: 3.3 }
      ] },

      /* touché : il se cache l'œil */
      hit: { dur: 0.7, keys: [
        { t: 0 },
        { t: 0.10, ease: "out", pos: [0, 0, -0.08], hips: [-14, 10, 0], spine: [-10, 0, 0], chest: [-12, 8, 0], neck: [6, 0, 0], head: [18, -14, 12], ua: [-20, 0, 6], fa: [0, -30, 0], ha: [0, 0, 30], thL: [-36, 0, 6], skL: [36, 0, 0], thR: [-8, 0, 6], skR: [30, 0, 0] },
        { t: 0.32, pos: [0, 0, -0.06], hips: [8, 0, 0], spine: [12, 0, 0], chest: [12, 0, 0], neck: [8, 0, 0], head: [14, 0, -6], ua: [-52, -44, -2], fa: [0, -92, 0], ha: [0, -14, 10], th: [-40, 0, 6], sk: [60, 0, 0] },
        { t: 0.7 }
      ] },

      /* il fane : tremble, tombe à genoux, puis s'effeuille */
      defeat: { dur: 2.3, looseFeet: true, marks: { wilt: 0.65, fall: 1.5 }, keys: [
        { t: 0 },
        { t: 0.22, ease: "out", hips: [-12, 14, 0], spine: [-8, 0, 0], chest: [-10, 0, 0], head: [20, -14, 14], ua: [-20, 0, -10], fa: [0, -30, 0], thL: [-26, 0, 5], skL: [34, 0, 0], thR: [-4, 0, 5], skR: [26, 0, 0] },
        { t: 0.65, ease: "in", hips: [10, 0, 0], spine: [16, 0, 0], chest: [16, 0, 0], neck: [10, 0, 0], head: [18, 0, 8], ua: [-10, 0, -72], fa: [0, -16, 0], ha: [0, 0, -30], th: [-24, 0, 8], sk: [112, 0, 0], ft: 40 },
        { t: 1.05, ease: "io", hips: [4, 0, 0], spine: [6, 0, 0], chest: [0, 0, 0], neck: [-6, 0, 0], head: [-22, 8, 14], uaL: [-60, -10, 0], faL: [0, -20, 0], haL: [0, 0, 20], uaR: [-10, 0, -70], faR: [0, -16, 0], th: [-22, 0, 8], sk: [112, 0, 0], ft: 40 },
        { t: 1.5, ease: "in", hips: [84, 0, 6], spine: [6, 0, 0], chest: [2, 0, 0], neck: [-6, 0, 0], head: [-14, 34, 4], uaL: [-120, 0, 20], faL: [0, -12, 0], uaR: [30, 0, -40], faR: [0, -20, 0], th: [-4, 0, 6], sk: [24, 0, 0], ft: 40 },
        { t: 1.66, ease: "out", hips: [80, 0, 6], spine: [4, 0, 0], chest: [0, 0, 0], neck: [-8, 0, 0], head: [-18, 36, 4], uaL: [-124, 0, 22], faL: [0, -12, 0], uaR: [30, 0, -36], faR: [0, -20, 0], th: [-2, 0, 6], sk: [28, 0, 0], ft: 40 },
        { t: 2.3, hips: [86, 0, 6], spine: [4, 0, 0], chest: [0, 0, 0], neck: [-4, 0, 0], head: [-6, 38, 4], uaL: [-118, 0, 14], faL: [0, -10, 0], uaR: [26, 0, -44], faR: [0, -16, 0], th: [-2, 0, 6], sk: [10, 0, 0], ft: 46 }
      ] },

      /* joie : sautille en agitant les bras, comme un arbuste au vent */
      victory: { dur: 2.4, loop: true, fn: function (u) {
        var a = u * PI2, j = Math.abs(sin(a * 2)), d = 1 - j, s = sin(a * 2), w = sin(a * 6), y = u < 0.5 ? 0 : -360 * (1 - cos((u - 0.5) * PI2)) / 2;
        return {
          hips: [-2 + 6 * d, y, 7 * s], air: 0.16 * j, spine: [-2, 0, -7 * s], chest: [-6, 0, 0], neck: [0, 0, 0], head: [-10, 0, 12 * s],
          uaL: [0, 0, 50 + 16 * w], uaR: [0, 0, 50 - 16 * w], fa: [0, -10, 16], ha: [0, 0, 20 * w],
          th: [-14 - 26 * d, 0, 10], sk: [26 + 34 * d, 0, 0], ft: 24 * j
        };
      } }
    },

    attack: function (k, m, a) {
      if (a.cells > 1) {
        return { clip: "far", lunge: 0, marks: {
          charge: function () { k.eye(m, 0.95, 0.62); },
          fire: function () { k.ray(m, a.x, 0.85, a.z, 0.42, function () { k.land(a); k.sparks(a.x, 0.85, a.z, 0xc58bff, 14, 1.2, 1.6, 0.5, 0.045); k.leaves(a.x, 0.8, a.z, 7, 0.9, 0.7); k.stop(0.05); k.shake(0.05); }); }
        } };
      }
      return { clip: "attack", lunge: max(0, a.dist - 0.66), marks: {
        spin: function () { k.whirl(m, 34, 0.7, 0.6, 0.4, 1.1, 0.15); },
        contact: function () { k.land(a); k.leaves(a.x, 0.85, a.z, 18, 1.4, 0.9, 0.12); k.ring(a.x - a.dx * 0.2, 0.85, a.z - a.dz * 0.2, 0xd8ff7a, 0.8, 0.3, 0.03); k.stop(0.06); k.shake(0.06); }
      } };
    },
    special: function (k, m, a) {
      var x = m.g.position.x, z = m.g.position.z;
      return { clip: "special", cine: { title: "Aura de soin", color: "#9dff4a", at: 1.5 }, marks: {
        gather: function () { a.glow = 0.7; k.whirl(m, 16, 0.6, 0.85, 0.2, 1.4); k.eye(m, 1.0, 0.4); },
        plant: function () { a.glow = 1; k.dust(x, z, 5, 0.3); k.ring(x, 0.14, z, 0xb8ff5a, 1.2, 0.45, 0.04); k.shake(0.05); },
        bloom: function () { a.lit = true; a.glow = 0.5; k.bloom(x, z); k.shake(0.07); }
      } };
    },
    defeat: function (k, m) {
      return { marks: {
        wilt: function () { k.leaves(m.tx, 0.8, m.tz, 10, 0.6, 1.3); },
        fall: function () { k.leaves(m.tx, 0.4, m.tz, 26, 1.3, 1.6); k.dust(m.tx, m.tz, 5, 0.3); }
      } };
    },
    aura: function (tok, m, a) { return a && a.kind === "special" ? a.glow || 0 : m.pulseUntil > performance.now() ? 0.6 : 0; }
  });

  /* ------------------------------- A.D. --------------------------------
     Infirmière au sourire inaltérable, vive et un rien espiègle. Seringue
     rose pour les ennemis, sérum vert pour les amis. */

  var ROSE = 0xff3d6e, SERUM = 0x2fe06a;
  function perky(u) {                                  /* pas guilleret, bras qui balancent */
    var p = gait(u, 30, 52, 8, -2, 0, 0.025), a = u * PI2, c = cos(a), s = sin(a);
    p.hips = [-2, -10 * c, 6 * s]; p.spine = [0, 5 * c, -5 * s]; p.chest = [-3, 10 * c, -3 * s]; p.neck = [2, -4 * c, 0]; p.head = [0, -4 * c, 6 * s];
    p.uaL = [30 * c, 0, -62]; p.uaR = [-30 * c, 0, -62]; p.faL = [0, -26 - 20 * max(0, -c), 0]; p.faR = [0, -26 - 20 * max(0, c), 0]; p.ha = [0, 0, 18];
    return p;
  }
  function dash(u) {
    var p = gait(u, 46, 84, 16, 16, 0, 0.06), c = cos(u * PI2), s = sin(u * PI2);
    p.uaL = [44 * c, 0, -52]; p.uaR = [-44 * c, 0, -52]; p.faL = [0, -86, 0]; p.faR = [0, -86, 0]; p.ha = [0, 0, 6]; p.head = [-12, -4 * c, 5 * s];
    return p;
  }

  LuxAnim.define("ad", {
    height: tall(1.78), aimed: true,
    speed: { walk: 1.7, run: 3.1 }, runFrom: 4,
    stride: { walk: 1.33, run: 1.72 },
    look: { rim: [0.26, 0.26, 0.24], heat: [0.15, 0.9, 0.35], glow: 0x4dff8c },
    solids: [
      { b: "foot", p: [0, -0.105, -0.055] }, { b: "toe", p: [0, -0.03, 0.06] }, { b: "shin", p: [0, 0, 0], r: 0.04 },
      { b: "hand", p: [0.05, 0, 0], r: 0.02 }, { b: "foreArm", p: [0.06, 0, 0], r: 0.045 },
      { b: "head", p: [0, 0.1, 0], r: 0.1 }, { b: "chest", p: [0, 0, 0], r: 0.06 }, { b: "hips", p: [0, 0, 0], r: 0.09 }
    ],
    cloth: [
      { b: "skirtFL", tip: [0.04, -0.12, 0.02], out: [0.25, 0, 1], legs: "L", push: lift(0.95, 12), k: 230, c: 13 },
      { b: "skirtFR", tip: [-0.04, -0.12, 0.02], out: [-0.25, 0, 1], legs: "R", push: lift(0.95, 12), k: 230, c: 13 },
      { b: "skirtL", tip: [0.04, -0.1, 0], legs: "L", push: lift(0.2, 18), k: 170, c: 10 },
      { b: "skirtR", tip: [-0.04, -0.1, 0], legs: "R", push: lift(0.2, 18), k: 170, c: 10 },
      { b: "skirtB", tip: [0, -0.1, -0.04], legs: "LR", push: function (th) { return max(0, th - 4) * 0.9; }, k: 170, c: 10 }
    ],
    stance: {
      hips: [-2, 0, 0], spine: [1, 0, 0], chest: [-2, 0, 0], neck: [2, 0, 0], head: [0, 0, 0],
      sh: [0, 0, 0], ua: [-4, 0, -66], fa: [0, -26, 0], ha: [0, 0, 12], thL: [-7, 0, 1], thR: [-7, 0, 1], sk: [11, 0, 0], ft: 0
    },
    clips: {
      /* se balance d'un pied sur l'autre, rajuste sa coiffe, fait coucou */
      idle: { dur: 6, loop: true, fn: function (u) {
        var b = sin(u * PI2 * 3), s = sin(u * PI2), H = Math.pow(max(0, sin(u * PI2 - 0.3)), 5), W = Math.pow(max(0, -sin(u * PI2 - 0.1)), 5), w = sin(u * PI2 * 18);
        return {
          hips: [-2, 0, 4 * s], pos: [0.016 * s, 0, 0], spine: [1 - b, 0, -4 * s], chest: [-2 - 2 * b, 4 * s, -2 * s], neck: [2, 0, 2 * s], head: [b - 4 * H, 6 * s, 7 * s - 6 * W], sh: [0, 0, 2 * b],
          uaL: [-4 - 26 * H, 0, -66 + 100 * H + 2 * b], faL: [0, -26 - 30 * H, 86 * H], haL: [0, 0, 12],
          uaR: [-4 - 40 * W, -10 * W, -66 + 62 * W + 2 * b], faR: [0, -26 - 24 * W, 72 * W + 10 * w * W], haR: [0, 0, 12 + 22 * w * W],
          thL: [-7 - 2 * s, 0, 1], thR: [-7 + 2 * s, 0, 1], skL: [11 + 5 * s + b, 0, 0], skR: [11 - 5 * s + b, 0, 0]
        };
      } },
      walk: { dur: 1, loop: true, fn: perky },
      run: { dur: 0.54, loop: true, fn: dash },

      /* Piqûre : grande fente, bras tendu */
      attack: { dur: 1.2, marks: { draw: 0.04, contact: 0.49, away: 0.86 }, keys: [
        { t: 0 },
        { t: 0.28, ease: "out", root: -0.1, hips: [2, -34, 0], spine: [2, -12, 0], chest: [0, -26, 0], neck: [0, 26, 0], head: [-4, 34, 8],
          uaR: [46, 0, -46], faR: [0, -112, 0], haR: [0, 0, 0], uaL: [-40, -30, -30], faL: [0, -30, 0], thL: [-30, 0, 4], skL: [44, 0, 0], thR: [-14, 0, 6], skR: [46, 0, 0] },
        { t: 0.49, ease: "in", root: 1, hips: [14, 28, 0], spine: [10, 12, 0], chest: [6, 26, 0], neck: [-8, -26, 0], head: [-10, -30, 0],
          uaR: [0, -74, -6], faR: [0, -6, 0], haR: [0, 0, 0], uaL: [44, 0, -40], faL: [0, -20, 0], thL: [-62, 0, 4], skL: [60, 0, 0], thR: [30, 0, 6], skR: [16, 0, 0], ftR: 32 },
        { t: 0.70, ease: "lin", root: 1, hips: [15, 30, 0], spine: [10, 12, 0], chest: [6, 28, 0], neck: [-8, -26, 0], head: [-8, -30, 6],
          uaR: [0, -74, -6], faR: [0, -10, 0], haR: [0, 0, 0], uaL: [46, 0, -40], faL: [0, -24, 0], thL: [-64, 0, 4], skL: [63, 0, 0], thR: [30, 0, 6], skR: [18, 0, 0], ftR: 33 },
        { t: 0.96, root: 0.1, hips: [-4, 0, 4], chest: [-4, 0, 0], head: [2, 0, 10], ua: [-14, 0, -54], fa: [0, -60, 0] },
        { t: 1.2, root: 0 }
      ] },

      /* Fléchette : dégaine à la hanche, vise, lance */
      far: { dur: 1.2, marks: { draw: 0.10, throw: 0.38 }, keys: [
        { t: 0 },
        { t: 0.10, ease: "out", hips: [2, -8, 0], chest: [4, -10, 0], head: [6, 10, -6], uaR: [6, 0, -74], faR: [0, -50, 0] },
        { t: 0.27, ease: "out", hips: [-2, -32, 0], spine: [-2, -12, 0], chest: [-4, -28, 0], neck: [0, 32, 0], head: [-4, 36, 6],
          uaR: [12, 34, -2], faR: [0, -108, 0], haR: [0, 0, 0], uaL: [-10, -60, -4], faL: [0, -10, 0], thL: [-30, 0, 4], skL: [24, 0, 0], thR: [-2, 0, 6], skR: [26, 0, 0] },
        { t: 0.38, ease: "in", hips: [8, 20, 0], spine: [8, 10, 0], chest: [6, 26, 0], neck: [-4, -24, 0], head: [-8, -26, 0],
          uaR: [0, -66, 4], faR: [0, -6, 0], haR: [0, 0, 10], uaL: [30, 0, -46], faL: [0, -40, 0], thL: [-38, 0, 4], skL: [38, 0, 0], thR: [16, 0, 6], skR: [16, 0, 0], ftR: 24 },
        { t: 0.56, ease: "out", hips: [10, 26, 0], spine: [8, 12, 0], chest: [6, 30, 0], neck: [-4, -28, 0], head: [-8, -30, 6],
          uaR: [0, -96, -8], faR: [0, -30, 0], uaL: [30, 0, -46], faL: [0, -40, 0], thL: [-40, 0, 4], skL: [42, 0, 0], thR: [16, 0, 6], skR: [20, 0, 0], ftR: 26 },
        { t: 0.86, hips: [-3, 0, 5], chest: [-4, 0, 0], head: [0, 0, 12], uaR: [-20, 0, -40], faR: [0, -90, 0], uaL: [-6, 0, -58], faL: [0, -60, 0] },
        { t: 1.2 }
      ] },

      /* attend le choix du patient : seringue levée, petites pichenettes */
      cast: { dur: 1.6, loop: true, fn: function (u) {
        var s = sin(u * PI2), f = Math.pow(max(0, sin(u * PI2 * 2)), 8);
        return { hips: [-3, -8, 3 * s], spine: [0, 0, -3 * s], chest: [-3, -6, 0], neck: [2, 6, 0], head: [-8, -8, 6 + 3 * s],
          uaR: [-30, -30, -10], faR: [0, -40, 62], haR: [0, 0, 6], uaL: [-34, -44, -20], faL: [0, -74 - 12 * f, 34], haL: [0, -20 * f, 10], thL: [-8, 0, 2], thR: [-6, 0, 3], skL: [14 + 3 * s, 0, 0], skR: [10 - 3 * s, 0, 0] };
      } },

      /* Soin : seringue géante, pichenette, on vise, on pousse ! */
      special: { dur: 3.4, marks: { draw: 0.18, grow: 0.62, flick: 1.12, aim: 1.36, push: 1.72, away: 2.55 }, keys: [
        { t: 0 },
        { t: 0.20, ease: "out", hips: [4, -10, 0], chest: [6, -10, 0], head: [8, 8, -8], uaR: [6, 0, -74], faR: [0, -50, 0], th: [-16, 0, 3], sk: [26, 0, 0] },
        { t: 0.66, ease: "out", air: 0.10, hips: [-6, -12, 0], spine: [-6, 0, 0], chest: [-8, -6, 0], neck: [-4, 6, 0], head: [-12, 6, 6], uaR: [-24, 0, 34], faR: [0, -30, 40], haR: [0, 0, 0], uaL: [-10, 10, -14], faL: [0, -20, 0], thL: [-46, 0, 2], skL: [84, 0, 0], thR: [2, 0, 4], skR: [12, 0, 0] },
        { t: 0.90, ease: "in", air: 0, hips: [-2, -10, 3], chest: [-3, -8, 0], neck: [2, 6, 0], head: [-8, -6, 8], uaR: [-24, -24, -34], faR: [0, -40, 66], haR: [0, 0, 6], uaL: [-34, -50, -20], faL: [0, -84, 20], th: [-14, 0, 3], sk: [24, 0, 0] },
        { t: 1.06, hips: [-2, -10, 3], chest: [-3, -8, 0], head: [-8, -10, 10], uaR: [-24, -24, -34], faR: [0, -40, 66], haR: [0, 0, 6], uaL: [-34, -50, -20], faL: [0, -78, 20], haL: [0, 30, 10] },
        { t: 1.12, ease: "in", hips: [-2, -10, 3], chest: [-3, -8, 0], head: [-8, -10, 10], uaR: [-24, -24, -32], faR: [0, -40, 66], haR: [0, 0, 8], uaL: [-34, -50, -18], faL: [0, -98, 22], haL: [0, -30, 10] },
        { t: 1.46, ease: "io", hips: [2, -26, 0], spine: [2, -8, 0], chest: [2, -20, 0], neck: [-2, 24, 0], head: [-4, 26, 10], uaR: [16, -18, -44], faR: [0, -80, 0], haR: [0, 0, 0], uaL: [-6, -72, -18], faL: [0, -42, 0], thL: [-32, 0, 4], skL: [34, 0, 0], thR: [4, 0, 6], skR: [20, 0, 0] },
        { t: 1.66, ease: "out", hips: [0, -32, 0], spine: [0, -10, 0], chest: [0, -24, 0], neck: [-2, 28, 0], head: [-4, 32, 12], uaR: [26, -14, -44], faR: [0, -86, 0], haR: [0, 0, 0], uaL: [-6, -72, -18], faL: [0, -56, 0], thL: [-30, 0, 4], skL: [38, 0, 0], thR: [0, 0, 6], skR: [30, 0, 0] },
        { t: 1.76, ease: "in", hips: [8, -14, 0], spine: [6, -4, 0], chest: [4, -8, 0], neck: [-6, 14, 0], head: [-10, 14, 0], uaR: [-4, -46, -30], faR: [0, -44, 0], haR: [0, 0, 0], uaL: [-10, -80, -10], faL: [0, -30, 0], thL: [-44, 0, 4], skL: [44, 0, 0], thR: [16, 0, 6], skR: [16, 0, 0], ftR: 22 },
        { t: 2.0, ease: "out", pos: [0, 0, -0.03], hips: [-4, -14, 0], spine: [-4, -4, 0], chest: [-8, -8, 0], neck: [-2, 14, 0], head: [-6, 14, 8], uaR: [-12, -40, -14], faR: [0, -56, 0], haR: [0, 0, 0], uaL: [-14, -74, 0], faL: [0, -40, 0], thL: [-26, 0, 4], skL: [26, 0, 0], thR: [4, 0, 6], skR: [16, 0, 0] },
        { t: 2.45, hips: [-2, -8, 0], chest: [-4, -4, 0], head: [-4, 8, 10], uaR: [-14, -36, -20], faR: [0, -56, 0], uaL: [-10, -50, -20], faL: [0, -60, 0] },
        { t: 2.80, ease: "out", air: 0, hips: [-3, 0, 6], spine: [0, 0, -4], chest: [-6, 0, 0], head: [-4, 0, 14], uaR: [-24, 0, 24], faR: [0, -30, 62], haR: [0, 0, 14], uaL: [-4, 0, -40], faL: [0, -96, 0], thL: [-10, 0, 2], skL: [16, 0, 0], thR: [-30, 0, 0], skR: [66, 0, 0] },
        { t: 3.02, hips: [-3, 0, 6], spine: [0, 0, -4], chest: [-6, 0, 0], head: [-4, 0, 16], uaR: [-24, 0, 26], faR: [0, -30, 66], haR: [0, 0, 22], uaL: [-4, 0, -40], faL: [0, -96, 0], thL: [-10, 0, 2], skL: [16, 0, 0], thR: [-30, 0, 0], skR: [66, 0, 0] },
        { t: 3.4 }
      ] },

      hit: { dur: 0.6, keys: [
        { t: 0 },
        { t: 0.10, ease: "out", pos: [0, 0, -0.07], hips: [-12, 12, 0], spine: [-8, 0, 0], chest: [-12, 10, 0], neck: [8, -8, 0], head: [20, -18, 12], ua: [-20, 0, -8], fa: [0, -36, 0], ha: [0, 0, 30], thL: [-34, 0, 3], skL: [36, 0, 0], thR: [-6, 0, 4], skR: [28, 0, 0] },
        { t: 0.30, pos: [0, 0, -0.05], hips: [10, 0, 0], spine: [10, 0, 0], chest: [10, 0, 0], head: [6, 0, -8], ua: [-34, -30, -48], fa: [0, -96, 0], th: [-28, 0, 1], sk: [46, 0, 0] },
        { t: 0.6 }
      ] },

      /* vacille, tente un dernier signe, s'assoit puis s'allonge sur le côté */
      defeat: { dur: 2.3, looseFeet: true, keys: [
        { t: 0 },
        { t: 0.24, ease: "out", hips: [-12, 14, 0], spine: [-8, 0, 0], chest: [-10, 0, 0], head: [20, -14, 14], ua: [-20, 0, -14], fa: [0, -34, 0], thL: [-30, 0, 4], skL: [36, 0, 0], thR: [-4, 0, 4], skR: [28, 0, 0] },
        { t: 0.62, hips: [6, -10, 6], spine: [8, 0, -6], chest: [8, 0, 0], neck: [4, 0, 0], head: [4, 6, -14], uaR: [-50, -10, -6], faR: [0, -60, 40], haR: [0, 0, 20], uaL: [-10, 0, -70], faL: [0, -30, 0], th: [-30, 0, 2], sk: [50, 0, 0] },
        { t: 1.10, ease: "in", hips: [14, 0, 0], spine: [14, 0, 0], chest: [12, 0, 0], neck: [6, 0, 0], head: [16, 0, 8], ua: [-14, 0, -72], fa: [0, -20, 0], th: [-26, 0, 6], sk: [116, 0, 0], ft: 40 },
        { t: 1.60, ease: "in", hips: [0, 10, -82], spine: [10, 0, 0], chest: [10, 0, 0], neck: [6, 0, 0], head: [10, 0, 10], uaR: [-36, 0, -60], faR: [0, -30, 0], uaL: [-50, 0, -40], faL: [0, -50, 0], thL: [-60, 0, 0], skL: [84, 0, 0], thR: [-36, 0, 2], skR: [70, 0, 0], ft: 30 },
        { t: 1.76, ease: "out", hips: [0, 10, -79], spine: [8, 0, 2], chest: [8, 0, 2], neck: [4, 0, 0], head: [6, 0, 4], uaR: [-36, 0, -56], faR: [0, -30, 0], uaL: [-50, 0, -36], faL: [0, -50, 0], thL: [-60, 0, 0], skL: [84, 0, 0], thR: [-34, 0, 2], skR: [68, 0, 0], ft: 30 },
        { t: 2.3, hips: [0, 10, -86], spine: [10, 0, 0], chest: [10, 0, 0], neck: [6, 0, 2], head: [12, 0, 10], uaR: [-38, 0, -70], faR: [0, -34, 0], uaL: [-54, 0, -46], faL: [0, -46, 0], thL: [-58, 0, 0], skL: [80, 0, 0], thR: [-34, 0, 2], skR: [66, 0, 0], ft: 32 }
      ] },

      /* deux petits bonds, un tour, un salut */
      victory: { dur: 3, loop: true, fn: function (u) {
        var a = u * PI2, j = Math.abs(sin(a * 2)), d = 1 - j, s = sin(a * 2), T = u < 0.5 ? 0 : (1 - cos((u - 0.5) * PI2)) / 2, w = sin(a * 9);
        return {
          hips: [-2 + 4 * d, 360 * T, 5 * s], air: 0.13 * j, spine: [0, 0, -5 * s], chest: [-6, 0, 0], head: [-6, 0, 9 * s],
          uaR: [-10, 0, 58 + 6 * w], faR: [0, -10, 24 + 12 * w], haR: [0, 0, 14 * w], uaL: [-30, -20, -44 + 60 * T], faL: [0, -96 + 60 * T, 0],
          thL: [-10 - 24 * d - 34 * max(0, s), 0, 2], thR: [-10 - 24 * d - 34 * max(0, -s), 0, 2], skL: [20 + 34 * d + 56 * max(0, s), 0, 0], skR: [20 + 34 * d + 56 * max(0, -s), 0, 0], ft: 20 * j
        };
      } }
    },

    attack: function (k, m, a) {
      if (a.cells > 1) {
        return { clip: "far", lunge: 0, marks: {
          draw: function () { a.hold = { size: 1.05, dir: "fwd", color: ROSE }; },
          throw: function () {
            a.hold = null; if (m.prop) m.prop.userData.s = 0;
            k.dart(m, a.x, 0.88, a.z, function () { k.land(a); k.sparks(a.x - a.dx * 0.2, 0.88, a.z - a.dz * 0.2, ROSE, 10, 0.9, 1.3, 0.4, 0.04); k.stop(0.04); k.shake(0.035); });
          }
        } };
      }
      return { clip: "attack", lunge: max(0, a.dist - 0.88), marks: {
        draw: function () { a.hold = { size: 1.35, dir: "fwd", color: ROSE }; },
        contact: function () {
          var x = a.x - a.dx * 0.2, z = a.z - a.dz * 0.2;
          a.hold.push = 1; k.land(a); k.ring(x, 0.88, z, ROSE, 0.6, 0.28, 0.03); k.sparks(x, 0.88, z, ROSE, 14, 1.1, 1.5, 0.45, 0.045); k.stop(0.07); k.shake(0.06);
        },
        away: function () { a.hold = null; }
      } };
    },
    special: function (k, m, a) {
      var self = a.dist < 0.01;
      a.gentle = true;
      return { clip: "special", cine: { title: "Soin", color: "#4dff8c", at: 1.4, pan: self ? 0 : 1.8 }, marks: {
        draw: function () { a.hold = { size: 1.1, dir: "up", color: SERUM }; },
        grow: function () { a.hold.size = 1.65; k.ring(a.px, 0.14, a.pz, SERUM, 1.2, 0.5, 0.035); var h = k.handPos(m, "handR"); k.sparks(h.x, h.y + 0.2, h.z, 0x9dffc0, 12, 0.9, 1.0, 0.5, 0.035); },
        flick: function () { k.squirt(m, SERUM, 12); },
        aim: function () { a.hold.dir = self ? "up" : "fwd"; a.hold.size = 2.3; },
        push: function () {
          a.hold.push = 1; k.shake(0.05);
          k.serum(m, a.x, 0.8, a.z, self ? 0.6 : 0.5, function () { var ok = a.wait.healed; k.land(a); k.mend(a.x, a.z, ok); });
        },
        away: function () { a.hold = null; }
      } };
    },
    aura: function (tok, m, a) { return a && a.kind === "special" ? (a.hold ? 0.3 : 0) : m.charging ? 0.25 : 0; },
    tick: function (k, m, a, aura, now) {
      k.hold(m, a ? a.hold || null : m.charging ? { size: 1.3, dir: "up", color: SERUM } : null, now);
      if (m.charging && !a && now - (m.emberAt || 0) > 800 && !k.busy()) { m.emberAt = now; k.squirt(m, SERUM, 4); }
    }
  });

  /* ------------------------------ CAZOU --------------------------------
     Marionnettiste de l'ombre. Ne touche jamais terre, ne se presse jamais :
     ses doigts travaillent sans cesse. Tombe comme un pantin sans fils. */

  var VIOLET = 0x9a4dff;
  function hover(u, lean, back, air) {                 /* glisse, manteau et jambes à la traîne */
    var s = sin(u * PI2), c = cos(u * PI2);
    return {
      hips: [lean * 0.5, 3 * c, 3 * s], air: air + 0.02 * s, spine: [lean * 0.3, 0, -2 * s], chest: [lean * 0.25, 4 * c, 0], neck: [-lean * 0.4, 0, 0], head: [-lean * 0.5, -3 * c, 2 * s],
      uaL: [back + 4 * s, 0, -58], uaR: [back - 4 * s, 0, -58], fa: [0, -20, 0], ha: [0, 0, 10 + 10 * c],
      thL: [-lean * 0.7 - 10 + 4 * s, 0, 2], thR: [lean * 0.15 + 4 - 4 * s, 0, 2], skL: [lean * 0.7 + 26, 0, 0], skR: [lean * 0.5 + 22, 0, 0], ft: 34
    };
  }

  LuxAnim.define("cazou", {
    height: tall(1.50), aimed: true, carries: true, glide: true,
    speed: { walk: 1.7, run: 3.0 }, runFrom: 4,
    stride: { walk: 1.44, run: 1.98 },
    look: { rim: [0.5, 0.36, 0.85], heat: [0.55, 0.15, 1.0], glow: 0xa855ff },
    solids: [
      { b: "foot", p: [0, -0.095, -0.05] }, { b: "toe", p: [0, -0.03, 0.065] }, { b: "shin", p: [0, 0, 0], r: 0.07 },
      { b: "hand", p: [0.05, 0, 0], r: 0.02 }, { b: "foreArm", p: [0.03, 0, 0], r: 0.045 },
      { b: "head", p: [0, 0.1, 0], r: 0.1 }, { b: "chest", p: [0, 0, 0], r: 0.09 }, { b: "hips", p: [0, 0, 0], r: 0.1 }
    ],
    cloth: [
      { b: "skirtFL", tip: [0.02, -0.14, 0.015], out: [0.2, 0, 1], legs: "L", push: lift(0.95, 10), k: 200, c: 11 },
      { b: "skirtFR", tip: [-0.02, -0.14, 0.015], out: [-0.2, 0, 1], legs: "R", push: lift(0.95, 10), k: 200, c: 11 },
      { b: "skirtL", tip: [0.04, -0.13, -0.02], legs: "L", push: lift(0.25, 18), k: 150, c: 8 },
      { b: "skirtR", tip: [-0.04, -0.13, -0.02], legs: "R", push: lift(0.25, 18), k: 150, c: 8 },
      { b: "skirtB", tip: [0, -0.13, -0.035], legs: "LR", push: function (th) { return max(0, th - 4) * 0.8; }, k: 140, c: 8 },
      { b: "trainB", tip: [0, -0.13, -0.035], legs: "LR", push: function (th, sk) { return max(0, th + sk - 24) * 0.4; }, k: 80, c: 5, max: 50 },
      { b: "trainL", tip: [0.02, -0.12, -0.03], k: 80, c: 5, max: 45 },
      { b: "trainR", tip: [-0.02, -0.12, -0.03], k: 80, c: 5, max: 45 }
    ],
    stance: {
      hips: [2, 0, 0], spine: [4, 0, 0], chest: [5, 0, 0], neck: [2, 0, 0], head: [2, 0, 0], air: 0.09,
      sh: [0, 0, 0], ua: [-14, -14, -52], fa: [0, -58, 0], ha: [0, 0, 6], thL: [-16, 0, 2], thR: [-4, 0, 2], skL: [32, 0, 0], skR: [22, 0, 0], ft: 30
    },
    clips: {
      /* flotte, agite des fils invisibles, incline la capuche */
      idle: { dur: 6, loop: true, fn: function (u) {
        var b = sin(u * PI2 * 2), s = sin(u * PI2), f = sin(u * PI2 * 6), g = sin(u * PI2 * 6 + 2), L = Math.pow(max(0, sin(u * PI2 - 0.8)), 4);
        return {
          hips: [2, 0, 3 * s], pos: [0.012 * s, 0, 0], air: 0.10 + 0.03 * b, spine: [4, 0, -2 * s], chest: [5 - 2 * b, 6 * s, 0], neck: [2, 6 * L, 2 * s], head: [2 + 3 * b, 10 * s + 8 * L, 5 * s + 8 * L], sh: [0, 0, 2 * b],
          uaL: [-14 - 5 * f, -14, -52 + 5 * g], uaR: [-14 + 5 * f, -14, -52 - 5 * g], faL: [0, -58 - 8 * f, 0], faR: [0, -58 + 8 * f, 0], haL: [0, 0, 6 + 22 * g], haR: [0, 0, 6 - 22 * g],
          thL: [-16 - 4 * b, 0, 2], thR: [-4 + 4 * b, 0, 2], skL: [32 + 5 * b, 0, 0], skR: [22 - 5 * b, 0, 0], ft: 30
        };
      } },
      walk: { dur: 1.1, loop: true, fn: function (u) { return hover(u, 20, 14, 0.12); } },
      run: { dur: 0.8, loop: true, fn: function (u) { return hover(u, 46, 46, 0.15); } },

      /* Coup de fils : bras croisés, puis lacère en les ouvrant */
      attack: { dur: 1.15, marks: { lash: 0.42 }, keys: [
        { t: 0 },
        { t: 0.27, ease: "out", root: -0.12, air: 0.16, hips: [-6, 0, 0], spine: [-6, 0, 0], chest: [-10, 0, 0], neck: [4, 0, 0], head: [6, 0, 0], ua: [-10, -88, 6], fa: [0, -84, 0], ha: [0, 0, 0], thL: [-46, 0, 2], skL: [80, 0, 0], thR: [-14, 0, 2], skR: [44, 0, 0] },
        { t: 0.42, ease: "in", root: 0.5, air: 0.10, hips: [10, 0, 0], spine: [10, 0, 0], chest: [10, 0, 0], neck: [-8, 0, 0], head: [-10, 0, 0], ua: [0, -62, 6], fa: [0, -4, 0], ha: [0, 0, 12], thL: [-22, 0, 2], skL: [26, 0, 0], thR: [22, 0, 4], skR: [18, 0, 0] },
        { t: 0.60, ease: "out", root: 0.45, air: 0.10, hips: [8, 0, 0], spine: [6, 0, 0], chest: [-4, 0, 0], neck: [-4, 0, 0], head: [-8, 0, 0], ua: [26, 0, 8], fa: [0, -18, 0], ha: [0, 0, -14], thL: [-20, 0, 2], skL: [26, 0, 0], thR: [18, 0, 4], skR: [20, 0, 0] },
        { t: 0.82, root: 0.15, air: 0.12, chest: [2, 0, 0], ua: [10, 0, -30], fa: [0, -40, 0] },
        { t: 1.15, root: 0 }
      ] },

      /* attend le choix : mains tendues, doigts qui dansent */
      cast: { dur: 2, loop: true, fn: function (u) {
        var s = sin(u * PI2), f = sin(u * PI2 * 4), g = sin(u * PI2 * 4 + 1.6);
        return { hips: [4, 0, 2 * s], air: 0.15 + 0.02 * s, spine: [6, 0, 0], chest: [6, 4 * s, 0], neck: [0, 0, 0], head: [2, -4 * s, 4 * s],
          uaL: [-14 - 6 * f, -56, -4 + 7 * g], uaR: [-14 + 6 * f, -56, -4 - 7 * g], fa: [0, -34, 0], haL: [0, 0, -10 + 26 * f], haR: [0, 0, -10 - 26 * f], thL: [-20, 0, 2], thR: [-2, 0, 2], skL: [40, 0, 0], skR: [26, 0, 0], ft: 32 };
      } },

      /* Manipulation : saisit, soulève, balance, plaque au sol, révérence */
      special: { dur: 3.3, marks: { grab: 0.30, swing: 1.0 }, keys: [
        { t: 0 },
        { t: 0.30, ease: "out", air: 0.16, hips: [8, 0, 0], spine: [8, 0, 0], chest: [8, 0, 0], neck: [-4, 0, 0], head: [-6, 0, 0], ua: [-10, -70, -8], fa: [0, -10, 0], ha: [0, 0, 24], thL: [-24, 0, 2], skL: [36, 0, 0] },
        { t: 0.62, ease: "in", air: 0.13, hips: [8, 0, 0], spine: [8, 0, 0], chest: [10, 0, 0], neck: [-4, 0, 0], head: [-4, 0, 0], ua: [-6, -66, -16], fa: [0, -26, 0], ha: [0, 0, -34] },
        { t: 1.08, ease: "io", air: 0.26, hips: [-6, 0, 0], spine: [-8, 0, 0], chest: [-12, 0, 0], neck: [-4, 0, 0], head: [-12, 0, 0], ua: [-16, -26, 48], fa: [0, -36, 18], ha: [0, 0, -30], thL: [-30, 0, 2], skL: [56, 0, 0], thR: [2, 0, 2], skR: [30, 0, 0] },
        { t: 1.55, ease: "io", air: 0.24, hips: [-2, -26, -6], spine: [-4, -10, 4], chest: [-6, -22, 4], neck: [-2, 14, 0], head: [-8, 22, -4], uaL: [-16, -70, 30], faL: [0, -40, 0], uaR: [-10, 14, 26], faR: [0, -40, 16], ha: [0, 0, -26], thL: [-26, 0, 2], skL: [50, 0, 0], thR: [4, 0, 2], skR: [32, 0, 0] },
        { t: 1.95, ease: "io", air: 0.26, hips: [-6, 16, 6], spine: [-6, 6, -4], chest: [-10, 14, -4], neck: [-4, -10, 0], head: [-12, -14, 4], ua: [-20, -18, 54], fa: [0, -30, 20], ha: [0, 0, -20], thL: [-30, 0, 2], skL: [58, 0, 0], thR: [2, 0, 2], skR: [32, 0, 0] },
        { t: 2.13, ease: "in", air: 0.10, hips: [16, 0, 0], spine: [14, 0, 0], chest: [14, 0, 0], neck: [-12, 0, 0], head: [-14, 0, 0], ua: [-14, -44, -46], fa: [0, -14, 0], ha: [0, 0, 16], thL: [-46, 0, 4], skL: [70, 0, 0], thR: [-10, 0, 4], skR: [50, 0, 0] },
        { t: 2.40, ease: "out", air: 0.11, hips: [14, 0, 0], spine: [12, 0, 0], chest: [12, 0, 0], neck: [-10, 0, 0], head: [-10, 0, 0], ua: [-12, -40, -48], fa: [0, -20, 0], ha: [0, 0, 26], thL: [-42, 0, 4], skL: [66, 0, 0], thR: [-10, 0, 4], skR: [48, 0, 0] },
        { t: 2.80, ease: "io", air: 0.13, hips: [24, 0, 0], spine: [14, 0, 0], chest: [10, 0, 0], neck: [6, 0, 0], head: [14, 0, 6], uaR: [-34, -40, -52], faR: [0, -92, 0], haR: [0, 0, 0], uaL: [18, 0, -6], faL: [0, -10, 0], haL: [0, 0, 14], thL: [-28, 0, 2], skL: [30, 0, 0], thR: [-14, 0, 2], skR: [44, 0, 0] },
        { t: 3.3 }
      ] },

      hit: { dur: 0.62, keys: [
        { t: 0 },
        { t: 0.10, ease: "out", pos: [0, 0, -0.10], air: 0.14, hips: [-16, 14, 0], spine: [-10, 0, 0], chest: [-12, 12, 0], neck: [8, -8, 0], head: [18, -18, 12], ua: [-24, 0, -6], fa: [0, -40, 0], ha: [0, 0, 30], thL: [-36, 0, 3], skL: [44, 0, 0] },
        { t: 0.32, pos: [0, 0, -0.07], air: 0.07, hips: [12, 0, 0], spine: [12, 0, 0], chest: [12, 0, 0], head: [6, 0, -8], ua: [-26, -50, -48], fa: [0, -98, 0], thL: [-34, 0, 2], skL: [56, 0, 0], thR: [-16, 0, 2], skR: [44, 0, 0] },
        { t: 0.62 }
      ] },

      /* tiré d'en haut, raide ; les fils cassent ; il s'effondre d'un bloc */
      defeat: { dur: 2.4, looseFeet: true, marks: { taut: 0.12, snap: 0.62 }, keys: [
        { t: 0 },
        { t: 0.30, ease: "out", air: 0.24, hips: [-4, 0, 0], spine: [-4, 0, 0], chest: [-8, 0, 0], neck: [6, 0, 0], head: [22, 0, 14], ua: [0, 0, 30], fa: [0, 0, -84], ha: [0, 0, -40], th: [-4, 0, 6], sk: [10, 0, 0], ft: 40 },
        { t: 0.62, ease: "lin", air: 0.25, hips: [-4, 0, 3], spine: [-4, 0, 0], chest: [-8, 0, 0], neck: [6, 0, 0], head: [24, 0, -14], ua: [0, 0, 32], fa: [0, 0, -92], ha: [0, 0, -44], th: [-6, 0, 6], sk: [14, 0, 0], ft: 40 },
        { t: 0.92, ease: "in", air: 0, hips: [18, 0, 0], spine: [20, 0, 0], chest: [18, 0, 0], neck: [14, 0, 0], head: [24, 0, 8], ua: [-10, 0, -76], fa: [0, -10, 0], ha: [0, 0, -20], th: [-40, 0, 12], sk: [124, 0, 0], ft: 40 },
        { t: 1.12, ease: "out", air: 0, hips: [14, 0, 0], spine: [16, 0, 0], chest: [14, 0, 0], neck: [10, 0, 0], head: [18, 0, 12], ua: [-6, 0, -72], fa: [0, -14, 0], ha: [0, 0, -20], th: [-38, 0, 14], sk: [122, 0, 0], ft: 40 },
        { t: 1.66, ease: "in", air: 0, hips: [82, 0, 8], spine: [8, 0, 0], chest: [4, 0, 0], neck: [-2, 0, 0], head: [-6, 40, 4], uaL: [-96, 0, 10], faL: [0, 0, 40], uaR: [16, 0, -40], faR: [0, 0, -50], th: [-6, 0, 10], sk: [40, 0, 0], ft: 40 },
        { t: 2.4, air: 0, hips: [86, 0, 8], spine: [4, 0, 0], chest: [2, 0, 0], neck: [-2, 0, 0], head: [-4, 42, 4], uaL: [-96, 0, 6], faL: [0, 0, 44], uaR: [16, 0, -44], faR: [0, 0, -50], th: [-4, 0, 10], sk: [14, 0, 0], ft: 46 }
      ] },

      /* s'élève en riant, bras ouverts, puis tourne lentement */
      victory: { dur: 4, loop: true, fn: function (u) {
        var s = sin(u * PI2), l = Math.abs(sin(u * PI2 * 8)) * (0.5 + 0.5 * cos(u * PI2)), T = u < 0.5 ? 0 : (1 - cos((u - 0.5) * PI2)) / 2;
        return {
          hips: [-6, -360 * T, 0], air: 0.26 + 0.05 * s, spine: [-4 + 3 * l, 0, 0], chest: [-10 + 5 * l, 0, 0], neck: [-4, 0, 0], head: [-14 + 7 * l, 0, 5 * s], sh: [0, 0, 7 * l],
          ua: [-6, 0, 12 + 8 * s], fa: [0, -26, 20], haL: [0, 0, 24 * sin(u * PI2 * 6)], haR: [0, 0, 24 * cos(u * PI2 * 6)],
          thL: [-22 - 4 * s, 0, 2], thR: [-2 + 4 * s, 0, 2], skL: [48, 0, 0], skR: [28, 0, 0], ft: 36
        };
      } }
    },

    attack: function (k, m, a) {
      return { clip: "attack", lunge: 0.35, marks: {
        lash: function () {
          k.lash(m, a.target, a.x, a.z, function () { k.land(a); k.sparks(a.x, 0.9, a.z, 0xb77bff, 12, 1.1, 1.4, 0.45, 0.04); k.wisp(a.x, 0.7, a.z, 5); k.stop(0.06); k.shake(0.06); });
        }
      } };
    },
    special: function (k, m, a) {
      a.gentle = true;
      var F = a.from || { x: a.x, z: a.z };
      k.face(m, F.x, F.z);
      return { clip: "special", cine: { title: "Manipulation", color: "#a855ff", at: 1.5, pan: 1.3, follow: a.target }, marks: {
        grab: function () {
          k.wisp(a.px, 0.3, a.pz, 6); k.ring(F.x, 0.14, F.z, VIOLET, 1.1, 0.5, 0.035);
          var done = function () { k.land(a); k.dust(a.x, a.z, 9, 0.45); k.ring(a.x, 0.14, a.z, VIOLET, 1.7, 0.5, 0.045); k.ring(a.x, 0.2, a.z, 0xe9ccff, 1.1, 0.4, 0.03); k.wisp(a.x, 0.3, a.z, 7); k.shake(0.13); k.stop(0.07); };
          if (a.target) k.puppet(m, a.target, F, { x: a.x, z: a.z }, done); else done();
        },
        swing: function () { k.face(m, a.x, a.z); }
      } };
    },
    defeat: function (k, m) {
      return { marks: {
        taut: function () { k.cut(m); },
        snap: function () { k.sparks(m.tx, 1.7, m.tz, 0xc99bff, 10, 0.8, 0.6, 0.4, 0.035); k.wisp(m.tx, 0.6, m.tz, 8); }
      } };
    },
    aura: function (tok, m, a) { return a && a.kind === "special" ? 0.45 : a && a.wait && !a.wait.done ? 0.5 : m.charging ? 0.55 : 0; },
    tick: function (k, m, a, aura, now) { if (m.charging && now - (m.emberAt || 0) > 320 && !k.busy()) { m.emberAt = now; k.wisp(m.g.position.x, 0.2, m.g.position.z, 2); } }
  });

  /* ------------------------------ ABYSS --------------------------------
     Roi des profondeurs. Immense, lent, sûr de lui. Boite sur sa jambe de
     bois ; commande aux vagues ; tombe d'une pièce, comme un mât. */

  function limp(u, A, K, lean, arm) {                   /* gauche raide (bois), droite porteuse */
    var a = u * PI2, c = cos(a), s = sin(a), up = max(0, -s);
    return {
      hips: [lean * 0.4, -7 * c, 7 * s + 3 * up], pos: [0.03 * s, 0, 0],
      spine: [lean * 0.6, 4 * c, -5 * s], chest: [lean * 0.5, 9 * c, -5 * s], neck: [-lean * 0.6, -3 * c, 1 * s], head: [-lean * 0.7, -4 * c, 4 * s],
      thL: [-A * 0.85 * c - 3, 0, 6 + 12 * up], skL: [5 + 12 * up, 0, 0], ftL: 0,
      thR: [A * c - 7 - K * 0.25 * max(0, s), 0, 6], skR: [12 + K * max(0, s), 0, 0], ftR: 24 * max(0, c) * (0.5 + 0.5 * max(0, s)) - 10 * max(0, -c),
      uaL: [arm * c - 4, 0, -54], uaR: [-arm * c - 4, 0, -54], faL: [0, -28 - arm * 0.5 * max(0, -c), 0], faR: [0, -28 - arm * 0.5 * max(0, c), 0], ha: [0, 0, -6]
    };
  }

  LuxAnim.define("abyss", {
    height: tall(2.00), shell: true,
    speed: { walk: 1.45, run: 2.3 }, runFrom: 4,
    stride: { walk: 0.94, run: 1.26 },
    look: { rim: [0.3, 0.6, 0.85], heat: [0.1, 0.75, 1.0], glow: 0x22d3ee },
    solids: [
      { b: "foot", p: [0, -0.075, -0.05] }, { b: "toe", p: [0, -0.03, 0.07] }, { b: "shin", p: [0, 0, 0], r: 0.06 }, { b: "shinL", p: [0.005, -0.212, 0.02] },
      { b: "hand", p: [0.05, 0, 0], r: 0.03 }, { b: "foreArm", p: [0.03, 0, 0], r: 0.055 },
      { b: "head", p: [0, 0.06, 0.03], r: 0.09 }, { b: "head", p: [0, 0.05, -0.05], r: 0.07 }, { b: "chest", p: [0, 0.02, 0.03], r: 0.09 }, { b: "chest", p: [0, 0.02, -0.03], r: 0.10 }, { b: "hips", p: [0, 0, 0], r: 0.11 }
    ],
    cloth: [
      { b: "skirtF", tip: [0, -0.22, 0.02], legs: "LR", push: lift(0.9, 8), k: 170, c: 9 },
      { b: "skirtFL", tip: [0.02, -0.14, 0.01], out: [0.35, 0, 1], legs: "L", push: lift(0.85, 10), k: 180, c: 10 },
      { b: "skirtFR", tip: [-0.02, -0.14, 0.01], out: [-0.35, 0, 1], legs: "R", push: lift(0.85, 10), k: 180, c: 10 },
      { b: "skirtL", tip: [0.03, -0.14, 0], legs: "L", push: lift(0.2, 20), k: 160, c: 9 },
      { b: "skirtR", tip: [-0.03, -0.14, 0], legs: "R", push: lift(0.2, 20), k: 160, c: 9 },
      { b: "skirtB", tip: [0, -0.14, -0.03], legs: "LR", push: function (th, sk) { return max(0, th + sk * 0.5 - 14) * 0.7; }, k: 140, c: 8 },
      { b: "lockB", tip: [0, -0.24, -0.03], k: 110, c: 6, max: 20 },
      { b: "lockL", tip: [0.03, -0.26, 0], k: 110, c: 6, max: 20 },
      { b: "lockR", tip: [-0.03, -0.26, 0], k: 110, c: 6, max: 20 },
      { b: "antL", tip: [0.05, 0.05, 0.05], k: 190, c: 5, max: 32 },
      { b: "antR", tip: [-0.05, 0.05, 0.05], k: 190, c: 5, max: 32 }
    ],
    stance: {
      hips: [2, 0, 0], spine: [2, 0, 0], chest: [-2, 0, 0], neck: [0, 0, 0], head: [2, 0, 0],
      sh: [0, 0, 2], ua: [-6, 0, -50], fa: [0, -36, 0], ha: [0, 0, -8], thL: [-6, 0, 8], skL: [6, 0, 0], thR: [-12, 0, 8], skR: [16, 0, 0], ft: 0
    },
    clips: {
      /* respire largement, tapote le sol de sa jambe de bois, toise les autres */
      idle: { dur: 6, loop: true, fn: function (u) {
        var b = sin(u * PI2 * 2), s = sin(u * PI2), L = Math.pow(max(0, sin(u * PI2 - 0.9)), 4), k = u > 0.62 && u < 0.84 ? Math.pow(sin((u - 0.62) / 0.22 * PI2), 2) : 0;
        return {
          hips: [2, 0, 1.5 * s + 2.5 * k], pos: [-0.012 * k, 0, 0], spine: [2 - b, 0, -s], chest: [-2 - 2.5 * b, 3 * s, 0], neck: [0, 6 * L, 0], head: [2 + 1.5 * b, 14 * L - 3 * s, 3 * L], sh: [0, 0, 2 + 3 * b],
          ua: [-6 + s, 0, -50 + 2.5 * b], fa: [0, -36 - 4 * b, 0], ha: [0, 0, -8 + 5 * s], thL: [-6 - 14 * k, 0, 8], skL: [6 + 12 * k, 0, 0], thR: [-12, 0, 8], skR: [16 + b, 0, 0]
        };
      } },
      walk: { dur: 1.1, loop: true, fn: function (u) { return limp(u, 27, 44, 8, 14); } },
      run: { dur: 0.75, loop: true, fn: function (u) { return limp(u, 40, 66, 20, 34); } },

      /* Marée : ramène les paumes aux hanches, puis pousse la vague */
      attack: { dur: 1.3, marks: { wave: 0.36 }, keys: [
        { t: 0 },
        { t: 0.24, ease: "out", root: -0.2, hips: [-6, 0, 0], spine: [-8, 0, 0], chest: [-12, 0, 0], neck: [6, 0, 0], head: [8, 0, 0], sh: [0, 0, 8], ua: [44, 0, -42], fa: [0, -112, 0], ha: [0, 0, 30], thR: [-30, 0, 8], skR: [30, 0, 0], thL: [10, 0, 10], skL: [8, 0, 0] },
        { t: 0.38, ease: "in", root: 0.6, hips: [16, 0, 0], spine: [12, 0, 0], chest: [8, 0, 0], neck: [-12, 0, 0], head: [-14, 0, 0], sh: [0, 0, 0], ua: [-10, -74, -6], fa: [0, -14, 0], ha: [0, 0, 44], thR: [-54, 0, 8], skR: [50, 0, 0], thL: [20, 0, 10], skL: [6, 0, 0] },
        { t: 0.66, ease: "out", root: 0.7, hips: [18, 0, 0], spine: [14, 0, 0], chest: [10, 0, 0], neck: [-14, 0, 0], head: [-16, 0, 0], ua: [-10, -80, -8], fa: [0, -4, 0], ha: [0, 0, 50], thR: [-58, 0, 8], skR: [56, 0, 0], thL: [22, 0, 10], skL: [6, 0, 0] },
        { t: 0.98, root: 0.2, hips: [4, 0, 0], ua: [-8, -30, -34], fa: [0, -40, 0] },
        { t: 1.3, root: 0 }
      ] },

      /* Solidification : frappe le sol de sa jambe de bois, appelle l'eau, scelle ses poings, bande ses muscles */
      special: { dur: 3.3, marks: { lift: 0.18, stomp: 0.44, rise: 0.62, seal: 1.52, flex: 1.95 }, keys: [
        { t: 0 },
        { t: 0.30, ease: "out", hips: [-4, 0, 10], pos: [-0.03, 0, 0], spine: [0, 0, -5], chest: [-4, 0, -4], head: [4, 0, 2], ua: [-4, 0, -30], fa: [0, -40, 0], thL: [-46, 0, 14], skL: [34, 0, 0] },
        { t: 0.44, ease: "in", hips: [10, 0, 0], spine: [8, 0, 0], chest: [4, 0, 0], neck: [-4, 0, 0], head: [-6, 0, 0], ua: [-8, 0, -62], fa: [0, -20, 0], ha: [0, 0, 30], thL: [-16, 0, 16], skL: [10, 0, 0], thR: [-26, 0, 16], skR: [36, 0, 0] },
        { t: 0.64, hips: [12, 0, 0], spine: [10, 0, 0], chest: [6, 0, 0], neck: [-4, 0, 0], head: [-8, 0, 0], ua: [-10, 0, -60], fa: [0, -16, 0], ha: [0, 0, 34], thL: [-16, 0, 16], skL: [10, 0, 0], thR: [-28, 0, 16], skR: [40, 0, 0] },
        { t: 1.22, ease: "io", hips: [-2, 0, 0], spine: [-6, 0, 0], chest: [-10, 0, 0], neck: [-4, 0, 0], head: [-10, 0, 0], sh: [0, 0, 8], ua: [-6, 0, 30], fa: [0, -30, 24], ha: [0, 0, 26], thL: [-6, 0, 14], skL: [6, 0, 0], thR: [-14, 0, 14], skR: [20, 0, 0] },
        { t: 1.52, ease: "in", hips: [10, 0, 0], spine: [10, 0, 0], chest: [8, 0, 0], neck: [2, 0, 0], head: [8, 0, 0], sh: [0, 0, 4], ua: [-22, -58, -22], fa: [0, -84, 0], ha: [0, 0, 0], thL: [-14, 0, 16], skL: [10, 0, 0], thR: [-28, 0, 16], skR: [40, 0, 0] },
        { t: 1.76, ease: "out", hips: [12, 0, 0], spine: [12, 0, 0], chest: [10, 0, 0], neck: [4, 0, 0], head: [12, 0, 0], sh: [0, 0, 6], ua: [-22, -58, -26], fa: [0, -86, 0], ha: [0, 0, 0], thL: [-14, 0, 16], skL: [10, 0, 0], thR: [-32, 0, 16], skR: [46, 0, 0] },
        { t: 2.0, ease: "back", hips: [-4, 0, 0], spine: [-6, 0, 0], chest: [-12, 0, 0], neck: [-4, 0, 0], head: [-10, 0, 0], sh: [0, 0, 10], ua: [-4, -10, 2], fa: [0, -20, 92], ha: [0, 0, 20], thL: [-6, 0, 16], skL: [6, 0, 0], thR: [-14, 0, 16], skR: [18, 0, 0] },
        { t: 2.7, ease: "lin", hips: [-3, 0, 0], spine: [-5, 0, 0], chest: [-10, 0, 0], neck: [-4, 0, 0], head: [-8, 0, 0], sh: [0, 0, 12], ua: [-4, -10, 5], fa: [0, -20, 98], ha: [0, 0, 24], thL: [-6, 0, 16], skL: [6, 0, 0], thR: [-14, 0, 16], skR: [18, 0, 0] },
        { t: 3.3 }
      ] },

      /* à peine ébranlé */
      hit: { dur: 0.6, keys: [
        { t: 0 },
        { t: 0.10, ease: "out", pos: [0, 0, -0.04], hips: [-4, 8, 0], spine: [-8, 6, 0], chest: [-10, 12, 0], neck: [6, -6, 0], head: [12, -16, 6], ua: [-16, 0, -36], fa: [0, -56, 0] },
        { t: 0.28, pos: [0, 0, -0.03], hips: [8, 2, 0], spine: [8, 0, 0], chest: [4, 4, 0], head: [-4, -4, 0], ua: [-14, -10, -52], fa: [0, -70, 0], thR: [-26, 0, 8], skR: [36, 0, 0] },
        { t: 0.6 }
      ] },
      /* carapace : avant-bras croisés, le coup s'y brise */
      block: { dur: 0.9, keys: [
        { t: 0 },
        { t: 0.07, ease: "out", hips: [10, 0, 0], spine: [10, 0, 0], chest: [8, 0, 0], neck: [2, 0, 0], head: [6, 0, 0], sh: [0, 0, 8], ua: [-26, -58, 4], fa: [0, -96, 14], thL: [-10, 0, 14], thR: [-32, 0, 12], skR: [44, 0, 0] },
        { t: 0.30, pos: [0, 0, -0.03], hips: [12, 0, 0], spine: [12, 0, 0], chest: [8, 0, 0], neck: [2, 0, 0], head: [8, 0, 0], sh: [0, 0, 8], ua: [-26, -56, 2], fa: [0, -98, 14], thL: [-10, 0, 14], thR: [-36, 0, 12], skR: [50, 0, 0] },
        { t: 0.55, ease: "out", hips: [-2, 0, 0], spine: [-4, 0, 0], chest: [-10, 0, 0], head: [-6, 0, 0], ua: [6, 10, -30], fa: [0, -40, 0], ha: [0, 0, 10] },
        { t: 0.9 }
      ] },

      /* la jambe de bois cède : il vacille, bras battants, et bascule en arrière */
      defeat: { dur: 2.2, looseFeet: true, marks: { slip: 0.42, fall: 1.30 }, keys: [
        { t: 0 },
        { t: 0.22, ease: "out", hips: [10, 6, 0], spine: [12, 0, 0], chest: [10, 0, 0], neck: [6, 0, 0], head: [14, 0, -6], ua: [-20, -40, -40], fa: [0, -90, 0], thR: [-26, 0, 8], skR: [40, 0, 0] },
        { t: 0.55, hips: [-4, 0, -9], spine: [-6, 0, -5], chest: [-8, 0, -6], neck: [0, 0, 6], head: [4, 0, 10], uaL: [-10, 0, 34], uaR: [-10, 0, -10], fa: [0, -20, 0], thL: [-22, 0, 14], skL: [8, 0, 0], thR: [-8, 0, 6], skR: [14, 0, 0] },
        { t: 0.88, hips: [-10, 0, 4], spine: [-8, 0, 3], chest: [-10, 0, 3], neck: [-4, 0, 0], head: [-10, 0, -8], uaL: [-60, 0, 10], uaR: [-120, 0, 10], fa: [0, -16, 0], thL: [-14, 0, 10], skL: [6, 0, 0], thR: [-12, 0, 6], skR: [16, 0, 0] },
        { t: 1.30, ease: "in", hips: [-86, 0, 4], spine: [-2, 0, 0], chest: [2, 0, 0], neck: [6, 0, 0], head: [6, 0, 4], uaL: [-10, 0, 14], uaR: [-16, 0, 30], fa: [0, -10, 0], thL: [-26, 0, 12], skL: [4, 0, 0], thR: [-34, 0, 8], skR: [40, 0, 0], ft: 14 },
        { t: 1.52, ease: "out", hips: [-84, 0, 4], spine: [-2, 0, 0], chest: [2, 0, 0], neck: [6, 0, 0], head: [10, 0, 4], uaL: [-8, 0, 2], uaR: [-10, 0, 20], fa: [0, -8, 0], thL: [-12, 0, 14], skL: [3, 0, 0], thR: [-30, 0, 10], skR: [50, 0, 0], ft: 20 },
        { t: 2.2, hips: [-87, 0, 4], spine: [-2, 0, 0], chest: [2, 0, 0], neck: [4, 0, 0], head: [4, 34, 0], uaL: [-4, 0, -4], uaR: [-6, 0, 14], fa: [0, -4, 0], thL: [-1, 0, 14], skL: [2, 0, 0], thR: [-22, 0, 12], skR: [46, 0, 0], ft: 24 }
      ] },

      /* rit à gorge déployée, poings aux hanches, puis brandit le poing */
      victory: { dur: 4, loop: true, fn: function (u) {
        var w = Math.pow((1 - cos(u * PI2)) / 2, 2), r = 1 - w, l = Math.abs(sin(u * PI2 * 6)) * r, s = sin(u * PI2 * 2);
        return {
          hips: [-3 + 2 * l, 0, 2 * s * w], spine: [-4 + 3 * l, 0, 0], chest: [-10 + 5 * l, -8 * w, 0], neck: [-4, 0, 0], head: [-14 + 7 * l, 8 * w, 0], sh: [0, 0, 4 + 6 * l],
          uaL: [14, 0, -34], faL: [0, -104, -20], haL: [0, 0, -20], uaR: [14 - 24 * w, -10 * w, -34 + 108 * w], faR: [0, -104 + 84 * w, -20 + 30 * w + 14 * s * w], haR: [0, 0, -20 * r],
          thL: [-6, 0, 14], skL: [6, 0, 0], thR: [-14 - 2 * l, 0, 14], skR: [20 + 4 * l, 0, 0]
        };
      } }
    },

    attack: function (k, m, a) {
      return { clip: "attack", lunge: 0.3, marks: {
        wave: function () {
          k.tide(a.px + a.dx * 0.42, a.pz + a.dz * 0.42, a.x, a.z, function () { k.land(a); k.stop(0.06); k.shake(0.09); });
        }
      } };
    },
    special: function (k, m, a) {
      return { clip: "special", fade: 0.12, cine: { title: "Solidification", color: "#22d3ee", at: 1.7, tall: 0.95 }, marks: {
        stomp: function () { var p = k.handPos(m, "footL"); k.dust(p.x, p.z, 7, 0.5); k.ring(p.x, 0.14, p.z, 0x7fe9ff, 1.5, 0.45, 0.045); k.splash(p.x, 0.2, p.z, 8, 0.7); k.shake(0.1); },
        rise: function () { k.vortex(m, 1.15); },
        seal: function () { a.lit = true; k.stop(0.06); k.shake(0.12); k.ring(a.px, 1.0, a.pz, 0xb48bff, 1.3, 0.4, 0.04); k.sparks(a.px + sin(m.yaw) * 0.35, 1.1, a.pz + cos(m.yaw) * 0.35, 0xbff3ff, 14, 0.9, 1.2, 0.5, 0.04); },
        flex: function () { k.ring(a.px, 0.14, a.pz, 0x22d3ee, 2.0, 0.6, 0.05); k.ring(a.px, 0.2, a.pz, 0xb48bff, 1.4, 0.5, 0.035, 0.08); k.splash(a.px, 0.5, a.pz, 12, 1.1); k.shake(0.07); }
      } };
    },
    defeat: function (k, m) {
      return { marks: {
        slip: function () { var p = k.handPos(m, "footL"); k.dust(p.x, p.z, 5, 0.4); },
        fall: function () { k.dust(m.tx, m.tz, 14, 1.0); k.ring(m.tx, 0.14, m.tz, 0x7fe9ff, 1.8, 0.5, 0.045); k.splash(m.tx, 0.25, m.tz, 12, 1.0); k.shake(0.16); }
      } };
    },
    aura: function (tok, m, a) { return a && a.kind === "special" ? (a.lit ? 0.7 : 0.25) : m.armor ? 0.35 : 0; }
  });

  /* ------------------------------ PRINCE -------------------------------
     Rock star. Ne tient pas en place : bat la mesure, roule des épaules.
     Sa guitare apparaît dans un éclat violet dès qu'il en a besoin. */

  /* main gauche sur le manche, main droite sur les cordes */
  var NECK = { ua: [33, 27, -80], fa: [25, -132, 23], ha: [-2, -25, 40] }, PICK = { ua: [18, -44, -20], fa: [0, -83, 0], ha: [-4, 4, -12] };
  function strut(u, A, K, k0, lean, arm, bob) {
    var p = gait(u, A, K, k0, lean, arm, bob), s = sin(u * PI2), c = cos(u * PI2);
    p.hips = [lean * 0.4, -12 * c, 6 * s]; p.chest = [lean * 0.5 - 4, 14 * c, -8 * s]; p.sh = [0, 0, 3 * Math.abs(c)];
    p.head = [-lean * 0.8 + 3 * cos(u * PI2 * 2), -7 * c, 5 * s]; p.haL = [0, 0, 16 + 10 * c]; p.haR = [0, 0, 16 - 10 * c];
    return p;
  }

  /* Guitare électrique : corps à deux cornes, manche vers +X. Unités du modèle. */
  function guitarMesh(THREE) {
    function lin(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }
    function std(hex, o) { o.color = lin(hex); return new THREE.MeshStandardMaterial(o); }
    var g = new THREE.Group(), s = new THREE.Shape();
    s.moveTo(-0.13, 0.0); s.bezierCurveTo(-0.135, 0.09, -0.06, 0.10, -0.03, 0.062); s.bezierCurveTo(-0.005, 0.045, 0.02, 0.06, 0.075, 0.105);
    s.bezierCurveTo(0.075, 0.06, 0.055, 0.04, 0.05, 0.02); s.lineTo(0.05, -0.02); s.bezierCurveTo(0.055, -0.035, 0.06, -0.05, 0.05, -0.08);
    s.bezierCurveTo(0.015, -0.055, -0.005, -0.045, -0.03, -0.06); s.bezierCurveTo(-0.06, -0.10, -0.135, -0.09, -0.13, 0.0);
    var body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1, curveSegments: 6 }),
      new THREE.MeshStandardMaterial({ color: lin(0x9a3dff), emissive: lin(0x6a14e0), emissiveIntensity: 0.5, roughness: 0.25, metalness: 0.1 }));
    body.position.z = -0.011;
    var gold = std(0xf5c542, { roughness: 0.35, metalness: 0.3 }), dark = std(0x2a1a3c, { roughness: 0.6, metalness: 0.25 }), white = std(0xf6ecff, { roughness: 0.5, metalness: 0.25 });
    function box(w, h, d, x, y, z, m) { var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; }
    g.add(body);
    box(0.30, 0.024, 0.014, 0.18, 0, 0.012, dark); box(0.06, 0.044, 0.014, 0.355, 0.006, 0.010, body.material);
    box(0.012, 0.05, 0.012, 0.01, 0, 0.022, white); box(0.012, 0.05, 0.012, -0.025, 0, 0.022, white); box(0.014, 0.044, 0.014, -0.075, 0, 0.022, gold);
    for (var i = 0; i < 3; i++) { box(0.42, 0.002, 0.002, 0.135, (i - 1) * 0.008, 0.03, gold); box(0.009, 0.014, 0.009, 0.34 + i * 0.016, 0.034, 0.010, gold); }
    g.traverse(function (o) { o.castShadow = true; o.raycast = function () {}; });
    return g;
  }
  /* Pose la guitare dans les mains (« play ») ou au bout du bras (« swing ») ; rend sa taille. */
  function holdGuitar(actor, g, mode) {
    if (mode === "swing") { actor.bones.handR.add(g); g.position.set(-0.30, 0.012, 0.012); g.rotation.set(0.5, 0, 0); return 0.8; }
    actor.bones.chest.add(g); g.position.set(-0.035, -0.105, 0.125); g.rotation.set(-0.12, 0.10, 0.5);
    return 1;
  }
  LuxAnim.guitar = { mesh: guitarMesh, hold: holdGuitar };       // partie (game3d.js), menus (menu3d.js), figurines

  LuxAnim.define("prince", {
    height: tall(1.57),
    speed: { walk: 1.7, run: 3.0 }, runFrom: 4,
    stride: { walk: 1.22, run: 1.66 },
    look: { rim: [0.62, 0.42, 0.95], heat: [0.65, 0.2, 1.0], glow: 0xb45cff },
    axe: function (name, t, dur) {
      if (name === "attack") return t > 0.03 && t < dur - 0.3 ? "swing" : null;
      if (name === "far") return t < dur - 0.22 ? "play" : null;
      if (name === "special") return t > 0.26 && t < dur - 0.3 ? "play" : null;
      return name === "victory" ? "play" : null;
    },
    solids: [
      { b: "foot", p: [0, -0.085, -0.06] }, { b: "toe", p: [0, -0.03, 0.06] }, { b: "shin", p: [0, 0, 0], r: 0.045 },
      { b: "hand", p: [0.05, 0, 0], r: 0.02 }, { b: "foreArm", p: [0, 0, 0], r: 0.035 },
      { b: "head", p: [0, 0.09, 0], r: 0.1 }, { b: "chest", p: [0, 0, 0], r: 0.08 }, { b: "hips", p: [0, 0, 0], r: 0.075 }
    ],
    cloth: [
      { b: "lockB", tip: [0, -0.22, -0.02], k: 90, c: 5, max: 28 },
      { b: "lockL", tip: [0.02, -0.2, -0.01], k: 90, c: 5, max: 28 },
      { b: "lockR", tip: [-0.02, -0.2, -0.01], k: 90, c: 5, max: 28 }
    ],
    stance: {
      hips: [0, -14, 3], spine: [0, 0, -3], chest: [-4, 4, -2], neck: [0, 4, 0], head: [2, 6, 2],
      sh: [0, 0, 0], uaL: [4, 0, -62], faL: [0, -28, 0], haL: [0, 0, 8], uaR: [-4, 0, -60], faR: [0, -42, 0], haR: [0, 0, 8],
      thL: [-14, 0, 7], skL: [18, 0, 0], thR: [0, 0, 5], skR: [4, 0, 0], ft: 0
    },
    clips: {
      /* bat la mesure du talon et de la tête, claque des doigts */
      idle: { dur: 4.8, loop: true, fn: function (u) {
        var b = sin(u * PI2 * 6), s = sin(u * PI2), e = Math.pow(max(0, b), 2), n = Math.pow(max(0, sin(u * PI2 - 0.7)), 3);
        return {
          hips: [0, -14 + 2 * s, 3 + 2.5 * s], pos: [0.01 * s, 0, 0], spine: [0, 0, -3 - 2 * s], chest: [-4, 4 + 3 * s, -2 - 2 * b], neck: [2 * e, 4, 0], head: [2 + 7 * e, 6 + 10 * n, 2 + 3 * s], sh: [0, 0, 2.5 * e],
          uaL: [4, 0, -62 + 2 * b], faL: [0, -28 - 4 * e, 0], uaR: [-4 - 24 * n, -18 * n, -60 + 8 * n], faR: [0, -42 - 50 * n, 0], haR: [0, 0, 8 + 22 * n * e],
          thL: [-14 - 5 * e, 0, 7], skL: [18 + 5 * e, 0, 0], ftL: 14 * e
        };
      } },
      /* repos des menus : joue doucement, guitare en main */
      solo: { dur: 4.8, loop: true, fn: function (u) {
        var b = sin(u * PI2 * 6), s = sin(u * PI2), e = Math.pow(max(0, b), 2);
        return {
          hips: [0, -10 + 3 * s, 3 + 3 * s], pos: [0.012 * s, 0, 0], spine: [-2, 0, -3 - 2 * s], chest: [-4, 2 * s, -2 * s], neck: [2 * e, 2, 0], head: [2 + 6 * e, 4 + 8 * s, 3 + 4 * s],
          uaL: NECK.ua, faL: [25, -130 + 6 * sin(u * PI2 * 2), 23], haL: NECK.ha, uaR: [18 + 5 * b, -44, -20], faR: [0, -83 - 4 * b, 0], haR: PICK.ha,
          thL: [-14 - 5 * e, 0, 7], skL: [18 + 5 * e, 0, 0], ftL: 14 * e
        };
      } },
      walk: { dur: 1, loop: true, fn: function (u) { return strut(u, 29, 46, 6, 4, 20, 0); } },
      run: { dur: 0.58, loop: true, fn: function (u) { return strut(u, 46, 82, 14, 22, 44, 0.06); } },

      /* Coup de guitare, à deux mains, tour de hanches */
      attack: { dur: 1.15, marks: { swing: 0.34, contact: 0.48 }, keys: [
        { t: 0 },
        { t: 0.26, ease: "out", root: -0.1, hips: [4, -38, 0], spine: [2, -20, 0], chest: [-2, -34, 0], neck: [0, 40, 0], head: [2, 42, 0], uaR: [30, 0, 22], faR: [0, -50, 40], haR: [0, 0, 10], uaL: [-30, -72, 10], faL: [0, -76, 20], thL: [-34, 0, 8], skL: [40, 0, 0], thR: [-8, 0, 8], skR: [34, 0, 0] },
        { t: 0.48, ease: "in", root: 1, hips: [8, 26, 0], spine: [6, 16, 0], chest: [4, 30, 0], neck: [-4, -26, 0], head: [-4, -28, 0], uaR: [-6, -14, -4], faR: [0, -10, 0], haR: [0, -4, 0], uaL: [-20, -50, -30], faL: [0, -70, 0], thL: [-44, 0, 6], skL: [44, 0, 0], thR: [22, 0, 6], skR: [18, 0, 0], ftR: 26 },
        { t: 0.66, ease: "out", root: 1, hips: [8, 40, 0], spine: [6, 24, 0], chest: [4, 44, 0], neck: [-4, -34, 0], head: [-4, -36, 0], uaR: [-10, -96, -20], faR: [0, -30, 0], haR: [0, -10, 0], uaL: [10, 0, -40], faL: [0, -40, 0], thL: [-46, 0, 6], skL: [48, 0, 0], thR: [22, 0, 6], skR: [22, 0, 0], ftR: 28 },
        { t: 0.92, root: 0.25, hips: [2, 0, 0], chest: [-2, 6, 0], uaR: [-14, -30, -40], faR: [0, -50, 0] },
        { t: 1.15, root: 0 }
      ] },

      /* Accord : moulinet du bras droit, l'onde part à l'attaque des cordes */
      far: { dur: 1.15, marks: { strum: 0.34 }, keys: [
        { t: 0 },
        { t: 0.18, ease: "out", hips: [-4, -6, 0], spine: [-6, 0, 0], chest: [-10, -10, 0], neck: [2, 6, 0], head: [0, 6, 0], uaL: NECK.ua, faL: NECK.fa, haL: NECK.ha, uaR: [0, 0, 62], faR: [0, -16, 20], haR: [0, 0, 10], thL: [-28, 0, 12], skL: [26, 0, 0], thR: [4, 0, 12], skR: [14, 0, 0] },
        { t: 0.34, ease: "in", hips: [8, 8, 0], spine: [8, 0, 0], chest: [4, 8, 0], neck: [2, -6, 0], head: [8, -8, 0], uaL: NECK.ua, faL: NECK.fa, haL: NECK.ha, uaR: PICK.ua, faR: PICK.fa, haR: PICK.ha, thL: [-38, 0, 12], skL: [42, 0, 0], thR: [2, 0, 12], skR: [26, 0, 0] },
        { t: 0.50, ease: "out", hips: [6, 12, 0], spine: [6, 0, 0], chest: [2, 12, 0], neck: [0, -8, 0], head: [2, -12, 0], uaL: NECK.ua, faL: NECK.fa, haL: NECK.ha, uaR: [30, -30, -34], faR: [0, -66, 0], haR: [0, 0, 6], thL: [-36, 0, 12], skL: [40, 0, 0], thR: [2, 0, 12], skR: [26, 0, 0] },
        { t: 0.86, uaL: [18, 14, -70], faL: [12, -90, 12] },
        { t: 1.15 }
      ] },

      /* Purple Rain : claque des doigts, moulinet, solo, puis à genoux face au ciel */
      special: { dur: 3.7, marks: { snap: 0.2, chord: 0.98, lick1: 1.3, lick2: 1.56, lick3: 1.82, rain: 2.24 }, keys: [
        { t: 0 },
        { t: 0.20, ease: "out", hips: [0, -14, 5], chest: [-8, 0, -4], head: [-6, 10, 6], uaR: [-10, 0, 56], faR: [0, -20, 20], haR: [0, 0, 26], uaL: [6, 0, -56], faL: [0, -30, 0] },
        { t: 0.55, hips: [4, 0, 0], spine: [4, 0, 0], chest: [2, 0, 0], neck: [4, 0, 0], head: [14, 0, 0], uaL: NECK.ua, faL: NECK.fa, haL: NECK.ha, uaR: PICK.ua, faR: PICK.fa, haR: PICK.ha, thL: [-20, 0, 14], skL: [22, 0, 0], thR: [-10, 0, 14], skR: [22, 0, 0] },
        { t: 0.82, ease: "io", hips: [-6, 0, 0], spine: [-6, 0, 0], chest: [-12, 0, 0], neck: [-2, 0, 0], head: [-8, 0, 0], uaL: NECK.ua, faL: NECK.fa, haL: NECK.ha, uaR: [0, 0, 72], faR: [0, -10, 10], haR: [0, 0, 16], thL: [-14, 0, 15], skL: [16, 0, 0], thR: [-2, 0, 15], skR: [12, 0, 0] },
        { t: 0.98, ease: "in", hips: [12, 0, 0], spine: [10, 0, 0], chest: [6, 0, 0], neck: [4, 0, 0], head: [14, 0, 0], uaL: NECK.ua, faL: NECK.fa, haL: NECK.ha, uaR: PICK.ua, faR: PICK.fa, haR: PICK.ha, thL: [-38, 0, 15], skL: [46, 0, 0], thR: [-30, 0, 15], skR: [46, 0, 0] },
        { t: 1.30, hips: [-4, -10, 6], spine: [-6, 0, -4], chest: [-10, -6, -4], neck: [-4, 0, 0], head: [-12, 6, 10], uaL: NECK.ua, faL: [25, -124, 23], haL: NECK.ha, uaR: [22, -44, -22], faR: [0, -87, 0], thL: [-22, 0, 14], skL: [30, 0, 0], thR: [-2, 0, 12], skR: [14, 0, 0] },
        { t: 1.56, hips: [-4, 10, -6], spine: [-6, 0, 4], chest: [-10, 6, 4], neck: [-4, 0, 0], head: [-12, -6, -10], uaL: NECK.ua, faL: [25, -116, 23], haL: NECK.ha, uaR: [12, -44, -18], faR: [0, -79, 0], thL: [-10, 0, 12], skL: [14, 0, 0], thR: [-22, 0, 14], skR: [32, 0, 0] },
        { t: 1.82, hips: [-4, -8, 5], spine: [-8, 0, -4], chest: [-12, -6, -4], neck: [-4, 0, 0], head: [-16, 4, 8], uaL: NECK.ua, faL: [25, -134, 23], haL: NECK.ha, uaR: [22, -44, -22], faR: [0, -87, 0], thL: [-22, 0, 14], skL: [30, 0, 0], thR: [-2, 0, 12], skR: [14, 0, 0] },
        { t: 2.04, ease: "in", hips: [-6, 0, 0], spine: [-8, 0, 0], chest: [-12, 0, 0], neck: [-4, 0, 0], head: [-12, 0, 0], uaL: NECK.ua, faL: NECK.fa, haL: NECK.ha, uaR: [0, 0, 70], faR: [0, -10, 10], haR: [0, 0, 16], thL: [-30, 0, 14], skL: [84, 0, 0], thR: [-20, 0, 14], skR: [80, 0, 0], ft: 30 },
        { t: 2.24, ease: "in", hips: [-20, 0, 0], spine: [-12, 0, 0], chest: [-14, 0, 0], neck: [-6, 0, 0], head: [-18, 0, 0], uaL: NECK.ua, faL: NECK.fa, haL: NECK.ha, uaR: PICK.ua, faR: PICK.fa, haR: PICK.ha, thL: [6, 0, 14], skL: [102, 0, 0], thR: [8, 0, 14], skR: [100, 0, 0], ft: 40 },
        { t: 2.42, ease: "out", hips: [-24, 0, 0], spine: [-14, 0, 0], chest: [-16, 0, 0], neck: [-6, 0, 0], head: [-20, 0, 0], uaL: NECK.ua, faL: NECK.fa, haL: NECK.ha, uaR: [0, 0, 40], faR: [0, -14, 14], haR: [0, 0, 24], thL: [10, 0, 14], skL: [102, 0, 0], thR: [12, 0, 14], skR: [100, 0, 0], ft: 40 },
        { t: 3.05, ease: "lin", hips: [-26, 0, 0], spine: [-14, 0, 0], chest: [-18, 0, 0], neck: [-6, 0, 0], head: [-22, 0, 4], uaL: NECK.ua, faL: NECK.fa, haL: NECK.ha, uaR: [0, 0, 50], faR: [0, -14, 14], haR: [0, 0, 28], thL: [12, 0, 14], skL: [102, 0, 0], thR: [14, 0, 14], skR: [100, 0, 0], ft: 40 },
        { t: 3.7 }
      ] },

      hit: { dur: 0.62, keys: [
        { t: 0 },
        { t: 0.10, ease: "out", pos: [0, 0, -0.08], hips: [-8, 10, 0], spine: [-10, 0, 0], chest: [-14, 16, 0], neck: [8, -10, 0], head: [14, -30, 10], uaL: [-20, 0, -20], uaR: [-30, 0, -10], fa: [0, -60, 0], ha: [0, 0, 24], thL: [-28, 0, 6], skL: [22, 0, 0] },
        { t: 0.30, pos: [0, 0, -0.05], hips: [12, 2, 0], spine: [12, 0, 0], chest: [8, 4, 0], neck: [2, 0, 0], head: [10, -6, -6], ua: [-30, -26, -50], fa: [0, -84, 0], thL: [-36, 0, 6], skL: [48, 0, 0], thR: [-20, 0, 6], skR: [36, 0, 0] },
        { t: 0.62 }
      ] },

      /* dernier rappel : à genoux, bras vers le public, puis le rideau tombe */
      defeat: { dur: 2.3, looseFeet: true, marks: { last: 0.7, fall: 1.62 }, keys: [
        { t: 0 },
        { t: 0.24, ease: "out", hips: [8, 12, 0], spine: [12, 0, 0], chest: [10, 6, 0], neck: [6, 0, 0], head: [16, -8, 0], ua: [-34, -40, -46], fa: [0, -96, 0], thL: [-30, 0, 6], skL: [44, 0, 0], thR: [-14, 0, 6], skR: [34, 0, 0] },
        { t: 0.62, ease: "in", hips: [0, 0, 0], spine: [4, 0, 0], chest: [2, 0, 0], neck: [2, 0, 0], head: [8, 0, 0], ua: [-14, 0, -40], fa: [0, -40, 0], thL: [-8, 0, 8], skL: [104, 0, 0], thR: [-6, 0, 8], skR: [102, 0, 0], ft: 40 },
        { t: 0.96, ease: "out", hips: [-10, 0, 0], spine: [-10, 0, 0], chest: [-14, 0, 0], neck: [-4, 0, 0], head: [-16, 0, 0], ua: [-10, 0, 32], fa: [0, -20, 14], ha: [0, 0, 24], thL: [2, 0, 8], skL: [104, 0, 0], thR: [4, 0, 8], skR: [102, 0, 0], ft: 40 },
        { t: 1.24, ease: "lin", hips: [-10, 0, 3], spine: [-10, 0, 0], chest: [-14, 0, 0], neck: [-4, 0, 0], head: [-14, 0, 8], ua: [-8, 0, 26], fa: [0, -24, 12], ha: [0, 0, 16], thL: [2, 0, 8], skL: [104, 0, 0], thR: [4, 0, 8], skR: [102, 0, 0], ft: 40 },
        { t: 1.62, ease: "in", hips: [2, 0, 80], spine: [6, 0, 4], chest: [4, 0, 2], neck: [2, 0, -4], head: [8, 0, -10], uaR: [0, -70, 6], faR: [0, -30, 0], uaL: [-10, -60, -10], faL: [0, -40, 0], thL: [-30, 0, -8], skL: [62, 0, 0], thR: [-40, 0, 0], skR: [70, 0, 0], ft: 34 },
        { t: 2.3, ease: "out", hips: [4, 0, 86], spine: [8, 0, 0], chest: [6, 0, 0], neck: [4, 0, -2], head: [10, 0, -4], uaR: [0, -86, 10], faR: [0, -24, 0], uaL: [0, -80, -42], faL: [0, -30, 0], thL: [-46, 0, -16], skL: [58, 0, 0], thR: [-20, 0, 4], skR: [66, 0, 0], ft: 36 }
      ] },

      /* solo de victoire : saute, gratte, tourne sur lui-même */
      victory: { dur: 3.2, loop: true, fn: function (u) {
        var b = sin(u * PI2 * 8), s = sin(u * PI2 * 2), j = u > 0.08 && u < 0.24 ? sin((u - 0.08) / 0.16 * Math.PI) : 0, T = u < 0.55 ? 0 : (1 - cos(Math.min(1, (u - 0.55) / 0.35) * Math.PI)) / 2;
        return {
          hips: [-4 + 6 * j, 360 * T, 4 * s], air: 0.34 * j, spine: [-5, 0, -3 * s], chest: [-8, 0, -4 * s], neck: [-2, 0, 0], head: [-6 + 6 * b * (1 - j), 0, 8 * s],
          uaL: NECK.ua, faL: [25, -124 + 9 * s, 23], haL: NECK.ha, uaR: [18 + 6 * b, -44, -20], faR: [0, -83 - 4 * b, 0], haR: PICK.ha,
          thL: [-18 - 40 * j, 0, 12], skL: [20 + 66 * j, 0, 0], thR: [-6 - 26 * j - 14 * T * (1 - T) * 4, 0, 12], skR: [14 + 70 * j + 40 * T * (1 - T) * 4, 0, 0], ft: 30 * j
        };
      } }
    },

    attack: function (k, m, a) {
      if (a.dist < 1.2) return { clip: "attack", lunge: 0.22, marks: {
        contact: function () { k.land(a); k.ring(a.x, 0.85, a.z, 0xffd45a, 0.8, 0.28, 0.035); k.ring(a.x, 0.85, a.z, 0xb45cff, 1.1, 0.36, 0.03, 0.04); k.notes(a.x - a.dx * 0.25, 0.9, a.z - a.dz * 0.25, 7, 1.0); k.stop(0.07); k.shake(0.08); }
      } };
      return { clip: "far", lunge: 0, marks: {
        strum: function () { k.notes(a.px + a.dx * 0.6, 0.85, a.pz + a.dz * 0.6, 3, 0.4); k.chord(m, a.x, 0.85, a.z, function () { k.land(a); k.notes(a.x, 0.95, a.z, 6, 0.9); k.ring(a.x, 0.85, a.z, 0xb45cff, 0.9, 0.3, 0.035); k.stop(0.05); k.shake(0.05); }); }
      } };
    },
    special: function (k, m, a) {
      function at() { return [a.px + sin(m.yaw) * 0.35, a.pz + cos(m.yaw) * 0.35]; }
      function lick() { var p = at(); k.notes(p[0], 1.0, p[1], 3, 0.6); k.ring(p[0], 0.95, p[1], 0xb45cff, 0.7, 0.3, 0.025); }
      return { clip: "special", fade: 0.12, cine: { title: "Purple Rain", color: "#a83dff", at: 2.2, tall: 0.6 }, marks: {
        snap: function () { var h = k.handPos(m, "handR"); k.sparks(h.x, h.y, h.z, 0xffd45a, 7, 0.6, 0.6, 0.35, 0.035); },
        chord: function () { var p = at(); k.clouds(a.px, a.pz, 2.6); k.notes(p[0], 1.0, p[1], 6, 0.9); k.ring(p[0], 0.95, p[1], 0xffd45a, 1.2, 0.4, 0.035); k.ring(p[0], 0.95, p[1], 0xb45cff, 1.7, 0.5, 0.03, 0.06); k.shake(0.07); },
        lick1: lick, lick2: lick, lick3: lick,
        rain: function () { a.lit = true; k.notes(a.px, 1.0, a.pz, 9, 1.3); k.ring(a.px, 0.14, a.pz, 0xb45cff, 2.6, 0.8, 0.05); k.ring(a.px, 0.14, a.pz, 0xe9ccff, 3.4, 1.0, 0.035, 0.12); k.dust(a.px, a.pz, 5, 0.4); k.shake(0.12); }
      } };
    },
    defeat: function (k, m) {
      return { marks: {
        last: function () { k.notes(m.tx, 1.0, m.tz, 5, 0.6); },
        fall: function () { k.dust(m.tx, m.tz, 7, 0.5); }
      } };
    },
    aura: function (tok, m, a) { return a && a.kind === "special" ? (a.lit ? 0.8 : 0.3) : tok && tok.rainActive && state.healingBlocked ? 0.22 : 0; }
  });

  /* ------------------------------ XIXZ ---------------------------------
     Gardien masqué. Calme, planté, gestes nets. Pacif est un passif : son
     champ suit ses pas (`field`), et `guard` se joue quand il amortit un
     coup porté à un allié. */

  LuxAnim.define("xixz", {
    height: tall(2.00), field: true,
    speed: { walk: 1.5, run: 2.5 }, runFrom: 4,
    stride: { walk: 1.41, run: 1.97 },
    look: { rim: [0.6, 0.45, 1.0], heat: [0.6, 0.25, 1.0], glow: 0xa766ff },
    solids: [
      { b: "foot", p: [0, -0.105, -0.07] }, { b: "toe", p: [0, -0.03, 0.05] }, { b: "shin", p: [0, 0, 0], r: 0.09 },
      { b: "hand", p: [0.03, 0, 0.03], r: 0.03 }, { b: "foreArm", p: [0, 0, 0], r: 0.055 },
      { b: "head", p: [0, 0.07, 0], r: 0.09 }, { b: "chest", p: [0, 0.05, 0.02], r: 0.1 }, { b: "hips", p: [0, 0, 0], r: 0.1 }
    ],
    stance: {
      hips: [2, 0, 0], spine: [0, 0, 0], chest: [-2, 0, 0], neck: [0, 0, 0], head: [2, 0, 0],
      sh: [0, 0, 0], ua: [0, 14, -56], fa: [0, -14, 0], ha: [0, 0, 0], thL: [-10, 0, 0], skL: [14, 0, 0], thR: [-4, 0, 0], skR: [10, 0, 0], ft: 0
    },
    clips: {
      /* respire, serre les poings, surveille à gauche puis à droite */
      idle: { dur: 6, loop: true, fn: function (u) {
        var b = sin(u * PI2 * 2), l = Math.pow(max(0, sin(u * PI2 - 0.6)), 3), r = Math.pow(max(0, sin(u * PI2 + 2.6)), 3), y = 26 * (l - r);
        return {
          hips: [2, 0, 0], spine: [-0.8 * b, y * 0.15, 0], chest: [-2 - 2 * b, y * 0.3, 0], neck: [0, y * 0.4, 0], head: [2 + b, y * 0.7, 0], sh: [0, 0, 2.5 * b],
          ua: [0, 14, -56 + 2.5 * b], fa: [0, -14 - 4 * b, 0], thL: [-10 - b, 0, 0], skL: [14 + 2 * b, 0, 0], thR: [-4 - b, 0, 0], skR: [10 + 2 * b, 0, 0]
        };
      } },
      walk: { dur: 1.05, loop: true, fn: function (u) { var p = gait(u, 26, 46, 10, 5, 16, 0), c = cos(u * PI2); p.hips = [3, -7 * c, 3 * sin(u * PI2)]; p.chest = [0, 10 * c, -3 * sin(u * PI2)]; p.head = [0, -4 * c, 0]; return p; } },
      run: { dur: 0.64, loop: true, fn: function (u) { return gait(u, 42, 78, 16, 20, 36, 0.05); } },

      /* Percussion : bouclier d'énergie écrasé sur l'ennemi */
      attack: { dur: 1.15, marks: { form: 0.16, contact: 0.44 }, keys: [
        { t: 0 },
        { t: 0.24, ease: "out", root: -0.15, hips: [2, 32, 0], spine: [0, 12, 0], chest: [-4, 22, 0], neck: [0, -28, 0], head: [2, -32, 0], uaL: [6, 20, -26], faL: [0, -104, 0], uaR: [-8, -46, -20], faR: [0, -40, 0], thL: [-30, 0, 0], skL: [36, 0, 0], thR: [-14, 0, 0], skR: [36, 0, 0] },
        { t: 0.44, ease: "in", root: 1, hips: [12, -28, 0], spine: [8, -10, 0], chest: [6, -18, 0], neck: [-8, 24, 0], head: [-10, 28, 0], uaL: [-6, -8, -4], faL: [0, 6, 0], haL: [0, 0, 50], uaR: [10, 20, -40], faR: [0, -80, 0], thL: [-50, 0, 0], skL: [48, 0, 0], thR: [24, 0, 0], skR: [16, 0, 0], ftR: 24 },
        { t: 0.64, ease: "out", root: 1, hips: [14, -32, 0], spine: [8, -12, 0], chest: [6, -20, 0], neck: [-8, 27, 0], head: [-10, 31, 0], uaL: [-6, -4, -4], faL: [0, 14, 0], haL: [0, 0, 56], uaR: [12, 20, -42], faR: [0, -84, 0], thL: [-52, 0, 0], skL: [52, 0, 0], thR: [26, 0, 0], skR: [16, 0, 0], ftR: 26 },
        { t: 0.9, root: 0.25, hips: [4, 6, 0], uaL: [-2, -6, -40], faL: [0, -30, 0] },
        { t: 1.15, root: 0 }
      ] },

      /* À distance : lance le bouclier d'un revers */
      far: { dur: 1.1, marks: { form: 0.12, throw: 0.36 }, keys: [
        { t: 0 },
        { t: 0.22, ease: "out", hips: [2, -36, 0], spine: [0, -16, 0], chest: [-2, -28, 0], neck: [0, 34, 0], head: [0, 38, 0], uaL: [-8, -96, -4], faL: [0, -84, 0], uaR: [6, 20, -40], faR: [0, -40, 0], thL: [-26, 0, 0], skL: [34, 0, 0], thR: [-14, 0, 0], skR: [34, 0, 0] },
        { t: 0.38, ease: "in", hips: [8, 24, 0], spine: [4, 10, 0], chest: [2, 20, 0], neck: [-4, -24, 0], head: [-4, -26, 0], uaL: [-4, -112, 2], faL: [0, 14, 0], haL: [0, 0, 6], uaR: [16, 30, -44], faR: [0, -40, 0], thL: [-40, 0, 0], skL: [40, 0, 0], thR: [12, 0, 0], skR: [16, 0, 0], ftR: 14 },
        { t: 0.58, ease: "out", hips: [8, 32, 0], spine: [4, 14, 0], chest: [2, 26, 0], neck: [-4, -32, 0], head: [-4, -34, 0], uaL: [0, -44, 2], faL: [0, 14, 0], uaR: [18, 30, -46], faR: [0, -40, 0], thL: [-40, 0, 0], skL: [42, 0, 0], thR: [14, 0, 0], skR: [16, 0, 0], ftR: 16 },
        { t: 1.1 }
      ] },

      /* Pacif : s'ancre au sol et tend la paume vers l'allié */
      special: { dur: 1.25, keys: [
        { t: 0 },
        { t: 0.10, ease: "out", hips: [10, 0, 0], spine: [4, 0, 0], chest: [2, 8, 0], neck: [-4, -4, 0], head: [-6, -4, 0], uaL: [-6, -72, 2], faL: [0, 8, 0], haL: [0, 0, 60], uaR: [6, -10, -40], faR: [0, -96, 0], thL: [-34, 0, 4], skL: [46, 0, 0], thR: [-18, 0, 4], skR: [40, 0, 0] },
        { t: 0.70, ease: "lin", hips: [11, 0, 0], spine: [4, 0, 0], chest: [2, 10, 0], neck: [-4, -5, 0], head: [-6, -5, 0], uaL: [-6, -74, 4], faL: [0, 10, 0], haL: [0, 0, 64], uaR: [6, -10, -42], faR: [0, -98, 0], thL: [-36, 0, 4], skL: [50, 0, 0], thR: [-20, 0, 4], skR: [44, 0, 0] },
        { t: 1.25 }
      ] },

      hit: { dur: 0.6, keys: [
        { t: 0 },
        { t: 0.10, ease: "out", pos: [0, 0, -0.05], hips: [-6, 10, 0], spine: [-8, 4, 0], chest: [-10, 12, 0], neck: [6, -8, 0], head: [12, -22, 6], ua: [-16, 0, -36], fa: [0, -40, 0], thL: [-22, 0, 0], skL: [20, 0, 0] },
        { t: 0.28, pos: [0, 0, -0.03], hips: [10, 2, 0], spine: [8, 0, 0], chest: [4, 4, 0], neck: [0, 0, 0], head: [2, -4, 0], ua: [-10, -20, -46], fa: [0, -70, 0], thL: [-30, 0, 0], skL: [42, 0, 0], thR: [-16, 0, 0], skR: [36, 0, 0] },
        { t: 0.6 }
      ] },

      /* tient debout, pose un genou, tend encore la main, puis s'éteint face contre terre */
      defeat: { dur: 2.4, looseFeet: true, marks: { knee: 0.5, fall: 1.75 }, keys: [
        { t: 0 },
        { t: 0.22, ease: "out", hips: [8, 8, 0], spine: [12, 0, 0], chest: [10, 0, 0], neck: [6, 0, 0], head: [14, 0, 0], ua: [-20, -20, -46], fa: [0, -70, 0], thL: [-24, 0, 0], skL: [36, 0, 0], thR: [-16, 0, 0], skR: [36, 0, 0] },
        { t: 0.50, ease: "in", hips: [10, 0, 0], spine: [12, 0, 0], chest: [8, 0, 0], neck: [6, 0, 0], head: [12, 0, 0], uaL: [-10, -20, -40], faL: [0, -40, 0], uaR: [4, 6, -58], faR: [0, -20, 0], thL: [-88, 0, 0], skL: [92, 0, 0], ftL: -14, thR: [-4, 0, 0], skR: [92, 0, 0], ftR: 40 },
        { t: 0.90, ease: "out", hips: [4, 0, 0], spine: [2, 0, 0], chest: [0, 10, 0], neck: [-4, 0, 0], head: [-8, 0, 0], uaL: [-8, -58, 0], faL: [0, 0, 0], haL: [0, 0, 40], uaR: [4, 6, -58], faR: [0, -20, 0], thL: [-84, 0, 0], skL: [88, 0, 0], ftL: -8, thR: [2, 0, 0], skR: [92, 0, 0], ftR: 40 },
        { t: 1.24, ease: "io", hips: [8, 0, 0], spine: [8, 0, 0], chest: [6, 4, 0], neck: [8, 0, 0], head: [20, 0, 4], uaL: [-4, -30, -44], faL: [0, -10, 0], uaR: [4, 6, -60], faR: [0, -14, 0], thL: [-84, 0, 0], skL: [90, 0, 0], ftL: -10, thR: [-2, 0, 0], skR: [92, 0, 0], ftR: 40 },
        { t: 1.75, ease: "in", hips: [84, 0, 0], spine: [2, 0, 0], chest: [0, 0, 0], neck: [-6, 0, 0], head: [-6, 10, 0], uaL: [0, 10, 40], faL: [0, -20, 0], uaR: [0, 10, -20], faR: [0, -20, 0], thL: [-10, 0, 4], skL: [20, 0, 0], thR: [-4, 0, 4], skR: [14, 0, 0], ft: 50 },
        { t: 2.4, ease: "out", hips: [88, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], neck: [-4, 14, 0], head: [-4, 30, 0], uaL: [0, 16, 50], faL: [0, 10, 0], uaR: [0, 16, -30], faR: [0, 10, 0], thL: [2, 0, 4], skL: [4, 0, 0], thR: [0, 0, 4], skR: [6, 0, 0], ft: 60 }
      ] },

      /* croise les bras, hoche la tête, puis lève le poing */
      victory: { dur: 4, loop: true, fn: function (u) {
        var w = Math.pow((1 - cos(u * PI2)) / 2, 2), r = 1 - w, n = Math.pow(max(0, sin(u * PI2 * 4)), 2) * r;
        return {
          hips: [0, 0, 0], spine: [-2, 0, 0], chest: [-8, -8 * w, 0], neck: [0, 0, 0], head: [-6 + 14 * n, 6 * w, 0], sh: [0, 0, 3],
          uaL: [-6, -30 * r + 10 * w, -44 - 6 * w], faL: [0, -92 * r - 30 * w, 0], uaR: [-6, -30 * r, -36 + 116 * w], faR: [0, -96 * r - 20 * w, 10 * w], ha: [0, 0, 0],
          thL: [-8, 0, 4], skL: [12, 0, 0], thR: [-8, 0, 4], skR: [12, 0, 0]
        };
      } }
    },

    attack: function (k, m, a) {
      var yaw = Math.atan2(a.dx, a.dz);
      if (a.dist < 1.2) return { clip: "attack", lunge: 0.2, marks: {
        form: function () { var h = k.handPos(m, "handL"); k.sparks(h.x, h.y, h.z, 0xc79bff, 8, 0.5, 0.5, 0.3, 0.035); a.lit = true; },
        contact: function () { k.land(a); k.plateHit(a.x - a.dx * 0.34, 0.9, a.z - a.dz * 0.34, yaw, 0.5); k.ring(a.x, 0.14, a.z, 0xa766ff, 1.3, 0.4, 0.04); k.stop(0.08); k.shake(0.1); }
      } };
      return { clip: "far", lunge: 0, marks: {
        form: function () { var h = k.handPos(m, "handL"); k.sparks(h.x, h.y, h.z, 0xc79bff, 8, 0.5, 0.5, 0.3, 0.035); a.lit = true; },
        throw: function () { k.plate(m, a.x - a.dx * 0.25, 0.9, a.z - a.dz * 0.25, function () { k.land(a); k.plateHit(a.x - a.dx * 0.34, 0.9, a.z - a.dz * 0.34, yaw, 0.42); k.stop(0.05); k.shake(0.06); }); }
      } };
    },
    special: function () { return { clip: "special", fade: 0.08, marks: {} }; },
    guard: function (k, m, a) { a.lit = true; k.ring(a.px, 0.14, a.pz, 0xa766ff, 1.5, 0.5, 0.04); return { clip: "special", fade: 0.06, marks: {} }; },
    defeat: function (k, m) {
      return { marks: {
        knee: function () { k.dust(m.tx, m.tz, 5, 0.4); },
        fall: function () { k.dust(m.tx, m.tz, 12, 0.9); k.shake(0.1); }
      } };
    },
    aura: function (tok, m, a) { return a && a.lit ? 0.55 : 0; }
  });
})();
