/* Images fixes des quatre terrains, prises dans le jeu :
     terrain-<lieu>.webp   vu d'en haut, montré par le menu Terrains quand la 3D manque ;
     vue-<lieu>.webp       le grand décor, derrière le versus et pendant l'entrée en partie.
   Jeu lancé (npm start), puis : node tools/monde/photos.mjs [http://localhost:3000] [terrain|vue]
   À refaire si une carte officielle, son décor ou PHOTO (terrains.js) change. */
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");

const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const tab = await browser.newPage({ viewport: { width: 640, height: 360 } });
await tab.addInitScript(() => { localStorage.setItem("luxeriaVersion", "v0.1"); localStorage.setItem("luxeriaRendu", "eleve"); localStorage.setItem("luxeriaQuality", "fixe"); });
await tab.goto(process.argv[2] || "http://localhost:3000");
const page = await (await tab.waitForSelector("#lux-frame")).contentFrame();      // le jeu tourne dans un cadre (device.js)
await page.waitForFunction(() => window.LuxMenu && LuxMenu.actor, null, { timeout: 60000 });
const lieux = await page.evaluate(() => LuxTerrains.lieux.map((l) => ({ id: l.id, lieu: l.lieu })));

function ecrit(nom, url) {
  const data = Buffer.from(url.split(",")[1], "base64");
  writeFileSync(new URL(`../../${nom}.webp`, import.meta.url), data);
  console.log(nom, Math.round(data.length / 1024) + " Ko");
}
if (process.argv[3] !== "vue") {
  for (const l of lieux) {
    ecrit("terrain-" + l.lieu, await page.evaluate((id) => LuxTerrains.photo(id), l.id));
  }
}
if (process.argv[3] !== "terrain") {
  /* angle, recul, hauteur et point visé, dans le repère du plateau : le monument au milieu, un peu de ciel, le plateau en bas */
  const CADRES = JSON.parse(process.env.CADRES || "null") || {
    vallee: { h: 3.4, d: 0.5, y: 4.2, fov: 50 }, royaume: { h: 3.4, d: 0.5, y: 4.2, fov: 50 }, foret: { h: 3.4, d: 0.5, y: 4.2, fov: 50 }, arene: { h: 3.4, d: 0.5, y: 4.2, fov: 50 }
  };
  for (const l of lieux.filter((q) => CADRES[q.lieu])) {
    await page.evaluate((id) => {
      hideHome(); setActiveMap(id); state = defaultState(); state.mode = mapFitsMode(GAME.maps[id], "quad") ? "quad" : "classic"; state.mapName = id; state.phase = "playing"; state.turn = "A"; state.tokens = [];
      document.querySelector('[data-tab="board"]').click(); renderBoard();
    }, l.id);
    await page.waitForTimeout(9000);
    ecrit("vue-" + l.lieu, await page.evaluate((q) => {
      const G = window.__lux3d, R = G.renderer, m = GAME.maps[state.mapName], g = G.scenery.grand || 3.9, s = Math.sin(g), c = Math.cos(g);
      const k = Math.min(m.cols / 2 / Math.max(0.01, Math.abs(s)), m.rows / 2 / Math.max(0.01, Math.abs(c))), d = k + q.d, cam = G.camera.clone();
      R.setPixelRatio(1); R.setSize(1920, 1080, false); cam.clearViewOffset(); cam.aspect = 16 / 9; cam.fov = q.fov; cam.updateProjectionMatrix();
      cam.position.set(s * d, q.h, c * d); cam.lookAt(-s * 6, q.y, -c * 6); cam.updateMatrixWorld();
      G.post.render(G.scene, cam, { vig: 0.12 });
      const url = R.domElement.toDataURL("image/webp", 0.82);
      dispatchEvent(new Event("resize"));                                        // l'image du jeu reprend sa petite taille
      return url;
    }, CADRES[l.lieu]));
  }
}
await browser.close();
