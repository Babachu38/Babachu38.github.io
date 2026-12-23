// ===== Blackjack-Turnier =====
// 10 Runden gegen die Bank, gespielt um Credits (jeder startet mit 1.000) – nicht um Sternenstaub.
// Wer nach 10 Runden die meisten Credits hat, gewinnt und bekommt Sternenstaub (einmal am Tag).
// Allein gegen 1–3 KI-Spieler oder online mit bis zu 3 Freunden (die Gastgeberin kann freie Plätze mit KI füllen).
// Regeln: Blackjack zahlt 3:2, die Bank zieht bis 16 und auch auf Soft 17, Verdoppeln mit den ersten 2 Karten,
// einmal Teilen (geteilte Asse bekommen nur noch eine Karte). Online rechnet der Gastgeber; nach einem Abbruch
// kommt man mit demselben Code an seinen Platz (mit seinen Credits) zurück.
(() => {
const BJ_PEER = "babachu38-bj-", CHIPS = [25, 50, 100, 250], START_CREDITS = 1000, RUNDEN = 10;
const ZUG_ZEIT = 30000, SETZ_ZEIT = 25000, WEG_ZEIT = 45000;
const LOHN = {ki: 40, online: 100}, LOHN_TAG = 1;
const KI_NAMEN = [["Mochi", "🐱"], ["Professor Pfote", "🎩"], ["Luna", "🌙"], ["Tiger", "🐯"], ["Krümel", "🍪"], ["Nebel", "🌫"]];
const EL = ["feuer", "licht", "wasser", "finsternis"], RANG_TXT = {11: "J", 12: "Q", 13: "K", 14: "A"};
const rangTxt = r => RANG_TXT[r] || String(r);
const kartenWert = c => c.r === 14 ? 11 : Math.min(10, c.r);
function handWert(karten) {
  let w = 0, asse = 0;
  for (const c of karten) { if (!c) continue; w += kartenWert(c); if (c.r === 14) asse++; }
  while (w > 21 && asse) { w -= 10; asse--; }
  return {w, soft: asse > 0 && w <= 21};
}
const istBJ = karten => karten.length === 2 && handWert(karten).w === 21;
const zahl = n => (+n || 0).toLocaleString("de-DE");

// ---------- Fenster ----------
const fenster = document.createElement("div");
fenster.className = "bj"; fenster.setAttribute("role", "dialog"); fenster.setAttribute("aria-modal", "true"); fenster.setAttribute("aria-label", "Blackjack");
fenster.innerHTML = `<div class="bj-kopf"><b>🃏 Blackjack</b><span class="bj-info" id="bjInfo"></span>
    <span class="bj-staub" id="bjStaub" title="Deine Credits in diesem Spiel" hidden></span>
    <button type="button" class="bj-aufgeben" data-bj-aufgeben hidden>Aufgeben</button>
    <button type="button" class="bj-hilfe-knopf" data-bj-hilfe aria-label="Regeln">?</button><button type="button" class="bj-zu" data-bj-zu aria-label="Schließen">×</button></div>
  <div class="bj-inhalt" id="bjInhalt"></div><div class="bj-hilfe" id="bjHilfe" hidden></div>`;
document.body.appendChild(fenster);
const inhalt = fenster.querySelector("#bjInhalt"), infoEl = fenster.querySelector("#bjInfo"), staubEl = fenster.querySelector("#bjStaub"), hilfeEl = fenster.querySelector("#bjHilfe");
const aufgebenEl = fenster.querySelector("[data-bj-aufgeben]");

// ---------- Deck ----------
function deckBauen() {
  const s = gStand(), deck = [];
  for (const e of EL) {
    const eigen = [], fremd = [];
    for (const k of g.karten) { if (!k.bild) continue; const d = dDef(k.id); if (d?.attr === e) (s.karten[k.id] > 0 ? eigen : fremd).push({k, d}); }
    [...mischen(eigen), ...mischen(fremd)].slice(0, 13).sort((a, b) => a.d.atk - b.d.atk || a.d.leben - b.d.leben || a.k.titel.localeCompare(b.k.titel))
      .forEach(({k}, i) => deck.push({k: k.id, e, r: i + 2}));
  }
  return deck;
}
const kartePruefen = c => c && typeof c.k === "string" && g.nachId[c.k] && EL.includes(c.e) && c.r >= 2 && c.r <= 14 ? {k: c.k, e: c.e, r: Math.floor(c.r)} : null;

// ---------- Spielzustand (nur beim Gastgeber bzw. im KI-Spiel) ----------
let sp = null, sicht = null, timer = null, zugTimer = null;
const net = {peer: null, conns: [], rolle: null, code: "", zuletzt: new Map(), lobby: [], kiPlaetze: 0, ich: 0, hostZuletzt: 0};
function log(t) { sp.log.unshift(t); sp.log.length = Math.min(sp.log.length, 8); }
function ziehe() { if (!sp.shoe.length) { sp.shoe = mischen([...deckBauen(), ...deckBauen()]); log("🔀 Neu gemischt"); } return sp.shoe.pop(); }

function spielStarten(modus, menschen, kiAnzahl) {
  clearTimeout(timer); clearTimeout(zugTimer);
  const spieler = menschen.map((m, i) => ({name: m.name, bild: m.bild || null, key: m.key || "", conn: m.conn || null, ki: false, idx: i}));
  mischen(KI_NAMEN).slice(0, kiAnzahl).forEach(([n, emo]) => spieler.push({name: n, emoji: emo, ki: true, mut: .6 + Math.random() * .8, idx: spieler.length}));
  spieler.forEach(p => { p.credits = START_CREDITS; spielerLeeren(p); });
  sp = {id: Math.random().toString(36).slice(2, 8), modus, runde: 0, log: [], shoe: mischen([...deckBauen(), ...deckBauen()]), bank: {karten: [], verdeckt: true}, spieler, fertig: false};
  log(`Neues Turnier: ${RUNDEN} Runden, jeder startet mit ${zahl(START_CREDITS)} Credits.`);
  neueRunde();
}
function spielerLeeren(p) { Object.assign(p, {einsatz: 0, bereit: false, aussetzen: false, haende: [], netto: 0}); }
const teilnehmer = () => sp.spieler.filter(p => p.haende.length);
const imSpiel = p => p.credits > 0 && !p.weg;
function neueRunde() {
  clearTimeout(timer); clearTimeout(zugTimer);
  const noch = sp.spieler.filter(p => p.credits > 0);
  if (sp.runde >= RUNDEN || noch.length === 0 || (sp.spieler.length > 1 && noch.length === 1 && sp.runde > 0) || !sp.spieler.some(p => !p.ki && !p.weg)) return spielEnde();
  sp.runde++; sp.rundeId = sp.id + ":" + sp.runde; sp.phase = "setzen"; sp.amZug = null;
  sp.bank = {karten: [], verdeckt: true};
  sp.spieler.forEach(spielerLeeren);
  sp.spieler.forEach(p => { if (!imSpiel(p)) { p.bereit = true; p.aussetzen = true; } });
  if (sp.shoe.length < 30) { sp.shoe = mischen([...deckBauen(), ...deckBauen()]); log("🔀 Der Kartenschlitten wird neu gemischt"); }
  if (sp.runde === RUNDEN) log("🔔 Letzte Runde!");
  const menschen = sp.spieler.filter(p => !p.ki && imSpiel(p)).length;
  sp.setzBis = sp.modus === "online" && menschen > 1 ? Date.now() + SETZ_ZEIT : 0;
  if (sp.setzBis) timer = setTimeout(setzenEnde, SETZ_ZEIT + 300);
  sp.spieler.filter(p => p.ki && imSpiel(p)).forEach(p => setTimeout(() => kiSetzen(p.idx), 500 + Math.random() * 1400));
  verteilen();
}
function setzen(i, betrag) {
  const p = sp?.spieler[i]; betrag = Math.floor(+betrag);
  if (!p || sp.phase !== "setzen" || p.bereit || !(betrag > 0) || betrag > p.credits || !(CHIPS.includes(betrag) || betrag === p.credits)) return false;
  p.einsatz = betrag; p.credits -= betrag; p.bereit = true; p.aussetzen = false;
  pruefeStart(); return true;
}
function aussetzen(i) {
  const p = sp?.spieler[i]; if (!p || sp.phase !== "setzen" || p.bereit) return false;
  p.aussetzen = true; p.bereit = true; p.einsatz = 0;
  pruefeStart(); return true;
}
function pruefeStart() {
  const da = sp.spieler.filter(p => !p.weg);
  if (da.every(p => p.bereit)) { if (sp.spieler.some(p => p.einsatz > 0)) return austeilen(); return niemandSetzt(); }
  verteilen();
}
function setzenEnde() {
  if (!sp || sp.phase !== "setzen") return;
  sp.spieler.forEach(p => { if (!p.bereit) { p.aussetzen = true; p.bereit = true; } });
  if (sp.spieler.some(p => p.einsatz > 0)) austeilen(); else niemandSetzt();
}
// Alle setzen aus: die Runde zählt trotzdem (sonst könnte man das Turnier endlos hinauszögern)
function niemandSetzt() { clearTimeout(timer); log("Niemand hat gesetzt – Runde übersprungen."); sp.phase = "ergebnis"; sp.naechsteBis = Date.now() + 1500; verteilen(); timer = setTimeout(neueRunde, 1500); }
function austeilen() {
  clearTimeout(timer);
  sp.phase = "spielen"; sp.setzBis = 0;
  const mit = sp.spieler.filter(p => p.einsatz > 0);
  mit.forEach(p => { p.haende = [{karten: [], einsatz: p.einsatz, status: "", fertig: false}]; });
  for (let r = 0; r < 2; r++) { mit.forEach(p => p.haende[0].karten.push(ziehe())); sp.bank.karten.push(ziehe()); }
  log(`Runde ${sp.runde}: ${mit.map(p => `${p.name} ${p.einsatz}`).join(", ")}`);
  if (kartenWert(sp.bank.karten[0]) >= 10 && istBJ(sp.bank.karten)) {
    sp.bank.verdeckt = false; log("😱 Die Bank hat Blackjack!");
    mit.forEach(p => { const h = p.haende[0]; h.fertig = true; h.status = istBJ(h.karten) ? "bj" : "stand"; });
    verteilen(); timer = setTimeout(abrechnen, 1200); return;
  }
  mit.forEach(p => { const h = p.haende[0]; if (istBJ(h.karten)) { h.status = "bj"; h.fertig = true; log(`🎉 ${p.name} hat Blackjack!`); } });
  weiter();
}
function naechsterZug() {
  for (const p of sp.spieler) for (let h = 0; h < p.haende.length; h++) if (!p.haende[h].fertig) return {s: p.idx, h};
  return null;
}
function weiter() {
  sp.amZug = naechsterZug();
  if (!sp.amZug) { verteilen(); timer = setTimeout(bankSpielt, 700); return; }
  verteilen(); zugStarten();
}
function zugStarten() {
  clearTimeout(zugTimer);
  const z = sp.amZug, p = z && sp.spieler[z.s]; if (!p) return;
  sp.zugBis = Date.now() + ZUG_ZEIT;
  if (p.ki) { zugTimer = setTimeout(() => kiZug(p.idx), 800 + Math.random() * 900); return; }
  if (p.weg) { zugTimer = setTimeout(() => aktion(p.idx, "stehen"), 500); return; }
  if (sp.modus === "online") zugTimer = setTimeout(() => { if (sp?.amZug?.s === p.idx) { log(`⏰ ${p.name}: Zeit abgelaufen – bleibt stehen`); aktion(p.idx, "stehen"); } }, ZUG_ZEIT + 400);
}
const kannTeilen = (p, h) => h && h.karten.length === 2 && p.haende.length === 1 && kartenWert(h.karten[0]) === kartenWert(h.karten[1]) && p.credits >= h.einsatz;
const kannVerdoppeln = (p, h) => h && h.karten.length === 2 && !h.verdoppelt && !(h.split && h.karten[0].r === 14) && p.credits >= h.einsatz;
function aktion(i, art) {
  if (!sp || sp.phase !== "spielen" || !sp.amZug || sp.amZug.s !== i) return false;
  const p = sp.spieler[i], h = p.haende[sp.amZug.h];
  const pruefen = () => { const v = handWert(h.karten).w; if (v > 21) { h.status = "bust"; h.fertig = true; log(`💥 ${p.name} hat sich überkauft (${v})`); } else if (v === 21) { h.status = "stand"; h.fertig = true; } };
  if (art === "ziehen") { h.karten.push(ziehe()); pruefen(); }
  else if (art === "stehen") { h.status = "stand"; h.fertig = true; }
  else if (art === "verdoppeln") {
    if (!kannVerdoppeln(p, h)) return false;
    p.credits -= h.einsatz; h.einsatz *= 2; h.verdoppelt = true; h.karten.push(ziehe()); pruefen(); if (!h.fertig) { h.status = "stand"; h.fertig = true; }
    log(`${p.name} verdoppelt auf ${h.einsatz}`);
  } else if (art === "teilen") {
    if (!kannTeilen(p, h)) return false;
    p.credits -= h.einsatz;
    const zweite = {karten: [h.karten.pop()], einsatz: h.einsatz, status: "", fertig: false, split: true};
    h.split = true; p.haende.push(zweite);
    h.karten.push(ziehe()); zweite.karten.push(ziehe());
    log(`${p.name} teilt`);
    if (h.karten[0].r === 14) { [h, zweite].forEach(x => { x.fertig = true; x.status = handWert(x.karten).w > 21 ? "bust" : "stand"; }); }
    else [h, zweite].forEach(x => { if (handWert(x.karten).w === 21) { x.fertig = true; x.status = "stand"; } });
  } else return false;
  clearTimeout(zugTimer);
  weiter();
  return true;
}
function bankSpielt() {
  sp.phase = "bank"; sp.amZug = null; sp.bank.verdeckt = false;
  const lohntSich = teilnehmer().some(p => p.haende.some(h => h.status !== "bust" && h.status !== "bj"));
  verteilen();
  const schritt = () => {
    const v = handWert(sp.bank.karten);
    if (lohntSich && (v.w < 17 || v.w === 17 && v.soft)) { sp.bank.karten.push(ziehe()); verteilen(); timer = setTimeout(schritt, 850); }
    else abrechnen();
  };
  timer = setTimeout(schritt, 900);
}
function abrechnen() {
  clearTimeout(timer);
  sp.phase = "ergebnis"; sp.amZug = null; sp.bank.verdeckt = false;
  const bv = handWert(sp.bank.karten).w, bankBJ = istBJ(sp.bank.karten);
  for (const p of teilnehmer()) {
    let rein = 0, raus = 0;
    for (const h of p.haende) {
      const pv = handWert(h.karten).w; let aus = 0, erg;
      if (h.status === "bust") erg = "verloren";
      else if (bankBJ) { if (h.status === "bj") { aus = h.einsatz; erg = "push"; } else erg = "verloren"; }
      else if (h.status === "bj") { aus = Math.floor(h.einsatz * 2.5); erg = "blackjack"; }
      else if (bv > 21 || pv > bv) { aus = h.einsatz * 2; erg = "gewonnen"; }
      else if (pv === bv) { aus = h.einsatz; erg = "push"; }
      else erg = "verloren";
      h.ergebnis = erg; h.auszahlung = aus; rein += aus; raus += h.einsatz;
    }
    p.credits += rein; p.netto = rein - raus;
    if (p.credits <= 0) log(`💀 ${p.name} ist pleite`);
  }
  log(`Bank: ${bankBJ ? "Blackjack" : bv > 21 ? `überkauft (${bv})` : bv} · ` + teilnehmer().map(p => `${p.name} ${p.netto > 0 ? "+" : ""}${p.netto}`).join(", "));
  const pause = sp.runde >= RUNDEN ? 3500 : 4200;
  sp.naechsteBis = Date.now() + pause;
  verteilen();
  timer = setTimeout(neueRunde, pause);
}
function spielEnde() {
  clearTimeout(timer); clearTimeout(zugTimer);
  sp.phase = "ende"; sp.fertig = true; sp.amZug = null;
  const max = Math.max(...sp.spieler.map(p => p.credits));
  sp.sieger = max > 0 ? sp.spieler.filter(p => p.credits === max).map(p => p.idx) : [];
  sp.durchAbgang = sp.spieler.some(p => !p.ki && p.weg && p.credits > 0);
  log(sp.sieger.length ? `🏆 ${sp.sieger.map(i => sp.spieler[i].name).join(" & ")} gewinnt mit ${zahl(max)} Credits!` : "Alle sind pleite – die Bank gewinnt.");
  verteilen();
}

// ---------- KI ----------
function kiSetzen(i) {
  const p = sp?.spieler[i]; if (!p || !p.ki || sp.phase !== "setzen" || p.bereit) return;
  const fuehrender = Math.max(...sp.spieler.filter(x => x !== p).map(x => x.credits), 0), rest = RUNDEN - sp.runde;
  let ziel = p.credits * (.06 + Math.random() * .1) * p.mut;
  if (fuehrender > p.credits && rest <= 2) ziel = Math.max(ziel, (fuehrender - p.credits) / 2 + 25);   // hinten liegend gegen Ende: mehr riskieren
  const passend = CHIPS.filter(c => c <= p.credits);
  const betrag = passend.length ? passend.reduce((a, c) => Math.abs(c - ziel) < Math.abs(a - ziel) ? c : a, passend[0]) : p.credits;
  setzen(i, betrag);
}
function kiZug(i) {
  if (!sp || sp.amZug?.s !== i) return;
  const p = sp.spieler[i], h = p.haende[sp.amZug.h];
  let t = tipp(h.karten, sp.bank.karten[0], kannVerdoppeln(p, h), kannTeilen(p, h));
  if (Math.random() < .08 / p.mut) t = handWert(h.karten).w >= 15 ? "stehen" : "ziehen";   // ab und zu menschliche Fehler
  if (!aktion(i, t)) aktion(i, "stehen");
}

// ---------- Ansicht ----------
function sichtFuer(ich) {
  const jetzt = Date.now();
  return {id: sp.id, rundeId: sp.rundeId, ich, modus: sp.modus, code: net.code, phase: sp.phase, runde: sp.runde, runden: RUNDEN, amZug: sp.amZug, log: sp.log,
    fertig: sp.fertig, sieger: sp.sieger || [], durchAbgang: !!sp.durchAbgang, kiZahl: sp.spieler.filter(p => p.ki).length,
    zugRest: sp.amZug ? Math.max(0, sp.zugBis - jetzt) : 0, zugZeit: ZUG_ZEIT, setzRest: sp.setzBis ? Math.max(0, sp.setzBis - jetzt) : 0, setzZeit: SETZ_ZEIT,
    naechsteRest: sp.phase === "ergebnis" ? Math.max(0, sp.naechsteBis - jetzt) : 0,
    bank: {karten: sp.bank.karten.map((c, i) => i === 1 && sp.bank.verdeckt ? null : c), verdeckt: sp.bank.verdeckt},
    spieler: sp.spieler.map(p => ({name: p.name, bild: p.bild, ki: !!p.ki, emoji: p.emoji, weg: !!p.weg, credits: p.credits, einsatz: p.einsatz, bereit: p.bereit, aussetzen: p.aussetzen, netto: p.netto,
      haende: p.haende.map(h => ({karten: h.karten, einsatz: h.einsatz, status: h.status, fertig: h.fertig, split: !!h.split, verdoppelt: !!h.verdoppelt, ergebnis: h.ergebnis || "", auszahlung: h.auszahlung || 0}))}))};
}
const senden = (conn, m) => { if (conn?.open) try { conn.send(m); } catch {} };
function verteilen() {
  if (!sp) return;
  if (sp.modus === "online") sp.spieler.forEach((p, i) => { if (i && p.conn && !p.weg) senden(p.conn, {t: "sicht", s: sichtFuer(i)}); });
  ansichtSetzen(sichtFuer(net.ich));
}
// Ergebnis merken (Statistik) und Sternenstaub für den Turniersieg – einmal am Tag
const belohnt = {};
function ansichtSetzen(s) {
  s.empfangen = Date.now(); sicht = s;
  const me = s.spieler[s.ich];
  if (me && s.phase === "ergebnis" && me.haende.length && me.netto > 0 && rz.jubelRunde !== s.rundeId) { rz.jubelRunde = s.rundeId; rz.jubel = me.netto; }
  if (s.fertig && !belohnt[s.id]) {
    belohnt[s.id] = true;
    const sieg = s.sieger.includes(s.ich), stat = statLaden();
    stat.spiele++; if (sieg) stat.siege++; if (me.credits > stat.besteCredits) stat.besteCredits = me.credits; lsSet("bjStat", stat);
    s.lohnText = "";
    if (sieg) {
      const gegner = s.spieler.length - 1;
      if (gegner < 1) s.lohnText = "Allein am Tisch gibt es keinen Sternenstaub.";
      else if (s.durchAbgang) s.lohnText = "Die anderen haben den Tisch verlassen – dafür gibt es keinen Sternenstaub.";
      else {
        const heute = new Date().toLocaleDateString("de-DE"), t = lsGet("bjTag", {}); if (t.tag !== heute) { t.tag = heute; t.n = 0; }
        const echte = s.spieler.filter(p => !p.ki).length, lohn = echte > 1 ? LOHN.online : LOHN.ki + 20 * (s.kiZahl - 1);
        if (t.n < LOHN_TAG) { t.n++; lsSet("bjTag", t); const st = gStand(); st.staub += lohn; gSpeichern(st); try { gLeisteZeigen(); } catch {} s.lohnText = `+${lohn} ✨ Sternenstaub`; meldung(`+${lohn} ✨ Sternenstaub`, {icon: "🃏", titel: "Blackjack-Turnier gewonnen!"}); }
        else s.lohnText = "Heute gab es schon Sternenstaub – morgen wieder!";
      }
    }
    belohnt[s.id + "t"] = s.lohnText;
  }
  if (s.fertig) s.lohnText = belohnt[s.id + "t"] || "";
  zeichnen();
}
const statLaden = () => ({spiele: 0, siege: 0, besteCredits: 0, ...lsGet("bjStat", {})});
const lohnRest = () => { const t = lsGet("bjTag", {}); return t.tag === new Date().toLocaleDateString("de-DE") ? Math.max(0, LOHN_TAG - (t.n || 0)) : LOHN_TAG; };

// ---------- Zeichnen ----------
const rz = {};
const karteHTML_ = (c, klasse = "") => {
  if (!c) { const st = gStand().rueckStil || "standard"; return `<div class="bj-karte zu ${klasse}"><div class="g-rueck stil-${esc(st)}">${typeof STIL_ZEICHEN !== "undefined" ? STIL_ZEICHEN[st] ?? "" : ""}</div></div>`; }
  const k = g.nachId[c.k], a = D_ATTR[c.e];
  return `<div class="bj-karte ${["feuer", "licht"].includes(c.e) ? "warm" : "kalt"} ${klasse}" style="--c:${a.c}" title="${rangTxt(c.r)} ${esc(a.n)} (zählt ${c.r === 14 ? "1 oder 11" : kartenWert(c)})"><img src="${esc(k?.bild || "")}" alt="" draggable="false"><span class="bj-ecke"><b>${rangTxt(c.r)}</b><i>${a.s}</i></span></div>`;
};
const avatar = (p, gr = 40) => p.ki ? `<span class="bj-ava ki" style="width:${gr}px;height:${gr}px">${p.emoji || "🤖"}</span>` : `<span class="bj-ava">${typeof pbHTML === "function" ? pbHTML(typeof pbPruefen === "function" ? pbPruefen(p.bild) : null, gr, p.name) : "👤"}</span>`;
const wertText = karten => { const v = handWert(karten); return v.w > 21 ? `${v.w}` : v.soft && v.w < 21 ? `${v.w - 10}/${v.w}` : `${v.w}`; };
const ERG = {gewonnen: ["Gewonnen", "gut"], blackjack: ["Blackjack! 3:2", "bj"], push: ["Unentschieden", "push"], verloren: ["Verloren", "schlecht"]};
function kartenReihe(karten, key) {
  const vorher = rz.karten?.[key] ?? 0;
  return karten.map((c, i) => `<span class="bj-k${i >= vorher ? " neu" : ""}" style="--i:${Math.max(0, i - vorher)}">${karteHTML_(c)}</span>`).join("");
}
const platzVon = (s, i) => { const c = s.spieler[i].credits; return 1 + s.spieler.filter(p => p.credits > c).length; };
function zeichnen() {
  const s = sicht; if (!s || !fenster.classList.contains("offen")) return;
  const ich = s.ich, me = s.spieler[ich], neueKarten = {};
  const amZug = s.amZug, meinZug = amZug && amZug.s === ich && s.phase === "spielen";
  infoEl.innerHTML = `${s.fertig ? "Turnier vorbei" : `Runde <b>${s.runde}</b>/${s.runden}`}${s.modus === "online" ? ` · Tisch <b class="bj-code" data-bj-kopie title="Code kopieren">${esc(s.code)}</b>` : ""}`;
  staubEl.hidden = false; staubEl.innerHTML = `🪙 <b>${zahl(me.credits)}</b> <small>Platz ${platzVon(s, ich)}</small>`;
  aufgebenEl.hidden = !(sp && sp.modus === "ki" && !s.fertig);
  const bankKey = s.rundeId + ":bank", bv = handWert(s.bank.karten.filter(Boolean));
  const bankWert = !s.bank.karten.length ? "" : s.bank.verdeckt ? `${handWert([s.bank.karten[0]]).w}` : bv.w > 21 ? `${bv.w} – überkauft!` : istBJ(s.bank.karten) ? "Blackjack" : `${bv.w}`;
  neueKarten[bankKey] = s.bank.karten.length;
  const plaetze = s.spieler.map((p, i) => {
    const dran = amZug && amZug.s === i && s.phase === "spielen", platz = platzVon(s, i);
    const haende = p.haende.map((h, hi) => {
      const key = `${s.rundeId}:${i}:${hi}`; neueKarten[key] = h.karten.length;
      const v = handWert(h.karten), aktiv = dran && amZug.h === hi;
      const badge = h.status === "bust" ? `<em class="bj-wert bust">${v.w} · Überkauft</em>` : h.status === "bj" ? '<em class="bj-wert bjw">Blackjack!</em>' : `<em class="bj-wert${v.w === 21 ? " x21" : ""}">${wertText(h.karten)}</em>`;
      const erg = h.ergebnis ? `<em class="bj-erg ${ERG[h.ergebnis][1]}">${ERG[h.ergebnis][0]}${h.auszahlung - h.einsatz ? ` ${h.auszahlung - h.einsatz > 0 ? "+" : ""}${h.auszahlung - h.einsatz}` : ""}</em>` : "";
      return `<div class="bj-hand${aktiv ? " aktiv" : ""}${h.status === "bust" ? " bust" : ""}${h.ergebnis ? " e-" + h.ergebnis : ""}"><div class="bj-karten">${kartenReihe(h.karten, key)}</div>${badge}
        <span class="bj-einsatz"><i class="bj-chip"></i>${h.einsatz}${h.verdoppelt ? " ×2" : ""}</span>${erg}</div>`;
    }).join("");
    const status = p.weg ? "📴 Verbindung weg" : p.credits <= 0 && !p.haende.length ? "pleite" : s.phase === "setzen" ? (p.aussetzen ? "setzt aus" : p.bereit ? `setzt ${p.einsatz}` : "wählt Einsatz …") : !p.haende.length && !s.fertig ? "setzt aus" : "";
    return `<div class="bj-sitz${i === ich ? " ich" : ""}${dran ? " dran" : ""}${p.weg || p.credits <= 0 && !p.haende.length ? " weg" : ""}${s.fertig && s.sieger.includes(i) ? " sieger" : ""}">
      <div class="bj-haende">${haende || (s.phase === "setzen" && p.bereit && p.einsatz ? `<span class="bj-einsatz gross"><i class="bj-chip"></i>${p.einsatz}</span>` : "")}</div>
      <div class="bj-person">${avatar(p)}<div><b>${esc(p.name)}${i === ich ? " (du)" : ""}</b><span class="bj-credits">🪙 ${zahl(p.credits)}</span>${status ? `<small>${esc(status)}</small>` : ""}</div>
        <i class="bj-platz p${platz}" title="Platz ${platz}">${platz === 1 ? "👑" : platz}</i>${s.phase === "ergebnis" && p.haende.length ? `<span class="bj-netto ${p.netto > 0 ? "gut" : p.netto < 0 ? "schlecht" : ""}">${p.netto > 0 ? "+" : ""}${p.netto}</span>` : ""}</div>
      ${dran ? '<i class="bj-uhr" style="--anteil:1"></i>' : ""}</div>`;
  }).join("");
  const mitte = s.fertig ? `<p class="bj-mitte-t">🏁 Turnier beendet</p>` : s.phase === "setzen" ? `<p class="bj-mitte-t">${s.runde === s.runden ? "🔔 Letzte Runde – Einsätze, bitte!" : "Einsätze, bitte! 🪙"}</p>` : s.phase === "bank" ? `<p class="bj-mitte-t">Die Bank zieht …</p>`
    : s.phase === "ergebnis" ? `<p class="bj-mitte-t" id="bjNaechste">Nächste Runde gleich …</p>` : `<ul class="bj-log">${s.log.slice(0, 2).map(t => `<li>${esc(t)}</li>`).join("")}</ul>`;
  inhalt.innerHTML = `<div class="bj-runden" aria-label="Runde ${s.runde} von ${s.runden}">${Array.from({length: s.runden}, (_, i) => `<i class="${i + 1 < s.runde || s.fertig ? "fertig" : i + 1 === s.runde ? "jetzt" : ""}"></i>`).join("")}</div>
    <div class="bj-tisch">
      <div class="bj-bank"><span class="bj-bank-titel">Bank</span><div class="bj-karten">${kartenReihe(s.bank.karten, bankKey)}</div>${bankWert ? `<em class="bj-wert${bv.w > 21 && !s.bank.verdeckt ? " bust" : ""}">${bankWert}</em>` : ""}</div>
      <div class="bj-regel">BLACKJACK ZAHLT 3 : 2 · BANK ZIEHT BIS 16 UND AUF SOFT 17</div>
      <div class="bj-mitte">${mitte}</div>
      <div class="bj-plaetze n${s.spieler.length}">${plaetze}</div>
    </div>${s.fertig ? endeHTML(s) : leisteHTML(s, me, meinZug)}`;
  rz.karten = neueKarten;
  if (rz.jubel) { const j = rz.jubel; rz.jubel = 0; jubeln(j); }
  uhrTick();
}
function leisteHTML(s, me, meinZug) {
  if (s.phase === "setzen") {
    if (me.bereit) return `<div class="bj-leiste"><div class="bj-warte">${me.credits <= 0 && !me.einsatz ? "Du bist pleite – schau zu, wer gewinnt." : me.aussetzen ? "Du setzt diese Runde aus." : `Du setzt <b>${me.einsatz} Credits</b>.`} ${s.spieler.some(p => !p.bereit && !p.weg) ? "Warte auf die anderen<span class=\"bj-punkte\"></span>" : ""}${s.setzRest ? ' <span class="bj-zeit" id="bjSetzZeit"></span>' : ""}</div></div>`;
    const moeglich = CHIPS.filter(c => c <= me.credits), alles = me.credits;
    const letzter = lsGet("bjEinsatz", 50), wahl = rz.wahl === "alles" ? alles : moeglich.includes(rz.wahl) ? rz.wahl : moeglich.includes(letzter) ? letzter : moeglich.at(-1) || alles;
    const rest = s.runden - s.runde + 1;
    return `<div class="bj-leiste"><div class="bj-aktionen setzen">
      <div class="bj-zuginfo"><b>Wie viel setzt du?</b><span>Du hast <b>${zahl(me.credits)}</b> Credits · Platz ${platzVon(s, s.ich)} · noch ${rest} ${rest === 1 ? "Runde" : "Runden"}</span>${s.setzRest ? '<span class="bj-zeit" id="bjSetzZeit"></span>' : ""}</div>
      <div class="bj-chips">${CHIPS.map(v => `<button type="button" class="bj-chip-knopf c${v}${v === wahl && rz.wahl !== "alles" ? " an" : ""}" data-bj-wahl="${v}" ${me.credits < v ? "disabled" : ""}><span>${v}</span></button>`).join("")}
        <button type="button" class="bj-chip-knopf call${rz.wahl === "alles" || !moeglich.length ? " an" : ""}" data-bj-wahl="alles" title="Alle Credits setzen"><span>ALL<br>IN</span></button></div>
      <div class="bj-knopfreihe"><button type="button" class="bj-haupt" data-bj-setzen>🃏 ${zahl(wahl)} setzen & Karten geben <kbd>Enter</kbd></button>${s.spieler.length > 1 ? '<button type="button" class="bj-grau" data-bj-aussetzen>Aussetzen</button>' : ""}</div></div></div>`;
  }
  if (meinZug) {
    const h = me.haende[s.amZug.h];
    const teilen = h.karten.length === 2 && me.haende.length === 1 && kartenWert(h.karten[0]) === kartenWert(h.karten[1]);
    const doppelt = h.karten.length === 2 && !h.verdoppelt && !(h.split && h.karten[0].r === 14);
    const geld = me.credits >= h.einsatz, tippAn = lsGet("bjTipps", true), t = tippAn ? tipp(h.karten, s.bank.karten[0], doppelt && geld, teilen && geld) : "";
    return `<div class="bj-leiste"><div class="bj-aktionen">
      <div class="bj-zuginfo"><b>Du bist dran!</b><span>Deine Hand: <b>${wertText(h.karten)}</b>${me.haende.length > 1 ? ` (Hand ${s.amZug.h + 1}/2)` : ""} · Bank zeigt <b>${handWert([s.bank.karten[0]]).w}</b></span>${s.modus === "online" ? '<span class="bj-zeitbalken" style="--anteil:1"><i></i></span>' : ""}</div>
      <div class="bj-knopfreihe">
        <button type="button" class="bj-ziehen${t === "ziehen" ? " tipp" : ""}" data-bj-akt="ziehen" title="Noch eine Karte">➕ Ziehen <kbd>H</kbd></button>
        <button type="button" class="bj-stehen${t === "stehen" ? " tipp" : ""}" data-bj-akt="stehen" title="Keine Karte mehr">✋ Stehen <kbd>S</kbd></button>
        ${doppelt ? `<button type="button" class="bj-doppeln${t === "verdoppeln" ? " tipp" : ""}" data-bj-akt="verdoppeln" ${geld ? "" : "disabled"} title="Einsatz verdoppeln, genau eine Karte">✖2 Verdoppeln <small>+${h.einsatz}</small> <kbd>D</kbd></button>` : ""}
        ${teilen ? `<button type="button" class="bj-teilen${t === "teilen" ? " tipp" : ""}" data-bj-akt="teilen" ${geld ? "" : "disabled"} title="Zwei Hände daraus machen">✂ Teilen <small>+${h.einsatz}</small> <kbd>P</kbd></button>` : ""}
      </div>
      <label class="bj-tipp-schalter"><input type="checkbox" data-bj-tipps ${tippAn ? "checked" : ""}> 💡 Tipp anzeigen${t ? `: <b>${{ziehen: "Ziehen", stehen: "Stehen", verdoppeln: "Verdoppeln", teilen: "Teilen"}[t]}</b>` : ""}</label>
    </div></div>`;
  }
  const t = s.phase === "bank" ? "Die Bank deckt auf und zieht …" : s.phase === "ergebnis" ? (me.haende.length ? (me.netto > 0 ? `🎉 Du gewinnst <b>+${me.netto} Credits</b>!` : me.netto < 0 ? `Diesmal verloren (${me.netto} Credits).` : "Unentschieden – du bekommst deinen Einsatz zurück.") : "Runde vorbei.")
    : !me.haende.length ? "Du setzt diese Runde aus – gleich geht's weiter." : s.amZug ? `${esc(s.spieler[s.amZug.s]?.name || "")} ist dran<span class="bj-punkte"></span>` : "…";
  return `<div class="bj-leiste"><div class="bj-warte">${t}</div></div>`;
}
function endeHTML(s) {
  const sieg = s.sieger.includes(s.ich), st = statLaden();
  const reihe = s.spieler.map((p, i) => ({p, i})).sort((a, b) => b.p.credits - a.p.credits);
  const knoepfe = s.modus === "ki" ? '<button type="button" class="bj-haupt" data-bj-nochmal>Nochmal spielen</button><button type="button" data-bj-start>Zur Auswahl</button>'
    : net.rolle === "host" ? `<button type="button" class="bj-haupt" data-bj-revanche>Revanche</button><button type="button" data-bj-lobby>Zur Lobby</button><button type="button" data-bj-start>Tisch schließen</button>`
    : '<button type="button" data-bj-start>Tisch verlassen</button>';
  return `<div class="bj-ende"><h3>${sieg ? (s.sieger.length > 1 ? "🤝 Geteilter Sieg!" : "🏆 Du gewinnst das Turnier!") : s.sieger.length ? `${s.sieger.map(i => esc(s.spieler[i].name)).join(" & ")} gewinnt` : "Alle pleite – die Bank gewinnt"}</h3>
    ${sieg && s.lohnText ? `<p class="bj-lohn">${esc(s.lohnText)}</p>` : ""}
    <ol class="bj-rang">${reihe.map(({p, i}, r) => `<li class="${i === s.ich ? "ich" : ""}"><span>${["🥇", "🥈", "🥉", "4."][r] || r + 1}</span>${avatar(p, 30)}<b>${esc(p.name)}${i === s.ich ? " (du)" : ""}</b><em>🪙 ${zahl(p.credits)}</em></li>`).join("")}</ol>
    ${net.rolle === "gast" ? '<p class="bj-klein">Bleib am Tisch – startet der Gastgeber eine Revanche, geht es automatisch weiter.</p>' : ""}
    <p class="bj-klein">Bilanz: ${st.siege} Siege aus ${st.spiele} Turnieren · ${lohnRest() ? "Heute gibt es noch Sternenstaub für einen Sieg" : "Sternenstaub gibt es morgen wieder"}</p>
    <div class="bj-knoepfe">${knoepfe}</div></div>`;
}
function tipp(karten, bankKarte, darfDoppeln, darfTeilen) {
  if (!bankKarte) return "";
  const b = kartenWert(bankKarte), v = handWert(karten);
  if (darfTeilen) {
    const r = kartenWert(karten[0]);
    if (r === 11 || r === 8) return "teilen";
    if (r === 9 && ![7, 10, 11].includes(b)) return "teilen";
    if ((r === 7 || r === 2 || r === 3) && b <= 7) return "teilen";
    if (r === 6 && b <= 6) return "teilen";
    if (r === 4 && (b === 5 || b === 6)) return "teilen";
  }
  if (v.soft && karten.length >= 2) {
    const w = v.w;
    if (w >= 20) return "stehen";
    if (w === 19) return darfDoppeln && b === 6 ? "verdoppeln" : "stehen";
    if (w === 18) return b <= 6 ? (darfDoppeln ? "verdoppeln" : "stehen") : b <= 8 ? "stehen" : "ziehen";
    if (w === 17) return darfDoppeln && b >= 3 && b <= 6 ? "verdoppeln" : "ziehen";
    if (w >= 15) return darfDoppeln && b >= 4 && b <= 6 ? "verdoppeln" : "ziehen";
    return darfDoppeln && b >= 5 && b <= 6 ? "verdoppeln" : "ziehen";
  }
  const w = v.w;
  if (w >= 17) return "stehen";
  if (w >= 13) return b <= 6 ? "stehen" : "ziehen";
  if (w === 12) return b >= 4 && b <= 6 ? "stehen" : "ziehen";
  if (w === 11) return darfDoppeln ? "verdoppeln" : "ziehen";
  if (w === 10) return darfDoppeln && b <= 9 ? "verdoppeln" : "ziehen";
  if (w === 9) return darfDoppeln && b >= 3 && b <= 6 ? "verdoppeln" : "ziehen";
  return "ziehen";
}
function uhrTick() {
  const s = sicht; if (!s || !fenster.classList.contains("offen")) return;
  const vergangen = Date.now() - (s.empfangen || Date.now());
  if (s.modus === "online" && s.amZug) {
    const anteil = Math.max(0, s.zugRest - vergangen) / (s.zugZeit || ZUG_ZEIT);
    inhalt.querySelectorAll(".bj-sitz.dran .bj-uhr, .bj-zeitbalken").forEach(e => { e.style.setProperty("--anteil", anteil); e.classList.toggle("knapp", anteil < .25); });
  }
  const sz = document.getElementById("bjSetzZeit"); if (sz) sz.textContent = `⏳ ${Math.ceil(Math.max(0, s.setzRest - vergangen) / 1000)} s`;
  const nx = document.getElementById("bjNaechste"); if (nx) { const r = Math.ceil(Math.max(0, s.naechsteRest - vergangen) / 1000); nx.textContent = s.runde >= s.runden ? (r ? `Endstand in ${r} s` : "Endstand …") : r ? `Nächste Runde in ${r} s` : "Nächste Runde …"; }
}
setInterval(uhrTick, 250);
function jubeln(betrag) {
  const box = document.createElement("div"); box.className = "bj-jubel"; box.innerHTML = `<b>+${zahl(betrag)}</b>` + Array.from({length: Math.min(24, 6 + Math.round(betrag / 25))}, () => `<i style="--x:${Math.round((Math.random() - .5) * 360)}px;--y:${Math.round(-120 - Math.random() * 220)}px;--d:${(Math.random() * .25).toFixed(2)}s"></i>`).join("");
  fenster.appendChild(box); setTimeout(() => box.remove(), 1800);
}

// ---------- Hilfe ----------
function hilfeZeigen(an = true) {
  if (!an) { hilfeEl.hidden = true; return; }
  hilfeEl.innerHTML = `<div class="bj-hilfe-box" role="dialog" aria-label="So geht Blackjack"><button type="button" class="bj-zu" data-bj-hilfe-zu aria-label="Schließen">×</button>
    <h3>So geht das Blackjack-Turnier</h3>
    <ol class="bj-schritte">
      <li><b>Turnier:</b> ${RUNDEN} Runden, jeder startet mit ${zahl(START_CREDITS)} Credits. Wer am Ende die meisten Credits hat, gewinnt – und bekommt Sternenstaub (einmal am Tag).</li>
      <li><b>Ziel jeder Runde:</b> Näher an 21 kommen als die Bank – aber nicht drüber. Wer über 21 kommt, hat sich <em>überkauft</em> und verliert den Einsatz.</li>
      <li><b>Kartenwerte:</b> 2–10 zählen ihren Wert, J, Q und K zählen 10, das Ass zählt 1 oder 11. „7/17“ heißt: weiches Blatt mit Ass.</li>
      <li><b>Deine Züge:</b> <em>Ziehen</em> (noch eine Karte), <em>Stehen</em> (fertig), <em>Verdoppeln</em> (doppelter Einsatz, genau eine Karte) oder bei zwei gleichen Karten <em>Teilen</em> (zwei Hände).</li>
      <li><b>Die Bank</b> muss bis 16 ziehen – auch bei weicher 17. Gewonnen = doppelter Einsatz zurück, Unentschieden = Einsatz zurück, <em>Blackjack</em> zahlt 3:2.</li>
    </ol>
    <h4>Taktik</h4><p>Liegst du kurz vor Schluss hinten, musst du mehr riskieren – liegst du vorne, reicht oft ein kleiner Einsatz. Der 💡-Tipp zeigt dir die mathematisch beste Entscheidung für deine Hand.</p>
    <h4>Tasten</h4><p><kbd>H</kbd> Ziehen · <kbd>S</kbd> Stehen · <kbd>D</kbd> Verdoppeln · <kbd>P</kbd> Teilen · <kbd>Enter</kbd> Einsatz setzen · <kbd>?</kbd> Hilfe</p>
    <div class="bj-knoepfe"><button type="button" class="bj-haupt" data-bj-hilfe-zu>Verstanden</button></div></div>`;
  hilfeEl.hidden = false; lsSet("bjHilfe", 2);
  hilfeEl.querySelector(".bj-haupt").focus();
}
hilfeEl.addEventListener("click", e => { if (e.target === hilfeEl || e.target.closest("[data-bj-hilfe-zu]")) hilfeZeigen(false); });

// ---------- Start, Lobby & Netz ----------
const meinName = () => (typeof fName === "function" && fName()) || "Ich";
const meinBild = () => typeof fStand === "function" ? fStand().bild || null : null;
function meinSchluessel() {
  try { const id = typeof fStand === "function" ? fStand().id : ""; if (id) return String(id); } catch {}
  let k = lsGet("pkSchluessel", ""); if (!k) { k = Math.random().toString(36).slice(2, 12); lsSet("pkSchluessel", k); } return k;
}
function startZeigen(hinweis) {
  trennen(); sp = null; sicht = null; infoEl.textContent = ""; staubEl.hidden = true; aufgebenEl.hidden = true;
  const st = statLaden(), rest = lohnRest();
  inhalt.innerHTML = `<div class="bj-start">${hinweis ? `<div class="bj-hinweis">${hinweis}</div>` : ""}
    <div class="bj-logo">🃏 <span>Blackjack-Turnier</span></div>
    <p><b>${RUNDEN} Runden</b> gegen die Bank, jeder startet mit <b>${zahl(START_CREDITS)} Credits</b>. Wer am Ende die meisten Credits hat, gewinnt Sternenstaub.</p>
    <button type="button" class="bj-regeln" data-bj-hilfe>❓ Neu bei Blackjack? So funktioniert's</button>
    <div class="bj-modi">
      <section><h3>🤖 Gegen KI</h3><p>Gegen wie viele KI-Spieler trittst du an?</p><div class="bj-knoepfe">${[1, 2, 3].map(k => `<button type="button" class="bj-haupt" data-bj-ki="${k}">${k} ${k === 1 ? "Gegner" : "Gegner"}</button>`).join("")}</div></section>
      <section><h3>👥 Mit Freunden</h3><p>Bis zu 4 Spieler am selben Tisch – freie Plätze kannst du mit KI füllen.</p>
        <div class="bj-knoepfe"><button type="button" class="bj-haupt" data-bj-host>Tisch erstellen</button></div>
        <div class="bj-beitreten"><input id="bjCode" maxlength="5" placeholder="CODE" autocomplete="off" aria-label="Tisch-Code"><button type="button" data-bj-beitreten>Beitreten</button></div></section>
    </div>
    <p class="bj-klein">Turniersieg: gegen KI ${LOHN.ki}–${LOHN.ki + 40} ✨, gegen Freunde ${LOHN.online} ✨ · einmal am Tag – ${rest ? "<b>heute noch frei</b>" : "heute schon abgeholt"} · Bilanz: ${st.siege} Siege aus ${st.spiele} Turnieren${st.besteCredits ? ` · Rekord ${zahl(st.besteCredits)} Credits` : ""}</p></div>`;
  const c = document.getElementById("bjCode");
  c.addEventListener("input", () => c.value = c.value.toUpperCase().replace(/[^A-Z0-9]/g, ""));
  c.addEventListener("keydown", e => { if (e.key === "Enter") inhalt.querySelector("[data-bj-beitreten]").click(); });
}
function trennen() {
  clearTimeout(timer); clearTimeout(zugTimer); clearTimeout(net.verbindeT);
  if (net.rolle === "gast") senden(net.conns[0], {t: "tschuess"});
  net.conns.forEach(c => { try { c.close(); } catch {} });
  net.lobby.forEach(x => { try { x.conn?.close(); } catch {} });
  try { net.peer?.destroy(); } catch {}
  Object.assign(net, {peer: null, conns: [], rolle: null, code: "", lobby: [], kiPlaetze: 0, ich: 0, zuletzt: new Map(), hostZuletzt: 0});
}
function warte(html) { inhalt.innerHTML = `<div class="bj-start"><div class="bj-lade"></div>${html}<div class="bj-knoepfe"><button type="button" data-bj-start>Abbrechen</button></div></div>`; }
async function hosten(einladen) {
  warte("<p>Erstelle Tisch …</p>");
  try { await dPeerLaden(); } catch { return startZeigen("Online-Spiele konnten nicht geladen werden."); }
  trennen(); sp = null; sicht = null;
  const code = dCodeNeu(), peer = new Peer(BJ_PEER + code);
  Object.assign(net, {peer, rolle: "host", code, ich: 0, lobby: [{name: meinName(), bild: meinBild(), key: meinSchluessel()}]});
  peer.on("open", () => { if (net.peer !== peer) return; lobbyZeigen(); if (einladen) einladen(code); });
  peer.on("error", e => { if (net.peer !== peer) return; if (e.type === "unavailable-id") hosten(einladen); else if (!sp) startZeigen("Verbindungsfehler: " + esc(e.type || "")); });
  peer.on("disconnected", () => { if (net.peer === peer) try { peer.reconnect(); } catch {} });
  peer.on("connection", conn => {
    conn.on("open", () => net.zuletzt.set(conn, Date.now()));
    conn.on("data", d => hostDaten(conn, d));
    const weg = () => verbindungWeg(conn);
    conn.on("close", weg); conn.on("error", weg);
  });
}
const lobbySenden = () => net.lobby.forEach((x, i) => { if (i) senden(x.conn, {t: "lobby", spieler: net.lobby.map(y => ({name: y.name, bild: y.bild})), ki: net.kiPlaetze, code: net.code, laeuftNoch: !!sp}); });
function plaetzeHTML(liste, ki) {
  const alle = [...liste.map(x => ({...x})), ...Array.from({length: ki}, (_, i) => ({name: `KI ${i + 1}`, ki: true, emoji: "🤖"}))];
  return `<div class="bj-plaetze-lobby">${[0, 1, 2, 3].map(i => { const x = alle[i]; return `<div class="bj-lplatz${x ? " voll" : ""}${x?.ki ? " ki" : ""}">${x ? `${avatar(x, 40)}<b>${esc(x.name)}</b><small>${i === 0 ? "👑 Gastgeber" : x.ki ? "KI-Spieler" : "bereit"}</small>` : "<span>Platz frei</span>"}</div>`; }).join("")}</div>`;
}
function lobbyZeigen() {
  infoEl.textContent = "Lobby"; staubEl.hidden = true; aufgebenEl.hidden = true;
  net.kiPlaetze = Math.min(net.kiPlaetze, 4 - net.lobby.length);
  const freunde = typeof fStand === "function" ? fStand().liste.filter(f => typeof fOnline === "function" && fOnline(f.id)) : [];
  const drin = new Set(net.lobby.map(x => x.key)), gesamt = net.lobby.length + net.kiPlaetze;
  inhalt.innerHTML = `<div class="bj-start bj-lobby"><h3>🃏 Dein Turnier-Tisch</h3>
    <div class="bj-code-box"><span>Tisch-Code</span><b class="bj-code-gross">${net.code}</b><button type="button" data-bj-kopie>📋 Kopieren</button></div>
    ${plaetzeHTML(net.lobby, net.kiPlaetze)}
    <div class="bj-knoepfe"><button type="button" data-bj-kiplus ${gesamt >= 4 ? "disabled" : ""}>🤖 KI dazu</button><button type="button" data-bj-kiminus ${net.kiPlaetze ? "" : "disabled"}>KI weg</button></div>
    ${freunde.length ? `<h4>Freunde einladen</h4><div class="bj-freunde">${freunde.map(f => drin.has(String(f.id)) ? `<button type="button" disabled>✓ ${esc(f.name)} ist da</button>` : `<button type="button" data-bj-einladen="${esc(f.id)}">✉ ${esc(f.name)} einladen</button>`).join("")}</div>`
      : '<p class="bj-klein">Freunde, die gerade online sind, kannst du hier direkt einladen. Oder schick ihnen den Code.</p>'}
    <div class="bj-knoepfe"><button type="button" class="bj-haupt" data-bj-los ${gesamt < 2 ? "disabled" : ""}>${gesamt < 2 ? "Warte auf Mitspieler …" : `Turnier starten (${gesamt} Spieler)`}</button><button type="button" data-bj-start>Tisch schließen</button></div></div>`;
}
function verbindungWeg(conn, absichtlich) {
  if (!net.zuletzt.has(conn) && !absichtlich) return;
  net.zuletzt.delete(conn);
  const j = net.lobby.findIndex(x => x.conn === conn);
  if (!sp || sp.fertig) { if (j > 0) { net.lobby.splice(j, 1); if (!sp) { lobbyZeigen(); lobbySenden(); } } return; }
  const p = sp.spieler.find(x => x.conn === conn); if (!p || p.weg) return;
  p.weg = true; log(absichtlich ? `🚪 ${p.name} hat den Tisch verlassen` : `📴 ${p.name} hat die Verbindung verloren`);
  if (sp.phase === "setzen") { if (!p.bereit) { p.aussetzen = true; p.bereit = true; } pruefeStart(); }
  else if (sp.amZug?.s === p.idx) aktion(p.idx, "stehen");
  else verteilen();
}
function hostDaten(conn, d) {
  if (!d || typeof d !== "object") return;
  net.zuletzt.set(conn, Date.now());
  if (d.t === "hallo") return hallo(conn, d);
  if (d.t === "tschuess") { verbindungWeg(conn, true); try { conn.close(); } catch {} return; }
  if (!sp) return;
  const p = sp.spieler.find(x => x.conn === conn); if (!p) return;
  if (p.weg && !sp.fertig) { p.weg = false; log(`📶 ${p.name} ist wieder da`); verteilen(); }
  let ok = true;
  if (sp.fertig) return;
  if (d.t === "setzen") ok = setzen(p.idx, +d.betrag);
  else if (d.t === "aussetzen") ok = aussetzen(p.idx);
  else if (d.t === "aktion") ok = aktion(p.idx, String(d.art));
  if (!ok) senden(conn, {t: "sicht", s: sichtFuer(p.idx)});
}
function hallo(conn, d) {
  const key = String(d.key || "").slice(0, 40), name = String(d.name || "Gast").slice(0, 20), bild = typeof pbPruefen === "function" ? pbPruefen(d.bild) : null;
  if (sp && !sp.fertig) {   // Turnier läuft: nur wer mitspielt, kommt zurück an seinen Platz
    const p = key && sp.spieler.find(x => !x.ki && x.idx !== 0 && x.key === key);
    if (!p) return senden(conn, {t: "voll", grund: "laeuft"});
    const alt = p.conn; p.conn = conn; p.weg = false;
    const l = net.lobby.find(x => x.key === key); if (l) l.conn = conn;
    if (alt && alt !== conn) { net.zuletzt.delete(alt); try { alt.close(); } catch {} }
    log(`📶 ${p.name} ist zurück am Tisch`); verteilen(); return;
  }
  if (net.lobby.some(x => x.conn === conn)) return;
  const da = key ? net.lobby.findIndex((x, i) => i && x.key === key) : -1;
  if (da > 0) { const alt = net.lobby[da].conn; Object.assign(net.lobby[da], {conn, name, bild}); if (alt && alt !== conn) { net.zuletzt.delete(alt); try { alt.close(); } catch {} } }
  else { if (net.lobby.length >= 4) return senden(conn, {t: "voll"}); net.lobby.push({name, bild, key, conn}); }
  if (!sp) lobbyZeigen(); else zeichnen();
  lobbySenden();
}
async function beitreten(code) {
  code = String(code || "").toUpperCase();
  warte(`<p>Setze mich an Tisch <b>${esc(code)}</b> …</p>`);
  try { await dPeerLaden(); } catch { return startZeigen("Online-Spiele konnten nicht geladen werden."); }
  trennen(); sp = null; sicht = null;
  const peer = new Peer(); Object.assign(net, {peer, rolle: "gast", code});
  net.verbindeT = setTimeout(() => { if (net.peer === peer && !net.hostZuletzt) startZeigen(`Tisch „${esc(code)}“ antwortet nicht. Prüf den Code oder versuch es gleich nochmal.`); }, 15000);
  peer.on("open", () => {
    if (net.peer !== peer) return;
    const conn = peer.connect(BJ_PEER + code, {reliable: true}); net.conns = [conn];
    conn.on("open", () => { net.hostZuletzt = Date.now(); conn.send({t: "hallo", name: meinName(), bild: meinBild(), key: meinSchluessel()}); });
    conn.on("data", d => { if (net.conns[0] === conn) gastDaten(d); });
    const weg = () => { if (net.conns[0] !== conn) return; net.conns = []; verlorenZeigen(); };
    conn.on("close", weg); conn.on("error", weg);
  });
  peer.on("error", e => { if (net.peer !== peer) return; startZeigen(e.type === "peer-unavailable" ? `Tisch „${esc(code)}“ gibt es nicht (mehr).` : "Verbindungsfehler: " + esc(e.type || "")); });
}
function verlorenZeigen() {
  const code = net.code, laeuft = sicht && !sicht.fertig;
  trennen(); sp = null; sicht = null; infoEl.textContent = ""; staubEl.hidden = true;
  if (!laeuft) return startZeigen("Der Tisch wurde geschlossen.");
  inhalt.innerHTML = `<div class="bj-start"><div class="bj-logo">📴</div><h3>Verbindung zum Tisch verloren</h3>
    <p>Deine Credits und dein Platz bleiben erhalten – verbinde dich neu, dann spielst du ab der nächsten Runde weiter.</p>
    <div class="bj-knoepfe"><button type="button" class="bj-haupt" data-bj-neu="${esc(code)}">🔄 Neu verbinden</button><button type="button" data-bj-start>Zur Auswahl</button></div></div>`;
}
function gastDaten(d) {
  if (!d || typeof d !== "object") return;
  net.hostZuletzt = Date.now(); clearTimeout(net.verbindeT);
  if (d.t === "voll") return startZeigen(d.grund === "laeuft" ? "An diesem Tisch läuft gerade ein Turnier. Warte, bis es vorbei ist, oder lass dir einen neuen Code geben." : "Der Tisch ist voll (4 Spieler).");
  if (d.t === "lobby") {
    if (d.laeuftNoch && sicht?.fertig) return;
    sicht = null; infoEl.textContent = "Lobby"; staubEl.hidden = true;
    const liste = (Array.isArray(d.spieler) ? d.spieler : []).slice(0, 4).map(x => ({name: String(x?.name || "?").slice(0, 20), bild: typeof pbPruefen === "function" ? pbPruefen(x?.bild) : null}));
    inhalt.innerHTML = `<div class="bj-start bj-lobby"><h3>🃏 Am Tisch ${esc(net.code)}</h3>${plaetzeHTML(liste, Math.max(0, Math.min(3, +d.ki || 0)))}
      <p>Warte, bis ${esc(liste[0]?.name || "der Gastgeber")} das Turnier startet<span class="bj-punkte"></span></p>
      <button type="button" class="bj-regeln" data-bj-hilfe>❓ Regeln & Taktik</button>
      <div class="bj-knoepfe"><button type="button" data-bj-start>Tisch verlassen</button></div></div>`;
    return;
  }
  if (d.t === "sicht" && d.s) {
    const s = d.s; if (!Array.isArray(s.spieler) || !s.spieler.length || s.spieler.length > 4 || !(s.ich >= 0 && s.ich < s.spieler.length)) return;
    const karten = a => (Array.isArray(a) ? a : []).slice(0, 12).map(c => c ? kartePruefen(c) : null);
    s.bank = {karten: karten(s.bank?.karten), verdeckt: !!s.bank?.verdeckt};
    s.spieler.forEach(p => { p.name = String(p.name || "").slice(0, 20); p.credits = Math.max(0, Math.floor(+p.credits || 0)); p.einsatz = Math.max(0, +p.einsatz || 0); p.netto = +p.netto || 0; p.ki = !!p.ki; p.emoji = p.ki ? String(p.emoji || "🤖").slice(0, 4) : "";
      p.haende = (Array.isArray(p.haende) ? p.haende : []).slice(0, 2).map(h => ({...h, karten: karten(h.karten).filter(Boolean), einsatz: Math.max(0, +h.einsatz || 0), auszahlung: Math.max(0, +h.auszahlung || 0)})); });
    s.log = (Array.isArray(s.log) ? s.log : []).slice(0, 8).map(t => String(t).slice(0, 140));
    s.sieger = (Array.isArray(s.sieger) ? s.sieger : []).filter(i => i >= 0 && i < s.spieler.length);
    s.code = String(s.code || net.code).slice(0, 5); s.rundeId = String(s.rundeId || ""); s.runden = RUNDEN; s.id = String(s.id || "");
    net.ich = s.ich;
    ansichtSetzen(s);
  }
}
setInterval(() => {
  const jetzt = Date.now();
  if (net.rolle === "gast") {
    senden(net.conns[0], {t: "ping"});
    if (net.conns[0] && net.hostZuletzt && jetzt - net.hostZuletzt > WEG_ZEIT) { const c = net.conns[0]; net.conns = []; try { c?.close(); } catch {} verlorenZeigen(); }
  } else if (net.rolle === "host") {
    net.lobby.forEach(x => senden(x.conn, {t: "ping"}));
    net.lobby.forEach(x => { if (!x.conn) return; const z = net.zuletzt.get(x.conn); if (z && jetzt - z > WEG_ZEIT) { const c = x.conn; verbindungWeg(c); try { c.close(); } catch {} } });
  }
}, 4000);

// ---------- Eingaben ----------
function meinSetzen() {
  if (!sicht || sicht.phase !== "setzen") return;
  const me = sicht.spieler[sicht.ich], moeglich = CHIPS.filter(c => c <= me.credits), letzter = lsGet("bjEinsatz", 50);
  const betrag = rz.wahl === "alles" || !moeglich.length ? me.credits : moeglich.includes(rz.wahl) ? rz.wahl : moeglich.includes(letzter) ? letzter : moeglich.at(-1);
  if (!(betrag > 0)) return;
  if (net.rolle === "gast") { senden(net.conns[0], {t: "setzen", betrag}); inhalt.querySelector(".bj-aktionen")?.classList.add("gesendet"); }
  else setzen(sicht.ich, betrag);
  rz.wahl = null;
}
function meineAktion(art) {
  if (!sicht || !sicht.amZug || sicht.amZug.s !== sicht.ich || sicht.phase !== "spielen") return;
  if (net.rolle === "gast") {
    senden(net.conns[0], {t: "aktion", art});
    inhalt.querySelector(".bj-aktionen")?.classList.add("gesendet");
    const merk = sicht; setTimeout(() => { if (sicht === merk) inhalt.querySelector(".bj-aktionen")?.classList.remove("gesendet"); }, 4000);
  } else aktion(sicht.ich, art);
}
fenster.addEventListener("click", e => {
  const t = e.target;
  if (t.closest("[data-bj-hilfe]")) return hilfeZeigen(true);
  if (t.closest("[data-bj-kopie]")) { navigator.clipboard?.writeText(sicht?.code || net.code).then(() => meldung("Tisch-Code kopiert.", {icon: "📋"})).catch(() => {}); return; }
  if (t.closest("[data-bj-aufgeben]")) { if (sp?.modus === "ki" && !sp.fertig && confirm("Dieses Turnier aufgeben und zur Auswahl zurück?")) startZeigen(); return; }
  if (!inhalt.contains(t)) return;
  const ki = t.closest("[data-bj-ki]"); if (ki) { trennen(); net.ich = 0; spielStarten("ki", [{name: meinName(), bild: meinBild(), key: meinSchluessel()}], +ki.dataset.bjKi); return; }
  if (t.closest("[data-bj-nochmal]")) { const n = sp.spieler.filter(p => p.ki).length; spielStarten("ki", [{name: meinName(), bild: meinBild(), key: meinSchluessel()}], n); return; }
  if (t.closest("[data-bj-start]")) { if (net.rolle && sicht && !sicht.fertig && !confirm(net.rolle === "host" ? "Wenn du gehst, endet das Turnier für alle. Wirklich gehen?" : "Das laufende Turnier verlassen?")) return; return startZeigen(); }
  if (t.closest("[data-bj-host]")) return hosten();
  const neu = t.closest("[data-bj-neu]"); if (neu) return beitreten(neu.dataset.bjNeu);
  if (t.closest("[data-bj-beitreten]")) { const c = document.getElementById("bjCode"); return c.value.length === 5 ? beitreten(c.value) : (c.focus(), c.classList.add("fehler"), setTimeout(() => c.classList.remove("fehler"), 600)); }
  const ei = t.closest("[data-bj-einladen]"); if (ei) { fSenden(ei.dataset.bjEinladen, {t: "blackjack", code: net.code, info: `Tisch ${net.code} · ${net.lobby.length}/4`}); ei.disabled = true; ei.textContent = "✓ Eingeladen"; return; }
  if (t.closest("[data-bj-kiplus]")) { if (net.lobby.length + net.kiPlaetze < 4) net.kiPlaetze++; lobbyZeigen(); lobbySenden(); return; }
  if (t.closest("[data-bj-kiminus]")) { net.kiPlaetze = Math.max(0, net.kiPlaetze - 1); lobbyZeigen(); lobbySenden(); return; }
  if (t.closest("[data-bj-los]")) { if (net.lobby.length + net.kiPlaetze < 2) return; spielStarten("online", net.lobby, net.kiPlaetze); return; }
  if (t.closest("[data-bj-revanche]")) { net.lobby = net.lobby.filter((x, i) => !i || x.conn?.open); spielStarten("online", net.lobby, Math.min(net.kiPlaetze, 4 - net.lobby.length)); return; }
  if (t.closest("[data-bj-lobby]")) { clearTimeout(timer); sp = null; sicht = null; net.lobby = net.lobby.filter((x, i) => !i || x.conn?.open); lobbyZeigen(); lobbySenden(); return; }
  const w = t.closest("[data-bj-wahl]"); if (w) { rz.wahl = w.dataset.bjWahl === "alles" ? "alles" : +w.dataset.bjWahl; if (rz.wahl !== "alles") lsSet("bjEinsatz", rz.wahl); return zeichnen(); }
  if (t.closest("[data-bj-setzen]")) return meinSetzen();
  if (t.closest("[data-bj-aussetzen]")) { if (net.rolle === "gast") senden(net.conns[0], {t: "aussetzen"}); else aussetzen(sicht.ich); return; }
  const ak = t.closest("[data-bj-akt]"); if (ak) return meineAktion(ak.dataset.bjAkt);
});
inhalt.addEventListener("change", e => { if (e.target.matches("[data-bj-tipps]")) { lsSet("bjTipps", e.target.checked); zeichnen(); } });
document.addEventListener("keydown", e => {
  if (!fenster.classList.contains("offen")) return;
  if (e.key === "Escape") { e.stopImmediatePropagation(); if (!hilfeEl.hidden) return hilfeZeigen(false); schliessen(); return; }
  if (e.target.closest?.("input:not([type=checkbox])") || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "?") { e.preventDefault(); return hilfeZeigen(hilfeEl.hidden); }
  if (!hilfeEl.hidden || !sicht) return;
  const k = e.key.toLowerCase();
  if (sicht.phase === "setzen" && e.key === "Enter") { e.preventDefault(); inhalt.querySelector("[data-bj-setzen]")?.click(); return; }
  const knopf = {h: "ziehen", s: "stehen", d: "verdoppeln", p: "teilen"}[k];
  if (knopf) inhalt.querySelector(`[data-bj-akt="${knopf}"]:not(:disabled)`)?.click();
}, true);
fenster.querySelector("[data-bj-zu]").addEventListener("click", () => schliessen());
function schliessen() {
  const online = net.rolle === "host" || net.rolle === "gast";
  if (online && sicht && !sicht.fertig && !confirm(net.rolle === "host" ? "Du bist Gastgeber – wenn du gehst, endet das Turnier für alle. Wirklich gehen?" : "Das laufende Turnier verlassen?")) return;
  hilfeZeigen(false);
  if (!online && sp && sp.modus === "ki" && !sp.fertig) { fenster.classList.remove("offen"); document.body.style.overflow = ""; return; }   // KI-Turnier läuft beim nächsten Öffnen weiter
  trennen(); sp = null; sicht = null; fenster.classList.remove("offen"); document.body.style.overflow = "";
}

// ---------- Öffnen (von außen) ----------
async function oeffnen(art, code, einladen) {
  fenster.classList.add("offen"); document.body.style.overflow = "hidden";
  if (!art && sp && sp.modus === "ki" && !sp.fertig) { rz.karten = {}; zeichnen(); return; }
  inhalt.innerHTML = '<div class="bj-start"><div class="bj-lade"></div><p class="bj-klein">Lädt …</p></div>';
  try { await gLaden(); await dDatenLaden(); } catch { inhalt.innerHTML = '<p class="bj-klein">Die Karten konnten nicht geladen werden.</p>'; return; }
  if (art === "beitreten") return beitreten(code);
  if (art === "einladen") return hosten(einladen);
  if (!sp) startZeigen(); else zeichnen();
  if (lsGet("bjHilfe", 0) < 2) hilfeZeigen(true);
}
window.bjOeffnen = oeffnen;
window.bjTun = () => sicht && !sicht.fertig ? (sicht.modus === "online" ? "spielt ein Blackjack-Turnier mit Freunden" : "spielt ein Blackjack-Turnier") : "sitzt am Blackjack-Tisch";
})();
