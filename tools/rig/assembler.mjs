/* node assembler.mjs <champion> <dossier> [sortie.glb] : fichiers d'un héros taillé (ark.py…) -> models/<champion>-rig.glb */
import { readFileSync, statSync } from 'node:fs';
import { loadPainted, writeHero } from './lib-model.mjs';

const [, , id, dossier, target] = process.argv, raw = (k, T) => { const b = readFileSync(`${dossier}/${id}-${k}.bin`); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const m = await loadPainted(dossier, id), bones = JSON.parse(readFileSync(`${dossier}/${id}-os.json`)), out = target || new URL(`../../models/${id}-rig.glb`, import.meta.url).pathname;
m.sculpte = true;
await writeHero({ id, m, bones, J: raw('njoints', Uint8Array), W: raw('nweights', Float32Array), out });
console.log(`${id}: ${m.idx.length / 3} triangles, ${m.pos.length / 3} sommets, ${bones.length} os, ${(statSync(out).size / 1e6).toFixed(2)} Mo`);
