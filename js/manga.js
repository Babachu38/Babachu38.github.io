// Animanga-Tab: zweiter Reiter der Startseite (oben neben der Glocke) – Manga UND Anime mit derselben Oberfläche.
// Daten von MyAnimeList (über Jikan, die freie MAL-Schnittstelle). Serien per Ziehen auf „Plan to Read/Watch“ oder „Mein Regal“ legen,
// Stand pro Serie merken („Last read“ / „Last watched“ stehen im Profil).
// Manga: offizielle Lese-Links mit Sprachangabe kommen per MAL-Nummer von AniList (MAL nennt zu Lese-Anbietern keine Sprache).
// Anime: Folge wählen → bei Crunchyroll (mit eigenem Konto) ansehen. Crunchyroll lässt sich nicht auf fremden Seiten einbetten,
// deshalb öffnet sich die Serie dort in einem neuen Tab.
// Gespeichert wird unter "manga" und "anime" – der Konto-Abgleich nimmt beides automatisch mit.
(() => {
"use strict";
const API = "https://graphql.anilist.co", JIKAN = "https://api.jikan.moe/v4";
const ART = {
  manga: {key: "manga", einheit: "Kapitel", kurzE: "Kap.", plan: "Plan to Read", regal: "Mein Regal", ri: "📚", zuletzt: "Last read", verb: "Weiterlesen", stand: "Gelesen bis Kapitel",
    trend: "/top/manga?filter=publishing", titel: ["MANGA", "REGAL"], sub: "Suchen · sammeln · weiterlesen", such: "Manga suchen – z. B. One Piece, Frieren, Chainsaw Man …",
    leerPlan: "Zieh Serien hierher, die du noch lesen willst.", leerRegal: "Hierher kommt, was du liest oder gelesen hast.", nichts: "Noch nichts gelesen. Such dir eine Serie aus – dein zuletzt gelesenes Kapitel erscheint hier und in deinem Profil.",
    quelle: "Gelesen wird bei den offiziellen Anbietern (z. B. MANGA Plus, Viz, K MANGA) – das unterstützt die Mangaka."},
  anime: {key: "anime", einheit: "Folge", kurzE: "F.", plan: "Plan to Watch", regal: "Mein Regal", ri: "📺", zuletzt: "Last watched", verb: "Weiterschauen", stand: "Gesehen bis Folge",
    trend: "/top/anime?filter=airing", titel: ["ANIME", "REGAL"], sub: "Suchen · Folge wählen · auf Crunchyroll schauen", such: "Anime suchen – z. B. Frieren, Jujutsu Kaisen, Spy x Family …",
    leerPlan: "Zieh Anime hierher, die du noch schauen willst.", leerRegal: "Hierher kommt, was du schaust oder gesehen hast.", nichts: "Noch nichts geschaut. Such dir einen Anime aus, wähl eine Folge – sie erscheint hier und in deinem Profil.",
    quelle: "Geschaut wird bei Crunchyroll und anderen offiziellen Diensten mit deinem eigenen Konto – das unterstützt die Studios."}
};
let A = ["manga", "anime"].includes(localStorage.getItem("animangaArt")) ? localStorage.getItem("animangaArt") : "manga";
const KX = {manga: {daten: null, treffer: [], suche: "", laedt: false, fehler: "", cache: new Map(), details: new Map(), seite: 1, mehr: false, folgen: new Map()},
  anime: {daten: null, treffer: [], suche: "", laedt: false, fehler: "", cache: new Map(), details: new Map(), seite: 1, mehr: false, folgen: new Map()}};
const M = {ziehen: null, offen: false};
const K = () => KX[A], C = () => ART[A];
const ANI_COVER = /^https:\/\/s\d+\.anilist\.co\/file\/anilistcdn\/media\/(manga|anime)\/cover\/[a-z]+\/[A-Za-z0-9_.-]+\.(?:jpg|jpeg|png|webp|gif)$/;
const MAL_COVER = /^https:\/\/cdn\.myanimelist\.net\/images\/(manga|anime)\/\d+\/\d+[lt]?\.(?:jpg|webp)$/;
const COVER_OK = {test: c => ANI_COVER.test(c || "") || MAL_COVER.test(c || "")};
const COVER_BASIS = "https://s4.anilist.co/file/anilistcdn/media/manga/cover/", COVER_KURZ = /^[a-z]+\/[A-Za-z0-9_.-]+\.(?:jpg|jpeg|png|webp|gif)$/, MAL_KURZ = /^[ma]:\d+\/\d+[lt]?\.(?:jpg|webp)$/;
const ANI_ANIME = "https://s4.anilist.co/file/anilistcdn/media/anime/cover/";
// fürs Profil nur der Dateiname (spart Platz): MAL „m:3/258224l.jpg“ bzw. „a:…“, ältere AniList-Cover „medium/bx….jpg“
const coverKurz = c => { const m = MAL_COVER.exec(c || ""), a = ANI_COVER.exec(c || ""); return m ? m[1][0] + ":" + c.slice(c.indexOf("/" + m[1] + "/") + m[1].length + 2) : a ? (a[1] === "anime" ? "an:" : "") + c.slice(c.indexOf("/cover/") + 7) : ""; };
const coverLang = c => MAL_KURZ.test(c || "") ? `https://cdn.myanimelist.net/images/${c[0] === "a" ? "anime" : "manga"}/` + c.slice(2) : /^an:/.test(c || "") && COVER_KURZ.test(c.slice(3)) ? ANI_ANIME + c.slice(3) : COVER_KURZ.test(c || "") ? COVER_BASIS + c : COVER_OK.test(c || "") ? c : "";
const lsG = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const e = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const $ = s => document.querySelector(s);

// ---------- Daten ----------
function datenLesen(art) {
  const d = lsG(ART[art].key, {}) || {};
  return {v: 1, plan: Array.isArray(d.plan) ? d.plan.filter(Number.isInteger) : [], regal: Array.isArray(d.regal) ? d.regal.filter(Number.isInteger) : [],
    info: d.info && typeof d.info === "object" ? d.info : {}, stand: d.stand && typeof d.stand === "object" ? d.stand : {}, zuletzt: d.zuletzt || null,
    links: d.links && typeof d.links === "object" ? d.links : {}, vorlagen: Array.isArray(d.vorlagen) ? d.vorlagen : [],
    quelle: d.quelle || (art === "manga" && (d.plan?.length || d.regal?.length || d.zuletzt) ? "anilist" : "mal")};   // ältere Manga-Stände haben AniList-Nummern
}
function laden() { return K().daten = datenLesen(A); }
const D = () => K().daten || laden();
let profilT = 0;
function speichern() {
  const d = D(); if (d.quelle !== "anilist") d.quelle = "mal";
  lsS(C().key, d);
  clearTimeout(profilT); profilT = setTimeout(() => { try { window.kontoProfilSenden?.(); } catch {} }, 1500);   // Freunde sehen das Regal im Profil
}
const anzahlVon = m => A === "anime" ? (Number.isInteger(m.episodes) ? m.episodes : null) : (Number.isInteger(m.chapters) ? m.chapters : null);
function infoMerken(m) {
  if (!m?.id) return;
  const c = m.coverImage?.large || m.c || "", alt = D().info[m.id] || {};
  D().info[m.id] = {t: String(m.title?.userPreferred || m.title?.english || m.title?.romaji || m.t || alt.t || "?").slice(0, 120), c: COVER_OK.test(c) ? c : alt.c || "",
    k: anzahlVon(m) ?? m.k ?? alt.k ?? null, f: null, s: m.status || m.s || alt.s || null};
  if (A === "anime" && m.crunchy) D().info[m.id].cr = m.crunchy;   // Crunchyroll-Seite der Serie
}
function ablegen(id, regal, m) {
  const schon = D().info[id]; laden(); if (schon && !D().info[id]) D().info[id] = schon; if (m) infoMerken(m); if (!D().info[id]) return;
  const d = D(), war = d.plan.includes(id) ? "plan" : d.regal.includes(id) ? "regal" : null;
  d.plan = d.plan.filter(x => x !== id); d.regal = d.regal.filter(x => x !== id);
  if (regal) d[regal].unshift(id);
  speichern(); zeichnenRegale(); zeichnenTreffer();
  if (regal && war !== regal) toast(`${regal === "plan" ? "📌 " + C().plan : C().ri + " " + C().regal}: ${d.info[id].t}`);
}
function standSetzen(id, k) {
  const schon = D().info[id]; laden(); if (schon && !D().info[id]) D().info[id] = schon;   // Titel aus der Detailansicht nicht verlieren
  const d = D(), max = d.info[id]?.k; k = Math.max(0, Math.min(max || 99999, Math.floor(+k || 0)));
  d.stand[id] = {k, z: Date.now()};
  if (k > 0) { d.zuletzt = {id, k, z: Date.now()}; if (!d.regal.includes(id)) { d.plan = d.plan.filter(x => x !== id); d.regal.unshift(id); } }   // wer liest/schaut, hat die Serie im Regal
  speichern(); zeichnenRegale(); zeichnenKopf();
  const dk = $("#mgDetail [data-mg-kap-wert]"); if (dk) dk.value = k;
  if (+$("#mgDetail .mg-detail")?.dataset.mgId === id) {
    document.querySelectorAll("#mgEigene a[data-mg-u]").forEach(a => { a.href = adresseFuellen(a.dataset.mgU, id); });   // Platzhalter aktualisieren, Eingaben bleiben stehen
    document.querySelectorAll("#mgFolgen [data-mg-folge]").forEach(b => b.classList.toggle("gesehen", +b.dataset.mgFolge <= k));
  }
}
function toast(t) { if (typeof meldung === "function") return meldung(t, {dauer: 2400}); const el = document.getElementById("toast"); if (!el) return; el.textContent = t; el.classList.add("an"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("an"), 2200); }

// ---------- Eigene Links (privat, nicht im Profil) ----------
// Pro Serie: {n: Name, u: Adresse, std: Standard für „Weiterlesen/-schauen“}. Vorlagen gelten für alle Serien der Art.
// Platzhalter: {titel}, {kapitel} bzw. {folge} (jeweils das nächste), {id} (MyAnimeList-Nummer)
const LINK_MAX = 10, VORLAGE_MAX = 12, PLATZ = /\{(titel|kapitel|folge|id)\}/g;
function adresseOk(u) { u = String(u || "").trim(); if (!u || u.length > 500) return null; if (!/^[a-z]+:\/\//i.test(u)) u = "https://" + u; try { const x = new URL(u.replace(PLATZ, "x")); return /^https?:$/.test(x.protocol) && x.hostname.includes(".") ? u : null; } catch { return null; } }
function adresseFuellen(u, id) {
  const i = D().info[id] || {}, k = (D().stand[id]?.k || 0) + 1;
  return u.replace(/\{titel\}/g, encodeURIComponent(i.t || "")).replace(/\{(kapitel|folge)\}/g, String(k)).replace(/\{id\}/g, String(id));
}
const hostVon = u => { try { return new URL(u.replace(PLATZ, "x")).hostname.replace(/^www\./, ""); } catch { return ""; } };
const linksVon = id => (Array.isArray(D().links[id]) ? D().links[id] : []).filter(l => l && adresseOk(l.u));
const standardLink = id => linksVon(id).find(x => x.std) || null;
const platzhalter = () => A === "anime" ? "{folge}" : "{kapitel}";
function eigeneHTML(id) {
  const l = linksVon(id), v = D().vorlagen.filter(x => x && adresseOk(x.u)), wort = A === "anime" ? "Links" : "Lese-Links";
  return `<h4>Meine ${wort}</h4>
    ${l.length ? `<ul class="mg-eigene">${l.map((x, i) => `<li><a class="mg-link${x.std ? " haupt" : ""}" data-mg-u="${e(x.u)}" href="${e(adresseFuellen(x.u, id))}" target="_blank" rel="noopener noreferrer">${x.std ? "▶ " : "🔗 "}${e(x.n || hostVon(x.u))}</a>
      <button type="button" class="mg-mini${x.std ? " an" : ""}" data-mg-link-std="${i}" title="${x.std ? `Ist Standard für „${C().verb}“` : `Als Standard für „${C().verb}“ nehmen`}" aria-label="Als Standard">★</button><button type="button" class="mg-mini" data-mg-link-weg="${i}" aria-label="Link entfernen">✕</button></li>`).join("")}</ul>` : ""}
    ${v.length ? `<div class="mg-links">${v.map(x => `<a class="mg-link" data-mg-u="${e(x.u)}" href="${e(adresseFuellen(x.u, id))}" target="_blank" rel="noopener noreferrer">🔎 ${e(x.n || hostVon(x.u))}</a>`).join("")}</div>` : ""}
    ${l.length < LINK_MAX ? `<div class="mg-link-neu"><input type="text" maxlength="40" placeholder="Name (optional)" data-mg-link-name aria-label="Name des Links"><input type="url" maxlength="500" placeholder="https://… (auch mit ${platzhalter()})" data-mg-link-url aria-label="Adresse"><button type="button" class="mg-knopf" data-mg-link-add>Hinzufügen</button></div>` : ""}
    <p class="mg-klein" data-mg-link-info>Eigene Adressen öffnen sich in einem neuen Tab. <b>${platzhalter()}</b> wird durch ${A === "anime" ? "die nächste Folge" : "das nächste Kapitel"} ersetzt, <b>{titel}</b> durch den Serientitel. <button type="button" class="mg-textknopf" data-mg-quellen>Vorlagen für alle Serien …</button></p>`;
}
function eigeneNeu(id) { const el = document.getElementById("mgEigene"); if (el) el.innerHTML = eigeneHTML(id); zeichnenRegale(); zeichnenKopf(); }
function quellenHTML() {
  const v = D().vorlagen;
  return `<div class="mg-detail mg-glas mg-quellen"><button type="button" class="mg-zu" data-mg-zu aria-label="Schließen">×</button><h3>${A === "anime" ? "Anime" : "Lese"}-Vorlagen</h3>
    <p class="mg-info">Vorlagen erscheinen bei <b>jeder</b> ${A === "anime" ? "Anime-Serie" : "Manga-Serie"} als Link – praktisch für die Suche bei einem Anbieter oder Händler, bei dem du legal ${A === "anime" ? "schaust" : "liest"}. <b>{titel}</b> wird durch den Serientitel ersetzt, <b>${platzhalter()}</b> durch ${A === "anime" ? "deine nächste Folge" : "dein nächstes Kapitel"}.<br>Beispiel: <code>https://www.beispiel-shop.de/suche?q={titel}</code></p>
    ${v.length ? `<ul class="mg-eigene">${v.map((x, i) => `<li><span class="mg-link">🔎 ${e(x.n || hostVon(x.u))} <small>${e(x.u)}</small></span><button type="button" class="mg-mini" data-mg-vorlage-weg="${i}" aria-label="Vorlage entfernen">✕</button></li>`).join("")}</ul>` : `<p class="mg-leer">Noch keine Vorlagen.</p>`}
    ${v.length < VORLAGE_MAX ? `<div class="mg-link-neu"><input type="text" maxlength="40" placeholder="Name, z. B. Mein Shop" data-mg-vorlage-name aria-label="Name der Vorlage"><input type="url" maxlength="500" placeholder="https://…{titel}…" data-mg-vorlage-url aria-label="Adresse mit Platzhalter"><button type="button" class="mg-knopf" data-mg-vorlage-add>Hinzufügen</button></div>` : ""}
    <p class="mg-klein" data-mg-vorlage-info></p></div>`;
}
function quellenAuf(zurueck) { const dlg = $("#mgDetail"); M.quellenZurueck = zurueck || null; dlg.hidden = false; document.body.classList.add("mg-modal"); dlg.innerHTML = quellenHTML(); dlg.querySelector("[data-mg-vorlage-url]")?.focus(); }

// ---------- Profil (Freunde und öffentliches Profil): kurz und geprüft ----------
function profilVon(art) {
  const d = datenLesen(art), eintrag = id => { const i = d.info[id]; return i ? {id, t: i.t.slice(0, 80), c: coverKurz(i.c), k: d.stand[id]?.k || 0} : null; };
  const z = d.zuletzt && d.info[d.zuletzt.id] ? {...eintrag(d.zuletzt.id), k: d.zuletzt.k, z: d.zuletzt.z} : null;
  return {zuletzt: z, regal: d.regal.slice(0, 24).map(eintrag).filter(Boolean), plan: d.plan.slice(0, 18).map(eintrag).filter(Boolean)};
}
window.mangaProfil = () => profilVon("manga");
window.animeProfil = () => profilVon("anime");
window.mangaPruefen = p => {
  if (!p || typeof p !== "object") return null;
  const eintrag = x => x && Number.isInteger(x.id) && x.id > 0 && x.id < 1e8 ? {id: x.id, t: String(x.t || "").slice(0, 80), c: coverLang(x.c), k: Math.max(0, Math.min(99999, Math.floor(+x.k || 0)))} : null;
  const z = eintrag(p.zuletzt);
  return {zuletzt: z ? {...z, z: Math.max(0, Math.min(Date.now() + 864e5, +p.zuletzt.z || 0))} : null,
    regal: (Array.isArray(p.regal) ? p.regal : []).slice(0, 24).map(eintrag).filter(Boolean), plan: (Array.isArray(p.plan) ? p.plan : []).slice(0, 18).map(eintrag).filter(Boolean)};
};
window.animePruefen = window.mangaPruefen;
function profilHTML(p, art) {
  p = window.mangaPruefen(p); if (!p || (!p.zuletzt && !p.regal.length && !p.plan.length)) return "";
  const c = ART[art], ein = art === "anime" ? "Folge" : "Kap.";
  const cover = x => `<a class="mgp-cover" href="https://myanimelist.net/${art}/${x.id}" target="_blank" rel="noopener" title="${e(x.t)}${x.k ? ` · ${ein} ${x.k}` : ""}">${x.c ? `<img src="${e(x.c)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span>${e(x.t.slice(0, 2))}</span>`}${x.k ? `<b>${x.k}</b>` : ""}</a>`;
  return `<h4>${c.ri} ${art === "anime" ? "Anime" : "Manga"}</h4><div class="mgp">${p.zuletzt ? `<div class="mgp-zuletzt">${cover(p.zuletzt)}<div><small>${c.zuletzt}${p.zuletzt.z ? ` · ${new Date(p.zuletzt.z).toLocaleDateString("de-DE")}` : ""}</small><b>${e(p.zuletzt.t)}</b><span>${c.einheit} ${p.zuletzt.k}</span></div></div>` : ""}
    ${p.regal.length ? `<small class="mgp-titel">Im Regal (${p.regal.length})</small><div class="mgp-reihe">${p.regal.map(cover).join("")}</div>` : ""}
    ${p.plan.length ? `<small class="mgp-titel">${c.plan} (${p.plan.length})</small><div class="mgp-reihe">${p.plan.map(cover).join("")}</div>` : ""}</div>`;
}
window.mangaProfilHTML = p => profilHTML(p, "manga");
window.animeProfilHTML = p => profilHTML(p, "anime");
// Manga und Anime nebeneinander (zwei Spalten, am Handy untereinander)
window.animangaProfilHTML = (manga, anime) => {
  const m = profilHTML(manga, "manga"), a = profilHTML(anime, "anime");
  return m || a ? `<div class="mgp-spalten"><div class="mgp-spalte">${m || `<h4>📚 Manga</h4><p class="mgp-leer">Noch nichts im Regal.</p>`}</div><div class="mgp-spalte">${a || `<h4>📺 Anime</h4><p class="mgp-leer">Noch nichts im Regal.</p>`}</div></div>` : "";
};

// ---------- MyAnimeList (Jikan) ----------
// Jikan ist kostenlos und fällt ab und zu aus. Dann (oder wenn es zu lange dauert) springt AniList ein –
// mit denselben MyAnimeList-Nummern, damit Regal, Stand und MAL-Links gleich bleiben. 5 Minuten lang wird Jikan dann übersprungen.
let jikanAus = 0;
const jikanOk = () => Date.now() - jikanAus > 5 * 60e3;
async function jikan(pfad) {
  if (!jikanOk()) throw new Error("jikan_aus");
  for (let v = 0; v < 3; v++) {   // Jikan erlaubt 3 Anfragen pro Sekunde – bei „zu viele“ kurz warten
    const ab = new AbortController(), uhr = setTimeout(() => ab.abort(), 7000);
    let r;
    try { r = await fetch(JIKAN + pfad, {headers: {Accept: "application/json"}, signal: ab.signal}); }
    catch { jikanAus = Date.now(); throw new Error("jikan_aus"); }
    finally { clearTimeout(uhr); }
    if (r.status === 429) { await new Promise(ok => setTimeout(ok, 1200 * (v + 1))); continue; }
    if (r.status === 404) throw new Error("nicht_da");
    if (!r.ok) { if (r.status >= 500) jikanAus = Date.now(); throw new Error("jikan_aus"); }
    return r.json();
  }
  throw new Error("zu_viele");
}
async function anilist(query, variables) {
  const r = await fetch(API, {method: "POST", headers: {"Content-Type": "application/json", Accept: "application/json"}, body: JSON.stringify({query, variables})});
  if (r.status === 429) throw new Error("zu_viele");
  const j = await r.json(); if (j.errors?.length) throw new Error(j.errors[0].message || "fehler");
  return j.data;
}
const STATUS_MAL = {Finished: "FINISHED", Publishing: "RELEASING", "On Hiatus": "HIATUS", Discontinued: "CANCELLED", "Not yet published": "NOT_YET_RELEASED",
  "Finished Airing": "FINISHED", "Currently Airing": "AIRING", "Not yet aired": "NOT_YET_AIRED"};
const istCrunchy = l => /crunchyroll/i.test(l.name || l.site || "") || /(^|\.)crunchyroll\.com$/i.test((() => { try { return new URL(l.url).hostname; } catch { return ""; } })());
function normMal(j) {   // MAL-Eintrag in die Form bringen, mit der die Oberfläche arbeitet
  const c = j.images?.jpg?.large_image_url || j.images?.webp?.large_image_url || j.images?.jpg?.image_url || "";
  const strom = (j.streaming || []).filter(x => linkOk(x.url)).map(x => ({site: x.name, url: x.url, type: "STREAMING", language: null}));
  return {id: j.mal_id, title: {userPreferred: j.title_english || j.title, romaji: j.title, english: j.title_english}, coverImage: {large: COVER_OK.test(c) ? c : "", color: null},
    chapters: Number.isInteger(j.chapters) ? j.chapters : null, volumes: Number.isInteger(j.volumes) ? j.volumes : null, episodes: Number.isInteger(j.episodes) ? j.episodes : null,
    status: STATUS_MAL[j.status] || null, typ: j.type || "", startDate: {year: (j.published || j.aired)?.prop?.from?.year || j.year || null}, score: j.score || null,
    genres: [...(j.genres || []), ...(j.themes || [])].map(g => g.name).slice(0, 8), description: String(j.synopsis || "").replace(/\s*\[Written by MAL Rewrite\]\s*$/, ""), siteUrl: j.url,
    strom, crunchy: strom.find(istCrunchy)?.url || null, extern: (j.external || []).map(x => ({site: x.name, url: x.url, type: "INFO", language: null}))};
}
const FORMAT = {MANGA: "Manga", ONE_SHOT: "One-Shot", NOVEL: "Novel", TV: "TV", TV_SHORT: "TV Short", MOVIE: "Movie", OVA: "OVA", ONA: "ONA", SPECIAL: "Special", MUSIC: "Music"};
const ANI_FELDER = "idMal title{romaji english userPreferred} coverImage{large} chapters volumes episodes status format startDate{year} averageScore";
function normAni(x) {   // AniList-Eintrag in dieselbe Form wie normMal – Nummer ist die MAL-Nummer
  const c = x.coverImage?.large || "", links = (x.externalLinks || []).filter(l => linkOk(l.url));
  const strom = links.filter(l => l.type === "STREAMING");
  return {id: x.idMal, title: {userPreferred: x.title?.english || x.title?.userPreferred || x.title?.romaji, romaji: x.title?.romaji, english: x.title?.english}, coverImage: {large: COVER_OK.test(c) ? c : "", color: null},
    chapters: Number.isInteger(x.chapters) ? x.chapters : null, volumes: Number.isInteger(x.volumes) ? x.volumes : null, episodes: Number.isInteger(x.episodes) ? x.episodes : null,
    status: x.status || null, typ: FORMAT[x.format] || "", startDate: {year: x.startDate?.year || null}, score: x.averageScore ? x.averageScore / 10 : null,
    genres: (x.genres || []).slice(0, 8), description: textAus(x.description || ""), siteUrl: `https://myanimelist.net/${A}/${x.idMal}`,
    strom, crunchy: strom.find(istCrunchy)?.url || null, extern: [], externalLinks: links.filter(l => l.type !== "SOCIAL")};
}
async function aniSuchen(text, seite) {
  const typ = A === "anime" ? "ANIME" : "MANGA";
  const d = await anilist(text ? `query($s:String,$p:Int){Page(page:$p,perPage:24){pageInfo{hasNextPage} media(type:${typ},isAdult:false,search:$s,sort:SEARCH_MATCH){${ANI_FELDER}}}}`
    : `query($p:Int){Page(page:$p,perPage:24){pageInfo{hasNextPage} media(type:${typ},isAdult:false,status:RELEASING,sort:TRENDING_DESC){${ANI_FELDER}}}}`, text ? {s: text, p: seite} : {p: seite});
  return {liste: (d.Page?.media || []).filter(x => Number.isInteger(x.idMal)).map(normAni), mehr: !!d.Page?.pageInfo?.hasNextPage};
}
async function aniDetails(idMal) {
  const d = await anilist(`query($m:Int){Media(idMal:$m,type:${A === "anime" ? "ANIME" : "MANGA"}){${ANI_FELDER} genres description externalLinks{site url type language}}}`, {m: idMal});
  if (!d.Media) throw new Error("nicht_da");
  return normAni(d.Media);
}
async function suchen(text, seite = 1) {
  const k = K(), key = (text || "∗trend") + "|" + seite;
  if (k.cache.has(key)) return k.cache.get(key);
  let d;
  try { d = await jikan(text ? `/${A}?q=${encodeURIComponent(text)}&sfw=true&limit=24&page=${seite}` : `${C().trend}&limit=24&page=${seite}`); }
  catch (err) { if (err.message !== "jikan_aus") throw err; const out = await aniSuchen(text, seite); k.cache.set(key, out); return out; }
  const gesehen = new Set(), liste = [];
  for (const j of d.data || []) if (j?.mal_id && !gesehen.has(j.mal_id)) { gesehen.add(j.mal_id); liste.push(normMal(j)); }
  const out = {liste, mehr: !!d.pagination?.has_next_page}; k.cache.set(key, out); return out;
}
async function aniLesen(idMal) {   // offizielle Manga-Anbieter mit Sprache, per MAL-Nummer
  try { const d = await anilist("query($m:Int){Media(idMal:$m,type:MANGA){externalLinks{site url type language}}}", {m: idMal}); return (d.Media?.externalLinks || []).filter(l => l.type === "STREAMING"); }
  catch { return []; }
}
async function detailsHolen(id) {
  const k = K(); if (k.details.has(id)) return k.details.get(id);
  const [d, lesen] = await Promise.all([jikan(`/${A}/${id}/full`).catch(err => { if (err.message === "jikan_aus") return null; throw err; }), A === "manga" ? aniLesen(id) : Promise.resolve([])]);
  if (!d) { const m = await aniDetails(id); k.details.set(id, m); return m; }   // Ausweich: AniList
  const m = normMal(d.data), urls = new Set();
  m.externalLinks = [...lesen, ...m.strom, ...m.extern].filter(l => !urls.has(l.url) && urls.add(l.url));
  k.details.set(id, m); return m;
}
async function folgenHolen(id, seite = 1) {   // Episodenliste (100 pro Seite)
  const k = K(), key = id + "|" + seite; if (k.folgen.has(key)) return k.folgen.get(key);
  const d = await jikan(`/anime/${id}/episodes?page=${seite}`);
  const out = {liste: (d.data || []).filter(x => Number.isInteger(x.mal_id)).map(x => ({nr: x.mal_id, t: x.title || "", filler: !!x.filler, recap: !!x.recap})), mehr: !!d.pagination?.has_next_page};
  k.folgen.set(key, out); return out;
}
// Ältere Manga-Regale (AniList-Nummern) einmalig auf MyAnimeList-Nummern umstellen
async function umziehen() {
  const d0 = datenLesen("manga"); if (d0.quelle !== "anilist" || M.umzug) return; M.umzug = true;
  const ids = [...new Set([...d0.plan, ...d0.regal, ...Object.keys(d0.info).map(Number), ...Object.keys(d0.stand).map(Number), ...Object.keys(d0.links).map(Number), d0.zuletzt?.id].filter(Number.isInteger))];
  const neu = new Map();
  try {
    for (let i = 0; i < ids.length; i += 50) {
      const r = await anilist("query($ids:[Int]){Page(perPage:50){media(id_in:$ids,type:MANGA){id idMal}}}", {ids: ids.slice(i, i + 50)});
      for (const x of r.Page?.media || []) if (Number.isInteger(x.idMal)) neu.set(x.id, x.idMal);
    }
  } catch { M.umzug = false; return; }   // nächstes Mal nochmal versuchen
  const d = datenLesen("manga"), um = id => neu.get(+id), karte = o => Object.fromEntries(Object.entries(o).filter(([k]) => um(k)).map(([k, v]) => [um(k), v]));
  d.plan = d.plan.map(um).filter(Boolean); d.regal = d.regal.map(um).filter(Boolean); d.info = karte(d.info); d.stand = karte(d.stand); d.links = karte(d.links);
  d.zuletzt = d.zuletzt && um(d.zuletzt.id) ? {...d.zuletzt, id: um(d.zuletzt.id)} : null; d.quelle = "mal";
  lsS("manga", d); KX.manga.daten = null; M.umzug = false;
  if (M.offen && A === "manga") { laden(); zeichnenRegale(); zeichnenKopf(); zeichnenTreffer(); }
}
const textAus = html => { try { return new DOMParser().parseFromString(String(html || "").replace(/<br\s*\/?>/gi, "\n"), "text/html").body.textContent.trim(); } catch { return ""; } };
const linkOk = u => { try { const x = new URL(u); return x.protocol === "https:" || x.protocol === "http:" ? x.href : null; } catch { return null; } };
const crunchyAdresse = (id, titel) => D().info[id]?.cr || `https://www.crunchyroll.com/search?q=${encodeURIComponent(titel || D().info[id]?.t || "")}`;

// ---------- Aufbau ----------
function aufbauen() {
  if ($("#mangaSeite")) return;
  const tabs = document.createElement("nav"); tabs.className = "haupt-tabs"; tabs.setAttribute("aria-label", "Bereiche");
  tabs.innerHTML = `<button type="button" data-haupt-tab="start" aria-pressed="true">✦ Start</button><button type="button" data-haupt-tab="manga" aria-pressed="false">🎌 Animanga</button>`;
  const vor = document.querySelector(".kopf-reihe"); vor.parentNode.insertBefore(tabs, vor);
  const s = document.createElement("section"); s.className = "manga-seite"; s.id = "mangaSeite"; s.hidden = true; s.setAttribute("aria-label", "Animanga");
  s.innerHTML = `
    <header class="mg-glas mg-kopf"><div class="mg-logo"><div class="mg-art" role="group" aria-label="Manga oder Anime"><button type="button" data-mg-art="manga">📚 Manga</button><button type="button" data-mg-art="anime">📺 Anime</button></div>
      <h2 id="mgTitel"></h2><small id="mgSub"></small><button type="button" class="mg-textknopf" data-mg-quellen id="mgQuellenKnopf"></button></div><div class="mg-zuletzt" id="mgZuletzt"></div></header>
    <div class="mg-bereich">
    <aside class="mg-regale" aria-label="Deine Regale">
      <section class="mg-glas mg-regal" data-mg-ziel="plan"><h3><span id="mgPlanName"></span> <small id="mgAnzPlan"></small></h3><div class="mg-regal-liste" id="mgPlan"></div></section>
      <section class="mg-glas mg-regal" data-mg-ziel="regal"><h3><span id="mgRegalName"></span> <small id="mgAnzRegal"></small></h3><div class="mg-regal-liste" id="mgRegal"></div></section>
    </aside>
    <section class="mg-glas mg-such" aria-label="Suche"><div class="mg-suchzeile"><span aria-hidden="true">🔍</span><input id="mgSuche" type="search" autocomplete="off" aria-label="Suchen"></div>
      <p class="mg-tipp" id="mgTipp"></p><div class="mg-treffer" id="mgTreffer" aria-live="polite"></div>
      <div class="mg-mehr"><button type="button" class="mg-knopf" id="mgMehr" hidden>Mehr laden</button></div></section>
    </div>
    <p class="mg-quelle"><span id="mgQuelleText"></span> Daten und Cover: <a href="https://myanimelist.net" target="_blank" rel="noopener">MyAnimeList</a> (über <a href="https://jikan.moe" target="_blank" rel="noopener">Jikan</a>; wenn Jikan ausfällt: <a href="https://anilist.co" target="_blank" rel="noopener">AniList</a>).</p>`;
  vor.parentNode.insertBefore(s, vor);
  const dlg = document.createElement("div"); dlg.className = "mg-detail-hinter"; dlg.id = "mgDetail"; dlg.hidden = true; dlg.setAttribute("role", "dialog"); dlg.setAttribute("aria-modal", "true"); dlg.setAttribute("aria-label", "Details");
  document.body.appendChild(dlg);
  let t = 0;
  $("#mgSuche").addEventListener("input", ev => { clearTimeout(t); const v = ev.target.value.trim(); t = setTimeout(() => trefferLaden(v.length >= 2 ? v : ""), 450); });
  $("#mgMehr").addEventListener("click", () => trefferLaden(K().suche, K().seite + 1));
  s.addEventListener("click", klick); dlg.addEventListener("click", klick);
  s.addEventListener("change", aenderung); dlg.addEventListener("change", aenderung);
  s.addEventListener("pointerdown", ziehStart);
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && !dlg.hidden) detailZu(); });
}
function texteSetzen() {   // alles, was sich zwischen Manga und Anime unterscheidet
  const c = C();
  $("#mgTitel").innerHTML = `${c.titel[0]}<span>${c.titel[1]}</span>`; $("#mgSub").textContent = c.sub;
  $("#mgQuellenKnopf").textContent = A === "anime" ? "⚙ Meine Anime-Quellen" : "⚙ Meine Lese-Quellen";
  $("#mgPlanName").textContent = "📌 " + c.plan; $("#mgRegalName").textContent = c.ri + " " + c.regal;
  $("#mgSuche").placeholder = c.such; $("#mgSuche").value = K().suche;
  $("#mgTipp").innerHTML = `Ziehe eine Serie auf <b>${c.plan}</b> oder <b>${c.regal}</b> – oder tippe sie an.${A === "anime" ? " Beim Antippen wählst du die Folge und schaust sie auf Crunchyroll." : ""}`;
  $("#mgQuelleText").textContent = c.quelle;
  document.querySelectorAll("[data-mg-art]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mgArt === A)));
}
function artSetzen(art, still) {
  if (!ART[art]) return; A = art; try { localStorage.setItem("animangaArt", art); } catch {}
  laden(); texteSetzen(); zeichnenKopf(); zeichnenRegale(); zeichnenTreffer();
  if (!K().treffer.length && !K().laedt && !K().fehler) trefferLaden(K().suche || "");
  if (!still) { const h = "#" + art; if (location.hash !== h) history.replaceState(null, "", location.pathname + location.search + h); }
}

// ---------- Tabs ----------
function tabSetzen(tab, still, art) {
  aufbauen();
  const offen = tab === "manga"; M.offen = offen;
  document.body.classList.toggle("tab-manga", offen);
  $("#mangaSeite").hidden = !offen;
  document.querySelectorAll("[data-haupt-tab]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.hauptTab === tab)));
  if (offen) { artSetzen(art || A, true); scrollTo({top: 0, behavior: still ? "auto" : "smooth"}); }
  if (!still) { const h = offen ? "#" + A : ""; if (location.hash !== h && (offen || /^#(manga|anime|animanga)$/.test(location.hash))) history.replaceState(null, "", location.pathname + location.search + h); }
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-haupt-tab]"); if (b) tabSetzen(b.dataset.hauptTab); });
const hashArt = () => ({"#manga": "manga", "#anime": "anime", "#animanga": A}[location.hash] || null);
addEventListener("hashchange", () => { const a = hashArt(); if (a) tabSetzen("manga", true, a); else if (M.offen && !location.hash) tabSetzen("start", true); });
window.mangaOeffnen = art => tabSetzen("manga", false, art);

// ---------- Suche ----------
async function trefferLaden(text, seite = 1) {
  const k = K(), art = A;
  k.suche = text; k.laedt = true; k.fehler = ""; if (seite === 1) { k.treffer = []; zeichnenTreffer(); }
  try { const r = await suchen(text, seite); if (k.suche !== text) return; k.treffer = seite === 1 ? r.liste : [...k.treffer, ...r.liste]; k.seite = seite; k.mehr = r.mehr; }
  catch (err) { if (k.suche !== text) return; k.fehler = err.message === "zu_viele" ? "Zu viele Anfragen gerade – in einer Minute nochmal versuchen." : "Die Suche hat nicht geklappt – MyAnimeList und AniList antworten gerade nicht. Später nochmal versuchen."; }
  k.laedt = false; if (A === art) zeichnenTreffer();
}
const status = s => ({FINISHED: "abgeschlossen", RELEASING: "läuft", AIRING: "läuft gerade", NOT_YET_RELEASED: "angekündigt", NOT_YET_AIRED: "angekündigt", HIATUS: "pausiert", CANCELLED: "abgebrochen"}[s] || "");
const coverHTML = (c, t, f) => c ? `<img src="${e(c)}" alt="" loading="lazy" draggable="false" referrerpolicy="no-referrer">` : `<span class="mg-cover-leer" style="${f ? `background:${f}` : ""}">${e(String(t || "?").slice(0, 2))}</span>`;
function zeichnenTreffer() {
  const el = $("#mgTreffer"); if (!el) return; const d = D(), k = K(), c = C();
  if (k.fehler) { el.innerHTML = `<p class="mg-info">${e(k.fehler)}</p>`; $("#mgMehr").hidden = true; return; }
  if (!k.treffer.length) { el.innerHTML = k.laedt ? `<p class="mg-info">Lädt …</p>` : `<p class="mg-info">${k.suche ? "Nichts gefunden." : ""}</p>`; $("#mgMehr").hidden = true; return; }
  el.innerHTML = (k.suche ? "" : `<p class="mg-info mg-trend">🔥 ${A === "anime" ? "Läuft gerade" : "Gerade beliebt"}</p>`) + k.treffer.map(m => {
    const t = m.title?.userPreferred || m.title?.english || m.title?.romaji || "?", wo = d.plan.includes(m.id) ? "plan" : d.regal.includes(m.id) ? "regal" : "", n = anzahlVon(m);
    return `<article class="mg-karte${wo ? " drin" : ""}" data-mg-id="${m.id}" tabindex="0">
      <div class="mg-cover">${coverHTML(COVER_OK.test(m.coverImage?.large || "") ? m.coverImage.large : "", t)}${wo ? `<i class="mg-marke">${wo === "plan" ? "📌" : c.ri}</i>` : ""}${A === "anime" && m.crunchy ? `<i class="mg-cr" title="Auf Crunchyroll">CR</i>` : ""}</div>
      <b>${e(t)}</b><small>${[m.typ && !["Manga", "TV"].includes(m.typ) ? m.typ : "", m.startDate?.year, n ? `${n} ${A === "anime" ? (n === 1 ? "Folge" : "Folgen") : "Kap."}` : status(m.status)].filter(Boolean).map(e).join(" · ")}</small>
      <div class="mg-schnell"><button type="button" data-mg-ab="plan" title="${c.plan}" aria-label="Auf ${c.plan}">📌</button><button type="button" data-mg-ab="regal" title="${c.regal}" aria-label="Ins Regal">${c.ri}</button></div></article>`;
  }).join("");
  $("#mgMehr").hidden = !k.mehr;
}
function regalEintrag(id) {
  const d = D(), i = d.info[id], c = C(); if (!i) return "";
  const k = d.stand[id]?.k || 0, p = i.k ? Math.min(100, k / i.k * 100) : 0, std = standardLink(id);
  return `<article class="mg-eintrag" data-mg-id="${id}" tabindex="0"><div class="mg-cover">${coverHTML(i.c, i.t)}</div>
    <div class="mg-e-text"><b>${e(i.t)}</b><small>${k ? `${c.einheit} ${k}${i.k ? ` / ${i.k}` : ""}` : "noch nicht angefangen"}</small>${i.k ? `<i class="mg-balken"><i style="width:${p}%"></i></i>` : ""}
      <div class="mg-e-knoepfe">${std || A === "anime" ? `<button type="button" class="mg-haupt" data-mg-lesen title="${e(std ? std.n || hostVon(std.u) : `${c.einheit} ${k + 1} wählen`)}" aria-label="${c.verb}">▶</button>` : ""}<button type="button" data-mg-kap="-1" aria-label="Eins zurück">−</button><button type="button" data-mg-kap="1" aria-label="Eins weiter">+1 ${c.kurzE}</button><button type="button" data-mg-weg aria-label="Entfernen" title="Entfernen">✕</button></div></div></article>`;
}
function zeichnenRegale() {
  const d = D(), c = C(); if (!$("#mgPlan")) return;
  for (const [r, el, anz, leer] of [["plan", "#mgPlan", "#mgAnzPlan", c.leerPlan], ["regal", "#mgRegal", "#mgAnzRegal", c.leerRegal]]) {
    $(el).innerHTML = d[r].length ? d[r].map(regalEintrag).join("") : `<p class="mg-leer">${leer}</p>`; $(anz).textContent = d[r].length ? `(${d[r].length})` : "";
  }
}
function zeichnenKopf() {
  const el = $("#mgZuletzt"); if (!el) return; const d = D(), c = C(), z = d.zuletzt, i = z && d.info[z.id];
  const std = i && standardLink(z.id);
  el.innerHTML = i ? `<div class="mg-zl" data-mg-id="${z.id}"><div class="mg-cover">${coverHTML(i.c, i.t)}</div><div><small>${c.zuletzt} · ${new Date(z.z).toLocaleDateString("de-DE")}</small><b>${e(i.t)}</b><span>${c.einheit} ${z.k}${i.k ? ` von ${i.k}` : ""}</span>
      <div class="mg-e-knoepfe"><button type="button" class="mg-haupt" data-mg-lesen>${std ? `▶ ${c.verb} · ${e(std.n || hostVon(std.u))}` : A === "anime" ? `▶ ${c.verb} · Folge ${z.k + 1}` : c.verb}</button><button type="button" data-mg-kap="1">+1 ${c.einheit}</button></div></div></div>`
    : `<p class="mg-info">${c.nichts}</p>`;
}

// ---------- Details ----------
async function detailAuf(id, folgeWahl) {
  const dlg = $("#mgDetail"); dlg.hidden = false; document.body.classList.add("mg-modal");
  const i = laden().info[id] || (() => { const m = K().treffer.find(x => x.id === id); if (m) infoMerken(m); return D().info[id]; })();
  dlg.innerHTML = `<div class="mg-detail mg-glas" data-mg-id="${id}"><button type="button" class="mg-zu" data-mg-zu aria-label="Schließen">×</button><p class="mg-info">${i ? e(i.t) : ""} – lädt …</p></div>`;
  let m; try { m = await detailsHolen(id); } catch { const x = dlg.querySelector(".mg-info"); if (x) x.textContent = "Konnte die Details nicht laden."; return; }
  if (dlg.hidden || !dlg.querySelector(`[data-mg-id="${id}"]`)) return;
  infoMerken(m); const d = D(), c = C(), t = d.info[id].t, k = d.stand[id]?.k || 0, wo = d.plan.includes(id) ? "plan" : d.regal.includes(id) ? "regal" : "", n = anzahlVon(m);
  // nur Deutsch, Englisch und Türkisch (Links ohne Sprachangabe bleiben), Deutsch zuerst
  const SPR = {German: [0, "Deutsch"], English: [1, "Englisch"], Turkish: [2, "Türkisch"]}, rang = l => l.language ? SPR[l.language]?.[0] ?? 9 : 3;
  const links = (m.externalLinks || []).filter(l => l.type !== "SOCIAL" && linkOk(l.url) && (!l.language || SPR[l.language])).sort((a, b) => rang(a) - rang(b));
  const offiziell = links.filter(l => l.type === "STREAMING" && !(A === "anime" && istCrunchy(l))), info = links.filter(l => l.type !== "STREAMING");
  const linkHTML = (l, haupt) => `<a class="mg-link${haupt ? " haupt" : ""}" href="${e(linkOk(l.url))}" target="_blank" rel="noopener noreferrer">${haupt ? (A === "anime" ? "📺 " : "📖 ") : "🔗 "}${e(l.site)}${l.language ? ` <small>${e(SPR[l.language]?.[1] || l.language)}</small>` : ""}</a>`;
  const meta = [m.title?.romaji !== t ? m.title?.romaji : "", A === "anime" && m.typ && m.typ !== "TV" ? m.typ : "", m.startDate?.year, n ? `${n} ${c.einheit === "Folge" ? (n === 1 ? "Folge" : "Folgen") : "Kapitel"}` : "", m.volumes ? `${m.volumes} Bände` : "", status(m.status), m.score ? `★ ${m.score}` : ""];
  dlg.innerHTML = `<div class="mg-detail mg-glas" data-mg-id="${id}"><button type="button" class="mg-zu" data-mg-zu aria-label="Schließen">×</button>
    <div class="mg-d-kopf"><div class="mg-cover gross">${coverHTML(d.info[id].c, t)}</div>
      <div><h3>${e(t)}</h3><p class="mg-d-meta">${meta.filter(Boolean).map(e).join(" · ")}</p>
        <p class="mg-genres">${(m.genres || []).slice(0, 6).map(g => `<span>${e(g)}</span>`).join("")}</p>
        <div class="mg-d-regal"><button type="button" class="mg-knopf${wo === "plan" ? " an" : ""}" data-mg-ab="plan">📌 ${c.plan}</button><button type="button" class="mg-knopf${wo === "regal" ? " an" : ""}" data-mg-ab="regal">${c.ri} ${c.regal}</button>${wo ? `<button type="button" class="mg-knopf grau" data-mg-ab="">Entfernen</button>` : ""}</div></div></div>
    ${A === "anime" ? `<h4>Folge wählen</h4><div id="mgFolgen" class="mg-folgen"><p class="mg-info">Folgen werden geladen …</p></div><div id="mgFolgeWahl" class="mg-folge-wahl" hidden></div>` : ""}
    <div class="mg-d-stand"><span>${c.stand}</span><button type="button" data-mg-kap="-1" aria-label="Eins zurück">−</button><input type="number" min="0" ${n ? `max="${n}"` : ""} value="${k}" data-mg-kap-wert aria-label="${c.stand}"><button type="button" data-mg-kap="1" aria-label="Eins weiter">+</button>${n ? `<small>von ${n}</small>` : ""}</div>
    ${A === "manga" ? `<h4>Offiziell lesen</h4>${offiziell.length ? `<div class="mg-links">${offiziell.map(l => linkHTML(l, true)).join("")}</div>` : `<p class="mg-info">Für diese Serie ist kein offizieller Online-Anbieter auf Deutsch, Englisch oder Türkisch bekannt. Schau beim Verlag oder in der Bücherei – oder bei deinen eigenen Lese-Links unten.</p>`}`
      : `${offiziell.length ? `<h4>Auch offiziell bei</h4><div class="mg-links">${offiziell.map(l => linkHTML(l, false)).join("")}</div>` : ""}`}
    <div class="mg-links">${info.map(l => linkHTML(l, false)).join("")}<a class="mg-link" href="${e(linkOk(m.siteUrl) || `https://myanimelist.net/${A}/${id}`)}" target="_blank" rel="noopener">🔗 MyAnimeList</a></div>
    <div id="mgEigene">${eigeneHTML(id)}</div>
    ${m.description ? `<p class="mg-beschreibung">${e(textAus(m.description)).replace(/\n+/g, "<br>")}</p>` : ""}</div>`;
  if (A === "anime") folgenZeigen(id, n, folgeWahl ?? null);
}
// Anime: Folgen als Kacheln (gesehene markiert), Auswahl → Crunchyroll
async function folgenZeigen(id, anzahl, wahl, seite = 1) {
  const box = document.getElementById("mgFolgen"); if (!box) return;
  let r = {liste: [], mehr: false};
  try { r = await folgenHolen(id, seite); } catch {}
  if (!document.getElementById("mgFolgen") || +$("#mgDetail .mg-detail")?.dataset.mgId !== id) return;
  let liste = r.liste;
  if (!liste.length && seite === 1) liste = Array.from({length: Math.min(anzahl || 0, 2000)}, (_, i) => ({nr: i + 1, t: ""}));   // keine Titel bei MAL: nur Nummern
  const k = D().stand[id]?.k || 0;
  const html = liste.map(f => `<button type="button" class="mg-folge${f.nr <= k ? " gesehen" : ""}${f.filler ? " filler" : ""}" data-mg-folge="${f.nr}" data-mg-folge-t="${e(f.t)}" title="${e(`Folge ${f.nr}${f.t ? ": " + f.t : ""}${f.filler ? " (Filler)" : ""}${f.recap ? " (Rückblick)" : ""}`)}">${f.nr}</button>`).join("");
  if (seite === 1) box.innerHTML = liste.length ? html : `<div class="mg-folge-frei"><span>Folge</span><input type="number" min="1" value="${k + 1}" data-mg-folge-nr aria-label="Folgennummer"><button type="button" class="mg-knopf" data-mg-folge-los>Wählen</button></div>`;
  else { box.querySelector("[data-mg-folgen-mehr]")?.remove(); box.insertAdjacentHTML("beforeend", html); }
  if (r.mehr) box.insertAdjacentHTML("beforeend", `<button type="button" class="mg-folge mehr" data-mg-folgen-mehr="${seite + 1}">… mehr</button>`);
  if (seite === 1) { const n = wahl ?? (k + 1); if (liste.some(f => f.nr === n) || (!liste.length && n > 0)) folgeWaehlen(id, n); }
}
function folgeWaehlen(id, nr) {
  const box = document.getElementById("mgFolgeWahl"); if (!box) return;
  document.querySelectorAll("#mgFolgen .mg-folge").forEach(b => b.classList.toggle("wahl", +b.dataset.mgFolge === nr));
  const b = document.querySelector(`#mgFolgen [data-mg-folge="${nr}"]`), titel = b?.dataset.mgFolgeT || "", info = D().info[id], hatSeite = !!info?.cr;
  box.hidden = false;
  box.innerHTML = `<div class="mg-fw-kopf"><b>Folge ${nr}</b>${titel ? `<span>${e(titel)}</span>` : ""}</div>
    <button type="button" class="mg-cr-knopf" data-mg-cr="${nr}">▶ Folge ${nr} auf Crunchyroll ansehen</button>
    <p class="mg-klein">${hatSeite ? "Öffnet die Serie bei Crunchyroll in einem neuen Tab." : "Crunchyroll-Seite der Serie unbekannt – es öffnet sich die Crunchyroll-Suche."} Dort meldest du dich mit deinem Crunchyroll-Konto an und startest Folge ${nr}. Hier wird Folge ${nr} als zuletzt gesehen gemerkt.</p>`;
  b?.scrollIntoView({block: "nearest"});
}

function detailZu() { const dlg = $("#mgDetail"); dlg.hidden = true; dlg.innerHTML = ""; document.body.classList.remove("mg-modal"); }

// ---------- Klicks ----------
function idVon(el) { const x = el.closest("[data-mg-id]"); return x ? +x.dataset.mgId : null; }
function mediumVon(id) { return K().treffer.find(x => x.id === id) || K().details.get(id) || null; }
function klick(ev) {
  if (M.ziehen?.lief) return;
  const t = ev.target;
  const art = t.closest("[data-mg-art]"); if (art) return artSetzen(art.dataset.mgArt);
  if (t.closest("[data-mg-zu]") || t === $("#mgDetail")) { if (M.quellenZurueck && t.closest(".mg-quellen")) { const z = M.quellenZurueck; M.quellenZurueck = null; return detailAuf(z); } return detailZu(); }
  if (t.closest("[data-mg-quellen]")) return quellenAuf(idVon(t));
  if (t.closest("[data-mg-vorlage-add]")) {
    const dlg = $("#mgDetail"), u = adresseOk(dlg.querySelector("[data-mg-vorlage-url]").value), n = dlg.querySelector("[data-mg-vorlage-name]").value.trim().slice(0, 40);
    if (!u) { dlg.querySelector("[data-mg-vorlage-info]").textContent = "Das ist keine gültige Web-Adresse (https://…)."; return; }
    laden(); D().vorlagen.push({n, u}); D().vorlagen = D().vorlagen.slice(0, VORLAGE_MAX); speichern(); dlg.innerHTML = quellenHTML(); return;
  }
  const vw = t.closest("[data-mg-vorlage-weg]"); if (vw) { laden(); D().vorlagen.splice(+vw.dataset.mgVorlageWeg, 1); speichern(); $("#mgDetail").innerHTML = quellenHTML(); return; }
  const id = idVon(t);
  // Anime: Folgen
  const fm = t.closest("[data-mg-folgen-mehr]"); if (fm && id) { fm.disabled = true; fm.textContent = "…"; folgenZeigen(id, D().info[id]?.k, null, +fm.dataset.mgFolgenMehr); return; }
  const fo = t.closest("[data-mg-folge]"); if (fo && id) return folgeWaehlen(id, +fo.dataset.mgFolge);
  if (t.closest("[data-mg-folge-los]") && id) { const nr = Math.max(1, Math.floor(+$("#mgDetail [data-mg-folge-nr]").value || 1)); return folgeWaehlen(id, nr); }
  const cr = t.closest("[data-mg-cr]"); if (cr && id) { const nr = +cr.dataset.mgCr; window.open(crunchyAdresse(id), "_blank", "noopener"); standSetzen(id, nr); toast(`📺 Folge ${nr} – viel Spaß auf Crunchyroll!`); return; }
  if (t.closest("[data-mg-link-add]") && id) {
    const box = document.getElementById("mgEigene"), u = adresseOk(box.querySelector("[data-mg-link-url]").value), n = box.querySelector("[data-mg-link-name]").value.trim().slice(0, 40);
    if (!u) { box.querySelector("[data-mg-link-info]").textContent = "Das ist keine gültige Web-Adresse (https://…)."; return; }
    laden(); const l = linksVon(id); l.push({n, u, std: !l.some(x => x.std)}); D().links[id] = l.slice(0, LINK_MAX); speichern(); eigeneNeu(id); return;
  }
  const ls = t.closest("[data-mg-link-std]"); if (ls && id) { laden(); const l = linksVon(id), i = +ls.dataset.mgLinkStd; l.forEach((x, j) => { x.std = j === i ? !x.std : false; }); D().links[id] = l; speichern(); eigeneNeu(id); return; }
  const lw = t.closest("[data-mg-link-weg]"); if (lw && id) { laden(); const l = linksVon(id); l.splice(+lw.dataset.mgLinkWeg, 1); if (l.length && !l.some(x => x.std)) l[0].std = true; if (l.length) D().links[id] = l; else delete D().links[id]; speichern(); eigeneNeu(id); return; }
  const ab = t.closest("[data-mg-ab]"); if (ab && id) { ablegen(id, ab.dataset.mgAb || null, mediumVon(id)); if (!$("#mgDetail").hidden) detailAuf(id); return; }
  const kap = t.closest("[data-mg-kap]"); if (kap && id) { standSetzen(id, (D().stand[id]?.k || 0) + +kap.dataset.mgKap); return; }
  if (t.closest("[data-mg-weg]") && id) return ablegen(id, null);
  if (t.closest("[data-mg-lesen]") && id) {   // eigener Standard-Link: direkt dorthin; Anime: nächste Folge vorausgewählt
    const l = standardLink(id); if (l) { window.open(adresseFuellen(l.u, id), "_blank", "noopener"); return; }
    return detailAuf(id, A === "anime" ? (D().stand[id]?.k || 0) + 1 : undefined);
  }
  if (t.closest("a,input,button")) return;
  if (id && t.closest(".mg-karte,.mg-eintrag,.mg-zl")) detailAuf(id);
}
function aenderung(ev) { const w = ev.target.closest("[data-mg-kap-wert]"); if (w) { const id = idVon(w); if (id) standSetzen(id, w.value); } }
document.addEventListener("keydown", ev => {
  if (ev.key === "Enter" && ev.target.matches?.(".mg-karte,.mg-eintrag")) detailAuf(+ev.target.dataset.mgId);
  if (ev.key === "Enter" && ev.target.matches?.("[data-mg-link-url],[data-mg-link-name],[data-mg-vorlage-url],[data-mg-vorlage-name],[data-mg-folge-nr]")) { ev.preventDefault(); ev.target.parentElement.querySelector("[data-mg-link-add],[data-mg-vorlage-add],[data-mg-folge-los]")?.click(); }
});

// ---------- Ziehen und Ablegen (Maus und Touch) ----------
// Maus: sofort nach ein paar Pixeln. Touch: kurz gedrückt halten, damit normales Scrollen weiter geht.
function ziehStart(ev) {
  const karte = ev.target.closest(".mg-karte,.mg-eintrag"); if (!karte || ev.target.closest("button,input,a") || ev.button > 0) return;
  const id = +karte.dataset.mgId, touch = ev.pointerType !== "mouse";
  M.ziehen = {id, karte, x0: ev.clientX, y0: ev.clientY, lief: false, bereit: !touch, pid: ev.pointerId, timer: touch ? setTimeout(() => { if (M.ziehen) { M.ziehen.bereit = true; navigator.vibrate?.(15); karte.classList.add("mg-gehalten"); } }, 280) : 0};
  addEventListener("pointermove", ziehBewegen, {passive: false}); addEventListener("pointerup", ziehEnde); addEventListener("pointercancel", ziehAbbruch);
}
function zielUnter(x, y) { const el = document.elementFromPoint(x, y); return el?.closest("[data-mg-ziel]") || null; }
function ziehBewegen(ev) {
  const z = M.ziehen; if (!z || ev.pointerId !== z.pid) return;
  const d = Math.hypot(ev.clientX - z.x0, ev.clientY - z.y0);
  if (!z.lief) {
    if (!z.bereit) { if (d > 10) ziehAbbruch(); return; }   // Touch: vor dem Halten bewegt = scrollen
    if (d < 6) return;
    z.lief = true; const img = z.karte.querySelector(".mg-cover")?.cloneNode(true);
    z.geist = document.createElement("div"); z.geist.className = "mg-geist"; if (img) z.geist.appendChild(img);
    document.body.appendChild(z.geist); document.body.classList.add("mg-zieht"); z.karte.classList.add("mg-quelle-karte");
  }
  ev.preventDefault();
  z.geist.style.transform = `translate(${ev.clientX - 40}px,${ev.clientY - 56}px) rotate(-6deg)`;
  const ziel = zielUnter(ev.clientX, ev.clientY); document.querySelectorAll("[data-mg-ziel]").forEach(x => x.classList.toggle("mg-drueber", x === ziel));
  if (ev.clientY < 60) scrollBy(0, -12); else if (ev.clientY > innerHeight - 60) scrollBy(0, 12);
}
function ziehEnde(ev) {
  const z = M.ziehen; if (!z) return;
  if (z.lief) { const ziel = zielUnter(ev.clientX, ev.clientY); if (ziel) ablegen(z.id, ziel.dataset.mgZiel, mediumVon(z.id)); setTimeout(() => { M.ziehen = null; }, 0); }
  ziehAufraeumen(!z.lief);
}
function ziehAbbruch() { ziehAufraeumen(true); }
function ziehAufraeumen(sofort) {
  const z = M.ziehen; if (!z) return; clearTimeout(z.timer);
  z.geist?.remove(); z.karte?.classList.remove("mg-gehalten", "mg-quelle-karte"); document.body.classList.remove("mg-zieht");
  document.querySelectorAll(".mg-drueber").forEach(x => x.classList.remove("mg-drueber"));
  removeEventListener("pointermove", ziehBewegen); removeEventListener("pointerup", ziehEnde); removeEventListener("pointercancel", ziehAbbruch);
  if (sofort) M.ziehen = null;
}
// Touch: während des Ziehens nicht scrollen; gehaltene Karte öffnet kein Kontextmenü
document.addEventListener("touchmove", ev => { if (M.ziehen?.bereit) ev.preventDefault(); }, {passive: false});
document.addEventListener("contextmenu", ev => { if (ev.target.closest?.(".mg-karte,.mg-eintrag")) ev.preventDefault(); });

// Start
addEventListener("storage", ev => { if (ev.key === C().key) { laden(); if (M.offen) { zeichnenRegale(); zeichnenKopf(); zeichnenTreffer(); } } });
const start = () => { aufbauen(); umziehen(); const a = hashArt(); if (a) tabSetzen("manga", true, a); };
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
