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
// Katzenzimmer: Klick auf die Katze auf der Startseite (Voxel-Katze aus dem Festmahl-Film + eigenes Zimmer)
let katzenraumLadung = null;
function katzenraumLaden() {
  return katzenraumLadung ??= Promise.all([
    katzeFilmVorladen(),
    new Promise(ok => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = `css/katzenraum.css${LADER_V ? "?v=" + LADER_V : ""}`; l.onload = l.onerror = ok; document.head.append(l); })
  ]).then(() => skriptLaden("katzenraum")).catch(e => { katzenraumLadung = null; throw e; });
}
async function katzenraumStarten(gast) {
  try { await gLaden(); await katzenraumLaden(); } catch { alert("Das Katzenzimmer konnte nicht geladen werden. Prüf deine Internetverbindung."); return; }
  window.katzenraumOeffnen?.(gast);
}
// Zimmer eines Freundes oder eines Spielers mit öffentlichem Profil ansehen (nur anschauen)
function katzenraumBesuchen(gast) { try { gZu(); } catch {} katzenraumStarten(gast || {}); }
(() => {
  const k = document.querySelector("img.katze"); if (!k) return;
  k.setAttribute("role", "button"); k.tabIndex = 0; k.title = "Ins Katzenzimmer";
  k.addEventListener("click", () => katzenraumStarten());
  k.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); katzenraumStarten(); } });
})();
// Poker (Skript + CSS erst beim ersten Öffnen)
let pokerLadung = null;
function pokerLaden() {
  return pokerLadung ??= Promise.all([
    new Promise(ok => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = `css/poker.css${LADER_V ? "?v=" + LADER_V : ""}`; l.onload = l.onerror = ok; document.head.append(l); }),
    skriptLaden("poker")
  ]).catch(e => { pokerLadung = null; throw e; });
}
async function pokerStarten(art, code, einladen) {
  try { menuZu(); } catch {}
  try { gZu(); } catch {}
  try { await pokerLaden(); } catch { alert("Poker konnte nicht geladen werden. Prüf deine Internetverbindung."); return; }
  window.pokerOeffnen?.(art, code, einladen);
}
document.addEventListener("click", e => { if (e.target.closest("[data-poker]")) { e.preventDefault(); pokerStarten(); } });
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
  window.kspielOeffnen?.(b.dataset.kspiel, {seite: b.dataset.anStart || null});
}, true);
// ---------- Fell der Katze (Skin aus dem Katzen-Store): Foto auf der Startseite + Voxel-Katze im Film ----------
// Gilt nur, solange die passende Karte noch in der Sammlung ist.
const KATZEN_FELLE = {
  "fell-mochi": {skin: "mochi", karte: "ORIG:dermochi", bild: "gacha/dermochi-gross.webp", alt: "Der Mochi: eine weiß-graue Katze, die auf dem Rücken liegt", pos: "38% 18%"},
  "fell-anton": {skin: "anton", karte: "ORIG:anton", bild: "gacha/anton-gross.webp", alt: "Anton, ein getigertes Kätzchen, schläft auf einer Decke", pos: "50% 45%"},
  "fell-volvo": {skin: "volvo", karte: "ORIG:volvo940gl", bild: "gacha/volvo940gl-gross.webp", alt: "Ein weißer Volvo 940 GL aus dem Jahr 1991 vor einer Garage", pos: "50% 66%"},
  "fell-simba": {skin: "simba", karte: "ORIG:simba", bild: "gacha/simba.webp", alt: "Simba: ein rotblonder Kater mit weißer Brust", pos: "50% 42%"},
  "fell-rasiert": {skin: "rasiert", karte: "ORIG:simba2", bild: "gacha/simba2.webp", alt: "Der Rasierte: Simba mit Löwenschnitt", pos: "50% 16%"},
  "fell-pissende": {skin: "pissende", karte: "ORIG:katze kanacke", bild: "gacha/katzekanacke.webp", alt: "Der Pissende: eine Siamkatze mit dunklem Gesicht", pos: "50% 34%"},
  "fell-mia": {skin: "mia", karte: "ORIG:diemia", bild: "gacha/diemia.webp", alt: "Mia: eine rundliche Schildpatt-Katze", pos: "55% 58%"},
  "fell-androgyn": {skin: "androgyn", karte: "ORIG:ableton", bild: "gacha/androgyn-fursona.webp", alt: "Der Androgyne: gezeichnete Waschbär-Fursona mit zerzausten Haaren und dunkelblauem Pulli", pos: "50% 30%"}
};
function katzeFellEintrag() {
  try { const s = gStand(), e = KATZEN_FELLE[s.raum?.aktiv?.fell]; return e && (s.karten?.[e.karte] || 0) > 0 ? e : null; } catch { return null; }
}
window.katzeSkin = () => katzeFellEintrag()?.skin || "standard";
function katzeBildZeigen() {
  const img = document.querySelector("img.katze"); if (!img) return;
  const e = katzeFellEintrag(), src = e?.bild || "katze.png";
  if (img.getAttribute("src") === src) return;
  img.src = src; img.alt = e?.alt || "Getigerte Katze, die auf einer Decke liegt";
  // Skin-Fotos genau im Rahmen des Original-Fotos zeigen (quer, gleich groß), damit die Startseite nicht verrutscht
  img.closest(".katze-rahmen")?.classList.toggle("fell-foto", !!e);
  if (e) img.style.setProperty("--fell-pos", e.pos || "50% 40%"); else img.style.removeProperty("--fell-pos");
}
window.katzeBildZeigen = katzeBildZeigen;
if (!new URLSearchParams(location.search).has("wallpaper")) {
  document.addEventListener("DOMContentLoaded", katzeBildZeigen);
  setInterval(katzeBildZeigen, 10000);   // z. B. nach dem Laden des Cloud-Spielstands
}
// ---------- Wallpaper-Modus (Wallpaper Engine): ?wallpaper=zimmer&name=Spieler zeigt das Katzenzimmer aus dem öffentlichen Profil ----------
const WALLPAPER = (() => {
  try { const q = new URLSearchParams(location.search); return q.get("wallpaper") === "zimmer" ? {name: (q.get("name") || "").trim().slice(0, 20), drehen: q.get("drehen") !== "0"} : null; } catch { return null; }
})();
if (WALLPAPER) {
  document.documentElement.classList.add("wallpaper-modus");
  window.krDrehen = WALLPAPER.drehen;
  // Einstellungen aus Wallpaper Engine kommen jetzt direkt hier an (das Wallpaper leitet auf diese Seite weiter)
  window.wallpaperPropertyListener = {
    applyUserProperties(p) {
      const name = p.spielername ? String(p.spielername.value || "").trim().slice(0, 20) : WALLPAPER.name;
      const drehen = p.kameradrehen ? !!p.kameradrehen.value : WALLPAPER.drehen;
      if (name !== WALLPAPER.name || drehen !== WALLPAPER.drehen)
        location.replace(location.pathname + "?wallpaper=zimmer&name=" + encodeURIComponent(name) + "&drehen=" + (drehen ? 1 : 0));
    }
  };
  // Nie nur eine leere Fläche zeigen: Fehler sichtbar machen, solange das Zimmer nicht offen ist
  addEventListener("error", e => { if (!document.querySelector(".kr")) wallpaperHinweis("Fehler beim Laden: " + (e.message || "unbekannt") + " – neuer Versuch in 5 Minuten."); });
  setTimeout(() => { if (!document.querySelector(".kr") && !document.getElementById("wpHinweis")) wallpaperHinweis("Das Zimmer lädt nicht – neuer Versuch in 5 Minuten."); }, 30000);
  setTimeout(() => location.reload(), 6 * 3600 * 1000);   // ab und zu frisch laden, damit Updates der Seite ankommen
  document.addEventListener("DOMContentLoaded", () => wallpaperStart().catch(e => wallpaperHinweis("Fehler beim Laden: " + (e?.message || e) + " – neuer Versuch in 5 Minuten.")));
}
function wallpaperHinweis(text) {
  let e = document.getElementById("wpHinweis");
  if (!e) { e = document.createElement("p"); e.id = "wpHinweis"; document.body.append(e); }
  e.textContent = text; e.hidden = !text;
}
async function wallpaperStart() {
  const hinweis = wallpaperHinweis;
  if (!WALLPAPER.name) return hinweis("Trag in den Wallpaper-Einstellungen deinen Spielernamen ein.");
  if (typeof kontoAktiv === "function" && !kontoAktiv()) return hinweis("Accounts sind auf der Seite gerade nicht eingerichtet.");
  let zuletzt = "", stunde = -1, offen = false;
  const holen = async () => {
    let p;
    try { p = await kontoRpc("profil_holen", {p_name: WALLPAPER.name}); } catch { if (!offen) hinweis("Keine Verbindung – neuer Versuch in 5 Minuten …"); return; }
    if (!p) { if (!offen) hinweis(`Kein öffentliches Profil „${WALLPAPER.name}“ gefunden. Prüf den Namen und ob dein Profil öffentlich ist.`); return; }
    const d = p.daten || {}, gast = {name: p.name, raum: d.raum, vitrine: d.vitrine};
    const sig = JSON.stringify([d.raum || null, d.vitrine || null]), h = new Date().getHours();
    if (offen && sig === zuletzt && h === stunde) return;   // nichts geändert (Stunde zählt fürs Fenster: Tag/Abend/Nacht)
    zuletzt = sig; stunde = h;
    if (!offen) {
      try { await gLaden(); await katzenraumLaden(); } catch { hinweis("Das Katzenzimmer konnte nicht geladen werden."); return; }
      offen = true; hinweis(""); window.katzenraumOeffnen?.(gast);
    } else window.katzenraumAktualisieren?.(gast);
  };
  const sicher = () => holen().catch(e => { if (!offen) hinweis("Fehler beim Laden: " + (e?.message || e) + " – neuer Versuch in 5 Minuten."); });
  await sicher();
  setInterval(sicher, 5 * 60000);   // alle 5 Minuten nachsehen, ob das Zimmer umgestaltet wurde
}
// ---------- Widget-Modus (z. B. Rainmeter): ?widget=angeln zeigt nur das Angel-Minispiel ----------
const WIDGET = (() => {
  let w = null;
  try { const p = new URLSearchParams(location.search).get("widget"); if (p) sessionStorage.setItem("widget", p); w = p || sessionStorage.getItem("widget"); } catch {}
  return w === "angeln" ? w : null;
})();
if (WIDGET) {
  document.documentElement.classList.add("widget-modus");
  document.addEventListener("DOMContentLoaded", async () => {
    try { await kspielLaden(); } catch { document.body.insertAdjacentHTML("beforeend", '<p class="widget-fehler">Das Angeln konnte nicht geladen werden.</p>'); return; }
    await window.kspielOeffnen?.("angeln");
    widgetLeiste();
  });
}
// Kleine Leiste im Widget: Anmelden (für denselben Spielstand wie auf der Seite) und Seite öffnen
function widgetLeiste() {
  const kopf = document.querySelector("#kspFenster .spiel-kopf"); if (!kopf || kopf.querySelector(".widget-leiste")) return;
  const leiste = document.createElement("div"); leiste.className = "widget-leiste";
  const zeigen = () => {
    const angemeldet = typeof ko !== "undefined" && ko.user;
    leiste.innerHTML = `${typeof kontoAktiv === "function" && kontoAktiv() && !angemeldet ? '<button type="button" data-widget-login title="Mit Discord anmelden – dann hast du denselben Spielstand wie auf der Seite">☁️ Anmelden</button>' : angemeldet ? '<span title="Spielstand wird mit der Cloud abgeglichen">☁️ ✓</span>' : ""}<a href="https://babachu38.github.io/" target="_blank" rel="noopener" title="Babachu im Browser öffnen">🌐</a>`;
  };
  leiste.addEventListener("click", e => { if (e.target.closest("[data-widget-login]")) kontoAnmelden(); });
  kopf.insertBefore(leiste, kopf.querySelector(".zu")); zeigen();
  setInterval(zeigen, 5000);
}
// ---------- Desktop-App (Tauri): externe Links im Browser öffnen, Benachrichtigungen über das System ----------
const IN_APP = !!(window.__TAURI__ && window.__TAURI__.core);
if (IN_APP) {
  document.documentElement.classList.add("in-app");
  document.addEventListener("click", e => {
    const a = e.target.closest?.("a[href]"); if (!a || e.defaultPrevented) return;
    let url; try { url = new URL(a.getAttribute("href"), location.href); } catch { return; }
    if (!["http:", "https:", "mailto:"].includes(url.protocol)) return;
    if (url.origin === location.origin && a.target !== "_blank") return;   // Links innerhalb der Seite bleiben in der App
    e.preventDefault();
    window.__TAURI__.opener?.openUrl(url.href).catch(() => {});
  }, true);
}
document.addEventListener("click", e => { if (e.target.closest("[data-app-download]")) window.open("https://github.com/Babachu38/Babachu38.github.io/releases/latest", "_blank", "noopener"); });
// Meldung vom Betriebssystem – nur wenn die App gerade nicht im Vordergrund ist
async function appBenachrichtigen(titel, text) {
  if (!IN_APP) return false;
  try {
    const T = window.__TAURI__, fenster = T.window?.getCurrentWindow?.();
    const vorne = fenster ? (await fenster.isVisible()) && (await fenster.isFocused()) && !(await fenster.isMinimized()) : document.hasFocus();
    if (vorne) return false;
    const n = T.notification; if (!n) return false;
    let ok = await n.isPermissionGranted(); if (!ok) ok = (await n.requestPermission()) === "granted";
    if (ok) n.sendNotification({title: titel, body: text});
    fenster?.requestUserAttention?.(2).catch(() => {});   // Taskleisten-Symbol blinkt
    return ok;
  } catch { return false; }
}
// Tagesrad: Punkt auf der Startseite und im Menü, solange heute noch nicht gedreht wurde
function tagesradPunkt() {
  let da = false; try { da = lsGet("tagesrad", {}).tag !== berlinJetzt().tag; } catch {}
  document.querySelectorAll(".tr-punkt").forEach(p => p.hidden = !da);
  document.querySelectorAll(".tr-info").forEach(p => p.textContent = da ? "✨ Heute noch frei!" : "Morgen wieder drehen");
  document.querySelectorAll(".hg-rad,.tr-kachel").forEach(b => b.classList.toggle("tr-frei", da));
}
document.addEventListener("DOMContentLoaded", tagesradPunkt); setInterval(tagesradPunkt, 60000);
// Blackjack (Skript + CSS erst beim ersten Öffnen)
let bjLadung = null;
function bjLaden() {
  return bjLadung ??= Promise.all([
    new Promise(ok => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = `css/blackjack.css${LADER_V ? "?v=" + LADER_V : ""}`; l.onload = l.onerror = ok; document.head.append(l); }),
    skriptLaden("blackjack")
  ]).catch(e => { bjLadung = null; throw e; });
}
async function bjStarten(art, code, einladen) {
  try { menuZu(); } catch {}
  try { gZu(); } catch {}
  try { await bjLaden(); } catch { alert("Blackjack konnte nicht geladen werden. Prüf deine Internetverbindung."); return; }
  window.bjOeffnen?.(art, code, einladen);
}
document.addEventListener("click", e => { if (e.target.closest("[data-blackjack]")) { e.preventDefault(); bjStarten(); } });
// Volvo-Taxi: Tübingen – eigene Seite (taxi.html). Vorher gehen die legendären Karten und das Katzen-Fell mit.
const VR_FELL_KARTE = {"ORIG:katze": "standard", ...Object.fromEntries(Object.values(KATZEN_FELLE).map(e => [e.karte, e.skin]))};
async function vrStarten(modus = null) {
  try { menuZu(); } catch {}
  const daten = {zeit: Date.now(), skin: window.katzeSkin?.() || "standard", skins: [], karten: [], modus};   // modus: direkt in diesen Modus starten (aus der Gacha-Navigation)
  try {
    await gLaden();
    const st = gStand();
    daten.karten = g.karten.filter(k => k.r === "legendaer" && (st.karten[k.id] || 0) > 0).map(k => ({id: k.id, titel: k.titel, bild: k.bild || ""}));
    daten.skins = Object.entries(VR_FELL_KARTE).filter(([id]) => (st.karten[id] || 0) > 0).map(([, skin]) => skin);
  } catch {}
  lsSet("vrUebergabe", daten);
  location.href = "taxi.html" + (LADER_V ? "?v=" + LADER_V : "");
}
document.addEventListener("click", e => { const b = e.target.closest("[data-volvo]"); if (b) { e.preventDefault(); vrStarten(b.dataset.volvo || null); } });
document.addEventListener("click", e => { if (e.target.closest("[data-konsole]")) { e.preventDefault(); try { menuZu(); } catch {} location.href = "konsole.html" + (LADER_V ? "?v=" + LADER_V : ""); } });   // Retro-Konsole: eigene Seite
// Sternenstaub aus dem Taxi gutschreiben (die Spielseite legt ihn als „Gutschrift“ ab)
function vrGutschriftEinloesen() {
  const gs = lsGet("vrGutschrift", null); if (!gs || !(gs.staub > 0) || typeof gStand !== "function") return;
  const erledigt = lsGet("vrGutschriftErledigt", 0); if (erledigt === gs.id) { localStorage.removeItem("vrGutschrift"); return; }
  const st = gStand(); st.staub += Math.round(gs.staub); gSpeichern(st);
  lsSet("vrGutschriftErledigt", gs.id); localStorage.removeItem("vrGutschrift");
  try { gLeisteZeigen(); } catch {}
  try { meldung(`+${Math.round(gs.staub)} ✨ Sternenstaub aus deiner Taxi-Schicht`, {icon: "🚕"}); } catch {}
}
window.addEventListener("pageshow", () => setTimeout(vrGutschriftEinloesen, 400));
window.addEventListener("storage", e => { if (e.key === "vrGutschrift") vrGutschriftEinloesen(); });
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
