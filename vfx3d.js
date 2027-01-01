/* =========================================================================
   Luxeria — bibliothèque d'effets (visuel seulement)
   -------------------------------------------------------------------------
   Une seule réserve de particules et une seule réserve de calques (ondes, runes,
   givre, éclats…), dessinées chacune en un appel : la carte graphique calcule les
   trajectoires. S'y ajoutent rayons, traînées, bulles, colonnes et distorsions.
   Chaque élément a son langage (LANGUES) : forme, matière, sol et rythme propres.
   Rien ici ne lit l'état du jeu ni ne décide d'une règle.

   LuxFx.create({THREE, parent, camera, post, lampe}) -> fx
   fx.gerbe, fx.calque, fx.rayon, fx.traine, fx.bulle, fx.colonne, fx.choc
   fx.impact(langue, x, y, z, dx, dz, force) ; fx.depart ; fx.plaque ; fx.voile ; fx.tick(dt)
   ========================================================================= */
(function () {
  "use strict";

  var FORMES = { halo: 0, trait: 1, fumee: 2, flamme: 3, etoile: 4, feuille: 5, cristal: 6, croix: 7, bulle: 8, goutte: 9, anneau: 10, coeur: 11, note: 12, roche: 13, rune: 14, ombre: 15 };
  var CALQUES = { onde: 0, disque: 1, rune: 2, givre: 3, brulure: 4, flaque: 5, rides: 6, impact: 7, rayons: 8, fissures: 9, spirale: 10, fleur: 11, lame: 12, griffes: 13 };
  var SOL = 0.13, MAXP = 1400, MAXC = 72, PAS = 28, PASC = 20;

  /* Teinte vive, teinte claire et sombre de chaque élément. */
  var LANGUES = {
    feu: [0xff5a14, 0xffd27a, 0x2a0c04], glace: [0x4cc4ff, 0xf0fdff, 0x1c4f9a], soin: [0x35e98a, 0xf2ffc4, 0x0c5a3a], poison: [0x6fe02a, 0xe6ff7a, 0x32105a],
    ombre: [0x8a3dff, 0xe2c4ff, 0x12061f], eau: [0x28b8f5, 0xe4fcff, 0x0b3f8c], nature: [0x6fd42e, 0xf4ffa8, 0x1f5a1a], son: [0xb04dff, 0xffa8f4, 0x2a0a50],
    lumiere: [0xff7fc4, 0xfff2b8, 0x7a3aa0], foudre: [0x3fb8ff, 0xffffff, 0x14307a], or: [0xffb01e, 0xfff3c0, 0x6a3a08], terre: [0xc99a62, 0xffeccb, 0x3a2a1c],
    plasma: [0x7a6bff, 0xe6e0ff, 0x1c1450], vie: [0xff4a7e, 0xffd6e4, 0x5a0a2a], espace: [0x9a4dff, 0xc8f4ff, 0x14062e], pasteque: [0xff3b46, 0xffd9c8, 0x1f6a24], serum: [0xffd02a, 0xf6ffd0, 0x4a5a10],
    rose: [0xff3d6e, 0xffdbe6, 0x5a0a2a], poudre: [0xffa03a, 0xfff2cc, 0x3a2a1c], neige: [0x8fd3ff, 0xffffff, 0x3a6aa8], magie: [0xb45cff, 0xffe9a8, 0x2a0a50], metal: [0xffc861, 0xfff8e0, 0x4a3a20]
  };

  var BRUIT = [
    "float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }",
    "vec2 h2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }",
    "float br(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0, 1.0)), f.x), f.y); }",
    /* cellules : distance au bord, hasard de la cellule, distance au centre */
    "vec3 cel(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0, m = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = h2(i + g), r = g + o - f; float d = dot(r, r); if (d < a) { b = a; a = d; m = h1(i + g + 7.3); } else if (d < b) b = d; } return vec3(sqrt(b) - sqrt(a), m, sqrt(a)); }"
  ].join("\n");
  var FIN = "\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n";

  /* ---------------- particules ----------------
     a0 départ, naissance · a1 vitesse, durée · a2 but, force d'attraction (0 : a2.x = agitation)
     a3 taille de départ, de fin, pesanteur, frein · a4 teinte, matière (0 lumière, 1 opaque)
     a5 seconde teinte, forme · a6 angle, rotation, étirement, hasard */
  var PV = [
    "attribute vec4 a0, a1, a2, a3, a4, a5, a6; uniform float uT; varying vec2 vU; varying vec4 vC, vD, vI;",
    "void main(){ float age = uT - a0.w, u = age / a1.w; if (u < 0.0 || u >= 1.0) { gl_Position = vec4(3.0, 3.0, 3.0, 1.0); return; }",
    "  float k = a3.w, e = exp(-k * age), d = k > 0.001 ? (1.0 - e) / k : age; vec3 p = a0.xyz + a1.xyz * d, V = a1.xyz * e; p.y -= 0.5 * a3.z * age * age; V.y -= a3.z * age;",
    "  if (a2.w > 0.0) { float q = pow(u, a2.w); vec3 b = a2.xyz - p; V = b; p += b * q; } else p += vec3(sin(age * 3.1 + a6.w * 6.3), 0.4 * sin(age * 2.3 + a6.w * 17.0), cos(age * 2.7 + a6.w * 9.1)) * a2.x * min(1.0, age * 2.0);",
    "  if (a3.z > 0.0 && p.y < SOL) { p.y = SOL; V = vec3(0.0); }",
    "  float s = mix(a3.x, a3.y, 1.0 - (1.0 - u) * (1.0 - u)); vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0); vec2 q = position.xy; float L = 1.0;",
    "  vec2 up; if (a6.z > 0.0) { vec2 w = (viewMatrix * vec4(V, 0.0)).xy; float l = length(w); up = l > 0.02 ? w / l : vec2(0.0, 1.0); L = 1.0 + a6.z * min(l, 7.0); } else { float r = a6.x + a6.y * age; up = vec2(-sin(r), cos(r)); }",
    "  mv.xy += (vec2(up.y, -up.x) * q.x + up * q.y * L) * s; vU = q; vC = a4; vD = a5; vI = vec4(u, age, a6.w, L); gl_Position = projectionMatrix * mv; }"
  ].join("\n").replace("SOL)", SOL + ")").replace("= SOL", "= " + SOL);

  var PF = [
    "varying vec2 vU; varying vec4 vC, vD, vI;", BRUIT,
    /* facettes : un pavage de triangles, chacun d'un seul ton */
    "vec2 fac(vec2 p, float n, float g){ vec2 s = p * n + g * 13.0; s.x += s.y * 0.5; vec2 i = floor(s), f = fract(s); vec2 c = i + (f.x + f.y < 1.0 ? vec2(0.333) : vec2(0.667)); c.x -= c.y * 0.5; return (c - g * 13.0 + vec2(g * 6.5, 0.0)) / n; }",
    "void main(){ vec2 q = clamp(vU, -1.0, 1.0); float u = clamp(vI.x, 0.0, 1.0), t = vI.y, g = floor(vI.z * 512.0 + 0.5) / 512.0, F = floor(vD.w + 0.5), a = 0.0, r = length(q), m = vC.w; vec3 c = vC.rgb, d = vD.rgb, k = c; float fin = 1.0 - u * u;",
    "  if (F < 0.5) { a = max(exp(-r * r * 4.6) - 0.012, 0.0) * fin; k = c + d * exp(-r * r * 26.0) * 0.8; }",
    "  else if (F < 1.5) { float v = q.y * 0.5 + 0.5, w = 0.34 * sqrt(v) * (1.0 - smoothstep(0.80, 1.0, v)) + 0.02; a = smoothstep(w, w * 0.25, abs(q.x)) * v * fin; k = mix(c, d * 1.5, smoothstep(0.3, 0.9, v) * smoothstep(w, 0.0, abs(q.x))); }",
    "  else if (F < 2.5) { float n = br(q * 2.3 + g * 31.0) * 0.6 + br(q * 5.1 + g * 17.0) * 0.3, s = mix(0.92, 0.10, smoothstep(0.15, 1.0, u)); a = smoothstep(s, s - 0.07, r * 0.86 + n * 0.42); vec2 f = fac(q, 2.4, g); float l = dot(normalize(vec3(f, sqrt(max(0.05, 1.0 - dot(f, f))))), vec3(-0.42, 0.76, 0.49)); k = mix(d, c, smoothstep(-0.25, 0.85, l + (h1(floor(f * 40.0)) - 0.5) * 0.2)); a *= mix(0.95, 0.55, u); }",
    "  else if (F < 3.5) { float v = q.y * 0.5 + 0.5, x = q.x + sin(q.y * 3.6 - t * 13.0 + g * 6.3) * 0.13 * v, w = 0.66 * pow(max(sin(3.1416 * pow(v, 0.52)), 0.0), 0.85) * (1.0 - v * 0.35) + 0.001, n = br(vec2(q.x * 2.4, q.y * 1.7 - t * 4.6) + g * 23.0); float z = 1.0 - abs(x) / w - n * (0.30 + 0.75 * v + u * 0.5) - u * 0.42; a = smoothstep(0.0, 0.09, z); k = mix(c, mix(c, d, 0.75) * 1.7, smoothstep(0.16, 0.24, z)); k = mix(k, d * 2.4, smoothstep(0.42, 0.50, z)); k *= 1.0 - 0.35 * u; }",
    "  else if (F < 4.5) { float s = pow(abs(q.x), 0.52) + pow(abs(q.y), 0.52); a = (smoothstep(1.0, 0.72, s) + exp(-r * r * 9.0) * 0.4) * (0.55 + 0.45 * sin(t * 17.0 + g * 40.0)) * fin; k = mix(c, d * 1.6, smoothstep(0.9, 0.5, s)); }",
    "  else if (F < 5.5) { q.x /= max(0.18, abs(cos(t * (3.0 + g * 4.0) + g * 6.3))); float w = 0.40 * (1.0 - q.y * q.y) * (1.0 - q.y * 0.28); a = smoothstep(w, w - 0.05, abs(q.x)) * step(abs(q.y), 1.0) * (1.0 - smoothstep(0.75, 1.0, u)); k = q.x > 0.0 ? c * 0.70 : c; k = mix(k, d, smoothstep(0.07, 0.03, abs(q.x)) * 0.7); }",
    "  else if (F < 6.5) { float s = abs(q.x) / 0.46 + abs(q.y); a = smoothstep(1.0, 0.94, s) * (1.0 - smoothstep(0.7, 1.0, u)); k = q.x > 0.06 ? mix(c, vec3(0.0), 0.32) : q.x > -0.14 ? d * 1.25 : mix(c, d, 0.45); k *= 0.82 + 0.36 * step(0.0, q.y + q.x); }",
    "  else if (F < 7.5) { vec2 b = abs(q); float s = min(max(b.x - 0.27, b.y - 0.84), max(b.y - 0.27, b.x - 0.84)); a = smoothstep(0.03, -0.04, s) * (1.0 - smoothstep(0.55, 1.0, u)); k = mix(c, d, smoothstep(-0.05, -0.19, s)); k = mix(k, d * 1.5, smoothstep(-0.2, 0.9, q.y - q.x) * 0.5); a = max(a, exp(-r * r * 5.0) * 0.35 * fin); }",
    "  else if (F < 8.5) { float s = abs(r - 0.78); a = smoothstep(0.13, 0.04, s) + 0.16 * step(r, 0.78) + smoothstep(0.20, 0.10, length(q - vec2(-0.32, 0.36))) * 0.9; a *= 1.0 - smoothstep(0.88, 1.0, u); k = mix(c, d, smoothstep(0.3, -0.6, q.x - q.y)); }",
    "  else if (F < 9.5) { float v = q.y * 0.5 + 0.5, w = 0.62 * sqrt(v) * sqrt(max(0.0, 1.0 - pow(v, 4.0))); a = smoothstep(w, w - 0.10, abs(q.x)) * (1.0 - smoothstep(0.7, 1.0, u)); k = mix(c, d * 1.2, smoothstep(0.18, 0.05, length((q - vec2(-0.16, 0.34)) * vec2(1.0, 0.7)))); k = mix(k, c * 0.6, smoothstep(0.1, 0.5, q.x)); }",
    "  else if (F < 10.5) { a = smoothstep(0.14, 0.0, abs(r - 0.84)) * fin; k = mix(c, d, 0.4); }",
    "  else if (F < 11.5) { float h = q.y * 1.12 + 0.12 - sqrt(abs(q.x)) * 0.72, s = q.x * q.x * 1.1 + h * h; a = smoothstep(0.74, 0.66, s) * (1.0 - smoothstep(0.6, 1.0, u)); k = mix(c, d * 1.2, smoothstep(0.24, 0.08, length(q - vec2(-0.38, 0.42)))); k = q.x > 0.0 ? k * 0.80 : k; a = max(a, exp(-r * r * 4.0) * 0.3 * fin); }",
    "  else if (F < 12.5) { vec2 b = q - vec2(-0.26, -0.58); b = vec2(b.x * 0.94 + b.y * 0.34, b.y * 0.94 - b.x * 0.34); float s = length(b * vec2(1.0, 1.35)) - 0.30, l = max(abs(q.x - 0.0) - 0.055, abs(q.y - 0.14) - 0.70), f = max(abs(q.y - 0.72 + max(q.x, 0.0) * 0.75) - 0.12, abs(q.x - 0.24) - 0.26); s = min(s, min(l, f)); a = smoothstep(0.04, -0.03, s) * (1.0 - smoothstep(0.6, 1.0, u)); k = mix(c, d, 0.25 + 0.5 * smoothstep(-0.8, 0.8, q.y)); }",
    "  else if (F < 13.5) { float w = atan(q.y, q.x) + g * 6.3, n = 6.2832 / (5.0 + floor(g * 3.0)), s = floor(w / n), p = cos(w - (s + 0.5) * n) * r * (0.86 + 0.34 * h1(vec2(s, g))); a = smoothstep(0.80, 0.74, p) * (1.0 - smoothstep(0.82, 1.0, u)); k = mix(d, c, 0.25 + 0.75 * h1(vec2(s + 3.0, g * 7.0))); k = mix(k, c * 1.15, step(p, 0.36)); }",
    "  else if (F < 14.5) { vec2 b = abs(q); float s = b.x - 0.07, v = step(b.y, 0.9); float e = abs(q.x * (g > 0.5 ? 1.0 : -1.0) + q.y - (fract(g * 7.0) - 0.4)) - 0.09, f = abs(q.y - q.x * 0.9 + (fract(g * 13.0) - 0.5)) - 0.08; float z = min(s, max(min(e, f), b.x - 0.52)); a = smoothstep(0.05, -0.03, z) * v * fin; k = mix(c, d * 1.6, smoothstep(0.02, -0.05, z)); }",
    "  else { float n = br(q * vec2(2.0, 1.4) + g * 29.0 - vec2(0.0, t * 0.9)) * 0.7 + br(q * 4.6 + g * 11.0) * 0.3, s = mix(0.84, 0.05, u * u), z = s - r * 0.8 - n * 0.42; a = smoothstep(0.0, 0.14, z) * 0.92; k = mix(c * 1.5, d, smoothstep(0.02, 0.20, z)); }",
    "  if (a < 0.004) discard; gl_FragColor = vec4(k * a, a * m);", FIN, "}"
  ].join("\n");

  /* ---------------- calques ----------------
     b0 place, naissance · b1 rayon, durée, dessin, sens (0 au sol, 1 face caméra) · b2 teinte, matière
     b3 seconde teinte, hasard · b4 angle, rotation, réglages p et q */
  var CV = [
    "attribute vec4 b0, b1, b2, b3, b4; uniform float uT; varying vec2 vU, vW; varying vec4 vC, vD, vI, vR;",
    "void main(){ float age = uT - b0.w, u = age / b1.y; if (u < 0.0 || u >= 1.0) { gl_Position = vec4(3.0, 3.0, 3.0, 1.0); return; }",
    "  float w = b4.x + b4.y * age, s = sin(w), c = cos(w); vec2 q = position.xy, r = vec2(c * q.x - s * q.y, s * q.x + c * q.y) * b1.x; vec4 mv;",
    "  vW = vec2(0.0); if (b1.w < 0.5) { vW = b0.xz + vec2(r.x, -r.y); mv = viewMatrix * modelMatrix * vec4(b0.xyz + vec3(r.x, 0.0, -r.y), 1.0); } else { mv = viewMatrix * modelMatrix * vec4(b0.xyz, 1.0); mv.xy += r; float L = length(mv.xyz); mv.xyz *= max(0.2, 1.0 - 0.75 / L); }",
    "  vU = q; vC = b2; vD = b3; vI = vec4(u, age, b1.z, b1.x); vR = b4; gl_Position = projectionMatrix * mv; }"
  ].join("\n");

  var CF = [
    "varying vec2 vU, vW; varying vec4 vC, vD, vI, vR; uniform vec2 uB;", BRUIT,
    "float seg(vec2 p, vec2 a, vec2 b){ vec2 e = b - a, w = p - a; return length(w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0)); }",
    "void main(){ vec2 q = vU; float u = clamp(vI.x, 0.0, 1.0), t = vI.y, F = floor(vI.z + 0.5), R = vI.w, g = floor(vD.w * 512.0 + 0.5) / 512.0, r = length(q), w = atan(q.y, q.x), a = 0.0, m = vC.w, al = -1.0; vec3 c = vC.rgb, d = vD.rgb, k = c; if (vR.w > 0.5) r = max(abs(q.x), abs(q.y)); vec2 hb = smoothstep(uB + 0.06, uB - 0.02, abs(vW)); float bd = hb.x * hb.y; if (r > 1.0 || bd < 0.01) discard;",
    "  if (F < 0.5) {",                                   // onde : front net, traîne qui se déchire
    "    float f = (1.0 - pow(1.0 - u, 2.6)) * 0.97, x = f - r, e = vR.z / R, n = br(vec2(w * 2.6 + g * 9.0, r * 5.0 - t * 2.0)) * 0.6 + br(vec2(w * 7.0 - g * 5.0, r * 9.0)) * 0.4;",
    "    a = smoothstep(-0.012, 0.012, x) * exp(-max(x, 0.0) / (e * (1.0 + n * 1.6))) * (0.45 + 0.75 * n * smoothstep(0.0, e, x) + 0.55 * exp(-x * x / (e * e * 0.12))); float o = pow(1.0 - u, 1.35); a *= o; k = mix(c, d * 1.7, exp(-x * x / (e * e * 0.10)) * 0.85);",
    "    if (vR.w > 0.2) a *= smoothstep(1.8 * e, 0.35 * e, x) * smoothstep(0.30, 0.80, 0.5 + 0.5 * cos(w * 3.0 + g * 18.85)); }",   // face caméra : trois arcs qui s'écartent, jamais une bulle devant le champion
    "  else if (F < 1.5) { a = pow(max(1.0 - r, 0.0), 1.7) * sin(min(1.0, u * 1.02) * 3.1416) ; k = mix(c, d, exp(-r * r * 9.0) * 0.7); }",
    "  else if (F < 2.5) {",                              // rune : cercle tracé, glyphes et polygone de l'élément
    "    float n = floor(vR.z + 0.5), l = 0.011 + 0.012 / R, z = min(min(abs(r - 0.95), abs(r - 0.895) + l * 0.45), abs(r - 0.60)), x = mod(w, 6.2832 / n) - 3.1416 / n, y = mod(w + 3.1416 / n, 6.2832 / n) - 3.1416 / n;",
    "    z = min(z, min(abs(r * cos(x) - 0.60 * cos(3.1416 / n)), abs(r * cos(y) - 0.60 * cos(3.1416 / n))) + (r > 0.61 ? 1.0 : 0.0));",
    "    float N = 14.0, cw = floor((w + 3.1416) / 6.2832 * N), v = fract((w + 3.1416) / 6.2832 * N) - 0.5; vec2 b = vec2(v * 6.2832 / N * 0.75, r - 0.745) / 0.085; float s1 = h1(vec2(cw, g)), s2 = h1(vec2(cw, g + 3.0)), gl = min(seg(b, vec2(0.0, -0.9), vec2(0.0, 0.9)), min(seg(b, vec2(-0.55, s1 - 0.3), vec2(0.55, s2 - 0.3)), seg(b, vec2(0.0, 0.7 * s1), vec2(s2 - 0.5, -0.8 * s1)))) * 0.085;",
    "    z = min(z, abs(r - 0.745) < 0.10 ? gl : 1.0); float ap = smoothstep(0.0, 0.05, u * 3.4 - fract(w / 6.2832 + g)), ex = smoothstep(1.0, 0.62, u + 0.25 * h1(floor(q * 9.0)));",
    "    a = (smoothstep(l, l * 0.35, z) + exp(-z * 24.0) * 0.30 + (1.0 - r) * 0.10) * ap * ex; k = mix(c, mix(c, d, 0.45) * 1.6, smoothstep(l * 0.8, 0.0, z)); al = a * m; }",
    "  else if (F < 3.5) {",                              // givre : cristaux qui gagnent le sol
    "    vec3 v = cel(q * R * 2.1 + g * 20.0), v2 = cel(q * R * 5.2 + g * 9.0); float f = (1.0 - pow(1.0 - min(1.0, u * 3.2), 3.0)) * (vR.w > 0.5 ? 1.2 : 0.98), x = f - r - v.y * 0.16; float on = smoothstep(0.0, 0.03, x), ex = 1.0 - smoothstep(0.55, 1.0, u + v.y * 0.18);",
    "    float l = smoothstep(0.10, 0.0, v.x) + 0.45 * smoothstep(0.08, 0.0, v2.x); a = on * ex * (0.40 + 0.22 * v.y + l * 0.75); k = mix(c, d, clamp(l * 0.9 + v.y * 0.35, 0.0, 1.0)) * (1.0 + 1.1 * exp(-abs(x) * 26.0) * (1.0 - u)); al = a * 0.72; a *= 1.0; }",
    "  else if (F < 4.5) {",                              // brûlure : sol noirci, braises dans les fentes
    "    vec3 v = cel(q * R * 1.9 + g * 20.0); float n = br(q * R * 1.6 + g * 7.0), b = smoothstep(1.0, 0.35, r + n * 0.45), on = smoothstep(0.0, 0.10, min(1.0, u * 9.0) - r), ch = pow(1.0 - u, 1.7) * (0.75 + 0.25 * sin(t * 9.0 + v.y * 20.0));",
    "    float l = smoothstep(0.09, 0.0, v.x) * smoothstep(1.0, 0.25, r + v.y * 0.35); al = b * 0.74 * (1.0 - smoothstep(0.55, 1.0, u)) * on; k = vec3(0.020, 0.012, 0.010) * al + mix(c, d, l * ch) * (l * 2.6 + b * b * 0.35) * ch * on; gl_FragColor = vec4(k, al) * bd;", FIN, "    return; }",
    "  else if (F < 5.5) {",                              // flaque : nappe épaisse qui bouillonne
    "    float n = br(q * 3.0 + g * 11.0) * 0.55 + br(q * 6.5 - g * 7.0 + t * 0.25) * 0.25, f = min(1.0, u * 5.0) * (1.0 - 0.55 * smoothstep(0.6, 1.0, u)), x = f * 0.92 - r - n * 0.42 + 0.14; a = smoothstep(0.0, 0.03, x); vec3 v = cel(q * R * 2.4 + vec2(g * 9.0, floor(t * 2.2 + 0.5) * 3.1)); float bu = smoothstep(0.03, 0.0, abs(v.z - 0.26 * fract(t * 1.3 + v.y))) * step(0.55, v.y);",
    "    k = mix(d, c, smoothstep(0.0, 0.32, x)); k += c * bu * 1.4 + mix(c, vec3(1.0), 0.6) * smoothstep(0.045, 0.0, abs(x - 0.035)) * 0.8; al = a * 0.82 * (1.0 - smoothstep(0.8, 1.0, u)); a = al; }",
    "  else if (F < 6.5) { float f = 1.0 - pow(1.0 - u, 1.8), s = 0.0; for (int i = 0; i < 3; i++) { float x = r - f * (1.0 - float(i) * 0.24); s += exp(-x * x * (420.0 + float(i) * 260.0)) * (1.0 - float(i) * 0.26); } a = s * (1.0 - u) * smoothstep(1.0, 0.9, r); k = mix(c, d * 1.3, s * 0.7); }",
    "  else if (F < 7.5) {",                              // impact : étoile qui s'ouvre puis se vide du cœur vers les pointes ; q : contour de dessin animé
    "    float n = floor(vR.z + 0.5), x = w / 6.2832 * n + g * 5.0, i = floor(mod(floor(x), n) + 0.5), v = abs(fract(x) - 0.5) * 2.0, h = 0.62 + 0.38 * h1(vec2(i, g)), s = mix(0.30, h, pow(1.0 - v, 1.5)) * (1.0 - vR.w), p = min(1.0, u / 0.16); p = p * (2.0 - p); float o = r / (s * p + 0.001), cx = smoothstep(0.28, 1.0, u); a = smoothstep(1.0, 0.95, o) * smoothstep(cx - 0.04, cx + 0.04, o + 0.02);",
    "    k = mix(d * 2.3, mix(c, d, 0.5) * 1.7, smoothstep(0.18, 0.30, o)); k = mix(k, c * 1.35, smoothstep(0.50, 0.62, o)); a += exp(-r * r * 6.0) * 0.55 * (1.0 - u) * (1.0 - m);",
    "    if (vR.w > 0.01) { float b = smoothstep(1.0 + vR.w * 1.3, 0.97 + vR.w * 1.3, r / (s * p + 0.001) - 0.10 * step(0.5, v)) * smoothstep(cx - 0.10, cx - 0.02, o) * smoothstep(0.86, 0.62, u); b = max(b, min(a, 1.0)); k = (k * a + vec3(0.010, 0.022, 0.05) * max(b - a, 0.0)) / max(b, 0.001); a = b; al = b; } }",
    "  else if (F < 8.5) { float n = floor(vR.z + 0.5), x = w / 6.2832 * n + g * 3.0, i = floor(mod(floor(x), n) + 0.5), h = h1(vec2(i, g)), v = abs(fract(x) - 0.5) * 2.0, f = 0.30 + 0.60 * (1.0 - pow(1.0 - u, 2.4)) * (0.65 + 0.35 * h), l = 0.16 + 0.44 * h * (1.0 - u), z = clamp((r - f) / l, 0.0, 1.0); a = step(f, r) * step(r, f + l) * smoothstep(0.0, 0.06, 0.21 * sin(pow(z, 0.7) * 3.1416) * (1.0 - z * 0.4) - v * r * 0.62) * step(0.42, h) * (1.0 - u * u) * 0.9; k = mix(c, d * 1.5, step(0.72, h)); }",
    "  else if (F < 9.5) { vec2 s = vec2(w * 2.2, log(r + 0.04) * 1.5) + g * 8.0; vec3 v = cel(vec2(q * R * 1.5 + g * 20.0)); float x = h1(vec2(floor(w * 1.9 + g * 4.0), g)), l = smoothstep(0.085 * (1.15 - r), 0.0, v.x + 0.03 * br(q * 14.0)) * smoothstep(0.55 + 0.45 * x, 0.1, r), on = smoothstep(0.0, 0.08, min(1.0, u * 8.0) - r); a = l * on * pow(1.0 - u, 1.2); k = mix(c, d * 1.6, (1.0 - u) * smoothstep(0.7, 0.0, r)); }",
    "  else if (F < 10.5) { float s = sin(w * floor(vR.z + 0.5) + log(r + 0.03) * 6.5 + t * 11.0), f = max(sin(min(1.0, u * 1.02) * 3.1416), 0.0), n = br(q * 5.0 + g * 9.0); a = smoothstep(0.1, 0.9, s + n * 0.5) * smoothstep(1.0, 0.45, r) * smoothstep(0.02, 0.30, r) * pow(f, 0.6); k = mix(c, d * 1.4, smoothstep(0.55, 0.05, r) * 0.7); al = m > 0.0 ? max(a * 0.8, smoothstep(0.75, 0.0, r) * 0.7 * f) : a * 0.0; }",
    "  else if (F < 11.5) {",                              // fleur : pétales et tiges qui poussent
    "    float n = floor(vR.z + 0.5), f = 1.0 - pow(1.0 - min(1.0, u * 2.4), 3.0), v = w * n * 0.5, p = abs(cos(v)), s = (0.34 + 0.62 * pow(p, 0.7)) * f, p2 = abs(sin(v)), s2 = (0.20 + 0.42 * pow(p2, 0.8)) * f, l = 0.018 + 0.010 / R; float z = min(abs(r - s), min(abs(r - s2), abs(r - 0.16 * f))); a = (smoothstep(l, l * 0.3, z) + exp(-z * 26.0) * 0.28 + 0.13 * smoothstep(s, s * 0.3, r)) * (1.0 - smoothstep(0.55, 1.0, u)); k = mix(c, d * 1.4, smoothstep(l, 0.0, z)); }",
    "  else if (F < 12.5) {",                             // lame : croissant balayé ; p : demi-ouverture, q : épaisseur
    "    float x = w / vR.z, th = max(vR.w, 0.05), h = th * pow(max(cos(x * 1.5708), 0.0), 0.75) + 0.001, y = r - 0.90 + th, hd = -1.1 + 2.4 * (1.0 - pow(1.0 - min(1.0, u * 2.8), 3.0)), tl = -1.3 + 2.6 * smoothstep(0.22, 1.0, u);",
    "    float e = step(abs(x), 1.0) * smoothstep(hd, hd - 0.15, x) * smoothstep(tl - 0.5, tl + 0.3, x), b = smoothstep(h, h * 0.55, abs(y)); a = e * (b + exp(-abs(y) * 13.0) * 0.32 * h / th); k = mix(c * 1.2, d * 2.4, b * smoothstep(-0.55, 0.45, y / h)); }",
    "  else {",                                           // griffes : trois lacérations parallèles
    "    for (int i = 0; i < 3; i++) { float f = float(i) - 1.0, x = q.x / (0.93 - 0.13 * abs(f)), y = q.y - f * 0.34 + 0.20 * x * x - 0.07, h = 0.10 * pow(max(1.0 - x * x, 0.0), 0.8) * (abs(f) < 0.5 ? 1.2 : 0.85) + 0.001, hd = -1.1 + 2.4 * (1.0 - pow(1.0 - clamp(u * 3.0 - 0.22 * (f + 1.0), 0.0, 1.0), 3.0)), tl = -1.3 + 2.6 * smoothstep(0.35, 1.0, u);",
    "      float e = step(abs(x), 1.0) * smoothstep(hd, hd - 0.15, x) * smoothstep(tl - 0.5, tl + 0.3, x), b = smoothstep(h, h * 0.6, abs(y)); a = max(a, e * (b + exp(-abs(y) * 13.0) * 0.45 * (1.0 - x * x))); k = mix(k, d * 2.2, e * smoothstep(h * 0.46, h * 0.16, abs(y))); } }",
    "  if (al < 0.0) al = a * m; if (max(a, al) < 0.004) discard; gl_FragColor = vec4(k * a, al) * bd;", FIN, "}"
  ].join("\n");

  function create(o) {
    var THREE = o.THREE, parent = o.parent, T = { value: 0 }, BORD = { value: new THREE.Vector2(99, 99) }, vivants = [], camera = o.camera, V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Vector3();
    var libre = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, transparent: true, depthWrite: false, side: THREE.DoubleSide };
    function lin(h) { return h && h.isColor ? h : new THREE.Color(h).convertSRGBToLinear(); }
    function quantite(n) { return Math.max(1, Math.round(n * (o.calme && o.calme() ? 0.35 : LuxRender.actif.fx))); }

    /* réserve : un tampon unique, relu en anneau */
    function reserve(max, pas, noms, vs, fs, ordre) {
      var A = new Float32Array(max * pas), B = new THREE.InstancedInterleavedBuffer(A, pas, 1), G = new THREE.InstancedBufferGeometry(), n = 0, bas = 1e9, haut = -1;
      B.setUsage(THREE.DynamicDrawUsage);
      G.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); G.setIndex([0, 1, 2, 0, 2, 3]); G.instanceCount = max;
      noms.forEach(function (k, i) { G.setAttribute(k, new THREE.InterleavedBufferAttribute(B, 4, i * 4)); });
      for (var i = 0; i < max; i++) { A[i * pas + 3] = -99; A[i * pas + (pas === PAS ? 7 : 5)] = 0.01; }
      var me = new THREE.Mesh(G, new THREE.ShaderMaterial(Object.assign({ uniforms: { uT: T, uB: BORD }, vertexShader: vs, fragmentShader: fs }, libre)));
      me.frustumCulled = false; me.renderOrder = ordre; me.visible = false; me.raycast = function () {}; me.fin = 0; parent.add(me);
      return {
        me: me,
        prend: function (vie) { var i = n; n = (n + 1) % max; bas = Math.min(bas, i); haut = Math.max(haut, i); me.fin = Math.max(me.fin, T.value + vie); return i * pas; },
        A: A,
        envoie: function () {
          me.visible = me.fin > T.value;
          if (haut < 0) return;
          B.updateRange.offset = bas * pas; B.updateRange.count = (haut - bas + 1) * pas; B.needsUpdate = true; bas = 1e9; haut = -1;
        },
        libere: function () { parent.remove(me); G.dispose(); me.material.dispose(); }
      };
    }
    var P = reserve(MAXP, PAS, ["a0", "a1", "a2", "a3", "a4", "a5", "a6"], PV, PF, 14), C = reserve(MAXC, PASC, ["b0", "b1", "b2", "b3", "b4"], CV, CF, 11);

    function un(v, d) { return Array.isArray(v) ? v[0] + Math.random() * (v[1] - v[0]) : v === undefined ? d : v; }

    /* gerbe : n particules. x,y,z départ ; r rayon de départ ; v vitesse vers l'extérieur ; haut vitesse vers le haut ;
       dx,dz,cone : jet orienté ; but {x,y,z} et serre : aspirées ; vie, taille [min,max], fin (taille finale / départ),
       poids, frein, matiere, etire, tourne, agite, retard, c et c2 (tableaux acceptés), force (éclat) */
    function gerbe(f, s) {
      var F = FORMES[f], n = quantite(s.n || 8), i, c = [].concat(s.c).map(lin), c2 = [].concat(s.c2 === undefined ? 0xffffff : s.c2).map(lin), A = P.A, k = s.force === undefined ? 1 : s.force;
      for (i = 0; i < n; i++) {
        var a = s.dx !== undefined ? Math.atan2(s.dx, s.dz) + (Math.random() - 0.5) * (s.cone || 1) : (i + Math.random() * 0.8) / n * 6.2832 + (s.angle || 0), r = un(s.r, 0) * (s.plein ? Math.sqrt(Math.random()) : 1), v = un(s.v, 0), life = un(s.vie, 0.6), t = un(s.taille, 0.1), w = life + un(s.retard, 0), j = P.prend(w), q = c[i % c.length], q2 = c2[i % c2.length];
        A[j] = s.x + Math.sin(a) * r; A[j + 1] = s.y + un(s.dy, 0); A[j + 2] = s.z + Math.cos(a) * r; A[j + 3] = T.value + w - life;
        A[j + 4] = Math.sin(a) * v; A[j + 5] = un(s.haut, 0); A[j + 6] = Math.cos(a) * v; A[j + 7] = life;
        if (s.but) { A[j + 8] = s.but.x; A[j + 9] = s.but.y; A[j + 10] = s.but.z; A[j + 11] = s.serre || 2.2; } else { A[j + 8] = s.agite || 0; A[j + 9] = A[j + 10] = A[j + 11] = 0; }
        A[j + 12] = t; A[j + 13] = t * (s.fin === undefined ? 1 : s.fin); A[j + 14] = s.poids || 0; A[j + 15] = s.frein || 0;
        A[j + 16] = q.r * k; A[j + 17] = q.g * k; A[j + 18] = q.b * k; A[j + 19] = s.matiere || 0;
        A[j + 20] = q2.r * k; A[j + 21] = q2.g * k; A[j + 22] = q2.b * k; A[j + 23] = F;
        A[j + 24] = s.droit ? 0 : s.penche ? (Math.random() - 0.5) * s.penche : Math.random() * 6.2832; A[j + 25] = s.droit ? 0 : (Math.random() - 0.5) * (s.tourne || 0); A[j + 26] = s.etire || 0; A[j + 27] = Math.random();
      }
    }

    /* calque : un grand dessin au sol (ou face caméra). p, q : réglages du dessin (épaisseur, côtés, ouverture) */
    /* part de matière par défaut : assombrit un peu le sol sous le motif, sa couleur se lit même sur une case claire */
    var CORPS = { rune: 0.85, onde: 0.5, rides: 0.5, fissures: 0.7, fleur: 0.6, spirale: 0.8, rayons: 0.3, lame: 0.55, griffes: 0.55 };
    function calque(nom, s) {
      var j = C.prend((s.dur || 0.6) + (s.retard || 0)), A = C.A, c = lin(s.c), c2 = lin(s.c2 === undefined ? 0xffffff : s.c2), k = s.force === undefined ? 1 : s.force, face = !!s.face;
      A[j] = s.x; A[j + 1] = face ? s.y : Math.max(s.y || 0, SOL) + 0.004 + (j / PASC % 9) * 0.0012; A[j + 2] = s.z; A[j + 3] = T.value + (s.retard || 0);
      A[j + 4] = s.R || 1; A[j + 5] = s.dur || 0.6; A[j + 6] = CALQUES[nom]; A[j + 7] = face ? 1 : 0;
      A[j + 8] = c.r * k; A[j + 9] = c.g * k; A[j + 10] = c.b * k; A[j + 11] = s.matiere === undefined ? CORPS[nom] || 0 : s.matiere; A[j + 12] = c2.r * k; A[j + 13] = c2.g * k; A[j + 14] = c2.b * k; A[j + 15] = Math.random();
      A[j + 16] = s.angle === undefined ? Math.random() * 6.28 : s.angle; A[j + 17] = s.tourne || 0; A[j + 18] = s.p === undefined ? 0.16 : s.p; A[j + 19] = s.q || (face && nom === "onde" ? 0.3 : 0);
    }

    /* ---------------- objets suivis ---------------- */

    var plan = new THREE.PlaneGeometry(1, 1), M = {};
    function matiere(nom, uni, vs, fs, opt) {
      if (!M[nom]) M[nom] = new THREE.ShaderMaterial(Object.assign({ uniforms: { uT: T }, vertexShader: vs, fragmentShader: fs }, libre, opt || {}));
      var m = M[nom].clone(); m.uniforms = Object.assign({ uT: T }, uni); return m;
    }
    function ajoute(me, dur, pas, fin) { me.frustumCulled = false; me.raycast = function () {}; parent.add(me); var e = { me: me, t: 0, dur: dur, pas: pas, fin: fin }; vivants.push(e); return e; }
    function retire(e) { parent.remove(e.me); if (e.me.geometry !== plan) e.me.geometry.dispose(); e.me.material.dispose(); if (e.fin) e.fin(); }

    /* rayon : de A à B, face caméra. suit(e, u) peut déplacer e.a et e.b, régler e.large */
    function rayon(s) {
      var u = { c: { value: lin(s.c) }, d: { value: lin(s.c2 === undefined ? 0xffffff : s.c2) }, a: { value: 1 }, L: { value: 1 }, g: { value: Math.random() }, z: { value: s.zig || 0 } };
      var me = new THREE.Mesh(plan, matiere("rayon", u, "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }",
        ["varying vec2 v; uniform vec3 c, d; uniform float a, uT, L, g, z;", BRUIT,
          "void main(){ float x = v.y * L, y = abs(v.x - 0.5) * 2.0; if (z > 0.0) { float o = (br(vec2(x * 3.2 + g * 40.0, floor(uT * 24.0) * 1.7)) - 0.5) * 1.1 + (br(vec2(x * 9.0 + g * 9.0, floor(uT * 24.0) * 2.3)) - 0.5) * 0.45; y = abs((v.x - 0.5) * 2.0 - o * z * smoothstep(0.0, 0.12, v.y) * smoothstep(1.0, 0.88, v.y)); }",
          "  float n = br(vec2(x * 2.6 - uT * 16.0, v.x * 3.0 + g * 9.0)), n2 = br(vec2(x * 7.0 - uT * 26.0, v.x * 6.0)), co = exp(-y * y * (z > 0.0 ? 320.0 : 46.0)), ga = exp(-y * y * (z > 0.0 ? 46.0 : 7.5)) * (0.45 + 0.75 * n) , b = smoothstep(0.0, 0.03 / max(L, 0.2), v.y) * smoothstep(1.0, 1.0 - 0.02 / max(L, 0.2), v.y);",
          "  vec3 k = d * co * 2.6 + c * (ga * 1.5 + smoothstep(0.72, 0.95, n2) * exp(-y * y * 5.0) * 0.9); gl_FragColor = vec4(k * a * b, 0.0);", FIN, "}"].join("\n")));
      me.renderOrder = 15; me.matrixAutoUpdate = false;
      var e = ajoute(me, s.dur || 0.4, function (e, k) {
        if (s.suit) s.suit(e, k);
        V.copy(e.b).sub(e.a); var L = V.length() || 0.001, cam = camera(); V.divideScalar(L); W.copy(cam.position).sub(e.a).cross(V).normalize(); Q.crossVectors(W, V);
        me.matrix.makeBasis(W.multiplyScalar(e.large), V.multiplyScalar(L), Q); me.matrix.setPosition(e.a.x + V.x * 0.5, e.a.y + V.y * 0.5, e.a.z + V.z * 0.5); me.matrixWorldNeedsUpdate = true;
        u.L.value = L / Math.max(0.12, e.large); u.a.value = e.alpha === undefined ? Math.min(1, k * 14) * (1 - Math.pow(k, 3)) : e.alpha;
      });
      e.a = s.a.clone(); e.b = s.b.clone(); e.large = s.large || 0.3; e.pas(e, 0); return e;
    }

    /* traînée : ruban qui garde les derniers points donnés par `ou()` */
    function traine(s) {
      var N = 22, geo = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) * 6), uv = new Float32Array((N + 1) * 4), idx = [], pts = [], vie = s.vie || 0.22;
      for (var i = 0; i <= N; i++) { uv[i * 4 + 1] = uv[i * 4 + 3] = i / N; uv[i * 4 + 2] = 1; if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
      var u = { c: { value: lin(s.c) }, d: { value: lin(s.c2 === undefined ? 0xffffff : s.c2) }, a: { value: 1 }, g: { value: Math.random() } };
      var me = new THREE.Mesh(geo, matiere("traine", u, "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
        ["varying vec2 v; uniform vec3 c, d; uniform float a, uT, g;", BRUIT,
          "void main(){ float y = abs(v.x - 0.5) * 2.0, n = br(vec2(v.y * 5.0 - uT * 9.0, v.x * 3.5 + g * 20.0)), e = smoothstep(1.0, 0.55, y + n * 0.55 * (1.0 - v.y)) * pow(max(v.y, 0.0), 1.2); vec3 k = mix(c, d * 1.9, smoothstep(0.62, 0.12, y) * smoothstep(0.35, 1.0, v.y)); gl_FragColor = vec4(k * e * a * 1.25, 0.0);", FIN, "}"].join("\n")));
      me.renderOrder = 15; me.visible = false;
      return ajoute(me, (s.dur || 0.5) + vie, function (e, k) {
        if (e.t < (s.dur || 0.5)) { var p = s.ou(e); if (p) pts.push({ v: p.clone(), t: e.t }); }
        while (pts.length > 1 && e.t - pts[0].t > vie) pts.shift();
        me.visible = pts.length > 2; if (!me.visible) return;
        var cu = new THREE.CatmullRomCurve3(pts.map(function (p) { return p.v; }), false, "centripetal"), cam = camera().position, b = cu.getPoint(0), n;
        for (var i = 0; i <= N; i++) {
          n = i < N ? cu.getPoint((i + 1) / N) : b; if (i < N) V.copy(n).sub(b);
          W.copy(cam).sub(b).cross(V).normalize().multiplyScalar((s.large || 0.12) * Math.pow(i / N, 0.7));
          pos[i * 6] = b.x + W.x; pos[i * 6 + 1] = b.y + W.y; pos[i * 6 + 2] = b.z + W.z; pos[i * 6 + 3] = b.x - W.x; pos[i * 6 + 4] = b.y - W.y; pos[i * 6 + 5] = b.z - W.z; b = n;
        }
        geo.attributes.position.needsUpdate = true; u.a.value = e.t < (s.dur || 0.5) ? 1 : 1 - (e.t - (s.dur || 0.5)) / vie;
      });
    }

    /* bulle : bouclier taillé à facettes, bord lumineux, onde au point touché */
    function bulle(s) {
      var g = new THREE.IcosahedronGeometry(1, 3), u = { c: { value: lin(s.c) }, d: { value: lin(s.c2 === undefined ? 0xffffff : s.c2) }, a: { value: 0 }, h: { value: new THREE.Vector4(0, 1, 0, 9) }, bas: { value: s.demi ? 0 : -2 } };
      var me = new THREE.Mesh(g, matiere("bulle", u, "varying vec3 vP, vO; void main(){ vO = position; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        ["varying vec3 vP, vO; uniform vec3 c, d; uniform vec4 h; uniform float a, uT, bas;", BRUIT,
          "void main(){ if (vO.y < bas) discard; vec3 N = normalize(cross(dFdx(vP), dFdy(vP))), V = normalize(cameraPosition - vP); float f = max(1.0 - abs(dot(N, V)), 0.0), k = h1(floor(N.xy * 37.0 + N.z * 11.0)), sc = 0.5 + 0.5 * sin(uT * 2.4 + k * 6.3), w = distance(normalize(vO), h.xyz), ec = (w - h.w * 1.5) * 5.0, o = exp(-ec * ec) * max(0.0, 1.0 - h.w);",
          "  float e = pow(f, 2.2) * 1.25 + 0.05 + sc * k * 0.13 + o * 1.4 + (bas > -1.0 ? exp(-vO.y * 9.0) * 0.8 : 0.0); gl_FragColor = vec4(mix(c, d * 1.4, clamp(pow(f, 5.0) + o, 0.0, 1.0)) * e * a, e * a * 0.12);", FIN, "}"].join("\n"), { extensions: { derivatives: true } }));
      me.position.set(s.x, s.y || 0.1, s.z); me.renderOrder = 13; me.scale.setScalar(0.01);
      var e = ajoute(me, s.dur || 1, function (e, k) {
        if (s.suit) s.suit(e, k); u.h.value.w += e.dt * 1.7; var q = Math.min(1, e.t / (s.ouvre || 0.35)) - 1;
        me.scale.setScalar(Math.max(0.01, s.R * (1 + 2.2 * q * q * q + 1.2 * q * q))); u.a.value = (s.force || 1) * Math.min(1, e.t * 9) * (1 - Math.pow(Math.max(0, (k - 0.6) / 0.4), 2));
      });
      e.touche = function (x, y, z) { V.set(x, y, z).normalize(); u.h.value.set(V.x, V.y, V.z, 0); };
      return e;
    }

    /* colonne de lumière : filets qui montent (sens 1) ou tombent (-1) */
    var tube = null;
    function colonne(s) {
      if (!tube) { tube = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true); tube.translate(0, 0.5, 0); }
      var u = { c: { value: lin(s.c) }, d: { value: lin(s.c2 === undefined ? 0xffffff : s.c2) }, a: { value: 0 }, s: { value: s.sens || 1 }, g: { value: Math.random() } };
      var me = new THREE.Mesh(tube.clone(), matiere("colonne", u, "varying vec2 v; varying vec3 vN, vP; void main(){ v = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        ["varying vec2 v; varying vec3 vN, vP; uniform vec3 c, d; uniform float a, uT, s, g;", BRUIT,
          "void main(){ vec3 V = cameraPosition - vP; V.y = 0.0; float f = pow(abs(dot(normalize(vN * vec3(1.0, 0.0, 1.0)), normalize(V))), 1.3), n = br(vec2(v.x * 22.0 + g * 9.0, v.y * 2.2 - uT * 2.6 * s)), n2 = br(vec2(v.x * 46.0, v.y * 1.3 - uT * 4.4 * s + g * 5.0)), b = pow(max(1.0 - v.y, 0.0), 1.7);",
          "  float e = b * (0.30 + 0.55 * smoothstep(0.35, 0.8, n) + 0.8 * smoothstep(0.66, 0.9, n2)) * (0.25 + 0.75 * f); gl_FragColor = vec4(mix(c, d * 1.5, smoothstep(0.66, 0.92, n2) * 0.8 + b * b * 0.25) * e * a, 0.0);", FIN, "}"].join("\n")));
      me.position.set(s.x, s.y || 0.12, s.z); me.renderOrder = 12;
      return ajoute(me, s.dur || 0.9, function (e, k) {
        var o = Math.min(1, e.t / 0.16); me.scale.set(s.r * (0.55 + 0.45 * o) * (1 - 0.35 * k * k), s.h * (0.3 + 0.7 * o), s.r * (0.55 + 0.45 * o) * (1 - 0.35 * k * k)); u.a.value = (s.force || 1) * o * (1 - Math.pow(k, 2.2));
      });
    }

    /* Alvéoles : distance au bord, puis repère de la cellule. */
    var ALV = "vec3 hx(vec2 p){ vec2 s = vec2(1.0, 1.7320508); vec4 C = floor(vec4(p, p - vec2(0.5, 0.8660254)) / s.xyxy) + 0.5, h = vec4(p - C.xy * s, p - (C.zw + 0.5) * s); bool b = dot(h.xy, h.xy) < dot(h.zw, h.zw); vec2 g = abs(b ? h.xy : h.zw); return vec3(0.5 - max(dot(g, s * 0.5), g.x), b ? C.xy : C.zw + 0.5); }";
    /* plaque : bouclier hexagonal de rayon r, face à +Z ; uniforms a (éclat) et o (onde du choc, 0 à 1) */
    function plaque(r, c, c2) {
      var me = new THREE.Mesh(new THREE.CircleGeometry(r, 6), matiere("plaque", { c: { value: lin(c) }, d: { value: lin(c2) }, a: { value: 1 }, o: { value: 2 }, R: { value: r } }, "varying vec2 v; uniform float R; void main(){ v = position.xy / R; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        ["varying vec2 v; uniform vec3 c, d; uniform float a, o, uT;", BRUIT, ALV,
          "void main(){ vec2 q = abs(v); float b = max(q.y, q.x * 0.8660254 + q.y * 0.5) / 0.8660254, l, n, i, ec = (b - o) * 7.0, e = smoothstep(0.88, 0.91, b); vec3 h = hx(v * 3.3 + 7.0); n = h1(h.yz); l = smoothstep(0.11, 0.03, h.x);",
          "  i = 0.16 + 0.16 * n * (0.5 + 0.5 * sin(uT * 5.0 + n * 6.3)) + l * 0.55 * (0.3 + 0.7 * b) + exp(-abs(b - 0.90) * 20.0) * 0.7 + e * 1.1 + exp(-ec * ec) * 1.2; gl_FragColor = vec4(mix(c, d * 1.7, clamp(e + l * 0.35, 0.0, 1.0)) * i * a, i * a * 0.22);", FIN, "}"].join("\n")));
      me.renderOrder = 13; me.raycast = function () {}; return me;
    }
    /* voile : mur de lumière alvéolé (uv, échelle prise sur l'instance), plus dense en bas */
    function voile(c, c2) {
      return matiere("voile", { c: { value: lin(c) }, d: { value: lin(c2) }, a: { value: 0 } }, "varying vec2 v, L; void main(){ v = uv; mat4 M = modelMatrix;\n#ifdef USE_INSTANCING\n M = modelMatrix * instanceMatrix;\n#endif\n L = vec2(length(M[0].xyz), length(M[1].xyz)); gl_Position = projectionMatrix * viewMatrix * M * vec4(position, 1.0); }",
        ["varying vec2 v, L; uniform vec3 c, d; uniform float a, uT;", BRUIT, ALV,
          "void main(){ vec3 h = hx(v * L * 4.6 + 3.0); float n = h1(h.yz), l = smoothstep(0.13, 0.03, h.x), s = smoothstep(0.12, 0.0, abs(fract(uT * 0.32) * 1.4 - v.y)), i = pow(max(1.0 - v.y, 0.0), 1.6) * (0.26 + l * 0.8 + 0.3 * n * (0.5 + 0.5 * sin(uT * 2.0 + n * 6.3))) + s * l * 0.4 * (1.0 - v.y) + exp(-v.y * 24.0) * 1.2;",
          "  gl_FragColor = vec4(mix(c, d * 1.4, clamp(exp(-v.y * 20.0) + s * l * 0.5, 0.0, 1.0)) * i * a, i * a * 0.15);", FIN, "}"].join("\n"));
    }

    /* choc : l'air se déforme en anneau (rendu dans la passe de distorsion) */
    function choc(x, y, z, R, dur, force) {
      if (!o.post || !o.post() || o.calme && o.calme() || LuxRender.actif.fx < 0.7) return;
      var sc = o.post().chocs, u = { k: { value: 0 }, f: { value: force || 0.02 } };
      var me = new THREE.Mesh(plan, matiere("choc", u, "varying vec2 v; void main(){ v = position.xy * 2.0; vec4 m = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); m.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * m; }",
        "varying vec2 v; uniform float k, f; void main(){ float r = length(v), w = (1.0 - pow(clamp(1.0 - k, 0.0, 1.0), 2.4)) * 0.86, x = (r - w) / 0.15, e = exp(-x * x) * (1.0 - k) * smoothstep(1.0, 0.9, r); gl_FragColor = vec4(-normalize(v + 1e-5) * e * f * sign(x + 0.35), 0.0, 0.0); }", { blending: THREE.AdditiveBlending, depthTest: false }));
      me.position.set(x, y, z); me.scale.setScalar(R * 2); me.frustumCulled = false; sc.add(me);
      vivants.push({ me: me, t: 0, dur: dur || 0.5, pas: function (e, k) { u.k.value = k; }, ailleurs: sc });
    }

    /* lueur : une lampe du plateau prêtée le temps d'un éclat */
    function lueur(x, y, z, c, force, dur) {
      var l = o.lampe && o.lampe.prend(new THREE.Vector3(x, y, z), c, 5.5); if (!l) return;
      vivants.push({ me: null, t: 0, dur: dur, pas: function (e, k) { l.intensity = force * Math.pow(1 - k, 1.8); }, fin: function () { o.lampe.rend(l); } });
      l.intensity = force;
    }

    /* ---------------- vocabulaire ----------------
       Chaque élément frappe, se prépare et marque le sol à sa façon. f : force (0,5 petit coup, 1 capacité, 1,6 coup décisif). */

    function etoile(L, x, y, z, f, n) {
      calque("impact", { x: x, y: y, z: z, R: 0.62 + 0.62 * f, dur: 0.24 + 0.10 * f, c: L[0], c2: L[1], face: true, p: n || 9, matiere: 0.55, force: 1.15 });
      if (f >= 0.8) calque("rayons", { x: x, y: y, z: z, R: 1.15 + 0.95 * f, dur: 0.30, c: L[0], c2: L[1], face: true, p: 34, force: 1.1 });
      lueur(x, y, z, L[0], 2.2 + 3.4 * f, 0.30 + 0.12 * f);
      choc(x, y, z, 0.9 + 1.3 * f, 0.34 + 0.12 * f, 0.010 + 0.014 * f);
    }
    function jet(s, dx, dz, cone) { if (dx || dz) { s.dx = dx; s.dz = dz; s.cone = cone; } return s; }

    var FRAPPES = {
      feu: function (L, x, y, z, dx, dz, f) {
        etoile(L, x, y, z, f, 11);
        gerbe("flamme", { x: x, y: y - 0.15, z: z, n: 9 + 10 * f, r: [0, 0.26], v: [0.4, 1.7 * f + 0.4], haut: [0.6, 1.9], vie: [0.32, 0.62], taille: [0.16, 0.34 + 0.1 * f], fin: 0.5, frein: 2.2, matiere: 0.35, droit: true, c: L[0], c2: L[1] });
        gerbe("trait", jet({ x: x, y: y, z: z, n: 10 + 14 * f, v: [2.2, 5.2], haut: [0.8, 3.6], vie: [0.25, 0.6], taille: [0.05, 0.09], poids: 6, frein: 1.4, etire: 0.75, c: 0xff9a2a, c2: 0xffe6a8, force: 1.7 }, dx, dz, 2.6));
        gerbe("fumee", { x: x, y: y, z: z, n: 5 + 5 * f, r: [0.05, 0.3], v: [0.3, 1.1], haut: [0.5, 1.2], vie: [0.6, 1.05], retard: [0.05, 0.16], taille: [0.14, 0.24], fin: 2.1, frein: 2.4, matiere: 0.85, tourne: 2, c: 0xb8a294, c2: 0x5c463e });
        if (f >= 0.8) calque("brulure", { x: x, z: z, R: 0.85 + 0.75 * f, dur: 1.7, c: L[0], c2: L[1] });
      },
      glace: function (L, x, y, z, dx, dz, f) {
        etoile(L, x, y, z, f * 0.85, 7);
        gerbe("cristal", jet({ x: x, y: y, z: z, n: 9 + 10 * f, v: [1.2, 3.4], haut: [0.8, 3.0], vie: [0.45, 0.8], taille: [0.07, 0.17], fin: 0.7, poids: 8, frein: 0.8, etire: 0.10, matiere: 0.85, c: L[0], c2: L[1] }, dx, dz, 3.4));
        gerbe("fumee", { x: x, y: Math.max(0.25, y - 0.4), z: z, n: 5 + 4 * f, r: [0.1, 0.35], v: [0.5, 1.5], haut: [0.02, 0.3], vie: [0.6, 1.1], taille: [0.16, 0.26], fin: 1.9, frein: 2.8, matiere: 0.55, tourne: 1, c: 0xf2fbff, c2: 0x8fd0f2 });
        gerbe("etoile", { x: x, y: y, z: z, n: 6 + 6 * f, r: [0.1, 0.5], v: [0.1, 0.5], haut: [-0.1, 0.5], vie: [0.4, 1.0], retard: [0, 0.2], taille: [0.06, 0.13], c: L[1], c2: 0xffffff });
        calque("givre", { x: x, z: z, R: 0.7 + 0.75 * f, dur: 1.5, c: L[0], c2: L[1] });
      },
      eau: function (L, x, y, z, dx, dz, f) {
        etoile(L, x, y, z, f * 0.7, 8);
        gerbe("goutte", { x: x, y: y - 0.2, z: z, n: 14 + 16 * f, r: [0.05, 0.25], v: [0.8, 2.6], haut: [1.6, 4.2], vie: [0.5, 0.85], taille: [0.045, 0.10], poids: 9.5, etire: 0.22, matiere: 0.8, c: L[0], c2: L[1] });
        gerbe("fumee", { x: x, y: y - 0.1, z: z, n: 6 + 4 * f, r: [0.05, 0.3], v: [0.6, 1.7], haut: [0.4, 1.3], vie: [0.35, 0.6], taille: [0.12, 0.22], fin: 1.7, frein: 3, matiere: 0.8, tourne: 3, c: 0xffffff, c2: 0x8fdcf8 });
        calque("rides", { x: x, z: z, R: 1.0 + 0.9 * f, dur: 0.85, c: L[0], c2: L[1] });
        calque("disque", { x: x, z: z, R: 0.7 + 0.4 * f, dur: 0.7, c: L[0], c2: L[1], force: 0.6 });
      },
      nature: function (L, x, y, z, dx, dz, f) {
        etoile(L, x, y, z, f * 0.75, 6);
        gerbe("feuille", { x: x, y: y, z: z, n: 10 + 14 * f, r: [0, 0.2], v: [0.7, 2.6], haut: [0.8, 2.6], vie: [0.7, 1.3], taille: [0.07, 0.14], poids: 2.6, frein: 1.7, tourne: 9, agite: 0.12, matiere: 1, c: [L[0], 0xa8e04a, 0x3fa53a], c2: L[1] });
        gerbe("halo", { x: x, y: y - 0.2, z: z, n: 8 + 6 * f, r: [0.1, 0.5], v: [0.1, 0.5], haut: [0.3, 1.0], vie: [0.6, 1.2], taille: [0.05, 0.10], agite: 0.14, c: L[1], c2: L[1], force: 1.3 });
        calque("fleur", { x: x, z: z, R: 0.75 + 0.7 * f, dur: 1.2, c: L[0], c2: L[1], p: 6, tourne: 0.5 });
      },
      ombre: function (L, x, y, z, dx, dz, f) {
        calque("impact", { x: x, y: y, z: z, R: 0.6 + 0.6 * f, dur: 0.28, c: L[0], c2: L[1], face: true, p: 7, force: 1.2 });
        gerbe("ombre", { x: x, y: y - 0.1, z: z, n: 8 + 8 * f, r: [0, 0.2], v: [0.5, 1.9], haut: [0.1, 1.4], vie: [0.5, 0.95], taille: [0.16, 0.32], fin: 1.7, frein: 2.6, matiere: 0.95, tourne: 4, c: L[0], c2: L[2] });
        gerbe("trait", { x: x, y: y, z: z, n: 8 + 8 * f, v: [1.4, 3.6], haut: [-0.4, 1.8], vie: [0.22, 0.45], taille: [0.05, 0.09], frein: 2.6, etire: 0.9, c: L[0], c2: L[1], force: 1.6 });
        calque("spirale", { x: x, z: z, R: 0.8 + 0.6 * f, dur: 0.9, c: L[0], c2: L[1], p: 3, matiere: 1 });
        choc(x, y, z, 0.9 + f, 0.4, -0.018 * f); lueur(x, y, z, L[0], 2 + 2.6 * f, 0.4);
      },
      poison: function (L, x, y, z, dx, dz, f) {
        etoile(L, x, y, z, f * 0.6, 8);
        gerbe("goutte", { x: x, y: y, z: z, n: 10 + 12 * f, v: [0.7, 2.4], haut: [0.8, 3.2], vie: [0.45, 0.8], taille: [0.05, 0.11], poids: 8, etire: 0.18, matiere: 0.9, c: L[0], c2: L[1] });
        gerbe("bulle", { x: x, y: 0.2, z: z, n: 7 + 7 * f, r: [0.05, 0.6], plein: true, haut: [0.3, 1.0], vie: [0.7, 1.4], retard: [0, 0.3], taille: [0.05, 0.12], fin: 1.3, agite: 0.10, c: L[0], c2: L[1] });
        gerbe("ombre", { x: x, y: y - 0.2, z: z, n: 5 + 5 * f, r: [0, 0.25], v: [0.2, 0.8], haut: [0.2, 0.7], vie: [0.8, 1.4], taille: [0.18, 0.30], fin: 1.8, frein: 1.8, matiere: 0.6, tourne: 1.5, c: L[0], c2: 0x2c5a18 });
        calque("flaque", { x: x, z: z, R: 0.6 + 0.6 * f, dur: 1.7, c: L[0], c2: L[2] });
      },
      soin: function (L, x, y, z, dx, dz, f) {
        colonne({ x: x, z: z, r: 0.42 + 0.14 * f, h: 1.6 + 0.6 * f, dur: 1.0, c: L[0], c2: L[1], force: 0.9 });
        gerbe("croix", { x: x, y: 0.35, z: z, n: 6 + 6 * f, r: [0.25, 0.55], haut: [0.5, 1.25], vie: [0.7, 1.25], retard: [0, 0.35], taille: [0.06, 0.12], agite: 0.06, droit: true, c: L[0], c2: L[1], force: 1.3 });
        gerbe("halo", { x: x, y: 0.3, z: z, n: 12 + 8 * f, r: [0.1, 0.6], haut: [0.5, 1.7], vie: [0.6, 1.2], retard: [0, 0.4], taille: [0.03, 0.08], agite: 0.1, c: L[0], c2: L[1], force: 1.6 });
        calque("fleur", { x: x, z: z, R: 0.75 + 0.4 * f, dur: 1.2, c: L[0], c2: L[1], p: 8, tourne: 0.6 }); lueur(x, 1, z, L[0], 1.8 + f, 0.8);
      },
      son: function (L, x, y, z, dx, dz, f) {
        etoile(L, x, y, z, f * 0.7, 12);
        for (var i = 0; i < 3; i++) calque("onde", { x: x, y: y, z: z, R: 0.8 + 0.55 * f + i * 0.28, dur: 0.42 + i * 0.09, retard: i * 0.07, c: i % 2 ? L[1] : L[0], c2: L[1], face: true, p: 0.07, force: 1.1 });
        gerbe("note", { x: x, y: y, z: z, n: 4 + 5 * f, r: [0.05, 0.25], v: [0.5, 1.5], haut: [0.6, 1.6], vie: [0.7, 1.2], taille: [0.10, 0.17], frein: 1.6, agite: 0.12, penche: 0.8, tourne: 1.2, matiere: 0.7, c: [L[0], 0xffd45a, 0xff8fe0], c2: L[1], force: 1.15 });
        gerbe("trait", { x: x, y: y, z: z, n: 8 + 8 * f, v: [1.6, 3.6], haut: [-0.5, 2], vie: [0.2, 0.45], taille: [0.045, 0.08], frein: 2, etire: 0.8, c: L[0], c2: L[1], force: 1.6 });
      },
      lumiere: function (L, x, y, z, dx, dz, f) {
        etoile(L, x, y, z, f * 0.9, 8);
        gerbe("etoile", { x: x, y: y, z: z, n: 12 + 12 * f, r: [0, 0.15], v: [0.5, 2.4], haut: [0.3, 2.2], vie: [0.5, 1.1], taille: [0.08, 0.19], fin: 0.5, poids: 1.6, frein: 1.8, tourne: 6, c: [0xff5fa2, 0xffb347, 0xfff07a, 0x6ee7b7, 0x5cc8ff, 0xb98cff], c2: 0xffffff, force: 1.5 });
        gerbe("cristal", { x: x, y: y, z: z, n: 5 + 6 * f, v: [0.8, 2.2], haut: [0.8, 2.4], vie: [0.45, 0.8], taille: [0.06, 0.12], poids: 7, tourne: 12, matiere: 0.6, c: [0xb98cff, 0xff9fd8, 0x8fe0ff], c2: 0xffffff });
        calque("onde", { x: x, z: z, R: 1.0 + 0.8 * f, dur: 0.55, c: L[0], c2: L[1], p: 0.16 });
      },
      foudre: function (L, x, y, z, dx, dz, f) {
        etoile(L, x, y, z, f, 10);
        for (var i = 0; i < 3 + 2 * f; i++) { var a = Math.random() * 6.28, r = 0.5 + Math.random() * 0.7 * f; rayon({ a: new THREE.Vector3(x, y, z), b: new THREE.Vector3(x + Math.sin(a) * r, y + (Math.random() - 0.6) * 0.9, z + Math.cos(a) * r), dur: 0.16 + Math.random() * 0.14, large: 0.34, zig: 0.9, c: L[0], c2: L[1] }); }
        gerbe("trait", jet({ x: x, y: y, z: z, n: 12 + 12 * f, v: [2.4, 6], haut: [-0.4, 3], vie: [0.16, 0.42], taille: [0.04, 0.075], poids: 4, frein: 2, etire: 1.1, c: L[0], c2: L[1], force: 2 }, dx, dz, 2.4));
        calque("fissures", { x: x, z: z, R: 0.8 + 0.6 * f, dur: 0.6, c: L[0], c2: L[1], force: 1.6 });
      },
      or: function (L, x, y, z, dx, dz, f) {
        etoile(L, x, y, z, f, 8);
        gerbe("cristal", { x: x, y: y, z: z, n: 7 + 8 * f, v: [0.9, 2.8], haut: [1, 3], vie: [0.5, 0.85], taille: [0.05, 0.11], poids: 8, tourne: 14, matiere: 0.9, c: L[0], c2: L[1] });
        gerbe("etoile", { x: x, y: y, z: z, n: 8 + 8 * f, r: [0.1, 0.4], v: [0.2, 1.2], haut: [0.1, 1.2], vie: [0.4, 0.9], taille: [0.08, 0.17], frein: 1.6, c: L[0], c2: 0xffffff, force: 1.5 });
        calque("onde", { x: x, z: z, R: 0.9 + 0.7 * f, dur: 0.5, c: L[0], c2: L[1], p: 0.14 });
      },
      terre: function (L, x, y, z, dx, dz, f) {
        etoile(L, x, y, z, f * 0.9, 9);
        gerbe("roche", jet({ x: x, y: Math.max(0.2, y - 0.5), z: z, n: 7 + 10 * f, r: [0, 0.2], v: [0.9, 2.8], haut: [1.4, 4], vie: [0.6, 1.0], taille: [0.05, 0.13], poids: 10, tourne: 12, matiere: 1, c: L[0], c2: L[2] }, dx, dz, 4.5));
        poussiere(x, z, 6 + 8 * f, 0.6 + 0.6 * f); if (f >= 0.8) calque("fissures", { x: x, z: z, R: 0.9 + 0.8 * f, dur: 0.9, c: L[0], c2: L[1] });
      },
      plasma: function (L, x, y, z, dx, dz, f) {
        etoile(L, x, y, z, f * 0.6, 6);
        calque("rune", { x: x, y: y, z: z, R: 0.36 + 0.26 * f, dur: 0.3, c: L[0], c2: L[0], face: true, p: 6, tourne: 3, force: 0.85 });
        gerbe("trait", jet({ x: x, y: y, z: z, n: 12 + 10 * f, v: [1.8, 4.6], haut: [-0.4, 2.6], vie: [0.2, 0.5], taille: [0.045, 0.085], frein: 2.2, etire: 0.8, c: L[0], c2: L[1], force: 1.8 }, dx, dz, 3));
        gerbe("halo", { x: x, y: y, z: z, n: 6 + 5 * f, v: [0.3, 1.2], haut: [0, 0.8], vie: [0.4, 0.8], taille: [0.08, 0.17], frein: 2, c: L[0], c2: L[1], force: 1.3 });
      },
      vie: function (L, x, y, z, dx, dz, f) {
        etoile(L, x, y, z, f * 0.6, 8);
        gerbe("coeur", { x: x, y: y, z: z, n: 5 + 6 * f, r: [0.05, 0.3], v: [0.3, 1.1], haut: [0.6, 1.5], vie: [0.7, 1.2], taille: [0.08, 0.16], frein: 1.6, agite: 0.08, droit: true, matiere: 0.7, c: L[0], c2: L[1], force: 1.15 });
        gerbe("halo", { x: x, y: y, z: z, n: 10 + 6 * f, v: [0.2, 1.4], haut: [0.2, 1.6], vie: [0.5, 1], taille: [0.04, 0.09], frein: 1.5, c: L[0], c2: L[1], force: 1.6 });
        calque("onde", { x: x, z: z, R: 0.9 + 0.6 * f, dur: 0.6, c: L[0], c2: L[1], p: 0.18 });
      },
      espace: function (L, x, y, z, dx, dz, f) {
        calque("spirale", { x: x, z: z, R: 0.9 + 0.5 * f, dur: 0.8, c: L[0], c2: L[1], p: 4, matiere: 1 }); colonne({ x: x, z: z, r: 0.44, h: 2.1, dur: 0.6, c: L[0], c2: L[1], sens: -1 });
        gerbe("trait", { x: x, y: y, z: z, n: 14 + 10 * f, r: [0.5, 1.1], dy: [-0.6, 0.8], vie: [0.22, 0.45], but: { x: x, y: y, z: z }, serre: 1.6, taille: [0.05, 0.09], etire: 0.5, c: L[0], c2: L[1], force: 1.7 });
        calque("impact", { x: x, y: y, z: z, R: 0.6 + 0.5 * f, dur: 0.3, retard: 0.1, c: L[0], c2: L[1], face: true, p: 8, force: 1.2 }); choc(x, y, z, 1.4 + f, 0.5, -0.026); lueur(x, y, z, L[0], 3 + 2 * f, 0.5);
      },
      pasteque: function (L, x, y, z, dx, dz, f) {
        etoile(L, x, y, z, f * 0.75, 8);
        gerbe("goutte", { x: x, y: y, z: z, n: 12 + 12 * f, v: [0.7, 2.6], haut: [0.6, 3], vie: [0.4, 0.75], taille: [0.045, 0.095], poids: 8.5, etire: 0.2, matiere: 0.95, c: L[0], c2: 0xffb0a8 });
        gerbe("roche", { x: x, y: y, z: z, n: 4 + 5 * f, v: [0.7, 2.2], haut: [1, 2.8], vie: [0.55, 0.9], taille: [0.045, 0.08], poids: 9, tourne: 14, matiere: 1, c: 0x6fc74a, c2: L[2] });
        gerbe("goutte", { x: x, y: y, z: z, n: 4 + 3 * f, v: [0.8, 2.4], haut: [1, 2.8], vie: [0.5, 0.8], taille: 0.026, poids: 9, matiere: 1, c: 0x1a1210, c2: 0x6a5a50 });
        calque("flaque", { x: x, z: z, R: 0.42 + 0.3 * f, dur: 1.0, c: 0xff5a60, c2: 0xb01a2a });
      },
      serum: function (L, x, y, z, dx, dz, f) {
        etoile(L, x, y, z, f * 0.6, 7);
        gerbe("goutte", { x: x, y: y, z: z, n: 9 + 8 * f, v: [0.6, 2.1], haut: [0.6, 2.6], vie: [0.4, 0.7], taille: [0.04, 0.085], poids: 8, etire: 0.2, matiere: 0.85, c: L[0], c2: L[1] });
        gerbe("bulle", { x: x, y: y - 0.2, z: z, n: 4 + 4 * f, r: [0, 0.3], v: [0.1, 0.4], haut: [0.3, 0.8], vie: [0.5, 0.9], taille: [0.04, 0.09], fin: 1.3, agite: 0.06, c: L[0], c2: L[1] });
      }
    };

    FRAPPES.rose = FRAPPES.serum;
    FRAPPES.poudre = function (L, x, y, z, dx, dz, f) {
      etoile(L, x, y, z, f * 0.8, 10);
      gerbe("trait", jet({ x: x, y: y, z: z, n: 12 + 14 * f, v: [2.4, 5.8], haut: [-0.2, 3], vie: [0.2, 0.5], taille: [0.045, 0.08], poids: 7, frein: 1.8, etire: 0.9, c: L[0], c2: L[1], force: 1.9 }, dx, dz, 1.9));
      gerbe("fumee", jet({ x: x, y: y, z: z, n: 5 + 5 * f, r: [0, 0.15], v: [0.5, 1.6], haut: [0.2, 0.9], vie: [0.5, 0.9], taille: [0.10, 0.18], fin: 2.2, frein: 3, matiere: 0.8, tourne: 2, c: 0xd8cfc4, c2: 0x7a6c60 }, dx, dz, 2.6));
      if (f >= 0.8) calque("onde", { x: x, z: z, R: 1 + 0.7 * f, dur: 0.5, c: L[0], c2: L[1], p: 0.14 });
    };
    FRAPPES.neige = function (L, x, y, z, dx, dz, f) {
      etoile(L, x, y, z, f * 0.8, 6);
      gerbe("fumee", jet({ x: x, y: y - 0.2, z: z, n: 9 + 10 * f, r: [0, 0.2], v: [0.8, 3.2], haut: [0.4, 2.2], vie: [0.45, 0.85], taille: [0.10, 0.22], fin: 1.7, poids: 2.4, frein: 2.2, matiere: 0.95, tourne: 4, c: 0xffffff, c2: 0x9fcdf0 }, dx, dz, 2.6));
      gerbe("etoile", { x: x, y: y, z: z, n: 7 + 7 * f, r: [0.1, 0.4], v: [0.3, 1.4], haut: [0, 1.4], vie: [0.4, 0.9], taille: [0.05, 0.11], poids: 1.4, frein: 1.6, c: L[0], c2: 0xffffff, force: 1.4 });
      calque("onde", { x: x, z: z, R: 0.9 + 0.8 * f, dur: 0.5, c: L[0], c2: L[1], p: 0.22 });
    };
    FRAPPES.magie = function (L, x, y, z, dx, dz, f) {
      etoile(L, x, y, z, f * 0.7, 6);
      calque("rune", { x: x, y: y, z: z, R: 0.5 + 0.35 * f, dur: 0.5, c: L[0], c2: L[1], face: true, p: 6, tourne: -2.5, force: 1.2 });
      gerbe("etoile", { x: x, y: y, z: z, n: 9 + 9 * f, r: [0, 0.3], v: [0.3, 1.7], haut: [0.2, 1.7], vie: [0.5, 1.0], taille: [0.07, 0.16], frein: 1.8, agite: 0.12, tourne: 5, c: [L[0], 0xffd86a, 0xff9ae0], c2: 0xffffff, force: 1.4 });
      gerbe("halo", { x: x, y: y, z: z, n: 8 + 5 * f, v: [0.2, 1], haut: [0.1, 1], vie: [0.5, 0.9], taille: [0.05, 0.12], frein: 1.6, c: L[0], c2: L[1], force: 1.4 });
    };
    FRAPPES.metal = function (L, x, y, z, dx, dz, f) {
      etoile(L, x, y, z, f, 8);
      gerbe("trait", jet({ x: x, y: y, z: z, n: 12 + 14 * f, v: [1.8, 4.8], haut: [-0.2, 3.2], vie: [0.22, 0.55], taille: [0.045, 0.085], poids: 7, frein: 1.4, etire: 0.8, c: L[0], c2: L[1], force: 1.9 }, dx, dz, 3));
      calque("onde", { x: x, y: y, z: z, R: 0.7 + 0.5 * f, dur: 0.36, c: L[0], c2: L[1], face: true, p: 0.10 }); poussiere(x, z, 4 + 5 * f, 0.7);
    };

    /* Un coup porte. `langue` : nom de LANGUES ; dx, dz : sens du coup. */
    function impact(langue, x, y, z, dx, dz, f) { var L = LANGUES[langue] || LANGUES.terre; (FRAPPES[langue] || FRAPPES.terre)(L, x, y, z, dx || 0, dz || 0, f || 0.6); }

    /* Une capacité se prépare : cercle tracé au sol et énergie aspirée vers le champion. */
    var COTES = { feu: 3, glace: 6, soin: 4, poison: 5, ombre: 3, eau: 4, nature: 5, son: 4, lumiere: 5, foudre: 3, or: 4, terre: 4, plasma: 6, vie: 4, espace: 4, pasteque: 5, serum: 4, rose: 4, poudre: 4, neige: 6, magie: 6, metal: 4 };
    var GRAINS = { feu: "flamme", glace: "cristal", soin: "croix", poison: "bulle", ombre: "ombre", eau: "goutte", nature: "feuille", son: "note", lumiere: "etoile", foudre: "trait", or: "etoile", terre: "roche", plasma: "halo", vie: "coeur", espace: "trait", pasteque: "goutte", serum: "bulle", rose: "coeur", poudre: "trait", neige: "etoile", magie: "etoile", metal: "trait" };
    function depart(langue, x, z, dur, h) {
      var L = LANGUES[langue] || LANGUES.or, g = GRAINS[langue] || "halo", but = { x: x, y: h || 0.95, z: z }, opaque = /cristal|feuille|roche|goutte/.test(g);
      calque("rune", { x: x, z: z, R: 1.05, dur: dur + 0.35, c: L[0], c2: L[1], p: COTES[langue] || 5, tourne: 0.9, force: 1.15 });
      calque("disque", { x: x, z: z, R: 1.25, dur: dur + 0.2, c: L[0], c2: L[0], force: 0.55 });
      gerbe(g, { x: x, y: 0.2, z: z, n: 18, r: [0.8, 1.5], dy: [0, 1.5], vie: [dur * 0.45, dur * 0.8], retard: [0, dur * 0.4], but: but, serre: 2.4, taille: [0.07, 0.14], fin: 0.35, tourne: 6, etire: g === "trait" ? 0.5 : 0, matiere: opaque ? 0.8 : g === "ombre" ? 0.8 : 0, c: L[0], c2: g === "ombre" ? L[2] : L[1], force: opaque ? 1 : 1.4 });
      gerbe("halo", { x: x, y: 0.2, z: z, n: 14, r: [0.5, 1.2], dy: [0, 1.2], vie: [dur * 0.4, dur * 0.7], retard: [0, dur * 0.45], but: but, serre: 2.2, taille: [0.03, 0.07], c: L[0], c2: L[1], force: 1.8 });
    }

    function poussiere(x, z, n, v) {
      gerbe("fumee", { x: x, y: 0.2, z: z, n: n, r: [0.04, 0.16], v: [v * 0.9, v * 2.3], haut: [0.1, 0.55], vie: [0.38, 0.72], taille: [0.07, 0.15], fin: 2.3, frein: 4.2, matiere: 0.85, tourne: 2.5, c: 0xf2e6d2, c2: 0xa8927e });
    }

    function tick(dt) {
      T.value += dt;
      for (var i = vivants.length - 1; i >= 0; i--) {
        var e = vivants[i]; e.t += dt; e.dt = dt; var k = e.t / e.dur;
        if (k >= 1) { vivants.splice(i, 1); if (e.ailleurs) { e.ailleurs.remove(e.me); e.me.material.dispose(); } else if (e.me) retire(e); else if (e.fin) e.fin(); continue; }
        e.pas(e, k);
      }
      P.envoie(); C.envoie();
    }
    /* Un exemplaire de chaque effet joué sous le sol : la carte graphique les a déjà préparés au premier vrai coup. */
    function chauffe() {
      var a = new THREE.Vector3(0, -60, 0), n = 0, B = { x: 0, y: -60, z: 0, r: 1, h: 1, R: 0.01, c: 0xffffff, dur: 0.12, vie: 0.12, taille: 0.01, n: 1, force: 0.01 };
      rayon({ a: a, b: new THREE.Vector3(0, -59, 0), c: 0xffffff, dur: 0.12 }); traine({ c: 0xffffff, dur: 0.12, ou: function () { return a.clone().setX(n++ * 0.1); } });
      bulle(B); colonne(B); gerbe("halo", B); calque("onde", Object.assign({}, B, { face: true })); choc(0, -60, 0, 0.1, 0.12, 0.0001);
      var p = plaque(0.01, 0xffffff, 0xffffff); p.position.y = -60; ajoute(p, 0.12, function () {});
    }
    function vide() { vivants.forEach(function (e) { e.t = e.dur; }); tick(0.0001); T.value += 9; tick(0.0001); }

    return {
      gerbe: gerbe, calque: calque, rayon: rayon, traine: traine, bulle: bulle, colonne: colonne, choc: choc, lueur: lueur, impact: impact, depart: depart, poussiere: poussiere, plaque: plaque, voile: voile, chauffe: chauffe, tick: tick, vide: vide, LANGUES: LANGUES,
      bornes: function (x, z) { BORD.value.set(x, z); },
      get actifs() { return vivants.length; },
      dispose: function () { vide(); P.libere(); C.libere(); plan.dispose(); if (tube) tube.dispose(); Object.keys(M).forEach(function (k) { M[k].dispose(); }); }
    };
  }

  /* Verre facetté : bord lumineux, reflets qui glissent, alvéoles gravées. Sert au dôme de GUARD posé sur le plateau. */
  function verre(THREE, c, c2) {
    var g = new THREE.IcosahedronGeometry(1, 3), u = { c: { value: new THREE.Color(c).convertSRGBToLinear() }, d: { value: new THREE.Color(c2).convertSRGBToLinear() }, uT: { value: 0 } };
    var m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, extensions: { derivatives: true }, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: "varying vec3 vP, vO; void main(){ vO = position; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: ["varying vec3 vP, vO; uniform vec3 c, d; uniform float uT;", BRUIT,
        "void main(){ if (vO.y < 0.0) discard; vec3 N = normalize(cross(dFdx(vP), dFdy(vP))), V = normalize(cameraPosition - vP); float f = max(1.0 - abs(dot(N, V)), 0.0), k = h1(floor(N.xy * 37.0 + N.z * 11.0)), s = pow(max(0.0, 0.5 + 0.5 * sin(uT * 0.9 + vO.x * 4.0 + vO.y * 6.0 + k * 1.5)), 14.0);",
        "  float e = pow(f, 3.0) * 0.95 + k * 0.05 + s * 0.35 * (0.3 + k) + exp(-vO.y * 14.0) * 0.55; gl_FragColor = vec4(mix(c, d * 1.3, clamp(pow(f, 6.0) + s * 0.8, 0.0, 1.0)) * e, e * 0.22);", FIN, "}"].join("\n") });
    var me = new THREE.Mesh(g, m); me.raycast = function () {}; me.renderOrder = 12; me.userData.tick = function (t) { u.uT.value = t; }; return me;
  }

  window.LuxFx = { create: create, verre: verre, LANGUES: LANGUES, FORMES: FORMES, CALQUES: CALQUES };
})();
