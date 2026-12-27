// ===== Gacha-Fortschritt: Pity-System, Skilltree, Müllhalde =====
// Läuft zusammen mit gacha.js (nutzt g, R, gStand, gSpeichern, karteHTML, normal …).

// ---------- Hilfen ----------
const fpct = v => (Math.round(v * 1000) / 10).toLocaleString("de-DE") + " %";
const fzahl = v => (Math.round(v * 10) / 10).toLocaleString("de-DE");
// Sternenstaub mit Nachkommastellen gutschreiben (z. B. +5 % beim Füttern): der Rest wird gesammelt und später ausgezahlt
function staubDazu(st, betrag) {
  st.staubBruch = (st.staubBruch || 0) + betrag;
  const ganz = Math.floor(st.staubBruch + 1e-9); st.staubBruch = Math.max(0, Math.round((st.staubBruch - ganz) * 1e6) / 1e6); st.staub += ganz;
  return ganz;
}

// ---------- Skilltree ----------
// Kosten: s = Sternenstaub, m = mythische Karten (werden geopfert). Werte: wert[stufe] (Index 0 = ohne Skill).
// Abgestimmt so, dass jede Stufe spürbar ist, aber nichts eine Endlos-Schleife ergibt:
// – Mehr Sternenstaub nur beim Füttern (weiter mit Tageslimit) und auf der Müllhalde (zeitgebunden).
// – Mythische werden nur über die Garantie etwas leichter (70 → 60 Packs); "Frischer Wind" gilt nicht für Mythische,
//   der Altarsegen höchstens bis Legendär.
const SKILL_BAEUME = [
  {id: "glueck", n: "Glück", i: "🍀", c: "#6fe3a0", text: "Booster-Packs", knoten: [
    {id: "frisch", n: "Frischer Wind", i: "🌬", max: 3, kosten: [{s: 300}, {s: 800}, {s: 2000}], wert: [0, .08, .16, .25],
      text: v => v ? `${fpct(v)} Chance, dass eine doppelte Karte im Booster gegen eine neue derselben Seltenheit getauscht wird (nicht bei Mythisch)` : "Doppelte Karten im Booster werden manchmal gegen neue getauscht"},
    {id: "pfote", n: "Glückspfote", i: "✦", max: 3, braucht: ["frisch", 1], kosten: [{s: 500}, {s: 1500}, {s: 3500}], wert: [.01, .0125, .015, .02],
      text: v => `Shiny-Chance pro Karte: ${fpct(v)}`},
    {id: "geduld", n: "Geduld", i: "⏳", max: 2, braucht: ["frisch", 2], kosten: [{s: 1500}, {s: 2500, m: 1}], wert: [30, 27, 24],
      text: v => `Legendär-Garantie nach spätestens ${v} Packs`},
    {id: "schicksal", n: "Schicksalsfaden", i: "🧵", max: 1, braucht: ["geduld", 2], kosten: [{s: 3000, m: 2}], wert: [70, 60],
      text: v => `Mythisch-Garantie nach spätestens ${v} Packs`}
  ]},
  {id: "katze", n: "Katze", i: "🐟", c: "#ffb36b", text: "Katze füttern", knoten: [
    {id: "gourmet", n: "Feinschmeckerin", i: "🍽", max: 5, kosten: [{s: 200}, {s: 400}, {s: 800}, {s: 1600}, {s: 3200}], wert: [0, .05, .1, .15, .2, .25],
      text: v => v ? `+${fpct(v)} Sternenstaub für jede verfütterte Karte` : "Mehr Sternenstaub für jede verfütterte Karte"},
    {id: "magen", n: "Großer Magen", i: "🫃", max: 3, braucht: ["gourmet", 2], kosten: [{s: 600}, {s: 1500}, {s: 3000}], wert: [1000, 1100, 1200, 1300],
      text: v => `Die Katze frisst bis zu ${v} ✨ pro Tag`},
    {id: "muellliebe", n: "Müll-Liebhaberin", i: "🗑", max: 1, braucht: ["gourmet", 1], kosten: [{s: 800}], wert: [6, 10],
      text: v => `Müll-Rares sind ${v} ✨ wert (statt 6)`},
    {id: "schnurr", n: "Morgen-Schnurren", i: "☀", max: 1, braucht: ["magen", 2], kosten: [{s: 1200}], wert: [1, 3],
      text: v => v > 1 ? "Die erste Karte jedes Tages gibt dreifach Sternenstaub (zählt nicht zum Hunger)" : "Die erste Karte jedes Tages gibt mehr Sternenstaub"}
  ]},
  {id: "altar", n: "Altar", i: "🕯", c: "#c58bff", text: "Opferaltar", knoten: [
    {id: "vision", n: "Neue Visionen", i: "👁", max: 3, kosten: [{s: 400}, {s: 1000}, {s: 2500}], wert: [0, .2, .35, .5],
      text: v => v ? `Jede angebotene Karte ist mit ${fpct(v)} Chance eine, die du noch nicht hast` : "Der Altar bietet öfter Karten an, die dir fehlen"},
    {id: "vierte", n: "Vierte Wahl", i: "🃏", max: 1, braucht: ["vision", 2], kosten: [{s: 2000, m: 1}], wert: [3, 4],
      text: v => `Der Altar bietet ${v} Karten zur Wahl an`},
    {id: "sparsam", n: "Sparsames Ritual", i: "⚖", max: 2, braucht: ["vision", 1], kosten: [{s: 1200}, {s: 3000, m: 1}], wert: [0, 1, 2],
      text: v => v ? `Aufstieg kostet ${v} ${v === 1 ? "Karte" : "Karten"} weniger` : "Aufstieg kostet weniger Karten"},
    {id: "segen", n: "Altarsegen", i: "🌟", max: 1, braucht: ["sparsam", 1], kosten: [{s: 1800}], wert: [0, .15],
      text: v => v ? `Bei der Erneuerung ist jede Karte mit ${fpct(v)} Chance eine Seltenheit höher (höchstens Legendär)` : "Erneuerung kann seltenere Karten anbieten"}
  ]},
  {id: "halde", n: "Müllhalde", i: "🦝", c: "#b8a46a", text: "Expeditionen", knoten: [
    {id: "nasen", n: "Spürnasen", i: "👃", max: 3, kosten: [{s: 300}, {s: 900}, {s: 2000}], wert: [0, .1, .2, .3],
      text: v => v ? `+${fpct(v)} Sternenstaub von der Müllhalde` : "Mehr Sternenstaub von der Müllhalde"},
    {id: "trupp", n: "Großer Trupp", i: "👥", max: 1, braucht: ["nasen", 1], kosten: [{s: 1000}], wert: [3, 4],
      text: v => `Bis zu ${v} Müll-Rares pro Expedition`},
    {id: "schatz", n: "Schatzkarte", i: "🗺", max: 2, braucht: ["nasen", 2], kosten: [{s: 1500}, {s: 3500}], wert: [1, 1.5, 2],
      text: v => v > 1 ? `Karten werden ${fzahl(v)}× so oft gefunden` : "Karten werden öfter gefunden"},
    {id: "fund", n: "Glücksfund", i: "🎁", max: 1, braucht: ["schatz", 2], kosten: [{s: 3000, m: 1}], wert: [0, 1],
      text: v => v ? "Booster-Packs auf der Müllhalde: 8 h → 8 %, 12 h → 20 % Chance" : "Booster-Packs auf der Müllhalde: 8 h → 3 %, 12 h → 8 % Chance"}
  ]}
];
const SKILL = Object.fromEntries(SKILL_BAEUME.flatMap(b => b.knoten.map(k => [k.id, {...k, baum: b}])));
const skillStufe = (st, id) => Math.min(SKILL[id].max, (st.skills || {})[id] || 0);
const skillWert = (st, id) => SKILL[id].wert[skillStufe(st, id)];

// ---------- Werte, die gacha.js abfragt ----------
const pityLegendaer = st => skillWert(st, "geduld");
const pityMythisch = st => skillWert(st, "schicksal");
const shinyChance = st => skillWert(st, "pfote");
const frischChance = st => skillWert(st, "frisch");
const FUTTER_BASIS = {mythisch: 100, legendaer: 40, episch: 15, selten: 8, ungewoehnlich: 4, gewoehnlich: 2, muell: 6};
const futterWert = (r, st) => (r === "muell" ? skillWert(st, "muellliebe") : FUTTER_BASIS[r]) * (1 + skillWert(st, "gourmet"));
const futterTag = st => skillWert(st, "magen");
const altarAnzahl = st => skillWert(st, "vierte");

// Pity: vor dem Aufdecken eines Packs aufrufen. Zählt mit und ersetzt notfalls die letzte Karte.
function pityAnwenden(st, zug) {
  const p = st.pity || {l: 0, m: 0}; p.l++; p.m++;
  let garantie = "";
  if (p.m >= pityMythisch(st) && !zug.some(k => k.r === "mythisch")) {
    const pool = g.karten.filter(k => k.r === "mythisch");
    if (pool.length) { zug[zug.length - 1] = pool[Math.floor(Math.random() * pool.length)]; garantie = "mythisch"; }
  } else if (p.l >= pityLegendaer(st) && !zug.some(k => k.r === "legendaer" || k.r === "mythisch")) {
    zug[zug.length - 1] = ziehen("legendaer"); garantie = "legendaer";
  }
  if (zug.some(k => k.r === "mythisch")) p.m = 0;
  if (zug.some(k => k.r === "legendaer" || k.r === "mythisch")) p.l = 0;
  st.pity = p;
  return garantie;
}
// Frischer Wind: doppelte Karten (nicht Mythisch) mit etwas Glück gegen neue derselben Seltenheit tauschen
function frischAnwenden(st, zug) {
  const c = frischChance(st); if (!c) return 0;
  let getauscht = 0;
  zug.forEach((k, i) => {
    const doppelt = st.karten[k.id] || zug.slice(0, i).some(z => z.id === k.id);
    if (!doppelt || k.r === "mythisch" || Math.random() >= c) return;
    const pool = g.karten.filter(x => x.r === k.r && !st.karten[x.id] && !zug.some(z => z.id === x.id));
    if (pool.length) { zug[i] = pool[Math.floor(Math.random() * pool.length)]; getauscht++; }
  });
  return getauscht;
}
function pityHTML(st) {
  const p = st.pity || {l: 0, m: 0}, L = pityLegendaer(st), M = pityMythisch(st);
  const balken = (n, max, farbe, name) => { const f = Math.min(1, n / max), bald = max - n <= 3;
    return `<div class="pity-zeile${bald ? " bald" : ""}" style="--c:${farbe}"><span>${name}-Garantie</span><div class="pity-balken"><i style="width:${(f * 100).toFixed(1)}%"></i></div><b>${n}/${max}</b></div>`; };
  return `<div class="pity" title="Spätestens nach so vielen Packs ohne diese Seltenheit gibt es eine garantiert">
    ${balken(p.l, L, R.legendaer.c, "Legendär")}${balken(p.m, M, R.mythisch.c, "Mythisch")}</div>`;
}

// Skilltree-Ansicht
function mythischeVorrat(st) {   // mythische Karten (ohne Shiny), die man opfern könnte
  return g.karten.filter(k => k.r === "mythisch" && normal(st, k.id) > 0).map(k => ({k, n: normal(st, k.id)})).sort((a, b) => b.n - a.n);
}
function mythischBezahlen(st, anzahl, letzteErlaubt) {
  const liste = [];
  for (const {k, n} of mythischeVorrat(st)) for (let i = 0; i < n - 1 && liste.length < anzahl; i++) liste.push(k.id);   // erst Doppelte
  if (liste.length < anzahl && letzteErlaubt) for (const {k} of mythischeVorrat(st)) if (liste.length < anzahl && !liste.includes(k.id)) liste.push(k.id);
  return liste.length >= anzahl ? liste : null;
}
function gSkillsZeigen(hinweisText) {
  const st = gStand(), vorrat = mythischeVorrat(st), mythGesamt = vorrat.reduce((a, x) => a + x.n, 0), mythDoppelt = vorrat.reduce((a, x) => a + x.n - 1, 0);
  const knotenHTML = (b, k) => {
    const stufe = skillStufe(st, k.id), voll = stufe >= k.max, kosten = voll ? null : k.kosten[stufe];
    const gesperrt = k.braucht && skillStufe(st, k.braucht[0]) < k.braucht[1];
    const zuWenigStaub = kosten && st.staub < kosten.s, zuWenigMyth = kosten?.m && mythGesamt < kosten.m, nurLetzte = kosten?.m && mythDoppelt < kosten.m && !zuWenigMyth;
    const jetzt = k.text(k.wert[stufe]), danach = voll ? "" : k.text(k.wert[stufe + 1]);
    return `<div class="sk-knoten${stufe ? " gelernt" : ""}${voll ? " voll" : ""}${gesperrt ? " gesperrt" : ""}" data-skill="${k.id}">
      <div class="sk-icon" aria-hidden="true">${k.i}</div>
      <div class="sk-info"><h4>${esc(k.n)}</h4>
        <div class="sk-pips" aria-label="Stufe ${stufe} von ${k.max}">${Array.from({length: k.max}, (_, i) => `<i class="${i < stufe ? "an" : ""}"></i>`).join("")}</div>
        <p class="sk-jetzt">${stufe ? esc(jetzt) : "Noch nicht gelernt"}</p>
        ${voll ? `<p class="sk-max">✓ Voll ausgebaut</p>` : `<p class="sk-naechst">Nächste Stufe: ${esc(danach)}</p>`}
        ${gesperrt ? `<p class="sk-braucht">🔒 Benötigt ${esc(SKILL[k.braucht[0]].n)} Stufe ${k.braucht[1]}</p>` : voll ? "" : `
          <div class="sk-kauf"><span class="sk-preis">${kosten.s} ✨${kosten.m ? ` + ${kosten.m} <span style="color:${R.mythisch.c}">Mythische</span>` : ""}</span>
            <button type="button" data-lernen="${k.id}"${zuWenigStaub || zuWenigMyth ? " disabled" : ""}>${stufe ? "Verbessern" : "Lernen"}</button></div>
          ${nurLetzte ? `<label class="sk-letzte"><input type="checkbox" data-letzte="${k.id}"> Auch letzte Exemplare mythischer Karten opfern</label>` : ""}
          ${zuWenigStaub ? `<p class="sk-fehlt">Dir fehlen ${kosten.s - st.staub} ✨</p>` : zuWenigMyth ? `<p class="sk-fehlt">Dir fehlen mythische Karten</p>` : ""}`}
      </div></div>`;
  };
  const gelernt = Object.keys(SKILL).reduce((a, id) => a + skillStufe(st, id), 0), gesamt = Object.values(SKILL).reduce((a, k) => a + k.max, 0);
  g.inhalt.innerHTML = `<div class="sk">
    <div class="sk-kopf"><h3>🌳 Skilltree</h3><p>Gib Sternenstaub und mythische Karten aus, um dauerhafte Boni freizuschalten. Mythische Karten werden dabei geopfert – zuerst Doppelte.</p>
      <div class="sk-vorrat"><span>✨ <b>${st.staub}</b> Sternenstaub</span><span style="--c:${R.mythisch.c}">◆ <b>${mythGesamt}</b> mythische Karten (${mythDoppelt} doppelt)</span><span>🌳 <b>${gelernt}/${gesamt}</b> Stufen</span></div>
      ${hinweisText ? `<div class="sk-meldung" role="status">${hinweisText}</div>` : ""}</div>
    <div class="sk-baeume">${SKILL_BAEUME.map(b => `<section class="sk-baum" style="--c:${b.c}"><h3><span>${b.i}</span> ${esc(b.n)}<small>${esc(b.text)}</small></h3>
      <div class="sk-pfad">${b.knoten.map(k => knotenHTML(b, k)).join("")}</div></section>`).join("")}</div></div>`;
  g.inhalt.querySelectorAll("[data-lernen]").forEach(btn => btn.addEventListener("click", () => {
    const id = btn.dataset.lernen, k = SKILL[id], s2 = gStand(), stufe = skillStufe(s2, id);
    if (stufe >= k.max || (k.braucht && skillStufe(s2, k.braucht[0]) < k.braucht[1])) return;
    const kosten = k.kosten[stufe]; if (s2.staub < kosten.s) return;
    let opfer = [];
    if (kosten.m) {
      opfer = mythischBezahlen(s2, kosten.m, !!g.inhalt.querySelector(`[data-letzte="${id}"]`)?.checked);
      if (!opfer) { gSkillsZeigen(`Dafür brauchst du ${kosten.m} mythische ${kosten.m === 1 ? "Karte" : "Karten"}. Wenn du dafür letzte Exemplare opfern willst, setz den Haken.`); return; }
    }
    s2.staub -= kosten.s;
    for (const kid of opfer) { s2.karten[kid]--; if (s2.karten[kid] <= 0) delete s2.karten[kid]; }
    s2.skills = {...(s2.skills || {}), [id]: stufe + 1}; gSpeichern(s2); gLeisteZeigen();
    meldung(`${k.n} ${stufe ? `auf Stufe ${stufe + 1}` : "gelernt"}!`, {icon: k.i, farbe: k.baum.c});
    gSkillsZeigen();
    const neu = g.inhalt.querySelector(`[data-skill="${id}"]`); neu?.classList.add("frisch"); neu?.scrollIntoView({block: "nearest", behavior: "smooth"});
  }));
}

// ---------- Müllhalde (Expeditionen mit Müll-Rares) ----------
const HALDE_DAUER = {4: {staub: 35, karte: .15, pack: [0, 0]}, 8: {staub: 75, karte: .3, pack: [.03, .08]}, 12: {staub: 120, karte: .5, pack: [.08, .2]}};
const HALDE_TEAM = [0, 1, 1.15, 1.3, 1.42];
const HALDE_SELTEN = {4: {muell: 40, gewoehnlich: 35, ungewoehnlich: 20, selten: 5}, 8: {muell: 30, gewoehnlich: 30, ungewoehnlich: 25, selten: 12, episch: 3},
  12: {muell: 25, gewoehnlich: 25, ungewoehnlich: 25, selten: 16, episch: 7, legendaer: 2}};
const HALDE_GESCHICHTEN = {
  staub: ["fand eine alte Pizzaschachtel – darin glitzerte Sternenstaub", "hat einen Waschbären bestochen", "grub unter einem kaputten Röhrenfernseher", "fischte Sternenstaub aus einer Dose Ravioli",
    "verkaufte einem Raben einen Kronkorken", "stöberte in einem Berg alter Zeitschriften", "fand eine Socke voller Glitzer", "räumte einen umgekippten Kühlschrank aus"],
  karte: ["zog eine Karte aus einem Stapel nasser Prospekte", "fand eine Karte unter einem Autoreifen", "rettete eine Karte vor einer Möwe", "entdeckte eine Karte in einer Cornflakes-Packung"],
  pack: ["stolperte über ein originalverpacktes Booster-Pack!", "fand ein Booster-Pack in einem alten Rucksack!"],
  leer: ["kam mit einem Bananenschalen-Hut zurück", "hat sich mit einer Ratte angefreundet", "riecht jetzt sehr streng"]
};
const haldeTeamMax = st => skillWert(st, "trupp");
const haldeUnterwegs = st => { const h = st.halde; return h ? h.team : []; };
function haldeBeute(st, dauer, team) {
  const d = HALDE_DAUER[dauer], mult = HALDE_TEAM[team.length] * (1 + skillWert(st, "nasen"));
  const staub = Math.round(d.staub * mult * (.85 + Math.random() * .3));
  const karten = [], chance = Math.min(.9, d.karte * skillWert(st, "schatz"));
  const ziehHalde = () => { const t = HALDE_SELTEN[dauer], sum = Object.values(t).reduce((a, x) => a + x, 0); let w = Math.random() * sum;
    for (const [r, p] of Object.entries(t)) if ((w -= p) < 0) { const pool = g.karten.filter(k => k.r === r && k.id !== "ORIG:katze"); if (pool.length) return pool[Math.floor(Math.random() * pool.length)].id; }
    return null; };
  if (Math.random() < chance) karten.push(ziehHalde());
  if (dauer === 12 && Math.random() < chance * .4) karten.push(ziehHalde());
  const pack = Math.random() < d.pack[skillStufe(st, "fund")] ? 1 : 0;
  const wer = () => g.nachId[team[Math.floor(Math.random() * team.length)]]?.titel || "Dein Trupp", w = l => l[Math.floor(Math.random() * l.length)];
  const log = [`${wer()} ${w(HALDE_GESCHICHTEN.staub)} (+${staub} ✨)`];
  karten.filter(Boolean).forEach(id => log.push(`${wer()} ${w(HALDE_GESCHICHTEN.karte)}: „${g.nachId[id]?.titel}“`));
  if (pack) log.push(`${wer()} ${w(HALDE_GESCHICHTEN.pack)}`);
  if (Math.random() < .5) log.push(`${wer()} ${w(HALDE_GESCHICHTEN.leer)}`);
  return {staub, karten: karten.filter(Boolean), pack, log};
}
// Beute gutschreiben (auch von der Startseite aus); gibt die Beute zurück oder null
function haldeAbholen() {
  const s2 = gStand(), b = s2.halde?.beute; if (!b || !haldeFertig(s2)) return null;
  s2.staub += b.staub; for (const id of b.karten) s2.karten[id] = (s2.karten[id] || 0) + 1;
  if (b.pack) s2.bonusPacks = (s2.bonusPacks || 0) + 1;
  s2.haldeLaeufe = (s2.haldeLaeufe || 0) + 1; delete s2.halde; gSpeichern(s2); haldePunktZeigen();
  if (typeof hauptGachaZeigenExtern === "function") hauptGachaZeigenExtern();
  return b;
}
const haldeFertig = st => st.halde && Date.now() >= st.halde.start + st.halde.dauer * 3600e3;
function haldePunktZeigen() { const p = document.getElementById("haldePunkt"); if (p) { const st = gStand(); p.hidden = !haldeFertig(st); } }
function gHaldeZeigen(hinweisText) {
  const st = gStand(), h = st.halde;
  clearInterval(g.haldeUhr);
  const kopf = `<div class="halde-szene" aria-hidden="true"><i class="hs-mond"></i><i class="hs-berg b1"></i><i class="hs-berg b2"></i><i class="hs-berg b3"></i>
    <span class="hs-zeug z1">🥫</span><span class="hs-zeug z2">🍕</span><span class="hs-zeug z3">📺</span><span class="hs-zeug z4">🧦</span><span class="hs-zeug z5">🍌</span><span class="hs-zeug z6">🦝</span></div>`;
  if (h) {
    const ende = h.start + h.dauer * 3600e3, fertig = Date.now() >= ende;
    g.inhalt.innerHTML = `<div class="halde">${kopf}<h3>🗑 Die Müllhalde</h3>
      <div class="halde-trupp${fertig ? " zurueck" : " sucht"}">${h.team.map((id, i) => g.nachId[id] ? `<div class="halde-sucher" style="--d:${i * .3}s">${karteHTML(g.nachId[id])}</div>` : "").join("")}</div>
      ${fertig ? `<p class="halde-text">Dein Trupp ist zurück und riecht verdächtig nach Abenteuer!</p><div class="g-knoepfe"><button type="button" id="haldeAbholen">🎒 Beute ansehen</button></div>`
        : `<p class="halde-text">Dein Trupp durchwühlt die Müllhalde (${h.dauer} Stunden).</p><div class="halde-fort"><i id="haldeBalken"></i></div><p class="halde-uhr" id="haldeUhr"></p>
          <p class="info-text">Die Müll-Rares im Trupp sind so lange unterwegs: Du kannst sie in der Zeit nicht verfüttern, opfern oder tauschen.</p>`}
      ${hinweisText || ""}</div>`;
    if (!fertig) {
      const tick = () => { const rest = Math.max(0, ende - Date.now()), b = document.getElementById("haldeBalken");
        if (!b) return clearInterval(g.haldeUhr);
        b.style.width = ((1 - rest / (h.dauer * 3600e3)) * 100).toFixed(2) + "%";
        const s = Math.ceil(rest / 1000); document.getElementById("haldeUhr").textContent = `Zurück in ${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
        if (rest <= 0) { clearInterval(g.haldeUhr); gHaldeZeigen(); haldePunktZeigen(); } };
      tick(); g.haldeUhr = setInterval(tick, 1000);
    } else document.getElementById("haldeAbholen").addEventListener("click", () => {
      const b = haldeAbholen(); if (!b) return;
      gLeisteZeigen(); meldung(`Beute: +${b.staub} ✨${b.karten.length ? ` · ${b.karten.length} ${b.karten.length === 1 ? "Karte" : "Karten"}` : ""}${b.pack ? " · +1 Booster-Pack" : ""}`, {icon: "🦝", farbe: "#d8c27a"});
      gHaldeZeigen(`<div class="halde-beute" role="status"><h4>🎒 Die Beute</h4><ul>${b.log.map(l => `<li>${esc(l)}</li>`).join("")}</ul>
        <div class="halde-funde"><span class="halde-staub">+${b.staub} ✨</span>${b.pack ? `<span class="halde-pack">+1 Booster-Pack 🎁</span>` : ""}</div>
        ${b.karten.length ? `<div class="halde-karten">${b.karten.map(id => g.nachId[id] ? karteHTML(g.nachId[id]) : "").join("")}</div>` : ""}</div>`);
    });
    return;
  }
  // Trupp zusammenstellen
  const max = haldeTeamMax(st);
  g.haldeWahl = (g.haldeWahl || []).filter(id => normal(st, id) > 0).slice(0, max);
  g.haldeDauer ||= 8;
  const muell = g.karten.filter(k => k.r === "muell" && normal(st, k.id) > 0).sort((a, b) => normal(st, b.id) - normal(st, a.id) || a.titel.localeCompare(b.titel));
  const n = g.haldeWahl.length, mult = HALDE_TEAM[n] * (1 + skillWert(st, "nasen"));
  const dauerKnopf = d => { const x = HALDE_DAUER[d], lo = Math.round(x.staub * (n ? mult : HALDE_TEAM[1]) * .85), hi = Math.round(x.staub * (n ? mult : HALDE_TEAM[1]) * 1.15);
    return `<button type="button" class="halde-dauer${g.haldeDauer === d ? " an" : ""}" data-dauer="${d}"><b>${d} Std.</b><small>${lo}–${hi} ✨</small><small>${fpct(Math.min(.9, x.karte * skillWert(st, "schatz")))} Karte</small>${x.pack[skillStufe(st, "fund")] ? `<small>${fpct(x.pack[skillStufe(st, "fund")])} Pack</small>` : ""}</button>`; };
  g.inhalt.innerHTML = `<div class="halde">${kopf}<h3>🗑 Die Müllhalde</h3>${hinweisText || ""}
    <p class="halde-text">Schick bis zu ${max} Müll-Rares los, um die Müllhalde zu durchwühlen. Sie kommen zurück – mit Sternenstaub, manchmal mit Karten oder sogar einem Booster-Pack. Je größer der Trupp und je länger die Suche, desto mehr Beute.</p>
    <div class="halde-wahl">${Array.from({length: max}, (_, i) => g.haldeWahl[i] ? `<button type="button" class="halde-platz voll" data-raus="${esc(g.haldeWahl[i])}" aria-label="${esc(g.nachId[g.haldeWahl[i]].titel)} aus dem Trupp nehmen"><span class="gk-klein">${karteHTML(g.nachId[g.haldeWahl[i]])}</span></button>` : `<span class="halde-platz"></span>`).join("")}</div>
    <div class="halde-dauern">${[4, 8, 12].map(dauerKnopf).join("")}</div>
    <div class="g-knoepfe"><button type="button" id="haldeLos"${n ? "" : " disabled"}>🦝 Expedition starten${n > 1 ? ` (Trupp ×${fzahl(HALDE_TEAM[n])})` : ""}</button></div>
    <h4 class="halde-unter">Deine Müll-Rares</h4>
    <div class="g-tausch-karten halde-liste">${muell.map(k => `<button type="button" data-id="${esc(k.id)}"${g.haldeWahl.includes(k.id) || n >= max ? " disabled" : ""} aria-label="${esc(k.titel)} in den Trupp"><span class="gk-klein">${karteHTML(k, {anzahl: normal(st, k.id)})}</span></button>`).join("")
      || '<p class="info">Du hast keine Müll-Rares. Die gibt es in Booster-Packs (10 % pro Karte).</p>'}</div></div>`;
  g.inhalt.querySelector(".halde-liste").addEventListener("click", e => { const b = e.target.closest("button[data-id]"); if (!b || b.disabled) return; g.haldeWahl.push(b.dataset.id); gHaldeZeigen(); });
  g.inhalt.querySelectorAll("[data-raus]").forEach(b => b.addEventListener("click", () => { g.haldeWahl = g.haldeWahl.filter(x => x !== b.dataset.raus); gHaldeZeigen(); }));
  g.inhalt.querySelectorAll("[data-dauer]").forEach(b => b.addEventListener("click", () => { g.haldeDauer = +b.dataset.dauer; gHaldeZeigen(); }));
  document.getElementById("haldeLos").addEventListener("click", () => {
    const s2 = gStand(); if (s2.halde) return gHaldeZeigen();
    const team = g.haldeWahl.filter(id => normal(s2, id) > 0 && g.nachId[id]?.r === "muell").slice(0, haldeTeamMax(s2));
    if (!team.length) return;
    // Die Beute wird schon beim Start ausgewürfelt (neu laden ändert nichts)
    s2.halde = {start: Date.now(), dauer: g.haldeDauer, team, beute: haldeBeute(s2, g.haldeDauer, team)};
    gSpeichern(s2); g.haldeWahl = []; gHaldeZeigen();
  });
}
