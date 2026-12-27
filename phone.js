/* =========================================================================
   Luxeria — LuxPhone : interface téléphone
   -------------------------------------------------------------------------
   Mis en marche par device.js quand le jeu s'ouvre sur un téléphone. Il ajoute
   ce que phone.css ne peut pas dessiner : icônes des onglets, page Réglages
   directe, menu de partie. Aucune règle ici : chaque bouton appelle la même
   fonction que sur ordinateur.
   ========================================================================= */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };

  /* ---------- menus ---------- */

  function menus() {
    /* bibliothèque et terrains du joueur : un en-tête avec retour, comme les autres pages */
    [["tab-library", "Champions"], ["tab-maps", "Mes créations"]].forEach(function (k) {
      $(k[0]).insertAdjacentHTML("afterbegin", '<div class="p-head p-only"><button type="button" class="p-back" aria-label="Retour à l\'accueil"></button><b>' + k[1] + "</b></div>");
      $(k[0]).querySelector(".p-back").addEventListener("click", function () { $("nav-home").click(); });
    });
  }

  /* Ce qui change de place d'un appareil à l'autre (téléphone pliant). */
  function arrange() {
    var phone = LuxDevice.phone;
    document.querySelector(".monde-aide").textContent = phone ? "Touchez un lieu" : "Choisissez un lieu pour analyser son terrain.";
    /* partie : « à vous de jouer » et la consigne sur la même ligne, au-dessus des commandes */
    if (phone) $("hud-say").prepend($("hud-turn"), $("hud-hint"));
    else { $("hud-banner").prepend($("hud-turn")); $("hud-foot").prepend($("hud-hint")); }
    /* actions et « Annuler » : sous les pouces ; sinon à gauche, au-dessus des vues, et en haut à droite */
    if (phone) { $("hud-foot").append($("hud-bar")); $("hud-turnbtns").prepend($("undo-btn")); }
    else { $("hud-menu").before($("hud-bar")); $("hud-menu").children[0].after($("undo-btn")); }
    /* « Ajouter au deck » en bas de la page Champions, sous le pouce */
    if (phone) $("panel-champions").append($("decks-ok"));
    else $("show-strip").before($("decks-ok"));
  }

  /* Un texte plus long que sa place s'assombrit au bord du bas : on voit qu'il continue. */
  var LONG = ".dr-text, .champ-sheet";
  function fade(e) { e.classList.toggle("p-more", e.scrollHeight - e.clientHeight - e.scrollTop > 8); }
  function fades() { requestAnimationFrame(function () { document.querySelectorAll(LONG).forEach(fade); }); }
  function texts() {
    document.addEventListener("scroll", function (e) { if (e.target.matches && e.target.matches(LONG)) fade(e.target); }, { capture: true, passive: true });
    new MutationObserver(fades).observe($("draft-info"), { childList: true });
    new MutationObserver(function () { $("champ-sheet").scrollTop = 0; fades(); }).observe($("champ-name"), { childList: true });
    $("show-tabs").addEventListener("click", fades);
    addEventListener("resize", fades);
  }

  var built = false;
  function start() {
    if (!built && LuxDevice.phone) { built = true; menus(); texts(); }
    if (built) arrange();
  }

  window.LuxPhone = { start: start };
  start();
  document.addEventListener("luxeria:device", start);
})();
