// node tools/vfx/apercu.mjs <sortie.png> "<nom=code>" … : une ligne par effet, une colonne par instant (T=0.05,0.15,…)
import { createRequire } from "node:module"; import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright"), R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), [sortie, ...lignes] = process.argv.slice(2), T = (process.env.T || "0.04,0.12,0.25,0.45,0.8").split(",").map(Number), W = +process.env.W || 300, H = +process.env.H || 260;
const s = http.createServer((q, a) => { const f = path.join(R, decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, b) => { a.writeHead(e ? 404 : 200, { "content-type": /\.js$/.test(f) ? "text/javascript" : "text/html" }); a.end(b); }); }).listen(0);
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: W, height: H } }), err = [];
p.on("pageerror", e => err.push(e.message)); p.on("console", m => { if (/error|THREE|warn/i.test(m.type() + m.text()) && !/ReadPixels|GL Driver/.test(m.text())) err.push(m.text().slice(0, 1500)); });
await p.goto(`http://localhost:${s.address().port}/tools/vfx/apercu.html?w=${W}&h=${H}`); await p.waitForFunction("window.pret", null, { timeout: 15000 }).catch(() => { console.log(err.join("\n")); process.exit(1); });
let html = "<body style='margin:0;background:#1b1b1b;color:#fff;font:13px sans-serif'>";
for (const l of lignes) { const i = l.indexOf("="), im = await p.evaluate(([c, t]) => window.joue(c, t), [l.slice(i + 1), T]); html += `<div style="padding:2px 4px">${l.slice(0, i)}</div><div style="display:flex;gap:2px">${im.map(u => `<img src="${u}">`).join("")}</div>`; }
const q = await b.newPage({ viewport: { width: T.length * (W + 2), height: lignes.length * (H + 20) } }); await q.setContent(html); await q.screenshot({ path: sortie, fullPage: true });
console.log("erreurs", err.length, [...new Set(err)].slice(0, 3).join("\n")); await b.close(); s.close();
