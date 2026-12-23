// Abstimmungen, Rätsel, Song-Quiz, Ace Attorney, Vitrine auf der Startseite
// Abstimmungen: Fragen stehen in umfragen.json, die Stimmen zählt abacus (kostenlos, ohne Konto)
const UMF_NS = "babachu38-umfragen", UMF_API = "https://abacus.jasoncameron.dev";
const umf = document.getElementById("umf"), umfInhalt = document.getElementById("umfInhalt");
const umfSchluessel = (u, i) => `${u.id}-${i}`.replace(/[^A-Za-z0-9_.-]/g, "_").slice(0, 64);
const umfGewaehlt = () => lsGet("umfragen", {});
async function umfZaehlen(u) {
  return Promise.all(u.optionen.map((_, i) => fetch(`${UMF_API}/get/${UMF_NS}/${umfSchluessel(u, i)}`)
    .then(r => r.ok ? r.json() : {value: 0}).then(d => Math.max(0, d.value || 0)).catch(() => 0)));
}
function umfKarte(u, zahlen) {
  const meine = umfGewaehlt()[u.id], zu = u.ende && new Date(u.ende + "T23:59:59") < new Date();
  const zeigen = meine !== undefined || zu, summe = zahlen.reduce((a, b) => a + b, 0);
  const max = Math.max(...zahlen);
  return `<div class="u-karte" data-umfrage="${esc(u.id)}">
    <h3>${esc(u.frage)}</h3>
    <div class="u-meta">${zeigen ? `${summe} ${summe === 1 ? "Stimme" : "Stimmen"}` : "Tipp eine Antwort an, danach siehst du das Ergebnis."}${zu ? " · beendet" : u.ende ? ` · läuft bis ${esc(datum(u.ende))}` : ""}</div>
    ${u.optionen.map((o, i) => {
      const p = summe ? Math.round(zahlen[i] / summe * 100) : 0;
      return `<button type="button" class="u-opt${meine === i ? " meine" : ""}" data-i="${i}" ${zeigen ? "disabled" : ""}>
        ${zeigen ? `<i class="u-balken" style="width:${p}%"></i>` : ""}
        <span>${zeigen && zahlen[i] === max && max > 0 ? "👑 " : ""}${esc(o)}${meine === i ? " ✓" : ""}</span>
        ${zeigen ? `<span class="u-zahl">${p}% · ${zahlen[i]}</span>` : ""}</button>`;
    }).join("")}
  </div>`;
}
let umfListe = [];
async function umfOeffnen() {
  menuZu();
  umf.classList.add("offen"); document.body.style.overflow = "hidden";
  umfInhalt.innerHTML = '<p class="info" style="text-align:center">Lädt …</p>';
  try { umfListe = (await (await fetch("umfragen.json?t=" + Date.now())).json()).filter(u => u.id && u.frage && (u.optionen || []).length >= 2); }
  catch { umfListe = []; }
  if (!umfListe.length) { umfInhalt.innerHTML = '<p class="info" style="text-align:center">Gerade gibt es keine Abstimmung.</p>'; return; }
  const zahlen = await Promise.all(umfListe.map(umfZaehlen));
  umfInhalt.innerHTML = umfListe.map((u, n) => umfKarte(u, zahlen[n])).join("");
  document.getElementById("umfZu").focus();
}
umfInhalt.addEventListener("click", async e => {
  const b = e.target.closest(".u-opt:not(:disabled)"); if (!b) return;
  const box = b.closest(".u-karte"), u = umfListe.find(x => x.id === box.dataset.umfrage), i = +b.dataset.i;
  if (!u || umfGewaehlt()[u.id] !== undefined) return;
  box.querySelectorAll(".u-opt").forEach(x => x.disabled = true);
  try { const r = await fetch(`${UMF_API}/hit/${UMF_NS}/${umfSchluessel(u, i)}`); if (!r.ok) throw 0; }
  catch { box.querySelectorAll(".u-opt").forEach(x => x.disabled = false); box.querySelector(".u-meta").textContent = "Stimme konnte nicht gezählt werden – versuch es gleich nochmal."; return; }
  lsSet("umfragen", {...umfGewaehlt(), [u.id]: i});
  box.outerHTML = umfKarte(u, await umfZaehlen(u));
});
const umfSchliessen = () => { umf.classList.remove("offen"); document.body.style.overflow = ""; burger.focus(); };
document.getElementById("umfrageKnopf").addEventListener("click", umfOeffnen);
document.getElementById("umfZu").addEventListener("click", umfSchliessen);
document.addEventListener("keydown", e => { if (e.key === "Escape" && umf.classList.contains("offen")) umfSchliessen(); });


// ===== Rätsel: gemeinsame Teile =====
function suchFeld(eingabe, liste, quelle, wahl) {
  let aktiv = -1, treffer = [];
  const zeigen = () => {
    const q = eingabe.value.trim().toLowerCase();
    const n = s => String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
    const qn = n(q);
    treffer = q.length < 1 ? [] : quelle().filter(x => [x.titel, ...(x.alt || [])].some(t => n(t).includes(qn)))
      .sort((a, b) => (n(a.titel).startsWith(qn) ? 0 : 1) - (n(b.titel).startsWith(qn) ? 0 : 1)).slice(0, 8);
    aktiv = -1;
    liste.innerHTML = treffer.map((x, i) => `<li role="option" id="${liste.id}-${i}" aria-selected="false" data-i="${i}">${x.bild ? `<img src="${esc(x.bild)}" alt="">` : ""}<span>${esc(x.titel)}${x.info ? `<small>${esc(x.info)}</small>` : ""}</span></li>`).join("");
    liste.classList.toggle("da", treffer.length > 0); eingabe.setAttribute("aria-expanded", String(treffer.length > 0));
  };
  const markieren = i => { aktiv = i; [...liste.children].forEach((li, j) => li.setAttribute("aria-selected", String(j === i))); eingabe.setAttribute("aria-activedescendant", i >= 0 ? `${liste.id}-${i}` : ""); };
  const nehmen = x => { eingabe.value = ""; liste.classList.remove("da"); liste.innerHTML = ""; wahl(x); };
  eingabe.addEventListener("input", zeigen);
  eingabe.addEventListener("keydown", e => {
    if (e.key === "ArrowDown" && treffer.length) { e.preventDefault(); markieren((aktiv + 1) % treffer.length); }
    else if (e.key === "ArrowUp" && treffer.length) { e.preventDefault(); markieren((aktiv - 1 + treffer.length) % treffer.length); }
    else if (e.key === "Enter") { e.preventDefault(); if (treffer[aktiv >= 0 ? aktiv : 0]) nehmen(treffer[aktiv >= 0 ? aktiv : 0]); }
    else if (e.key === "Escape" && treffer.length) { e.stopPropagation(); liste.classList.remove("da"); treffer = []; }
  });
  liste.addEventListener("mousedown", e => { const li = e.target.closest("li"); if (li) { e.preventDefault(); nehmen(treffer[+li.dataset.i]); } });
}
{
  const START = {coverFenster: () => coverStart(), werFenster: () => werStart(), songFenster: () => songStart(), beweisFenster: () => beweisStart()};
  const auf = id => { const f = document.getElementById(id); f.classList.add("offen"); document.body.style.overflow = "hidden"; menuZu(); START[id](); };
  const zu = f => {
    if (f.id === "songFenster" && typeof sl !== "undefined" && sl.laeuft && !confirm("Das Live-Song-Quiz wird beendet. Wirklich schließen?")) return;
    f.classList.remove("offen"); document.body.style.overflow = ""; if (f.id === "songFenster") { songStopp(); if (typeof slTrennen === "function") slTrennen(); }
  };
  menu.addEventListener("click", e => { const b = e.target.closest("[data-raetsel]"); if (b) auf(b.dataset.raetsel); });
  for (const id of ["coverFenster", "werFenster", "songFenster", "beweisFenster"]) {
    const f = document.getElementById(id);
    f.querySelector("[data-schliessen]").addEventListener("click", () => zu(f));
  }
  document.addEventListener("keydown", e => { if (e.key === "Escape") document.querySelectorAll("#coverFenster.offen,#werFenster.offen,#songFenster.offen,#beweisFenster.offen").forEach(zu); });
}

// ===== Cover-Rätsel =====
const COVER_STUFEN = [7, 11, 17, 26, 42, 70], COVER_VERSUCHE = COVER_STUFEN.length;
const cover = {modus: "anime", runde: null, serie: 0, bereit: false, kaputt: 0};
async function coverStart() {
  if (!cover.bereit) {
    await TOP.fertig; cover.bereit = true; document.getElementById("coverRekord").textContent = lsGet("coverRekord", 0);
    const dle = await fetch("data/dle-mal.json?t=" + Date.now()).then(r => r.ok ? r.json() : []).catch(() => []);
    cover.englisch = Object.fromEntries(dle.filter(a => a.titel_en && a.titel_en !== a.titel).map(a => [a.url, a.titel_en]));
  }
  if (!cover.runde) coverNeu();
}
const coverPool = () => {
  const en = cover.englisch || {};
  const a = TOP.mal.filter(x => x.bild).map(x => ({...x, alt: en[x.url] ? [en[x.url]] : [], info: en[x.url] ? `Anime · ${en[x.url]}` : "Anime"}));
  const s = TOP.gg.filter(x => x.bild).map(x => ({...x, info: "Spiel"}));
  return cover.modus === "anime" ? a : cover.modus === "spiele" ? s : [...a, ...s];
};
function coverNeu() {
  const pool = coverPool();
  if (!pool.length) { document.getElementById("coverUnten").innerHTML = '<p class="info" style="text-align:center">Noch keine Daten.</p>'; return; }
  const ziel = pool[Math.floor(Math.random() * pool.length)];
  cover.runde = {ziel, fehler: 0, fertig: false, bild: null};
  const img = new Image();
  img.onload = () => { if (cover.runde?.ziel === ziel) { cover.kaputt = 0; cover.runde.bild = img; coverZeichnen(); } };
  img.onerror = () => {   // Bild kaputt -> anderes nehmen (aber nicht endlos)
    if (cover.runde?.ziel !== ziel) return;
    if (++cover.kaputt < 6) coverNeu();
    else document.getElementById("coverUnten").innerHTML = '<p class="info" style="text-align:center">Die Cover lassen sich gerade nicht laden.</p>';
  };
  img.src = ziel.bild;
  coverZeichnen(); coverUnten();
}
function coverZeichnen() {
  const c = document.getElementById("coverCanvas"), x = c.getContext("2d"), r = cover.runde;
  x.fillStyle = "#111"; x.fillRect(0, 0, c.width, c.height);
  if (!r?.bild) { x.fillStyle = "#555"; x.font = "16px system-ui"; x.textAlign = "center"; x.fillText("Lädt …", c.width / 2, c.height / 2); return; }
  // Cover zuschneiden wie object-fit: cover
  const ib = r.bild, ziel = c.width / c.height, quelle = ib.width / ib.height;
  let sx = 0, sy = 0, sw = ib.width, sh = ib.height;
  if (quelle > ziel) { sw = ib.height * ziel; sx = (ib.width - sw) / 2; } else { sh = ib.width / ziel; sy = (ib.height - sh) / 2; }
  if (r.fertig) { x.imageSmoothingEnabled = true; x.drawImage(ib, sx, sy, sw, sh, 0, 0, c.width, c.height); return; }
  const breite = COVER_STUFEN[Math.min(r.fehler, COVER_STUFEN.length - 1)], hoehe = Math.round(breite / ziel);
  const klein = document.createElement("canvas"); klein.width = breite; klein.height = hoehe;
  klein.getContext("2d").drawImage(ib, sx, sy, sw, sh, 0, 0, breite, hoehe);
  x.imageSmoothingEnabled = false; x.drawImage(klein, 0, 0, c.width, c.height);
}
function coverUnten() {
  const r = cover.runde, unten = document.getElementById("coverUnten");
  document.getElementById("coverVersuche").innerHTML = Array.from({length: COVER_VERSUCHE}, (_, i) =>
    `<i class="${i < r.fehler ? "falsch" : r.fertig && r.gewonnen && i === r.fehler ? "richtig" : ""}"></i>`).join("");
  document.getElementById("coverSerie").textContent = cover.serie;
  if (r.fertig) {
    unten.innerHTML = `<div class="r-loesung"><h3>${r.gewonnen ? "Richtig! 🎉" : "Leider nicht …"}</h3>
      <p><a href="${esc(r.ziel.url)}" target="_blank" rel="noopener">${esc(r.ziel.titel)}</a>${r.ziel.alt?.length ? ` (${esc(r.ziel.alt[0])})` : ""} · meine Wertung: ${esc(r.ziel.anzeige || r.ziel.wert)}</p>
      <div class="r-knoepfe"><button type="button" class="rad-drehen" id="coverWeiter">Nächstes Cover</button></div></div>`;
    document.getElementById("coverWeiter").addEventListener("click", coverNeu); document.getElementById("coverWeiter").focus();
    return;
  }
  unten.innerHTML = `<div class="r-falsch" id="coverFalsch" role="status"></div>
    <div class="dle-suche"><input id="coverEingabe" type="text" autocomplete="off" placeholder="Titel eingeben …" role="combobox" aria-expanded="false" aria-controls="coverListe" aria-autocomplete="list" aria-label="Titel raten">
    <ul class="dle-vorschlaege" id="coverListe" role="listbox"></ul></div>
    <div class="r-knoepfe"><button type="button" class="match-knopf" id="coverSkip">Schärfer machen (kostet einen Versuch)</button></div>`;
  suchFeld(document.getElementById("coverEingabe"), document.getElementById("coverListe"), () => coverPool().map(x => ({...x, bild: ""})), coverRaten);
  document.getElementById("coverSkip").addEventListener("click", () => coverRaten(null));
}
function coverRaten(x) {
  const r = cover.runde; if (!r || r.fertig) return;
  const reihe = y => [y.titel, ...(y.alt || [])].map(t => fSchluessel(franchiseName(t)));
  const anime = y => String(y.info).startsWith("Anime");
  const gleich = x && (x.url === r.ziel.url || (anime(x) && anime(r.ziel) && reihe(x).some(k => reihe(r.ziel).includes(k))));
  if (gleich) { r.fertig = r.gewonnen = true; cover.serie++; if (typeof aufgabeMelden === "function") aufgabeMelden("raetsel", 1); }
  else {
    r.fehler++;
    if (r.fehler >= COVER_VERSUCHE) { r.fertig = true; cover.serie = 0; }
  }
  if (cover.serie > lsGet("coverRekord", 0)) lsSet("coverRekord", cover.serie);
  document.getElementById("coverRekord").textContent = lsGet("coverRekord", 0);
  coverZeichnen(); coverUnten();
  if (!r.fertig) { document.getElementById("coverFalsch").textContent = x ? `„${x.titel}“ ist es nicht.` : "Etwas schärfer …"; document.getElementById("coverEingabe").focus(); }
}
document.getElementById("coverModus").addEventListener("click", e => {
  const b = e.target.closest("button[data-m]"); if (!b) return;
  cover.modus = b.dataset.m; cover.serie = 0;
  document.querySelectorAll("#coverModus button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  coverNeu();
});

// ===== Wer bin ich? (Figuren in wer-bin-ich.json) =====
const wer = {liste: null, runde: null, serie: 0, pool: [], modus: "eigen", anime: {}};
async function werStart() {
  if (!wer.liste) {
    const [eigen, pool] = await Promise.all(["wer-bin-ich.json", "data/figuren.json"].map(u => fetch(u + "?t=" + Date.now()).then(r => r.ok ? r.json() : []).catch(() => [])));
    wer.liste = (eigen || []).filter(f => f.name && (f.hinweise || []).length);
    wer.pool = pool || [];
    // Bild automatisch aus AniList, wenn in wer-bin-ich.json keins steht
    const index = new Map();
    for (const p of wer.pool) for (const n of werNamen({name: p.name, aliase: p.alt})) if (!index.has(fSchluessel(n))) index.set(fSchluessel(n), p);
    for (const f of wer.liste) if (!f.bild) { const p = werNamen(f).map(n => index.get(fSchluessel(n))).find(Boolean); if (p) f.bild = p.bild; }
    // Suchliste: eigene Figuren + alle Figuren aus meinen Anime
    const eigeneNamen = new Set(wer.liste.flatMap(f => werNamen(f).map(fSchluessel)));
    wer.suche = [...wer.liste.map(x => ({titel: x.name, f: x, alt: werNamen(x), info: x.serie || "", bild: ""})),
      ...wer.pool.filter(p => !werNamen({name: p.name, aliase: p.alt}).some(n => eigeneNamen.has(fSchluessel(n))))
        .map(p => ({titel: p.name, alt: p.alt, info: p.serie || "", bild: ""}))];
    document.getElementById("werRekord").textContent = lsGet(werRekordKey(), 0);
    // Anime-Infos (Jahr, Studio, Genres) für automatische Hinweise
    const dle = await fetch("data/dle-mal.json?t=" + Date.now()).then(r => r.ok ? r.json() : []).catch(() => []);
    for (const a of dle) wer.anime[a.id] = a;
    wer.zufallPool = wer.pool.filter(p => p.bild && p.rolle === "MAIN" && p.name && wer.anime[p.mal]);
    if (wer.liste.length < 2 && wer.zufallPool.length) wer.modus = "zufall";
    document.querySelectorAll("#werModus button").forEach(b => { b.setAttribute("aria-pressed", String(b.dataset.m === wer.modus)); b.disabled = b.dataset.m === "zufall" ? !wer.zufallPool.length : wer.liste.length < 2; });
  }
  if (wer.modus === "eigen" && wer.liste.length < 2 || wer.modus === "zufall" && !wer.zufallPool.length) {
    document.getElementById("werInhalt").innerHTML = '<p class="info" style="text-align:center">Noch keine Figuren – die GitHub Action muss erst laufen.</p>'; return;
  }
  if (!wer.runde) werNeu();
}
const werRekordKey = () => wer.modus === "zufall" ? "werRekordZufall" : "werRekord";
// Automatische Hinweise aus AniList- und MAL-Daten
function zufallsFigur() {
  const p = wer.zufallPool[Math.floor(Math.random() * wer.zufallPool.length)], a = wer.anime[p.mal] || {};
  const name = p.name.trim(), animeName = a.titel_en || a.titel || p.serie;
  const geschlecht = p.g === "Female" ? "weiblich" : p.g === "Male" ? "männlich" : "";
  const hinweise = [
    `Ich bin eine Hauptfigur${geschlecht ? ` und ${geschlecht}` : ""}.`,
    a.genres?.length ? `Mein Anime gehört zu: ${a.genres.slice(0, 3).join(", ")}.` : null,
    a.jahr ? `Mein Anime ist von ${a.jahr}${a.studios?.length ? `, Studio ${a.studios[0]}` : ""}${a.typ ? ` (${a.typ})` : ""}.` : null,
    `Mein Name beginnt mit „${name[0].toUpperCase()}“ und hat ${name.replace(/[^\p{L}]/gu, "").length} Buchstaben.`,
    `Ich komme aus „${animeName}“.`,
  ].filter(Boolean);
  return {name, aliase: p.alt || [], serie: animeName, bild: p.bild, hinweise};
}
function werNeu() {
  if (wer.modus === "zufall") { wer.runde = {ziel: zufallsFigur(), stufe: 1, fertig: false, falsch: []}; return werZeigen(); }
  let gesehen = lsGet("werGesehen", []).filter(n => wer.liste.some(f => f.name === n));
  let offen = wer.liste.filter(f => !gesehen.includes(f.name) && f !== wer.runde?.ziel);
  if (!offen.length) { gesehen = []; offen = wer.liste.filter(f => f !== wer.runde?.ziel); }
  const ziel = offen[Math.floor(Math.random() * offen.length)];
  lsSet("werGesehen", [...gesehen, ziel.name]);
  wer.runde = {ziel, stufe: 1, fertig: false, falsch: []};
  werZeigen();
}
const werNamen = f => { const alle = [f.name, ...(f.aliase || [])]; return [...alle, ...alle.map(n => n.split(/\s+/).reverse().join(" "))]; };  // auch "Okabe Rintarou"
const werPasst = (f, x) => x.f ? x.f === f : werNamen(f).some(n => fSchluessel(n) === fSchluessel(x.titel));
function werZeigen() {
  const r = wer.runde, f = r.ziel, box = document.getElementById("werInhalt"), n = f.hinweise.length;
  document.getElementById("werSerie").textContent = wer.serie;
  const tipps = `<ol class="r-tipps">${f.hinweise.slice(0, r.fertig ? n : r.stufe).map((t, i) => `<li><b>${i + 1}.</b>${esc(t)}</li>`).join("")}</ol>`;
  if (r.fertig) {
    box.innerHTML = `<div class="r-loesung">${f.bild ? `<img src="${esc(f.bild)}" alt="">` : ""}<h3>${r.gewonnen ? "Richtig! 🎉" : "Leider nicht …"}</h3>
      <p>Ich bin <b>${esc(f.name)}</b>${f.serie ? ` aus <i>${esc(f.serie)}</i>` : ""}.</p></div>${tipps}
      <div class="r-knoepfe"><button type="button" class="rad-drehen" id="werWeiter">Nächste Figur</button></div>`;
    document.getElementById("werWeiter").addEventListener("click", werNeu); document.getElementById("werWeiter").focus();
    return;
  }
  const unschaerfe = Math.round(26 * (1 - (r.stufe - 1) / n));   // wird mit jedem Hinweis schärfer
  box.innerHTML = `${f.bild ? `<div class="wer-bild"><div><img src="${esc(f.bild)}" alt="Verschwommenes Bild der Figur" style="filter:blur(${unschaerfe}px) saturate(.6)"></div></div>` : ""}
    <div class="r-versuche">${f.hinweise.map((_, i) => `<i class="${i < r.stufe - 1 ? "falsch" : ""}"></i>`).join("")}</div>${tipps}
    <div class="r-falsch" id="werFalsch" role="status">${r.falsch.length ? `Nicht ${r.falsch.map(esc).join(", nicht ")}.` : ""}</div>
    <div class="dle-suche"><input id="werEingabe" type="text" autocomplete="off" placeholder="Name der Figur (alle Figuren aus meinen Anime) …" role="combobox" aria-expanded="false" aria-controls="werListe" aria-autocomplete="list" aria-label="Figur raten">
    <ul class="dle-vorschlaege" id="werListe" role="listbox"></ul></div>
    <div class="r-knoepfe"><button type="button" class="match-knopf" id="werTipp">${r.stufe < n ? "Nächster Hinweis" : "Aufgeben"}</button></div>`;
  suchFeld(document.getElementById("werEingabe"), document.getElementById("werListe"),
    () => wer.suche, werRaten);
  document.getElementById("werTipp").addEventListener("click", () => werRaten(null));
}
function werRaten(x) {
  const r = wer.runde; if (!r || r.fertig) return;
  if (x && werPasst(r.ziel, x)) { r.fertig = r.gewonnen = true; wer.serie++; if (typeof aufgabeMelden === "function") aufgabeMelden("raetsel", 1); }
  else {
    if (x) r.falsch.push(x.titel);
    if (r.stufe >= r.ziel.hinweise.length) { r.fertig = true; wer.serie = 0; } else r.stufe++;
  }
  if (wer.serie > lsGet(werRekordKey(), 0)) lsSet(werRekordKey(), wer.serie);
  document.getElementById("werRekord").textContent = lsGet(werRekordKey(), 0);
  werZeigen();
  document.getElementById("werEingabe")?.focus();
}


document.getElementById("werModus").addEventListener("click", e => {
  const b = e.target.closest("button[data-m]"); if (!b || b.disabled) return;
  wer.modus = b.dataset.m; wer.serie = 0; wer.runde = null;
  document.querySelectorAll("#werModus button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  document.getElementById("werRekord").textContent = lsGet(werRekordKey(), 0);
  werStart();
});

// ===== Song-Quiz (Hörproben aus stats.fm) =====
const SONG_RUNDEN = 10, SONG_ZEIT = 15;
const SONG_GRUPPEN = {leftovers: "Deutsch", muse: "Rock & Metal", top: "Indie & Alternative", patd: "Indie & Alternative", mitski: "Indie & Alternative", gaga: "Pop", charli: "Pop", "100gecs": "Pop",
  miku: "Anime & Japan", arcane: "Soundtracks & Games", minecraft: "Soundtracks & Games", p3: "Soundtracks & Games", p4: "Soundtracks & Games", p5: "Soundtracks & Games"};
const SONG_GRUPPEN_REIHE = ["Deutsch", "Rock & Metal", "Indie & Alternative", "Pop", "Hip-Hop", "Türkisch", "Anime & Japan", "Soundtracks & Games", "Weitere"];
const song = {listen: null, liste: [], modus: "alle", runde: 0, punkte: 0, aktuell: null, timer: null, start: 0};
const songAudio = document.getElementById("songAudio"), songBox = document.getElementById("songInhalt");
// Eigene Lautstärke fürs Song-Quiz (am Anfang wie der Musikplayer)
function songLautWert() { const v = lsGet("songLaut", null); return v == null ? Math.min(1, Math.max(.05, +lsGet("lautstaerke", .5) || .5)) : Math.min(1, Math.max(0, +v || 0)); }
(() => {
  const r = document.getElementById("songLaut"), icon = document.getElementById("songLautIcon"); if (!r) return;
  const zeigen = v => { icon.textContent = v === 0 ? "🔇" : v < .4 ? "🔈" : v < .75 ? "🔉" : "🔊"; r.style.setProperty("--wert", v * 100 + "%"); };
  r.value = songLautWert(); zeigen(+r.value);
  r.addEventListener("input", () => { const v = +r.value; lsSet("songLaut", v); songAudio.volume = v; zeigen(v); });
  icon.addEventListener("click", e => { e.preventDefault(); const v = +r.value ? 0 : .5; r.value = v; r.dispatchEvent(new Event("input")); });
})();
const songRekordKey = () => song.modus === "alle" ? "songRekord" : song.modus === "leftovers" ? "songRekordLeftovers" : "songRekord-" + song.modus;
const songName = () => song.namen?.[song.modus] || "";
async function songStart() {
  if (!song.listen) {
    const holen = u => fetch(u + "?t=" + Date.now()).then(r => r.ok ? r.json() : null).catch(() => null);
    const [alle, lo, kat] = await Promise.all(["data/songquiz.json", "data/songquiz-leftovers.json", "data/songquiz-kategorien.json"].map(holen));
    song.listen = {alle: alle || []}; song.namen = {}; song.kategorien = []; song.gruppe = {}; song.mitKuenstler = {miku: true}; song.suchtext = {};
    for (const k of kat?.kategorien || []) if (k.songs?.length >= 4) {
      song.listen[k.id] = k.songs; song.namen[k.id] = k.name; song.kategorien.push(k.id); song.gruppe[k.id] = k.gruppe || SONG_GRUPPEN[k.id] || "Weitere";
      if (k.kuenstler) song.mitKuenstler[k.id] = true;
      if (k.bild) (song.bilder ??= {})[k.id] = k.bild;
    }
    if (!song.listen.leftovers && (lo || []).length >= 4) { song.listen.leftovers = lo; song.namen.leftovers = "Leftovers"; song.gruppe.leftovers = "Deutsch"; song.kategorien.unshift("leftovers"); }
    const norm = t => String(t || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    for (const id of song.kategorien) song.suchtext[id] = norm([song.namen[id], song.gruppe[id], ...new Set(song.listen[id].flatMap(x => String(x.kuenstler || "").split(", ")))].join(" "));
    song.norm = norm;
  }
  songStopp();
  if (song.listen.alle.length < 4 && !song.kategorien.length) { songBox.innerHTML = '<p class="info" style="text-align:center">Noch keine Songs – die GitHub Action muss erst laufen.</p>'; return; }
  const rekord = id => lsGet(id === "alle" ? "songRekord" : id === "leftovers" ? "songRekordLeftovers" : "songRekord-" + id, 0);
  // Auswahl wie bei Smash: links die Schallplatte mit dem gewählten Artist, rechts die Artist-Kacheln
  const ids = [...(song.listen.alle.length >= 4 ? ["alle"] : []), ...song.kategorien];
  const name = id => id === "alle" ? "Alle Songs" : song.namen[id];
  const unter = id => id === "alle" ? "Meine meistgehörten" : song.gruppe[id];
  const gruppen = [...new Set(song.kategorien.map(id => song.gruppe[id] || "Weitere"))].sort((a, b) => (SONG_GRUPPEN_REIHE.indexOf(a) + 99) % 99 - (SONG_GRUPPEN_REIHE.indexOf(b) + 99) % 99);
  const kachel = id => `<button type="button" class="song-kachel kat-${esc(id)}" data-modus="${esc(id)}" aria-pressed="false" title="${esc(name(id))}">
    ${songKatBild(id) ? `<img src="${esc(songKatBild(id))}" alt="" loading="lazy" draggable="false" onerror="this.remove()">` : ""}<span class="song-kachel-ersatz">${esc(name(id).charAt(0))}</span><b>${esc(name(id))}</b></button>`;
  if (!ids.includes(song.wahl)) song.wahl = ids.includes(lsGet("songWahl", "")) ? lsGet("songWahl", "") : ids[0];
  songBox.innerHTML = `<div class="song-wahl">
    <aside class="song-links">
      <div class="song-platte gross dreht" id="songWahlPlatte"><span class="song-etikett" id="songEtikett"></span></div>
      <div class="song-wahl-name" id="songWahlName" aria-live="polite"></div>
      <button type="button" class="song-los" id="songLos">Los geht's!</button>
      ${typeof slLobbyZeigen === "function" ? '<button type="button" class="song-live" id="songLive">👥 Live gegen Freunde</button>' : ""}
      <div class="song-alben" id="songAlben"></div>
      <p class="song-hinweis">${SONG_RUNDEN} Hörproben – welcher Song läuft? Je schneller du antwortest, desto mehr Punkte.</p>
    </aside>
    <div class="song-rechts">
      <input type="search" id="songSuche" class="song-suche" placeholder="🔍 Artist, Anime oder Kategorie suchen …" aria-label="Artist suchen" autocomplete="off">
      <p class="song-nichts" id="songNichts" hidden>Nichts gefunden.</p>
      <div class="song-raster-box">
        ${ids[0] === "alle" ? `<section class="song-gruppe"><div class="song-raster">${kachel("alle")}</div></section>` : ""}
        ${gruppen.map(gr => `<section class="song-gruppe" data-gruppe="${esc(gr)}"><h4>${esc(gr)}</h4>
          <div class="song-raster">${song.kategorien.filter(id => (song.gruppe[id] || "Weitere") === gr).map(kachel).join("")}</div></section>`).join("")}
      </div>
    </div></div>`;
  const zeigen = (neu) => {
    const id = song.wahl, bild = songKatBild(id);
    songBox.querySelectorAll(".song-kachel").forEach(b => { const an = b.dataset.modus === id; b.classList.toggle("an", an); b.setAttribute("aria-pressed", String(an)); });
    document.getElementById("songEtikett").innerHTML = bild ? `<img src="${esc(bild)}" alt="" draggable="false">` : `<b>${id === "alle" ? "♪" : esc(name(id).charAt(0))}</b>`;
    document.getElementById("songWahlName").innerHTML = `<b>${esc(name(id))}</b><small>${esc(unter(id))} · ${song.listen[id].length} Songs · Rekord ${rekord(id)}</small>`;
    albenZeigen();
    if (neu) { const p = document.getElementById("songWahlPlatte"); p.classList.remove("neu"); void p.offsetWidth; p.classList.add("neu"); }
  };
  // Alben ein- und ausschalten (pro Kategorie gespeichert)
  const albenZeigen = () => {
    const id = song.wahl, alben = songAlben(id), aus = new Set(songAlbenAus(id)), box = document.getElementById("songAlben");
    const anz = songAuswahl(id).length, losK = document.getElementById("songLos");
    losK.disabled = anz < 4; losK.textContent = anz < 4 ? "Mind. 4 Songs nötig" : "Los geht's!";
    if (alben.length < 2) { box.innerHTML = ""; return; }
    const an = alben.filter(a => !aus.has(a.key)).length;
    box.innerHTML = `<div class="song-alben-kopf"><b>Alben</b><small>${an}/${alben.length} an · ${anz} Songs</small><button type="button" data-alle="1">Alle</button><button type="button" data-alle="0">Keine</button></div>
      <div class="song-alben-liste">${alben.map(a => `<button type="button" class="song-album${aus.has(a.key) ? "" : " an"}" data-album="${esc(a.key)}" aria-pressed="${!aus.has(a.key)}" title="${esc(a.songs.slice(0, 6).map(x => x.titel).join(" · "))}">
        ${a.bild ? `<img src="${esc(a.bild)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : "<i>♪</i>"}<span><b>${esc(a.name || a.songs[0].titel + " …")}</b><small>${a.songs.length} ${a.songs.length === 1 ? "Song" : "Songs"}${a.single ? " · einzeln veröffentlicht" : ""}</small></span></button>`).join("")}</div>`;
    box.querySelectorAll("[data-album]").forEach(b => b.addEventListener("click", () => {
      const x = new Set(songAlbenAus(id)); x.has(b.dataset.album) ? x.delete(b.dataset.album) : x.add(b.dataset.album);
      songAlbenSetzen(id, [...x]); albenZeigen();
    }));
    box.querySelectorAll("[data-alle]").forEach(b => b.addEventListener("click", () => { songAlbenSetzen(id, b.dataset.alle === "1" ? [] : alben.map(a => a.key)); albenZeigen(); }));
  };
  const los = () => {
    if (songAuswahl(song.wahl).length < 4) return;
    song.modus = song.wahl; lsSet("songWahl", song.wahl); song.liste = songAuswahl(song.modus);
    song.runde = 0; song.punkte = 0; song.gespielt = new Set(); songRunde();
  };
  zeigen(false);
  const suche = document.getElementById("songSuche");
  suche.addEventListener("input", () => {
    const q = song.norm(suche.value.trim()); let treffer = 0;
    songBox.querySelectorAll(".song-gruppe").forEach(gr => {
      let da = 0;
      gr.querySelectorAll(".song-kachel").forEach(b => { const id = b.dataset.modus; const ok = !q || (id === "alle" ? song.norm("alle songs").includes(q) : song.suchtext[id].includes(q)); b.hidden = !ok; da += ok; });
      gr.hidden = !da; treffer += da;
    });
    document.getElementById("songNichts").hidden = treffer > 0;
  });
  suche.addEventListener("keydown", e => { if (e.key !== "Enter") return; e.preventDefault(); const erste = songBox.querySelector(".song-kachel:not([hidden])"); if (erste) { song.wahl = erste.dataset.modus; zeigen(true); erste.scrollIntoView({block: "nearest"}); } });
  songBox.querySelectorAll(".song-kachel").forEach(b => {
    b.addEventListener("click", () => { if (song.wahl === b.dataset.modus && b.classList.contains("an")) return los(); song.wahl = b.dataset.modus; zeigen(true); });
    b.addEventListener("dblclick", los);
  });
  document.getElementById("songLos").addEventListener("click", los);
  document.getElementById("songLive")?.addEventListener("click", () => slLobbyZeigen());
}
// Alben einer Kategorie (nach Albumname, sonst nach Cover gruppiert). Singles (Album heißt wie ein Song darauf, höchstens 3 Songs)
// kommen zusammen in einen Eintrag „Singles & EPs“.
const songAlbenCache = {};
function songAlbenDaten(id) {
  if (songAlbenCache[id]) return songAlbenCache[id];
  const m = new Map(), n = t => String(t || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
  for (const x of song.listen[id] || []) {
    const k = x.album ? "n:" + x.album.toLowerCase() : x.bild ? "b:" + x.bild : "?";
    if (!m.has(k)) m.set(k, {key: k, name: x.album || "", bild: x.bild || "", songs: []});
    m.get(k).songs.push(x);
  }
  const singles = {key: "singles", name: "Singles & EPs", bild: "", songs: [], single: true}, alben = [];
  for (const a of m.values()) {
    if (a.songs.length <= 3 && (!a.name || a.songs.some(x => n(x.titel) === n(a.name) || n(a.name).startsWith(n(x.titel))))) { singles.songs.push(...a.songs); singles.bild ||= a.bild; }
    else alben.push(a);
  }
  alben.sort((a, b) => b.songs.length - a.songs.length);
  if (singles.songs.length) alben.push(singles);
  const schluessel = new Map(); for (const a of alben) for (const x of a.songs) schluessel.set(x, a.key);
  return songAlbenCache[id] = {alben, schluessel};
}
const songAlben = id => songAlbenDaten(id).alben;
const songAlbumKey = (x, id) => songAlbenDaten(id).schluessel.get(x) || "?";
const songAlbenAus = id => lsGet("songAlbenAus", {})[id] || [];
const songAlbenSetzen = (id, liste) => { const x = lsGet("songAlbenAus", {}); if (liste.length) x[id] = liste; else delete x[id]; lsSet("songAlbenAus", x); };
const songAuswahl = id => { const aus = new Set(songAlbenAus(id)); return (song.listen[id] || []).filter(x => !aus.has(songAlbumKey(x, id))); };
// Profilbild einer Kategorie: Artistbild aus stats.fm, sonst ein Albumcover daraus
function songKatBild(id) {
  if (id === "alle") return "";
  const k = song.bilder?.[id]; if (k) return k;
  const liste = song.listen[id] || [];
  return (liste.find(x => x.gehoert && x.bild) || liste.find(x => x.bild))?.bild || "";
}
function songStopp() { clearInterval(song.timer); songAudio.pause(); songAudio.removeAttribute("src"); }
function songRunde() {
  songStopp();
  if (song.runde >= SONG_RUNDEN || song.gespielt.size >= song.liste.length) return songEnde();
  if (song.runde === 0) song.richtig = 0;
  try { pl.audio.pause(); } catch {}
  const frei = song.liste.filter(s => !song.gespielt.has(s.titel + s.kuenstler));
  const ziel = frei[Math.floor(Math.random() * frei.length)];
  song.gespielt.add(ziel.titel + ziel.kuenstler);
  const andere = mischen(song.liste.filter(s => s !== ziel && s.titel !== ziel.titel)).slice(0, 3);
  song.aktuell = {ziel, optionen: mischen([ziel, ...andere]), quelle: 0, fertig: false};
  songBox.innerHTML = `<div class="r-kopf"><span>${songName() ? esc(songName()) + " · " : ""}Runde <b>${song.runde + 1}/${SONG_RUNDEN}</b></span><span>Punkte <b>${song.punkte}</b></span></div>
    <div class="song-buehne"><div class="song-platte dreht" id="songPlatte"></div><div class="song-zeit"><span id="songZeit"></span></div></div>
    <div class="song-antworten">${song.aktuell.optionen.map((s, i) => `<button type="button" data-i="${i}">${esc(s.titel)}${song.modus === "alle" || song.mitKuenstler?.[song.modus] ? `<small>${esc(s.kuenstler)}</small>` : ""}</button>`).join("")}</div>
    <div class="song-info" id="songInfo" role="status">Hör genau hin …</div>`;
  songAudio.volume = songLautWert();
  songAudio.src = ziel.vorschau[0];
  songAudio.play().catch(() => {});
  song.start = performance.now();
  song.timer = setInterval(() => {
    const rest = Math.max(0, 1 - (performance.now() - song.start) / 1000 / SONG_ZEIT);
    const z = document.getElementById("songZeit"); if (z) z.style.transform = `scaleX(${rest})`;
    if (rest <= 0) songAntwort(-1);
  }, 100);
}
songAudio.addEventListener("error", () => {
  const a = song.aktuell; if (!a || a.fertig) return;
  a.quelle++;
  if (a.ziel.vorschau[a.quelle]) { songAudio.src = a.ziel.vorschau[a.quelle]; songAudio.play().catch(() => {}); }
  else { song.liste = song.liste.filter(s => s !== a.ziel); song.gespielt.delete(a.ziel.titel + a.ziel.kuenstler); songRunde(); }   // keine Hörprobe -> anderer Song
});
function songAntwort(i) {
  const a = song.aktuell; if (!a || a.fertig) return;
  a.fertig = true; clearInterval(song.timer);
  const rest = Math.max(0, 1 - (performance.now() - song.start) / 1000 / SONG_ZEIT);
  const richtig = i >= 0 && a.optionen[i] === a.ziel, plus = richtig ? Math.round(100 + 900 * rest) : 0;
  if (richtig) song.richtig = (song.richtig || 0) + 1;
  song.punkte += plus;
  songBox.querySelectorAll(".song-antworten button").forEach((b, j) => { b.disabled = true; if (a.optionen[j] === a.ziel) b.classList.add("richtig"); else if (j === i) b.classList.add("falsch"); });
  const p = document.getElementById("songPlatte");
  p.innerHTML = a.ziel.bild ? `<img src="${esc(a.ziel.bild)}" alt="">` : "";
  document.getElementById("songInfo").innerHTML = `${i < 0 ? "Zeit um! " : richtig ? `Richtig! +${plus} · ` : "Leider falsch · "}
    ${a.ziel.spotify ? `<a href="https://open.spotify.com/track/${esc(a.ziel.spotify)}" target="_blank" rel="noopener">Auf Spotify anhören ↗</a>` : ""}`;
  songBox.querySelector(".r-kopf").innerHTML = `<span>Runde <b>${song.runde + 1}/${SONG_RUNDEN}</b></span><span>Punkte <b>${song.punkte}</b></span>`;
  songBox.insertAdjacentHTML("beforeend", `<div class="r-knoepfe"><button type="button" class="rad-drehen" id="songWeiter">${song.runde + 1 < SONG_RUNDEN ? "Nächster Song" : "Ergebnis"}</button></div>`);
  const w = document.getElementById("songWeiter"); w.focus();
  w.addEventListener("click", () => { song.runde++; songRunde(); });
}
function songEnde() {
  songStopp();
  const rekord = song.punkte > lsGet(songRekordKey(), 0);
  if (typeof aufgabeMelden === "function") { aufgabeMelden("song", 1, {perfekt: song.runde >= SONG_RUNDEN && song.richtig >= SONG_RUNDEN}); aufgabeMelden("songPunkte", song.punkte); }
  if (rekord) lsSet(songRekordKey(), song.punkte);
  songBox.innerHTML = `<div class="match-ergebnis"><div class="prozent">${song.punkte}</div><p>Punkte von maximal ${Math.min(SONG_RUNDEN, song.gespielt.size) * 1000}${rekord ? " – neuer Rekord! 🎉" : ""}</p>
    <div class="r-knoepfe"><button type="button" class="rad-drehen" id="songNochmal">Nochmal</button><button type="button" class="match-knopf" id="songModus">Modus wechseln</button></div></div>`;
  document.getElementById("songNochmal").addEventListener("click", () => { song.liste = songAuswahl(song.modus); song.runde = 0; song.punkte = 0; song.gespielt = new Set(); songRunde(); });
  document.getElementById("songModus").addEventListener("click", songStart);
}
songBox.addEventListener("click", e => { const b = e.target.closest(".song-antworten button[data-i]"); if (b) songAntwort(+b.dataset.i); });
document.addEventListener("keydown", e => {
  if (!document.getElementById("songFenster").classList.contains("offen") || !song.aktuell || song.aktuell.fertig) return;
  if (["1", "2", "3", "4"].includes(e.key)) songAntwort(+e.key - 1);
});

// ===== Ace Attorney: „Einspruch!“ =====
// Soundeffekte: lege die MP3s in den Ordner sounds/ (fehlt eine Datei, bleibt es einfach still)
const AA_RUFE = [["Einspruch!", "sounds/einspruch.mp3"], ["Moment mal!", "sounds/moment-mal.mp3"], ["Nimm das!", "sounds/nimm-das.mp3"]];
function aaRuf(text, ton) {
  const el = document.createElement("div");
  el.className = "einspruch"; el.setAttribute("aria-hidden", "true"); el.textContent = text;
  try { const a = new Audio(ton); a.volume = Math.min(1, Math.max(.05, +lsGet("lautstaerke", .5) || .5)); a.play().catch(() => {}); } catch {}
  document.body.append(el); aaWackeln();
  setTimeout(() => el.remove(), 1200);
}
function aaWackeln() { document.body.classList.remove("wackeln"); void document.body.offsetWidth; document.body.classList.add("wackeln"); setTimeout(() => document.body.classList.remove("wackeln"), 400); }
{
  let zuletzt = 0;
  document.addEventListener("click", e => {
    if (document.body.dataset.design !== "aa" || !e.target.closest("a,button") || e.target.closest("#beweisFenster") || Date.now() - zuletzt < 7000 || Math.random() > .35) return;
    zuletzt = Date.now();
    aaRuf(...AA_RUFE[Math.floor(Math.random() * AA_RUFE.length)]);
  });
}

// ===== Beweis vorlegen! (Zeugin: die Katze) =====
// Eine Aussage über meine Anime/Spiele ist falsch – finde sie und lege das passende Beweismittel vor.
const BW_LEBEN = 5;
const bw = {bereit: false, fall: null, serie: 0};
const bwZufall = a => a[Math.floor(Math.random() * a.length)];
const bwName = a => a.titel_en || a.titel;
const bwSterne = w => String(w).replace(".", ",");
async function beweisStart() {
  if (!bw.bereit) {
    await TOP.fertig;
    const dle = await fetch("data/dle-mal.json?t=" + Date.now()).then(r => r.ok ? r.json() : []).catch(() => []);
    bw.anime = dle.filter(a => a.bild && a.titel && a.wertung > 0);
    bw.spiele = (TOP.gg || []).filter(x => x.bild && x.wert > 0);
    bw.studios = [...new Set(bw.anime.flatMap(a => a.studios || []))];
    bw.bereit = true;
  }
  if (bw.anime.length < 6) { document.getElementById("beweisInhalt").innerHTML = '<p class="info" style="text-align:center">Noch keine Daten – die GitHub Action muss erst laufen.</p>'; return; }
  if (!bw.fall) bwNeu(); else bwZeigen();
}
// Mögliche Aussagen zu einem Beweismittel: [wahr, falsch]
function bwAussagen(e) {
  const n = `„${bwName(e.d)}“`, a = e.d, l = [];
  if (e.art === "spiel") {
    const andere = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].filter(w => w !== a.wert);
    l.push([`Babachu hat ${n} ${bwSterne(a.wert)} von 5 Sternen gegeben.`, `Babachu hat ${n} ${bwSterne(bwZufall(andere))} von 5 Sternen gegeben.`]);
    return l;
  }
  const andereW = [3, 4, 5, 6, 7, 8, 9, 10].filter(w => w !== a.wertung && Math.abs(w - a.wertung) <= 4);
  l.push([`Babachu hat ${n} mit ${a.wertung}/10 bewertet.`, `Babachu hat ${n} mit ${bwZufall(andereW)}/10 bewertet.`]);
  if (a.jahr) { const jetzt = new Date().getFullYear(), j = bwZufall([-5, -4, -3, -2, 2, 3, 4].map(d => a.jahr + d).filter(x => x <= jetzt && x > 1960)); if (j) l.push([`${n} ist ${a.jahr} erschienen.`, `${n} ist ${j} erschienen.`]); }
  if (a.folgen > 1) { const f = bwZufall([12, 13, 24, 25, 26, 50, 64].filter(x => x !== a.folgen)); l.push([`${n} hat ${a.folgen} Folgen.`, `${n} hat ${f} Folgen.`]); }
  if (a.studios?.length && bw.studios.length > 3) { const st = bwZufall(bw.studios.filter(x => !a.studios.includes(x))); l.push([`${n} ist von Studio ${a.studios[0]}.`, `${n} ist von Studio ${st}.`]); }
  if (a.typ === "Movie") l.push([`${n} ist ein Film.`, `${n} ist eine TV-Serie.`]);
  if (a.typ === "TV") l.push([`${n} ist eine TV-Serie.`, `${n} ist ein Film.`]);
  return l;
}
const bwBeschreibung = e => e.art === "spiel" ? ["Spiel", `Meine Wertung: ${e.d.anzeige || bwSterne(e.d.wert) + " ★"}`]
  : ["Anime", [e.d.typ, e.d.jahr, e.d.folgen > 1 ? `${e.d.folgen} Folgen` : "", e.d.studios?.[0] ? `Studio ${e.d.studios[0]}` : ""].filter(Boolean).join(" · "), `Meine Wertung: ${e.d.wertung}/10`];
function bwNeu() {
  const anime = mischen(bw.anime).slice(0, bw.spiele.length ? 3 : 4).map(d => ({art: "anime", d}));
  const spiele = bw.spiele.length ? [{art: "spiel", d: bwZufall(bw.spiele)}] : [];
  const akte = mischen([...anime, ...spiele]);
  const luege = Math.floor(Math.random() * akte.length);
  const aussagen = akte.map((e, i) => { const [w, f] = bwZufall(bwAussagen(e)); return {text: i === luege ? f : w, wahr: w, beweis: i, falsch: i === luege}; });
  bw.fall = {akte, aussagen, i: 0, leben: BW_LEBEN, wahl: null, modus: "aussage", text: null, ende: null};
  bwZeigen();
}
const BW_NACHHAKEN = ["Miau! Da bin ich mir ganz sicher!", "Das stand doch so auf MyAnimeList … glaube ich.", "Ich lag die ganze Zeit neben Babachu, als er das eingetragen hat!", "Mrrr … zweifelst du etwa an einer Katze?", "*putzt sich die Pfote* Nächste Frage."];
function bwZeigen() {
  const f = bw.fall, box = document.getElementById("beweisInhalt");
  const leben = `<div class="bw-leben" aria-label="Glaubwürdigkeit ${f.leben} von ${BW_LEBEN}">${Array.from({length: BW_LEBEN}, (_, i) => `<i class="${i < f.leben ? "" : "weg"}"></i>`).join("")}</div>`;
  const kopf = `<div class="bw-kopf"><span>Fall-Serie <b>${bw.serie}</b> · Rekord <b>${lsGet("beweisRekord", 0)}</b></span>${leben}</div>`;
  if (f.ende) {
    const sieg = f.ende === "sieg", wort = sieg ? "NICHT SCHULDIG" : "SCHULDIG", a = f.aussagen.find(x => x.falsch);
    box.innerHTML = `${kopf}<div class="bw-urteil ${sieg ? "sieg" : ""}" aria-label="${wort}">${[...wort].map((c, i) => `<span style="animation-delay:${i * .07}s">${c === " " ? "&nbsp;" : esc(c)}</span>`).join("")}</div>
      <div class="bw-text"><b class="bw-name">Richter</b><p>${sieg ? "Das Gericht erkennt den Widerspruch an. Babachus Listen sind entlastet!" : "Die Verteidigung hat keine Glaubwürdigkeit mehr."}</p>
      <p class="bw-klein">Die falsche Aussage war: ${esc(a.text)}<br>Richtig ist: ${esc(a.wahr)}</p></div>
      <div class="r-knoepfe"><button type="button" class="bw-knopf gelb" data-bw="neu">Nächster Fall ▶</button></div>`;
    return;
  }
  const a = f.aussagen[f.i];
  const sprecher = f.text ? f.text[0] : "Mieze (Zeugin)", zeile = f.text ? f.text[1] : a.text;
  const zeuge = `<div class="bw-buehne"><img src="katze.png" alt="Die Zeugin: eine getigerte Katze"><span class="bw-aussage-nr">Aussage ${f.i + 1}/${f.aussagen.length}</span></div>`;
  const text = `<div class="bw-text${f.text ? "" : " aussage"}"><b class="bw-name">${esc(sprecher)}</b><p>${esc(zeile)}</p><span class="bw-pfeil">▼</span></div>`;
  if (f.modus === "akte") {
    box.innerHTML = `${kopf}${text}<h3 class="bw-titel">Gerichtsakte – welches Beweismittel widerlegt die Aussage?</h3>
      <div class="bw-akte">${f.akte.map((e, i) => { const [art, ...zeilen] = bwBeschreibung(e); return `<button type="button" class="bw-beweis${f.wahl === i ? " gewaehlt" : ""}" data-beweis="${i}" aria-pressed="${f.wahl === i}">
        <img src="${esc(e.d.bild)}" alt=""><span><small>${art}</small><b>${esc(bwName(e.d))}</b>${zeilen.map(z => `<small>${esc(z)}</small>`).join("")}</span></button>`; }).join("")}</div>
      <div class="r-knoepfe"><button type="button" class="bw-knopf" data-bw="zurueck">Zurück</button><button type="button" class="bw-knopf rot" data-bw="vorlegen" ${f.wahl === null ? "disabled" : ""}>Vorlegen!</button></div>`;
    return;
  }
  box.innerHTML = `${kopf}${zeuge}${text}
    <div class="bw-steuerung"><button type="button" class="bw-knopf" data-bw="zurueckAussage" aria-label="Vorige Aussage" ${f.i === 0 ? "disabled" : ""}>◀</button>
    <button type="button" class="bw-knopf" data-bw="nachhaken">Nachhaken</button>
    <button type="button" class="bw-knopf rot" data-bw="akte">Beweis vorlegen</button>
    <button type="button" class="bw-knopf" data-bw="weiterAussage" aria-label="Nächste Aussage" ${f.i === f.aussagen.length - 1 ? "disabled" : ""}>▶</button></div>
    <p class="hinweis">Eine Aussage ist gelogen. Geh zu ihr und lege das Beweismittel vor, das ihr widerspricht.</p>`;
}
document.getElementById("beweisInhalt").addEventListener("click", e => {
  const f = bw.fall; if (!f) return;
  const be = e.target.closest("[data-beweis]");
  if (be) { f.wahl = +be.dataset.beweis; return bwZeigen(); }
  const b = e.target.closest("[data-bw]"); if (!b || b.disabled) return;
  const was = b.dataset.bw;
  if (was === "neu") return bwNeu();
  if (was === "zurueckAussage") { f.i--; f.text = null; }
  else if (was === "weiterAussage") { f.i++; f.text = null; }
  else if (was === "nachhaken") f.text = ["Mieze (Zeugin)", bwZufall(BW_NACHHAKEN)];
  else if (was === "akte") { f.modus = "akte"; f.wahl = null; }
  else if (was === "zurueck") f.modus = "aussage";
  else if (was === "vorlegen" && f.wahl !== null) {
    const a = f.aussagen[f.i];
    f.modus = "aussage";
    if (a.falsch && a.beweis === f.wahl) {
      aaRuf(...AA_RUFE[0]);
      bw.serie++; if (bw.serie > lsGet("beweisRekord", 0)) lsSet("beweisRekord", bw.serie);
      f.text = ["Mieze (Zeugin)", "M-M-MIAAAU?! *fällt vom Zeugenstand*"];
      bwZeigen(); setTimeout(() => { if (bw.fall === f) { f.ende = "sieg"; bwZeigen(); } }, 1600);
      return;
    }
    f.leben--; aaWackeln();
    f.text = ["Richter", a.falsch ? "Die Aussage stimmt nicht – aber dieses Beweismittel beweist das nicht! Strafe!" : "Diese Aussage ist doch gar nicht widersprüchlich! Strafe!"];
    if (f.leben <= 0) { bw.serie = 0; f.ende = "niederlage"; }
  }
  bwZeigen();
});
document.addEventListener("keydown", e => {
  if (!document.getElementById("beweisFenster").classList.contains("offen") || !bw.fall || bw.fall.ende || bw.fall.modus !== "aussage" || e.target.closest("input")) return;
  const knopf = {ArrowLeft: "zurueckAussage", ArrowRight: "weiterAussage"}[e.key];
  if (knopf) document.querySelector(`#beweisInhalt [data-bw="${knopf}"]:not(:disabled)`)?.click();
});

// ===== Meine Vitrine auf der Startseite =====
async function hauptVitrineZeigen() {
  const box = document.getElementById("hauptVitrine"), s = gStand();
  const eintraege = (s.vitrine || []).filter(e => s.karten[e.id]);
  if (!eintraege.length) {
    box.innerHTML = `<h2>Meine Vitrine</h2><p class="leer-text">Noch leer – sammle im Babachu-Gacha Karten und stell deine Lieblinge hier aus.</p>
      <button type="button" class="hv-knopf" data-hv="pack">Zum Gacha</button>`;
    box.hidden = false; return;
  }
  if (!g.karten) { try { await gLaden(); } catch { return; } }
  const karten = eintraege.map(e => ({k: g.nachId[e.id], shiny: e.shiny})).filter(x => x.k);
  // Lebendige Vitrine: schweben, mit der Maus kippen, Holo-Glanz; Mythische mit Aura, Shinys funkeln
  box.innerHTML = `<h2>Meine Vitrine</h2><div class="reihe">${karten.map(({k, shiny}, i) =>
    `<button type="button" class="gk-klein hv-karte r-${k.r}${shiny ? " hv-shiny" : ""}" style="--i:${i}" data-hv="vitrine" aria-label="${esc(k.titel)} – Vitrine bearbeiten">
      ${k.r === "mythisch" ? '<i class="hv-aura" aria-hidden="true"></i>' : ""}<span class="hv-schweben"><span class="hv-kippen">${karteHTML(k, {shiny})}<i class="hv-holo" aria-hidden="true"></i></span></span></button>`).join("")}</div>`;
  box.hidden = false;
}
document.getElementById("hauptVitrine").addEventListener("click", e => { const b = e.target.closest("[data-hv]"); if (b) gachaOeffnen(b.dataset.hv); });
document.getElementById("gZu").addEventListener("click", hauptVitrineZeigen);
document.addEventListener("keydown", e => { if (e.key === "Escape") setTimeout(hauptVitrineZeigen, 0); });
addEventListener("storage", e => { if (e.key === "gacha") hauptVitrineZeigen(); });
hauptVitrineZeigen();

// ===== Menü: Klick auf den freien Hintergrund schließt =====
menu.addEventListener("click", e => {
  if (e.target === menu || e.target.classList.contains("m-inhalt")) { menuZu(); return; }   // Klick auf den freien Hintergrund schließt
  const b = e.target.closest("[data-menu-oeffnen]");
  if (b) { menuZu(); document.querySelector(`.top-extra [data-oeffnen="${b.dataset.menuOeffnen}"]`)?.click(); }
});

// ===== Pixel-Look (Ace Attorney + Beweis vorlegen) =====
// Jedes Bild wird klein auf eine Zeichenfläche gemalt und groß mit harten Kanten gezeigt.
// Funktioniert in allen Browsern gleich (Chrome, Brave, Firefox, Safari).
{
  const IMMER = ".bw-buehne img,.bw-beweis img";
  const NUR_AA = ".liste img,.top-reihe img,img.katze,.r-loesung img,.haupt-vitrine img,.gk img,.wer-bild img";
  const BLOCK = 5;   // Größe eines Pixels in CSS-Pixeln
  const ziele = () => document.querySelectorAll(document.body.dataset.design === "aa" ? `${IMMER},${NUR_AA}` : IMMER);
  function malen(img) {
    if (!img.isConnected || !img.complete || !img.naturalWidth) return;
    const w = img.offsetWidth, h = img.offsetHeight;
    if (w < 8 || h < 8) return;
    let c = img._px;
    if (!c) {
      c = document.createElement("canvas"); c.className = "px-bild"; c.setAttribute("aria-hidden", "true");
      img.insertAdjacentElement("afterend", c); img._px = c;
      const el = img.offsetParent;
      if (el && el !== img.parentElement && getComputedStyle(img.parentElement).position === "static") img.parentElement.style.position = "relative";
    }
    if (c._w === w && c._h === h && c._src === img.currentSrc && !c.dataset.neu) {   // Bild unverändert -> nur Lage prüfen, nicht neu malen
      const l = img.offsetLeft + "px", t = img.offsetTop + "px"; if (c.style.left !== l) c.style.left = l; if (c.style.top !== t) c.style.top = t; return;
    }
    c._w = w; c._h = h; c._src = img.currentSrc; delete c.dataset.neu;
    const cw = Math.max(1, Math.round(w / BLOCK)), ch = Math.max(1, Math.round(h / BLOCK));
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    // object-fit: cover nachbauen
    const fit = getComputedStyle(img).objectFit, iw = img.naturalWidth, ih = img.naturalHeight;
    let sx = 0, sy = 0, sw = iw, sh = ih;
    if (fit === "cover") { const z = w / h; if (iw / ih > z) { sw = ih * z; sx = (iw - sw) / 2; } else { sh = iw / z; sy = (ih - sh) / 2; } }
    const x = c.getContext("2d"); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "medium";
    try { x.clearRect(0, 0, cw, ch); x.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch); } catch { return; }
    const r = getComputedStyle(img);
    Object.assign(c.style, {left: img.offsetLeft + "px", top: img.offsetTop + "px", width: w + "px", height: h + "px",
      borderRadius: r.borderRadius, border: r.border, boxSizing: "border-box", transform: r.transform === "none" ? "" : r.transform});
    if (r.border && parseFloat(r.borderWidth)) { c.style.border = r.border; }
    img.classList.add("px-weg");
  }
  function entfernen(img) { img._px?.remove(); img._px = null; img.classList.remove("px-weg"); }
  function alle() {
    const soll = new Set(ziele());
    document.querySelectorAll("img.px-weg").forEach(img => { if (!soll.has(img)) entfernen(img); });
    for (const img of soll) {
      if (img.complete) malen(img);
      else if (!img._pxWartet) { img._pxWartet = true; img.addEventListener("load", () => malen(img), {once: true}); }
    }
  }
  let geplant = 0;
  const bald = () => { if (!geplant) geplant = requestAnimationFrame(() => { geplant = 0; alle(); }); };
  const egal = n => n.nodeType !== 1 || n.tagName === "CANVAS" || n.closest?.(".kf-film,.op-film,.kf-ui");   // Filme haben keine Pixel-Bilder
  new MutationObserver(muts => { if (muts.some(m => [...m.addedNodes].some(n => !egal(n)))) bald(); })
    .observe(document.body, {childList: true, subtree: true});
  new MutationObserver(bald).observe(document.body, {attributes: true, attributeFilter: ["data-design"]});
  addEventListener("resize", () => { document.querySelectorAll("img.px-weg").forEach(i => { if (i._px) i._px.dataset.neu = "1"; }); bald(); });
  // Fenster und Spielfelder werden beim Öffnen sichtbar -> dann nachmessen
  document.addEventListener("click", () => setTimeout(bald, 60));
  bald();
}

// ===== Gacha-Bereich auf der Startseite (unter der Vitrine) =====
{
  const el = document.getElementById("hauptGacha");
  async function hauptGachaZeigen() {
    if (!el) return;
    const s = gStand(), pack = document.getElementById("hgPack"), knopf = el.querySelector(".hg-pack");
    const gratis = gratisDa(s), bonus = s.bonusPacks || 0, extra = s.staub >= PACK_PREIS;
    pack.className = `g-pack stil-${s.packStil || "standard"}`;
    knopf.classList.toggle("bereit", gratis || bonus > 0); knopf.classList.toggle("zu", !gratis && !bonus && !extra);
    const status = document.getElementById("hgStatus");
    if (gratis) status.innerHTML = "🎁 Dein Gratis-Pack ist da!";
    else if (bonus) status.innerHTML = `🎁 ${bonus} geschenkte${bonus === 1 ? "s Pack" : " Packs"} warten!`;
    else {
      const sek = bisNaechstesFenster(), naechste = (berlinJetzt().h - berlinJetzt().h % GRATIS_STUNDEN + GRATIS_STUNDEN) % 24;
      const hh = Math.floor(sek / 3600), mm = Math.floor(sek % 3600 / 60), ss = sek % 60;
      status.innerHTML = `Nächstes Gratis-Pack um ${naechste} Uhr · <span class="uhr">${hh}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}</span>`;
    }
    const gesammelt = Object.keys(s.karten).filter(id => s.karten[id] > 0 && (!g.karten || g.nachId[id])).length, gesamt = g.karten?.length || 0;
    document.getElementById("hgBalken").style.width = gesamt ? Math.min(100, gesammelt / gesamt * 100) + "%" : "0%";
    document.getElementById("hgUnter").textContent = `${gesammelt}${gesamt ? ` von ${gesamt}` : ""} Karten gesammelt · ${s.staub} ✨ Sternenstaub` +
      (!gratis && !bonus && extra ? ` · Extra-Pack für ${PACK_PREIS} ✨ möglich` : "");
    const punkt = document.getElementById("hgFreundPunkt");
    if (punkt && typeof fStand === "function") { const f = fStand(); punkt.hidden = !f.anfragen.length && !f.liste.some(x => fOnline(x.id)); }
    if (typeof startGachaZeigen === "function") startGachaZeigen();   // Pity, Müllhalde, Set-Jagd (start-gacha.js)
  }
  window.hauptGachaZeigenExtern = hauptGachaZeigen;
  if (el) {
    el.addEventListener("click", e => {
      const b = e.target.closest("[data-hg]"); if (!b) return;
      if (b.dataset.hg === "duell") duellOeffnen(); else gachaOeffnen(b.dataset.hg);
    });
    hauptGachaZeigen();
    gLaden().then(hauptGachaZeigen).catch(() => {});
    // Jede Sekunde nur die Uhr weiterzählen; alles andere (Spielstand lesen, Zählen) nur bei Bedarf
    let hgZaehler = 0;
    setInterval(() => {
      if (document.visibilityState !== "visible" || document.body.style.overflow === "hidden") return;
      if (typeof startGachaTick === "function") startGachaTick();
      const uhr = document.querySelector("#hgStatus .uhr"), sek = bisNaechstesFenster();
      if (!uhr || sek <= 1 || ++hgZaehler % 30 === 0) return hauptGachaZeigen();
      const hh = Math.floor(sek / 3600), mm = Math.floor(sek % 3600 / 60), ss = sek % 60;
      uhr.textContent = `${hh}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
    }, 1000);
    // Nach dem Schließen des Gacha-Fensters sofort aktualisieren
    const gFenster = document.getElementById("gacha");
    if (gFenster) new MutationObserver(() => { if (!gFenster.classList.contains("offen")) hauptGachaZeigen(); }).observe(gFenster, {attributes: true, attributeFilter: ["class"]});
    document.addEventListener("visibilitychange", () => { if (!document.hidden) hauptGachaZeigen(); });
    addEventListener("storage", e => { if (e.key === "gacha") hauptGachaZeigen(); });
  }
}
