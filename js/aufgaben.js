// Tägliche Aufgaben (3 zufällige pro Tag, je +50 ✨) und Erfolge
// Spiele melden Ereignisse mit aufgabeMelden(art, wert, info) – das zählt für beides.

const AUFGABE_LOHN = 50, AUFGABEN_PRO_TAG = 3;
// art: welches Ereignis zählt · max: nur der beste Wert zählt (statt aufsummieren)
const AUFGABEN = [
  {id: "pack", art: "pack", werte: [1, 2, 3], t: n => `Öffne ${n === 1 ? "einen Booster" : n + " Booster"}`},
  {id: "futter", art: "futter", werte: [3, 5, 10], t: n => `Verfüttere ${n} Karten an die Katze`},
  {id: "opfer", art: "opfer", werte: [1], t: () => "Bring ein Opfer am Opferaltar"},
  {id: "duellSpiel", art: "duell", werte: [1, 2], t: n => n === 1 ? "Spiel ein Kartenduell" : `Spiel ${n} Kartenduelle`},
  {id: "duellSieg", art: "duellSieg", werte: [1, 2], t: n => n === 1 ? "Gewinne ein Kartenduell" : `Gewinne ${n} Kartenduelle`},
  {id: "schachSpiel", art: "schach", werte: [1], t: () => "Spiel eine Partie Schach"},
  {id: "schachSieg", art: "schachSieg", werte: [1], t: () => "Gewinne eine Partie Schach"},
  {id: "schachKarten", art: "schachKarten", werte: [1], t: () => "Spiel eine Partie Karten-Schach"},
  {id: "songPunkte", art: "songPunkte", max: true, werte: [3000, 4500, 6000], t: n => `Schaff ${n} Punkte in einer Runde Song-Quiz`},
  {id: "songRunden", art: "song", werte: [1, 2, 3], t: n => n === 1 ? "Spiel eine Runde Song-Quiz" : `Spiel ${n} Runden Song-Quiz`},
  {id: "dle", art: "dle", werte: [1], t: () => "Löse ein Babachu-dle"},
  {id: "hol", art: "hol", max: true, werte: [5, 8, 12], t: n => `Schaff eine Serie von ${n} bei Higher or Lower`},
  {id: "raetsel", art: "raetsel", werte: [2, 3, 5], t: n => `Löse ${n} Rätsel (Cover oder Wer bin ich?)`}
];
const heuteTag = () => new Date().toLocaleDateString("de-DE");
function aufgabenStand() {
  const x = lsGet("aufgaben", {});
  if (x.tag !== heuteTag()) {   // neuer Tag: neue zufällige Aufgaben
    const pool = mischen(AUFGABEN.slice()), liste = [], arten = new Set();
    for (const a of pool) { if (liste.length >= AUFGABEN_PRO_TAG) break; const grob = a.art.replace(/Sieg|Punkte|Karten/, ""); if (arten.has(grob)) continue; arten.add(grob); liste.push({id: a.id, n: a.werte[Math.floor(Math.random() * a.werte.length)], stand: 0, abgeholt: false}); }
    const gestern = new Date(Date.now() - 864e5).toLocaleDateString("de-DE");
    x.serie = x.tag === gestern && x.alleFertig ? (x.serie || 0) : 0;   // Serie reißt, wenn gestern nicht alles erledigt wurde
    Object.assign(x, {tag: heuteTag(), liste, alleFertig: false});
    lsSet("aufgaben", x);
  }
  return x;
}
const aufgabeDef = id => AUFGABEN.find(a => a.id === id);
// Ereignis melden: art z. B. "pack", wert = Anzahl bzw. Punkte
function aufgabeMelden(art, wert = 1, info = {}) {
  const x = aufgabenStand(); let neuFertig = null;
  for (const a of x.liste) {
    const d = aufgabeDef(a.id); if (!d || d.art !== art) continue;
    const vorher = a.stand >= a.n;
    a.stand = d.max ? Math.max(a.stand, wert) : a.stand + wert;
    if (!vorher && a.stand >= a.n) neuFertig = d.t(a.n);
  }
  lsSet("aufgaben", x);
  // Zähler für Erfolge
  const e = erfolgeStand();
  e.z[art] = (e.z[art] || 0) + (["songPunkte", "hol"].includes(art) ? 0 : wert);
  if (["songPunkte", "hol"].includes(art)) e.z[art + "Max"] = Math.max(e.z[art + "Max"] || 0, wert);
  for (const [k, v] of Object.entries(info)) if (v) e.z[k] = (e.z[k] || 0) + 1;
  lsSet("erfolge", e);
  if (neuFertig) meldungZeigen("📅 Aufgabe erfüllt!", neuFertig + ` – hol dir +${AUFGABE_LOHN} ✨ ab.`);
  aufgabenZeigen(); erfolgePruefen();
}
function aufgabeAbholen(i) {
  const x = aufgabenStand(), a = x.liste[i]; if (!a || a.abgeholt || a.stand < a.n) return;
  a.abgeholt = true;
  const st = gStand(); st.staub += AUFGABE_LOHN; gSpeichern(st);
  if (x.liste.every(y => y.abgeholt) && !x.alleFertig) { x.alleFertig = true; x.serie = (x.serie || 0) + 1; }
  lsSet("aufgaben", x);
  try { gLeisteZeigen(); } catch {}
  aufgabenZeigen(); erfolgePruefen();
}
function aufgabenZeigen() {
  const el = document.getElementById("aufgabenBox"); if (!el) return;
  const x = aufgabenStand(), jetzt = new Date(), mitternacht = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + 1), std = Math.ceil((mitternacht - jetzt) / 36e5);
  el.innerHTML = `<div class="ab-kopf"><h3>📅 Tägliche Aufgaben</h3><small>${x.serie ? `🔥 ${x.serie} ${x.serie === 1 ? "Tag" : "Tage"} in Folge · ` : ""}neue in ${std} Std.</small></div>
    <div class="ab-liste">${x.liste.map((a, i) => { const d = aufgabeDef(a.id); if (!d) return ""; const fertig = a.stand >= a.n, p = Math.min(1, a.stand / a.n);
      return `<div class="ab-aufgabe${a.abgeholt ? " abgeholt" : fertig ? " fertig" : ""}"><span class="ab-text">${esc(d.t(a.n))}</span>
        <span class="ab-balken"><i style="width:${p * 100}%"></i></span><small>${d.max ? (fertig ? "geschafft" : `bisher ${a.stand}`) : `${Math.min(a.stand, a.n)}/${a.n}`}</small>
        ${a.abgeholt ? '<span class="ab-ok">✓</span>' : fertig ? `<button type="button" data-aufgabe="${i}">+${AUFGABE_LOHN} ✨</button>` : `<span class="ab-lohn">+${AUFGABE_LOHN} ✨</span>`}</div>`; }).join("")}</div>`;
}
document.addEventListener("click", e => { const b = e.target.closest("[data-aufgabe]"); if (b) aufgabeAbholen(+b.dataset.aufgabe); });

// ----- Kleine Meldung oben rechts -----
function meldungZeigen(titel, text) {
  if (typeof meldung === "function") return meldung(text, {titel, icon: "🏆", farbe: "#ffe27a", dauer: 5000});
  let box = document.getElementById("meldungen");
  if (!box) { box = document.createElement("div"); box.id = "meldungen"; box.setAttribute("aria-live", "polite"); document.body.appendChild(box); }
  const m = document.createElement("div"); m.className = "meldung-toast";
  m.innerHTML = `<b>${esc(titel)}</b><span>${esc(text)}</span>`;
  box.appendChild(m);
  setTimeout(() => { m.classList.add("weg"); setTimeout(() => m.remove(), 400); }, 5000);
}

// ===== Erfolge =====
const erfolgeStand = () => ({z: {}, frei: {}, ...lsGet("erfolge", {})});
// k = Kontext (wird beim Prüfen einmal gebaut)
const ERFOLGE = [
  {id: "pack1", s: "📦", n: "Erster Booster", t: "Öffne deinen ersten Booster.", ok: k => k.z.pack >= 1},
  {id: "pack100", s: "🎰", n: "Pack-süchtig", t: "Öffne 100 Booster.", ok: k => k.z.pack >= 100},
  {id: "karten100", s: "🃏", n: "Sammler", t: "Sammle 100 verschiedene Karten.", ok: k => k.verschieden >= 100},
  {id: "halb", s: "📖", n: "Halbe Miete", t: "Sammle die Hälfte aller Karten.", ok: k => k.gesamt && k.verschieden >= k.gesamt / 2},
  {id: "alles", s: "🌈", n: "Komplettist", t: "Sammle jede Karte.", ok: k => k.gesamt && k.verschieden >= k.gesamt},
  {id: "mythisch", s: "💗", n: "Mythos", t: "Zieh deine erste mythische Karte.", ok: k => k.mythisch >= 1},
  {id: "shiny", s: "✦", n: "Glitzer", t: "Zieh deine erste Shiny-Karte.", ok: k => k.shiny >= 1},
  {id: "set1", s: "🏅", n: "Set-Anfänger", t: "Vervollständige ein Set.", ok: k => k.sets >= 1},
  {id: "set10", s: "🏆", n: "Set-Meister", t: "Vervollständige 10 Sets.", ok: k => k.sets >= 10},
  {id: "katze", s: "🐟", n: "Katzenfreund", t: "Verfüttere 100 Karten an die Katze.", ok: k => k.gefuettert >= 100},
  {id: "opfer", s: "🕯", n: "Hohepriester", t: "Bring 10 Opfer am Opferaltar.", ok: k => k.z.opfer >= 10},
  {id: "duell1", s: "⚔", n: "Duellant", t: "Gewinne ein Kartenduell.", ok: k => k.spiele.duell.s >= 1},
  {id: "duell25", s: "🗡", n: "Duell-Champion", t: "Gewinne 25 Kartenduelle.", ok: k => k.spiele.duell.s >= 25},
  {id: "richter", s: "⚖", n: "Freispruch", t: "Besiege den Richter im Kartenduell.", ok: k => k.z.richter >= 1},
  {id: "schach1", s: "♞", n: "Schachmatt!", t: "Gewinne eine Partie Schach.", ok: k => k.spiele.schach.s >= 1},
  {id: "schach25", s: "♛", n: "Großmeister", t: "Gewinne 25 Partien Schach.", ok: k => k.spiele.schach.s >= 25},
  {id: "engel", s: "😇", n: "Gefallener Engel", t: "Besiege die Unschuldige im Schach.", ok: k => k.z.unschuldige >= 1},
  {id: "bauer", s: "♟", n: "Bauernschlau", t: "Setz mit einem Bauern matt.", ok: k => k.z.bauernmatt >= 1},
  {id: "song5000", s: "🎵", n: "Ohrwurm", t: "Schaff 5000 Punkte in einer Runde Song-Quiz.", ok: k => k.songBest >= 5000},
  {id: "artists10", s: "🎧", n: "Musiklexikon", t: "Spiel Song-Quiz mit 10 verschiedenen Artists.", ok: k => k.artists >= 10},
  {id: "dle10", s: "🟩", n: "dle-Profi", t: "Löse 10 Babachu-dles.", ok: k => k.z.dle >= 10},
  {id: "hol15", s: "📈", n: "Höhenflug", t: "Schaff eine Serie von 15 bei Higher or Lower.", ok: k => k.z.holMax >= 15},
  {id: "raetsel25", s: "🔍", n: "Detektiv", t: "Löse 25 Rätsel.", ok: k => k.z.raetsel >= 25},
  {id: "freund1", s: "👋", n: "Gesellig", t: "Füge einen Freund hinzu.", ok: k => k.freunde >= 1},
  {id: "freund5", s: "👥", n: "Beliebt", t: "Habe 5 Freunde.", ok: k => k.freunde >= 5},
  {id: "live", s: "🌍", n: "Live dabei", t: "Spiel eine Live-Partie gegen einen Freund.", ok: k => k.z.live >= 1},
  {id: "fleissig", s: "📅", n: "Fleißig", t: "Erledige 7 Tage in Folge alle täglichen Aufgaben.", ok: k => k.serie >= 7},
  // --- Sammeln ---
  {id: "leg10", s: "🌟", n: "Legendensammler", t: "Besitze 10 verschiedene legendäre Karten.", ok: k => k.leg >= 10},
  {id: "myth10", s: "🔮", n: "Mythenjäger", t: "Besitze 10 verschiedene mythische Karten.", ok: k => k.mythisch >= 10},
  {id: "mythAlle", s: "👑", n: "Olymp", t: "Besitze jede mythische Karte.", ok: k => k.mythGesamt && k.mythisch >= k.mythGesamt},
  {id: "shiny10", s: "💎", n: "Glitzerregen", t: "Besitze 10 verschiedene Shiny-Karten.", ok: k => k.shiny >= 10},
  {id: "muellAlle", s: "🗑", n: "Müllabfuhr", t: "Besitze jede Müll-Rare-Karte.", ok: k => k.muellGesamt && k.muell >= k.muellGesamt},
  {id: "pack500", s: "🎁", n: "Pack-Legende", t: "Öffne 500 Booster.", ok: k => k.z.pack >= 500},
  {id: "nachteule", s: "🦉", n: "Nachteule", t: "Öffne einen Booster zwischen 0 und 4 Uhr nachts.", ok: k => k.z.nacht >= 1},
  {id: "staub1000", s: "✨", n: "Sternenstaub-König", t: "Habe 1000 ✨ Sternenstaub auf einmal.", ok: k => k.staub >= 1000},
  {id: "stil5", s: "🎨", n: "Modezar", t: "Besitze 5 gekaufte Karten- oder Brettstile.", ok: k => k.stile >= 5},
  {id: "set25", s: "📚", n: "Bibliothekar", t: "Vervollständige 25 Sets.", ok: k => k.sets >= 25},
  {id: "opfer50", s: "🔥", n: "Kultführer", t: "Bring 50 Opfer am Opferaltar.", ok: k => k.z.opfer >= 50},
  // --- Profil & Freunde ---
  {id: "vitrine6", s: "🖼", n: "Kurator", t: "Stell 6 Karten in deine Vitrine.", ok: k => k.vitrine >= 6},
  {id: "profilbild", s: "🪞", n: "Gesicht zeigen", t: "Mach dir ein Profilbild aus einer Karte.", ok: k => k.bild},
  {id: "top4", s: "4️⃣", n: "Geschmackssache", t: "Trag deine eigenen Top 4 ein.", ok: k => k.top4},
  {id: "freund10", s: "🎉", n: "Netzwerker", t: "Habe 10 Freunde.", ok: k => k.freunde >= 10},
  {id: "tausch", s: "🤝", n: "Händler", t: "Schließ einen Tausch mit einem Freund ab.", ok: k => k.z.tausch >= 1},
  {id: "geschenk", s: "🎀", n: "Großzügig", t: "Verschenk Karten an einen Freund.", ok: k => k.z.geschenk >= 1},
  {id: "live10", s: "🏟", n: "Live-Champion", t: "Gewinne 10 Live-Spiele gegen Freunde.", ok: k => k.z.liveSieg >= 10},
  // --- Spiele ---
  {id: "duell100", s: "🛡", n: "Duell-Veteran", t: "Spiel 100 Kartenduelle.", ok: k => k.z.duell >= 100},
  {id: "duellSerie5", s: "⚡", n: "Unaufhaltsam", t: "Gewinne 5 Kartenduelle hintereinander.", ok: k => k.z.duellSerieMax >= 5},
  {id: "schach50", s: "♜", n: "Schach-Veteran", t: "Spiel 50 Partien Schach.", ok: k => k.z.schach >= 50},
  {id: "schachSerie5", s: "♚", n: "Siegesserie", t: "Gewinne 5 Partien Schach hintereinander.", ok: k => k.z.schachSerieMax >= 5},
  {id: "blitz", s: "⏱", n: "Blitzschach", t: "Gewinne eine 5-Minuten-Live-Partie.", ok: k => k.z.blitz >= 1},
  {id: "songPerfekt", s: "💯", n: "Perfektes Gehör", t: "Erkenne alle 10 Songs einer Runde Song-Quiz.", ok: k => k.z.perfekt >= 1},
  {id: "song8000", s: "🎤", n: "Superstar", t: "Schaff 8000 Punkte in einer Runde Song-Quiz.", ok: k => k.songBest >= 8000},
  {id: "artists25", s: "🌍", n: "Weltmusik", t: "Spiel Song-Quiz mit 25 verschiedenen Artists.", ok: k => k.artists >= 25},
  {id: "dle7", s: "📆", n: "dle-Serie", t: "Schaff eine 7er-Serie beim Babachu-dle.", ok: k => k.dleBeste >= 7},
  {id: "hol30", s: "🚀", n: "Ab in den Orbit", t: "Schaff eine Serie von 30 bei Higher or Lower.", ok: k => k.z.holMax >= 30},
  {id: "serie30", s: "🗓", n: "Eiserner Wille", t: "Erledige 30 Tage in Folge alle täglichen Aufgaben.", ok: k => k.serie >= 30},
  {id: "taxiKatzen", s: "🐈", n: "Katzenflüsterer", t: "Sag im Volvo-Taxi allen Katzen in Tübingen Hallo.", ok: () => lsGet("vrKatzenAlle", false) === true},
  {id: "taxiPfoten", s: "🐾", n: "Über den Dächern", t: "Sammle im Volvo-Taxi alle goldenen Pfoten über Tübingen.", ok: () => lsGet("vrPfotenAlle", false) === true},
  {id: "kampfSieg", s: "🥊", n: "Straßenkater", t: "Gewinne im Straßenkampf deine erste Schlägerei.", ok: () => lsGet("kampfErsterSieg", false) === true},
  {id: "kampfBosse", s: "👑", n: "Herr der Straßen", t: "Besiege im Straßenkampf alle vier Bosse von Tübingen.", ok: () => lsGet("kampfBosseAlle", false) === true},
  {id: "parkourAlle", s: "🏁", n: "Himmelsstürmer", t: "Schaffe alle Parkour-Level im Volvo-Taxi.", ok: () => lsGet("pkAlle", false) === true},
  {id: "parkourGold", s: "🥇", n: "Goldene Reifen", t: "Hol in jedem Parkour-Level die Goldmedaille.", ok: () => lsGet("pkGold", false) === true},
  {id: "meta40", s: "🏆", n: "Erfolgsjäger", t: "Schalte 40 Erfolge frei.", ok: k => k.frei >= 40}
];
// Siegesserien (Kartenduell, Schach)
function erfolgSerie(name, sieg) {
  const e = erfolgeStand(), k = name + "Serie";
  e.z[k] = sieg ? (e.z[k] || 0) + 1 : 0; e.z[k + "Max"] = Math.max(e.z[k + "Max"] || 0, e.z[k]);
  lsSet("erfolge", e);
}
function erfolgeKontext() {
  const e = erfolgeStand(), s = typeof gStand === "function" ? gStand() : {karten: {}, shiny: {}};
  const ids = Object.keys(s.karten || {}).filter(id => s.karten[id] > 0);
  const karten = typeof g !== "undefined" ? g.karten || [] : [];
  const spiele = typeof rlMeineDaten === "function" ? rlMeineDaten() : {duell: {s: 0}, schach: {s: 0}, song: {}};
  const hat = r => ids.filter(id => g.nachId?.[id]?.r === r).length, gibt = r => karten.filter(c => c.r === r && c.id !== "ORIG:katze").length;
  let dleBeste = 0; for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i); if (key?.startsWith("dle-statistik-")) dleBeste = Math.max(dleBeste, +lsGet(key, {}).beste || 0); }
  return {z: e.z, verschieden: ids.length, gesamt: karten.length, mythisch: hat("mythisch"), mythGesamt: gibt("mythisch"), leg: hat("legendaer"), muell: hat("muell"), muellGesamt: gibt("muell"),
    staub: s.staub || 0, stile: (s.stile || []).length + (s.brettStile || []).length, vitrine: (s.vitrine || []).length, dleBeste, frei: Object.keys(e.frei).length,
    bild: typeof fStand === "function" && !!fStand().bild, top4: typeof mtHat === "function" && typeof mtLaden === "function" && !!mtHat(mtLaden()),
    shiny: Object.values(s.shiny || {}).filter(n => n > 0).length, gefuettert: s.gefuettert || 0,
    sets: (typeof g !== "undefined" && g.sets || []).filter(x => typeof setFertig === "function" && setFertig(s, x)).length,
    spiele, songBest: Math.max(0, ...Object.values(spiele.song || {})), artists: Object.keys(spiele.song || {}).filter(id => id !== "alle").length,
    freunde: typeof fStand === "function" ? fStand().liste.length : 0, serie: lsGet("aufgaben", {}).serie || 0};
}
function erfolgePruefen() {
  if (typeof g === "undefined" || !g.karten?.length) return;
  const e = erfolgeStand(), k = erfolgeKontext(), neu = [];
  for (const x of ERFOLGE) if (!e.frei[x.id]) { let ok = false; try { ok = x.ok(k); } catch {} if (ok) { e.frei[x.id] = Date.now(); neu.push(x); k.frei++; } }
  // Beim allerersten Mal (bestehender Spielstand) still freischalten statt mit Meldungen zu überfluten
  if (e.start && neu.length > 2) meldungZeigen(`🏆 ${neu.length} neue Erfolge!`, neu.map(x => x.n).join(", "));
  else if (e.start) neu.forEach(x => meldungZeigen(`${x.s} Erfolg: ${x.n}`, x.t));
  if (neu.length || !e.start) { e.start = e.start || Date.now(); lsSet("erfolge", e); }
}
const erfolgeFrei = () => Object.keys(erfolgeStand().frei);
// Raster für das Profil (eigene oder die eines Freundes: Liste freigeschalteter IDs)
function erfolgeHTML(frei, eigene) {
  const set = new Set(frei || []);
  const liste = eigene ? ERFOLGE : ERFOLGE.filter(x => set.has(x.id));
  if (!liste.length) return '<p class="info-text">Noch keine Erfolge.</p>';
  return `<div class="ef-raster">${liste.map(x => `<div class="ef${set.has(x.id) ? " frei" : ""}" title="${esc(x.t)}"><i>${x.s}</i><b>${esc(x.n)}</b><small>${esc(x.t)}</small></div>`).join("")}</div>`;
}
setTimeout(() => { aufgabenZeigen(); }, 0);
setInterval(erfolgePruefen, 20000);
setTimeout(erfolgePruefen, 4000);
