// Freunde: fester Freundescode, Online-Status, Live-Tausch, Duell-Einladung, Profil, Geschenke
// Alles läuft direkt von Browser zu Browser (PeerJS) – ohne eigenen Server. Kein Chat.
const F_PREFIX = "babachu38-f-", F_ZEICHEN = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", F_TAUSCH_MAX = 30;
function fStand() {
  const x = {id: "", liste: [], anfragen: [], geschenke: [], ...lsGet("freunde", {})};
  if (!/^[A-Z0-9]{8}$/.test(x.id)) { x.id = Array.from({length: 8}, () => F_ZEICHEN[Math.floor(Math.random() * 32)]).join(""); lsSet("freunde", x); }
  return x;
}
const fSpeichern = x => lsSet("freunde", x);
// Freund per Code hinzufügen; gibt einen Fehlertext zurück oder "" wenn es geklappt hat
function fHinzufuegen(code, name) {
  const x = fStand();
  if (!/^[A-Z0-9]{8}$/.test(code || "")) return "Ein Freundescode hat 8 Zeichen, z. B. ABCD-2345.";
  if (code === x.id) return "Das ist dein eigener Code 😄";
  if (x.liste.some(f => f.id === code)) return "Ist schon in deiner Liste.";
  const anfrage = x.anfragen.find(a => a.id === code);
  x.liste.push({id: code, name: anfrage?.name || String(name || "").slice(0, 20) || fCode(code), seit: Date.now()}); x.anfragen = x.anfragen.filter(a => a.id !== code); fSpeichern(x);
  fStarten(); delete fn.versuch[code]; if (fn.status === "an") fVerbindeAlle();
  return "";
}
const fCode = id => id.slice(0, 4) + "-" + id.slice(4);
const fName = () => String(lsGet("gachaName", "") || "").trim().slice(0, 20);
const fFreund = id => fStand().liste.find(f => f.id === id);
const fn = {peer: null, conns: {}, versuch: {}, status: "aus", tausch: null, ansicht: null, timer: null, tun: {}, meinTun: ""};
const fOnline = id => !!fn.conns[id]?.open && !!fFreund(id);

// ----- Verbindung -----
async function fStarten() {
  if (fn.peer || fn.status === "laedt") return;
  fn.status = "laedt"; fNeu();
  try { await dPeerLaden(); } catch { fn.status = "fehler"; fNeu(); return; }
  const me = fStand(), peer = new Peer(F_PREFIX + me.id); fn.peer = peer;
  peer.on("open", () => { fn.status = "an"; fVerbindeAlle(); clearInterval(fn.timer); fn.timer = setInterval(fVerbindeAlle, 30000); fNeu(); });
  peer.on("connection", c => fConnEinrichten(c));
  peer.on("disconnected", () => { try { peer.reconnect(); } catch {} });
  peer.on("error", e => {
    if (e.type === "unavailable-id") { fn.status = "doppelt"; try { peer.destroy(); } catch {} fn.peer = null; fNeu(); }
    else if (e.type === "peer-unavailable") { /* Freund ist offline */ }
    else if (["network", "server-error", "socket-error", "socket-closed"].includes(e.type)) { fn.status = "fehler"; fNeu(); }
  });
}
function fVerbindeAlle() {
  if (!fn.peer || fn.peer.disconnected) return;
  const me = fStand(), jetzt = Date.now();
  for (const f of me.liste) {
    if (fn.conns[f.id]?.open || (fn.versuch[f.id] && jetzt - fn.versuch[f.id] < 20000)) continue;
    fn.versuch[f.id] = jetzt;
    fConnEinrichten(fn.peer.connect(F_PREFIX + f.id, {reliable: true, metadata: {von: me.id}}));
  }
}
function fSenden(id, d) { const c = fn.conns[id]; if (c?.open) { c.send(d); return true; } return false; }
function fConnEinrichten(c) {
  c.on("open", () => c.send({t: "hallo", id: fStand().id, name: fName(), tun: fTaetigkeit(), bild: fStand().bild || null}));
  c.on("data", d => { try { fNachricht(c, d); } catch (e) { console.warn(e); } });
  c.on("close", () => {
    if (!c._fid || fn.conns[c._fid] !== c) return;
    delete fn.conns[c._fid]; delete fn.versuch[c._fid]; delete fn.tun[c._fid];
    { const x = fStand(), f = x.liste.find(y => y.id === c._fid); if (f) { f.zuletzt = Date.now(); fSpeichern(x); } }
    if (fn.tausch?.fid === c._fid && !fn.tausch.fertig) { fn.tausch = null; fHinweis("Der Tausch wurde abgebrochen – die Verbindung ist weg."); }
    fNeu();
  });
}
function fNachricht(c, d) {
  if (!d || typeof d !== "object") return;
  const me = fStand();
  if (d.t === "hallo") {
    if (!/^[A-Z0-9]{8}$/.test(d.id) || d.id === me.id) { c.close(); return; }
    const alt = fn.conns[d.id];
    if (alt && alt !== c && alt.open) {   // doppelte Verbindung: die vom kleineren Code gestartete bleibt
      const von = x => x.metadata?.von || "";
      if (von(c) < von(alt)) { fn.conns[d.id] = c; c._fid = d.id; alt.close(); } else { c.close(); return; }
    }
    c._fid = d.id; fn.conns[d.id] = c; delete fn.versuch[d.id];
    const name = String(d.name || "").slice(0, 20) || "Unbekannt", f = me.liste.find(x => x.id === d.id);
    if (typeof d.tun === "string") fn.tun[d.id] = d.tun.slice(0, 80);
    if (f) { if (!f.umbenannt) f.name = name; f.gesehen = true; f.bild = d.bild ? (gLaden(), d.bild) : null; f.zuletzt = Date.now(); fSpeichern(me); fGeschenkeSenden(d.id); c.send({t: "profil?"}); }
    else if (!me.anfragen.some(a => a.id === d.id)) {
      me.anfragen.push({id: d.id, name, bild: d.bild || null}); fSpeichern(me);
      fHinweis(`<b>${esc(name)}</b> möchte dich als Freund hinzufügen.`, [["Annehmen", () => fAnfrage(d.id, true)], ["Ablehnen", () => fAnfrage(d.id, false)]]);
    }
    fNeu(); return;
  }
  const id = c._fid, f = id && me.liste.find(x => x.id === id);
  if (!f) return;   // alles Weitere nur von echten Freunden
  const wer = `<b>${esc(f.name)}</b>`;
  switch (d.t) {
    case "tun": fn.tun[id] = String(d.text || "").slice(0, 80); fBoxZeigen(); break;
    case "profil?": c.send({t: "profil", profil: fMeinProfil()}); break;
    case "profil": f.profil = fProfilPruefen(d.profil); f.zuletzt = Date.now(); fSpeichern(me); if (fn.ansicht === id) fNeu(); break;
    case "duell": if (/^[A-Z0-9]{5}$/.test(d.code || "")) fSpielAnfrage(id, "duell", "⚔", `${wer} fordert dich zum Kartenduell heraus!`, "", () => fDuellAnnehmen(d.code), () => fSenden(id, {t: "duell-nein"})); break;
    case "duell-nein": fHinweis(`${wer} hat die Duell-Einladung abgelehnt.`); break;
    case "schach": if (/^[A-Z0-9]{5}$/.test(d.code || "")) fSpielAnfrage(id, "schach", "♞", `${wer} fordert dich zu einer Partie Schach heraus!`, `${d.modus === "klassisch" ? "Klassisch" : "Karten-Schach"} · ${[5, 10, 20].includes(d.zeit) ? d.zeit + " Min" : d.zeit === 0 ? "ohne Uhr" : "10 Min"}`, () => fSchachAnnehmen(d.code), () => fSenden(id, {t: "schach-nein"})); break;
    case "schach-nein": fHinweis(`${wer} hat die Schach-Einladung abgelehnt.`); break;
    case "song": if (/^[A-Z0-9]{5}$/.test(d.code || "")) fSpielAnfrage(id, "song", "♪", `${wer} fordert dich zum Song-Quiz heraus!`, String(d.kat || "").slice(0, 40), () => fSongAnnehmen(d.code), () => fSenden(id, {t: "song-nein"})); break;
    case "song-nein": fHinweis(`${wer} hat die Song-Quiz-Einladung abgelehnt.`); break;
    case "memory": if (/^[A-Z0-9]{5}$/.test(d.code || "")) fSpielAnfrage(id, "memory", "🧠", `${wer} fordert dich zu Memory heraus!`, String(d.stufe || "").slice(0, 40), () => fMemoryAnnehmen(d.code), () => fSenden(id, {t: "memory-nein"})); break;
    case "poker": if (/^[A-Z0-9]{5}$/.test(d.code || "")) fSpielAnfrage(id, "poker", "🂡", `${wer} lädt dich zu einer Runde Poker ein!`, String(d.info || "").slice(0, 40), () => fPokerAnnehmen(d.code), () => fSenden(id, {t: "poker-nein"})); break;
    case "poker-nein": fHinweis(`${wer} hat die Poker-Einladung abgelehnt.`); break;
    case "blackjack": if (/^[A-Z0-9]{5}$/.test(d.code || "")) fSpielAnfrage(id, "blackjack", "🃏", `${wer} lädt dich zu einem Blackjack-Turnier ein!`, String(d.info || "").slice(0, 40), () => fBjAnnehmen(d.code), () => fSenden(id, {t: "blackjack-nein"})); break;
    case "blackjack-nein": fHinweis(`${wer} hat die Blackjack-Einladung abgelehnt.`); break;
    case "raum-besuch": fRaumGast(f.name, false); fHinweis(`👀 ${wer} schaut sich gerade dein Katzenzimmer an.`); break;
    case "raum-leckerli": { const lohn = fRaumGast(f.name, true); fHinweis(`🐟 ${wer} hat deiner Katze ein Leckerli dagelassen!${lohn ? ` <b>+${lohn} ✨</b>` : ""}`); break; }
    case "memory-nein": fHinweis(`${wer} hat die Memory-Einladung abgelehnt.`); break;
    case "tausch?":
      if (fn.tausch) { c.send({t: "tausch-nein", grund: "beschaeftigt"}); break; }
      fSpielAnfrage(id, "tausch", "🔁", `${wer} möchte mit dir tauschen.`, "", () => { if (!fn.tausch) { fSenden(id, {t: "tausch-ja"}); fTauschBeginnen(id); } }, () => fSenden(id, {t: "tausch-nein"}), "Tauschen"); break;
    case "tausch-ja": if (fn.tausch?.fid === id && fn.tausch.wartet) { fn.tausch.wartet = false; fNeu(); } break;
    case "tausch-nein": if (fn.tausch?.fid === id && fn.tausch.wartet) fn.tausch = null; fHinweis(`${wer} ${d.grund === "beschaeftigt" ? "tauscht gerade mit jemand anderem" : "möchte gerade nicht tauschen"}.`); fNeu(); break;
    case "tausch-angebot": gLaden().then(() => { if (fn.tausch?.fid === id) { fn.tausch.sein = fAngebotPruefen(d.angebot); fn.tausch.meinOk = fn.tausch.seinOk = null; fNeu(); } }); break;
    case "tausch-ok": if (fn.tausch?.fid === id) { fn.tausch.seinOk = d.sig; fTauschPruefen(); fNeu(); } break;
    case "tausch-weg": if (fn.tausch?.fid === id && !fn.tausch.fertig) { fn.tausch = null; fHinweis(`${wer} hat den Tausch abgebrochen.`); fNeu(); } break;
    case "geschenk":
      if (typeof d.code !== "string") break;
      bgEinloesen(d.code).then(r => {
        c.send({t: "geschenk-da", code: d.code});
        if (r.fehler) { if (!/schon eingelöst/.test(r.fehler)) fHinweis(`Geschenk von ${wer} konnte nicht eingelöst werden: ${esc(r.fehler)}`); return; }
        fHinweis(`🎁 ${wer} hat dir ${r.karten.length === 1 ? `„${esc(r.karten[0].titel)}“` : `${r.karten.length} Karten`} geschenkt!`);
        try { gLeisteZeigen(); } catch {}
      }); break;
    case "geschenk-da": { const x = fStand(); x.geschenke = x.geschenke.filter(gs => gs.code !== d.code); fSpeichern(x); fNeu(); break; }
  }
}
function fAnfrage(id, ja) {
  const me = fStand(), a = me.anfragen.find(x => x.id === id);
  me.anfragen = me.anfragen.filter(x => x.id !== id);
  if (ja && a && !me.liste.some(f => f.id === id)) me.liste.push({id, name: a.name, bild: a.bild || null, seit: Date.now()});
  fSpeichern(me);
  if (ja) { fSenden(id, {t: "hallo", id: me.id, name: fName()}); fStarten(); } else fn.conns[id]?.close();
  fNeu();
}

// ----- Verbindungstest: klappen direkte Browser-Verbindungen (WebRTC) hier überhaupt? -----
async function fVerbindungTesten() {
  const aus = document.getElementById("fTestAus"); if (!aus) return;
  const zeig = html => { const el = document.getElementById("fTestAus"); if (el) el.innerHTML = html; };
  zeig("Teste …");
  const opera = /OPR\/|Opera/.test(navigator.userAgent);
  const tipp = opera
    ? "In <b>Opera</b>: das eingebaute <b>VPN ausschalten</b> und unter Einstellungen → Datenschutz und Sicherheit → <b>WebRTC</b> die erste Option („Standard …“) wählen. Danach die Seite neu laden."
    : "Schalte VPN, Proxy oder Erweiterungen wie „WebRTC-Schutz“ aus und lade die Seite neu. In manchen Firmen- oder Schulnetzen ist es auch gesperrt.";
  try { await dPeerLaden(); } catch { zeig("✗ Der Verbindungsdienst (PeerJS) konnte nicht geladen werden. Vermutlich blockiert ein Werbeblocker <b>unpkg.com</b> – nimm die Seite dort bitte aus."); return; }
  if (typeof RTCPeerConnection !== "function") { zeig("✗ Dein Browser erlaubt keine direkten Verbindungen (WebRTC ist aus). " + tipp); return; }
  const arten = new Set();
  try {
    const pc = new RTCPeerConnection({iceServers: [{urls: "stun:stun.l.google.com:19302"}]});
    pc.createDataChannel("test");
    pc.onicecandidate = e => { if (e.candidate?.candidate) arten.add((e.candidate.candidate.match(/ typ (\w+)/) || [])[1] || "?"); };
    await pc.setLocalDescription(await pc.createOffer());
    await new Promise(r => { const t = setTimeout(r, 4000); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === "complete") { clearTimeout(t); r(); } }; });
    pc.close();
  } catch { arten.clear(); }
  const server = fn.status === "an" ? "✓ Verbindungsdienst erreichbar." : fn.status === "doppelt" ? "⚠ Die Seite ist in einem anderen Tab schon offen – nutz nur einen Tab." : fn.status === "fehler" ? "✗ Verbindungsdienst gerade nicht erreichbar." : "";
  if (!arten.size) zeig(`✗ Dein Browser blockiert direkte Verbindungen (WebRTC). Darum seht ihr euch nicht online und Namen kommen nicht an. ${tipp} ${server}`);
  else if (!arten.has("srflx") && !arten.has("relay")) zeig(`⚠ Direkte Verbindungen gehen nur eingeschränkt – vermutlich klappt es nur im selben WLAN. ${tipp} ${server}`);
  else zeig(`✓ Direkte Verbindungen funktionieren bei dir. ${server} Wenn ihr euch trotzdem nicht seht: Habt ihr beide den Code des anderen eingetragen und ist die Seite bei euch beiden gleichzeitig offen? Den Test sollte auch dein Freund machen.`);
}

// ----- Profil -----
function fMeinProfil() {
  const s = gStand(), sp = typeof dSpeicher === "function" ? dSpeicher() : {};
  return {name: fName(), karten: Object.keys(s.karten).filter(id => s.karten[id] > 0).length, gesamt: g.karten?.length || 0,
    shiny: Object.values(s.shiny || {}).reduce((a, n) => a + n, 0), vitrine: (s.vitrine || []).slice(0, 6), top: typeof mtLaden === "function" ? mtLaden() : null, spiele: typeof rlMeineDaten === "function" ? rlMeineDaten() : null, erfolge: typeof erfolgeFrei === "function" ? erfolgeFrei() : [], siege: sp.siege || 0, niederlagen: sp.niederlagen || 0, sets: Object.keys(s.sets || {}).length,
    raum: s.raum ? {a: {...(s.raum.aktiv || {})}, p: (s.raum.poster || []).slice(0, 3), d: (s.raum.deko || []).slice(0, 12)} : null,
    bilder: fProfilBilder(s), manga: typeof mangaProfil === "function" ? mangaProfil() : null, anime: typeof animeProfil === "function" ? animeProfil() : null};
}
// Bilder der Karten, die im Zimmer hängen (Poster + Vitrine) – damit das Zimmer-Wallpaper ohne die Kartendaten auskommt
function fProfilBilder(s) {
  const b = {};
  for (const id of [...(s.raum?.poster || []).slice(0, 3), ...(s.vitrine || []).slice(0, 6).map(e => e?.id)]) {
    const k = id && g.nachId?.[id];
    if (k?.bild && typeof k.bild === "string" && k.bild.length < 400) b[id] = k.bild;
  }
  return b;
}
// Katzenzimmer eines anderen: nur kurze Kennungen (die genaue Prüfung macht katzenraum.js beim Anzeigen)
function fRaumPruefen(r) {
  if (!r || typeof r !== "object") return null;
  const kurz = x => typeof x === "string" && x.length <= 200 && !/[<>"'`\\]/.test(x);
  const a = {}; for (const [k, v] of Object.entries(r.a && typeof r.a === "object" ? r.a : {}).slice(0, 30)) if (/^[a-z]{2,12}$/.test(k) && kurz(v)) a[k] = v;
  return {a, p: (Array.isArray(r.p) ? r.p : []).slice(0, 3).map(x => kurz(x) ? x : null), d: (Array.isArray(r.d) ? r.d : []).filter(kurz).slice(0, 12)};
}
function fProfilPruefen(p) {
  if (!p || typeof p !== "object") return null;
  const zahl = x => Math.max(0, Math.min(1e6, Math.floor(+x || 0)));
  return {name: String(p.name || "").slice(0, 20), karten: zahl(p.karten), gesamt: zahl(p.gesamt), shiny: zahl(p.shiny), siege: zahl(p.siege), niederlagen: zahl(p.niederlagen), sets: zahl(p.sets),
    vitrine: (Array.isArray(p.vitrine) ? p.vitrine : []).slice(0, 6).filter(e => e && typeof e.id === "string").map(e => ({id: e.id, shiny: !!e.shiny})),
    top: typeof mtPruefen === "function" && p.top ? mtPruefen(p.top) : null,
    spiele: typeof rlPruefen === "function" && p.spiele ? rlPruefen(p.spiele) : null,
    erfolge: (Array.isArray(p.erfolge) ? p.erfolge : []).filter(id => typeof ERFOLGE !== "undefined" && ERFOLGE.some(x => x.id === id)).slice(0, 100),
    raum: fRaumPruefen(p.raum), manga: typeof mangaPruefen === "function" ? mangaPruefen(p.manga) : null, anime: typeof animePruefen === "function" ? animePruefen(p.anime) : null};
}

// ----- Live-Tausch -----
const fAngebotLeer = () => ({karten: {}, staub: 0});
function fAngebotPruefen(a) {
  const out = fAngebotLeer(); if (!a || typeof a !== "object") return out;
  let n = 0;
  for (const [id, x] of Object.entries(a.karten || {})) { const k = Math.min(F_TAUSCH_MAX, Math.floor(+x || 0)); if (k > 0 && g.nachId[id] && n + k <= F_TAUSCH_MAX) { out.karten[id] = k; n += k; } }
  out.staub = Math.max(0, Math.min(100000, Math.floor(+a.staub || 0)));
  return out;
}
const fSig = (gebe, bekomme) => JSON.stringify([Object.entries(gebe.karten).sort(), gebe.staub, Object.entries(bekomme.karten).sort(), bekomme.staub]);
function fTauschBeginnen(id, wartet) {
  fn.tausch = {fid: id, mein: fAngebotLeer(), sein: fAngebotLeer(), meinOk: null, seinOk: null, wartet: !!wartet, fertig: false, suche: ""};
  gachaOeffnen("freunde");
}
function fAngebotSenden() { const t = fn.tausch; t.meinOk = t.seinOk = null; fSenden(t.fid, {t: "tausch-angebot", angebot: t.mein}); fNeu(); }
function fKannGeben(a) {
  const s = gStand();
  return Object.entries(a.karten).every(([id, n]) => normal(s, id) >= n) && s.staub >= a.staub;
}
function fTauschPruefen() {
  const t = fn.tausch; if (!t || t.fertig || !t.meinOk || !t.seinOk) return;
  if (t.seinOk !== fSig(t.sein, t.mein) || t.meinOk !== fSig(t.mein, t.sein)) return;
  if (!fKannGeben(t.mein)) { fSenden(t.fid, {t: "tausch-weg"}); fn.tausch = null; fHinweis("Du hast die angebotenen Karten nicht mehr – Tausch abgebrochen."); fNeu(); return; }
  const st = gStand();
  for (const [id, n] of Object.entries(t.mein.karten)) { st.karten[id] -= n; if (st.karten[id] <= 0) { delete st.karten[id]; st.vitrine = (st.vitrine || []).filter(e => e.id !== id); } }
  for (const [id, n] of Object.entries(t.sein.karten)) { const neu = g.nachId[id]?.id || id; st.karten[neu] = (st.karten[neu] || 0) + n; }   // alte Kennung des Partners → heutige Karte
  st.staub = st.staub - t.mein.staub + t.sein.staub;
  if (typeof gKennungenAngleichen === "function") gKennungenAngleichen(st);
  gSpeichern(st); t.fertig = true;
  if (g.tab === "album" && g.el?.classList.contains("offen")) try { gAlbumZeigen(); } catch {}
  if (typeof aufgabeMelden === "function") aufgabeMelden("tausch", 1);
  try { gLeisteZeigen(); } catch {}
}

// ----- Duell-Einladung -----
async function fDuellEinladen(id) {
  if (!fOnline(id)) return;
  gZu(); await duellOeffnen();
  dHosten(code => fSenden(id, {t: "duell", code}));
}
async function fDuellAnnehmen(code) {
  try { gZu(); } catch {}
  await duellOeffnen(); dBeitreten(code);
}

// ----- Schach-Einladung -----
async function fSchachEinladen(id) {
  if (!fOnline(id) || typeof scEinladen !== "function") return;
  try { gZu(); } catch {}
  scEinladen((code, modus, zeit) => fSenden(id, {t: "schach", code, modus, zeit}));
}
// ----- Song-Quiz-Einladung -----
async function fSongEinladen(id) {
  if (!fOnline(id) || typeof slEinladen !== "function") return;
  try { gZu(); } catch {}
  slEinladen((code, kat) => fSenden(id, {t: "song", code, kat}));
}
async function fSongAnnehmen(code) {
  try { gZu(); } catch {}
  if (typeof slAnnehmen === "function") slAnnehmen(code);
}
// ----- Memory-Einladung (Spiel wird erst dann geladen) -----
async function fMemoryEinladen(id) {
  if (!fOnline(id)) return;
  try { gZu(); } catch {}
  try { await kspielLaden(); } catch { fHinweis("Memory konnte nicht geladen werden."); return; }
  window.kspMemEinladen?.((code, stufe) => fSenden(id, {t: "memory", code, stufe}), fFreund(id)?.name);
}
async function fMemoryAnnehmen(code) {
  try { gZu(); } catch {}
  try { await kspielLaden(); } catch { fHinweis("Memory konnte nicht geladen werden."); return; }
  window.kspMemBeitreten?.(code);
}
// ----- Katzenzimmer-Besuche: wer heute da war, Leckerli bringen Sternenstaub -----
const F_RAUM_LOHN = 10, F_RAUM_MAX = 10;
function fRaumGaeste() { const heute = new Date().toLocaleDateString("de-DE"), r = lsGet("raumGaeste", {}); return r.tag === heute ? {gaeste: [], lohn: 0, ...r} : {tag: heute, gaeste: [], lohn: 0}; }
function fRaumGast(name, leckerli) {
  const r = fRaumGaeste(); let g2 = r.gaeste.find(x => x.name === name);
  if (!g2) { g2 = {name, leckerli: 0}; r.gaeste.push(g2); if (r.gaeste.length > 30) r.gaeste.shift(); }
  let lohn = 0;
  if (leckerli) { g2.leckerli++; if (r.lohn < F_RAUM_MAX) { r.lohn++; lohn = F_RAUM_LOHN; const s = gStand(); s.staub += lohn; gSpeichern(s); try { gLeisteZeigen(); } catch {} } }
  lsSet("raumGaeste", r);
  try { window.katzenraumGaesteNeu?.(); } catch {}
  return lohn;
}
// ----- Blackjack-Einladung: öffnet einen eigenen Tisch und lädt den Freund dorthin ein -----
async function fBjEinladen(id) { bjStarten("einladen", null, code => fSenden(id, {t: "blackjack", code, info: `Tisch ${code}`})); }
async function fBjAnnehmen(code) { bjStarten("beitreten", code); }
// ----- Poker-Einladung: öffnet einen eigenen Tisch und lädt den Freund dorthin ein -----
async function fPokerEinladen(id) {
  if (!fOnline(id)) return;
  pokerStarten("einladen", null, code => fSenden(id, {t: "poker", code, info: `Tisch ${code}`}));
}
async function fPokerAnnehmen(code) { pokerStarten("beitreten", code); }
async function fSchachAnnehmen(code) {
  try { gZu(); } catch {}
  if (typeof scAnnehmen === "function") scAnnehmen(code);
}

// ----- Geschenke (auch offline: Code wird zugestellt, sobald der Freund online ist) -----
function fGeschenkeSenden(id) {
  for (const gs of fStand().geschenke.filter(x => x.an === id)) fSenden(id, {t: "geschenk", code: gs.code});
}
function fGeschenkMachen(id, wahl) {
  const st = gStand(), ks = [];
  for (const [kid, n] of Object.entries(wahl)) { const k = g.nachId[kid]; if (!k || normal(st, kid) < n) return null; for (let i = 0; i < n; i++) ks.push(k); }
  if (!ks.length) return null;
  for (const k of ks) { st.karten[k.id]--; if (st.karten[k.id] <= 0) { delete st.karten[k.id]; st.vitrine = (st.vitrine || []).filter(e => e.id !== k.id); } }
  gSpeichern(st);
  const code = codeBauen(ks), me = fStand();
  me.geschenke.push({an: id, code, n: ks.length, zeit: Date.now()}); fSpeichern(me);
  fGeschenkeSenden(id); gLeisteZeigen();
  if (typeof aufgabeMelden === "function") aufgabeMelden("geschenk", 1);
  return code;
}

// ===== Ausstehende Spieleanfragen (Glocke oben links + Menü) =====
// Einladungen bleiben 3 Minuten offen – auch wenn der Hinweis unten schon weg ist.
const F_SA_DAUER = 180000, fSA = [];
function fSpielAnfrage(id, spiel, icon, text, info, annehmen, ablehnen, jaText = "Annehmen") {
  const alt = fSA.findIndex(a => a.von === id && a.spiel === spiel); if (alt >= 0) fSA.splice(alt, 1);
  const a = {key: Math.random().toString(36).slice(2), von: id, spiel, icon, text, info, jaText, zeit: Date.now(), annehmen, ablehnen};
  fSA.unshift(a); if (fSA.length > 20) fSA.pop();
  fSABenachrichtigen(a);
  fHinweis(`${text}${info ? ` <small>(${esc(info)})</small>` : ""}`, [[jaText, () => fSAErledigen(a.key, true)], ["Ablehnen", () => fSAErledigen(a.key, false)]], 60000);
  fSAZeigen(true);
}
// Allgemeine Hinweise in der Glocke (z. B. „neue Folge“ aus dem Animanga-Tab) – bleiben einen Tag
window.glockeHinweis = ({key, icon = "🔔", text, info = "", jaText = "Öffnen", annehmen = () => {}, dauer = 864e5, titel = "🔔 Hinweis"}) => {
  const alt = fSA.findIndex(a => a.key === key); if (alt >= 0) fSA.splice(alt, 1);
  const a = {key, von: null, spiel: "hinweis", icon, text: esc(text), info, jaText, zeit: Date.now(), annehmen, ablehnen: () => {}, dauer, titel};
  fSA.unshift(a); if (fSA.length > 20) fSA.pop();
  fSABenachrichtigen(a); fSAZeigen(true);
};
// ----- Benachrichtigungen: Ton, Browser-Mitteilung (wenn der Tab im Hintergrund ist) und blinkender Tab-Titel -----
const fSAEinst = () => ({ton: true, push: false, ...lsGet("saEinst", {})});
function fSATon() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ac = fSATon.ac ||= new AC(); if (ac.state === "suspended") ac.resume();
    const t = ac.currentTime, g = ac.createGain(); g.connect(ac.destination);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    [[880, 0], [1318.5, 0.14]].forEach(([f, d]) => { const o = ac.createOscillator(); o.type = "sine"; o.frequency.value = f; o.connect(g); o.start(t + d); o.stop(t + d + 0.75); });
  } catch {}
}
const fSATitel = {basis: document.title, timer: null};
function fSATitelBlinken() {
  if (!document.hidden || fSATitel.timer) return;
  let an = false;
  fSATitel.timer = setInterval(() => { an = !an; document.title = an ? `🔔 (${fSA.length}) Spieleanfrage!` : fSATitel.basis; }, 1000);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && fSATitel.timer) { clearInterval(fSATitel.timer); fSATitel.timer = null; document.title = fSATitel.basis; } });
function fSABenachrichtigen(a) {
  const e = fSAEinst();
  if (e.ton) fSATon();
  fSATitelBlinken();
  // In der Desktop-App immer über das System melden (auch wenn das Fenster in der Taskleiste ist)
  if (typeof IN_APP !== "undefined" && IN_APP) { appBenachrichtigen(a.titel || "🔔 Spieleanfrage", String(a.text).replace(/<[^>]*>/g, "") + (a.info ? ` (${a.info})` : "")); return; }
  if (e.push && document.hidden && "Notification" in window && Notification.permission === "granted") {
    try {
      const n = new Notification(a.titel || "🔔 Spieleanfrage", {body: String(a.text).replace(/<[^>]*>/g, "") + (a.info ? ` (${a.info})` : ""), tag: "sa-" + a.key, icon: document.querySelector("link[rel~=icon]")?.href || undefined});
      n.onclick = () => { try { window.focus(); } catch {} fSAPanel(true); n.close(); };
      setTimeout(() => n.close(), F_SA_DAUER);
    } catch {}
  }
}
async function fSAEinstUmschalten(was) {
  const e = fSAEinst();
  if (was === "push" && !e.push) {
    if (!("Notification" in window)) { fHinweis("Dein Browser unterstützt keine Benachrichtigungen."); return; }
    let erlaubt = Notification.permission;
    if (erlaubt === "default") { try { erlaubt = await Notification.requestPermission(); } catch { erlaubt = "denied"; } }
    if (erlaubt !== "granted") { fHinweis("Benachrichtigungen sind im Browser blockiert – du kannst sie über das Schloss-Symbol in der Adressleiste erlauben."); return; }
  }
  e[was] = !e[was]; lsSet("saEinst", e);
  if (was === "ton" && e.ton) fSATon();
  fSAZeigen();
}
function fSAErledigen(key, ja) {
  const i = fSA.findIndex(a => a.key === key); if (i < 0) return;
  const [a] = fSA.splice(i, 1); fSAZeigen();
  document.getElementById("saPanel")?.setAttribute("hidden", "");
  try { ja ? a.annehmen() : a.ablehnen(); } catch {}
}
function fSAAufraeumen() { const jetzt = Date.now(); for (let i = fSA.length - 1; i >= 0; i--) if (jetzt - fSA[i].zeit > (fSA[i].dauer || F_SA_DAUER)) fSA.splice(i, 1); }
function fSAZeigen(neu) {
  fSAAufraeumen();
  const n = fSA.length, glocke = document.getElementById("saGlocke"), zahl = document.getElementById("saZahl"), kachel = document.getElementById("saKachelZahl");
  if (zahl) { zahl.textContent = n; zahl.hidden = !n; }
  if (kachel) kachel.textContent = n ? `${n} offen` : "Keine offen";
  if (glocke) { glocke.classList.toggle("hat", !!n); if (neu) { glocke.classList.remove("klingelt"); void glocke.offsetWidth; glocke.classList.add("klingelt"); } }
  const panel = document.getElementById("saPanel"); if (!panel || panel.hidden) return;
  const me = fStand();
  panel.innerHTML = `<div class="sa-kopf"><b>🔔 Anfragen & Hinweise</b><button type="button" class="sa-zu" aria-label="Schließen">×</button></div>
    ${n ? fSA.map(a => { const f = fFreund(a.von), rest = Math.max(0, Math.ceil((F_SA_DAUER - (Date.now() - a.zeit)) / 60000));
      if (a.von == null) return `<div class="sa-eintrag"><span class="sa-icon">${a.icon}</span><div class="sa-text"><b>${a.text}</b><small>${a.info ? esc(a.info) + " · " : ""}${fVorZeit(a.zeit)}</small></div>
        <div class="sa-knoepfe"><button type="button" data-sa-ja="${a.key}">${esc(a.jaText)}</button><button type="button" class="grau" data-sa-nein="${a.key}">Ausblenden</button></div></div>`;
      return `<div class="sa-eintrag"><span class="sa-icon">${a.icon}</span><div class="sa-text"><b>${a.text}</b><small>${a.info ? esc(a.info) + " · " : ""}${fVorZeit(a.zeit)} · ${fOnline(a.von) ? "online" : "offline"} · läuft in ${rest} Min. ab</small></div>
        <div class="sa-knoepfe"><button type="button" data-sa-ja="${a.key}">${esc(a.jaText)}</button><button type="button" class="grau" data-sa-nein="${a.key}">Ablehnen</button></div></div>`; }).join("")
      : '<p class="sa-leer">Keine offenen Spieleanfragen.<br><small>Wenn dich Freunde zu Duell, Schach, Song-Quiz, Memory, Poker oder Blackjack einladen, landen die Einladungen hier.</small></p>'}
    <div class="sa-einst">${(() => { const e = fSAEinst(); return `<button type="button" data-sa-einst="ton" aria-pressed="${e.ton}">${e.ton ? "🔊" : "🔇"} Ton</button>${typeof IN_APP !== "undefined" && IN_APP ? '<span class="sa-app">💻 In der App kommen Meldungen automatisch.</span>' : `<button type="button" data-sa-einst="push" aria-pressed="${e.push}" title="Meldung vom Browser, auch wenn die Seite im Hintergrund ist">${e.push ? "🔔" : "🔕"} Browser-Benachrichtigung</button>`}`; })()}</div>
    ${me.anfragen.length ? `<button type="button" class="sa-link" data-sa-freunde>👥 ${me.anfragen.length} Freundschaftsanfrage${me.anfragen.length > 1 ? "n" : ""} ansehen →</button>` : ""}`;
}
function fSAPanel(auf) {
  const panel = document.getElementById("saPanel"); if (!panel) return;
  panel.hidden = auf === undefined ? !panel.hidden : !auf;
  document.getElementById("saGlocke")?.setAttribute("aria-expanded", String(!panel.hidden));
  fSAZeigen();
}
document.getElementById("saGlocke")?.addEventListener("click", e => { e.stopPropagation(); fSAPanel(); });
document.getElementById("saPanel")?.addEventListener("click", e => {
  e.stopPropagation();
  const t = e.target;
  if (t.closest(".sa-zu")) return fSAPanel(false);
  const ja = t.closest("[data-sa-ja]"), nein = t.closest("[data-sa-nein]");
  if (ja) return fSAErledigen(ja.dataset.saJa, true);
  if (nein) return fSAErledigen(nein.dataset.saNein, false);
  if (t.closest("[data-sa-freunde]")) { fSAPanel(false); gachaOeffnen("freunde"); }
  const es = t.closest("[data-sa-einst]"); if (es) fSAEinstUmschalten(es.dataset.saEinst);
});
document.addEventListener("click", e => { const p = document.getElementById("saPanel"); if (p && !p.hidden && !e.target.closest("#saPanel,#saGlocke,[data-sa-oeffnen]")) fSAPanel(false); });
document.addEventListener("keydown", e => { if (e.key === "Escape") { const p = document.getElementById("saPanel"); if (p && !p.hidden) fSAPanel(false); } });
document.querySelectorAll("[data-sa-oeffnen]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); try { menuZu(); } catch {} fSAPanel(true); }));
setInterval(() => fSAZeigen(), 15000);
fSAZeigen();

// ----- Hinweise (unten links, mit Knöpfen) -----
function fHinweis(html, knoepfe = [], dauer = 9000) {
  const box = document.getElementById("fHinweise"), el = document.createElement("div");
  el.className = "f-hinweis"; el.innerHTML = `<p>${html}</p>${knoepfe.length ? `<div class="f-hinweis-knoepfe">${knoepfe.map(([t], i) => `<button type="button" data-i="${i}"${i ? ' class="grau"' : ""}>${esc(t)}</button>`).join("")}</div>` : ""}<button type="button" class="f-hinweis-zu" aria-label="Hinweis schließen">×</button>`;
  const weg = () => { el.classList.add("weg"); setTimeout(() => el.remove(), 250); };
  el.querySelectorAll("[data-i]").forEach(b => b.addEventListener("click", () => { weg(); knoepfe[+b.dataset.i][1](); }));
  el.querySelector(".f-hinweis-zu").addEventListener("click", weg);
  box.append(el); setTimeout(weg, dauer);
}


// ===== Profilbilder: ein Kreis aus einer eigenen Karte =====
// Gespeichert wird nur {id, x, y, z, a}: welche Karte, Mittelpunkt (0–1), Zoom und Seitenverhältnis – kein Bild.
function pbPruefen(b) {
  if (!b || typeof b !== "object") return null;
  if (typeof b.url === "string") return {url: b.url};   // nur intern (KI-Gegner)
  const k = typeof b.id === "string" && g.nachId?.[b.id];
  if (k ? !k.bild : typeof b.id !== "string") return null;
  const zahl = (x, min, max, std) => Number.isFinite(+x) ? Math.min(max, Math.max(min, +x)) : std;
  return {id: b.id, x: zahl(b.x, 0, 1, .5), y: zahl(b.y, 0, 1, .5), z: zahl(b.z, 1, 4, 1), a: zahl(b.a, .2, 5, .7)};
}
function pbMasse(b) {   // Bildgröße und -lage in % des Kreises
  const W = b.z * (b.a >= 1 ? b.a : 1) * 100, H = b.z * (b.a >= 1 ? 1 : 1 / b.a) * 100;
  const x = Math.min(1 - 50 / W, Math.max(50 / W, b.x)), y = Math.min(1 - 50 / H, Math.max(50 / H, b.y));
  return {W, H, L: 50 - x * W, T: 50 - y * H, x, y};
}
function pbHTML(b, groesse = 32, name = "") {
  const st = `width:${groesse}px;height:${groesse}px`;
  if (b?.url) return `<span class="pb" style="${st}"><img src="${esc(b.url)}" alt="" style="width:100%;height:100%;object-fit:cover"></span>`;
  const k = b && g.nachId?.[b.id];
  if (!k?.bild) return `<span class="pb leer" style="${st};font-size:${Math.round(groesse * .45)}px" aria-hidden="true">${esc((name || "?").trim().charAt(0).toUpperCase() || "?")}</span>`;
  const m = pbMasse(b);
  return `<span class="pb" style="${st}"><img src="${esc(k.bild)}" alt="" draggable="false" style="width:${m.W.toFixed(2)}%;height:${m.H.toFixed(2)}%;left:${m.L.toFixed(2)}%;top:${m.T.toFixed(2)}%"></span>`;
}
const pbMein = () => pbPruefen(fStand().bild);
function pbSpeichern(b) {
  const x = fStand(); x.bild = b; fSpeichern(x);
  for (const id of Object.keys(fn.conns)) fSenden(id, {t: "hallo", id: x.id, name: fName(), tun: fTaetigkeit(), bild: b});
  fBoxZeigen(); pbKnopfZeigen();
}
function gProfilbildZeigen() {
  const s = gStand(), e = fn.bildEditor;
  const mitBild = g.karten.filter(k => k.bild && s.karten[k.id] > 0 && (!e.suche || k.titel.toLowerCase().includes(e.suche.toLowerCase())))
    .sort((a, b) => R[a.r].i - R[b.r].i || a.titel.localeCompare(b.titel));
  const k = e.b && g.nachId[e.b.id];
  g.inhalt.innerHTML = `<div class="f-tausch pb-editor"><h3>Profilbild</h3>
    <div class="pb-oben">
      <div class="pb-zuschnitt" id="pbFlaeche" ${k ? "" : "hidden"}>${k ? pbHTML(e.b, 240) : ""}<span class="pb-maske" aria-hidden="true"></span></div>
      <div class="pb-seite">
        ${k ? `<p class="info-text">Zieh das Bild, um den Ausschnitt zu verschieben. Mit dem Regler zoomst du.</p>
          <label class="pb-zoom">Zoom <input type="range" id="pbZoom" min="1" max="4" step="0.05" value="${e.b.z}"></label>
          <div class="pb-vorschau">${pbHTML(e.b, 96)}${pbHTML(e.b, 48)}${pbHTML(e.b, 28)}</div>
          <p class="info-text">Karte: <b>${esc(k.titel)}</b></p>` : `<p class="info-text">Wähl unten eine deiner Karten aus. Nur Karten, die du besitzt, gehen.</p>`}
        <div class="g-knoepfe"><button type="button" id="pbOk"${k ? "" : " disabled"}>Speichern</button><button type="button" class="grau" id="pbAb">Abbrechen</button>${pbMein() ? '<button type="button" class="grau" id="pbWeg">Entfernen</button>' : ""}</div>
      </div>
    </div>
    <div class="g-filter" style="margin:14px 0 0"><input id="pbSuche" placeholder="Karte suchen …" value="${esc(e.suche)}" aria-label="Karte suchen" style="min-width:220px"></div>
    <div class="g-tausch-karten f-wahl">${mitBild.map(x => `<button type="button" data-pbk="${esc(x.id)}" class="${e.b?.id === x.id ? "gewaehlt" : ""}" aria-label="${esc(x.titel)} als Profilbild"><span class="gk-klein">${karteHTML(x)}</span></button>`).join("") || '<p class="info">Du hast noch keine Karten mit Bild – öffne ein paar Booster!</p>'}</div></div>`;
  const neuZeichnen = () => {   // nur Vorschau aktualisieren (ohne alles neu zu bauen)
    const f = document.getElementById("pbFlaeche"); if (!f) return;
    f.querySelector(".pb").outerHTML = pbHTML(e.b, 240);
    g.inhalt.querySelector(".pb-vorschau").innerHTML = pbHTML(e.b, 96) + pbHTML(e.b, 48) + pbHTML(e.b, 28);
  };
  g.inhalt.querySelectorAll("[data-pbk]").forEach(b => b.addEventListener("click", () => {
    const id = b.dataset.pbk, img = new Image();
    img.onload = () => { e.b = {id, x: .5, y: .42, z: 1, a: img.naturalWidth / img.naturalHeight || .7}; gProfilbildZeigen(); };
    img.onerror = () => fHinweis("Das Bild dieser Karte lässt sich gerade nicht laden.");
    img.src = g.nachId[id].bild;
  }));
  const su = document.getElementById("pbSuche");
  su.addEventListener("input", () => { e.suche = su.value; const pos = su.selectionStart; gProfilbildZeigen(); const n = document.getElementById("pbSuche"); n.focus(); n.setSelectionRange(pos, pos); });
  document.getElementById("pbAb").addEventListener("click", () => { fn.bildEditor = null; gTab(g.tab); });
  document.getElementById("pbWeg")?.addEventListener("click", () => { pbSpeichern(null); fn.bildEditor = null; gTab(g.tab); });
  document.getElementById("pbOk").addEventListener("click", () => { const m = pbMasse(e.b); pbSpeichern({...e.b, x: +m.x.toFixed(4), y: +m.y.toFixed(4), z: +(+e.b.z).toFixed(2)}); fn.bildEditor = null; gTab(g.tab); });
  const zoom = document.getElementById("pbZoom");
  zoom?.addEventListener("input", () => { e.b.z = +zoom.value; const m = pbMasse(e.b); e.b.x = m.x; e.b.y = m.y; neuZeichnen(); });
  const flaeche = document.getElementById("pbFlaeche");
  if (flaeche && k) {
    let start = null;
    flaeche.addEventListener("pointerdown", ev => { start = {px: ev.clientX, py: ev.clientY, x: e.b.x, y: e.b.y}; flaeche.setPointerCapture(ev.pointerId); flaeche.classList.add("zieht"); });
    flaeche.addEventListener("pointermove", ev => {
      if (!start) return;
      const m = pbMasse(e.b), D = flaeche.getBoundingClientRect().width;
      e.b.x = start.x - (ev.clientX - start.px) / (m.W / 100 * D);
      e.b.y = start.y - (ev.clientY - start.py) / (m.H / 100 * D);
      const n = pbMasse(e.b); e.b.x = n.x; e.b.y = n.y; neuZeichnen();
    });
    const ende = () => { start = null; flaeche.classList.remove("zieht"); };
    flaeche.addEventListener("pointerup", ende); flaeche.addEventListener("pointercancel", ende);
    flaeche.addEventListener("wheel", ev => { ev.preventDefault(); e.b.z = Math.min(4, Math.max(1, e.b.z - ev.deltaY / 500)); if (zoom) zoom.value = e.b.z; const m = pbMasse(e.b); e.b.x = m.x; e.b.y = m.y; neuZeichnen(); }, {passive: false});
  }
}

// ----- Ansicht im Gacha-Tab „Freunde“ -----
function fNeu() {
  const me = fStand(), punkt = document.getElementById("fTabPunkt");
  if (punkt) punkt.hidden = !me.anfragen.length && !me.liste.some(f => fOnline(f.id));
  if (g.el.classList.contains("offen") && g.tab === "freunde") gFreundeZeigen();
  fBoxZeigen();
}
function fKartenWahl(wahl, s, suche, attr) {
  const liste = g.karten.filter(k => normal(s, k.id) > 0 && (!suche || k.titel.toLowerCase().includes(suche.toLowerCase())))
    .sort((a, b) => R[a.r].i - R[b.r].i || a.titel.localeCompare(b.titel));
  return `<div class="g-tausch-karten f-wahl">${liste.map(k => { const rest = normal(s, k.id) - (wahl[k.id] || 0);
    return `<button type="button" ${attr}="${esc(k.id)}" ${rest <= 0 ? "disabled" : ""} aria-label="${esc(k.titel)} hinzufügen (${rest}×)"><span class="gk-klein">${karteHTML(k, {anzahl: rest})}</span></button>`; }).join("") || '<p class="info">Keine Karten gefunden.</p>'}</div>`;
}
const fKartenReihe = (karten, attr) => {
  const e = Object.entries(karten).filter(([id, n]) => n > 0 && g.nachId[id]);
  return e.length ? `<div class="g-tausch-karten" style="max-height:none;margin:0">${e.map(([id, n]) => `<${attr ? `button type="button" ${attr}="${esc(id)}" aria-label="Eine ${esc(g.nachId[id].titel)} zurücklegen"` : "span"} class="f-karte"><span class="gk-klein">${karteHTML(g.nachId[id], {anzahl: n})}</span></${attr ? "button" : "span"}>`).join("")}</div>` : "";
};
function gFreundeZeigen() {
  const me = fStand(), s = gStand();
  if (!me.aktiv) { me.aktiv = true; fSpeichern(me); }   // ab jetzt immer erreichbar (auch ohne Freunde)
  if (fn.peer == null && fn.status !== "doppelt") fStarten();
  if (fn.bildEditor) return gProfilbildZeigen();
  // --- Tauschfenster ---
  const t = fn.tausch;
  if (t) {
    const f = fFreund(t.fid), name = esc(f?.name || "Freund");
    if (t.fertig) {
      g.inhalt.innerHTML = `<div class="f-tausch fertig"><h3>Tausch mit ${name} abgeschlossen! 🎉</h3>
        <div class="f-tausch-spalten"><section><h4>Du hast gegeben</h4>${fKartenReihe(t.mein.karten) || ""}${t.mein.staub ? `<p>${t.mein.staub} ✨</p>` : ""}</section>
        <section><h4>Du hast bekommen</h4>${fKartenReihe(t.sein.karten) || ""}${t.sein.staub ? `<p>${t.sein.staub} ✨</p>` : ""}</section></div>
        <div class="g-knoepfe"><button type="button" id="ftFertig">Fertig</button></div></div>`;
      document.getElementById("ftFertig").addEventListener("click", () => { fn.tausch = null; gFreundeZeigen(); });
      return;
    }
    const nMein = Object.values(t.mein.karten).reduce((a, n) => a + n, 0);
    const gleich = t.seinOk && t.seinOk === fSig(t.sein, t.mein);
    g.inhalt.innerHTML = `<div class="f-tausch"><h3>Tausch mit ${name} ${fOnline(t.fid) ? '<span class="f-punkt an"></span>' : '<span class="f-punkt"></span>'}</h3>
      ${t.wartet ? `<p class="info-text">Warte, bis ${name} die Anfrage annimmt …</p>` : ""}
      <div class="f-tausch-spalten">
        <section class="${t.meinOk ? "ok" : ""}"><h4>Du gibst ${t.meinOk ? "✓" : ""}</h4>
          <div class="g-ablage f-ablage">${fKartenReihe(t.mein.karten, "data-raus") || '<span class="platzhalter">Tipp unten Karten an</span>'}</div>
          <label class="f-staub">Sternenstaub: <input type="number" id="ftStaub" min="0" max="${s.staub}" value="${t.mein.staub}"> <small>von ${s.staub} ✨</small></label></section>
        <section class="${gleich ? "ok" : ""}"><h4>${name} gibt ${gleich ? "✓" : ""}</h4>
          <div class="g-ablage f-ablage">${fKartenReihe(t.sein.karten) || '<span class="platzhalter">Noch nichts angeboten</span>'}</div>
          ${t.sein.staub ? `<p class="f-staub">+ ${t.sein.staub} ✨ Sternenstaub</p>` : ""}</section>
      </div>
      <div class="g-knoepfe"><button type="button" id="ftOk"${t.wartet || t.meinOk || (!nMein && !t.mein.staub && !Object.keys(t.sein.karten).length && !t.sein.staub) ? " disabled" : ""}>${t.meinOk ? (gleich ? "Wird getauscht …" : "Warte auf Bestätigung …") : "Tausch bestätigen"}</button><button type="button" class="grau" id="ftAb">Abbrechen</button></div>
      <p class="info-text">Getauscht wird erst, wenn ihr beide bestätigt habt. Ändert jemand sein Angebot, muss neu bestätigt werden. Shiny-Karten können nicht getauscht werden.</p>
      <div class="g-filter" style="margin:12px 0 0"><input id="ftSuche" placeholder="Eigene Karte suchen …" value="${esc(t.suche)}" aria-label="Karte suchen" style="min-width:220px"></div>
      ${fKartenWahl(t.mein.karten, s, t.suche, "data-rein")}</div>`;
    g.inhalt.querySelectorAll("[data-rein]").forEach(b => b.addEventListener("click", () => {
      const id = b.dataset.rein, n = Object.values(t.mein.karten).reduce((a, x) => a + x, 0);
      if (n >= F_TAUSCH_MAX || (t.mein.karten[id] || 0) >= normal(gStand(), id)) return;
      t.mein.karten[id] = (t.mein.karten[id] || 0) + 1; fAngebotSenden();
    }));
    g.inhalt.querySelectorAll("[data-raus]").forEach(b => b.addEventListener("click", () => { const id = b.dataset.raus; if (--t.mein.karten[id] <= 0) delete t.mein.karten[id]; fAngebotSenden(); }));
    document.getElementById("ftStaub").addEventListener("change", e => { t.mein.staub = Math.max(0, Math.min(gStand().staub, Math.floor(+e.target.value || 0))); fAngebotSenden(); });
    document.getElementById("ftOk").addEventListener("click", () => {
      if (!fKannGeben(t.mein)) return fHinweis("Du hast nicht mehr alles, was du anbietest.");
      t.meinOk = fSig(t.mein, t.sein); fSenden(t.fid, {t: "tausch-ok", sig: fSig(t.mein, t.sein)}); fTauschPruefen(); fNeu();
    });
    document.getElementById("ftAb").addEventListener("click", () => { fSenden(t.fid, {t: "tausch-weg"}); fn.tausch = null; gFreundeZeigen(); });
    const su = document.getElementById("ftSuche");
    su.addEventListener("input", () => { t.suche = su.value; const pos = su.selectionStart; gFreundeZeigen(); const n = document.getElementById("ftSuche"); n?.focus(); n?.setSelectionRange(pos, pos); });
    return;
  }
  // --- Profil eines Freundes ---
  if (fn.ansicht) {
    const f = fFreund(fn.ansicht); if (!f) { fn.ansicht = null; return gFreundeZeigen(); }
    const p = f.profil;
    g.inhalt.innerHTML = `<div class="f-profil"><h3>${pbHTML(pbPruefen(f.bild), 64, f.name)} ${esc(f.name)} ${fOnline(f.id) ? '<span class="f-punkt an"></span>' : '<span class="f-punkt"></span>'}</h3>
      ${p ? `<div class="f-werte"><div><b>${p.karten}</b><small>von ${p.gesamt || g.karten.length} Karten</small></div><div><b>${p.shiny}</b><small>Shinys</small></div><div><b>${p.sets}</b><small>Sets fertig</small></div><div><b>${p.siege} : ${p.niederlagen}</b><small>Duelle (S : N)</small></div></div>
        <h4>Vitrine</h4>${p.vitrine.filter(e => g.nachId[e.id]).length ? `<div class="reihe f-vitrine">${p.vitrine.filter(e => g.nachId[e.id]).map(e => karteHTML(g.nachId[e.id], {shiny: e.shiny})).join("")}</div>` : '<p class="info-text">Noch nichts ausgestellt.</p>'}
        <h4>Top 4</h4>${typeof mtHat === "function" && mtHat(p.top) ? mtHTML(p.top) : `<p class="info-text">${esc(f.name)} hat noch keine Top 4 eingetragen.</p>`}
        ${typeof animangaProfilHTML === "function" ? animangaProfilHTML(p.manga, p.anime) : ""}
        ${typeof erfolgeHTML === "function" ? `<h4>Erfolge <small>${(p.erfolge || []).length}/${ERFOLGE.length}</small></h4>${erfolgeHTML(p.erfolge, false)}` : ""}
        ${!fOnline(f.id) && f.zuletzt ? `<p class="info-text">Stand vom ${new Date(f.zuletzt).toLocaleString("de-DE", {dateStyle: "short", timeStyle: "short"})} – ${esc(f.name)} ist gerade offline.</p>` : ""}`
      : `<p class="info-text">${fOnline(f.id) ? "Lädt …" : `${esc(f.name)} ist offline – das Profil erscheint, sobald ihr beide online seid.`}</p>`}
      <div class="g-knoepfe">${p ? '<button type="button" id="fpZimmer">🏠 Zimmer besuchen</button>' : ""}<button type="button" class="grau" id="fpZurueck">Zurück</button></div></div>`;
    document.getElementById("fpZurueck").addEventListener("click", () => { fn.ansicht = null; gFreundeZeigen(); });
    document.getElementById("fpZimmer")?.addEventListener("click", () => katzenraumBesuchen({name: f.name, raum: p.raum, vitrine: p.vitrine, id: f.id}));
    return;
  }
  // --- Geschenk zusammenstellen ---
  if (fn.geschenk) {
    const gs = fn.geschenk, f = fFreund(gs.an), n = Object.values(gs.wahl).reduce((a, x) => a + x, 0);
    g.inhalt.innerHTML = `<div class="f-tausch"><h3>Geschenk für ${esc(f?.name || "Freund")}</h3>
      <p class="info-text">${fOnline(gs.an) ? "Dein Freund ist online und bekommt das Geschenk sofort." : "Dein Freund ist offline. Das Geschenk wird automatisch zugestellt, sobald ihr beide gleichzeitig online seid. Du bekommst außerdem einen Code, den du ihm auch selbst schicken kannst."}</p>
      <div class="g-ablage f-ablage">${fKartenReihe(gs.wahl, "data-raus") || '<span class="platzhalter">Tipp unten Karten an</span>'}</div>
      <div class="g-knoepfe"><button type="button" id="fgGeben"${n ? "" : " disabled"}>${n ? `${n} ${n === 1 ? "Karte" : "Karten"} verschenken` : "Karten wählen"}</button><button type="button" class="grau" id="fgAb">Abbrechen</button></div>
      <div id="fgAus"></div>
      <div class="g-filter" style="margin:12px 0 0"><input id="fgSuche" placeholder="Eigene Karte suchen …" value="${esc(gs.suche)}" aria-label="Karte suchen" style="min-width:220px"></div>
      ${fKartenWahl(gs.wahl, s, gs.suche, "data-rein")}</div>`;
    g.inhalt.querySelectorAll("[data-rein]").forEach(b => b.addEventListener("click", () => { const id = b.dataset.rein; if (n < F_TAUSCH_MAX && (gs.wahl[id] || 0) < normal(gStand(), id)) { gs.wahl[id] = (gs.wahl[id] || 0) + 1; gFreundeZeigen(); } }));
    g.inhalt.querySelectorAll("[data-raus]").forEach(b => b.addEventListener("click", () => { const id = b.dataset.raus; if (--gs.wahl[id] <= 0) delete gs.wahl[id]; gFreundeZeigen(); }));
    document.getElementById("fgAb").addEventListener("click", () => { fn.geschenk = null; gFreundeZeigen(); });
    document.getElementById("fgGeben").addEventListener("click", () => {
      const code = fGeschenkMachen(gs.an, gs.wahl); if (!code) return;
      fn.geschenk = null; gFreundeZeigen();
      fHinweis(`🎁 Geschenk für <b>${esc(f?.name || "Freund")}</b> ist unterwegs!`);
    });
    const su = document.getElementById("fgSuche");
    su.addEventListener("input", () => { gs.suche = su.value; const pos = su.selectionStart; gFreundeZeigen(); const x = document.getElementById("fgSuche"); x?.focus(); x?.setSelectionRange(pos, pos); });
    return;
  }
  // --- Übersicht ---
  const fi = fn.filter ??= {nur: "alle", suche: ""};
  const status = {aus: ["aus", "Offline"], laedt: ["laedt", "Verbinde …"], an: ["an", "Online erreichbar"], fehler: ["fehler", "Online-Dienst nicht erreichbar"], doppelt: ["fehler", "In anderem Tab aktiv"]}[fn.status] || ["aus", "Offline"];
  const statusText = {fehler: "Online-Status gerade nicht erreichbar – Freundesliste und Geschenk-Codes funktionieren trotzdem.", doppelt: "Die Seite ist in einem anderen Tab schon mit deinem Freundescode verbunden – nutz Freunde dort."}[fn.status] || "";
  const alle = [...me.liste].sort((a, b) => fOnline(b.id) - fOnline(a.id) || (b.zuletzt || 0) - (a.zuletzt || 0) || a.name.localeCompare(b.name));
  const nOn = alle.filter(f => fOnline(f.id)).length;
  const sichtbar = alle.filter(f => (fi.nur !== "online" || fOnline(f.id)) && (!fi.suche || f.name.toLowerCase().includes(fi.suche.toLowerCase())));
  const konto = typeof kontoAktiv === "function" && kontoAktiv();
  const SPIELE = [["duell", "⚔", "Kartenduell"], ["schach", "♞&#xFE0E;", "Schach"], ["songlive", "♪", "Song-Quiz"], ["memory", "🧠", "Memory"], ["pokerinv", "🂡", "Poker"], ["bjinv", "🃏", "Blackjack"]];
  const karte = f => {
    const on = fOnline(f.id), tun = on ? (fn.tun[f.id] || "ist online") : f.zuletzt ? `zuletzt online ${fVorZeit(f.zuletzt)}` : f.gesehen ? "offline" : "noch nie verbunden";
    const p = f.profil;
    return `<article class="fr-karte${on ? " an" : ""}" data-fid="${f.id}">
      <button type="button" class="fr-person" data-profil="${f.id}" title="Profil ansehen">
        <span class="pb-mit-punkt">${pbHTML(pbPruefen(f.bild), 48, f.name)}<span class="f-punkt${on ? " an" : ""}"></span></span>
        <span class="fr-text"><b>${esc(f.name)}</b><small>${esc(tun)}</small>${p ? `<em>🃏 ${p.karten} · ⚔ ${p.siege}:${p.niederlagen}</em>` : ""}</span>
      </button>
      <div class="fr-aktionen">
        ${on ? `<details class="fr-pop"><summary class="fr-haupt">🎮 Spielen</summary><div class="fr-pop-menue">${SPIELE.map(([k, i, n]) => `<button type="button" data-${k}="${f.id}"><i>${i}</i>${n}</button>`).join("")}</div></details>
          <button type="button" class="fr-icon" data-tausch="${f.id}" title="Tauschen" aria-label="Mit ${esc(f.name)} tauschen">🔁</button>`
        : `<span class="fr-off" title="Spielen und Tauschen geht, wenn ihr beide online seid">🎮 offline</span>`}
        <button type="button" class="fr-icon" data-geschenk="${f.id}" title="Karten schenken" aria-label="${esc(f.name)} Karten schenken">🎁</button>
        <details class="fr-pop rechts"><summary class="fr-icon" title="Mehr" aria-label="Mehr Optionen">⋯</summary><div class="fr-pop-menue">
          <button type="button" data-profil="${f.id}"><i>👤</i>Profil ansehen</button>${p?.raum ? `
          <button type="button" data-zimmer="${f.id}"><i>🏠</i>Zimmer besuchen</button>` : ""}
          <button type="button" data-umbenennen="${f.id}"><i>✎</i>Umbenennen</button>
          <button type="button" class="gefahr" data-weg="${f.id}"><i>✕</i>Entfernen</button></div></details>
      </div></article>`;
  };
  g.inhalt.innerHTML = `<div class="fr">
    <section class="fr-ich">
      <div class="fr-ich-person">${pbHTML(pbPruefen(me.bild), 64, fName())}<div><b>${esc(fName() || "Noch kein Name")}</b><span class="fr-status ${status[0]}"><i></i>${status[1]}</span></div></div>
      <div class="fr-code-box"><small>Dein Freundescode</small><button type="button" class="fr-code" id="fKopie" title="Kopieren">${fCode(me.id)}<span>⧉</span></button></div>
      <div class="fr-ich-links"><button type="button" id="fZumProfil">👤 Mein Profil</button><button type="button" id="fTest">🩺 Verbindung testen</button></div>
      <div id="fTestAus" class="fr-test" aria-live="polite"></div>
      ${statusText ? `<p class="fr-warnung">${statusText}</p>` : ""}
    </section>
    <section class="fr-hinzu"><h3>➕ Freund hinzufügen</h3>
      <div class="fr-eingabe"><input id="fNeuCode" maxlength="60" placeholder="XXXX-XXXX" autocomplete="off" aria-label="Freundescode"><button type="button" id="fNeuOk">Hinzufügen</button></div>
      <div id="fNeuAus" class="fr-meldung" aria-live="polite"></div>
      ${konto ? '<details class="fr-suche-klapp"><summary>🔎 Oder per Name suchen</summary><div id="kontoSuche" class="ko-suche"></div></details>' : ""}
    </section>
    ${me.anfragen.length ? `<section class="fr-anfragen"><h3>📨 Freundschaftsanfragen <span class="fr-zahl">${me.anfragen.length}</span></h3>
      ${me.anfragen.map(a => `<div class="fr-anfrage">${pbHTML(pbPruefen(a.bild), 40, a.name)}<b>${esc(a.name)}</b><span><button type="button" class="fr-ja" data-ja="${a.id}">Annehmen</button><button type="button" class="fr-nein" data-nein="${a.id}">Ablehnen</button></span></div>`).join("")}</section>` : ""}
    <section class="fr-liste">
      <div class="fr-liste-kopf"><h3>Freunde <span class="fr-zahl">${alle.length}</span></h3>
        ${alle.length ? `<div class="fr-segment" role="tablist"><button type="button" role="tab" data-fnur="alle" aria-selected="${fi.nur !== "online"}">Alle</button><button type="button" role="tab" data-fnur="online" aria-selected="${fi.nur === "online"}">Online <span>${nOn}</span></button></div>` : ""}
        ${alle.length > 5 ? `<input id="fSuche" class="fr-filter" placeholder="Suchen …" value="${esc(fi.suche)}" aria-label="Freunde durchsuchen">` : ""}</div>
      ${alle.length ? (sichtbar.length ? `<div class="fr-raster">${sichtbar.map(karte).join("")}</div>` : `<p class="fr-leer">${fi.nur === "online" ? "Gerade ist niemand online." : "Niemand gefunden."}</p>`)
        : `<div class="fr-leer gross"><div>👋</div><p>Noch keine Freunde. Schick deinen Code <b>${fCode(me.id)}</b> an Freunde oder gib oben ihren Code ein.</p></div>`}
    </section>
    ${me.geschenke.length ? `<section class="fr-unterwegs"><h3>🎁 Unterwegs</h3>${me.geschenke.map(gs => `<div class="fr-geschenk"><span>${gs.n} ${gs.n === 1 ? "Karte" : "Karten"} an <b>${esc(fFreund(gs.an)?.name || "?")}</b></span><button type="button" data-code="${esc(gs.code)}">Code kopieren</button></div>`).join("")}
      <p class="fr-klein">Wird automatisch zugestellt, sobald ihr beide online seid – oder schick den Code selbst.</p></section>` : ""}
    ${konto ? '<details class="f-online fr-weit" id="kontoOnline"><summary>🟢 Spieler online <small id="koOnlineZahl"></small></summary><div id="koOnlineListe"></div></details>' : ""}
    <details class="fr-hilfe fr-weit"><summary>ℹ Wie funktioniert „online“?</summary><p>Online heißt: Die Seite ist bei euch beiden gerade offen. Steht bei einem Freund „noch nie verbunden“, wart ihr noch nie gleichzeitig online – dann hilft „Verbindung testen“ bei euch beiden. Geschenke kommen auch an, wenn dein Freund gerade offline ist.</p></details>
  </div>`;
  const kopieren = async (text, b) => { try { await navigator.clipboard.writeText(text); b.classList.add("kopiert"); const alt = b.innerHTML; b.textContent = "Kopiert ✓"; setTimeout(() => { if (b.isConnected) { b.innerHTML = alt; b.classList.remove("kopiert"); } }, 1500); } catch { b.textContent = text; } };
  document.getElementById("fKopie").addEventListener("click", e => kopieren(fCode(me.id) + (fName() ? ` (${fName()})` : ""), e.currentTarget));
  document.getElementById("fTest").addEventListener("click", fVerbindungTesten);
  document.getElementById("fZumProfil").addEventListener("click", () => gTab("profil"));
  const hinzu = () => {
    const roh = document.getElementById("fNeuCode").value.trim(), treffer = roh.match(/([A-Za-z0-9]{4})\s*-?\s*([A-Za-z0-9]{4})(?![A-Za-z0-9])/);
    const code = treffer ? (treffer[1] + treffer[2]).toUpperCase() : roh.toUpperCase().replace(/[^A-Z0-9]/g, ""), aus = document.getElementById("fNeuAus");
    const mitName = (roh.match(/\(([^)]{1,20})\)/) || [])[1]?.trim();
    const fehler = fHinzufuegen(code, mitName); if (fehler) { aus.textContent = fehler; aus.className = "fr-meldung fehler"; return; }
    gFreundeZeigen(); const a = document.getElementById("fNeuAus"); a.textContent = "✓ Hinzugefügt! Sobald ihr beide online seid, seht ihr euch."; a.className = "fr-meldung ok";
  };
  document.getElementById("fNeuOk").addEventListener("click", hinzu);
  document.getElementById("fNeuCode").addEventListener("keydown", e => { if (e.key === "Enter") hinzu(); });
  if (typeof kontoSucheEinbauen === "function") kontoSucheEinbauen();
  if (typeof kontoOnlineEinbauen === "function") kontoOnlineEinbauen();
  const su = document.getElementById("fSuche");
  su?.addEventListener("input", () => { fi.suche = su.value; const pos = su.selectionStart; gFreundeZeigen(); const n = document.getElementById("fSuche"); n?.focus(); n?.setSelectionRange(pos, pos); });
  g.inhalt.querySelectorAll("[data-fnur]").forEach(b => b.addEventListener("click", () => { fi.nur = b.dataset.fnur; gFreundeZeigen(); }));
  // Nur ein Aufklapp-Menü gleichzeitig; Klick daneben schließt es
  const pops = [...g.inhalt.querySelectorAll(".fr-pop")];
  pops.forEach(d => d.addEventListener("toggle", () => { if (d.open) pops.forEach(x => { if (x !== d) x.open = false; }); }));
  g.inhalt.querySelector(".fr").addEventListener("click", e => { if (!e.target.closest(".fr-pop")) pops.forEach(x => x.open = false); });
  const zu = () => pops.forEach(x => x.open = false);
  g.inhalt.querySelectorAll("[data-ja]").forEach(b => b.addEventListener("click", () => fAnfrage(b.dataset.ja, true)));
  g.inhalt.querySelectorAll("[data-nein]").forEach(b => b.addEventListener("click", () => fAnfrage(b.dataset.nein, false)));
  g.inhalt.querySelectorAll("[data-profil]").forEach(b => b.addEventListener("click", () => { fn.ansicht = b.dataset.profil; fSenden(fn.ansicht, {t: "profil?"}); gFreundeZeigen(); }));
  g.inhalt.querySelectorAll("[data-tausch]").forEach(b => b.addEventListener("click", () => {
    const id = b.dataset.tausch; if (!fOnline(id) || fn.tausch) return;
    fSenden(id, {t: "tausch?"}); fTauschBeginnen(id, true);
  }));
  g.inhalt.querySelectorAll("[data-duell]").forEach(b => b.addEventListener("click", () => { zu(); fDuellEinladen(b.dataset.duell); }));
  g.inhalt.querySelectorAll("[data-schach]").forEach(b => b.addEventListener("click", () => { zu(); fSchachEinladen(b.dataset.schach); }));
  g.inhalt.querySelectorAll("[data-songlive]").forEach(b => b.addEventListener("click", () => { zu(); fSongEinladen(b.dataset.songlive); }));
  g.inhalt.querySelectorAll("[data-memory]").forEach(b => b.addEventListener("click", () => { zu(); fMemoryEinladen(b.dataset.memory); }));
  g.inhalt.querySelectorAll("[data-pokerinv]").forEach(b => b.addEventListener("click", () => { zu(); fPokerEinladen(b.dataset.pokerinv); }));
  g.inhalt.querySelectorAll("[data-zimmer]").forEach(b => b.addEventListener("click", () => { const f = me.liste.find(x => x.id === b.dataset.zimmer); if (f?.profil) katzenraumBesuchen({name: f.name, raum: f.profil.raum, vitrine: f.profil.vitrine, id: f.id}); }));
  g.inhalt.querySelectorAll("[data-bjinv]").forEach(b => b.addEventListener("click", () => { zu(); fBjEinladen(b.dataset.bjinv); }));
  g.inhalt.querySelectorAll("[data-geschenk]").forEach(b => b.addEventListener("click", () => { fn.geschenk = {an: b.dataset.geschenk, wahl: {}, suche: ""}; gFreundeZeigen(); }));
  g.inhalt.querySelectorAll("[data-code]").forEach(b => b.addEventListener("click", () => kopieren(b.dataset.code, b)));
  g.inhalt.querySelectorAll("[data-umbenennen]").forEach(b => b.addEventListener("click", () => {
    zu();
    const x = fStand(), f = x.liste.find(y => y.id === b.dataset.umbenennen); if (!f) return;
    const neu = prompt("Wie soll dieser Freund bei dir heißen?", f.name); if (neu == null) return;
    const n = neu.trim().slice(0, 20);
    if (n) { f.name = n; f.umbenannt = true; } else { f.umbenannt = false; }
    fSpeichern(x); gFreundeZeigen(); fBoxZeigen();
  }));
  g.inhalt.querySelectorAll("[data-weg]").forEach(b => b.addEventListener("click", e => {
    e.stopPropagation();
    if (b.dataset.sicher !== "1") { b.dataset.sicher = "1"; b.innerHTML = "<i>✕</i>Wirklich entfernen?"; return; }
    const x = fStand(), id = b.dataset.weg; x.liste = x.liste.filter(f => f.id !== id); fSpeichern(x); fn.conns[id]?.close(); delete fn.conns[id]; gFreundeZeigen();
    fHinweis("Freund entfernt.");
  }));
}

// Beim Laden: wer Freunde hat, ist automatisch online (für Einladungen, Tausch und Geschenke)
// Auch wer selbst noch keine Freunde hat, aber den Tab schon einmal geöffnet (und seinen Code verschickt) hat,
// muss erreichbar sein – sonst kommen Anfragen nie an.
setTimeout(() => { const x = fStand(); if (x.liste.length || x.aktiv || x.anfragen.length) fStarten(); }, 1500);

// ===== Was machen meine Freunde gerade? =====
const F_FENSTER_TUN = {radFenster: "dreht am Glücksrad", matchFenster: "macht den Match-Test", coverFenster: "spielt das Cover-Rätsel", werFenster: "spielt „Wer bin ich?“",
  beweisFenster: "spielt „Beweis vorlegen!“", songFenster: "spielt das Song-Quiz", umf: "stimmt ab", spiel: "spielt Higher or Lower", dle: "spielt Babachu-dle"};
const F_GACHA_TUN = {pack: "öffnet Booster", album: "stöbert im Album", tausch: "ist beim Tauschen", freunde: "schaut in die Freundesliste", futter: "füttert die Katze",
  opfer: "opfert Karten am Opferaltar", sets: "schaut sich Sets an", vitrine: "richtet die Vitrine ein", rang: "schaut die Rangliste an", stile: "sucht Kartenstile aus", ansehen: "schaut sich eine Vitrine an"};
const fOffen = id => document.getElementById(id)?.classList.contains("offen");
function fTaetigkeit() {
  if (document.hidden) return "ist kurz weg";
  if (fn.tausch && !fn.tausch.fertig) return "tauscht Karten";
  if (typeof sc !== "undefined" && sc.laeuft) return sc.modus === "ki" ? `spielt Schach gegen ${sc.gegner?.name || "die KI"}` : `spielt Schach gegen ${sc.namen[1 - sc.ich] || "jemanden"}`;
  if (fOffen("schachFenster")) return "schaut ins Schach";
  if (typeof sl !== "undefined" && sl.laeuft) return `spielt Song-Quiz gegen ${sl.namen[1 - slIch()] || "jemanden"}`;
  if (typeof du !== "undefined" && du.laeuft) return du.modus === "ki" ? `duelliert sich gegen ${du.gegner?.name || "die KI"}` : "ist in einem Live-Duell";
  if (fOffen("duellFenster")) return "baut am Duell-Deck";
  if (fOffen("kspFenster")) return window.kspTun?.() || "spielt ein Kartenspiel";
  if (document.querySelector(".kr.da")) return "ist im Katzenzimmer";
  if (document.querySelector(".pk.offen")) return window.pkTun?.() || "spielt Poker";
  if (document.querySelector(".bj.offen")) return window.bjTun?.() || "spielt Blackjack";
  if (g.el.classList.contains("offen")) return F_GACHA_TUN[g.tab] || "ist im Gacha";
  for (const [id, t] of Object.entries(F_FENSTER_TUN)) if (fOffen(id)) return t;
  if (menu.classList.contains("offen")) return "schaut ins Menü";
  return "ist auf der Startseite";
}
function fTunSenden() {
  const t = fTaetigkeit(); if (t === fn.meinTun) return;
  fn.meinTun = t; for (const id of Object.keys(fn.conns)) fSenden(id, {t: "tun", text: t});
}
setInterval(fTunSenden, 2000);
document.addEventListener("visibilitychange", fTunSenden);
document.addEventListener("click", () => setTimeout(fTunSenden, 300));

const fVorZeit = ms => { const m = Math.round((Date.now() - ms) / 60000); if (m < 1) return "gerade eben"; if (m < 60) return `vor ${m} Min.`; const h = Math.round(m / 60); if (h < 24) return `vor ${h} Std.`; const t = Math.round(h / 24); return t === 1 ? "gestern" : `vor ${t} Tagen`; };
// Auf- und Zugeklappt-Zustand der Kästen auf der Startseite (bleibt pro Browser gespeichert)
const fKlapp = (k, d) => { const x = lsGet("seiteKlapp", {}) || {}; return k in x ? !!x[k] : d; };
const fKlappSetzen = (k, v) => lsSet("seiteKlapp", {...(lsGet("seiteKlapp", {}) || {}), [k]: !!v});
function fBoxZeigen() {
  const box = document.getElementById("freundeBox"); if (!box) return;
  const me = fStand(), offen = fKlapp("freunde", true);
  const rahmen = (klein, inhalt) => `<details class="seite-klapp"${offen ? " open" : ""}><summary><h2>Freunde ${klein ? `<small>${klein}</small>` : ""}</h2></summary><div class="fb-inhalt">${inhalt}</div></details>`;
  if (!me.liste.length) {
    box.innerHTML = rahmen("", `<p class="fb-leer">Sammelt zusammen Karten, tauscht und duelliert euch! Dein Freundescode: <b>${fCode(me.id)}</b></p>
      <button type="button" class="fb-knopf" data-fb>Freunde hinzufügen</button>`);
  } else {
    const liste = [...me.liste].sort((a, b) => fOnline(b.id) - fOnline(a.id) || (b.zuletzt || 0) - (a.zuletzt || 0));
    const n = liste.filter(f => fOnline(f.id)).length;
    box.innerHTML = rahmen(n ? `${n} online` : fn.status === "laedt" ? "verbinde …" : "niemand online", `
      <ul class="fb-liste">${liste.slice(0, 10).map(f => { const on = fOnline(f.id);
        return `<li><button type="button" data-fb data-fb-id="${esc(f.id)}" class="${on ? "an" : ""}" title="Profil von ${esc(f.name)} öffnen"><span class="pb-mit-punkt">${pbHTML(pbPruefen(f.bild), 34, f.name)}<span class="f-punkt${on ? " an" : ""}"></span></span><span class="fb-text"><b>${esc(f.name)}</b>
          <small>${on ? esc(fn.tun[f.id] || "ist online") : f.zuletzt ? `zuletzt online ${fVorZeit(f.zuletzt)}` : "offline"}</small></span></button></li>`; }).join("")}</ul>
      ${me.anfragen.length ? `<button type="button" class="fb-knopf" data-fb>${me.anfragen.length} Freundschaftsanfrage${me.anfragen.length > 1 ? "n" : ""} ansehen</button>` : ""}`);
  }
  const d = box.querySelector("details"); d.addEventListener("toggle", () => fKlappSetzen("freunde", d.open));
  // Freund angetippt → direkt sein Profil (nicht die zuletzt offene Ansicht); sonst die Freundesliste
  box.querySelectorAll("[data-fb]").forEach(b => b.addEventListener("click", () => {
    const id = b.dataset.fbId || null;
    fn.ansicht = id; fn.bildEditor = null;
    if (id) fSenden(id, {t: "profil?"});
    gachaOeffnen("freunde");
  }));
}
fBoxZeigen();
setInterval(() => { if (!document.hidden) fBoxZeigen(); }, 20000);
gLaden().then(fBoxZeigen).catch(() => {});

// ===== Eigenes Profil (Gacha-Bereich „Profil“) =====
function gProfilZeigen() {
  const me = fStand(), s = gStand();
  if (!me.aktiv) { me.aktiv = true; fSpeichern(me); fStarten(); }
  if (fn.bildEditor) return gProfilbildZeigen();
  const p = fMeinProfil(), vit = (s.vitrine || []).filter(e => g.nachId[e.id]);
  const online = me.liste.filter(f => fOnline(f.id)).length;
  g.inhalt.innerHTML = `<div class="f-profil mein-profil">
    <div class="f-ich-kopf"><button type="button" class="pb-knopf" id="pfBild" title="Profilbild ändern">${pbHTML(pbPruefen(me.bild), 96, fName())}<span>✎</span></button>
      <div class="pf-name"><label>Dein Name<input id="pfName" maxlength="20" value="${esc(fName())}" placeholder="Name für Freunde & Rangliste"></label>
        <button type="button" class="pb-link" id="pfBild2">${me.bild ? "Profilbild ändern" : "Profilbild aus einer Karte machen"}</button></div></div>
    <div class="f-werte"><div><b>${p.karten}</b><small>von ${g.karten.length} Karten</small></div><div><b>${p.shiny}</b><small>Shinys</small></div><div><b>${p.sets}</b><small>Sets fertig</small></div><div><b>${p.siege} : ${p.niederlagen}</b><small>Duelle (S : N)</small></div></div>
    <div class="pf-zeile"><div><h4>Freundescode</h4><div class="f-code klein">${fCode(me.id)}</div></div>
      <div class="g-knoepfe"><button type="button" id="pfKopie">Code kopieren</button><button type="button" class="grau" id="pfFreunde">Freunde (${online} online)</button><button type="button" class="grau" id="pfZimmer">🏠 Mein Zimmer</button></div></div>
    <h4>Meine Vitrine</h4>${vit.length ? `<div class="reihe f-vitrine">${vit.map(e => karteHTML(g.nachId[e.id], {shiny: e.shiny})).join("")}</div>` : '<p class="info-text">Noch nichts ausgestellt.</p>'}
    <div class="g-knoepfe" style="justify-content:flex-start"><button type="button" class="grau" id="pfVitrine">Vitrine bearbeiten</button></div>
    <h4>Meine Top 4</h4>${typeof mtHat === "function" && mtHat(p.top) ? mtHTML(p.top) : '<p class="info-text">Noch keine Top 4 eingetragen.</p>'}
    <div class="g-knoepfe" style="justify-content:flex-start"><button type="button" class="grau" data-mt-bearbeiten>Top 4 bearbeiten</button></div>
    ${typeof animangaProfilHTML === "function" ? animangaProfilHTML(p.manga, p.anime) || `<h4>🎌 Animanga</h4><p class="info-text">Noch nichts im Regal. <button type="button" class="pb-link" data-haupt-tab="manga">Zum Animanga-Tab</button></p>` : ""}
    ${typeof erfolgeHTML === "function" ? (erfolgePruefen(), `<h4>Erfolge <small>${erfolgeFrei().length}/${ERFOLGE.length}</small></h4>${erfolgeHTML(erfolgeFrei(), true)}`) : ""}
    <p class="info-text">Deine Freunde sehen Profilbild, Name, Vitrine, Top 4, Manga- und Anime-Regal (mit Last read/watched), Erfolge und Sammlungsstand.</p></div>`;
  const bildAuf = () => { fn.bildEditor = {b: pbPruefen(me.bild), suche: ""}; gProfilZeigen(); };
  document.getElementById("pfBild").addEventListener("click", bildAuf); document.getElementById("pfBild2").addEventListener("click", bildAuf);
  document.getElementById("pfName").addEventListener("change", e => {
    lsSet("gachaName", e.target.value.trim().slice(0, 20));
    for (const id of Object.keys(fn.conns)) fSenden(id, {t: "hallo", id: me.id, name: fName(), tun: fTaetigkeit(), bild: fStand().bild || null});
    pbKnopfZeigen(); fBoxZeigen();
  });
  document.getElementById("pfKopie").addEventListener("click", async e => { try { await navigator.clipboard.writeText(fCode(me.id)); e.target.textContent = "Kopiert ✓"; } catch { e.target.textContent = fCode(me.id); } });
  document.getElementById("pfFreunde").addEventListener("click", () => gTab("freunde"));
  document.getElementById("pfZimmer").addEventListener("click", () => { gZu(); katzenraumStarten(); });
  document.getElementById("pfVitrine").addEventListener("click", () => gTab("vitrine"));
}
// Profilbild oben links (neben den drei Strichen)
function pbKnopfZeigen() {
  const k = document.getElementById("profilKnopf"); if (!k) return;
  k.innerHTML = pbHTML(pbPruefen(fStand().bild), 44, fName());
}
document.getElementById("profilKnopf")?.addEventListener("click", () => gachaOeffnen("profil"));
pbKnopfZeigen(); gLaden().then(pbKnopfZeigen).catch(() => {});
