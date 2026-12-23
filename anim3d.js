/* =========================================================================
   Luxeria — moteur d'animation squelettique (vue 3D)
   -------------------------------------------------------------------------
   Purement visuel : ce fichier ne lit ni ne modifie aucune règle du jeu.

   Ajouter un héros : LuxAnim.define("id", { stance, clips, solids, ... })
   (voir heroes3d.js). Ajouter une animation : une entrée de plus dans `clips`.

   Un clip = { dur, loop, keys:[{ t, ease, ...pose }] } ou { dur, fn(u) }.
   Une pose liste des rotations en degrés [x, y, z] par os :
     hips spine chest neck head | sh ua fa ha (bras) | th sk (jambe)
   Pour les membres : "ua" pose les deux côtés, "uaL"/"uaR" un seul. Les angles
   s'écrivent toujours comme pour le côté gauche, le droit est mis en miroir.
     x < 0 : le membre part vers l'avant      x > 0 : le buste se penche
     z < 0 : le bras descend depuis la T-pose y < 0 (fa) : le coude se plie
   ft : inclinaison du pied par rapport au sol (0 = à plat).
   pos : décalage du bassin. air : hauteur de saut. root : avancée (0 à 1).
   Les pieds sont recalés au sol automatiquement à chaque image.
   cloth : pans de tissu simulés (ressorts), voir `swing` plus bas.
   ========================================================================= */
(function () {
  "use strict";

  var FPS = 30, D2R = Math.PI / 180;
  var DEFS = {}, BAKED = {};
  var LIMB = { sh: "shoulder", ua: "upperArm", fa: "foreArm", ha: "hand", th: "thigh", sk: "shin" };
  var CORE = ["hips", "spine", "chest", "neck", "head"];

  var EASE = {
    lin: function (u) { return u; },
    io: function (u) { return u * u * (3 - 2 * u); },
    in: function (u) { return u * u * u; },
    out: function (u) { return 1 - Math.pow(1 - u, 3); },
    back: function (u) { var c = 1.9; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); }
  };

  /* Pose écrite -> pose complète, côté gauche et droit séparés. */
  function expand(p, base) {
    var o = {}, k;
    if (base) for (k in base) o[k] = base[k];
    for (k in p) {
      if (LIMB[k] || k === "ft") { o[k + "L"] = p[k]; o[k + "R"] = p[k]; }
    }
    for (k in p) if (!LIMB[k] && k !== "ft" && k !== "t" && k !== "ease") o[k] = p[k];
    return o;
  }

  function mix(a, b, u) {
    var o = {}, k;
    for (k in a) o[k] = a[k];
    for (k in b) if (!(k in o)) o[k] = typeof b[k] === "number" ? 0 : [0, 0, 0];
    for (k in o) {
      var va = o[k], vb = k in b ? b[k] : (typeof va === "number" ? 0 : [0, 0, 0]);
      o[k] = typeof va === "number" ? va + (vb - va) * u
        : [va[0] + (vb[0] - va[0]) * u, va[1] + (vb[1] - va[1]) * u, va[2] + (vb[2] - va[2]) * u];
    }
    return o;
  }

  function sampleClip(clip, stance, t) {
    if (clip.fn) return expand(clip.fn(t / clip.dur), stance);
    var ks = clip._k || (clip._k = clip.keys.map(function (k) { return { t: k.t, ease: k.ease || "io", p: expand(k, stance) }; }));
    if (t <= ks[0].t) return ks[0].p;
    for (var i = 1; i < ks.length; i++) {
      if (t <= ks[i].t) return mix(ks[i - 1].p, ks[i].p, EASE[ks[i].ease]((t - ks[i - 1].t) / (ks[i].t - ks[i - 1].t)));
    }
    return ks[ks.length - 1].p;
  }

  /* ---- précalcul : poses -> quaternions, avec contact au sol ---- */
  function bake(THREE, id, bones, order) {
    var def = DEFS[id], out = {}, e = new THREE.Euler(), v = new THREE.Vector3();
    var rest = bones.hips.position.clone();
    var solids = [];
    def.solids.forEach(function (s) {
      (bones[s.b] ? [""] : ["L", "R"]).forEach(function (S) {
        solids.push({ b: bones[s.b + S], p: new THREE.Vector3(S === "R" ? -s.p[0] : s.p[0], s.p[1], s.p[2]), r: s.r || 0 });
      });
    });
    function set(b, r, m) { e.set(r[0] * D2R, r[1] * D2R * m, r[2] * D2R * m, "XYZ"); b.quaternion.setFromEuler(e); }

    Object.keys(def.clips).forEach(function (name) {
      var c = def.clips[name], n = Math.max(2, Math.round(c.dur * FPS) + 1);
      var q = new Float32Array(n * order.length * 4), h = new Float32Array(n * 3), root = new Float32Array(n);
      for (var f = 0; f < n; f++) {
        var p = sampleClip(c, def.stance, c.dur * f / (n - 1));
        order.forEach(function (bn) { bones[bn].quaternion.set(0, 0, 0, 1); });
        CORE.forEach(function (b) { if (p[b]) set(bones[b], p[b], 1); });
        ["L", "R"].forEach(function (S) {
          for (var k in LIMB) if (p[k + S]) set(bones[LIMB[k] + S], p[k + S], S === "L" ? 1 : -1);
          var th = p["th" + S] || [0, 0, 0], sk = p["sk" + S] || [0, 0, 0];
          if (!c.looseFeet) set(bones["foot" + S], [(p["ft" + S] || 0) - (p.hips ? p.hips[0] : 0) - th[0] - sk[0], -th[1], -th[2]], S === "L" ? 1 : -1);
          else set(bones["foot" + S], [p["ft" + S] || 0, 0, 0], 1);
          var pitch = c.looseFeet ? 0 : p["ft" + S] || 0;
          if (pitch > 0) set(bones["toe" + S], [-Math.min(pitch, 40) * 0.8, 0, 0], 1);
        });
        var pos = p.pos || [0, 0, 0];
        bones.hips.position.set(rest.x + pos[0], rest.y, rest.z + pos[2]);
        bones.hips.updateMatrixWorld(true);
        var low = Infinity;
        solids.forEach(function (s) { v.copy(s.p).applyMatrix4(s.b.matrixWorld); low = Math.min(low, v.y - s.r); });
        h[f * 3] = pos[0]; h[f * 3 + 1] = (p.air || 0) + pos[1] - low; h[f * 3 + 2] = pos[2];
        root[f] = p.root || 0;
        order.forEach(function (bn, i) { bones[bn].quaternion.toArray(q, (f * order.length + i) * 4); });
      }
      out[name] = { n: n, q: q, h: h, root: root, dur: c.dur, loop: !!c.loop, marks: c.marks || {} };
    });
    bones.hips.position.copy(rest);
    return out;
  }

  /* ---- versions de couleur : le même modèle, repeint dans la matière ----
     Deux tons par version (parties chaudes / parties froides du héros), du plus
     sombre au plus clair. Le noir et le blanc sont à peine teintés ; `skin: true`
     dans `look` garde la couleur de la peau. Valeurs linéaires. */
  var SKINS = {
    or: {
      warm: [[0.13, 0.045, 0.004], [0.86, 0.42, 0.012], [1, 0.66, 0.1]],
      cool: [[0.1, 0.034, 0.003], [0.74, 0.29, 0.01], [1, 0.72, 0.24]],
      tint: [1, 0.86, 0.56], rim: [0.75, 0.5, 0.14], glow: 0xffc93a
    },
    magenta: {
      warm: [[0.09, 0.002, 0.07], [0.72, 0.012, 0.4], [1, 0.13, 0.62]],
      cool: [[0.025, 0.004, 0.07], [0.25, 0.016, 0.52], [0.6, 0.2, 1]],
      tint: [0.96, 0.8, 1], rim: [0.75, 0.25, 0.8], glow: 0xff3fd0
    },
    violet: {
      warm: [[0.03, 0.004, 0.09], [0.15, 0.022, 0.6], [0.2, 0.12, 0.8]],
      cool: [[0.02, 0.004, 0.07], [0.11, 0.016, 0.45], [0.18, 0.11, 0.74]],
      tint: [0.66, 0.72, 1], rim: [0.45, 0.28, 0.95], glow: 0x9b55ff
    }
  };
  var SKIN_GLSL =
    "if (uSkin > 0.0) {\n" +
    "  vec3 c0 = diffuseColor.rgb;\n" +
    "  float hi = max(c0.r, max(c0.g, c0.b)), lo = min(c0.r, min(c0.g, c0.b)), sat = (hi - lo) / max(hi, 0.001);\n" +
    "  float v = pow(clamp(mix(hi, dot(c0, vec3(0.3, 0.59, 0.11)), 0.45), 0.0, 1.0), 0.4545);\n" +
    "  float side = smoothstep(-0.12, 0.12, (c0.r - c0.b) / max(hi, 0.001));\n" +
    "  vec3 a = mix(uTone[3], uTone[0], side), b = mix(uTone[4], uTone[1], side), c = mix(uTone[5], uTone[2], side);\n" +
    "  vec3 ramp = v < 0.55 ? mix(a, b, smoothstep(0.08, 0.55, v)) : mix(b, c, smoothstep(0.55, 1.0, v));\n" +
    /* équipe violette : les pastels roses du héros glissent vers le lilas */
    "  vec3 soft = uSkin > 1.5 ? mix(c0, vec3(c0.g, c0.g * 0.8, max(c0.r, c0.b)) * 0.85, smoothstep(0.0, 0.06, c0.b - c0.g) * step(c0.g, c0.r)) : c0;\n" +
    "  vec3 res = mix(soft * uTone[6], ramp, smoothstep(mix(0.2, 0.46, v), mix(0.45, 0.76, v), sat) * smoothstep(0.2, 0.36, v));\n" +
    /* peau : teintes orangées, ni roses ni jaunes */
    "  float hue = (c0.g - c0.b) / max(hi - lo, 0.001);\n" +
    "  float skin = uKeep * step(c0.g, c0.r) * smoothstep(-0.14, -0.04, hue) * (1.0 - smoothstep(0.42, 0.54, hue)) * smoothstep(0.2, 0.35, sat);\n" +
    "  diffuseColor.rgb = mix(c0, mix(res, c0, skin), min(uSkin, 1.0));\n" +
    "}\n";

  /* ---- matière cartoon : liseré de lumière, flash d'impact, échauffement ---- */
  function heroMaterial(src, def, THREE) {
    var m = src.clone(), u = { uFlash: { value: 0 }, uHeat: { value: 0 }, uTime: { value: 0 } };
    var look = def.look || {};
    if (look.metal !== undefined) m.metalness = look.metal;
    if (look.tint) m.color.setRGB(look.tint[0], look.tint[1], look.tint[2]);
    if (look.rough !== undefined) m.roughness = look.rough;
    u.uRim = { value: m.color.clone().setRGB.apply(m.color.clone(), look.rim || [0.5, 0.6, 0.9]) };
    u.uHeatCol = { value: m.color.clone().setRGB.apply(m.color.clone(), look.heat || [1, 0.35, 0.05]) };
    u.uSat = { value: look.saturation || 1 };
    u.uSkin = { value: 0 };
    u.uKeep = { value: look.skin ? 1 : 0 };
    u.uTone = { value: [0, 1, 2, 3, 4, 5, 6].map(function () { return new THREE.Vector3(); }) };
    m.onBeforeCompile = function (sh) {
      for (var k in u) sh.uniforms[k] = u[k];
      sh.fragmentShader = "uniform float uFlash,uHeat,uTime,uSat,uSkin,uKeep;uniform vec3 uRim,uHeatCol,uTone[7];\n" + sh.fragmentShader
        .replace("#include <map_fragment>", "#include <map_fragment>\n" + SKIN_GLSL)
        .replace("#include <output_fragment>",
        "float lxF = 1.0 - saturate(dot(normalize(vViewPosition), normal));\n" +
        "float lxL = dot(outgoingLight, vec3(0.299,0.587,0.114));\n" +
        "outgoingLight = max(vec3(0.0), mix(vec3(lxL), outgoingLight, uSat));\n" +
        "outgoingLight += uRim * pow(lxF, 3.0) * (0.55 + 0.45 * normal.y);\n" +
        "outgoingLight += uHeatCol * uHeat * (pow(lxF, 1.6) * 1.5 + 0.12) * (0.8 + 0.2 * sin(uTime * 14.0));\n" +
        "outgoingLight = mix(outgoingLight, vec3(1.0, 0.93, 0.86), uFlash);\n#include <output_fragment>");
    };
    m.customProgramCacheKey = function () { return "lux-hero"; };
    m.userData = { u: u };
    return m;
  }

  /* ---- tissu : chaque pan est un pendule à ressort, poussé par les jambes ----
     { b: os, tip: [x,y,z] vers l'ourlet, legs: "LR", push: fn(cuisse, genou) -> degrés d'ouverture,
       k: raideur, c: amorti, max: écart maximal en degrés }. L'inertie du
     déplacement et des vrilles fait voler la robe sans animation dédiée. */
  function makeCloth(THREE, actor) {
    var V = THREE.Vector3;
    return (actor.def.cloth || []).map(function (c) {
      var tip = new V().fromArray(c.tip), out = new V(tip.x, 0, tip.z).normalize();
      if (c.out) out.fromArray(c.out).normalize();
      return { c: c, b: actor.bones[c.b], len: tip.length(), dir: tip.clone().normalize(), ax: new V(0, -1, 0).cross(out).normalize(),
        p: new V(), v: new V(), on: false, t: new V(), w: new V(), q: new THREE.Quaternion(), q2: new THREE.Quaternion() };
    });
  }

  function swing(actor, dt) {
    var B = actor.bones, R2D = 114.592;
    B.hips.updateWorldMatrix(true, false);
    var floor = actor.root.matrixWorld.elements[13] + 0.03;
    actor.cloth.forEach(function (s) {
      var par = s.b.parent, open = 0;
      par.updateWorldMatrix(false, false);
      (s.c.legs || "").split("").forEach(function (S) {
        var th = B["thigh" + S].quaternion, sk = B["shin" + S].quaternion;
        open = Math.max(open, s.c.push(Math.asin(Math.max(-1, Math.min(1, th.x))) * R2D, Math.asin(Math.max(-1, Math.min(1, sk.x))) * R2D));
      });
      s.q.setFromAxisAngle(s.ax, open * D2R);
      s.t.copy(s.dir).applyQuaternion(s.q).multiplyScalar(s.len).add(s.b.position).applyMatrix4(par.matrixWorld);
      if (!s.on || s.p.distanceTo(s.t) > 0.9) { s.p.copy(s.t); s.v.set(0, 0, 0); s.on = true; }
      for (var left = Math.min(dt, 0.1); left > 1e-5; left -= 0.017) {
        var h = Math.min(left, 0.017);
        s.w.copy(s.t).sub(s.p).multiplyScalar((s.c.k || 150) * h);
        s.v.add(s.w).multiplyScalar(Math.exp(-(s.c.c || 11) * h));
        s.p.addScaledVector(s.v, h);
      }
      if (s.p.y < floor) s.p.y = floor;
      s.w.copy(s.p); par.worldToLocal(s.w); s.w.sub(s.b.position).normalize();
      s.t.copy(s.dir).applyQuaternion(s.q);
      s.q2.setFromUnitVectors(s.t, s.w);                       // écart dû à l'inertie, borné
      var a = 2 * Math.acos(Math.min(1, Math.abs(s.q2.w))), m = (s.c.max || 35) * D2R;
      if (a > m) s.q2.slerp(s.q2.clone().identity(), 1 - m / a);
      s.b.quaternion.copy(s.q2).multiply(s.q);
    });
  }

  /* ---- acteur : une copie animable d'un héros ---- */
  function Actor(THREE, source, id, skin) {
    var def = DEFS[id], self = this, bones = {}, mat = null;
    this.id = id; this.def = def; this.bones = bones;
    this.root = source.clone(true);
    this.root.traverse(function (o) { if (o.isBone) bones[o.name] = o; });
    var srcSkins = [];
    source.traverse(function (o) { if (o.isSkinnedMesh) srcSkins.push(o); });
    var i = 0;
    this.root.traverse(function (o) {
      if (!o.isSkinnedMesh) return;
      var s = srcSkins[i++];
      o.skeleton = new s.skeleton.constructor(s.skeleton.bones.map(function (b) { return bones[b.name]; }), s.skeleton.boneInverses);
      o.bindMatrix.copy(s.bindMatrix); o.bindMatrixInverse.copy(s.bindMatrixInverse);
      o.material = mat = heroMaterial(s.material, def, THREE);
      o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true;
      o.userData.shared = true;           // géométrie partagée : jamais libérée ici
      self.mesh = o;
    });
    this.u = mat.userData.u; this.mat = mat;
    this.setSkin(skin);
    this.order = Object.keys(bones);
    this.rest = bones.hips.position.clone();
    this.clips = BAKED[id] || (BAKED[id] = bake(THREE, id, bones, this.order));
    this.name = "idle"; this.t = Math.random() * this.clips.idle.dur; this.rate = 1;
    this.fade = 1; this.fadeDur = 0.2; this.rootF = 0; this.done = false; this.onMark = null;
    var N = this.order.length;
    this.from = new Float32Array(N * 4); this.now = new Float32Array(N * 4);
    this.hFrom = [0, 0, 0]; this.hNow = [0, 0, 0];
    this.cloth = makeCloth(THREE, this);
    this.update(0);
  }

  /* skin : "or", "violet" (équipes), "magenta" (menu Champions), ou rien pour les couleurs d'origine. */
  Actor.prototype.setSkin = function (skin) {
    var s = SKINS[skin], look = this.def.look || {}, u = this.u;
    this.skin = s ? skin : null;
    this.glow = s ? s.glow : look.glow;
    u.uSkin.value = s ? (skin === "violet" ? 2 : 1) : 0;
    u.uRim.value.setRGB.apply(u.uRim.value, s ? s.rim : look.rim || [0.5, 0.6, 0.9]);
    if (s) s.warm.concat(s.cool, [s.tint]).forEach(function (c, i) { u.uTone.value[i].fromArray(c); });
  };

  Actor.prototype.play = function (name, o) {
    o = o || {};
    if (!this.clips[name]) return false;
    if (this.name === name && this.clips[name].loop && !o.restart) return true;
    this.from.set(this.now); this.hFrom = this.hNow.slice();
    this.name = name; this.t = o.at || 0; this.rate = o.rate || 1; this.done = false;
    this.fade = 0; this.fadeDur = o.fade !== undefined ? o.fade : 0.16;
    this.onMark = o.onMark || null;
    return true;
  };

  function slerpFlat(o, i, a, b, bi, ci, u, v) {
    /* interpolation normalisée : suffisante entre deux images à 30 i/s */
    var x = b[bi] * (1 - u) + b[ci] * u, y, z, w, d = b[bi] * b[ci] + b[bi + 1] * b[ci + 1] + b[bi + 2] * b[ci + 2] + b[bi + 3] * b[ci + 3], s = d < 0 ? -1 : 1;
    x = b[bi] * (1 - u) + s * b[ci] * u; y = b[bi + 1] * (1 - u) + s * b[ci + 1] * u; z = b[bi + 2] * (1 - u) + s * b[ci + 2] * u; w = b[bi + 3] * (1 - u) + s * b[ci + 3] * u;
    if (v < 1) {
      d = a[i] * x + a[i + 1] * y + a[i + 2] * z + a[i + 3] * w; s = d < 0 ? -1 : 1;
      x = a[i] * (1 - v) + s * x * v; y = a[i + 1] * (1 - v) + s * y * v; z = a[i + 2] * (1 - v) + s * z * v; w = a[i + 3] * (1 - v) + s * w * v;
    }
    d = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
    o[i] = x * d; o[i + 1] = y * d; o[i + 2] = z * d; o[i + 3] = w * d;
  }

  /* dist : distance parcourue (cases). Pour la marche, c'est elle qui fait
     avancer le cycle, donc les pieds ne patinent pas. */
  Actor.prototype.update = function (dt, dist) {
    var c = this.clips[this.name], stride = this.def.stride && this.def.stride[this.name], t0 = this.t;
    this.t += stride ? (dist || 0) / stride * c.dur : dt * this.rate;
    if (c.loop) this.t %= c.dur;
    else if (this.t >= c.dur) { this.t = c.dur; this.done = true; }
    if (this.onMark) for (var k in c.marks) if (t0 <= c.marks[k] && this.t > c.marks[k]) this.onMark(k);
    this.fade = Math.min(1, this.fade + (this.fadeDur > 0 ? dt / this.fadeDur : 1));
    var v = EASE.io(this.fade), x = this.t / c.dur * (c.n - 1), f = Math.min(c.n - 2, Math.floor(x)), u = x - f, N = this.order.length, i;
    for (i = 0; i < N; i++) {
      slerpFlat(this.now, i * 4, this.from, c.q, (f * N + i) * 4, ((f + 1) * N + i) * 4, u, v);
      this.bones[this.order[i]].quaternion.fromArray(this.now, i * 4);
    }
    for (i = 0; i < 3; i++) {
      var h = c.h[f * 3 + i] * (1 - u) + c.h[f * 3 + 3 + i] * u;
      this.hNow[i] = this.hFrom[i] * (1 - v) + h * v;
    }
    this.bones.hips.position.set(this.rest.x + this.hNow[0], this.rest.y + this.hNow[1], this.rest.z + this.hNow[2]);
    this.rootF = c.root[f] * (1 - u) + c.root[f + 1] * u;
    if (this.cloth.length) swing(this, dt);
    this.u.uTime.value += dt;
  };

  Actor.prototype.dispose = function () { this.mat.dispose(); this.mesh.skeleton.dispose(); };

  window.LuxAnim = {
    define: function (id, def) { def.stance = expand(def.stance); DEFS[id] = def; },
    has: function (id) { return !!DEFS[id]; },
    def: function (id) { return DEFS[id]; },
    create: function (THREE, source, id, skin) { return new Actor(THREE, source, id, skin); },
    skins: Object.keys(SKINS),
    ease: EASE
  };
})();
