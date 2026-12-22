// Karten-Builder (babachu38.github.io/#builder)
// Für jede Karte im Spiel: Seltenheit, Sets, Duell-Werte und -Fähigkeit, Schach-Figur und -Fähigkeiten ändern.
// Sets anlegen und bearbeiten, eigene Fähigkeiten als Vorlagen speichern.
// Gespeichert wird in gacha/anpassungen.json und gacha/sets.json – direkt im Repo (mit deinem GitHub-Token) oder als Download.
// Der Token bleibt in diesem Browser (nur mit „merken“ dauerhaft) und geht nur an api.github.com.
(() => {
  const REPO = "Babachu38/Babachu38.github.io", D_ANP = "gacha/anpassungen.json", D_SETS = "gacha/sets.json";
  const ANLEITUNG = ["Wird vom Karten-Builder (babachu38.github.io/#builder) geschrieben.",
    "karten: pro Karten-ID seltenheit, duell {lvl, atk, lp, leben, attr, typ, fx: [Name, [Effekt, Wert], …]} und schach [Name, Figur, [Fähigkeit, …], …].",
    "vorlagen: gespeicherte Fähigkeiten zum Wiederverwenden."];
  const SCH_ARTEN = ["z", "e", "schuss", "rausch", "rufen", "schild", "anfang", "fest", "bfest", "rk", "rache", "frost", "satt", "frueh", "kleben", "schutz", "durch", "heim",
    "hover", "aufstieg", "erbe", "spur", "loch", "mauer", "anbau", "bombe", "medusa", "druck", "tausch", "teleport", "zeitreise", "zeitstopp", "rueckspul", "bekehren",
    "seelentausch", "fluch", "lied", "notop", "kroenung", "walze", "wildcard", "entern", "neutral", "frieden", "seit", "rueck", "vor", "vor2", "dr", "dv"];
  const SCH_START = {z: ["N", "z"], e: ["N"], schuss: ["F"], rausch: ["Q"], rufen: ["N"], schild: [1], anfang: [12], anbau: ["3"], bfest: [2]};
  const SCH_HILFE = {z: ["Muster (N, K, W, F, A, D, …)", "z = nur ziehen, s = nur schlagen, leer = beides"], e: ["Muster"], schuss: ["Muster"], rausch: ["Figur (P N B R Q)"],
    rufen: ["P N B R Q oder ="], schild: ["Anzahl"], anfang: ["Züge"], anbau: ["Größe (3)"], bfest: ["2 = auch Springer"], frueh: ["Ränge früher"]};
  const FIGUREN = {P: "♟ Bauer", N: "♞ Springer", B: "♝ Läufer", R: "♜ Turm", Q: "♛ Dame", K: "♚ König"};
  const B = {anp: null, sets: null, sha: {}, token: "", geaendert: new Set(), tab: "karte", karte: null, suche: "", set: -1, setSuche: "", meldung: ""};
  let el;
  const $ = id => document.getElementById(id);
  const kopie = x => JSON.parse(JSON.stringify(x));
  const text = o => JSON.stringify(o, null, 2) + "\n";

  // ----- GitHub -----
  const gh = (pfad, opt = {}) => fetch(`https://api.github.com/repos/${REPO}/${pfad}`, {...opt, headers: {Authorization: "Bearer " + B.token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(opt.headers || {})}});
  const zuB64 = s => { const b = new TextEncoder().encode(s); let x = ""; for (let i = 0; i < b.length; i += 0x8000) x += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(x); };
  const ausB64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, "")), c => c.charCodeAt(0)));
  async function ghLesen(pfad) {
    const r = await gh("contents/" + pfad);
    if (r.status === 404) return null;
    if (r.status === 401) throw new Error("Der Token ist ungültig oder abgelaufen.");
    if (!r.ok) throw new Error("GitHub antwortet mit Fehler " + r.status + ".");
    const d = await r.json(); B.sha[pfad] = d.sha; return JSON.parse(ausB64(d.content));
  }
  async function ghVerbinden(token) {
    B.token = token.trim(); if (!B.token) return;
    B.meldung = "Verbinde mit GitHub …"; zeigen();
    try {
      const [anp, sets] = await Promise.all([ghLesen(D_ANP), ghLesen(D_SETS)]);
      if (B.geaendert.size && !confirm("Du hast ungespeicherte Änderungen. Den Stand von GitHub laden und sie verwerfen?")) { B.meldung = "✓ Verbunden – deine Änderungen bleiben."; return zeigen(); }
      datenSetzen(anp, sets); B.geaendert.clear();
      if ($("bdMerken")?.checked) localStorage.setItem("werkstattToken", B.token);
      B.meldung = "✓ Verbunden – „Speichern“ schreibt direkt ins Repo.";
    } catch (e) { B.token = ""; localStorage.removeItem("werkstattToken"); B.meldung = "✗ " + e.message; }
    zeigen();
  }
  async function speichern() {
    const dateien = [...B.geaendert].map(p => [p, p === D_ANP ? B.anp : B.sets]);
    if (!dateien.length) return;
    if (!B.token) {   // ohne Token: herunterladen
      for (const [p, o] of dateien) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text(o)], {type: "application/json"})); a.download = p.split("/").pop(); a.click(); }
      B.meldung = "Heruntergeladen – lade die Dateien in den Ordner gacha/ im Repo hoch."; return zeigen();
    }
    B.meldung = "Speichert …"; zeigen();
    try {
      for (const [p, o] of dateien) {
        const r0 = await gh("contents/" + p); const sha = r0.ok ? (await r0.json()).sha : null;   // frischer Stand
        const r = await gh("contents/" + p, {method: "PUT", body: JSON.stringify({message: "Karten-Builder: " + p.split("/").pop(), content: zuB64(text(o)), ...(sha ? {sha} : {})})});
        if (!r.ok) throw new Error(`${p}: Fehler ${r.status} ${(await r.json().catch(() => ({}))).message || ""}`);
        B.sha[p] = (await r.json()).content?.sha; B.geaendert.delete(p);
      }
      B.meldung = "✓ Gespeichert. In 1–2 Minuten ist es auf der Seite (GitHub Pages baut kurz neu).";
    } catch (e) { B.meldung = "✗ " + e.message; }
    zeigen();
  }

  // ----- Daten -----
  function datenSetzen(anp, sets) {
    B.anp = anp && typeof anp === "object" ? anp : {};
    B.anp._anleitung = ANLEITUNG; B.anp.karten ||= {}; B.anp.vorlagen ||= {}; B.anp.vorlagen.duell ||= []; B.anp.vorlagen.schach ||= [];
    B.sets = sets && Array.isArray(sets.sets) ? sets : {sets: []};
    anwenden();
  }
  // Änderungen sofort im Spiel dieses Browsers wirksam machen (für die Vorschau)
  function anwenden() {
    g.anpassung = B.anp.karten; g.vorlagen = B.anp.vorlagen;
    for (const k of g.karten) { const s = B.anp.karten[k.id]?.seltenheit; k.r = s && R[s] ? s : k.rOrig || k.r; }
    if (typeof duell !== "undefined") duell.defs = {};
  }
  function geaendert(datei) { B.geaendert.add(datei); if (datei === D_ANP) { aufraeumen(); anwenden(); } }
  function aufraeumen() { for (const [id, a] of Object.entries(B.anp.karten)) if (!Object.keys(a).length) delete B.anp.karten[id]; }
  const anpFuer = id => (B.anp.karten[id] ||= {});

  // Set-Einträge: eigene Karten per Kurz-ID, alle anderen per voller ID
  const setEintrag = k => k.quelle === "ORIG" ? k.id.slice(5) : k.id;
  const setKarte = x => g.nachId["ORIG:" + x] || g.nachId[x] || g.karten.find(k => k.titel.toLowerCase() === String(x).toLowerCase());
  const imSet = (s, k) => (s.karten || []).some(x => setKarte(x)?.id === k.id);

  // ----- Ansicht -----
  function oeffnen() {
    if (!el) {
      el = document.createElement("div"); el.className = "spiel offen bd"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Karten-Builder");
      document.body.append(el);
      const st = document.createElement("style"); st.textContent = CSS; document.head.append(st);
    }
    el.classList.add("offen"); document.body.style.overflow = "hidden";
    el.innerHTML = '<p class="info" style="text-align:center">Lädt …</p>';
    start();
  }
  async function start() {
    try { await gLaden(); if (typeof dDatenLaden === "function") await dDatenLaden(); await schachLaden(); } catch (e) { el.innerHTML = `<p class="info">Konnte nicht laden: ${esc(e.message)}</p>`; return; }
    if (!B.anp) {
      const hol = p => fetch(p + "?t=" + Date.now()).then(r => r.ok ? r.json() : null).catch(() => null);
      datenSetzen(await hol(D_ANP), await hol(D_SETS));
      const t = localStorage.getItem("werkstattToken"); if (t) ghVerbinden(t);
    }
    zeigen();
  }
  function schliessen() {
    if (B.geaendert.size && !confirm("Es gibt ungespeicherte Änderungen. Trotzdem schließen?")) return;
    el.classList.remove("offen"); document.body.style.overflow = "";
    if (location.hash === "#builder") history.replaceState(null, "", location.pathname + location.search);
  }

  function zeigen() {
    if (!el || !B.anp) return;
    const offen = B.geaendert.size;
    el.innerHTML = `<div class="spiel-kopf fenster-box breit"><h2>🛠 Karten-Builder</h2><button class="zu" id="bdZu" aria-label="Schließen">×</button></div>
      <div class="fenster-box breit bd-inhalt">
        <section class="bd-box bd-gh">${B.token ? `<span>✓ Mit GitHub verbunden</span><button type="button" class="grau" id="bdTrennen">Trennen</button>`
          : `<input id="bdToken" type="password" placeholder="GitHub-Token (github_pat_…)" autocomplete="off" aria-label="GitHub-Token"><label><input type="checkbox" id="bdMerken"> merken</label><button type="button" id="bdVerbinden">Verbinden</button>
             <details><summary>Wofür?</summary><p>Mit Token speichert der Builder direkt im Repo – derselbe Token wie für die Karten-Werkstatt: Fine-grained, nur <code>Babachu38.github.io</code>, „Contents: Read and write“. Er bleibt nur in diesem Browser und geht nur an GitHub. Ohne Token bekommst du die Dateien zum Hochladen.</p></details>`}</section>
        <div class="bd-tabs" role="tablist">${[["karte", "🃏 Karten"], ["sets", "📚 Sets"], ["vorlagen", "✨ Fähigkeiten-Vorlagen"]].map(([t, n]) => `<button type="button" role="tab" aria-selected="${B.tab === t}" data-bd-tab="${t}">${n}</button>`).join("")}<a class="bd-link" href="karten-werkstatt.html" target="_blank" rel="noopener">＋ Neue Karte (Werkstatt)</a></div>
        <div id="bdTab"></div>
      </div>
      <div class="bd-leiste"><span>${offen ? `${offen} ${offen === 1 ? "Datei" : "Dateien"} geändert` : "Alles gespeichert"}${B.meldung ? " · " + esc(B.meldung) : ""}</span>
        <button type="button" id="bdSpeichern"${offen ? "" : " disabled"}>${B.token ? "💾 Speichern" : "⬇ Dateien herunterladen"}</button></div>`;
    $("bdZu").onclick = schliessen;
    $("bdVerbinden")?.addEventListener("click", () => ghVerbinden($("bdToken").value));
    $("bdToken")?.addEventListener("keydown", e => { if (e.key === "Enter") ghVerbinden($("bdToken").value); });
    $("bdTrennen")?.addEventListener("click", () => { B.token = ""; localStorage.removeItem("werkstattToken"); B.meldung = "Token gelöscht."; zeigen(); });
    $("bdSpeichern").onclick = speichern;
    el.querySelectorAll("[data-bd-tab]").forEach(b => b.onclick = () => { B.tab = b.dataset.bdTab; zeigen(); });
    ({karte: karteTab, sets: setsTab, vorlagen: vorlagenTab})[B.tab]();
  }
  const leisteNeu = () => { const l = el.querySelector(".bd-leiste span"), k = $("bdSpeichern"), n = B.geaendert.size;
    l.textContent = (n ? `${n} ${n === 1 ? "Datei" : "Dateien"} geändert` : "Alles gespeichert") + (B.meldung ? " · " + B.meldung : ""); k.disabled = !n; };

  // Kartensuche (für Karten-Tab und Sets)
  function suchListe(q, attr, extra = () => "") {
    const n = s => s.toLowerCase();
    const l = q.trim() ? g.karten.filter(k => n(k.titel).includes(n(q.trim()))).slice(0, 40) : [];
    return l.map(k => `<button type="button" class="bd-treffer" ${attr}="${esc(k.id)}">${k.bild ? `<img src="${esc(k.bild)}" alt="" loading="lazy">` : "<i>?</i>"}<span><b>${esc(k.titel)}</b><small>${R[k.r].n} · ${k.quelle === "ORIG" ? "Original" : k.quelle === "MAL" ? "Anime" : "Game"}${B.anp.karten[k.id] ? " · ✎ angepasst" : ""}</small></span>${extra(k)}</button>`).join("")
      || `<p class="info-text">${q.trim() ? "Nichts gefunden." : "Tipp einen Namen ein."}</p>`;
  }

  // ----- Tab: Karten -----
  function karteTab() {
    const box = $("bdTab"), angepasst = Object.keys(B.anp.karten).map(id => g.nachId[id]).filter(Boolean);
    box.innerHTML = `<div class="bd-zwei"><section class="bd-box bd-links"><input type="search" id="bdSuche" placeholder="🔍 Karte suchen …" value="${esc(B.suche)}" aria-label="Karte suchen">
        <div id="bdTreffer">${suchListe(B.suche, "data-bd-karte")}</div>
        ${angepasst.length ? `<h4>Angepasst (${angepasst.length})</h4>${angepasst.map(k => `<button type="button" class="bd-chip" data-bd-karte="${esc(k.id)}">${esc(k.titel)}</button>`).join("")}` : ""}</section>
      <section class="bd-box" id="bdKarte">${B.karte ? "" : '<p class="info-text">Wähle links eine Karte.</p>'}</section></div>`;
    const su = $("bdSuche");
    su.oninput = () => { B.suche = su.value; $("bdTreffer").innerHTML = suchListe(B.suche, "data-bd-karte"); binden(); };
    const binden = () => box.querySelectorAll("[data-bd-karte]").forEach(b => b.onclick = () => { B.karte = b.dataset.bdKarte; karteZeigen(); });
    binden();
    if (B.karte) karteZeigen();
  }
  function karteZeigen() {
    const k = g.nachId[B.karte], box = $("bdKarte"); if (!k || !box) return;
    const a = B.anp.karten[k.id] || {}, eigeneSets = B.sets.sets;
    const duellOk = typeof dDef === "function" && D_SELT.includes(k.r), schachOk = ["episch", "legendaer", "mythisch"].includes(k.r);
    box.innerHTML = `<div class="bd-kopf">${karteHTML(k)}<div><h3>${esc(k.titel)}</h3><p class="info-text">${esc(k.id)}</p>
        <label>Seltenheit <select id="bdR">${Object.keys(R).map(r => `<option value="${r}"${r === k.r ? " selected" : ""}>${R[r].n}${r === k.rOrig ? " (automatisch)" : ""}</option>`).join("")}</select></label>
        ${Object.keys(a).length ? '<button type="button" class="grau" id="bdAllesWeg">Alle Anpassungen dieser Karte entfernen</button>' : ""}</div></div>
      <h4>Sets</h4><div class="bd-sets">${eigeneSets.map((s, i) => `<label><input type="checkbox" data-bd-imset="${i}"${imSet(s, k) ? " checked" : ""}> ${esc(s.name)}</label>`).join("") || '<span class="info-text">Noch keine eigenen Sets – leg im Tab „Sets“ eins an.</span>'}</div>
      <div id="bdDuell"></div><div id="bdSchach"></div>`;
    $("bdR").onchange = e => { const r = e.target.value; if (r === k.rOrig) delete anpFuer(k.id).seltenheit; else anpFuer(k.id).seltenheit = r; geaendert(D_ANP); karteZeigen(); leisteNeu(); };
    $("bdAllesWeg")?.addEventListener("click", () => { delete B.anp.karten[k.id]; geaendert(D_ANP); karteZeigen(); leisteNeu(); });
    box.querySelectorAll("[data-bd-imset]").forEach(c => c.onchange = () => {
      const s = eigeneSets[+c.dataset.bdImset]; s.karten ||= [];
      if (c.checked) { if (!imSet(s, k)) s.karten.push(setEintrag(k)); } else s.karten = s.karten.filter(x => setKarte(x)?.id !== k.id);
      geaendert(D_SETS); leisteNeu();
    });
    if (duellOk) duellZeigen(k); else $("bdDuell").innerHTML = '<h4>Kartenduell</h4><p class="info-text">Erst ab Seltenheit „Selten“ spielbar.</p>';
    if (schachOk) schachZeigen(k); else $("bdSchach").innerHTML = '<h4>Schach</h4><p class="info-text">Erst ab „Episch“ als Schachfigur nutzbar.</p>';
  }

  // Duell
  function duellZeigen(k) {
    const box = $("bdDuell"), d = dDef(k.id), a = B.anp.karten[k.id]?.duell || {};
    const fx = Array.isArray(a.fx) ? a.fx : [d.fxName, ...d.fx];
    const feld = (f, n, min, max, step) => `<label>${n}<input type="number" data-bd-d="${f}" min="${min}" max="${max}" step="${step}" value="${d[f]}"${f in a ? ' class="an"' : ""}></label>`;
    box.innerHTML = `<h4>Kartenduell ${Object.keys(a).length ? '<button type="button" class="bd-mini grau" id="bdDuellWeg">zurücksetzen</button>' : ""}</h4>
      <div class="bd-werte">${feld("lvl", "Level", 1, 12, 1)}${feld("atk", "Power", 0, 9000, 50)}${feld("leben", "Leben", 50, 12000, 50)}${feld("lp", "LP-Wert", 0, 5000, 50)}
        <label>Attribut<select data-bd-d="attr">${Object.entries(D_ATTR).map(([x, v]) => `<option value="${x}"${x === d.attr ? " selected" : ""}>${v.s} ${v.n}</option>`).join("")}</select></label>
        <label>Typ<select data-bd-d="typ">${Object.entries(D_TYPEN).map(([x, v]) => `<option value="${x}"${x === d.typ ? " selected" : ""}>${v.n}</option>`).join("")}</select></label></div>
      ${fxEditor("duell", fx)}`;
    box.querySelectorAll("[data-bd-d]").forEach(i => i.onchange = () => { const v = i.tagName === "SELECT" ? i.value : +i.value; const x = anpFuer(k.id); x.duell ||= {}; x.duell[i.dataset.bdD] = v; geaendert(D_ANP); duellZeigen(k); leisteNeu(); });
    $("bdDuellWeg")?.addEventListener("click", () => { delete anpFuer(k.id).duell; geaendert(D_ANP); duellZeigen(k); leisteNeu(); });
    fxBinden(box, "duell", fx, neu => { const x = anpFuer(k.id); x.duell ||= {}; x.duell.fx = neu; geaendert(D_ANP); duellZeigen(k); leisteNeu(); });
  }
  // Schach
  function schachZeigen(k) {
    const box = $("bdSchach"), f = schFxFuer(k.id, k.r, hash("schach:" + k.id)), a = B.anp.karten[k.id]?.schach;
    const fx = Array.isArray(a) ? [a[0], ...a.slice(2)] : [f.name, ...f.fx], fig = Array.isArray(a) ? a[1] : f.fig;
    box.innerHTML = `<h4>Schach ${a ? '<button type="button" class="bd-mini grau" id="bdSchachWeg">zurücksetzen</button>' : ""}</h4>
      <div class="bd-werte"><label>Figur<select id="bdFig">${Object.entries(FIGUREN).map(([x, n]) => `<option value="${x}"${x === fig ? " selected" : ""}>${n}</option>`).join("")}</select></label></div>
      ${fxEditor("schach", fx)}`;
    const setzen = (name, figur, liste) => { anpFuer(k.id).schach = [name, figur, ...liste]; geaendert(D_ANP); schachZeigen(k); leisteNeu(); };
    $("bdFig").onchange = e => setzen(fx[0], e.target.value, fx.slice(1));
    $("bdSchachWeg")?.addEventListener("click", () => { delete anpFuer(k.id).schach; geaendert(D_ANP); schachZeigen(k); leisteNeu(); });
    fxBinden(box, "schach", fx, neu => setzen(neu[0], $("bdFig").value, neu.slice(1)));
  }

  // ----- Fähigkeiten-Editor (für Duell und Schach gleich aufgebaut) -----
  const fxText = (art, f) => { try { return art === "duell" ? (FX[f[0]] ? FX[f[0]](f[1], f[2]) : "") : schFxText(f); } catch { return ""; } };
  const schArten = () => SCH_ARTEN.filter(a => fxText("schach", [a, "N"]));
  // Kurzer Name für die Auswahlliste: Anfang der Regelbeschreibung
  const artName = (art, x) => { const t = art === "duell" ? fxText(art, [x, 300, "feuer"]) : fxText(art, [x, ...(SCH_START[x] || ["N"])]); return (t.length > 48 ? t.slice(0, 46) + "…" : t) || x; };
  function fxEditor(art, fx) {
    const arten = art === "duell" ? Object.keys(FX) : schArten(), vorl = B.anp.vorlagen[art] || [];
    const zeile = (f, i) => {
      const t = fxText(art, f), hilfe = SCH_HILFE[f[0]] || [];
      const p = art === "duell"
        ? `${FX[f[0]]?.length ? `<input type="number" step="50" data-bd-p="${i}:1" value="${esc(f[1] ?? "")}" aria-label="Wert">` : ""}${f[0] === "jaeger" ? `<select data-bd-p="${i}:2">${Object.entries(D_ATTR).map(([x, v]) => `<option value="${x}"${x === f[2] ? " selected" : ""}>${v.n}</option>`).join("")}</select>` : ""}`
        : (hilfe[0] || f[1] !== undefined ? `<input data-bd-p="${i}:1" value="${esc(f[1] ?? "")}" placeholder="${esc(hilfe[0] || "Wert")}" list="bdMuster" aria-label="Wert 1">` : "")
          + (hilfe[1] || f[2] !== undefined ? `<input data-bd-p="${i}:2" value="${esc(f[2] ?? "")}" placeholder="${esc(hilfe[1] || "Wert")}" aria-label="Wert 2">` : "");
      return `<div class="bd-fx${t ? "" : " kaputt"}"><select data-bd-a="${i}">${arten.map(x => `<option value="${x}"${x === f[0] ? " selected" : ""}>${esc(artName(art, x))}</option>`).join("")}</select>${p}
        <button type="button" class="bd-mini grau" data-bd-weg="${i}" aria-label="Entfernen">✕</button><small>${esc(t || "⚠ ungültig – wird ignoriert")}</small></div>`;
    };
    return `<div class="bd-fx-box"><label>Name der Fähigkeit <input data-bd-name value="${esc(fx[0] || "")}" maxlength="40"></label>
      ${fx.slice(1).map((f, i) => zeile(f, i + 1)).join("")}
      <div class="g-knoepfe"><button type="button" class="grau" data-bd-plus>+ Effekt</button><button type="button" class="grau" data-bd-vorlage-speichern>Als Vorlage speichern</button>
        ${vorl.length ? `<select data-bd-vorlage><option value="">Vorlage übernehmen …</option>${vorl.map((v, i) => `<option value="${i}">${esc(v[0])}</option>`).join("")}</select>` : ""}</div>
      ${art === "schach" ? `<datalist id="bdMuster">${Object.keys(SCH_MUSTER_TEXT).map(m => `<option value="${m}">${esc(SCH_MUSTER_TEXT[m])}</option>`).join("")}</datalist>` : ""}</div>`;
  }
  function fxBinden(box, art, fx, setzen) {
    const neu = () => kopie(fx);
    const wert = v => v === "" ? undefined : /^-?\d+(\.\d+)?$/.test(v) ? +v : v;
    const sauber = l => l.map((f, i) => { if (!i) return f; const x = f.map(v => v === undefined ? "" : v); while (x.length > 1 && x[x.length - 1] === "") x.pop(); return x; });
    box.querySelector("[data-bd-name]").onchange = e => { const l = neu(); l[0] = e.target.value.trim() || "Fähigkeit"; setzen(l); };
    box.querySelectorAll("[data-bd-a]").forEach(s => s.onchange = () => { const l = neu(), i = +s.dataset.bdA; l[i] = [s.value, ...(art === "duell" ? [300, ...(s.value === "jaeger" ? ["feuer"] : [])] : SCH_START[s.value] || [])]; setzen(sauber(l)); });
    box.querySelectorAll("[data-bd-p]").forEach(p => p.onchange = () => { const [i, j] = p.dataset.bdP.split(":").map(Number), l = neu(); while (l[i].length <= j) l[i].push(undefined); l[i][j] = wert(p.value.trim()); setzen(sauber(l)); });
    box.querySelectorAll("[data-bd-weg]").forEach(b => b.onclick = () => { const l = neu(); l.splice(+b.dataset.bdWeg, 1); setzen(l); });
    box.querySelector("[data-bd-plus]").onclick = () => { const l = neu(); if (l.length > 5) return; l.push(art === "duell" ? ["brand", 400] : ["z", "W", "z"]); setzen(l); };
    box.querySelector("[data-bd-vorlage-speichern]").onclick = () => {
      const l = B.anp.vorlagen[art], i = l.findIndex(v => v[0] === fx[0]);
      if (i >= 0) l[i] = kopie(fx); else l.push(kopie(fx));
      geaendert(D_ANP); B.meldung = `Vorlage „${fx[0]}“ gespeichert`; leisteNeu();
    };
    box.querySelector("[data-bd-vorlage]")?.addEventListener("change", e => { if (e.target.value !== "") setzen(kopie(B.anp.vorlagen[art][+e.target.value])); });
  }

  // ----- Tab: Sets -----
  // Karten des Sets und Karten zum Hinzufügen als echte Karten mit Bild, mit Filtern
  const QUELLEN = {"": "Alle Quellen", ORIG: "★ Originale", MAL: "Anime", GG: "Games"};
  B.filter = {q: "", r: "", quelle: "", nurNeu: true, sort: "r", zeig: 60};
  function setsTab() {
    const box = $("bdTab"), sets = B.sets.sets, s = sets[B.set], f = B.filter;
    box.innerHTML = `<div class="bd-zwei"><section class="bd-box bd-links"><div class="g-knoepfe"><button type="button" id="bdSetNeu">+ Neues Set</button></div>
        ${sets.map((x, i) => `<button type="button" class="bd-treffer${i === B.set ? " an" : ""}" data-bd-set="${i}"><span><b>${esc(x.name)}</b><small>${(x.karten || []).length} Karten · ${x.belohnung ? x.belohnung + " ✨" : "automatische Belohnung"}</small></span></button>`).join("") || '<p class="info-text">Noch keine eigenen Sets.</p>'}
        <p class="info-text">Spielreihen (Persona, Kirby …), „Alle Mythischen“, „Alle Legendären“ und „Shōnen“ macht die Seite automatisch – die stehen hier nicht.</p></section>
      <section class="bd-box">${s ? `<div class="bd-werte"><label>Name<input id="bdSetName" value="${esc(s.name)}" maxlength="40"></label><label>Belohnung ✨ (höchstens ${typeof SET_MAX_LOHN !== "undefined" ? SET_MAX_LOHN : 500})<input id="bdSetLohn" type="number" step="50" min="0" max="${typeof SET_MAX_LOHN !== "undefined" ? SET_MAX_LOHN : 500}" value="${esc(s.belohnung ?? "")}" placeholder="automatisch"></label></div>
        <label>Beschreibung<input id="bdSetText" value="${esc(s.text || "")}" maxlength="120" style="width:100%"></label>
        <h4>Im Set (${(s.karten || []).length})</h4><div class="bd-grid" id="bdImSet"></div>
        <h4>Karten hinzufügen</h4>
        <div class="bd-filter"><input type="search" id="bdFq" placeholder="🔍 Name …" value="${esc(f.q)}" aria-label="Name filtern">
          <select id="bdFr" aria-label="Seltenheit"><option value="">Alle Seltenheiten</option>${Object.keys(R).map(r => `<option value="${r}"${r === f.r ? " selected" : ""}>${R[r].n}</option>`).join("")}</select>
          <select id="bdFquelle" aria-label="Quelle">${Object.entries(QUELLEN).map(([k, n]) => `<option value="${k}"${k === f.quelle ? " selected" : ""}>${n}</option>`).join("")}</select>
          <select id="bdFsort" aria-label="Sortierung"><option value="r"${f.sort === "r" ? " selected" : ""}>Seltenheit</option><option value="name"${f.sort === "name" ? " selected" : ""}>Name A–Z</option></select>
          <label class="bd-check"><input type="checkbox" id="bdFneu"${f.nurNeu ? " checked" : ""}> nur Karten, die noch nicht drin sind</label></div>
        <p class="info-text" id="bdFzahl"></p><div class="bd-grid" id="bdAuswahl"></div><div class="g-knoepfe" id="bdMehr"></div>
        <div class="g-knoepfe" style="margin-top:14px"><button type="button" class="bd-rot" id="bdSetWeg">Set löschen</button></div>` : '<p class="info-text">Wähle links ein Set oder leg ein neues an.</p>'}</section></div>`;
    $("bdSetNeu").onclick = () => { const n = prompt("Name des neuen Sets:"); if (!n?.trim()) return; sets.push({name: n.trim().slice(0, 40), text: "", karten: []}); B.set = sets.length - 1; geaendert(D_SETS); zeigen(); };
    box.querySelectorAll("[data-bd-set]").forEach(b => b.onclick = () => { B.set = +b.dataset.bdSet; f.zeig = 60; setsTab(); });
    if (!s) return;
    s.karten ||= [];
    const aendern = () => { geaendert(D_SETS); leisteNeu(); };
    $("bdSetName").onchange = e => { s.name = e.target.value.trim() || s.name; aendern(); setsTab(); };
    $("bdSetText").onchange = e => { s.text = e.target.value.trim(); aendern(); };
    $("bdSetLohn").onchange = e => { const v = Math.min(typeof SET_MAX_LOHN !== "undefined" ? SET_MAX_LOHN : 500, Math.max(0, Math.round(+e.target.value || 0))); if (v) s.belohnung = v; else delete s.belohnung; aendern(); setsTab(); };
    $("bdSetWeg").onclick = () => { if (!confirm(`Set „${s.name}“ löschen?`)) return; sets.splice(B.set, 1); B.set = -1; aendern(); setsTab(); };
    // Karten im Set
    const imSetZeigen = () => {
      $("bdImSet").innerHTML = s.karten.map((x, i) => { const k = setKarte(x);
        return k ? `<div class="bd-kz">${karteHTML(k)}<button type="button" data-bd-raus="${i}" aria-label="${esc(k.titel)} entfernen">✕</button></div>` : `<div class="bd-kz kaputt"><span>${esc(x)}<br><small>nicht gefunden</small></span><button type="button" data-bd-raus="${i}" aria-label="Entfernen">✕</button></div>`; }).join("")
        || '<span class="info-text">Noch leer – unten Karten antippen.</span>';
      box.querySelector("h4").textContent = `Im Set (${s.karten.length})`;
      $("bdImSet").querySelectorAll("[data-bd-raus]").forEach(b => b.onclick = () => { s.karten.splice(+b.dataset.bdRaus, 1); aendern(); imSetZeigen(); auswahlZeigen(); });
    };
    // Auswahl mit Filtern
    const auswahlZeigen = () => {
      const q = f.q.trim().toLowerCase();
      let l = g.karten.filter(k => (!q || k.titel.toLowerCase().includes(q)) && (!f.r || k.r === f.r) && (!f.quelle || k.quelle === f.quelle) && (!f.nurNeu || !imSet(s, k)));
      if (f.sort === "name") l = [...l].sort((a, b) => a.titel.localeCompare(b.titel, "de"));
      $("bdFzahl").textContent = `${l.length} ${l.length === 1 ? "Karte" : "Karten"} – antippen zum Hinzufügen oder Entfernen`;
      $("bdAuswahl").innerHTML = l.slice(0, f.zeig).map(k => `<button type="button" class="bd-kz${imSet(s, k) ? " drin" : ""}" data-bd-wahl="${esc(k.id)}" aria-pressed="${imSet(s, k)}">${karteHTML(k)}</button>`).join("");
      $("bdMehr").innerHTML = l.length > f.zeig ? `<button type="button" class="grau" id="bdMehrK">${Math.min(60, l.length - f.zeig)} weitere zeigen</button>` : "";
      $("bdMehrK")?.addEventListener("click", () => { f.zeig += 60; auswahlZeigen(); });
      $("bdAuswahl").querySelectorAll("[data-bd-wahl]").forEach(b => b.onclick = () => {
        const k = g.nachId[b.dataset.bdWahl];
        if (imSet(s, k)) s.karten = s.karten.filter(x => setKarte(x)?.id !== k.id); else s.karten.push(setEintrag(k));
        aendern(); imSetZeigen();
        if (f.nurNeu) auswahlZeigen(); else { b.classList.toggle("drin", imSet(s, k)); b.setAttribute("aria-pressed", imSet(s, k)); }
      });
    };
    const fil = (id, feld, ev = "change") => $(id).addEventListener(ev, e => { f[feld] = e.target.type === "checkbox" ? e.target.checked : e.target.value; f.zeig = 60; auswahlZeigen(); });
    fil("bdFq", "q", "input"); fil("bdFr", "r"); fil("bdFquelle", "quelle"); fil("bdFsort", "sort"); fil("bdFneu", "nurNeu");
    imSetZeigen(); auswahlZeigen();
  }

  // ----- Tab: Vorlagen -----
  function vorlagenTab() {
    const box = $("bdTab"), v = B.anp.vorlagen;
    const liste = art => (v[art] || []).map((f, i) => `<div class="bd-vorlage"><b>${esc(f[0])}</b><small>${f.slice(1).map(x => esc(fxText(art, x) || "⚠ ungültig")).join("<br>")}</small><button type="button" class="bd-mini grau" data-bd-vweg="${art}:${i}">löschen</button></div>`).join("") || '<p class="info-text">Noch keine.</p>';
    box.innerHTML = `<section class="bd-box"><p class="info-text">Eine Fähigkeit baust du direkt bei einer Karte zusammen und speicherst sie dort mit „Als Vorlage speichern“. Danach kannst du sie bei jeder anderen Karte mit „Vorlage übernehmen“ einsetzen.
        Ganz neue Spielregeln, die es noch nicht gibt, kann der Builder nicht erfinden – dafür sag mir Bescheid, dann baue ich sie ins Spiel ein.</p>
      <h4>⚔ Kartenduell</h4>${liste("duell")}<h4>♞ Schach</h4>${liste("schach")}</section>`;
    box.querySelectorAll("[data-bd-vweg]").forEach(b => b.onclick = () => { const [art, i] = b.dataset.bdVweg.split(":"); v[art].splice(+i, 1); geaendert(D_ANP); zeigen(); });
  }

  const CSS = `.bd{overflow-y:auto}.bd .fenster-box,.bd .spiel-kopf{max-width:1200px;width:100%}.bd .bd-inhalt{display:grid;gap:12px;padding-bottom:80px}.bd-fx select{max-width:100%;min-width:220px}
  .bd-box{padding:14px 16px;border-radius:14px;background:rgba(20,22,40,.9);border:1px solid rgba(255,255,255,.1)}.bd-box h4{margin:16px 0 8px;display:flex;align-items:center;gap:8px}
  .bd input,.bd select{min-height:38px;border-radius:9px;border:1px solid rgba(255,255,255,.2);background:#0b0c18;color:#fff;font:14px system-ui;padding:0 9px}
  .bd label{display:grid;gap:4px;font-size:13px;color:#aab}.bd input.an{border-color:#ffd65d}
  .bd button{min-height:38px;padding:0 14px;border-radius:9px;border:0;background:#5865F2;color:#fff;font:600 14px system-ui;cursor:pointer}.bd button.grau{background:rgba(255,255,255,.12)}.bd button:disabled{opacity:.5;cursor:default}
  .bd .bd-mini{min-height:28px;padding:0 9px;font-size:12px}.bd .bd-rot{background:#b3372b}
  .bd-gh{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.bd-gh input[type=password]{flex:1;min-width:200px}.bd-gh label{display:flex;align-items:center;gap:6px}.bd-gh details{flex-basis:100%;font-size:13px;color:#aab}
  .bd-tabs{display:flex;gap:8px;flex-wrap:wrap}.bd-tabs button{background:rgba(255,255,255,.08)}.bd-tabs button[aria-selected=true]{background:#5865F2}.bd-link{margin-left:auto;align-self:center;color:#ffd65d;font-weight:600;text-decoration:none}
  .bd-zwei{display:grid;grid-template-columns:minmax(240px,320px) 1fr;gap:12px;align-items:start}@media(max-width:760px){.bd-zwei{grid-template-columns:1fr}}
  .bd-links input[type=search],.bd #bdSetSuche{width:100%}.bd-links{display:grid;gap:6px;max-height:75vh;overflow-y:auto}
  .bd .bd-treffer{display:flex;align-items:center;gap:10px;text-align:left;background:rgba(255,255,255,.05);padding:6px 10px;min-height:48px;width:100%}.bd .bd-treffer.an{outline:2px solid #ffd65d}
  .bd-treffer img,.bd-treffer i{width:34px;height:46px;object-fit:cover;border-radius:5px;flex:none;background:#222;display:grid;place-items:center}.bd-treffer span{display:grid;flex:1}.bd-treffer small{color:#99a;font-weight:400}
  .bd .bd-chip{display:inline-flex;align-items:center;gap:6px;margin:3px;padding:4px 10px;border-radius:99px;background:rgba(255,255,255,.08);font:13px system-ui;min-height:30px}.bd .bd-chip button{min-height:22px;padding:0 6px;background:none}.bd-chip.kaputt{color:#ff9b8f}
  .bd-kopf{display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start}.bd-kopf .gk{width:150px;flex:none}.bd-kopf>div{display:grid;gap:10px;flex:1;min-width:200px}.bd-kopf h3{margin:0}
  .bd-sets{display:flex;flex-wrap:wrap;gap:6px 16px}.bd-sets label{display:flex;align-items:center;gap:6px;color:#dde}
  .bd-werte{display:flex;flex-wrap:wrap;gap:10px}.bd-werte input{width:110px}
  .bd-fx-box{display:grid;gap:8px;margin-top:10px}.bd-fx{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px;border-radius:10px;background:rgba(255,255,255,.04)}.bd-fx input{width:120px}
  .bd-fx small{flex-basis:100%;color:#cfd3ff}.bd-fx.kaputt small{color:#ff9b8f}
  .bd-filter{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.bd-filter input[type=search]{flex:1;min-width:180px}.bd .bd-check{display:flex;align-items:center;gap:6px;color:#dde}
  .bd-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px;margin-top:8px}
  .bd .bd-kz{position:relative;display:block;padding:0;background:none;min-height:0;border-radius:12px;text-align:left}.bd-kz .gk{width:100%;margin:0;font-size:11px}
  .bd .bd-kz>button{position:absolute;top:4px;right:4px;min-height:26px;width:26px;padding:0;border-radius:50%;background:rgba(0,0,0,.75);z-index:3}
  .bd-kz.drin{outline:3px solid #3fdc6a;outline-offset:2px}.bd-kz.drin::after{content:"✓";position:absolute;top:6px;left:8px;z-index:3;background:#3fdc6a;color:#05060f;border-radius:50%;width:24px;height:24px;display:grid;place-items:center;font-weight:800}
  .bd-kz.kaputt{display:grid;place-items:center;min-height:150px;border:1px dashed #ff9b8f;color:#ff9b8f;text-align:center;font-size:12px}
  .bd-vorlage{display:grid;grid-template-columns:1fr auto;gap:2px 10px;padding:8px;border-radius:10px;background:rgba(255,255,255,.04);margin-bottom:6px}.bd-vorlage small{color:#aab;grid-column:1}.bd-vorlage button{grid-row:1/3;grid-column:2;align-self:center}
  .bd-leiste{position:sticky;bottom:0;margin-top:auto;display:flex;gap:12px;align-items:center;justify-content:center;padding:10px 16px;background:rgba(10,11,24,.96);border-top:1px solid rgba(255,255,255,.1);z-index:5;flex-wrap:wrap;font-size:14px}`;

  window.builderOeffnen = oeffnen;
})();
