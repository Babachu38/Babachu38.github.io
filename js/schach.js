// Babachu-Schach – Klassisch oder mit Karten-Figuren, gegen die KI oder live gegen Freunde
// Regeln & Computer: js/schach-regeln.js

const SCH_SLOTS = {P: ["a2", "b2", "c2", "d2", "e2", "f2", "g2", "h2"], R: ["a1", "h1"], N: ["b1", "g1"], B: ["c1", "f1"], Q: ["d1"], K: ["e1"]};
const SCH_SLOT_REIHE = ["a1", "b1", "c1", "d1", "e1", "f1", "g1", "h1", "a2", "b2", "c2", "d2", "e2", "f2", "g2", "h2"];
const schSlotFig = slot => slot[1] === "2" ? "P" : SCH_GRUND["abcdefgh".indexOf(slot[0])];
const SCH_GEGNER = [
  {name: "Der GommeSMP", titel: "Leicht", stufe: 0, karte: "ORIG:robin", punkte: 6},
  {name: "Das Skelett", titel: "Mittel", stufe: 1, karte: "ORIG:Skelett", punkte: 9},
  {name: "Die Unschuldige", titel: "Schwer", stufe: 2, karte: "ORIG:bonnie", punkte: 12}
];
const SCH_LOHN = 20, SCH_LOHN_PRO_TAG = 5, SCH_PEER = "babachu38-schach-";
const SCH_NAME_DE = {P: "", N: "S", B: "L", R: "T", Q: "D", K: "K"};
const SCH_FARBE = ["Weiß", "Schwarz"];
const SCH_SPEZ = ["ta", "te", "be", "bo", "op", "li", "kr", "ru", "zp", "zr", "rs", "ma", "lo", "an", "dw", "sw", "ve", "fs"], SCH_SELBST = ["bo", "op", "li", "kr", "zp", "zr", "an", "dw"];   // Sonderzüge (mit Knopf) / ohne Zielfeld
const SCH_KNOPF_ICON = {bombe: "💥 ", lied: "♪ ", notop: "✚ ", kroenung: "👑 ", rufen: "🪄 ", zeitstopp: "⏸ ", zeitreise: "⏳ ", rueckspul: "⏪ ", mauer: "🧱 ", loch: "🕳 ",
  anbau: "➕ ", druck: "💨 ", seelentausch: "👻 ", medusa: "🗿 ", schuss: "🎯 "};
const SCH_LINIEN = "αβγabcdefghijk";   // Linien 0–13; a–h ist das Grundbrett (ab SO)
const SCH_GLYPH = t => SCH_FIG[t].s + "\uFE0E";
// Figur als Grafik (eigener SVG-Satz, siehe CSS .p-*); das Zeichen bleibt als unsichtbarer Rückfall drin
const scFigur = (t, c, extra = "") => `<span class="sc-fig ${c ? "s" : "w"} p-${t}${extra ? " " + extra : ""}" aria-hidden="true">${SCH_GLYPH(t)}</span>`;

// ===== Karten -> Figuren =====
const schDefs = {};
function schDef(id) {
  if (id in schDefs) return schDefs[id];
  const k = g.nachId?.[id];
  if (!k || !SCH_PUNKTE[k.r]) return schDefs[id] = null;
  const f = schFxFuer(k.id, k.r, hash("schach:" + k.id));
  return schDefs[id] = {id: k.id, titel: k.titel, bild: k.bild, r: k.r, fig: f.fig, name: f.name, fx: f.fx, punkte: SCH_PUNKTE[k.r]};
}
const schPunkte = aufst => Object.values(aufst).reduce((a, id) => a + (schDef(id)?.punkte || 0), 0);
// Aufstellung prüfen und bereinigen (auch für Daten vom Gegner): {slot: id}
function schAufstSauber(a, besitz) {
  const out = {}, schon = new Set(); let punkte = 0;
  if (!a || typeof a !== "object") return out;
  for (const slot of SCH_SLOT_REIHE) {
    const id = a[slot]; if (typeof id !== "string") continue;
    const d = schDef(id);
    if (!d || d.fig !== schSlotFig(slot) || schon.has(id) || punkte + d.punkte > SCH_MAX_PUNKTE) continue;
    if (besitz && !(besitz[id] > 0)) continue;
    out[slot] = id; schon.add(id); punkte += d.punkte;
  }
  return out;
}
const schAufstDefs = a => Object.fromEntries(Object.entries(a).map(([s, id]) => [s, schDef(id)]).filter(([, d]) => d));
function schEigeneKarten() {   // besessene Karten ab Episch, die Figuren sein können
  const s = gStand();
  return g.karten.filter(k => SCH_PUNKTE[k.r] && s.karten[k.id] > 0).map(k => schDef(k.id)).filter(Boolean);
}
function schAutoAufst(karten, budget = SCH_MAX_PUNKTE) {
  const out = {}, frei = new Set(SCH_SLOT_REIHE); let punkte = 0;
  const sortiert = [...karten].sort((a, b) => b.punkte - a.punkte || Math.random() - .5);
  for (const fig of ["Q", "R", "N", "B", "K", "P"]) for (const d of sortiert) {
    if (d.fig !== fig || Object.values(out).includes(d.id) || punkte + d.punkte > budget) continue;
    const slot = SCH_SLOTS[fig].find(x => frei.has(x)); if (!slot) break;
    out[slot] = d.id; frei.delete(slot); punkte += d.punkte;
  }
  return out;
}
function schKiAufst(x) {
  const alle = mischen(g.karten.filter(k => SCH_PUNKTE[k.r]).map(k => schDef(k.id)).filter(Boolean));
  const eigen = schDef(x.karte), out = {}; let punkte = 0;
  if (eigen) { out[SCH_SLOTS[eigen.fig][0]] = eigen.id; punkte = eigen.punkte; }
  for (const d of alle) {
    if (punkte >= x.punkte) break;
    if (Object.values(out).includes(d.id) || punkte + d.punkte > x.punkte) continue;
    const slot = mischen(SCH_SLOTS[d.fig]).find(s => !out[s]); if (!slot) continue;
    out[slot] = d.id; punkte += d.punkte;
  }
  return out;
}

// ===== Speicher =====
// Bedenkzeit in Minuten pro Spieler; 0 = ohne Uhr (auch live gegen Freunde)
const SCH_ZEITEN = [5, 10, 20, 0];
const schZeitOk = z => SCH_ZEITEN.includes(z) ? z : 10;
const schZeitName = z => z ? z + " Min." : "ohne Uhr";
const schSpeicher = () => ({aufst: {}, siege: 0, niederlagen: 0, remis: 0, heute: {tag: "", belohnt: 0}, modus: "karten", zeit: 10, farbe: "z", nurZiehen: false, ...lsGet("schach", {})});
// Farbwahl für KI-Partien und eigene Räume: w = Weiß, s = Schwarz, z = Zufall
const schFarbeWeiss = f => f === "w" ? true : f === "s" ? false : Math.random() < .5;
const SCH_FARBWAHL = [["w", "♔ Weiß", "du beginnst"], ["s", "♚ Schwarz", "Gegner beginnt"], ["z", "🎲 Zufall", "wird ausgelost"]];
const schSpeichern = x => lsSet("schach", x);

// ===== Brett-Stile (gleiche Stile und Preise wie bei den Karten) =====
const schBrettHat = () => new Set(["standard", ...(gStand().brettStile || [])]);
const schBrettAktiv = () => { const s = gStand(); return schBrettHat().has(s.brett) ? s.brett : "standard"; };
function schMiniBrett(stil) {
  const f = ["R", "N", "", "", "", "", "P", "Q"];
  return `<div class="sc-mini bs-${stil}"><div class="sc-brett">${Array.from({length: 16}, (_, i) => { const r = i >> 2, l = i & 3, hell = (r + l) % 2 === 0, t = f[i % 8];
    return `<span class="sc-feld ${hell ? "hell" : "dunkel"}">${t ? scFigur(t, i < 8 ? 1 : 0) : ""}</span>`; }).join("")}</div></div>`;
}
function schBrettShopHTML() {
  const s = gStand(), hat = schBrettHat(), aktiv = schBrettAktiv();
  return `<div class="g-stile sc-shop">${STILE.map(st => `<section class="g-stil"><h3>${esc(st.name)}</h3>${schMiniBrett(st.id)}
    <div class="knoepfe">${hat.has(st.id) ? `<button type="button" data-brett="${st.id}" class="${aktiv === st.id ? "an" : ""}">${aktiv === st.id ? "✓ Ausgewählt" : "Auswählen"}</button>`
      : `<button type="button" class="kaufen" data-brettkauf="${st.id}" ${s.staub < st.preis ? "disabled" : ""}>Freischalten · ${st.preis} ✨</button>`}</div></section>`).join("")}</div>`;
}
function schBrettShopBinden(el, neu) {
  el.querySelectorAll("[data-brettkauf]").forEach(b => b.addEventListener("click", () => {
    const st = gStand(), stil = STILE.find(x => x.id === b.dataset.brettkauf);
    if (!stil || st.staub < stil.preis || (st.brettStile || []).includes(stil.id)) return;
    st.staub -= stil.preis; st.brettStile = [...(st.brettStile || []), stil.id]; st.brett = stil.id;
    gSpeichern(st); try { gLeisteZeigen(); } catch {} neu();
  }));
  el.querySelectorAll("[data-brett]").forEach(b => b.addEventListener("click", () => { const st = gStand(); st.brett = b.dataset.brett; gSpeichern(st); neu(); }));
}

// ===== Oberfläche =====
const scEl = {fenster: document.getElementById("schachFenster"), inhalt: document.getElementById("schachInhalt")};
const sc = {modus: null, laeuft: false, st: null, ich: 0, gegner: null, karten: true, zeit: 10, uhr: [0, 0], seit: 0, wahl: -1, sonder: -1, zuege: [], verlauf: [],
  letzte: null, wieder: new Map(), namen: ["", ""], bilder: [null, null], aufst: [{}, {}], denkt: false, peer: null, conn: null, ende: null, umw: null,
  bearbeiten: {}, slot: null, remisAngebot: false, revanche: [false, false], uhrTimer: 0, hinweis: ""};
const scBildCache = new Map();
function scBilderVorladen(ids) {
  for (const id of ids) { const b = schDef(id)?.bild; if (!b || scBildCache.has(b)) continue; const img = new Image(); img.src = b; img.decode?.().catch(() => {}); scBildCache.set(b, img); }
}

async function schachOeffnen() {
  try { menuZu(); } catch {}
  scEl.fenster.classList.add("offen"); document.body.style.overflow = "hidden";
  if (sc.laeuft) { scBrettZeigen(); return; }
  scEl.inhalt.innerHTML = '<p class="info" style="text-align:center">Lädt …</p>';
  await gLaden();
  scStartZeigen();
}
function schachSchliessen() {
  if (sc.laeuft && sc.modus !== "ki" && !confirm("Die Live-Partie wird beendet. Wirklich schließen?")) return;
  if (sc.laeuft && sc.modus !== "ki") scAufgeben(true);
  scTrennen(); sc.laeuft = false; clearInterval(sc.uhrTimer);
  scEl.fenster.classList.remove("offen"); document.body.style.overflow = "";
}
scEl.fenster.querySelector("[data-schliessen]").addEventListener("click", schachSchliessen);
document.addEventListener("keydown", e => {
  if (!scEl.fenster.classList.contains("offen")) return;
  if (e.key === "Escape") { if (sc.umw) { sc.umw = null; scBrettZeigen(); } else if (!sc.laeuft) schachSchliessen(); }
  if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "")) {
    if (sc.bildschirm === "spiel" && sc.staende?.length) { e.preventDefault(); scNav(e.key === "ArrowLeft" ? "-1" : "1"); }
    else if (sc.bildschirm === "analyse") { e.preventDefault(); scAnaNav(e.key === "ArrowLeft" ? -1 : 1); }
  }
});
menu.addEventListener("click", e => { if (e.target.closest("[data-schach]")) schachOeffnen(); });

// ----- Startbildschirm -----
function scStartZeigen(nachricht) {
  sc.bildschirm = "start"; sc.laeuft = false; sc.modus = null; clearInterval(sc.uhrTimer); clearInterval(sc.neuTimer);
  const sp = schSpeicher(), aufst = schAufstSauber(sp.aufst, gStand().karten), punkte = schPunkte(aufst), anzahl = Object.keys(aufst).length;
  const heute = new Date().toLocaleDateString("de-DE"), belohnt = sp.heute.tag === heute ? sp.heute.belohnt : 0;
  const karten = sp.modus !== "klassisch", live = scLiveGespeichert();
  scEl.inhalt.innerHTML = `<div class="dl-start sc-start">
    ${nachricht ? `<div class="dl-meldung">${nachricht}</div>` : ""}
    ${live ? `<section class="dl-box sc-fortsetzen"><h3>Unterbrochene Partie</h3><p>Gegen <b>${esc(live.daten?.spieler?.[1 - live.ich]?.name || "?")}</b> · ${live.zuege.length} Züge gespielt. Wenn dein Gegner auch noch da ist (oder ebenfalls fortsetzt), geht es genau dort weiter.</p>
      <div class="dl-knoepfe"><button type="button" class="dl-knopf gelb" id="scWeiter">Partie fortsetzen</button><button type="button" class="dl-knopf grau" id="scVerwerfen">Verwerfen</button></div></section>` : ""}
    <section class="dl-box"><h3>Spielart</h3>
      <div class="sc-wahl" role="radiogroup" aria-label="Spielart">
        <button type="button" role="radio" aria-checked="${!karten}" data-modus="klassisch" class="${karten ? "" : "an"}"><b>${scFigur("N", 0, "klein")} Klassisch</b><small>Ganz normales Schach</small></button>
        <button type="button" role="radio" aria-checked="${karten}" data-modus="karten" class="${karten ? "an" : ""}"><b>🃏 Karten-Schach</b><small>Deine Karten verändern deine Figuren</small></button></div>
      <h3 style="margin-top:12px">Bedenkzeit</h3>
      <div class="sc-wahl klein" role="radiogroup" aria-label="Bedenkzeit">${SCH_ZEITEN.map(z => `<button type="button" role="radio" aria-checked="${sp.zeit === z}" data-zeit="${z}" class="${sp.zeit === z ? "an" : ""}"><b>${z ? z + " Min" : "Ohne Uhr"}</b><small>${z ? "pro Spieler" : "kein Zeitlimit"}</small></button>`).join("")}</div>
      <h3 style="margin-top:12px">Deine Farbe <small>gegen die KI und in deinem eigenen Raum</small></h3>
      <div class="sc-wahl drei" role="radiogroup" aria-label="Deine Farbe">${SCH_FARBWAHL.map(([k, n, t]) => `<button type="button" role="radio" aria-checked="${sp.farbe === k}" data-farbe="${k}" class="${sp.farbe === k ? "an" : ""}"><b>${n}</b><small>${t}</small></button>`).join("")}</div>
      <label class="sc-schalter"><input type="checkbox" id="scNurZiehen" ${sp.nurZiehen ? "checked" : ""}><span><b>Nur Ziehen (Drag & Drop)</b><small>Züge gehen nur, indem du die Figur aufs Zielfeld ziehst. Antippen zeigt weiter die Fähigkeiten und Zielfelder – so passieren keine versehentlichen Züge.</small></span></label></section>
    ${karten ? `<section class="dl-box"><h3>Deine Figuren <small>${punkte}/${SCH_MAX_PUNKTE} Punkte · ${anzahl} Karten</small></h3>
      <div class="sc-aufst-vorschau">${SCH_SLOT_REIHE.slice(8).concat(SCH_SLOT_REIHE.slice(0, 8)).map(slot => scSlotHTML(slot, aufst[slot], 0)).join("")}</div>
      <p class="dl-klein">Karten ab <b>Episch</b> können Figuren werden – jede passt zu einer bestimmten Figur und gibt ihr besondere Fähigkeiten. Episch kostet 1 Punkt, Legendär 2, Mythisch 3.</p>
      <div class="dl-knoepfe"><button type="button" class="dl-knopf" id="scAufst">Figuren aufstellen</button></div></section>` : ""}
    <section class="dl-box"><h3>⚔ Freunde herausfordern</h3><div id="scFreunde">${scFreundeHTML()}</div>
      <p class="dl-klein">Es gelten deine Einstellungen oben (Spielart, Bedenkzeit, Farbe). Dein Freund bekommt die Einladung als Spieleanfrage.</p></section>
    <section class="dl-box"><h3>Gegen die KI <small>zum Üben</small></h3><div class="dl-gegner">${SCH_GEGNER.map((x, i) => `<button type="button" class="dl-gegner-knopf" data-ki="${i}">
      <img src="${esc(g.nachId[x.karte]?.bild || "katze.png")}" alt="" onerror="this.src='katze.png'"><b>${esc(x.name)}</b><small>${x.titel}</small></button>`).join("")}</div></section>
    <section class="dl-box"><h3>Live gegen Freunde</h3>
      <p class="dl-klein">Wer den Raum erstellt, bestimmt Spielart und Bedenkzeit. Fordere Freunde auch direkt aus deiner Freundesliste heraus. Der Sieger bekommt +${SCH_LOHN} ✨ (bis zu ${SCH_LOHN_PRO_TAG} Siege am Tag, heute: ${belohnt}/${SCH_LOHN_PRO_TAG}).</p>
      <div class="dl-knoepfe"><button type="button" class="dl-knopf" id="scHost">Raum erstellen</button></div>
      <div class="dl-zeile"><input id="scCode" maxlength="6" placeholder="CODE" autocomplete="off" aria-label="Raumcode"><button type="button" class="dl-knopf" id="scBeitreten">Beitreten</button></div>
      <p class="dl-klein">Bilanz: ${sp.siege} Siege · ${sp.remis} Remis · ${sp.niederlagen} Niederlagen</p></section>
    <section class="dl-box"><h3>📜 Partien-Verlauf <small>${scPartien().length ? `letzte ${scPartien().length}` : ""}</small></h3>${scVerlaufListeHTML()}</section>
    <section class="dl-box"><h3>Schachbretter <small>${gStand().staub} ✨</small></h3><div id="scShop">${schBrettShopHTML()}</div></section>
    <section class="dl-box dl-wiki"><h3>📖 Fähigkeiten-Wiki</h3><p class="dl-klein">Alle Zusatzzüge und Fähigkeiten der Karten mit Mini-Brett – auch die von Karten, die du noch nicht hast.</p>
      <div class="dl-knoepfe"><button type="button" class="dl-knopf" data-wiki="schach">Wiki öffnen</button></div></section>
    <details class="dl-box dl-regeln"><summary>Regeln & Fähigkeiten</summary>
      <p><b>Schach:</b> Es gelten die normalen Regeln – mit Rochade, en passant, Umwandlung, Schachmatt und Patt. Remis gibt es auch bei dreifacher Stellungswiederholung, nach 50 Zügen ohne Schlagen oder Bauernzug und wenn nur noch die Könige übrig sind. Ist deine Zeit abgelaufen, verlierst du.</p>
      <p><b>Karten-Schach:</b> Vor der Partie setzt du Karten auf deine Figuren. Die Figur zieht dann weiter wie gewohnt, bekommt aber die Fähigkeiten der Karte dazu. Wird ein Bauer mit Karte umgewandelt, behält er die Fähigkeiten, die nicht nur für Bauern sind. Den König kann man nie mit Fähigkeiten schlagen – Schach und Matt funktionieren wie immer.</p>
      <p><b>Zeichen auf den Figuren:</b> 🛡 Schilde · ✦ Einmal-Fähigkeit noch übrig · ↺ Wiederkehr übrig · ❄ gelähmt. Tipp auf eine Figur, um ihre Fähigkeiten zu sehen – auch beim Gegner.</p></details>
  </div>`;
  document.getElementById("scWeiter")?.addEventListener("click", scFortsetzen);
  document.getElementById("scVerwerfen")?.addEventListener("click", () => { lsSet("schachLive", null); scStartZeigen(); });
  scEl.inhalt.querySelectorAll("[data-modus]").forEach(b => b.addEventListener("click", () => { const x = schSpeicher(); x.modus = b.dataset.modus; schSpeichern(x); scStartZeigen(); }));
  scEl.inhalt.querySelectorAll("[data-zeit]").forEach(b => b.addEventListener("click", () => { const x = schSpeicher(); x.zeit = +b.dataset.zeit; schSpeichern(x); scStartZeigen(); }));
  scEl.inhalt.querySelectorAll("[data-farbe]").forEach(b => b.addEventListener("click", () => { const x = schSpeicher(); x.farbe = b.dataset.farbe; schSpeichern(x); scStartZeigen(); }));
  document.getElementById("scNurZiehen").addEventListener("change", e => { const x = schSpeicher(); x.nurZiehen = e.target.checked; schSpeichern(x); });
  document.getElementById("scAufst")?.addEventListener("click", () => { sc.bearbeiten = {...aufst}; sc.slot = null; scAufstZeigen(); });
  scEl.inhalt.querySelectorAll("[data-ki]").forEach(b => b.addEventListener("click", () => scKiStarten(+b.dataset.ki)));
  document.getElementById("scHost").addEventListener("click", () => scHosten());
  const code = document.getElementById("scCode");
  code.addEventListener("input", () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); });
  code.addEventListener("keydown", e => { if (e.key === "Enter") document.getElementById("scBeitreten").click(); });
  document.getElementById("scBeitreten").addEventListener("click", () => code.value.length >= 4 ? scBeitreten(code.value) : code.focus());
  const shop = document.getElementById("scShop"); schBrettShopBinden(shop, () => scStartZeigen());
  scFreundeBinden();
  scEl.inhalt.querySelectorAll("[data-partie]").forEach(b => b.addEventListener("click", () => scAnaOeffnen(b.dataset.partie)));
  scEl.inhalt.querySelectorAll("[data-partie-weg]").forEach(b => b.addEventListener("click", () => {
    if (!confirm("Diese Partie aus dem Verlauf löschen?")) return;
    lsSet("schachPartien", scPartien().filter(x => x.id !== b.dataset.partieWeg)); scStartZeigen();
  }));
  clearInterval(sc.freundeTimer);
  sc.freundeTimer = setInterval(() => {   // Online-Status der Freunde aktuell halten
    const box = document.getElementById("scFreunde");
    if (sc.bildschirm !== "start" || !box || !scEl.fenster.classList.contains("offen")) { clearInterval(sc.freundeTimer); return; }
    const neu = scFreundeHTML(); if (box.dataset.html !== neu) { box.innerHTML = neu; box.dataset.html = neu; scFreundeBinden(); }
  }, 4000);
}
function scSlotHTML(slot, id, farbe, extra = "") {
  const d = id && schDef(id), fig = schSlotFig(slot);
  return `<span class="sc-slot ${extra}" data-slot="${slot}" title="${esc(SCH_FIG[fig].n + (d ? " – " + d.titel : ""))}">${d ? scKarteFigHTML(fig, farbe, d) : scFigur(fig, farbe)}</span>`;
}
const scKarteFigHTML = (t, c, d, abz = "") => `<span class="sc-karte ${c ? "s" : "w"} r-${d.r}" style="background-image:url('${esc(d.bild)}')">${scFigur(t, c)}${abz}</span>`;

// ----- Figuren aufstellen -----
function scAufstZeigen() {
  const a = sc.bearbeiten, punkte = schPunkte(a), eigene = schEigeneKarten();
  scBilderVorladen(eigene.map(d => d.id));
  const slot = sc.slot, fig = slot && schSlotFig(slot), benutzt = new Set(Object.values(a));
  const passend = slot ? eigene.filter(d => d.fig === fig).sort((x, y) => y.punkte - x.punkte || x.titel.localeCompare(y.titel)) : [];
  const anzahl = Object.fromEntries("PNBRQK".split("").map(f => [f, eigene.filter(d => d.fig === f).length]));
  scEl.inhalt.innerHTML = `<div class="dl-start">
    <section class="dl-box"><h3>Figuren aufstellen <span class="${punkte > SCH_MAX_PUNKTE ? "rot" : "gruen"}">${punkte}/${SCH_MAX_PUNKTE} Punkte</span></h3>
      <p class="dl-klein">Tipp auf eine Figur und wähl eine passende Karte. Jede Karte nur einmal. Episch 1 · Legendär 2 · Mythisch 3 Punkte. Spielst du Schwarz, wird alles gespiegelt – aus deiner Sicht steht jede Karte an derselben Stelle.</p>
      <div class="sc-aufst" role="group" aria-label="Deine Figuren">${SCH_SLOT_REIHE.slice(8).concat(SCH_SLOT_REIHE.slice(0, 8)).map(s =>
        `<button type="button" class="sc-slot-knopf${s === slot ? " an" : ""}" data-slot="${s}" aria-label="${SCH_FIG[schSlotFig(s)].n} ${s}${a[s] ? ": " + esc(schDef(a[s])?.titel || "") : ""}">${scSlotHTML(s, a[s], 0)}<small>${s}</small></button>`).join("")}</div>
      <div class="dl-knoepfe"><button type="button" class="dl-knopf gelb" id="scSpeichern">Speichern</button><button type="button" class="dl-knopf" id="scAuto">Automatisch</button><button type="button" class="dl-knopf grau" id="scLeeren">Alle entfernen</button><button type="button" class="dl-knopf grau" id="scZurueck">Zurück</button></div></section>
    <section class="dl-box"><h3>${slot ? `Karten für ${SCH_FIG[fig].n} ${slot}` : "Deine Figuren-Karten"}</h3>
      ${!slot ? `<p class="dl-klein">${eigene.length ? `Du hast ${eigene.length} passende Karten: ${"PNBRQK".split("").map(f => `${scFigur(f, 0, "klein")} ${anzahl[f]}`).join(" · ")}. Wähle oben eine Figur aus.` : "Du hast noch keine Karten ab Episch. Öffne Booster im Babachu-Gacha!"}</p>` : ""}
      ${slot && a[slot] ? `<div class="dl-knoepfe" style="margin:0 0 10px"><button type="button" class="dl-knopf grau" id="scRaus">Karte von ${slot} entfernen</button></div>` : ""}
      ${slot ? (passend.length ? `<div class="sc-kartenwahl">${passend.map(d => { const hier = a[slot] === d.id, woanders = !hier && benutzt.has(d.id), zuTeuer = !hier && punkte - (a[slot] ? schDef(a[slot]).punkte : 0) + d.punkte > SCH_MAX_PUNKTE;
        return `<button type="button" class="sc-kwahl${hier ? " an" : ""}" data-karte="${esc(d.id)}" ${woanders || zuTeuer ? "disabled" : ""}>${scKarteFigHTML(d.fig, 0, d)}<span class="sc-ktext"><b>${esc(d.titel)}</b><small class="r-${d.r}">${R[d.r].n} · ${d.punkte} P${woanders ? " · schon gesetzt" : zuTeuer ? " · zu teuer" : ""}</small><i>✦ ${esc(d.name)}</i>${d.fx.map(f => `<span>${esc(schFxText(f))}</span>`).join("")}</span></button>`; }).join("")}</div>`
        : `<p class="dl-klein">Du hast noch keine Karte, die zum ${SCH_FIG[fig].n} passt.</p>`) : ""}</section></div>`;
  scEl.inhalt.querySelectorAll(".sc-slot-knopf").forEach(b => b.addEventListener("click", () => { sc.slot = sc.slot === b.dataset.slot ? null : b.dataset.slot; scAufstZeigen(); }));
  scEl.inhalt.querySelectorAll("[data-karte]").forEach(b => b.addEventListener("click", () => {
    const id = b.dataset.karte; if (a[slot] === id) delete a[slot]; else a[slot] = id;
    const sauber = schAufstSauber(a, gStand().karten); sc.bearbeiten = sauber; scAufstZeigen();
  }));
  document.getElementById("scRaus")?.addEventListener("click", () => { delete a[slot]; scAufstZeigen(); });
  document.getElementById("scAuto").addEventListener("click", () => { sc.bearbeiten = schAutoAufst(eigene); scAufstZeigen(); });
  document.getElementById("scLeeren").addEventListener("click", () => { sc.bearbeiten = {}; scAufstZeigen(); });
  document.getElementById("scZurueck").addEventListener("click", () => scStartZeigen());
  document.getElementById("scSpeichern").addEventListener("click", () => { const x = schSpeicher(); x.aufst = schAufstSauber(sc.bearbeiten, gStand().karten); schSpeichern(x); scStartZeigen("✓ Aufstellung gespeichert."); });
}

// ----- Partie beginnen -----
const scMeinName = () => (lsGet("gachaName", "") || "Du").slice(0, 20);
const scMeinBild = () => typeof fStand === "function" ? (fStand().bild || null) : null;
const scMeineAufst = () => schAufstSauber(schSpeicher().aufst, gStand().karten);
function scKiStarten(i) {
  const x = SCH_GEGNER[i], sp = schSpeicher(), ichWeiss = schFarbeWeiss(sp.farbe);
  sc.modus = "ki"; sc.gegner = x; sc.ich = ichWeiss ? 0 : 1;
  const ich = {name: scMeinName(), bild: scMeinBild(), aufst: sp.modus === "klassisch" ? {} : scMeineAufst()};
  const ki = {name: x.name, bild: {url: g.nachId[x.karte]?.bild || "katze.png"}, aufst: sp.modus === "klassisch" ? {} : schKiAufst(x)};
  scPartieBeginnen({karten: sp.modus !== "klassisch", zeit: schZeitOk(sp.zeit), spieler: ichWeiss ? [ich, ki] : [ki, ich]});
}
// spieler: [weiß, schwarz] je {name, bild, aufst}
function scPartieBeginnen({karten, zeit, spieler, pid}) {
  sc.karten = karten; sc.zeit = zeit;
  // Für die weltweite Rangliste: Partie-ID und Konto-IDs beider Spieler (nur live)
  sc.pid = typeof pid === "string" && /^[a-f0-9]{16,32}$/.test(pid) ? pid : null;
  sc.konten = spieler.map(s => typeof kontoIdPruefen === "function" ? kontoIdPruefen(s.konto) : null);
  sc.aufst = spieler.map(s => karten ? schAufstSauber(s.aufst) : {});
  sc.namen = spieler.map(s => String(s.name || "?").slice(0, 20));
  sc.bilder = spieler.map(s => s.bild);
  sc.st = schNeu(sc.aufst.map(schAufstDefs));
  scBilderVorladen(sc.aufst.flatMap(a => Object.values(a)));
  sc.uhr = [zeit * 60000, zeit * 60000]; sc.seit = performance.now();
  sc.verlauf = []; sc.letzte = null; sc.wieder = new Map([[schSchluessel(sc.st), 1]]); sc.wahl = -1; sc.sonder = -1; sc.umw = null; sc.ende = null;
  sc.remisAngebot = false; sc.revanche = [false, false]; sc.denkt = false; sc.hinweis = "";
  sc.zuege = schZuege(sc.st); sc.laeuft = true; sc.startDaten = {karten, zeit, spieler, pid: sc.pid}; sc.zugListe = []; sc.getrennt = false;
  sc.staende = [sc.st]; sc.letzteListe = [null]; sc.ansicht = null; sc.zurueckGenommen = 0;
  clearInterval(sc.uhrTimer); if (zeit) sc.uhrTimer = setInterval(scUhrTick, 200);
  scBrettZeigen();
  scLiveSichern();
  scKiPruefen();
}

// ----- Uhr -----
const scZeitText = ms => { ms = Math.max(0, ms); const s = Math.ceil(ms / 1000); return ms < 10000 ? (ms / 1000).toFixed(1) : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const scRest = c => sc.uhr[c] - (sc.laeuft && sc.st.am === c && sc.verlauf.length >= 1 ? performance.now() - sc.seit : 0);
function scUhrTick() {
  if (!sc.laeuft || !sc.zeit) return;
  for (const c of [0, 1]) { const el = document.getElementById("scUhr" + c); if (el) { const r = scRest(c); el.textContent = scZeitText(r); el.classList.toggle("knapp", r < 30000); } }
  const am = sc.st.am;
  // Wer am Zug ist, verliert bei 0 – das entscheidet der eigene Rechner (bei Live: eigener Zug; der Gegner wartet 3 s länger)
  if (sc.getrennt) return;   // während die Verbindung weg ist, läuft niemand aus der Zeit
  if (sc.verlauf.length >= 1 && scRest(am) <= (sc.modus === "ki" || am === sc.ich ? 0 : -3000)) {
    const sieger = schNurKoenig(1 - am) ? -1 : 1 - am;
    sc.uhr[am] = 0;
    if (sc.modus !== "ki") sc.conn?.send({t: "zeit", wer: am});
    scBeenden({sieger, grund: sieger === -1 ? "zeitremis" : "zeit"});
  }
}
const schNurKoenig = c => sc.st.b.every(p => !p || p.c !== c || p.t === "K");

// ----- Brett -----
const scFeldName = s => SCH_LINIEN[sF(s)] + (sR(s) - SO + 1);
function scFigHTML(p, s, st = sc.st) {
  if (!p) return "";
  const d = p.k && schDef(p.k);
  const abz = [p.sch > 0 ? `<i class="sc-abz schild">🛡${p.sch > 1 ? p.sch : ""}</i>` : "", p.fr > st.ply ? `<i class="sc-abz frost">❄</i>` : "",
    p.fx.some((f, i) => (f[0] === "e" || SCH_AKTIV.includes(f[0])) && !(p.eu & (1 << i))) ? `<i class="sc-abz einmal">✦</i>` : "",
    p.rk ? `<i class="sc-abz rk">↺</i>` : "", p.ra ? `<i class="sc-abz rausch">🔥</i>` : "", p.stein > st.ply ? `<i class="sc-abz stein">🗿${Math.ceil((p.stein - st.ply) / 2)}</i>` : ""].join("");
  const unter = p.unter ? `<span class="sc-unter ${p.unter.c ? "s" : "w"}" title="darunter: ${SCH_FARBE[p.unter.c]}er ${SCH_FIG[p.unter.t].n}">${scFigur(p.unter.t, p.unter.c)}</span>` : "";
  if (d) return unter + scKarteFigHTML(p.t, p.c, d, abz);
  return `${unter}${scFigur(p.t, p.c)}${abz}`;
}
function scZieleVon(s) {
  return sc.zuege.filter(m => m.f === s && (sc.sonder >= 0 ? m.e === sc.sonder && SCH_SPEZ.includes(m.k) : !SCH_SPEZ.includes(m.k)));
}
const scIchAmZug = () => sc.laeuft && !sc.denkt && sc.st.am === sc.ich && !scRueckblick();
function scSpielerHTML(c, oben, st = sc.st) {
  const ich = c === sc.ich, aktiv = sc.laeuft && sc.st.am === c;
  const geschlagen = scGeschlagen(c, st);
  return `<div class="sc-spieler${aktiv ? " aktiv" : ""}${oben ? " oben" : ""}">${typeof pbHTML === "function" ? pbHTML(typeof pbPruefen === "function" ? pbPruefen(sc.bilder[c]) : null, 36, sc.namen[c]) : ""}
    <span class="sc-sname"><b>${esc(sc.namen[c])}${ich ? " (du)" : ""}</b><small>${SCH_FARBE[c]}${sc.denkt && aktiv ? " · denkt nach …" : ""}</small><span class="sc-geschlagen">${geschlagen}</span></span>
    ${sc.zeit ? `<span class="sc-uhr${aktiv ? " an" : ""}" id="scUhr${c}">${scZeitText(scRest(c))}</span>` : ""}</div>`;
}
function scGeschlagen(c, st = sc.st) {   // Figuren, die Farbe c geschlagen hat
  const zahl = {P: 8, N: 2, B: 2, R: 2, Q: 1}, da = {P: 0, N: 0, B: 0, R: 0, Q: 0};
  const zaehl = p => { if (!p) return; if (p.c !== c && p.t !== "K" && !p.gerufen) da[p.t] = (da[p.t] || 0) + 1; zaehl(p.unter); };
  for (const p of st.b) zaehl(p); for (const x of st.zr || []) zaehl(x.p);
  let out = ""; for (const t of ["Q", "R", "B", "N", "P"]) for (let i = da[t]; i < zahl[t]; i++) out += scFigur(t, 1 - c);
  return out;
}
// Brett einer beliebigen Stellung als HTML (laufende Partie, Rückblick, Analyse)
function scBrettHTML(st, {drehen = false, wahl = -1, ziele = [], letzte = null, markiert = null} = {}) {
  const zielSet = new Map(); for (const m of ziele) zielSet.set(m.t, m);
  const schachK = schImSchach(st) ? st.k[st.am] : -1;
  // sichtbarer Ausschnitt: das 8×8-Grundbrett plus angebaute Felder
  let f0 = SO, f1 = SE, r0 = SO, r1 = SE;
  st.b.feld.forEach((v, s) => { if (v) { f0 = Math.min(f0, sF(s)); f1 = Math.max(f1, sF(s)); r0 = Math.min(r0, sR(s)); r1 = Math.max(r1, sR(s)); } });
  const reihen = [], linien = [];
  for (let r = r1; r >= r0; r--) reihen.push(r); for (let f = f0; f <= f1; f++) linien.push(f);
  if (drehen) { reihen.reverse(); linien.reverse(); }
  const zr = new Map((st.zr || []).map(x => [x.s, x]));
  let felder = "";
  reihen.forEach((r, ri) => linien.forEach((f, fi) => {
    const s = sQ(f, r), p = st.b[s], v = st.b.feld[s], m = zielSet.get(s);
    const kante = fi === 0 ? `<span class="sc-koord z">${r - SO + 1}</span>` : "";
    const unten = ri === reihen.length - 1 ? `<span class="sc-koord b">${SCH_LINIEN[f]}</span>` : "";
    if (v === 0) { const kern = f >= SO && f <= SE && r >= SO && r <= SE; felder += `<span class="sc-feld ${kern ? "loch" : "nichts"}" aria-hidden="true">${kante}${unten}</span>`; return; }
    // Mauern an den Kanten (in Bildschirm-Richtung)
    const oben = s + (drehen ? -SN : SN), rechts = s + (drehen ? -1 : 1), untenF = s + (drehen ? SN : -SN), links = s + (drehen ? 1 : -1);
    const waende = st.b.wand ? [["w-o", oben], ["w-r", rechts], ["w-u", untenF], ["w-l", links]].filter(([, x]) => st.b.wand.has(schKante(s, x))).map(([k]) => k).join(" ") : "";
    const kl = ["sc-feld", (r + f) % 2 ? "dunkel" : "hell", v === 2 ? "feuer" : "", waende, s === wahl ? "wahl" : "", letzte && (letzte.f === s || letzte.t === s) ? "letzt" : "", s === schachK ? "schach" : "",
      f < SO || f > SE || r < SO || r > SE ? "anbau" : "", markiert?.get(s) || "", m ? "ziel" + (m.x || m.k === "ab" ? " schlag" : "") + (m.e >= 0 ? " sonder" : "") + (m.k === "ho" ? " schweben" : "") : ""].filter(Boolean).join(" ");
    const reise = zr.get(s), mauer = (st.mauern || []).find(w => w.t === s);
    const extra = (reise ? `<i class="sc-abz reise" title="Zeitreisende Figur kommt hier zurück">⏳${Math.max(1, Math.ceil((reise.bis - st.ply) / 2))}</i>` : "")
      + (mauer ? `<i class="sc-abz mauerzeit" title="Die Mauer hinter diesem Feld steht noch so viele Runden">🧱${Math.max(1, Math.ceil((mauer.bis - st.ply) / 2))}</i>` : "");
    felder += `<button type="button" class="${kl}" data-s="${s}" aria-label="${scFeldName(s)}${v === 2 ? ", brennt" : ""}${waende ? ", Mauer am Rand" : ""}${p ? ", " + SCH_FARBE[p.c] + "er " + SCH_FIG[p.t].n + (p.k ? " (" + esc(schDef(p.k)?.titel || "") + ")" : "") + (p.unter ? ", schwebt über " + SCH_FIG[p.unter.t].n : "") : ""}${m ? ", Ziel" : ""}">${scFigHTML(p, s, st)}${extra}${kante}${unten}</button>`;
  }));
  return {felder, brettStil: `--sp:${linien.length};--zr:${reihen.length}`, schachK};
}
// ----- Flüssige Züge: Figuren gleiten vom alten aufs neue Feld, geschlagene blenden aus (Web Animations) -----
const SC_ANIM_MS = 230;
const scWenigBewegung = () => matchMedia?.("(prefers-reduced-motion: reduce)").matches;
function scAnimieren(alt, neu, ohne = -1) {
  if (!alt || !neu || alt === neu || scWenigBewegung()) return;
  const brett = document.getElementById("scBrett"); if (!brett) return;
  const gleich = (a, b) => !!a && !!b && a.t === b.t && a.c === b.c && a.k === b.k;
  const ziele = [], quellen = [];
  for (let s = 0; s < neu.b.length; s++) if (neu.b[s] && !gleich(alt.b[s], neu.b[s])) ziele.push(s);
  for (let s = 0; s < alt.b.length; s++) if (alt.b[s] && !gleich(neu.b[s], alt.b[s])) quellen.push(s);
  if (ziele.length + quellen.length > 24) return;   // ganze Brettwechsel (z. B. Sprung an den Anfang) nicht animieren
  const benutzt = new Set(), feld = s => brett.querySelector(`[data-s="${s}"]`);
  const figur = el => el?.querySelector(":scope > .sc-karte, :scope > .sc-fig");
  for (const z of ziele) {
    const p = neu.b[z];
    let q = quellen.find(x => !benutzt.has(x) && gleich(alt.b[x], p));
    q ??= quellen.find(x => !benutzt.has(x) && alt.b[x].c === p.c && alt.b[x].k === p.k);   // Umwandlung o. Ä.: gleiche Figur, neue Art
    const el = feld(z), fig = figur(el);
    if (!fig) continue;
    if (q == null) {   // taucht neu auf (beschworen, zurückgespult …)
      fig.animate([{opacity: 0, transform: "scale(.6)"}, {opacity: 1, transform: "scale(1)"}], {duration: SC_ANIM_MS + 60, easing: "cubic-bezier(.2,.8,.2,1)"});
      continue;
    }
    benutzt.add(q);
    if (z === ohne) continue;   // per Drag & Drop gezogen: liegt schon dort
    const von = feld(q); if (!von) continue;
    const a = von.getBoundingClientRect(), b = el.getBoundingClientRect();
    el.classList.add("fliegt");
    fig.animate([{transform: `translate(${a.left - b.left}px,${a.top - b.top}px)`}, {transform: "translate(0,0)"}], {duration: SC_ANIM_MS, easing: "cubic-bezier(.25,.8,.25,1)"})
      .finished.then(() => el.classList.remove("fliegt"), () => el.classList.remove("fliegt"));
  }
  for (const q of quellen) {   // geschlagen oder verschwunden: kurz ausblenden
    if (benutzt.has(q)) continue;
    const el = feld(q); if (!el) continue;
    const geist = document.createElement("span"); geist.className = "sc-weg"; geist.innerHTML = scFigHTML(alt.b[q], q, alt);
    el.appendChild(geist);
    geist.animate([{opacity: 1, transform: "scale(1)"}, {opacity: 0, transform: "scale(.55) rotate(-8deg)"}], {duration: SC_ANIM_MS + 40, easing: "ease-in", fill: "forwards"})
      .finished.then(() => geist.remove(), () => geist.remove());
  }
}
// Rückblick: frühere Stellung der laufenden Partie ansehen (sc.ansicht = Anzahl Halbzüge, null = live)
const scRueckblick = () => sc.ansicht != null && sc.ansicht < sc.staende.length - 1;
function scBrettZeigen() {
  sc.bildschirm = "spiel";
  const rueck = scRueckblick(), st = rueck ? sc.staende[sc.ansicht] : sc.st, wahl = rueck ? -1 : sc.wahl;
  const ziele = wahl >= 0 && scIchAmZug() ? scZieleVon(wahl) : [];
  const {felder, brettStil, schachK} = scBrettHTML(st, {drehen: sc.ich === 1, wahl, ziele, letzte: rueck ? sc.letzteListe[sc.ansicht] : sc.letzte});
  const oben = 1 - sc.ich, unten = sc.ich;
  const status = rueck ? `⏪ Rückblick: Stellung nach Zug ${scZugNr(sc.ansicht)}. <button type="button" class="sc-live-knopf" data-nav="ende">Zurück zur Partie ⏭</button>`
    : sc.ende ? "" : sc.getrennt ? sc.trennText : sc.hinweis || (sc.st.am === sc.ich ? (schachK >= 0 ? "<b>Schach!</b> Du bist am Zug." : "Du bist am Zug.") : `${esc(sc.namen[sc.st.am])} ist am Zug …`);
  scEl.inhalt.innerHTML = `<div class="sc-spiel">
    <div class="sc-links">${scSpielerHTML(oben, true, st)}
      <div class="sc-rahmen bs-${schBrettAktiv()}${rueck ? " rueckblick" : ""}"><div class="sc-brett${scIchAmZug() ? ` dran ich-${sc.ich ? "s" : "w"}` : ""}" id="scBrett" style="${brettStil}">${felder}</div>${sc.umw && !rueck ? scUmwHTML() : ""}</div>
      ${scSpielerHTML(unten, false, st)}${scNavHTML()}</div>
    <aside class="sc-seite">
      <div class="sc-status" aria-live="polite">${status}</div>
      ${sc.remisAngebot && !sc.ende ? `<div class="dl-meldung">${esc(sc.namen[1 - sc.ich])} bietet Remis an.<div class="dl-knoepfe"><button type="button" class="dl-knopf" id="scRemisJa">Annehmen</button><button type="button" class="dl-knopf grau" id="scRemisNein">Ablehnen</button></div></div>` : ""}
      <div class="sc-info" id="scInfo">${scInfoHTML()}</div>
      <div class="sc-verlauf" id="scVerlauf">${scVerlaufHTML()}</div>
      <div class="dl-knoepfe">${!sc.ende ? `${sc.modus !== "ki" ? `<button type="button" class="dl-knopf grau" id="scRemis">Remis anbieten</button>` : ""}<button type="button" class="dl-knopf rot" id="scAufgeben">Aufgeben</button>` : ""}</div>
    </aside>
    ${sc.ende ? scEndeHTML() : ""}</div>`;
  const brett = document.getElementById("scBrett");
  brett.addEventListener("click", e => {
    if (Date.now() - scZiehen.ende < 350) return;
    if (scRueckblick()) { sc.ansicht = null; scBrettZeigen(); return; }   // Klick aufs Brett im Rückblick: zurück zur Partie
    const b = e.target.closest("[data-s]"); if (b) scKlick(+b.dataset.s);
  });
  scEl.inhalt.querySelectorAll("[data-nav]").forEach(b => b.addEventListener("click", () => scNav(b.dataset.nav)));
  scEl.inhalt.querySelectorAll("#scVerlauf [data-ply]").forEach(b => b.addEventListener("click", () => scNav("ply:" + b.dataset.ply)));
  document.getElementById("scZuruecknehmen")?.addEventListener("click", scZuruecknehmen);
  brett.addEventListener("pointerdown", scZiehenStart);
  if (scZiehen.s >= 0 && scZiehen.aktiv) brett.querySelector(`[data-s="${scZiehen.s}"]`)?.classList.add("gezogen");
  scEl.inhalt.querySelectorAll("[data-sonder]").forEach(b => b.addEventListener("click", () => scSonder(+b.dataset.sonder)));
  scEl.inhalt.querySelectorAll("[data-umw]").forEach(b => b.addEventListener("click", () => { const m = sc.umw.find(x => x.u === b.dataset.umw); sc.umw = null; if (m) scMeinZug(m); }));
  document.getElementById("scAufgeben")?.addEventListener("click", () => { if (confirm("Wirklich aufgeben?")) scAufgeben(); });
  document.getElementById("scRemis")?.addEventListener("click", e => { sc.conn?.send({t: "remis?"}); e.target.disabled = true; e.target.textContent = "Remis angeboten"; });
  document.getElementById("scRemisJa")?.addEventListener("click", () => { sc.conn?.send({t: "remis-ja"}); sc.remisAngebot = false; scBeenden({sieger: -1, grund: "einigung"}); });
  document.getElementById("scRemisNein")?.addEventListener("click", () => { sc.conn?.send({t: "remis-nein"}); sc.remisAngebot = false; scBrettZeigen(); });
  document.getElementById("scAbbrechen")?.addEventListener("click", () => { if (!confirm("Partie wirklich abbrechen? Sie zählt dann nicht.")) return; sc.conn?.send({t: "abbruch"}); sc.laeuft = false; clearInterval(sc.uhrTimer); lsSet("schachLive", null); scTrennen(); scStartZeigen(); });
  if (sc.ende) scEndeBinden();
  const v = document.getElementById("scVerlauf");
  if (v) { const an = v.querySelector(".an"); if (rueck && an) an.scrollIntoView({block: "nearest"}); else if (!rueck) v.scrollTop = v.scrollHeight; }
}
function scUmwHTML() {
  return `<div class="sc-umw" role="dialog" aria-label="Umwandlung"><p>Umwandeln in:</p><div>${"QRBN".split("").map(u => `<button type="button" data-umw="${u}" aria-label="${SCH_FIG[u].n}">${scFigur(u, sc.ich)}</button>`).join("")}</div></div>`;
}
function scInfoHTML() {
  const s = sc.wahl, p = s >= 0 ? sc.st.b[s] : null;
  if (!p) return `<p class="dl-klein">${sc.karten ? "Tipp auf eine Figur, um ihre Fähigkeiten zu sehen." : "Tipp auf eine Figur und dann auf ein Zielfeld."}</p>`;
  const d = p.k && schDef(p.k), eigene = p.c === sc.ich;
  let html = `<div class="sc-info-kopf">${d ? scKarteFigHTML(p.t, p.c, d) : scFigur(p.t, p.c, "gross")}<span><b>${SCH_FARBE[p.c]}er ${SCH_FIG[p.t].n}</b>${d ? `<small class="r-${d.r}">${esc(d.titel)} · ${R[d.r].n}</small>` : ""}</span></div>`;
  if (d) {
    html += `<p class="sc-fx-name">✦ ${esc(d.name)}</p><ul class="sc-fx">${p.fx.map((f, i) => {
      const weg = ((f[0] === "e" || SCH_AKTIV.includes(f[0])) && (p.eu & (1 << i))) || (f[0] === "rk" && !p.rk) || (SCH_BAUERNMUSTER.has(f[1]) && f[0] === "z" && p.t !== "P");
      return `<li class="${weg ? "weg" : ""}">${esc(schFxText(f))}${weg ? " <small>(verbraucht)</small>" : ""}${f[0] === "schild" ? ` <small>(noch ${p.sch})</small>` : ""}${f[0] === "rausch" && p.ra ? " <small>(aktiv!)</small>" : ""}</li>`; }).join("")}</ul>`;
    if (eigene && scIchAmZug()) {
      const knoepfe = p.fx.map((f, i) => SCH_SONDER[f[0]] && sc.zuege.some(m => m.f === s && m.e === i && SCH_SPEZ.includes(m.k))
        ? `<button type="button" class="dl-knopf${sc.sonder === i ? " gelb" : ""}" data-sonder="${i}">${sc.sonder === i ? "✕ Abbrechen" : (SCH_KNOPF_ICON[f[0]] || "✦ ") + SCH_SONDER[f[0]]}</button>` : "").join("");
      if (knoepfe) html += `<div class="dl-knoepfe">${knoepfe}</div>${sc.sonder >= 0 ? `<p class="dl-klein">Wähle das Zielfeld (✦).</p>` : ""}`;
    }
  }
  if (p.stein > sc.st.ply) html += `<p class="dl-klein">🗿 Versteinert – kann nicht ziehen und nicht geschlagen werden.</p>`;
  else if (p.fr > sc.st.ply) html += `<p class="dl-klein">❄ Gelähmt – kann gerade nicht ziehen.</p>`;
  if (p.unter) html += `<p class="dl-klein">🫧 Schwebt über ${p.unter.c === p.c ? "einem eigenen" : "einem gegnerischen"} ${SCH_FIG[p.unter.t].n} – wer sie schlägt, schlägt beide.</p>`;
  if (sc.st.zug2 === sc.st.am && sc.st.am === sc.ich) html += `<p class="dl-klein">⏸ Zeit angehalten – du ziehst zweimal.</p>`;
  return html;
}
function scVerlaufHTML() {
  if (!sc.verlauf.length) return '<p class="dl-klein">Noch keine Züge.</p>';
  const an = scRueckblick() ? sc.ansicht : -1;
  const zug = i => sc.verlauf[i] == null ? "<span></span>" : `<button type="button" class="sc-vzug${an === i + 1 ? " an" : ""}" data-ply="${i + 1}" title="Stellung nach diesem Zug ansehen">${sc.verlauf[i]}</button>`;
  let out = "<ol>";
  for (let i = 0; i < sc.verlauf.length; i += 2) out += `<li>${zug(i)}${zug(i + 1)}</li>`;
  return out + "</ol>";
}
const scZugNr = ply => `${Math.ceil(ply / 2)}${ply % 2 ? "" : " (Schwarz)"}`;
// ⏮ ◀ ▶ ⏭ unter dem Brett – und gegen die KI: Zug zurücknehmen
function scNavHTML() {
  const n = sc.staende.length - 1, i = scRueckblick() ? sc.ansicht : n;
  const zurueck = sc.modus === "ki" && sc.laeuft && !sc.ende;
  return `<div class="sc-nav" role="group" aria-label="Züge durchblättern">
    <button type="button" data-nav="anfang" ${i <= 0 ? "disabled" : ""} aria-label="Zum Anfang" title="Zum Anfang">⏮</button>
    <button type="button" data-nav="-1" ${i <= 0 ? "disabled" : ""} aria-label="Einen Zug zurück" title="Einen Zug zurück (←)">◀</button>
    <span class="sc-nav-pos">${i ? `Zug ${Math.ceil(i / 2)}` : "Start"}<small>${i}/${n}</small></span>
    <button type="button" data-nav="1" ${i >= n ? "disabled" : ""} aria-label="Einen Zug vor" title="Einen Zug vor (→)">▶</button>
    <button type="button" data-nav="ende" ${i >= n ? "disabled" : ""} aria-label="Zur aktuellen Stellung" title="Zur aktuellen Stellung">⏭</button>
    ${zurueck ? `<button type="button" class="sc-nav-undo" id="scZuruecknehmen" ${sc.denkt || !scKannZuruecknehmen() ? "disabled" : ""} title="Deinen letzten Zug zurücknehmen">↶ Zurücknehmen</button>` : ""}</div>`;
}
function scNav(was) {
  const n = sc.staende.length - 1, jetzt = scRueckblick() ? sc.ansicht : n;
  let ziel = was === "anfang" ? 0 : was === "ende" ? n : was.startsWith("ply:") ? +was.slice(4) : jetzt + (+was);
  ziel = Math.max(0, Math.min(n, ziel || 0));
  sc.ansicht = ziel >= n ? null : ziel; sc.wahl = -1; sc.sonder = -1;
  scBrettZeigen();
  scAnimieren(sc.staende[jetzt], sc.staende[ziel]);
}
// Gegen die KI: zurück bis zu deinem letzten Zug (meist 2 Halbzüge: deiner und die Antwort der KI)
function scZuruecknehmenZiel() {
  let k = sc.staende.length - 2;
  while (k > 0 && sc.staende[k].am !== sc.ich) k--;
  return k >= 0 && sc.staende[k]?.am === sc.ich ? k : -1;
}
const scKannZuruecknehmen = () => sc.staende.length > 1 && scZuruecknehmenZiel() >= 0;
function scZuruecknehmen() {
  if (sc.modus !== "ki" || !sc.laeuft || sc.denkt || sc.ende) return;
  const k = scZuruecknehmenZiel(); if (k < 0) return;
  sc.zurueckVon = sc.st;
  sc.staende.length = k + 1; sc.letzteListe.length = k + 1; sc.verlauf.length = k; sc.zugListe.length = k;
  sc.st = sc.staende[k]; sc.zuege = schZuege(sc.st); sc.letzte = sc.letzteListe[k];
  sc.wahl = -1; sc.sonder = -1; sc.umw = null; sc.ansicht = null; sc.zurueckGenommen = (sc.zurueckGenommen || 0) + 1;
  sc.wieder = new Map(); for (const x of sc.staende) { const key = schSchluessel(x); sc.wieder.set(key, (sc.wieder.get(key) || 0) + 1); }
  sc.seit = performance.now();
  sc.hinweis = "↶ Zug zurückgenommen – du bist wieder dran.";
  scBrettZeigen();
  scAnimieren(sc.zurueckVon, sc.st); sc.zurueckVon = null;
}

// ----- Bedienung -----
function scKlick(s, vonZiehen = false) {
  if (sc.ende || sc.umw) return;
  const p = sc.st.b[s];
  // „Nur Ziehen“: Klicks wählen nur aus – gezogen wird mit Drag & Drop (Sonderfähigkeiten mit ✦-Ziel gehen weiter per Klick)
  const nurZiehen = !vonZiehen && sc.sonder < 0 && schSpeicher().nurZiehen;
  if (nurZiehen && scIchAmZug() && sc.wahl >= 0 && scZieleVon(sc.wahl).some(m => m.t === s)) {
    sc.hinweis = "✋ <b>Nur Ziehen</b> ist an: Zieh die Figur mit gedrückter Maus oder dem Finger aufs Zielfeld."; scBrettZeigen(); return;
  }
  if (scIchAmZug() && sc.wahl >= 0 && !nurZiehen) {
    let passend = scZieleVon(sc.wahl).filter(m => m.t === s);
    // Rochade auch per Klick auf den eigenen Turm; und sie geht vor anderen Königszügen aufs selbe Feld
    if (!passend.length && p && p.c === sc.ich && p.t === "R" && sc.st.b[sc.wahl]?.t === "K") passend = scZieleVon(sc.wahl).filter(m => m.k === "ro" && (sF(s) === SE ? sF(m.t) === SE - 1 : sF(m.t) === SO + 2) && sR(s) === sR(m.t));
    if (passend.some(m => m.k === "ro")) passend = passend.filter(m => m.k === "ro");
    if (passend.length) {
      if (passend.length > 1 && passend[0].u) { sc.umw = passend; scBrettZeigen(); return; }
      if (passend[0].k === "bo" && !confirm("Wirklich explodieren lassen?")) return;
      scMeinZug(passend[0]); return;
    }
  }
  sc.sonder = -1;
  sc.wahl = p && s !== sc.wahl ? s : -1;
  scBrettZeigen();
}
// ----- Ziehen mit Maus oder Finger (Drag & Drop) -----
const scZiehen = {s: -1, x: 0, y: 0, aktiv: false, geist: null, id: null, ende: 0, ueber: null};
function scZiehenStart(e) {
  if (e.button !== 0 || sc.ende || sc.umw) return;
  const b = e.target.closest("[data-s]"); if (!b) return;
  const s = +b.dataset.s, p = sc.st.b[s];
  if (!scIchAmZug() || !p || p.c !== sc.ich) return;
  Object.assign(scZiehen, {s, x: e.clientX, y: e.clientY, aktiv: false, id: e.pointerId});
}
function scZiehenEnde(abbruch) {
  scZiehen.geist?.remove(); scZiehen.geist = null;
  scZiehen.ueber?.classList.remove("drueber"); scZiehen.ueber = null;
  const war = scZiehen.aktiv; scZiehen.aktiv = false; scZiehen.s = -1;
  if (war) { scZiehen.ende = Date.now(); if (abbruch) scBrettZeigen(); }
}
document.addEventListener("pointermove", e => {
  if (scZiehen.s < 0 || e.pointerId !== scZiehen.id) return;
  if (!scZiehen.aktiv) {
    if (Math.hypot(e.clientX - scZiehen.x, e.clientY - scZiehen.y) < 6) return;
    // Ziehen beginnt: Figur auswählen (zeigt die Zielfelder) und als „Geist“ an den Zeiger hängen
    const feld = document.querySelector(`#scBrett [data-s="${scZiehen.s}"]`); if (!feld) { scZiehen.s = -1; return; }
    const gr = feld.getBoundingClientRect().width;
    scZiehen.aktiv = true;
    if (sc.wahl !== scZiehen.s || sc.sonder >= 0) { sc.wahl = scZiehen.s; sc.sonder = -1; scBrettZeigen(); }
    const neu = document.querySelector(`#scBrett [data-s="${scZiehen.s}"]`);
    const geist = document.createElement("div");
    geist.className = "sc-geist " + (document.querySelector(".sc-rahmen")?.className.match(/bs-\S+/)?.[0] || "");
    geist.style.cssText = `width:${gr}px;height:${gr}px;--sc-feld:${gr}px;font-size:${gr * .78}px`;
    geist.innerHTML = [...neu.childNodes].filter(n => !n.classList?.contains("sc-koord")).map(n => n.outerHTML || "").join("");
    document.body.appendChild(geist); scZiehen.geist = geist;
    neu.classList.add("gezogen");
  }
  scZiehen.geist.style.transform = `translate(${e.clientX - scZiehen.geist.offsetWidth / 2}px,${e.clientY - scZiehen.geist.offsetHeight / 2}px)`;
  const unter = document.elementFromPoint(e.clientX, e.clientY)?.closest("#scBrett [data-s]") || null;
  if (unter !== scZiehen.ueber) { scZiehen.ueber?.classList.remove("drueber"); unter?.classList.add("drueber"); scZiehen.ueber = unter; }
});
document.addEventListener("pointerup", e => {
  if (scZiehen.s < 0 || e.pointerId !== scZiehen.id) return;
  if (!scZiehen.aktiv) { scZiehen.s = -1; return; }   // nur geklickt -> normaler Klick
  const von = scZiehen.s, ziel = scZiehen.ueber ? +scZiehen.ueber.dataset.s : -1;
  scZiehenEnde(false);
  const p = ziel >= 0 ? sc.st.b[ziel] : null;
  const legal = ziel >= 0 && ziel !== von && (scZieleVon(von).some(m => m.t === ziel) || (p && p.c === sc.ich && p.t === "R" && sc.st.b[von]?.t === "K" && scZieleVon(von).some(m => m.k === "ro")));
  if (legal) { sc.zugGezogen = true; scKlick(ziel, true); } else scBrettZeigen();   // ungültig: Figur springt zurück, bleibt ausgewählt
});
document.addEventListener("pointercancel", () => { if (scZiehen.s >= 0) scZiehenEnde(true); });

function scSonder(i) {
  if (!scIchAmZug() || sc.wahl < 0) return;
  if (sc.sonder === i) { sc.sonder = -1; scBrettZeigen(); return; }
  const p = sc.st.b[sc.wahl];
  const selbst = sc.zuege.find(x => x.f === sc.wahl && x.e === i && SCH_SELBST.includes(x.k));   // ohne Zielfeld: sofort
  if (selbst) {
    if (selbst.k === "bo" && !confirm("Wirklich explodieren lassen? Die Figur verschwindet dabei.")) return;
    scMeinZug(selbst); return;
  }
  sc.sonder = i; scBrettZeigen();
}
function scMeinZug(m) {
  if (!scIchAmZug()) return;
  const uhrVorher = sc.uhr.slice();
  scZugMachen(m);
  if (sc.modus !== "ki") sc.conn?.send({t: "zug", m: {f: m.f, t: m.t, k: m.k, u: m.u || "", e: m.e}, uhr: sc.uhr, n: sc.verlauf.length, vorher: uhrVorher});
  scKiPruefen();
}
// Zug anwenden (für beide Seiten)
function scZugMachen(m, still) {
  const st = sc.st, am = st.am, p = st.b[m.f];
  if (sc.zeit && sc.verlauf.length >= 1) sc.uhr[am] -= performance.now() - sc.seit;
  sc.seit = performance.now();
  const n = schAusfuehren(st, m);
  sc.st = n; sc.letzte = {f: m.f, t: m.t}; sc.wahl = -1; sc.sonder = -1; sc.remisAngebot = false;
  sc.staende.push(n); sc.letzteListe.push(sc.letzte); sc.ansicht = null;   // neuer Zug: Rückblick endet
  sc.zuege = schZuege(n);
  const ende = schStatus(n, sc.zuege);
  sc.verlauf.push(scNotation(st, m, p, n, ende));
  sc.zugListe.push({f: m.f, t: m.t, k: m.k, u: m.u || "", e: m.e});
  sc.hinweis = scEreignisText(n.ev, am);
  const key = schSchluessel(n), anz = (sc.wieder.get(key) || 0) + 1; sc.wieder.set(key, anz);
  if (!still) scTon(m.x ? "schlag" : "zug");
  sc.mattFigur = {t: p?.t, c: am};
  if (ende) scBeenden(ende);
  else if (anz >= 3) scBeenden({sieger: -1, grund: "wiederholung"});
  else scBrettZeigen();
  if (!still) scAnimieren(st, n, sc.zugGezogen ? m.t : -1);
  sc.zugGezogen = false;
  scLiveSichern();
}
function scNotation(st, m, p, n, ende) {
  const name = SCH_NAME_DE[p.t], fx = p.k ? schDef(p.k) : null;
  let t;
  if (m.k === "ro") t = sF(m.t) === SE - 1 ? "0-0" : "0-0-0";
  else if (m.k === "ta") t = `✦ ${name}${scFeldName(m.f)}⇄${scFeldName(m.t)}`;
  else if (m.k === "te") t = `✦ ${name}${scFeldName(m.f)}→${scFeldName(m.t)}`;
  else if (m.k === "be") t = `✦ ${name}${scFeldName(m.f)} bekehrt ${scFeldName(m.t)}`;
  else if (m.k === "bo") t = `💥 ${name}${scFeldName(m.f)}`;
  else if (m.k === "op") t = `✚ ${name}${scFeldName(m.f)} Notoperation`;
  else if (m.k === "li") t = `♪ ${name}${scFeldName(m.f)} singt`;
  else if (m.k === "kr") t = `👑 ${scFeldName(m.f)}=D`;
  else if (m.k === "ab") t = `${name}${scFeldName(m.f)}×${scFeldName(m.t)} 🛡`;
  else if (m.k === "ru") t = `🪄 ${name}${scFeldName(m.f)} ruft ${SCH_NAME_DE[n.b[m.t]?.t] || "B"}${scFeldName(m.t)}`;
  else if (m.k === "zp") t = `⏸ ${name}${scFeldName(m.f)} Zeitstopp`;
  else if (m.k === "zr") t = `⏳ ${name}${scFeldName(m.f)} reist in die Zukunft`;
  else if (m.k === "rs") t = `⏪ ${name}${scFeldName(m.f)}→${scFeldName(m.t)}`;
  else if (m.k === "ma") t = `🧱 Mauer hinter ${scFeldName(m.t)}`;
  else if (m.k === "lo") t = `🕳 ${scFeldName(m.t)} gelöscht`;
  else if (m.k === "an") t = `➕ Brett erweitert`;
  else if (m.k === "dw") t = `💨 ${name}${scFeldName(m.f)} Druckwelle`;
  else if (m.k === "sw") t = `👻 ${name}${scFeldName(m.f)}⇄${scFeldName(m.t)}`;
  else if (m.k === "ve") t = `🗿 ${scFeldName(m.t)} versteinert`;
  else if (m.k === "fs") t = `🎯 ${name}${scFeldName(m.f)}→×${scFeldName(m.t)}`;
  else if (m.k === "ho") t = `🫧 ${name}${scFeldName(m.f)}↑${scFeldName(m.t)}`;
  else t = `${name}${scFeldName(m.f)}${m.x ? "×" : "–"}${scFeldName(m.t)}${m.k === "ep" ? " e.p." : ""}${m.u ? "=" + SCH_NAME_DE[m.u] : ""}${m.e >= 0 && !m.k.startsWith("t") ? " ✦" : ""}`;
  if (ende?.grund === "matt") t += "#"; else if (schImSchach(n)) t += "+";
  return `<span title="${esc(fx ? fx.titel : "")}">${esc(t)}</span>`;
}
function scEreignisText(ev, wer) {
  const name = id => esc(schDef(id)?.titel || "Figur");
  const out = [];
  for (const e of ev || []) switch (e.a) {
    case "ab": out.push(`🛡 Der Schild von ${name(e.k)} hält – der Angriff prallt ab!`); break;
    case "rk": out.push(`↺ ${name(e.k)} kehrt auf ihr Startfeld zurück!`); break;
    case "rache": out.push(`⚔ Rache! ${name(e.k)} nimmt den Angreifer mit.`); break;
    case "frost": out.push(`❄ ${name(e.k)} lähmt den Angreifer für 2 Züge.`); break;
    case "rausch": out.push(`🔥 ${name(e.k)} ist im Rausch und bekommt neue Kräfte!`); break;
    case "be": out.push(`✦ ${name(e.k)} bekehrt eine gegnerische Figur!`); break;
    case "bo": out.push(`💥 ${name(e.k)} explodiert${e.anz ? ` und nimmt ${e.anz} ${e.anz > 1 ? "Figuren" : "Figur"} mit` : ""}!`); break;
    case "te": out.push(`✦ ${name(e.k)} teleportiert sich.`); break;
    case "op": out.push(`✚ ${name(e.k)} verteilt Schilde an ihre Nachbarn.`); break;
    case "li": out.push(`♪ ${name(e.k)} singt – ${e.anz} ${e.anz === 1 ? "Figur erstarrt" : "Figuren erstarren"}!`); break;
    case "kr": out.push(`👑 ${name(e.k)} krönt sich zur Dame!`); break;
    case "entern": out.push(`🏴‍☠️ ${name(e.k)} entert die Fähigkeiten von ${name(e.opfer)}!`); break;
    case "fluch": out.push(`🩸 Blutfluch! Der Angreifer verliert alle Fähigkeiten.`); break;
    case "walze": out.push(`💨 Bauchklatscher – ${e.anz} ${e.anz === 1 ? "Bauer fliegt" : "Bauern fliegen"} weg!`); break;
    case "ta": out.push(`✦ ${name(e.k)} tauscht den Platz.`); break;
    case "ru": out.push(`🪄 ${name(e.k)} beschwört einen ${SCH_FIG[e.t]?.n || "Bauern"}!`); break;
    case "zp": out.push(`⏸ ${name(e.k)} hält die Zeit an – jetzt zwei Züge hintereinander!`); break;
    case "zr": out.push(`⏳ ${name(e.k)} verschwindet in die Zukunft …`); break;
    case "zrda": out.push(`⏳ ${name(e.k)} ist zurück aus der Zukunft${e.opfer ? " und schlägt die Figur auf ihrem Feld" : ""}!`); break;
    case "zrweg": out.push(`⏳ ${name(e.k)} findet keinen Platz und bleibt in der Zukunft verschollen.`); break;
    case "rs": out.push(`⏪ ${name(e.k)} spult zurück.`); break;
    case "ma": out.push(`🧱 ${name(e.k)} baut eine Mauer zwischen den Feldern – sie steht 3 Runden.`); break;
    case "lo": out.push(`🕳 ${name(e.k)} löscht ein Feld vom Brett!`); break;
    case "an": out.push(`➕ ${name(e.k)} baut ${e.anz === 9 ? "ein 3 × 3-Feld" : e.anz + " neue Felder"} an das Brett an!`); break;
    case "dw": out.push(`💨 Druckwelle von ${name(e.k)}${e.anz ? ` – ${e.anz} ${e.anz === 1 ? "Figur fliegt" : "Figuren fliegen"} weg` : ""}!`); break;
    case "sw": out.push(`👻 ${name(e.k)} tauscht die Seele mit einer gegnerischen Figur!`); break;
    case "ve": out.push(`🗿 ${name(e.k)} versteinert eine Figur für 3 Runden!`); break;
    case "ho": out.push(`🫧 ${name(e.k)} schwebt über einer Figur und blockiert sie.`); break;
    case "wild": out.push(`🃏 ${name(e.k)} verwandelt sich in ${e.t === "Q" ? "eine Dame! (2 % Glück!)" : SCH_FIG[e.t].n === "Bauer" ? "einen Bauern" : "einen " + SCH_FIG[e.t].n}.`); break;
    case "erbe": out.push(`🕯 Das Erbe von ${name(e.k)} geht an einen Bauern über!`); break;
    case "aufstieg": out.push(`⬆ ${name(e.k)} steigt auf zum ${SCH_FIG[e.t].n}!`); break;
    case "x": if (e.schuss) out.push(`🎯 Treffer aus der Ferne!`); else if (e.unter) out.push(`💥 Die schwebende Figur wird geschlagen – und die darunter gleich mit!`); break;
  }
  return out.join("<br>");
}
let scAudio = null;
function scTon(art) {
  try {
    const v = lsGet("lautstaerke", 0.5); if (!v) return;
    scAudio ??= new (window.AudioContext || window.webkitAudioContext)();
    const ctx = scAudio, t = ctx.currentTime;
    // kurzer, gefilterter Rausch-Impuls klingt wie eine Holzfigur aufs Brett
    const len = Math.floor(ctx.sampleRate * .07), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 5;
    const quelle = ctx.createBufferSource(); quelle.buffer = buf;
    const filter = ctx.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = art === "schlag" ? 1100 : 1800; filter.Q.value = 1.4;
    const gn = ctx.createGain(); gn.gain.value = (art === "schlag" ? .9 : .6) * v;
    quelle.connect(filter).connect(gn).connect(ctx.destination); quelle.start(t);
    // dumpfer Anteil (beim Schlagen kräftiger)
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(art === "schlag" ? 170 : 240, t); o.frequency.exponentialRampToValueAtTime(70, t + .1);
    og.gain.setValueAtTime((art === "schlag" ? .28 : .12) * v, t); og.gain.exponentialRampToValueAtTime(.0001, t + .12);
    o.connect(og).connect(ctx.destination); o.start(t); o.stop(t + .13);
  } catch {}
}

// ----- Computer -----
function scKiPruefen() {
  if (sc.modus !== "ki" || !sc.laeuft || sc.st.am === sc.ich) return;
  sc.denkt = true;
  // nicht neu zeichnen (das würde die Zug-Animation abbrechen) – nur den Hinweis in der Spielerleiste ergänzen
  const klein = scEl.inhalt.querySelector(".sc-spieler.aktiv .sc-sname small");
  if (klein && !klein.textContent.includes("denkt")) klein.textContent += " · denkt nach …";
  scEl.inhalt.querySelector("#scZuruecknehmen")?.setAttribute("disabled", "");
  setTimeout(() => {
    if (!sc.laeuft || sc.modus !== "ki") return;
    const rest = sc.zeit ? scRest(sc.st.am) : 600000;
    const zeit = Math.max(150, Math.min(1500, rest / 35));
    const start = performance.now(), m = schKiZug(sc.st, sc.gegner.stufe, zeit);
    const warte = Math.max(0, 350 - (performance.now() - start));
    setTimeout(() => { sc.denkt = false; if (sc.laeuft && m) { scZugMachen(m); scKiPruefen(); } }, warte);
  }, SC_ANIM_MS + 40);   // erst rechnen, wenn dein Zug fertig geglitten ist
}

// ----- Ende -----
function scBeenden(ende) {
  if (sc.ende) return;
  sc.ende = ende; sc.laeuft = false; sc.denkt = false; clearInterval(sc.uhrTimer); clearInterval(sc.neuTimer); sc.getrennt = false;
  if (sc.modus === "host" || sc.modus === "gast") lsSet("schachLive", null);
  const sp = schSpeicher(), heute = new Date().toLocaleDateString("de-DE");
  if (sp.heute.tag !== heute) sp.heute = {tag: heute, belohnt: 0};
  const sieg = ende.sieger === sc.ich, remis = ende.sieger === -1;
  if ((sc.modus === "host" || sc.modus === "gast") && sc.pid && typeof kontoErgebnis === "function") kontoErgebnis("schach", sc.pid, sc.konten?.[1 - sc.ich], remis ? 0.5 : sieg ? 1 : 0);
  let lohn = 0;
  if (sieg) { sp.siege++; if (sc.modus !== "ki" && sp.heute.belohnt < SCH_LOHN_PRO_TAG) { lohn = SCH_LOHN; sp.heute.belohnt++; } }
  else if (remis) sp.remis++; else sp.niederlagen++;
  schSpeichern(sp);
  if (lohn) { const st = gStand(); st.staub += lohn; gSpeichern(st); try { gLeisteZeigen(); } catch {} }
  sc.lohn = lohn;
  if (typeof erfolgSerie === "function" && !remis) erfolgSerie("schach", sieg);
  scPartieSpeichern(ende);
  if (typeof aufgabeMelden === "function") { const live = sc.modus === "host" || sc.modus === "gast";
    aufgabeMelden("schach", 1, {live, liveSieg: live && sieg, blitz: live && sieg && sc.zeit === 5, unschuldige: sieg && sc.modus === "ki" && sc.gegner?.stufe === 2, bauernmatt: sieg && ende.grund === "matt" && sc.mattFigur?.c === sc.ich && sc.mattFigur?.t === "P"});
    if (sieg) aufgabeMelden("schachSieg", 1); if (sc.karten) aufgabeMelden("schachKarten", 1); }
  scBrettZeigen();
}
const SCH_GRUND_TEXT = {matt: "Schachmatt!", patt: "Patt – keiner kann mehr ziehen.", "50": "50 Züge ohne Schlagen oder Bauernzug.", material: "Nur noch die Könige sind übrig.",
  wiederholung: "Dreimal dieselbe Stellung.", zeit: "Die Zeit ist abgelaufen.", zeitremis: "Zeit abgelaufen, aber der Gegner hat nur noch den König.", aufgabe: "Aufgegeben.", einigung: "Remis vereinbart."};
function scEndeHTML() {
  const e = sc.ende, sieg = e.sieger === sc.ich, remis = e.sieger === -1;
  const text = e.grund === "aufgabe" ? (sieg ? "Dein Gegner hat aufgegeben." : "Du hast aufgegeben.") : e.grund === "zeit" ? (sieg ? "Die Zeit deines Gegners ist abgelaufen." : "Deine Zeit ist abgelaufen.") : SCH_GRUND_TEXT[e.grund] || "";
  return `<div class="dl-ende${sieg ? " sieg" : ""}"><div class="dl-ende-box"><div class="dl-ende-titel">${remis ? "REMIS" : sieg ? "SIEG!" : "NIEDERLAGE"}</div><p>${text}</p>
    ${sc.lohn ? `<p class="dl-lohn">+${sc.lohn} ✨ Sternenstaub</p>` : sieg && sc.modus !== "ki" ? `<p class="dl-klein">Heute gibt es keine Belohnung mehr (${SCH_LOHN_PRO_TAG} belohnte Siege pro Tag).</p>` : ""}
    <div class="dl-knoepfe">${sc.modus === "ki" ? `<button type="button" class="dl-knopf gelb" id="scNochmal">Nochmal</button>` : sc.conn ? `<button type="button" class="dl-knopf gelb" id="scRevanche"${sc.revanche[0] ? " disabled" : ""}>${sc.revanche[0] ? "Warte auf Gegner …" : sc.revanche[1] ? "Revanche annehmen" : "Revanche"}</button>` : ""}
      ${sc.letztePartie ? `<button type="button" class="dl-knopf" id="scAnalyse">📊 Analyse & Feedback</button>` : ""}
      <button type="button" class="dl-knopf grau" id="scBrettAnsehen">Brett ansehen</button><button type="button" class="dl-knopf" id="scMenue">Zum Schach-Menü</button></div></div></div>`;
}
function scEndeBinden() {
  document.getElementById("scNochmal")?.addEventListener("click", () => scKiStarten(SCH_GEGNER.indexOf(sc.gegner)));
  document.getElementById("scRevanche")?.addEventListener("click", () => { sc.revanche[0] = true; sc.conn?.send({t: "revanche"}); scRevanchePruefen(); scBrettZeigen(); });
  document.getElementById("scBrettAnsehen").addEventListener("click", () => scEl.inhalt.querySelector(".dl-ende")?.remove());
  document.getElementById("scAnalyse")?.addEventListener("click", () => {
    if (sc.conn && !confirm("Die Verbindung zu deinem Gegner wird dabei beendet (keine Revanche). Analyse öffnen?")) return;
    scTrennen(); scAnaOeffnen(sc.letztePartie);
  });
  document.getElementById("scMenue").addEventListener("click", () => { scTrennen(); scStartZeigen(); });
}
function scAufgeben(still) {
  if (!sc.laeuft) return;
  if (sc.modus !== "ki") sc.conn?.send({t: "aufgabe"});
  if (still) { sc.laeuft = false; return; }
  scBeenden({sieger: 1 - sc.ich, grund: "aufgabe"});
}

// ===== Live (PeerJS, direkte Verbindung) – beide rechnen mit denselben Regeln =====
// Bricht die Verbindung ab, bleibt die Partie stehen und beide verbinden sich neu. Auch nach Neuladen der Seite
// kann man weiterspielen: Die laufende Partie wird gespeichert (schachLive).
const SCH_LIVE_MAX = 20 * 60000;
function scTrennen() { clearInterval(sc.neuTimer); try { sc.conn?.close(); } catch {} try { sc.peer?.destroy(); } catch {} sc.conn = null; sc.peer = null; sc.getrennt = false; }
function scWarteZeigen(html) {
  scEl.inhalt.innerHTML = `<div class="dl-start"><section class="dl-box dl-warte">${html}<div class="dl-knoepfe"><button type="button" class="dl-knopf grau" id="scAbbruch">Abbrechen</button></div></section></div>`;
  document.getElementById("scAbbruch").addEventListener("click", () => { scTrennen(); scStartZeigen(); });
}
function scLiveSichern() {
  if (sc.modus !== "host" && sc.modus !== "gast") return;
  if (!sc.laeuft) { lsSet("schachLive", null); return; }
  lsSet("schachLive", {code: sc.code, rolle: sc.rolle, ich: sc.ich, daten: sc.startDaten, zuege: sc.zugListe, uhr: sc.uhr, zeit: Date.now(), gegnerDaten: sc.gegnerDaten || null});
}
const scLiveGespeichert = () => { const x = lsGet("schachLive", null); return x && x.code && Date.now() - x.zeit < SCH_LIVE_MAX && Array.isArray(x.zuege) ? x : null; };
// Peer erstellen (Host mit festem Raumcode; ist der Code noch belegt, später nochmal versuchen)
function scPeerNeu(code, rolle, beiOffen, versuch = 0) {
  const peer = rolle === "host" ? new Peer(SCH_PEER + code) : new Peer(); sc.peer = peer; sc.rolle = rolle; sc.code = code;
  peer.on("open", () => beiOffen?.());
  peer.on("disconnected", () => { if (sc.peer === peer && !peer.destroyed) try { peer.reconnect(); } catch {} });
  peer.on("connection", conn => {
    if (sc.conn?.open && !sc.laeuft) { conn.on("open", () => { conn.send({t: "voll"}); setTimeout(() => conn.close(), 500); }); return; }
    try { if (sc.conn && sc.conn !== conn) sc.conn.close(); } catch {}
    sc.conn = conn; scVerbindung(conn, "host");
  });
  peer.on("error", e => {
    if (sc.peer !== peer) return;
    if (e.type === "unavailable-id") {
      if (sc.laeuft && versuch < 20) { try { peer.destroy(); } catch {} setTimeout(() => { if (sc.laeuft && sc.getrennt) scPeerNeu(code, rolle, beiOffen, versuch + 1); }, 4000); }
      else if (!sc.laeuft) { try { peer.destroy(); } catch {} scHosten(scEinladung); }
    } else if (e.type === "peer-unavailable") { if (!sc.laeuft) scStartZeigen(`Raum „${esc(code)}“ gibt es nicht (mehr). Code richtig?`); }
    else if (!sc.laeuft) scStartZeigen("Verbindungsfehler: " + esc(e.type || e.message));
  });
  return peer;
}
let scEinladung = null;
async function scHosten(beiOffen) {
  scEinladung = typeof beiOffen === "function" ? beiOffen : null;
  scWarteZeigen("<p>Verbinde …</p>");
  try { await dPeerLaden(); } catch { scStartZeigen("Live-Partien konnten nicht geladen werden. Prüf deine Internetverbindung."); return; }
  scTrennen(); lsSet("schachLive", null); sc.naechsteFarbe = null;
  const sp = schSpeicher(), code = dCodeNeu();
  scPeerNeu(code, "host", () => {
    scWarteZeigen(`<h3>Raum erstellt</h3><p>${sp.modus === "klassisch" ? "Klassisch" : "Karten-Schach"} · ${schZeitName(schZeitOk(sp.zeit))} · du spielst ${sp.farbe === "w" ? "Weiß" : sp.farbe === "s" ? "Schwarz" : "eine zufällige Farbe"}. Schick diesen Code deinem Gegner:</p><div class="dl-code">${code}</div>
      <div class="dl-knoepfe"><button type="button" class="dl-knopf" id="scKopie">Code kopieren</button></div><p class="dl-klein">Warte auf Gegner …</p>`);
    document.getElementById("scKopie")?.addEventListener("click", () => navigator.clipboard?.writeText(code));
    scEinladung?.(code, sp.modus, schZeitOk(sp.zeit));
  });
}
async function scBeitreten(code) {
  scWarteZeigen("<p>Verbinde …</p>");
  try { await dPeerLaden(); } catch { scStartZeigen("Live-Partien konnten nicht geladen werden. Prüf deine Internetverbindung."); return; }
  scTrennen(); lsSet("schachLive", null);
  scPeerNeu(code, "gast", () => { scGastVerbinden(); scWarteZeigen(`<p>Verbinde mit Raum <b>${esc(code)}</b> …</p>`); });
}
function scGastVerbinden() {
  if (!sc.peer || sc.peer.destroyed) return;
  if (sc.peer.disconnected) { try { sc.peer.reconnect(); } catch {} return; }
  if (sc.conn && !sc.conn.open && !sc.conn.zu) return;   // ein Versuch läuft noch (der Umweg über den Server braucht ein paar Sekunden)
  const conn = sc.peer.connect(SCH_PEER + sc.code, {reliable: true}); sc.conn = conn; scVerbindung(conn, "gast");
}
function scHostStart(gast) {
  const sp = schSpeicher(), hostWeiss = sc.naechsteFarbe ?? schFarbeWeiss(sp.farbe);   // Revanche: Farben tauschen
  sc.naechsteFarbe = !hostWeiss;
  const host = {name: scMeinName(), bild: scMeinBild(), aufst: scMeineAufst(), konto: typeof kontoId === "function" ? kontoId() : null};
  const spieler = hostWeiss ? [host, gast] : [gast, host];
  const daten = {karten: sp.modus !== "klassisch", zeit: schZeitOk(sp.zeit), pid: typeof kontoPid === "function" ? kontoPid() : null,
    spieler: spieler.map(s => ({name: s.name, bild: s.bild, konto: s.konto || null, aufst: sp.modus !== "klassisch" ? schAufstSauber(s.aufst) : {}}))};
  sc.conn.send({t: "start", ...daten, gastFarbe: hostWeiss ? 1 : 0});
  sc.modus = "host"; sc.ich = hostWeiss ? 0 : 1; sc.gegnerDaten = gast;
  scPartieBeginnen(daten);
}
function scRevanchePruefen() {
  if (sc.revanche[0] && sc.revanche[1] && sc.rolle === "host" && sc.gegnerDaten) scHostStart(sc.gegnerDaten);
}
// ----- Verbindung weg -> Partie anhalten und neu verbinden -----
function scVerbindungWeg() {
  if (!sc.laeuft || sc.getrennt) return;
  sc.getrennt = true; sc.getrenntSeit = Date.now();
  sc.trennText = "⚠ Die Verbindung ist weg – ich verbinde neu … Die Uhr zählt solange nicht aus.";
  scBrettZeigen();
  clearInterval(sc.neuTimer);
  sc.neuTimer = setInterval(() => {
    if (!sc.laeuft || !sc.getrennt) { clearInterval(sc.neuTimer); return; }
    if (sc.rolle === "gast") scGastVerbinden();
    else if (sc.peer?.disconnected && !sc.peer.destroyed) { try { sc.peer.reconnect(); } catch {} }
    if (Date.now() - sc.getrenntSeit > 60000 && !sc.trennText.includes("scAbbrechen")) {
      sc.trennText = `⚠ Dein Gegner ist seit über einer Minute weg. Die Partie bleibt gespeichert – ihr könnt auch nach dem Neuladen der Seite weiterspielen.<div class="dl-knoepfe"><button type="button" class="dl-knopf grau" id="scAbbrechen">Partie abbrechen</button></div>`;
      scBrettZeigen();
    }
  }, 3000);
}
function scSync(conn) { conn.send({t: "sync", n: sc.zugListe.length, zuege: sc.zugListe, uhr: sc.uhr, code: sc.code}); }
function scSyncEmpfangen(d) {
  if (!sc.laeuft || !Array.isArray(d.zuege)) return;
  const meine = sc.zugListe.length;
  for (const z of d.zuege.slice(meine)) {
    const m = z && sc.zuege.find(x => x.f === z.f && x.t === z.t && x.k === z.k && (x.u || "") === (z.u || "") && x.e === z.e);
    if (!m || !sc.laeuft) break;
    scZugMachen(m, true);
  }
  if (Array.isArray(d.uhr) && sc.zeit) { const u = +d.uhr[1 - sc.ich]; if (Number.isFinite(u)) sc.uhr[1 - sc.ich] = u; }
  sc.seit = performance.now();
  clearInterval(sc.neuTimer);
  if (sc.getrennt) { sc.getrennt = false; sc.hinweis = "✓ Wieder verbunden – weiter geht's!"; }
  scLiveSichern();
  if (sc.laeuft) scBrettZeigen();
}
// Nach dem Neuladen: gespeicherte Partie fortsetzen
async function scFortsetzen() {
  const x = scLiveGespeichert(); if (!x) { scStartZeigen("Die Partie ist leider nicht mehr da."); return; }
  scWarteZeigen("<p>Lade die Partie …</p>");
  try { await dPeerLaden(); } catch { scStartZeigen("Live-Partien konnten nicht geladen werden. Prüf deine Internetverbindung."); return; }
  scTrennen();
  sc.modus = x.rolle; sc.ich = x.ich; sc.gegnerDaten = x.gegnerDaten; sc.code = x.code; sc.rolle = x.rolle;
  scPartieBeginnen(x.daten);
  for (const z of x.zuege) {
    const m = sc.zuege.find(y => y.f === z.f && y.t === z.t && y.k === z.k && (y.u || "") === (z.u || "") && y.e === z.e);
    if (!m || !sc.laeuft) break;
    scZugMachen(m, true);
  }
  if (!sc.laeuft) { lsSet("schachLive", null); return; }
  if (Array.isArray(x.uhr)) sc.uhr = x.uhr.map(Number);
  sc.seit = performance.now();
  sc.getrennt = false;
  scPeerNeu(x.code, x.rolle, () => { if (x.rolle === "gast") scGastVerbinden(); });
  scVerbindungWeg();
}
function scVerbindung(conn, rolle) {
  conn.on("open", () => {
    if (sc.conn !== conn) return;
    sc.zuletztDaten = Date.now();
    if (sc.laeuft) scSync(conn);
    else if (rolle === "gast") conn.send({t: "hallo", name: scMeinName(), bild: scMeinBild(), aufst: scMeineAufst(), konto: typeof kontoId === "function" ? kontoId() : null});
  });
  conn.on("data", d => {
    if (!d || typeof d !== "object" || sc.conn !== conn) return;
    sc.zuletztDaten = Date.now();
    switch (d.t) {
      case "ping": break;
      case "hallo":
        if (rolle === "host" && !sc.laeuft) scHostStart({name: String(d.name || "Gast").slice(0, 20), bild: d.bild && typeof d.bild.id === "string" ? d.bild : null, aufst: schAufstSauber(d.aufst), konto: typeof kontoIdPruefen === "function" ? kontoIdPruefen(d.konto) : null});
        break;
      case "sync": if (d.code === sc.code) scSyncEmpfangen(d); break;
      case "voll": if (!sc.laeuft) scStartZeigen("Der Raum ist schon voll."); break;
      case "start":
        if (rolle !== "gast" || !Array.isArray(d.spieler) || d.spieler.length !== 2) return;
        sc.modus = "gast"; sc.ich = d.gastFarbe === 0 ? 0 : 1;
        scPartieBeginnen({karten: !!d.karten, zeit: schZeitOk(d.zeit), pid: d.pid, spieler: d.spieler.map(s => ({name: s?.name, bild: s?.bild && typeof s.bild.id === "string" ? s.bild : null, aufst: s?.aufst, konto: s?.konto}))});
        break;
      case "zug": {
        if (!sc.laeuft || sc.st.am === sc.ich || !d.m) return;
        if (Number.isFinite(d.n) && d.n !== sc.zugListe.length + 1) { scSync(conn); return; }   // etwas verpasst -> abgleichen
        const m = sc.zuege.find(x => x.f === d.m.f && x.t === d.m.t && x.k === d.m.k && (x.u || "") === (d.m.u || "") && x.e === d.m.e);
        if (!m) { scSync(conn); return; }
        const gegner = sc.st.am;
        scZugMachen(m);
        if (Array.isArray(d.uhr) && sc.zeit) { const u = +d.uhr[gegner]; if (Number.isFinite(u)) sc.uhr[gegner] = u; }
        scLiveSichern();
        break;
      }
      case "zeit": if (sc.laeuft && (d.wer === 0 || d.wer === 1)) { sc.uhr[d.wer] = 0; const sieger = schNurKoenig(1 - d.wer) ? -1 : 1 - d.wer; scBeenden({sieger, grund: sieger === -1 ? "zeitremis" : "zeit"}); } break;
      case "aufgabe": if (sc.laeuft) scBeenden({sieger: sc.ich, grund: "aufgabe"}); break;
      case "abbruch": if (sc.laeuft) { sc.laeuft = false; clearInterval(sc.uhrTimer); lsSet("schachLive", null); scTrennen(); scStartZeigen("Dein Gegner hat die Partie abgebrochen."); } break;
      case "remis?": if (sc.laeuft) { sc.remisAngebot = true; scBrettZeigen(); } break;
      case "remis-ja": if (sc.laeuft) scBeenden({sieger: -1, grund: "einigung"}); break;
      case "remis-nein": if (sc.laeuft) { sc.hinweis = "Dein Gegner hat das Remis abgelehnt."; scBrettZeigen(); } break;
      case "revanche": if (sc.ende) { sc.revanche[1] = true; scRevanchePruefen(); if (sc.ende) scBrettZeigen(); } break;
    }
  });
  const weg = () => {
    if (sc.conn !== conn) return;
    if (sc.laeuft) scVerbindungWeg();
    else if (sc.ende) { sc.conn = null; scBrettZeigen(); }
    else if (rolle === "gast" || sc.modus) scStartZeigen("Die Verbindung zu deinem Gegner ist abgebrochen.");
  };
  conn.on("close", weg);
  conn.on("error", weg);
}
// Herzschlag: merkt auch, wenn die Gegenseite einfach weg ist (Tab zu, Internet weg)
setInterval(() => {
  if ((sc.modus !== "host" && sc.modus !== "gast") || !sc.conn?.open || sc.getrennt) return;
  try { sc.conn.send({t: "ping"}); } catch {}
  if (sc.laeuft && sc.zuletztDaten && Date.now() - sc.zuletztDaten > 20000) { const c = sc.conn; scVerbindungWeg(); try { c.close(); } catch {} }
}, 4000);
// Einladung über Freunde (freunde.js)
function scPlatzMachen() {   // läuft noch eine Partie, würde die Einladung sonst einfach verpuffen
  if (!sc.laeuft) return true;
  if (!confirm("Du bist noch mitten in einer Partie. Beenden und die neue starten?")) return false;
  if (sc.modus !== "ki") scAufgeben(true); sc.laeuft = false; clearInterval(sc.uhrTimer); lsSet("schachLive", null); scTrennen(); return true;
}
async function scEinladen(sende) { if (!scPlatzMachen()) return; await schachOeffnen(); scHosten(sende); }
async function scAnnehmen(code) { if (!scPlatzMachen()) return; await schachOeffnen(); scBeitreten(code); }


// ===== Freunde direkt herausfordern =====
function scFreundeHTML() {
  if (typeof fStand !== "function" || typeof fOnline !== "function") return '<p class="dl-klein">Freunde sind gerade nicht verfügbar.</p>';
  const liste = fStand().liste;
  if (!liste.length) return '<p class="dl-klein">Du hast noch keine Freunde eingetragen – das geht im Gacha unter <b>Freunde</b> mit eurem Freundescode.</p>';
  if (typeof fStarten === "function") fStarten();   // Verbindung zu den Freunden aufbauen, falls noch nicht geschehen
  const sortiert = [...liste].sort((a, b) => fOnline(b.id) - fOnline(a.id) || String(a.name).localeCompare(String(b.name)));
  return `<div class="sc-freunde">${sortiert.map(f => { const on = fOnline(f.id);
    return `<div class="sc-freund${on ? " online" : ""}"><span class="sc-punkt" aria-hidden="true"></span><span class="sc-fname"><b>${esc(f.name)}</b><small>${on ? "online" : "offline"}</small></span>
      <button type="button" class="dl-knopf${on ? " gelb" : ""}" data-fordern="${esc(f.id)}" ${on ? "" : 'disabled title="Nur Freunde, die gerade online sind"'}>⚔ Herausfordern</button></div>`; }).join("")}</div>`;
}
function scFreundeBinden() {
  scEl.inhalt.querySelectorAll("[data-fordern]").forEach(b => b.addEventListener("click", () => {
    if (typeof fSchachEinladen === "function") fSchachEinladen(b.dataset.fordern);
  }));
}

// ===== Partien-Verlauf =====
const SCH_PARTIEN_MAX = 30;
const scPartien = () => { const x = lsGet("schachPartien", []); return Array.isArray(x) ? x : []; };
function scPartieSpeichern(ende) {
  sc.letztePartie = null;
  if (!sc.startDaten || !sc.zugListe.length) return;   // ohne Zug (z. B. sofort aufgegeben) gibt es nichts zu analysieren
  const rec = {id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), zeit: Date.now(), art: sc.modus === "ki" ? "ki" : "live",
    stufe: sc.modus === "ki" ? sc.gegner?.titel || "" : "", ich: sc.ich, namen: sc.namen.slice(), karten: !!sc.karten, minuten: sc.zeit,
    aufst: sc.aufst.map(a => ({...a})), zuege: sc.zugListe.slice(), ende: {sieger: ende.sieger, grund: ende.grund}, zurueck: sc.zurueckGenommen || 0};
  const liste = scPartien(); liste.unshift(rec);
  const bleiben = liste.slice(0, SCH_PARTIEN_MAX);
  lsSet("schachPartien", bleiben);
  // Analysen gelöschter Partien wegräumen
  const ana = lsGet("schachAnalysen", {}), ids = new Set(bleiben.map(x => x.id));
  for (const k of Object.keys(ana)) if (!ids.has(k)) delete ana[k];
  lsSet("schachAnalysen", ana);
  sc.letztePartie = rec.id;
}
const scErgebnis = rec => rec.ende.sieger === -1 ? "remis" : rec.ende.sieger === rec.ich ? "sieg" : "niederlage";
function scVerlaufListeHTML() {
  const liste = scPartien(), ana = lsGet("schachAnalysen", {});
  if (!liste.length) return '<p class="dl-klein">Hier erscheinen deine beendeten Partien – mit Analyse und Feedback zu jedem Zug.</p>';
  return `<div class="sc-partien">${liste.map(r => {
    const erg = scErgebnis(r), gegner = r.namen[1 - r.ich], a = ana[r.id];
    const genau = a ? scGenauigkeit(a, r.ich) : null;
    return `<div class="sc-partie ${erg}"><button type="button" class="sc-partie-knopf" data-partie="${r.id}">
      <span class="sc-erg">${erg === "sieg" ? "S" : erg === "remis" ? "½" : "N"}</span>
      <span class="sc-ptext"><b>gegen ${esc(gegner)}${r.art === "ki" ? ` <small>(KI ${esc(r.stufe)})</small>` : ""}</b>
        <small>${r.karten ? "🃏 Karten" : "♞ Klassisch"} · ${r.minuten ? r.minuten + " Min" : "ohne Uhr"} · ${SCH_FARBE[r.ich]} · ${Math.ceil(r.zuege.length / 2)} Züge · ${new Date(r.zeit).toLocaleDateString("de-DE", {day: "2-digit", month: "2-digit"})} ${new Date(r.zeit).toLocaleTimeString("de-DE", {hour: "2-digit", minute: "2-digit"})}</small></span>
      <span class="sc-pgenau">${genau != null ? `<b>${genau} %</b><small>Genauigkeit</small>` : "<small>📊 Analyse</small>"}</span></button>
      <button type="button" class="sc-partie-weg" data-partie-weg="${r.id}" aria-label="Partie löschen" title="Löschen">✕</button></div>`; }).join("")}</div>`;
}

// ===== Analyse & Feedback =====
// Die KI rechnet für jede Stellung alle Züge durch. Wie viel Gewinnchance ein Zug gegenüber dem besten verschenkt, entscheidet über die Bewertung.
const ANA_KLASSE = {
  B: {n: "Bester Zug", z: "★", c: "best"}, G: {n: "Guter Zug", z: "✓", c: "gut"}, E: {n: "Einziger Zug", z: "□", c: "einzig"},
  U: {n: "Ungenauigkeit", z: "?!", c: "ungenau"}, F: {n: "Fehler", z: "?", c: "fehler"}, P: {n: "Patzer", z: "??", c: "patzer"}
};
const anaGewinn = cp => { cp = Math.max(-1500, Math.min(1500, cp)); return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1); };
const anaGenau = diff => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * Math.max(0, diff)) - 3.1669));
const anaGleich = (m, z) => m.f === z.f && m.t === z.t && m.k === z.k && (m.u || "") === (z.u || "") && m.e === z.e;
function anaZugWerte(st, zeitMs, maxTiefe = 3) {
  const zuege = schZuege(st), reihe = schOrdnen(st, zuege.slice());
  const ctx = {knoten: 0, ende: Date.now() + zeitMs};
  let werte = null;
  for (let t = 1; t <= maxTiefe; t++) {
    try {
      const w = new Map();
      for (const m of reihe) {
        const n = schAusfuehren(st, m, true);
        w.set(m, n.am === st.am ? schSuche(n, t - 1, -Infinity, Infinity, 1, ctx) : -schSuche(n, t - 1, -Infinity, Infinity, 1, ctx));
      }
      werte = w;
    } catch (e) { if (e !== ctx) throw e; break; }
  }
  if (!werte) werte = new Map(reihe.map(m => { const n = schAusfuehren(st, m, true); return [m, n.am === st.am ? schBewerten(n) : -schBewerten(n)]; }));
  return {zuege, werte};
}
function scPartieNachspielen(rec) {
  const aufst = rec.karten ? rec.aufst.map(a => schAufstSauber(a)) : [{}, {}];
  scBilderVorladen(aufst.flatMap(a => Object.values(a)));
  let st = schNeu(aufst.map(schAufstDefs));
  const staende = [st], notation = [], letzte = [null];
  for (const z of rec.zuege) {
    const m = schZuege(st).find(x => anaGleich(x, z)); if (!m) break;
    const p = st.b[m.f], n = schAusfuehren(st, m), ende = schStatus(n, schZuege(n));
    notation.push(scNotation(st, m, p, n, ende)); staende.push(n); letzte.push({f: m.f, t: m.t}); st = n;
  }
  return {staende, notation, letzte};
}
// Ergebnis kompakt: k = Bewertungen (Buchstaben), l = verschenkte Gewinnchance in %, e = Bewertung jeder Stellung aus Sicht von Weiß, b = Index des besten Zugs
async function scAnalysieren(ana, fortschritt) {
  const n = ana.staende.length - 1, r = {k: "", c: "", l: [], e: [], b: []};
  for (let i = 0; i <= n; i++) {
    if (ana.abbruch) return null;
    const st = ana.staende[i];
    if (i === n) {
      const status = schStatus(st, schZuege(st));
      if (status) r.e.push(status.sieger === -1 ? 0 : status.sieger === 0 ? SCH_MATT : -SCH_MATT);
      else { const {werte} = anaZugWerte(st, 200, 2); const best = Math.max(...werte.values()); r.e.push(st.am === 0 ? best : -best); }
      break;
    }
    const {zuege, werte} = anaZugWerte(st, 260);
    const z = ana.rec.zuege[i], gespielt = zuege.find(m => anaGleich(m, z));
    let best = -Infinity, bestM = null;
    for (const [m, v] of werte) if (v > best) { best = v; bestM = m; }
    const wert = gespielt != null && werte.has(gespielt) ? werte.get(gespielt) : best;
    const diff = Math.max(0, anaGewinn(best) - anaGewinn(wert));
    const k = zuege.length === 1 ? "E" : gespielt === bestM || diff < .5 ? "B" : diff <= 5 ? "G" : diff <= 10 ? "U" : diff <= 20 ? "F" : "P";
    r.k += k; r.c += st.am; r.l.push(Math.round(diff * 10) / 10); r.e.push(Math.round(st.am === 0 ? best : -best)); r.b.push(zuege.indexOf(bestM));
    fortschritt?.(i + 1, n);
    await new Promise(ok => setTimeout(ok, 0));
  }
  return r;
}
function scGenauigkeit(a, c, von = 0, bis = Infinity) {   // Halbzüge der Farbe c (Weiß beginnt bei Halbzug 0)
  const werte = []; for (let i = 0; i < a.l.length; i++) if (anaFarbe(a, i) === c && i >= von && i < bis) werte.push(anaGenau(a.l[i]));
  return werte.length ? Math.round(werte.reduce((x, y) => x + y, 0) / werte.length) : null;
}
let scAna = null;
// Wer hat Halbzug i gemacht? (Zeitstopp-Doppelzüge berücksichtigen)
const anaFarbe = (a, i) => a?.c ? +a.c[i] : i % 2;
const scAnaFarbe = i => scAna?.analyse ? anaFarbe(scAna.analyse, i) : scAna?.staende?.[i] ? scAna.staende[i].am : i % 2;
async function scAnaOeffnen(id) {
  const rec = scPartien().find(x => x.id === id);
  if (!rec) { scStartZeigen("Diese Partie ist nicht mehr im Verlauf."); return; }
  if (scAna) scAna.abbruch = true;
  try { await gLaden(); } catch {}
  const nach = scPartieNachspielen(rec);
  scAna = {rec, ...nach, i: nach.staende.length - 1, analyse: lsGet("schachAnalysen", {})[id] || null, laeuft: false, stand: 0, zeigBesser: true};
  sc.bildschirm = "analyse"; sc.laeuft = false; sc.ende = null;
  scAnaZeigen();
  if (!scAna.analyse) {
    const meine = scAna; meine.laeuft = true;
    const r = await scAnalysieren(meine, (x, n) => { meine.stand = x / n; if (scAna === meine && sc.bildschirm === "analyse") scAnaFortschritt(); });
    meine.laeuft = false;
    if (!r || scAna !== meine) return;
    meine.analyse = r;
    const alle = lsGet("schachAnalysen", {}); alle[id] = r; lsSet("schachAnalysen", alle);
    if (sc.bildschirm === "analyse") scAnaZeigen();
  }
}
function scAnaFortschritt() {
  const el = document.getElementById("scAnaStand"); if (!el) return;
  el.querySelector("i").style.width = Math.round(scAna.stand * 100) + "%";
  el.querySelector("span").textContent = `KI analysiert die Partie … ${Math.round(scAna.stand * 100)} %`;
}
function scAnaNav(d, absolut) {
  if (!scAna) return;
  const n = scAna.staende.length - 1, vorher = scAna.i;
  scAna.i = Math.max(0, Math.min(n, absolut != null ? absolut : scAna.i + d));
  scAnaZeigen();
  scAnimieren(scAna.staende[vorher], scAna.staende[scAna.i]);
}
const anaEvalText = v => Math.abs(v) > SCH_MATT - 1000 ? (v > 0 ? "Weiß setzt matt" : "Schwarz setzt matt") : (v >= 0 ? "+" : "−") + (Math.abs(v) / 100).toFixed(1);
function scAnaBesserMove(a, i) {
  const idx = a?.b?.[i]; if (idx == null || idx < 0) return null;
  return schZuege(scAna.staende[i])[idx] || null;
}
// Zusammenfassung: Genauigkeit, Zählung, Wendepunkt, schwächste Phase
function scAnaFeedbackHTML() {
  const a = scAna.analyse, rec = scAna.rec, ich = rec.ich, n = a.l.length;
  const zahl = c => { const z = {}; for (let i = 0; i < n; i++) if (scAnaFarbe(i) === c) z[a.k[i]] = (z[a.k[i]] || 0) + 1; return z; };
  const meine = zahl(ich), seine = zahl(1 - ich);
  const gIch = scGenauigkeit(a, ich), gEr = scGenauigkeit(a, 1 - ich);
  let schlimmst = -1; for (let i = 0; i < n; i++) if (scAnaFarbe(i) === ich && (schlimmst < 0 || a.l[i] > a.l[schlimmst])) schlimmst = i;
  const phasen = [["Eröffnung", 0, 20], ["Mittelspiel", 20, 60], ["Endspiel", 60, Infinity]].map(([name, v, b]) => [name, scGenauigkeit(a, ich, v, b)]).filter(([, g]) => g != null);
  const schwach = phasen.length > 1 ? phasen.reduce((x, y) => y[1] < x[1] ? y : x) : null;
  const sätze = [];
  if (!meine.F && !meine.P) sätze.push(meine.U ? "Kein einziger Fehler – nur kleine Ungenauigkeiten. Starke Partie!" : "Keine Fehler, keine Ungenauigkeiten – das war richtig sauber gespielt!");
  else if (schlimmst >= 0 && a.l[schlimmst] > 10) {
    const besser = scAnaBesserMove(a, schlimmst), st = scAna.staende[schlimmst];
    const besserText = besser ? scNotation(st, besser, st.b[besser.f], schAusfuehren(st, besser), null) : "";
    sätze.push(`<b>Wendepunkt:</b> In Zug ${Math.ceil((schlimmst + 1) / 2)} hast du ${scAna.notation[schlimmst]} gespielt (${ANA_KLASSE[a.k[schlimmst]].n}, −${a.l[schlimmst].toFixed(0)} % Gewinnchance).${besserText ? ` Besser war ${besserText}.` : ""} <button type="button" class="sc-link" data-ana-ply="${schlimmst + 1}">Ansehen</button>`);
  }
  if (schwach && phasen.some(([, g]) => g - schwach[1] >= 8)) sätze.push(`Am schwächsten warst du im <b>${schwach[0]}</b> (${schwach[1]} %).`);
  if ((meine.P || 0) >= 2) sätze.push("Tipp: Prüf vor jedem Zug kurz, welche deiner Figuren danach ungedeckt stehen – die meisten Patzer sind hängende Figuren.");
  if (rec.zurueck) sätze.push(`↶ Du hast ${rec.zurueck}× einen Zug zurückgenommen.`);
  const zeile = (z, c) => ["B", "G", "U", "F", "P"].map(k => `<span class="ana-z ${ANA_KLASSE[k].c}" title="${ANA_KLASSE[k].n}">${ANA_KLASSE[k].z} ${z[k] || 0}</span>`).join("");
  return `<div class="ana-feedback">
    <div class="ana-genau"><div><b>${gIch ?? "–"} %</b><small>deine Genauigkeit</small></div><div><b>${gEr ?? "–"} %</b><small>${esc(rec.namen[1 - ich])}</small></div></div>
    <div class="ana-zaehl"><small>Du</small>${zeile(meine)}</div><div class="ana-zaehl"><small>Gegner</small>${zeile(seine)}</div>
    ${sätze.map(x => `<p>${x}</p>`).join("")}</div>`;
}
function scAnaZeigen() {
  const ana = scAna, rec = ana.rec, a = ana.analyse, i = ana.i, n = ana.staende.length - 1, st = ana.staende[i];
  const ply = i - 1;   // der Halbzug, der zu dieser Stellung geführt hat
  const besser = a && ply >= 0 && ana.zeigBesser && "UFP".includes(a.k[ply]) ? scAnaBesserMove(a, ply) : null;
  const markiert = new Map(); if (besser) { markiert.set(besser.f, "besser"); markiert.set(besser.t, "besser"); }
  const {felder, brettStil} = scBrettHTML(st, {drehen: rec.ich === 1, letzte: ana.letzte[i], markiert});
  const ev = a ? a.e[i] : null, evPct = ev == null ? 50 : Math.round(anaGewinn(ev));
  const spieler = (c, oben) => `<div class="sc-spieler${oben ? " oben" : ""}"><span class="sc-sname"><b>${esc(rec.namen[c])}${c === rec.ich ? " (du)" : ""}</b><small>${SCH_FARBE[c]}${a ? ` · Genauigkeit ${scGenauigkeit(a, c) ?? "–"} %` : ""}</small><span class="sc-geschlagen">${scGeschlagen(c, st)}</span></span></div>`;
  const erg = scErgebnis(rec), grund = SCH_GRUND_TEXT[rec.ende.grund] || "";
  // Details zum gezeigten Zug
  let detail;
  if (ply < 0) detail = `<p class="dl-klein">Startstellung. Blättere mit ◀ ▶ (oder den Pfeiltasten) durch die Partie.</p>`;
  else {
    const k = a ? ANA_KLASSE[a.k[ply]] : null, wer = scAnaFarbe(ply);
    detail = `<div class="ana-zug"><span class="ana-marke ${k?.c || ""}">${k ? k.z : "…"}</span><span><b>${Math.ceil(i / 2)}. ${SCH_FARBE[wer]}: ${ana.notation[ply]}</b>
      <small>${k ? `${k.n}${a.l[ply] >= 1 ? ` · −${a.l[ply].toFixed(0)} % Gewinnchance` : ""}` : "wird noch analysiert …"}</small></span></div>`;
    if (besser) {
      const sv = ana.staende[ply];
      detail += `<p class="ana-besser">💡 Besser war: <b>${scNotation(sv, besser, sv.b[besser.f], schAusfuehren(sv, besser), null)}</b> <small>(grün markiert, ausgehend von der Stellung davor)</small></p>`;
    }
    if (a) detail += `<p class="dl-klein">Bewertung: ${anaEvalText(a.e[i])}</p>`;
  }
  const zug = j => ana.notation[j] == null ? "<span></span>" : `<button type="button" class="sc-vzug${j === ply ? " an" : ""}" data-ana-ply="${j + 1}">${a ? `<i class="ana-mini ${ANA_KLASSE[a.k[j]].c}">${ANA_KLASSE[a.k[j]].z}</i>` : ""}${ana.notation[j]}</button>`;
  let liste = "<ol>"; for (let j = 0; j < ana.notation.length; j += 2) liste += `<li>${zug(j)}${zug(j + 1)}</li>`; liste += "</ol>";
  // kleine Bewertungskurve (aus Sicht von Weiß)
  const kurve = a ? (() => { const pkt = a.e.map((v, j) => `${(j / Math.max(1, a.e.length - 1) * 100).toFixed(1)},${(100 - anaGewinn(v)).toFixed(1)}`).join(" ");
    return `<svg class="ana-kurve" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,100 ${pkt} 100,100" /><line x1="0" y1="50" x2="100" y2="50"/><line class="pos" x1="${(i / Math.max(1, n) * 100).toFixed(1)}" x2="${(i / Math.max(1, n) * 100).toFixed(1)}" y1="0" y2="100"/></svg>`; })() : "";
  scEl.inhalt.innerHTML = `<div class="sc-spiel sc-ana">
    <div class="sc-links">${spieler(1 - rec.ich, true)}
      <div class="ana-brettzeile"><div class="ana-bar${rec.ich === 1 ? " gedreht" : ""}" title="Bewertung"><i style="height:${evPct}%"></i></div>
        <div class="sc-rahmen bs-${schBrettAktiv()}"><div class="sc-brett" id="scBrett" style="${brettStil}">${felder}</div></div></div>
      ${spieler(rec.ich, false)}
      <div class="sc-nav" role="group" aria-label="Züge durchblättern">
        <button type="button" data-ana-nav="anfang" ${i <= 0 ? "disabled" : ""} aria-label="Zum Anfang">⏮</button><button type="button" data-ana-nav="-1" ${i <= 0 ? "disabled" : ""} aria-label="Zurück">◀</button>
        <span class="sc-nav-pos">${i ? `Zug ${Math.ceil(i / 2)}` : "Start"}<small>${i}/${n}</small></span>
        <button type="button" data-ana-nav="1" ${i >= n ? "disabled" : ""} aria-label="Vor">▶</button><button type="button" data-ana-nav="ende" ${i >= n ? "disabled" : ""} aria-label="Zum Ende">⏭</button>
        ${a ? `<button type="button" class="sc-nav-undo" data-ana-fehler title="Zum nächsten Fehler">⚠ Nächster Fehler</button>` : ""}</div>
      ${kurve}</div>
    <aside class="sc-seite">
      <div class="sc-status ana-kopf"><b class="ana-erg ${erg}">${erg === "sieg" ? "Sieg" : erg === "remis" ? "Remis" : "Niederlage"}</b> gegen ${esc(rec.namen[1 - rec.ich])}${rec.art === "ki" ? ` (KI ${esc(rec.stufe)})` : ""}<small>${grund} · ${new Date(rec.zeit).toLocaleString("de-DE", {dateStyle: "short", timeStyle: "short"})}</small></div>
      ${a ? scAnaFeedbackHTML() : `<div class="sc-info" id="scAnaStand"><span>KI analysiert die Partie … ${Math.round(ana.stand * 100)} %</span><div class="ana-stand"><i style="width:${Math.round(ana.stand * 100)}%"></i></div><p class="dl-klein">Jede Stellung wird durchgerechnet – das dauert ein paar Sekunden.</p></div>`}
      <div class="sc-info">${detail}</div>
      <div class="sc-verlauf ana-verlauf" id="scVerlauf">${liste}</div>
      <div class="dl-knoepfe"><button type="button" class="dl-knopf" id="scAnaZurueck">← Zum Schach-Menü</button></div>
    </aside></div>`;
  scEl.inhalt.querySelectorAll("[data-ana-nav]").forEach(b => b.addEventListener("click", () => { const w = b.dataset.anaNav; scAnaNav(+w || 0, w === "anfang" ? 0 : w === "ende" ? n : null); }));
  scEl.inhalt.querySelectorAll("[data-ana-ply]").forEach(b => b.addEventListener("click", () => scAnaNav(0, +b.dataset.anaPly)));
  scEl.inhalt.querySelector("[data-ana-fehler]")?.addEventListener("click", () => {
    for (let j = ply + 1; j < a.k.length; j++) if (scAnaFarbe(j) === rec.ich && "FP".includes(a.k[j])) return scAnaNav(0, j + 1);
    for (let j = 0; j < a.k.length; j++) if (scAnaFarbe(j) === rec.ich && "FP".includes(a.k[j])) return scAnaNav(0, j + 1);
    scEl.inhalt.querySelector("[data-ana-fehler]").textContent = "✓ Keine Fehler";
  });
  document.getElementById("scAnaZurueck").addEventListener("click", () => { if (scAna) scAna.abbruch = !scAna.analyse; scAna = null; scStartZeigen(); });
  const an = scEl.inhalt.querySelector("#scVerlauf .an"); if (an) an.scrollIntoView({block: "nearest"});
}
