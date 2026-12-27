// ===== Retro-Konsole: Regal, Spielablauf, Zurückspulen, Eingaben, Speichern =====
(() => {
"use strict";
const V = (document.currentScript?.src.match(/\?v=[^&]+/) || [""])[0], KERNSTAND = 1;   // KERNSTAND erhöhen, wenn neue Kerne alte Speicherstände nicht mehr lesen
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const el = (art, klasse, text) => { const e = document.createElement(art); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };
const ruhig = matchMedia("(prefers-reduced-motion:reduce)").matches;
const S = {spiel: null, kern: null, modus: "regal"};   // Modus: regal | spielt | pause | rueck | stelle

// ---------- Einstellungen ----------
const BITS = {b: 0, y: 1, select: 2, start: 3, hoch: 4, runter: 5, links: 6, rechts: 7, a: 8, x: 9, l: 10, r: 11};
const NAMEN = {hoch: "Hoch", runter: "Runter", links: "Links", rechts: "Rechts", a: "A", b: "B", x: "X", y: "Y", l: "L", r: "R", start: "Start", select: "Select", rueck: "Zurückspulen", vor: "Schneller", pause: "Pause", speichern: "Speichern", laden: "Letzten Stand laden", vollbild: "Vollbild"};
const KNOPFE = {nes: ["hoch", "runter", "links", "rechts", "a", "b", "start", "select"], snes: ["hoch", "runter", "links", "rechts", "a", "b", "x", "y", "l", "r", "start", "select"], system: ["rueck", "vor", "pause", "speichern", "laden", "vollbild"]};
const RICHTUNG = {hoch: "k12", runter: "k13", links: "k14", rechts: "k15"};
const STANDARD = () => ({
  tasten: {nes: {hoch: "ArrowUp", runter: "ArrowDown", links: "ArrowLeft", rechts: "ArrowRight", a: "KeyX", b: "KeyZ", start: "Enter", select: "ShiftRight"},
    snes: {hoch: "ArrowUp", runter: "ArrowDown", links: "ArrowLeft", rechts: "ArrowRight", a: "KeyX", b: "KeyZ", x: "KeyS", y: "KeyA", l: "KeyQ", r: "KeyW", start: "Enter", select: "ShiftRight"},
    nes2: {}, snes2: {}, system: {rueck: "KeyR", vor: "Space", pause: "KeyP", speichern: "F2", laden: "F4", vollbild: "KeyF"}},
  pad: {nes: {...RICHTUNG, a: "k0", b: "k2", start: "k9", select: "k8"}, snes: {...RICHTUNG, a: "k1", b: "k0", x: "k3", y: "k2", l: "k4", r: "k5", start: "k9", select: "k8"}, system: {rueck: "k6", vor: "k7"}},
  filter: "scharf", format: "tv", laut: .8, glanz: true, rueckTon: true, tempo: 3});
let E = STANDARD();
try { const g = JSON.parse(localStorage.getItem("konsoleEinst")); if (g) { const s = STANDARD(); E = {...s, ...g, tasten: {...s.tasten, ...g.tasten}, pad: {...s.pad, ...g.pad}}; } } catch {}
const einstSpeichern = () => { try { localStorage.setItem("konsoleEinst", JSON.stringify(E)); } catch {} };

// ---------- Ablage im Browser (IndexedDB) ----------
let dbV = null;
const db = () => dbV ??= new Promise((ok, nein) => { const a = indexedDB.open("retroKonsole", 1); a.onupgradeneeded = () => { const d = a.result; d.createObjectStore("spiele", {keyPath: "id"}); d.createObjectStore("roms"); d.createObjectStore("batterie"); d.createObjectStore("staende", {keyPath: "id"}).createIndex("spiel", "spiel"); }; a.onsuccess = () => ok(a.result); a.onerror = () => { dbV = null; nein(a.error); }; });
const db1 = async (lager, art, tu) => { const d = await db(); return new Promise((ok, nein) => { const t = d.transaction(lager, art), r = tu(t.objectStore(lager)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => nein(t.error); }); };
const lesen = (l, k) => db1(l, "readonly", s => s.get(k)), alle = l => db1(l, "readonly", s => s.getAll()), schreiben = (l, w, k) => db1(l, "readwrite", s => s.put(w, k)), loeschen = (l, k) => db1(l, "readwrite", s => s.delete(k));
const staendeVon = id => db1("staende", "readonly", s => s.index("spiel").getAll(id));
const strom = async (d, S1) => new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(S1)).arrayBuffer());
const packen = d => strom(d, new CompressionStream("gzip")), auspacken = d => strom(d, new DecompressionStream("gzip"));

// ---------- Meldungen ----------
let toastUhr = 0;
function toast(text, knopf, tu) { const t = $("#toast"); t.textContent = text; if (knopf) { const b = el("button", "k-knopf", knopf); b.type = "button"; b.onclick = () => { t.classList.remove("da"); tu(); }; t.append(b); } t.classList.add("da"); clearTimeout(toastUhr); toastUhr = setTimeout(() => t.classList.remove("da"), knopf ? 6000 : 2200); }
function regalFehler(t) { const m = $("#regalMeldung"); m.textContent = t || ""; m.hidden = !t; }
const zeit = s => { s = Math.max(0, Math.round(s)); return s >= 3600 ? `${Math.floor(s / 3600)} Std. ${Math.floor(s % 3600 / 60)} Min.` : s >= 60 ? `${Math.floor(s / 60)} Min.` : `${s} Sek.`; };

// ---------- Spiele hinzufügen ----------
const NES_END = /\.(nes|unf|unif)$/i, SNES_END = /\.(sfc|smc|fig|swc)$/i;
const FREI = [{id: "frei-ralph4", name: "Ralph 4", art: "nes", datei: "konsole/spiele/ralph4.nes", info: "Freies Spiel von pubby"}, {id: "frei-hshooter", name: "Horizontal Shooter", art: "snes", datei: "konsole/spiele/horizontal-shooter.sfc", info: "Freies Spiel von The UnDisbeliever"}];
// ----- Ordner konsole/roms im Repo: was dort liegt, steht für alle im Regal. Die Liste kommt direkt von GitHub, es muss also nichts eingetragen werden -----
const REPO = "Babachu38/Babachu38.github.io", ORDNER = "konsole/roms"; let VON = [];
const feste = () => [...VON, ...FREI];
async function ordnerLesen() {   // true, wenn sich etwas geändert hat
  let alt = null; try { alt = JSON.parse(localStorage.getItem("kontoKonsoleRoms")); } catch {} if (Array.isArray(alt?.liste)) VON = alt.liste;
  if (alt && Date.now() - alt.zeit < 120000) return false;   // GitHub erlaubt nur 60 Abfragen pro Stunde
  try {
    const a = await fetch(`https://api.github.com/repos/${REPO}/contents/${ORDNER}`, {headers: {Accept: "application/vnd.github+json"}, signal: AbortSignal.timeout(10000)}); if (!a.ok && a.status !== 404) return false;
    const d = a.ok ? (await a.json()).filter(x => x.type === "file") : [], stamm = n => n.replace(/\.[^.]+$/, "").toLowerCase(), weg = x => `${ORDNER}/${encodeURIComponent(x.name)}`, bilder = new Map(d.filter(x => /\.(png|jpe?g|webp|gif)$/i.test(x.name)).map(x => [stamm(x.name), x]));
    const liste = d.filter(x => NES_END.test(x.name) || SNES_END.test(x.name)).map(x => { const b = bilder.get(stamm(x.name)); return {id: "babachu-" + x.name, name: schoenerName(x.name), art: NES_END.test(x.name) ? "nes" : "snes", datei: weg(x), fassung: x.sha.slice(0, 12), cover: b ? `${weg(b)}?v=${b.sha.slice(0, 12)}` : null}; }).sort((x, y) => x.name.localeCompare(y.name, "de"));
    const neu = JSON.stringify(liste) !== JSON.stringify(VON); VON = liste; try { localStorage.setItem("kontoKonsoleRoms", JSON.stringify({zeit: Date.now(), liste})); } catch {} return neu;
  } catch { return false; }
}
async function ausZip(d) {   // nur das Nötigste: Verzeichnis am Ende lesen, passende Dateien auspacken
  const v = new DataView(d.buffer, d.byteOffset, d.byteLength); let e = d.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw Error("zip");
  const raus = []; let p = v.getUint32(e + 16, true);
  for (let n = v.getUint16(e + 10, true); n-- && v.getUint32(p, true) === 0x02014b50;) {
    const art = v.getUint16(p + 10, true), gross = v.getUint32(p + 20, true), voll = v.getUint32(p + 24, true), nl = v.getUint16(p + 28, true), ort = v.getUint32(p + 42, true), name = new TextDecoder().decode(d.subarray(p + 46, p + 46 + nl));
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (!(NES_END.test(name) || SNES_END.test(name)) || voll > 2 ** 25 || /(^|\/)(\.|__MACOSX)/.test(name)) continue;
    const an = ort + 30 + v.getUint16(ort + 26, true) + v.getUint16(ort + 28, true), roh = d.subarray(an, an + gross);
    raus.push([name.split("/").pop(), art === 0 ? roh.slice() : await strom(roh, new DecompressionStream("deflate-raw"))]);
  }
  return raus;
}
const schoenerName = n => n.replace(/\.[^.]+$/, "").replace(/_/g, " ").replace(/\s*[([][^)\]]*[)\]]/g, "").replace(/^(.*), (The|Der|Die|Das)\b/, "$2 $1").replace(/\s+/g, " ").trim().replace(/^\p{Ll}/u, c => c.toUpperCase()) || n;
async function hinzufuegen(dateien) {
  regalFehler(""); let neu = 0, zuletzt = null; const schlecht = [];
  for (const f of dateien) {
    try {
      if (f.size > 2 ** 26) throw Error("groß"); const d = new Uint8Array(await f.arrayBuffer());
      const teile = d[0] === 0x50 && d[1] === 0x4b ? await ausZip(d) : [[f.name, d]]; if (!teile.length) throw Error("leer");
      for (const [name, rom] of teile) {
        const nes = rom[0] === 0x4e && rom[1] === 0x45 && rom[2] === 0x53 && rom[3] === 0x1a || rom[0] === 0x55 && rom[1] === 0x4e && rom[2] === 0x49 && rom[3] === 0x46;
        if (nes ? rom.length < 8000 : !(SNES_END.test(name) && rom.length >= 32768)) { schlecht.push(name); continue; }
        const id = [...new Uint8Array(await crypto.subtle.digest("SHA-1", rom))].map(b => b.toString(16).padStart(2, "0")).join("");
        await schreiben("roms", rom, id); if (!await lesen("spiele", id)) await schreiben("spiele", {id, name: schoenerName(name), art: nes ? "nes" : "snes", dazu: Date.now(), dauer: 0}); neu++; zuletzt = id;
      }
    } catch (e) { schlecht.push(f.name); if (e?.name === "QuotaExceededError") { regalFehler("Der Speicher deines Browsers ist voll. Entferne ein Spiel und versuch es noch einmal."); await regalZeigen(); return; } }
  }
  navigator.storage?.persist?.().catch(() => {});
  if (schlecht.length) regalFehler(`${schlecht.slice(0, 3).join(", ")}${schlecht.length > 3 ? " und weitere" : ""}: Das ist kein NES- oder SNES-Spiel. Es gehen .nes, .sfc, .smc oder eine .zip damit.`);
  await regalZeigen(); if (neu === 1) document.querySelector(`[data-id="${zuletzt}"]`)?.focus(); if (neu > 1) toast(`${neu} Spiele sind im Regal`);
}

// ---------- Regal ----------
const bildUrls = new Set(), urlAus = b => { const u = URL.createObjectURL(b); bildUrls.add(u); return u; };
function modul(s) {
  const li = el("li", "k-modul " + s.art), b = el("button"), et = el("span", "k-etikett"), titel = () => et.replaceChildren(el("em", "", s.name)); b.type = "button"; b.dataset.id = s.id;
  if (s.cover || s.bild) { const i = el("img", s.cover ? "k-cover" : ""); i.alt = ""; i.onerror = titel; i.src = s.cover || urlAus(s.bild); et.append(i); } else titel();
  b.append(et, el("b", "", s.name), el("small", "", `${s.art.toUpperCase()} · ${s.dauer > 1 ? zeit(s.dauer) + " gespielt" : s.info || "neu"}`)); b.onclick = () => starten(s);
  const m = el("button", "k-mehr", "⋯"); m.type = "button"; m.setAttribute("aria-label", `Mehr zu ${s.name}`); m.onclick = () => spielMenue(s); li.append(b, m); return li;
}
async function regalZeigen() {
  let eigene = []; try { eigene = await alle("spiele"); } catch { regalFehler("Dein Browser gibt keinen Speicher frei (privates Fenster?). Die freien Spiele gehen, eigene kannst du hier nicht ablegen."); }
  const da = new Map(eigene.map(s => [s.id, s])), mit = f => ({...da.get(f.id), ...f}), neueste = (a, b) => (b.zuletzt || b.dazu || 0) - (a.zuletzt || a.dazu || 0);
  const von = VON.map(mit), dein = [...eigene.filter(s => !s.datei), ...FREI.map(mit)].sort(neueste), liste = [...von, ...dein].sort(neueste);
  for (const u of bildUrls) URL.revokeObjectURL(u); bildUrls.clear();
  $("#von").replaceChildren(...von.map(modul)); $("#vonBereich").hidden = !von.length; $("#regalTitel").hidden = !von.length; $("#regal").replaceChildren(...dein.map(modul));
  try { const z = liste.find(s => s.zuletzt); localStorage.setItem("kontoKonsole", JSON.stringify({spiele: liste.length, dauer: liste.reduce((a, s) => a + (s.dauer || 0), 0), zuletzt: z?.name || null, art: z?.art})); } catch {}   // für die Kachel auf der Startseite; „konto…“ bleibt auf diesem Gerät
}
async function spielMenue(s) {
  const d = el("div", "k-liste"), eigen = !s.datei, punkt = (t, tu, k = "") => { const b = el("button", "k-knopf " + k, t); b.type = "button"; b.onclick = tu; d.append(b); };
  punkt("Von vorn starten", () => { zu(); starten(s, true); });
  if (s.id.startsWith("babachu-")) punkt("Link zum Spiel kopieren", async () => { const u = new URL("konsole.html", location.href); u.searchParams.set("spiel", s.id.slice(8)); zu(); try { await navigator.clipboard.writeText(u.href); toast("Link kopiert"); } catch { prompt("Link zum Spiel:", u.href); } });
  if (eigen) punkt("Umbenennen", async () => { const f = el("form", "k-liste"), i = el("input"); i.value = s.name; i.maxLength = 80; i.setAttribute("aria-label", "Name"); i.style.cssText = "height:44px;padding:0 12px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:#1d1f2e;color:#fff;font:600 16px system-ui"; const b = el("button", "k-knopf haupt", "Umbenennen"); f.append(i, b); f.onsubmit = async ev => { ev.preventDefault(); if (i.value.trim()) await spielAendern(s.id, {name: i.value.trim()}); zu(); regalZeigen(); }; dialog("Umbenennen", f); i.select(); });
  const bat = await lesen("batterie", s.id).catch(() => null);
  if (bat) punkt("Spielstand als .srm sichern", () => { const a = el("a"); a.href = URL.createObjectURL(new Blob([bat])); a.download = s.name.replace(/[^\p{L}\p{N} ._-]/gu, "") + ".srm"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });
  punkt("Spielstand aus .srm einsetzen", () => { const i = el("input"); i.type = "file"; i.accept = ".srm,.sav"; i.onchange = async () => { const f = i.files[0]; if (!f || f.size > 2 ** 20) return; await schreiben("batterie", new Uint8Array(await f.arrayBuffer()), s.id); await loeschen("staende", s.id + ":auto"); zu(); toast("Spielstand eingesetzt. Beim nächsten Start ist er da."); }; i.click(); });
  punkt(eigen ? "Spiel und Spielstände löschen" : "Spielstände löschen", () => { const w = el("div", "k-liste"); w.append(el("p", "", eigen ? `„${s.name}“ und alle Spielstände dazu verschwinden aus diesem Browser. Das lässt sich nicht rückgängig machen.` : `Alle Spielstände von „${s.name}“ verschwinden aus diesem Browser. Das lässt sich nicht rückgängig machen.`)); const j = el("button", "k-knopf weg", "Endgültig löschen"); j.type = "button"; j.onclick = async () => { for (const x of await staendeVon(s.id)) await loeschen("staende", x.id); await loeschen("batterie", s.id); await loeschen("roms", s.id); await loeschen("spiele", s.id); zu(); regalZeigen(); }; w.append(j); dialog("Wirklich löschen?", w); }, "weg");
  dialog(s.name, d);
}
const spielAendern = async (id, mehr) => { const a = await lesen("spiele", id), f = feste().find(f => f.id === id); if (a || f) await schreiben("spiele", {...a, ...f, ...mehr}); };

// ---------- Dialog ----------
const D = $("#dialog"); let dialogDanach = null;
function dialog(titel, inhalt, danach) { $("#dialogTitel").textContent = titel; $("#dialogInhalt").replaceChildren(inhalt); if (danach) dialogDanach = danach; if (!D.open) D.showModal(); }
const zu = () => { if (D.open) D.close(); };
D.addEventListener("close", () => { faengt = null; const d = dialogDanach; dialogDanach = null; d?.(); });
D.addEventListener("click", ev => { if (ev.target === D) { const r = D.getBoundingClientRect(); if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) zu(); } });

// ---------- Bild ----------
const leinwand = $("#bild"), buehne = $("#buehne"), roh = document.createElement("canvas"), rohC = roh.getContext("2d", {willReadFrequently: true}), glanz = $("#glanz").getContext("2d");
let gl = null, ort = {}, zeichner2d = null, groesse = "";
const FS = `precision highp float;varying vec2 u;uniform sampler2D t;uniform vec2 q,z;uniform int f;
vec3 hol(vec2 p){return texture2D(t,p/q).rgb;}
void main(){vec2 p=u*q;vec2 s=z/q;
 if(f==1){gl_FragColor=vec4(hol(p),1.);return;}
 vec2 m=floor(p)+.5,d=p-m;vec2 g=clamp(d*s+0.,-.5,.5);vec2 k=m+sign(d)*max(abs(d)*s-(s*.5-.5),0.);
 if(f==0){gl_FragColor=vec4(hol(k),1.);return;}
 vec2 c=u*2.-1.;c*=1.+.018*c.yx*c.yx;vec2 w=c*.5+.5;if(w.x<0.||w.y<0.||w.x>1.||w.y>1.){gl_FragColor=vec4(0,0,0,1);return;}
 p=w*q;float zl=q.y>300.?q.y*.5:q.y;float y=w.y*zl;vec3 a=vec3(0.);float n=0.;
 for(int i=-1;i<=1;i++){float r=float(i)*.62;float e=exp(-r*r*1.6);a+=hol(vec2(p.x+r,p.y))*e;n+=e;}a/=n;
 float h=dot(a,vec3(.3,.6,.1));float zeile=fract(y)-.5;float st=mix(7.,3.2,h);float b=exp(-zeile*zeile*st);if(z.y/zl<2.5)b=mix(b,1.,.6);
 float sp=mod(gl_FragCoord.x,3.);vec3 mk=sp<1.?vec3(1.,.8,.8):sp<2.?vec3(.8,1.,.8):vec3(.8,.8,1.);
 a=pow(a,vec3(1.08))*b*mk*1.6;vec2 v=c*c;a*=1.-.2*(v.x*v.x+v.y*v.y);gl_FragColor=vec4(a,1.);}`;
function glAn() {
  gl = leinwand.getContext("webgl", {alpha: false, antialias: false, depth: false}); if (!gl) { zeichner2d = leinwand.getContext("2d"); return; }
  const sch = (a, q) => { const s = gl.createShader(a); gl.shaderSource(s, q); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; }, p = gl.createProgram();
  gl.attachShader(p, sch(gl.VERTEX_SHADER, "attribute vec2 a;varying vec2 u;void main(){u=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0,1);}")); gl.attachShader(p, sch(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, "a"); gl.vertexAttribPointer(gl.getAttribLocation(p, "a"), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, w] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, w);
  for (const n of "qzf") ort[n] = gl.getUniformLocation(p, n);
}
leinwand.addEventListener("webglcontextlost", ev => ev.preventDefault()); leinwand.addEventListener("webglcontextrestored", () => { glAn(); zeichnen(); });
function bildGroesse() {
  if (!S.kern) return; const {b, h} = S.kern.pixel(), r = buehne.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 3), zeilen = h > 300 ? h / 2 : h; if (!b || !r.width || !r.height) return;
  const seite = E.format === "tv" ? S.kern.seite : (b > 300 ? b / 2 : b) / zeilen; let hoch = Math.min(r.height, r.width / seite);
  if (E.format === "ganz") { const g = Math.floor(hoch * dpr / zeilen); if (g >= 1) hoch = g * zeilen / dpr; }
  const wt = Math.round(hoch * seite * dpr), ht = Math.round(hoch * dpr), neu = `${wt}x${ht}`; if (neu === groesse) return; groesse = neu;
  leinwand.width = wt; leinwand.height = ht; leinwand.style.width = wt / dpr + "px"; leinwand.style.height = ht / dpr + "px"; buehne.style.setProperty("--b", wt / dpr + "px"); buehne.style.setProperty("--h", ht / dpr + "px"); if (gl) gl.viewport(0, 0, wt, ht);
}
let bildTakt = 0, bildMass = "";
function zeichnen() {
  const p = S.kern?.pixel(); if (!p?.b) return; if (bildMass !== p.b + "x" + p.h) { bildMass = p.b + "x" + p.h; groesse = ""; } if (!groesse) bildGroesse();
  if (gl) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, p.b, p.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(p.d.buffer, p.d.byteOffset, p.d.length)); gl.uniform2f(ort.q, p.b, p.h); gl.uniform2f(ort.z, leinwand.width, leinwand.height); gl.uniform1i(ort.f, {scharf: 0, weich: 1, roehre: 2}[E.filter] ?? 0); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  else { rohMalen(p); zeichner2d.imageSmoothingEnabled = E.filter === "weich"; zeichner2d.drawImage(roh, 0, 0, leinwand.width, leinwand.height); }
  if (E.glanz && bildTakt++ % 8 === 0) { rohMalen(p); glanz.globalAlpha = ruhig ? .05 : .3; glanz.drawImage(roh, 0, 0, 24, 18); }
}
function rohMalen(p = S.kern.pixel()) { if (roh.width !== p.b || roh.height !== p.h) { roh.width = p.b; roh.height = p.h; } rohC.putImageData(new ImageData(p.d.slice(), p.b, p.h), 0, 0); }
const schnappschuss = async () => { rohMalen(); const c = document.createElement("canvas"); c.width = 256; c.height = 192; const x = c.getContext("2d"); x.imageSmoothingEnabled = roh.width > 256; x.drawImage(roh, 0, 0, 256, 192); return new Promise(ok => c.toBlob(ok, "image/webp", .86)); };
new ResizeObserver(() => { groesse = ""; if (S.kern) { zeichnen(); filmMalen(); } }).observe(buehne);

// ---------- Ton ----------
const T = {ctx: null, knoten: null, laut: null};
async function tonAn(rate) {
  try {
    if (!T.ctx) { T.ctx = new AudioContext({latencyHint: "interactive"}); T.laut = T.ctx.createGain(); T.laut.connect(T.ctx.destination); await T.ctx.audioWorklet.addModule("konsole/ton.js" + V); T.knoten = new AudioWorkletNode(T.ctx, "konsolen-ton", {numberOfInputs: 0, outputChannelCount: [2]}); T.knoten.connect(T.laut); }
    T.knoten?.port.postMessage({rate}); T.laut.gain.value = E.laut ** 2; if (T.ctx.state !== "running") T.ctx.resume().catch(() => {});
  } catch (e) { console.warn("Ton geht nicht:", e); }
}
const tonRaus = d => { if (T.knoten && d.length) T.knoten.port.postMessage(d, [d.buffer]); };
const tonUm = d => { const n = d.length, r = new Int16Array(n); for (let i = 0; i < n; i += 2) { r[i] = d[n - 2 - i] * .6; r[i + 1] = d[n - 1 - i] * .6; } return r; };

// ---------- Eingaben ----------
const gedrueckt = new Set(), finger = new Map(); let fingerBits = 0, padSystem = {}, padVor = {}, rueckMaus = false, vorMaus = false, faengt = null;
const bitsAus = (belegung, hat) => { let b = 0; for (const k in BITS) if (belegung[k] && hat(belegung[k])) b |= 1 << BITS[k]; return b; };
const sauber = b => { if ((b & 48) === 48) b &= ~48; if ((b & 192) === 192) b &= ~192; return b; };   // links+rechts zugleich gab es am echten Pad nicht
const padHat = p => w => { const n = parseInt(w.slice(1)); return w[0] === "k" ? !!p.buttons[n]?.pressed || (p.buttons[n]?.value || 0) > .45 : w.endsWith("+") ? p.axes[n] > .55 : p.axes[n] < -.55; };
const pads = () => { try { return [...navigator.getGamepads()].filter(p => p?.connected && p.buttons.length > 3); } catch { return []; } };
function eingaben() {
  const art = S.spiel.art, t = E.tasten, da = c => gedrueckt.has(c); let a = bitsAus(t[art], da) | fingerBits, b = bitsAus(t[art + "2"], da); const P = pads().slice(0, 2);
  P.forEach((p, i) => { const h = padHat(p); let z = bitsAus(E.pad[art], h); if (p.axes[0] < -.5) z |= 64; if (p.axes[0] > .5) z |= 128; if (p.axes[1] < -.5) z |= 16; if (p.axes[1] > .5) z |= 32; if (i) b |= z; else a |= z; });
  return [sauber(a), sauber(b)];
}
function padSystemLesen() { const P = pads(); padSystem = {}; for (const k in E.pad.system) if (E.pad.system[k]) padSystem[k] = P.some(p => padHat(p)(E.pad.system[k])); padSystem.start = P.some(p => padHat(p)(E.pad[S.spiel?.art || "snes"].start)); const neu = k => padSystem[k] && !padVor[k]; for (const k of ["pause", "speichern", "laden", "vollbild"]) if (neu(k)) befehl(k); if (neu("start") && S.modus === "pause" && !D.open) weiter(); padVor = padSystem; }
const systemTaste = c => Object.keys(E.tasten.system).find(k => E.tasten.system[k] === c);
const spielTaste = c => ["", "2"].some(n => Object.values(E.tasten[S.spiel.art + n] || {}).includes(c));
addEventListener("keydown", ev => {
  if (faengt?.art === "taste") { ev.preventDefault(); ev.stopPropagation(); faengt.fertig(ev.code === "Escape" ? undefined : ev.code === "Backspace" || ev.code === "Delete" ? null : ev.code); return; }
  if (!S.kern || D.open || ev.ctrlKey || ev.metaKey || ev.altKey) return; const c = ev.code, sys = systemTaste(c);
  if (S.modus === "pause") { if (c === "Escape" || sys === "pause") { ev.preventDefault(); weiter(); } else if (sys && !(document.activeElement?.closest("button") && c === "Space")) { ev.preventDefault(); if (!ev.repeat) { gedrueckt.add(c); befehl(sys); } } return; }
  if (c === "Escape" && !document.fullscreenElement) { ev.preventDefault(); pause(); return; }
  if (sys || spielTaste(c)) { ev.preventDefault(); if (!ev.repeat) { gedrueckt.add(c); if (sys) befehl(sys); } }
}, true);
addEventListener("keyup", ev => { if (gedrueckt.delete(ev.code)) ev.preventDefault(); }, true);
addEventListener("blur", () => { gedrueckt.clear(); fingerWeg(); if (S.modus === "spielt" || S.modus === "rueck") pause(); });
document.addEventListener("visibilitychange", () => { if (document.hidden && S.kern) { if (S.modus !== "pause") pause(); sichernStill(); } });
const befehl = k => { if (k === "pause") S.modus === "pause" ? weiter() : pause(); else if (k === "speichern") speichern(); else if (k === "laden") letztenLaden(); else if (k === "vollbild") vollbild(); };

// Touch: jeder Finger wird laufend verfolgt, so kann man von Taste zu Taste rutschen
const feld = $("#touch"), kreuz = $("[data-kreuz]");
function fingerWeg() { finger.clear(); fingerNeu(); }
function fingerNeu() {
  let b = 0, x = 0, y = 0; for (const f of finger.values()) { b |= f.bits; if (f.kreuz) { x = f.x; y = f.y; } } if (b & ~fingerBits) try { navigator.vibrate?.(8); } catch {} fingerBits = b;
  for (const k of feld.querySelectorAll("[data-b]")) k.classList.toggle("an", !!(b >> BITS[k.dataset.b] & 1)); kreuz.classList.toggle("an", !!(b & 240)); kreuz.style.setProperty("--x", x); kreuz.style.setProperty("--y", y);
}
function fingerSetzen(ev) {
  const f = finger.get(ev.pointerId); if (!f) return;
  if (f.kreuz) { const r = kreuz.getBoundingClientRect(), dx = (ev.clientX - r.left - r.width / 2) / (r.width / 2), dy = (ev.clientY - r.top - r.height / 2) / (r.height / 2), l = Math.hypot(dx, dy); f.bits = 0; f.x = l ? dx / Math.max(1, l) : 0; f.y = l ? dy / Math.max(1, l) : 0; if (l > .2) { const w = Math.atan2(dy, dx) / Math.PI * 4; if (Math.abs(w) < 1.4) f.bits |= 128; if (Math.abs(w) > 2.6) f.bits |= 64; if (w > .6 && w < 3.4) f.bits |= 32; if (w < -.6 && w > -3.4) f.bits |= 16; } }
  else { let nah = null, weit = 46; for (const k of feld.querySelectorAll("[data-b]")) { const r = k.getBoundingClientRect(); if (!r.width) continue; const d = Math.hypot(Math.max(r.left - ev.clientX, 0, ev.clientX - r.right), Math.max(r.top - ev.clientY, 0, ev.clientY - r.bottom)); if (d < weit) { weit = d; nah = k; } } f.bits = nah ? 1 << BITS[nah.dataset.b] : 0; }
  fingerNeu();
}
feld.addEventListener("pointerdown", ev => { if (S.modus === "pause") return; ev.preventDefault(); try { feld.setPointerCapture(ev.pointerId); } catch {} const r = kreuz.getBoundingClientRect(); finger.set(ev.pointerId, {bits: 0, kreuz: ev.clientX > r.left - 24 && ev.clientX < r.right + 24 && ev.clientY > r.top - 24 && ev.clientY < r.bottom + 24}); fingerSetzen(ev); });
feld.addEventListener("pointermove", fingerSetzen); for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) feld.addEventListener(n, ev => { if (finger.delete(ev.pointerId)) fingerNeu(); }); feld.addEventListener("contextmenu", ev => ev.preventDefault());
const fingerModus = an => $("#spielSeite").classList.toggle("finger", an);
addEventListener("pointerdown", ev => { if (ev.pointerType === "touch") fingerModus(true); }, {capture: true, passive: true});

// ---------- Ablauf ----------
let letzte = 0, rest = 0, rueckSeit = 0, rueckOrt = 0, dauer = 0, schirm = 16.7, schleifeId = 0, batterieVor = "", batterieUhr = 0;
function schleife(jetzt) {
  schleifeId = requestAnimationFrame(schleife); const k = S.kern; if (!k) return; const dt = Math.min(100, jetzt - letzte); letzte = jetzt; if (dt > 2 && dt < 60) schirm += (dt - schirm) * .04;
  padSystemLesen(); if (!S.kern) return;
  const willRueck = !D.open && (rueckMaus || gedrueckt.has(E.tasten.system.rueck) || padSystem.rueck), willVor = vorMaus || gedrueckt.has(E.tasten.system.vor) || padSystem.vor;
  if (willRueck && S.modus !== "rueck" && S.modus !== "stelle") rueckAn(jetzt); else if (!willRueck && S.modus === "rueck") rueckAus();
  if (S.modus === "spielt") spielen(k, dt, willVor); else if (S.modus === "rueck") spulen(k, dt, jetzt);
}
function spielen(k, dt, schnell) {
  const v = schirm * k.takt / 1000, teiler = Math.max(1, Math.round(1 / v)); let n;   // passt der Bildschirm (60, 120, 180 Hz …), läuft das Spiel genau im Takt mit, sonst nach der Uhr
  if (schnell) { n = Math.max(1, Math.round(v * E.tempo)); rest = 0; }
  else if (Math.abs(v * teiler - 1) < .02) { rest += Math.max(1, Math.round(dt / schirm)) / teiler; n = Math.floor(rest + 1e-6); rest -= n; } else { rest += dt * k.takt / 1000; n = Math.floor(rest); rest -= n; }
  n = Math.min(n, 8); if (!n) return; const [a, b] = eingaben();
  for (let i = 0; i < n; i++) { const still = schnell && i < n - 1; k.bild(a, b, still); k.merken(); if (!still) tonRaus(k.ton().slice()); filmMerken(); }
  dauer += n / k.takt; zeichnen(); anzeige(schnell ? `▶▶ ${E.tempo}×` : ""); if (++batterieUhr >= 300) { batterieUhr = 0; batterieSichern(); } filmTakt();
}
// ----- Zurückspulen: halten = zurück, erst 1×, dann 2×, dann 4× -----
function rueckAn(jetzt) { if (!S.kern.anzahl) return; S.modus = "rueck"; rueckSeit = jetzt; rueckOrt = S.kern.ort; buehne.classList.add("rueck"); $("#rueckKnopf").classList.add("an"); $("#halt").hidden = true; $("#spielSeite").classList.remove("steht"); }
function spulen(k, dt, jetzt) {
  const s = (jetzt - rueckSeit) / 1000, tempo = s < 1 ? 1 : s < 3 ? 2 : 4; rest += dt * k.takt / 1000 * tempo; let n = Math.floor(rest); rest -= n; if (!n) return;
  if (k.ort <= 1) { anzeige("Anfang erreicht"); return; }
  if (n > 2) { k.zu(k.ort - n + 2, false); n = 2; } for (; n--;) { k.zu(k.ort - 1); if (E.rueckTon) tonRaus(tonUm(k.ton())); }
  zeichnen(); anzeige(`◀◀ ${((rueckOrt - k.ort) / k.takt).toFixed(1).replace(".", ",")} s`); filmTakt(true);
}
function rueckAus() { buehne.classList.remove("rueck"); $("#rueckKnopf").classList.remove("an"); weiter(); }
function weiter() {   // ab der gezeigten Stelle weiterspielen
  const k = S.kern; if (!k || S.modus === "spielt") return; zu(); if (k.anzahl) k.weiter(); filmKuerzen(); S.modus = "spielt"; letzte = performance.now(); rest = 0; $("#halt").hidden = true; $("#spielSeite").classList.remove("steht"); $("#pauseKnopf").textContent = "Pause"; anzeige(""); T.ctx?.resume().catch(() => {}); if (!D.open) document.activeElement?.blur?.(); wach(true);
}
function pause(text = "Weiterspielen") { if (!S.kern) return; buehne.classList.remove("rueck"); $("#rueckKnopf").classList.remove("an"); S.modus = "pause"; rueckMaus = vorMaus = false; $("#haltText").textContent = text; $("#halt").hidden = false; $("#spielSeite").classList.add("steht"); $("#pauseKnopf").textContent = "Weiter"; anzeige(""); fingerWeg(); filmMalen(); wach(false); if (!D.open) $("#halt").focus({preventScroll: true, focusVisible: false}); }
let sperre = null; async function wach(an) { try { if (an) sperre ??= await navigator.wakeLock?.request("screen"); else { await sperre?.release(); sperre = null; } } catch { sperre = null; } }
const anzeige = t => { const a = $("#anzeige"); if (t) a.textContent = t; a.classList.toggle("da", !!t); };

// ---------- Filmstreifen: jede Sekunde ein kleines Bild, ziehen springt an die Stelle ----------
const F = {bilder: [], nr: 0, el: $("#film"), c: $("#filmBild"), kopf: $("#filmKopf"), zeit: $("#filmZeit"), alt: 0};   // nr: Bilder seit Spielstart an der Schreibstelle
const filmFenster = () => { const k = S.kern, n = k.anzahl, lang = Math.round(k.takt * 120), von = Math.min(Math.max(0, n - lang), Math.max(0, k.ort - 60)); return {von, bis: Math.max(n, von + 1), n}; };
function filmMerken() { F.nr++; if (F.nr % 60 !== 1) return; rohMalen(); const c = document.createElement("canvas"); c.width = 72; c.height = 54; c.getContext("2d").drawImage(roh, 0, 0, 72, 54); F.bilder.push({nr: F.nr, c}); const weg = F.nr - S.kern.anzahl; while (F.bilder.length > 1 && F.bilder[1].nr < weg) F.bilder.shift(); }
function filmKuerzen() { const k = S.kern; F.nr -= k.anzahl - k.ort; while (F.bilder.length && F.bilder.at(-1).nr > F.nr) F.bilder.pop(); }
function filmMalen() {
  const k = S.kern; if (!k) return; const r = F.el.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2), b = Math.round(r.width * dpr), h = Math.round(r.height * dpr); if (!b || !h) return; if (F.c.width !== b || F.c.height !== h) { F.c.width = b; F.c.height = h; }
  const x = F.c.getContext("2d"), {von, bis, n} = filmFenster(), null0 = F.nr - n, loch = Math.max(3, Math.round(h * .1)), fh = h - 2 * loch, fb = Math.round(fh * 4 / 3) + 2; x.fillStyle = "#08080d"; x.fillRect(0, 0, b, h); if (!n) return;
  for (let p = 0; p < b; p += fb) { const nr = null0 + von + (bis - von) * Math.min(1, (p + fb / 2) / b); let bild = null; for (const f of F.bilder) { if (f.nr > nr && bild) break; bild = f; } if (bild) x.drawImage(bild.c, p, loch, fb - 2, fh); }
  x.fillStyle = "rgba(255,255,255,.3)"; for (let p = 2; p < b; p += loch * 2.2) { x.fillRect(p, loch * .25, loch, loch * .5); x.fillRect(p, h - loch * .75, loch, loch * .5); } filmKopf();
}
function filmKopf() { const k = S.kern, {von, bis, n} = filmFenster(), p = Math.min(1, (k.ort - von) / (bis - von)), hinten = (n - k.ort) / k.takt; F.kopf.style.left = `min(calc(100% - 2px),${(p * 100).toFixed(2)}%)`; const t = hinten > .1 ? `−${hinten.toFixed(1).replace(".", ",")} s` : "jetzt"; if (F.zeit.textContent !== t) F.zeit.textContent = t; F.el.setAttribute("aria-valuemax", Math.round(n / k.takt)); F.el.setAttribute("aria-valuenow", Math.round(k.ort / k.takt)); F.el.setAttribute("aria-valuetext", hinten > .1 ? `${hinten.toFixed(1)} Sekunden zurück` : "jetzt"); }
function filmTakt(kopf) { const j = performance.now(); if (j - F.alt > (kopf ? 120 : 1000)) { F.alt = j; filmMalen(); } else if (kopf) filmKopf(); }
let filmZug = null;
function stelle(n) { const k = S.kern; k.zu(Math.max(1, Math.min(k.anzahl, n))); zeichnen(); filmKopf(); }
F.el.addEventListener("pointerdown", ev => { if (!S.kern?.anzahl) return; ev.preventDefault(); F.el.setPointerCapture(ev.pointerId); if (S.modus !== "pause") pause(); S.modus = "stelle"; $("#halt").hidden = true; filmZug = filmFenster(); zieh(ev); });
const zieh = ev => { const r = F.el.getBoundingClientRect(); stelle(filmZug.von + (filmZug.bis - filmZug.von) * Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width))); };
F.el.addEventListener("pointermove", ev => { if (filmZug) zieh(ev); }); for (const n of ["pointerup", "pointercancel"]) F.el.addEventListener(n, () => { if (!filmZug) return; filmZug = null; pause("Ab hier weiterspielen"); });
F.el.addEventListener("keydown", ev => { const s = {ArrowLeft: -1, ArrowRight: 1, PageDown: -10, PageUp: 10}[ev.key]; if (!s || S.modus !== "pause") return; ev.preventDefault(); stelle(S.kern.ort + s * S.kern.takt); $("#haltText").textContent = "Ab hier weiterspielen"; });

// ---------- Speichern ----------
const summe = d => { let h = 2166136261; for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619); return h; };
async function batterieSichern() { const k = S.kern, s = S.spiel, d = k?.batterie(); if (!d || !s) return; const q = summe(d); if (q === batterieVor) return; batterieVor = q; await schreiben("batterie", d, s.id).catch(() => {}); }
const aufStelle = () => { const k = S.kern; if (S.modus !== "spielt" && k.anzahl) k.weiter(); };   // beim Spulen steckt im Kern nur das Vorschaubild; gespeichert wird immer die gezeigte Stelle
async function standAblegen(id, mehr) { const k = S.kern, s = S.spiel; aufStelle(); const d = k.sichern(); if (!d) return null; const bild = await schnappschuss(), w = {id, spiel: s.id, zeit: Date.now(), kern: KERNSTAND, fassung: s.fassung || null, bild, daten: await packen(d), ...mehr}; await schreiben("staende", w); return w; }
async function speichern() {
  if (!S.kern) return; try { if (!await standAblegen(`${S.spiel.id}:${Date.now()}`)) throw 0; const l = (await staendeVon(S.spiel.id)).filter(x => !x.id.endsWith(":auto")).sort((a, b) => b.zeit - a.zeit); for (const x of l.slice(24)) await loeschen("staende", x.id); toast("Gespeichert"); } catch { toast("Speichern ging nicht. Ist der Browser-Speicher voll?"); }
}
async function standLaden(w, frisch) {   // im laufenden Spiel bleibt der Film erhalten: auch ein Laden lässt sich zurückspulen
  const k = S.kern; try { const d = await auspacken(w.daten); if (S.kern !== k || w.kern !== KERNSTAND) throw 0; if (k.anzahl) { aufStelle(); filmKuerzen(); } if (!k.laden(d)) throw 0; if (frisch) k.leeren(); k.bild(0, 0); k.merken(); filmMerken(); zeichnen(); filmMalen(); return true; } catch { return false; } }
async function letztenLaden() { const l = (await staendeVon(S.spiel.id)).filter(x => !x.id.endsWith(":auto")).sort((a, b) => b.zeit - a.zeit); if (!l.length) { toast("Noch nichts gespeichert"); return; } if (await standLaden(l[0])) { S.modus = "pause"; weiter(); toast("Geladen"); } else toast("Dieser Stand lässt sich nicht mehr laden"); }
async function staendeZeigen() {
  pause(); const l = (await staendeVon(S.spiel.id)).sort((a, b) => b.zeit - a.zeit); const box = el("div"); if (!l.length) box.append(el("p", "", "Noch nichts gespeichert. Mit „Speichern“ hältst du die aktuelle Stelle fest.")); const ul = el("ul", "k-staende"), urls = [];
  for (const w of l) { const li = el("li"), b = el("button"), i = el("img"), auto = w.id.endsWith(":auto"); b.type = "button"; i.alt = ""; i.src = URL.createObjectURL(w.bild); urls.push(i.src); const dt = new Date(w.zeit); b.append(i, el("span", "", ((w.fassung || null) !== (S.spiel.fassung || null) ? "Ältere Version, " : "") + (auto ? "Automatisch, " : "") + dt.toLocaleDateString("de-DE", {day: "numeric", month: "short"}) + ", " + dt.toLocaleTimeString("de-DE", {hour: "2-digit", minute: "2-digit"})));
    b.onclick = async () => { if (await standLaden(w)) { zu(); S.modus = "pause"; weiter(); } else toast("Dieser Stand lässt sich nicht mehr laden"); }; li.append(b); if (!auto) { const x = el("button", "k-mehr", "✕"); x.type = "button"; x.setAttribute("aria-label", "Diesen Stand löschen"); x.onclick = async () => { await loeschen("staende", w.id); li.remove(); }; li.append(x); } ul.append(li); }
  box.append(ul); dialog("Gespeicherte Stellen", box, () => urls.forEach(u => URL.revokeObjectURL(u)));
}
async function sichernStill() { const k = S.kern, s = S.spiel; if (!k || !s) return; try { aufStelle(); await batterieSichern(); const w = await standAblegen(s.id + ":auto"); const d = dauer; dauer = 0; const alt = await lesen("spiele", s.id) || s; await spielAendern(s.id, {zuletzt: Date.now(), dauer: (alt.dauer || 0) + d, ...(w ? {bild: w.bild} : {})}); } catch (e) { console.warn(e); } }

// ---------- Starten und Beenden ----------
function neuStarten() { if (S.modus !== "spielt") weiter(); S.kern.neustart(); toast("Neu gestartet. Zurückspulen macht es rückgängig."); }
let startet = false;
async function starten(s, vonVorn = false) {
  if (startet) return; startet = true; regalFehler(""); const knopf = document.querySelector(`[data-id="${CSS.escape(s.id)}"] small`), alt = knopf?.textContent; if (knopf) knopf.textContent = "Wird eingelegt …";
  const tonBereit = tonAn(48000);   // gleich im Klick, sonst bleibt der Ton stumm
  try {
    const rom = s.datei ? new Uint8Array(await fetch(s.datei + (s.fassung ? "?v=" + s.fassung : V)).then(r => { if (!r.ok) throw Error(r.status === 404 && s.fassung ? "Wartet" : "Netz"); return r.arrayBuffer(); })) : await lesen("roms", s.id); if (!rom) throw Error("ROM");
    const bat = await lesen("batterie", s.id).catch(() => null), klein = (navigator.deviceMemory || 8) <= 3;
    const k = await Kern.starten(s.art, rom, {batterie: bat, puffer: klein ? 32 : 64, version: V}); S.kern = k; S.spiel = s; batterieVor = bat ? summe(bat) : ""; dauer = 0; F.bilder = []; F.nr = 0; groesse = bildMass = "";
    $("#spielName").textContent = s.name; $("#regalSeite").hidden = true; const sp = $("#spielSeite"); sp.hidden = false; sp.classList.toggle("nes", s.art === "nes"); if (matchMedia("(pointer:coarse)").matches) fingerModus(true); sp.append($("#toast")); if (!gl && !zeichner2d) glAn(); glanz.clearRect(0, 0, 24, 18); $("#glanz").hidden = !E.glanz; scrollTo(0, 0);
    await tonBereit; tonAn(k.rate); const auto = vonVorn ? null : await lesen("staende", s.id + ":auto").catch(() => null); const fort = auto && (auto.fassung || null) === (s.fassung || null) && await standLaden(auto, true);   // nach einem Update des Spiels passt der alte Stand nicht mehr if (!fort) { k.bild(0, 0); k.merken(); filmMerken(); }
    S.modus = "pause"; weiter(); cancelAnimationFrame(schleifeId); schleifeId = requestAnimationFrame(schleife); history.pushState({spiel: 1}, "", "#spiel");
    if (fort) toast("Weiter, wo du aufgehört hast", "Von vorn", neuStarten); else tippZeigen();
  } catch (e) { console.error(e); S.kern = S.spiel = null; S.modus = "regal"; $("#spielSeite").hidden = true; $("#regalSeite").hidden = false; regalFehler(e.message === "Wartet" ? `„${s.name}“ ist noch nicht online. Nach dem Hochladen braucht GitHub ein bis zwei Minuten.` : e.message === "Netz" || e instanceof TypeError ? "Der Emulator konnte nicht geladen werden. Prüf deine Internetverbindung." : `„${s.name}“ lässt sich nicht starten. Die Datei ist vielleicht beschädigt.`); if (knopf) knopf.textContent = alt; }
  startet = false;
}
function tippZeigen() { let n = 0; try { n = +localStorage.getItem("konsoleTipp") || 0; if (n < 3) localStorage.setItem("konsoleTipp", n + 1); } catch {} if (n < 3) toast($("#spielSeite").classList.contains("finger") ? "Zurückspulen: Knopf gedrückt halten" : `Zurückspulen: ${tastenName(E.tasten.system.rueck)} gedrückt halten`); }
async function beenden(ausVerlauf) {
  if (!S.kern) return; if (S.modus !== "pause") pause(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); zu(); await sichernStill(); cancelAnimationFrame(schleifeId); S.kern = S.spiel = null; S.modus = "regal"; T.ctx?.suspend().catch(() => {}); document.body.append($("#toast")); $("#toast").classList.remove("da");
  $("#spielSeite").hidden = true; $("#regalSeite").hidden = false; if (!ausVerlauf && location.hash === "#spiel") history.back(); await regalZeigen();
}
addEventListener("popstate", () => { if (location.hash !== "#spiel") beenden(true); }); addEventListener("pagehide", () => { if (S.kern) sichernStill(); });

// ---------- Einstellungen und Belegung ----------
let tastaturPlan = null; navigator.keyboard?.getLayoutMap?.().then(m => tastaturPlan = m).catch(() => {});
const TASTE = {ArrowUp: "Pfeil hoch", ArrowDown: "Pfeil runter", ArrowLeft: "Pfeil links", ArrowRight: "Pfeil rechts", Space: "Leertaste", Enter: "Enter", ShiftLeft: "Umschalt links", ShiftRight: "Umschalt rechts", ControlLeft: "Strg links", ControlRight: "Strg rechts", AltLeft: "Alt", AltRight: "Alt Gr", Tab: "Tab", CapsLock: "Feststelltaste", KeyZ: "Y", KeyY: "Z", NumpadEnter: "Enter (Ziffernblock)"};
const tastenName = c => { if (!c) return "–"; const m = tastaturPlan?.get(c); if (m && m.trim()) return m.toUpperCase(); return TASTE[c] || c.replace(/^Key|^Digit/, "").replace("Numpad", "Num "); };
const PADNAME = ["A / ✕", "B / ○", "X / □", "Y / △", "LB / L1", "RB / R1", "LT / L2", "RT / R2", "View / Share", "Menü / Options", "Stick links", "Stick rechts", "Kreuz hoch", "Kreuz runter", "Kreuz links", "Kreuz rechts", "Home"];
const padName = w => !w ? "–" : w[0] === "k" ? PADNAME[+w.slice(1)] || "Knopf " + (+w.slice(1) + 1) : `Achse ${parseInt(w.slice(1)) + 1} ${w.at(-1)}`;
let belegTab = null;
function belegungZeigen(tab = belegTab || S.spiel?.art || "nes") {
  belegTab = tab; const box = el("div"), wahl = el("div", "k-wahl"); for (const [k, n] of [["nes", "NES"], ["snes", "SNES"], ["nes2", "NES, Spieler 2"], ["snes2", "SNES, Spieler 2"]]) { const b = el("button", "k-knopf", n); b.type = "button"; b.setAttribute("aria-pressed", String(k === tab)); b.onclick = () => belegungZeigen(k); wahl.append(b); }
  const zwei = tab.endsWith("2"), art = tab.slice(0, tab.startsWith("snes") ? 4 : 3), P = pads(); box.append(wahl, el("p", "", zwei ? "Ein zweiter Controller steuert Spieler 2 von selbst, mit derselben Belegung wie Spieler 1. Hier kannst du ihm auch Tasten geben." : P.length ? `Controller verbunden: ${P.map(p => p.id.replace(/\s*\(.*/, "")).join(", ")}` : "Tippe auf eine Belegung und drück dann die neue Taste. Schließt du einen Controller an, drück einmal einen Knopf darauf, damit ihn der Browser erkennt."));
  const t = el("table", "k-tab"), kopf = el("tr"); for (const n of zwei ? ["Aktion", "Taste"] : ["Aktion", "Taste", "Controller"]) kopf.append(el("th", "", n)); t.append(kopf);
  const zeile = (wo, k) => { const tr = el("tr"); tr.append(el("td", "", NAMEN[k])); for (const g of zwei && wo !== "system" ? ["tasten"] : ["tasten", "pad"]) { const td = el("td"), b = el("button", "k-knopf", (g === "pad" ? padName : tastenName)(E[g][wo]?.[k])); b.type = "button"; b.setAttribute("aria-label", `${NAMEN[k]}: ${g === "pad" ? "Controller" : "Taste"} ändern`); b.onclick = () => fangen(b, g, wo, k); td.append(b); tr.append(td); } t.append(tr); };
  KNOPFE[art].forEach(k => zeile(tab, k)); if (!zwei) KNOPFE.system.forEach(k => zeile("system", k)); const z = el("button", "k-knopf", "Standard wiederherstellen"); z.type = "button"; z.style.marginTop = "16px"; z.onclick = () => { const s = STANDARD(); E.tasten = s.tasten; E.pad = s.pad; einstSpeichern(); belegungZeigen(tab); }; box.append(t, z); const oben = D.open ? D.scrollTop : 0; if (S.kern && !D.open) pause(); dialog("Steuerung", box); D.scrollTop = oben;
}
function fangen(b, g, wo, k) {
  faengt?.ab(); b.classList.add("wartet"); b.textContent = g === "pad" ? "Knopf drücken …" : "Taste drücken …"; let uhr = 0; const ruhe = new Set(); for (const p of pads()) p.buttons.forEach((q, i) => q.pressed && ruhe.add("k" + i));
  const ende = w => { clearInterval(uhr); faengt = null; if (w !== undefined) { const gleich = E[g][wo] ??= {}; if (w) for (const q of [gleich, ...(wo.endsWith("2") ? [] : [wo === "system" ? {} : E[g].system])]) for (const n in q) if (q[n] === w && (q !== gleich || n !== k)) q[n] = null; gleich[k] = w; einstSpeichern(); } belegungZeigen(); };
  faengt = {art: g === "pad" ? "pad" : "taste", fertig: ende, ab: () => { clearInterval(uhr); faengt = null; }};
  if (g === "pad") { const seit = Date.now(); uhr = setInterval(() => { for (const p of pads()) { const i = p.buttons.findIndex((q, i) => (q.pressed || q.value > .5) && !ruhe.has("k" + i)); if (i >= 0) return ende("k" + i); p.buttons.forEach((q, i) => !q.pressed && ruhe.delete("k" + i)); const a = p.axes.findIndex((w, i) => Math.abs(w) > .8 && Math.abs(w) <= 1 && i < 8); if (a >= 0) return ende(`a${a}${p.axes[a] > 0 ? "+" : "-"}`); } if (Date.now() - seit > 8000) ende(undefined); }, 30); }
}
function einstellungenZeigen() {
  if (S.modus !== "pause") pause(); const box = el("div"), zeile = (n, e) => { const l = el("label", "k-zeile"); l.append(el("span", "", n), e); box.append(l); return e; }, wahl = (n, k, liste) => { const s = el("select"); for (const [v, t] of liste) s.append(new Option(t, v, false, String(E[k]) === String(v))); s.onchange = () => { E[k] = typeof E[k] === "number" ? +s.value : s.value; einstSpeichern(); groesse = ""; zeichnen(); }; zeile(n, s); };
  const haken = (n, k, tu) => { const i = el("input"); i.type = "checkbox"; i.checked = E[k]; i.onchange = () => { E[k] = i.checked; einstSpeichern(); tu?.(); }; zeile(n, i); };
  const l = el("input"); l.type = "range"; l.min = 0; l.max = 1; l.step = .05; l.value = E.laut; l.oninput = () => { E.laut = +l.value; einstSpeichern(); if (T.laut) T.laut.gain.value = E.laut ** 2; }; zeile("Lautstärke", l);
  wahl("Bild", "filter", [["scharf", "Scharfe Pixel"], ["roehre", "Röhrenfernseher"], ["weich", "Weich"]]); wahl("Format", "format", [["tv", "Wie am Fernseher"], ["quadrat", "Quadratische Pixel"], ["ganz", "Quadratisch, glatte Vergrößerung"]]); wahl("„Schneller“ läuft mit", "tempo", [[2, "2-fach"], [3, "3-fach"], [5, "5-fach"]]);
  haken("Ton beim Zurückspulen", "rueckTon"); haken("Licht hinter dem Bild", "glanz", () => { $("#glanz").hidden = !E.glanz; });
  const li = el("div", "k-liste"); li.style.marginTop = "18px"; const b = el("button", "k-knopf", "Steuerung ändern"), n = el("button", "k-knopf", "Spiel neu starten"), sp = el("button", "k-knopf", "Stelle speichern"), la = el("button", "k-knopf", "Gespeicherte Stelle laden"); for (const q of [b, n, sp, la]) q.type = "button"; sp.onclick = async () => { await speichern(); zu(); }; la.onclick = staendeZeigen; b.onclick = () => belegungZeigen(S.spiel.art); n.onclick = () => { zu(); neuStarten(); }; li.append(sp, la, b, n); box.append(li); dialog("Einstellungen", box);
}
const vollbild = () => { const s = $("#spielSeite"); if (document.fullscreenElement) document.exitFullscreen(); else s.requestFullscreen?.().then(() => screen.orientation?.lock?.("landscape").catch(() => {})).catch(() => {}); };
if (!document.documentElement.requestFullscreen) $("#vollKnopf").hidden = true;
document.addEventListener("fullscreenchange", () => { groesse = ""; $("#vollKnopf").textContent = document.fullscreenElement ? "Vollbild aus" : "Vollbild"; });
let ruheUhr = 0; $("#spielSeite").addEventListener("pointermove", () => { const s = $("#spielSeite"); s.classList.remove("ruhig"); clearTimeout(ruheUhr); ruheUhr = setTimeout(() => s.classList.add("ruhig"), 2200); });

// ---------- Knöpfe ----------
document.addEventListener("click", ev => { const k = ev.target.closest("[data-k]")?.dataset.k; if (!k) return; ({regal: () => beenden(), weiter, pause: () => befehl("pause"), speichern, laden: staendeZeigen, vollbild, einstellungen: einstellungenZeigen, belegung: () => belegungZeigen()})[k]?.(); if (["speichern", "vollbild"].includes(k)) document.activeElement?.blur?.(); });
leinwand.addEventListener("click", () => { if (S.modus === "pause") weiter(); });
for (const [q, setzen] of [["#rueckKnopf", w => rueckMaus = w], ["#vorKnopf", w => { vorMaus = w; if (w && S.modus === "pause") weiter(); }]]) {
  const b = $(q); b.addEventListener("pointerdown", ev => { if (ev.button) return; ev.preventDefault(); b.setPointerCapture(ev.pointerId); setzen(true); }); for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(n, () => setzen(false)); b.addEventListener("contextmenu", ev => ev.preventDefault());
  b.addEventListener("keydown", ev => { if ((ev.key === "Enter" || ev.key === " ") && !ev.repeat) setzen(true); }); b.addEventListener("keyup", () => setzen(false)); b.addEventListener("blur", () => setzen(false));
}
$("#datei").addEventListener("change", ev => { hinzufuegen([...ev.target.files]); ev.target.value = ""; });
const schacht = $("#schacht"); for (const n of ["dragenter", "dragover"]) addEventListener(n, ev => { if (S.kern || !ev.dataTransfer?.types.includes("Files")) return; ev.preventDefault(); schacht.classList.add("drueber"); });
addEventListener("dragleave", ev => { if (!ev.relatedTarget) schacht.classList.remove("drueber"); }); addEventListener("drop", ev => { ev.preventDefault(); schacht.classList.remove("drueber"); if (!S.kern && ev.dataTransfer?.files.length) hinzufuegen([...ev.dataTransfer.files]); });
if (location.hash === "#spiel") history.replaceState(null, "", location.pathname + location.search);
(async () => {
  const neu = ordnerLesen(); await regalZeigen(); if (await neu && !S.kern) await regalZeigen();
  const p = new URLSearchParams(location.search).get("spiel"); if (!p || S.kern) return; history.replaceState(null, "", location.pathname);   // geteilter Link: erst ein Klick, sonst bliebe der Ton stumm
  const s = VON.find(x => x.id === "babachu-" + p); if (!s) { regalFehler("Das Spiel aus dem Link gibt es hier nicht (mehr)."); return; }
  const d = el("div", "k-einladung"), b = el("button", "k-knopf haupt", "Spielen"); b.type = "button"; b.onclick = () => { zu(); starten(s); }; if (s.cover) { const i = el("img"); i.alt = ""; i.src = s.cover; i.onerror = () => i.remove(); d.append(i); } d.append(el("p", "", `${s.art.toUpperCase()}-Spiel von Babachu`), b); dialog(s.name, d); b.focus();
})();
window.Konsole = {S, E, F, T, starten, feste};
})();
