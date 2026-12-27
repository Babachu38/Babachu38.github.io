// Spiele-Reihe auf der Startseite (Kartenduell, Schach, Song-Quiz) + Rangliste mit dir und deinen Freunden
// Die Werte der Freunde kommen über ihr Profil (freunde.js) und bleiben gespeichert, auch wenn sie offline sind.

// ----- Eigene Werte -----
function rlMeineDaten() {
  const du = typeof dSpeicher === "function" ? dSpeicher() : {}, sc = lsGet("schach", {}) || {};
  const song = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i); let id = null;
    if (k === "songRekord") id = "alle"; else if (k === "songRekordLeftovers") id = "leftovers"; else if (k?.startsWith("songRekord-")) id = k.slice(11);
    if (!id) continue;
    const w = +lsGet(k, 0); if (w > 0) song[id] = Math.max(song[id] || 0, w);
  }
  return {duell: {s: du.siege || 0, n: du.niederlagen || 0}, schach: {s: sc.siege || 0, r: sc.remis || 0, n: sc.niederlagen || 0}, song};
}
function rlPruefen(x) {   // Daten von Freunden
  const z = v => Math.max(0, Math.min(1e7, Math.floor(+v || 0)));
  const song = {};
  if (x?.song && typeof x.song === "object") for (const [k, v] of Object.entries(x.song).slice(0, 300)) if (/^[a-z0-9]{1,30}$/.test(k) && z(v)) song[k] = z(v);
  return {duell: {s: z(x?.duell?.s), n: z(x?.duell?.n)}, schach: {s: z(x?.schach?.s), r: z(x?.schach?.r), n: z(x?.schach?.n)}, song};
}

// ----- Namen und Bilder der Song-Quiz-Kategorien -----
const rl = {kat: null, tab: "duell", artist: "", suche: "", welt: false};
async function rlKategorien() {
  if (rl.kat) return rl.kat;
  const holen = u => fetch(u + "?t=" + Math.floor(Date.now() / 3.6e6)).then(r => r.ok ? r.json() : null).catch(() => null);
  let d = await holen("data/songquiz-index.json");
  if (!d) d = await holen("data/songquiz-kategorien.json");   // bis die Action einmal gelaufen ist
  const kat = {alle: {name: "Alle Songs", gruppe: "", bild: ""}, leftovers: {name: "Leftovers", gruppe: "Deutsch", bild: ""}};
  for (const k of d?.kategorien || []) kat[k.id] = {name: k.name, gruppe: k.gruppe || "", bild: k.bild || k.songs?.find(x => x.bild)?.bild || ""};
  return rl.kat = kat;
}

// ----- Alle Spieler: du + Freunde (mit zuletzt bekannten Werten) -----
function rlSpieler() {
  const me = typeof fStand === "function" ? fStand() : {liste: []};
  const ich = {ich: true, id: "", name: (lsGet("gachaName", "") || "Du").slice(0, 20), bild: me.bild || null, on: true, d: rlMeineDaten()};
  const freunde = me.liste.filter(f => f.profil?.spiele).map(f => ({id: f.id, name: f.name, bild: f.bild || null, on: typeof fOnline === "function" && fOnline(f.id), zuletzt: f.zuletzt, d: rlPruefen(f.profil.spiele)}));
  return [ich, ...freunde];
}
const RL_SPIELE = {
  duell: {name: "Kartenduell", s: "⚔", wert: x => x.d.duell.s * 1000 + Math.round(x.d.duell.s / Math.max(1, x.d.duell.s + x.d.duell.n) * 999),
    spalten: x => [["Siege", x.d.duell.s], ["Niederl.", x.d.duell.n], ["Quote", x.d.duell.s + x.d.duell.n ? Math.round(x.d.duell.s / (x.d.duell.s + x.d.duell.n) * 100) + " %" : "–"]], hat: x => x.d.duell.s + x.d.duell.n > 0},
  schach: {name: "Schach", s: "♞\uFE0E", wert: x => (x.d.schach.s * 2 + x.d.schach.r) * 1000 - x.d.schach.n,
    spalten: x => [["Siege", x.d.schach.s], ["Remis", x.d.schach.r], ["Niederl.", x.d.schach.n], ["Punkte", x.d.schach.s * 2 + x.d.schach.r]], hat: x => x.d.schach.s + x.d.schach.r + x.d.schach.n > 0},
  song: {name: "Song-Quiz", s: "♪", wert: x => x.d.song[rl.artist] || 0, spalten: x => [["Rekord", x.d.song[rl.artist] || 0]], hat: x => (x.d.song[rl.artist] || 0) > 0}
};
function rlPlatz(spiel) {   // eigener Platz
  const sp = RL_SPIELE[spiel], liste = rlSpieler().filter(sp.hat).sort((a, b) => sp.wert(b) - sp.wert(a));
  const i = liste.findIndex(x => x.ich);
  return i < 0 ? null : {platz: i + 1, von: liste.length};
}

// ----- Spiele-Reihe auf der Startseite -----
function rlReiheZeigen() {
  const el = document.getElementById("spieleReihe"); if (!el) return;
  const d = rlMeineDaten(), anzFreunde = typeof fStand === "function" ? fStand().liste.length : 0;
  const platzText = spiel => { if (!anzFreunde) return ""; const p = rlPlatz(spiel); return p && p.von > 1 ? `<span class="sr-platz">🏆 Platz ${p.platz} von ${p.von}</span>` : ""; };
  const songs = Object.entries(d.song).sort((a, b) => b[1] - a[1]);
  const bester = songs[0];
  const kat = rl.kat;
  const qD = d.duell.s + d.duell.n ? Math.round(d.duell.s / (d.duell.s + d.duell.n) * 100) : null;
  el.innerHTML = `
    <article class="sr-karte sr-duell"><div class="sr-kopf"><i>⚔</i><h3>Kartenduell</h3></div>
      <div class="sr-werte"><div><b>${d.duell.s}</b><small>Siege</small></div><div><b>${d.duell.n}</b><small>Niederlagen</small></div><div><b>${qD == null ? "–" : qD + " %"}</b><small>Quote</small></div></div>
      ${platzText("duell")}<div class="sr-knoepfe"><button type="button" class="sr-los" data-sr-spiel="duell">Spielen</button><button type="button" data-sr-rang="duell">Rangliste</button></div></article>
    <article class="sr-karte sr-schach"><div class="sr-kopf"><i>♞&#xFE0E;</i><h3>Schach</h3></div>
      <div class="sr-werte"><div><b>${d.schach.s}</b><small>Siege</small></div><div><b>${d.schach.r}</b><small>Remis</small></div><div><b>${d.schach.n}</b><small>Niederlagen</small></div></div>
      ${platzText("schach")}<div class="sr-knoepfe"><button type="button" class="sr-los" data-sr-spiel="schach">Spielen</button><button type="button" data-sr-rang="schach">Rangliste</button></div></article>
    <article class="sr-karte sr-song"><div class="sr-kopf"><i>♪</i><h3>Song-Quiz</h3></div>
      <div class="sr-werte"><div><b>${bester ? bester[1] : 0}</b><small>${bester ? "Rekord · " + esc(kat?.[bester[0]]?.name || (bester[0] === "alle" ? "Alle Songs" : bester[0])) : "Bester Rekord"}</small></div><div><b>${songs.length}</b><small>Artists gespielt</small></div></div>
      <div class="sr-knoepfe"><button type="button" class="sr-los" data-sr-spiel="song">Spielen</button><button type="button" data-sr-rang="song">Rangliste</button></div></article>
    ${volvoKarte()}${angelKarte()}${konsolenKarte()}`;
  if (!rl.kat && songs.length) rlKategorien().then(rlReiheZeigen);
}
// Volvo-Taxi (eigene Seite) und Angeln: Werte direkt aus dem Spielstand im Browser
function volvoKarte() {
  const rek = +lsGet("vrRekord", 0) || 0, pk = Object.keys(lsGet("parkourDaten", {})?.level || {}).length, k = lsGet("kampfDaten", {}) || {};
  const br = +k.bossrushBest > 0 ? `${Math.floor(k.bossrushBest / 60)}:${String(Math.floor(k.bossrushBest % 60)).padStart(2, "0")}` : "–";
  return `<article class="sr-karte sr-volvo"><div class="sr-kopf"><i>🚕</i><h3>Volvo-Taxi</h3><small class="sr-unter">Crazy Taxi durch Tübingen</small></div>
      <div class="sr-werte"><div><b>${rek.toLocaleString("de-DE")} €</b><small>Rekord (Arcade)</small></div><div><b>${pk}/34</b><small>Parkour-Level</small></div><div><b>${+k.siege || 0}</b><small>Kämpfe gewonnen</small></div><div><b>${br}</b><small>Bossrush</small></div></div>
      <div class="sr-chips"><button type="button" data-volvo="lang">⏱ 3-Minuten-Fahrt</button><button type="button" data-volvo="kampf">🥊 Straßenkampf</button><button type="button" data-volvo="bossrush">👑 Bossrush</button><button type="button" data-volvo="parkour">🏁 Parkour</button><button type="button" data-volvo="frei">🗺 Freie Fahrt</button></div>
      <div class="sr-knoepfe"><button type="button" class="sr-los" data-volvo>Spielen</button></div></article>`;
}
// Retro-Konsole (eigene Seite konsole.html); die Werte legt sie selbst ab
function konsolenKarte() {
  const k = lsGet("kontoKonsole", null) || {}, m = Math.round((+k.dauer || 0) / 60), zeit = m >= 60 ? `${Math.floor(m / 60)} Std. ${m % 60} Min.` : `${m} Min.`;
  return `<article class="sr-karte sr-konsole"><div class="sr-kopf"><i>🕹</i><h3>Retro-Konsole</h3><small class="sr-unter">NES und SNES mit Zurückspulen</small></div>
      <div class="sr-werte"><div><b>${+k.spiele || 2}</b><small>Spiele im Regal</small></div><div><b>${zeit}</b><small>gespielt</small></div>${k.zuletzt ? `<div class="sr-breit"><b>${esc(k.zuletzt)}</b><small>zuletzt</small></div>` : ""}</div>
      <div class="sr-knoepfe"><button type="button" class="sr-los" data-konsole>Einschalten</button></div></article>`;
}
function angelKarte() {
  const a = lsGet("angeln", {}) || {}, arten = Object.keys(a.gefangen || {}).length, eimer = Object.values(a.eimer || {}).reduce((x, y) => x + (+y || 0), 0);
  return `<article class="sr-karte sr-angeln"><div class="sr-kopf"><i>🎣</i><h3>Angeln</h3><small class="sr-unter">Fische für die Katze</small></div>
      <div class="sr-werte"><div><b>${+a.gesamt || 0}</b><small>Fische gefangen</small></div><div><b>${arten}</b><small>Arten im Fischbuch</small></div><div><b>${eimer}</b><small>im Eimer</small></div><div><b>${+a.koeder || 0}</b><small>Köder</small></div></div>
      <div class="sr-knoepfe"><button type="button" class="sr-los" data-kspiel="angeln">Angeln</button><button type="button" data-kspiel="angeln" data-an-start="buch">📖 Fischbuch</button><button type="button" data-kspiel="angeln" data-an-start="eimer">🪣 Eimer</button></div></article>`;
}
document.addEventListener("click", e => { if (e.target.closest("[data-schliessen]")) setTimeout(rlReiheZeigen, 400); });   // nach dem Angeln usw. die Werte auffrischen
document.addEventListener("click", e => {
  const s = e.target.closest("[data-sr-spiel]"), r = e.target.closest("[data-sr-rang]");
  if (s) {
    if (s.dataset.srSpiel === "duell") duellOeffnen();
    else if (s.dataset.srSpiel === "schach") schachOeffnen();
    else document.querySelector('#menu [data-raetsel="songFenster"]')?.click();
  }
  if (r) rlOeffnen(r.dataset.srRang);
});

// ----- Rangliste -----
const rlEl = {fenster: document.getElementById("rangFenster"), inhalt: document.getElementById("rangInhalt")};
async function rlOeffnen(tab = rl.tab) {
  try { menuZu(); } catch {}
  rl.tab = tab;
  rlEl.fenster.classList.add("offen"); document.body.style.overflow = "hidden";
  rlEl.inhalt.innerHTML = '<p class="info" style="text-align:center">Lädt …</p>';
  // Profile der Freunde, die gerade online sind, frisch holen
  if (typeof fStand === "function") for (const f of fStand().liste) if (fOnline(f.id)) fSenden(f.id, {t: "profil?"});
  await Promise.all([rlKategorien(), typeof gLaden === "function" ? gLaden().catch(() => {}) : null]);
  rlZeigen();
  setTimeout(() => { if (rlEl.fenster.classList.contains("offen")) rlZeigen(); }, 1500);   // frische Profile einarbeiten
}
function rlSchliessen() { rlEl.fenster.classList.remove("offen"); document.body.style.overflow = ""; }
rlEl.fenster.querySelector("[data-schliessen]").addEventListener("click", rlSchliessen);
document.addEventListener("keydown", e => { if (e.key === "Escape" && rlEl.fenster.classList.contains("offen")) rlSchliessen(); });

function rlZeigen() {
  const tab = rl.tab, sp = RL_SPIELE[tab], spieler = rlSpieler(), anzFreunde = spieler.length - 1;
  const welt = typeof kontoAktiv === "function" && kontoAktiv();
  let artistWahl = "";
  if (tab === "song") {
    // Artists, in denen mindestens einer einen Rekord hat (die meisten Mitspieler zuerst) + Suche
    const zahl = {};
    for (const x of spieler) for (const id of Object.keys(x.d.song)) zahl[id] = (zahl[id] || 0) + 1;
    const weltweit = rl.welt && typeof kontoAktiv === "function" && kontoAktiv();   // weltweit: jeder Artist wählbar
    if (!zahl[rl.artist] && !(weltweit && rl.kat[rl.artist]) && Object.keys(zahl).length) rl.artist = Object.keys(zahl).sort((a, b) => zahl[b] - zahl[a])[0];
    if (weltweit && !rl.kat[rl.artist]) rl.artist = "alle";
    const q = rl.suche.toLowerCase();
    const ids = Object.keys(rl.kat).filter(id => q ? rl.kat[id].name.toLowerCase().includes(q) : zahl[id] || (weltweit && (id === "alle" || id === rl.artist)))
      .sort((a, b) => (zahl[b] || 0) - (zahl[a] || 0) || rl.kat[a].name.localeCompare(rl.kat[b].name)).slice(0, 60);
    artistWahl = `<div class="rl-artists"><input type="search" id="rlSuche" class="song-suche" placeholder="🔍 Artist suchen …" value="${esc(rl.suche)}" aria-label="Artist suchen" autocomplete="off">
      <div class="rl-artist-liste">${ids.map(id => { const k = rl.kat[id];
        return `<button type="button" class="rl-artist${id === rl.artist ? " an" : ""}" data-artist="${esc(id)}">${k.bild ? `<img src="${esc(k.bild)}" alt="" loading="lazy">` : `<i>${id === "alle" ? "♪" : esc(k.name.charAt(0))}</i>`}<span>${esc(k.name)}</span>${zahl[id] ? `<small>${zahl[id]}</small>` : ""}</button>`; }).join("") || '<p class="info-text">Noch keine Song-Quiz-Rekorde – spiel eine Runde!</p>'}</div></div>`;
  }
  const liste = spieler.filter(sp.hat).sort((a, b) => sp.wert(b) - sp.wert(a));
  const ohne = spieler.filter(x => !sp.hat(x));
  const medaille = i => ["🥇", "🥈", "🥉"][i] || i + 1;
  const zeile = (x, i) => `<button type="button" class="rl-zeile${x.ich ? " ich" : ""}" data-rl-profil="${x.ich ? "" : esc(x.id)}">
    <span class="rl-platz">${i == null ? "–" : medaille(i)}</span><span class="pb-mit-punkt">${typeof pbHTML === "function" ? pbHTML(typeof pbPruefen === "function" ? pbPruefen(x.bild) : null, 36, x.name) : ""}${x.ich ? "" : `<span class="f-punkt${x.on ? " an" : ""}"></span>`}</span>
    <span class="rl-name"><b>${esc(x.name)}${x.ich ? " (du)" : ""}</b><small>${x.ich ? "Profil ansehen" : x.on ? "online" : x.zuletzt ? "Stand " + new Date(x.zuletzt).toLocaleDateString("de-DE") : ""}</small></span>
    ${sp.spalten(x).map(([n, w]) => `<span class="rl-wert"><b>${w}</b><small>${n}</small></span>`).join("")}</button>`;
  rlEl.inhalt.innerHTML = `<div class="rl">
    <div class="rl-tabs" role="tablist">${Object.entries(RL_SPIELE).map(([k, s]) => `<button type="button" role="tab" aria-selected="${k === tab}" data-rl-tab="${k}">${s.s} ${s.name}</button>`).join("")}</div>
    ${artistWahl}
    ${tab === "song" && rl.kat[rl.artist] ? `<h3 class="rl-titel">${esc(rl.kat[rl.artist].name)}</h3>` : ""}
    ${welt ? `<div class="rl-tabs rl-unter" role="tablist"><button type="button" role="tab" aria-selected="${!rl.welt}" data-rl-welt="0">👥 Freunde</button><button type="button" role="tab" aria-selected="${rl.welt}" data-rl-welt="1">🌍 Weltweit${tab === "song" ? "" : " (Elo)"}</button></div>` : ""}
    ${welt && rl.welt ? '<div class="rl-liste" id="rlWelt"></div>' : `<div class="rl-liste">${liste.map(zeile).join("") || '<p class="info-text">Hier hat noch niemand gespielt.</p>'}
      ${ohne.length ? `<details class="rl-ohne"><summary>${ohne.length} ${ohne.length === 1 ? "Spieler" : "Spieler"} ohne Wertung</summary>${ohne.map(x => zeile(x, null)).join("")}</details>` : ""}</div>
    <p class="info-text">${anzFreunde ? "Die Rangliste zeigt dich und deine Freunde. Werte von Freunden, die gerade offline sind, sind vom letzten Mal, als ihr gleichzeitig online wart. Tipp auf jemanden, um sein Profil zu sehen." : "Noch keine Freunde in der Liste – füge Freunde hinzu, um dich mit ihnen zu messen!"}</p>
    ${anzFreunde ? "" : `<div class="g-knoepfe" style="justify-content:center"><button type="button" id="rlFreunde">Freunde hinzufügen</button></div>`}`}
  </div>`;
  if (welt && rl.welt) kontoWeltZeigen(tab, document.getElementById("rlWelt"), rl.artist);
  rlEl.inhalt.querySelectorAll("[data-rl-welt]").forEach(b => b.addEventListener("click", () => { rl.welt = b.dataset.rlWelt === "1"; rlZeigen(); }));
  rlEl.inhalt.querySelectorAll("[data-rl-tab]").forEach(b => b.addEventListener("click", () => { rl.tab = b.dataset.rlTab; rlZeigen(); }));
  rlEl.inhalt.querySelectorAll("[data-artist]").forEach(b => b.addEventListener("click", () => { rl.artist = b.dataset.artist; rlZeigen(); }));
  const su = document.getElementById("rlSuche");
  su?.addEventListener("input", () => { rl.suche = su.value; const pos = su.selectionStart; rlZeigen(); const n = document.getElementById("rlSuche"); n.focus(); n.setSelectionRange(pos, pos); });
  document.getElementById("rlFreunde")?.addEventListener("click", () => { rlSchliessen(); gachaOeffnen("freunde"); });
  rlEl.inhalt.querySelectorAll("[data-rl-profil]").forEach(b => b.addEventListener("click", async () => {
    const id = b.dataset.rlProfil;
    rlSchliessen();
    if (!id) { gachaOeffnen("profil"); return; }
    await gachaOeffnen("freunde");
    fn.ansicht = id; fSenden(id, {t: "profil?"}); gFreundeZeigen();
  }));
}

// ----- Eigene Werte an Freunde schicken, wenn sie sich ändern -----
let rlZuletztGesendet = "";
setInterval(() => {
  rlReiheZeigen();
  if (typeof fn === "undefined" || typeof fMeinProfil !== "function") return;
  const jetzt = JSON.stringify([rlMeineDaten(), typeof erfolgeFrei === "function" ? erfolgeFrei() : []]);
  if (jetzt === rlZuletztGesendet || !Object.keys(fn.conns).length) return;
  rlZuletztGesendet = jetzt;
  const p = fMeinProfil(); for (const id of Object.keys(fn.conns)) fSenden(id, {t: "profil", profil: p});
}, 15000);
addEventListener("storage", e => { if (["duell", "schach", "angeln", "vrRekord", "parkourDaten", "kampfDaten"].includes(e.key) || e.key?.startsWith("songRekord")) rlReiheZeigen(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) rlReiheZeigen(); });
for (const id of ["duellFenster", "schachFenster", "songFenster"]) {   // nach dem Spielen gleich aktualisieren
  const f = document.getElementById(id);
  if (f) new MutationObserver(() => { if (!f.classList.contains("offen")) rlReiheZeigen(); }).observe(f, {attributes: true, attributeFilter: ["class"]});
}
rlReiheZeigen();
