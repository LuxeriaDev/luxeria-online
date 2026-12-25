/* node emoji.mjs <dossier> : les huit visages de SE7EN (neutre, puis un par résultat du dé), d'après sa planche.
   Écrit se7en-visages.webp (4 × 2 cases, transparentes) et se7en-visages.json, rangés dans le GLB par
   assembler.mjs et lus par FACE_GLSL (anim3d.js). Dessin : disque de rayon 1 centré sur le visage, y vers le haut. */
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';

/** Tête sculptée : centre et rayon du disque (hauteur du héros = 1), bas de la tête, profondeur du visage, clarté peinte. */
const TETE = { x: 0, y: .9255, r: .0735, cou: .8545, z: .031, ref: .45 };
const N = 256, NOIR = '#17121a', DENT = '#e9ecf2', dir = process.argv[2];
const COULEURS = ['f0b04a', 'd9483f', 'c93a34', '6fb486', '7cc394', '5790dd', '4d86d8', 'f29a35'];

const trait = (d, w = .085, more = '') => `<path d="${d}" fill="none" stroke="${NOIR}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const plein = (d, c = NOIR) => `<path d="${d}" fill="${c}"/>`;
const deux = (f) => f(-1) + f(1);
const oeil = (r = .14) => deux((s) => `<ellipse cx="${s * .44}" cy=".03" rx="${r}" ry="${r * 1.04}" fill="${NOIR}"/><circle cx="${s * .44 + .05}" cy="${.03 + r * .45}" r="${r * .17}" fill="#fff" opacity=".6"/>`);
const ferme = () => deux((s) => trait(`M${s * .44 - .15} .02 C${s * .44 - .1} .2 ${s * .44 + .1} .2 ${s * .44 + .15} .02`, .085));
const colere = (k) => deux((s) => `<ellipse cx="${s * .44}" cy=".0" rx=".105" ry=".12" fill="${NOIR}"/>${trait(`M${s * .72} ${.24 + k * .06} L${s * .2} ${.06 - k * .02}`, .1 + k * .02)}`);
const rire = (w, h, y, dents) => { const d = `M${-w} ${y} C${-w * .5} ${y - .1} ${w * .5} ${y - .1} ${w} ${y} C${w * .72} ${y - h} ${-w * .72} ${y - h} ${-w} ${y} Z`; return plein(d, '#33222c') + (dents ? `<clipPath id="b"><path d="${d}"/></clipPath><g clip-path="url(#b)">${plein(`M-1 ${y + .1} H1 V${y - .07 - dents * .13} C.4 ${y - .2 - dents * .13} -.4 ${y - .2 - dents * .13} -1 ${y - .07 - dents * .13} Z`, DENT)}</g>` : '') + trait(d, .07); };
const etoile = (x, y, r) => plein(`M${x} ${y + r} L${x + r * .22} ${y + r * .22} L${x + r} ${y} L${x + r * .22} ${y - r * .22} L${x} ${y - r} L${x - r * .22} ${y - r * .22} L${x - r} ${y} L${x - r * .22} ${y + r * .22} Z`);
/** JACKPOT tracé à la main : chaque lettre dans une case de 1 × 2. */
const LETTRES = [['M.1 2 H.9 M.62 2 V.5 C.62 .1 .1 .1 .05 .5'], ['M0 0 L.5 2 L1 0 M.2 .65 H.8'], ['M.95 1.7 C.7 2.1 .05 2.1 .05 1 C.05 -.1 .7 -.1 .95 .3'], ['M.08 0 V2 M.95 2 L.1 .95 L1 0'], ['M.1 0 V2 H.55 C1.05 2 1.05 .95 .55 .95 H.1'], ['M.5 2 C-.1 2 -.1 0 .5 0 C1.1 0 1.1 2 .5 2 Z'], ['M0 2 H1 M.5 2 V0']];
const jackpot = () => LETTRES.map(([d], i) => { const t = (i - 3) / 3, w = .148; return `<g transform="translate(${(i - 3.5) * .212 + .02} ${.05 + .045 * (1 - t * t)}) scale(${w} .165)">${trait(d, .075, 'vector-effect="non-scaling-stroke"').replace('stroke-width="0.075"', 'stroke-width="9.6"')}</g>`; }).join('');

const VISAGES = [
  () => oeil() + plein('M-.42 -.55 H.42 V-.47 H-.42 Z'),
  () => colere(0) + trait('M-.33 -.58 C-.2 -.4 .2 -.4 .33 -.58', .085),
  () => colere(1) + trait('M-.42 -.62 C-.25 -.34 .22 -.36 .4 -.6 M.4 -.6 L.31 -.62', .1),
  () => oeil() + trait('M-.43 -.4 C-.24 -.7 .24 -.7 .43 -.4', .085),
  () => oeil() + rire(.46, .44, -.33, .5),
  () => ferme() + rire(.44, .4, -.38, 0),
  () => ferme() + rire(.52, .52, -.3, 1),
  () => etoile(0, .66, .15) + jackpot() + etoile(-.7, -.2, .07) + etoile(.7, -.2, .07) + trait('M-.6 -.27 C-.3 -.37 .3 -.37 .6 -.27 C.43 -.77 -.43 -.77 -.6 -.27 Z', .08),
];
const lin = (v) => (v /= 255, v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), enc = (v) => Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055));
const out = Buffer.alloc(N * 4 * N * 2 * 4);
for (const [i, f] of VISAGES.entries()) {
  /* q.y monte avec la hauteur et la case se lit du haut vers le bas : le dessin est donc rangé tête en bas */
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}" viewBox="-1 -1 2 2">${f()}</svg>`, { data } = await sharp(Buffer.from(svg), { density: 72 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const s = (y * N + x) * 4, t = (((i >> 2) * N + y) * N * 4 + (i % 4) * N + x) * 4, a = data[s + 3] / 255;
    for (let k = 0; k < 3; k++) out[t + k] = enc(lin(data[s + k]) * a);
    out[t + 3] = data[s + 3];
  }
}
const { x, y, r, cou, z, ref } = TETE;
await sharp(out, { raw: { width: N * 4, height: N * 2, channels: 4 } }).webp({ quality: 92, alphaQuality: 95, effort: 6, exact: true }).toFile(`${dir}/se7en-visages.webp`);
writeFileSync(`${dir}/se7en-visages.json`, JSON.stringify({ box: [x - r, y - r, x + r, y + r].map((v) => +v.toFixed(4)), cou, ref, z, cols: COULEURS.map((h) => [0, 2, 4].map((k) => +lin(parseInt(h.slice(k, k + 2), 16)).toFixed(4))) }));
if (process.argv[3]) await sharp(out, { raw: { width: N * 4, height: N * 2, channels: 4 } }).flip().flatten({ background: '#e0a040' }).toFile(process.argv[3]);
console.log('se7en-visages : 8 visages');
