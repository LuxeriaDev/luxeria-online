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
const ix = Object.fromEntries(bones.map((b, i) => [b.n, i]));

/* Robe : appartenance a une jambe, puis repartition entre les pans voisins. */
const legMask = (ax, y, z) => {
  if (H.skirt.bare && y < H.skirt.bare) return 1;   // jambes nues sous l'ourlet
  if (y < .165) return ax < .17 && z > -.04 ? 1 : 0;
  const L = H.skirt.legs; let k = 0; while (k < L.length - 2 && y > L[k + 1][0]) k++;
  const u = Math.min(1, Math.max(0, (y - L[k][0]) / (L[k + 1][0] - L[k][0]))), at = (q) => L[k][q] + (L[k + 1][q] - L[k][q]) * u;
  return 1 - ss(H.skirt.r, .006, Math.hypot(ax - at(1), z - at(2)));
};
const addSkirt = (add, x, y, z, v) => {
  const K = H.skirt, a = Math.atan2(x, z - K.axis) * 180 / Math.PI, low = 1 - ss(...K.low, y);
  let i = 0; while (i < K.panels.length - 2 && a > K.panels[i + 1][1]) i++;
  const [A, a0] = K.panels[i], [C, a1] = K.panels[i + 1], u = ss(.5, .5, (a - a0) / (a1 - a0));
  for (const [p, s] of [[A, 1 - u], [C, u]]) { const t = K.joints[p.replace('skirt', 'train')] ? low : 0; add(p, v * s * (1 - t)); add(p.replace('skirt', 'train'), v * s * t); }
};

/* ---- poids : produits de transitions douces le long de chaque chaine ---- */
const ss = (c, w, v) => { const t = Math.min(1, Math.max(0, (v - c + w) / (2 * w))); return t * t * (3 - 2 * t); };
const n = m.pos.length / 3, J = new Uint8Array(n * 4), W = new Float32Array(n * 4), B = H.blend;
for (let i = 0; i < n; i++) {
  const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2], ax = Math.abs(x), S = x >= 0 ? 'L' : 'R', w = {};
  const add = (b, v) => { if (v > 1e-4) w[b] = (w[b] || 0) + v; };
  const chain = (k, v, total) => { let r = total; for (let q = 0; q < k.length; q++) { const nx = q + 1 < k.length ? k[q + 1][1](v) : 0; add(k[q][0], r * (1 - nx)); r *= nx; } };
  /* au-dela des mains de la tete, tout ce qui est lateral est un bras */
  const inArm = (y > H.armY[0] || (H.lowHand && ax > .13 && y > H.lowHand)) && (y < H.armY[1] || ax > .2);
  const hair = H.hair ? Math.max(ss(H.hair.y, .006, y) * (1 - ss(H.hair.z, .008, z)), ss(H.hair.top, .004, y) * ss(.07, .01, ax)) : 0;
  const arm = inArm && hair < .5 ? ss(...B.shoulder, ax) * Math.max(ss(H.armY[0] + .02, .02, y), ss(.14, .03, ax)) : 0;   // la main peut descendre sous l'aisselle
  const tail = H.tail && y > H.tail.y[0] && y < H.tail.y[1] ? 1 - ss(H.tail.z, .015, z) : 0;
  const leg = (1 - arm) * (1 - tail) * (1 - ss(...B.leg, y)) * (H.skirt ? legMask(ax, y, z) : 1);
  const cloth = H.skirt ? (1 - arm - leg) * (1 - ss(...H.skirt.top, y)) : 0, torso = 1 - arm - leg - cloth;
  if (cloth) addSkirt(add, x, y, z, cloth);
  if (arm) chain([['shoulder' + S], ['upperArm' + S, (v) => ss(...B.upperArm, v)], ['foreArm' + S, (v) => ss(...B.foreArm, v)], ['hand' + S, (v) => ss(...B.hand, v)]], ax, arm);
  if (leg) for (const [T, part] of [['L', ss(0, .03, x)], ['R', 1 - ss(0, .03, x)]]) if (part > 0) {
    const down = (k) => (v) => 1 - ss(...B[k], v);
    const ankle = leg * part * (1 - ss(...B.foot, y)), toe = ss(B.toe[0], B.toe[1], z);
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
