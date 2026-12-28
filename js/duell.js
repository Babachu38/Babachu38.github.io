// Babachu-Duell – Kartenspiel im Stil von Yu-Gi-Oh! BAM, mit den Gacha-Karten ab „Selten“
// Regeln: 3 Kanäle (je 1 Monster- + 1 Zauberplatz), Hand 3, beide legen gleichzeitig, dann „BAM!“.
// Alles löst sich von links nach rechts auf. Lebenspunkte = Summe der LP-Werte aller Monster im Deck.

// ===== Kartenwerte =====
const D_SELT = ["selten", "episch", "legendaer", "mythisch"];
const D_BASIS = {selten: {atk: 1000, lvl: 3, lp: 700, hp: 1200}, episch: {atk: 1500, lvl: 5, lp: 900, hp: 1700}, legendaer: {atk: 2000, lvl: 7, lp: 1100, hp: 2200}, mythisch: {atk: 2500, lvl: 9, lp: 1400, hp: 2700}};
const D_ATTR = {
  feuer: {n: "Feuer", s: "🔥", c: "#ff6a3d"}, wind: {n: "Wind", s: "🌪", c: "#6fe0a0"}, erde: {n: "Erde", s: "⛰", c: "#c8924e"},
  wasser: {n: "Wasser", s: "💧", c: "#45a8ff"}, licht: {n: "Licht", s: "☀️", c: "#ffe27a"}, finsternis: {n: "Finsternis", s: "🌑", c: "#a774ff"}
};
const D_ZYKLUS = ["feuer", "wind", "erde", "wasser", "licht", "finsternis"];   // jedes schlägt das nächste
const dSchlaegt = (a, b) => D_ZYKLUS[(D_ZYKLUS.indexOf(a) + 1) % 6] === b;
const dSchwach = a => D_ZYKLUS[(D_ZYKLUS.indexOf(a) + 5) % 6];
const D_ATTR_BONUS = 400;
const D_TYPEN = {
  krieger: {n: "Krieger", e: "Kampfgeist", t: "+400 Power, wenn er gegen ein Monster mit höherem Level kämpft."},
  magier: {n: "Magier", e: "Zauberkraft", t: "Deine Zauber in seinem Kanal wirken 1,5× so stark."},
  maschine: {n: "Maschine", e: "Panzerung", t: "Der erste Treffer macht ihr keinen Schaden."},
  bestie: {n: "Bestie", e: "Wachstum", t: "+200 Power am Ende jeder Runde, die sie überlebt."},
  fee: {n: "Fee", e: "Heilung", t: "Zu Beginn jeder Runde +300 LP für dich."},
  zombie: {n: "Zombie", e: "Wiederkehr", t: "Wird er zerstört, kommt er mit 50 % Chance geheilt zurück ins Deck."},
  daemon: {n: "Dämon", e: "Fluch", t: "Wird er zerstört, verliert der Gegner 500 LP."},
  drache: {n: "Drache", e: "Schock", t: "Beim Legen: gegnerisches Monster in diesem Kanal −400 Power."},
  katze: {n: "Katze", e: "Neun Leben", t: "Wird sie das erste Mal zerstört, springt sie geheilt zurück auf deine Hand."},
  original: {n: "Original", e: "Chaos", t: "Beim Legen: zufällig −200 bis +600 Power."}
};
const D_GENRE = {   // Genre -> [Attribut, Typ]
  "Action": ["feuer", "krieger"], "Shounen": ["feuer", "krieger"], "Sports": ["feuer", "krieger"], "Racing": ["feuer", "maschine"],
  "Drama": ["wasser", "fee"], "Slice of Life": ["wasser", "fee"], "Gourmet": ["wasser", "bestie"], "Boys Love": ["wasser", "fee"], "Casual": ["wasser", "bestie"],
  "Adventure": ["wind", "krieger"], "Comedy": ["wind", "bestie"], "Sci-Fi": ["wind", "maschine"], "Indie": ["wind", "bestie"],
  "Seinen": ["erde", "krieger"], "Strategy": ["erde", "maschine"], "Simulation": ["erde", "maschine"], "RPG": ["erde", "magier"], "Massively Multiplayer": ["erde", "drache"],
  "Fantasy": ["licht", "magier"], "Romance": ["licht", "fee"], "Award Winning": ["licht", "drache"], "Kids": ["licht", "fee"], "Shoujo": ["licht", "fee"], "Puzzle": ["licht", "magier"],
  "Horror": ["finsternis", "zombie"], "Suspense": ["finsternis", "daemon"], "Mystery": ["finsternis", "daemon"], "Supernatural": ["finsternis", "daemon"],
  "Ecchi": ["finsternis", "daemon"], "Avant Garde": ["finsternis", "magier"], "Gore": ["finsternis", "zombie"], "Violent": ["finsternis", "zombie"]
};
const D_ZAUBER = {
  stern: {n: "Sternenstaub", s: "✨", t: "Dein Monster in diesem Kanal bekommt dauerhaft +500 Power."},
  kralle: {n: "Katzenkralle", s: "🐾", t: "Das gegnerische Monster in diesem Kanal verliert dauerhaft 600 Power."},
  einspruch: {n: "Einspruch!", s: "⚖", t: "Hebt den gegnerischen Zauber in diesem Kanal auf. Liegt dort keiner, verliert der Gegner 300 LP."},
  schnurr: {n: "Heilschnurren", s: "💗", t: "Du bekommst 800 LP und dein Monster in diesem Kanal heilt 800 ♥."},
  licht: {n: "Kagutsuchis Licht", s: "☀", t: "Alle deine Monster bekommen dauerhaft +200 Power."},
  schild: {n: "Mitternachtsschild", s: "🛡", t: "Dein Monster in diesem Kanal nimmt diese Runde keinen Schaden."},
  opfer: {n: "Opferaltar", s: "🕯", t: "Opfere dein Monster in diesem Kanal: Der Gegner verliert Level × 250 LP."},
  ruf: {n: "Wiederkehr", s: "↺", t: "Ein zufälliges Monster aus deinem Friedhof kommt auf deine Hand."}
};
const D_DECK = 15, D_MIN_MONSTER = 10, D_MAX_ZAUBER = 5, D_MAX_KOPIEN = 3, D_MAX_ZAUBER_KOPIEN = 2, D_RUNDEN = 20, D_HAND = 3;
const r50 = x => Math.round(x / 50) * 50;


// ===== Besondere Effekte (Episch, Legendär, Mythisch) – Mechaniken nach Vorbild von Yu-Gi-Oh-Effekten =====
const D_ATTR_N = a => `${D_ATTR[a].s} ${D_ATTR[a].n}`;
const FX = {
  brand: n => `Beim Legen: Gegner verliert ${n} LP.`,
  heil: n => `Beim Legen: du bekommst ${n} LP.`,
  schwaechen: n => `Beim Legen: das gegnerische Monster in diesem Kanal verliert ${n} Power.`,
  alleSchwaechen: n => `Beim Legen: alle gegnerischen Monster verlieren ${n} Power.`,
  staerken: n => `Beim Legen: deine anderen Monster bekommen +${n} Power.`,
  ziehen: n => `Beim Legen: ziehe ${n} ${n > 1 ? "Karten" : "Karte"}.`,
  stehlen: n => `Beim Legen: stiehlt bis zu ${n} Power vom gegnerischen Monster in diesem Kanal.`,
  halbieren: () => "Beim Legen: halbiert die Power des gegnerischen Monsters in diesem Kanal.",
  vernichten: () => "Beim Legen: zerstört das gegnerische Monster in diesem Kanal, wenn dessen Level niedriger ist.",
  tauschen: () => "Beim Legen: tauscht seine Power mit dem gegnerischen Monster in diesem Kanal.",
  beleben: () => "Beim Legen: ein Monster aus deinem Friedhof kommt auf deine Hand.",
  gluecksspiel: n => `Beim Legen: Münzwurf – +${n} oder −${n / 2} Power.`,
  wachsen: n => `Zu Beginn jeder Runde: +${n} Power.`,
  regen: n => `Am Ende jeder Runde: du bekommst ${n} LP.`,
  gift: n => `Am Ende jeder Runde: Gegner verliert ${n} LP.`,
  steigern: () => "Am Ende der Runde, in der er gelegt wurde: +50 % Power.",
  aura: n => `Deine Monster in den Nachbarkanälen kämpfen mit +${n} Power.`,
  jaeger: (n, a) => `+${n} Power im Kampf gegen ${D_ATTR_N(a)}-Monster.`,
  riese: n => `+${n} Power im Kampf gegen Monster mit höherem Level.`,
  erstschlag: () => "Schlägt im Kampf zuerst – fällt der Gegner dabei, schlägt er nicht zurück.",
  durchschlag: () => "Überschüssiger Kampfschaden geht auf die LP des Gegners.",
  siegesrausch: n => `Zerstört er ein Monster im Kampf: +${n} Power.`,
  lebensraub: () => "Du bekommst so viele LP, wie er im Kampf Schaden macht.",
  ueberflieger: n => `Wird er geblockt, trifft er trotzdem mit ${n} % seiner Power direkt.`,
  sturm: n => `Direkte Angriffe machen +${n} Schaden.`,
  standhaft: () => "Nimmt von Monstern mit niedrigerem Level nur halben Schaden.",
  zauberfest: () => "Gegnerische Zauber wirken nicht auf ihn.",
  bann: () => "Hebt den gegnerischen Zauber in seinem Kanal auf.",
  rache: n => `Wird er zerstört: Gegner verliert ${n} LP.`,
  mitreissen: () => "Wird er im Kampf zerstört, reißt er das gegnerische Monster mit.",
  vermaechtnis: n => `Wird er zerstört: deine anderen Monster bekommen +${n} Power.`,
  // neue Effekte (gibt es nur bei diesen Karten)
  visite: n => `Am Ende jeder Runde: deine Monster bekommen ${n} Leben zurück.`,
  kapern: () => "Beim Legen: klaut eine zufällige Karte aus der Hand des Gegners.",
  beben: n => `Beim Legen: alle gegnerischen Monster mit niedrigerem Level verlieren ${n} Leben.`,
  verstummen: () => "Beim Legen: das gegnerische Monster in diesem Kanal macht diese Runde keinen Schaden.",
  wandern: () => "Am Ende jeder Runde: wandert einen Kanal weiter (wenn dort frei ist).",
  doppelschlag: () => "Trifft im Kampf zweimal.",
  spiegeln: () => "Bekommt sie Kampfschaden, trifft derselbe Schaden auch den Angreifer.",
  ausweichen: n => `Weicht Kampfschaden mit ${n} % Chance komplett aus.`,
  verstaerker: () => "Solange er auf dem Feld ist, wirken alle deine Zauber 1,5-mal so stark.",
  hinrichten: n => `Beim Legen: zerstört das gegnerische Monster in diesem Kanal, wenn es weniger als ${n} Leben hat.`,
  abfangen: () => "Greift der Gegner in einem Nachbarkanal direkt an, fängt er den Angriff mit seinen Leben ab."
};
// Eigene Effekte für alle mythischen und legendären Karten
const D_FX_EIGEN = {
  "ORIG:matpistole": ["Honigjagd", ["stehlen", 500], ["regen", 300]],
  "ORIG:ableton": ["Doppelgestalt", ["tauschen"], ["erstschlag"]],
  "ORIG:nickel": ["Große Enthüllung", ["gluecksspiel", 800], ["alleSchwaechen", 300]],
  "ORIG:happy": ["Haken des Killers", ["vernichten"], ["sturm", 300]],
  "ORIG:robin": ["Stärkste Form", ["wachsen", 300], ["standhaft"]],
  "ORIG:gooner": ["Unendliche Ausdauer", ["steigern"], ["rache", 800]],
  "ORIG:siemens": ["Bester Jacuzzi Deutschlands", ["regen", 600], ["aura", 300]],
  "ORIG:klebebär": ["Internationaler Klammergriff", ["stehlen", 700], ["ueberflieger", 50]],
  "ORIG:matt": ["Grenzenlose Obsession", ["siegesrausch", 500], ["durchschlag"]],
  "ORIG:memetcomic": ["Die erste Schöpfung", ["beleben"], ["staerken", 400], ["zauberfest"]],
  "ORIG:katze kanacke": ["Revier markieren", ["schwaechen", 500], ["gift", 400]],
  "ORIG:simba": ["König des Hauses", ["aura", 400], ["standhaft"]],
  "ORIG:tzaziki": ["Knoblauchwolke", ["alleSchwaechen", 400], ["gift", 300]],
  "ORIG:hellcat": ["Keine Rivalin", ["vernichten"], ["mitreissen"]],
  "ORIG:katze": ["Herrscherin dieser Seite", ["standhaft"], ["bann"], ["regen", 500]],
  "ORIG:maid": ["Zu Diensten", ["heil", 1000], ["staerken", 300]],
  "ORIG:salamburger": ["Verschlingen", ["lebensraub"], ["siegesrausch", 400]],
  "ORIG:katzesehrgenervt": ["Unbändiger Zorn", ["steigern"], ["durchschlag"]],
  "ORIG:derdoktor": ["Doktor El Perro", ["visite", 500], ["heil", 600]],
  "ORIG:derpirat": ["Entern!", ["kapern"], ["siegesrausch", 400]],
  "ORIG:diemia": ["Bauchklatscher", ["beben", 700], ["standhaft"]],
  "ORIG:dievocaloid": ["World is Mine", ["verstummen"], ["aura", 300]],
  "ORIG:diewendeltreppe": ["Endlose Spirale", ["wandern"], ["wachsen", 300]],
  "ORIG:diedurchloechertengeschwindigkeit": ["Speedy Kirk", ["doppelschlag"], ["erstschlag"]],
  "ORIG:dielissy": ["Friedensstifterin", ["spiegeln"]],
  "ORIG:daslaufverhalten": ["Seltsamer Gang", ["ausweichen", 40]],
  "ORIG:dergoat": ["Greatest of All Time", ["verstaerker"]],
  "ORIG:dieblutigetat": ["Blutfluch", ["hinrichten", 1200]],
  "ORIG:dereunuch": ["Unberührbar", ["abfangen"]],
  "GG:https://ggapp.io/games/GNUEKO/bayonetta": ["Hexenzeit", ["erstschlag"], ["sturm", 400]],
  "MAL:https://myanimelist.net/anime/31964/Boku_no_Hero_Academia": ["Plus Ultra", ["riese", 500], ["siegesrausch", 300]],
  "GG:https://ggapp.io/games/VusVfv/clair-obscur-expedition-33": ["Parade und Konter", ["standhaft"], ["rache", 500]],
  "ORIG:wetterapp": ["Nicht aufzuhalten", ["standhaft"], ["zauberfest"]],
  "ORIG:kahraman": ["Vergeltung des Paladins", ["riese", 400], ["rache", 800]],
  "ORIG:bienetouhou": ["Dimensionsriss", ["ueberflieger", 50], ["schwaechen", 400]],
  "ORIG:memcloud": ["Gedächtnislücke", ["bann"], ["gift", 300]],
  "ORIG:simba2": ["Kahlschlag", ["gluecksspiel", 800], ["erstschlag"]],
  "ORIG:katzemundauf": ["Ansteckendes Gähnen", ["alleSchwaechen", 300], ["regen", 300]],
  "ORIG:katze gezeichnet": ["Pinselstrich", ["beleben"], ["heil", 500]],
  "ORIG:katzeklein": ["Wie schnell die Zeit vergeht", ["wachsen", 400], ["regen", 200]],
  "ORIG:katzeboden": ["Perfekte Tarnung", ["zauberfest"], ["ueberflieger", 50]],
  "ORIG:panne": ["8 Stunden gelitten", ["standhaft"], ["rache", 600]],
  "ORIG:bonnie": ["Engelsgnade", ["heil", 800], ["regen", 400]],
  "GG:https://ggapp.io/games/CDm8rN/dragon-quest-r-xi-s-echoes-of-an-elusive-age-tm-definitive-edition": ["Heldenmut", ["ziehen", 1], ["staerken", 300]],
  "GG:https://ggapp.io/games/RNCt8J/final-fantasy-vii": ["Limit Break", ["steigern"], ["durchschlag"]],
  "MAL:https://myanimelist.net/anime/666/JoJo_no_Kimyou_na_Bouken": ["Stand-Rush", ["siegesrausch", 300], ["durchschlag"]],
  "GG:https://ggapp.io/games/lWhRWs/metal-gear-rising-revengeance": ["Klingenmodus", ["stehlen", 400], ["durchschlag"]],
  "GG:https://ggapp.io/games/X9HrTD/minecraft-java-edition": ["Craften", ["wachsen", 300], ["beleben"]],
  "GG:https://ggapp.io/games/hsl8h7/minecraft-playstation-3-edition": ["Creeper", ["rache", 1000], ["mitreissen"]],
  "GG:https://ggapp.io/games/KcaXnU/neo-the-world-ends-with-you": ["Reapers' Game", ["gift", 400], ["sturm", 300]],
  "MAL:https://myanimelist.net/anime/21/One_Piece": ["Gummi-Reichweite", ["ueberflieger", 50], ["riese", 400]],
  "GG:https://ggapp.io/games/g0x6ZG/persona-4-golden": ["Die Wahrheit finden", ["bann"], ["schwaechen", 400]],
  "GG:https://ggapp.io/games/lcyNyC/persona-5": ["All-Out-Attacke", ["durchschlag"], ["staerken", 300]],
  "GG:https://ggapp.io/games/n99vSn/persona-5-royal": ["Dritte Ebene", ["stehlen", 500], ["erstschlag"]],
  "GG:https://ggapp.io/games/SWHqUT/ratchet-clank-future-a-crack-in-time": ["Zeitsprung", ["beleben"], ["ziehen", 1]],
  "GG:https://ggapp.io/games/rzB1fP/ratchet-clank-going-commando": ["Volles Arsenal", ["sturm", 500], ["siegesrausch", 200]],
  "GG:https://ggapp.io/games/L7zXWO/ratchet-clank-up-your-arsenal": ["Waffenkammer", ["alleSchwaechen", 300], ["sturm", 300]],
  "GG:https://ggapp.io/games/vaowVF/shin-megami-tensei-iii-nocturne": ["Dämonenfusion", ["staerken", 400], ["vermaechtnis", 400]],
  "MAL:https://myanimelist.net/anime/16498/Shingeki_no_Kyojin": ["Die Mauer", ["standhaft"], ["riese", 600]],
  "GG:https://ggapp.io/games/1hqRaK/spongebob-squarepants-battle-for-bikini-bottom": ["Blubberschild", ["zauberfest"], ["regen", 300]],
  "GG:https://ggapp.io/games/Yjl0wb/stardew-valley": ["Erntezeit", ["regen", 500], ["wachsen", 200]],
  "MAL:https://myanimelist.net/anime/9253/Steins_Gate": ["Weltlinienwechsel", ["beleben"], ["bann"]],
  "MAL:https://myanimelist.net/anime/30484/Steins_Gate_0": ["Zeitmaschine", ["ziehen", 1], ["standhaft"]],
  "GG:https://ggapp.io/games/VW4Gbk/super-smash-bros-ultimate": ["Smash-Angriff", ["durchschlag"], ["ueberflieger", 40]],
  "MAL:https://myanimelist.net/anime/7311/Suzumiya_Haruhi_no_Shoushitsu": ["Neue Welt", ["halbieren"], ["gift", 200]],
  "GG:https://ggapp.io/games/LqZ4xo/yakuza-0": ["Heat-Aktion", ["siegesrausch", 400], ["lebensraub"]],
  "GG:https://ggapp.io/games/2SO5Rs/yakuza-kiwami-2": ["Drache von Dojima", ["riese", 500], ["standhaft"]],
  "LB:https://letterboxd.com/film/parasite-2019/": ["Im Keller versteckt", ["lebensraub"], ["stehlen", 400]],
  "LB:https://letterboxd.com/film/a-silent-voice-the-movie/": ["Endlich zuhören", ["heil", 800], ["bann"]],
  "LB:https://letterboxd.com/film/scott-pilgrim-vs-the-world/": ["Sieben böse Ex", ["siegesrausch", 400], ["riese", 400]],
  "LB:https://letterboxd.com/film/the-disappearance-of-haruhi-suzumiya/": ["18. Dezember", ["halbieren"], ["beleben"]],
  "LB:https://letterboxd.com/film/fight-club/": ["Die erste Regel", ["steigern"], ["rache", 600]],
  "LB:https://letterboxd.com/film/perfect-blue/": ["Doppelgängerin", ["tauschen"], ["gift", 300]],
  "LB:https://letterboxd.com/film/neon-genesis-evangelion-the-end-of-evangelion/": ["Third Impact", ["alleSchwaechen", 400], ["rache", 800]]
};
// Epische Karten: ein Effekt aus diesem Pool, fest pro Karte (Name, Mechanik, Wert)
const D_FX_POOL = [
  [["Überraschungsangriff", "Erster Eindruck", "Paukenschlag"], "brand", [400, 500, 600]],
  [["Erste Hilfe", "Atempause", "Kraftbrühe"], "heil", [500, 600, 700]],
  [["Einschüchterung", "Kampfschrei", "Böser Blick"], "schwaechen", [300, 400, 500]],
  [["Anfeuern", "Teamgeist", "Kriegstrommel"], "staerken", [200, 300]],
  [["Gute Vorbereitung", "Nachschub"], "ziehen", [1]],
  [["Kraftraub", "Langfinger"], "stehlen", [300, 400]],
  [["Alles oder nichts", "Würfelglück"], "gluecksspiel", [600, 800]],
  [["Training", "Aufwärmen", "Level-Up"], "wachsen", [200, 250]],
  [["Regeneration", "Zweiter Atem"], "regen", [300, 400]],
  [["Gift", "Schleichender Fluch", "Dauerfeuer"], "gift", [200, 300]],
  [["Rückendeckung", "Schutzpatron"], "aura", [200, 300]],
  [["Erzfeind"], "jaeger", [600]],
  [["Underdog", "David gegen Goliath"], "riese", [400, 500]],
  [["Schnelle Reflexe", "Vorsprung"], "erstschlag", [0]],
  [["Durchbruch", "Volle Wucht"], "durchschlag", [0]],
  [["Blutrausch", "Siegesserie"], "siegesrausch", [200, 300]],
  [["Ausweichmanöver", "Über die Köpfe hinweg"], "ueberflieger", [30, 40]],
  [["Sturmangriff", "Frontalangriff"], "sturm", [300, 400]],
  [["Eiserner Wille", "Fels in der Brandung"], "standhaft", [0]],
  [["Magieschild", "Immun"], "zauberfest", [0]],
  [["Letzter Fluch", "Explosion"], "rache", [500, 700]],
  [["Gemeinsam untergehen"], "mitreissen", [0]],
  [["Letzter Wille", "Vermächtnis"], "vermaechtnis", [300]],
  [["Gegenzauber", "Störsender"], "bann", [0]]
];
function dFxFuer(k, h) {
  const eigen = D_FX_EIGEN[k.id];
  if (eigen) return {name: eigen[0], fx: eigen.slice(1)};
  if (!["episch", "legendaer", "mythisch"].includes(k.r)) return null;
  const [namen, art, werte] = D_FX_POOL[(h >>> 13) % D_FX_POOL.length];
  const wert = werte[(h >>> 17) % werte.length];
  return {name: namen[(h >>> 19) % namen.length], fx: [art === "jaeger" ? [art, wert, D_ZYKLUS[(h >>> 21) % 6]] : [art, wert]]};
}
const dFxText = d => (d.fx || []).map(([a, n, x]) => FX[a](n, x));
const dFx = (m, art) => m?.def.fx?.find(f => f[0] === art);
// statische Kampfboni (Attribut, Typ, Effekte) – auch für die KI
function dStatisch(m, o) {
  let v = 0;
  if (dSchlaegt(m.def.attr, o.def.attr)) v += D_ATTR_BONUS;
  if (m.def.typ === "krieger" && o.def.lvl > m.def.lvl) v += 400;
  const r = dFx(m, "riese"); if (r && o.def.lvl > m.def.lvl) v += r[1];
  const j = dFx(m, "jaeger"); if (j && o.def.attr === j[2]) v += j[1];
  return v;
}

const duell = {genres: null, defs: {}};
// Filtern & Sortieren nach Duell-Werten (Album und Deckbau)
const D_SORT = {"": "Standard", atk: "Power ↓", leben: "Leben ↓", lvl: "Level ↓", lp: "LP-Wert ↓", name: "Name A–Z"};
function dFilterHTML(f, p) {
  return `<select id="${p}Typ" aria-label="Typ"><option value="">Alle Typen</option>${Object.entries(D_TYPEN).map(([k, t]) => `<option value="${k}"${f.typ === k ? " selected" : ""}>${t.n}</option>`).join("")}</select>
    <select id="${p}Attr" aria-label="Attribut"><option value="">Alle Attribute</option>${D_ZYKLUS.map(a => `<option value="${a}"${f.attr === a ? " selected" : ""}>${D_ATTR[a].s} ${D_ATTR[a].n}</option>`).join("")}</select>
    <select id="${p}Fx" aria-label="Effekt"><option value="">Mit & ohne Effekt</option><option value="ja"${f.fx === "ja" ? " selected" : ""}>Nur mit ✦ Effekt</option><option value="nein"${f.fx === "nein" ? " selected" : ""}>Nur ohne Effekt</option></select>
    <select id="${p}Sort" aria-label="Sortierung">${Object.entries(D_SORT).map(([k, n]) => `<option value="${k}"${(f.sort || "") === k ? " selected" : ""}>Sortieren: ${n}</option>`).join("")}</select>`;
}
const dFilterLesen = p => ({typ: document.getElementById(p + "Typ").value, attr: document.getElementById(p + "Attr").value, fx: document.getElementById(p + "Fx").value, sort: document.getElementById(p + "Sort").value});
function dSortFilter(liste, f, def = x => x) {
  const out = liste.filter(x => { const d = def(x); return d && (!f.typ || d.typ === f.typ) && (!f.attr || d.attr === f.attr) && (!f.fx || (f.fx === "ja") === !!d.fx?.length); });
  if (f.sort === "name") out.sort((a, b) => def(a).titel.localeCompare(def(b).titel));
  else if (f.sort) out.sort((a, b) => def(b)[f.sort] - def(a)[f.sort] || def(b).atk - def(a).atk);
  return out;
}
async function dDatenLaden() {
  await gLaden();
  if (duell.genres) return;
  const hol = u => fetch(u + "?t=" + Date.now()).then(r => r.ok ? r.json() : []).catch(() => []);
  const [mal, gg] = await Promise.all([hol("data/dle-mal.json"), hol("data/dle-gg.json")]);
  duell.genres = {};
  for (const a of mal) if (a.url) duell.genres["MAL:" + a.url] = a.genres || [];
  for (const a of gg) if (a.url || a.id) duell.genres["GG:" + (a.url || a.id)] = a.genres || [];
}
// Spielkarte aus einer Gacha-Karte (immer gleich für dieselbe Karte)
function dDef(id) {
  if (duell.defs[id]) return duell.defs[id];
  const k = g.nachId[id]; if (!k || !D_SELT.includes(k.r)) return null;
  const h = hash("duell:" + k.id), b = D_BASIS[k.r];
  const genres = (duell.genres?.[k.id] || []).filter(x => D_GENRE[x]);
  const katze = k.quelle === "ORIG" && /katze|cat|mieze/i.test(k.id + k.titel);
  let attr, typ;
  if (genres.length) { const [a, t] = D_GENRE[genres[h % genres.length]]; attr = a; typ = t; }
  else { attr = D_ZYKLUS[h % 6]; typ = k.quelle === "ORIG" ? "original" : Object.keys(D_TYPEN)[h % 8]; }
  if (katze) typ = "katze";
  if (k.r === "mythisch" && !katze && h % 3 === 0) typ = "drache";
  const lvl = Math.min(10, b.lvl + (h >>> 3) % 2 + (k.r === "mythisch" && (h >>> 5) % 3 === 0 ? 1 : 0));
  const atk = r50(b.atk + ((h >>> 6) % 11) * 50 + (lvl - b.lvl) * 150 + (k.quelle === "MAL" ? (k.wert - 8) * 50 : k.quelle === "GG" || k.quelle === "LB" ? (k.wert - 4) * 100 : 0));
  const lp = r50(b.lp + ((h >>> 10) % 5) * 50);
  const leben = r50(b.hp + ((h >>> 23) % 11) * 50 + (lvl - b.lvl) * 150 + (typ === "maschine" ? 200 : 0));
  const fx = dFxFuer(k, h);
  const d = {id, art: "m", titel: k.titel, bild: k.bild, r: k.r, lvl, atk, lp, leben, attr, typ, fxName: fx?.name || "", fx: fx?.fx || []};
  return duell.defs[id] = dAnpassen(d, g.anpassung?.[k.id]?.duell);
}
// Werte aus dem Karten-Builder übernehmen (nur gültige, in sinnvollen Grenzen)
function dAnpassen(d, a) {
  if (!a || typeof a !== "object") return d;
  const zahl = (x, min, max) => Number.isFinite(+x) && x !== "" && x != null ? Math.max(min, Math.min(max, Math.round(+x))) : null;
  for (const [f, min, max] of [["lvl", 1, 12], ["atk", 0, 9000], ["lp", 0, 5000], ["leben", 50, 12000]]) { const v = zahl(a[f], min, max); if (v != null) d[f] = v; }
  if (D_ATTR[a.attr]) d.attr = a.attr;
  if (D_TYPEN[a.typ]) d.typ = a.typ;
  if (Array.isArray(a.fx)) {
    const fx = a.fx.slice(1).filter(f => Array.isArray(f) && FX[f[0]]).map(f => f[0] === "jaeger" ? [f[0], zahl(f[1], 0, 5000) ?? 0, D_ATTR[f[2]] ? f[2] : "feuer"] : [f[0], zahl(f[1], 0, 5000) ?? 0]).slice(0, 4);
    d.fx = fx; d.fxName = fx.length ? String(a.fx[0] || "Fähigkeit").slice(0, 40) : "";
  }
  return d;
}
const dZauberDef = id => D_ZAUBER[id] ? {id: "Z:" + id, zid: id, art: "z", ...D_ZAUBER[id]} : null;
const dDefAus = id => id.startsWith("Z:") ? dZauberDef(id.slice(2)) : dDef(id);

// ===== Engine (rechnet beim Host bzw. lokal) =====
let dUid = 0;
const dInst = def => def.art === "z" ? {uid: ++dUid, art: "z", def} : {uid: ++dUid, art: "m", def, atk: def.atk, hp: def.leben, panzer: def.typ === "maschine", leben: def.typ === "katze", neu: false, schild: false};
function dNeuesSpiel(spieler) {
  dUid = 0;
  const st = {runde: 1, ende: null, p: spieler.map(s => {
    const deck = mischen(s.karten.map(dInst));
    const lp = s.karten.filter(d => d.art === "m").reduce((a, d) => a + d.lp, 0);
    return {name: s.name, bild: s.bild || null, lp, lpStart: lp, deck, hand: deck.splice(0, D_HAND), grab: [], m: [null, null, null], z: [null, null, null], mischen: 1};
  })};
  return st;
}
function dMischen(st, p) {
  const s = st.p[p]; if (!s.mischen || !s.deck.length) return false;
  s.mischen--; s.deck = mischen([...s.deck, ...s.hand]); s.hand = s.deck.splice(0, D_HAND); return true;
}
// Zug = [{uid, slot: "m0".."m2" | "z0".."z2"}]
function dZugPruefen(st, p, zug) {
  const s = st.p[p], belegt = new Set(), genutzt = new Set(), ok = [];
  for (const {uid, slot} of Array.isArray(zug) ? zug : []) {
    const c = s.hand.find(x => x.uid === uid), m = /^([mz])([012])$/.exec(slot || "");
    if (!c || !m || genutzt.has(uid) || belegt.has(slot) || c.art !== m[1] || s[m[1]][+m[2]]) continue;
    genutzt.add(uid); belegt.add(slot); ok.push({uid, slot});
  }
  return ok;
}
function dAufloesen(st, zuege) {
  const ev = [], E = o => ev.push(o), geg = p => 1 - p;
  const lp = (p, n, grund) => { if (!n || st.ende) return; st.p[p].lp = Math.max(0, st.p[p].lp + n); E({t: "lp", p, n, lp: st.p[p].lp, grund}); };
  const heilen = m => { m.atk = m.def.atk; m.hp = m.def.leben; m.panzer = m.def.typ === "maschine"; };
  // modus: undefined = Effekt (Schutz greift), "kampf" = Leben auf 0, "roh" = geopfert (keine Todes-Effekte)
  const zerstoeren = (p, ch, modus) => {
    const m = st.p[p].m[ch]; if (!m) return false;
    const roh = modus === "roh";
    if (!modus && m.schild) { E({t: "geschuetzt", p, ch, text: "Mitternachtsschild"}); return false; }
    if (!modus && m.panzer) { m.panzer = false; E({t: "geschuetzt", p, ch, text: "Panzerung"}); return false; }
    st.p[p].m[ch] = null; E({t: "zerstoert", p, ch});
    if (roh) { st.p[p].grab.push(m); return true; }
    if (m.def.typ === "katze" && m.leben) { m.leben = false; heilen(m); m.neu = false; st.p[p].hand.push(m); E({t: "text", s: `${m.def.titel}: Neun Leben – zurück auf die Hand!`}); }
    else if (m.def.typ === "zombie" && Math.random() < .5) { heilen(m); st.p[p].deck.splice(Math.floor(Math.random() * (st.p[p].deck.length + 1)), 0, m); E({t: "text", s: `${m.def.titel} kriecht zurück ins Deck …`}); }
    else st.p[p].grab.push(m);
    if (m.def.typ === "daemon") lp(geg(p), -500, `Fluch von ${m.def.titel}`);
    const ra = dFx(m, "rache"); if (ra) { E({t: "text", s: `${m.def.titel}: ${m.def.fxName}!`}); lp(geg(p), -ra[1], m.def.fxName); }
    const ve = dFx(m, "vermaechtnis"); if (ve) { E({t: "text", s: `${m.def.titel}: ${m.def.fxName}!`}); for (let i = 0; i < 3; i++) if (st.p[p].m[i]) power(p, i, ve[1]); }
    return true;
  };
  const power = (p, ch, n) => {
    const m = st.p[p].m[ch]; if (!m || !n) return;
    m.atk = Math.max(0, m.atk + n); E({t: "power", p, ch, n, atk: m.atk});
  };
  // Treffer auf ein Monster: zieht Leben ab. Gibt den Überschuss zurück (oder -1, wenn kein Schaden).
  const treffen = (p, ch, n, von, vonP, gespiegelt) => {
    const m = st.p[p].m[ch]; if (!m || n <= 0) return -1;
    const aw = von && dFx(m, "ausweichen"); if (aw && Math.random() * 100 < aw[1]) { E({t: "geschuetzt", p, ch, text: "Ausgewichen!"}); return -1; }
    if (m.schild) { E({t: "geschuetzt", p, ch, text: "Mitternachtsschild"}); return -1; }
    if (m.panzer) { m.panzer = false; E({t: "geschuetzt", p, ch, text: "Panzerung"}); return -1; }
    if (von && dFx(m, "standhaft") && von.def.lvl < m.def.lvl) { n = r50(n / 2); E({t: "effekt", p, ch, text: m.def.fxName}); }
    const vorher = m.hp; m.hp = Math.max(0, m.hp - n);
    E({t: "treffer", p, ch, n, hp: m.hp});
    if (von && dFx(von, "lebensraub")) lp(vonP, Math.min(n, vorher), von.def.fxName);
    if (von && !gespiegelt && dFx(m, "spiegeln")) {   // Schaden zurück an den Angreifer
      const vch = st.p[vonP].m.indexOf(von);
      if (vch >= 0) { E({t: "effekt", p, ch, text: m.def.fxName}); treffen(vonP, vch, Math.min(n, vorher), null, null, true); }
    }
    return Math.max(0, n - vorher);
  };
  const kampfwert = (m, o, p, ch) => m.stumm ? 0 : m.atk + dStatisch(m, o) + [ch - 1, ch + 1].reduce((a, i) => a + (dFx(st.p[p].m[i], "aura")?.[1] || 0), 0);
  const fxZeigen = (p, ch, m) => E({t: "effekt", p, ch, text: m.def.fxName});
  const beleben = p => {
    const tote = st.p[p].grab.filter(x => x.art === "m");
    if (!tote.length) { E({t: "text", s: "Der Friedhof ist leer."}); return; }
    const m = tote[Math.floor(Math.random() * tote.length)]; st.p[p].grab.splice(st.p[p].grab.indexOf(m), 1);
    heilen(m); m.leben = false; st.p[p].hand.push(m); E({t: "text", s: `${m.def.titel} kehrt auf die Hand zurück.`});
  };

  // 1) Karten legen (gleichzeitig)
  for (const p of [0, 1]) for (const {uid, slot} of dZugPruefen(st, p, zuege[p])) {
    const s = st.p[p], i = s.hand.findIndex(x => x.uid === uid), c = s.hand.splice(i, 1)[0], ch = +slot[1];
    if (c.art === "m") { c.neu = true; s.m[ch] = c; } else s.z[ch] = c;
    E({t: "lege", p, slot, karte: dKarteDaten(c)});
  }
  E({t: "bam", runde: st.runde});
  // 2) Rundenbeginn: Feen heilen
  for (const p of [0, 1]) for (let ch = 0; ch < 3; ch++) {
    const m = st.p[p].m[ch]; if (!m) continue;
    if (m.def.typ === "fee") lp(p, 300, `Heilung von ${m.def.titel}`);
    const w = dFx(m, "wachsen"); if (w && !m.neu) { fxZeigen(p, ch, m); power(p, ch, w[1]); }
  }
  // 3) Effekte beim Legen
  for (let ch = 0; ch < 3; ch++) for (const p of [0, 1]) {
    const m = st.p[p].m[ch]; if (!m?.neu) continue;
    if (m.def.typ === "drache" && st.p[geg(p)].m[ch]) { E({t: "effekt", p, ch, text: "Schock!"}); power(geg(p), ch, -400); }
    if (m.def.typ === "original") { E({t: "effekt", p, ch, text: "Chaos!"}); power(p, ch, (Math.floor(Math.random() * 9) - 2) * 100); }
    const legen = (m.def.fx || []).filter(f => ["brand", "heil", "schwaechen", "alleSchwaechen", "staerken", "ziehen", "stehlen", "halbieren", "vernichten", "tauschen", "beleben", "gluecksspiel", "kapern", "beben", "verstummen", "hinrichten"].includes(f[0]));
    if (!legen.length || st.p[p].m[ch] !== m) continue;
    fxZeigen(p, ch, m);
    for (const [art, n] of legen) {
      const o = st.p[geg(p)].m[ch];
      if (art === "brand") lp(geg(p), -n, m.def.fxName);
      else if (art === "heil") lp(p, n, m.def.fxName);
      else if (art === "schwaechen") o ? power(geg(p), ch, -n) : null;
      else if (art === "alleSchwaechen") { for (let i = 0; i < 3; i++) power(geg(p), i, -n); }
      else if (art === "staerken") { for (let i = 0; i < 3; i++) if (i !== ch) power(p, i, n); }
      else if (art === "ziehen") { for (let i = 0; i < n && st.p[p].deck.length; i++) st.p[p].hand.push(st.p[p].deck.shift()); E({t: "text", s: `${m.def.titel}: ${n} Karte gezogen.`}); }
      else if (art === "stehlen") { if (o) { const d = Math.min(n, o.atk); power(geg(p), ch, -d); power(p, ch, d); } }
      else if (art === "halbieren") { if (o) power(geg(p), ch, -r50(o.atk / 2)); }
      else if (art === "vernichten") { if (o && o.def.lvl < m.def.lvl) zerstoeren(geg(p), ch); else E({t: "text", s: `${m.def.fxName}: kein schwächeres Ziel.`}); }
      else if (art === "tauschen") { if (o) { const a = m.atk, b = o.atk; power(p, ch, b - a); power(geg(p), ch, a - b); } }
      else if (art === "beleben") beleben(p);
      else if (art === "gluecksspiel") power(p, ch, Math.random() < .5 ? n : -n / 2);
      else if (art === "kapern") { const h = st.p[geg(p)].hand; if (h.length) { const c = h.splice(Math.floor(Math.random() * h.length), 1)[0]; st.p[p].hand.push(c); E({t: "text", s: `${m.def.titel} klaut eine Karte aus der gegnerischen Hand!`}); } else E({t: "text", s: "Die gegnerische Hand ist leer."}); }
      else if (art === "beben") { for (let i = 0; i < 3; i++) { const x = st.p[geg(p)].m[i]; if (x && x.def.lvl < m.def.lvl) { treffen(geg(p), i, n); if (x.hp <= 0) zerstoeren(geg(p), i, "kampf"); } } }
      else if (art === "verstummen") { if (o) { o.stumm = true; E({t: "effekt", p: geg(p), ch, text: "Verstummt"}); } }
      else if (art === "hinrichten") { if (o && o.hp < n) zerstoeren(geg(p), ch); else E({t: "text", s: `${m.def.fxName}: kein Ziel mit so wenig Leben.`}); }
    }
  }
  // 4) Zauber, Kanal für Kanal
  for (let ch = 0; ch < 3; ch++) {
    const z = [st.p[0].z[ch], st.p[1].z[ch]], weg = [false, false];
    for (const p of [0, 1]) { const m = st.p[p].m[ch]; if (dFx(m, "bann") && z[geg(p)]) { weg[geg(p)] = true; fxZeigen(p, ch, m); E({t: "aufgehoben", p: geg(p), ch}); } }
    for (const p of [0, 1]) if (z[p]?.def.zid === "einspruch" && !weg[p]) {
      E({t: "zauber", p, ch, id: "einspruch"});
      if (z[geg(p)] && z[geg(p)].def.zid !== "einspruch") { weg[geg(p)] = true; E({t: "aufgehoben", p: geg(p), ch}); }
      else if (!z[geg(p)]) lp(geg(p), -300, "Einspruch!");
    }
    for (const p of [0, 1]) {
      const c = z[p]; if (!c || weg[p] || c.def.zid === "einspruch") continue;
      const id = c.def.zid, mein = st.p[p].m[ch], f = (mein?.def.typ === "magier" ? 1.5 : 1) * (st.p[p].m.some(x => dFx(x, "verstaerker")) ? 1.5 : 1);
      E({t: "zauber", p, ch, id});
      if (id === "stern") mein ? power(p, ch, r50(500 * f)) : E({t: "text", s: "Sternenstaub verpufft – kein Monster im Kanal."});
      else if (id === "kralle") { const o = st.p[geg(p)].m[ch]; if (!o) E({t: "text", s: "Katzenkralle geht ins Leere."}); else if (dFx(o, "zauberfest")) E({t: "text", s: `${o.def.titel} ist immun gegen Zauber!`}); else power(geg(p), ch, -r50(600 * f)); }
      else if (id === "schnurr") { lp(p, r50(800 * f), "Heilschnurren"); if (mein && mein.hp < mein.def.leben) { const n = Math.min(r50(800 * f), mein.def.leben - mein.hp); mein.hp += n; E({t: "heilung", p, ch, n, hp: mein.hp}); } }
      else if (id === "licht") for (let i = 0; i < 3; i++) power(p, i, r50(200 * f));
      else if (id === "schild") { if (mein) { mein.schild = true; E({t: "effekt", p, ch, text: "Geschützt"}); } }
      else if (id === "opfer") { if (mein) { const n = r50(mein.def.lvl * 250 * f); zerstoeren(p, ch, "roh"); lp(geg(p), -n, "Opferaltar"); } }
      else if (id === "ruf") beleben(p);
    }
  }
  // 5) Kämpfe, links nach rechts
  for (let ch = 0; ch < 3 && !st.ende; ch++) {
    const a = st.p[0].m[ch], b = st.p[1].m[ch];
    if (a && b) {
      const pa = kampfwert(a, b, 0, ch), pb = kampfwert(b, a, 1, ch);
      E({t: "kampf", ch, pa, pb, bonus: [pa - a.atk, pb - b.atk]});
      const m = [a, b], dmg = [pa, pb], ueber = [-1, -1];
      const ers = [!!dFx(a, "erstschlag"), !!dFx(b, "erstschlag")];
      const schlag = p => {
        if (st.p[p].m[ch] !== m[p]) return;
        ueber[p] = treffen(geg(p), ch, dmg[p], m[p], p);
        if (dFx(m[p], "doppelschlag") && m[geg(p)].hp > 0 && st.p[p].m[ch] === m[p]) { E({t: "effekt", p, ch, text: m[p].def.fxName}); ueber[p] = treffen(geg(p), ch, dmg[p], m[p], p); }
      };
      if (ers[0] !== ers[1]) {   // Erstschlag: erst der eine, dann (falls noch lebendig) der andere
        const zuerst = ers[0] ? 0 : 1; E({t: "effekt", p: zuerst, ch, text: m[zuerst].def.fxName});
        schlag(zuerst); if (m[geg(zuerst)].hp > 0) schlag(geg(zuerst));
      } else { schlag(0); schlag(1); }   // gleichzeitig: beide treffen, auch wenn einer dabei fällt
      // Auswerten: wer auf 0 Leben ist, fällt
      const tot = [m[0].hp <= 0, m[1].hp <= 0];
      for (const p of [0, 1]) if (tot[p]) zerstoeren(p, ch, "kampf");
      for (const p of [0, 1]) {
        if (!tot[geg(p)]) continue;   // p hat den Gegner besiegt
        if (dFx(m[p], "durchschlag") && ueber[p] > 0) { E({t: "effekt", p, ch, text: m[p].def.fxName}); lp(geg(p), -ueber[p], "Durchschlag"); }
        const sr = dFx(m[p], "siegesrausch"); if (sr && st.p[p].m[ch] === m[p]) { E({t: "effekt", p, ch, text: m[p].def.fxName}); power(p, ch, sr[1]); }
        if (dFx(m[geg(p)], "mitreissen") && st.p[p].m[ch] === m[p]) { E({t: "text", s: `${m[geg(p)].def.titel}: ${m[geg(p)].def.fxName}!`}); zerstoeren(p, ch); }
      }
      for (const [p, x] of [[0, a], [1, b]]) { const u = dFx(x, "ueberflieger"); if (u && x.atk > 0 && st.p[p].m[ch] === x) { E({t: "effekt", p, ch, text: x.def.fxName}); lp(geg(p), -r50(x.atk * u[1] / 100), x.def.fxName); } }
    } else if (a || b) {
      const p = a ? 0 : 1, m = a || b, n = m.atk + (dFx(m, "sturm")?.[1] || 0);
      const waechter = [ch - 1, ch + 1].find(i => dFx(st.p[geg(p)].m[i], "abfangen"));
      if (m.stumm) E({t: "text", s: `${m.def.titel} ist verstummt und greift nicht an.`});
      else if (m.atk > 0 && waechter != null) {
        const w = st.p[geg(p)].m[waechter]; E({t: "effekt", p: geg(p), ch: waechter, text: w.def.fxName});
        treffen(geg(p), waechter, n, m, p); if (w.hp <= 0) zerstoeren(geg(p), waechter, "kampf");
      } else if (m.atk > 0) { E({t: "direkt", p, ch, n}); lp(geg(p), -n, "Direkter Angriff"); }
    }
    dEndePruefen(st);
  }
  // 6) Rundenende
  for (const p of [0, 1]) {
    const s = st.p[p];
    for (let ch = 0; ch < 3; ch++) { const m = s.m[ch]; if (!m) continue;
      if (m.def.typ === "bestie" && !st.ende) { E({t: "effekt", p, ch, text: "Wachstum"}); m.atk += 200; E({t: "power", p, ch, n: 200, atk: m.atk}); }
      if (!st.ende) {
        if (dFx(m, "steigern") && m.neu) { fxZeigen(p, ch, m); const n = r50(m.atk / 2); m.atk += n; E({t: "power", p, ch, n, atk: m.atk}); }
        const re = dFx(m, "regen"); if (re) lp(p, re[1], m.def.fxName);
        const gi = dFx(m, "gift"); if (gi) lp(geg(p), -gi[1], m.def.fxName);
        const vi = dFx(m, "visite"); if (vi) for (let i = 0; i < 3; i++) { const x = s.m[i]; if (x && x.hp < x.def.leben) { const n = Math.min(vi[1], x.def.leben - x.hp); x.hp += n; E({t: "heilung", p, ch: i, n, hp: x.hp}); } }
      }
      m.neu = false; m.schild = false; m.stumm = false; }
    if (!st.ende) {   // Wandern: einen Kanal weiter, wenn frei
      const wandernde = s.m.map((m, ch) => dFx(m, "wandern") ? ch : -1).filter(ch => ch >= 0);
      for (const ch of wandernde) { const ziel = (ch + 1) % 3, m = s.m[ch]; if (m && !s.m[ziel]) { s.m[ziel] = m; s.m[ch] = null; E({t: "text", s: `${m.def.titel} wandert in Kanal ${ziel + 1}.`}); } }
    }
    for (let ch = 0; ch < 3; ch++) if (s.z[ch]) { s.grab.push(s.z[ch]); s.z[ch] = null; }
    while (s.hand.length < D_HAND && s.deck.length) s.hand.push(s.deck.shift());
  }
  st.runde++;
  dEndePruefen(st);
  if (!st.ende && st.runde > D_RUNDEN) dEndePruefen(st, true);
  if (!st.ende && st.p.every(s => !s.hand.length && !s.deck.length && s.m.every(x => !x))) dEndePruefen(st, true);
  if (st.ende) E({t: "ende", ...st.ende});
  return ev;
}
function dEndePruefen(st, zeit) {
  if (st.ende) return;
  const [a, b] = st.p.map(s => s.lp);
  if (a <= 0 || b <= 0) st.ende = {sieger: a <= 0 && b <= 0 ? -1 : a <= 0 ? 1 : 0, grund: "lp"};
  else if (zeit) st.ende = {sieger: a === b ? -1 : a > b ? 0 : 1, grund: "zeit"};
}
const dKarteDaten = c => c && (c.art === "m" ? {uid: c.uid, art: "m", id: c.def.id, atk: c.atk, hp: c.hp, panzer: c.panzer, schild: c.schild} : {uid: c.uid, art: "z", id: c.def.id});
// Was Spieler p sehen darf
function dSicht(st, p) {
  const s = (x, offen) => ({name: x.name, bild: x.bild || null, lp: x.lp, lpStart: x.lpStart, deck: x.deck.length, grab: x.grab.length, mischen: x.mischen,
    hand: offen ? x.hand.map(dKarteDaten) : x.hand.length, m: x.m.map(dKarteDaten), z: x.z.map(dKarteDaten)});
  return {runde: st.runde, ende: st.ende, ich: s(st.p[p], true), geg: s(st.p[1 - p], false)};
}

// ===== KI =====
function dKiZug(st, p, stufe) {
  const ich = st.p[p], geg = st.p[1 - p], zug = [];
  const monster = mischen(ich.hand.filter(c => c.art === "m")), zauber = mischen(ich.hand.filter(c => c.art === "z"));
  const frei = [0, 1, 2].filter(i => !ich.m[i]);
  const kw = (m, o) => m.atk + dStatisch(m, o);
  const plan = {...Object.fromEntries([0, 1, 2].map(i => [i, ich.m[i]]))};
  if (stufe === 0) {
    for (const ch of mischen(frei)) { const m = monster.shift(); if (!m) break; zug.push({uid: m.uid, slot: "m" + ch}); plan[ch] = m; }
  } else {
    const offen = [...frei], rest = [...monster];
    while (offen.length && rest.length) {
      let best = null;
      for (const m of rest) for (const ch of offen) {
        const o = geg.m[ch];
        const s = o ? (() => { const toetet = kw(m, o) >= o.hp, ueberlebt = m.hp > kw(o, m);
          return (toetet ? 2200 : 0) + (ueberlebt ? 1500 : 0) + Math.min(kw(m, o), o.hp) / 4 - (ueberlebt ? 0 : m.atk / 10) + 400; })() : 2000 + m.atk / 4;
        if (!best || s > best.s) best = {m, ch, s};
      }
      zug.push({uid: best.m.uid, slot: "m" + best.ch}); plan[best.ch] = best.m;
      rest.splice(rest.indexOf(best.m), 1); offen.splice(offen.indexOf(best.ch), 1);
    }
  }
  const zFrei = new Set([0, 1, 2]);
  const nimm = (c, ch) => { if (ch == null || !zFrei.has(ch)) return false; zFrei.delete(ch); zug.push({uid: c.uid, slot: "z" + ch}); return true; };
  for (const c of zauber) {
    if (stufe === 0) { if (Math.random() < .6) nimm(c, [...zFrei][Math.floor(Math.random() * zFrei.size)]); continue; }
    const id = c.def.zid, kanaele = [...zFrei];
    const verliert = ch => plan[ch] && geg.m[ch] && plan[ch].hp <= kw(geg.m[ch], plan[ch]);
    if (id === "stern") nimm(c, kanaele.find(ch => plan[ch] && geg.m[ch] && kw(plan[ch], geg.m[ch]) < geg.m[ch].hp && kw(plan[ch], geg.m[ch]) + 500 >= geg.m[ch].hp) ?? kanaele.find(ch => plan[ch] && !geg.m[ch]) ?? (stufe > 1 ? undefined : kanaele.find(ch => plan[ch])));
    else if (id === "kralle") nimm(c, kanaele.filter(ch => geg.m[ch]).sort((x, y) => geg.m[y].atk - geg.m[x].atk)[0]);
    else if (id === "schild") nimm(c, kanaele.find(verliert));
    else if (id === "schnurr") { const ch = kanaele.find(ch => plan[ch] && plan[ch].hp < plan[ch].def.leben - 500); if (ch != null || ich.lp < ich.lpStart * .6) nimm(c, ch ?? kanaele[0]); }
    else if (id === "licht") { if (Object.values(plan).filter(Boolean).length >= 2) nimm(c, kanaele[kanaele.length - 1]); }
    else if (id === "einspruch") { if (Math.random() < (stufe > 1 ? .55 : .35)) nimm(c, kanaele[Math.floor(Math.random() * kanaele.length)]); }
    else if (id === "opfer") { const ch = kanaele.find(ch => plan[ch] && verliert(ch) && plan[ch].def.lvl >= 5); if (ch != null && geg.lp <= plan[ch].def.lvl * 250 * 1.5 || (ch != null && stufe > 1)) nimm(c, ch); }
    else if (id === "ruf") { if (ich.grab.some(x => x.art === "m")) nimm(c, kanaele[0]); }
  }
  return zug;
}
// KI-Decks
const D_GEGNER = [
  {name: "Mieze", titel: "Leicht", stufe: 0, mix: {selten: 10, episch: 2}, zauber: ["stern", "schnurr", "kralle"], lohn: 0, bild: "katze.png"},
  {name: "Kagutsuchi", titel: "Normal", stufe: 1, mix: {selten: 5, episch: 5, legendaer: 2}, zauber: ["stern", "kralle", "schild"], lohn: 0, bild: "gacha/heavencat.webp"},
  {name: "Der Richter", titel: "Schwer", stufe: 2, mix: {episch: 4, legendaer: 5, mythisch: 2}, zauber: ["stern", "kralle", "einspruch", "schild"], lohn: 10, bild: "gacha/Staatsanwalt.webp"}
];
function dZufallsDeck(mix, zauber) {
  const karten = [];
  for (const [r, n] of Object.entries(mix)) karten.push(...mischen(g.karten.filter(k => k.r === r).map(k => dDef(k.id)).filter(Boolean)).slice(0, n));
  return [...karten, ...zauber.map(dZauberDef)];
}

// ===== Speicher, Deck =====
const dSpeicher = () => ({deck: [], siege: 0, niederlagen: 0, heute: {tag: "", belohnt: 0}, ...lsGet("duell", {})});
const dSpeichern = x => lsSet("duell", x);
function dVerfuegbar() {   // eigene Karten ab Selten: id -> Anzahl (max. 3)
  const s = gStand(), out = {};
  for (const k of g.karten) if (D_SELT.includes(k.r) && s.karten[k.id] > 0) out[k.id] = Math.min(D_MAX_KOPIEN, s.karten[k.id]);
  return out;
}
function dDeckPruefen(deck) {
  const anz = {}; for (const id of deck) anz[id] = (anz[id] || 0) + 1;
  const verf = dVerfuegbar(), monster = deck.filter(id => !id.startsWith("Z:")).length, zauber = deck.length - monster;
  const fehler = [];
  if (deck.length !== D_DECK) fehler.push(`${deck.length}/${D_DECK} Karten`);
  if (monster < D_MIN_MONSTER) fehler.push(`mindestens ${D_MIN_MONSTER} Monster`);
  if (zauber > D_MAX_ZAUBER) fehler.push(`höchstens ${D_MAX_ZAUBER} Zauber`);
  for (const [id, n] of Object.entries(anz)) if (id.startsWith("Z:") ? n > D_MAX_ZAUBER_KOPIEN : n > (verf[id] || 0)) fehler.push(`${dDefAus(id)?.titel || dDefAus(id)?.n || "Karte"} zu oft`);
  return fehler;
}
function dAutoDeck() {
  const verf = dVerfuegbar(), karten = [];
  for (const [id, n] of Object.entries(verf)) { const d = dDef(id); if (d) for (let i = 0; i < n; i++) karten.push(d); }
  karten.sort((a, b) => b.atk + b.lp / 2 - (a.atk + a.lp / 2));
  const monster = karten.slice(0, Math.min(12, karten.length)).map(d => d.id);
  const z = ["Z:stern", "Z:kralle", "Z:schild", "Z:einspruch", "Z:stern"].slice(0, Math.min(D_MAX_ZAUBER, D_DECK - monster.length));
  return [...monster, ...z].slice(0, D_DECK);
}
function dLeihDeck() { return dZufallsDeck({selten: 7, episch: 4, legendaer: 1}, ["stern", "kralle", "schild"]).map(d => d.id); }

// ===== Oberfläche =====
const dEl = {fenster: document.getElementById("duellFenster"), inhalt: document.getElementById("duellInhalt")};
const du = {modus: null, ich: 0, sicht: null, st: null, plan: {}, wahl: null, laeuft: false, tempo: 1, wartet: false, gegBereit: false, peer: null, conn: null, gegner: null, leih: false, deckWahl: [], filter: {r: "", q: ""}};
const dSchlaf = ms => new Promise(r => setTimeout(r, matchMedia("(prefers-reduced-motion: reduce)").matches ? Math.min(ms, 120) : ms / du.tempo));

function dKarteHTML(c, {mini = false, verdeckt = false, extra = ""} = {}) {
  if (verdeckt) return `<div class="dk verdeckt${mini ? " mini" : ""}"><span>B</span></div>`;
  const d = dDefAus(c.id); if (!d) return `<div class="dk leer"></div>`;
  if (d.art === "z") return `<div class="dk zauber${mini ? " mini" : ""} ${extra}" data-uid="${c.uid ?? ""}" data-id="${esc(d.id)}" title="${esc(d.n + " – " + d.t)}">
    <div class="dk-kopf"><span>ZAUBER</span><span class="dk-attr">${d.s}</span></div><div class="dk-sym">${d.s}</div><b class="dk-name">${esc(d.n)}</b><small class="dk-text">${esc(d.t)}</small></div>`;
  const a = D_ATTR[d.attr], atk = c.atk ?? d.atk, diff = atk - d.atk, hp = c.hp ?? d.leben;
  return `<div class="dk r-${d.r}${d.fx?.length ? " fx" : ""}${mini ? " mini" : ""}${c.schild ? " schild" : ""} ${extra}" data-uid="${c.uid ?? ""}" data-id="${esc(d.id)}" style="--ac:${a.c}" title="${esc(`${d.titel} · ${a.n} · ${D_TYPEN[d.typ].n} (${D_TYPEN[d.typ].e}) · Level ${d.lvl}${d.fxName ? ` · ✦ ${d.fxName}: ${dFxText(d).join(" ")}` : ""}`)}">
    <div class="dk-kopf"><span class="dk-lvl">${"★".repeat(Math.min(d.lvl, 10))}</span><span class="dk-attr" title="${a.n}">${a.s}</span></div>
    <div class="dk-bild">${d.bild ? `<img src="${esc(d.bild)}" alt="" draggable="false">` : ""}${c.panzer && d.typ === "maschine" ? '<i class="dk-panzer" title="Panzerung bereit">⛨</i>' : ""}</div>
    <b class="dk-name">${esc(d.titel)}</b>${d.fxName ? `<span class="dk-fxname">✦ ${esc(d.fxName)}</span>` : ""}
    <div class="dk-fuss"><span class="dk-hp${hp < d.leben ? " verletzt" : ""}" title="Leben">♥ ${hp}</span><span class="dk-atk${diff > 0 ? " hoch" : diff < 0 ? " runter" : ""}" title="Power">⚔ ${atk}</span></div></div>`;
}
// Stärke/Schwäche-Kreis: jedes Attribut schlägt das nächste
function dAttrGrafik(hervor) {
  const R0 = 62, M = 80, pos = i => { const w = -Math.PI / 2 + i * Math.PI / 3; return [M + R0 * Math.cos(w), M + R0 * Math.sin(w)]; };
  const hi = hervor ? D_ZYKLUS.indexOf(hervor) : -1, stark = hi >= 0 ? (hi + 1) % 6 : -1, schwach = hi >= 0 ? (hi + 5) % 6 : -1;
  const pfeile = D_ZYKLUS.map((_, i) => {
    const [x1, y1] = pos(i), [x2, y2] = pos((i + 1) % 6), k = .26;
    const ax = x1 + (x2 - x1) * k, ay = y1 + (y2 - y1) * k, bx = x2 - (x2 - x1) * k, by = y2 - (y2 - y1) * k;
    const cls = i === hi ? "stark" : (i + 1) % 6 === hi ? "schwach" : "";
    return `<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" class="${cls}" marker-end="url(#dlPfeil${cls ? "-" + cls : ""})"/>`;
  }).join("");
  const knoten = D_ZYKLUS.map((a, i) => { const [x, y] = pos(i), A = D_ATTR[a];
    const cls = i === hi ? "wahl" : i === stark ? "stark" : i === schwach ? "schwach" : "";
    return `<g class="${cls}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="17" fill="${A.c}33" stroke="${A.c}"/><text x="${x.toFixed(1)}" y="${(y + 5).toFixed(1)}" text-anchor="middle">${A.s}</text><title>${A.n}</title></g>`; }).join("");
  const mk = (id, f) => `<marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${f}"/></marker>`;
  return `<svg viewBox="0 0 160 160" class="dl-attr-svg" role="img" aria-label="Attribut-Kreis: ${D_ZYKLUS.map(a => D_ATTR[a].n).join(" schlägt ")} schlägt Feuer">
    <defs>${mk("dlPfeil", "#8890b0")}${mk("dlPfeil-stark", "#5ef08a")}${mk("dlPfeil-schwach", "#ff5a4a")}</defs>${pfeile}${knoten}</svg>
    <p class="dl-attr-text">${hi >= 0 ? `${D_ATTR_N(hervor)}<br><span class="g">▲ stark gegen ${D_ATTR_N(D_ZYKLUS[stark])}</span><br><span class="r">▼ schwach gegen ${D_ATTR_N(D_ZYKLUS[schwach])}</span>` : `Pfeil = schlägt<br><b>+${D_ATTR_BONUS} Power</b> im Kampf`}</p>`;
}
function dGrafikSetzen(c) { const el = document.getElementById("dlAttr"); if (el) el.innerHTML = dAttrGrafik(c && dDefAus(c.id)?.attr); }
function dDetailHTML(c) {
  const d = c && dDefAus(c.id); if (!d) return `<p class="dl-hilfe">Tippe eine Karte an, um sie zu sehen. Dann tippe einen freien Platz in deiner Reihe an.</p>`;
  if (d.art === "z") return `<b>${d.s} ${esc(d.n)}</b><span>Zauber · wirkt einmal in seinem Kanal</span><p>${esc(d.t)}</p>`;
  const a = D_ATTR[d.attr], t = D_TYPEN[d.typ];
  return `<b>${esc(d.titel)}</b><span>${R[d.r].n} · Level ${d.lvl} · ${t.n} · LP-Wert ${d.lp}</span>
    <p><span style="color:${a.c}">${a.s} ${a.n}</span> – stark gegen ${D_ATTR[D_ZYKLUS[(D_ZYKLUS.indexOf(d.attr) + 1) % 6]].s} ${D_ATTR[D_ZYKLUS[(D_ZYKLUS.indexOf(d.attr) + 1) % 6]].n}, schwach gegen ${D_ATTR[dSchwach(d.attr)].s} ${D_ATTR[dSchwach(d.attr)].n} (±${D_ATTR_BONUS})</p>
    <p><b>${t.e}:</b> ${esc(t.t)}</p>${d.fxName ? `<p class="dl-fx"><b>✦ ${esc(d.fxName)}:</b> ${esc(dFxText(d).join(" "))}</p>` : ""}<p>Power: <b>⚔ ${c.atk ?? d.atk}</b>${c.atk != null && c.atk !== d.atk ? ` (Basis ${d.atk})` : ""} · Leben: <b>♥ ${c.hp ?? d.leben}</b>${c.hp != null && c.hp < d.leben ? ` / ${d.leben}` : ""}</p>`;
}

async function duellOeffnen() {
  menuZu(); dEl.fenster.classList.add("offen"); document.body.style.overflow = "hidden";
  dEl.inhalt.innerHTML = '<p class="info" style="text-align:center">Lädt …</p>';
  await dDatenLaden();
  if (!du.laeuft) dStartZeigen();
}
function duellSchliessen() {
  if (du.laeuft && du.modus !== "ki" && !confirm("Fenster schließen? Das Duell bleibt gespeichert – über „Weiterspielen“ geht es weiter, solange dein Gegner noch da ist.")) return;
  dVerbindungTrennen(); du.laeuft = false;
  dEl.fenster.classList.remove("offen"); document.body.style.overflow = "";
}
dEl.fenster.querySelector("[data-schliessen]").addEventListener("click", duellSchliessen);
document.addEventListener("keydown", e => { if (e.key === "Escape" && dEl.fenster.classList.contains("offen") && !du.laeuft) duellSchliessen(); });
menu.addEventListener("click", e => { if (e.target.closest("[data-duell]")) duellOeffnen(); });

function dAktuellesDeck() {
  const sp = dSpeicher();
  if (du.leih || dDeckPruefen(sp.deck).length) return {ids: du.leihDeck || (du.leihDeck = dLeihDeck()), leih: true};
  return {ids: sp.deck, leih: false};
}
function dStartZeigen(nachricht) {
  du.laeuft = false; du.modus = null; du.fortsetzen = false; clearInterval(du.neuTimer); du.getrennt = false;
  const live = dLiveGespeichert();
  const sp = dSpeicher(), fehler = dDeckPruefen(sp.deck), eigen = !fehler.length;
  const verf = dVerfuegbar(), nVerf = Object.values(verf).reduce((a, n) => a + n, 0);
  const heute = new Date().toLocaleDateString("de-DE"), belohnt = sp.heute.tag === heute ? sp.heute.belohnt : 0;
  dEl.inhalt.innerHTML = `<div class="dl-start">
    ${nachricht ? `<div class="dl-meldung">${nachricht}</div>` : ""}
    ${live ? `<section class="dl-box dl-weiter"><h3>Laufendes Live-Duell</h3><p>Du hast noch ein Duell in Raum <b>${esc(live.code)}</b> offen${live.rolle === "host" ? "" : " (als Gast)"}. Ist dein Gegner auch noch da, geht es genau dort weiter.</p>
      <div class="dl-knoepfe"><button type="button" class="dl-knopf gelb" id="dlWeiter">Weiterspielen</button><button type="button" class="dl-knopf grau" id="dlVerwerfen">Verwerfen</button></div></section>` : ""}
    <section class="dl-box"><h3>Dein Deck</h3>
      ${eigen ? `<p>✓ Eigenes Deck mit ${D_DECK} Karten bereit.</p>` : `<p>${nVerf < D_MIN_MONSTER ? `Du hast erst <b>${nVerf}</b> Karten ab „Selten“ – für ein eigenes Deck brauchst du mindestens ${D_MIN_MONSTER}. Bis dahin spielst du mit einem <b>Leihdeck</b>.` : `Dein Deck ist noch nicht fertig (${esc(fehler.join(", "))}). Bis dahin spielst du mit einem <b>Leihdeck</b>.`}</p>`}
      ${eigen ? `<label class="dl-check"><input type="checkbox" id="dlLeih"${du.leih ? " checked" : ""}> Stattdessen Leihdeck benutzen</label>` : ""}
      <div class="dl-knoepfe"><button type="button" class="dl-knopf" id="dlDeck">Deck bauen</button></div>
      <p class="dl-klein">Jede Gacha-Karte ab <b>Selten</b> ist eine Spielkarte. Siege: ${sp.siege} · Niederlagen: ${sp.niederlagen} · Belohnte Siege heute: ${belohnt}/5</p></section>
    <section class="dl-box"><h3>Gegen die KI</h3><div class="dl-gegner">${D_GEGNER.map((x, i) => `<button type="button" class="dl-gegner-knopf" data-ki="${i}">
      <img src="${esc(x.bild)}" alt="" onerror="this.src='katze.png'"><b>${esc(x.name)}</b><small>${x.titel}${x.lohn ? ` · Sieg +${x.lohn} ✨` : " · Übung"}</small></button>`).join("")}</div></section>
    <section class="dl-box"><h3>Live gegen Freunde</h3>
      <p class="dl-klein">Beide müssen gleichzeitig auf der Seite sein. Einer erstellt einen Raum und schickt den Code, der andere tritt bei. Der Sieger bekommt +20 ✨.</p>
      <div class="dl-knoepfe"><button type="button" class="dl-knopf" id="dlHost">Raum erstellen</button></div>
      <div class="dl-zeile"><input id="dlCode" maxlength="6" placeholder="CODE" autocomplete="off" aria-label="Raumcode"><button type="button" class="dl-knopf" id="dlBeitreten">Beitreten</button></div></section>
    <section class="dl-box dl-wiki"><h3>📖 Fähigkeiten-Wiki</h3><p class="dl-klein">Alle Effekte, Typen und Zauber mit kleiner Vorschau – auch die von Karten, die du noch nicht hast.</p>
      <div class="dl-knoepfe"><button type="button" class="dl-knopf" data-wiki="duell">Wiki öffnen</button></div></section>
    <details class="dl-box dl-regeln"><summary>So wird gespielt</summary>
      <p><b>Ziel:</b> Bring die Lebenspunkte (LP) des Gegners auf 0. Deine LP sind die Summe der LP-Werte aller Monster in deinem Deck.</p>
      <p><b>Runde:</b> Du hast 3 Handkarten. Lege Monster und Zauber auf freie Plätze in deinen 3 Kanälen, dann drück <b>BAM!</b> Dein Gegner legt gleichzeitig. Danach wirkt alles von links nach rechts: erst Zauber, dann Kämpfe. Am Ende ziehst du wieder auf 3 Karten.</p>
      <p><b>Kampf:</b> Jedes Monster hat Power (⚔) und Leben (♥). Stehen sich zwei Monster gegenüber, treffen sie sich gleichzeitig: Jedes verliert so viel ♥, wie das andere ⚔ hat. Bei 0 ♥ ist es zerstört. Der Schaden bleibt – ein angeschlagenes Monster heilt nur durch Zauber oder Effekte. Ein Monster ohne Gegenüber greift direkt an und zieht seine volle Power von deinen LP ab. Kämpfe zwischen Monstern kosten keine LP.</p>
      <p><b>Attribute:</b> ${D_ZYKLUS.map(a => `${D_ATTR[a].s}`).join(" → ")} → ${D_ATTR.feuer.s} – jedes schlägt das nächste und bekommt im Kampf +${D_ATTR_BONUS} Power.</p>
      <p><b>Typen:</b> ${Object.values(D_TYPEN).map(t => `<b>${t.n}</b> (${t.e}): ${esc(t.t)}`).join("<br>")}</p>
      <p><b>Deck:</b> ${D_DECK} Karten, mindestens ${D_MIN_MONSTER} Monster, höchstens ${D_MAX_ZAUBER} Zauber. Nach ${D_RUNDEN} Runden gewinnt, wer mehr LP hat. Einmal pro Duell darfst du deine Hand neu mischen.</p></details>
  </div>`;
  document.getElementById("dlWeiter")?.addEventListener("click", dFortsetzen);
  document.getElementById("dlVerwerfen")?.addEventListener("click", () => { lsSet("duellLive", null); dStartZeigen(); });
  document.getElementById("dlDeck").addEventListener("click", () => { du.deckWahl = [...(dSpeicher().deck || [])]; dDeckZeigen(); });
  document.getElementById("dlLeih")?.addEventListener("change", e => { du.leih = e.target.checked; });
  dEl.inhalt.querySelectorAll("[data-ki]").forEach(b => b.addEventListener("click", () => dKiStarten(+b.dataset.ki)));
  document.getElementById("dlHost").addEventListener("click", dHosten);
  const code = document.getElementById("dlCode");
  code.addEventListener("input", () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); });
  document.getElementById("dlBeitreten").addEventListener("click", () => code.value.length >= 4 ? dBeitreten(code.value) : code.focus());
}

// ----- Deckbau -----
function dDeckZeigen() {
  const deck = du.deckWahl, verf = dVerfuegbar(), anz = {};
  dBilderVorladen(Object.keys(verf));
  for (const id of deck) anz[id] = (anz[id] || 0) + 1;
  const fehler = dDeckPruefen(deck), f = du.filter;
  let liste = Object.keys(verf).map(dDef).filter(Boolean)
    .filter(d => (!f.r || d.r === f.r) && (!f.q || d.titel.toLowerCase().includes(f.q.toLowerCase())))
    .sort((a, b) => D_SELT.indexOf(b.r) - D_SELT.indexOf(a.r) || b.atk - a.atk);
  liste = dSortFilter(liste, f);
  const sortiert = [...deck].sort((a, b) => (a.startsWith("Z:") - b.startsWith("Z:")) || (dDefAus(b).atk || 0) - (dDefAus(a).atk || 0));
  dEl.inhalt.innerHTML = `<div class="dl-deckbau">
    <section class="dl-box"><h3>Dein Deck <span class="${fehler.length ? "rot" : "gruen"}">${deck.length}/${D_DECK}</span></h3>
      <p class="dl-klein">${fehler.length ? "Noch nicht spielbereit: " + esc(fehler.join(" · ")) : "✓ Spielbereit!"} · Monster: ${deck.filter(x => !x.startsWith("Z:")).length} · Zauber: ${deck.filter(x => x.startsWith("Z:")).length} · Start-LP: ${deck.map(dDefAus).filter(d => d?.art === "m").reduce((a, d) => a + d.lp, 0)}</p>
      <div class="dl-reihe" id="dlDeckListe">${sortiert.map((id, i) => `<button type="button" class="dl-mini" data-raus="${esc(id)}" aria-label="${esc(dDefAus(id).titel || dDefAus(id).n)} entfernen">${dKarteHTML({id}, {mini: true})}</button>`).join("") || '<p class="dl-klein">Noch leer – tipp unten Karten an.</p>'}</div>
      <div class="dl-knoepfe"><button type="button" class="dl-knopf gelb" id="dlFertig"${fehler.length ? " disabled" : ""}>Speichern</button><button type="button" class="dl-knopf" id="dlAuto">Automatisch füllen</button><button type="button" class="dl-knopf grau" id="dlLeeren">Leeren</button><button type="button" class="dl-knopf grau" id="dlZurueck">Zurück</button></div></section>
    <section class="dl-box"><h3>Zauber <small>(höchstens ${D_MAX_ZAUBER}, je ${D_MAX_ZAUBER_KOPIEN}×)</small></h3>
      <div class="dl-reihe">${Object.keys(D_ZAUBER).map(z => `<button type="button" class="dl-mini" data-rein="Z:${z}" ${(anz["Z:" + z] || 0) >= D_MAX_ZAUBER_KOPIEN || deck.length >= D_DECK ? "disabled" : ""}>${dKarteHTML({id: "Z:" + z}, {mini: true})}</button>`).join("")}</div></section>
    <section class="dl-box"><h3>Deine Karten ab Selten</h3>
      <div class="dl-filter"><select id="dlR" aria-label="Seltenheit"><option value="">Alle</option>${D_SELT.map(r => `<option value="${r}"${f.r === r ? " selected" : ""}>${R[r].n}</option>`).join("")}</select>
        ${dFilterHTML(f, "dlf")}<input id="dlQ" placeholder="Suchen …" value="${esc(f.q)}" aria-label="Karte suchen"></div>
      <div class="dl-reihe dl-sammlung">${liste.map(d => { const rest = verf[d.id] - (anz[d.id] || 0);
        return `<button type="button" class="dl-mini" data-rein="${esc(d.id)}" ${rest <= 0 || deck.length >= D_DECK ? "disabled" : ""}>${dKarteHTML({id: d.id}, {mini: true})}<span class="dl-anz">${rest}×</span></button>`; }).join("") || '<p class="dl-klein">Keine passenden Karten. Öffne Booster im Babachu-Gacha!</p>'}</div></section>
    <div class="dl-detail" id="dlDetail">${dDetailHTML(null)}</div></div>`;
  const neu = () => { const q = document.getElementById("dlQ"), pos = q.selectionStart, fokus = document.activeElement === q; dDeckZeigen(); if (fokus) { const n = document.getElementById("dlQ"); n.focus(); n.setSelectionRange(pos, pos); } };
  dEl.inhalt.querySelectorAll("[data-rein]").forEach(b => b.addEventListener("click", () => { if (deck.length < D_DECK) { deck.push(b.dataset.rein); neu(); } }));
  dEl.inhalt.querySelectorAll("[data-raus]").forEach(b => b.addEventListener("click", () => { deck.splice(deck.indexOf(b.dataset.raus), 1); neu(); }));
  dEl.inhalt.querySelectorAll(".dl-mini").forEach(b => b.addEventListener("mouseenter", () => { document.getElementById("dlDetail").innerHTML = dDetailHTML({id: b.dataset.rein || b.dataset.raus}); }));
  document.getElementById("dlR").addEventListener("change", e => { f.r = e.target.value; neu(); });
  ["dlfTyp", "dlfAttr", "dlfFx", "dlfSort"].forEach(id => document.getElementById(id).addEventListener("change", () => { Object.assign(f, dFilterLesen("dlf")); neu(); }));
  dEl.inhalt.querySelectorAll(".dl-mini").forEach(b => b.addEventListener("focus", () => { document.getElementById("dlDetail").innerHTML = dDetailHTML({id: b.dataset.rein || b.dataset.raus}); }));
  document.getElementById("dlQ").addEventListener("input", e => { f.q = e.target.value; neu(); });
  document.getElementById("dlAuto").addEventListener("click", () => { du.deckWahl = dAutoDeck(); dDeckZeigen(); });
  document.getElementById("dlLeeren").addEventListener("click", () => { du.deckWahl = []; dDeckZeigen(); });
  document.getElementById("dlZurueck").addEventListener("click", () => dStartZeigen());
  document.getElementById("dlFertig").addEventListener("click", () => { const sp = dSpeicher(); sp.deck = [...deck]; dSpeichern(sp); du.leih = false; dStartZeigen("✓ Deck gespeichert."); });
}

// ----- Spiel gegen KI -----
const dMeinBild = () => typeof fStand === "function" ? (fStand().bild || null) : null;
const dBild = (b, name) => typeof pbHTML === "function" ? pbHTML(typeof pbPruefen === "function" ? pbPruefen(b) : null, 34, name) : "";
function dKiStarten(i) {
  const x = D_GEGNER[i], {ids, leih} = dAktuellesDeck();
  du.modus = "ki"; du.ich = 0; du.gegner = x; du.leihAktiv = leih;
  du.st = dNeuesSpiel([{name: (lsGet("gachaName", "") || "Du").slice(0, 20), bild: dMeinBild(), karten: ids.map(dDefAus).filter(Boolean)}, {name: x.name, bild: {url: x.bild}, karten: dZufallsDeck(x.mix, x.zauber)}]);
  dSpielBeginnen(dSicht(du.st, 0));
}
// Alle Kartenbilder einmal vorladen und im Speicher behalten -> kein Flackern beim Neuzeichnen
const dBildCache = new Map();
function dBilderVorladen(ids) {
  for (const id of ids) {
    const b = dDefAus(id)?.bild; if (!b || dBildCache.has(b)) continue;
    const img = new Image(); img.src = b; img.decode?.().catch(() => {}); dBildCache.set(b, img);
  }
}
function dSpielBeginnen(sicht) {
  if (du.st) dBilderVorladen(du.st.p.flatMap(s => [...s.deck, ...s.hand].map(c => c.def.id)));
  dBilderVorladen([...sicht.ich.hand, ...sicht.ich.m, ...sicht.geg.m].filter(Boolean).map(c => c.id));
  if (du.modus === "gast") dBilderVorladen(dAktuellesDeck().ids);
  du.laeuft = true; du.sicht = sicht; du.plan = {}; du.wahl = null; du.wartet = false; du.gegBereit = false;
  dBrettZeigen(); dLog(`Das Duell beginnt! ${esc(sicht.ich.name)} (${sicht.ich.lp} LP) gegen ${esc(sicht.geg.name)} (${sicht.geg.lp} LP).`);
}

// ----- Spielfeld -----
function dBrettZeigen() {
  const s = du.sicht, ich = s.ich, geg = s.geg;
  const geplant = new Set(Object.values(du.plan));
  const lpBalken = x => `<div class="dl-lp"><div class="dl-lp-zahl" data-lp>${x.lp}</div><div class="dl-lp-balken"><i style="width:${Math.max(0, Math.min(100, x.lp / x.lpStart * 100))}%"></i></div></div>`;
  const platz = (wer, art, ch) => {
    const x = wer === "ich" ? ich : geg, c = x[art][ch], slot = art + ch;
    let inhalt = c ? dKarteHTML(c) : "", klasse = "";
    if (wer === "ich" && !c && du.plan[slot]) { inhalt = dKarteHTML(ich.hand.find(h => h.uid === du.plan[slot]), {extra: "geplant"}); klasse = " geplant"; }
    const frei = wer === "ich" && !c && !s.ende && !du.wartet;
    const passt = frei && du.wahl && ich.hand.find(h => h.uid === du.wahl)?.art === art && !du.plan[slot];
    return `<div class="dl-platz ${art === "m" ? "monster" : "zauberplatz"}${klasse}${passt ? " ziel" : ""}" data-wer="${wer}" data-slot="${slot}"${passt || klasse ? ' tabindex="0" role="button"' : ""} aria-label="${wer === "ich" ? "Dein" : "Gegnerischer"} ${art === "m" ? "Monsterplatz" : "Zauberplatz"} ${ch + 1}">${inhalt || `<span class="dl-platz-leer">${art === "m" ? "⚔" : "✦"}</span>`}</div>`;
  };
  const gewaehlt = du.wahl ? ich.hand.find(c => c.uid === du.wahl) : null;
  dEl.inhalt.innerHTML = `<div class="dl-spielbereich"><aside class="dl-seite" aria-label="Stärken und Schwächen"><h4>Attribute</h4><div id="dlAttr">${dAttrGrafik(gewaehlt && dDefAus(gewaehlt.id)?.attr)}</div></aside><div class="dl-brett${du.wartet ? " wartet" : ""}">
    <div class="dl-spieler geg">${dBild(geg.bild, geg.name)}<b>${esc(geg.name)}</b>${lpBalken(geg)}<div class="dl-stapel"><span title="Handkarten">✋ ${geg.hand}</span><span title="Deck">🂠 ${geg.deck}</span><span title="Friedhof">🪦 ${geg.grab}</span></div>
      <span class="dl-bereit${du.gegBereit ? " an" : ""}">${s.ende || du.modus === "ki" ? "" : du.gegBereit ? "✓ BAM gedrückt" : "überlegt …"}</span></div>
    <div class="dl-feld geg"><div class="dl-reihe3">${[0, 1, 2].map(ch => platz("geg", "z", ch)).join("")}</div><div class="dl-reihe3">${[0, 1, 2].map(ch => platz("geg", "m", ch)).join("")}</div></div>
    <div class="dl-mitte"><span class="dl-runde">Runde ${Math.min(s.runde, D_RUNDEN)}/${D_RUNDEN}</span><div class="dl-log" id="dlLog" role="status" aria-live="polite"></div>
      <button type="button" class="dl-bam" id="dlBam"${du.wartet || s.ende ? " disabled" : ""}>${du.wartet ? "Warte …" : "BAM!"}</button></div>
    <div class="dl-feld ich"><div class="dl-reihe3">${[0, 1, 2].map(ch => platz("ich", "m", ch)).join("")}</div><div class="dl-reihe3">${[0, 1, 2].map(ch => platz("ich", "z", ch)).join("")}</div></div>
    <div class="dl-spieler ich">${dBild(ich.bild, ich.name)}<b>${esc(ich.name)}</b>${lpBalken(ich)}<div class="dl-stapel"><span title="Deck">🂠 ${ich.deck}</span><span title="Friedhof">🪦 ${ich.grab}</span></div></div>
    <div class="dl-hand">${ich.hand.filter(c => !geplant.has(c.uid)).map(c => `<button type="button" class="dl-handkarte${du.wahl === c.uid ? " gewaehlt" : ""}" data-hand="${c.uid}" aria-pressed="${du.wahl === c.uid}"${du.wartet || s.ende ? " disabled" : ""}>${dKarteHTML(c)}</button>`).join("") || '<p class="dl-klein">Keine Handkarten.</p>'}</div>
    <div class="dl-unten"><div class="dl-detail" id="dlDetail">${dDetailHTML(du.wahl ? ich.hand.find(c => c.uid === du.wahl) : null)}</div>
      <div class="dl-knoepfe"><button type="button" class="dl-knopf grau" id="dlMischen"${!ich.mischen || du.wartet || s.ende || Object.keys(du.plan).length ? " disabled" : ""}>Hand neu mischen (${ich.mischen}×)</button>
        <button type="button" class="dl-knopf grau" id="dlTempo">Tempo ${du.tempo}×</button><button type="button" class="dl-knopf rot" id="dlAufgeben"${s.ende ? " disabled" : ""}>Aufgeben</button></div></div></div></div>`;
  dLog(du.letzterLog || "");
  if (du.getrennt) dTrennBanner();
  dEl.inhalt.querySelectorAll("[data-hand]").forEach(b => b.addEventListener("click", () => { const uid = +b.dataset.hand; du.wahl = du.wahl === uid ? null : uid; dBrettZeigen(); }));
  dEl.inhalt.querySelectorAll(".dl-platz").forEach(p => {
    const los = () => {
      const slot = p.dataset.slot;
      if (p.dataset.wer === "ich" && du.plan[slot]) { delete du.plan[slot]; dBrettZeigen(); return; }
      if (p.classList.contains("ziel")) { du.plan[slot] = du.wahl; du.wahl = null; dBrettZeigen(); return; }
      const uid = p.querySelector(".dk")?.dataset.uid, c = uid && [...ich.m, ...ich.z, ...geg.m, ...geg.z].find(x => x && x.uid === +uid);
      if (c) { document.getElementById("dlDetail").innerHTML = dDetailHTML(c); dGrafikSetzen(c); }
    };
    p.addEventListener("click", los); p.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); los(); } });
  });
  document.getElementById("dlBam").addEventListener("click", dBam);
  document.getElementById("dlMischen").addEventListener("click", dHandMischen);
  document.getElementById("dlTempo").addEventListener("click", () => { du.tempo = du.tempo === 1 ? 2 : du.tempo === 2 ? 4 : 1; dBrettZeigen(); });
  document.getElementById("dlAufgeben").addEventListener("click", () => { if (confirm("Wirklich aufgeben?")) dAufgeben(); });
}
function dLog(text) { du.letzterLog = text; const l = document.getElementById("dlLog"); if (l) l.innerHTML = text; }
const dZugAusPlan = () => Object.entries(du.plan).map(([slot, uid]) => ({uid, slot}));

function dHandMischen() {
  if (du.modus === "gast") { du.conn?.send({t: "mischen"}); return; }
  if (dMischen(du.st, du.ich)) { du.sicht = dSicht(du.st, du.ich); du.wahl = null; dBrettZeigen(); dLog("Hand neu gemischt."); dSenden(); }
}
async function dBam() {
  if (du.wartet || du.sicht.ende) return;
  const zug = dZugAusPlan();
  du.wartet = true; dBrettZeigen();
  if (du.gegBereit) { const b = dEl.inhalt.querySelector(".dl-bereit"); if (b) { b.classList.add("an"); b.textContent = "✓ BAM gedrückt"; } }
  if (du.modus === "ki") {
    const ev = dAufloesen(du.st, [zug, dKiZug(du.st, 1, du.gegner.stufe)]);
    await dAbspielen(ev, dSicht(du.st, 0));
  } else if (du.modus === "host") {
    du.zuege[0] = zug; if (du.conn?.open) du.conn.send({t: "bereit"}); dLiveSichern();
    if (du.zuege[1]) await dHostAufloesen();
    else dLog("Warte auf deinen Gegner …");
  } else if (du.modus === "gast") {
    if (du.conn?.open) du.conn.send({t: "zug", zug}); dLog("Warte auf deinen Gegner …");
  }
}
// Ereignisse nacheinander zeigen
async function dAbspielen(ev, neueSicht) {
  const ich = du.ich, wer = p => p === ich ? "ich" : "geg";
  const platz = (p, slot) => dEl.inhalt.querySelector(`.dl-platz[data-wer="${wer(p)}"][data-slot="${slot}"]`);
  const schweb = (el, text, klasse) => { if (!el) return; const s = document.createElement("span"); s.className = "dl-zahl " + (klasse || ""); s.textContent = text; el.appendChild(s); setTimeout(() => s.remove(), 1400 / du.tempo); };
  const lpEl = p => dEl.inhalt.querySelector(`.dl-spieler.${wer(p)}`);
  du.plan = {}; du.wahl = null; du.animiert = true; du.gegBereit = false;
  // Gelegte Karten des Gegners aufdecken (eigene liegen schon)
  dBilderVorladen(ev.filter(e => e.t === "lege").map(e => e.karte.id));
  for (const e of ev.filter(e => e.t === "lege")) {
    const x = e.p === ich ? du.sicht.ich : du.sicht.geg, ch = +e.slot[1];
    x[e.slot[0]][ch] = e.karte;
    if (e.p === ich) x.hand = x.hand.filter(h => h.uid !== e.karte.uid); else x.hand = Math.max(0, x.hand - 1);
  }
  dBrettZeigen();
  dEl.inhalt.querySelector(".dl-brett").classList.add("wartet");
  for (const e of ev) {
    if (e.t === "lege") { if (e.p !== ich) { platz(e.p, e.slot)?.classList.add("aufdecken"); } continue; }
    if (e.t === "bam") { dLog(`<b>BAM!</b> Runde ${e.runde}`); dEl.inhalt.querySelector(".dl-mitte")?.classList.add("knall"); await dSchlaf(650); dEl.inhalt.querySelector(".dl-mitte")?.classList.remove("knall"); continue; }
    if (e.t === "text") { dLog(esc(e.s)); await dSchlaf(700); continue; }
    if (e.t === "effekt") { const el = platz(e.p, "m" + e.ch); el?.classList.add("leuchten"); schweb(el, e.text, "effekt"); dLog(`${wer(e.p) === "ich" ? "Dein" : "Gegnerisches"} Monster: ${esc(e.text)}`); await dSchlaf(650); el?.classList.remove("leuchten"); continue; }
    if (e.t === "zauber") {
      const el = platz(e.p, "z" + e.ch), z = D_ZAUBER[e.id]; el?.classList.add("wirkt");
      dLog(`${wer(e.p) === "ich" ? "Dein" : "Gegnerischer"} Zauber: <b>${z.s} ${esc(z.n)}</b>`);
      if (e.id === "einspruch" && document.body.dataset.design === "aa") try { aaRuf(...AA_RUFE[0]); } catch {}
      await dSchlaf(800); el?.classList.remove("wirkt"); continue;
    }
    if (e.t === "aufgehoben") { const el = platz(e.p, "z" + e.ch); el?.classList.add("zerstoert"); schweb(el, "Aufgehoben!", "minus"); await dSchlaf(600); continue; }
    if (e.t === "power") {
      const el = platz(e.p, "m" + e.ch); schweb(el, (e.n > 0 ? "+" : "") + e.n, e.n > 0 ? "plus" : "minus");
      const a = el?.querySelector(".dk-atk"); if (a) { a.textContent = "⚔ " + e.atk; a.classList.add(e.n > 0 ? "hoch" : "runter"); }
      await dSchlaf(550); continue;
    }
    if (e.t === "geschuetzt") { const el = platz(e.p, "m" + e.ch); el?.classList.add("geschuetzt"); schweb(el, e.text + "!", "effekt"); await dSchlaf(700); el?.classList.remove("geschuetzt"); continue; }
    if (e.t === "kampf") {
      const a = platz(ich, "m" + e.ch), b = platz(1 - ich, "m" + e.ch), [pi, pg] = ich === 0 ? [e.pa, e.pb] : [e.pb, e.pa], [bi, bg] = ich === 0 ? e.bonus : [e.bonus[1], e.bonus[0]];
      a?.classList.add("angriff-hoch"); b?.classList.add("angriff-runter");
      dLog(`Kampf in Kanal ${e.ch + 1}: du triffst mit <b>⚔ ${pi}</b>${bi ? ` <small>(+${bi})</small>` : ""}, der Gegner mit <b>⚔ ${pg}</b>${bg ? ` <small>(+${bg})</small>` : ""}`);
      await dSchlaf(750); a?.classList.remove("angriff-hoch"); b?.classList.remove("angriff-runter"); continue;
    }
    if (e.t === "treffer" || e.t === "heilung") {
      const el = platz(e.p, "m" + e.ch); schweb(el, (e.t === "treffer" ? "−" : "+") + e.n + " ♥", e.t === "treffer" ? "minus" : "plus");
      const h = el?.querySelector(".dk-hp"); if (h) { h.textContent = "♥ " + e.hp; h.classList.toggle("verletzt", e.t === "treffer" || h.classList.contains("verletzt")); }
      if (e.t === "treffer") { el?.classList.add("getroffen"); setTimeout(() => el?.classList.remove("getroffen"), 350); }
      await dSchlaf(550); continue;
    }
    if (e.t === "zerstoert") { platz(e.p, "m" + e.ch)?.classList.add("zerstoert"); await dSchlaf(500); continue; }
    if (e.t === "direkt") { const el = platz(e.p, "m" + e.ch); el?.classList.add(e.p === ich ? "angriff-hoch" : "angriff-runter", "direkt"); dLog(`Direkter Angriff in Kanal ${e.ch + 1}: <b>${e.n}</b>!`); await dSchlaf(650); el?.classList.remove("angriff-hoch", "angriff-runter", "direkt"); continue; }
    if (e.t === "lp") {
      const el = lpEl(e.p); schweb(el, (e.n > 0 ? "+" : "") + e.n, e.n > 0 ? "plus gross" : "minus gross");
      const z = el?.querySelector("[data-lp]"); if (z) z.textContent = e.lp;
      const x = e.p === ich ? du.sicht.ich : du.sicht.geg; x.lp = e.lp;
      const bal = el?.querySelector(".dl-lp-balken i"); if (bal) bal.style.width = Math.max(0, Math.min(100, e.lp / x.lpStart * 100)) + "%";
      if (e.n < 0) { el?.classList.add("treffer"); setTimeout(() => el?.classList.remove("treffer"), 400); }
      await dSchlaf(500); continue;
    }
  }
  du.sicht = neueSicht; du.wartet = false; du.animiert = false; du.gegBereit = !!du.gegBereitSpaeter; du.gegBereitSpaeter = false;
  dBrettZeigen(); dLog(`Runde ${Math.min(neueSicht.runde, D_RUNDEN)} – leg deine Karten und drück BAM!`);
  if (neueSicht.ende) { await dSchlaf(500); dEndeZeigen(neueSicht.ende); }
}
function dEndeZeigen(ende, aufgegeben) {
  if (du.modus === "host" || du.modus === "gast") lsSet("duellLive", null);
  du.laeuft = false; clearInterval(du.neuTimer); du.getrennt = false; dTrennBanner();
  const ichSieg = ende.sieger === du.ich, unent = ende.sieger === -1;
  if ((du.modus === "host" || du.modus === "gast") && du.pid && typeof kontoErgebnis === "function") { kontoErgebnis("duell", du.pid, du.konten?.[1 - du.ich], unent ? 0.5 : ichSieg ? 1 : 0); du.pid = null; }
  const sp = dSpeicher(), heute = new Date().toLocaleDateString("de-DE");
  if (sp.heute.tag !== heute) sp.heute = {tag: heute, belohnt: 0};
  let lohn = 0;
  if (ichSieg) { sp.siege++; const moegl = du.modus === "ki" ? du.gegner.lohn : 20; if (moegl && sp.heute.belohnt < 5) { lohn = moegl; sp.heute.belohnt++; } }
  else if (!unent) sp.niederlagen++;
  dSpeichern(sp);
  if (lohn) { const st = gStand(); st.staub += lohn; gSpeichern(st); try { gLeisteZeigen(); } catch {} }
  if (typeof erfolgSerie === "function") erfolgSerie("duell", ichSieg);
  if (typeof aufgabeMelden === "function") { aufgabeMelden("duell", 1, {live: du.modus !== "ki", liveSieg: ichSieg && du.modus !== "ki", richter: ichSieg && du.modus === "ki" && du.gegner?.stufe === 2}); if (ichSieg) aufgabeMelden("duellSieg", 1); }
  const box = document.createElement("div");
  box.className = "dl-ende" + (ichSieg ? " sieg" : "");
  box.innerHTML = `<div class="dl-ende-box"><div class="dl-ende-titel">${unent ? "UNENTSCHIEDEN" : ichSieg ? "SIEG!" : "NIEDERLAGE"}</div>
    <p>${aufgegeben ? (ichSieg ? "Dein Gegner hat aufgegeben." : "Du hast aufgegeben.") : ende.grund === "zeit" ? `Nach ${D_RUNDEN} Runden entscheiden die LP.` : ichSieg ? "Die LP deines Gegners sind auf 0!" : unent ? "Beide gleichzeitig auf 0!" : "Deine LP sind auf 0."}</p>
    ${lohn ? `<p class="dl-lohn">+${lohn} ✨ Sternenstaub</p>` : ichSieg && (du.modus !== "ki" || du.gegner.lohn) ? '<p class="dl-klein">Heute gibt es keine Belohnung mehr (5 belohnte Siege pro Tag).</p>' : ""}
    <div class="dl-knoepfe">${du.modus === "ki" ? `<button type="button" class="dl-knopf gelb" id="dlNochmal">Nochmal</button>` : ""}<button type="button" class="dl-knopf" id="dlMenue">Zum Duell-Menü</button></div></div>`;
  dEl.inhalt.querySelector(".dl-brett")?.appendChild(box);
  document.getElementById("dlNochmal")?.addEventListener("click", () => dKiStarten(D_GEGNER.indexOf(du.gegner)));
  document.getElementById("dlMenue").addEventListener("click", () => { dVerbindungTrennen(); dStartZeigen(); });
}
function dAufgeben() {
  if (du.modus === "ki") { du.st.ende = {sieger: 1, grund: "aufgabe"}; du.sicht.ende = du.st.ende; dBrettZeigen(); dEndeZeigen(du.st.ende, true); return; }
  du.conn?.send({t: "aufgabe"});
  const ende = {sieger: 1 - du.ich, grund: "aufgabe"}; du.sicht.ende = ende; dBrettZeigen(); dEndeZeigen(ende, true);
}

// ===== Live-Duelle (PeerJS: direkte Verbindung zwischen zwei Browsern) =====
// Der Host rechnet das Spiel, der Gast schickt nur seine Züge.
const D_PEER_PREFIX = "babachu38-duell-";
let dPeerLadung = null;
function dPeerLaden() {   // PeerJS holen und mit dem Umweg über Supabase umhüllen (netz.js)
  if (window.Peer?.netz) return Promise.resolve();
  const skript = url => new Promise((ok, fehler) => { const s = document.createElement("script"); s.src = url; s.onload = ok; s.onerror = () => { s.remove(); fehler(new Error("PeerJS konnte nicht geladen werden")); }; document.head.append(s); });
  return dPeerLadung ??= skript("js/lib/peerjs.min.js?v=1.5.5").catch(() => skript("https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js"))
    .then(() => { window.Peer = netzPeer(window.Peer); }, e => { if (typeof kontoAktiv !== "function" || !kontoAktiv()) throw e; window.Peer = netzPeer(null); })   // PeerJS gesperrt: dann nur über Supabase
    .catch(e => { dPeerLadung = null; throw e; });
}
function dVerbindungTrennen() { clearInterval(du.neuTimer); du.getrennt = false; du.fortsetzen = false; try { du.conn?.close(); } catch {} try { du.peer?.destroy(); } catch {} du.conn = null; du.peer = null; }
function dWarteZeigen(html) {
  dEl.inhalt.innerHTML = `<div class="dl-start"><section class="dl-box dl-warte">${html}<div class="dl-knoepfe"><button type="button" class="dl-knopf grau" id="dlAbbruch">Abbrechen</button></div></section></div>`;
  document.getElementById("dlAbbruch").addEventListener("click", () => { if (du.fortsetzen) lsSet("duellLive", null); dVerbindungTrennen(); dStartZeigen(); });
}
const dCodeNeu = () => Array.from({length: 5}, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");

// ----- Laufendes Live-Duell sichern: bei Verbindungsabbruch oder Neuladen geht es weiter -----
const D_LIVE_MAX = 30 * 60000;
function dLiveSichern() {
  if (du.modus !== "host" && du.modus !== "gast") return;
  if (!du.laeuft || du.sicht?.ende || du.st?.ende) { lsSet("duellLive", null); return; }
  const x = {code: du.code, rolle: du.modus, zeit: Date.now(), pid: du.pid || null, konten: du.konten || null};
  if (du.modus === "host") Object.assign(x, {st: JSON.parse(JSON.stringify(du.st, (k, v) => k === "def" && v && typeof v === "object" ? {id: v.id} : v)), zuege: du.zuege, leih: !!du.leihAktiv});
  lsSet("duellLive", x);
}
const dLiveGespeichert = () => { const x = lsGet("duellLive", null); return x && typeof x.code === "string" && Date.now() - x.zeit < D_LIVE_MAX && (x.rolle === "gast" || (x.rolle === "host" && x.st)) ? x : null; };
function dStandLaden(st) {   // gespeicherten Stand wieder mit den Kartendaten verbinden
  let ok = true;
  const rein = o => {
    if (Array.isArray(o)) o.forEach(rein);
    else if (o && typeof o === "object") {
      if (o.def && typeof o.def.id === "string" && Object.keys(o.def).length === 1) { const d = dDefAus(o.def.id); if (d) o.def = d; else ok = false; }
      else for (const v of Object.values(o)) rein(v);
    }
  };
  try { rein(st); } catch { ok = false; }
  return ok && st && Array.isArray(st.p) && st.p.length === 2 ? st : null;
}
async function dFortsetzen() {
  const x = dLiveGespeichert(); if (!x) { dStartZeigen("Das Duell ist leider nicht mehr da."); return; }
  du.pid = typeof x.pid === "string" ? x.pid : null; du.konten = Array.isArray(x.konten) ? x.konten.slice(0, 2) : [null, null];
  dWarteZeigen("<p>Lade das Duell …</p>");
  try { await dPeerLaden(); } catch { dStartZeigen("Live-Duelle konnten nicht geladen werden. Prüf deine Internetverbindung."); return; }
  dVerbindungTrennen();
  if (x.rolle === "host") {
    const st = dStandLaden(x.st);
    if (!st) { lsSet("duellLive", null); dStartZeigen("Das Duell konnte leider nicht geladen werden."); return; }
    du.modus = "host"; du.ich = 0; du.st = st; du.zuege = Array.isArray(x.zuege) && x.zuege.length === 2 ? x.zuege : [null, null]; du.leihAktiv = x.leih; du.code = x.code;
    dSpielBeginnen(dSicht(st, 0));
    if (du.zuege[0]) { du.wartet = true; du.plan = {}; dBrettZeigen(); }
    dPeerNeu(x.code, "host");
  } else {
    du.modus = "gast"; du.ich = 1; du.fortsetzen = true; du.code = x.code;
    dWarteZeigen(`<p>Verbinde wieder mit Raum <b>${esc(x.code)}</b> …</p>`);
    dPeerNeu(x.code, "gast", dGastVerbinden);
  }
  dVerbindungWeg();
}
// Peer erstellen (der Host behält seinen Raumcode – ist er noch belegt, später nochmal versuchen)
function dPeerNeu(code, rolle, beiOffen, versuch = 0) {
  const peer = rolle === "host" ? new Peer(D_PEER_PREFIX + code) : new Peer(); du.peer = peer; du.code = code; du.rolle = rolle;
  peer.on("open", () => beiOffen?.());
  peer.on("disconnected", () => { if (du.peer === peer && !peer.destroyed) try { peer.reconnect(); } catch {} });
  peer.on("connection", conn => {
    if (du.conn?.open && !du.laeuft) { conn.on("open", () => { conn.send({t: "voll"}); setTimeout(() => conn.close(), 500); }); return; }
    try { if (du.conn && du.conn !== conn) du.conn.close(); } catch {}
    du.conn = conn; dVerbindungEinrichten(conn, "host");
  });
  peer.on("error", e => {
    if (du.peer !== peer) return;
    const imSpiel = du.laeuft || du.fortsetzen;
    if (e.type === "unavailable-id") {
      if (imSpiel && versuch < 20) { try { peer.destroy(); } catch {} setTimeout(() => { if ((du.laeuft || du.fortsetzen) && du.getrennt && du.peer === peer) dPeerNeu(code, rolle, beiOffen, versuch + 1); }, 4000); }
      else if (!imSpiel) { try { peer.destroy(); } catch {} dHosten(dEinladung); }
    } else if (e.type === "peer-unavailable") { if (!imSpiel) dStartZeigen(`Raum „${esc(code)}“ gibt es nicht (mehr). Code richtig?`); }
    else if (!imSpiel) dStartZeigen("Verbindungsfehler: " + esc(e.type || e.message));
  });
  return peer;
}
let dEinladung = null;
async function dHosten(beiOffen) {
  dEinladung = typeof beiOffen === "function" ? beiOffen : null;
  dWarteZeigen("<p>Verbinde …</p>");
  try { await dPeerLaden(); } catch { dStartZeigen("Live-Duelle konnten nicht geladen werden. Prüf deine Internetverbindung."); return; }
  dVerbindungTrennen(); lsSet("duellLive", null);
  const code = dCodeNeu();
  dPeerNeu(code, "host", () => {
    dWarteZeigen(`<h3>Raum erstellt</h3><p>Schick diesen Code deinem Gegner:</p><div class="dl-code">${code}</div>
      <div class="dl-knoepfe"><button type="button" class="dl-knopf" id="dlKopie">Code kopieren</button></div><p class="dl-klein">Warte auf Gegner …</p>`);
    document.getElementById("dlKopie")?.addEventListener("click", () => navigator.clipboard?.writeText(code));
    dEinladung?.(code);
  });
}
async function dBeitreten(code) {
  dWarteZeigen("<p>Verbinde …</p>");
  try { await dPeerLaden(); } catch { dStartZeigen("Live-Duelle konnten nicht geladen werden. Prüf deine Internetverbindung."); return; }
  dVerbindungTrennen(); lsSet("duellLive", null);
  dPeerNeu(code, "gast", () => { dGastVerbinden(); dWarteZeigen(`<p>Verbinde mit Raum <b>${esc(code)}</b> …</p>`); });
}
function dGastVerbinden() {
  if (!du.peer || du.peer.destroyed) return;
  if (du.peer.disconnected) { try { du.peer.reconnect(); } catch {} return; }
  if (du.conn && !du.conn.open && !du.conn.zu) return;   // ein Versuch läuft noch (der Umweg über den Server braucht ein paar Sekunden)
  const conn = du.peer.connect(D_PEER_PREFIX + du.code, {reliable: true}); du.conn = conn; dVerbindungEinrichten(conn, "gast");
}
// ----- Verbindung weg: Duell anhalten und immer wieder neu verbinden -----
function dVerbindungWeg(conn) {
  if (conn && conn !== du.conn) return;
  if (!(du.laeuft || du.fortsetzen) || du.getrennt || du.sicht?.ende && du.laeuft) return;
  du.getrennt = true; du.getrenntSeit = Date.now();
  dTrennBanner();
  clearInterval(du.neuTimer);
  du.neuTimer = setInterval(() => {
    if (!du.getrennt || !(du.laeuft || du.fortsetzen)) { clearInterval(du.neuTimer); return; }
    if (du.rolle === "gast") dGastVerbinden();
    else if (du.peer?.disconnected && !du.peer.destroyed) { try { du.peer.reconnect(); } catch {} }
    if (Date.now() - du.getrenntSeit > 60000 && !du.langeWeg) { du.langeWeg = true; dTrennBanner(); }
  }, 3000);
}
function dWiederDa() {
  clearInterval(du.neuTimer); du.getrennt = false; du.langeWeg = false; du.zuletztDaten = Date.now();
  dTrennBanner();
}
function dTrennBanner() {
  dEl.inhalt.querySelector(".dl-getrennt")?.remove();
  if (!du.getrennt) return;
  const b = document.createElement("div"); b.className = "dl-getrennt"; b.setAttribute("role", "status");
  b.innerHTML = du.langeWeg
    ? `<b>⚠ Dein Gegner ist seit über einer Minute weg.</b><span>Das Duell bleibt gespeichert – ihr könnt auch nach dem Neuladen der Seite weiterspielen.</span><button type="button" class="dl-knopf grau" id="dlAbbrechen">Duell beenden</button>`
    : `<b>⚠ Die Verbindung ist weg</b><span>Ich verbinde neu … Das Duell ist solange pausiert.</span>`;
  (dEl.inhalt.querySelector(".dl-brett") || dEl.inhalt.querySelector(".dl-start") || dEl.inhalt).appendChild(b);
  document.getElementById("dlAbbrechen")?.addEventListener("click", () => {
    if (!confirm("Duell wirklich beenden? Es zählt dann nicht.")) return;
    du.conn?.open && du.conn.send({t: "abbruch"}); lsSet("duellLive", null); dVerbindungTrennen(); du.laeuft = false; dStartZeigen();
  });
}
// Herzschlag: merkt auch Abbrüche, die der Browser nicht meldet
setInterval(() => {
  if (!du.conn || !(du.laeuft || du.fortsetzen)) return;
  if (du.conn.open) { try { du.conn.send({t: "ping"}); } catch {} }
  if (!du.getrennt && du.zuletztDaten && Date.now() - du.zuletztDaten > 20000) { const c = du.conn; try { c.close(); } catch {} dVerbindungWeg(c); }
}, 4000);
function dSenden() {   // Host -> Gast: aktueller Stand
  if (du.modus === "host" && du.conn?.open) du.conn.send({t: "stand", sicht: dSicht(du.st, 1)});
  dLiveSichern();
}
async function dHostAufloesen() {
  const ev = dAufloesen(du.st, du.zuege); du.zuege = [null, null];
  dLiveSichern();
  if (du.conn?.open) du.conn.send({t: "runde", ev, sicht: dSicht(du.st, 1)});
  await dAbspielen(ev, dSicht(du.st, 0));
}
function dVerbindungEinrichten(conn, rolle) {
  const name = (lsGet("gachaName", "") || "").slice(0, 20) || (rolle === "host" ? "Host" : "Gast");
  conn.on("open", () => {
    if (du.conn !== conn) { try { conn.close(); } catch {} return; }
    du.zuletztDaten = Date.now();
    if (rolle === "gast") {
      if (du.laeuft || du.fortsetzen) conn.send({t: "wieder?"});
      else { const {ids} = dAktuellesDeck(); conn.send({t: "hallo", name, deck: ids, bild: dMeinBild(), konto: typeof kontoId === "function" ? kontoId() : null}); }
    }
  });
  conn.on("data", async d => {
    if (!d || typeof d !== "object" || conn !== du.conn) return;
    du.zuletztDaten = Date.now();
    if (d.t === "ping") return;
    if (d.t === "abbruch") { if (du.laeuft || du.fortsetzen) { lsSet("duellLive", null); dVerbindungTrennen(); du.laeuft = false; dStartZeigen("Dein Gegner hat das Duell beendet."); } return; }
    if (rolle === "host") {
      if (d.t === "hallo" && !du.laeuft) {
        const geg = (Array.isArray(d.deck) ? d.deck : []).slice(0, D_DECK).map(x => dDefAus(String(x))).filter(Boolean);
        const gDeck = geg.filter(x => x.art === "m").length >= D_MIN_MONSTER ? geg : dLeihDeck().map(dDefAus);
        const {ids, leih} = dAktuellesDeck();
        du.modus = "host"; du.ich = 0; du.zuege = [null, null]; du.leihAktiv = leih;
        du.st = dNeuesSpiel([{name, bild: dMeinBild(), karten: ids.map(dDefAus).filter(Boolean)}, {name: String(d.name || "Gast").slice(0, 20), bild: d.bild && typeof d.bild.id === "string" ? d.bild : null, karten: gDeck}]);
        du.pid = typeof kontoPid === "function" ? kontoPid() : null;   // für die weltweite Rangliste
        du.konten = [typeof kontoId === "function" ? kontoId() : null, typeof kontoIdPruefen === "function" ? kontoIdPruefen(d.konto) : null];
        conn.send({t: "start", sicht: dSicht(du.st, 1), pid: du.pid, konten: du.konten});
        dSpielBeginnen(dSicht(du.st, 0));
        dLiveSichern();
      } else if (d.t === "hallo") { conn.send({t: "voll"}); }
      else if (d.t === "wieder?") {
        if (!du.laeuft || !du.st) { conn.send({t: "weg"}); return; }
        conn.send({t: "wieder", sicht: dSicht(du.st, 1), gastBam: !!du.zuege[1], hostBam: !!du.zuege[0]});
        dWiederDa(); dLog("✓ Wieder verbunden – weiter geht's!");
      } else if (d.t === "zug" && du.laeuft && !du.zuege[1]) {
        du.zuege[1] = dZugPruefen(du.st, 1, d.zug); dLiveSichern();
        if (du.animiert) du.gegBereitSpaeter = true;
        else if (du.zuege[0]) await dHostAufloesen();
        else { du.gegBereit = true; dBrettZeigen(); dLog("Dein Gegner hat BAM gedrückt!"); }
      } else if (d.t === "mischen" && du.laeuft) { if (dMischen(du.st, 1)) dSenden(); }
      else if (d.t === "aufgabe" && du.laeuft) { const ende = {sieger: 0, grund: "aufgabe"}; du.st.ende = ende; du.sicht.ende = ende; dBrettZeigen(); dEndeZeigen(ende, true); }
    } else {
      if (d.t === "voll") { du.fortsetzen = false; dStartZeigen("Der Raum ist schon voll."); }
      else if (d.t === "weg") { lsSet("duellLive", null); const lief = du.laeuft || du.fortsetzen; dVerbindungTrennen(); du.laeuft = false; dStartZeigen(lief ? "Das Duell gibt es leider nicht mehr – dein Gegner hat es nicht mehr offen." : "Der Raum ist nicht mehr da."); }
      else if (d.t === "start") { du.modus = "gast"; du.ich = 1; du.pid = typeof d.pid === "string" ? d.pid : null; du.konten = Array.isArray(d.konten) ? d.konten.slice(0, 2) : [null, null]; dSpielBeginnen(d.sicht); dLiveSichern(); }
      else if (d.t === "wieder") {
        du.modus = "gast"; du.ich = 1;
        const neu = !du.laeuft; du.fortsetzen = false;
        if (neu) dSpielBeginnen(d.sicht); else { du.sicht = d.sicht; du.animiert = false; }
        du.wartet = !!d.gastBam; if (!du.wartet) du.plan = {}; du.wahl = null; du.gegBereit = !!d.hostBam;
        dWiederDa(); dBrettZeigen(); dLog("✓ Wieder verbunden – weiter geht's!"); dLiveSichern();
      }
      else if (d.t === "bereit" && du.laeuft) {
        if (du.animiert) du.gegBereitSpaeter = true;
        else { du.gegBereit = true; const b = dEl.inhalt.querySelector(".dl-bereit"); if (b) { b.classList.add("an"); b.textContent = "✓ BAM gedrückt"; } if (!du.wartet) dLog("Dein Gegner hat BAM gedrückt!"); }
      }
      else if (d.t === "stand" && du.laeuft) { du.sicht = d.sicht; du.wahl = null; du.plan = {}; dBrettZeigen(); dLiveSichern(); }
      else if (d.t === "runde" && du.laeuft) { du.ich = 1; dLiveSichern(); await dAbspielen(d.ev, d.sicht); }
      else if (d.t === "aufgabe" && du.laeuft) { const ende = {sieger: 1, grund: "aufgabe"}; du.sicht.ende = ende; dBrettZeigen(); dEndeZeigen(ende, true); }
    }
  });
  conn.on("close", () => dVerbindungWeg(conn));
  conn.on("error", () => dVerbindungWeg(conn));
}
