/* =========================================================================
   Luxeria — LuxDevice : sur quel appareil le jeu est-il ouvert ?
   -------------------------------------------------------------------------
   Chargé dans <head>, avant tout affichage. Il pose data-device sur <html>
   ("phone", "tablet" ou "pc") et la classe « phone » sur un téléphone, que
   suivent phone.css et phone.js. Rien à régler, rien à choisir : l'ordinateur
   et la tablette gardent l'interface d'origine.
   Le jeu se joue à l'horizontale : téléphone ou tablette tenu debout, la
   classe « upright » montre #turn-screen, qui demande de tourner l'appareil.
   ========================================================================= */
(function () {
  "use strict";

  var root = document.documentElement;

  function says(q) { return !!window.matchMedia && matchMedia(q).matches; }

  function detect() {
    var ua = navigator.userAgent || "", hint = navigator.userAgentData;
    var small = Math.min(screen.width, screen.height), large = Math.max(screen.width, screen.height);
    /* doigt comme pointeur principal ; l'iPad se présente comme un Mac */
    var touch = says("(pointer: coarse)") || navigator.maxTouchPoints > 1 && !says("(any-pointer: fine)");
    var mobile = /iPhone|iPod|Android.+Mobile|Windows Phone/i.test(ua) || !!(hint && hint.mobile);
    if (!touch && !mobile) return "pc";
    /* un téléphone pliant ouvert a la place d'une tablette */
    if (small >= 600) return "tablet";
    /* « Version pour ordinateur » demandée dans le navigateur : on la respecte */
    if (document.readyState !== "loading" && window.innerWidth > large * 1.12) return "pc";
    return "phone";
  }

  /* Tenu debout ? Une tablette couchée dont l'écran est partagé en deux ne l'est pas. */
  function held(kind) {
    if (kind === "pc" || window.innerHeight <= window.innerWidth * 1.05) return false;
    var way = screen.orientation && screen.orientation.type || "";
    return kind === "phone" || way.indexOf("landscape") < 0;
  }

  var LuxDevice = {
    kind: "", phone: false, touch: false,
    upright: false,
    update: function () {
      var kind = detect();
      LuxDevice.upright = held(kind);
      root.classList.toggle("upright", LuxDevice.upright);
      if (kind === LuxDevice.kind) return;
      LuxDevice.kind = kind;
      LuxDevice.phone = kind === "phone";
      LuxDevice.touch = kind !== "pc";
      root.setAttribute("data-device", kind);
      root.classList.toggle("phone", LuxDevice.phone);
      document.dispatchEvent(new CustomEvent("luxeria:device", { detail: kind }));
    }
  };
  window.LuxDevice = LuxDevice;
  LuxDevice.update();
  /* pliage, changement d'écran, version pour ordinateur */
  document.addEventListener("DOMContentLoaded", LuxDevice.update);
  window.addEventListener("resize", LuxDevice.update);

  /* Android : en plein écran, le jeu se couche de lui-même, même si la rotation du téléphone est bloquée. */
  function canLock() { return LuxDevice.touch && document.fullscreenEnabled && !!(screen.orientation && screen.orientation.lock); }
  document.addEventListener("fullscreenchange", function () {
    if (document.fullscreenElement && canLock()) screen.orientation.lock("landscape").catch(function () {});
  });
  document.addEventListener("DOMContentLoaded", function () {
    var full = canLock() && document.getElementById("turn-full");
    if (!full) return;
    full.hidden = false;
    full.addEventListener("click", function () { root.requestFullscreen().catch(function () {}); });
  });
})();
