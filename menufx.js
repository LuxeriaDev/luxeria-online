/* =========================================================================
   Luxeria — décor animé du menu : formes géométriques et particules
   -------------------------------------------------------------------------
   Purement visuel. menu-bg.png et champ-bg-*.png ne contiennent que le fond et
   le podium ; les cubes, cristaux et anneaux sont dessinés ici, en 3D, dans un
   simple canvas 2D (aucune dépendance). Les coordonnées sont celles des images
   (1920 × 1080) : .fx-frame, dans menu.css, suit exactement le fond affiché.
   ========================================================================= */
(function () {
  "use strict";

  var CALM = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var TAU = Math.PI * 2;

  /* Couleurs relevées sur les images : ombre, face, dessus, clair, éclat, cristal, arête. */
  var PALETTES = {
    home:    ["#0c3352", "#14618a", "#2389b6", "#269ac4", "#2fbdf0", "#1567a6", "#6fe0f5"],
    "":      ["#0d2a42", "#15486a", "#236893", "#27759d", "#2e8fc2", "#185286", "#63b9da"],
    or:      ["#533b09", "#80600f", "#b88e1c", "#c49f20", "#efc22a", "#a2740f", "#ffe06a"],
    magenta: ["#340953", "#5f0f80", "#911cb8", "#ad20c4", "#d42cf0", "#690fa2", "#ff7df5"]
  };
  Object.keys(PALETTES).forEach(function (k) {
    PALETTES[k] = PALETTES[k].map(function (h) {
      return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); });
    });
  });

  /* Du plus loin au plus proche : [genre, x, y, taille, inclinaison, angle, profondeur 0..1].
     Les grands blocs des coins (« block ») se balancent, les autres tournent. */
  var SHAPES = [
    ["cube", 320, 102, 14, 0.35, 0.3, 0.1], ["gem", 720, 118, 23, 0.1, 0.5, 0.1], ["gem", 1180, 178, 25, 0.1, 0.4, 0.1],
    ["ring", 430, 436, 34, 1.15, 0.5, 0.15], ["ring", 1500, 455, 29, 1.15, -0.5, 0.15],
    ["cube", 255, 375, 19, 0.4, 0.9, 0.2], ["cube", 1450, 97, 23, 0.4, 0.8, 0.2], ["cube", 1640, 268, 22, 0.35, 0.3, 0.2],
    ["gem", 470, 142, 37, 0.12, 0.6, 0.25], ["gem", 1370, 305, 54, 0.12, 0.3, 0.3],
    ["ring", 125, 245, 65, 1.15, 0.45, 0.35], ["ring", 1770, 310, 72, 1.15, -0.4, 0.35],
    ["cube", 340, 613, 29, 0.35, 0.35, 0.35], ["cube", 1570, 601, 34, 0.4, 0.8, 0.4],
    ["cube", 50, 157, 58, 0.3, 0.3, 0.45], ["cube", 1866, 136, 54, 0.45, 0.8, 0.45], ["cube", 110, 455, 47, 0.45, 0.8, 0.45],
    ["gem", 236, 529, 63, 0.12, 0.6, 0.5], ["gem", 1510, 740, 60, 0.12, 0.6, 0.5], ["gem", 1670, 528, 79, 0.12, 0.3, 0.55],
    ["cube", 1791, 457, 58, 0.35, 0.3, 0.5], ["gem", 390, 753, 79, 0.12, 0.3, 0.6],
    ["block", 25, 765, 122, 0.45, 0.95, 0.6], ["block", 1890, 765, 122, 0.38, 0.3, 0.6],
    ["block", 205, 876, 67, 0.32, 0.3, 0.7], ["block", 1725, 902, 68, 0.45, 0.7, 0.7],
    ["block", 75, 1070, 118, 0.5, 0.35, 0.8], ["block", 325, 1072, 82, 0.55, 0.75, 0.8],
    ["block", 1600, 1080, 72, 0.5, 0.3, 0.8], ["block", 1850, 1068, 128, 0.5, 0.85, 0.8],
    ["gem", 85, 880, 110, 0.14, 0.6, 1], ["gem", 1811, 910, 109, 0.14, 0.3, 1]
  ].map(shape);
  /* Accueil sur écran vertical : les côtés de l'image sont coupés, ces formes entourent le héros. */
  var NARROW = [
    ["cube", 1215, 470, 26, 0.4, 0.8, 0.3], ["ring", 720, 470, 40, 1.15, 0.45, 0.3],
    ["gem", 675, 640, 46, 0.12, 0.6, 0.5], ["gem", 1262, 650, 54, 0.12, 0.3, 0.6], ["cube", 700, 800, 24, 0.35, 0.3, 0.5]
  ].map(shape);

  function shape(s, i) {
    return {
      kind: s[0], x: s[1], y: s[2], r: s[3], tilt: s[4], a: s[5], z: s[6], ph: i * 2.4,
      /* les petites formes tournent plus vite ; un sens sur deux */
      spin: (i % 2 ? -1 : 1) * (s[0] === "ring" ? 0.35 : 0.42 - 0.24 * s[6])
    };
  }

  /* Contour du podium dans champ-bg-*.png (400 px plus à droite dans menu-bg.png) :
     les formes passent derrière. */
  var PODIUM = [271, 968, 299, 950, 325, 938, 388, 916, 497, 903, 625, 903, 734, 916, 796, 938, 823, 950, 852, 967,
    851, 1023, 773, 1051, 638, 1068, 482, 1068, 348, 1051, 271, 1023];

  var CUBE = {
    v: [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
    f: [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [0, 1, 5, 4], [7, 6, 2, 3]]
  };
  var GEM = {
    v: [[0, -1, 0], [0, 1, 0], [0.72, 0, 0], [0, 0, 0.72], [-0.72, 0, 0], [0, 0, -0.72]],
    f: [[0, 2, 3], [0, 3, 4], [0, 4, 5], [0, 5, 2], [1, 3, 2], [1, 4, 3], [1, 5, 4], [1, 2, 5]]
  };

  var colors = null, lastT = 0, time = 0, mouse = { x: 0, y: 0 }, eye = { x: 0, y: 0 };
  var glow = null, glowKey = "";

  function mix(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  function rgb(c, a) { return "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + (a === undefined ? 1 : a) + ")"; }

  /* ---------------- formes ---------------- */

  function solid(g, s, x, y, a, tilt, roll) {
    var m = s.kind === "gem" ? GEM : CUBE, ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(tilt), st = Math.sin(tilt);
    var cr = Math.cos(roll), sr = Math.sin(roll);
    var p = m.v.map(function (v) {
      var x1 = v[0] * ca + v[2] * sa, z1 = v[2] * ca - v[0] * sa;
      var y2 = v[1] * ct + z1 * st, z2 = z1 * ct - v[1] * st;   // incliné vers nous : le dessus se voit
      var k = 7 / (7 - z2);
      return [x + (x1 * cr - y2 * sr) * k * s.r, y + (x1 * sr + y2 * cr) * k * s.r, x1, y2, z2];
    });
    g.lineJoin = "round";
    m.f.forEach(function (f) {
      var A = p[f[0]], B = p[f[1]], C = p[f[2]];
      if ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) <= 0) return;   // face cachée
      /* orientation de la face, d'après son centre (solides centrés) */
      var nx = 0, ny = 0, nz = 0, top = 1e9, low = -1e9;
      f.forEach(function (i) { nx += p[i][2]; ny += p[i][3]; nz += p[i][4]; top = Math.min(top, p[i][1]); low = Math.max(low, p[i][1]); });
      var n = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= n; ny /= n;
      var hi, lo;
      if (s.kind === "gem") {
        var k = Math.max(0, Math.min(1, 0.5 + nx * 0.95));       // lumière à droite
        hi = mix(colors[5], colors[4], k);
        lo = mix(mix(colors[0], colors[5], 0.45), colors[3], k);
      } else {
        var up = Math.max(0, -ny), side = 0.5 - nx * 0.5;
        hi = mix(mix(colors[0], colors[1], 0.35 + side * 0.65), colors[2], Math.min(1, up * 1.25));
        lo = mix(colors[0], colors[1], Math.min(1, up * 1.5));
      }
      var fill = g.createLinearGradient(0, top, 0, low);
      fill.addColorStop(0, rgb(hi));
      fill.addColorStop(1, rgb(lo));
      g.beginPath();
      f.forEach(function (i, j) { if (j) g.lineTo(p[i][0], p[i][1]); else g.moveTo(p[i][0], p[i][1]); });
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      g.stroke();
    });
  }

  function ring(g, s, x, y, a, tilt, roll) {
    var c = Math.cos(tilt), n = 48, i;
    g.save();
    g.translate(x, y);
    g.rotate(roll);
    g.beginPath();
    g.ellipse(0, 0, s.r, s.r * Math.abs(c), 0, 0, TAU);
    g.ellipse(0, 0, s.r * 0.8, s.r * 0.8 * Math.abs(c), 0, 0, TAU);
    g.fillStyle = rgb(colors[1], 0.85);
    g.fill("evenodd");
    for (i = 0; i < n; i++) {
      var t = a + i * TAU / n, u = Math.cos(t), v = Math.sin(t) * c;
      g.moveTo(u * s.r, v * s.r);
      g.lineTo(u * s.r * 0.8, v * s.r * 0.8);
    }
    g.stroke();
    g.restore();
  }

  function shapes(g, list) {
    list.forEach(function (s) {
      var block = s.kind === "block", t = time, drift = 10 + 14 * (1 - s.z);
      var x = s.x - eye.x * (6 + 30 * s.z) + Math.sin(t * 0.31 + s.ph) * drift * 0.5;
      var y = s.y - eye.y * (4 + 16 * s.z) + Math.sin(t * 0.62 + s.ph) * (block ? 7 : drift);
      var a = s.a + (block ? Math.sin(t * 0.27 + s.ph) * 0.22 : t * s.spin);
      var tilt = s.tilt + Math.sin(t * 0.43 + s.ph) * (block ? 0.05 : 0.14);
      var roll = Math.sin(t * 0.37 + s.ph * 1.7) * (block ? 0.03 : 0.12);
      g.strokeStyle = rgb(colors[6], 0.6);
      g.lineWidth = 1.2;
      if (s.kind === "ring") ring(g, s, x, y, a, tilt, roll - s.a);
      else solid(g, s, x, y, a, tilt, roll);
    });
  }

  /* ---------------- particules ---------------- */

  /* poussières lumineuses (0), éclats de cristal (1) */
  var MOTES = [];
  for (var i = 0; i < 100; i++) {
    MOTES.push({
      shard: i % 5 === 0, x: Math.random() * 1920, y: Math.random() * 1180, z: Math.random(),
      v: 14 + Math.random() * 34, ph: Math.random() * TAU, w: 0.5 + Math.random() * 1.3
    });
  }

  function glowSprite() {
    var key = rgb(colors[6]);
    if (key === glowKey) return glow;
    glowKey = key;
    glow = glow || document.createElement("canvas");
    glow.width = glow.height = 64;
    var g = glow.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "#fff");
    r.addColorStop(0.16, rgb(mix(colors[6], [255, 255, 255], 0.5), 0.95));
    r.addColorStop(0.4, rgb(colors[6], 0.32));
    r.addColorStop(1, rgb(colors[6], 0));
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    return glow;
  }

  function motes(g, dt) {
    var img = glowSprite();
    g.globalCompositeOperation = "lighter";
    MOTES.forEach(function (m) {
      m.y -= m.v * (0.5 + m.z) * dt;
      if (m.y < -40) { m.y = 1120; m.x = Math.random() * 1920; }
      var x = m.x + Math.sin(time * m.w * 0.6 + m.ph) * 26 - eye.x * 46 * m.z, y = m.y - eye.y * 20 * m.z;
      /* naît en bas, s'efface en haut, scintille */
      var alpha = Math.min(1, (1120 - m.y) / 160, (m.y + 40) / 260) * (0.55 + 0.45 * Math.sin(time * m.w * 2 + m.ph));
      if (alpha <= 0.02) return;
      if (m.shard) {
        var r = 5 + m.z * 8, a = time * m.w + m.ph, c = Math.cos(a) * 0.6;
        g.globalAlpha = alpha * 0.75;
        g.fillStyle = rgb(c > 0 ? colors[4] : colors[3]);
        g.beginPath();
        g.moveTo(x, y - r); g.lineTo(x + r * c, y); g.lineTo(x, y + r); g.lineTo(x - r * c, y);
        g.fill();
      } else {
        var d = 12 + m.z * 26;
        g.globalAlpha = alpha * (0.65 + 0.35 * m.z);
        g.drawImage(img, x - d / 2, y - d / 2, d, d);
      }
    });
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  /* ---------------- boucle ---------------- */

  function draw(box, dt, withShapes, podium) {
    var canvas = box.querySelector("canvas"), frame = box.querySelector(".fx-frame"), w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5), W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    var g = canvas.getContext("2d"), s = frame.offsetWidth / 1920;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.setTransform(dpr * s, 0, 0, dpr * s, frame.offsetLeft * dpr, frame.offsetTop * dpr);
    if (withShapes) {
      g.save();
      g.beginPath();
      g.rect(-4000, -4000, 10000, 10000);
      for (var i = 0; i < PODIUM.length; i += 2) g[i ? "lineTo" : "moveTo"](PODIUM[i] + podium, PODIUM[i + 1]);
      g.closePath();
      g.clip("evenodd");
      shapes(g, podium && w / s < 1000 ? SHAPES.concat(NARROW) : SHAPES);
      g.restore();
    }
    motes(g, dt);
  }

  function frame(now) {
    var draft = document.getElementById("draft-screen").classList.contains("open");
    var starters = document.getElementById("starter-dialog").open;
    var home = document.getElementById("home-screen"), lay = document.getElementById("home-layout");
    var settings = document.getElementById("game-settings-screen").classList.contains("open");
    var intro = document.getElementById("intro-screen");
    var seen = !document.hidden && (starters || draft || settings || home.classList.contains("open")) && !document.querySelector("#home3d-screen.open") &&
      (!intro || getComputedStyle(intro).display === "none" || intro.classList.contains("fade"));
    if (!seen) { lastT = 0; setTimeout(function () { requestAnimationFrame(frame); }, 200); return; }
    /* animations réduites : un décor fixe, simplement tenu à jour */
    if (CALM) setTimeout(function () { requestAnimationFrame(frame); }, 250);
    else requestAnimationFrame(frame);

    var dt = lastT && !CALM ? Math.min(0.05, (now - lastT) / 1000) : 0;
    lastT = now;
    time += dt;
    var champs = !settings && !draft && !starters && lay.classList.contains("on-champs");
    var want = PALETTES[champs ? lay.getAttribute("data-champ-skin") || "" : "home"] || PALETTES.home;
    /* la couleur glisse en même temps que le fond change */
    var k = CALM || !colors ? 1 : 1 - Math.exp(-dt * 8);
    colors = want.map(function (c, i) { return colors ? mix(colors[i], c, k) : c; });
    var mirror = champs && lay.classList.contains("gaucher") ? -1 : 1, e = 1 - Math.exp(-dt * 3);
    eye.x += (mouse.x * mirror - eye.x) * e;
    eye.y += (mouse.y - eye.y) * e;
    /* Terrains garde son illustration : seulement les particules. */
    draw(document.getElementById(starters ? "starter-fx" : draft ? "draft-fx" : settings ? "settings-fx" : "menu-fx"), dt, starters || draft || settings || champs || lay.classList.contains("on-main"), champs ? 0 : 400);
  }

  function wire() {
    if (!document.getElementById("menu-fx") || !document.getElementById("settings-fx")) return;
    if (!CALM) window.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      mouse.x = e.clientX / window.innerWidth * 2 - 1;
      mouse.y = e.clientY / window.innerHeight * 2 - 1;
    });
    requestAnimationFrame(frame);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();
})();
