/* =========================================================================
   Luxeria — couche de vie des champions (vue 3D)
   -------------------------------------------------------------------------
   S'ajoute à l'animation en cours, à chaque image : élan et freinage, virages,
   regard, essoufflement, fatigue, sursauts, mèches et pompons. Affichage
   seulement : ce fichier ne lit ni ne modifie aucune règle.

   La vue remplit acteur.vie avant acteur.update() :
     v      vitesse au sol (cases/s)         tour   rotation du corps (rad/s)
     vers   { x, y, z } à regarder, ou null  libre  0 à 1 : part laissée au regard (0 = le geste décide)
     fatigue, pret, inquiet, sonne, poison   de 0 à 1
     fige   vrai : gelé, plus rien ne bouge
   LuxVie.choc(acteur, dx, dz, force) : coup ou souffle, direction dans le monde.

   Dans heroes3d.js :
     vie  { vif, buste, penche, saccade }    tempérament : vivacité du regard, part du buste,
                                             tête penchée, regard par à-coups (machine)
     mou  [{ b, a, t, r, k, c, max }]        partie souple sans os : os porteur, attache, pointe,
                                             rayon du fuseau (repère du modèle, hauteur 1), ressort
   ========================================================================= */
(function () {
  "use strict";
  if (!window.LuxAnim) return;

  var D = Math.PI / 180, T = null;                 // T : objets de calcul, créés une fois
  function outils() {
    var V = THREE.Vector3, Q = THREE.Quaternion;
    return T || (T = { p: new V(), h: new V(), o: new V(), ax: new V(), q: new Q(), i: new Q(), w: new Q(), m: new THREE.Matrix4() });
  }
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lisse(a, b, x) { x = borne((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }

  /* Ressort amorti : k raideur, c frein. Le dépassement donne le petit rebond de fin de geste. */
  function ressort(s, but, k, c, dt) {
    for (var t = Math.min(dt, 0.1); t > 1e-5; t -= 0.0167) {
      var h = Math.min(t, 0.0167);
      s.v = (s.v + (but - s.x) * k * h) * Math.exp(-c * h); s.x += s.v * h;
    }
    return s.x;
  }

  function neuf(a) {
    function s() { return { x: 0, v: 0 }; }
    var L = (a.def.mou || []).map(function (q, i) {
      var os = a.mesh.skeleton.bones.indexOf(a.bones[q.b]);
      return { q: q, b: a.bones[q.b], tip: new THREE.Vector3().fromArray(q.t).applyMatrix4(a.mesh.skeleton.boneInverses[os]), p: new THREE.Vector3(), v: new THREE.Vector3(), on: false, u: a.u.uMouD.value[i] };
    });
    return { tangue: s(), roule: s(), tete: s(), menton: s(), buste: s(), v: 0, souffle: 0, phase: Math.random() * 6, t: Math.random() * 20, f: 0, pr: 0, i: 0, so: 0, po: 0, libre: 0, but: { y: 0, x: 0 }, mou: L };
  }

  /* Tourne un os autour d'un axe du corps (et non du sien) : `w` porte l'orientation de ses parents. */
  function pivote(b, w, ax, angle) {
    T.i.copy(w).invert(); T.ax.copy(ax).applyQuaternion(T.i);
    b.quaternion.premultiply(T.q.setFromAxisAngle(T.ax, angle));
  }

  var CHAINE = [["spine", 0.10, 0.05], ["chest", 0.20, 0.10], ["neck", 0.28, 0.35], ["head", 0.42, 0.50]];

  /* Appelé par acteur.update(), juste après la pose de l'animation. */
  function pose(a, dt) {
    var o = a.vie, S = a._vie || (a._vie = neuf(a)), B = a.bones, C = a.def.vie || {}, k, i;
    outils();
    if (o.fige) dt = 0;
    S.t += dt;

    /* élan et freinage : tout le corps bascule autour de ses pieds, puis se rétablit */
    var acc = dt > 0 ? borne(((o.v || 0) - S.v) / dt, -16, 16) : 0; S.v = o.v || 0;
    var calme = LuxVie.calme, poids = C.poids || 1;
    ressort(S.tangue, calme ? 0 : borne(acc * 0.016, -0.20, 0.15) / Math.sqrt(poids), 95 / poids, 9, dt);
    ressort(S.roule, calme ? 0 : borne(-(o.tour || 0) * (0.25 + (o.v || 0)) * 0.020, -0.17, 0.17), 80 / poids, 10, dt);
    k = 1 - Math.exp(-3 * dt);
    S.f += ((o.fatigue || 0) - S.f) * k; S.so += ((o.sonne || 0) - S.so) * k; S.po += ((o.poison || 0) - S.po) * k; S.pr += ((o.pret || 0) - S.pr) * 2 * k; S.i += ((o.inquiet || 0) - S.i) * 2 * k;
    a.root.rotation.x = S.tangue.x + (S.f * 1.5 + S.po * 1.2 - S.i * 4 * Math.min(1, 1.4 - S.f)) * D;
    a.root.rotation.z = S.roule.x + (S.po * 2.4 * Math.sin(S.t * 1.5) + S.so * 3.2 * Math.sin(S.t * 2.3)) * D;

    /* essoufflement : il monte avec l'effort et retombe doucement ; un blessé reste haletant */
    S.souffle = borne(S.souffle + dt * ((o.effort || 0) - 0.13), S.f * 0.6, 1);
    S.phase += dt * (2.6 + 4.2 * S.souffle);
    var r = Math.sin(S.phase) * S.souffle, L = S.libre += ((o.libre || 0) - S.libre) * (1 - Math.exp(-9 * dt)), P = Math.min(1, L + 0.25);
    function plie(n, x, z) { if (x) B[n].rotateX(x * D); if (z) B[n].rotateZ(z * D); }
    var tr = S.i > 0.05 ? Math.sin(S.t * 41) * S.i * 0.5 : 0, cx = Math.sin(S.t * 4.3) * S.so, cz = Math.cos(S.t * 4.3) * S.so;
    plie("spine", (7.5 * S.f - 2.5 * S.pr + 3 * S.po) * P - 1.4 * r, tr + 2 * cz);
    plie("chest", (6.5 * S.f - 5 * S.pr + 2 * S.i + 2 * S.po) * P - 3.4 * r, tr);
    plie("neck", (3 * S.f + 2 * S.pr + 4 * S.po) * P + 1.5 * r + 4 * cx, 4 * cz);
    plie("head", (6 * S.f - 1 * S.pr + 5 * S.po - 2 * S.i) * P + 2.4 * r + 7 * cx, 6 * cz);
    if (B.shoulderL) { B.shoulderL.rotateZ((5 * r + 5 * S.i - 3 * S.f) * D); B.shoulderR.rotateZ(-(5 * r + 5 * S.i - 3 * S.f) * D); }

    /* regard : la tête part la première, le buste suit, les yeux devancent les deux (anim3d.js) */
    var W = 0, y = 0, x = 0;
    a.oeil = null;
    if (o.vers) {
      T.m.copy(a.root.matrixWorld).invert();
      T.p.set(o.vers.x, o.vers.y, o.vers.z).applyMatrix4(T.m); T.h.setFromMatrixPosition(B.head.matrixWorld).applyMatrix4(T.m); T.p.sub(T.h);
      y = Math.atan2(T.p.x, T.p.z); x = Math.atan2(-T.p.y, Math.hypot(T.p.x, T.p.z));
      W = L * lisse(2.5, 1.75, Math.abs(y));
      y = borne(y, -1.2, 1.2) * W; x = borne(x, -0.5, 0.55) * W;
      if (C.saccade) { if (Math.abs(y - S.but.y) + Math.abs(x - S.but.x) < 0.14) { y = S.but.y; x = S.but.x; } }        // machine : par à-coups
      if (W > 0.3) a.oeil = o.vers;
    }
    S.but.y = y; S.but.x = x;
    var vif = C.vif || 1; k = 62 * vif * vif; i = 13 * vif;
    ressort(S.tete, y, k, i, dt); ressort(S.menton, x, k, i, dt); ressort(S.buste, y * (C.buste === undefined ? 1 : C.buste), k * 0.3, i * 0.62, dt);
    if (Math.abs(S.tete.x) + Math.abs(S.menton.x) + Math.abs(S.buste.x) > 0.004) {
      var w = T.w.copy(B.hips.quaternion), cap = 0;
      for (i = 0; i < 4; i++) {
        var c = CHAINE[i], b = B[c[0]], ty = (i < 2 ? S.buste.x : S.tete.x) * c[1], tx = S.menton.x * c[2];
        cap += ty;
        pivote(b, w, T.o.set(0, 1, 0), ty);
        if (tx) pivote(b, w, T.o.set(Math.cos(cap), 0, -Math.sin(cap)), tx);
        if (i === 3 && C.penche) b.rotateZ(-S.tete.x * C.penche);
        w.multiply(b.quaternion);
      }
    }
    if (S.mou.length && !a.far) souple(a, S, dt);
    a.u.uSol.value = a.root.matrixWorld.elements[13];
  }

  /* Crinière, pompon, chignon : une masse au bout d'un ressort ; la carte graphique plie la mèche (MOU_GLSL). */
  function souple(a, S, dt) {
    a.root.updateMatrixWorld(true);
    S.mou.forEach(function (s) {
      var q = s.q, m = (q.max || 0.05) * a.def.height;
      T.p.copy(s.tip).applyMatrix4(s.b.matrixWorld);
      if (!s.on || s.p.distanceTo(T.p) > 0.9) { s.p.copy(T.p); s.v.set(0, 0, 0); s.on = true; }
      for (var t = Math.min(dt, 0.1); t > 1e-5; t -= 0.0167) {
        var h = Math.min(t, 0.0167);
        s.v.addScaledVector(T.o.copy(T.p).sub(s.p), (q.k || 130) * h).multiplyScalar(Math.exp(-(q.c || 7) * h));
        s.p.addScaledVector(s.v, h);
      }
      T.o.copy(s.p).sub(T.p);
      var l = T.o.length(); if (l > m) { T.o.multiplyScalar(m / l); s.p.copy(T.p).add(T.o); }
      s.b.getWorldQuaternion(T.q); s.u.copy(T.o).applyQuaternion(T.q.invert()).divideScalar(a.def.height);
    });
  }

  /* Coup reçu ou souffle d'une explosion : le corps part dans le sens de la poussée et revient. */
  function choc(a, dx, dz, force) {
    if (!a || LuxVie.calme || !a.vie) return;
    var S = a._vie || (a._vie = neuf(a)), e = a.root.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, fx = e[8] / l, fz = e[10] / l, d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d; force /= Math.sqrt((a.def.vie || {}).poids || 1);
    S.tangue.v += (dx * fx + dz * fz) * force * 1.9; S.roule.v -= (dx * fz - dz * fx) * force * 1.9;
    S.menton.v -= (dx * fx + dz * fz) * force * 3.2; S.tete.v += (Math.random() - 0.5) * force * 2;
  }

  window.LuxVie = { pose: pose, choc: choc, calme: false };
})();
