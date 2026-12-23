// ===== Gacha auf der Startseite: Pity- und Müllhalden-Status, Set-Jagd, Gemeinschaftsziel, lebendige Vitrine =====

// ---------- Pity im Gacha-Kasten, Müllhalde als eigener Kasten neben dem Gemeinschaftsziel ----------
function startGachaZeigen() {
  const box = document.getElementById("hgExtra"), hb = document.getElementById("haldeBox"); if (!box || typeof pityLegendaer !== "function") return;
  const st = gStand(), p = st.pity || {l: 0, m: 0}, L = pityLegendaer(st), M = pityMythisch(st), h = st.halde;
  const mini = (n, max, farbe, name) => `<div class="hg-pity${max - n <= 3 ? " bald" : ""}" style="--c:${farbe}" title="${name}-Garantie: spätestens nach ${max} Packs">
    <span>${name}</span><i><b style="width:${Math.min(100, n / max * 100).toFixed(1)}%"></b></i><em>${n}/${max}</em></div>`;
  box.innerHTML = `<div class="hg-pitys">${mini(p.l, L, R.legendaer.c, "Legendär")}${mini(p.m, M, R.mythisch.c, "Mythisch")}</div>`;
  if (!hb) return;
  const lb = startGachaZeigen.beute && Date.now() - startGachaZeigen.beute.zeit < 30000 ? startGachaZeigen.beute : null;
  const muell = g.karten ? g.karten.filter(k => k.r === "muell" && normal(st, k.id) > 0).length : 0;
  let inhalt;
  if (!h) inhalt = `<p>Schick deine Müll-Rares auf Schatzsuche – sie bringen Sternenstaub, Karten und manchmal ein Booster-Pack mit.</p>
    <button type="button" class="hb-knopf" data-hb="halde">🦝 Expedition starten${g.karten ? ` <small>(${muell} Müll-Rares)</small>` : ""}</button>`;
  else if (haldeFertig(st)) inhalt = `<p class="hb-zurueck">Dein Trupp ist zurück und riecht verdächtig nach Abenteuer!</p><button type="button" class="hb-knopf hb-holen" id="hgHaldeHolen">🎒 Beute abholen</button>`;
  else { const f = Math.min(1, (Date.now() - h.start) / (h.dauer * 3600e3));
    inhalt = `<p>${h.team.length} ${h.team.length === 1 ? "Müll-Rare durchwühlt" : "Müll-Rares durchwühlen"} die Müllhalde (${h.dauer} Std.).</p>
      <div class="hb-fort"><i id="hgHaldeBalken" style="width:${(f * 100).toFixed(1)}%"></i></div><p class="hb-uhr">Zurück in <b id="hgHaldeUhr">${haldeRestText(st)}</b></p>
      <button type="button" class="hb-knopf leise" data-hb="halde">Zur Müllhalde</button>`; }
  const trupp = h && g.karten ? `<div class="hb-trupp${haldeFertig(st) ? " zurueck" : ""}" aria-label="Unterwegs">${h.team.map((id, i) => g.nachId[id] ? `<span class="gk-klein hb-sucher" style="--d:${i * .3}s" title="${esc(g.nachId[id].titel)}">${karteHTML(g.nachId[id])}</span>` : "").join("")}</div>` : "";
  hb.innerHTML = `<div class="hb-szene" aria-hidden="true"><span class="hs-zeug z1">🥫</span><span class="hs-zeug z2">🍕</span><span class="hs-zeug z3">📺</span><span class="hs-zeug z6">🦝</span></div>
    <h2 id="hbTitel">🗑 Müllhalde</h2>${trupp}${inhalt}
    ${lb ? `<div class="hg-beute" role="status"><b>+${lb.b.staub} ✨</b>${lb.b.pack ? " · +1 Booster-Pack 🎁" : ""}${lb.namen.length ? ` · ${lb.namen.map(esc).join(", ")}` : ""}<small>${esc(lb.b.log[0] || "")}</small></div>` : ""}`;
  document.getElementById("hgHaldeHolen")?.addEventListener("click", () => {
    const b = haldeAbholen(); if (!b) return;
    startGachaZeigen.beute = {b, zeit: Date.now(), namen: b.karten.map(id => g.karten ? g.nachId[id]?.titel : null).filter(Boolean)};
    startGachaZeigen();
    meldung(`Beute: +${b.staub} ✨${b.karten.length ? ` · ${b.karten.length} ${b.karten.length === 1 ? "Karte" : "Karten"}` : ""}${b.pack ? " · +1 Booster-Pack" : ""}`, {icon: "🦝", farbe: "#d8c27a"});
  });
}
const haldeRestText = st => { const s = Math.max(0, Math.ceil((st.halde.start + st.halde.dauer * 3600e3 - Date.now()) / 1000));
  return `${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
// Wird jede Sekunde von der Startseiten-Uhr aufgerufen
function startGachaTick() {
  const uhr = document.getElementById("hgHaldeUhr"); if (!uhr) return;
  const st = gStand(); if (!st.halde) return startGachaZeigen();
  if (haldeFertig(st)) return startGachaZeigen();
  uhr.textContent = haldeRestText(st);
  const b = document.getElementById("hgHaldeBalken"); if (b) b.style.width = (Math.min(1, (Date.now() - st.halde.start) / (st.halde.dauer * 3600e3)) * 100).toFixed(1) + "%";
}

document.getElementById("haldeBox")?.addEventListener("click", e => { if (e.target.closest("[data-hb]")) gachaOeffnen("halde"); });

// ---------- Gemeinschaftsziel: alle füttern zusammen die Katze ----------
// Beiträge werden lokal gesammelt ("gmOffen") und, wenn man angemeldet ist, gebündelt an Supabase geschickt.
const gm = {stand: null, timer: null, laeuft: false, zuletzt: 0};
const gmKonfig = () => typeof KONTO_URL === "string" && KONTO_URL && typeof KONTO_KEY === "string" && KONTO_KEY;
const gmAngemeldet = () => typeof ko !== "undefined" && ko.user && ko.profil;
function gmMerken(staub) {
  if (!(staub > 0)) return;
  try { localStorage.setItem("gmOffen", String((+localStorage.getItem("gmOffen") || 0) + staub)); } catch {}
  clearTimeout(gm.timer); gm.timer = setTimeout(gmSenden, 2500);
}
async function gmSenden() {
  if (gm.laeuft || !gmKonfig() || !gmAngemeldet()) return;
  gm.laeuft = true;
  try {
    let offen = +localStorage.getItem("gmOffen") || 0;
    while (offen >= 1) {
      const teil = Math.min(500, Math.floor(offen));
      gm.stand = await kontoRpc("gemeinschaft_beitragen", {p_staub: teil});
      offen -= teil; localStorage.setItem("gmOffen", String(offen));
    }
    gmZeigen();
  } catch {} finally { gm.laeuft = false; }
}
async function gmLaden() {
  if (!gmKonfig()) return;
  try {
    if (gmAngemeldet()) gm.stand = await kontoRpc("gemeinschaft_stand");
    else {
      const r = await fetch(`${KONTO_URL}/rest/v1/rpc/gemeinschaft_stand`, {method: "POST", headers: {apikey: KONTO_KEY, "Content-Type": "application/json"}, body: "{}"});
      if (!r.ok) throw 0; gm.stand = await r.json();
    }
    gm.zuletzt = Date.now(); gmZeigen();
  } catch { /* Funktion noch nicht eingerichtet oder offline: Kasten bleibt versteckt */ }
}
function gmZeigen() {
  const box = document.getElementById("gemeinschaft"), s = gm.stand; if (!box || !s) return;
  const summe = +s.summe || 0, ziel = +s.ziel || 10000, f = Math.min(1, summe / ziel), fertig = summe >= ziel;
  const rest = Math.max(0, s.ende * 1000 - Date.now()), tage = Math.floor(rest / 864e5), std = Math.floor(rest % 864e5 / 36e5);
  const zahl = n => Math.round(n).toLocaleString("de-DE"), abholbar = (s.abholbar || []).length;
  const offen = +localStorage.getItem("gmOffen") || 0;
  box.innerHTML = `<div class="gm-schale" aria-hidden="true"><div class="gm-fuellung" style="--f:${f.toFixed(3)}"><i></i><i></i><i></i></div><span class="gm-fisch">🐟</span></div>
    <div class="gm-text"><h2 id="gmTitel">🐟 Gemeinschafts-Futter <small>${esc(String(s.woche || "").replace("-KW", " · KW "))}</small></h2>
      <p>Alle füttern zusammen die Katze. Schaffen wir diese Woche <b>${zahl(ziel)} ✨</b>, bekommt jeder, der mitgefüttert hat, ein <b>Bonus-Pack</b>.</p>
      <div class="gm-balken${fertig ? " fertig" : ""}"><i style="width:${(f * 100).toFixed(1)}%"></i><span>${zahl(summe)} / ${zahl(ziel)} ✨</span></div>
      <p class="gm-info">${fertig ? "🎉 Ziel erreicht!" : `Noch ${zahl(ziel - summe)} ✨`} · ${s.spieler || 0} ${s.spieler === 1 ? "Spieler" : "Spieler"} · noch ${tage ? `${tage} T ` : ""}${std} Std.
        ${gmAngemeldet() ? ` · Dein Beitrag: <b>${zahl((+s.ich || 0) + offen)} ✨</b>${+s.ich >= (+s.max_pro_spieler || 2500) ? " (Maximum erreicht)" : ""}` : ""}</p>
      ${abholbar ? `<button type="button" class="gm-abholen" id="gmAbholen">🎁 Bonus-Pack abholen${abholbar > 1 ? ` (${abholbar})` : ""}</button>`
        : gmAngemeldet() ? `<button type="button" class="gm-knopf" data-hg="futter">🐟 Katze füttern</button>`
        : `<button type="button" class="gm-knopf" data-hg="konto">🔑 Mit Account mitmachen</button>`}
    </div>`;
  box.hidden = false;
}
document.getElementById("gemeinschaft")?.addEventListener("click", async e => {
  const h = e.target.closest("[data-hg]"); if (h) { gachaOeffnen(h.dataset.hg); return; }
  if (!e.target.closest("#gmAbholen")) return;
  const knopf = e.target.closest("#gmAbholen"); knopf.disabled = true;
  try {
    const wochen = await kontoRpc("gemeinschaft_abholen");
    if (wochen?.length) {
      const st = gStand(); st.bonusPacks = (st.bonusPacks || 0) + wochen.length; gSpeichern(st);
      if (typeof hauptGachaZeigenExtern === "function") hauptGachaZeigenExtern();
      meldung(`${wochen.length === 1 ? "Ein Bonus-Pack" : wochen.length + " Bonus-Packs"} vom Gemeinschafts-Futter!`, {icon: "🎁", farbe: "#3fdc6a"});
    }
  } catch {}
  gmLaden();
});
// Start: nach dem Laden der Seite, dann alle 2 Minuten (nur wenn sichtbar)
setTimeout(() => { gmLaden(); gmSenden(); }, 1500);
setInterval(() => { if (!document.hidden && document.body.style.overflow !== "hidden") { gmSenden(); gmLaden(); } }, 120000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - gm.zuletzt > 30000) gmLaden(); });
document.getElementById("gacha") && new MutationObserver(() => { if (!document.getElementById("gacha").classList.contains("offen")) { gmSenden(); setTimeout(gmLaden, 800); } })
  .observe(document.getElementById("gacha"), {attributes: true, attributeFilter: ["class"]});

// ---------- Lebendige Vitrine: Karten schweben, kippen mit der Maus, glänzen holografisch ----------
{
  const box = document.getElementById("hauptVitrine");
  const kippen = (karte, x, y) => {
    const r = karte.getBoundingClientRect(), px = (x - r.left) / r.width, py = (y - r.top) / r.height;
    karte.style.setProperty("--ry", ((px - .5) * 28).toFixed(1) + "deg"); karte.style.setProperty("--rx", ((.5 - py) * 24).toFixed(1) + "deg");
    karte.style.setProperty("--mx", (px * 100).toFixed(0) + "%"); karte.style.setProperty("--my", (py * 100).toFixed(0) + "%");
  };
  box?.addEventListener("pointermove", e => { const k = e.target.closest(".hv-karte"); if (k && e.pointerType !== "touch") { k.classList.add("kippt"); kippen(k, e.clientX, e.clientY); } });
  box?.addEventListener("pointerout", e => { const k = e.target.closest(".hv-karte"); if (k && !k.contains(e.relatedTarget)) { k.classList.remove("kippt"); ["--rx", "--ry"].forEach(v => k.style.removeProperty(v)); } });
}

// ---------- Abschnitte beim Scrollen sanft einblenden (nur was unterhalb des sichtbaren Bereichs liegt) ----------
if (!matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("sichtbar"); io.unobserve(e.target); } }), {rootMargin: "0px 0px -6% 0px"});
  const anmelden = () => document.querySelectorAll(".haupt-gacha,.spiele-reihe,.aufgaben-box,.haupt-zeile>section,.spalten>section,.top>section,.freunde-box,.projekte").forEach(el => {
    if (el.dataset.ein) return; el.dataset.ein = "1";
    const r = el.getBoundingClientRect(); if (!r.height || r.top < innerHeight * .9) return;
    const geschwister = [...el.parentElement.children].indexOf(el);
    el.style.transitionDelay = (geschwister % 4) * 70 + "ms";
    el.classList.add("einblenden"); io.observe(el);
  });
  addEventListener("load", () => setTimeout(anmelden, 50));
}
