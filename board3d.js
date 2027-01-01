/* =========================================================================
   Luxeria — décor 3D du plateau (visuel seulement)
   -------------------------------------------------------------------------
   Reçoit de game3d.js une description déjà lue dans `state`/`GAME` et la
   dessine. Ne lit aucun état, ne décide d'aucune règle.
   Tout est fusionné par matière : quelques appels de dessin par carte.

   LuxBoard.scenery(ctx) : île, ciel, nuages, végétation (une fois par carte)
   LuxBoard.cells(ctx)   : cases, murs, effets, objectifs (à chaque changement)
   Les deux renvoient { group, lights, tick(t, oeil), dispose() }.
   ========================================================================= */
(function () {
  "use strict";

  var PI2 = Math.PI * 2, THREE = null, lin = null;

  /* ---------------- ambiances ---------------- */

  var THEMES = {
    vallee: {
      sky: [0x4fa8e8, 0x9fd6f5, 0xd9f0f2], fog: 0xa9d9ef, cloud: [0xffffff, 0xb5dcf0],
      hemi: [0xa9cdf5, 0x7a9150, 0.62], key: [0xfff0d2, 1.62], fill: [0x9fd0ff, 0.30],
      tile: "herbe", a: 0xa3b86c, b: 0x87a258, soil: 0x6d5538, lip: 0x7da04c, dirt: 0x8d6a45, rock: 0x8b8580,
      wall: "pierre", w: 0xc4b8a2, w2: 0x6f9a48, decor: "vallee"
    },
    royaume: {
      sky: [0x5a4fa8, 0xd88fa6, 0xffcf9c], fog: 0xd7a0ae, cloud: [0xffe9d6, 0xc99ac0],
      hemi: [0xd9b8d8, 0x8a6a58, 0.62], key: [0xffe2b4, 1.8], fill: [0xa892ff, 0.34],
      tile: "dalle", a: 0xdccfb4, b: 0xbba991, soil: 0x7a6670, lip: 0x8f9a62, dirt: 0x8c7078, rock: 0x7f7690,
      wall: "brique", w: 0xb7aac4, w2: 0xe9b949, decor: "royaume"
    },
    foret: {
      sky: [0x123a46, 0x1f6a68, 0x5fa58c], fog: 0x2f7470, cloud: [0x9fd8c4, 0x2c7a74],
      hemi: [0x9fd8c0, 0x4a5a34, 0.62], key: [0xfff3c8, 1.95], fill: [0x5fd0c0, 0.36],
      tile: "mousse", a: 0xa6b083, b: 0x88966b, soil: 0x43432c, lip: 0x4b7040, dirt: 0x5c4530, rock: 0x566058,
      wall: "rondin", w: 0x94683f, w2: 0xd2a56c, decor: "foret"
    },
    arene: {
      sky: [0x1a1033, 0x4b2160, 0x8a3560], fog: 0x4e2553, cloud: [0xa85a6e, 0x3f1f58],
      hemi: [0xb9a0e8, 0x6a3a48, 0.64], key: [0xffdcc0, 1.6], fill: [0x8a6cff, 0.48],
      tile: "basalte", a: 0xa598b8, b: 0x85799e, soil: 0x2e2540, lip: 0x4c4260, dirt: 0x3f3450, rock: 0x352b45,
      wall: "rune", w: 0x5d5178, w2: 0xff9a4a, decor: "arene"
    }
  };
  var BY_MAP = { map1: "vallee", map2: "royaume", "user-1790786227257": "foret", map4: "arene" };
  /* Une carte personnelle garde toujours la même ambiance : celle que le joueur a choisie, sinon une d'après son identifiant. */
  function nameOf(id) {
    var m = GAME.maps[id];
    if (BY_MAP[id] || m && THEMES[m.monde]) return BY_MAP[id] || m.monde;
    var h = 0, k = Object.keys(THEMES);
    String(id).split("").forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) >>> 0; });
    return k[h % k.length];
  }
  function themeOf(id) { return THEMES[nameOf(id)]; }

  /* ---------------- hasard reproductible ---------------- */

  function rng(seed) {
    var s = seed >>> 0 || 1;
    return function () { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function seedOf(str) { var h = 7; String(str).split("").forEach(function (c) { h = (h * 33 + c.charCodeAt(0)) >>> 0; }); return h; }

  /* ---------------- fusion de formes ---------------- */

  function Bag() { this.p = []; this.c = []; }
  Bag.prototype.tri = function (a, b, c, ca, cb, cc) {
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    cb = cb || ca; cc = cc || ca;
    this.c.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
    if (this.s) this.s.push(this.b[0], this.b[1], this.b[0], this.b[1], this.b[0], this.b[1]);
  };
  /* a b c d dans le sens trigonométrique, vus de face */
  Bag.prototype.quad = function (a, b, c, d, ca, cb, cc, cd) {
    this.tri(a, b, c, ca, cb, cc); this.tri(a, c, d, ca, cc, cd);
  };
  /* Prisme à n côtés : r0 en bas, r1 en haut. o : ry, sx, sz, tx, tz (inclinaison), top (couleur du dessus) */
  Bag.prototype.prism = function (x, y, z, n, r0, r1, h, col, o) {
    o = o || {};
    var A = [], B = [], ry = o.ry || 0, sx = o.sx || 1, sz = o.sz || 1, ct = o.top || col, cb = o.bot || col, side = o.side || col;
    for (var i = 0; i < n; i++) {
      var a = ry + i / n * PI2, X = Math.sin(a), Z = Math.cos(a);
      A.push([x + X * r0 * sx, y, z + Z * r0 * sz]);
      B.push([x + (o.tx || 0) + X * r1 * sx, y + h, z + (o.tz || 0) + Z * r1 * sz]);
    }
    for (i = 0; i < n; i++) {
      var j = (i + 1) % n;
      if (r1 > 0) this.quad(A[i], A[j], B[j], B[i], cb, cb, side, side); else this.tri(A[i], A[j], B[i], cb, cb, side);
      if (r1 > 0 && i > 1) this.tri(B[0], B[i - 1], B[i], ct);
    }
  };
  /* Boîte à bords abattus sur le dessus ; ry = rotation autour de y */
  Bag.prototype.box = function (x, y, z, w, h, d, col, o) {
    o = o || {};
    var b = o.bevel || 0, c = Math.cos(o.ry || 0), s = Math.sin(o.ry || 0), t = o.top || col, lo = o.bot || col;
    function P(px, py, pz) { return [x + px * c + pz * s, y + py, z - px * s + pz * c]; }
    var W = w / 2, D = d / 2, H = h - b, q = [[-W, -D], [-W, D], [W, D], [W, -D]], A = [], B = [], T = [];
    q.forEach(function (v) { A.push(P(v[0], 0, v[1])); B.push(P(v[0], H, v[1])); T.push(P(v[0] - Math.sign(v[0]) * b, h, v[1] - Math.sign(v[1]) * b)); });
    for (var i = 0; i < 4; i++) {
      var j = (i + 1) % 4;
      this.quad(A[i], A[j], B[j], B[i], lo, lo, col, col);
      if (b) this.quad(B[i], B[j], T[j], T[i], o.arete || shade(t, 1.22));      // arête usée : elle accroche la lumière
    }
    this.quad(T[0], T[1], T[2], T[3], t);
  };
  /* Boule facettée, écrasable ; dégradé bas -> haut */
  Bag.prototype.blob = function (x, y, z, r, col, o) {
    o = o || {};
    var g = new THREE.IcosahedronGeometry(1, o.detail || 0), P = g.attributes.position, sy = o.sy || 1, R = o.rnd, m = {}, lo = o.bot || col, v = [], C = [];
    for (var i = 0; i < P.count; i++) {
      var k = P.getX(i).toFixed(2) + P.getY(i).toFixed(2) + P.getZ(i).toFixed(2), q = m[k] || (m[k] = 1 + (R ? (R() - 0.5) * (o.jit || 0.25) : 0));
      v.push([x + P.getX(i) * r * q, y + P.getY(i) * r * q * sy, z + P.getZ(i) * r * q]);
      C.push(lo.clone().lerp(col, Math.min(1, Math.max(0, P.getY(i) * 0.5 + 0.6))));
    }
    for (i = 0; i < v.length; i += 3) this.tri(v[i], v[i + 1], v[i + 2], C[i], C[i + 1], C[i + 2]);
    g.dispose();
  };
  Bag.prototype.mesh = function (mat, cast, receive) {
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
    if (this.s) g.setAttribute("pied", new THREE.Float32BufferAttribute(this.s, 2));
    g.computeVertexNormals();
    var m = new THREE.Mesh(g, mat);
    m.castShadow = !!cast; m.receiveShadow = !!receive; m.raycast = function () {};
    return m;
  };

  function shade(c, k) { return c.clone().multiplyScalar(k); }
  function vary(c, R, k) { return c.clone().multiplyScalar(1 + (R() - 0.5) * (k === undefined ? 0.14 : k)); }
  function solidMat() { return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, flatShading: true }); }
  /* Lueurs plus vives que le blanc : render3d.js les fait rayonner. */
  function glowMat(o, k) { var m = new THREE.MeshBasicMaterial(Object.assign({ vertexColors: true, toneMapped: false }, o || {})); m.color.setScalar(k || 1.7); return m; }

  /* Pendant une cinématique, les murs placés entre l'objectif et le sujet s'enfoncent dans le sol.
     Chaque sommet connaît le pied de son mur (`pied`) : le mur descend d'un bloc, son ombre avec lui. */
  var vueU = null, VUE = "attribute vec2 pied; uniform vec4 uVueA, uVueB;\n" +
    "float luxGene(vec2 b){ vec2 d = b - uVueA.xy, p = pied - uVueA.xy; float L = max(length(d), 0.01), al = dot(p, d) / L, la = abs(p.x * d.y - p.y * d.x) / L; return (1.0 - smoothstep(0.62, 0.92, la)) * (1.0 - smoothstep(L - 0.28, L - 0.12, al)) * smoothstep(-0.9, -0.5, al); }\n";
  /* toute une équipe à dégager : ce qui se trouve entre l'objectif et la ligne qui joint ses deux extrémités */
  VUE += "float luxEquipe(){ vec2 s = uVueB.xy - uVueA.xy, t = uVueB.zw - uVueA.xy, p = pied - uVueA.xy, m = (s + t) * 0.5; float L = max(length(m), 0.01), al = dot(p, m) / L, g = sign(t.x * s.y - t.y * s.x);\n" +
    "float d = min((p.x * s.y - p.y * s.x) / max(length(s), 0.01) * g, (p.y * t.x - p.x * t.y) / max(length(t), 0.01) * g); return smoothstep(-0.95, -0.6, d) * (1.0 - smoothstep(L - 0.6, L - 0.3, al)) * smoothstep(-0.9, -0.5, al); }\n";
  function vueUniformes() { return vueU || (vueU = { uVueA: { value: new THREE.Vector4() }, uVueB: { value: new THREE.Vector4() } }); }
  function abaisse(m, cle) {
    m.onBeforeCompile = function (s) {
      if (window.LuxRender) LuxRender.air(s);
      Object.assign(s.uniforms, vueUniformes());
      s.vertexShader = VUE + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nif (uVueA.z > 0.0) transformed.y -= 1.05 * uVueA.z * (uVueA.w > 0.5 ? luxEquipe() : max(luxGene(uVueB.xy), luxGene(uVueB.zw)));");
    };
    m.customProgramCacheKey = function () { return cle; };
    return m;
  }
  /* A : objectif, S et T : sujets à garder visibles, k : 0 (murs debout) à 1 ; equipe : S et T sont les deux bouts d'un groupe */
  function vue(A, S, T, k, equipe) {
    prise = k > 0.3 ? { x: A.x, z: A.z, S: { x: S.x, z: S.z }, T: { x: T.x, z: T.z }, equipe: equipe } : null;
    if (!vueU) return;
    vueU.uVueA.value.z = k || 0;
    if (k) { vueU.uVueA.value.set(A.x, A.z, k, equipe && Math.hypot(S.x - T.x, S.z - T.z) > 0.3 ? 1 : 0); vueU.uVueB.value.set(S.x, S.z, T.x, T.z); }
  }

  function disposeAll(root) {
    root.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.isInstancedMesh) o.dispose();
      if (o.customDepthMaterial) o.customDepthMaterial.dispose();
      if (o.material) { if (o.material.map && !(o.material.map.userData || {}).shared) o.material.map.dispose(); o.material.dispose(); }
    });
  }

  /* ---------------- petits éléments de décor ---------------- */

  function tree(B, R, x, y, z, s, T) {
    var g = lin(T === "foret" ? 0x2f6f52 : 0x5c9a3e), t = lin(0x6b4a2e);
    B.prism(x, y, z, 6, 0.10 * s, 0.06 * s, 0.55 * s, t);
    if (T === "foret") for (var i = 0; i < 3; i++) B.prism(x, y + (0.4 + i * 0.36) * s, z, 7, (0.48 - i * 0.12) * s, 0, 0.62 * s, vary(g, R), { ry: R() * 3, bot: shade(g, 0.6) });
    else { B.blob(x, y + 0.86 * s, z, 0.42 * s, vary(g, R), { rnd: R, bot: shade(g, 0.6), detail: 1 }); B.blob(x + 0.24 * s, y + 0.66 * s, z + 0.12 * s, 0.26 * s, vary(g, R), { rnd: R, bot: shade(g, 0.6) }); }
  }
  function bush(B, R, x, y, z, s, col) { B.blob(x, y + 0.10 * s, z, 0.2 * s, vary(col, R), { rnd: R, sy: 0.8, bot: shade(col, 0.6) }); B.blob(x + 0.16 * s, y + 0.07 * s, z + 0.06 * s, 0.14 * s, vary(col, R), { rnd: R, sy: 0.8, bot: shade(col, 0.6) }); }
  function rock(B, R, x, y, z, s, col) { B.blob(x, y + 0.06 * s, z, 0.2 * s, vary(col, R), { rnd: R, jit: 0.5, sy: 0.75, bot: shade(col, 0.7) }); }
  function flower(B, G, R, x, y, z, col) { var c = lin(col); B.prism(x, y, z, 3, 0.012, 0.008, 0.1, lin(0x4d7d35)); B.prism(x, y + 0.1, z, 5, 0.018, 0.05, 0.03, c, { top: lin(0xffe28a), ry: R() * 6 }); }
  function mushroom(B, G, R, x, y, z, s) { B.prism(x, y, z, 5, 0.035 * s, 0.028 * s, 0.13 * s, lin(0xe9e2cf)); G.prism(x, y + 0.12 * s, z, 7, 0.10 * s, 0.02 * s, 0.075 * s, lin(0x4fe8d0), { bot: lin(0x1c9c94), top: lin(0xc8fff4) }); }
  function crystal(G, R, x, y, z, s, a, b) { G.prism(x, y, z, 5, 0.07 * s, 0.09 * s, 0.22 * s, b, { side: a, tx: (R() - 0.5) * 0.08 * s, tz: 0, ry: R() * 3 }); G.prism(x + 0, y + 0.22 * s, z, 5, 0.09 * s, 0, 0.16 * s, a, { ry: 0 }); }
  function torch(B, x, y, z, fires, s) { B.prism(x, y, z, 5, 0.09 * s, 0.05 * s, 0.6 * s, lin(0x3c3350)); B.prism(x, y + 0.6 * s, z, 6, 0.06 * s, 0.14 * s, 0.12 * s, lin(0x8c6a3a)); fires.push([x, y + 0.7 * s, z, 0.62 * s]); }
  function tower(B, R, x, y, z, s) {
    var st = lin(0x9d96b4), ro = lin(0x6a4bb8), go = lin(0xe9b949);
    B.prism(x, y, z, 8, 0.42 * s, 0.34 * s, 0.9 * s, st, { bot: shade(st, 0.7) }); B.prism(x, y + 0.9 * s, z, 8, 0.44 * s, 0.44 * s, 0.14 * s, shade(st, 1.12));
    B.prism(x, y + 1.04 * s, z, 8, 0.48 * s, 0, 0.72 * s, ro, { bot: shade(ro, 0.65) }); B.blob(x, y + 1.78 * s, z, 0.05 * s, go);
    for (var i = 0; i < 4; i++) B.box(x + Math.sin(i * 1.571 + 0.4) * 0.36 * s, y + 0.5 * s, z + Math.cos(i * 1.571 + 0.4) * 0.36 * s, 0.09 * s, 0.2 * s, 0.09 * s, lin(0x2f2944), { ry: i * 1.571 + 0.4 });
  }
  function banner(B, x, y, z, col) { var c = lin(col); B.prism(x, y, z, 5, 0.03, 0.022, 1.15, lin(0xc9a050)); B.box(x + 0.17, y + 0.52, z, 0.3, 0.55, 0.02, c, { bot: shade(c, 0.6) }); B.box(x + 0.17, y + 0.72, z, 0.12, 0.14, 0.03, lin(0xffe9b0)); }
  function pillar(B, G, R, x, y, z, h, broken) {
    var c = lin(0x6b6085); B.box(x, y, z, 0.46, 0.14, 0.46, shade(c, 0.85), { bevel: 0.03 }); B.prism(x, y + 0.14, z, 8, 0.17, 0.15, h, c, { bot: shade(c, 0.7), tx: broken ? 0.03 : 0 });
    if (!broken) { B.box(x, y + 0.14 + h, z, 0.44, 0.12, 0.44, shade(c, 1.1), { bevel: 0.03 }); }
    for (var i = 0; i < 4; i++) G.box(x + Math.sin(i * 1.571) * 0.165, y + 0.4, z + Math.cos(i * 1.571) * 0.165, 0.05, h * 0.35, 0.02, lin(0xff9a4a), { ry: i * 1.571 });
  }

  /* ---------------- le monde autour du plateau ----------------
     Il vient de world3d.js. S'il ne peut pas être chargé, l'ancienne île le remplace. */
  function scenery(ctx) {
    THREE = ctx.THREE; lin = ctx.lin;
    var M = LuxWorld.create(THREE, nameOf(ctx.id), { cols: ctx.cols, rows: ctx.rows, coupe: ctx.coupe }), I = null, g = new THREE.Group();
    g.add(M.group);
    var out = {
      group: g, theme: themeOf(ctx.id), look: M.look, lights: [], ready: M.ready, lumiere: M.lumiere, recul: M.recul, plein: M.plein, grand: M.grand,
      tick: function (t) { M.tick(t); if (I) I.tick(t); },
      tint: function (k, night) { M.tint(k, night); if (I) I.tint(k, night); },
      dispose: function () { M.dispose(); if (I) I.dispose(); out = null; }
    };
    out.pret = false;
    M.ready.catch(function () { if (out && !I) { I = island(ctx); g.remove(M.group); g.add(I.group); } }).then(function () { if (out) out.pret = true; });
    return out;
  }

  function island(ctx) {
    THREE = ctx.THREE; lin = ctx.lin;
    var T = themeOf(ctx.id), R = rng(seedOf(ctx.id)), B = new Bag(), G = new Bag(), W = ctx.cols / 2, D = ctx.rows / 2, group = new THREE.Group(), fires = [];
    var lip = lin(T.lip), dirt = lin(T.dirt), rk = lin(T.rock), i, j;

    /* contour : on longe le plateau, coins élargis pour y poser un repère */
    var pts = [];
    function side(ax, az, bx, bz, nx, nz) {
      var L = Math.round(Math.hypot(bx - ax, bz - az));
      for (var k = 0; k < L; k++) {
        var u = k / L, e = 1.0 + R() * 0.35 + 0.75 * Math.pow(Math.abs(u - 0.5) * 2, 6);
        if (k === 0) { var px = az === bz ? -nx + (ax > bx ? 1 : -1) : (nx), pz = az === bz ? nz : (az > bz ? 1 : -1); pts.push({ x: ax, z: az, nx: px * 0.85, nz: pz * 0.85, e: 1.75 + R() * 0.3, corner: true }); }
        else pts.push({ x: ax + (bx - ax) * u, z: az + (bz - az) * u, nx: nx, nz: nz, e: e });
      }
    }
    side(-W, -D, -W, D, -1, 0); side(-W, D, W, D, 0, 1); side(W, D, W, -D, 1, 0); side(W, -D, -W, -D, 0, -1);
    var n = pts.length, rings = [
      { y: 0.02, k: 0, c: lip }, { y: 0.02, k: 1, c: lip }, { y: -0.16, k: 1.08, c: shade(lip, 0.75) }, { y: -0.55, k: 0.82, c: dirt }, { y: -1.5, k: 0.5, c: shade(dirt, 0.8) },
      { y: -2.7, k: -0.5, c: rk }, { y: -4.1, k: -2.2, c: shade(rk, 0.75) }, { y: -5.6, k: -4.1, c: shade(rk, 0.55) }
    ].map(function (r, ri) {
      return pts.map(function (p) {
        var jx = ri > 2 ? (R() - 0.5) * 0.5 : 0, jy = ri > 3 ? (R() - 0.5) * 0.7 : 0, e = r.k > 0 ? p.e * r.k : r.k, x = p.x + p.nx * (e + jx), z = p.z + p.nz * (e + jx);
        if (r.k < 0) { x = p.x * Math.max(0.05, 1 + r.k / 5.2) + jx; z = p.z * Math.max(0.05, 1 + r.k / 5.2) + jx; }
        return { v: [x, r.y + jy, z], c: vary(r.c, R, ri < 2 ? 0.06 : 0.2) };
      });
    });
    for (i = 0; i < rings.length - 1; i++) for (j = 0; j < n; j++) {
      var a = rings[i][j], b = rings[i][(j + 1) % n], c = rings[i + 1][(j + 1) % n], d = rings[i + 1][j];
      B.quad(d.v, c.v, b.v, a.v, d.c, c.c, b.c, a.c);
    }

    /* végétation du bord : basse, pour ne jamais cacher une case */
    pts.forEach(function (p, k) {
      if (p.corner) {
        var cx = p.x + p.nx * 1.15, cz = p.z + p.nz * 1.15;
        if (T.decor === "royaume") tower(B, R, cx, 0.02, cz, 0.85);
        else if (T.decor === "arene") { pillar(B, G, R, cx, 0.02, cz, 1.05, k % 2); torch(B, p.x + p.nx * 0.55 + p.nz * 0.5, 0.02, p.z + p.nz * 0.55 - p.nx * 0.5, fires, 0.8); }
        else { tree(B, R, cx, 0.02, cz, 0.95, T.decor); rock(B, R, cx + 0.45, 0.02, cz - 0.2, 1, lin(T.rock)); }
        return;
      }
      for (var q = 0; q < 2; q++) {
        var t = (R() - 0.5) * 0.8, o = 0.22 + R() * Math.max(0.1, p.e - 0.45), x = p.x + p.nx * o + Math.abs(p.nz) * t, z = p.z + p.nz * o + Math.abs(p.nx) * t, r = R();
        if (T.decor === "vallee") { if (r < 0.3) bush(B, R, x, 0.02, z, 0.9, lin(0x5c9a3e)); else if (r < 0.65) flower(B, G, R, x, 0.02, z, [0xff7a9a, 0xffffff, 0xffc23d, 0xb58aff][k % 4]); else if (r < 0.8) rock(B, R, x, 0.02, z, 0.7, rk); }
        else if (T.decor === "royaume") { if (r < 0.34) bush(B, R, x, 0.02, z, 0.85, lin(0x6d8f4c)); else if (r < 0.5) flower(B, G, R, x, 0.02, z, 0xf2d8ff); }
        else if (T.decor === "foret") { if (r < 0.3) mushroom(B, G, R, x, 0.02, z, 0.8 + R() * 0.8); else if (r < 0.55) bush(B, R, x, 0.02, z, 0.9, lin(0x3f7a4c)); else if (r < 0.75) rock(B, R, x, 0.02, z, 0.8, lin(0x66756a)); }
        else { if (r < 0.28) crystal(G, R, x, 0, z, 0.7 + R() * 0.5, lin(0xc98aff), lin(0x5a2aa8)); else if (r < 0.6) rock(B, R, x, 0.02, z, 0.8, lin(0x55496e)); }
      }
      if (T.decor === "royaume" && k % 5 === 2) banner(B, p.x + p.nx * 0.55, 0.02, p.z + p.nz * 0.55, k % 2 ? 0x6a4bb8 : 0xc7405a);
    });

    /* îlots lointains */
    for (i = 0; i < 9; i++) {
      var an = i / 9 * PI2 + R() * 0.4, ds = 15.5 + R() * 9, ix = Math.sin(an) * (ds + W * 0.3), iz = Math.cos(an) * ds, iy = -5.5 + R() * 3.5, is = 0.9 + R() * 1.1;
      B.prism(ix, iy - 0.2, iz, 8, is * 1.0, is * 1.08, 0.22, lip, { ry: i }); B.prism(ix, iy - 0.2 - is * 1.4, iz, 8, is * 0.12, is, is * 1.4, rk, { ry: i, bot: shade(rk, 0.6), side: dirt });
      for (j = 0; j < 3; j++) {
        var ox = (R() - 0.5) * is, oz = (R() - 0.5) * is;
        if (T.decor === "royaume") { if (!j) tower(B, R, ix, iy, iz, is * 0.9); else tree(B, R, ix + ox, iy, iz + oz, 0.7, "vallee"); }
        else if (T.decor === "arene") { if (j < 2) pillar(B, G, R, ix + ox, iy, iz + oz, 0.7 + R() * 0.8, j); else crystal(G, R, ix + ox, iy, iz + oz, 2.2, lin(0xc98aff), lin(0x5a2aa8)); }
        else tree(B, R, ix + ox, iy, iz + oz, 1 + R() * 0.6, T.decor);
      }
    }
    group.add(B.mesh(solidMat(), true, true));
    if (G.p.length) group.add(G.mesh(glowMat()));

    /* ciel : dôme dégradé, sans texture */
    var sg = new THREE.SphereGeometry(110, 24, 16), sp = sg.attributes.position, sc = [], S = T.sky.map(function (x) { return new THREE.Color(x); });
    for (i = 0; i < sp.count; i++) { var h = sp.getY(i) / 110, col = h > 0 ? S[1].clone().lerp(S[0], Math.min(1, h * 1.4)) : S[1].clone().lerp(S[2], Math.min(1, -h * 1.15)); col.convertSRGBToLinear(); sc.push(col.r, col.g, col.b); }
    sg.setAttribute("color", new THREE.Float32BufferAttribute(sc, 3));
    var sky = new THREE.Mesh(sg, glowMat({ side: THREE.BackSide, fog: false, depthWrite: false })); sky.renderOrder = 10;   /* après le décor : rien à peindre deux fois */ sky.raycast = function () {}; group.add(sky);

    /* mer de nuages sous l'île */
    var C = new Bag(), hi = lin(T.cloud[0]), lo = lin(T.cloud[1]);
    for (i = 0; i < 26; i++) {
      var ca = i * 2.4, cr = 9 + Math.sqrt(i / 26) * 30, cx2 = Math.sin(ca) * cr, cz2 = Math.cos(ca) * cr, cs = 1.3 + R() * 1.6;
      for (j = 0; j < 4; j++) C.blob(cx2 + (j - 1.5) * cs * 1.05, -9.5 + R() * 0.8 - (i % 3), cz2 + (R() - 0.5) * cs, cs * (j === 0 || j === 3 ? 0.7 : 1.05), hi, { sy: 0.55, bot: lo, detail: 1 });
    }
    var clouds = C.mesh(glowMat({ toneMapped: false })); clouds.renderOrder = 9; group.add(clouds);

    var fl = flames(fires); if (fl) group.add(fl.mesh);
    return {
      group: group, theme: T, lights: [],
      tick: function (t) { clouds.rotation.y = t * 0.006; if (fl) fl.tick(t); },
      /* fin de partie : les nuages prennent la lumière du soir, puis celle de la nuit (0 à 1) */
      tint: function (k, night) { clouds.material.color.setRGB(1, 1 - 0.38 * k, 1 - 0.52 * k).lerp(new THREE.Color(0.12, 0.15, 0.32), night || 0); },
      dispose: function () { disposeAll(group); }
    };
  }

  /* flammes et symboles placés devant l'objectif d'une cinématique : ils baissent pour ne rien cacher */
  var prise = null;
  function devant(x, z, S) { var dx = S.x - prise.x, dz = S.z - prise.z, L = Math.hypot(dx, dz) || 1, X = x - prise.x, Z = z - prise.z, al = (X * dx + Z * dz) / L; return al > -0.5 && al < L - 0.3 && Math.abs(X * dz - Z * dx) / L < 0.8; }
  function entre(x, z) { var a = prise.S, b = prise.T, sx = a.x - prise.x, sz = a.z - prise.z, tx = b.x - prise.x, tz = b.z - prise.z, X = x - prise.x, Z = z - prise.z, mx = (sx + tx) / 2, mz = (sz + tz) / 2, L = Math.hypot(mx, mz) || 1, g = tx * sz - tz * sx < 0 ? -1 : 1; return (X * mx + Z * mz) / L < L - 0.4 && (X * sz - Z * sx) * g > 0 && (Z * tx - X * tz) * g > 0; }
  function near(eye, x, z) { if (prise && (devant(x, z, prise.S) || devant(x, z, prise.T) || prise.equipe && entre(x, z))) return 0.02; return eye && eye.y < 2.6 ? Math.min(1, Math.max(0.02, (Math.hypot(eye.x - x, eye.z - z) - 1.3) / 1.0)) : 1; }

  /* ---------------- flammes (une seule forme répétée) ---------------- */

  function flames(list, occupied) {
    if (!list.length) return null;
    var B = new Bag(), rr = [0.12, 0.2, 0.15, 0.07, 0], hh = [0, 0.16, 0.42, 0.68, 0.95], cc = [0xfff2a0, 0xffc23d, 0xff8a1e, 0xff5316, 0xe8300c].map(function (c) { return lin(c); });
    for (var i = 0; i < 4; i++) for (var k = 0; k < 6; k++) {
      var a = k / 6 * PI2, b = (k + 1) / 6 * PI2, p = function (r, h, q) { return [Math.sin(q) * r, h, Math.cos(q) * r]; };
      B.quad(p(rr[i], hh[i], a), p(rr[i], hh[i], b), p(rr[i + 1], hh[i + 1], b), p(rr[i + 1], hh[i + 1], a), cc[i], cc[i], cc[i + 1], cc[i + 1]);
    }
    var src = B.mesh(glowMat(null, 2.3)), mesh = new THREE.InstancedMesh(src.geometry, src.material, list.length * 3); mesh.frustumCulled = false; mesh.raycast = function () {};
    var M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), low = list.map(function () { return 1; });
    function tick(t, eye) {
      list.forEach(function (f, i) {
        var w = occupied && occupied(f[4], f[5]) ? 0.45 : 1; w *= near(eye, f[0], f[2]); low[i] += (w - low[i]) * (prise ? 0.35 : 0.12);
        for (var k = 0; k < 3; k++) {
          var ph = i * 1.7 + k * 2.1, s = f[3] * (k ? 0.58 : 1) * low[i], r = k ? 0.19 * f[3] : 0, y = 0.88 + 0.2 * Math.sin(t * 7 + ph) + 0.1 * Math.sin(t * 13 + ph * 2);
          mesh.setMatrixAt(i * 3 + k, M.compose(P.set(f[0] + Math.sin(k * 3.14 + i) * r, f[1], f[2] + Math.cos(k * 3.14 + i) * r), q.setFromEuler(e.set(Math.sin(t * 4 + ph) * 0.12, t * 0.6 + ph, Math.cos(t * 5 + ph) * 0.12)), S.set(s, s * y, s)));
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    tick(0);
    return { mesh: mesh, tick: tick };
  }

  /* ---------------- cases ---------------- */

  function drawTile(B, G, R, T, x, z, odd, wear) {
    var base = lin(odd ? T.b : T.a), c = vary(base, R, 0.07), i;
    if (T.tile === "dalle" || T.tile === "basalte") {
      var v = R(), o = { bevel: 0.022, bot: shade(c, 0.5) };
      if (v < 0.74) {
        B.box(x, -0.1, z, 0.955, 0.2, 0.955, c, o);
        /* panneau repris au ciseau, bordé d'un filet creusé */
        var n = 0.37, y = 0.1012, f = 0.018, dk = shade(c, 0.74), lt = shade(c, odd ? 1.07 : 1.05);
        [[0, -n, 2 * n, f], [0, n, 2 * n, f], [-n, 0, f, 2 * n], [n, 0, f, 2 * n]].forEach(function (q) { B.quad([x + q[0] - q[2] / 2, y, z + q[1] + q[3] / 2], [x + q[0] + q[2] / 2, y, z + q[1] + q[3] / 2], [x + q[0] + q[2] / 2, y, z + q[1] - q[3] / 2], [x + q[0] - q[2] / 2, y, z + q[1] - q[3] / 2], dk); });
        n -= f; B.quad([x - n, y, z + n], [x + n, y, z + n], [x + n, y, z - n], [x - n, y, z - n], lt);
      }
      else if (v < 0.88) { var h = R() < 0.5; for (i = -1; i < 2; i += 2) B.box(x + (h ? i * 0.2395 : 0), -0.1, z + (h ? 0 : i * 0.2395), h ? 0.468 : 0.955, 0.2, h ? 0.955 : 0.468, vary(base, R, 0.09), o); }
      else for (i = 0; i < 4; i++) B.box(x + (i & 1 ? 0.2395 : -0.2395), -0.1, z + (i & 2 ? 0.2395 : -0.2395), 0.468, 0.2, 0.468, vary(base, R, 0.09), o);
      if (T.tile === "basalte" && v < 0.10) { var g = lin(0xc25ad8); G.box(x - 0.12, 0.099, z + 0.05, 0.3, 0.004, 0.022, g, { ry: 0.6 }); G.box(x + 0.1, 0.099, z - 0.08, 0.24, 0.004, 0.018, g, { ry: -0.5 }); }
      return;
    }
    B.box(x, -0.1, z, 0.955, 0.2, 0.955, c, { bevel: 0.03, bot: lin(T.soil) });
    if (T.tile === "mousse") {
      /* pierre moussue : la mousse gagne par les angles */
      for (i = 0; i < 4; i++) if (R() < 0.62) { var sx = i & 1 ? 1 : -1, sz = i & 2 ? 1 : -1, r0 = 0.10 + R() * 0.20, r1 = 0.10 + R() * 0.20, e = 0.452, mo = vary(lin(0x6f9a48), R, 0.22), A = [x + sx * e, 0.1014, z + sz * e], D = [x + sx * (e - r0), 0.1014, z + sz * e], E = [x + sx * (e - r0 * 0.62), 0.1014, z + sz * (e - r1 * 0.62)], F = [x + sx * e, 0.1014, z + sz * (e - r1)]; if (sx * sz > 0) B.quad(A, F, E, D, mo); else B.quad(A, D, E, F, mo); }
    }
    if (!wear) return;
    /* touffes au bord de la case : le centre reste net */
    var m = R() < 0.55 ? 2 : 0, gc = shade(base, T.tile === "mousse" ? 1.25 : 1.12);
    for (i = 0; i < m; i++) {
      var a = R() * PI2, X = x + Math.max(-0.4, Math.min(0.4, Math.sin(a) * 0.55)), Z = z + Math.max(-0.4, Math.min(0.4, Math.cos(a) * 0.55));
      for (var k = 0; k < 3; k++) B.prism(X + (k - 1) * 0.03, 0.095, Z + (k % 2) * 0.025, 3, 0.016, 0, 0.06 + R() * 0.04, gc, { tx: (k - 1) * 0.02 });
    }
    if (T.tile === "mousse" && R() < 0.12) B.prism(x + 0.3, 0.095, z - 0.3, 5, 0.05, 0.05, 0.006, lin(0xc98a3e), { ry: R() * 6 });
  }

  /* Murs de bord : `along` = true si le mur court selon z. */
  function drawWall(B, G, R, T, x, z, along) {
    var ry = along ? Math.PI / 2 : 0, c = lin(T.w), c2 = lin(T.w2), i, k;
    function at(o) { return along ? [x, z + o] : [x + o, z]; }
    if (T.wall === "rondin") {
      for (i = 0; i < 6; i++) { var p = at(-0.4 + i * 0.16), h = 0.58 + R() * 0.1, cc = vary(c, R, 0.2); B.prism(p[0], 0.02, p[1], 6, 0.082, 0.078, h, cc, { bot: shade(cc, 0.6), ry: R() }); B.prism(p[0], 0.02 + h, p[1], 6, 0.078, 0, 0.10, c2, { ry: 0 }); }
      p = at(0); B.box(p[0], 0.36, p[1], 0.98, 0.06, 0.2, lin(0xb98a55), { ry: ry });
      return;
    }
    if (T.wall === "rune") {
      p = at(0); B.box(p[0], 0.02, p[1], 1.0, 0.64, 0.15, c, { ry: ry, bevel: 0.03, bot: shade(c, 0.6), top: shade(c, 1.45) });
      for (i = -1; i < 2; i += 2) { G.box(p[0] + (along ? i * 0.077 : 0), 0.34, p[1] + (along ? 0 : i * 0.077), 0.72, 0.03, 0.006, c2, { ry: ry }); for (k = -1; k < 2; k++) { var q = at(k * 0.24); G.box(q[0] + (along ? i * 0.077 : 0), 0.24, q[1] + (along ? 0 : i * 0.077), 0.03, 0.22 - Math.abs(k) * 0.07, 0.006, c2, { ry: ry }); } }
      return;
    }
    /* pierre / brique : trois rangs décalés */
    for (k = 0; k < 3; k++) {
      var cuts = k % 2 ? [-0.5, -0.17, 0.2, 0.5] : [-0.5, 0.03, 0.5];
      for (i = 0; i < cuts.length - 1; i++) { var w = cuts[i + 1] - cuts[i], o = at((cuts[i] + cuts[i + 1]) / 2), s = vary(c, R, T.wall === "pierre" ? 0.26 : 0.16); B.box(o[0], 0.02 + k * 0.19, o[1], w - 0.018, 0.182, 0.16 + (T.wall === "pierre" ? R() * 0.05 : 0), s, { ry: ry, bevel: 0.018, bot: shade(s, 0.8) }); }
    }
    p = at(0);
    if (T.wall === "brique") { B.box(p[0], 0.585, p[1], 1.0, 0.05, 0.22, c2, { ry: ry, bevel: 0.012 }); for (i = -1; i < 2; i++) { o = at(i * 0.31); B.box(o[0], 0.63, o[1], 0.17, 0.10, 0.15, shade(c, 1.15), { ry: ry, bevel: 0.015 }); } }
    else for (i = 0; i < 3; i++) { o = at(-0.32 + i * 0.32 + (R() - 0.5) * 0.08); B.blob(o[0], 0.59, o[1], 0.13, vary(c2, R), { sy: 0.45, rnd: R, bot: shade(c2, 0.7) }); }
  }
  function drawPost(B, G, R, T, x, z) {
    var c = lin(T.w), c2 = lin(T.w2);
    if (T.wall === "rondin") { B.prism(x, 0.02, z, 7, 0.12, 0.11, 0.78, shade(c, 0.9), { bot: shade(c, 0.55), top: c2 }); return; }
    if (T.wall === "rune") { B.box(x, 0.02, z, 0.24, 0.78, 0.24, shade(c, 1.15), { bevel: 0.05, bot: shade(c, 0.6), top: shade(c, 1.6) }); return; }
    B.box(x, 0.02, z, 0.25, 0.68, 0.25, shade(c, 0.95), { bevel: 0.02, bot: shade(c, 0.65) });
    if (T.wall === "brique") B.prism(x, 0.70, z, 4, 0.2, 0, 0.17, lin(0x6a4bb8), { ry: Math.PI / 4 }); else B.box(x, 0.70, z, 0.29, 0.07, 0.29, shade(c, 1.12), { bevel: 0.025 });
  }

  function extrude(list, depth) {
    var s = new THREE.Shape(); list.forEach(function (p, i) { s[i ? "lineTo" : "moveTo"](p[0], p[1]); });
    var g = new THREE.ExtrudeGeometry(s, { depth: depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }); g.translate(0, 0, -depth / 2); return g;
  }
  var CROSS = [[-0.07, -0.2], [0.07, -0.2], [0.07, -0.07], [0.2, -0.07], [0.2, 0.07], [0.07, 0.07], [0.07, 0.2], [-0.07, 0.2], [-0.07, 0.07], [-0.2, 0.07], [-0.2, -0.07], [-0.07, -0.07]];
  var BOLT = [[-0.02, -0.26], [0.16, 0.05], [0.04, 0.05], [0.10, 0.27], [-0.14, -0.05], [-0.01, -0.05]];

  /* Place d'un mur de bord, d'après sa clé « x,y-x,y ». */
  function edgeAt(key, ox, oz) {
    if (typeof key !== "string") return null;
    var m = key.split("-").map(function (s) { return s.split(",").map(Number); });
    if (m.length !== 2 || m[0].concat(m[1]).some(isNaN)) return null;
    var al = m[0][1] === m[1][1]; if (!al && m[0][0] !== m[1][0]) return null;
    return { x: (m[0][0] + m[1][0]) / 2 + ox, z: (m[0][1] + m[1][1]) / 2 + oz, along: al };
  }
  /* Un mur seul, avec ses poteaux : il pousse ou s'enfonce quand le terrain change (mode Histoire). */
  function wall(id, key, cols, rows) {
    var w = edgeAt(key, -(cols - 1) / 2, -(rows - 1) / 2), g = new THREE.Group(); if (!w) return g;
    var B = new Bag(), G = new Bag(), R = rng(seedOf(key)), T = themeOf(id);
    drawWall(B, G, R, T, w.x, w.z, w.along);
    [-0.5, 0.5].forEach(function (o) { drawPost(B, G, R, T, w.along ? w.x : w.x + o, w.along ? w.z + o : w.z); });
    g.add(B.mesh(solidMat())); if (G.p.length) g.add(G.mesh(glowMat()));
    g.traverse(function (o) { o.raycast = function () {}; });
    return g;
  }

  function cells(ctx) {
    THREE = ctx.THREE; lin = ctx.lin;
    var T = themeOf(ctx.id), R = rng(seedOf(ctx.id) + 11), B = new Bag(), G = new Bag(), F = new Bag(), Fg = new Bag(), Fc = new Bag(), group = new THREE.Group(), lights = [], fires = [], glows = [], floats = { heal: [], speed: [] }, voids = [], rocks = [], soil = lin(T.soil), x, y;
    var ox = -(ctx.cols - 1) / 2, oz = -(ctx.rows - 1) / 2;
    function open(i, j) { var k = i < 0 || j < 0 || i >= ctx.cols || j >= ctx.rows ? "bord" : ctx.kind(i, j); return k === "void" || k === "block"; }

    for (y = 0; y < ctx.rows; y++) for (x = 0; x < ctx.cols; x++) {
      var X = x + ox, Z = y + oz, kind = ctx.kind(x, y), r = rng(seedOf(ctx.id) + x * 131 + y * 7919);
      if (kind === "void" || kind === "block") {
        voids.push([X, Z]);
        var hi = shade(lin(T.rock), 0.9), lo = lin(0x0b0618), t = 0.03, b = -1.1, e = 0.5;
        if (!open(x, y - 1)) F.quad([X - e, b, Z - e], [X + e, b, Z - e], [X + e, t, Z - e], [X - e, t, Z - e], lo, lo, hi, hi);
        if (!open(x, y + 1)) F.quad([X + e, b, Z + e], [X - e, b, Z + e], [X - e, t, Z + e], [X + e, t, Z + e], lo, lo, hi, hi);
        if (!open(x - 1, y)) F.quad([X - e, b, Z + e], [X - e, b, Z - e], [X - e, t, Z - e], [X - e, t, Z + e], lo, lo, hi, hi);
        if (!open(x + 1, y)) F.quad([X + e, b, Z - e], [X + e, b, Z + e], [X + e, t, Z + e], [X + e, t, Z - e], lo, lo, hi, hi);
        Fg.quad([X - e, b, Z + e], [X + e, b, Z + e], [X + e, b, Z - e], [X - e, b, Z - e], lin(0x090414));
        Fc.quad([X - 0.5, t, Z + 0.5], [X + 0.5, t, Z + 0.5], [X + 0.5, t, Z - 0.5], [X - 0.5, t, Z - 0.5], soil);
        frame(G, X, Z, 0.485, 0.022, 0.055, lin(kind === "block" ? 0xb58aff : 0x7a55d8));
        continue;
      }
      B.quad([X - 0.5, 0.03, Z + 0.5], [X + 0.5, 0.03, Z + 0.5], [X + 0.5, 0.03, Z - 0.5], [X - 0.5, 0.03, Z - 0.5], soil);
      drawTile(B, G, r, T, X, Z, (x + y) % 2, !kind);
      if (kind === "rock") { rocks.push([X, Z]); B.blob(X, 0.36, Z, 0.42, lin(T.rock), { rnd: r, jit: 0.4, detail: 1, bot: shade(lin(T.rock), 0.6) }); B.blob(X + 0.2, 0.2, Z + 0.22, 0.2, shade(lin(T.rock), 1.1), { rnd: r, jit: 0.4 }); }
      else if (kind === "fire") {
        B.box(X, 0.095, Z, 0.84, 0.012, 0.84, lin(0x3a2018), { bevel: 0.004 });
        for (var k = 0; k < 7; k++) { var a = k / 7 * PI2 + r(), q = 0.13 + r() * 0.2; G.box(X + Math.sin(a) * q, 0.106, Z + Math.cos(a) * q, 0.05, 0.006, 0.26, lin(k % 2 ? 0xff7a1e : 0xffb52e), { ry: a + (r() - 0.5) }); }
        for (k = 0; k < 6; k++) { a = k / 6 * PI2 + 0.3; B.blob(X + Math.sin(a) * 0.3, 0.12, Z + Math.cos(a) * 0.3, 0.075, lin(0x4a3b3a), { rnd: r, jit: 0.4 }); }
        frame(G, X, Z, 0.45, 0.026, 0.108, lin(0xff6a1e));
        fires.push([X, 0.11, Z, 0.92, x, y]); glows.push([X, Z, 0xff7a2f, 0.62, 2.0]); lights.push({ x: X, y: 0.8, z: Z, c: 0xff7a2f, i: 3.6, d: 3.6, p: 1 });
      } else if (kind === "heal" || kind === "speed") {
        var heal = kind === "heal", c1 = lin(heal ? 0x3df09a : 0x45d4ff), c2 = lin(heal ? 0x14603f : 0x14507a);
        B.box(X, 0.095, Z, 0.84, 0.012, 0.84, c2, { bevel: 0.004 }); frame(G, X, Z, 0.45, 0.026, 0.108, c1);
        if (heal) { ringFlat(G, X, Z, 0.27, 0.31, 0.109, c1); for (k = 0; k < 4; k++) G.box(X + Math.sin(k * 1.571 + 0.785) * 0.36, 0.106, Z + Math.cos(k * 1.571 + 0.785) * 0.36, 0.07, 0.006, 0.07, c1, { ry: 0.785 }); }
        else for (k = -1; k < 2; k++) [-1, 1].forEach(function (s) { G.box(X + s * 0.11, 0.106, Z + k * 0.2, 0.28, 0.006, 0.055, c1, { ry: s * -0.7 }); });
        floats[kind].push([X, Z, x, y]); glows.push([X, Z, heal ? 0x39d98a : 0x4fd1ff, 0.42, 1.7]); lights.push({ x: X, y: 0.7, z: Z, c: heal ? 0x39d98a : 0x4fd1ff, i: 2.2, d: 2.8, p: 3 });
      }
    }

    /* zones de départ : liseré au sol, seulement sur le pourtour ; son ourlet sombre le détache des dalles de la même couleur */
    var ourlet = lin(0x170d2a);
    ctx.zones.forEach(function (zn) {
      var set = {}, c = lin(zn.color); zn.cells.forEach(function (v) { set[v[0] + "," + v[1]] = 1; });
      zn.cells.forEach(function (v) {
        if (open(v[0], v[1])) return;
        var X = v[0] + ox, Z = v[1] + oz;
        [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(function (d) {
          if (set[(v[0] + d[0]) + "," + (v[1] + d[1])]) return;
          G.box(X + d[0] * 0.44, 0.099, Z + d[1] * 0.44, d[0] ? 0.052 : 0.93, 0.008, d[0] ? 0.93 : 0.052, c);
          B.box(X + d[0] * 0.44, 0.0965, Z + d[1] * 0.44, d[0] ? 0.15 : 1.0, 0.008, d[0] ? 1.0 : 0.15, ourlet);
        });
      });
    });

    /* murs, avec un poteau à chaque extrémité */
    var posts = {};
    function edge(key) { return edgeAt(key, ox, oz); }
    /* volumes simples, pour les caméras : `boites` pour les cinématiques, `blockers` pour les rayons */
    var K = new Bag(), kc = lin(0xffffff), boites = [], Mu = new Bag(), Ml = new Bag(); Mu.s = []; Ml.s = [];
    function bloc(x, z, w, h, d, debout) { K.box(x, 0, z, w, h, d, kc); boites.push([x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, debout]); }
    function pied(x, z) { Mu.b = Ml.b = [x, z]; }
    ctx.edges.forEach(function (k) {
      var w = edge(k); if (!w) return;
      bloc(w.x, w.z, w.along ? 0.2 : 1, 0.72, w.along ? 1 : 0.2); pied(w.x, w.z);
      drawWall(Mu, Ml, rng(seedOf(k)), T, w.x, w.z, w.along);
      [-0.5, 0.5].forEach(function (o) { var px = w.along ? w.x : w.x + o, pz = w.along ? w.z + o : w.z; posts[px + "," + pz] = [px, pz]; });
    });
    Object.keys(posts).forEach(function (k) { pied(posts[k][0], posts[k][1]); drawPost(Mu, Ml, R, T, posts[k][0], posts[k][1]); });

    /* murs d'ARK : planches cerclées d'or, plus hauts que ceux du terrain. Ils restent debout devant l'objectif : c'est sa capacité */
    ctx.ark.forEach(function (k) {
      var w = edge(k); if (!w) return;
      bloc(w.x, w.z, w.along ? 0.2 : 1, 0.95, w.along ? 1 : 0.2, 1);
      var ry = w.along ? Math.PI / 2 : 0, wood = lin(0xa86a34), gold = lin(0xffb84a);
      for (var i = 0; i < 5; i++) { var o = -0.4 + i * 0.2; B.box(w.x + (w.along ? 0 : o), 0.02, w.z + (w.along ? o : 0), 0.19, 0.9 + (i % 2) * 0.05, 0.13, vary(wood, R, 0.25), { ry: ry, bevel: 0.03 }); }
      [0.24, 0.66].forEach(function (h) { B.box(w.x, h, w.z, 1.02, 0.08, 0.18, gold, { ry: ry, bevel: 0.015 }); });
      [-1, 1].forEach(function (s) { B.box(w.x + (w.along ? s * 0.095 : 0), 0.36, w.z + (w.along ? 0 : s * 0.095), 0.24, 0.24, 0.03, gold, { ry: ry, bevel: 0.02 }); B.box(w.x + (w.along ? s * 0.115 : 0), 0.42, w.z + (w.along ? 0 : s * 0.115), 0.1, 0.12, 0.03, shade(wood, 0.45), { ry: ry, bevel: 0.01 }); });
    });

    /* caisses destructibles */
    ctx.crates.forEach(function (c) {
      bloc(c.x + ox, c.y + oz, 0.76, 0.85, 0.76); pied(c.x + ox, c.y + oz);
      var X = c.x + ox, Z = c.y + oz, w = lin(0xa9743f), d = lin(0x6e4526);
      Mu.box(X, 0.1, Z, 0.76, 0.72, 0.76, w, { bevel: 0.03, bot: shade(w, 0.7) });
      [-1, 1].forEach(function (s) { [-1, 1].forEach(function (q) { Mu.box(X + s * 0.36, 0.1, Z + q * 0.36, 0.12, 0.76, 0.12, d); }); Mu.box(X, 0.42, Z + s * 0.385, 0.7, 0.1, 0.03, d); Mu.box(X + s * 0.385, 0.42, Z, 0.03, 0.1, 0.7, d); });
      var l = ctx.label("MUR", "#ffd9a0", c.hp + " PV"); l.position.set(X, 1.15, Z); l.scale.set(1.1, 0.4, 1); group.add(l);
    });

    /* dômes de GUARD : verre facetté */
    var domes = [];
    ctx.domes.forEach(function (z) {
      var d = LuxFx.verre(THREE, z.color, 0xfff6dc); d.scale.setScalar(1.52); d.position.set(z.x + ox, 0.1, z.y + oz); group.add(d); domes.push(d);
    });

    /* siège de l'histoire : deux tours, une arche et une porte de bois ferrée, tournée vers les assiégeants */
    function gate(X, Z, c, st, go) {
      var wood = lin(0x8a5a30), dark = shade(wood, 0.62), iron = lin(0x3a4250);
      bloc(X, Z, 0.8, 1.9, 0.95, 1);
      B.box(X, 0.09, Z, 0.7, 0.1, 0.96, shade(st, 0.8));
      [-1, 1].forEach(function (s) {
        var z = Z + s * 0.36;
        B.prism(X, 0.14, z, 8, 0.2, 0.17, 1.2, st, { bot: shade(st, 0.7) });
        B.prism(X, 1.34, z, 8, 0.22, 0.22, 0.12, shade(st, 1.15));
        for (var i = 0; i < 4; i++) { var a = i * 1.571 + 0.785; B.box(X + Math.sin(a) * 0.17, 1.46, z + Math.cos(a) * 0.17, 0.1, 0.1, 0.1, st, { ry: a }); }
        B.prism(X, 1.46, z, 4, 0.09, 0, 0.34, go);
        G.box(X + 0.19, 0.95, z, 0.03, 0.16, 0.07, c);
      });
      B.box(X, 1.06, Z, 0.26, 0.24, 0.5, shade(st, 1.08));
      B.box(X, 0.14, Z, 0.12, 0.94, 0.42, wood);
      [-0.105, 0.105].forEach(function (d) { B.box(X, 0.14, Z + d, 0.135, 0.9, 0.016, dark); });
      [0.32, 0.8].forEach(function (y) { B.box(X, y, Z, 0.15, 0.07, 0.42, iron); });
      ringFlat(G, X, Z, 0.445, 0.475, 0.108, c);
    }

    /* Pierre taillée : facettes profondes de face, arêtes qui s'allument de biais. */
    function gemme(c, eclat) {
      var m = new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(0.55), emissive: c, emissiveIntensity: 1.25 * eclat, roughness: 0.12, metalness: 0.1, flatShading: true });
      m.onBeforeCompile = function (s) {
        s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "vec3 nv = normalize(vViewPosition); float bi = 1.0 - abs(dot(normal, nv)), fa = fract(sin(dot(floor(normal * 6.0 + 0.5), vec3(12.9, 78.2, 37.7))) * 43758.5); totalEmissiveRadiance *= 0.26 + 1.35 * bi * bi + 0.55 * fa; totalEmissiveRadiance += vec3(0.9) * pow(max(bi, 0.0), 7.0);");
      };
      m.customProgramCacheKey = function () { return "gemme"; };
      return m;
    }

    /* objectifs : socle, cristal flottant et éclats en orbite */
    var gems = [], labels = [], rays = [];
    /* en partie, l'interface écrit les PV de l'objectif (étiquette nette) ; ailleurs, un simple nom flotte dans la scène */
    function enseigne(o, nom, X, y, Z) {
      if (ctx.enseignes) { labels.push({ team: o.team, nom: nom || "", power: o.power || "", hp: o.hp, x: X, y: y, z: Z }); return; }
      var l = ctx.label(nom || "OBJECTIF " + o.team, o.css, o.hp + " PV"); l.position.set(X, y + 0.27, Z); group.add(l);
    }
    ctx.objectives.forEach(function (o) {
      var X = o.x + ox, Z = o.y + oz, c = lin(o.color), st = shade(lin(T.w), 0.9), go = lin(0xf0c25a), eclat = Math.max(0.55, Math.min(1, 0.26 / (c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722)));
      if (o.gate) { gate(X, Z, c, st, go); glows.push([X, Z, o.color, 0.22, 2]); lights.push({ x: X, y: 1.5, z: Z, c: o.color, i: 1.8, d: 4, p: 0 }); enseigne(o, "La porte", X, 2.05, Z); return; }
      bloc(X, Z, 0.7, 1.7, 0.7, 1);
      B.prism(X, 0.09, Z, 8, 0.46, 0.44, 0.12, st, { bot: shade(st, 0.6) }); B.prism(X, 0.21, Z, 8, 0.36, 0.33, 0.12, shade(st, 1.12)); B.prism(X, 0.33, Z, 8, 0.2, 0.15, 0.3, st); B.prism(X, 0.63, Z, 8, 0.17, 0.3, 0.12, go, { bot: shade(go, 0.7) });
      for (var i = 0; i < 4; i++) { var a = i * 1.571 + 0.785; B.prism(X + Math.sin(a) * 0.27, 0.72, Z + Math.cos(a) * 0.27, 4, 0.05, 0, 0.26, go, { tx: Math.sin(a) * 0.05, tz: Math.cos(a) * 0.05 }); G.box(X + Math.sin(a) * 0.345, 0.23, Z + Math.cos(a) * 0.345, 0.09, 0.07, 0.02, c, { ry: a }); }
      ringFlat(G, X, Z, 0.445, 0.475, 0.108, c);
      for (i = 0; i < 12; i++) { a = i * PI2 / 12; G.box(X + Math.sin(a) * 0.405, 0.106, Z + Math.cos(a) * 0.405, i % 3 ? 0.02 : 0.05, 0.005, 0.045, c, { ry: a }); }
      var ray = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.24, 4.6, 14, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: c.clone().multiplyScalar(0.85) }, t: { value: 0 } }, vertexShader: "varying vec2 v; varying float f; void main(){ v = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); f = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p; }", fragmentShader: "uniform vec3 c; uniform float t; varying vec2 v; varying float f; void main(){ float a = pow(max(1.0 - v.y, 0.0), 1.7) * pow(max(f, 0.0), 1.6) * (0.55 + 0.12 * sin(v.y * 14.0 - t * 2.2)); gl_FragColor = vec4(c * a, 1.0); }" }));
      ray.position.set(X, 2.95, Z); ray.renderOrder = 6; ray.raycast = function () {}; group.add(ray); rays.push(ray);
      var g = new THREE.OctahedronGeometry(0.27), mt = gemme(c, eclat), gem = new THREE.Mesh(g, mt); gem.scale.y = 1.55; gem.castShadow = true;
      var orb = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.06), gemme(c, eclat), 4); orb.frustumCulled = false;
      gem.raycast = orb.raycast = function () {}; group.add(gem, orb); gems.push({ g: gem, o: orb, x: X, z: Z, p: gems.length * 2 });
      glows.push([X, Z, o.color, 0.26 * eclat, 2.2]); lights.push({ x: X, y: 1.5, z: Z, c: o.color, i: 2.2 * eclat, d: 4, p: 0 });
      enseigne(o, o.name, X, 1.85, Z);
    });

    group.add(B.mesh(solidMat(), true, true), G.mesh(glowMat()));
    if (Mu.p.length) { var murs = Mu.mesh(abaisse(solidMat(), "mur"), true, true); murs.customDepthMaterial = abaisse(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), "mur-ombre"); group.add(murs); }
    if (Ml.p.length) group.add(Ml.mesh(abaisse(glowMat(), "mur-lueur")));
    rocks.forEach(function (q) { bloc(q[0], q[1], 0.8, 0.75, 0.8, 1); });
    var blockers = K.mesh(new THREE.MeshBasicMaterial()); delete blockers.raycast; blockers.visible = false; group.add(blockers);

    var M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), ticks = [];
    function inst(geo, mat, n) { var m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.raycast = function () {}; group.add(m); return m; }

    /* lueur au sol : remplace une lampe par case */
    if (glows.length) {
      var gm = inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ctx.softTex(), transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }), glows.length), gc = new THREE.Color();
      glows.forEach(function (g, i) { gm.setMatrixAt(i, M.makeScale(g[4], 1, g[4]).setPosition(g[0], 0.114, g[1])); gm.setColorAt(i, gc.copy(lin(g[2])).multiplyScalar(g[3])); });
    }
    var fl = flames(fires, ctx.occupied); if (fl) { group.add(fl.mesh); ticks.push(fl.tick); }

    [["heal", CROSS, 0xeafff3, 0x2fe08c], ["speed", BOLT, 0xf2fcff, 0x2fc4ff]].forEach(function (f) {
      var L = floats[f[0]]; if (!L.length) return;
      var m = inst(extrude(f[1], 0.07), new THREE.MeshStandardMaterial({ color: lin(f[2]), emissive: lin(f[3]), emissiveIntensity: 0.55, roughness: 0.4, flatShading: true }), L.length), up = L.map(function () { return 1; }); m.castShadow = true;
      var mo = inst(new THREE.OctahedronGeometry(0.028), new THREE.MeshBasicMaterial({ color: lin(f[3]), toneMapped: false }), L.length * 4);
      ticks.push(function (t, eye) {
        L.forEach(function (c, i) {
          /* le symbole s'efface quand un champion occupe la case */
          up[i] += ((ctx.occupied(c[2], c[3]) ? 0 : near(eye, c[0], c[1])) - up[i]) * 0.15;
          var s = Math.max(0.001, up[i]);
          m.setMatrixAt(i, M.compose(P.set(c[0], 0.52 + 0.05 * Math.sin(t * 2 + i), c[1]), Q.setFromEuler(E.set(0, t * 0.9 + i, 0)), S.set(s, s, s)));
          for (var k = 0; k < 4; k++) { var u = (t * 0.35 + k * 0.25 + i * 0.13) % 1, a = k * 1.7 + i + u * 2, v = Math.sin(u * Math.PI); mo.setMatrixAt(i * 4 + k, M.compose(P.set(c[0] + Math.sin(a) * 0.3, 0.12 + u * 0.8, c[1] + Math.cos(a) * 0.3), Q.identity(), S.set(v, v, v))); }
        });
        m.instanceMatrix.needsUpdate = mo.instanceMatrix.needsUpdate = true;
      });
    });

    if (voids.length) {
      /* Un vrai trou dans le sol du monde : la fosse et son tourbillon sont dessinés avant tout le reste, puis un
         couvercle invisible, au ras des dalles, empêche l'herbe ou l'eau du décor de passer par-dessus. */
      var fosse = F.mesh(solidMat(), false, true), fond = Fg.mesh(glowMat()), cap = Fc.mesh(solidMat());
      fosse.renderOrder = fond.renderOrder = -4; cap.renderOrder = -2; cap.material.colorWrite = false; group.add(fosse, fond, cap);
      var V = new Bag(), va = lin(0x9a6cff), vb = lin(0x1a0b3a);
      for (var s = 0; s < 3; s++) for (var i = 0; i < 9; i++) { var a0 = s * 2.094 + i * 0.3, a1 = a0 + 0.3, r0 = 0.06 + i * 0.042, r1 = r0 + 0.042, w = 0.05, cc = va.clone().lerp(vb, i / 9), p = function (a, r) { return [Math.sin(a) * r, 0, Math.cos(a) * r]; }; V.quad(p(a0, r0), p(a0, r0 + w), p(a1, r1 + w), p(a1, r1), cc); }
      var vs = V.mesh(glowMat({ side: THREE.DoubleSide })), vm = inst(vs.geometry, vs.material, voids.length); vm.renderOrder = -3;
      ticks.push(function (t) { voids.forEach(function (v, i) { vm.setMatrixAt(i, M.compose(P.set(v[0], -0.85, v[1]), Q.setFromEuler(E.set(0, -t * 0.7 + i, 0)), S.set(1, 1, 1))); }); vm.instanceMatrix.needsUpdate = true; });
    }
    if (domes.length) ticks.push(function (t) { domes.forEach(function (d) { d.userData.tick(t); }); });
    if (gems.length) ticks.push(function (t) {
      rays.forEach(function (r) { r.material.uniforms.t.value = t; });
      gems.forEach(function (g) {
        g.g.position.set(g.x, 1.3 + 0.05 * Math.sin(t * 1.6 + g.p), g.z); g.g.rotation.y = t * 0.7;
        for (var i = 0; i < 4; i++) { var a = t * 0.9 + i * 1.571; g.o.setMatrixAt(i, M.compose(P.set(g.x + Math.sin(a) * 0.42, 1.25 + 0.12 * Math.sin(t * 2 + i * 2), g.z + Math.cos(a) * 0.42), Q.setFromEuler(E.set(0, a * 2, 0)), S.set(1, 1.7, 1))); }
        g.o.instanceMatrix.needsUpdate = true;
      });
    });

    var out = { group: group, blockers: blockers, boites: boites, labels: labels, lights: lights, tick: function (t, eye) { ticks.forEach(function (f) { f(t, eye); }); }, dispose: function () { disposeAll(group); } };
    out.tick(0);
    return out;
  }

  function frame(G, x, z, r, w, y, c) { [[0, -r, 2 * r + w, w], [0, r, 2 * r + w, w], [-r, 0, w, 2 * r], [r, 0, w, 2 * r]].forEach(function (q) { G.box(x + q[0], y, z + q[1], q[2], 0.004, q[3], c); }); }
  function ringFlat(G, x, z, r0, r1, y, c) {
    for (var i = 0; i < 24; i++) { var a = i / 24 * PI2, b = (i + 1) / 24 * PI2; G.quad([x + Math.sin(a) * r0, y, z + Math.cos(a) * r0], [x + Math.sin(a) * r1, y, z + Math.cos(a) * r1], [x + Math.sin(b) * r1, y, z + Math.cos(b) * r1], [x + Math.sin(b) * r0, y, z + Math.cos(b) * r0], c); }
  }

  /* Au plus `n` lampes : objectifs d'abord, puis réparties entre les cases. */
  function pickLights(list, n) {
    var L = list.slice().sort(function (a, b) { return a.p - b.p; }), keep = L.filter(function (l) { return l.p === 0; }), rest = L.filter(function (l) { return l.p; }), m = n - keep.length;
    if (rest.length > m) { var s = rest.length / m, r = []; for (var i = 0; i < m; i++) r.push(rest[Math.floor(i * s)]); rest = r; }
    return keep.concat(rest).slice(0, n);
  }

  /* ---------------- l'estrade des vainqueurs ----------------
     Taillée dans la pierre du monde, sertie de cristaux à la couleur de l'équipe. Centre en (0, 0), face à +z.
     o : { THREE, lin, id (carte), large, long (demi-côtés), haut, tint } */
  var SOCLE = { vallee: [0xb9ad97, 0xd6cbb4, 0xe0a63c], royaume: [0xcabfd2, 0xeee3d2, 0xf0b941], foret: [0x75806f, 0x9aa88a, 0xc99a4a], arene: [0x54486e, 0x7a6c98, 0xe08a3c] };
  function estrade(o) {
    THREE = o.THREE; lin = o.lin;
    var C = SOCLE[nameOf(o.id)].map(function (c) { return lin(c); }), st = C[0], clair = C[1], or = C[2], B = new Bag(), D = new Bag(), G = new Bag(), R = rng(77), q = Math.PI / 8, H = o.haut, L = o.large, P = o.long, g = new THREE.Group(), i, k;
    function etage(b, y, r0, r1, h, col, x) { b.prism(0, y, 0, 8, r0, r1, h, col, Object.assign({ ry: q, sx: L, sz: P }, x || {})); }
    function pt(a, r, y) { return [Math.sin(a) * r * L, y, Math.cos(a) * r * P]; }
    etage(B, 0, 1.24, 1.24, 0.2, shade(st, 0.72), { bot: shade(st, 0.5) }); etage(B, 0.2, 1.24, 1.19, 0.06, shade(clair, 1.05), { top: shade(st, 0.9) });
    etage(B, 0.26, 1.08, 1.04, H - 0.62, st, { bot: shade(st, 0.62) });
    etage(D, H - 0.37, 1.075, 1.075, 0.07, or, { bot: shade(or, 0.7) });
    etage(B, H - 0.3, 1.13, 1.13, 0.2, shade(clair, 0.85), { bot: shade(st, 0.7) }); etage(B, H - 0.1, 1.13, 1.06, 0.1, shade(clair, 1.0), { top: shade(st, 0.3) });
    /* dessus : huit dalles rayonnantes, un filet d'or, l'étoile de l'équipe au centre */
    for (i = 0; i < 8; i++) {
      var a = i / 8 * PI2 - q, b = a + PI2 / 8, m = (a + b) / 2, e = 0.012, c = vary(shade(st, i % 2 ? 0.56 : 0.47), R, 0.05), y = H + 0.012;
      B.quad(pt(a + e, 0.66, y), pt(a + e, 1.03, y), pt(b - e, 1.03, y), pt(b - e, 0.66, y), c);
      B.tri([0, y, 0], pt(a, 0.6, y), pt(b, 0.6, y), shade(st, i % 2 ? 0.42 : 0.36));
      D.quad(pt(a, 0.6, y + 0.004), pt(a, 0.655, y + 0.004), pt(b, 0.655, y + 0.004), pt(b, 0.6, y + 0.004), or);
      G.tri([0, y + 0.01, 0], pt(m - 0.2, 0.2, y + 0.008), pt(m, i % 2 ? 0.36 : 0.54, y + 0.006), shade(o.col = lin(o.tint), 1.1)); G.tri([0, y + 0.01, 0], pt(m, i % 2 ? 0.36 : 0.54, y + 0.006), pt(m + 0.2, 0.2, y + 0.008), shade(o.col, 0.72));
      /* une gemme sertie sur chaque face, un bouquet de cristaux à chaque angle */
      var f = [Math.sin(m) * L * 1.0, Math.cos(m) * P * 1.0], t = Math.atan2(Math.sin(m) * P, Math.cos(m) * L), u = [Math.cos(t), -Math.sin(t)], n = [Math.sin(t), Math.cos(t)], h = H * 0.42;
      var bout = function (dx, dy, dn) { return [f[0] * 0.985 + u[0] * dx + n[0] * dn, h + dy, f[1] * 0.985 + u[1] * dx + n[1] * dn]; }, s = [bout(-0.2, 0, 0.02), bout(0, -0.17, 0.02), bout(0.2, 0, 0.02), bout(0, 0.17, 0.02)], w = bout(0, 0, 0.12);
      for (k = 0; k < 4; k++) G.tri(s[k], s[(k + 1) % 4], w, shade(o.col, [0.7, 0.95, 1.25, 1][k]));
      var v = pt(a, 1.16, 0.26);
      for (k = 0; k < 3; k++) { var z = [0.34, 0.22, 0.17][k], dx = [0, 0.13, -0.12][k], dz = [0, 0.06, 0.08][k]; G.prism(v[0] + dx, v[1] - 0.02, v[2] + dz, 5, 0.055, 0.075, z, shade(o.col, 0.8), { side: o.col, ry: k + i, tx: dx * 0.3, tz: dz * 0.3 }); G.prism(v[0] + dx * 1.3, v[1] - 0.02 + z, v[2] + dz * 1.3, 5, 0.075, 0, z * 0.5, shade(o.col, 1.3), { ry: k + i }); }
    }
    g.add(B.mesh(solidMat(), true, true));
    var dore = solidMat(); dore.metalness = 0.65; dore.roughness = 0.34; g.add(D.mesh(dore, false, true));
    var cristal = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: o.col.clone(), emissiveIntensity: 0.5, roughness: 0.14, metalness: 0.1, flatShading: true }); g.add(G.mesh(cristal, false, true));
    g.userData.cristal = cristal;
    return g;
  }

  window.LuxBoard = { scenery: scenery, cells: cells, vue: vue, estrade: estrade, wall: wall, edge: edgeAt, theme: themeOf, nameOf: nameOf, pickLights: pickLights };
})();
