// ===== Song-Quiz live gegen Freunde =====
// Der Host wählt die Kategorie und schickt allen dieselben Fragen. Beide hören denselben Song,
// jeder antwortet selbst – nach jeder Runde werden die Punkte verglichen.
const SL_PEER = "babachu38-song-", SL_PAUSE = 3800;
const sl = {peer: null, conn: null, rolle: null, code: "", laeuft: false, fragen: [], i: -1, punkte: [0, 0], antw: {}, namen: ["", ""], kat: "", katName: "", nochmal: [false, false], zuletzt: 0};
const slIch = () => sl.rolle === "host" ? 0 : 1;
const slName = () => (lsGet("gachaName", "") || "").slice(0, 20) || (sl.rolle === "host" ? "Host" : "Gast");

function songFensterAuf() {
  const f = document.getElementById("songFenster");
  f.classList.add("offen"); document.body.style.overflow = "hidden"; try { menuZu(); } catch {}
}
function slTrennen() {
  sl.laeuft = false; clearInterval(sl.timer); clearTimeout(sl.weiterTimer);
  try { sl.conn?.close(); } catch {} try { sl.peer?.destroy(); } catch {}
  sl.conn = null; sl.peer = null;
}
// ----- Lobby -----
function slLobbyZeigen(nachricht) {
  slTrennen(); songStopp();
  const id = song.wahl, name = id === "alle" ? "Alle Songs" : song.namen?.[id] || id;
  songBox.innerHTML = `<div class="sl-lobby">
    ${nachricht ? `<div class="dl-meldung">${nachricht}</div>` : ""}
    <section class="dl-box"><h3>👥 Song-Quiz live</h3>
      <p class="dl-klein">Ihr hört beide dieselben ${SONG_RUNDEN} Songs gleichzeitig. Wer schneller richtig liegt, bekommt mehr Punkte.</p>
      <div class="dl-knoepfe"><button type="button" class="dl-knopf" id="slHost"${songAuswahl(id).length < 4 ? " disabled" : ""}>Raum erstellen: ${esc(name)}</button></div>
      <div class="dl-zeile"><input id="slCode" maxlength="6" placeholder="CODE" autocomplete="off" aria-label="Raumcode"><button type="button" class="dl-knopf" id="slBeitreten">Beitreten</button></div>
      <p class="dl-klein">Oder fordere Freunde direkt aus deiner Freundesliste heraus.</p>
      <div class="dl-knoepfe"><button type="button" class="dl-knopf grau" id="slZurueck">Zurück zur Auswahl</button></div></section></div>`;
  document.getElementById("slHost").addEventListener("click", () => slHosten());
  const code = document.getElementById("slCode");
  code.addEventListener("input", () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); });
  code.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); document.getElementById("slBeitreten").click(); } });
  document.getElementById("slBeitreten").addEventListener("click", () => code.value.length >= 4 ? slBeitreten(code.value) : code.focus());
  document.getElementById("slZurueck").addEventListener("click", songStart);
}
function slWarte(html) {
  songBox.innerHTML = `<div class="sl-lobby"><section class="dl-box dl-warte">${html}<div class="dl-knoepfe"><button type="button" class="dl-knopf grau" id="slAbbruch">Abbrechen</button></div></section></div>`;
  document.getElementById("slAbbruch").addEventListener("click", () => { slTrennen(); songStart(); });
}
async function slHosten(beiOffen) {
  slWarte("<p>Verbinde …</p>");
  try { await dPeerLaden(); } catch { slLobbyZeigen("Live-Spiele konnten nicht geladen werden. Prüf deine Internetverbindung."); return; }
  slTrennen();
  const code = dCodeNeu(), peer = new Peer(SL_PEER + code);
  Object.assign(sl, {peer, rolle: "host", code, kat: song.wahl, katName: song.wahl === "alle" ? "Alle Songs" : song.namen[song.wahl]});
  peer.on("open", () => {
    slWarte(`<h3>Raum erstellt</h3><p>${esc(sl.katName)} · Schick diesen Code deinem Gegner:</p><div class="dl-code">${code}</div>
      <div class="dl-knoepfe"><button type="button" class="dl-knopf" id="slKopie">Code kopieren</button></div><p class="dl-klein">Warte auf Gegner …</p>`);
    document.getElementById("slKopie")?.addEventListener("click", () => navigator.clipboard?.writeText(code));
    beiOffen?.(code, sl.katName);
  });
  peer.on("error", e => { if (sl.peer !== peer) return; if (e.type === "unavailable-id") slHosten(beiOffen); else if (!sl.laeuft) slLobbyZeigen("Verbindungsfehler: " + esc(e.type || e.message)); });
  peer.on("connection", conn => {
    if (sl.conn) { conn.on("open", () => { conn.send({t: "voll"}); setTimeout(() => conn.close(), 500); }); return; }
    sl.conn = conn; slVerbindung(conn);
  });
}
async function slBeitreten(code) {
  slWarte("<p>Verbinde …</p>");
  try { await dPeerLaden(); } catch { slLobbyZeigen("Live-Spiele konnten nicht geladen werden. Prüf deine Internetverbindung."); return; }
  slTrennen();
  const peer = new Peer(); Object.assign(sl, {peer, rolle: "gast", code});
  peer.on("open", () => { const conn = peer.connect(SL_PEER + code, {reliable: true}); sl.conn = conn; slVerbindung(conn); slWarte(`<p>Verbinde mit Raum <b>${esc(code)}</b> …</p>`); });
  peer.on("error", e => { if (sl.peer !== peer || sl.laeuft) return; slLobbyZeigen(e.type === "peer-unavailable" ? `Raum „${esc(code)}“ gibt es nicht (mehr). Code richtig?` : "Verbindungsfehler: " + esc(e.type || e.message)); });
}
// ----- Fragen bauen (Host) und prüfen (Gast) -----
const slSong = s => ({titel: String(s.titel || ""), kuenstler: String(s.kuenstler || ""), vorschau: (s.vorschau || []).slice(0, 3), bild: s.bild || "", spotify: s.spotify || ""});
function slFragenBauen(id) {
  const liste = songAuswahl(id), frei = mischen(liste), fragen = [], gesehen = new Set();
  for (const ziel of frei) {
    if (fragen.length >= SONG_RUNDEN) break;
    const key = ziel.titel + ziel.kuenstler; if (gesehen.has(key) || !ziel.vorschau?.length) continue; gesehen.add(key);
    const andere = mischen(liste.filter(s => s !== ziel && s.titel !== ziel.titel)).slice(0, 3);
    if (andere.length < 3) continue;
    const o = mischen([ziel, ...andere]);
    fragen.push({o: o.map(slSong), z: o.indexOf(ziel)});
  }
  return fragen;
}
const slUrl = u => typeof u === "string" && /^https:\/\//.test(u) && u.length < 600 ? u : "";
function slFragenPruefen(f) {
  if (!Array.isArray(f)) return [];
  return f.slice(0, SONG_RUNDEN).map(x => ({z: Math.max(0, Math.min(3, Math.floor(+x?.z || 0))), o: (Array.isArray(x?.o) ? x.o : []).slice(0, 4).map(s => ({
    titel: String(s?.titel || "").slice(0, 120), kuenstler: String(s?.kuenstler || "").slice(0, 120),
    vorschau: (Array.isArray(s?.vorschau) ? s.vorschau : []).map(slUrl).filter(Boolean).slice(0, 3), bild: slUrl(s?.bild), spotify: /^[A-Za-z0-9]{10,30}$/.test(s?.spotify || "") ? s.spotify : ""}))}))
    .filter(x => x.o.length === 4);
}
// ----- Verbindung -----
function slVerbindung(conn) {
  conn.on("open", () => {
    sl.zuletzt = Date.now();
    if (sl.rolle === "gast") conn.send({t: "hallo", name: slName()});
  });
  conn.on("data", d => {
    if (!d || typeof d !== "object" || conn !== sl.conn) return;
    sl.zuletzt = Date.now();
    if (d.t === "ping") return;
    if (sl.rolle === "host") {
      if (d.t === "hallo" && !sl.laeuft) { sl.namen = [slName(), String(d.name || "Gast").slice(0, 20)]; slSpielStarten(); }
      else if (d.t === "antwort" && sl.laeuft) slAntwortErhalten(1, d);
      else if (d.t === "nochmal") { sl.nochmal[1] = true; slNochmalPruefen(); }
    } else {
      if (d.t === "voll") slLobbyZeigen("Der Raum ist schon voll.");
      else if (d.t === "start") {
        sl.fragen = slFragenPruefen(d.fragen); if (!sl.fragen.length) return;
        Object.assign(sl, {laeuft: true, i: -1, punkte: [0, 0], antw: {}, namen: [String(d.namen?.[0] || "Host").slice(0, 20), slName()], kat: String(d.kat || "").slice(0, 80), katName: String(d.katName || "").slice(0, 80), mitKuenstler: !!d.mitKuenstler, nochmal: [false, false]});
        slWarte(`<h3>${esc(sl.katName)}</h3><p>Gleich geht's los gegen <b>${esc(sl.namen[0])}</b> …</p>`);
      }
      else if (d.t === "los" && sl.laeuft) slFrageZeigen(Math.floor(+d.i));
      else if (d.t === "antwort-da" && sl.laeuft) slGegnerFertig();
      else if (d.t === "ergebnis" && sl.laeuft) slErgebnis(Math.floor(+d.i), d.p, d.w);
    }
  });
  const weg = () => {
    if (conn !== sl.conn) return;
    const lief = sl.laeuft && sl.i < sl.fragen.length; sl.conn = null;
    const b = document.getElementById("slNochmal"); if (b && !lief) { b.disabled = true; b.textContent = "Gegner ist weg"; }
    if (lief || !sl.fragen.length) { const wer = sl.namen[1 - slIch()] || "deinem Gegner"; slTrennen(); songStopp(); slLobbyZeigen(sl.fragen.length ? `Die Verbindung zu ${esc(wer)} ist abgebrochen.` : "Die Verbindung ist abgebrochen."); }
  };
  conn.on("close", weg); conn.on("error", weg);
}
setInterval(() => {
  if (!sl.conn) return;
  if (sl.conn.open) try { sl.conn.send({t: "ping"}); } catch {}
  if (sl.zuletzt && Date.now() - sl.zuletzt > 20000) { const c = sl.conn; try { c.close(); } catch {} c.emit?.("close"); if (sl.conn === c) { sl.conn = null; slTrennen(); slLobbyZeigen("Die Verbindung ist abgebrochen."); } }
}, 4000);
function slSpielStarten() {
  sl.fragen = slFragenBauen(sl.kat);
  if (sl.fragen.length < 3) { sl.conn?.send({t: "voll"}); slLobbyZeigen("In dieser Auswahl sind zu wenige Songs."); return; }
  Object.assign(sl, {laeuft: true, i: -1, punkte: [0, 0], antw: {}, nochmal: [false, false], mitKuenstler: sl.kat === "alle" || !!song.mitKuenstler?.[sl.kat]});
  sl.conn.send({t: "start", fragen: sl.fragen, namen: sl.namen, kat: sl.kat, katName: sl.katName, mitKuenstler: sl.mitKuenstler});
  slWarte(`<h3>${esc(sl.katName)}</h3><p>Gleich geht's los gegen <b>${esc(sl.namen[1])}</b> …</p>`);
  sl.weiterTimer = setTimeout(() => slNaechste(0), 1500);
}
function slNaechste(i) {   // nur Host
  if (!sl.laeuft) return;
  if (i >= sl.fragen.length) return;
  sl.conn?.open && sl.conn.send({t: "los", i});
  slFrageZeigen(i);
}
// ----- Runde -----
function slKopf() {
  const ich = slIch();
  return `<div class="r-kopf sl-kopf"><span>${esc(sl.katName)} · Runde <b>${Math.min(sl.i + 1, sl.fragen.length)}/${sl.fragen.length}</b></span>
    <span class="sl-stand"><b>${esc(sl.namen[ich])}</b> ${sl.punkte[ich]} : ${sl.punkte[1 - ich]} <b>${esc(sl.namen[1 - ich])}</b></span></div>`;
}
function slFrageZeigen(i) {
  const f = sl.fragen[i]; if (!f || i <= sl.i) return;
  sl.i = i; sl.fertig = false; sl.gegnerFertig = false; sl.quelle = 0; sl.start = 0; clearInterval(sl.timer); clearTimeout(sl.startNot);
  songStopp(); try { pl.audio.pause(); } catch {}
  songBox.innerHTML = `${slKopf()}
    <div class="song-buehne"><div class="song-platte dreht" id="songPlatte"></div><div class="song-zeit"><span id="songZeit"></span></div></div>
    <div class="song-antworten sl-antworten">${f.o.map((s, j) => `<button type="button" data-sl="${j}">${esc(s.titel)}${sl.mitKuenstler ? `<small>${esc(s.kuenstler)}</small>` : ""}</button>`).join("")}</div>
    <div class="song-info" id="songInfo" role="status">Hör genau hin … <span class="sl-gegner" id="slGegner"></span></div>`;
  songAudio.volume = typeof songLautWert === "function" ? songLautWert() : Math.min(1, Math.max(.05, +lsGet("lautstaerke", .5) || .5));
  const z = f.o[f.z];
  if (z.vorschau[0]) { songAudio.src = z.vorschau[0]; songAudio.play().catch(() => slUhrStarten()); }
  sl.startNot = setTimeout(slUhrStarten, 3000);   // lädt die Hörprobe nicht, läuft die Zeit trotzdem
}
function slUhrStarten() {
  if (sl.start || sl.fertig || !sl.laeuft) return;
  sl.start = performance.now();
  sl.timer = setInterval(() => {
    const rest = Math.max(0, 1 - (performance.now() - sl.start) / 1000 / SONG_ZEIT);
    const z = document.getElementById("songZeit"); if (z) z.style.transform = `scaleX(${rest})`;
    if (rest <= 0) slAntworten(-1);
  }, 100);
}
songAudio.addEventListener("playing", () => { if (sl.laeuft && !sl.fertig) slUhrStarten(); });
songAudio.addEventListener("error", () => {
  if (!sl.laeuft || sl.fertig) return;
  const z = sl.fragen[sl.i]?.o[sl.fragen[sl.i].z]; if (!z) return;
  sl.quelle++;
  if (z.vorschau[sl.quelle]) { songAudio.src = z.vorschau[sl.quelle]; songAudio.play().catch(() => {}); }
  else { const info = document.getElementById("songInfo"); if (info) info.firstChild.textContent = "Die Hörprobe lädt nicht – rate einfach! "; slUhrStarten(); }
});
function slAntworten(j) {
  if (sl.fertig || !sl.laeuft) return;
  if (!sl.start) slUhrStarten();
  sl.fertig = true; clearInterval(sl.timer);
  const f = sl.fragen[sl.i], rest = Math.max(0, 1 - (performance.now() - sl.start) / 1000 / SONG_ZEIT);
  const plus = j >= 0 && j === f.z ? Math.round(100 + 900 * rest) : 0;
  songBox.querySelectorAll(".sl-antworten button").forEach((b, k) => { b.disabled = true; if (k === j) b.classList.add("gewaehlt"); });
  const info = document.getElementById("songInfo");
  if (info) info.innerHTML = `${j < 0 ? "Zeit um!" : "Antwort abgegeben."} Warte auf ${esc(sl.namen[1 - slIch()])} … <span class="sl-gegner" id="slGegner">${sl.gegnerFertig ? "✓ hat geantwortet" : ""}</span>`;
  if (sl.rolle === "host") slAntwortErhalten(0, {i: sl.i, p: plus, w: j});
  else sl.conn?.open && sl.conn.send({t: "antwort", i: sl.i, p: plus, w: j});
}
songBox.addEventListener("click", e => { const b = e.target.closest(".sl-antworten button[data-sl]"); if (b) slAntworten(+b.dataset.sl); });
document.addEventListener("keydown", e => {
  if (!sl.laeuft || sl.fertig || !document.getElementById("songFenster").classList.contains("offen")) return;
  if (["1", "2", "3", "4"].includes(e.key)) slAntworten(+e.key - 1);
});
function slGegnerFertig() { sl.gegnerFertig = true; const g = document.getElementById("slGegner"); if (g) g.textContent = "✓ hat geantwortet"; }
function slAntwortErhalten(wer, d) {   // nur Host
  const i = Math.floor(+d.i); if (i !== sl.i) return;
  const x = sl.antw[i] ??= {};
  if (x[wer]) return;
  const f = sl.fragen[i], w = Math.max(-1, Math.min(3, Math.floor(+d.w)));
  x[wer] = {p: w === f.z ? Math.max(0, Math.min(1000, Math.floor(+d.p || 0))) : 0, w};   // Punkte nur für die richtige Antwort
  if (wer === 1) slGegnerFertig(); else sl.conn?.open && sl.conn.send({t: "antwort-da"});
  if (x[0] && x[1]) {
    const p = [x[0].p, x[1].p], ws = [x[0].w, x[1].w];
    sl.conn?.open && sl.conn.send({t: "ergebnis", i, p, w: ws});
    slErgebnis(i, p, ws);
  }
}
function slErgebnis(i, p, w) {
  const f = sl.fragen[i]; if (!f || !Array.isArray(p) || i !== sl.i) return;
  clearInterval(sl.timer); clearTimeout(sl.startNot); sl.fertig = true;
  p = p.map(x => Math.max(0, Math.min(1000, Math.floor(+x || 0)))); w = (Array.isArray(w) ? w : [-1, -1]).map(x => Math.floor(+x));
  sl.punkte[0] += p[0]; sl.punkte[1] += p[1];
  if (i === 0) sl.richtig = 0; if (p[slIch()] > 0) sl.richtig = (sl.richtig || 0) + 1;
  const ich = slIch(), z = f.o[f.z];
  songBox.querySelector(".sl-kopf").outerHTML = slKopf();
  songBox.querySelectorAll(".sl-antworten button").forEach((b, k) => {
    b.disabled = true; if (k === f.z) b.classList.add("richtig"); else if (k === w[ich]) b.classList.add("falsch");
    if (k === w[1 - ich]) b.insertAdjacentHTML("beforeend", `<em class="sl-wahl">${esc(sl.namen[1 - ich])}</em>`);
  });
  const pl0 = document.getElementById("songPlatte"); if (pl0) pl0.innerHTML = z.bild ? `<img src="${esc(z.bild)}" alt="">` : "";
  const t = (wer, n) => `<b>${esc(sl.namen[wer])}</b> ${n ? `+${n}` : "0"}`;
  document.getElementById("songInfo").innerHTML = `${t(ich, p[ich])} · ${t(1 - ich, p[1 - ich])}
    ${z.spotify ? ` · <a href="https://open.spotify.com/track/${esc(z.spotify)}" target="_blank" rel="noopener">Auf Spotify ↗</a>` : ""}`;
  const letzte = i + 1 >= sl.fragen.length;
  if (letzte) sl.weiterTimer = setTimeout(slEnde, SL_PAUSE);
  else if (sl.rolle === "host") sl.weiterTimer = setTimeout(() => slNaechste(i + 1), SL_PAUSE);
}
function slEnde() {
  songStopp();
  const ich = slIch(), meine = sl.punkte[ich], seine = sl.punkte[1 - ich], sieg = meine > seine, remis = meine === seine;
  sl.i = sl.fragen.length; sl.laeuft = false;
  const key = sl.kat === "alle" ? "songRekord" : sl.kat === "leftovers" ? "songRekordLeftovers" : "songRekord-" + sl.kat;
  const rekord = sl.kat && meine > lsGet(key, 0);
  if (rekord) lsSet(key, meine);
  const st = lsGet("songLive", {s: 0, n: 0, r: 0}); if (sieg) st.s++; else if (remis) st.r++; else st.n++; lsSet("songLive", st);
  if (typeof aufgabeMelden === "function") { aufgabeMelden("song", 1, {live: true, liveSieg: sieg, perfekt: sl.fragen.length >= SONG_RUNDEN && sl.richtig >= sl.fragen.length}); aufgabeMelden("songPunkte", meine); }
  songBox.innerHTML = `<div class="match-ergebnis sl-ende"><div class="sl-titel ${sieg ? "sieg" : remis ? "" : "verloren"}">${sieg ? "Du gewinnst! 🎉" : remis ? "Unentschieden!" : `${esc(sl.namen[1 - ich])} gewinnt`}</div>
    <div class="sl-endstand"><div><b>${meine}</b><small>${esc(sl.namen[ich])}</small></div><span>:</span><div><b>${seine}</b><small>${esc(sl.namen[1 - ich])}</small></div></div>
    <p>${esc(sl.katName)}${rekord ? " · neuer Rekord! 🎉" : ""} · Live-Bilanz: ${st.s} Siege · ${st.r} Unentschieden · ${st.n} Niederlagen</p>
    <div class="r-knoepfe"><button type="button" class="rad-drehen" id="slNochmal"${sl.conn ? "" : " disabled"}>Revanche</button><button type="button" class="match-knopf" id="slAuswahl">Zur Auswahl</button></div></div>`;
  document.getElementById("slNochmal").addEventListener("click", e => {
    e.currentTarget.disabled = true; e.currentTarget.textContent = "Warte auf Gegner …";
    sl.nochmal[ich] = true;
    if (sl.rolle === "host") slNochmalPruefen(); else sl.conn?.open && sl.conn.send({t: "nochmal"});
  });
  document.getElementById("slAuswahl").addEventListener("click", () => { slTrennen(); songStart(); });
}
function slNochmalPruefen() {
  const b = document.getElementById("slNochmal");
  if (sl.nochmal[1] && !sl.nochmal[0] && b && !b.disabled) b.textContent = "Revanche annehmen";
  if (sl.nochmal[0] && sl.nochmal[1]) slSpielStarten();
}
// ----- Einladungen über die Freundesliste -----
async function slEinladen(senden) {
  songFensterAuf();
  await songStart();
  slHosten(senden);
}
async function slAnnehmen(code) {
  songFensterAuf();
  await songStart();
  slBeitreten(code);
}
