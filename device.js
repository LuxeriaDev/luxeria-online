/* =========================================================================
   Luxeria — LuxDevice : le même affichage sur tous les appareils
   -------------------------------------------------------------------------
   Chargé dans <head>, avant tout affichage. Tout le monde a l'interface du
   téléphone (classe « phone » sur <html>, phone.css et phone.js). Elle est
   dessinée pour un petit écran couché : sur ordinateur et tablette, la page
   s'ouvre donc dans un cadre à cette taille, agrandi pour remplir la fenêtre.
   Sur un téléphone il n'y a pas de cadre.
   data-device dit toujours sur quoi l'on joue ("phone", "tablet" ou "pc") :
   souris ou doigt, finesse des images.
   Le jeu se joue à l'horizontale : téléphone ou tablette tenu debout, la
   classe « upright » montre #turn-screen, qui demande de tourner l'appareil.
   ========================================================================= */
(function () {
  "use strict";

  var root = document.documentElement;
  /* la page qui tient le cadre, si le jeu est dedans */
  var host = null;
  try { if (window.parent !== window && window.parent.LuxFrame) host = window.parent; } catch (e) { host = null; }
  var view = host || window;

  function says(q) { return !!window.matchMedia && matchMedia(q).matches; }

  function detect() {
    var ua = navigator.userAgent || "", hint = navigator.userAgentData;
    var small = Math.min(screen.width, screen.height);
    /* doigt comme pointeur principal ; l'iPad se présente comme un Mac */
    var touch = says("(pointer: coarse)") || navigator.maxTouchPoints > 1 && !says("(any-pointer: fine)");
    var mobile = /iPhone|iPod|Android.+Mobile|Windows Phone/i.test(ua) || !!(hint && hint.mobile);
    if (!touch && !mobile) return "pc";
    /* un téléphone pliant ouvert a la place d'une tablette */
    return small >= 600 ? "tablet" : "phone";
  }

  /* Tenu debout ? Une tablette couchée dont l'écran est partagé en deux ne l'est pas. */
  function held(kind) {
    if (kind === "pc" || view.innerHeight <= view.innerWidth * 1.05) return false;
    var way = screen.orientation && screen.orientation.type || "";
    return kind === "phone" || way.indexOf("landscape") < 0;
  }

  var LuxDevice = {
    kind: "", touch: false, upright: false,
    phone: true,                              // l'interface du téléphone, partout
    zoom: 1,                                  // agrandissement du cadre
    /* finesse d'une image : celle de l'écran, plafonnée, agrandissement compris.
       max : millions de points à ne pas dépasser, car un écran 4K en demande quatre fois plus qu'un Full HD */
    ratio: function (cap, max) {
      var r = Math.min(window.devicePixelRatio || 1, cap) * LuxDevice.zoom;
      return max ? Math.min(r, Math.sqrt(max * 1e6 / Math.max(1, window.innerWidth * window.innerHeight))) : r;
    },
    update: function () {
      var kind = detect();
      LuxDevice.upright = held(kind);
      LuxDevice.zoom = host ? host.LuxFrame.zoom : 1;
      root.classList.toggle("upright", LuxDevice.upright);
      if (kind === LuxDevice.kind) return;
      LuxDevice.kind = kind;
      LuxDevice.touch = kind !== "pc";
      root.setAttribute("data-device", kind);
      root.classList.toggle("phone", true);
      document.dispatchEvent(new CustomEvent("luxeria:device", { detail: kind }));
    }
  };
  window.LuxDevice = LuxDevice;
  LuxDevice.update();
  /* pliage, changement d'écran */
  document.addEventListener("DOMContentLoaded", LuxDevice.update);
  window.addEventListener("resize", LuxDevice.update);

  /* ---------- le cadre ---------- */

  var TALL = 460;                             // hauteur d'un grand téléphone couché : tous les réglages « petit écran » s'appliquent

  /* Taille du jeu et agrandissement pour une fenêtre donnée. Trop étroite, elle garde des bandes en haut et en bas. */
  function frameFor(w, h, upright) {
    if (upright) return { w: w, h: h, zoom: Math.max(1, w / 390) };
    var bh = Math.min(h, w * 3 / 4), zoom = Math.max(1, bh / TALL);
    zoom = Math.min(zoom, w / 568, bh / 320);
    return { w: w, h: bh, zoom: zoom };
  }

  function openFrame() {
    var F = window.LuxFrame = { zoom: 1, sizeFor: frameFor }, box = null;
    function fit() {
      if (!box) return;
      var s = frameFor(window.innerWidth, window.innerHeight, LuxDevice.upright), W = Math.round(s.w / s.zoom), H = Math.round(s.h / s.zoom);
      var same = box.style.width === W + "px" && box.style.height === H + "px" && F.zoom !== s.zoom;
      F.zoom = s.zoom;
      box.style.width = W + "px"; box.style.height = H + "px";
      box.style.transform = "translate(0px, " + Math.round((window.innerHeight - s.h) / 2) + "px) scale(" + s.w / W + ", " + s.h / H + ")";
      if (same && box.contentWindow) box.contentWindow.dispatchEvent(new Event("resize"));      // même forme, autre taille : la finesse des images change
    }
    function focus() { if (box && document.activeElement !== box) box.focus(); }
    /* La suite de la page est lue comme du texte, jamais exécutée : le jeu ne tourne que dans le cadre.
       L'adresse du cadre diffère de celle de la page, sinon le navigateur refuserait de l'ouvrir. */
    var path = /\/index\.html$/.test(location.pathname) ? location.pathname.slice(0, -10) : location.pathname.replace(/[^\/]*$/, "") + "index.html";
    document.write('<body style="margin:0;overflow:hidden;background:#071c30"><iframe id="lux-frame" title="Luxeria" allow="fullscreen; clipboard-write; web-share; screen-wake-lock" allowfullscreen style="position:absolute;left:0;top:0;border:0;transform-origin:0 0"></iframe><plaintext id="lux-rest" style="display:none">');
    box = document.getElementById("lux-frame");
    fit();
    box.addEventListener("load", focus);
    box.src = path + location.search;
    if (location.search) try { history.replaceState(null, "", location.pathname); } catch (e) {}      // une invitation ne sert qu'une fois
    document.addEventListener("DOMContentLoaded", function () { var rest = document.getElementById("lux-rest"); if (rest) rest.remove(); });
    window.addEventListener("resize", fit);
    window.addEventListener("focus", focus);
    window.addEventListener("keydown", focus);
  }

  /* Dans le cadre, le plein écran est celui de la page entière. */
  function shareFull() {
    var top = host.document, R = top.documentElement;
    function own(o, k, get) { Object.defineProperty(o, k, { configurable: true, get: get }); }
    own(document, "fullscreenElement", function () { return top.fullscreenElement || null; });
    own(document, "fullscreenEnabled", function () { return !!top.fullscreenEnabled; });
    document.exitFullscreen = function () { return top.exitFullscreen(); };
    root.requestFullscreen = R.requestFullscreen && function () { return R.requestFullscreen(); };
    root.webkitRequestFullscreen = R.webkitRequestFullscreen && function () { return R.webkitRequestFullscreen(); };
    function tell() { document.dispatchEvent(new Event("fullscreenchange")); }
    top.addEventListener("fullscreenchange", tell);
    window.addEventListener("pagehide", function () { top.removeEventListener("fullscreenchange", tell); });
  }

  if (host) shareFull();
  else if (LuxDevice.kind !== "phone") { openFrame(); return; }
  else document.addEventListener("luxeria:device", function () { if (LuxDevice.kind !== "phone") location.reload(); });      // téléphone déplié : le cadre devient utile, la partie est gardée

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
