// ===== Gacha auf der Startseite: Pity- und Müllhalden-Status, Set-Jagd, Gemeinschaftsziel, lebendige Vitrine =====

// ---------- Pity + Müllhalde im Gacha-Kasten ----------
function startGachaZeigen() {
  const box = document.getElementById("hgExtra"); if (!box || typeof pityLegendaer !== "function") return;
  const st = gStand(), p = st.pity || {l: 0, m: 0}, L = pityLegendaer(st), M = pityMythisch(st), h = st.halde;
  const mini = (n, max, farbe, name) => `<div class="hg-pity${max - n <= 3 ? " bald" : ""}" style="--c:${farbe}" title="${name}-Garantie: spätestens nach ${max} Packs">
    <span>${name}</span><i><b style="width:${Math.min(100, n / max * 100).toFixed(1)}%"></b></i><em>${n}/${max}</em></div>`;
  let halde;
  if (!h) halde = `<button type="button" class="hg-halde" data-hg="halde">🦝 Müllhalde: schick deine Müll-Rares auf Schatzsuche</button>`;
  else if (haldeFertig(st)) halde = `<div class="hg-halde fertig"><span>🦝 Dein Trupp ist zurück!</span><button type="button" id="hgHaldeHolen">🎒 Beute abholen</button></div>`;
  else halde = `<button type="button" class="hg-halde" data-hg="halde">🦝 Trupp auf der Müllhalde · zurück in <b id="hgHaldeUhr">${haldeRestText(st)}</b></button>`;
  const lb = startGachaZeigen.beute && Date.now() - startGachaZeigen.beute.zeit < 30000 ? startGachaZeigen.beute : null;
  box.innerHTML = `<div class="hg-pitys">${mini(p.l, L, R.legendaer.c, "Legendär")}${mini(p.m, M, R.mythisch.c, "Mythisch")}</div>${halde}
    ${lb ? `<div class="hg-beute" role="status"><b>+${lb.b.staub} ✨</b>${lb.b.pack ? " · +1 Booster-Pack 🎁" : ""}${lb.namen.length ? ` · ${lb.namen.map(esc).join(", ")}` : ""}<small>${esc(lb.b.log[0] || "")}</small></div>` : ""}`;
  document.getElementById("hgHaldeHolen")?.addEventListener("click", () => {
    const b = haldeAbholen(); if (!b) return;
    startGachaZeigen.beute = {b, zeit: Date.now(), namen: b.karten.map(id => g.karten ? g.nachId[id]?.titel : null).filter(Boolean)};
    startGachaZeigen();
  });
  setJagdZeigen();
}
const haldeRestText = st => { const s = Math.max(0, Math.ceil((st.halde.start + st.halde.dauer * 3600e3 - Date.now()) / 1000));
  return `${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
// Wird jede Sekunde von der Startseiten-Uhr aufgerufen
function startGachaTick() {
  const uhr = document.getElementById("hgHaldeUhr"); if (!uhr) return;
  const st = gStand(); if (!st.halde) return startGachaZeigen();
  if (haldeFertig(st)) return startGachaZeigen();
  uhr.textContent = haldeRestText(st);
}

// ---------- Set-Jagd: das Set, das am wenigsten fehlt ----------
let sjIndex = 0;
function setJagdKandidaten(st) {
  return (g.sets || []).map(set => ({set, fehlt: set.karten.filter(k => !st.karten[k.id])}))
    .filter(x => x.fehlt.length && x.fehlt.length < x.set.karten.length)   // angefangen, aber nicht fertig
    .sort((a, b) => a.fehlt.length - b.fehlt.length || a.fehlt.length / a.set.karten.length - b.fehlt.length / b.set.karten.length || b.set.belohnung - a.set.belohnung)
    .slice(0, 5);
}
function setJagdZeigen() {
  const box = document.getElementById("setJagd"); if (!box) return;
  if (!g.karten || !g.sets) { box.hidden = true; return; }
  const st = gStand(), liste = setJagdKandidaten(st);
  if (!liste.length) { box.hidden = true; return; }
  sjIndex = ((sjIndex % liste.length) + liste.length) % liste.length;
  const {set, fehlt} = liste[sjIndex], hat = set.karten.length - fehlt.length, zeig = fehlt.slice(0, 6);
  box.innerHTML = `<div class="sj-kopf"><h2>🎯 Set-Jagd</h2>${liste.length > 1 ? `<div class="sj-blaettern"><button type="button" data-sj="-1" aria-label="Vorheriges Set">‹</button><span>${sjIndex + 1}/${liste.length}</span><button type="button" data-sj="1" aria-label="Nächstes Set">›</button></div>` : ""}</div>
    <p class="sj-titel">Noch <b>${fehlt.length} ${fehlt.length === 1 ? "Karte" : "Karten"}</b> bis „${esc(set.name)}“${set.belohnung ? ` <span class="sj-lohn">+${set.belohnung} ✨</span>` : ""}</p>
    <div class="sj-balken"><i style="width:${(hat / set.karten.length * 100).toFixed(1)}%"></i></div><p class="sj-zahl">${hat} von ${set.karten.length} gesammelt</p>
    <div class="sj-fehlt">${zeig.map(k => `<div class="sj-karte" style="--c:${R[k.r].c}" title="${esc(k.titel)} (${R[k.r].n})">${k.bild ? `<img src="${esc(k.bild)}" alt="" loading="lazy">` : ""}<span class="sj-frage">?</span>
      <small>${esc(k.titel)}</small><em>${R[k.r].n}</em></div>`).join("")}${fehlt.length > zeig.length ? `<div class="sj-mehr">+${fehlt.length - zeig.length}</div>` : ""}</div>
    <div class="sj-knoepfe"><button type="button" data-hg="pack">🃏 Booster öffnen</button><button type="button" data-hg="sets">📚 Alle Sets</button></div>`;
  box.hidden = false;
}
document.getElementById("setJagd")?.addEventListener("click", e => {
  const b = e.target.closest("[data-sj]"); if (b) { sjIndex += +b.dataset.sj; setJagdZeigen(); return; }
  const h = e.target.closest("[data-hg]"); if (h) gachaOeffnen(h.dataset.hg);
});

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
      toast.textContent = `🎁 ${wochen.length === 1 ? "Ein Bonus-Pack" : wochen.length + " Bonus-Packs"} vom Gemeinschafts-Futter!`; toast.classList.add("an"); setTimeout(() => toast.classList.remove("an"), 3500);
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
