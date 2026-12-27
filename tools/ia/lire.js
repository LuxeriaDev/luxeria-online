/*
 * Relit les parties enregistrées par record.js (Réglages, « Mes parties contre l'IA »)
 * et compare chaque tour du joueur à ce que l'IA Confirmée aurait fait à sa place.
 *   node tools/ia/lire.js parties.json [--partie 1] [--tout]
 * « écart » : jugement de l'IA sur son propre coup, moins celui du coup joué. Un grand
 * écart dans une partie que le joueur GAGNE montre ce que l'IA ne sait pas voir.
 */
"use strict";
const fs = require("fs"), path = require("path");
const { makePage, random } = require("./duel");

const file = process.argv[2];
if (!file) { console.error("Usage : node tools/ia/lire.js parties.json [--partie n] [--tout]"); process.exit(1); }
const only = process.argv.indexOf("--partie"), all = process.argv.includes("--tout");
const games = JSON.parse(fs.readFileSync(file, "utf8"));
const page = makePage(fs.readFileSync(path.join(__dirname, "..", "..", "app.js"), "utf8"), random(1));

/* Rejoue les images : rend l'état complet après chacune. */
function states(game) {
  const flat = {};
  return game.frames.map((f) => {
    Object.keys(f).forEach((k) => { if (f[k] === null) delete flat[k]; else flat[k] = f[k][0]; });
    const s = { tokens: [], log: [] };
    Object.keys(flat).forEach((k) => { if (k[0] === "@") s.tokens.push(flat[k]); else s[k] = flat[k]; });
    return JSON.parse(JSON.stringify(s));
  });
}
const ask = (s, code) => { page.context.__s = JSON.stringify(s); return JSON.parse(page.run(`state = JSON.parse(__s); JSON.stringify((function () { ${code} })())`) || "null"); };
const at = (c) => "(" + c.join(",") + ")";
const name = (id) => id.toUpperCase();

/* Ce qui a changé pendant le tour, en clair. */
function told(a, b) {
  const out = [];
  b.tokens.forEach((t) => {
    const o = a.tokens.find((k) => k.id === t.id), who = t.player + ":" + name(t.charId);
    if (!o) { out.push(who + " entre en " + at([t.x, t.y])); return; }
    if (o.charId !== t.charId) { out.push(o.player + ":" + name(o.charId) + " remplacé par " + name(t.charId)); return; }
    if (o.x !== t.x || o.y !== t.y) out.push(who + " " + at([o.x, o.y]) + "→" + at([t.x, t.y]));
    if (o.hp !== t.hp) out.push(who + " " + o.hp + "→" + t.hp + " PV");
    if (!o.dead && t.dead) out.push(who + " éliminé");
    if ((t.cd || 0) > (o.cd || 0) || t.abilityUsed && !o.abilityUsed) out.push(who + " capacité");
  });
  a.tokens.forEach((o) => { if (!o.dead && !b.tokens.some((t) => t.id === o.id)) out.push(o.player + ":" + name(o.charId) + " éliminé"); });
  Object.keys(b.objectives || {}).forEach((p) => { if (a.objectives[p] !== b.objectives[p]) out.push("objectif " + p + " " + a.objectives[p] + "→" + b.objectives[p]); });
  return out.join(", ") || "rien";
}
function planText(p, s) {
  if (!p) return "passer";
  return name(s.tokens.find((t) => t.id === p.tokenId).charId) + (p.to ? " va en " + at(p.to) : "") + (p.target ? " frappe " + at(p.target) : "") + (p.retreat ? " puis recule en " + at(p.retreat) : "") + (p.ability ? " capacité " + JSON.stringify(p.ability) : "");
}

games.forEach((game, n) => {
  if (only > 0 && Number(process.argv[only + 1]) !== n + 1) return;
  const list = states(game), s0 = list[0], human = s0.session.humans.find((p) => !s0.session.ai.includes(p));
  console.log(`\n=== Partie ${n + 1} · ${game.date} · ${game.map} · ${s0.mode} · IA ${s0.session.difficulty} · joueur ${human} · ${game.winner === human ? "GAGNÉE par le joueur" : "gagnée par l'IA"} en ${list[list.length - 1].turnCount} manches`);
  page.run(`setActiveMap("${game.map}"); aiDifficulty = "confirme";`);
  const turns = [];
  for (let i = 1; i < list.length; i++) {
    const s = list[i], prev = list[i - 1];
    if (s.phase !== "playing" || s.turn !== human || prev.phase === "playing" && prev.turn === human) continue;
    let end = i;
    while (end + 1 < list.length && list[end + 1].turn === human && list[end + 1].turnCount === s.turnCount) end++;
    const plan = ask(s, `aiReadTempo(); return aiChoosePlan("${human}", "confirme");`);
    /* la position obtenue seulement, sans les bonus que l'IA donne à ses propres gestes */
    page.context.__p = plan;
    const best = ask(s, `aiReadFire(); var soon = aiSoonBurned(); if (__p) aiPlayPlan(state, "${human}", __p); return aiJudge("${human}", soon);`);
    const gap = best - ask(list[end], `aiReadFire(); return aiJudge("${human}", aiSoonBurned());`);
    turns.push({ round: s.turnCount, gap, played: told(s, list[end]), plan: planText(plan, s) });
    i = end;
  }
  const mean = turns.reduce((a, t) => a + t.gap, 0) / Math.max(1, turns.length);
  console.log(`${turns.length} tours du joueur, écart moyen ${mean.toFixed(1)}`);
  (all ? turns : turns.slice().sort((a, b) => b.gap - a.gap).slice(0, 12).sort((a, b) => a.round - b.round))
    .forEach((t) => console.log(`  manche ${t.round} · écart ${t.gap.toFixed(1)}\n    joueur : ${t.played}\n    IA     : ${t.plan}`));
});
