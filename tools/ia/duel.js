/*
 * Banc d'essai de l'IA : l'app.js du dossier contre celui d'une version git.
 *   node tools/ia/duel.js [--contre HEAD] [--parties 120] [--mode classic|rampage]
 *                         [--niveau confirme] [--adverse confirme] [--poids '{"near":0.3}']
 *                         [--profondeur '{"keep":5,"trust":0.3}'] [--fichier autre-app.js] [--graine 1]
 * Chaque tirage (équipes, terrain) est joué deux fois, camps inversés. Les règles
 * sont toujours celles du dossier ; chaque IA réfléchit dans son propre contexte.
 * L'horloge est simulée : une partie dure une à deux secondes.
 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os");
const { execFileSync } = require("child_process");
const { Worker, isMainThread, parentPort, workerData } = require("worker_threads");
const ROOT = path.join(__dirname, "..", "..");
const { createPage } = require(path.join(ROOT, "server", "dom"));

function random(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* Une page sans écran, avec une horloge que l'on avance soi-même. */
function makePage(app, rand) {
  const clock = { now: 1e12, id: 0, list: [] };
  const box = Object.assign({
    console: { log() {}, warn() {}, info() {}, error: console.error },
    setTimeout(fn, ms) { clock.list.push({ id: ++clock.id, at: clock.now + (ms || 0), fn }); return clock.id; },
    clearTimeout(id) { clock.list = clock.list.filter((t) => t.id !== id); },
    setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0,
    addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true, alert() {}, confirm: () => false, prompt: () => null
  }, createPage({ luxeriaVersion: "v0.1" }));
  box.window = box.self = box;
  const context = vm.createContext(box);
  context.__now = () => clock.now; context.__rand = rand;
  vm.runInContext("Date.now = __now; Math.random = __rand;", context);
  [fs.readFileSync(path.join(ROOT, "data.js"), "utf8"), fs.readFileSync(path.join(ROOT, "maps.js"), "utf8"), app].forEach((s) => vm.runInContext(s, context));
  return { clock, run: (code) => vm.runInContext(code, context), context };
}

const pause = () => new Promise((r) => setImmediate(r));

async function play(job) {
  const rand = random(job.seed);
  const table = makePage(job.apps.new, rand);
  const brains = {};
  const sides = job.swap ? { A: "old", B: "new" } : { A: "new", B: "old" };
  ["A", "B"].forEach((t) => {
    const who = sides[t], b = brains[t] = makePage(job.apps[who], random(job.seed * 7 + t.charCodeAt(0)));
    b.run(`setActiveMap("${job.map}"); aiDifficulty = "${job.levels[who]}"; ${who === "new" && job.weights ? `Object.assign(AI_W, ${job.weights});` : ""}${who === "new" && job.deep ? `Object.assign(AI_DEEP["${job.levels.new}"], ${job.deep});` : ""}`);
    b.ms = 0; b.n = 0; b.worst = 0;
  });
  const think = (t, call) => {
    const b = brains[t], t0 = process.hrtime.bigint();
    b.context.__s = table.run("JSON.stringify(state)");
    const out = b.run(`state = JSON.parse(__s); JSON.stringify(${call}) || "null"`);
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    b.ms += ms; b.n++; b.worst = Math.max(b.worst, ms);
    return out;
  };
  table.context.__think = think;
  table.run(`aiChoosePlan = function (me) { return JSON.parse(__think(me, 'aiChoosePlan("' + me + '", aiDifficulty)')); };
    aiChooseSwap = function (me) { return JSON.parse(__think(me, 'aiStrong() ? aiChooseSwap("' + me + '") : null')); };
    aiChoosePlacementCell = function () { return JSON.parse(__think(state.placingPlayer, "aiChoosePlacementCell()")); };
    startTurnTimer = function () {}; aiDifficulty = "confirme"; setAiTeams(["A", "B"]); setActiveMap("${job.map}");
    state = defaultState(); state.mode = "${job.mode}"; state.decks = Object.assign(teamMap([]), ${JSON.stringify(job.decks)});
    state.starters = Object.assign(teamMap([]), ${JSON.stringify(job.starters)}); startGame();`);
  let steps = 0;
  while (!table.run("state.winner") && steps++ < 60000 && table.run("state.turnCount") < 90) {
    for (let i = 0; i < 3; i++) await pause();
    const list = table.clock.list;
    if (!list.length) {                      // en jeu, l'équipe A est humaine : personne ne lance son premier tour
      table.run("aiScheduleTurn()");
      if (!table.clock.list.length) break;
      continue;
    }
    let k = 0;
    for (let i = 1; i < list.length; i++) if (list[i].at < list[k].at) k = i;
    const next = list.splice(k, 1)[0];
    table.clock.now = Math.max(table.clock.now, next.at);
    next.fn();
  }
  const winner = table.run("state.winner"), side = job.swap ? "B" : "A";
  return { won: winner === side ? 1 : winner ? 0 : 0.5, stuck: !winner, rounds: table.run("state.turnCount"), map: job.map, side,
    ms: ["A", "B"].reduce((o, t) => { o[sides[t]] = { ms: brains[t].ms, n: brains[t].n, worst: brains[t].worst }; return o; }, {}),
    team: job.starters[side], foe: job.starters[side === "A" ? "B" : "A"] };
}

function draw(seed, mode) {
  const rand = random(seed * 9973 + 5);
  const pool = { colosse: ["abyss", "xixz"], ravageur: ["braut", "vini"], assassin: ["koga", "scrab"], soutien: ["jay", "ad"], expert: ["cazou", "prince"] };
  const A = [], B = [];
  Object.values(pool).forEach((two) => { const i = rand() < 0.5 ? 0 : 1; A.push(two[i]); B.push(two[1 - i]); });
  const three = (d) => {
    const rest = d.slice(1, 3).concat(d[4]);
    return [d[0], d[3], rest[Math.floor(rand() * 3)]];
  };
  const maps = ["map1", "map2", "user-1790786227257"], s = { A: three(A), B: three(B) };
  return { map: maps[seed % 3], mode, starters: s, decks: mode === "rampage" ? s : { A, B } };
}

async function main() {
  const arg = (name, def) => { const i = process.argv.indexOf("--" + name); return i < 0 ? def : process.argv[i + 1]; };
  const old = arg("contre", "HEAD"), n = Number(arg("parties", 120)), mode = arg("mode", "classic"), first = Number(arg("graine", 1));
  const apps = { new: fs.readFileSync(arg("fichier", path.join(ROOT, "app.js")), "utf8"), old: execFileSync("git", ["show", old + ":app.js"], { cwd: ROOT, encoding: "utf8", maxBuffer: 1e8 }) };
  const level = arg("niveau", "confirme"), jobs = [];
  for (let i = 0; i < n; i++) jobs.push(Object.assign(draw(first + (i >> 1), mode), { seed: first * 1000 + i, swap: i % 2 === 1 }));
  const results = [];
  await Promise.all(Array.from({ length: Number(arg("coeurs", os.cpus().length)) }, () => new Promise((done, fail) => {
    const w = new Worker(__filename, { workerData: { apps, levels: { new: level, old: arg("adverse", level) }, weights: arg("poids", null), deep: arg("profondeur", null) } });
    const next = () => { const j = jobs.shift(); if (j) w.postMessage(j); else { w.terminate(); done(); } };
    w.on("message", (r) => { results.push(r); next(); });
    w.on("error", fail);
    next();
  })));
  const sum = (l, f) => l.reduce((a, r) => a + f(r), 0), rate = (l) => (100 * sum(l, (r) => r.won) / l.length).toFixed(1) + " % (" + l.length + ")";
  const p = sum(results, (r) => r.won) / results.length;
  console.log(`Nouvelle IA : ${rate(results)} ± ${(196 * Math.sqrt(p * (1 - p) / results.length)).toFixed(1)} | manches ${(sum(results, (r) => r.rounds) / results.length).toFixed(1)} | sans vainqueur ${sum(results, (r) => (r.stuck ? 1 : 0))}`);
  console.log("  terrains : " + [...new Set(results.map((r) => r.map))].map((m) => m + " " + rate(results.filter((r) => r.map === m))).join(" · "));
  ["new", "old"].forEach((k) => console.log(`  réflexion ${k} : ${(sum(results, (r) => r.ms[k].ms) / sum(results, (r) => r.ms[k].n)).toFixed(0)} ms, au pire ${Math.max(...results.map((r) => r.ms[k].worst)).toFixed(0)} ms`));
}

module.exports = { makePage, random };
if (require.main !== module && isMainThread) { /* simple outil pour lire.js */ }
else if (isMainThread) main().catch((e) => { console.error(e); process.exit(1); });
else parentPort.on("message", (job) => play(Object.assign(job, workerData)).then((r) => parentPort.postMessage(r)));
