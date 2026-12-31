/* =========================================================================
   Luxeria — LuxDraft : écran de sélection des champions
   -------------------------------------------------------------------------
   Draft à tour de rôle (buildMode.draft) ou équipe composée librement, chacun
   la sienne : on y retire, on y remplace, puis on valide.
   Affichage seulement : l'état vient de buildMode / state.decks et toute
   disponibilité de draftStatus() (app.js). Un champion touché est d'abord
   consulté (fiche, modèle 3D) ; « Choisir » transmet le choix à pickForBuild().
   renderBuild() (app.js) appelle render() à chaque changement.
   ========================================================================= */
(function () {
  "use strict";

  /* Ordre des visages dans portraits*.png (192 × 192 px chacun, sur une ligne). */
  var FACES = ["abyss", "ad", "ark", "betta", "braut", "calix", "cazou", "dicrum", "fakie", "guard", "jay", "koga", "moms", "prince", "ranium", "rapido", "scrab", "se7en", "vini", "xixz"];
  var SKIN = { A: "or", B: "violet", C: "vert", D: "bleu" };                // comme TEAM_SKIN en partie
  var STATS = [["PV", "hp"], ["Attaque", "atk"], ["Mobilité", "mouvement"], ["Portée", "range"]];

  var view = null, team = "", turnKey = "", counts = {}, roster = "";

  function el(id) { return document.getElementById(id); }
  function put(node, html) { if (node.__html !== html) { node.innerHTML = html; node.__html = html; } }

  function face(id, skin) {
    var i = FACES.indexOf(id), c = charById(id);
    if (i < 0) return '<span class="dr-face letter" style="--cast:' + (CAST_COLORS[id] || "#c5d3e8") + '">' + esc(c.name.charAt(0)) + "</span>";
    return '<span class="dr-face" data-skin="' + (skin || "") + '" style="background-position-x:' + (i / (FACES.length - 1) * 100).toFixed(3) + '%"></span>';
  }

  /* ---------------- panneaux ---------------- */

  function total() { return activeTeams().length * teamSizeTarget(); }
  function taken() { return activeTeams().reduce(function (n, p) { return n + state.decks[p].length; }, 0); }
  function mine() { return !isAiTeam(team) && (!onlineMode || team === lanLocalTeam()); }
  function free() { return !buildMode.draft; }
  function full() { return free() && teamComplete(team); }
  function solo() { return !!onlineMode || activeTeams().filter(function (p) { return !isAiTeam(p); }).length < 2; }
  /* composition libre : cette équipe a fini (en ligne, les choix des autres restent secrets) */
  function ready(p) { return free() && (onlineMode ? !!buildMode.waiting && buildMode.waiting.indexOf(p) < 0 : p !== team && teamComplete(p)); }

  function headFree() {
    var n = state.decks[team].length, late = (buildMode.waiting || []).filter(function (p) { return p !== team; });
    if (buildMode.sent) return ["Équipe validée", late.length ? "En attente de " + late.map(function (p) { return esc(teamIdentity(p).name); }).join(", ") : "La partie arrive…"];
    return ["Choix libre · champion " + Math.min(n + 1, teamSizeTarget()) + " sur " + teamSizeTarget(),
      full() ? "Votre équipe est prête" : solo() ? "Composez votre équipe" : "À vous, " + esc(teamLabel(team))];
  }
  function headDraft() {
    return ["Draft · choix " + Math.min(taken() + 1, total()) + " sur " + total(), isAiTeam(team) ? esc(teamLabel(team)) + " choisit…"
      : onlineMode ? (mine() ? "À vous de choisir" : "Au tour de " + esc(teamLabel(team))) : esc(teamLabel(team)) + ", choisissez"];
  }
  function head() {
    var n = free() ? state.decks[team].length : taken(), all = free() ? teamSizeTarget() : total(), order = free() ? [team] : activeTeams(), pips = "", text = free() ? headFree() : headDraft();
    for (var i = 0; i < all; i++) pips += '<i class="' + (i < n ? "done" : i === n ? "now" : "") + '" style="--team:var(--team-' + order[i % order.length].toLowerCase() + ')"></i>';
    put(el("draft-count"), text[0]);
    put(el("draft-turn"), text[1]);
    put(el("draft-pips"), pips);
    var undo = el("draft-undo");
    undo.hidden = free() ? !!buildMode.sent : !!onlineMode;      // en draft en ligne, un choix est définitif
    undo.disabled = free() ? !n : !(buildMode.draftHistory || []).some(function (h) { return !isAiTeam(h.player); });
  }

  function teamPanel(p) {
    var deck = state.decks[p], size = teamSizeTarget(), html = "", on = p === team, done = ready(p), secret = free() && onlineMode && !on;
    for (var i = 0; i < size; i++) {
      var c = deck[i] && charById(deck[i]);
      if (c) html += '<button type="button" class="dr-slot full' + (i >= (counts[p] || 0) ? " fresh" : "") + '" data-look="' + c.id + '" style="--role:' + CHAMPION_ROLE_COLORS[c.role] + '" title="Voir ' + esc(c.name) + '">' +
        face(c.id, SKIN[p]) + "<span><b>" + esc(c.name) + "</b><small>" + roleLabel(c.role) + "</small></span></button>";
      else {
        /* le prochain emplacement montre en transparence le champion consulté */
        var next = on && i === deck.length && !buildMode.sent, ghost = next && draftStatus(view).ok && !draftStatus(view).swap;
        html += '<div class="dr-slot' + (next ? " next" : "") + '">' + (ghost ? face(view, SKIN[p]) : '<span class="dr-face none">' + (secret ? "?" : i + 1) + "</span>") +
          "<span>" + (next ? "<b>" + (ghost ? esc(charById(view).name) + " ?" : "En cours…") + "</b>" : "<small>À choisir</small>") + "</span></div>";
      }
    }
    var name = esc(teamLabel(p)) + (onlineMode && p === lanLocalTeam() ? " · vous" : "");
    /* même écran : un joueur peut reprendre son équipe déjà validée */
    var edit = done && !onlineMode && !isAiTeam(p) ? '<button type="button" class="dr-edit" data-team="' + p + '">Modifier</button>' : "";
    return '<section class="dr-team' + (on ? " on" : "") + (done ? " ready" : "") + '" data-p="' + p + '" style="--team:var(--team-' + p.toLowerCase() + ')" aria-label="' + name + '"><h3><span>' + name + "</span><em>" + (done ? "Prêt" : secret ? "Choisit…" : deck.length + "/" + size) + '</em></h3><div class="dr-slots">' + html + "</div>" + edit + "</section>";
  }

  function teams() {
    var list = activeTeams();
    put(el("draft-left"), list.filter(function (p, i) { return i % 2 === 0; }).map(teamPanel).join(""));
    put(el("draft-right"), list.filter(function (p, i) { return i % 2 === 1; }).map(teamPanel).join(""));
    list.forEach(function (p) { counts[p] = state.decks[p].length; });
  }

  function sheet() {
    var c = charById(view), p = c.passive && c.passive.name ? c.passive : null, st = draftStatus(view), A = abilitySheet(c);
    put(el("draft-info"), "<h2>" + esc(c.name) + '</h2><span class="hero-role">' + roleLabel(c.role) + '</span><dl class="hero-stats">' +
      STATS.map(function (s) { return "<div><dt>" + s[0] + "</dt><dd>" + c[s[1]] + "</dd></div>"; }).join("") + '</dl><div class="dr-text" tabindex="0"><strong>' +
      esc(A.nom) + (A.rythme ? " <small>" + A.rythme + "</small>" : "") + "</strong><p>" + esc(A.regle) + "</p>" + (p ? "<strong>Passif : " + esc(p.name) + "</strong><p>" + esc(p.desc) + "</p>" : "") + "</div>");
    el("draft-info").style.setProperty("--role", CHAMPION_ROLE_COLORS[c.role]);
    /* un bouton doré, et à côté ce que l'on peut faire d'autre du champion consulté */
    var ok = el("draft-ok"), alt = el("draft-random"), sent = !!buildMode.sent, all = full() && !sent, deck = free() && !sent && mine() && buildDeck();
    ok.disabled = !all && !st.ok;
    ok.textContent = all ? "Valider l'équipe" : st.label;
    ok.dataset.do = all ? "valider" : "choisir";
    alt.dataset.do = free() && !sent && state.decks[team].indexOf(view) >= 0 ? "retirer" : all && st.swap ? "remplacer" : deck ? "deck" : "hasard";
    alt.textContent = { retirer: "Retirer", remplacer: st.label, deck: "Mon deck", hasard: "Au hasard" }[alt.dataset.do];
    alt.title = { retirer: "Retirer " + c.name + " de l'équipe", deck: "Prendre l'équipe préparée dans le menu Champions", hasard: "Montrer un champion tiré au sort" }[alt.dataset.do] || "";
    alt.disabled = alt.dataset.do === "hasard" && !choices().length;
    var stage = el("draft-stage"), has = !!window.LuxAnim && window.LuxAnim.has(view);
    stage.classList.toggle("flat", !has);
    put(el("draft-flat"), has ? "" : face(view) + "<small>Modèle 3D à venir</small>");
  }

  function tiles() {
    var key = GAME.characters.map(function (c) { return c.id; }).join();
    if (key !== roster) {
      roster = key;
      el("draft-roster").innerHTML = CLASS_ORDER.map(function (role) {
        return '<section class="dr-class" data-role="' + role + '" style="--role:' + CHAMPION_ROLE_COLORS[role] + '"><h3>' + roleLabel(role) + '</h3><div>' +
          GAME.characters.filter(function (c) { return c.role === role; }).map(function (c) {
            return '<button type="button" class="dr-tile" data-look="' + c.id + '">' + face(c.id) + "<b>" + esc(c.name) + '</b><span class="dr-marks"></span></button>';
          }).join("") + "</div></section>";
      }).join("");
    }
    el("draft-roster").querySelectorAll(".dr-class").forEach(function (s) {
      s.classList.toggle("taken", roleAlreadyPicked(team, s.dataset.role));
    });
    el("draft-roster").querySelectorAll(".dr-tile").forEach(function (b) {
      var id = b.dataset.look, by = activeTeams().filter(function (p) { return state.decks[p].indexOf(id) >= 0; });
      b.classList.toggle("off", by.indexOf(team) < 0 && !draftStatus(id).ok);
      b.setAttribute("aria-pressed", id === view ? "true" : "false");
      b.setAttribute("aria-label", charById(id).name + (by.length ? ", déjà dans : équipe " + by.join(", ") : ""));
      put(b.querySelector(".dr-marks"), by.map(function (p) { return '<i style="--team:var(--team-' + p.toLowerCase() + ')">' + p + "</i>"; }).join(""));
    });
  }

  /* ---------------- affichage ---------------- */

  function choices() { return GAME.characters.filter(function (c) { var s = draftStatus(c.id); return s.ok && !s.swap; }); }

  function render() {
    var box = el("draft-screen"), open = !!buildMode, behind = !open && el("starter-dialog").open;      // titulaires : le monde du terrain reste derrière leur fenêtre
    box.classList.toggle("open", open || behind);
    document.body.classList.toggle("drafting", open || behind);
    if (!open) { counts = {}; turnKey = ""; lists = null; if (behind && !view) view = state.decks[activeTeams()[0]][0]; return; }
    if (window.LuxSound) sonne();
    team = buildMode.player;
    var key = team + taken(), again = key.charAt(0) !== turnKey.charAt(0) || buildMode.draft;
    if (key !== turnKey) {
      turnKey = key;
      /* nouveau tour : proposer un champion que cette équipe peut prendre */
      var pool = choices(), fav = window.LuxMenu && window.LuxMenu.favourite.id;
      if (pool.length && !(view && draftStatus(view).ok)) view = (pool.find(function (c) { return c.id === fav; }) || pool[0]).id;
      if (window.LuxView && LuxView.prepare) LuxView.prepare(activeTeams().reduce(function (l, p) { return l.concat(state.decks[p]); }, []), GAME.activeMap);
      if (again) {
        el("draft-head").classList.remove("turn");
        void box.offsetWidth;                          // relance l'animation du changement de tour
        el("draft-head").classList.add("turn");
      }
    }
    if (!view || !charById(view)) view = GAME.characters[0].id;
    box.style.setProperty("--team", "var(--team-" + team.toLowerCase() + ")");
    box.classList.toggle("quad", activeTeams().length > 2);
    box.classList.toggle("waiting", !mine());
    box.classList.toggle("gaucher", el("home-layout").classList.contains("gaucher"));
    head(); teams(); sheet(); tiles();
  }

  function look(id) { if (charById(id)) { if (id !== view && window.LuxSound) LuxSound.nomme(id); view = id; render(); } }
  /* Un champion vient d'être pris : on l'entend, avec son motif ; un départ se devine. */
  var lists = null;
  function sonne() {
    var before = lists, now = {}, who = null, gone = false;
    activeTeams().forEach(function (p) {
      now[p] = state.decks[p].slice();
      if (!before) return;
      var old = before[p] || [];
      now[p].forEach(function (id) { if (old.indexOf(id) < 0) who = { p: p, id: id }; });
      if (old.some(function (id) { return now[p].indexOf(id) < 0; })) gone = true;
    });
    lists = now;
    if (who) { LuxSound.ui(isAiTeam(who.p) || onlineMode && who.p !== lanLocalTeam() ? "choix_autre" : "choix"); LuxSound.nomme(who.id, 0.6); }
    else if (gone) LuxSound.ui("retour");
  }

  function quit() {
    if (!taken() && !onlineMode) { cancelBuild(); return; }
    askConfirm({
      title: "Quitter la sélection ?",
      text: onlineMode ? "L'ordinateur jouera à votre place." : "Les champions déjà choisis seront perdus.",
      yes: "Quitter", no: "Continuer"
    }).then(function (yes) {
      if (!yes || !buildMode) return;
      if (onlineMode) onlineLeave(); else cancelBuild();
    });
  }

  /* Bouton doré : valider l'équipe complète, sinon prendre le champion consulté. */
  function main() { if (full() && !buildMode.sent) validateBuild(); else if (draftStatus(view).ok) pickForBuild(view); }
  function other() {
    var what = el("draft-random").dataset.do;
    if (what === "deck") takeBuildDeck();
    else if (what !== "hasard") pickForBuild(view);
    else {
      var pool = choices().filter(function (c) { return c.id !== view; });
      if (pool.length) look(pool[Math.floor(Math.random() * pool.length)].id);
    }
  }
  function undo() { if (free()) removeFromBuild(state.decks[team][state.decks[team].length - 1]); else undoLast(); }

  /* Flèches : tuile la plus proche dans la direction demandée. */
  function step(key) {
    var from = document.activeElement && document.activeElement.closest(".dr-tile") || el("draft-roster").querySelector('[aria-pressed="true"]');
    if (!from) return;
    var a = from.getBoundingClientRect(), best = null, score = 1e9;
    var dx = key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0, dy = key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0;
    el("draft-roster").querySelectorAll(".dr-tile").forEach(function (b) {
      var r = b.getBoundingClientRect(), x = r.left - a.left, y = r.top - a.top, along = x * dx + y * dy;
      var s = along + 3 * Math.abs(x * dy) + 3 * Math.abs(y * dx);
      if (along > 4 && s < score) { score = s; best = b; }
    });
    if (best) { best.focus(); look(best.dataset.look); }
  }

  function wire() {
    var box = el("draft-screen");
    if (!box) return;
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-look]"), t = e.target.closest(".dr-edit");
      if (b) look(b.dataset.look);
      if (t) editBuild(t.dataset.team);
    });
    box.addEventListener("dblclick", function (e) {
      var b = e.target.closest(".dr-tile");
      if (b && b.dataset.look === view && draftStatus(view).ok) pickForBuild(view);
    });
    el("draft-ok").addEventListener("click", main);
    el("draft-random").addEventListener("click", other);
    el("draft-undo").addEventListener("click", undo);
    el("draft-quit").addEventListener("click", quit);
    /* La capture empêche les raccourcis de la partie d'agir derrière la draft. */
    window.addEventListener("keydown", function (e) {
      if (!box.classList.contains("open") || document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return;
      e.stopPropagation();
      if (/^Arrow/.test(e.key) && !(e.target.closest && e.target.closest(".dr-text"))) { e.preventDefault(); step(e.key); }
      else if (e.key === "Enter" && (e.target === document.body || (e.target.dataset && e.target.dataset.look === view))) {
        e.preventDefault();                            // Entrée valide le champion consulté, puis l'équipe
        if (!e.repeat) main();
      }
      else if (e.key.toLowerCase() === "u" && !e.repeat && !el("draft-undo").hidden && !el("draft-undo").disabled) undo();
    }, true);
    /* La partie a commencé : la draft s'efface dans tous les cas. */
    document.addEventListener("luxeria:state", render);
  }

  window.LuxDraft = {
    render: render,
    /* portrait aux couleurs d'une équipe (fenêtre des titulaires, app.js) */
    face: function (id, player) { return face(id, SKIN[player]); },
    /* champion à montrer en 3D (menu3d.js), ou null si l'écran est fermé */
    get shown() { return view && el("draft-screen").classList.contains("open") ? { id: view, skin: SKIN[team] || "" } : null; }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();
})();
