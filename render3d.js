/* =========================================================================
   Luxeria — rendu de l'image 3D (visuel seulement)
   -------------------------------------------------------------------------
   La scène est d'abord dessinée en grande plage de lumière (HDR), puis finie :
   occlusion des recoins, flou de cinématique, halo des sources vives, ondes de
   choc, courbe de film, étalonnage, vignette. Tout est regroupé ici ; la vue
   (game3d.js), le menu et les terrains s'en servent de la même façon.

   LuxRender.patch(THREE)            à appeler avant toute création de matière
   LuxRender.create(THREE, renderer) -> { render, photo, profil, size, release }
   ========================================================================= */
(function () {
  "use strict";

  /* Profils proposés au joueur. px : finesse au plus ; max : millions de points au plus (Full HD : 2,1 ; 4K : 8,3) ; ms : lissage des bords ; ao : recoins ;
     halo : étages du halo ; carte/lampes/cadence : ombres ; fx : quantité de particules ; monde : 1 complet, 0 allégé. */
  var PROFILS = {
    ultra: { nom: "Ultra", px: 2, max: 6, ms: 4, ao: 12, halo: 6, carte: 4096, doux: 12, cadence: 1, flou: 28, fx: 1.4, monde: 1 },
    eleve: { nom: "Élevé", px: 1.5, max: 3.8, ms: 4, ao: 8, halo: 5, carte: 2048, doux: 8, cadence: 1, flou: 24, fx: 1, monde: 1 },
    equilibre: { nom: "Équilibré", px: 1.25, max: 2.8, ms: 2, ao: 0, halo: 5, carte: 2048, doux: 5, cadence: 2, flou: 16, fx: 0.8, monde: 1 },
    performance: { nom: "Performance", px: 1, max: 2.1, ms: 0, ao: 0, halo: 4, carte: 1024, doux: 3, cadence: 2, flou: 0, fx: 0.6, monde: 0 },
    mobile: { nom: "Mobile", px: 1.25, max: 1.6, ms: 0, ao: 0, halo: 3, carte: 1024, doux: 3, cadence: 3, flou: 0, fx: 0.5, monde: 0 }
  };
  var ORDRE = ["ultra", "eleve", "equilibre", "performance", "mobile"];

  /* Courbe de film : milieu fidèle aux couleurs peintes, ombres qui se posent, éclats qui roulent
     sans griser. Puis un étalonnage léger : ombres vers la nuit, lumières vers l'or. */
  var FILM = [
    "vec3 luxFilm(vec3 x){",
    "  vec3 w0 = 1.0 - smoothstep(vec3(0.0), vec3(0.20), x), w2 = step(vec3(0.506), x), w1 = 1.0 - w0 - w2;",
    "  vec3 T = 0.20 * pow(max(x, 0.0) / 0.20, vec3(1.18)), S = 1.0 - 0.478 * exp(-(x - 0.506) * 2.20), L = 0.20 + 1.05 * (x - 0.20);",
    "  vec3 c = T * w0 + L * w1 + S * w2; float y = dot(c, vec3(0.2126, 0.7152, 0.0722));",
    "  c = mix(vec3(y), c, 1.10); c += vec3(-0.010, -0.002, 0.016) * (1.0 - smoothstep(0.0, 0.35, y)) * 0.6 + vec3(0.012, 0.004, -0.012) * smoothstep(0.45, 1.0, y);",
    "  return clamp(c, 0.0, 1.0); }"
  ].join("\n");

  var OMBRE = [
    "float luxGrain(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }",
    "float luxPas(sampler2D m, vec2 T, vec2 uv, float z){ vec2 q = uv * T - 0.5, i = floor(q), f = q - i; vec2 u = (i + 0.5) / T, t = 1.0 / T;",
    "  float a = step(z, unpackRGBAToDepth(texture2D(m, u))), b = step(z, unpackRGBAToDepth(texture2D(m, u + vec2(t.x, 0.0)))), c = step(z, unpackRGBAToDepth(texture2D(m, u + vec2(0.0, t.y)))), d = step(z, unpackRGBAToDepth(texture2D(m, u + t)));",
    "  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }",
    /* pénombre : nette au contact, douce quand l'objet est haut. shadowRadius = 100 × prises + largeur */
    "float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord ) {",
    "  shadowCoord.xyz /= shadowCoord.w; shadowCoord.z += shadowBias; float ombre = 1.0; vec2 g = floor(gl_FragCoord.xy), g2 = mod(g, 2.0);",
    "  if (shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0 && shadowCoord.z <= 1.0) {",
    "  float n = floor(shadowRadius / 100.0), R = shadowRadius - n * 100.0; if (n < 1.0) n = 5.0;",
    /* un carré de quatre pixels se partage quatre rotations régulières : une fois moyennés, ils valent quatre fois plus de prises */
    "  float a = luxGrain(floor(g * 0.5) * 3.0) * 6.28318 + (g2.x + 2.0 * g2.y) * 1.5708, b = 0.0, m = 0.0; vec2 t = 1.0 / shadowMapSize;",
    "#ifdef LX_HEROS\n  R *= 0.55; n = max(n, 8.0);\n#endif",
    "  for (int i = 0; i < 5; i++) { float k = float(i) + 0.5; vec2 o = vec2(cos(a + k * 2.4), sin(a + k * 2.4)) * sqrt(k / 5.0) * R * 1.6 * t; float z = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + o)); if (z < shadowCoord.z) { b += z; m += 1.0; } }",
    "  if (m > 0.5) { float p = clamp((shadowCoord.z - b / m) * 34.0, 0.16, 1.0) * R, s = 0.0;",
    "  for (int i = 0; i < 12; i++) { if (float(i) >= n) break; float k = float(i) + 0.5; vec2 o = vec2(cos(a + k * 2.39996), sin(a + k * 2.39996)) * sqrt(k / n) * p * t; s += luxPas(shadowMap, shadowMapSize, shadowCoord.xy + o, shadowCoord.z); }",
    "  ombre = s / n; } }",
    /* moyenne de quatre pixels voisins : le grain disparaît sans une lecture de plus */
    "  vec2 q = g2 - 0.5; ombre -= dFdx(ombre) * q.x; ombre -= dFdy(ombre) * q.y; return clamp(ombre, 0.0, 1.0); }"
  ].join("\n");

  /* lectures en pleine précision : par défaut, un téléphone arrondit la profondeur et le sol se couvre de bandes */
  var PRECIS = "precision highp sampler2D;\n";

  var pret = false;
  function patch(THREE) {
    if (pret) return; pret = true;
    var C = THREE.ShaderChunk, U = LuxWorld.uniforms(THREE), a, b;
    C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace("vec3 CustomToneMapping( vec3 color ) { return color; }", FILM + "\nvec3 CustomToneMapping( vec3 color ) { return luxFilm(color * toneMappingExposure); }");
    a = C.shadowmap_pars_fragment.indexOf("float getShadow("); b = C.shadowmap_pars_fragment.indexOf("vec2 cubeToUV");
    C.shadowmap_pars_fragment = PRECIS + C.shadowmap_pars_fragment.slice(0, a) + OMBRE + "\n" + C.shadowmap_pars_fragment.slice(b);
    /* même air que le monde : brume et soleil partagés */
    C.fog_pars_vertex = "#ifdef USE_FOG\n varying vec3 vFogP;\n#endif";
    C.fog_vertex = "#ifdef USE_FOG\n vFogP = cameraPosition + mvPosition.xyz * mat3(viewMatrix);\n#endif";
    C.fog_pars_fragment = "#ifdef USE_FOG\n varying vec3 vFogP;\n" + LuxWorld.BRUME + "\n#endif";
    C.fog_fragment = "#ifdef USE_FOG\n gl_FragColor.rgb = luxBrume(gl_FragColor.rgb, vFogP);\n#endif";
    THREE.Material.prototype.onBeforeCompile = function (sh) { air(sh, U); };
  }
  function air(sh, U) { U = U || LuxWorld.uniforms(window.THREE); ["uBrume", "uBrumeS", "uSoleil", "uAir"].forEach(function (k) { if (!sh.uniforms[k]) sh.uniforms[k] = U[k]; }); }

  /* ---------------- passes ---------------- */

  var PLEIN = "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  var LOIN = "uniform float zn, zf; float dist(sampler2D t, vec2 p){ float z = texture2D(t, p).x * 2.0 - 1.0; return 2.0 * zn * zf / (zf + zn - z * (zf - zn)); }";

  /* « luxeriaControle » à 1 dans le navigateur : chaque programme est vérifié un par un (plus lent, pour chercher une erreur) */
  var controle = false; try { controle = localStorage.getItem("luxeriaControle") === "1"; } catch (e) {}

  function create(THREE, renderer) {
    var gl2 = renderer.capabilities.isWebGL2, P = PROFILS.eleve, W = 0, H = 0, rt = null, net = null, halos = [], ao = [], onde = null, tmp = new THREE.Vector2();
    var cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), g = new THREE.BufferGeometry(), quad, M = {}, chocs = new THREE.Scene();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    quad = new THREE.Mesh(g, null); quad.frustumCulled = false; sc.add(quad);

    function mat(nom, frag, uni, o) {
      if (!M[nom]) M[nom] = new THREE.ShaderMaterial(Object.assign({ depthTest: false, depthWrite: false, uniforms: uni(), vertexShader: PLEIN, fragmentShader: PRECIS + "varying vec2 v;\n" + frag, extensions: { derivatives: true } }, o || {}));
      return M[nom];
    }
    function passe(m, cible) { quad.material = m; renderer.setRenderTarget(cible); renderer.render(sc, cam); }
    function cible(w, h, o) { return new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), Object.assign({ type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false }, o || {})); }
    function rends(t) { if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); } }
    function liberer() { rends(rt); rends(net); rends(onde); halos.forEach(rends); ao.forEach(rends); rt = net = onde = null; halos = []; ao = []; W = H = 0; }

    function taille(w, h) {
      if (rt && w === W && h === H) return;
      liberer(); W = w; H = h;
      rt = cible(W, H, { depthBuffer: true, samples: P.ms, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
      for (var i = 0, a = W, b = H; i < P.halo; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); halos.push(cible(a, b)); }
      if (P.ao) ao = [cible(W >> 1, H >> 1, { type: THREE.UnsignedByteType }), cible(W >> 1, H >> 1, { type: THREE.UnsignedByteType })];
    }

    /* recoins : part du ciel cachée autour de chaque point, mesurée sur la profondeur */
    function recoins(camera) {
      var m = mat("ao", [LOIN, "uniform sampler2D tD; uniform vec2 px, tn; uniform float R;",
        "vec3 vp(vec2 p){ p = (floor(p / px) + 0.5) * px; float z = dist(tD, p); return vec3((p * 2.0 - 1.0) * tn * z, -z); }",
        "void main(){ vec2 v = (floor(v / px + 0.25) + 0.5) * px; vec3 p = vp(v); if (-p.z > 46.0) { gl_FragColor = vec4(1.0, 0.0, 0.0, 1.0); return; }",
        "  vec3 a = vp(v + vec2(px.x, 0.0)) - p, b = p - vp(v - vec2(px.x, 0.0)), c = vp(v + vec2(0.0, px.y)) - p, d = p - vp(v - vec2(0.0, px.y));",
        "  vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d)); float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.28318, s = 0.0; vec2 r = R / (-p.z * tn);",
        "  for (int i = 0; i < PRISES; i++) { float k = (float(i) + 0.5) / float(PRISES), q = g + float(i) * 2.39996; vec3 e = vp(v + vec2(cos(q), sin(q)) * k * r * 0.5) - p; float L = dot(e, e); s += max(dot(e, N) - 0.02 - 0.0012 * -p.z, 0.0) / (L + 0.02) * smoothstep(R * R * 1.4, 0.0, L); }",
        "  float o = pow(clamp(1.0 - s * 1.15 / float(PRISES) * R * 2.2, 0.0, 1.0), 1.4); gl_FragColor = vec4(mix(o, 1.0, smoothstep(26.0, 46.0, -p.z)), clamp(-p.z / 60.0, 0.0, 1.0), 0.0, 1.0); }"].join("\n"),
        function () { return { tD: { value: null }, px: { value: new THREE.Vector2() }, tn: { value: new THREE.Vector2() }, R: { value: 0.75 }, zn: { value: 0.1 }, zf: { value: 300 } }; });
      if (m.defines.PRISES !== P.ao) { m.defines.PRISES = P.ao; m.needsUpdate = true; }
      var u = m.uniforms, t = Math.tan(camera.fov * Math.PI / 360); u.tD.value = rt.depthTexture; u.px.value.set(1 / W, 1 / H); u.tn.value.set(t * camera.aspect, t); u.zn.value = camera.near; u.zf.value = camera.far; passe(m, ao[0]);
      m = mat("aoflou", ["uniform sampler2D t; uniform vec2 px; void main(){ vec2 c = texture2D(t, v).rg; float s = c.x, w = 1.0; for (int i = 0; i < 12; i++) { float k = float(i) + 0.5, a = k * 2.39996; vec2 q = texture2D(t, v + vec2(cos(a), sin(a)) * sqrt(k / 12.0) * 3.4 * px).rg; float e = max(0.0, 1.0 - abs(q.y - c.y) * 90.0); s += q.x * e; w += e; } gl_FragColor = vec4(s / w, c.y, 0.0, 1.0); }"].join("\n"), function () { return { t: { value: null }, px: { value: new THREE.Vector2() } }; });
      m.uniforms.t.value = ao[0].texture; m.uniforms.px.value.set(2 / W, 2 / H); passe(m, ao[1]);
    }

    /* profondeur de champ : seulement en cinématique */
    function flou(camera, o) {
      if (!net) net = cible(W, H);
      var m = mat("flou", [LOIN, "uniform sampler2D tC, tD; uniform vec2 px; uniform float focus, power;",
        "float co(float d){ return clamp((d - focus * 1.35) / (focus * 2.6), 0.0, 1.0) * power; }",
        "void main(){ float r = co(dist(tD, v)); vec3 c = max(vec3(0.0), texture2D(tC, v).rgb); float n = 1.0; if (r > 0.02) for (int i = 0; i < PRISES; i++) { float k = float(i) + 0.5, a = k * 2.39996, q = sqrt(k / float(PRISES)) * r; vec2 p = v + vec2(cos(a), sin(a)) * q * px; float w = max(0.02, step(q * 0.75, co(dist(tD, p)))); vec3 s = min(max(vec3(0.0), texture2D(tC, p).rgb), vec3(9.0)); w *= 1.0 + 0.5 * dot(s, vec3(0.33)); c += s * w; n += w; } gl_FragColor = vec4(c / n, 1.0); }"].join("\n"),
        function () { return { tC: { value: null }, tD: { value: null }, px: { value: new THREE.Vector2() }, focus: { value: 4 }, power: { value: 0 }, zn: { value: 0.1 }, zf: { value: 300 } }; });
      if (m.defines.PRISES !== P.flou) { m.defines.PRISES = P.flou; m.needsUpdate = true; }
      var u = m.uniforms, R = Math.min(W, H) * 0.017; u.tC.value = rt.texture; u.tD.value = rt.depthTexture; u.px.value.set(R / W, R / H); u.focus.value = o.focus; u.power.value = o.blur; u.zn.value = camera.near; u.zf.value = camera.far; passe(m, net);
      return net.texture;
    }

    /* halo : on ne garde que la lumière au-dessus du blanc, réduite puis étalée étage par étage */
    function halo(tex) {
      var m = mat("tri", ["uniform sampler2D t; uniform vec2 px; uniform float seuil; vec3 l(vec2 o){ vec3 c = min(max(vec3(0.0), texture2D(t, v + o * px).rgb), vec3(24.0)); float y = max(c.r, max(c.g, c.b)), k = clamp(y - seuil + 0.35, 0.0, 0.70); k = max(k * k / 1.4, y - seuil) / max(y, 0.0001); return c * k / (1.0 + y * 0.35); }",
        "void main(){ gl_FragColor = vec4((l(vec2(-1.0, -1.0)) + l(vec2(1.0, -1.0)) + l(vec2(-1.0, 1.0)) + l(vec2(1.0, 1.0))) * 0.19 + l(vec2(0.0)) * 0.24, 1.0); }"].join("\n"), function () { return { t: { value: null }, px: { value: new THREE.Vector2() }, seuil: { value: 1.0 } }; });
      m.uniforms.t.value = tex; m.uniforms.px.value.set(1 / W, 1 / H); passe(m, halos[0]);
      m = mat("reduit", "uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = texture2D(t, v).rgb * 4.0; c += texture2D(t, v + px).rgb + texture2D(t, v - px).rgb + texture2D(t, v + vec2(px.x, -px.y)).rgb + texture2D(t, v - vec2(px.x, -px.y)).rgb; gl_FragColor = vec4(c / 8.0, 1.0); }", function () { return { t: { value: null }, px: { value: new THREE.Vector2() } }; });
      for (var i = 1; i < halos.length; i++) { m.uniforms.t.value = halos[i - 1].texture; m.uniforms.px.value.set(1 / halos[i - 1].width, 1 / halos[i - 1].height); passe(m, halos[i]); }
      m = mat("etale", "uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c = texture2D(t, v).rgb * 4.0; c += (texture2D(t, v + vec2(px.x, 0.0)).rgb + texture2D(t, v - vec2(px.x, 0.0)).rgb + texture2D(t, v + vec2(0.0, px.y)).rgb + texture2D(t, v - vec2(0.0, px.y)).rgb) * 2.0; c += texture2D(t, v + px).rgb + texture2D(t, v - px).rgb + texture2D(t, v + vec2(px.x, -px.y)).rgb + texture2D(t, v - vec2(px.x, -px.y)).rgb; gl_FragColor = vec4(c / 16.0 * k, 1.0); }", function () { return { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 0.85 } }; }, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
      var ac = renderer.autoClear; renderer.autoClear = false;
      for (i = halos.length - 1; i > 0; i--) { m.uniforms.t.value = halos[i].texture; m.uniforms.px.value.set(1.2 / halos[i].width, 1.2 / halos[i].height); passe(m, halos[i - 1]); }
      renderer.autoClear = ac;
      return halos[0].texture;
    }

    function finition() {
      return mat("fin", [FILM,
        "uniform sampler2D tC, tH, tA, tO; uniform vec2 px; uniform float expo, haloK, uT, aber, vig, voile; uniform vec3 teinte, voileC;",
        "vec3 lit(vec2 p){ vec3 c = texture2D(tC, p).rgb;",
        "#ifdef LISSE",
        /* bords adoucis quand la carte graphique ne les lisse pas elle-même */
        "  vec3 a = texture2D(tC, p + px * vec2(-0.5, -0.5)).rgb, b = texture2D(tC, p + px * vec2(0.5, -0.5)).rgb, d = texture2D(tC, p + px * vec2(-0.5, 0.5)).rgb, e = texture2D(tC, p + px * vec2(0.5, 0.5)).rgb; vec3 K = vec3(0.3, 0.59, 0.11); float la = min(dot(a, K), 2.0), lb = min(dot(b, K), 2.0), ld = min(dot(d, K), 2.0), le = min(dot(e, K), 2.0), lc = min(dot(c, K), 2.0), mi = min(lc, min(min(la, lb), min(ld, le))), ma = max(lc, max(max(la, lb), max(ld, le)));",
        "  if (ma - mi > max(0.05, ma * 0.12)) { vec2 g = vec2(-((la + lb) - (ld + le)), (la + ld) - (lb + le)); float r = 1.0 / (min(abs(g.x), abs(g.y)) + max((la + lb + ld + le) * 0.03, 0.008)); g = clamp(g * r, -6.0, 6.0) * px; vec3 f = 0.5 * (texture2D(tC, p + g * -0.1667).rgb + texture2D(tC, p + g * 0.1667).rgb), h = f * 0.5 + 0.25 * (texture2D(tC, p - g * 0.5).rgb + texture2D(tC, p + g * 0.5).rgb); float lh = dot(h, K); c = lh < mi || lh > ma ? f : h; }",
        "#endif",
        "  return c; }",
        "void main(){ vec2 p = v; vec2 o = vec2(0.0);",
        "#ifdef CHOCS\n  o = texture2D(tO, v).rg; p += o;\n#endif",
        "  vec3 c; vec2 q = v - 0.5; vec2 e = q * dot(q, q) * aber + o * 0.35; if (dot(e, e) > 1e-8) c = vec3(texture2D(tC, p + e).r, texture2D(tC, p).g, texture2D(tC, p - e).b); else c = lit(p); c = max(vec3(0.0), c);",
        "#ifdef RECOINS\n  c *= mix(vec3(0.10, 0.09, 0.20), vec3(1.0), texture2D(tA, p).r);\n#endif",
        "  c += texture2D(tH, p).rgb * haloK; c *= teinte; c = mix(c, voileC, voile);",
        "  c = luxFilm(c * expo); c *= 1.0 - vig * smoothstep(0.18, 0.95, dot(q, q) * 2.0) * vec3(1.0, 0.95, 0.82);",
        "  c = mix(c * 12.92, 1.055 * pow(max(c, 0.0001), vec3(0.41667)) - 0.055, step(0.0031308, c)); c += (fract(sin(dot(gl_FragCoord.xy + uT, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;",
        "  gl_FragColor = vec4(c, 1.0); }"].join("\n"),
        function () { return { tC: { value: null }, tH: { value: null }, tA: { value: null }, tO: { value: null }, px: { value: new THREE.Vector2() }, expo: { value: 1 }, haloK: { value: 0.16 }, uT: { value: 0 }, aber: { value: 0 }, vig: { value: 0.22 }, voile: { value: 0 }, teinte: { value: new THREE.Vector3(1, 1, 1) }, voileC: { value: new THREE.Vector3(1, 1, 1) } }; });
    }
    function option(m, k, on) { if (!!m.defines[k] !== !!on) { if (on) m.defines[k] = 1; else delete m.defines[k]; m.needsUpdate = true; } }

    /* Une matière jamais dessinée doit d'abord être compilée. On demande toutes celles de la scène en même temps et
       l'image d'avant reste à l'écran jusqu'à ce qu'elles soient prêtes : sinon toute la page se fige, plusieurs
       secondes sur un PC qui découvre le jeu. neuf() juste avant de dessiner, puis attend() au début des images suivantes. */
    var gl = renderer.getContext(), para = gl2 && !controle && gl.getExtension("KHR_parallel_shader_compile"), file = null;
    renderer.debug.checkShaderErrors = controle;
    function inconnue(m) { return !!m && !renderer.properties.get(m).currentProgram; }
    function neuf(scene, camera) {
      if (!para) return false;
      var oui = false, n = renderer.info.programs ? renderer.info.programs.length : 0;
      scene.traverseVisible(function (o) { if (!oui && o.material) oui = Array.isArray(o.material) ? o.material.some(inconnue) : inconnue(o.material); });
      if (!oui) return false;
      renderer.toneMapping = THREE.NoToneMapping; renderer.getDrawingBufferSize(tmp); taille(tmp.x, tmp.y);
      renderer.setRenderTarget(rt); renderer.compile(scene, camera); renderer.setRenderTarget(null);
      file = { L: renderer.info.programs.slice(n), t: performance.now() };
      return attend();
    }
    function attend() {
      if (!file) return false;
      var L = file.L.filter(function (p) { return p.program; });      // un programme peut être jeté pendant l'attente
      if (performance.now() - file.t < 4000 && !L.every(function (p) { return gl.getProgramParameter(p.program, para.COMPLETION_STATUS_KHR); })) return true;
      L.forEach(function (p) { if (!gl.getProgramParameter(p.program, gl.LINK_STATUS)) console.error("Matière refusée par la carte graphique : " + p.name + " " + gl.getProgramInfoLog(p.program)); });
      file = null;
      return false;
    }

    /* o : focus et blur (cinématique), aber (franges), voile et voileC (flash), vig, vue (portion d'écran) */
    function render(scene, camera, o) {
      o = o || {}; LuxRender.actif = P; renderer.info.autoReset = false; renderer.info.reset();      // le menu et le plateau n'ont pas toujours le même profil
      if (!gl2) { renderer.toneMapping = THREE.CustomToneMapping; renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      renderer.toneMapping = THREE.NoToneMapping; renderer.getDrawingBufferSize(tmp); taille(tmp.x, tmp.y);
      renderer.setRenderTarget(rt); renderer.render(scene, camera);
      api.triangles = renderer.info.render.triangles; api.objets = renderer.info.render.calls;
      finir(camera, o, null);
    }
    function finir(camera, o, vers) {
      var tex = rt.texture, F = finition(), u = F.uniforms;
      if (P.ao && o.ao !== false) recoins(camera);
      if (P.flou && o.blur > 0.02) tex = flou(camera, o);
      u.tH.value = halo(tex);
      if (chocs.children.length) { if (!onde) onde = cible(W >> 1, H >> 1); var ac = renderer.getClearAlpha(); renderer.setClearAlpha(0); renderer.setRenderTarget(onde); renderer.render(chocs, camera); renderer.setClearAlpha(ac); u.tO.value = onde.texture; }
      option(F, "CHOCS", chocs.children.length); option(F, "RECOINS", P.ao && o.ao !== false); option(F, "LISSE", !P.ms);
      u.tC.value = tex; u.tA.value = P.ao ? ao[1].texture : null; u.px.value.set(1 / W, 1 / H); u.expo.value = renderer.toneMappingExposure; u.haloK.value = (o.halo === undefined ? 1 : o.halo) * 0.92 / Math.sqrt(P.halo);
      u.uT.value = (performance.now() / 1000) % 60; u.aber.value = o.aber || 0; u.vig.value = o.vig === undefined ? 0.20 : o.vig; u.voile.value = o.voile || 0; if (o.voileC) { if (o.voileC.isColor) u.voileC.value.set(o.voileC.r, o.voileC.g, o.voileC.b); else u.voileC.value.copy(o.voileC); }
      passe(F, vers); renderer.setRenderTarget(null);
    }

    /* Une petite image carrée (portrait), rendue comme le reste. Renvoie un canvas. */
    function photo(scene, camera, N) {
      var out = document.createElement("canvas"), g2 = out.getContext("2d"), t, L, id, px;
      out.width = out.height = N;
      renderer.toneMapping = gl2 ? THREE.NoToneMapping : THREE.CustomToneMapping;
      var gw = W, gh = H, garde = [rt, net, onde, halos, ao]; rt = net = onde = null; halos = []; ao = []; W = H = 0;
      taille(N * 2, N * 2); renderer.setRenderTarget(rt); renderer.render(scene, camera);
      t = cible(N * 2, N * 2, { type: THREE.UnsignedByteType }); finir(camera, { vig: 0, ao: false }, t); px = new Uint8Array(N * N * 16); renderer.readRenderTargetPixels(t, 0, 0, N * 2, N * 2, px);
      L = document.createElement("canvas"); L.width = L.height = N * 2; id = L.getContext("2d").createImageData(N * 2, N * 2);
      for (var y = 0; y < N * 2; y++) id.data.set(px.subarray((N * 2 - 1 - y) * N * 8, (N * 2 - y) * N * 8), y * N * 8);
      L.getContext("2d").putImageData(id, 0, 0); g2.imageSmoothingQuality = "high"; g2.drawImage(L, 0, 0, N, N);
      t.dispose(); liberer(); rt = garde[0]; net = garde[1]; onde = garde[2]; halos = garde[3]; ao = garde[4]; W = gw; H = gh; renderer.setRenderTarget(null);
      return out;
    }

    var api = {
      render: render, neuf: neuf, attend: attend, photo: photo, chocs: chocs, triangles: 0, objets: 0,
      get profil() { return P; },
      regler: function (nom) { var q = PROFILS[nom] || PROFILS.eleve; LuxRender.actif = q; if (q !== P) { P = q; liberer(); } },
      release: function () { rends(net); net = null; },
      dispose: function () { liberer(); Object.keys(M).forEach(function (k) { M[k].dispose(); }); g.dispose(); }
    };
    return api;
  }

  /* Réglage des ombres d'une lampe selon le profil. */
  function ombres(light, P, renderer) {
    if (light.shadow.mapSize.x !== P.carte) { light.shadow.mapSize.set(P.carte, P.carte); if (light.shadow.map) { light.shadow.map.dispose(); light.shadow.map = null; } renderer.shadowMap.needsUpdate = true; }
    light.shadow.radius = P.doux * 100 + (P.carte >= 4096 ? 13 : P.carte >= 2048 ? 7 : 3.4);
  }

  /* actif : profil en cours, lu par les mondes et les effets */
  window.LuxRender = { patch: patch, create: create, air: air, ombres: ombres, PROFILS: PROFILS, ORDRE: ORDRE, actif: PROFILS.eleve };
})();
