/*
 * Luxeria - serveur du jeu.
 *
 *   - sert les fichiers du jeu, compressés et mis en cache (server/static.js) ;
 *   - gère les salons, la recherche d'adversaire et la reprise après une
 *     coupure (server/rooms.js) ;
 *   - arbitre chaque partie en ligne avec les vrais fichiers de règles du jeu
 *     (server/engine.js et server/host.js) : les navigateurs n'envoient que des
 *     intentions, jamais un état.
 *
 * Lancement local :  npm install  puis  npm start  (http://localhost:3000)
 * Déploiement      :  Render (Web Service) -> Build: npm install  /  Start: npm start
 */
const http = require("http");
const { WebSocketServer } = require("ws");
const { serveStatic, warm } = require("./server/static");
const { createLobby } = require("./server/rooms");

const PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
  if (req.url === "/healthz") {
    res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify(Object.assign({ ok: true }, lobby.stats())));
    return;
  }
  serveStatic(req, res).catch(() => { try { res.destroy(); } catch (e) {} });
});

const lobby = createLobby({
  gameGrace: Number(process.env.LUX_GAME_GRACE) || undefined,
  speed: Number(process.env.LUX_SPEED) || undefined
});

const wss = new WebSocketServer({
  server,
  maxPayload: 128 * 1024,
  /* Un état de partie tient en quelques Ko et se répète beaucoup. */
  perMessageDeflate: { threshold: 700, concurrencyLimit: 8, zlibDeflateOptions: { level: 4, memLevel: 6 }, serverMaxWindowBits: 13 }
});

/* Adresse du joueur : derrière Render, la connexion elle-même est celle du relais. */
function addressOf(req) {
  const h = req.headers;
  return String(h["cf-connecting-ip"] || String(h["x-forwarded-for"] || "").split(",")[0] || req.socket.remoteAddress || "").trim().slice(0, 60);
}

wss.on("connection", (ws, req) => {
  ws.ip = addressOf(req);
  ws.alive = true;
  ws.room = null;
  ws.team = null;
  ws.version = "v0.1";
  ws.budget = 60;
  ws.on("pong", () => { ws.alive = true; });
  ws.on("message", (raw, binary) => {
    ws.alive = true;
    if (binary || --ws.budget < 0) return;             /* débit limité : voir plus bas */
    let msg = null;
    try { msg = JSON.parse(raw.toString()); } catch (e) { return; }
    if (!msg || typeof msg !== "object" || typeof msg.type !== "string") return;
    try { lobby.onMessage(ws, msg); } catch (e) { console.error("[salon]", e); }
  });
  ws.on("close", () => lobby.lost(ws));
  ws.on("error", () => {});
});

/* Une connexion morte sans prévenir (tunnel, mise en veille) est repérée ici. */
const beat = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (!ws.alive) return ws.terminate();
    ws.alive = false;
    try { ws.ping(); } catch (e) {}
  });
}, 12000);
const refill = setInterval(() => { wss.clients.forEach((ws) => { ws.budget = Math.min(60, ws.budget + 20); }); }, 1000);

/* Une erreur isolée ne doit pas couper toutes les parties. */
process.on("unhandledRejection", (e) => console.error("[promesse]", e));
process.on("uncaughtException", (e) => {
  console.error("[erreur]", e);
  if (e && (e.code === "EADDRINUSE" || e.code === "EACCES")) process.exit(1);
});

function stop() {
  clearInterval(beat); clearInterval(refill);
  wss.clients.forEach((ws) => { try { ws.close(1012, "redémarrage"); } catch (e) {} });
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);

server.listen(PORT, () => {
  console.log("Luxeria en ligne -> http://localhost:" + PORT);
  warm(["index.html", "style.css", "style3d.css", "menu.css", "three.min.js", "app.js", "game3d.js", "heroes3d.js", "data.js", "maps.js", "anim3d.js", "board3d.js", "camera3d.js", "plans3d.js", "flask3d.js", "play3d.js", "hud3d.js", "menu3d.js"]);
});
