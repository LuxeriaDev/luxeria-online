/* =========================================================================
   Luxeria — LuxDecks : « Mes decks », une équipe préparée par mode de jeu
   -------------------------------------------------------------------------
   Affichage seulement : les decks et leurs règles (taille, une classe par
   équipe, titulaires) viennent d'app.js (loadDecks, deckStatus, changeDeck).
   Un champion touché est d'abord consulté ; le bouton doré l'ajoute.
   ========================================================================= */
(function () {
  "use strict";

  var MODES = { classic: "Objectif", rampage: "Rampage", quad: "4 Joueurs" };
  var STATS = [["PV", "hp"], ["Attaque", "atk"], ["Mobilité", "mouvement"], ["Portée", "range"]];
  var mode = "classic", view = null, play = null, back = null;

  function el(id) { return document.getElementById(id); }
  function put(node, html) { if (node.__html !== html) { node.innerHTML = html; node.__html = html; } }
  function isOpen() { return el("decks-screen").classList.contains("open"); }

  function tabs(all) {
    put(el("decks-tabs"), DECK_MODES.map(function (m) {
      var n = all[m].team.length, size = deckSize(m);
      return '<button type="button" data-mode="' + m + '" aria-pressed="' + (m === mode) + '"' + (play && m !== mode ? " disabled" : "") + "><b>" + MODES[m] + "</b><small>" + (n === size ? "Prêt ✓" : n + "/" + size) + "</small></button>";
    }).join(""));
  }

  function team(deck) {
    var html = "", size = deckSize(mode);
    for (var i = 0; i < size; i++) {
      var c = deck.team[i] && charById(deck.team[i]);
      if (!c) { html += '<div class="dr-slot"><span class="dr-face none">' + (i + 1) + "</span><span><small>À choisir</small></span></div>"; continue; }
      var on = deck.starters.indexOf(c.id) >= 0;
      html += '<div class="dr-slot full" style="--role:' + CHAMPION_ROLE_COLORS[c.role] + '"><button type="button" class="deck-look" data-look="' + c.id + '" aria-label="Voir ' + esc(c.name) + '">' + LuxDraft.face(c.id) +
        "<span><b>" + esc(c.name) + "</b><small>" + roleLabel(c.role) + "</small></span></button>" +
        (mode === "classic" ? '<button type="button" class="deck-star" data-star="' + c.id + '" aria-pressed="' + on + '" aria-label="' + esc(c.name) + ' titulaire"' + (!on && deck.starters.length >= 3 ? " disabled" : "") + ">" + (on ? "<i>★ </i>Titulaire" : "Réserve") + "</button>" : "") + "</div>";
    }
    el("decks-team").style.setProperty("--n", size);
    put(el("decks-team"), html);
  }

  function roster(deck) {
    put(el("decks-roster"), CLASS_ORDER.map(function (role) {
      var used = deck.team.some(function (id) { return charRole(id) === role; });
      return '<section class="dr-class' + (used ? " taken" : "") + '" style="--role:' + CHAMPION_ROLE_COLORS[role] + '"><h3>' + roleLabel(role) + "</h3><div>" +
        GAME.characters.filter(function (c) { return c.role === role; }).map(function (c) {
          var mine = deck.team.indexOf(c.id) >= 0;
          return '<button type="button" class="dr-tile' + (mine ? " mine" : "") + (deckStatus(mode, c.id).ok ? "" : " off") + '" data-look="' + c.id + '" aria-pressed="' + (c.id === view) + '" aria-label="' + esc(c.name) + (mine ? ", dans le deck" : "") + '">' +
            LuxDraft.face(c.id) + "<b>" + esc(c.name) + "</b></button>";
        }).join("") + "</div></section>";
    }).join(""));
  }

  function sheet() {
    var c = charById(view), p = c.passive && c.passive.name ? c.passive : null, st = deckStatus(mode, view);
    put(el("decks-info"), "<h2>" + esc(c.name) + '</h2><span class="hero-role">' + roleLabel(c.role) + '</span><dl class="hero-stats">' +
      STATS.map(function (s) { return "<div><dt>" + s[0] + "</dt><dd>" + c[s[1]] + "</dd></div>"; }).join("") + '</dl><div class="dr-text" tabindex="0"><strong>' +
      esc(c.ability.name) + "</strong><p>" + esc(c.ability.desc) + "</p>" + (p ? "<strong>Passif : " + esc(p.name) + "</strong><p>" + esc(p.desc) + "</p>" : "") + "</div>");
    el("decks-info").style.setProperty("--role", CHAMPION_ROLE_COLORS[c.role]);
    el("decks-ok").disabled = !st.ok;
    el("decks-ok").textContent = st.label;
    el("decks-ok").classList.toggle("remove", st.act === "remove");
  }

  function render() {
    var all = loadDecks(), deck = all[mode], full = deck.team.length === deckSize(mode);
    if (!view || !charById(view)) view = deck.team[0] || GAME.characters[0].id;
    tabs(all); team(deck); roster(deck); sheet();
    el("decks-help").textContent = !full ? "Choisissez " + deckSize(mode) + " champions, un seul par classe."
      : mode !== "classic" ? "Deck prêt : choisissez « Mon deck » en lançant une partie."
      : deck.starters.length === 3 ? "Deck prêt : 3 titulaires et 2 en réserve." : "Choisissez vos 3 titulaires (" + deck.starters.length + "/3).";
    el("decks-fill").disabled = full;
    el("decks-clear").disabled = !deck.team.length;
    el("decks-play").hidden = !play;
    el("decks-play").disabled = !full;
    el("decks-screen").classList.toggle("gaucher", el("home-layout").classList.contains("gaucher"));
  }

  /* then : la partie attend ce deck, le bouton « Jouer avec ce deck » la lance. */
  function open(m, then) {
    mode = MODES[m] ? m : mode;
    play = then || null;
    view = null;
    back = document.activeElement;
    render();
    el("decks-screen").classList.add("open");
    el("home-screen").inert = true;
    el("decks-back").focus({ preventScroll: true });
  }

  function close() {
    play = null;
    el("decks-screen").classList.remove("open");
    el("home-screen").inert = false;
    if (back && back.isConnected) back.focus({ preventScroll: true });
  }

  /* Les panneaux sont réécrits : le curseur du clavier retrouve sa place. */
  function keep(sel, act) {
    act();
    render();
    var b = sel && el("decks-screen").querySelector(sel);
    if (b && !b.disabled) b.focus({ preventScroll: true });
  }

  function wire() {
    var box = el("decks-screen");
    if (!box) return;
    el("decks-open").addEventListener("click", function () { open(); });
    el("decks-back").addEventListener("click", close);
    el("decks-ok").addEventListener("click", function () { changeDeck(mode, view); render(); });
    el("decks-fill").addEventListener("click", function () { fillDeck(mode); render(); });
    el("decks-play").addEventListener("click", function () { var go = play; close(); if (go) go(); });
    el("decks-clear").addEventListener("click", function () {
      askConfirm({ icon: "🗑️", title: "Vider le deck", text: "Retirer tous les champions du deck " + MODES[mode] + " ?", yes: "Vider", no: "Annuler" })
        .then(function (yes) { if (yes) { clearDeck(mode); render(); } });
    });
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-look], [data-star], [data-mode]");
      if (!b) return;
      if (b.dataset.look) keep((b.classList.contains("dr-tile") ? ".dr-tile" : ".deck-look") + '[data-look="' + b.dataset.look + '"]', function () { view = b.dataset.look; });
      else if (b.dataset.star) keep('[data-star="' + b.dataset.star + '"]', function () { toggleDeckStarter(mode, b.dataset.star); });
      else keep('[data-mode="' + b.dataset.mode + '"]', function () { mode = b.dataset.mode; view = null; });
    });
    /* La capture empêche les raccourcis des menus d'agir derrière l'écran. */
    window.addEventListener("keydown", function (e) {
      if (!isOpen() || document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return;
      e.stopPropagation();
      if (e.key === "Escape") { e.preventDefault(); close(); }
    }, true);
  }

  window.LuxDecks = { open: open, close: close };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();
})();
