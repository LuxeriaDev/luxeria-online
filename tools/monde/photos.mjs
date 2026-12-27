/* Photos des quatre terrains, montrées par le menu Terrains quand la 3D manque.
   Jeu lancé (npm start), puis : node tools/monde/photos.mjs [http://localhost:3000]
   À refaire si une carte officielle, son décor ou PHOTO (terrains.js) change. */
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");

const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const tab = await browser.newPage();
await tab.goto(process.argv[2] || "http://localhost:3000");
const page = await (await tab.waitForSelector("#lux-frame")).contentFrame();      // le jeu tourne dans un cadre (device.js)
await page.waitForFunction(() => window.LuxMenu && LuxMenu.actor, null, { timeout: 60000 });
for (const l of await page.evaluate(() => LuxTerrains.lieux.map((l) => ({ id: l.id, lieu: l.lieu })))) {
  const url = await page.evaluate((id) => LuxTerrains.photo(id), l.id);
  const data = Buffer.from(url.split(",")[1], "base64");
  writeFileSync(new URL(`../../terrain-${l.lieu}.webp`, import.meta.url), data);
  console.log(l.lieu, Math.round(data.length / 1024) + " Ko");
}
await browser.close();
