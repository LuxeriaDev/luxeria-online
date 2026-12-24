/* node yeux.mjs <dossier> [heros...] : planche des yeux mobiles, lue par EYE_GLSL (anim3d.js).
   Écrit <hero>-yeux.webp et -yeux.json, que rig.mjs range dans le GLB. Mêmes unités que visages.mjs.
   box, cadre des deux yeux ; blanc, forme de l'ouverture (côté x > 0) ; cx, axe du visage ;
   jeu, course du regard en millièmes ; peau, couleur de la paupière. */
import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'node:fs';
import { FACES, render, cils, c, lin, soft, p, e, line, op, two, both } from './visages.mjs';

const PX = 6;
export const EYES = {
  vini: { box: [-70, 822, 68, 862], cx: -1, jeu: [4.6, 2.2], peau: [247, 173, 153],
    blanc: 'M18.6 833.4 C20.6 840.6 26 846.6 34 848.4 C42 850 49.6 848.4 55 844 C55.4 838.4 52.4 833.4 47.4 830.8 C39.6 829.2 28 829.3 20.6 830.5 C19.2 831 18.5 832 18.6 833.4 Z',
    fond: () => p('M-90 810 H90 V870 H-90 Z', lin(0, 850, 0, 829, [[0, '#e2d3e4'], [.35, '#f7f1f7'], [1, '#fdf6fa']])) + two(p('M16 829 L16 833 C22 836 23 831 24 829 Z', '#f0b3b8', op(.7) + soft(.7)) + EYES.vini.ombre('#6d3a66', .42), -1),
    ombre: (col, a) => p('M14 834 C20 844 28 850.5 38 850.8 C46 851 52 849 57 845 L58 856 L14 856 Z', col, op(a) + soft(1.5)),
    iris: () => two(e(37.4, 839.4, 10.1, 11.6, lin(0, 851, 0, 828.5, [[0, '#4a1150'], [.27, '#8f2585'], [.55, '#d644ac'], [.8, '#fb6cc8'], [1, '#ffb0e6']])) + e(37.4, 839.4, 9.6, 11.1, 'none', `stroke="#4a0f4c" stroke-width="1.3" ${op(.75)}${soft(.25)}`)
      + e(37.4, 831.6, 5.6, 2.7, '#ffd2f2', op(.75) + soft(.7)) + e(37.4, 840.6, 4, 5.4, '#1d0620', soft(.3)), -1),
    rond: (f) => two(e(37.4, 839.4, 10.1, 11.6, f, soft(.12)), -1),
    /* part d'équipe (rouge) et ton (vert) de l'iris */
    part: () => two(e(37.4, 839.4, 10.6, 12.1, lin(0, 851, 0, 828.5, [[0, '#e60a00'], [.27, '#f23d00'], [.55, '#ff8a00'], [.8, '#ffcc00'], [1, '#fff200']])) + e(37.4, 840.6, 4, 5.4, '#800000', soft(.3)), -1),
    reflets: () => both(37.4, -1, (x) => e(x - 3.3, 843.4, 2.5, 2.9, '#fff', op(.96) + soft(.2)) + e(x + 3.5, 834.8, 1.25, 1.5, '#fff', op(.85) + soft(.15))),
    cils: () => two(cils(), -1) },
};

const raw = async (box, make) => { const { data, info } = await (await render(box, make, true, PX)).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: data, w: info.width, h: info.height }; };
/* masques : le jeu lit la planche en couleurs, donc décodée ; on encode pour retomber sur la valeur */
const enc = (v) => Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055));

/** Peau du visage vue de face : on part des points `vu` et on s'arrête aux sauts de profondeur (mèches). */
function skin(dir, id, [x0, y0, x1, y1], w, h) {
  const rd = (k, T) => { const b = readFileSync(`${dir}/${id}-${k}.bin`); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
  const P = rd('npos', Float32Array), I = rd('nidx', Uint32Array), Z = new Float32Array(w * h).fill(-9), on = new Uint8Array(w * h), px = (i) => [(P[i * 3] * 1000 - x0) * PX - .5, (y1 - P[i * 3 + 1] * 1000) * PX - .5, P[i * 3 + 2]];
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [px(I[t]), px(I[t + 1]), px(I[t + 2])], D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]), lo = (k) => Math.min(a[k], b[k], c[k]), hi = (k) => Math.max(a[k], b[k], c[k]);
    if (!D || hi(0) < 0 || hi(1) < 0 || lo(0) > w || lo(1) > h) continue;
    for (let y = Math.max(0, Math.ceil(lo(1))); y <= Math.min(h - 1, hi(1)); y++) for (let x = Math.max(0, Math.ceil(lo(0))); x <= Math.min(w - 1, hi(0)); x++) {
      const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / D, v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / D;
      if (u >= -1e-4 && v >= -1e-4 && u + v <= 1.0001) Z[y * w + x] = Math.max(Z[y * w + x], a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]));
    }
  }
  const todo = FACES[id].vu.map(([x, y]) => [Math.round((x - x0) * PX), Math.round((y1 - y) * PX)]).filter(([x, y]) => x >= 0 && y >= 0 && x < w && y < h).map(([x, y]) => y * w + x); todo.forEach((i) => { on[i] = 1; });
  while (todo.length) { const i = todo.pop(), x = i % w; for (const j of [x && i - 1, x < w - 1 && i + 1, i - w, i + w]) if (j > 0 && j < w * h && !on[j] && Math.abs(Z[j] - Z[i]) < .0009) { on[j] = 1; todo.push(j); } }
  return { Z, on };
}

const [, , dir, ...list] = process.argv;
for (const id of list.length ? list : Object.keys(EYES)) {
  const E = EYES[id], B = E.box, L = {};
  for (const [k, f] of Object.entries({ fond: E.fond, iris: E.iris, rond: () => E.rond('#fff'), reflets: E.reflets, ouvert: () => two(p(E.blanc, '#fff'), E.cx), part: E.part, ombre: () => two(E.ombre('#fff', 1), E.cx) })) L[k] = await raw(B, f);
  const lash = await (await render(B, E.cils, false, PX)).extractChannel(3).raw().toBuffer(), { w, h } = L.fond, S = skin(dir, id, B, w, h), wide = await sharp(lash, { raw: { width: w, height: h, channels: 1 } }).blur(5).linear(7, 0).extractChannel(0).raw().toBuffer(), out = Buffer.alloc(w * h * 18), put = (n, i, k, v) => { out[(n * w * h + i) * 3 + k] = v; };
  /* bord haut et hauteur de l'ouverture, colonne par colonne, prolongés de chaque côté puis lissés */
  let top = new Float32Array(w).fill(-1), hgt = new Float32Array(w);
  for (let x = 0; x < w; x++) { let a = -1, b = 0; for (let y = 0; y < h; y++) if (L.ouvert.d[(y * w + x) * 3] > 127) { if (a < 0) a = y; b = y + 1; } if (a >= 0) { top[x] = a / h; hgt[x] = (b - a) / h; } }
  const known = [...top.keys()].filter((x) => top[x] >= 0);
  for (let x = 0; x < w; x++) if (top[x] < 0) { const n = known.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a); top[x] = -2 - n; }
  top.forEach((v, x) => { if (v < -1) { const n = -2 - v; top[x] = top[n]; hgt[x] = hgt[n]; } });
  const smooth = (a) => a.map((_, x) => { let s = 0, n = 0; for (let k = -8; k <= 8; k++) if (a[x + k] !== undefined) { s += a[x + k]; n++; } return s / n; }); top = smooth(top); hgt = smooth(smooth(hgt));
  for (let i = 0; i < w * h; i++) {
    const x = i % w, on = L.rond.d[i * 3] > 8;
    for (let k = 0; k < 3; k++) { put(0, i, k, L.fond.d[i * 3 + k]); put(1, i, k, on ? L.iris.d[i * 3 + k] : [84, 28, 86][k]); }
    [L.rond.d[i * 3], L.reflets.d[i * 3], L.ouvert.d[i * 3]].forEach((v, k) => put(2, i, k, enc(v / 255)));
    [top[x], hgt[x], lash[i] / 255].forEach((v, k) => put(3, i, k, enc(v)));
    /* ce que la paupière recouvre, peau du visage, profondeur (0 à 0,25) */
    [Math.max(L.ouvert.d[i * 3], wide[i]) / 255, S.on[i], Math.max(0, S.Z[i]) * 4].forEach((v, k) => put(5, i, k, enc(Math.min(1, v))));
    [L.part.d[i * 3] / 255, L.part.d[i * 3 + 1] / 255, L.ombre.d[i * 3] / 255].forEach((v, k) => put(4, i, k, enc(v)));
  }
  const img = await sharp(out, { raw: { width: w, height: h * 6, channels: 3 } }).webp({ lossless: true, effort: 6 }).toFile(`${dir}/${id}-yeux.webp`);
  writeFileSync(`${dir}/${id}-yeux.json`, JSON.stringify({ box: B, jeu: E.jeu, peau: E.peau }));
  console.log(id, `${w} x ${h * 6}`, (img.size / 1e3).toFixed(0) + ' ko');
}
