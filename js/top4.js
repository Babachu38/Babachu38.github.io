// Eigene Top 4 der Besucher (Artists, Games, Filme, Anime) – gespeichert im Browser, sichtbar im eigenen Profil und für Freunde
const MT_KAT = [["artists", "Artists", "🎤"], ["games", "Games", "🎮"], ["filme", "Filme", "🎬"], ["anime", "Anime", "📺"]];
const MT_BILD_OK = /^https:\/\/(cdn\.myanimelist\.net|d2d2z3qzqjizpf\.cloudfront\.net|i\.scdn\.co|a\.ltrbxd\.com|is\d+-ssl\.mzstatic\.com|upload\.wikimedia\.org)\//;
// Online-Suche für alles, was nicht in meinen Listen ist: Anime über MyAnimeList (Jikan), der Rest über Wikipedia
const MT_WIKI_HINWEIS = {artists: "", games: " video game", filme: " film"};
const MT_WIKI_ZUSATZ = / \((\d{4} )?(film|video game|game|band|musician|singer|rapper|singer-songwriter|group|duo|[a-z]+ band|[a-z]+ musician|[a-z]+ singer|[a-z]+ rapper|soundtrack|series|franchise)\)$/i;
async function mtOnlineSuchen(k, wort) {
  if (k === "anime") {
    const d = await fetch("https://api.jikan.moe/v4/anime?limit=6&sfw=true&q=" + encodeURIComponent(wort)).then(r => r.ok ? r.json() : null);
    return (d?.data || []).map(a => ({n: a.title_english || a.title, b: a.images?.jpg?.image_url || "", info: [a.type, a.year].filter(Boolean).join(" · ")}));
  }
  const url = "https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=6&gsrnamespace=0&prop=pageimages|description&piprop=thumbnail&pithumbsize=300&pilicense=any&gsrsearch="
    + encodeURIComponent(wort + MT_WIKI_HINWEIS[k]);
  const d = await fetch(url).then(r => r.ok ? r.json() : null);
  return Object.values(d?.query?.pages || {}).sort((a, b) => a.index - b.index)
    .filter(p => !/disambiguation|Begriffsklärung|list of/i.test((p.description || "") + p.title))
    .map(p => ({n: p.title.replace(MT_WIKI_ZUSATZ, ""), b: p.thumbnail?.source || "", info: p.description || ""}));
}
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

// ----- Kasten auf der Startseite (über Babachus Top 4, gleich groß) -----
function mtBoxZeigen() {
  const box = document.getElementById("topEigen"); if (!box) return;
  const t = mtLaden(), hat = mtHat(t);
  document.querySelector("#topEigenKlapp summary [data-mt-bearbeiten]")?.toggleAttribute("hidden", !hat);
  box.innerHTML = hat
    ? `<div class="top-seite-eigen">${MT_KAT.map(([k, name]) => `<section><h2>Top 4 ${name}</h2><div class="top-reihe${k === "artists" ? " rund" : ""}">${[0, 1, 2, 3].map(i => { const e = t[k][i];
        return e ? `<div title="${esc(e.n)}">${e.b ? `<img src="${esc(e.b)}" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('i'),{className:'leer'}))">` : `<i class="leer mt-buchstabe">${esc(e.n.charAt(0).toUpperCase())}</i>`}<span>${esc(e.n)}</span></div>`
          : `<div class="mt-frei"><i class="leer"></i><span></span></div>`; }).join("")}</div></section>`).join("")}</div>`
    : `<p class="mt-leer">Welche Artists, Games, Filme und Anime sind deine Favoriten? Deine Freunde sehen sie in deinem Profil.</p>
       <button type="button" class="mt-knopf gross" data-mt-bearbeiten>Top 4 eintragen</button>`;
}
document.addEventListener("click", e => {
  if (!e.target.closest("[data-mt-bearbeiten]")) return;
  e.preventDefault();   // im Klapp-Titel: nicht zuklappen
  try { if (g.el.classList.contains("offen")) gZu(); } catch {}
  mtOeffnen();
});
// Auf- und Zuklappen merken
for (const id of ["topEigenKlapp", "topBabachuKlapp"]) {
  const d = document.getElementById(id); if (!d) continue;
  if (lsGet("zu-" + id, false)) d.open = false;
  d.addEventListener("toggle", () => lsSet("zu-" + id, !d.open));
}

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
  mt.inhalt.innerHTML = `<p class="info-text" style="text-align:center;margin:0 0 12px">Tipp einen Namen ein und wähl einen Vorschlag – die Seite sucht auch online (MyAnimeList und Wikipedia), damit fast alles ein Bild bekommt. Nichts Passendes dabei? Dann „… eintragen“ wählen. Alles wird nur in deinem Browser gespeichert und deinen Freunden im Profil gezeigt.</p>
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
  let treffer = [], aktiv = -1, timer = 0, laedt = false;
  // Eigener Text als letzter Vorschlag – so kann man auch alles eintragen, was nirgends gefunden wird
  const mitFrei = liste => { const n = inp.value.trim(); return n && !liste.some(x => mtNorm(x.n) === mtNorm(n)) ? [...liste, {n, b: "", frei: true}] : liste; };
  const zeigen = () => {
    vor.hidden = !treffer.length && !laedt;
    vor.innerHTML = treffer.map((x, j) => `<button type="button" role="option" class="${j === aktiv ? "an" : ""}${x.frei ? " frei" : ""}" data-j="${j}">${x.frei ? "<i>＋</i>" : x.b ? `<img src="${esc(x.b)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : "<i></i>"}<span>${x.frei ? `„${esc(x.n)}“ eintragen` : esc(x.n)}${x.info ? `<small>${esc(x.info)}</small>` : ""}</span></button>`).join("")
      + (laedt ? '<p class="mt-laedt">Suche online …</p>' : "");
  };
  const waehlen = x => { mtSetzen(k, Math.min(i, mt.t[k].length), {n: x.n, b: x.b}); mtEditorZeigen(); };
  const suchen = () => {
    const q = mtNorm(inp.value); aktiv = -1;
    if (q.length < 1) { treffer = []; zeigen(); return; }
    const liste = mt.quellen[k];
    const lokal = [...liste.filter(x => mtNorm(x.n).startsWith(q)), ...liste.filter(x => !mtNorm(x.n).startsWith(q) && mtNorm(x.n).includes(q))].slice(0, 5);
    treffer = mitFrei(lokal);
    clearTimeout(timer);
    const wort = inp.value.trim(), nr = ++mt.jikan;
    laedt = wort.length >= 2;
    zeigen();
    if (!laedt) return;
    // Alles, was nicht in meinen Listen ist: online suchen
    timer = setTimeout(() => mtOnlineSuchen(k, wort).then(online => {
      if (nr !== mt.jikan || document.activeElement !== inp) return;
      laedt = false;
      const neu = [...lokal]; for (const x of online) if (x.n && !neu.some(y => mtNorm(y.n) === mtNorm(x.n))) neu.push(x);
      treffer = mitFrei(neu.slice(0, 9)); zeigen();
    }).catch(() => { if (nr === mt.jikan) { laedt = false; zeigen(); } }), 400);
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
