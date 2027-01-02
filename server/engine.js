/*
 * Une partie = un contexte isolé où tournent les vrais fichiers du jeu.
 * Mesuré : environ 2 ms et moins d'1 Mo par partie.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { createPage } = require("./dom");

const ROOT = path.join(__dirname, "..");
const load = (file) => new vm.Script(fs.readFileSync(path.join(ROOT, file), "utf8"), { filename: file });
const RULES = ["data.js", "maps.js", "app.js"].map(load);
const HOST = load("server/host.js");

const VERSIONS = ["v0.1", "v1", "v1x"];

/* Une carte personnelle vient d'un navigateur : on ne garde que ce qui est lisible. */
function cleanMap(m, id) {
  if (!m || typeof m !== "object" || !Array.isArray(m.tiles)) return null;
  const cols = m.cols | 0, rows = m.rows | 0;
  if (cols < 5 || rows < 5 || cols > 24 || rows > 24 || m.tiles.length !== rows) return null;
  const cell = (p) => Array.isArray(p) && p.length === 2 && Number.isInteger(p[0]) && Number.isInteger(p[1]) &&
    p[0] >= 0 && p[1] >= 0 && p[0] < cols && p[1] < rows;
  const cells = (l) => (Array.isArray(l) ? l.filter(cell).slice(0, 600).map((p) => [p[0], p[1]]) : []);
  const zones = {}, objectives = {};
  ["A", "B", "C", "D"].forEach((t) => {
    zones[t] = cells(m.startZones && m.startZones[t]);
    const o = m.objectives && m.objectives[t];
    if (o && cell([o.x, o.y])) objectives[t] = { x: o.x, y: o.y, hp: 20 };
  });
  if (zones.A.length < 4 || zones.B.length < 4) return null;
  return {
    id, name: String(m.name || "Terrain").replace(/[<>&"]/g, "").slice(0, 40), cols, rows,
    tiles: m.tiles.map((r) => Array.from({ length: cols }, (_, x) => (r && r[x] === 1 ? 1 : 0))),
    edgesWalls: (Array.isArray(m.edgesWalls) ? m.edgesWalls : []).filter((e) => typeof e === "string" && /^\d{1,2},\d{1,2}-\d{1,2},\d{1,2}$/.test(e)).slice(0, 900),
    fireCells: cells(m.fireCells), healCells: cells(m.healCells), speedCells: cells(m.speedCells), voidCells: cells(m.voidCells),
    startZones: zones, objectives, monde: ["vallee", "royaume", "foret", "arene"].find((n) => n === m.monde)      // décor choisi par son auteur
  };
}

function createEngine(options) {
  const { mode, send } = options;
  const version = VERSIONS.includes(options.version) ? options.version : "v0.1";
  const t0 = Date.now();
  const now = options.speed ? () => t0 + (Date.now() - t0) * options.speed : Date.now;   /* temps accéléré pour les tests */
  const timers = new Set();
  let dead = false;
  const fail = (e) => { (options.onError || console.error)("[partie]", e && e.stack ? e.stack : e); };
  const guard = (fn, args) => { if (dead) return; try { fn(...args); } catch (e) { fail(e); } };
  /* le code a déjà été contrôlé à la création du salon */
  const page = createPage({ luxeriaVersion: version, luxeriaVersionCode: "4322", luxeriaDifficulty: options.turnSeconds >= 30 ? "debutant" : "expert" });
  const sandbox = Object.assign({
    console: { log() {}, warn() {}, info() {}, error: fail },
    setTimeout(fn, ms, ...args) {
      const id = setTimeout(() => { timers.delete(id); guard(fn, args); }, options.speed ? ms / options.speed : ms);
      timers.add(id);
      return id;
    },
    clearTimeout(id) { timers.delete(id); clearTimeout(id); },
    setInterval: () => 0,           /* les horloges de la page ne tournent pas ici */
    clearInterval() {},
    requestAnimationFrame: () => 0,
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
    alert() {}, confirm: () => false, prompt: () => null,
    HOST: { send, now, error: fail, settings: { mode, version, turnSeconds: options.turnSeconds >= 30 ? 30 : 15 } }
  }, page);
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  const context = vm.createContext(sandbox);
  RULES.forEach((s) => s.runInContext(context));
  HOST.runInContext(context);
  const host = vm.runInContext("LuxHost", context);
  const ticker = setInterval(() => guard(host.tick, []), options.speed ? 200 / options.speed : 200);

  return {
    start(cfg) { host.start(cfg); },
    message(team, msg) { guard(host.message, [team, msg]); },
    presence(team, how) { guard(host.presence, [team, how]); },
    resync(team) { guard(host.resync, [team]); },
    info: () => host.info(),
    peek: () => JSON.parse(host.peek()),
    context,
    dispose() {
      dead = true;
      clearInterval(ticker);
      timers.forEach((id) => clearTimeout(id));
      timers.clear();
    }
  };
}

module.exports = { createEngine, cleanMap };
