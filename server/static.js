/*
 * Fichiers du jeu : compression, cache et liste blanche.
 *
 * - dans les pages, « ?v=… » est remplacé par l'empreinte du fichier : un fichier
 *   modifié change d'adresse tout seul, un fichier inchangé est gardé un an ;
 * - une version écrite à la main (modèles, polices) est gardée un jour ;
 * - le reste est revalidé par empreinte (304 si rien n'a bougé) ;
 * - les textes et les décors 3D sont envoyés en Brotli ou gzip, compressés une seule fois.
 */
"use strict";
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const ROOT = path.join(__dirname, "..");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".glb": "model/gltf-binary",
  ".mp3": "audio/mpeg",
  ".gltf": "model/gltf+json",
  ".webmanifest": "application/manifest+json",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8"
};
const TEXT = new Set([".html", ".js", ".mjs", ".css", ".json", ".svg", ".webmanifest", ".txt", ".gltf"]);
const FILE_DENY = new Set(["server.js", "package.json", "package-lock.json", "yarn.lock"]);
const DIR_DENY = new Set(["node_modules", "server", "tests", "tools", "docs"]);

const WORLD = /^mondes\/[\w-]+\.glb$/i;     /* décors : que de la géométrie, Brotli en retire encore 40 % */
const SOURCE = /-tripo\.glb$/i;      /* modèles d'origine, très lourds : jamais chargés par le jeu */

const cache = new Map();   /* chemin -> { mtime, size, etag, raw, br, gz } ; un décor garde « file » au lieu de « raw » */

function allowed(rel) {
  const parts = rel.split("/");
  return !(rel.includes("..") || rel.includes("\\") || rel.includes("\0") || FILE_DENY.has(path.basename(rel)) || SOURCE.test(rel) ||
    parts.some((part) => part.startsWith(".") || DIR_DENY.has(part)) || !MIME[path.extname(rel).toLowerCase()]);
}

async function read(rel) {
  const file = path.join(ROOT, rel);
  const st = await fs.promises.stat(file);
  if (!st.isFile()) throw new Error("absent");
  let e = cache.get(rel);
  if (e && e.mtime === st.mtimeMs && e.size === st.size) return e;
  const raw = await fs.promises.readFile(file);
  e = { mtime: st.mtimeMs, size: st.size, etag: '"' + crypto.createHash("sha1").update(raw).digest("base64url").slice(0, 20) + '"', raw };
  if (WORLD.test(rel)) { delete e.raw; e.file = file; }      /* seule la version compressée reste en mémoire */
  if (e.file || raw.length < 1.6e6) cache.set(rel, e);
  return e;
}

const stamp = (e) => e.etag.slice(1, 11);

/* Page HTML dont les fichiers portent leur empreinte. Refaite si l'un change. */
let pageKey = "", pageEntry = null;
async function page(rel) {
  const e = await read(rel);
  const html = e.raw.toString("utf8"), found = [...html.matchAll(/(?:src|href)="([\w./-]+)\?v=([^"]*)"/g)];
  const marks = await Promise.all(found.map((m) => read(m[1]).then(stamp, () => m[2])));
  const key = rel + e.etag + marks.join();
  if (key !== pageKey) {
    let i = 0;
    const raw = Buffer.from(html.replace(/((?:src|href)="[\w./-]+\?v=)[^"]*"/g, (all, head) => head + marks[i++] + '"'));
    pageEntry = { etag: '"' + crypto.createHash("sha1").update(raw).digest("base64url").slice(0, 20) + '"', raw };
    pageKey = key;
  }
  return pageEntry;
}

const bytes = (e) => (e.raw ? Promise.resolve(e.raw) : fs.promises.readFile(e.file));

/* Compression préparée une fois par fichier, hors du chemin des parties. */
function packed(e, how) {
  if (!e[how]) {
    e[how] = bytes(e).then((raw) => new Promise((done, fail) => {
      const cb = (err, buf) => (err ? fail(err) : done(buf));
      if (how === "br") {
        zlib.brotliCompress(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: e.file ? 5 : 9, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } }, cb);
      } else zlib.gzip(raw, { level: e.file ? 6 : 8 }, cb);
    }));
    e[how].catch(() => { delete e[how]; });
  }
  return e[how];
}

async function serveStatic(req, res) {
  const stop = (code, text) => { res.writeHead(code, { "Content-Type": "text/plain; charset=utf-8" }); res.end(text); };
  if (req.method !== "GET" && req.method !== "HEAD") return stop(405, "Method Not Allowed");
  let url, rel;
  try {
    url = new URL(req.url || "/", "http://x");
    rel = decodeURIComponent(url.pathname).replace(/^\/+/, "") || "index.html";
  } catch (e) { return stop(400, "Bad Request"); }
  if (!allowed(rel)) return stop(404, "Not Found");
  try {
    const e = rel.endsWith(".html") ? await page(rel) : await read(rel);
    const v = url.searchParams.get("v");
    const ext = path.extname(rel).toLowerCase();
    const head = {
      "Content-Type": MIME[ext],
      "Cache-Control": v === null || ext === ".html" ? "no-cache" : v === stamp(e) ? "public, max-age=31536000, immutable" : "public, max-age=86400",
      "ETag": e.etag,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin"
    };
    if (ext === ".html") head["X-Frame-Options"] = "SAMEORIGIN";
    const dense = TEXT.has(ext) || !!e.file;
    if (dense) head.Vary = "Accept-Encoding";
    if ((req.headers["if-none-match"] || "").split(/\s*,\s*/).some((t) => t.replace(/^W\//, "") === e.etag)) { res.writeHead(304, head); return res.end(); }
    let body = null;
    if (dense && (e.file || e.raw.length > 900)) {
      const accept = String(req.headers["accept-encoding"] || "");
      const how = /\bbr\b/.test(accept) ? "br" : /\bgzip\b/.test(accept) ? "gz" : null;
      if (how) { body = await packed(e, how); head["Content-Encoding"] = how === "br" ? "br" : "gzip"; }
    }
    if (!body) body = await bytes(e);
    head["Content-Length"] = body.length;
    res.writeHead(200, head);
    res.end(req.method === "HEAD" ? undefined : body);
  } catch (err) {
    if (!res.headersSent) stop(404, "Not Found"); else res.destroy();
  }
}

/* Prépare au démarrage la page et tout ce qu'elle appelle : le premier visiteur n'attend pas. */
async function warm() {
  const { raw } = await page("index.html"), html = raw.toString("utf8");
  const files = ["index.html"].concat([...html.matchAll(/(?:src|href)="([\w./-]+\.(?:js|css))(?:\?[^"]*)?"/g)].map((m) => m[1]), "mondes/sanctuaire.glb");
  for (const f of files) await read(f).then((e) => packed(e, "br")).catch(() => {});
}

module.exports = { serveStatic, warm, allowed };
