/* Regards des champions sculptés (FAKIE, RANIUM, BETTA, CALIX) : une même construction, réglée pour chacun.
   Le dessin fixe rejoint FACES (visages.mjs, posé sur la texture) et sa version mobile EYES (yeux.mjs).
   Unités : millièmes de hauteur, œil gauche (x > 0), l'autre en miroir autour de `axe`.
   a, b : coins interne et externe ; haut, bas : hauteurs qui tirent chaque paupière ; iris : [x, y, rx, ry] ;
   tons : iris du bord haut au reflet bas ; cil : épaisseur du trait, puis pointe ajoutée au coin externe. */
import { c, lin, rad, soft, p, e, line, op, two, both, inside, lit } from './visages.mjs';

const glint = (dx, y, r, r2, a = .95) => (x) => e(x + dx, y, r, r2, c('#ffffff'), op(a) + soft(.12));

export function regard(o) {
  const { axe = 0, a, b, haut, bas, iris: [ix, iy, rx, ry], tons, cil: [ep, px, py], peau, trait = '#170d10', creux = '#a8644e', blanc = ['#cfc6cf', '#f4eff2', '#fbf8f8'], pupille = '#07100a' } = o;
  const w = b[0] - a[0], x1 = a[0] + w * .22, x2 = a[0] + w * .68, top = (d) => `C${x1} ${haut[0] + d} ${x2} ${haut[1] + d} `, eye = o.oeil || `M${a.join(' ')} ${top(0)}${b.join(' ')} C${a[0] + w * .84} ${bas[1]} ${a[0] + w * .34} ${bas[0]} ${a.join(' ')} Z`;
  const lash = (k) => o.cilsTrace || `M${a[0] - .8} ${a[1] - .4} C${x1 - 1} ${haut[0] + ep * k * 1.1} ${x2} ${haut[1] + ep * k * 1.5} ${b[0] + px} ${b[1] + py} C${b[0] + px * .4} ${b[1] + py * .3} ${b[0] + .6} ${b[1] - .6} ${b[0] - .6} ${b[1] - .4} C${x2 - .6} ${haut[1] - ep * .1} ${x1 + .4} ${haut[0] - ep * .1} ${a[0] - .8} ${a[1] - .4} Z`;
  const ball = () => lin(0, iy + ry, 0, iy - ry, tons.map((t, i) => [[0, .38, .72, 1][i], c(t)])), shade = `M${a[0] - 3} ${a[1] - 1} ${top(-ry * .42)}${b[0] + 3} ${b[1] - 1} L${b[0] + 3} ${b[1] + 30} L${a[0] - 3} ${a[1] + 30} Z`, white = () => lin(0, iy + ry, 0, iy - ry, blanc.map((t, i) => [[0, .45, 1][i], c(t)]));
  const disc = (x) => e(x, iy, rx, ry, ball()) + e(x, iy, rx - .5, ry - .5, 'none', `stroke="${c(tons[0])}" stroke-width="${rx * .13}" ` + op(.85) + soft(.18)) + e(x, iy - ry * .62, rx * .56, ry * .24, c(tons[3]), op(.7) + soft(.5)) + (o.prunelle ? o.prunelle(x) : e(x, iy + ry * .04, rx * .36, ry * .46, c(pupille), soft(.25)));
  const lights = (x) => glint(-rx * .34, iy + ry * .34, rx * .25, ry * .24)(x) + glint(rx * .36, iy - ry * .4, rx * .13, ry * .12, .85)(x);
  const face = {
    box: o.box, vu: o.vu, ...(o.champ && { champ: () => two(o.champ()), clair: .62 }), efface: () => two(p(o.gomme || `M${a[0] - 5} ${a[1] - 6} L${b[0] + 6} ${b[1] - 9} L${b[0] + 7} ${b[1] + 14} L${a[0]} ${a[1] + 14} Z`, '#fff'), axe) + (o.gommeEnPlus ? o.gommeEnPlus() : ''),
    art: () => (o.teint ? o.teint() : '') + two(`
      ${p(lash(2.6), c(creux), op(.5) + soft(1.3))}
      ${p(eye, white())}
      ${inside(eye, disc(ix) + p(shade, c('#241823'), op(.42) + soft(.8)))}
      ${line(`M${a[0] + w * .2} ${bas[0] + (a[1] - bas[0]) * .34} C${a[0] + w * .4} ${bas[0] + (a[1] - bas[0]) * .2 } ${a[0] + w * .75} ${bas[1] + (b[1] - bas[1]) * .22} ${b[0] - .4} ${b[1] - 1}`, c(o.dessous || creux), .8, op(.85) + soft(.2))}
      ${p(lash(1), c(trait), soft(.16))}
      ${o.sourcil ? p(o.sourcil, c(o.poil || trait), soft(.3)) : ''}`, axe) + (o.reflets ? two(o.reflets(ix), axe) : both(ix, axe, lights)) + (o.plus ? o.plus() : ''),
  };
  const yeux = {
    box: o.cadre, px: o.px || 6, jeu: o.jeu || [rx * .42, ry * .2], peau: [peau, 0, 0], couvre: .85, bord: tons[0].slice(1), force: .42, ouvert: () => two(p(eye, '#fff'), axe), fond: () => p('M-90 600 H90 V950 H-90 Z', white()),
    voile: ['#241823', .42], ombre: () => two(p(shade, '#fff', soft(.8)), axe), iris: () => two(disc(ix), axe), rond: () => two(e(ix, iy, rx, ry, '#fff', soft(.1)), axe), reflets: () => o.reflets ? two(o.reflets(ix), axe) : both(ix, axe, lights), cils: () => two(p(lash(1), '#000', soft(.16)), axe),
  };
  return { face, yeux };
}

const etoile = (x, y, r, tour) => 'M' + [...Array(10).keys()].map((i) => { const t = (90 + tour + i * 36) * Math.PI / 180, k = i % 2 ? r * .44 : r; return `${(x + k * Math.cos(t)).toFixed(2)} ${(y + k * Math.sin(t)).toFixed(2)}`; }).join(' L') + ' Z';

const NEUF = {
  ranium: regard({
    axe: 1, box: [-68, 740, 70, 834], cadre: [-60, 774, 62, 814], vu: [[0, 770], [-20, 774], [25, 774], [38, 791], [-36, 791], [32, 812], [-48, 808], [0, 755], [45, 770], [-45, 770]],
    a: [18.5, 787], b: [57, 797.5], haut: [801, 810], bas: [778, 780.5], iris: [40.5, 791.8, 10.2, 11], tons: ['#0a2a16', '#1f7038', '#4fbb5c', '#c3f5a0'], cil: [3.4, 3.4, 4.4], peau: 'e6ab86', trait: '#130d12',
    sourcil: 'M20.4 806.6 C30 811.4 44 820 56.4 829 C57.6 826.4 58 824 57.4 821.6 C46 813 32 806.2 21.4 803 C20.4 803.8 20 805.2 20.4 806.6 Z', gomme: 'M12 778 L62 778 L66 806 L62 834 L24 816 L12 806 Z',
    plus: () => line('M-13.6 748.8 C-7 747.6 7 747.4 14.4 748.6', c('#8a4a40'), 1.1, op(.9) + soft(.25)),
  }),
  calix: regard({
    axe: 15, box: [-34, 762, 64, 852], cadre: [-26, 798, 56, 832], vu: [[15, 806], [15, 768], [-6, 778], [36, 778], [44, 800], [-14, 800], [15, 830], [34, 832], [-4, 832]],
    a: [23.2, 808.6], b: [46.4, 817.4], haut: [822.4, 826], bas: [803.8, 806], iris: [34.6, 814, 7.2, 8.4], tons: ['#35103c', '#7d2b7c', '#b754a8', '#eab0e2'], cil: [3.1, 4.4, 4.6], peau: 'c99cb8', trait: '#130a18', creux: '#b4608c', dessous: '#a85a86',
    sourcil: 'M20.6 825.4 C26 830.6 33 834.8 41 835.6 C44 835.4 46.6 833.8 48.4 831.4 C46 832.6 43.6 833 41 832.6 C34.4 831.4 28 827.4 23.2 822.4 C21.4 822.8 20.4 824 20.6 825.4 Z', poil: '#241230',
    teint: () => `<path d="M15 763.5 C6 765 -7 777 -17 789 C-20 800 -20 826 -19 854 H49 C50 826 50 800 47 789 C37 777 24 765 15 763.5 Z M15 785.4 a8.6 8.6 0 1 0 .01 0 Z" fill="${c('#dccad6')}" fill-rule="evenodd" ${op(.94) + soft(.5)}/>` + e(15, 785.6, 7.6, 2.6, c('#b492ac'), op(.5) + soft(1.1)) + e(15, 768.6, 6, 1.5, c('#b795ae'), op(.42) + soft(1)) + p('M-22 856 V838 C-6 832 34 833 53 840 V856 Z', c('#8d6a94'), op(.5) + soft(3.4)),
    gomme: 'M17.4 803.4 L27 803.4 L27 783 L53 783 L55 800 L55 838 L46 850 L20 850 L17 832 Z', gommeEnPlus: () => p('M-4 785 H34 V766 H-4 Z', '#fff'),
    plus: () => p('M5.4 779.6 C9.6 781 12.6 781.6 15 780.6 C17.4 781.6 20.4 781 24.6 779.6 C21.4 774.4 18.4 772 15 772 C11.6 772 8.6 774.4 5.4 779.6 Z', c('#b54a70'), soft(.2)) + line('M-2.2 782.8 C3 779 9.6 778.2 15 778.8 C20.4 778.2 27 779 32.2 782.8', c('#4e1a34'), 1.15, op(.95) + soft(.18)) + e(15.4, 775, 3.4, .9, c('#e79ab4'), op(.7) + soft(.4))
      + p(etoile(-9.4, 791.6, 6.4, 6), c('#5b45b8'), soft(.15)) + p(etoile(39.6, 791.4, 6.4, -8), c('#d0506f'), soft(.15)),
  }),
  betta: regard({
    box: [-56, 812, 56, 906], cadre: [-52, 846, 52, 884], vu: [[0, 846], [0, 870], [0, 822], [28, 846], [-28, 846], [28, 864], [-28, 864], [14, 878], [-14, 878], [0, 890]],
    a: [13.4, 861], b: [44, 867.4], haut: [873.6, 877.2], bas: [852.6, 854.4], iris: [28.4, 863.6, 8.1, 9.6], tons: ['#2a1208', '#74401a', '#b8782f', '#f0c06a'], cil: [2.9, 4.6, 4.2], peau: 'b8754c', trait: '#140c0c', creux: '#7a3d22',
    sourcil: 'M9.8 876 C16 880.4 25 885.6 37.4 888.6 C38 887.4 37.8 886.2 37 885 C27 881.4 18.6 876.8 11 872.4 C9.8 873 9.2 874.6 9.8 876 Z', poil: '#3a231c', gomme: 'M7 850 L44 846 L49 858 L49 878 L38 892 L9 882 L6 872 Z', gommeEnPlus: () => p('M-15 836.6 H15 V824 H-15 Z', '#fff'),
    plus: () => line('M-10.4 834 C-5 830.6 4 830 11.4 835', c('#6a3020'), 1.15, op(.92) + soft(.22)) + line('M-4.6 826.4 C-1.6 825.4 1.6 825.4 4.6 826.2', c('#8a4a30'), .9, op(.5) + soft(.4)) + both(32, 0, (x) => e(x, 846, 8.5, 4.4, c('#d0704e'), op(.34) + soft(2.4))),
  }),
  fakie: regard({ // calque sur la planche agrandie : grands iris violets a demi couverts par un cil epais, regard calme
    box: [-56, 812, 56, 900], cadre: [-54, 846, 54, 886], vu: [[0, 834], [0, 816], [26, 850], [-26, 850], [26, 864], [-26, 864], [0, 878], [0, 892]], a: [15.4, 862], b: [40.6, 868], haut: [869.6, 871], bas: [855.3, 855], cil: [3, 6, 2],
    oeil: 'M15.4 862 C15.8 865.6 19 869.6 24.5 870.6 C31 871.2 37.4 870.6 40.7 868.4 C40.8 863.6 39.4 858.8 36.4 856.4 C33 854.8 27 854.7 22 855.3 C18.6 856 16 858.6 15.4 862 Z',
    cilsTrace: 'M12.6 867 C15 870.6 20 873.4 27 874.7 C33.6 875.4 40 874.6 44 872.4 L47.4 870.6 L45 868.6 C43.8 866.2 42.4 863.6 40.4 860.8 C41 863.4 41 866.4 40.2 868.2 C37 870 32 870.7 27 870.2 C22.4 869.6 18.8 867 16.2 861.2 C15.4 861 15 861.6 15 863 C15 864.6 15.4 865.8 16 867 C15 867.2 13.8 867.2 12.6 867 Z',
    iris: [26.3, 863.8, 7.9, 9.2], tons: ['#241238', '#8a58ba', '#5b3590', '#2c1746'], pupille: '#2a1034', blanc: ['#efe6f0', '#e6dbec', '#a996bb'], peau: 'efb9b2', trait: '#1b1119', creux: '#c98a86', dessous: '#6d3a44',
    prunelle: (x) => e(x - 1.1, 865.3, 4.4, 5, c('#2a1034'), soft(.35)), reflets: (x) => e(x - 3.8, 866, 1.25, 1.05, '#fff', soft(.12)) + e(x + 3, 865.8, .75, 2.1, c('#b79be0'), op(.75) + soft(.25)),
  }),
};
/** DICRUM n'a pas d'yeux : les verres de ses lunettes, verts, avec leur étoile de lumière. */
const verre = (x, y, r) => lit(.35, () => e(x, y, r, r, rad(x - r * .15, y - r * .25, r * 1.15, [[0, '#cfeec0'], [.34, '#93cf9a'], [.7, '#4f8c66'], [1, '#22382f']]))) + e(x, y, r - .4, r - .4, 'none', `stroke="${c('#121015')}" stroke-width="1.2" ` + op(.8) + soft(.2))
  + lit(.5, () => p(`M${x - 1} ${y + r * .78} Q${x - .4} ${y + .6} ${x + r * .66} ${y} Q${x - .4} ${y - .6} ${x - 1} ${y - r * .78} Q${x - 1.6} ${y - .6} ${x - r * .8} ${y} Q${x - 1.6} ${y + .6} ${x - 1} ${y + r * .78} Z`, c('#f6fff2'), op(.9) + soft(.25)) + e(x + r * .42, y + r * .46, r * .13, r * .13, c('#ffffff'), op(.8) + soft(.2)));
const LUNETTES = { dicrum: { box: [-60, 818, 60, 868], vu: [[36, 843], [-35, 841]], efface: () => '', art: () => verre(36.2, 843, 15.6) + verre(-35, 841.4, 15.2) } };

export const VISAGES_NEUF = { ...Object.fromEntries(Object.entries(NEUF).map(([k, v]) => [k, v.face])), ...LUNETTES };
export const YEUX_NEUF = Object.fromEntries(Object.entries(NEUF).map(([k, v]) => [k, v.yeux]));
