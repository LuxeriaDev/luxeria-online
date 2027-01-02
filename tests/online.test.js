/*
 * Parties en ligne complètes, sans navigateur : de vrais salons, le vrai moteur,
 * et des joueurs simulés qui n'envoient que des intentions.
 */
const { test } = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const { createLobby } = require("../server/rooms");
const { cleanMap } = require("../server/engine");

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, what, ms = 20000) {
  const t0 = Date.now();
  for (;;) {
    const v = fn();
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("Attendu en vain : " + (typeof what === "function" ? what() : what));
    await wait(4);
  }
}

function lobbyFor(t, options) {
  const errors = [];
  const lobby = createLobby(Object.assign({ speed: 40, onError: (...a) => errors.push(a.join(" ")) }, options));
  t.after(() => lobby.dispose());
  lobby.errors = errors;
  return lobby;
}

class Player {
  constructor(lobby, name) { this.lobby = lobby; this.name = name; this.n = 0; this.log = []; this.open(); }
  open() {
    this.ws = { readyState: 1, version: "v1x", send: (raw) => this.receive(JSON.parse(raw)), close() { this.readyState = 3; } };
  }
  send(msg) { this.lobby.onMessage(this.ws, JSON.parse(JSON.stringify(msg))); }
  cut() { this.ws.readyState = 3; this.lobby.lost(this.ws); }
  back() { this.open(); this.send({ type: "resume", code: this.code, token: this.token }); }
  act(action) { action.n = ++this.n; this.send({ type: "action", action }); }
  receive(msg) {
    this.log.push(msg.type);
    if (msg.type === "room") { this.room = msg; this.code = msg.code; if (msg.you) { this.team = msg.you; this.token = msg.token; } }
    else if (msg.type === "state") { this.last = msg; this.state = msg.state; }
    else if (msg.type === "ask") this.ask = msg;
    else if (msg.type === "ask-done") this.ask = null;
    else if (msg.type === "room-error") this.error = msg.message;
    else this[msg.type.replace(/-./g, (x) => x[1].toUpperCase())] = msg;
  }
}

const engineOf = (lobby, p) => lobby.rooms.get(p.code).engine;
/* Zones calculées par le serveur : le joueur simulé vise des cases sensées. */
const look = (lobby, p, code) => JSON.parse(vm.runInContext("JSON.stringify(" + code + ")", engineOf(lobby, p).context));

async function open(lobby, players, mode, more) {
  players[0].send(Object.assign({ type: "create", mode, profile: { name: players[0].name, avatar: "bleu" }, version: "v1x", versionCode: "4322" }, more));
  for (const p of players.slice(1)) p.send({ type: "join", code: players[0].code, profile: { name: p.name, avatar: "magie" } });
}
async function place(lobby, players) {
  await until(() => players.every((p) => p.versus || p.state), "versus");
  players.forEach((p) => p.send({ type: "ready" }));
  await until(() => players.every((p) => p.state), "premier état");
  for (let i = 0; i < 60 && players[0].state.phase === "placement"; i++) {
    for (const p of players) {
      if (players[0].state.phase !== "placement" || p.state.placement[p.team]) continue;
      const cells = look(lobby, p, `(function () { var o = []; for (var y = 0; y < GAME.map.rows; y++) for (var x = 0; x < GAME.map.cols; x++) if (inSpawnZone(${JSON.stringify(p.team)}, x, y) && cellPlaceable(x, y)) o.push([x, y]); return o; })()`);
      if (cells.length) { const c = cells[Math.floor(Math.random() * cells.length)]; p.act({ kind: "cell", x: c[0], y: c[1] }); }
    }
    await wait(8);
  }
  await until(() => players[0].state.phase === "playing", "fin du placement");
}
const pick = (l) => l[Math.floor(Math.random() * l.length)];

/* Joue jusqu'à la victoire : attaque dès que possible, sinon avance. */
async function play(lobby, players, stats, limit = 60000) {
  const t0 = Date.now();
  let quiet = Date.now(), seen = "";
  while (!players[0].state.winner) {
    if (Date.now() - t0 > limit) throw new Error("Partie trop longue, manche " + players[0].state.turnCount);
    const s = players[0].state, mark = s.turn + s.turnCount + s.log.length + (players[0].last.ack ? JSON.stringify(players[0].last.ack) : "");
    if (mark !== seen) { seen = mark; quiet = Date.now(); }
    if (Date.now() - quiet > 9000) throw new Error("Partie bloquée : " + JSON.stringify({ t: s.turn, c: players[0].last.choice, sp: players[0].last.spawn, p: players[0].last.pend, clock: players[0].last.clock }));
    for (const p of players) {
      if (p.ask) { const o = p.ask.desc.kind === "calix" ? p.ask.desc.avail : p.ask.desc.opts.options.map((x) => x.value); stats.asks++; p.send({ type: "answer", id: p.ask.id, value: pick(o) }); }
      if (p.last.spawn && p.last.spawn.player === p.team) {
        const cells = look(lobby, p, "pendingSpawn ? (function () { var o = []; for (var y = 0; y < GAME.map.rows; y++) for (var x = 0; x < GAME.map.cols; x++) if (spawnChoiceAt(x, y)) o.push([x, y]); return o; })() : []");
        if (cells.length) { const c = pick(cells); stats.spawns++; p.act({ kind: "cell", x: c[0], y: c[1] }); }
      }
    }
    const p = players.find((q) => q.team === players[0].state.turn);
    if (p && !p.last.choice && !p.last.spawn && !look(lobby, p, "busy || !!state.winner")) {
      const mine = p.state.tokens.filter((t) => t.player === p.team && !t.dead);
      for (const t of mine) {
        if (p.state.turn !== p.team || p.last.choice || p.last.spawn || look(lobby, p, "busy || !!state.winner")) break;
        if (look(lobby, p, "selectedTokenId") !== t.id) p.act({ kind: "token", id: t.id });
        const z = look(lobby, p, "{ r: reachable, a: attackCells.filter(function (c) { return canAttackAt(c[0], c[1]) && (state.tokens.some(function (t) { return !t.dead && t.player !== state.turn && t.x === c[0] && t.y === c[1]; }) || activeTeams().some(function (p) { var o = objectiveDef(p); return p !== state.turn && o.x === c[0] && o.y === c[1]; })); }), s: selectedTokenId }");
        if (z.s !== t.id) continue;
        if (Math.random() < 0.25 && !t.cd) {
          p.act({ kind: "ability", id: t.id });
          await wait(3);
          if (p.ask) break;
          if (look(lobby, p, "!!pendingAbility")) { const aim = pick(p.state.tokens.filter((x) => !x.dead)); stats.abilities++; p.act({ kind: "cell", x: aim.x, y: aim.y }); await wait(3); if (look(lobby, p, "!!pendingAbility")) p.act({ kind: "cancel" }); }
          continue;
        }
        if (z.a.length) { const c = pick(z.a); stats.attacks++; p.act({ kind: "attack", x: c[0], y: c[1] }); await wait(3); }
        else if (z.r.length) {
          const foes = p.state.tokens.filter((x) => !x.dead && x.player !== p.team);
          const far = (c) => Math.min(...foes.map((f) => Math.abs(f.x - c[0]) + Math.abs(f.y - c[1])));
          const c = z.r.map((v) => (Array.isArray(v) ? v : [v.x, v.y])).sort((u, v) => far(u) - far(v))[0];
          stats.moves++; p.act({ kind: "cell", x: c[0], y: c[1] }); await wait(3);
        }
      }
      if (p.state.turn === p.team && !p.last.choice && !p.last.spawn && !p.ask) p.act({ kind: "end" });
    }
    await wait(3);
  }
  /* Tous les joueurs voient exactement la même fin. */
  await wait(30);
  for (const p of players) if (p.ws.readyState === 1) assert.deepStrictEqual(p.state, players[0].state);
}

for (const [mode, count, runs] of [["classic", 2, 4], ["rampage", 2, 3], ["quad", 4, 2]]) {
  test(`parties complètes, mode ${mode}, ${count} joueurs`, async (t) => {
    for (let r = 0; r < runs; r++) {
      const lobby = lobbyFor(t), stats = { moves: 0, attacks: 0, abilities: 0, asks: 0, spawns: 0 };
      const P = Array.from({ length: count }, (_, i) => new Player(lobby, "Joueur" + i));
      await open(lobby, P, mode);
      assert.deepStrictEqual(P.map((p) => p.team), ["A", "B", "C", "D"].slice(0, count));
      P[0].send({ type: "start", mapName: "", method: "random" });
      await place(lobby, P);
      await play(lobby, P, stats);
      assert.ok(stats.moves && stats.attacks, "des coups ont été joués");
      /* le bilan de fin de partie arrive à tous, sans dépasser ce que chacun a pu faire */
      const score = Object.entries(P[0].state.score);
      assert.ok(score.some(([, s]) => s.d > 0), "des dégâts sont comptés");
      assert.deepStrictEqual(P[1].state.score, P[0].state.score);
      score.forEach(([id, s]) => assert.ok(P[0].state.decks[id[0]].includes(id.slice(2)) && s.d >= 0 && s.h >= 0 && s.k >= 0, id));
      const fallen = P[0].state.decks, total = Object.values(fallen).reduce((n, d) => n + d.length, 0);
      assert.ok(score.reduce((n, [, s]) => n + s.k, 0) <= total, "pas plus d'éliminations que de champions");
      assert.deepStrictEqual(lobby.errors, []);
      t.diagnostic(`gagnant ${P[0].state.winner}, manche ${P[0].state.turnCount}, ` + JSON.stringify(stats));
      /* revanche */
      P.forEach((p) => p.send({ type: "rematch" }));
      await until(() => P[1].state.phase === "placement" && !P[1].state.winner, "revanche");
    }
  });
}

test("composition libre, draft et titulaires, avec un joueur qui laisse filer le temps", async (t) => {
  for (const method of ["free", "draft"]) {
    const lobby = lobbyFor(t, { speed: 200 }), a = new Player(lobby, "Ana"), b = new Player(lobby, "Bob");
    await open(lobby, [a, b], "classic");
    a.send({ type: "start", mapName: "map1", method });
    await until(() => a.setup && b.setup, "composition");
    assert.strictEqual(a.setup.method, method);
    await until(() => a.startersRequest && b.startersRequest, "titulaires");
    assert.strictEqual(a.startersRequest.decks.A.length, 5);
    a.send({ type: "starters", starters: ["pirate", "pirate", "pirate"] });       /* refusé */
    a.send({ type: "starters", starters: a.startersRequest.decks.A.slice(2, 5) });
    await until(() => a.state && a.state.phase === "playing", "placement automatique");
    assert.deepStrictEqual(lobby.errors, []);
  }
});

test("équipes en ligne : un seul champion par classe, jamais deux fois le même", async (t) => {
  const lobby = lobbyFor(t, { speed: 20 }), sound = (deck) => JSON.parse(vm.runInContext("JSON.stringify(teamRolesUnique(" + JSON.stringify(deck) + "))", engine.context));
  let engine;
  for (let i = 0; i < 8; i += 1) {
    const a = new Player(lobby, "Ana"), b = new Player(lobby, "Bob");
    await open(lobby, [a, b], "classic", { version: "v0.1" });
    a.send({ type: "start", mapName: "map1", method: "random" });
    await until(() => a.versus, "versus");
    engine = engineOf(lobby, a);
    ["A", "B"].forEach((p) => { assert.strictEqual(a.versus.decks[p].length, 5); assert.ok(sound(a.versus.decks[p]), a.versus.decks[p].join()); });
    a.send({ type: "leave" }); b.send({ type: "leave" });
  }
  /* composition libre : un deck trafiqué est nettoyé, puis complété */
  const c = new Player(lobby, "Cid"), d = new Player(lobby, "Dan");
  await open(lobby, [c, d], "classic", { version: "v0.1" });
  c.send({ type: "start", mapName: "map1", method: "free" });
  await until(() => c.setup && d.setup, "composition");
  c.send({ type: "deck", deck: ["jay", "jay", "jay", "jay", "jay"] });
  await until(() => c.startersRequest, "titulaires");
  engine = engineOf(lobby, c);
  assert.strictEqual(c.startersRequest.decks.A.length, 5);
  assert.ok(sound(c.startersRequest.decks.A), c.startersRequest.decks.A.join());
  assert.deepStrictEqual(lobby.errors, []);
});

test("versus : la partie attend que chacun soit prêt, sinon elle part seule", async (t) => {
  const lobby = lobbyFor(t, { speed: 20 }), a = new Player(lobby, "Ana"), b = new Player(lobby, "Bob");
  await open(lobby, [a, b], "classic");
  a.send({ type: "start", mapName: "map1", method: "random" });
  await until(() => a.versus && b.versus, "versus");
  assert.deepStrictEqual(a.versus.ready, []);
  assert.strictEqual(a.versus.starters.A.length, 3);
  assert.ok(a.versus.starters.B.every((id) => a.versus.decks.B.includes(id)));
  a.send({ type: "ready" });
  await until(() => b.versus.ready.join() === "A", "A prête");
  assert.ok(!a.state, "B n'est pas prête : la partie n'a pas commencé");
  b.cut(); b.back();
  await until(() => b.versus.ready.join() === "A" && b.log[b.log.length - 1] === "versus", "reprise du versus");
  const t0 = Date.now();
  b.send({ type: "ready" });
  await until(() => a.state && b.state, "départ");
  assert.ok(Date.now() - t0 < 400, "le départ suit le dernier « Prêt »");
  assert.strictEqual(a.state.phase, "placement");

  /* personne n'appuie : départ automatique */
  const c = new Player(lobby, "Cid"), d = new Player(lobby, "Dan");
  await open(lobby, [c, d], "rampage");
  c.send({ type: "start", mapName: "", method: "random" });
  await until(() => c.versus && d.versus, "second versus");
  await until(() => c.state && d.state, "départ automatique", 6000);
  assert.deepStrictEqual(lobby.errors, []);
});

test("contre l'ordinateur, le joueur pose lui-même ses champions, même une fois l'ordinateur placé", async (t) => {
  for (const [mode, map] of [["rampage", "map1"], ["classic", "map1"], ["quad", "map4"]]) {
    const lobby = lobbyFor(t, { speed: 5 }), a = new Player(lobby, "Ana");
    await open(lobby, [a], mode, { version: "v0.1" });
    a.send({ type: "bots", on: true });
    a.send({ type: "start", mapName: map, method: "random", bots: true });
    await until(() => a.versus, "versus");
    a.send({ type: "ready" });
    const bots = () => a.room.bots, queue = () => a.state.placingQueue.A.length;
    const cell = () => look(lobby, a, `(function () { for (var y = 0; y < GAME.map.rows; y++) for (var x = 0; x < GAME.map.cols; x++) if (inSpawnZone("A", x, y) && cellPlaceable(x, y)) return [x, y]; })()`);
    const put = () => { const c = cell(); a.act({ kind: "cell", x: c[0], y: c[1] }); return c; };
    await until(() => a.state, "premier état");
    if (mode === "classic") {
      await until(() => a.state.objectivePos.B, "objectif de l'ordinateur");
      const c = put();
      await until(() => a.state.placingStage === "champion", "objectif du joueur");
      assert.deepStrictEqual([a.state.objectivePos.A.x, a.state.objectivePos.A.y], c);
    }
    await until(() => bots().every((p) => a.state.placement[p]), "placement de l'ordinateur");
    assert.strictEqual(a.state.phase, "placement");
    for (let left = queue(); left > 0; left -= 1) {
      const c = put();
      await until(() => a.state.tokens.some((k) => k.player === "A" && k.x === c[0] && k.y === c[1]), mode + " : champion posé où le joueur a cliqué", 1500);
    }
    await until(() => a.state.phase === "playing", "début de la partie");
    assert.deepStrictEqual(lobby.errors, []);
  }
});

test("la triche est refusée", async (t) => {
  const lobby = lobbyFor(t, { speed: 1 }), a = new Player(lobby, "Ana"), b = new Player(lobby, "Bob");
  await open(lobby, [a, b], "rampage");
  b.send({ type: "start", mapName: "", method: "random" });
  assert.strictEqual(lobby.rooms.get(a.code).engine, null, "seul le meneur lance");
  a.send({ type: "start", mapName: "", method: "random" });
  await place(lobby, [a, b]);
  await wait(20);
  const me = a.state.turn === "A" ? a : b, other = me === a ? b : a;
  const pure = () => { const s = engineOf(lobby, a).peek(); delete s.log; return s; };
  const before = pure(), theirs = other.state.tokens.find((k) => k.player === me.team), own = other.state.tokens.find((k) => k.player === other.team);
  const evil = [
    { kind: "end" }, { kind: "call", fn: "changeHP", args: [theirs.id, -99] }, { kind: "ability", id: own.id }, { kind: "token", id: own.id },
    { kind: "cell", x: 3, y: 3 }, { kind: "cell", x: "constructor", y: 1e9 }, { kind: "attack", x: theirs.x, y: theirs.y }, { kind: "swap", id: own.id, idx: 0 },
    { kind: "field", idx: 0 }, { kind: "cancel" }, { kind: "__proto__" }, null, 4
  ];
  evil.forEach((action) => other.send({ type: "action", action, team: me.team }));
  other.send({ type: "state", state: { winner: other.team } });
  other.send({ type: "answer", id: "q1", value: { a: 1 } });
  /* celui qui joue ne peut ni frapper hors de portée ni jouer pour l'autre */
  me.act({ kind: "attack", x: own.x, y: own.y });
  me.act({ kind: "ability", id: own.id });
  await wait(60);
  assert.deepStrictEqual(pure(), before);
  assert.deepStrictEqual(lobby.errors, []);
  const intrus = new Player(lobby, "Zed");
  intrus.send({ type: "join", code: a.code });
  assert.match(intrus.error, /déjà commencé/);
  intrus.send({ type: "resume", code: a.code, token: "x" });
  assert.ok(intrus.sessionLost);
});

test("coupure : la place est gardée, la partie reprend au même point", async (t) => {
  const lobby = lobbyFor(t, { speed: 5, gameGrace: 60000 }), a = new Player(lobby, "Ana"), b = new Player(lobby, "Bob");
  await open(lobby, [a, b], "classic");
  a.send({ type: "start", mapName: "", method: "random" });
  await until(() => b.state, "partie");
  b.cut();
  await until(() => a.room.players.find((p) => p.team === "B").status === "off", "signalé absent");
  b.state = null;
  b.back();
  await until(() => b.state, "état rendu");
  await place(lobby, [a, b]);
  a.cut();
  await wait(50);
  a.back();
  await wait(30);
  assert.deepStrictEqual(a.state, b.state);
  assert.strictEqual(a.team, "A");
  await play(lobby, [a, b], { moves: 0, attacks: 0, abilities: 0, asks: 0, spawns: 0 });
  assert.deepStrictEqual(lobby.errors, []);
});

test("absence prolongée ou départ : l'ordinateur termine la partie, sans blocage", async (t) => {
  for (const how of ["cut", "leave"]) {
    const lobby = lobbyFor(t, { gameGrace: 40 }), a = new Player(lobby, "Ana"), b = new Player(lobby, "Bob");
    await open(lobby, [a, b], "rampage");
    a.send({ type: "start", mapName: "", method: "random" });
    await place(lobby, [a, b]);
    if (how === "cut") b.cut(); else b.send({ type: "leave" });
    await until(() => /away|left/.test(a.room.players.find((p) => p.team === "B").status), "relais");
    await play(lobby, [a], { moves: 0, attacks: 0, abilities: 0, asks: 0, spawns: 0 });
    assert.deepStrictEqual(lobby.errors, []);
  }
});

test("un joueur parti avant le combat : l'ordinateur prend bien son premier tour", async (t) => {
  await Promise.all(["A", "B"].map(async (gone) => {
    const lobby = lobbyFor(t, { gameGrace: 1 }), a = new Player(lobby, "Ana"), b = new Player(lobby, "Bob");
    await open(lobby, [a, b], "rampage");
    a.send({ type: "start", mapName: "", method: "random" });
    await until(() => a.versus && b.versus, "versus");
    const here = [a, b].find((p) => p.team !== gone), left = [a, b].find((p) => p.team === gone);
    left.cut();
    await until(() => engineOf(lobby, here).info().ai.includes(gone), "relais");
    await place(lobby, [here]);
    await play(lobby, [here], { moves: 0, attacks: 0, abilities: 0, asks: 0, spawns: 0 });
    assert.deepStrictEqual(lobby.errors, []);
  }));
});

test("l'ordinateur renonce aussitôt à une capacité refusée par la règle", async (t) => {
  const lobby = lobbyFor(t), a = new Player(lobby, "Ana"), b = new Player(lobby, "Bob");
  await open(lobby, [a, b], "rampage");
  a.send({ type: "start", mapName: "", method: "random" });
  await place(lobby, [a, b]);
  const run = (code) => vm.runInContext(code, engineOf(lobby, a).context);
  run(`state.tokens = []; state.turn = "A"; [["A", "se7en", 4, 4], ["A", "dicrum", 0, 0], ["B", "guard", 6, 4]].forEach(([player, charId, x, y]) =>
    state.tokens.push({ id: player + charId, player, charId, x, y, hp: 8, buffs: {}, cd: 0, poison: 0, stunned: 0 }));
    state.guardZones = [{ player: "B", x: 6, y: 4, turnsLeft: 3, ownerId: "Bguard" }];`);
  assert.equal(run('aiAbilityOptions(state, "A", tokenById("Ase7en")).length'), 0, "le dôme de GUARD protège du dé de SE7EN");
  const t0 = Date.now();
  await run('aiPerformAbility("Adicrum", { cell: [1, 1] })');
  assert.ok(Date.now() - t0 < 3000 && run("pendingAbility === null"), "aucune attente de sécurité");
});

test("changement : le remplaçant entre par la zone de départ, joueur comme ordinateur", (t) => {
  const { createEngine } = require("../server/engine");
  const game = createEngine({ mode: "classic", version: "v0.1", turnSeconds: 15, send() {} });
  t.after(() => game.dispose());
  const run = (code) => vm.runInContext(code, game.context);
  run('setActiveMap("map1"); 0;');
  const scene = (hp) => run(`state = Object.assign(defaultState(), { mode: "classic", phase: "playing", turn: "A" }); pendingSpawn = null;
    [["A", "koga", 7, 4, ${hp}], ["A", "braut", 6, 6, 11], ["B", "abyss", 8, 4, 12]].forEach(([player, charId, x, y, hp]) =>
      state.tokens.push({ id: player + charId, player, charId, x, y, hp, buffs: {}, cd: 0, poison: 0, stunned: 0 }));
    state.reserve.A = [{ charId: "xixz", hp: 12 }, { charId: "ad", hp: 9 }];`);
  const entered = () => JSON.parse(run('JSON.stringify(state.tokens.filter((t) => t.player === "A" && !["koga", "braut"].includes(t.charId)).map((t) => [t.x, t.y, inSpawnZone("A", t.x, t.y)]))'));
  scene(10);
  assert.equal(run('inSpawnZone("A", 7, 4)'), false, "le sortant est au milieu du plateau");
  run('swapChampion("A", "Akoga", 0); commitSpawnPlacement(7, 4);');
  assert.deepEqual(entered(), [], "la case du sortant est refusée");
  run('(([x, y]) => commitSpawnPlacement(x, y))(freeSpawnCells("A")[0]);');
  assert.ok(entered().length === 1 && entered()[0][2], "posé dans la zone de départ");
  scene(1);
  const swap = JSON.parse(run('JSON.stringify([aiPickSpawnCell("A", "Akoga"), aiChooseSwap("A")])'));
  assert.ok(run(`inSpawnZone("A", ${swap[0]})`), "case choisie par l'ordinateur");
  if (swap[1]) assert.ok(run(`inSpawnZone("A", ${swap[1].cell})`), "changement de l'ordinateur");
  scene(10);
  run('GAME.startZones.A.forEach(([x, y], i) => state.tokens.push({ id: "Z" + i, player: "B", charId: "jay", x, y, hp: 9, buffs: {}, cd: 0, poison: 0, stunned: 0 }));');
  assert.equal(run('swapStatus(tokenById("Akoga")).ready'), false, "zone pleine : changement impossible");
});

test("4 équipes avec des places tenues par l'ordinateur", async (t) => {
  const lobby = lobbyFor(t), a = new Player(lobby, "Ana"), b = new Player(lobby, "Bob");
  await open(lobby, [a, b], "quad");
  a.send({ type: "start", mapName: "", method: "random" });
  assert.match(a.error, /place libre/);
  a.send({ type: "bots", on: true });
  assert.deepStrictEqual(a.room.bots, ["C", "D"]);
  /* « Bot 1 » à « Bot 10 » : numéros différents, les mêmes pour tous et jusqu'à la fin */
  const numbers = a.room.botNumbers, list = Object.values(numbers);
  assert.deepStrictEqual(Object.keys(numbers), ["C", "D"]);
  assert.ok(list[0] !== list[1] && list.every((n) => Number.isInteger(n) && n >= 1 && n <= 10));
  a.send({ type: "start", mapName: "", method: "random" });
  await place(lobby, [a, b]);
  await play(lobby, [a, b], { moves: 0, attacks: 0, abilities: 0, asks: 0, spawns: 0 }, 90000);
  assert.deepStrictEqual([a.room.botNumbers, b.room.botNumbers], [numbers, numbers]);
  assert.deepStrictEqual(lobby.errors, []);
});

test("salons : recherche, liste publique, codes et meneur", (t) => {
  const lobby = lobbyFor(t), P = Array.from({ length: 5 }, (_, i) => new Player(lobby, "J" + i));
  P[0].send({ type: "quick", mode: "classic" });
  assert.strictEqual(P[0].queue.found, 1);
  P[1].send({ type: "quick", mode: "classic" });
  assert.strictEqual(P[0].code, P[1].code);
  assert.strictEqual(P[0].setup.method, "free");
  P[2].send({ type: "create", mode: "rampage", open: true, profile: { name: "<b>Léa</b>", avatar: "x" } });
  P[3].send({ type: "rooms" });
  assert.deepStrictEqual(P[3].rooms.list.map((r) => r.code), [P[2].code]);
  P[3].send({ type: "join", code: " " + P[2].code.toLowerCase() });
  assert.strictEqual(P[3].team, "B");
  P[2].send({ type: "leave" });
  assert.strictEqual(P[3].room.leader, "B");
  P[4].send({ type: "join", code: "ZZZZZ" });
  assert.match(P[4].error, /aucun salon/);
});

test("V1 et V1.X sont verrouillées par le code", (t) => {
  const lobby = lobbyFor(t), enter = (name, more) => { const p = new Player(lobby, name); p.ws.version = "v0.1"; p.send(Object.assign({ profile: { name, avatar: "bleu" }, version: "v1x" }, more)); return p; };
  const version = (p) => lobby.rooms.get(p.code).version;
  assert.strictEqual(version(enter("Sans", { type: "create", mode: "classic" })), "v0.1");
  assert.strictEqual(version(enter("Faux", { type: "create", mode: "classic", versionCode: "0000" })), "v0.1");
  const ok = enter("Avec", { type: "create", mode: "classic", versionCode: "4322" });
  assert.strictEqual(version(ok), "v1x");
  assert.match(enter("Ami", { type: "join", code: ok.code }).error, /verrouillée/);
  const vm = require("node:vm"), { createEngine } = require("../server/engine");
  const game = createEngine({ mode: "classic", version: "v0.1", turnSeconds: 15, send() {} });
  t.after(() => game.dispose());
  const run = (code) => vm.runInContext(code, game.context);
  assert.strictEqual(run("GAME.characters.length"), 10);
  run('localStorage.setItem("luxeriaVersion", "v1x"); localStorage.removeItem("luxeriaVersionCode")');
  assert.strictEqual(run("getGameVersion()"), "v0.1");
  run('localStorage.setItem("luxeriaVersionCode", VERSION_CODE)');
  assert.strictEqual(run("getGameVersion()"), "v1x");
});

test("une carte envoyée par un navigateur est nettoyée", () => {
  const zone = [[0, 0], [1, 0], [2, 0], [3, 0]];
  const ok = { cols: 6, rows: 6, tiles: Array.from({ length: 6 }, () => [0, 1, "x", 0, 0]), name: "<img onerror=x>", edgesWalls: ["1,1-1,2", "<b>"], startZones: { A: zone, B: zone }, fireCells: [[1, 1], [99, 0], "a"] };
  const m = cleanMap(ok, "user-1");
  assert.ok(!/[<>]/.test(JSON.stringify(m)));
  assert.deepStrictEqual(m.fireCells, [[1, 1]]);
  assert.strictEqual(cleanMap({ cols: 999, rows: 5, tiles: [] }, "x"), null);
});

test("fichiers : pages à empreintes, compression, revalidation et dossiers privés", async (t) => {
  const http = require("node:http"), { serveStatic } = require("../server/static");
  const srv = http.createServer(serveStatic).listen(0);
  t.after(() => srv.close());
  await new Promise((r) => srv.once("listening", r));
  const get = (path, headers = {}) => new Promise((ok) => http.get({ port: srv.address().port, path, headers }, (res) => { const b = []; res.on("data", (d) => b.push(d)); res.on("end", () => ok({ code: res.statusCode, h: res.headers, body: Buffer.concat(b) })); }));
  const home = await get("/"), html = home.body.toString();
  assert.strictEqual(home.h["cache-control"], "no-cache");
  const app = html.match(/src="(app\.js\?v=[^"]+)"/)[1];
  const js = await get("/" + app, { "accept-encoding": "br" });
  assert.match(js.h["cache-control"], /immutable/);
  assert.strictEqual(js.h["content-encoding"], "br");
  assert.ok(js.body.length < 120000);
  assert.doesNotMatch((await get("/app.js?v=ancien")).h["cache-control"], /immutable/);
  assert.strictEqual((await get("/app.js", { "if-none-match": js.h.etag })).code, 304);
  /* décors 3D : compressés à l'envoi, identiques à l'arrivée, avec ou sans compression */
  const zlib = require("node:zlib"), monde = require("node:fs").readFileSync(require("node:path").join(__dirname, "../mondes/sanctuaire.glb"));
  const br = await get("/mondes/sanctuaire.glb?v=1", { "accept-encoding": "br" }), brut = await get("/mondes/sanctuaire.glb?v=1");
  assert.strictEqual(br.h["content-encoding"], "br");
  assert.ok(br.body.length < monde.length * 0.7, "un décor voyage compressé");
  assert.ok(zlib.brotliDecompressSync(br.body).equals(monde) && brut.body.equals(monde) && !brut.h["content-encoding"]);
  for (const p of ["/server/rooms.js", "/server.js", "/tests/online.test.js", "/.git/config", "/%2e%2e/etc/passwd", "/package.json", "/CLAUDE.md", "/%00", "/%"]) assert.ok((await get(p)).code >= 400, p);
});

test("une revanche demandée n'attend pas un joueur parti, et une adresse ne remplit pas les salons", async (t) => {
  const lobby = lobbyFor(t, { gameGrace: 60 });
  for (const how of ["cut", "leave"]) {
    const a = new Player(lobby, "Ana"), b = new Player(lobby, "Bob");
    await open(lobby, [a, b], "rampage");
    a.send({ type: "start", mapName: "", method: "random" });
    await place(lobby, [a, b]);
    vm.runInContext('state.winner = "A"; lanBroadcast();', engineOf(lobby, a).context);
    a.send({ type: "rematch" });
    assert.ok(!a.state || lobby.rooms.get(a.code).seats.B, "tant qu'il est là, on attend sa réponse");
    if (how === "cut") b.cut(); else b.send({ type: "leave" });
    await until(() => engineOf(lobby, a).info().phase !== "game", "revanche contre un bot");
    assert.deepStrictEqual(lobby.rooms.get(a.code).bots, ["B"]);
  }
  const small = lobbyFor(t, { maxRoomsPerIp: 2 });
  const made = Array.from({ length: 3 }, (_, i) => { const p = new Player(small, "P" + i); p.ws.ip = "1.2.3.4"; p.send({ type: "create", mode: "rampage", profile: { name: p.name } }); return p; });
  assert.deepStrictEqual(made.map((p) => !!p.code), [true, true, false]);
  assert.match(made[2].error, /votre connexion/);
  const other = new Player(small, "Autre"); other.ws.ip = "5.6.7.8";
  other.send({ type: "create", mode: "rampage", profile: { name: "Autre" } });
  assert.ok(other.code, "les autres joueurs ne sont pas gênés");
  /* une carte aux départs bouchés est écartée par le serveur */
  const c = new Player(small, "Cléo"), zone = (x) => [3, 4, 5, 6].map((y) => [x, y]);
  c.send({ type: "create", mode: "rampage", profile: { name: "Cléo" } });
  c.send({ type: "start", bots: ["B"], method: "random", mapName: "user-bouche", map: { cols: 15, rows: 10, tiles: Array.from({ length: 10 }, () => Array(15).fill(0)), startZones: { A: zone(0), B: zone(14) }, voidCells: zone(14) } });
  await until(() => c.setup, "composition");
  assert.notStrictEqual(c.setup.mapName, "user-bouche");
});

/* ---------- mauvais réseau ---------- */

/* Messages en retard mais dans l'ordre, perdus à la coupure : comme un téléphone dans un tunnel. */
class Shaky extends Player {
  open() {
    super.open();
    const ws = this.ws, deliver = ws.send;
    this.lines = { in: [], out: [] };
    ws.send = (raw) => this.later(ws, "in", () => deliver(raw));
  }
  later(ws, way, fn) {
    const line = this.lines[way];
    line.push(fn);
    setTimeout(() => { const job = line.shift(); if (this.ws === ws && ws.readyState === 1) job(); }, Math.random() * 12);
  }
  send(msg) { const ws = this.ws, raw = JSON.stringify(msg); this.later(ws, "out", () => this.lobby.onMessage(ws, JSON.parse(raw))); }
  receive(msg) { super.receive(msg); if (msg.type === "state") { this.states = (this.states || 0) + 1; sound(msg.state); } }
}
/* Ce qui doit rester vrai dans chaque état reçu, quoi qu'envoient les joueurs. */
function sound(s) {
  const seen = new Set(), rows = s.mode === "quad" ? 15 : 10;
  for (const t of s.tokens) {
    if (t.dead) continue;
    assert.ok(Number.isInteger(t.x) && Number.isInteger(t.y) && t.x >= 0 && t.y >= 0 && t.x < 15 && t.y < rows, "pion hors du plateau : " + JSON.stringify([t.id, t.x, t.y]));
    assert.ok(Number.isFinite(t.hp) && t.hp > 0 && t.hp < 40, "PV impossibles : " + t.id + " " + t.hp);
    assert.ok(!seen.has(t.x + "," + t.y), "deux pions sur la même case : " + t.id);
    seen.add(t.x + "," + t.y);
  }
}
const junk = (s, p) => pick([
  { kind: "end" }, { kind: "cell", x: pick([-1, 3, 7.5, 99, "4", null]), y: pick([0, 5, 1e9]) }, { kind: "attack", x: Math.floor(Math.random() * 15), y: Math.floor(Math.random() * 10) },
  { kind: "token", id: pick(s.tokens.concat({ id: "__proto__" })).id }, { kind: "ability", id: pick(s.tokens.concat({ id: {} })).id }, { kind: "swap", id: pick(s.tokens.concat({ id: 0 })).id, idx: pick([0, 1, -1, 2.5, "0"]) },
  { kind: "field", idx: pick([0, 1, 7]) }, { kind: "cancel" }, { kind: "constructor" }, {}, { kind: "cell", x: Math.floor(Math.random() * 15), y: Math.floor(Math.random() * 10) }
]);

test("tempête : retards, coupures et rafales de demandes, sans blocage ni état impossible", async (t) => {
  const size = Number(process.env.LUX_STORM) || 6, lobby = lobbyFor(t, { gameGrace: 350, maxRooms: 500 });
  const total = { cuts: 0, relays: 0, states: 0, rounds: 0 };
  await Promise.all(Array.from({ length: size }, async (_, g) => {
    const mode = ["classic", "rampage", "quad"][g % 3], count = mode === "quad" ? 4 : 2;
    const players = Array.from({ length: count }, (_, i) => new Shaky(lobby, "T" + g + i));
    players[0].send({ type: "create", mode, version: "v0.1", profile: { name: "T" + g } });
    await until(() => players[0].code, "salon");
    players.slice(1).forEach((p) => p.send({ type: "join", code: players[0].code }));
    await until(() => players.every((p) => p.room && p.room.players.length === count), "salon plein");
    players[0].send({ type: "start", mapName: "", method: "random" });
    await until(() => players.every((p) => p.versus), "versus");
    players.forEach((p) => p.send({ type: "ready" }));
    const t0 = Date.now();
    const winner = () => { const r = lobby.rooms.get(players[0].code); return r && r.engine && r.engine.info().winner; };
    while (!winner()) {
      if (Date.now() - t0 > 90000) throw new Error("partie " + g + " bloquée : " + JSON.stringify(lobby.rooms.get(players[0].code).engine.info()));
      for (const p of players) {
        if (p.ws.readyState !== 1) { if (Date.now() > p.backAt) p.back(); continue; }
        if (Math.random() < 0.004) { p.cut(); total.cuts++; const d = Math.random() * 700; if (d > 350) total.relays++; p.backAt = Date.now() + d; continue; }
        if (!p.state) continue;
        if (Math.random() < 0.3) p.act(junk(p.state, p));
        if (p.ask) p.send({ type: "answer", id: p.ask.id, value: pick([null, "x", ...((p.ask.desc.opts || {}).options || []).map((o) => o.value)]) });
        /* coup sensé, calculé sur un état qui peut déjà être dépassé */
        const s = p.state, mine = s.tokens.filter((k) => k.player === p.team && !k.dead), foes = s.tokens.filter((k) => k.player !== p.team && !k.dead);
        if (s.phase === "placement" || (p.last.spawn && p.last.spawn.player === p.team)) { p.act({ kind: "cell", x: Math.floor(Math.random() * 15), y: Math.floor(Math.random() * (mode === "quad" ? 15 : 10)) }); continue; }
        if (s.turn !== p.team || !mine.length || !foes.length) continue;
        const k = pick(mine), f = pick(foes);
        p.act({ kind: "token", id: k.id });
        p.act({ kind: "cell", x: k.x + Math.sign(f.x - k.x) * (Math.random() < 0.5), y: k.y + Math.sign(f.y - k.y) * (Math.random() < 0.7) });
        p.act({ kind: "attack", x: f.x, y: f.y });
        if (Math.random() < 0.1) p.act({ kind: "end" });
      }
      await wait(6);
    }
    /* tout le monde revient et voit la même fin */
    players.forEach((p) => { if (p.ws.readyState !== 1) p.back(); });
    const end = lobby.rooms.get(players[0].code).engine.peek();
    await until(() => players.every((p) => p.state && p.state.winner === end.winner), "fin vue par tous");
    await wait(40);
    for (const p of players) { assert.deepStrictEqual(p.state.tokens, end.tokens); total.states += p.states; }
    total.rounds += end.turnCount;
    players.forEach((p) => p.send({ type: "leave" }));
    await until(() => !lobby.rooms.has(players[0].code), "salon refermé");
  }));
  assert.equal(lobby.rooms.size, 0);
  assert.deepStrictEqual(lobby.errors, []);
  t.diagnostic(size + " parties, " + JSON.stringify(total));
});

test("coupure derrière un relais : départ annoncé vu aussitôt, silence vu ensuite, présent gardé", async (t) => {
  const { WebSocket, WebSocketServer } = require("ws"), net = require("node:net"), { watch } = require("../server/veille");
  const wss = new WebSocketServer({ port: 0 }), gone = new Set(), pipes = [];
  await new Promise((r) => wss.once("listening", r));
  wss.on("connection", (ws, req) => {
    const name = req.url.slice(1);
    ws.name = name; ws.heard = Date.now();
    ws.on("message", () => { ws.heard = Date.now(); });
    ws.on("close", () => gone.add(name));
  });
  const watcher = watch(wss, (ws) => gone.add(ws.name), { beat: 20, ask: 60, silence: 500 });
  /* le relais transmet tout mais ne raccroche jamais avec le serveur */
  const relay = net.createServer({ allowHalfOpen: true }, (c) => {
    const u = net.connect({ port: wss.address().port, allowHalfOpen: true });
    c.on("data", (d) => u.write(d)); u.on("data", (d) => c.write(d));
    for (const s of [c, u]) { s.on("error", () => {}); pipes.push(s); }
  });
  await new Promise((r) => relay.listen(0, r));
  t.after(() => { watcher.stop(); pipes.forEach((s) => s.destroy()); relay.close(); wss.close(); });
  const join = (name, answers) => new Promise((ok) => {
    const s = new WebSocket("ws://127.0.0.1:" + relay.address().port + "/" + name);
    s.on("error", () => {}); s.on("open", () => ok(s));
    s.on("message", (d) => { if (answers && JSON.parse(d).type === "alive") s.send('{"type":"ping"}'); });
  });
  await join("present", true); await join("muet", false);
  (await join("parti", true)).close();
  await until(() => gone.has("parti"), "le départ annoncé", 400);
  assert.ok(!gone.has("muet"), "un silence court n'est pas une coupure");
  await until(() => gone.has("muet"), "le silence", 3000);
  await wait(700);
  assert.ok(!gone.has("present"), "celui qui répond reste connecté, même sans rien faire");
  const app = require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "app.js"), "utf8");
  assert.match(app, /case "alive": onlinePulse\(\)/);
  assert.match(app, /addEventListener\("pagehide", \(\) => onlineSend\(\{ type: "bye" \}\)\)/);
});

test("page fermée ou rechargée : les autres le voient tout de suite, et le meneur qui revient retrouve la main", async (t) => {
  const lobby = lobbyFor(t), a = new Player(lobby, "Ana"), b = new Player(lobby, "Bob");
  await open(lobby, [a, b], "rampage");
  const status = (p, team) => p.room.players.find((x) => x.team === team).status;
  a.send({ type: "bye" });
  assert.strictEqual(status(b, "A"), "off");
  assert.strictEqual(b.room.leader, "B", "un salon n'attend pas un absent");
  a.back();
  assert.strictEqual(status(b, "A"), "on");
  assert.strictEqual(b.room.leader, "A");
});
