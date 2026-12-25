/* node yeux.mjs <dossier> [heros...] : planche des yeux mobiles, lue par EYE_GLSL (anim3d.js).
   Écrit <hero>-yeux.webp et -yeux.json, que rig.mjs range dans le GLB. Mêmes unités que visages.mjs.
   box, cadre des yeux ; px, points par millième ; ouvert, forme de l'ouverture ; fond, blanc de l'œil ;
   iris, dessin entier (sa part d'équipe suit `c`) ; rond, son étendue ; bord, couleur autour ; ombre,
   ombre de la paupière (force : sur l'iris) ; reflets ; cils, trait qui descend avec la paupière (sinon
   un trait de `trait` millièmes) ; couvre, débord de la paupière ; jeu, course du regard en millièmes ;
   peau, couleur de la paupière, avec part et ton d'équipe ; lueur, œil lumineux sans iris ; fente,
   pupille qui se resserre (centre, rayon de l'iris) ; plisse, œil fermé dont le trait descend un peu. */
import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'node:fs';
import { FACES, render, setTeam, cils, inside, c, lin, rad, soft, p, e, line, op, two, both } from './visages.mjs';
import { YEUX_NEUF } from './regards.mjs'; // apres visages.mjs, qui le lit aussi

const duo = (x, cx, f) => two(f(x), cx);
const all = (col) => p('M-90 600 H90 V950 H-90 Z', col);
/** Iris de visages.mjs : disque en dégradé, contour, lumière du haut, pupille. */
const iris = (y, rx, ry, grad, edge, w, top, pup) => (x) => e(x, y, rx, ry, grad()) + e(x, y, rx - .5, ry - .5, 'none', `stroke="${edge()}" stroke-width="${w}" ` + op(.8) + soft(w / 6)) + top(x) + pup(x);
const slope = 'M16.6 770.6 C20 777.6 28 784.6 38 788.6 C47 792 56 795.6 63.4 799.6 C62.4 792 58.6 782.6 52 774.8 C46 768.4 38 764.6 30.4 764 C24.6 763.8 19.6 765.4 16.6 770.6 Z';
const white = {
  vini: 'M18.6 833.4 C20.6 840.6 26 846.6 34 848.4 C42 850 49.6 848.4 55 844 C55.4 838.4 52.4 833.4 47.4 830.8 C39.6 829.2 28 829.3 20.6 830.5 C19.2 831 18.5 832 18.6 833.4 Z',
  koga: 'M11.6 884.5 C14 886.5 17.6 887.3 22 887.2 C26.4 887.1 30 886.1 32.6 884.7 C30.4 882.3 26.8 880.6 22 880.6 C17.4 880.6 13.6 882 11.6 884.5 Z',
  braut: 'M15.4 797 C16 793.4 20 791 27.4 790.6 C36 790.8 42.4 795.6 46.6 802.4 C50.2 808.6 51.4 815.6 50.8 822.6 L40 820 L14 806 Z',
  abyss: 'M14.2 830.6 C17.6 833.8 24.4 836.7 33.4 837.1 C32.4 833.6 29.6 830.6 25.6 829.3 C21.4 828.4 16.8 828.9 14.2 830.6 Z',
  princeD: 'M12 857 C8.4 862.2 4.6 864.8 0 864.8 C-4.8 864.8 -8.6 862.6 -11.2 858.6 C-8.8 854 -5 851.9 0 851.9 C4.8 851.9 8.6 853.8 12 857 Z',
  princeG: 'M-13.2 857 C-9 862.4 -5 865 0 865 C5.4 865 10 862.6 13.4 858.4 C10.4 853.8 6 851.7 0 851.7 C-5.4 851.7 -9.6 853.6 -13.2 857 Z',
};
const glint = (dx, y, r, r2, a = .95) => (x) => e(x + dx, y, r, r2, '#fff', op(a) + soft(.12));
/** Les deux yeux de PRINCE ne sont pas le miroir l'un de l'autre. */
const prince = (f) => `<g transform="translate(-28.6 0)">${f(-1)}</g><g transform="translate(28 0)">${f(1)}</g>`;
const pair = (id, f) => () => two(f, { vini: -1, abyss: .4 }[id] || 0);
const jay = 'M-1.6 798.6 C24 798.6 40.6 777 40.6 752 C40.6 727 24 705.2 -1.6 705.2 C-27 705.2 -43.8 727 -43.8 752 C-43.8 777 -27 798.6 -1.6 798.6 Z';

export const EYES = {
  vini: { box: [-70, 822, 68, 862], px: 6, jeu: [4.6, 2.2], peau: ['f7ad99', 0, 0], couvre: .85, bord: '541c56', force: .45,
    ouvert: () => two(p(white.vini, '#fff'), -1), fond: () => all(lin(0, 850, 0, 829, [[0, '#e2d3e4'], [.35, '#f7f1f7'], [1, '#fdf6fa']])) + two(p('M16 829 L16 833 C22 836 23 831 24 829 Z', '#f0b3b8', op(.7) + soft(.7)), -1),
    voile: ['#6d3a66', .42], ombre: () => two(p('M14 834 C20 844 28 850.5 38 850.8 C46 851 52 849 57 845 L58 856 L14 856 Z', '#fff', soft(1.5)), -1),
    iris: () => duo(37.4, -1, iris(839.4, 10.1, 11.6, () => lin(0, 851, 0, 828.5, [[0, '#4a1150', .9, .04], [.27, '#8f2585', .95, .24], [.55, '#d644ac', 1, .54], [.8, '#fb6cc8', 1, .8], [1, '#ffb0e6', 1, .95]]), () => c('#4a0f4c', .9, .05), 1.3, (x) => e(x, 831.6, 5.6, 2.7, c('#ffd2f2', 1, 1), op(.75) + soft(.7)), (x) => e(x, 840.6, 4, 5.4, c('#1d0620', .5, 0), soft(.3)))),
    rond: () => duo(37.4, -1, (x) => e(x, 839.4, 10.1, 11.6, '#fff', soft(.12))),
    reflets: () => both(37.4, -1, (x) => glint(-3.3, 843.4, 2.5, 2.9)(x) + glint(3.5, 834.8, 1.25, 1.5, .85)(x)), cils: () => two(cils(), -1) },
  prince: { box: [-46, 846, 46, 871], px: 9, jeu: [3, 1.5], peau: ['2a2532', 0, 0], couvre: .9, bord: '120a20', force: .4, trait: 1.3,
    ouvert: () => prince((s) => p(s < 0 ? white.princeD : white.princeG, '#fff')), fond: () => all(lin(0, 865, 0, 851.6, [[0, '#c9c2d2'], [.4, '#f3eff5'], [1, '#e9e3ec']])),
    voile: ['#2b2038', .45], ombre: () => prince(() => p('M-16 858 C-9 864.6 9 864.6 16 859 L16 868 L-16 868 Z', '#fff', soft(1))),
    iris: () => prince(() => iris(858.5, 7.3, 8, () => lin(0, 866, 0, 850.6, [[0, '#07050c', 1, 0], [.42, '#1a1130', 1, .08], [.74, '#3b2770', 1, .32], [1, '#7a5cc4', 1, .66]]), () => c('#120a20', .8, 0), 1, (x) => e(x, 853.2, 3.6, 1.1, c('#b193f0', 1, .9), op(.5) + soft(.4)), (x) => e(x, 858.9, 3, 3.6, c('#07040c'), soft(.25)))(0)),
    rond: () => prince(() => e(0, 858.5, 7.3, 8, '#fff', soft(.1))), reflets: () => prince(() => glint(-2.4, 861.2, 1.5, 1.7)(0) + glint(2.5, 855.6, .7, .8, .65)(0)) },
  koga: { box: [-40, 875, 40, 894], px: 11, jeu: [3.2, .9], peau: ['9a5a26', 0, 0], couvre: .6, bord: '120a05', force: .5,
    ouvert: pair('koga', p(white.koga, '#fff')), fond: () => all(lin(0, 888.4, 0, 880.4, [[0, '#bcbab8'], [.4, '#e9edef'], [1, '#d8dcdd']])),
    voile: ['#2a160a', .5], ombre: () => two(p('M10 886 C16 890 28 890 34 886 L34 892 L10 892 Z', '#fff', soft(.7))),
    iris: () => duo(21.6, 0, iris(884.3, 5.8, 5.4, () => lin(0, 889, 0, 879, [[0, '#0e0703'], [.45, '#2a190b'], [.8, '#583717'], [1, '#825426']]), () => c('#120a05'), .8, () => '', (x) => e(x, 884.6, 2.5, 2.7, c('#050302'), soft(.2)))),
    rond: () => duo(21.6, 0, (x) => e(x, 884.3, 5.8, 5.4, '#fff', soft(.1))), reflets: () => both(21.6, 0, (x) => glint(-1.6, 885.5, .95, .85, .88)(x) + glint(1.8, 882.4, .5, .5, .6)(x)),
    cils: () => two(p('M10.8 884.2 C13.4 887.6 17.6 889.4 22.2 889.4 C27 889.4 31 887.6 34 884.3 C30.8 885.8 26.8 886.7 22.2 886.7 C17.6 886.7 13.8 886 10.8 884.2 Z', '#000', soft(.18))) },
  braut: { box: [-68, 782, 68, 838], px: 6, jeu: [4.2, 2], peau: ['8a3d0c', 1, .3], couvre: 1, bord: '2c0550', force: .95, trait: 1.6,
    ouvert: pair('braut', p(white.braut, '#fff')), fond: () => two(p('M0 770 H90 V850 H0 Z', lin(16, 0, 51, 0, [[0, '#d9d4ea'], [.4, '#f6f8fc'], [1, '#e4ecf4']]))),
    voile: ['#120818', .95], ombre: () => two(p('M10 799 L30 811.4 L54 826.6 L54 834 L10 834 Z', '#fff', op(.9)) + p('M10 796.6 L30 808.6 L54 823.4 L54 834 L10 834 Z', '#fff', op(.55) + soft(1.4))),
    iris: () => duo(28.6, 0, iris(803, 11.6, 13, () => lin(0, 815, 0, 790, [[0, '#1b0636', .9, .02], [.36, '#4f0f7e', 1, .24], [.66, '#9716c6', 1, .55], [1, '#cf58f2', 1, .9]]), () => c('#2c0550', .9, .04), 1.4, (x) => e(x - .2, 793.8, 6, 2.6, c('#ee9dff', 1, 1), op(.7) + soft(.8)), (x) => e(x - .4, 803, 3.5, 5.6, c('#0a0418', .4, 0), soft(.3)))),
    rond: () => duo(28.6, 0, (x) => e(x, 803, 11.6, 13, '#fff', soft(.12))), reflets: () => both(28.6, 0, (x) => glint(-4.6, 803.4, 2, 2.3)(x) + glint(4.6, 796.8, 1.1, 1.3, .8)(x)) },
  abyss: { box: [-41, 822, 42, 845], px: 10, jeu: [2.4, .8], peau: ['7672c8', .94, .62], couvre: 1.1, bord: '0a1240', force: .45, trait: 1.3,
    ouvert: pair('abyss', p(white.abyss, '#fff')), fond: () => all(lin(0, 838, 0, 829, [[0, '#b9b8d8'], [.4, '#eeeefa'], [1, '#dcdff4']])),
    voile: ['#141240', .45], ombre: () => two(p('M12 831.4 C18 836 26 838 36 838 L36 844 L12 844 Z', '#fff', soft(.6)), .4),
    iris: () => duo(23.1, .4, iris(832.9, 4.5, 4.7, () => lin(0, 838, 0, 828.6, [[0, '#0b1c50'], [.45, '#1f63c2'], [.8, '#4fb6f2'], [1, '#a6ecff']]), () => c('#0a1240'), .7, () => '', (x) => e(x, 833.1, 1.8, 2.2, c('#04061a'), soft(.15)))),
    rond: () => duo(23.1, .4, (x) => e(x, 832.9, 4.5, 4.7, '#fff', soft(.08))), reflets: () => both(23.1, .4, (x) => glint(-1.3, 834.2, .9, .95)(x) + glint(1.5, 831.3, .45, .5, .75)(x)) },
  jay: { box: [-60, 692, 57, 812], px: 4.5, jeu: [6, 4.5], peau: ['6e5a42', 0, 0], couvre: 1.2, bord: '1a0550', force: .3, trait: 2.4, fente: [-1.6, 42],
    ouvert: () => e(-1.6, 752, 55.5, 53.5, '#fff'), fond: () => all(rad(4, 756, 60, [[0, '#dcd4e0'], [.8, '#d0c7d5'], [1, '#8c8292']])),
    voile: ['#241038', .3], ombre: () => p('M-56 768 C-36 800 34 800 53 768 L53 812 L-56 812 Z', '#fff', soft(4)),
    iris: () => FACES.jay.art().replace(/<path d="M14\.8 775[^>]*>|<path d="M-34\.8 774[^>]*>/g, ''),
    rond: () => p(jay, '#fff', soft(.25)),
    reflets: () => p('M14.8 775.2 C16.6 777.8 19.4 780.6 21.6 781.8 C24 780.6 26.2 778.4 27.4 776 C25.4 773.6 21.4 771 18.8 770.6 C17 771.6 15.4 773.6 14.8 775.2 Z', '#fff', op(.97) + soft(.3)) + p('M-34.8 774.8 C-33.4 777 -31.4 779.2 -29.8 780 C-27.6 778.6 -25.4 776.8 -24.2 775 C-25 772.8 -26 770.8 -27 769.8 C-30 771 -33 773 -34.8 774.8 Z', '#fff', op(.8) + soft(.3)) },
  cazou: { box: [-62, 814, 58, 868], px: 5, lueur: true, peau: ['1c1428', 0, 0], couvre: 4, trait: .9,
    ouvert: () => two(p('M15.8 828.4 C20 834.6 24.6 841 31 845.8 C36.6 849.8 41.4 852.4 45.8 854.8 C45.6 848.6 44 842 40.6 836.6 C36.4 831.4 27 828.8 15.8 828.4 Z', '#fff'), -2.2) },
  scrab: { box: [-66, 758, 66, 804], px: 5, lueur: true, peau: ['7d4306', 1, .24], couvre: 1.6, trait: 1,
    ouvert: () => two(p('M21.6 769.4 C22.2 775 25.6 779.6 31.4 782.2 C36.4 784.2 40.6 785.4 43.2 786.8 C43 780.8 39.8 774.8 34.8 771 C30.4 768.2 25.2 767.6 21.6 769.4 Z', '#fff')) },
  xixz: { box: [-60, 849, 59, 897], px: 5, lueur: true, peau: ['37157e', 1, .1], couvre: 1.4, trait: 1,
    ouvert: () => two(p('M15 862.6 C24 860.6 34 864 39.8 870 C44.4 875 46.8 881 47.4 888 L30 896 L14 872 Z', '#fff'), -.4) },
  ad: { box: [-70, 818, 68, 855], px: 6, plisse: 2, peau: ['fabda4', 0, 0], couvre: 1.2, ouvert: () => '',
    cils: () => two(p('M18 823 C18.2 834.6 27.6 849.8 45 850 C50.2 850 54.2 847.6 56.6 844.6 C59 846.2 61.6 848.4 64 851.6 C64 847 62.4 843.2 60 840.6 C61.8 840.8 63.6 841.6 65.4 843 C64.2 839 60.6 834.8 55.4 832.6 C52.8 836.6 49.6 838.6 45.8 838.6 C36.6 838.4 28.4 831 18 823 Z', '#000', soft(.14)), -1) },
};

const raw = async (box, make, PX) => { const { data, info } = await (await render(box, make, true, PX)).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: data, w: info.width, h: info.height }; };
/* masques : le jeu lit la planche en couleurs, donc décodée ; on encode pour retomber sur la valeur */
const enc = (v) => Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055));

/** Peau du visage vue de face : on part des points `vu` et on s'arrête aux sauts de profondeur (mèches). */
function skin(dir, id, [x0, y0, x1, y1], w, h, PX) {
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

Object.assign(EYES, YEUX_NEUF);
const [, , dir, ...list] = process.argv;
for (const id of list.length ? list : Object.keys(EYES)) {
  const E = EYES[id], B = E.box, PX = E.px, L = {}, none = () => '';
  for (const [k, f] of Object.entries({ fond: E.fond || none, iris: E.iris || none, rond: E.rond || none, reflets: E.reflets || none, ouvert: E.ouvert, ombre: E.ombre || none })) L[k] = await raw(B, f, PX);
  setTeam(true); L.part = await raw(B, E.iris || none, PX); setTeam(false);
  const { w, h } = L.ouvert, S = skin(dir, id, B, w, h, PX), one = { raw: { width: w, height: h, channels: 1 } }, out = Buffer.alloc(w * h * 18), put = (n, i, k, v) => { out[(n * w * h + i) * 3 + k] = v; };
  if (FACES[id].champ) { const K = await raw(B, FACES[id].champ, PX); S.on.forEach((v, i) => { if (K.d[i * 3] < 128) S.on[i] = 0; }); }
  /* bord haut et hauteur de l'ouverture visible, colonne par colonne, prolongés de chaque côté puis lissés */
  let top = new Float32Array(w).fill(-1), hgt = new Float32Array(w);
  for (let x = 0; x < w; x++) { let a = -1, b = 0; for (let y = 0; y < h; y++) if (L.ouvert.d[(y * w + x) * 3] > 127 && S.on[y * w + x]) { if (a < 0) a = y; b = y + 1; } if (b - a > PX * .4 && a >= 0) { top[x] = a / h; hgt[x] = (b - a) / h; } }
  if (E.plisse) { top.fill(.985 - E.plisse * PX / h); hgt.fill(E.plisse * PX / h); }
  const known = [...top.keys()].filter((x) => top[x] >= 0);
  for (let x = 0; x < w; x++) if (top[x] < 0) { const n = known.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a); top[x] = -2 - n; }
  top.forEach((v, x) => { if (v < -1) { const n = -2 - v; top[x] = top[n]; hgt[x] = hgt[n]; } });
  const smooth = (a) => a.map((_, x) => { let s = 0, n = 0; for (let k = -8; k <= 8; k++) if (a[x + k] !== undefined) { s += a[x + k]; n++; } return s / n; }); top = smooth(top); hgt = smooth(smooth(hgt));
  /* cils dessinés, ou simple trait le long du bord haut, aminci aux coins */
  const max = Math.max(...hgt), lash = E.cils ? await (await render(B, E.cils, false, PX)).extractChannel(3).raw().toBuffer() : Buffer.from(Array.from({ length: w * h }, (_, i) => {
    const x = i % w, y = (i - x) / w + .5, t = E.trait * PX * Math.min(1, .35 + hgt[x] / max), near = known.some((k) => Math.abs(k - x) <= PX * .8), d = top[x] * h - y;
    return near ? Math.round(255 * Math.max(0, Math.min(1, d + .8)) * Math.max(0, Math.min(1, t - d))) : 0;
  }));
  const wide = await sharp(Buffer.from(lash.map((v, i) => Math.max(v, L.ouvert.d[i * 3]))), one).blur(Math.max(.4, E.couvre * PX)).linear(7, 0).extractChannel(0).raw().toBuffer(), rim = [0, 2, 4].map((k) => parseInt((E.bord || '000000').slice(k, k + 2), 16)), V = E.voile ? [1, 3, 5].map((k) => parseInt(E.voile[0].slice(k, k + 2), 16)) : [0, 0, 0];
  for (let i = 0; i < w * h; i++) {
    const x = i % w, r = L.rond.d[i * 3] / 255, sh = L.ombre.d[i * 3] / 255;
    for (let k = 0; k < 3; k++) { const a = sh * (E.voile ? E.voile[1] : 0); put(0, i, k, Math.round(L.fond.d[i * 3 + k] * (1 - a) + V[k] * a)); put(1, i, k, r > .97 ? L.iris.d[i * 3 + k] : rim[k]); }
    [r, L.reflets.d[i * 3] / 255, E.lueur ? 0 : L.ouvert.d[i * 3] / 255].forEach((v, k) => put(2, i, k, enc(v)));
    [top[x], hgt[x], lash[i] / 255].forEach((v, k) => put(3, i, k, enc(v)));
    [r > .97 ? L.part.d[i * 3] / 255 : .9, r > .97 ? L.part.d[i * 3 + 2] / 255 : .04, sh * (E.force || 0)].forEach((v, k) => put(4, i, k, enc(v)));
    /* ce que la paupière recouvre, peau du visage, profondeur (0 à 0,25) */
    [Math.max(L.ouvert.d[i * 3], wide[i]) / 255, S.on[i], Math.max(0, S.Z[i]) * 4].forEach((v, k) => put(5, i, k, enc(Math.min(1, v))));
  }
  const img = await sharp(out, { raw: { width: w, height: h * 6, channels: 3 } }).webp({ lossless: true, effort: 6 }).toFile(`${dir}/${id}-yeux.webp`), F = E.fente;
  writeFileSync(`${dir}/${id}-yeux.json`, JSON.stringify({ box: B, jeu: E.jeu || [0, 0], peau: [0, 2, 4].map((k) => parseInt(E.peau[0].slice(k, k + 2), 16)), eq: E.peau.slice(1), ...(E.lueur && { lueur: 1 }), ...(F && { fente: F }) }));
  console.log(id, `${w} x ${h * 6}`, (img.size / 1e3).toFixed(0) + ' ko, visible', (S.on.reduce((a, v, i) => a + (v && L.ouvert.d[i * 3] > 127), 0) / Math.max(1, S.on.reduce((a, v, i) => a + (L.ouvert.d[i * 3] > 127), 0))).toFixed(2));
}
