/* =========================================================================
   Luxeria — menu Terrains : le continent et l'analyse des terrains
   -------------------------------------------------------------------------
   Affichage seulement. Le continent est une image (tools/monde) animée par un
   canvas 2D : nuages, moulin, drapeaux, braseros, volcan, mer. Choisir un lieu
   plonge vers lui, puis montre son terrain en 3D (LuxBoard) avec ses cases
   expliquées. Rien ici ne choisit le terrain d'une partie : cela se fait en jouant.
   Le rendu 3D est celui du menu (LuxMenu.renderer) : un seul contexte graphique.
   ========================================================================= */
(function () {
  "use strict";

  /* Les seuls terrains du continent ; ceux des joueurs restent dans « Mes créations ».
     `conseils` : champions de la V0.1 à l'aise ici, avec la raison (faits lus sur la carte). */
  var LIEUX = [
    { id: "map1", lieu: "vallee", phrase: "Des prairies coupées de murets, avec du feu en travers du milieu.", conseils: [
      ["scrab", "Son gel atteint un adversaire même derrière un mur, et il y en a beaucoup ici."],
      ["cazou", "Il peut déposer un adversaire sur l'une des six cases de feu."],
      ["xixz", "Le feu ne laisse que des passages étroits au milieu : ses alliés y restent près de lui, dans son champ."]] },
    { id: "map2", lieu: "royaume", phrase: "Une cour de château ouverte au centre, avec le feu seulement sur les côtés.", conseils: [
      ["ad", "Les lignes du milieu sont dégagées : son soin porte à 4 cases en ligne droite."],
      ["abyss", "Le feu est loin du centre au début : ce Colosse peut tenir la place longtemps."],
      ["koga", "Les deux cases vitesse sont près du centre : il y double son déplacement, déjà grand."]] },
    { id: "user-1790786227257", lieu: "foret", phrase: "Une forêt trouée de vide devant chaque départ, avec des chemins serrés.", conseils: [
      ["jay", "Le vide resserre les chemins : ses alliés restent plus facilement dans son aura."],
      ["vini", "Les chemins serrés obligent à se battre de près : il attaque de près et renvoie les coups avec son reflet."],
      ["koga", "Avec 4 de mouvement, il contourne vite les trous."]] },
    { id: "map4", lieu: "arene", phrase: "Une arène carrée où quatre équipes entrent chacune par un côté.", conseils: [
      ["prince", "Il y a cinq cases soin, dont une au centre : sa pluie les bloque pour tout le monde."],
      ["xixz", "Les coups viennent de trois équipes : son champ protège les alliés proches de lui."],
      ["cazou", "Quatre cases de feu entourent le centre : il peut y déposer un adversaire."]] }
  ];

  /* Repères des deux images, en fractions : donnés par tools/monde/studio.mjs. */
  var IMAGES = {
    large: { src: "monde.webp", w: 2560, h: 1440, at: 0.62, lieux: { vallee: { pied: [0.1837, 0.6696], centre: [0.1868, 0.5666] }, foret: { pied: [0.3958, 0.4468], centre: [0.3967, 0.3584] }, royaume: { pied: [0.6089, 0.6744], centre: [0.6061, 0.5396] }, arene: { pied: [0.8003, 0.504], centre: [0.7927, 0.3872] } },
      moulin: [[0.1768, 0.5751], [0.2123, 0.5751], [0.1685, 0.5332]], lanternes: [[0.3653, 0.3609], [0.4247, 0.357], [0.4054, 0.3818], [0.3809, 0.3788]], drapeau: [[0.6121, 0.4067], [0.5676, 0.5446], [0.6539, 0.5446]], braseros: [[0.7428, 0.3158], [0.8313, 0.3158], [0.8514, 0.4272], [0.7575, 0.4272]], volcan: [0.9145, 0.5318] },
    haut: { src: "monde-portrait.webp", w: 1200, h: 2200, at: 0.5, lieux: { vallee: { pied: [0.4026, 0.2772], centre: [0.4027, 0.2273] }, foret: { pied: [0.6735, 0.4086], centre: [0.6733, 0.3566] }, royaume: { pied: [0.3832, 0.5987], centre: [0.3845, 0.5202] }, arene: { pied: [0.6526, 0.8139], centre: [0.6505, 0.7265] } },
      moulin: [[0.4007, 0.2294], [0.4563, 0.2294], [0.3989, 0.2072]], lanternes: [[0.6213, 0.3609], [0.7325, 0.3587], [0.699, 0.3742], [0.6524, 0.3721]], drapeau: [[0.3786, 0.4553], [0.3017, 0.53], [0.4597, 0.53]], braseros: [[0.5503, 0.6703], [0.7471, 0.6703], [0.7582, 0.7715], [0.5526, 0.7715]], volcan: [0.3879, 0.8251] }
  };

  var CALM = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var TALL = window.matchMedia("(max-aspect-ratio: 5/4)"), TAU = Math.PI * 2;
  var open = false, current = null, busy = false, turn = 0, kind = "";       // kind : information montrée
  var I = null, W = 0, H = 0, hover = "";                                     // image, taille du cadre, lieu survolé

  function el(id) { return document.getElementById(id); }
  function lieu(id) { return LIEUX.find(function (l) { return l.id === id; }); }
  function known() { return LIEUX.filter(function (l) { return GAME.maps[l.id]; }); }
  function title(m) { return m.name.charAt(0).toUpperCase() + m.name.slice(1); }
  function modes(m) { return mapFitsMode(m, "quad") ? "4 équipes" : "Objectif et Rampage"; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, CALM ? 0 : ms); }); }

  /* ---------------- le continent ---------------- */

  /* Le cadre recouvre l'écran ; un écran presque carré montre toute la hauteur du continent. */
  function fit() {
    var box = el("panel-terrains"), w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    I = IMAGES[TALL.matches ? "haut" : "large"];
    var k = Math.max(w / I.w, h / I.h), keep = 0.84 * I.h;
    if (I === IMAGES.haut && k * keep > h) k = h / keep;
    W = I.w * k; H = I.h * k;
    var c = el("monde-cadre"), img = el("monde-image");
    c.style.width = W + "px"; c.style.height = H + "px";
    c.style.left = (w - W) / 2 + "px"; c.style.top = (h - H) * (h < H && k * I.w <= w ? 0.72 : I.at) + "px";
    c.classList.toggle("bords", W < w - 1);
    if (img.getAttribute("src") !== I.src) { img.src = I.src; sea = null; }
    var v = el("monde-vie"), r = LuxDevice.ratio(1.5, 2.1);
    v.width = Math.round(W * r); v.height = Math.round(H * r);
    places();
  }

  function places() {
    var host = el("monde-lieux");
    host.innerHTML = known().map(function (l) {
      var m = GAME.maps[l.id], p = I.lieux[l.lieu];
      return '<button type="button" class="lieu" data-terrain="' + l.id + '" style="left:' + p.pied[0] * 100 + "%;top:" + p.pied[1] * 100 + "%;--haut:" + (p.pied[1] - p.centre[1]) * H * 1.9 + 'px">' +
        "<span><strong></strong><small><i>" + m.cols + " × " + m.rows + " · </i>" + modes(m) + "</small></span></button>";
    }).join("");
    var edge = el("panel-terrains").getBoundingClientRect();
    known().forEach(function (l, i) {
      var tag = host.children[i].firstChild, r;
      tag.querySelector("strong").textContent = title(GAME.maps[l.id]);
      r = tag.getBoundingClientRect();                                  // un nom reste entier au bord de l'écran
      if (r.width) tag.style.marginLeft = Math.max(0, edge.left + 6 - r.left) - Math.max(0, r.right - edge.right + 6) + "px";
    });
  }

  /* ---------------- la vie du continent (canvas 2D) ---------------- */

  var sea = null, clouds = new Image(), last = 0, raf = 0;
  /* nuages : [rangée, vitesse, taille, dessin, départ] ; ils longent la mer, jamais un lieu */
  var SKY = [[0.07, 0.006, 0.17, 0, 0.1], [0.14, 0.0085, 0.12, 1, 0.55], [0.045, 0.005, 0.2, 2, 0.8], [0.95, 0.009, 0.21, 0, 0.3], [0.99, 0.007, 0.25, 1, 0.75], [0.93, 0.011, 0.13, 2, 0.02]];
  var SHADE = [[0.36, 0.008, 0.14, 0.2], [0.62, 0.0065, 0.18, 0.65], [0.78, 0.009, 0.12, 0.9]];

  /* Points de mer, trouvés dans l'image : des reflets y brillent. */
  function findSea(img) {
    sea = [];
    var c = document.createElement("canvas"), w = c.width = 120, h = c.height = Math.round(120 * I.h / I.w), g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0, w, h);
    var d = g.getImageData(0, 0, w, h).data;
    for (var i = 0; i < 1500 && sea.length < 90; i++) {
      var x = Math.floor(Math.random() * w), y = Math.floor(Math.random() * h), q = (y * w + x) * 4;
      if (d[q + 2] > 150 && d[q + 2] - d[q] > 90) sea.push([(x + 0.5) / w, (y + 0.5) / h, Math.random() * TAU, 0.6 + Math.random()]);
    }
  }

  function halo(g, x, y, r, color, a) {
    var s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, "rgba(" + color + "," + a + ")"); s.addColorStop(1, "rgba(" + color + ",0)");
    g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function paint(t) {
    var v = el("monde-vie"), g = v.getContext("2d"), w = v.width, h = v.height, u = w / (I === IMAGES.haut ? 900 : 1600), img = el("monde-image"), i;
    function X(p) { return p[0] * w; } function Y(p) { return p[1] * h; }
    g.clearRect(0, 0, w, h);
    if (!sea && img.complete && img.naturalWidth) findSea(img);

    g.lineCap = "round"; g.lineWidth = 1.6 * u; g.strokeStyle = "#dff6ff";
    (sea || []).forEach(function (s) {
      var a = Math.sin(t * s[3] + s[2]);
      if (a < 0.25) return;
      g.globalAlpha = (a - 0.25) * 0.75;
      g.beginPath(); g.moveTo(s[0] * w - 6 * u * a, s[1] * h); g.lineTo(s[0] * w + 6 * u * a, s[1] * h); g.stroke();
    });
    g.globalAlpha = 1;

    /* lieu survolé : un anneau de lumière à son pied */
    known().forEach(function (l) {
      if (l.id !== hover) return;
      var c = I.lieux[l.lieu], cx = X(c.centre), cy = (Y(c.pied) + Y(c.centre)) / 2 + 12 * u, r = 100 * u + 5 * u * Math.sin(t * 4);
      g.lineWidth = 4 * u; g.strokeStyle = "rgba(255,240,180,.95)"; g.shadowColor = "#ffd75e"; g.shadowBlur = 18 * u;
      g.setLineDash([26 * u, 14 * u]); g.lineDashOffset = -t * 30 * u;
      g.beginPath(); g.ellipse(cx, cy, r, r * 0.62, 0, 0, TAU); g.stroke();
      g.setLineDash([]); g.shadowBlur = 0;
    });

    /* moulin : ailes posées sur la façade peinte */
    var o = I.moulin[0], ex = [X(I.moulin[1]) - X(o), Y(I.moulin[1]) - Y(o)], ey = [X(I.moulin[2]) - X(o), Y(I.moulin[2]) - Y(o)], k = 0.98;
    g.save(); g.transform(ex[0], ex[1], ey[0], ey[1], X(o), Y(o));
    for (i = 0; i < 4; i++) {
      g.save(); g.rotate(t * 0.8 + i * Math.PI / 2);
      g.fillStyle = "#7a5234"; g.fillRect(-0.025, 0, 0.05, k);
      g.fillStyle = "#fff6df"; g.fillRect(0.02, 0.26, 0.2, k - 0.28);
      g.fillStyle = "rgba(160,120,70,.55)"; for (var j = 0; j < 4; j++) g.fillRect(0.02, 0.3 + j * 0.18, 0.2, 0.02);
      g.restore();
    }
    g.fillStyle = "#5f3f28"; g.beginPath(); g.arc(0, 0, 0.09, 0, TAU); g.fill();
    g.restore();

    /* drapeaux du château */
    I.drapeau.forEach(function (p, n) {
      var L = (n ? 13 : 20) * u, x = X(p), y = Y(p) + 2 * u, s = Math.sin(t * 3.4 + n) * 3 * u, s2 = Math.sin(t * 3.4 + n + 1.6) * 3 * u;
      g.fillStyle = n ? "#8d5cff" : "#f6c04a";
      g.beginPath(); g.moveTo(x, y - 5 * u); g.quadraticCurveTo(x + L * 0.5, y - 5 * u + s, x + L, y + s2); g.quadraticCurveTo(x + L * 0.5, y + 5 * u + s, x, y + 5 * u); g.fill();
    });

    g.globalCompositeOperation = "lighter";
    I.lanternes.forEach(function (p, n) { halo(g, X(p), Y(p), 15 * u, "255,214,110", 0.5 + 0.25 * Math.sin(t * 2 + n * 1.7)); });
    var tree = I.lieux.foret.centre;                                          // lucioles autour du grand arbre
    for (i = 0; i < 12; i++) {
      var a = i * 2.4 + t * (0.12 + (i % 3) * 0.05), rr = (45 + (i * 37) % 60) * u;
      halo(g, X(tree) + Math.cos(a) * rr, Y(tree) + Math.sin(a * 1.3) * rr * 0.55, 5 * u, "220,255,140", 0.35 + 0.45 * Math.sin(t * 2.3 + i * 2));
    }
    I.braseros.forEach(function (p, n) {
      halo(g, X(p), Y(p), 26 * u, "255,120,40", 0.45 + 0.12 * Math.sin(t * 9 + n * 2));
      for (var f = 0; f < 3; f++) { var q = (t * 1.3 + f / 3 + n * 0.2) % 1; halo(g, X(p) + Math.sin(t * 5 + f * 2 + n) * 2.5 * u, Y(p) - q * 17 * u, (8 - q * 6) * u, "255,190,80", 0.8 * (1 - q)); }
    });
    halo(g, X(I.volcan), Y(I.volcan) + 8 * u, 46 * u, "255,96,30", 0.5 + 0.12 * Math.sin(t * 1.7));
    for (i = 0; i < 7; i++) { var e = (t * 0.32 + i / 7) % 1; halo(g, X(I.volcan) + Math.sin(i * 5 + e * 3) * 26 * u * e, Y(I.volcan) - e * 62 * u, 4 * u, "255,170,60", 0.9 * (1 - e)); }
    g.globalCompositeOperation = "source-over";
    for (i = 0; i < 6; i++) {
      var s = (t * 0.085 + i / 6) % 1, sr = (12 + s * 32) * u;
      halo(g, X(I.volcan) + (s * 46 + Math.sin(t * 0.7 + i * 2) * 6) * u, Y(I.volcan) - (6 + s * 105) * u, sr, "92,74,108", 0.62 * Math.sin(Math.PI * Math.min(1, s * 1.15)));
    }

    /* ombres de nuages sur les terres, oiseaux, puis nuages sur la mer */
    SHADE.forEach(function (c) { g.save(); g.translate((((c[3] + t * c[1]) % 1.4) - 0.2) * w, c[0] * h); g.scale(1, 0.42); halo(g, 0, 0, c[2] * w, "10,32,62", 0.26); g.restore(); });
    g.strokeStyle = "rgba(255,255,255,.95)"; g.lineWidth = 2 * u;
    for (i = 0; i < 6; i++) {
      var bx = (((t * 0.018 + (i > 2 ? 0.55 : 0)) % 1.3) - 0.15) * w + (i % 3) * 20 * u, by = (i > 2 ? 0.7 : 0.24) * h + ((i % 3) === 1 ? -12 : 0) * u + Math.sin(t * 0.6 + (i > 2 ? 2 : 0)) * 16 * u, f2 = Math.sin(t * 7 + i) * 4 * u;
      g.beginPath(); g.moveTo(bx - 8 * u, by - f2); g.quadraticCurveTo(bx - 3 * u, by - 3 * u, bx, by); g.quadraticCurveTo(bx + 3 * u, by - 3 * u, bx + 8 * u, by - f2); g.stroke();
    }
    if (clouds.complete && clouds.naturalWidth) SKY.forEach(function (c) {
      var cw = c[2] * w * (I === IMAGES.haut ? 1.9 : 1), x = (((c[4] + t * c[1]) % 1.5) - 0.25) * w, sw = clouds.naturalWidth / 3, sh = clouds.naturalHeight, ch = cw * sh / sw;
      g.globalAlpha = 0.93;
      g.drawImage(clouds, c[3] * sw, 0, sw, sh, x - cw / 2, c[0] * h - ch / 2 + Math.sin(t * 0.4 + c[4] * 9) * 4 * u, cw, ch);
    });
    g.globalAlpha = 1;
  }

  /* ---------------- le terrain en 3D ---------------- */

  var T = null, R = null, scene, camera, mood, lamps, soft = null, V = null;  // V : terrain affiché
  var yaw = 0, yawT = 0, tilt = 0.9, tiltT = 0.9, zoom = 1, zoomT = 1, base = 20, touched = false, drop = 0;

  function lin(c) { return new T.Color(c).convertSRGBToLinear(); }
  function softTex() {
    if (soft) return soft;
    var c = document.createElement("canvas"); c.width = c.height = 64;
    halo(c.getContext("2d"), 32, 32, 32, "255,255,255", 1);
    soft = new T.CanvasTexture(c); soft.userData = { shared: true };
    return soft;
  }
  function label(text, css) {
    var c = document.createElement("canvas"), g = c.getContext("2d"); c.width = 512; c.height = 96;
    g.font = "700 50px Luxeria, Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.lineWidth = 12; g.lineJoin = "round"; g.strokeStyle = "rgba(6,20,36,.85)"; g.strokeText(text, 256, 50); g.fillStyle = css; g.fillText(text, 256, 50);
    var x = new T.CanvasTexture(c); x.encoding = T.sRGBEncoding;
    var s = new T.Sprite(new T.SpriteMaterial({ map: x, transparent: true, depthTest: false, toneMapped: false }));
    s.scale.set(2.6, 0.49, 1); s.renderOrder = 20;
    return s;
  }

  function stage3d() {
    T = window.__THREE_MOD || window.THREE; R = window.LuxMenu && LuxMenu.ensure();
    if (!T || !R || !window.LuxBoard || R.getContext().isContextLost()) return false;
    if (scene) return true;
    R.domElement.addEventListener("webglcontextlost", function () { if (V) { clean(); showPhoto(); info(""); } });
    scene = new T.Scene(); scene.fog = new T.Fog(0xffffff, 34, 62);
    camera = new T.PerspectiveCamera(32, 1, 0.5, 520);
    mood = { hemi: new T.HemisphereLight(), key: new T.DirectionalLight(), fill: new T.DirectionalLight() };
    mood.key.castShadow = true;
    Object.assign(mood.key.shadow.camera, { left: -11.5, right: 11.5, top: 11.5, bottom: -11.5, near: 4, far: 38 });
    mood.key.shadow.bias = -0.0006; mood.key.shadow.normalBias = 0.022;
    LuxMenu.post.regler(LuxDevice.kind === "phone" ? "mobile" : LuxDevice.kind === "tablet" ? "performance" : "equilibre"); LuxRender.ombres(mood.key, LuxMenu.post.profil, R);
    scene.add(mood.hemi, mood.key, mood.fill);
    lamps = [0, 1, 2, 3, 4].map(function () { var l = new T.PointLight(0xffffff, 0, 4, 2); scene.add(l); return l; });
    return true;
  }

  function has(list, x, y) { return (list || []).some(function (c) { return c && c[0] === x && c[1] === y; }); }
  function teams(m) { return ["A", "B", "C", "D"].filter(function (p) { return (m.startZones && m.startZones[p] || []).length && (p < "C" || mapFitsMode(m, "quad")); }); }
  function at(m, x, y) { return has(m.voidCells, x, y) ? "void" : has(m.fireCells, x, y) ? "fire" : has(m.healCells, x, y) ? "heal" : has(m.speedCells, x, y) ? "speed" : null; }

  function goalsOf(m) { return mapFitsMode(m, "quad") ? [] : ["A", "B"].filter(function (p) { return m.objectives && m.objectives[p]; }); }

  function build(m, id) {
    clean();
    var goals = goalsOf(m);
    var ctx = {
      THREE: T, lin: lin, softTex: softTex, label: label, id: id, cols: m.cols, rows: m.rows,
      kind: function (x, y) { return m.tiles && m.tiles[y] && m.tiles[y][x] === 1 ? "rock" : at(m, x, y); },
      occupied: function () { return false; },
      zones: teams(m).map(function (p) { return { cells: m.startZones[p], color: TEAM_COLORS[p] }; }),
      edges: m.edgesWalls || [], ark: [], crates: [], domes: [],
      objectives: goals.map(function (p) { return { team: p, x: m.objectives[p].x, y: m.objectives[p].y, color: TEAM_COLORS[p], css: p === "A" ? "#ffe39a" : "#d9b8ff", hp: 20 }; })
    };
    V = { m: m, goals: goals, scenery: LuxBoard.scenery(ctx), cells: LuxBoard.cells(ctx), mark: null };
    scene.add(V.scenery.group, V.cells.group);
    var A = V.scenery.theme;
    mood.hemi.color.copy(lin(A.hemi[0])); mood.hemi.groundColor.copy(lin(A.hemi[1])); mood.hemi.intensity = A.hemi[2];
    mood.key.color.copy(lin(A.key[0])); mood.key.intensity = A.key[1];
    mood.fill.color.copy(lin(A.fill[0])); mood.fill.intensity = A.fill[1];
    var s = V.scenery.look.soleil; mood.key.position.fromArray(s).normalize().multiplyScalar(21); mood.fill.position.set(-s[0] * 10, 6, -s[2] * 10);
    V.scenery.lumiere();
    var L = LuxBoard.pickLights(V.cells.lights, lamps.length);
    lamps.forEach(function (l, i) { var q = L[i]; l.intensity = q ? q.i : 0; if (q) { l.color.copy(lin(q.c)); l.distance = q.d; l.position.set(q.x, q.y, q.z); } });
    pose(); yaw = yawT; tilt = tiltT; zoom = zoomT = 1; touched = false; drop = CALM ? 0 : 1;
  }
  /* angle de départ : le plateau en longueur sur un écran vertical */
  function pose() {
    var quad = V.m.cols === V.m.rows;
    yawT = quad ? 0.4 : TALL.matches ? Math.PI / 2 : 0.18; tiltT = TALL.matches ? 1.02 : 0.88;
  }
  function clean() {
    if (!V) return;
    mark([]);
    scene.remove(V.scenery.group, V.cells.group);
    V.scenery.dispose(); V.cells.dispose();
    V = null;
  }

  /* Volumes lumineux sur les cases (ou les murs) dont on parle. */
  function mark(list, color, walls, tint) {
    if (V.mark) { scene.remove(V.mark); V.mark.geometry.dispose(); V.mark.material.dispose(); V.mark = null; }
    if (!list.length) return;
    var ox = -(V.m.cols - 1) / 2, oz = -(V.m.rows - 1) / 2, M = new T.Matrix4();
    V.mark = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false }), list.length);
    list.forEach(function (c, i) {
      if (walls) M.makeScale(c[2] ? 0.26 : 1.04, 0.84, c[2] ? 1.04 : 0.26).setPosition(c[0] + ox, 0.42, c[1] + oz);
      else M.makeScale(0.94, 0.5, 0.94).setPosition(c[0] + ox, 0.36, c[1] + oz);
      V.mark.setMatrixAt(i, M); V.mark.setColorAt(i, lin(tint ? tint(c) : color));
    });
    V.mark.renderOrder = 12; V.mark.frustumCulled = false;
    scene.add(V.mark);
  }

  /* Place laissée libre par la fiche : le terrain s'y centre, le ciel remplit tout l'écran. */
  function room() {
    var host = el("analyse-scene"), w = host.clientWidth, h = host.clientHeight, H0 = host.getBoundingClientRect(), f = el("analyse-fiche").getBoundingClientRect(), top = el("analyse-tete").getBoundingClientRect();
    if (!w || !h) return null;
    var free = { w: w, h: h, x0: 0, x1: w, y0: top.bottom - H0.top, y1: h };
    if (f.width > w * 0.7) free.y1 = f.top - H0.top; else if (f.left - H0.left > w / 2) free.x1 = f.left - H0.left; else free.x0 = f.right - H0.left;
    return free;
  }
  function frame3d() {
    var free = V && R && room();
    if (!free) return;
    var w = free.w, h = free.h;
    R.setPixelRatio(LuxDevice.ratio(V.ratio || 1.75, 2.1 * (V.ratio || 1.75))); R.setSize(w, h, false);
    camera.aspect = w / h;
    camera.setViewOffset(w, h, w / 2 - (free.x0 + free.x1) / 2, h / 2 - (free.y0 + free.y1) / 2, w, h);
    /* recule jusqu'à ce que les quatre coins tiennent dans la place libre */
    var fw = (free.x1 - free.x0) / w, fh = (free.y1 - free.y0) / h, a = V.m.cols / 2 + 0.7, b = V.m.rows / 2 + 0.7, p = new T.Vector3();
    var fov = Math.tan(camera.fov * Math.PI / 360);
    for (base = 10; base < 90; base += 0.5) {
      var ok = [[-a, -b], [a, -b], [a, b], [-a, b]].every(function (q) {
        var x = q[0] * Math.cos(yawT) - q[1] * Math.sin(yawT), z = q[0] * Math.sin(yawT) + q[1] * Math.cos(yawT), up = -z * Math.sin(tiltT), dist = base - z * Math.cos(tiltT);
        p.set(x / (dist * fov * camera.aspect), up / (dist * fov), 0);
        return dist > 1 && Math.abs(p.x) < fw * 0.97 && Math.abs(p.y) < fh * 0.93;
      });
      if (ok) break;
    }
  }

  var slow = 0;
  function draw3d(t, dt) {
    var e = 1 - Math.exp(-dt * 8);
    if (!touched && !CALM) yawT += Math.cos(t * 0.35) * 0.055 * dt;           // léger balancement tant qu'on n'y touche pas
    yaw += (yawT - yaw) * e; tilt += (tiltT - tilt) * e; zoom += (zoomT - zoom) * e;
    drop = Math.max(0, drop - dt / 1.3);
    var fall = drop * drop * drop, d = base * zoom * (1 + fall * 1.6), ti = Math.min(1.5, tilt + fall * 0.5), y = yaw - fall * 0.9;
    camera.position.set(Math.sin(y) * Math.cos(ti) * d, Math.sin(ti) * d, Math.cos(y) * Math.cos(ti) * d);
    camera.lookAt(0, 0, 0);
    V.scenery.recul(d);
    V.scenery.tick(t); V.cells.tick(t, camera.position);
    if (V.mark) V.mark.material.opacity = CALM ? 0.55 : 0.55 + 0.2 * Math.sin(t * 4);
    LuxMenu.post.render(scene, camera, { vig: 0.28 });
    /* appareil lent : image moins fine plutôt que saccadée */
    slow = dt > 0.034 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 25 && (V.ratio || 1.75) > 1) { V.ratio = (V.ratio || 1.75) > 1.3 ? 1.25 : 1; slow = 0; frame3d(); }
  }

  /* ---------------- sans 3D : la photo du terrain ---------------- */

  /* Photos prises par tools/monde/photos.mjs avec cette même caméra : on sait donc où
     tombe chaque case, pour l'éclairer et la toucher comme en 3D. */
  var PHOTO = { w: 2560, h: 1600, fov: 32, yaw: 0.18, tilt: 0.88, far: 46, quadYaw: 0.4, quadFar: 54 };
  var F = null, again = 0;                                                    // F : photo affichée

  function shotOf(m) { var q = m.cols === m.rows; return { yaw: q ? PHOTO.quadYaw : PHOTO.yaw, d: q ? PHOTO.quadFar : PHOTO.far }; }
  function spotOn(m, x, y, z) {                                               // point du terrain -> pixel de la photo
    var s = shotOf(m), a = Math.sin(s.yaw), b = Math.cos(s.yaw), c = Math.sin(PHOTO.tilt), e = Math.cos(PHOTO.tilt);
    var k = PHOTO.h / 2 / Math.tan(PHOTO.fov * Math.PI / 360) / (s.d - (x * a * e + y * c + z * b * e));
    return [PHOTO.w / 2 + (x * b - z * a) * k, PHOTO.h / 2 - (y * e - (x * a + z * b) * c) * k];
  }
  /* contour d'un volume posé au centre (x, z), en pixels de la photo */
  function outline(m, x, z, w, d, y0, y1) {
    var P = [], ox = x - (m.cols - 1) / 2, oz = z - (m.rows - 1) / 2;
    [-1, 1].forEach(function (i) { [-1, 1].forEach(function (j) { [y0, y1].forEach(function (y) { P.push(spotOn(m, ox + i * w / 2, y, oz + j * d / 2)); }); }); });
    P.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function half(l) {
      var o = [];
      l.forEach(function (p) {
        while (o.length > 1 && (o[o.length - 1][0] - o[o.length - 2][0]) * (p[1] - o[o.length - 2][1]) - (o[o.length - 1][1] - o[o.length - 2][1]) * (p[0] - o[o.length - 2][0]) <= 0) o.pop();
        o.push(p);
      });
      return o.slice(0, -1);
    }
    return half(P).concat(half(P.slice().reverse()));
  }

  function showPhoto() {
    var m = GAME.maps[current], fog = LuxBoard.theme(current).fog;
    F = { m: m, box: document.createElement("div") };
    F.box.className = "analyse-photo";
    F.box.innerHTML = '<img alt="" draggable="false" src="terrain-' + lieu(current).lieu + '.webp"><svg viewBox="0 0 ' + PHOTO.w + " " + PHOTO.h + '" aria-hidden="true"></svg>';
    el("analyse-scene").appendChild(F.box);
    el("analyse-scene").style.background = "#" + ("00000" + fog.toString(16)).slice(-6);
    el("terrain-analyse").classList.add("en-photo");
    framePhoto();
    /* la 3D peut encore arriver : on la redemande quelques fois, sans déranger la lecture */
    var tries = 0;
    clearInterval(again);
    again = setInterval(function () {
      if (!F || ++tries > 10) { clearInterval(again); return; }
      if (busy || document.hidden || !stage3d()) return;
      var k = kind;
      showScene(); kind = ""; info(k);
    }, 1500);
  }
  function hidePhoto() {
    clearInterval(again);
    if (F) F.box.remove();
    F = null;
    el("analyse-scene").style.background = "";
    el("terrain-analyse").classList.remove("en-photo");
  }
  /* le plateau tient dans la place libre, le ciel déborde tout autour */
  function framePhoto() {
    var free = F && room();
    if (!free) return;
    var a = F.m.cols / 2 + 0.9, b = F.m.rows / 2 + 0.9, q = [[-a, -b], [a, -b], [a, b], [-a, b]].map(function (p) { return spotOn(F.m, p[0], 0, p[1]); });
    var xs = q.map(function (p) { return p[0]; }), ys = q.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys);
    var k = Math.min((free.x1 - free.x0) * 0.97 / (x1 - x0), (free.y1 - free.y0) * 0.93 / (y1 - y0));
    F.box.style.width = PHOTO.w * k + "px"; F.box.style.height = PHOTO.h * k + "px";
    F.box.style.left = (free.x0 + free.x1) / 2 - (x0 + x1) / 2 * k + "px";
    F.box.style.top = (free.y0 + free.y1) / 2 - (y0 + y1) / 2 * k + "px";
  }
  function markPhoto(list, color, walls, tint) {
    F.box.querySelector("svg").innerHTML = list.map(function (c) {
      var o = walls ? outline(F.m, c[0], c[1], c[2] ? 0.26 : 1.04, c[2] ? 1.04 : 0.26, 0, 0.84) : outline(F.m, c[0], c[1], 0.94, 0.94, 0.1, 0.3);
      return '<polygon points="' + o.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" ") + '" fill="' + (tint ? tint(c) : color) + '"/>';
    }).join("");
  }
  function touchPhoto(e) {
    var r = F.box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * PHOTO.w, y = (e.clientY - r.top) / r.height * PHOTO.h, m = F.m;
    for (var i = 0; i < m.cols; i++) for (var j = 0; j < m.rows; j++) {
      var o = outline(m, i, j, 1, 1, 0.1, 0.1), inside = false;
      for (var n = 0, l = o.length - 1; n < o.length; l = n++) if ((o[n][1] > y) !== (o[l][1] > y) && x < (o[l][0] - o[n][0]) * (y - o[n][1]) / (o[l][1] - o[n][1]) + o[n][0]) inside = !inside;
      if (inside) { explain(m, i, j); return; }
    }
  }
  /* Outil hors jeu : l'image d'un terrain, prise avec la caméra décrite par PHOTO. */
  async function photo(id) {
    if (open || !stage3d()) return null;
    var m = GAME.maps[id], s = shotOf(m), e = Math.cos(PHOTO.tilt);
    build(m, id);
    await V.scenery.ready;
    R.setPixelRatio(1); R.setSize(PHOTO.w, PHOTO.h, false); R.toneMappingExposure = 1;
    camera.clearViewOffset(); camera.aspect = PHOTO.w / PHOTO.h; camera.fov = PHOTO.fov; camera.updateProjectionMatrix();
    camera.position.set(Math.sin(s.yaw) * e * s.d, Math.sin(PHOTO.tilt) * s.d, Math.cos(s.yaw) * e * s.d); camera.lookAt(0, 0, 0);
    V.scenery.recul(s.d);
    V.scenery.tick(8); V.cells.tick(8, camera.position);
    LuxMenu.post.render(scene, camera, {});
    var url = R.domElement.toDataURL("image/webp", 0.86);
    clean(); R.toneMappingExposure = 0.8; LuxMenu.resize();
    return url;
  }

  /* ---------------- la fiche ---------------- */

  /* Une entrée par information : nombre, texte et endroits à éclairer. */
  function facts(m) {
    var zones = teams(m), quad = mapFitsMode(m, "quad"), walls = (m.edgesWalls || []).map(function (k) {
      var q = k.split("-").map(function (s) { return s.split(",").map(Number); });
      return [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2, q[0][1] === q[1][1]];
    });
    /* une case de départ ou un objectif prend la couleur de son équipe */
    function tint(c) { return TEAM_COLORS[zones.find(function (p) { return has(m.startZones[p], c[0], c[1]); }) || "A"]; }
    var out = [
      { k: "fire", name: "Feu", color: "#ff7a2f", at: m.fireCells || [], text: "Un champion perd 1 PV à chaque case de feu traversée, et 1 PV au début de son tour s'il y reste." },
      { k: "heal", name: "Soin", color: "#39d98a", at: m.healCells || [], text: "Un champion qui s'arrête sur cette case récupère 1 PV." },
      { k: "speed", name: "Vitesse", color: "#4fd1ff", at: m.speedCells || [], text: "Cette case double le déplacement qu'il reste au champion pendant ce tour." },
      { k: "void", name: "Vide", color: "#9a6cff", at: m.voidCells || [], text: "Personne ne peut passer par cette case. Les attaques passent au-dessus." },
      { k: "wall", name: "Murs", color: "#ff5ac8", at: walls, walls: true, text: "Un mur bloque le passage et les attaques. Contournez-le ou cachez-vous derrière." },
      { k: "zone", name: "Départs", color: "#ffe08a", tint: tint, n: zones.length, at: zones.reduce(function (l, p) { return l.concat(m.startZones[p]); }, []),
        text: "Chaque équipe pose ses champions dans sa zone, entourée de sa couleur : " + zones.map(function (p) { return p + (p === "A" ? " en jaune" : p === "B" ? " en violet" : p === "C" ? " en vert" : " en bleu"); }).join(", ") + "." }
    ];
    if (!quad) out.push({ k: "goal", name: "Objectifs", color: "#ffe39a", tint: tint, at: ["A", "B"].filter(function (p) { return m.objectives && m.objectives[p]; }).map(function (p) { return [m.objectives[p].x, m.objectives[p].y]; }),
      text: "En mode Objectif, chaque équipe pose le sien où elle veut dans sa zone de départ. Leur place ici est un exemple." });
    return out.filter(function (f) { return f.at.length; });
  }

  function fill() {
    var l = lieu(current), m = GAME.maps[current];
    el("analyse-nom").textContent = title(m);
    el("analyse-modes").textContent = m.cols + " × " + m.rows + " cases · " + modes(m);
    el("analyse-phrase").textContent = l.phrase;
    el("analyse-cases").innerHTML = facts(m).map(function (f) {
      return '<button type="button" data-info="' + f.k + '" aria-pressed="false" style="--c:' + f.color + '"><i></i>' + f.name + "<b>" + (f.n || f.at.length) + "</b></button>";
    }).join("");
    el("analyse-conseils").innerHTML = l.conseils.filter(function (c) { return charById(c[0]); }).map(function (c) {
      return '<li><span class="visage" data-face="' + c[0] + '"></span><p><strong>' + charById(c[0]).name + "</strong> " + c[1] + "</p></li>";
    }).join("");
    el("analyse-conseils").querySelectorAll("[data-face]").forEach(function (n) { LuxShowcase.face(n, n.dataset.face); });
    el("analyse-fiche").scrollTop = 0;
    info("");
  }

  /* `cell` : une seule case, touchée sur le terrain. */
  function info(k, cell) {
    var f = facts(GAME.maps[current]).find(function (x) { return x.k === k; });
    if (!cell && k === kind) f = null;                                          // second appui : on éteint
    kind = f && !cell ? k : "";
    el("analyse-cases").querySelectorAll("button").forEach(function (b) { var on = !!f && b.dataset.info === k; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    el("analyse-texte").textContent = f ? f.text : (LuxDevice.touch ? "Touchez" : "Cliquez") + " un élément de la liste, ou une case du terrain, pour savoir ce qu'il fait.";
    el("analyse-texte").classList.toggle("on", !!f);
    if (V) { if (f) mark(cell ? [cell] : f.at, f.color, f.walls && !cell, f.tint); else mark([]); }
    else if (F) { if (f) markPhoto(cell ? [cell] : f.at, f.color, f.walls && !cell, f.tint); else markPhoto([]); }
  }

  function touch(e) {
    var r = el("analyse-scene").getBoundingClientRect(), ray = new T.Raycaster(), p = new T.Vector3();
    ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
    if (!ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -0.1), p)) return;
    var m = V.m, x = Math.round(p.x + (m.cols - 1) / 2), y = Math.round(p.z + (m.rows - 1) / 2);
    if (x < 0 || y < 0 || x >= m.cols || y >= m.rows) return;
    explain(m, x, y);
  }
  function explain(m, x, y) {
    var goal = goalsOf(m).some(function (g) { return m.objectives[g].x === x && m.objectives[g].y === y; });
    info(goal ? "goal" : at(m, x, y) || (teams(m).some(function (q) { return has(m.startZones[q], x, y); }) ? "zone" : ""), [x, y]);
  }

  /* ---------------- plongée et retour ---------------- */

  function veil(on) { el("monde-voile").classList.toggle("ferme", on); }

  function showTerrain() {
    el("terrain-analyse").hidden = false;
    fill();
    hidePhoto();
    if (stage3d()) showScene(); else showPhoto();
    info("");
  }
  function showScene() {
    var host = el("analyse-scene");
    hidePhoto();
    if (R.domElement.parentNode !== host) host.appendChild(R.domElement);
    R.toneMappingExposure = 1;
    build(GAME.maps[current], current);
    frame3d();
    draw3d(performance.now() / 1000, 0.016);
  }

  function dive(l) {
    var c = el("monde-cadre"), p = I.lieux[l.lieu].centre, box = el("panel-terrains");
    c.style.transformOrigin = p[0] * 100 + "% " + p[1] * 100 + "%";
    var dx = box.clientWidth / 2 - (c.offsetLeft + p[0] * W), dy = box.clientHeight / 2 - (c.offsetTop + p[1] * H);
    return [{ transform: "none" }, { transform: "translate(" + dx + "px," + dy + "px) scale(3.4)" }];
  }
  function fly(l, back) {
    if (CALM || !el("monde-cadre").animate) return;
    el("monde-cadre").animate(dive(l), { duration: back ? 900 : 1000, direction: back ? "reverse" : "normal", easing: back ? "cubic-bezier(0.5, 0, 0.75, 0.3)" : "cubic-bezier(0.6, 0, 0.9, 0.6)", fill: "none" });
  }

  function choose(id) {
    if (busy || !open || current === id || !lieu(id)) return;
    var l = lieu(id), from = current, mine = ++turn;
    busy = true; current = id; hover = "";
    if (!from) { el("panel-terrains").classList.add("plonge"); fly(l, false); }
    wait(from ? 0 : 430).then(function () { veil(true); return wait(from ? 480 : 560); }).then(function () {
      if (mine !== turn) return;
      showTerrain();
      return wait(120);
    }).then(function () {
      if (mine !== turn) return;
      veil(false); busy = false;
      el("analyse-retour").focus({ preventScroll: true });
    });
  }

  function back() {
    if (busy || !current) return;
    var l = lieu(current), mine = ++turn;
    busy = true;
    veil(true);
    wait(480).then(function () {
      if (mine !== turn) return;
      hideTerrain();
      veil(false); fly(l, true); busy = false;
      var b = el("monde-lieux").querySelector('[data-terrain="' + l.id + '"]');
      if (b) b.focus({ preventScroll: true });
    });
  }

  function hideTerrain() {
    el("terrain-analyse").hidden = true;
    el("panel-terrains").classList.remove("plonge");
    clean(); hidePhoto();
    if (R) R.toneMappingExposure = 0.8;                                        // réglage du menu (menu3d.js)
    current = null; kind = "";
  }

  function step(dir) {
    var list = known(), i = list.findIndex(function (l) { return l.id === current; });
    choose(list[(i + dir + list.length) % list.length].id);
  }

  /* ---------------- boucle, entrée, sortie ---------------- */

  function frame(now) {
    raf = 0;
    if (!open) return;
    raf = requestAnimationFrame(frame);
    if (document.hidden || !el("home-screen").classList.contains("open") || el("game-settings-screen").classList.contains("open")) { last = 0; return; }
    var dt = last ? Math.min(0.06, (now - last) / 1000) : 0.016;
    last = now;
    if (V) draw3d(now / 1000, dt);
    else if (!current || busy) paint(CALM ? 8 : now / 1000);
  }

  function enter() {
    if (open) { if (current) back(); return; }
    open = true;
    el("home-layout").classList.add("on-monde");
    el("panel-terrains").classList.add("active");
    if (!clouds.getAttribute("src")) clouds.src = "monde-nuages.webp";
    fit();
    last = 0;
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function close() {
    if (!open) return;
    open = false; turn++; busy = false;
    veil(false);
    hideTerrain();
    el("home-layout").classList.remove("on-monde");
    el("panel-terrains").classList.remove("active");
  }

  /* Appelé par le clavier du menu (app.js) ; vrai si la touche a servi ici. */
  function key(e) {
    if (!open) return false;
    if (e.key === "Escape") { if (current) back(); else setHomeMenu(1); return true; }
    if (!current || e.key !== "ArrowLeft" && e.key !== "ArrowRight") return false;
    step(e.key === "ArrowRight" ? 1 : -1);
    return true;
  }

  function wire() {
    var L = el("monde-lieux"), S = el("analyse-scene");
    if (!L || typeof GAME === "undefined") return;
    function over(e) { var b = e.target.closest("[data-terrain]"); hover = b ? b.dataset.terrain : ""; }
    ["pointerover", "focusin"].forEach(function (n) { L.addEventListener(n, over); });
    ["pointerleave", "focusout"].forEach(function (n) { L.addEventListener(n, function () { hover = ""; }); });
    L.addEventListener("click", function (e) { var b = e.target.closest("[data-terrain]"); if (b) choose(b.dataset.terrain); });
    el("analyse-retour").addEventListener("click", back);
    el("analyse-avant").addEventListener("click", function () { step(-1); });
    el("analyse-apres").addEventListener("click", function () { step(1); });
    el("analyse-cases").addEventListener("click", function (e) { var b = e.target.closest("[data-info]"); if (b) info(b.dataset.info); });
    el("monde-creations").addEventListener("click", function () { hideHome(); document.querySelector('[data-tab="maps"]').click(); });

    /* un doigt ou la souris tourne, deux doigts ou la molette zooment, un appui explique la case */
    var P = {}, start = null, gap = 0;
    function list() { return Object.keys(P).map(function (k) { return P[k]; }); }
    function spread() { var q = list(); return Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y); }
    S.addEventListener("pointerdown", function (e) {
      if (!V) return;
      try { S.setPointerCapture(e.pointerId); } catch (err) {}
      P[e.pointerId] = { x: e.clientX, y: e.clientY };
      start = list().length === 1 ? { x: e.clientX, y: e.clientY, moved: false } : null;
      if (list().length === 2) gap = spread();
    });
    S.addEventListener("pointermove", function (e) {
      var q = P[e.pointerId];
      if (!q || !V) return;
      var dx = e.clientX - q.x, dy = e.clientY - q.y;
      q.x = e.clientX; q.y = e.clientY;
      if (list().length === 2) { var g = spread(); zoomT = Math.min(1.15, Math.max(0.42, zoomT * gap / g)); gap = g; touched = true; return; }
      if (start && !start.moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 7) return;
      if (start) start.moved = true;
      touched = true;
      yawT -= dx * 0.007; tiltT = Math.min(1.45, Math.max(0.42, tiltT + dy * 0.005));
    });
    S.addEventListener("pointerup", function (e) { if (V && start && !start.moved && list().length === 1) touch(e); delete P[e.pointerId]; });
    S.addEventListener("click", function (e) { if (F) touchPhoto(e); });
    S.addEventListener("pointercancel", function (e) { delete P[e.pointerId]; });
    S.addEventListener("wheel", function (e) { if (!V) return; e.preventDefault(); touched = true; zoomT = Math.min(1.15, Math.max(0.42, zoomT * Math.exp(e.deltaY * 0.001))); }, { passive: false });
    window.addEventListener("resize", function () { if (!open) return; var was = I; fit(); if (V && I !== was) pose(); frame3d(); framePhoto(); });
    /* images demandées après l'accueil, pour ne pas ralentir l'ouverture du jeu */
    window.addEventListener("load", function () { setTimeout(function () { clouds.src = "monde-nuages.webp"; new Image().src = IMAGES[TALL.matches ? "haut" : "large"].src; }, 6000); });
  }

  window.LuxTerrains = { enter: enter, close: close, key: key, choose: choose, photo: photo, lieux: LIEUX, get current() { return current; }, get busy() { return busy; } };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire); else wire();
})();
