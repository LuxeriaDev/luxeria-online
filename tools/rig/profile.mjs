/* node profile.mjs braut out.svg-less : nuage de points gradue, face et profil */
import sharp from 'sharp'; import { loadLight } from './lib-model.mjs';
const id = process.argv[2]; const m = await loadLight(`../../models/${id}-tripo.glb`, 25000, 1024);
console.log(id, 'tris', m.srcTris, '->', m.idx.length / 3, 'verts', m.pos.length / 3, 'err', m.err.toFixed(4), 'tex Ko', Object.values(m.tex).map(b => b && (b.length / 1024 | 0)), m.mat);
const S = 1000, X = (v) => 560 + v * S, Y = (y) => 1030 - y * S, Z = (z) => 1400 + z * S; let s = '';
for (let i = 0; i < m.pos.length; i += 3) { const [x, y, z] = m.pos.subarray(i, i + 3); s += `<rect x="${X(x) | 0}" y="${Y(y) | 0}" width="2" height="2"/><rect x="${Z(z) | 0}" y="${Y(y) | 0}" width="2" height="2" fill="${Math.abs(x) > .2 ? '#e80' : '#048'}"/>`; }
for (let k = 0; k <= 20; k++) { const v = k / 20; s += `<path d="M0 ${Y(v)}H1700" stroke="#d00" stroke-width="${k % 2 ? .4 : 1}"/><text x="2" y="${Y(v)}" font-size="18">${v}</text>`; const xx = v - .5; s += `<path d="M${X(xx)} 0V1040" stroke="#0a0" stroke-width="${k % 2 ? .4 : 1}"/><text x="${X(xx)}" y="1048" font-size="15">${xx.toFixed(2)}</text>`; }
for (let k = -4; k <= 4; k++) s += `<path d="M${Z(k / 20)} 0V1040" stroke="#0a0" stroke-width=".5"/><text x="${Z(k / 20)}" y="1048" font-size="15">${k / 20}</text>`;
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1700" height="1050"><rect width="1700" height="1050" fill="#fff"/>${s}</svg>`)).png().toFile(process.argv[3]);
