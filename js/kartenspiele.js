// Kartenspiele: Memory (mit deinen Babachu-Originalen) und Karten-Solitär (Klondike mit Duell-Elementen)
// Wird erst beim ersten Öffnen geladen (lader.js).
(() => {
  const ksp = {art: null};
  let mlTrennenExtern = null;
  const fenster = document.createElement("div");
  fenster.className = "spiel ksp"; fenster.id = "kspFenster";
  fenster.setAttribute("role", "dialog"); fenster.setAttribute("aria-modal", "true"); fenster.setAttribute("aria-labelledby", "kspTitel");
  fenster.innerHTML = `<div class="spiel-kopf"><h2 id="kspTitel">Kartenspiele</h2><button class="zu" type="button" aria-label="Schließen" data-ksp-zu>×</button></div>
    <div class="ksp-inhalt" id="kspInhalt"></div>`;
  document.body.appendChild(fenster);
  const inhalt = fenster.querySelector("#kspInhalt"), titel = fenster.querySelector("#kspTitel");

  // ---------- Allgemeines ----------
  const TAGES_LOHN = {memory: 3, solitaer: 1};   // so oft pro Tag gibt es Sternenstaub
  function lohnGeben(art, betrag) {
    const heute = new Date().toLocaleDateString("de-DE"), t = lsGet("kspTag", {});
    if (t.tag !== heute) { t.tag = heute; t.memory = 0; t.solitaer = 0; }
    if ((t[art] || 0) >= TAGES_LOHN[art]) { lsSet("kspTag", t); return 0; }
    t[art] = (t[art] || 0) + 1; lsSet("kspTag", t);
    const st = gStand(); st.staub += betrag; gSpeichern(st);
    try { gLeisteZeigen(); } catch {}
    return betrag;
  }
  const lohnRest = art => { const t = lsGet("kspTag", {}); return t.tag === new Date().toLocaleDateString("de-DE") ? Math.max(0, TAGES_LOHN[art] - (t[art] || 0)) : TAGES_LOHN[art]; };
  const zeit = sek => `${Math.floor(sek / 60)}:${String(sek % 60).padStart(2, "0")}`;
  const rueckStil = () => gStand().rueckStil || "standard";
  const rueckKlein = () => { const s = rueckStil(); return `<div class="g-rueck stil-${esc(s)}">${STIL_ZEICHEN[s] ?? "?"}</div>`; };
  const bilderLaden = urls => Promise.all(urls.map(u => new Promise(ok => { const i = new Image(); i.onload = i.onerror = () => ok(); i.src = u; })));
  let uhr = null;
  const uhrStopp = () => { clearInterval(uhr); uhr = null; };

  function schliessen() {
    if (document.documentElement.classList.contains("widget-modus")) return;   // im Widget bleibt das Angeln offen
    uhrStopp(); try { ksp.stopp?.(); } catch {} ksp.stopp = null; fenster.classList.remove("offen"); document.body.style.overflow = "";
    if (typeof mlTrennenExtern === "function") mlTrennenExtern();
    removeEventListener("resize", solLayout);
  }
  fenster.querySelector("[data-ksp-zu]").addEventListener("click", schliessen);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && fenster.classList.contains("offen")) { e.stopImmediatePropagation(); schliessen(); } }, true);

  async function kspielOeffnen(art, opt = {}) {
    try { ksp.stopp?.(); } catch {} ksp.stopp = null; uhrStopp();
    ksp.art = art; fenster.classList.add("offen"); document.body.style.overflow = "hidden";
    fenster.classList.toggle("ksp-sol", art === "solitaer");
    titel.textContent = {memory: "🧠 Memory", solitaer: "♠ Karten-Solitär", slots: "🎰 Slotmaschine", rad: "🎡 Tagesrad", angeln: "🎣 Angeln mit der Katze"}[art] || "Kartenspiele";
    inhalt.innerHTML = '<p class="info">Lädt …</p>';
    try { await gLaden(); if (art === "solitaer") await dDatenLaden(); }
    catch { inhalt.innerHTML = '<p class="info">Die Karten konnten nicht geladen werden.</p>'; return; }
    art === "memory" ? memStart() : art === "slots" ? slotStart() : art === "rad" ? trStart() : art === "angeln" ? anStart(opt?.seite) : solStart();
  }
  window.kspielOeffnen = kspielOeffnen;

  // =====================================================================
  // MEMORY – nur Babachu-Originale, die man besitzt; vorne nur das Kartenbild
  // =====================================================================
  const MEM_STUFEN = [
    {id: "leicht", n: "Leicht", paare: 6, spalten: 4, lohn: 10},
    {id: "mittel", n: "Mittel", paare: 8, spalten: 4, lohn: 15},
    {id: "schwer", n: "Schwer", paare: 12, spalten: 6, lohn: 25},
    {id: "profi", n: "Profi", paare: 15, spalten: 6, lohn: 35}
  ];
  const mem = {};
  const memEigene = () => { const s = gStand(); return g.karten.filter(k => k.quelle === "ORIG" && k.bild && (s.karten[k.id] || 0) > 0); };

  function memStart() {
    uhrStopp();
    const eigene = memEigene(), rek = lsGet("memoryRekord", {}), rest = lohnRest("memory");
    const min = MEM_STUFEN[0].paare, online = mem.modus === "online";
    if (eigene.length < min) {
      inhalt.innerHTML = `<div class="ksp-start ksp-gesperrt"><div class="ksp-schloss">🔒</div>
        <h3>Memory ist noch gesperrt</h3>
        <p>Memory spielt man mit den Bildern deiner <b>Babachu-Originale</b>. Du brauchst mindestens <b>${min} verschiedene</b> davon – du hast <b>${eigene.length}</b>.</p>
        <div class="ksp-balken"><i style="width:${Math.round(eigene.length / min * 100)}%"></i></div>
        <p class="info">Originale gibt es in jedem Booster – vor allem ab „Selten“.${mem.einladen ? " Darum kannst du gerade auch nicht online spielen." : ""}</p></div>`;
      mem.einladen = null; return;
    }
    const bil = lsGet("memoryLive", {s: 0, n: 0, r: 0});
    const stufenKnoepfe = attr => MEM_STUFEN.map(st => {
      const frei = online || eigene.length >= st.paare, r = rek[st.id];
      return `<button type="button" class="ksp-stufe" ${attr}="${st.id}" ${frei ? "" : "disabled"}>
        <b>${st.n}</b><small>${st.paare} Paare</small>
        <span>${online ? "Gewinner bekommt" : frei ? (r ? `🏆 ${r.zuege} Züge · ${zeit(r.sek)}` : "Noch kein Rekord") : `🔒 ab ${st.paare} Originalen`}</span>
        <em>+${st.lohn} ✨</em></button>`; }).join("");
    inhalt.innerHTML = `<div class="ksp-start">
      <div class="ksp-modus" role="tablist"><button type="button" role="tab" data-mem-modus="allein" aria-selected="${!online}">🧠 Allein</button><button type="button" role="tab" data-mem-modus="online" aria-selected="${online}">👥 Online</button></div>
      ${online ? `
        ${mem.einladen ? `<h3 class="ksp-titel">Gegen ${esc(mem.einladen.name)} – wähle die Stufe</h3>` : ""}
        <p>Ihr deckt abwechselnd auf. Wer ein Paar findet, ist nochmal dran – wer am Ende mehr Paare hat, gewinnt. Die Bilder kommen aus den Originalen von <b>euch beiden</b>.</p>
        <div class="ksp-stufen">${stufenKnoepfe("data-ml-host")}</div>
        ${mem.einladen ? '<div class="ksp-knoepfe"><button type="button" class="ksp-knopf" data-ml-einladen-ab>Abbrechen</button></div>' : `
        <div class="ksp-beitreten"><span>Code bekommen?</span><input id="mlCode" maxlength="6" placeholder="CODE" autocomplete="off" aria-label="Raumcode"><button type="button" class="ksp-knopf haupt" data-ml-beitreten>Beitreten</button></div>
        <p class="info">Oder fordere Freunde direkt aus deiner Freundesliste heraus.</p>`}
        <p class="info">Online-Bilanz: ${bil.s} Siege · ${bil.r} Unentschieden · ${bil.n} Niederlagen</p>`
      : `<p>Finde alle Paare! Die Bilder stammen aus deinen <b>${eigene.length} Babachu-Originalen</b>.</p>
        <div class="ksp-stufen">${stufenKnoepfe("data-mem")}</div>`}
      <p class="info">${rest ? `Heute gibt es noch ${rest}× Sternenstaub für einen Sieg.` : "Für heute gab es schon genug Sternenstaub – Rekorde und Bilanz zählen trotzdem!"}</p></div>`;
    const code = document.getElementById("mlCode");
    code?.addEventListener("input", () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); });
    code?.addEventListener("keydown", e => { if (e.key === "Enter") inhalt.querySelector("[data-ml-beitreten]")?.click(); });
  }

  // =====================================================================
  // MEMORY ONLINE – direkte Verbindung (PeerJS) wie beim Song-Quiz. Der Host rechnet, der Gast schickt nur Klicks.
  // =====================================================================
  const ML_PEER = "babachu38-mem-";
  const ml = {peer: null, conn: null, rolle: null, code: "", laeuft: false, namen: ["", ""], ids: [], gefunden: [], punkte: [0, 0], dran: 0, offen: [], sperre: false, nochmal: [false, false], zuletzt: 0, stufe: null, gastOrig: []};
  const mlIch = () => ml.rolle === "host" ? 0 : 1;
  const mlName = () => (typeof fName === "function" && fName()) || (ml.rolle === "host" ? "Host" : "Gast");
  const mlOrigOk = id => { const k = g.nachId[id]; return !!(k && k.quelle === "ORIG" && k.bild); };
  function mlTrennen() {
    ml.laeuft = false; clearTimeout(ml.timer);
    try { ml.conn?.close(); } catch {} try { ml.peer?.destroy(); } catch {}
    ml.conn = null; ml.peer = null;
  }
  function mlWarte(html) {
    uhrStopp();
    inhalt.innerHTML = `<div class="ksp-start">${html}<div class="ksp-knoepfe"><button type="button" class="ksp-knopf" data-ml-abbruch>Abbrechen</button></div></div>`;
  }
  function mlFehler(text) { mlTrennen(); mem.modus = "online"; memStart(); const b = document.createElement("div"); b.className = "ksp-hinweis"; b.innerHTML = text; inhalt.prepend(b); }
  async function mlHosten(stufeId, senden) {
    mem.einladen = null;
    const st = MEM_STUFEN.find(x => x.id === stufeId) || MEM_STUFEN[1];
    mlWarte("<p>Verbinde …</p>");
    try { await dPeerLaden(); } catch { mlFehler("Online-Spiele konnten nicht geladen werden. Prüf deine Internetverbindung."); return; }
    mlTrennen();
    const code = dCodeNeu(), peer = new Peer(ML_PEER + code);
    Object.assign(ml, {peer, rolle: "host", code, stufe: st});
    peer.on("open", () => {
      mlWarte(`<h3 class="ksp-titel">Raum erstellt · ${st.n} (${st.paare} Paare)</h3>
        <p>${senden ? "Einladung ist verschickt – warte auf deinen Freund …" : "Schick diesen Code deinem Gegner:"}</p>
        ${senden ? "" : `<div class="ksp-code">${code}</div><div class="ksp-knoepfe"><button type="button" class="ksp-knopf" data-ml-kopie="${code}">Code kopieren</button></div>`}
        <p class="info">Warte auf Gegner …</p>`);
      senden?.(code, `${st.n} · ${st.paare} Paare`);
    });
    peer.on("error", e => { if (ml.peer !== peer) return; if (e.type === "unavailable-id") mlHosten(stufeId, senden); else if (!ml.laeuft) mlFehler("Verbindungsfehler: " + esc(e.type || e.message || "")); });
    peer.on("connection", conn => {
      if (ml.conn) { conn.on("open", () => { conn.send({t: "voll"}); setTimeout(() => conn.close(), 500); }); return; }
      ml.conn = conn; mlVerbindung(conn);
    });
  }
  async function mlBeitreten(code) {
    mem.einladen = null; mem.modus = "online";
    if (memEigene().length < MEM_STUFEN[0].paare) { memStart(); return; }
    mlWarte("<p>Verbinde …</p>");
    try { await dPeerLaden(); } catch { mlFehler("Online-Spiele konnten nicht geladen werden. Prüf deine Internetverbindung."); return; }
    mlTrennen();
    const peer = new Peer(); Object.assign(ml, {peer, rolle: "gast", code});
    peer.on("open", () => { const conn = peer.connect(ML_PEER + code, {reliable: true}); ml.conn = conn; mlVerbindung(conn); mlWarte(`<p>Verbinde mit Raum <b>${esc(code)}</b> …</p>`); });
    peer.on("error", e => { if (ml.peer !== peer || ml.laeuft) return; mlFehler(e.type === "peer-unavailable" ? `Raum „${esc(code)}“ gibt es nicht (mehr). Code richtig?` : "Verbindungsfehler: " + esc(e.type || e.message || "")); });
  }
  function mlVerbindung(conn) {
    conn.on("open", () => { ml.zuletzt = Date.now(); if (ml.rolle === "gast") conn.send({t: "hallo", name: mlName(), orig: memEigene().map(k => k.id).slice(0, 300)}); });
    conn.on("data", d => {
      if (!d || typeof d !== "object" || conn !== ml.conn) return;
      ml.zuletzt = Date.now();
      if (d.t === "ping") return;
      if (ml.rolle === "host") {
        if (d.t === "hallo" && !ml.laeuft) {
          ml.namen = [mlName(), String(d.name || "Gast").slice(0, 20)];
          ml.gastOrig = [...new Set((Array.isArray(d.orig) ? d.orig : []).filter(x => typeof x === "string" && mlOrigOk(x)))].slice(0, 300);
          mlSpielStarten();
        } else if (d.t === "zug" && ml.laeuft) mlAufdecken(1, Math.floor(+d.i));
        else if (d.t === "nochmal") { ml.nochmal[1] = true; mlNochmalPruefen(); }
      } else {
        if (d.t === "voll") mlFehler("Der Raum ist schon voll.");
        else if (d.t === "start") mlStartErhalten(d);
        else if (d.t === "auf" && ml.laeuft) mlZeigeAuf(Math.floor(+d.i));
        else if (d.t === "paar" && ml.laeuft) mlZeigePaar(Math.floor(+d.a), Math.floor(+d.b), d.wer ? 1 : 0);
        else if (d.t === "zu" && ml.laeuft) mlZeigeZu(Math.floor(+d.a), Math.floor(+d.b), d.dran ? 1 : 0);
        else if (d.t === "ende" && ml.laeuft) mlEnde();
        else if (d.t === "nochmal") { ml.nochmal[0] = true; const b = inhalt.querySelector("[data-ml-nochmal]"); if (b && !b.disabled) b.textContent = "Revanche annehmen"; }
      }
    });
    const weg = () => {
      if (conn !== ml.conn) return;
      const lief = ml.laeuft, wer = ml.namen[1 - mlIch()] || "deinem Gegner"; ml.conn = null;
      const b = inhalt.querySelector("[data-ml-nochmal]"); if (b) { b.disabled = true; b.textContent = "Gegner ist weg"; }
      if (lief) mlFehler(`Die Verbindung zu ${esc(wer)} ist abgebrochen.`);
      else if (!ml.ids.length) mlFehler("Die Verbindung ist abgebrochen.");
    };
    conn.on("close", weg); conn.on("error", weg);
  }
  setInterval(() => {
    if (!ml.conn) return;
    if (ml.conn.open) try { ml.conn.send({t: "ping"}); } catch {}
    if (ml.zuletzt && Date.now() - ml.zuletzt > 20000) { const c = ml.conn; try { c.close(); } catch {} if (ml.conn === c) { ml.conn = null; if (ml.laeuft || !ml.ids.length) mlFehler("Die Verbindung ist abgebrochen."); } }
  }, 4000);
  const mlSenden = d => { if (ml.conn?.open) try { ml.conn.send(d); } catch {} };

  // Host: Karten aus beiden Sammlungen abwechselnd ziehen
  function mlSpielStarten() {
    const meine = mischen(memEigene().map(k => k.id)), seine = mischen(ml.gastOrig), alle = new Set([...meine, ...seine]);
    let st = ml.stufe;
    if (alle.size < st.paare) st = [...MEM_STUFEN].reverse().find(x => x.paare <= alle.size) || MEM_STUFEN[0];
    const wahl = [], drin = new Set();
    for (let i = 0; wahl.length < st.paare && i < meine.length + seine.length; i++) {
      for (const quelle of i % 2 ? [seine, meine] : [meine, seine]) {
        const id = quelle.find(x => !drin.has(x)); if (id && wahl.length < st.paare) { drin.add(id); wahl.push(id); break; }
      }
    }
    Object.assign(ml, {stufe: st, ids: mischen([...wahl, ...wahl]), gefunden: [], punkte: [0, 0], dran: Math.random() < .5 ? 0 : 1, offen: [], sperre: false, nochmal: [false, false], laeuft: true});
    mlSenden({t: "start", ids: ml.ids, namen: ml.namen, stufe: st.id, dran: ml.dran});
    mlBrett();
  }
  function mlStartErhalten(d) {
    const ids = Array.isArray(d.ids) ? d.ids.slice(0, 30) : [], st = MEM_STUFEN.find(x => x.id === d.stufe);
    const zaehl = {}; ids.forEach(x => zaehl[x] = (zaehl[x] || 0) + 1);
    if (!st || ids.length !== st.paare * 2 || !ids.every(x => typeof x === "string" && mlOrigOk(x) && zaehl[x] === 2)) { mlFehler("Das Spiel konnte nicht gestartet werden (andere Kartenversion?). Ladet beide die Seite neu."); return; }
    Object.assign(ml, {stufe: st, ids, gefunden: [], punkte: [0, 0], dran: d.dran ? 1 : 0, offen: [], sperre: false, nochmal: [false, false], laeuft: true,
      namen: [String(d.namen?.[0] || "Host").slice(0, 20), mlName()]});
    mlBrett();
  }
  async function mlBrett() {
    inhalt.innerHTML = '<p class="info">Mischt …</p>';
    await bilderLaden([...new Set(ml.ids)].map(id => g.nachId[id].bild));
    if (!ml.laeuft) return;
    const rueck = rueckKlein();
    inhalt.innerHTML = `<div class="ml-kopf" id="mlKopf"></div>
      <div class="mem-feld ml-feld" style="--sp:${ml.stufe.spalten}">${ml.ids.map((id, i) => `<button type="button" class="mem-karte" data-ml-i="${i}" aria-label="Verdeckte Karte">
        <span class="mem-innen"><span class="mem-vorne"><img src="${esc(g.nachId[id].bild)}" alt="" draggable="false"></span><span class="mem-hinten">${rueck}</span></span></button>`).join("")}</div>`;
    ml.offen.forEach(mlZeigeAuf);
    ml.gefunden.forEach((w, i) => { if (w != null) inhalt.querySelector(`[data-ml-i="${i}"]`)?.classList.add("auf", "gepaart", w === mlIch() ? "von-mir" : "von-ihm"); });
    mlKopf();
  }
  function mlKopf() {
    const k = document.getElementById("mlKopf"); if (!k) return;
    const ich = mlIch(), meinZug = ml.dran === ich;
    k.className = "ml-kopf" + (meinZug ? " ich-dran" : "");
    k.innerHTML = `<div class="ml-sp ich${meinZug ? " dran" : ""}"><b>${esc(ml.namen[ich])}</b><span>${ml.punkte[ich]}</span></div>
      <div class="ml-mitte">${ml.laeuft ? (meinZug ? "Du bist dran!" : `${esc(ml.namen[1 - ich])} ist dran …`) : "Spiel vorbei"}<small>${ml.stufe.n} · ${ml.gefunden.filter(x => x != null).length / 2}/${ml.stufe.paare} Paare</small></div>
      <div class="ml-sp er${!meinZug ? " dran" : ""}"><span>${ml.punkte[1 - ich]}</span><b>${esc(ml.namen[1 - ich])}</b></div>`;
  }
  // Klick auf eine Karte
  function mlKlick(i) {
    if (!ml.laeuft || ml.sperre || ml.dran !== mlIch() || ml.gefunden[i] != null || ml.offen.includes(i) || ml.offen.length >= 2) return;
    if (ml.rolle === "host") mlAufdecken(0, i); else mlSenden({t: "zug", i});
  }
  // Host: Spiellogik
  function mlAufdecken(wer, i) {
    if (!ml.laeuft || ml.sperre || wer !== ml.dran || !(i >= 0 && i < ml.ids.length) || ml.gefunden[i] != null || ml.offen.includes(i) || ml.offen.length >= 2) return;
    ml.offen.push(i); mlSenden({t: "auf", i}); mlZeigeAuf(i);
    if (ml.offen.length < 2) return;
    const [a, b] = ml.offen;
    if (ml.ids[a] === ml.ids[b]) {
      ml.offen = []; ml.gefunden[a] = ml.gefunden[b] = wer; ml.punkte[wer]++;
      mlSenden({t: "paar", a, b, wer}); mlZeigePaar(a, b, wer, true);
      if (ml.gefunden.filter(x => x != null).length === ml.ids.length) { ml.timer = setTimeout(() => { mlSenden({t: "ende"}); mlEnde(); }, 900); }
    } else {
      ml.sperre = true;
      ml.timer = setTimeout(() => { ml.offen = []; ml.sperre = false; ml.dran = 1 - ml.dran; mlSenden({t: "zu", a, b, dran: ml.dran}); mlZeigeZu(a, b, ml.dran, true); }, 1100);
    }
  }
  // Anzeige (Host und Gast)
  function mlZeigeAuf(i) {
    if (ml.rolle === "gast" && !ml.offen.includes(i)) ml.offen.push(i);
    const k = inhalt.querySelector(`[data-ml-i="${i}"]`); if (!k) return;
    k.classList.add("auf"); k.classList.toggle("von-ihm-auf", ml.dran !== mlIch()); k.setAttribute("aria-label", g.nachId[ml.ids[i]]?.titel || "Karte");
  }
  function mlZeigePaar(a, b, wer, schonGezaehlt) {
    if (!schonGezaehlt) { ml.gefunden[a] = ml.gefunden[b] = wer; ml.punkte[wer]++; ml.offen = []; }
    setTimeout(() => [a, b].forEach(i => inhalt.querySelector(`[data-ml-i="${i}"]`)?.classList.add("gepaart", wer === mlIch() ? "von-mir" : "von-ihm")), 260);
    mlKopf();
  }
  function mlZeigeZu(a, b, dran, schonGemacht) {
    if (!schonGemacht) { ml.offen = []; ml.dran = dran; }
    [a, b].forEach(i => { const k = inhalt.querySelector(`[data-ml-i="${i}"]`); if (k) { k.classList.remove("auf", "von-ihm-auf"); k.setAttribute("aria-label", "Verdeckte Karte"); } });
    mlKopf();
  }
  function mlEnde() {
    if (!ml.laeuft) return;
    ml.laeuft = false; mlKopf();
    const ich = mlIch(), meine = ml.punkte[ich], seine = ml.punkte[1 - ich], sieg = meine > seine, remis = meine === seine;
    const bil = lsGet("memoryLive", {s: 0, n: 0, r: 0}); if (sieg) bil.s++; else if (remis) bil.r++; else bil.n++; lsSet("memoryLive", bil);
    const lohn = sieg ? lohnGeben("memory", ml.stufe.lohn) : 0;
    if (lohn) meldung(`+${lohn} ✨ Sternenstaub`, {icon: "🧠", titel: "Memory-Sieg!"});
    const box = document.createElement("div"); box.className = "ksp-sieg";
    box.innerHTML = `<h3>${sieg ? "Du gewinnst! 🎉" : remis ? "Unentschieden!" : `${esc(ml.namen[1 - ich])} gewinnt`}</h3>
      <p class="ml-endstand"><b>${meine}</b> : <b>${seine}</b> Paare</p>
      <p>${sieg ? (lohn ? `+${lohn} ✨ Sternenstaub` : "Heute kein Sternenstaub mehr – morgen wieder!") : `Bilanz: ${bil.s} S · ${bil.r} U · ${bil.n} N`}</p>
      <div class="ksp-knoepfe"><button type="button" class="ksp-knopf haupt" data-ml-nochmal${ml.conn ? "" : " disabled"}>Revanche</button><button type="button" class="ksp-knopf" data-ml-raus>Zur Auswahl</button></div>`;
    inhalt.appendChild(box);
  }
  function mlNochmalPruefen() {
    const b = inhalt.querySelector("[data-ml-nochmal]");
    if (ml.nochmal[1] && !ml.nochmal[0] && b && !b.disabled) b.textContent = "Revanche annehmen";
    if (ml.nochmal[0] && ml.nochmal[1]) mlSpielStarten();
  }
  // Einladung über die Freundesliste
  window.kspMemEinladen = async (senden, name) => {
    await kspielOeffnen("memory");
    mem.modus = "online"; mem.einladen = {senden, name: String(name || "Freund")}; memStart();
  };
  window.kspMemBeitreten = async code => { await kspielOeffnen("memory"); mlBeitreten(code); };
  mlTrennenExtern = () => { mlTrennen(); mem.einladen = null; };
  window.kspTun = () => ksp.art === "rad" ? "dreht am Tagesrad" : ksp.art === "angeln" ? "angelt mit der Katze" : ksp.art === "slots" ? "dreht an der Slotmaschine" : ksp.art === "solitaer" ? "spielt Karten-Solitär" : ml.laeuft ? `spielt Memory gegen ${ml.namen[1 - mlIch()] || "jemanden"}` : "spielt Memory";

  async function memSpiel(stufeId) {
    const st = MEM_STUFEN.find(x => x.id === stufeId), wahl = mischen(memEigene()).slice(0, st.paare);
    inhalt.innerHTML = '<p class="info">Mischt …</p>';
    await bilderLaden(wahl.map(k => k.bild));
    Object.assign(mem, {st, karten: mischen([...wahl, ...wahl]), offen: [], gefunden: 0, zuege: 0, sek: 0, gestartet: false, sperre: false});
    const rueck = rueckKlein();
    inhalt.innerHTML = `<div class="ksp-leiste"><span>Züge <b id="memZuege">0</b></span><span>Zeit <b id="memZeit">0:00</b></span><span>Paare <b id="memPaare">0/${st.paare}</b></span>
        <button type="button" class="ksp-knopf" data-mem-neu>↻ Neu</button><button type="button" class="ksp-knopf" data-mem-zurueck>Stufen</button></div>
      <div class="mem-feld" style="--sp:${st.spalten}">${mem.karten.map((k, i) => `<button type="button" class="mem-karte" data-i="${i}" aria-label="Verdeckte Karte">
        <span class="mem-innen"><span class="mem-vorne"><img src="${esc(k.bild)}" alt="" draggable="false"></span><span class="mem-hinten">${rueck}</span></span></button>`).join("")}</div>`;
  }

  function memKlick(knopf) {
    const i = +knopf.dataset.i;
    if (mem.sperre || knopf.classList.contains("auf") || mem.offen.includes(i)) return;
    if (!mem.gestartet) { mem.gestartet = true; uhr = setInterval(() => { mem.sek++; const z = document.getElementById("memZeit"); if (z) z.textContent = zeit(mem.sek); }, 1000); }
    knopf.classList.add("auf"); knopf.setAttribute("aria-label", mem.karten[i].titel);
    mem.offen.push(i);
    if (mem.offen.length < 2) return;
    mem.zuege++; document.getElementById("memZuege").textContent = mem.zuege;
    const [a, b] = mem.offen, ka = inhalt.querySelector(`.mem-karte[data-i="${a}"]`), kb = inhalt.querySelector(`.mem-karte[data-i="${b}"]`);
    mem.offen = [];
    if (mem.karten[a].id === mem.karten[b].id) {
      mem.gefunden++;
      setTimeout(() => { ka.classList.add("gepaart"); kb.classList.add("gepaart"); }, 260);
      document.getElementById("memPaare").textContent = `${mem.gefunden}/${mem.st.paare}`;
      if (mem.gefunden === mem.st.paare) setTimeout(memSieg, 700);
    } else {
      mem.sperre = true;
      setTimeout(() => { ka.classList.remove("auf"); kb.classList.remove("auf"); ka.setAttribute("aria-label", "Verdeckte Karte"); kb.setAttribute("aria-label", "Verdeckte Karte"); mem.sperre = false; }, 850);
    }
  }

  function memSieg() {
    uhrStopp();
    const rek = lsGet("memoryRekord", {}), alt = rek[mem.st.id];
    const neu = !alt || mem.zuege < alt.zuege || (mem.zuege === alt.zuege && mem.sek < alt.sek);
    if (neu) { rek[mem.st.id] = {zuege: mem.zuege, sek: mem.sek}; lsSet("memoryRekord", rek); }
    const lohn = lohnGeben("memory", mem.st.lohn);
    if (lohn) meldung(`+${lohn} ✨ Sternenstaub`, {icon: "🧠", titel: "Memory geschafft!"});
    const box = document.createElement("div"); box.className = "ksp-sieg";
    box.innerHTML = `<h3>🎉 Alle Paare gefunden!</h3><p>${mem.zuege} Züge · ${zeit(mem.sek)}${neu ? " · <b>Neuer Rekord!</b>" : ""}</p>
      <p>${lohn ? `+${lohn} ✨ Sternenstaub` : "Heute kein Sternenstaub mehr – morgen wieder!"}</p>
      <div class="ksp-knoepfe"><button type="button" class="ksp-knopf haupt" data-mem-neu>Nochmal</button><button type="button" class="ksp-knopf" data-mem-zurueck>Andere Stufe</button></div>`;
    inhalt.appendChild(box);
  }

  // =====================================================================
  // KARTEN-SOLITÄR (Klondike)
  // Farben = Duell-Elemente: 🔥 Feuer & ☀ Licht sind „warm“ (rot), 💧 Wasser & 🌑 Finsternis „kalt“ (schwarz).
  // Pro Element 13 eigene Karten, nach Duell-Power sortiert: Ass = schwächste, König = stärkste.
  // =====================================================================
  const SOL_EL = ["feuer", "licht", "wasser", "finsternis"], WARM = new Set(["feuer", "licht"]);
  const RANG = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
  let sol = null;
  const solBrett = () => inhalt.querySelector(".sol-brett");

  // Pro Element: eigene Karten zuerst, fehlende werden mit anderen Karten dieses Elements aufgefüllt
  function solEigene() {
    const s = gStand(), eigen = Object.fromEntries(SOL_EL.map(e => [e, []])), fremd = Object.fromEntries(SOL_EL.map(e => [e, []]));
    for (const k of g.karten) {
      if (!k.bild) continue;
      const d = dDef(k.id); if (!d || !eigen[d.attr]) continue;
      (s.karten[k.id] > 0 ? eigen : fremd)[d.attr].push({k, d});
    }
    return {eigen, fremd};
  }

  const SP_LOHN = {1: 40, 2: 60, 4: 75};   // höchstens 75 ✨, einmal am Tag
  function solStart() {
    uhrStopp();
    const {eigen} = solEigene(), nEigen = SOL_EL.reduce((a, e) => a + Math.min(13, eigen[e].length), 0);
    const art = lsGet("solArt", "klondike"), spF = lsGet("spiderFarben", 1), rest = lohnRest("solitaer"), drei = lsGet("solDrei", false);
    const rek = art === "spider" ? lsGet("spiderRekord", {})[spF] : lsGet("solRekord", null);
    inhalt.innerHTML = `<div class="ksp-start">
      <div class="ksp-modus" role="tablist"><button type="button" role="tab" data-sol-art="klondike" aria-selected="${art === "klondike"}">♠ Klondike</button><button type="button" role="tab" data-sol-art="spider" aria-selected="${art === "spider"}">🕷 Spider</button></div>
      ${art === "spider" ? `
        <p>Spider mit <b>104 Karten</b> auf 10 Stapeln. Lege Karten absteigend an – egal welches Element. Bewegen lassen sich aber nur Reihen <b>eines</b> Elements. Eine komplette Reihe von <b>König bis Ass</b> in einem Element wird abgelegt.</p>
        <div class="sp-farben" role="group" aria-label="Anzahl Elemente">${[1, 2, 4].map(n => `<button type="button" data-sp-farben="${n}" aria-pressed="${n === spF}"><b>${n} ${n === 1 ? "Element" : "Elemente"}</b><small>${n === 1 ? "Leicht" : n === 2 ? "Mittel" : "Schwer"} · +${SP_LOHN[n]} ✨</small></button>`).join("")}</div>
        <p class="info">Hast du keinen Zug mehr, teilt „Austeilen“ eine neue Karte auf jeden Stapel aus (5× möglich, kein Stapel darf leer sein).</p>`
      : `<p>Klassisches Klondike mit deinen Karten. Lege die Karten absteigend und <b>abwechselnd warm und kalt</b> an:</p>
        <div class="sol-regel"><span class="warm">🔥 Feuer · ☀ Licht = warm</span><span class="kalt">💧 Wasser · 🌑 Finsternis = kalt</span></div>
        <p>Ziel: Alle vier Elemente von <b>Ass</b> (schwächste Karte) bis <b>König</b> (stärkste Karte) ablegen.</p>
        <label class="ksp-option"><input type="checkbox" id="solDrei" ${drei ? "checked" : ""}> Drei Karten ziehen (schwerer)</label>`}
      <p class="info">Der Rang hängt von der Duell-Power ab (Ass = schwächste, König = stärkste Karte), jede Partie mischt neu. ${nEigen >= 52 ? "Alle Karten kommen aus deiner Sammlung." : `${nEigen} von 52 Karten kommen aus deiner Sammlung, der Rest wird aufgefüllt.`}</p>
      <div class="ksp-knoepfe"><button type="button" class="ksp-knopf haupt" data-sol-neu>Spiel starten</button>${sol && !sol.fertig && (sol.art || "klondike") === art ? '<button type="button" class="ksp-knopf" data-sol-weiter>Weiterspielen</button>' : ""}</div>
      <p class="info">${rek ? `🏆 Bestzeit ${zeit(rek.sek)} · ${rek.zuege} Züge · ` : ""}${rest ? `Für deinen ersten Sieg heute gibt es Sternenstaub (${art === "spider" ? `${SP_LOHN[spF]}` : "60"} ✨, einmal am Tag).` : "Heute gab es schon Sternenstaub – morgen wieder! Rekorde zählen trotzdem."}</p></div>`;
  }

  function solNeu() {
    if (lsGet("solArt", "klondike") === "spider") return spiderNeu();
    const {eigen, fremd} = solEigene(), karten = {};
    let n = 0;
    for (const e of SOL_EL) {
      [...mischen(eigen[e]), ...mischen(fremd[e])].slice(0, 13).sort((a, b) => a.d.atk - b.d.atk || a.d.leben - b.d.leben || a.k.titel.localeCompare(b.k.titel))
        .forEach(({k, d}, r) => { const id = "c" + n++; karten[id] = {id, k, d, el: e, rang: r + 1, warm: WARM.has(e)}; });
    }
    const ids = mischen(Object.keys(karten)), tab = [], offen = new Set();
    for (let i = 0; i < 7; i++) { tab.push(ids.splice(0, i + 1)); offen.add(tab[i][i]); }
    sol = {art: "klondike", spalten: 7, karten, stock: ids, waste: [], found: Object.fromEntries(SOL_EL.map(e => [e, []])), ablage: [], tab, offen, zuege: 0, sek: 0, verlauf: [], fertig: false, drei: lsGet("solDrei", false), gestartet: false};
    solAufbauen();
  }
  // Spider: 104 Karten = 8 Reihen à 13. Bei 1 Element 8×, bei 2 Elementen 4× (eins warm, eins kalt), bei 4 Elementen 2× jede Reihe.
  function spiderNeu() {
    const n = [1, 2, 4].includes(lsGet("spiderFarben", 1)) ? lsGet("spiderFarben", 1) : 1;
    const els = n === 4 ? SOL_EL : n === 2 ? [mischen(["feuer", "licht"])[0], mischen(["wasser", "finsternis"])[0]] : [mischen(SOL_EL)[0]];
    const {eigen, fremd} = solEigene(), karten = {};
    let z = 0;
    for (const e of els) {
      const reihe = [...mischen(eigen[e]), ...mischen(fremd[e])].slice(0, 13).sort((a, b) => a.d.atk - b.d.atk || a.d.leben - b.d.leben || a.k.titel.localeCompare(b.k.titel));
      for (let kopie = 0; kopie < 8 / n; kopie++) reihe.forEach(({k, d}, r) => { const id = "c" + z++; karten[id] = {id, k, d, el: e, rang: r + 1, warm: WARM.has(e)}; });
    }
    const ids = mischen(Object.keys(karten)), tab = [], offen = new Set();
    for (let i = 0; i < 10; i++) { tab.push(ids.splice(0, i < 4 ? 6 : 5)); offen.add(tab[i].at(-1)); }
    sol = {art: "spider", spalten: 10, farben: n, karten, stock: ids, waste: [], found: {}, ablage: [], tab, offen, zuege: 0, sek: 0, verlauf: [], fertig: false, gestartet: false};
    solAufbauen();
  }

  async function solAufbauen() {
    inhalt.innerHTML = '<p class="info">Mischt …</p>';
    await bilderLaden(Object.values(sol.karten).map(c => c.k.bild));
    const rueck = rueckKlein();
    inhalt.innerHTML = `<div class="ksp-leiste"><span>Züge <b id="solZuege">${sol.zuege}</b></span><span>Zeit <b id="solZeit">${zeit(sol.sek)}</b></span>
      <button type="button" class="ksp-knopf" data-sol-undo>↶ Zurück</button><button type="button" class="ksp-knopf" data-sol-auto hidden>⚡ Fertig legen</button>${sol.art === "spider" ? '<button type="button" class="ksp-knopf haupt" data-sp-austeilen>🂠 Austeilen <span id="spRest"></span></button>' : ""}
      <button type="button" class="ksp-knopf" data-sol-neu>↻ Neu</button><button type="button" class="ksp-knopf" data-sol-menue>Regeln</button></div>
      <div class="sol-brett${sol.art === "spider" ? " spider" : ""}">
        ${sol.art === "spider" ? `<div class="sol-platz" data-platz="stock"><span>🕷</span></div>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<div class="sol-platz" data-platz="a-${i}"><span>K→A</span></div>`).join("")}`
          : `<div class="sol-platz" data-platz="stock"><span>↻</span></div><div class="sol-platz leer-platz" data-platz="waste"></div>
        ${SOL_EL.map(e => `<div class="sol-platz" data-platz="f-${e}" style="--c:${D_ATTR[e].c}"><span>${D_ATTR[e].s}</span></div>`).join("")}`}
        ${Array.from({length: sol.spalten}, (_, i) => `<div class="sol-platz" data-platz="t-${i}"><span>${sol.art === "spider" ? "" : "K"}</span></div>`).join("")}
        ${Object.values(sol.karten).map(c => `<div class="sol-k ${c.warm ? "warm" : "kalt"}" data-id="${c.id}" style="--c:${D_ATTR[c.el].c}">
          <div class="sol-vorne"><img src="${esc(c.k.bild)}" alt="" draggable="false"><span class="sol-ecke"><b>${RANG[c.rang - 1]}</b><i>${D_ATTR[c.el].s}</i></span><span class="sol-ecke unten"><b>${RANG[c.rang - 1]}</b><i>${D_ATTR[c.el].s}</i></span></div>
          <div class="sol-hinten">${rueck}</div></div>`).join("")}
      </div>`;
    addEventListener("resize", solLayout);
    solLayout(true);
    if (sol.gestartet && !sol.fertig) solUhr();
  }

  function zuegeZeigen() { const z = document.getElementById("solZuege"); if (z) z.textContent = sol.zuege; }
  function solUhr() { uhrStopp(); uhr = setInterval(() => { sol.sek++; const z = document.getElementById("solZeit"); if (z) z.textContent = zeit(sol.sek); }, 1000); }

  // Positionen aller Karten berechnen (nur transform – das ist billig und lässt sich animieren)
  function solLayout(ohneAnimation) {
    const brett = solBrett(); if (!brett || !sol) return;
    const S = sol.spalten || 7, B = brett.clientWidth, gap = Math.max(3, Math.min(12, B * .015)), cw = Math.floor((B - gap * (S - 1)) / S), ch = Math.round(cw * 1.45);
    const zu = Math.max(6, Math.round(cw * .11));
    const y0 = ch + gap * 2, frei = Math.max(ch * 2, innerHeight - brett.getBoundingClientRect().top - y0 - ch - 16);
    brett.style.setProperty("--cw", cw + "px"); brett.style.setProperty("--ch", ch + "px");
    const x = i => i * (cw + gap), pos = {};
    sol.lay = {cw, ch, gap, y0};
    if (sol.art === "spider") sol.stock.forEach((id, i) => pos[id] = [x(0) + Math.floor(i / 10) * Math.round(cw * .06), 0, i]);
    else sol.stock.forEach((id, i) => pos[id] = [x(0), 0, i]);
    sol.ablage.forEach((reihe, j) => reihe.forEach((id, i) => pos[id] = [x(2 + j) - Math.round(cw * .55) * (j > 7 ? 0 : 0), 0, i]));
    const sicht = sol.drei ? 3 : 1, wl = sol.waste.length;
    sol.waste.forEach((id, i) => { const v = Math.max(0, i - (wl - sicht)); pos[id] = [x(1) + v * Math.round(cw * .22), 0, i]; });
    SOL_EL.forEach((e, j) => sol.found[e]?.forEach((id, i) => pos[id] = [x(3 + j), 0, i]));
    let maxH = 0;
    sol.tab.forEach((st, i) => {
      const nOff = st.filter(id => sol.offen.has(id)).length, nZu = st.length - nOff;
      let auf = Math.round(cw * .3);
      const h = nZu * zu + Math.max(0, nOff - 1) * auf;
      if (h > frei && nOff > 1) auf = Math.max(12, Math.floor((frei - nZu * zu) / (nOff - 1)));
      let y = y0;
      st.forEach((id, k) => { pos[id] = [x(i), y, k]; y += sol.offen.has(id) ? auf : zu; });
      maxH = Math.max(maxH, y - (st.length ? (sol.offen.has(st.at(-1)) ? auf : zu) : 0) + ch);
    });
    brett.style.height = Math.max(y0 + ch * 2, maxH) + 10 + "px";
    brett.querySelectorAll(".sol-platz").forEach(p => {
      const a = p.dataset.platz;
      const i = a === "stock" ? 0 : a === "waste" ? 1 : a.startsWith("f-") ? 3 + SOL_EL.indexOf(a.slice(2)) : a.startsWith("a-") ? 2 + +a.slice(2) : +a.slice(2);
      p.style.transform = `translate(${x(i)}px,${a.startsWith("t-") ? y0 : 0}px)`;
    });
    brett.classList.toggle("ohne-anim", !!ohneAnimation);
    for (const [id, [px, py, z]] of Object.entries(pos)) {
      const el = brett.querySelector(`.sol-k[data-id="${id}"]`); if (!el) continue;
      el.style.transform = `translate(${px}px,${py}px)`; el.style.zIndex = 10 + z;
      el.classList.toggle("offen", sol.offen.has(id));
    }
    if (ohneAnimation) requestAnimationFrame(() => brett.classList.remove("ohne-anim"));
    const auto = inhalt.querySelector("[data-sol-auto]");
    if (auto) auto.hidden = sol.art === "spider" || !(sol.stock.length === 0 && sol.waste.length === 0 && sol.tab.every(st => st.every(id => sol.offen.has(id))) && !sol.fertig);
    const rest = document.getElementById("spRest"); if (rest) { rest.textContent = `(${sol.stock.length / 10})`; rest.parentElement.disabled = !sol.stock.length; }
  }

  // ----- Regeln -----
  const oben = st => st[st.length - 1];
  const passtAufAblage = c => sol.found[c.el].length === c.rang - 1;
  function passtAufStapel(c, i) {
    const st = sol.tab[i];
    if (sol.art === "spider") { if (!st.length) return true; const t = sol.karten[oben(st)]; return sol.offen.has(t.id) && t.rang === c.rang + 1; }
    if (!st.length) return c.rang === 13;
    const t = sol.karten[oben(st)]; return sol.offen.has(t.id) && t.rang === c.rang + 1 && t.warm !== c.warm;
  }
  // Wo liegt die Karte? → {art, i, pos}
  function fundort(id) {
    if (sol.waste.includes(id)) return {art: "waste", pos: sol.waste.indexOf(id)};
    for (const e of SOL_EL) if (sol.found[e]?.includes(id)) return {art: "f", e, pos: sol.found[e].indexOf(id)};
    for (let i = 0; i < sol.tab.length; i++) { const p = sol.tab[i].indexOf(id); if (p >= 0) return {art: "t", i, pos: p}; }
    if (sol.ablage.some(r => r.includes(id))) return {art: "a"};
    return {art: "stock"};
  }
  // Welche Karten werden mitgenommen, wenn man diese greift? (null = darf man nicht)
  function greifbar(id) {
    const o = fundort(id);
    if (o.art === "waste") return o.pos === sol.waste.length - 1 ? [id] : null;
    if (o.art === "f") return o.pos === sol.found[o.e].length - 1 ? [id] : null;
    if (o.art === "t" && sol.offen.has(id)) {
      const run = sol.tab[o.i].slice(o.pos);
      if (sol.art === "spider") for (let k = 1; k < run.length; k++) { const a = sol.karten[run[k - 1]], b = sol.karten[run[k]]; if (b.el !== a.el || b.rang !== a.rang - 1) return null; }
      return run;
    }
    return null;
  }
  function merken() {
    sol.verlauf.push(JSON.stringify({stock: sol.stock, waste: sol.waste, found: sol.found, ablage: sol.ablage, tab: sol.tab, offen: [...sol.offen], zuege: sol.zuege}));
    if (sol.verlauf.length > 200) sol.verlauf.shift();
  }
  function starten() { if (!sol.gestartet) { sol.gestartet = true; solUhr(); } }
  function wegnehmen(o, n) {
    if (o.art === "waste") return sol.waste.splice(-n);
    if (o.art === "f") return sol.found[o.e].splice(-n);
    const st = sol.tab[o.i], weg = st.splice(o.pos);
    if (st.length) sol.offen.add(oben(st));   // darunterliegende Karte aufdecken
    return weg;
  }
  // Ziel: {art:"f"} oder {art:"t", i}
  function ziehen(id, ziel) {
    const mit = greifbar(id); if (!mit) return false;
    const c = sol.karten[id], o = fundort(id);
    if (ziel.art === "f") { if (mit.length !== 1 || o.art === "f" || !passtAufAblage(c)) return false; }
    else { if (o.art === "t" && o.i === ziel.i) return false; if (!passtAufStapel(c, ziel.i)) return false; }
    merken(); starten();
    const weg = wegnehmen(o, mit.length);
    if (ziel.art === "f") sol.found[c.el].push(...weg); else sol.tab[ziel.i].push(...weg);
    if (sol.art === "spider") spiderReihePruefen(ziel.i);
    sol.zuege++; zuegeZeigen();
    solLayout(); pruefeSieg();
    return true;
  }
  function vomStapelZiehen() {
    if (sol.art === "spider") return spiderAusteilen();
    merken(); starten();
    if (!sol.stock.length) {
      if (!sol.waste.length) { sol.verlauf.pop(); return; }
      sol.stock = sol.waste.reverse(); sol.waste = [];
      sol.stock.forEach(id => sol.offen.delete(id));
    } else {
      const n = Math.min(sol.drei ? 3 : 1, sol.stock.length);
      for (let i = 0; i < n; i++) { const id = sol.stock.pop(); sol.offen.add(id); sol.waste.push(id); }
    }
    sol.zuege++; zuegeZeigen();
    solLayout();
  }
  function rueckgaengig() {
    const v = sol.verlauf.pop(); if (!v) return;
    const s = JSON.parse(v);
    Object.assign(sol, {stock: s.stock, waste: s.waste, found: s.found, ablage: s.ablage || [], tab: s.tab, offen: new Set(s.offen), zuege: s.zuege});
    zuegeZeigen();
    solLayout();
  }
  // Antippen: automatisch an die beste Stelle legen
  function automatisch(id) {
    const c = sol.karten[id], mit = greifbar(id); if (!mit) return false;
    if (sol.art === "spider") {
      const o = fundort(id), andere = sol.tab.map((_, i) => i).filter(i => i !== o.i);
      const gleich = andere.filter(i => sol.tab[i].length && sol.karten[oben(sol.tab[i])].el === c.el && passtAufStapel(c, i));
      const fremd = andere.filter(i => sol.tab[i].length && passtAufStapel(c, i));
      const leer = o.pos > 0 ? andere.filter(i => !sol.tab[i].length) : [];
      for (const i of [...gleich, ...fremd, ...leer]) if (ziehen(id, {art: "t", i})) return true;
      return false;
    }
    if (mit.length === 1 && ziehen(id, {art: "f"})) return true;
    const o = fundort(id), reihen = [0, 1, 2, 3, 4, 5, 6].filter(i => !(o.art === "t" && o.i === i));
    const voll = reihen.filter(i => sol.tab[i].length), leer = reihen.filter(i => !sol.tab[i].length);
    if (o.art === "t" && o.pos === 0 && c.rang === 13) return false;   // König schon unten – nicht sinnlos verschieben
    for (const i of [...voll, ...leer]) if (passtAufStapel(c, i) && ziehen(id, {art: "t", i})) return true;
    return false;
  }
  function wackeln(id) { const el = solBrett()?.querySelector(`.sol-k[data-id="${id}"]`); if (!el) return; el.classList.remove("wackel"); void el.offsetWidth; el.classList.add("wackel"); }
  function autoFertig() {
    const schritt = () => {
      for (const e of SOL_EL) {
        const kandidaten = [...sol.waste.slice(-1), ...sol.tab.map(oben).filter(Boolean)];
        for (const id of kandidaten) if (ziehen(id, {art: "f"})) { if (!sol.fertig) setTimeout(schritt, 90); return; }
      }
    };
    schritt();
  }
  // Spider: fertige Reihe König→Ass eines Elements ablegen
  function spiderReihePruefen(i) {
    const st = sol.tab[i]; if (st.length < 13) return;
    const reihe = st.slice(-13), el = sol.karten[reihe[0]].el;
    if (!reihe.every((id, k) => sol.offen.has(id) && sol.karten[id].el === el && sol.karten[id].rang === 13 - k)) return;
    st.splice(-13); sol.ablage.push(reihe.reverse());
    if (st.length) sol.offen.add(oben(st));
    setTimeout(() => { const b = solBrett(); if (b) { const p = b.querySelector(`[data-platz="a-${sol.ablage.length - 1}"]`); p?.classList.add("blitz"); } }, 50);
  }
  function spiderAusteilen() {
    if (!sol.stock.length || sol.fertig) return;
    if (sol.tab.some(st => !st.length)) { inhalt.querySelector("[data-sp-austeilen]")?.classList.add("wackel"); setTimeout(() => inhalt.querySelector("[data-sp-austeilen]")?.classList.remove("wackel"), 400); meldung("Erst jeden leeren Stapel belegen, dann austeilen.", {icon: "🕷"}); return; }
    merken(); starten();
    for (let i = 0; i < 10; i++) { const id = sol.stock.pop(); sol.offen.add(id); sol.tab[i].push(id); }
    for (let i = 0; i < 10; i++) spiderReihePruefen(i);
    sol.zuege++; zuegeZeigen(); solLayout(); pruefeSieg();
  }
  function pruefeSieg() {
    if (sol.fertig || (sol.art === "spider" ? sol.ablage.length < 8 : SOL_EL.some(e => sol.found[e].length < 13))) return;
    sol.fertig = true; uhrStopp();
    let neu, lohn;
    if (sol.art === "spider") {
      const alle = lsGet("spiderRekord", {}), rek = alle[sol.farben]; neu = !rek || sol.sek < rek.sek;
      if (neu) { alle[sol.farben] = {sek: sol.sek, zuege: sol.zuege}; lsSet("spiderRekord", alle); }
      lohn = lohnGeben("solitaer", SP_LOHN[sol.farben] || 40);
    } else {
      const rek = lsGet("solRekord", null); neu = !rek || sol.sek < rek.sek;
      if (neu) lsSet("solRekord", {sek: sol.sek, zuege: sol.zuege});
      lohn = lohnGeben("solitaer", 60);
    }
    if (lohn) meldung(`+${lohn} ✨ Sternenstaub`, {icon: "♠", titel: "Solitär gewonnen!"});
    solBrett()?.classList.add("gewonnen");
    const box = document.createElement("div"); box.className = "ksp-sieg";
    box.innerHTML = `<h3>🎉 Gewonnen!</h3><p>${sol.zuege} Züge · ${zeit(sol.sek)}${neu ? " · <b>Neue Bestzeit!</b>" : ""}</p>
      <p>${lohn ? `+${lohn} ✨ Sternenstaub` : "Heute kein Sternenstaub mehr – morgen wieder!"}</p>
      <div class="ksp-knoepfe"><button type="button" class="ksp-knopf haupt" data-sol-neu>Neues Spiel</button></div>`;
    inhalt.appendChild(box);
  }

  // ----- Ziehen mit Maus/Finger -----
  let zug = null;
  inhalt.addEventListener("pointerdown", e => {
    if (ksp.art !== "solitaer" || !sol || sol.fertig) return;
    const k = e.target.closest(".sol-k"); if (!k || e.button > 0) return;
    const mit = greifbar(k.dataset.id); if (!mit) return;
    const brett = solBrett(), r = brett.getBoundingClientRect();
    zug = {id: k.dataset.id, mit, x0: e.clientX, y0: e.clientY, los: false, els: mit.map(id => brett.querySelector(`.sol-k[data-id="${id}"]`)), r};
    zug.start = zug.els.map(el => { const m = el.style.transform.match(/translate\(([-\d.]+)px,\s*([-\d.]+)px\)/); return [+m[1], +m[2]]; });
    k.setPointerCapture(e.pointerId);
  });
  inhalt.addEventListener("pointermove", e => {
    if (!zug) return;
    const dx = e.clientX - zug.x0, dy = e.clientY - zug.y0;
    if (!zug.los && Math.hypot(dx, dy) < 6) return;
    if (!zug.los) { zug.los = true; zug.els.forEach((el, i) => { el.classList.add("gezogen"); el.style.zIndex = 500 + i; }); }
    zug.els.forEach((el, i) => el.style.transform = `translate(${zug.start[i][0] + dx}px,${zug.start[i][1] + dy}px)`);
  });
  const zugEnde = e => {
    if (!zug) return;
    const z = zug; zug = null;
    z.els.forEach(el => el.classList.remove("gezogen"));
    if (!z.los) { if (!automatisch(z.id)) wackeln(z.id); return; }
    // Ziel aus der Position der gezogenen Karte bestimmen
    const {cw, gap, y0, ch} = sol.lay, mx = z.start[0][0] + (e.clientX - z.x0) + cw / 2, my = z.start[0][1] + (e.clientY - z.y0) + ch / 4;
    const spalte = Math.max(0, Math.min((sol.spalten || 7) - 1, Math.floor(mx / (cw + gap))));
    let ok = false;
    if (sol.art === "spider") ok = ziehen(z.id, {art: "t", i: spalte});
    else if (my < y0 - gap && spalte >= 3) ok = ziehen(z.id, {art: "f"});
    else if (my >= y0 - gap) ok = ziehen(z.id, {art: "t", i: spalte});
    if (!ok) solLayout();
  };
  inhalt.addEventListener("pointerup", zugEnde);
  inhalt.addEventListener("pointercancel", () => { if (zug) { zug = null; solLayout(); } });

  // =====================================================================
  // SLOTMASCHINE – 5 Walzen × 3 Reihen, 10 Gewinnlinien, Wild und Scatter.
  // Per Simulation abgestimmt (3 Mio. Drehs): Auszahlungsquote ≈ 87,5 %, irgendein Gewinn ≈ 16 %,
  // Scatter-Bonus (3+ Booster) ≈ 1 % pro Dreh. Auf Dauer verliert man also – Farmen lohnt sich nicht.
  // =====================================================================
  const SL_SYM = {
    p: {z: "🐾", n: "Pfote", w: 14, pay: [7, 20, 50]},
    t: {z: "✨", n: "Sternenstaub", w: 14, pay: [7, 20, 50]},
    g: {z: "◆", n: "Gewöhnlich", w: 13, pay: [10, 30, 100], c: "#b8bcc8"},
    u: {z: "◆", n: "Ungewöhnlich", w: 12, pay: [20, 40, 150], c: "#4cd07d"},
    s: {z: "◆", n: "Selten", w: 11, pay: [30, 75, 300], c: "#4aa8ff"},
    e: {z: "◆", n: "Episch", w: 11, pay: [40, 150, 500], c: "#b46bff"},
    l: {z: "★", n: "Legendär", w: 10, pay: [75, 300, 1000], c: "#ffc93c"},
    m: {z: "♛", n: "Mythisch", w: 9, pay: [150, 500, 2500], c: "#ff4f8b"},
    W: {z: "🐱", n: "Wild", w: .8, pay: [200, 1000, 5000]},
    S: {z: "🎴", n: "Bonus", w: 3}
  };
  const SL_SCAT = {3: [2, 10], 4: [10, 12], 5: [50, 20]};   // [× Gesamteinsatz, Freispiele]
  const SL_LINIEN = [[1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2], [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [1, 2, 1, 0, 1]];
  const SL_FARBEN = ["#ffd65d", "#5fd4ff", "#ff7ab6", "#8fe388", "#c77dff", "#ff9f43", "#4aa8ff", "#ff5f5f", "#7cffb2", "#f3c4ff"];
  const SL_EINSAETZE = [10, 20, 50, 100];
  const SL_GESAMT = Object.values(SL_SYM).reduce((a, x) => a + x.w, 0);
  const slZieh = () => { let r = Math.random() * SL_GESAMT; for (const [k, x] of Object.entries(SL_SYM)) { if ((r -= x.w) < 0) return k; } return "p"; };
  const slFeld = () => Array.from({length: 5}, () => [slZieh(), slZieh(), slZieh()]);
  // Gewinne in Linieneinsätzen (Linieneinsatz = Einsatz / 10)
  function slWerten(f) {
    const linien = [];
    SL_LINIEN.forEach((L, li) => {
      const z = L.map((r, i) => f[i][r]);
      let sym = null, n = 0;
      for (const x of z) { if (x === "S") break; if (x === "W") { n++; continue; } if (!sym) { sym = x; n++; continue; } if (x === sym) { n++; continue; } break; }
      let nw = 0; for (const x of z) { if (x === "W") nw++; else break; }
      const p = sym && n >= 3 ? SL_SYM[sym].pay[n - 3] : 0, pw = nw >= 3 ? SL_SYM.W.pay[nw - 3] : 0;
      if (p || pw) linien.push({li, n: pw > p ? nw : n, wert: Math.max(p, pw), sym: pw > p ? "W" : sym});
    });
    const scat = [];
    f.forEach((w, i) => w.forEach((x, r) => { if (x === "S") scat.push([i, r]); }));
    return {linien, scat};
  }
  const slSt = {einsatz: 10, dreht: false, fs: null, turbo: false, info: false, auto: 0, zyklus: null};
  const slStat = () => lsGet("slotStat", {gesetzt: 0, gewonnen: 0, drehs: 0, bester: 0, boni: 0});

  function slotStart() {
    const gespeichert = lsGet("slotFS", null);   // unterbrochene Freispiele fortsetzen
    if (gespeichert && gespeichert.n > 0 && !slSt.fs) slSt.fs = {n: gespeichert.n, einsatz: gespeichert.einsatz, gewinn: gespeichert.gewinn || 0, gesamt: gespeichert.gesamt || gespeichert.n};
    slSt.einsatz = lsGet("slotEinsatz", 10); slSt.turbo = lsGet("slotTurbo", false);
    const f = slFeld();
    inhalt.innerHTML = `<div class="slot">
      <div class="slot-leiste">
        <div class="slot-wert"><small>Sternenstaub</small><b id="slStaub">${gStand().staub}</b></div>
        <div class="slot-einsatz" role="group" aria-label="Einsatz">${SL_EINSAETZE.map(e => `<button type="button" data-sl-einsatz="${e}" aria-pressed="${e === slSt.einsatz}">${e} ✨</button>`).join("")}</div>
        <div class="slot-wert"><small>Gewinn</small><b id="slGewinn">0</b></div>
      </div>
      <div class="slot-fs" id="slFs" hidden></div>
      <div class="slot-maschine">
        <div class="slot-lichter" aria-hidden="true">${slLichter()}</div>
        <div class="slot-walzen">${f.map((w, i) => `<div class="slot-walze"><div class="slot-band" id="slBand${i}">${w.map(slZelle).join("")}</div></div>`).join("")}</div>
        <svg class="slot-linien" id="slLinien" viewBox="0 0 500 300" preserveAspectRatio="none" aria-hidden="true"></svg>
        <div class="slot-gross" id="slGross" hidden></div>
      </div>
      <div class="slot-meldung" id="slMeldung" aria-live="polite">Viel Glück! Drück auf <b>Drehen</b> oder die Leertaste.</div>
      <div class="slot-knoepfe">
        <button type="button" class="ksp-knopf" data-sl-info>📜 Gewinne</button>
        <button type="button" class="slot-dreh" id="slDreh" data-sl-dreh>DREHEN</button>
        <div class="slot-auto"><button type="button" class="ksp-knopf" data-sl-auto id="slAuto" title="Automatisch drehen – stoppt bei Bonus, großem Gewinn oder wenn der Sternenstaub knapp wird">🔁 Auto</button>
          <div class="slot-auto-wahl" id="slAutoWahl" hidden>${[10, 25, 50, 100].map(n => `<button type="button" data-sl-auto-n="${n}">${n}×</button>`).join("")}</div></div>
        <label class="ksp-option"><input type="checkbox" id="slTurbo" ${slSt.turbo ? "checked" : ""}> ⚡ Turbo</label>
        <button type="button" class="ksp-knopf" data-sl-ton aria-label="Ton an/aus">${slTonAn() ? "🔊" : "🔇"}</button>
      </div>
      <div class="slot-verlauf" id="slVerlauf" aria-label="Letzte Drehs"></div>
      <div class="slot-info" id="slInfo" hidden></div>
      <p class="info" id="slBilanz"></p>
    </div>`;
    slBilanz(); slFsZeigen(); slVerlaufZeigen(); slAutoZeigen();
    if (slSt.fs) setTimeout(() => slDrehen(), 700);
  }
  function slLichter() {
    const pos = []; const oben = 16, seite = 9; let i = 0;
    for (let k = 0; k < oben; k++) pos.push([k / (oben - 1) * 100, 0]);
    for (let k = 1; k < seite; k++) pos.push([100, k / seite * 100]);
    for (let k = oben - 1; k >= 0; k--) pos.push([k / (oben - 1) * 100, 100]);
    for (let k = seite - 1; k >= 1; k--) pos.push([0, k / seite * 100]);
    return pos.map(([x, y]) => `<i style="left:${x}%;top:${y}%;--i:${i++}"></i>`).join("");
  }
  // Verlauf der letzten Drehs (nur Anzeige)
  function slVerlaufZeigen(neu) {
    const el = document.getElementById("slVerlauf"); if (!el) return;
    let v = lsGet("slotVerlauf", []); if (neu) { v = [neu, ...v].slice(0, 14); lsSet("slotVerlauf", v); }
    el.innerHTML = v.length ? `<span class="sv-titel">Letzte Drehs</span>${v.map((x, i) => `<i class="${x.b ? "bonus" : x.g >= x.e * 10 ? "gross" : x.g > 0 ? "plus" : "nix"}${i === 0 && neu ? " neu" : ""}" title="${x.g ? `+${x.g} ✨` : "nichts"}">${x.b ? "🎴" : x.g ? `+${x.g}` : "–"}</i>`).join("")}` : "";
  }
  // Auto-Dreh: stoppt bei Bonus, großem Gewinn (ab 10× Einsatz), zu wenig Sternenstaub oder auf Klick
  function slAutoZeigen() {
    const k = document.getElementById("slAuto"); if (!k) return;
    k.textContent = slSt.auto ? `⏹ Stopp (${slSt.auto})` : "🔁 Auto"; k.classList.toggle("an", !!slSt.auto);
  }
  function slAutoStopp(grund) { if (!slSt.auto) return; slSt.auto = 0; slAutoZeigen(); if (grund) setTimeout(() => slMeldung(grund, "gewinn"), 50); }
  function slAutoWeiter() {
    if (!slSt.auto || slSt.fs || ksp.art !== "slots" || !fenster.classList.contains("offen")) return;
    if (gStand().staub < slSt.einsatz) return slAutoStopp("Auto-Dreh gestoppt – zu wenig Sternenstaub.");
    slSt.auto--; slAutoZeigen();
    setTimeout(() => { if (!slSt.dreht && ksp.art === "slots") slDrehen(true); }, slSt.turbo ? 350 : 650);
    if (!slSt.auto) slAutoZeigen();
  }
  const slZelle = k => `<div class="slot-zelle sym-${k}" ${SL_SYM[k].c ? `style="--c:${SL_SYM[k].c}"` : ""}><span>${SL_SYM[k].z}</span>${k === "W" ? "<em>WILD</em>" : k === "S" ? "<em>BONUS</em>" : ""}</div>`;
  function slBilanz() {
    const b = document.getElementById("slBilanz"); if (!b) return;
    const st = slStat(), saldo = st.gewonnen - st.gesetzt;
    b.innerHTML = st.drehs ? `${st.drehs} Drehs · eingesetzt ${st.gesetzt} ✨ · gewonnen ${st.gewonnen} ✨ · Saldo <b class="${saldo >= 0 ? "plus" : "minus"}">${saldo >= 0 ? "+" : ""}${saldo} ✨</b>${st.bester ? ` · größter Gewinn ${st.bester} ✨` : ""}` : "Auszahlungsquote ca. 88 % – Glücksspiel bleibt Glücksspiel 😉";
  }
  function slFsZeigen() {
    const el = document.getElementById("slFs"); if (!el) return;
    el.hidden = !slSt.fs;
    if (slSt.fs) el.innerHTML = `🎴 FREISPIELE · noch <b>${slSt.fs.n}</b> · alle Gewinne <b>×2</b> · bisher <b>${slSt.fs.gewinn} ✨</b>`;
    const k = document.getElementById("slDreh"); if (k) { k.textContent = slSt.fs ? "FREISPIEL" : "DREHEN"; k.classList.toggle("fs", !!slSt.fs); }
    inhalt.querySelectorAll("[data-sl-einsatz]").forEach(b => { b.disabled = !!slSt.fs; b.setAttribute("aria-pressed", +b.dataset.slEinsatz === (slSt.fs?.einsatz || slSt.einsatz)); });
  }
  function slInfoZeigen() {
    const el = document.getElementById("slInfo"); if (!el) return;
    slSt.info = !slSt.info; el.hidden = !slSt.info; if (el.hidden) return;
    const lb = slSt.einsatz / 10;
    el.innerHTML = `<h4>Gewinne bei ${slSt.einsatz} ✨ Einsatz <small>(3 · 4 · 5 gleiche auf einer Linie, von links)</small></h4>
      <div class="slot-tabelle">${Object.entries(SL_SYM).filter(([k]) => k !== "S").reverse().map(([k, x]) => `<div>${slZelle(k)}<span>${x.pay.map(p => p * lb).join(" · ")} ✨</span></div>`).join("")}</div>
      <p>🐱 <b>Wild</b> ersetzt jedes Symbol außer 🎴. 🎴 <b>Bonus</b> zählt überall: 3 / 4 / 5 Stück zahlen ${SL_SCAT[3][0]}× / ${SL_SCAT[4][0]}× / ${SL_SCAT[5][0]}× Einsatz und starten <b>${SL_SCAT[3][1]} / ${SL_SCAT[4][1]} / ${SL_SCAT[5][1]} Freispiele</b>, in denen alle Gewinne doppelt zählen (erneut auslösbar).</p>
      <p>Es gibt 10 Gewinnlinien. Die Maschine zahlt im Schnitt etwa 88 % zurück – große Gewinne sind selten, und auf Dauer verliert man mehr, als man gewinnt.</p>`;
  }
  // Ergebnis wird sofort gebucht (auch beim Neuladen geht nichts verloren), angezeigt wird nach dem Drehen
  async function slDrehen(vonAuto) {
    if (slSt.dreht || ksp.art !== "slots" || !fenster.classList.contains("offen")) return;
    if (!vonAuto && slSt.auto) { slAutoStopp(); return; }
    clearInterval(slSt.zyklus); slSt.zyklus = null;
    const fsAktiv = !!slSt.fs, einsatz = fsAktiv ? slSt.fs.einsatz : slSt.einsatz, st = gStand();
    if (!fsAktiv && st.staub < einsatz) { slMeldung(`Nicht genug Sternenstaub – du brauchst ${einsatz} ✨.`, "fehler"); return; }
    slSt.dreht = true;
    const f = slFeld(), {linien, scat} = slWerten(f), lb = einsatz / 10, mult = fsAktiv ? 2 : 1;
    let gewinn = linien.reduce((a, l) => a + l.wert, 0) * lb * mult;
    const nSc = Math.min(5, scat.length), bonus = nSc >= 3 ? SL_SCAT[nSc] : null;
    if (bonus) gewinn += bonus[0] * einsatz * mult;
    gewinn = Math.round(gewinn);
    // buchen
    if (!fsAktiv) st.staub -= einsatz;
    st.staub += gewinn; gSpeichern(st);
    const stat = slStat(); if (!fsAktiv) stat.gesetzt += einsatz; stat.gewonnen += gewinn; stat.drehs += fsAktiv ? 0 : 1; stat.bester = Math.max(stat.bester, gewinn); if (bonus) stat.boni++; lsSet("slotStat", stat);
    if (fsAktiv) { slSt.fs.n--; slSt.fs.gewinn += gewinn; }
    if (bonus) { if (slSt.fs) { slSt.fs.n += bonus[1]; slSt.fs.gesamt += bonus[1]; } else slSt.fs = {n: bonus[1], einsatz, gewinn: 0, gesamt: bonus[1], start: true}; }
    lsSet("slotFS", slSt.fs && slSt.fs.n > 0 ? {n: slSt.fs.n, einsatz: slSt.fs.einsatz, gewinn: slSt.fs.gewinn, gesamt: slSt.fs.gesamt} : null);
    // anzeigen
    const staubEl = document.getElementById("slStaub"); if (staubEl && !fsAktiv) staubEl.textContent = st.staub - gewinn;
    document.getElementById("slLinien").innerHTML = ""; inhalt.querySelectorAll(".slot-zelle.gewinn").forEach(z => z.classList.remove("gewinn"));
    document.getElementById("slGross").hidden = true;
    document.getElementById("slGewinn").textContent = "0";
    inhalt.querySelector(".slot-maschine")?.classList.remove("jubel", "jubel-gross");
    slMeldung(fsAktiv ? "Freispiel …" : slSt.auto ? `Auto-Dreh … noch ${slSt.auto}` : "Dreht …");
    const masch = inhalt.querySelector(".slot-maschine"); masch?.classList.add("dreht"); masch?.classList.remove("gewonnen");
    await slAnimieren(f);
    masch?.classList.remove("dreht");
    if (!document.getElementById("slStaub")) { slSt.dreht = false; return; }   // Fenster inzwischen gewechselt
    await slGewinneZeigen(f, linien, scat, nSc, gewinn, einsatz, bonus, fsAktiv);
    if (!document.getElementById("slStaub")) { slSt.dreht = false; return; }
    if (!gewinn) document.getElementById("slStaub").textContent = gStand().staub;
    slBilanz(); slVerlaufZeigen({g: gewinn, e: einsatz, b: !!bonus});
    if (bonus) slAutoStopp("🎴 Bonus! Auto-Dreh pausiert.");
    else if (gewinn >= einsatz * 10) slAutoStopp("💰 Großer Gewinn! Auto-Dreh gestoppt.");
    if (slSt.fs && slSt.fs.n <= 0) {
      const summe = slSt.fs.gewinn; slSt.fs = null; lsSet("slotFS", null); slFsZeigen();
      await slWarte(500);
      slMeldung(`Die Freispiele haben dir insgesamt <b>${summe} ✨</b> gebracht.`, summe ? "gewinn" : "");
      if (summe >= einsatz * 10) await slJubel(summe, einsatz, "FREISPIELE GESAMT");
      else await slBanner(`FREISPIELE VORBEI<br><b>${summe} ✨</b>`, "fs");
    }
    slFsZeigen();
    slSt.dreht = false;
    if (slSt.fs && slSt.fs.n > 0) setTimeout(slDrehen, slSt.turbo ? 500 : 900);
    if (slSt.fs) slSt.fs.start = false;
    if (!slSt.fs) slAutoWeiter();
  }
  function slAnimieren(f) {
    // Spannung: Liegen auf den ersten Walzen schon 2 Bonus-Symbole, drehen die restlichen länger und glühen
    const scBis = i => f.slice(0, i).flat().filter(x => x === "S").length;
    const ab = [1, 2, 3, 4].find(i => scBis(i) >= 2) ?? 9;
    return new Promise(fertig => {
      const turbo = slSt.turbo, h = inhalt.querySelector(".slot-zelle")?.offsetHeight || 80;
      let offen = 5;
      slTon("start");
      f.forEach((w, i) => {
        const band = document.getElementById("slBand" + i); if (!band) { if (!--offen) fertig(); return; }
        const walze = band.parentElement, spannung = i >= ab;
        const alt = [...band.children].slice(0, 3).map(z => z.outerHTML).join("");
        const extra = (turbo ? 6 : 10) + i * (turbo ? 2 : 4) + (spannung ? (turbo ? 6 : 14) * (i - ab + 1) : 0);
        const mitte = Array.from({length: extra}, () => slZelle(slZieh())).join("");
        band.style.transition = "none";
        band.innerHTML = w.map(slZelle).join("") + mitte + alt;
        band.style.transform = `translateY(${-(extra + 3) * h}px)`;
        walze.classList.add("dreht"); walze.classList.remove("stopp", "spannung");
        void band.offsetHeight;
        const dauer = (turbo ? 260 : 520) + i * (turbo ? 90 : 190) + (spannung ? (turbo ? 350 : 900) * (i - ab + 1) : 0);
        band.style.transition = `transform ${dauer}ms cubic-bezier(.2,.75,.25,1.06)`;
        band.style.transform = "translateY(0)";
        if (spannung) setTimeout(() => { walze.classList.add("spannung"); if (i === ab) slTon("spannung"); }, (turbo ? 260 : 520) + (ab - 1) * (turbo ? 90 : 190));
        setTimeout(() => {
          band.style.transition = "none"; band.innerHTML = w.map(slZelle).join(""); band.style.transform = "translateY(0)";
          walze.classList.remove("dreht", "spannung"); void band.offsetWidth; walze.classList.add("stopp");
          const sc = w.includes("S") && scBis(i + 1) >= 1;
          slTon(sc ? "scatter" : "stopp", scBis(i + 1));
          if (sc) [...band.children].forEach((z, r) => { if (w[r] === "S") z.classList.add("landet"); });
          if (!--offen) fertig();
        }, dauer + 20);
      });
    });
  }
  const slWarte = ms => new Promise(r => setTimeout(r, ms));
  // ---------- Jubel: Stufen, Partikel, Töne ----------
  const SL_STUFEN = [[60, "EPIC WIN", "episch"], [25, "MEGA WIN", "mega"], [10, "BIG WIN", "big"]];
  async function slGewinneZeigen(f, linien, scat, nSc, gewinn, einsatz, bonus, fsAktiv) {
    const svg = document.getElementById("slLinien"), zelle = (i, r) => inhalt.querySelector(`#slBand${i}`)?.children[r];
    const maschine = inhalt.querySelector(".slot-maschine"), r = gewinn / einsatz;
    // Bonus-Symbole nacheinander aufleuchten lassen
    if (bonus) {
      for (const [i, rr] of scat) { zelle(i, rr)?.classList.add("gewinn", "bonus-zelle"); slFunken(zelle(i, rr), 18, ["#ff5fa2", "#ffd65d", "#fff"]); slTon("scatter", 3); await slWarte(slSt.turbo ? 120 : 260); }
    }
    if (linien.length) {
      svg.innerHTML = linien.map(l => `<polyline points="${SL_LINIEN[l.li].map((rr, i) => `${i * 100 + 50},${rr * 100 + 50}`).join(" ")}" style="--c:${SL_FARBEN[l.li]}"/>`).join("");
      const zellen = new Set(); linien.forEach(l => SL_LINIEN[l.li].slice(0, l.n).forEach((rr, i) => zellen.add(zelle(i, rr))));
      zellen.forEach(z => { if (!z) return; z.classList.add("gewinn"); slFunken(z, r >= 3 ? 14 : 8, ["#ffd65d", "#fff", z.style.getPropertyValue("--c") || "#ffd65d"]); });
    }
    if (!gewinn) {
      if (nSc === 2) { slMeldung("😱 <b>So knapp!</b> Nur noch ein Bonus-Symbol gefehlt …", "knapp"); maschine?.classList.add("knapp"); setTimeout(() => maschine?.classList.remove("knapp"), 900); slTon("spannung"); return; }
      slMeldung(fsAktiv ? "Leider nichts – weiter geht's!" : ["Leider nichts.", "Knapp daneben …", "Nichts dabei.", "Nochmal?"][Math.floor(Math.random() * 4)]);
      return;
    }
    maschine?.classList.add("gewonnen");
    if (r < 10 && !bonus) slPopup(maschine, `+${gewinn} ✨`, r);
    // Münzen fliegen zum Sternenstaub, der Zähler läuft mit
    const staubZiel = document.getElementById("slStaub"), staubVor = gStand().staub - gewinn, nFlug = Math.min(30, 4 + Math.round(Math.sqrt(r) * 5));
    if (staubZiel) slFliegen(document.getElementById("slGewinn"), staubZiel, nFlug, i => { staubZiel.textContent = Math.round(staubVor + gewinn * Math.min(1, (i + 1) / nFlug)); });
    setTimeout(() => { if (staubZiel?.isConnected && !slSt.dreht) staubZiel.textContent = gStand().staub; }, 2600);
    if (linien.length > 1 || linien.length && bonus) slZyklusStarten(linien, zelle, fsAktiv ? 2 : 1, einsatz / 10);
    maschine?.classList.add("jubel");
    const g = document.getElementById("slGewinn");
    if (bonus) {
      slMeldung(`${nSc} Bonus-Symbole! +${bonus[0] * einsatz * (fsAktiv ? 2 : 1)} ✨ und ${bonus[1]} Freispiele mit doppelten Gewinnen.`, "gewinn");
      slZaehlen(g, gewinn, 900);
      await slBanner(`🎴 ${nSc}× BONUS!<br><b>${bonus[1]} ${fsAktiv ? "WEITERE " : ""}FREISPIELE</b>`, "bonus", true);
      if (r >= 10) await slJubel(gewinn, einsatz);
      return;
    }
    if (r >= 10) { slMeldung(`${linien.length} Gewinnlinie${linien.length > 1 ? "n" : ""}${fsAktiv ? " (×2)" : ""}`, "gewinn"); slZaehlen(g, gewinn, 400); await slJubel(gewinn, einsatz); return; }
    slMeldung(`${linien.length} Gewinnlinie${linien.length > 1 ? "n" : ""} · +${gewinn} ✨${fsAktiv ? " (×2)" : ""}`, "gewinn");
    slZaehlen(g, gewinn, Math.min(1400, 400 + r * 120));
    if (r >= 3) {   // „Nice“-Stufe: Münzen aus dem Gewinnfeld, Lichter rasen
      slTon("nice"); slMuenzen(g, Math.min(40, 10 + r * 4));
      await slBanner(r >= 6 ? "GREAT!" : "NICE!", "nice");
    } else { slTon("klein"); await slWarte(slSt.turbo ? 250 : 500); }
  }
  function slZaehlen(el, ziel, dauer, beiSchritt) {
    if (!el) return;
    const t0 = performance.now(); el.classList.add("zaehlt");
    const tick = () => { const x = Math.min(1, (performance.now() - t0) / dauer), w = Math.round(ziel * (1 - Math.pow(1 - x, 3))); el.textContent = w; beiSchritt?.(w); if (x < 1 && el.isConnected) requestAnimationFrame(tick); else el.classList.remove("zaehlt"); };
    tick();
  }
  // „+20 ✨“ steigt aus der Maschine auf
  function slPopup(ziel, text, r) {
    if (!ziel) return;
    const el = document.createElement("div"); el.className = "slot-popup" + (r >= 10 ? " gross" : r >= 3 ? " mittel" : ""); el.textContent = text;
    ziel.appendChild(el); setTimeout(() => el.remove(), 1600);
  }
  // Mehrere Gewinnlinien: nacheinander einzeln zeigen (wie am echten Automaten), bis zum nächsten Dreh
  function slZyklusStarten(linien, zelle, mult, lb) {
    let k = 0;
    const svg = document.getElementById("slLinien");
    const schritt = () => {
      if (!svg?.isConnected) { clearInterval(slSt.zyklus); return; }
      const l = linien[k % linien.length]; k++;
      svg.querySelectorAll("polyline").forEach((p, i) => p.classList.toggle("aus", i !== linien.indexOf(l)));
      inhalt.querySelectorAll(".slot-zelle.fokus").forEach(z => z.classList.remove("fokus"));
      SL_LINIEN[l.li].slice(0, l.n).forEach((rr, i) => zelle(i, rr)?.classList.add("fokus"));
      slMeldung(`Linie ${l.li + 1}: ${l.n}× <span class="sl-sym">${SL_SYM[l.sym].z}</span> = <b>+${Math.round(l.wert * lb * mult)} ✨</b>`, "gewinn");
    };
    setTimeout(() => { if (slSt.dreht) return; schritt(); slSt.zyklus = setInterval(schritt, 1100); }, 1600);
  }
  // Kurzes Banner über den Walzen
  function slBanner(html, art, feuer) {
    return new Promise(fertig => {
      const el = document.getElementById("slGross"); if (!el) return fertig();
      el.className = `slot-gross ${art}`; el.innerHTML = `<div class="sg-strahlen"></div><div class="sg-text">${html}</div>`; el.hidden = false;
      if (feuer) { slKonfetti(); slTon("bonus"); }
      const zu = () => { clearTimeout(t); el.hidden = true; el.removeEventListener("click", zu); fertig(); };
      const t = setTimeout(zu, slSt.turbo ? 1200 : 2000); el.addEventListener("click", zu);
    });
  }
  // Großer Gewinn: Stufen steigen beim Hochzählen (BIG → MEGA → EPIC), Münzregen, Wackeln
  function slJubel(gewinn, einsatz, titelFest) {
    return new Promise(fertig => {
      const el = document.getElementById("slGross"), maschine = inhalt.querySelector(".slot-maschine"); if (!el) return fertig();
      const ziel = SL_STUFEN.find(([x]) => gewinn >= x * einsatz) || SL_STUFEN[2];
      const dauer = (slSt.turbo ? .55 : 1) * ({episch: 5200, mega: 4000, big: 2800}[ziel[2]]);
      el.className = "slot-gross jubel-voll"; el.hidden = false;
      el.innerHTML = `<div class="sg-strahlen"></div><div class="sg-text"><span class="sg-titel" id="sgTitel"></span><b class="sg-zahl" id="sgZahl">0</b><small>✨ Sternenstaub</small></div><p class="sg-tipp">Tippen zum Überspringen</p>`;
      maschine?.classList.add("jubel-gross");
      let stufe = null, aus = false;
      const titelSetzen = st => {
        stufe = st; const t = document.getElementById("sgTitel"); if (!t) return;
        el.dataset.stufe = st[2];
        t.innerHTML = (titelFest || st[1]).split("").map((c, i) => `<i style="animation-delay:${i * 45}ms">${c === " " ? "&nbsp;" : c}</i>`).join("");
        fenster.classList.remove("wackeln"); void fenster.offsetWidth; fenster.classList.add("wackeln");
        slTon("stufe", SL_STUFEN.length - SL_STUFEN.indexOf(st)); slKonfetti(st[2] === "episch" ? 90 : 50);
      };
      titelSetzen(SL_STUFEN[2]);
      const zahl = document.getElementById("sgZahl"), t0 = performance.now();
      let letzteMuenze = 0, letzterTick = 0;
      const schritt = jetzt => {
        if (aus || !zahl.isConnected) return;
        const x = Math.min(1, (jetzt - t0) / dauer), w = Math.round(gewinn * (1 - Math.pow(1 - x, 2.2)));
        zahl.textContent = w.toLocaleString("de-DE");
        if (!titelFest) { const neu = SL_STUFEN.find(([m]) => w >= m * einsatz); if (neu && neu !== stufe && SL_STUFEN.indexOf(neu) < SL_STUFEN.indexOf(stufe)) titelSetzen(neu); }
        if (jetzt - letzteMuenze > 70) { letzteMuenze = jetzt; slMuenzen(zahl, stufe[2] === "episch" ? 6 : stufe[2] === "mega" ? 4 : 3, true); }
        if (jetzt - letzterTick > 85) { letzterTick = jetzt; slTon("tick"); }
        if (x < 1) requestAnimationFrame(schritt); else ende();
      };
      const ende = () => {
        if (aus) return; aus = true;
        zahl.textContent = gewinn.toLocaleString("de-DE"); zahl.classList.add("fertig");
        if (!titelFest && stufe !== ziel) titelSetzen(ziel);
        slTon("fanfare"); slMuenzen(zahl, 60, true); slKonfetti(70);
        const zu = () => { clearTimeout(t); el.hidden = true; el.removeEventListener("click", zu2); maschine?.classList.remove("jubel-gross"); fertig(); };
        const t = setTimeout(zu, slSt.turbo ? 1200 : 2200);
        el.removeEventListener("click", vorspulen); el.addEventListener("click", zu2);
        function zu2() { zu(); }
      };
      const vorspulen = () => ende();
      el.addEventListener("click", vorspulen);
      requestAnimationFrame(schritt);
    });
  }
  // ---------- Partikel (nur ein Canvas, läuft nur solange etwas fliegt) ----------
  const slPart = {cv: null, cx: null, liste: [], laeuft: false};
  function slCanvas() {
    // Eigenes Canvas direkt in <body>: Im Spielfenster (backdrop-filter, Wackel-Animation) wurde es nicht sauber neu gezeichnet und zog Schlieren
    if (!slPart.cv) {
      slPart.cv = document.createElement("canvas"); slPart.cv.className = "slot-partikel"; slPart.cv.setAttribute("aria-hidden", "true"); document.body.appendChild(slPart.cv);
      slPart.cx = slPart.cv.getContext("2d");
    }
    const d = Math.min(1.5, devicePixelRatio || 1), w = innerWidth, h = innerHeight, key = `${w}x${h}@${d}`;
    if (slPart.key !== key) { slPart.key = key; slPart.cv.width = Math.round(w * d); slPart.cv.height = Math.round(h * d); }
    slPart.cx.setTransform(d, 0, 0, d, 0, 0);
    return slPart.cx;
  }
  function slStarteLoop() {
    if (slPart.laeuft) return; slPart.laeuft = true;
    let vorher = performance.now();
    const loop = jetzt => {
      const cx = slCanvas(), dt = Math.min(2.5, (jetzt - vorher) / 16.7); vorher = jetzt;
      cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, slPart.cv.width, slPart.cv.height); cx.restore();
      slPart.cv.style.display = "block";
      slPart.liste = slPart.liste.filter(p => (p.leben -= dt) > 0 && p.y < innerHeight + 40);
      for (const p of slPart.liste) {
        if (p.art === "flug" && p.t < 0) { p.t += dt / p.dauer; continue; }
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.dreh += p.vd * dt;
        cx.globalAlpha = Math.min(1, p.leben / 25);
        if (p.art === "muenze") {
          const sx = Math.abs(Math.cos(p.dreh)) * p.r;
          cx.fillStyle = "#b8860b"; cx.beginPath(); cx.ellipse(p.x, p.y, sx + 1.2, p.r + 1.2, 0, 0, 6.28); cx.fill();
          cx.fillStyle = "#ffd65d"; cx.beginPath(); cx.ellipse(p.x, p.y, sx, p.r, 0, 0, 6.28); cx.fill();
          if (sx > p.r * .4) { cx.fillStyle = "#fff5c0"; cx.beginPath(); cx.ellipse(p.x - sx * .3, p.y - p.r * .35, sx * .25, p.r * .2, 0, 0, 6.28); cx.fill(); }
        } else if (p.art === "flug") {
          p.t += dt / p.dauer; const x = Math.min(1, p.t), e = x * x * (3 - 2 * x);
          p.x = p.x0 + (p.x1 - p.x0) * e + Math.sin(x * Math.PI) * p.bogen; p.y = p.y0 + (p.y1 - p.y0) * e - Math.sin(x * Math.PI) * 60;
          p.vx = p.vy = p.g = 0; p.leben = x >= 1 ? 0 : 99;
          if (x >= 1 && !p.da) { p.da = true; p.ziel?.(); }
          const sx = Math.abs(Math.cos(p.dreh)) * p.r;
          cx.fillStyle = "#b8860b"; cx.beginPath(); cx.ellipse(p.x, p.y, sx + 1, p.r + 1, 0, 0, 6.28); cx.fill();
          cx.fillStyle = "#ffd65d"; cx.beginPath(); cx.ellipse(p.x, p.y, sx, p.r, 0, 0, 6.28); cx.fill();
        } else if (p.art === "konfetti") {
          cx.save(); cx.translate(p.x, p.y); cx.rotate(p.dreh); cx.scale(1, Math.cos(p.dreh * 1.7)); cx.fillStyle = p.c; cx.fillRect(-p.r, -p.r * .45, p.r * 2, p.r * .9); cx.restore();
        } else {   // Funke
          cx.fillStyle = p.c; cx.beginPath(); cx.arc(p.x, p.y, p.r * Math.min(1, p.leben / 20), 0, 6.28); cx.fill();
        }
      }
      cx.globalAlpha = 1;
      if (slPart.liste.length && fenster.classList.contains("offen")) requestAnimationFrame(loop);
      else { slPart.laeuft = false; slPart.liste = []; cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, slPart.cv.width, slPart.cv.height); cx.restore(); slPart.cv.style.display = "none"; }
    };
    requestAnimationFrame(loop);
  }
  const slRuhig = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  function slDazu(p) { if (slRuhig() || slPart.liste.length > 260) return; slPart.liste.push(p); slStarteLoop(); }
  function slMitte(el) { const r = el?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth / 2, innerHeight / 2]; }
  function slFunken(el, n, farben) {
    const [x, y] = slMitte(el);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 2 + Math.random() * 4; slDazu({art: "funke", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, g: .12, r: 2 + Math.random() * 2.5, c: farben[i % farben.length], leben: 30 + Math.random() * 20, dreh: 0, vd: 0}); }
  }
  function slMuenzen(el, n, fontaene) {
    const [x, y] = slMitte(el);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - .5) * (fontaene ? 1.9 : 2.6), v = (fontaene ? 9 : 6) + Math.random() * 6;
      slDazu({art: "muenze", x: x + (Math.random() - .5) * 30, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .32, r: 6 + Math.random() * 5, leben: 120, dreh: Math.random() * 6, vd: .15 + Math.random() * .2});
    }
  }
  // Münzen fliegen vom Gewinn zum Sternenstaub-Zähler, der bei jeder Ankunft kurz aufleuchtet
  function slFliegen(von, nach, n, beiAnkunft) {
    if (!von || !nach) return;
    const [x0, y0] = slMitte(von), [x1, y1] = slMitte(nach);
    for (let i = 0; i < n; i++) {
      slDazu({art: "flug", x: x0, y: y0, x0: x0 + (Math.random() - .5) * 80, y0: y0 + (Math.random() - .5) * 40, x1, y1, t: -i * .05, dauer: 40 + Math.random() * 12, bogen: (Math.random() - .5) * 120,
        r: 7, leben: 99, dreh: Math.random() * 6, vd: .3, vx: 0, vy: 0, g: 0, ziel: () => { nach.classList.remove("pling"); void nach.offsetWidth; nach.classList.add("pling"); if (i % 3 === 0) slTon("tick"); beiAnkunft?.(i); }});
    }
  }
  function slKonfetti(n = 60) {
    const farben = ["#ffd65d", "#ff5fa2", "#5fd4ff", "#8fe388", "#c77dff", "#fff"];
    for (let i = 0; i < n; i++) {
      const links = i % 2, x = links ? -10 : innerWidth + 10, a = links ? -Math.PI / 4 - Math.random() * .6 : -Math.PI * 3 / 4 + Math.random() * .6, v = 10 + Math.random() * 10;
      slDazu({art: "konfetti", x, y: innerHeight * (.55 + Math.random() * .3), vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .25, r: 4 + Math.random() * 4, c: farben[i % farben.length], leben: 160, dreh: Math.random() * 6, vd: (Math.random() - .5) * .4});
    }
  }
  // ---------- Töne (selbst erzeugt, keine Dateien) ----------
  let slAudio = null;
  const slTonAn = () => lsGet("slotTon", true);
  function slTon(art, n = 1) {
    if (!slTonAn()) return;
    try { slAudio ??= new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const ac = slAudio; if (ac.state === "suspended") ac.resume();
    const laut = Math.max(.05, Math.min(1, +lsGet("lautstaerke", .5) || .5)) * .25, t = ac.currentTime;
    const note = (f, start, dauer, typ = "sine", v = 1, bis) => {
      const o = ac.createOscillator(), gn = ac.createGain(); o.type = typ; o.frequency.setValueAtTime(f, t + start);
      if (bis) o.frequency.exponentialRampToValueAtTime(bis, t + start + dauer);
      gn.gain.setValueAtTime(0, t + start); gn.gain.linearRampToValueAtTime(laut * v, t + start + .01); gn.gain.exponentialRampToValueAtTime(.0001, t + start + dauer);
      o.connect(gn).connect(ac.destination); o.start(t + start); o.stop(t + start + dauer + .05);
    };
    const tonleiter = [523, 659, 784, 1047, 1319, 1568, 2093];
    if (art === "start") note(220, 0, .18, "triangle", .4, 440);
    else if (art === "stopp") note(160, 0, .09, "triangle", .7, 70);
    else if (art === "scatter") { note(160, 0, .09, "triangle", .7, 70); note(660 + n * 220, 0, .35, "sine", .7); note((660 + n * 220) * 1.5, .05, .35, "sine", .4); }
    else if (art === "spannung") { for (let i = 0; i < 8; i++) note(110 + i * 18, i * .12, .1, "sawtooth", .18); }
    else if (art === "klein") { note(988, 0, .12, "square", .25); note(1319, .08, .22, "square", .25); }
    else if (art === "nice") tonleiter.slice(0, 4).forEach((f, i) => note(f, i * .07, .25, "square", .25));
    else if (art === "tick") note(1800 + Math.random() * 400, 0, .04, "square", .12);
    else if (art === "stufe") tonleiter.slice(0, 4 + n).forEach((f, i) => note(f / 2 * (1 + n * .25), i * .06, .3, "sawtooth", .2));
    else if (art === "fanfare") { [[523, 0], [659, .12], [784, .24], [1047, .36], [784, .5], [1047, .62]].forEach(([f, s]) => { note(f, s, .45, "sawtooth", .22); note(f * 2, s, .45, "sine", .15); }); }
    else if (art === "bonus") { note(300, 0, .6, "sine", .5, 1500); tonleiter.forEach((f, i) => note(f, .3 + i * .06, .3, "triangle", .3)); }
  }

  function slMeldung(html, art) { const m = document.getElementById("slMeldung"); if (m) { m.innerHTML = html; m.className = "slot-meldung" + (art ? " " + art : ""); } }
  document.addEventListener("keydown", e => {
    if (e.code !== "Space" || ksp.art !== "slots" || !fenster.classList.contains("offen") || e.target.closest?.("input,textarea,button")) return;
    e.preventDefault(); if (!slSt.fs) slDrehen();
  });

  // ---------- Klicks ----------
  inhalt.addEventListener("click", e => {
    const t = e.target;
    if (t.closest("[data-sl-dreh]")) { if (!slSt.fs) slDrehen(); return; }
    if (t.closest("[data-sl-auto]")) { if (slSt.auto) return slAutoStopp("Auto-Dreh gestoppt."); const w = document.getElementById("slAutoWahl"); if (w) w.hidden = !w.hidden; return; }
    const an_ = t.closest("[data-sl-auto-n]"); if (an_) { document.getElementById("slAutoWahl").hidden = true; if (slSt.fs) return; slSt.auto = +an_.dataset.slAutoN; slAutoZeigen(); if (!slSt.dreht) slAutoWeiter(); return; }
    const se = t.closest("[data-sl-einsatz]"); if (se) { if (slSt.dreht || slSt.fs) return; slSt.einsatz = +se.dataset.slEinsatz; lsSet("slotEinsatz", slSt.einsatz); inhalt.querySelectorAll("[data-sl-einsatz]").forEach(b => b.setAttribute("aria-pressed", b === se)); if (slSt.info) { slSt.info = false; slInfoZeigen(); } return; }
    if (t.closest("[data-sl-info]")) return slInfoZeigen();
    const tk = t.closest("[data-sl-ton]"); if (tk) { lsSet("slotTon", !slTonAn()); tk.textContent = slTonAn() ? "🔊" : "🔇"; if (slTonAn()) slTon("klein"); return; }
    if (t.id === "slTurbo") { slSt.turbo = t.checked; lsSet("slotTurbo", t.checked); return; }
    const mm = t.closest("[data-mem-modus]"); if (mm) { mem.modus = mm.dataset.memModus; return memStart(); }
    const mh = t.closest("[data-ml-host]"); if (mh) return mlHosten(mh.dataset.mlHost, mem.einladen?.senden);
    if (t.closest("[data-ml-einladen-ab]")) { mem.einladen = null; return memStart(); }
    if (t.closest("[data-ml-beitreten]")) { const c = document.getElementById("mlCode"); return c?.value.length >= 4 ? mlBeitreten(c.value) : c?.focus(); }
    const mk2 = t.closest("[data-ml-kopie]"); if (mk2) { navigator.clipboard?.writeText(mk2.dataset.mlKopie).then(() => mk2.textContent = "Kopiert ✓").catch(() => {}); return; }
    if (t.closest("[data-ml-abbruch]") || t.closest("[data-ml-raus]")) { mlTrennen(); mem.modus = "online"; return memStart(); }
    const mli = t.closest("[data-ml-i]"); if (mli) return mlKlick(+mli.dataset.mlI);
    const mn = t.closest("[data-ml-nochmal]");
    if (mn) { mn.disabled = true; mn.textContent = "Warte auf Gegner …"; ml.nochmal[mlIch()] = true; if (ml.rolle === "host") { mlSenden({t: "nochmal"}); mlNochmalPruefen(); } else mlSenden({t: "nochmal"}); return; }
    const m = t.closest("[data-mem]"); if (m) return memSpiel(m.dataset.mem);
    const mk = t.closest(".mem-karte"); if (mk) return memKlick(mk);
    if (t.closest("[data-mem-neu]")) return memSpiel(mem.st.id);
    if (t.closest("[data-mem-zurueck]")) return memStart();
    if (t.closest("#solDrei")) { lsSet("solDrei", t.checked); return; }
    const sa = t.closest("[data-sol-art]"); if (sa) { lsSet("solArt", sa.dataset.solArt); return solStart(); }
    const sf = t.closest("[data-sp-farben]"); if (sf) { lsSet("spiderFarben", +sf.dataset.spFarben); return solStart(); }
    if (t.closest("[data-sp-austeilen]")) return spiderAusteilen();
    if (t.closest("[data-sol-neu]")) return solNeu();
    if (t.closest("[data-sol-weiter]")) return solAufbauen();
    if (t.closest("[data-sol-menue]")) { uhrStopp(); removeEventListener("resize", solLayout); return solStart(); }
    if (t.closest("[data-sol-undo]")) return rueckgaengig();
    if (t.closest("[data-sol-auto]")) return autoFertig();
    const platz = t.closest('.sol-platz[data-platz="stock"]');
    if (platz || (t.closest(".sol-k") && fundort(t.closest(".sol-k").dataset.id).art === "stock")) { if (sol && !sol.fertig) vomStapelZiehen(); }
  });

  // =====================================================================
  // TAGESRAD – einmal pro Tag (deutsche Zeit) drehen, Serie gibt am 7. Tag doppelte Preise
  // =====================================================================
  const TR_FELDER = [
    {t: "25 ✨", staub: 25, w: 24, c: "#3b4bc4"},
    {t: "3 Köder", icon: "🪱", koeder: 3, w: 12, c: "#16809f"},
    {t: "50 ✨", staub: 50, w: 20, c: "#6a3fc4"},
    {t: "Booster", icon: "🎁", pack: 1, w: 9, c: "#c43a6e"},
    {t: "75 ✨", staub: 75, w: 14, c: "#3b4bc4"},
    {t: "200 ✨", staub: 200, w: 7, c: "#b8740c"},
    {t: "100 ✨", staub: 100, w: 12, c: "#6a3fc4"},
    {t: "500 ✨", icon: "💎", staub: 500, w: 2, c: "#d4a200", jackpot: true}
  ];
  const trHeute = () => berlinJetzt().tag;
  const tagNr = tag => Math.round(Date.UTC(+tag.slice(0, 4), +tag.slice(5, 7) - 1, +tag.slice(8, 10)) / 864e5);
  const trStand = () => ({tag: "", serie: 0, ...lsGet("tagesrad", {})});
  const trSerie = t => { if (!t.tag) return 1; const d = tagNr(trHeute()) - tagNr(t.tag); return d === 0 ? t.serie : d === 1 ? t.serie + 1 : 1; };
  const tr = {winkel: 0, laeuft: false, raf: 0};
  function trSvg() {
    const pkt = (r, w) => [r * Math.sin(w * Math.PI / 180), -r * Math.cos(w * Math.PI / 180)].map(v => v.toFixed(2)).join(",");
    return `<svg viewBox="-160 -160 320 320" aria-hidden="true"><circle r="158" fill="#1a1530"/>
      ${TR_FELDER.map((f, i) => { const a = i * 45 - 22.5, b = i * 45 + 22.5;
        return `<path d="M0,0 L${pkt(150, a)} A150,150 0 0 1 ${pkt(150, b)} Z" fill="${f.c}" stroke="#ffe9a8" stroke-width="2"/>
          <g transform="rotate(${i * 45})">${f.icon ? `<text y="-112" text-anchor="middle" font-size="24">${f.icon}</text>` : ""}<text y="${f.icon ? -82 : -100}" text-anchor="middle" class="tr-feld-t${f.jackpot ? " jp" : ""}">${f.t}</text></g>`; }).join("")}
      ${Array.from({length: 24}, (_, i) => `<circle cx="${pkt(153, i * 15).split(",")[0]}" cy="${pkt(153, i * 15).split(",")[1]}" r="3.2" class="tr-lampe" style="--i:${i % 2}"/>`).join("")}
      <circle r="40" fill="#241a3d" stroke="#ffe9a8" stroke-width="3"/></svg>`;
  }
  function trStart() {
    ksp.stopp = () => { cancelAnimationFrame(tr.raf); tr.laeuft = false; };
    const t = trStand(), gedreht = t.tag === trHeute(), serie = trSerie(t);
    const pos = gedreht ? ((serie - 1) % 7) + 1 : (serie - 1) % 7, doppelt = gedreht ? !!t.doppelt : serie % 7 === 0;
    tr.winkel = 0;
    inhalt.innerHTML = `<div class="tr">
      <div class="tr-serie" title="Drehst du jeden Tag, wächst deine Serie. Am 7. Tag zählt jeder Preis doppelt.">${Array.from({length: 7}, (_, i) => `<i class="${i < pos ? "an" : ""}${i === 6 ? " sieben" : ""}">${i === 6 ? "×2" : i + 1}</i>`).join("")}<span>🔥 Serie: <b>${serie}</b> ${serie === 1 ? "Tag" : "Tage"}</span></div>
      <div class="tr-rad-box${gedreht ? " fertig" : ""}"><div class="tr-zeiger" id="trZeiger"></div><div class="tr-rad" id="trRad">${trSvg()}</div>
        <button type="button" class="tr-mitte" id="trDreh" ${gedreht ? "disabled" : ""}>${gedreht ? "✓" : "DREH!"}</button></div>
      <div class="tr-ergebnis" id="trErg">${gedreht ? `<p>Heute gewonnen: <b>${esc(t.preis || "")}</b></p>` : `<p>${doppelt ? "🔥 <b>7-Tage-Serie!</b> Heute zählt jeder Preis doppelt." : "Einmal pro Tag drehen – drehst du jeden Tag, gibt's am 7. Tag alles doppelt."}</p>`}</div>
      <p class="tr-uhr" id="trUhr"></p>
      <div class="tr-aktionen" id="trAkt">${gedreht ? trAktionen(t) : ""}</div>
      <details class="tr-preise"><summary>Was kann ich gewinnen?</summary><ul>${[...TR_FELDER].sort((a, b) => b.w - a.w).map(f => `<li><span>${f.icon || "✨"} ${f.t}</span><small>${f.w} %</small></li>`).join("")}</ul></details>
    </div>`;
    trUhr();
    uhr = setInterval(trUhr, 1000);
    document.getElementById("trDreh").addEventListener("click", trDrehen);
  }
  function trUhr() {
    const el = document.getElementById("trUhr"); if (!el) return uhrStopp();
    if (trStand().tag !== trHeute()) { el.textContent = ""; if (document.querySelector(".tr-rad-box.fertig") && !tr.laeuft) trStart(); return; }
    const b = berlinJetzt(), rest = 86400 - (b.h * 3600 + b.m * 60 + b.s);
    el.textContent = `Nächster Dreh in ${Math.floor(rest / 3600)} Std. ${String(Math.floor(rest % 3600 / 60)).padStart(2, "0")} Min.`;
  }
  function trAktionen(t) {
    return `${t.pack ? '<button type="button" class="ksp-knopf haupt" data-tr-pack>🎁 Pack jetzt öffnen</button>' : ""}${t.koeder ? '<button type="button" class="ksp-knopf haupt" data-kspiel="angeln">🎣 Angeln gehen</button>' : ""}`;
  }
  function trDrehen() {
    const t = trStand(); if (t.tag === trHeute() || tr.laeuft) return;
    const serie = trSerie(t), mal = serie % 7 === 0 ? 2 : 1;
    let r = Math.random() * 100, idx = 0;
    for (let i = 0; i < TR_FELDER.length; i++) { r -= TR_FELDER[i].w; if (r <= 0) { idx = i; break; } }
    const f = TR_FELDER[idx];
    // Sofort speichern – ein Neuladen während des Drehens bringt keinen zweiten Versuch
    const preis = f.staub ? `${f.staub * mal} ✨ Sternenstaub` : f.pack ? `${mal} Booster-Pack${mal > 1 ? "s" : ""}` : `${f.koeder * mal} Köder`;
    lsSet("tagesrad", {tag: trHeute(), serie, preis, doppelt: mal > 1, pack: !!f.pack, koeder: !!f.koeder});
    const s = gStand();
    if (f.staub) s.staub += f.staub * mal;
    if (f.pack) s.bonusPacks = (s.bonusPacks || 0) + mal;
    gSpeichern(s);
    if (f.koeder) { const a = anStand(); a.koeder += f.koeder * mal; anSpeichern(a); }
    try { tagesradPunkt(); } catch {}
    const knopf = document.getElementById("trDreh"); knopf.disabled = true; knopf.textContent = "…";
    const radEl = document.getElementById("trRad"), zeiger = document.getElementById("trZeiger");
    const ziel = 360 * 7 + (360 - idx * 45) + (Math.random() - .5) * 34, dauer = slRuhig() ? 600 : 5600, t0 = performance.now();
    let letztesFeld = 0; tr.laeuft = true; slTon("start");
    const schritt = jetzt => {
      if (!radEl.isConnected) { tr.laeuft = false; return; }
      const x = Math.min(1, (jetzt - t0) / dauer), w = ziel * (1 - Math.pow(1 - x, 4));
      radEl.style.transform = `rotate(${w}deg)`;
      const feld = Math.floor((w + 22.5) / 45);
      if (feld !== letztesFeld) { letztesFeld = feld; slTon("tick"); zeiger.classList.remove("tick"); void zeiger.offsetWidth; zeiger.classList.add("tick"); }
      if (x < 1) tr.raf = requestAnimationFrame(schritt); else trFertig(f, mal, preis);
    };
    tr.raf = requestAnimationFrame(schritt);
  }
  function trFertig(f, mal, preis) {
    tr.laeuft = false;
    const box = inhalt.querySelector(".tr-rad-box"); box?.classList.add("fertig", f.jackpot ? "jackpot" : "gewonnen");
    const knopf = document.getElementById("trDreh"); if (knopf) knopf.textContent = "✓";
    const pos = ((trStand().serie - 1) % 7) + 1; inhalt.querySelectorAll(".tr-serie i").forEach((d, i) => d.classList.toggle("an", i < pos));
    const erg = document.getElementById("trErg");
    if (erg) erg.innerHTML = `<p class="tr-gewinn${f.jackpot ? " jp" : ""}">${f.jackpot ? "💎 JACKPOT! 💎<br>" : "🎉 "}<b>${esc(preis)}</b>${mal > 1 ? " <small>(Serien-Bonus ×2)</small>" : ""}</p>`;
    const akt = document.getElementById("trAkt"); if (akt) akt.innerHTML = trAktionen(trStand());
    slTon(f.jackpot ? "fanfare" : "nice", 3); slKonfetti(f.jackpot ? 120 : 50);
    if (f.staub) slMuenzen(erg, f.jackpot ? 70 : Math.min(40, 8 + f.staub / 6), true);
    else slFunken(erg, 40, ["#ffd65d", "#ff5fa2", "#5fd4ff"]);
    try { gLeisteZeigen(); } catch {}
    try { meldung(preis, {icon: "🎡", titel: "Tagesrad"}); } catch {}
  }
  inhalt.addEventListener("click", e => {
    if (e.target.closest("[data-tr-pack]")) { schliessen(); gachaOeffnen("pack"); }
  });

  // =====================================================================
  // ANGELN – die Katze angelt mit dir. Aktiv mit Drill-Minispiel, nebenbei fängt sie auch allein.
  // =====================================================================
  const FISCHE = [
    {id: "sardine", n: "Sardine", e: "🐟", r: "gewoehnlich", w: 22, cm: [12, 20], wert: 3, hue: 0},
    {id: "hering", n: "Hering", e: "🐟", r: "gewoehnlich", w: 20, cm: [18, 30], wert: 4, hue: 180},
    {id: "barsch", n: "Barsch", e: "🐟", r: "gewoehnlich", w: 16, cm: [15, 40], wert: 5, hue: 80},
    {id: "forelle", n: "Forelle", e: "🐟", r: "gewoehnlich", w: 14, cm: [25, 55], wert: 6, hue: 300},
    {id: "stiefel", n: "Alter Stiefel", e: "👢", r: "muell", w: 6, cm: [28, 32], wert: 1},
    {id: "dose", n: "Rostige Dose", e: "🥫", r: "muell", w: 5, cm: [10, 12], wert: 1},
    {id: "karpfen", n: "Karpfen", e: "🐟", r: "ungewoehnlich", w: 9, cm: [35, 80], wert: 10, hue: 30},
    {id: "lachs", n: "Lachs", e: "🐟", r: "ungewoehnlich", w: 8, cm: [50, 90], wert: 12, hue: 140},
    {id: "hecht", n: "Hecht", e: "🐟", r: "ungewoehnlich", w: 7, cm: [50, 120], wert: 14, hue: 240},
    {id: "wels", n: "Wels", e: "🐟", r: "ungewoehnlich", w: 5, cm: [80, 200], wert: 16, hue: 200},
    {id: "kugelfisch", n: "Kugelfisch", e: "🐡", r: "selten", w: 3.5, cm: [15, 35], wert: 25},
    {id: "koi", n: "Koi", e: "🐠", r: "selten", w: 3, cm: [40, 90], wert: 30},
    {id: "thunfisch", n: "Thunfisch", e: "🐟", r: "selten", w: 2.5, cm: [100, 250], wert: 35, hue: 210},
    {id: "krake", n: "Krake", e: "🐙", r: "episch", w: 1.2, cm: [60, 300], wert: 60},
    {id: "schwertfisch", n: "Schwertfisch", e: "🐬", r: "episch", w: 1, cm: [150, 400], wert: 70, hue: 160},
    {id: "mondfisch", n: "Mondfisch", e: "🐡", r: "episch", w: .9, cm: [150, 330], wert: 80, hue: 40, nacht: true},
    {id: "goldkarpfen", n: "Goldener Karpfen", e: "🐠", r: "legendaer", w: .35, cm: [60, 110], wert: 180, hue: 25, gold: true},
    {id: "kalmar", n: "Tiefsee-Kalmar", e: "🦑", r: "legendaer", w: .3, cm: [400, 1200], wert: 220, nacht: true}
  ];
  const F_RAR = {muell: {n: "Müll", zone: .42, tempo: .6, gewinn: .5}, gewoehnlich: {n: "Gewöhnlich", zone: .34, tempo: .8, gewinn: .42},
    ungewoehnlich: {n: "Ungewöhnlich", zone: .29, tempo: 1.05, gewinn: .36}, selten: {n: "Selten", zone: .24, tempo: 1.3, gewinn: .31},
    episch: {n: "Episch", zone: .2, tempo: 1.6, gewinn: .27}, legendaer: {n: "Legendär", zone: .17, tempo: 1.95, gewinn: .24}};
  const F_NACH = Object.fromEntries(FISCHE.map(f => [f.id, f]));
  const F_IDLE_MIN = 20, F_IDLE_MAX = 10, F_EIMER_MAX = 40, F_VERKAUF_TAG = 100;
  const anStand = () => { const a = {gefangen: {}, rekord: {}, eimer: {}, koeder: 0, idleSeit: 0, gegeben: 0, gesamt: 0, verkauft: {tag: "", n: 0}, ...lsGet("angeln", {})}; if (a.verkauft.tag !== berlinJetzt().tag) a.verkauft = {tag: berlinJetzt().tag, n: 0}; return a; };
  const anSpeichern = a => lsSet("angeln", a);
  const eimerSumme = a => Object.values(a.eimer).reduce((x, y) => x + y, 0);
  const nachts = () => { const h = berlinJetzt().h; return h >= 20 || h < 6; };
  const fischHTML = (f, kl = "") => `<span class="an-fisch r-${f.r}${f.gold ? " gold" : ""} ${kl}" style="--hue:${f.hue || 0}deg">${f.e}</span>`;
  function fischWuerfeln({koeder, idle}) {
    const nacht = nachts();
    const ws = FISCHE.map(f => {
      let w = f.w;
      if (koeder) w *= {muell: .3, selten: 2, episch: 2.5, legendaer: 3}[f.r] || 1;
      if (idle) w *= {episch: .25, legendaer: 0, muell: 1.5}[f.r] ?? 1;
      if (f.nacht) w *= nacht ? 3 : .3;
      return w;
    });
    let r = Math.random() * ws.reduce((a, b) => a + b, 0);
    for (let i = 0; i < FISCHE.length; i++) { r -= ws[i]; if (r <= 0) return FISCHE[i]; }
    return FISCHE[0];
  }
  const groesse = f => Math.round(f.cm[0] + Math.pow(Math.random(), 1.8) * (f.cm[1] - f.cm[0]));
  const an = {seite: "angeln", zustand: "bereit", raf: 0, t: 0, cv: null, cx: null, halten: false, drill: null, fang: null};
  // Während du weg warst: die Katze angelt allein (1 Fisch alle 20 Min., höchstens 10 auf einmal)
  function idleEinsammeln() {
    const a = anStand(), jetzt = Date.now(), takt = F_IDLE_MIN * 60000;
    if (!a.idleSeit) { a.idleSeit = jetzt; anSpeichern(a); return []; }
    let n = Math.min(F_IDLE_MAX, Math.floor((jetzt - a.idleSeit) / takt), F_EIMER_MAX - eimerSumme(a));
    const neu = [];
    for (let i = 0; i < n; i++) { const f = fischWuerfeln({idle: true}), cm = groesse(f); neu.push(f); a.eimer[f.id] = (a.eimer[f.id] || 0) + 1; a.gefangen[f.id] = (a.gefangen[f.id] || 0) + 1; a.gesamt++; if (cm > (a.rekord[f.id] || 0)) a.rekord[f.id] = cm; }
    a.idleSeit = n >= F_IDLE_MAX || n <= 0 && eimerSumme(a) >= F_EIMER_MAX ? jetzt : a.idleSeit + Math.max(0, n) * takt;
    anSpeichern(a);
    return neu;
  }
  function anStart(seite) {
    ksp.stopp = () => { cancelAnimationFrame(an.raf); an.raf = 0; an.halten = false; };
    an.zustand = "bereit"; an.seite = ["angeln", "eimer", "buch"].includes(seite) ? seite : "angeln";   // „Angelbuch“ öffnet direkt das Fischbuch
    const neu = idleEinsammeln();
    anZeichnen(neu.length ? `😺 Während du weg warst, hat die Katze <b>${neu.length} ${neu.length === 1 ? "Fisch" : "Fische"}</b> gefangen: ${neu.map(f => fischHTML(f, "mini")).join("")}` : "");
  }
  function anKopf() {
    const a = anStand();
    return `<div class="an-kopf">
      <div class="an-tabs" role="tablist">${[["angeln", "🎣 Angeln"], ["eimer", `🪣 Eimer (${eimerSumme(a)})`], ["buch", `📖 Fischbuch (${Object.keys(a.gefangen).length}/${FISCHE.length})`]].map(([k, n]) => `<button type="button" role="tab" aria-selected="${an.seite === k}" data-an-seite="${k}">${n}</button>`).join("")}</div>
      <div class="an-werte"><span title="Köder erhöhen die Chance auf seltene Fische. Gibt es am Tagesrad.">🪱 Köder: <b>${a.koeder}</b></span><span>${nachts() ? "🌙 Nacht – andere Fische beißen" : "☀ Tag"}</span></div></div>`;
  }
  function anZeichnen(meldungHTML) {
    cancelAnimationFrame(an.raf); an.raf = 0;
    const a = anStand();
    let haupt = "";
    if (an.seite === "angeln") {
      haupt = `<div class="an-szene"><canvas id="anCv" width="720" height="360"></canvas><div class="an-fang" id="anFang" hidden></div></div>
        <div class="an-drill" id="anDrill" hidden><div class="an-spur" id="anSpur"><i class="an-zone" id="anZone"></i><span class="an-ico" id="anIco">🐟</span></div><div class="an-fortschritt"><i id="anFort"></i></div><small>Halte gedrückt (Maus, Finger oder Leertaste), damit der Fisch im grünen Bereich bleibt!</small></div>
        <div class="an-steuer"><button type="button" class="an-haupt" id="anKnopf">🎣 Auswerfen</button>
          ${a.koeder ? `<label class="an-koeder"><input type="checkbox" id="anKoeder" ${lsGet("anKoederAn", false) ? "checked" : ""}> 🪱 Köder benutzen (${a.koeder})</label>` : ""}</div>
        <p class="an-info" id="anInfo">${meldungHTML || "Wirf die Angel aus und warte, bis der Schwimmer untertaucht. Dann schnell <b>Anschlagen</b>!"}</p>
        <p class="an-klein">Die Katze angelt auch allein, wenn du weg bist (alle ${F_IDLE_MIN} Min. ein Fisch, bis zu ${F_IDLE_MAX}).</p>`;
    } else if (an.seite === "eimer") {
      const liste = FISCHE.filter(f => a.eimer[f.id] > 0), rest = Math.max(0, F_VERKAUF_TAG - a.verkauft.n);
      haupt = `${meldungHTML ? `<p class="an-info">${meldungHTML}</p>` : ""}<p class="an-klein">Eimer: ${eimerSumme(a)}/${F_EIMER_MAX} · Der Händler zahlt heute noch bis zu <b>${rest} ✨</b> · Der Katze gegeben: <b>${a.gegeben}</b> 🐱</p>
        ${liste.length ? `<ul class="an-eimer">${liste.map(f => `<li class="r-${f.r}">${fischHTML(f)}<div><b>${f.n}</b><small>${F_RAR[f.r].n} · ${f.wert} ✨ pro Stück</small></div><span class="an-anz">×${a.eimer[f.id]}</span>
          <button type="button" class="ksp-knopf" data-an-verkauf="${f.id}" ${rest ? "" : "disabled"}>Verkaufen</button><button type="button" class="ksp-knopf" data-an-geben="${f.id}">🐱 Geben</button></li>`).join("")}</ul>
          <div class="an-alle"><button type="button" class="ksp-knopf" data-an-verkauf="*" ${rest ? "" : "disabled"}>💰 Alles verkaufen</button><button type="button" class="ksp-knopf" data-an-geben="*">😻 Alles der Katze geben</button></div>`
        : '<p class="an-leer">Dein Eimer ist leer. Ab ans Wasser! 🎣</p>'}`;
    } else {
      const arten = Object.keys(a.gefangen).length;
      haupt = `<p class="an-klein">${arten} von ${FISCHE.length} Arten entdeckt · ${a.gesamt} Fänge insgesamt</p>
        <div class="an-buch">${FISCHE.map(f => a.gefangen[f.id] ? `<div class="an-b r-${f.r}">${fischHTML(f)}<b>${f.n}</b><small>${F_RAR[f.r].n}${f.nacht ? " · 🌙" : ""}</small><small>×${a.gefangen[f.id]} · Rekord ${a.rekord[f.id] || "?"} cm</small></div>`
          : `<div class="an-b leer"><span class="an-fisch">❔</span><b>???</b><small>${F_RAR[f.r].n}${f.nacht ? " · 🌙 nachts" : ""}</small></div>`).join("")}</div>
        <h4 class="an-h">🏠 Deko fürs Katzenzimmer</h4><ul class="an-deko">${AN_DEKO.map(([n, txt, ok]) => `<li class="${ok(a) ? "ok" : ""}">${ok(a) ? "✅" : "🔒"} <b>${n}</b> <small>${txt}</small></li>`).join("")}</ul>`;
    }
    inhalt.innerHTML = `<div class="an-wurzel">${anKopf()}${haupt}</div>`;
    if (an.seite === "angeln") { an.cv = document.getElementById("anCv"); an.cx = an.cv.getContext("2d"); an.zustand = "bereit"; anLoop(); }
  }
  const AN_DEKO = [
    ["Angler-Pokal", "10 verschiedene Arten fangen", a => Object.keys(a.gefangen).length >= 10],
    ["Koi-Becken", "einen Koi fangen", a => a.gefangen.koi > 0],
    ["Kraken-Plüsch", "eine Krake fangen", a => a.gefangen.krake > 0],
    ["Schwertfisch-Trophäe", "einen Schwertfisch fangen", a => a.gefangen.schwertfisch > 0],
    ["Goldener Karpfen", "den Goldenen Karpfen fangen", a => a.gefangen.goldkarpfen > 0],
    ["Stiefel mit Blume", "einen alten Stiefel angeln", a => a.gefangen.stiefel > 0],
    ["Goldener Napf", "der Katze 50 Fische geben", a => a.gegeben >= 50],
    ["Angel an der Wand", "100 Fische fangen", a => a.gesamt >= 100]
  ];
  // ---------- Szene (Canvas) ----------
  const KATZE_PX = ["..g......g..", ".gg......gg.", ".gggggggggg.", ".gdggggggdg.", ".gkwggggkwg.", ".ggggppgggg.", "..gwwwwwwg..", "..gggggggg..", ".gdggggggdgg", ".gggggggggg.t", ".gdggggggdg.t", ".gwwg..gwwg.t"];
  const KATZE_F = {g: "#8a8f98", d: "#5c616b", w: "#f2f2f2", k: "#1a1a1a", p: "#f29bb0", t: "#6d727c"};
  function anLoop() {
    let vorher = performance.now();
    const loop = jetzt => {
      if (!an.cv?.isConnected || !fenster.classList.contains("offen")) { an.raf = 0; return; }
      const dt = Math.min(.05, (jetzt - vorher) / 1000); vorher = jetzt; an.t += dt;
      anLogik(dt); anSzene();
      an.raf = requestAnimationFrame(loop);
    };
    an.raf = requestAnimationFrame(loop);
  }
  function anSzene() {
    const cx = an.cx, W = 720, H = 360, t = an.t, nacht = nachts();
    const himmel = cx.createLinearGradient(0, 0, 0, 190);
    himmel.addColorStop(0, nacht ? "#0b1030" : "#6fb8f2"); himmel.addColorStop(1, nacht ? "#2a3060" : "#d4ecff");
    cx.fillStyle = himmel; cx.fillRect(0, 0, W, 190);
    if (nacht) { cx.fillStyle = "#fff"; for (let i = 0; i < 40; i++) { const x = (i * 97) % W, y = (i * 53) % 150; cx.globalAlpha = .4 + .4 * Math.sin(t * 2 + i); cx.fillRect(x, y, 2, 2); } cx.globalAlpha = 1;
      cx.fillStyle = "#fff6c8"; cx.beginPath(); cx.arc(600, 60, 24, 0, 6.28); cx.fill(); cx.fillStyle = "#2a3060"; cx.beginPath(); cx.arc(611, 53, 22, 0, 6.28); cx.fill(); }
    else { cx.fillStyle = "#fff4b0"; cx.beginPath(); cx.arc(600, 62, 28, 0, 6.28); cx.fill(); cx.fillStyle = "rgba(255,255,255,.85)"; [[120, 60], [330, 40], [470, 90]].forEach(([x, y], i) => { const ox = (x + t * (6 + i * 2)) % (W + 120) - 60; cx.beginPath(); cx.arc(ox, y, 18, 0, 6.28); cx.arc(ox + 20, y - 8, 22, 0, 6.28); cx.arc(ox + 42, y, 17, 0, 6.28); cx.fill(); }); }
    cx.fillStyle = nacht ? "#16263a" : "#4f9a5a"; cx.beginPath(); cx.moveTo(0, 190); for (let x = 0; x <= W; x += 40) cx.lineTo(x, 170 - Math.sin(x / 90) * 18 - Math.sin(x / 37) * 6); cx.lineTo(W, 190); cx.fill();
    const wasser = cx.createLinearGradient(0, 188, 0, H);
    wasser.addColorStop(0, nacht ? "#1b3358" : "#3d9ad8"); wasser.addColorStop(1, nacht ? "#08142a" : "#14507f");
    cx.fillStyle = wasser; cx.fillRect(0, 188, W, H - 188);
    cx.strokeStyle = nacht ? "rgba(160,190,255,.18)" : "rgba(255,255,255,.28)"; cx.lineWidth = 2;
    for (let r = 0; r < 7; r++) { const y = 205 + r * 22; cx.beginPath(); for (let x = 0; x <= W; x += 12) { const yy = y + Math.sin(x / 40 + t * (1.2 + r * .1) + r) * 2.5; x ? cx.lineTo(x, yy) : cx.moveTo(x, yy); } cx.stroke(); }
    // Steg
    cx.fillStyle = "#6b4426"; for (let i = 0; i < 4; i++) cx.fillRect(28 + i * 60, 236, 12, 90);
    cx.fillStyle = "#9a6a3f"; cx.fillRect(0, 226, 250, 16); cx.fillStyle = "#7a5232"; for (let x = 0; x < 250; x += 26) cx.fillRect(x, 226, 2, 16);
    // Katze (Pixel)
    const P = 6, kx = 150, ky = 226 - KATZE_PX.length * P, wippen = an.zustand === "drill" ? Math.round(Math.sin(t * 18)) : 0;
    KATZE_PX.forEach((zeile, y) => [...zeile].forEach((c, x) => { if (KATZE_F[c]) { cx.fillStyle = KATZE_F[c]; cx.fillRect(kx + x * P + wippen, ky + y * P, P, P); } }));
    if (an.zustand === "fang" || an.herzBis > t) { cx.font = "22px system-ui"; cx.fillText("❤", kx + 60, ky - 6 - Math.sin(t * 4) * 4); }
    // Angel + Schnur + Schwimmer
    const spitze = [268, 120];
    cx.strokeStyle = "#3a2414"; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(kx + 60, ky + 40); cx.lineTo(...spitze); cx.stroke();
    let bx = 268, by = 160;
    if (an.zustand === "wurf") { const x = Math.min(1, (t - an.t0) / .6); bx = 268 + (an.ziel - 268) * x; by = 120 + (an.wy - 120) * x - Math.sin(x * Math.PI) * 70; }
    else if (an.zustand !== "bereit") { bx = an.ziel; by = an.wy + Math.sin(t * 2.2) * 2 + (an.zustand === "biss" ? 9 + Math.sin(t * 30) * 2 : an.knabbern > t ? 4 : 0) + (an.zustand === "drill" ? Math.sin(t * 9) * 4 : 0); }
    cx.strokeStyle = "rgba(255,255,255,.7)"; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(...spitze);
    an.zustand === "bereit" ? cx.lineTo(bx, by) : cx.quadraticCurveTo((spitze[0] + bx) / 2, Math.max(spitze[1], by) + 30, bx, by); cx.stroke();
    if (an.zustand !== "bereit") {
      if (an.zustand === "biss" || an.knabbern > t) { cx.strokeStyle = "rgba(255,255,255,.55)"; for (let k = 0; k < 2; k++) { const rr = ((t * 30 + k * 12) % 26) + 6; cx.beginPath(); cx.ellipse(bx, an.wy + 6, rr, rr * .3, 0, 0, 6.28); cx.stroke(); } }
      cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(bx, by, 7, 0, 6.28); cx.fill(); cx.fillStyle = "#e0303a"; cx.beginPath(); cx.arc(bx, by, 7, Math.PI, 0); cx.fill();
      if (an.zustand === "biss") { cx.fillStyle = "#ffd65d"; cx.font = "bold 34px system-ui"; cx.fillText("!", bx - 6, by - 22 - Math.abs(Math.sin(t * 10)) * 6); }
    }
  }
  // ---------- Ablauf ----------
  function anInfo(html) { const e = document.getElementById("anInfo"); if (e) e.innerHTML = html; }
  function anKnopf(text, kl = "") { const b = document.getElementById("anKnopf"); if (b) { b.textContent = text; b.className = "an-haupt " + kl; } }
  function anAuswerfen() {
    const a = anStand(), k = document.getElementById("anKoeder");
    an.koeder = !!(k?.checked && a.koeder > 0);
    if (k) lsSet("anKoederAn", k.checked);
    if (an.koeder) { a.koeder--; anSpeichern(a); k.parentElement.lastChild.textContent = ` 🪱 Köder benutzen (${a.koeder})`; if (!a.koeder) k.checked = false; }
    an.zustand = "wurf"; an.t0 = an.t; an.ziel = 420 + Math.random() * 220; an.wy = 232 + Math.random() * 60;
    an.bissBei = an.t + .6 + (2.2 + Math.random() * 5) * (an.koeder ? .7 : 1); an.knabbern = 0; an.naechstesKnabbern = an.t + 1.2 + Math.random() * 1.5;
    anKnopf("⏳ Warten …", "warten"); anInfo(an.koeder ? "🪱 Mit Köder ausgeworfen – seltene Fische beißen eher." : "Geduld … warte, bis der Schwimmer richtig untertaucht.");
    slTon("start");
  }
  function anLogik(dt) {
    const t = an.t;
    if (an.zustand === "wurf" && t - an.t0 > .6) an.zustand = "warten";
    if (an.zustand === "warten") {
      if (t > an.naechstesKnabbern && t < an.bissBei - .6) { an.knabbern = t + .25; an.naechstesKnabbern = t + .9 + Math.random() * 1.8; }
      if (t >= an.bissBei) { an.zustand = "biss"; an.bissEnde = t + 1.05; anKnopf("❗ ANSCHLAGEN!", "biss"); anInfo("<b>Jetzt!</b> Es hat angebissen!"); slTon("tick"); try { navigator.vibrate?.(80); } catch {} }
    }
    if (an.zustand === "biss" && t > an.bissEnde) { an.zustand = "bereit"; anKnopf("🎣 Nochmal auswerfen"); anInfo("Zu langsam – der Fisch hat sich den Köder geschnappt und ist weg. 🫧"); }
    if (an.zustand === "drill") anDrill(dt);
  }
  function anAnschlagen() {
    if (an.zustand === "warten") { an.zustand = "bereit"; anKnopf("🎣 Nochmal auswerfen"); anInfo("Zu früh angeschlagen – der Fisch ist erschrocken weggeschwommen. Warte aufs <b>!</b>"); return; }
    if (an.zustand !== "biss") return;
    const f = fischWuerfeln({koeder: an.koeder}), r = F_RAR[f.r];
    an.fisch = f; an.zustand = "drill";
    an.drill = {zone: r.zone, zp: .5 - r.zone / 2, zv: 0, fp: .5, ft: .5, wechsel: 0, fort: .3, tempo: r.tempo, gewinn: r.gewinn};
    document.getElementById("anDrill").hidden = false;
    document.getElementById("anIco").innerHTML = f.r === "muell" ? "❔" : "🐟";
    anKnopf("💪 Halten zum Einholen", "drill");
    anInfo(`Da zappelt was${f.r === "legendaer" || f.r === "episch" ? " – und es ist <b>stark</b>!" : "!"} Halte den Fisch im grünen Bereich.`);
  }
  function anDrill(dt) {
    const d = an.drill, t = an.t;
    d.zv += (an.halten ? 2.8 : -2.4) * dt; d.zv = Math.max(-1.3, Math.min(1.3, d.zv));
    d.zp += d.zv * dt;
    if (d.zp < 0) { d.zp = 0; d.zv = Math.max(0, d.zv) * .3; } if (d.zp > 1 - d.zone) { d.zp = 1 - d.zone; d.zv = Math.min(0, d.zv) * .3; }
    if (t > d.wechsel) { d.ft = .05 + Math.random() * .9; d.wechsel = t + (.35 + Math.random() * 1.1) / d.tempo; }
    d.fp += (d.ft - d.fp) * Math.min(1, dt * 2.4 * d.tempo);
    const drin = d.fp >= d.zp && d.fp <= d.zp + d.zone;
    d.fort += (drin ? d.gewinn : -.2 - d.tempo * .04) * dt;
    const zone = document.getElementById("anZone"), ico = document.getElementById("anIco"), fort = document.getElementById("anFort");
    if (zone) { zone.style.left = d.zp * 100 + "%"; zone.style.width = d.zone * 100 + "%"; zone.classList.toggle("drin", drin); }
    if (ico) ico.style.left = d.fp * 100 + "%";
    if (fort) fort.style.width = Math.max(0, Math.min(1, d.fort)) * 100 + "%";
    if (d.fort >= 1) anGefangen();
    else if (d.fort <= 0) { an.zustand = "bereit"; an.halten = false; document.getElementById("anDrill").hidden = true; anKnopf("🎣 Nochmal auswerfen"); anInfo("Die Schnur war zu locker – der Fisch hat sich losgerissen. 🫧"); }
  }
  function anGefangen() {
    const f = an.fisch, cm = groesse(f), a = anStand(), neuArt = !a.gefangen[f.id], rekord = cm > (a.rekord[f.id] || 0);
    const dekoVorher = AN_DEKO.filter(([, , ok]) => ok(a)).length;
    a.gefangen[f.id] = (a.gefangen[f.id] || 0) + 1; a.gesamt++; if (rekord) a.rekord[f.id] = cm;
    const platz = eimerSumme(a) < F_EIMER_MAX; if (platz) a.eimer[f.id] = (a.eimer[f.id] || 0) + 1;
    anSpeichern(a);
    const neueDeko = AN_DEKO.filter(([, , ok]) => ok(a)).slice(0);
    an.zustand = "fang"; an.halten = false; an.fang = {f, platz}; an.fangZeit = an.t;
    document.getElementById("anDrill").hidden = true;
    const box = document.getElementById("anFang");
    box.innerHTML = `<div class="an-karte r-${f.r}">${neuArt ? '<i class="an-neu">NEU!</i>' : ""}${fischHTML(f, "gross")}<b>${f.n}</b><small>${F_RAR[f.r].n} · ${cm} cm${rekord && !neuArt ? " · 🏆 Rekord!" : ""}</small>
      ${neueDeko.length > dekoVorher ? '<p class="an-deko-neu">🏠 Neue Deko fürs Katzenzimmer freigeschaltet!</p>' : ""}
      <div class="an-fang-knoepfe"><button type="button" class="ksp-knopf" data-an-fang="verkauf">💰 +${f.wert} ✨</button><button type="button" class="ksp-knopf" data-an-fang="geben">🐱 Der Katze</button><button type="button" class="ksp-knopf haupt" data-an-fang="weiter">${platz ? "🪣 Behalten" : "Weiter"}</button></div>
      ${platz ? "" : '<small class="an-voll">Dein Eimer ist voll – verkaufen oder der Katze geben!</small>'}</div>`;
    box.hidden = false;
    anKnopf("🎣 Auswerfen"); anInfo(`Gefangen: <b>${f.n}</b>!`);
    slTon(["episch", "legendaer"].includes(f.r) ? "fanfare" : "nice", 2);
    if (["selten", "episch", "legendaer"].includes(f.r)) slKonfetti(f.r === "legendaer" ? 100 : 40);
    slFunken(box, 24, ["#ffd65d", "#5fd4ff", "#fff"]);
  }
  function anVerkaufen(ids) {
    const a = anStand(); let rest = Math.max(0, F_VERKAUF_TAG - a.verkauft.n), summe = 0, stueck = 0;
    for (const id of ids) { const f = F_NACH[id]; while (a.eimer[id] > 0 && rest >= f.wert) { a.eimer[id]--; rest -= f.wert; summe += f.wert; stueck++; } if (!a.eimer[id]) delete a.eimer[id]; }
    a.verkauft.n += summe; anSpeichern(a);
    if (summe) { const s = gStand(); s.staub += summe; gSpeichern(s); try { gLeisteZeigen(); } catch {} slTon("klein", 1); }
    return {summe, stueck, voll: rest <= 0 || ids.some(id => a.eimer[id] > 0)};
  }
  function anGeben(ids) {
    const a = anStand(); let n = 0; const vorher = AN_DEKO.filter(([, , ok]) => ok(a)).length;
    for (const id of ids) { n += a.eimer[id] || 0; delete a.eimer[id]; }
    a.gegeben += n; anSpeichern(a);
    an.herzBis = an.t + 3;
    return {n, deko: AN_DEKO.filter(([, , ok]) => ok(a)).length > vorher};
  }
  inhalt.addEventListener("click", e => {
    if (ksp.art !== "angeln") return;
    const t = e.target;
    const se = t.closest("[data-an-seite]"); if (se) { an.seite = se.dataset.anSeite; an.zustand = "bereit"; return anZeichnen(); }
    if (t.closest("#anKnopf")) { if (an.zustand === "bereit" || an.zustand === "fang") { document.getElementById("anFang").hidden = true; anAuswerfen(); } else if (an.zustand === "warten" || an.zustand === "biss") anAnschlagen(); return; }
    const fa = t.closest("[data-an-fang]"); if (fa && an.fang) {
      const {f, platz} = an.fang, art = fa.dataset.anFang;
      if (art === "verkauf") {
        if (!platz) { const a = anStand(); a.eimer[f.id] = (a.eimer[f.id] || 0) + 1; anSpeichern(a); }
        const r = anVerkaufen([f.id]); anInfo(r.summe ? `+${r.summe} ✨ für ${f.n}.` : "Der Händler kauft heute nichts mehr – gib den Fisch lieber der Katze! 🐱");
        if (!r.summe && !platz) { const a = anStand(); a.eimer[f.id]--; if (!a.eimer[f.id]) delete a.eimer[f.id]; anSpeichern(a); return; }
      } else if (art === "geben") {
        const a = anStand(); if (platz) { a.eimer[f.id]--; if (!a.eimer[f.id]) delete a.eimer[f.id]; } a.gegeben++; anSpeichern(a); an.herzBis = an.t + 3;
        anInfo(`😻 Die Katze schnurrt glücklich. (${a.gegeben} Fische gegeben)`);
      }
      an.fang = null; an.zustand = "bereit"; document.getElementById("anFang").hidden = true;
      inhalt.querySelector(".an-kopf").outerHTML = anKopf();
      return;
    }
    const vk = t.closest("[data-an-verkauf]"); if (vk) {
      const a = anStand(), ids = vk.dataset.anVerkauf === "*" ? Object.keys(a.eimer) : [vk.dataset.anVerkauf];
      const r = anVerkaufen(ids);
      return anZeichnen(r.summe ? `💰 ${r.stueck} ${r.stueck === 1 ? "Fisch" : "Fische"} verkauft: <b>+${r.summe} ✨</b>${r.voll ? " – mehr kauft der Händler heute nicht." : ""}` : "Der Händler kauft heute nichts mehr. Gib die Fische der Katze! 🐱");
    }
    const gb = t.closest("[data-an-geben]"); if (gb) {
      const a = anStand(), ids = gb.dataset.anGeben === "*" ? Object.keys(a.eimer) : [gb.dataset.anGeben];
      const r = anGeben(ids);
      return anZeichnen(`😻 Die Katze hat ${r.n} ${r.n === 1 ? "Fisch" : "Fische"} verputzt und schnurrt zufrieden.${r.deko ? " <b>🏠 Neue Deko freigeschaltet!</b>" : ""}`);
    }
  });
  // Halten für den Drill: Maus/Finger oder Leertaste
  const anHalten = an_ => { if (ksp.art === "angeln" && an.zustand === "drill") an.halten = an_; };
  inhalt.addEventListener("pointerdown", e => { if (an.zustand === "drill" && (e.target.closest(".an-drill,.an-szene,#anKnopf"))) { e.preventDefault(); anHalten(true); } });
  addEventListener("pointerup", () => anHalten(false)); addEventListener("pointercancel", () => anHalten(false)); addEventListener("blur", () => anHalten(false));
  document.addEventListener("keydown", e => {
    if (!fenster.classList.contains("offen") || ksp.art !== "angeln" || e.target.closest?.("input,textarea")) return;
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault(); if (e.repeat) return;
      if (an.zustand === "drill") anHalten(true);
      else if (an.zustand === "fang") { if (an.t - an.fangZeit > .9) inhalt.querySelector('[data-an-fang="weiter"]')?.click(); }
      else document.getElementById("anKnopf")?.click();
    }
  });
  document.addEventListener("keyup", e => { if (e.key === " ") anHalten(false); });
  window.angelnStand = anStand;

})();
