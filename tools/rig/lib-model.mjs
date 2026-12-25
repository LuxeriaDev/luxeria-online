/* Chargement + allegement des GLB Tripo. Repere de sortie : pieds a y=0,
   hauteur 1, regard vers +Z, main gauche vers +X. */
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions';
import { reorder, quantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { existsSync, readFileSync } from 'node:fs';

export async function makeIO() {
  await MeshoptDecoder.ready;
  return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
}

/* Source Tripo entiere, dans le repere du jeu. */
export async function readSource(path) {
  const io = await makeIO();
  const doc = await io.read(path);
  const node = doc.getRoot().listNodes().find((n) => n.getMesh());
  const prim = node.getMesh().listPrimitives()[0];
  const M = node.getWorldMatrix();
  const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), T = prim.getAttribute('TEXCOORD_0');
  const n = P.getCount();
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const v = [0, 0, 0], w = [0, 0];
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < n; i++) {
    P.getElement(i, v);
    const x = M[0] * v[0] + M[4] * v[1] + M[8] * v[2] + M[12];
    const y = M[1] * v[0] + M[5] * v[1] + M[9] * v[2] + M[13];
    const z = M[2] * v[0] + M[6] * v[1] + M[10] * v[2] + M[14];
    pos.set([-z, y, x], i * 3);                       // +X (Tripo) -> +Z
    N.getElement(i, v);
    const nx = M[0] * v[0] + M[4] * v[1] + M[8] * v[2], ny = M[1] * v[0] + M[5] * v[1] + M[9] * v[2], nz = M[2] * v[0] + M[6] * v[1] + M[10] * v[2];
    const l = Math.hypot(nx, ny, nz) || 1;
    nor.set([-nz / l, ny / l, nx / l], i * 3);
    T.getElement(i, w); uv.set(w, i * 2);
    for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], pos[i * 3 + k]); hi[k] = Math.max(hi[k], pos[i * 3 + k]); }
  }
  /* KHR_texture_transform est utilise par certaines quantifications d'UV */
  const h = hi[1] - lo[1], cx = (lo[0] + hi[0]) / 2, cz = (lo[2] + hi[2]) / 2;
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (pos[i * 3] - cx) / h; pos[i * 3 + 1] = (pos[i * 3 + 1] - lo[1]) / h; pos[i * 3 + 2] = (pos[i * 3 + 2] - cz) / h;
  }
  return { pos, nor, uv, idx: new Uint32Array(prim.getIndices().getArray()), mat: prim.getMaterial() };
}

export async function loadLight(path, targetTris, texSize) {
  const { pos, nor, uv, idx: src, mat } = await readSource(path), n = pos.length / 3;
  await MeshoptSimplifier.ready;
  const attr = new Float32Array(n * 5);
  for (let i = 0; i < n; i++) attr.set([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], uv[i * 2], uv[i * 2 + 1]], i * 5);
  const [idx, err] = MeshoptSimplifier.simplifyWithAttributes(src, pos, 3, attr, 5, [0.4, 0.4, 0.4, 1, 1], null, targetTris * 3, 0.02, []);
  const map = new Int32Array(n).fill(-1); let c = 0;
  const out = new Uint32Array(idx.length);
  for (let i = 0; i < idx.length; i++) { if (map[idx[i]] < 0) map[idx[i]] = c++; out[i] = map[idx[i]]; }
  const p2 = new Float32Array(c * 3), n2 = new Float32Array(c * 3), u2 = new Float32Array(c * 2);
  for (let i = 0; i < n; i++) if (map[i] >= 0) {
    p2.set(pos.subarray(i * 3, i * 3 + 3), map[i] * 3); n2.set(nor.subarray(i * 3, i * 3 + 3), map[i] * 3); u2.set(uv.subarray(i * 2, i * 2 + 2), map[i] * 2);
  }
  const shrink = async (t, q) => t && sharp(Buffer.from(t.getImage())).resize(texSize, texSize, { kernel: 'lanczos3' }).webp({ quality: q }).toBuffer();
  const tex = { base: await shrink(mat.getBaseColorTexture(), 88), normal: await shrink(mat.getNormalTexture(), 90), mr: await shrink(mat.getMetallicRoughnessTexture(), 80) };
  return { pos: p2, nor: n2, uv: u2, idx: out, tex, err, srcTris: src.length / 3, mat: { metal: mat.getMetallicFactor(), rough: mat.getRoughnessFactor() } };
}

/* Modele repeint par repeindre.py : meme forme, texture neuve (alpha : part d'equipe, garde
   sans perte) et masque (luminance : ton d'equipe ; ecart du bleu : rugosite). */
export async function loadPainted(dir, id, targetTex = 2048) {
  const raw = (k, T) => { const b = readFileSync(`${dir}/${id}-${k}.bin`); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
  const idx = raw('nidx', Uint32Array), png = (k, size) => { const s = sharp(`${dir}/${id}-${k}.png`, { limitInputPixels: false }); return size ? s.resize(size, size, { kernel: 'lanczos3' }) : s; };
  const tex = {
    base: await png('net', targetTex === 2048 ? 0 : targetTex).webp({ quality: 78, alphaQuality: 100, smartSubsample: true, effort: 6 }).toBuffer(),
    mr: await png('masque').webp({ quality: 74, smartSubsample: true, effort: 6 }).toBuffer(),
  };
  if (existsSync(`${dir}/${id}-yeux.webp`)) { tex.eyes = readFileSync(`${dir}/${id}-yeux.webp`); tex.eyesInfo = JSON.parse(readFileSync(`${dir}/${id}-yeux.json`)); }
  /* visages interchangeables (SE7EN) : même emplacement que les yeux */
  if (existsSync(`${dir}/${id}-visages.webp`)) { tex.faces = readFileSync(`${dir}/${id}-visages.webp`); tex.facesInfo = JSON.parse(readFileSync(`${dir}/${id}-visages.json`)); }
  const extra = (k) => existsSync(`${dir}/${id}-${k}.bin`) ? raw(k, Float32Array) : null;
  /* éclats tournés vers l'intérieur : remis dans le sens de leurs normales, sinon le jeu ne les dessine pas */
  const pos = raw('npos', Float32Array), nor = raw('nnor', Float32Array);
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], e = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), f = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]);
    let d = 0; for (let k = 0; k < 3; k++) d += (e[(k + 1) % 3] * f[(k + 2) % 3] - e[(k + 2) % 3] * f[(k + 1) % 3]) * (nor[a + k] + nor[b + k] + nor[c + k]);
    if (d < 0) { idx[i + 1] = c / 3; idx[i + 2] = b / 3; }
  }
  return { pos, nor, uv: raw('nuv', Float32Array), arm: extra('nbras'), free: extra('nlibre'), idx, tex, srcTris: idx.length / 3, mat: { metal: 0, rough: 1 } };
}

/* Ecrit le GLB articule. bones : { n nom, p parent, t place, r rotation au repos, s echelle, ibm matrice de liaison }. */
export async function writeHero({ id, m, J, W, bones, out }) {
  await MeshoptEncoder.ready;
  const doc = new Document(), buf = doc.createBuffer(), ix = Object.fromEntries(bones.map((b, i) => [b.n, i]));
  const acc = (type, a) => doc.createAccessor().setType(type).setArray(a).setBuffer(buf);
  const mat = doc.createMaterial(id).setMetallicFactor(m.mat.metal).setRoughnessFactor(m.mat.rough);
  const tex = (name, b) => b && doc.createTexture(name).setImage(new Uint8Array(b)).setMimeType('image/webp');
  mat.setBaseColorTexture(tex('base', m.tex.base));
  if (m.tex.normal) mat.setNormalTexture(tex('normal', m.tex.normal));
  if (m.tex.mr) mat.setMetallicRoughnessTexture(tex('mr', m.tex.mr));
  if (m.sculpte) mat.setExtras({ sculpte: 1 });
  /* yeux mobiles : planche de yeux.mjs, rangee dans l'emplacement « emission » que le jeu n'utilise pas */
  if (m.tex.eyes) mat.setEmissiveTexture(tex('yeux', m.tex.eyes)).setExtras({ ...mat.getExtras(), yeux: m.tex.eyesInfo });
  if (m.tex.faces) mat.setEmissiveTexture(tex('visages', m.tex.faces)).setExtras({ ...mat.getExtras(), visages: m.tex.facesInfo });
  const prim = doc.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', m.idx))
    .setAttribute('POSITION', acc('VEC3', m.pos)).setAttribute('NORMAL', acc('VEC3', m.nor)).setAttribute('TEXCOORD_0', acc('VEC2', m.uv))
    .setAttribute('JOINTS_0', acc('VEC4', J)).setAttribute('WEIGHTS_0', acc('VEC4', W));
  const nodes = bones.map((b) => doc.createNode(b.n).setTranslation(b.t).setRotation(b.r || [0, 0, 0, 1]).setScale([b.s || 1, b.s || 1, b.s || 1]));
  bones.forEach((b, i) => b.p && nodes[ix[b.p]].addChild(nodes[i]));
  const ibm = new Float32Array(bones.length * 16);
  bones.forEach((b, i) => ibm.set(b.ibm, i * 16));
  const skin = doc.createSkin(id).setSkeleton(nodes[0]).setInverseBindMatrices(acc('MAT4', ibm));
  nodes.forEach((x) => skin.addJoint(x));
  const body = doc.createNode(id + '-body').setMesh(doc.createMesh(id).addPrimitive(prim)).setSkin(skin);
  doc.createScene(id).addChild(nodes[0]).addChild(body);
  await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(NORMAL|TEXCOORD|WEIGHTS)/, quantizeTexcoord: 14 }));
  doc.createExtension(KHRMeshQuantization).setRequired(true); doc.createExtension(EXTTextureWebP).setRequired(true);
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const io = (await makeIO()).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  await io.write(out, doc);
}
