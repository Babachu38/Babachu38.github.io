// Accounts: Anmelden mit Discord (über Supabase), Spielstand in der Cloud, öffentliche Profile,
// Spieler per Name finden und eine faire weltweite Rangliste (nur beidseitig bestätigte Live-Partien).
// Solange KONTO_URL und KONTO_KEY leer sind, ist alles hier ausgeschaltet und die Seite läuft wie bisher.
// Der "anon"-Key ist öffentlich – geschützt wird alles durch die Regeln in supabase/einrichtung.sql.
const KONTO_URL = "https://ksxzqxwqgzwxijpgshaw.supabase.co";   // z. B. "https://abcdefghijkl.supabase.co"
const KONTO_KEY = "sb_publishable_cF220DBbkKYpUmHP-HV1VA_yYOpd_9h";   // Project Settings → API → "anon public"
const KONTO_LIB = {src: "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js", sri: "sha384-8iyj9fdzaHyaEbnrpV+/XO7DfQDpyCLUCXjvf8ZUSCdo2V6Tl2aFEkgp+PKsaN+p"};
const KONTO_SEITE = "https://babachu38.github.io/";
// Das Volvo-Taxi (eigene Seite ohne dieses Skript) liest Adresse und öffentlichen Schlüssel von hier, um die Bestenliste zu laden
if (KONTO_URL && KONTO_KEY) try { localStorage.setItem("kontoZugang", JSON.stringify({url: KONTO_URL, key: KONTO_KEY})); } catch {}
const KONTO_NICHT_SYNC = ["schachLive", "duellLive", "songLive", "lautstaerke", "songLaut", "seiteKlapp", "gmOffen"];
const KONTO_NAME_RE = /^[A-Za-z0-9ÄÖÜäöüß_.-]{3,20}$/;
const KONTO_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const kontoAktiv = () => !!(KONTO_URL && KONTO_KEY);
const ko = {client: null, laden: null, user: null, profil: undefined, sync: null, dirty: false, timer: null, anwenden: false, konflikt: null,
  status: "", fehler: "", profilZeit: 0, ansicht: "", welt: {}, suche: "", treffer: null};
const kontoSpeicherKey = () => "sb-" + new URL(KONTO_URL).hostname.split(".")[0] + "-auth-token";

// Eigene Konto-ID (für Live-Partien). Funktioniert auch, bevor die Bibliothek geladen ist.
function kontoId() {
  if (!kontoAktiv()) return null;
  if (ko.user) return ko.user.id;
  try { const s = JSON.parse(localStorage.getItem(kontoSpeicherKey())); const id = s?.user?.id || s?.currentSession?.user?.id; return KONTO_UUID_RE.test(id || "") ? id : null; } catch { return null; }
}
const kontoIdPruefen = id => typeof id === "string" && KONTO_UUID_RE.test(id) ? id : null;
const kontoPid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, "0")).join("");

// ----- Bibliothek nur laden, wenn sie gebraucht wird -----
function kontoLaden() {
  if (ko.laden) return ko.laden;
  ko.laden = new Promise((ok, nein) => {
    if (window.supabase?.createClient) return ok();
    const s = document.createElement("script");
    s.src = KONTO_LIB.src; s.integrity = KONTO_LIB.sri; s.crossOrigin = "anonymous";
    s.onload = () => ok(); s.onerror = () => { ko.laden = null; nein(new Error("Die Anmelde-Bibliothek konnte nicht geladen werden.")); };
    document.head.append(s);
  }).then(() => {
    ko.client = window.supabase.createClient(KONTO_URL, KONTO_KEY, {auth: {flowType: "pkce", detectSessionInUrl: true, persistSession: true, autoRefreshToken: true}});
    ko.client.auth.onAuthStateChange((ev, session) => {
      const vorher = ko.user?.id; ko.user = session?.user || null;
      if (ev === "SIGNED_OUT") { ko.profil = undefined; kontoNeu(); }
      else if (ko.user && ko.user.id !== vorher && ko.gestartet) setTimeout(kontoNachLogin, 0);
    });
    return ko.client;
  });
  return ko.laden;
}
// Supabase Edge Function aufrufen (mit dem Login des Nutzers) – z. B. „mal“ für die MyAnimeList-Verbindung
window.kontoAngemeldet = () => kontoAktiv() && !!ko.user;
window.kontoFunktion = async (name, body) => {
  if (!kontoAktiv()) throw new Error("kein_konto");
  const c = await kontoLaden();
  const {data: sitz} = await c.auth.getSession();
  if (!sitz?.session) throw new Error("nicht_angemeldet");
  const {data, error} = await c.functions.invoke(name, {body});
  if (error) { let m = error.message || "fehler"; try { const j = await error.context?.json?.(); if (j?.fehler) m = j.fehler; } catch {} throw new Error(m); }
  return data;
};
async function kontoRpc(fn, args = {}) {
  const c = await kontoLaden();
  const {data, error} = await c.rpc(fn, args);
  if (error) throw new Error(error.message || "Fehler");
  return data;
}
const kontoFehlerText = e => ({name_vergeben: "Dieser Name ist schon vergeben.", name_ungueltig: "3–20 Zeichen: Buchstaben, Zahlen, _ . -", nicht_angemeldet: "Du bist nicht mehr angemeldet."})[String(e?.message || e)] || "Das hat nicht geklappt. Prüf deine Internetverbindung und versuch es noch einmal.";

// ----- Start -----
async function kontoStart() {
  const url = new URL(location.href), ruecksprung = url.searchParams.has("code"), fehler = url.searchParams.get("error_description");
  if (fehler) { url.searchParams.delete("error"); url.searchParams.delete("error_code"); url.searchParams.delete("error_description"); history.replaceState(null, "", url.pathname + url.search + url.hash);
    typeof fHinweis === "function" && fHinweis("Anmeldung abgebrochen: " + esc(fehler)); }
  let hatSitzung = false; try { hatSitzung = !!localStorage.getItem(kontoSpeicherKey()); } catch {}
  ko.sync = lsGet("kontoSync", null);
  if (!ruecksprung && !hatSitzung) { ko.gestartet = true; return; }
  try {
    const c = await kontoLaden();
    const {data} = await c.auth.getSession();
    ko.user = data?.session?.user || null;
  } catch (e) { ko.fehler = e.message; }
  if (ruecksprung) { url.searchParams.delete("code"); history.replaceState(null, "", url.pathname + url.search + url.hash); }
  ko.gestartet = true;
  if (ko.user) await kontoNachLogin(ruecksprung);
  kontoMeldungenNachholen();
}
async function kontoNachLogin(gerade) {
  try { ko.profil = await kontoRpc("konto_ich"); ko.profilGeholt = Date.now(); } catch (e) { ko.fehler = kontoFehlerText(e); kontoNeu(); return; }
  if (!ko.profil) { if (typeof gachaOeffnen === "function") gachaOeffnen("konto"); return; }
  if (gerade) typeof fHinweis === "function" && fHinweis(`👋 Angemeldet als <b>${esc(ko.profil.name)}</b>`);
  await kontoSyncStart();
  kontoProfilSenden(true);
  kontoOnlineMelden();
  kontoSongSync(); kontoTaxiSync();
  kontoNeu();
}
async function kontoAnmelden() {
  try {
    const c = await kontoLaden();
    const {error} = await c.auth.signInWithOAuth({provider: "discord", options: {redirectTo: location.origin + location.pathname, scopes: "identify"}});
    if (error) throw error;
  } catch (e) { ko.fehler = "Anmelden hat nicht geklappt: " + (e.message || e); kontoNeu(); }
}
async function kontoAbmelden() {
  if (ko.dirty) await kontoHochladen().catch(() => {});
  try { await ko.client?.auth.signOut(); } catch {}
  try { localStorage.removeItem(kontoSpeicherKey()); } catch {}
  ko.user = null; ko.profil = undefined; ko.konflikt = null; ko.syncBereit = false;
  kontoOnlineAus(); if (document.querySelector("#onlineBox details")?.open || ko.on?.auf) kontoOnlineStart();   // als Gast weiter zuschauen
  kontoNeu();
}

// ----- Spielstand in der Cloud -----
const kontoSyncbar = k => typeof k === "string" && !k.startsWith("sb-") && !k.startsWith("konto") && !k.startsWith("pkGeist") && !KONTO_NICHT_SYNC.includes(k);   // Geister-Fahrten bleiben lokal (zu groß)
const kontoWertHash = v => { if (v == null) return ""; let h = 2166136261; for (let i = 0; i < v.length; i++) { h ^= v.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + "." + v.length; };
const kontoSchluessel = d => Object.fromEntries(Object.entries(d?.k || {}).map(([k, v]) => [k, kontoWertHash(v)]));
function kontoSchnappschuss() {
  const k = {};
  for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i); if (kontoSyncbar(key)) k[key] = localStorage.getItem(key); }
  return {v: 1, k};
}
function kontoHash(d) {   // unabhängig von der Reihenfolge der Schlüssel
  const s = JSON.stringify(Object.keys(d?.k || {}).sort().map(x => [x, d.k[x]]));
  let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36) + ":" + s.length;
}
// Nur echter Fortschritt – Zeitstempel u. Ä., die sich beim Öffnen von selbst ändern, lösen keine Rückfrage aus
const KONTO_KERN = /^(gacha|gachaName|duell|schach|erfolge|meineTop4|design|songRekord.*|coverRekord|beweisRekord|hl-rekord-.*)$/;
const kontoKern = d => kontoHash({k: Object.fromEntries(Object.entries(d?.k || {}).filter(([k]) => KONTO_KERN.test(k)))});
function kontoZusammenfassung(d) {
  const j = k => { try { return JSON.parse(d?.k?.[k]) || {}; } catch { return {}; } };
  const ga = j("gacha"), sc = j("schach"), du = j("duell");
  return {karten: Object.values(ga.karten || {}).filter(n => n > 0).length, staub: Math.floor(+ga.staub || 0), siege: (+sc.siege || 0) + (+du.siege || 0)};
}
const kontoGeraet = () => { const u = navigator.userAgent; return (/iPhone|iPad/.test(u) ? "iPhone/iPad" : /Android/.test(u) ? "Android" : /Mac/.test(u) ? "Mac" : /Windows/.test(u) ? "Windows" : /Linux/.test(u) ? "Linux" : "Browser") + (/Firefox/.test(u) ? " · Firefox" : /Edg\//.test(u) ? " · Edge" : /Chrome/.test(u) ? " · Chrome" : /Safari/.test(u) ? " · Safari" : ""); };
// keys: Prüfsumme jedes Werts beim letzten Abgleich – damit lokale Änderungen (z. B. aus dem Taxi-Spiel) beim Laden aus der Cloud nicht verloren gehen
function kontoSyncMerken(version, hash, kern, daten) { ko.sync = {user: ko.user.id, version, hash, kern, keys: daten ? kontoSchluessel(daten) : ko.sync?.keys, zeit: Date.now()}; lsSet("kontoSync", ko.sync); ko.syncBereit = true; }

async function kontoSyncStart() {
  let server; try { server = await kontoRpc("stand_laden"); } catch (e) { ko.status = "Spielstand konnte nicht geladen werden."; return; }
  const lokal = kontoSchnappschuss(), h = kontoHash(lokal), s = ko.sync?.user === ko.user.id ? ko.sync : null;
  const kern = kontoKern(lokal);
  ko.syncBereit = true;
  if (!server) return kontoHochladen();
  if (s && s.version === server.version) return h !== s.hash ? kontoHochladen() : void (ko.status = "aktuell");
  if (s && s.kern === kern) return kontoAnwenden(server);                 // hier kein echter Fortschritt, Cloud ist neuer
  if (kontoKern(server.daten) === kern) { kontoSyncMerken(server.version, "", kern, server.daten); return kontoHochladen(); }   // gleicher Fortschritt
  if (!kontoZusammenfassung(lokal).karten) return kontoAnwenden(server);   // dieser Browser ist noch leer
  kontoKonflikt(server);
}
async function kontoHochladen(erzwingen = false) {
  if (!ko.user || ko.anwenden || !ko.syncBereit || (ko.konflikt && !erzwingen)) return;
  clearTimeout(ko.timer); ko.timer = null;
  const d = kontoSchnappschuss(), h = kontoHash(d), basis = ko.sync?.user === ko.user.id ? ko.sync.version : 0;
  ko.dirty = false; ko.status = "speichert …"; kontoStatusZeigen();
  let r;
  try { r = await kontoRpc("stand_speichern", {p_daten: d, p_version: basis, p_geraet: kontoGeraet(), p_erzwingen: !!erzwingen}); }
  catch (e) { ko.dirty = true; ko.status = "Speichern fehlgeschlagen – neuer Versuch gleich."; kontoStatusZeigen(); kontoPlanen(30000); return; }
  if (!r?.ok) { try { kontoKonflikt(await kontoRpc("stand_laden")); } catch {} return; }
  ko.konflikt = null; kontoSyncMerken(r.version, h, kontoKern(d), d); ko.status = "gespeichert"; kontoStatusZeigen();
  kontoProfilSenden(); kontoSongSync(); kontoTaxiSync();
}
// höchstens ein paar Sekunden nach der ersten Änderung speichern (weitere Änderungen schieben das nicht hinaus)
function kontoPlanen(ms = 8000) { if (!ko.user || ko.konflikt || !ko.syncBereit || ko.timer) return; ko.timer = setTimeout(() => { ko.timer = null; kontoHochladen(); }, ms); }
function kontoAnwenden(server) {
  ko.anwenden = true;
  const neu = server.daten?.k || {}, alt = [];
  // Drei-Wege-Abgleich: was nur hier seit dem letzten Abgleich geändert wurde (und in der Cloud gleich blieb), bleibt erhalten
  const basis = ko.sync?.user === ko.user.id ? ko.sync.keys : null;
  const behalten = k => { if (!basis) return false; const b = basis[k] ?? "", l = kontoWertHash(localStorage.getItem(k)), c = kontoWertHash(neu[k] ?? null); return l !== b && c === b; };
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (kontoSyncbar(k) && !(k in neu) && !behalten(k)) alt.push(k); }
  for (const k of alt) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(neu)) if (kontoSyncbar(k) && typeof v === "string" && !behalten(k)) localStorage.setItem(k, v);
  ko.sync = {user: ko.user.id, version: server.version, hash: kontoHash({k: neu}), kern: kontoKern({k: neu}), keys: kontoSchluessel({k: neu}), zeit: Date.now()}; lsSet("kontoSync", ko.sync);
  lsSet("kontoNeuGeladen", Date.now());
  location.reload();
}
function kontoKonflikt(server) {
  if (!server) return;
  ko.konflikt = server; ko.dirty = false; clearTimeout(ko.timer); ko.timer = null;
  const a = kontoZusammenfassung(kontoSchnappschuss()), b = kontoZusammenfassung(server.daten);
  const text = z => `🃏 ${z.karten} Karten · ✨ ${z.staub} · 🏆 ${z.siege} Siege`;
  typeof fHinweis === "function" && fHinweis(`☁️ <b>Zwei verschiedene Spielstände</b><br>Cloud${server.geraet ? ` (${esc(server.geraet)})` : ""}: ${text(b)}<br>Dieser Browser: ${text(a)}`,
    [["Cloud laden", () => kontoAnwenden(server)], ["Diesen behalten", () => kontoHochladen(true)]], 600000);
  kontoNeu();
}
// Jede Änderung am Spielstand merken und kurz danach hochladen
(() => {
  const set = Storage.prototype.setItem, weg = Storage.prototype.removeItem;
  const merken = (st, k) => { if (st === localStorage && ko.user && !ko.anwenden && kontoSyncbar(k)) { ko.dirty = true; kontoPlanen(); } };
  Storage.prototype.setItem = function (k, v) { set.call(this, k, v); merken(this, k); };
  Storage.prototype.removeItem = function (k) { weg.call(this, k); merken(this, k); };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && ko.dirty) kontoHochladen(); });
})();

// ----- Öffentliches Profil -----
async function kontoProfilSenden(sofort) {
  if (!ko.user || !ko.profil || typeof fMeinProfil !== "function") return;
  if (!sofort && Date.now() - ko.profilZeit < 30000) {   // gerade erst gesendet → Änderung kurz danach nachreichen (z. B. fürs Zimmer-Wallpaper)
    if (!ko.profilNach) ko.profilNach = setTimeout(() => { ko.profilNach = null; kontoProfilSenden(); }, 30000 - (Date.now() - ko.profilZeit) + 500);
    return;
  }
  ko.profilZeit = Date.now();
  try { if (typeof gLaden === "function") await gLaden(); } catch {}
  const me = typeof fStand === "function" ? fStand() : {};
  try { await kontoRpc("profil_speichern", {p_daten: fMeinProfil(), p_bild: me.bild || null, p_freundcode: me.id || null, p_sichtbar: null}); } catch {}
}

// ----- Faire Rangliste: Ergebnis einer Live-Partie melden -----
function kontoErgebnis(spiel, pid, gegner, punkte) {
  if (!kontoAktiv() || !kontoId() || !kontoIdPruefen(gegner) || !/^[a-f0-9]{16,32}$/.test(pid || "")) return;
  const liste = lsGet("kontoMeldungen", []).filter(m => Date.now() - m.zeit < 864e5).slice(-20);
  liste.push({spiel, pid, gegner, punkte, zeit: Date.now()}); lsSet("kontoMeldungen", liste);
  kontoMeldungenNachholen();
}
async function kontoMeldungenNachholen() {
  if (!kontoId() || ko.melden) return;
  ko.melden = true;
  try {
    for (const m of lsGet("kontoMeldungen", [])) {
      let r; try { r = await kontoRpc("ergebnis_melden", {p_spiel: m.spiel, p_pid: m.pid, p_gegner: m.gegner, p_punkte: m.punkte}); } catch (e) { if (/ungueltig/.test(e.message)) r = "ungültig"; else break; }
      lsSet("kontoMeldungen", lsGet("kontoMeldungen", []).filter(x => x.pid !== m.pid));
      if (r === "gewertet" && typeof fHinweis === "function") fHinweis(`🏆 ${m.spiel === "schach" ? "Schach" : "Kartenduell"}-Partie für die weltweite Rangliste gewertet.`);
      if (r === "streit" && typeof fHinweis === "function") fHinweis("⚠️ Ihr habt verschiedene Ergebnisse gemeldet – die Partie wird nicht gewertet.");
    }
  } finally { ko.melden = false; }
}

// ----- Ansichten -----
function kontoNeu() {
  if (typeof g === "undefined" || !g.el?.classList.contains("offen")) return;
  if (g.tab === "konto") kontoZeigen(); else if (g.tab === "freunde" && typeof gFreundeZeigen === "function") gFreundeZeigen();
}
function kontoStatusZeigen() {
  const el = document.getElementById("koStatus"); if (!el) return;
  el.textContent = ko.konflikt ? "⚠️ Zwei verschiedene Spielstände – bitte oben im Hinweis auswählen." : ko.status === "gespeichert" || ko.status === "aktuell"
    ? `☁️ Gespeichert${ko.sync?.zeit ? " · " + new Date(ko.sync.zeit).toLocaleTimeString("de-DE", {hour: "2-digit", minute: "2-digit"}) : ""}` : ko.status ? "☁️ " + ko.status : "";
}
const kontoLink = name => KONTO_SEITE + "#u/" + encodeURIComponent(name);
const kontoElo = (w, spiel) => w?.[spiel] ? `<div><b>${w[spiel].elo}</b><small>${spiel === "schach" ? "♞\uFE0E Schach" : "⚔ Duell"}-Elo · ${w[spiel].siege}/${w[spiel].remis}/${w[spiel].niederlagen}</small></div>` : "";
const kontoNameVorschlag = () => {
  const roh = String(lsGet("gachaName", "") || ko.user?.user_metadata?.custom_claims?.global_name || ko.user?.user_metadata?.full_name || "").replace(/\s+/g, "_").replace(/[^A-Za-z0-9ÄÖÜäöüß_.-]/g, "").slice(0, 20);
  return roh.length >= 3 ? roh : "";
};

function kontoZeigen() {
  if (!kontoAktiv()) { g.inhalt.innerHTML = '<p class="info" style="text-align:center">Accounts sind auf dieser Seite noch nicht eingerichtet.</p>'; return; }
  const fehler = ko.fehler ? `<p class="ko-fehler">${esc(ko.fehler)}</p>` : "";
  if (!ko.user) {
    g.inhalt.innerHTML = `<div class="ko"><section class="ko-box"><h3>🔑 Account</h3>
      <p>Mit einem Account ist dein Spielstand in der Cloud – Karten, Sternenstaub, Erfolge und Decks sind auf Handy und PC gleich und gehen nicht verloren, wenn der Browser aufgeräumt wird.</p>
      <ul class="ko-liste"><li>🌍 Weltweite Rangliste für Schach und Kartenduell</li><li>👤 Öffentliches Profil mit eigenem Link</li><li>🔎 Freunde per Name finden statt per Code</li></ul>
      ${fehler}<div class="g-knoepfe"><button type="button" class="ko-discord" id="koLogin">Mit Discord anmelden</button></div>
      <p class="info-text">Gespeichert werden nur dein Spielstand, der Name, den du gleich auswählst, und die Werte in deinem Profil. Dein Discord-Name und deine E-Mail werden nirgends angezeigt. Du kannst den Account jederzeit komplett löschen.</p></section></div>`;
    document.getElementById("koLogin").addEventListener("click", e => { e.target.disabled = true; e.target.textContent = "Weiter zu Discord …"; kontoAnmelden(); });
    return;
  }
  if (ko.profil === undefined) { g.inhalt.innerHTML = `<p class="info" style="text-align:center">Lädt …</p>${fehler}`; if (!fehler) kontoNachLogin(); return; }
  if (!ko.profil) {
    g.inhalt.innerHTML = `<div class="ko"><section class="ko-box"><h3>Wie willst du heißen?</h3>
      <p>Unter diesem Namen finden dich andere und so heißt dein Profil: <code>${esc(KONTO_SEITE)}#u/<i>Name</i></code></p>
      <div class="zeile"><input id="koName" maxlength="20" value="${esc(kontoNameVorschlag())}" placeholder="Name" autocomplete="off" aria-label="Name"><div class="g-knoepfe" style="flex:0 0 auto"><button type="button" id="koNameOk">Weiter</button></div></div>
      <p class="info-text" id="koNameAus">3–20 Zeichen: Buchstaben, Zahlen, _ . -</p>${fehler}
      <div class="g-knoepfe"><button type="button" class="grau" id="koAbbruch">Abmelden</button></div></section></div>`;
    const ok = async () => {
      const n = document.getElementById("koName").value.trim(), aus = document.getElementById("koNameAus");
      if (!KONTO_NAME_RE.test(n)) { aus.textContent = kontoFehlerText("name_ungueltig"); return; }
      aus.textContent = "Speichert …";
      try { ko.profil = await kontoRpc("profil_anlegen", {p_name: n}); } catch (e) { aus.textContent = kontoFehlerText(e); return; }
      if (!lsGet("gachaName", "")) lsSet("gachaName", n);
      ko.fehler = ""; kontoZeigen(); await kontoSyncStart(); kontoProfilSenden(true); kontoOnlineMelden(); kontoSongSync(); kontoTaxiSync(); kontoZeigen();
    };
    document.getElementById("koNameOk").addEventListener("click", ok);
    document.getElementById("koName").addEventListener("keydown", e => { if (e.key === "Enter") ok(); });
    document.getElementById("koAbbruch").addEventListener("click", kontoAbmelden);
    return;
  }
  const p = ko.profil, me = typeof fStand === "function" ? fStand() : {};
  g.inhalt.innerHTML = `<div class="ko">
    <section class="ko-box ko-kopf">${typeof pbHTML === "function" ? pbHTML(pbPruefen(me.bild), 56, p.name) : ""}<div><h3>${esc(p.name)}</h3><p class="info-text" id="koStatus"></p></div></section>
    ${fehler}
    <section class="ko-box"><h3>Dein Profil-Link</h3>
      <div class="zeile"><input readonly value="${esc(kontoLink(p.name))}" aria-label="Profil-Link" id="koLinkFeld"><div class="g-knoepfe" style="flex:0 0 auto"><button type="button" id="koLink">Kopieren</button><button type="button" class="grau" id="koAnsehen">Ansehen</button></div></div>
      <label class="ko-schalter"><input type="checkbox" id="koSichtbar"${p.sichtbar ? " checked" : ""}> Profil öffentlich (in Suche und weltweiter Rangliste)</label>
      <div class="f-werte ko-elo">${kontoElo(p.wertungen, "schach")}${kontoElo(p.wertungen, "duell")}${p.wertungen?.schach || p.wertungen?.duell ? "" : '<p class="info-text">Noch keine gewerteten Partien. Spiel Schach oder Kartenduell live gegen andere angemeldete Spieler.</p>'}</div></section>
    <section class="ko-box"><h3>Name ändern</h3>
      <div class="zeile"><input id="koName" maxlength="20" value="${esc(p.name)}" autocomplete="off" aria-label="Neuer Name"><div class="g-knoepfe" style="flex:0 0 auto"><button type="button" id="koNameOk">Speichern</button></div></div><p class="info-text" id="koNameAus"></p></section>
    <section class="ko-box"><h3>Spielstand</h3>
      <p class="info-text">Wird automatisch ein paar Sekunden nach jeder Änderung gespeichert. Meldest du dich auf einem anderen Gerät an, wird er dort geladen.</p>
      <div class="g-knoepfe"><button type="button" id="koJetzt">Jetzt speichern</button><button type="button" class="grau" id="koLogout">Abmelden</button></div></section>
    <details class="ko-box"><summary>Account löschen</summary>
      <p class="info-text">Löscht Profil, Cloud-Spielstand und Ranglisten-Werte endgültig. Der Spielstand in diesem Browser bleibt.</p>
      <div class="g-knoepfe"><button type="button" class="ko-rot" id="koLoeschen">Account endgültig löschen</button></div></details>
  </div>`;
  kontoStatusZeigen();
  if (Date.now() - (ko.profilGeholt || 0) > 15000) {   // Elo kann sich seit dem Login geändert haben
    ko.profilGeholt = Date.now();
    kontoRpc("konto_ich").then(neu => { if (neu && JSON.stringify(neu) !== JSON.stringify(ko.profil)) { ko.profil = neu; if (g.tab === "konto") kontoZeigen(); } }).catch(() => {});
  }
  document.getElementById("koLink").addEventListener("click", async e => { try { await navigator.clipboard.writeText(kontoLink(p.name)); e.target.textContent = "Kopiert ✓"; } catch { document.getElementById("koLinkFeld").select(); } });
  document.getElementById("koAnsehen").addEventListener("click", () => kontoSpielerOeffnen(p.name));
  document.getElementById("koSichtbar").addEventListener("change", async e => { try { await kontoRpc("profil_speichern", {p_daten: null, p_bild: me.bild || null, p_freundcode: me.id || null, p_sichtbar: e.target.checked}); p.sichtbar = e.target.checked; ko.on?.info.clear(); kontoOnlineTrack(); } catch (x) { e.target.checked = !e.target.checked; } });
  const umbenennen = async () => {
    const n = document.getElementById("koName").value.trim(), aus = document.getElementById("koNameAus");
    if (n === p.name) return;
    if (!KONTO_NAME_RE.test(n)) { aus.textContent = kontoFehlerText("name_ungueltig"); return; }
    try { ko.profil = await kontoRpc("profil_anlegen", {p_name: n}); ko.on?.info.clear(); kontoZeigen(); } catch (e) { aus.textContent = kontoFehlerText(e); }
  };
  document.getElementById("koNameOk").addEventListener("click", umbenennen);
  document.getElementById("koJetzt").addEventListener("click", () => ko.konflikt ? kontoKonflikt(ko.konflikt) : kontoHochladen());
  document.getElementById("koLogout").addEventListener("click", kontoAbmelden);
  document.getElementById("koLoeschen").addEventListener("click", async () => {
    if (!confirm(`Account „${p.name}“ wirklich endgültig löschen?`)) return;
    try { await kontoRpc("konto_loeschen"); } catch (e) { ko.fehler = kontoFehlerText(e); return kontoZeigen(); }
    lsSet("kontoSync", null); ko.sync = null; await kontoAbmelden();
    typeof fHinweis === "function" && fHinweis("Dein Account wurde gelöscht.");
  });
}

// Öffentliches Profil eines Spielers (#u/Name)
function kontoSpielerOeffnen(name) { ko.ansicht = name; if (g.el?.classList.contains("offen")) gTab("spieler"); else gachaOeffnen("spieler"); }
async function kontoSpielerZeigen() {
  const name = ko.ansicht;
  if (!kontoAktiv() || !name) { g.inhalt.innerHTML = '<p class="info" style="text-align:center">Profil nicht gefunden.</p>'; return; }
  g.inhalt.innerHTML = '<p class="info" style="text-align:center">Lädt …</p>';
  let p; try { p = await kontoRpc("profil_holen", {p_name: name}); } catch { p = false; }
  if (ko.ansicht !== name || g.tab !== "spieler") return;
  if (!p) { g.inhalt.innerHTML = `<p class="info" style="text-align:center">${p === false ? "Das Profil konnte nicht geladen werden." : `Es gibt kein öffentliches Profil „${esc(name)}“.`}</p>`; return; }
  const d = typeof fProfilPruefen === "function" ? fProfilPruefen(p.daten) || {} : {}, vitrine = (d.vitrine || []).filter(e => g.nachId[e.id]);
  const freund = typeof fStand === "function" && p.freundcode ? fStand() : null;
  const knopf = !freund || p.ich ? "" : freund.id === p.freundcode ? "" : freund.liste.some(f => f.id === p.freundcode)
    ? '<span class="info-text">✓ Ihr seid befreundet</span>' : '<button type="button" id="ksFreund">Als Freund hinzufügen</button>';
  g.inhalt.innerHTML = `<div class="f-profil ko-profil"><h3>${typeof pbHTML === "function" ? pbHTML(pbPruefen(p.bild), 64, p.name) : ""} ${esc(p.name)}${p.ich ? " <small>(du)</small>" : ""}</h3>
    <div class="f-werte">${kontoElo(p.wertungen, "schach")}${kontoElo(p.wertungen, "duell")}<div><b>${d.karten || 0}</b><small>von ${d.gesamt || g.karten.length} Karten</small></div><div><b>${d.shiny || 0}</b><small>Shinys</small></div><div><b>${d.sets || 0}</b><small>Sets fertig</small></div></div>
    <h4>Vitrine</h4>${vitrine.length ? `<div class="reihe f-vitrine">${vitrine.map(e => karteHTML(g.nachId[e.id], {shiny: e.shiny})).join("")}</div>` : '<p class="info-text">Noch nichts ausgestellt.</p>'}
    <h4>Top 4</h4>${typeof mtHat === "function" && mtHat(d.top) ? mtHTML(d.top) : '<p class="info-text">Noch keine Top 4 eingetragen.</p>'}
    ${typeof animangaProfilHTML === "function" ? animangaProfilHTML(d.manga, d.anime) : ""}
    ${typeof erfolgeHTML === "function" ? `<h4>Erfolge <small>${(d.erfolge || []).length}/${ERFOLGE.length}</small></h4>${erfolgeHTML(d.erfolge || [], false)}` : ""}
    <p class="info-text">Dabei seit ${new Date(p.seit).toLocaleDateString("de-DE")} · Elo zählt nur Live-Partien, die beide Spieler bestätigt haben. Karten und Erfolge meldet der Spieler selbst.</p>
    <div class="g-knoepfe">${knopf}<button type="button" id="ksZimmer">🏠 Zimmer besuchen</button><button type="button" class="grau" id="ksLink">Link kopieren</button></div><p class="info-text" id="ksAus"></p></div>`;
  document.getElementById("ksZimmer").addEventListener("click", () => { if (typeof katzenraumBesuchen === "function") katzenraumBesuchen({name: p.name, raum: d.raum, vitrine: d.vitrine}); });
  document.getElementById("ksLink").addEventListener("click", async e => { try { await navigator.clipboard.writeText(kontoLink(p.name)); e.target.textContent = "Kopiert ✓"; } catch {} });
  document.getElementById("ksFreund")?.addEventListener("click", () => {
    const msg = typeof fHinzufuegen === "function" ? fHinzufuegen(p.freundcode, p.name) : "";
    document.getElementById("ksAus").textContent = msg || "Hinzugefügt! Sobald ihr beide online seid, seht ihr euch.";
    document.getElementById("ksFreund").remove();
  });
}

// Spieler per Name suchen (im Freunde-Bereich)
function kontoSucheEinbauen() {
  const el = document.getElementById("kontoSuche"); if (!el) return;
  if (!kontoAktiv()) { el.remove(); return; }
  const me = typeof fStand === "function" ? fStand() : {liste: [], id: ""};
  const treffer = ko.treffer == null ? "" : ko.treffer.length ? ko.treffer.map(t => {
    const status = t.freundcode === me.id ? '<small>du</small>' : me.liste.some(f => f.id === t.freundcode) ? '<small>✓ Freund</small>'
      : t.freundcode ? `<button type="button" data-ks-add="${esc(t.freundcode)}" data-ks-name="${esc(t.name)}">Hinzufügen</button>` : "";
    return `<div class="f-zeile">${pbHTML(pbPruefen(t.bild), 30, t.name)}<b>${esc(t.name)}</b><span class="f-knoepfe"><button type="button" class="grau" data-ks-profil="${esc(t.name)}">Profil</button>${status}</span></div>`;
  }).join("") : '<p class="info-text">Niemand gefunden.</p>';
  el.innerHTML = `<h4>Oder per Name suchen</h4><div class="zeile"><input id="ksSuche" maxlength="20" placeholder="Name …" value="${esc(ko.suche)}" autocomplete="off" aria-label="Spieler suchen"><div class="g-knoepfe" style="flex:0 0 auto"><button type="button" id="ksOk">Suchen</button></div></div>
    <div id="ksTreffer">${treffer}</div>${kontoId() ? "" : '<p class="info-text">Gefunden werden Spieler mit Account. Mit eigenem Account finden dich andere auch – <a href="#" id="ksKonto">jetzt anmelden</a>.</p>'}`;
  const suchen = async () => {
    ko.suche = document.getElementById("ksSuche").value.trim();
    if (ko.suche.length < 2) { ko.treffer = null; return kontoSucheEinbauen(); }
    try { ko.treffer = await kontoRpc("spieler_suchen", {p_text: ko.suche}); } catch { ko.treffer = []; }
    kontoSucheEinbauen();
  };
  document.getElementById("ksOk").addEventListener("click", suchen);
  document.getElementById("ksSuche").addEventListener("keydown", e => { if (e.key === "Enter") suchen(); });
  document.getElementById("ksKonto")?.addEventListener("click", e => { e.preventDefault(); gTab("konto"); });
  el.querySelectorAll("[data-ks-profil]").forEach(b => b.addEventListener("click", () => kontoSpielerOeffnen(b.dataset.ksProfil)));
  el.querySelectorAll("[data-ks-add]").forEach(b => b.addEventListener("click", () => {
    const msg = fHinzufuegen(b.dataset.ksAdd, b.dataset.ksName);
    if (msg) { b.replaceWith(Object.assign(document.createElement("small"), {textContent: msg})); return; }
    gFreundeZeigen();
  }));
}

// Weltweite Rangliste (im Ranglisten-Fenster): Elo für Schach/Duell, Rekorde fürs Song-Quiz je Artist
async function kontoWeltZeigen(spiel, el, artist) {
  if (!el) return;
  const song = spiel === "song", schluessel = song ? "song:" + artist : spiel;
  if (song && !artist) { el.innerHTML = '<p class="info-text">Such oben einen Artist aus.</p>'; return; }
  if (!ko.welt[schluessel]) {
    el.innerHTML = '<p class="info-text">Lädt …</p>';
    try { ko.welt[schluessel] = {liste: await kontoRpc(song ? "song_rangliste" : "rangliste_welt", song ? {p_artist: artist} : {p_spiel: spiel})}; }
    catch { if (el.isConnected) el.innerHTML = '<p class="info-text">Die weltweite Rangliste konnte nicht geladen werden.</p>'; return; }
    setTimeout(() => { delete ko.welt[schluessel]; }, 60000);
  }
  if (!el.isConnected) return;
  const medaille = i => ["🥇", "🥈", "🥉"][i] || i + 1, l = ko.welt[schluessel].liste || [];
  const werte = x => song ? `<span class="rl-wert"><b>${x.punkte}</b><small>Rekord</small></span>`
    : `<span class="rl-wert"><b>${x.elo}</b><small>Elo</small></span><span class="rl-wert"><b>${x.siege}</b><small>Siege</small></span><span class="rl-wert"><b>${x.remis}</b><small>Remis</small></span><span class="rl-wert"><b>${x.niederlagen}</b><small>Niederl.</small></span>`;
  el.innerHTML = (l.length ? l.map((x, i) => `<button type="button" class="rl-zeile${x.ich ? " ich" : ""}" data-ks-profil="${esc(x.name)}">
      <span class="rl-platz">${medaille(i)}</span>${pbHTML(pbPruefen(x.bild), 36, x.name)}<span class="rl-name"><b>${esc(x.name)}${x.ich ? " (du)" : ""}</b><small>Profil ansehen</small></span>${werte(x)}</button>`).join("")
    : `<p class="info-text">${song ? "Hier hat noch niemand mit Account einen Rekord." : "Noch keine gewerteten Partien."}</p>`)
    + `<p class="info-text">${song ? "Zählt der beste Durchgang (10 Songs, höchstens 10.000 Punkte) von allen Spielern mit öffentlichem Profil. Song-Rekorde meldet jeder Browser selbst." 
      : "Gewertet werden Live-Partien zwischen zwei angemeldeten Spielern, wenn beide Browser dasselbe Ergebnis melden – höchstens 10 pro Tag gegen denselben Gegner. Alle starten bei 1000 Elo."}${kontoId() ? "" : " Melde dich unter Gacha → Account an, um mitzumachen."}</p>`;
  el.querySelectorAll("[data-ks-profil]").forEach(b => b.addEventListener("click", () => { if (typeof rlSchliessen === "function") rlSchliessen(); kontoSpielerOeffnen(b.dataset.ksProfil); }));
}

// Volvo-Taxi: Bestzeiten (Parkour), Schicht-Rekorde und Straßenkampf an die weltweite Bestenliste melden
function kontoTaxiDaten() {
  const r = {}, pk = (lsGet("parkourDaten", {}) || {}).level || {};
  for (const [id, d] of Object.entries(pk)) if (/^[a-z0-9]{1,24}$/.test(id) && d && +d.best > 0) r["pk:" + id] = +d.best;
  for (const [m, key] of [["arcade", "vrRekord"], ["lang", "vrRekord_lang"], ["marathon", "vrRekord_marathon"]]) { const v = +lsGet(key, 0) || 0; if (v > 0) r["taxi:" + m] = v; }
  const k = lsGet("kampfDaten", {}) || {}; if (+k.siege > 0) r["kampf:siege"] = +k.siege; if (+k.besteKombo > 0) r["kampf:kombo"] = +k.besteKombo; if (+k.bossrushBest > 0) r["kampf:bossrush"] = +k.bossrushBest;
  return r;
}
async function kontoTaxiSync() {
  if (!ko.user || !ko.profil) return;
  const r = kontoTaxiDaten(), h = ko.user.id + ":" + kontoHash({k: Object.fromEntries(Object.entries(r).map(([k, v]) => [k, String(v)]))});
  if (!Object.keys(r).length || lsGet("kontoTaxiHash", "") === h) return;
  try { await kontoRpc("taxi_rekorde_melden", {p_rekorde: r}); lsSet("kontoTaxiHash", h); } catch {}
}

// Eigene Song-Quiz-Rekorde an die weltweite Rangliste melden (nur wenn sich etwas geändert hat)
async function kontoSongSync() {
  if (!ko.user || !ko.profil || typeof rlMeineDaten !== "function") return;
  const rek = rlMeineDaten().song || {}, h = ko.user.id + ":" + kontoHash({k: Object.fromEntries(Object.entries(rek).map(([k, v]) => [k, String(v)]))});
  if (!Object.keys(rek).length || lsGet("kontoSongHash", "") === h) return;
  try { await kontoRpc("song_rekorde_melden", {p_rekorde: rek}); lsSet("kontoSongHash", h); for (const k of Object.keys(ko.welt)) if (k.startsWith("song:")) delete ko.welt[k]; } catch {}
}

// ----- Spieler online (Supabase Realtime Presence) -----
// Angemeldete Spieler mit öffentlichem Profil melden sich an, solange die Seite offen ist.
// Wer nur zuschaut, ist unsichtbar. Namen kommen aus der Datenbank, nicht von den anderen Browsern.
function kontoOnlineKanal() {
  ko.on = ko.on || {ids: [], info: new Map(), auf: false, timer: null};
  if (!ko.on.ch && ko.client) ko.on.bereit = false;
  if (ko.on.ch || !ko.client) return ko.on.ch;
  const ch = ko.client.channel("babachu-online", {config: {presence: {key: ko.user?.id || "gast-" + kontoPid()}}});
  ch.on("presence", {event: "sync"}, () => { ko.on.ids = Object.keys(ch.presenceState()).filter(k => KONTO_UUID_RE.test(k)); ko.on.bereit = true; kontoOnlineAuffrischen(); });
  ch.subscribe(st => { if (st === "SUBSCRIBED") kontoOnlineTrack(); });
  return ko.on.ch = ch;
}
function kontoOnlineTrack() {
  const ch = ko.on?.ch; if (!ch) return;
  if (ko.user && ko.profil?.sichtbar) ch.track({seit: Date.now()}).catch(() => {}); else ch.untrack().catch(() => {});
}
async function kontoOnlineMelden() {
  if (!ko.user || !ko.profil) return;
  try { await kontoLaden(); kontoOnlineKanal(); kontoOnlineTrack(); } catch {}
}
function kontoOnlineAus() { if (ko.on?.ch) { try { ko.client.removeChannel(ko.on.ch); } catch {} ko.on.ch = null; ko.on.ids = []; ko.on.bereit = false; kontoHauptOnline(); } }
function kontoOnlineAuffrischen() {
  clearTimeout(ko.on.timer);
  ko.on.timer = setTimeout(async () => {
    const fehlen = ko.on.ids.filter(id => !ko.on.info.has(id)).slice(0, 200);
    if (fehlen.length) {
      try { const l = await kontoRpc("profile_zu_ids", {p_ids: fehlen}); for (const id of fehlen) ko.on.info.set(id, null); for (const x of l || []) ko.on.info.set(x.id, x); } catch {}
      setTimeout(() => { for (const id of fehlen) if (ko.on.info.get(id) === null) ko.on.info.delete(id); }, 60000);   // später nochmal nachsehen
    }
    kontoOnlineZeigen();
  }, 300);
}
const kontoOnlineLeute = () => (ko.on?.ids || []).map(id => ko.on.info.get(id)).filter(Boolean).sort((a, b) => b.ich - a.ich || a.name.localeCompare(b.name, "de"));
const kontoOnlineStart = () => kontoLaden().then(kontoOnlineKanal).then(kontoOnlineZeigen).catch(() => {});
// Kasten "Spieler online" auf der Startseite (rechts unter Freunde)
function kontoHauptOnline() {
  const box = document.getElementById("onlineBox"); if (!box || !kontoAktiv()) return;
  box.hidden = false;
  if (!box.querySelector("details")) {
    const offen = typeof fKlapp === "function" ? fKlapp("online", !!kontoId()) : !!kontoId();
    box.innerHTML = `<details class="seite-klapp"${offen ? " open" : ""}><summary><h2>🌍 Spieler online <small id="hpOnlineZahl"></small></h2></summary><div class="fb-inhalt" id="hpOnlineListe"></div></details>`;
    const d = box.querySelector("details");
    d.addEventListener("toggle", () => { if (typeof fKlappSetzen === "function") fKlappSetzen("online", d.open); if (d.open) kontoOnlineStart(); });
    if (offen) kontoOnlineStart();
  }
  const liste = document.getElementById("hpOnlineListe"), zahl = document.getElementById("hpOnlineZahl"), leute = kontoOnlineLeute();
  const me = typeof fStand === "function" ? fStand() : {liste: []};
  zahl.textContent = ko.on?.bereit ? leute.length + " online" : "";
  liste.innerHTML = !ko.on?.ch ? '<p class="fb-leer">Aufklappen, um zu sehen, wer gerade da ist.</p>' : !ko.on.bereit ? '<p class="fb-leer">Verbindet …</p>'
    : (leute.length ? `<ul class="fb-liste">${leute.slice(0, 30).map(t => `<li><button type="button" class="an" data-hp-profil="${esc(t.name)}"><span class="pb-mit-punkt">${pbHTML(pbPruefen(t.bild), 34, t.name)}<span class="f-punkt an"></span></span>
        <span class="fb-text"><b>${esc(t.name)}${t.ich ? " (du)" : ""}</b><small>${t.ich ? "das bist du" : me.liste.some(f => f.id === t.freundcode) ? "✓ Freund · Profil ansehen" : "Profil ansehen"}</small></span></button></li>`).join("")}</ul>${leute.length > 30 ? `<p class="fb-leer">… und ${leute.length - 30} weitere</p>` : ""}`
      : '<p class="fb-leer">Gerade ist niemand mit Account online.</p>')
    + (kontoId() ? "" : '<button type="button" class="fb-knopf" data-hp-konto>Mit Account hier erscheinen</button>');
  liste.querySelectorAll("[data-hp-profil]").forEach(b => b.addEventListener("click", () => kontoSpielerOeffnen(b.dataset.hpProfil)));
  liste.querySelector("[data-hp-konto]")?.addEventListener("click", () => gachaOeffnen("konto"));
}
function kontoOnlineZeigen() {
  kontoHauptOnline();
  const liste = document.getElementById("koOnlineListe"), zahl = document.getElementById("koOnlineZahl"); if (!liste) return;
  const me = typeof fStand === "function" ? fStand() : {liste: [], id: ""};
  const leute = kontoOnlineLeute();
  if (zahl) zahl.textContent = ko.on?.bereit ? String(leute.length) : "";
  if (!ko.on?.bereit) { liste.innerHTML = '<p class="info-text">Verbindet …</p>'; return; }
  liste.innerHTML = (leute.length ? leute.map(t => {
    const status = t.ich ? '<small>du</small>' : me.liste.some(f => f.id === t.freundcode) ? '<small>✓ Freund</small>'
      : t.freundcode && t.freundcode !== me.id ? `<button type="button" data-ks-add="${esc(t.freundcode)}" data-ks-name="${esc(t.name)}">Hinzufügen</button>` : "";
    return `<div class="f-zeile"><span class="pb-mit-punkt">${pbHTML(pbPruefen(t.bild), 30, t.name)}<span class="f-punkt an"></span></span><b>${esc(t.name)}</b><span class="f-knoepfe"><button type="button" class="grau" data-ks-profil="${esc(t.name)}">Profil</button>${status}</span></div>`;
  }).join("") : '<p class="info-text">Gerade ist niemand mit Account online.</p>')
    + `<p class="info-text">Hier siehst du alle angemeldeten Spieler mit öffentlichem Profil, die die Seite gerade offen haben.${ko.user ? (ko.profil?.sichtbar ? "" : " Dein Profil ist versteckt, darum siehst nur du dich nicht.") : " Mit Account erscheinst du hier auch."}</p>`;
  liste.querySelectorAll("[data-ks-profil]").forEach(b => b.addEventListener("click", () => kontoSpielerOeffnen(b.dataset.ksProfil)));
  liste.querySelectorAll("[data-ks-add]").forEach(b => b.addEventListener("click", () => {
    const msg = fHinzufuegen(b.dataset.ksAdd, b.dataset.ksName);
    if (msg) { b.replaceWith(Object.assign(document.createElement("small"), {textContent: msg})); return; }
    gFreundeZeigen();
  }));
}
function kontoOnlineEinbauen() {
  const el = document.getElementById("kontoOnline"); if (!el) return;
  if (!kontoAktiv()) { el.remove(); return; }
  ko.on = ko.on || {ids: [], info: new Map(), auf: false, timer: null};
  el.open = ko.on.auf;
  el.addEventListener("toggle", () => { ko.on.auf = el.open; if (el.open) kontoOnlineStart(); });
  if (el.open || ko.on.ch) kontoOnlineStart(); else kontoOnlineZeigen();
}

// ----- Einhängen -----
function kontoRoute() {
  const m = location.hash.match(/^#u\/(.{1,60})$/); if (!m || !kontoAktiv()) return;
  let n; try { n = decodeURIComponent(m[1]); } catch { return; }
  if (KONTO_NAME_RE.test(n)) kontoSpielerOeffnen(n);
}
if (kontoAktiv()) {
  addEventListener("hashchange", kontoRoute);
  ko.on = {ids: [], info: new Map(), auf: false, timer: null};
  kontoHauptOnline();
  kontoStart().then(kontoRoute);
  if (lsGet("kontoNeuGeladen", 0)) { lsSet("kontoNeuGeladen", 0); setTimeout(() => typeof fHinweis === "function" && fHinweis("☁️ Spielstand aus der Cloud geladen."), 800); }
} else document.querySelectorAll('[data-tab="konto"]').forEach(b => b.remove());
