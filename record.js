/* =========================================================================
   Luxeria — LuxRecord : les parties jouées contre l'IA, gardées pour l'analyse
   -------------------------------------------------------------------------
   Observation seulement : lit l'état à chaque « luxeria:state », ne décide de
   rien. Une image ne garde que ce qui a changé depuis la précédente. Tout reste
   sur l'appareil, jusqu'à ce que le joueur enregistre lui-même le fichier
   (Réglages). tools/ia/lire.js relit ces parties et les compare à l'IA.
   ========================================================================= */
(function () {
  "use strict";

  var DONE = "luxeriaParties", LIVE = "luxeriaPartieEnCours", KEEP = 12;
  var SKIP = { log: 1, waiting: 1 };
  var live = null, last = {}, turn = "";

  function read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }
  function done() { var l = read(DONE); return Array.isArray(l) ? l : []; }
  function write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; } }

  /* L'état à plat : une entrée par propriété, une par champion. */
  function flat(s) {
    var out = {};
    Object.keys(s).forEach(function (k) { if (!SKIP[k] && k !== "tokens" && s[k] !== undefined) out[k] = JSON.stringify(s[k]); });
    (s.tokens || []).forEach(function (t) { out["@" + t.id] = JSON.stringify(t); });
    return out;
  }
  function apply(base, frame) {
    Object.keys(frame).forEach(function (k) { if (frame[k] === null) delete base[k]; else base[k] = JSON.stringify(frame[k][0]); });
    return base;
  }

  function store(list) {
    while (list.length > KEEP) list.shift();
    while (list.length && !write(DONE, list)) list.shift();      // mémoire pleine : la plus ancienne s'efface
  }

  function watch() {
    if (tutorial || onlineMode || lanMode || !state.session) return;
    var s = state.session;
    if (!(s.ai || []).length || !(s.humans || []).some(function (p) { return s.ai.indexOf(p) < 0; })) return;
    var fresh = state.phase === "placement" && !state.tokens.length && !Object.values(state.objectivePos || {}).some(Boolean);
    if (fresh) { live = { v: 1, date: new Date().toISOString().slice(0, 16), map: GAME.activeMap, frames: [] }; last = {}; }
    if (!live) return;                                           // partie commencée avant l'enregistreur
    var now = flat(state), frame = {}, n = 0;
    Object.keys(now).forEach(function (k) { if (now[k] !== last[k]) { frame[k] = [JSON.parse(now[k])]; n++; } });
    Object.keys(last).forEach(function (k) { if (!(k in now)) { frame[k] = null; n++; } });
    if (!n) return;
    last = now;
    live.frames.push(frame);
    if (state.winner) {
      live.winner = state.winner;
      store(done().concat(live));
      try { localStorage.removeItem(LIVE); } catch (e) {}
      live = null;
      show();
    } else if (turn !== state.turn + state.turnCount) { turn = state.turn + state.turnCount; write(LIVE, live); }
  }

  /* Page rechargée : la partie reprise continue le même enregistrement. */
  live = read(LIVE);
  if (live && Array.isArray(live.frames)) live.frames.forEach(function (f) { apply(last, f); }); else live = null;

  function save() {
    var list = done();
    if (!list.length) return;
    var name = "luxeria-parties-" + new Date().toISOString().slice(0, 10) + ".json", text = JSON.stringify(list);
    var file = window.File && new File([text], name, { type: "application/json" });
    /* Téléphone : la feuille de partage, plus simple qu'un dossier de téléchargement. */
    if (file && matchMedia("(pointer: coarse)").matches && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file] }).catch(function (e) { if (e.name !== "AbortError") download(text, name); });
    } else download(text, name);
  }
  function download(text, name) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
  }

  function show() {
    var n = done().length, b = document.getElementById("settings-record-save");
    b.disabled = !n;
    b.textContent = n ? "Enregistrer mes " + n + " partie" + (n > 1 ? "s" : "") : "Aucune partie terminée";
    if (n === 1) b.textContent = "Enregistrer ma partie";
  }

  document.getElementById("settings-record-save").addEventListener("click", save);
  document.addEventListener("luxeria:state", watch);
  show();

  window.LuxRecord = { apply: apply, get games() { return done(); } };
})();
