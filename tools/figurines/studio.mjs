/* Photographie les figurines de la vitrine (figurines/*.webp) avec les vrais modèles.
   node tools/figurines/studio.mjs, puis ouvrir http://localhost:4191 et attendre « FINI ». */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, "../..");
const OUT = process.env.OUT || path.join(ROOT, "figurines");      // OUT=/un/dossier : essai, sans toucher aux images du jeu
const TYPES = { ".js": "text/javascript", ".html": "text/html; charset=utf-8", ".glb": "model/gltf-binary", ".wasm": "application/wasm" };

http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (req.method === "POST" && /^[a-z0-9-]+$/.test(url.searchParams.get("n") || "")) {
    req.pipe(fs.createWriteStream(path.join(OUT, url.searchParams.get("n") + ".webp"))).on("finish", () => res.end("ok"));
    return;
  }
  const file = url.pathname === "/" ? path.join(HERE, "studio.html") : path.join(ROOT, url.pathname);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
  fs.createReadStream(file).pipe(res);
}).listen(4191, "127.0.0.1", () => console.log("Studio : http://localhost:4191"));
