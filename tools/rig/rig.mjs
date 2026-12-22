/* node rig.mjs <hero> : models/<hero>-tripo.glb -> models/<hero>-rig.glb
   Allege le maillage, cree le squelette et les poids, compresse le tout. */
import { Document } from '@gltf-transform/core';
import { EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions';
import { reorder, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { statSync } from 'node:fs';
import { loadLight, makeIO } from './lib-model.mjs';
import { HEROES } from './heroes.mjs';

const id = process.argv[2], H = HEROES[id];
if (!H) { console.error('Heros inconnu :', id); process.exit(1); }
const dir = new URL('../../models/', import.meta.url).pathname;
const m = await loadLight(`${dir}${id}-tripo.glb`, H.tris, H.tex);

/* ---- os ---- */
const TREE = [['hips', null], ['spine', 'hips'], ['chest', 'spine'], ['neck', 'chest'], ['head', 'neck']];
const LIMB = [['shoulder', 'chest'], ['upperArm', 'shoulder'], ['foreArm', 'upperArm'], ['hand', 'foreArm'], ['thigh', 'hips'], ['shin', 'thigh'], ['foot', 'shin'], ['toe', 'foot']];
const bones = TREE.map(([n, p]) => ({ n, p, at: H.joints[n], s: H.scale[n] || 1 }));
for (const S of ['L', 'R']) for (const [n, p] of LIMB) {
  const a = H.joints[n], par = LIMB.some((l) => l[0] === p) ? p + S : p;
  bones.push({ n: n + S, p: par, at: [S === 'L' ? a[0] : -a[0], a[1], a[2]], s: H.scale[n + S] || H.scale[n] || 1 });
}
if (H.skirt) for (const [n, at] of Object.entries(H.skirt.joints)) bones.push({ n, p: n.startsWith('train') ? n.replace('train', 'skirt') : 'hips', at, s: 1 });
for (const [n, [p, at]] of Object.entries(H.extra || {})) bones.push({ n, p, at, s: 1 });
const ix = Object.fromEntries(bones.map((b, i) => [b.n, i]));

const ss = (c, w, v) => { const t = Math.min(1, Math.max(0, (v - c + w) / (2 * w))); return t * t * (3 - 2 * t); };
/* Robe : appartenance a une jambe, puis repartition entre les pans voisins. */
const legMask = (ax, y, z) => {
  if (H.skirt.bare && y < H.skirt.bare) return 1;   // jambes nues sous l'ourlet
  if (y < .165) return ax < .17 && z > -.04 ? 1 : 0;
  const L = H.skirt.legs; let k = 0; while (k < L.length - 2 && y > L[k + 1][0]) k++;
  const u = Math.min(1, Math.max(0, (y - L[k][0]) / (L[k + 1][0] - L[k][0]))), at = (q) => L[k][q] + (L[k + 1][q] - L[k][q]) * u;
  return 1 - ss(L[k][3] ? at(3) : H.skirt.r, .006, Math.hypot(ax - at(1), z - at(2)));
};
const addSkirt = (add, x, y, z, v) => {
  const K = H.skirt, a = Math.atan2(x, z - K.axis) * 180 / Math.PI, low = 1 - ss(...K.low, y);
  let i = 0; while (i < K.panels.length - 2 && a > K.panels[i + 1][1]) i++;
  const [A, a0] = K.panels[i], [C, a1] = K.panels[i + 1], u = ss(.5, .5, (a - a0) / (a1 - a0));
  for (const [p, s] of [[A, 1 - u], [C, u]]) { const t = K.joints[p.replace('skirt', 'train')] ? low : 0; add(p, v * s * (1 - t)); add(p.replace('skirt', 'train'), v * s * t); }
};

/* ---- poids : produits de transitions douces le long de chaque chaine ---- */
/* Tresses libres : part de cheveux dans le dos, entre la tete et la pointe. */
const lockMask = (x, y, z) => {
  const K = H.locks, ax = Math.abs(x);
  if (!K || y < K.low || (y > K.arm[0] && y < K.arm[1] && ax > .13 && z > K.arm[2])) return 0;
  const g = 1 + Math.max(0, .5 - y) * 1.2;
  return ss(...K.r, Math.hypot(x / K.rx, (z - K.z) / K.rz) / g) * ss(.01, .02, -z);
};
/* Bras le long du corps : on les redresse a l'horizontale, comme les autres
   modeles. Le calcul inverse exactement la deformation du squelette, donc bras
   baisses le personnage retrouve sa forme d'origine. */
const hang = H.hang && new Float32Array(m.pos.length / 3), P0 = H.hang ? m.pos.slice() : m.pos;
if (hang) {
  const G = H.hang, d = G.tip.map((v, k) => v - G.at[k]), len = Math.hypot(...d), [dx, dy, dz] = d.map((v) => v / len);
  /* rotation minimale qui amene d sur +X (Rodrigues, axe d x X) */
  const ax = [0, dz, -dy], sn = Math.hypot(...ax), u = ax.map((v) => v / sn), cs = dx, t = 1 - cs;
  const R = [[cs + u[0] * u[0] * t, u[0] * u[1] * t - u[2] * sn, u[0] * u[2] * t + u[1] * sn], [u[1] * u[0] * t + u[2] * sn, cs + u[1] * u[1] * t, u[1] * u[2] * t - u[0] * sn], [u[2] * u[0] * t - u[1] * sn, u[2] * u[1] * t + u[0] * sn, cs + u[2] * u[2] * t]];
  const inv = (M) => { const [[a, b, c], [e, f, g], [h, i, j]] = M, D = a * (f * j - g * i) - b * (e * j - g * h) + c * (e * i - f * h);
    return [[f * j - g * i, c * i - b * j, b * g - c * f], [g * h - e * j, a * j - c * h, c * e - a * g], [e * i - f * h, b * h - a * i, a * f - b * e]].map((r) => r.map((v) => v / D)); };
  const mul = (M, v) => M.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
  for (let i = 0; i < hang.length; i++) {
    const s = m.pos[i * 3] < 0 ? -1 : 1, p = [m.pos[i * 3] * s, m.pos[i * 3 + 1], m.pos[i * 3 + 2]], y = p[1];
    if (y < G.low || y > G.y[0] + G.y[1]) continue;
    let k = 0; while (k < G.edge.length - 2 && y > G.edge[k + 1][0]) k++;
    const [y0, x0] = G.edge[k], [y1, x1] = G.edge[k + 1];
    if (p[0] < x0 + (x1 - x0) * (y - y0) / (y1 - y0) || (y > .57 && (p[2] < G.z[0] || p[2] > G.z[1]))) continue;
    const a = hang[i] = 1 - ss(...G.y, y);
    const M = inv([0, 1, 2].map((r) => [0, 1, 2].map((c) => (r === c ? 1 - a : 0) + a * R[c][r])));
    const q = mul(M, p.map((v, c) => v - G.at[c])), nn = mul(M, [m.nor[i * 3] * s, m.nor[i * 3 + 1], m.nor[i * 3 + 2]]), l = Math.hypot(...nn) || 1;
    m.pos.set([(q[0] + G.at[0]) * s, q[1] + G.at[1], q[2] + G.at[2]], i * 3); m.nor.set([nn[0] / l * s, nn[1] / l, nn[2] / l], i * 3);
  }
  /* coupe les facettes qui soudaient le bras au manteau */
  const keep = []; let cut = 0;
  for (let t = 0; t < m.idx.length; t += 3) { const q = [0, 1, 2].map((k) => hang[m.idx[t + k]]); if (Math.max(...q) - Math.min(...q) > .6) cut++; else keep.push(m.idx[t], m.idx[t + 1], m.idx[t + 2]); }
  m.idx = new Uint32Array(keep); console.log('bras redresses,', cut, 'facettes de contact coupees');
}
const n = m.pos.length / 3, J = new Uint8Array(n * 4), W = new Float32Array(n * 4), B = H.blend;
for (let i = 0; i < n; i++) {
  const x = P0[i * 3], y = P0[i * 3 + 1], z = P0[i * 3 + 2], ax = Math.abs(x), S = x >= 0 ? 'L' : 'R', w = {};
  const add = (b, v) => { if (v > 1e-4) w[b] = (w[b] || 0) + v; };
  const chain = (k, v, total) => { let r = total; for (let q = 0; q < k.length; q++) { const nx = q + 1 < k.length ? k[q + 1][1](v) : 0; add(k[q][0], r * (1 - nx)); r *= nx; } };
  /* au-dela des mains de la tete, tout ce qui est lateral est un bras */
  const inArm = (y > H.armY[0] || (H.lowHand && ax > .13 && y > H.lowHand)) && (y < H.armY[1] || ax > .2);
  const hair = H.hair ? Math.max(ss(H.hair.y, .006, y) * (1 - ss(H.hair.z, .008, z)), ss(H.hair.top, .004, y) * ss(.07, .01, ax)) : 0;
  const lock = lockMask(x, y, z);
  const arm = hang ? hang[i] : inArm && hair < .5 ? ss(...B.shoulder, ax) * Math.max(ss(H.armY[0] + .02, .02, y), ss(.14, .03, ax)) * (1 - lock) : 0;   // la main peut descendre sous l'aisselle
  const tail = H.tail && y > H.tail.y[0] && y < H.tail.y[1] ? 1 - ss(H.tail.z, .015, z) : 0;
  const leg = (1 - arm) * (1 - lock) * (1 - tail) * (1 - ss(...B.leg, y)) * (H.skirt ? legMask(ax, y, z) : 1);
  const hairPart = (1 - arm - leg) * lock;
  if (hairPart) { const K = H.locks, up = ss(...K.top, y), sd = ss(...K.side, ax); add('head', hairPart * up); add('lockB', hairPart * (1 - up) * (1 - sd)); add('lock' + S, hairPart * (1 - up) * sd); }
  const cloth = H.skirt ? (1 - arm - leg - hairPart) * (1 - ss(...H.skirt.top, y)) : 0;
  let torso = 1 - arm - leg - hairPart - cloth;
  if (H.antenna) { const t = torso * ss(...H.antenna.y, y) * ss(...H.antenna.x, ax); add('ant' + S, t); torso -= t; }
  if (cloth) addSkirt(add, x, y, z, cloth);
  if (arm) chain([['shoulder' + S], ['upperArm' + S, (v) => ss(...B.upperArm, v)], ['foreArm' + S, (v) => ss(...B.foreArm, v)], ['hand' + S, (v) => ss(...B.hand, v)]], hang ? Math.abs(m.pos[i * 3]) : ax, arm);
  if (leg) for (const [T, part] of [['L', ss(0, .03, x)], ['R', 1 - ss(0, .03, x)]]) if (part > 0) {
    const down = (k) => (v) => 1 - ss(...B[k], v);
    const ankle = H.peg === T ? 0 : leg * part * (1 - ss(...B.foot, y)), toe = ss(B.toe[0], B.toe[1], z);
    chain([['thigh' + T], ['shin' + T, down('shin')]], y, leg * part - ankle);
    add('foot' + T, ankle * (1 - toe)); add('toe' + T, ankle * toe);
  }
  if (torso && hair > .5) add('head', torso);
  else if (torso) { const d = H.chin ? H.chin.drop * ss((H.chin.z[0] + H.chin.z[1]) / 2, (H.chin.z[1] - H.chin.z[0]) / 2, z) : 0;
    chain([['hips'], ['spine', (v) => ss(...B.spine, v)], ['chest', (v) => ss(...B.chest, v)], ['neck', (v) => ss(B.neck[0] - d, B.neck[1], v)], ['head', (v) => ss(B.head[0] - d, B.head[1], v)]], y, torso); }
  const top = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, t) => a + t[1], 0);
  top.forEach(([b, v], k) => { J[i * 4 + k] = ix[b]; W[i * 4 + k] = v / sum; });
}

/* ---- document glTF ---- */
await MeshoptEncoder.ready;
const doc = new Document(), buf = doc.createBuffer();
const acc = (type, a) => doc.createAccessor().setType(type).setArray(a).setBuffer(buf);
const mat = doc.createMaterial(id).setMetallicFactor(m.mat.metal).setRoughnessFactor(m.mat.rough);
const tex = (name, b) => b && doc.createTexture(name).setImage(new Uint8Array(b)).setMimeType('image/webp');
mat.setBaseColorTexture(tex('base', m.tex.base)).setNormalTexture(tex('normal', m.tex.normal));
if (m.tex.mr) mat.setMetallicRoughnessTexture(tex('mr', m.tex.mr));
const prim = doc.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', m.idx))
  .setAttribute('POSITION', acc('VEC3', m.pos)).setAttribute('NORMAL', acc('VEC3', m.nor)).setAttribute('TEXCOORD_0', acc('VEC2', m.uv))
  .setAttribute('JOINTS_0', acc('VEC4', J)).setAttribute('WEIGHTS_0', acc('VEC4', W));
const nodes = bones.map((b) => { const p = b.p ? bones[ix[b.p]].at : [0, 0, 0]; return doc.createNode(b.n).setTranslation(b.at.map((v, k) => v - p[k])).setScale([b.s, b.s, b.s]); });
bones.forEach((b, i) => b.p && nodes[ix[b.p]].addChild(nodes[i]));
const ibm = new Float32Array(bones.length * 16);
bones.forEach((b, i) => ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -b.at[0], -b.at[1], -b.at[2], 1], i * 16));
const skin = doc.createSkin(id).setSkeleton(nodes[0]).setInverseBindMatrices(acc('MAT4', ibm));
nodes.forEach((x) => skin.addJoint(x));
const body = doc.createNode(id + '-body').setMesh(doc.createMesh(id).addPrimitive(prim)).setSkin(skin);
doc.createScene(id).addChild(nodes[0]).addChild(body);
await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(NORMAL|TEXCOORD|WEIGHTS)/, quantizeTexcoord: 14 }));
doc.createExtension(KHRMeshQuantization).setRequired(true); doc.createExtension(EXTTextureWebP).setRequired(true);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
const io = (await makeIO()).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const out = `${dir}${id}-rig.glb`; await io.write(out, doc);
console.log(`${id}: ${m.srcTris} -> ${m.idx.length / 3} triangles, ${n} sommets, ${bones.length} os, ${(statSync(`${dir}${id}-tripo.glb`).size / 1e6).toFixed(1)} -> ${(statSync(out).size / 1e6).toFixed(2)} Mo`);
