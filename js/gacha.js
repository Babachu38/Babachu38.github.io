// Babachu-Gacha
// ===== Babachu-Gacha =====
const SELTENHEIT = [   // [Schlüssel, Name, Farbe, Ziehchance %, Staub für Doppelte]
  ["mythisch", "Mythisch", "#ff4fd8", 0.5, 120],
  ["legendaer", "Legendär", "#ffe27a", 1, 50], ["episch", "Episch", "#ffab2e", 5, 25], ["selten", "Selten", "#b05cff", 16, 12],
  ["ungewoehnlich", "Ungewöhnlich", "#4aa3ff", 31.5, 6], ["gewoehnlich", "Gewöhnlich", "#9aa3ad", 36, 3], ["muell", "Müll-Rare", "#7a6a3a", 10, 8]
];
const R = Object.fromEntries(SELTENHEIT.map(([k, n, c, p, s], i) => [k, {n, c, p, s, i}]));
const PACK_KARTEN = 5, PACK_PREIS = 100;
const seltenheit = z => z >= 10 ? "legendaer" : z >= 9 ? "episch" : z >= 8 ? "selten" : z >= 6 ? "ungewoehnlich" : z >= 4 ? "gewoehnlich" : "muell";
const g = { el: document.getElementById("gacha"), inhalt: document.getElementById("gInhalt"), leiste: document.getElementById("gLeiste"),
  karten: null, nachId: {}, nachHash: {}, tab: "pack", zug: null };
const gStand = () => ({karten: {}, staub: 0, letzterPack: "", eingeloest: [], shiny: {}, sets: {}, vitrine: [], ...lsGet("gacha", {})});
const SHINY_CHANCE = 0.01;   // 1 %
const normal = (s, id) => (s.karten[id] || 0) - (s.shiny[id] || 0) - (s.halde?.team?.includes(id) ? 1 : 0);   // Exemplare ohne Shiny (und ohne die auf der Müllhalde)
const gSpeichern = s => { gErstMerken(s); lsSet("gacha", s); };
// Wann kam eine Karte zum ersten Mal in die Sammlung? s.erst = {Kurz-Hash der Karte: Minuten seit 1970}, 0 = schon da, bevor das gespeichert wurde.
// Läuft bei jedem Speichern, darum zählen Packs, Tausch, Geschenke und alles andere automatisch mit.
const G_ERST_AB = "28.12.2026", gErstKey = id => hash(id).toString(36);
function gErstMerken(s) {
  const jetzt = Math.floor(Date.now() / 6e4), vorher = s.erst ? null : lsGet("gacha", {}).karten || {}, e = s.erst ||= {};
  for (const id of Object.keys(s.karten || {})) if (s.karten[id] > 0) { const k = gErstKey(id); if (!(k in e)) e[k] = vorher?.[id] ? 0 : jetzt; }
}
const gErst = (s, id) => { const m = s.erst?.[gErstKey(id)]; return s.karten[id] > 0 ? m || 0 : null; };   // null = nicht in der Sammlung
const gErstText = (m, lang) => m ? new Date(m * 6e4).toLocaleString("de-DE", lang ? {day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit"} : {day: "2-digit", month: "2-digit", year: "numeric"}) : `vor dem ${G_ERST_AB}`;


// ===== Anime-Franchises: Staffeln, Filme, OVAs zu einer Karte zusammenfassen =====
function franchiseName(titel) {
  let t = String(titel).trim(), vorher;
  t = t.replace(/\s+(?:the\s+)?(?:Movie|Gekijouban)\b.*$/i, "").trim() || t;
  const ENDE = /\s*(?:[-–:]\s*)?(?:\d+(?:st|nd|rd|th)\s+Season|Season\s*\d+|S\d+|(?:\d+(?:st|nd|rd|th)\s+)?Part\s*(?:\d+|[IVX]+)|\d+(?:st|nd|rd|th)\s+Part|(?:The\s+)?Final\s+Season.*|Specials?|OVA|ONA|Recap|Picture Drama|\b(?:II|III|IV|V|VI|2|3|4|5|6)|∬|'+|\(TV\)|\(\d{4}\))\s*$/i;
  do { vorher = t; t = t.replace(ENDE, "").trim(); } while (t !== vorher && t.length > 2);
  const doppel = t.match(/^(.{3,}?):\s/);          // "Bleach: Sennen Kessen-hen" -> "Bleach"
  if (doppel) { t = doppel[1].trim(); do { vorher = t; t = t.replace(ENDE, "").trim(); } while (t !== vorher && t.length > 2); }
  return t || String(titel);
}
const fSchluessel = n => String(n).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
function franchisesBilden(anime, regeln) {
  if (regeln.aktiv === false) return {karten: anime, alias: {}};
  const fest = {}, einzeln = new Set((regeln.einzeln || []).map(fSchluessel));
  for (const [name, titel] of Object.entries(regeln.zusammen || {})) for (const t of titel) fest[fSchluessel(t)] = name;
  const gruppen = new Map();
  for (const a of anime) {
    const ts = fSchluessel(a.titel);
    const name = fest[ts] || (einzeln.has(ts) ? a.titel : franchiseName(a.titel));
    const key = einzeln.has(ts) ? "einzeln:" + a.url : fSchluessel(name);
    if (!gruppen.has(key)) gruppen.set(key, {name, teile: []});
    gruppen.get(key).teile.push(a);
  }
  const karten = [], alias = {};
  for (const {name, teile} of gruppen.values()) {
    if (teile.length === 1) { karten.push(teile[0]); continue; }
    // Basis = Eintrag mit dem kürzesten Titel (meist die 1. Staffel) -> ihre ID bleibt erhalten
    const basis = [...teile].sort((a, b) => a.titel.length - b.titel.length)[0];
    const beste = Math.max(...teile.map(t => t.wert));   // Seltenheit nach der besten Wertung im Franchise
    const k = {...basis, titel: name, wert: beste, note: beste,
      staffeln: [...teile].sort((a, b) => a.titel.localeCompare(b.titel)).map(t => ({titel: t.titel, wert: t.wert, url: t.url}))};
    karten.push(k);
    for (const t of teile) if (t !== basis) alias["MAL:" + t.url] = "MAL:" + basis.url;
  }
  return {karten, alias};
}

// verzeiht Tippfehler wie "gewoehnlch" oder "Legendär"
function seltenheitLesen(s) {
  const t = String(s || "").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/[^a-z]/g, "");
  if (R[t]) return t;
  const treffer = Object.keys(R).find(k => k.startsWith(t.slice(0, 4)) && t.length >= 4);
  if (!treffer) console.warn("Unbekannte Seltenheit in karten.json:", s);
  return treffer || "selten";
}
const SET_MAX_LOHN = 500;
const setFertig = (s, set) => set.karten.every(k => s.karten[k.id]);
// Spielreihen für automatische Sets
// Feste Zuordnung für Reihen, deren Titel sich nicht automatisch erkennen lassen
const SERIEN_REGELN = [
  [/mario party/i, "Mario Party"], [/^(new )?super mario\b|^bowser'?s fury/i, "Super Mario"], [/^mario kart/i, "Mario Kart"],
  [/kirby/i, "Kirby"], [/^doom\b/i, "Doom"], [/^final fantasy/i, "Final Fantasy"], [/naruto/i, "Naruto: Ultimate Ninja Storm"],
  [/spongebob/i, "SpongeBob"], [/^littlebigplanet/i, "LittleBigPlanet"], [/^ratchet\b/i, "Ratchet & Clank"], [/tetris/i, "Tetris"],
  [/devil may cry|^dmc\b/i, "Devil May Cry"], [/no more heroes/i, "No More Heroes"], [/\bpersona\b/i, "Persona"], [/^lego\b/i, "LEGO"],
  [/freddy|five nights|ultimate custom night/i, "Five Nights at Freddy's"], [/touhou|gensokyo/i, "Touhou"], [/legend of zelda/i, "The Legend of Zelda"],
  [/^pok[eé]mon/i, "Pokémon"], [/^phoenix wright|ace attorney/i, "Ace Attorney"], [/^half-life/i, "Half-Life"], [/^resident evil/i, "Resident Evil"],
  [/^yakuza|like a dragon/i, "Yakuza"], [/^call of duty/i, "Call of Duty"], [/^counter-strike/i, "Counter-Strike"], [/^skylanders/i, "Skylanders"],
  [/^minecraft/i, "Minecraft"], [/^disney infinity/i, "Disney Infinity"], [/^mega ?man/i, "Mega Man"], [/^deltarune/i, "Deltarune"],
  [/^hollow knight/i, "Hollow Knight"], [/^castlevania/i, "Castlevania"], [/^uncharted/i, "Uncharted"], [/^danganronpa/i, "Danganronpa"],
  [/^splatoon/i, "Splatoon"], [/^portal\b/i, "Portal"], [/^bioshock/i, "BioShock"], [/^nintendo labo/i, "Nintendo Labo"], [/^fire emblem/i, "Fire Emblem"]
];
// Filmreihen für automatische Sets. Ein Film kann in mehreren Reihen sein (Spider-Man und Marvel)
const FILM_REIHEN = [
  [/^star wars/i, "Star Wars"], [/^harry potter|^fantastic beasts/i, "Harry Potter"], [/^twilight|^the twilight saga/i, "Twilight"], [/^saw\b/i, "Saw"],
  [/^spider-man/i, "Spider-Man"], [/^spider-man: (?:homecoming|far from home|no way home|brand new day)|^the avengers$|^avengers|^iron man|^thor\b|^captain america|^the incredible hulk$|^guardians of the galaxy|^deadpool & wolverine|^the fantastic 4: first steps|^black panther|^doctor strange|^ant-man|^captain marvel|^eternals|^shang-chi|^black widow|^the marvels|^thunderbolts/i, "Marvel Cinematic Universe"],
  [/gundam/i, "Gundam"], [/^mobile suit gundam: the origin/i, "Gundam: The Origin"], [/^code geass/i, "Code Geass"], [/naruto/i, "Naruto"], [/^my hero academia/i, "My Hero Academia"],
  [/^rascal does not dream/i, "Rascal Does Not Dream"], [/^sword art online/i, "Sword Art Online"], [/^given\b/i, "Given"], [/^demon slayer/i, "Demon Slayer"], [/^attack on titan/i, "Attack on Titan"],
  [/^psycho-pass/i, "Psycho-Pass"], [/^hunter x hunter/i, "Hunter x Hunter"], [/^fairy tail/i, "Fairy Tail"], [/^persona ?3/i, "Persona 3"], [/^date a live/i, "Date A Live"], [/^black lagoon/i, "Black Lagoon"],
  [/^fighting spirit/i, "Hajime no Ippo"], [/^one piece/i, "One Piece"], [/^black mirror/i, "Black Mirror"], [/^inside out/i, "Alles steht Kopf"], [/^frozen/i, "Die Eiskönigin"], [/^cars\b/i, "Cars"],
  [/^avatar\b/i, "Avatar"], [/texas chain ?saw/i, "Texas Chainsaw"], [/spongebob/i, "SpongeBob"], [/^to (?:me, the one who|every you i)/i, "To Me & To Every You"], [/^chainsaw man/i, "Chainsaw Man"],
  [/^jujutsu kaisen/i, "Jujutsu Kaisen"], [/^resident evil/i, "Resident Evil"], [/^despicable me|^minions/i, "Minions"], [/^the super mario/i, "Super Mario"], [/^five nights at freddy/i, "Five Nights at Freddy's"]
];
// Unbekannte Reihen: gleicher Titel vor dem Doppelpunkt oder vor der Nummer („Toy Story“, „Toy Story 4“, „John Wick: Chapter 2“)
function filmReihen(titel) {
  const fest = FILM_REIHEN.filter(([re]) => re.test(titel)).map(([, n]) => n); if (fest.length) return fest;
  return [String(titel).replace(/^(.{3,}?):\s.*$/, "$1").replace(/\s+(?:part|chapter|vol\.?|volume)?\s*(?:\d{1,2}|[IVX]+)$/i, "").trim()];
}
function spielSerie(titel) {
  const roh = String(titel).replace(/[™®©]/g, "");
  for (const [re, name] of SERIEN_REGELN) if (re.test(roh)) return name;
  let t = roh.replace(/\s+/g, " ").trim();
  t = t.replace(/^(The Legend of Zelda|Final Fantasy|Pokémon|Kirby|Mega Man|Mario Kart|Mario Party|Resident Evil|Devil May Cry|Ratchet & Clank|Yakuza|Persona|Danganronpa|Fire Emblem|Castlevania|Professor Layton|Phoenix Wright|Shin Megami Tensei|Uncharted|Hollow Knight|Portal|DOOM|Monument Valley|Splatoon|Super Mario|Dragon Quest|Counter-Strike|Deltarune|No More Heroes|Sonic|Alan Wake|Monster Hunter|Dark Souls|Silent Hill|Halo|Metal Gear|Kingdom Hearts|Tomb Raider|Assassin's Creed|Hatsune Miku|BlazBlue|Touhou)\b.*$/i, "$1");
  t = t.replace(/^(.{3,}?)\s*(?::|\s-\s|\s–\s).*$/, "$1");
  t = t.replace(/^(\w+)'s\s.*$/, "$1");
  let vorher;
  do { vorher = t; t = t.replace(/\s+(?:\d+|[IVX]+|0|Kiwami|Remastered|Remake|HD|Reload|Royal|Golden|Portable|Arena|Ultimax|Special Edition|Definitive Edition|Deluxe|Anniversary|REROLL|Future|Wonder|Maker|World|Odyssey)$/i, "").trim(); } while (t !== vorher);
  return t;
}

// Karte über ihren Titel finden. Filme heißen oft wie der Anime oder das Spiel dazu, darum kommen sie zuletzt dran
const gNachTitel = x => { const t = String(x).toLowerCase(), l = g.karten.filter(k => k.titel.toLowerCase() === t); return l.find(k => k.quelle !== "LB") || l[0]; };
function gLaden() {
  if (!g.ladeVersprechen) g.ladeVersprechen = gLadenIntern().catch(e => { g.ladeVersprechen = null; throw e; });
  return g.ladeVersprechen;
}
async function gLadenIntern() {
  if (g.karten) return;
  const hol = async (datei, quelle, faktor) => {
    try { const r = await fetch(datei + "?t=" + Date.now()); if (!r.ok) return [];
      return (await r.json()).filter(x => x.titel && (x.wert || quelle === "LB")).map(x => ({ ...x, quelle, note: x.wert * faktor })); }
    catch { return []; }
  };
  let regeln = {};
  try { const r = await fetch("gacha/franchise.json?t=" + Date.now()); if (r.ok) regeln = await r.json(); } catch {}
  const {karten: anime, alias} = franchisesBilden(await hol("data/hl-mal.json", "MAL", 1), regeln);
  g.alias = alias;
  // Filme von Letterboxd: jeder Film ist eine eigene Karte (nicht zu Reihen zusammengefasst)
  const alle = [...anime, ...await hol("data/hl-ggapp.json", "GG", 2), ...await hol("data/letterboxd-filme.json", "LB", 2)];
  alle.forEach(k => { k.r = k.wert ? seltenheit(k.note) : "gewoehnlich"; k.id = k.quelle + ":" + k.url; });
  // Eigene Karten aus gacha/karten.json
  try {
    const r = await fetch("gacha/karten.json?t=" + Date.now());
    if (r.ok) {
      const j = await r.json();
      g.setName = j.set || "Babachu Originals";
      const schonDa = new Set();
      for (const o of j.karten || []) {
        if (!o.id || !o.titel || schonDa.has(o.id)) continue;   // doppelte Einträge nur einmal nehmen
        schonDa.add(o.id);
        alle.push({ quelle: "ORIG", id: "ORIG:" + o.id, titel: String(o.titel), bild: o.bild || "", text: o.text || "",
          r: seltenheitLesen(o.seltenheit) });
      }
    }
  } catch {}
  // Anpassungen aus dem Karten-Builder (gacha/anpassungen.json): Seltenheit, Duell- und Schachwerte pro Karte
  g.anpassung = {};
  try { const r = await fetch("gacha/anpassungen.json?t=" + Date.now()); if (r.ok) { const j = await r.json(); if (j && typeof j.karten === "object") g.anpassung = j.karten; g.vorlagen = j.vorlagen || {}; } } catch {}
  for (const k of alle) { k.rOrig = k.r; const s = g.anpassung[k.id]?.seltenheit; if (s && R[s]) k.r = s; }
  alle.sort((a, b) => R[a.r].i - R[b.r].i || a.titel.localeCompare(b.titel));
  alle.forEach((k, i) => { k.nr = i + 1; g.nachId[k.id] = k; g.nachHash[hash(k.id).toString(36)] = k; });
  // Alte Staffel-Karten zeigen auf die Franchise-Karte (auch für alte Tauschcodes)
  for (const [alt, neu] of Object.entries(g.alias)) if (g.nachId[neu]) { g.nachId[alt] = g.nachId[neu]; g.nachHash[hash(alt).toString(36)] = g.nachId[neu]; }
  g.karten = alle;
  // Gesammelte Staffel-Karten einmalig in die Franchise-Karte übertragen
  const st = gStand();
  if (gKennungenAngleichen(st)) gSpeichern(st);
  // ---- Sets: eigene aus gacha/sets.json + automatische Spielreihen ----
  g.sets = [];
  try {
    const r = await fetch("gacha/sets.json?t=" + Date.now());
    if (r.ok) for (const s of (await r.json()).sets || []) {
      const karten = (s.karten || []).map(x => g.nachId["ORIG:" + x] || g.nachId[x] ||
        gNachTitel(x)).filter(Boolean);
      if (s.name && karten.length >= 2) g.sets.push({name: s.name, text: s.text || "", karten: [...new Set(karten)], belohnung: +s.belohnung || 0, eigen: true});
    }
  } catch {}
  const reihen = new Map();
  for (const k of g.karten.filter(k => k.quelle === "GG")) {
    const n = spielSerie(k.titel), key = n.toLowerCase();
    if (!reihen.has(key)) reihen.set(key, {name: n, karten: []});
    reihen.get(key).karten.push(k);
  }
  for (const s of reihen.values()) if (s.karten.length >= 3) g.sets.push({...s, text: "Spielreihe", belohnung: 0});
  // Filmreihen: ab 2 Filmen ein Set, neue Teile kommen von selbst dazu
  const filmSets = new Map();
  for (const k of g.karten.filter(k => k.quelle === "LB")) for (const n of filmReihen(k.titel)) { const key = n.toLowerCase(); if (!filmSets.has(key)) filmSets.set(key, {name: n, karten: []}); filmSets.get(key).karten.push(k); }
  for (const s of filmSets.values()) if (s.karten.length >= 2) g.sets.push({...s, name: s.name + " (Filme)", karten: s.karten.sort((a, b) => (a.jahr || 0) - (b.jahr || 0)), text: "Filmreihe", film: true, belohnung: 0});
  // Automatische Sets, die von selbst mitwachsen (neue Karten kommen dazu)
  const mal = await fetch("data/dle-mal.json?t=" + Math.floor(Date.now() / 3.6e6)).then(r => r.ok ? r.json() : []).catch(() => []);
  const shounen = new Set(mal.filter(a => (a.genres || []).includes("Shounen")).map(a => String(a.id)));
  const malNr = k => (k.id.match(/myanimelist\.net\/anime\/(\d+)/) || [])[1];
  const auto = [
    {name: "Alle Mythischen", text: "Jede mythische Karte – neue kommen automatisch dazu", karten: g.karten.filter(k => k.r === "mythisch"), belohnung: 2500},
    {name: "Alle Legendären", text: "Jede legendäre Karte – neue kommen automatisch dazu", karten: g.karten.filter(k => k.r === "legendaer"), belohnung: 2000},
    {name: "Shōnen", text: "Alle Shōnen-Anime", karten: g.karten.filter(k => k.quelle === "MAL" && shounen.has(malNr(k))), belohnung: 0}
  ];
  for (const s of auto) if (s.karten.length >= 2) g.sets.push({...s, eigen: true, auto: true});
  const gesehen = new Set();
  g.sets = g.sets.filter(x => { const k = x.name.toLowerCase(); if (gesehen.has(k)) return false; gesehen.add(k); return true; });
  g.sets.forEach(s => { if (!s.belohnung) s.belohnung = Math.max(100, s.karten.length * 25); s.belohnung = Math.min(SET_MAX_LOHN, s.belohnung); });
}

function karteHTML(k, {anzahl = 0, fehlt = false, shiny = false} = {}) {
  const wert = k.quelle === "ORIG" ? "Original" : k.staffeln ? "bis " + k.wert + "/10" : k.quelle === "MAL" ? k.wert + "/10" : !k.wert ? "ohne Wertung" : "★".repeat(Math.floor(k.wert)) + (k.wert % 1 ? "½" : "");
  return `<div class="gk r-${k.r}${k.quelle === "ORIG" ? " orig" : ""}${fehlt ? " fehlt" : ""}${shiny && !fehlt ? " shiny" : ""}" data-id="${esc(k.id)}" title="${esc(fehlt ? "Noch nicht gesammelt" : k.titel)}">
    ${shiny && !fehlt ? '<span class="gk-shiny">✦ SHINY</span><i class="funken" aria-hidden="true"></i>' : ""}
    ${k.bild && !fehlt ? `<img src="${esc(k.bild)}" alt="" loading="lazy">` : `<div class="gk-ohne">${fehlt ? "?" : esc(k.titel)}</div>`}
    <span class="gk-q">${k.quelle === "ORIG" ? "★ ORIGINAL" : k.quelle === "MAL" ? (k.staffeln ? "ANIME · " + k.staffeln.length + " Teile" : "ANIME") : k.quelle === "LB" ? "FILM" + (k.jahr ? " · " + k.jahr : "") : "GAME"}</span>${anzahl > 1 ? `<span class="gk-anz">×${anzahl}</span>` : ""}
    <b>${esc(k.titel)}</b>
    <div class="gk-fuss"><span class="gk-r">${R[k.r].n}</span><span>${fehlt ? "" : esc(wert)}</span></div>
    <div class="gk-fuss" style="margin-top:0;color:#889"><span>#${String(k.nr).padStart(3, "0")}</span><span>/${g.karten.length}</span></div>
  </div>`;
}

function gLeisteZeigen() {
  const s = gStand();
  if (typeof haldePunktZeigen === "function") haldePunktZeigen();
  const gesammelt = Object.keys(s.karten).filter(id => g.nachId[id]).length;
  const shinys = Object.values(s.shiny).filter(n => n > 0).length;
  const sets = (g.sets || []).filter(x => setFertig(s, x)).length;
  g.leiste.innerHTML = `<span>Gesammelt <b>${gesammelt}/${g.karten.length}</b> (${g.karten.length ? Math.floor(gesammelt / g.karten.length * 100) : 0} %)</span><span>Sternenstaub <b>${s.staub}</b> ✨</span>${shinys ? `<span>Shiny <b>${shinys}</b> ✦</span>` : ""}${g.sets?.length ? `<span>Sets <b>${sets}/${g.sets.length}</b></span>` : ""}${s.bonusPacks ? `<span>Geschenkte Packs <b>${s.bonusPacks}</b> 🎁</span>` : ""}`;
}

function ziehen(mindestens) {
  // Gewürfelt wird immer mit der vollen Tabelle; liegt das Ergebnis unter der Mindest-Seltenheit, gibt es genau die Mindest-Seltenheit
  // (so bleiben die Chancen auf Episch/Legendär/Mythisch auch auf dem garantierten Platz gleich)
  let wurf = Math.random() * SELTENHEIT.reduce((a, r) => a + r[3], 0), r = SELTENHEIT[SELTENHEIT.length - 1][0];
  for (const [k, , , p] of SELTENHEIT) { if ((wurf -= p) < 0) { r = k; break; } }
  if (mindestens && R[r].i > R[mindestens].i) r = mindestens;
  // gibt es in dieser Seltenheit keine Karten, nimm die nächstgelegene
  const reihen = [...SELTENHEIT].sort((a, b) => Math.abs(R[a[0]].i - R[r].i) - Math.abs(R[b[0]].i - R[r].i));
  for (const [k] of reihen) {
    if (mindestens && R[k].i > R[mindestens].i) continue;
    const pool = g.karten.filter(c => c.r === k);
    if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
  }
  return g.karten[Math.floor(Math.random() * g.karten.length)];
}

// Gratis-Pack zu festen Uhrzeiten: alle 2 Stunden (0, 2, 4 … 22 Uhr, deutsche Zeit)
const GRATIS_STUNDEN = 2;
function berlinJetzt() {
  const t = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"}).formatToParts(new Date()).map(p => [p.type, p.value]));
  return {tag: `${t.year}-${t.month}-${t.day}`, h: +t.hour, m: +t.minute, s: +t.second};
}
const gratisFenster = () => { const b = berlinJetzt(); return `${b.tag}#${Math.floor(b.h / GRATIS_STUNDEN)}`; };
const gratisDa = s => s.gratisFenster !== gratisFenster();
const bisNaechstesFenster = () => { const b = berlinJetzt(); return (GRATIS_STUNDEN - b.h % GRATIS_STUNDEN) * 3600 - b.m * 60 - b.s; };   // Sekunden
function gPackZeigen() {
  const s = gStand();
  const gratis = gratisDa(s), bonus = s.bonusPacks || 0;
  if (g.zug) return gZugZeigen();
  const sek = bisNaechstesFenster(), bis = Math.max(1, Math.ceil(sek / 60));
  const naechste = (berlinJetzt().h - berlinJetzt().h % GRATIS_STUNDEN + GRATIS_STUNDEN) % 24;
  clearTimeout(g.gratisTimer);
  if (!gratis) g.gratisTimer = setTimeout(() => { if (g.tab === "pack" && g.el.classList.contains("offen")) gPackZeigen(); }, Math.min(sek * 1000 + 500, 60000));
  g.inhalt.innerHTML = `<div class="g-pack-bereich">
    ${gratis || bonus > 0 || s.staub >= PACK_PREIS ? `<button class="g-pack stil-${esc(s.packStil || "standard")}" id="gPack" aria-label="Booster-Pack öffnen"><span>BABACHU<small>BOOSTER · ${PACK_KARTEN} KARTEN</small></span></button>` : ""}
    <p class="g-ergebnis">${gratis ? "Dein Gratis-Pack wartet! Klick drauf. (Neue gibt es um 0, 2, 4 … 22 Uhr.)" : bonus > 0 ? `Du hast ${bonus} geschenkte${bonus === 1 ? "s Pack" : " Packs"} – klick drauf!` : s.staub >= PACK_PREIS
      ? `Gratis-Pack schon geöffnet – aber du hast genug Sternenstaub für ein Extra-Pack (${PACK_PREIS} ✨).`
      : `Das nächste Gratis-Pack gibt es um ${naechste} Uhr (in ${Math.floor(bis / 60)} Std. ${bis % 60} Min.). Extra-Packs kosten ${PACK_PREIS} ✨ Sternenstaub – den gibt es für doppelte Karten oder wenn du Karten an die Katze verfütterst.`}</p>
    ${pityHTML(s)}
    <div class="g-tabelle">${SELTENHEIT.map(([k, n, c, p]) => `<span style="--c:${c}">${n} ${String(p).replace(".", ",")} %</span>`).join("")}</div>
    <p class="g-ergebnis" style="font-size:13px">Mythische Karten gibt es nur im Set „${esc(g.setName || "Babachu Originals")}“. Sonst gilt: Seltenheit = meine Bewertung, 10/10 bzw. 5★ ist legendär, ab 9 episch, ab 8 selten, ab 6 ungewöhnlich, ab 4 gewöhnlich, darunter Müll-Rare. Die 5. Karte ist immer mindestens selten.</p>
  </div>`;
  document.getElementById("gPack")?.addEventListener("click", e => {
    const st = gStand();
    if (gratisDa(st)) st.gratisFenster = gratisFenster();
    else if ((st.bonusPacks || 0) > 0) st.bonusPacks--;
    else { if (st.staub < PACK_PREIS) return; st.staub -= PACK_PREIS; }
    const zug = Array.from({length: PACK_KARTEN}, (_, i) => ziehen(i === PACK_KARTEN - 1 ? "selten" : null));
    const getauscht = frischAnwenden(st, zug), garantie = pityAnwenden(st, zug);
    let staubNeu = 0;
    const shiny = zug.map(() => Math.random() < shinyChance(st));
    zug.forEach((k, i) => {
      if (st.karten[k.id] && !shiny[i]) staubNeu += R[k.r].s;
      st.karten[k.id] = (st.karten[k.id] || 0) + 1;
      if (shiny[i]) st.shiny[k.id] = (st.shiny[k.id] || 0) + 1;
    });
    st.staub += staubNeu; gSpeichern(st);
    if (typeof aufgabeMelden === "function") setTimeout(() => aufgabeMelden("pack", 1, {nacht: new Date().getHours() < 4}), 0);
    g.zug = {karten: zug, shiny, offen: [], staub: staubNeu, getauscht, garantie, neu: zug.map(k => st.karten[k.id] === 1 && zug.filter(z => z.id === k.id).length === 1)};
    const pack = e.currentTarget; pack.disabled = true; pack.classList.add("wackeln");
    const mythisch = zug.find(k => k.r === "mythisch");
    const weiter = () => { pack.classList.remove("wackeln"); pack.classList.add("reissen"); setTimeout(() => mythisch ? gMythischZeigen(mythisch, gZugZeigen) : gZugZeigen(), 430); };
    matchMedia("(prefers-reduced-motion: reduce)").matches ? gZugZeigen() : setTimeout(weiter, 1000);
  });
}

// Vollbild-Animation bei einer mythischen Karte: die Karte wird nur angeteased (Silhouette), aufgedeckt wird danach
function gMythischZeigen(k, fertig) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { fertig(); return; }
  const el = document.createElement("div");
  el.className = "myth-anim"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Eine mythische Karte!");
  el.innerHTML = `<div class="myth-strahlen"></div><div class="myth-ring"></div>
    <div class="myth-funken">${Array.from({length: 26}, (_, i) => `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * 1.6).toFixed(2)}s;--s:${(0.6 + Math.random() * 0.9).toFixed(2)}"></i>`).join("")}</div>
    <div class="myth-karte">${k.bild ? `<img src="${esc(k.bild)}" alt="">` : ""}<span class="myth-glanz"></span></div>
    <div class="myth-text">${"MYTHISCH".split("").map((c, i) => `<span style="--i:${i}">${c}</span>`).join("")}</div>
    <div class="myth-blitz"></div><small class="myth-weiter">Tippen zum Überspringen</small>`;
  document.body.appendChild(el);
  let fertigGerufen = false;
  const ende = () => { if (fertigGerufen) return; fertigGerufen = true; el.classList.add("weg"); fertig(); setTimeout(() => el.remove(), 450); };
  const t = setTimeout(ende, 3900);
  el.addEventListener("click", () => { clearTimeout(t); ende(); });
}

function gZugZeigen() {
  const z = g.zug;
  g.inhalt.innerHTML = `<div class="g-pack-bereich">
    <div class="g-reihe">${z.karten.map((k, i) => `<button class="g-slot${z.offen[i] ? " offen" : ""}" data-i="${i}" data-r="${k.r}"${z.shiny[i] ? ' data-shiny="1"' : ""} aria-label="${z.offen[i] ? esc(k.titel) : "Karte " + (i + 1) + " aufdecken"}">
      <div class="g-dreh">${rueckHTML(k.r)}${karteHTML(k, {shiny: z.shiny[i]})}</div></button>`).join("")}</div>
    <p class="g-ergebnis" id="gErg"></p>
    <div class="g-knoepfe"><button type="button" id="gAlle">Alle aufdecken</button><button type="button" class="grau" id="gFertig" hidden>Weiter</button></div>
  </div>`;
  const pruefen = () => {
    const fertig = z.offen.filter(Boolean).length === z.karten.length;
    document.getElementById("gAlle").hidden = fertig; document.getElementById("gFertig").hidden = !fertig;
    if (fertig) {
      const neu = z.neu.filter(Boolean).length;
      const sh = z.shiny.filter(Boolean).length;
      document.getElementById("gErg").textContent = (z.garantie ? `⏳ ${z.garantie === "mythisch" ? "Mythisch" : "Legendär"}-Garantie eingelöst! · ` : "") + (sh ? `✦ ${sh === 1 ? "EINE SHINY-KARTE" : sh + " SHINY-KARTEN"}! ✦ · ` : "") + `${neu} neue ${neu === 1 ? "Karte" : "Karten"}`
        + (z.getauscht ? ` (🌬 ${z.getauscht}× Frischer Wind)` : "") + (z.staub ? ` · Doppelte → +${z.staub} ✨ Sternenstaub` : "");
    }
    gLeisteZeigen();
  };
  g.inhalt.querySelectorAll(".g-slot").forEach(b => b.addEventListener("click", () => {
    const i = +b.dataset.i; if (z.offen[i]) return;
    z.offen[i] = true; b.classList.add("offen"); b.setAttribute("aria-label", z.karten[i].titel); pruefen();
  }));
  document.getElementById("gAlle").addEventListener("click", () => {
    g.inhalt.querySelectorAll(".g-slot:not(.offen)").forEach((b, n) => setTimeout(() => b.click(), n * 250));
  });
  document.getElementById("gFertig").addEventListener("click", () => { g.zug = null; gPackZeigen(); });
  pruefen();
}

// Karten unter einer alten Kennung (Staffel-Karte statt Franchise-Karte, Original ohne „ORIG:“ – z. B. aus einem Tausch
// mit einer älteren Version der Seite oder der Desktop-App) auf die heutige Karte umbuchen, sonst fehlen sie im Album
function gKennungenAngleichen(st) {
  if (!g.nachId || !g.karten?.length) return false;
  const heute = id => { const k = g.nachId[id] || g.nachId["ORIG:" + id]; return k && k.id !== id ? k.id : null; };
  let geaendert = false;
  for (const feld of ["karten", "shiny"]) {
    const m = st[feld]; if (!m || typeof m !== "object") continue;
    for (const id of Object.keys(m)) { const neu = heute(id); if (!neu) continue; m[neu] = (+m[neu] || 0) + (+m[id] || 0); delete m[id]; { const e = st.erst, a = e?.[gErstKey(id)]; if (a != null && e[gErstKey(neu)] == null) e[gErstKey(neu)] = a; } geaendert = true; }
  }
  if (Array.isArray(st.vitrine)) for (const e of st.vitrine) { const neu = e && heute(e.id); if (neu) { e.id = neu; geaendert = true; } }
  return geaendert;
}
const gSuchText = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
function gAlbumZeigen() {
  const s = gStand(); if (gKennungenAngleichen(s)) gSpeichern(s);
  const f = {r: "", q: "", nur: "", typ: "", attr: "", fx: "", sort: "", zeit: "", such: "", ...(g.filter || {})};
  const such = gSuchText(f.such);
  const duellBereit = typeof duell !== "undefined" && duell.genres;
  if (!duellBereit && typeof dDatenLaden === "function") dDatenLaden().then(() => { if (g.tab === "album" && g.el.classList.contains("offen")) gAlbumZeigen(); });
  const duellAn = duellBereit && (f.typ || f.attr || f.fx || f.sort);
  // Fortschrittsringe pro Seltenheit (Klick = nach dieser Seltenheit filtern) + Filter als Chips
  const ringe = SELTENHEIT.map(([k, n, c]) => { const alle = g.karten.filter(x => x.r === k); if (!alle.length) return "";
    const hat = alle.filter(x => s.karten[x.id]).length, fr = hat / alle.length;
    return `<button type="button" class="al-ring${f.r === k ? " an" : ""}${fr >= 1 ? " voll" : ""}" data-al="r" data-v="${f.r === k ? "" : k}" style="--c:${c};--f:${fr.toFixed(3)}" title="${n}: ${hat} von ${alle.length}"><span><b>${Math.floor(fr * 100)}%</b></span>${n}</button>`; }).join("");
  const chip = (feld, wert, text) => `<button type="button" data-al="${feld}" data-v="${wert}" class="${f[feld] === wert ? "an" : ""}">${text}</button>`;
  g.inhalt.innerHTML = `<div class="al-ringe">${ringe}</div>
    <div class="al-suche"><span aria-hidden="true">🔍</span><input type="search" id="alSuche" placeholder="In deinen Karten suchen …" value="${esc(f.such)}" aria-label="Karte im Album suchen" autocomplete="off">${f.such ? '<button type="button" id="alSucheWeg" aria-label="Suche leeren">✕</button>' : ""}</div>
    <div class="al-chips" role="group" aria-label="Filter">${chip("q", "", "Alle")}${chip("q", "MAL", "📺 Anime")}${chip("q", "GG", "🎮 Games")}${g.karten.some(k => k.quelle === "LB") ? chip("q", "LB", "🎬 Filme") : ""}${g.karten.some(k => k.quelle === "ORIG") ? chip("q", "ORIG", "★ " + esc(g.setName || "Originals")) : ""}
      <span class="al-trenner"></span>${chip("nur", "", "Alle Karten")}${chip("nur", "ja", "✓ Gesammelt")}${chip("nur", "nein", "? Fehlend")}${chip("nur", "shiny", "✦ Shiny")}
      <select id="alZeit" class="al-zeit" aria-label="Nach Datum sortieren">${[["", "🕒 Bekommen: egal"], ["neu", "🕒 Zuletzt bekommen zuerst"], ["alt", "🕒 Zuerst bekommen zuerst"]].map(([v, n]) => `<option value="${v}"${f.zeit === v ? " selected" : ""}>${n}</option>`).join("")}</select></div>
    ${duellBereit ? `<div class="g-filter g-filter-duell"><span>⚔ Duell:</span>${dFilterHTML(f, "gf")}</div>` : ""}
    <div class="g-album${duellAn ? " mit-duell" : ""}">${(() => {
      let liste = g.karten.filter(k => (!such || (s.karten[k.id] > 0 && gSuchText(k.titel).includes(such))) &&   // Suche nur in eigenen Karten – fehlende bleiben ein Geheimnis
        (!f.r || k.r === f.r) && (!f.q || k.quelle === f.q) &&
        (!f.nur || (f.nur === "shiny" ? s.shiny[k.id] > 0 : (f.nur === "ja") === !!s.karten[k.id])));
      if (duellAn) liste = dSortFilter(liste.filter(k => dDef(k.id)), f, k => dDef(k.id));
      // Nach „zum ersten Mal bekommen“: fehlende Karten ans Ende, Karten ohne bekanntes Datum gelten als die ältesten
      if (f.zeit) { const r = f.zeit === "neu" ? -1 : 1, z = new Map(liste.map(k => [k, gErst(s, k.id)])); liste = [...liste].sort((a, b) => (z.get(a) == null) - (z.get(b) == null) || r * ((z.get(a) || 0) - (z.get(b) || 0)) || a.nr - b.nr); }
      return liste.map(k => { const h = karteHTML(k, {anzahl: s.karten[k.id] || 0, fehlt: !s.karten[k.id], shiny: s.shiny[k.id] > 0});
        if (f.zeit && s.karten[k.id]) return `<div class="g-album-zelle">${h}<span class="g-duell-werte">${gErstText(gErst(s, k.id))}</span></div>`;
        if (!duellAn) return h; const d = dDef(k.id);
        return `<div class="g-album-zelle">${h}<span class="g-duell-werte" title="${esc(`${D_TYPEN[d.typ].n} · ${D_ATTR[d.attr].n}${d.fxName ? " · " + d.fxName : ""}`)}">${D_ATTR[d.attr].s} Lv${d.lvl} · ⚔${d.atk} · ♥${d.leben}${d.fxName ? " · ✦" : ""}</span></div>`; }).join("") || '<p class="info">Keine Karten für diesen Filter.</p>';
    })()}</div>`;
  const lies = () => { g.filter = {...f, ...(duellBereit ? dFilterLesen("gf") : {})}; gAlbumZeigen(); };
  g.inhalt.querySelectorAll(".g-filter select").forEach(x => x.addEventListener("change", lies));
  g.inhalt.querySelectorAll("[data-al]").forEach(b => b.addEventListener("click", () => { g.filter = {...f, [b.dataset.al]: b.dataset.v}; gAlbumZeigen(); }));
  g.inhalt.querySelector("#alZeit").addEventListener("change", e => { g.filter = {...f, zeit: e.target.value}; gAlbumZeigen(); });
  const sf = g.inhalt.querySelector("#alSuche"); let st;
  sf.addEventListener("input", () => { clearTimeout(st); st = setTimeout(() => { g.filter = {...f, ...(duellBereit ? dFilterLesen("gf") : {}), such: sf.value}; const pos = sf.selectionStart; gAlbumZeigen(); const neu = g.inhalt.querySelector("#alSuche"); neu.focus(); try { neu.setSelectionRange(pos, pos); } catch {} }, 160); });
  g.inhalt.querySelector("#alSucheWeg")?.addEventListener("click", () => { g.filter = {...f, such: ""}; gAlbumZeigen(); g.inhalt.querySelector("#alSuche").focus(); });
  const zahl = g.inhalt.querySelectorAll(".g-album .gk").length;
  g.inhalt.querySelector(".al-chips").insertAdjacentHTML("afterend", `<p class="al-zahl">${zahl} ${zahl === 1 ? "Karte" : "Karten"}${f.such ? ` für „${esc(f.such)}“` : ""} · Karte antippen zum Ansehen</p>`);
}


// Tauschcode: BG-<Karte>-<Zufall>-<Prüfziffer>
// Karten-Code (BG-…) einlösen – auch für Geschenke von Freunden. Weltweit nur einmal einlösbar.
async function bgEinloesen(code) {
  code = String(code || "").trim().toUpperCase();
  const m = code.match(/^BG-([0-9A-Z.]+)-([0-9A-Z]+)-([0-9A-Z]{2})$/);
  if (!m || (hash(m[1].toLowerCase() + m[2].toLowerCase()) % 1296).toString(36).padStart(2, "0").toUpperCase() !== m[3]) return {fehler: "Dieser Code ist ungültig – Tippfehler?"};
  await gLaden();
  const ks = m[1].toLowerCase().split(".").map(x => g.nachHash[x]);
  if (!ks.length || ks.length > TAUSCH_MAX || ks.some(k => !k)) return {fehler: "Mindestens eine Karte in diesem Code gibt es nicht (mehr)."};
  if (gStand().eingeloest.includes(code)) return {fehler: "Diesen Code hast du schon eingelöst."};
  try {
    const h = await sha256(code), r = await fetch(`${UMF_API}/hit/babachu38-tauschcodes/bg-${h.slice(0, 40)}`);
    if (!r.ok) throw 0;
    if ((await r.json()).value !== 1) return {fehler: "Dieser Code wurde schon von jemandem eingelöst."};
  } catch { return {fehler: "Der Code konnte gerade nicht geprüft werden – versuch es gleich nochmal."}; }
  const st = gStand();
  for (const k of ks) st.karten[k.id] = (st.karten[k.id] || 0) + 1;
  st.eingeloest.push(code); gSpeichern(st);
  return {karten: ks};
}
// Tauschcode für eine oder mehrere Karten: BG-<karte>.<karte>…-<zufall>-<prüfzeichen>
const codeBauen = ks => { ks = [].concat(ks); const a = ks.map(k => hash(k.id).toString(36)).join("."), b = Math.random().toString(36).slice(2, 7); return `BG-${a}-${b}-${(hash(a + b) % 1296).toString(36).padStart(2, "0")}`.toUpperCase(); };
const TAUSCH_MAX = 30;
function gTauschZeigen() {
  const s = gStand();
  const tf = g.tF ||= {r: "", q: "", sort: "selten", doppelt: false};
  const tauschbar = g.karten.filter(k => normal(s, k.id) > 0 && (!tf.r || k.r === tf.r) && (!tf.q || k.quelle === tf.q) && (!tf.doppelt || s.karten[k.id] > 1))
    .sort((a, b) => tf.sort === "name" ? a.titel.localeCompare(b.titel) : tf.sort === "anzahl" ? normal(s, b.id) - normal(s, a.id) : R[a.r].i - R[b.r].i || a.titel.localeCompare(b.titel));
  const hatKarten = g.karten.some(k => normal(s, k.id) > 0);
  g.tauschWahl = g.tauschWahl && typeof g.tauschWahl === "object" ? g.tauschWahl : {};
  for (const [id, n] of Object.entries(g.tauschWahl)) { const max = normal(s, id); if (max <= 0) delete g.tauschWahl[id]; else g.tauschWahl[id] = Math.min(n, max); }
  g.inhalt.innerHTML = `<div class="g-tausch breit">
    <section><h3>Karte verschenken</h3><p>Zieh Karten in das Feld (oder tipp sie an) – auch mehrere oder mehrmals dieselbe. Du bekommst <b>einen</b> Code für alle zusammen, den du deinem Freund schickst. Die Karten verschwinden dann aus deinem Album; ist es deine letzte, ist sie weg. Shiny-Karten kann man nicht verschenken.</p>
      ${hatKarten ? `<div class="g-ablage" id="gtAblage"></div>
      <div class="g-filter" style="margin:10px 0 0"><input id="gtSuche" placeholder="Karte suchen …" value="${esc(g.tSuche || "")}" aria-label="Karte suchen" style="min-width:200px">
        <select id="gtR" aria-label="Seltenheit"><option value="">Alle Seltenheiten</option>${SELTENHEIT.map(([k, n]) => `<option value="${k}"${tf.r === k ? " selected" : ""}>${n}</option>`).join("")}</select>
        <select id="gtQ" aria-label="Quelle"><option value="">Alle Sets</option><option value="MAL"${tf.q === "MAL" ? " selected" : ""}>Nur Anime</option><option value="GG"${tf.q === "GG" ? " selected" : ""}>Nur Games</option><option value="LB"${tf.q === "LB" ? " selected" : ""}>Nur Filme</option><option value="ORIG"${tf.q === "ORIG" ? " selected" : ""}>Nur ${esc(g.setName || "Originale")}</option></select>
        <select id="gtSort" aria-label="Sortierung"><option value="selten"${tf.sort === "selten" ? " selected" : ""}>Nach Seltenheit</option><option value="name"${tf.sort === "name" ? " selected" : ""}>Nach Name</option><option value="anzahl"${tf.sort === "anzahl" ? " selected" : ""}>Meiste zuerst</option></select>
        <label class="g-check"><input type="checkbox" id="gtDoppelt"${tf.doppelt ? " checked" : ""}> nur doppelte</label></div>
      <div class="g-tausch-karten" id="gtKarten">${tauschbar.filter(k => !g.tSuche || k.titel.toLowerCase().includes(g.tSuche.toLowerCase())).map(k =>
        `<button type="button" draggable="true" data-id="${esc(k.id)}" aria-label="${esc(k.titel)} hinzufügen (${normal(s, k.id)}×)"><span class="gk-klein">${karteHTML(k, {anzahl: normal(s, k.id)})}</span></button>`).join("") || '<p class="info">Keine Karte gefunden.</p>'}</div>` : '<p class="info">Du hast noch keine Karten.</p>'}
      <div id="gtAus"></div></section>
    <section><h3>Code einlösen</h3><p>Hast du einen Karten-Code (BG-…) oder einen Pack-Code (BP-…) bekommen? Hier eingeben.</p>
      <div class="zeile"><input id="gtCode" placeholder="BG-… oder BP-…" autocomplete="off" aria-label="Tausch- oder Pack-Code"><div class="g-knoepfe" style="flex:0 0 auto"><button type="button" id="gtNehmen">Einlösen</button></div></div>
      <div id="gtNehmenAus" class="g-ergebnis" style="margin-top:10px"></div></section>
  </div>`;
  const ablage = () => {
    const el = document.getElementById("gtAblage"); if (!el) return;
    const st = gStand(), wahl = Object.entries(g.tauschWahl).filter(([id, n]) => g.nachId[id] && n > 0);
    const summe = wahl.reduce((x, [, n]) => x + n, 0);
    const letzte = wahl.filter(([id, n]) => n >= normal(st, id)).map(([id]) => g.nachId[id].titel);
    el.innerHTML = summe ? `<div style="flex:1;min-width:0">
        <div class="g-tausch-karten" style="max-height:none;margin:0">${wahl.map(([id, n]) => `<button type="button" data-raus="${esc(id)}" aria-label="Eine ${esc(g.nachId[id].titel)} zurücklegen" title="Antippen zum Zurücklegen">
          <span class="gk-klein">${karteHTML(g.nachId[id], {anzahl: n})}</span></button>`).join("")}</div>
        <div class="info-text" style="margin-top:8px"><b>${summe} ${summe === 1 ? "Karte" : "Karten"} im Paket</b>${letzte.length ? `⚠ Deine letzte: ${letzte.map(esc).join(", ")} – fehlt danach in deinem Album.` : "Antippen nimmt eine Karte wieder raus."}
          <div class="g-knoepfe" style="margin-top:10px;justify-content:flex-start"><button type="button" id="gtGeben">Code für ${summe} ${summe === 1 ? "Karte" : "Karten"} erstellen</button><button type="button" class="grau" id="gtAbwahl">Alle zurücklegen</button></div></div></div>`
      : '<span class="platzhalter">Karten hierher ziehen oder antippen</span>';
    document.querySelectorAll("#gtKarten button").forEach(b => {
      const n = g.tauschWahl[b.dataset.id] || 0, rest = normal(st, b.dataset.id) - n;
      b.classList.toggle("gewaehlt", n > 0); b.disabled = rest <= 0; b.style.opacity = rest <= 0 ? ".35" : "";
    });
    el.querySelectorAll("[data-raus]").forEach(b => b.addEventListener("click", () => { const id = b.dataset.raus; g.tauschWahl[id]--; if (g.tauschWahl[id] <= 0) delete g.tauschWahl[id]; ablage(); }));
    document.getElementById("gtAbwahl")?.addEventListener("click", () => { g.tauschWahl = {}; ablage(); });
    document.getElementById("gtGeben")?.addEventListener("click", geben);
  };
  const waehlen = id => {
    const n = g.tauschWahl[id] || 0, summe = Object.values(g.tauschWahl).reduce((x, y) => x + y, 0);
    if (n >= normal(gStand(), id) || summe >= TAUSCH_MAX) return;
    g.tauschWahl[id] = n + 1; ablage();
  };
  const geben = () => {
    const st = gStand(), ks = [];
    for (const [id, n] of Object.entries(g.tauschWahl)) {
      const k = g.nachId[id]; if (!k || normal(st, id) < n) return;
      for (let i = 0; i < n; i++) ks.push(k);
    }
    if (!ks.length) return;
    for (const k of ks) { st.karten[k.id]--; if (st.karten[k.id] <= 0) { delete st.karten[k.id]; st.vitrine = (st.vitrine || []).filter(e => e.id !== k.id); } }
    gSpeichern(st); g.tauschWahl = {};
    const code = codeBauen(ks);
    gTauschZeigen();
    document.getElementById("gtAus").innerHTML = `<div class="g-code" style="word-break:break-all">${code}</div><div class="g-knoepfe" style="margin-top:8px"><button type="button" class="grau" id="gtKopie">Code kopieren</button></div><p style="margin-top:8px">${ks.length === 1 ? `„${esc(ks[0].titel)}“ wurde` : `${ks.length} Karten wurden`} aus deinem Album genommen.</p>`;
    document.getElementById("gtKopie").addEventListener("click", async e => { try { await navigator.clipboard.writeText(code); e.target.textContent = "Kopiert ✓"; } catch { e.target.textContent = "Bitte von Hand kopieren"; } });
    gLeisteZeigen();
  };
  const karten = document.getElementById("gtKarten"), feld = document.getElementById("gtAblage");
  if (karten) {
    karten.addEventListener("click", e => { const b = e.target.closest("button[data-id]"); if (b) waehlen(b.dataset.id); });
    karten.addEventListener("dragstart", e => { const b = e.target.closest("button[data-id]"); if (!b) return; e.dataTransfer.setData("text/plain", b.dataset.id); e.dataTransfer.effectAllowed = "move"; b.classList.add("zieht"); });
    karten.addEventListener("dragend", e => e.target.closest("button")?.classList.remove("zieht"));
    feld.addEventListener("dragover", e => { e.preventDefault(); feld.classList.add("drueber"); });
    feld.addEventListener("dragleave", () => feld.classList.remove("drueber"));
    feld.addEventListener("drop", e => { e.preventDefault(); feld.classList.remove("drueber"); const id = e.dataTransfer.getData("text/plain"); if (g.nachId[id]) waehlen(id); });
    document.getElementById("gtSuche").addEventListener("input", e => { g.tSuche = e.target.value; const pos = e.target.selectionStart; gTauschZeigen(); const f = document.getElementById("gtSuche"); f.focus(); f.setSelectionRange(pos, pos); });
    for (const [id, feld] of [["gtR", "r"], ["gtQ", "q"], ["gtSort", "sort"]]) document.getElementById(id).addEventListener("change", e => { g.tF[feld] = e.target.value; gTauschZeigen(); });
    document.getElementById("gtDoppelt").addEventListener("change", e => { g.tF.doppelt = e.target.checked; gTauschZeigen(); });
    ablage();
  }
  document.getElementById("gtNehmen").addEventListener("click", () => {
    const aus = document.getElementById("gtNehmenAus");
    const eingabe = document.getElementById("gtCode"), code = eingabe.value.trim().toUpperCase();
    if (/^BP-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) {
      aus.textContent = "Prüfe Code …";
      packCodeEinloesen(code).then(r => {
        if (r.fehler) { aus.textContent = r.fehler; return; }
        aus.innerHTML = `🎁 Du hast <b>${r.packs} ${r.packs === 1 ? "Booster-Pack" : "Booster-Packs"}</b> bekommen! <button type="button" class="grau" id="gtZumPack" style="margin-left:6px">Jetzt öffnen</button>`;
        eingabe.value = ""; gLeisteZeigen();
        document.getElementById("gtZumPack").addEventListener("click", () => gTab("pack"));
      });
      return;
    }
    aus.textContent = "Prüfe Code …";
    bgEinloesen(code).then(r => {
      if (r.fehler) { aus.textContent = r.fehler; return; }
      const ks = r.karten, zaehl = {}; ks.forEach(k => zaehl[k.id] = (zaehl[k.id] || 0) + 1);
      aus.innerHTML = `<div class="g-tausch-karten" style="justify-content:center;max-height:none">${Object.keys(zaehl).map(id => `<span class="gk-klein">${karteHTML(g.nachId[id], {anzahl: zaehl[id]})}</span>`).join("")}</div>
        ${ks.length === 1 ? `Du hast „${esc(ks[0].titel)}“ bekommen!` : `Du hast ${ks.length} Karten bekommen!`}`;
      eingabe.value = ""; gLeisteZeigen();
    });
  });
}


// ===== Sets =====
function gSetsZeigen() {
  const s = gStand();
  if (!g.sets.length) { g.inhalt.innerHTML = '<p class="info" style="text-align:center">Noch keine Sets vorhanden.</p>'; return; }
  const sf = g.setFilter ||= {art: "", status: "", suche: ""}, such = sf.suche.trim().toLowerCase();
  const istOrig = set => set.karten.filter(k => k.quelle === "ORIG").length * 2 >= set.karten.length;   // überwiegend Original-Karten
  const alle = g.sets.map(set => {
    const hat = set.karten.filter(k => s.karten[k.id]).length;
    const fertig = hat === set.karten.length, belohnt = !!s.sets[set.name];
    return {set, hat, fertig, belohnt, abholbar: fertig && !belohnt, erledigt: fertig && belohnt, orig: istOrig(set)};
  });
  const liste = alle.filter(x => (!sf.art || (sf.art === "film" ? !!x.set.film : (sf.art === "orig") === x.orig))
      && (!sf.status || (sf.status === "offen" ? !x.fertig : sf.status === "abholbar" ? x.abholbar : sf.status === "fertig" ? x.erledigt : sf.status === "fast" ? !x.fertig && x.hat / x.set.karten.length >= .75 : true))
      && (!such || x.set.name.toLowerCase().includes(such) || x.set.karten.some(k => s.karten[k.id] && k.titel.toLowerCase().includes(such))))
    .sort((a, b) => (b.abholbar - a.abholbar) || (a.erledigt - b.erledigt) || (b.hat / b.set.karten.length - a.hat / a.set.karten.length));
  g.inhalt.innerHTML = `<p class="g-ergebnis">Sammle alle Karten eines Sets und hol dir die Belohnung ab. Eigene Sets stehen in <code>gacha/sets.json</code>, Spiel- und Filmreihen erkennt die Seite selbst.</p>
    <div class="g-filter g-set-filter"><input id="gsSuche" type="search" placeholder="Set oder Karte suchen …" value="${esc(sf.suche)}" aria-label="Sets durchsuchen">
      <div class="g-set-art" role="group" aria-label="Art">${[["", `Alle (${alle.length})`], ["orig", `Originals (${alle.filter(x => x.orig).length})`], ["franchise", `Franchises (${alle.filter(x => !x.orig).length})`], ["film", `🎬 Filmreihen (${alle.filter(x => x.set.film).length})`]].map(([v, n]) => `<button type="button" data-gs-art="${v}" class="${sf.art === v ? "an" : ""}" aria-pressed="${sf.art === v}">${n}</button>`).join("")}</div>
      <select id="gsStatus" aria-label="Fortschritt"><option value="">Jeder Fortschritt</option><option value="offen"${sf.status === "offen" ? " selected" : ""}>Noch offen</option><option value="fast"${sf.status === "fast" ? " selected" : ""}>Fast fertig (ab 75 %)</option><option value="abholbar"${sf.status === "abholbar" ? " selected" : ""}>Belohnung abholbar</option><option value="fertig"${sf.status === "fertig" ? " selected" : ""}>Vervollständigt</option></select></div>
    ${liste.length ? "" : '<p class="info" style="text-align:center">Keine Sets für diesen Filter.</p>'}
    <div class="g-sets">${liste.map(({set, hat, belohnt, abholbar, erledigt}, i) => `<section class="g-set${erledigt ? " abgeholt" : abholbar ? " fertig" : ""}">
      <div class="g-set-kopf"><div><h3>${esc(set.name)}</h3><small>${esc([set.text, set.eigen && !set.auto ? "eigenes Set" : ""].filter(Boolean).join(" · "))}</small></div>
        <div class="g-set-lohn">${erledigt ? "✓ Vervollständigt" : abholbar ? `<button type="button" data-set="${i}">+${set.belohnung} ✨ abholen</button>` : belohnt ? '<small class="g-set-schon">Belohnung schon erhalten</small>' : `+${set.belohnung} ✨`}</div></div>
      <div class="g-balken"><span style="width:${hat / set.karten.length * 100}%"></span></div>
      <div class="g-set-info">${hat}/${set.karten.length} Karten${belohnt && !erledigt ? " · neue Karten dazugekommen" : ""}</div>
      <div class="g-set-karten">${set.karten.map(k => `<span class="mini r-${k.r}${s.karten[k.id] ? "" : " fehlt"}" data-id="${esc(k.id)}" title="${esc(s.karten[k.id] ? k.titel : "Noch nicht gesammelt")}">${k.bild && s.karten[k.id] ? `<img src="${esc(k.bild)}" alt="" loading="lazy">` : "?"}</span>`).join("")}</div>
    </section>`).join("")}</div>`;
  const gs = document.getElementById("gsSuche");
  gs.addEventListener("input", () => { sf.suche = gs.value; const pos = gs.selectionStart; gSetsZeigen(); const n = document.getElementById("gsSuche"); n.focus(); n.setSelectionRange(pos, pos); });
  g.inhalt.querySelectorAll("[data-gs-art]").forEach(b => b.addEventListener("click", () => { sf.art = b.dataset.gsArt; gSetsZeigen(); }));
  document.getElementById("gsStatus").addEventListener("change", e => { sf.status = e.target.value; gSetsZeigen(); });
  g.inhalt.querySelectorAll("button[data-set]").forEach(b => b.addEventListener("click", () => {
    const set = liste[+b.dataset.set].set, st = gStand();
    if (st.sets[set.name] || set.karten.some(k => !st.karten[k.id])) return;
    st.sets[set.name] = true; st.staub += set.belohnung; gSpeichern(st);
    gSetsZeigen(); gLeisteZeigen(); meldung(`„${set.name}“ vervollständigt: +${set.belohnung} ✨`, {icon: "📚", farbe: "#ffe27a"});
  }));
}

// ===== Rangliste per Code (ohne Server) =====
const RANG_PUNKTE = {muell: 1, gewoehnlich: 2, ungewoehnlich: 3, selten: 5, episch: 10, legendaer: 25, mythisch: 60};
function rangWerte(s) {
  const r = Object.fromEntries(SELTENHEIT.map(([k]) => [k, 0]));
  let punkte = 0, einzig = 0;
  for (const id of Object.keys(s.karten)) { const k = g.nachId[id]; if (!k || !s.karten[id]) continue; einzig++; r[k.r]++; punkte += RANG_PUNKTE[k.r] || 1; }
  const shiny = Object.keys(s.shiny).filter(id => s.shiny[id] > 0 && g.nachId[id]).length;
  const sets = (g.sets || []).filter(x => setFertig(s, x)).length;
  punkte += shiny * 100 + sets * 50;
  return {p: punkte, u: einzig, t: g.karten.length, r: SELTENHEIT.map(([k]) => r[k]), sh: shiny, se: sets};
}
const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = s => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))));
const rangPruef = s => (hash("rang:" + s) % 1296).toString(36).padStart(2, "0").toUpperCase();
function rangCode(name, w) { const d = b64(JSON.stringify({n: name, ...w, d: new Date().toISOString().slice(0, 10)})); return `BR-${d}-${rangPruef(d)}`; }
function rangLesen(code) {
  const m = code.trim().match(/^BR-([A-Za-z0-9_-]+)-([0-9A-Z]{2})$/i);
  if (!m || rangPruef(m[1]) !== m[2].toUpperCase()) return null;
  try { const x = JSON.parse(unb64(m[1])); return x && typeof x.n === "string" && Number.isFinite(x.p) ? x : null; } catch { return null; }
}
function gRangZeigen() {
  const s = gStand(), name = lsGet("gachaName", ""), ich = {n: name || "Ich", ...rangWerte(s), ich: true};
  const freunde = lsGet("gachaRangliste", []).filter(x => x.n !== name);
  const alle = [ich, ...freunde].sort((a, b) => b.p - a.p);
  g.inhalt.innerHTML = `<div class="g-rang">
    <section><h3>Deine Punkte: ${ich.p}</h3>
      <p>Jede Karte zählt nach Seltenheit (Müll 1 … Mythisch 60), jede Shiny +100, jedes Set +50. Erstell deinen Code und schick ihn Freunden – sie fügen ihn bei sich ein.</p>
      <div class="zeile"><input id="grName" maxlength="20" placeholder="Dein Name" value="${esc(name)}" aria-label="Dein Name"><div class="g-knoepfe" style="flex:0 0 auto"><button type="button" id="grCode">Code erstellen</button></div></div>
      <div id="grAus" style="margin-top:10px"></div></section>
    <section><h3>Code von Freunden einfügen</h3>
      <div class="zeile"><input id="grRein" placeholder="BR-…" autocomplete="off" aria-label="Ranglisten-Code"><div class="g-knoepfe" style="flex:0 0 auto"><button type="button" id="grAdd">Hinzufügen</button></div></div>
      <div id="grReinAus" class="g-ergebnis" style="margin-top:8px"></div></section>
    <section><h3>Rangliste</h3>
      <table><thead><tr><th>#</th><th>Name</th><th class="zahl">Karten</th><th class="zahl">✦</th><th class="zahl">Sets</th><th class="zahl">Punkte</th><th></th></tr></thead>
      <tbody>${alle.map((x, i) => `<tr class="${x.ich ? "ich" : ""}"><td>${i + 1}</td><td>${esc(x.n)}${x.ich ? " (du)" : x.d ? ` <small style="color:#889">${esc(datumDE(x.d))}</small>` : ""}</td>
        <td class="zahl">${x.u}/${x.t}</td><td class="zahl">${x.sh}</td><td class="zahl">${x.se}</td><td class="zahl"><b>${x.p}</b></td>
        <td>${x.ich ? "" : `<button type="button" data-weg="${esc(x.n)}" aria-label="${esc(x.n)} entfernen">✕</button>`}</td></tr>`).join("")}</tbody></table>
      ${freunde.length ? "" : '<p style="margin:10px 0 0">Noch keine Freunde in deiner Liste.</p>'}</section>
  </div>`;
  document.getElementById("grCode").addEventListener("click", () => {
    const n = document.getElementById("grName").value.trim().slice(0, 20);
    if (!n) { document.getElementById("grName").focus(); return; }
    lsSet("gachaName", n);
    const code = rangCode(n, rangWerte(gStand()));
    gRangZeigen();
    document.getElementById("grAus").innerHTML = `<div class="g-code" style="word-break:break-all">${code}</div><div class="g-knoepfe" style="margin-top:8px"><button type="button" class="grau" id="grKopie">Code kopieren</button></div>`;
    document.getElementById("grKopie").addEventListener("click", async e => { try { await navigator.clipboard.writeText(code); e.target.textContent = "Kopiert ✓"; } catch { e.target.textContent = "Bitte von Hand kopieren"; } });
  });
  document.getElementById("grAdd").addEventListener("click", () => {
    const x = rangLesen(document.getElementById("grRein").value), aus = document.getElementById("grReinAus");
    if (!x) { aus.textContent = "Dieser Code ist ungültig – Tippfehler?"; return; }
    if (x.n === lsGet("gachaName", "")) { aus.textContent = "Das ist dein eigener Code."; return; }
    lsSet("gachaRangliste", [...lsGet("gachaRangliste", []).filter(y => y.n !== x.n), x]);
    gRangZeigen(); document.getElementById("grReinAus").textContent = `${x.n} ist jetzt in deiner Rangliste.`;
  });
  g.inhalt.querySelectorAll("button[data-weg]").forEach(b => b.addEventListener("click", () => {
    lsSet("gachaRangliste", lsGet("gachaRangliste", []).filter(y => y.n !== b.dataset.weg)); gRangZeigen();
  }));
}

// ===== Stile: Pack-Designs + Kartenrücken (mit Sternenstaub freischalten) =====
const STILE = [
  {id: "standard", name: "Babachu", preis: 0},
  {id: "weltall", name: "Weltall", preis: 200},
  {id: "ff7", name: "Final Fantasy VII", preis: 300},
  {id: "smt", name: "SMT III Nocturne", preis: 300},
  {id: "p3", name: "Persona 3", preis: 300},
  {id: "aa", name: "Ace Attorney", preis: 300},
  {id: "bc", name: "Black Clover", preis: 300},
  {id: "dr", name: "Danganronpa", preis: 300},
  {id: "sh2", name: "Silent Hill 2", preis: 300},
  {id: "zls", name: "Zombie Land Saga", preis: 300},
  {id: "katze", name: "Katzenpfoten", preis: 500},
  {id: "gold", name: "Gold", preis: 1000},
];
const STIL_ZEICHEN = {standard: "?", weltall: "✦", ff7: "", smt: "", p3: "", aa: "⚖", bc: "", dr: "✚", sh2: "◬", zls: "♥", katze: "🐾", gold: "★"};
// Kartenrücken: Grund-Look kommt vom Kartenstil, Rahmen/Muster/Sterne von der Seltenheit
const RUECK_STERNE = {muell: 0, gewoehnlich: 1, ungewoehnlich: 2, selten: 3, episch: 4, legendaer: 5, mythisch: 5};
function rueckHTML(r, stil) {
  stil = stil || gStand().rueckStil || "standard";
  const n = RUECK_STERNE[r] ?? 1, x = R[r] || R.gewoehnlich;
  return `<div class="g-rueck stil-${esc(stil)} rk rk-${esc(r)}" style="--rc:${x.c}">
    <span class="rk-muster" aria-hidden="true"></span><span class="rk-rahmen" aria-hidden="true"></span>
    <span class="rk-emblem">${STIL_ZEICHEN[stil] ?? "?"}</span>
    <span class="rk-ecken" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
    <span class="rk-sterne" aria-hidden="true">${n ? "★".repeat(n) : "✗"}</span><span class="rk-name">${esc(x.n)}</span></div>`;
}
function gStileZeigen() {
  if (typeof schBrettShopHTML !== "function" && typeof schachLaden === "function") schachLaden().then(() => { if (g.tab === "stile" && g.el.classList.contains("offen")) gStileZeigen(); }).catch(() => {});
  const s = gStand(), hat = new Set(["standard", ...(s.stile || [])]);
  const pack = s.packStil || "standard", rueck = s.rueckStil || "standard";
  g.inhalt.innerHTML = `<p class="g-ergebnis">Schalte mit Sternenstaub neue Looks frei – für deine Booster-Packs und die Rückseite der Karten.</p>
    <section class="g-rueck-reihe"><h3>Deine Kartenrückseiten <small>${esc(STILE.find(x => x.id === rueck)?.name || "")} · jede Seltenheit sieht anders aus</small></h3>
      <div>${[...SELTENHEIT].reverse().map(([r]) => `<div class="g-rueck-mini">${rueckHTML(r, rueck)}</div>`).join("")}</div></section>
    <div class="g-stile">${STILE.map(st => `<section class="g-stil"><h3>${esc(st.name)}</h3>
      <div class="vorschau"><div class="g-pack stil-${st.id}"><span>BABACHU<small>BOOSTER</small></span></div><div class="g-rueck stil-${st.id}">${STIL_ZEICHEN[st.id]}</div></div>
      <div class="knoepfe">${hat.has(st.id)
        ? `<button type="button" data-pack="${st.id}" class="${pack === st.id ? "an" : ""}">${pack === st.id ? "✓ Pack" : "Als Pack"}</button><button type="button" data-rueck="${st.id}" class="${rueck === st.id ? "an" : ""}">${rueck === st.id ? "✓ Rückseite" : "Als Rückseite"}</button>`
        : `<button type="button" class="kaufen" data-kaufen="${st.id}" ${s.staub < st.preis ? "disabled" : ""}>Freischalten · ${st.preis} ✨</button>`}</div></section>`).join("")}</div>`
    + (typeof schBrettShopHTML === "function" ? `<h3 class="g-unter">♞&#xFE0E; Schachbretter</h3><p class="g-ergebnis">Dieselben Looks gibt es auch für dein Schachbrett.</p><div id="gBrettShop">${schBrettShopHTML()}</div>` : "");
  if (typeof schBrettShopBinden === "function" && document.getElementById("gBrettShop")) schBrettShopBinden(document.getElementById("gBrettShop"), () => { gLeisteZeigen(); gStileZeigen(); });
  g.inhalt.querySelectorAll("[data-kaufen]").forEach(b => b.addEventListener("click", () => {
    const st = gStand(), stil = STILE.find(x => x.id === b.dataset.kaufen);
    if (!stil || st.staub < stil.preis || (st.stile || []).includes(stil.id)) return;
    st.staub -= stil.preis; st.stile = [...(st.stile || []), stil.id]; st.packStil = stil.id; st.rueckStil = stil.id;
    gSpeichern(st); gLeisteZeigen(); gStileZeigen();
  }));
  g.inhalt.querySelectorAll("[data-pack]").forEach(b => b.addEventListener("click", () => { const st = gStand(); st.packStil = b.dataset.pack; gSpeichern(st); gStileZeigen(); }));
  g.inhalt.querySelectorAll("[data-rueck]").forEach(b => b.addEventListener("click", () => { const st = gStand(); st.rueckStil = b.dataset.rueck; gSpeichern(st); gStileZeigen(); }));
}

// ===== Pack-Codes (BP-XXXX-XXXX-XXXX): nur Codes, deren Prüfsumme in gacha/packcodes.json steht, jeder nur einmal (weltweit) =====
const PACKCODE_NS = "babachu38-packcodes";
const sha256 = async t => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, "0")).join("");
let packCodeListe = null;
async function packCodeEinloesen(code) {
  const st = gStand();
  if (st.eingeloest.includes(code)) return {fehler: "Diesen Code hast du schon eingelöst."};
  packCodeListe ??= await fetch("gacha/packcodes.json?t=" + Date.now()).then(r => r.ok ? r.json() : []).catch(() => []);
  const h = await sha256(code), eintrag = packCodeListe.find(e => e.h === h);
  if (!eintrag) return {fehler: "Diesen Pack-Code gibt es nicht."};
  let wert;
  try {
    const r = await fetch(`${UMF_API}/hit/${PACKCODE_NS}/bp-${h.slice(0, 40)}`);
    if (!r.ok) throw 0; wert = (await r.json()).value;
  } catch { return {fehler: "Der Code konnte gerade nicht geprüft werden – versuch es gleich nochmal."}; }
  if (wert !== 1) return {fehler: "Dieser Code wurde schon eingelöst."};
  const neu = gStand(); neu.bonusPacks = (neu.bonusPacks || 0) + (eintrag.packs || 1); neu.eingeloest.push(code); gSpeichern(neu);
  return {packs: eintrag.packs || 1};
}
// Für dich: in der Browser-Konsole  packCodesErstellen(3)  oder  packCodesErstellen(1, 5)  (1 Code für 5 Packs)
window.packCodesErstellen = async (anzahl = 1, packs = 1) => {
  const ZEICHEN = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", codes = [], eintraege = [];
  for (let i = 0; i < anzahl; i++) {
    const z = crypto.getRandomValues(new Uint8Array(12));
    const c = "BP-" + [0, 4, 8].map(o => [...z.slice(o, o + 4)].map(x => ZEICHEN[x % ZEICHEN.length]).join("")).join("-");
    codes.push(c); eintraege.push({h: await sha256(c), packs});
  }
  console.log("Deine Codes (zum Verschenken):\n" + codes.join("\n"));
  console.log("In gacha/packcodes.json eintragen (an die Liste anhängen):\n" + eintraege.map(e => JSON.stringify(e)).join(",\n"));
  return codes;
};

// ===== Vitrine =====
const VITRINE_MAX = 6;
function vitrineLink(s, name) {
  const teile = s.vitrine.filter(e => g.nachId[e.id] && s.karten[e.id]).map(e => hash(e.id).toString(36) + (e.shiny ? "s" : ""));
  return location.origin + location.pathname + "#vitrine=" + teile.join(".") + (name ? "&von=" + encodeURIComponent(name.slice(0, 24)) : "");
}
function gVitrineZeigen() {
  const s = gStand();
  s.vitrine = s.vitrine.filter(e => g.nachId[e.id] && s.karten[e.id] && (!e.shiny || s.shiny[e.id] > 0));
  const such = (g.vSuche || "").toLowerCase(), vf = g.vF ||= {r: "", q: "", shiny: false, sort: "selten"};
  const besitz = g.karten.filter(k => s.karten[k.id] && (!such || k.titel.toLowerCase().includes(such)) && (!vf.r || k.r === vf.r) && (!vf.q || k.quelle === vf.q) && (!vf.shiny || s.shiny[k.id] > 0))
    .sort((a, b) => vf.sort === "name" ? a.titel.localeCompare(b.titel) : vf.sort === "anzahl" ? (s.karten[b.id] || 0) - (s.karten[a.id] || 0) : R[a.r].i - R[b.r].i || a.titel.localeCompare(b.titel));
  const gewaehlt = e => s.vitrine.findIndex(v => v.id === e.id && !!v.shiny === !!e.shiny);
  g.inhalt.innerHTML = `<div class="g-vitrine">
    <p class="g-ergebnis">Wähle bis zu ${VITRINE_MAX} Lieblingskarten und teile deine Vitrine als Link – z. B. in Discord.</p>
    <div class="g-vitrine-reihe">${Array.from({length: VITRINE_MAX}, (_, i) => {
      const e = s.vitrine[i], k = e && g.nachId[e.id];
      return k ? `<button type="button" class="g-v-platz voll" data-raus="${i}" aria-label="${esc(k.titel)} aus der Vitrine nehmen">${karteHTML(k, {shiny: e.shiny})}<span>× entfernen</span></button>`
        : `<div class="g-v-platz">Platz ${i + 1}</div>`;
    }).join("")}</div>
    <div class="g-tausch" style="max-width:620px;margin:16px auto">
      <section><h3>Teilen</h3>
        <div class="zeile"><input id="gvName" placeholder="Dein Name (optional)" maxlength="24" value="${esc(g.vName || "")}" aria-label="Dein Name">
        <div class="g-knoepfe" style="flex:0 0 auto"><button type="button" id="gvKopie"${s.vitrine.length ? "" : " disabled"}>Link kopieren</button></div></div>
        <div class="g-code" id="gvLink" style="font-size:12px;letter-spacing:0">${s.vitrine.length ? esc(vitrineLink(s, g.vName)) : "Wähle zuerst Karten aus."}</div></section>
    </div>
    <div class="g-filter"><input id="gvSuche" placeholder="Karte suchen …" value="${esc(g.vSuche || "")}" aria-label="Karte suchen" style="min-width:200px">
      <select id="gvR" aria-label="Seltenheit"><option value="">Alle Seltenheiten</option>${SELTENHEIT.map(([k, n]) => `<option value="${k}"${vf.r === k ? " selected" : ""}>${n}</option>`).join("")}</select>
      <select id="gvQ" aria-label="Quelle"><option value="">Alle Sets</option><option value="MAL"${vf.q === "MAL" ? " selected" : ""}>Nur Anime</option><option value="GG"${vf.q === "GG" ? " selected" : ""}>Nur Games</option><option value="LB"${vf.q === "LB" ? " selected" : ""}>Nur Filme</option><option value="ORIG"${vf.q === "ORIG" ? " selected" : ""}>Nur ${esc(g.setName || "Originale")}</option></select>
      <select id="gvSort" aria-label="Sortierung"><option value="selten"${vf.sort === "selten" ? " selected" : ""}>Nach Seltenheit</option><option value="name"${vf.sort === "name" ? " selected" : ""}>Nach Name</option><option value="anzahl"${vf.sort === "anzahl" ? " selected" : ""}>Meiste zuerst</option></select>
      <label class="g-check"><input type="checkbox" id="gvShiny"${vf.shiny ? " checked" : ""}> nur Shiny</label></div>
    <div class="g-album">${besitz.flatMap(k => [...(vf.shiny ? [] : [{k, shiny: false}]), ...(s.shiny[k.id] > 0 ? [{k, shiny: true}] : [])]).map(({k, shiny}) =>
      `<button type="button" class="g-v-wahl${gewaehlt({id: k.id, shiny}) >= 0 ? " drin" : ""}" data-id="${esc(k.id)}"${shiny ? ' data-shiny="1"' : ""}>${karteHTML(k, {shiny})}</button>`).join("") || '<p class="info">Keine Karten gefunden.</p>'}</div>
  </div>`;
  gSpeichern(s);
  const neu = () => gVitrineZeigen();
  document.getElementById("gvSuche").addEventListener("input", e => { g.vSuche = e.target.value; const pos = e.target.selectionStart; neu(); const f = document.getElementById("gvSuche"); f.focus(); f.setSelectionRange(pos, pos); });
  for (const [id, feld] of [["gvR", "r"], ["gvQ", "q"], ["gvSort", "sort"]]) document.getElementById(id).addEventListener("change", e => { vf[feld] = e.target.value; neu(); });
  document.getElementById("gvShiny").addEventListener("change", e => { vf.shiny = e.target.checked; neu(); });
  document.getElementById("gvName").addEventListener("input", e => { g.vName = e.target.value; document.getElementById("gvLink").textContent = s.vitrine.length ? vitrineLink(s, g.vName) : "Wähle zuerst Karten aus."; });
  document.getElementById("gvKopie").addEventListener("click", async e => { try { await navigator.clipboard.writeText(vitrineLink(gStand(), g.vName)); e.target.textContent = "Kopiert ✓"; } catch { e.target.textContent = "Bitte von Hand kopieren"; } });
  g.inhalt.querySelectorAll(".g-v-wahl").forEach(b => b.addEventListener("click", ev => {
    ev.stopPropagation();
    const st = gStand(), e = {id: b.dataset.id, shiny: !!b.dataset.shiny}, i = st.vitrine.findIndex(v => v.id === e.id && !!v.shiny === e.shiny);
    if (i >= 0) st.vitrine.splice(i, 1); else if (st.vitrine.length < VITRINE_MAX) st.vitrine.push(e); else return;
    gSpeichern(st); neu();
  }));
  g.inhalt.querySelectorAll("[data-raus]").forEach(b => b.addEventListener("click", ev => {
    ev.stopPropagation(); const st = gStand(); st.vitrine.splice(+b.dataset.raus, 1); gSpeichern(st); neu();
  }));
}
// Fremde Vitrine aus dem Link anzeigen
function vitrineAusLink() {
  const m = location.hash.match(/^#vitrine=([0-9a-z.]*)(?:&von=(.*))?$/i);
  if (!m) return null;
  let von = ""; try { von = decodeURIComponent(m[2] || "").slice(0, 24); } catch {}
  const karten = m[1].split(".").filter(Boolean).slice(0, VITRINE_MAX).map(t => {
    const shiny = t.endsWith("s") && !g.nachHash[t] && g.nachHash[t.slice(0, -1)];
    const k = shiny ? g.nachHash[t.slice(0, -1)] : g.nachHash[t];
    return k ? {k, shiny: !!shiny} : null;
  }).filter(Boolean);
  return {von, karten};
}
function gVitrineAnsehen() {
  const v = vitrineAusLink();
  g.el.querySelectorAll(".g-tabs button").forEach(b => b.setAttribute("aria-selected", "false"));
  if (!v || !v.karten.length) { g.inhalt.innerHTML = '<p class="info" style="text-align:center">Diese Vitrine ist leer oder der Link ist kaputt.</p>'; return; }
  g.inhalt.innerHTML = `<div class="g-vitrine">
    <h3 class="g-v-titel">${v.von ? `Vitrine von ${esc(v.von)}` : "Eine geteilte Vitrine"}</h3>
    <div class="g-vitrine-reihe ansehen">${v.karten.map(({k, shiny}) => karteHTML(k, {shiny})).join("")}</div>
    <div class="g-knoepfe" style="margin-top:22px"><button type="button" id="gvSelbst">Selbst Karten sammeln</button></div>
  </div>`;
  document.getElementById("gvSelbst").addEventListener("click", () => { history.replaceState(null, "", location.pathname); gTab("pack"); });
}

async function gachaOeffnen(tab) {
  menuZu();
  g.el.classList.add("offen"); document.body.style.overflow = "hidden";
  g.inhalt.innerHTML = '<p class="info" style="text-align:center">Lädt …</p>';
  await gLaden();
  if (g.karten.length < PACK_KARTEN) { g.inhalt.innerHTML = '<p class="info" style="text-align:center">Noch keine Karten – die GitHub Action muss erst einmal laufen.</p>'; g.leiste.innerHTML = ""; return; }
  gTab(tab);
}
function gTab(tab) {
  g.tab = tab;
  g.el.querySelectorAll(".g-tabs button[data-tab]").forEach(b => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
  const aktiv = g.el.querySelector(`.g-tabs button[data-tab="${tab}"]`), nn = document.getElementById("gNavName");
  if (nn) nn.textContent = aktiv ? aktiv.textContent.replace(/^\S+\s/, "") : "Bereiche";
  g.el.querySelector(".g-nav")?.classList.remove("auf"); document.getElementById("gNavAuf")?.setAttribute("aria-expanded", "false");
  gLeisteZeigen();
  const ansicht = ({pack: gPackZeigen, album: gAlbumZeigen, tausch: gTauschZeigen, futter: gFutterZeigen, opfer: gOpferZeigen, sets: gSetsZeigen, vitrine: gVitrineZeigen, ansehen: gVitrineAnsehen, rang: gRangZeigen, stile: gStileZeigen, freunde: typeof gFreundeZeigen === "function" ? gFreundeZeigen : null, profil: typeof gProfilZeigen === "function" ? gProfilZeigen : null,
    skills: gSkillsZeigen, halde: gHaldeZeigen,
    konto: typeof kontoZeigen === "function" ? kontoZeigen : null, spieler: typeof kontoSpielerZeigen === "function" ? kontoSpielerZeigen : null})[tab];
  if (ansicht) ansicht();
  else g.inhalt.innerHTML = '<p class="info" style="text-align:center">Dieser Bereich konnte nicht geladen werden. Bitte lade die Seite neu (Strg + F5).</p>';
}
if (/^#vitrine=/.test(location.hash)) gachaOeffnen("ansehen");
addEventListener("hashchange", () => { if (/^#vitrine=/.test(location.hash)) gachaOeffnen("ansehen"); });
g.el.querySelector(".g-tabs").addEventListener("click", e => {
  if (e.target.closest("#gNavAuf")) { const n = g.el.querySelector(".g-nav"), auf = n.classList.toggle("auf"); e.target.closest("#gNavAuf").setAttribute("aria-expanded", String(auf)); return; }
  if (e.target.closest("[data-gduell]")) { gZu(); duellOeffnen(); return; }
  if (e.target.closest("[data-gschach]")) { gZu(); schachOeffnen(); return; }
  const b = e.target.closest("button[data-tab]"); if (b && g.karten) gTab(b.dataset.tab);
});
menu.addEventListener("click", e => { const b = e.target.closest("button[data-gacha]"); if (b) gachaOeffnen(b.dataset.gacha); });
const gZu = () => { g.el.classList.remove("offen"); document.body.style.overflow = ""; };
document.getElementById("gZu").addEventListener("click", () => { gZu(); burger.focus(); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && g.el.classList.contains("offen")) gZu(); });
// Katze füttern: Karten gegen Sternenstaub
// Ausgeglichen: Doppelte geben schon beim Ziehen Sternenstaub, Füttern gibt nur noch etwas dazu – und höchstens FUTTER_TAG pro Tag
// Werte (mit Skilltree-Boni) kommen aus gacha-fortschritt.js: futterWert(r, st), futterTag(st)
const futterHeuteTag = () => new Date().toLocaleDateString("de-DE");
const futterRest = s => { const t = futterTag(s); return s.futterHeute?.tag === futterHeuteTag() ? Math.max(0, t - s.futterHeute.staub) : t; };
const futterBuchen = (s, n) => { if (s.futterHeute?.tag !== futterHeuteTag()) s.futterHeute = {tag: futterHeuteTag(), staub: 0}; s.futterHeute.staub += n; };
// Eine Karte verfüttern: Sternenstaub gutschreiben (mit Nachkommastellen), Hunger buchen, Morgen-Schnurren beachten
function fuettern(st, k) {
  const w = futterWert(k.r, st); let extra = 0;
  if (skillWert(st, "schnurr") > 1 && st.schnurrTag !== futterHeuteTag()) { st.schnurrTag = futterHeuteTag(); extra = w * 2; }
  futterBuchen(st, w); st.gefuettert = (st.gefuettert || 0) + 1;
  if (typeof gmMerken === "function") gmMerken(w);   // zählt fürs Gemeinschaftsziel
  staubDazu(st, w + extra);
  return w + extra;
}
const fz = v => fzahl(v);
const KATZE_SAGT = {
  mythisch: ["…!!! Die Katze starrt dich an, als hättest du ihr ein Heiligtum geopfert.", "Die Katze wird kurz zu einer Göttin."],
  legendaer: ["Die Katze schnurrt so laut, dass der Bildschirm vibriert.", "Ein Festmahl! Die Katze rollt sich zufrieden zusammen."],
  episch: ["Mrrrp! Die Katze ist sehr zufrieden.", "Die Katze leckt sich genüsslich die Pfote."],
  selten: ["Die Katze nickt anerkennend.", "Nom nom. Gar nicht schlecht."],
  ungewoehnlich: ["Die Katze frisst es. Ohne große Begeisterung.", "Mhm. Geht so."],
  gewoehnlich: ["Die Katze gähnt und frisst es trotzdem.", "…mampf."],
  muell: ["Die Katze LIEBT Müll! Bonus-Sternenstaub! 🗑️", "Endlich etwas Ehrliches. Die Katze ist begeistert."]
};
const KATZE_BILD = "katze.png";
// Festmahl-Animation (eigene Datei, wird erst beim ersten Füttern geladen; abschaltbar)
const katzeFilmAn = () => { try { return localStorage.getItem("katzeFilm") !== "aus"; } catch { return true; } };
// CSS und Skript parallel laden; passiert schon beim Öffnen des Futter-Tabs (danach startet der Film ohne Wartezeit)
let katzeFilmLadung = null;
function katzeFilmVorladen() {
  return katzeFilmLadung ??= Promise.all([
    new Promise(ok => { const l = document.createElement("link"); l.id = "kfCss"; l.rel = "stylesheet"; l.href = `css/katzenfilm.css${LADER_V ? "?v=" + LADER_V : ""}`; l.onload = l.onerror = ok; document.head.append(l); }),
    skriptLaden("katzenfilm")
  ]).then(() => { (window.requestIdleCallback || (f => setTimeout(f, 200)))(() => window.katzenFilmVorbereiten?.()); })
    .catch(e => { katzeFilmLadung = null; throw e; });
}
async function katzeFilmZeigen(daten, fertig) {
  try { await katzeFilmVorladen(); } catch { return fertig(); }
  if (typeof window.katzenFilm !== "function") return fertig();
  window.katzenFilm(daten, fertig);
}
function gFutterZeigen(nachricht) {
  if (katzeFilmAn() && !matchMedia("(prefers-reduced-motion: reduce)").matches) katzeFilmVorladen().catch(() => {});
  const s = gStand();
  const nurDoppelt = g.nurDoppelt ?? true;
  const besitz = g.karten.filter(k => normal(s, k.id) > (nurDoppelt ? 1 : 0));
  const rest = futterRest(s), satt = rest <= 0;
  const doppeltWert = Math.round(Math.min(rest, g.karten.reduce((a, k) => a + Math.max(0, normal(s, k.id) - 1) * (k.id === "ORIG:katze" ? 0 : futterWert(k.r, s)), 0)));
  g.inhalt.innerHTML = `<div class="g-futter">
    <div class="g-kater"><div class="g-blase" id="gBlase" role="status">${esc(nachricht || (satt ? "Die Katze ist für heute pappsatt. Komm morgen wieder!" : "Miau? (Die Katze hat Hunger auf Karten.)"))}</div>
      <img src="${KATZE_BILD}" alt="Die Katze" id="gKater">
      <div class="g-satt">Schon ${s.gefuettert || 0} ${(s.gefuettert || 0) === 1 ? "Karte" : "Karten"} gefressen</div>
      <div class="g-hunger"><span style="width:${rest / futterTag(s) * 100}%"></span></div>
      <div class="g-satt">${satt ? "Satt bis morgen" : `Hunger heute: noch ${Math.floor(rest)} von ${futterTag(s)} ✨`}</div>
      ${skillWert(s, "schnurr") > 1 && s.schnurrTag !== futterHeuteTag() ? `<div class="g-satt" style="color:#ffd27a">☀ Morgen-Schnurren: die nächste Karte gibt dreifach!</div>` : ""}
      <div class="g-knoepfe"><button type="button" id="gAlleDoppelt"${doppeltWert ? "" : " disabled"}>Doppelte verfüttern${doppeltWert ? ` (+${doppeltWert} ✨)` : ""}</button></div>
    </div>
    <div>
      <div class="g-futter-kopf"><label><input type="checkbox" id="gNurDoppelt"${nurDoppelt ? " checked" : ""}> Nur doppelte Karten zeigen</label>
        <label><input type="checkbox" id="gFilm"${katzeFilmAn() ? " checked" : ""}> 🎬 Festmahl-Animation</label>
        <span style="color:#99a;font-size:13px">Karte antippen = an die Katze verfüttern</span></div>
      <div class="g-futter-liste">${besitz.map(k => karteHTML(k, {anzahl: s.karten[k.id]}).replace('<b>', `<span class="gk-futter">+${k.id === "ORIG:katze" ? "?" : fz(futterWert(k.r, s))} ✨</span><b>`)).join("")
        || `<p class="info">${nurDoppelt ? "Keine doppelten Karten – öffne mehr Booster!" : "Du hast noch keine Karten."}</p>`}</div>
    </div></div>`;
  document.getElementById("gNurDoppelt").addEventListener("change", e => { g.nurDoppelt = e.target.checked; gFutterZeigen(); });
  document.getElementById("gFilm").addEventListener("change", e => { try { localStorage.setItem("katzeFilm", e.target.checked ? "an" : "aus"); } catch {} });
  document.getElementById("gAlleDoppelt").addEventListener("click", () => {
    const st = gStand(); let plus = 0, n = 0; const gefressen = [], vorher = st.staub;
    // die wertvollsten Doppelten zuerst, bis die Katze satt ist
    for (const k of g.karten.filter(k => k.id !== "ORIG:katze").sort((a, b) => futterWert(b.r, st) - futterWert(a.r, st))) {
      let zuviel = normal(st, k.id) - 1;
      while (zuviel > 0 && futterWert(k.r, st) <= futterRest(st) + 1e-9) { fuettern(st, k); n++; zuviel--; st.karten[k.id]--; gefressen.push(k); }
    }
    if (!n) return;
    plus = st.staub - vorher; gSpeichern(st);
    if (typeof aufgabeMelden === "function") aufgabeMelden("futter", n);
    const danach = () => { gFutterZeigen(`Die Katze hat ${n} ${n === 1 ? "Karte" : "Karten"} auf einmal verschlungen und rollt sich jetzt wie eine Kugel. +${plus} ✨`); plusZeigen(plus); gLeisteZeigen(); };
    if (katzeFilmAn()) katzeFilmZeigen({karten: gefressen.sort(() => Math.random() - .5), plus}, danach); else danach();
  });
  g.inhalt.querySelector(".g-futter-liste").addEventListener("click", e => {
    const el = e.target.closest(".gk"); if (!el) return;
    e.stopPropagation();
    const k = g.nachId[el.dataset.id], st = gStand(); if (!k || normal(st, k.id) < 1) return;
    if (k.id === "ORIG:katze") { document.getElementById("gBlase").textContent = "Die Katze schaut dich entsetzt an. Sie frisst sich doch nicht selbst!"; return; }
    if (futterWert(k.r, st) > futterRest(st) + 1e-9) { document.getElementById("gBlase").textContent = futterRest(st) >= 1 ? `Das ist zu viel! Die Katze schafft heute nur noch ${Math.floor(futterRest(st))} ✨.` : "Die Katze ist für heute pappsatt. Komm morgen wieder!"; return; }
    if (normal(st, k.id) === 1 && !confirmLetzte(el)) return;
    const satz = KATZE_SAGT[k.r][Math.floor(Math.random() * KATZE_SAGT[k.r].length)];
    let wert = 0;
    const danach = () => { gFutterZeigen(`${satz} (+${fz(wert)} ✨)`); document.getElementById("gKater").classList.add("mampf"); plusZeigen(fz(wert)); gLeisteZeigen(); };
    if (katzeFilmAn()) {
      st.karten[k.id]--; if (!st.karten[k.id]) delete st.karten[k.id];
      wert = fuettern(st, k); gSpeichern(st);
      if (typeof aufgabeMelden === "function") aufgabeMelden("futter", 1);
      return katzeFilmZeigen({karten: [k], plus: Math.round(wert)}, danach);
    }
    // Karte fliegt zur Katze
    const kater = document.getElementById("gKater"), von = el.getBoundingClientRect(), nach = kater.getBoundingClientRect();
    const flug = el.cloneNode(true); flug.classList.add("flieg");
    Object.assign(flug.style, {left: von.left + "px", top: von.top + "px"});
    document.body.appendChild(flug);
    requestAnimationFrame(() => Object.assign(flug.style, {left: (nach.left + nach.width / 2 - 75) + "px", top: (nach.top + nach.height / 2 - 113) + "px", transform: "scale(.15) rotate(25deg)", opacity: ".2"}));
    st.karten[k.id]--; if (!st.karten[k.id]) delete st.karten[k.id];
    wert = fuettern(st, k); gSpeichern(st);
    if (typeof aufgabeMelden === "function") aufgabeMelden("futter", 1);
    setTimeout(() => { flug.remove(); danach(); }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 600);
  });
}

// ===== Opferaltar =====
// Erneuerung: 5 Karten einer Seltenheit -> du wählst 1 von 3 zufälligen Karten dieser Seltenheit (nicht die geopferten).
// Aufstieg:   mehrere Karten einer Seltenheit -> du wählst 1 von 3 zufälligen Karten der nächsthöheren Seltenheit.
// Es können auch Karten dabei sein, die man schon hat (sie sind dann in der Auswahl als "hast du" markiert).
// Das Angebot wird vor der Animation gespeichert – neu laden würfelt nicht neu und verliert nichts.
const OPFER_RITUALE = {
  erneuerung: {n: "Erneuerung", i: "🔁", text: r => `Opfere 5 ${R[r].n}-Karten – wähle 1 von ${altarAnzahl(gStand())} anderen ${R[r].n}-Karten.`},
  aufstieg: {n: "Aufstieg", i: "⬆", text: r => OPFER_AUF[r] ? `Opfere ${opferAnzahl("aufstieg", r)} ${R[r].n}-Karten – wähle 1 von ${altarAnzahl(gStand())} ${R[OPFER_AUF[r]].n}-Karten.` : "Mythische Karten können nicht weiter aufsteigen."}
};
const OPFER_AUF = {muell: "ungewoehnlich", gewoehnlich: "ungewoehnlich", ungewoehnlich: "selten", selten: "episch", episch: "legendaer", legendaer: "mythisch"};
const OPFER_KOSTEN = {muell: 5, gewoehnlich: 5, ungewoehnlich: 6, selten: 8, episch: 10, legendaer: 40};
const opferErlaubt = k => k.id !== "ORIG:katze";
const opferAnzahl = (ritual, r) => ritual === "aufstieg" ? (OPFER_KOSTEN[r] ? Math.max(4, OPFER_KOSTEN[r] - skillWert(gStand(), "sparsam")) : 0) : 5;
const opferZiel = (ritual, r) => ritual === "aufstieg" ? OPFER_AUF[r] : r;
function opferAngebot(ritual, r, geopfert = []) {
  const st = gStand(), ziel = opferZiel(ritual, r), anzahl = altarAnzahl(st), vision = skillWert(st, "vision"), segen = skillWert(st, "segen");
  const weg = new Set(geopfert), gewaehlt = [];
  const pool = rr => g.karten.filter(k => opferErlaubt(k) && k.r === rr && !weg.has(k.id) && !gewaehlt.includes(k.id));
  const nimm = l => l.length ? l[Math.floor(Math.random() * l.length)].id : null;
  for (let i = 0; i < anzahl; i++) {
    // Altarsegen: bei der Erneuerung manchmal eine Seltenheit höher (höchstens Legendär)
    let rr = ziel;
    if (ritual === "erneuerung" && segen && Math.random() < segen && OPFER_AUF[ziel] && OPFER_AUF[ziel] !== "mythisch") rr = OPFER_AUF[ziel];
    const p = pool(rr).length ? pool(rr) : pool(ziel).length ? pool(ziel) : g.karten.filter(k => opferErlaubt(k) && k.r === ziel && !gewaehlt.includes(k.id));
    // Neue Visionen: mit etwas Glück eine Karte, die man noch nicht hat
    const neue = p.filter(k => !st.karten[k.id]);
    const id = (vision && neue.length && Math.random() < vision) ? nimm(neue) : nimm(p);
    if (id) gewaehlt.push(id);
  }
  return gewaehlt;
}
function gOpferZeigen(ergebnis) {
  const s = gStand();
  if (s.opferAngebot?.ids?.length) return opferWahlZeigen();
  g.opferRitual ||= "erneuerung";
  g.opferWahl = g.opferWahl && typeof g.opferWahl === "object" ? g.opferWahl : {};
  for (const [id, n] of Object.entries(g.opferWahl)) { const max = normal(s, id); if (max <= 0 || !g.nachId[id]) delete g.opferWahl[id]; else g.opferWahl[id] = Math.min(n, max); }
  const ritual = g.opferRitual, wahl = Object.entries(g.opferWahl).flatMap(([id, n]) => Array(n).fill(id));
  const typ = wahl.length ? g.nachId[wahl[0]].r : (g.opferFilter || "");
  const anzahl = typ ? opferAnzahl(ritual, typ) : (ritual === "aufstieg" ? 0 : 5);
  const ziel = typ ? opferZiel(ritual, typ) : "";
  const neuUebrig = ziel ? g.karten.filter(k => opferErlaubt(k) && k.r === ziel && !s.karten[k.id]).length : 0;
  const moeglich = typ && anzahl && g.karten.some(k => opferErlaubt(k) && k.r === ziel);
  const bereit = moeglich && wahl.length === anzahl;
  const art = g.opferArt || "";
  const artOk = k => !art || (art === "doppelt" ? normal(s, k.id) >= 2 : art === "drei" ? normal(s, k.id) >= 3 : art === "orig" ? k.quelle === "ORIG" : art === "franchise" ? k.quelle !== "ORIG" : true);
  const liste = g.karten.filter(k => opferErlaubt(k) && normal(s, k.id) > 0 && (!typ || k.r === typ) && (ritual !== "aufstieg" || OPFER_AUF[k.r]) && artOk(k) && (!g.opferSuche || k.titel.toLowerCase().includes(g.opferSuche.toLowerCase())))
    .sort((a, b) => R[a.r].i - R[b.r].i || normal(s, b.id) - normal(s, a.id) || a.titel.localeCompare(b.titel));
  const letzte = Object.entries(g.opferWahl).filter(([id, n]) => n >= normal(s, id)).map(([id]) => g.nachId[id].titel);
  const plaetze = Array.from({length: Math.max(anzahl, wahl.length, 5)}, (_, i) => wahl[i]
    ? `<button type="button" class="g-opfer-platz voll" data-raus="${esc(wahl[i])}" aria-label="${esc(g.nachId[wahl[i]].titel)} zurücknehmen"><span class="gk-klein">${karteHTML(g.nachId[wahl[i]])}</span></button>`
    : `<span class="g-opfer-platz" aria-hidden="true"></span>`).join("");
  g.inhalt.innerHTML = `<div class="g-opfer">
    <section class="g-altar${bereit ? " bereit" : ""}" ${typ ? `style="--rc:${R[typ].c}"` : ""}>
      <h3>Opferaltar</h3>
      <div class="op-rituale" role="radiogroup" aria-label="Ritual">${Object.entries(OPFER_RITUALE).map(([k, v]) => `<button type="button" role="radio" aria-checked="${k === ritual}" data-ritual="${k}" class="${k === ritual ? "an" : ""}">${v.i} ${v.n}</button>`).join("")}</div>
      <p class="g-opfer-text">${typ ? OPFER_RITUALE[ritual].text(typ) : ritual === "aufstieg" ? "Opfere mehrere Karten einer Seltenheit und wähle 1 von 3 Karten der nächsthöheren Seltenheit." : "Opfere 5 Karten einer Seltenheit und wähle 1 von 3 anderen Karten dieser Seltenheit."}</p>
      <div class="g-opfer-plaetze">${plaetze}</div>
      <div class="g-opfer-info">${typ ? `<b style="color:${R[typ].c}">${R[typ].n}</b> · ${wahl.length}/${anzahl || "–"}${ziel ? ` · ${neuUebrig ? `noch ${neuUebrig} neue ${R[ziel].n}-Karten` : `alle ${R[ziel].n}-Karten gesammelt`}` : ""}` : "Wähle Karten aus deiner Sammlung."}
        ${letzte.length ? `<br>⚠ Deine letzte: ${letzte.map(esc).join(", ")} – fehlt danach im Album.` : ""}</div>
      <div class="g-knoepfe"><button type="button" id="goOpfern" class="g-opfer-knopf"${bereit ? "" : " disabled"}>🕯 Opfern</button>
        <button type="button" class="grau" id="goAuto"${typ && wahl.length < anzahl ? "" : " disabled"} title="Füllt den Altar mit deinen Doppelten">Mit Doppelten füllen</button>
        <button type="button" class="grau" id="goLeeren"${wahl.length ? "" : " disabled"}>Leeren</button></div>
      <div id="goErgebnis">${ergebnis || ""}</div>
    </section>
    <section>
      <div class="g-filter" style="margin:0 0 8px">
        <select id="goTyp" aria-label="Seltenheit"${wahl.length ? " disabled" : ""}><option value="">Alle Seltenheiten</option>${SELTENHEIT.filter(([k]) => ritual !== "aufstieg" || OPFER_AUF[k]).map(([k, n]) => `<option value="${k}"${typ === k ? " selected" : ""}>${n}</option>`).join("")}</select>
        <select id="goArt" aria-label="Welche Karten zeigen"><option value="">Alle Karten</option><option value="doppelt"${art === "doppelt" ? " selected" : ""}>Nur doppelte (2× und mehr)</option><option value="drei"${art === "drei" ? " selected" : ""}>Nur 3× und mehr</option><option value="orig"${art === "orig" ? " selected" : ""}>Nur Originals</option><option value="franchise"${art === "franchise" ? " selected" : ""}>Nur Franchises</option></select>
        <input id="goSuche" placeholder="Karte suchen …" value="${esc(g.opferSuche || "")}" aria-label="Karte suchen">
      </div>
      <p class="info-text" style="margin:0 0 6px">Karte antippen = auf den Altar legen. Doppelte stehen oben${art ? ` · ${liste.length} ${liste.length === 1 ? "Karte" : "Karten"}` : ""}. Shiny-Karten und die Katze können nicht geopfert werden.</p>
      <div class="g-tausch-karten" id="goKarten" style="max-height:460px">${liste.map(k => { const rest = normal(s, k.id) - (g.opferWahl[k.id] || 0);
        return `<button type="button" data-id="${esc(k.id)}" ${rest <= 0 || (anzahl && wahl.length >= anzahl) ? "disabled" : ""} aria-label="${esc(k.titel)} opfern (${rest}× übrig)"><span class="gk-klein">${karteHTML(k, {anzahl: rest})}</span></button>`; }).join("")
        || '<p class="info">Keine passenden Karten.</p>'}</div>
    </section></div>`;
  g.inhalt.querySelector("#goKarten").addEventListener("click", e => {
    const b = e.target.closest("button[data-id]"); if (!b || b.disabled) return;
    const id = b.dataset.id, k = g.nachId[id], st = gStand(), n = opferAnzahl(ritual, k.r);
    const summe = Object.values(g.opferWahl).reduce((a, x) => a + x, 0);
    if (!n || summe >= n || (typ && k.r !== typ) || (g.opferWahl[id] || 0) >= normal(st, id)) return;
    g.opferWahl[id] = (g.opferWahl[id] || 0) + 1; gOpferZeigen();
  });
  g.inhalt.querySelectorAll("[data-raus]").forEach(b => b.addEventListener("click", () => { const id = b.dataset.raus; if (--g.opferWahl[id] <= 0) delete g.opferWahl[id]; gOpferZeigen(); }));
  g.inhalt.querySelectorAll("[data-ritual]").forEach(b => b.addEventListener("click", () => { g.opferRitual = b.dataset.ritual; g.opferWahl = {}; g.opferFilter = ""; gOpferZeigen(); }));
  document.getElementById("goLeeren").addEventListener("click", () => { g.opferWahl = {}; gOpferZeigen(); });
  document.getElementById("goAuto").addEventListener("click", () => {   // Doppelte zuerst, die häufigsten zuerst – nie die letzte Karte
    const st = gStand();
    for (const k of g.karten.filter(k => opferErlaubt(k) && k.r === typ).sort((a, b) => normal(st, b.id) - normal(st, a.id))) {
      while (Object.values(g.opferWahl).reduce((a, x) => a + x, 0) < anzahl && normal(st, k.id) - (g.opferWahl[k.id] || 0) > 1) g.opferWahl[k.id] = (g.opferWahl[k.id] || 0) + 1;
    }
    gOpferZeigen();
  });
  document.getElementById("goTyp").addEventListener("change", e => { g.opferFilter = e.target.value; gOpferZeigen(); });
  document.getElementById("goArt").addEventListener("change", e => { g.opferArt = e.target.value; gOpferZeigen(); });
  const suche = document.getElementById("goSuche");
  suche.addEventListener("input", () => { g.opferSuche = suche.value; const pos = suche.selectionStart; gOpferZeigen(); const n = document.getElementById("goSuche"); n.focus(); n.setSelectionRange(pos, pos); });
  document.getElementById("goOpfern").addEventListener("click", () => opfern(ritual, typ));
}
function opfern(ritual, typ) {
  const st = gStand(), wahl = Object.entries(g.opferWahl), n = opferAnzahl(ritual, typ);
  if (!n || wahl.reduce((a, [, x]) => a + x, 0) !== n || wahl.some(([id, x]) => g.nachId[id]?.r !== typ || normal(st, id) < x)) return;
  const geopfert = wahl.flatMap(([id, x]) => Array(x).fill(id));
  for (const [id, x] of wahl) { st.karten[id] -= x; if (st.karten[id] <= 0) delete st.karten[id]; }
  const ids = opferAngebot(ritual, typ, geopfert);
  if (!ids.length) return;
  st.opferAngebot = {ids, ritual, von: typ, zeit: Date.now()}; st.geopfert = (st.geopfert || 0) + n;
  gSpeichern(st); g.opferWahl = {}; gLeisteZeigen();
  if (typeof aufgabeMelden === "function") aufgabeMelden("opfer", 1);
  opferFilm(geopfert, typ, () => opferWahlZeigen(true));
}

// ----- Opfer-Film: verlassene Ruine bei Kerzenlicht. Die Karten schweben senkrecht über dem Altar und verbrennen
// einzeln, während die Kamera seitlich an ihnen vorbeifährt. Ihre Glut zeichnet einen Magiekreis auf den Altar,
// aus dem am Ende die neuen Karten aufsteigen. Alles echtes CSS-3D, die Kamera wird pro Bild gesetzt. -----
function opferFilm(ids, typ, fertig) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return fertig();
  const n = ids.length, S = 112, L = (n - 1) * S, kx = i => i * S - L / 2;
  const zuf = (a, b) => a + Math.random() * (b - a), r1 = v => Math.round(v * 10) / 10;
  const T0 = 1.6, DT = .36, BD = 1.05, TB = T0 + (n - 1) * DT + BD, ENDE = TB + 3.1;
  const KARTE_Y = -262, ALTAR_O = -125;                          // Höhe der Karten / Oberkante Altar (y zeigt nach unten)

  // ---- Bausteine ----
  const fl = (w, h, tr, c, innen = "") => `<i class="op-f ${c}" style="width:${w}px;height:${h}px;margin:${-h / 2}px 0 0 ${-w / 2}px;transform:${tr}">${innen}</i>`;
  // Quader aus einzelnen Flächen. Die Kamera bleibt immer vor der Szene, daher meist ohne Rückseite (weniger Ebenen = flüssiger)
  const box = (x, y, z, w, h, d, c = "", rot = "", seiten = "vso", oben = "") =>
    `<div class="op-g ${c}" style="transform:translate3d(${r1(x)}px,${r1(y)}px,${r1(z)}px) ${rot}">`
    + (seiten.includes("v") ? fl(w, h, `translateZ(${d / 2}px)`, "f-v") : "") + (seiten.includes("h") ? fl(w, h, `translateZ(${-d / 2}px) rotateY(180deg)`, "f-h") : "")
    + (seiten.includes("s") ? fl(d, h, `translateX(${w / 2}px) rotateY(90deg)`, "f-s") + fl(d, h, `translateX(${-w / 2}px) rotateY(-90deg)`, "f-s") : "")
    + (seiten.includes("o") ? fl(w, d, `translateY(${-h / 2}px) rotateX(90deg)`, "f-o", oben) : "") + `</div>`;
  const bodenFl = [], altarFl = [];
  const licht = (x, y, z, w) => { const b = y === 0 ? 2 : 1;   // der Boden ist in halber Auflösung gezeichnet (und doppelt skaliert)
    (b === 2 ? bodenFl : altarFl).push(`<i class="op-licht" style="--w:${w / b}px;--d:${zuf(-2, 0).toFixed(2)}s;left:${r1(x / b)}px;top:${r1(z / b)}px"></i>`); return ""; };
  // Kerze = eine Fläche, die sich zur Kamera dreht (runder Körper durch Schattierung, Flamme mit Schein darüber)
  const kerze = (x, y, z, h) => { const w = r1(zuf(9, 15));
    return `<div class="op-kz" style="height:${h + 78}px;margin-top:${-h - 78}px;transform:translate3d(${r1(x)}px,${y}px,${r1(z)}px);--d:${zuf(-1, 0).toFixed(2)}s">`
      + `<i class="op-kz-k" style="width:${w}px;height:${h}px;left:${35 - w / 2}px"></i><i class="op-kz-fl" style="bottom:${h - 3}px"><b></b></i></div>`; };
  const gruppe = (x, y, z, anz, hMin, hMax, streu) => Array.from({length: anz}, () => kerze(x + zuf(-streu, streu), y, z + zuf(-streu * .6, streu * .6), Math.round(zuf(hMin, hMax)))).join("") + licht(x, y, z, 260 + anz * 30);

  // ---- Ruine: Boden, Rückwand mit Bogenfenstern und Mondlicht, Säulen (teils zerbrochen), Trümmer, Nebel ----
  const zacken = Array.from({length: 37}, (_, i) => `${(i / 36 * 100).toFixed(1)}% ${(i % 2 ? zuf(4, 26) : zuf(0, 12)).toFixed(1)}%`).join(",");
  const fenster = [-1260, -840, -420, 0, 420, 840, 1260].map((x, i) => `<span class="op-fenster${i === 5 ? " mond" : ""}" style="left:${(1800 + x - 70) / 2}px"></span>`).join("");
  const strahlen = [-1260, -840, 840, 1260].map(x => `<i class="op-strahl" style="transform:translate3d(${x}px,-560px,-710px) rotateX(56deg) scale(2)"></i>`).join("");
  const AB = Math.max(560, L + 220);                              // Länge des Altars
  let saeulen = "", truemmer = "", kerzen = "";
  for (let x = -1500, i = 0; x <= 1500; x += 375, i++) {
    const z = -470 + (i % 2) * 40, ganz = i % 3 === 1, h = ganz ? 640 : Math.round(zuf(170, 430));
    saeulen += box(x, -12, z, 100, 24, 100, "sockel") + box(x, -24 - h / 2, z, 70, h, 70, "saeule", "", ganz ? "vs" : "vso");
    if (ganz) saeulen += box(x, -24 - h - 16, z, 104, 32, 104, "sockel", "", "vs");
    else {
      saeulen += box(x + zuf(-6, 6), -24 - h - 14, z, 62, 26, 62, "saeule", `rotateZ(${zuf(-25, 25).toFixed(0)}deg) rotateX(${zuf(-20, 20).toFixed(0)}deg)`);
      truemmer += box(x + zuf(60, 140) * (Math.random() < .5 ? -1 : 1), -35, z + zuf(70, 160), 70, zuf(110, 190), 70, "saeule", `rotateZ(90deg) rotateX(${zuf(0, 180).toFixed(0)}deg)`, "vsh");
    }
    if (i % 2 === 0) kerzen += gruppe(x + 60, 0, z + 90, 3, 22, 58, 26);
  }
  for (let i = 0, x, z; i < 9; i++) {
    do { x = zuf(-1500, 1500); z = zuf(-380, 200); } while (Math.abs(x) < AB / 2 + 140 && z > -230);   // nicht im/am Altar
    const s = zuf(14, 42); truemmer += box(x, -s / 2, z, s * zuf(1, 1.8), s, s * zuf(.8, 1.4), "stein", `rotateY(${zuf(0, 90).toFixed(0)}deg) rotateZ(${zuf(-12, 12).toFixed(0)}deg)`); }
  for (const x of [-1350, -760, 760, 1350]) kerzen += gruppe(x, 0, 120 + zuf(-40, 40), 3, 18, 64, 34);

  // ---- Altar: langer Steinblock, Kerzen an den Rändern, Magiekreis in der Mitte ----
  for (let x = -AB / 2 + 34; x <= AB / 2 - 30; x += zuf(90, 140)) {
    if (Math.abs(x) < 150) continue;
    kerzen += kerze(x, ALTAR_O, 112 + zuf(-6, 6), Math.round(zuf(18, 46))) + (Math.random() < .45 ? kerze(x + zuf(-14, 14), ALTAR_O, -110 + zuf(-6, 6), Math.round(zuf(24, 60))) : "");
    kerzen += licht(x, ALTAR_O, 0, 200);
  }
  for (const s of [-1, 1]) kerzen += gruppe(s * (AB / 2 + 70), 0, 150, 4, 30, 90, 30);

  // Magiekreis als SVG: jede Linie wird nach und nach "gezeichnet"
  const kreisPfad = r => `M0 ${-r}A${r} ${r} 0 1 1 0 ${r}A${r} ${r} 0 1 1 0 ${-r}`;
  const vieleck = (r, k, start) => "M" + Array.from({length: k}, (_, i) => { const a = start + i / k * Math.PI * 2; return `${r1(Math.sin(a) * r)} ${r1(-Math.cos(a) * r)}`; }).join("L") + "Z";
  const linien = [[kreisPfad(97), 0], [kreisPfad(80), .07], [vieleck(78, 3, 0), .24], [vieleck(78, 3, Math.PI), .34], [kreisPfad(46), .46], [vieleck(46, 6, Math.PI / 6), .55], [kreisPfad(20), .66], [vieleck(20, 4, 0), .74], [kreisPfad(6), .82]];
  const rune = () => { const p = [`M0 -5V5`]; for (let j = 0, m = 1 + (Math.random() * 2 | 0); j < m; j++) { const y = r1(zuf(-5, 3)), s = Math.random() < .5 ? -1 : 1; p.push(Math.random() < .5 ? `M0 ${y}L${s * 3.5} ${r1(y + zuf(1.5, 3.5))}` : `M${s * 3.5} ${y}L0 ${r1(y + 3)}L${-s * 3.5} ${r1(y + 6)}`); } return p.join(""); };
  const runen = Array.from({length: 18}, (_, j) => `<path class="op-rn" data-s="${(.1 + j / 18 * .62).toFixed(3)}" d="${rune()}" transform="rotate(${j * 20}) translate(0 -88.5)"/>`).join("");
  const kreis = `<div class="op-mk"><svg viewBox="-100 -100 200 200"><g class="op-mk-a">${linien.slice(0, 2).map(([d, s]) => `<path class="op-z" pathLength="1" data-s="${s}" d="${d}"/>`).join("")}${runen}</g>`
    + `<g class="op-mk-b">${linien.slice(2).map(([d, s]) => `<path class="op-z" pathLength="1" data-s="${s}" d="${d}"/>`).join("")}</g></svg></div>`
    + `<i class="op-mk-licht"></i>` + ids.map((_, i) => `<i class="op-klicht" style="left:${kx(i)}px"></i>`).join("");
  // Oberseite des Altars: Magiekreis, Kerzenlicht und Feuerschein liegen direkt in der Steinplatte
  const altar = box(0, -55, 0, AB, 110, 230, "altar", "", "vs")
    + box(0, ALTAR_O + 10, 0, AB + 34, 20, 270, "altar platte", "", "vso", `<span class="op-flaeche" style="left:${(AB + 34) / 2}px;top:135px">${altarFl.join("")}${kreis}</span>`)
    + box(-AB / 2 + 30, -8, 0, 90, 16, 290, "sockel", "", "vs") + box(AB / 2 - 30, -8, 0, 90, 16, 290, "sockel", "", "vs")
    + `<i class="op-saeule"></i>` + [0, 1, 2].map(() => `<i class="op-nk"></i>`).join("");

  // ---- Die geopferten Karten ----
  const karten = ids.map((id, i) => { const k = g.nachId[id] || {};
    return `<div class="op-kk" style="transform:translate3d(${kx(i)}px,${KARTE_Y}px,${i % 2 ? -30 : 0}px);--rc:${(R[k.r] || R[typ]).c}">`
      + `<div class="op-k" style="--d:${(-i * .73).toFixed(2)}s"><div class="op-kbild">${k.bild ? `<img src="${esc(k.bild)}" alt="" decoding="async">` : `<b>${esc(k.titel || "")}</b>`}<i class="op-kohle"></i></div>`
      + `<div class="op-zone"><i class="op-brand"></i>${Array.from({length: 7}, (_, j) => { const w = Math.round(zuf(9, 17)), h = Math.round(zuf(16, 34));
          return `<i class="op-zunge" style="left:${Math.round(16 + j * 12 + zuf(-4, 4) - w / 2)}px;width:${w}px;height:${h}px;--d:${zuf(-.3, 0).toFixed(2)}s"><b></b></i>`; }).join("")}</div></div></div>`; }).join("");
  // Brandkante: unregelmäßige Welle als Maske, damit die Karte nicht mit gerader Linie verbrennt
  let welle = "M0 0H100V150";
  for (let x = 100; x >= 0; x -= 4) welle += `L${x} ${(150 + zuf(-7, 7)).toFixed(1)}`;
  const maske = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 300" preserveAspectRatio="none"><filter id="b"><feGaussianBlur stdDeviation="1.4"/></filter><path filter="url(#b)" d="${welle}Z"/></svg>`)}")`;
  const staub = Array.from({length: 30}, () => `<i style="left:${zuf(0, 100).toFixed(1)}%;top:${zuf(0, 100).toFixed(1)}%;--t:${zuf(9, 18).toFixed(1)}s;--d:${zuf(-18, 0).toFixed(1)}s"></i>`).join("");

  const el = document.createElement("div");
  el.className = "op-film"; el.style.setProperty("--rc", R[typ].c); el.style.setProperty("--bm", maske);
  el.innerHTML = `<div class="op-kamera"><div class="op-welt"><i class="op-boden"><span class="op-flaeche" style="left:900px;top:710px">${bodenFl.join("")}</span></i><div class="op-wand" style="clip-path:polygon(${zacken},100% 100%,0 100%)">${fenster}</div>${strahlen}
      ${saeulen}${truemmer}${altar}${kerzen}${karten}<i class="op-nebel"></i></div></div>
    <div class="op-staub">${staub}</div><div class="op-vign"></div><div class="op-blitz"></div><button type="button" class="op-weiter">Überspringen ›</button>`;
  document.body.append(el);
  const welt = el.querySelector(".op-welt"), blitz = el.querySelector(".op-blitz"), mk = el.querySelector(".op-mk"), mkLicht = el.querySelector(".op-mk-licht"), saeule = el.querySelector(".op-saeule");
  const kk = [...el.querySelectorAll(".op-kk")], kteile = kk.map(k => ({k: k.querySelector(".op-k"), bild: k.querySelector(".op-kbild"), kohle: k.querySelector(".op-kohle"), zone: k.querySelector(".op-zone")})), kl2 = [...el.querySelectorAll(".op-klicht")], striche = [...el.querySelectorAll(".op-z")].map(p => [p, +p.dataset.s]), rn = [...el.querySelectorAll(".op-rn")].map(p => [p, +p.dataset.s]);
  const neue = [...el.querySelectorAll(".op-nk")], zustand = kk.map(() => 0);
  // Stil nur setzen, wenn sich der Wert ändert (spart Neuberechnungen)
  const alt = new Map(), setze = (e, k, v) => { const m = alt.get(e) || (alt.set(e, {}), alt.get(e)); if (m[k] === v) return; m[k] = v; k.startsWith("--") ? e.style.setProperty(k, v) : e.style[k] = v; };
  const zurKamera = [...el.querySelectorAll(".op-kz, .op-saeule")].map(e => [e, e.style.transform || "translateY(-134px)"]);

  // Glut: steigt auf, ein Teil fliegt in den Kreis und "füttert" ihn
  const glut = i => {
    let h = ""; const x = kx(i);
    for (let j = 0; j < 8; j++) {
      const inKreis = j < 3, sx = x + zuf(-38, 38), sy = KARTE_Y + zuf(-50, 60), sz = zuf(-6, 6);
      const [dx, dy, dz] = inKreis ? [-sx + zuf(-60, 60), ALTAR_O - 2 - sy, zuf(-60, 60) - sz] : [zuf(-50, 50), -zuf(140, 320), zuf(-40, 60)];
      h += `<i class="op-glut${inKreis ? " mg" : ""}" style="--x:${r1(sx)}px;--y:${r1(sy)}px;--z:${r1(sz)}px;--dx:${r1(dx)}px;--dy:${r1(dy)}px;--dz:${r1(dz)}px;--t:${zuf(inKreis ? 1 : 1.4, inKreis ? 1.5 : 2.6).toFixed(2)}s;--w:${zuf(0, .4).toFixed(2)}s"></i>`;
    }
    welt.insertAdjacentHTML("beforeend", h);
    const neu = [...welt.querySelectorAll(".op-glut:not(.da)")]; neu.forEach(e => e.classList.add("da"));
    setTimeout(() => neu.forEach(e => e.remove()), 3200);
  };

  // ---- Kamera ----
  const P = Math.round(Math.min(800, Math.max(380, innerWidth * .9))), lerp = (a, b, f) => a + (b - a) * f, kl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const nah = innerWidth < 700 ? .8 : 1;                         // auf dem Handy etwas näher ran
  const ziel = t => {
    if (t < T0 - .8) return [[kx(0) - 330, -320, 600], [kx(0) - 40, -235, 0]];
    if (t < TB - .25) {
      const x = kl((t - T0) / DT + .55, -1.2, n - 1 + .3) * S - L / 2;
      return [[x - 120 * nah, -238, 455 * nah], [x + 55, -228, 0]];
    }
    return [[0, -600, 345], [0, t > TB + .95 ? -250 : -128, 0]];
  };
  let cam = [kx(0) - 860, -430, 620], blick = [kx(0) - 380, -200, 0], start = null, vorher = 0, raf = 0, zu = false;
  const bild = jetzt => {
    if (zu) return;
    if (start === null) start = vorher = jetzt;
    const t = (jetzt - start) / 1000, dt = Math.min(.05, (jetzt - vorher) / 1000); vorher = jetzt;
    const [zp, zb] = ziel(t), fp = 1 - Math.exp(-dt * (t > TB - .25 ? 1.7 : 2.6)), fb = 1 - Math.exp(-dt * 3.2);
    cam = cam.map((v, i) => lerp(v, zp[i], fp)); blick = blick.map((v, i) => lerp(v, zb[i], fb));
    const wx = Math.sin(t * 1.3) * 4, wy = Math.sin(t * 1.9 + 1) * 3;           // leichtes Schwanken wie aus der Hand
    const dx = blick[0] - cam[0], dy = blick[1] - cam[1], dz = blick[2] - cam[2];
    const yaw = Math.atan2(dx, -dz), pitch = Math.atan2(-dy, Math.hypot(dx, dz));
    welt.style.transform = `translateZ(${P}px) rotateX(${pitch.toFixed(4)}rad) rotateY(${yaw.toFixed(4)}rad) translate3d(${(-cam[0] - wx).toFixed(1)}px,${(-cam[1] - wy).toFixed(1)}px,${(-cam[2]).toFixed(1)}px)`;
    // Kerzen und Lichtsäule zur Kamera drehen (direkt pro Element: eine geerbte Variable würde jedes Bild alle Elemente neu berechnen)
    const dreh = ` rotateY(${(-yaw).toFixed(3)}rad)`;
    for (const [e, basis] of zurKamera) setze(e, "transform", basis + dreh);
    // Karten: erst aufglühen, dann von unten nach oben verbrennen
    let summe = 0;
    kk.forEach((k, i) => {
      const ts = T0 + i * DT, p = kl((t - ts) / BD), v = kl((t - ts + .55) / .55);
      summe += p;
      const tl = kteile[i], y = (124 * (1 - (p * 1.16 - .08))).toFixed(1);   // Höhe der Brandkante in der Karte
      if (p > 0 && p < 1) {
        setze(tl.bild, "webkitMaskPosition", `0 ${(y - 186).toFixed(1)}px`); setze(tl.bild, "maskPosition", `0 ${(y - 186).toFixed(1)}px`);
        setze(tl.kohle, "transform", `translateY(${(y - 44).toFixed(1)}px)`); setze(tl.zone, "transform", `translateY(${y}px)`);
      }
      setze(tl.zone, "opacity", p > 0 && p < 1 ? kl((1 - p) * 9).toFixed(2) : "0");
      setze(tl.k, "--ga", (p >= 1 ? 0 : p > 0 ? .55 : v * .45).toFixed(2));
      if (p >= 1) setze(tl.bild, "visibility", "hidden");
      if (p > 0 && zustand[i] === 0) { zustand[i] = 1; k.classList.add("brennt"); kl2[i].classList.add("an"); glut(i); }
      if (p >= 1 && zustand[i] === 1) { zustand[i] = 2; k.classList.replace("brennt", "asche"); kl2[i].classList.remove("an"); }
    });
    // Magiekreis wächst mit jeder verbrannten Karte, danach läuft er voll
    const fort = Math.max(summe / n, kl((t - TB + .2) / .8) ) * 1.15;
    for (const [p, s] of striche) setze(p, "strokeDashoffset", (1 - kl((fort - s) / .3)).toFixed(3));
    for (const [p, s] of rn) if (fort > s && !p.classList.contains("an")) p.classList.add("an");
    setze(mkLicht, "opacity", kl(fort * .7 + kl((t - TB) / .6) * .5, 0, 1).toFixed(2));
    if (t > TB + .1) mk.classList.add("voll");
    setze(saeule, "display", t > TB + .45 ? "block" : "none");
    setze(saeule, "opacity", (kl((t - TB - .5) / .7) * (1 - .4 * kl((t - TB - 1.8) / 1))).toFixed(2));
    // Drei neue (verdeckte) Karten steigen aus dem Kreis
    neue.forEach((nk, i) => {
      const f = kl((t - TB - .9 - i * .12) / 1.2), e = 1 - (1 - f) ** 3;
      if (f <= 0) return;
      setze(nk, "opacity", kl(f * 3).toFixed(2));
      setze(nk, "transform", `translate3d(${((i - 1) * 105 * e).toFixed(1)}px,${(ALTAR_O - 30 - 190 * e).toFixed(1)}px,${(20 * e).toFixed(1)}px) rotateY(${((1 - e) * 540 + (i - 1) * -12 * e).toFixed(1)}deg) scale(${(.4 + .6 * e).toFixed(3)})`);
    });
    setze(blitz, "opacity", kl((t - TB - 2.45) / .45).toFixed(2));
    if (t >= ENDE) return ende();
    raf = requestAnimationFrame(bild);
  };
  const ende = () => { if (zu) return; zu = true; cancelAnimationFrame(raf); el.classList.add("weg"); setTimeout(() => el.remove(), 400); fertig(); };
  el.querySelector(".op-weiter").addEventListener("click", ende);
  el.querySelector(".op-kamera").style.perspective = P + "px";
  raf = requestAnimationFrame(bild);
}
// Auswahl: 3 verdeckte Karten drehen sich um, eine darf man nehmen
function opferWahlZeigen(neu) {
  const st = gStand(), a = st.opferAngebot; if (!a?.ids?.length) return gOpferZeigen();
  const karten = a.ids.map(id => g.nachId[id]).filter(Boolean);
  g.inhalt.innerHTML = `<div class="op-wahl" style="--rc:${R[karten[0]?.r || "selten"].c}">
    <h3>Der Altar bietet dir an</h3><p class="info-text">Wähle eine Karte – die anderen verglühen.</p>
    <div class="op-wahl-karten">${karten.map((k, i) => `<button type="button" class="op-wahl-karte${neu ? " dreht" : ""}" style="--d:${(i * .25).toFixed(2)}s" data-nimm="${esc(k.id)}" aria-label="${esc(k.titel)} nehmen">
      <span class="op-rueck"></span><span class="op-vorn">${karteHTML(k)}${st.karten[k.id] ? '<em class="op-hast">hast du schon</em>' : '<em class="op-neu">✦ NEU</em>'}</span></button>`).join("")}</div></div>`;
  g.inhalt.querySelectorAll("[data-nimm]").forEach(b => b.addEventListener("click", () => {
    const s2 = gStand(); if (!s2.opferAngebot?.ids?.includes(b.dataset.nimm)) return;
    const k = g.nachId[b.dataset.nimm], warNeu = !s2.karten[k.id];
    s2.karten[k.id] = (s2.karten[k.id] || 0) + 1; delete s2.opferAngebot; gSpeichern(s2); gLeisteZeigen();
    g.inhalt.querySelectorAll("[data-nimm]").forEach(x => x.classList.add(x === b ? "genommen" : "verglueht"));
    meldung(warNeu ? `„${k.titel}“ ist neu in deinem Album!` : `„${k.titel}“ erhalten (jetzt ${s2.karten[k.id]}×)`, {icon: warNeu ? "✦" : "🃏", farbe: R[k.r].c});
    setTimeout(() => {
      gOpferZeigen(`<div class="g-opfer-ergebnis${warNeu ? " brandneu" : ""}" role="status"><div class="g-opfer-titel">${warNeu ? "✦ NEU IN DEINEM ALBUM ✦" : "Erhalten:"}</div>
        <div class="g-opfer-karte">${karteHTML(k)}</div><p>„${esc(k.titel)}“${warNeu ? " ist jetzt in deinem Album!" : ` – jetzt ${s2.karten[k.id]}× in deinem Album.`}</p></div>`);
      if (warNeu) try { aaWackeln(); } catch {}
    }, 900);
  }));
}

// Letzte Karte: einmal nachfragen (Knopf auf der Karte statt Browser-Dialog)
function confirmLetzte(el) {
  if (el.dataset.sicher) return true;
  el.dataset.sicher = "1";
  const hinweis = el.querySelector(".gk-futter");
  hinweis.textContent = "Letzte! Nochmal tippen"; hinweis.style.color = "#ff8a8a";
  setTimeout(() => { delete el.dataset.sicher; if (hinweis.isConnected) { hinweis.style.color = ""; } }, 3000);
  return false;
}
function plusZeigen(n) {
  if (!n) return;
  const kater = document.getElementById("gKater"); if (!kater) return;
  const r = kater.getBoundingClientRect(), p = document.createElement("div");
  p.className = "g-plus"; p.textContent = `+${n} ✨`;
  Object.assign(p.style, {left: (r.left + r.width / 2 - 40) + "px", top: (r.top + 10) + "px"});
  document.body.appendChild(p); setTimeout(() => p.remove(), 1300);
}

// Karte groß ansehen (Album und aufgedeckte Karten)
const gGross = document.getElementById("gGross");
document.body.appendChild(gGross);   // fest über allem – kein Hochscrollen mehr nötig
gGross.addEventListener("click", e => { if (!e.target.closest("a, .g3d-box")) gGross.hidden = true; });
g.el.addEventListener("click", e => {
  const karte = e.target.closest(".g-album .gk:not(.fehlt), .g-slot.offen .gk, .g-vitrine-reihe.ansehen .gk, .f-vitrine .gk, .g-set-karten .mini[data-id]:not(.fehlt)");
  if (e.target.closest(".g-v-wahl, .g-v-platz")) return;
  if (!karte) return;
  const k = g.nachId[karte.dataset.id]; if (!k) return;
  e.stopPropagation();
  gGross.innerHTML = `<div class="g-gross-inhalt" role="dialog" aria-label="${esc(k.titel)}">${g3dHTML(k, karte.classList.contains("shiny"))}
    <div class="g-gross-text"><b>${esc(k.titel)}</b><span style="color:${R[k.r].c}">${R[k.r].n}</span>
    ${k.text ? `<p>${esc(k.text)}</p>` : ""}
    ${k.staffeln ? `<ul class="g-staffeln">${k.staffeln.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.titel)}</a><span>${s.wert}/10</span></li>`).join("")}</ul>`
      : k.url ? `<a href="${esc(k.url)}" target="_blank" rel="noopener">Ansehen ↗</a>` : ""}
    ${(() => { const st = gStand(), m = karte.closest(".f-vitrine") ? null : gErst(st, k.id); return m == null ? "" : `<span class="g-gross-erst">📅 Zum ersten Mal bekommen: <b>${m ? gErstText(m, true) + " Uhr" : gErstText(0)}</b></span>`; })()}
    <div class="g-gross-duell" id="gGrossDuell"></div>
    <small>Tippen zum Schließen</small></div></div>`;
  gGross.hidden = false;
  g3dStarten(gGross.querySelector(".g3d"));
  if (typeof dDatenLaden === "function") Promise.all([dDatenLaden(), typeof schachLaden === "function" ? schachLaden().catch(() => {}) : null]).then(() => {
    const d = dDef(k.id), box = document.getElementById("gGrossDuell"); if (!box) return;
    const sd = typeof schDef === "function" ? schDef(k.id) : null;
    const wl = sp => `<button type="button" class="g-wiki-link" data-wiki="${sp}" data-wiki-karte="${esc(k.id)}">📖 Im Wiki</button>`;
    box.innerHTML = (d ? `<h4>⚔ Im Kartenduell${d.fx?.length ? wl("duell") : ""}</h4>${dDetailHTML({id: k.id})}` : `<p class="g-gross-kein">Im Kartenduell spielbar ab Seltenheit „Selten“.</p>`)
      + (sd ? `<h4 class="g-gross-schach">${SCH_GLYPH(sd.fig)} Im Schach: ${SCH_FIG[sd.fig].n}${wl("schach")}</h4><b>✦ ${esc(sd.name)}</b><span>${sd.punkte} ${sd.punkte === 1 ? "Punkt" : "Punkte"} in der Aufstellung</span>${sd.fx.map(f => `<p>${esc(schFxText(f))}</p>`).join("")}`
        : typeof schDef === "function" ? `<p class="g-gross-kein">Als Schachfigur spielbar ab Seltenheit „Episch“.</p>` : "");
  });
}, true);
document.addEventListener("keydown", e => { if (e.key === "Escape" && !gGross.hidden) { gGross.hidden = true; e.stopImmediatePropagation(); } }, true);

// ===== 3D-Ansicht: Karte mit der Maus / dem Finger drehen =====
function g3dHTML(k, shiny) {
  const schichten = [-2, -1, 0, 1, 2].map(z => `<i class="g3d-schicht" style="transform:translateZ(${z * .5}px)"></i>`).join("");
  return `<div class="g3d-box"><div class="g3d" tabindex="0" role="img" aria-label="${esc(k.titel)} – ziehen zum Drehen">
      <div class="g3d-karte" style="--rc:${R[k.r].c}">${schichten}
        <div class="g3d-seite g3d-vorne">${karteHTML(k, {shiny})}<i class="g3d-glanz"></i></div>
        <div class="g3d-seite g3d-hinten">${rueckHTML(k.r)}<i class="g3d-glanz"></i></div></div></div>
    <div class="g3d-leiste"><button type="button" data-g3d="umdrehen">↻ Umdrehen</button><small>Ziehen zum Drehen</small></div></div>`;
}
function g3dStarten(el) {
  if (!el) return;
  const karte = el.querySelector(".g3d-karte"), ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const st = {rx: 6, ry: ruhig ? -14 : 196, vx: 0, vy: 0, drag: false, ziel: ruhig ? null : {x: 6, y: -14}, ruhe: performance.now()};
  const zeichnen = t => {
    let ry = st.ry, rx = st.rx;
    if (!st.drag && !st.ziel && !ruhig && Math.abs(st.vy) + Math.abs(st.vx) < .05) {   // leichtes Schweben, wenn nichts passiert
      const a = Math.min(1, (t - st.ruhe) / 1500); ry += Math.sin(t / 1300) * 7 * a; rx += Math.sin(t / 1700) * 3 * a;
    }
    const w = ((ry % 360) + 540) % 360 - 180, vorne = Math.abs(w) < 90, rel = vorne ? w : (w > 0 ? w - 180 : w + 180);
    karte.style.transform = `translate(-50%,-50%) scale(var(--s)) rotateX(${rx}deg) rotateY(${ry}deg)`;
    karte.style.setProperty("--gp", `${50 - rel * 1.1 + rx * .4}%`);
    karte.style.setProperty("--dunkel", Math.min(.45, Math.abs(rel) / 200 + Math.abs(rx) / 300).toFixed(3));
  };
  const schleife = t => {
    if (!el.isConnected || gGross.hidden) return;
    if (st.ziel && !st.drag) {
      st.ry += (st.ziel.y - st.ry) * .11; st.rx += (st.ziel.x - st.rx) * .11;
      if (Math.abs(st.ziel.y - st.ry) < .2 && Math.abs(st.ziel.x - st.rx) < .2) { st.ry = st.ziel.y; st.rx = st.ziel.x; st.ziel = null; st.ruhe = t; }
    } else if (!st.drag && !ruhig) {
      st.ry += st.vy; st.rx = Math.max(-70, Math.min(70, st.rx + st.vx)); st.vy *= .94; st.vx *= .9;
      if (Math.abs(st.vy) + Math.abs(st.vx) < .05 && (st.vy || st.vx)) { st.vy = st.vx = 0; st.ruhe = t; }
    }
    zeichnen(t); requestAnimationFrame(schleife);
  };
  requestAnimationFrame(schleife);
  let px = 0, py = 0;
  el.addEventListener("pointerdown", e => { st.drag = true; st.ziel = null; st.vx = st.vy = 0; px = e.clientX; py = e.clientY; el.setPointerCapture(e.pointerId); el.classList.add("zieht"); });
  el.addEventListener("pointermove", e => {
    if (!st.drag) return;
    const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY;
    st.ry += dx * .55; st.rx = Math.max(-70, Math.min(70, st.rx - dy * .55)); st.vy = dx * .55; st.vx = -dy * .35;
  });
  const los = () => { if (!st.drag) return; st.drag = false; st.ruhe = performance.now(); el.classList.remove("zieht"); if (ruhig) st.vx = st.vy = 0; };
  el.addEventListener("pointerup", los); el.addEventListener("pointercancel", los);
  const umdrehen = () => { st.vx = st.vy = 0; const n = Math.round(st.ry / 180) + 1; st.ziel = {x: 4, y: n * 180 + (n % 2 ? 14 : -14)}; if (ruhig) { st.ry = st.ziel.y; st.rx = st.ziel.x; st.ziel = null; } };
  el.addEventListener("dblclick", umdrehen);
  el.parentElement.querySelector("[data-g3d=umdrehen]").addEventListener("click", umdrehen);
  el.addEventListener("keydown", e => {
    const d = {ArrowLeft: [0, -25], ArrowRight: [0, 25], ArrowUp: [20, 0], ArrowDown: [-20, 0]}[e.key];
    if (d) { e.preventDefault(); st.ziel = {x: Math.max(-70, Math.min(70, (st.ziel?.x ?? st.rx) + d[0])), y: (st.ziel?.y ?? st.ry) + d[1]}; }
    else if (e.key === " " || e.key === "Enter") { e.preventDefault(); umdrehen(); }
  });
  zeichnen(performance.now());
}

// Holo-Glanz folgt der Maus
g.el.addEventListener("pointermove", e => {
  const k = e.target.closest(".gk.r-mythisch,.gk.r-legendaer,.gk.r-episch"); if (!k) return;
  const r = k.getBoundingClientRect();
  k.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100) + "%");
  k.style.setProperty("--my", ((e.clientY - r.top) / r.height * 100) + "%");
});
