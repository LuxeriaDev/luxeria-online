/*
 * Arbitre d'une partie en ligne.
 *
 * Ce fichier s'exécute dans le même contexte que data.js, maps.js et app.js,
 * chargés par engine.js. Il n'ajoute aucune règle : il décide seulement QUI peut
 * agir et QUAND, puis appelle les fonctions du moteur. Les joueurs reçoivent des
 * états complets, jamais l'inverse : rien de ce qu'envoie un navigateur n'est cru.
 *
 * HOST (fourni par engine.js) : send(équipe | null, message), now(), settings.
 */
/* global HOST, GAME, TEAMS, state:writable */

/* ---------- le moteur sans page ---------- */

lanMode = true; lanRole = "host"; onlineMode = true;
lanApplying = true;          /* toutes les fonctions relayées s'exécutent ici */

function renderBoard() {
  if (state.winner && typeof finalizeGameStats === "function") finalizeGameStats();
  lanBroadcast();
}
function save() { lanBroadcast(); }
function pushUndo() {}
function renderDecks() {}
function renderBuild() {}
function renderMapGallery() {}
function renderHomeStats() {}
function updateHeartbeat() {}
function showHome() {}
function hideHome() {}
function startTurnTimer() {}
function showAbilityBanner() {}
function openCharDialog() {}
window.openCharDialog = openCharDialog;
window.alert = function (text) {
  if (lanAskTarget && !aiRunning) HOST.send(lanAskTarget, { type: "notice", text: String(text) });
};

var LuxHost = (function () {
  var S = HOST.settings;
  var SETUP_S = { draft: 30, free: 120, starters: 45, versus: 20 };
  var PLACE_S = 75, CHOICE_S = 25, AWAY_BUDGET_MS = 45000;

  var humans = [], bots = [], away = {}, awayLeft = {}, ack = {}, queue = [];
  var method = "random", mapName = "map1", customMap = null;
  var phase = "idle", deadline = 0, waitingFor = {}, starters = {}, ready = {}, asks = {}, askSeq = 0;
  var clock = null, lastTick = HOST.now(), dirty = false, scheduled = false, over = false, placeAt0 = {};

  /* ---------- diffusion : un seul état par lot de changements ---------- */

  function flush() {
    scheduled = false;
    if (!dirty || phase !== "game") return;
    dirty = false;
    HOST.send(null, stateMessage(lanAnims.splice(0)));
  }
  function stateMessage(anims) {
    var log = state.log, snap;
    state.log = log.slice(-40);
    try { snap = JSON.parse(JSON.stringify(state)); } finally { state.log = log; }
    snap.mapName = GAME.activeMap;
    return {
      type: "state", state: snap, sel: selectedTokenId, pend: pendingAbility, spawn: pendingSpawn,
      choice: pendingReplaceChoice ? pendingReplaceChoice.player : pendingDeathTile ? pendingDeathTile.player : null, grave: pendingDeathTile || undefined,
      ack: Object.assign({}, ack), clock: clockInfo(), anims: anims && anims.length ? anims : undefined,
      stats: state.winner ? loadGameStats().lastGame : undefined
    };
  }
  window.lanBroadcast = function () {
    dirty = true;
    if (!scheduled) { scheduled = true; setTimeout(flush, 0); }
  };

  function clockInfo() {
    if (!clock) return null;
    return { team: clock.team, kind: clock.kind, left: Math.max(0, Math.round(clock.left)), total: clock.total, hold: !!clock.hold, open: clock.open > 0 };
  }

  /* ---------- questions posées à un joueur ---------- */

  window.relayAskLocal = function (desc, team) {
    var to = team || lanAskTarget || state.turn;
    return new Promise(function (resolve) {
      if (isAiTeam(to) || humans.indexOf(to) < 0) { resolve(desc.opts && desc.opts.auto !== undefined ? desc.opts.auto : null); return; }
      var id = "q" + (++askSeq);
      asks[id] = { team: to, desc: desc, resolve: resolve, auto: desc.opts ? desc.opts.auto : undefined };
      HOST.send(to, { type: "ask", id: id, desc: desc });
    });
  };
  window.askChoicePrompt = function (o) {
    if (aiRunning && aiAutoChoice !== undefined && aiAutoChoice !== null) {
      var v = aiAutoChoice; aiAutoChoice = undefined;
      return Promise.resolve(v);
    }
    return relayAskLocal({
      kind: "choice",
      opts: {
        title: o.title, text: o.text, hint: o.hint, icon: o.icon, cancel: o.cancel, must: o.must, auto: o.auto, later: o.later,
        options: (o.options || []).map(function (x) { return { label: x.label, value: x.value, note: x.note, face: x.face, team: x.team, tile: x.tile, main: x.main, danger: x.danger }; })
      }
    }, o.team);
  };
  function answer(id, value) {
    var q = asks[id];
    if (!q) return;
    delete asks[id];
    HOST.send(q.team, { type: "ask-done", id: id });
    q.resolve(value);
  }
  /* Seule une valeur réellement proposée est acceptée. */
  function legalAnswer(q, value) {
    if (value === null || value === undefined) return null;
    var list = q.desc.kind === "calix" ? q.desc.avail : (q.desc.opts.options || []).map(function (o) { return o.value; });
    return list.indexOf(value) >= 0 ? value : null;
  }
  function dropAsks(team) {
    Object.keys(asks).forEach(function (id) { if (!team || asks[id].team === team) answer(id, asks[id].auto === undefined ? null : asks[id].auto); });
  }

  /* ---------- mise en place ---------- */

  function snapshotDecks() { return teamMap(function (p) { return (state.decks[p] || []).slice(); }); }
  function setupMessage() {
    return {
      type: "setup", mapName: mapName, map: customMap, mode: S.mode, method: method, version: S.version,
      teams: humans.concat(bots).sort(), aiTeams: aiTeams.slice()
    };
  }
  function secondsLeft() { return Math.max(0, Math.ceil((deadline - HOST.now()) / 1000)); }
  function draftMessage(done) { return { type: "draft-state", decks: snapshotDecks(), turn: done ? null : buildMode.player, done: !!done, left: secondsLeft() }; }
  function waitList() { return humans.filter(function (p) { return waitingFor[p] && !isAiTeam(p); }); }
  function progress() { HOST.send(null, { type: "setup-wait", phase: phase, teams: waitList(), left: secondsLeft() }); }

  function start(cfg) {
    humans = cfg.humans.slice(); bots = cfg.bots.slice();
    humans.forEach(function (p) { awayLeft[p] = AWAY_BUDGET_MS; ack[p] = ack[p] || 0; });
    method = ["draft", "free", "random"].indexOf(cfg.method) >= 0 ? cfg.method : "random";
    customMap = cfg.map || null;
    mapName = cfg.mapName;
    if (customMap) GAME.maps[mapName] = customMap;
    var ids = mapIdsForMode(S.mode);
    if (ids.indexOf(mapName) < 0) { customMap = null; mapName = ids[Math.floor(Math.random() * ids.length)]; }
    setActiveMap(mapName);
    dropAsks();
    state = defaultState();
    state.mode = S.mode;
    state.decks = teamMap([]); state.starters = teamMap([]);
    pendingAbility = pendingSpawn = pendingReplaceChoice = pendingDeathTile = null; replaceQueue = [];
    selectedTokenId = null; reachable = []; attackCells = []; busy = false; aiRunning = false;
    queue = []; clock = null; over = false; lanAnims.length = 0; starters = {}; placeAt0 = {};
    setAiTeams(bots.concat(humans.filter(function (p) { return away[p] === "ai"; })));
    onlineSetupPhase = true;
    HOST.send(null, setupMessage());
    if (method === "draft") {
      phase = "draft";
      buildMode = { player: "A", draft: true, pickCount: 1 };
      if (isAiTeam("A")) { randomPick("A"); }
      draftNext();
    } else if (method === "free") {
      phase = "free";
      buildMode = null;
      deadline = HOST.now() + SETUP_S.free * 1000;
      waitingFor = {};
      humans.forEach(function (p) { waitingFor[p] = true; });
      activeTeams().forEach(function (p) { if (isAiTeam(p)) fillDeck(p, []); });
      progress();
      freeCheck();
    } else {
      activeTeams().forEach(function (p) { fillDeck(p, []); });
      activeTeams().forEach(function (p) { state.starters[p] = noReserveMode() ? state.decks[p].slice() : randomStarters(state.decks[p]); });
      present();
    }
  }

  function roster() { return GAME.characters.map(function (c) { return c.id; }); }
  function randomPick(p) {
    var pool = roster().filter(function (id) { return draftCanPick(p, id); });
    if (pool.length) state.decks[p].push(pool[Math.floor(Math.random() * pool.length)]);
  }
  /* Complète une équipe sans dépasser une classe par équipe. */
  function fillDeck(p, wanted) {
    state.decks[p] = [];
    (Array.isArray(wanted) ? wanted : []).forEach(function (id) {
      if (typeof id === "string" && state.decks[p].length < teamSizeTarget() && draftCanPick(p, id)) state.decks[p].push(id);
    });
    for (var i = 0; i < 12 && state.decks[p].length < teamSizeTarget(); i++) randomPick(p);
  }

  function draftNext() {
    for (var guard = 0; guard < 40; guard++) {
      var next = nextDraftPlayer();
      if (!next) break;
      buildMode.player = next;
      if (!isAiTeam(next)) break;
      randomPick(next);
    }
    if (activeTeams().every(teamComplete)) {
      HOST.send(null, draftMessage(true));
      buildMode = null;
      return askStarters();
    }
    deadline = HOST.now() + SETUP_S.draft * 1000;
    HOST.send(null, draftMessage(false));
  }

  function freeCheck() {
    if (waitList().length) return;
    askStarters();
  }

  function askStarters() {
    if (noReserveMode()) {
      state.starters = teamMap(function (p) { return (state.decks[p] || []).slice(); });
      return present();
    }
    phase = "starters";
    deadline = HOST.now() + SETUP_S.starters * 1000;
    starters = {}; waitingFor = {};
    humans.forEach(function (p) { waitingFor[p] = true; });
    HOST.send(null, { type: "starters-request", decks: snapshotDecks(), left: secondsLeft() });
    startersCheck();
  }
  function startersCheck() {
    if (waitList().length) return;
    state.starters = teamMap(function (p) {
      return starters[p] || (state.decks[p] && state.decks[p].length ? randomStarters(state.decks[p]) : []);
    });
    present();
  }
  function legalStarters(p, list) {
    if (!Array.isArray(list) || list.length !== 3) return null;
    var ok = list.filter(function (id, i) { return state.decks[p].indexOf(id) >= 0 && list.indexOf(id) === i; });
    return ok.length === 3 ? ok : null;
  }

  /* Écran de versus : départ quand tous les joueurs présents sont prêts, ou à la fin du délai. */
  function versusMessage() {
    return {
      type: "versus", mapName: mapName, decks: snapshotDecks(), starters: teamMap(function (p) { return (state.starters[p] || []).slice(); }),
      ready: activeTeams().filter(function (p) { return ready[p] || isAiTeam(p); }), left: secondsLeft()
    };
  }
  function present() {
    phase = "versus";
    buildMode = null;
    ready = {};
    deadline = HOST.now() + SETUP_S.versus * 1000;
    HOST.send(null, versusMessage());
    versusCheck();
  }
  function versusCheck() {
    if (activeTeams().every(function (p) { return ready[p] || isAiTeam(p); })) launch();
  }

  function launch() {
    phase = "game";
    onlineSetupPhase = false;
    buildMode = null;
    HOST.send(null, { type: "start", mapName: mapName, map: customMap });
    startGame();
    humans.forEach(function (p) { placeAt0[p] = HOST.now(); });
    lanBroadcast();
  }

  /* ---------- placement et choix hors tour ---------- */

  /* Plusieurs équipes se placent en même temps : l'ordinateur et les absents
     avancent d'un pion à la fois, avec la fonction de pose du jeu. */
  function autoPlace(p) {
    if (state.phase !== "placement" || state.placement[p]) return false;
    if (state.placingStage === "objective" && state.objectivePos[p]) return false;
    state.placingPlayer = p;
    var cell = aiChoosePlacementCell();
    if (!cell) return false;
    lanAskTarget = p;
    try { placeAt(cell[0], cell[1]); } finally { lanAskTarget = null; }
    return true;
  }
  window.aiMaybeSchedulePlacement = function () {};
  window.aiOnGameStart = function () { aiRunning = false; };

  function resolveSpawn() {
    var ps = pendingSpawn, cell = ps && aiPickSpawnCell(ps.player);
    if (cell) commitSpawnPlacement(cell[0], cell[1]);
    else { pendingSpawn = null; endReplacement(); }
  }

  /* ---------- horloge : la seule de la partie ---------- */

  function clockFor() {
    if (state.winner) return null;
    if (state.phase === "placement") {
      var left = humans.filter(function (p) { return !isAiTeam(p) && !state.placement[p] && !(state.placingStage === "objective" && state.objectivePos[p]); });
      return left.length ? { key: "place" + left.join() + state.placingStage, team: null, kind: "placement", total: PLACE_S * 1000 } : null;
    }
    if (state.phase !== "playing") return null;
    if (pendingReplaceChoice || pendingDeathTile) {
      var who = (pendingReplaceChoice || pendingDeathTile).player;
      return isAiTeam(who) ? null : { key: "choice" + who + askSeq, team: who, kind: "choice", total: CHOICE_S * 1000 };
    }
    if (pendingSpawn && pendingSpawn.mode === "replace") return isAiTeam(pendingSpawn.player) ? null : { key: "spawn" + pendingSpawn.player + pendingSpawn.tokenId, team: pendingSpawn.player, kind: "choice", total: CHOICE_S * 1000 };
    if (isAiTeam(state.turn)) return null;
    return { key: "turn" + state.turnCount + state.turn, team: state.turn, kind: "turn", total: S.turnSeconds * 1000 };
  }

  var turnMemo = null;     /* temps restant d'un tour interrompu par un choix */
  function tick() {
    var now = HOST.now(), dt = Math.min(1000, now - lastTick);
    lastTick = now;
    if (phase === "idle") return;
    if (phase !== "game") { if (now >= deadline && deadline) setupTimeout(); return; }
    if (state.winner) { if (clock) { clock = null; lanBroadcast(); } return; }
    var anyone = humans.some(function (p) { return !away[p]; });
    if (!anyone) return;                                   /* personne : la partie attend */

    if (state.phase === "placement") {
      activeTeams().some(function (p) { return isAiTeam(p) && now - (autoPlace.at || 0) > 260 && autoPlace(p) && (autoPlace.at = now); });
    }
    /* L'ordinateur a la main mais personne ne l'a lancé (joueur parti avant le combat). */
    if (state.phase === "playing" && isAiTeam(state.turn) && !aiRunning) aiScheduleTurn();
    var want = clockFor(), changed = false;
    if (!want) { if (clock) { if (clock.kind === "turn") turnMemo = clock; clock = null; changed = true; } }
    else if (!clock || clock.key !== want.key) {
      if (clock && clock.kind === "turn") turnMemo = clock;
      clock = turnMemo && turnMemo.key === want.key ? turnMemo : Object.assign({ left: want.total }, want);
      /* Premier tour : le survol du plateau ne mange pas le temps du joueur. */
      if (clock.open === undefined) clock.open = clock.key === "turn1" + activeTeams()[0] ? OPENING_MS : 0;
      changed = true;
    }
    if (clock) {
      /* Une coupure brève ne coûte pas son tour au joueur : réserve limitée. */
      var out = clock.team && away[clock.team] === "off" && awayLeft[clock.team] > 0;
      if (out) awayLeft[clock.team] -= dt;
      var opens = clock.open > 0;
      if (opens) clock.open -= dt;
      if (!!clock.hold !== (!!out || opens)) { clock.hold = !!out || opens; changed = true; }
      if (!out && !opens && !busy) clock.left -= dt;
      if (clock.left <= 0) { expire(clock); clock = null; changed = true; }
    }
    if (changed) lanBroadcast();
    drain();
  }

  function expire(c) {
    if (c.kind === "placement") {
      humans.forEach(function (p) { for (var i = 0; i < 8 && autoPlace(p); i++) if (state.placingStage === "objective") break; });
    } else if (c.kind === "choice") {
      if (pendingSpawn && pendingSpawn.mode === "replace") resolveSpawn();
      else dropAsks(c.team);
    } else {
      HOST.send(c.team, { type: "notice", text: "Temps écoulé : votre tour se termine." });
      dropAsks(c.team);
      Promise.resolve().then(function () {
        if (state.winner || state.turn !== c.team || pendingReplaceChoice || pendingDeathTile) return;
        pendingSpawn = null; queue = [];
        endPlayerTurn();
      });
    }
  }
  function setupTimeout() {
    deadline = 0;
    if (phase === "draft") { randomPick(buildMode.player); draftNext(); }
    else if (phase === "free") { waitList().forEach(function (p) { fillDeck(p, state.decks[p]); waitingFor[p] = false; }); askStarters(); }
    else if (phase === "starters") { waitingFor = {}; startersCheck(); }
    else if (phase === "versus") launch();
  }

  /* ---------- actions des joueurs ---------- */

  function int(v, max) { return typeof v === "number" && v === Math.floor(v) && v >= 0 && v < max; }
  function mine(team, id) { var t = typeof id === "string" && tokenById(id); return t && !t.dead && t.player === team ? t : null; }

  /* Traduit l'intention d'un joueur en appel du moteur, ou null si illégale. */
  function intent(team, a) {
    var cols = GAME.map.cols, rows = GAME.map.rows, turn = state.phase === "playing" && state.turn === team;
    var owns = pendingSpawn && pendingSpawn.player === team;
    var frozen = pendingReplaceChoice || pendingDeathTile || (pendingSpawn && pendingSpawn.mode === "replace");
    switch (a.kind) {
      case "cell":
        if (!int(a.x, cols) || !int(a.y, rows)) return null;
        if (frozen ? !owns : !(turn || owns || (state.phase === "placement" && !state.placement[team]))) return null;
        return function () {
          /* Tous se placent en même temps : c'est à celui qui clique, même si l'ordinateur vient de poser. */
          if (state.phase === "placement") state.placingPlayer = team;
          cellClick(a.x, a.y);
        };
      case "attack":
        if (!turn || frozen || pendingAbility || !int(a.x, cols) || !int(a.y, rows) || !selectedTokenId || !canAttackAt(a.x, a.y)) return null;
        return function () { attackAt(a.x, a.y); };
      case "token":
        if (!turn || frozen || !tokenById(a.id)) return null;
        return function () { handleTokenClick(tokenById(a.id)); };
      case "ability":
        return turn && !frozen && mine(team, a.id) ? function () { useAbility(a.id); } : null;
      case "swap":
        return turn && !frozen && mine(team, a.id) && int(a.idx, state.reserve[team].length) && swapCooldown(team) <= 0
          ? function () { swapChampion(team, a.id, a.idx); } : null;
      case "field":
        return turn && !frozen && int(a.idx, state.reserve[team].length)
          ? function () { fieldFromReserve(team, state.reserve[team][a.idx]); } : null;
      case "cancel":
        if (pendingSpawn) return owns && pendingSpawn.mode !== "replace" ? function () { pendingSpawn = null; log("Placement annulé."); renderBoard(); } : null;
        return turn && pendingAbility ? function () { cancelPending(); } : null;
      case "end":
        return turn && !frozen ? function () { pendingSpawn = null; dropAsks(team); endPlayerTurn(); } : null;
    }
    return null;
  }

  function act(team, a) {
    if (phase !== "game" || !a || typeof a !== "object") return;
    if (isAiTeam(team)) return;
    queue.push({ team: team, a: a });
    if (queue.length > 12) queue.shift();
    drain();
  }
  /* Une action reçue pendant qu'un coup se joue patiente au lieu d'être perdue. */
  function drain() {
    var n = 0;
    while (queue.length && n++ < 12) {
      if (busy) return;
      var q = queue.shift(), run = !state.winner && !(isAiTeam(state.turn) && state.phase === "playing" && !humanReplacing()) && intent(q.team, q.a);
      if (typeof q.a.n === "number") ack[q.team] = q.a.n;
      if (run) {
        lanAskTarget = q.team;
        try { run(); } catch (e) { HOST.error(e); }
        lanAskTarget = null;
      }
      lanBroadcast();
    }
  }

  function message(team, msg) {
    if (msg.type === "action") return act(team, msg.action);
    if (msg.type === "answer") {
      var q = asks[msg.id];
      if (q && q.team === team) answer(msg.id, legalAnswer(q, msg.value));
      return;
    }
    if (msg.type === "draft-pick" && phase === "draft") {
      if (buildMode.player !== team || typeof msg.charId !== "string" || !draftCanPick(team, msg.charId)) return HOST.send(team, draftMessage(false));
      state.decks[team].push(msg.charId);
      return draftNext();
    }
    if ((msg.type === "live-deck" || msg.type === "deck") && phase === "free" && waitingFor[team]) {
      var deck = [];
      state.decks[team] = deck;
      (Array.isArray(msg.deck) ? msg.deck.slice(0, 8) : []).forEach(function (id) { if (typeof id === "string" && deck.length < teamSizeTarget() && draftCanPick(team, id)) deck.push(id); });
      if (msg.type !== "deck") return;
      if (teamComplete(team)) { waitingFor[team] = false; progress(); return freeCheck(); }
      /* équipe refusée : le joueur reprend la main sur ce qui a été accepté */
      return HOST.send(team, { type: "setup-wait", phase: phase, teams: waitList(), left: secondsLeft(), deck: deck.slice() });
    }
    if (msg.type === "starters" && phase === "starters" && waitingFor[team]) {
      var list = legalStarters(team, msg.starters);
      if (!list) return HOST.send(team, { type: "starters-request", decks: snapshotDecks(), left: secondsLeft() });
      starters[team] = list; waitingFor[team] = false;
      progress();
      startersCheck();
      return;
    }
    if (msg.type === "ready" && phase === "versus" && !ready[team]) {
      ready[team] = true;
      HOST.send(null, versusMessage());
      versusCheck();
    }
  }

  /* ---------- présence ---------- */

  /* "on" : là ; "off" : coupé, sa place est gardée ; "ai" : l'ordinateur joue pour lui. */
  function presence(team, how) {
    if (humans.indexOf(team) < 0) return;
    if (how === "on") delete away[team]; else away[team] = how;
    var list = bots.concat(humans.filter(function (p) { return away[p] === "ai"; }));
    if (list.join() === aiTeams.join()) return;
    setAiTeams(list);
    if (how === "ai") {
      dropAsks(team);
      if (phase === "draft" && buildMode && buildMode.player === team) { randomPick(team); draftNext(); }
      else if (phase === "free") { if (waitingFor[team]) { fillDeck(team, state.decks[team]); waitingFor[team] = false; } progress(); freeCheck(); }
      else if (phase === "starters") { progress(); startersCheck(); }
      else if (phase === "versus") { HOST.send(null, versusMessage()); versusCheck(); }
      else if (phase === "game" && !state.winner) {
        if (pendingSpawn && pendingSpawn.player === team) { if (pendingSpawn.mode === "replace") resolveSpawn(); else pendingSpawn = null; }
        if (state.phase === "playing" && state.turn === team) { dropAbility(); aiScheduleTurn(); }
      }
    }
    if (phase === "game") lanBroadcast();
  }

  /* Tout ce qu'il faut à un joueur pour reprendre là où il en était. */
  function resync(team) {
    if (phase === "idle") return;
    HOST.send(team, setupMessage());
    if (phase === "draft") HOST.send(team, draftMessage(false));
    else if (phase === "free") HOST.send(team, { type: "setup-wait", phase: phase, teams: waitList(), left: secondsLeft(), deck: state.decks[team].slice() });
    else if (phase === "starters") {
      if (waitingFor[team]) HOST.send(team, { type: "starters-request", decks: snapshotDecks(), left: secondsLeft() });
      else HOST.send(team, { type: "setup-wait", phase: phase, teams: waitList(), left: secondsLeft() });
    } else if (phase === "versus") HOST.send(team, versusMessage());
    else {
      HOST.send(team, { type: "start", mapName: mapName, map: customMap, resumed: true });
      HOST.send(team, stateMessage());
      Object.keys(asks).forEach(function (id) { if (asks[id].team === team) HOST.send(team, { type: "ask", id: id, desc: asks[id].desc }); });
    }
  }

  return {
    start: start, message: message, presence: presence, resync: resync, tick: tick,
    info: function () { return { phase: phase, winner: phase === "game" ? state.winner : null, ai: aiTeams.slice(), turn: state.turn, round: state.turnCount }; },
    peek: function () { return JSON.stringify(state); }
  };
})();
