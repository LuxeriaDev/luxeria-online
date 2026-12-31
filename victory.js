/* =========================================================================
   Luxeria — LuxVictory : la fin de partie
   -------------------------------------------------------------------------
   Affichage seulement. app.js donne le bilan (matchSummary) dès que la partie
   est gagnée ; game3d.js joue la cinématique sur le terrain et annonce chaque
   étape ; ce fichier pose les textes puis le bilan. Le perdant a sa propre
   cinématique (demande de l'utilisateur) : les vainqueurs, puis son équipe qui se
   relève. S.lose est son équipe ; S.out : à 4 équipes, les autres jouent encore.
   ========================================================================= */
(function () {
  "use strict";

  var box = document.getElementById("win-overlay"), panel = box.querySelector(".win-box");
  var STEPS = ["blow", "fall", "fly", "hero", "team", "taunt", "rise", "rest"];
  /* Le meilleur de l'équipe perdante relève les siens. */
  var AGAIN = {
    braut: "On se relève. On y retourne.", abyss: "Je suis encore debout.", jay: "On apprend, et on recommence.",
    prince: "Ce n'était pas la dernière note.", koga: "On respire, et on repart.", vini: "Relevez-vous. Ce n'est pas fini.",
    xixz: "Restons unis. On recommence.", ad: "Je vous soigne, et on repart.", cazou: "La prochaine fois, je mène le jeu.", scrab: "Ils ne gagneront pas deux fois."
  };
  var live = false;                                   // la partie a été vue en cours : on joue la cinématique
  var shown = null, step = "", rescue = 0;
  var $ = function (id) { return document.getElementById(id); };

  function plural(n, word) { return "<b>" + n + "</b> " + word + (n > 1 ? "s" : ""); }
  function numbers(f) { return "<li>" + plural(f.d, "dégât") + "</li><li>" + plural(f.h, "soin") + "</li><li>" + plural(f.k, "élimination") + "</li>"; }
  function photo(t) {
    return '<span class="win-pic">' + (t.avatar ? '<svg viewBox="0 0 68 68" aria-hidden="true"><use href="#avatar-' + esc(t.avatar) + '"/></svg>' : t.bot && (t.number || !t.of) ? t.number || "?" : esc(t.name.charAt(0))) + "</span>";
  }
  function color(p) { return "--team:var(--team-" + p.toLowerCase() + ")"; }

  /* Deux équipes : barres face à face. Quatre équipes : une ligne par équipe. */
  function compare(S) {
    var rows = [["d", "Dégâts"], ["h", "Soins"], ["k", "Éliminations"]];
    if (S.teams.length === 2) {
      var A = S.teams[0], B = S.teams[1];
      return '<div class="win-names"><b style="' + color(A.team) + '">' + esc(A.name) + '</b><b style="' + color(B.team) + '">' + esc(B.name) + "</b></div>" + rows.map(function (r) {
        var a = A[r[0]], b = B[r[0]], max = Math.max(a, b, 1);
        return '<div class="win-duel"><b>' + a + "</b><span>" + r[1] + "</span><b>" + b + '</b><i style="' + color(A.team) + ";--k:" + a / max + '"></i><i style="' + color(B.team) + ";--k:" + b / max + '"></i></div>';
      }).join("");
    }
    var top = rows.map(function (r) { return Math.max.apply(null, S.teams.map(function (t) { return t[r[0]]; }).concat(1)); });
    return '<table class="win-quad"><thead><tr><th scope="col">Équipe</th>' + rows.map(function (r) { return '<th scope="col">' + r[1] + "</th>"; }).join("") + "</tr></thead><tbody>" + S.teams.map(function (t) {
      return '<tr style="' + color(t.team) + '"' + (t.team === S.winner ? ' class="first"' : "") + '><th scope="row">' + esc(t.name) + "</th>" + rows.map(function (r, i) { return "<td><b>" + t[r[0]] + '</b><i style="--k:' + t[r[0]] / top[i] + '"></i></td>'; }).join("") + "</tr>";
    }).join("") + "</tbody></table>";
  }

  function fill(S) {
    box.classList.toggle("lost", !!S.lose);
    if (S.lose) { fillLost(S); return; }
    var W = S.teams.filter(function (t) { return t.team === S.winner; })[0], star = S.best, hero = star && charById(star.id);
    box.style.setProperty("--team", W ? "var(--team-" + W.team.toLowerCase() + ")" : "#c5d3e8");
    box.classList.toggle("quad", S.teams.length > 2);
    $("win-head").innerHTML = (W ? photo(W) : "") + '<h2 id="win-title"' + (W && W.name.length > 9 ? ' class="long"' : "") + ">" + (W ? "<small>Victoire " + (W.of || "de") + "</small> " + esc(W.name) : "Match nul") + "</h2>";
    box.querySelector(".win-text").innerHTML = esc(S.how) + "<b>Partie de " + S.rounds + " manche" + (S.rounds > 1 ? "s" : "") + "</b>";
    $("win-star").innerHTML = hero ? "<small>Champion du match</small><strong>" + esc(hero.name) + "</strong><ul>" + numbers(star) + "</ul>" : "";
    $("win-score").innerHTML = compare(S);
    $("win-hero").innerHTML = hero ? "<small>Champion du match</small><strong>" + esc(hero.name) + "</strong><ul>" + numbers(star) + "</ul>" : "";
    $("win-cry").innerHTML = W ? "<small>Victoire " + (W.of || "de") + "</small><strong" + (W.name.length > 9 ? ' class="long"' : "") + ">" + esc(W.name) + "</strong>" : "";
  }

  /* Bilan du perdant : aux couleurs de son équipe, avec son meilleur champion. */
  function fillLost(S) {
    var by = function (p) { return S.teams.filter(function (t) { return t.team === p; })[0]; };
    var L = by(S.lose), W = by(S.winner), star = S.best, hero = star && charById(star.id), sum = "</strong><ul>" + (star ? numbers(star) : "") + "</ul>";
    box.style.setProperty("--team", "var(--team-" + L.team.toLowerCase() + ")");
    box.classList.toggle("quad", S.teams.length > 2);
    $("win-head").innerHTML = photo(L) + '<h2 id="win-title"><small>' + esc(L.name) + "</small> Défaite</h2>";
    box.querySelector(".win-text").innerHTML = esc(S.how) + "<b>" + (S.out ? "Les autres équipes jouent encore." : (W ? "Victoire " + (W.of || "de") + " " + esc(W.name) + ", " : "") + S.rounds + " manche" + (S.rounds > 1 ? "s" : "")) + "</b>";
    $("win-star").innerHTML = hero ? "<small>Votre meilleur champion</small><strong>" + esc(hero.name) + sum : "";
    $("win-score").innerHTML = compare(S);
    $("win-hero").innerHTML = "<strong>Défaite</strong><p>" + (hero ? "<b>" + esc(hero.name) + " :</b> " : "") + esc(hero && AGAIN[hero.id] || "On se relève, et on recommence.") + "</p>";
    $("win-cry").innerHTML = W ? '<span style="' + color(W.team) + '"><small>' + (S.out ? "Éliminé par" : "Victoire " + (W.of || "de")) + "</small><strong" + (W.name.length > 9 ? ' class="long"' : "") + ">" + esc(W.name) + "</strong></span>" : "";
  }

  function flash() {
    var f = $("win-flash");
    f.classList.remove("on");
    void f.offsetWidth;
    f.classList.add("on");
  }

  function go(name) {
    if (!shown) return;
    if (name === "cut") { flash(); return; }
    if (name === "fall" || name === "rest" && step !== "team") flash();
    step = name;
    STEPS.forEach(function (s) { box.classList.toggle("at-" + s, s === name); });
    $("win-skip").hidden = name === "rest";
    panel.inert = name !== "rest";
    if (name !== "rest") return;
    clearTimeout(rescue);
    var b = $("win-rematch");
    (b.hidden || b.disabled ? $("win-close") : b).focus({ preventScroll: true });
  }

  /* Partie de l'écran que le bilan ne couvre pas : l'équipe s'y tient. */
  function free() {
    var W = box.clientWidth, H = box.clientHeight;
    var left = panel.offsetLeft, top = panel.offsetTop;
    return left > W * 0.25 ? { x: W * 0.02, y: H * 0.08, w: left - W * 0.03, h: H * 0.84 } : { x: 0, y: H * 0.03, w: W, h: Math.max(H * 0.2, top - H * 0.04) };
  }

  function show(S) {
    if (shown && shown.out && !S.out) { shown = S; fill(S); return; }      // la partie finit pendant ce temps
    if (shown) return;                                // un même match n'est fêté qu'une fois
    shown = S;
    fill(S);
    box.classList.add("show");
    document.body.classList.add("victory-on");
    step = "";
    var W = S.teams.filter(function (t) { return t.team === S.winner; })[0], ids = [];
    /* trois champions au plus de chaque côté : les plus utiles, et chez les vainqueurs ceux encore debout */
    var three = function (p) {
      return S.fighters.filter(function (f) { return f.team === p; }).sort(function (a, b) { return (p === S.winner ? b.alive - a.alive : 0) || b.points - a.points; }).slice(0, 3).map(function (f) { return f.id; });
    };
    if (S.lose) ids = S.winner ? three(S.winner) : [];
    else if (W) ids = W.roster.slice().sort(function (a, b) { return (b === S.best.id) - (a === S.best.id); });
    go("blow");
    var plays = window.LuxView && LuxView.finale({ team: S.winner, ids: ids, lose: S.lose ? { team: S.lose, ids: three(S.lose) } : null, quick: !live, on: go, free: free });
    box.classList.toggle("flat", !plays);
    if (!plays) go("rest");
    else if (step !== "rest") rescue = setTimeout(function () { skip(); go("rest"); }, 25000);   // onglet en arrière-plan : aucune image
    live = false;
  }

  /* Appelé à chaque rafraîchissement d'une partie non terminée. */
  function close() {
    live = !state.winner && state.phase === "playing";
    if (!shown) return;
    shown = null; step = "";
    clearTimeout(rescue);
    box.classList.remove("show");
    document.body.classList.remove("victory-on");
    if (window.LuxView) LuxView.finaleEnd();
  }

  function skip() { if (shown && step !== "rest" && window.LuxView) LuxView.finaleSkip(); }

  box.addEventListener("click", function () { skip(); });
  /* Aucun raccourci de partie pendant la fin ; une touche passe la cinématique. */
  window.addEventListener("keydown", function (e) {
    if (!shown || !onBoardTab() || document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return;
    e.stopImmediatePropagation();
    if (step !== "rest" && (e.key === "Escape" || e.key === "Enter" || e.key === " ")) { e.preventDefault(); if (!e.repeat) skip(); }
  }, true);

  window.LuxVictory = { show: show, close: close, skip: skip, get open() { return !!shown; }, get step() { return step; } };
})();
