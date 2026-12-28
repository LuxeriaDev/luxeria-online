/* =========================================================================
   Luxeria — réglages du joueur : qualité de l'image
   -------------------------------------------------------------------------
   Le même choix est proposé dans les Réglages et pendant la partie.
   Enregistré sur l'appareil ; « Auto » suit ce que l'appareil sait afficher.
   ========================================================================= */
(function () {
  "use strict";

  function choix() { try { var v = localStorage.getItem("luxeriaRendu"); return LuxRender.PROFILS[v] ? v : ""; } catch (e) { return ""; } }
  function liste() { return [["", "Auto"]].concat(LuxRender.ORDRE.map(function (k) { return [k, LuxRender.PROFILS[k].nom]; })); }

  function montre() {
    var v = choix();
    document.querySelectorAll("[data-rendu]").forEach(function (b) { b.classList.toggle("active", b.dataset.rendu === v); b.setAttribute("aria-pressed", b.dataset.rendu === v); });
    document.querySelectorAll("[data-rendu-liste]").forEach(function (s) { s.value = v; });
  }
  function prends(v) {
    LuxView.profile(v);
    if (window.LuxMenu && LuxMenu.profile) LuxMenu.profile();
    montre();
  }

  function init() {
    var boite = document.querySelector("[data-rendu-boutons]");
    if (!window.LuxRender || !window.LuxView) return;
    liste().forEach(function (k) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "setting-option"; b.dataset.rendu = k[0]; b.textContent = k[1];
      b.addEventListener("click", function () { prends(k[0]); });
      if (boite) boite.appendChild(b);
    });
    document.querySelectorAll("[data-rendu-liste]").forEach(function (s) {
      s.innerHTML = liste().map(function (k) { return '<option value="' + k[0] + '">' + k[1] + "</option>"; }).join("");
      s.addEventListener("change", function () { prends(s.value); s.blur(); });
    });
    montre();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
