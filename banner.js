/* =========================================================================
   Luxeria — LuxBanner : la bannière du joueur
   -------------------------------------------------------------------------
   Photo, cadre, fond et titre, réunis dans un seul dessin montré partout : menu,
   profil, salon en ligne et avant-match. Affichage seulement. Les listes admises
   sont dans app.js (PROFILE_*) et server/rooms.js ; ce qui se gagne vient de
   LuxStory (chapitres, histoires finies) et de guidePhotoWon().
   ========================================================================= */
(function () {
  "use strict";

  var el = function (id) { return document.getElementById(id); };
  var story = function () { return window.LuxStory ? { ends: LuxStory.wins(), chapters: LuxStory.chapters() } : { ends: 0, chapters: 0 }; };
  var side = function (id) { return !!window.LuxStory && LuxStory.photoWon(id); };
  var free = function () { return true; };

  /* Tout ce qui se choisit : nom affiché, condition, et comment le gagner. */
  var CHOICES = {
    avatar: { name: "Photo", list: {
      bleu: { name: "Cristal", won: free }, techno: { name: "Techno", won: free }, magie: { name: "Magie", won: free },
      guide: { name: "Guide", won: guidePhotoWon, how: "Termine « Apprendre à jouer »" },
      artiste: { name: "Artiste", won: function () { return side("artiste"); }, how: "Finis l'histoire avec les Artistes" },
      bestial: { name: "Bestial", won: function () { return side("bestial"); }, how: "Finis l'histoire avec les Bestiaux" },
      or: { name: "Couronne d'or", won: function () { return story().ends >= 2; }, how: "Finis l'histoire deux fois" }
    } },
    frame: { name: "Cadre", list: {
      aucun: { name: "Pas de cadre", won: free },
      feuille: { name: "Feuilles", won: function () { return story().chapters >= 1; }, how: "Finis le chapitre 1 de l'histoire" },
      feu: { name: "Feu", won: function () { return story().chapters >= 2; }, how: "Finis le chapitre 2 de l'histoire" },
      or: { name: "Or royal", won: function () { return story().chapters >= 3; }, how: "Finis le chapitre 3 de l'histoire" }
    } },
    back: { name: "Fond", list: { cristal: { name: "Grotte de cristal", won: free }, royaume: { name: "Crépuscule royal", won: free } } },
    title: { name: "Titre", list: {
      aucun: { name: "Pas de titre", won: free },
      merci: { name: "Merci !", won: function () { return story().ends >= 1; }, how: "Finis l'histoire une fois" },
      facile: { name: "Trop facile !", won: function () { return story().ends >= 2; }, how: "Finis l'histoire deux fois" }
    } }
  };

  /* ---------------- dessins ---------------- */

  /* Pièces posées tout autour de la photo (carré de 0 à 68), tournées vers l'extérieur. */
  function around(n, out, draw) {
    var html = "", L = 68 + out * 2;
    for (var i = 0; i < n * 4; i++) {
      var s = Math.floor(i / n), k = (i % n + 0.5) / n * L - out;
      var p = [[k, -out, 0], [68 + out, k, 90], [68 - k, 68 + out, 180], [-out, 68 - k, 270]][s];
      html += draw(i, p[0], p[1], p[2], s);
    }
    return html;
  }
  function at(x, y, r, s, d, fill, more) { return '<path transform="translate(' + x.toFixed(1) + " " + y.toFixed(1) + ") rotate(" + r.toFixed(0) + ") scale(" + s.toFixed(2) + ')" d="' + d + '" fill="' + fill + '"' + (more || "") + "/>"; }

  function leaves() {
    var LEAF = "M0 1C5-2 6.500-8 0-15-6.500-8-5-2 0 1z", RIB = "M0 0-.5-12 .5-12z", G = ["#2f8f3e", "#4cb64a", "#1f6f3a", "#86d957"];
    return '<path d="M-3-3h74v74H-3z" fill="none" stroke="#5a3b1d" stroke-width="5"/><path d="M-4-4h76v76H-4z" fill="none" stroke="#8a5f30" stroke-width="1.500"/>' +
      around(6, 3, function (i, x, y, r) {
        var turn = r + (i % 2 ? 34 : -30), s = 0.78 + (i * 7 % 5) * 0.07;
        return at(x, y, turn, s, LEAF, G[i % 4]) + at(x, y, turn, s, RIB, "#d6ff9e", ' opacity=".55"');
      }) +
      [[-4, -4, -45], [72, -4, 45], [72, 72, 135], [-4, 72, 225]].map(function (c) {
        return [-42, 42, 0].map(function (a, i) { return at(c[0], c[1], c[2] + a, i === 2 ? 1.05 : 0.95, LEAF, i === 2 ? "#a4ec64" : "#3da347"); }).join("") + at(c[0], c[1], c[2], 1, RIB, "#2f8f3e", ' opacity=".6"') +
          '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="3.200" fill="#ff5b4d"/><circle cx="' + (c[0] - 1) + '" cy="' + (c[1] - 1) + '" r="1.100" fill="#ffd0c4"/>';
      }).join("");
  }

  /* Le feu monte : grandes flammes en haut, flammes couchées sur les côtés, braises en bas. */
  function fire() {
    var FL = "M-5 2C-7-4-3-7-2.500-11-.5-9 0-8 1-6 2-10 1-14 3-18 5-12 8-6 5 2z";
    var ring = function (scale, fills, cls) {
      return '<g class="' + cls + '">' + around(5, 1, function (i, x, y, r, s) {
        var tall = [1.05, 0.8, 0.5, 0.8][s] * (0.82 + (i * 5 % 4) * 0.12), lean = [0, 38, 180, -38][s] + ((i * 3) % 3 - 1) * 7;
        return at(x, y, s === 2 ? 180 : lean, tall * scale, FL, fills[i % fills.length]);
      }) + "</g>";
    };
    return ring(1.05, ["#d9280f", "#f0410f"], "bn-f1") + ring(0.8, ["#ff8a1c", "#ff7410"], "bn-f2") + ring(0.48, ["#ffe27a", "#fff3b8"], "bn-f3") +
      '<path d="M-2.500-2.500h73v73h-73z" fill="none" stroke="#3a0d06" stroke-width="5"/><path d="M-2.500-2.500h73v73h-73z" fill="none" stroke="#ff9a2e" stroke-width="1.800"/>' +
      '<g class="bn-f2" fill="#ffd36b"><path d="M-11 30l1.500 2-1.500 2-1.500-2zM80 18l1.500 2-1.500 2-1.500-2zM78 52l1.200 1.600-1.200 1.600-1.200-1.600zM-9 58l1.200 1.600-1.200 1.600-1.200-1.600z"/></g>';
  }

  function gold() {
    var corner = '<path d="M-9 14C-15 4-13-13 6-12L15-9C8-8 4-7 3-3-5-5-7 0-6 6L-3 14z" fill="url(#bn-g-or)" stroke="#6b3d08" stroke-width="1"/>' +
      '<path d="M-12-12C-16-8-16-3-12-1-9 0-7-3-9-5M-12-12C-8-16-3-16-1-12 0-9-3-7-5-9" fill="none" stroke="#fff0b4" stroke-width="1.700" stroke-linecap="round"/><path d="M-9.500-9.500l4-1.500 1.500-4 1.500 4 4 1.500-4 1.500L-4-4l-1.500-4z" fill="#fff6cf"/>';
    var studs = around(5, 3, function (i, x, y) { return i % 5 === 2 || i % 5 === 0 || i % 5 === 4 ? "" : '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="1.900" fill="#fff0b4" stroke="#7a470b" stroke-width=".7"/>'; });
    return '<path d="M-7-7h82v82H-7zM1 1v66h66V1z" fill="url(#bn-g-or)" fill-rule="evenodd" stroke="#5f3506" stroke-width="1.200"/><path d="M-4.500-4.500h77v77h-77z" fill="none" stroke="#fff2bd" stroke-width="1"/><path d="M0 0h68v68H0z" fill="none" stroke="#7a470b" stroke-width="1.600"/>' + studs +
      ["", "rotate(90 34 34)", "rotate(180 34 34)", "rotate(270 34 34)"].map(function (t) { return '<g transform="' + t + '">' + corner + "</g>"; }).join("") +
      /* couronne en haut, gemme en bas */
      '<path d="M21-4l-4-11 8 4.500L34-19l9 8.500 8-4.500-4 11z" fill="url(#bn-g-or)" stroke="#5f3506" stroke-width="1.100"/><path d="M34-13.500l3.800 4.500L34-4.500 30.200-9z" fill="#64e1ee" stroke="#fff" stroke-width=".7"/><circle cx="17" cy="-15" r="1.700" fill="#fff0b4"/><circle cx="51" cy="-15" r="1.700" fill="#fff0b4"/>' +
      '<path d="M22 72h24l-5 7-7 4-7-4z" fill="url(#bn-g-or)" stroke="#5f3506" stroke-width="1"/><path d="M34 71l5 4.500-5 5.500-5-5.500z" fill="#9b55ff" stroke="#fff" stroke-width=".7"/><path class="bn-shine" d="M-7 24L24-7h9L-7 33z" fill="#fff" opacity=".45"/>';
  }

  function crystals() {
    /* un cristal : deux faces, une lumière, une ombre */
    var one = function (x, y, w, h, r, a, b, c) {
      return '<g transform="translate(' + x + " " + y + ") rotate(" + r + ')"><path d="M0 0L' + -w + " " + -h * 0.18 + " " + -w * 0.8 + " " + -h * 0.78 + " 0 " + -h + 'z" fill="' + a + '"/><path d="M0 0L' + w + " " + -h * 0.22 + " " + w * 0.75 + " " + -h * 0.74 + " 0 " + -h + 'z" fill="' + b + '"/><path d="M0 ' + -h + "L" + -w * 0.8 + " " + -h * 0.78 + " " + -w * 0.1 + " " + -h * 0.66 + " " + w * 0.75 + " " + -h * 0.74 + 'z" fill="' + c + '"/></g>';
    };
    return '<path d="M0 0h400v104H0z" fill="url(#bn-g-nuit)"/><path d="M0 0h400v104H0z" fill="url(#bn-g-lueur)"/>' +
      '<g fill="#8df2ff" opacity=".1"><path d="M250 0h34l-70 104h-40zM310 0h16l-60 104h-20zM372 0h28v20l-52 84h-34z"/></g>' +
      '<g opacity=".55">' + one(262, 112, 11, 62, -14, "#1c6d97", "#14547a", "#3fa9cf") + one(388, 110, 16, 96, 10, "#1f7aa6", "#165b83", "#4dbbe0") + one(236, 110, 8, 38, 12, "#1a6289", "#124c70", "#378fb5") + "</g>" +
      one(306, 116, 15, 92, -9, "#36b9da", "#1b84b1", "#a5f4ff") + one(338, 118, 20, 118, 5, "#64e1ee", "#2597c4", "#e2fdff") + one(368, 116, 13, 74, 17, "#3cc3e0", "#1a7dab", "#b5f7ff") + one(284, 114, 9, 46, -24, "#2ca3c9", "#166c98", "#8cebfa") + one(320, 112, 9, 44, 20, "#a076ff", "#6c3fd1", "#dccbff") +
      '<path d="M0 104V92l40-6 46 9 60-7 52 8 70-5 62 4 70-6v15z" fill="#0a2b45"/>' +
      '<g fill="#fff"><path class="bn-star" d="M338 6l1.800 5.200L345 13l-5.200 1.800L338 20l-1.800-5.200L331 13l5.200-1.800z"/><path class="bn-star late" d="M298 26l1.200 3.800L303 31l-3.800 1.200L298 36l-1.200-3.800L293 31l3.800-1.200z"/><path class="bn-star" d="M378 40l1.200 3.800L383 45l-3.800 1.200L378 50l-1.200-3.800L373 45l3.800-1.200z"/><path d="M226 22l2 2-2 2-2-2zM206 58l1.500 1.500L206 61l-1.500-1.500zM256 44l1.500 1.500-1.500 1.500-1.500-1.500z" opacity=".7"/></g>';
  }

  function kingdom() {
    return '<path d="M0 0h400v104H0z" fill="url(#bn-g-soir)"/><circle cx="318" cy="62" r="60" fill="#ffd27a" opacity=".22"/><circle cx="318" cy="62" r="38" fill="#ffdf94" opacity=".4"/><circle cx="318" cy="62" r="24" fill="#fff1c4"/>' +
      '<g fill="#fff" opacity=".85"><path d="M196 14l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM236 30l1 2.500 2.500 1-2.500 1-1 2.500-1-2.500-2.500-1 2.500-1zM160 34l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/><circle cx="216" cy="10" r=".9"/><circle cx="252" cy="14" r="1"/><circle cx="180" cy="48" r=".8"/></g>' +
      '<g fill="#ffb46b" opacity=".45"><path d="M210 44h52l10 4h-74zM352 26h44l4 4h-60zM336 34h30l6 3h-44z"/></g>' +
      '<path d="M140 104l44-42 24 20 30-34 34 36 30-22 36 26 34-30 28 24v22z" fill="#8a3f7d"/><path d="M184 62l24 20-34 4zM238 48l34 36-44-6z" fill="#b5607f" opacity=".7"/>' +
      /* le château, à contre-jour */
      '<g fill="#3a1650"><path d="M288 104V66h5v-4h4v4h4v-4h4v4h5V50h3v-4h3v4h3v-4h3v4h4v-4h3v4h3v18h5v-4h4v4h4v-4h4v4h5v36z"/><path d="M286 67l10-20 10 20zM310 51l12-27 12 27zM342 69l11-22 11 22z" fill="#5b1f6e"/><path d="M322 24V13l12 4-12 4z" fill="#ffd36b"/><path d="M296 47v-8l8 3-8 3z" fill="#ffd36b"/></g>' +
      '<g fill="#ffe08a"><path d="M320 60h4v8h-4zM294 78h3v6h-3zM352 80h3v6h-3zM316 104V90c0-7 12-7 12 0v14z"/></g>' +
      '<path d="M0 104V84l52 8 60-10 70 14 66-8 80 9 72-9v16z" fill="#210c3a"/>' +
      '<g fill="#210c3a"><path d="M372 92l6-20 6 20zM386 94l5-16 5 16zM264 95l5-15 5 15zM276 96l4-11 4 11z"/></g>';
  }

  function stop(at, color, alpha) { return '<stop offset="' + at + '" stop-color="' + color + '"' + (alpha === undefined ? "" : ' stop-opacity="' + alpha + '"') + "/>"; }
  function symbol(id, box, art) { return '<symbol id="' + id + '" viewBox="' + box + '" preserveAspectRatio="xMaxYMid slice">' + art + "</symbol>"; }
  var FRAME_BOX = "-20 -20 108 108";
  document.body.insertAdjacentHTML("beforeend", '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<linearGradient id="bn-g-or" x1="0" y1="0" x2="1" y2="1">' + stop(0, "#fff0b0") + stop(0.3, "#e9ac35") + stop(0.55, "#ffe28c") + stop(0.8, "#b87414") + stop(1, "#f6cc62") + "</linearGradient>" +
    '<linearGradient id="bn-g-nuit" x1="0" y1="0" x2="1" y2=".3">' + stop(0, "#0a2c48") + stop(0.55, "#12517a") + stop(1, "#1c86b4") + "</linearGradient>" +
    '<radialGradient id="bn-g-lueur" cx=".84" cy=".6" r=".5">' + stop(0, "#7df3ff", 0.75) + stop(1, "#7df3ff", 0) + "</radialGradient>" +
    '<linearGradient id="bn-g-soir" x1="0" y1="0" x2="1" y2=".25">' + stop(0, "#22104d") + stop(0.45, "#5c2380") + stop(0.75, "#c04f78") + stop(1, "#f59a4c") + "</linearGradient></defs>" +
    symbol("bn-back-cristal", "0 0 400 104", crystals()) + symbol("bn-back-royaume", "0 0 400 104", kingdom()) +
    symbol("bn-frame-feuille", FRAME_BOX, leaves()) + symbol("bn-frame-feu", FRAME_BOX, fire()) + symbol("bn-frame-or", FRAME_BOX, gold()) + "</svg>");

  /* ---------------- bannière ---------------- */

  function use(id, box) { return '<svg viewBox="' + box + '" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function known(kind, id) { return CHOICES[kind].list[id] ? id : Object.keys(CHOICES[kind].list)[0]; }

  /* Photo et cadre ; un ordinateur ou un invité montre son numéro ou sa lettre. */
  function photo(look) {
    var frame = known("frame", look.frame);
    return '<span class="bn-pic">' + (look.avatar ? use("avatar-" + known("avatar", look.avatar), "0 0 68 68") : "<b>" + (look.bot && (look.number || !look.of) ? look.number || "?" : esc(look.name.charAt(0))) + "</b>") +
      (look.avatar && frame !== "aucun" ? '<span class="bn-frame">' + use("bn-frame-" + frame, "0 0 108 108") + "</span>" : "") + "</span>";
  }
  /* look : { name, avatar, frame, back, title } ; note : ligne libre à la place du titre. Le pseudo vient d'un autre joueur : toujours esc(). */
  function banner(look, note) {
    var title = look.avatar ? known("title", look.title) : "aucun", line = title === "aucun" ? "" : CHOICES.title.list[title].name;
    return '<span class="bn' + (look.avatar ? "" : " plain") + '">' + (look.avatar ? '<svg class="bn-back" viewBox="0 0 400 104" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><use href="#bn-back-' + known("back", look.back) + '"/></svg>' : "") + photo(look) +
      '<span class="bn-txt"><b class="bn-name' + (look.name.length > 9 ? " long" : "") + '">' + esc(look.name) + "</b>" + (line ? '<i class="bn-title">' + esc(line) + "</i>" : "") + (note ? '<small class="bn-note">' + esc(note) + "</small>" : "") + "</span></span>";
  }

  /* ---------------- menu et fenêtre « Mon profil » ---------------- */

  var dialog = el("profile-dialog"), form = el("profile-form"), view = el("career"), draft = null, tab = "avatar";

  function refresh() {
    var own = playerLook();
    el("home-profile").innerHTML = banner(own);
    el("home-profile").setAttribute("aria-label", "Mon profil : " + own.name);
    el("profile-banner").innerHTML = banner(own);
  }

  function edit(on) {
    form.hidden = !on;
    view.hidden = on;
    dialog.setAttribute("aria-labelledby", on ? "banner-title" : "profile-title");
    dialog.scrollTop = 0;
    if (!on) { renderCareer(); refresh(); return; }
    draft = playerLook();
    el("profile-pseudo").value = draft.name;
    tab = "avatar";
    renderEdit();
  }

  function preview() { el("banner-preview").innerHTML = banner(Object.assign({}, draft, { name: el("profile-pseudo").value.trim() || "Pseudo" })); }

  function tile(kind, id) {
    var c = CHOICES[kind].list[id], won = c.won(), on = draft[kind] === id, art =
      kind === "avatar" ? photo({ avatar: id, frame: "aucun" }) :
      kind === "frame" ? photo({ avatar: draft.avatar, frame: id }) :
      kind === "back" ? '<svg class="bn-back" viewBox="0 0 400 104" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><use href="#bn-back-' + id + '"/></svg>' : "";
    return '<button type="button" role="radio" class="bn-tile' + (won ? "" : " locked") + '" data-pick="' + id + '" aria-checked="' + on + '"' + (won ? "" : ' aria-disabled="true"') + ">" + (art ? '<span class="bn-art">' + art + "</span>" : "") +
      "<b>" + esc(c.name) + "</b>" + (won ? "" : "<small>" + esc(c.how) + "</small>") + "</button>";
  }

  function renderEdit() {
    preview();
    el("banner-tabs").innerHTML = Object.keys(CHOICES).map(function (k) { return '<button type="button" role="tab" id="banner-tab-' + k + '" data-tab-of="' + k + '" aria-selected="' + (k === tab) + '" aria-controls="banner-choices">' + CHOICES[k].name + "</button>"; }).join("");
    var box = el("banner-choices");
    box.dataset.kind = tab;
    box.setAttribute("aria-labelledby", "banner-tab-" + tab);
    box.innerHTML = '<div role="radiogroup" aria-label="' + CHOICES[tab].name + '">' + Object.keys(CHOICES[tab].list).map(function (id) { return tile(tab, id); }).join("") + "</div>";
  }

  el("home-profile").addEventListener("click", function () { edit(false); dialog.showModal(); });
  el("profile-edit").addEventListener("click", function () { edit(true); el("banner-tab-avatar").focus(); });
  el("career-close").addEventListener("click", function () { dialog.close(); });
  el("profile-cancel").addEventListener("click", function () { edit(false); el("profile-edit").focus(); });
  el("profile-pseudo").addEventListener("input", preview);
  form.addEventListener("click", function (e) {
    var t = e.target.closest("[data-tab-of]"), p = e.target.closest("[data-pick]");
    if (t) { tab = t.dataset.tabOf; renderEdit(); el("banner-tab-" + tab).focus(); }
    else if (p && !p.classList.contains("locked")) {
      draft[tab] = p.dataset.pick;
      renderEdit();
      el("banner-choices").querySelector('[data-pick="' + draft[tab] + '"]').focus();
    }
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    draft.name = el("profile-pseudo").value;
    if (window.LuxStory) LuxStory.setTitle(draft.title);
    saveProfile(draft);
    edit(false);
    el("profile-edit").focus();
  });
  /* Les raccourcis de la partie (Espace, U, F…) ne doivent pas réagir ici. */
  dialog.addEventListener("keydown", function (e) { e.stopPropagation(); });

  window.LuxBanner = { html: banner, photo: photo, refresh: refresh, choices: CHOICES };
  refresh();
})();
