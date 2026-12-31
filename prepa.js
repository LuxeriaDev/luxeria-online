/* =========================================================================
   Luxeria — « Préparer la partie » (affichage seulement)
   -------------------------------------------------------------------------
   Mode, terrain, équipes, adversaire ou nombre de joueurs : tout se choisit
   sur un seul écran, devant le lieu du combat. Rien ne se décide ici : au
   bouton doré, le choix part à launchGame() (app.js), qui lance la partie.
   Le dernier choix est gardé (luxeriaPrepa) : rejouer ne demande qu'un geste.

   LuxPrepa.open({ ai: true })     contre l'ordinateur ; sinon, sur le même écran
   LuxPrepa.open({ map: id })      ce terrain déjà choisi (« Mes créations ») : l'écran
                                   demande aussi contre qui
   ========================================================================= */
(function () {
  "use strict";

  var KEY = "luxeriaPrepa", AU_SORT = "*";
  var MODES = {
    classic: { name: "Objectif", size: "5 champions", text: "Détruisez l'objectif adverse." },
    rampage: { name: "Rampage", size: "3 champions", text: "Éliminez toute l'équipe adverse." },
    quad: { name: "4 équipes", size: "4 champions", text: "La dernière équipe debout gagne." }
  };
  var METHODS = {
    deck: { name: "Mon deck" }, free: { name: "Choix libre" }, draft: { name: "Draft" }, random: { name: "Au hasard" }
  };
  var LEVELS = {
    intermediaire: { name: "Intermédiaire", text: "Solide, mais il fait des erreurs." },
    confirme: { name: "Confirmé", text: "Il anticipe vos coups." }
  };

  var CONTRE = { ai: { name: "L'ordinateur" }, local: { name: "Un ami" } };      // sur le même écran

  var box, now = { mode: "classic", map: "map1", method: "free", level: "intermediaire", players: 2 }, ai = false, demande = false, front = 0;
  function el(id) { return document.getElementById(id); }
  function titre(m) { return m.name.charAt(0).toUpperCase() + m.name.slice(1); }

  function lire() {
    var v = {}; try { v = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
    if (MODES[v.mode]) now.mode = v.mode;
    if (METHODS[v.method]) now.method = v.method;
    if (LEVELS[v.level]) now.level = v.level;
    if (v.players >= 1 && v.players <= 4) now.players = v.players;
    if (typeof v.map === "string") now.map = v.map;
  }

  /* Ce qui va ensemble : un terrain fait pour le mode, un choix d'équipe possible. */
  function accorder() {
    var ids = mapIdsForMode(now.mode);
    if (now.map !== AU_SORT && ids.indexOf(now.map) < 0) now.map = ids[0] || AU_SORT;
    if (ai && now.method === "draft" && now.mode !== "quad") now.method = "free";
  }

  /* ---------------- dessin ---------------- */

  function dessin(mode) { var s = document.querySelector('#online-modes [data-mode="' + mode + '"] svg'); return s ? s.outerHTML : ""; }
  function boutons(list, chosen, cls) {
    return list.map(function (o) {
      var on = o.v === chosen;
      return '<button type="button" role="radio" data-v="' + o.v + '" aria-checked="' + on + '"' + (on ? "" : ' tabindex="-1"') + (cls ? ' class="' + cls + '"' : "") + ">" + o.h + "</button>";
    }).join("");
  }
  function groupe(id, name, list, chosen, hint, cls) {
    return '<section class="pr-groupe"><h3 id="' + id + '-t">' + name + '</h3><div class="pr-rangee ' + (cls || "") + '" role="radiogroup" data-g="' + id + '" aria-labelledby="' + id + '-t">' +
      boutons(list, chosen) + "</div>" + (hint ? "<p>" + hint + "</p>" : "") + "</section>";
  }
  function choix(table, keys) { return keys.map(function (k) { return { v: k, h: "<b>" + table[k].name + "</b>" }; }); }

  function aideEquipe() {
    if (now.method === "deck") return savedDeck(now.mode) ? "Votre équipe préparée." : "À composer d'abord, une seule fois.";
    if (now.method === "draft") return "Chacun choisit un champion à son tour.";
    if (now.method === "random") return "Les équipes sont tirées au sort.";
    return ai ? "Vous composez votre équipe." : "Chaque joueur compose son équipe.";
  }
  function regles() {
    var quad = now.mode === "quad", h = groupe("mode", "Mode de jeu", Object.keys(MODES).map(function (k) { return { v: k, h: dessin(k) + "<b>" + MODES[k].name + "</b><small>" + MODES[k].size + "</small>" }; }), now.mode, MODES[now.mode].text, "pr-modes");
    if (ai) h += groupe("level", "Ordinateur", choix(LEVELS, ["intermediaire", "confirme"]), now.level, LEVELS[now.level].text);
    else if (quad) h += groupe("players", "Joueurs sur cet écran", [1, 2, 3, 4].map(function (n) { return { v: n, h: "<b>" + n + "</b>" }; }), now.players, now.players === 4 ? "Quatre joueurs, à tour de rôle." : "L'ordinateur joue " + (now.players === 3 ? "la quatrième équipe." : "les " + (now.players === 2 ? "deux" : "trois") + " autres."));
    h += groupe("method", "Équipes", choix(METHODS, ai && !quad ? ["deck", "free", "random"] : ["deck", "free", "draft", "random"]), now.method, aideEquipe());
    var focus = document.activeElement && document.activeElement.closest && document.activeElement.closest("#prepa-regles [data-g], #prepa-contre"), g = focus && focus.dataset.g;
    el("prepa-regles").innerHTML = h;
    el("prepa-contre").innerHTML = demande ? boutons(choix(CONTRE, ["ai", "local"]), ai ? "ai" : "local") : "";
    if (g) { var b = box.querySelector('[data-g="' + g + '"] [aria-checked="true"]'); if (b) b.focus({ preventScroll: true }); }
  }

  function lieux() {
    var ids = mapIdsForMode(now.mode), host = el("prepa-lieux");
    if (ids.length < 2 && now.map === AU_SORT) now.map = ids[0];
    host.innerHTML = boutons(ids.map(function (id) {
      var m = GAME.maps[id], mine = isUserMap(id);
      return { v: id, h: (mine ? "<canvas></canvas>" : '<i style="background-image:url(vignette-' + LuxBoard.nameOf(id) + '.webp)"></i>') + "<b>" + esc(titre(m)) + "</b>" };
    }).concat(ids.length < 2 ? [] : { v: AU_SORT, h: '<i class="pr-sort"><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#ffe9a3" d="M24 4l17 9-17 9-17-9z"/><path fill="#f2ac2c" d="M7 13l17 9v22L7 34z"/><path fill="#c9801a" d="M41 13l-17 9v22l17-10z"/><path fill="#5d3305" d="M24 10l5 3-5 3-5-3zM13 22l3 1.700v4L13 26zM17 31l3 1.700v4L17 35zM31 26l4-2.300v4L31 30zM31 34l4-2.300v4L31 38z"/></svg></i><b>Au hasard</b>' }), now.map);
    host.querySelectorAll("button").forEach(function (b) { var c = b.querySelector("canvas"); if (c) LuxPlan.draw(c, GAME.maps[b.dataset.v], b.dataset.v); });
    voir();
  }
  /* la liste s'estompe du côté où il en reste */
  function suite() { var h = el("prepa-lieux"); h.classList.toggle("suite", h.scrollLeft + h.clientWidth < h.scrollWidth - 6); }
  /* le terrain choisi reste visible dans une longue liste */
  function voir() {
    var host = el("prepa-lieux"), b = host.querySelector('[aria-checked="true"]'); if (!b) return;
    host.scrollLeft = Math.max(0, b.offsetLeft - (host.clientWidth - b.offsetWidth) / 2);
    suite();
  }

  function fond() {
    var sort = now.map === AU_SORT, url = sort ? "monde.webp" : "vue-" + LuxBoard.nameOf(now.map) + ".webp", c = el("prepa-fond").children;
    if (c[front].dataset.url === url) return;
    var im = new Image();
    im.onload = function () {
      if ((now.map === AU_SORT ? "monde.webp" : "vue-" + LuxBoard.nameOf(now.map) + ".webp") !== url || c[front].dataset.url === url) return;
      front = 1 - front;
      c[front].style.backgroundImage = "url(" + url + ")"; c[front].dataset.url = url;
      c[front].classList.add("on"); c[1 - front].classList.remove("on");
    };
    im.src = url;
  }
  function nom() {
    var sort = now.map === AU_SORT, m = GAME.maps[now.map], l = !sort && window.LuxTerrains && LuxTerrains.lieux.find(function (o) { return o.id === now.map; });
    var e = el("prepa-nom"); if (e.dataset.v === now.map) return; e.dataset.v = now.map;
    e.innerHTML = "<strong>" + esc(sort ? "Au hasard" : titre(m)) + "</strong><p>" + esc(sort ? "Le terrain sera tiré au sort." : l ? l.phrase : "Votre terrain · " + m.cols + " × " + m.rows + " cases") + "</p>";
  }

  var GO = { free: "Choisir les champions", draft: "Commencer la draft", random: "Combattre" };
  function peindre(what) {
    accorder();
    box.classList.toggle("demande", demande);
    el("prepa-titre").textContent = demande ? "Préparer la partie" : ai ? "Contre l'ordinateur" : "Sur le même écran";
    regles();
    if (what !== "regles") lieux();
    nom(); fond();
    el("prepa-go").textContent = now.method === "deck" ? savedDeck(now.mode) ? "Jouer avec mon deck" : "Composer mon deck" : GO[now.method];
  }

  /* ---------------- gestes ---------------- */

  function choisir(g, v) {
    if (g === "contre") { if (ai !== (v === "ai")) { ai = !ai; peindre("regles"); } return; }
    if (g === "players") v = +v;
    if (now[g] === v) return;
    now[g] = v;
    peindre(g === "mode" ? "" : "regles");
    if (g === "map") {
      el("prepa-lieux").querySelectorAll("button").forEach(function (b) { var on = b.dataset.v === v; b.setAttribute("aria-checked", on); b.tabIndex = on ? 0 : -1; });
      voir();
    }
  }
  function aller() {
    var ids = mapIdsForMode(now.mode), map = now.map === AU_SORT ? ids[Math.floor(Math.random() * ids.length)] : now.map;
    if (!GAME.maps[map]) return;
    try { localStorage.setItem(KEY, JSON.stringify(now)); } catch (e) {}
    box.close();
    hideHome();
    launchGame({ ai: ai, mode: now.mode, map: map, method: now.method, level: now.level, players: now.players });
  }
  function open(o) {
    o = o || {};
    lire();
    demande = !!o.map;
    ai = demande ? selectedGameMode !== "local" : !!o.ai;
    if (o.map && GAME.maps[o.map]) { now.map = o.map; if (!mapFitsMode(GAME.maps[o.map], now.mode)) now.mode = mapFitsMode(GAME.maps[o.map], "quad") ? "quad" : "classic"; }
    if (!box.open) box.showModal();
    peindre();
    el("prepa-go").focus({ preventScroll: true });
  }

  function init() {
    box = el("prepa-dialog"); if (!box) return;
    el("prepa-go").addEventListener("click", aller);
    el("prepa-lieux").addEventListener("scroll", suite, { passive: true });
    el("prepa-retour").addEventListener("click", function () { box.close(); });
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[role=radio]"); if (!b) return;
      choisir(b.parentNode.dataset.g, b.dataset.v);
    });
    /* flèches : d'un choix à l'autre dans un groupe */
    box.addEventListener("keydown", function (e) {
      e.stopPropagation();
      var b = e.target.closest && e.target.closest("[role=radio]"), d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
      if (!b || !d) return;
      e.preventDefault();
      var g = b.parentNode.dataset.g, all = Array.prototype.slice.call(b.parentNode.children), n = all[(all.indexOf(b) + d + all.length) % all.length];
      choisir(g, n.dataset.v);
      n = box.querySelector('[data-g="' + g + '"] [aria-checked="true"]'); if (n) n.focus({ preventScroll: true });
    });
  }

  window.LuxPrepa = { open: open, get isOpen() { return !!box && box.open; } };
  if (typeof document !== "undefined") { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init(); }
})();
