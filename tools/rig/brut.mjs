/* node brut.mjs <hero> <dossier> : lit models/<hero>-tripo.glb et l'ecrit en
   tableaux bruts (repere du jeu : pieds a 0, hauteur 1, regard +Z) pour repeindre.py. */
import { writeFileSync, mkdirSync } from 'node:fs';
import sharp from 'sharp';
import { readSource } from './lib-model.mjs';
import { HEROES } from './heroes.mjs';

const [id, dir] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const m = await readSource(new URL(`../../models/${id}-tripo.glb`, import.meta.url).pathname);
for (const k of ['pos', 'nor', 'uv', 'idx']) writeFileSync(`${dir}/${id}-${k}.bin`, new Uint8Array(m[k].buffer, m[k].byteOffset, m[k].byteLength));
for (const [k, t] of [['base', m.mat.getBaseColorTexture()], ['mr', m.mat.getMetallicRoughnessTexture()]])
  await sharp(Buffer.from(t.getImage())).removeAlpha().png({ compressionLevel: 1 }).toFile(`${dir}/${id}-${k}.png`);
writeFileSync(`${dir}/${id}-reglages.json`, JSON.stringify({ hang: HEROES[id]?.hang || null, rest: HEROES[id]?.locks?.rest || null }));   // bras et tresses a separer du corps (bras.py)
