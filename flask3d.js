/*
 * Fioles : les champions qui n'ont pas encore de modèle 3D.
 *
 * Chacun se reconnaît sans lire son nom : la carrure dit son rôle, le liquide
 * est à sa couleur, l'emblème est celui de sa capacité et le bouchon porte un
 * objet qui lui ressemble. Le verre, le cerclage et l'anneau sont à la couleur
 * de l'équipe. Mêmes facettes que les héros et le décor.
 */
window.LuxFlask = (function () {
  "use strict";

  /* profil [rayon, hauteur] du bas vers le goulot */
  var SHAPES = {
    colosse:  [[0, 0.05], [0.3, 0.05], [0.36, 0.14], [0.37, 0.5], [0.3, 0.68], [0.15, 0.76], [0.13, 0.9]],
    ravageur: [[0, 0.05], [0.33, 0.05], [0.36, 0.13], [0.24, 0.45], [0.13, 0.68], [0.1, 0.78], [0.1, 0.94]],
    soutien:  [[0, 0.05], [0.18, 0.05], [0.31, 0.18], [0.35, 0.36], [0.3, 0.55], [0.15, 0.7], [0.1, 0.77], [0.1, 0.92]],
    assassin: [[0, 0.05], [0.17, 0.05], [0.23, 0.13], [0.24, 0.3], [0.17, 0.62], [0.09, 0.82], [0.08, 1.02]],
    expert:   [[0, 0.05], [0.24, 0.05], [0.29, 0.12], [0.22, 0.32], [0.29, 0.52], [0.22, 0.68], [0.1, 0.76], [0.1, 0.92]]
  };
  var seals = {};

  function radiusAt(P, y) {
    for (var i = 1; i < P.length; i++) if (y <= P[i][1]) { var a = P[i - 1], b = P[i], k = (y - a[1]) / Math.max(0.001, b[1] - a[1]); return a[0] + (b[0] - a[0]) * k; }
    return P[P.length - 1][0];
  }

  /* médaillon : l'icône de la capacité, la même que dans la barre d'action */
  function seal(THREE, id, color, path) {
    if (seals[id]) return seals[id];
    var c = document.createElement("canvas"), x = c.getContext("2d"); c.width = c.height = 128;
    x.fillStyle = "#0b2239"; x.fillRect(0, 0, 128, 128);
    x.translate(24, 24); x.scale(80 / 24, 80 / 24);
    x.strokeStyle = color; x.lineWidth = 2.1; x.lineCap = x.lineJoin = "round";
    if (path) x.stroke(new Path2D(path));
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    var m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); m.userData.shared = true;
    return (seals[id] = m);
  }

  /* objet porté : quelques formes simples, posées sur le goulot ou l'épaule */
  var CHARMS = {
    ark: function (k) { for (var i = 0; i < 8; i++) k.box(0.13, 0.13, 0.11, k.stone, 0.31, 0.63 + (i % 2) * 0.05, i / 8); },
    guard: function (k) { for (var i = 0; i < 4; i++) k.box(0.34, 0.36, 0.05, k.metal, 0.4, 0.34, (i + 0.5) / 4); k.ball(0.15, k.glass, 0, k.top + 0.1, 0); },
    rapido: function (k) { [-1, 1].forEach(function (s) { for (var i = 0; i < 3; i++) { var f = k.cone(0.05, 0.36 - i * 0.08, k.accent, s * (0.24 - i * 0.02), 0.62 - i * 0.15, -0.16, 4); f.rotation.set(-1.0, 0, -s * 0.75); f.scale.z = 0.35; } }); },
    fakie: function (k) { [-1, 1].forEach(function (s) { var a = k.gem(0.1, s > 0 ? k.accent : k.metal, s * 0.42, 0.55 + s * 0.12, 0); a.scale.y = 1.6; }); },
    betta: function (k) { k.plain(0.24, 0.08, 0.08, k.accent, 0, k.top + 0.16, 0); k.plain(0.08, 0.24, 0.08, k.accent, 0, k.top + 0.16, 0); },
    dicrum: function (k) { var t = k.tube(0.05, 0.62, k.metal, 0, k.top + 0.07, 0.06); t.rotation.x = Math.PI / 2; var l = k.tube(0.075, 0.12, k.metal, 0, k.top + 0.07, 0.38); l.rotation.x = Math.PI / 2; var e = k.tube(0.055, 0.02, k.accent, 0, k.top + 0.07, 0.45); e.rotation.x = Math.PI / 2; },
    calix: function (k) { [[0, 0, 0.17], [0.05, 0.15, 0.13], [-0.03, 0.27, 0.1]].forEach(function (b, i) { var m = k.plain(b[2], b[2], b[2], i % 2 ? k.stone : k.accent, b[0], k.top + 0.08 + b[1], 0); m.rotation.y = i * 0.7; }); },
    ranium: function (k) { for (var i = 0; i < 5; i++) { var a = i / 5 * 6.283, f = k.cone(0.045, 0.24, k.accent, Math.sin(a) * 0.23, 0.5, Math.cos(a) * 0.23, 5); f.rotation.set(Math.cos(a) * 1.15, 0, -Math.sin(a) * 1.15); } },
    moms: function (k) { var y = k.top + 0.15; [-1, 1].forEach(function (s) { k.ball(0.09, k.accent, s * 0.065, y + 0.04, 0).scale.z = 0.7; }); var c = k.cone(0.14, 0.2, k.accent, 0, y - 0.07, 0, 10); c.rotation.x = Math.PI; c.scale.z = 0.6; },
    se7en: function (k) { var g = k.plain(0.22, 0.22, 0.22, k.ivory, 0, k.top + 0.15, 0); g.rotation.set(0.5, 0.7, 0.2); [[0, 0, 1], [0.5, 0.5, 1], [-0.5, -0.5, 1], [1, 0.45, 0.45], [1, -0.45, -0.45], [-0.45, 1, 0.45], [0.45, 1, -0.45], [-1, 0, 0], [0, 0, -1]].forEach(function (p) { var d = k.ball(0.024, k.dark, p[0] * 0.108, p[1] * 0.108, p[2] * 0.108); g.add(d); }); }
  };

  function create(THREE, o) {
    var lin = function (h) { return new THREE.Color(h).convertSRGBToLinear(); };
    var P = SHAPES[o.role] || SHAPES.expert, top = P[P.length - 1][1], g = new THREE.Group(), body = new THREE.Group();
    /* couleurs du jeu pensées pour du texte : plus denses en volume */
    var tone = new THREE.Color(o.color).offsetHSL(0, 0.2, -0.17), color = tone.convertSRGBToLinear(), team = lin(o.team), seg = o.role === "expert" ? 6 : 11;
    function mat(c, r, m, e) { return new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m || 0, emissive: c, emissiveIntensity: e || 0, flatShading: true }); }
    var M = { team: mat(team, 0.42, 0.1, 0.16), accent: mat(color, 0.45, 0, 0.1), stone: mat(lin(0x9a93a6), 0.9), metal: mat(lin(0x8fa6bb), 0.35, 0.35), ivory: mat(lin(0xf6efe0), 0.5), dark: mat(lin(0x1a2438), 0.6), cork: mat(lin(0xa9743f), 0.9) };
    M.glass = new THREE.MeshStandardMaterial({ color: team.clone().lerp(lin(0xffffff), 0.3), roughness: 0.12, metalness: 0, transparent: true, opacity: 0.34, depthWrite: false, flatShading: true });
    var used = {};
    function add(geo, m, x, y, z, shadow) { var e = new THREE.Mesh(geo, m); e.position.set(x || 0, y || 0, z || 0); e.castShadow = shadow !== false; body.add(e); used[m.uuid] = 1; return e; }

    /* verre, et liquide jusqu'à l'épaule */
    var wall = P.map(function (p) { return new THREE.Vector2(p[0], p[1]); }), level = top * 0.6, inside = [];
    P.forEach(function (p) { if (p[1] < level) inside.push(new THREE.Vector2(Math.max(0, p[0] - 0.035), p[1] + 0.03)); });
    inside.push(new THREE.Vector2(Math.max(0.04, radiusAt(P, level) - 0.035), level), new THREE.Vector2(0, level + 0.012));
    add(new THREE.LatheGeometry(inside, seg), mat(color, 0.38, 0, 0.12));
    var shell = add(new THREE.LatheGeometry(wall, seg), M.glass); shell.renderOrder = 2;

    /* cerclage, goulot et bouchon aux couleurs de l'équipe */
    var waist = 0.17, rw = radiusAt(P, waist);
    add(new THREE.CylinderGeometry(radiusAt(P, waist + 0.045) + 0.018, radiusAt(P, waist - 0.045) + 0.018, 0.09, seg), M.team);
    var rn = P[P.length - 1][0];
    add(new THREE.CylinderGeometry(rn + 0.035, rn + 0.035, 0.05, seg), M.team, 0, top - 0.03);
    add(new THREE.CylinderGeometry(rn * 0.92, rn * 0.75, 0.1, seg), M.cork, 0, top + 0.035);

    /* emblème devant et derrière : lisible des deux camps */
    var ys = o.role === "assassin" ? 0.4 : 0.42, rs = Math.min(0.165, radiusAt(P, ys) * 0.72), s = seal(THREE, o.id, o.color, o.icon);
    [1, -1].forEach(function (d) {
      var z = d * (radiusAt(P, ys) + 0.012), rim = add(new THREE.CylinderGeometry(rs + 0.03, rs + 0.03, 0.035, 20), M.team, 0, ys, z); rim.rotation.x = Math.PI / 2;
      var face = add(new THREE.CircleGeometry(rs, 20), s, 0, ys, z + d * 0.02, false); if (d < 0) face.rotation.y = Math.PI;
    });

    var k = {
      top: top, stone: M.stone, metal: M.metal, accent: M.accent, glass: M.glass, ivory: M.ivory, dark: M.dark,
      box: function (w, h, d, m, r, y, turn) { var a = turn * Math.PI * 2, e = add(new THREE.BoxGeometry(w, h, d), m, Math.sin(a) * r, y, Math.cos(a) * r); e.rotation.y = a; return e; },
      plain: function (w, h, d, m, x, y, z) { return add(new THREE.BoxGeometry(w, h, d), m, x, y, z); },
      cone: function (r, h, m, x, y, z, n) { return add(new THREE.ConeGeometry(r, h, n || 6), m, x, y, z); },
      tube: function (r, h, m, x, y, z) { return add(new THREE.CylinderGeometry(r, r, h, 10), m, x, y, z); },
      ball: function (r, m, x, y, z) { return add(new THREE.IcosahedronGeometry(r, 1), m, x, y, z); },
      gem: function (r, m, x, y, z) { return add(new THREE.OctahedronGeometry(r, 0), m, x, y, z); }
    };
    if (CHARMS[o.id]) CHARMS[o.id](k);
    Object.keys(M).forEach(function (n) { if (!used[M[n].uuid]) M[n].dispose(); });

    g.add(body);
    var ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.032, 8, 34), new THREE.MeshStandardMaterial({ color: team, emissive: team, emissiveIntensity: 0.25, roughness: 0.4 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
    g.userData.body = body; g.userData.height = top + (/^(betta|calix|moms|se7en|guard)$/.test(o.id) ? 0.38 : 0.2);
    return g;
  }

  return { create: create };
})();
