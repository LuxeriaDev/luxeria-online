/* Chargement + allegement des GLB Tripo. Repere de sortie : pieds a y=0,
   hauteur 1, regard vers +Z, main gauche vers +X. */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

export async function makeIO() {
  await MeshoptDecoder.ready;
  return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
}

export async function loadLight(path, targetTris, texSize) {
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
  await MeshoptSimplifier.ready;
  const src = new Uint32Array(prim.getIndices().getArray());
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
  const mat = prim.getMaterial();
  const shrink = async (t, q) => t && sharp(Buffer.from(t.getImage())).resize(texSize, texSize, { kernel: 'lanczos3' }).webp({ quality: q }).toBuffer();
  const tex = { base: await shrink(mat.getBaseColorTexture(), 88), normal: await shrink(mat.getNormalTexture(), 90), mr: await shrink(mat.getMetallicRoughnessTexture(), 80) };
  return { pos: p2, nor: n2, uv: u2, idx: out, tex, err, srcTris: src.length / 3, mat: { metal: mat.getMetallicFactor(), rough: mat.getRoughnessFactor() } };
}
