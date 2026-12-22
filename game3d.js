/* =========================================================================
   Luxeria — vue 3D (bêta)
   -------------------------------------------------------------------------
   Principe : la 3D ne duplique AUCUNE règle. Elle fait seulement deux choses :
     1. lire l'état du jeu (state, GAME) pour dessiner le plateau ;
     2. router les clics vers cellClick(x, y), le point d'entrée unique du jeu 2D.
   Résultat : déplacement, attaque, capacités, placement, annulation, IA et
   multijoueur fonctionnent ici exactement comme sur le plateau 2D.

   Les champions sont représentés par des bouteilles blanches (bêta).
   ========================================================================= */

(function () {
  "use strict";

  if (typeof GAME === "undefined") return;

  var TAB_ID = "board3d";
  var SECTION_ID = "tab-board3d";
  var HOST_ID = "board3d-canvas";

  /* ---------------- couleurs (alignées sur le thème du site) ---------------- */

  var COL = {
    bg: 0x1b2636,
    floor: 0x18212f,
    tileA: 0x3b4a5e,
    tileB: 0x47586e,
    blocked: 0x334155,
    wall: 0x35425a,
    wallCap: 0xf6c24b,
    teamA: 0x4f8cff,
    teamB: 0xff6b6b,
    teamC: 0x43d9a3,
    teamD: 0xffc857,
    fire: 0xff7a2f,
    heal: 0x39d98a,
    speed: 0x4fd1ff,
    void: 0x8a5cff,
    white: 0xf4f8ff,
    reach: 0x35d0a0,
    attack: 0xff4d4d,
    place: 0xf6c24b
  };

  function teamColor3d(team) {
    return team === "B" ? COL.teamB : team === "C" ? COL.teamC : team === "D" ? COL.teamD : COL.teamA;
  }
  function activeTeams3d() {
    return (typeof activeTeams === "function" ? activeTeams() : ["A", "B"]);
  }

  /* ------------------------------------------------------------------
     Animations procédurales
     ------------------------------------------------------------------
     Les GLB Tripo sont des maillages statiques (aucun os). On anime donc
     une enveloppe "body" autour du modèle (position / rotation / échelle)
     et des VFX 3D. Le socle d'équipe et la barre de vie restent fixes.
     ------------------------------------------------------------------ */

  var ANIM_CFG = {
    koga:   { style: "lazy",    walk: 1.05, freq: 5.4, bob: 0.045, lean: 0.055, atk: 0.52, spc: 1.20, color: 0xb7ff9e, accent: 0xffd447 },
    vini:   { style: "star",    walk: 1.20, freq: 6.4, bob: 0.055, lean: 0.040, atk: 0.50, spc: 1.25, color: 0x6ee7b7, accent: 0xff9ad5 },
    braut:  { style: "heavy",   walk: 0.85, freq: 4.2, bob: 0.085, lean: 0.070, atk: 0.66, spc: 1.35, color: 0xfb923c, accent: 0xffe0a0 },
    scrab:  { style: "agile",   walk: 1.45, freq: 7.6, bob: 0.050, lean: 0.060, atk: 0.44, spc: 1.15, color: 0xa5f3fc, accent: 0xd8fbff },
    cazou:  { style: "float",   walk: 1.10, freq: 3.2, bob: 0.060, lean: 0.035, atk: 0.54, spc: 1.30, color: 0xd8b4fe, accent: 0xf0d9ff },
    abyss:  { style: "aquatic", walk: 0.95, freq: 3.8, bob: 0.050, lean: 0.045, atk: 0.56, spc: 1.40, color: 0x22d3ee, accent: 0x9ff5ff },
    xixz:   { style: "mech",    walk: 1.15, freq: 5.0, bob: 0.030, lean: 0.025, atk: 0.48, spc: 1.20, color: 0xfde047, accent: 0xfff3a0 },
    ad:     { style: "nurse",   walk: 1.20, freq: 6.2, bob: 0.040, lean: 0.032, atk: 0.48, spc: 1.15, color: 0x86efac, accent: 0xe6fff0 },
    jay:    { style: "nature",  walk: 1.10, freq: 5.0, bob: 0.050, lean: 0.045, atk: 0.50, spc: 1.30, color: 0x66ffb0, accent: 0xd6ffb0 },
    prince: { style: "royal",   walk: 1.00, freq: 4.6, bob: 0.040, lean: 0.035, atk: 0.55, spc: 1.35, color: 0xc084fc, accent: 0xe9d5ff }
  };

  function animCfg(charId) {
    return ANIM_CFG[charId] || { style: "royal", walk: 1.1, freq: 5, bob: 0.045, lean: 0.04, atk: 0.52, spc: 1.2, color: 0xffffff, accent: 0xffffff };
  }

  function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
  function easeInCubic(x) { return x * x * x; }
  function easeInOutSine(x) { return -(Math.cos(Math.PI * x) - 1) / 2; }
  function easeOutBack(x) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function decayTo(cur, tgt, k, dt) { return cur + (tgt - cur) * Math.min(1, k * dt); }

  /* ---------------- état interne ---------------- */

  var THREE = null;
  var threeLoading = false;
  var threeQueue = [];

  var renderer = null;
  var scene = null;
  var camera = null;
  var world = null;
  var gStatic = null;
  var gTokens = null;
  var gHi = null;
  var cellPlane = null;
  var raycaster = null;
  var ndc = null;
  var hostEl = null;

  var tokenMeshes = {};        // id -> { g, body, label, tx, tz, hp, phase, dying }
  var tokenAnim = {};          // id -> etat d'animation (kind, t, priority, pathQueue...)
  var effects = [];            // VFX 3D ephemeres
  var effectPool = { geo: {}, mat: {} };
  var cur = { cols: 15, rows: 10, ox: 0, oz: 0, mapId: null };
  var cam = {
    theta: 0.85 + Math.PI, phi: 0.98, r: 22,
    thetaT: 0.85 + Math.PI, phiT: 0.98, rT: 22,
    target: null, targetT: null,
    topView: false, savedPhi: 0.98,
    lastTurn: null, camSet: false, lastPhase: null,
    side: "A"
  };

  var staticSig = "";
  var hiSig = "";
  var hoverCell = null;
  var lastSync = 0;
  var lastFrame = 0;
  var mounted = false;

  /* ---------------- utilitaires ---------------- */

  function el(id) { return document.getElementById(id); }

  function disposeTree(root) {
    root.traverse(function (o) {
      if (o.userData && o.userData.shared) return; // ressources partagées entre clones GLB
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        var mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(function (m) {
          if (m.userData && m.userData.shared) return;
          if (m.map) m.map.dispose();
          m.dispose();
        });
      }
    });
  }

  /* Retire un token de la scène sans détruire les géométries/matériaux du GLB
     (ils sont partagés par tous les clones du même champion). */
  function disposeToken(root) {
    if (root.userData.actor) root.userData.actor.dispose();
    root.traverse(function (o) {
      if (o.userData && o.userData.shared) return;
      if (o.geometry && !(o.userData && o.userData.keepGeo)) o.geometry.dispose();
      if (o.material) {
        var mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(function (m) {
          if (m.userData && m.userData.shared) return;
          if (m.map && m.map.userData && m.map.userData.shared) return;
          if (m.map) m.map.dispose();
          m.dispose();
        });
      }
    });
  }

  /* Three r149 traite les codes hexadécimaux comme des valeurs linéaires : sans
     cette conversion, toutes les teintes du plateau sortent délavées. */
  function lin(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }

  function std(color, o) {
    o = o || {};
    return new THREE.MeshStandardMaterial({
      color: lin(color),
      roughness: o.roughness !== undefined ? o.roughness : 0.65,
      metalness: o.metalness !== undefined ? o.metalness : 0.25,
      emissive: lin(o.emissive !== undefined ? o.emissive : 0x000000),
      emissiveIntensity: o.emissiveIntensity !== undefined ? o.emissiveIntensity : 1,
      transparent: !!o.transparent,
      opacity: o.opacity !== undefined ? o.opacity : 1,
      depthWrite: o.depthWrite !== undefined ? o.depthWrite : true
    });
  }

  function cellPos(x, y) {
    return { x: x + cur.ox, z: y + cur.oz };
  }

  function makeLabel(text, cssColor, sub) {
    var dpr = 2;
    var c = document.createElement("canvas");
    c.width = 256 * dpr;
    c.height = 84 * dpr;
    var g = c.getContext("2d");
    g.scale(dpr, dpr);
    g.textAlign = "center";
    g.textBaseline = "middle";

    g.font = "700 26px Cinzel, Georgia, serif";
    var w = Math.min(244, Math.max(96, g.measureText(text).width + 30));
    var x0 = 128 - w / 2;

    g.fillStyle = "rgba(8, 12, 18, 0.78)";
    g.beginPath();
    if (g.roundRect) g.roundRect(x0, 8, w, 46, 10); else g.rect(x0, 8, w, 46);
    g.fill();
    g.strokeStyle = "rgba(255,255,255,0.18)";
    g.lineWidth = 1.5;
    g.stroke();

    g.fillStyle = cssColor;
    g.fillText(text, 128, 26);

    if (sub) {
      g.font = "600 15px Inter, system-ui, sans-serif";
      g.fillStyle = "rgba(220,232,245,0.85)";
      g.fillText(sub, 128, 45);
    }

    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    var sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, transparent: true, depthWrite: false, depthTest: false
    }));
    sprite.scale.set(1.9, 0.62, 1);
    return sprite;
  }

  /* ---------------- chargement des modèles GLB (Braut, etc.) ---------------- */

  var gltfLoader = null;
  var loadedModels = {};   // charId -> THREE.Group (template)
  var loadingModels = {};   // charId -> boolean

  /* Mapping champion -> fichier GLB */
  var MODEL_VERSION = 12;   // a incrementer quand les GLB sont remplaces (cache navigateur)
  var MODEL_MAP = {
    braut: "braut-rig.glb",
    ad: "ad-rig.glb",
    scrab: "scrab-rig.glb",
    xixz: "xixz-rig.glb",
    cazou: "cazou-rig.glb",
    vini: "vini-rig.glb",
    koga: "koga-rig.glb",
    jay: "jay-rig.glb",
    abyss: "abyss-rig.glb",
    prince: "prince-rig.glb"
  };

  function ensureGLTFLoader(cb) {
    if (gltfLoader) { cb(); return; }
    var attempts = 0;
    var check = setInterval(function () {
      attempts++;
      if (window.__GLTFLoader && window.__MeshoptDecoder) {
        clearInterval(check);
        try {
          gltfLoader = new window.__GLTFLoader();
          gltfLoader.setMeshoptDecoder(window.__MeshoptDecoder);
          cb();
        } catch (e) {
          console.error("GLTFLoader init failed:", e);
          cb();
        }
      } else if (attempts > 50) {
        clearInterval(check);
        console.error("GLTFLoader not available (timeout)");
        cb();
      }
    }, 100);
  }

  function loadModel(charId) {
    if (loadedModels[charId] || loadingModels[charId]) return;
    if (!MODEL_MAP[charId]) return;
    loadingModels[charId] = true;
    ensureGLTFLoader(function () {
      if (!gltfLoader) { loadingModels[charId] = false; return; }
      gltfLoader.load("models/" + MODEL_MAP[charId] + "?v=" + MODEL_VERSION, function (gltf) {
        var model = gltf.scene;
        model.traverse(function (child) {
          if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; }
        });
        if (!isHero(charId)) {
        var box = new THREE.Box3().setFromObject(model);
        var size = box.getSize(new THREE.Vector3());
        var scale = 1.0 / Math.max(size.x, size.y, size.z);
        model.scale.setScalar(scale);
        var box2 = new THREE.Box3().setFromObject(model);
        var c2 = box2.getCenter(new THREE.Vector3());
        model.position.x -= c2.x;
        model.position.z -= c2.z;
        }
        loadedModels[charId] = model;
        delete loadingModels[charId];
        // remove existing bottle meshes for this charId so they get recreated as GLB
        Object.keys(tokenMeshes).forEach(function (id) {
          var m = tokenMeshes[id];
          var tok = (typeof tokenById === "function") ? tokenById(id) : null;
          if (tok && tok.charId === charId) {
            gTokens.remove(m.g);
            disposeToken(m.g);
            delete tokenMeshes[id];
          }
        });
        if (mounted) sync(true);
      }, undefined, function (e) {
        console.error("GLB load failed for " + charId + ":", e);
        delete loadingModels[charId];
        // fallback: remove placeholder so syncTokens creates a bottle
        Object.keys(tokenMeshes).forEach(function (id) {
          var m = tokenMeshes[id];
          var tok = (typeof tokenById === "function") ? tokenById(id) : null;
          if (tok && tok.charId === charId && m && m.isPlaceholder) {
            gTokens.remove(m.g);
            disposeToken(m.g);
            delete tokenMeshes[id];
          }
        });
        if (mounted) sync(true);
      });
    });
  }

  function loadAllModels() {
    var charIds = [];
    var seen = {};
    (state.tokens || []).forEach(function (t) { if (!seen[t.charId]) { seen[t.charId] = true; charIds.push(t.charId); } });
    activeTeams3d().forEach(function (p) {
      (state.decks && state.decks[p] || []).forEach(function (id) { if (!seen[id]) { seen[id] = true; charIds.push(id); } });
      (state.starters && state.starters[p] || []).forEach(function (id) { if (!seen[id]) { seen[id] = true; charIds.push(id); } });
    });
    // load sequentially to avoid overwhelming the browser
    var idx = 0;
    function next() {
      while (idx < charIds.length && !MODEL_MAP[charIds[idx]]) idx++;
      if (idx >= charIds.length) return;
      var cid = charIds[idx];
      idx++;
      loadModel(cid);
      // wait for this model to finish before loading the next
      var check = setInterval(function () {
        if (!loadingModels[cid]) {
          clearInterval(check);
          next();
        }
      }, 200);
    }
    next();
  }

  function ensureThree(cb) {
    if (window.THREE) { THREE = window.THREE; cb(); return; }
    threeQueue.push(cb);
    if (threeLoading) return;
    threeLoading = true;
    var s = document.createElement("script");
    s.src = "three.min.js?v=1";
    s.onload = function () {
      threeLoading = false;
      THREE = window.THREE;
      var q = threeQueue.slice();
      threeQueue.length = 0;
      q.forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
    };
    s.onerror = function () {
      threeLoading = false;
      var msg = el("b3d-message");
      if (msg) {
        msg.style.display = "flex";
        msg.textContent = "Impossible de charger le moteur 3D (three.min.js).";
      }
    };
    document.head.appendChild(s);
  }

  /* ---------------- scène ---------------- */

  function mount() {
    if (mounted) return;
    hostEl = el(HOST_ID);
    if (!hostEl) return;

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(hostEl.clientWidth || 800, hostEl.clientHeight || 520);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    hostEl.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(COL.bg);   // le fond n'est pas converti par Three
    scene.fog = new THREE.Fog(COL.bg, 34, 62);
    

    camera = new THREE.PerspectiveCamera(45, 1, 0.1, 300);
    cam.target = new THREE.Vector3(0, 0.6, 0);
    cam.targetT = new THREE.Vector3(0, 0.6, 0);

    raycaster = new THREE.Raycaster();
    ndc = new THREE.Vector2();

    scene.add(new THREE.HemisphereLight(0xb9d2ff, 0x3a3346, 0.62));

    var key = new THREE.DirectionalLight(0xfff2dd, 1.45);
    key.position.set(10, 16, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 60;
    key.shadow.camera.left = -14;
    key.shadow.camera.right = 14;
    key.shadow.camera.top = 14;
    key.shadow.camera.bottom = -14;
    key.shadow.bias = -0.0007;
    key.shadow.radius = 3;
    scene.add(key);

    var fill = new THREE.DirectionalLight(0x7fb2ff, 0.5);
    fill.position.set(-9, 7, -8);
    scene.add(fill);

    world = new THREE.Group();
    scene.add(world);

    gStatic = new THREE.Group();
    gTokens = new THREE.Group();
    gHi = new THREE.Group();
    world.add(gStatic, gTokens, gHi);

    var floor = new THREE.Mesh(
      new THREE.CircleGeometry(50, 64),
      std(COL.floor, { roughness: 0.95, metalness: 0.05 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.55;
    floor.receiveShadow = true;
    scene.add(floor);

    bindInput();
    mounted = true;
    resize();
  }

  function resize() {
    if (!renderer || !hostEl) return;
    var w = hostEl.clientWidth || 800;
    var h = hostEl.clientHeight || 520;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  /* ---------------- construction du décor ---------------- */

  function buildStatic() {
    var map = GAME.maps[state.mapName] || GAME.map;
    if (!map) return;

    cur.cols = map.cols || 15;
    cur.rows = map.rows || 10;
    cur.rows = map.rows || 10;
    cur.ox = -(cur.cols - 1) / 2;
    cur.oz = -(cur.rows - 1) / 2;
    cur.mapId = state.mapName;

    if (gStatic) {
      world.remove(gStatic);
      disposeTree(gStatic);
    }
    gStatic = new THREE.Group();
    world.add(gStatic);

    /* socle */
    var base = new THREE.Mesh(
      new THREE.BoxGeometry(cur.cols + 0.8, 0.55, cur.rows + 0.8),
      std(0x2a3546, { roughness: 0.85, metalness: 0.1 })
    );
    base.position.y = -0.275;
    base.receiveShadow = true;
    gStatic.add(base);

    var rim = new THREE.Mesh(
      new THREE.BoxGeometry(cur.cols + 1.05, 0.06, cur.rows + 1.05),
      std(0x1a2432, { roughness: 0.5, metalness: 0.6, emissive: 0x123048, emissiveIntensity: 0.6 })
    );
    rim.position.y = -0.52;
    gStatic.add(rim);

    var tileGeo = new THREE.BoxGeometry(0.94, 0.1, 0.94);
    var matA = std(COL.tileA, { roughness: 0.85, metalness: 0 });
    var matB = std(COL.tileB, { roughness: 0.8, metalness: 0 });

    for (var y = 0; y < cur.rows; y++) {
      for (var x = 0; x < cur.cols; x++) {
        var p = cellPos(x, y);

        /* case infranchissable du terrain */
        if (map.tiles && map.tiles[y] && map.tiles[y][x] === 1) {
          var rock = new THREE.Mesh(
            new THREE.BoxGeometry(0.9, 1.1, 0.9),
            std(COL.blocked, { roughness: 0.55, metalness: 0.45 })
          );
          rock.position.set(p.x, 0.55, p.z);
          rock.castShadow = true;
          rock.receiveShadow = true;
          gStatic.add(rock);
          continue;
        }

        /* Le vide : aucune case, rien d'autre (pas d'effet). */
        var isVoid = (map.voidCells || []).some(function (v) { return v[0] === x && v[1] === y; });
        if (isVoid) {
          continue;
        }
        /* vide posé en cours de partie (KOGA, CALIX) : puits bien visible */
        if (!graveHidden(x, y) && (state.specialCells || []).some(function (s) { return s.type === "block" && s.x === x && s.y === y; })) {
          addVoid(p);
          continue;
        }

        var tile = new THREE.Mesh(tileGeo, ((x + y) % 2 === 0) ? matA : matB);
        tile.position.set(p.x, 0.05, p.z);
        tile.receiveShadow = true;
        gStatic.add(tile);

        /* --- cases spéciales --- */
        if (graveHidden(x, y)) {
          /* révélée plus tard */
        } else if (isFire(x, y)) {
          addFire(p, x, y);
        } else if (isHealCell(x, y)) {
          addHeal(p);
        } else if (isSpeedCell(x, y)) {
          addSpeed(p);
        }
      }
    }

    /* zones de départ */
    activeTeams3d().forEach(function (p) {
      ((map.startZones || {})[p] || []).forEach(function (c) { addZone(c, teamColor3d(p)); });
    });

    /* murs du terrain */
    (map.edgesWalls || []).forEach(function (edge) { addEdgeWall(edge, COL.wallCap, 0); });

    /* murs destructibles posés pendant la partie */
    (state.walls || []).forEach(function (w) {
      if (!w) return;
      var p = cellPos(w.x, w.y);
      var box = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.8, 0.8),
        std(0x6b4a2a, { roughness: 0.7, metalness: 0.2 })
      );
      box.position.set(p.x, 0.42, p.z);
      box.castShadow = true;
      box.receiveShadow = true;
      gStatic.add(box);

      var lbl = makeLabel("MUR", "#ffd9a0", w.hp + " PV");
      lbl.position.set(p.x, 1.15, p.z);
      lbl.scale.set(1.1, 0.4, 1);
      gStatic.add(lbl);
    });

    /* murs d'ARK */
    (state.arkWalls || []).forEach(function (w) {
      if (!w || !w.key) return;
      addEdgeWall(w.key, 0xffa94d, 1);
    });

    /* dômes de GUARD */
    (state.guardZones || []).forEach(function (z) {
      if (!z) return;
      var p = cellPos(z.x, z.y);
      var dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.55, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        std(teamColor3d(z.player), {
          transparent: true, opacity: 0.16, roughness: 0.1, metalness: 0.1,
          emissive: teamColor3d(z.player), emissiveIntensity: 0.6, depthWrite: false
        })
      );
      dome.position.set(p.x, 0.02, p.z);
      gStatic.add(dome);
    });

    /* objectifs (aucun en mode sans réserve) */
    if (!(typeof noReserveMode === "function" && noReserveMode())) {
      activeTeams3d().forEach(function (p) { addObjective(p); });
    }

    /* plan de détection des clics */
    if (cellPlane) {
      world.remove(cellPlane);
      cellPlane.geometry.dispose();
      cellPlane.material.dispose();
    }
    cellPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(cur.cols, cur.rows),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    cellPlane.rotation.x = -Math.PI / 2;
    cellPlane.position.y = 0.12;
    world.add(cellPlane);

    var nameEl = el("b3d-map");
    if (nameEl) nameEl.textContent = (map.name || state.mapName) + " · " + cur.cols + "×" + cur.rows;
  }

  function addZone(cell, color) {
    if (!cell) return;
    var p = cellPos(cell[0], cell[1]);
    var ov = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.92),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.16, depthWrite: false })
    );
    ov.rotation.x = -Math.PI / 2;
    ov.position.set(p.x, 0.112, p.z);
    gStatic.add(ov);
  }

  function addEdgeWall(edge, capColor, kind) {
    if (typeof edge !== "string") return;
    var parts = edge.split("-");
    if (parts.length !== 2) return;
    var a = parts[0].split(","), b = parts[1].split(",");
    var x1 = +a[0], y1 = +a[1], x2 = +b[0], y2 = +b[1];
    if (isNaN(x1) || isNaN(y1) || isNaN(x2) || isNaN(y2)) return;

    var w, d, px, pz;
    if (y1 === y2) {
      px = (x1 + x2) / 2 + cur.ox;
      pz = y1 + cur.oz;
      w = 0.14; d = 1.0;
    } else if (x1 === x2) {
      px = x1 + cur.ox;
      pz = (y1 + y2) / 2 + cur.oz;
      w = 1.0; d = 0.14;
    } else {
      return;
    }

    var h = kind === 1 ? 1.15 : 1.0;
    var wall = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      std(kind === 1 ? 0x4a3320 : COL.wall, { roughness: 0.7, metalness: 0.05 })
    );
    wall.position.set(px, h / 2, pz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    gStatic.add(wall);

    var cap = new THREE.Mesh(
      new THREE.BoxGeometry(w * 1.04, 0.055, d * 1.04),
      std(capColor, { emissive: capColor, emissiveIntensity: 0.35, roughness: 0.5, metalness: 0 })
    );
    cap.position.set(px, h + 0.02, pz);
    gStatic.add(cap);
  }

  function addFire(p, x, y) {
    var pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.04, 0.86),
      std(COL.fire, { emissive: COL.fire, emissiveIntensity: 1.2, roughness: 0.4 })
    );
    pad.position.set(p.x, 0.1, p.z);
    gStatic.add(pad);

    /* base incandescente */
    var base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.32, 0.08, 16),
      std(0xff4500, { emissive: 0xff4500, emissiveIntensity: 2.6, roughness: 0.3 })
    );
    base.position.set(p.x, 0.16, p.z);
    gStatic.add(base);

    /* flamme principale */
    var flame1 = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.78, 8),
      std(0xff8c00, { emissive: COL.fire, emissiveIntensity: 2.4, transparent: true, opacity: 0.9 })
    );
    flame1.position.set(p.x, 0.52, p.z);
    flame1.userData.anim = "flame";
    flame1.userData.phase = Math.random() * 6.28;
    flame1.userData.baseY = 0.52;
    gStatic.add(flame1);

    /* flamme secondaire */
    var flame2 = new THREE.Mesh(
      new THREE.ConeGeometry(0.13, 0.52, 6),
      std(0xffd700, { emissive: 0xffd700, emissiveIntensity: 2.8, transparent: true, opacity: 0.75 })
    );
    flame2.position.set(p.x + 0.06, 0.42, p.z - 0.05);
    flame2.userData.anim = "flame2";
    flame2.userData.phase = Math.random() * 6.28;
    flame2.userData.baseY = 0.42;
    gStatic.add(flame2);

    /* braises */
    for (var i = 0; i < 5; i++) {
      var ember = new THREE.Mesh(
        new THREE.SphereGeometry(0.028, 6, 6),
        std(0xffaa00, { emissive: 0xffaa00, emissiveIntensity: 3.2 })
      );
      ember.position.set(p.x + (Math.random() - 0.5) * 0.34, 0.22 + Math.random() * 0.32, p.z + (Math.random() - 0.5) * 0.34);
      ember.userData.anim = "ember";
      ember.userData.phase = Math.random() * 6.28;
      ember.userData.baseY = ember.position.y;
      gStatic.add(ember);
    }

    var light = new THREE.PointLight(COL.fire, 9, 3.8, 2);
    light.position.set(p.x, 0.75, p.z);
    gStatic.add(light);
  }

  function addHeal(p) {
    var pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.04, 0.86),
      std(COL.heal, { emissive: COL.heal, emissiveIntensity: 1.3, roughness: 0.4 })
    );
    pad.position.set(p.x, 0.1, p.z);
    gStatic.add(pad);

    /* croix verte flottante */
    var cross = new THREE.Group();
    var m = std(0xffffff, { emissive: COL.heal, emissiveIntensity: 2.4, roughness: 0.3 });
    var c1 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.14), m);
    var c2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.46), m);
    cross.add(c1, c2);
    cross.position.set(p.x, 0.48, p.z);
    cross.userData.anim = "healcross";
    cross.userData.phase = Math.random() * 6.28;
    cross.userData.baseY = 0.48;
    gStatic.add(cross);

    var light = new THREE.PointLight(COL.heal, 5, 3.0, 2);
    light.position.set(p.x, 0.6, p.z);
    gStatic.add(light);
  }

  function addSpeed(p) {
    var pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.04, 0.86),
      std(COL.speed, { emissive: COL.speed, emissiveIntensity: 1.3, roughness: 0.4 })
    );
    pad.position.set(p.x, 0.1, p.z);
    gStatic.add(pad);

    /* éclair flottant */
    var bolt = new THREE.Group();
    var m = std(0xffffff, { emissive: COL.speed, emissiveIntensity: 2.6, roughness: 0.25 });
    var segs = [
      { x: 0.08, y: 0.62, rz: -0.55, w: 0.22, h: 0.07 },
      { x: 0.16, y: 0.42, rz: 0.75, w: 0.07, h: 0.26 },
      { x: -0.06, y: 0.22, rz: -0.55, w: 0.22, h: 0.07 },
      { x: -0.14, y: 0.02, rz: 0.75, w: 0.07, h: 0.26 }
    ];
    segs.forEach(function (s) {
      var box = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, 0.06), m);
      box.position.set(s.x, s.y, 0);
      box.rotation.z = s.rz;
      bolt.add(box);
    });
    bolt.position.set(p.x, 0, p.z);
    bolt.userData.anim = "bolt";
    bolt.userData.phase = Math.random() * 6.28;
    bolt.userData.baseY = 0;
    gStatic.add(bolt);

    var light = new THREE.PointLight(COL.speed, 5, 3.0, 2);
    light.position.set(p.x, 0.5, p.z);
    gStatic.add(light);
  }

  /* Le vide : un trou dans la case (puits + halo violet). */
  function addVoid(p) {
    /* puits encastré */
    var pit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.28, 0.95, 24, 1, true),
      std(0x020408, { roughness: 1, metalness: 0, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
    );
    pit.position.set(p.x, -0.38, p.z);
    gStatic.add(pit);

    var bottom = new THREE.Mesh(
      new THREE.CircleGeometry(0.28, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000 })
    );
    bottom.rotation.x = -Math.PI / 2;
    bottom.position.set(p.x, -0.83, p.z);
    gStatic.add(bottom);

    var hole = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    hole.rotation.x = -Math.PI / 2;
    hole.position.set(p.x, 0.045, p.z);
    gStatic.add(hole);

    /* rebord lumineux */
    var rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.04, 8, 32),
      std(0xffffff, { emissive: COL["void"], emissiveIntensity: 2.4 })
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(p.x, 0.06, p.z);
    gStatic.add(rim);

    /* halo flottant */
    var halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.5, 0.025, 8, 32),
      std(0xffffff, { emissive: COL["void"], emissiveIntensity: 2, transparent: true, opacity: 0.6 })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(p.x, 0.2, p.z);
    gStatic.add(halo);

    var glow = new THREE.PointLight(COL["void"], 5, 3.2, 2);
    glow.position.set(p.x, 0.4, p.z);
    gStatic.add(glow);
  }

  function addObjective(team) {
    /* En mode sans réserve (Rampage / 4 joueurs), rien à dessiner.
       En mode Objectif, on n'affiche la structure qu'une fois réellement posée. */
    if (typeof noReserveMode === "function" && noReserveMode()) return;
    var pos = state.objectivePos && state.objectivePos[team];
    if (!pos) return;
    var p = cellPos(pos.x, pos.y);
    var col = teamColor3d(team);
    var hp = state.objectives && typeof state.objectives[team] === "number" ? state.objectives[team] : 20;

    var pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.31, 0.45, 1.2, 6),
      std(0x141d29, { roughness: 0.4, metalness: 0.6, emissive: col, emissiveIntensity: 0.24 })
    );
    pillar.position.set(p.x, 0.62, p.z);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    gStatic.add(pillar);

    var crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28),
      std(col, { emissive: col, emissiveIntensity: 2.2, roughness: 0.25, metalness: 0.1 })
    );
    crystal.position.set(p.x, 1.68, p.z);
    crystal.userData.anim = "crystal";
    crystal.userData.phase = team === "A" ? 0 : 2;
    crystal.userData.baseY = 1.68;
    gStatic.add(crystal);

    var light = new THREE.PointLight(col, 8, 4.5, 2);
    light.position.set(p.x, 1.55, p.z);
    gStatic.add(light);

    var lbl = makeLabel("OBJECTIF " + team, team === "A" ? "#9fc8ff" : "#ffb3b3", hp + " PV");
    lbl.position.set(p.x, 2.35, p.z);
    gStatic.add(lbl);
  }

  /* ---------------- bouteilles (champions) ---------------- */

  /* ---------------- héros animés (squelette, voir anim3d.js) ---------------- */

  function isHero(charId) { return !!(window.LuxAnim && LuxAnim.has(charId)); }

  function makeHero(charId, team) {
    var g = new THREE.Group(), pivot = new THREE.Group();
    var actor = LuxAnim.create(THREE, loadedModels[charId], charId);
    actor.root.scale.setScalar(actor.def.height);
    pivot.add(actor.root);
    g.add(pivot);
    g.userData.body = pivot;
    g.userData.actor = actor;
    var ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.43, 0.035, 10, 36),
      std(teamColor3d(team), { emissive: teamColor3d(team), emissiveIntensity: 0.6, roughness: 0.4, metalness: 0 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.115;
    g.add(ring);
    /* halo des poings, visible tant que la capacité est chargée */
    actor.glows = ["handL", "handR"].map(function (b) {
      var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(), color: lin(actor.def.look.glow || 0xffffff), toneMapped: false, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      sp.position.set(b === "handL" ? 0.05 : -0.05, 0, 0.01);
      sp.visible = false;
      actor.bones[b].add(sp);
      return sp;
    });
    return g;
  }

  /* Regard initial : vers le centre du plateau. */
  function homeYaw(x, z) {
    return Math.abs(x) / cur.cols >= Math.abs(z) / cur.rows ? (x > 0 ? -Math.PI / 2 : Math.PI / 2) : (z > 0 ? Math.PI : 0);
  }

  function makeBottle(charId, team) {
    /* Si un modèle GLB est chargé pour ce champion, l'utiliser. */
    var model = loadedModels[charId];
    if (model && isHero(charId)) return makeHero(charId, team);
    if (model) {
      var clone = model.clone(true);
      var group = new THREE.Group();
      /* Les ressources du GLB sont partagées entre clones : on les marque
         pour ne jamais les libérer quand un token meurt. */
      clone.traverse(function (child) {
        if (child.isMesh) {
          child.userData.shared = true;
          var mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach(function (mm) { if (mm) mm.userData.shared = true; });
        }
      });
      // compute bbox manually (setFromObject can be unreliable for nested GLB)
      clone.updateMatrixWorld(true);
      var box = new THREE.Box3();
      clone.traverse(function (child) {
        if (child.isMesh && child.geometry) {
          if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
          var cb = child.geometry.boundingBox.clone();
          cb.applyMatrix4(child.matrixWorld);
          box.union(cb);
        }
      });
      var size = box.getSize(new THREE.Vector3());
      var scale = 1.5 / Math.max(size.x, size.y, size.z);
      clone.scale.setScalar(scale);
      clone.updateMatrixWorld(true);
      // recompute bbox after scale
      var box2 = new THREE.Box3();
      clone.traverse(function (child) {
        if (child.isMesh && child.geometry) {
          if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
          var cb2 = child.geometry.boundingBox.clone();
          cb2.applyMatrix4(child.matrixWorld);
          box2.union(cb2);
        }
      });
      var c2 = box2.getCenter(new THREE.Vector3());
      clone.position.x -= c2.x;
      clone.position.z -= c2.z;
      clone.position.y -= box2.min.y;
      /* Enveloppe animée : seuls ses transforms bougent, jamais la géométrie. */
      var body = new THREE.Group();
      body.add(clone);
      group.add(body);
      group.userData.body = body;
      var ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.45, 0.04, 10, 32),
        std(teamColor3d(team), { emissive: teamColor3d(team), emissiveIntensity: 0.8, roughness: 0.3, metalness: 0.5 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.02;
      group.add(ring);
      if (team === "B") group.rotation.y = Math.PI;
      return group;
    }
    var g = new THREE.Group();
    var bodyWrap = new THREE.Group();
    g.add(bodyWrap);
    g.userData.body = bodyWrap;
    var body = std(COL.white, { roughness: 0.34, metalness: 0.06, emissive: 0x2a3a52, emissiveIntensity: 0.25 });
    var teamMat = std(teamColor3d(team), {
      emissive: teamColor3d(team), emissiveIntensity: 0.8, roughness: 0.35, metalness: 0.4
    });

    var b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.215, 0.44, 24), body);
    b.position.y = 0.3;
    b.castShadow = true;
    bodyWrap.add(b);

    var shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.17, 0.14, 24), body);
    shoulder.position.y = 0.59;
    shoulder.castShadow = true;
    bodyWrap.add(shoulder);

    var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.08, 0.14, 20), body);
    neck.position.y = 0.73;
    bodyWrap.add(neck);

    var cap = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.08, 20), teamMat);
    cap.position.y = 0.84;
    cap.castShadow = true;
    bodyWrap.add(cap);

    /* étiquette de l'équipe sur la bouteille */
    var band = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.212, 0.14, 24, 1, true), teamMat);
    band.position.y = 0.26;
    band.material.side = THREE.DoubleSide;
    band.material.transparent = true;
    band.material.opacity = 0.85;
    bodyWrap.add(band);

    /* socle lumineux (reste fixe) */
    var ring = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.022, 8, 30), teamMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.055;
    g.add(ring);

    if (team === "B") g.rotation.y = Math.PI;
    return g;
  }

  /* ---------------- barre de PV flottante (pixel art, fine, arrondie) ---------------- */

  function makeHPBar(player, hp, maxHp) {
    var group = new THREE.Group();
    var pct = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    var col = teamColor3d(player);

    var barLen = 0.9;
    var barH = 0.04;
    var segW = 0.09; // largeur d'un segment "pixel"
    var numSegs = 10;
    var segGap = 0.005;

    // fond (barre sombre arrondie)
    var bg = new THREE.Mesh(
      new THREE.CylinderGeometry(barH / 2, barH / 2, barLen, 8),
      std(0x0a0a14, { roughness: 0.9, metalness: 0.05, transparent: true, opacity: 0.85 })
    );
    bg.rotation.x = Math.PI / 2;
    group.add(bg);

    // remplissage (segments "pixel" le long de Z)
    var filledSegs = Math.round(numSegs * pct);
    var startZ = -barLen / 2 + segW / 2 + segGap;
    for (var i = 0; i < filledSegs; i++) {
      var seg = new THREE.Mesh(
        new THREE.BoxGeometry(barH, barH, segW),
        std(col, { emissive: col, emissiveIntensity: 0.6, roughness: 0.3 })
      );
      seg.position.x = 0;
      seg.position.y = 0;
      seg.position.z = startZ + i * (segW + segGap);
      seg.userData.isFill = true;
      group.add(seg);
    }

    // glow discret
    if (filledSegs > 0) {
      var glow = new THREE.Mesh(
        new THREE.CylinderGeometry(barH / 2 + 0.01, barH / 2 + 0.01, barLen * pct + 0.02, 8),
        std(col, { emissive: col, emissiveIntensity: 1.2, transparent: true, opacity: 0.25, depthWrite: false })
      );
      glow.rotation.x = Math.PI / 2;
      glow.position.z = -barLen / 2 + (barLen * pct) / 2;
      group.add(glow);
    }

    return group;
  }

  function updateHPBar(bar, hp, maxHp) {
    if (!bar) return;
    var pct = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    var col = null;
    // find team color from existing fill segments
    bar.traverse(function (o) {
      if (o.userData && o.userData.isFill) {
        if (!col) col = o.material.color.getHex();
      }
    });
    // remove old fill segments and glow
    var toRemove = [];
    bar.traverse(function (o) {
      if (o.userData && (o.userData.isFill || o.userData.isGlow)) toRemove.push(o);
      if (o.userData && o.userData.isGlow) toRemove.push(o);
    });
    // remove glow meshes (those without isFill but with depthWrite false)
    var allMeshes = [];
    bar.children.forEach(function (c) { allMeshes.push(c); });
    allMeshes.forEach(function (c) {
      if (c.userData && c.userData.isFill) {
        bar.remove(c);
        c.geometry.dispose();
        c.material.dispose();
      }
    });
    // remove glow (meshes with depthWrite false)
    var glowMeshes = [];
    bar.children.forEach(function (c) {
      if (c.material && c.material.depthWrite === false) glowMeshes.push(c);
    });
    glowMeshes.forEach(function (c) {
      bar.remove(c);
      c.geometry.dispose();
      c.material.dispose();
    });

    var barLen = 0.9;
    var barH = 0.04;
    var segW = 0.09;
    var numSegs = 10;
    var segGap = 0.005;
    var filledSegs = Math.round(numSegs * pct);

    // determine color from bar's first fill's stored color or default
    // (color is fixed at creation, so we re-derive from player via bar.userData)
    var player = bar.userData.player || "A";
    col = teamColor3d(player);

    var startX = -barLen / 2 + segW / 2 + segGap;
    for (var i = 0; i < filledSegs; i++) {
      var seg = new THREE.Mesh(
        new THREE.BoxGeometry(barH, barH, segW),
        std(col, { emissive: col, emissiveIntensity: 0.6, roughness: 0.3 })
      );
      seg.position.x = 0;
      seg.position.y = 0;
      seg.position.z = startX + i * (segW + segGap);
      seg.userData.isFill = true;
      bar.add(seg);
    }

    // glow
    if (filledSegs > 0) {
      var glow = new THREE.Mesh(
        new THREE.CylinderGeometry(barH / 2 + 0.01, barH / 2 + 0.01, barLen * pct + 0.02, 8),
        std(col, { emissive: col, emissiveIntensity: 1.2, transparent: true, opacity: 0.25, depthWrite: false })
      );
      glow.rotation.x = Math.PI / 2;
      glow.position.z = -barLen / 2 + (barLen * pct) / 2;
      glow.userData.isGlow = true;
      bar.add(glow);
    }
  }

  function syncTokens() {
    var alive = {};
    var list = (state.tokens || []).filter(function (t) { return t && !t.dead; });

    list.forEach(function (t) {
      alive[t.id] = true;
      var p = cellPos(t.x, t.y);
      var m = tokenMeshes[t.id];

      if (!m) {
        var hasGLB = !!MODEL_MAP[t.charId];
        var g;
        if (hasGLB && !loadedModels[t.charId]) {
          g = new THREE.Group();
          var placeholder = new THREE.Mesh(
            new THREE.SphereGeometry(0.2, 8, 6),
            std(0x888888, { emissive: 0x444444, emissiveIntensity: 0.5, transparent: true, opacity: 0.6 })
          );
          placeholder.position.y = 0.6;
          placeholder.userData.isPlaceholder = true;
          g.add(placeholder);
          g.userData.isPlaceholder = true;
        } else {
          g = makeBottle(t.charId, t.player);
        }
        g.position.set(p.x, 0, p.z);
        g.scale.setScalar(0.01);
        g.userData.spawn = 0;
        gTokens.add(g);

        var ch = charById(t.charId);
        var maxHp = ch ? ch.hp : t.hp;
        var hpBar = makeHPBar(t.player, t.hp, maxHp);
        hpBar.position.set(0, g.userData.actor ? 1.86 : 1.6, 0);
        hpBar.userData.player = t.player;
        g.add(hpBar);

        m = tokenMeshes[t.id] = {
          g: g,
          body: g.userData.body || null,
          actor: g.userData.actor || null,
          player: t.player,
          yaw: homeYaw(p.x, p.z),
          queue: [], act: null, wait: null,
          hpBar: hpBar,
          tx: p.x, tz: p.z,
          hp: t.hp, maxHp: maxHp,
          phase: Math.random() * 6.28,
          dying: false,
          charId: t.charId,
          isPlaceholder: hasGLB && !loadedModels[t.charId],
          walkPhase: Math.random() * 6.28,
          walking: false,
          pathQueue: null,
          anim: { kind: "idle", t: 0, dur: 0, priority: 0 },
          pose: null,
          baseBodyY: 0,
          baseBodyScale: 1,
          stepAcc: 0,
          lastPos: { x: p.x, z: p.z },
          yawOffset: 0,
          hitFlash: 0
        };
        return;
      }

      m.tx = p.x;
      m.tz = p.z;
      if (!m.body && m.g.userData.body) m.body = m.g.userData.body;

      if (m.hp !== t.hp && !waiting(m)) {
        m.hp = t.hp;
        updateHPBar(m.hpBar, t.hp, m.maxHp);
      }
    });

    Object.keys(tokenMeshes).forEach(function (id) {
      var m = tokenMeshes[id];
      if (alive[id] || m.dying) return;
      if (waiting(m) || (m.actor && attacking(m) && !m.lateAt)) {
        /* attendre l'impact (ou la fin de sa propre attaque) avant de tomber */
        if (m.actor && !waiting(m)) m.lateAt = performance.now();
        return;
      }
      if (m.actor && attacking(m) && performance.now() - m.lateAt < 2500) return;
      m.dying = true;
      if (m.hp > 0) { m.hp = 0; updateHPBar(m.hpBar, 0, m.maxHp); }
      if (m.actor) { m.queue.length = 0; m.act = null; m.pathQueue = null; playDefeat(m); }
      m.deathAt = performance.now();
    });
  }

  /* ---------------- surlignage ---------------- */

  function hiSignature() {
    var sel = typeof selectedTokenId !== "undefined" ? selectedTokenId : null;
    var r = (typeof reachable !== "undefined" ? reachable : []).map(function (c) { return c[0] + "," + c[1]; }).join("|");
    var a = (typeof attackCells !== "undefined" ? attackCells : []).map(function (c) { return c[0] + "," + c[1]; }).join("|");
    var ab = (typeof abilityCells !== "undefined" ? abilityCells : []).map(function (c) { return c[0] + "," + c[1]; }).join("|");
    var h = hoverCell ? hoverCell.x + "," + hoverCell.y : "-";
    var ph = state.phase;
    var pl = ph === "placement" ? state.placingPlayer : "";
    return sel + "#" + r + "#" + a + "#" + ab + "#" + h + "#" + ph + pl + "#" + state.turn;
  }

  function rebuildHighlights() {
    if (gHi) {
      world.remove(gHi);
      disposeTree(gHi);
    }
    gHi = new THREE.Group();
    world.add(gHi);

    var planeGeo = new THREE.PlaneGeometry(0.9, 0.9);

    function flat(x, y, color, opacity, yPos) {
      var m = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({
        color: lin(color), toneMapped: false, transparent: true, opacity: opacity, depthWrite: false
      }));
      var p = cellPos(x, y);
      m.rotation.x = -Math.PI / 2;
      m.position.set(p.x, yPos || 0.118, p.z);
      gHi.add(m);
      return m;
    }

    if (state.phase === "placement") {
      for (var y = 0; y < cur.rows; y++) {
        for (var x = 0; x < cur.cols; x++) {
          if (typeof cellPlaceable === "function" && cellPlaceable(x, y)) flat(x, y, COL.place, 0.3);
        }
      }
    } else {
      (typeof reachable !== "undefined" ? reachable : []).forEach(function (c) {
        flat(c[0], c[1], COL.reach, 0.42);
      });
      (typeof attackCells !== "undefined" ? attackCells : []).forEach(function (c) {
        flat(c[0], c[1], COL.attack, 0.5, 0.121);
      });
      (typeof abilityCells !== "undefined" ? abilityCells : []).forEach(function (c) {
        flat(c[0], c[1], COL.attack, 0.55, 0.122);
      });
    }

    /* champion sélectionné */
    var sel = typeof selectedTokenId !== "undefined" ? selectedTokenId : null;
    var tok = sel ? tokenById(sel) : null;
    if (tok && !tok.dead) {
      var p = cellPos(tok.x, tok.y);
      var ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.38, 0.035, 10, 40),
        std(0xffffff, { emissive: COL.wallCap, emissiveIntensity: 2, transparent: true, opacity: 0.95 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(p.x, 0.16, p.z);
      ring.userData.anim = "selring";
      gHi.add(ring);

      var beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.34, 3.2, 20, 1, true),
        new THREE.MeshBasicMaterial({
          color: COL.wallCap, transparent: true, opacity: 0.07,
          side: THREE.DoubleSide, depthWrite: false
        })
      );
      beam.position.set(p.x, 1.7, p.z);
      gHi.add(beam);
    }

    /* case survolée */
    if (hoverCell) {
      var hp = cellPos(hoverCell.x, hoverCell.y);
      var edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(0.96, 0.02, 0.96)),
        new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })
      );
      edges.position.set(hp.x, 0.14, hp.z);
      gHi.add(edges);
    }
  }

  /* ---------------- synchronisation avec l'état du jeu ---------------- */

  /* La case laissée à une élimination n'apparaît qu'au geste du héros. */
  function graveHidden(x, y) {
    var p = cellPos(x, y);
    return Object.keys(tokenMeshes).some(function (id) {
      var m = tokenMeshes[id];
      return m.actor && m.actor.def.legacy && !m.seeded && Math.abs(m.tx - p.x) + Math.abs(m.tz - p.z) < 0.1 && !tokenById(id);
    });
  }

  function computeStaticSig() {
    return [
      state.mapName,
      state.phase,
      state.shrinkStep,
      activeTeams3d().map(function (p) {
        var o = state.objectivePos && state.objectivePos[p];
        return p + ":" + (o ? o.x + "," + o.y : "n");
      }).join(";"),
      (state.walls || []).map(function (w) { return w.x + "," + w.y + "," + w.hp; }).join(";"),
      (state.arkWalls || []).map(function (w) { return w.key + "," + w.hp; }).join(";"),
      (state.guardZones || []).map(function (z) { return z.x + "," + z.y + "," + z.player; }).join(";"),
      (state.specialCells || []).map(function (s) { return s.x + "," + s.y + "," + s.type + (graveHidden(s.x, s.y) ? "?" : ""); }).join(";")
    ].join("|");
  }

  function cameraSide() {
    var t = cam.thetaT % (Math.PI * 2);
    if (t < 0) t += Math.PI * 2;
    var aCenter = 0.85 + Math.PI;
    var bCenter = 0.85;
    function dist(x, c) { var d = Math.abs(x - c); if (d > Math.PI) d = Math.PI * 2 - d; return d; }
    return dist(t, aCenter) < dist(t, bCenter) ? "A" : "B";
  }

  function sync(force) {
    if (!mounted) return;

    var mapChanged = (cur.mapId !== state.mapName);
    var sig = computeStaticSig();
    if (force || sig !== staticSig) {
      staticSig = sig;
      buildStatic();
      hiSig = "";
      if (mapChanged || !cam.camSet) {
        cam.camSet = true;
        cam.rT = Math.max(cur.cols, cur.rows) * 1.16 + 5;
        cam.thetaT = (state.turn === "A" ? 0.85 + Math.PI : 0.85);
        cam.phiT = 0.98;
        cam.targetT.set(0, 0.6, 0);
        cam.topView = false;
        cam.savedPhi = 0.98;
      }
    }

    /* Changement de tour : on passe de l'autre côté du plateau, en conservant
       l'angle et le zoom choisis par le joueur (rotation libre pendant le tour). */
    /* Changement de tour : on passe du côté du joueur actif, en conservant
       l'angle et le zoom choisis par le joueur (rotation libre pendant le tour).
       Si la caméra est déjà du bon côté, on ne bouge pas. */
    var turnChanged = (cam.lastTurn !== null && cam.lastTurn !== state.turn);
    if (!mapChanged && turnChanged && !cam.topView && cameraSide() !== state.turn) {
      cam.thetaT += Math.PI;
    }
    cam.lastTurn = state.turn;

    /* Phase de placement : vue de haut pour que les deux joueurs posent en même
       temps. Passage en phase de jeu : on se place du côté du joueur actif. */
    var phaseChanged = (cam.lastPhase !== state.phase);
    if (state.phase === "placement" && !cam.topView) {
      cam.savedPhi = cam.phi;
      cam.phiT = 0.02;
      cam.rT = Math.max(cur.cols, cur.rows) * 1.3 + 3;
      cam.thetaT = 0;
      cam.topView = true;
      var tvp = el("b3d-topview");
      if (tvp) { tvp.textContent = "◉ Vue 3D"; tvp.classList.add("active"); }
    }
    if (state.phase === "playing" && cam.topView && phaseChanged) {
      cam.topView = false;
      cam.phiT = 0.98;
      cam.rT = Math.max(cur.cols, cur.rows) * 1.16 + 5;
      cam.thetaT = (state.turn === "A" ? 0.85 + Math.PI : 0.85);
      var tvp2 = el("b3d-topview");
      if (tvp2) { tvp2.textContent = "⤓ Vue de haut"; tvp2.classList.remove("active"); }
    }
    cam.lastPhase = state.phase;

    /* Charge les modèles GLB des champions présents sur le plateau. */
    loadAllModels();

    syncTokens();

    var hs = hiSignature();
    if (hs !== hiSig) {
      hiSig = hs;
      rebuildHighlights();
    }

    updateHud();
    updateObjectives();
    updateReserve();
    updateLog();
  }

  /* ---------------- HUD ---------------- */

  function updateHud() {
    var turnEl = el("b3d-turn");
    if (turnEl) {
      var who = "Équipe " + state.turn;
      var extra = state.phase === "placement" ? " · placement" : " · tour " + (state.turnCount || 1);
      if (typeof isQuad === "function" && isQuad() && state.phase === "playing") {
        extra += " · " + (typeof currentActionsLeft === "function" ? currentActionsLeft() : 2) + " action(s)";
      }
      turnEl.textContent = "Tour : " + who + extra;
      turnEl.className = "b3d-turn team-" + String(state.turn || "A").toLowerCase();
    }

    var card = el("b3d-card");
    if (!card) return;

    var sel = typeof selectedTokenId !== "undefined" ? selectedTokenId : null;
    var tok = sel ? tokenById(sel) : null;

    if (!tok) {
      card.innerHTML = '<div class="b3d-empty">' +
        (state.phase === "placement"
          ? (typeof noReserveMode === "function" && noReserveMode()
              ? (typeof isQuad === "function" && isQuad()
                  ? "4 joueurs : cliquez une case dorée pour poser vos 4 champions (pas d'objectif à placer)."
                  : "Rampage : cliquez une case dorée pour poser vos 3 champions (pas d'objectif à placer).")
              : "Placement : cliquez une case dorée pour poser votre objectif puis vos champions.")
          : "Cliquez une bouteille pour sélectionner un champion.") +
        "</div>";
      return;
    }

    var ch = charById(tok.charId) || { name: tok.charId, hp: 1, atk: 0, mouvement: 0, range: 0, role: "" };
    var pct = Math.max(0, Math.min(100, (tok.hp / ch.hp) * 100));
    var badges = [];
    var activatedIds = state.activatedTokenIds || (state.activatedTokenId ? [state.activatedTokenId] : []);
    if (activatedIds.indexOf(tok.id) >= 0) badges.push('<span class="b3d-badge">a agi</span>');
    if (tok.hasAttacked) badges.push('<span class="b3d-badge">a attaqué</span>');
    if (tok.abilityUsed) badges.push('<span class="b3d-badge">capacité utilisée</span>');
    if (tok.dead) badges.push('<span class="b3d-badge b3d-badge-red">éliminé</span>');

    card.innerHTML =
      '<div class="b3d-name">' + ch.name + '<span class="b3d-role">' + (roleLabel(ch.role) || "") + "</span></div>" +
      '<div class="b3d-hpbar"><span style="width:' + pct + '%"></span></div>' +
      '<div class="b3d-hptext">' + tok.hp + " / " + ch.hp + " PV</div>" +
      '<div class="b3d-stats">' +
        "<span>Mvt <b>" + ch.mouvement + "</b></span>" +
        "<span>Atk <b>" + ch.atk + "</b></span>" +
        "<span>Portée <b>" + ch.range + "</b></span>" +
      "</div>" +
      (badges.length ? '<div class="b3d-badges">' + badges.join("") + "</div>" : "");

    if (tok.hp <= 0 || tok.dead) {
      card.innerHTML += '<div class="b3d-empty">Ce champion est éliminé.</div>';
    }
  }

  /* ---------------- HUD secondaire ---------------- */

  function updateObjectives() {
    var el = document.getElementById("b3d-objectives");
    if (!el) return;
    if (typeof noReserveMode === "function" && noReserveMode()) {
      el.textContent = (typeof isQuad === "function" && isQuad())
        ? "4 joueurs · 4c4c4c4 · pas d'objectif"
        : "Rampage · 3c3 · pas d'objectif";
      el.className = "b3d-objectives rampage";
      return;
    }
    var a = (state.objectives && typeof state.objectives.A === "number") ? state.objectives.A : "?";
    var b = (state.objectives && typeof state.objectives.B === "number") ? state.objectives.B : "?";
    el.textContent = "Objectif A : " + a + " PV · B : " + b + " PV";
    el.className = "b3d-objectives";
  }

  function updateReserve() {
    var el = document.getElementById("b3d-reserve");
    if (!el) return;
    if (state.phase !== "playing" || (typeof noReserveMode === "function" && noReserveMode())) {
      el.style.display = "none";
      el.innerHTML = "";
      return;
    }
    el.style.display = "";
    var html = "";
    ["A", "B"].forEach(function (p) {
      var entries = state.reserve[p] || [];
      var alive = state.tokens.filter(function (t) { return t.player === p && !t.dead; }).length;
      var maxField = (state.starters[p] || []).length;
      var canEnter = alive < maxField && (typeof findFreeSpawnCell === "function" ? !!findFreeSpawnCell(p) : false);
      html += '<div class="b3d-reserve-team team-' + p.toLowerCase() + '">';
      html += '<div class="b3d-reserve-title">Réserve ' + p + ' (' + entries.length + ')</div>';
      if (!entries.length) {
        html += '<div class="b3d-reserve-empty">Aucun</div>';
      } else {
        entries.forEach(function (r, idx) {
          var c = (typeof charById === "function") ? charById(r.charId) : null;
          var name = c ? c.name : r.charId;
          html += '<div class="b3d-reserve-row">';
          html += '<span>' + name + " · " + r.hp + " PV</span>";
          if (p === state.turn && canEnter) {
            html += '<button class="b3d-reserve-enter" data-p="' + p + '" data-idx="' + idx + '" title="Poser sur une case libre">▶</button>';
          }
          html += "</div>";
        });
      }
      html += "</div>";
    });
    el.innerHTML = html;

    Array.prototype.forEach.call(el.querySelectorAll(".b3d-reserve-enter"), function (b) {
      b.addEventListener("click", function () {
        var p = b.getAttribute("data-p");
        var idx = parseInt(b.getAttribute("data-idx"), 10);
        var entry = (state.reserve[p] || [])[idx];
        if (entry && typeof fieldFromReserve === "function") {
          fieldFromReserve(p, entry);
        }
        sync(true);
      });
    });
  }

  function updateLog() {
    var el = document.getElementById("b3d-log");
    if (!el) return;
    var msgs = (state.log || []).slice(-3).reverse();
    el.innerHTML = msgs.map(function (l) {
      return '<div class="b3d-log-line">' + ((l && l.msg) || "") + "</div>";
    }).join("");
  }

  /* ---------------- entrées ---------------- */

  function pointerToCell(clientX, clientY) {
    if (!renderer || !camera || !cellPlane) return null;
    var rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    var hit = raycaster.intersectObject(cellPlane, false)[0];
    if (!hit) return null;
    var x = Math.floor(hit.point.x - cur.ox + 0.5);
    var y = Math.floor(hit.point.z - cur.oz + 0.5);
    if (x < 0 || y < 0 || x >= cur.cols || y >= cur.rows) return null;
    return { x: x, y: y };
  }

  function bindInput() {
    var dom = renderer.domElement;
    var drag = null;
    var pointers = {};

    dom.addEventListener("contextmenu", function (e) { e.preventDefault(); });

    dom.addEventListener("pointerdown", function (e) {
      if (cine) { cineSkip(); return; }
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { dom.setPointerCapture(e.pointerId); } catch (err) {}
      drag = {
        x: e.clientX, y: e.clientY,
        sx: e.clientX, sy: e.clientY,
        moved: false,
        pan: e.button === 2 || e.shiftKey,
        t: performance.now()
      };
    });

    dom.addEventListener("pointermove", function (e) {
      if (pointers[e.pointerId]) {
        pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      }

      var ids = Object.keys(pointers);
      if (ids.length === 2) {
        /* pincement : zoom */
        var a = pointers[ids[0]], b = pointers[ids[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y);
        if (drag && drag.pinch) {
          cam.rT = THREE.MathUtils.clamp(cam.rT * (drag.pinch / Math.max(d, 1)), 5, 55);
        }
        if (drag) { drag.pinch = d; drag.moved = true; }
        return;
      }

      if (!drag) {
        var hc = pointerToCell(e.clientX, e.clientY);
        if (!hc || !hoverCell || hc.x !== hoverCell.x || hc.y !== hoverCell.y) {
          hoverCell = hc;
          hiSig = "";
        }
        return;
      }

      var dx = e.clientX - drag.x;
      var dy = e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;

      if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) drag.moved = true;
      if (!drag.moved) return;

      if (drag.pan) {
        var scale = cam.r * 0.0017;
        var right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0);
        var up = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1);
        cam.targetT.addScaledVector(right, -dx * scale).addScaledVector(up, dy * scale);
        cam.targetT.x = THREE.MathUtils.clamp(cam.targetT.x, -cur.cols / 2, cur.cols / 2);
        cam.targetT.z = THREE.MathUtils.clamp(cam.targetT.z, -cur.rows / 2, cur.rows / 2);
        cam.targetT.y = THREE.MathUtils.clamp(cam.targetT.y, 0, 4);
      } else {
        cam.thetaT -= dx * 0.0065;
        cam.phiT = THREE.MathUtils.clamp(cam.phiT - dy * 0.005, 0.2, 1.45);
      }
    });

    function endPointer(e) {
      if (pointers[e.pointerId]) delete pointers[e.pointerId];

      if (drag && !drag.moved && performance.now() - drag.t < 800) {
        var c = pointerToCell(e.clientX, e.clientY);
        if (c) {
          hoverCell = c;
          if (typeof cellClick === "function") {
            try { cellClick(c.x, c.y); } catch (err) { console.error(err); }
          }
          sync(true);
        }
      }
      drag = null;
      try { dom.releasePointerCapture(e.pointerId); } catch (err) {}
    }

    dom.addEventListener("pointerup", endPointer);
    dom.addEventListener("pointercancel", endPointer);

    dom.addEventListener("wheel", function (e) {
      e.preventDefault();
      cam.rT = THREE.MathUtils.clamp(cam.rT * Math.pow(1.0016, e.deltaY), 5, 55);
    }, { passive: false });

    window.addEventListener("resize", resize);
  }

  /* ---------------- boucle de rendu ---------------- */

  function applyCamera() {
    cam.theta += (cam.thetaT - cam.theta) * 0.16;
    cam.phi += (cam.phiT - cam.phi) * 0.16;
    cam.r += (cam.rT - cam.r) * 0.16;
    cam.target.lerp(cam.targetT, 0.16);
    var sph = new THREE.Spherical(cam.r, cam.phi, cam.theta);
    camera.position.setFromSpherical(sph).add(cam.target);
    applyCine();
  }

  function animateDecor(t) {
    gStatic.traverse(function (o) {
      var kind = o.userData && o.userData.anim;
      if (!kind) return;
      if (kind === "flame") {
        var s = 0.85 + Math.sin(t * 7 + o.userData.phase) * 0.2;
        o.scale.set(s, 0.9 + Math.sin(t * 9 + o.userData.phase) * 0.24, s);
        o.position.y = o.userData.baseY + Math.sin(t * 5 + o.userData.phase) * 0.04;
      } else if (kind === "flame2") {
        var s2 = 0.8 + Math.sin(t * 8 + o.userData.phase) * 0.18;
        o.scale.set(s2, 0.85 + Math.sin(t * 10 + o.userData.phase) * 0.2, s2);
        o.position.y = o.userData.baseY + Math.sin(t * 6 + o.userData.phase) * 0.05;
      } else if (kind === "ember") {
        o.position.y = o.userData.baseY + Math.sin(t * 4 + o.userData.phase) * 0.12;
        o.scale.setScalar(0.7 + Math.sin(t * 5 + o.userData.phase) * 0.3);
      } else if (kind === "healcross") {
        o.rotation.y = Math.sin(t * 0.8 + o.userData.phase) * 0.4;
        o.position.y = o.userData.baseY + Math.sin(t * 1.6 + o.userData.phase) * 0.1;
      } else if (kind === "bolt") {
        o.position.y = 0.35 + Math.sin(t * 2.2 + o.userData.phase) * 0.12;
        o.rotation.y = Math.sin(t * 1.2 + o.userData.phase) * 0.15;
        o.scale.setScalar(1 + Math.sin(t * 3 + o.userData.phase) * 0.06);
      } else if (kind === "pulse") {
        o.position.y = o.userData.baseY + Math.sin(t * 2 + o.userData.phase) * 0.03;
        o.scale.setScalar(1 + Math.sin(t * 2.4 + o.userData.phase) * 0.07);
      } else if (kind === "spin") {
        o.rotation.y = t * 0.9;
      } else if (kind === "crystal") {
        o.rotation.y = t * 0.8 + o.userData.phase;
        o.position.y = o.userData.baseY + Math.sin(t * 1.4 + o.userData.phase) * 0.07;
      } else if (kind === "void") {
        o.rotation.z = t * 0.6 + o.userData.phase;
        o.scale.setScalar(1 + Math.sin(t * 1.6 + o.userData.phase) * 0.05);
      }
    });
  }

  /* ---------------- VFX procéduraux ---------------- */

  function fxMat(color, opacity, additive) {
    return new THREE.MeshBasicMaterial({
      color: lin(color),
      toneMapped: false,
      transparent: true,
      opacity: opacity,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: additive === false ? THREE.NormalBlending : THREE.AdditiveBlending
    });
  }

  function addEffect(group, dur, delay, update, onDone) {
    if (!world || !group) return null;
    group.visible = !delay;
    world.add(group);
    var e = { g: group, t: 0, dur: Math.max(0.05, dur), delay: delay || 0, update: update, onDone: onDone };
    effects.push(e);
    return e;
  }

  function removeEffect(e) {
    if (e.g && e.g.parent) e.g.parent.remove(e.g);
    if (e.g) {
      e.g.traverse(function (o) {
        if (o.geometry && !o.isSprite) o.geometry.dispose();
        if (o.material) {
          var ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach(function (mm) { if (mm.map && !mm.map.userData.shared) mm.map.dispose(); mm.dispose(); });
        }
      });
    }
  }

  function updateEffects(dt) {
    for (var i = effects.length - 1; i >= 0; i--) {
      var e = effects[i];
      if (!e) { effects.splice(i, 1); continue; }
      e.t += dt;
      if (e.t < e.delay) { e.g.visible = false; continue; }
      e.g.visible = true;
      var u = (e.t - e.delay) / e.dur;
      if (u >= 1) {
        if (e.onDone) { try { e.onDone(); } catch (err) { console.error(err); } }
        removeEffect(e);
        effects.splice(i, 1);
        continue;
      }
      if (e.update) {
        try { e.update(e, u, dt); } catch (err) {
          console.error(err);
          removeEffect(e);
          effects.splice(i, 1);
        }
      }
    }
  }

  function fxRingPulse(x, y, z, color, maxR, dur, tube, delay) {
    var mat = fxMat(color, 0.85, true);
    var mesh = new THREE.Mesh(new THREE.TorusGeometry(0.16, tube || 0.035, 8, 36), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y || 0.13, z);
    var g = new THREE.Group();
    g.add(mesh);
    addEffect(g, dur, delay || 0, function (e, u) {
      var s = 0.2 + (maxR - 0.2) * easeOutCubic(u);
      mesh.scale.setScalar(s);
      mat.opacity = 0.9 * (1 - u);
    });
  }

  function fxParticles(x, y, z, color, count, spread, up, dur, size, delay) {
    var group = new THREE.Group();
    group.position.set(x, y, z);
    var geo = new THREE.SphereGeometry(size || 0.05, 6, 5);
    var mat = fxMat(color, 0.95, true);
    var parts = [];
    for (var i = 0; i < count; i++) {
      var mesh = new THREE.Mesh(geo, mat);
      var a = Math.random() * Math.PI * 2;
      var r = spread * (0.35 + Math.random() * 0.65);
      mesh.userData.v = {
        x: Math.cos(a) * r,
        y: up * (0.4 + Math.random() * 0.8),
        z: Math.sin(a) * r
      };
      mesh.userData.s = 0.6 + Math.random() * 0.8;
      group.add(mesh);
      parts.push(mesh);
    }
    addEffect(group, dur, delay || 0, function (e, u) {
      var tt = u * dur;
      mat.opacity = 0.95 * (1 - u);
      for (var k = 0; k < parts.length; k++) {
        var p = parts[k], v = p.userData.v;
        p.position.set(v.x * tt, v.y * tt - 2.6 * tt * tt, v.z * tt);
        p.scale.setScalar(p.userData.s * (1 - 0.5 * u));
      }
    });
  }

  function fxArcs(x, y, z, color, dur, count) {
    var group = new THREE.Group();
    group.position.set(x, y, z);
    var mats = [];
    for (var i = 0; i < count; i++) {
      var mat = fxMat(color, 0.9, true);
      var mesh = new THREE.Mesh(new THREE.TorusGeometry(0.55 + i * 0.07, 0.018, 6, 40, Math.PI * 1.3), mat);
      mesh.rotation.z = (i * Math.PI * 2) / count;
      group.add(mesh);
      mats.push(mat);
    }
    addEffect(group, dur, 0, function (e, u) {
      group.rotation.y = u * Math.PI * 4;
      var op = Math.sin(u * Math.PI);
      for (var k = 0; k < mats.length; k++) mats[k].opacity = 0.9 * op;
    });
  }

  function fxRain(x, y, z, cfg, dur) {
    var group = new THREE.Group();
    group.position.set(x, 0, z);
    var mat = fxMat(cfg.color, 0.8, true);
    var geo = new THREE.BoxGeometry(0.035, 0.3, 0.035);
    var drops = [];
    for (var i = 0; i < 26; i++) {
      var m = new THREE.Mesh(geo, mat);
      var a = Math.random() * Math.PI * 2;
      var r = Math.random() * 2.1;
      m.position.set(Math.cos(a) * r, y + Math.random() * 1.5, Math.sin(a) * r);
      group.add(m);
      drops.push(m);
    }
    addEffect(group, dur, 0, function (e, u, dt) {
      mat.opacity = 0.85 * Math.sin(u * Math.PI);
      for (var k = 0; k < drops.length; k++) {
        var d = drops[k];
        d.position.y -= dt * 3.2;
        if (d.position.y < 0.05) d.position.y = y + Math.random() * 0.8;
      }
    });
  }

  function fxGhosts(m, cfg) {
    var group = new THREE.Group();
    group.position.copy(m.g.position);
    var mat = fxMat(cfg.accent, 0.0, true);
    var subs = [];
    for (var i = 0; i < 3; i++) {
      var sub = new THREE.Group();
      var bodyM = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.23, 0.68, 10), mat);
      bodyM.position.y = 0.55;
      sub.add(bodyM);
      var headM = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mat);
      headM.position.y = 1.0;
      sub.add(headM);
      var ang = (i / 3) * Math.PI * 2;
      sub.position.set(Math.cos(ang) * 0.55, 0, Math.sin(ang) * 0.55);
      group.add(sub);
      subs.push(sub);
    }
    addEffect(group, cfg.spc, 0, function (e, u) {
      mat.opacity = Math.sin(u * Math.PI) * 0.45;
      group.rotation.y = u * Math.PI * 1.5;
      for (var k = 0; k < subs.length; k++) {
        subs[k].position.y = Math.sin(u * Math.PI * 2 + k) * 0.06;
      }
    });
  }

  function fxFloatRings(x, z, cfg) {
    for (var i = 0; i < 3; i++) {
      (function (idx) {
        var mat = fxMat(cfg.accent, 0.8, true);
        var mesh = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.02, 6, 40), mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(x, 0.2, z);
        var g = new THREE.Group();
        g.add(mesh);
        addEffect(g, cfg.spc * 0.8, 0.12 * idx, function (e, u) {
          mesh.position.y = 0.2 + u * 1.4;
          mesh.scale.setScalar(1 - u * 0.4);
          mat.opacity = 0.8 * (1 - u);
        });
      })(i);
    }
  }

  function fxAquaDome(x, z, cfg) {
    var mat = fxMat(cfg.color, 0.18, false);
    var dome = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat);
    dome.position.set(x, 0.05, z);
    var g = new THREE.Group();
    g.add(dome);
    addEffect(g, cfg.spc * 0.9, 0, function (e, u) {
      dome.scale.setScalar(0.6 + u * 0.7);
      dome.rotation.y = u * 1.2;
      mat.opacity = 0.22 * (1 - u);
    });
    fxParticles(x, 0.4, z, cfg.accent, 10, 0.5, 1.2, cfg.spc * 0.8, 0.05);
  }

  function fxMechAura(x, z, cfg) {
    var mat = fxMat(cfg.color, 0.35, true);
    var cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.5, 16, 1, true), mat);
    cyl.position.set(x, 0.8, z);
    var g = new THREE.Group();
    g.add(cyl);
    addEffect(g, cfg.spc * 0.85, 0, function (e, u) {
      var s = 1 + Math.sin(u * Math.PI * 3) * 0.06;
      cyl.scale.set(s, 1, s);
      cyl.rotation.y = u * 2.4;
      mat.opacity = 0.35 * Math.sin(u * Math.PI);
    });
    fxRingPulse(x, 0.13, z, cfg.color, 1.6, cfg.spc * 0.8, 0.03);
  }

  function fxHealCrosses(x, z, cfg) {
    for (var i = 0; i < 3; i++) {
      (function (idx) {
        var mat = fxMat(cfg.color, 0.9, true);
        var g = new THREE.Group();
        g.position.set(x + Math.cos(idx * 2.1) * 0.5, 0.2, z + Math.sin(idx * 2.1) * 0.5);
        var a = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.06), mat);
        g.add(a);
        var b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.06), mat);
        g.add(b);
        addEffect(g, cfg.spc * 0.8, 0.15 * idx, function (e, u) {
          g.position.y = 0.2 + u * 1.5;
          g.rotation.y = u * 1.6;
          mat.opacity = 0.9 * (1 - u);
        });
      })(i);
    }
  }

  function fxLeafSpiral(x, z, cfg) {
    var mat = fxMat(cfg.color, 0.9, true);
    var geo = new THREE.PlaneGeometry(0.16, 0.28);
    var group = new THREE.Group();
    group.position.set(x, 0, z);
    var leaves = [];
    for (var i = 0; i < 9; i++) {
      var m = new THREE.Mesh(geo, mat);
      m.userData.a = (i / 9) * Math.PI * 2;
      m.userData.r = 0.45 + Math.random() * 0.3;
      group.add(m);
      leaves.push(m);
    }
    addEffect(group, cfg.spc, 0, function (e, u) {
      mat.opacity = 0.9 * Math.sin(u * Math.PI);
      group.rotation.y = u * 3.2;
      for (var k = 0; k < leaves.length; k++) {
        var l = leaves[k], a = l.userData.a + u * 2.4, r = l.userData.r;
        l.position.set(Math.cos(a) * r, 0.2 + u * 1.6, Math.sin(a) * r);
        l.rotation.z = u * 4 + k;
        l.rotation.x = u * 2 + k;
      }
    });
  }

  function fxHeavyCharge(x, z, cfg) {
    var mat = fxMat(cfg.accent, 0.9, true);
    var geo = new THREE.DodecahedronGeometry(0.09, 0);
    var group = new THREE.Group();
    group.position.set(x, 0, z);
    var rocks = [];
    for (var i = 0; i < 7; i++) {
      var m = new THREE.Mesh(geo, mat);
      m.userData.a = (i / 7) * Math.PI * 2;
      m.userData.r = 0.55 + Math.random() * 0.25;
      group.add(m);
      rocks.push(m);
    }
    addEffect(group, cfg.spc * 0.9, 0, function (e, u) {
      mat.opacity = 0.9 * Math.sin(u * Math.PI);
      for (var k = 0; k < rocks.length; k++) {
        var r = rocks[k], a = r.userData.a + u * 3, rad = r.userData.r * (1 - u * 0.5);
        r.position.set(Math.cos(a) * rad, 0.25 + u * 1.3 + Math.sin(a * 2) * 0.1, Math.sin(a) * rad);
        r.rotation.set(u * 5 + k, u * 4, u * 3);
      }
    });
    fxRingPulse(x, 0.14, z, cfg.color, 2.0, cfg.spc * 0.85, 0.04);
  }

  function fxIceBurst(x, z, cfg, maxR) {
    var mat = fxMat(cfg.accent, 0.9, true);
    var geo = new THREE.ConeGeometry(0.07, 0.4, 5);
    var group = new THREE.Group();
    group.position.set(x, 0.2, z);
    var shards = [];
    for (var i = 0; i < 8; i++) {
      var m = new THREE.Mesh(geo, mat);
      m.userData.a = (i / 8) * Math.PI * 2;
      group.add(m);
      shards.push(m);
    }
    addEffect(group, cfg.spc * 0.8, 0, function (e, u) {
      mat.opacity = 0.9 * (1 - u * 0.9);
      var rad = (maxR || 1.4) * easeOutCubic(u);
      for (var k = 0; k < shards.length; k++) {
        var s = shards[k], a = s.userData.a;
        s.position.set(Math.cos(a) * rad, u * 0.5, Math.sin(a) * rad);
        s.rotation.set(0, -a, Math.PI / 2);
      }
    });
  }

  function spawnSpecialStart(m, cfg) {
    var x = m.g.position.x, z = m.g.position.z;
    fxRingPulse(x, 0.14, z, cfg.color, 1.5, cfg.spc * 0.75, 0.045);
    fxRingPulse(x, 0.14, z, cfg.accent, 2.2, cfg.spc * 0.9, 0.02);
    fxParticles(x, 0.7, z, cfg.accent, 10, 0.5, 1.3, cfg.spc * 0.8, 0.04);
    switch (cfg.style) {
      case "lazy": fxArcs(x, 1.05, z, 0xffd447, cfg.spc * 0.8, 3); break;
      case "star": fxGhosts(m, cfg); break;
      case "heavy": fxHeavyCharge(x, z, cfg); break;
      case "agile": fxIceBurst(x, z, cfg, 1.6); break;
      case "float": fxFloatRings(x, z, cfg); break;
      case "aquatic": fxAquaDome(x, z, cfg); break;
      case "mech": fxMechAura(x, z, cfg); break;
      case "nurse": fxHealCrosses(x, z, cfg); break;
      case "nature": fxLeafSpiral(x, z, cfg); break;
      case "royal": fxRain(x, 2.4, z, cfg, cfg.spc); break;
      default: break;
    }
  }

  function spawnBurstAt(x, z, cfg, big) {
    fxRingPulse(x, 0.14, z, cfg.accent, big ? 2.2 : 1.3, big ? 0.65 : 0.42, big ? 0.06 : 0.04);
    fxParticles(x, big ? 0.8 : 0.55, z, cfg.accent, big ? 18 : 8, big ? 1.2 : 0.7, big ? 2.2 : 1.4, big ? 0.8 : 0.5, big ? 0.06 : 0.045);
    if (cfg.style === "heavy") fxRingPulse(x, 0.15, z, cfg.color, 2.6, 0.7, 0.05);
    if (cfg.style === "agile") fxIceBurst(x, z, cfg, 1.5);
    if (cfg.style === "nature") fxParticles(x, 1.0, z, cfg.color, 8, 0.8, 1.8, 0.7, 0.05);
    if (cfg.style === "royal") fxParticles(x, 1.4, z, cfg.accent, 10, 0.9, 0.4, 0.9, 0.045);
  }

  function spawnProjectile(m, cfg, tx, ty) {
    if (!world) return;
    var from = new THREE.Vector3(m.g.position.x, 0.72, m.g.position.z);
    var to = new THREE.Vector3(tx, 0.72, ty);
    var group = new THREE.Group();
    var coreMat = fxMat(cfg.accent, 0.95, true);
    var haloMat = fxMat(cfg.color, 0.35, true);
    var core = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), coreMat);
    var halo = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), haloMat);
    group.add(core, halo);
    addEffect(group, 0.47, 0, function (e, u) {
      group.position.lerpVectors(from, to, u);
      group.position.y += Math.sin(u * Math.PI) * 0.32;
      var s = 0.9 + Math.sin(u * Math.PI) * 0.5;
      core.scale.setScalar(s);
      halo.scale.setScalar(1 + Math.sin(u * Math.PI) * 0.8);
      haloMat.opacity = 0.35 * (1 - u * 0.6);
    }, function () {
      spawnBurstAt(to.x, to.z, cfg, false);
    });
  }

  /* ---------------- poses ---------------- */

  function defPose() {
    return { px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1 };
  }

  function localDir(m, wx, wz) {
    var dx = wx - m.g.position.x, dz = wz - m.g.position.z;
    var len = Math.sqrt(dx * dx + dz * dz) || 1;
    dx /= len; dz /= len;
    var gy = m.g.rotation.y, c = Math.cos(gy), s = Math.sin(gy);
    return { x: dx * c + dz * s, z: -dx * s + dz * c };
  }

  function sampleIdle(style, t, phase, cfg) {
    var p = defPose();
    var s1 = Math.sin(t * 1.7 + phase);
    var s2 = Math.sin(t * 1.1 + phase * 1.3);
    p.py = s1 * 0.015;
    p.rx = s2 * 0.008;
    p.rz = s1 * 0.010;
    if (style === "heavy") {
      p.py = Math.abs(Math.sin(t * 1.2 + phase)) * 0.012;
      p.rx = 0.018 + s2 * 0.006;
    } else if (style === "agile") {
      p.py = Math.abs(Math.sin(t * 2.2 + phase)) * 0.012;
      p.rz = s1 * 0.014;
    } else if (style === "lazy") {
      p.rx = 0.025 + s2 * 0.010;
      p.rz = s1 * 0.018;
    } else if (style === "star") {
      p.rz = s1 * 0.028;
      p.ry = s2 * 0.03;
      p.py = s1 * 0.02;
    } else if (style === "float") {
      p.py = 0.075 + s1 * 0.028;
      p.rx = 0.02 + s2 * 0.008;
      p.ry = s2 * 0.04;
    } else if (style === "aquatic") {
      p.py = 0.02 + s1 * 0.018;
      p.rz = s2 * 0.035;
      p.ry = s1 * 0.05;
    } else if (style === "mech") {
      p.py = Math.max(0, s1) * 0.008;
      p.rx = 0.006;
      p.rz = 0;
    } else if (style === "nurse") {
      p.rx = 0.012 + s2 * 0.006;
      p.py = s1 * 0.010;
    } else if (style === "nature") {
      p.rz = s1 * 0.03;
      p.ry = s2 * 0.04;
      p.py = s1 * 0.014;
    } else if (style === "royal") {
      p.py = s1 * 0.012;
      p.rx = 0.014 + s2 * 0.008;
      p.rz = s1 * 0.015;
    }
    return p;
  }

  function sampleWalk(m, cfg, u, dir) {
    var p = defPose();
    var step = Math.abs(Math.sin(u));
    var side = Math.sin(u);
    p.py = step * cfg.bob;
    p.rz = side * 0.042;
    p.rx = 0.015 + step * 0.02;
    p.px = dir.x * cfg.lean;
    p.pz = dir.z * cfg.lean;
    var style = cfg.style;
    if (style === "heavy") {
      p.py = step * cfg.bob;
      p.rx = 0.03 + step * 0.04;
      p.rz = side * 0.065;
    } else if (style === "agile") {
      p.rx = 0.055;
      p.rz = side * 0.05;
      p.pz += dir.z * 0.03;
      p.px += dir.x * 0.02;
    } else if (style === "lazy") {
      p.rx = 0.045;
      p.rz = side * 0.035;
    } else if (style === "star") {
      p.rz = side * 0.06;
      p.ry = Math.sin(u * 0.5) * 0.05;
    } else if (style === "float") {
      p.py = 0.07 + step * 0.03 + Math.sin(u * 0.5) * 0.02;
      p.rx = 0.02;
    } else if (style === "aquatic") {
      p.rz = Math.sin(u * 0.5) * 0.05;
      p.ry = Math.sin(u * 0.5) * 0.06;
      p.py = step * cfg.bob;
    } else if (style === "mech") {
      p.py = Math.max(0, Math.sin(u)) * 0.035;
      p.rx = 0.012;
      p.rz = side * 0.012;
    } else if (style === "nurse") {
      p.rx = 0.02;
      p.rz = side * 0.03;
    } else if (style === "nature") {
      p.rz = Math.sin(u * 0.5 + 0.5) * 0.05;
      p.rx = 0.025;
    } else if (style === "royal") {
      p.rz = side * 0.025;
      p.rx = 0.02;
    }
    return p;
  }

  function sampleAttack(m, cfg, u) {
    var p = defPose();
    var d = m.attackDir || { x: 0, z: 1 };
    var punch = 0, wind = 0;
    if (u < 0.34) {
      wind = easeInOutSine(u / 0.34);
    } else if (u < 0.58) {
      var a2 = easeOutCubic((u - 0.34) / 0.24);
      wind = 1 - a2;
      punch = a2;
    } else {
      var a3 = easeInOutSine((u - 0.58) / 0.42);
      punch = 1 - a3;
    }
    var amp = cfg.style === "heavy" ? 0.30 : cfg.style === "agile" ? 0.24 : 0.20;
    p.px = d.x * amp * (punch - wind * 0.35);
    p.pz = d.z * amp * (punch - wind * 0.35);
    p.rx = -0.18 * wind + 0.30 * punch;
    p.rz = d.x * 0.25 * punch - d.x * 0.12 * wind;
    var style = cfg.style;
    if (style === "heavy") {
      p.rx *= 1.5;
      p.py = -0.05 * punch + 0.02 * wind;
    } else if (style === "lazy") {
      p.rz += 0.15 * punch;
      p.rx *= 0.6;
    } else if (style === "star") {
      p.ry = Math.sin(u * Math.PI) * 0.25;
    } else if (style === "agile") {
      p.py = 0.10 * Math.sin(Math.min(1, punch * 1.2) * Math.PI);
    } else if (style === "float") {
      p.py = 0.06 + 0.06 * punch;
      p.rx *= 0.7;
    } else if (style === "aquatic") {
      p.rz += Math.sin(u * Math.PI * 2) * 0.08;
    } else if (style === "mech") {
      p.rx *= 0.8;
      p.rz *= 0.4;
      p.py = 0;
    } else if (style === "nurse") {
      p.rz = -d.x * 0.18 * punch;
    } else if (style === "nature") {
      p.rz += Math.sin(u * Math.PI * 3) * 0.06;
    } else if (style === "royal") {
      p.rx *= 0.8;
      p.ry = -Math.sin(u * Math.PI) * 0.12;
    }
    return p;
  }

  function sampleSpecial(m, cfg, u, t) {
    var p = defPose();
    var charge = 0, burst = 0;
    if (u < 0.35) {
      charge = easeInOutSine(u / 0.35);
    } else if (u < 0.72) {
      burst = easeOutCubic((u - 0.35) / 0.37);
      charge = 1 - burst;
    } else {
      burst = 1 - easeInOutSine((u - 0.72) / 0.28);
    }
    p.py = 0.04 * charge + 0.10 * burst;
    p.rx = -0.12 * charge + 0.10 * burst;
    p.rz = Math.sin(t * 3.2) * 0.02 * burst;
    var pulse = 1 + 0.055 * Math.sin(u * Math.PI * 6) * burst;
    p.sx = pulse;
    p.sz = pulse;
    p.sy = 1 + 0.04 * charge;
    var style = cfg.style;
    if (style === "heavy") {
      p.py = -0.03 * charge + 0.06 * burst;
      p.rx = -0.06 * charge + 0.20 * burst;
      p.sx = 1 + 0.06 * charge;
      p.sz = 1 + 0.06 * charge;
    } else if (style === "agile") {
      p.py = 0.12 * burst;
      p.rx = 0.10 * burst;
    } else if (style === "float") {
      p.py = 0.12 + 0.22 * burst;
      p.rx = -0.08 * charge;
      p.ry = Math.sin(t * 1.4) * 0.10 * burst;
    } else if (style === "aquatic") {
      p.py = 0.02 + 0.08 * burst;
      p.rz = Math.sin(t * 2.2) * 0.07 * burst;
      p.ry = Math.sin(t * 1.1) * 0.12 * burst;
    } else if (style === "mech") {
      p.rx = 0;
      p.rz = 0;
      p.py = 0.02 * burst;
      p.sx = pulse;
      p.sz = pulse;
    } else if (style === "star") {
      p.ry = u * Math.PI * 0.6;
      p.rz = Math.sin(t * 2) * 0.03 * burst;
    } else if (style === "lazy") {
      p.rx = -0.05 * charge;
      p.rz = 0.18 * burst;
    } else if (style === "nurse") {
      p.rx = 0.08 * burst;
      p.rz = Math.sin(t * 4) * 0.015 * burst;
    } else if (style === "nature") {
      p.rz = Math.sin(t * 2.6) * 0.05 * burst;
      p.ry = Math.sin(t * 1.8) * 0.08 * burst;
    } else if (style === "royal") {
      p.rx = -0.10 * charge + 0.04 * burst;
      p.ry = Math.sin(t * 0.9) * 0.06 * burst;
    }
    return p;
  }

  /* ---------------- événements d'animation ---------------- */

  function startAnim(m, kind, dur, priority) {
    if (!m) return;
    if (m.anim && m.anim.priority > priority && m.anim.kind !== "idle") return;
    m.anim = { kind: kind, t: 0, dur: Math.max(0.1, dur), priority: priority };
  }

  function handleAnimEvent(d) {
    var m = tokenMeshes[d.id];
    if (!m) return;
    if (d.kind === "hit") {
      /* La règle a déjà tranché ; on attend seulement que le coup porte à l'écran. */
      if (waiting(m)) { m.wait.then.push(function () { reactHit(m, d); }); return; }
      reactHit(m, d);
      return;
    }
    if (d.kind === "guarded") {
      /* coup amorti par Pacif : on attend qu'il porte, comme la réaction */
      var ally = tokenById(d.id);
      if (!ally) return;
      var ws = state.tokens.filter(function (z) { return z.charId === "xixz" && !z.dead && z.player === ally.player && Math.max(Math.abs(z.x - ally.x), Math.abs(z.y - ally.y)) <= 1; }).map(function (z) { return z.id; });
      var show = function () { fxGuard(m, ws); };
      if (waiting(m)) m.wait.then.unshift(show); else show();
      return;
    }
    if (d.kind === "heal") {
      m.healedAt = performance.now();
      /* soin lancé (A.D.) : l'effet attend que le sérum arrive */
      if (waiting(m) && !d.late) {
        m.wait.healed = d.amount || 1;
        m.wait.then.push(function () { handleAnimEvent(Object.assign({}, d, { late: true })); });
        return;
      }
    }
    if (m.actor && heroEvent(m, d)) return;
    /* Périmètre : seuls les champions dotés d'un modèle 3D sont animés.
       Les autres restent des bouteilles inchangées. */
    if (!MODEL_MAP[m.charId]) return;
    var cfg = animCfg(d.charId || m.charId);
    if (d.kind === "move") {
      var pts = [];
      (d.path || []).forEach(function (c) {
        if (!c || c.length < 2) return;
        var p = cellPos(c[0], c[1]);
        pts.push({ x: p.x, z: p.z });
      });
      if (pts.length > 1) {
        m.pathQueue = pts;
        m.walking = true;
      }
    } else if (d.kind === "attack") {
      if (d.tx === undefined || d.ty === undefined) return;
      startAnim(m, "attack", cfg.atk, 3);
      var tp = cellPos(d.tx, d.ty);
      m.attackDir = localDir(m, tp.x, tp.z);
      spawnProjectile(m, cfg, tp.x, tp.z);
    } else if (d.kind === "special") {
      if (d.phase === "release") {
        var rx = m.g.position.x, rz = m.g.position.z;
        if (d.tx !== undefined && d.ty !== undefined) {
          var rp = cellPos(d.tx, d.ty);
          rx = rp.x; rz = rp.z;
        }
        spawnBurstAt(rx, rz, cfg, true);
        m.pulse = 1;
      } else {
        startAnim(m, "special", cfg.spc, 4);
        spawnSpecialStart(m, cfg);
      }
    } else if (d.kind === "heal") {
      if (effects.length < 34) {
        fxParticles(m.g.position.x, 0.7, m.g.position.z, 0x66ffa8, 8, 0.5, 1.6, 0.65, 0.045);
        fxRingPulse(m.g.position.x, 0.14, m.g.position.z, 0x66ffa8, 1.0, 0.5, 0.03);
      }
    }
  }

  /* ==================================================================
     Héros animés : file d'actions visuelles, chorégraphies, cinématiques.
     Rien ici ne retarde ni ne modifie une règle : le moteur a déjà résolu
     l'action, la 3D la rejoue simplement dans l'ordre.
     ================================================================== */

  var hitStop = 0, shakeAmp = 0, cine = null, softTexture = null, crackTexture = null;
  var calmMotion = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

  function waiting(m) {
    if (!m.wait) return false;
    if (m.wait.done || performance.now() - m.wait.at > 5000) { resolveWait(m.wait); m.wait = null; return false; }
    return true;
  }
  function attacking(m) {
    return !!(m.act && m.act.wait) || m.queue.some(function (q) { return !!q.wait; });
  }
  function resolveWait(w) {
    w.done = true;
    w.then.splice(0).forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
  }

  /* Chute : certains héros y jouent leur capacité (case laissée par KOGA). */
  function playDefeat(m) {
    var def = m.actor.def, ch = null;
    if (def.legacy) {
      var c = (state.specialCells || []).filter(function (s) { var p = cellPos(s.x, s.y); return Math.abs(p.x - m.tx) + Math.abs(p.z - m.tz) < 0.1; }).pop();
      ch = def.legacy(KIT, m, c ? c.type : null);
      if (c && ch.cine && !cine) startCine(m, { x: m.tx, z: m.tz }, ch.cine, ch.cine.dur);
    }
    if (def.defeat) ch = def.defeat(KIT, m);
    m.actor.play("defeat", { onMark: function (k) { if (ch && ch.marks[k]) ch.marks[k](); } });
  }

  function yawTo(m, x, z) { return Math.atan2(x - m.g.position.x, z - m.g.position.z); }

  /* Coins arrondis : le héros prend le virage au lieu de pivoter sur place. */
  function roundPath(pts) {
    var out = [pts[0]], R = 0.3;
    for (var i = 1; i < pts.length - 1; i++) {
      var a = pts[i - 1], b = pts[i], c = pts[i + 1];
      var ux = Math.sign(b.x - a.x), uz = Math.sign(b.z - a.z), vx = Math.sign(c.x - b.x), vz = Math.sign(c.z - b.z);
      if (ux === vx && uz === vz) { out.push(b); continue; }
      for (var k = 0; k <= 4; k++) {
        var u = k / 4, p = (1 - u) * (1 - u) * R, q = u * u * R;
        out.push({ x: b.x - ux * p + vx * q, z: b.z - uz * p + vz * q });
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  function heroEvent(m, d) {
    if (d.kind === "move") {
      var pts = (d.path || []).map(function (c) { return cellPos(c[0], c[1]); });
      if (pts.length > 1) m.queue.push({ kind: "move", pts: roundPath(pts), cells: pts.length - 1 });
      return true;
    }
    var tok = tokenById(d.id);
    if (d.kind === "attack") {
      if (d.tx === undefined) return true;
      m.queue.push(aimed(m, { kind: "attack", tok: tok, cells: tok ? Math.max(Math.abs(d.tx - tok.x), Math.abs(d.ty - tok.y)) : 1 }, d));
      return true;
    }
    if (d.kind === "special") {
      /* capacité ciblée : préparation au clic, cinématique au choix de la cible */
      if (m.actor.def.aimed) {
        if (d.phase === "release" && d.tx !== undefined) {
          var sp = aimed(m, { kind: "special" }, d);
          /* cible déplacée (CAZOU) : elle reste sur place jusqu'à être emportée */
          if (m.actor.def.carries && sp.target) { var o = sp.target.g.position; sp.from = { x: o.x, z: o.z }; sp.target.carry = { x: o.x, y: 0, z: o.z, sway: 0, wait: sp.wait }; sp.target.tx = sp.x; sp.target.tz = sp.z; }
          m.queue.push(sp);
        }
        else m.queue.push({ kind: "charge" });
        return true;
      }
      if (d.phase !== "release") { m.queue.push({ kind: "special", x: m.g.position.x, z: m.g.position.z }); return true; }
      /* riposte : part une fois le coup encaissé ; l'attaquant attend le rayon */
      if (m.actor.def.reflect && d.tx !== undefined) {
        var back = aimed(m, { kind: "reflect" }, d);
        m.riposte = true;
        var go = function () {
          if (m.act && m.act.kind === "hit") m.act = null;
          m.queue = m.queue.filter(function (q) { return q.kind !== "hit"; });
          back.wait.at = performance.now();
          m.queue.unshift(back);
        };
        if (waiting(m)) m.wait.then.push(go); else go();
        return true;
      }
    }
    /* vol de vie : le soin se voit au retour, pas avant le coup */
    if (d.kind === "heal" && m.actor.def.drain && attacking(m) && !m.wait) {
      m.wait = m.drain = { done: false, at: performance.now(), then: [function () {
        fxParticles(m.g.position.x, 0.8, m.g.position.z, 0x66ffa8, 10, 0.5, 1.6, 0.6, 0.05);
        fxRingPulse(m.g.position.x, 0.14, m.g.position.z, 0x66ffa8, 1.0, 0.5, 0.03);
      }] };
      return true;
    }
    return false;   // soins et libérations : effets génériques
  }

  /* Action visant une case : la cible retient sa réaction jusqu'à l'impact. */
  function aimed(m, a, d) {
    var tp = cellPos(d.tx, d.ty);
    var target = (state.tokens || []).find(function (t) { return !t.dead && t.x === d.tx && t.y === d.ty; });
    var tm = target && tokenMeshes[target.id];
    a.x = tp.x; a.z = tp.z; a.target = tm;
    a.wait = { done: false, at: performance.now(), then: [] };
    if (tm) { if (tm.wait) resolveWait(tm.wait); tm.wait = a.wait; }
    return a;
  }

  /* carapace encore en place (ABYSS) : le héros encaisse sans broncher */
  function hitClip(m) { return m.armor && m.actor.clips.block ? "block" : "hit"; }

  function reactHit(m, d) {
    var x = m.g.position.x, z = m.g.position.z, big = (d.dmg || 0) >= 6;
    m.hitFlash = 1;
    var src = m.hitFrom || null;
    m.hitFrom = null;
    if (effects.length < 60) fxParticles(x, 0.8, z, 0xffb35b, big ? 14 : 8, 0.9, 1.5, 0.45, 0.045);
    if (m.actor) {
      m.actor.u.uFlash.value = 0.75;
      if (m.dying) return;
      if (m.act || m.queue.length) { m.queue.push({ kind: "hit" }); return; }
      if (src) m.yaw = yawTo(m, src.x, src.z);
      m.actor.play(hitClip(m), { fade: 0.04, restart: true });
      m.act = { kind: "hit" };
    } else if (src) {
      var dx = x - src.x, dz = z - src.z, l = Math.hypot(dx, dz) || 1;
      m.knock = { x: dx / l, z: dz / l, v: 1, f: big ? 0.34 : 0.2 };
    }
  }

  function startAct(m, a) {
    m.act = a;
    var px = m.g.position.x, pz = m.g.position.z, A = m.actor;
    if (a.kind === "move") {
      m.pathQueue = a.pts.slice(1);
      a.len = 0; a.done = 0;
      for (var i = 1; i < a.pts.length; i++) a.len += Math.hypot(a.pts[i].x - a.pts[i - 1].x, a.pts[i].z - a.pts[i - 1].z);
      a.gait = a.cells >= A.def.runFrom ? "run" : "walk";
      A.play(a.gait, { fade: 0.14 });
    } else if (a.kind === "charge") {
      m.charging = true;
      m.act = null;
    } else if (a.kind === "attack" || a.kind === "special" || a.kind === "reflect" || a.kind === "guard") {
      m.charging = false;
      a.px = px; a.pz = pz;
      var dist = Math.hypot(a.x - px, a.z - pz);
      a.dist = dist;
      a.dx = dist ? (a.x - px) / dist : 0; a.dz = dist ? (a.z - pz) / dist : 0;
      if (dist > 0.01) m.yaw = yawTo(m, a.x, a.z);
      /* chorégraphie écrite par le héros : { clip, lunge, marks, cine } */
      var ch = A.def[a.kind](KIT, m, a);
      a.lunge = Math.max(0, ch.lunge || 0);
      if (ch.cine) startCine(m, a, ch.cine, A.clips[ch.clip].dur);
      A.play(ch.clip, { fade: ch.fade || 0.09, onMark: function (k) { if (ch.marks[k]) ch.marks[k](); } });
    } else if (a.kind === "hit") {
      A.play(a.clip || hitClip(m), { fade: 0.05, restart: true });
    }
  }

  /* Le coup porte : PV, réaction et chute de la cible deviennent visibles. */
  function land(a) {
    if (a.wait.done) return;
    if (a.target && !a.gentle) { a.target.hitFrom = { x: a.px, z: a.pz }; }
    resolveWait(a.wait);
    if (a.target) a.target.wait = null;
    lastSync = 0;
  }

  function animateHero(m, id, dt, now) {
    var A = m.actor, g = m.g, a = m.act, dist = 0, i;

    var spawn = g.userData.spawn || 0;
    if (spawn < 1) {
      spawn = g.userData.spawn = Math.min(1, spawn + dt * 3);
      g.scale.setScalar(Math.max(0.01, easeOutBack(spawn)));
    }

    if (m.dying) {
      if (A.done && !m.fadeAt) m.fadeAt = now;
      A.update(dt, 0);
      if (m.hpBar) m.hpBar.visible = false;
      if (m.prop) m.prop.visible = false;
      A.u.uFlash.value = Math.max(0, A.u.uFlash.value - dt * 4);
      A.u.uHeat.value = decayTo(A.u.uHeat.value, m.lastGlow || 0, 6, dt);
      A.glows.forEach(function (s) { s.visible = false; });
      if (m.fadeAt && now - m.fadeAt > 450) g.position.y -= dt * (m.sink || 0.55);
      if (m.fadeAt && now - m.fadeAt > 1300) {
        gTokens.remove(g);
        disposeToken(g);
        delete tokenMeshes[id];
      }
      return;
    }

    if (!a && m.queue.length) { startAct(m, m.queue.shift()); a = m.act; }

    if (a && a.kind === "move") {
      /* départ et arrivée en douceur ; on presse le pas si une action attend */
      var ramp = 0.45 + 0.55 * clamp01(Math.min(a.done + 0.05, a.len - a.done) / 0.4);
      var rem = A.def.speed[a.gait] * ramp * (m.queue.length ? 1.5 : 1) * dt;
      while (rem > 0 && m.pathQueue.length) {
        var tg = m.pathQueue[0], dx = tg.x - g.position.x, dz = tg.z - g.position.z, L = Math.hypot(dx, dz);
        if (L > 1e-4) m.yaw = Math.atan2(dx, dz);
        var s = Math.min(L, rem);
        if (L > 1e-4) { g.position.x += dx / L * s; g.position.z += dz / L * s; }
        dist += s; rem -= s;
        if (s >= L - 1e-6) m.pathQueue.shift(); else break;
      }
      a.done += dist;
      m.stepAcc += dist;
      var half = A.def.stride[a.gait] / 2;
      if (m.stepAcc > half) { m.stepAcc -= half; if (A.def.glide) fxWisp(g.position.x, 0.25, g.position.z, 3); else fxDust(g.position.x, g.position.z, a.gait === "run" ? 3 : 2, 0.18); }
      if (!m.pathQueue.length) { m.pathQueue = null; m.act = a = null; m.stepAcc = 0; }
    } else if (!a) {
      /* hors événement (annulation, permutation, mise à jour réseau) */
      var ox = m.tx - g.position.x, oz = m.tz - g.position.z, od = Math.hypot(ox, oz);
      if (od > 0.002 && !m.carry) {
        var st = Math.min(1, dt * 7);
        g.position.x += ox * st; g.position.z += oz * st;
        dist = od * st;
        if (od > 0.12) m.yaw = Math.atan2(ox, oz);
      }
    }

    /* choix de l'animation de fond (un héros éliminé ne fête pas la victoire) */
    var tok0 = tokenById(id);
    if (!a) {
      if (state.winner && state.winner === m.player && tok0) A.play("victory", { fade: 0.3 });
      else {
        if (m.charging && !(typeof pendingAbility !== "undefined" && pendingAbility && pendingAbility.tokenId === id)) m.charging = false;
        A.play(dist > 0.012 ? "walk" : m.charging && A.clips.cast ? "cast" : "idle", { fade: 0.22 });
      }
    }
    A.update(m.iced && !a ? 0 : dt, dist);      // gelé : l'animation se fige
    if (a && a.kind !== "move" && A.done) { if (a.wait) land(a); KIT.absorb(m); m.act = null; }

    /* orientation : toujours par le plus court chemin */
    var pv = m.body, dy = m.yaw - pv.rotation.y;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    if (!m.faced) { pv.rotation.y = m.yaw; m.faced = true; }
    else pv.rotation.y += dy * Math.min(1, dt * (a && a.wait ? 20 : 11));

    if (a && a.lunge) pv.position.set(a.dx * a.lunge * A.rootF, 0, a.dz * a.lunge * A.rootF);
    else pv.position.multiplyScalar(Math.max(0, 1 - dt * 14));
    pv.position.y = 0.1;
    g.position.y = 0;

    /* aura : chaque héros dit quand elle brille, d'après l'état du jeu */
    var tok = tokenById(id), aura = A.def.aura ? A.def.aura(tok, m, a) : 0;
    A.u.uHeat.value = decayTo(A.u.uHeat.value, aura, 7, dt);
    A.u.uFlash.value = Math.max(0, A.u.uFlash.value - dt * 5);
    m.hitFlash = 0;
    var heat = A.u.uHeat.value;
    for (i = 0; i < 2; i++) {
      var sp = A.glows[i];
      sp.visible = heat > 0.03;
      sp.material.opacity = Math.min(0.85, heat * 0.8);
      sp.scale.setScalar(0.19 + 0.03 * Math.sin(now * 0.02 + i * 2));
    }
    if (A.def.tick) A.def.tick(KIT, m, a, aura, now);
  }

  /* ---------------- effets propres aux héros ---------------- */

  function shake(v) { if (!calmMotion) shakeAmp = Math.max(shakeAmp, v); }

  function softTex() {
    if (softTexture) return softTexture;
    var c = document.createElement("canvas"); c.width = c.height = 64;
    var x = c.getContext("2d"), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,.65)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    softTexture = new THREE.CanvasTexture(c);
    softTexture.userData = { shared: true };
    return softTexture;
  }

  function crackTex() {
    if (crackTexture) return crackTexture;
    var c = document.createElement("canvas"); c.width = c.height = 256;
    var x = c.getContext("2d"), i, k;
    x.lineCap = "round"; x.lineJoin = "round";
    for (var pass = 0; pass < 2; pass++) {
      var seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      x.strokeStyle = pass ? "#fff0c0" : "#ff6a1c";
      for (i = 0; i < 11; i++) {
        var an = i / 11 * Math.PI * 2 + rnd() * 0.4, px = 128, py = 128, n = 4 + Math.floor(rnd() * 3);
        for (k = 0; k < n; k++) {
          var w = (1 - k / n) * 9 + 1.5, nx = px + Math.cos(an) * 20, ny = py + Math.sin(an) * 20;
          an += (rnd() - 0.5) * 1.1;
          x.lineWidth = pass ? w * 0.35 : w;
          x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke();
          px = nx; py = ny;
        }
      }
    }
    crackTexture = new THREE.CanvasTexture(c);
    crackTexture.userData = { shared: true };
    return crackTexture;
  }

  function spriteCloud(list, dur, step) {
    var grp = new THREE.Group();
    list.forEach(function (p) { grp.add(p.s); });
    addEffect(grp, dur, 0, function (e, u, dt) { list.forEach(function (p) { step(p, u, dt); }); });
  }
  function soft(color, additive, size) {
    var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(), color: lin(color), toneMapped: false, transparent: true, opacity: 0, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    s.scale.setScalar(size);
    return s;
  }

  function fxDust(x, z, n, spread) {
    if (effects.length > 60) return;
    var l = [];
    for (var i = 0; i < n; i++) {
      var an = Math.random() * 6.28, s = soft(0xd8cbb8, false, 0.16);
      s.position.set(x + Math.cos(an) * 0.12, 0.16, z + Math.sin(an) * 0.12);
      l.push({ s: s, vx: Math.cos(an) * spread * 1.6, vz: Math.sin(an) * spread * 1.6, k: 0.8 + Math.random() * 0.6 });
    }
    spriteCloud(l, 0.55, function (p, u, dt) {
      p.s.position.x += p.vx * dt * (1 - u); p.s.position.z += p.vz * dt * (1 - u); p.s.position.y += dt * 0.25;
      p.s.scale.setScalar((0.14 + u * 0.3) * p.k); p.s.material.opacity = 0.5 * (1 - u);
    });
  }

  function fxFlames(m, n, dur) {
    var l = [], x = m.g.position.x + m.body.position.x, z = m.g.position.z + m.body.position.z;
    for (var i = 0; i < n; i++) {
      var an = Math.random() * 6.28, r = 0.12 + Math.random() * 0.3, s = soft(Math.random() < 0.4 ? 0xffc23a : 0xff5a14, true, 0.2);
      s.position.set(x + Math.cos(an) * r, 0.2 + Math.random() * 0.8, z + Math.sin(an) * r);
      l.push({ s: s, an: an, v: 0.8 + Math.random() * 1.3, d: Math.random() * 0.35, k: 0.7 + Math.random() });
    }
    spriteCloud(l, dur, function (p, u, dt) {
      var q = clamp01((u - p.d) / (1 - p.d));
      p.s.position.y += p.v * dt * (q > 0 ? 1 : 0); p.an += dt * 3;
      p.s.position.x += Math.cos(p.an) * dt * 0.25; p.s.position.z += Math.sin(p.an) * dt * 0.25;
      p.s.scale.set(0.16 * p.k * (1 - q * 0.6), 0.3 * p.k * (1 - q * 0.4), 1);
      p.s.material.opacity = q > 0 ? 0.9 * Math.sin(Math.min(1, q * 1.05) * Math.PI) : 0;
    });
  }

  /* Trois lacérations parallèles face à la caméra, dévoilées dans le sens du coup. */
  function fxClaws(x, y, z) {
    var grp = new THREE.Group(), arcs = [], seg = 26, R = 0.62;
    grp.position.set(x, y, z);
    grp.quaternion.copy(camera.quaternion);
    for (var i = 0; i < 3; i++) {
      [[0.085, 0xff7a1e, 0.9], [0.035, 0xfff4d8, 1]].forEach(function (layer) {
        var pos = [], idx = [];
        for (var k = 0; k <= seg; k++) {
          var u = k / seg, a = -1.0 + u * 2.0, w = layer[0] * Math.pow(Math.sin(u * Math.PI), 0.8) * (i === 1 ? 1.15 : 0.85);
          pos.push(Math.sin(a) * (R + w), Math.cos(a) * (R + w) - R, 0, Math.sin(a) * (R - w), Math.cos(a) * (R - w) - R, 0);
          if (k < seg) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
        }
        var geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        geo.setIndex(idx);
        var mesh = new THREE.Mesh(geo, fxMat(layer[1], layer[2], false));
        mesh.material.depthTest = false;
        mesh.renderOrder = 20 + (layer[0] < 0.05 ? 1 : 0);
        mesh.position.y = (i - 1) * 0.2;
        grp.add(mesh);
        arcs.push({ m: mesh, n: idx.length, d: i * 0.07, o: layer[2] });
      });
    }
    grp.rotateZ(-0.7);
    addEffect(grp, 0.42, 0, function (e, u) {
      arcs.forEach(function (a) {
        var q = clamp01((u - a.d) / 0.35);
        a.m.geometry.setDrawRange(0, Math.floor(easeOutCubic(q) * a.n / 6) * 6);
        a.m.material.opacity = a.o * (1 - clamp01((u - 0.5) / 0.5));
      });
      grp.scale.setScalar(1 + u * 0.15);
    });
  }

  /* Boîte à outils offerte aux chorégraphies de heroes3d.js. */
  var KIT = {
    land: land, shake: shake,
    stop: function (s) { hitStop = s; },
    ring: function (x, y, z, c, r, dur, tube, delay) { fxRingPulse(x, y, z, c, r, dur, tube, delay); },
    sparks: function () { fxParticles.apply(null, arguments); },
    dust: function () { fxDust.apply(null, arguments); },
    flames: function () { fxFlames.apply(null, arguments); },
    claws: function () { fxClaws.apply(null, arguments); },
    slam: function () { fxGroundSlam.apply(null, arguments); },
    shard: function () { fxShard.apply(null, arguments); },
    mirrorBurst: function () { fxMirrorBurst.apply(null, arguments); },
    prism: function () { fxPrism.apply(null, arguments); },
    ribbon: function () { fxRibbon.apply(null, arguments); },
    stars: function () { fxStars.apply(null, arguments); },
    absorb: function (m) { if (m.drain) { resolveWait(m.drain); m.drain = null; lastSync = 0; } },
    draining: function (m) { return !!m.drain; },
    reveal: function (m) { m.seeded = true; lastSync = 0; },
    slice: function () { fxSlice.apply(null, arguments); },
    juice: function () { fxJuice.apply(null, arguments); },
    sip: function () { fxSip.apply(null, arguments); },
    fist: function () { fxFist.apply(null, arguments); },
    burst: function () { fxGrave.apply(null, arguments); },
    leaves: function () { fxLeaves.apply(null, arguments); },
    whirl: function () { fxWhirl.apply(null, arguments); },
    ray: function () { fxRay.apply(null, arguments); },
    eye: function () { fxEye.apply(null, arguments); },
    bloom: function () { fxBloom.apply(null, arguments); },
    hold: function () { holdSyringe.apply(null, arguments); },
    dart: function () { fxDart.apply(null, arguments); },
    serum: function () { fxSerum.apply(null, arguments); },
    mend: function () { fxMend.apply(null, arguments); },
    squirt: function () { fxSquirt.apply(null, arguments); },
    face: function (m, x, z) { m.yaw = yawTo(m, x, z); },
    lash: function () { fxLash.apply(null, arguments); },
    puppet: function () { fxPuppet.apply(null, arguments); },
    cut: function () { fxCut.apply(null, arguments); },
    wisp: function () { fxWisp.apply(null, arguments); },
    tide: function () { fxTide.apply(null, arguments); },
    vortex: function () { fxVortex.apply(null, arguments); },
    splash: function () { fxSplash.apply(null, arguments); },
    chord: function () { fxChord.apply(null, arguments); },
    notes: function () { fxNotes.apply(null, arguments); },
    clouds: function () { fxClouds.apply(null, arguments); },
    plate: function () { fxPlate.apply(null, arguments); },
    plateHit: function () { fxPlateHit.apply(null, arguments); },
    iceBurst: function () { fxShatter.apply(null, arguments); },
    spikes: function () { fxSpikes.apply(null, arguments); },
    frostZone: function () { fxFrostZone.apply(null, arguments); },
    snow: function () { fxSnow.apply(null, arguments); },
    busy: function () { return effects.length > 40; },
    handPos: function (m, b) { var v = new THREE.Vector3(); m.actor.bones[b].getWorldPosition(v); return v; }
  };

  /* ---- glace ---- */

  function iceMat(op) {
    return new THREE.MeshStandardMaterial({ color: lin(0x46b4f0), emissive: lin(0x1f8fe0), emissiveIntensity: 0.5, roughness: 0.25, metalness: 0,
      transparent: true, opacity: op, flatShading: true });
  }

  /* Éclat lancé : vitesse constante, donc la durée dépend de la distance. */
  function fxShard(from, x, y, z, onHit) {
    var grp = new THREE.Group(), to = new THREE.Vector3(x, y, z), d = from.distanceTo(to), last = 0;
    var ice = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), iceMat(0.95));
    ice.scale.set(0.75, 0.75, 2.6);
    var core = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), fxMat(0xffffff, 0.95, false));
    core.scale.z = 3;
    grp.add(ice, core);
    var glow = soft(0x39b8ff, true, 0.5); glow.material.opacity = 0.7; grp.add(glow);
    grp.position.copy(from); grp.lookAt(to);
    addEffect(grp, Math.max(0.1, d / 9), 0, function (e, u) {
      grp.position.lerpVectors(from, to, u);
      grp.position.y += Math.sin(u * Math.PI) * 0.08 * d;
      ice.rotation.z = core.rotation.z = u * 14;
      if (u - last > 0.16) { last = u; fxSnow(grp.position.x, grp.position.y, grp.position.z, 2, 0.05, 0.4); }
    }, onHit);
  }

  function fxShatter(x, y, z, n, force, own) {
    var grp = new THREE.Group(), l = [], geo = new THREE.OctahedronGeometry(0.06), mat = own || iceMat(0.9);
    for (var i = 0; i < n; i++) {
      var s = new THREE.Mesh(geo, mat), an = Math.random() * 6.28, v = force * (0.5 + Math.random());
      s.position.set(x, y, z); s.scale.set(0.6 + Math.random() * 0.5, 1 + Math.random() * 1.4, 0.6);
      grp.add(s);
      l.push({ s: s, vx: Math.cos(an) * v, vz: Math.sin(an) * v, vy: 0.6 + Math.random() * 2 * force, w: Math.random() * 14 - 7 });
    }
    addEffect(grp, 0.75, 0, function (e, u, dt) {
      l.forEach(function (p) {
        p.vy -= 7.5 * dt; p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
        if (p.s.position.y < 0.13) { p.s.position.y = 0.13; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; }
        p.s.rotation.x += p.w * dt; p.s.rotation.z += p.w * dt;
      });
      mat.opacity = 0.9 * (1 - easeInCubic(u));
    });
    if (own) return;
    fxRingPulse(x, y, z, 0xbff3ff, 0.75, 0.3, 0.03);
    fxSnow(x, y, z, 6, 0.3, 0.6);
  }

  /* Pointes de glace jaillissant du sol, de la main vers la cible. */
  function fxSpikes(x0, z0, x1, z1) {
    var grp = new THREE.Group(), l = [], mat = iceMat(0.92), geo = new THREE.ConeGeometry(0.09, 0.5, 5);
    geo.translate(0, 0.25, 0);
    for (var i = 0; i < 11; i++) {
      var u = Math.min(1, i / 6), end = i > 5, s = new THREE.Mesh(geo, mat), an = i * 2.4;
      s.position.set(x0 + (x1 - x0) * u + Math.cos(an) * (end ? 0.27 : 0.07), 0.1, z0 + (z1 - z0) * u + Math.sin(an) * (end ? 0.27 : 0.07));
      s.rotation.set(Math.sin(an) * (end ? 0.35 : 0.15), 0, -Math.cos(an) * (end ? 0.35 : 0.15));
      s.castShadow = true; s.scale.setScalar(0.01); grp.add(s);
      l.push({ s: s, d: u * 0.09, h: 0.55 + u * 0.75 + Math.random() * 0.3 });
    }
    addEffect(grp, 0.95, 0, function (e, u) {
      l.forEach(function (p) {
        var q = clamp01((u - p.d) / 0.12), o = clamp01((u - 0.7) / 0.3);
        p.s.scale.set(0.8 + p.h * 0.4, Math.max(0.01, easeOutBack(q) * p.h * (1 - o)), 0.8 + p.h * 0.4);
      });
      mat.opacity = 0.92 * (1 - easeInCubic(u));
    });
    fxSnow(x1, 0.4, z1, 8, 0.4, 0.7);
  }

  function fxSnow(x, y, z, n, spread, dur) {
    var l = [];
    for (var i = 0; i < n; i++) {
      var s = soft(i % 3 ? 0xdff8ff : 0x5cc8ff, i % 3 === 0, 0.1), an = Math.random() * 6.28, r = Math.random() * spread;
      s.position.set(x + Math.cos(an) * r, y + (Math.random() - 0.5) * spread, z + Math.sin(an) * r);
      l.push({ s: s, vx: Math.cos(an) * 0.5, vz: Math.sin(an) * 0.5, k: 0.06 + Math.random() * 0.09, p: Math.random() * 6 });
    }
    spriteCloud(l, dur, function (p, u, dt) {
      p.s.position.x += (p.vx + Math.sin(u * 8 + p.p) * 0.2) * dt; p.s.position.z += p.vz * dt; p.s.position.y -= 0.35 * dt;
      p.s.scale.setScalar(p.k); p.s.material.opacity = 0.95 * (1 - u * u);
    });
  }

  /* Givre gagnant case après case toute la zone de Gel (carré de rayon r). */
  function fxFrostZone(x, z, r, dur) {
    var cells = [], o = new THREE.Object3D();
    for (var i = -r; i <= r; i++) for (var j = -r; j <= r; j++) {
      var cx = x + i, cz = z + j;
      if (Math.abs(cx) <= (cur.cols - 1) / 2 + 0.01 && Math.abs(cz) <= (cur.rows - 1) / 2 + 0.01) cells.push([cx, cz, Math.max(Math.abs(i), Math.abs(j))]);
    }
    var geo = new THREE.PlaneGeometry(0.9, 0.9); geo.rotateX(-Math.PI / 2);
    var inst = new THREE.InstancedMesh(geo, fxMat(0x8fe4ff, 0.6, false), cells.length), grp = new THREE.Group();
    inst.frustumCulled = false; grp.add(inst);
    addEffect(grp, dur, 0, function (e, u) {
      cells.forEach(function (c, k) {
        var s = Math.max(0.001, easeOutBack(clamp01((u * dur - c[2] * 0.09) / 0.2)));
        o.position.set(c[0], 0.126, c[1]); o.scale.set(s, 1, s); o.updateMatrix(); inst.setMatrixAt(k, o.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.material.opacity = 0.6 * (1 - easeInCubic(u));
    });
  }

  /* Prison de glace : présente tant que l'état du jeu dit « gelé ». */
  function syncIce(m, t, dt) {
    var byRapido = t && t.rapidoStunnedBy && t.rapidoStunnedTurn >= state.turnCount - 1;
    var on = !!(t && t.stunned && !byRapido) && !waiting(m) && !m.dying;
    if (on && !m.iced) {
      var g = new THREE.Group(), mat = iceMat(0.62), geo = new THREE.OctahedronGeometry(0.3);
      for (var i = 0; i < 7; i++) {
        var c = new THREE.Mesh(geo, mat), an = i / 6 * 6.28, mid = i === 6;
        c.position.set(mid ? 0 : Math.cos(an) * 0.3, mid ? 0.72 : 0.38 + (i % 2) * 0.12, mid ? 0 : Math.sin(an) * 0.3);
        c.scale.set(mid ? 1.35 : 0.7, mid ? 2.5 : 1.5 + (i % 3) * 0.35, mid ? 1.35 : 0.7);
        c.rotation.set(mid ? 0 : Math.sin(an) * 0.28, an, mid ? 0 : -Math.cos(an) * 0.28);
        g.add(c);
      }
      g.userData.k = 0; m.g.add(g); m.iced = g;
    } else if (!on && m.iced) {
      fxShatter(m.g.position.x, 0.7, m.g.position.z, 16, 1.3);
      m.g.remove(m.iced);
      m.iced.children[0].geometry.dispose(); m.iced.children[0].material.dispose();
      m.iced = null;
    }
    if (m.iced && m.iced.userData.k < 1) {
      m.iced.userData.k = Math.min(1, m.iced.userData.k + dt * 5);
      m.iced.scale.setScalar(Math.max(0.01, easeOutBack(m.iced.userData.k)));
    }
  }

  /* ---- pastèque et or ---- */

  function sliceMesh(r) {
    var g = new THREE.Group();
    [[r, 0.05, 0x2f8f2c], [r * 0.9, 0.056, 0xf2ffd8], [r * 0.82, 0.062, 0xff3b46]].forEach(function (l) {
      var m = new THREE.Mesh(new THREE.CylinderGeometry(l[0], l[0], l[1], 14, 1, false, 0, Math.PI), std(l[2], { roughness: 0.5, side: THREE.DoubleSide }));
      m.rotation.x = Math.PI / 2; m.castShadow = true; g.add(m);
    });
    var seed = new THREE.SphereGeometry(r * 0.07, 5, 4), black = std(0x1a1210, { roughness: 0.6 });
    [[0.35, 0.3], [0.35, -0.3], [0.58, 0], [0.55, 0.62], [0.55, -0.62]].forEach(function (p) {
      [-1, 1].forEach(function (f) { var s = new THREE.Mesh(seed, black); s.position.set(p[0] * r, p[1] * r, f * 0.032); s.scale.set(1, 0.6, 0.5); g.add(s); });
    });
    return g;
  }

  /* Tranche lancée en boomerang : aller, impact, retour dans la main, bouchée. */
  function fxSlice(m, bone, x, y, z, back, bite, onHit) {
    var from = KIT.handPos(m, bone), to = new THREE.Vector3(x, y, z), d = from.distanceTo(to), fly = Math.min(back * 0.45, Math.max(0.1, d / 9)), dur = bite + 0.12;
    var g = sliceMesh(0.17), hit = false, turn = to.clone(), sx = -(z - from.z) / d * 0.35, sz = (x - from.x) / d * 0.35;
    addEffect(g, dur, 0, function (e, u) {
      var t = u * dur, q;
      if (t < fly) { q = t / fly; g.position.lerpVectors(from, to, q); g.position.x += Math.sin(q * Math.PI) * sx; g.position.z += Math.sin(q * Math.PI) * sz; }
      else {
        if (!hit) { hit = true; onHit(); }
        var h = KIT.handPos(m, bone);
        q = clamp01((t - fly) / (back - fly));
        g.position.lerpVectors(turn, h, easeInOutSine(q)); g.position.x -= Math.sin(q * Math.PI) * sx; g.position.z -= Math.sin(q * Math.PI) * sz; g.position.y += Math.sin(q * Math.PI) * 0.25;
      }
      if (t < back) g.rotation.set(Math.PI / 2 - 0.35, 0, t * 26);
      else { g.rotation.set(0, m.body.rotation.y + 0.4, Math.PI); g.position.y += 0.06; }
      g.scale.setScalar(t < bite ? 1 : Math.max(0.01, 1 - (t - bite) / 0.12));
    });
  }

  /* Éclaboussure : gouttes rouges, morceaux d'écorce, pépins. */
  function fxJuice(x, y, z, n, force) {
    var grp = new THREE.Group(), geo = new THREE.SphereGeometry(0.035, 6, 5), l = [];
    [0xff3b46, 0xff6a6f, 0x3fa53a, 0x1a1210].forEach(function (c, k) {
      var mat = std(c, { roughness: 0.4, transparent: true, emissive: c, emissiveIntensity: k < 2 ? 0.35 : 0.1 });
      for (var i = 0; i < n * [0.4, 0.3, 0.15, 0.15][k]; i++) {
        var s = new THREE.Mesh(geo, mat), an = Math.random() * 6.28, v = force * (0.3 + Math.random());
        s.position.set(x, y, z); s.scale.setScalar(k === 3 ? 0.55 : 0.6 + Math.random() * 0.8); grp.add(s);
        l.push({ s: s, vx: Math.cos(an) * v, vz: Math.sin(an) * v, vy: 0.5 + Math.random() * 1.9 * force });
      }
    });
    addEffect(grp, 0.7, 0, function (e, u, dt) {
      l.forEach(function (p) {
        p.vy -= 7 * dt; p.s.position.x += p.vx * dt; p.s.position.z += p.vz * dt; p.s.position.y = Math.max(0.13, p.s.position.y + p.vy * dt);
        p.s.material.opacity = 1 - easeInCubic(u);
      });
    });
  }

  /* Vol de vie : des gouttes reviennent en arc vers le héros. */
  function fxSip(m, x, y, z, dur) {
    var l = [];
    for (var i = 0; i < 9; i++) l.push({ s: soft(i % 3 ? 0x7dff8e : 0xff5a66, i % 3 > 0, 0.13), d: i * 0.05, h: 0.3 + Math.random() * 0.4, o: Math.random() * 0.5 - 0.25 });
    spriteCloud(l, dur, function (p, u) {
      var q = clamp01((u - p.d) / (1 - 0.42)), t = q * q, G = m.g.position;
      p.s.position.set(x + (G.x - x) * t + p.o * Math.sin(q * 3.14), y + (0.95 - y) * t + Math.sin(q * 3.14) * p.h, z + (G.z - z) * t + p.o * Math.sin(q * 3.14));
      p.s.material.opacity = q > 0 && q < 1 ? 0.95 : 0;
    });
  }

  /* Impact du gantelet : éclat doré à branches, face caméra. */
  function fxFist(x, y, z, size) {
    var grp = new THREE.Group();
    grp.position.set(x, y, z); grp.quaternion.copy(camera.quaternion);
    [[1, 0xffb21e], [0.62, 0xfff3c0]].forEach(function (l, k) {
      var s = new THREE.Shape();
      for (var i = 0; i < 16; i++) { var a = i / 16 * 6.2832, r = l[0] * (i % 2 ? 0.36 : (i % 4 ? 0.75 : 1)); s[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); }
      var me = new THREE.Mesh(new THREE.ShapeGeometry(s), fxMat(l[1], 1, false));
      me.material.depthTest = false; me.renderOrder = 20 + k; grp.add(me);
    });
    addEffect(grp, 0.3, 0, function (e, u) {
      grp.scale.setScalar(size * (0.4 + 0.6 * easeOutCubic(clamp01(u * 2.5)))); grp.children.forEach(function (c) { c.material.opacity = 1 - easeInCubic(u); });
    });
    fxRingPulse(x, y, z, 0xffd25a, size * 1.3, 0.3, 0.03);
  }

  /* Naissance de la case laissée par KOGA. */
  function fxGrave(x, z, type) {
    var c = { fire: 0xff6a1c, heal: 0x5dff9b, speed: 0xffd94a, block: 0x9a5cff }[type] || 0xffd25a;
    fxGroundSlam(x, z);
    for (var i = 0; i < 3; i++) fxRingPulse(x, 0.15 + i * 0.12, z, c, 1.7 - i * 0.3, 0.6, 0.04, i * 0.1);
    var geo = new THREE.CylinderGeometry(0.62, 0.4, 1.7, 24, 6, true), P = geo.attributes.position, col = [], cc = lin(c);
    for (var v = 0; v < P.count; v++) { var f = Math.pow(1 - (P.getY(v) / 1.7 + 0.5), 1.8); col.push(cc.r * f, cc.g * f, cc.b * f); }   // s'éteint vers le haut
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    var beam = new THREE.Mesh(geo, fxMat(0xffffff, 0.5, true)), grp = new THREE.Group();
    beam.material.vertexColors = true;
    beam.position.set(x, 0.97, z); grp.add(beam);
    addEffect(grp, 0.9, 0, function (e, u) { beam.scale.set(1 - 0.6 * u, easeOutCubic(clamp01(u * 3)), 1 - 0.6 * u); beam.material.opacity = 0.5 * (1 - u); });
    fxParticles(x, 0.3, z, c, 22, 1.3, 2.6, 0.9, 0.06);
  }

  /* ---- miroirs et étoiles ---- */

  var PRISM = [0xff5fa2, 0xffb347, 0xfff07a, 0x6ee7b7, 0x5cc8ff, 0xb98cff];

  function starShape(r) {
    var s = new THREE.Shape();
    for (var i = 0; i < 10; i++) {
      var a = i / 10 * 6.2832 + 1.5708, q = i % 2 ? r * 0.45 : r;
      s[i ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q);
    }
    return new THREE.ShapeGeometry(s);
  }

  function fxStars(x, y, z, n, force, dur) {
    var grp = new THREE.Group(), geo = starShape(1), l = [];
    for (var i = 0; i < n; i++) {
      var s = new THREE.Mesh(geo, fxMat(i % 3 === 0 ? 0xfff2b8 : PRISM[i % 6], 1, false)), an = Math.random() * 6.28, v = force * (0.4 + Math.random() * 0.8);
      s.position.set(x, y, z); grp.add(s);
      l.push({ s: s, vx: Math.cos(an) * v, vz: Math.sin(an) * v, vy: 0.5 + Math.random() * 1.5 * force, k: 0.035 + Math.random() * 0.055, w: Math.random() * 10 - 5, r: Math.random() * 6 });
    }
    addEffect(grp, dur || 0.7, 0, function (e, u, dt) {
      l.forEach(function (p) {
        p.vy -= 2.6 * dt; p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
        p.r += p.w * dt; p.s.quaternion.copy(camera.quaternion); p.s.rotateZ(p.r);
        p.s.scale.setScalar(p.k * (1 - easeInCubic(u))); p.s.material.opacity = 1 - u * u * u;
      });
    });
  }

  /* Ruban arc-en-ciel laissé par le coup de talon, autour du héros. */
  function fxRibbon(x, z, yaw, R, y0, y1) {
    var grp = new THREE.Group(), seg = 30, arcs = [];
    grp.position.set(x, 0, z); grp.rotation.y = yaw;
    PRISM.forEach(function (c, i) {
      var pos = [], idx = [], r = R - i * 0.01;
      for (var k = 0; k <= seg; k++) {
        var u = k / seg, a = -2.5 + u * 2.7, h = 0.036 * Math.pow(Math.sin(u * Math.PI), 0.6), y = y0 + (y1 - y0) * u * u - i * h;
        pos.push(Math.sin(a) * r, y, Math.cos(a) * r, Math.sin(a) * r, y - h, Math.cos(a) * r);
        if (k < seg) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
      var me = new THREE.Mesh(geo, fxMat(c, 0.95, false)); me.material.depthTest = false; me.renderOrder = 20; grp.add(me); arcs.push(me);
    });
    addEffect(grp, 0.5, 0, function (e, u) {
      var head = easeOutCubic(clamp01(u / 0.4)), tail = easeInCubic(clamp01((u - 0.3) / 0.7));
      arcs.forEach(function (m) {
        var a = Math.floor(tail * seg) * 6, b = Math.floor(head * seg) * 6;
        m.geometry.setDrawRange(a, Math.max(0, b - a)); m.material.opacity = 0.95 * (1 - u * u);
      });
    });
  }

  function mirrorMat(op) {
    return new THREE.MeshStandardMaterial({ color: lin(0xcdb8ff), emissive: lin(0xb06ee8), emissiveIntensity: 0.45, roughness: 0.08, metalness: 0.25,
      transparent: true, opacity: op, flatShading: true, side: THREE.DoubleSide, depthWrite: false });
  }

  function fxMirrorBurst(x, y, z, n, force) {
    var grp = new THREE.Group(), l = [], geo = new THREE.CircleGeometry(0.09, 3), mat = mirrorMat(0.95);
    for (var i = 0; i < n; i++) {
      var s = new THREE.Mesh(geo, mat), an = i / n * 6.28 + Math.random() * 0.4, v = force * (0.6 + Math.random() * 0.8);
      s.position.set(x + Math.cos(an) * 0.35, y + Math.random() * 0.5 - 0.25, z + Math.sin(an) * 0.35);
      s.rotation.set(Math.random() * 6, Math.random() * 6, 0); s.scale.set(0.5 + Math.random() * 0.8, 0.6 + Math.random(), 1); grp.add(s);
      l.push({ s: s, vx: Math.cos(an) * v, vz: Math.sin(an) * v, vy: 0.4 + Math.random() * 1.6, w: Math.random() * 16 - 8 });
    }
    addEffect(grp, 0.8, 0, function (e, u, dt) {
      l.forEach(function (p) {
        p.vy -= 5.5 * dt; p.s.position.x += p.vx * dt; p.s.position.y = Math.max(0.13, p.s.position.y + p.vy * dt); p.s.position.z += p.vz * dt;
        p.s.rotation.x += p.w * dt; p.s.rotation.y += p.w * 0.7 * dt;
      });
      mat.opacity = 0.95 * (1 - easeInCubic(u));
    });
    fxStars(x, y, z, 8, force, 0.6);
  }

  /* Rayon renvoyé : lumière blanche décomposée en arc-en-ciel. */
  function fxPrism(from, x, y, z, onHit) {
    var grp = new THREE.Group(), to = new THREE.Vector3(x, y, z), d = Math.max(0.2, from.distanceTo(to)), fly = Math.max(0.12, d / 11), dur = fly + 0.35, rays = [], hit = false;
    grp.position.copy(from); grp.lookAt(to);
    var geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0, 0.5);
    [0xffffff].concat(PRISM).forEach(function (c, i) {
      var r = new THREE.Mesh(geo, fxMat(c, 0.95, false)), an = i / 6 * 6.28;
      if (i) { r.position.set(Math.cos(an) * 0.05, Math.sin(an) * 0.05, 0); r.userData.an = an; }
      grp.add(r); rays.push(r);
    });
    addEffect(grp, dur, 0, function (e, u) {
      var t = u * dur, len = clamp01(t / fly) * d, off = clamp01((t - fly) / 0.35);
      rays.forEach(function (r, i) {
        var w = (i ? 0.028 : 0.05) * (1 - off);
        if (i) { var a = r.userData.an + t * 16; r.position.x = Math.cos(a) * 0.065; r.position.y = Math.sin(a) * 0.065; }
        r.scale.set(Math.max(0.001, w), Math.max(0.001, w), Math.max(0.01, len)); r.material.opacity = 0.95 * (1 - off * off);
      });
      if (!hit && t >= fly) { hit = true; onHit(); }
    }, function () { if (!hit) { hit = true; onHit(); } });
  }

  /* Miroirs de « Reflet » : en orbite tant que l'état du jeu garde l'effet. */
  function syncMirrors(m, t, dt, now) {
    var busy = m.act && (m.act.kind === "special" || m.act.kind === "reflect") ? m.act : null;
    var on = !!(t && t.buffs && t.buffs.vini) && !(busy && busy.kind === "special" && !busy.lit) && !m.queue.some(function (q) { return q.kind === "special"; });
    if (!on && m.mirrors && m.riposte && (waiting(m) || attacking(m)) && !(busy && busy.lit)) on = true;   // jusqu'au renvoi visible
    if (m.dying) on = false;
    if (on && !m.mirrors) {
      var g = new THREE.Group(), geo = new THREE.CircleGeometry(0.17, 6), rim = new THREE.RingGeometry(0.165, 0.195, 6), mat = mirrorMat(0.5), gold = fxMat(0xffd98a, 0.95, false);
      geo.scale(0.8, 1.25, 1); rim.scale(0.8, 1.25, 1);
      for (var i = 0; i < 5; i++) {
        var p = new THREE.Group(), an = i / 5 * 6.2832;
        p.add(new THREE.Mesh(geo, mat), new THREE.Mesh(rim, gold));
        p.position.set(Math.sin(an) * 0.52, 0.72, Math.cos(an) * 0.52); p.rotation.y = an; g.add(p);
      }
      g.userData.k = 0; m.g.add(g); m.mirrors = g;
    } else if (!on && m.mirrors) {
      if (!m.dying) fxMirrorBurst(m.g.position.x, 0.8, m.g.position.z, 14, 1.2);
      m.g.remove(m.mirrors);
      m.mirrors.children[0].children.forEach(function (c) { c.geometry.dispose(); c.material.dispose(); });
      m.mirrors = null; m.riposte = false;
    }
    if (m.mirrors) {
      var k = m.mirrors.userData.k = Math.min(1, m.mirrors.userData.k + dt * 2.5);
      m.mirrors.scale.setScalar(Math.max(0.01, easeOutBack(k)));
      m.mirrors.rotation.y += dt * (0.7 + 6 * (1 - k));
      m.mirrors.children.forEach(function (p, i) { p.position.y = 0.72 + 0.05 * Math.sin(now * 0.0022 + i * 1.3); });
    }
  }

  /* ---- champ Pacif et boucliers (XIXZ) ---- */

  /* Bouclier hexagonal, face à +Z. */
  function plateMesh(r) {
    var g = new THREE.Group(), face = new THREE.Mesh(new THREE.CircleGeometry(r * 0.94, 6), fxMat(0x9a5cff, 0.42, false)), rim = new THREE.Mesh(new THREE.RingGeometry(r * 0.86, r, 6), fxMat(0xf0dcff, 0.95, false)), core = new THREE.Mesh(new THREE.RingGeometry(r * 0.34, r * 0.42, 6), fxMat(0xd9b3ff, 0.9, false));
    rim.position.z = core.position.z = 0.01; g.add(face, rim, core);
    g.userData.fade = function (k) { face.material.opacity = 0.42 * k; rim.material.opacity = 0.95 * k; core.material.opacity = 0.9 * k; };
    return g;
  }
  function fxPlateHit(x, y, z, yaw, r) {
    var g = plateMesh(r); g.position.set(x, y, z); g.rotation.y = yaw;
    addEffect(g, 0.55, 0, function (e, u) { g.scale.setScalar(u < 0.25 ? 0.5 + 0.5 * easeOutBack(u * 4) : 1 + 0.25 * easeOutCubic((u - 0.25) / 0.75)); g.userData.fade(1 - easeInCubic(u)); });
    fxParticles(x, y, z, 0xc79bff, 12, 1.0, 0.9, 0.45, 0.045);
  }
  /* Bouclier lancé : part de la main gauche et file en tournoyant. */
  function fxPlate(m, x, y, z, onHit) {
    var g = plateMesh(0.3), from = KIT.handPos(m, "handL"), to = new THREE.Vector3(x, y, z), d = from.distanceTo(to), fly = Math.max(0.12, d / 11), hit = false;
    g.rotation.order = "YXZ";
    addEffect(g, fly, 0, function (e, u) {
      g.position.lerpVectors(from, to, Math.min(1, u)); g.rotation.set(1.25, Math.atan2(to.x - from.x, to.z - from.z), u * 14);
      if (u > 0.97 && !hit) { hit = true; onHit(); }
    }, function () { if (!hit) onHit(); });
  }

  /* Un allié vient d'être protégé : bouclier devant lui, trait depuis XIXZ. */
  function fxGuard(m, ids) {
    var P = m.g.position, s = m.hitFrom, yaw = s ? Math.atan2(s.x - P.x, s.z - P.z) : Math.atan2(camera.position.x - P.x, camera.position.z - P.z);
    fxPlateHit(P.x + Math.sin(yaw) * 0.42, 0.9, P.z + Math.cos(yaw) * 0.42, yaw, 0.52);
    ids.forEach(function (id) {
      var w = tokenMeshes[id]; if (!w || !w.actor) return;
      w.guardAt = performance.now();
      var a = new THREE.Vector3(w.g.position.x, 1.15, w.g.position.z), b = new THREE.Vector3(P.x, 0.9, P.z), L = a.distanceTo(b);
      if (L > 0.1) {
        var grp = new THREE.Group(), me = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, L, 6, 1, true), fxMat(0xc79bff, 0.9, false)); me.rotation.x = Math.PI / 2; me.position.z = L / 2; grp.add(me); grp.position.copy(a); grp.lookAt(b);
        addEffect(grp, 0.45, 0, function (e, u) { me.scale.set(1 - u, 1, 1 - u); me.material.opacity = 0.9 * (1 - u); });
      }
      if (!w.dying && !w.act && !w.queue.length) w.queue.push({ kind: "guard", x: P.x, z: P.z });
    });
  }

  /* Champ 3×3 : suit XIXZ, coupé aux bords du plateau. Il montre la zone
     réelle de Pacif et ne décide rien. */
  function buildField() {
    var g = new THREE.Group(), wg = new THREE.PlaneGeometry(1, 1), col = [];
    for (var i = 0; i < 4; i++) { var top = wg.attributes.position.getY(i) > 0; col.push(top ? 0 : 1, top ? 0 : 1, top ? 0 : 1); }
    wg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); wg.translate(0, 0.5, 0);
    var wm = fxMat(0x8a45ff, 0, true); wm.vertexColors = true;
    var walls = new THREE.InstancedMesh(wg, wm, 4), bars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.018, 0.035), fxMat(0xb58aff, 0, false), 4);
    var gems = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.085), new THREE.MeshStandardMaterial({ color: lin(0xa766ff), emissive: lin(0x7a2cff), emissiveIntensity: 0.7, roughness: 0.2, flatShading: true }), 4);
    [walls, bars, gems].forEach(function (o) { o.frustumCulled = false; o.raycast = function () {}; g.add(o); });
    return { g: g, walls: walls, bars: bars, gems: gems, k: 0 };
  }
  function syncField(m, t, dt, now) {
    if (!m.actor || !m.actor.def.field) return;
    if (!m.field) { m.field = buildField(); m.g.add(m.field.g); }
    var F = m.field, on = !!t && !m.dying, was = F.k;
    F.k = Math.max(0, Math.min(1, F.k + (on ? dt / 0.7 : -dt / 0.4)));
    if (!on && was === 1) { var c = m.g.position; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (s) { fxParticles(c.x + s[0] * 1.4, 0.4, c.z + s[1] * 1.4, 0xb58aff, 6, 0.6, 0.8, 0.5, 0.05); }); }
    F.g.visible = F.k > 0;
    if (!F.k) return;
    var P = m.g.position, k = easeOutCubic(F.k), X = cur.cols / 2, Z = cur.rows / 2, h = 1.47 * k, hot = Math.max(0, 1 - (now - (m.guardAt || -1e9)) / 700);
    var x0 = Math.max(-X, P.x - h) - P.x, x1 = Math.min(X, P.x + h) - P.x, z0 = Math.max(-Z, P.z - h) - P.z, z1 = Math.min(Z, P.z + h) - P.z;
    F.walls.material.opacity = (0.34 + 0.06 * Math.sin(now * 0.002) + 0.6 * hot) * F.k; F.bars.material.opacity = (0.6 + 0.4 * hot) * F.k; F.gems.material.emissiveIntensity = 0.7 + 1.5 * hot;
    var M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), H = 0.3 + 0.35 * hot;
    [[(x0 + x1) / 2, z0, x1 - x0, 0], [(x0 + x1) / 2, z1, x1 - x0, 0], [x0, (z0 + z1) / 2, z1 - z0, Math.PI / 2], [x1, (z0 + z1) / 2, z1 - z0, Math.PI / 2]].forEach(function (w, i) {
      q.setFromEuler(e.set(0, w[3], 0)); p.set(w[0], 0.125, w[1]);
      F.walls.setMatrixAt(i, M.compose(p, q, s.set(w[2], H, 1))); F.bars.setMatrixAt(i, M.compose(p, q, s.set(w[2], 1, 1)));
    });
    [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].forEach(function (c, i) {
      q.setFromEuler(e.set(0, now * 0.0012 + i, 0)); F.gems.setMatrixAt(i, M.compose(p.set(c[0], 0.36 + 0.03 * Math.sin(now * 0.002 + i * 1.6), c[1]), q, s.set(k, 1.6 * k, k)));
    });
    [F.walls, F.bars, F.gems].forEach(function (o) { o.instanceMatrix.needsUpdate = true; });
  }

  /* ---- guitare et Purple Rain (PRINCE) ---- */

  /* Guitare électrique : corps à deux cornes, manche vers +X. Unités du modèle. */
  function guitarMesh() {
    var g = new THREE.Group(), s = new THREE.Shape();
    s.moveTo(-0.13, 0.0); s.bezierCurveTo(-0.135, 0.09, -0.06, 0.10, -0.03, 0.062); s.bezierCurveTo(-0.005, 0.045, 0.02, 0.06, 0.075, 0.105);
    s.bezierCurveTo(0.075, 0.06, 0.055, 0.04, 0.05, 0.02); s.lineTo(0.05, -0.02); s.bezierCurveTo(0.055, -0.035, 0.06, -0.05, 0.05, -0.08);
    s.bezierCurveTo(0.015, -0.055, -0.005, -0.045, -0.03, -0.06); s.bezierCurveTo(-0.06, -0.10, -0.135, -0.09, -0.13, 0.0);
    var body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1, curveSegments: 6 }),
      new THREE.MeshStandardMaterial({ color: lin(0x9a3dff), emissive: lin(0x6a14e0), emissiveIntensity: 0.5, roughness: 0.25, metalness: 0.1 }));
    body.position.z = -0.011;
    var gold = std(0xf5c542, { roughness: 0.35, metalness: 0.3 }), dark = std(0x2a1a3c, { roughness: 0.6 }), white = std(0xf6ecff, { roughness: 0.5 });
    function box(w, h, d, x, y, z, m) { var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; }
    g.add(body);
    box(0.30, 0.024, 0.014, 0.18, 0, 0.012, dark); box(0.06, 0.044, 0.014, 0.355, 0.006, 0.010, body.material);
    box(0.012, 0.05, 0.012, 0.01, 0, 0.022, white); box(0.012, 0.05, 0.012, -0.025, 0, 0.022, white); box(0.014, 0.044, 0.014, -0.075, 0, 0.022, gold);
    for (var i = 0; i < 3; i++) { box(0.42, 0.002, 0.002, 0.135, (i - 1) * 0.008, 0.03, gold); box(0.009, 0.014, 0.009, 0.34 + i * 0.016, 0.034, 0.010, gold); }
    g.traverse(function (o) { o.castShadow = true; o.raycast = function () {}; });
    return g;
  }

  /* La guitare n'existe que le temps d'une animation : `def.axe(nom, temps, durée)`. */
  function syncAxe(m, dt) {
    var A = m.actor, want = A && A.def.axe && !m.dying ? A.def.axe(A.name, A.t, A.clips[A.name].dur) : null;
    if (!m.axe && !want) return;
    if (!m.axe) { m.axe = { g: guitarMesh(), k: 0, mode: null }; m.prop = m.axe.g; }
    var X = m.axe;
    if (want && X.mode !== want && (X.k < 0.05 || !X.mode)) {
      X.mode = want;
      if (want === "swing") { A.bones.handR.add(X.g); X.g.position.set(-0.30, 0.012, 0.012); X.g.rotation.set(0.5, 0, 0); X.size = 0.8; }
      else { A.bones.chest.add(X.g); X.g.position.set(-0.035, -0.105, 0.125); X.g.rotation.set(-0.12, 0.10, 0.5); X.size = 1; }
      var P = new THREE.Vector3(); X.g.getWorldPosition(P); fxParticles(P.x, P.y, P.z, 0xd9a6ff, 8, 0.5, 0.8, 0.4, 0.04);
    }
    X.k = Math.max(0, Math.min(1, X.k + (want === X.mode && want ? dt / 0.14 : -dt / 0.12)));
    X.g.scale.setScalar(Math.max(0.001, easeOutBack(X.k) * (X.size || 1)));
    X.g.visible = X.k > 0;
    if (!X.k && !want) X.mode = null;
  }

  var NOTE = null;
  function noteShape() {
    if (NOTE) return NOTE;
    var s = new THREE.Shape(); s.absellipse(0, 0, 0.055, 0.04, 0, Math.PI * 2, false, 0.35);
    var t = new THREE.Shape(); t.moveTo(0.036, 0.01); t.lineTo(0.052, 0.01); t.lineTo(0.052, 0.15); t.quadraticCurveTo(0.11, 0.12, 0.10, 0.06); t.quadraticCurveTo(0.085, 0.10, 0.052, 0.105); t.lineTo(0.052, 0.19); t.lineTo(0.036, 0.19);
    return (NOTE = [s, t]);
  }
  /* Notes de musique qui s'envolent face à la caméra. */
  function fxNotes(x, y, z, n, force) {
    var grp = new THREE.Group(), l = [];
    for (var i = 0; i < n; i++) {
      var me = new THREE.Mesh(new THREE.ShapeGeometry(noteShape(), 6), fxMat([0xb45cff, 0xffd45a, 0xff8fe0][i % 3], 1, false)), a = Math.random() * 6.28, v = force * (0.5 + Math.random() * 0.7);
      me.position.set(x, y, z); grp.add(me); l.push({ me: me, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 0.7 + Math.random() * 0.8, r: Math.random() - 0.5, p: Math.random() * 6 });
    }
    addEffect(grp, 0.95, 0, function (e, u, dt) {
      l.forEach(function (p) {
        p.me.position.x += p.vx * dt * (1 - u); p.me.position.z += p.vz * dt * (1 - u); p.me.position.y += p.vy * dt * (1 - u * 0.6);
        p.me.quaternion.copy(camera.quaternion); p.me.rotateZ(p.r + Math.sin(u * 9 + p.p) * 0.3);
        p.me.scale.setScalar(1.15 * easeOutBack(clamp01(u * 5))); p.me.material.opacity = 1 - easeInCubic(u);
      });
    });
  }

  /* Accord : trois croissants sonores filent vers la cible. */
  function fxChord(m, x, y, z, onHit) {
    var P = m.g.position, yaw = Math.atan2(x - P.x, z - P.z), d = Math.hypot(x - P.x, z - P.z), fly = Math.max(0.13, d / 13), dur = fly + 0.3, hit = false, grp = new THREE.Group(), l = [];
    [0xffd45a, 0xb45cff, 0xff8fe0].forEach(function (c, i) {
      var h = new THREE.Group(), geo = new THREE.TorusGeometry(0.34, 0.035 - i * 0.006, 5, 18, 2.1); geo.rotateZ(Math.PI / 2 - 1.05); geo.rotateX(Math.PI / 2);
      for (var k = -1; k < 2; k++) { var me = new THREE.Mesh(geo, fxMat(c, 0.95, false)); me.position.y = k * 0.15; me.scale.setScalar(1 - Math.abs(k) * 0.3); h.add(me); }
      h.rotation.y = yaw; grp.add(h); l.push(h);
    });
    addEffect(grp, dur, 0, function (e, u) {
      var t = u * dur;
      l.forEach(function (h, i) {
        var q = clamp01((t - i * 0.06) / fly), o = clamp01((t - i * 0.06 - fly) / 0.16), r = 0.3 + (d - 0.45) * q;
        h.visible = t >= i * 0.06; h.position.set(P.x + Math.sin(yaw) * r, y, P.z + Math.cos(yaw) * r);
        h.scale.setScalar(0.55 + 0.6 * q + 0.7 * o); h.children.forEach(function (c) { c.material.opacity = 0.95 * (1 - o); });
      });
      if (t >= fly && !hit) { hit = true; onHit(); }
    }, function () { if (!hit) onHit(); });
  }

  /* Nuages sombres qui s'amassent au-dessus du héros. */
  function fxClouds(x, z, dur) {
    var l = [];
    for (var i = 0; i < 16; i++) { var a = i * 2.4, r = 0.25 + (i % 5) * 0.28, s = soft(i % 3 ? 0x43207e : 0x7a3fd0, false, 1.0); s.position.set(x + Math.cos(a) * r * 2, 2.75 + (i % 3) * 0.12, z + Math.sin(a) * r * 2); l.push({ s: s, a: a, r: r }); }
    spriteCloud(l, dur, function (p, u) { var k = easeOutCubic(clamp01(u / 0.35)), R = p.r * (2.4 - 1.4 * k); p.s.position.x = x + Math.cos(p.a + u * 0.9) * R; p.s.position.z = z + Math.sin(p.a + u * 0.9) * R; p.s.scale.setScalar(0.7 + 0.5 * k); p.s.material.opacity = 0.62 * k * (1 - easeInCubic(clamp01((u - 0.7) / 0.3))); });
  }

  /* Purple Rain : visible tant que `state.healingBlocked` est vrai, pour tous.
     Deux nappes de gouttes identiques défilent, sans calcul par goutte. */
  var rain = null, RAIN_H = 5;
  function buildRain() {
    var cols = GAME.map.cols, rows = GAME.map.rows, c0 = cellPos(0, 0), n = Math.round(cols * rows * 1.5), pos = [], idx = [], g = new THREE.Group(), v = 0;
    for (var i = 0; i < n; i++) {
      var x = c0.x - 0.5 + Math.random() * cols, z = c0.z - 0.5 + Math.random() * rows, y = Math.random() * RAIN_H, h = 0.22 + Math.random() * 0.22, w = 0.009 + Math.random() * 0.006;
      [[w, 0], [0, w]].forEach(function (o) { pos.push(x - o[0], y, z - o[1], x + o[0], y, z + o[1], x + 0.02, y + h, z); idx.push(v, v + 1, v + 2); v += 3; });
    }
    var geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    var mat = fxMat(0xb673ff, 0, false), a = new THREE.Mesh(geo, mat), b = new THREE.Mesh(geo, mat), rm = fxMat(0xc79bff, 0, false);
    var rip = new THREE.InstancedMesh(new THREE.RingGeometry(0.8, 1, 14).rotateX(-Math.PI / 2), rm, 80), L = [];
    for (i = 0; i < 80; i++) L.push({ t: Math.random(), x: 0, z: 0, s: 0 });
    [a, b, rip].forEach(function (o) { o.frustumCulled = false; o.raycast = function () {}; g.add(o); });
    scene.add(g);
    var hemi = null; scene.children.forEach(function (o) { if (o.isHemisphereLight) hemi = o; });
    return { g: g, a: a, b: b, rip: rip, L: L, mat: mat, rm: rm, k: 0, y: 0, key: cols + "x" + rows, c0: c0, cols: cols, rows: rows, hemi: hemi, base: hemi && hemi.color.clone(), tint: lin(0xb06bff) };
  }
  function syncRain(dt) {
    var on = !!(state && state.healingBlocked);
    if (!rain && !on) return;
    var ids = Object.keys(tokenMeshes);
    /* attend le solo de PRINCE ; et ne cesse qu'une fois l'élimination vue */
    var soon = !rain && ids.some(function (i) { var m = tokenMeshes[i]; return m.charId === "prince" && m.actor && ((m.act && m.act.kind === "special" && !m.act.lit) || m.queue.some(function (q) { return q.kind === "special"; })); });
    if (soon) return;
    if (!on && rain.k > 0 && ids.some(function (i) { return waiting(tokenMeshes[i]); })) on = true;
    if (rain && rain.key !== GAME.map.cols + "x" + GAME.map.rows) { dropRain(); if (!on) return; }
    if (!rain) rain = buildRain();
    var R = rain, M = new THREE.Matrix4();
    R.k = Math.max(0, Math.min(1, R.k + (on ? dt / 0.7 : -dt / 1.1)));
    if (!R.k && !on) { dropRain(); return; }
    R.y = (R.y + dt * (calmMotion ? 2.2 : 6.5)) % RAIN_H;
    R.a.position.y = 0.1 - R.y; R.b.position.y = 0.1 - R.y + RAIN_H;
    R.mat.opacity = 0.62 * R.k; R.rm.opacity = 0.7 * R.k;
    R.L.forEach(function (p, i) {
      p.t += dt / 0.55;
      if (p.t >= 1 || !p.s) { p.t = p.s ? 0 : p.t; p.s = 0.10 + Math.random() * 0.13; p.x = R.c0.x - 0.5 + Math.random() * R.cols; p.z = R.c0.z - 0.5 + Math.random() * R.rows; }
      var s = p.s * easeOutCubic(clamp01(p.t)) * (p.t > 0.8 ? (1 - p.t) * 5 : 1); M.makeScale(Math.max(0.0001, s), 1, Math.max(0.0001, s)); M.setPosition(p.x, 0.135, p.z); R.rip.setMatrixAt(i, M);
    });
    R.rip.instanceMatrix.needsUpdate = true;
    if (R.hemi) R.hemi.color.copy(R.base).lerp(R.tint, 0.85 * R.k);
  }
  function dropRain() {
    if (!rain) return;
    if (rain.hemi) rain.hemi.color.copy(rain.base);
    scene.remove(rain.g); rain.a.geometry.dispose(); rain.rip.geometry.dispose(); rain.rip.dispose(); rain.mat.dispose(); rain.rm.dispose(); rain = null;
  }

  /* ---- marée et carapace de cristal (ABYSS) ---- */

  function fxSplash(x, y, z, n, force) {
    fxParticles(x, y, z, 0x4fdcff, n, force, 2.0, 0.6, 0.055);
    fxParticles(x, y, z, 0xeafcff, Math.ceil(n / 2), force * 0.8, 2.6, 0.55, 0.04);
  }

  /* Vague : une crête enroulée qui grossit, déferle et s'écrase sur la cible. */
  function fxTide(x0, z0, x1, z1, onHit) {
    var prof = [[-0.42, 0, 0], [-0.26, 0.2, 0.15], [-0.1, 0.45, 0.4], [0.06, 0.62, 0.62], [0.22, 0.64, 0.9], [0.32, 0.54, 1], [0.32, 0.43, 0.8], [0.22, 0.46, 0.6], [0.12, 0.38, 0.35], [0.05, 0.2, 0.1], [0.04, 0, 0]];
    var N = 9, P = prof.length, pos = [], col = [], idx = [], deep = lin(0x0f4fb8), mid = lin(0x23c4ec), foam = lin(0xb9efff), c = new THREE.Color();
    for (var i = 0; i < N; i++) {
      var s = i / (N - 1) * 2 - 1, h = 1 - 0.55 * s * s;
      prof.forEach(function (p) {
        pos.push(s * 0.58, p[1] * h, p[0] * h - 0.16 * s * s);
        if (p[2] < 0.6) c.copy(deep).lerp(mid, p[2] / 0.6); else c.copy(mid).lerp(foam, (p[2] - 0.6) / 0.4);
        col.push(c.r, c.g, c.b);
      });
    }
    for (i = 0; i < N - 1; i++) for (var j = 0; j < P - 1; j++) { var a = i * P + j, b = a + P; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
    geo = geo.toNonIndexed(); geo.computeVertexNormals();
    var mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0, emissive: lin(0x0a5fa0), emissiveIntensity: 0.25, transparent: true, opacity: 0.94, side: THREE.DoubleSide, flatShading: true });
    var w = new THREE.Mesh(geo, mat), grp = new THREE.Group(), hit = false, last = 0;
    grp.add(w); w.rotation.y = Math.atan2(x1 - x0, z1 - z0);
    addEffect(grp, 0.55, 0, function (e, u) {
      var t = u * 0.55, k = clamp01(t / 0.13), o = clamp01((t - 0.13) / 0.36), g = k + o * 0.3;
      w.position.set(x0 + (x1 - x0) * g, 0.1, z0 + (z1 - z0) * g);
      w.scale.set(0.75 + 0.35 * k + 0.25 * o, (0.45 + 1.0 * easeOutCubic(k)) * (1 - 0.9 * easeInOutSine(o)), 0.8 + 0.35 * k + 0.4 * o);
      mat.opacity = 0.94 * (1 - easeInCubic(o));
      if (t - last > 0.05 && k < 1) { last = t; fxSplash(w.position.x, 0.7, w.position.z, 3, 0.5); }
      if (k >= 1 && !hit) { hit = true; onHit(); fxSplash(x1, 0.7, z1, 16, 1.2); fxRingPulse(x1, 0.14, z1, 0x7fe9ff, 1.5, 0.45, 0.045); }
    });
  }

  /* Deux filets d'eau montent en spirale autour du héros. */
  function fxVortex(m, dur) {
    var grp = new THREE.Group(), P = m.g.position, l = [];
    [0, Math.PI].forEach(function (a0, i) {
      var pts = [];
      for (var k = 0; k <= 36; k++) { var u = k / 36, a = a0 + u * 9, r = 0.62 - 0.22 * u; pts.push(new THREE.Vector3(Math.cos(a) * r, u * 1.7, Math.sin(a) * r)); }
      var g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 70, 0.035, 5), me = new THREE.Mesh(g, fxMat(i ? 0x9a5cff : 0x2fd2f5, 0.85, false));
      grp.add(me); l.push({ me: me, n: g.index.count });
    });
    grp.position.set(P.x, 0.1, P.z);
    addEffect(grp, dur, 0, function (e, u) {
      grp.rotation.y = -u * 9;
      l.forEach(function (q) { var a = clamp01((u - 0.45) / 0.55), b = clamp01(u / 0.6), s = Math.floor(q.n * a / 3) * 3; q.me.geometry.setDrawRange(s, Math.max(0, Math.floor(q.n * b / 3) * 3 - s)); });
    });
  }

  /* Cristaux fixés aux os : [os, x, y, z, direction, taille]. */
  var SHELL = [
    ["upperArm", 0.02, 0.035, 0.0, [0.1, 1, 0], 0.17], ["upperArm", 0.07, 0.03, 0.03, [0.5, 1, 0.6], 0.12], ["upperArm", 0.07, 0.03, -0.03, [0.5, 1, -0.6], 0.12], ["upperArm", -0.015, 0.035, 0.04, [-0.3, 1, 0.7], 0.10],
    ["foreArm", 0.03, 0.022, 0, [-0.5, 1, 0], 0.11], ["foreArm", 0.04, 0.006, -0.022, [-0.4, 0.3, -1], 0.10], ["foreArm", 0.075, 0.022, -0.012, [-0.4, 1, -0.4], 0.09], ["foreArm", 0.075, 0.01, 0.022, [-0.4, 0.4, 1], 0.08],
    ["shin", 0.0, 0.0, 0.018, [0, 0.8, 1], 0.10], ["shin", 0.012, -0.02, 0.0, [1, 0.8, 0.2], 0.085], ["shin", 0.0, -0.05, 0.012, [0.1, 0.8, 1], 0.08],
    ["chest", 0.05, 0.05, 0.075, [0.4, 0.7, 1], 0.10], ["chest", 0.045, -0.01, 0.09, [0.5, 0.2, 1], 0.09], ["chest", 0.085, 0.09, 0.03, [0.6, 1, 0.3], 0.11]
  ];
  function buildShell(m) {
    var mat = new THREE.MeshStandardMaterial({ color: lin(0x5fd4ff), emissive: lin(0x3a5cff), emissiveIntensity: 0.4, roughness: 0.12, metalness: 0.1, flatShading: true, transparent: true, opacity: 0.93 });
    var by = {}, up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), M = new THREE.Matrix4(), d = new THREE.Vector3(), parts = [];
    ["L", "R"].forEach(function (S) {
      SHELL.forEach(function (c) {
        var s = S === "L" ? 1 : -1, n = c[0] === "chest" ? "chest" : c[0] + S, g = new THREE.CylinderGeometry(0.0, 0.34, 0.62, 5, 1).toNonIndexed(), b = new THREE.CylinderGeometry(0.34, 0.26, 0.38, 5, 1).toNonIndexed();
        g.translate(0, 0.5, 0);
        q.setFromUnitVectors(up, d.set(c[4][0] * s, c[4][1], c[4][2]).normalize());
        M.compose(new THREE.Vector3(c[1] * s, c[2], c[3]), q, new THREE.Vector3(c[5], c[5], c[5]));
        [g, b].forEach(function (x) { x.applyMatrix4(M); (by[n] = by[n] || []).push.apply(by[n], Array.from(x.attributes.position.array)); x.dispose(); });
      });
    });
    Object.keys(by).forEach(function (n) {
      var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(by[n], 3)); g.computeVertexNormals();
      var me = new THREE.Mesh(g, mat); me.castShadow = true; me.raycast = function () {}; me.scale.setScalar(0.001);
      m.actor.bones[n].add(me); parts.push({ me: me, d: /shin/.test(n) ? 0 : n === "chest" ? 0.3 : /fore/.test(n) ? 0.45 : 0.6 });
    });
    return { parts: parts, mat: mat, k: 0 };
  }
  function dropShell(m) {
    m.armor.parts.forEach(function (p) { p.me.parent.remove(p.me); p.me.geometry.dispose(); });
    m.armor.mat.dispose(); m.armor = null;
  }

  /* La carapace suit l'état réel (buffs.abyss) : elle pousse, reste, puis éclate. */
  function syncArmor(m, t, dt, now) {
    if (!m.armor && !(t && t.buffs && t.buffs.abyss && m.actor && m.actor.def.shell)) return;
    var on = !!(t && !m.dying && t.buffs && t.buffs.abyss), cd = t ? t.cd || 0 : 0;
    var soon = (m.act && m.act.kind === "special" && !m.act.lit) || m.queue.some(function (q) { return q.kind === "special"; });
    if (on && !m.armor && !soon) { m.armor = buildShell(m); m.armorCd = cd; }
    if (!m.armor) return;
    var A = m.armor;
    if (!on && !waiting(m)) {
      /* recharge effacée d'un coup : l'action a été annulée, rien n'a été encaissé */
      var undone = t && m.armorCd - cd > 1, P = new THREE.Vector3();
      if (!undone) {
        var mat = A.mat.clone();
        A.parts.forEach(function (p, i) { p.me.getWorldPosition(P); fxShatter(P.x, P.y, P.z, i % 2 ? 4 : 5, 1.1, i ? mat.clone() : mat); });
        fxRingPulse(m.g.position.x, 0.9, m.g.position.z, 0x8fe8ff, 1.3, 0.35, 0.04);
        shake(0.08);
        if (t && !m.dying && !m.act && !m.queue.length) m.queue.push({ kind: "hit", clip: "block" });
      }
      dropShell(m);
      return;
    }
    if (on) m.armorCd = cd;
    A.k = Math.min(1, A.k + dt / 0.6);
    A.parts.forEach(function (p) { p.me.scale.setScalar(Math.max(0.001, easeOutBack(clamp01((A.k - p.d * 0.6) / 0.4)))); });
    A.mat.emissiveIntensity = 0.4 + 0.18 * Math.sin(now * 0.003);
  }

  /* ---- fils et main d'ombre (CAZOU) ---- */

  /* Fil tendu entre deux points, redessiné à chaque image. */
  function threadSet(n, w) {
    var geo = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), grp = new THREE.Group(), l = [];
    geo.translate(0, 0.5, 0); geo.rotateX(Math.PI / 2);
    var core = fxMat(0xe9ccff, 0.95, false), halo = fxMat(0x8b3dff, 0.4, true);
    for (var i = 0; i < n; i++) {
      var p = new THREE.Group(), a = new THREE.Mesh(geo, core), b = new THREE.Mesh(geo, halo);
      a.scale.set(w, w, 1); b.scale.set(w * 3.2, w * 3.2, 1); a.raycast = b.raycast = function () {};
      p.add(a, b); p.visible = false; grp.add(p); l.push(p);
    }
    return { grp: grp, core: core, halo: halo,
      set: function (i, from, to) { var p = l[i]; p.visible = true; p.position.copy(from); p.lookAt(to); p.scale.z = Math.max(0.001, from.distanceTo(to)); },
      fade: function (o) { core.opacity = 0.95 * o; halo.opacity = 0.4 * o; } };
  }
  /* cinq points d'attache sur un pion, animé ou non */
  function gripPoint(tm, i) {
    var P = tm.g.position, y = P.y + [1.25, 0.95, 0.95, 0.6, 0.6][i], a = tm.body ? tm.body.rotation.y : 0, s = [0, 0.3, -0.3, 0.17, -0.17][i];
    if (tm.actor && i) return KIT.handPos(tm, ["", "handL", "handR", "shinL", "shinR"][i]);
    return new THREE.Vector3(P.x + Math.cos(a) * s, y, P.z - Math.sin(a) * s);
  }

  function fxWisp(x, y, z, n) {
    if (effects.length > 60) return;
    var l = [];
    for (var i = 0; i < n; i++) { var s = soft(i % 2 ? 0x5a22b8 : 0x2a1050, false, 0.24), a = Math.random() * 6.28; s.position.set(x + Math.cos(a) * 0.14, y, z + Math.sin(a) * 0.14); l.push({ s: s, a: a, k: 0.5 + Math.random() }); }
    spriteCloud(l, 0.7, function (p, u, dt) { p.s.position.x += Math.cos(p.a) * dt * 0.25; p.s.position.z += Math.sin(p.a) * dt * 0.25; p.s.position.y += p.k * dt * 0.5; p.s.scale.setScalar(0.24 * (1 + u)); p.s.material.opacity = 0.6 * (1 - u); });
  }

  /* Coup de fils : jaillissent des deux mains, mordent, lacèrent. */
  function fxLash(m, tm, x, z, onHit) {
    var T = threadSet(6, 0.011), hit = false, dur = 0.5, end = new THREE.Vector3(), aim = [];
    for (var i = 0; i < 6; i++) aim.push(new THREE.Vector3(x + (Math.random() - 0.5) * 0.4, 0.55 + i * 0.13, z + (Math.random() - 0.5) * 0.4));
    addEffect(T.grp, dur, 0, function (e, u) {
      var k = clamp01(u / 0.16), back = clamp01((u - 0.55) / 0.45);
      aim.forEach(function (p, i) {
        var h = KIT.handPos(m, i % 2 ? "handL" : "handR"); h.y += (i - 2.5) * 0.02;
        end.lerpVectors(h, p, k * (1 - easeInCubic(back))); T.set(i, h, end);
      });
      T.fade(1 - easeInCubic(back));
      if (k >= 1 && !hit) { hit = true; onHit(); fxSlashes(x, 0.9, z); }
    });
  }
  function fxSlashes(x, y, z) {
    var grp = new THREE.Group(), l = [];
    grp.position.set(x, y, z); grp.quaternion.copy(camera.quaternion);
    [0.75, -0.6, 0.1].forEach(function (a, i) {
      var s = new THREE.Shape(); s.moveTo(-0.62, 0); s.quadraticCurveTo(0, 0.07, 0.62, 0); s.quadraticCurveTo(0, -0.07, -0.62, 0);
      [[1, 0x8b3dff], [0.55, 0xf6eaff]].forEach(function (c) { var me = new THREE.Mesh(new THREE.ShapeGeometry(s), fxMat(c[1], 1, false)); me.material.depthTest = false; me.renderOrder = 20; me.rotation.z = a; me.scale.y = c[0]; me.userData = { d: i * 0.12, y: c[0] }; grp.add(me); l.push(me); });
    });
    addEffect(grp, 0.38, 0, function (e, u) { l.forEach(function (q) { var k = clamp01((u - q.userData.d) / 0.6); q.scale.set(0.01 + easeOutCubic(k), q.userData.y * (1 - k * 0.7), 1); q.material.opacity = k > 0 ? 1 - easeInCubic(k) : 0; }); });
  }

  /* Main d'ombre géante, doigts vers le bas. */
  function shadowHand() {
    var g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: lin(0x2b1452), emissive: lin(0x6a24d8), emissiveIntensity: 0.55, roughness: 0.5, transparent: true, opacity: 0.94, flatShading: true });
    var tips = [];
    function part(w, h, d, x, y, z, rz, rx, par) { var p = new THREE.Group(), me = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.5, w * 0.4, h, 7), mat); me.scale.z = d / w; me.position.y = -h / 2; p.position.set(x, y, z); p.rotation.set(rx, 0, rz); p.add(me); (par || g).add(p); return p; }
    part(0.52, 0.42, 0.24, 0, 0.42, 0, 0, 0); part(0.34, 0.4, 0.22, 0, 0.78, 0, 0, 0);
    [[-0.2, 0.30], [-0.07, 0.36], [0.07, 0.35], [0.2, 0.28]].forEach(function (f, i) {
      var a = part(0.12, f[1] * 0.62, 0.12, f[0], 0.04, 0, f[0] * 0.9, -0.35), b = part(0.1, f[1] * 0.6, 0.1, 0, -f[1] * 0.6, 0, 0, 0.75, a), t = new THREE.Object3D();
      t.position.y = -f[1] * 0.6; b.add(t); tips.push({ a: a, b: b, t: t });
    });
    var th = part(0.13, 0.2, 0.13, 0.25, 0.28, 0.05, 0.95, 0), t2 = part(0.11, 0.18, 0.11, 0, -0.19, 0, -0.8, 0, th), tt = new THREE.Object3D(); tt.position.y = -0.18; t2.add(tt); tips.push({ a: th, b: t2, t: tt });
    g.userData = { mat: mat, tips: tips };
    return g;
  }

  /* Manipulation : la main saisit la cible, la soulève, la balance et la dépose. */
  function fxPuppet(m, tm, from, to, onLand) {
    var grp = new THREE.Group(), H = shadowHand(), T = threadSet(7, 0.012), landed = false, dur = 2.5, K = tm.carry;
    var A = new THREE.Vector3(), B = new THREE.Vector3(), dist = Math.hypot(to.x - from.x, to.z - from.z), yaw = Math.atan2(to.x - from.x, to.z - from.z);
    grp.add(H, T.grp); H.scale.setScalar(1.25);
    addEffect(grp, dur, 0, function (e, u) {
      var t = u * dur, q = easeInOutSine(clamp01((t - 0.8) / 0.85)), up = easeInOutSine(clamp01((t - 0.35) / 0.45)), down = easeInCubic(clamp01((t - 1.68) / 0.16)), out = clamp01((t - 1.95) / 0.5);
      var x = from.x + (to.x - from.x) * q, z = from.z + (to.z - from.z) * q, y = (1.0 + Math.sin(q * Math.PI) * (0.35 + dist * 0.05)) * up * (1 - down), sw = up * (1 - down) * (Math.sin(t * 7) * 0.12 - Math.sin(q * Math.PI) * 0.25);
      if (tm.carry && tm.carry === K) { K.x = x; K.y = y; K.z = z; K.sway = sw; }
      H.position.set(x + Math.sin(yaw) * Math.sin(q * Math.PI) * 0.25, y + 2.25 + 0.9 * (1 - easeOutCubic(clamp01(t / 0.35))) + out * 0.7, z + Math.cos(yaw) * Math.sin(q * Math.PI) * 0.25);
      H.rotation.set(0, yaw + Math.PI / 2, Math.sin(q * Math.PI) * 0.3);
      H.userData.mat.opacity = 0.94 * clamp01(t / 0.25) * (1 - out);
      H.userData.tips.forEach(function (f, i) { var c = Math.sin(t * 9 + i * 1.7) * 0.16 * (1 - down); f.b.rotation.x = (i < 4 ? 0.75 : 0) + c - out * 0.6; });
      H.updateWorldMatrix(true, true);
      var g = clamp01((t - 0.15) / 0.2);
      for (var i = 0; i < 5; i++) { H.userData.tips[i].t.getWorldPosition(A); B.copy(gripPoint(tm, i)); B.lerpVectors(A, B, g); if (g > 0) T.set(i, A, B); }
      /* lien discret entre ses propres mains et la main d'ombre */
      A.copy(H.position); A.y += 0.9; ["handL", "handR"].forEach(function (h, i) { B.lerpVectors(KIT.handPos(m, h), A, clamp01(t / 0.2)); T.set(5 + i, KIT.handPos(m, h), B); });
      T.fade(1 - clamp01((t - 1.84) / 0.18));
      if (t >= 1.84 && !landed) { landed = true; if (tm.carry === K) tm.carry = null; onLand(); }
    }, function () { if (!landed) { if (tm.carry === K) tm.carry = null; onLand(); } });
  }

  /* Position imposée aux pions emportés, puis remise à zéro. */
  function applyCarry(m) {
    if (m.carry && (m.carry.wait.done || performance.now() - m.carry.wait.at > 5200)) m.carry = null;
    if (m.carry) { m.g.position.set(m.carry.x, m.carry.y, m.carry.z); if (m.body) m.body.rotation.z = m.carry.sway; m.hung = true; }
    else if (m.hung) { m.hung = false; m.g.position.set(m.tx, 0, m.tz); if (m.body) m.body.rotation.z = 0; }
  }

  /* Cible choisie : des fils la relient à CAZOU en attendant la case d'arrivée. */
  function syncLeash(m, id) {
    var pa = typeof pendingAbility !== "undefined" ? pendingAbility : null;
    var tm = pa && pa.type === "cazou" && pa.tokenId === id && pa.selected && m.actor && !m.dying ? tokenMeshes[pa.selected] : null;
    if (!tm) { if (m.leash) { gTokens.remove(m.leash.grp); disposeTree(m.leash.grp); m.leash = null; } return; }
    if (!m.leash) { m.leash = threadSet(5, 0.009); gTokens.add(m.leash.grp); }
    for (var i = 0; i < 5; i++) m.leash.set(i, KIT.handPos(m, i % 2 ? "handL" : "handR"), gripPoint(tm, i));
    m.leash.fade(0.75 + 0.25 * Math.sin(performance.now() * 0.008));
  }

  /* Fils coupés : retombent d'en haut (défaite de CAZOU). */
  function fxCut(m) {
    var T = threadSet(4, 0.011), l = [], P = m.g.position;
    for (var i = 0; i < 4; i++) l.push({ a: gripPoint(m, i + (i > 2 ? 1 : 0)), dx: (i - 1.5) * 0.12 });
    addEffect(T.grp, 0.8, 0, function (e, u) {
      l.forEach(function (p, i) {
        var f = easeInCubic(clamp01((u - 0.25) / 0.6)), lo = new THREE.Vector3(p.a.x + p.dx * u, p.a.y - f * 0.9 + (u > 0.25 ? 0.15 : 0), p.a.z), hi = new THREE.Vector3(P.x + p.dx, 3.4 - f * 3.0, P.z);
        T.set(i, lo, hi);
      });
      T.fade(1 - clamp01((u - 0.55) / 0.45));
    });
  }

  /* ---- infirmerie : seringue, sérum, croix de soin (A.D.) ---- */

  /* Seringue le long de +Z, aiguille devant ; userData.push enfonce le piston. */
  function syringeMesh(color) {
    var g = new THREE.Group(), steel = std(0xdfe6ee, { roughness: 0.35 }), dark = std(0x3a3440, { roughness: 0.6 });
    function cyl(r0, r1, l, z, mat, n) { var m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, l, n || 12), mat); m.rotation.x = Math.PI / 2; m.position.z = z; g.add(m); return m; }
    var liquid = cyl(0.036, 0.036, 0.17, 0.01, std(color, { roughness: 0.3, emissive: color, emissiveIntensity: 0.55 }));
    cyl(0.046, 0.046, 0.2, 0, new THREE.MeshStandardMaterial({ color: lin(0xe9f6ff), roughness: 0.15, transparent: true, opacity: 0.32, depthWrite: false }));
    cyl(0.052, 0.052, 0.018, 0.1, steel); cyl(0.07, 0.07, 0.016, -0.1, dark);
    cyl(0.012, 0.024, 0.04, 0.125, steel, 8); cyl(0.003, 0.007, 0.13, 0.2, steel, 6);
    var rod = new THREE.Group(); g.add(rod);
    [[0.012, 0.13, -0.165, steel], [0.045, 0.016, -0.235, dark]].forEach(function (p) { var m = cyl(p[0], p[0], p[1], p[2], p[3]); rod.add(m); });
    g.userData.push = function (k) { rod.position.z = 0.11 * k; liquid.scale.y = 1 - 0.75 * k; liquid.position.z = 0.01 + 0.064 * k; };
    return g;
  }

  /* Seringue tenue : { size, dir: "fwd" | "up", color, push } ou null pour la ranger. */
  function holdSyringe(m, h, now) {
    if (!h && !m.prop) return;
    if (h && m.prop && m.prop.userData.color !== h.color) { m.g.remove(m.prop); disposeToken(m.prop); m.prop = null; }
    if (!m.prop) { m.prop = syringeMesh(h.color); m.prop.userData.color = h.color; m.prop.userData.s = 0; m.prop.userData.at = now; m.prop.userData.k = 0; m.g.add(m.prop); }
    var P = m.prop, U = P.userData, dt = Math.min(0.1, (now - U.at) / 1000), hand = KIT.handPos(m, "handR"), yaw = m.body.rotation.y;
    U.at = now;
    U.s = decayTo(U.s, h ? h.size : 0, h ? 13 : 20, dt);
    if (!h && U.s < 0.06) { m.g.remove(P); disposeToken(P); m.prop = null; return; }
    U.k = decayTo(U.k, h ? h.push || 0 : U.k, 14, dt); U.push(U.k);
    if (h) U.dir = h.dir;
    var q = new THREE.Quaternion().setFromEuler(new THREE.Euler(U.dir === "up" ? -1.35 : 0, yaw, 0, "YXZ"));
    if (U.on) P.quaternion.slerp(q, Math.min(1, dt * 16)); else { P.quaternion.copy(q); U.on = true; }
    P.scale.setScalar(Math.max(0.01, U.s));
    P.position.set(0, 0, 0.05 * U.s).applyQuaternion(P.quaternion).add(hand).sub(m.g.position);
    P.traverse(function (o) { o.raycast = function () {}; });
  }

  function propTip(m) {
    return m.prop ? m.prop.localToWorld(new THREE.Vector3(0, 0, 0.27)) : KIT.handPos(m, "handR");
  }

  /* Fléchette : file droit, se plante, puis tombe en poussière. */
  function fxDart(m, x, y, z, onHit) {
    var g = syringeMesh(0xe8154a); g.scale.setScalar(1.35); var from = KIT.handPos(m, "handR"), to = new THREE.Vector3(x, y, z), d = from.distanceTo(to), fly = Math.max(0.14, d / 10), dur = fly + 0.42, hit = false;
    var dir = to.clone().sub(from).normalize(), stop = to.clone().addScaledVector(dir, -0.36), look = to.clone().addScaledVector(dir, 2);
    addEffect(g, dur, 0, function (e, u) {
      var t = u * dur, q = clamp01(t / fly);
      g.position.lerpVectors(from, stop, q); g.position.y += Math.sin(q * Math.PI) * 0.06 * d; g.lookAt(look);
      if (q < 1) { g.rotateZ(t * 26); return; }
      if (!hit) { hit = true; onHit(); }
      var s = (t - fly) / 0.42; g.userData.push(clamp01(s * 2.2)); g.rotateY(Math.sin(s * 40) * 0.12 * (1 - s)); g.scale.setScalar(Math.max(0.01, 1.35 * (1 - easeInCubic(s))));
    });
  }

  /* Petit jet à la pointe de l'aiguille. */
  function fxSquirt(m, color, n) {
    var T = propTip(m), l = [];
    for (var i = 0; i < n; i++) { var s = soft(color, false, 0.05 + Math.random() * 0.06), a = Math.random() * 6.28; l.push({ s: s, vx: Math.cos(a) * 0.35, vz: Math.sin(a) * 0.35, vy: 1.4 + Math.random() * 1.1 }); s.position.copy(T); }
    spriteCloud(l, 0.6, function (p, u, dt) { p.vy -= 6 * dt; p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt; p.s.material.opacity = 1 - u * u; });
  }

  /* Bille de sérum en cloche, suivie de ses gouttes. */
  function fxSerum(m, x, y, z, dur, onHit) {
    var from = propTip(m), to = new THREE.Vector3(x, y, z), h = 0.55 + from.distanceTo(to) * 0.16, l = [], i;
    for (i = 0; i < 12; i++) l.push({ s: i ? soft(i % 3 ? 0x35e06a : 0xc8ffd6, i % 2 > 0, 0.34 * (1 - i / 14)) : soft(0xeafff0, true, 0.3), lag: i * 0.022 });
    l.push({ s: soft(0x2bff74, true, 0.85), lag: 0, halo: true });
    var grp = new THREE.Group(); l.forEach(function (p) { grp.add(p.s); });
    addEffect(grp, dur, 0, function (e, u) {
      l.forEach(function (p) {
        var q = clamp01(u - p.lag);
        p.s.position.lerpVectors(from, to, q); p.s.position.y += Math.sin(q * Math.PI) * h;
        p.s.material.opacity = u > p.lag ? (p.halo ? 0.55 : 0.95) : 0;
      });
    }, onHit);
  }

  function crossMesh(s, mat) {
    var g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.34, s * 0.2), mat), new THREE.Mesh(new THREE.BoxGeometry(s * 0.34, s, s * 0.2), mat));
    return g;
  }

  /* Soin reçu : croix verte, petites croix montantes. Sans effet : simple bouffée. */
  function fxMend(x, z, healed) {
    if (!healed) { fxDust(x, z, 8, 0.4); fxRingPulse(x, 0.9, z, 0xb9c4cc, 0.7, 0.4, 0.02); return; }
    var grp = new THREE.Group(), big = std(0x25d65f, { emissive: 0x19c653, emissiveIntensity: 0.7, transparent: true, roughness: 0.4 }), small = fxMat(0x5dff93, 0.95, false), l = [], i;
    var main = crossMesh(0.5, big); main.position.set(x, 1.5, z); grp.add(main);
    for (i = 0; i < 12; i++) { var c = crossMesh(0.12, small), a = i / 12 * 6.28; c.position.set(x + Math.cos(a) * (0.3 + (i % 3) * 0.12), 0.15, z + Math.sin(a) * (0.3 + (i % 3) * 0.12)); grp.add(c); l.push({ s: c, v: 0.9 + Math.random() * 0.9, d: (i % 4) * 0.09 }); }
    addEffect(grp, 1.35, 0, function (e, u, dt) {
      main.scale.setScalar(Math.max(0.01, easeOutBack(clamp01(u * 4)))); main.rotation.y = u * 6.5; main.position.y = 1.5 + u * 0.35; big.opacity = 1 - easeInCubic(u);
      l.forEach(function (p) { if (u > p.d) p.s.position.y += p.v * dt; p.s.rotation.y += dt * 3; p.s.visible = u > p.d; }); small.opacity = 1 - easeInCubic(u);
    });
    for (i = 0; i < 3; i++) fxRingPulse(x, 0.14 + i * 0.1, z, 0x2ee06a, 1.3 - i * 0.2, 0.7, 0.035, i * 0.1);
  }

  /* ---- forêt : feuilles, rayon de l'œil, jardin de JAY ---- */

  var LEAF = [0x8fd13a, 0x5fae2c, 0xc3e85a];
  function leafGeo(s) {
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, s, 0, s * 0.42, 0, s * 0.12, 0, -s, 0, -s * 0.42, 0, s * 0.12], 3));
    g.setIndex([0, 3, 1, 1, 3, 2]); g.computeVertexNormals();
    return g;
  }
  function leafSet(n, size) {
    var grp = new THREE.Group(), geo = leafGeo(size), l = [], i;
    var mats = LEAF.map(function (c) { return std(c, { roughness: 0.7, side: THREE.DoubleSide, transparent: true, emissive: c, emissiveIntensity: 0.25 }); });
    for (i = 0; i < n; i++) {
      var s = new THREE.Mesh(geo, mats[i % 3]);
      s.scale.setScalar(0.7 + Math.random() * 0.7); s.rotation.set(Math.random() * 6, Math.random() * 6, 0);
      grp.add(s); l.push({ s: s, r: Math.random(), q: Math.random(), w: Math.random() * 12 - 6 });
    }
    return { grp: grp, l: l, mats: mats };
  }

  /* Gerbe de feuilles qui retombent en planant. */
  function fxLeaves(x, y, z, n, force, dur, size) {
    var S = leafSet(n, size || 0.075);
    S.l.forEach(function (p) {
      var an = p.r * 6.28, v = force * (0.35 + p.q);
      p.s.position.set(x, y, z); p.vx = Math.cos(an) * v; p.vz = Math.sin(an) * v; p.vy = (0.6 + Math.random() * 1.5) * force;
    });
    addEffect(S.grp, dur || 0.9, 0, function (e, u, dt) {
      S.l.forEach(function (p) {
        p.vy = Math.max(-0.7, p.vy - 5 * dt); p.vx *= 1 - 1.8 * dt; p.vz *= 1 - 1.8 * dt;
        p.s.position.x += p.vx * dt; p.s.position.z += p.vz * dt; p.s.position.y = Math.max(0.13, p.s.position.y + p.vy * dt);
        p.s.rotation.x += p.w * dt; p.s.rotation.y += p.w * 0.6 * dt;
      });
      S.mats.forEach(function (m) { m.opacity = 1 - easeInCubic(u); });
    });
  }

  /* Tourbillon de feuilles autour du héros. */
  function fxWhirl(m, n, R, dur, y0, y1, size) {
    var S = leafSet(n, size || 0.085);
    addEffect(S.grp, dur, 0, function (e, u) {
      var P = m.g.position, B = m.body.position, k = Math.sin(clamp01(u * 1.15) * Math.PI * 0.5);
      S.l.forEach(function (p, i) {
        var a = i / n * 6.28 - u * 15 - p.r * 0.6, r = R * (0.45 + 0.55 * k) * (0.85 + p.q * 0.3);
        p.s.position.set(P.x + B.x + Math.sin(a) * r, y0 + (y1 - y0) * (p.q * 0.6 + u * 0.4), P.z + B.z + Math.cos(a) * r);
        p.s.rotation.set(1.2, a, u * p.w);
      });
      S.mats.forEach(function (q) { q.opacity = Math.min(1, u * 8) * (1 - easeInCubic(u)); });
    });
  }

  function eyePos(m) {
    var h = m.actor.bones.head;
    h.updateWorldMatrix(true, false);
    return h.localToWorld(new THREE.Vector3().fromArray(m.actor.def.eye));
  }

  /* L'œil s'illumine. */
  function fxEye(m, dur, size) {
    var a = soft(0x8a2bff, true, 0.5), b = soft(0xf3d9ff, true, 0.2);
    [a, b].forEach(function (s) { s.material.depthTest = false; s.renderOrder = 21; });
    spriteCloud([{ s: a, z: size }, { s: b, z: size * 0.4 }], dur, function (p, u) {
      var k = Math.min(1, u * 1.6) * (1 - easeInCubic(clamp01((u - 0.7) / 0.3)));
      p.s.position.copy(eyePos(m)); p.s.scale.setScalar(Math.max(0.01, p.z * k * (1 + 0.12 * Math.sin(u * 70)))); p.s.material.opacity = 0.9 * k;
    });
  }

  /* Rayon violet : jaillit de l'œil, touche, puis s'amincit. */
  function fxRay(m, x, y, z, dur, onHit) {
    var grp = new THREE.Group(), to = new THREE.Vector3(x, y, z), hit = false, at = 0.09 / dur, last = 0;
    var geo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true); geo.translate(0, 0.5, 0); geo.rotateX(Math.PI / 2);
    var l = [[0.085, 0x7a22ff, 0.45, true], [0.045, 0xb46bff, 0.9, false], [0.018, 0xffffff, 1, false]].map(function (c) {
      var me = new THREE.Mesh(geo, fxMat(c[1], c[2], c[3])); grp.add(me); return { me: me, r: c[0], o: c[2] };
    });
    var star = soft(0xb46bff, true, 0.7); grp.add(star);
    addEffect(grp, dur, 0, function (e, u) {
      var from = eyePos(m), k = clamp01(u / at), w = (1 - easeInCubic(clamp01((u - 0.45) / 0.55))) * (1 + 0.18 * Math.sin(u * 90));
      l.forEach(function (c) {
        c.me.position.copy(from); c.me.lookAt(to);
        c.me.scale.set(c.r * w + 0.001, c.r * w + 0.001, Math.max(0.01, from.distanceTo(to) * k)); c.me.material.opacity = c.o * Math.min(1, w * 1.3);
      });
      star.position.copy(to); star.material.opacity = k >= 1 ? 0.9 * w : 0; star.scale.setScalar(0.45 + 0.25 * Math.sin(u * 50) * w + 0.2);
      if (k >= 1 && !hit) { hit = true; onHit(); }
      if (hit && u - last > 0.2) { last = u; fxParticles(x, y, z, 0xc58bff, 5, 0.9, 1.2, 0.35, 0.03); }
    });
  }

  /* Éclosion : vagues vertes et feuilles soulevées sur toute la zone. */
  function fxBloom(x, z) {
    for (var i = 0; i < 3; i++) fxRingPulse(x, 0.14, z, i === 1 ? 0xa8f04a : 0x3fd02a, 3.1 - i * 0.5, 0.9, 0.035, i * 0.13);
    fxLeaves(x, 0.3, z, 40, 2.1, 1.5, 0.1);
  }

  /* Feuille de lumière envoyée à un allié soigné. */
  function fxSeed(m, tm, delay) {
    var l = [], a = m.g.position, b = tm.g.position;
    for (var i = 0; i < 6; i++) l.push({ s: soft(i % 2 ? 0x8dff6a : 0xf2ffc0, true, i % 2 ? 0.2 : 0.12), d: delay + i * 0.045 });
    spriteCloud(l, 0.95, function (p, u) {
      var q = clamp01((u - p.d) / 0.5), t = easeInOutSine(q);
      p.s.position.set(a.x + (b.x - a.x) * t, 0.8 + Math.sin(q * Math.PI) * 0.7, a.z + (b.z - a.z) * t);
      p.s.material.opacity = q > 0 && q < 1 ? 0.95 : 0;
    });
  }

  function flowerGeo() {
    var v = [0, 0.02, 0], idx = [], n = 5;
    for (var i = 0; i < n; i++) {
      var a = i / n * 6.2832, k = v.length / 3;
      [[-0.42, 0.075, 0.035], [0, 0.12, 0.05], [0.42, 0.075, 0.035]].forEach(function (p) { v.push(Math.sin(a + p[0]) * p[1], p[2], Math.cos(a + p[0]) * p[1]); });
      idx.push(0, k, k + 1, 0, k + 1, k + 2);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  /* Jardin de JAY : fleurit les cases où l'aura soigne (carré 5×5, limité au
     plateau). Suit l'état du jeu : aucune règle ici. */
  function buildGarden(t) {
    var g = new THREE.Group(), cells = [], x, y, i, pt = cellPos(t.x, t.y);
    for (y = t.y - 2; y <= t.y + 2; y++) for (x = t.x - 2; x <= t.x + 2; x++) if (x >= 0 && y >= 0 && x < cur.cols && y < cur.rows) cells.push([x - t.x, y - t.y]);
    function rnd(k) { var s = Math.sin(k * 127.1 + t.x * 31.7 + t.y * 74.7) * 43758.5; return s - Math.floor(s); }
    function many(geo, mat, n) { var me = new THREE.InstancedMesh(geo, mat, n); me.frustumCulled = false; me.raycast = function () {}; g.add(me); return me; }
    var N = cells.length * 2, fl = many(flowerGeo(), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7, envMapIntensity: 0.4 }), N);
    var hearts = many(new THREE.SphereGeometry(0.03, 6, 5), std(0xffd23a, { emissive: 0xffb300, emissiveIntensity: 0.5 }), N);
    var tuft = new THREE.ConeGeometry(0.035, 0.15, 4); tuft.translate(0, 0.075, 0);
    var tufts = many(tuft, std(0x6fbf2f, { roughness: 0.8, emissive: 0x4f9a1c, emissiveIntensity: 0.2 }), N * 3);
    var items = [];
    for (i = 0; i < N; i++) {
      var c = cells[i >> 1], sx = i % 2 ? 1 : -1, sz = rnd(i) > 0.5 ? 1 : -1;
      items.push({ x: c[0] + sx * (0.28 + rnd(i + 0.3) * 0.13), z: c[1] + sz * (0.28 + rnd(i + 0.6) * 0.13), d: Math.hypot(c[0], c[1]) / 2.83, s: 0.85 + rnd(i + 0.8) * 0.5, r: rnd(i + 0.1) * 6.28 });
      fl.setColorAt(i, lin([0x8a3ff0, 0xe9dcff, 0xf0509f][Math.floor(rnd(i + 0.45) * 3)]));
    }
    /* liseré de la zone, coupé aux bords du plateau */
    var xs = cells.map(function (c) { return c[0]; }), zs = cells.map(function (c) { return c[1]; });
    var x0 = Math.min.apply(null, xs) - 0.47, x1 = Math.max.apply(null, xs) + 0.47, z0 = Math.min.apply(null, zs) - 0.47, z1 = Math.max.apply(null, zs) + 0.47;
    var edge = fxMat(0x62d92a, 0, false), line = new THREE.Group();
    [[x0, x1, z0, z0], [x0, x1, z1, z1], [x0, x0, z0, z1], [x1, x1, z0, z1]].forEach(function (b) {
      var q = new THREE.Mesh(new THREE.BoxGeometry(b[1] - b[0] + 0.05, 0.02, b[3] - b[2] + 0.05), edge);
      q.position.set((b[0] + b[1]) / 2, 0.125, (b[2] + b[3]) / 2); q.raycast = function () {}; line.add(q);
    });
    g.add(line);
    g.userData = { k: 0, key: t.x + "," + t.y + "," + cur.mapId, items: items, fl: fl, hearts: hearts, tufts: tufts, edge: edge, line: line, pt: pt };
    return g;
  }

  function syncGarden(m, t, dt, now) {
    if (!m.garden && !(t && t.jayAura) && !m.auraOn) return;
    var busy = m.act && m.act.kind === "special" && !m.act.lit;
    var alive = !!t && !m.dying;
    /* début de tour : l'aura bat, et une lueur part vers chaque allié soigné */
    if (alive && m.auraOn && m.auraTurns !== undefined && (t.jayAuraTurns || 0) < m.auraTurns) {
      fxRingPulse(m.g.position.x, 0.14, m.g.position.z, 0x9dff5a, 3, 0.8, 0.035);
      fxLeaves(m.g.position.x, 0.9, m.g.position.z, 10, 1.1, 1.1);
      m.pulseUntil = now + 500;
      var i = 0;
      Object.keys(tokenMeshes).forEach(function (id) {
        var o = tokenMeshes[id], q = tokenById(id);
        if (o !== m && q && q.player === t.player && now - (o.healedAt || -1e9) < 400 && Math.max(Math.abs(q.x - t.x), Math.abs(q.y - t.y)) <= 2) fxSeed(m, o, i++ * 0.05);
      });
    }
    m.auraOn = !!(alive && t.jayAura);
    m.auraTurns = m.auraOn ? t.jayAuraTurns || 0 : undefined;
    var still = !m.queue || (!m.queue.length && !(m.act && m.act.kind === "move"));
    var on = m.auraOn && !busy && still && !m.queue.some(function (q) { return q.kind === "special"; }) && Math.abs(m.g.position.x - m.tx) + Math.abs(m.g.position.z - m.tz) < 0.05;
    if (on && m.garden && m.garden.userData.key !== t.x + "," + t.y + "," + cur.mapId) on = false;
    if (on && !m.garden) { m.garden = buildGarden(t); gTokens.add(m.garden); }
    if (!m.garden) return;
    var G = m.garden.userData;
    m.garden.position.set(G.pt.x, 0.1, G.pt.z);
    var was = G.k;
    G.k = Math.max(0, Math.min(1, G.k + (on ? dt / 1.1 : -dt / 0.35)));
    G.edge.opacity = 0.75 * G.k + (on ? 0.12 * Math.sin(now * 0.003) * G.k : 0);
    if (G.k <= 0 && !on) { dropGarden(m); return; }
    if (G.k === was && was > 0) return;       // jardin éclos : rien à recalculer
    var M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    G.items.forEach(function (it, i) {
      var k = clamp01((G.k - it.d * 0.55) / 0.45), v = Math.max(0.0001, (on ? easeOutBack(k) : k) * it.s);
      M.compose(p.set(it.x, 0.09 * v, it.z), q.setFromEuler(e.set(0.3, it.r, 0)), s.setScalar(v)); G.fl.setMatrixAt(i, M);
      M.compose(p.set(it.x, 0.09 * v + 0.03 * v, it.z), q, s); G.hearts.setMatrixAt(i, M);
      for (var j = 0; j < 3; j++) {
        var a = it.r + j * 2.1;
        M.compose(p.set(it.x + Math.sin(a) * 0.05, 0, it.z + Math.cos(a) * 0.05), q.setFromEuler(e.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5)), s.setScalar(v)); G.tufts.setMatrixAt(i * 3 + j, M);
      }
    });
    [G.fl, G.hearts, G.tufts].forEach(function (me) { me.instanceMatrix.needsUpdate = true; });
  }
  function dropGarden(m) {
    if (!m.garden) return;
    gTokens.remove(m.garden);
    m.garden.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); });
    m.garden = null;
  }

  function fxGroundSlam(x, z) {
    var grp = new THREE.Group();
    var crack = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), new THREE.MeshBasicMaterial({ map: crackTex(), toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    crack.rotation.x = -Math.PI / 2; crack.position.set(x, 0.135, z);
    grp.add(crack);
    addEffect(grp, 1.5, 0, function (e, u) {
      crack.scale.setScalar(0.45 + 0.55 * easeOutCubic(clamp01(u * 7)));
      crack.material.opacity = 1 - easeInCubic(u);
    });
    var rocks = new THREE.Group(), l = [], geo = new THREE.DodecahedronGeometry(0.07), mat = std(0x7f8ea3, { roughness: 0.9, metalness: 0 });
    for (var i = 0; i < 12; i++) {
      var r = new THREE.Mesh(geo, mat), an = i / 12 * 6.28 + Math.random() * 0.4;
      r.position.set(x, 0.15, z); r.scale.setScalar(0.5 + Math.random()); r.castShadow = true;
      rocks.add(r);
      l.push({ r: r, vx: Math.cos(an) * (0.8 + Math.random()), vz: Math.sin(an) * (0.8 + Math.random()), vy: 2.2 + Math.random() * 1.6, w: 4 + Math.random() * 8 });
    }
    addEffect(rocks, 1.1, 0, function (e, u, dt) {
      l.forEach(function (p) {
        p.vy -= 9 * dt; p.r.position.x += p.vx * dt; p.r.position.z += p.vz * dt; p.r.position.y += p.vy * dt;
        if (p.r.position.y < 0.13) { p.r.position.y = 0.13; p.vy *= -0.3; p.vx *= 0.5; p.vz *= 0.5; }
        p.r.rotation.x += p.w * dt; p.r.rotation.z += p.w * dt * 0.7;
        if (u > 0.75) p.r.scale.multiplyScalar(Math.max(0, 1 - dt * 7));
      });
    });
    fxRingPulse(x, 0.15, z, 0xff7a22, 1.9, 0.5, 0.06);
    fxRingPulse(x, 0.16, z, 0xffe0a0, 2.5, 0.65, 0.03, 0.06);
    fxParticles(x, 0.3, z, 0xffa040, 18, 1.2, 2.4, 0.7, 0.05);
    fxDust(x, z, 12, 1.1);
  }

  /* ---------------- cinématique de capacité ---------------- */

  function startCine(m, a, o, dur) {
    if (calmMotion) return;
    var P = m.g.position, best = null;
    var from = new THREE.Vector3(P.x, 0.95, P.z), dir = new THREE.Vector3(), rc = new THREE.Raycaster();
    rc.camera = camera;   // requis par les étiquettes (sprites)
    /* premier angle de face, à gauche puis à droite, sans mur ni pion devant */
    [0.5, -0.5, 0.85, -0.85, 0.15, 1.25, -1.25, 1.7, -1.7].some(function (o) {
      var an = m.yaw + o;
      dir.set(Math.sin(an), 0, Math.cos(an));
      rc.set(from, dir); rc.far = 2.9;
      var blocked = rc.intersectObject(gStatic, true).some(function (h) { return h.object.isMesh && !(h.object.material && h.object.material.transparent); });
      Object.keys(tokenMeshes).forEach(function (k) {
        var t = tokenMeshes[k]; if (t === m) return;
        var tx = t.g.position.x - P.x, tz = t.g.position.z - P.z, al = tx * dir.x + tz * dir.z;
        if (al > 0 && al < 3.1 && Math.abs(tx * dir.z - tz * dir.x) < 0.6) blocked = true;
      });
      if (!blocked) best = { an: an, y: 0 };
      return !blocked;
    });
    /* tout est bouché : on passe par-dessus les murs */
    if (!best) best = { an: m.yaw + 0.5, y: 1.5 };
    /* plan large en hauteur, de côté : le lanceur et la cible emportée restent visibles */
    if (o.follow) {
      var F = o.follow.g.position, side = Math.atan2(F.x - P.x, F.z - P.z) + Math.PI / 2, now = Math.atan2(camera.position.x - P.x, camera.position.z - P.z);
      best = { an: Math.cos(side - now) < 0 ? side + Math.PI : side, y: 0 };
    }
    cine = { m: m, t: 0, dur: dur, at: o.at, pan: o.pan || 0, tx: a.x, tz: a.z, w: 0, tall: o.tall || 0, follow: o.follow || null, an: best.an, y: best.y, side: Math.sign(Math.sin(best.an - m.yaw)) || 1 };
    var box = el("b3d-cine"), nm = el("b3d-cine-name"), host = el("board3d");
    if (nm) nm.textContent = o.title;
    if (box) { box.style.setProperty("--cine", o.color); box.classList.add("on"); }
    if (host) host.classList.add("cine");
    document.body.classList.add("b3d-cine-on");
  }

  function cineSkip() { if (cine && cine.t < cine.dur - 0.55) cine.t = cine.dur - 0.55; }

  function cineStep(dt) {
    shakeAmp = Math.max(0, shakeAmp - dt * 0.42);
    if (!cine) return;
    cine.t += dt;
    var t = cine.t, D = cine.dur;
    cine.w = t < 0.4 ? easeInOutSine(t / 0.4) : t > D - 0.55 ? 1 - easeInOutSine(clamp01((t - D + 0.55) / 0.55)) : 1;
    renderer.toneMappingExposure = 1.12 - 0.3 * cine.w;
    if (t > D - 0.6) {
      var box = el("b3d-cine"), host = el("board3d");
      if (box) box.classList.remove("on");
      if (host) host.classList.remove("cine");
      document.body.classList.remove("b3d-cine-on");
    }
    if (t >= D) { cine = null; renderer.toneMappingExposure = 1.12; }
  }

  function applyCine() {
    var look = cam.target;
    if (cine) {
      var H = cine.m.g.position, t = cine.t, roar = easeInOutSine(clamp01((t - cine.at) / 0.4));
      /* certaines capacités montrent ensuite la cible */
      var pan = cine.pan ? easeInOutSine(clamp01((t - cine.pan) / 0.3)) : 0;
      var P = { x: H.x + (cine.tx - H.x) * pan, z: H.z + (cine.tz - H.z) * pan };
      var R = 2.75 - 0.35 * clamp01(t / 1.4) + 0.35 * roar + 0.5 * pan + cine.tall, an = cine.an + cine.side * (0.12 - t * 0.09);
      var pos = new THREE.Vector3(P.x + Math.sin(an) * R, 1.05 - 0.5 * roar * (1 - pan) + cine.y + 0.75 * pan, P.z + Math.cos(an) * R);
      var ly = 0.9 + 0.08 * roar + cine.tall * 0.35;
      /* grand gabarit : caméra plus loin, donc au-dessus des murs */
      if (cine.tall) pos.y = 2.35 - 0.3 * roar;
      if (cine.follow) {
        var V = cine.follow.g.position, k = 0.5 + 0.3 * pan;
        P = { x: H.x + (V.x - H.x) * k, z: H.z + (V.z - H.z) * k };
        R = 4.9 + 0.45 * Math.hypot(V.x - H.x, V.z - H.z); ly = 1.5 + 0.5 * V.y; pos.y = 2.9 + 0.3 * V.y;
      }
      look = cam.target.clone().lerp(new THREE.Vector3(P.x, ly, P.z), cine.w);
      /* on tourne autour du héros au lieu de le traverser */
      var a0 = Math.atan2(camera.position.x - P.x, camera.position.z - P.z), da = Math.atan2(Math.sin(an - a0), Math.cos(an - a0));
      var r0 = Math.hypot(camera.position.x - P.x, camera.position.z - P.z), rr = r0 + (R - r0) * cine.w, aa = a0 + da * cine.w;
      camera.position.set(P.x + Math.sin(aa) * rr, camera.position.y + (pos.y - camera.position.y) * cine.w, P.z + Math.cos(aa) * rr);
    }
    if (shakeAmp > 0) {
      camera.position.x += (Math.random() - 0.5) * shakeAmp;
      camera.position.y += (Math.random() - 0.5) * shakeAmp;
    }
    camera.lookAt(look);
  }


  document.addEventListener("luxeria:anim", function (ev) {
    if (!mounted) return;
    var d = ev && ev.detail;
    if (!d || !d.kind) return;
    try { handleAnimEvent(d); } catch (err) { console.error(err); }
  });

  /* ---------------- animation des tokens ---------------- */

  /* Les barres de PV restent face à la caméra, quel que soit l'angle. */
  function faceBars() {
    var e = camera.matrixWorld.elements, a = Math.atan2(e[0], e[2]), hide = !!cine;
    Object.keys(tokenMeshes).forEach(function (id) {
      var m = tokenMeshes[id];
      if (!m.hpBar || m.dying) return;
      m.hpBar.rotation.y = a - m.g.rotation.y;
      m.hpBar.visible = !hide;
    });
  }

  function animateTokens(dt, t) {
    var now = performance.now();
    Object.keys(tokenMeshes).forEach(function (id) {
      var m = tokenMeshes[id];
      if (!m) return;
      var cfg = animCfg(m.charId);

      syncIce(m, tokenById(id), dt);
      syncMirrors(m, tokenById(id), dt, now);
      syncGarden(m, tokenById(id), dt, now);
      syncLeash(m, id);
      syncArmor(m, tokenById(id), dt, now);
      syncAxe(m, dt);
      syncField(m, tokenById(id), dt, now);
      if (m.actor) { animateHero(m, id, dt, now); return; }

      var moved = 0;
      var isMoving = false;

      if (m.pathQueue && m.pathQueue.length) {
        var speed = cfg.walk;
        var rem = speed * dt;
        while (rem > 0 && m.pathQueue.length) {
          var tgt = m.pathQueue[0];
          var dx = tgt.x - m.g.position.x;
          var dz = tgt.z - m.g.position.z;
          var dist = Math.sqrt(dx * dx + dz * dz);
          if (dist <= rem) {
            m.g.position.x = tgt.x;
            m.g.position.z = tgt.z;
            rem -= dist;
            moved += dist;
            m.pathQueue.shift();
          } else {
            m.g.position.x += (dx / dist) * rem;
            m.g.position.z += (dz / dist) * rem;
            moved += rem;
            rem = 0;
          }
        }
        if (!m.pathQueue.length) { m.pathQueue = null; m.walking = false; }
        isMoving = true;
      } else {
        var bx = m.g.position.x, bz = m.g.position.z;
        m.g.position.x += (m.tx - m.g.position.x) * Math.min(1, dt * 9);
        m.g.position.z += (m.tz - m.g.position.z) * Math.min(1, dt * 9);
        moved = Math.sqrt(Math.pow(m.g.position.x - bx, 2) + Math.pow(m.g.position.z - bz, 2));
        isMoving = moved > 0.002;
      }

      if (m.dying) {
        m.g.position.y -= dt * 1.4;
        m.g.scale.multiplyScalar(Math.max(0.001, 1 - dt * 3));
        if (now - m.deathAt > 500 || m.g.scale.x < 0.03) {
          gTokens.remove(m.g);
          disposeToken(m.g);
          delete tokenMeshes[id];
          delete tokenAnim[id];
        }
        return;
      }

      var spawn = m.g.userData.spawn || 0;
      if (spawn < 1) {
        spawn = Math.min(1, spawn + dt * 4);
        m.g.userData.spawn = spawn;
        var e = 1 - Math.pow(1 - spawn, 3);
        m.g.scale.setScalar(e);
      }

      if (!m.body) return;

      /* direction réelle du déplacement (lissée) */
      if (moved > 0.0004) {
        var ndx = (m.g.position.x - m.lastPos.x) / moved;
        var ndz = (m.g.position.z - m.lastPos.z) / moved;
        m.moveDirX = decayTo(m.moveDirX || 0, ndx, 9, dt);
        m.moveDirZ = decayTo(m.moveDirZ || 0, ndz, 9, dt);
        m.walkPhase += moved * (cfg.freq * 0.9);
      }
      m.lastPos.x = m.g.position.x;
      m.lastPos.z = m.g.position.z;

      var pose = null;
      if (m.anim && (m.anim.kind === "attack" || m.anim.kind === "special")) {
        m.anim.t += dt;
        var u = m.anim.t / m.anim.dur;
        if (u >= 1) {
          m.anim = { kind: "idle", t: 0, dur: 0, priority: 0 };
        } else if (m.anim.kind === "attack") {
          pose = sampleAttack(m, cfg, u);
        } else {
          pose = sampleSpecial(m, cfg, u, t);
        }
      }
      if (!pose) {
        if (isMoving && moved > 0.0008 && MODEL_MAP[m.charId]) {
          var gy = m.g.rotation.y, c = Math.cos(gy), s = Math.sin(gy);
          var wdx = m.moveDirX || 0, wdz = m.moveDirZ || 1;
          var ld = { x: wdx * c + wdz * s, z: -wdx * s + wdz * c };
          pose = sampleWalk(m, cfg, m.walkPhase, ld);
        } else {
          pose = m.iced ? defPose() : sampleIdle(cfg.style, t, m.phase, cfg);
        }
      }

      /* secousse d'impact */
      if (m.hitFlash > 0) {
        m.hitFlash = Math.max(0, m.hitFlash - dt * 3.5);
        pose.px += Math.sin(now * 0.05) * 0.035 * m.hitFlash;
        pose.pz += Math.cos(now * 0.045) * 0.022 * m.hitFlash;
        pose.rz += Math.sin(now * 0.06) * 0.02 * m.hitFlash;
      }
      /* recul dans le sens du coup */
      if (m.knock) {
        m.knock.v = Math.max(0, m.knock.v - dt * 3.2);
        var ka = m.g.rotation.y, kc = Math.cos(ka), ks = Math.sin(ka), kv = Math.sin(m.knock.v * Math.PI) * m.knock.f;
        pose.px += (m.knock.x * kc - m.knock.z * ks) * kv;
        pose.pz += (m.knock.x * ks + m.knock.z * kc) * kv;
        if (!m.knock.v) m.knock = null;
      }
      /* impulsion de libération de capacité */
      if (m.pulse > 0) {
        m.pulse = Math.max(0, m.pulse - dt * 2.2);
        var pu = 1 + 0.10 * Math.sin(m.pulse * Math.PI);
        pose.sx *= pu;
        pose.sy *= pu;
        pose.sz *= pu;
      }

      var b = m.body, k = 18;
      b.position.x = decayTo(b.position.x, pose.px, k, dt);
      b.position.y = decayTo(b.position.y, pose.py, k, dt);
      b.position.z = decayTo(b.position.z, pose.pz, k, dt);
      b.rotation.x = decayTo(b.rotation.x, pose.rx, k, dt);
      b.rotation.y = decayTo(b.rotation.y, pose.ry, k, dt);
      b.rotation.z = decayTo(b.rotation.z, pose.rz, k, dt);
      b.scale.x = decayTo(b.scale.x, pose.sx, k, dt);
      b.scale.y = decayTo(b.scale.y, pose.sy, k, dt);
      b.scale.z = decayTo(b.scale.z, pose.sz, k, dt);

      m.g.position.y = 0;

      /* poussière de pas discrète */
      if (isMoving && moved > 0.0008 && MODEL_MAP[m.charId] && cfg.style !== "float") {
        m.stepAcc = (m.stepAcc || 0) + moved;
        if (m.stepAcc > 0.8) {
          m.stepAcc = 0;
          if (effects.length < 26) {
            fxParticles(m.g.position.x, 0.08, m.g.position.z, cfg.color, 2, 0.16, 0.3, 0.32, 0.032);
          }
        }
      }
    });
    Object.keys(tokenMeshes).forEach(function (id) { applyCarry(tokenMeshes[id]); });
    syncRain(dt);
  }


  function frame(now) {
    requestAnimationFrame(frame);
    if (!mounted) return;

    var tab = el(SECTION_ID);
    if (!tab || !tab.classList.contains("active")) return;

    var dt = Math.max(0, Math.min((now - lastFrame) / 1000, 0.05)) || 0.016;
    lastFrame = now;
    var t = now / 1000;

    if (now - lastSync > 180) {
      lastSync = now;
      sync(false);
    }

    animateDecor(t);
    if (hitStop > 0) hitStop -= dt;
    animateTokens(hitStop > 0 ? dt * 0.08 : dt, t);
    cineStep(dt);
    faceBars();
    applyCamera();
    updateEffects(dt);

    renderer.render(scene, camera);
  }

  /* ---------------- activation de l'onglet ---------------- */

  function activate() {
    ensureThree(function () {
      mount();
      if (!mounted) return;
      loadAllModels();
      resize();
      sync(true);
      lastFrame = performance.now();
    });
  }

  function bindTab() {
    var btn = document.querySelector('.tab-btn[data-tab="' + TAB_ID + '"]');
    if (!btn) return;
    btn.addEventListener("click", function () {
      requestAnimationFrame(activate);
    });

    var recenter = el("b3d-recenter");
    if (recenter) recenter.addEventListener("click", function () {
      cam.topView = false;
      cam.savedPhi = 0.98;
      cam.rT = Math.max(cur.cols, cur.rows) * 1.16 + 5;
      cam.thetaT = (state.turn === "A" ? 0.85 + Math.PI : 0.85);
      cam.phiT = 0.98;
      cam.targetT.set(0, 0.6, 0);
      var tv = el("b3d-topview");
      if (tv) { tv.textContent = "⤓ Vue de haut"; tv.classList.remove("active"); }
    });

    var topview = el("b3d-topview");
    if (topview) topview.addEventListener("click", function () {
      if (cam.topView) {
        cam.phiT = cam.savedPhi || 0.98;
        cam.topView = false;
        topview.textContent = "⤓ Vue de haut";
        topview.classList.remove("active");
      } else {
        cam.savedPhi = cam.phi;
        cam.phiT = 0.02;
        cam.rT = Math.max(cur.cols, cur.rows) * 1.3 + 3;
        /* Vue de haut : terrain parfaitement droit (axe X horizontal). */
        cam.thetaT = 0;
        cam.topView = true;
        topview.textContent = "◉ Vue 3D";
        topview.classList.add("active");
      }
    });

    var fullscreen = el("b3d-fullscreen");
    if (fullscreen) fullscreen.addEventListener("click", function () {
      var host = el("board3d");
      if (!host) return;
      if (!document.fullscreenElement) {
        document.body.classList.add("bigscreen3d");
        if (host.requestFullscreen) host.requestFullscreen().catch(function () {});
        else if (host.webkitRequestFullscreen) host.webkitRequestFullscreen();
        fullscreen.textContent = "✕ Quitter";
      } else {
        document.body.classList.remove("bigscreen3d");
        if (document.exitFullscreen) document.exitFullscreen();
        fullscreen.textContent = "⛶ Grand écran";
      }
    });
    document.addEventListener("fullscreenchange", function () {
      var fs = el("b3d-fullscreen");
      if (document.fullscreenElement) {
        if (fs) fs.textContent = "✕ Quitter";
      } else {
        document.body.classList.remove("bigscreen3d");
        if (fs) fs.textContent = "⛶ Grand écran";
      }
      if (mounted) { resize(); }
    });

    var stoptimer = el("b3d-stoptimer");
    if (stoptimer) stoptimer.addEventListener("click", function () {
      timerStopped = true;
      stopTurnTimer();
      stoptimer.textContent = "⏸ Arrêté";
    });

    var ability = el("b3d-ability");
    if (ability) ability.addEventListener("click", function () {
      if (typeof selectedTokenId !== "undefined" && selectedTokenId && typeof useAbility === "function") {
        useAbility(selectedTokenId);
      }
      sync(true);
    });
    var next = el("b3d-next");
    if (next) next.addEventListener("click", function () {
      var b = el("next-turn");
      if (b) b.click();
      timerStopped = false;
      var st = el("b3d-stoptimer");
      if (st) st.textContent = "⏸ Stop chrono";
      sync(true);
    });

    var undo = el("b3d-undo");
    if (undo) undo.addEventListener("click", function () {
      var b = el("undo-btn");
      if (b) b.click();
      sync(true);
    });

    var help = el("b3d-help");
    if (help) help.addEventListener("click", function () {
      help.classList.toggle("open");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindTab);
  } else {
    bindTab();
  }

  /* Point d'accès pour les tests et le debug (console navigateur). */
  window.__lux3d = {
    get mounted() { return mounted; },
    get scene() { return scene; },
    get renderer() { return renderer; },
    get camera() { return camera; },
    get cam() { return cam; },
    cameraSide: cameraSide,
    get loadedModels() { return loadedModels; },
    get loadingModels() { return loadingModels; },
    tokenAnimCount: function () {
      var n = 0;
      Object.keys(tokenMeshes).forEach(function (id) {
        var m = tokenMeshes[id];
        if (m && ((m.anim && m.anim.kind !== "idle") || m.walking)) n++;
      });
      return n;
    },
    get cine() { return cine; },
    get rain() { return rain; },
    effectsCount: function () { return effects.length; },
    playAnim: function (kind, detail) {
      detail = detail || {};
      detail.kind = kind;
      try { document.dispatchEvent(new CustomEvent("luxeria:anim", { detail: detail })); } catch (e) {}
    },
    loadAllModels: loadAllModels,
    loadModel: loadModel,
    mount: mount,
    get tokens() { return tokenMeshes; },
    get cells() { return cur; },
    stats: function () {
      if (!renderer) return null;
      var i = renderer.info;
      return {
        drawCalls: i.render.calls,
        triangles: i.render.triangles,
        geometries: i.memory.geometries,
        textures: i.memory.textures,
        tokens: Object.keys(tokenMeshes).length
      };
    },
    sync: function () { sync(true); },
    frame: frame,
    activate: activate
  };

  requestAnimationFrame(frame);
})();
