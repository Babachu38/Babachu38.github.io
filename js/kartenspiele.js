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
  const TAGES_LOHN = {memory: 3, solitaer: 2};   // so oft pro Tag gibt es Sternenstaub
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
    uhrStopp(); fenster.classList.remove("offen"); document.body.style.overflow = "";
    if (typeof mlTrennenExtern === "function") mlTrennenExtern();
    removeEventListener("resize", solLayout);
  }
  fenster.querySelector("[data-ksp-zu]").addEventListener("click", schliessen);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && fenster.classList.contains("offen")) { e.stopImmediatePropagation(); schliessen(); } }, true);

  async function kspielOeffnen(art) {
    ksp.art = art; fenster.classList.add("offen"); document.body.style.overflow = "hidden";
    fenster.classList.toggle("ksp-sol", art === "solitaer");
    titel.textContent = {memory: "🧠 Memory", solitaer: "♠ Karten-Solitär", slots: "🎰 Slotmaschine"}[art] || "Kartenspiele";
    inhalt.innerHTML = '<p class="info">Lädt …</p>';
    try { await gLaden(); if (art === "solitaer") await dDatenLaden(); }
    catch { inhalt.innerHTML = '<p class="info">Die Karten konnten nicht geladen werden.</p>'; return; }
    art === "memory" ? memStart() : art === "slots" ? slotStart() : solStart();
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
  window.kspTun = () => ksp.art === "slots" ? "dreht an der Slotmaschine" : ksp.art === "solitaer" ? "spielt Karten-Solitär" : ml.laeuft ? `spielt Memory gegen ${ml.namen[1 - mlIch()] || "jemanden"}` : "spielt Memory";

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

  const SP_LOHN = {1: 40, 2: 80, 4: 150};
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
      <p class="info">${rek ? `🏆 Bestzeit ${zeit(rek.sek)} · ${rek.zuege} Züge · ` : ""}${rest ? `Heute gibt es noch ${rest}× Sternenstaub für einen Sieg.` : "Für heute gab es schon genug Sternenstaub."}</p></div>`;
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
  const slSt = {einsatz: 10, dreht: false, fs: null, turbo: false, info: false};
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
        <div class="slot-walzen">${f.map((w, i) => `<div class="slot-walze"><div class="slot-band" id="slBand${i}">${w.map(slZelle).join("")}</div></div>`).join("")}</div>
        <svg class="slot-linien" id="slLinien" viewBox="0 0 500 300" preserveAspectRatio="none" aria-hidden="true"></svg>
        <div class="slot-gross" id="slGross" hidden></div>
      </div>
      <div class="slot-meldung" id="slMeldung" aria-live="polite">Viel Glück! Drück auf <b>Drehen</b> oder die Leertaste.</div>
      <div class="slot-knoepfe">
        <button type="button" class="ksp-knopf" data-sl-info>📜 Gewinne</button>
        <button type="button" class="slot-dreh" id="slDreh" data-sl-dreh>DREHEN</button>
        <label class="ksp-option"><input type="checkbox" id="slTurbo" ${slSt.turbo ? "checked" : ""}> ⚡ Turbo</label>
        <button type="button" class="ksp-knopf" data-sl-ton aria-label="Ton an/aus">${slTonAn() ? "🔊" : "🔇"}</button>
      </div>
      <div class="slot-info" id="slInfo" hidden></div>
      <p class="info" id="slBilanz"></p>
    </div>`;
    slBilanz(); slFsZeigen();
    if (slSt.fs) setTimeout(() => slDrehen(), 700);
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
  async function slDrehen() {
    if (slSt.dreht || ksp.art !== "slots" || !fenster.classList.contains("offen")) return;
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
    slMeldung(fsAktiv ? "Freispiel …" : "Dreht …");
    await slAnimieren(f);
    if (!document.getElementById("slStaub")) { slSt.dreht = false; return; }   // Fenster inzwischen gewechselt
    await slGewinneZeigen(f, linien, scat, nSc, gewinn, einsatz, bonus, fsAktiv);
    if (!document.getElementById("slStaub")) { slSt.dreht = false; return; }
    document.getElementById("slStaub").textContent = gStand().staub;
    slBilanz();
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
      slMeldung(fsAktiv ? "Leider nichts – weiter geht's!" : ["Leider nichts.", "Knapp daneben …", "Nichts dabei.", "Nochmal?"][Math.floor(Math.random() * 4)]);
      return;
    }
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
    const t0 = performance.now();
    const tick = () => { const x = Math.min(1, (performance.now() - t0) / dauer), w = Math.round(ziel * (1 - Math.pow(1 - x, 3))); el.textContent = w; beiSchritt?.(w); if (x < 1 && el.isConnected) requestAnimationFrame(tick); };
    tick();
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
    if (!slPart.cv) {
      slPart.cv = document.createElement("canvas"); slPart.cv.className = "slot-partikel"; fenster.appendChild(slPart.cv);
      slPart.cx = slPart.cv.getContext("2d");
    }
    const d = Math.min(1.5, devicePixelRatio || 1), w = innerWidth, h = innerHeight;
    if (slPart.cv.width !== Math.round(w * d)) { slPart.cv.width = Math.round(w * d); slPart.cv.height = Math.round(h * d); slPart.cx.setTransform(d, 0, 0, d, 0, 0); }
    return slPart.cx;
  }
  function slStarteLoop() {
    if (slPart.laeuft) return; slPart.laeuft = true;
    let vorher = performance.now();
    const loop = jetzt => {
      const cx = slCanvas(), dt = Math.min(2.5, (jetzt - vorher) / 16.7); vorher = jetzt;
      cx.clearRect(0, 0, innerWidth, innerHeight);
      slPart.liste = slPart.liste.filter(p => (p.leben -= dt) > 0 && p.y < innerHeight + 40);
      for (const p of slPart.liste) {
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.dreh += p.vd * dt;
        cx.globalAlpha = Math.min(1, p.leben / 25);
        if (p.art === "muenze") {
          const sx = Math.abs(Math.cos(p.dreh)) * p.r;
          cx.fillStyle = "#b8860b"; cx.beginPath(); cx.ellipse(p.x, p.y, sx + 1.2, p.r + 1.2, 0, 0, 6.28); cx.fill();
          cx.fillStyle = "#ffd65d"; cx.beginPath(); cx.ellipse(p.x, p.y, sx, p.r, 0, 0, 6.28); cx.fill();
          if (sx > p.r * .4) { cx.fillStyle = "#fff5c0"; cx.beginPath(); cx.ellipse(p.x - sx * .3, p.y - p.r * .35, sx * .25, p.r * .2, 0, 0, 6.28); cx.fill(); }
        } else if (p.art === "konfetti") {
          cx.save(); cx.translate(p.x, p.y); cx.rotate(p.dreh); cx.scale(1, Math.cos(p.dreh * 1.7)); cx.fillStyle = p.c; cx.fillRect(-p.r, -p.r * .45, p.r * 2, p.r * .9); cx.restore();
        } else {   // Funke
          cx.fillStyle = p.c; cx.beginPath(); cx.arc(p.x, p.y, p.r * Math.min(1, p.leben / 20), 0, 6.28); cx.fill();
        }
      }
      cx.globalAlpha = 1;
      if (slPart.liste.length && fenster.classList.contains("offen")) requestAnimationFrame(loop);
      else { slPart.laeuft = false; slPart.liste = []; cx.clearRect(0, 0, innerWidth, innerHeight); }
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
})();
