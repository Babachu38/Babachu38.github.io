// ===== Katzenraum: 3D-Voxel-Zimmer der Katze mit Store =====
// Öffnet sich beim Klick auf die Katze auf der Startseite. Echtes CSS-3D (wie der Festmahl-Film), die Katze ist
// dieselbe Voxel-Figur. Gekaufte Möbel und Accessoires stehen auf festen Plätzen, die Vitrine zeigt deine
// Vitrinen-Karten, an der Rückwand hängen 3 Poster mit Karten deiner Wahl.
// Leistung: Texturen werden einmal erzeugt und geteilt, die Kamera bewegt sich nur beim Ziehen, und wenn der Raum
// geschlossen ist, wird er komplett entfernt.
(() => {
const V = window.kfVoxel;
const {vbox, gelenk, textur, VX} = V;

// ---------- Pixel-Maler ----------
const mCache = {};
const M = (...farben) => mCache[farben.join()] ||= (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, farben[Math.floor(rnd() * farben.length)]); };
const B = (...farben) => ({alle: M(...farben)});   // ganzer Quader in einer (leicht verrauschten) Farbe
const maler = {
  holz: (px, sp, ze, rnd) => { const t = ["#9a6a3f", "#8a5d36", "#a8754a", "#7f5432"]; for (let y = 0; y < ze; y++) { const reihe = Math.floor(y / 5), off = (reihe * 7) % 13; for (let x = 0; x < sp; x++) { const brett = Math.floor((x + off) / 13); px(x, y, y % 5 === 4 || (x + off) % 13 === 0 ? "#5e3d22" : t[(brett + reihe) % t.length]); } } },
  fliesen: (px, sp, ze) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, x % 8 === 0 || y % 8 === 0 ? "#9aa3ad" : (Math.floor(x / 8) + Math.floor(y / 8)) % 2 ? "#e9edf1" : "#cfd8e0"); },
  teppichboden: (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, ["#6c4f8f", "#654888", "#735596"][Math.floor(rnd() * 3)]); },
  marmor: (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, ["#f4f1ec", "#ece8e1", "#f8f6f2"][Math.floor(rnd() * 3)]); for (let a = 0; a < 7; a++) { let x = rnd() * sp, y = rnd() * ze; for (let i = 0; i < 60; i++) { px(Math.floor(x), Math.floor(y), "#b9b2a7"); x += rnd() * 2 - .4; y += rnd() * 2 - 1; } } for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) if (x % 16 === 0 || y % 16 === 0) px(x, y, "#d8d2c8"); },
  tapete: (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, (x % 6 === 3 && y % 6 === 3) ? "#d9c7a8" : ["#efe2c9", "#ecdec4", "#f1e5ce"][Math.floor(rnd() * 3)]); for (let x = 0; x < sp; x++) for (let y = ze - 6; y < ze; y++) px(x, y, y === ze - 6 ? "#8a5d36" : "#b28354"); },
  sterne: (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, rnd() < .02 ? (rnd() < .5 ? "#ffffff" : "#ffe9a8") : ["#141838", "#171c42", "#121533"][Math.floor(rnd() * 3)]); for (let x = 0; x < sp; x++) for (let y = ze - 6; y < ze; y++) px(x, y, "#2a2f66"); },
  streifen: (px, sp, ze) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, Math.floor(x / 4) % 2 ? "#cfe6dd" : "#b4d6c9"); for (let x = 0; x < sp; x++) for (let y = ze - 6; y < ze; y++) px(x, y, "#ffffff"); },
  ziegel: (px, sp, ze) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) { const r = Math.floor(y / 4), off = r % 2 ? 4 : 0; px(x, y, y % 4 === 3 || (x + off) % 8 === 0 ? "#cbb8a6" : (Math.floor((x + off) / 8) + r) % 3 ? "#a8513a" : "#984632"); } },
  pink: (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, ["#ffd1e3", "#ffcadf", "#ffd6e7"][Math.floor(rnd() * 3)]); for (let y = 2; y < ze - 6; y += 8) for (let x = (y / 8 % 2) * 4 + 2; x < sp; x += 8) [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [1, 2]].forEach(([a, b]) => px(x + a, y + b, "#ff7ab6")); for (let x = 0; x < sp; x++) for (let y = ze - 6; y < ze; y++) px(x, y, "#ff7ab6"); },
  teppich: (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) { const rand = Math.min(x, y, sp - 1 - x, ze - 1 - y); px(x, y, rand < 2 ? "#e8c26a" : rand < 4 ? "#8b1f3a" : (x + y) % 6 === 0 ? "#c84a6a" : ["#a82a4b", "#a02848"][Math.floor(rnd() * 2)]); } },
  buecher: (px, sp, ze, rnd) => { const f = ["#c0392b", "#2e86c1", "#27ae60", "#f1c40f", "#8e44ad", "#e67e22", "#ecf0f1"]; let x = 0; while (x < sp) { const b = 1 + Math.floor(rnd() * 2), c = f[Math.floor(rnd() * f.length)], h = ze - Math.floor(rnd() * 3); for (let i = 0; i < b && x < sp; i++, x++) for (let y = ze - h; y < ze; y++) px(x, y, y === ze - h + 1 ? "#ffffff" : c); } },
  disco: (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, (x + y) % 2 ? ["#e8eef5", "#ffffff", "#bfc9d6"][Math.floor(rnd() * 3)] : ["#8fa0b5", "#a9b6c6"][Math.floor(rnd() * 2)]); },
  arcade: (px, sp, ze) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, x < 1 || x >= sp - 1 ? "#ff5fa2" : "#2b1a5e"); },
  bildschirm: (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, rnd() < .08 ? ["#5fd4ff", "#ffd65d", "#ff5fa2"][Math.floor(rnd() * 3)] : "#0b0d24"); },
  blaetter: (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, ["#2f8f46", "#3aa457", "#267a3b", "#47b865"][Math.floor(rnd() * 4)]); },
  topf: (px, sp, ze) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, y < 1 ? "#a0522d" : "#c0673a"); },
  stoff: farbe => mCache["stoff" + farbe] ||= (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, rnd() < .12 ? tonenHell(farbe) : farbe); }
};
const tonenHell = hex => { const n = parseInt(hex.slice(1), 16); return `#${[n >> 16, n >> 8 & 255, n & 255].map(v => Math.min(255, v + 22).toString(16).padStart(2, "0")).join("")}`; };

// ---------- Raum-Maße ----------
const RB = 1300, RT = 900, RH = 780;   // Breite (x), Tiefe (z), Höhe (y nach oben negativ)
const XL = -RB / 2, ZH = -RT / 2;
const flaeche = (cls, w, h, tr, bild, innen = "") => `<i class="kf-vf kr-f ${cls}" style="width:${w}px;height:${h}px;margin:${-h / 2}px 0 0 ${-w / 2}px;transform:${tr};${bild ? `background-image:${bild}` : ""}">${innen}</i>`;
const tex = (w, h, m, seed = 3) => textur(Math.max(1, Math.round(w / VX)), Math.max(1, Math.round(h / VX)), m, 1, seed);
const an = (x, z, innen, dreh = 0) => `<div class="kf-vp" style="transform:translate3d(${x}px,0,${z}px) rotateY(${dreh}deg)">${innen}</div>`;

// ---------- Katalog ----------
// slot: wo es steht (pro Slot ist ein Gegenstand aktiv). preis: Sternenstaub. frei: Bedingung zum Freischalten (dann kostenlos).
const st = () => gStand();
const besitzt = () => Object.keys(st().karten).filter(id => st().karten[id] > 0);
const B_WERT = {
  mythisch: () => g.karten.filter(k => k.r === "mythisch" && st().karten[k.id] > 0).length,
  sets: () => Object.keys(st().sets || {}).length,
  erfolge: () => typeof erfolgeFrei === "function" ? erfolgeFrei().length : 0,
  siege: () => (typeof dSpeicher === "function" ? dSpeicher().siege : 0) || 0,
  karten: () => besitzt().length,
  shiny: () => Object.values(st().shiny || {}).reduce((a, n) => a + n, 0),
  slot: () => (lsGet("slotStat", {}) || {}).bester || 0
};
const KATALOG = [
  // Katze
  {id: "partyhut", kat: "katze", slot: "kopf", name: "Partyhut", icon: "🥳", preis: 300},
  {id: "zauberhut", kat: "katze", slot: "kopf", name: "Zaubererhut", icon: "🧙", preis: 0, frei: ["sets", 5, "Schließe 5 Sets ab"]},
  {id: "krone", kat: "katze", slot: "kopf", name: "Goldene Krone", icon: "👑", preis: 0, frei: ["mythisch", 1, "Besitze eine mythische Karte"]},
  {id: "heiligenschein", kat: "katze", slot: "kopf", name: "Heiligenschein", icon: "😇", preis: 0, frei: ["erfolge", 10, "Schalte 10 Erfolge frei"]},
  {id: "brille", kat: "katze", slot: "augen", name: "Coole Sonnenbrille", icon: "😎", preis: 400},
  {id: "schleife", kat: "katze", slot: "hals", name: "Rote Schleife", icon: "🎀", preis: 200},
  {id: "halsband", kat: "katze", slot: "hals", name: "Halsband mit Glöckchen", icon: "🔔", preis: 250},
  // Fell: die Katze sieht aus wie eine andere echte Katze – frei, solange du ihre Karte besitzt
  {id: "fell-mochi", kat: "katze", slot: "fell", name: "Der Mochi", icon: "🐱", preis: 0, karten: ["dermochi"], skin: "mochi"},
  {id: "fell-anton", kat: "katze", slot: "fell", name: "Anton", icon: "🐯", preis: 0, karten: ["anton"], skin: "anton"},
  {id: "fell-simba", kat: "katze", slot: "fell", name: "Simba", icon: "🦁", preis: 0, karten: ["simba"], skin: "simba"},
  {id: "fell-rasiert", kat: "katze", slot: "fell", name: "Der Rasierte", icon: "✂️", preis: 0, karten: ["simba2"], skin: "rasiert"},
  {id: "fell-pissende", kat: "katze", slot: "fell", name: "Der Pissende", icon: "🐈", preis: 0, karten: ["katze kanacke"], skin: "pissende"},
  {id: "fell-mia", kat: "katze", slot: "fell", name: "Mia", icon: "🐈‍⬛", preis: 0, karten: ["diemia"], skin: "mia"},
  {id: "fell-androgyn", kat: "katze", slot: "fell", name: "Der Androgyne", icon: "🦝", preis: 0, karten: ["ableton"], skin: "androgyn"},
  {id: "fell-volvo", kat: "katze", slot: "fell", name: "1991 Volvo 940 GL", icon: "🚗", preis: 0, karten: ["volvo940gl"], skin: "volvo", auto: true},
  // Möbel
  {id: "teppich", kat: "moebel", slot: "teppich", name: "Orient-Teppich", icon: "🟥", preis: 300},
  {id: "bett", kat: "moebel", slot: "bett", name: "Katzenbett", icon: "🛏", preis: 500},
  {id: "kratzbaum", kat: "moebel", slot: "kratz", name: "Kratzbaum", icon: "🪵", preis: 900},
  {id: "goldbaum", kat: "moebel", slot: "kratz", name: "Goldener Kratzbaum", icon: "🏆", preis: 0, frei: ["sets", 10, "Schließe 10 Sets ab"]},
  {id: "pflanze", kat: "moebel", slot: "pflanze", name: "Zimmerpflanze", icon: "🪴", preis: 250},
  {id: "lampe", kat: "moebel", slot: "lampe", name: "Stehlampe", icon: "💡", preis: 400},
  {id: "regal", kat: "moebel", slot: "regal", name: "Bücherregal", icon: "📚", preis: 600},
  {id: "aquarium", kat: "moebel", slot: "aquarium", name: "Aquarium", icon: "🐟", preis: 1200},
  {id: "napf", kat: "moebel", slot: "napf", name: "Futternapf", icon: "🥣", preis: 150},
  {id: "wolle", kat: "moebel", slot: "spielzeug", name: "Wollknäuel", icon: "🧶", preis: 120},
  {id: "sofa", kat: "moebel", slot: "sofa", name: "Sofa", icon: "🛋", preis: 1500},
  {id: "lichter", kat: "moebel", slot: "lichter", name: "Lichterkette", icon: "✨", preis: 350},
  {id: "teleskop", kat: "moebel", slot: "teleskop", name: "Teleskop", icon: "🔭", preis: 0, frei: ["karten", 300, "Sammle 300 verschiedene Karten"]},
  {id: "arcade", kat: "moebel", slot: "arcade", name: "Arcade-Automat", icon: "🕹", preis: 0, frei: ["slot", 1000, "Gewinne 1.000 ✨ auf einen Schlag an der Slotmaschine"]},
  {id: "disco", kat: "moebel", slot: "decke", name: "Discokugel", icon: "🪩", preis: 0, frei: ["siege", 20, "Gewinne 20 Kartenduelle"]},
  // Wand & Boden
  {id: "w-tapete", kat: "wand", slot: "wand", name: "Cremetapete", icon: "🟨", preis: 0, std: true},
  {id: "w-streifen", kat: "wand", slot: "wand", name: "Mintstreifen", icon: "🟩", preis: 200},
  {id: "w-ziegel", kat: "wand", slot: "wand", name: "Ziegelwand", icon: "🧱", preis: 300},
  {id: "w-pink", kat: "wand", slot: "wand", name: "Herzchen-Pink", icon: "💗", preis: 250},
  {id: "w-sterne", kat: "wand", slot: "wand", name: "Sternenhimmel", icon: "🌌", preis: 400},
  {id: "b-holz", kat: "wand", slot: "boden", name: "Holzdielen", icon: "🟫", preis: 0, std: true},
  {id: "b-fliesen", kat: "wand", slot: "boden", name: "Fliesen", icon: "⬜", preis: 200},
  {id: "b-teppich", kat: "wand", slot: "boden", name: "Teppichboden", icon: "🟪", preis: 250},
  {id: "b-marmor", kat: "wand", slot: "boden", name: "Marmor", icon: "🤍", preis: 0, frei: ["shiny", 3, "Besitze 3 Shiny-Karten"]},
  // Deko zu Babachu-Originalen: erst kaufbar, wenn man die Karte(n) besitzt
  {id: "o-big2", kat: "orig", slot: "deko", name: "Die Big 2 (Plüsch)", preis: 400, karten: ["tomate", "gurke"]},
  {id: "o-burger", kat: "orig", slot: "deko", name: "Salamburger-Statue", preis: 600, karten: ["salamburger"]},
  {id: "o-dango", kat: "orig", slot: "deko", name: "Dango-Teller", preis: 250, karten: ["dango"]},
  {id: "o-ufo", kat: "orig", slot: "deko", name: "Schwebendes UFO", preis: 500, karten: ["ufo"]},
  {id: "o-loaf", kat: "orig", slot: "deko", name: "Katzenbrot-Kissen", preis: 350, karten: ["katzeloaf"]},
  {id: "o-himmel", kat: "orig", slot: "deko", name: "Himmel & Hölle", preis: 700, karten: ["heavencat", "hellcat"]},
  {id: "o-gitarre", kat: "orig", slot: "deko", name: "Gitarre auf Ständer", preis: 450, karten: ["matgitarre"]},
  {id: "o-becher", kat: "orig", slot: "deko", name: "Riesen-Kaffeebecher", preis: 200, karten: ["derkaffeebecher"]},
  {id: "o-tzaziki", kat: "orig", slot: "deko", name: "Tzaziki-Schrein", preis: 800, karten: ["tzaziki"]},
  {id: "o-treppe", kat: "orig", slot: "deko", name: "Die Wendeltreppe", preis: 900, karten: ["diewendeltreppe"]},
  {id: "o-skelett", kat: "orig", slot: "deko", name: "Tanzendes Skelett", preis: 600, karten: ["Skelett"]},
  {id: "o-baer", kat: "orig", slot: "deko", name: "Klebebär-Plüsch", preis: 300, karten: ["klebebär"]},
  {id: "o-brot", kat: "orig", slot: "deko", name: "Brot auf Schneidebrett", preis: 200, karten: ["dasbrot"]},
  {id: "o-wolke", kat: "orig", slot: "deko", name: "Regenwolke", preis: 450, karten: ["wetterapp"]},
  {id: "o-auge", kat: "orig", slot: "deko", name: "Das wachsame Auge", preis: 500, karten: ["auge"]},
  {id: "o-gericht", kat: "orig", slot: "deko", name: "Richterpult mit Hammer", preis: 650, karten: ["anwalt", "staatsanwalt"]},
  {id: "o-schnecke", kat: "orig", slot: "deko", name: "Renn-Schnecke", preis: 350, karten: ["dieschnelleschnecke"]},
  {id: "o-eichhorn", kat: "orig", slot: "deko", name: "Eichhörnchen mit Nuss", preis: 300, karten: ["daseichhoernchen"]},
  {id: "o-triade", kat: "orig", slot: "deko", name: "Kerzen der Dark Triad", preis: 750, karten: ["dermachiavellismus", "dernarzissmus", "diepsychopathie"]},
  {id: "o-truhe", kat: "orig", slot: "deko", name: "Piraten-Schatztruhe", preis: 550, karten: ["derpirat"]},
  {id: "o-jacuzzi", kat: "orig", slot: "deko", name: "Mini-Jacuzzi", preis: 800, karten: ["siemens"]},
  {id: "o-motorrad", kat: "orig", slot: "deko", name: "Motorrad", preis: 700, karten: ["clemmot"]},
  {id: "o-pong", kat: "orig", slot: "deko", name: "Pong-Automat", preis: 600, karten: ["tankstellenfrau"]},
  {id: "o-schwamm", kat: "orig", slot: "deko", name: "Schwamm & Pfannenwender", preis: 250, karten: ["bob"]},
  {id: "o-koerbchen", kat: "orig", slot: "deko", name: "Kätzchen im Körbchen", preis: 400, karten: ["katzeklein"]},
  // Deko aus dem Angeln (kostenlos, wird durch Fänge freigeschaltet)
  {id: "f-pokal", kat: "angel", slot: "deko", name: "Angler-Pokal", icon: "🏆", preis: 0, frei: ["angelArten", 10, "Fange 10 verschiedene Fischarten"]},
  {id: "f-koi", kat: "angel", slot: "deko", name: "Koi-Becken", icon: "🐠", preis: 0, frei: ["fisch:koi", 1, "Fange einen Koi"]},
  {id: "f-krake", kat: "angel", slot: "deko", name: "Kraken-Plüsch", icon: "🐙", preis: 0, frei: ["fisch:krake", 1, "Fange eine Krake"]},
  {id: "f-schwert", kat: "angel", slot: "deko", name: "Schwertfisch-Trophäe", icon: "🐬", preis: 0, frei: ["fisch:schwertfisch", 1, "Fange einen Schwertfisch"]},
  {id: "f-gold", kat: "angel", slot: "deko", name: "Goldener Karpfen", icon: "✨", preis: 0, frei: ["fisch:goldkarpfen", 1, "Fange den Goldenen Karpfen"]},
  {id: "f-stiefel", kat: "angel", slot: "deko", name: "Stiefel mit Blume", icon: "👢", preis: 0, frei: ["fisch:stiefel", 1, "Angle einen alten Stiefel"]},
  {id: "f-napf", kat: "angel", slot: "deko", name: "Goldener Fischnapf", icon: "🥣", preis: 0, frei: ["angelGegeben", 50, "Gib der Katze 50 Fische"]},
  {id: "f-angel", kat: "angel", slot: "deko", name: "Angel an der Wand", icon: "🎣", preis: 0, frei: ["angelGesamt", 100, "Fange insgesamt 100 Fische"]}
];
const DEKO_MAX = 12;
const kartenDa = x => (x.karten || []).every(id => (st().karten["ORIG:" + id] || 0) > 0);
const NACH_ID = Object.fromEntries(KATALOG.map(x => [x.id, x]));
const WAND_M = {"w-tapete": maler.tapete, "w-streifen": maler.streifen, "w-ziegel": maler.ziegel, "w-pink": maler.pink, "w-sterne": maler.sterne};
const BODEN_M = {"b-holz": maler.holz, "b-fliesen": maler.fliesen, "b-teppich": maler.teppichboden, "b-marmor": maler.marmor};

function raumStand(s = st()) {   // Achtung: gStand() liefert jedes Mal ein neues Objekt – zum Ändern s mitgeben und speichern
  s.raum ||= {};
  const r = s.raum; r.gekauft ||= {}; r.aktiv ||= {}; r.poster ||= [null, null, null];
  if (!r.aktiv.wand) r.aktiv.wand = "w-tapete"; if (!r.aktiv.boden) r.aktiv.boden = "b-holz";
  if (!Array.isArray(r.deko)) r.deko = [];
  return r;
}
const angel = () => { const a = lsGet("angeln", {}) || {}; return {gefangen: a.gefangen || {}, gegeben: a.gegeben || 0, gesamt: a.gesamt || 0}; };
const angelWert = key => { const a = angel(); return key === "angelArten" ? Object.keys(a.gefangen).length : key === "angelGegeben" ? a.gegeben : key === "angelGesamt" ? a.gesamt : key.startsWith("fisch:") ? a.gefangen[key.slice(6)] || 0 : 0; };
const freiWert = x => x.frei ? (B_WERT[x.frei[0]] ? B_WERT[x.frei[0]]() : angelWert(x.frei[0])) : 0;
const istFrei = x => x.karten ? kartenDa(x) : !x.frei || freiWert(x) >= x.frei[1];
const hat = x => x.std || (x.slot === "fell" ? kartenDa(x) : !!raumStand().gekauft[x.id] || (!x.karten && x.frei && istFrei(x)));

// ---------- Möbel (Voxel) ----------
const MOEBEL = {
  teppich: () => an(0, 90, vbox("", 0, -2, 0, 560, 4, 380, {o: maler.teppich, alle: M("#8b1f3a")})),
  bett: () => an(-380, 250, vbox("", 0, -22, 0, 230, 44, 170, B("#6b4a8f", "#73509a")) + vbox("", 0, -30, 0, 190, 30, 130, {o: maler.stoff("#f3d9e6"), alle: M("#e9c8da")})
    + vbox("", 0, -62, -72, 230, 40, 26, B("#6b4a8f", "#73509a")) + vbox("", -102, -55, 0, 26, 30, 170, B("#6b4a8f")) + vbox("", 102, -55, 0, 26, 30, 170, B("#6b4a8f"))),
  kratzbaum: (gold) => { const p = gold ? B("#ffd84a", "#f2c230", "#ffe680") : B("#c9b48f", "#bba680", "#d4c19e"), t = gold ? B("#b8860b", "#c9971b") : B("#7a5a9a", "#83629f");
    return an(430, -110, vbox("", 0, -12, 0, 170, 24, 170, t) + vbox("", 0, -170, 0, 40, 300, 40, p) + vbox("", 0, -330, 0, 150, 20, 150, t)
      + vbox("", 40, -440, 30, 30, 200, 30, p) + vbox("", 40, -550, 30, 110, 18, 110, t) + vbox("kr-baumel", -60, -300, 0, 14, 40, 14, B("#ff5fa2"))); },
  pflanze: () => an(-570, -370, vbox("", 0, -40, 0, 80, 80, 80, {alle: maler.topf}) + vbox("", 0, -110, 0, 70, 70, 70, {alle: maler.blaetter})
    + vbox("", -40, -150, 10, 50, 50, 50, {alle: maler.blaetter}) + vbox("", 35, -170, -10, 55, 55, 55, {alle: maler.blaetter}) + vbox("", 0, -210, 0, 44, 50, 44, {alle: maler.blaetter})),
  lampe: () => an(590, -420, vbox("", 0, -6, 0, 70, 12, 70, B("#333a48")) + vbox("", 0, -200, 0, 12, 380, 12, B("#3c4456")) + vbox("kr-schirm", 0, -420, 0, 100, 76, 100, B("#ffe7a3", "#ffdf8c"))
    + `<i class="kr-licht" style="transform:translate3d(0,-380px,0)"></i>`),
  regal: () => an(-300, ZH + 30, vbox("", 0, -150, 0, 280, 300, 56, {v: M("#5e3d22"), alle: M("#7a5232", "#734d2f")})
    + [0, 1, 2].map(i => vbox("", 0, -45 - i * 95, 8, 250, 70, 40, {v: maler.buecher, alle: M("#6b4a2c")})).join("")),
  aquarium: () => an(300, ZH + 40, vbox("", 0, -60, 0, 220, 120, 70, B("#5e3d22", "#66432a"))
    + `<div class="kf-vg kr-tank" style="transform:translate3d(0,-180px,0)">${flaeche("kr-glas", 200, 110, "translateZ(32px)", "")}${flaeche("kr-glas o", 200, 60, "translateY(-55px) rotateX(90deg)", "")}${flaeche("kr-wasser", 196, 96, "translateZ(-28px) translateY(6px)", "")}
      <div class="kf-vp kr-fisch"><i class="kr-fisch-k"></i></div><div class="kf-vp kr-fisch zwei"><i class="kr-fisch-k"></i></div></div>`),
  napf: () => an(190, 240, vbox("", 0, -12, 0, 90, 24, 70, B("#4aa8ff", "#3f9cf0")) + vbox("", 0, -26, 0, 64, 6, 46, B("#9a6a3f", "#b8864f"))),
  wolle: () => an(-130, 320, vbox("kr-wolle", 0, -26, 0, 52, 52, 52, B("#e0405f", "#c93553", "#ef5a77")) + vbox("", 50, -3, 20, 70, 4, 6, B("#e0405f"))),
  sofa: () => an(440, 270, vbox("", 0, -50, 0, 300, 60, 150, B("#2e7d6b", "#2a7262")) + vbox("", 0, -130, -60, 300, 110, 34, B("#2e7d6b", "#2a7262"))
    + vbox("", -140, -95, 0, 30, 70, 150, B("#286b5c")) + vbox("", 140, -95, 0, 30, 70, 150, B("#286b5c")) + vbox("", -60, -86, 6, 110, 16, 110, B("#3a9a84")) + vbox("", 60, -86, 6, 110, 16, 110, B("#3a9a84"))
    + vbox("", -120, -10, 50, 14, 20, 14, B("#3b2a1a")) + vbox("", 120, -10, 50, 14, 20, 14, B("#3b2a1a")), -90 + 90),
  lichter: () => `<div class="kf-vp" style="transform:translate3d(0,${-RH + 70}px,${ZH + 6}px)">${Array.from({length: 23}, (_, i) => { const x = -560 + i * 51, y = Math.round(Math.sin(i / 22 * Math.PI * 4) ** 2 * 26); return `<i class="kr-birne" style="transform:translate3d(${x}px,${y}px,0);--c:${["#ffd65d", "#ff5fa2", "#5fd4ff", "#8fe388"][i % 4]};animation-delay:${-i * .27}s"></i>`; }).join("")}<i class="kr-kabel"></i></div>`,
  teleskop: () => an(130, -300, vbox("", -24, -60, 0, 8, 120, 8, B("#5a4632")) + vbox("", 24, -60, 0, 8, 120, 8, B("#5a4632")) + vbox("", 0, -60, -24, 8, 120, 8, B("#5a4632"))
    + `<div class="kf-vp" style="transform:translate3d(0,-130px,0) rotateX(35deg)">${vbox("", 0, 0, -30, 34, 34, 150, B("#d9b45a", "#c9a24a"))}${vbox("", 0, 0, 52, 44, 44, 20, B("#3c4456"))}</div>`),
  arcade: () => an(600, 60, vbox("", 0, -170, 0, 130, 340, 120, {v: maler.arcade, alle: M("#2b1a5e", "#341f6e")}) + vbox("", 0, -250, 50, 100, 80, 24, {v: maler.bildschirm, alle: M("#111")})
    + vbox("", 0, -160, 70, 120, 16, 60, B("#1b1240")) + vbox("", -26, -172, 80, 10, 18, 10, B("#ff4d6d")) + vbox("", 20, -170, 84, 14, 8, 14, B("#ffd65d")) + vbox("", 0, -320, 60, 130, 30, 6, B("#ff5fa2")), -90),
  disco: () => `<div class="kf-vp" style="transform:translate3d(0,${-RH + 40}px,40px)"><i class="kr-schnur"></i><div class="kf-vp kr-disco" style="transform:translate3d(0,140px,0)">${vbox("", 0, 0, 0, 90, 90, 90, {alle: maler.disco})}</div></div>`
};
// Deko zu den Originalen. Sie stehen auf 8 freien Plätzen, die der Reihe nach belegt werden.
const DEKO_PLATZ = [[-190, 380], [180, 410], [-460, -290], [-90, -330], [585, -230], [-230, 70], [240, 110], [20, 440], [-560, 400], [430, 415], [-260, -250], [300, -250]];
// Hohe oder schwebende Deko kommt nach hinten, damit sie die Katze nicht verdeckt
const DEKO_HOCH = new Set(["o-wolke", "o-treppe", "o-ufo", "o-auge", "o-gitarre", "o-tzaziki", "o-skelett", "o-pong", "f-angel", "f-schwert"]);
function dekoPlaetze(ids) {
  const frei = DEKO_PLATZ.map((p, i) => i), hinten = [...frei].sort((a, b) => DEKO_PLATZ[a][1] - DEKO_PLATZ[b][1]), belegt = new Set(), erg = [];
  ids.forEach(id => { if (DEKO_HOCH.has(id)) { const i = hinten.find(x => !belegt.has(x)); belegt.add(i); erg.push([id, DEKO_PLATZ[i]]); } });
  ids.forEach(id => { if (!DEKO_HOCH.has(id)) { const i = frei.find(x => !belegt.has(x)); belegt.add(i); erg.push([id, DEKO_PLATZ[i]]); } });
  return erg;
}
const sockel = (h = 40) => vbox("", 0, -h / 2, 0, 110, h, 110, {o: M("#efe9df", "#f6f1e8"), alle: M("#d8cfc2", "#e2dacd")});
const DEKO = {
  "o-big2": () => vbox("", -40, -34, 0, 66, 60, 60, B("#e4352c", "#d42d25", "#ef4a40")) + vbox("", -40, -70, 0, 30, 12, 30, B("#2f8f46")) + vbox("", -40, -26, 31, 28, 6, 4, B("#ffffff"))
    + vbox("", 42, -50, 0, 34, 100, 34, B("#4f9a3a", "#5aa842", "#3e8a2e")) + vbox("", 42, -104, 0, 22, 10, 22, B("#a5d46a")) + vbox("", 42, -60, 18, 22, 6, 4, B("#ffffff")),
  "o-burger": () => sockel(50) + [["#d99a4e", 104, 22], ["#6b3a1f", 112, 20], ["#c0392b", 108, 8], ["#f4c430", 116, 6], ["#58b947", 118, 8], ["#e5a35b", 104, 40]]
    .map(([c, b, h], k, a) => { const y = -50 - a.slice(0, k).reduce((x, e) => x + e[2], 0) - h / 2; return vbox("", 0, y, 0, b, h, b, B(c, tonenHell(c))); }).join("") + vbox("", 0, -160, 0, 70, 10, 70, B("#e5a35b", "#fff3d6")),
  "o-dango": () => vbox("", 0, -6, 0, 130, 12, 90, B("#ffffff", "#f2f2f2")) + `<div class="kf-vp" style="transform:translate3d(0,-40px,0) rotateZ(-35deg)">${vbox("", 0, 0, 0, 160, 6, 6, B("#d9b27a")) + [["#ff9fc0", -40], ["#fffaf0", 0], ["#8fd06a", 40]].map(([c, x]) => vbox("", x, 0, 0, 36, 36, 36, B(c, tonenHell(c)))).join("")}</div>`,
  "o-ufo": () => `<div class="kf-vp kr-schwebe" style="transform:translate3d(0,-200px,0)">${vbox("", 0, 0, 0, 150, 20, 150, B("#9aa6b8", "#b4bfcf")) + vbox("", 0, -24, 0, 70, 34, 70, B("#7fd8ff", "#a6e6ff")) + [0, 1, 2, 3].map(i => vbox("kr-ufolicht", Math.round(Math.cos(i * 1.57) * 64), 12, Math.round(Math.sin(i * 1.57) * 64), 14, 8, 14, B("#ffd65d"))).join("")}<i class="kr-strahl"></i></div>`,
  "o-loaf": () => vbox("", 0, -32, 0, 140, 64, 90, {o: M("#c8894a", "#d4965a"), v: M("#e7b77a"), alle: M("#c8894a", "#bb7d40")}) + vbox("", -38, -74, -10, 24, 20, 20, B("#c8894a")) + vbox("", 38, -74, -10, 24, 20, 20, B("#c8894a"))
    + vbox("", -24, -40, 46, 10, 10, 4, B("#2b1a10")) + vbox("", 24, -40, 46, 10, 10, 4, B("#2b1a10")) + vbox("", 0, -30, 46, 8, 6, 4, B("#e5808f")),
  "o-himmel": () => sockel(30) + [[-30, "#f7f3ea", "#ffd84a", true], [30, "#2b1a24", "#c0141c", false]].map(([x, fell, akz, engel]) =>
    vbox("", x, -60, 0, 44, 60, 40, B(fell, tonenHell(fell))) + vbox("", x, -108, 0, 48, 40, 42, B(fell, tonenHell(fell))) + vbox("", x - 14, -132, 0, 12, 12, 10, B(fell)) + vbox("", x + 14, -132, 0, 12, 12, 10, B(fell))
    + (engel ? vbox("kr-schwebe", x, -150, 0, 50, 6, 50, B(akz, "#fff3a0")) : vbox("", x - 16, -142, 0, 8, 22, 8, B(akz)) + vbox("", x + 16, -142, 0, 8, 22, 8, B(akz)))
    + vbox("", x - 9, -110, 22, 8, 8, 2, B(engel ? "#3b7ad9" : "#ff3030")) + vbox("", x + 9, -110, 22, 8, 8, 2, B(engel ? "#3b7ad9" : "#ff3030"))).join(""),
  "o-gitarre": () => vbox("", 0, -10, 0, 70, 8, 50, B("#222222")) + vbox("", 0, -40, -18, 8, 70, 8, B("#222222"))
    + `<div class="kf-vp" style="transform:translate3d(0,-60px,0) rotateX(-12deg)">${vbox("", 0, -10, 0, 90, 80, 22, B("#c0392b", "#d0493b")) + vbox("", 0, -64, 0, 70, 50, 22, B("#c0392b", "#d0493b")) + vbox("", 0, -26, 12, 24, 24, 2, B("#2b1a10")) + vbox("", 0, -150, 0, 14, 130, 10, B("#6b3f1f")) + vbox("", 0, -222, 0, 22, 26, 10, B("#2b1a10"))}</div>`,
  "o-becher": () => vbox("", 0, -60, 0, 100, 120, 100, {o: M("#4a2a14", "#5a341a"), alle: M("#ffffff", "#f1f1f1")}) + vbox("", 62, -66, 0, 22, 60, 16, B("#f1f1f1")) + vbox("", 0, -72, 51, 60, 30, 2, B("#ff5fa2"))
    + `<i class="kr-dampf" style="transform:translate3d(-10px,-150px,0)"></i><i class="kr-dampf" style="transform:translate3d(16px,-160px,0);animation-delay:-1s"></i>`,
  "o-tzaziki": () => vbox("", 0, -40, 0, 120, 80, 100, B("#ffd84a", "#f2c230", "#ffe680")) + vbox("", 0, -96, 0, 90, 30, 90, B("#ffffff", "#f6f6f6")) + vbox("", 0, -112, 0, 76, 6, 76, B("#eef6e8", "#cfe8c2", "#7fbf6a"))
    + vbox("", -45, -170, -40, 10, 120, 10, B("#ffd84a")) + vbox("", 45, -170, -40, 10, 120, 10, B("#ffd84a")) + vbox("", 0, -232, -40, 110, 14, 14, B("#ffd84a")) + `<i class="kr-heilig" style="transform:translate3d(0,-150px,0)"></i>`,
  "o-treppe": () => vbox("", 0, -330, 0, 16, 660, 16, B("#5a5f6e")) + Array.from({length: 16}, (_, i) => `<div class="kf-vp" style="transform:translate3d(0,${-30 - i * 40}px,0) rotateY(${i * 40}deg)">${vbox("", 46, 0, 0, 84, 10, 40, B("#8a5d36", "#9a6a3f"))}${vbox("", 86, -40, 0, 4, 80, 4, B("#2b2b2b"))}</div>`).join(""),
  "o-skelett": () => `<div class="kf-vp kr-tanz">${vbox("", 0, -150, 0, 50, 48, 44, B("#f3efe4", "#e6e1d2")) + vbox("", -10, -152, 23, 10, 10, 2, B("#111111")) + vbox("", 10, -152, 23, 10, 10, 2, B("#111111"))
    + vbox("", 0, -100, 0, 12, 60, 12, B("#efe9dc")) + [0, 1, 2].map(i => vbox("", 0, -116 + i * 16, 0, 46, 6, 26, B("#efe9dc"))).join("") + vbox("", 0, -66, 0, 40, 12, 20, B("#efe9dc"))
    + `<div class="kf-vp" style="transform:translate3d(-26px,-120px,0)"><div class="kf-vp kr-arm l">${vbox("", -8, 22, 0, 8, 50, 8, B("#efe9dc"))}</div></div><div class="kf-vp" style="transform:translate3d(26px,-120px,0)"><div class="kf-vp kr-arm r">${vbox("", 8, 22, 0, 8, 50, 8, B("#efe9dc"))}</div></div>`
    + vbox("", -12, -30, 0, 8, 60, 8, B("#efe9dc")) + vbox("", 12, -30, 0, 8, 60, 8, B("#efe9dc"))}</div>`,
  "o-baer": () => vbox("", 0, -40, 0, 70, 70, 56, B("#a0683a", "#94603a")) + vbox("", 0, -100, 0, 60, 54, 50, B("#a0683a", "#94603a")) + vbox("", -26, -132, 0, 18, 18, 14, B("#7a4a26")) + vbox("", 26, -132, 0, 18, 18, 14, B("#7a4a26"))
    + vbox("", 0, -92, 28, 26, 18, 6, B("#e2c49a")) + vbox("", 0, -96, 32, 8, 6, 2, B("#2b1a10")) + vbox("", -12, -110, 26, 6, 6, 2, B("#111111")) + vbox("", 12, -110, 26, 6, 6, 2, B("#111111"))
    + vbox("", -42, -48, 10, 18, 40, 18, B("#a0683a")) + vbox("", 42, -48, 10, 18, 40, 18, B("#a0683a")) + vbox("", 0, -48, 29, 30, 22, 2, B("#ff5f8a"))
};

Object.assign(DEKO, {
  "o-brot": () => vbox("", 0, -6, 0, 150, 12, 96, B("#b07a45", "#c08850")) + vbox("", -10, -40, 0, 112, 56, 66, B("#c98a4a", "#d99a5a", "#e8b070"))
    + [0, 1, 2].map(i => vbox("", -38 + i * 26, -66, 0, 6, 4, 60, B("#f6d9a8"))).join("") + vbox("", 64, -24, 0, 20, 30, 62, {o: M("#f7e2b8"), alle: M("#f2d6a0", "#e8c98c")}),
  "o-wolke": () => `<div class="kf-vp kr-schwebe" style="transform:translate3d(0,-330px,0)">${[[-40, 0, 70], [10, -20, 90], [60, 4, 66], [14, 16, 110]].map(([x, y, g]) => vbox("", x, y, 0, g, g * .7, g * .8, B("#e8ecf2", "#f6f8fb", "#d0d6e0"))).join("")}
    ${Array.from({length: 7}, (_, i) => `<div class="kf-vp kr-tropfen" style="transform:translate3d(${-50 + i * 17}px,50px,${(i % 3 - 1) * 20}px);animation-delay:${-i * .17}s">${vbox("", 0, 0, 0, 5, 16, 5, B("#7fc8ff"))}</div>`).join("")}</div>`
    + vbox("", 0, -4, 0, 120, 6, 80, B("#5a9ad6", "#6aaae6")),
  "o-auge": () => vbox("", 0, -60, 0, 16, 120, 16, B("#3c4456")) + vbox("", 0, -6, 0, 70, 12, 70, B("#2b3140"))
    + `<div class="kf-vp kr-schwebe" style="transform:translate3d(0,-170px,0)">${vbox("", 0, 0, 0, 96, 96, 96, B("#f4f1ec", "#ffffff", "#e6e1d8"))}${vbox("", 0, 0, 49, 52, 52, 4, B("#3b7ad9", "#4a8ae9"))}${vbox("", 0, 0, 51, 24, 24, 4, B("#111111"))}${vbox("", 10, -10, 53, 8, 8, 2, B("#ffffff"))}${vbox("kr-lid", 0, -24, 50, 100, 50, 6, B("#e8c8b0"))}</div>`,
  "o-gericht": () => vbox("", 0, -55, 0, 170, 110, 80, {v: M("#4a2c16", "#5a3a20"), alle: M("#6b4426", "#5e3b20")}) + vbox("", 0, -114, 0, 186, 10, 96, B("#7a5232", "#8a6242"))
    + vbox("", 0, -60, 41, 80, 40, 2, B("#d4a840")) + `<div class="kf-vp kr-hammer" style="transform:translate3d(30px,-130px,10px)">${vbox("", 0, -10, 0, 50, 22, 22, B("#5a3418", "#6a4428"))}${vbox("", 0, -10, 32, 8, 8, 50, B("#7a5232"))}</div>` + vbox("", -40, -122, 10, 40, 6, 30, B("#3a2414")),
  "o-schnecke": () => `<div class="kf-vp kr-kriechen">${vbox("", 0, -12, 0, 130, 24, 44, B("#c6d96a", "#d6e97a")) + vbox("", 58, -40, 0, 22, 46, 26, B("#c6d96a"))
    + vbox("", 52, -72, -8, 4, 22, 4, B("#9ab84a")) + vbox("", 52, -72, 8, 4, 22, 4, B("#9ab84a")) + vbox("", 52, -86, -8, 8, 8, 8, B("#222222")) + vbox("", 52, -86, 8, 8, 8, 8, B("#222222"))
    + vbox("", -14, -64, 0, 80, 80, 50, B("#a4643a", "#b4744a", "#94542a")) + vbox("", -14, -64, 26, 50, 50, 2, B("#d4945a")) + vbox("", -14, -64, 27, 20, 20, 2, B("#7a4420"))
    + vbox("", -14, -64, -26, 80, 10, 2, B("#e02a2a")) + vbox("", -14, -50, -26, 80, 10, 2, B("#ffffff"))}</div>`,
  "o-eichhorn": () => vbox("", 0, -36, 0, 54, 64, 48, B("#c8642a", "#d8743a")) + vbox("", 0, -86, 8, 46, 42, 42, B("#c8642a", "#d8743a")) + vbox("", -14, -112, 8, 10, 16, 8, B("#a8441a")) + vbox("", 14, -112, 8, 10, 16, 8, B("#a8441a"))
    + vbox("", -10, -88, 30, 6, 6, 2, B("#111111")) + vbox("", 10, -88, 30, 6, 6, 2, B("#111111")) + vbox("", 0, -40, 25, 30, 40, 2, B("#f2d6b0"))
    + vbox("", 0, -60, -46, 44, 70, 40, B("#d8743a", "#e8844a")) + vbox("", 0, -116, -56, 40, 50, 36, B("#d8743a", "#e8844a")) + vbox("", 0, -146, -40, 34, 26, 30, B("#e8844a"))
    + vbox("", 0, -52, 30, 22, 26, 20, B("#8a5a2a", "#a06a32")) + vbox("", 0, -68, 30, 16, 8, 16, B("#5a3a1a")),
  "o-triade": () => vbox("", 0, -8, 0, 170, 16, 70, B("#2a2030", "#3a2a40")) + [[-55, 80, "#8a2be2"], [0, 120, "#d01e3c"], [55, 96, "#2bd0a0"]].map(([x, h, c]) =>
    vbox("", x, -16 - h / 2, 0, 30, h, 30, B("#1a1a1f", "#242429")) + `<div class="kf-vp kr-flamme" style="transform:translate3d(${x}px,${-30 - h}px,0);--c:${c}">${vbox("", 0, 0, 0, 14, 24, 14, B(c, "#ffffff"))}</div>`).join(""),
  "o-truhe": () => vbox("", 0, -34, 0, 130, 68, 86, {v: M("#6b3f1f", "#7a4a26"), alle: M("#5a3418", "#6b3f1f")}) + vbox("", 0, -34, 44, 134, 10, 2, B("#d4a840")) + vbox("", 0, -40, 45, 16, 22, 4, B("#e0b850"))
    + [[-36, -74, -10], [-6, -80, 8], [24, -76, -6], [44, -72, 12], [6, -90, -4]].map(([x, y, z]) => vbox("", x, y, z, 26, 10, 26, B("#ffd84a", "#f2c230", "#ffe680"))).join("")
    + `<div class="kf-vp" style="transform:translate3d(0,-70px,-44px) rotateX(-65deg)">${vbox("", 0, -24, 0, 130, 48, 14, B("#7a4a26", "#8a5a36"))}</div>`,
  "o-jacuzzi": () => vbox("", 0, -30, -64, 190, 60, 14, B("#e8eef4", "#f6fafd")) + vbox("", 0, -30, 64, 190, 60, 14, B("#e8eef4", "#f6fafd")) + vbox("", -88, -30, 0, 14, 60, 114, B("#e8eef4", "#f6fafd")) + vbox("", 88, -30, 0, 14, 60, 114, B("#e8eef4", "#f6fafd"))
    + vbox("", 0, -24, 0, 162, 40, 114, B("#3ab0e0", "#5ac8f0")) + Array.from({length: 8}, (_, i) => `<i class="kr-blase" style="transform:translate3d(${-60 + (i * 37) % 120}px,-50px,${-40 + (i * 23) % 80}px);animation-delay:${-i * .3}s"></i>`).join("")
    + vbox("", 70, -76, -50, 30, 30, 4, B("#ffffff")) + vbox("", -60, -64, -58, 26, 8, 20, B("#ffd84a")),
  "o-motorrad": () => `<div class="kf-vp" style="transform:rotateY(35deg)">${[-70, 70].map(x => vbox("", x, -34, 0, 64, 64, 18, B("#1a1a1f", "#2a2a30")) + vbox("", x, -34, 0, 24, 24, 22, B("#9aa6b8"))).join("")}${vbox("", 0, -74, 0, 120, 22, 22, B("#c0141c", "#d0242c"))}${vbox("", -20, -96, 0, 60, 14, 30, B("#222222"))}${vbox("", 60, -110, 0, 14, 60, 14, B("#9aa6b8"))}${vbox("", 60, -142, 0, 10, 10, 70, B("#2a2a30"))}${vbox("", 80, -96, 0, 10, 20, 24, B("#fff3a0"))}</div>`,
  "o-pong": () => vbox("", 0, -90, 0, 120, 180, 90, {v: M("#2a2a30"), alle: M("#d84a2a", "#c83a1a")}) + vbox("", 0, -120, 46, 96, 72, 2, B("#0a0a0a"))
    + vbox("", -40, -120, 48, 4, 20, 2, B("#ffffff")) + vbox("", 40, -120, 48, 4, 20, 2, B("#ffffff")) + `<div class="kf-vp kr-pongball" style="transform:translate3d(0,-120px,49px)">${vbox("", 0, 0, 0, 6, 6, 2, B("#ffffff"))}</div>`
    + vbox("", 0, -60, 54, 100, 14, 20, B("#1a1a1f")) + vbox("", -26, -70, 60, 10, 10, 10, B("#ffd65d")) + vbox("", 26, -70, 60, 10, 10, 10, B("#5fd4ff")),
  "o-schwamm": () => vbox("", 0, -18, 0, 80, 36, 54, B("#f4d23a", "#ffe24a", "#e4c22a")) + vbox("", 0, -40, 0, 80, 8, 54, B("#3a9a4a")) + vbox("", 0, -20, 28, 70, 20, 2, B("#e4b81a"))
    + `<div class="kf-vp" style="transform:translate3d(70px,-60px,0) rotateZ(18deg)">${vbox("", 0, -30, 0, 8, 90, 8, B("#2a2a30"))}${vbox("", 0, 30, 0, 44, 40, 4, B("#9aa6b8", "#b4bfcf"))}</div>`,
  "o-koerbchen": () => vbox("", 0, -20, 0, 130, 40, 100, B("#b8864f", "#c8965f", "#a8763f")) + vbox("", 0, -44, 0, 110, 8, 80, B("#e8d8f0")) + vbox("", 0, -64, 4, 46, 40, 40, B("#9a9fa8", "#aab0b8"))
    + vbox("", -15, -90, 4, 12, 14, 10, B("#9a9fa8")) + vbox("", 15, -90, 4, 12, 14, 10, B("#9a9fa8")) + vbox("", -9, -66, 25, 6, 6, 2, B("#1a1a1a")) + vbox("", 9, -66, 25, 6, 6, 2, B("#1a1a1a")) + vbox("", 0, -58, 25, 6, 4, 2, B("#f29bb0"))
    + `<i class="kr-zzz" style="transform:translate3d(30px,-110px,0)">z</i>`,
  "f-pokal": () => sockel(30) + vbox("", 0, -50, 0, 50, 14, 50, B("#c9971b", "#d9a72b")) + vbox("", 0, -78, 0, 18, 44, 18, B("#ffd84a", "#f2c230")) + vbox("", 0, -124, 0, 80, 50, 80, B("#ffd84a", "#f2c230", "#ffe680"))
    + vbox("", -46, -128, 0, 14, 30, 10, B("#ffd84a")) + vbox("", 46, -128, 0, 14, 30, 10, B("#ffd84a")) + vbox("kr-schwebe", 0, -172, 0, 50, 22, 14, B("#4aa3ff", "#6ab3ff")) + vbox("", 30, -172, 0, 14, 22, 8, B("#4aa3ff")),
  "f-koi": () => vbox("", 0, -12, 0, 170, 24, 130, B("#8a8f98", "#9aa0a8", "#7a7f88")) + vbox("", 0, -20, 0, 140, 12, 100, B("#2a7fc0", "#3a8fd0"))
    + `<div class="kf-vp kr-kreisen" style="transform:translate3d(0,-28px,0)">${vbox("", 36, 0, 0, 34, 8, 14, B("#ff7a2a", "#ffffff"))}${vbox("", 18, 0, 0, 12, 6, 10, B("#ff7a2a"))}</div>`,
  "f-krake": () => vbox("", 0, -78, 0, 76, 70, 70, B("#9a4adf", "#aa5aef")) + vbox("", -16, -82, 36, 12, 14, 2, B("#111111")) + vbox("", 16, -82, 36, 12, 14, 2, B("#111111"))
    + [[-40, -30], [-14, -40], [14, -40], [40, -30]].map(([x, z]) => vbox("", x, -22, z + 44, 16, 44, 16, B("#8a3acf", "#9a4adf"))).join("") + [[-40, 30], [40, 30]].map(([x, z]) => vbox("", x, -22, z - 20, 16, 44, 16, B("#8a3acf"))).join(""),
  "f-schwert": () => vbox("", 0, -60, -20, 12, 120, 12, B("#5e3d22")) + vbox("", 0, -6, -20, 80, 12, 60, B("#5e3d22")) + vbox("", 0, -150, -26, 200, 70, 8, B("#7a5232", "#8a6242"))
    + vbox("", -10, -150, -18, 110, 34, 8, B("#2a6ab0", "#3a7ac0")) + vbox("", 70, -150, -18, 70, 6, 6, B("#c0c8d8")) + vbox("", -70, -150, -18, 20, 44, 6, B("#2a6ab0")) + vbox("", -6, -172, -18, 26, 14, 6, B("#2a6ab0")),
  "f-gold": () => sockel(40) + `<div class="kf-vp kr-schwebe" style="transform:translate3d(0,-110px,0)">${vbox("", 0, 0, 0, 80, 44, 24, B("#ffd84a", "#f2c230", "#ffe680"))}${vbox("", -50, 0, 0, 24, 40, 10, B("#f2c230"))}${vbox("", 26, -6, 13, 8, 8, 2, B("#111111"))}</div><i class="kr-heilig" style="transform:translate3d(0,-110px,0)"></i>`,
  "f-stiefel": () => vbox("", 0, -40, 0, 44, 80, 50, B("#5a4632", "#6a5642")) + vbox("", 22, -14, 0, 60, 28, 50, B("#5a4632", "#6a5642")) + vbox("", 0, -82, 0, 48, 6, 54, B("#3a2a1a"))
    + vbox("", 0, -110, 0, 6, 60, 6, B("#3a9a4a")) + [[0, -150, 0], [-12, -140, 0], [12, -140, 0], [0, -140, 12], [0, -140, -12]].map(([x, y, z]) => vbox("", x, y, z, 14, 14, 14, B(x || z ? "#ff7ab6" : "#ffd84a"))).join(""),
  "f-napf": () => vbox("", 0, -16, 0, 110, 32, 90, B("#ffd84a", "#f2c230", "#ffe680")) + [[-26, -10], [0, 8], [24, -6], [-6, -20]].map(([x, z], i) => vbox("", x, -38 - i % 2 * 6, z, 40, 12, 16, B(["#8aa6c8", "#ff9a6a", "#c0c8d8", "#7fc8ff"][i]))).join(""),
  "f-angel": () => vbox("", 0, -6, 0, 70, 12, 70, B("#5e3d22")) + `<div class="kf-vp" style="transform:translate3d(0,-10px,0) rotateZ(14deg)">${vbox("", 0, -150, 0, 8, 300, 8, B("#3a2414", "#5a3a20"))}${vbox("", 6, -60, 6, 16, 16, 10, B("#9aa6b8"))}</div>`
    + vbox("", 70, -150, 0, 14, 14, 14, B("#e0303a", "#ffffff"))
});

// Accessoires an der Katze (Koordinaten im Kopf- bzw. Körpergelenk)
const ZUBEHOER = {
  partyhut: () => [[90, 26, "#ff5fa2"], [66, 26, "#ffd65d"], [44, 26, "#5fd4ff"], [24, 24, "#8fe388"]].map(([b, h, c], i) => vbox("", 0, -165 - i * 26, 0, b, h, b, B(c))).join("") + vbox("", 0, -270, 0, 22, 22, 22, B("#ffffff")),
  zauberhut: () => vbox("", 0, -156, 0, 230, 12, 210, B("#2b2a6b", "#332f7a")) + [[130, 50], [96, 50], [64, 46], [36, 40]].map(([b, h], i) => vbox("", i * 6, -186 - i * 46, -i * 6, b, h, b, B("#2b2a6b", "#332f7a", "#ffd65d"))).join(""),
  krone: () => Array.from({length: 10}, (_, i) => { const a = i / 10 * Math.PI * 2; return vbox("", Math.round(Math.cos(a) * 62), -168, Math.round(Math.sin(a) * 52), 24, i % 2 ? 26 : 46, 24, B("#ffd84a", "#f2c230", "#ffe680")); }).join("") + vbox("", 0, -190, 56, 18, 18, 10, B("#ff2f63")),
  heiligenschein: () => `<div class="kf-vp kr-schein">${Array.from({length: 12}, (_, i) => { const a = i / 12 * Math.PI * 2; return vbox("", Math.round(Math.cos(a) * 80), -240, Math.round(Math.sin(a) * 80), 18, 10, 18, B("#fff3a0", "#ffd84a")); }).join("")}</div>`,
  brille: () => vbox("", -46, -88, 80, 70, 40, 8, B("#111216")) + vbox("", 46, -88, 80, 70, 40, 8, B("#111216")) + vbox("", 0, -96, 80, 26, 8, 8, B("#111216"))
    + vbox("", -104, -96, 40, 8, 8, 80, B("#111216")) + vbox("", 104, -96, 40, 8, 8, 80, B("#111216")),
  schleife: () => vbox("", 0, -168, 64, 22, 22, 14, B("#d01e3c")) + vbox("", -30, -168, 62, 40, 34, 12, B("#e8304f", "#d01e3c")) + vbox("", 30, -168, 62, 40, 34, 12, B("#e8304f", "#d01e3c")),
  halsband: () => vbox("", 0, -172, 0, 138, 16, 128, B("#d01e3c")) + vbox("kr-gloeckchen", 0, -150, 66, 22, 22, 22, B("#ffd84a", "#f2c230"))
};

// ---------- Was gerade gezeigt wird: dein Zimmer oder (beim Besuch) das eines anderen ----------
let besuch = null;   // {name, aktiv, poster, deko, vitrine}
const daten = () => besuch || (() => { const r = raumStand(); return {aktiv: r.aktiv, poster: r.poster, deko: r.deko, vitrine: st().vitrine || []}; })();

// ---------- Vitrine und Poster ----------
const kartenBild = id => { const k = g.nachId?.[id]; return k?.bild ? `url('${k.bild.replace(/'/g, "%27").replace(/"/g, "%22")}')` : ""; };
function vitrineHTML() {
  const v = (daten().vitrine || []).filter(e => g.nachId[e.id]).slice(0, 6);
  const holz = B("#5e3d22", "#66432a");
  let h = vbox("", 0, -10, 0, 90, 20, 320, holz) + vbox("", 0, -410, 0, 90, 20, 320, holz) + vbox("", -40, -210, 0, 10, 400, 320, holz)
    + vbox("", 0, -210, -155, 90, 400, 10, holz) + vbox("", 0, -210, 155, 90, 400, 10, holz);
  [-140, -280].forEach(y => { h += vbox("", 0, y, 0, 80, 8, 300, B("#d8c8a8", "#e2d4b6")); });
  v.forEach((e, i) => {
    const reihe = Math.floor(i / 2), spalte = i % 2, y = -26 - reihe * 140, z = spalte ? 70 : -70;
    h += flaeche(`kr-vkarte${e.shiny ? " shiny" : ""}`, 82, 114, `translate3d(4px,${y - 57}px,${z}px) rotateY(90deg)`, kartenBild(e.id));
  });
  h += flaeche("kr-glas vorne", 320, 400, "translate3d(46px,-210px,0) rotateY(90deg)", "");
  return an(XL + 48, -40, `<div class="kf-vp kr-vitrine">${h}${v.length || besuch ? "" : `<i class="kr-schild" style="transform:translate3d(50px,-210px,0) rotateY(90deg)">Vitrine leer – im Gacha bestücken</i>`}</div>`);
}
const POSTER_X = [-470, -250, -30];
function posterHTML() {
  const r = daten();
  return POSTER_X.map((x, i) => {
    const id = r.poster?.[i], bild = id && kartenBild(id);
    return `<div class="kf-vp" style="transform:translate3d(${x}px,-520px,${ZH + 8}px)">${vbox("", 0, 0, -4, 166, 226, 8, B("#2a2018", "#33281e"))}
      ${flaeche(`kr-poster${bild ? "" : " leer"}`, 146, 206, "translateZ(1px)", bild, bild || besuch ? "" : "<b>+</b><small>Poster</small>")}${besuch ? "" : `<button type="button" class="kr-poster-knopf" data-kr-poster="${i}" aria-label="Poster ${i + 1} wählen"></button>`}</div>`;
  }).join("");
}
function fensterHTML() {
  const h = new Date().getHours(), nacht = h < 7 || h >= 20, daemmer = !nacht && (h < 9 || h >= 18);
  const himmel = nacht ? "linear-gradient(#0b1033,#1d2a6b)" : daemmer ? "linear-gradient(#ff9a6b,#ffd08a 60%,#ffe9b8)" : "linear-gradient(#5fb3ff,#bfe3ff)";
  const deko = nacht ? `<i class="kr-mond"></i>` + Array.from({length: 14}, (_, i) => `<i class="kr-stern" style="left:${(i * 37) % 95}%;top:${(i * 53) % 80}%;animation-delay:${-i * .4}s"></i>`).join("")
    : `<i class="kr-wolke" style="top:22%"></i><i class="kr-wolke klein" style="top:52%;animation-delay:-12s"></i>`;
  const rahmen = B("#f4efe6", "#ebe4d8");
  return `<div class="kf-vp" style="transform:translate3d(300px,-500px,${ZH + 6}px)">${flaeche("kr-himmel", 300, 250, "translateZ(0)", himmel, deko)}
    ${vbox("", 0, -131, 4, 320, 14, 14, rahmen)}${vbox("", 0, 131, 8, 340, 14, 26, rahmen)}${vbox("", -157, 0, 4, 14, 260, 14, rahmen)}${vbox("", 157, 0, 4, 14, 260, 14, rahmen)}${vbox("", 0, 0, 4, 10, 250, 10, rahmen)}${vbox("", 0, 0, 4, 300, 10, 10, rahmen)}</div>`;
}

// ---------- Zusammenbauen ----------
let el = null, welt = null, kam = {th: -12, ph: 16, zoom: 1}, idleT = null, kopfT = null;
function katzeHTML() {
  const r = daten(), f = NACH_ID[r.aktiv.fell], skin = f?.slot === "fell" && (besuch || hat(f)) ? f.skin : "standard";
  const auto = skin === "volvo";   // Auto-Modell: nur Hüte aufs Dach, keine Brille und kein Halsband
  const kopf = [r.aktiv.kopf, auto ? null : r.aktiv.augen].filter(id => ZUBEHOER[id]).map(id => ZUBEHOER[id]()).join(""), hals = !auto && ZUBEHOER[r.aktiv.hals] ? ZUBEHOER[r.aktiv.hals]() : "";
  return `<div class="kf-vp kr-katze" style="transform:translate3d(0,0,40px)">${V.raumKatze(skin).replace("§KOPF§", kopf).replace("§HALS§", hals)}</div>`;
}
function weltHTML() {
  const r = daten(), wandM = WAND_M[r.aktiv.wand] || maler.tapete, bodenM = BODEN_M[r.aktiv.boden] || maler.holz;
  const moebel = Object.entries(r.aktiv).filter(([slot, id]) => !["kopf", "augen", "hals", "wand", "boden"].includes(slot) && NACH_ID[id]?.slot === slot).map(([, id]) => id === "goldbaum" ? MOEBEL.kratzbaum(true) : MOEBEL[id]?.() || "").join("");
  const deko = dekoPlaetze((r.deko || []).filter(id => DEKO[id]).slice(0, DEKO_MAX)).map(([id, [x, z]]) => an(x, z, DEKO[id]())).join("");
  return flaeche("kr-boden", RB, RT, "rotateX(90deg)", tex(RB, RT, bodenM, 11))
    + flaeche("kr-wand hinten", RB, RH, `translate3d(0,${-RH / 2}px,${ZH}px)`, tex(RB, RH, wandM, 12))
    + flaeche("kr-wand links", RT, RH, `translate3d(${XL}px,${-RH / 2}px,0) rotateY(90deg)`, tex(RT, RH, wandM, 13))
    + vbox("", 0, -10, ZH + 6, RB, 20, 12, B("#f4efe6", "#e8e1d4")) + vbox("", XL + 6, -10, 0, 12, 20, RT, B("#f4efe6", "#e8e1d4"))
    + fensterHTML() + posterHTML() + vitrineHTML() + moebel + deko + katzeHTML() + leckerliHaufen()
    + `<i class="kr-schatten" style="transform:translate3d(0,-1px,60px) rotateX(90deg)"></i>`;
}
function leckerliHaufen() {
  if (besuch) return "";
  const heute = new Date().toLocaleDateString("de-DE"), r = lsGet("raumGaeste", {});
  const n = Math.min(6, r.tag === heute ? (r.gaeste || []).reduce((a, x) => a + (x.leckerli || 0), 0) : 0);
  return n ? an(85, 200, vbox("", 0, -4, 0, 100, 8, 70, B("#ffffff", "#f0f0f0")) + Array.from({length: n}, (_, i) => `<div class="kf-vp" style="transform:translate3d(${(i % 3) * 26 - 26}px,${-10 - Math.floor(i / 3) * 14}px,${(i % 2) * 18 - 9}px) rotateY(${i * 55}deg)">${leckerliVoxel()}</div>`).join("")) : "";
}
function kameraSetzen() {
  if (!welt) return;
  const W = el.querySelector(".kr-szene").clientWidth, H = el.querySelector(".kr-szene").clientHeight;
  const k = Math.min(W / 1500, H / 1050) * kam.zoom;
  welt.style.transform = `translate3d(0,${Math.round(220 * k)}px,0) scale3d(${k},${k},${k}) rotateX(${-kam.ph}deg) rotateY(${kam.th}deg)`;
}
function raumNeu() {
  if (!welt) return;
  welt.innerHTML = weltHTML();
  kameraSetzen();
}

// ---------- Store ----------
let storeTab = "katze", storeOffen = true;
function storeZeigen() {
  const box = el?.querySelector(".kr-store-inhalt"); if (!box) return;
  const r = raumStand(), s = st();
  el.querySelector("#krStaub").textContent = s.staub;
  if (storeTab === "poster") {
    box.innerHTML = `<p class="kr-tipp">Wähle für jedes der 3 Poster an der Wand eine Karte aus deiner Sammlung.</p>
      ${[0, 1, 2].map(i => { const id = r.poster[i], k = id && g.nachId[id];
        return `<div class="kr-item"><span class="kr-item-bild">${k?.bild ? `<img src="${esc(k.bild)}" alt="">` : "🖼"}</span><div><b>Poster ${i + 1}</b><small>${k ? esc(k.titel) : "leer"}</small></div>
          <div class="kr-item-k"><button type="button" data-kr-poster="${i}">Wählen</button>${k ? `<button type="button" class="grau" data-kr-poster-weg="${i}">✕</button>` : ""}</div></div>`; }).join("")}
      <p class="kr-tipp">Du kannst auch direkt auf ein Poster im Raum klicken.</p>`;
    return;
  }
  if (storeTab === "orig") {
    const voll = r.deko.length >= DEKO_MAX;
    box.innerHTML = `<p class="kr-tipp">Deko zu Babachu-Originalen. Kaufen kannst du sie, sobald du die passende Karte besitzt. Bis zu ${DEKO_MAX} Stück stehen gleichzeitig im Zimmer (${r.deko.length}/${DEKO_MAX}).</p>` + KATALOG.filter(x => x.kat === "orig").map(x => {
      const besitz = hat(x), aktiv = r.deko.includes(x.id), da = kartenDa(x), karten = x.karten.map(id => g.nachId["ORIG:" + id]).filter(Boolean);
      const bild = karten[0]?.bild ? `<img src="${esc(karten[0].bild)}" alt="">` : "⭐";
      const knopf = besitz ? `<button type="button" class="${aktiv ? "grau" : ""}" data-kr-deko="${x.id}" ${!aktiv && voll ? 'disabled title="Alle Plätze belegt"' : ""}>${aktiv ? "Entfernen" : "Aufstellen"}</button>`
        : da ? `<button type="button" class="kaufen" data-kr-kauf="${x.id}" ${s.staub < x.preis ? "disabled" : ""}>${x.preis} ✨</button>` : `<span class="kr-schloss">🔒</span>`;
      const info = besitz ? `<small>Gekauft${aktiv ? " · steht im Zimmer" : ""}</small>` : `<small class="${da ? "" : "kr-frei"}">${da ? "Karte vorhanden – kaufbar" : `Besitze ${karten.map(k => `„${esc(k.titel)}“`).join(" + ") || "die Karte"}`}</small>`;
      return `<div class="kr-item${aktiv ? " aktiv" : ""}${!da && !besitz ? " gesperrt" : ""}"><span class="kr-item-bild">${bild}</span><div><b>${esc(x.name)}</b>${info}</div><div class="kr-item-k">${knopf}</div></div>`;
    }).join("");
    return;
  }
  if (storeTab === "angel") {
    const voll = r.deko.length >= DEKO_MAX;
    box.innerHTML = `<p class="kr-tipp">Deko aus dem Angeln – du schaltest sie mit deinen Fängen frei. Platz: ${r.deko.length}/${DEKO_MAX}.</p>
      <button type="button" class="kr-angeln-knopf" data-kr-angeln>🎣 Angeln gehen</button>` + KATALOG.filter(x => x.kat === "angel").map(x => {
      const frei = istFrei(x), aktiv = r.deko.includes(x.id), wert = freiWert(x);
      const knopf = frei ? `<button type="button" class="${aktiv ? "grau" : ""}" data-kr-deko="${x.id}" ${!aktiv && voll ? 'disabled title="Alle Plätze belegt"' : ""}>${aktiv ? "Entfernen" : "Aufstellen"}</button>` : `<span class="kr-schloss" title="${esc(x.frei[2])}">🔒</span>`;
      const info = frei ? `<small>🏅 Freigeschaltet${aktiv ? " · steht im Zimmer" : ""}</small>` : `<small class="kr-frei">${esc(x.frei[2])} · ${Math.min(wert, x.frei[1])}/${x.frei[1]}</small><span class="kr-balken"><i style="width:${Math.min(100, wert / x.frei[1] * 100)}%"></i></span>`;
      return `<div class="kr-item${aktiv ? " aktiv" : ""}${frei ? "" : " gesperrt"}"><span class="kr-item-bild">${x.icon}</span><div><b>${esc(x.name)}</b>${info}</div><div class="kr-item-k">${knopf}</div></div>`;
    }).join("");
    return;
  }
  const liste = KATALOG.filter(x => x.kat === storeTab);
  const slotName = {kopf: "Kopf", augen: "Augen", hals: "Hals", wand: "Tapete", boden: "Boden"};
  const fellHTML = x => {
    const frei = hat(x), aktiv = r.aktiv.fell === x.id, k = g.nachId["ORIG:" + x.karten[0]];
    const bild = k?.bild ? `<img src="${esc(k.bild)}" alt="">` : x.icon;
    const knopf = frei ? `<button type="button" class="${aktiv ? "grau" : ""}" data-kr-an="${x.id}">${aktiv ? "Ablegen" : "Anziehen"}</button>` : `<span class="kr-schloss">🔒</span>`;
    const info = frei ? `<small>${x.auto ? "Modell" : "Fell"}${aktiv ? x.auto ? " · steht im Zimmer" : " · trägt sie gerade" : ""}</small>` : `<small class="kr-frei">Besitze „${esc(k?.titel || x.name)}“</small>`;
    return `<div class="kr-item${aktiv ? " aktiv" : ""}${frei ? "" : " gesperrt"}"><span class="kr-item-bild">${bild}</span><div><b>${esc(x.name)}</b>${info}</div><div class="kr-item-k">${knopf}</div></div>`;
  };
  const felle = storeTab === "katze" ? `<p class="kr-tipp">🐾 Fell: Deine Katze sieht aus wie eine andere echte Katze (oder wird zum Auto) – auch auf der Startseite. Frei, solange du ihre Karte besitzt.</p>${liste.filter(x => x.slot === "fell").map(fellHTML).join("")}<p class="kr-tipp">🎩 Zubehör</p>` : "";
  box.innerHTML = felle + liste.filter(x => x.slot !== "fell").map(x => {
    const besitz = hat(x), aktiv = r.aktiv[x.slot] === x.id, gesperrt = x.frei && !istFrei(x);
    let knopf;
    if (besitz) knopf = x.kat === "wand" ? (aktiv ? `<span class="kr-aktiv">✓ aktiv</span>` : `<button type="button" data-kr-an="${x.id}">Benutzen</button>`)
      : `<button type="button" class="${aktiv ? "grau" : ""}" data-kr-an="${x.id}">${aktiv ? "Entfernen" : x.kat === "katze" ? "Anziehen" : "Aufstellen"}</button>`;
    else if (gesperrt) knopf = `<span class="kr-schloss" title="${esc(x.frei[2])}">🔒</span>`;
    else knopf = `<button type="button" class="kaufen" data-kr-kauf="${x.id}" ${s.staub < x.preis ? "disabled" : ""}>${x.preis ? `${x.preis} ✨` : "Gratis"}</button>`;
    const info = gesperrt ? `<small class="kr-frei">${esc(x.frei[2])} · ${Math.min(freiWert(x), x.frei[1])}/${x.frei[1]}</small><span class="kr-balken"><i style="width:${Math.min(100, freiWert(x) / x.frei[1] * 100)}%"></i></span>`
      : `<small>${x.frei ? "🏅 Freigeschaltet" : besitz ? "Gekauft" : x.preis ? "" : "Gratis"}${slotName[x.slot] ? ` · ${slotName[x.slot]}` : ""}</small>`;
    return `<div class="kr-item${aktiv ? " aktiv" : ""}${gesperrt ? " gesperrt" : ""}"><span class="kr-item-bild">${x.icon}</span><div><b>${esc(x.name)}</b>${info}</div><div class="kr-item-k">${knopf}</div></div>`;
  }).join("");
}
function kaufen(id) {
  const x = NACH_ID[id], s = st(), r = raumStand(s); if (!x || hat(x)) return;
  if ((x.frei || x.karten) && !istFrei(x)) return;
  if (s.staub < x.preis) return meldung("Nicht genug Sternenstaub.", {icon: "✨"});
  s.staub -= x.preis; r.gekauft[x.id] = 1;
  if (x.slot === "deko") { if (r.deko.length < DEKO_MAX) r.deko.push(x.id); } else r.aktiv[x.slot] = x.id;
  gSpeichern(s);
  meldung(`${x.icon || "⭐"} ${x.name} ${x.kat === "katze" ? "angezogen" : "aufgestellt"}!`, {icon: "🛒", titel: "Gekauft"});
  raumNeu(); storeZeigen(); katzeFreut();
}
function umschalten(id) {
  const x = NACH_ID[id], s = st(), r = raumStand(s); if (!x || !hat(x)) return;
  if (x.kat === "wand") r.aktiv[x.slot] = x.id;
  else if (r.aktiv[x.slot] === x.id) delete r.aktiv[x.slot]; else r.aktiv[x.slot] = x.id;
  gSpeichern(s); raumNeu(); storeZeigen();
  if (x.slot === "fell") window.katzeBildZeigen?.();
  if (x.kat === "katze" && r.aktiv[x.slot] === x.id) katzeFreut();
}

function dekoUmschalten(id) {
  const s = st(), r = raumStand(s), x = NACH_ID[id]; if (!x || !hat(x)) return;
  if (r.deko.includes(id)) r.deko = r.deko.filter(d => d !== id);
  else if (r.deko.length >= DEKO_MAX) return meldung(`Es passen höchstens ${DEKO_MAX} Deko-Stücke ins Zimmer.`, {icon: "⭐"});
  else r.deko.push(id);
  gSpeichern(s); raumNeu(); storeZeigen();
}

// ---------- Poster-Auswahl ----------
function posterWahl(i) {
  const s = st(), dlg = document.createElement("div"); dlg.className = "kr-dialog";
  const zeigen = (suche = "") => {
    const liste = g.karten.filter(k => k.bild && s.karten[k.id] > 0 && (!suche || k.titel.toLowerCase().includes(suche.toLowerCase())))
      .sort((a, b) => R[a.r].i - R[b.r].i || a.titel.localeCompare(b.titel)).slice(0, 240);
    dlg.querySelector(".kr-wahl").innerHTML = liste.length ? liste.map(k => `<button type="button" data-kr-wahl="${esc(k.id)}" title="${esc(k.titel)}"><img src="${esc(k.bild)}" alt="${esc(k.titel)}" loading="lazy"></button>`).join("")
      : '<p class="kr-tipp">Keine Karten gefunden. Poster kannst du aus Karten machen, die du besitzt.</p>';
  };
  dlg.innerHTML = `<div class="kr-dialog-box"><div class="kr-dialog-kopf"><b>🖼 Poster ${i + 1} wählen</b><button type="button" data-kr-dlg-zu aria-label="Schließen">×</button></div>
    <input class="kr-suche" placeholder="Karte suchen …" aria-label="Karte suchen"><div class="kr-wahl"></div></div>`;
  el.appendChild(dlg); zeigen();
  const su = dlg.querySelector(".kr-suche"); su.addEventListener("input", () => zeigen(su.value)); su.focus();
  dlg.addEventListener("click", e => {
    if (e.target === dlg || e.target.closest("[data-kr-dlg-zu]")) return dlg.remove();
    const b = e.target.closest("[data-kr-wahl]"); if (!b) return;
    const s2 = st(); raumStand(s2).poster[i] = b.dataset.krWahl; gSpeichern(s2); dlg.remove(); raumNeu(); storeZeigen();
  });
}

// ---------- Katze: Blinzeln, Kopf folgt der Maus, Freude beim Antippen ----------
const gesicht = art => { const f = el?.querySelector(".kf-vgesicht"); if (f && V.GESICHT[art]) f.style.backgroundImage = V.GESICHT[art]; };
function katzeFreut() {
  const k = el?.querySelector(".kf-v"); if (!k) return;
  k.classList.remove("kr-hopp"); void k.offsetWidth; k.classList.add("kr-hopp");
  gesicht(Math.random() < .5 ? "freude" : "herz"); clearTimeout(katzeFreut.t); katzeFreut.t = setTimeout(() => gesicht("normal"), 1600);
  const auto = !!el.querySelector(".kf-auto");
  const ui = el.querySelector(".kr-ui"), r = el.querySelector(auto ? ".kf-auto-dach" : ".kf-vgesicht")?.getBoundingClientRect(); if (!ui || !r) return;
  const texte = auto ? ["Hup hup!", "Brumm!", "Wrrrm!", "🚗💨", "Tüüt!"] : ["Miau!", "Prrrr …", "Mrrp!", "♥", "Miau~"];
  const text = texte[Math.floor(Math.random() * texte.length)];
  ui.insertAdjacentHTML("beforeend", `<span class="kr-blase" style="left:${r.left + r.width / 2}px;top:${r.top - 10}px">${text}</span>`
    + Array.from({length: 6}, (_, i) => `<i class="kr-herz" style="left:${r.left + r.width / 2 + (i - 2.5) * 18}px;top:${r.top + 20}px;animation-delay:${i * .08}s;--x:${(i - 2.5) * 14}px">♥</i>`).join(""));
  setTimeout(() => ui.querySelectorAll(".kr-blase,.kr-herz").forEach(e => e.remove()), 1800);
}
function idle() {
  clearTimeout(idleT);
  idleT = setTimeout(() => {
    if (!el) return;
    const f = el.querySelector(".kf-vgesicht"), alt = f?.style.backgroundImage;
    if (alt === V.GESICHT.normal || !alt) { gesicht("zu"); setTimeout(() => gesicht("normal"), 160); }
    if (Math.random() < .15) { gesicht("halb"); setTimeout(() => gesicht("normal"), 1800); }
    idle();
  }, 2600 + Math.random() * 3200);
}

// ---------- Öffnen / Schließen ----------
// Fremde Zimmerdaten prüfen (kommen von Freunden oder aus öffentlichen Profilen)
function besuchPruefen(name, raum, vitrine, id) {
  const r = raum && typeof raum === "object" ? raum : {}, aktiv = {};
  for (const [slot, id] of Object.entries(r.a || {}).slice(0, 30)) if (typeof id === "string" && NACH_ID[id] && NACH_ID[id].slot === slot) aktiv[slot] = id;
  if (!aktiv.wand) aktiv.wand = "w-tapete"; if (!aktiv.boden) aktiv.boden = "b-holz";
  return {name: String(name || "?").slice(0, 20), id: typeof id === "string" && /^[A-Z0-9]{8}$/.test(id) ? id : null, aktiv,
    poster: (Array.isArray(r.p) ? r.p : []).slice(0, 3).map(id => typeof id === "string" && g.nachId[id] ? id : null),
    deko: (Array.isArray(r.d) ? r.d : []).filter(id => typeof id === "string" && DEKO[id]).slice(0, DEKO_MAX),
    vitrine: (Array.isArray(vitrine) ? vitrine : []).filter(e => e && typeof e.id === "string" && g.nachId[e.id]).slice(0, 6)};
}
// ---------- Besuche: Leckerli dalassen (1× pro Freund und Tag) und Gäste im eigenen Zimmer ----------
const BESUCH_LOHN = 15, BESUCH_MAX = 5;
function leckerliStand() { const heute = new Date().toLocaleDateString("de-DE"), l = lsGet("raumLeckerli", {}); return l.tag === heute ? {ids: [], lohn: 0, ...l} : {tag: heute, ids: [], lohn: 0}; }
function leckerliKnopf() {
  const schon = leckerliStand().ids.includes(besuch.id);
  return `<button type="button" class="kr-leckerli" data-kr-leckerli ${schon ? "disabled" : ""} title="${schon ? "Heute schon ein Leckerli dagelassen" : "Deine Katze freut sich – und ihr bekommt beide Sternenstaub"}">${schon ? "✓ Leckerli dagelassen" : "🐟 Leckerli dalassen"}</button>`;
}
function leckerliGeben() {
  if (!besuch?.id) return;
  const l = leckerliStand(); if (l.ids.includes(besuch.id)) return;
  if (typeof fOnline === "function" && !fOnline(besuch.id) || typeof fSenden !== "function" || !fSenden(besuch.id, {t: "raum-leckerli"}))
    return meldung(`${besuch.name} ist gerade nicht online – das Leckerli käme nicht an. Versuch es später nochmal.`, {icon: "🐟"});
  l.ids.push(besuch.id);
  let lohn = 0; if (l.lohn < BESUCH_MAX) { l.lohn++; lohn = BESUCH_LOHN; const s = st(); s.staub += lohn; gSpeichern(s); try { gLeisteZeigen(); } catch {} }
  lsSet("raumLeckerli", l);
  const k = el?.querySelector("[data-kr-leckerli]"); if (k) k.outerHTML = leckerliKnopf();
  katzeFreut(); leckerliWerfen();
  meldung(`Die Katze von ${besuch.name} freut sich!${lohn ? ` +${lohn} ✨ für dich` : ""}`, {icon: "🐟", titel: "Leckerli dagelassen"});
}
function leckerliWerfen() {
  if (!welt) return;
  const box = document.createElement("div"); box.className = "kf-vp kr-leckerli-fall"; box.style.transform = "translate3d(110px,0,190px)";
  box.innerHTML = Array.from({length: 4}, (_, i) => `<div class="kf-vp" style="transform:translate3d(${(i % 2) * 30 - 15}px,${-i * 10}px,${(i >> 1) * 24 - 12}px) rotateY(${i * 40}deg)">${leckerliVoxel()}</div>`).join("");
  welt.appendChild(box);
}
const leckerliVoxel = () => vbox("", 0, -8, 0, 34, 14, 12, B("#ff9a6a", "#ffb08a")) + vbox("", -22, -8, 0, 10, 14, 6, B("#ff9a6a"));
function gaesteZeigen() {
  const e = el?.querySelector("#krGaeste"); if (!e) return;
  const heute = new Date().toLocaleDateString("de-DE"), r = lsGet("raumGaeste", {});
  const gaeste = r.tag === heute ? (r.gaeste || []) : [], leckerli = gaeste.reduce((a, x) => a + (x.leckerli || 0), 0);
  e.innerHTML = gaeste.length ? `👥 Heute zu Besuch: <b>${gaeste.slice(-4).map(x => esc(x.name)).join(", ")}${gaeste.length > 4 ? ` +${gaeste.length - 4}` : ""}</b>${leckerli ? ` · 🐟 ${leckerli}` : ""}` : "";
  e.hidden = !gaeste.length;
}
window.katzenraumGaesteNeu = () => { if (el && !besuch) { gaesteZeigen(); raumNeu(); } };
function oeffnen(gast) {
  if (el) schliessenSofort();
  besuch = gast ? besuchPruefen(gast.name, gast.raum, gast.vitrine, gast.id) : null;
  if (besuch?.id && typeof fSenden === "function") fSenden(besuch.id, {t: "raum-besuch"});
  raumStand();
  el = document.createElement("div"); el.className = "kr"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Katzenraum");
  el.innerHTML = `<div class="kr-szene"><div class="kf-welt kr-welt"></div></div><div class="kr-ui"></div>
    <div class="kr-kopf"><b>🐱 ${besuch ? `Zimmer von ${esc(besuch.name)}` : "Katzenzimmer"}</b>${besuch ? '<span class="kr-besuch">👀 Zu Besuch</span>' : ""}${besuch?.id ? leckerliKnopf() : ""}${besuch ? "" : '<span class="kr-gaeste" id="krGaeste"></span><button type="button" class="kr-angeln-kopf" data-kr-angeln title="Angeln mit der Katze">🎣 Angeln</button>'}<span class="kr-hinweis">Ziehen zum Drehen · Mausrad zum Zoomen · Katze antippen</span><button type="button" class="kr-zu" aria-label="Schließen">×</button></div>
    ${besuch ? "" : `<aside class="kr-store${storeOffen ? " offen" : ""}"><button type="button" class="kr-store-griff" aria-label="Store ein- oder ausklappen">🛒<span>Store</span></button>
      <div class="kr-store-box"><div class="kr-store-kopf"><b>Katzen-Store</b><span>✨ <b id="krStaub">0</b></span></div>
        <div class="kr-tabs" role="tablist">${[["katze", "🐱 Katze"], ["moebel", "🛋 Möbel"], ["orig", "⭐ Originale"], ["angel", "🎣 Fänge"], ["wand", "🧱 Wand & Boden"], ["poster", "🖼 Poster"]].map(([k, n]) => `<button type="button" role="tab" data-kr-tab="${k}" aria-selected="${k === storeTab}">${n}</button>`).join("")}</div>
        <div class="kr-store-inhalt"></div></div></aside>`}`;
  document.body.appendChild(el); document.body.style.overflow = "hidden";
  welt = el.querySelector(".kr-welt");
  raumNeu(); if (!besuch) { storeZeigen(); gaesteZeigen(); } idle(); drift(4000);
  requestAnimationFrame(() => el.classList.add("da"));
  // Kamera ziehen
  const szene = el.querySelector(".kr-szene");
  let zug = null, plan = false;
  szene.addEventListener("pointerdown", e => {
    if (e.target.closest(".kr-poster-knopf")) return;
    driftPause(); zug = {x: e.clientX, y: e.clientY, th: kam.th, ph: kam.ph, bewegt: false}; szene.setPointerCapture(e.pointerId); welt.classList.add("zieht");
  });
  szene.addEventListener("pointermove", e => {
    if (zug) {
      const dx = e.clientX - zug.x, dy = e.clientY - zug.y; if (Math.hypot(dx, dy) > 4) zug.bewegt = true;
      kam.th = Math.max(-40, Math.min(58, zug.th + dx * .18)); kam.ph = Math.max(4, Math.min(32, zug.ph + dy * .12));
      if (!plan) { plan = true; requestAnimationFrame(() => { plan = false; kameraSetzen(); }); }
      return;
    }
    // Kopf schaut zur Maus (sanft, höchstens einmal pro Bild)
    if (e.pointerType !== "mouse" || kopfT) return;
    kopfT = requestAnimationFrame(() => {
      kopfT = null; const k = el?.querySelector(".kf-vdick"); if (!k) return;
      const r = szene.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width - .5, my = (e.clientY - r.top) / r.height - .5;
      k.style.transform = `rotateY(${(mx * 40).toFixed(1)}deg) rotateX(${(-my * 20).toFixed(1)}deg)`;
    });
  });
  const ende = e => {
    if (!zug) return; const z = zug; zug = null; welt.classList.remove("zieht"); drift(30000);
    if (!z.bewegt) { const ziel = document.elementsFromPoint(e.clientX, e.clientY); if (ziel.some(x => x.closest?.(".kr-katze"))) katzeFreut(); else if (!besuch) { const p = ziel.find(x => x.dataset?.krPoster); if (p) posterWahl(+p.dataset.krPoster); } }
  };
  szene.addEventListener("pointerup", ende); szene.addEventListener("pointercancel", () => { zug = null; welt.classList.remove("zieht"); });
  szene.addEventListener("wheel", e => { e.preventDefault(); kam.zoom = Math.max(.7, Math.min(1.6, kam.zoom * (e.deltaY < 0 ? 1.08 : .93))); kameraSetzen(); }, {passive: false});
  addEventListener("resize", kameraSetzen);
  el.addEventListener("click", e => {
    const t = e.target;
    if (t.closest(".kr-zu")) return schliessen();
    if (t.closest(".kr-store-griff")) { storeOffen = !storeOffen; el.querySelector(".kr-store").classList.toggle("offen", storeOffen); setTimeout(kameraSetzen, 320); return; }
    const tab = t.closest("[data-kr-tab]"); if (tab) { storeTab = tab.dataset.krTab; el.querySelectorAll("[data-kr-tab]").forEach(b => b.setAttribute("aria-selected", b === tab)); return storeZeigen(); }
    const kauf = t.closest("[data-kr-kauf]"); if (kauf) return kaufen(kauf.dataset.krKauf);
    const anb = t.closest("[data-kr-an]"); if (anb) return umschalten(anb.dataset.krAn);
    const dk = t.closest("[data-kr-deko]"); if (dk) return dekoUmschalten(dk.dataset.krDeko);
    const pw = t.closest("[data-kr-poster]"); if (pw) return posterWahl(+pw.dataset.krPoster);
    if (t.closest("[data-kr-leckerli]")) return leckerliGeben();
    if (t.closest("[data-kr-angeln]")) { schliessen(); kspielLaden().then(() => window.kspielOeffnen?.("angeln")).catch(() => {}); return; }
    const pweg = t.closest("[data-kr-poster-weg]"); if (pweg) { const s2 = st(); raumStand(s2).poster[+pweg.dataset.krPosterWeg] = null; gSpeichern(s2); raumNeu(); storeZeigen(); }
  });
  document.addEventListener("keydown", taste);
}
const taste = e => { if (wallpaper()) return; if (e.key === "Escape" && el && !el.querySelector(".kr-dialog")) schliessen(); else if (e.key === "Escape") el?.querySelector(".kr-dialog")?.remove(); };
function schliessenSofort() { if (!el) return; clearTimeout(idleT); clearTimeout(driftT); document.removeEventListener("keydown", taste); removeEventListener("resize", kameraSetzen); el.remove(); el = null; welt = null; }
function schliessen() {
  if (!el || wallpaper()) return;
  clearTimeout(idleT); document.removeEventListener("keydown", taste); removeEventListener("resize", kameraSetzen);
  const alt = el; el = null; welt = null; alt.classList.remove("da"); document.body.style.overflow = "";
  setTimeout(() => alt.remove(), 300);
}
window.katzenraumOeffnen = oeffnen;
// Wallpaper: Zimmer neu zeichnen, ohne das Fenster neu aufzubauen
window.katzenraumAktualisieren = gast => {
  if (!el || !besuch) return oeffnen(gast);
  besuch = besuchPruefen(gast.name, gast.raum, gast.vitrine, gast.id); raumNeu();
};
// Wallpaper: Kamera schwenkt langsam durchs Zimmer (CSS-Übergang, kostet kaum Leistung)
let driftT = null;
const wallpaper = () => document.documentElement.classList.contains("wallpaper-modus");
function drift(warten) {
  clearTimeout(driftT);
  if (!el || !wallpaper() || window.krDrehen === false) return;
  driftT = setTimeout(() => {
    if (!el || !welt) return;
    kam.th = Math.round(-30 + Math.random() * 70); kam.ph = Math.round(11 + Math.random() * 12);
    welt.classList.add("drift"); kameraSetzen(); drift(24000);
  }, warten);
}
function driftPause() { clearTimeout(driftT); welt?.classList.remove("drift"); }
})();
