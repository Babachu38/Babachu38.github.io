// ===== Fähigkeiten-Wiki (Kartenduell & Schach) =====
// Wird erst beim Öffnen geladen (lader.js). Vorschauen werden erst gebaut, wenn sie ins Bild scrollen.
// Fähigkeiten sieht man immer – welche Karte sie hat, nur wenn man die Karte selbst besitzt.

const wk = {spiel: "duell", filter: "alle", suche: "", daten: {}, beobachter: null, spy: null};

// ---------- kleine Helfer ----------
const wkBesitzt = id => (gStand().karten[id] || 0) > 0;
const wkTag = (t, k) => `<span class="wk-tag wk-t-${k}">${t}</span>`;
const WK_ZEIT = {legen: "Beim Legen", runde: "Jede Runde", kampf: "Im Kampf", zerstoert: "Beim Zerstören", dauer: "Dauerhaft"};

// ======================= KARTENDUELL =======================
const WKD_NAME = {brand: "Brandangriff", heil: "Heilung", schwaechen: "Einschüchtern", alleSchwaechen: "Flächenschwächung", staerken: "Anfeuern", ziehen: "Nachziehen",
  stehlen: "Kraftraub", halbieren: "Halbieren", vernichten: "Vernichten", tauschen: "Powertausch", beleben: "Wiederbeleben", gluecksspiel: "Glücksspiel",
  wachsen: "Wachstum", regen: "Regeneration", gift: "Gift", steigern: "Steigerung", aura: "Aura", jaeger: "Jäger", riese: "Riesentöter", erstschlag: "Erstschlag",
  durchschlag: "Durchschlag", siegesrausch: "Siegesrausch", lebensraub: "Lebensraub", ueberflieger: "Überflieger", sturm: "Sturmangriff", standhaft: "Standhaft",
  zauberfest: "Zauberfest", bann: "Bann", rache: "Rache", mitreissen: "Mitreißen", vermaechtnis: "Vermächtnis", visite: "Visite", kapern: "Kapern", beben: "Beben",
  verstummen: "Verstummen", wandern: "Wandern", doppelschlag: "Doppelschlag", spiegeln: "Spiegeln", ausweichen: "Ausweichen", verstaerker: "Verstärker",
  hinrichten: "Hinrichten", abfangen: "Abfangen"};
const WKD_ICON = {brand: "🔥", heil: "💗", schwaechen: "😠", alleSchwaechen: "🌫", staerken: "📣", ziehen: "🂠", stehlen: "🫳", halbieren: "➗", vernichten: "💀",
  tauschen: "⇄", beleben: "↺", gluecksspiel: "🪙", wachsen: "🌱", regen: "💧", gift: "☠", steigern: "⏫", aura: "✨", jaeger: "🎯", riese: "🗿", erstschlag: "⚡",
  durchschlag: "💢", siegesrausch: "🩸", lebensraub: "🧛", ueberflieger: "🪽", sturm: "🌪", standhaft: "🧱", zauberfest: "🔰", bann: "🚫", rache: "💣", mitreissen: "🤝",
  vermaechtnis: "🕯", visite: "🩺", kapern: "🏴‍☠️", beben: "🌋", verstummen: "🔇", wandern: "🚶", doppelschlag: "✌", spiegeln: "🪞", ausweichen: "💨", verstaerker: "🔊",
  hinrichten: "🪓", abfangen: "🥅"};
const WKD_ZEIT = {};
for (const [z, l] of Object.entries({legen: "brand heil schwaechen alleSchwaechen staerken ziehen stehlen halbieren vernichten tauschen beleben gluecksspiel kapern beben verstummen hinrichten",
  runde: "wachsen regen gift steigern visite wandern", kampf: "jaeger riese erstschlag durchschlag siegesrausch lebensraub ueberflieger sturm doppelschlag spiegeln ausweichen standhaft",
  zerstoert: "rache vermaechtnis mitreissen", dauer: "aura zauberfest bann verstaerker abfangen"})) for (const k of l.split(" ")) WKD_ZEIT[k] = z;
const WKD_KAT = [
  {id: "grund", n: "Attribute & Typen", i: "🧭", t: "Gilt für jede Monsterkarte: Jede hat ein Attribut und einen Typ mit eingebauter Fähigkeit."},
  {id: "zauber", n: "Zauberkarten", i: "🪄", t: "Zauber legst du auf einen Zauberplatz. Sie wirken einmal in ihrem Kanal."},
  {id: "schaden", n: "Schaden an LP", i: "💥", t: "Bringen die Lebenspunkte des Gegners runter – auch ohne Kampf.", k: "brand gift sturm durchschlag ueberflieger rache"},
  {id: "heilung", n: "Heilung & LP", i: "💗", t: "Geben dir Lebenspunkte zurück oder heilen deine Monster.", k: "heil regen lebensraub visite"},
  {id: "schwaechen", n: "Schwächen & Stören", i: "📉", t: "Machen gegnerische Monster schwächer oder legen sie still.", k: "schwaechen alleSchwaechen stehlen halbieren beben verstummen"},
  {id: "staerken", n: "Stärken & Wachsen", i: "📈", t: "Machen deine Monster stärker – sofort, mit der Zeit oder als Belohnung.", k: "staerken wachsen steigern aura siegesrausch vermaechtnis verstaerker gluecksspiel"},
  {id: "kampf", n: "Kampftricks", i: "⚔", t: "Ändern, wie ein Kampf zwischen zwei Monstern abläuft.", k: "erstschlag doppelschlag jaeger riese mitreissen spiegeln"},
  {id: "schutz", n: "Schutz & Abwehr", i: "🛡", t: "Halten Schaden und gegnerische Zauber fern.", k: "standhaft zauberfest bann ausweichen abfangen"},
  {id: "karten", n: "Karten & Feld", i: "🃏", t: "Ziehen, klauen, zerstören oder verschieben Karten.", k: "ziehen beleben kapern tauschen vernichten hinrichten wandern"},
  {id: "kombi", n: "Kombinationen", i: "🔗", t: "Einzigartige Fähigkeiten legendärer und mythischer Karten – sie verbinden mehrere Effekte von oben. Tipp auf einen Teil, um ihn nachzuschlagen."}
];

function wkDuellDaten() {
  const prim = {}, kombi = [];
  for (const k of Object.keys(FX)) prim[k] = {karten: [], werte: new Set(), namen: new Set(), attr: new Set()};
  for (const k of g.karten) {
    if (!D_SELT.includes(k.r)) continue;
    const fx = dFxFuer(k, hash("duell:" + k.id)); if (!fx?.fx?.length) continue;
    for (const f of fx.fx) {
      const p = prim[f[0]] ??= {karten: [], werte: new Set(), namen: new Set(), attr: new Set()};
      if (!p.karten.includes(k.id)) p.karten.push(k.id);
      if (typeof f[1] === "number" && f[1] > 0) p.werte.add(f[1]);
      if (f[2]) p.attr.add(f[2]);
      if (fx.fx.length === 1) p.namen.add(fx.name);
    }
    if (fx.fx.length >= 2) kombi.push({key: "c:" + k.id, titel: fx.name, karten: [k.id], r: k.r, fx: fx.fx});
  }
  const eintraege = [];
  // Grundlagen
  eintraege.push({key: "attr", kat: "grund", titel: "Attribute", icon: "🔄", basis: true,
    text: `Jedes Monster hat ein Attribut. Jedes Attribut schlägt das nächste im Kreis und kämpft dagegen mit +${D_ATTR_BONUS} Power: ${D_ZYKLUS.map(a => D_ATTR[a].s + " " + D_ATTR[a].n).join(" → ")} → ${D_ATTR.feuer.s} Feuer.`, vs: {art: "attr"}});
  for (const [k, t] of Object.entries(D_TYPEN)) eintraege.push({key: "typ:" + k, kat: "grund", titel: `${t.n}: ${t.e}`, icon: WKD_TYP_ICON[k] || "◆", basis: true, text: t.t, tags: [wkTag("Typ", "typ")], vs: {art: "lane", id: "typ:" + k}});
  for (const [k, z] of Object.entries(D_ZAUBER)) eintraege.push({key: "z:" + k, kat: "zauber", titel: z.n, icon: z.s, basis: true, text: z.t, tags: [wkTag("Zauber", "zauber")], vs: {art: "lane", id: "z:" + k}});
  // Effekte
  for (const kat of WKD_KAT.filter(x => x.k)) for (const key of kat.k.split(" ")) eintraege.push(wkDuellPrim(key, kat.id, prim[key]));
  const bekannt = new Set(WKD_KAT.flatMap(x => (x.k || "").split(" ")));
  for (const key of Object.keys(prim)) if (!bekannt.has(key) && FX[key]) eintraege.push(wkDuellPrim(key, "karten", prim[key]));
  // Kombinationen
  kombi.sort((a, b) => R[a.r].i - R[b.r].i || a.titel.localeCompare(b.titel));
  for (const c of kombi) eintraege.push({key: c.key, kat: "kombi", titel: c.titel, icon: "🔗", karten: c.karten, r: c.r,
    text: dFxText({fx: c.fx}).join(" "), teile: c.fx.map(f => f[0]), tags: [wkTag(R[c.r].n, "r-" + c.r)], vs: {art: "zeitleiste", fx: c.fx}});
  return {eintraege, kat: WKD_KAT};
}
const WKD_TYP_ICON = {krieger: "🗡", magier: "🔮", maschine: "⚙", bestie: "🐺", fee: "🧚", zombie: "🧟", daemon: "😈", drache: "🐉", katze: "🐈", original: "★"};
function wkDuellPrim(key, kat, p) {
  p ??= {karten: [], werte: new Set(), namen: new Set(), attr: new Set()};
  const werte = [...p.werte].sort((a, b) => a - b), w = werte[0] ?? 300;
  let text = key === "jaeger" ? `+${w} Power im Kampf gegen Monster eines bestimmten Attributs (steht auf der Karte).` : FX[key](w, D_ZYKLUS[0]);
  const z = WKD_ZEIT[key];
  return {key: "fx:" + key, kat, titel: WKD_NAME[key] || key, icon: WKD_ICON[key] || "✦", text, karten: p.karten,
    werte: werte.length > 1 ? werte.map(x => key === "ausweichen" || key === "ueberflieger" ? x + " %" : x) : [], namen: [...p.namen],
    tags: z ? [wkTag(WK_ZEIT[z], z)] : [], vs: {art: "lane", id: "fx:" + key}};
}

// ---------- Vorschau: Mini-Spielfeld fürs Kartenduell ----------
// Felder: g/i = gegnerische/eigene Monster je Kanal: {a: Anzeige, mk: Marke, k: Farbe der Marke, x: Zusatzklasse, z: Zauber-Ecke}
// gl/il = Marke an den LP, h = Hand-Marken {i, g}, pf = Pfeile [x (0–2, auch 0.5), Zeichen, Zeile "m"|"i"|"g"], c = Beschriftung
const M = (a, mk, k, x, z) => ({a, mk, k, x, z});
const WKD_VS = {
  "fx:brand": {i: [0, M("⚔1500", "", "", "neu"), 0], g: [0, M("⚔1200"), 0], gl: ["−500", "rot"], c: "Beim Legen"},
  "fx:heil": {i: [0, M("⚔1500", "", "", "neu"), 0], il: ["+600", "gruen"], c: "Beim Legen"},
  "fx:schwaechen": {i: [0, M("⚔1500", "", "", "neu"), 0], g: [0, M("⚔1800", "−400", "rot"), 0], pf: [[1, "↑"]], c: "Beim Legen"},
  "fx:alleSchwaechen": {i: [0, M("⚔1500", "", "", "neu"), 0], g: [M("⚔1200", "−300", "rot"), M("⚔1800", "−300", "rot"), M("⚔900", "−300", "rot")], c: "Beim Legen"},
  "fx:staerken": {i: [M("⚔1200", "+300", "gruen"), M("⚔1500", "", "", "neu"), M("⚔1000", "+300", "gruen")], pf: [[.5, "←", "i"], [1.5, "→", "i"]], c: "Beim Legen"},
  "fx:ziehen": {i: [0, M("⚔1500", "", "", "neu"), 0], h: {i: ["+1 🂠", "gruen"]}, c: "Beim Legen"},
  "fx:stehlen": {i: [0, M("⚔1500", "+400", "gruen", "neu"), 0], g: [0, M("⚔1800", "−400", "rot"), 0], pf: [[1, "⇅"]], c: "Beim Legen"},
  "fx:halbieren": {i: [0, M("⚔1500", "", "", "neu"), 0], g: [0, M("⚔2400", "½", "rot"), 0], pf: [[1, "↑"]], c: "Beim Legen"},
  "fx:vernichten": {i: [0, M("Lv 7", "", "", "neu"), 0], g: [0, M("Lv 3", "💀", "rot", "weg"), 0], pf: [[1, "↑"]], c: "Level höher → weg"},
  "fx:tauschen": {i: [0, M("⚔800", "2500", "gruen", "neu"), 0], g: [0, M("⚔2500", "800", "rot"), 0], pf: [[1, "⇅"]], c: "Power tauschen"},
  "fx:beleben": {i: [0, M("⚔1500", "", "", "neu"), 0], h: {i: ["🪦→🂠", "gruen"]}, c: "Friedhof → Hand"},
  "fx:gluecksspiel": {i: [0, M("⚔1500", "🪙", "gelb", "neu"), 0], c: "+X oder −X/2"},
  "fx:wachsen": {i: [0, M("⚔1500", "+300", "gruen"), 0], c: "Jede Runde"},
  "fx:regen": {i: [0, M("⚔1500"), 0], il: ["+300", "gruen"], c: "Rundenende"},
  "fx:gift": {i: [0, M("⚔1500"), 0], gl: ["−300", "rot"], c: "Rundenende"},
  "fx:steigern": {i: [0, M("⚔1500", "×1,5", "gruen", "neu"), 0], c: "Ende der ersten Runde"},
  "fx:aura": {i: [M("⚔1200", "+300", "gruen"), M("⚔1500", "✨", "gelb"), M("⚔1000", "+300", "gruen")], g: [M("⚔1400"), 0, M("⚔1100")], pf: [[0, "↑"], [2, "↑"]], c: "Nachbarn im Kampf"},
  "fx:jaeger": {i: [0, M("⚔1500", "+600", "gruen"), 0], g: [0, M("🔥 ⚔1800"), 0], pf: [[1, "↑"]], c: "gegen ein Attribut"},
  "fx:riese": {i: [0, M("Lv 3", "+400", "gruen"), 0], g: [0, M("Lv 7"), 0], pf: [[1, "↑"]], c: "gegen höheres Level"},
  "fx:erstschlag": {i: [0, M("⚔1500", "1.", "gelb"), 0], g: [0, M("♥1200", "💥", "rot", "weg"), 0], pf: [[1, "↑"]], c: "schlägt zuerst"},
  "fx:durchschlag": {i: [0, M("⚔2000"), 0], g: [0, M("♥1200", "💥", "rot", "weg"), 0], gl: ["−800", "rot"], pf: [[1, "↑"]], c: "Rest geht auf LP"},
  "fx:siegesrausch": {i: [0, M("⚔1500", "+300", "gruen"), 0], g: [0, M("♥900", "💥", "rot", "weg"), 0], pf: [[1, "↑"]], c: "nach einem Sieg"},
  "fx:lebensraub": {i: [0, M("⚔1500"), 0], g: [0, M("♥2000", "−1500", "rot"), 0], il: ["+1500", "gruen"], pf: [[1, "↑"]], c: "Schaden = LP für dich"},
  "fx:ueberflieger": {i: [0, M("⚔1600"), 0], g: [0, M("⚔1800"), 0], gl: ["−800", "rot"], pf: [[1, "⤴"]], c: "trifft trotz Block"},
  "fx:sturm": {i: [0, M("⚔1500"), 0], g: [0, 0, 0], gl: ["−1800", "rot"], pf: [[1, "↑"]], c: "freier Kanal: +X"},
  "fx:standhaft": {i: [0, M("Lv 7", "½", "gruen"), 0], g: [0, M("Lv 3"), 0], pf: [[1, "↓"]], c: "halber Schaden"},
  "fx:zauberfest": {i: [0, M("⚔1500", "✗", "gruen"), 0], g: [0, {z: "🐾"}, 0], pf: [[1, "↓"]], c: "Zauber prallen ab"},
  "fx:bann": {i: [0, M("⚔1500", "", "", "neu"), 0], g: [0, {z: "🐾", x: "weg", mk: "🚫", k: "rot"}, 0], c: "Zauber aufgehoben"},
  "fx:rache": {i: [0, M("⚔1500", "💥", "rot", "weg"), 0], g: [0, M("⚔2200"), 0], gl: ["−700", "rot"], c: "wenn zerstört"},
  "fx:mitreissen": {i: [0, M("⚔1500", "💥", "rot", "weg"), 0], g: [0, M("⚔2200", "💥", "rot", "weg"), 0], pf: [[1, "⇅"]], c: "beide fallen"},
  "fx:vermaechtnis": {i: [M("⚔1200", "+300", "gruen"), M("⚔1500", "💥", "rot", "weg"), M("⚔1000", "+300", "gruen")], c: "wenn zerstört"},
  "fx:visite": {i: [M("♥900", "+♥", "gruen"), M("♥1200", "+♥", "gruen"), M("♥600", "+♥", "gruen")], c: "Rundenende"},
  "fx:kapern": {i: [0, M("⚔1500", "", "", "neu"), 0], h: {i: ["+1 🂠", "gruen"], g: ["−1 🂠", "rot"]}, c: "Handkarte klauen"},
  "fx:beben": {i: [0, M("Lv 8", "", "", "neu"), 0], g: [M("Lv 4", "−♥", "rot"), M("Lv 9"), M("Lv 5", "−♥", "rot")], c: "niedrigeres Level"},
  "fx:verstummen": {i: [0, M("⚔1500", "", "", "neu"), 0], g: [0, M("⚔2200", "🔇", "rot", "stumm"), 0], c: "kein Schaden diese Runde"},
  "fx:wandern": {i: [0, M("⚔1500", "", "", "wandert"), 0], pf: [[1.5, "→", "i"]], c: "Rundenende: weiter"},
  "fx:doppelschlag": {i: [0, M("⚔1500", "×2", "gelb"), 0], g: [0, M("♥2500", "−3000", "rot"), 0], pf: [[1, "⇈"]], c: "trifft zweimal"},
  "fx:spiegeln": {i: [0, M("⚔1500", "−1200", "rot"), 0], g: [0, M("⚔1200", "−1200", "rot"), 0], pf: [[1, "⇅"]], c: "Schaden zurück"},
  "fx:ausweichen": {i: [0, M("⚔1500", "💨", "gruen"), 0], g: [0, M("⚔2200"), 0], pf: [[1, "↓"]], c: "mit Chance: 0 Schaden"},
  "fx:verstaerker": {i: [0, M("⚔1500", "🔊", "gelb", "", "✨"), 0], c: "Zauber ×1,5"},
  "fx:hinrichten": {i: [0, M("⚔1500", "", "", "neu"), 0], g: [0, M("♥800", "🪓", "rot", "weg"), 0], pf: [[1, "↑"]], c: "wenig Leben → weg"},
  "fx:abfangen": {i: [0, M("⚔1500", "🥅", "gelb"), 0], g: [0, 0, M("⚔1800")], pf: [[1.5, "↘", "m"]], c: "fängt Nachbar-Angriff"},
  "typ:krieger": {i: [0, M("Lv 5", "+400", "gruen"), 0], g: [0, M("Lv 7"), 0], pf: [[1, "↑"]], c: "gegen höheres Level"},
  "typ:magier": {i: [0, M("⚔1500", "×1,5", "gelb", "", "✨"), 0], c: "Zauber im Kanal stärker"},
  "typ:maschine": {i: [0, M("⚔1500", "🛡", "gruen"), 0], g: [0, M("⚔2000"), 0], pf: [[1, "↓"]], c: "1. Treffer: 0 Schaden"},
  "typ:bestie": {i: [0, M("⚔1500", "+200", "gruen"), 0], c: "jede Runde, die sie überlebt"},
  "typ:fee": {i: [0, M("⚔1200"), 0], il: ["+300", "gruen"], c: "Rundenbeginn"},
  "typ:zombie": {i: [0, M("⚔1500", "50 %↺", "gelb", "weg"), 0], c: "zurück ins Deck"},
  "typ:daemon": {i: [0, M("⚔1500", "💥", "rot", "weg"), 0], gl: ["−500", "rot"], c: "wenn zerstört"},
  "typ:drache": {i: [0, M("⚔2200", "", "", "neu"), 0], g: [0, M("⚔1800", "−400", "rot"), 0], pf: [[1, "↑"]], c: "Beim Legen"},
  "typ:katze": {i: [0, M("⚔1500", "↺🂠", "gruen", "weg"), 0], c: "einmal zurück auf die Hand"},
  "typ:original": {i: [0, M("⚔1500", "−200…+600", "gelb", "neu"), 0], c: "Beim Legen: Zufall"},
  "z:stern": {i: [0, M("⚔1500", "+500", "gruen", "", "✨"), 0], c: "dauerhaft"},
  "z:kralle": {i: [0, M("⚔1500", "", "", "", "🐾"), 0], g: [0, M("⚔2000", "−600", "rot"), 0], pf: [[1, "↑"]], c: "dauerhaft"},
  "z:einspruch": {i: [0, M("⚔1500", "", "", "", "⚖"), 0], g: [0, {z: "🐾", x: "weg", mk: "🚫", k: "rot"}, 0], gl: ["sonst −300", "rot"], c: "Zauber aufheben"},
  "z:schnurr": {i: [0, M("♥900", "+800♥", "gruen", "", "💗"), 0], il: ["+800", "gruen"], c: "LP + Leben"},
  "z:licht": {i: [M("⚔1200", "+200", "gruen"), M("⚔1500", "+200", "gruen", "", "☀"), M("⚔1000", "+200", "gruen")], c: "alle deine Monster"},
  "z:schild": {i: [0, M("⚔1500", "🛡", "gruen", "", "🛡"), 0], g: [0, M("⚔2500"), 0], pf: [[1, "↓"]], c: "diese Runde: 0 Schaden"},
  "z:opfer": {i: [0, M("Lv 8", "🕯", "rot", "weg", "🕯"), 0], gl: ["−2000", "rot"], c: "Level × 250"},
  "z:ruf": {i: [0, {z: "↺"}, 0], h: {i: ["🪦→🂠", "gruen"]}, c: "Friedhof → Hand"}
};
function wkLane(v) {
  if (!v) return "";
  const slot = (s, wer, ch) => {
    if (!s) return `<i class="wv-p leer"></i>`;
    if (s.a == null && s.z) return `<i class="wv-p zb ${s.x || ""}"><em>${s.z}</em>${s.mk ? `<b class="wv-mk ${s.k || ""}">${s.mk}</b>` : ""}</i>`;
    return `<i class="wv-p m ${wer} ${s.x || ""}"><em>${s.a}</em>${s.z ? `<u>${s.z}</u>` : ""}${s.mk ? `<b class="wv-mk ${s.k || ""}">${s.mk}</b>` : ""}</i>`;
  };
  const lp = (m, wer) => `<div class="wv-lp ${wer}"><span>${wer === "g" ? "Gegner" : "Du"} · LP</span>${m ? `<b class="wv-mk ${m[1]}">${m[0]}</b>` : ""}${v.h?.[wer] ? `<s class="wv-hand ${v.h[wer][1]}">${v.h[wer][0]}</s>` : ""}</div>`;
  const pf = (v.pf || []).map(([x, z, y = "m"]) => `<i class="wv-pf y-${y}" style="left:${(x + .5) / 3 * 100}%">${z}</i>`).join("");
  return `<div class="wv">${lp(v.gl, "g")}<div class="wv-reihe">${[0, 1, 2].map(c => slot(v.g?.[c], "g", c)).join("")}</div>
    <div class="wv-reihe">${[0, 1, 2].map(c => slot(v.i?.[c], "i", c)).join("")}</div>${lp(v.il, "i")}${pf}${v.c ? `<small class="wv-c">${v.c}</small>` : ""}</div>`;
}
function wkAttrRing() {
  return `<div class="wv-ring">${D_ZYKLUS.map((a, i) => `<span style="--w:${i * 60}deg;color:${D_ATTR[a].c}" title="${D_ATTR[a].n}">${D_ATTR[a].s}</span>`).join("")}<i>→</i><small>+${D_ATTR_BONUS}</small></div>`;
}
function wkZeitleiste(fx) {
  const reihen = ["legen", "kampf", "runde", "zerstoert", "dauer"].map(z => [z, fx.filter(f => (WKD_ZEIT[f[0]] || "dauer") === z)]).filter(([, l]) => l.length);
  return `<div class="wv-zeit">${reihen.map(([z, l]) => `<div class="wv-z wk-t-${z}"><small>${WK_ZEIT[z]}</small>${l.map(f => `<span>${WKD_ICON[f[0]] || "✦"} ${esc(WKD_NAME[f[0]] || f[0])}</span>`).join("")}</div>`).join(`<i class="wv-z-pf">›</i>`)}</div>`;
}

// ======================= SCHACH =======================
const WKS_TITEL = {N: "Springer-Sprung", K: "Königsschritt", W: "1 Feld gerade", F: "1 Feld schräg", A: "Doppel-Schrägsprung", D: "Doppelsprung gerade", H: "Dreiersprung",
  C: "Kamel", Z: "Zebra", R: "Turm-Bahn", B: "Läufer-Bahn", Q: "Damen-Bahn", R2: "Kurze Bahn gerade", R3: "Mittlere Bahn gerade", B2: "Kurze Bahn schräg", B3: "Mittlere Bahn schräg",
  G: "Grashüpfer", NN: "Nachtreiter", WT: "Wendeltreppe", RJ: "Rakete", N2: "Doppel-Springer", vor2: "Doppelschritt", seit: "Seitenschritt", rueck: "Rückschritt",
  dv: "Schräg nach vorn", dr: "Schräg zurück"};
const WKS_FX = {schild: ["Schild", "🛡"], bfest: ["Bauernfest", "♟✗"], fest: ["Bollwerk", "🧱"], rk: ["Wiederkehr", "↺"], anfang: ["Schonfrist", "⏳"], neutral: ["Neutral", "⚪"],
  rache: ["Rache", "💥"], frost: ["Schockstarre", "❄"], fluch: ["Blutfluch", "🩸"], satt: ["Nimmersatt", "🍖"], entern: ["Entern", "🏴‍☠️"], walze: ["Bauchklatscher", "🌊"],
  kleben: ["Klammergriff", "🧲"], schutz: ["Beschützer", "🛡"], frieden: ["Frieden", "☮"], tausch: ["Platztausch", "⇄"], heim: ["Heimsprung", "🏠"], teleport: ["Teleport", "✴"],
  bekehren: ["Bekehren", "↻"], bombe: ["Explodieren", "💣"], notop: ["Notoperation", "✚"], lied: ["Singen", "♪"], kroenung: ["Krönung", "👑"], durch: ["Geisterhaft", "👻"],
  frueh: ["Frühreif", "⏫"], rufen: ["Beschwörung", "🪄"], zeitstopp: ["Zeitstopp", "⏸"], zeitreise: ["Zeitreise", "⏳"], rueckspul: ["Zurückspulen", "⏪"], mauer: ["Mauerbau", "🧱"],
  loch: ["Feld löschen", "🕳"], anbau: ["Brett erweitern", "➕"], spur: ["Feuerspur", "🔥"], wildcard: ["Wildcard", "🃏"], hover: ["Schweben", "🫧"], druck: ["Druckwelle", "💨"],
  seelentausch: ["Seelentausch", "👻"], medusa: ["Versteinern", "🗿"], schuss: ["Schütze", "🎯"], erbe: ["Erbe", "🕯"], aufstieg: ["Karriere", "⬆"]};
const WKS_ARTEN = {
  z: ["Zieht & schlägt", "🎯", "Die Figur darf so zusätzlich ziehen und dabei auch schlagen. Goldene Punkte in der Vorschau."],
  zz: ["Nur ziehen", "👣", "Die Figur darf so zusätzlich ziehen – aber nicht schlagen. Ringe ohne Füllung in der Vorschau."],
  zs: ["Nur schlagen", "⚔", "Die Figur darf so zusätzlich schlagen – aber nicht einfach so hinziehen. Rote Ringe in der Vorschau."],
  e: ["Einmal pro Partie", "✦", "Die Bewegung geht nur ein einziges Mal. Die Figur trägt solange ein ✦."],
  rausch: ["Rausch", "🔥", "Die Bewegung wird erst frei, nachdem die Figur zum ersten Mal geschlagen hat – dann aber für den Rest der Partie."]
};
const WKS_KAT = [
  {id: "arten", n: "Zugarten", i: "🎯", t: "Zusatz-Bewegungen gibt es in fünf Arten. Sie bestimmen, wie die Muster unten wirken."},
  {id: "kurz", n: "Kurze Schritte", i: "👣", t: "Kleine Bewegungen um die Figur herum.", k: "m:W m:F m:K m:D m:A m:H m:vor2 m:seit m:rueck m:dv m:dr"},
  {id: "spr", n: "Sprünge", i: "🐴", t: "Springen über andere Figuren hinweg.", k: "m:N m:C m:Z m:N2 m:NN m:G"},
  {id: "bahn", n: "Weite Bahnen", i: "🛤", t: "Gleiten über mehrere Felder, bis etwas im Weg steht.", k: "m:R2 m:R3 m:B2 m:B3 m:R m:B m:Q m:WT m:RJ"},
  {id: "zeit", n: "Zeit & Beschwörung", i: "⏳", t: "Ruft neue Figuren herbei oder spielt mit der Zeit.", k: "rufen zeitstopp zeitreise rueckspul"},
  {id: "brett", n: "Brett verändern", i: "🧱", t: "Bauen Mauern, löschen Felder oder vergrößern das Brett.", k: "mauer loch anbau spur"},
  {id: "fern", n: "Fernwirkung", i: "🎯", t: "Wirken auf gegnerische Figuren, ohne sie direkt zu schlagen.", k: "schuss medusa seelentausch druck"},
  {id: "verwandlung", n: "Verwandlung", i: "🃏", t: "Die Figur selbst verändert sich – oder gibt sich weiter.", k: "wildcard aufstieg erbe kroenung"},
  {id: "schutz", n: "Schutz", i: "🛡", t: "Machen die Figur schwerer zu schlagen.", k: "schild bfest fest rk anfang neutral"},
  {id: "rache", n: "Vergeltung", i: "⚡", t: "Bestrafen die Figur, die sie schlägt.", k: "rache frost fluch"},
  {id: "schlag", n: "Beim Schlagen", i: "🍖", t: "Lösen etwas aus, wenn die Figur selbst schlägt.", k: "satt entern walze"},
  {id: "aura", n: "Nachbarfelder", i: "🧲", t: "Wirken dauerhaft auf die 8 Felder rund um die Figur.", k: "kleben schutz frieden"},
  {id: "einmal", n: "Einmal-Fähigkeiten", i: "✨", t: "Haben einen eigenen Knopf und gehen einmal pro Partie.", k: "tausch heim teleport bekehren bombe notop lied"},
  {id: "sonst", n: "Bewegung & Umwandlung", i: "♟", t: "Kleine Sonderregeln.", k: "durch frueh hover"},
  {id: "kombi", n: "Kombinationen", i: "🔗", t: "Legendäre und mythische Karten verbinden mehrere Fähigkeiten. Tipp auf einen Teil, um ihn nachzuschlagen."}
];
const wksArt = f => f[0] === "e" ? "e" : f[0] === "rausch" ? "rausch" : f[2] === "z" ? "zz" : f[2] === "s" ? "zs" : "z";
const wksKey = f => ["z", "e", "rausch"].includes(f[0]) ? "m:" + f[1] : f[0];
function wkSchachDaten() {
  const prim = {}, kombi = [];
  const neu = () => ({karten: [], werte: new Set(), namen: new Set(), arten: new Set(), figs: {}});
  for (const k of g.karten) {
    if (!SCH_PUNKTE[k.r]) continue;
    const f = schFxFuer(k.id, k.r, hash("schach:" + k.id));
    for (const x of f.fx) {
      for (const key of [wksKey(x), ...(["z", "e", "rausch"].includes(x[0]) ? ["art:" + wksArt(x)] : [])]) {
        const p = prim[key] ??= neu();
        if (!p.karten.includes(k.id)) p.karten.push(k.id);
        if (typeof x[1] === "number") p.werte.add(x[1]);
        if (x[0] === "schuss") p.werte.add(SCH_MUSTER_TEXT[x[1]] || x[1]);
        if (x[0] === "rufen") p.werte.add(x[1] === "=" ? "eine Kopie" : SCH_FIG[x[1] || "P"].n);
        if (key.startsWith("m:")) p.arten.add(wksArt(x));
        p.figs[f.fig] = (p.figs[f.fig] || 0) + 1;
        if (f.fx.length === 1 && !key.startsWith("art:")) p.namen.add(f.name);
      }
    }
    if (f.fx.length >= 2) kombi.push({key: "c:" + k.id, titel: f.name, karten: [k.id], r: k.r, fig: f.fig, fx: f.fx});
  }
  const fig = (p, std) => Object.entries(p?.figs || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || std;
  const eintraege = [];
  for (const [a, [t, ic, text]] of Object.entries(WKS_ARTEN)) eintraege.push({key: "art:" + a, kat: "arten", titel: t, icon: ic, basis: true, text, karten: prim["art:" + a]?.karten || [], vs: {art: "brett", id: "art:" + a}});
  for (const kat of WKS_KAT.filter(x => x.k)) for (const key of kat.k.split(" ")) {
    const p = prim[key] || neu();
    if (key.startsWith("m:")) {
      const m = key.slice(2), bauer = ["vor2", "seit", "rueck", "dv", "dr"].includes(m);
      eintraege.push({key, kat: kat.id, titel: WKS_TITEL[m] || m, icon: "➜", karten: p.karten, namen: [...p.namen],
        text: `Bewegt sich ${SCH_MUSTER_TEXT[m] || m}.`, arten: [...p.arten], fig: fig(p, bauer ? "P" : "N"), vs: {art: "brett", id: key, fig: fig(p, bauer ? "P" : "N")}});
    } else {
      const w = [...p.werte].sort((a, b) => typeof a === "number" ? a - b : String(a).localeCompare(String(b)));
      const text = key === "schuss" ? "Schütze: schlägt gegnerische Figuren in ihrer Reichweite, ohne sich dabei zu bewegen. Geht so oft du willst (Knopf 🎯)."
        : key === "rufen" ? "Einmal pro Partie: beschwört eine neue eigene Figur auf ein freies Nachbarfeld (welche, steht auf der Karte)."
        : schFxText([key, w[0] ?? (key === "anfang" ? 8 : 1)]);
      const wtext = key === "schuss" ? "Reichweite" : key === "rufen" ? "Beschwört" : "";
      eintraege.push({key, kat: kat.id, titel: WKS_FX[key]?.[0] || key, icon: WKS_FX[key]?.[1] || "✦", karten: p.karten, namen: [...p.namen],
        text, werte: w.length > 1 || (wtext && w.length) ? w : [], werteTitel: wtext, fig: fig(p, "R"), vs: {art: "brett", id: key, fig: fig(p, "R")}});
    }
  }
  kombi.sort((a, b) => R[a.r].i - R[b.r].i || a.titel.localeCompare(b.titel));
  for (const c of kombi) eintraege.push({key: c.key, kat: "kombi", titel: c.titel, icon: SCH_FIG[c.fig].s + "\uFE0E", karten: c.karten, r: c.r, fig: c.fig,
    text: `${SCH_FIG[c.fig].n}: ` + c.fx.map(schFxText).join(" "), teile: [...new Set(c.fx.flatMap(x => ["z", "e", "rausch"].includes(x[0]) ? ["art:" + wksArt(x), wksKey(x)] : [wksKey(x)]))],
    tags: [wkTag(R[c.r].n, "r-" + c.r), wkTag(SCH_FIG[c.fig].n, "typ")], vs: {art: "brett", kombi: c.fx, fig: c.fig}});
  return {eintraege, kat: WKS_KAT};
}

// ---------- Vorschau: Mini-Schachbrett ----------
const WKS_GLYPH = t => SCH_FIG[t].s + "\uFE0E";
// Ziele eines Musters auf einem n×n-Brett von (cx, cy) aus; y wächst nach unten, Weiß zieht nach oben
function wksZiele(m, n, cx, cy, steine = new Set()) {
  const out = new Set(), rein = (x, y) => x >= 0 && y >= 0 && x < n && y < n;
  const frei = (x, y) => !steine.has(x + "," + y);
  const BAUER = {vor: [[0, -1]], vor2: [[0, -2]], seit: [[1, 0], [-1, 0]], rueck: [[0, 1]], dv: [[1, -1], [-1, -1]], dr: [[1, 1], [-1, 1]]};
  if (BAUER[m]) BAUER[m].forEach(([dx, dy]) => rein(cx + dx, cy + dy) && out.add(cx + dx + "," + (cy + dy)));
  else if (m === "N2") SCH_N2.forEach(([dx, dy]) => rein(cx + dx, cy - dy) && out.add(cx + dx + "," + (cy - dy)));
  else if (SCH_LEAP[m]) SCH_LEAP[m].forEach(([dx, dy]) => rein(cx + dx, cy - dy) && out.add(cx + dx + "," + (cy - dy)));
  else if (SCH_RITT[m]) {
    const [dirs, max] = SCH_RITT[m];
    for (const [dx, dy] of dirs) for (let i = 1; i <= max; i++) { const x = cx + dx * i, y = cy - dy * i; if (!rein(x, y)) break; out.add(x + "," + y); if (!frei(x, y)) break; }
  } else if (m === "RJ") {
    for (const [dx, dy] of SCH_ORTH) for (let i = 1; i < n; i++) { const x = cx + dx * i, y = cy - dy * i; if (!rein(x, y)) break; if (frei(x, y)) out.add(x + "," + y); }
  } else if (m === "G") {
    for (const [dx, dy] of SCH_ALLE) for (let i = 1; i < n; i++) { const x = cx + dx * i, y = cy - dy * i; if (!rein(x, y)) break; if (!frei(x, y)) { if (rein(x + dx, y - dy)) out.add(x + dx + "," + (y - dy)); break; } }
  } else if (m === "WT") {
    for (const [dx, dy] of SCH_ORTH) for (let i = 1; i < n; i++) {
      const x = cx + dx * i, y = cy - dy * i; if (!rein(x, y) || !frei(x, y)) break; out.add(x + "," + y);
      for (const [ex, ey] of SCH_ORTH) { if ((ex && dx) || (ey && dy)) continue; for (let j = 1; j < n; j++) { const a = x + ex * j, b = y - ey * j; if (!rein(a, b) || !frei(a, b)) break; out.add(a + "," + b); } }
    }
  }
  out.delete(cx + "," + cy);
  return out;
}
const WKS_BASIS = {P: [["vor", "b"], ["dv", "bs"]], N: [["N", "b"]], B: [["B", "b"]], R: [["R", "b"]], Q: [["Q", "b"]], K: [["K", "b"]]};
function wksBrett({n = 5, f = [], h = [], c = "", ic = ""}) {
  const feld = new Map(), mk = new Map();
  for (const [x, y, t, farbe, b, x2, u] of f) feld.set(x + "," + y, {t, farbe, b, x2, u});
  for (const [x, y, k] of h) mk.set(x + "," + y, (mk.get(x + "," + y) || "") + " " + k);
  let html = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const p = feld.get(x + "," + y), k = mk.get(x + "," + y) || "";
    html += `<i class="${(x + y) % 2 ? "d" : ""}${k}">${p?.u ? `<em class="${p.u[1] ? "s" : "w"}">${WKS_GLYPH(p.u[0])}</em>` : ""}${p ? `<b class="${p.farbe ? "s" : "w"}${p.x2 ? " " + p.x2 : ""}">${WKS_GLYPH(p.t)}</b>${p.b ? `<sup>${p.b}</sup>` : ""}` : ""}</i>`;
  }
  return `<div class="wb-box"><div class="wb" style="--n:${n}">${html}</div>${ic ? `<div class="wb-ic">${ic}</div>` : ""}${c ? `<small class="wv-c">${c}</small>` : ""}</div>`;
}
// Bewegungsmuster: graue Punkte = normale Züge, farbige = zusätzliche
function wksMusterBrett(m, fig, art = "z", extraIc = "") {
  const n = m === "NN" ? 9 : ["vor2", "seit", "rueck", "dv", "dr"].includes(m) ? 5 : 7, c = (n - 1) / 2, cy = ["vor2", "seit", "rueck", "dv", "dr"].includes(m) ? 3 : c;
  const steine = new Set(), f = [[c, cy, fig, 0, art === "e" ? "✦" : art === "rausch" ? "🔥" : ""]];
  if (m === "G") [[c, cy - 2], [c + 2, cy + 2], [c - 1, cy]].forEach(([x, y]) => { steine.add(x + "," + y); f.push([x, y, "P", 0, "", "huerde"]); });
  if (m === "RJ") [[c, cy - 1], [c + 2, cy]].forEach(([x, y]) => { steine.add(x + "," + y); f.push([x, y, "P", 1, "", "huerde"]); });
  const h = [];
  for (const [bm, k] of WKS_BASIS[fig] || []) for (const s of wksZiele(bm, n, c, cy)) { const [x, y] = s.split(",").map(Number); h.push([x, y, k]); }
  const kl = {z: "z", zz: "zz", zs: "zs", e: "z", rausch: "zr"}[art];
  for (const s of wksZiele(m, n, c, cy, steine)) { const [x, y] = s.split(",").map(Number); h.push([x, y, kl]); }
  return wksBrett({n, f, h, ic: extraIc});
}
const WKS_SZENE = {
  schild: {f: [[2, 2, "R", 0, "🛡"], [0, 0, "B", 1, "✗"]], h: [[2, 2, "ring"], [1, 1, "pfad"]], c: "Angriff prallt ab"},
  bfest: {f: [[2, 2, "N", 0, "♟✗"], [1, 1, "P", 1, "✗"], [3, 1, "P", 1, "✗"]], h: [[2, 2, "ring"]], c: "Bauern können nicht schlagen"},
  fest: {f: [[2, 2, "R", 0, "🧱"], [1, 0, "N", 1, "✗"], [2, 0, "Q", 1, "✓"]], h: [[2, 2, "ring"]], c: "nur gleich stark oder stärker"},
  rk: {f: [[2, 1, "N", 0, "✗", "geist"], [1, 4, "N", 0, "↺"], [2, 0, "B", 1]], h: [[1, 4, "gruen"], [2, 1, "ring"]], c: "zurück aufs Startfeld"},
  anfang: {f: [[2, 2, "P", 0, "⏳"], [1, 1, "P", 1, "✗"]], h: [[2, 2, "ring"]], c: "die ersten Züge unschlagbar"},
  neutral: {f: [[2, 2, "P", 0, "⚪", "geist"], [1, 1, "B", 1], [3, 3, "N", 1]], h: [[1, 1, "gruen"], [3, 3, "gruen"]], c: "schlägt nie, wird nie geschlagen"},
  rache: {f: [[2, 2, "B", 0, "💥"], [0, 0, "Q", 1, "💥", "geist"]], h: [[2, 2, "rot"], [0, 0, "rot"], [1, 1, "pfad"]], c: "Angreifer fliegt mit"},
  frost: {f: [[2, 2, "R", 0, "", "geist"], [2, 0, "Q", 1, "❄"]], h: [[2, 0, "eis"], [2, 1, "pfad"]], c: "Angreifer 2 Züge eingefroren"},
  fluch: {f: [[2, 2, "B", 0, "🩸", "geist"], [4, 4, "N", 1, "✦✗"]], h: [[4, 4, "rot"]], c: "Angreifer verliert alle Fähigkeiten"},
  satt: {f: [[2, 1, "R", 0, "🛡+1"], [2, 3, "R", 0, "", "geist"]], h: [[2, 2, "pfad"], [2, 1, "gruen"]], c: "jedes Schlagen: +1 Schild"},
  entern: {f: [[2, 1, "R", 0, "+✦"], [2, 3, "R", 0, "", "geist"]], h: [[2, 2, "pfad"], [2, 1, "gruen"]], c: "übernimmt die Fähigkeiten"},
  walze: {f: [[2, 2, "Q", 0, "🌊"], [1, 2, "P", 1, "←"], [3, 2, "P", 1, "→"]], h: [[0, 2, "rot"], [4, 2, "rot"]], c: "Bauern daneben fliegen weg"},
  kleben: {f: [[2, 2, "B", 0, "🧲"], [1, 1, "N", 1, "🔒"], [3, 2, "R", 1, "🔒"], [3, 3, "K", 1, ""]], h: [[1, 1, "sperre"], [2, 1, "sperre"], [3, 1, "sperre"], [1, 2, "sperre"], [3, 2, "sperre"], [1, 3, "sperre"], [2, 3, "sperre"], [3, 3, "sperre"]], c: "Nachbarn können nicht ziehen"},
  schutz: {f: [[2, 2, "R", 0, "🛡"], [1, 2, "N", 0, "♟✗"], [3, 3, "B", 0, "♟✗"], [2, 4, "P", 1]], h: [[1, 1, "gruen"], [2, 1, "gruen"], [3, 1, "gruen"], [1, 2, "gruen"], [3, 2, "gruen"], [1, 3, "gruen"], [2, 3, "gruen"], [3, 3, "gruen"]], c: "Nachbarn sicher vor Bauern"},
  frieden: {f: [[2, 2, "P", 0, "☮"], [1, 1, "N", 1, "⚔✗"], [3, 2, "B", 1, "⚔✗"]], h: [[1, 1, "gruen"], [2, 1, "gruen"], [3, 1, "gruen"], [1, 2, "gruen"], [3, 2, "gruen"], [1, 3, "gruen"], [2, 3, "gruen"], [3, 3, "gruen"]], c: "Nachbarn können nichts schlagen"},
  tausch: {f: [[2, 4, "K", 0, "⇄"], [1, 1, "N", 0, "⇄"]], h: [[2, 4, "z"], [1, 1, "z"]], c: "Plätze tauschen"},
  heim: {f: [[2, 0, "N", 0, "🏠"], [0, 4, "R", 0], [4, 4, "R", 0]], h: [[1, 4, "z"], [2, 4, "z"], [3, 4, "z"]], c: "zurück auf die Grundreihe"},
  teleport: {f: [[2, 2, "K", 0, "✴"], [1, 0, "P", 1], [3, 3, "N", 1], [0, 3, "P", 0]], h: [[0, 0, "z"], [2, 0, "z"], [3, 0, "z"], [4, 0, "z"], [0, 1, "z"], [1, 1, "z"], [2, 1, "z"], [3, 1, "z"], [4, 1, "z"], [0, 2, "z"], [1, 2, "z"], [3, 2, "z"], [4, 2, "z"], [1, 3, "z"], [2, 3, "z"], [4, 3, "z"], [0, 4, "z"], [1, 4, "z"], [2, 4, "z"], [3, 4, "z"], [4, 4, "z"]], c: "auf jedes freie Feld"},
  bekehren: {f: [[2, 2, "B", 0, "↻"], [3, 1, "N", 1, "→♘"]], h: [[3, 1, "gruen"]], c: "Gegner spielt für dich"},
  bombe: {f: [[2, 2, "P", 0, "💣"], [1, 1, "N", 1, "✗"], [3, 2, "B", 1, "✗"], [2, 3, "K", 1, "✓"]], h: [[1, 1, "rot"], [2, 1, "rot"], [3, 1, "rot"], [1, 2, "rot"], [2, 2, "rot"], [3, 2, "rot"], [1, 3, "rot"], [2, 3, "rot"], [3, 3, "rot"]], c: "Nachbarn fliegen mit"},
  notop: {f: [[2, 2, "B", 0, "✚"], [1, 2, "N", 0, "🛡"], [2, 3, "P", 0, "🛡"], [3, 1, "R", 0, "🛡"]], h: [[1, 2, "gruen"], [2, 3, "gruen"], [3, 1, "gruen"]], c: "Nachbarn bekommen Schilde"},
  lied: {f: [[2, 2, "B", 0, "♪"], [0, 0, "R", 1, "❄"], [4, 1, "N", 1, "❄"], [1, 4, "P", 1, "❄"]], h: [[0, 0, "eis"], [4, 1, "eis"], [1, 4, "eis"], [2, 2, "rund"]], c: "alles im Umkreis 2 erstarrt"},
  kroenung: {f: [[2, 1, "P", 0, "→♕"]], h: [[0, 0, "halb"], [1, 0, "halb"], [2, 0, "halb"], [3, 0, "halb"], [4, 0, "halb"], [0, 1, "halb"], [1, 1, "halb"], [3, 1, "halb"], [4, 1, "halb"], [2, 1, "gruen"]], c: "in der gegnerischen Hälfte"},
  durch: {f: [[2, 4, "R", 0, "👻"], [2, 3, "P", 0]], h: [[2, 2, "z"], [2, 1, "z"], [2, 0, "z"]], c: "gleitet durch eigene Figuren"},
  frueh: {f: [[2, 1, "P", 0, "⏫"]], h: [[0, 1, "halb"], [1, 1, "gruen"], [3, 1, "halb"], [4, 1, "halb"], [2, 0, "z"]], c: "eine Reihe früher umwandeln"},
  rufen: {f: [[2, 2, "B", 0, "🪄"], [3, 1, "N", 0, "✨"]], h: [[3, 1, "gruen"], [1, 1, "z"], [2, 1, "z"], [1, 2, "z"], [3, 2, "z"], [1, 3, "z"], [2, 3, "z"], [3, 3, "z"]], c: "neue Figur aufs Nachbarfeld"},
  zeitstopp: {f: [[2, 4, "R", 0, "⏸", "geist"], [2, 2, "R", 0, "1", "geist"], [4, 2, "R", 0, "2"], [0, 0, "K", 1]], h: [[2, 3, "pfad"], [3, 2, "pfad"]], c: "danach zwei Züge am Stück"},
  zeitreise: {f: [[2, 2, "N", 0, "⏳2", "geist"], [3, 0, "B", 1, "✗"]], h: [[2, 2, "eis"], [3, 1, "pfad"]], c: "kommt in 2 Runden zurück"},
  rueckspul: {f: [[3, 1, "N", 0, "⏪"], [1, 2, "N", 0, "", "geist"]], h: [[1, 2, "z"], [2, 2, "pfad"]], c: "zurück aufs vorige Feld"},
  mauer: {f: [[2, 4, "R", 0, "🧱"], [2, 0, "R", 1, "✗"], [4, 0, "N", 1, "↷"]], h: [[1, 2, "wo"], [2, 2, "wo"], [3, 2, "wo"], [1, 1, "wu"], [2, 1, "wu pfad"], [3, 1, "wu"], [3, 2, "z"]], c: "Mauer zwischen den Feldern"},
  loch: {f: [[1, 3, "B", 0, "🕳"], [4, 0, "R", 1]], h: [[3, 1, "lochf"], [2, 2, "z"]], c: "Feld für immer weg"},
  anbau: {f: [[1, 4, "R", 0, "➕"]], h: [[2, 0, "lochf"], [3, 0, "lochf"], [4, 0, "lochf"], [2, 1, "lochf"], [3, 1, "lochf"], [4, 1, "lochf"], [2, 2, "neu"], [3, 2, "neu"], [4, 2, "neu"], [2, 3, "neu"], [3, 3, "neu"], [4, 3, "neu"], [2, 4, "neu z"], [3, 4, "neu z"], [4, 4, "neu z"]], c: "3 × 3 Felder neben der Figur"},
  spur: {f: [[3, 2, "R", 0, "🔥"]], h: [[1, 2, "feuerf"], [2, 2, "pfad"]], c: "verlassenes Feld brennt"},
  wildcard: {f: [[0, 2, "P", 0, "", "geist"], [1, 2, "N", 0, "", "geist"], [2, 2, "B", 0, "🃏"], [3, 2, "R", 0, "", "geist"], [4, 2, "Q", 0, "2%", "geist"]], c: "jede Runde eine andere Figur"},
  hover: {f: [[2, 2, "P", 0, "🫧", "", ["N", 1]], [2, 0, "R", 1]], h: [[2, 2, "ring"], [2, 1, "pfad"]], c: "schlägt man sie, fallen beide"},
  druck: {f: [[2, 2, "Q", 0, "💨"], [2, 1, "N", 1, "↑"], [3, 2, "P", 1, "→"], [1, 3, "B", 1, "↙"]], h: [[2, 0, "halb"], [4, 2, "halb"], [0, 4, "halb"]], c: "Nachbarn fliegen weg"},
  seelentausch: {f: [[1, 3, "B", 0, "👻"], [3, 1, "R", 1, "👻"]], h: [[1, 3, "gruen"], [3, 1, "gruen"]], c: "Platz mit Gegner tauschen"},
  medusa: {f: [[1, 3, "B", 0, "🗿"], [3, 1, "R", 1, "🗿3", "stein"]], h: [[3, 1, "steinf"]], c: "3 Runden versteinert"},
  schuss: {f: [[2, 3, "N", 0, "🎯"], [2, 1, "B", 1, "✗"]], h: [[2, 2, "pfad"], [2, 1, "rot"]], c: "trifft, ohne zu ziehen"},
  erbe: {f: [[2, 2, "R", 0, "🕯", "geist"], [1, 2, "P", 0, "→♜"], [2, 0, "Q", 1]], h: [[1, 2, "gruen"], [2, 1, "pfad"]], c: "ein Bauer erbt alles"},
  aufstieg: {f: [[2, 2, "P", 0, "⬆♞"], [2, 3, "N", 1, "", "geist"]], h: [[2, 2, "gruen"]], c: "♟ → ♞ → ♝ → ♜ → ♛"}
};
function wksVorschau(vs) {
  if (vs.kombi) {
    const n = vs.kombi.some(x => x[1] === "NN") ? 9 : 7, c = (n - 1) / 2, h = [];
    for (const [bm, k] of WKS_BASIS[vs.fig] || []) for (const s of wksZiele(bm, n, c, c)) { const [x, y] = s.split(",").map(Number); h.push([x, y, k]); }
    const ic = [];
    for (const f of vs.kombi) {
      if (["z", "e", "rausch"].includes(f[0])) { const kl = {z: "z", zz: "zz", zs: "zs", e: "z", rausch: "zr"}[wksArt(f)]; for (const s of wksZiele(f[1], n, c, c)) { const [x, y] = s.split(",").map(Number); h.push([x, y, kl]); } }
      else ic.push(`<span title="${esc(WKS_FX[f[0]]?.[0] || f[0])}">${WKS_FX[f[0]]?.[1] || "✦"}${f[0] === "schild" && f[1] > 1 ? "×" + f[1] : ""}${f[0] === "rufen" ? (f[1] === "=" ? "=" : WKS_GLYPH(f[1] || "P")) : ""}</span>`);
    }
    const badge = vs.kombi.some(f => f[0] === "e") ? "✦" : vs.kombi.some(f => f[0] === "rausch") ? "🔥" : "";
    return wksBrett({n, f: [[c, c, vs.fig, 0, badge]], h, ic: ic.join("")});
  }
  if (vs.id.startsWith("art:")) return wksMusterBrett("F", "R", vs.id.slice(4));
  if (vs.id.startsWith("m:")) return wksMusterBrett(vs.id.slice(2), vs.fig || "N");
  const s = WKS_SZENE[vs.id];
  return s ? wksBrett({n: 5, ...s}) : "";
}

// ======================= Fenster & Darstellung =======================
function wkFensterBauen() {
  if (document.getElementById("wikiFenster")) return;
  const el = document.createElement("div");
  el.className = "spiel wk"; el.id = "wikiFenster"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "wkTitel");
  el.innerHTML = `<div class="wk-oben">
      <div class="wk-kopf"><h2 id="wkTitel">📖 Fähigkeiten-Wiki</h2>
        <div class="wk-tabs" role="tablist"><button type="button" role="tab" data-wk-spiel="duell">⚔ Kartenduell</button><button type="button" role="tab" data-wk-spiel="schach">♞ Schach</button></div>
        <button class="zu" data-wk-zu aria-label="Schließen">×</button></div>
      <div class="wk-leiste"><input type="search" id="wkSuche" placeholder="🔍 Fähigkeit suchen …" autocomplete="off" aria-label="Fähigkeit suchen">
        <div class="wk-filter" role="group" aria-label="Filter"><button type="button" data-wk-filter="alle">Alle</button><button type="button" data-wk-filter="ja">🔓 Entdeckt</button><button type="button" data-wk-filter="nein">🔒 Noch offen</button></div>
        <div class="wk-fortschritt" id="wkFortschritt"></div></div></div>
    <div class="wk-body"><nav class="wk-nav" id="wkNav" aria-label="Kategorien"></nav><main class="wk-inhalt" id="wkInhalt"></main></div>`;
  document.body.appendChild(el);
  el.querySelector("[data-wk-zu]").addEventListener("click", wkSchliessen);
  el.querySelectorAll("[data-wk-spiel]").forEach(b => b.addEventListener("click", () => wkZeigen(b.dataset.wkSpiel)));
  el.querySelectorAll("[data-wk-filter]").forEach(b => b.addEventListener("click", () => { wk.filter = b.dataset.wkFilter; wkFiltern(); }));
  let t; document.getElementById("wkSuche").addEventListener("input", e => { clearTimeout(t); t = setTimeout(() => { wk.suche = e.target.value; wkFiltern(); }, 120); });
  el.addEventListener("click", e => {
    const z = e.target.closest("[data-wk-ziel]"); if (z) { e.preventDefault(); wkSpringen(z.dataset.wkZiel); return; }
    const n = e.target.closest("[data-wk-kat]"); if (n) document.getElementById("wkk-" + n.dataset.wkKat)?.scrollIntoView({behavior: "smooth", block: "start"});
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && el.classList.contains("offen")) { e.stopImmediatePropagation(); wkSchliessen(); } }, true);
}
async function wikiOeffnen(spiel = "duell", ziel, karte) {
  wkFensterBauen();
  const el = document.getElementById("wikiFenster");
  el.classList.add("offen"); document.body.style.overflow = "hidden";
  try { menuZu(); } catch {}
  await wkZeigen(spiel === "schach" ? "schach" : "duell");
  if (!ziel && karte) ziel = wkZielFuer(wk.spiel, karte);
  if (ziel) setTimeout(() => wkSpringen(ziel), 60);
}
function wkSchliessen() {
  document.getElementById("wikiFenster")?.classList.remove("offen");
  if (![...document.querySelectorAll(".spiel.offen")].length) document.body.style.overflow = "";
}
async function wkZeigen(spiel) {
  wk.spiel = spiel;
  const el = document.getElementById("wikiFenster"), inhalt = document.getElementById("wkInhalt");
  el.querySelectorAll("[data-wk-spiel]").forEach(b => { const an = b.dataset.wkSpiel === spiel; b.classList.toggle("an", an); b.setAttribute("aria-selected", an); });
  inhalt.innerHTML = '<p class="wk-laedt">Lädt …</p>';
  await gLaden();
  if (spiel === "schach") { try { await skriptLaden("schach-regeln"); } catch { inhalt.innerHTML = '<p class="wk-laedt">Schach konnte nicht geladen werden.</p>'; return; } }
  wk.daten[spiel] = spiel === "duell" ? wkDuellDaten() : wkSchachDaten();   // jedes Mal neu: Besitz kann sich geändert haben
  wkRendern();
}
function wkEintragHTML(e, spiel) {
  const eigene = (e.karten || []).filter(wkBesitzt), fremd = (e.karten || []).length - eigene.length;
  const offen = e.basis || eigene.length > 0, nie = !e.basis && !(e.karten || []).length;
  const teile = e.teile ? `<div class="wk-teile">${e.teile.map(t => { const x = wk.daten[spiel].eintraege.find(y => y.key === (spiel === "duell" ? "fx:" + t : t)); return x ? `<a href="#" data-wk-ziel="${esc(x.key)}">${x.icon} ${esc(x.titel)}</a>` : ""; }).join("<i>+</i>")}</div>` : "";
  const arten = e.arten?.length ? `<div class="wk-werte">Kommt vor als: ${e.arten.map(a => `<a href="#" data-wk-ziel="art:${a}">${WKS_ARTEN[a][1]} ${WKS_ARTEN[a][0]}</a>`).join(" · ")}</div>` : "";
  const werte = e.werte?.length ? `<div class="wk-werte">${e.werteTitel || "Werte"} je nach Karte: ${e.werte.map(esc).join(" · ")}</div>` : "";
  const namen = e.namen?.length ? `<div class="wk-werte">Heißt auf Karten z. B.: ${e.namen.slice(0, 6).map(esc).join(", ")}</div>` : "";
  const karten = e.basis && !(e.karten || []).length ? "" : nie ? `<div class="wk-k leer">Kommt noch auf keiner Karte vor.</div>`
    : `<div class="wk-k">${eigene.slice(0, 5).map(id => { const k = g.nachId[id]; return `<span class="wk-kk r-${k.r}" title="${esc(k.titel)}">${k.bild ? `<img src="${esc(k.bild)}" alt="" loading="lazy" decoding="async">` : "★"}</span>`; }).join("")}
      ${eigene.length > 5 ? `<span class="wk-mehr">+${eigene.length - 5}</span>` : ""}
      ${eigene.length ? `<small>${eigene.length === 1 ? esc(g.nachId[eigene[0]].titel) : `${eigene.length} deiner Karten`}</small>` : ""}
      ${fremd ? `<span class="wk-zu-k" title="Welche Karte das ist, siehst du erst, wenn du sie hast.">🔒 ${fremd} ${eigene.length ? "weitere " : ""}${fremd === 1 ? "Karte" : "Karten"}</span>` : ""}</div>`;
  const teilNamen = (e.teile || []).map(t => wk.daten[spiel].eintraege.find(y => y.key === (spiel === "duell" ? "fx:" + t : t))?.titel || "");
  const such = [e.titel, e.text, ...(e.namen || []), ...teilNamen, ...eigene.map(id => g.nachId[id].titel)].join(" ").toLowerCase();
  return `<article class="wk-e${offen ? "" : " zu"}${nie ? " nie" : ""}" id="wke-${esc(e.key)}" data-key="${esc(e.key)}" data-offen="${offen ? 1 : 0}" data-basis="${e.basis ? 1 : 0}" data-such="${esc(such)}">
    <div class="wk-vs" data-vs="${esc(e.key)}" aria-hidden="true"></div>
    <div class="wk-e-text"><h4><span class="wk-ic">${e.icon}</span><span class="wk-n">${esc(e.titel)}</span>${offen ? "" : '<span class="wk-schloss" title="Noch nicht entdeckt">🔒</span>'}</h4>
      ${e.tags?.length ? `<div class="wk-tags">${e.tags.join("")}</div>` : ""}
      <p>${esc(e.text)}</p>${teile}${arten}${werte}${namen}${karten}</div></article>`;
}
function wkRendern() {
  const spiel = wk.spiel, d = wk.daten[spiel], inhalt = document.getElementById("wkInhalt"), nav = document.getElementById("wkNav");
  const zaehlbar = d.eintraege.filter(e => !e.basis && (e.karten || []).length), entdeckt = zaehlbar.filter(e => e.karten.some(wkBesitzt)).length;
  document.getElementById("wkFortschritt").innerHTML = `<span><b>${entdeckt}</b> / ${zaehlbar.length} entdeckt</span><i><u style="width:${zaehlbar.length ? entdeckt / zaehlbar.length * 100 : 0}%"></u></i>`;
  const intro = spiel === "duell"
    ? `<div class="wk-intro"><b>So liest du das Wiki:</b> Jede Fähigkeit hat ein kleines Vorschaufeld – oben der Gegner, unten du. Fahr mit der Maus drüber oder tipp drauf, dann bewegt sich die Vorschau.
       <span>🔓 = du hast eine Karte damit · 🔒 = noch nicht entdeckt. Welche Karte eine Fähigkeit hat, siehst du erst, wenn du sie besitzt.</span>
       <div class="wk-legende">${Object.entries(WK_ZEIT).map(([k, t]) => wkTag(t, k)).join("")}</div></div>`
    : `<div class="wk-intro"><b>So liest du das Wiki:</b> Im Karten-Schach setzt du epische (1 Punkt), legendäre (2) und mythische (3) Karten auf deine Figuren – höchstens ${SCH_MAX_PUNKTE} Punkte. Die Figur zieht wie immer und bekommt die Fähigkeiten der Karte dazu.
       <span>🔓 = du hast eine Karte damit · 🔒 = noch nicht entdeckt. Welche Karte eine Fähigkeit hat, siehst du erst, wenn du sie besitzt.</span>
       <div class="wk-legende"><span class="wb-leg b">normaler Zug</span><span class="wb-leg z">zieht & schlägt</span><span class="wb-leg zz">nur ziehen</span><span class="wb-leg zs">nur schlagen</span><span class="wb-leg zr">nach 1. Schlagen</span></div></div>`;
  inhalt.innerHTML = intro + d.kat.map(k => {
    const liste = d.eintraege.filter(e => e.kat === k.id); if (!liste.length) return "";
    return `<section class="wk-kat" id="wkk-${k.id}" data-kat="${k.id}"><h3><span>${k.i}</span> ${esc(k.n)} <small>${liste.length}</small></h3><p class="wk-kat-t">${esc(k.t)}</p>
      <div class="wk-raster${k.id === "kombi" ? " kombi" : ""}">${liste.map(e => wkEintragHTML(e, spiel)).join("")}</div></section>`;
  }).join("");
  nav.innerHTML = d.kat.map(k => {
    const liste = d.eintraege.filter(e => e.kat === k.id); if (!liste.length) return "";
    const z = liste.filter(e => !e.basis && (e.karten || []).length), o = z.filter(e => e.karten.some(wkBesitzt)).length;
    return `<button type="button" data-wk-kat="${k.id}"><span>${k.i}</span><b>${esc(k.n)}</b><small>${z.length ? `${o}/${z.length}` : liste.length}</small></button>`;
  }).join("");
  // Vorschauen erst bauen, wenn sie in die Nähe kommen
  wk.beobachter?.disconnect();
  wk.beobachter = new IntersectionObserver(es => es.forEach(x => {
    if (!x.isIntersecting) return;
    const box = x.target; wk.beobachter.unobserve(box);
    const e = d.eintraege.find(y => y.key === box.dataset.vs); if (!e?.vs) return;
    box.innerHTML = spiel === "duell" ? (e.vs.art === "attr" ? wkAttrRing() : e.vs.art === "zeitleiste" ? wkZeitleiste(e.vs.fx) : wkLane(WKD_VS[e.vs.id])) : wksVorschau(e.vs);
  }), {root: document.getElementById("wikiFenster"), rootMargin: "400px 0px"});
  inhalt.querySelectorAll(".wk-vs").forEach(b => wk.beobachter.observe(b));
  // Navigation markiert die Kategorie, die gerade zu sehen ist
  wk.spy?.disconnect();
  wk.spy = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) nav.querySelectorAll("[data-wk-kat]").forEach(b => b.classList.toggle("an", b.dataset.wkKat === x.target.dataset.kat)); }),
    {root: document.getElementById("wikiFenster"), rootMargin: "-30% 0px -60% 0px"});
  inhalt.querySelectorAll(".wk-kat").forEach(s => wk.spy.observe(s));
  wkFiltern();
}
function wkFiltern() {
  const q = wk.suche.trim().toLowerCase();
  document.querySelectorAll("[data-wk-filter]").forEach(b => b.classList.toggle("an", b.dataset.wkFilter === wk.filter));
  const inhalt = document.getElementById("wkInhalt"); if (!inhalt) return;
  let treffer = 0;
  inhalt.querySelectorAll(".wk-kat").forEach(s => {
    let da = 0;
    s.querySelectorAll(".wk-e").forEach(e => {
      const ok = (!q || e.dataset.such.includes(q)) && (wk.filter === "alle" || (wk.filter === "ja" ? e.dataset.offen === "1" && e.dataset.basis === "0" : e.dataset.offen === "0"));
      e.hidden = !ok; da += ok;
    });
    s.hidden = !da; treffer += da;
    document.querySelector(`#wkNav [data-wk-kat="${s.dataset.kat}"]`)?.classList.toggle("leer", !da);
  });
  let n = inhalt.querySelector(".wk-nichts");
  if (!treffer) { if (!n) inhalt.insertAdjacentHTML("beforeend", '<p class="wk-nichts">Nichts gefunden.</p>'); } else n?.remove();
}
function wkSpringen(key) {
  let el = document.getElementById("wke-" + key);
  if (el?.hidden) { wk.suche = ""; wk.filter = "alle"; document.getElementById("wkSuche").value = ""; wkFiltern(); el = document.getElementById("wke-" + key); }
  if (!el) return;
  el.scrollIntoView({behavior: "smooth", block: "center"});
  el.classList.remove("blink"); void el.offsetWidth; el.classList.add("blink");
}
// Ziel für eine Karte (aus der Großansicht): eigene Kombination oder der einzelne Effekt
function wkZielFuer(spiel, id) {
  const k = g.nachId[id]; if (!k) return null;
  if (spiel === "duell") { const fx = dFxFuer(k, hash("duell:" + k.id)); return !fx ? null : fx.fx.length >= 2 ? "c:" + id : "fx:" + fx.fx[0][0]; }
  if (typeof schFxFuer !== "function" || !SCH_PUNKTE[k.r]) return null;
  const f = schFxFuer(k.id, k.r, hash("schach:" + k.id)); return f.fx.length >= 2 ? "c:" + id : wksKey(f.fx[0]);
}
