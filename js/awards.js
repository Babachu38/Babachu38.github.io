// ===== Memo Awards: Wer einen Account hat, stimmt in jeder Kategorie ab (max in awards.json: mehrere Stimmen, sonst eine) =====
// Nominierte stehen in awards.json, die Stimmen in Supabase (supabase/awards.sql: award_stand, award_waehlen, award_waehlen_mehrere).
// Zwischenstände sieht man erst in den Kategorien, in denen man selbst abgestimmt hat.
(() => {
"use strict";
const aw = {el: null, daten: null, stand: null, fehler: "", laeuft: "", wartet: false};
const fehlt = new Set();   // Bilder, die es nicht gibt: dann steht der Name groß auf der Karte
const drin = () => typeof ko !== "undefined" && !!ko.user, profil = () => drin() && !!ko.profil;
const zahl = n => Math.round(n).toLocaleString("de-DE"), zu = () => !!aw.stand && aw.stand.offen === false;

async function standHolen() {
  if (typeof kontoAktiv !== "function" || !kontoAktiv()) throw Error("aus");
  if (drin()) return kontoRpc("award_stand", {p_jahr: aw.daten.jahr});
  const r = await fetch(`${KONTO_URL}/rest/v1/rpc/award_stand`, {method: "POST", headers: {apikey: KONTO_KEY, "Content-Type": "application/json"}, body: JSON.stringify({p_jahr: aw.daten.jahr})});
  if (!r.ok) throw Error("rpc"); return r.json();
}
async function laden() {
  if (aw.wartet) return; aw.wartet = true;
  try {
    for (let i = 0; i < 40 && typeof ko !== "undefined" && (!ko.gestartet || (ko.user && ko.profil === undefined)); i++) await new Promise(r => setTimeout(r, 150));   // Anmeldung läuft noch
    aw.stand = await standHolen(); aw.fehler = "";
  } catch (e) { aw.fehler = "stand"; } finally { aw.wartet = false; }
  zeichnen();
}
// Eigene Stimmen einer Kategorie als Liste (die ältere Datenbank-Fassung kennt nur eine Stimme pro Kategorie)
const meineListe = kat => aw.stand?.meine_alle?.[kat] || (aw.stand?.meine?.[kat] ? [aw.stand.meine[kat]] : []);
const kategorieVon = id => aw.daten.kategorien.find(k => k.id === id);
async function waehlen(kat, wahl) {
  if (zu()) return;
  if (!profil()) { gachaOeffnen("konto"); return; }
  const k = kategorieVon(kat), max = k.max || 1, jetzt = meineListe(kat); let neu;
  if (max === 1) { if (jetzt[0] === wahl) return; neu = [wahl]; }
  else if (jetzt.includes(wahl)) neu = jetzt.filter(x => x !== wahl);
  else if (jetzt.length >= max) { aw.voll = kat; zeichnen(); return; }
  else neu = [...jetzt, wahl];
  aw.voll = ""; aw.offen ??= {}; aw.offen[kat] = neu;
  aw.stand = {...aw.stand, meine_alle: {...aw.stand?.meine_alle, [kat]: neu}, meine: {...aw.stand?.meine, [kat]: neu[0]}};
  zeichnen(); fokus(kat, wahl); speichern();
}
const fokus = (kat, wahl) => (document.querySelector(".aw-fenster[open]") || aw.el).querySelector(`[data-kat="${kat}"][data-wahl="${wahl}"]`)?.focus({preventScroll: true});
// Nacheinander speichern: Wer schnell mehrmals klickt, dessen letzte Auswahl gewinnt
async function speichern() {
  if (aw.laeuft) return; aw.laeuft = "1"; let ok = true;
  try {
    for (let kat; (kat = Object.keys(aw.offen || {})[0]);) {
      const w = aw.offen[kat], mehr = (kategorieVon(kat).max || 1) > 1; delete aw.offen[kat];
      const neu = mehr ? await kontoRpc("award_waehlen_mehrere", {p_jahr: aw.daten.jahr, p_kategorie: kat, p_wahlen: w}) : await kontoRpc("award_waehlen", {p_jahr: aw.daten.jahr, p_kategorie: kat, p_wahl: w[0]});
      if (!Object.keys(aw.offen).length) { aw.stand = neu; aw.fehler = ""; }
    }
  } catch (e) { ok = false; aw.offen = {}; aw.fehler = /award_zu/.test(e.message) ? "zu" : /could not find|PGRST202|schema cache/i.test((e.message || "") + (e.code || "")) ? "neu" : "stimme"; }
  if (!ok) { try { aw.stand = await standHolen(); } catch {} }
  aw.laeuft = ""; const f = document.activeElement?.dataset; zeichnen(); if (f?.wahl) fokus(f.kat, f.wahl);
}

function kopf() {
  const k = aw.daten.kategorien.filter(k => k.nominierte?.length || k.form === "karten"), hat = k.filter(x => meineListe(x.id).length).length, ende = aw.stand?.ende ? new Date(aw.stand.ende) : null;
  const text = zu() ? "Die Abstimmung ist vorbei. Das sind die Gewinner!" : "Such dir in jeder Kategorie deinen Favoriten aus. Meistens hast du eine Stimme, bei Zitaten und Babachu-Karten bis zu drei. Ändern kannst du alles, solange die Abstimmung läuft.";
  const fehler = {stand: "Der Abstimmungsstand lädt gerade nicht. Du kannst dir die Nominierten trotzdem ansehen.", neu: "Diese Kategorie ist noch nicht freigeschaltet. Versuch es später noch einmal.", stimme: "Deine Stimme wurde nicht gespeichert. Versuch es gleich noch einmal.", zu: "Die Abstimmung ist schon vorbei."}[aw.fehler];
  return `<header class="aw-kopf"><h2>🏆 ${esc(aw.daten.titel || "Memo Awards")} <span>${aw.daten.jahr}</span></h2><p>${text}</p>
    <div class="aw-status">${!zu() && !drin() ? `<button type="button" class="aw-knopf" data-aw-login>Mit Discord anmelden und abstimmen</button>` : !zu() && !profil() ? `<button type="button" class="aw-knopf" data-aw-konto>Account fertig einrichten</button>`
      : !zu() && k.length ? `<span class="aw-fort"><i style="--f:${hat / k.length}"></i></span><span><b>${hat} von ${k.length}</b> Kategorien abgestimmt</span>` : ""}
      ${aw.stand?.waehler ? `<span class="aw-zahl">${zahl(aw.stand.waehler)} ${aw.stand.waehler === 1 ? "Person hat" : "Leute haben"} abgestimmt</span>` : ""}${ende && !zu() ? `<span class="aw-zahl">läuft bis ${ende.toLocaleString("de-DE", {day: "numeric", month: "long", hour: "2-digit", minute: "2-digit"})} Uhr</span>` : ""}</div>
    ${fehler ? `<p class="aw-fehler" role="alert">${fehler}</p>` : ""}
    <nav class="aw-sprung" aria-label="Kategorien">${aw.daten.kategorien.map(k => { const da = !!meineListe(k.id).length; return `<button type="button" data-zu="${esc(k.id)}"${da ? ` class="da" aria-label="${esc(k.kurz || k.titel)}, abgestimmt"` : ""}>${da ? "✓ " : ""}${esc(k.kurz || k.titel)}</button>`; }).join("")}</nav></header>`;
}
// Stimmen, Anteil und Gewinner für einen Nominierten
function werte(k, id, alle) {
  const st = aw.stand?.stimmen?.[k.id]; if (!st) return {ich: meineListe(k.id).includes(id)};
  const v = +st[id] || 0, summe = alle.reduce((x, n) => x + (+st[n] || 0), 0), max = Math.max(0, ...alle.map(n => +st[n] || 0));
  return {st: true, v, p: summe ? Math.round(v / summe * 100) : 0, sieg: zu() && max > 0 && v === max, ich: meineListe(k.id).includes(id)};
}
const balken = w => w.st ? `<span class="aw-stand"><i style="--f:${w.p / 100}"></i><span>${w.p} %</span></span>` : "";
const marke = w => w.sieg ? "<em>🏆 Gewinner</em>" : w.ich ? "<em>✓ Deine Stimme</em>" : "";
const knopf = (k, id, w, extra = "") => `<button type="button" class="aw-karte${extra}${w.ich ? " meine" : ""}${w.sieg ? " sieg" : ""}" data-kat="${esc(k.id)}" data-wahl="${esc(id)}" aria-pressed="${!!w.ich}"${zu() ? " disabled" : ""}>`;
function karteneinreichung(k) {   // Babachu-Karten: frei aus den eigenen Original-Karten wählen
  if (!g.karten?.length) return `<p class="aw-leer">Karten werden geladen …</p>`;
  const meine = meineListe(k.id).map(h => g.nachHash[h]).filter(Boolean), st = aw.stand?.stimmen?.[k.id], s = gStand();
  const plaetze = zu() ? "" : `<div class="aw-plaetze">${Array.from({length: k.max}, (_, i) => meine[i] ? `<div class="aw-platz">${karteHTML(meine[i])}<button type="button" data-kat="${esc(k.id)}" data-wahl="${gHash(meine[i])}" aria-label="${esc(meine[i].titel)} zurückziehen">✕ Zurückziehen</button></div>` : `<button type="button" class="aw-platz leer" data-karten><b>+</b>Karte einreichen</button>`).join("")}</div>`;
  const top = st ? Object.keys(st).filter(h => g.nachHash[h]?.quelle === "ORIG").sort((a, b) => st[b] - st[a]).slice(0, 6) : [], alle = st ? Object.keys(st) : [];
  return plaetze + (top.length ? `<h4>${zu() ? "Die Gewinner" : "Zwischenstand"}</h4><ul class="aw-top">${top.map(h => { const w = werte(k, h, alle), c = g.nachHash[h]; return `<li>${karteHTML(c, {fehlt: !zu() && !s.karten[c.id]})}${w.sieg ? "<em>🏆 Gewinner</em>" : ""}${balken(w)}</li>`; }).join("")}</ul>` : zu() ? `<p class="aw-leer">Hier wurde keine Karte eingereicht.</p>` : "");
}
const gHash = c => hash(c.id).toString(36);
function kartenFenster() {
  const k = kategorieVon("karte"); if (!k || zu()) return; if (!profil()) { gachaOeffnen("konto"); return; }
  let f = document.querySelector(".aw-fenster");
  if (!f) {
    f = document.createElement("dialog"); f.className = "aw-fenster"; f.setAttribute("aria-label", "Karten einreichen"); document.body.append(f);
    f.addEventListener("click", e => { if (e.target === f || e.target.closest("[data-weg]")) { f.close(); return; } const b = e.target.closest("[data-wahl]"); if (b) waehlen(b.dataset.kat, b.dataset.wahl); });
    f.addEventListener("input", () => { aw.such = f.querySelector("input").value; fensterListe(); });
  }
  aw.such = ""; aw.voll = "";
  f.innerHTML = `<header><h3>Karten einreichen</h3><button type="button" data-weg>Fertig</button></header><p role="status"></p><input type="search" placeholder="In deinen Original-Karten suchen …" aria-label="Karte suchen"><div class="aw-auswahl"></div>`;
  fensterListe(); f.showModal();
}
function fensterListe() {
  const f = document.querySelector(".aw-fenster"), k = kategorieVon("karte"); if (!f?.querySelector(".aw-auswahl")) return;
  const s = gStand(), da = g.karten.filter(c => c.quelle === "ORIG" && s.karten[c.id] > 0), meine = meineListe("karte"), q = (aw.such || "").trim().toLowerCase(), liste = da.filter(c => !q || c.titel.toLowerCase().includes(q));
  f.querySelector("p").textContent = aw.voll === "karte" ? `Du hast schon ${k.max} Karten eingereicht. Tipp eine davon an, um sie zurückzuziehen.` : `${meine.length} von ${k.max} Karten eingereicht`;
  f.querySelector("p").classList.toggle("voll", aw.voll === "karte");
  const box = f.querySelector(".aw-auswahl"), y = box.scrollTop;
  box.innerHTML = liste.length ? liste.map(c => { const h = gHash(c), ich = meine.includes(h); return `<button type="button" class="${ich ? "meine" : ""}" data-kat="karte" data-wahl="${h}" aria-pressed="${ich}" aria-label="${esc(c.titel)}">${karteHTML(c)}${ich ? "<em>✓ Eingereicht</em>" : ""}</button>`; }).join("")
    : `<p class="aw-leer">${da.length ? "Keine deiner Original-Karten passt dazu." : "Du hast noch keine Original-Karten. Öffne im Gacha ein paar Booster und komm dann wieder."}</p>`;
  box.scrollTop = y;
}
function kategorie(k) {
  const alle = (k.nominierte || []).map(n => n.id); let inhalt = "";
  if (k.form === "karten") inhalt = karteneinreichung(k);
  else if (!alle.length) inhalt = `<p class="aw-leer">Die Nominierten gibt Memo noch bekannt.</p>`;
  else inhalt = `<ul>${k.nominierte.map(n => {
    const w = werte(k, n.id, alle);
    if (k.form === "zitat") return `<li>${knopf(k, n.id, w, " aw-zitat")}<span class="aw-zeilen">${n.zeilen.map(([t, von]) => `<span><q>${esc(t)}</q>${von ? `<small>${esc(von)}</small>` : ""}</span>`).join("")}</span>${marke(w)}${balken(w)}</button></li>`;
    return `<li>${knopf(k, n.id, w)}
      <span class="aw-bild">${n.zeichen ? `<i class="aw-zeichen" aria-hidden="true">${n.zeichen}</i>` : `<i aria-hidden="true">${esc(n.name)}</i>`}${n.bild && !fehlt.has(n.id) ? `<img src="${esc(n.bild)}" alt="" loading="lazy"${n.ganz ? ' class="ganz"' : ""} data-bild="${esc(n.id)}">` : ""}${marke(w)}</span>
      <span class="aw-name"><b>${esc(n.name)}</b>${n.text ? `<small>${esc(n.text)}</small>` : ""}</span>
      ${balken(w)}</button>${/^https:/.test(n.link || "") ? `<a href="${esc(n.link)}" target="_blank" rel="noopener" aria-label="${esc(n.name)}: ${esc(k.link_text || "Ansehen")}">${esc(k.link_text || "Ansehen")} ↗</a>` : ""}</li>`; }).join("")}</ul>`;
  const n = meineListe(k.id).length, hinweis = k.max > 1 && !zu() && k.form !== "karten" ? `<p class="aw-anzahl${aw.voll === k.id ? " voll" : ""}" role="status">${aw.voll === k.id ? `Du hast schon ${k.max} ausgewählt. Tipp eins davon an, um es wegzunehmen.` : `${n} von ${k.max} ausgewählt`}</p>` : "";
  return `<section class="aw-kat${k.form ? " " + esc(k.form) : ""}" aria-labelledby="aw-${esc(k.id)}"><h3 id="aw-${esc(k.id)}">${esc(k.titel)}</h3>${k.warnung ? `<p class="aw-warnung"><span aria-hidden="true">⚠️</span> ${esc(k.warnung)}</p>` : ""}${k.hinweis ? `<p>${esc(k.hinweis)}</p>` : ""}${hinweis}
    ${inhalt}</section>`;
}
function zeichnen() {
  if (!aw.el || !aw.daten) return;
  aw.el.innerHTML = kopf() + aw.daten.kategorien.map(kategorie).join("");
  if (document.querySelector(".aw-fenster[open]")) fensterListe();
}
window.awardsZeigen = async el => {
  if (!aw.el) {
    aw.el = el; el.addEventListener("click", e => {
      if (e.target.closest("[data-aw-login]")) { try { sessionStorage.setItem("awZurueck", "1"); } catch {} kontoAnmelden(); return; }
      if (e.target.closest("[data-aw-konto]")) { gachaOeffnen("konto"); return; }
      const z = e.target.closest("[data-zu]"); if (z) { document.getElementById("aw-" + z.dataset.zu)?.closest("section").scrollIntoView({behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth", block: "start"}); return; }
      if (e.target.closest("[data-karten]")) { kartenFenster(); return; }
      const b = e.target.closest("[data-wahl]"); if (b) waehlen(b.dataset.kat, b.dataset.wahl);
    });
    el.addEventListener("error", e => {   // eigene Bilder im Ordner awards/ dürfen .jpg, .png oder .webp sein
      const b = e.target; if (!b.dataset?.bild) return; const s = b.getAttribute("src"), weiter = {jpg: "png", png: "webp"}[s.split(".").pop()];
      if (s.startsWith("awards/") && weiter) b.src = s.replace(/\w+$/, weiter); else { fehlt.add(b.dataset.bild); b.remove(); }
    }, true);
    new MutationObserver(() => { if (!el.hidden && !document.getElementById("gacha").classList.contains("offen")) laden(); }).observe(document.getElementById("gacha"), {attributes: true, attributeFilter: ["class"]});   // nach dem Einrichten des Accounts
  }
  if (!aw.daten) { const r = await fetch("awards.json?t=" + Date.now()); if (!r.ok) throw Error("awards.json"); aw.daten = await r.json(); }
  zeichnen(); laden();
  if (!g.karten?.length) gLaden().then(zeichnen).catch(() => {});   // für die Babachu-Karten
};
})();
