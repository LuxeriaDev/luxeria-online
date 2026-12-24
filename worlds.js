/* =========================================================================
   Luxeria — mondes des champions, dessinés derrière le héros du menu Champions
   -------------------------------------------------------------------------
   Purement visuel. Un champion = une entrée de SCENES (décor fixe, dessiné une
   fois) et une de AIR (particules). K : position du héros dans la largeur.
   ========================================================================= */
(function () {
  "use strict";

  var K = 0.42;
  var CALM = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  /* couleur de lumière de chaque champion */
  var TINT = { abyss: "#5b8cff", ad: "#ffcf5a", braut: "#ff8a3a", cazou: "#a06bff", jay: "#7ddc4a", koga: "#ff5d6c", prince: "#b45cff", scrab: "#7fe3ff", vini: "#ff8fc4", xixz: "#c79bff" };

  /* hasard répétable : un monde garde toujours la même forme */
  function seeded(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

  /* outils de dessin : dégradé, halo, polygone, montagnes, cristal, sol */
  var P = {
 g(x,W,H,a){const g=x.createLinearGradient(0,0,0,H);a.forEach((c,i)=>g.addColorStop(i/(a.length-1),c));x.fillStyle=g;x.fillRect(0,0,W,H)},
 halo(x,cx,cy,r,c){const g=x.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,c);g.addColorStop(1,c.slice(0,7)+"00");x.fillStyle=g;x.fillRect(cx-r,cy-r,2*r,2*r)},
 poly(x,p,f){x.beginPath();p.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.closePath();x.fillStyle=f;x.fill()},
 monts(x,W,H,y,a,n,c,r){const p=[[0,H]];for(let i=0;i<=n;i++)p.push([W*i/n,y-a*(i%2?r():r()*.35)]);p.push([W,H]);P.poly(x,p,c)},
 cristal(x,cx,by,h,l,a,b){P.poly(x,[[cx-l,by],[cx-l*.8,by-h*.7],[cx,by-h],[cx,by]],a);P.poly(x,[[cx,by],[cx,by-h],[cx+l*.8,by-h*.7],[cx+l,by]],b)},
 sol(x,W,H,c1,c2){const y=H*.8,g=x.createLinearGradient(0,y,0,H);g.addColorStop(0,c1);g.addColorStop(1,c2);x.fillStyle=g;x.beginPath();x.ellipse(W/2,H*1.12,W*.85,H*.34,0,0,7);x.fill()},
 rayons(x,cx,cy,n,L,c){x.fillStyle=c;for(let i=0;i<n;i++){const a=i/n*6.283;x.beginPath();x.moveTo(cx,cy);x.arc(cx,cy,L,a,a+3.14/n);x.fill()}}};

  var SCENES = {
  abyss(x, W, H, r) {
    P.g(x,W,H,["#050a2a","#142a78","#2f5fd0"]);P.halo(x,W*K,H*.5,H*.7,"#7fb4ff88");for(let k=0;k<3;k++)for(let i=0;i<9;i++){const X=W*(i+r())/9,h=H*(.16+r()*.34)*(1-k*.16),l=H*(.03+r()*.04);P.cristal(x,X,H*(.8+k*.06),h,l,["#27429e","#3f6be0","#6fa2ff"][k],["#1a2f7c","#2c50bb","#4a7ff0"][k])}for(let i=0;i<10;i++){const X=W*r();P.cristal(x,X,0,-H*(.1+r()*.2),H*.03,"#2b4db5","#1d368a")}P.sol(x,W,H,"#5b8cff","#101c58")},

  ad(x, W, H, r) {
    P.g(x,W,H,["#3a2508","#8a5c18","#e8b24a"]);P.halo(x,W*K,H*.45,H*.7,"#fff0b0aa");for(let k=0;k<3;k++){const y=H*(.24+k*.2);x.fillStyle="#3d2108";x.fillRect(0,y,W,H*.022);for(let X=W*.02;X<W;X+=H*(.09+r()*.06)){const s=H*(.03+r()*.025),c=["#ff6f91","#6fe3c4","#ffd34d","#8bb7ff","#c490ff"][r()*5|0];x.fillStyle="#fff5";x.fillRect(X-s*.3,y-s*2.5,s*.6,s);x.fillStyle=c;x.beginPath();x.arc(X,y-s,s,0,7);x.fill();x.fillStyle="#fff8";x.beginPath();x.arc(X-s*.35,y-s*1.35,s*.22,0,7);x.fill()}}P.sol(x,W,H,"#d99b3c","#4a2a0a")},

  braut(x, W, H, r) {
    P.g(x,W,H,["#2a0a06","#8c2a10","#ff9a3d"]);P.halo(x,W*K,H*.6,H*.65,"#ffd27acc");P.monts(x,W,H,H*.72,H*.42,13,"#7a2a12",r);P.monts(x,W,H,H*.82,H*.3,17,"#4b160a",r);for(let i=0;i<9;i++){const X=W*r(),Y=H*(.1+r()*.45),s=H*(.02+r()*.05);P.poly(x,[[X-s,Y],[X-s*.3,Y-s],[X+s,Y-s*.5],[X+s*.6,Y+s*.8]],"#5c1f0e")}P.sol(x,W,H,"#a3461c","#2c0c05");x.strokeStyle="#ffb347";x.lineWidth=H*.006;for(let i=0;i<9;i++){let a=i/9*6.283,X=W*K,Y=H*.9;x.beginPath();x.moveTo(X,Y);for(let k=0;k<4;k++){X+=Math.cos(a)*W*.07;Y+=Math.sin(a)*H*.025;a+=(r()-.5)*.9;x.lineTo(X,Y)}x.stroke()}},

  cazou(x, W, H, r) {
    P.g(x,W,H,["#14062c","#3a1470","#7a35c8"]);P.halo(x,W*K,H*.45,H*.6,"#e0b8ff99");for(let s=0;s<2;s++)for(let i=0;i<6;i++){const l=W*.045,X=s?W-l*(i+1):l*i;const g=x.createLinearGradient(X,0,X+l,0);g.addColorStop(0,"#4a0d3e");g.addColorStop(.5,"#a8246f");g.addColorStop(1,"#3d0a34");x.fillStyle=g;x.fillRect(X,0,l+1,H*(.86-i*.03))}for(let i=0;i<8;i++){x.fillStyle="#8d1c5e";x.beginPath();x.arc(W*(i+.5)/8,0,W*.075,0,3.2);x.fill()}x.strokeStyle="#e9d6ff88";x.lineWidth=1.5;for(let i=0;i<6;i++){const X=W*(.2+r()*.5),Y=H*(.28+r()*.22);x.beginPath();x.moveTo(X,0);x.lineTo(X,Y);x.stroke();x.fillStyle="#24093f";x.beginPath();x.arc(X,Y,H*.02,0,7);x.fill();x.fillRect(X-H*.014,Y,H*.028,H*.06)}P.sol(x,W,H,"#8a4a2a","#2a1010")},

  jay(x, W, H, r) {
    P.g(x,W,H,["#5cc6f0","#b8f0d0","#f4ffd0"]);P.halo(x,W*.7,H*.2,H*.4,"#fffbd0");for(let k=0;k<5;k++){const X=W*(.08+k*.22),Y=H*(.32+r()*.2),s=H*(.07+r()*.07);P.poly(x,[[X-s*1.5,Y],[X+s*1.5,Y],[X+s*.4,Y+s*1.7],[X-s*.3,Y+s*1.5]],"#7a9a6a");x.fillStyle="#5fb84a";x.beginPath();x.ellipse(X,Y,s*1.6,s*.4,0,0,7);x.fill();x.fillStyle="#3f9a3c";for(let i=0;i<4;i++){x.beginPath();x.arc(X+(i-1.5)*s*.6,Y-s*.5,s*(.35+r()*.3),0,7);x.fill()}}P.sol(x,W,H,"#6fd050","#1f6a2c");for(let i=0;i<60;i++){const X=W*r(),Y=H*(.86+r()*.14),s=H*.008;x.fillStyle=["#fff","#ffd34d","#ff8fc4"][r()*3|0];x.beginPath();x.arc(X,Y,s,0,7);x.fill()}x.strokeStyle="#2d7d35";x.lineWidth=H*.012;for(let i=0;i<9;i++){const X=W*i/8;x.beginPath();x.moveTo(X,0);x.quadraticCurveTo(X+30,H*.1,X-10,H*(.1+r()*.16));x.stroke()}},

  koga(x, W, H, r) {
    P.g(x,W,H,["#0c5a3c","#2fa75a","#c8f08a"]);P.halo(x,W*K,H*.45,H*.6,"#f6ffc0aa");for(let i=0;i<9;i++){const X=W*(i+r()*.6)/9;x.fillStyle="#17532f";x.fillRect(X,H*.1,H*.03,H*.8);for(let k=0;k<7;k++){const a=k/7*6.283;x.save();x.translate(X+H*.015,H*.14);x.rotate(a);x.fillStyle=k%2?"#1d7a3e":"#2b9a4c";x.beginPath();x.ellipse(H*.13,0,H*.14,H*.032,0,0,7);x.fill();x.restore()}}P.sol(x,W,H,"#4cba55","#0d4a2a");[[.06,.9,.13],[.2,.95,.09],[.66,.93,.1],[.86,.9,.15],[.97,.97,.11]].forEach((p,i)=>{const X=W*p[0],Y=H*p[1],s=H*p[2];x.fillStyle="#1c7a35";x.beginPath();x.arc(X,Y,s,0,i%2?3.142:7);x.fill();if(i%2){x.fillStyle="#e9ffd8";x.beginPath();x.ellipse(X,Y,s,s*.34,0,0,7);x.fill();x.fillStyle="#ff4d5e";x.beginPath();x.ellipse(X,Y,s*.88,s*.27,0,0,7);x.fill();x.fillStyle="#2a0a0c";for(let k=0;k<8;k++){x.beginPath();x.ellipse(X+Math.cos(k*.785)*s*.5,Y+Math.sin(k*.785)*s*.14,s*.035,s*.05,0,0,7);x.fill()}}else{x.save();x.clip();x.strokeStyle="#0c4a1e";x.lineWidth=s*.14;for(let k=-2;k<3;k++){x.beginPath();x.ellipse(X,Y,Math.abs(k)*s*.42+2,s,0,k<0?1.57:-1.57,k<0?4.71:1.57);x.stroke()}x.restore()}})},

  prince(x, W, H, r) {
    P.g(x,W,H,["#0d0320","#3b0c78","#a02ae0"]);for(let i=0;i<7;i++){const X=W*(i+.5)/7,c=["#ff5fe055","#8f5fff55","#5fb0ff44"][i%3];P.poly(x,[[X-8,0],[X+8,0],[W*K+(X-W*K)*.3+W*.09,H*.9],[W*K+(X-W*K)*.3-W*.09,H*.9]],c);x.fillStyle="#fff";x.beginPath();x.arc(X,6,9,0,7);x.fill()}for(const X of[W*.03,W*.7])for(let k=0;k<3;k++){const s=H*.17,Y=H*.8-s*(k+1);x.fillStyle="#120524";x.fillRect(X,Y,s*1.3,s*.96);x.fillStyle="#3c1a6a";x.beginPath();x.arc(X+s*.65,Y+s*.48,s*.36,0,7);x.fill();x.fillStyle="#120524";x.beginPath();x.arc(X+s*.65,Y+s*.48,s*.14,0,7);x.fill()}P.sol(x,W,H,"#6a22b8","#12042a");x.fillStyle="#08020f";for(let i=0;i<34;i++){const X=W*i/33,s=H*.03;x.beginPath();x.arc(X,H*(.975+r()*.02),s,0,7);x.fill();if(i%3==0)x.fillRect(X+s*.6,H*.88,s*.4,H*.12)}},

  scrab(x, W, H, r) {
    P.g(x,W,H,["#0b2a55","#3a86c0","#d6f6ff"]);for(let k=0;k<3;k++){x.strokeStyle=["#6fffd055","#8fd0ff55","#c59fff44"][k];x.lineWidth=H*.07;x.beginPath();for(let X=0;X<=W;X+=20)x.lineTo(X,H*(.16+k*.07)+Math.sin(X/W*7+k)*H*.05);x.stroke()}P.monts(x,W,H,H*.7,H*.34,11,"#8fcbe8",r);P.monts(x,W,H,H*.79,H*.22,15,"#c4ecfa",r);P.sol(x,W,H,"#f2fdff","#7cc0e0");for(let i=0;i<9;i++)P.cristal(x,W*r(),H*(.88+r()*.1),H*(.07+r()*.12),H*.025,"#dff9ff","#8cd2ef")},

  vini(x, W, H, r) {
    P.g(x,W,H,["#4a1238","#c04a8a","#ffd0e4"]);P.halo(x,W*K,H*.45,H*.6,"#fff0f8bb");for(let i=0;i<7;i++){const X=W*(i+.5)/7,l=W*.048,h=H*.5,y=H*.2;x.fillStyle="#f0bf62";x.beginPath();x.ellipse(X,y+l,l*1.12,l*1.12,0,3.14,0);x.rect(X-l*1.12,y+l,l*2.24,h);x.fill();const g=x.createLinearGradient(X-l,y,X+l,y+h);g.addColorStop(0,"#fff");g.addColorStop(.45,"#e7a6cc");g.addColorStop(.5,"#fff4fa");g.addColorStop(1,"#a34e85");x.fillStyle=g;x.beginPath();x.ellipse(X,y+l,l,l,0,3.14,0);x.rect(X-l,y+l,l*2,h-l*.12);x.fill()}P.sol(x,W,H,"#ffd9ea","#8c2f63");for(let i=0;i<8;i++)for(let k=0;k<3;k++)if((i+k)%2)P.poly(x,[[W*i/8,H*(.88+k*.04)],[W*(i+1)/8,H*(.88+k*.04)],[W*(i+1)/8,H*(.92+k*.04)],[W*i/8,H*(.92+k*.04)]],"#ffffff30")},

  xixz(x, W, H, r) {
    P.g(x,W,H,["#2a1c5a","#8a6ac8","#ffd9c0"]);P.halo(x,W*K,H*.42,H*.5,"#fff2d8");x.fillStyle="#fff6e4";x.beginPath();x.arc(W*K,H*.4,H*.19,0,7);x.fill();P.monts(x,W,H,H*.74,H*.2,9,"#7f64b4",r);for(let i=0;i<8;i++){const X=W*(i+.5)/8;if(Math.abs(X-W*K)<W*.09)continue;x.fillStyle="#cbb8ec";x.fillRect(X-W*.016,H*.24,W*.032,H*.62);x.fillStyle="#e8dcff";x.fillRect(X-W*.024,H*.22,W*.048,H*.03);x.fillStyle="#a48cd4";x.fillRect(X+W*.004,H*.25,W*.012,H*.6)}x.fillStyle="#e8dcff";x.fillRect(0,H*.17,W,H*.05);P.sol(x,W,H,"#d6c4f4","#4a3684")}};

  /* particules : couleur, vitesse verticale, forme (l éclat, b bulle, f feuille, p pluie) */
  var AIR = {abyss:["#a9ccff",-1,"l"],ad:["#fff0a0",-1,"b"],braut:["#ffb04a",-1,"b"],cazou:["#e9c6ff",1,"b"],jay:["#4fae3c",1,"f"],koga:["#ff6b78",1,"f"],prince:["#c77dff",6,"p"],scrab:["#fff",1.2,"b"],vini:["#fff",.6,"l"],xixz:["#ffc7dc",.8,"f"]};
  var bits = [], current = "";

  /* Décor fixe : dessiné net, réduit puis agrandi pour l'adoucir (un filtre de flou
     figeait l'écran une demi-seconde). Le résultat est gardé tant que la taille ne change pas. */
  var done = {};
  function paint(canvas, id, at) {
    var W = canvas.width, H = canvas.height, key = W + "x" + H + "@" + at;
    if (!done[id] || done[id].key !== key) {
      done[id] = document.createElement("canvas");
      done[id].width = W;
      done[id].height = H;
      done[id].key = key;
      draw(done[id], id, at);
    }
    canvas.getContext("2d").drawImage(done[id], 0, 0);
    current = id;
    bits = Array.from({ length: (AIR[id] || AIR.abyss)[2] === "p" ? 100 : 42 }, function () {
      return { x: Math.random(), y: Math.random(), v: 0.4 + Math.random(), s: Math.random() * 6.28 };
    });
  }

  function draw(canvas, id, at) {
    var W = canvas.width, H = canvas.height, raw = document.createElement("canvas"), x = raw.getContext("2d");
    raw.width = W; raw.height = H;
    K = at;
    (SCENES[id] || SCENES.abyss)(x, W, H, seeded(id.charCodeAt(0) * 917 + id.length * 31));
    var c = canvas.getContext("2d"), small = document.createElement("canvas"), k = Math.min(1, 200 / H);
    small.width = Math.round(W * k); small.height = Math.round(H * k);
    small.getContext("2d").drawImage(raw, 0, 0, small.width, small.height);
    c.imageSmoothingQuality = "high";
    c.drawImage(small, 0, 0, W, H);
    /* flaque de lumière sous les pieds, bords assombris */
    c.save();
    c.translate(W * K, H * 0.93);
    c.scale(1, 0.2);
    P.halo(c, 0, 0, H * 0.42, "#ffffff66");
    c.restore();
    var v = c.createRadialGradient(W * K, H * 0.5, H * 0.35, W * K, H * 0.5, Math.max(W, H) * 0.8);
    v.addColorStop(0, "rgba(4,10,24,0)");
    v.addColorStop(1, "rgba(4,10,24,0.62)");
    c.fillStyle = v;
    c.fillRect(0, 0, W, H);
  }

  function air(canvas, dt) {
    var x = canvas.getContext("2d"), W = canvas.width, H = canvas.height, a = AIR[current] || AIR.abyss, k = a[2];
    x.clearRect(0, 0, W, H);
    x.fillStyle = a[0];
    x.globalAlpha = k === "p" ? 0.6 : 0.8;
    bits.forEach(function (p) {
      if (!CALM) { p.y += dt * a[1] * 0.09 * p.v * (k === "p" ? 1.6 : 1); p.s += dt; }
      if (p.y > 1.02) p.y = -0.02; else if (p.y < -0.02) p.y = 1.02;
      var X = (p.x + (k === "p" ? 0 : Math.sin(p.s) * 0.012)) * W, Y = p.y * H, s = 2 + p.v * 3;
      if (k === "p") x.fillRect(X, Y, 2, 16 + p.v * 14);
      else if (k === "l") {
        var q = s * (1 + Math.sin(p.s * 3));
        x.fillRect(X - q, Y - 0.7, 2 * q, 1.4);
        x.fillRect(X - 0.7, Y - q, 1.4, 2 * q);
      } else {
        x.beginPath();
        if (k === "f") x.ellipse(X, Y, s * 1.5, s * 0.7, p.s, 0, 7); else x.arc(X, Y, s * 0.6, 0, 7);
        x.fill();
      }
    });
    x.globalAlpha = 1;
  }

  window.LuxWorlds = { ids: Object.keys(SCENES), tint: function (id) { return TINT[id] || "#6addeb"; }, paint: paint, air: air };
})();
