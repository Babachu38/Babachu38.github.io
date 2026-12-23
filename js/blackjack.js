// ===== Blackjack =====
// Gegen die Bank um Sternenstaub – allein oder mit bis zu 3 Freunden am selben Tisch.
// Regeln: Blackjack zahlt 3:2, die Bank zieht bis 16 und auch auf Soft 17, Verdoppeln mit den ersten 2 Karten,
// einmal Teilen (geteilte Asse bekommen nur noch eine Karte). Online rechnet der Gastgeber; jeder zahlt
// seinen Einsatz von seinem eigenen Sternenstaub und bekommt dort auch den Gewinn gutgeschrieben.
// Freunde können jederzeit dazukommen (ab der nächsten Runde) und nach einem Abbruch an ihren Platz zurück.
(() => {
const BJ_PEER = "babachu38-bj-", EINSAETZE = [10, 20, 50, 100], ZUG_ZEIT = 30000, SETZ_ZEIT = 25000, WEG_ZEIT = 45000;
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
    <span class="bj-staub" id="bjStaub" title="Dein Sternenstaub"></span>
    <button type="button" class="bj-hilfe-knopf" data-bj-hilfe aria-label="Regeln">?</button><button type="button" class="bj-zu" data-bj-zu aria-label="Schließen">×</button></div>
  <div class="bj-inhalt" id="bjInhalt"></div><div class="bj-hilfe" id="bjHilfe" hidden></div>`;
document.body.appendChild(fenster);
const inhalt = fenster.querySelector("#bjInhalt"), infoEl = fenster.querySelector("#bjInfo"), staubEl = fenster.querySelector("#bjStaub"), hilfeEl = fenster.querySelector("#bjHilfe");
const staubZeigen = () => { staubEl.innerHTML = `✨ <b>${zahl(gStand().staub)}</b>`; };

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

// ---------- Spielzustand (nur beim Gastgeber bzw. allein) ----------
let sp = null, sicht = null, timer = null, zugTimer = null;
const net = {peer: null, conns: [], rolle: null, code: "", zuletzt: new Map(), ich: 0, hostZuletzt: 0};
function log(t) { sp.log.unshift(t); sp.log.length = Math.min(sp.log.length, 8); }
function ziehe() { if (!sp.shoe.length) { sp.shoe = mischen([...deckBauen(), ...deckBauen()]); log("🔀 Neu gemischt"); } return sp.shoe.pop(); }

function spielStarten(modus) {
  clearTimeout(timer); clearTimeout(zugTimer);
  sp = {id: Math.random().toString(36).slice(2, 8), modus, runde: 0, log: [], shoe: [], bank: {karten: [], verdeckt: true},
    spieler: [{name: meinName(), bild: meinBild(), key: meinSchluessel(), idx: 0, conn: null}]};
  sp.spieler.forEach(spielerLeeren);
  log(modus === "online" ? `Tisch ${net.code} ist offen – Freunde können jederzeit dazukommen.` : "Viel Glück!");
  neueRunde();
}
function spielerLeeren(p) { Object.assign(p, {einsatz: 0, bereit: false, aussetzen: false, haende: [], netto: 0}); }
const teilnehmer = () => sp.spieler.filter(p => p.haende.length);
function neueRunde() {
  clearTimeout(timer); clearTimeout(zugTimer);
  // Wer weg ist, verliert seinen Platz (kann aber jederzeit wieder beitreten)
  if (sp.modus === "online") {
    const weg = sp.spieler.filter((p, i) => i && p.weg);
    weg.forEach(p => log(`🚪 ${p.name} hat den Tisch verlassen`));
    sp.spieler = sp.spieler.filter((p, i) => !i || !p.weg); sp.spieler.forEach((p, i) => p.idx = i);
  }
  sp.runde++; sp.rundeId = sp.id + ":" + sp.runde; sp.phase = "setzen"; sp.amZug = null;
  sp.bank = {karten: [], verdeckt: true};
  sp.spieler.forEach(spielerLeeren);
  if (sp.shoe.length < 30) { sp.shoe = mischen([...deckBauen(), ...deckBauen()]); if (sp.runde > 1) log("🔀 Der Kartenschlitten wird neu gemischt"); }
  sp.setzBis = sp.modus === "online" && sp.spieler.length > 1 ? Date.now() + SETZ_ZEIT : 0;
  if (sp.setzBis) timer = setTimeout(setzenEnde, SETZ_ZEIT + 300);
  verteilen();
}
function setzen(i, betrag) {
  const p = sp?.spieler[i]; if (!p || sp.phase !== "setzen" || p.bereit || !EINSAETZE.includes(+betrag)) return false;
  p.einsatz = +betrag; p.bereit = true; p.aussetzen = false;
  pruefeStart(); return true;
}
function aussetzen(i) {
  const p = sp?.spieler[i]; if (!p || sp.phase !== "setzen" || p.bereit) return false;
  p.aussetzen = true; p.bereit = true; p.einsatz = 0;
  pruefeStart(); return true;
}
function pruefeStart() {
  const da = sp.spieler.filter(p => !p.weg);
  if (da.every(p => p.bereit)) { if (da.some(p => p.einsatz > 0)) return austeilen(); return niemandSetzt(); }
  verteilen();
}
function setzenEnde() {
  if (!sp || sp.phase !== "setzen") return;
  sp.spieler.forEach(p => { if (!p.bereit) { p.aussetzen = true; p.bereit = true; } });
  if (sp.spieler.some(p => p.einsatz > 0)) austeilen(); else niemandSetzt();
}
// Alle setzen aus: Einsätze neu abfragen (ohne neue Runde, damit nichts im Kreis läuft)
function niemandSetzt() {
  clearTimeout(timer);
  log("Niemand hat gesetzt – neue Einsätze, bitte.");
  sp.spieler.forEach(p => { p.bereit = false; p.aussetzen = false; p.einsatz = 0; });
  sp.setzBis = sp.modus === "online" && sp.spieler.length > 1 ? Date.now() + SETZ_ZEIT : 0;
  if (sp.setzBis) timer = setTimeout(setzenEnde, SETZ_ZEIT + 300);
  verteilen();
}
function austeilen() {
  clearTimeout(timer);
  sp.phase = "spielen"; sp.setzBis = 0;
  const mit = sp.spieler.filter(p => p.einsatz > 0);
  mit.forEach(p => { p.haende = [{karten: [], einsatz: p.einsatz, status: "", fertig: false}]; });
  for (let r = 0; r < 2; r++) { mit.forEach(p => p.haende[0].karten.push(ziehe())); sp.bank.karten.push(ziehe()); }
  log(`Runde ${sp.runde}: ${mit.map(p => `${p.name} setzt ${p.einsatz}`).join(", ")}`);
  // Bank schaut nach Blackjack, wenn die offene Karte ein Ass oder eine 10 ist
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
  if (p.weg) { zugTimer = setTimeout(() => aktion(p.idx, "stehen"), 500); return; }
  if (sp.modus === "online") zugTimer = setTimeout(() => { if (sp?.amZug?.s === p.idx) { log(`⏰ ${p.name}: Zeit abgelaufen – bleibt stehen`); aktion(p.idx, "stehen"); } }, ZUG_ZEIT + 400);
}
const kannTeilen = (p, h) => h && h.karten.length === 2 && p.haende.length === 1 && kartenWert(h.karten[0]) === kartenWert(h.karten[1]);
const kannVerdoppeln = h => h && h.karten.length === 2 && !h.verdoppelt && !(h.split && h.karten[0].r === 14);
function aktion(i, art) {
  if (!sp || sp.phase !== "spielen" || !sp.amZug || sp.amZug.s !== i) return false;
  const p = sp.spieler[i], h = p.haende[sp.amZug.h];
  const pruefen = () => { const v = handWert(h.karten).w; if (v > 21) { h.status = "bust"; h.fertig = true; log(`💥 ${p.name} hat sich überkauft (${v})`); } else if (v === 21) { h.status = "stand"; h.fertig = true; } };
  if (art === "ziehen") { h.karten.push(ziehe()); pruefen(); }
  else if (art === "stehen") { h.status = "stand"; h.fertig = true; }
  else if (art === "verdoppeln") {
    if (!kannVerdoppeln(h)) return false;
    h.einsatz *= 2; h.verdoppelt = true; h.karten.push(ziehe()); pruefen(); if (!h.fertig) { h.status = "stand"; h.fertig = true; }
    log(`${p.name} verdoppelt auf ${h.einsatz}`);
  } else if (art === "teilen") {
    if (!kannTeilen(p, h)) return false;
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
    p.netto = rein - raus;
  }
  log(`Bank: ${bankBJ ? "Blackjack" : bv > 21 ? `überkauft (${bv})` : bv} · ` + teilnehmer().map(p => `${p.name} ${p.netto > 0 ? "+" : ""}${p.netto}`).join(", "));
  sp.naechsteBis = Date.now() + 4500;
  verteilen();
  timer = setTimeout(neueRunde, 4500);
}

// ---------- Ansicht ----------
function sichtFuer(ich) {
  const jetzt = Date.now();
  return {id: sp.id, rundeId: sp.rundeId, ich, modus: sp.modus, code: net.code, phase: sp.phase, runde: sp.runde, amZug: sp.amZug, log: sp.log,
    zugRest: sp.amZug ? Math.max(0, sp.zugBis - jetzt) : 0, zugZeit: ZUG_ZEIT, setzRest: sp.setzBis ? Math.max(0, sp.setzBis - jetzt) : 0, setzZeit: SETZ_ZEIT,
    naechsteRest: sp.phase === "ergebnis" ? Math.max(0, sp.naechsteBis - jetzt) : 0,
    bank: {karten: sp.bank.karten.map((c, i) => i === 1 && sp.bank.verdeckt ? null : c), verdeckt: sp.bank.verdeckt},
    spieler: sp.spieler.map(p => ({name: p.name, bild: p.bild, weg: !!p.weg, einsatz: p.einsatz, bereit: p.bereit, aussetzen: p.aussetzen, netto: p.netto,
      haende: p.haende.map(h => ({karten: h.karten, einsatz: h.einsatz, status: h.status, fertig: h.fertig, split: !!h.split, verdoppelt: !!h.verdoppelt, ergebnis: h.ergebnis || "", auszahlung: h.auszahlung || 0}))}))};
}
const senden = (conn, m) => { if (conn?.open) try { conn.send(m); } catch {} };
function verteilen() {
  if (!sp) return;
  if (sp.modus === "online") sp.spieler.forEach((p, i) => { if (i && p.conn && !p.weg) senden(p.conn, {t: "sicht", s: sichtFuer(i)}); });
  ansichtSetzen(sichtFuer(net.ich));
}
// Sternenstaub abgleichen: Einsätze abziehen, Gewinne gutschreiben – jeweils genau einmal pro Runde
const kasse = {bezahlt: {}, ausgezahlt: {}};
function ansichtSetzen(s) {
  s.empfangen = Date.now(); sicht = s;
  const me = s.spieler[s.ich];
  if (me && s.rundeId) {
    const einsatz = s.phase === "setzen" ? (me.bereit ? me.einsatz : 0) : me.haende.reduce((a, h) => a + h.einsatz, 0);
    const schon = kasse.bezahlt[s.rundeId] || 0;
    if (einsatz > schon) { const st = gStand(); st.staub = Math.max(0, st.staub - (einsatz - schon)); gSpeichern(st); kasse.bezahlt[s.rundeId] = einsatz; }
    if (s.phase === "ergebnis" && me.haende.length && !kasse.ausgezahlt[s.rundeId]) {
      kasse.ausgezahlt[s.rundeId] = true;
      const aus = me.haende.reduce((a, h) => a + h.auszahlung, 0);
      if (aus) { const st = gStand(); st.staub += aus; gSpeichern(st); }
      const stat = statLaden(); stat.runden++; stat.bilanz += aus - einsatz;
      if (aus > einsatz) stat.gewonnen++; else if (aus < einsatz) stat.verloren++;
      if (me.haende.some(h => h.ergebnis === "blackjack")) stat.bj++;
      if (aus - einsatz > stat.besterGewinn) stat.besterGewinn = aus - einsatz;
      lsSet("bjStat", stat);
      try { gLeisteZeigen(); } catch {}
      rz.jubel = aus > einsatz ? aus - einsatz : 0;
    }
  }
  zeichnen();
}
const statLaden = () => ({runden: 0, gewonnen: 0, verloren: 0, bj: 0, bilanz: 0, besterGewinn: 0, ...lsGet("bjStat", {})});

// ---------- Zeichnen ----------
const rz = {};
const karteHTML_ = (c, klasse = "") => {
  if (!c) { const st = gStand().rueckStil || "standard"; return `<div class="bj-karte zu ${klasse}"><div class="g-rueck stil-${esc(st)}">${typeof STIL_ZEICHEN !== "undefined" ? STIL_ZEICHEN[st] ?? "" : ""}</div></div>`; }
  const k = g.nachId[c.k], a = D_ATTR[c.e];
  return `<div class="bj-karte ${["feuer", "licht"].includes(c.e) ? "warm" : "kalt"} ${klasse}" style="--c:${a.c}" title="${rangTxt(c.r)} ${esc(a.n)} (zählt ${c.r === 14 ? "1 oder 11" : kartenWert(c)})"><img src="${esc(k?.bild || "")}" alt="" draggable="false"><span class="bj-ecke"><b>${rangTxt(c.r)}</b><i>${a.s}</i></span></div>`;
};
const avatar = (p, gr = 40) => `<span class="bj-ava">${typeof pbHTML === "function" ? pbHTML(typeof pbPruefen === "function" ? pbPruefen(p.bild) : null, gr, p.name) : "👤"}</span>`;
const wertText = karten => { const v = handWert(karten); return v.w > 21 ? `${v.w}` : v.soft && v.w < 21 ? `${v.w - 10}/${v.w}` : `${v.w}`; };
const ERG = {gewonnen: ["Gewonnen", "gut"], blackjack: ["Blackjack! 3:2", "bj"], push: ["Unentschieden", "push"], verloren: ["Verloren", "schlecht"]};
function kartenReihe(karten, key, extra = "") {
  const vorher = rz.karten?.[key] ?? 0;
  return karten.map((c, i) => `<span class="bj-k${i >= vorher ? " neu" : ""}" style="--i:${Math.max(0, i - vorher)}">${karteHTML_(c, extra)}</span>`).join("");
}
function zeichnen() {
  const s = sicht; if (!s || !fenster.classList.contains("offen")) return;
  staubZeigen();
  const ich = s.ich, me = s.spieler[ich], neueKarten = {};
  const amZug = s.amZug, meinZug = amZug && amZug.s === ich && s.phase === "spielen";
  infoEl.innerHTML = `Runde ${s.runde}${s.modus === "online" ? ` · Tisch <b class="bj-code" data-bj-kopie title="Code kopieren">${esc(s.code)}</b>` : ""}`;
  // Bank
  const bankKey = s.rundeId + ":bank", bv = handWert(s.bank.karten.filter(Boolean));
  const bankWert = !s.bank.karten.length ? "" : s.bank.verdeckt ? `${handWert([s.bank.karten[0]]).w}` : bv.w > 21 ? `${bv.w} – überkauft!` : istBJ(s.bank.karten) ? "Blackjack" : `${bv.w}`;
  neueKarten[bankKey] = s.bank.karten.length;
  // Spieler
  const plaetze = s.spieler.map((p, i) => {
    const dran = amZug && amZug.s === i && s.phase === "spielen";
    const haende = p.haende.map((h, hi) => {
      const key = `${s.rundeId}:${i}:${hi}`; neueKarten[key] = h.karten.length;
      const v = handWert(h.karten), aktiv = dran && amZug.h === hi;
      const badge = h.status === "bust" ? `<em class="bj-wert bust">${v.w} · Überkauft</em>` : h.status === "bj" ? '<em class="bj-wert bjw">Blackjack!</em>' : `<em class="bj-wert${v.w === 21 ? " x21" : ""}">${wertText(h.karten)}</em>`;
      const erg = h.ergebnis ? `<em class="bj-erg ${ERG[h.ergebnis][1]}">${ERG[h.ergebnis][0]}${h.auszahlung - h.einsatz ? ` ${h.auszahlung - h.einsatz > 0 ? "+" : ""}${h.auszahlung - h.einsatz}` : ""}</em>` : "";
      return `<div class="bj-hand${aktiv ? " aktiv" : ""}${h.status === "bust" ? " bust" : ""}${h.ergebnis ? " e-" + h.ergebnis : ""}"><div class="bj-karten">${kartenReihe(h.karten, key)}</div>${badge}
        <span class="bj-einsatz"><i class="bj-chip"></i>${h.einsatz}${h.verdoppelt ? " ×2" : ""}</span>${erg}</div>`;
    }).join("");
    const status = p.weg ? "📴 Verbindung weg" : s.phase === "setzen" ? (p.aussetzen ? "setzt aus" : p.bereit ? `setzt ${p.einsatz} ✨` : "wählt Einsatz …") : !p.haende.length ? "setzt diese Runde aus" : "";
    return `<div class="bj-sitz${i === ich ? " ich" : ""}${dran ? " dran" : ""}${p.weg ? " weg" : ""}">
      <div class="bj-haende">${haende || (s.phase === "setzen" && p.bereit && p.einsatz ? `<span class="bj-einsatz gross"><i class="bj-chip"></i>${p.einsatz}</span>` : "")}</div>
      <div class="bj-person">${avatar(p)}<div><b>${esc(p.name)}${i === ich ? " (du)" : ""}</b>${status ? `<small>${esc(status)}</small>` : ""}</div>${s.phase === "ergebnis" && p.haende.length ? `<span class="bj-netto ${p.netto > 0 ? "gut" : p.netto < 0 ? "schlecht" : ""}">${p.netto > 0 ? "+" : ""}${p.netto} ✨</span>` : ""}</div>
      ${dran ? '<i class="bj-uhr" style="--anteil:1"></i>' : ""}</div>`;
  }).join("");
  const mitte = s.phase === "setzen" ? `<p class="bj-mitte-t">Einsätze, bitte! 🪙</p>` : s.phase === "bank" ? `<p class="bj-mitte-t">Die Bank zieht …</p>`
    : s.phase === "ergebnis" ? `<p class="bj-mitte-t" id="bjNaechste">Nächste Runde gleich …</p>` : `<ul class="bj-log">${s.log.slice(0, 2).map(t => `<li>${esc(t)}</li>`).join("")}</ul>`;
  inhalt.innerHTML = `<div class="bj-tisch">
      <div class="bj-bank"><span class="bj-bank-titel">Bank</span><div class="bj-karten">${kartenReihe(s.bank.karten, bankKey)}</div>${bankWert ? `<em class="bj-wert${bv.w > 21 && !s.bank.verdeckt ? " bust" : ""}">${bankWert}</em>` : ""}</div>
      <div class="bj-regel">BLACKJACK ZAHLT 3 : 2 · BANK ZIEHT BIS 16 UND AUF SOFT 17</div>
      <div class="bj-mitte">${mitte}</div>
      <div class="bj-plaetze n${s.spieler.length}">${plaetze}</div>
    </div>${leisteHTML(s, me, meinZug)}`;
  rz.karten = neueKarten;
  if (rz.jubel) { const j = rz.jubel; rz.jubel = 0; jubeln(j); }
  uhrTick();
}
function leisteHTML(s, me, meinZug) {
  const staub = gStand().staub;
  if (s.phase === "setzen") {
    if (me.bereit) return `<div class="bj-leiste"><div class="bj-warte">${me.aussetzen ? "Du setzt diese Runde aus." : `Du setzt <b>${me.einsatz} ✨</b>.`} ${s.spieler.some(p => !p.bereit && !p.weg) ? "Warte auf die anderen …" : ""}${s.setzRest ? ' <span class="bj-zeit" id="bjSetzZeit"></span>' : ""}</div></div>`;
    const letzter = lsGet("bjEinsatz", 10), wahl = EINSAETZE.includes(rz.wahl) ? rz.wahl : letzter;
    return `<div class="bj-leiste"><div class="bj-aktionen setzen">
      <div class="bj-zuginfo"><b>Wie viel setzt du?</b><span>Du hast ${zahl(staub)} ✨</span>${s.setzRest ? '<span class="bj-zeit" id="bjSetzZeit"></span>' : ""}</div>
      <div class="bj-chips">${EINSAETZE.map(v => `<button type="button" class="bj-chip-knopf c${v}${v === wahl ? " an" : ""}" data-bj-wahl="${v}" ${staub < v ? "disabled" : ""}><span>${v}</span></button>`).join("")}</div>
      <div class="bj-knopfreihe"><button type="button" class="bj-haupt" data-bj-setzen ${staub < wahl ? "disabled" : ""}>🃏 ${wahl} ✨ setzen & Karten geben <kbd>Enter</kbd></button>${s.modus === "online" ? '<button type="button" class="bj-grau" data-bj-aussetzen>Aussetzen</button>' : ""}</div>
      ${staub < EINSAETZE[0] ? '<p class="bj-klein">Du hast nicht genug Sternenstaub für einen Einsatz.</p>' : ""}</div></div>`;
  }
  if (meinZug) {
    const h = me.haende[s.amZug.h], v = handWert(h.karten);
    const teilen = h.karten.length === 2 && me.haende.length === 1 && kartenWert(h.karten[0]) === kartenWert(h.karten[1]);
    const doppelt = h.karten.length === 2 && !h.verdoppelt && !(h.split && h.karten[0].r === 14);
    const geld = staub >= h.einsatz, tippAn = lsGet("bjTipps", true), t = tippAn ? tipp(h.karten, s.bank.karten[0], doppelt && geld, teilen && geld) : "";
    return `<div class="bj-leiste"><div class="bj-aktionen">
      <div class="bj-zuginfo"><b>Du bist dran!</b><span>Deine Hand: <b>${wertText(h.karten)}</b>${me.haende.length > 1 ? ` (Hand ${s.amZug.h + 1}/2)` : ""} · Bank zeigt <b>${handWert([s.bank.karten[0]]).w}</b></span>${s.modus === "online" ? '<span class="bj-zeitbalken" style="--anteil:1"><i></i></span>' : ""}</div>
      <div class="bj-knopfreihe">
        <button type="button" class="bj-ziehen${t === "ziehen" ? " tipp" : ""}" data-bj-akt="ziehen" title="Noch eine Karte">➕ Ziehen <kbd>H</kbd></button>
        <button type="button" class="bj-stehen${t === "stehen" ? " tipp" : ""}" data-bj-akt="stehen" title="Keine Karte mehr">✋ Stehen <kbd>S</kbd></button>
        ${doppelt ? `<button type="button" class="bj-doppeln${t === "verdoppeln" ? " tipp" : ""}" data-bj-akt="verdoppeln" ${geld ? "" : "disabled"} title="Einsatz verdoppeln, genau eine Karte">✖2 Verdoppeln <small>+${h.einsatz} ✨</small> <kbd>D</kbd></button>` : ""}
        ${teilen ? `<button type="button" class="bj-teilen${t === "teilen" ? " tipp" : ""}" data-bj-akt="teilen" ${geld ? "" : "disabled"} title="Zwei Hände daraus machen">✂ Teilen <small>+${h.einsatz} ✨</small> <kbd>P</kbd></button>` : ""}
      </div>
      <label class="bj-tipp-schalter"><input type="checkbox" data-bj-tipps ${tippAn ? "checked" : ""}> 💡 Tipp anzeigen${t ? `: <b>${{ziehen: "Ziehen", stehen: "Stehen", verdoppeln: "Verdoppeln", teilen: "Teilen"}[t]}</b>` : ""}</label>
    </div></div>`;
  }
  const t = s.phase === "bank" ? "Die Bank deckt auf und zieht …" : s.phase === "ergebnis" ? (me.haende.length ? (me.netto > 0 ? `🎉 Du gewinnst <b>+${me.netto} ✨</b>!` : me.netto < 0 ? `Diesmal verloren (${me.netto} ✨).` : "Unentschieden – du bekommst deinen Einsatz zurück.") : "Runde vorbei.")
    : !me.haende.length ? "Du setzt diese Runde aus – gleich geht's weiter." : s.amZug ? `${esc(s.spieler[s.amZug.s]?.name || "")} ist dran<span class="bj-punkte"></span>` : "…";
  return `<div class="bj-leiste"><div class="bj-warte">${t}</div></div>`;
}
// Grundstrategie als Tipp (vereinfacht, passt zu „Bank zieht auf Soft 17“)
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
  const nx = document.getElementById("bjNaechste"); if (nx) { const r = Math.ceil(Math.max(0, s.naechsteRest - vergangen) / 1000); nx.textContent = r ? `Nächste Runde in ${r} s` : "Nächste Runde …"; }
}
setInterval(uhrTick, 250);
// Kleiner Jubel bei Gewinn (Münzen aus Canvas wären zu viel – CSS-Münzen reichen)
function jubeln(betrag) {
  const box = document.createElement("div"); box.className = "bj-jubel"; box.innerHTML = `<b>+${zahl(betrag)} ✨</b>` + Array.from({length: Math.min(24, 6 + Math.round(betrag / 10))}, (_, i) => `<i style="--x:${Math.round((Math.random() - .5) * 360)}px;--y:${Math.round(-120 - Math.random() * 220)}px;--d:${(Math.random() * .25).toFixed(2)}s"></i>`).join("");
  fenster.appendChild(box); setTimeout(() => box.remove(), 1800);
}

// ---------- Hilfe ----------
function hilfeZeigen(an = true) {
  if (!an) { hilfeEl.hidden = true; return; }
  hilfeEl.innerHTML = `<div class="bj-hilfe-box" role="dialog" aria-label="So geht Blackjack"><button type="button" class="bj-zu" data-bj-hilfe-zu aria-label="Schließen">×</button>
    <h3>So geht Blackjack</h3>
    <ol class="bj-schritte">
      <li><b>Ziel:</b> Näher an 21 kommen als die Bank – aber nicht drüber. Wer über 21 kommt, hat sich <em>überkauft</em> und verliert sofort.</li>
      <li><b>Kartenwerte:</b> 2–10 zählen ihren Wert, J, Q und K zählen 10, das Ass zählt 1 oder 11 (was gerade besser passt). „7/17“ heißt: weiches Blatt mit Ass.</li>
      <li><b>Ablauf:</b> Einsatz wählen, du und die Bank bekommen 2 Karten (eine der Bank liegt verdeckt). Dann entscheidest du:
        <em>Ziehen</em> (noch eine Karte), <em>Stehen</em> (fertig), <em>Verdoppeln</em> (doppelter Einsatz, genau eine Karte) oder bei zwei gleichen Karten <em>Teilen</em> (zwei Hände).</li>
      <li><b>Die Bank</b> deckt danach auf und muss bis 16 ziehen – auch bei weicher 17. Ab 17 bleibt sie stehen.</li>
      <li><b>Gewinne:</b> Gewonnen = doppelter Einsatz zurück, Unentschieden = Einsatz zurück, <em>Blackjack</em> (Ass + 10er mit den ersten 2 Karten) zahlt 3:2.</li>
    </ol>
    <h4>Tipp-Funktion</h4><p>Der 💡-Tipp zeigt dir die mathematisch beste Entscheidung („Grundstrategie“). Damit verlierst du auf Dauer am wenigsten – ein kleiner Vorteil bleibt trotzdem bei der Bank.</p>
    <h4>Mit Freunden</h4><p>Öffne einen Tisch und schick den Code oder lade Freunde direkt ein. Alle spielen gleichzeitig gegen dieselbe Bank, jeder mit seinem eigenen Sternenstaub. Man kann jederzeit dazukommen oder gehen.</p>
    <h4>Tasten</h4><p><kbd>H</kbd> Ziehen · <kbd>S</kbd> Stehen · <kbd>D</kbd> Verdoppeln · <kbd>P</kbd> Teilen · <kbd>Enter</kbd> Einsatz setzen · <kbd>?</kbd> Hilfe</p>
    <div class="bj-knoepfe"><button type="button" class="bj-haupt" data-bj-hilfe-zu>Verstanden</button></div></div>`;
  hilfeEl.hidden = false; lsSet("bjHilfe", 1);
  hilfeEl.querySelector(".bj-haupt").focus();
}
hilfeEl.addEventListener("click", e => { if (e.target === hilfeEl || e.target.closest("[data-bj-hilfe-zu]")) hilfeZeigen(false); });

// ---------- Start & Netz ----------
const meinName = () => (typeof fName === "function" && fName()) || "Ich";
const meinBild = () => typeof fStand === "function" ? fStand().bild || null : null;
function meinSchluessel() {
  try { const id = typeof fStand === "function" ? fStand().id : ""; if (id) return String(id); } catch {}
  let k = lsGet("pkSchluessel", ""); if (!k) { k = Math.random().toString(36).slice(2, 12); lsSet("pkSchluessel", k); } return k;
}
function startZeigen(hinweis) {
  trennen(); sp = null; sicht = null; infoEl.textContent = ""; staubZeigen();
  const st = statLaden();
  inhalt.innerHTML = `<div class="bj-start">${hinweis ? `<div class="bj-hinweis">${hinweis}</div>` : ""}
    <div class="bj-logo">🃏 <span>Blackjack</span></div>
    <p>Komm näher an 21 als die Bank – um echten Sternenstaub. Einsätze: ${EINSAETZE.join(" / ")} ✨. Blackjack zahlt 3:2.</p>
    <button type="button" class="bj-regeln" data-bj-hilfe>❓ Neu bei Blackjack? So funktioniert's</button>
    <div class="bj-modi">
      <section><h3>🎰 Allein</h3><p>Du gegen die Bank – in deinem Tempo.</p><div class="bj-knoepfe"><button type="button" class="bj-haupt" data-bj-solo>Allein spielen</button></div></section>
      <section><h3>👥 Mit Freunden</h3><p>Bis zu 4 Spieler gegen dieselbe Bank. Freunde können jederzeit dazukommen.</p>
        <div class="bj-knoepfe"><button type="button" class="bj-haupt" data-bj-host>Tisch öffnen</button></div>
        <div class="bj-beitreten"><input id="bjCode" maxlength="5" placeholder="CODE" autocomplete="off" aria-label="Tisch-Code"><button type="button" data-bj-beitreten>Beitreten</button></div></section>
    </div>
    <p class="bj-klein">Bilanz: ${st.runden} Runden · ${st.gewonnen} gewonnen · ${st.bj}× Blackjack · insgesamt ${st.bilanz > 0 ? "+" : ""}${zahl(st.bilanz)} ✨${st.besterGewinn ? ` · bester Gewinn +${zahl(st.besterGewinn)} ✨` : ""}</p></div>`;
  const c = document.getElementById("bjCode");
  c.addEventListener("input", () => c.value = c.value.toUpperCase().replace(/[^A-Z0-9]/g, ""));
  c.addEventListener("keydown", e => { if (e.key === "Enter") inhalt.querySelector("[data-bj-beitreten]").click(); });
}
function trennen() {
  clearTimeout(timer); clearTimeout(zugTimer); clearTimeout(net.verbindeT);
  if (net.rolle === "gast") senden(net.conns[0], {t: "tschuess"});
  net.conns.forEach(c => { try { c.close(); } catch {} });
  if (sp?.modus === "online") sp.spieler.forEach(p => { try { p.conn?.close(); } catch {} });
  try { net.peer?.destroy(); } catch {}
  Object.assign(net, {peer: null, conns: [], rolle: null, code: "", ich: 0, zuletzt: new Map(), hostZuletzt: 0});
}
function warte(html) { inhalt.innerHTML = `<div class="bj-start"><div class="bj-lade"></div>${html}<div class="bj-knoepfe"><button type="button" data-bj-start>Abbrechen</button></div></div>`; }
async function hosten(einladen) {
  warte("<p>Öffne Tisch …</p>");
  try { await dPeerLaden(); } catch { return startZeigen("Online-Spiele konnten nicht geladen werden."); }
  trennen(); sp = null; sicht = null;
  const code = dCodeNeu(), peer = new Peer(BJ_PEER + code);
  Object.assign(net, {peer, rolle: "host", code, ich: 0});
  peer.on("open", () => { if (net.peer !== peer) return; spielStarten("online"); if (einladen) einladen(code); });
  peer.on("error", e => { if (net.peer !== peer) return; if (e.type === "unavailable-id") hosten(einladen); else if (!sp) startZeigen("Verbindungsfehler: " + esc(e.type || "")); });
  peer.on("disconnected", () => { if (net.peer === peer) try { peer.reconnect(); } catch {} });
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
  const p = sp?.spieler.find(x => x.conn === conn); if (!p || p.weg) return;
  p.weg = true; log(absichtlich ? `🚪 ${p.name} geht` : `📴 ${p.name} hat die Verbindung verloren`);
  if (sp.phase === "setzen") { if (!p.bereit) { p.aussetzen = true; p.bereit = true; } pruefeStart(); }
  else if (sp.amZug?.s === p.idx) aktion(p.idx, "stehen");
  else verteilen();
}
function hostDaten(conn, d) {
  if (!d || typeof d !== "object" || !sp) return;
  net.zuletzt.set(conn, Date.now());
  if (d.t === "hallo") return hallo(conn, d);
  if (d.t === "tschuess") { verbindungWeg(conn, true); try { conn.close(); } catch {} return; }
  const p = sp.spieler.find(x => x.conn === conn); if (!p) return;
  if (p.weg) { p.weg = false; log(`📶 ${p.name} ist wieder da`); verteilen(); }
  let ok = true;
  if (d.t === "setzen") ok = setzen(p.idx, +d.betrag);
  else if (d.t === "aussetzen") ok = aussetzen(p.idx);
  else if (d.t === "aktion") ok = aktion(p.idx, String(d.art));
  if (!ok) senden(conn, {t: "sicht", s: sichtFuer(p.idx)});
}
function hallo(conn, d) {
  const key = String(d.key || "").slice(0, 40), name = String(d.name || "Gast").slice(0, 20), bild = typeof pbPruefen === "function" ? pbPruefen(d.bild) : null;
  const alt = key && sp.spieler.find((x, i) => i && x.key === key);
  if (alt) {   // zurück an den eigenen Platz
    const altConn = alt.conn; alt.conn = conn; alt.weg = false; alt.name = name; alt.bild = bild;
    if (altConn && altConn !== conn) { net.zuletzt.delete(altConn); try { altConn.close(); } catch {} }
    log(`📶 ${name} ist zurück am Tisch`);
  } else {
    if (sp.spieler.length >= 4) return senden(conn, {t: "voll"});
    const p = {name, bild, key, conn, idx: sp.spieler.length}; spielerLeeren(p);
    if (sp.phase !== "setzen") { p.bereit = true; p.aussetzen = true; }   // spielt ab der nächsten Runde mit
    sp.spieler.push(p); log(`👋 ${name} setzt sich an den Tisch`);
    if (sp.phase === "setzen" && !sp.setzBis) { sp.setzBis = Date.now() + SETZ_ZEIT; clearTimeout(timer); timer = setTimeout(setzenEnde, SETZ_ZEIT + 300); }
  }
  verteilen();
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
  const code = net.code, warDa = !!sicht;
  trennen(); sp = null; sicht = null; infoEl.textContent = "";
  if (!warDa) return startZeigen("Der Tisch wurde geschlossen.");
  inhalt.innerHTML = `<div class="bj-start"><div class="bj-logo">📴</div><h3>Verbindung zum Tisch verloren</h3>
    <p>Schon gesetzte Einsätze dieser Runde sind weg – dein Platz wartet aber auf dich.</p>
    <div class="bj-knoepfe"><button type="button" class="bj-haupt" data-bj-neu="${esc(code)}">🔄 Neu verbinden</button><button type="button" data-bj-start>Zur Auswahl</button></div></div>`;
}
function gastDaten(d) {
  if (!d || typeof d !== "object") return;
  net.hostZuletzt = Date.now(); clearTimeout(net.verbindeT);
  if (d.t === "voll") return startZeigen("Der Tisch ist voll (4 Spieler).");
  if (d.t === "sicht" && d.s) {
    const s = d.s; if (!Array.isArray(s.spieler) || !s.spieler.length || s.spieler.length > 4 || !(s.ich >= 0 && s.ich < s.spieler.length)) return;
    const karten = a => (Array.isArray(a) ? a : []).slice(0, 12).map(c => c ? kartePruefen(c) : null);
    s.bank = {karten: karten(s.bank?.karten), verdeckt: !!s.bank?.verdeckt};
    s.spieler.forEach(p => { p.name = String(p.name || "").slice(0, 20); p.einsatz = Math.max(0, Math.min(100, +p.einsatz || 0)); p.netto = +p.netto || 0;
      p.haende = (Array.isArray(p.haende) ? p.haende : []).slice(0, 2).map(h => ({...h, karten: karten(h.karten).filter(Boolean), einsatz: Math.max(0, Math.min(200, +h.einsatz || 0)), auszahlung: Math.max(0, Math.min(500, +h.auszahlung || 0))})); });
    s.log = (Array.isArray(s.log) ? s.log : []).slice(0, 8).map(t => String(t).slice(0, 140));
    s.code = String(s.code || net.code).slice(0, 5); s.rundeId = String(s.rundeId || "");
    net.ich = s.ich;
    ansichtSetzen(s);
  }
}
setInterval(() => {
  const jetzt = Date.now();
  if (net.rolle === "gast") {
    senden(net.conns[0], {t: "ping"});
    if (net.conns[0] && net.hostZuletzt && jetzt - net.hostZuletzt > WEG_ZEIT) { const c = net.conns[0]; net.conns = []; try { c?.close(); } catch {} verlorenZeigen(); }
  } else if (net.rolle === "host" && sp) {
    sp.spieler.forEach(p => senden(p.conn, {t: "ping"}));
    sp.spieler.forEach(p => { if (!p.conn) return; const z = net.zuletzt.get(p.conn); if (z && jetzt - z > WEG_ZEIT) { const c = p.conn; verbindungWeg(c); try { c.close(); } catch {} } });
  }
}, 4000);

// ---------- Eingaben ----------
function meinSetzen(betrag) {
  if (!sicht || sicht.phase !== "setzen") return;
  if (gStand().staub < betrag) return meldung("Nicht genug Sternenstaub.", {icon: "✨"});
  lsSet("bjEinsatz", betrag);
  if (net.rolle === "gast") { senden(net.conns[0], {t: "setzen", betrag}); inhalt.querySelector(".bj-aktionen")?.classList.add("gesendet"); }
  else setzen(sicht.ich, betrag);
}
function meineAktion(art) {
  if (!sicht || !sicht.amZug || sicht.amZug.s !== sicht.ich || sicht.phase !== "spielen") return;
  const h = sicht.spieler[sicht.ich].haende[sicht.amZug.h];
  if ((art === "verdoppeln" || art === "teilen") && gStand().staub < h.einsatz) return meldung("Nicht genug Sternenstaub.", {icon: "✨"});
  if (net.rolle === "gast") {
    senden(net.conns[0], {t: "aktion", art});
    const l = inhalt.querySelector(".bj-aktionen"); l?.classList.add("gesendet");
    const merk = sicht; setTimeout(() => { if (sicht === merk) inhalt.querySelector(".bj-aktionen")?.classList.remove("gesendet"); }, 4000);
  } else aktion(sicht.ich, art);
}
fenster.addEventListener("click", e => {
  const t = e.target;
  if (t.closest("[data-bj-hilfe]")) return hilfeZeigen(true);
  if (t.closest("[data-bj-kopie]")) { navigator.clipboard?.writeText(sicht?.code || net.code).then(() => meldung("Tisch-Code kopiert.", {icon: "📋"})).catch(() => {}); return; }
  if (!inhalt.contains(t)) return;
  if (t.closest("[data-bj-solo]")) { trennen(); net.ich = 0; spielStarten("solo"); return; }
  if (t.closest("[data-bj-start]")) { if (net.rolle && sicht && !confirm(net.rolle === "host" ? "Wenn du gehst, schließt der Tisch für alle. Wirklich gehen?" : "Den Tisch verlassen?")) return; return startZeigen(); }
  if (t.closest("[data-bj-host]")) return hosten();
  const neu = t.closest("[data-bj-neu]"); if (neu) return beitreten(neu.dataset.bjNeu);
  if (t.closest("[data-bj-beitreten]")) { const c = document.getElementById("bjCode"); return c.value.length === 5 ? beitreten(c.value) : (c.focus(), c.classList.add("fehler"), setTimeout(() => c.classList.remove("fehler"), 600)); }
  const ei = t.closest("[data-bj-einladen]"); if (ei) { fSenden(ei.dataset.bjEinladen, {t: "blackjack", code: net.code, info: `Tisch ${net.code}`}); ei.disabled = true; ei.textContent = "✓ Eingeladen"; return; }
  const w = t.closest("[data-bj-wahl]"); if (w) { rz.wahl = +w.dataset.bjWahl; lsSet("bjEinsatz", rz.wahl); return zeichnen(); }
  if (t.closest("[data-bj-setzen]")) return meinSetzen(EINSAETZE.includes(rz.wahl) ? rz.wahl : lsGet("bjEinsatz", 10));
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
  if (sicht.phase === "setzen" && e.key === "Enter") { e.preventDefault(); inhalt.querySelector("[data-bj-setzen]:not(:disabled)")?.click(); return; }
  const knopf = {h: "ziehen", s: "stehen", d: "verdoppeln", p: "teilen"}[k];
  if (knopf) inhalt.querySelector(`[data-bj-akt="${knopf}"]:not(:disabled)`)?.click();
}, true);
fenster.querySelector("[data-bj-zu]").addEventListener("click", () => schliessen());
function schliessen() {
  if (net.rolle && sicht && !confirm(net.rolle === "host" ? "Du bist Gastgeber – wenn du gehst, schließt der Tisch für alle. Wirklich gehen?" : "Den Tisch verlassen?")) return;
  if (!net.rolle && sp && ["spielen", "bank"].includes(sp.phase)) { fenster.classList.remove("offen"); document.body.style.overflow = ""; return; }   // Solo-Runde läuft weiter
  hilfeZeigen(false); trennen(); sp = null; sicht = null; fenster.classList.remove("offen"); document.body.style.overflow = "";
}
// Freunde einladen (nur Gastgeber) – kleines Menü über dem Tisch
function einladenHTML() {
  if (net.rolle !== "host" || !sp || sp.spieler.length >= 4) return "";
  const freunde = typeof fStand === "function" ? fStand().liste.filter(f => typeof fOnline === "function" && fOnline(f.id) && !sp.spieler.some(p => p.key === String(f.id))) : [];
  return `<details class="bj-einladen"><summary>➕ Freunde einladen</summary><div>${freunde.length ? freunde.map(f => `<button type="button" data-bj-einladen="${esc(f.id)}">✉ ${esc(f.name)}</button>`).join("") : '<small>Gerade ist kein Freund online. Schick ihnen den Code!</small>'}</div></details>`;
}
const zeichnenAlt = zeichnen;
zeichnen = function () { zeichnenAlt(); if (sicht?.modus === "online" && net.rolle === "host") { const t = inhalt.querySelector(".bj-tisch"); if (t && !t.querySelector(".bj-einladen")) t.insertAdjacentHTML("afterbegin", einladenHTML()); } };

// ---------- Öffnen (von außen) ----------
async function oeffnen(art, code, einladen) {
  fenster.classList.add("offen"); document.body.style.overflow = "hidden"; staubZeigen();
  if (!art && sp && sp.modus === "solo") { rz.karten = {}; zeichnen(); return; }
  inhalt.innerHTML = '<div class="bj-start"><div class="bj-lade"></div><p class="bj-klein">Lädt …</p></div>';
  try { await gLaden(); await dDatenLaden(); } catch { inhalt.innerHTML = '<p class="bj-klein">Die Karten konnten nicht geladen werden.</p>'; return; }
  if (art === "beitreten") return beitreten(code);
  if (art === "einladen") return hosten(einladen);
  if (!sp) startZeigen(); else zeichnen();
  if (!lsGet("bjHilfe", 0)) hilfeZeigen(true);
}
window.bjOeffnen = oeffnen;
window.bjTun = () => sicht ? (sicht.modus === "online" ? "spielt Blackjack mit Freunden" : "spielt Blackjack") : "sitzt am Blackjack-Tisch";
})();
