/* =========================================================================
   Luxeria — « Mes créations » et l'éditeur de terrain (affichage seulement)
   -------------------------------------------------------------------------
   app.js crée, copie, renomme, enregistre et efface les terrains ; ici on les
   montre et on relie les boutons.

   LuxPlan.draw(canvas, terrain, id)  n'importe quel terrain vu de haut, dans les
                                      couleurs de son monde, murs compris
   LuxCreations.render()              la page « Mes créations »
   LuxCreations.editor()              la barre de l'éditeur (appelée par hud3d.js)
   ========================================================================= */
(function () {
  "use strict";

  var MONDES = { vallee: "Vallée", royaume: "Royaume", foret: "Forêt", arene: "Arène" };
  function el(id) { return document.getElementById(id); }
  function titre(m) { return m.name.charAt(0).toUpperCase() + m.name.slice(1); }

  /* ---------------- plan d'un terrain ---------------- */

  function teinte(n, k) {
    var t = k > 0 ? 255 : 0, a = Math.abs(k || 0);
    return "rgb(" + [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { return Math.round(v + (t - v) * a); }).join() + ")";
  }
  function dans(list, x, y) { return (list || []).some(function (c) { return c && c[0] === x && c[1] === y; }); }

  function draw(c, m, id) {
    var T = LuxBoard.theme(id), S = 36, B = 20, W = m.cols * S + B * 2, H = m.rows * S + B * 2 + 10, g;
    c.width = W; c.height = H; g = c.getContext("2d");
    function poly(p, fill) { g.beginPath(); p.forEach(function (q, i) { if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath(); g.fillStyle = fill; g.fill(); }
    function dalle(x, y, w, h, k, fill) { poly([[x + k, y], [x + w - k, y], [x + w, y + k], [x + w, y + h - k], [x + w - k, y + h], [x + k, y + h], [x, y + h - k], [x, y + k]], fill); }
    /* le socle : tranche de terre, puis bordure */
    dalle(2, 12, W - 4, H - 12, 14, teinte(T.soil, -0.45)); dalle(2, 2, W - 4, H - 12, 14, teinte(T.lip, -0.1)); dalle(8, 8, W - 16, H - 24, 10, teinte(T.soil, -0.2));
    g.translate(B, B);
    var x, y, px, py;
    for (y = 0; y < m.rows; y++) for (x = 0; x < m.cols; x++) {
      px = x * S; py = y * S;
      var grain = ((x * 73 + y * 151) % 17) / 17 * 0.1 - 0.05;
      if (dans(m.voidCells, x, y)) {
        g.fillStyle = "#05070f"; g.fillRect(px, py, S, S);
        poly([[px, py], [px + S, py], [px + S - 7, py + 9], [px + 7, py + 9]], teinte(T.soil, -0.35));      // la paroi du fond, éclairée
        continue;
      }
      g.fillStyle = teinte((x + y) % 2 ? T.b : T.a, grain); g.fillRect(px + 0.5, py + 0.5, S - 1, S - 1);
      g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(px + 1, py + 1, S - 2, 2.5);
      g.fillStyle = "rgba(0,0,0,.22)"; g.fillRect(px + 1, py + S - 3.5, S - 2, 2.5);
      if (m.tiles[y] && m.tiles[y][x] === 1) { dalle(px + 2, py + 2, S - 4, S - 4, 7, teinte(T.rock, -0.25)); dalle(px + 5, py + 3, S - 10, S - 13, 6, teinte(T.rock, 0.25)); }
    }
    /* zones de départ : une nappe de couleur, un liseré sur leur contour */
    ["A", "B", "C", "D"].forEach(function (p) {
      var z = m.startZones && m.startZones[p] || []; if (!z.length || p > "B" && !mapFitsMode(m, "quad")) return;
      g.fillStyle = TEAM_COLORS[p]; g.globalAlpha = 0.42; z.forEach(function (q) { if (!dans(m.voidCells, q[0], q[1])) g.fillRect(q[0] * S, q[1] * S, S, S); }); g.globalAlpha = 1;
      g.strokeStyle = TEAM_COLORS[p]; g.lineWidth = 4; g.lineCap = "square"; g.beginPath();
      z.forEach(function (q) {
        var a = q[0] * S, b = q[1] * S;
        if (!dans(z, q[0], q[1] - 1)) { g.moveTo(a, b); g.lineTo(a + S, b); }
        if (!dans(z, q[0], q[1] + 1)) { g.moveTo(a, b + S); g.lineTo(a + S, b + S); }
        if (!dans(z, q[0] - 1, q[1])) { g.moveTo(a, b); g.lineTo(a, b + S); }
        if (!dans(z, q[0] + 1, q[1])) { g.moveTo(a + S, b); g.lineTo(a + S, b + S); }
      });
      g.stroke();
    });
    /* cases à effet : même dessin que sur le plateau, reconnaissable en tout petit */
    function effet(list, base, clair, signe) {
      (list || []).forEach(function (q) {
        if (dans(m.voidCells, q[0], q[1])) return;
        px = q[0] * S; py = q[1] * S; dalle(px + 2, py + 2, S - 4, S - 4, 6, base);
        var h = g.createRadialGradient(px + S / 2, py + S / 2, 2, px + S / 2, py + S / 2, S * 0.62); h.addColorStop(0, clair); h.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = h; g.fillRect(px + 2, py + 2, S - 4, S - 4);
        signe(px + S / 2, py + S / 2);
      });
    }
    effet(m.fireCells, "#4a1606", "rgba(255,120,30,.95)", function (a, b) {
      poly([[a, b - 14], [a + 9, b - 1], [a + 7, b + 10], [a, b + 13], [a - 7, b + 10], [a - 9, b - 1], [a - 4, b - 5]], "#ff8a2a"); poly([[a + 1, b - 4], [a + 5, b + 4], [a + 2, b + 11], [a - 3, b + 11], [a - 5, b + 4]], "#ffe9a0");
    });
    effet(m.healCells, "#0b4a30", "rgba(60,220,140,.75)", function (a, b) { g.fillStyle = "#e9fff3"; g.fillRect(a - 4, b - 11, 8, 22); g.fillRect(a - 11, b - 4, 22, 8); });
    effet(m.speedCells, "#0b3c66", "rgba(70,180,255,.8)", function (a, b) { [-7, 3].forEach(function (d) { poly([[a - 10, b + d + 8], [a, b + d - 3], [a + 10, b + d + 8], [a + 10, b + d + 3], [a, b + d - 9], [a - 10, b + d + 3]], "#e6f7ff"); }); });
    /* murs : une pierre posée sur l'arête, avec son ombre */
    (m.edgesWalls || []).forEach(function (k) {
      var q = k.split("-").map(function (s) { return s.split(",").map(Number); }), v = q[0][1] === q[1][1], a, b, w, h;
      if (v) { a = Math.max(q[0][0], q[1][0]) * S - 5; b = q[0][1] * S; w = 10; h = S; } else { a = q[0][0] * S; b = Math.max(q[0][1], q[1][1]) * S - 6; w = S; h = 10; }
      g.fillStyle = "rgba(0,0,0,.38)"; g.fillRect(a + 2, b + 4, w, h + 2);
      dalle(a - 1, b, w + 2, h + 3, 3, teinte(T.w, -0.42)); dalle(a - 1, b - 3, w + 2, h + 1, 3, teinte(T.w, 0.28));
      g.fillStyle = teinte(T.w2, 0.1); if (v) g.fillRect(a + w / 2 - 1.5, b + 4, 3, h - 10); else g.fillRect(a + 6, b + h / 2 - 4, w - 12, 3);
    });
  }

  /* ---------------- la page ---------------- */

  function trait(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'; }
  function picto(cls, geste, name, m, d) { return '<button type="button" class="cr-picto ' + cls + '" data-do="' + geste + '" title="' + name + '" aria-label="' + name + " " + esc(titre(m)) + '">' + trait(d) + "</button>"; }

  function carte(id) {
    var m = GAME.maps[id], mine = isUserMap(id), bad = mapProblem(m);
    return '<article class="cr-carte" data-map="' + esc(id) + '"><canvas role="img" aria-label="Plan de ' + esc(titre(m)) + '"></canvas><h3>' + esc(titre(m)) + "</h3>" +
      '<p' + (bad ? ' class="cr-souci">' + esc(bad.replace(/^Terrain injouable : /, "Pas encore jouable : ")) : ">" + (mapFitsMode(m, "quad") ? "4 équipes" : "Objectif et Rampage") + " · " + MONDES[LuxBoard.nameOf(id)]) + "</p>" +
      '<div class="cr-actions"><button type="button" class="cr-jouer" data-do="jouer"' + (bad ? " disabled" : "") + '>Jouer</button><button type="button" data-do="modifier">' + (mine ? "Modifier" : "Copier") + "</button>" + picto("", "exporter", "Exporter", m, "M12 15V4M8 8l4-4 4 4M6 12H4.500v8h15v-8H18") +
      (mine ? picto("cr-supprimer", "supprimer", "Supprimer", m, "M5 7h14M10 4h4M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5") : "") + "</div></article>";
  }
  function render() {
    var host = el("map-gallery"), all = Object.keys(GAME.maps), mine = all.filter(isUserMap);
    host.innerHTML = '<section aria-labelledby="cr-t1"><h2 id="cr-t1">Mes terrains</h2><div class="cr-grille"><button type="button" class="cr-neuf" data-do="creer"><i aria-hidden="true"></i><b>Créer un terrain</b><small>Murs, feu, soin, vitesse et vide</small></button>' + mine.map(carte).join("") + "</div></section>" +
      '<section aria-labelledby="cr-t2"><h2 id="cr-t2">Terrains du jeu</h2><p>Copiez-en un pour le transformer : l\'original ne change pas.</p><div class="cr-grille">' + all.filter(function (id) { return !isUserMap(id); }).map(carte).join("") + "</div></section>";
    host.querySelectorAll(".cr-carte").forEach(function (c) { draw(c.querySelector("canvas"), GAME.maps[c.dataset.map], c.dataset.map); });
  }

  /* ---------------- la barre de l'éditeur ---------------- */

  var AIDE = {
    wall: "Touchez le bord d'une case.", fireCells: "1 PV perdu à chaque passage.", healCells: "1 PV rendu à qui s'y arrête.",
    speedCells: "Double le déplacement restant.", voidCells: "Personne ne passe, les attaques oui."
  };
  var vu = "";
  function editor() {
    var m = GAME.map, id = GAME.activeMap, P = window.LuxView && LuxView.play, bad = mapProblem(m), monde = LuxBoard.nameOf(id), sig = [id, m.name, P && P.brush, bad, monde, editMirror, editUndo.length > 0].join("|");
    if (sig === vu) return; vu = sig;
    el("ed-nom").innerHTML = "<b>" + esc(titre(m)) + "</b><small>" + esc(bad ? bad.replace(/^Terrain injouable : /, "Pas encore jouable : ") : P && AIDE[P.brush] || "") + "</small>";
    el("ed-nom").classList.toggle("souci", !!bad);
    document.querySelectorAll("#ed-pinceaux [data-brush]").forEach(function (b) { b.setAttribute("aria-checked", String(!!P && P.brush === b.dataset.brush)); });
    document.querySelectorAll("#ed-mondes [data-monde]").forEach(function (b) { b.setAttribute("aria-checked", String(b.dataset.monde === monde)); });
    el("ed-miroir").setAttribute("aria-checked", String(editMirror));
    el("ed-annuler").disabled = !editUndo.length;
    el("ed-jouer").disabled = !!bad;
  }

  function init() {
    if (!el("map-gallery") || !window.LuxBoard) return;
    el("map-gallery").addEventListener("click", function (e) {
      var b = e.target.closest("[data-do]"), c = b && b.closest("[data-map]"), id = c && c.dataset.map; if (!b) return;
      if (b.dataset.do === "creer") createNewTerrain();
      else if (b.dataset.do === "jouer") confirmDropGame().then(function (ok) { if (ok) LuxPrepa.open({ map: id }); });
      else if (b.dataset.do === "modifier") editTerrain(id);
      else if (b.dataset.do === "exporter") exportMapJson(id);
      else deleteTerrain(id);
    });
    el("maps-import").addEventListener("click", importMapJson);
    el("hud-edit").addEventListener("click", function (e) {
      var b = e.target.closest("button"), id = GAME.activeMap; if (!b) return;
      if (b.dataset.brush) LuxView.play.brush = b.dataset.brush;
      else if (b.dataset.monde) { GAME.map.monde = b.dataset.monde; saveUserMap(id); renderBoard(); }
      else if (b.id === "ed-miroir") editMirror = !editMirror;
      else if (b.id === "ed-annuler") undoEdit();
      else if (b.id === "ed-nom") { renameTerrain(id); return; }
      else if (b.id === "ed-vue") LuxView.set("top");
      else if (b.id === "ed-retour") { leaveEditor(); return; }
      else if (b.id === "ed-jouer") { leaveEditor(); LuxPrepa.open({ map: id }); return; }
      editor();
    });
  }

  window.LuxPlan = { draw: draw };
  window.LuxCreations = { render: render, editor: editor };
  if (typeof document !== "undefined") { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init(); }
})();
