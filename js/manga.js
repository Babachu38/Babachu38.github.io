// Manga-Tab: zweiter Reiter der Startseite (oben neben der Glocke).
// Suche über die frei nutzbare AniList-Datenbank, Serien per Ziehen auf „Plan to Read“ oder „Mein Regal“ legen,
// Kapitelstand pro Serie merken („Last read“ steht im Profil), Lesen über die offiziellen Quellen, die AniList pro Serie kennt.
// Gespeichert wird alles unter dem Schlüssel "manga" – der Konto-Abgleich nimmt ihn automatisch mit.
(() => {
"use strict";
const API = "https://graphql.anilist.co";
const M = {daten: null, treffer: [], suche: "", laedt: false, fehler: "", cache: new Map(), details: new Map(), ziehen: null, offen: false, seite: 1, mehr: false};
const COVER_OK = /^https:\/\/s\d+\.anilist\.co\/file\/anilistcdn\/media\/manga\/cover\/[a-z]+\/[A-Za-z0-9_.-]+\.(?:jpg|jpeg|png|webp|gif)$/;
const COVER_BASIS = "https://s4.anilist.co/file/anilistcdn/media/manga/cover/", COVER_KURZ = /^[a-z]+\/[A-Za-z0-9_.-]+\.(?:jpg|jpeg|png|webp|gif)$/;
const coverKurz = c => COVER_OK.test(c || "") ? c.slice(c.indexOf("/cover/") + 7) : "";   // fürs Profil nur der Dateiname (spart Platz)
const coverLang = c => COVER_KURZ.test(c || "") ? COVER_BASIS + c : COVER_OK.test(c || "") ? c : "";
const lsG = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const e = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const $ = s => document.querySelector(s);

// ---------- Daten ----------
function laden() {
  const d = lsG("manga", {}) || {};
  M.daten = {v: 1, plan: Array.isArray(d.plan) ? d.plan.filter(Number.isInteger) : [], regal: Array.isArray(d.regal) ? d.regal.filter(Number.isInteger) : [],
    info: d.info && typeof d.info === "object" ? d.info : {}, stand: d.stand && typeof d.stand === "object" ? d.stand : {}, zuletzt: d.zuletzt || null,
    links: d.links && typeof d.links === "object" ? d.links : {}, vorlagen: Array.isArray(d.vorlagen) ? d.vorlagen : []};
  return M.daten;
}
// ---------- Eigene Lese-Links (privat, nicht im Profil) ----------
// Pro Serie: {n: Name, u: Adresse, std: Standard für „Weiterlesen“}. Vorlagen gelten für alle Serien.
// Platzhalter: {titel} (Serientitel), {kapitel} (nächstes Kapitel), {id} (AniList-Nummer)
const LINK_MAX = 10, VORLAGE_MAX = 12;
function adresseOk(u) { u = String(u || "").trim(); if (!u || u.length > 500) return null; if (!/^[a-z]+:\/\//i.test(u)) u = "https://" + u; try { const x = new URL(u.replace(/\{(titel|kapitel|id)\}/g, "x")); return /^https?:$/.test(x.protocol) && x.hostname.includes(".") ? u : null; } catch { return null; } }
function adresseFuellen(u, id) {
  const i = M.daten.info[id] || {}, k = (M.daten.stand[id]?.k || 0) + 1;
  return u.replace(/\{titel\}/g, encodeURIComponent(i.t || "")).replace(/\{kapitel\}/g, String(k)).replace(/\{id\}/g, String(id));
}
const hostVon = u => { try { return new URL(u.replace(/\{(titel|kapitel|id)\}/g, "x")).hostname.replace(/^www\./, ""); } catch { return ""; } };
const linksVon = id => (Array.isArray(M.daten.links[id]) ? M.daten.links[id] : []).filter(l => l && adresseOk(l.u));
const standardLink = id => { const l = linksVon(id); return l.find(x => x.std) || null; };
function eigeneHTML(id) {
  const l = linksVon(id), v = M.daten.vorlagen.filter(x => x && adresseOk(x.u));
  return `<h4>Meine Lese-Links</h4>
    ${l.length ? `<ul class="mg-eigene">${l.map((x, i) => `<li><a class="mg-link${x.std ? " haupt" : ""}" data-mg-u="${e(x.u)}" href="${e(adresseFuellen(x.u, id))}" target="_blank" rel="noopener noreferrer">${x.std ? "▶ " : "🔗 "}${e(x.n || hostVon(x.u))}</a>
      <button type="button" class="mg-mini${x.std ? " an" : ""}" data-mg-link-std="${i}" title="${x.std ? "Ist Standard für „Weiterlesen“" : "Als Standard für „Weiterlesen“ nehmen"}" aria-label="Als Standard">★</button><button type="button" class="mg-mini" data-mg-link-weg="${i}" aria-label="Link entfernen">✕</button></li>`).join("")}</ul>` : ""}
    ${v.length ? `<div class="mg-links">${v.map(x => `<a class="mg-link" data-mg-u="${e(x.u)}" href="${e(adresseFuellen(x.u, id))}" target="_blank" rel="noopener noreferrer">🔎 ${e(x.n || hostVon(x.u))}</a>`).join("")}</div>` : ""}
    ${l.length < LINK_MAX ? `<div class="mg-link-neu"><input type="text" maxlength="40" placeholder="Name (optional)" data-mg-link-name aria-label="Name des Links"><input type="url" maxlength="500" placeholder="https://… (auch mit {kapitel})" data-mg-link-url aria-label="Adresse"><button type="button" class="mg-knopf" data-mg-link-add>Hinzufügen</button></div>` : ""}
    <p class="mg-klein" data-mg-link-info>Eigene Adressen öffnen sich in einem neuen Tab. <b>{kapitel}</b> wird durch das nächste Kapitel ersetzt, <b>{titel}</b> durch den Serientitel. <button type="button" class="mg-textknopf" data-mg-quellen>Vorlagen für alle Serien …</button></p>`;
}
function eigeneNeu(id) { const el = document.getElementById("mgEigene"); if (el) el.innerHTML = eigeneHTML(id); zeichnenRegale(); zeichnenKopf(); }
function quellenHTML() {
  const v = M.daten.vorlagen;
  return `<div class="mg-detail mg-glas mg-quellen"><button type="button" class="mg-zu" data-mg-zu aria-label="Schließen">×</button><h3>Lese-Vorlagen</h3>
    <p class="mg-info">Vorlagen erscheinen bei <b>jeder</b> Serie als Link – praktisch für die Suche bei einem Anbieter oder Händler, bei dem du legal liest. <b>{titel}</b> wird durch den Serientitel ersetzt, <b>{kapitel}</b> durch dein nächstes Kapitel.<br>Beispiel: <code>https://www.beispiel-shop.de/suche?q={titel}</code></p>
    ${v.length ? `<ul class="mg-eigene">${v.map((x, i) => `<li><span class="mg-link">🔎 ${e(x.n || hostVon(x.u))} <small>${e(x.u)}</small></span><button type="button" class="mg-mini" data-mg-vorlage-weg="${i}" aria-label="Vorlage entfernen">✕</button></li>`).join("")}</ul>` : `<p class="mg-leer">Noch keine Vorlagen.</p>`}
    ${v.length < VORLAGE_MAX ? `<div class="mg-link-neu"><input type="text" maxlength="40" placeholder="Name, z. B. Mein Shop" data-mg-vorlage-name aria-label="Name der Vorlage"><input type="url" maxlength="500" placeholder="https://…{titel}…" data-mg-vorlage-url aria-label="Adresse mit Platzhalter"><button type="button" class="mg-knopf" data-mg-vorlage-add>Hinzufügen</button></div>` : ""}
    <p class="mg-klein" data-mg-vorlage-info></p></div>`;
}
function quellenAuf(zurueck) { const dlg = $("#mgDetail"); M.quellenZurueck = zurueck || null; dlg.hidden = false; document.body.classList.add("mg-modal"); dlg.innerHTML = quellenHTML(); dlg.querySelector("[data-mg-vorlage-url]")?.focus(); }
let profilT = 0;
function speichern() {
  lsS("manga", M.daten);
  clearTimeout(profilT); profilT = setTimeout(() => { try { window.kontoProfilSenden?.(); } catch {} }, 1500);   // Freunde sehen das Regal im Profil
}
function infoMerken(m) {
  if (!m?.id) return;
  const c = m.coverImage?.large || m.c || "";
  M.daten.info[m.id] = {t: String(m.title?.userPreferred || m.title?.english || m.title?.romaji || m.t || "?").slice(0, 120), c: COVER_OK.test(c) ? c : "", k: Number.isInteger(m.chapters) ? m.chapters : m.k ?? null,
    f: /^#[0-9a-f]{6}$/i.test(m.coverImage?.color || m.f || "") ? (m.coverImage?.color || m.f) : null, s: m.status || m.s || null};
}
function ablegen(id, regal, m) {
  laden(); if (m) infoMerken(m); if (!M.daten.info[id]) return;
  const war = M.daten.plan.includes(id) ? "plan" : M.daten.regal.includes(id) ? "regal" : null;
  M.daten.plan = M.daten.plan.filter(x => x !== id); M.daten.regal = M.daten.regal.filter(x => x !== id);
  if (regal) M.daten[regal].unshift(id);
  speichern(); zeichnenRegale(); zeichnenTreffer();
  if (regal && war !== regal) toast(`${regal === "plan" ? "📌 Plan to Read" : "📚 Mein Regal"}: ${M.daten.info[id].t}`);
}
function kapitelSetzen(id, k) {
  laden(); const max = M.daten.info[id]?.k; k = Math.max(0, Math.min(max || 9999, Math.floor(+k || 0)));
  M.daten.stand[id] = {k, z: Date.now()};
  if (k > 0) { M.daten.zuletzt = {id, k, z: Date.now()}; if (!M.daten.regal.includes(id)) { M.daten.plan = M.daten.plan.filter(x => x !== id); M.daten.regal.unshift(id); } }   // wer liest, hat die Serie im Regal
  speichern(); zeichnenRegale(); zeichnenKopf();
  const dk = $("#mgDetail [data-mg-kap-wert]"); if (dk) dk.value = k;
  if (+$("#mgDetail .mg-detail")?.dataset.mgId === id) document.querySelectorAll("#mgEigene a[data-mg-u]").forEach(a => { a.href = adresseFuellen(a.dataset.mgU, id); });   // {kapitel} in den Links aktualisieren, Eingaben bleiben stehen
}
function toast(t) { if (typeof meldung === "function") return meldung(t, {dauer: 2400}); const el = document.getElementById("toast"); if (!el) return; el.textContent = t; el.classList.add("an"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("an"), 2200); }

// Fürs Profil (Freunde und öffentliches Profil): kurz und geprüft
window.mangaProfil = () => {
  const d = laden(), eintrag = id => { const i = d.info[id]; return i ? {id, t: i.t.slice(0, 80), c: coverKurz(i.c), k: d.stand[id]?.k || 0} : null; };
  const z = d.zuletzt && d.info[d.zuletzt.id] ? {...eintrag(d.zuletzt.id), k: d.zuletzt.k, z: d.zuletzt.z} : null;
  return {zuletzt: z, regal: d.regal.slice(0, 24).map(eintrag).filter(Boolean), plan: d.plan.slice(0, 18).map(eintrag).filter(Boolean)};
};
window.mangaPruefen = p => {
  if (!p || typeof p !== "object") return null;
  const eintrag = x => x && Number.isInteger(x.id) && x.id > 0 && x.id < 1e8 ? {id: x.id, t: String(x.t || "").slice(0, 80), c: coverLang(x.c), k: Math.max(0, Math.min(9999, Math.floor(+x.k || 0)))} : null;
  const z = eintrag(p.zuletzt);
  return {zuletzt: z ? {...z, z: Math.max(0, Math.min(Date.now() + 864e5, +p.zuletzt.z || 0))} : null,
    regal: (Array.isArray(p.regal) ? p.regal : []).slice(0, 24).map(eintrag).filter(Boolean), plan: (Array.isArray(p.plan) ? p.plan : []).slice(0, 18).map(eintrag).filter(Boolean)};
};
// Abschnitt für Profilansichten
window.mangaProfilHTML = (p, name) => {
  p = window.mangaPruefen(p); if (!p || (!p.zuletzt && !p.regal.length && !p.plan.length)) return "";
  const cover = x => `<a class="mgp-cover" href="https://anilist.co/manga/${x.id}" target="_blank" rel="noopener" title="${e(x.t)}${x.k ? ` · Kap. ${x.k}` : ""}">${x.c ? `<img src="${e(x.c)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span>${e(x.t.slice(0, 2))}</span>`}${x.k ? `<b>${x.k}</b>` : ""}</a>`;
  return `<h4>📚 Manga</h4><div class="mgp">${p.zuletzt ? `<div class="mgp-zuletzt">${cover(p.zuletzt)}<div><small>Last read${p.zuletzt.z ? ` · ${new Date(p.zuletzt.z).toLocaleDateString("de-DE")}` : ""}</small><b>${e(p.zuletzt.t)}</b><span>Kapitel ${p.zuletzt.k}</span></div></div>` : ""}
    ${p.regal.length ? `<small class="mgp-titel">Im Regal (${p.regal.length})</small><div class="mgp-reihe">${p.regal.map(cover).join("")}</div>` : ""}
    ${p.plan.length ? `<small class="mgp-titel">Plan to Read (${p.plan.length})</small><div class="mgp-reihe">${p.plan.map(cover).join("")}</div>` : ""}</div>`;
};

// ---------- AniList ----------
const FELDER = "id title{userPreferred english romaji} coverImage{large color} chapters volumes status format startDate{year} averageScore genres";
async function anilist(query, variables) {
  const r = await fetch(API, {method: "POST", headers: {"Content-Type": "application/json", Accept: "application/json"}, body: JSON.stringify({query, variables})});
  if (r.status === 429) throw new Error("zu_viele");
  const j = await r.json(); if (j.errors?.length) throw new Error(j.errors[0].message || "fehler");
  return j.data;
}
async function suchen(text, seite = 1) {
  const key = (text || "∗trend") + "|" + seite;
  if (M.cache.has(key)) return M.cache.get(key);
  const q = `query($s:String,$p:Int,$sort:[MediaSort]){Page(page:$p,perPage:24){pageInfo{hasNextPage} media(type:MANGA,search:$s,sort:$sort,isAdult:false){${FELDER}}}}`;
  const d = await anilist(q, {s: text || undefined, p: seite, sort: text ? ["SEARCH_MATCH", "POPULARITY_DESC"] : ["TRENDING_DESC", "POPULARITY_DESC"]});
  const out = {liste: d.Page.media || [], mehr: !!d.Page.pageInfo?.hasNextPage}; M.cache.set(key, out); return out;
}
async function detailsHolen(id) {
  if (M.details.has(id)) return M.details.get(id);
  const q = `query($id:Int){Media(id:$id,type:MANGA){${FELDER} description(asHtml:false) siteUrl bannerImage externalLinks{site url type language}}}`;
  const d = await anilist(q, {id}); M.details.set(id, d.Media); return d.Media;
}
const textAus = html => { try { return new DOMParser().parseFromString(String(html || "").replace(/<br\s*\/?>/gi, "\n"), "text/html").body.textContent.trim(); } catch { return ""; } };
const linkOk = u => { try { const x = new URL(u); return x.protocol === "https:" || x.protocol === "http:" ? x.href : null; } catch { return null; } };

// ---------- Aufbau ----------
function aufbauen() {
  if ($("#mangaSeite")) return;
  const tabs = document.createElement("nav"); tabs.className = "haupt-tabs"; tabs.setAttribute("aria-label", "Bereiche");
  tabs.innerHTML = `<button type="button" data-haupt-tab="start" aria-pressed="true">✦ Start</button><button type="button" data-haupt-tab="manga" aria-pressed="false">📚 Manga</button>`;
  const vor = document.querySelector(".kopf-reihe"); vor.parentNode.insertBefore(tabs, vor);
  const s = document.createElement("section"); s.className = "manga-seite"; s.id = "mangaSeite"; s.hidden = true; s.setAttribute("aria-label", "Manga");
  s.innerHTML = `
    <header class="mg-glas mg-kopf"><div class="mg-logo"><h2>MANGA<span>REGAL</span></h2><small>Suchen · sammeln · weiterlesen</small><button type="button" class="mg-textknopf" data-mg-quellen>⚙ Meine Lese-Quellen</button></div><div class="mg-zuletzt" id="mgZuletzt"></div></header>
    <div class="mg-bereich">
    <aside class="mg-regale" aria-label="Deine Regale">
      <section class="mg-glas mg-regal" data-mg-ziel="plan" aria-label="Plan to Read"><h3>📌 Plan to Read <small id="mgAnzPlan"></small></h3><div class="mg-regal-liste" id="mgPlan"></div></section>
      <section class="mg-glas mg-regal" data-mg-ziel="regal" aria-label="Mein Regal"><h3>📚 Mein Regal <small id="mgAnzRegal"></small></h3><div class="mg-regal-liste" id="mgRegal"></div></section>
    </aside>
    <section class="mg-glas mg-such" aria-label="Suche"><div class="mg-suchzeile"><span aria-hidden="true">🔍</span><input id="mgSuche" type="search" placeholder="Manga suchen – z. B. One Piece, Frieren, Chainsaw Man …" autocomplete="off" aria-label="Manga suchen"></div>
      <p class="mg-tipp">Ziehe eine Serie auf <b>Plan to Read</b> oder <b>Mein Regal</b> – oder tippe sie an.</p><div class="mg-treffer" id="mgTreffer" aria-live="polite"></div>
      <div class="mg-mehr"><button type="button" class="mg-knopf" id="mgMehr" hidden>Mehr laden</button></div></section>
    </div>
    <p class="mg-quelle">Daten und Cover: <a href="https://anilist.co" target="_blank" rel="noopener">AniList</a>. Gelesen wird bei den offiziellen Anbietern (z. B. MANGA Plus, Viz, K MANGA) – das unterstützt die Mangaka.</p>`;
  vor.parentNode.insertBefore(s, vor);
  const dlg = document.createElement("div"); dlg.className = "mg-detail-hinter"; dlg.id = "mgDetail"; dlg.hidden = true; dlg.setAttribute("role", "dialog"); dlg.setAttribute("aria-modal", "true"); dlg.setAttribute("aria-label", "Manga-Details");
  document.body.appendChild(dlg);
  let t = 0;
  $("#mgSuche").addEventListener("input", ev => { clearTimeout(t); const v = ev.target.value.trim(); t = setTimeout(() => trefferLaden(v.length >= 2 ? v : ""), 450); });
  $("#mgMehr").addEventListener("click", () => trefferLaden(M.suche, M.seite + 1));
  s.addEventListener("click", klick); dlg.addEventListener("click", klick);
  s.addEventListener("change", aenderung); dlg.addEventListener("change", aenderung);
  s.addEventListener("pointerdown", ziehStart);
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && !dlg.hidden) detailZu(); });
}

// ---------- Tabs ----------
function tabSetzen(tab, still) {
  aufbauen();
  const manga = tab === "manga"; M.offen = manga;
  document.body.classList.toggle("tab-manga", manga);
  $("#mangaSeite").hidden = !manga;
  document.querySelectorAll("[data-haupt-tab]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.hauptTab === tab)));
  if (!still) { const h = manga ? "#manga" : ""; if (location.hash !== h && (manga || location.hash === "#manga")) history.replaceState(null, "", location.pathname + location.search + h); }
  if (manga) { laden(); zeichnenKopf(); zeichnenRegale(); if (!M.treffer.length && !M.laedt) trefferLaden(""); scrollTo({top: 0, behavior: still ? "auto" : "smooth"}); }
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-haupt-tab]"); if (b) tabSetzen(b.dataset.hauptTab); });
addEventListener("hashchange", () => { if (location.hash === "#manga") tabSetzen("manga", true); else if (M.offen && !location.hash) tabSetzen("start", true); });
window.mangaOeffnen = () => tabSetzen("manga");

// ---------- Suche ----------
async function trefferLaden(text, seite = 1) {
  M.suche = text; M.laedt = true; M.fehler = ""; if (seite === 1) { M.treffer = []; zeichnenTreffer(); }
  try { const r = await suchen(text, seite); if (M.suche !== text) return; M.treffer = seite === 1 ? r.liste : [...M.treffer, ...r.liste]; M.seite = seite; M.mehr = r.mehr; }
  catch (err) { if (M.suche !== text) return; M.fehler = err.message === "zu_viele" ? "AniList bremst gerade (zu viele Anfragen) – in einer Minute nochmal versuchen." : "Die Suche hat nicht geklappt. Bist du online?"; }
  M.laedt = false; zeichnenTreffer();
}
const status = s => ({FINISHED: "abgeschlossen", RELEASING: "läuft", NOT_YET_RELEASED: "angekündigt", HIATUS: "pausiert", CANCELLED: "abgebrochen"}[s] || "");
const coverHTML = (c, t, f) => c ? `<img src="${e(c)}" alt="" loading="lazy" draggable="false" referrerpolicy="no-referrer">` : `<span class="mg-cover-leer" style="${f ? `background:${f}` : ""}">${e(String(t || "?").slice(0, 2))}</span>`;
function zeichnenTreffer() {
  const el = $("#mgTreffer"); if (!el) return; const d = laden();
  if (M.fehler) { el.innerHTML = `<p class="mg-info">${e(M.fehler)}</p>`; $("#mgMehr").hidden = true; return; }
  if (!M.treffer.length) { el.innerHTML = M.laedt ? `<p class="mg-info">Lädt …</p>` : `<p class="mg-info">${M.suche ? "Nichts gefunden." : ""}</p>`; $("#mgMehr").hidden = true; return; }
  el.innerHTML = (M.suche ? "" : `<p class="mg-info mg-trend">🔥 Gerade beliebt</p>`) + M.treffer.map(m => {
    const t = m.title?.userPreferred || m.title?.english || m.title?.romaji || "?", wo = d.plan.includes(m.id) ? "plan" : d.regal.includes(m.id) ? "regal" : "";
    return `<article class="mg-karte${wo ? " drin" : ""}" data-mg-id="${m.id}" tabindex="0" style="${m.coverImage?.color ? `--mgf:${e(m.coverImage.color)}` : ""}">
      <div class="mg-cover">${coverHTML(COVER_OK.test(m.coverImage?.large || "") ? m.coverImage.large : "", t, m.coverImage?.color)}${wo ? `<i class="mg-marke">${wo === "plan" ? "📌" : "📚"}</i>` : ""}</div>
      <b>${e(t)}</b><small>${[m.format === "ONE_SHOT" ? "One-Shot" : m.format === "NOVEL" ? "Light Novel" : m.format === "MANHWA" ? "Manhwa" : "", m.startDate?.year, m.chapters ? m.chapters + " Kap." : status(m.status)].filter(Boolean).map(e).join(" · ")}</small>
      <div class="mg-schnell"><button type="button" data-mg-ab="plan" title="Plan to Read" aria-label="Auf Plan to Read">📌</button><button type="button" data-mg-ab="regal" title="Mein Regal" aria-label="Ins Regal">📚</button></div></article>`;
  }).join("");
  $("#mgMehr").hidden = !M.mehr;
}
function regalEintrag(id) {
  const d = M.daten, i = d.info[id]; if (!i) return "";
  const k = d.stand[id]?.k || 0, p = i.k ? Math.min(100, k / i.k * 100) : 0;
  return `<article class="mg-eintrag" data-mg-id="${id}" tabindex="0"><div class="mg-cover">${coverHTML(i.c, i.t, i.f)}</div>
    <div class="mg-e-text"><b>${e(i.t)}</b><small>${k ? `Kapitel ${k}${i.k ? ` / ${i.k}` : ""}` : "noch nicht angefangen"}</small>${i.k ? `<i class="mg-balken"><i style="width:${p}%"></i></i>` : ""}
      <div class="mg-e-knoepfe">${standardLink(id) ? `<button type="button" class="mg-haupt" data-mg-lesen title="${e(standardLink(id).n || hostVon(standardLink(id).u))}" aria-label="Weiterlesen">▶</button>` : ""}<button type="button" data-mg-kap="-1" aria-label="Ein Kapitel zurück">−</button><button type="button" data-mg-kap="1" aria-label="Ein Kapitel weiter">+1 Kap.</button><button type="button" data-mg-weg aria-label="Entfernen" title="Entfernen">✕</button></div></div></article>`;
}
function zeichnenRegale() {
  const d = M.daten || laden(); if (!$("#mgPlan")) return;
  for (const [r, el, anz, leer] of [["plan", "#mgPlan", "#mgAnzPlan", "Zieh Serien hierher, die du noch lesen willst."], ["regal", "#mgRegal", "#mgAnzRegal", "Hierher kommt, was du liest oder gelesen hast."]]) {
    $(el).innerHTML = d[r].length ? d[r].map(regalEintrag).join("") : `<p class="mg-leer">${leer}</p>`; $(anz).textContent = d[r].length ? `(${d[r].length})` : "";
  }
}
function zeichnenKopf() {
  const el = $("#mgZuletzt"); if (!el) return; const d = M.daten || laden(), z = d.zuletzt, i = z && d.info[z.id];
  el.innerHTML = i ? `<div class="mg-zl" data-mg-id="${z.id}"><div class="mg-cover">${coverHTML(i.c, i.t, i.f)}</div><div><small>Last read · ${new Date(z.z).toLocaleDateString("de-DE")}</small><b>${e(i.t)}</b><span>Kapitel ${z.k}${i.k ? ` von ${i.k}` : ""}</span>
      <div class="mg-e-knoepfe"><button type="button" class="mg-haupt" data-mg-lesen>${standardLink(z.id) ? `▶ Weiterlesen · ${e(standardLink(z.id).n || hostVon(standardLink(z.id).u))}` : "Weiterlesen"}</button><button type="button" data-mg-kap="1">+1 Kapitel</button></div></div></div>`
    : `<p class="mg-info">Noch nichts gelesen. Such dir unten eine Serie aus – dein zuletzt gelesenes Kapitel erscheint hier und in deinem Profil.</p>`;
}

// ---------- Details ----------
async function detailAuf(id) {
  const dlg = $("#mgDetail"); dlg.hidden = false; document.body.classList.add("mg-modal");
  const i = laden().info[id] || (() => { const m = M.treffer.find(x => x.id === id); if (m) infoMerken(m); return M.daten.info[id]; })();
  dlg.innerHTML = `<div class="mg-detail mg-glas" data-mg-id="${id}"><button type="button" class="mg-zu" data-mg-zu aria-label="Schließen">×</button><p class="mg-info">${i ? e(i.t) : ""} – lädt …</p></div>`;
  let m; try { m = await detailsHolen(id); } catch { dlg.querySelector(".mg-info").textContent = "Konnte die Details nicht laden."; return; }
  if (dlg.hidden || !dlg.querySelector(`[data-mg-id="${id}"]`)) return;
  infoMerken(m); const d = M.daten, t = d.info[id].t, k = d.stand[id]?.k || 0, wo = d.plan.includes(id) ? "plan" : d.regal.includes(id) ? "regal" : "";
  const links = (m.externalLinks || []).filter(l => l.type !== "SOCIAL" && linkOk(l.url));
  const lesen = links.filter(l => l.type === "STREAMING"), info = links.filter(l => l.type !== "STREAMING");
  const linkHTML = (l, haupt) => `<a class="mg-link${haupt ? " haupt" : ""}" href="${e(linkOk(l.url))}" target="_blank" rel="noopener noreferrer">${haupt ? "📖 " : "🔗 "}${e(l.site)}${l.language ? ` <small>${e(l.language)}</small>` : ""}</a>`;
  dlg.innerHTML = `<div class="mg-detail mg-glas" data-mg-id="${id}" style="${m.coverImage?.color ? `--mgf:${e(m.coverImage.color)}` : ""}"><button type="button" class="mg-zu" data-mg-zu aria-label="Schließen">×</button>
    <div class="mg-d-kopf"><div class="mg-cover gross">${coverHTML(d.info[id].c, t, d.info[id].f)}</div>
      <div><h3>${e(t)}</h3><p class="mg-d-meta">${[m.title?.romaji !== t ? m.title?.romaji : "", m.startDate?.year, m.chapters ? `${m.chapters} Kapitel` : "", m.volumes ? `${m.volumes} Bände` : "", status(m.status), m.averageScore ? `★ ${m.averageScore}%` : ""].filter(Boolean).map(e).join(" · ")}</p>
        <p class="mg-genres">${(m.genres || []).slice(0, 6).map(g => `<span>${e(g)}</span>`).join("")}</p>
        <div class="mg-d-regal"><button type="button" class="mg-knopf${wo === "plan" ? " an" : ""}" data-mg-ab="plan">📌 Plan to Read</button><button type="button" class="mg-knopf${wo === "regal" ? " an" : ""}" data-mg-ab="regal">📚 Mein Regal</button>${wo ? `<button type="button" class="mg-knopf grau" data-mg-ab="">Entfernen</button>` : ""}</div></div></div>
    <div class="mg-d-stand"><span>Gelesen bis Kapitel</span><button type="button" data-mg-kap="-1" aria-label="Ein Kapitel zurück">−</button><input type="number" min="0" ${m.chapters ? `max="${m.chapters}"` : ""} value="${k}" data-mg-kap-wert aria-label="Zuletzt gelesenes Kapitel"><button type="button" data-mg-kap="1" aria-label="Ein Kapitel weiter">+</button>${m.chapters ? `<small>von ${m.chapters}</small>` : ""}</div>
    <h4>Offiziell lesen</h4>${lesen.length ? `<div class="mg-links">${lesen.map(l => linkHTML(l, true)).join("")}</div>` : `<p class="mg-info">AniList kennt für diese Serie keinen offiziellen Online-Anbieter. Schau beim Verlag oder in der Bücherei – oder bei den Links unten.</p>`}
    <div class="mg-links">${info.map(l => linkHTML(l, false)).join("")}<a class="mg-link" href="${e(linkOk(m.siteUrl) || `https://anilist.co/manga/${id}`)}" target="_blank" rel="noopener">🔗 AniList</a></div>
    <div id="mgEigene">${eigeneHTML(id)}</div>
    ${m.description ? `<p class="mg-beschreibung">${e(textAus(m.description)).replace(/\n+/g, "<br>")}</p>` : ""}</div>`;
}
function detailZu() { const dlg = $("#mgDetail"); dlg.hidden = true; dlg.innerHTML = ""; document.body.classList.remove("mg-modal"); }

// ---------- Klicks ----------
function idVon(el) { const x = el.closest("[data-mg-id]"); return x ? +x.dataset.mgId : null; }
function mediumVon(id) { return M.treffer.find(x => x.id === id) || M.details.get(id) || null; }
function klick(ev) {
  if (M.ziehen?.lief) return;
  const t = ev.target;
  if (t.closest("[data-mg-zu]") || t === $("#mgDetail")) { if (M.quellenZurueck && t.closest(".mg-quellen")) { const z = M.quellenZurueck; M.quellenZurueck = null; return detailAuf(z); } return detailZu(); }
  if (t.closest("[data-mg-quellen]")) return quellenAuf(idVon(t));
  if (t.closest("[data-mg-vorlage-add]")) {
    const dlg = $("#mgDetail"), u = adresseOk(dlg.querySelector("[data-mg-vorlage-url]").value), n = dlg.querySelector("[data-mg-vorlage-name]").value.trim().slice(0, 40);
    if (!u) { dlg.querySelector("[data-mg-vorlage-info]").textContent = "Das ist keine gültige Web-Adresse (https://…)."; return; }
    laden(); M.daten.vorlagen.push({n, u}); M.daten.vorlagen = M.daten.vorlagen.slice(0, VORLAGE_MAX); speichern(); dlg.innerHTML = quellenHTML(); return;
  }
  const vw = t.closest("[data-mg-vorlage-weg]"); if (vw) { laden(); M.daten.vorlagen.splice(+vw.dataset.mgVorlageWeg, 1); speichern(); $("#mgDetail").innerHTML = quellenHTML(); return; }
  const id = idVon(t);
  if (t.closest("[data-mg-link-add]") && id) {
    const box = document.getElementById("mgEigene"), u = adresseOk(box.querySelector("[data-mg-link-url]").value), n = box.querySelector("[data-mg-link-name]").value.trim().slice(0, 40);
    if (!u) { box.querySelector("[data-mg-link-info]").textContent = "Das ist keine gültige Web-Adresse (https://…)."; return; }
    laden(); const l = linksVon(id); l.push({n, u, std: !l.some(x => x.std)}); M.daten.links[id] = l.slice(0, LINK_MAX); speichern(); eigeneNeu(id); return;
  }
  const ls = t.closest("[data-mg-link-std]"); if (ls && id) { laden(); const l = linksVon(id), i = +ls.dataset.mgLinkStd; l.forEach((x, j) => { x.std = j === i ? !x.std : false; }); M.daten.links[id] = l; speichern(); eigeneNeu(id); return; }
  const lw = t.closest("[data-mg-link-weg]"); if (lw && id) { laden(); const l = linksVon(id); l.splice(+lw.dataset.mgLinkWeg, 1); if (l.length && !l.some(x => x.std)) l[0].std = true; if (l.length) M.daten.links[id] = l; else delete M.daten.links[id]; speichern(); eigeneNeu(id); return; }
  const ab = t.closest("[data-mg-ab]"); if (ab && id) { ablegen(id, ab.dataset.mgAb || null, mediumVon(id)); if (!$("#mgDetail").hidden) detailAuf(id); return; }
  const kap = t.closest("[data-mg-kap]"); if (kap && id) { kapitelSetzen(id, (M.daten.stand[id]?.k || 0) + +kap.dataset.mgKap); return; }
  if (t.closest("[data-mg-weg]") && id) return ablegen(id, null);
  if (t.closest("[data-mg-lesen]") && id) { const l = standardLink(id); if (l) { window.open(adresseFuellen(l.u, id), "_blank", "noopener"); return; } return detailAuf(id); }   // eigener Standard-Link: direkt dorthin
  if (t.closest("a,input,button")) return;
  if (id && t.closest(".mg-karte,.mg-eintrag,.mg-zl")) detailAuf(id);
}
function aenderung(ev) { const w = ev.target.closest("[data-mg-kap-wert]"); if (w) { const id = idVon(w); if (id) kapitelSetzen(id, w.value); } }
document.addEventListener("keydown", ev => {
  if (ev.key === "Enter" && ev.target.matches?.(".mg-karte,.mg-eintrag")) detailAuf(+ev.target.dataset.mgId);
  if (ev.key === "Enter" && ev.target.matches?.("[data-mg-link-url],[data-mg-link-name],[data-mg-vorlage-url],[data-mg-vorlage-name]")) { ev.preventDefault(); ev.target.parentElement.querySelector("[data-mg-link-add],[data-mg-vorlage-add]")?.click(); }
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
addEventListener("storage", ev => { if (ev.key === "manga") { laden(); if (M.offen) { zeichnenRegale(); zeichnenKopf(); zeichnenTreffer(); } } });
const start = () => { aufbauen(); if (location.hash === "#manga") tabSetzen("manga", true); };
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
