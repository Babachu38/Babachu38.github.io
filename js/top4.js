// Eigene Top 4 der Besucher (Artists, Games, Filme, Anime) – gespeichert im Browser, sichtbar im eigenen Profil und für Freunde
const MT_KAT = [["artists", "Artists", "🎤"], ["games", "Games", "🎮"], ["filme", "Filme", "🎬"], ["anime", "Anime", "📺"]];
const MT_BILD_OK = /^https:\/\/(cdn\.myanimelist\.net|d2d2z3qzqjizpf\.cloudfront\.net|i\.scdn\.co|a\.ltrbxd\.com|is\d+-ssl\.mzstatic\.com)\//;
function mtPruefen(t) {   // auch für Daten von Freunden
  const out = {};
  for (const [k] of MT_KAT) {
    const liste = Array.isArray(t?.[k]) ? t[k] : [];
    out[k] = liste.slice(0, 4).map(e => ({n: String(e?.n || "").trim().slice(0, 60), b: typeof e?.b === "string" && MT_BILD_OK.test(e.b) ? e.b.slice(0, 400) : ""})).filter(e => e.n);
  }
  return out;
}
const mtLaden = () => mtPruefen(lsGet("meineTop4", {}));
const mtSpeichern = t => { lsSet("meineTop4", mtPruefen(t)); mtBoxZeigen(); };
const mtHat = t => !!t && MT_KAT.some(([k]) => t[k]?.length);
// 2 × 2: Artists – Games / Filme – Anime
function mtHTML(t, klein = false) {
  return `<div class="mt-raster${klein ? " klein" : ""}">${MT_KAT.map(([k, name, s]) => `<section class="mt-kat mt-${k}"><h5>${s} ${name}</h5>
    <div class="mt-reihe">${[0, 1, 2, 3].map(i => { const e = t?.[k]?.[i];
      return e ? `<div class="mt-ding" title="${esc(e.n)}">${e.b ? `<img src="${esc(e.b)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : `<i>${esc(e.n.charAt(0).toUpperCase())}</i>`}<span>${esc(e.n)}</span></div>`
        : `<div class="mt-ding leer"><i></i><span></span></div>`; }).join("")}</div></section>`).join("")}</div>`;
}

// ----- Kasten auf der Startseite (über Babachus Top 4) -----
function mtBoxZeigen() {
  const box = document.getElementById("topEigen"); if (!box) return;
  const t = mtLaden();
  box.innerHTML = mtHat(t)
    ? `<div class="mt-kopf"><h2>Deine Top 4</h2><button type="button" class="mt-knopf" data-mt-bearbeiten>✎ Bearbeiten</button></div>${mtHTML(t, true)}`
    : `<h2>Deine Top 4</h2><p class="mt-leer">Welche Artists, Games, Filme und Anime sind deine Favoriten? Deine Freunde sehen sie in deinem Profil.</p>
       <button type="button" class="mt-knopf gross" data-mt-bearbeiten>Top 4 eintragen</button>`;
}
document.addEventListener("click", e => { if (!e.target.closest("[data-mt-bearbeiten]")) return; try { if (g.el.classList.contains("offen")) gZu(); } catch {} mtOeffnen(); });

// ----- Bearbeiten -----
const mt = {quellen: null, el: document.getElementById("topEigenFenster"), inhalt: document.getElementById("topEigenInhalt"), t: null, jikan: 0};
const mtNorm = s => String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
async function mtQuellenLaden() {
  if (mt.quellen) return mt.quellen;
  const holen = u => fetch(u + "?t=" + Date.now()).then(r => r.ok ? (u.endsWith(".xml") ? r.text() : r.json()) : null).catch(() => null);
  const [mal, gg, extra, kat, lb] = await Promise.all(["data/dle-mal.json", "data/dle-gg.json", "data/top-bilder.json", "data/songquiz-kategorien.json", "data/letterboxd.xml"].map(holen));
  const q = {artists: [], games: [], filme: [], anime: []};
  const dazu = (k, n, b) => { if (n && !q[k].some(x => mtNorm(x.n) === mtNorm(n))) q[k].push({n, b: b || ""}); };
  for (const a of mal || []) { dazu("anime", a.titel, a.bild); if (a.titel_en && a.titel_en !== a.titel) dazu("anime", a.titel_en, a.bild); }
  for (const a of gg || []) dazu("games", a.titel, a.bild);
  for (const [n, x] of Object.entries(extra?.artists || {})) dazu("artists", n, x.bild);
  for (const [n, x] of Object.entries(extra?.filme || {})) dazu("filme", n, x.bild);
  for (const k of kat?.kategorien || []) if (!/OST|Openings|hololive/i.test(k.name)) dazu("artists", k.name, k.bild || "");
  if (lb) try {
    const doc = new DOMParser().parseFromString(lb, "text/xml");
    for (const it of doc.querySelectorAll("item")) {
      const titel = (it.querySelector("title")?.textContent || "").replace(/, \d{4}( - .*)?$/, "").trim(), bild = (it.querySelector("description")?.textContent.match(/src="([^"]+)"/) || [])[1];
      dazu("filme", titel, bild);
    }
  } catch {}
  return mt.quellen = q;
}
async function mtOeffnen() {
  try { menuZu(); } catch {}
  mt.t = mtLaden();
  mt.el.classList.add("offen"); document.body.style.overflow = "hidden";
  mt.inhalt.innerHTML = '<p class="info" style="text-align:center">Lädt …</p>';
  await mtQuellenLaden();
  mtEditorZeigen();
}
function mtSchliessen() { mt.el.classList.remove("offen"); document.body.style.overflow = ""; }
mt.el.querySelector("[data-schliessen]").addEventListener("click", mtSchliessen);
document.addEventListener("keydown", e => { if (e.key === "Escape" && mt.el.classList.contains("offen") && !document.querySelector(".mt-vorschlaege:not([hidden])")) mtSchliessen(); });

function mtEditorZeigen() {
  const t = mt.t, fokus = document.activeElement?.closest?.(".mt-zeile"), fk = fokus && [fokus.dataset.k, fokus.dataset.i];
  mt.inhalt.innerHTML = `<p class="info-text" style="text-align:center;margin:0 0 12px">Tipp einen Namen ein – bei bekannten Titeln gibt's das Bild gleich dazu. Alles wird nur in deinem Browser gespeichert und deinen Freunden im Profil gezeigt.</p>
    <div class="mt-editor">${MT_KAT.map(([k, name, s]) => `<section class="mt-ed-kat"><h4>${s} Top 4 ${name}</h4>
      ${[0, 1, 2, 3].map(i => { const e = t[k][i];
        return `<div class="mt-zeile" data-k="${k}" data-i="${i}"><span class="mt-nr">${i + 1}</span><span class="mt-bild">${e?.b ? `<img src="${esc(e.b)}" alt="">` : `<i>${e ? esc(e.n.charAt(0).toUpperCase()) : ""}</i>`}</span>
          <span class="mt-eingabe"><input value="${esc(e?.n || "")}" maxlength="60" placeholder="${["Platz 1", "Platz 2", "Platz 3", "Platz 4"][i]}" aria-label="${name} Platz ${i + 1}" autocomplete="off"><div class="mt-vorschlaege" role="listbox" hidden></div></span>
          <button type="button" class="mt-weg" aria-label="Platz ${i + 1} leeren"${e ? "" : " hidden"}>✕</button></div>`; }).join("")}</section>`).join("")}</div>
    <div class="g-knoepfe" style="justify-content:center;margin-top:14px"><button type="button" id="mtFertig">Fertig</button></div>`;
  mt.inhalt.querySelectorAll(".mt-zeile").forEach(z => mtZeileBinden(z));
  document.getElementById("mtFertig").addEventListener("click", mtSchliessen);
  if (fk) { const z = mt.inhalt.querySelector(`.mt-zeile[data-k="${fk[0]}"][data-i="${fk[1]}"] input`); z?.focus({preventScroll: true}); }
}
function mtSetzen(k, i, e) {
  const liste = mt.t[k].slice(); liste[i] = e;
  mt.t[k] = liste.filter(Boolean).slice(0, 4);   // Lücken schließen
  mtSpeichern(mt.t); mt.t = mtLaden();
}
function mtZeileBinden(z) {
  const k = z.dataset.k, i = +z.dataset.i, inp = z.querySelector("input"), vor = z.querySelector(".mt-vorschlaege");
  let treffer = [], aktiv = -1, timer = 0;
  const zeigen = () => {
    vor.hidden = !treffer.length;
    vor.innerHTML = treffer.map((x, j) => `<button type="button" role="option" class="${j === aktiv ? "an" : ""}" data-j="${j}">${x.b ? `<img src="${esc(x.b)}" alt="" loading="lazy">` : "<i></i>"}<span>${esc(x.n)}</span></button>`).join("");
  };
  const waehlen = x => { mtSetzen(k, i, {n: x.n, b: x.b}); mtEditorZeigen(); };
  const suchen = () => {
    const q = mtNorm(inp.value); aktiv = -1;
    if (q.length < 1) { treffer = []; zeigen(); return; }
    const liste = mt.quellen[k];
    treffer = [...liste.filter(x => mtNorm(x.n).startsWith(q)), ...liste.filter(x => !mtNorm(x.n).startsWith(q) && mtNorm(x.n).includes(q))].slice(0, 7);
    zeigen();
    // Anime, die nicht in meiner Liste sind: bei MyAnimeList nachschauen (Jikan)
    if (k === "anime" && treffer.length < 4 && inp.value.trim().length >= 3) {
      clearTimeout(timer);
      const wort = inp.value.trim(), nr = ++mt.jikan;
      timer = setTimeout(() => fetch("https://api.jikan.moe/v4/anime?limit=5&sfw=true&q=" + encodeURIComponent(wort)).then(r => r.ok ? r.json() : null).then(d => {
        if (nr !== mt.jikan || document.activeElement !== inp) return;
        for (const a of d?.data || []) { const x = {n: a.title_english || a.title, b: a.images?.jpg?.image_url || ""}; if (!treffer.some(y => mtNorm(y.n) === mtNorm(x.n))) treffer.push(x); }
        treffer = treffer.slice(0, 7); zeigen();
      }).catch(() => {}), 450);
    }
  };
  inp.addEventListener("input", suchen);
  inp.addEventListener("focus", () => { if (inp.value) suchen(); });
  inp.addEventListener("keydown", e => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { if (!treffer.length) return; e.preventDefault(); aktiv = (aktiv + (e.key === "ArrowDown" ? 1 : -1) + treffer.length) % treffer.length; zeigen(); }
    else if (e.key === "Enter") { e.preventDefault(); if (aktiv >= 0) waehlen(treffer[aktiv]); else inp.blur(); }
    else if (e.key === "Escape" && !vor.hidden) { e.stopPropagation(); treffer = []; zeigen(); }
  });
  vor.addEventListener("mousedown", e => e.preventDefault());   // Fokus nicht verlieren
  vor.addEventListener("click", e => { const b = e.target.closest("[data-j]"); if (b) waehlen(treffer[+b.dataset.j]); });
  inp.addEventListener("blur", () => setTimeout(() => {
    if (!inp.isConnected) return;   // schon neu gezeichnet (Vorschlag gewählt)
    treffer = []; zeigen();
    const n = inp.value.trim(), alt = mt.t[k][i];
    if (!n) { if (alt) { mtSetzen(k, i, null); mtEditorZeigen(); } return; }
    if (alt?.n === n) return;
    const genau = mt.quellen[k].find(x => mtNorm(x.n) === mtNorm(n));   // genau getroffen -> Bild dazu
    mtSetzen(k, Math.min(i, mt.t[k].length), genau ? {n: genau.n, b: genau.b} : {n, b: ""}); mtEditorZeigen();
  }, 120));
  z.querySelector(".mt-weg").addEventListener("click", () => { mtSetzen(k, i, null); mtEditorZeigen(); });
}
mtBoxZeigen();
