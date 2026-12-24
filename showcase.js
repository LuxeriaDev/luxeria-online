/* =========================================================================
   Luxeria — « La Vitrine des Champions », menu Champions
   -------------------------------------------------------------------------
   Purement visuel. Les champions en 3D sont des figurines (figurines/*.webp) ;
   les autres laissent un socle vide. La première fois qu'on touche une
   figurine sur cet appareil, la vitre se brise ; ensuite elle s'ouvre. Le champion
   sort dans son monde (worlds.js), rendu en 3D par menu3d.js.
   « .show-open » sur #home-layout dit qu'un champion est sorti.
   ========================================================================= */
(function () {
  "use strict";

  var CALM = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var TALL = window.matchMedia("(max-aspect-ratio: 5/4)");
  var SLOTS = 19;                                        // cases autour de la case centrale
  /* cases [colonne, ligne] : les champions au plus près du préféré, les socles vides ensuite */
  var NEAR = [[3, 2], [5, 2], [3, 1], [5, 1], [3, 3], [5, 3], [2, 2], [6, 2], [4, 3]];
  var FAR = [[2, 1], [6, 1], [2, 3], [6, 3], [1, 2], [7, 2], [1, 1], [7, 1], [1, 3], [7, 3]];
  var FACES = ["abyss", "ad", "braut", "cazou", "jay", "koga", "prince", "scrab", "vini", "xixz"]; // ordre de portraits*.png, comme draft.js
  var CRACK = 300, FLY = 900;                            // ms : fissures, puis éclats

  var OPENED = "luxeriaShowcaseOpened";                  // champions dont la vitre a déjà été brisée

  var skins = {}, open = false, busy = false, waiting = false, lastT = 0, loop = 0;

  function el(id) { return document.getElementById(id); }
  function layout() { return el("home-layout"); }
  function heroes() { return GAME.characters.filter(function (c) { return window.LuxAnim.has(c.id); }); }
  function figure(id, skin) { return "figurines/" + id + (skin ? "-" + skin : "") + ".webp"; }
  /* visage dans portraits*.png (origine, or, magenta) */
  function face(node, id, skin) {
    node.style.backgroundImage = 'url("portraits' + (skin ? "-" + skin : "") + '.png")';
    node.style.backgroundSize = FACES.length * 100 + "% 100%";
    node.style.backgroundPosition = FACES.indexOf(id) / (FACES.length - 1) * 100 + "% 0";
  }
  function skinOf(id) {
    var fav = LuxMenu.favourite;
    return id === fav.id ? fav.skin : skins[id] || "";
  }

  /* ---------------- vitrine ---------------- */

  function glassCase(c, spot, king) {
    var b = document.createElement(c ? "button" : "div");
    b.className = "case" + (king ? " case-king" : "") + (c ? "" : " case-empty");
    if (spot) { b.style.setProperty("--col", spot[0]); b.style.setProperty("--row", spot[1]); }
    b.innerHTML = '<i class="case-light"></i><i class="case-base"></i>';
    if (!c) { b.setAttribute("aria-hidden", "true"); return b; }
    b.type = "button";
    b.dataset.champion = c.id;
    b.style.setProperty("--tint", LuxWorlds.tint(c.id));
    var img = document.createElement("img"), name = document.createElement("span");
    img.alt = "";
    img.draggable = false;
    img.src = figure(c.id, skinOf(c.id));
    name.className = "case-name";
    name.textContent = c.name;
    if (king) name.insertAdjacentHTML("afterbegin", "<small>★ Champion préféré</small>");
    b.append(img, name);
    b.addEventListener("pointerenter", function () { warm(c.id); });
    b.addEventListener("click", function (e) { shatter(b, c.id, e); });
    return b;
  }

  function render() {
    var grid = el("home-champion-grid"), list = heroes(), fav = LuxMenu.favourite.id;
    var spots = NEAR.concat(FAR), others = list.filter(function (c) { return c.id !== fav; });
    var king = list.find(function (c) { return c.id === fav; });
    grid.replaceChildren();
    if (king) grid.append(glassCase(king, null, true));
    for (var i = 0; i < Math.max(SLOTS, others.length); i++) grid.append(glassCase(others[i], spots[i]));
  }

  /* Le modèle est demandé dès que le doigt ou la souris arrive sur la case. */
  var warmed = {};
  function warm(id) {
    if (warmed[id] || !window.__lux3d || !window.fetch) return;
    warmed[id] = true;
    fetch(window.__lux3d.modelUrl(id)).catch(function () { warmed[id] = false; });
  }

  /* ---------------- vitre brisée ---------------- */

  function opened() {
    try { var list = JSON.parse(localStorage.getItem(OPENED)); return Array.isArray(list) ? list : []; } catch (e) { return []; }
  }

  function shatter(box, id, e) {
    if (busy || open) return;
    warm(id);
    if (CALM || opened().indexOf(id) >= 0) { show(id); return; }
    busy = true;
    box.classList.add("cracked");
    var r = box.getBoundingClientRect();
    var x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2;
    explode(r, x, y, function () {
      busy = false;
      try { localStorage.setItem(OPENED, JSON.stringify(opened().concat(id))); } catch (e) {}
      if (el("panel-champions").classList.contains("active")) show(id);
    });
  }

  /* Éclats en anneaux autour du doigt. Toucher pendant l'effet le passe. */
  function explode(box, px, py, broken) {
    var c = el("show-glass"), g = c.getContext("2d");
    var W = window.innerWidth, H = window.innerHeight, D = Math.hypot(W, H), fine = 0.5;  // demi-finesse : quatre fois moins de points
    c.width = Math.round(W * fine);
    c.height = Math.round(H * fine);
    g.setTransform(fine, 0, 0, fine, 0, 0);
    var N = 11, RINGS = [0, 0.08, 0.2, 0.42, 0.8], pts, shards = [], i, k;
    pts = RINGS.map(function (ring, n) {
      return Array.from({ length: N }, function (_, m) {
        var a = (m + (n ? (Math.random() - 0.5) * 0.6 : 0)) / N * Math.PI * 2, d = ring * D * (0.85 + Math.random() * 0.3);
        return [px + Math.cos(a) * d, py + Math.sin(a) * d];
      });
    });
    function shard(a, b, d) {
      var cx = (a[0] + b[0] + d[0]) / 3, cy = (a[1] + b[1] + d[1]) / 3, far = Math.hypot(cx - px, cy - py) || 1, f = 500 + Math.random() * 900;
      shards.push({
        p: [a, b, d].map(function (q) { return [q[0] - cx, q[1] - cy]; }), x: cx, y: cy,
        vx: (cx - px) / far * f, vy: (cy - py) / far * f - 250,
        turn: (Math.random() - 0.5) * 9, tone: Math.random() * 0.7, near: Math.random() * 1.6
      });
    }
    for (i = 1; i < RINGS.length; i++) for (k = 0; k < N; k++) {
      var q = (k + 1) % N;
      shard(pts[i - 1][k], pts[i][k], pts[i][q]);
      if (i > 1) shard(pts[i - 1][k], pts[i][q], pts[i - 1][q]);
    }
    shards = shards.filter(function (o) { return o.x > -150 && o.x < W + 150 && o.y > -150 && o.y < H + 150; });
    var start = performance.now(), done = false, skip = false;
    function pass() { skip = true; }
    setTimeout(function () { window.addEventListener("pointerdown", pass, { once: true }); }, 0);

    function cracks(t) {
      var grow = Math.min(1, t / 220), z = Math.min(1, Math.max(box.width, box.height) / D * 1.8);
      function at(p) { return [px + (p[0] - px) * z, py + (p[1] - py) * z]; }
      g.save();
      g.beginPath();
      g.rect(box.left, box.top, box.width, box.height);
      g.clip();
      g.fillStyle = "rgba(200, 245, 255, 0.14)";
      g.fillRect(0, 0, W, H);
      g.strokeStyle = "#fff";
      g.lineWidth = 1.6;
      g.beginPath();
      for (k = 0; k < N; k++) for (i = 1; i < RINGS.length && i / RINGS.length <= grow; i++) {
        g.moveTo.apply(g, at(pts[i - 1][k]));
        g.lineTo.apply(g, at(pts[i][k]));
        g.lineTo.apply(g, at(pts[i][(k + 1) % N]));
      }
      g.stroke();
      g.restore();
    }

    function fly(s) {
      var fade = Math.max(0, 1 - s / (FLY / 1000));
      g.lineWidth = 1.2;
      shards.forEach(function (o) {
        var X = o.x + o.vx * s, Y = o.y + o.vy * s + 900 * s * s, z = 1 + o.near * s * 1.4, a = o.turn * s;
        if (X < -300 || X > W + 300 || Y > H + 300) return;
        var ca = Math.cos(a) * z, sa = Math.sin(a) * z, flat = Math.cos(a * 1.7);
        g.beginPath();
        o.p.forEach(function (v, n) {
          var vx = v[0] * flat, x2 = X + vx * ca - v[1] * sa, y2 = Y + vx * sa + v[1] * ca;
          if (n) g.lineTo(x2, y2); else g.moveTo(x2, y2);
        });
        g.closePath();
        g.fillStyle = "rgba(" + Math.round(190 + o.tone * 65) + ", 240, 255, " + fade * (0.16 + o.tone * 0.5) + ")";
        g.fill();
        g.strokeStyle = "rgba(255, 255, 255, " + fade * 0.85 + ")";
        g.stroke();
      });
    }

    function step() {
      var t = performance.now() - start;
      g.clearRect(0, 0, W, H);
      if (t < CRACK && !skip) { cracks(t); requestAnimationFrame(step); return; }
      if (!done) { done = true; broken(); }
      if (skip || t > CRACK + FLY) {
        c.width = c.height = 1;                            // plus rien à superposer à l'écran
        window.removeEventListener("pointerdown", pass);
        return;
      }
      fly((t - CRACK) / 1000);
      requestAnimationFrame(step);
    }
    step();
  }

  /* ---------------- champion ouvert ---------------- */

  function show(id) {
    var c = GAME.characters.find(function (o) { return o.id === id; }), lay = layout();
    if (!c) return;
    more(false);
    LuxMenu.view(id);
    LuxMenu.setSkin(skinOf(id));
    lay.style.setProperty("--tint", LuxWorlds.tint(id));
    el("world-name").textContent = c.name;
    el("world-name").style.setProperty("--fit", Math.min(25, 105 / c.name.length));
    colors();
    open = true;
    lay.classList.add("show-open");
    el("panel-champions").inert = true;
    fit();
    LuxMenu.wake();
    waiting = true;                                      // l'attaque part quand le modèle est là
    el("stage-standin").hidden = false;
    if (!CALM && lay.animate) el("world-flash").animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 420 });
    el("show-back").focus({ preventScroll: true });
    if (!loop) { lastT = 0; loop = requestAnimationFrame(frame); }
  }

  function close() {
    if (!open) return;
    var id = LuxMenu.viewed.id;
    open = waiting = false;
    layout().classList.remove("show-open");
    el("panel-champions").inert = false;
    el("stage-standin").hidden = true;
    render();
    var back = document.querySelector('#home-champion-grid [data-champion="' + id + '"]');
    if (back && el("panel-champions").classList.contains("active")) back.focus({ preventScroll: true });
  }

  function step(dir) {
    var list = heroes(), i = list.findIndex(function (c) { return c.id === LuxMenu.viewed.id; });
    var next = list[(i + dir + list.length) % list.length].id;
    warm(next);
    show(next);
  }

  function colors() {
    var id = LuxMenu.viewed.id, now = LuxMenu.viewed.skin, host = el("champ-colors");
    host.replaceChildren.apply(host, LuxMenu.colors.map(function (skin) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "champ-dot";
      b.setAttribute("aria-label", "Couleur : " + (LuxMenu.colorNames[skin] || "origine"));
      b.setAttribute("aria-pressed", skin === now ? "true" : "false");
      face(b, id, skin);
      b.addEventListener("click", function () {
        skins[id] = skin;
        LuxMenu.setSkin(skin);
        Array.from(host.children).forEach(function (n) { n.setAttribute("aria-pressed", n === b ? "true" : "false"); });
      });
      return b;
    }));
    el("stage-standin").src = figure(id, now);
  }

  function more(on) {
    el("champ-text").hidden = !on;
    el("champ-more").setAttribute("aria-expanded", on ? "true" : "false");
    el("champ-more").textContent = on ? "Réduire" : "Plus d'infos";
  }

  /* Écran vertical : le monde s'arrête derrière la fiche, le héros se pose dessus. */
  function fit() {
    if (!open) return;
    var lay = layout(), W = lay.clientWidth, H = lay.clientHeight, sheet = TALL.matches ? el("champ-sheet").offsetHeight : 0;
    lay.style.setProperty("--sheet", sheet + "px");
    var high = H - Math.max(0, sheet - 30), at = TALL.matches ? 0.5 : parseFloat(getComputedStyle(lay).getPropertyValue("--spot")) / 100 || 0.42;
    /* le décor est flou : peint à demi-taille, il se prépare quatre fois plus vite */
    [[el("world"), 0.5], [el("world-air"), 1]].forEach(function (c) {
      c[0].width = Math.round(W * c[1]);
      c[0].height = Math.round(high * c[1]);
      c[0].style.height = high + "px";
    });
    LuxWorlds.paint(el("world"), LuxMenu.viewed.id, at);
  }

  function frame(now) {
    if (!open) { loop = 0; return; }
    loop = requestAnimationFrame(frame);
    if (document.hidden) { lastT = 0; return; }
    LuxWorlds.air(el("world-air"), lastT ? Math.min(0.05, (now - lastT) / 1000) : 0);
    lastT = now;
    var a = LuxMenu.actor;
    if (waiting && a && a.id === LuxMenu.viewed.id) {
      waiting = false;
      el("stage-standin").hidden = true;
      if (!CALM) LuxMenu.perform();
    }
  }

  /* Appelé par le clavier du menu (app.js) ; vrai si la touche a servi ici. */
  function key(e) {
    if (busy) return e.key === "ArrowLeft" || e.key === "ArrowRight";
    if (!open) return false;
    if (e.key === "Escape") { close(); return true; }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return false;
    step((e.key === "ArrowRight") !== layout().classList.contains("gaucher") ? 1 : -1);
    return true;
  }

  function enter() { if (open) close(); else render(); }

  function wire() {
    if (!el("home-champion-grid") || !window.LuxMenu || !window.LuxAnim || !window.LuxWorlds) return;
    el("show-back").addEventListener("click", close);
    el("show-prev").addEventListener("click", function () { step(-1); });
    el("show-next").addEventListener("click", function () { step(1); });
    el("champ-act").addEventListener("click", function () { LuxMenu.perform(); });
    el("champ-more").addEventListener("click", function () {
      more(el("champ-text").hidden);
      if (TALL.matches) { fit(); LuxMenu.resize(); }     // la fiche change de hauteur sous le héros
    });
    var later = 0;
    window.addEventListener("resize", function () {
      clearTimeout(later);
      later = setTimeout(function () { fit(); if (open) LuxMenu.resize(); }, 120);
    });
    /* relief : le monde suit légèrement la souris (pas les 20 cases : trop lourd à redessiner) */
    var at = null;
    if (!CALM) window.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse" || !open) return;
      if (!at) requestAnimationFrame(function () {         // une fois par image au plus
        el("world").style.setProperty("--mx", (1 - at.x / window.innerWidth * 2).toFixed(2));
        el("world").style.setProperty("--my", (1 - at.y / window.innerHeight * 2).toFixed(2));
        at = null;
      });
      at = { x: e.clientX, y: e.clientY };
    });
  }

  window.LuxShowcase = { enter: enter, close: close, key: key, get open() { return open; } };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();
})();
