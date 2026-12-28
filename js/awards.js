// ===== Memo Awards: Wer einen Account hat, stimmt pro Kategorie für einen der 6 Nominierten ab =====
// Nominierte stehen in awards.json, die Stimmen in Supabase (supabase/awards.sql: award_stand, award_waehlen).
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
async function waehlen(kat, wahl) {
  if (aw.laeuft || zu() || aw.stand?.meine?.[kat] === wahl) return;
  if (!profil()) { gachaOeffnen("konto"); return; }
  const vorher = aw.stand; aw.laeuft = kat; aw.stand = {...aw.stand, meine: {...aw.stand?.meine, [kat]: wahl}}; zeichnen();
  try { aw.stand = await kontoRpc("award_waehlen", {p_jahr: aw.daten.jahr, p_kategorie: kat, p_wahl: wahl}); aw.fehler = ""; }
  catch (e) { aw.stand = vorher; aw.fehler = /award_zu/.test(e.message) ? "zu" : "stimme"; }
  aw.laeuft = ""; zeichnen(); aw.el.querySelector(`[data-kat="${kat}"][data-wahl="${wahl}"]`)?.focus({preventScroll: true});
}

function kopf() {
  const k = aw.daten.kategorien.filter(k => k.nominierte?.length), hat = k.filter(x => aw.stand?.meine?.[x.id]).length, ende = aw.stand?.ende ? new Date(aw.stand.ende) : null;
  const text = zu() ? "Die Abstimmung ist vorbei. Das sind die Gewinner!" : "Such dir in jeder Kategorie deinen Favoriten aus. Du hast eine Stimme pro Kategorie und kannst sie ändern, solange die Abstimmung läuft.";
  const fehler = {stand: "Der Abstimmungsstand lädt gerade nicht. Du kannst dir die Nominierten trotzdem ansehen.", stimme: "Deine Stimme wurde nicht gespeichert. Versuch es gleich noch einmal.", zu: "Die Abstimmung ist schon vorbei."}[aw.fehler];
  return `<header class="aw-kopf"><h2>🏆 ${esc(aw.daten.titel || "Memo Awards")} <span>${aw.daten.jahr}</span></h2><p>${text}</p>
    <div class="aw-status">${!zu() && !drin() ? `<button type="button" class="aw-knopf" data-aw-login>Mit Discord anmelden und abstimmen</button>` : !zu() && !profil() ? `<button type="button" class="aw-knopf" data-aw-konto>Account fertig einrichten</button>`
      : !zu() && k.length ? `<span class="aw-fort"><i style="--f:${hat / k.length}"></i></span><span><b>${hat} von ${k.length}</b> Kategorien abgestimmt</span>` : ""}
      ${aw.stand?.waehler ? `<span class="aw-zahl">${zahl(aw.stand.waehler)} ${aw.stand.waehler === 1 ? "Person hat" : "Leute haben"} abgestimmt</span>` : ""}${ende && !zu() ? `<span class="aw-zahl">läuft bis ${ende.toLocaleString("de-DE", {day: "numeric", month: "long", hour: "2-digit", minute: "2-digit"})} Uhr</span>` : ""}</div>
    ${fehler ? `<p class="aw-fehler" role="alert">${fehler}</p>` : ""}
    <nav class="aw-sprung" aria-label="Kategorien">${aw.daten.kategorien.map(k => { const da = !!aw.stand?.meine?.[k.id]; return `<button type="button" data-zu="${esc(k.id)}"${da ? ` class="da" aria-label="${esc(k.kurz || k.titel)}, abgestimmt"` : ""}>${da ? "✓ " : ""}${esc(k.kurz || k.titel)}</button>`; }).join("")}</nav></header>`;
}
function kategorie(k) {
  const meine = aw.stand?.meine?.[k.id], st = aw.stand?.stimmen?.[k.id], summe = st ? k.nominierte.reduce((a, n) => a + (+st[n.id] || 0), 0) : 0, max = st ? Math.max(0, ...k.nominierte.map(n => +st[n.id] || 0)) : 0;
  const liste = (k.nominierte || []).map(n => {
    const v = +st?.[n.id] || 0, p = summe ? Math.round(v / summe * 100) : 0, ich = meine === n.id, sieg = zu() && max > 0 && v === max;
    return `<li><button type="button" class="aw-karte${ich ? " meine" : ""}${sieg ? " sieg" : ""}" data-kat="${esc(k.id)}" data-wahl="${esc(n.id)}" aria-pressed="${ich}"${zu() || aw.laeuft === k.id ? " disabled" : ""}>
      <span class="aw-bild"><i aria-hidden="true">${esc(n.name)}</i>${n.bild && !fehlt.has(n.id) ? `<img src="${esc(n.bild)}" alt="" loading="lazy"${n.ganz ? ' class="ganz"' : ""} data-bild="${esc(n.id)}">` : ""}${sieg ? "<em>🏆 Gewinner</em>" : ich ? "<em>✓ Deine Stimme</em>" : ""}</span>
      <span class="aw-name"><b>${esc(n.name)}</b>${n.text ? `<small>${esc(n.text)}</small>` : ""}</span>
      ${st ? `<span class="aw-stand"><i style="--f:${p / 100}"></i><span>${p} %</span></span>` : ""}</button>${/^https:/.test(n.link || "") ? `<a href="${esc(n.link)}" target="_blank" rel="noopener" aria-label="${esc(n.name)}: ${esc(k.link_text || "Ansehen")}">${esc(k.link_text || "Ansehen")} ↗</a>` : ""}</li>`; }).join("");
  return `<section class="aw-kat${k.form === "rund" ? " rund" : ""}" aria-labelledby="aw-${esc(k.id)}"><h3 id="aw-${esc(k.id)}">${esc(k.titel)}</h3>${k.hinweis ? `<p>${esc(k.hinweis)}</p>` : ""}
    ${liste ? `<ul>${liste}</ul>` : `<p class="aw-leer">Die Nominierten gibt Memo noch bekannt.</p>`}</section>`;
}
function zeichnen() {
  if (!aw.el || !aw.daten) return;
  aw.el.innerHTML = kopf() + aw.daten.kategorien.map(kategorie).join("");
}
window.awardsZeigen = async el => {
  if (!aw.el) {
    aw.el = el; el.addEventListener("click", e => {
      if (e.target.closest("[data-aw-login]")) { try { sessionStorage.setItem("awZurueck", "1"); } catch {} kontoAnmelden(); return; }
      if (e.target.closest("[data-aw-konto]")) { gachaOeffnen("konto"); return; }
      const z = e.target.closest("[data-zu]"); if (z) { document.getElementById("aw-" + z.dataset.zu)?.closest("section").scrollIntoView({behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth", block: "start"}); return; }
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
};
})();
