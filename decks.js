/* =========================================================================
   Luxeria — LuxDecks : le deck de chaque mode, dans le menu Champions
   -------------------------------------------------------------------------
   Affichage seulement : les decks et leurs règles (taille, une classe par
   équipe, titulaires, champions admis) viennent d'app.js (loadDecks,
   deckStatus, changeDeck). Le champion montré est celui du carrousel
   (showcase.js) ; le bouton doré l'ajoute, le remplace ou le retire.
   ========================================================================= */
(function () {
  "use strict";

  var MODES = { classic: "Objectif", rampage: "Rampage", quad: "4 Joueurs" };
  var mode = "classic", play = null;

  function el(id) { return document.getElementById(id); }
  function put(node, html) { if (node.__html !== html) { node.innerHTML = html; node.__html = html; } }

  function tabs(all) {
    put(el("decks-tabs"), DECK_MODES.map(function (m) {
      var n = all[m].team.length, size = deckSize(m);
      return '<button type="button" data-mode="' + m + '" aria-pressed="' + (m === mode) + '"' + (play && m !== mode ? " disabled" : "") + "><b>" + MODES[m] + "</b><small>" + (n === size ? "Prêt ✓" : n + "/" + size) + "</small></button>";
    }).join(""));
  }

  function team(deck) {
    var html = "", size = deckSize(mode), need = missingClasses(mode), exact = need.length === size - deck.team.length;
    for (var i = 0; i < size; i++) {
      var c = deck.team[i] && charById(deck.team[i]);
      if (!c) {
        /* en Objectif, chaque place vide attend une classe précise ; ailleurs, l'une de celles qui manquent */
        var roles = exact ? [need[i - deck.team.length]] : need, label = exact ? roleLabel(roles[0]) : "Au choix";
        html += '<div class="deck-slot' + (exact ? " wants" : "") + '" style="--role:' + (exact ? CHAMPION_ROLE_COLORS[roles[0]] : "#64e1ee") + '"><button type="button" class="deck-look" data-roles="' + roles.join(" ") + '" aria-label="Place libre : ' + label + '"><span class="dr-face none">' + (exact ? LuxVersus.role(roles[0]) : "+") + '</span><span class="deck-who"><small>' + label + "</small></span></button></div>";
        continue;
      }
      var on = deck.starters.indexOf(c.id) >= 0;
      html += '<div class="deck-slot full' + (c.id === LuxMenu.viewed.id ? " seen" : "") + '" style="--role:' + CHAMPION_ROLE_COLORS[c.role] + '"><button type="button" class="deck-look" data-look="' + c.id + '" aria-label="Voir ' + esc(c.name) + '">' + LuxDraft.face(c.id) +
        '<span class="deck-who"><b>' + esc(c.name) + "</b><small>" + roleLabel(c.role) + "</small></span></button>" +
        (mode === "classic" ? '<button type="button" class="deck-star" data-star="' + c.id + '" aria-pressed="' + on + '" title="' + (on ? "Titulaire" : "Réserve") + '" aria-label="' + esc(c.name) + ' titulaire"' + (!on && deck.starters.length >= 3 ? " disabled" : "") + ">" + (on ? "★" : "☆") + "</button>" : "") + "</div>";
    }
    el("decks-team").style.setProperty("--n", size);
    put(el("decks-team"), html);
  }

  /* Écart avec le champion qui serait remplacé, à côté de chaque valeur de la fiche. */
  function compare(st) {
    var now = charById(LuxMenu.viewed.id), out = st.act === "swap" ? charById(st.out) : null, note = el("champ-versus"), same = true;
    [["hp", "hp"], ["atk", "atk"], ["mvt", "mouvement"], ["range", "range"]].forEach(function (k) {
      var n = el("champ-" + k[0]), gap = out ? now[k[1]] - out[k[1]] : 0;
      n.textContent = now[k[1]];
      if (!gap) return;
      same = false;
      n.insertAdjacentHTML("beforeend", '<i class="' + (gap > 0 ? "up" : "down") + '">' + (gap > 0 ? "+" : "−") + Math.abs(gap) + "</i>");
    });
    note.hidden = !out;
    note.textContent = out ? (same ? "Mêmes valeurs que " : "Comparé à ") + out.name : "";
  }

  /* Équilibre de l'équipe, de 0 à 5 : moyennes situées entre le plus faible et le plus fort
     champion du jeu ; pour les soins, un seul soigneur suffit presque. */
  var HEAL = { jay: 4, ad: 4, betta: 4, moms: 4, koga: 1 };
  function profile(team) {
    var all = team.map(charById);
    function level(key) {
      var v = GAME.characters.map(function (c) { return c[key]; }), lo = Math.min.apply(null, v), hi = Math.max.apply(null, v);
      return Math.max(1, Math.min(5, Math.round(1 + 4 * (all.reduce(function (s, c) { return s + c[key]; }, 0) / all.length - lo) / (hi - lo || 1))));
    }
    return [["Résistance", level("hp")], ["Attaque", level("atk")], ["Mobilité", level("mouvement")],
      ["Soins", Math.min(5, team.reduce(function (s, id) { return s + (HEAL[id] || 0); }, 0))]];
  }

  function render() {
    var all = loadDecks(), deck = all[mode], size = deckSize(mode), full = deck.team.length === size;
    var st = deckStatus(mode, LuxMenu.viewed.id), ok = el("decks-ok");
    tabs(all); team(deck); compare(st);
    put(el("decks-profile"), deck.team.length ? profile(deck.team).map(function (p) {
      return '<div class="' + (p[1] < 2 ? "low" : "") + '" role="img" aria-label="' + p[0] + " : " + p[1] + ' sur 5"><span>' + p[0] + '</span><i style="--v:' + p[1] + '"></i></div>';
    }).join("") : "");
    ok.disabled = !st.ok;
    ok.textContent = st.act === "add" ? "Ajouter au deck" : st.act === "remove" ? "Retirer du deck" : st.label;
    ok.classList.toggle("remove", st.act === "remove");
    el("decks-help").textContent = !full ? "Un champion par classe" + (play ? " : complétez pour jouer." : ".")
      : mode !== "classic" ? "Deck prêt."
      : deck.starters.length === 3 ? "★ 3 titulaires, 2 en réserve." : (LuxDevice.touch ? "Touchez" : "Cliquez") + " ★ : " + deck.starters.length + "/3 titulaires.";
    el("show-count").textContent = full ? "✓" : deck.team.length + "/" + size;
    el("decks-fill").disabled = full;
    el("decks-clear").disabled = !deck.team.length;
    el("decks-play").hidden = !play;
    el("decks-play").disabled = !full;
    LuxShowcase.strip();
  }

  /* La partie attend ce deck : « Jouer avec ce deck » la lance (app.js, withDeck). */
  function open(m, then) {
    showHome();
    mode = MODES[m] ? m : mode;
    play = then || null;
    setHomeMenu(2);
    LuxShowcase.side("deck");
  }

  /* Les panneaux sont réécrits : le curseur du clavier retrouve sa place. */
  function keep(sel, act) {
    act();
    render();
    var b = el("decks-team").parentNode.querySelector(sel);
    if (b && !b.disabled) b.focus({ preventScroll: true });
  }

  function wire() {
    if (!el("decks-team")) return;
    el("decks-ok").addEventListener("click", function () { changeDeck(mode, LuxMenu.viewed.id); LuxShowcase.filter([]); });
    el("decks-fill").addEventListener("click", function () { fillDeck(mode); LuxShowcase.filter([]); });
    el("decks-play").addEventListener("click", function () { var go = play; setHomeMenu(1); if (go) go(); });
    el("decks-clear").addEventListener("click", function () {
      askConfirm({ title: "Vider le deck", text: "Retirer tous les champions du deck " + MODES[mode] + " ?", yes: "Vider", no: "Annuler", danger: true })
        .then(function (yes) { if (yes) { clearDeck(mode); render(); } });
    });
    el("decks-team").parentNode.addEventListener("click", function (e) {
      var b = e.target.closest("[data-look], [data-star], [data-mode], [data-roles]");
      if (!b) return;
      if (b.dataset.roles) LuxShowcase.filter(b.dataset.roles.split(" "));
      else if (b.dataset.look) keep('[data-look="' + b.dataset.look + '"]', function () { LuxShowcase.show(b.dataset.look); });
      else if (b.dataset.star) keep('[data-star="' + b.dataset.star + '"]', function () { toggleDeckStarter(mode, b.dataset.star); });
      else keep('[data-mode="' + b.dataset.mode + '"]', function () { mode = b.dataset.mode; LuxShowcase.filter([]); });
    });
  }

  window.LuxDecks = {
    open: open, render: render,
    leave: function () { play = null; },                 // menu quitté sans lancer la partie
    get team() { return loadDecks()[mode].team; }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();
})();
