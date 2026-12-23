// ===== Poker (Texas Hold'em) für 2–4 Spieler =====
// Gespielt wird um Spielchips (jeder startet mit 1.000), nicht um Sternenstaub. Wer am Ende alle Chips hat, gewinnt
// und bekommt einen kleinen Sternenstaub-Bonus (Tageslimit). Allein gegen 1–3 KI-Gegner oder online mit Freunden.
// Kartenfarben sind die Duell-Elemente (🔥 ☀ 💧 🌑), die Werte 2 bis Ass richten sich nach der Duell-Power – wie beim Solitär.
// Online rechnet der Gastgeber das ganze Spiel; jeder bekommt nur seine eigenen Karten zu sehen.
(() => {
const PK_PEER = "babachu38-poker-", START_CHIPS = 1000, BLINDS = [10, 20, 30, 50, 75, 100, 150, 200, 300, 400, 600, 800, 1000], BLIND_HAENDE = 5;
const EL = ["feuer", "licht", "wasser", "finsternis"], RANG_TXT = {11: "J", 12: "Q", 13: "K", 14: "A"};
const rangTxt = r => RANG_TXT[r] || String(r);
const HAND_NAME = ["Höchste Karte", "Ein Paar", "Zwei Paare", "Drilling", "Straße", "Flush", "Full House", "Vierling", "Straight Flush", "Royal Flush"];
const KI_NAMEN = [["Mochi", "🐱"], ["Professor Pfote", "🎩"], ["Luna", "🌙"], ["Tiger", "🐯"], ["Krümel", "🍪"], ["Nebel", "🌫"]];
const LOHN = {ki: 40, online: 100}, LOHN_TAG = 2, ZUG_ZEIT = 30000;

// ---------- Fenster ----------
const fenster = document.createElement("div");
fenster.className = "pk"; fenster.setAttribute("role", "dialog"); fenster.setAttribute("aria-modal", "true"); fenster.setAttribute("aria-label", "Poker");
fenster.innerHTML = `<div class="pk-kopf"><b>🂡 Poker</b><span class="pk-info" id="pkInfo"></span><button type="button" class="pk-zu" data-pk-zu aria-label="Schließen">×</button></div><div class="pk-inhalt" id="pkInhalt"></div>`;
document.body.appendChild(fenster);
const inhalt = fenster.querySelector("#pkInhalt"), infoEl = fenster.querySelector("#pkInfo");

// ---------- Bewertung ----------
// Karte: {k: kartenId, e: element, r: 2..14}. Ergebnis: Zahl (größer = besser) + Kategorie.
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
  if (gruppen[0][0] === 4) return {w: wert(7, gruppen[0][1], ohne(gruppen[0][1])[0]), kat: 7};
  if (gruppen[0][0] === 3 && gruppen[1]?.[0] >= 2) return {w: wert(6, gruppen[0][1], gruppen[1][1]), kat: 6};
  for (const e in proFarbe) if (proFarbe[e].length >= 5) { const f = proFarbe[e].sort((a, b) => b - a).slice(0, 5); return {w: wert(5, ...f), kat: 5}; }
  const st = strasse(rs); if (st) return {w: wert(4, st), kat: 4};
  if (gruppen[0][0] === 3) return {w: wert(3, gruppen[0][1], ...ohne(gruppen[0][1]).slice(0, 2)), kat: 3};
  if (gruppen[0][0] === 2 && gruppen[1]?.[0] === 2) return {w: wert(2, gruppen[0][1], gruppen[1][1], ohne(gruppen[0][1], gruppen[1][1])[0]), kat: 2};
  if (gruppen[0][0] === 2) return {w: wert(1, gruppen[0][1], ...ohne(gruppen[0][1]).slice(0, 3)), kat: 1};
  return {w: wert(0, ...sort.slice(0, 5)), kat: 0};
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
let sp = null;   // {modus, spieler:[...], deck, board, dealer, handNr, phase, amZug, aktBet, minRaise, gehandelt:Set, log, ergebnis, fertig}
const net = {peer: null, conns: [], rolle: null, code: "", zuletzt: new Map(), lobby: [], ich: 0};
let sicht = null, timer = null, zugTimer = null, lohnText = "";

function spielStarten(modus, menschen, kiAnzahl) {
  lohnText = ""; zeichnen.board = 0;
  const spieler = menschen.map((m, i) => ({name: m.name, bild: m.bild || null, ki: false, chips: START_CHIPS, conn: m.conn || null, idx: i}));
  const namen = mischen(KI_NAMEN).slice(0, kiAnzahl);
  namen.forEach(([n, emo]) => spieler.push({name: n, emoji: emo, ki: true, chips: START_CHIPS, mut: .7 + Math.random() * .7, idx: spieler.length}));
  sp = {modus, spieler, dealer: Math.floor(Math.random() * spieler.length), handNr: 0, log: [], fertig: false};
  neueHand();
}
const lebende = () => sp.spieler.filter(p => p.chips > 0 || p.inHand);
const naechster = (i, bed) => { const n = sp.spieler.length; for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (bed(sp.spieler[j])) return j; } return -1; };
const blinds = () => { const st = Math.min(BLINDS.length - 1, Math.floor((sp.handNr - 1) / BLIND_HAENDE)); return [BLINDS[st] / 2 >= 5 ? Math.round(BLINDS[st] / 2 / 5) * 5 : 5, BLINDS[st]]; };
function log(t) { sp.log.unshift(t); sp.log.length = Math.min(sp.log.length, 6); }

function neueHand() {
  clearTimeout(timer);
  const imSpiel = sp.spieler.filter(p => p.chips > 0 && !p.weg);
  if (imSpiel.length <= 1) return spielEnde(imSpiel[0] || sp.spieler.reduce((a, b) => a.chips >= b.chips ? a : b));
  sp.handNr++;
  sp.spieler.forEach(p => Object.assign(p, {karten: [], bet: 0, total: 0, aktiv: p.chips > 0 && !p.weg, allin: false, inHand: p.chips > 0 && !p.weg, zeig: false, gewinn: 0, handName: ""}));
  sp.dealer = naechster(sp.dealer, p => p.aktiv);
  sp.deck = mischen(deckBauen()); sp.board = []; sp.ergebnis = null; sp.phase = "preflop";
  const [kb, gb] = blinds(), zwei = imSpiel.length === 2;
  const sbI = zwei ? sp.dealer : naechster(sp.dealer, p => p.aktiv), bbI = naechster(sbI, p => p.aktiv);
  sp.sbI = sbI; sp.bbI = bbI; sp.blinds = [kb, gb];
  setzen(sbI, Math.min(kb, sp.spieler[sbI].chips)); setzen(bbI, Math.min(gb, sp.spieler[bbI].chips));
  for (let r = 0; r < 2; r++) sp.spieler.forEach(p => { if (p.aktiv) p.karten.push(sp.deck.pop()); });
  sp.aktBet = gb; sp.minRaise = gb; sp.gehandelt = new Set();
  sp.amZug = naechster(bbI, p => p.aktiv && !p.allin);
  log(`Hand ${sp.handNr} · Blinds ${kb}/${gb}`);
  if (sp.handNr > 1 && (sp.handNr - 1) % BLIND_HAENDE === 0) log(`⬆ Blinds steigen auf ${kb}/${gb}`);
  if (sp.amZug < 0 || rundeFertig()) return weiterNachRunde();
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
  if (art === "fold") { p.aktiv = false; log(`${p.name} passt`); }
  else if (art === "check") { if (fehlt > 0) return false; log(`${p.name} schiebt`); }
  else if (art === "call") { if (fehlt <= 0) return aktion(i, "check"); setzen(i, fehlt); log(`${p.name} geht mit${p.allin ? " (All-in)" : ""}`); }
  else if (art === "raise" || art === "allin") {
    let auf = art === "allin" ? p.bet + p.chips : Math.floor(+ziel || 0);
    auf = Math.min(auf, p.bet + p.chips);
    if (auf <= sp.aktBet) return fehlt > 0 ? aktion(i, "call") : aktion(i, "check");
    if (auf < sp.aktBet + sp.minRaise && auf < p.bet + p.chips) auf = sp.aktBet + sp.minRaise;
    const erhoehung = auf - sp.aktBet;
    setzen(i, auf - p.bet);
    if (erhoehung >= sp.minRaise) { sp.minRaise = erhoehung; sp.gehandelt = new Set(); }
    sp.aktBet = auf;
    log(`${p.name} ${p.allin ? "geht All-in mit" : sp.board.length || sp.aktBet > sp.blinds[1] ? "erhöht auf" : "erhöht auf"} ${auf}`);
  } else return false;
  sp.gehandelt.add(i); sp.letzteAktion = {i, art, t: Date.now()};
  clearTimeout(zugTimer);
  if (sp.spieler.filter(x => x.aktiv).length === 1) { verteilen(); timer = setTimeout(() => showdown(true), 700); return true; }
  if (rundeFertig()) { verteilen(); timer = setTimeout(weiterNachRunde, 650); return true; }
  sp.amZug = naechster(i, x => x.aktiv && !x.allin);
  verteilen(); zugStarten();
  return true;
}
function weiterNachRunde() {
  sp.spieler.forEach(p => p.bet = 0); sp.aktBet = 0; sp.minRaise = sp.blinds[1]; sp.gehandelt = new Set();
  if (sp.spieler.filter(x => x.aktiv).length <= 1) return showdown(true);
  const n = {preflop: 3, flop: 1, turn: 1}[sp.phase];
  if (!n) return showdown(false);
  sp.deck.pop(); for (let k = 0; k < n; k++) sp.board.push(sp.deck.pop());
  sp.phase = {preflop: "flop", flop: "turn", turn: "river"}[sp.phase];
  const offen = sp.spieler.filter(p => p.aktiv && !p.allin);
  if (offen.length <= 1) { sp.spieler.forEach(p => { if (p.aktiv) p.zeig = true; }); sp.amZug = -1; verteilen(); timer = setTimeout(weiterNachRunde, 1300); return; }
  sp.amZug = naechster(sp.dealer, p => p.aktiv && !p.allin);
  verteilen(); zugStarten();
}
function showdown(kampflos) {
  clearTimeout(timer); clearTimeout(zugTimer);
  sp.phase = "showdown"; sp.amZug = -1;
  const drin = sp.spieler.filter(p => p.aktiv);
  if (!kampflos) drin.forEach(p => { p.zeig = true; const b = bewerten7([...p.karten, ...sp.board]); p.wert = b.w; p.handName = HAND_NAME[b.kat]; });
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
  const gw = [...gewinner];
  sp.ergebnis = {kampflos, toepfe: toepfe.length, gewinner: gw.map(p => ({i: p.idx, betrag: p.gewinn, hand: p.handName}))};
  log(gw.map(p => `🏆 ${p.name} gewinnt ${p.gewinn}${p.handName && !kampflos ? ` (${p.handName})` : ""}`).join(" · "));
  // Statistik (nur für mich)
  const ich = sp.spieler[net.ich];
  if (ich && !kampflos && ich.handName) { const st = statLaden(); st.haende++; const kat = HAND_NAME.indexOf(ich.handName); if (kat > (st.beste ?? -1)) st.beste = kat; lsSet("pokerStat", st); }
  verteilen();
  timer = setTimeout(neueHand, kampflos ? 2200 : 4200);
}
function spielEnde(sieger) {
  clearTimeout(timer); clearTimeout(zugTimer);
  sp.fertig = true; sp.amZug = -1; sp.phase = "ende"; sp.sieger = sieger.idx;
  log(`🎉 ${sieger.name} gewinnt das Spiel!`);
  verteilen();
}

// ---------- Züge: KI, Zeitlimit ----------
function zugStarten() {
  clearTimeout(zugTimer);
  const p = sp.spieler[sp.amZug]; if (!p) return;
  sp.zugBis = Date.now() + ZUG_ZEIT;
  if (p.ki) { zugTimer = setTimeout(() => kiZug(sp.amZug), 700 + Math.random() * 900); return; }
  if (p.weg) { zugTimer = setTimeout(() => aktion(p.idx, sp.aktBet > p.bet ? "fold" : "check"), 400); return; }
  if (sp.modus === "online") zugTimer = setTimeout(() => { if (sp.amZug === p.idx) aktion(p.idx, sp.aktBet > p.bet ? "fold" : "check"); }, ZUG_ZEIT + 500);
}
// Gewinnchance per Simulation (schnell genug für 200 Durchläufe)
function chance(p, gegner) {
  if (!sp.board.length) {   // vor dem Flop: einfache Startkarten-Formel
    const [a, b] = p.karten, hoch = Math.max(a.r, b.r), tief = Math.min(a.r, b.r);
    let w = (hoch + tief) / 28 * .55 + (a.r === b.r ? .3 + a.r / 14 * .2 : 0) + (a.e === b.e ? .06 : 0) + (hoch - tief === 1 ? .04 : hoch - tief === 2 ? .02 : 0);
    return Math.min(.95, w * (gegner <= 1 ? 1.15 : gegner === 2 ? .95 : .82));
  }
  const bekannt = new Set([...p.karten, ...sp.board].map(c => c.k + c.e + c.r));
  const rest = deckBauenCache().filter(c => !bekannt.has(c.k + c.e + c.r));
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
  return {ich, phase: sp.phase, handNr: sp.handNr, blinds: sp.blinds, dealer: sp.dealer, sbI: sp.sbI, bbI: sp.bbI, amZug: sp.amZug, aktBet: sp.aktBet, minRaise: sp.minRaise,
    pot: imPot(), board: sp.board, log: sp.log, ergebnis: sp.ergebnis, fertig: sp.fertig, sieger: sp.sieger, modus: sp.modus, zugRest: sp.amZug >= 0 ? Math.max(0, sp.zugBis - Date.now()) : 0,
    letzte: sp.letzteAktion || null,
    spieler: sp.spieler.map((p, i) => ({name: p.name, bild: p.bild, emoji: p.emoji, ki: p.ki, chips: p.chips, bet: p.bet, aktiv: p.aktiv, allin: p.allin, inHand: p.inHand, weg: !!p.weg,
      karten: i === ich || p.zeig || sp.phase === "ende" && p.aktiv ? p.karten : p.karten.map(() => null), handName: (i === ich || p.zeig) ? p.handName : "", gewinn: p.gewinn}))};
}
function verteilen() {
  if (!sp) return;
  if (sp.modus === "online") sp.spieler.forEach((p, i) => { if (i && p.conn?.open) try { p.conn.send({t: "sicht", s: sichtFuer(i)}); } catch {} });
  sicht = sichtFuer(net.ich); sicht.empfangen = Date.now(); zeichnen();
  if (sp.fertig) endeBelohnung();
}

// ---------- Zeichnen ----------
const karteHTML_ = (c, klein) => {
  if (!c) return `<div class="pk-karte zu${klein ? " klein" : ""}"><div class="g-rueck stil-${esc(gStand().rueckStil || "standard")}">${typeof STIL_ZEICHEN !== "undefined" ? STIL_ZEICHEN[gStand().rueckStil || "standard"] ?? "" : ""}</div></div>`;
  const k = g.nachId[c.k], a = D_ATTR[c.e];
  return `<div class="pk-karte ${["feuer", "licht"].includes(c.e) ? "warm" : "kalt"}${klein ? " klein" : ""}" style="--c:${a.c}"><img src="${esc(k?.bild || "")}" alt="" draggable="false"><span class="pk-ecke"><b>${rangTxt(c.r)}</b><i>${a.s}</i></span></div>`;
};
const avatar = p => p.ki ? `<span class="pk-ava ki">${p.emoji || "🤖"}</span>` : `<span class="pk-ava">${typeof pbHTML === "function" ? pbHTML(typeof pbPruefen === "function" ? pbPruefen(p.bild) : null, 46, p.name) : "👤"}</span>`;
function zeichnen() {
  const s = sicht; if (!s || !fenster.classList.contains("offen")) return;
  const n = s.spieler.length, ich = s.ich;
  const plaetze = n === 2 ? ["unten", "oben"] : n === 3 ? ["unten", "links", "rechts"] : ["unten", "links", "oben", "rechts"];
  const pos = i => plaetze[(i - ich + n) % n];
  const meinZug = s.amZug === ich && !s.fertig, me = s.spieler[ich], fehlt = Math.max(0, s.aktBet - me.bet);
  const gewinnerI = new Set((s.ergebnis?.gewinner || []).map(x => x.i));
  infoEl.textContent = s.fertig ? "Spiel vorbei" : `Hand ${s.handNr} · Blinds ${s.blinds[0]}/${s.blinds[1]}`;
  const sitze = s.spieler.map((p, i) => {
    const kl = ["pk-sitz", pos(i), s.amZug === i ? "dran" : "", !p.aktiv && p.inHand ? "raus" : "", !p.inHand ? "pleite" : "", gewinnerI.has(i) ? "gewinnt" : "", p.weg ? "weg" : ""].filter(Boolean).join(" ");
    const marke = i === s.dealer ? '<i class="pk-marke d">D</i>' : i === s.sbI ? '<i class="pk-marke">SB</i>' : i === s.bbI ? '<i class="pk-marke">BB</i>' : "";
    const status = !p.inHand ? "ausgeschieden" : p.weg ? "nicht verbunden" : !p.aktiv ? "gepasst" : p.allin ? "ALL-IN" : s.letzte?.i === i ? {fold: "passt", check: "schiebt", call: "geht mit", raise: "erhöht", allin: "All-in"}[s.letzte.art] : "";
    const g2 = s.ergebnis?.gewinner.find(x => x.i === i);
    return `<div class="${kl}" style="--zeit:${s.amZug === i ? s.zugRest : 0}ms">
      <div class="pk-karten">${p.karten.map((c, k) => `<span style="--k:${k}">${karteHTML_(c, i !== ich)}</span>`).join("")}</div>
      <div class="pk-person">${avatar(p)}<div><b>${esc(p.name)}${i === ich ? " (du)" : ""}</b><span>🪙 ${p.chips.toLocaleString("de-DE")}</span></div>${marke}${s.amZug === i && !s.fertig ? '<i class="pk-uhr"></i>' : ""}</div>
      ${status ? `<em class="pk-status">${status}</em>` : ""}${p.handName ? `<em class="pk-hand">${esc(p.handName)}</em>` : ""}
      ${p.bet ? `<div class="pk-einsatz"><i class="pk-chip"></i>${p.bet}</div>` : ""}${g2 ? `<div class="pk-gewinn">+${g2.betrag}</div>` : ""}</div>`;
  }).join("");
  const board = Array.from({length: 5}, (_, i) => s.board[i] ? `<span class="pk-board-k neu" style="--i:${i}">${karteHTML_(s.board[i])}</span>` : `<span class="pk-board-k leer"></span>`).join("");
  const maxSetzen = me.chips + me.bet, minZiel = Math.min(maxSetzen, s.aktBet + s.minRaise);
  const potJetzt = s.pot;
  const aktionen = s.fertig ? endeHTML(s) : meinZug ? `<div class="pk-aktionen">
      <button type="button" class="pk-fold" data-pk-akt="fold">Passen</button>
      <button type="button" class="pk-call" data-pk-akt="${fehlt ? "call" : "check"}">${fehlt ? `Mitgehen ${Math.min(fehlt, me.chips)}` : "Schieben"}</button>
      ${maxSetzen > s.aktBet ? `<div class="pk-raise"><div class="pk-presets">${[["Min", minZiel], ["½ Pot", s.aktBet + Math.round(potJetzt / 2)], ["Pot", s.aktBet + potJetzt]].filter(([, v]) => v < maxSetzen && v >= minZiel).map(([t, v]) => `<button type="button" data-pk-ziel="${v}">${t}</button>`).join("")}<button type="button" data-pk-ziel="${maxSetzen}">All-in</button></div>
        <input type="range" id="pkRegler" min="${minZiel}" max="${maxSetzen}" step="${s.blinds[0]}" value="${minZiel}" aria-label="Erhöhen auf">
        <button type="button" class="pk-erhoehen" data-pk-akt="raise">${s.aktBet ? "Erhöhen" : "Setzen"} auf <b id="pkZiel">${minZiel}</b></button></div>` : ""}
    </div>` : `<div class="pk-warte">${s.phase === "showdown" ? "Showdown …" : !me.inHand ? "Du bist ausgeschieden – schau zu, wer gewinnt." : !me.aktiv ? "Du hast gepasst." : s.amZug >= 0 ? `${esc(s.spieler[s.amZug].name)} ist dran …` : "…"}</div>`;
  inhalt.innerHTML = `<div class="pk-tisch spieler-${n}">
      <div class="pk-filz"><div class="pk-mitte"><div class="pk-board">${board}</div><div class="pk-pot"><i class="pk-chip"></i> Pot <b>${potJetzt.toLocaleString("de-DE")}</b></div>
        <ul class="pk-log">${s.log.slice(0, 3).map(t => `<li>${esc(t)}</li>`).join("")}</ul></div></div>
      ${sitze}
    </div>${aktionen}`;
  // Neue Board-Karten nur einmal animieren
  const schon = zeichnen.board || 0; inhalt.querySelectorAll(".pk-board-k.neu").forEach((e, i) => { if (i < schon) e.classList.remove("neu"); }); zeichnen.board = s.board.length; if (s.phase === "preflop") zeichnen.board = 0;
  const regler = document.getElementById("pkRegler"); regler?.addEventListener("input", () => document.getElementById("pkZiel").textContent = regler.value);
}
function endeHTML(s) {
  const sieg = s.sieger === s.ich, st = statLaden();
  return `<div class="pk-ende"><h3>${sieg ? "🏆 Du gewinnst das Spiel!" : `${esc(s.spieler[s.sieger]?.name || "?")} gewinnt das Spiel`}</h3>
    <p>${sieg ? lohnText : "Nächstes Mal!"}</p><p class="pk-klein">Bilanz: ${st.siege} Siege aus ${st.spiele} Spielen${st.beste >= 0 ? ` · beste Hand: ${HAND_NAME[st.beste]}` : ""}</p>
    <div class="pk-knoepfe">${s.modus === "ki" ? '<button type="button" class="pk-haupt" data-pk-nochmal>Nochmal</button>' : net.rolle === "host" ? '<button type="button" class="pk-haupt" data-pk-lobby>Zur Lobby</button>' : ""}<button type="button" data-pk-start>Zur Auswahl</button></div></div>`;
}
const statLaden = () => ({spiele: 0, siege: 0, haende: 0, beste: -1, ...lsGet("pokerStat", {})});
function endeBelohnung() {
  if (sp.belohnt) return; sp.belohnt = true;
  const sieg = sp.sieger === net.ich, st = statLaden(); st.spiele++; if (sieg) st.siege++; lsSet("pokerStat", st);
  lohnText = "";
  if (!sieg) return zeichnen();
  const heute = new Date().toLocaleDateString("de-DE"), t = lsGet("pokerTag", {}); if (t.tag !== heute) { t.tag = heute; t.n = 0; }
  const lohn = sp.modus === "ki" ? LOHN.ki + 20 * (sp.spieler.length - 2) : LOHN.online;
  if (t.n < LOHN_TAG) { t.n++; lsSet("pokerTag", t); const s = gStand(); s.staub += lohn; gSpeichern(s); lohnText = `+${lohn} ✨ Sternenstaub`; meldung(`+${lohn} ✨ Sternenstaub`, {icon: "🂡", titel: "Poker gewonnen!"}); }
  else lohnText = "Heute gab es schon genug Sternenstaub – morgen wieder!";
  zeichnen();
}

// ---------- Startbildschirm & Lobby ----------
function startZeigen(hinweis) {
  trennen(); sp = null; sicht = null; infoEl.textContent = "";
  const st = statLaden();
  inhalt.innerHTML = `<div class="pk-start">
    ${hinweis ? `<div class="pk-hinweis">${hinweis}</div>` : ""}
    <div class="pk-logo">🂡 <span>Texas Hold'em</span></div>
    <p>Jeder startet mit <b>1.000 Spielchips</b>. Die Blinds steigen alle ${BLIND_HAENDE} Hände – wer am Ende alle Chips hat, gewinnt. Kartenfarben sind die Duell-Elemente, die Werte 2 bis Ass richten sich nach der Duell-Power.</p>
    <div class="pk-modi">
      <section><h3>🤖 Gegen KI</h3><p>Wähle, gegen wie viele Gegner du spielst.</p>
        <div class="pk-knoepfe">${[1, 2, 3].map(k => `<button type="button" class="pk-haupt" data-pk-ki="${k}">${k} ${k === 1 ? "Gegner" : "Gegner"}</button>`).join("")}</div></section>
      <section><h3>👥 Online mit Freunden</h3><p>Bis zu 4 Spieler. Erstelle einen Tisch und lade Freunde ein oder tritt mit einem Code bei.</p>
        <div class="pk-knoepfe"><button type="button" class="pk-haupt" data-pk-host>Tisch erstellen</button></div>
        <div class="pk-beitreten"><input id="pkCode" maxlength="6" placeholder="CODE" autocomplete="off" aria-label="Tisch-Code"><button type="button" data-pk-beitreten>Beitreten</button></div></section>
    </div>
    <p class="pk-klein">Gewinnst du ein Spiel, gibt es Sternenstaub (gegen KI ${LOHN.ki}–${LOHN.ki + 40} ✨, online ${LOHN.online} ✨, höchstens ${LOHN_TAG}× am Tag). Bilanz: ${st.siege} Siege aus ${st.spiele} Spielen${st.beste >= 0 ? ` · beste Hand: ${HAND_NAME[st.beste]}` : ""}</p></div>`;
  const c = document.getElementById("pkCode");
  c.addEventListener("input", () => c.value = c.value.toUpperCase().replace(/[^A-Z0-9]/g, ""));
  c.addEventListener("keydown", e => { if (e.key === "Enter") inhalt.querySelector("[data-pk-beitreten]").click(); });
}
const meinName = () => (typeof fName === "function" && fName()) || "Ich";
const meinBild = () => typeof fStand === "function" ? fStand().bild || null : null;
function trennen() {
  clearTimeout(timer); clearTimeout(zugTimer);
  net.conns.forEach(c => { try { c.close(); } catch {} }); try { net.peer?.destroy(); } catch {}
  Object.assign(net, {peer: null, conns: [], rolle: null, code: "", lobby: [], ich: 0, zuletzt: new Map(), hostZuletzt: 0});
}
function warte(html) { inhalt.innerHTML = `<div class="pk-start">${html}<div class="pk-knoepfe"><button type="button" data-pk-start>Abbrechen</button></div></div>`; }
// Gastgeber
async function hosten(einladen) {
  warte("<p>Erstelle Tisch …</p>");
  try { await dPeerLaden(); } catch { return startZeigen("Online-Spiele konnten nicht geladen werden."); }
  trennen();
  const code = dCodeNeu(), peer = new Peer(PK_PEER + code);
  Object.assign(net, {peer, rolle: "host", code, ich: 0, lobby: [{name: meinName(), bild: meinBild()}]});
  peer.on("open", () => { lobbyZeigen(); if (einladen) einladen(code); });
  peer.on("error", e => { if (net.peer !== peer) return; if (e.type === "unavailable-id") hosten(einladen); else if (!sp) startZeigen("Verbindungsfehler: " + esc(e.type || "")); });
  peer.on("connection", conn => {
    conn.on("open", () => { net.zuletzt.set(conn, Date.now()); if (sp || net.lobby.length >= 4) { conn.send({t: "voll"}); setTimeout(() => conn.close(), 400); } });
    conn.on("data", d => hostDaten(conn, d));
    const weg = () => {
      const j = net.lobby.findIndex(x => x.conn === conn);
      if (!sp && j > 0) { net.lobby.splice(j, 1); lobbyZeigen(); lobbySenden(); }
      if (sp) { const p = sp.spieler.find(x => x.conn === conn); if (p && !p.weg) { p.weg = true; log(`${p.name} hat den Tisch verlassen`); if (sp.amZug === p.idx) aktion(p.idx, sp.aktBet > p.bet ? "fold" : "check"); else verteilen(); } }
    };
    conn.on("close", weg); conn.on("error", weg);
  });
}
function hostDaten(conn, d) {
  if (!d || typeof d !== "object") return;
  net.zuletzt.set(conn, Date.now());
  if (d.t === "hallo" && !sp && !net.lobby.some(x => x.conn === conn)) {
    if (net.lobby.length >= 4) { conn.send({t: "voll"}); return; }
    net.lobby.push({name: String(d.name || "Gast").slice(0, 20), bild: typeof pbPruefen === "function" ? pbPruefen(d.bild) : null, conn});
    lobbyZeigen(); lobbySenden();
  } else if (d.t === "aktion" && sp) {
    const p = sp.spieler.find(x => x.conn === conn); if (p) aktion(p.idx, String(d.art), d.ziel);
  }
}
const lobbySenden = () => net.lobby.forEach((x, i) => { if (i && x.conn?.open) try { x.conn.send({t: "lobby", namen: net.lobby.map(y => y.name), code: net.code}); } catch {} });
function lobbyZeigen() {
  const freunde = typeof fStand === "function" ? fStand().liste.filter(f => typeof fOnline === "function" && fOnline(f.id)) : [];
  inhalt.innerHTML = `<div class="pk-start pk-lobby"><h3>🂡 Dein Tisch</h3>
    <p>Code für Freunde: <b class="pk-code">${net.code}</b> <button type="button" data-pk-kopie>Kopieren</button></p>
    <div class="pk-plaetze">${[0, 1, 2, 3].map(i => { const x = net.lobby[i]; return `<div class="pk-platz${x ? " voll" : ""}">${x ? `${avatar({name: x.name, bild: x.bild})}<b>${esc(x.name)}${i === 0 ? " 👑" : ""}</b>` : "<span>frei</span>"}</div>`; }).join("")}</div>
    ${freunde.length ? `<h4>Freunde einladen</h4><div class="pk-freunde">${freunde.map(f => `<button type="button" data-pk-einladen="${esc(f.id)}">${esc(f.name)} einladen</button>`).join("")}</div>` : '<p class="pk-klein">Freunde, die gerade online sind, kannst du hier direkt einladen.</p>'}
    <div class="pk-knoepfe"><button type="button" class="pk-haupt" data-pk-los ${net.lobby.length < 2 ? "disabled" : ""}>Spiel starten (${net.lobby.length}/4)</button><button type="button" data-pk-start>Tisch schließen</button></div></div>`;
}
// Gast
async function beitreten(code) {
  warte(`<p>Verbinde mit Tisch <b>${esc(code)}</b> …</p>`);
  try { await dPeerLaden(); await dDatenLaden(); } catch { return startZeigen("Online-Spiele konnten nicht geladen werden."); }
  trennen();
  const peer = new Peer(); Object.assign(net, {peer, rolle: "gast", code});
  peer.on("open", () => {
    const conn = peer.connect(PK_PEER + code, {reliable: true}); net.conns = [conn];
    conn.on("open", () => conn.send({t: "hallo", name: meinName(), bild: meinBild()}));
    conn.on("data", d => gastDaten(d));
    const weg = () => { if (net.conns[0] === conn) { net.conns = []; startZeigen(sicht && !sicht.fertig ? "Die Verbindung zum Tisch ist abgebrochen." : "Der Tisch wurde geschlossen."); } };
    conn.on("close", weg); conn.on("error", weg);
  });
  peer.on("error", e => { if (net.peer !== peer) return; startZeigen(e.type === "peer-unavailable" ? `Tisch „${esc(code)}“ gibt es nicht (mehr).` : "Verbindungsfehler: " + esc(e.type || "")); });
}
function gastDaten(d) {
  if (!d || typeof d !== "object") return;
  net.hostZuletzt = Date.now();
  if (d.t === "voll") return startZeigen("Der Tisch ist voll oder das Spiel läuft schon.");
  if (d.t === "lobby") { inhalt.innerHTML = `<div class="pk-start pk-lobby"><h3>🂡 Am Tisch ${esc(net.code)}</h3><div class="pk-plaetze">${[0, 1, 2, 3].map(i => `<div class="pk-platz${d.namen?.[i] ? " voll" : ""}">${d.namen?.[i] ? `<b>${esc(String(d.namen[i]).slice(0, 20))}${i === 0 ? " 👑" : ""}</b>` : "<span>frei</span>"}</div>`).join("")}</div><p>Warte, bis der Gastgeber das Spiel startet …</p><div class="pk-knoepfe"><button type="button" data-pk-start>Verlassen</button></div></div>`; return; }
  if (d.t === "sicht" && d.s) {
    const s = d.s; if (!Array.isArray(s.spieler) || s.spieler.length > 4) return;
    s.board = (s.board || []).map(kartePruefen).filter(Boolean).slice(0, 5);
    s.spieler.forEach(p => { p.karten = (p.karten || []).slice(0, 2).map(c => c ? kartePruefen(c) : null); p.name = String(p.name || "").slice(0, 20); });
    s.empfangen = Date.now(); net.ich = s.ich; sicht = s;
    if (s.fertig && !gastDaten.belohnt) { gastDaten.belohnt = true; sp = {belohnt: false, sieger: s.sieger, modus: "online", spieler: s.spieler}; endeBelohnung(); sp = null; }
    if (!s.fertig) gastDaten.belohnt = false;
    zeichnen();
  }
}
// Herzschlag (Verbindung offen halten)
setInterval(() => {
  const jetzt = Date.now();
  if (net.rolle === "gast") {
    net.conns[0]?.open && net.conns[0].send({t: "ping"});
    if (net.hostZuletzt && jetzt - net.hostZuletzt > 20000) { const c = net.conns[0]; net.conns = []; try { c?.close(); } catch {} startZeigen("Die Verbindung zum Tisch ist abgebrochen."); }
  } else if (net.rolle === "host") {
    net.lobby.forEach(x => x.conn?.open && x.conn.send({t: "ping"}));
    // Wer 20 Sekunden nichts mehr geschickt hat, gilt als weg (passt dann automatisch)
    net.lobby.forEach(x => { if (!x.conn) return; const z = net.zuletzt.get(x.conn); if (z && jetzt - z > 20000) { try { x.conn.close(); } catch {} x.conn.emit?.("close"); } });
    if (sp) sp.spieler.forEach(p => { if (p.conn && !p.weg) { const z = net.zuletzt.get(p.conn); if (z && jetzt - z > 20000) { p.weg = true; log(`${p.name} hat den Tisch verlassen`); if (sp.amZug === p.idx) aktion(p.idx, sp.aktBet > p.bet ? "fold" : "check"); else verteilen(); } } });
  }
}, 5000);

// ---------- Eingaben ----------
function meineAktion(art, ziel) {
  if (!sicht || sicht.amZug !== sicht.ich) return;
  if (net.rolle === "gast") { net.conns[0]?.open && net.conns[0].send({t: "aktion", art, ziel}); inhalt.querySelector(".pk-aktionen")?.classList.add("gesendet"); }
  else aktion(sicht.ich, art, ziel);
}
inhalt.addEventListener("click", e => {
  const t = e.target;
  const ki = t.closest("[data-pk-ki]"); if (ki) { trennen(); net.ich = 0; spielStarten("ki", [{name: meinName(), bild: meinBild()}], +ki.dataset.pkKi); return; }
  if (t.closest("[data-pk-nochmal]")) { const n = sp.spieler.length - 1; spielStarten("ki", [{name: meinName(), bild: meinBild()}], n); return; }
  if (t.closest("[data-pk-start]")) return startZeigen();
  if (t.closest("[data-pk-host]")) return hosten();
  if (t.closest("[data-pk-beitreten]")) { const c = document.getElementById("pkCode"); return c.value.length >= 4 ? beitreten(c.value) : c.focus(); }
  if (t.closest("[data-pk-kopie]")) { navigator.clipboard?.writeText(net.code).then(() => t.textContent = "Kopiert ✓").catch(() => {}); return; }
  const ei = t.closest("[data-pk-einladen]"); if (ei) { fSenden(ei.dataset.pkEinladen, {t: "poker", code: net.code, info: `Tisch ${net.code} · ${net.lobby.length}/4`}); ei.disabled = true; ei.textContent = "Eingeladen ✓"; return; }
  if (t.closest("[data-pk-los]")) { if (net.lobby.length < 2) return; spielStarten("online", net.lobby, 0); return; }
  if (t.closest("[data-pk-lobby]")) { sp = null; sicht = null; net.lobby = net.lobby.filter((x, i) => !i || x.conn?.open); lobbyZeigen(); lobbySenden(); return; }
  const ak = t.closest("[data-pk-akt]"); if (ak) { const art = ak.dataset.pkAkt; return meineAktion(art, art === "raise" ? +document.getElementById("pkRegler")?.value : 0); }
  const zi = t.closest("[data-pk-ziel]"); if (zi) { const v = +zi.dataset.pkZiel, max = sicht.spieler[sicht.ich].chips + sicht.spieler[sicht.ich].bet; return meineAktion(v >= max ? "allin" : "raise", v); }
});
document.addEventListener("keydown", e => {
  if (!fenster.classList.contains("offen")) return;
  if (e.key === "Escape") { e.stopImmediatePropagation(); schliessen(); return; }
  if (e.target.closest?.("input")) return;
  if (sicht && sicht.amZug === sicht.ich && !sicht.fertig) {
    if (e.key === "f") meineAktion("fold"); else if (e.key === "c" || e.key === " ") { e.preventDefault(); inhalt.querySelector(".pk-call")?.click(); }
  }
}, true);
fenster.querySelector("[data-pk-zu]").addEventListener("click", () => schliessen());
function schliessen() {
  if (sp && !sp.fertig && (sp.modus === "online" || net.rolle === "gast") && !confirm("Das laufende Spiel verlassen?")) return;
  trennen(); sp = null; sicht = null; fenster.classList.remove("offen"); document.body.style.overflow = "";
}
// Uhr für den Spieler am Zug (nur Anzeige)
setInterval(() => { if (!sicht || !fenster.classList.contains("offen") || sicht.amZug < 0 || sicht.modus !== "online") return; const u = inhalt.querySelector(".pk-sitz.dran"); if (u) { const rest = Math.max(0, sicht.zugRest - (Date.now() - sicht.empfangen)); u.style.setProperty("--anteil", rest / ZUG_ZEIT); } }, 250);

// ---------- Öffnen (von außen) ----------
async function oeffnen(art, code, einladen) {
  fenster.classList.add("offen"); document.body.style.overflow = "hidden";
  inhalt.innerHTML = '<p class="pk-klein">Lädt …</p>';
  try { await gLaden(); await dDatenLaden(); } catch { inhalt.innerHTML = '<p class="pk-klein">Die Karten konnten nicht geladen werden.</p>'; return; }
  if (art === "beitreten") return beitreten(code);
  if (art === "einladen") return hosten(einladen);
  if (!sp) startZeigen(); else zeichnen();
}
window.pokerOeffnen = oeffnen;
window.pkTun = () => sicht && !sicht.fertig ? (sicht.modus === "ki" ? "spielt Poker gegen die KI" : "spielt Poker mit Freunden") : "sitzt am Pokertisch";
})();
