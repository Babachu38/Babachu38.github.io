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
    titel.textContent = art === "memory" ? "🧠 Memory" : "♠ Karten-Solitär";
    inhalt.innerHTML = '<p class="info">Lädt …</p>';
    try { await gLaden(); if (art === "solitaer") await dDatenLaden(); }
    catch { inhalt.innerHTML = '<p class="info">Die Karten konnten nicht geladen werden.</p>'; return; }
    art === "memory" ? memStart() : solStart();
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
  window.kspTun = () => ksp.art === "solitaer" ? "spielt Karten-Solitär" : ml.laeuft ? `spielt Memory gegen ${ml.namen[1 - mlIch()] || "jemanden"}` : "spielt Memory";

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
  const RANG = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "B", "D", "K"];
  let sol = null;
  const solBrett = () => inhalt.querySelector(".sol-brett");

  function solEigene() {
    const s = gStand(), nach = Object.fromEntries(SOL_EL.map(e => [e, []]));
    for (const k of g.karten) {
      if (!(s.karten[k.id] > 0) || !k.bild) continue;
      const d = dDef(k.id); if (d && nach[d.attr]) nach[d.attr].push({k, d});
    }
    return nach;
  }

  function solStart() {
    uhrStopp();
    const nach = solEigene(), fehlt = SOL_EL.filter(e => nach[e].length < 13);
    if (fehlt.length) {
      inhalt.innerHTML = `<div class="ksp-start ksp-gesperrt"><div class="ksp-schloss">🔒</div>
        <h3>Karten-Solitär ist noch gesperrt</h3>
        <p>Die vier Kartenfarben sind Duell-Elemente. Du brauchst pro Element <b>13 verschiedene eigene Karten</b> (ab „Selten“ haben Karten ein Element).</p>
        <div class="sol-fortschritt">${SOL_EL.map(e => { const n = Math.min(13, nach[e].length);
          return `<div><span>${D_ATTR[e].s} ${D_ATTR[e].n}</span><div class="ksp-balken" style="--c:${D_ATTR[e].c}"><i style="width:${Math.round(n / 13 * 100)}%"></i></div><b>${nach[e].length}/13</b></div>`; }).join("")}</div>
        <p class="info">Welches Element eine Karte hat, siehst du im Album beim Duell-Filter.</p></div>`;
      return;
    }
    const rek = lsGet("solRekord", null), rest = lohnRest("solitaer"), drei = lsGet("solDrei", false);
    inhalt.innerHTML = `<div class="ksp-start">
      <p>Klassisches Klondike mit deinen Karten. Lege die Karten absteigend und <b>abwechselnd warm und kalt</b> an:</p>
      <div class="sol-regel"><span class="warm">🔥 Feuer · ☀ Licht = warm</span><span class="kalt">💧 Wasser · 🌑 Finsternis = kalt</span></div>
      <p>Ziel: Alle vier Elemente von <b>Ass</b> (schwächste Karte) bis <b>König</b> (stärkste Karte) ablegen. Der Rang hängt von der Duell-Power ab – jede Partie mischt neue Karten.</p>
      <label class="ksp-option"><input type="checkbox" id="solDrei" ${drei ? "checked" : ""}> Drei Karten ziehen (schwerer)</label>
      <div class="ksp-knoepfe"><button type="button" class="ksp-knopf haupt" data-sol-neu>Spiel starten</button>${sol && !sol.fertig ? '<button type="button" class="ksp-knopf" data-sol-weiter>Weiterspielen</button>' : ""}</div>
      <p class="info">${rek ? `🏆 Bestzeit ${zeit(rek.sek)} · ${rek.zuege} Züge · ` : ""}${rest ? `Heute gibt es noch ${rest}× +60 ✨ für einen Sieg.` : "Für heute gab es schon genug Sternenstaub."}</p></div>`;
  }

  function solNeu() {
    const nach = solEigene(), karten = {};
    let n = 0;
    for (const e of SOL_EL) {
      mischen(nach[e]).slice(0, 13).sort((a, b) => a.d.atk - b.d.atk || a.d.leben - b.d.leben || a.k.titel.localeCompare(b.k.titel))
        .forEach(({k, d}, r) => { const id = "c" + n++; karten[id] = {id, k, d, el: e, rang: r + 1, warm: WARM.has(e)}; });
    }
    const ids = mischen(Object.keys(karten)), tab = [], offen = new Set();
    for (let i = 0; i < 7; i++) { tab.push(ids.splice(0, i + 1)); offen.add(tab[i][i]); }
    sol = {karten, stock: ids, waste: [], found: Object.fromEntries(SOL_EL.map(e => [e, []])), tab, offen, zuege: 0, sek: 0, verlauf: [], fertig: false, drei: lsGet("solDrei", false), gestartet: false};
    solAufbauen();
  }

  async function solAufbauen() {
    inhalt.innerHTML = '<p class="info">Mischt …</p>';
    await bilderLaden(Object.values(sol.karten).map(c => c.k.bild));
    const rueck = rueckKlein();
    inhalt.innerHTML = `<div class="ksp-leiste"><span>Züge <b id="solZuege">${sol.zuege}</b></span><span>Zeit <b id="solZeit">${zeit(sol.sek)}</b></span>
      <button type="button" class="ksp-knopf" data-sol-undo>↶ Zurück</button><button type="button" class="ksp-knopf" data-sol-auto hidden>⚡ Fertig legen</button>
      <button type="button" class="ksp-knopf" data-sol-neu>↻ Neu</button><button type="button" class="ksp-knopf" data-sol-menue>Regeln</button></div>
      <div class="sol-brett">
        <div class="sol-platz" data-platz="stock"><span>↻</span></div><div class="sol-platz leer-platz" data-platz="waste"></div>
        ${SOL_EL.map(e => `<div class="sol-platz" data-platz="f-${e}" style="--c:${D_ATTR[e].c}"><span>${D_ATTR[e].s}</span></div>`).join("")}
        ${[0, 1, 2, 3, 4, 5, 6].map(i => `<div class="sol-platz" data-platz="t-${i}"><span>K</span></div>`).join("")}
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
    const B = brett.clientWidth, gap = Math.max(4, Math.min(12, B * .015)), cw = Math.floor((B - gap * 6) / 7), ch = Math.round(cw * 1.45);
    const zu = Math.max(6, Math.round(cw * .11));
    const y0 = ch + gap * 2, frei = Math.max(ch * 2, innerHeight - brett.getBoundingClientRect().top - y0 - ch - 16);
    brett.style.setProperty("--cw", cw + "px"); brett.style.setProperty("--ch", ch + "px");
    const x = i => i * (cw + gap), pos = {};
    sol.lay = {cw, ch, gap, y0};
    sol.stock.forEach((id, i) => pos[id] = [x(0), 0, i]);
    const sicht = sol.drei ? 3 : 1, wl = sol.waste.length;
    sol.waste.forEach((id, i) => { const v = Math.max(0, i - (wl - sicht)); pos[id] = [x(1) + v * Math.round(cw * .22), 0, i]; });
    SOL_EL.forEach((e, j) => sol.found[e].forEach((id, i) => pos[id] = [x(3 + j), 0, i]));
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
      const i = a === "stock" ? 0 : a === "waste" ? 1 : a.startsWith("f-") ? 3 + SOL_EL.indexOf(a.slice(2)) : +a.slice(2);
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
    if (auto) auto.hidden = !(sol.stock.length === 0 && sol.waste.length === 0 && sol.tab.every(st => st.every(id => sol.offen.has(id))) && !sol.fertig);
  }

  // ----- Regeln -----
  const oben = st => st[st.length - 1];
  const passtAufAblage = c => sol.found[c.el].length === c.rang - 1;
  function passtAufStapel(c, i) {
    const st = sol.tab[i]; if (!st.length) return c.rang === 13;
    const t = sol.karten[oben(st)]; return sol.offen.has(t.id) && t.rang === c.rang + 1 && t.warm !== c.warm;
  }
  // Wo liegt die Karte? → {art, i, pos}
  function fundort(id) {
    if (sol.waste.includes(id)) return {art: "waste", pos: sol.waste.indexOf(id)};
    for (const e of SOL_EL) if (sol.found[e].includes(id)) return {art: "f", e, pos: sol.found[e].indexOf(id)};
    for (let i = 0; i < 7; i++) { const p = sol.tab[i].indexOf(id); if (p >= 0) return {art: "t", i, pos: p}; }
    return {art: "stock"};
  }
  // Welche Karten werden mitgenommen, wenn man diese greift? (null = darf man nicht)
  function greifbar(id) {
    const o = fundort(id);
    if (o.art === "waste") return o.pos === sol.waste.length - 1 ? [id] : null;
    if (o.art === "f") return o.pos === sol.found[o.e].length - 1 ? [id] : null;
    if (o.art === "t" && sol.offen.has(id)) return sol.tab[o.i].slice(o.pos);
    return null;
  }
  function merken() {
    sol.verlauf.push(JSON.stringify({stock: sol.stock, waste: sol.waste, found: sol.found, tab: sol.tab, offen: [...sol.offen], zuege: sol.zuege}));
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
    sol.zuege++; zuegeZeigen();
    solLayout(); pruefeSieg();
    return true;
  }
  function vomStapelZiehen() {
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
    Object.assign(sol, {stock: s.stock, waste: s.waste, found: s.found, tab: s.tab, offen: new Set(s.offen), zuege: s.zuege});
    zuegeZeigen();
    solLayout();
  }
  // Antippen: automatisch an die beste Stelle legen
  function automatisch(id) {
    const c = sol.karten[id], mit = greifbar(id); if (!mit) return false;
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
  function pruefeSieg() {
    if (sol.fertig || SOL_EL.some(e => sol.found[e].length < 13)) return;
    sol.fertig = true; uhrStopp();
    const rek = lsGet("solRekord", null), neu = !rek || sol.sek < rek.sek;
    if (neu) lsSet("solRekord", {sek: sol.sek, zuege: sol.zuege});
    const lohn = lohnGeben("solitaer", 60);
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
    const spalte = Math.max(0, Math.min(6, Math.floor(mx / (cw + gap))));
    let ok = false;
    if (my < y0 - gap && spalte >= 3) ok = ziehen(z.id, {art: "f"});
    else if (my >= y0 - gap) ok = ziehen(z.id, {art: "t", i: spalte});
    if (!ok) solLayout();
  };
  inhalt.addEventListener("pointerup", zugEnde);
  inhalt.addEventListener("pointercancel", () => { if (zug) { zug = null; solLayout(); } });

  // ---------- Klicks ----------
  inhalt.addEventListener("click", e => {
    const t = e.target;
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
    if (t.closest("[data-sol-neu]")) return solNeu();
    if (t.closest("[data-sol-weiter]")) return solAufbauen();
    if (t.closest("[data-sol-menue]")) { uhrStopp(); removeEventListener("resize", solLayout); return solStart(); }
    if (t.closest("[data-sol-undo]")) return rueckgaengig();
    if (t.closest("[data-sol-auto]")) return autoFertig();
    const platz = t.closest('.sol-platz[data-platz="stock"]');
    if (platz || (t.closest(".sol-k") && fundort(t.closest(".sol-k").dataset.id).art === "stock")) { if (sol && !sol.fertig) vomStapelZiehen(); }
  });
})();
