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
    look: { metal: 0, rough: 0.82, saturation: 1.12, rim: [0.55, 0.42, 0.75], heat: [1.0, 0.3, 0.04], glow: 0xff6a14 },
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
    height: 1.34, aimed: true,
    speed: { walk: 2.0, run: 3.8 }, runFrom: 4,
    stride: { walk: 1.13, run: 1.38 },
    look: { metal: 0, rough: 0.7, saturation: 1.08, rim: [0.35, 0.65, 1.0], heat: [0.12, 0.6, 1.0], glow: 0x2fa8ff },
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
})();
