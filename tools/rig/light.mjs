/* node light.mjs <hero...> : models/<hero>-tripo.glb -> models/<hero>-light.glb
   Version allegee, sans squelette, pour les heros pas encore animes. */
import { EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions';
import { dequantize, weld, simplify, textureCompress, meshopt, prune } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp'; import { statSync } from 'node:fs';
import { makeIO } from './lib-model.mjs';
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const dir = new URL('../../models/', import.meta.url).pathname;
await Promise.all(process.argv.slice(2).map(async (id) => {
  const io = (await makeIO()).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const doc = await io.read(`${dir}${id}-tripo.glb`);
  await doc.transform(dequantize(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 25000 / 195000, error: 0.01 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 88 }), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(`${dir}${id}-light.glb`, doc);
  const tri = doc.getRoot().listMeshes()[0].listPrimitives()[0].getIndices().getCount() / 3;
  console.log(id, tri, 'tri', (statSync(`${dir}${id}-tripo.glb`).size / 1e6).toFixed(1), '->', (statSync(`${dir}${id}-light.glb`).size / 1e6).toFixed(2), 'Mo');
}));
