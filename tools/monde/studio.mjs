/* Photographie le continent du menu Terrains (monde.webp, monde-portrait.webp, monde-nuages.webp).
   node tools/monde/studio.mjs, puis ouvrir http://localhost:4192 et attendre « FINI ».
   Salle du trône (trone.webp, trone-portrait.webp) : http://localhost:4192/tools/monde/trone.html.
   Les repères affichés sous l'image (POINTS) sont à recopier dans terrains.js. */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, "../..");
const TYPES = { ".js": "text/javascript", ".html": "text/html; charset=utf-8", ".webp": "image/webp" };

http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost"), name = url.searchParams.get("n") || "";
  if (req.method === "POST" && /^(monde|trone)(-[a-z]+)?$/.test(name)) {
    req.pipe(fs.createWriteStream(path.join(ROOT, name + ".webp"))).on("finish", () => res.end("ok"));
    return;
  }
  const file = url.pathname === "/" ? path.join(HERE, "studio.html") : path.join(ROOT, url.pathname);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
  fs.createReadStream(file).pipe(res);
}).listen(4192, "127.0.0.1", () => console.log("Studio : http://localhost:4192"));
