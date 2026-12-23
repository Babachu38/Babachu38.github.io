// Babachu-dle
// ===== Babachu-dle =====
const zahlVgl = (a, b, nah, text) => !a || !b ? ["grau", text || "?", ""] : a === b ? ["gruen", text, ""] : [Math.abs(a - b) <= nah ? "gelb" : "rot", text, b > a ? "↑" : "↓"];
const mengeVgl = (a, b) => {
  if (!a.length || !b.length) return ["grau", a.join(", ") || "?", ""];
  const gleich = a.filter(x => b.includes(x)).length;
  return [gleich === a.length && gleich === b.length ? "gruen" : gleich ? "gelb" : "rot", a.join(", "), ""];
};
// Ohne Anime-Specials (auch Werbespots und Musikvideos) und ohne Spiele-DLCs – die markiert die GitHub Action
const SPECIAL_TYPEN = ["Special", "TV Special", "CM", "Music"];
const spielRaus = a => SPECIAL_TYPEN.includes(a.typ) || !!a.dlc;
const KATEGORIEN = {
  mal: { name: "Anime", datei: "data/dle-mal.json", platzhalter: "Anime aus meiner Liste eingeben …", spalten: [
    ["Typ", (t, z) => [t.typ === z.typ ? "gruen" : "rot", t.typ, ""]],
    ["Jahr", (t, z) => zahlVgl(t.jahr, z.jahr, 2, t.jahr)],
    ["Folgen", (t, z) => zahlVgl(t.folgen, z.folgen, 3, t.folgen)],
    ["Studio", (t, z) => mengeVgl(t.studios, z.studios)],
    ["Genres", (t, z) => mengeVgl(t.genres, z.genres)],
    ["Meine Wertung", (t, z) => zahlVgl(t.wertung, z.wertung, 1, t.wertung + "/10")]
  ]},
  gg: { name: "Spiel", datei: "data/dle-gg.json", platzhalter: "Spiel aus meiner Liste eingeben …", spalten: [
    ["Plattform", (t, z) => mengeVgl(t.plattformen, z.plattformen)],
    ["Jahr", (t, z) => zahlVgl(t.jahr, z.jahr, 2, t.jahr)],
    ["Genres", (t, z) => mengeVgl(t.genres, z.genres)],
    ["Entwickler", (t, z) => mengeVgl(t.entwickler, z.entwickler)],
    ["Ø Community", (t, z) => zahlVgl(t.schnitt, z.schnitt, 0.3, t.schnitt ? t.schnitt.toFixed(1) + " ★" : "?")],
    ["Meine Wertung", (t, z) => zahlVgl(t.wertung, z.wertung, 0.5, t.wertung ? "★".repeat(Math.floor(t.wertung)) + (t.wertung % 1 ? "½" : "") : "nicht bewertet")]
  ]}
};
const dle = {
  el: document.getElementById("dle"), info: document.getElementById("dleInfo"), hinweis: document.getElementById("dleHinweis"),
  ende: document.getElementById("dleEnde"), eingabe: document.getElementById("dleEingabe"), listeEl: document.getElementById("dleListe"),
  zeilen: document.getElementById("dleZeilen"), suche: document.getElementById("dleSuche"), aufgeben: document.getElementById("dleAufgeben"),
  kopf: document.getElementById("dleKopf"), modusBtn: document.getElementById("dleModus"),
  daten: {}, kat: "mal", ziel: null, tipps: [], modus: "taeglich", fertig: false, gewonnen: false, auswahl: -1, treffer: []
};
const heute = () => new Intl.DateTimeFormat("sv-SE", {timeZone: "Europe/Berlin"}).format(new Date());   // JJJJ-MM-TT
const datumDE = s => s.split("-").reverse().join(".");
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
function hash(s) { let x = 2166136261; for (const c of s) { x ^= c.codePointAt(0); x = Math.imul(x, 16777619); } return x >>> 0; }
const K = () => KATEGORIEN[dle.kat];
const dleListe = () => dle.daten[dle.kat] || [];

async function dleStarten(kat, modus = "taeglich") {
  menuZu();
  dle.kat = kat; dle.modus = modus;
  document.getElementById("dleTitel").textContent = `Babachu-dle · ${K().name}`;
  dle.eingabe.placeholder = K().platzhalter;
  dle.kopf.innerHTML = `<div>${K().name}</div>` + K().spalten.map(s => `<div>${s[0]}</div>`).join("");
  dle.el.classList.add("offen"); document.body.style.overflow = "hidden";
  if (!dle.daten[kat]) {
    dle.info.textContent = "Lädt …"; dle.zeilen.innerHTML = ""; dle.ende.innerHTML = ""; dle.hinweis.innerHTML = "";
    try { const r = await fetch(K().datei + "?t=" + Date.now()); if (!r.ok) throw 0; dle.daten[kat] = (await r.json()).filter(a => a.titel && !spielRaus(a)); }
    catch { dle.daten[kat] = []; }
  }
  if (dleListe().filter(a => a.wertung).length < 2) {
    dle.info.textContent = "Noch keine Daten – die GitHub Action muss erst einmal laufen.";
    dle.suche.hidden = dle.aufgeben.hidden = dle.modusBtn.hidden = true; dle.zeilen.innerHTML = ""; dle.ende.innerHTML = ""; return;
  }
  dle.modusBtn.hidden = false;
  if (modus === "taeglich") {
    const tag = heute();
    const st = lsGet(`dle-${kat}-${tag}`, {tipps: [], fertig: false, gewonnen: false});
    // Ziel: 1. schon begonnenes Rätsel behalten, 2. von der Action festgelegt, 3. aus dem Datum berechnet
    let festgelegt = null;
    try { const r = await fetch("data/dle-heute.json?t=" + Date.now()); if (r.ok) { const j = await r.json(); if (j.datum === tag) festgelegt = j[kat]; } } catch {}
    const finde = id => dleListe().find(a => a.id === id);
    const bewertet = dleListe().filter(a => a.wertung);
    dle.ziel = finde(st.ziel) || finde(festgelegt) || bewertet[hash(`babachu-${kat}-${tag}`) % bewertet.length];
    dle.tipps = st.tipps.map(id => dleListe().find(a => a.id === id)).filter(Boolean);
    dle.fertig = st.fertig; dle.gewonnen = st.gewonnen;
  } else {
    const bewertet = dleListe().filter(a => a.wertung);
    dle.ziel = bewertet[Math.floor(Math.random() * bewertet.length)];
    dle.tipps = []; dle.fertig = false; dle.gewonnen = false;
  }
  dle.modusBtn.textContent = modus === "taeglich" ? "Übungsrunde" : "Zum täglichen Rätsel";
  dleZeichnen();
  if (!dle.fertig) dle.eingabe.focus();
}

const vergleich = (t, z) => K().spalten.map(s => s[1](t, z));

function dleZeichnen() {
  const n = dle.tipps.length;
  dle.info.textContent = (dle.modus === "taeglich" ? `Rätsel vom ${datumDE(heute())}` : "Übungsrunde") + ` · ${n} ${n === 1 ? "Versuch" : "Versuche"}`;
  const blur = n >= 9 ? 6 : n >= 6 ? 14 : 24;   // Cover ab 3 Versuchen, wird schärfer
  dle.hinweis.innerHTML = n >= 3 && !dle.fertig && dle.ziel.bild
    ? `<div><img src="${esc(dle.ziel.bild)}" alt="Cover-Hinweis" style="filter:blur(${blur}px)"><small>Cover-Hinweis</small></div>` : "";
  dle.zeilen.innerHTML = [...dle.tipps].reverse().map(t => {
    const richtig = t.id === dle.ziel.id;
    return `<div class="dle-zeile"><div class="z name${richtig ? " gruen" : ""}">${t.bild ? `<img src="${esc(t.bild)}" alt="">` : ""}<span>${esc(t.titel)}</span></div>` +
      vergleich(t, dle.ziel).map(([farbe, text, pfeil]) => `<div class="z ${farbe}"><span>${pfeil ? `<span class="pf">${pfeil}</span>` : ""}${esc(text)}</span></div>`).join("") + "</div>";
  }).join("");
  dle.suche.hidden = dle.fertig; dle.aufgeben.hidden = dle.fertig;
  if (dle.fertig) {
    const s = lsGet(`dle-statistik-${dle.kat}`, {gespielt: 0, gewonnen: 0, serie: 0, beste: 0});
    const z = dle.ziel;
    const wertung = dle.kat === "mal" ? z.wertung + "/10" : "★".repeat(Math.floor(z.wertung)) + (z.wertung % 1 ? "½" : "");
    dle.ende.innerHTML = `<div class="dle-ende${dle.gewonnen ? "" : " verloren"}">
      ${z.bild ? `<img src="${esc(z.bild)}" alt="">` : ""}
      <h3>${dle.gewonnen ? `Geschafft in ${n} ${n === 1 ? "Versuch" : "Versuchen"}! 🎉` : "Leider nicht erraten"}</h3>
      <div>Gesucht war <a href="${esc(z.url)}" target="_blank" rel="noopener">${esc(z.titel)}</a>${z.titel_en && z.titel_en !== z.titel ? ` (${esc(z.titel_en)})` : ""} – meine Wertung: <b>${esc(wertung)}</b></div>
      ${dle.modus === "taeglich" ? `<div class="dle-statistik"><span><b>${s.gespielt}</b>gespielt</span><span><b>${s.gespielt ? Math.round(s.gewonnen / s.gespielt * 100) : 0}%</b>gewonnen</span><span><b>${s.serie}</b>Serie</span><span><b>${s.beste}</b>Rekord</span></div>
        <p style="color:#99a;margin:0 0 10px">Morgen gibt es ein neues Rätsel.</p>` : ""}
      <div class="dle-knoepfe">${dle.modus === "taeglich" ? '<button type="button" id="dleTeilen">Ergebnis kopieren</button>' : ""}
        <button type="button" class="grau" id="dleUeben">${dle.modus === "taeglich" ? "Übungsrunde spielen" : "Neue Übungsrunde"}</button></div>
    </div>`;
  } else dle.ende.innerHTML = "";
}

function dleSpeichern() {
  if (dle.modus !== "taeglich") return;
  const tag = heute(), key = `dle-${dle.kat}-${tag}`;
  const vorher = lsGet(key, {fertig: false});
  lsSet(key, {ziel: dle.ziel.id, tipps: dle.tipps.map(t => t.id), fertig: dle.fertig, gewonnen: dle.gewonnen});
  if (dle.fertig && !vorher.fertig) {
    const sk = `dle-statistik-${dle.kat}`;
    const s = lsGet(sk, {gespielt: 0, gewonnen: 0, serie: 0, beste: 0, letzter: ""});
    const gestern = new Intl.DateTimeFormat("sv-SE", {timeZone: "Europe/Berlin"}).format(new Date(Date.now() - 864e5));
    s.gespielt++;
    if (dle.gewonnen) { s.gewonnen++; s.serie = s.letzter === gestern ? s.serie + 1 : 1; s.beste = Math.max(s.beste, s.serie); }
    else s.serie = 0;
    s.letzter = dle.gewonnen ? tag : "";
    lsSet(sk, s);
  }
}

function dleRaten(eintrag) {
  if (dle.fertig || !eintrag || dle.tipps.some(t => t.id === eintrag.id)) return;
  dle.tipps.push(eintrag);
  if (eintrag.id === dle.ziel.id) { dle.fertig = true; dle.gewonnen = true; if (typeof aufgabeMelden === "function") aufgabeMelden("dle", 1); }
  dle.eingabe.value = ""; dleVorschlaege();
  dleSpeichern(); dleZeichnen();
  if (!dle.fertig) dle.eingabe.focus();
}

function dleVorschlaege() {
  const q = dle.eingabe.value.trim().toLowerCase();
  const geraten = new Set(dle.tipps.map(t => t.id));
  dle.treffer = q ? dleListe().filter(a => !geraten.has(a.id) &&
    (a.titel.toLowerCase().includes(q) || (a.titel_en || "").toLowerCase().includes(q))).slice(0, 8) : [];
  dle.auswahl = dle.treffer.length ? 0 : -1;
  dle.listeEl.innerHTML = dle.treffer.map((a, i) => `<li role="option" id="dleOpt${i}" data-i="${i}" aria-selected="${i === dle.auswahl}">
    ${a.bild ? `<img src="${esc(a.bild)}" alt="">` : ""}<span>${esc(a.titel)}${a.titel_en && a.titel_en !== a.titel ? `<small>${esc(a.titel_en)}</small>` : ""}</span></li>`).join("");
  const offen = dle.treffer.length > 0;
  dle.listeEl.classList.toggle("da", offen);
  dle.eingabe.setAttribute("aria-expanded", String(offen));
  dle.eingabe.setAttribute("aria-activedescendant", offen ? "dleOpt0" : "");
}
function dleMarkieren(i) {
  dle.auswahl = i;
  dle.listeEl.querySelectorAll("li").forEach((li, j) => li.setAttribute("aria-selected", String(j === i)));
  dle.eingabe.setAttribute("aria-activedescendant", "dleOpt" + i);
  dle.listeEl.children[i]?.scrollIntoView({block: "nearest"});
}

dle.eingabe.addEventListener("input", dleVorschlaege);
dle.eingabe.addEventListener("keydown", e => {
  if (e.key === "ArrowDown" && dle.treffer.length) { e.preventDefault(); dleMarkieren((dle.auswahl + 1) % dle.treffer.length); }
  else if (e.key === "ArrowUp" && dle.treffer.length) { e.preventDefault(); dleMarkieren((dle.auswahl - 1 + dle.treffer.length) % dle.treffer.length); }
  else if (e.key === "Enter" && dle.auswahl >= 0) { e.preventDefault(); dleRaten(dle.treffer[dle.auswahl]); }
});
dle.listeEl.addEventListener("click", e => { const li = e.target.closest("li"); if (li) dleRaten(dle.treffer[+li.dataset.i]); });
dle.aufgeben.addEventListener("click", () => { if (dle.fertig) return; dle.fertig = true; dle.gewonnen = false; dleSpeichern(); dleZeichnen(); });
dle.modusBtn.addEventListener("click", () => dleStarten(dle.kat, dle.modus === "taeglich" ? "ueben" : "taeglich"));
dle.ende.addEventListener("click", async e => {
  if (e.target.id === "dleUeben") dleStarten(dle.kat, "ueben");
  if (e.target.id === "dleTeilen") {
    const emo = {gruen: "🟩", gelb: "🟨", rot: "🟥", grau: "⬜"};
    const text = `Babachu-dle ${K().name} ${datumDE(heute())} – ${dle.gewonnen ? dle.tipps.length + " Versuche" : "nicht geschafft"}\n` +
      dle.tipps.map(t => vergleich(t, dle.ziel).map(v => emo[v[0]]).join("")).join("\n") + "\n" + location.href.split("#")[0];
    try { await navigator.clipboard.writeText(text); e.target.textContent = "Kopiert ✓"; }
    catch { e.target.textContent = "Kopieren nicht möglich"; }
  }
});
document.getElementById("dleZu").addEventListener("click", () => { dle.el.classList.remove("offen"); document.body.style.overflow = ""; burger.focus(); });
menu.addEventListener("click", e => { const b = e.target.closest("button[data-dle]"); if (b) dleStarten(b.dataset.dle); });
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && dle.el.classList.contains("offen")) {
    if (dle.listeEl.classList.contains("da")) { dle.listeEl.classList.remove("da"); return; }
    dle.el.classList.remove("offen"); document.body.style.overflow = "";
  }
});
document.addEventListener("click", e => { if (!dle.suche.contains(e.target)) dle.listeEl.classList.remove("da"); });
