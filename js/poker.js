// ===== Poker (Texas Hold'em) für 2–4 Spieler =====
// Gespielt wird um Spielchips (jeder startet mit 1.000), nicht um Sternenstaub. Wer am Ende alle Chips hat, gewinnt
// und bekommt einen kleinen Sternenstaub-Bonus (Tageslimit). Allein gegen 1–3 KI-Gegner oder online mit Freunden.
// Kartenfarben sind die Duell-Elemente (🔥 ☀ 💧 🌑), die Werte 2 bis Ass richten sich nach der Duell-Power – wie beim Solitär.
// Online rechnet der Gastgeber das ganze Spiel; jeder bekommt nur seine eigenen Karten zu sehen.
// Wer die Verbindung verliert, kann mit demselben Code wieder an seinen Platz zurück.
(() => {
const PK_PEER = "babachu38-poker-", START_CHIPS = 1000, BLINDS = [10, 20, 30, 50, 75, 100, 150, 200, 300, 400, 600, 800, 1000], BLIND_HAENDE = 5;
const EL = ["feuer", "licht", "wasser", "finsternis"], RANG_TXT = {11: "J", 12: "Q", 13: "K", 14: "A"};
const rangTxt = r => RANG_TXT[r] || String(r);
const HAND_NAME = ["Höchste Karte", "Ein Paar", "Zwei Paare", "Drilling", "Straße", "Flush", "Full House", "Vierling", "Straight Flush", "Royal Flush"];
const HAND_INFO = ["Keine Kombination – die höchste Karte zählt.", "Zwei Karten mit gleichem Wert.", "Zwei verschiedene Paare.", "Drei Karten mit gleichem Wert.",
  "Fünf Werte am Stück, z. B. 5-6-7-8-9 (Ass zählt auch als 1).", "Fünf Karten desselben Elements.", "Ein Drilling plus ein Paar.", "Vier Karten mit gleichem Wert.",
  "Eine Straße, komplett in einem Element.", "10-J-Q-K-A, komplett in einem Element."];
const PHASE_TXT = {preflop: "Vor dem Flop", flop: "Flop", turn: "Turn", river: "River", showdown: "Showdown", ende: "Spielende"};
const KI_NAMEN = [["Mochi", "🐱"], ["Professor Pfote", "🎩"], ["Luna", "🌙"], ["Tiger", "🐯"], ["Krümel", "🍪"], ["Nebel", "🌫"]];
const LOHN = {ki: 40, online: 100}, LOHN_TAG = 2, ZUG_ZEIT = 45000, WEG_ZEIT = 45000;
const kk = c => c ? c.k + "|" + c.e + "|" + c.r : "";

// ---------- Fenster ----------
const fenster = document.createElement("div");
fenster.className = "pk"; fenster.setAttribute("role", "dialog"); fenster.setAttribute("aria-modal", "true"); fenster.setAttribute("aria-label", "Poker");
fenster.innerHTML = `<div class="pk-kopf"><b>🂡 Poker</b><span class="pk-info" id="pkInfo"></span>
    <button type="button" class="pk-aufgeben" data-pk-aufgeben hidden>Aufgeben</button><button type="button" class="pk-hilfe-knopf" data-pk-hilfe aria-label="Spielregeln und Hand-Rangliste">?</button><button type="button" class="pk-zu" data-pk-zu aria-label="Schließen">×</button></div>
  <div class="pk-inhalt" id="pkInhalt"></div><div class="pk-hilfe" id="pkHilfe" hidden></div>`;
document.body.appendChild(fenster);
const inhalt = fenster.querySelector("#pkInhalt"), infoEl = fenster.querySelector("#pkInfo"), hilfeEl = fenster.querySelector("#pkHilfe");
const aufgebenEl = fenster.querySelector("[data-pk-aufgeben]");
aufgebenEl.addEventListener("click", () => { if (sp?.modus === "ki" && !sp.fertig && confirm("Dieses Spiel aufgeben und zur Auswahl zurück?")) startZeigen(); });

// ---------- Bewertung ----------
// Karte: {k: kartenId, e: element, r: 2..14}. Ergebnis: Zahl (größer = besser) + Kategorie. Funktioniert mit 5 bis 7 Karten.
function bewerten7(karten) {
  const rs = karten.map(c => c.r), zaehl = {}, proFarbe = {};
  for (const c of karten) { zaehl[c.r] = (zaehl[c.r] || 0) + 1; (proFarbe[c.e] ||= []).push(c.r); }
  const strasse = liste => { const u = [...new Set(liste)].sort((a, b) => b - a); if (u[0] === 14) u.push(1); let lauf = 1; for (let i = 1; i < u.length; i++) { if (u[i] === u[i - 1] - 1) { if (++lauf >= 5) return u[i] + 4; } else lauf = 1; } return 0; };
  const wert = (kat, ...k) => kat * 1e10 + k.reduce((a, x, i) => a + x * 15 ** (4 - i), 0);
  for (const e in proFarbe) if (proFarbe[e].length >= 5) {
    const sf = strasse(proFarbe[e]); if (sf) return {w: wert(sf === 14 ? 9 : 8, sf), kat: sf === 14 ? 9 : 8};
  }
  const gruppen = Object.entries(zaehl).map(([r, n]) => [n, +r]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const sort = [...rs].sort((a, b) => b - a), ohne = (...weg) => sort.filter(r => !weg.includes(r));
  if (gruppen[0][0] === 4) return {w: wert(7, gruppen[0][1], ohne(gruppen[0][1])[0] || 0), kat: 7};
  if (gruppen[0][0] === 3 && gruppen[1]?.[0] >= 2) return {w: wert(6, gruppen[0][1], gruppen[1][1]), kat: 6};
  for (const e in proFarbe) if (proFarbe[e].length >= 5) { const f = proFarbe[e].sort((a, b) => b - a).slice(0, 5); return {w: wert(5, ...f), kat: 5}; }
  const st = strasse(rs); if (st) return {w: wert(4, st), kat: 4};
  if (gruppen[0][0] === 3) return {w: wert(3, gruppen[0][1], ...ohne(gruppen[0][1]).slice(0, 2)), kat: 3};
  if (gruppen[0][0] === 2 && gruppen[1]?.[0] === 2) return {w: wert(2, gruppen[0][1], gruppen[1][1], ohne(gruppen[0][1], gruppen[1][1])[0] || 0), kat: 2};
  if (gruppen[0][0] === 2) return {w: wert(1, gruppen[0][1], ...ohne(gruppen[0][1]).slice(0, 3)), kat: 1};
  return {w: wert(0, ...sort.slice(0, 5)), kat: 0};
}
// Die 5 Karten, die die Hand bilden (zum Hervorheben beim Showdown)
function beste5(karten) {
  if (karten.length <= 5) return karten;
  let best = karten.slice(0, 5), bw = -1;
  const n = karten.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    const f = karten.filter((_, i) => i !== a && i !== b); if (f.length !== 5) continue;
    const w = bewerten7(f).w; if (w > bw) { bw = w; best = f; }
  }
  return best;
}
// Für die Anzeige „Deine Hand“: auch vor dem Flop (nur 2 Karten)
function handText(karten, board) {
  const alle = [...karten, ...board];
  if (alle.length < 5) {
    if (karten.length === 2 && karten[0].r === karten[1].r) return `Ein Paar (${rangTxt(karten[0].r)})`;
    return `Höchste Karte (${rangTxt(Math.max(...alle.map(c => c.r)))})`;
  }
  return HAND_NAME[bewerten7(alle).kat];
}

// ---------- Deck (aus Gacha-Karten: eigene zuerst) ----------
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
let sp = null;
const net = {peer: null, conns: [], rolle: null, code: "", zuletzt: new Map(), lobby: [], ich: 0, hostZuletzt: 0};
let sicht = null, timer = null, zugTimer = null, lohnText = "";

function spielStarten(modus, menschen, kiAnzahl) {
  clearTimeout(timer); clearTimeout(zugTimer);
  lohnText = "";
  const spieler = menschen.map((m, i) => ({name: m.name, bild: m.bild || null, key: m.key || "", ki: false, chips: START_CHIPS, conn: m.conn || null, idx: i}));
  const namen = mischen(KI_NAMEN).slice(0, kiAnzahl);
  namen.forEach(([n, emo]) => spieler.push({name: n, emoji: emo, ki: true, chips: START_CHIPS, mut: .7 + Math.random() * .7, idx: spieler.length}));
  sp = {id: Math.random().toString(36).slice(2, 8), modus, spieler, dealer: Math.floor(Math.random() * spieler.length), handNr: 0, log: [], fertig: false, rausZaehler: 0};
  log(`Neues Spiel · ${spieler.length} Spieler · je ${START_CHIPS} Chips`);
  neueHand();
}
const naechster = (i, bed) => { const n = sp.spieler.length; for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (bed(sp.spieler[j])) return j; } return -1; };
const blinds = () => { const st = Math.min(BLINDS.length - 1, Math.floor((sp.handNr - 1) / BLIND_HAENDE)); return [BLINDS[st] / 2 >= 5 ? Math.round(BLINDS[st] / 2 / 5) * 5 : 5, BLINDS[st]]; };
function log(t) { sp.log.unshift(t); sp.log.length = Math.min(sp.log.length, 8); }
const autoAkt = p => sp.aktBet > p.bet ? "fold" : "check";

function neueHand() {
  clearTimeout(timer);
  const imSpiel = sp.spieler.filter(p => p.chips > 0 && !p.weg);
  if (imSpiel.length <= 1) return spielEnde(imSpiel[0] || sp.spieler.reduce((a, b) => a.chips >= b.chips ? a : b));
  sp.handNr++;
  sp.spieler.forEach(p => Object.assign(p, {karten: [], bet: 0, total: 0, aktiv: p.chips > 0 && !p.weg, allin: false, inHand: p.chips > 0 && !p.weg, zeig: false, gewinn: 0, handName: "", letzte: "", beste: null, wert: 0}));
  sp.dealer = naechster(sp.dealer, p => p.aktiv);
  sp.deck = mischen(deckBauen()); sp.board = []; sp.ergebnis = null; sp.naechsteBis = 0; sp.phase = "preflop";
  const [kb, gb] = blinds(), zwei = imSpiel.length === 2;
  const sbI = zwei ? sp.dealer : naechster(sp.dealer, p => p.aktiv), bbI = naechster(sbI, p => p.aktiv);
  sp.sbI = sbI; sp.bbI = bbI; sp.blinds = [kb, gb];
  setzen(sbI, Math.min(kb, sp.spieler[sbI].chips)); setzen(bbI, Math.min(gb, sp.spieler[bbI].chips));
  sp.spieler[sbI].letzte = `Small Blind ${sp.spieler[sbI].bet}`; sp.spieler[bbI].letzte = `Big Blind ${sp.spieler[bbI].bet}`;
  for (let r = 0; r < 2; r++) sp.spieler.forEach(p => { if (p.aktiv) p.karten.push(sp.deck.pop()); });
  sp.aktBet = gb; sp.minRaise = gb; sp.gehandelt = new Set();
  sp.amZug = naechster(bbI, p => p.aktiv && !p.allin);
  if (sp.handNr > 1 && (sp.handNr - 1) % BLIND_HAENDE === 0) log(`⬆ Blinds steigen auf ${kb}/${gb}`);
  log(`Hand ${sp.handNr} · Blinds ${kb}/${gb}`);
  if (sp.amZug < 0 || rundeFertig()) { verteilen(); timer = setTimeout(weiterNachRunde, 900); return; }
  verteilen(); zugStarten();
}
function setzen(i, betrag) {
  const p = sp.spieler[i]; betrag = Math.max(0, Math.min(betrag, p.chips));
  p.chips -= betrag; p.bet += betrag; p.total += betrag; if (p.chips === 0) p.allin = true;
}
const imPot = () => sp.spieler.reduce((a, p) => a + p.total, 0);
function rundeFertig() {
  const aktive = sp.spieler.filter(p => p.aktiv); if (aktive.length <= 1) return true;
  const offen = aktive.filter(p => !p.allin); if (!offen.length) return true;
  if (offen.length === 1) return offen[0].bet >= sp.aktBet && (sp.gehandelt.has(offen[0].idx) || aktive.every(x => x === offen[0] || x.bet <= offen[0].bet));
  return offen.every(p => sp.gehandelt.has(p.idx) && p.bet === sp.aktBet);
}
function aktion(i, art, ziel) {
  if (!sp || sp.fertig || sp.amZug !== i || sp.phase === "showdown") return false;
  const p = sp.spieler[i], fehlt = sp.aktBet - p.bet;
  const andereOffen = sp.spieler.some(x => x !== p && x.aktiv && !x.allin);
  if (art === "fold") { p.aktiv = false; p.letzte = "Passt"; log(`${p.name} passt`); }
  else if (art === "check") { if (fehlt > 0) return false; p.letzte = "Check"; log(`${p.name} checkt`); }
  else if (art === "call") { if (fehlt <= 0) return aktion(i, "check"); setzen(i, fehlt); p.letzte = p.allin ? "All-in" : `Geht mit ${p.bet}`; log(`${p.name} geht mit${p.allin ? " (All-in)" : ""}`); }
  else if (art === "raise" || art === "allin") {
    if (!andereOffen) return fehlt > 0 ? aktion(i, "call") : aktion(i, "check");   // Erhöhen bringt nichts, wenn alle anderen All-in sind
    let auf = art === "allin" ? p.bet + p.chips : Math.floor(+ziel || 0);
    auf = Math.min(auf, p.bet + p.chips);
    if (auf <= sp.aktBet) return fehlt > 0 ? aktion(i, "call") : aktion(i, "check");
    if (auf < sp.aktBet + sp.minRaise && auf < p.bet + p.chips) auf = sp.aktBet + sp.minRaise;
    const vorher = sp.aktBet, erhoehung = auf - sp.aktBet;
    setzen(i, auf - p.bet);
    if (erhoehung >= sp.minRaise) { sp.minRaise = erhoehung; sp.gehandelt = new Set(); }
    sp.aktBet = auf;
    p.letzte = p.allin ? `All-in ${auf}` : `${vorher ? "Erhöht auf" : "Setzt"} ${auf}`;
    log(`${p.name} ${p.allin ? "geht All-in mit" : vorher ? "erhöht auf" : "setzt"} ${auf}`);
  } else return false;
  sp.gehandelt.add(i);
  clearTimeout(zugTimer);
  if (sp.spieler.filter(x => x.aktiv).length === 1) { sp.amZug = -1; verteilen(); timer = setTimeout(() => showdown(true), 800); return true; }
  if (rundeFertig()) { sp.amZug = -1; verteilen(); timer = setTimeout(weiterNachRunde, 750); return true; }
  sp.amZug = naechster(i, x => x.aktiv && !x.allin);
  verteilen(); zugStarten();
  return true;
}
function weiterNachRunde() {
  sp.spieler.forEach(p => { p.bet = 0; if (p.aktiv && !p.allin) p.letzte = ""; }); sp.aktBet = 0; sp.minRaise = sp.blinds[1]; sp.gehandelt = new Set();
  if (sp.spieler.filter(x => x.aktiv).length <= 1) return showdown(true);
  const n = {preflop: 3, flop: 1, turn: 1}[sp.phase];
  if (!n) return showdown(false);
  sp.deck.pop(); for (let k = 0; k < n; k++) sp.board.push(sp.deck.pop());
  sp.phase = {preflop: "flop", flop: "turn", turn: "river"}[sp.phase];
  const offen = sp.spieler.filter(p => p.aktiv && !p.allin);
  if (offen.length <= 1) {   // Alle (bis auf einen) All-in: Karten aufdecken und Board durchlaufen lassen
    if (!sp.aufgedeckt) { sp.aufgedeckt = true; log("Alle All-in – Karten werden aufgedeckt"); }
    sp.spieler.forEach(p => { if (p.aktiv) p.zeig = true; }); sp.amZug = -1; verteilen(); timer = setTimeout(weiterNachRunde, 1500); return;
  }
  sp.amZug = naechster(sp.dealer, p => p.aktiv && !p.allin);
  verteilen(); zugStarten();
}
function showdown(kampflos) {
  clearTimeout(timer); clearTimeout(zugTimer);
  sp.phase = "showdown"; sp.amZug = -1; sp.aufgedeckt = false;
  const drin = sp.spieler.filter(p => p.aktiv);
  if (!kampflos) drin.forEach(p => { p.zeig = true; const alle = [...p.karten, ...sp.board], b = bewerten7(alle); p.wert = b.w; p.handName = HAND_NAME[b.kat]; p.beste = beste5(alle).map(kk); });
  // Side-Pots
  const stufen = [...new Set(sp.spieler.map(p => p.total).filter(x => x > 0))].sort((a, b) => a - b);
  let vorher = 0; const toepfe = [];
  for (const st of stufen) {
    const betrag = sp.spieler.reduce((a, p) => a + Math.max(0, Math.min(p.total, st) - vorher), 0);
    const berechtigt = drin.filter(p => p.total >= st);
    if (betrag > 0) { if (berechtigt.length) toepfe.push({betrag, berechtigt}); else if (toepfe.length) toepfe.at(-1).betrag += betrag; }
    vorher = st;
  }
  const gewinner = new Set();
  for (const t of toepfe) {
    const best = kampflos ? t.berechtigt : (() => { const m = Math.max(...t.berechtigt.map(p => p.wert)); return t.berechtigt.filter(p => p.wert === m); })();
    const anteil = Math.floor(t.betrag / best.length); let rest = t.betrag - anteil * best.length;
    const reihe = [...best].sort((a, b) => ((a.idx - sp.dealer + 8) % sp.spieler.length) - ((b.idx - sp.dealer + 8) % sp.spieler.length));
    reihe.forEach(p => { p.gewinn += anteil + (rest-- > 0 ? 1 : 0); gewinner.add(p); });
  }
  sp.spieler.forEach(p => { p.chips += p.gewinn; p.bet = 0; });
  // Wer jetzt keine Chips mehr hat, scheidet aus (für die Platzierung)
  sp.spieler.forEach(p => { if (p.inHand && p.chips === 0 && !p.rausNr) { p.rausNr = ++sp.rausZaehler; log(`💀 ${p.name} ist ausgeschieden`); } });
  const gw = [...gewinner];
  sp.ergebnis = {kampflos, gewinner: gw.map(p => ({i: p.idx, betrag: p.gewinn, hand: kampflos ? "" : p.handName}))};
  log(gw.map(p => `🏆 ${p.name} gewinnt ${p.gewinn}${p.handName && !kampflos ? ` mit ${p.handName}` : ""}`).join(" · "));
  if (net.ich >= 0) statHand(sp.spieler[net.ich], kampflos);
  const pause = kampflos ? 2600 : 5500;
  sp.naechsteBis = Date.now() + pause;
  verteilen();
  timer = setTimeout(neueHand, pause);
}
function statHand(ich, kampflos) {
  if (!ich || kampflos || !ich.handName) return;
  const st = statLaden(); st.haende++; const kat = HAND_NAME.indexOf(ich.handName); if (kat > (st.beste ?? -1)) st.beste = kat; lsSet("pokerStat", st);
}
function spielEnde(sieger) {
  clearTimeout(timer); clearTimeout(zugTimer);
  sp.fertig = true; sp.amZug = -1; sp.phase = "ende"; sp.sieger = sieger.idx;
  // Gewonnen, weil alle anderen den Tisch verlassen haben? Dann gibt es keinen Sternenstaub.
  sp.durchAbgang = sp.spieler.some(p => p !== sieger && p.weg && p.chips > 0);
  log(`🎉 ${sieger.name} gewinnt das Spiel!`);
  verteilen();
}

// ---------- Züge: KI, Zeitlimit ----------
function zugStarten() {
  clearTimeout(zugTimer);
  const p = sp.spieler[sp.amZug]; if (!p) return;
  sp.zugBis = Date.now() + ZUG_ZEIT;
  if (p.ki) { zugTimer = setTimeout(() => kiZug(sp.amZug), 800 + Math.random() * 1000); return; }
  if (p.weg) { zugTimer = setTimeout(() => aktion(p.idx, autoAkt(p)), 500); return; }
  if (sp.modus === "online") zugTimer = setTimeout(() => { if (sp?.amZug === p.idx) { log(`⏰ ${p.name}: Zeit abgelaufen`); aktion(p.idx, autoAkt(p)); } }, ZUG_ZEIT + 500);
}
// Gewinnchance per Simulation (schnell genug für 200 Durchläufe)
function chance(p, gegner) {
  if (!sp.board.length) {   // vor dem Flop: einfache Startkarten-Formel
    const [a, b] = p.karten, hoch = Math.max(a.r, b.r), tief = Math.min(a.r, b.r);
    let w = (hoch + tief) / 28 * .55 + (a.r === b.r ? .3 + a.r / 14 * .2 : 0) + (a.e === b.e ? .06 : 0) + (hoch - tief === 1 ? .04 : hoch - tief === 2 ? .02 : 0);
    return Math.min(.95, w * (gegner <= 1 ? 1.15 : gegner === 2 ? .95 : .82));
  }
  const bekannt = new Set([...p.karten, ...sp.board].map(kk));
  const rest = deckBauenCache().filter(c => !bekannt.has(kk(c)));
  let sieg = 0; const N = 200;
  for (let n = 0; n < N; n++) {
    const d = mischen(rest), board = [...sp.board, ...d.slice(0, 5 - sp.board.length)]; let o = 5 - sp.board.length;
    const mein = bewerten7([...p.karten, ...board]).w; let best = true;
    for (let g2 = 0; g2 < gegner; g2++) { const w = bewerten7([d[o++], d[o++], ...board]).w; if (w > mein) { best = false; break; } }
    if (best) sieg++;
  }
  return sieg / N;
}
let deckCache = null; const deckBauenCache = () => deckCache ||= sp.deck.concat(sp.board, ...sp.spieler.map(x => x.karten));
function kiZug(i) {
  if (!sp || sp.amZug !== i || sp.fertig) return;
  deckCache = null;
  const p = sp.spieler[i], gegner = sp.spieler.filter(x => x.aktiv && x !== p).length, fehlt = sp.aktBet - p.bet, pot = imPot();
  const eq = chance(p, gegner), potOdds = fehlt / (pot + fehlt || 1), r = Math.random(), mut = p.mut;
  const erhoehen = faktor => { const ziel = sp.aktBet + Math.max(sp.minRaise, Math.round(pot * faktor / 10) * 10); return aktion(i, ziel >= p.bet + p.chips * .85 ? "allin" : "raise", ziel); };
  const stark = eq > .72 - (mut - 1) * .1, gut = eq > .5;
  if (fehlt <= 0) {
    if (stark && r < .75) return erhoehen(.5 + r * .6);
    if (gut && r < .3 * mut) return erhoehen(.4);
    if (r < .08 * mut) return erhoehen(.5);   // Bluff
    return aktion(i, "check");
  }
  if (stark && r < .55 * mut) return erhoehen(.7 + r * .5);
  if (eq >= potOdds + .08 / mut || (fehlt <= sp.blinds[1] && eq > .25)) return aktion(i, "call");
  if (r < .04 * mut) return aktion(i, "call");
  return aktion(i, "fold");
}

// ---------- Ansicht für einen Spieler ----------
function sichtFuer(ich) {
  const jetzt = Date.now();
  return {id: sp.id, ich, phase: sp.phase, handNr: sp.handNr, blinds: sp.blinds, dealer: sp.dealer, sbI: sp.sbI, bbI: sp.bbI, amZug: sp.amZug, aktBet: sp.aktBet, minRaise: sp.minRaise,
    pot: imPot(), board: sp.board, log: sp.log, ergebnis: sp.ergebnis, fertig: sp.fertig, sieger: sp.sieger, durchAbgang: !!sp.durchAbgang, modus: sp.modus,
    zugRest: sp.amZug >= 0 ? Math.max(0, sp.zugBis - jetzt) : 0, zugZeit: ZUG_ZEIT, naechsteRest: sp.naechsteBis ? Math.max(0, sp.naechsteBis - jetzt) : 0,
    spieler: sp.spieler.map((p, i) => ({name: p.name, bild: p.bild, emoji: p.emoji, ki: p.ki, chips: p.chips, bet: p.bet, aktiv: p.aktiv, allin: p.allin, inHand: p.inHand, weg: !!p.weg, verlassen: !!p.verlassen,
      letzte: p.letzte || "", rausNr: p.rausNr || 0,
      karten: i === ich || p.zeig || sp.phase === "ende" && p.aktiv ? p.karten : p.karten.map(() => null),
      handName: (i === ich || p.zeig) ? p.handName : "", beste: p.zeig ? p.beste : null, gewinn: p.gewinn}))};
}
const senden = (conn, m) => { if (conn?.open) try { conn.send(m); } catch {} };
function verteilen() {
  if (!sp) return;
  if (sp.modus === "online") sp.spieler.forEach((p, i) => { if (i && p.conn && !p.weg) senden(p.conn, {t: "sicht", s: sichtFuer(i)}); });
  sicht = sichtFuer(net.ich); sicht.empfangen = Date.now(); zeichnen();
  if (sp.fertig) endeBelohnung();
}

// ---------- Zeichnen ----------
const rz = {};   // was beim letzten Zeichnen zu sehen war (damit Animationen nur bei Änderungen laufen)
const karteHTML_ = (c, klasse = "") => {
  if (!c) { const st = gStand().rueckStil || "standard"; return `<div class="pk-karte zu ${klasse}"><div class="g-rueck stil-${esc(st)}">${typeof STIL_ZEICHEN !== "undefined" ? STIL_ZEICHEN[st] ?? "" : ""}</div></div>`; }
  const k = g.nachId[c.k], a = D_ATTR[c.e];
  return `<div class="pk-karte ${["feuer", "licht"].includes(c.e) ? "warm" : "kalt"} ${klasse}" style="--c:${a.c}" title="${rangTxt(c.r)} ${esc(a.n || c.e)}"><img src="${esc(k?.bild || "")}" alt="" draggable="false"><span class="pk-ecke"><b>${rangTxt(c.r)}</b><i>${a.s}</i></span></div>`;
};
const avatar = (p, gr = 46) => p.ki ? `<span class="pk-ava ki">${p.emoji || "🤖"}</span>` : `<span class="pk-ava">${typeof pbHTML === "function" ? pbHTML(typeof pbPruefen === "function" ? pbPruefen(p.bild) : null, gr, p.name) : "👤"}</span>`;
const zahl = n => (+n || 0).toLocaleString("de-DE");
const rundeAuf = (v, schritt) => Math.round(v / schritt) * schritt;

function zeichnen() {
  const s = sicht; if (!s || !fenster.classList.contains("offen")) return;
  const n = s.spieler.length, ich = s.ich, me = s.spieler[ich];
  const handKey = s.id + ":" + s.handNr, neueHand = rz.hand !== handKey;
  const meinZug = s.amZug === ich && !s.fertig && s.phase !== "showdown";
  const fehlt = Math.max(0, s.aktBet - me.bet);
  const zugKey = meinZug ? `${handKey}:${s.phase}:${s.aktBet}:${me.bet}` : "";
  const plaetze = n === 2 ? ["unten", "oben"] : n === 3 ? ["unten", "links", "rechts"] : ["unten", "links", "oben", "rechts"];
  const pos = i => plaetze[(i - ich + n) % n];
  const gewinnerI = new Set((s.ergebnis?.gewinner || []).map(x => x.i));
  const ergKey = s.ergebnis ? handKey : "", neuesErg = ergKey && rz.erg !== ergKey;
  // Beim Showdown: die Karten hervorheben, mit denen gewonnen wurde
  const beste = new Set();
  if (s.ergebnis && !s.ergebnis.kampflos) s.ergebnis.gewinner.forEach(x => (s.spieler[x.i].beste || []).forEach(k => beste.add(k)));
  const kartenKlasse = c => !beste.size || !c ? "" : beste.has(kk(c)) ? "top" : "matt";
  const bisBlinds = BLIND_HAENDE - ((s.handNr - 1) % BLIND_HAENDE);
  infoEl.textContent = s.fertig ? "Spiel vorbei" : `Hand ${s.handNr} · Blinds ${s.blinds[0]}/${s.blinds[1]} · ${bisBlinds === 1 ? "steigen nach dieser Hand" : `steigen in ${bisBlinds} Händen`}`;

  const sitze = s.spieler.map((p, i) => {
    const offen = p.karten.some(Boolean), warOffen = !neueHand && rz.offen?.[i];
    const kl = ["pk-sitz", pos(i), s.amZug === i ? "dran" : "", !p.aktiv && p.inHand ? "raus" : "", !p.inHand ? "pleite" : "", gewinnerI.has(i) ? "gewinnt" : "", p.weg ? "weg" : "", i === ich ? "ich" : ""].filter(Boolean).join(" ");
    const marke = i === s.dealer ? '<i class="pk-marke d" title="Dealer">D</i>' : "";
    const status = p.rausNr && p.chips === 0 ? "Ausgeschieden" : !p.inHand ? "Setzt aus" : p.weg ? (p.verlassen ? "🚪 Gegangen" : "📴 Verbindung weg") : !p.aktiv ? "Passt" : p.allin ? "All-in" : p.letzte;
    const g2 = s.ergebnis?.gewinner.find(x => x.i === i);
    const betNeu = p.bet && (neueHand || (rz.bets?.[i] ?? 0) !== p.bet);
    const karten = p.inHand ? p.karten.map((c, k) => `<span style="--k:${k + i * 2}">${karteHTML_(c, [i !== ich ? "klein" : "", kartenKlasse(c), offen && !warOffen && i !== ich && !neueHand ? "aufdecken" : ""].join(" "))}</span>`).join("") : "";
    return `<div class="${kl}">
      <div class="pk-karten">${karten}</div>
      <div class="pk-person">${avatar(p)}<div class="pk-name"><b>${esc(p.name)}${i === ich ? " (du)" : ""}</b><span>🪙 ${zahl(p.chips)}</span></div>${marke}</div>
      ${s.amZug === i && !s.fertig ? '<i class="pk-uhr" style="--anteil:1"></i>' : ""}
      ${status ? `<em class="pk-status${status === "All-in" ? " allin" : status === "Ausgeschieden" ? " aus" : ""}">${esc(status)}</em>` : ""}${p.handName && s.phase === "showdown" ? `<em class="pk-hand">${esc(p.handName)}</em>` : ""}
      ${p.bet ? `<div class="pk-einsatz${betNeu ? " neu" : ""}"><i class="pk-chip"></i>${zahl(p.bet)}</div>` : ""}${g2 ? `<div class="pk-gewinn${neuesErg ? " neu" : ""}">+${zahl(g2.betrag)}</div>` : ""}</div>`;
  }).join("");
  const board = Array.from({length: 5}, (_, i) => s.board[i] ? `<span class="pk-board-k${!neueHand && i >= (rz.board || 0) ? " neu" : ""}" style="--i:${i - (rz.board || 0)}">${karteHTML_(s.board[i], kartenKlasse(s.board[i]))}</span>` : `<span class="pk-board-k leer"></span>`).join("");
  let mitteUnten;
  if (s.ergebnis) {
    const gw = s.ergebnis.gewinner.map(x => `<b>${esc(s.spieler[x.i].name)}</b> gewinnt ${zahl(x.betrag)}${x.hand ? ` mit <b>${esc(x.hand)}</b>` : ""}`).join("<br>");
    mitteUnten = `<div class="pk-banner${neuesErg ? " neu" : ""}">🏆 ${gw}${s.ergebnis.kampflos ? '<small>Alle anderen haben gepasst</small>' : ""}</div>${s.fertig ? "" : '<div class="pk-naechste" id="pkNaechste"></div>'}`;
  } else mitteUnten = `<ul class="pk-log">${s.log.slice(0, 2).map(t => `<li>${esc(t)}</li>`).join("")}</ul>`;

  inhalt.innerHTML = `<div class="pk-tisch spieler-${n}${neueHand ? " neu-hand" : ""}">
      <div class="pk-filz"><div class="pk-mitte"><span class="pk-phase">${PHASE_TXT[s.phase] || ""}<i> · Blinds ${s.blinds[0]}/${s.blinds[1]}</i></span><div class="pk-board">${board}</div>
        <div class="pk-pot"><i class="pk-chip"></i> Pot <b>${zahl(s.pot)}</b></div>${mitteUnten}</div></div>
      ${sitze}
    </div>${s.fertig ? endeHTML(s) : leisteHTML(s, meinZug, fehlt, zugKey)}`;

  // Regler & Einsatz
  const regler = document.getElementById("pkRegler");
  if (regler) {
    const zeigen = () => {
      const v = +regler.value, max = +regler.max;
      rz.ziel = v;
      const z = document.getElementById("pkZiel"), k = inhalt.querySelector(".pk-erhoehen");
      if (k) k.innerHTML = v >= max ? `All-in <b id="pkZiel">${zahl(v)}</b> <kbd>R</kbd>` : `${s.aktBet ? 'Erhöhen<span class="pk-auf"> auf</span>' : "Setzen"} <b id="pkZiel">${zahl(v)}</b> <kbd>R</kbd>`;
      inhalt.querySelectorAll("[data-pk-ziel]").forEach(b => b.classList.toggle("an", +b.dataset.pkZiel === v));
      regler.style.setProperty("--p", ((v - regler.min) / Math.max(1, max - regler.min) * 100) + "%");
      void z;
    };
    regler.addEventListener("input", zeigen); zeigen();
  }
  aufgebenEl.hidden = !(sp && sp.modus === "ki" && !s.fertig);
  rz.hand = handKey; rz.bets = s.spieler.map(p => p.bet); rz.board = s.board.length; rz.erg = ergKey; rz.zug = zugKey;
  rz.offen = s.spieler.map(p => p.karten.some(Boolean));
  uhrTick();
}
function leisteHTML(s, meinZug, fehlt, zugKey) {
  const ich = s.ich, me = s.spieler[ich];
  const meineKarten = me.karten.filter(Boolean);
  const handInfo = me.inHand && me.aktiv && meineKarten.length === 2 ? `<div class="pk-meinehand">Deine Hand: <b>${esc(handText(meineKarten, s.board))}</b></div>` : "";
  if (!meinZug) {
    const t = s.phase === "showdown" ? (s.ergebnis?.gewinner.some(x => x.i === ich) ? "🎉 Du gewinnst diese Hand!" : "Hand vorbei – gleich geht's weiter.")
      : !me.inHand ? "Du bist ausgeschieden – schau zu, wer gewinnt."
      : !me.aktiv ? "Du hast gepasst – warte auf die nächste Hand."
      : me.allin ? "Du bist All-in – jetzt heißt es Daumen drücken! 🤞"
      : s.amZug >= 0 ? `${esc(s.spieler[s.amZug].name)} ist dran<span class="pk-punkte"></span>`
      : "Karten werden aufgedeckt …";
    return `<div class="pk-leiste">${handInfo}<div class="pk-warte">${t}</div></div>`;
  }
  const maxSetzen = me.chips + me.bet, schritt = s.blinds[0] || 5;
  const andereOffen = s.spieler.some((p, i) => i !== ich && p.aktiv && !p.allin);
  const kannErhoehen = andereOffen && fehlt < me.chips && maxSetzen > s.aktBet;
  const minZiel = Math.min(maxSetzen, s.aktBet + s.minRaise);
  const potNachCall = s.pot + fehlt;
  const presets = [["Min", minZiel], ["½ Pot", rundeAuf(s.aktBet + potNachCall / 2, schritt)], ["¾ Pot", rundeAuf(s.aktBet + potNachCall * .75, schritt)], ["Pot", rundeAuf(s.aktBet + potNachCall, schritt)]]
    .filter(([, v]) => v >= minZiel && v < maxSetzen).filter(([, v], i, a) => a.findIndex(x => x[1] === v) === i);
  presets.push(["All-in", maxSetzen]);
  const ziel = rz.zug === zugKey && rz.ziel >= minZiel && rz.ziel <= maxSetzen ? rz.ziel : minZiel;
  const callBetrag = Math.min(fehlt, me.chips);
  return `<div class="pk-leiste">${handInfo}<div class="pk-aktionen${rz.zug !== zugKey ? " neu" : ""}">
    <div class="pk-zuginfo"><b>Du bist dran!</b><span>${fehlt ? `Zum Mitgehen fehlen dir <b>${zahl(callBetrag)}</b> Chips.` : "Niemand hat gesetzt – du kannst kostenlos checken."}</span>${s.modus === "online" ? '<span class="pk-zeitbalken" style="--anteil:1"><i></i></span>' : ""}</div>
    <div class="pk-knopfreihe">
      ${fehlt ? '<button type="button" class="pk-fold" data-pk-akt="fold" title="Karten weglegen und diese Hand aufgeben">Passen <kbd>F</kbd></button>' : ""}
      <button type="button" class="pk-call" data-pk-akt="${fehlt ? "call" : "check"}" title="${fehlt ? "Den aktuellen Einsatz bezahlen" : "Weiter, ohne etwas zu setzen"}">${fehlt ? (fehlt >= me.chips ? `All-in ${zahl(me.chips)}` : `Mitgehen ${zahl(fehlt)}`) : "Checken"} <kbd>C</kbd></button>
      ${kannErhoehen ? `<button type="button" class="pk-erhoehen" data-pk-akt="raise">${s.aktBet ? 'Erhöhen<span class="pk-auf"> auf</span>' : "Setzen"} <b id="pkZiel">${zahl(ziel)}</b> <kbd>R</kbd></button>` : ""}
    </div>
    ${kannErhoehen ? `<div class="pk-raise">
      <div class="pk-presets">${presets.map(([t, v]) => `<button type="button" data-pk-ziel="${v}">${t}</button>`).join("")}</div>
      <div class="pk-regler"><button type="button" data-pk-schritt="-1" aria-label="Weniger">−</button>
        <input type="range" id="pkRegler" min="${minZiel}" max="${maxSetzen}" step="1" value="${ziel}" aria-label="Einsatz">
        <button type="button" data-pk-schritt="1" aria-label="Mehr">+</button></div>
    </div>` : ""}
  </div></div>`;
}
function endeHTML(s) {
  const sieg = s.sieger === s.ich, st = statLaden();
  // Platzierung: Sieger, dann wer zuletzt ausgeschieden ist
  const reihe = s.spieler.map((p, i) => ({p, i})).sort((a, b) => (b.i === s.sieger) - (a.i === s.sieger) || b.p.chips - a.p.chips || (b.p.rausNr || 99) - (a.p.rausNr || 99));
  const platz = reihe.map(({p, i}, r) => `<li class="${i === s.ich ? "ich" : ""}"><span>${["🥇", "🥈", "🥉", "4."][r]}</span>${avatar(p, 30)}<b>${esc(p.name)}${i === s.ich ? " (du)" : ""}</b>${p.weg ? "<small>hat verlassen</small>" : ""}</li>`).join("");
  const gastLobby = net.rolle === "gast";
  const knoepfe = s.modus === "ki" ? '<button type="button" class="pk-haupt" data-pk-nochmal>Nochmal spielen</button><button type="button" data-pk-start>Zur Auswahl</button>'
    : net.rolle === "host" ? (() => { const da = net.lobby.filter((x, i) => !i || x.conn?.open).length; return `<button type="button" class="pk-haupt" data-pk-revanche ${da < 2 ? "disabled" : ""}>Revanche (${da} Spieler)</button><button type="button" data-pk-lobby>Zur Lobby</button><button type="button" data-pk-start>Tisch schließen</button>`; })()
    : '<button type="button" data-pk-start>Tisch verlassen</button>';
  return `<div class="pk-ende"><h3>${sieg ? "🏆 Du gewinnst das Spiel!" : `${esc(s.spieler[s.sieger]?.name || "?")} gewinnt das Spiel`}</h3>
    ${sieg ? `<p class="pk-lohn">${esc(lohnText)}</p>` : ""}<ol class="pk-platz-liste">${platz}</ol>
    ${gastLobby ? '<p class="pk-klein">Bleib am Tisch – startet der Gastgeber eine Revanche, geht es automatisch weiter.</p>' : ""}
    <p class="pk-klein">Bilanz: ${st.siege} Siege aus ${st.spiele} Spielen${st.beste >= 0 ? ` · beste Hand: ${HAND_NAME[st.beste]}` : ""}</p>
    <div class="pk-knoepfe">${knoepfe}</div></div>`;
}
const statLaden = () => ({spiele: 0, siege: 0, haende: 0, beste: -1, ...lsGet("pokerStat", {})});
function endeBelohnung() {
  if (sp.belohnt) return; sp.belohnt = true;
  const sieg = sp.sieger === net.ich, st = statLaden(); st.spiele++; if (sieg) st.siege++; lsSet("pokerStat", st);
  lohnText = "";
  if (!sieg) return zeichnen();
  if (sp.durchAbgang) { lohnText = "Die anderen haben den Tisch verlassen – dafür gibt es keinen Sternenstaub."; return zeichnen(); }
  const heute = new Date().toLocaleDateString("de-DE"), t = lsGet("pokerTag", {}); if (t.tag !== heute) { t.tag = heute; t.n = 0; }
  const lohn = sp.modus === "ki" ? LOHN.ki + 20 * (sp.spieler.length - 2) : LOHN.online;
  if (t.n < LOHN_TAG) { t.n++; lsSet("pokerTag", t); const s = gStand(); s.staub += lohn; gSpeichern(s); try { gLeisteZeigen(); } catch {} lohnText = `+${lohn} ✨ Sternenstaub`; meldung(`+${lohn} ✨ Sternenstaub`, {icon: "🂡", titel: "Poker gewonnen!"}); }
  else lohnText = "Heute gab es schon genug Sternenstaub – morgen wieder!";
  zeichnen();
}
// Uhr des Spielers am Zug und Countdown bis zur nächsten Hand
function uhrTick() {
  const s = sicht; if (!s || !fenster.classList.contains("offen")) return;
  const vergangen = Date.now() - (s.empfangen || Date.now());
  if (s.modus === "online" && s.amZug >= 0) {
    const anteil = Math.max(0, s.zugRest - vergangen) / (s.zugZeit || ZUG_ZEIT);
    inhalt.querySelectorAll(".pk-sitz.dran .pk-uhr, .pk-zeitbalken").forEach(e => { e.style.setProperty("--anteil", anteil); e.classList.toggle("knapp", anteil < .25); });
  }
  const nx = document.getElementById("pkNaechste");
  if (nx) { const rest = Math.ceil(Math.max(0, s.naechsteRest - vergangen) / 1000); nx.textContent = rest ? `Nächste Hand in ${rest} s` : "Nächste Hand …"; }
}
setInterval(uhrTick, 250);

// ---------- Hilfe ----------
function hilfeZeigen(an = true) {
  if (!an) { hilfeEl.hidden = true; return; }
  const bsp = [[[14, "feuer"], [14, "wasser"]], [[9, "licht"], [9, "feuer"], [4, "wasser"], [4, "licht"]], [[7, "feuer"], [7, "licht"], [7, "wasser"]], [[5, "wasser"], [6, "feuer"], [7, "licht"], [8, "wasser"], [9, "finsternis"]],
    [[2, "feuer"], [6, "feuer"], [9, "feuer"], [11, "feuer"], [13, "feuer"]], [[10, "licht"], [10, "wasser"], [10, "feuer"], [3, "licht"], [3, "finsternis"]], [[12, "feuer"], [12, "licht"], [12, "wasser"], [12, "finsternis"]],
    [[5, "wasser"], [6, "wasser"], [7, "wasser"], [8, "wasser"], [9, "wasser"]], [[10, "licht"], [11, "licht"], [12, "licht"], [13, "licht"], [14, "licht"]]];
  const mini = ([r, e]) => { const a = D_ATTR[e]; return `<span class="pk-mini ${["feuer", "licht"].includes(e) ? "warm" : "kalt"}" style="--c:${a.c}">${rangTxt(r)}<i>${a.s}</i></span>`; };
  hilfeEl.innerHTML = `<div class="pk-hilfe-box" role="dialog" aria-label="So geht Poker"><button type="button" class="pk-zu" data-pk-hilfe-zu aria-label="Schließen">×</button>
    <h3>So geht Texas Hold'em</h3>
    <ol class="pk-schritte">
      <li><b>Zwei Karten nur für dich.</b> Jeder bekommt 2 verdeckte Karten. Zwei Spieler zahlen vorher Pflichteinsätze (Small & Big Blind).</li>
      <li><b>Gemeinsame Karten.</b> In die Mitte kommen nach und nach 5 Karten für alle: erst 3 (Flop), dann 1 (Turn), dann 1 (River).</li>
      <li><b>Setzrunden.</b> Vor jeder neuen Karte wird gesetzt. Du kannst <em>passen</em> (aufgeben), <em>checken</em> (weiter ohne Einsatz, nur wenn niemand gesetzt hat), <em>mitgehen</em> (Einsatz bezahlen) oder <em>erhöhen</em>.</li>
      <li><b>Showdown.</b> Wer am Ende noch dabei ist, zeigt die Karten. Die beste Kombination aus 5 von 7 Karten (deine 2 + die 5 in der Mitte) gewinnt den Pot.</li>
      <li><b>Ziel:</b> Alle Chips gewinnen. Wer keine Chips mehr hat, scheidet aus. Alle ${BLIND_HAENDE} Hände steigen die Blinds.</li>
    </ol>
    <h4>Hand-Rangliste <small>(oben = am stärksten)</small></h4>
    <ul class="pk-rangliste">${HAND_NAME.map((h, i) => ({h, i})).reverse().map(({h, i}) => `<li><b>${h}</b><span class="pk-mini-reihe">${(bsp[i - 1] || [[13, "finsternis"]]).map(mini).join("")}</span><small>${HAND_INFO[i]}</small></li>`).join("")}</ul>
    <h4>Die Karten</h4>
    <p>Die 4 Farben sind die Duell-Elemente ${EL.map(e => `${D_ATTR[e].s}`).join(" ")}. Die Werte gehen von 2 bis Ass (J, Q, K, A) und richten sich nach der Duell-Power der Karte – die stärkste Karte eines Elements ist das Ass.</p>
    <h4>Tasten</h4>
    <p><kbd>F</kbd> Passen · <kbd>C</kbd> / <kbd>Leertaste</kbd> Checken bzw. Mitgehen · <kbd>R</kbd> Erhöhen · <kbd>←</kbd> <kbd>→</kbd> Einsatz ändern · <kbd>?</kbd> diese Hilfe</p>
    <div class="pk-knoepfe"><button type="button" class="pk-haupt" data-pk-hilfe-zu>Verstanden</button></div></div>`;
  hilfeEl.hidden = false;
  lsSet("pokerHilfe", 1);
  hilfeEl.querySelector(".pk-haupt").focus();
}
hilfeEl.addEventListener("click", e => { if (e.target === hilfeEl || e.target.closest("[data-pk-hilfe-zu]")) hilfeZeigen(false); });

// ---------- Startbildschirm & Lobby ----------
function startZeigen(hinweis) {
  trennen(); sp = null; sicht = null; infoEl.textContent = ""; aufgebenEl.hidden = true;
  const st = statLaden();
  inhalt.innerHTML = `<div class="pk-start">
    ${hinweis ? `<div class="pk-hinweis">${hinweis}</div>` : ""}
    <div class="pk-logo">🂡 <span>Texas Hold'em</span></div>
    <p>Jeder startet mit <b>1.000 Spielchips</b> – wer am Ende alle Chips hat, gewinnt. Die Kartenfarben sind die Duell-Elemente.</p>
    <button type="button" class="pk-regeln" data-pk-hilfe>❓ Neu bei Poker? So funktioniert's</button>
    <div class="pk-modi">
      <section><h3>🤖 Gegen KI</h3><p>Zum Üben – gegen wie viele Gegner?</p>
        <div class="pk-knoepfe">${[1, 2, 3].map(k => `<button type="button" class="pk-haupt" data-pk-ki="${k}">${k} Gegner</button>`).join("")}</div></section>
      <section><h3>👥 Mit Freunden</h3><p>Bis zu 4 Spieler. Erstelle einen Tisch und lade Freunde ein – oder tritt mit einem Code bei.</p>
        <div class="pk-knoepfe"><button type="button" class="pk-haupt" data-pk-host>Tisch erstellen</button></div>
        <div class="pk-beitreten"><input id="pkCode" maxlength="5" placeholder="CODE" autocomplete="off" aria-label="Tisch-Code"><button type="button" data-pk-beitreten>Beitreten</button></div></section>
    </div>
    <p class="pk-klein">Gewinnst du ein Spiel, gibt es Sternenstaub (gegen KI ${LOHN.ki}–${LOHN.ki + 40} ✨, online ${LOHN.online} ✨, höchstens ${LOHN_TAG}× am Tag). Bilanz: ${st.siege} Siege aus ${st.spiele} Spielen${st.beste >= 0 ? ` · beste Hand: ${HAND_NAME[st.beste]}` : ""}</p></div>`;
  const c = document.getElementById("pkCode");
  c.addEventListener("input", () => c.value = c.value.toUpperCase().replace(/[^A-Z0-9]/g, ""));
  c.addEventListener("keydown", e => { if (e.key === "Enter") inhalt.querySelector("[data-pk-beitreten]").click(); });
}
const meinName = () => (typeof fName === "function" && fName()) || "Ich";
const meinBild = () => typeof fStand === "function" ? fStand().bild || null : null;
// Fester Schlüssel pro Gerät/Konto – damit man nach einem Verbindungsabbruch an seinen Platz zurückkommt
function meinSchluessel() {
  try { const id = typeof fStand === "function" ? fStand().id : ""; if (id) return String(id); } catch {}
  let k = lsGet("pkSchluessel", ""); if (!k) { k = Math.random().toString(36).slice(2, 12); lsSet("pkSchluessel", k); } return k;
}
function trennen() {
  clearTimeout(timer); clearTimeout(zugTimer); clearTimeout(net.verbindeT);
  if (net.rolle === "gast") senden(net.conns[0], {t: "tschuess"});
  net.conns.forEach(c => { try { c.close(); } catch {} }); try { net.peer?.destroy(); } catch {}
  Object.assign(net, {peer: null, conns: [], rolle: null, code: "", lobby: [], ich: 0, zuletzt: new Map(), hostZuletzt: 0});
}
function warte(html) { inhalt.innerHTML = `<div class="pk-start"><div class="pk-lade"></div>${html}<div class="pk-knoepfe"><button type="button" data-pk-start>Abbrechen</button></div></div>`; }
// Gastgeber
async function hosten(einladen) {
  warte("<p>Erstelle Tisch …</p>");
  try { await dPeerLaden(); } catch { return startZeigen("Online-Spiele konnten nicht geladen werden."); }
  trennen(); sp = null; sicht = null;
  const code = dCodeNeu(), peer = new Peer(PK_PEER + code);
  Object.assign(net, {peer, rolle: "host", code, ich: 0, lobby: [{name: meinName(), bild: meinBild(), key: meinSchluessel()}]});
  peer.on("open", () => { if (net.peer !== peer) return; lobbyZeigen(); if (einladen) einladen(code); });
  peer.on("error", e => { if (net.peer !== peer) return; if (e.type === "unavailable-id") hosten(einladen); else if (!sp) startZeigen("Verbindungsfehler: " + esc(e.type || "")); });
  peer.on("disconnected", () => { if (net.peer === peer) try { peer.reconnect(); } catch {} });   // Vermittlungsserver weg: neu anmelden, laufende Verbindungen bleiben
  peer.on("connection", conn => {
    conn.on("open", () => net.zuletzt.set(conn, Date.now()));
    conn.on("data", d => hostDaten(conn, d));
    const weg = () => verbindungWeg(conn);
    conn.on("close", weg); conn.on("error", weg);
  });
}
function verbindungWeg(conn, absichtlich) {
  if (!net.zuletzt.has(conn) && !absichtlich) return;
  net.zuletzt.delete(conn);
  const j = net.lobby.findIndex(x => x.conn === conn);
  if (!sp || sp.fertig) {
    if (j > 0) { net.lobby.splice(j, 1); if (!sp) { lobbyZeigen(); lobbySenden(); } else zeichnen(); }
    return;
  }
  const p = sp.spieler.find(x => x.conn === conn);
  if (p && !p.weg) {
    p.weg = true; p.verlassen = !!absichtlich; log(absichtlich ? `🚪 ${p.name} hat den Tisch verlassen` : `📴 ${p.name} hat die Verbindung verloren`);
    if (sp.amZug === p.idx) aktion(p.idx, autoAkt(p)); else verteilen();
  }
}
function hostDaten(conn, d) {
  if (!d || typeof d !== "object") return;
  net.zuletzt.set(conn, Date.now());
  if (d.t === "hallo") return hallo(conn, d);
  if (d.t === "tschuess") { verbindungWeg(conn, true); try { conn.close(); } catch {} return; }
  if (!sp) return;
  const p = sp.spieler.find(x => x.conn === conn); if (!p) return;
  if (p.weg && !sp.fertig) { p.weg = false; p.verlassen = false; log(`📶 ${p.name} ist wieder da`); verteilen(); }
  if (d.t === "aktion" && !sp.fertig) {
    // Ungültig (z. B. veraltete Ansicht)? Dann bekommt der Spieler den aktuellen Stand, damit seine Knöpfe wieder gehen.
    if (!aktion(p.idx, String(d.art), d.ziel)) senden(conn, {t: "sicht", s: sichtFuer(p.idx)});
  }
}
function hallo(conn, d) {
  const key = String(d.key || "").slice(0, 40), name = String(d.name || "Gast").slice(0, 20), bild = typeof pbPruefen === "function" ? pbPruefen(d.bild) : null;
  if (sp && !sp.fertig) {
    // Spiel läuft: nur wer schon mitspielt, darf zurück an seinen Platz
    const p = key && sp.spieler.find(x => !x.ki && x.idx !== 0 && x.key === key);
    if (!p) return senden(conn, {t: "voll", grund: "laeuft"});
    const alt = p.conn; p.conn = conn; p.weg = false; p.verlassen = false;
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
const lobbySenden = () => net.lobby.forEach((x, i) => { if (i) senden(x.conn, {t: "lobby", spieler: net.lobby.map(y => ({name: y.name, bild: y.bild})), code: net.code, laeuftNoch: !!sp}); });
function plaetzeHTML(liste) {
  return `<div class="pk-plaetze">${[0, 1, 2, 3].map(i => { const x = liste[i]; return `<div class="pk-platz${x ? " voll" : ""}">${x ? `${avatar({name: x.name, bild: x.bild}, 40)}<b>${esc(x.name)}</b><small>${i === 0 ? "👑 Gastgeber" : "bereit"}</small>` : "<span>Platz frei</span>"}</div>`; }).join("")}</div>`;
}
function lobbyZeigen() {
  infoEl.textContent = "Lobby";
  const freunde = typeof fStand === "function" ? fStand().liste.filter(f => typeof fOnline === "function" && fOnline(f.id)) : [];
  const drin = new Set(net.lobby.map(x => x.key));
  inhalt.innerHTML = `<div class="pk-start pk-lobby"><h3>🂡 Dein Tisch</h3>
    <div class="pk-code-box"><span>Tisch-Code</span><b class="pk-code">${net.code}</b><button type="button" data-pk-kopie>📋 Kopieren</button></div>
    ${plaetzeHTML(net.lobby)}
    ${freunde.length ? `<h4>Freunde einladen</h4><div class="pk-freunde">${freunde.map(f => drin.has(String(f.id)) ? `<button type="button" disabled>✓ ${esc(f.name)} ist da</button>` : `<button type="button" data-pk-einladen="${esc(f.id)}">✉ ${esc(f.name)} einladen</button>`).join("")}</div>`
      : '<p class="pk-klein">Freunde, die gerade online sind, kannst du hier direkt einladen. Oder schick ihnen den Code.</p>'}
    <div class="pk-knoepfe"><button type="button" class="pk-haupt" data-pk-los ${net.lobby.length < 2 ? "disabled" : ""}>${net.lobby.length < 2 ? "Warte auf Mitspieler …" : `Spiel starten (${net.lobby.length} Spieler)`}</button><button type="button" data-pk-start>Tisch schließen</button></div></div>`;
}
// Gast
async function beitreten(code) {
  code = String(code || "").toUpperCase();
  warte(`<p>Verbinde mit Tisch <b>${esc(code)}</b> …</p>`);
  try { await dPeerLaden(); await dDatenLaden(); } catch { return startZeigen("Online-Spiele konnten nicht geladen werden."); }
  trennen(); sp = null; sicht = null;
  const peer = new Peer(); Object.assign(net, {peer, rolle: "gast", code});
  net.verbindeT = setTimeout(() => { if (net.peer === peer && !net.hostZuletzt) startZeigen(`Tisch „${esc(code)}“ antwortet nicht. Prüf den Code oder versuch es gleich nochmal.`); }, 15000);
  peer.on("open", () => {
    if (net.peer !== peer) return;
    const conn = peer.connect(PK_PEER + code, {reliable: true}); net.conns = [conn];
    conn.on("open", () => { net.hostZuletzt = Date.now(); conn.send({t: "hallo", name: meinName(), bild: meinBild(), key: meinSchluessel()}); });
    conn.on("data", d => { if (net.conns[0] === conn) gastDaten(d); });
    const weg = () => { if (net.conns[0] !== conn) return; net.conns = []; verlorenZeigen(); };
    conn.on("close", weg); conn.on("error", weg);
  });
  peer.on("error", e => { if (net.peer !== peer) return; startZeigen(e.type === "peer-unavailable" ? `Tisch „${esc(code)}“ gibt es nicht (mehr).` : "Verbindungsfehler: " + esc(e.type || "")); });
}
function verlorenZeigen() {
  const laeuft = sicht && !sicht.fertig, code = net.code;
  trennen(); sp = null; sicht = null; infoEl.textContent = "";
  if (!laeuft) return startZeigen("Der Tisch wurde geschlossen.");
  inhalt.innerHTML = `<div class="pk-start"><div class="pk-logo">📴</div><h3>Verbindung zum Tisch verloren</h3>
    <p>Dein Platz bleibt frei – verbinde dich neu, dann spielst du ab der nächsten Hand weiter.</p>
    <div class="pk-knoepfe"><button type="button" class="pk-haupt" data-pk-neu="${esc(code)}">🔄 Neu verbinden</button><button type="button" data-pk-start>Zur Auswahl</button></div></div>`;
}
function gastDaten(d) {
  if (!d || typeof d !== "object") return;
  net.hostZuletzt = Date.now(); clearTimeout(net.verbindeT);
  if (d.t === "voll") return startZeigen(d.grund === "laeuft" ? "An diesem Tisch läuft gerade ein Spiel. Warte, bis es vorbei ist, oder lass dir einen neuen Code geben." : "Der Tisch ist voll (4 Spieler).");
  if (d.t === "lobby") {
    if (d.laeuftNoch && sicht?.fertig) return;   // Gastgeber schaut noch auf den Endstand
    sicht = null; infoEl.textContent = "Lobby";
    const liste = (Array.isArray(d.spieler) ? d.spieler : []).slice(0, 4).map(x => ({name: String(x?.name || "?").slice(0, 20), bild: typeof pbPruefen === "function" ? pbPruefen(x?.bild) : null}));
    inhalt.innerHTML = `<div class="pk-start pk-lobby"><h3>🂡 Am Tisch ${esc(net.code)}</h3>${plaetzeHTML(liste)}
      <p>Warte, bis ${esc(liste[0]?.name || "der Gastgeber")} das Spiel startet<span class="pk-punkte"></span></p>
      <button type="button" class="pk-regeln" data-pk-hilfe>❓ Regeln & Hand-Rangliste</button>
      <div class="pk-knoepfe"><button type="button" data-pk-start>Tisch verlassen</button></div></div>`;
    return;
  }
  if (d.t === "sicht" && d.s) {
    const s = d.s; if (!Array.isArray(s.spieler) || s.spieler.length > 4 || s.spieler.length < 2) return;
    s.board = (Array.isArray(s.board) ? s.board : []).map(kartePruefen).filter(Boolean).slice(0, 5);
    s.spieler.forEach(p => { p.karten = (Array.isArray(p.karten) ? p.karten : []).slice(0, 2).map(c => c ? kartePruefen(c) : null); p.name = String(p.name || "").slice(0, 20); p.beste = Array.isArray(p.beste) ? p.beste.slice(0, 5).map(String) : null; });
    s.log = (Array.isArray(s.log) ? s.log : []).slice(0, 8).map(t => String(t).slice(0, 120));
    if (!(s.ich >= 0 && s.ich < s.spieler.length)) return;
    s.empfangen = Date.now(); net.ich = s.ich;
    const vorher = sicht; sicht = s;
    // Statistik der eigenen Hand beim Showdown (einmal pro Hand)
    if (s.phase === "showdown" && s.ergebnis && !s.ergebnis.kampflos && gastDaten.statHand !== s.id + s.handNr) { gastDaten.statHand = s.id + s.handNr; statHand(s.spieler[s.ich], false); }
    if (s.fertig && gastDaten.belohnt !== s.id) { gastDaten.belohnt = s.id; sp = {belohnt: false, sieger: s.sieger, modus: "online", spieler: s.spieler, durchAbgang: s.durchAbgang}; endeBelohnung(); sp = null; }
    void vorher;
    zeichnen();
  }
}
// Herzschlag (Verbindung offen halten, Abbrüche erkennen)
setInterval(() => {
  const jetzt = Date.now();
  if (net.rolle === "gast") {
    senden(net.conns[0], {t: "ping"});
    if (net.conns[0] && net.hostZuletzt && jetzt - net.hostZuletzt > WEG_ZEIT) { const c = net.conns[0]; net.conns = []; try { c?.close(); } catch {} verlorenZeigen(); }
  } else if (net.rolle === "host") {
    net.lobby.forEach(x => senden(x.conn, {t: "ping"}));
    // Wer lange nichts geschickt hat, gilt als weg (passt dann automatisch, kann aber zurückkommen)
    net.lobby.forEach(x => { if (!x.conn) return; const z = net.zuletzt.get(x.conn); if (z && jetzt - z > WEG_ZEIT) { const c = x.conn; verbindungWeg(c); try { c.close(); } catch {} } });
  }
}, 4000);

// ---------- Eingaben ----------
function meineAktion(art, ziel) {
  if (!sicht || sicht.amZug !== sicht.ich || sicht.fertig) return;
  if (net.rolle === "gast") {
    if (!net.conns[0]?.open) return;
    net.conns[0].send({t: "aktion", art, ziel});
    const leiste = inhalt.querySelector(".pk-aktionen"); leiste?.classList.add("gesendet");
    const merk = sicht;   // keine Antwort? Dann Knöpfe nach 4 s wieder freigeben
    setTimeout(() => { if (sicht === merk) inhalt.querySelector(".pk-aktionen")?.classList.remove("gesendet"); }, 4000);
  } else aktion(sicht.ich, art, ziel);
}
function reglerSchritt(richtung) {
  const r = document.getElementById("pkRegler"); if (!r) return;
  const schritt = Math.max(5, sicht?.blinds?.[1] || 10);
  r.value = Math.max(+r.min, Math.min(+r.max, +r.value + richtung * schritt)); r.dispatchEvent(new Event("input"));
}
fenster.addEventListener("click", e => {
  const t = e.target;
  if (t.closest("[data-pk-hilfe]")) return hilfeZeigen(true);
  if (!inhalt.contains(t)) return;
  const ki = t.closest("[data-pk-ki]"); if (ki) { trennen(); net.ich = 0; net.rolle = null; spielStarten("ki", [{name: meinName(), bild: meinBild()}], +ki.dataset.pkKi); return; }
  if (t.closest("[data-pk-nochmal]")) { const n = sp.spieler.length - 1; spielStarten("ki", [{name: meinName(), bild: meinBild()}], n); return; }
  if (t.closest("[data-pk-start]")) {
    if (net.rolle === "gast" && sicht && !sicht.fertig && !confirm("Das laufende Spiel verlassen?")) return;
    return startZeigen();
  }
  if (t.closest("[data-pk-host]")) return hosten();
  const neu = t.closest("[data-pk-neu]"); if (neu) return beitreten(neu.dataset.pkNeu);
  if (t.closest("[data-pk-beitreten]")) { const c = document.getElementById("pkCode"); return c.value.length === 5 ? beitreten(c.value) : (c.focus(), c.classList.add("fehler"), setTimeout(() => c.classList.remove("fehler"), 600)); }
  if (t.closest("[data-pk-kopie]")) { const b = t.closest("[data-pk-kopie]"); navigator.clipboard?.writeText(net.code).then(() => b.textContent = "✓ Kopiert").catch(() => {}); return; }
  const ei = t.closest("[data-pk-einladen]"); if (ei) { fSenden(ei.dataset.pkEinladen, {t: "poker", code: net.code, info: `Tisch ${net.code} · ${net.lobby.length}/4`}); ei.disabled = true; ei.textContent = "✓ Eingeladen"; return; }
  if (t.closest("[data-pk-los]")) { if (net.lobby.length < 2) return; spielStarten("online", net.lobby, 0); return; }
  if (t.closest("[data-pk-revanche]")) {
    net.lobby = net.lobby.filter((x, i) => !i || x.conn?.open);
    if (net.lobby.length < 2) return zeichnen();
    spielStarten("online", net.lobby, 0); return;
  }
  if (t.closest("[data-pk-lobby]")) { clearTimeout(timer); sp = null; sicht = null; net.lobby = net.lobby.filter((x, i) => !i || x.conn?.open); lobbyZeigen(); lobbySenden(); return; }
  const sc = t.closest("[data-pk-schritt]"); if (sc) return reglerSchritt(+sc.dataset.pkSchritt);
  const zi = t.closest("[data-pk-ziel]"); if (zi) { const r = document.getElementById("pkRegler"); if (r) { r.value = zi.dataset.pkZiel; r.dispatchEvent(new Event("input")); } return; }
  const ak = t.closest("[data-pk-akt]"); if (ak) {
    const art = ak.dataset.pkAkt, r = document.getElementById("pkRegler");
    if (art === "raise" && r) { const v = +r.value; return meineAktion(v >= +r.max ? "allin" : "raise", v); }
    return meineAktion(art, 0);
  }
});
document.addEventListener("keydown", e => {
  if (!fenster.classList.contains("offen")) return;
  if (e.key === "Escape") { e.stopImmediatePropagation(); if (!hilfeEl.hidden) return hilfeZeigen(false); schliessen(); return; }
  if (e.target.closest?.("input:not([type=range])")) return;
  if (e.key === "?") { e.preventDefault(); return hilfeZeigen(hilfeEl.hidden); }
  if (!hilfeEl.hidden || !sicht || sicht.amZug !== sicht.ich || sicht.fertig || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === "f") inhalt.querySelector(".pk-fold")?.click();
  else if (k === "c" || e.key === " ") { e.preventDefault(); inhalt.querySelector(".pk-call")?.click(); }
  else if (k === "r") inhalt.querySelector(".pk-erhoehen")?.click();
  else if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); reglerSchritt(1); }
  else if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); reglerSchritt(-1); }
}, true);
fenster.querySelector("[data-pk-zu]").addEventListener("click", () => schliessen());
function schliessen() {
  const online = net.rolle === "host" || net.rolle === "gast";
  const laeuft = online && ((sp && !sp.fertig) || (net.rolle === "gast" && sicht && !sicht.fertig));
  if (laeuft && !confirm(net.rolle === "host" ? "Du bist Gastgeber – wenn du gehst, endet das Spiel für alle. Wirklich verlassen?" : "Das laufende Spiel verlassen?")) return;
  hilfeZeigen(false);
  // Ein KI-Spiel bleibt erhalten und geht beim nächsten Öffnen weiter
  if (!online && sp && sp.modus === "ki" && !sp.fertig) { fenster.classList.remove("offen"); document.body.style.overflow = ""; return; }
  trennen(); sp = null; sicht = null; fenster.classList.remove("offen"); document.body.style.overflow = "";
}

// ---------- Öffnen (von außen) ----------
async function oeffnen(art, code, einladen) {
  fenster.classList.add("offen"); document.body.style.overflow = "hidden";
  if (!art && sp && sp.modus === "ki" && !sp.fertig) { rz.hand = null; zeichnen(); return; }
  inhalt.innerHTML = '<div class="pk-start"><div class="pk-lade"></div><p class="pk-klein">Lädt …</p></div>';
  try { await gLaden(); await dDatenLaden(); } catch { inhalt.innerHTML = '<p class="pk-klein">Die Karten konnten nicht geladen werden.</p>'; return; }
  if (art === "beitreten") return beitreten(code);
  if (art === "einladen") return hosten(einladen);
  if (!sp) startZeigen(); else zeichnen();
  if (!lsGet("pokerHilfe", 0)) hilfeZeigen(true);
}
window.pokerOeffnen = oeffnen;
window.pkTun = () => sicht && !sicht.fertig ? (sicht.modus === "ki" ? "spielt Poker gegen die KI" : "spielt Poker mit Freunden") : "sitzt am Pokertisch";
})();
