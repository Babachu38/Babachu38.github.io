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
// Listen wie bei MyAnimeList: Status pro Serie im Regal („plan“ = Plan-Regal), eigene Bewertung 1–10, private Notiz
const STATUS = ["lauf", "fertig", "pause", "ab"];
const STATUS_TEXT = {anime: {lauf: "Schaue ich", fertig: "Fertig", pause: "Pausiert", ab: "Abgebrochen", plan: "Plan to Watch"},
                     manga: {lauf: "Lese ich", fertig: "Fertig", pause: "Pausiert", ab: "Abgebrochen", plan: "Plan to Read"}};
const STATUS_ICON = {lauf: "▶", fertig: "✓", pause: "⏸", ab: "✕", plan: "📌"};
const STATUS_API = {anime: {lauf: "watching", fertig: "completed", pause: "on_hold", ab: "dropped", plan: "plan_to_watch"},
                    manga: {lauf: "reading", fertig: "completed", pause: "on_hold", ab: "dropped", plan: "plan_to_read"}};
const NOTEN = {10: "Meisterwerk", 9: "Großartig", 8: "Sehr gut", 7: "Gut", 6: "Ordentlich", 5: "Mittelmaß", 4: "Schwach", 3: "Sehr schwach", 2: "Schrecklich", 1: "Katastrophe"};
// Suchfilter: [Jikan-Wert, Anzeige, AniList-Wert]
const TYPEN = {anime: [["tv", "TV-Serie", "TV"], ["movie", "Film", "MOVIE"], ["ova", "OVA", "OVA"], ["ona", "ONA", "ONA"], ["special", "Special", "SPECIAL"]],
               manga: [["manga", "Manga", "MANGA|JP"], ["manhwa", "Manhwa", "MANGA|KR"], ["manhua", "Manhua", "MANGA|CN"], ["lightnovel", "Light Novel", "NOVEL"], ["oneshot", "One-Shot", "ONE_SHOT"]]};
const STATUSF = {anime: [["airing", "Läuft gerade", "RELEASING"], ["complete", "Abgeschlossen", "FINISHED"], ["upcoming", "Angekündigt", "NOT_YET_RELEASED"]],
                 manga: [["publishing", "Läuft", "RELEASING"], ["complete", "Abgeschlossen", "FINISHED"], ["hiatus", "Pausiert", "HIATUS"], ["upcoming", "Angekündigt", "NOT_YET_RELEASED"]]};
const GENRES = [[1, "Action", "Action"], [2, "Abenteuer", "Adventure"], [4, "Komödie", "Comedy"], [8, "Drama", "Drama"], [10, "Fantasy", "Fantasy"], [14, "Horror", "Horror"],
  [7, "Mystery", "Mystery"], [22, "Romanze", "Romance"], [24, "Sci-Fi", "Sci-Fi"], [36, "Slice of Life", "Slice of Life"], [30, "Sport", "Sports"], [37, "Übernatürlich", "Supernatural"],
  [41, "Thriller", "Thriller"], [18, "Mecha", "Mecha"], [19, "Musik", "Music"], [40, "Psychologisch", "Psychological"]];
const SORTEN = [["", "Beliebtheit"], ["score", "Bewertung"], ["neu", "Neueste"]];
const FILTER_LEER = () => ({typ: "", status: "", genre: "", jahr: "", sort: ""});
let A = ["manga", "anime"].includes(localStorage.getItem("animangaArt")) ? localStorage.getItem("animangaArt") : "manga";
const KX = {manga: {daten: null, treffer: [], suche: "", laedt: false, fehler: "", cache: new Map(), details: new Map(), seite: 1, mehr: false, folgen: new Map(), filter: FILTER_LEER(), lauf: 0},
  anime: {daten: null, treffer: [], suche: "", laedt: false, fehler: "", cache: new Map(), details: new Map(), seite: 1, mehr: false, folgen: new Map(), filter: FILTER_LEER(), lauf: 0}};
const M = {ziehen: null, offen: false, ansicht: "entdecken", regalFilter: {manga: "", anime: ""}, extra: new Map()};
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
    liste: d.liste && typeof d.liste === "object" ? d.liste : {},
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
// Status einer Serie: plan (Plan-Regal), lauf/fertig/pause/ab (Regal) oder null (nirgends)
const statusVon = (id, d = D()) => d.plan.includes(id) ? "plan" : d.regal.includes(id)
  ? (STATUS.includes(d.liste[id]?.s) ? d.liste[id].s : (d.info[id]?.k && (d.stand[id]?.k || 0) >= d.info[id].k ? "fertig" : "lauf")) : null;
const noteVon = (id, d = D()) => d.liste[id]?.b || 0;
function listeSetzen(id, was, d = D()) {
  const x = {...(d.liste[id] || {}), ...was};
  for (const k of Object.keys(x)) if (x[k] === undefined || x[k] === "" || x[k] === 0) delete x[k];
  if (Object.keys(x).length) d.liste[id] = x; else delete d.liste[id];
}
const minutenAus = t => { const h = /(\d+)\s*hr/.exec(t || ""), m = /(\d+)\s*min/.exec(t || ""); return ((h ? +h[1] * 60 : 0) + (m ? +m[1] : 0)) || null; };
const anzahlVon = m => A === "anime" ? (Number.isInteger(m.episodes) ? m.episodes : null) : (Number.isInteger(m.chapters) ? m.chapters : null);
function infoMerken(m) {
  if (!m?.id) return;
  const c = m.coverImage?.large || m.c || "", alt = D().info[m.id] || {};
  D().info[m.id] = {t: String(m.title?.userPreferred || m.title?.english || m.title?.romaji || m.t || alt.t || "?").slice(0, 120), c: COVER_OK.test(c) ? c : alt.c || "",
    k: anzahlVon(m) ?? m.k ?? alt.k ?? null, f: null, s: m.status || m.s || alt.s || null,
    typ: m.typ || alt.typ || "", g: m.genres?.length ? m.genres.slice(0, 4) : alt.g || [], d: m.dauer || alt.d || null, j: m.startDate?.year || alt.j || null};
  if (A === "anime" && m.crunchy) D().info[m.id].cr = m.crunchy;   // Crunchyroll-Seite der Serie
}
function ablegen(id, regal, m) {
  const schon = D().info[id]; laden(); if (schon && !D().info[id]) D().info[id] = schon; if (m) infoMerken(m); if (!D().info[id]) return;
  const d = D(), war = d.plan.includes(id) ? "plan" : d.regal.includes(id) ? "regal" : null;
  d.plan = d.plan.filter(x => x !== id); d.regal = d.regal.filter(x => x !== id);
  if (regal) d[regal].unshift(id);
  if (regal === "plan") listeSetzen(id, {s: undefined});
  else if (regal === "regal" && war !== "regal") listeSetzen(id, {s: d.info[id].k && (d.stand[id]?.k || 0) >= d.info[id].k ? "fertig" : "lauf"});
  else if (!regal) delete d.liste[id];
  speichern(); zeichnenRegale(); zeichnenTreffer();
  if (regal && war !== regal) { toast(`${regal === "plan" ? "📌 " + C().plan : C().ri + " " + C().regal}: ${d.info[id].t}`); malMerken(id, {status: statusVon(id, d)}); }
}
function standSetzen(id, k, bewusst) {
  const schon = D().info[id]; laden(); if (schon && !D().info[id]) D().info[id] = schon;   // Titel aus der Detailansicht nicht verlieren
  const d = D(), max = d.info[id]?.k; k = Math.max(0, Math.min(max || 99999, Math.floor(+k || 0)));
  d.stand[id] = {k, z: Date.now()};
  if (k > 0) { d.zuletzt = {id, k, z: Date.now()}; if (!d.regal.includes(id)) { d.plan = d.plan.filter(x => x !== id); d.regal.unshift(id); } }   // wer liest/schaut, hat die Serie im Regal
  // Status wie bei MAL: angefangen → „Schaue/Lese ich“, letzte Folge → „Fertig“, wieder zurück → „Schaue/Lese ich“
  const st = d.liste[id]?.s;
  if (k > 0 && max && k >= max && st !== "fertig") { listeSetzen(id, {s: "fertig"}); toast(`🎉 Fertig: ${d.info[id]?.t || ""}`); }
  else if (k > 0 && d.regal.includes(id) && !st) listeSetzen(id, {s: "lauf"});
  else if (st === "fertig" && max && k < max) listeSetzen(id, {s: "lauf"});
  speichern(); zeichnenRegale(); zeichnenKopf();
  malMerken(id, {n: k, status: statusVon(id, d) || undefined, bewusst: !!bewusst});
  const sw = $("#mgDetail [data-mg-status]"); if (sw) sw.value = statusVon(id, d) || "";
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
  const d = datenLesen(art), eintrag = id => { const i = d.info[id]; if (!i) return null; const st = statusVon(id, d), b = d.liste[id]?.b || 0;
    return {id, t: i.t.slice(0, 80), c: coverKurz(i.c), k: d.stand[id]?.k || 0, ...(st && st !== "plan" ? {s: st} : {}), ...(b ? {b} : {})}; };
  const z = d.zuletzt && d.info[d.zuletzt.id] ? {...eintrag(d.zuletzt.id), k: d.zuletzt.k, z: d.zuletzt.z} : null;
  return {zuletzt: z, regal: d.regal.slice(0, 24).map(eintrag).filter(Boolean), plan: d.plan.slice(0, 18).map(eintrag).filter(Boolean)};
}
window.mangaProfil = () => profilVon("manga");
window.animeProfil = () => profilVon("anime");
window.mangaPruefen = p => {
  if (!p || typeof p !== "object") return null;
  const eintrag = x => x && Number.isInteger(x.id) && x.id > 0 && x.id < 1e8 ? {id: x.id, t: String(x.t || "").slice(0, 80), c: coverLang(x.c), k: Math.max(0, Math.min(99999, Math.floor(+x.k || 0))),
    s: STATUS.includes(x.s) ? x.s : null, b: Number.isInteger(x.b) && x.b >= 1 && x.b <= 10 ? x.b : 0} : null;
  const z = eintrag(p.zuletzt);
  return {zuletzt: z ? {...z, z: Math.max(0, Math.min(Date.now() + 864e5, +p.zuletzt.z || 0))} : null,
    regal: (Array.isArray(p.regal) ? p.regal : []).slice(0, 24).map(eintrag).filter(Boolean), plan: (Array.isArray(p.plan) ? p.plan : []).slice(0, 18).map(eintrag).filter(Boolean)};
};
window.animePruefen = window.mangaPruefen;
function profilHTML(p, art) {
  p = window.mangaPruefen(p); if (!p || (!p.zuletzt && !p.regal.length && !p.plan.length)) return "";
  const c = ART[art], ein = art === "anime" ? "Folge" : "Kap.";
  const cover = x => `<a class="mgp-cover${x.s ? " st-" + x.s : ""}" href="https://myanimelist.net/${art}/${x.id}" target="_blank" rel="noopener" title="${e(x.t)}${x.k ? ` · ${ein} ${x.k}` : ""}${x.s ? ` · ${STATUS_TEXT[art][x.s]}` : ""}${x.b ? ` · ★ ${x.b}` : ""}">${x.c ? `<img src="${e(x.c)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span>${e(x.t.slice(0, 2))}</span>`}${x.k ? `<b>${x.k}</b>` : ""}${x.b ? `<em>★${x.b}</em>` : ""}</a>`;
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
    status: STATUS_MAL[j.status] || null, typ: j.type || "", startDate: {year: (j.published || j.aired)?.prop?.from?.year || j.year || null}, score: j.score || null, dauer: minutenAus(j.duration),
    genres: [...(j.genres || []), ...(j.themes || [])].map(g => g.name).slice(0, 8), description: String(j.synopsis || "").replace(/\s*\[Written by MAL Rewrite\]\s*$/, ""), siteUrl: j.url,
    strom, crunchy: strom.find(istCrunchy)?.url || null, extern: (j.external || []).map(x => ({site: x.name, url: x.url, type: "INFO", language: null}))};
}
const FORMAT = {MANGA: "Manga", ONE_SHOT: "One-Shot", NOVEL: "Novel", TV: "TV", TV_SHORT: "TV Short", MOVIE: "Movie", OVA: "OVA", ONA: "ONA", SPECIAL: "Special", MUSIC: "Music"};
const ANI_FELDER = "idMal title{romaji english userPreferred} coverImage{large} chapters volumes episodes duration status format startDate{year} averageScore genres";
function normAni(x) {   // AniList-Eintrag in dieselbe Form wie normMal – Nummer ist die MAL-Nummer
  const c = x.coverImage?.large || "", links = (x.externalLinks || []).filter(l => linkOk(l.url));
  const strom = links.filter(l => l.type === "STREAMING");
  return {id: x.idMal, title: {userPreferred: x.title?.english || x.title?.userPreferred || x.title?.romaji, romaji: x.title?.romaji, english: x.title?.english}, coverImage: {large: COVER_OK.test(c) ? c : "", color: null},
    chapters: Number.isInteger(x.chapters) ? x.chapters : null, volumes: Number.isInteger(x.volumes) ? x.volumes : null, episodes: Number.isInteger(x.episodes) ? x.episodes : null,
    status: x.status || null, typ: FORMAT[x.format] || "", startDate: {year: x.startDate?.year || null}, score: x.averageScore ? x.averageScore / 10 : null, dauer: x.duration || null,
    genres: (x.genres || []).slice(0, 8), description: textAus(x.description || ""), siteUrl: `https://myanimelist.net/${A}/${x.idMal}`,
    strom, crunchy: strom.find(istCrunchy)?.url || null, extern: [], externalLinks: links.filter(l => l.type !== "SOCIAL")};
}
const hatFilter = f => Object.values(f || {}).some(Boolean);
async function aniSuchen(text, seite, f = FILTER_LEER()) {
  // nur Variablen deklarieren, die auch benutzt werden (sonst lehnt GraphQL die Abfrage ab)
  const args = [`type:${A === "anime" ? "ANIME" : "MANGA"}`, "isAdult:false"], decl = ["$p:Int"], vars = {p: seite};
  const neu = (n, t, v) => { decl.push(`$${n}:${t}`); vars[n] = v; };
  if (text) { neu("s", "String", text); args.push("search:$s"); }
  const ty = TYPEN[A].find(x => x[0] === f.typ); if (ty) { const [fmt, land] = ty[2].split("|"); args.push(`format:${fmt}`); if (land) args.push(`countryOfOrigin:"${land}"`); }
  const st = STATUSF[A].find(x => x[0] === f.status); if (st) args.push(`status:${st[2]}`);
  const ge = GENRES.find(x => String(x[0]) === String(f.genre)); if (ge) { neu("g", "String", ge[2]); args.push("genre:$g"); }
  const jahr = +f.jahr; if (jahr >= 1900 && jahr <= 2100) {
    if (A === "anime") { neu("j", "Int", jahr); args.push("seasonYear:$j"); }
    else { neu("v", "FuzzyDateInt", jahr * 10000); neu("b", "FuzzyDateInt", jahr * 10000 + 1231); args.push("startDate_greater:$v", "startDate_lesser:$b"); }
  }
  if (!text && !hatFilter(f)) args.push("status:RELEASING", "sort:TRENDING_DESC");
  else args.push(`sort:${{score: "SCORE_DESC", neu: "START_DATE_DESC"}[f.sort] || (text ? "SEARCH_MATCH" : "POPULARITY_DESC")}`);
  const d = await anilist(`query(${decl.join(",")}){Page(page:$p,perPage:24){pageInfo{hasNextPage} media(${args.join(",")}){${ANI_FELDER}}}}`, vars);
  return {liste: (d.Page?.media || []).filter(x => Number.isInteger(x.idMal)).map(normAni), mehr: !!d.Page?.pageInfo?.hasNextPage};
}
async function aniDetails(idMal) {
  const d = await anilist(`query($m:Int){Media(idMal:$m,type:${A === "anime" ? "ANIME" : "MANGA"}){${ANI_FELDER} description externalLinks{site url type language}}}`, {m: idMal});
  if (!d.Media) throw new Error("nicht_da");
  return normAni(d.Media);
}
function jikanPfad(text, seite, f) {
  if (!text && !hatFilter(f)) return `${C().trend}&limit=24&page=${seite}`;
  const q = new URLSearchParams({sfw: "true", limit: "24", page: String(seite)});
  if (text) q.set("q", text);
  if (f.typ) q.set("type", f.typ);
  if (f.status) q.set("status", f.status);
  if (f.genre) q.set("genres", String(A === "manga" && +f.genre === 41 ? 45 : f.genre));   // „Suspense“ hat bei Manga eine andere Nummer
  // Beliebtheit = meiste Mitglieder; Bewertung und Neueste absteigend. Mit Suchtext ohne Sortierung: Relevanz.
  if (f.sort === "score") { q.set("order_by", "score"); q.set("sort", "desc"); }
  else if (f.sort === "neu") { q.set("order_by", "start_date"); q.set("sort", "desc"); }
  else if (!text) { q.set("order_by", "members"); q.set("sort", "desc"); }
  return `/${A}?${q}`;
}
async function suchen(text, seite = 1) {
  const k = K(), f = {...k.filter}, key = JSON.stringify([text, seite, f]);
  if (k.cache.has(key)) return k.cache.get(key);
  let d;
  // Jahres-Filter kann Jikan nicht sauber (laufende Serien fallen raus) → dafür AniList
  if (+f.jahr) { const out = await aniSuchen(text, seite, f); k.cache.set(key, out); return out; }
  try { d = await jikan(jikanPfad(text, seite, f)); }
  catch (err) { if (err.message !== "jikan_aus") throw err; const out = await aniSuchen(text, seite, f); k.cache.set(key, out); return out; }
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
      <h2 id="mgTitel"></h2><small id="mgSub"></small><div class="mg-kopf-links"><button type="button" class="mg-textknopf" data-mg-quellen id="mgQuellenKnopf"></button><a class="mg-textknopf" id="mgAniCliKnopf" href="anime-app/" target="_blank" rel="noopener" title="Eigene Anime-Browser-Demo (simuliert, kein echtes Streaming)" hidden>▶ ani-cli (Web-Demo)</a><span class="mg-mal-box" id="mgMalBox"></span></div></div><div class="mg-zuletzt" id="mgZuletzt"></div></header>
    <nav class="mg-ansichten" id="mgAnsichten" aria-label="Ansicht"></nav>
    <div class="mg-bereich">
    <aside class="mg-regale" aria-label="Deine Regale">
      <section class="mg-glas mg-regal" data-mg-ziel="plan"><h3><span id="mgPlanName"></span> <small id="mgAnzPlan"></small></h3><div class="mg-regal-liste" id="mgPlan"></div></section>
      <section class="mg-glas mg-regal" data-mg-ziel="regal"><h3><span id="mgRegalName"></span> <small id="mgAnzRegal"></small></h3><div class="mg-status-chips" id="mgStatusChips" role="group" aria-label="Nach Status filtern"></div><div class="mg-regal-liste" id="mgRegal"></div></section>
    </aside>
    <section class="mg-glas mg-such mg-ansicht" data-ansicht="entdecken" aria-label="Suche"><div class="mg-suchzeile"><span aria-hidden="true">🔍</span><input id="mgSuche" type="search" autocomplete="off" aria-label="Suchen"></div>
      <div class="mg-filter" id="mgFilter"></div>
      <p class="mg-tipp" id="mgTipp"></p><div class="mg-treffer" id="mgTreffer" aria-live="polite"></div>
      <div class="mg-mehr"><button type="button" class="mg-knopf" id="mgMehr" hidden>Mehr laden</button></div></section>
    <section class="mg-glas mg-ansicht" data-ansicht="kalender" id="mgKalender" aria-label="Season-Kalender" hidden></section>
    <section class="mg-glas mg-ansicht" data-ansicht="statistik" id="mgStatistik" aria-label="Statistiken" hidden></section>
    <section class="mg-glas mg-ansicht" data-ansicht="freunde" id="mgFreunde" aria-label="Freunde" hidden></section>
    </div>
    <p class="mg-quelle"><span id="mgQuelleText"></span> Daten und Cover: <a href="https://myanimelist.net" target="_blank" rel="noopener">MyAnimeList</a> (über <a href="https://jikan.moe" target="_blank" rel="noopener">Jikan</a>; wenn Jikan ausfällt: <a href="https://anilist.co" target="_blank" rel="noopener">AniList</a>).</p>`;
  vor.parentNode.insertBefore(s, vor);
  const dlg = document.createElement("div"); dlg.className = "mg-detail-hinter"; dlg.id = "mgDetail"; dlg.hidden = true; dlg.setAttribute("role", "dialog"); dlg.setAttribute("aria-modal", "true"); dlg.setAttribute("aria-label", "Details");
  document.body.appendChild(dlg);
  let t = 0;
  $("#mgSuche").addEventListener("input", ev => { clearTimeout(t); const v = ev.target.value.trim(); t = setTimeout(() => trefferLaden(v.length >= 2 ? v : ""), 450); });
  $("#mgMehr").addEventListener("click", () => trefferLaden(K().suche, K().seite + 1));
  $("#mgAniCliKnopf").addEventListener("click", ev => ev.stopPropagation());  // eigener Link: oeffnet /anime-app/ im neuen Tab
  s.addEventListener("click", klick); dlg.addEventListener("click", klick);
  s.addEventListener("change", aenderung); dlg.addEventListener("change", aenderung);
  s.addEventListener("pointerdown", ziehStart);
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && !dlg.hidden) detailZu(); });
}
function texteSetzen() {   // alles, was sich zwischen Manga und Anime unterscheidet
  const c = C();
  $("#mgTitel").innerHTML = `${c.titel[0]}<span>${c.titel[1]}</span>`; $("#mgSub").textContent = c.sub;
  $("#mgQuellenKnopf").textContent = A === "anime" ? "⚙ Meine Anime-Quellen" : "⚙ Meine Lese-Quellen";
  $("#mgAniCliKnopf").hidden = A !== "anime";
  $("#mgPlanName").textContent = "📌 " + c.plan; $("#mgRegalName").textContent = c.ri + " " + c.regal;
  $("#mgSuche").placeholder = c.such; $("#mgSuche").value = K().suche;
  $("#mgTipp").innerHTML = `Ziehe eine Serie auf <b>${c.plan}</b> oder <b>${c.regal}</b> – oder tippe sie an.${A === "anime" ? " Beim Antippen wählst du die Folge und schaust sie auf Crunchyroll." : ""}`;
  $("#mgQuelleText").textContent = c.quelle;
  document.querySelectorAll("[data-mg-art]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mgArt === A)));
  filterZeichnen(); malBoxZeichnen();
}
const ANSICHTEN = () => [["entdecken", "🔍 Entdecken"], ...(A === "anime" ? [["kalender", "📅 Season-Kalender"]] : []), ["statistik", "📊 Statistik"], ["freunde", "👥 Freunde"]];
function ansichtSetzen(v) {
  if (!ANSICHTEN().some(([k]) => k === v)) v = "entdecken";
  M.ansicht = v;
  $("#mgAnsichten").innerHTML = ANSICHTEN().map(([k, n]) => `<button type="button" data-mg-ansicht="${k}" aria-pressed="${k === v}">${n}</button>`).join("");
  document.querySelectorAll("#mangaSeite .mg-ansicht").forEach(x => { x.hidden = x.dataset.ansicht !== v; });
  if (v === "kalender") kalenderZeigen(); else if (v === "statistik") statistikZeigen(); else if (v === "freunde") freundeZeigen();
}
function filterZeichnen() {
  const f = K().filter, sel = (name, liste, wert, leer) => `<select data-mg-f="${name}" aria-label="${leer}"><option value="">${leer}</option>${liste.map(([v, n]) => `<option value="${v}"${String(wert) === String(v) ? " selected" : ""}>${e(n)}</option>`).join("")}</select>`;
  $("#mgFilter").innerHTML = sel("typ", TYPEN[A], f.typ, "Alle Typen") + sel("status", STATUSF[A], f.status, "Jeder Status") + sel("genre", GENRES.map(g => [g[0], g[1]]), f.genre, "Alle Genres")
    + `<input type="number" data-mg-f="jahr" min="1950" max="2100" placeholder="Jahr" value="${e(f.jahr)}" aria-label="Jahr">`
    + `<select data-mg-f="sort" aria-label="Sortierung">${SORTEN.map(([v, n]) => `<option value="${v}"${f.sort === v ? " selected" : ""}>Sortieren: ${n}</option>`).join("")}</select>`
    + (hatFilter(f) ? `<button type="button" class="mg-textknopf" data-mg-f-weg>Filter zurücksetzen</button>` : "");
}
function artSetzen(art, still) {
  if (!ART[art]) return; A = art; try { localStorage.setItem("animangaArt", art); } catch {}
  laden(); texteSetzen(); zeichnenKopf(); zeichnenRegale(); zeichnenTreffer(); ansichtSetzen(M.ansicht);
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
  const k = K(), art = A, lauf = ++k.lauf;
  k.suche = text; k.laedt = true; k.fehler = ""; if (seite === 1) { k.treffer = []; zeichnenTreffer(); }
  try { const r = await suchen(text, seite); if (k.lauf !== lauf) return; k.treffer = seite === 1 ? r.liste : [...k.treffer, ...r.liste.filter(x => !k.treffer.some(y => y.id === x.id))]; k.seite = seite; k.mehr = r.mehr; }
  catch (err) { if (k.lauf !== lauf) return; k.fehler = err.message === "zu_viele" ? "Zu viele Anfragen gerade – in einer Minute nochmal versuchen." : "Die Suche hat nicht geklappt – MyAnimeList und AniList antworten gerade nicht. Später nochmal versuchen."; }
  k.laedt = false; if (A === art) zeichnenTreffer();
}
const status = s => ({FINISHED: "abgeschlossen", RELEASING: "läuft", AIRING: "läuft gerade", NOT_YET_RELEASED: "angekündigt", NOT_YET_AIRED: "angekündigt", HIATUS: "pausiert", CANCELLED: "abgebrochen"}[s] || "");
const coverHTML = (c, t, f) => c ? `<img src="${e(c)}" alt="" loading="lazy" draggable="false" referrerpolicy="no-referrer">` : `<span class="mg-cover-leer" style="${f ? `background:${f}` : ""}">${e(String(t || "?").slice(0, 2))}</span>`;
function zeichnenTreffer() {
  const el = $("#mgTreffer"); if (!el) return; const d = D(), k = K(), c = C();
  if (k.fehler) { el.innerHTML = `<p class="mg-info">${e(k.fehler)}</p>`; $("#mgMehr").hidden = true; return; }
  if (!k.treffer.length) { el.innerHTML = k.laedt ? `<p class="mg-info">Lädt …</p>` : `<p class="mg-info">${k.suche || hatFilter(k.filter) ? "Nichts gefunden." : ""}</p>`; $("#mgMehr").hidden = true; return; }
  const fr = freundeMit();
  el.innerHTML = (k.suche || hatFilter(k.filter) ? "" : `<p class="mg-info mg-trend">🔥 ${A === "anime" ? "Läuft gerade" : "Gerade beliebt"}</p>`) + k.treffer.map(m => {
    const t = m.title?.userPreferred || m.title?.english || m.title?.romaji || "?", wo = statusVon(m.id, d), n = anzahlVon(m), fn = fr.get(m.id)?.length || 0;
    return `<article class="mg-karte${wo ? " drin" : ""}" data-mg-id="${m.id}" tabindex="0">
      <div class="mg-cover">${coverHTML(COVER_OK.test(m.coverImage?.large || "") ? m.coverImage.large : "", t)}${wo ? `<i class="mg-marke st-${wo}" title="${e(STATUS_TEXT[A][wo])}">${STATUS_ICON[wo]}</i>` : ""}${fn ? `<i class="mg-fr-marke" title="${fn} ${fn === 1 ? "Freund hat" : "Freunde haben"} das im Regal">👥${fn}</i>` : ""}${A === "anime" && m.crunchy ? `<i class="mg-cr" title="Auf Crunchyroll">CR</i>` : ""}</div>
      <b>${e(t)}</b><small>${[m.typ && !["Manga", "TV"].includes(m.typ) ? m.typ : "", m.startDate?.year, n ? `${n} ${A === "anime" ? (n === 1 ? "Folge" : "Folgen") : "Kap."}` : status(m.status)].filter(Boolean).map(e).join(" · ")}</small>
      <div class="mg-schnell"><button type="button" data-mg-ab="plan" title="${c.plan}" aria-label="Auf ${c.plan}">📌</button><button type="button" data-mg-ab="regal" title="${c.regal}" aria-label="Ins Regal">${c.ri}</button></div></article>`;
  }).join("");
  $("#mgMehr").hidden = !k.mehr;
}
function regalEintrag(id) {
  const d = D(), i = d.info[id], c = C(); if (!i) return "";
  const k = d.stand[id]?.k || 0, p = i.k ? Math.min(100, k / i.k * 100) : 0, std = standardLink(id), st = statusVon(id, d), b = noteVon(id, d);
  const air = A === "anime" ? AIR.map.get(id) : null, neu = air?.aus && air.status === "RELEASING" && k > 0 && air.aus > k && st === "lauf" ? air.aus - k : 0;
  return `<article class="mg-eintrag st-${st}" data-mg-id="${id}" tabindex="0"><div class="mg-cover">${coverHTML(i.c, i.t)}${st && st !== "plan" ? `<i class="mg-st st-${st}" title="${e(STATUS_TEXT[A][st])}">${STATUS_ICON[st]}</i>` : ""}</div>
    <div class="mg-e-text"><b>${e(i.t)}</b><small>${k ? `${c.einheit} ${k}${i.k ? ` / ${i.k}` : ""}` : "noch nicht angefangen"}${b ? ` · <span class="mg-note">★ ${b}</span>` : ""}${neu ? ` · <span class="mg-neu">+${neu} neu</span>` : ""}${air?.next && st !== "fertig" ? ` · <span class="mg-bald" data-mg-zeit="${air.next.at}">${e(countdown(air.next.at))}</span>` : ""}</small>${i.k ? `<i class="mg-balken"><i style="width:${p}%"></i></i>` : ""}
      <div class="mg-e-knoepfe">${std || A === "anime" ? `<button type="button" class="mg-haupt" data-mg-lesen title="${e(std ? std.n || hostVon(std.u) : `${c.einheit} ${k + 1} wählen`)}" aria-label="${c.verb}">▶</button>` : ""}<button type="button" data-mg-kap="-1" aria-label="Eins zurück">−</button><button type="button" data-mg-kap="1" aria-label="Eins weiter">+1 ${c.kurzE}</button><button type="button" data-mg-weg aria-label="Entfernen" title="Entfernen">✕</button></div></div></article>`;
}
function zeichnenRegale() {
  const d = D(), c = C(); if (!$("#mgPlan")) return;
  const rf = M.regalFilter[A], zahl = st => d.regal.filter(id => statusVon(id, d) === st).length;
  $("#mgStatusChips").innerHTML = d.regal.length ? [["", `Alle ${d.regal.length}`], ...STATUS.map(st => [st, `${STATUS_ICON[st]} ${zahl(st)}`])]
    .map(([v, n]) => `<button type="button" data-mg-rf="${v}" class="${rf === v ? "an" : ""}" aria-pressed="${rf === v}" title="${v ? e(STATUS_TEXT[A][v]) : "Alle"}">${n}</button>`).join("") : "";
  const regal = rf ? d.regal.filter(id => statusVon(id, d) === rf) : d.regal;
  $("#mgPlan").innerHTML = d.plan.length ? d.plan.map(regalEintrag).join("") : `<p class="mg-leer">${c.leerPlan}</p>`; $("#mgAnzPlan").textContent = d.plan.length ? `(${d.plan.length})` : "";
  $("#mgRegal").innerHTML = regal.length ? regal.map(regalEintrag).join("") : `<p class="mg-leer">${rf ? `Nichts mit „${e(STATUS_TEXT[A][rf])}“.` : c.leerRegal}</p>`; $("#mgAnzRegal").textContent = d.regal.length ? `(${d.regal.length})` : "";
  // offene Ansicht mitziehen (Status-Symbole, Zahlen)
  if (M.offen) { if (M.ansicht === "kalender") kalenderZeichnen(); else if (M.ansicht === "statistik") statistikZeichnen(); else if (M.ansicht === "freunde") freundeZeigen(); }
}
function zeichnenKopf() {
  const el = $("#mgZuletzt"); if (!el) return; const d = D(), c = C(), z = d.zuletzt, i = z && d.info[z.id];
  const std = i && standardLink(z.id);
  el.innerHTML = i ? `<div class="mg-zl" data-mg-id="${z.id}"><div class="mg-cover">${coverHTML(i.c, i.t)}</div><div><small>${c.zuletzt} · ${new Date(z.z).toLocaleDateString("de-DE")}</small><b>${e(i.t)}</b><span>${c.einheit} ${z.k}${i.k ? ` von ${i.k}` : ""}</span>
      <div class="mg-e-knoepfe"><button type="button" class="mg-haupt" data-mg-lesen>${std ? `▶ ${c.verb} · ${e(std.n || hostVon(std.u))}` : A === "anime" ? `▶ ${c.verb} · Folge ${z.k + 1}` : c.verb}</button><button type="button" data-mg-kap="1">+1 ${c.einheit}</button></div></div></div>`
    : `<p class="mg-info">${c.nichts}</p>`;
  if (A === "anime") {
    const bald = [...d.regal, ...d.plan].filter(id => statusVon(id, d) !== "fertig" && statusVon(id, d) !== "ab").map(id => ({id, a: AIR.map.get(id)})).filter(x => x.a?.next).sort((x, y) => x.a.next.at - y.a.next.at)[0];
    if (bald) el.insertAdjacentHTML("beforeend", `<button type="button" class="mg-naechste" data-mg-id="${bald.id}" data-mg-naechste>⏰ Nächste Folge: <b>${e(d.info[bald.id]?.t || "")}</b> · Folge ${bald.a.next.ep} <span data-mg-zeit="${bald.a.next.at}">${e(countdown(bald.a.next.at))}</span></button>`);
  }
}

// ---------- Details ----------
async function detailAuf(id, folgeWahl) {
  const dlg = $("#mgDetail"); dlg.hidden = false; document.body.classList.add("mg-modal");
  const i = laden().info[id] || (() => { const m = mediumVon(id); if (m) infoMerken(m); return D().info[id]; })();
  dlg.innerHTML = `<div class="mg-detail mg-glas" data-mg-id="${id}"><button type="button" class="mg-zu" data-mg-zu aria-label="Schließen">×</button><p class="mg-info">${i ? e(i.t) : ""} – lädt …</p></div>`;
  let m; try { m = await detailsHolen(id); } catch { const x = dlg.querySelector(".mg-info"); if (x) x.textContent = "Konnte die Details nicht laden."; return; }
  if (dlg.hidden || !dlg.querySelector(`[data-mg-id="${id}"]`)) return;
  infoMerken(m); const d = D(), c = C(), t = d.info[id].t, k = d.stand[id]?.k || 0, wo = d.plan.includes(id) ? "plan" : d.regal.includes(id) ? "regal" : "", n = anzahlVon(m);
  const st = statusVon(id, d) || "", note = noteVon(id, d), notiz = d.liste[id]?.n || "", fr = freundeMit().get(id) || [];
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
        <div class="mg-d-liste">
          <label><span>Status</span><select data-mg-status aria-label="Status"><option value=""${st ? "" : " selected"}>– nicht in der Liste –</option>${["lauf", "fertig", "pause", "ab", "plan"].map(x => `<option value="${x}"${st === x ? " selected" : ""}>${STATUS_ICON[x]} ${STATUS_TEXT[A][x]}</option>`).join("")}</select></label>
          <label><span>Deine Bewertung</span><select data-mg-note aria-label="Bewertung"><option value="0">– keine –</option>${[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map(x => `<option value="${x}"${note === x ? " selected" : ""}>★ ${x} · ${NOTEN[x]}</option>`).join("")}</select></label>
          ${wo ? `<button type="button" class="mg-knopf grau" data-mg-ab="">Entfernen</button>` : ""}</div>
        ${fr.length ? `<p class="mg-d-freunde">👥 ${fr.slice(0, 4).map(x => `<b>${e(x.name)}</b>${x.k ? ` <small>(${c.kurzE} ${x.k})</small>` : ""}`).join(", ")}${fr.length > 4 ? ` und ${fr.length - 4} weitere` : ""} ${fr.length === 1 ? "hat" : "haben"} das im Regal</p>` : ""}
        <div class="mg-mal-zeile" id="mgMalZeile" hidden></div></div></div>
    ${A === "anime" ? `<h4>Folge wählen</h4><div id="mgFolgen" class="mg-folgen"><p class="mg-info">Folgen werden geladen …</p></div><div id="mgFolgeWahl" class="mg-folge-wahl" hidden></div>` : ""}
    <div class="mg-d-stand"><span>${c.stand}</span><button type="button" data-mg-kap="-1" aria-label="Eins zurück">−</button><input type="number" min="0" ${n ? `max="${n}"` : ""} value="${k}" data-mg-kap-wert aria-label="${c.stand}"><button type="button" data-mg-kap="1" aria-label="Eins weiter">+</button>${n ? `<small>von ${n}</small>` : ""}</div>
    <label class="mg-notiz"><span>📝 Notiz <small>(nur für dich, wird nicht geteilt)</small></span><textarea data-mg-notiz maxlength="500" rows="2" placeholder="z. B. ab Folge 12 mit Freunden weiterschauen …">${e(notiz)}</textarea></label>
    ${A === "manga" ? `<h4>Offiziell lesen</h4>${offiziell.length ? `<div class="mg-links">${offiziell.map(l => linkHTML(l, true)).join("")}</div>` : `<p class="mg-info">Für diese Serie ist kein offizieller Online-Anbieter auf Deutsch, Englisch oder Türkisch bekannt. Schau beim Verlag oder in der Bücherei – oder bei deinen eigenen Lese-Links unten.</p>`}`
      : `${offiziell.length ? `<h4>Auch offiziell bei</h4><div class="mg-links">${offiziell.map(l => linkHTML(l, false)).join("")}</div>` : ""}`}
    <div class="mg-links">${info.map(l => linkHTML(l, false)).join("")}<a class="mg-link" href="${e(linkOk(m.siteUrl) || `https://myanimelist.net/${A}/${id}`)}" target="_blank" rel="noopener">🔗 MyAnimeList</a></div>
    <div id="mgEigene">${eigeneHTML(id)}</div>
    ${m.description ? `<p class="mg-beschreibung">${e(textAus(m.description)).replace(/\n+/g, "<br>")}</p>` : ""}</div>`;
  if (A === "anime") folgenZeigen(id, n, folgeWahl ?? null);
  malZeileLaden(id);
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
function mediumVon(id) { return K().treffer.find(x => x.id === id) || K().details.get(id) || M.extra.get(A + id) || null; }
// kleine Datensätze aus Kalender, Franchise-Liste und Freunde-Ansicht, damit Details/Ablegen auch dort klappen
function extraMerken(m) { if (m?.id) M.extra.set(A + m.id, m); return m; }
function klick(ev) {
  if (M.ziehen?.lief) return;
  const t = ev.target;
  const art = t.closest("[data-mg-art]"); if (art) return artSetzen(art.dataset.mgArt);
  const an = t.closest("[data-mg-ansicht]"); if (an) { ansichtSetzen(an.dataset.mgAnsicht); return; }
  const rf = t.closest("[data-mg-rf]"); if (rf) { M.regalFilter[A] = rf.dataset.mgRf; zeichnenRegale(); return; }
  if (t.closest("[data-mg-f-weg]")) { K().filter = FILTER_LEER(); filterZeichnen(); trefferLaden(K().suche); return; }
  if (t.closest("[data-mg-mal-verbinden]")) return malVerbinden();
  if (t.closest("[data-mg-mal-trennen]")) return malTrennen();
  if (t.closest("[data-mg-kal-meine]")) { KAL.nurMeine = !KAL.nurMeine; lsS("animeKalNurMeine", KAL.nurMeine); kalenderZeichnen(); return; }
  if (t.closest("[data-mg-kal-neu]")) { KAL.zeit = 0; kalenderZeigen(); return; }
  if (t.closest("[data-mg-fr-neu]")) { franchiseNeu(); return; }
  if (t.closest("[data-mg-freunde-auf]")) { try { gachaOeffnen("freunde"); } catch {} return; }
  const mu = t.closest("[data-mg-mal-uebernehmen]"); if (mu) { malUebernehmen(+mu.dataset.mgMalUebernehmen); return; }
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
  const kap = t.closest("[data-mg-kap]"); if (kap && id) { standSetzen(id, (D().stand[id]?.k || 0) + +kap.dataset.mgKap, +kap.dataset.mgKap < 0); return; }
  if (t.closest("[data-mg-weg]") && id) return ablegen(id, null);
  if (t.closest("[data-mg-lesen]") && id) {   // eigener Standard-Link: direkt dorthin; Anime: nächste Folge vorausgewählt
    const l = standardLink(id); if (l) { window.open(adresseFuellen(l.u, id), "_blank", "noopener"); return; }
    return detailAuf(id, A === "anime" ? (D().stand[id]?.k || 0) + 1 : undefined);
  }
  if (t.closest("a,input,button")) return;
  if (id && t.closest(".mg-karte,.mg-eintrag,.mg-zl,.mg-kal-karte,.mg-fr-teil,.mg-fa-karte,.mg-naechste")) detailAuf(id);
}
function aenderung(ev) {
  const t = ev.target, id = idVon(t);
  const w = t.closest("[data-mg-kap-wert]"); if (w) { if (id) standSetzen(id, w.value, true); return; }
  if (t.matches("[data-mg-status]") && id) { statusSetzen(id, t.value); return; }
  if (t.matches("[data-mg-note]") && id) { const b = +t.value; laden(); if (!statusVon(id)) { statusSetzen(id, "lauf"); laden(); } listeSetzen(id, {b}); speichern(); zeichnenRegale(); malMerken(id, {score: b}); toast(b ? `★ ${b} · ${NOTEN[b]}` : "Bewertung entfernt"); return; }
  if (t.matches("[data-mg-notiz]") && id) { laden(); listeSetzen(id, {n: t.value.trim().slice(0, 500)}); speichern(); return; }
  const f = t.closest("[data-mg-f]"); if (f) { K().filter[f.dataset.mgF] = f.value.trim(); filterZeichnen(); trefferLaden(K().suche); }
}
// Status direkt wählen (Detailansicht): verschiebt zwischen Plan-Regal und Regal; „Fertig“ setzt den Stand auf die letzte Folge
function statusSetzen(id, st) {
  const schon = D().info[id]; laden(); if (schon && !D().info[id]) D().info[id] = schon;
  if (!D().info[id]) { const m = mediumVon(id); if (m) infoMerken(m); else return; }
  const d = D();
  d.plan = d.plan.filter(x => x !== id); d.regal = d.regal.filter(x => x !== id);
  if (!st) delete d.liste[id];
  else if (st === "plan") { d.plan.unshift(id); listeSetzen(id, {s: undefined}); }
  else {
    d.regal.unshift(id); listeSetzen(id, {s: st});
    const max = d.info[id].k;
    if (st === "fertig" && max && (d.stand[id]?.k || 0) < max) { d.stand[id] = {k: max, z: Date.now()}; d.zuletzt = {id, k: max, z: Date.now()}; }
  }
  speichern(); zeichnenRegale(); zeichnenTreffer(); zeichnenKopf();
  const dk = $("#mgDetail [data-mg-kap-wert]"); if (dk) dk.value = d.stand[id]?.k || 0;
  if (st) { toast(`${STATUS_ICON[st]} ${STATUS_TEXT[A][st]}: ${d.info[id].t}`); malMerken(id, {status: st, n: st === "fertig" ? d.stand[id]?.k : undefined, bewusst: true}); }
}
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

// ---------- Ausstrahlung der eigenen Anime: Countdown + Hinweis bei neuen Folgen ----------
// AniList kennt die nächste Folge (Zeitpunkt + Nummer). Alle 30 Minuten für Regal + Plan abfragen.
const AIR = {map: new Map(), zeit: 0, laeuft: false};
function countdown(at) {
  const ms = at - Date.now(); if (ms <= 0) return "jetzt";
  const min = Math.round(ms / 60000), h = Math.floor(min / 60), t = Math.floor(h / 24);
  return t >= 1 ? `in ${t} T ${h % 24} Std` : h >= 1 ? `in ${h} Std ${min % 60} Min` : `in ${Math.max(1, min)} Min`;
}
async function airingHolen(erzwingen) {
  const d = datenLesen("anime"), ids = [...new Set([...d.regal, ...d.plan])].slice(0, 200);
  if (!ids.length || AIR.laeuft || (!erzwingen && Date.now() - AIR.zeit < 30 * 60e3)) return;
  AIR.laeuft = true;
  try {
    for (let i = 0; i < ids.length; i += 50) {
      const r = await anilist("query($ids:[Int]){Page(perPage:50){media(idMal_in:$ids,type:ANIME){idMal status episodes nextAiringEpisode{airingAt episode}}}}", {ids: ids.slice(i, i + 50)});
      for (const m of r.Page?.media || []) {
        const n = m.nextAiringEpisode;
        AIR.map.set(m.idMal, {next: n ? {at: n.airingAt * 1000, ep: n.episode} : null, aus: n ? n.episode - 1 : (m.status === "FINISHED" ? m.episodes : null), status: m.status, gesamt: m.episodes});
      }
    }
    AIR.zeit = Date.now();
    neueFolgenMelden();
    if (M.offen && A === "anime") { laden(); zeichnenKopf(); zeichnenRegale(); }
  } catch {} finally { AIR.laeuft = false; }
}
// Beim ersten Mal nur merken, wie weit eine Serie ist – gemeldet wird erst, wenn danach eine neue Folge erscheint.
function neueFolgenMelden() {
  const d = datenLesen("anime"), gemeldet = lsG("animeNeuGemeldet", {}) || {};
  let anders = false;
  for (const id of d.regal) {
    const st = statusVon(id, d); if (st !== "lauf") continue;
    const a = AIR.map.get(id); if (!a?.aus || a.status !== "RELEASING") continue;
    if (!(id in gemeldet)) { gemeldet[id] = a.aus; anders = true; continue; }
    const k = d.stand[id]?.k || 0;
    if (a.aus > gemeldet[id] && a.aus > k) {
      gemeldet[id] = a.aus; anders = true;
      const titel = d.info[id]?.t || "Anime", offen = a.aus - k;
      window.glockeHinweis?.({key: "anime-neu-" + id, icon: "📺", titel: "📺 Neue Folge", text: `${titel}: Folge ${a.aus} ist da`,
        info: offen > 1 ? `${offen} Folgen offen` : "auf Crunchyroll", jaText: "Folge wählen",
        annehmen: () => { tabSetzen("manga", false, "anime"); detailAuf(id, k + 1); }});
    }
  }
  if (anders) lsS("animeNeuGemeldet", gemeldet);
}

// ---------- Season-Kalender (nur Anime) ----------
const KAL = {daten: null, zeit: 0, laedt: false, fehler: "", nurMeine: !!lsG("animeKalNurMeine", false)};
const TAGE = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
async function kalenderHolen() {
  if (KAL.daten && Date.now() - KAL.zeit < 30 * 60e3) return KAL.daten;
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const a = Math.floor(start / 1000), b = a + 7 * 86400, alle = [];
  for (let p = 1; p <= 8; p++) {
    const d = await anilist(`query($a:Int,$b:Int,$p:Int){Page(page:$p,perPage:50){pageInfo{hasNextPage} airingSchedules(airingAt_greater:$a,airingAt_lesser:$b,sort:TIME){airingAt episode media{${ANI_FELDER} isAdult}}}}`, {a, b, p});
    alle.push(...(d.Page?.airingSchedules || []));
    if (!d.Page?.pageInfo?.hasNextPage) break;
  }
  KAL.daten = alle.filter(x => x.media && !x.media.isAdult && Number.isInteger(x.media.idMal)).map(x => ({at: x.airingAt * 1000, ep: x.episode, m: normAni(x.media)}));
  KAL.zeit = Date.now(); return KAL.daten;
}
async function kalenderZeigen() {
  const box = $("#mgKalender"); if (!box) return;
  if (!KAL.daten || Date.now() - KAL.zeit >= 30 * 60e3) {
    box.innerHTML = `<p class="mg-info">Kalender wird geladen …</p>`;
    try { await kalenderHolen(); KAL.fehler = ""; } catch { KAL.fehler = "Der Kalender konnte nicht geladen werden (AniList antwortet gerade nicht)."; }
  }
  kalenderZeichnen();
}
function kalenderZeichnen() {
  const box = $("#mgKalender"); if (!box || M.ansicht !== "kalender") return;
  if (KAL.fehler) { box.innerHTML = `<p class="mg-info">${e(KAL.fehler)} <button type="button" class="mg-textknopf" data-mg-kal-neu>Nochmal versuchen</button></p>`; return; }
  const d = D(), meine = new Set([...d.regal, ...d.plan]);
  const liste = (KAL.daten || []).filter(x => !KAL.nurMeine || meine.has(x.m.id));
  liste.forEach(x => extraMerken(x.m));
  const tage = new Map();
  for (const x of liste) { const t = new Date(x.at); t.setHours(0, 0, 0, 0); const k = +t; if (!tage.has(k)) tage.set(k, []); tage.get(k).push(x); }
  const heute = new Date(); heute.setHours(0, 0, 0, 0);
  const karte = x => {
    const mein = meine.has(x.m.id), st = statusVon(x.m.id, d), vorbei = x.at <= Date.now();
    return `<article class="mg-kal-karte${mein ? " mein" : ""}${vorbei ? " vorbei" : ""}" data-mg-id="${x.m.id}" tabindex="0">
      <time>${new Date(x.at).toLocaleTimeString("de-DE", {hour: "2-digit", minute: "2-digit"})}</time>
      <div class="mg-cover">${coverHTML(x.m.coverImage?.large, x.m.title?.userPreferred)}${st ? `<i class="mg-st st-${st}">${STATUS_ICON[st]}</i>` : ""}</div>
      <div class="mg-kal-text"><b>${e(x.m.title?.userPreferred || "?")}</b><small>Folge ${x.ep}${x.m.episodes ? ` / ${x.m.episodes}` : ""}</small>
        <small class="mg-kal-zeit" data-mg-zeit="${x.at}">${vorbei ? "✓ ausgestrahlt" : e(countdown(x.at))}</small></div>
      ${mein ? "" : `<button type="button" class="mg-mini" data-mg-ab="plan" title="${e(C().plan)}" aria-label="Auf ${e(C().plan)}">📌</button>`}</article>`;
  };
  box.innerHTML = `<div class="mg-kal-kopf"><h3>📅 Season-Kalender <small>die nächsten 7 Tage · deine Uhrzeit</small></h3>
      <label class="mg-schalter"><input type="checkbox" data-mg-kal-meine${KAL.nurMeine ? " checked" : ""}> Nur meine Serien</label></div>
    ${tage.size ? [...tage].map(([k, l]) => { const t = new Date(k), diff = Math.round((k - heute) / 864e5);
      return `<section class="mg-kal-tag${diff === 0 ? " heute" : ""}"><h4>${diff === 0 ? "Heute" : diff === 1 ? "Morgen" : TAGE[t.getDay()]} <small>${t.toLocaleDateString("de-DE", {weekday: diff <= 1 ? "long" : undefined, day: "2-digit", month: "2-digit"})} · ${l.length} ${l.length === 1 ? "Folge" : "Folgen"}</small></h4>
        <div class="mg-kal-liste">${l.map(karte).join("")}</div></section>`; }).join("")
      : `<p class="mg-info">${KAL.nurMeine ? "Diese Woche läuft keine neue Folge deiner Serien. Leg laufende Anime ins Regal oder auf „Plan to Watch“, dann erscheinen sie hier." : "Keine Ausstrahlungen gefunden."}</p>`}
    <p class="mg-klein">Zeiten = Erstausstrahlung in Japan, umgerechnet in deine Zeitzone. Auf Crunchyroll erscheinen Folgen meist kurz danach.</p>`;
}
// Countdowns live halten
setInterval(() => { if (!M.offen) return; document.querySelectorAll("#mangaSeite [data-mg-zeit]").forEach(x => { const at = +x.dataset.mgZeit; if (at) x.textContent = at <= Date.now() ? (x.classList.contains("mg-kal-zeit") ? "✓ ausgestrahlt" : "jetzt") : countdown(at); }); }, 30000);

// ---------- Freunde: wer hat was, Aktivität ----------
function freundeListe() { try { return typeof fStand === "function" ? (fStand().liste || []) : []; } catch { return []; } }
function freundeMit() {   // id → [{name, k}] für die aktuelle Art
  const map = new Map();
  for (const f of freundeListe()) {
    const p = window.mangaPruefen(f.profil?.[A]); if (!p) continue;
    for (const x of [...p.regal, ...p.plan]) { if (!map.has(x.id)) map.set(x.id, []); if (!map.get(x.id).some(y => y.name === f.name)) map.get(x.id).push({name: f.name, k: x.k}); }
  }
  return map;
}
function freundeZeigen() {
  const box = $("#mgFreunde"); if (!box) return;
  const d = D(), c = C(), meine = new Set([...d.regal, ...d.plan]), freunde = freundeListe();
  if (!freunde.length) { box.innerHTML = `<h3>👥 Freunde</h3><p class="mg-info">Füge Freunde hinzu, dann siehst du hier, was sie gerade ${A === "anime" ? "schauen" : "lesen"}, welche Serien ihr gemeinsam habt und was sie dir voraus haben.</p><button type="button" class="mg-knopf" data-mg-freunde-auf>Freunde hinzufügen</button>`; return; }
  const zeit = z => typeof fVorZeit === "function" && z ? fVorZeit(z) : z ? new Date(z).toLocaleDateString("de-DE") : "";
  const bild = f => typeof pbHTML === "function" ? pbHTML(typeof pbPruefen === "function" ? pbPruefen(f.bild) : null, 34, f.name) : `<span class="mg-fa-bild">${e((f.name || "?")[0])}</span>`;
  const reihen = freunde.map(f => ({f, p: window.mangaPruefen(f.profil?.[A])})).filter(x => x.p && (x.p.zuletzt || x.p.regal.length || x.p.plan.length));
  const pseudo = x => extraMerken({id: x.id, title: {userPreferred: x.t}, coverImage: {large: x.c}});
  const aktiv = reihen.filter(x => x.p.zuletzt).sort((a, b) => (b.p.zuletzt.z || 0) - (a.p.zuletzt.z || 0));
  // Was mehrere Freunde haben, du aber nicht
  const zaehl = new Map();
  for (const {f, p} of reihen) for (const x of p.regal) if (!meine.has(x.id)) { const z = zaehl.get(x.id) || {x, namen: []}; z.namen.push(f.name); zaehl.set(x.id, z); }
  const tipps = [...zaehl.values()].sort((a, b) => b.namen.length - a.namen.length).slice(0, 10);
  box.innerHTML = `<h3>👥 Freunde <small>${reihen.length} von ${freunde.length} mit ${A === "anime" ? "Anime" : "Manga"}-Regal</small></h3>
    ${aktiv.length ? `<h4>Zuletzt ${A === "anime" ? "geschaut" : "gelesen"}</h4><div class="mg-fa-liste">${aktiv.map(({f, p}) => { pseudo(p.zuletzt);
      const ich = d.stand[p.zuletzt.id]?.k || 0;
      return `<article class="mg-fa-karte" data-mg-id="${p.zuletzt.id}" tabindex="0">${bild(f)}<div class="mg-fa-text"><b>${e(f.name)}</b><small>${e(c.zuletzt)} · ${e(zeit(p.zuletzt.z))}</small>
        <span>${e(p.zuletzt.t)} · ${c.einheit} ${p.zuletzt.k}${meine.has(p.zuletzt.id) ? ` <em>(du: ${ich})</em>` : ""}</span></div><div class="mg-cover">${coverHTML(p.zuletzt.c, p.zuletzt.t)}</div></article>`; }).join("")}</div>` : ""}
    <h4>Gemeinsam mit dir</h4>${reihen.map(({f, p}) => { const g = [...p.regal, ...p.plan].filter(x => meine.has(x.id)); g.forEach(pseudo);
      return g.length ? `<div class="mg-fa-gemeinsam"><span class="mg-fa-name">${bild(f)} <b>${e(f.name)}</b> <small>${g.length} gemeinsam</small></span><div class="mgp-reihe">${g.slice(0, 14).map(x => `<span class="mg-fr-teil mgp-cover" data-mg-id="${x.id}" tabindex="0" title="${e(x.t)} · ${e(f.name)}: ${c.kurzE} ${x.k} · du: ${d.stand[x.id]?.k || 0}">${x.c ? `<img src="${e(x.c)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span>${e(x.t.slice(0, 2))}</span>`}<b>${x.k}</b></span>`).join("")}</div></div>` : "";
    }).join("") || `<p class="mg-info">Noch keine gemeinsamen Serien.</p>`}
    ${tipps.length ? `<h4>Haben deine Freunde, du noch nicht</h4><div class="mg-treffer klein">${tipps.map(({x, namen}) => { pseudo(x);
      return `<article class="mg-karte" data-mg-id="${x.id}" tabindex="0"><div class="mg-cover">${coverHTML(x.c, x.t)}<i class="mg-fr-marke">👥${namen.length}</i></div><b>${e(x.t)}</b><small>${e(namen.slice(0, 3).join(", "))}</small>
        <div class="mg-schnell"><button type="button" data-mg-ab="plan" title="${e(c.plan)}" aria-label="Auf ${e(c.plan)}">📌</button></div></article>`; }).join("")}</div>` : ""}
    <p class="mg-klein">Profile deiner Freunde sind vom letzten Mal, als ihr gleichzeitig online wart.</p>`;
}

// ---------- Statistik (inkl. ganzer Franchises: alle Staffeln, OVAs, Specials und Filme) ----------
const FR_KEY = "animeFranchise", FR_REL = ["PREQUEL", "SEQUEL", "PARENT", "SIDE_STORY"], FR_MAX = 40;
const FR = {laeuft: false, stand: ""};
const frCache = () => { const x = lsG(FR_KEY, null); return x && x.v === 1 ? x : {v: 1, knoten: {}, gruppen: {}}; };
async function franchiseBerechnen(startId, cache) {
  // Breitensuche über AniList-Beziehungen (Vorgänger/Nachfolger/Haupt-/Nebengeschichte) – nur Anime mit MAL-Nummer
  const knoten = cache.knoten, besucht = new Set(), offen = [startId], mitglieder = new Set([startId]);
  const merk = n => { if (!n?.idMal) return; knoten[n.idMal] = {t: n.title?.english || n.title?.userPreferred || n.title?.romaji || "?", f: n.format || "", ep: n.episodes || null, du: n.duration || null, j: n.startDate?.year || null, c: n.coverImage?.medium || ""}; };
  const FELD = "idMal type format episodes duration startDate{year} title{romaji english userPreferred} coverImage{medium}";
  while (offen.length && besucht.size < FR_MAX) {
    const id = offen.shift(); if (besucht.has(id)) continue; besucht.add(id);
    const d = await anilist(`query($m:Int){Media(idMal:$m,type:ANIME){${FELD} relations{edges{relationType node{${FELD}}}}}}`, {m: id});
    const m = d.Media; if (!m) continue; merk(m);
    for (const ed of m.relations?.edges || []) {
      const n = ed.node; if (!n?.idMal || n.type !== "ANIME" || !FR_REL.includes(ed.relationType)) continue;
      merk(n); mitglieder.add(n.idMal); if (!besucht.has(n.idMal)) offen.push(n.idMal);
    }
    await new Promise(ok => setTimeout(ok, 700));   // AniList freundlich behandeln
  }
  const ids = [...mitglieder].filter(x => knoten[x]).sort((a, b) => (knoten[a].j || 9999) - (knoten[b].j || 9999) || a - b);
  const gid = ids[0] || startId;
  cache.gruppen[gid] = ids; for (const x of ids) cache.gruppen["@" + x] = gid;
  return gid;
}
async function franchisesLaden() {
  if (FR.laeuft) return; FR.laeuft = true;
  try {
    const d = datenLesen("anime"), cache = frCache();
    const fehlt = d.regal.filter(id => !cache.gruppen["@" + id]);
    for (let i = 0; i < fehlt.length; i++) {
      if (cache.gruppen["@" + fehlt[i]]) continue;
      FR.stand = `Franchise-Daten werden geladen (${i + 1}/${fehlt.length}) …`; if (M.ansicht === "statistik") statistikZeichnen();
      try { await franchiseBerechnen(fehlt[i], cache); lsS(FR_KEY, cache); }
      catch { FR.stand = "AniList antwortet gerade nicht – ein Teil der Franchises fehlt noch."; break; }
    }
    if (FR.stand.startsWith("Franchise-Daten")) FR.stand = "";
  } finally { FR.laeuft = false; if (M.ansicht === "statistik") statistikZeichnen(); }
}
function franchiseNeu() { lsS(FR_KEY, {v: 1, knoten: {}, gruppen: {}}); FR.stand = ""; statistikZeigen(); }
function statistikZeigen() { statistikZeichnen(); if (A === "anime") franchisesLaden(); }
const FILM = f => f === "MOVIE" || f === "Movie", SERIE = f => !FILM(f) && f !== "MUSIC" && f !== "Music";
function statistikZeichnen() {
  const box = $("#mgStatistik"); if (!box || M.ansicht !== "statistik") return;
  const d = D(), c = C(), regal = d.regal;
  if (!regal.length && !d.plan.length) { box.innerHTML = `<h3>📊 Statistik</h3><p class="mg-info">Leg Serien in dein Regal, dann siehst du hier deine Zahlen.</p>`; return; }
  const zahl = st => regal.filter(id => statusVon(id, d) === st).length;
  const noten = regal.map(id => noteVon(id, d)).filter(Boolean), schnitt = noten.length ? (noten.reduce((a, b) => a + b, 0) / noten.length).toFixed(1) : "–";
  const genres = new Map(); for (const id of regal) for (const g of d.info[id]?.g || []) genres.set(g, (genres.get(g) || 0) + 1);
  const topG = [...genres].sort((a, b) => b[1] - a[1]).slice(0, 8), maxG = topG[0]?.[1] || 1;
  const kachel = (w, t) => `<div><b>${w}</b><small>${t}</small></div>`;
  let werte, franchiseHTML = "";
  if (A === "anime") {
    const cache = frCache(), gezaehlt = new Set();
    // eigene Einträge: Folgen (Serien, OVAs, Specials …) und Filme getrennt
    const folgen = regal.filter(id => !FILM(d.info[id]?.typ)).reduce((a, id) => a + (d.stand[id]?.k || 0), 0);
    const filme = regal.filter(id => FILM(d.info[id]?.typ) && ((d.stand[id]?.k || 0) > 0 || statusVon(id, d) === "fertig")).length;
    const minuten = regal.reduce((a, id) => a + (d.stand[id]?.k || 0) * (d.info[id]?.d || (FILM(d.info[id]?.typ) ? 100 : 24)), 0);
    // Franchises: alle zugehörigen Einträge (auch die, die nicht im Regal stehen) für „gesamt“
    const gruppen = [...new Set(regal.map(id => cache.gruppen["@" + id]).filter(Boolean))].map(gid => {
      const ids = cache.gruppen[gid] || [], teile = ids.map(id => ({id, ...cache.knoten[id]})).filter(x => x.t);
      ids.forEach(id => gezaehlt.add(id));
      const serien = teile.filter(x => SERIE(x.f)), filmT = teile.filter(x => FILM(x.f));
      const mein = id => { const st = statusVon(id, d), k = d.stand[id]?.k || 0; return st === "fertig" ? (cache.knoten[id]?.ep || k) : st && st !== "plan" ? k : 0; };
      const fGes = serien.reduce((a, x) => a + (x.ep || AIR.map.get(x.id)?.aus || 0), 0), fMein = serien.reduce((a, x) => a + Math.min(mein(x.id), x.ep || 1e9), 0);
      const mGes = filmT.length, mMein = filmT.filter(x => mein(x.id) > 0 || statusVon(x.id, d) === "fertig").length;
      const zeitGes = teile.reduce((a, x) => a + (x.ep || (FILM(x.f) ? 1 : 0)) * (x.du || 24), 0);
      return {gid, name: cache.knoten[gid]?.t || "?", teile, fGes, fMein, mGes, mMein, zeitGes, offen: serien.some(x => !x.ep)};
    }).sort((a, b) => (b.fMein + b.mMein * 5) - (a.fMein + a.mMein * 5));
    const sum = k => gruppen.reduce((a, g) => a + g[k], 0);
    werte = [kachel(folgen.toLocaleString("de-DE"), "Folgen gesehen"), kachel(filme, filme === 1 ? "Film gesehen" : "Filme gesehen"), kachel(`${Math.round(minuten / 60).toLocaleString("de-DE")} Std`, "geschätzte Zeit"),
      kachel(zahl("fertig"), "Serien fertig"), kachel(zahl("lauf"), "schaue ich gerade"), kachel(d.plan.length, "geplant"), kachel(schnitt, "Ø deine Bewertung")];
    franchiseHTML = `<h4>Franchises <small>alle Staffeln, OVAs, Specials und Filme zusammen</small></h4>
      ${FR.stand ? `<p class="mg-info">${e(FR.stand)}</p>` : ""}
      ${gruppen.length ? `<div class="mg-st-werte klein">${kachel(`${sum("fMein").toLocaleString("de-DE")} / ${sum("fGes").toLocaleString("de-DE")}${gruppen.some(g => g.offen) ? "+" : ""}`, "Folgen deiner Franchises")}${kachel(`${sum("mMein")} / ${sum("mGes")}`, "Filme deiner Franchises")}${kachel(gruppen.length, "Franchises")}</div>
        <div class="mg-fr-liste">${gruppen.map(g => { const p = g.fGes ? Math.min(100, g.fMein / g.fGes * 100) : 0;
          return `<details class="mg-fr"><summary><b>${e(g.name)}</b><span>${g.fMein.toLocaleString("de-DE")} / ${g.fGes.toLocaleString("de-DE")}${g.offen ? "+" : ""} Folgen${g.mGes ? ` · ${g.mMein}/${g.mGes} ${g.mGes === 1 ? "Film" : "Filme"}` : ""} · ${g.teile.length} Teile · ${Math.round(g.zeitGes / 60)} Std gesamt</span><i class="mg-balken"><i style="width:${p}%"></i></i></summary>
            <div class="mg-fr-teile">${g.teile.map(x => { const st = statusVon(x.id, d), k = d.stand[x.id]?.k || 0; extraMerken({id: x.id, title: {userPreferred: x.t}, coverImage: {large: x.c}, episodes: x.ep, typ: FORMAT[x.f] || x.f, startDate: {year: x.j}, dauer: x.du});
              return `<button type="button" class="mg-fr-teil${st ? " st-" + st : " fehlt"}" data-mg-id="${x.id}" title="${e(x.t)}"><span>${st ? STATUS_ICON[st] : "○"}</span><b>${e(x.t)}</b><small>${[FORMAT[x.f] || x.f, x.j, FILM(x.f) ? "" : x.ep ? `${st === "fertig" ? x.ep : k}/${x.ep}` : "läuft"].filter(Boolean).join(" · ")}</small></button>`; }).join("")}</div></details>`; }).join("")}</div>`
      : FR.laeuft ? "" : `<p class="mg-info">Noch keine Franchise-Daten.</p>`}
      <p class="mg-klein">Franchise = alles, was bei AniList als Vorgänger, Nachfolger oder Neben-/Hauptgeschichte verbunden ist. Tipp auf einen Teil, um ihn zu öffnen oder einzuplanen. <button type="button" class="mg-textknopf" data-mg-fr-neu>Neu berechnen</button></p>`;
  } else {
    const kap = regal.reduce((a, id) => a + (d.stand[id]?.k || 0), 0);
    werte = [kachel(kap.toLocaleString("de-DE"), "Kapitel gelesen"), kachel(regal.length, "Serien im Regal"), kachel(zahl("fertig"), "fertig gelesen"), kachel(zahl("lauf"), "lese ich gerade"),
      kachel(d.plan.length, "geplant"), kachel(schnitt, "Ø deine Bewertung")];
  }
  const verteilung = [...STATUS, "plan"].map(st => [st, st === "plan" ? d.plan.length : zahl(st)]), alle = verteilung.reduce((a, x) => a + x[1], 0) || 1;
  box.innerHTML = `<h3>📊 Deine ${A === "anime" ? "Anime" : "Manga"}-Statistik</h3>
    <div class="mg-st-werte">${werte.join("")}</div>
    <h4>Nach Status</h4><div class="mg-st-band">${verteilung.filter(x => x[1]).map(([st, n]) => `<i class="st-${st}" style="flex:${n}" title="${e(STATUS_TEXT[A][st])}: ${n}"></i>`).join("")}</div>
    <div class="mg-st-legende">${verteilung.map(([st, n]) => `<span class="st-${st}">${STATUS_ICON[st]} ${e(STATUS_TEXT[A][st])} <b>${n}</b> <small>${Math.round(n / alle * 100)} %</small></span>`).join("")}</div>
    ${topG.length ? `<h4>Lieblingsgenres</h4><div class="mg-st-genres">${topG.map(([g, n]) => `<div><span>${e(g)}</span><i><i style="width:${n / maxG * 100}%"></i></i><b>${n}</b></div>`).join("")}</div>` : ""}
    ${noten.length ? `<h4>Deine Bewertungen</h4><div class="mg-st-noten">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(x => { const n = noten.filter(y => y === x).length; return `<div title="★ ${x}: ${n}"><i style="height:${n ? Math.max(8, n / Math.max(...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(z => noten.filter(y => y === z).length)) * 100) : 0}%"></i><small>${x}</small></div>`; }).join("")}</div>` : ""}
    ${franchiseHTML}`;
}

// ---------- MyAnimeList-Abgleich (eigene MAL-Liste) über die Supabase-Funktion „mal“ ----------
// Die Seite sieht nie ein MAL-Token: Verbinden, Tokens und Schreiben laufen über die Funktion auf dem Server.
// Gesendet wird gebündelt (2,5 s nach der letzten Änderung). Entfernen aus dem Regal löscht NICHTS auf MAL.
const MALS = {verb: lsG("malVerbindung", null), warte: new Map(), timer: 0, fehler: 0, nochmal: 0};
const malAn = () => !!MALS.verb && !!window.kontoAngemeldet?.();
function malMerken(id, was, art = A) {
  if (!malAn()) return;
  const key = art + ":" + id, x = MALS.warte.get(key) || {art, id};
  for (const [k, v] of Object.entries(was)) if (v !== undefined) x[k] = k === "bewusst" ? (x.bewusst || v) : v;
  MALS.warte.set(key, x);
  clearTimeout(MALS.timer); MALS.timer = setTimeout(malSenden, 2500);
}
async function malSenden() {
  const liste = [...MALS.warte.values()]; MALS.warte.clear();
  for (const x of liste) {
    const body = {aktion: "aktualisieren", art: x.art, id: x.id, bewusst: !!x.bewusst};
    if (x.status) body.status = STATUS_API[x.art][x.status];
    if (Number.isInteger(x.n)) body.n = x.n;
    if (Number.isInteger(x.score)) body.score = x.score;
    try { await window.kontoFunktion("mal", body); }
    catch (err) {
      if (err.message === "nicht_verbunden") { MALS.verb = null; lsS("malVerbindung", null); malBoxZeichnen(); toast("MyAnimeList-Verbindung abgelaufen – bitte im Animanga-Tab neu verbinden."); return; }
      const key = x.art + ":" + x.id; MALS.warte.set(key, {...x, ...(MALS.warte.get(key) || {})});
      if (Date.now() - MALS.fehler > 120e3) { MALS.fehler = Date.now(); toast("⚠ MyAnimeList gerade nicht erreichbar – wird später nachgeholt."); }
    }
    await new Promise(ok => setTimeout(ok, 350));
  }
  if (MALS.warte.size) { clearTimeout(MALS.nochmal); MALS.nochmal = setTimeout(malSenden, 90e3); }
}
const zufall = n => { const z = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._", a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, b => z[b % z.length]).join(""); };
async function malVerbinden() {
  if (!window.kontoFunktion) { toast("Die Konto-Funktion ist auf dieser Seite nicht aktiv."); return; }
  if (!window.kontoAngemeldet?.()) { toast("Melde dich zuerst mit deinem Konto an (Profil → 🔑 Account), dann kannst du MyAnimeList verbinden."); return; }
  let s; try { s = await window.kontoFunktion("mal", {aktion: "start"}); }
  catch (err) { toast(err.message === "nicht_eingerichtet" ? "Die MyAnimeList-Verbindung ist auf dem Server noch nicht eingerichtet." : "MyAnimeList-Verbindung gerade nicht möglich."); return; }
  if (!s?.client_id) return;
  const verifier = zufall(96), state = zufall(32);
  try { sessionStorage.setItem("malPkce", JSON.stringify({verifier, state, zeit: Date.now()})); } catch {}
  const q = new URLSearchParams({response_type: "code", client_id: s.client_id, code_challenge: verifier, code_challenge_method: "plain", state});
  if (s.redirect_uri) q.set("redirect_uri", s.redirect_uri);
  location.href = "https://myanimelist.net/v1/oauth2/authorize?" + q;
}
async function malRueckkehr() {
  let r = null, p = null; try { r = JSON.parse(sessionStorage.getItem("malRueck")); p = JSON.parse(sessionStorage.getItem("malPkce")); } catch {}
  if (!r) return;
  try { sessionStorage.removeItem("malRueck"); sessionStorage.removeItem("malPkce"); } catch {}
  if (r.fehler || !r.code) { toast("MyAnimeList-Verbindung abgebrochen."); return; }
  if (!p || p.state !== r.state || Date.now() - (p.zeit || 0) > 15 * 60e3) { toast("MyAnimeList-Verbindung fehlgeschlagen (Antwort passt nicht). Bitte nochmal verbinden."); return; }
  for (let i = 0; i < 60 && !window.kontoAngemeldet?.(); i++) await new Promise(ok => setTimeout(ok, 250));   // auf den Konto-Login warten
  try {
    const x = await window.kontoFunktion("mal", {aktion: "verbinden", code: r.code, verifier: p.verifier});
    MALS.verb = {name: x?.name || ""}; lsS("malVerbindung", MALS.verb); malBoxZeichnen();
    toast(`✓ Mit MyAnimeList verbunden${x?.name ? ": " + x.name : ""}. Änderungen werden ab jetzt übertragen.`);
  } catch { toast("MyAnimeList-Verbindung fehlgeschlagen. Bitte nochmal versuchen."); }
}
async function malTrennen() {
  try { await window.kontoFunktion("mal", {aktion: "trennen"}); } catch {}
  MALS.verb = null; lsS("malVerbindung", null); malBoxZeichnen(); toast("MyAnimeList-Verbindung getrennt.");
}
async function malStatusPruefen() {   // einmal pro Sitzung: stimmt die gemerkte Verbindung noch?
  if (MALS.geprueft || !window.kontoAngemeldet?.()) return; MALS.geprueft = true;
  try { const x = await window.kontoFunktion("mal", {aktion: "status"}); MALS.verb = x?.verbunden ? {name: x.name || ""} : null; lsS("malVerbindung", MALS.verb); malBoxZeichnen(); } catch {}
}
function malBoxZeichnen() {
  const el = $("#mgMalBox"); if (!el) return;
  if (!window.kontoFunktion) { el.innerHTML = ""; return; }
  el.innerHTML = malAn() ? `<span class="mg-mal-an" title="Status, Fortschritt und Bewertung werden in deine MyAnimeList übertragen">🔗 MAL: <b>${e(MALS.verb.name || "verbunden")}</b></span> <button type="button" class="mg-textknopf" data-mg-mal-trennen>trennen</button>`
    : `<button type="button" class="mg-textknopf" data-mg-mal-verbinden title="Was du hier einträgst, landet automatisch in deiner MyAnimeList">🔗 Mit MyAnimeList verbinden</button>`;
}
async function malZeileLaden(id) {
  const el = document.getElementById("mgMalZeile"); if (!el || !malAn()) return;
  let x; try { x = await window.kontoFunktion("mal", {aktion: "eintrag", art: A, id}); } catch { return; }
  const box = document.getElementById("mgMalZeile"); if (!box || +$("#mgDetail .mg-detail")?.dataset.mgId !== id) return;
  const m = x?.eintrag, rueck = Object.fromEntries(Object.entries(STATUS_API[A]).map(([k, v]) => [v, k]));
  M.malEintrag = {id, m, rueck};
  if (!m) { box.hidden = false; box.innerHTML = `🔗 Noch nicht auf deiner MyAnimeList – wird beim nächsten Eintrag hinzugefügt.`; return; }
  const n = A === "anime" ? m.num_watched_episodes : m.num_chapters_read, st = rueck[m.status], hier = D().stand[id]?.k || 0;
  const voraus = (n || 0) > hier || (st && st !== statusVon(id)) || (m.score && m.score !== noteVon(id));
  box.hidden = false;
  box.innerHTML = `🔗 Auf MyAnimeList: <b>${st ? STATUS_ICON[st] + " " + e(STATUS_TEXT[A][st]) : e(m.status)}</b> · ${C().einheit} ${n || 0}${m.score ? ` · ★ ${m.score}` : ""}
    ${voraus ? `<button type="button" class="mg-textknopf" data-mg-mal-uebernehmen="${id}">Von MAL übernehmen</button>` : ""}`;
}
function malUebernehmen(id) {
  const x = M.malEintrag; if (!x || x.id !== id || !x.m) return;
  const n = A === "anime" ? x.m.num_watched_episodes : x.m.num_chapters_read, st = x.rueck[x.m.status];
  laden(); const d = D();
  if (st) { d.plan = d.plan.filter(y => y !== id); d.regal = d.regal.filter(y => y !== id); if (st === "plan") { d.plan.unshift(id); listeSetzen(id, {s: undefined}); } else { d.regal.unshift(id); listeSetzen(id, {s: st}); } }
  if (Number.isInteger(n) && n > 0) { d.stand[id] = {k: n, z: Date.now()}; if (!d.zuletzt || d.zuletzt.id === id) d.zuletzt = {id, k: n, z: Date.now()}; }
  if (x.m.score) listeSetzen(id, {b: x.m.score});
  speichern(); zeichnenRegale(); zeichnenKopf(); zeichnenTreffer(); toast("Stand von MyAnimeList übernommen."); detailAuf(id);
}

// Start
addEventListener("storage", ev => { if (ev.key === C().key) { laden(); if (M.offen) { zeichnenRegale(); zeichnenKopf(); zeichnenTreffer(); } } });
window.__animanga = {airing: () => airingHolen(true)};   // für Tests und die Konsole
const start = () => {
  aufbauen(); umziehen(); const a = hashArt(); if (a) tabSetzen("manga", true, a);
  malRueckkehr();
  setTimeout(() => { airingHolen(); malStatusPruefen(); }, 5000);
  setInterval(() => { if (!document.hidden) airingHolen(); }, 10 * 60e3);
};
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
