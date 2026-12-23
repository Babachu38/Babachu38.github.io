// Spiele erst laden, wenn man sie öffnet (Schach & Bad Apple sind groß und werden selten gebraucht)
const LADER_V = (document.currentScript?.src.match(/[?&]v=([^&]+)/) || [])[1] || "";
const laderCache = {};
function skriptLaden(name) {
  return laderCache[name] ??= new Promise((ok, fehler) => {
    const s = document.createElement("script"); s.src = `js/${name}.js${LADER_V ? "?v=" + LADER_V : ""}`;
    s.onload = ok; s.onerror = () => { delete laderCache[name]; fehler(new Error(name + " konnte nicht geladen werden")); };
    document.head.append(s);
  });
}
const schachLaden = () => skriptLaden("schach-regeln").then(() => skriptLaden("schach"));
const schachGeladen = () => typeof scEl !== "undefined";
// Platzhalter – werden von schach.js durch die echten Funktionen ersetzt
async function schachOeffnen() {
  const stub = schachOeffnen;
  try { await schachLaden(); } catch { alert("Schach konnte nicht geladen werden. Prüf deine Internetverbindung."); return; }
  if (window.schachOeffnen !== stub) return window.schachOeffnen();
}
async function scEinladen(sende) { const stub = scEinladen; await schachLaden(); if (window.scEinladen !== stub) return window.scEinladen(sende); }
async function scAnnehmen(code) { const stub = scAnnehmen; await schachLaden(); if (window.scAnnehmen !== stub) return window.scAnnehmen(code); }
menu.addEventListener("click", e => {
  if (e.target.closest("[data-schach]") && !schachGeladen()) schachOeffnen();
  if (e.target.closest("[data-badapple]") && !window.baOeffnen) skriptLaden("badapple").then(() => window.baOeffnen?.()).catch(() => alert("Bad Apple konnte nicht geladen werden."));
});
// Memory & Karten-Solitär (Skript + CSS erst beim ersten Öffnen)
function kspielLaden() {
  if (!document.getElementById("kspCss")) {
    const l = document.createElement("link"); l.id = "kspCss"; l.rel = "stylesheet"; l.href = `css/kartenspiele.css${LADER_V ? "?v=" + LADER_V : ""}`;
    document.head.append(l);
  }
  return skriptLaden("kartenspiele");
}
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-kspiel]"); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  try { menuZu(); } catch {}
  if (b.closest("#gacha")) try { gZu(); } catch {}
  try { await kspielLaden(); } catch { alert("Das Spiel konnte nicht geladen werden. Prüf deine Internetverbindung."); return; }
  window.kspielOeffnen?.(b.dataset.kspiel);
}, true);
// Fähigkeiten-Wiki (Skript + eigenes CSS erst beim ersten Öffnen)
function wikiLaden() {
  if (!document.getElementById("wikiCss")) {
    const l = document.createElement("link"); l.id = "wikiCss"; l.rel = "stylesheet"; l.href = `css/wiki.css${LADER_V ? "?v=" + LADER_V : ""}`;
    document.head.append(l);
  }
  return skriptLaden("wiki");
}
async function wikiOeffnen(spiel, ziel, karte) {
  const stub = wikiOeffnen;
  try { await wikiLaden(); } catch { alert("Das Wiki konnte nicht geladen werden. Prüf deine Internetverbindung."); return; }
  if (window.wikiOeffnen !== stub) return window.wikiOeffnen(spiel, ziel, karte);
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-wiki]"); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  if (typeof gGross !== "undefined") gGross.hidden = true;
  wikiOeffnen(b.dataset.wiki, b.dataset.wikiZiel || "", b.dataset.wikiKarte || "");
}, true);
// Karten-Builder: nur über babachu38.github.io/#builder erreichbar (speichern geht nur mit deinem GitHub-Token)
function builderPruefen() { if (location.hash === "#builder") skriptLaden("builder").then(() => window.builderOeffnen?.()).catch(() => alert("Der Karten-Builder konnte nicht geladen werden.")); }
addEventListener("hashchange", builderPruefen);
addEventListener("DOMContentLoaded", builderPruefen);
