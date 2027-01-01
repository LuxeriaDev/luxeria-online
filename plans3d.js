/* =========================================================================
   Luxeria — le réalisateur des cinématiques (visuel seulement, aucune règle)
   -------------------------------------------------------------------------
   Chaque capacité a son découpage : quelques plans courts (portrait, contre-plongée,
   travelling, grue…) calés sur les instants de l'animation. Aucun plan n'ajoute de temps :
   la durée reste celle de l'animation, et un clic passe toujours.
     LuxPlans.monter(genre, S) -> montage        choisit les angles
     LuxPlans.pose(montage, t, V) -> image       { x, y, z, vx, vy, vz, fov, roulis, flou, fx, fy, fz }
     LuxPlans.sans(montage, t) -> { id: true }   pions effacés pendant ce plan : ils passeraient devant l'objectif
   S : { heros: {id, x, z, h, yaw}, cible: {id, x, z, h} | null, at, pan, dur, oeil: {x, z},
         boites: [[x0, y0, z0, x1, y1, z1, reste debout]…], plein(x, y, z) -> décor solide, pions: [{id, x, z}…] }
   V : positions du moment, { heros: {x, y, z}, cible: {x, y, z} | null }
   Pour chaque plan, plusieurs angles sont essayés. Un mur devant le sujet coûte un peu (il
   s'abaisse, board3d.js), un arbre ou un pion beaucoup, un corps collé à l'objectif aussi.
   Toute la séquence reste du même côté de l'action (règle des 180°).
   ========================================================================= */
(function () {
  "use strict";

  var PI = Math.PI;
  function borne(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function doux(u) { u = borne(u); return u * u * (3 - 2 * u); }
  function mel(a, b, u) { return a + (b - a) * u; }
  function angle(d) { return Math.atan2(Math.sin(d), Math.cos(d)); }

  /* ---------------- découpages ----------------
     Un plan : t (début), lie (fondu depuis le plan précédent, 0 = coupe franche), a → b (début → fin), coup [instant, recul].
     Une image : az (angle depuis l'avant du héros ; `dos` : depuis derrière lui, dans l'axe de la cible ; `face` : autour de
     la cible, depuis le héros), R (distance), y (hauteur de l'objectif), l (hauteur visée), fov, roulis.
     sur : ce qu'on tourne autour ; vise : ce qu'on regarde ; flou : force du flou d'arrière-plan (1 par défaut).
     Hauteurs en part de la taille du héros (h), distances à l'échelle de sa taille (k). */
  function P(t, lie, a, b, o) { return Object.assign({ t: t, lie: lie, a: a, b: b, sur: "heros", vise: "heros", ref: "yaw", flou: 1 }, o || {}); }
  var CIBLE = { sur: "cible", vise: "cible", ref: "face" };
  function grue(t, h, loin, haut) { return P(t, 0.42, { az: 0.4, R: 2.9, y: 1.2, l: 0.5 * h, fov: 46 }, { az: 0.75, R: loin, y: haut, l: 0.45, fov: 50 }, { flou: 0.3, tous: true }); }

  /* Les gestes ne sont pas symétriques : côté où l'on voit le mieux le visage (1 : sa gauche). */
  var COTE = { glace: -1, reflet: -1, soin: -1 };

  var DECOUPAGES = {
    /* BRAUT se frappe la poitrine face à nous, puis rugit vers le ciel : de trois quarts : de face et d'en bas, son torse cacherait sa tête */
    defi: function (h, k) { return [
      P(0, 0, { az: 0.8, R: 2.7 * k, y: 0.62 * h, l: 0.55 * h, fov: 42 }, { az: 0.16, R: 1.8 * k, y: 0.42 * h, l: 0.6 * h, fov: 44 }),
      P(1.36, 0, { az: -1.0, R: 1.75 * k, y: 0.55 * h, l: 0.69 * h, fov: 46, r: 0.05 }, { az: -0.66, R: 1.5 * k, y: 0.98 * h, l: 0.72 * h, fov: 46, r: 0.015 }, { coup: [1.66, 0.3] })
    ]; },
    /* SCRAB prend le froid dans ses mains ; la caméra part avec la glace jusqu'à sa cible */
    glace: function (h, k, c) { return [
      P(0, 0, { az: 1.0, R: 2.2 * k, y: 0.5 * h, l: 0.58 * h, fov: 42 }, { az: 0.55, R: 1.75 * k, y: 0.48 * h, l: 0.62 * h, fov: 42 }),
      P(1.18, 0.38, { az: 0.75, R: 2.7, y: 0.75, l: 0.5 * c, fov: 44 }, { az: 0.5, R: 2.3, y: 0.55, l: 0.53 * c, fov: 42 }, CIBLE)
    ]; },
    /* VINI se referme, puis se redresse dans un tour de caméra et brille */
    reflet: function (h, k) { return [
      P(0, 0, { az: 0.08, R: 2.5 * k, y: 0.46 * h, l: 0.54 * h, fov: 42 }, { az: 0.28, R: 1.95 * k, y: 0.46 * h, l: 0.58 * h, fov: 42 }),
      P(0.96, 0.42, { az: 0.9, R: 2.2 * k, y: 0.5 * h, l: 0.56 * h, fov: 42 }, { az: 0.3, R: 2.1 * k, y: 0.36 * h, l: 0.55 * h, fov: 44 }, { coup: [1.42, 0.35] })
    ]; },
    /* JAY plante sa graine sous notre nez ; la vue s'élève quand l'aura s'ouvre */
    aura: function (h, k) { return [
      P(0, 0, { az: 0.55, R: 2.3 * k, y: 0.5 * h, l: 0.55 * h, fov: 42 }, { az: 0.3, R: 1.95 * k, y: 0.42 * h, l: 0.56 * h, fov: 42 }),
      P(0.9, 0.3, { az: 0.22, R: 1.95 * k, y: 0.24 * h, l: 0.66 * h, fov: 46 }, { az: 0.08, R: 1.7 * k, y: 0.22 * h, l: 0.66 * h, fov: 46 }),
      grue(1.58, h, 4.6, 2.8)
    ]; },
    /* A.D. prépare sa seringue ; puis par-dessus son épaule, vers l'allié */
    soin: function (h, k, c, S) { return [
      P(0, 0, { az: 0.65, R: 2.25 * k, y: 0.5 * h, l: 0.56 * h, fov: 42 }, { az: 0.22, R: 1.75 * k, y: 0.5 * h, l: 0.66 * h, fov: 42 }),
      S.cible ? P(1.32, 0.4, { az: 0.66, R: 1.7, y: 1.02 * h, l: 0.6 * c, fov: 44 }, { az: 0.52, R: 1.5, y: 0.96 * h, l: 0.6 * c, fov: 41 }, { vise: "cible", ref: "dos", tous: true })
        : P(1.32, 0.4, { az: -0.1, R: 2.0 * k, y: 0.4 * h, l: 0.58 * h, fov: 42 }, { az: 0.2, R: 2.4 * k, y: 0.6 * h, l: 0.56 * h, fov: 42 })
    ]; },
    /* CAZOU s'élève et tend ses fils ; puis de côté : la marionnette s'envole */
    fil: function (h, k) { return [
      P(0, 0, { az: 0.55, R: 2.4 * k, y: 0.36 * h, l: 0.56 * h, fov: 44 }, { az: 0.2, R: 1.95 * k, y: 0.28 * h, l: 0.62 * h, fov: 46 }),
      P(0.96, 0, { az: 0, R: 3.9, y: 1.7, l: 1.0, fov: 46 }, { az: 0.12, R: 3.7, y: 1.2, l: 1.0, fov: 46 }, { sur: "deux", vise: "deux", ref: "cote", flou: 0.5, tous: true })
    ]; },
    /* FAKIE plante son tube ; puis de côté : deux portails, et chacun ressort à la place de l'autre */
    permutation: function (h, k) { return [
      P(0, 0, { az: 0.6, R: 2.3 * k, y: 0.5 * h, l: 0.52 * h, fov: 42 }, { az: 0.28, R: 1.9 * k, y: 0.36 * h, l: 0.54 * h, fov: 44 }),
      P(0.9, 0, { az: 0, R: 3.7, y: 1.6, l: 0.95, fov: 46 }, { az: 0.14, R: 3.5, y: 1.15, l: 0.95, fov: 46 }, { sur: "deux", vise: "deux", ref: "cote", flou: 0.4, tous: true, coup: [1.3, 0.3] })
    ]; },
    /* ABYSS : le pied qui frappe, l'eau qui monte, puis le colosse de cristal vu du sol */
    armure: function (h, k) { return [
      P(0, 0, { az: 0.75, R: 2.2 * k, y: 0.2 * h, l: 0.4 * h, fov: 48 }, { az: 0.55, R: 2.05 * k, y: 0.22 * h, l: 0.48 * h, fov: 48 }),
      P(0.6, 0.4, { az: 0.35, R: 2.35 * k, y: 0.46 * h, l: 0.56 * h, fov: 44 }, { az: -0.1, R: 2.25 * k, y: 0.6 * h, l: 0.6 * h, fov: 44 }),
      P(1.5, 0, { az: -0.42, R: 1.8 * k, y: 0.24 * h, l: 0.56 * h, fov: 48, r: -0.045 }, { az: -0.12, R: 1.6 * k, y: 0.22 * h, l: 0.57 * h, fov: 48 }, { coup: [1.95, 0.2] })
    ]; },
    /* PRINCE : le regard, le riff coupé en rythme, puis la pluie sur tout le champ de bataille */
    concert: function (h, k) { return [
      P(0, 0, { az: 0.65, R: 2.0 * k, y: 0.6 * h, l: 0.6 * h, fov: 40 }, { az: 0.2, R: 1.5 * k, y: 0.64 * h, l: 0.68 * h, fov: 40 }),
      P(0.96, 0, { az: -0.38, R: 2.15 * k, y: 0.2 * h, l: 0.56 * h, fov: 52, r: 0.06 }, { az: -0.12, R: 2.0 * k, y: 0.18 * h, l: 0.58 * h, fov: 52, r: 0.03 }),
      P(1.56, 0, { az: 0.55, R: 1.8 * k, y: 0.5 * h, l: 0.57 * h, fov: 42, r: -0.05 }, { az: 0.3, R: 1.65 * k, y: 0.5 * h, l: 0.59 * h, fov: 42, r: -0.02 }),
      grue(2.18, h, 5.4, 3.4)
    ]; },
    /* KOGA tombe et laisse une case derrière lui */
    semence: function (h, k) { return [
      P(0, 0, { az: 0.55, R: 2.5 * k, y: 0.5 * h, l: 0.52 * h, fov: 42 }, { az: 0.25, R: 2.1 * k, y: 0.4 * h, l: 0.55 * h, fov: 44 }),
      P(1.0, 0.45, { az: 0.45, R: 2.7, y: 1.35, l: 0.4, fov: 44 }, { az: 0.85, R: 3.1, y: 2.0, l: 0.3, fov: 44 }, { tous: true })
    ]; },
    /* un chef se transforme (mode Histoire) : on recule quand sa force éclate */
    eveil: function (h, k) { return [
      P(0, 0, { az: 0.6, R: 2.4 * k, y: 0.6 * h, l: 0.55 * h, fov: 42 }, { az: 0.25, R: 1.8 * k, y: 0.5 * h, l: 0.62 * h, fov: 42 }),
      P(0.84, 0, { az: -0.2, R: 1.9 * k, y: 0.22 * h, l: 0.6 * h, fov: 50, r: 0.05 }, { az: 0.1, R: 2.1 * k, y: 0.34 * h, l: 0.58 * h, fov: 50 }, { coup: [0.9, 0.4] })
    ]; },
    /* un champion parle : on s'approche doucement, sa réplique s'écrit sous lui */
    parole: function (h, k) { return [P(0, 0, { az: 0.5, R: 2.6 * k, y: 0.6 * h, l: 0.5 * h, fov: 40 }, { az: 0.26, R: 2.25 * k, y: 0.55 * h, l: 0.52 * h, fov: 40 })]; },
    /* les autres : le visage, puis on tombe sur la cible au moment où le coup arrive… */
    cible: function (h, k, c, S) { return [
      P(0, 0, { az: 0.6, R: 2.25 * k, y: 0.5 * h, l: 0.56 * h, fov: 42 }, { az: 0.3, R: 1.9 * k, y: 0.46 * h, l: 0.6 * h, fov: 42 }),
      P(Math.max(0.5, S.pan - 0.06), 0, { az: 0.72, R: 3.2, y: 0.9, l: 0.5 * c, fov: 44 }, { az: 0.5, R: 2.3, y: 0.6, l: 0.53 * c, fov: 42 }, CIBLE)
    ]; },
    /* …ou de profil, lui et la case qu'il fait naître (CALIX) */
    creation: function (h, k, c, S) { return [
      P(0, 0, { az: 0.6, R: 2.25 * k, y: 0.5 * h, l: 0.56 * h, fov: 42 }, { az: 0.3, R: 1.9 * k, y: 0.46 * h, l: 0.6 * h, fov: 42 }),
      P(Math.max(0.5, S.pan - 0.06), 0, { az: 0.24, R: 3.3, y: 1.45, l: 0.82, fov: 46 }, { az: 0.08, R: 2.9, y: 1.1, l: 0.84, fov: 46 }, { sur: "deux", vise: "deux", ref: "cote", flou: 0.5, tous: true })
    ]; },
    /* …ou la caméra court avec lui jusqu'à elle (RANIUM) */
    course: function (h, k, c, S) { return [
      P(0, 0, { az: 0.6, R: 2.2 * k, y: 0.5 * h, l: 0.57 * h, fov: 42 }, { az: 0.3, R: 1.8 * k, y: 0.46 * h, l: 0.61 * h, fov: 42 }),
      P(Math.max(0.5, S.pan - 0.1), 0.36, { az: 0.75, R: 2.7, y: 0.8, l: 0.5 * c, fov: 44 }, { az: 0.5, R: 2.3, y: 0.6, l: 0.53 * c, fov: 42 }, CIBLE)
    ]; },
    /* …ou le champ de bataille */
    vaste: function (h, k, c, S) { return [
      P(0, 0, { az: 0.6, R: 2.3 * k, y: 0.5 * h, l: 0.56 * h, fov: 42 }, { az: 0.3, R: 1.9 * k, y: 0.42 * h, l: 0.6 * h, fov: 42 }),
      grue(Math.max(0.6, S.at + 0.12), h, 4.2, 2.5)
    ]; }
  };

  /* ---------------- une image ---------------- */

  function lieu(qui, V) {
    var H = V.heros, C = V.cible || H;
    return qui === "cible" ? C : qui === "deux" ? { x: (H.x + C.x) / 2, y: ((H.y || 0) + (C.y || 0)) / 2, z: (H.z + C.z) / 2, e: Math.hypot(C.x - H.x, C.z - H.z) } : H;
  }
  /* angle dans le monde d'une image du plan p */
  function cap(p, q, M, V) {
    var H = V.heros, C = V.cible || H, axe = C === H || Math.hypot(C.x - H.x, C.z - H.z) < 0.1 ? M.yaw : Math.atan2(C.x - H.x, C.z - H.z);
    var base = p.ref === "yaw" ? M.yaw : p.ref === "cote" ? axe + p.s * PI / 2 : axe + PI;      // dos et face : du côté du héros
    return base + p.s * (q.az + p.d);
  }
  /* image du plan p à l'instant t */
  function image(p, t, M, V) {
    var u = doux((t - p.t) / Math.max(0.3, p.fin - p.t)), a = p.a, b = p.b, O = lieu(p.sur, V), W = lieu(p.vise, V);
    var th = mel(cap(p, a, M, V), cap(p, b, M, V), u), R = mel(a.R, b.R, u) + (O.e || 0) * 0.45, y = mel(a.y, b.y, u) + p.dy;
    if (p.coup && t > p.coup[0]) R += p.coup[1] * (1 - Math.exp(-(t - p.coup[0]) * 9));       // recul au moment fort
    var q = {
      x: O.x + Math.sin(th) * R, y: Math.max(0.24, y + (O.y || 0) * 0.35), z: O.z + Math.cos(th) * R, vx: W.x, vy: mel(a.l, b.l, u) + (W.y || 0) * 0.9 + p.dy * 0.12, vz: W.z,
      fov: mel(a.fov, b.fov, u), roulis: p.s * mel(a.r || 0, b.r || 0, u), flou: p.flou, fx: W.x, fy: mel(a.l, b.l, u) + (W.y || 0), fz: W.z
    };
    /* portrait : le haut de sa tête reste sous la bande noire (11 % en haut et en bas, style3d.css) */
    if (!p.tous && p.vise !== "deux") {
      var D = Math.hypot(q.x - W.x, q.z - W.z) || 1, haut = (p.vise === "cible" && V.cible ? M.c : M.h) + (W.y || 0);
      q.vy = Math.max(q.vy, q.y + D * Math.tan(Math.atan((haut - q.y) / D) - Math.atan(Math.tan(q.fov * PI / 360) * 0.68)));
    }
    return q;
  }
  var CLES = ["x", "y", "z", "vx", "vy", "vz", "fov", "roulis", "flou", "fx", "fy", "fz"];

  function pose(M, t, V) {
    var L = M.plans, i = L.length - 1; while (i > 0 && t < L[i].t) i--;
    var p = L[i], q = image(p, t, M, V), w = p.lie ? doux((t - p.t) / p.lie) : 1;
    if (i && w < 1) {
      var o = image(L[i - 1], t, M, V), n = {};
      CLES.forEach(function (c) { n[c] = mel(o[c], q[c], w); });
      var meme = L[i - 1].vise === p.vise, k = meme ? -1 : 1, x0 = k * (o.vx - o.x), z0 = k * (o.vz - o.z), x1 = k * (q.vx - q.x), z1 = k * (q.vz - q.z);
      var A = Math.atan2(x0, z0), an = A + angle(Math.atan2(x1, z1) - A) * w, R = mel(Math.hypot(x0, z0), Math.hypot(x1, z1), w);
      /* même sujet : on tourne autour de lui ; autre sujet : la caméra pivote et file vers lui */
      if (meme) { n.x = n.vx + Math.sin(an) * R; n.z = n.vz + Math.cos(an) * R; }
      else { n.vx = n.x + Math.sin(an) * R; n.vz = n.z + Math.cos(an) * R; n.vy = n.y + mel(o.vy - o.y, q.vy - q.y, w); }
      q = n;
    }
    /* caméra tenue à la main : à peine, mais l'image respire */
    q.x += 0.010 * Math.sin(t * 2.3 + 1) + 0.005 * Math.sin(t * 5.1); q.y += 0.008 * Math.sin(t * 2.9 + 2) + 0.004 * Math.sin(t * 6.3); q.z += 0.010 * Math.sin(t * 1.9 + 4);
    return q;
  }

  /* ---------------- choix des angles ---------------- */

  /* le segment A → B rencontre-t-il la boîte b ? */
  function perce(ax, ay, az, bx, by, bz, b) {
    var t0 = 0, t1 = 0.97, A = [ax, ay, az], D = [bx - ax, by - ay, bz - az];
    for (var i = 0; i < 3; i++) {
      if (Math.abs(D[i]) < 1e-6) { if (A[i] < b[i] || A[i] > b[i + 3]) return false; continue; }
      var p = (b[i] - A[i]) / D[i], q = (b[i + 3] - A[i]) / D[i];
      t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); if (t0 > t1) return false;
    }
    return true;
  }

  /* un pion devant l'objectif ou au premier plan. tous : plan large, seul le milieu de l'image compte */
  function devant(q, x, z, S, tous) {
    var dx = q.vx - q.x, dz = q.vz - q.z, L = Math.hypot(dx, dz) || 1, X = x - q.x, Z = z - q.z, al = (X * dx + Z * dz) / L, la = Math.abs(X * dz - Z * dx) / L;
    return Math.hypot(X, Z) < 1 || al > 0 && al < L - 0.4 && la < (tous ? 0.42 : al * Math.tan(q.fov * PI / 360) * (S.aspect || 2) + 0.45);
  }

  /* un voisin dont la tête sort de l'image : mieux vaut personne qu'un corps sans tête */
  function coupe(q, p, S) {
    var dx = q.vx - q.x, dz = q.vz - q.z, L = Math.hypot(dx, dz) || 1, X = p.x - q.x, Z = p.z - q.z, al = (X * dx + Z * dz) / L, la = Math.abs(X * dz - Z * dx) / L, f = Math.tan(q.fov * PI / 360);
    return al > 0.2 && al < L + 0.6 && la < al * f * (S.aspect || 2) + 0.3 && (p.h || 1.5) - q.y - (q.vy - q.y) * al / L > al * f * 0.98;
  }

  /* ce qui gêne une image : plus c'est grand, moins on la veut. sauf : pions voulus dans le champ. */
  function gene(q, sujets, S, sauf, tous) {
    var g = q.y < 0.2 ? 3 : 0;
    if (S.plein && (S.plein(q.x, q.y - 0.3, q.z) || S.plein(q.x, q.y + 0.2, q.z))) g += 4;
    S.boites.forEach(function (b) { if (q.x > b[0] - 0.2 && q.x < b[3] + 0.2 && q.z > b[2] - 0.2 && q.z < b[5] + 0.2 && q.y < b[4] + 0.15) g += b[6] ? 4 : 0.25; });
    sujets.forEach(function (c) {
      [[0.84, 1], [0.5, 1], [0.12, 0.3]].forEach(function (k) {
        var y = c.h * k[0], i, f, n = 0;
        S.boites.forEach(function (b) { if (n < 1.5 && perce(q.x, q.y, q.z, c.x, y, c.z, b)) n = Math.max(n, b[6] ? 1.5 : 0.12); });
        for (i = 1; S.plein && n < 1.5 && i < 9; i++) { f = i / 9.5; if (S.plein(q.x + (c.x - q.x) * f, q.y + (y - q.y) * f, q.z + (c.z - q.z) * f)) n = 1.5; }
        g += n * k[1];
      });
    });
    S.pions.forEach(function (p) {
      if (sauf[p.id]) return;
      if (devant(q, p.x, p.z, S, tous)) g += tous ? 0.9 : 0.22;
      else if (tous && Math.hypot(p.x - q.x, p.z - q.z) < 0.62 * Math.hypot(q.vx - q.x, q.vz - q.z) && devant(q, p.x, p.z, S)) g += 1.1;      // plan large : pas de dos énorme au bord
    });
    return g;
  }

  var ECARTS = [0, 0.2, -0.2, 0.42, -0.42, 0.7, -0.7, 1.05, -1.05], HAUTS = [0, 0.35, 0.9];

  function monter(genre, S) {
    var H = S.heros, h = H.h, k = h / 1.5, c = S.cible ? S.cible.h : h, V = { heros: H, cible: S.cible }, best = null;
    [1, -1].forEach(function (s) {
      var L = (DECOUPAGES[genre] || DECOUPAGES[S.pan && S.cible ? "cible" : "vaste"])(h, k, c, S), M = { genre: genre, yaw: H.yaw, h: h, c: c, plans: L, cout: COTE[genre] === -s ? 0.35 : 0 };
      L.forEach(function (p, i) {
        p.fin = L[i + 1] ? L[i + 1].t : S.dur; p.s = s;
        var su = p.vise === "cible" && S.cible ? [S.cible] : p.vise === "deux" && S.cible ? [H, S.cible] : [H], sauf = {}, top = null;
        su.forEach(function (q) { sauf[q.id] = 1; }); if (p.ref !== "yaw") sauf[H.id] = 1;      // la caméra vient de le quitter, ou regarde par-dessus son épaule
        ECARTS.forEach(function (d) {
          HAUTS.forEach(function (y) {
            p.d = d; p.dy = y;
            var g = Math.abs(d) * 0.45 + y * 0.6 + (p.ref === "yaw" ? Math.max(0, Math.abs(p.b.az + d) - 0.62) * 1.6 : 0), n = 0;      // un visage se voit de face
            [0.05, 0.5, 1].forEach(function (u) { if (top && g + n / 3 >= top.g) return; n += gene(image(p, p.t + (p.fin - p.t) * u, M, V), su, S, sauf, p.tous); });
            g += n / 3;
            if (!i && S.oeil) { var q = image(p, 0, M, V); g += Math.abs(angle(Math.atan2(q.x - H.x, q.z - H.z) - Math.atan2(S.oeil.x - H.x, S.oeil.z - H.z))) * 0.08; }
            if (!top || g < top.g) top = { g: g, d: d, y: y };
          });
        });
        p.d = top.d; p.dy = top.y; M.cout += top.g; p.sans = {};
        [0, 0.33, 0.66, 1].forEach(function (u) { var q = image(p, p.t + (p.fin - p.t) * u, M, V); S.pions.forEach(function (o) { if (!sauf[o.id] && (devant(q, o.x, o.z, S, p.tous) || coupe(q, o, S))) p.sans[o.id] = true; }); });
      });
      if (!best || M.cout < best.cout) best = M;
    });
    return best;
  }

  /* pions effacés à cet instant ; pendant un fondu entre deux plans, le changement se fait au plus fort du mouvement */
  function sans(M, t) { var L = M.plans, i = L.length - 1; while (i > 0 && t < L[i].t + L[i].lie * 0.5) i--; return L[i].sans; }

  window.LuxPlans = { monter: monter, pose: pose, sans: sans, gene: gene, devant: devant, DECOUPAGES: DECOUPAGES };
})();
