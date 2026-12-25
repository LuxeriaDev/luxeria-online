/* =========================================================================
   Luxeria — LuxTuto : « Apprendre à jouer », six leçons courtes jouées d'un trait
   -------------------------------------------------------------------------
   Les leçons se jouent avec les vraies règles de app.js : ce fichier installe
   une petite scène, dit quoi faire et n'accepte que le geste demandé. Aucune
   règle ici. `tutorial` (app.js) coupe sauvegarde, statistiques, chronomètre
   et écran de victoire ; la partie du joueur est rendue en sortant.
   ========================================================================= */
(function () {
  "use strict";

  var KEY = "luxeriaTuto", COUNT = 6;
  var dialog = document.getElementById("tuto-dialog"), body = document.getElementById("tuto-body");
  var guide = document.getElementById("tuto-guide"), mark = document.getElementById("tuto-mark"), shade = document.getElementById("tuto-shade");
  if (!dialog || !guide || typeof setAiTeams !== "function") return;

  /* ---------- progression ---------- */

  function progress() {
    try { var p = JSON.parse(localStorage.getItem(KEY)) || {}; return { seen: !!p.seen, done: Math.max(0, Math.min(COUNT, p.done | 0)) }; }
    catch (e) { return { seen: false, done: 0 }; }
  }
  function keep(p) { try { localStorage.setItem(KEY, JSON.stringify(Object.assign(progress(), p))); } catch (e) {} entries(); }
  /* Le bouton est à l'accueil jusqu'à la sixième leçon, puis dans les Réglages. */
  function entries() {
    var won = progress().done >= COUNT;
    document.getElementById("home-learn").hidden = won;
    document.getElementById("settings-learn").hidden = !won;
  }

  /* ---------- scènes ---------- */

  function tok(player, charId, x, y, hp) {
    return {
      id: player + "-" + charId, charId: charId, player: player, x: x, y: y, hp: hp || charById(charId).hp, dead: false, cd: 0,
      hasMoved: false, hasAttacked: false, abilityUsed: false, buffs: { abyss: false, braut: false }, scrabTaken: 0, poison: 0,
      jayAura: false, jayAuraTurns: 0, rainActive: false
    };
  }
  /* Leçons 1 à 5 : ni feu ni case spéciale, jamais expliqués avant la mini-partie. Rien n'est enregistré :
     la carte retrouve ses cases à la leçon 6 et en sortant. */
  var FIELD = "map1", CELLS = ["fireCells", "healCells", "speedCells", "voidCells"], cells = null;
  function calm(on) {
    var m = GAME.maps[FIELD];
    if (on && !cells) { cells = {}; CELLS.forEach(function (k) { cells[k] = m[k]; m[k] = []; }); }
    if (!on && cells) { CELLS.forEach(function (k) { m[k] = cells[k]; }); cells = null; }
  }
  function scene(tokens, more) {
    calm(lesson !== COUNT - 1);
    setActiveMap(FIELD);
    state = defaultState();
    state.mapName = GAME.activeMap;
    state.phase = "playing";
    state.placement = teamMap(true);
    state.tokens = tokens;
    ["A", "B"].forEach(function (p) { state.decks[p] = tokens.filter(function (t) { return t.player === p; }).map(function (t) { return t.charId; }); });
    Object.assign(state, more || {});
    selectedTokenId = null; reachable = []; attackCells = []; undoStack = [];
    pendingAbility = pendingSpawn = pendingReplaceChoice = pendingDeathTile = null;
    busy = false; editMode = false;
  }

  function at(id, x, y) { var t = tokenById(id); return !!t && t.x === x && t.y === y; }
  function foeHp(id) { var t = tokenById(id); return t && !t.dead ? t.hp : 0; }
  var OK = "✓ Réussi";
  /* Champions à charger pendant une leçon, pour que la suivante s'ouvre sans attendre. */
  var NEXT = [["prince", "xixz"], ["scrab"], ["vini"], ["braut"], [], []];

  /* Une étape : texte, geste attendu (`cell`, `token`, `act`), case ou bouton éclairé, et `until`, vrai quand c'est fait.
     `keep` garde ce champion choisi ; `back` revient à l'étape précédente si elle est défaite. */
  var LESSONS = [
    {
      name: "Premiers pas", what: "Se déplacer",
      set: function () { scene([tok("A", "koga", 1, 5)]); },
      steps: [
        { say: "Touche KOGA pour le choisir.", token: "A-koga", until: function () { return selectedTokenId === "A-koga"; } },
        { say: "Les cases vertes montrent où il peut aller. Touche celle qui est entourée.", keep: "A-koga", cell: [4, 5], until: function () { return at("A-koga", 4, 5); } },
        { say: "Bien joué ! Tu sais déplacer un champion.", note: OK, end: true }
      ]
    },
    {
      name: "À l'attaque", what: "Viser et frapper",
      set: function () { scene([tok("A", "prince", 3, 5), tok("B", "xixz", 4, 4)]); selectToken("A-prince"); },
      steps: [
        { say: "Voici ton adversaire : XIXZ. Touche-le.", keep: "A-prince", token: "B-xixz", until: function () { return touched === "B-xixz"; } },
        { say: "On n'attaque pas en diagonale, seulement en ligne droite.", note: "Déplace PRINCE sur la case entourée.", keep: "A-prince", cell: [2, 4], until: function () { return at("A-prince", 2, 4); } },
        { say: "PRINCE est bien aligné. Touche XIXZ pour l'attaquer.", keep: "A-prince", token: "B-xixz", until: function () { return foeHp("B-xixz") < 12; } },
        { say: "Bien joué ! XIXZ perd 3 points de vie.", note: OK, end: true }
      ]
    },
    {
      name: "Coup spécial", what: "Utiliser une capacité",
      set: function () { scene([tok("A", "scrab", 3, 5), tok("B", "xixz", 6, 5)]); selectToken("A-scrab"); },
      steps: [
        { say: "Chaque champion a un coup spécial. Celui de SCRAB est Gel : appuie dessus.", keep: "A-scrab", act: "ability", until: function () { return !!pendingAbility; } },
        { say: "Touche XIXZ pour le geler.", token: "B-xixz", back: function () { return !pendingAbility && !busy && foeHp("B-xixz") === 12; }, until: function () { return foeHp("B-xixz") < 12; } },
        { say: "Bien joué ! XIXZ est gelé : il ne pourra pas agir à son prochain tour.", note: "Il faut 3 tours pour recharger ce coup.", end: true }
      ]
    },
    {
      name: "Chacun son tour", what: "Finir son tour",
      set: function () { scene([tok("A", "koga", 2, 5), tok("B", "vini", 8, 5)]); selectToken("A-koga"); },
      steps: [
        { say: "À chaque tour, un seul de tes champions peut agir. Déplace KOGA.", keep: "A-koga", cell: [4, 5], until: function () { return at("A-koga", 4, 5); } },
        { say: "Appuie maintenant sur «\u00a0Fin du tour\u00a0».", act: "end", until: function () { return state.turn === "B"; } },
        { say: "C'est le tour de ton adversaire. Attends qu'il ait joué.", until: function () { return state.turn === "A"; } },
        { say: "C'est de nouveau à toi. Vous jouez chacun votre tour.", note: OK, end: true }
      ]
    },
    {
      name: "L'objectif", what: "Comment gagner",
      set: function () {
        scene([tok("A", "braut", 3, 5), tok("B", "xixz", 9, 4)], { objectivePos: Object.assign(teamMap(null), { A: { x: 0, y: 5 }, B: { x: 6, y: 5 } }), objectives: Object.assign(teamMap(20), { B: 4 }) });
        selectToken("A-braut");
      },
      steps: [
        { say: "Pour gagner, détruis l'objectif adverse : le cristal violet.", note: "Approche BRAUT : touche la case entourée.", keep: "A-braut", cell: [5, 5], until: function () { return at("A-braut", 5, 5); } },
        { say: "Tu es assez près. Touche l'objectif pour l'attaquer.", keep: "A-braut", cell: [6, 5], until: function () { return state.winner === "A"; } },
        { say: "Gagné ! Tu peux aussi gagner en éliminant toute l'équipe adverse.", note: OK, end: true, cheer: true }
      ]
    },
    {
      name: "Le grand test", what: "Une mini-partie",
      /* Les six champions déjà vus dans les leçons. Objectifs à leur vraie place : il faut
         avancer jusqu'à lui. Celui de l'adversaire est affaibli (deux coups de BRAUT) et l'équipe
         du joueur part du milieu : environ quatre manches (mesuré par parties entre IA). */
      set: function () {
        aiDifficulty = "facile";
        scene([tok("A", "braut", 6, 4), tok("A", "scrab", 6, 5), tok("A", "prince", 5, 5), tok("B", "xixz", 10, 4, 6), tok("B", "koga", 11, 5, 5)],
          { objectivePos: Object.assign(teamMap(null), { A: { x: 2, y: 4 }, B: { x: 12, y: 4 } }), objectives: Object.assign(teamMap(20), { B: 8 }) });
      },
      steps: [
        { say: "Avance et détruis leur objectif affaibli. À toi de jouer\u00a0!", note: "Évite le feu : chaque case en feu enlève 1 point de vie.", free: true, until: function () { return state.winner === "A"; } },
        { say: "Tu as gagné ta première partie !", note: OK, end: true, cheer: true }
      ]
    }
  ];

  /* ---------- déroulement ---------- */

  var lesson = -1, step = -1, touched = null, run = 0, timer = 0, saved = null, own = false, leaving = false, rested = 0, helped = false, lost = false, foePlayed = false, passing = false;
  function now() { return lesson >= 0 && step >= 0 ? LESSONS[lesson].steps[step] : null; }

  var OOPS = ["Ce n'est pas le bon endroit. Touche ce qui est entouré en doré."], oops = 0, quip = 0;
  function wrong() {
    var s = now(); if (!s || s.end) return;
    speak(OOPS[oops++ % OOPS.length], "");
    clearTimeout(quip);
    quip = setTimeout(function () { if (now() === s) speak(s.say, s.note); }, 2600);
  }

  function speak(text, note) {
    guide.querySelector(".tuto-say").textContent = text;
    guide.querySelector(".tuto-note").textContent = note || "";
    guide.classList.remove("pop", "quiet"); void guide.offsetWidth; guide.classList.add("pop");
  }

  /* Pendant la mini-partie, la bulle ne doit pas cacher le plateau (téléphone). */
  function hush() { if (now() && now().free) { guide.querySelector(".tuto-say").textContent = ""; guide.classList.add("quiet"); } }

  function setStep(n) {
    clearTimeout(quip);
    step = n; touched = null; rested = 0;
    var s = now(), next = document.getElementById("tuto-next");
    /* « Attaquer » resté choisi masquerait la case verte demandée */
    if (s.cell && LuxView.play && LuxView.play.focus) LuxView.play.setFocus(null);
    speak(s.say, s.note);
    next.hidden = !s.end;
    next.textContent = lesson === COUNT - 1 ? "Terminer" : "Continuer";
    if (!s.end) return;
    keep({ done: Math.max(progress().done, lesson + 1) });
    guide.style.setProperty("--done", (lesson + 1) / COUNT);
    next.focus({ preventScroll: true });
    /* D'un trait : la suite vient seule, après le temps de lire. Le bouton permet d'aller plus vite. */
    if (lesson < COUNT - 1) quip = setTimeout(onward, 2400 + 45 * (s.say + (s.note || "")).length);
  }
  /* Fondu court, sans titre, vers la leçon suivante. */
  function onward() {
    var s = now();
    if (leaving || passing || !s || !s.end || lesson >= COUNT - 1) return;
    clearTimeout(quip);
    passing = true;
    var mine = run;
    title("");
    shade.classList.add("soft", "on");
    setTimeout(function () { if (mine === run && !leaving) start(lesson + 1, true); }, 320);
  }
  function title(text) { shade.querySelector("b").textContent = text; }

  function moving() { return busy || aiRunning || LuxView.cine || window.LuxVictory && LuxVictory.open; }

  /* La bulle se tient sous ce qui est affiché en haut : rien, puis le tour (leçon 4), puis les équipes (tuto.css). */
  function place() {
    function end(id) { return document.getElementById(id).getBoundingClientRect().bottom; }
    var left = lesson < 3 ? 0 : lesson === 3 ? end("hud-banner") : end("hud-left");
    guide.style.setProperty("--left-end", Math.round(left) + "px");
    guide.style.setProperty("--teams-end", Math.round(lesson > 3 ? Math.max(left, end("hud-right")) : left) + "px");
  }

  function tick() {
    if (lesson < 0 || leaving) return;
    place();
    var s = now();
    if (s.end) return;
    if (LuxView.play && LuxView.play.inspected) touched = LuxView.play.inspected;
    if (s.back && s.back()) { setStep(step - 1); return; }
    if (s.until()) {
      if (LESSONS[lesson].steps[step + 1].cheer && !rested) { rested = 1; cheer(); return; }
      /* laisser finir le geste à l'écran avant de parler */
      if (!moving() && ++rested > 3) { if (LuxView.play) LuxView.play.inspect(null); setStep(step + 1); }
      return;
    }
    if (s.keep && !moving() && selectedTokenId !== s.keep && !tokenById(s.keep).dead) selectToken(s.keep);
    if (s.free && state.winner) { retry(); return; }
    if (s.free && !moving()) assist();
  }

  /* Perdu (ou égalité) : la mini-partie recommence. */
  function retry() {
    if (moving() || lost) return;
    lost = true;
    clearTimeout(quip);
    var mine = run;
    speak("Perdu cette fois. La partie recommence.", "");
    setTimeout(function () { if (mine === run && !leaving) start(lesson, true); }, 3200);
  }

  /* Dernière leçon : elle ne doit pas traîner. */
  function assist() {
    if (!helped && state.turn === "A" && state.turnCount >= 5 && state.objectives.B > 3) {
      helped = true; state.objectives.B = 3; renderBoard();
      speak("Je t'aide : leur objectif est presque détruit. Attaque-le !", "");
      quip = setTimeout(hush, 7000);
    }
  }

  /* L'objectif explose : début de la vraie cinématique de victoire, puis retour au guide. */
  function cheer() {
    if (state.winner !== "A" || !LuxView.options.cine || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var mine = run, end = performance.now() + 3200;
    LuxVictory.show(matchSummary());
    (function wait() {
      if (mine === run && LuxVictory.open && LuxVictory.step === "blow" && performance.now() < end) { setTimeout(wait, 60); return; }
      LuxVictory.close();
    })();
  }

  async function foeTurn() {
    var mine = run, pause = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    if (foePlayed) return;
    foePlayed = true;
    await pause(1700); if (mine !== run || leaving) return;
    own = true;
    try { selectToken("B-vini"); moveToken("B-vini", 6, 5); } finally { own = false; }
    await pause(1900); if (mine !== run || leaving) return;
    own = true;
    try { endPlayerTurn(); } finally { own = false; }
  }

  /* Seul le geste demandé passe ; la dernière leçon est libre. */
  function guard(name, allowed) {
    var orig = window[name];
    window[name] = function () {
      if (tutorial && !own && lesson >= 0) {
        if (leaving) return;
        var s = now();
        if (!s || s.end) return;
        if (!s.free && !allowed.apply(null, [s].concat([].slice.call(arguments)))) { wrong(); return; }
      }
      return orig.apply(this, arguments);
    };
  }
  function onCell(s, x, y) { var t = s.token && tokenById(s.token); return t ? t.x === x && t.y === y : !!s.cell && s.cell[0] === x && s.cell[1] === y; }
  /* Ce champion est-il celui que l'étape demande de toucher ? (play3d.js) */
  function wants(x, y) { var s = now(); return !!s && !s.end && !!s.token && onCell(s, x, y); }
  guard("cellClick", onCell);
  guard("attackAt", onCell);
  guard("handleTokenClick", function (s, t) { return s.token === t.id; });
  guard("useAbility", function (s) { return s.act === "ability"; });
  guard("endPlayerTurn", function (s) { return s.act === "end"; });
  var schedule = aiScheduleTurn, undo = pushUndo, identity = teamIdentity;
  aiScheduleTurn = function () { if (tutorial && lesson !== COUNT - 1) { foeTurn(); return; } return schedule(); };
  pushUndo = function () { if (!tutorial) undo(); };
  teamIdentity = function (team) { return tutorial && team === "B" ? { name: "Entraînement", avatar: null, bot: true, number: null } : identity(team); };

  /* `chained` : la leçon suit la précédente, sans écran de titre. */
  function start(n, chained) {
    if (onlineMode || lanMode) return;
    run++;
    if (!tutorial) saved = { ai: aiTeams.slice(), difficulty: aiDifficulty, held: turnTimerHeld };
    tutorial = true; leaving = false; helped = lost = foePlayed = passing = false;
    if (dialog.open) dialog.close();
    document.getElementById("game-settings-screen").classList.remove("open");
    title(chained ? "" : "Apprendre à jouer");
    shade.classList.toggle("soft", !!chained);
    shade.classList.add("on");
    stopTurnTimer();
    lesson = n; step = 0;
    setAiTeams(["B"]);
    try { LESSONS[n].set(); } catch (e) { console.error(e); leave(); return; }   // jamais bloqué sur l'écran de titre
    document.body.classList.add("tuto-on");
    document.body.dataset.tuto = n + 1;     // ce que la leçon montre de l'interface (tuto.css)
    guide.style.setProperty("--done", n / COUNT);
    renderBoard();
    document.querySelector('[data-tab="board"]').click();
    LuxView.set("tactical");
    setStep(0);
    guide.hidden = false;
    clearInterval(timer); timer = setInterval(tick, 120);
    var mine = run, since = performance.now();
    (function ready() {
      if (mine !== run) return;
      var l = LuxView.loading(), t = performance.now() - since;
      if (t < (chained ? 450 : 1300) || l.done < l.total && t < 15000) { setTimeout(ready, 100); return; }
      shade.classList.remove("on");
      LuxView.warm(NEXT[n]);
      if (now().free) quip = setTimeout(hush, 8000);
    })();
  }

  /* Rend la partie du joueur. Un tour de l'ordinateur en cours finit d'abord, sur la scène de la leçon. */
  function leave(then) {
    if (!tutorial || leaving) return;
    leaving = true; run++;
    clearInterval(timer); clearTimeout(quip);
    guide.hidden = true; mark.hidden = true;
    title("");
    shade.classList.remove("soft");
    shade.classList.add("on");
    if (LuxVictory.open) LuxVictory.close();
    if (!state.winner) state.winner = "draw";
    var since = performance.now();
    (function wait() {
      if ((aiRunning || busy) && performance.now() - since < 9000) { setTimeout(wait, 80); return; }
      aiRunning = false; busy = false;
      selectedTokenId = null; reachable = []; attackCells = []; undoStack = [];
      pendingAbility = pendingSpawn = pendingReplaceChoice = pendingDeathTile = null;
      setAiTeams(saved.ai); aiDifficulty = saved.difficulty; turnTimerHeld = saved.held;
      calm(false);
      setActiveMap(HOME_MAP);
      state = load();
      lesson = step = -1;
      document.body.classList.remove("tuto-on");
      delete document.body.dataset.tuto;
      showHome();
      setHomeMenu(1);
      tutorial = false; leaving = false;
      if (!state.winner) renderBoard();
      shade.classList.remove("on");
      if (then) then();
    })();
  }
  var HOME_MAP = GAME.activeMap;

  /* ---------- repère doré ---------- */

  function follow() {
    requestAnimationFrame(follow);
    var s = now(), p = null;
    if (s && !leaving && !s.end && !s.free && !moving() && !s.until() && !dialog.open && !shade.classList.contains("on")) {
      if (s.act) {
        var b = document.querySelector(s.act === "end" ? "#next-turn" : '#hud [data-act="' + s.act + '"]'), r = b && b.getBoundingClientRect();
        if (r && r.width) p = { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width + 14, h: r.height + 14 };
      } else {
        var t = s.token && tokenById(s.token), c = t ? [t.x, t.y] : s.cell;
        if (c) p = LuxView.spot(c[0], c[1], t ? 0.25 : 0.1);
      }
    }
    mark.hidden = !p;
    if (!p) return;
    mark.classList.toggle("flat", !!p.w);
    mark.style.width = p.w ? p.w + "px" : ""; mark.style.height = p.h ? p.h + "px" : "";
    mark.style.left = p.x + "px"; mark.style.top = p.y + "px";
  }
  requestAnimationFrame(follow);

  /* ---------- fenêtres : accueil, leçons, cadeau ---------- */

  var BOTTLE = '<svg class="tuto-bottle" viewBox="0 0 120 155" aria-hidden="true"><use href="#guide-bottle"/></svg>';
  function page(kind, html) {
    dialog.dataset.page = kind; body.innerHTML = html;
    if (!dialog.open) dialog.showModal();
    var f = body.querySelector("[autofocus]"); if (f) f.focus();
  }
  function hello() {
    page("hello", BOTTLE + '<div class="tuto-talk"><h2 id="tuto-title">Guide</h2><p>Bienvenue ! Je suis ton guide. Je vais t\'apprendre à jouer, pas à pas.</p>' +
      '<div class="tuto-buttons"><button type="button" class="tuto-gold" data-tuto="begin" autofocus>C\'est parti</button><button type="button" data-tuto="close">Plus tard</button></div></div>');
  }
  /* Une seule suite : première fois, elle démarre ; interrompue, elle reprend où elle en était.
     Terminée, la liste permet de revoir la leçon voulue. */
  function enter() {
    var done = progress().done;
    if (!done) hello();
    else if (done < COUNT) resume(done);
    else list();
  }
  function resume(done) {
    page("hello", BOTTLE + '<div class="tuto-talk"><h2 id="tuto-title">Guide</h2><p>Tu as déjà fait ' + done + " étape" + (done > 1 ? "s" : "") + " sur " + COUNT + ". On continue ?</p>" +
      '<div class="tuto-buttons"><button type="button" class="tuto-gold" data-tuto="resume" autofocus>Reprendre</button><button type="button" data-tuto="begin">Recommencer</button><button type="button" data-tuto="close">Plus tard</button></div></div>');
  }
  function list() {
    page("list", '<h2 id="tuto-title">Apprendre à jouer</h2><ol class="tuto-list">' + LESSONS.map(function (l, i) {
      return '<li><button type="button" class="done" data-lesson="' + i + '"' + (i ? "" : " autofocus") + "><small>✓ Réussie</small><b>" + (i + 1) + ". " + l.name + "</b><span>" + l.what + "</span></button></li>";
    }).join("") + '</ol><div class="tuto-buttons"><button type="button" data-tuto="close">Fermer</button></div>');
  }
  function gift() {
    page("gift", '<h2 id="tuto-title">Nouvelle photo de profil !</h2><svg class="tuto-photo" viewBox="0 0 68 68" aria-hidden="true"><use href="#avatar-guide"/></svg>' +
      "<p>Bravo, tu sais jouer ! Voici ta récompense.</p>" +
      '<div class="tuto-buttons"><button type="button" class="tuto-gold" data-tuto="photo" autofocus>Utiliser cette photo</button><button type="button" data-tuto="play">Plus tard</button></div>');
  }
  function play() {
    page("play", BOTTLE + '<div class="tuto-talk"><h2 id="tuto-title">Guide</h2><p>Tu connais les bases. Prêt pour une vraie partie ?</p>' +
      '<div class="tuto-buttons"><button type="button" class="tuto-gold" data-tuto="ai" autofocus>Jouer contre l\'IA</button><button type="button" data-tuto="close">Menu principal</button></div></div>');
  }

  dialog.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.lesson) { start(+b.dataset.lesson); return; }
    var act = b.dataset.tuto;
    if (act === "begin") start(0);
    else if (act === "resume") start(Math.min(progress().done, COUNT - 1));
    else if (act === "photo") { setProfileAvatar("guide"); play(); }
    else if (act === "play") play();
    else if (act === "ai") { dialog.close(); setGameMode("ai"); document.getElementById("home-play-main").click(); }
    else dialog.close();
  });
  dialog.addEventListener("keydown", function (e) { e.stopPropagation(); });
  dialog.addEventListener("close", function () { keep({ seen: true }); });

  document.getElementById("tuto-next").addEventListener("click", function () {
    if (leaving) return;
    if (lesson < COUNT - 1) { onward(); return; }
    leave(gift);
  });
  document.getElementById("tuto-quit").addEventListener("click", function () { leave(); });
  document.getElementById("home-learn").addEventListener("click", function (e) { e.stopPropagation(); if (!onlineMode && !lanMode) enter(); });

  document.getElementById("settings-learn-open").addEventListener("click", enter);
  entries();

  /* Première visite : proposé une seule fois, jamais par-dessus une invitation ou une partie. */
  (function offer() {
    if (progress().seen || loadCareer().played > 0) return;
    var home = document.getElementById("home-screen");
    if (home.classList.contains("booting") || document.querySelector("dialog[open]") || document.hidden) { setTimeout(offer, 400); return; }
    if (!isOnHome() || onlineMode || /[?&#](salon|room|code|join)=/i.test(location.href)) return;
    hello();
  })();

  window.LuxTuto = { open: enter, start: start, leave: leave, wants: wants, get lesson() { return lesson; }, get step() { return step; }, lessons: LESSONS };
})();
