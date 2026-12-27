/* =========================================================================
   Luxeria — champions du menu : le préféré à l'accueil, le catalogue 3D
   -------------------------------------------------------------------------
   Purement visuel. Un seul rendu 3D sert aux deux podiums : celui de l'accueil
   (menu-bg.webp) montre le champion préféré, celui du menu Champions
   (showcase.js) le champion du carrousel, dans son monde (worlds.js).
   Glisser le fait tourner, cliquer l'anime. Sans 3D, les fiches restent utilisables.
   ========================================================================= */
(function () {
  "use strict";

  var KEY = "luxeriaMenuHero", DEFAULT = "braut", SKIN_KEY = "luxeriaMenuSkin";
  /* Couleurs proposées par le bouton du menu Champions, dans l'ordre des appuis. */
  var COLORS = ["", "or", "magenta"], COLOR_NAMES = { "": "origine", or: "or", magenta: "magenta" };
  /* Taille du cadre en pixels de menu-bg.webp : mêmes valeurs dans menu.css. */
  var FRAME_H = 900, FEET = 90, PX = 372, FOV = 18, TILT = 0.185;
  var CALM = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var THREE = null, loader = null, renderer = null, scene, camera, spin, rune, runeMat, beam, beamMat, dust, dustMat;
  var models = {}, actor = null, shown = "", failed = false;
  var fav = { id: DEFAULT, skin: "" }, view = null;      // { id, skin } : préféré, consulté
  var spot = null;                                       // podium affiché : centre, pieds, hauteur
  var early = null;                                      // { id, data } : préféré demandé avant le moteur 3D
  var QUALITY = [2, 1.5, 1], quality = 0, slow = 0, seen = 0, steady = 0, firstT = 0, ready = false;
  var yaw = 0, yawT = 0, pop = 1, burst = 0, lean = 0, lookT = 0, lastT = 0, drag = null;

  function el(id) { return document.getElementById(id); }

  /* Le même rendu sert aussi à la draft (draft.js) quand elle est ouverte. */
  function drafted() { return window.LuxDraft && window.LuxDraft.shown; }
  function stage() { return el(drafted() ? "draft-stage" : "menu-stage"); }

  /* ---------------- fiche courte ---------------- */

  function setText(id, value) { var n = el(id); if (n) n.textContent = value; }

  function champ(id) { return GAME.characters.find(function (c) { return c.id === id; }); }
  /* « Cd 4 — » reste visible dans la fiche complète, pas à l'accueil. */
  function brief(a) { return a ? a.desc.replace(/^(Cd \d+|Passif permanent \(aucun Cd\))\s*[—-]\s*/, "") : ""; }

  function fill(prefix, box, c) {
    box.style.setProperty("--role", (window.CHAMPION_ROLE_COLORS || {})[c.role] || "#3f6fcc");
    setText(prefix + "-name", c.name);
    setText(prefix + "-role", roleLabel(c.role));
    setText(prefix + "-hp", c.hp);
    setText(prefix + "-atk", c.atk);
    setText(prefix + "-mvt", c.mouvement);
    setText(prefix + "-range", c.range);
    setText(prefix + "-ability", c.ability ? c.ability.name : "");
    box.classList.remove("swap");
    void box.offsetWidth;                    // relance l'animation d'entrée du texte
    box.classList.add("swap");
  }

  function renderHome() {
    var c = champ(fav.id), box = el("home-hero");
    box.hidden = !c;
    if (!c) return;
    fill("hero", box, c);
    setText("hero-desc", brief(c.ability));
  }

  function renderSheet() {
    var c = champ(view.id), p = c.passive && c.passive.name ? c.passive : null;
    fill("champ", el("champ-sheet"), c);
    setText("champ-desc", c.ability ? c.ability.desc : "Aucune capacité spéciale.");
    el("champ-passive-box").hidden = !p;
    if (p) { setText("champ-passive", "Passif : " + p.name); setText("champ-passive-desc", p.desc); }
    el("champ-text").scrollTop = 0;
    renderFav();
  }

  /* bouton « préféré » : le champion passe à l'accueil */
  function renderFav() {
    var is = view.id === fav.id, b = el("champ-fav");
    b.disabled = is;
    b.classList.toggle("on", is);
    b.textContent = is ? "★ Préféré" : "☆ Préférer";
  }

  function saveFav() {
    try { localStorage.setItem(KEY, fav.id); localStorage.setItem(SKIN_KEY, fav.skin); } catch (e) {}
    renderHome();
    renderFav();
  }

  function look(id) {
    if (!champ(id)) return;
    view.id = id;
    renderSheet();
  }

  /* Couleur consultée : origine (""), "or" ou "magenta". Sur le
     champion préféré, le choix vaut aussi pour l'accueil. */
  function setSkin(value) {
    view.skin = window.LuxAnim.skins.indexOf(value) >= 0 ? value : "";
    if (view.id === fav.id && fav.skin !== view.skin) { fav.skin = view.skin; saveFav(); }
  }

  /* ---------------- scène ---------------- */

  function glowTexture(draw) {
    var c = document.createElement("canvas");
    c.width = c.height = 256;
    draw(c.getContext("2d"));
    return new THREE.CanvasTexture(c);
  }

  function init() {
    var host = el("menu-stage");
    THREE = window.__THREE_MOD || window.THREE;
    /* carte graphique occupée ou bridée : on redemande sans rien exiger avant de renoncer */
    [{ antialias: true, alpha: true, powerPreference: "high-performance" }, { alpha: true }].some(function (wish) {
      try { renderer = new THREE.WebGLRenderer(wish); } catch (e) { renderer = null; }
      return renderer;
    });
    failed = !renderer;
    if (failed) return;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
    host.insertBefore(renderer.domElement, host.firstChild);

    scene = new THREE.Scene();
    /* Même angle que le podium de l'image ; les pieds tombent à FEET du bas. */
    camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 40);
    var dist = FRAME_H / PX / 2 / Math.tan(FOV * Math.PI / 360);
    var aim = (FRAME_H / 2 - FEET) / PX / Math.cos(TILT);
    camera.position.set(0, aim + dist * Math.sin(TILT), dist * Math.cos(TILT));
    camera.lookAt(0, aim, 0);

    scene.add(new THREE.HemisphereLight(0xbfe6ff, 0x1b3a5c, 0.85));
    var key = new THREE.DirectionalLight(0xfff0d8, 1.75);
    key.position.set(-2, 5, 3.6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = key.shadow.camera.bottom = -1.6;
    key.shadow.camera.right = key.shadow.camera.top = 2;
    key.shadow.bias = -0.0008;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 4;
    scene.add(key);
    var rim = new THREE.DirectionalLight(0x4fdcff, 1.5);
    rim.position.set(3.4, 2.6, -3);
    scene.add(rim);

    spin = new THREE.Group();
    scene.add(spin);

    var floor = new THREE.Mesh(new THREE.CircleGeometry(0.47, 40), new THREE.ShadowMaterial({ opacity: 0.38 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    /* cercle runique posé sur le podium, à la couleur du héros */
    runeMat = new THREE.MeshBasicMaterial({
      transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
      map: glowTexture(function (g) {
        g.translate(128, 128);
        g.strokeStyle = "#fff";
        [[118, 3], [104, 1.5], [74, 1.5]].forEach(function (r) {
          g.lineWidth = r[1]; g.beginPath(); g.arc(0, 0, r[0], 0, 7); g.stroke();
        });
        for (var i = 0; i < 24; i++) {
          g.save(); g.rotate(i * Math.PI / 12); g.fillStyle = "#fff";
          if (i % 6) g.fillRect(-1, 90, 2, i % 3 ? 7 : 12);
          else { g.beginPath(); g.moveTo(0, 76); g.lineTo(6, 89); g.lineTo(0, 102); g.lineTo(-6, 89); g.fill(); }
          g.restore();
        }
      })
    });
    rune = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.12), runeMat);
    rune.rotation.x = -Math.PI / 2;
    rune.position.y = 0.006;
    scene.add(rune);

    /* faisceau de lumière derrière le héros */
    beamMat = new THREE.SpriteMaterial({
      transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
      map: glowTexture(function (g) {
        var v = g.createLinearGradient(0, 0, 0, 256);
        v.addColorStop(0, "rgba(255,255,255,0)"); v.addColorStop(1, "rgba(255,255,255,1)");
        g.fillStyle = v; g.fillRect(0, 0, 256, 256);
        g.globalCompositeOperation = "destination-in";
        var h = g.createLinearGradient(0, 0, 256, 0);
        h.addColorStop(0, "rgba(0,0,0,0)"); h.addColorStop(0.3, "rgba(0,0,0,.7)"); h.addColorStop(0.5, "#000");
        h.addColorStop(0.7, "rgba(0,0,0,.7)"); h.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = h; g.fillRect(0, 0, 256, 256);
      })
    });
    beam = new THREE.Sprite(beamMat);
    beam.scale.set(1.15, 1.9, 1);
    beam.position.set(0, 0.95, -0.5);
    scene.add(beam);

    /* poussière lumineuse qui monte du podium */
    var n = 46, pos = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, r = 0.2 + Math.random() * 0.75;
      pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.random() * 1.9; pos[i * 3 + 2] = Math.sin(a) * r * 0.7;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    dustMat = new THREE.PointsMaterial({
      size: 0.035, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
      map: glowTexture(function (g) {
        var s = g.createRadialGradient(128, 128, 0, 128, 128, 128);
        s.addColorStop(0, "#fff"); s.addColorStop(0.25, "rgba(255,255,255,.7)"); s.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = s; g.fillRect(0, 0, 256, 256);
      })
    });
    dust = new THREE.Points(geo, dustMat);
    dust.frustumCulled = false;
    scene.add(dust);

    resize();
    window.addEventListener("resize", resize);
  }

  function place() { var s = stage(); return { x: s.offsetLeft, feet: s.offsetTop + s.offsetHeight * (1 - FEET / FRAME_H), h: s.offsetHeight }; }

  /* Même champion d'un menu à l'autre : il glisse de son ancien podium au nouveau. */
  function glide(a, b) {
    if (CALM || !a || !a.h || !b.h || !stage().animate) return;
    stage().animate([
      { transform: "translateX(-50%) translate(" + (a.x - b.x) + "px," + (a.feet - b.feet) + "px) scale(" + a.h / b.h + ")" },
      { transform: "translateX(-50%)" }
    ], { duration: 650, easing: "cubic-bezier(0.45, 0, 0.15, 1)" });
  }

  function resize() {
    if (!renderer) return;
    spot = place();
    var host = stage(), w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY[quality]));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  /* ---------------- héros ---------------- */

  /* menu Champions affiché : son champion prend la scène */
  function onChamps() { return el("home-layout").classList.contains("show-open"); }

  /* Appelé à chaque image : charge puis montre le champion du menu affiché. */
  function follow(onStage) {
    var d = drafted(), champs = onChamps(), w = d || (champs ? view : fav), key = (d ? "d:" : champs ? "c:" : "h:") + w.id + ":" + w.skin;
    if (renderer.domElement.parentNode !== stage()) { stage().insertBefore(renderer.domElement, stage().firstChild); resize(); }
    if (key === shown) return;
    if (!window.LuxAnim.has(w.id)) { clear(); shown = key; return; }
    if (!models[w.id]) { load(w.id); if (actor && actor.id !== w.id) clear(); return; }
    var was = shown.split(":");
    shown = key;
    stage().classList.remove("loading");
    if (actor && actor.id === w.id && was[0] === key.charAt(0)) { actor.setSkin(w.skin); pop = Math.min(pop, 0.35); }
    else if (actor && actor.id === w.id && !d && was[0] !== "d") {
      var from = spot;
      actor.setSkin(w.skin);
      yawT = 0;
      resize();
      if (onStage) glide(from, spot); else if (champs) pop = 0;
    }
    else {
      clear();
      if (kept[w.id]) { actor = kept[w.id]; actor.setSkin(w.skin); actor.play(rest(), { restart: true }); }
      else {
        actor = kept[w.id] = window.LuxAnim.create(THREE, models[w.id], w.id, w.skin);
        actor.root.scale.setScalar(actor.def.height);
        equip();
        actor.play(rest(), { restart: true });
      }
      spin.add(actor.root);
      yaw = yawT = 0;
      pop = 0;
      resize();                              // les deux podiums n'ont pas toujours la même taille
    }
    applyGlow();
  }

  /* Les héros déjà vus restent prêts : les détruire obligerait à recompiler la 3D au
     suivant, soit une demi-seconde de gel sur un appareil modeste. */
  var kept = {};

  /* Animation de repos : PRINCE joue de sa guitare, qu'il garde toujours en main ici. */
  function rest() { return actor.clips.solo ? "solo" : "idle"; }
  function equip() {
    if (!actor.clips.solo) return;
    var g = window.LuxAnim.guitar.mesh(THREE);
    g.scale.setScalar(window.LuxAnim.guitar.hold(actor, g, "play"));
  }

  function clear() {
    stage().classList.remove("loading");
    if (actor) { spin.remove(actor.root); actor = null; }
  }

  function load(id) {
    stage().classList.toggle("loading", models[id] !== null);
    if (models[id] !== undefined) return;    // en cours (false) ou indisponible (null)
    models[id] = false;
    var ok = function (gltf) { models[id] = gltf.scene; };
    var ko = function (e) {
      console.error("Menu : modèle indisponible (" + id + ")", e);
      models[id] = null;
    };
    var direct = function () { loader.load(window.__lux3d.modelUrl(id), ok, undefined, ko); };
    if (!early || early.id !== id) { direct(); return; }
    early.data.then(function (data) { if (data) loader.parse(data, "", ok, ko); else direct(); });
    early = null;
  }

  function applyGlow() {
    var glow = new THREE.Color(actor.glow || 0x64e1ee);
    [runeMat, beamMat, dustMat].forEach(function (m) { m.color.copy(glow); });
    burst = 1;
  }

  function perform() {
    if (!actor || actor.name !== rest()) return;
    /* La seringue d'A.D. n'existe qu'en partie. */
    actor.play(actor.id === "ad" ? "victory" : "special");
    burst = 1;
  }

  /* ---------------- boucle ---------------- */

  function visible() {
    if (drafted()) return !document.hidden;
    var home = el("home-screen"), lay = el("home-layout");
    return !document.hidden && home.classList.contains("open") && (lay.classList.contains("on-main") || onChamps()) &&
      !document.querySelector("#game-settings-screen.open");
  }

  /* Appareil lent : on affine moins l'image plutôt que de perdre des images par seconde.
     « ready » : le héros est affiché et l'animation est régulière (2 s d'attente au plus). */
  function pace(now, gap) {
    if (!actor || !gap) return;
    firstT = firstT || now;
    steady = gap < 40 ? steady + 1 : 0;
    if (steady >= 8 || now - firstT > 2000) ready = true;
    seen++;
    if (gap > 28) slow++;
    if (seen < 20) return;
    if (slow > 12 && quality < QUALITY.length - 1 && (window.devicePixelRatio || 1) > QUALITY[quality + 1]) { quality++; resize(); }
    seen = slow = 0;
  }

  /* Le rendu, démarré sur demande : le menu Terrains peut s'ouvrir avant l'accueil,
     ou après un premier refus de la carte graphique. */
  function ensure() {
    if (!renderer && (window.__THREE_MOD || window.THREE) && el("menu-stage")) {
      init();
      if (renderer && halted) { halted = false; requestAnimationFrame(frame); }
    }
    return renderer;
  }

  var halted = false;                        // boucle arrêtée faute de 3D
  var nap = 0;                               // attente en cours quand rien n'est à montrer
  function frame(now) {
    if (failed) { halted = true; return; }
    if (!visible()) { lastT = 0; nap = setTimeout(function () { nap = 0; requestAnimationFrame(frame); }, 200); return; }
    requestAnimationFrame(frame);
    if (!renderer || !loader) {
      if (!window.__THREE_MOD || !window.__GLTFLoader || !window.__MeshoptDecoder) return;
      if (!renderer) init();
      if (failed) return;
      loader = new window.__GLTFLoader();
      loader.setMeshoptDecoder(window.__MeshoptDecoder);
    }
    var paused = !lastT;                     // retour de Terrains ou d'une partie : rien à faire glisser
    if (paused) resize();
    follow(!paused);
    pace(now, lastT ? now - lastT : 0);
    var dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0.016, t = now / 1000;
    lastT = now;

    var ease = 1 - Math.exp(-dt * 9);
    yaw += (yawT - yaw) * ease;
    lean += (lookT - lean) * (1 - Math.exp(-dt * 3));
    pop = Math.min(1, pop + dt / 0.45);
    burst = Math.max(0, burst - dt / 1.1);
    spin.rotation.y = yaw + lean * 0.28;
    spin.scale.setScalar(CALM ? 1 : 0.86 + 0.14 * window.LuxAnim.ease.back(pop));

    if (actor) {
      actor.update(dt, 0);
      actor.u.uFlash.value = CALM ? 0 : Math.pow(1 - pop, 2) * 0.9;
      var c = actor.clips[actor.name];
      if (actor.name !== rest() && (actor.done || (c.loop && actor.t + dt >= c.dur))) actor.play(rest(), { fade: 0.35 });
    }

    rune.visible = beam.visible = !!actor;
    rune.rotation.z = CALM ? 0 : t * 0.16;
    rune.scale.setScalar(1 + burst * 0.22);
    runeMat.opacity = 0.62 + 0.14 * Math.sin(t * 1.7) + burst * 0.35;
    beamMat.opacity = 0.2 + 0.04 * Math.sin(t * 1.1) + burst * 0.3;
    if (!CALM) {
      var p = dust.geometry.attributes.position;
      for (var i = 0; i < p.count; i++) {
        var y = p.getY(i) + dt * (0.07 + (i % 7) * 0.02) * (1 + burst * 5);
        p.setY(i, y > 1.9 ? 0 : y);
      }
      p.needsUpdate = true;
    }
    renderer.render(scene, camera);
  }

  /* ---------------- câblage ---------------- */

  function wire() {
    if (typeof GAME === "undefined" || !window.LuxAnim || !el("menu-stage")) return;
    var saved = "", savedSkin = "";
    try { saved = localStorage.getItem(KEY); savedSkin = localStorage.getItem(SKIN_KEY); } catch (e) {}
    /* le préféré enregistré, sinon BRAUT, sinon le premier héros en 3D de la version */
    var pool = GAME.characters.filter(function (c) { return window.LuxAnim.has(c.id); }).map(function (c) { return c.id; });
    fav.id = [saved, DEFAULT].concat(pool).find(function (id) { return pool.indexOf(id) >= 0; });
    fav.skin = window.LuxAnim.skins.indexOf(savedSkin) >= 0 ? savedSkin : "";
    view = { id: fav.id, skin: fav.skin };
    var url = fav.id && window.__lux3d && window.__lux3d.modelUrl(fav.id);
    if (url && window.fetch) early = {
      id: fav.id,
      data: fetch(url).then(function (r) { return r.ok ? r.arrayBuffer() : null; }).catch(function () { return null; })
    };
    renderHome();
    renderSheet();
    setSkin(fav.skin);
    el("champ-fav").addEventListener("click", function () { fav = { id: view.id, skin: view.skin }; saveFav(); burst = 1; });
    el("hero-change").addEventListener("click", function () { setHomeMenu(2); });

    var hit = el("menu-stage-hit");
    hit.addEventListener("pointerdown", function (e) {
      if (drag) clearTimeout(drag.hold);
      drag = { x: e.clientX, yaw: yawT, moved: false, swipe: e.pointerType === "touch" && onChamps() };
      /* menu Champions, au doigt : glisser change de champion, rester appuyé puis glisser le tourne */
      if (drag.swipe) drag.hold = setTimeout(function () {
        if (!drag || drag.moved) return;
        drag.swipe = false;
        burst = 1;                             // l'éclat dit que le héros est saisi
      }, 350);
      hit.setPointerCapture(e.pointerId);
    });
    hit.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x;
      if (Math.abs(dx) > 6) drag.moved = true;
      if (!drag.moved) return;
      if (drag.swipe) renderer && (renderer.domElement.style.transform = "translateX(" + dx * 0.6 + "px)");
      else yawT = drag.yaw + dx * 0.012;
    });
    function letGo(e) {
      if (!drag) return;
      clearTimeout(drag.hold);
      if (renderer) renderer.domElement.style.transform = "";
      var dx = e.clientX - drag.x;
      if (e.type === "pointerup" && drag.swipe && Math.abs(dx) > 45) window.LuxShowcase.step(dx < 0 ? 1 : -1);
    }
    hit.addEventListener("pointerup", letGo);
    hit.addEventListener("contextmenu", function (e) { if (drag) e.preventDefault(); });
    hit.addEventListener("click", function () {
      if (!drag || !drag.moved) perform();
      drag = null;
    });
    hit.addEventListener("pointercancel", function (e) { letGo(e); drag = null; });

    /* le héros suit légèrement le curseur */
    if (!CALM) window.addEventListener("pointermove", function (e) {
      if (e.pointerType === "mouse") lookT = e.clientX / window.innerWidth * 2 - 1;
    });
    requestAnimationFrame(frame);
  }

  /* Utilisé par le carrousel (showcase.js). */
  window.LuxMenu = {
    view: look,
    setSkin: setSkin,
    perform: perform,
    resize: resize,
    wake: function () { clearTimeout(nap); if (nap) requestAnimationFrame(frame); nap = 0; },
    colors: COLORS,
    colorNames: COLOR_NAMES,
    get favourite() { return fav; },
    get viewed() { return view; },
    get actor() { return actor; },
    get renderer() { return renderer; },
    ensure: ensure,
    /* Lu par l'écran de chargement (app.js) ; vrai aussi quand la 3D est indisponible. */
    get ready() {
      return ready || failed || !fav.id || models[fav.id] === null ||
        document.readyState === "complete" && !(window.__THREE_MOD && window.__GLTFLoader && window.__MeshoptDecoder);
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();
})();
