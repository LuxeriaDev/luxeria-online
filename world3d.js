/* =========================================================================
   Luxeria — les mondes autour du plateau (visuel seulement)
   -------------------------------------------------------------------------
   Chaque monde est un fichier `mondes/<nom>.glb` fabriqué par `tools/mondes/` :
   géométrie à facettes et lumière déjà calculée (soleil, ciel, rebonds). Ici on
   l'affiche, on le fait vivre (vent, eau, nuages, oiseaux, poussières) et on
   l'efface là où il cacherait le plateau.
   Ne lit aucun état, ne décide d'aucune règle.

   LuxWorld.create(THREE, nom, {cols, rows}) -> { group, ready, tick, tint, dispose }
   ========================================================================= */
(function () {
  "use strict";

  var THREE = null, VERSION = 1;

  /* Lumière de chaque monde. `soleil` est la direction utilisée pendant la cuisson (tools/mondes) :
     la changer ici sans refaire le monde fausserait les ombres (un test le vérifie). */
  /* grand : d'où regarder (angle depuis le centre du plateau) pour avoir son plus beau décor derrière les champions */
  var MONDES = {
    vallee: {
      grand: 3.9, soleil: [-0.55, 0.74, -0.38], sc: [1, 0.90, 0.72], si: 1.62, ciel: 0.69,
      haut: 0x2f86d8, milieu: 0x8fd0f5, bas: 0xdff2f2, halo: 0xfff0c8,
      brume: 0xa9d8ee, brumeS: 0xfff2d2, dens: 0.0048, depart: 58, base: -8, chute: 0.030,
      vent: [0.10, 0.05], facettes: 0.17, poudre: ["pollen", 90], oiseaux: 9, rayons: [6, 0.016]
    },
    royaume: {
      grand: 3.9, soleil: [-0.62, 0.52, 0.42], sc: [1, 0.80, 0.55], si: 1.80, ciel: 0.80,
      haut: 0x4a5fb8, milieu: 0xe8a0a8, bas: 0xffd9a0, halo: 0xffe2a0,
      brume: 0xe2a6a4, brumeS: 0xffdf9e, dens: 0.0046, depart: 52, base: -10, chute: 0.028,
      vent: [0.10, 0.04], facettes: 0.045, poudre: ["petale", 70], oiseaux: 7, rayons: [6, 0.016]
    },
    foret: {
      grand: 3.95, soleil: [-0.42, 0.84, -0.34], sc: [1, 0.93, 0.66], si: 2.07, ciel: 0.69,
      haut: 0x1c5a50, milieu: 0x4fa08a, bas: 0x9fd8b8, halo: 0xf4ffc8,
      brume: 0x3f8f80, brumeS: 0xc4e8a4, dens: 0.0120, depart: 26, base: -4, chute: 0.040,
      vent: [0.05, 0.03], facettes: 0.20, poudre: ["luciole", 110], oiseaux: 0, rayons: [22, 0.045]
    },
    arene: {
      grand: 3.85, soleil: [-0.50, 0.70, 0.50], sc: [1, 0.76, 0.66], si: 1.60, ciel: 0.70,
      haut: 0x180b34, milieu: 0x6a2a78, bas: 0xe8705a, halo: 0xffb27a,
      brume: 0x5a2a66, brumeS: 0xd86a6a, dens: 0.0085, depart: 34, base: -12, chute: 0.030,
      vent: [0.08, 0.03], facettes: 0.07, poudre: ["braise", 120], oiseaux: 0, lune: [0.52, 0.42, 0.74, 0.20], etoiles: 0.8
    },
    /* accueil du jeu : vu d'un seul côté, ses nuages se bercent au lieu de tourner */
    sanctuaire: {
      soleil: [-0.72, 0.52, 0.34], sc: [1, 0.84, 0.62], si: 1.70, ciel: 0.80, berce: true, serre: 4.5,
      haut: 0x2a5fc4, milieu: 0x7cc2f4, bas: 0xffe0c4, halo: 0xfff0cf,
      brume: 0x9fc6f0, brumeS: 0xffe0c0, dens: 0.0050, depart: 34, base: -8, chute: 0.045,
      vent: [0.09, 0.05], facettes: 0.07, poudre: ["eclat", 70], oiseaux: 6
    }
  };

  /* ---------------- valeurs partagées par toutes les matières ---------------- */

  var U = null;
  function uniforms() {
    if (U) return U;
    var V3 = THREE.Vector3, V4 = THREE.Vector4;
    U = {
      uTemps: { value: 0 }, uSoleil: { value: new V3(0, 1, 0) }, uSC: { value: new V3(1, 1, 1) }, uCiel: { value: new V3(1, 1, 1) }, uEch: { value: 2.6 },
      uBrume: { value: new V3() }, uBrumeS: { value: new V3() }, uAir: { value: new V4(0.006, 40, -6, 0.03) },
      uTable: { value: new V4(7.5, 5, 0.6, 0) }, uVent: { value: new THREE.Vector2(0.1, 0.05) }, uEclat: { value: 1 }, uFoule: { value: 0 }, uFac: { value: 0.1 },
      /* couleurs du ciel, reflétées par les champions (anim3d.js) */
      uHaut: { value: new V3(0.10, 0.28, 0.62) }, uMilieu: { value: new V3(0.42, 0.66, 0.86) }, uBas: { value: new V3(0.80, 0.78, 0.70) }
    };
    return U;
  }
  function lin(hex) { var c = new THREE.Color(hex).convertSRGBToLinear(); return new THREE.Vector3(c.r, c.g, c.b); }

  /* Brume : dense au loin et dans les creux, dorée du côté du soleil. */
  var BRUME = [
    "uniform vec3 uBrume, uBrumeS, uSoleil; uniform vec4 uAir;",
    "vec3 luxBrume(vec3 c, vec3 P){ vec3 d = P - cameraPosition; float L = length(d); vec3 v = d / max(L, 0.001);",
    "  float h = exp(-max(P.y - uAir.z, 0.0) * uAir.w), q = max(L - uAir.y, 0.0) * uAir.x;",
    "  float f = (1.0 - exp(-q * (0.35 + 1.25 * h)));",
    "  return mix(c, mix(uBrume, uBrumeS, pow(max(dot(v, uSoleil), 0.0), 5.0) * 0.75), f); }"
  ].join("\n");

  /* Tout ce qui passerait devant le plateau s'efface en pointillé très fin. */
  var COUPE = [
    "#ifdef COUPE",
    "uniform vec4 uTable;",
    "void luxCoupe(vec3 P){ vec3 r = P - cameraPosition; if (uTable.w > 0.5 && r.y < -0.001) { float t = (uTable.z - cameraPosition.y) / r.y;",
    "  if (t > 1.0) { vec2 q = abs(cameraPosition.xz + r.xz * t) - uTable.xy; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0), k = 1.0 - smoothstep(1.1, 1.9, d);",
    "    if (k > 0.02 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < k) discard; } } }",
    "#endif"
  ].join("\n");

  var VERT = [
    "attribute vec4 _teinte; attribute vec4 _lueur; varying vec3 vP; varying vec4 vT, vG; uniform float uTemps; uniform vec2 uVent;",
    "#ifdef FEUILLE\nvarying vec3 vN;\n#endif",
    "void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vT = _teinte; vG = _lueur;",
    "#ifdef FEUILLE",
    "  float a = sin(uTemps * 1.25 + w.x * 0.33 + w.z * 0.27) + 0.45 * sin(uTemps * 2.9 + w.x * 1.7 - w.z * 1.3), b = cos(uTemps * 1.05 - w.x * 0.21 + w.z * 0.4);",
    "  w.xyz += vec3(uVent.x * a, uVent.y * 0.5 * (a + b), uVent.y * b) * _lueur.a * _lueur.a; vN = normalize(mat3(modelMatrix) * normal);",
    "#endif",
    "  vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }"
  ].join("\n");

  var FRAG = [
    "varying vec3 vP; varying vec4 vT, vG; uniform vec3 uSC, uCiel; uniform float uEch, uTemps, uEclat, uFac;",
    BRUME, COUPE,
    /* taille : petites facettes irrégulières, nettes de près, effacées au loin */
    "float luxTri(vec2 p){ p += 0.24 * sin(p.yx * 1.3 + vec2(0.7, 2.1)); vec2 q = vec2(p.x + p.y * 0.577, p.y * 1.155), i = floor(q), f = q - i; return fract(sin(dot(i + step(1.0, f.x + f.y) * 0.5, vec2(12.9898, 78.233))) * 43758.5453) - 0.5; }",
    "#ifdef FEUILLE\nvarying vec3 vN;\n#endif",
    "void main(){",
    "#ifdef COUPE\n  luxCoupe(vP);\n#endif",
    "  vec3 a = vT.rgb * vT.rgb * (vT.rgb * 0.305 + 0.695), N = normalize(cross(dFdx(vP), dFdy(vP))), V = normalize(cameraPosition - vP); if (dot(N, V) < 0.0) N = -N;",
    "  vec3 g = vG.rgb * vG.rgb * uEch * uCiel;",
    "#ifdef FEUILLE",
    "  vec3 S = normalize(vN), M = normalize(mix(S, N, 0.38)); float nl = dot(M, uSoleil), d = vT.a * (max(nl, 0.0) * 0.86 + 0.14 * max(nl * 0.5 + 0.5, 0.0));",
    /* feuilles à contre-jour : la lumière les traverse */
    "  float tr = vT.a * pow(max(dot(-V, uSoleil), 0.0), 3.0) * 0.9 * _S; vec3 c = a * (uSC * d + g * (0.92 + 0.16 * M.y)) + a * vec3(1.15, 1.2, 0.5) * uSC * tr;",
    "#else",
    "  vec3 nA = abs(N); vec2 pd = nA.y > 0.5 ? vP.xz : nA.x > nA.z ? vP.zy : vP.xy; a *= 1.0 + uFac * (luxTri(pd * 0.55) * 1.25 + luxTri(pd * 1.7 + 4.0) * 0.85) * smoothstep(64.0, 12.0, distance(cameraPosition, vP));",
    "  float d = vT.a * max(dot(N, uSoleil), 0.0); vec3 c = a * (uSC * d + g * (0.88 + 0.20 * N.y)); c += a * vG.a * uEclat * 5.0;",
    /* arêtes rasantes : un peu de ciel accroché à la pierre */
    "  c += g * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0) * 0.10;",
    "#endif",
    "  gl_FragColor = vec4(luxBrume(c, vP), 1.0);",
    "#include <tonemapping_fragment>\n#include <encodings_fragment>",
    "}"
  ].join("\n").replace("* _S;", "* vG.a;");

  /* Eau : facettes qui ondulent, écume au bord, éclats de soleil. w (vG.a) = profondeur, 0 au rivage. */
  var EAU = [
    "varying vec3 vP; varying vec4 vT, vG; uniform vec3 uSC, uCiel, uHaut; uniform float uEch, uTemps;",
    BRUME, COUPE,
    "vec2 h2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }",
    /* cellules : distance au bord, donne des vaguelettes à facettes */
    "vec3 cel(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0; vec2 m = vec2(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = h2(i + g); o = 0.5 + 0.42 * sin(uTemps * 0.9 + 6.2831 * o); vec2 r = g + o - f; float d = dot(r, r); if (d < a) { b = a; a = d; m = h2(i + g + 7.3); } else if (d < b) b = d; } return vec3(sqrt(b) - sqrt(a), m); }",
    "void main(){",
    "#ifdef COUPE\n  luxCoupe(vP);\n#endif",
    "  vec3 a = vT.rgb * vT.rgb, V = normalize(cameraPosition - vP), q = cel(vP.xz * 0.62), q2 = cel(vP.xz * 1.9 + 3.1); float loin = smoothstep(90.0, 20.0, distance(cameraPosition, vP));",
    "  vec3 N = normalize(vec3((q.y - 0.5) * 0.10 + (q2.y - 0.5) * 0.16 * loin, 1.0, (q.z - 0.5) * 0.10 + (q2.z - 0.5) * 0.16 * loin)); float F = 0.04 + 0.96 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);",
    "  vec3 g = vG.rgb * vG.rgb * uEch * uCiel, c = a * (uSC * vT.a * 0.55 + g * 0.8); c = mix(c, uHaut * uCiel, F * 0.75);",
    "  vec3 R = reflect(-V, N); c += uSC * vT.a * pow(max(dot(R, uSoleil), 0.0), 90.0) * 2.4;",
    "  float re = (1.0 - smoothstep(0.0, 0.09, q2.x)) * smoothstep(0.42, 0.72, 0.5 + 0.5 * sin(vP.x * 0.41 + uTemps * 0.35 + 2.0 * sin(vP.z * 0.33 - uTemps * 0.2))); c += re * 0.13 * loin * (uSC * vT.a + g);",
    "  float bord = vG.a + (q2.x - 0.3) * 0.16 + 0.03 * sin(uTemps * 1.4 + vP.x * 1.3 + vP.z); float e = smoothstep(0.26, 0.10, bord) * 0.85 + smoothstep(0.05, 0.02, abs(bord - 0.42)) * 0.35 * loin;",
    "  c = mix(c, (uSC * vT.a * 0.75 + g) * 0.82, clamp(e, 0.0, 1.0));",
    "  gl_FragColor = vec4(luxBrume(c, vP), 1.0);",
    "#include <tonemapping_fragment>\n#include <encodings_fragment>",
    "}"
  ].join("\n");

  /* Chutes d'eau : w (vG.a) = avancement du haut vers le bas. */
  var CHUTE = [
    "varying vec3 vP; varying vec4 vT, vG; uniform vec3 uSC, uCiel; uniform float uEch, uTemps;",
    BRUME, COUPE,
    "float h1(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }",
    "float bn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }",
    "void main(){",
    "#ifdef COUPE\n  luxCoupe(vP);\n#endif",
    "  float s = dot(vP.xz, vec2(0.83, 0.56)), n = bn(vec2(s * 3.4, vP.y * 0.55 + uTemps * 3.4)), m = bn(vec2(s * 9.0 + 4.0, vP.y * 1.1 + uTemps * 5.0)); vec3 g = vG.rgb * vG.rgb * uEch * uCiel;",
    "  float k = smoothstep(0.30, 0.85, n * 0.65 + m * 0.45 + vG.a * 0.25); vec3 c = mix(vec3(0.16, 0.50, 0.60), vec3(0.93, 0.98, 1.0), k) * (uSC * (0.25 + 0.5 * vT.a) + g * 0.9);",
    "  gl_FragColor = vec4(luxBrume(c, vP), 1.0);",
    "#include <tonemapping_fragment>\n#include <encodings_fragment>",
    "}"
  ].join("\n");

  /* Feu des vasques : w (vG.a) = hauteur dans la flamme. La pointe danse, la base reste posée. */
  var FEU_V = [
    "attribute vec4 _teinte; attribute vec4 _lueur; varying vec3 vP; varying vec4 vT, vG; uniform float uTemps;",
    "void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vT = _teinte; vG = _lueur; float k = _lueur.a * _lueur.a, p = floor(w.x * 0.7) * 1.7 + floor(w.z * 0.7) * 2.3;",
    "  w.x += k * (sin(uTemps * 7.0 + p + w.y * 3.0) * 0.16 + sin(uTemps * 13.0 + p * 2.0) * 0.07); w.z += k * cos(uTemps * 6.1 + p * 1.3 + w.y * 2.6) * 0.15; w.y += k * (0.20 * sin(uTemps * 9.0 + p) + 0.10 * sin(uTemps * 17.0 + p * 3.0));",
    "  vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }"
  ].join("\n");
  var FEU = "varying vec3 vP; varying vec4 vT, vG; uniform float uEclat;" + BRUME + "\n" + COUPE + "\nvoid main(){\n#ifdef COUPE\n luxCoupe(vP);\n#endif\n vec3 c = mix(vec3(2.6, 1.55, 0.42), mix(vec3(2.1, 0.55, 0.06), vec3(1.0, 0.10, 0.02), smoothstep(0.45, 1.0, vG.a)), smoothstep(0.05, 0.5, vG.a)) * mix(vec3(1.0), vT.rgb * 1.6, 0.55); gl_FragColor = vec4(luxBrume(c * uEclat, vP), 1.0);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}";

  /* Lave ou énergie : croûte sombre fendue de lumière. w = 0 au bord, 1 au large ; la teinte vient du monde. */
  var LAVE = [
    "varying vec3 vP; varying vec4 vT, vG; uniform float uTemps, uEclat;", BRUME, COUPE,
    "vec2 h2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }",
    "vec2 cel(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0, m = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), h = h2(i + g), o = 0.5 + 0.40 * sin(uTemps * 0.22 + 6.2831 * h), r = g + o - f; float d = dot(r, r); if (d < a) { b = a; a = d; m = h.x; } else if (d < b) b = d; } return vec2(sqrt(b) - sqrt(a), m); }",
    "void main(){",
    "#ifdef COUPE\n  luxCoupe(vP);\n#endif",
    "  vec2 q = cel(vP.xz * 0.46 + vec2(uTemps * 0.03, 0.0)), k = cel(vP.xz * 1.35 - vec2(uTemps * 0.05)); float f = exp(-q.x * 7.0) + 0.42 * exp(-k.x * 9.0) * smoothstep(0.55, 0.1, q.x), r = 0.72 + 0.28 * sin(uTemps * 1.1 + vP.x * 0.35 + vP.z * 0.27);",
    "  vec3 a = vT.rgb * vT.rgb, c = a * (0.10 + 0.08 * q.y) + a * a * 0.2 + (a * 2.6 + vec3(0.9, 0.55, 0.25) * a * f) * f * r * 1.5 * uEclat; c += a * smoothstep(0.35, 0.0, vG.a) * 0.9 * r;",
    "  gl_FragColor = vec4(luxBrume(c, vP), 1.0);",
    "#include <tonemapping_fragment>\n#include <encodings_fragment>", "}"
  ].join("\n");

  /* Âmes des gradins : silhouettes de lumière qui se balancent, chacune à son rythme. */
  var AME_V = "attribute vec4 _teinte; attribute vec4 _lueur; varying vec3 vP; varying vec4 vT, vG; uniform float uTemps, uFoule; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vT = _teinte; vG = _lueur; float p = _lueur.a * 47.0, h = max(0.0, sin(uTemps * (1.6 + fract(p) * 1.4) + p)); w.y += h * h * (0.10 + 0.55 * uFoule); w.x += sin(uTemps * 0.9 + p) * 0.05; vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
  var AME = "varying vec3 vP; varying vec4 vT, vG; uniform float uTemps, uEclat;" + BRUME + "\n" + COUPE + "\nvoid main(){\n#ifdef COUPE\n luxCoupe(vP);\n#endif\n vec3 N = normalize(cross(dFdx(vP), dFdy(vP))), V = normalize(cameraPosition - vP); float f = pow(max(1.0 - abs(dot(N, V)), 0.0), 1.6), r = 0.75 + 0.25 * sin(uTemps * 1.3 + vG.a * 60.0); vec3 a = vT.rgb * vT.rgb; gl_FragColor = vec4(luxBrume(a * (0.45 + 1.5 * f) * r * uEclat, vP), 0.30 + 0.45 * f);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}";

  var GENRES = { feuille: 1, eau: 1, chute: 1, feu: 1, lave: 1, ame: 1 };

  function matiere(genre, coupe, extra) {
    var D = {}; if (coupe) D.COUPE = 1; if (genre === "feuille") D.FEUILLE = 1;
    var m = new THREE.ShaderMaterial({ defines: D, vertexShader: genre === "feu" ? FEU_V : genre === "ame" ? AME_V : VERT, fragmentShader: { eau: EAU, chute: CHUTE, feu: FEU, lave: LAVE, ame: AME }[genre] || FRAG, side: genre === "feuille" || genre === "chute" || genre === "feu" ? THREE.DoubleSide : THREE.FrontSide, extensions: { derivatives: true } });
    if (genre === "ame") { m.transparent = true; m.depthWrite = false; m.blending = THREE.AdditiveBlending; }
    Object.keys(uniforms()).forEach(function (k) { m.uniforms[k] = U[k]; });
    Object.keys(extra || {}).forEach(function (k) { m.uniforms[k] = extra[k]; });
    return m;
  }

  /* ---------------- ciel ---------------- */

  function ciel(T) {
    var u = { uHaut: { value: lin(T.haut) }, uMilieu: { value: lin(T.milieu) }, uBas: { value: lin(T.bas) }, uHalo: { value: lin(T.halo) }, uNuit: { value: 0 }, uSoir: { value: 0 }, uSoleil: U.uSoleil, uTemps: U.uTemps, uBrume: U.uBrume };
    var m = new THREE.ShaderMaterial({
      uniforms: u, side: THREE.BackSide, depthWrite: false,
      vertexShader: "varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }",
      fragmentShader: [
        "varying vec3 vD; uniform vec3 uHaut, uMilieu, uBas, uHalo, uSoleil, uBrume; uniform float uNuit, uSoir, uTemps;",
        "float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }",
        "void main(){ vec3 d = normalize(vD); float y = d.y * SERRE; vec3 c = y > 0.0 ? mix(uMilieu, uHaut, pow(min(y * 1.25, 1.0), 0.62)) : uMilieu; c = mix(uBas, c, smoothstep(-0.02, 0.26, y)); c = mix(uBrume, c, smoothstep(-0.10, 0.05, y));",
        "  float s = max(dot(d, uSoleil), 0.0); c += uHalo * (pow(s, 7.0) * 0.20 + pow(s, 60.0) * 0.45 + smoothstep(0.9993, 0.9997, s) * 9.0) * (1.0 - uNuit);",
        "  LUNE",
        "  c = mix(c, mix(vec3(0.85, 0.24, 0.07), vec3(0.06, 0.025, 0.12), smoothstep(-0.05, 0.6, y)), uSoir * 0.85); c = mix(c, mix(vec3(0.020, 0.030, 0.085), vec3(0.004, 0.006, 0.026), smoothstep(0.0, 0.7, y)), uNuit);",
        "  vec3 q = floor(d * 150.0); float e = h(q); c += step(0.9972, e) * smoothstep(0.55, 0.0, length(fract(d * 150.0) - 0.5)) * (0.5 + 0.5 * sin(uTemps * 2.0 + e * 900.0)) * smoothstep(0.02, 0.3, y) * max(uNuit, ETOILES) * 1.6;",
        "  gl_FragColor = vec4(c, 1.0);",
        "#include <tonemapping_fragment>\n#include <encodings_fragment>",
        "}"
      ].join("\n").replace("SERRE", (T.serre || 1).toFixed(1)).replace("ETOILES", (T.etoiles || 0).toFixed(1)).replace("LUNE", T.lune ? "vec3 L = normalize(vec3(" + T.lune.slice(0, 3).map(function (v) { return v.toFixed(3); }).join(",") + ")); vec3 lx = normalize(cross(L, vec3(0.0, 1.0, 0.0))), ly = cross(lx, L); vec2 m = vec2(dot(d, lx), dot(d, ly)) / " + T.lune[3].toFixed(3) + "; float r2 = dot(m, m), fr = m.x * 0.62 + m.y * 0.35 + 0.05 * sin(m.y * 9.0) - 0.34; if (dot(d, L) > 0.0) { c += vec3(0.75, 0.42, 0.95) * exp(-max(sqrt(r2) - 1.0, 0.0) * 3.2) * 0.16 * step(1.0, r2); if (r2 < 1.0 && (fr < -0.03 || fr > 0.05)) { vec3 n = vec3(m, sqrt(1.0 - r2)); float o = 0.5 + 0.5 * sin(m.x * 11.0 + sin(m.y * 7.0) * 2.0) * sin(m.y * 9.0 - m.x * 3.0), l = max(dot(n, normalize(vec3(-0.55, 0.35, 0.62))), 0.0); c = mix(c, vec3(1.0, 0.80, 0.86) * (0.16 + 0.95 * l) * (0.80 + 0.20 * o), 0.94 * (1.0 - uNuit * 0.4)); } }" : "")
    });
    var s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m); s.frustumCulled = false; s.renderOrder = 10; s.raycast = function () {}; s.userData.u = u;
    return s;
  }

  /* ---------------- poussières : tout se calcule dans la carte graphique ---------------- */

  var POUDRES = {
    pollen: { c: [0xfff3c0, 0xffffff], t: 0.05, m: "p = vec3(a.x, mod(a.y + uTemps * 0.10 * v, 7.0) - 0.5, a.z) + vec3(sin(uTemps * 0.35 + s * 9.0), 0.4 * sin(uTemps * 0.5 + s * 5.0), cos(uTemps * 0.3 + s * 7.0)) * 0.8;", o: "0.75 * (0.6 + 0.4 * sin(uTemps * 1.5 + s * 40.0))" },
    petale: { c: [0xffb4ca, 0xfff0e0], t: 0.062, m: "p = vec3(a.x + uTemps * 0.35 * v, mod(a.y - uTemps * 0.45 * v, 9.0), a.z + sin(uTemps * 0.8 + s * 20.0) * 0.6); p.x = mod(p.x + 16.0, 32.0) - 16.0;", o: "0.9" },
    luciole: { c: [0xb8ffd0, 0xfff2a0], t: 0.075, m: "p = a + vec3(sin(uTemps * 0.42 * v + s * 31.0), 0.5 * sin(uTemps * 0.6 * v + s * 17.0), cos(uTemps * 0.36 * v + s * 23.0)) * 1.4;", o: "pow(max(0.5 + 0.5 * sin(uTemps * 1.6 * v + s * 60.0), 0.0), 3.0) * 2.2" },
    eclat: { c: [0x7fe8ff, 0xffffff], t: 0.05, m: "float h = mod(a.y + uTemps * 0.16 * v, 7.0); p = vec3(a.x * 0.5 + sin(uTemps * 0.3 + s * 30.0) * 0.5, h - 1.0, a.z * 0.55 - 2.0 + cos(uTemps * 0.26 + s * 20.0) * 0.5);", o: "1.5 * smoothstep(7.0, 3.0, h) * pow(max(0.5 + 0.5 * sin(uTemps * 2.2 * v + s * 60.0), 0.0), 2.0)" },
    braise: { c: [0xff7a2a, 0xffd27a], t: 0.06, m: "float h = mod(a.y + uTemps * 0.8 * v, 13.0); p = vec3(a.x + sin(uTemps * 0.7 + s * 30.0 + h * 0.6) * 0.9, h - 2.5, a.z + cos(uTemps * 0.6 + s * 20.0 + h * 0.5) * 0.9);", o: "2.0 * (1.0 - h / 13.0) * (0.7 + 0.3 * sin(uTemps * 9.0 + s * 70.0))" }
  };
  function poudre(nom, n, W, D) {
    var P = POUDRES[nom], g = new THREE.BufferGeometry(), a = [], s = [], R = graine(n + 5);
    for (var i = 0; i < n; i++) { a.push((R() * 2 - 1) * (W + 8), R() * (nom === "luciole" ? 4.5 : 9) - (nom === "luciole" ? 0.6 : 0), (R() * 2 - 1) * (D + 8)); s.push(R()); }
    g.setAttribute("position", new THREE.Float32BufferAttribute(a, 3)); g.setAttribute("s", new THREE.Float32BufferAttribute(s, 1));
    var c1 = lin(P.c[0]), c2 = lin(P.c[1]);
    var m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: nom === "petale" ? THREE.NormalBlending : THREE.AdditiveBlending,
      uniforms: { uTemps: U.uTemps, uH: { value: 900 }, c1: { value: c1 }, c2: { value: c2 }, uFonce: { value: 1 } },
      vertexShader: "attribute float s; uniform float uTemps, uH; varying float vO, vS, vP; void main(){ vec3 a = position, p; float v = 0.6 + s * 0.8, o; " + P.m + " o = " + P.o + "; vO = o; vS = s; vec4 q = viewMatrix * vec4(p, 1.0); vP = smoothstep(2.5, 8.0, -q.z); gl_Position = projectionMatrix * q; gl_PointSize = clamp(" + P.t.toFixed(3) + " * (0.6 + s * 0.9) * uH * projectionMatrix[1][1] / max(0.4, -q.z), 1.5, 26.0); }",
      /* un pétale tourne et bascule en tombant ; trop près de l'œil, il s'efface */
      fragmentShader: "uniform vec3 c1, c2; uniform float uTemps, uFonce; varying float vO, vS, vP; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; " + (nom === "petale" ? "float an = vS * 40.0 + uTemps * (0.5 + vS), ouv = 0.35 + 0.65 * abs(cos(uTemps * (1.2 + vS) + vS * 50.0)); q = mat2(cos(an), sin(an), -sin(an), cos(an)) * q; float d = length(vec2(q.x / ouv * (1.25 + 0.45 * q.y), q.y))" : "float d = length(q)") + "; float k = " + (nom === "petale" ? "(1.0 - smoothstep(0.78, 0.96, d)) * vP" : "pow(max(0.0, 1.0 - d), 2.0) * 1.6") + "; if (k < 0.01) discard; gl_FragColor = vec4(mix(c1, c2, fract(vS * 7.0)) * " + (nom === "petale" ? "(0.84 + 0.14 * q.y)" : "vO") + " * uFonce, k); \n#include <tonemapping_fragment>\n#include <encodings_fragment>\n }"
    });
    var o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 12; o.raycast = function () {};
    return o;
  }

  /* Rayons de lumière : longs voiles inclinés comme le soleil, qui s'allument et s'éteignent lentement. */
  function rayons(T, n, W, D) {
    var a = [], b = [], c = [], R = graine(n + 91), i, dir = new THREE.Vector3().fromArray(T.soleil).normalize(), H = 17;
    for (i = 0; i < n; i++) {
      var g = R() * Math.PI * 2, r = Math.sqrt(0.12 + R() * 0.88), x = Math.cos(g) * r * (W + 13), z = Math.sin(g) * r * (D + 13), l = 0.5 + R() * 1.5, s = R(), t = [x + dir.x / dir.y * H, z + dir.z / dir.y * H];
      [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]].forEach(function (q) { a.push(q[1] ? t[0] : x, q[1] ? H : -0.4, q[1] ? t[1] : z); b.push(q[0] * l * (q[1] ? 0.55 : 1), q[1]); c.push(q[0], s); });
    }
    var G = new THREE.BufferGeometry(); G.setAttribute("position", new THREE.Float32BufferAttribute(a, 3)); G.setAttribute("b", new THREE.Float32BufferAttribute(b, 2)); G.setAttribute("c", new THREE.Float32BufferAttribute(c, 2));
    var m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTemps: U.uTemps, uSoleil: U.uSoleil, uSC: U.uSC, k: { value: T.rayons[1] } },
      vertexShader: "attribute vec2 b, c; uniform vec3 uSoleil; uniform float uTemps; varying vec3 v; void main(){ vec3 e = normalize(cross(uSoleil, normalize(cameraPosition - position))), p = position + e * b.x; v = vec3(c.x, b.y, (0.35 + 0.65 * sin(uTemps * (0.12 + c.y * 0.10) + c.y * 40.0)) * smoothstep(2.0, 7.0, distance(cameraPosition, position))); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }",
      fragmentShader: "uniform vec3 uSC; uniform float k; varying vec3 v; void main(){ float a = pow(max(1.0 - v.x * v.x, 0.0), 1.5) * smoothstep(0.0, 0.16, v.y) * smoothstep(1.0, 0.55, v.y) * max(v.z, 0.0) * k; gl_FragColor = vec4(uSC * vec3(1.15, 1.0, 0.55) * a, 1.0); \n#include <tonemapping_fragment>\n#include <encodings_fragment>\n }"
    });
    var o = new THREE.Mesh(G, m); o.frustumCulled = false; o.renderOrder = 11; o.raycast = function () {}; return o;
  }

  function graine(k) { var s = k >>> 0 || 1; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* Oiseaux : un petit vol qui tourne au-dessus du paysage, ailes battues par la carte graphique. */
  function oiseaux(n) {
    var a = [], b = [], c = [], R = graine(77), i;
    for (i = 0; i < n; i++) { var s = R(), k = [[0, 0, -0.34, 0], [0, 0, 0.26, 0], [0.9, 0, -0.12, 1], [0, 0, 0.26, 0], [0, 0, -0.34, 0], [-0.9, 0, -0.12, 1]]; k.forEach(function (v) { a.push(v[0], v[1], v[2]); b.push(v[3]); c.push(s, i / n); }); }
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(a, 3)); g.setAttribute("aile", new THREE.Float32BufferAttribute(b, 1)); g.setAttribute("id", new THREE.Float32BufferAttribute(c, 2));
    var m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { uTemps: U.uTemps, uBrume: U.uBrume, uBrumeS: U.uBrumeS, uSoleil: U.uSoleil, uAir: U.uAir, uCiel: U.uCiel },
      vertexShader: "attribute float aile; attribute vec2 id; uniform float uTemps; varying vec3 vP; void main(){ float t = uTemps * 0.055 + id.y * 0.45 + id.x * 0.12, R = 40.0 + id.x * 16.0; vec3 o = vec3(cos(t) * R, 9.0 + id.x * 9.0 + sin(uTemps * 0.3 + id.x * 9.0) * 1.2, sin(t) * R * 0.8), d = normalize(vec3(-sin(t), 0.0, cos(t) * 0.8)), r = vec3(d.z, 0.0, -d.x); float b = sin(uTemps * (6.0 + id.x * 3.0) + id.y * 40.0) * step(0.15, fract(uTemps * 0.09 + id.x)); vec3 p = position; p.y += aile * b * 0.45; p.x *= 1.0 - 0.18 * aile * abs(b); vP = o + r * p.x + vec3(0.0, p.y, 0.0) + d * p.z; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }",
      fragmentShader: "varying vec3 vP; uniform vec3 uCiel;" + BRUME + "void main(){ gl_FragColor = vec4(luxBrume(vec3(0.80, 0.84, 0.88) * uCiel, vP), 1.0); \n#include <tonemapping_fragment>\n#include <encodings_fragment>\n }"
    });
    var o = new THREE.Mesh(g, m); o.frustumCulled = false; o.raycast = function () {}; return o;
  }

  /* Le décor solide autour du plateau, en cubes d'un demi-pas : une colonne par case, un bit par étage.
     Les cinématiques s'en servent pour ne jamais placer l'objectif dans un arbre ni derrière une tour. */
  function relever(maillages, W, D) {
    var M = 8, X0 = -W - M, Z0 = -D - M, Y0 = -4, nx = Math.ceil(-X0 * 4), nz = Math.ceil(-Z0 * 4), C = new Uint32Array(nx * nz), v = new THREE.Vector3();
    maillages.forEach(function (m) {
      var g = m.geometry, p = g.attributes.position, I = g.index, n = I ? I.count : p.count, P = new Float32Array(p.count * 3), i, a, b, c;
      for (i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix); P[i * 3] = (v.x - X0) * 2; P[i * 3 + 1] = (v.y - Y0) * 2; P[i * 3 + 2] = (v.z - Z0) * 2; }
      function pose(x, y, z) { x |= 0; z |= 0; y = Math.floor(y); if (x >= 0 && z >= 0 && x < nx && z < nz && y < 32) C[z * nx + x] |= 1 << Math.max(0, y); }
      for (i = 0; i < n; i += 3) {
        a = (I ? I.getX(i) : i) * 3; b = (I ? I.getX(i + 1) : i + 1) * 3; c = (I ? I.getX(i + 2) : i + 2) * 3;
        if (Math.max(P[a], P[b], P[c]) < 0 || Math.min(P[a], P[b], P[c]) > nx || Math.max(P[a + 2], P[b + 2], P[c + 2]) < 0 || Math.min(P[a + 2], P[b + 2], P[c + 2]) > nz) continue;
        /* points semés sur le triangle, assez serrés pour ne sauter aucun cube */
        var ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
        var N = Math.min(60, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(wx, wy, wz), Math.hypot(wx - ux, wy - uy, wz - uz)) / 0.9)) || 1;
        for (var j = 0; j <= N; j++) for (var k = 0; k <= N - j; k++) { var s = j / N, t = k / N; pose(P[a] + ux * s + wx * t, P[a + 1] + uy * s + wy * t, P[a + 2] + uz * s + wz * t); }
      }
    });
    return function (x, y, z) {
      if (Math.abs(x) < W && Math.abs(z) < D) return false;                 // au-dessus du plateau : c'est board3d.js qui sait
      var i = (x - X0) * 2 | 0, j = (z - Z0) * 2 | 0, k = Math.floor((y - Y0) * 2);
      if (i < 0 || j < 0 || i >= nx || j >= nz || k > 31) return false;
      var b = C[j * nx + i]; if (!b) return false;
      return k < 0 || !!(b & 1 << k) || !(b & (1 << k) - 1);                // dans le décor, ou sous le sol
    };
  }

  /* ---------------- un monde ---------------- */

  var garde = {}, vus = [];      // fichiers déjà lus : un monde revu s'affiche aussitôt
  function fichier(monde) {
    var nom = monde + (LuxWorld.leger() ? "-leger" : "");
    /* petit appareil : deux mondes au plus en mémoire */
    vus = vus.filter(function (n) { return n !== nom; }).concat(nom);
    if (LuxWorld.leger() && vus.length > 2) { var v = vus.shift(); if (garde[v]) garde[v].then(function (g) { g.scene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); }, function () {}); delete garde[v]; }
    if (!garde[nom]) garde[nom] = new Promise(function (ok, non) {
      var L = new window.__GLTFLoader(); L.setMeshoptDecoder(window.__MeshoptDecoder);
      L.load(LuxWorld.url(monde), ok, undefined, non);
    }).catch(function (e) { delete garde[nom]; throw e; });
    return garde[nom];
  }

  function create(three, nom, o) {
    THREE = three; uniforms();
    var T = MONDES[nom] || MONDES.vallee, G = new THREE.Group(), vivants = [], morts = false, W = o.cols / 2, D = o.rows / 2, tourne = [], mats = [], pres = [], carte = null;
    var dome = ciel(T); G.add(dome);
    var K = { soleil: new THREE.Vector3().fromArray(T.soleil).normalize(), sc: new THREE.Vector3().fromArray(T.sc).multiplyScalar(T.si), brume: lin(T.brume), brumeS: lin(T.brumeS), uHaut: lin(T.haut), uMilieu: lin(T.milieu), uBas: lin(T.bas) };
    function lumiere() {
      U.uSoleil.value.copy(K.soleil); U.uSC.value.copy(K.sc); U.uCiel.value.setScalar(T.ciel); U.uBrume.value.copy(K.brume); U.uBrumeS.value.copy(K.brumeS);
      U.uAir.value.set(T.dens, T.depart, T.base, T.chute); U.uVent.value.fromArray(T.vent); U.uTable.value.set(W + 0.2, D + 0.2, 0.6, o.coupe === false ? 0 : 1); U.uEclat.value = 1; U.uFac.value = T.facettes || 0.1;
      teinteCiel(0, 0);
    }
    function teinteCiel(k, nuit) {
      [["uHaut", 0.06, 0.025, 0.12, 0.004, 0.006, 0.026], ["uMilieu", 0.45, 0.13, 0.09, 0.012, 0.018, 0.055], ["uBas", 0.85, 0.24, 0.07, 0.020, 0.030, 0.085]].forEach(function (q) { U[q[0]].value.copy(K[q[0]]).lerp(tmpA.set(q[1], q[2], q[3]), 0.85 * k).lerp(tmpA.set(q[4], q[5], q[6]), nuit); });
    }
    lumiere();
    function mat(genre, coupe) { var k = genre + coupe; return mats[k] || (mats[k] = matiere(genre, coupe, genre === "eau" ? { uHaut: { value: lin(T.milieu) } } : null)); }
    if (T.poudre && o.poudre !== false) { var p = poudre(T.poudre[0], Math.round(T.poudre[1] * LuxRender.actif.fx), W, D); G.add(p); vivants.push(p); }
    if (T.oiseaux) { p = oiseaux(T.oiseaux); G.add(p); vivants.push(p); }
    if (T.rayons && o.poudre !== false && !LuxWorld.leger()) { p = rayons(T, T.rayons[0], W, D); G.add(p); vivants.push(p); }

    var monde = {
      group: G, nom: nom, look: T, pret: false,
      ready: fichier(nom).then(function (gltf) {
        if (morts) return;
        U.uEch.value = (gltf.userData || {}).echelle || 2.6;
        gltf.scene.children.forEach(function (src) {
          var e = src.userData, c = e.couche || src.name.replace(/-\d+-\d+$/, "");
          /* décor du bord : une version par taille de plateau */
          if (/-10$/.test(c) && o.rows > 10 || /-15$/.test(c) && o.rows <= 10) return;
          var g0 = c.replace(/-1[05]$/, ""), genre = GENRES[g0] ? g0 : e.genre === "feuille" ? "feuille" : "pierre", m = new THREE.Mesh(src.geometry, mat(genre, (e.anneau || 0) < 2 && c !== "nuage"));
          m.position.copy(src.position); m.scale.copy(src.scale); m.raycast = function () {}; m.name = src.name; m.matrixAutoUpdate = false; m.updateMatrix();
          if (e.tourne) { var g = new THREE.Group(); g.position.fromArray(e.pivot); g.rotation.y = e.ry || 0; m.position.sub(g.position); m.updateMatrix(); g.add(m); G.add(g); tourne.push({ g: g, a: e.tourne, v: e.vitesse || 0.5, ry: e.ry || 0, h: e.houle || 0, y: e.pivot[1] }); return; }
          if (c === "nuage") { m.matrixAutoUpdate = true; var n = new THREE.Group(); n.add(m); G.add(n); tourne.push({ g: n, a: T.berce ? "berce" : "y", v: 0.0025 }); return; }
          G.add(m);
          if ((g0 === "pierre" || g0 === "feuille") && (e.anneau || 0) < 2) pres.push(m);
        });
        monde.pret = true;
      }),
      lumiere: lumiere, grand: T.grand || 0,
      /* le point (x, y, z) est-il dans le décor ? */
      plein: function (x, y, z) { if (!monde.pret || morts) return false; if (!carte) carte = relever(pres, W, D); return carte(x, y, z); },
      /* caméra plus éloignée (petit écran, menu Terrains) : la brume recule d'autant */
      recul: function (d) { U.uAir.value.y = T.depart + Math.max(0, d - 18); },
      tick: function (t) {
        U.uTemps.value = t % 3600;
        tourne.forEach(function (q) { if (q.a === "z") { q.g.rotation.set(0, q.ry, 0); q.g.rotateZ(t * q.v); } else q.g.rotation.y = q.a === "y" ? t * q.v : q.a === "berce" ? Math.sin(t * 0.02) * 0.05 : q.ry; if (q.h) q.g.position.y = q.y + Math.sin(t * 0.7 + q.g.position.x) * q.h; });
      },
      /* soir et nuit de fin de partie (0 à 1) */
      tint: function (k, nuit) {
        nuit = nuit || 0; var v = U.uSC.value;
        v.copy(K.sc).multiply(tmpA.set(1 - 0.05 * k, 1 - 0.35 * k, 1 - 0.55 * k)).multiplyScalar(1 - 0.9 * nuit); U.uCiel.value.set(1 - 0.12 * k, 1 - 0.30 * k, 1 - 0.22 * k).multiplyScalar(T.ciel).lerp(tmpA.set(0.20, 0.26, 0.52), nuit);
        U.uBrume.value.copy(K.brume).lerp(tmpA.set(0.55, 0.17, 0.09), 0.8 * k).lerp(tmpA.set(0.012, 0.017, 0.055), 0.95 * nuit); U.uBrumeS.value.copy(K.brumeS).lerp(tmpA.set(1.0, 0.42, 0.14), 0.8 * k).lerp(tmpA.set(0.02, 0.03, 0.08), 0.95 * nuit);
        teinteCiel(k, nuit); dome.userData.u.uSoir.value = k; dome.userData.u.uNuit.value = nuit; U.uEclat.value = 1 + 0.8 * k + 1.2 * nuit;
      },
      dispose: function () { morts = true; vivants.forEach(function (p) { p.geometry.dispose(); p.material.dispose(); }); dome.geometry.dispose(); dome.material.dispose(); Object.keys(mats).forEach(function (k) { mats[k].dispose(); }); }
    };
    return monde;
  }
  var tmpA = null;

  /* La foule réagit (élimination, victoire) : 0 calme, 1 debout. */
  function foule(k) { if (U) U.uFoule.value = Math.max(0, Math.min(1, k)); }

  window.LuxWorld = {
    foule: foule,
    MONDES: MONDES, BRUME: BRUME,
    create: function (three, nom, o) { tmpA = tmpA || new three.Vector3(); return create(three, nom, o || {}); },
    uniforms: function (three) { THREE = THREE || three; return uniforms(); },
    /* téléphone ou appareil lent : version allégée du monde. profil : celui de la scène qui s'en servira, sinon celui en cours */
    leger: function (profil) {
      if (LuxWorld.force !== undefined) return LuxWorld.force;
      var P = profil || LuxRender.actif; return !P.monde || LuxDevice.kind !== "pc" && P !== LuxRender.PROFILS.ultra && P !== LuxRender.PROFILS.eleve;
    },
    url: function (nom, profil) { return "mondes/" + nom + (LuxWorld.leger(profil) ? "-leger" : "") + ".glb?v=" + VERSION; }
  };
})();
