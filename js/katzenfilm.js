// ===== Das Katzen-Festmahl =====
// Aufwendige, leicht komische 3D-Animation beim Füttern: Vorhang auf, die Katze sitzt mit Serviette am gedeckten
// Tisch, trommelt mit Messer und Gabel, die Servierglocke fliegt weg, die Karte segelt ins (sehr große) Maul.
// Danach bewertet die Katze das Essen wie eine Restaurantkritikerin – je nach Seltenheit ganz unterschiedlich.
// Beim Doppelte-Verfüttern frisst sie ein ganzes Buffet, wird kugelrund und rollt davon.
// Echtes CSS-3D wie beim Opferaltar: die Kamera wird pro Bild gesetzt, die Katze ist eine Voxel-Figur aus Klötzchen.
(() => {
const KF_SCHILD = {muell: "11/10", gewoehnlich: "4/10", ungewoehnlich: "5/10", selten: "7/10", episch: "9/10", legendaer: "10/10", mythisch: "∞/10"};
const KF_SPRUCH = {
  muell: ["ENDLICH MÜLL!!", "GOURMET-MÜLL!", "DAS BESTE!!"], gewoehnlich: ["…naja.", "Hab schon besser gegessen.", "Meh."],
  ungewoehnlich: ["Mhm. Geht so.", "Ganz okay.", "Solide."], selten: ["Nicht übel!", "Ooh, fein.", "Respekt."],
  episch: ["Mrrrp ♥", "Köstlich!", "Ein Gedicht!"], legendaer: ["SCHNURRRRR", "MEISTERWERK!", "FESTMAHL!"], mythisch: ["…!!!", "GÖTTLICH.", "Ich sehe das Licht."]
};
const KF_MAMPF = ["MAMPF!", "NOM!", "HAPS!", "*schling*", "MEHR!", "NOM NOM!", "*schmatz*", "GULP!", "HAMMI!"];
const zuf = (a, b) => a + Math.random() * (b - a), wahl = l => l[Math.floor(Math.random() * l.length)];
const kl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, f) => a + (b - a) * f;
const sanft = f => f * f * (3 - 2 * f), raus = f => 1 - (1 - f) ** 3;

// ---------- Die Voxel-Katze ----------
// Aus Quadern gebaut wie ein Klötzchen-Spiel: jede Fläche bekommt eine kleine Pixel-Textur (1 Pixel = 10 px),
// die scharf vergrößert wird. Gelenke (Kopf, Kiefer, Ohren, Beine, Schwanz) sind eigene Gruppen und werden per CSS bewegt.
// Gesichtsausdrücke tauschen nur die Textur der Kopf-Vorderseite. Farben wie auf dem Foto: getigert, weiße Brust, gelbgrüne Augen.
const VX = 10;
let FELL, STREIF, WEISS, ROSA, NASE, AUGE;
const PUPILLE = "#17120f", ROTMUND = "#3a0e14", ZUNGE = "#e8798a";
// Skins (Fell im Katzen-Store): jede Katze hat ihre Farben, dazu Muster-Schalter
//  streifen: getigert · punkte: Siam-Abzeichen (dunkles Gesicht, Ohren, Pfoten, Schwanz) · flecken: Schildpatt · dick: extra Bauch
const SKINS = {
  standard: {FELL: ["#8c8173", "#998d7d", "#7d7265", "#a39784", "#91877a"], STREIF: "#4d443c", WEISS: ["#f3eee6", "#e8e1d5", "#fbf7f0"], ROSA: "#f0a0ab", NASE: "#e5808f", AUGE: "#cfc75a", streifen: true},
  anton: {FELL: ["#a8865f", "#b39169", "#9a7a55", "#bd9b72", "#a38260", "#c4a67e"], STREIF: "#3b2d21", WEISS: ["#f1e9dc", "#e9dfcf", "#f7f1e6"], ROSA: "#eea5a8", NASE: "#d9787f", AUGE: "#8fb6d6", streifen: true},
  simba: {FELL: ["#e2aa6a", "#d99d5d", "#e9b77b", "#d0955a", "#edc28d", "#dca465"], STREIF: "#c07a3e", WEISS: ["#f8efe2", "#f2e6d4", "#fcf6ec"], ROSA: "#f2a5a8", NASE: "#e8908f", AUGE: "#bba64a", streifen: true},
  mochi: {FELL: ["#7f786f", "#8b847a", "#6f6960", "#958e83"], STREIF: "#3f3a35", WEISS: ["#f5f3ef", "#ecebe6", "#fbfaf7"], ROSA: "#f2a9b3", NASE: "#e7a1a9", AUGE: "#b9c35c", streifen: true, bicolor: true},
  rasiert: {FELL: ["#e5d8c8", "#ddd0bf", "#e9ddce", "#d9cbb9"], KOPF: ["#ecc99c", "#e3bb88", "#f1d4ab", "#dcb07a", "#e8c393"], STREIF: "#d4ad7e", WEISS: ["#f5efe7", "#efe8de", "#f9f4ee"],
    ROSA: "#f0a3a6", NASE: "#e8908f", AUGE: "#b7b25a", loewe: true, maehne: true},
  pissende: {FELL: ["#e6dac4", "#ede3d0", "#dfd2ba", "#e9ddc9"], STREIF: "#33251e", WEISS: ["#f1e9da", "#ece3d2", "#f4eee3"], PUNKT: ["#3b2b23", "#33251e", "#43322a", "#2d211b"],
    ROSA: "#7a564b", NASE: "#2a1d18", AUGE: "#7db7e8", punkte: true},
  mia: {FELL: ["#1f1a18", "#26201d", "#181412", "#2b2420"], FLECK: ["#7a4220", "#94532a", "#6b3a1d", "#a8652f"], STREIF: "#120e0c", WEISS: ["#f5f1ea", "#ebe6dd", "#fbf8f2"],
    ROSA: "#d79aa0", NASE: "#d9868a", AUGE: "#c8c047", flecken: true, dick: true},
  // Der Androgyne: graue Waschbär-Katze mit dunkler Augenmaske, zerzausten braunen Haaren, dunkelblauem Pulli, grauer Jogginghose und geringeltem Schwanz
  androgyn: {FELL: ["#c4c8cb", "#bcc0c4", "#cdd1d3", "#b5babe"], STREIF: "#2e2a28", WEISS: ["#e3e6e8", "#dcdfe1", "#eaeced"], ROSA: "#3b3431", NASE: "#1b1918", AUGE: "#7a4e2d",
    HAAR: ["#5b524d", "#4e4642", "#665c56", "#433c38"], MASKE: ["#34302d", "#2b2725", "#3b3633"], PULLI: ["#1f2a57", "#1b2550", "#24305f", "#18214a"], HOSE: ["#8c8a88", "#837f7d", "#959391", "#7a7775"], waschbaer: true}
};
let S = SKINS.standard, skinName = "standard";
function skinSetzen(name) {
  name = SKINS[name] ? name : "standard";
  if (name === skinName && FELL) return;
  skinName = name; S = SKINS[name];
  ({FELL, STREIF, WEISS, ROSA, NASE, AUGE} = S);
  for (const k of Object.keys(GESICHT)) delete GESICHT[k];   // Gesichter mit den neuen Farben neu malen
}
const zufS = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const tonen = (hex, f) => { let h = hex.slice(1); if (h.length === 3) h = [...h].map(c => c + c).join(""); const n = parseInt(h, 16); return `rgb(${[n >> 16, n >> 8 & 255, n & 255].map(v => Math.min(255, Math.round(v * f)))})`; };
function textur(sp, ze, maler, schatten = 1, seed = 1) {
  const cv = document.createElement("canvas"); cv.width = sp; cv.height = ze;
  const c = cv.getContext("2d"), rnd = zufS(seed);
  const px = (x, y, farbe) => { if (!farbe || x < 0 || y < 0 || x >= sp || y >= ze) return; c.fillStyle = tonen(farbe, schatten); c.fillRect(x, y, 1, 1); };
  maler(px, sp, ze, rnd);
  return `url(${cv.toDataURL()})`;
}
const zufFarbe = (l, rnd) => l[Math.floor(rnd() * l.length)];
const fell = (px, sp, ze, rnd, streifen = true) => {
  if (S.flecken) {   // Schildpatt: zusammenhängende Flecken auf dunklem Grund
    const zellen = Array.from({length: Math.ceil(ze / 3) + 1}, () => Array.from({length: Math.ceil(sp / 3) + 1}, () => rnd() < .36));
    for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, zellen[Math.floor(y / 3)][Math.floor(x / 3)] && rnd() < .85 ? zufFarbe(S.FLECK, rnd) : zufFarbe(FELL, rnd));
    return;
  }
  for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, S.streifen && streifen && y % 4 === 1 && rnd() < .75 ? STREIF : zufFarbe(FELL, rnd));
};
// Löwenschnitt: Kopf, Mähne, Pfoten-Stiefel und Schwanzquaste behalten das lange Fell (S.KOPF)
const mitFell = (liste, f) => (px, sp, ze, rnd) => { const alt = FELL; FELL = liste; try { f(px, sp, ze, rnd); } finally { FELL = alt; } };
const kopfFell = (px, sp, ze, rnd) => (S.KOPF ? mitFell(S.KOPF, fell) : fell)(px, sp, ze, rnd);
const punkt = (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, zufFarbe(S.PUNKT, rnd)); };
// Teile, die bei Siam-Katzen dunkel sind
const ohrFell = (px, sp, ze, rnd) => (S.punkte ? punkt : kopfFell)(px, sp, ze, rnd);
const schnauzeFell = (px, sp, ze, rnd) => (S.punkte ? punkt : weiss)(px, sp, ze, rnd);
const schwanzFell = (px, sp, ze, rnd) => (S.punkte ? punkt : fell)(px, sp, ze, rnd);
const weiss = (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, zufFarbe(WEISS, rnd)); };
const fuellen = farbe => (px, sp, ze) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, farbe); };
const liste = name => (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, zufFarbe(S[name], rnd)); };
const pulli = (px, sp, ze, rnd) => { liste("PULLI")(px, sp, ze, rnd); for (let x = 0; x < sp; x++) if (x % 3 === 1) px(x, ze - 1, "#141b3b"); };   // Bündchen unten
const hose = (px, sp, ze, rnd) => { liste("HOSE")(px, sp, ze, rnd); for (let y = 1; y < ze; y += 3) px(Math.floor(sp * .3), y, "#6e6b69"); };
const haar = (px, sp, ze, rnd) => liste("HAAR")(px, sp, ze, rnd);

// Augen (Kopf-Vorderseite 20×15 Pixel; linkes Auge ab x=4, rechtes ab x=13, Zeilen 6–8)
function augen(px, art) {
  const W = "#ffffff";
  for (const ax of [4, 13]) {
    const auge = (x0, y0, b, h) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + b; x++) px(x, y, AUGE); };
    const D = "#1a1410";
    if (art === "zu") { for (let x = ax - 1; x < ax + 4; x++) px(x, 7, D); }
    else if (art === "freude") { for (const [x, y] of [[-1, 8], [0, 7], [1, 6], [2, 7], [3, 8]]) px(ax + x, y, D); }
    else if (art === "x") { for (const [x, y] of [[0, 6], [2, 6], [1, 7], [0, 8], [2, 8]]) px(ax + x, y, D); }
    else if (art === "halb") { for (let x = ax - 1; x < ax + 4; x++) px(x, 6, D); auge(ax, 7, 3, 2); px(ax + 1, 7, PUPILLE); px(ax + 1, 8, PUPILLE); }
    else if (art === "herz") { [".X.X.", "XXXXX", ".XXX.", "..X.."].forEach((z, y) => [...z].forEach((c, x) => c === "X" && px(ax - 1 + x, 5 + y, "#ff2f63"))); px(ax, 6, "#ffb3c6"); }
    else if (art === "gross" || art === "glitzer") {
      auge(ax - 1, 5, 5, 4); for (const [x, y] of [[1, 6], [2, 6], [1, 7], [2, 7], [1, 8], [2, 8]]) px(ax + x, y, PUPILLE);
      px(ax + 2, 6, W); px(ax + 3, 5, W);
      if (art === "glitzer") { px(ax - 1, 5, W); px(ax + 3, 8, W); px(ax, 7, W); }
    } else {
      auge(ax, 6, 3, 3); px(ax + 1, 7, PUPILLE);
      if (art === "unten") { px(ax + 1, 8, PUPILLE); } else { px(ax + 1, 6, PUPILLE); px(ax + 1, 8, PUPILLE); px(ax + 2, 6, W); }
    }
  }
}
const kopfVorne = art => (px, sp, ze, rnd) => (S.KOPF ? mitFell(S.KOPF, kopfVorneRoh(art)) : kopfVorneRoh(art))(px, sp, ze, rnd);
const kopfVorneRoh = art => (px, sp, ze, rnd) => {
  fell(px, sp, ze, rnd, false);
  if (S.streifen || S.KOPF) {
    for (const [x, y] of [[7, 0], [7, 1], [7, 2], [10, 0], [10, 1], [10, 2], [10, 3], [13, 0], [13, 1], [13, 2], [8, 3], [12, 3]]) px(x, y, STREIF);
    for (const [x, y] of [[0, 8], [1, 8], [18, 8], [19, 8], [0, 10], [1, 10], [18, 10], [19, 10]]) px(x, y, STREIF);
  }
  if (S.bicolor) {   // zweifarbig (Mochi): weißes Gesicht, getigerte Kappe und ein Fleck ums linke Auge
    for (let y = 3; y < 15; y++) for (let x = 0; x < 20; x++) {
      const kappe = y < 5 && (x < 7 || x > 12), fleck = x <= 6 && y <= 9, rand = (x <= 1 || x >= 18) && y <= 9;
      if (!kappe && !fleck && !rand) px(x, y, zufFarbe(WEISS, rnd));
    }
    for (let y = 0; y < 3; y++) for (let x = 9; x < 11; x++) px(x, y, zufFarbe(WEISS, rnd));   // weiße Blesse
  }
  if (S.punkte) {   // Siam-Maske: dunkel um Augen, Nase und Maul, nach außen weich auslaufend
    for (let y = 2; y < 15; y++) for (let x = 0; x < 20; x++) {
      const d = ((x - 9.5) / 8.2) ** 2 + ((y - 9.5) / 6.6) ** 2;
      if (d < .75 || (d < 1.15 && rnd() < (1.15 - d) / .4)) px(x, y, zufFarbe(S.PUNKT, rnd));
    }
  } else for (let y = 10; y < 15; y++) for (let x = 3; x < 17; x++) if (!(y === 10 && (x < 5 || x > 14))) px(x, y, zufFarbe(WEISS, rnd));
  if (S.waschbaer) {   // Waschbär-Maske um die Augen, zerzauster Pony, rosige Wangen
    for (let y = 4; y < 11; y++) for (let x = 0; x < 20; x++) {
      const dl = ((x - 5) / 4.6) ** 2 + ((y - 7.2) / 2.8) ** 2, dr = ((x - 14) / 4.6) ** 2 + ((y - 7.2) / 2.8) ** 2, d = Math.min(dl, dr);
      if (d < .8 || (d < 1.2 && rnd() < (1.2 - d) / .4)) px(x, y, zufFarbe(S.MASKE, rnd));
    }
    const pony = [4, 5, 3, 4, 6, 5, 3, 2, 3, 4, 2, 3, 4, 3, 2, 3, 2, 2, 3, 3];   // Fransen, links länger (fällt übers Auge)
    pony.forEach((h, x) => { for (let y = 0; y < h; y++) px(x, y, zufFarbe(S.HAAR, rnd)); });
  }
  augen(px, art);
  if (S.waschbaer) for (const [x, y] of [[2, 10], [3, 10], [16, 10], [17, 10]]) px(x, y, "#d99a9a");
  if (["herz", "glitzer", "freude"].includes(art)) for (const [x, y] of [[2, 10], [3, 10], [16, 10], [17, 10]]) px(x, y, "#ff8fa3");
};
// Teile
const torsoVorne = (px, sp, ze, rnd) => {
  if (S.waschbaer) { pulli(px, sp, ze, rnd); for (let y = 0; y < 5; y++) { const b = 5 - y; for (let x = 6 - b; x < 7 + b; x++) px(x, y, zufFarbe(WEISS, rnd)); } return; }   // Pulli mit Brustfell im Ausschnitt
  if (S.bicolor) { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, x < 1 || x >= sp - 1 || (y < 1 && rnd() < .5) ? zufFarbe(FELL, rnd) : zufFarbe(WEISS, rnd)); return; }
  fell(px, sp, ze, rnd); for (let y = 2; y < ze; y++) { const b = Math.min(4, 1 + Math.floor(y / 3)); for (let x = 8 - b; x < 8 + b; x++) px(x, y, zufFarbe(WEISS, rnd)); } };
const beinVorne = (px, sp, ze, rnd) => {
  if (S.waschbaer) { pulli(px, sp, ze, rnd); for (let y = ze - 4; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, y === ze - 4 ? "#141b3b" : zufFarbe(FELL, rnd)); return; }   // Pulli-Ärmel, graue Pfote
  if (S.bicolor) { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, y < 2 && rnd() < .6 ? zufFarbe(FELL, rnd) : zufFarbe(WEISS, rnd)); px(1, ze - 1, "#d6d2ca"); px(2, ze - 1, "#d6d2ca"); return; }
  if (S.loewe) { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, y > ze * .6 || (y > ze * .5 && rnd() < .45) ? zufFarbe(S.KOPF, rnd) : zufFarbe(FELL, rnd)); return; }
  if (S.punkte) { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, y > ze * .45 || (y > ze * .3 && rnd() < .5) ? zufFarbe(S.PUNKT, rnd) : zufFarbe(FELL, rnd)); return; }
  fell(px, sp, ze, rnd); for (let y = ze - 3; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, zufFarbe(WEISS, rnd)); px(1, ze - 1, "#c9c0b2"); px(2, ze - 1, "#c9c0b2"); };
const schwanzTexe = [];
const schwanzTex = dunkel => schwanzTexe[dunkel] ||= (px, sp, ze, rnd) => { if (S.loewe) return (dunkel === 4 ? kopfFell : fell)(px, sp, ze, rnd); if (S.waschbaer) { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, ((y >> 1) + dunkel) % 2 ? zufFarbe(S.MASKE, rnd) : zufFarbe(["#8f8b87", "#9a9692", "#85817d"], rnd)); return; }   // Ringelschwanz
    if (!S.streifen) return schwanzFell(px, sp, ze, rnd); for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, (y + dunkel) % 2 ? STREIF : zufFarbe(FELL, rnd)); };
const ohrVorne = (px, sp, ze, rnd) => { ohrFell(px, sp, ze, rnd); for (let x = 1; x < sp - 1; x++) px(x, 1, ROSA), px(x, 2, ROSA); };
const schnauzeVorne = (px, sp, ze, rnd) => { schnauzeFell(px, sp, ze, rnd); px(3, 0, NASE); px(2, 0, S.waschbaer ? NASE : ROSA); px(4, 0, S.waschbaer ? NASE : ROSA); px(3, 1, STREIF); px(2, 2, STREIF); px(4, 2, S.waschbaer ? "#ffffff" : STREIF); };   // Waschbär: kleiner Eckzahn
const schnauzeUnten = (px, sp, ze) => { fuellen(ROTMUND)(px, sp, ze); px(1, 0, "#ffffff"); px(5, 0, "#ffffff"); };
const kieferOben = (px, sp, ze) => { fuellen(ROTMUND)(px, sp, ze); for (let x = 1; x < sp - 1; x++) px(x, 0, ZUNGE), px(x, 1, ZUNGE); };
const rachen = (px, sp, ze) => { fuellen(ROTMUND)(px, sp, ze); px(1, 0, "#ffffff"); px(sp - 2, 0, "#ffffff"); for (let y = ze - 2; y < ze; y++) for (let x = 1; x < sp - 1; x++) px(x, y, ZUNGE); };
const stuhlVorne = (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) {
  const rahmen = x < 2 || y < 2 || x >= sp - 2; px(x, y, rahmen ? zufFarbe(["#5a3418", "#6b3f1f", "#7a4a26"], rnd) : zufFarbe(["#9b1b2b", "#8a1624", "#a51f30"], rnd)); }
  for (let y = 6; y < ze - 2; y += 7) for (let x = 6; x < sp - 4; x += 6) px(x, y, "#e8c36a"); };
const holz = (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, zufFarbe(["#5a3418", "#6b3f1f", "#7a4a26"], rnd)); };
const gold = (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, zufFarbe(["#ffd84a", "#f2c230", "#ffe680"], rnd)); };
const serviette = (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) { const b = Math.round((sp / 2) * (1 - y / ze)); for (let x = Math.floor(sp / 2) - b; x < Math.ceil(sp / 2) + b; x++) px(x, y, (x + y) % 5 === 0 ? "#ddd6cb" : zufFarbe(["#ffffff", "#f6f3ee"], rnd)); } px(5, 0, "#d6cfc4"); px(6, 0, "#d6cfc4"); };
const gabel = (px) => { for (let y = 0; y < 4; y++) { px(0, y, "#dfe4ea"); px(2, y, "#dfe4ea"); } for (let x = 0; x < 3; x++) px(x, 4, "#c3c9d1"); for (let y = 5; y < 11; y++) px(1, y, y > 7 ? "#9aa2ac" : "#d4d9e0"); };
const messer = (px) => { for (let y = 0; y < 7; y++) { px(1, y, "#e8ecf1"); if (y > 0) px(2, y, "#bfc6cf"); } for (let y = 7; y < 11; y++) px(1, y, "#6b4a2c"), px(2, y, "#5a3d22"); };

// Quader aus 6 Flächen; maler: {v,h,l,r,o,u,s,alle}
let seedZ = 7;
const malerId = new WeakMap(); let malerNr = 0; const texCache = new Map();
const texGeteilt = (sp, ze, maler, schatten) => {
  if (!malerId.has(maler)) malerId.set(maler, ++malerNr);
  const k = `${skinName}|${malerId.get(maler)}|${sp}|${ze}|${schatten}`;
  if (!texCache.has(k)) texCache.set(k, textur(sp, ze, maler, schatten, seedZ++));
  return texCache.get(k);
};
function vbox(cls, x, y, z, w, h, d, maler, extra = {}) {
  const f = (art, fw, fh, tr, schatten) => {
    const m = maler[art] || (art === "l" || art === "r" ? maler.s : null) || maler.alle;
    const bg = typeof m === "string" ? m : texGeteilt(Math.max(1, Math.round(fw / VX)), Math.max(1, Math.round(fh / VX)), m, schatten);
    return `<i class="kf-vf ${art} ${extra[art + "K"] || ""}" style="width:${fw}px;height:${fh}px;margin:${-fh / 2}px 0 0 ${-fw / 2}px;transform:${tr};background-image:${bg}">${extra[art + "I"] || ""}</i>`;
  };
  return `<div class="kf-vg ${cls}" style="transform:translate3d(${x}px,${y}px,${z}px)">`
    + f("v", w, h, `translateZ(${d / 2}px)`, 1) + f("h", w, h, `translateZ(${-d / 2}px) rotateY(180deg)`, .7)
    + f("r", d, h, `translateX(${w / 2}px) rotateY(90deg)`, .8) + f("l", d, h, `translateX(${-w / 2}px) rotateY(-90deg)`, .8)
    + f("o", w, d, `translateY(${-h / 2}px) rotateX(90deg)`, 1.12) + f("u", w, d, `translateY(${h / 2}px) rotateX(-90deg)`, .55) + `</div>`;
}
// Gelenk: äußere Gruppe sitzt am Drehpunkt (feste Lage), innere Gruppe wird animiert
const gelenk = (cls, tr, innen) => `<div class="kf-vp" style="transform:${tr}"><div class="kf-vp ${cls}">${innen}</div></div>`;
const platte = (cls, x, y, z, w, h, maler, tr = "") => `<i class="kf-vf ${cls}" style="width:${w}px;height:${h}px;margin:${-h / 2}px 0 0 ${-w / 2}px;transform:translate3d(${x}px,${y}px,${z}px) ${tr};background-image:${textur(Math.round(w / VX), Math.round(h / VX), maler, 1, seedZ++)}"></i>`;

// Die Katze wird nur einmal pro Sitzung gebaut (Texturen erzeugen kostet Zeit) und danach wiederverwendet
let stuhlFertig = "";
const katzeFertig = {};
// Eigener Skin (aus dem Katzenzimmer) – nur wenn die passende Karte noch da ist
const eigenerSkin = () => { try { return window.katzeSkin?.() || "standard"; } catch { return "standard"; } };
const katzeHTML = note => { skinSetzen(eigenerSkin()); gesichterBauen(); return (katzeFertig[skinName] ||= voxelKatze("§NOTE§")).replace("§NOTE§", note); };
const stuhlHTML = () => stuhlFertig ||= stuhl();
// Wird schon beim Öffnen des Futter-Tabs im Leerlauf aufgerufen, damit der Film sofort startet
window.katzenFilmVorbereiten = () => { katzeHTML(""); stuhlHTML(); };
const schwanzSpitze = (px, sp, ze, rnd) => (S.waschbaer ? liste("MASKE") : S.punkte ? punkt : S.loewe ? kopfFell : fuellen(STREIF))(px, sp, ze, rnd);
function voxelKatze(note, raum) {
  const fellAlle = {alle: fell};
  // Schwanz: Kette aus 5 Gliedern, jedes wedelt ein wenig nach (Welle)
  const glied = (i, rest) => gelenk(`kf-vschw kf-vschw${i}`, `translate3d(0,${i ? -40 : 0}px,0) rotateZ(${[34, -14, -22, -26, -20][i]}deg)`,
    (S.loewe && i === 4 ? vbox("", 0, -24, 0, 36, 50, 36, {alle: schwanzTex(i), o: schwanzSpitze}) : (S.waschbaer ? vbox("", 0, -20, 0, 34, 44, 34, {alle: schwanzTex(i), o: i === 4 ? schwanzSpitze : null}) : vbox("", 0, -20, 0, 22, 42, 22, {alle: schwanzTex(i), o: i === 4 ? schwanzSpitze : null}))) + rest);
  let schwanz = ""; for (let i = 4; i >= 0; i--) schwanz = glied(i, schwanz);
  const ohr = s => gelenk(`kf-vohr ${s < 0 ? "kf-vohrL" : "kf-vohrR"}`, `translate3d(${s * (S.waschbaer ? 76 : 66)}px,${S.waschbaer ? -168 : -150}px,-8px) rotateZ(${s * (S.waschbaer ? 16 : 9)}deg)`,
    S.waschbaer ? vbox("", 0, -18, 0, 58, 36, 20, {v: ohrVorne, alle: ohrFell}) + vbox("", s * -4, -46, 0, 34, 24, 16, {alle: ohrFell})   // Waschbär-Ohren: größer, über den Haaren
      : vbox("", 0, -13, 0, 46, 26, 18, {v: ohrVorne, alle: ohrFell}) + vbox("", s * -2, -36, 0, 26, 20, 14, {alle: ohrFell}));
  const bein = s => gelenk(`kf-vbein ${s < 0 ? "kf-vbeinL" : "kf-vbeinR"}`, `translate3d(${s * 40}px,-130px,62px)`,
    vbox("", 0, 65, 0, S.waschbaer ? 40 : 34, 130, S.waschbaer ? 40 : 34, {v: beinVorne, s: beinVorne, h: beinVorne, u: S.punkte ? punkt : S.waschbaer ? fell : weiss, alle: S.waschbaer ? pulli : fell})
    + (S.loewe ? vbox("kf-vstiefel", 0, 106, 0, 44, 48, 44, {u: kopfFell, alle: kopfFell}) : "")
    + (raum ? "" : platte("kf-vbesteck", s * -2, 66, 19, 30, 110, s < 0 ? gabel : messer)));
  const kopf = gelenk("kf-vkopf", "translate3d(0,-180px,8px)", gelenk("kf-vdick", "translate3d(0,0,0)", gelenk("kf-vbacken", "translate3d(0,0,0)",
      vbox("kf-vkopfbox", 0, -75, 0, 200, 150, 150, {v: GESICHT.normal, o: kopfFell, alle: kopfFell}, {vK: "kf-vgesicht"})
      + (S.maehne ? vbox("kf-vmaehne", 0, -30, -6, 228, 96, 136, {alle: kopfFell}) : "")
      + (S.waschbaer ? vbox("kf-vhaar", 0, -160, -6, 118, 34, 164, {alle: haar}) + vbox("", -26, -186, 6, 60, 36, 70, {alle: haar}) + vbox("", 26, -190, -24, 64, 44, 60, {alle: haar}) + vbox("", 0, -150, -70, 200, 40, 30, {alle: haar})
          + vbox("", 100, -128, 30, 22, 40, 46, {alle: haar}) + vbox("", -96, -120, 10, 30, 70, 90, {alle: haar}) + vbox("", 96, -122, 0, 28, 62, 86, {alle: haar}) + vbox("", -46, -132, 78, 70, 24, 14, {alle: haar}) : "")
      + ohr(-1) + ohr(1)
      + vbox("kf-vschnauze", 0, -40, 88, 72, 28, 26, {v: schnauzeVorne, u: schnauzeUnten, alle: schnauzeFell})
      + gelenk("kf-vkiefer", "translate3d(0,-26px,75px)", vbox("", 0, 8, 13, 62, 16, 26, {o: kieferOben, alle: schnauzeFell}))
      + gelenk("kf-vmaul", "translate3d(0,-26px,76px)", `<i class="kf-vf kf-vrachen" style="width:60px;height:60px;margin:0 0 0 -30px;background-image:${textur(6, 6, rachen, 1, 3)}"></i>`)
      + `<i class="kf-vmund" style="transform:translate3d(0,-12px,104px)"></i>`
      + gelenk("kf-vschein", "translate3d(0,-200px,0)", Array.from({length: 8}, (_, i) => { const a = i / 8 * Math.PI * 2; return vbox("", Math.round(Math.cos(a) * 70), 0, Math.round(Math.sin(a) * 70), 16, 10, 16, {alle: gold}); }).join(""))
      + vbox("kf-vschweiss", 112, -132, 30, 12, 18, 12, {alle: fuellen("#9fd8ff")})
      + (raum ? "§KOPF§" : "")
  )));
  return `<div class="kf-vp kf-v" style="transform:translate3d(0,-150px,-215px) scale3d(1.15,1.15,1.15)">` + gelenk("kf-vganz", "translate3d(0,0,0)",
      gelenk("kf-vschwanz", "translate3d(52px,-12px,-48px)", schwanz)
    + gelenk("kf-vbauch", "translate3d(0,0,0)", vbox("", 0, -90, 0, 130, 180, 120, {v: torsoVorne, alle: S.waschbaer ? pulli : fell})
        + (S.dick ? vbox("kf-vwampe", 0, -52, 4, 176, 104, 132, {v: torsoVorne, alle: fell}) : "")
        + (S.waschbaer ? vbox("kf-vhose", 0, -22, 4, 144, 46, 130, {alle: hose}) + vbox("", 0, -170, 52, 76, 26, 30, {alle: weiss}) : "")
        + (raum ? "§HALS§" : platte("kf-vserviette", 0, -128, 61.5, 100, 90, serviette)))
    + bein(-1) + bein(1) + kopf
    + (raum ? "" : gelenk("kf-vschild", "translate3d(205px,40px,70px)", vbox("", 0, -140, 0, 10, 280, 10, {alle: holz})
        + vbox("", 0, -300, 0, 124, 86, 12, {alle: fuellen("#fbf7ee")}, {vK: "kf-vtafel", vI: `<span class="kf-note">${note}</span>`})))
  ) + `</div>`;
}
// ---------- Auto-Modell (Skin „1991 Volvo 940 GL“): eckige weiße Limousine aus Klötzchen, ohne Markenlogo ----------
const LACK = ["#f2efe6", "#eeebe2", "#f5f2ea", "#ebe7dd"];
const lack = (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, zufFarbe(LACK, rnd)); };
const lackSeite = (px, sp, ze, rnd) => {
  lack(px, sp, ze, rnd);
  const leiste = Math.round(ze * .55); for (let x = 0; x < sp; x++) px(x, leiste, "#3a3c40");   // Schutzleiste
  for (const f of [.4, .66]) { const x = Math.round(sp * f); for (let y = 1; y < ze - 1; y++) if (y !== leiste) px(x, y, "#cbc6ba"); }   // Türfugen
  for (const f of [.47, .73]) px(Math.round(sp * f), Math.round(ze * .35), "#8d9096");   // Türgriffe
};
const glasFarbe = (y, ze, rnd) => y < ze * .4 ? "#56697e" : zufFarbe(["#24303d", "#2a3746", "#1f2933"], rnd);
const scheibe = (px, sp, ze, rnd) => { for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, x < 1 || x >= sp - 1 || y < 1 ? zufFarbe(LACK, rnd) : glasFarbe(y, ze, rnd)); };
const kabineSeite = (px, sp, ze, rnd) => {
  const saeule = Math.round(sp * .52);
  for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) {
    const rahmen = y < 1 || y >= ze - 1 || x < 1 || x >= sp - 1;
    px(x, y, rahmen ? zufFarbe(LACK, rnd) : Math.abs(x - saeule) < 1 ? "#1d1f23" : glasFarbe(y, ze, rnd));
  }
};
const autoFront = (px, sp, ze, rnd) => {
  lack(px, sp, ze, rnd);
  const mitte = sp / 2, grill = Math.round(sp * .13);
  for (let y = 3; y <= 6; y++) for (let x = 0; x < sp; x++) {
    const d = Math.abs(x + .5 - mitte);
    if (d < grill) px(x, y, x % 2 ? "#e4e7eb" : "#8f959c");   // Chrom-Kühlergrill (senkrechte Streben)
    else if (x < 2 || x >= sp - 2) px(x, y, y < 5 ? "#f4a25a" : "#e8e4da");   // Blinker
    else if (d < grill + 1) px(x, y, "#b9bec4");
    else px(x, y, y === 3 ? "#cfd8df" : zufFarbe(["#eef3f6", "#dfe7ec", "#f7fafb"], rnd));   // Scheinwerfer
  }
  for (let y = 7; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, zufFarbe(["#3b3d42", "#35373b"], rnd));   // Stoßstange
  for (let y = 8; y < ze; y++) for (let x = Math.round(mitte - 3); x < Math.round(mitte + 3); x++) px(x, y, "#151518");   // Kennzeichenhalter (leer)
};
const autoHeck = (px, sp, ze, rnd) => {
  lack(px, sp, ze, rnd);
  for (let y = 3; y <= 5; y++) for (let x = 0; x < sp; x++) if (x < 6 || x >= sp - 6) px(x, y, x < 2 || x >= sp - 2 ? "#f4a25a" : y === 5 ? "#f2f2f2" : "#c8202f");   // Rückleuchten
  for (let y = 7; y < ze; y++) for (let x = 0; x < sp; x++) px(x, y, zufFarbe(["#3b3d42", "#35373b"], rnd));
  for (let y = 4; y < 7; y++) for (let x = Math.round(sp / 2 - 3); x < Math.round(sp / 2 + 3); x++) px(x, y, "#151518");
};
const reifen = (px, sp, ze) => { const c = (sp - 1) / 2; for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) { const r = Math.hypot(x - c, y - c); px(x, y, r < sp * .22 ? "#c3c7cc" : r < sp * .3 ? "#7d8288" : r <= sp * .52 ? "#1b1c1f" : null); } };
let raumAutoFertig = "";
function voxelAuto() {
  const rad = (x, z) => vbox("", x, -39, z, 28, 78, 78, {l: reifen, r: reifen, alle: fuellen("#1b1c1f")});
  const W = 236, L = 520;
  return `<div class="kf-vp kf-v kf-auto"><div class="kf-vp" style="transform:rotateY(-24deg)">`
    + rad(-W / 2 + 14, 168) + rad(W / 2 - 14, 168) + rad(-W / 2 + 14, -168) + rad(W / 2 - 14, -168)
    + vbox("", 0, -92, 0, W, 104, L, {v: autoFront, h: autoHeck, s: lackSeite, o: lack, u: fuellen("#26272a"), alle: lack})
    + vbox("kf-auto-dach", 0, -186, -34, W - 22, 84, 250, {v: scheibe, h: scheibe, s: kabineSeite, o: lack, alle: lack})
    + vbox("", 0, -146, 92, W - 30, 4, 10, {alle: fuellen("#2a2c30")})   // Scheibenwischer-Leiste
    + vbox("", -W / 2 - 6, -150, 78, 12, 14, 18, {alle: fuellen("#1d1f23")}) + vbox("", W / 2 + 6, -150, 78, 12, 14, 18, {alle: fuellen("#1d1f23")})   // Spiegel
    + `<div class="kf-vp" style="transform:translate3d(0,-82px,-34px)">§KOPF§</div>`   // Hüte & Krone auf dem Dach
    + `</div></div>`;
}
// Gesichter (gleiche Fellpixel, nur die Augen ändern sich)
const GESICHT = {};
const gesichterBauen = () => { for (const art of ["normal", "zu", "freude", "x", "halb", "herz", "gross", "glitzer", "unten"]) GESICHT[art] ??= textur(20, 15, kopfVorne(art), 1, 4242); };
const stuhl = () => vbox("kf-vstuhl", 0, -300, -305, 240, 330, 26, {v: stuhlVorne, alle: holz}) + vbox("", 0, -475, -305, 34, 22, 22, {alle: gold});

// Servierglocke, Kerze, Milchglas, Bilder an der Wand
const glockeSVG = `<svg viewBox="0 0 200 150" aria-hidden="true"><defs><linearGradient id="kfGl" x1="0" x2="1"><stop offset="0" stop-color="#6f7782"/><stop offset=".3" stop-color="#e9eef5"/><stop offset=".45" stop-color="#ffffff"/><stop offset=".7" stop-color="#b9c1cb"/><stop offset="1" stop-color="#6b737d"/></linearGradient></defs>
  <path d="M14 138Q14 30 100 26Q186 30 186 138Z" fill="url(#kfGl)" stroke="#59616b" stroke-width="3"/><path d="M40 70Q60 40 96 36" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity=".8"/>
  <rect x="4" y="134" width="192" height="12" rx="6" fill="url(#kfGl)" stroke="#59616b" stroke-width="2"/><ellipse cx="100" cy="22" rx="16" ry="9" fill="url(#kfGl)" stroke="#59616b" stroke-width="2"/><rect x="95" y="20" width="10" height="10" fill="#8e96a0"/></svg>`;
const glasSVG = `<svg viewBox="0 0 60 130" aria-hidden="true"><path d="M8 6H52L46 78Q30 88 14 78Z" fill="rgba(220,235,255,.25)" stroke="rgba(255,255,255,.7)" stroke-width="2.5"/>
  <path d="M11 34H49L46 78Q30 88 14 78Z" fill="#fbfaf6"/><path d="M14 10L18 72" stroke="#fff" stroke-width="3" opacity=".7"/><rect x="27" y="84" width="6" height="34" fill="rgba(220,235,255,.5)"/><ellipse cx="30" cy="122" rx="20" ry="6" fill="rgba(220,235,255,.45)" stroke="rgba(255,255,255,.7)" stroke-width="2"/></svg>`;
const fischSVG = `<svg viewBox="0 0 160 100" aria-hidden="true"><rect width="160" height="100" fill="#20324a"/><circle cx="130" cy="22" r="10" fill="#f4e9b0"/>
  <g stroke="#f2efe6" stroke-width="4" fill="none" stroke-linecap="round"><path d="M30 50H116"/><path d="M44 36V64M58 32V68M72 30V70M86 32V68M100 36V64"/><path d="M116 50l18-14v28z" fill="#f2efe6"/><path d="M30 50l-14-12M30 50l-14 12"/></g><circle cx="122" cy="46" r="3" fill="#20324a"/></svg>`;

// ---------- Film ----------
window.katzenFilm = function (daten, fertig) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return fertig();
  const karten = daten.karten.filter(Boolean), n = karten.length, buffet = n > 1;
  if (!n) return fertig();
  // Reaktion richtet sich nach der besten Karte (Müll zählt als Delikatesse)
  const rang = k => k.r === "muell" ? 2.5 : 6 - R[k.r].i;
  const beste = karten.reduce((a, k) => rang(k) > rang(a) ? k : a, karten[0]), rk = beste.r, farbe = R[rk].c;
  const schuesse = buffet ? Math.min(n, 24) : 1;

  // Zeitplan
  const T_GLOCKE = 1.45, T_START = 2.15;
  const flugZeiten = []; { let t = T_START, d = .42; for (let i = 0; i < schuesse; i++) { flugZeiten.push(t); t += d; d = Math.max(.12, d * .86); } }
  const FLUG = buffet ? .4 : .55, T_LETZT = flugZeiten[schuesse - 1] + FLUG;
  const T_REAKT = buffet ? T_LETZT + 1.5 : T_LETZT + 1.05, ENDE = buffet ? T_REAKT + 3.1 : T_REAKT + 2.5;

  // ---- Bausteine (Koordinaten: x rechts, y unten, z zur Kamera; Tisch steht in der Mitte) ----
  const TISCH_O = -150;
  const auf = (c, x, y, z, w, h, innen = "", extra = "") =>   // aufrechte Fläche, unten mittig verankert
    `<div class="kf-teil ${c}" data-t="translate3d(${x}px,${y}px,${z}px)" style="width:${w}px;height:${h}px;margin:${-h}px 0 0 ${-w / 2}px;transform:translate3d(${x}px,${y}px,${z}px)${extra}">${innen}</div>`;
  const flaeche = (c, w, h, tr, innen = "") => `<i class="kf-f ${c}" style="width:${w}px;height:${h}px;margin:${-h / 2}px 0 0 ${-w / 2}px;transform:${tr}">${innen}</i>`;
  const box = (x, y, z, w, h, d, c, oben = "") => `<div class="kf-g ${c}" style="transform:translate3d(${x}px,${y}px,${z}px)">`
    + flaeche("v", w, h, `translateZ(${d / 2}px)`) + flaeche("s", d, h, `translateX(${w / 2}px) rotateY(90deg)`) + flaeche("s", d, h, `translateX(${-w / 2}px) rotateY(-90deg)`)
    + flaeche("o", w, d, `translateY(${-h / 2}px) rotateX(90deg)`, oben) + `</div>`;
  const kerze = (x, z, h) => auf("kf-kerze kf-bb", x, TISCH_O, z, 60, h + 70, `<i class="kf-kerze-k" style="height:${h}px"></i><i class="kf-flamme" style="bottom:${h - 3}px"><b></b></i>`);

  // Tischdecke oben: Teller, Platzset, Krümel liegen direkt in der Fläche
  const TW = 470, TD = 270;
  const tischOben = `<span class="kf-tdeck" style="left:${TW / 2}px;top:${TD / 2}px"><i class="kf-platz"></i><i class="kf-teller"></i><i class="kf-tlicht"></i></span>`;
  const tisch = box(0, TISCH_O / 2, 0, TW, -TISCH_O, TD, "kf-tisch", tischOben);

  // Karten: eine steht auf dem Teller (bzw. ein Fächer beim Buffet), dazu fliegende Karten
  const kartenHTML = k => karteHTML(k).replace(' loading="lazy"', "");   // im Film sofort laden
  const fach = buffet ? Math.min(n, 7) : 1;
  const tellerKarten = Array.from({length: fach}, (_, i) => { const a = fach > 1 ? (i - (fach - 1) / 2) * 11 : 0;
    return auf("kf-tk", (fach > 1 ? (i - (fach - 1) / 2) * 12 : 0), TISCH_O - 2, 16 - i * 1.5, 150, 226, kartenHTML(karten[i % n]), ` rotateZ(${a}deg) scale(.6)`); }).join("");
  const flieger = Array.from({length: buffet ? 5 : 1}, () => `<div class="kf-flug"></div>`).join("");

  const funkelnSVG = Array.from({length: 26}, () => `<i style="left:${zuf(0, 100).toFixed(1)}%;top:${zuf(0, 100).toFixed(1)}%;--d:${zuf(-4, 0).toFixed(1)}s;--t:${zuf(2.5, 5).toFixed(1)}s"></i>`).join("");
  gesichterBauen();
  const el = document.createElement("div");
  el.className = "kf-film" + (buffet ? " buffet" : "");
  el.style.setProperty("--rc", farbe);
  el.innerHTML = `<div class="kf-wackel"><div class="kf-kamera"><div class="kf-welt">
      <i class="kf-boden"></i>
      <div class="kf-wand"><div class="kf-portrait"><img src="${esc(KATZE_BILD)}" alt=""><span>Die Chefin · seit immer</span></div>
        <div class="kf-bild2">${fischSVG}<span>Stillleben mit Fisch</span></div><i class="kf-leuchte l1"></i><i class="kf-leuchte l2"></i></div>
      ${stuhlHTML()}${katzeHTML(KF_SCHILD[rk])}
      ${auf("kf-kegel", 0, TISCH_O, -139, 760, 820)}
      ${tisch}
      ${kerze(-175, -70, 46)}${kerze(-140, -95, 30)}${kerze(185, -80, 40)}
      ${auf("kf-glas kf-bb", 140, TISCH_O, -30, 46, 100, glasSVG)}
      ${auf("kf-kglanz", 0, TISCH_O - 20, 8, 300, 300)}
      ${tellerKarten}
      ${auf("kf-glocke", 0, TISCH_O, 26, 196, 147, glockeSVG)}
      ${flieger}
      ${auf("kf-vorhang links", -350, 40, 190, 720, 1000)}${auf("kf-vorhang rechts", 350, 40, 190, 720, 1000)}
      ${auf("kf-volant", 0, -780, 200, 1700, 170)}
    </div></div></div>
    <div class="kf-ui"><div class="kf-licht"></div><div class="kf-funkeln">${funkelnSVG}</div><div class="kf-strahlen"></div>
      <div class="kf-menue"><small>${buffet ? "Heute im Angebot" : "Heute auf der Karte"}</small><b>${buffet ? `Das große Buffet` : esc(beste.titel)}</b>
        <em>${buffet ? `${n} Karten · für eine einzige Katze` : `${esc(R[rk].n)} · serviert an Katze`}</em></div>
      <div class="kf-zaehler"><b>+0</b> ✨</div></div>
    <div class="kf-vign"></div><button type="button" class="kf-weiter">Überspringen ›</button>`;
  document.body.append(el);
  const $ = s => el.querySelector(s), $$ = s => [...el.querySelectorAll(s)];
  const welt = $(".kf-welt"), ui = $(".kf-ui"), wackel = $(".kf-wackel"), katze = $(".kf-v"), gesichtEl = $(".kf-vgesicht");
  const glocke = $(".kf-glocke"), tk = $$(".kf-tk"), flug = $$(".kf-flug"), kglanz = $(".kf-kglanz");
  const vorL = $(".kf-vorhang.links"), vorR = $(".kf-vorhang.rechts"), bauch = $(".kf-vbauch"), dickEl = $(".kf-vdick"), zaehler = $(".kf-zaehler");
  const zurKamera = $$(".kf-bb").map(e => [e, e.dataset.t]);
  if (buffet) $(".kf-vschild").style.display = "none";

  // Stil nur bei Änderung setzen
  const alt = new Map(), setze = (e, k, v) => { const m = alt.get(e) || (alt.set(e, {}), alt.get(e)); if (m[k] === v) return; m[k] = v; e.style[k] = v; };
  const klasse = (c, an = true) => katze.classList.toggle(c, an);
  const nochmal = c => { katze.classList.remove(c); void katze.offsetWidth; katze.classList.add(c); };   // Animation neu starten
  // Gesichtsausdruck = Textur der Kopf-Vorderseite
  let ausdruck = "normal", gezeigt = "normal";
  const gesicht = art => { ausdruck = art; };
  const gesichtZeigen = art => { if (gezeigt !== art) { gezeigt = art; gesichtEl.style.backgroundImage = GESICHT[art]; } };

  // ---- 2D-Effekte über der Szene ----
  const mund = () => { const r = $(".kf-vmund").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const kopfMitte = () => { const r = gesichtEl.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * .45, r.width]; };
  // Plätze rund um den Kopf, damit die Sprechblasen das Gesicht nicht verdecken
  const platz = wo => { const r = gesichtEl.getBoundingClientRect(), [mx, my] = mund(), W = innerWidth, H = innerHeight, rand = Math.min(110, W * .2);
    const p = {links: [r.left - 20, r.top + r.height * .62], rechts: [r.right + 20, r.top + r.height * .42], oben: [r.left + r.width / 2, r.top - 40],
      obenrechts: [r.right - 10, r.top + 20], untenlinks: [r.left, r.bottom + 10], mundlinks: [r.left - 10, my]}[wo];
    return [kl(p[0], rand, W - rand), kl(p[1], 70, H - 70)]; };
  const neu = (html, dauer) => { ui.insertAdjacentHTML("beforeend", html); const e = ui.lastElementChild; setTimeout(() => e.remove(), dauer); return e; };
  const knall = (text, x, y, {c = "#ffe14d", rot = zuf(-14, 14), gross = 1, dauer = 1100} = {}) =>
    neu(`<div class="kf-knall" style="left:${x}px;top:${y}px;--rot:${rot.toFixed(0)}deg;--c:${c};--s:${gross};--dauer:${dauer}ms"><span>${esc(text)}</span></div>`, dauer);
  const kruemel = (anz, farbeK) => { const [x, y] = mund(); let h = "";
    for (let i = 0; i < anz; i++) h += `<i class="kf-kruemel" style="left:${x}px;top:${y}px;--dx:${zuf(-160, 160).toFixed(0)}px;--dy:${zuf(-90, -20).toFixed(0)}px;--fy:${zuf(160, 320).toFixed(0)}px;--r:${zuf(-400, 400).toFixed(0)}deg;--c:${wahl([farbeK, farbeK, "#f4efe8", "#2a2f55"])};--t:${zuf(.7, 1.1).toFixed(2)}s"></i>`;
    ui.insertAdjacentHTML("beforeend", h); const neuE = [...ui.querySelectorAll(".kf-kruemel:not(.da)")]; neuE.forEach(e => e.classList.add("da")); setTimeout(() => neuE.forEach(e => e.remove()), 1300); };
  const konfetti = (anz, farben) => { let h = "";
    for (let i = 0; i < anz; i++) h += `<i class="kf-konfetti" style="left:${zuf(0, 100).toFixed(1)}%;--c:${wahl(farben)};--dx:${zuf(-120, 120).toFixed(0)}px;--r:${zuf(360, 1440).toFixed(0)}deg;--t:${zuf(1.8, 3.2).toFixed(2)}s;--d:${zuf(0, .6).toFixed(2)}s;width:${zuf(6, 12).toFixed(0)}px"></i>`;
    ui.insertAdjacentHTML("beforeend", h); const neuE = [...ui.querySelectorAll(".kf-konfetti:not(.da)")]; neuE.forEach(e => e.classList.add("da")); setTimeout(() => neuE.forEach(e => e.remove()), 4200); };
  const ringe = (anz, c) => { const [x, y, w] = kopfMitte();
    for (let i = 0; i < anz; i++) neu(`<i class="kf-ring" style="left:${x}px;top:${y}px;--c:${c};--w:${Math.max(120, w).toFixed(0)}px;animation-delay:${i * .22}s"></i>`, 2000 + i * 220); };
  const noten = () => { const [x, y] = kopfMitte(); let h = "";
    for (let i = 0; i < 9; i++) h += `<i class="kf-note2" style="left:${(x + zuf(-180, 180)).toFixed(0)}px;top:${(y + zuf(-40, 80)).toFixed(0)}px;--d:${(i * .18).toFixed(2)}s;--dx:${zuf(-40, 40).toFixed(0)}px">${wahl(["♪", "♫", "♬", "✦"])}</i>`;
    ui.insertAdjacentHTML("beforeend", h); setTimeout(() => ui.querySelectorAll(".kf-note2").forEach(e => e.remove()), 3200); };
  // Sternenstaub fliegt vom Maul zum Zähler oben rechts, der Zähler zählt hoch
  const sternenregen = plus => {
    const [x, y] = mund(), z = zaehler.getBoundingClientRect(), zx = z.left + z.width / 2, zy = z.top + z.height / 2;
    zaehler.classList.add("da"); let h = ""; const anz = Math.min(34, 10 + Math.round(Math.sqrt(plus) * 3));
    for (let i = 0; i < anz; i++) {
      const mx = x + zuf(-260, 260), my = y + zuf(-260, 40);
      h += `<i class="kf-stern" style="--x0:${x.toFixed(0)}px;--y0:${y.toFixed(0)}px;--mx:${mx.toFixed(0)}px;--my:${my.toFixed(0)}px;--x1:${zx.toFixed(0)}px;--y1:${zy.toFixed(0)}px;--d:${(i * .035).toFixed(3)}s;font-size:${zuf(14, 26).toFixed(0)}px">✦</i>`;
    }
    ui.insertAdjacentHTML("beforeend", h);
    const b = zaehler.querySelector("b"), start = performance.now(), dauer = 1300;
    const zaehle = () => { if (zu) return; const f = kl((performance.now() - start - 500) / dauer); b.textContent = "+" + Math.round(raus(f) * plus); if (f < 1) requestAnimationFrame(zaehle); else zaehler.classList.add("fertig"); };
    requestAnimationFrame(zaehle);
  };
  const wackeln = (staerke, dauer) => { wackel.style.setProperty("--w", staerke + "px"); wackel.classList.remove("an"); void wackel.offsetWidth; wackel.classList.add("an"); setTimeout(() => wackel.classList.remove("an"), dauer); };

  // ---- Ereignisse ----
  const E = [];
  const bei = (t, fn) => E.push([t, fn]);
  bei(.15, () => ui.classList.add("menue-an"));
  bei(.35, () => { klasse("kf-trommeln"); gesicht("unten"); });
  bei(1.25, () => ui.classList.remove("menue-an"));
  bei(T_GLOCKE + .12, () => { const r = $(".kf-tdeck").getBoundingClientRect(); knall(buffet ? "BUFFET!" : "TADAA!", kl(r.left - 150, 100, innerWidth - 100), kl(r.top - 60, 70, innerHeight - 70), {c: "#fff", rot: -8, gross: 1.05, dauer: 900}); kglanz.classList.add("an"); });
  bei(T_LETZT, () => kglanz.classList.remove("an"));
  bei(T_GLOCKE + .35, () => { klasse("kf-trommeln", false); klasse("kf-gross"); gesicht("gross"); const [x, y] = platz("obenrechts"); knall(buffet ? "!?" : "!", x, y, {c: "#ff5a5a", rot: 10, gross: .8, dauer: 900}); });
  flugZeiten.forEach((t, i) => {
    bei(t - .1, () => { klasse("kf-auf"); });
    bei(t, () => starteFlug(i));
    bei(t + FLUG, () => {
      klasse("kf-auf", buffet && i < schuesse - 1); nochmal("kf-gulp"); if (!buffet) gesicht("zu");
      kruemel(buffet ? 5 : 12, R[karten[i % n].r].c);
      if (!buffet) { const [x, y] = platz("links"); knall("GULP!", x, y, {c: "#7dffb0", rot: -12, gross: 1.15}); wackeln(6, 300); }
      else if (i % 3 === 1 || i === schuesse - 1) { const [x, y] = platz(wahl(["links", "rechts", "oben", "untenlinks"])); knall(wahl(KF_MAMPF), x + zuf(-30, 30), y + zuf(-20, 20), {c: wahl(["#ffe14d", "#7dffb0", "#ff9de2", "#8fd3ff"]), gross: .7 + i / schuesse * .6, dauer: 800}); }
    });
  });
  if (!buffet) {
    bei(T_LETZT + .15, () => { klasse("kf-kaut"); gesicht("freude"); });
    bei(T_LETZT + .3, () => { const [x, y] = platz("rechts"); knall("MAMPF!", x, y, {c: "#ffe14d", rot: 9, dauer: 800}); kruemel(8, farbe); });
    bei(T_LETZT + .7, () => { const [x, y] = platz("untenlinks"); knall("*schmatz*", x, y, {c: "#ff9de2", rot: -6, gross: .75, dauer: 700}); });
  } else {
    bei(T_LETZT + .1, () => { klasse("kf-kaut"); klasse("kf-gross", false); gesicht("freude"); });
    bei(T_LETZT + .75, () => { klasse("kf-kaut", false); klasse("kf-voll"); gesicht("halb"); const [x, y] = mund(); knall("…", ...platz("obenrechts"), {c: "#fff", rot: 0, gross: .8, dauer: 900}); });
    bei(T_LETZT + 1.25, () => { const [x, y] = platz("links"); knall("*BLÄH*", x, y, {c: "#ffb347", rot: -10, gross: 1}); wackeln(8, 400); });
  }
  // Reaktion je nach Seltenheit
  bei(T_REAKT, () => {
    klasse("kf-kaut", false); klasse("kf-gross", false);
    if (buffet) {
      klasse("kf-rollen"); gesicht("x"); wackeln(10, 500);
      const [x, y] = platz("oben"); knall("PLOPP!", x, y + 40, {c: "#ffe14d", gross: 1.4, rot: -6});
      setTimeout(() => !zu && knall("*rollt davon*", innerWidth * .72, innerHeight * .62, {c: "#fff", gross: .75, rot: 8}), 900);
      konfetti(70, [farbe, "#ffe14d", "#ff9de2", "#8fd3ff", "#7dffb0"]); sternenregen(daten.plus);
      return;
    }
    const r = rk, [x, y] = platz("oben");
    const cls = {muell: ["kf-herz", "kf-hops", "kf-rotan"], gewoehnlich: ["kf-meh"], ungewoehnlich: ["kf-halb"], selten: ["kf-nicken"],
      episch: ["kf-glitzer", "kf-rotan"], legendaer: ["kf-glitzer", "kf-rotan", "kf-gross", "kf-hops"], mythisch: ["kf-heilig", "kf-glitzer", "kf-rotan"]}[r];
    cls.forEach(c => klasse(c));
    gesicht({muell: "herz", gewoehnlich: "halb", ungewoehnlich: "halb", selten: "normal", episch: "glitzer", legendaer: "glitzer", mythisch: "freude"}[r]);
    knall(wahl(KF_SPRUCH[r]), x, y, {c: r === "gewoehnlich" || r === "ungewoehnlich" ? "#fff" : farbe, gross: r === "mythisch" || r === "legendaer" || r === "muell" ? 1.35 : .95, rot: zuf(-8, 8), dauer: 1700});
    if (r === "muell") { konfetti(60, ["#7a6a3a", "#b49a52", "#ff3d6e", "#ffe14d", "#7dffb0"]); wackeln(5, 400); }
    if (r === "episch") ringe(3, farbe);
    if (r === "legendaer") { ringe(4, farbe); wackeln(14, 900); konfetti(80, ["#ffe27a", "#fff3b0", "#ffb347", "#ffffff"]); }
    if (r === "mythisch") { ui.classList.add("goettlich"); noten(); ringe(5, farbe); konfetti(60, ["#ff4fd8", "#ffe27a", "#ffffff", "#a98bff"]); }
    sternenregen(daten.plus);
  });
  if (!buffet) bei(T_REAKT + .3, () => klasse("kf-schild-hoch"));
  if (!buffet && ["gewoehnlich", "ungewoehnlich", "muell", "selten"].includes(rk)) bei(T_REAKT + 1.15, () => { const [x, y] = platz("mundlinks"); klasse("kf-ruelps"); knall(rk === "gewoehnlich" ? "*hicks*" : "*rülps*", x, y, {c: "#c9f7a8", gross: .8, rot: -10, dauer: 900}); });
  E.sort((a, b) => a[0] - b[0]);

  // ---- Flug einer Karte vom Teller ins Maul ----
  const fluege = [];
  let tellerRest = fach;
  function starteFlug(i) {
    const f = flug[i % flug.length];
    f.innerHTML = kartenHTML(karten[i % n]); f.style.display = "block";
    // Teller leeren: bei vielen Karten verschwindet der Fächer nach und nach
    const sollRest = Math.max(0, Math.round(fach * (1 - (i + 1) / schuesse)));
    while (tellerRest > sollRest) { tellerRest--; tk[tellerRest].style.display = "none"; }
    const x0 = fach > 1 ? zuf(-30, 30) : 0;
    fluege.push({f, t0: flugZeiten[i], von: [x0, TISCH_O - 70, 18], spitze: [x0 * 2 + zuf(-60, 60), -600 - zuf(0, 60), 90], dreh: zuf(540, 900) * (Math.random() < .5 ? -1 : 1)});
  }
  const MUND = [0, -371, -86];
  const flugBild = t => {
    for (const fl of fluege) {
      const f = (t - fl.t0) / FLUG;
      if (f < 0) continue;
      if (f >= 1) { if (!fl.weg) { fl.weg = true; fl.f.style.display = "none"; } continue; }
      const u = sanft(f), a = fl.von, b = fl.spitze, c = MUND;
      const p = [0, 1, 2].map(k => (1 - u) ** 2 * a[k] + 2 * (1 - u) * u * b[k] + u * u * c[k]);
      const s = .62 * (1 - .85 * f ** 2);
      fl.f.style.transform = `translate3d(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px,${p[2].toFixed(1)}px) rotateY(${(fl.dreh * u * .35).toFixed(0)}deg) rotateZ(${(fl.dreh * u).toFixed(0)}deg) scale(${s.toFixed(3)})`;
    }
  };

  // ---- Kamera ----
  const P = Math.round(Math.min(820, Math.max(400, innerWidth * .9))), nah = innerWidth < 700 ? .72 : 1;
  const KOPF = [0, -430, -160];
  const ziel = t => {
    if (t < 1.1) return [[-80, -390, 700 * nah], [0, -330, -80]];
    if (t < T_START) return [[-40, -340, 560 * nah], [0, -250, 0]];
    if (t < T_LETZT + .1) {
      if (!buffet) { const fl = fluege[0]; const f = fl ? kl((t - fl.t0) / FLUG) : 0; return [[20, -420, 520 * nah], [0, lerp(-300, -470, sanft(f)), lerp(0, -140, f)]]; }
      return [[0, -430, 600 * nah], [0, -390, -100]];
    }
    if (t < T_REAKT) return buffet ? [[-30, -450, 500 * nah], [0, -420, -160]] : [[40, -445, 440 * nah], KOPF];
    if (buffet) return [[160, -380, 640 * nah], [140, -330, -146]];
    if (rk === "mythisch") return [[0, -450, 600 * nah], [0, -500, -150]];
    return [[-20, -440, 620 * nah], [50, -430, -150]];
  };
  let cam = [-460, -560, 1050 * nah], blick = [-120, -360, -60], start = null, vorher = 0, raf = 0, zu = false, ei = 0;
  const bild = jetzt => {
    if (zu) return;
    if (start === null) start = vorher = jetzt;
    const t = (jetzt - start) / 1000, dt = Math.min(.05, (jetzt - vorher) / 1000); vorher = jetzt;
    while (ei < E.length && E[ei][0] <= t) { try { E[ei][1](); } catch (e) { console.error(e); } ei++; }
    const [zp, zb] = ziel(t), fp = 1 - Math.exp(-dt * 2.4), fb = 1 - Math.exp(-dt * 3.4);
    cam = cam.map((v, i) => lerp(v, zp[i], fp)); blick = blick.map((v, i) => lerp(v, zb[i], fb));
    const wx = Math.sin(t * 1.1) * 5, wy = Math.sin(t * 1.7 + 1) * 3;
    const dx = blick[0] - cam[0], dy = blick[1] - cam[1], dz = blick[2] - cam[2];
    const yaw = Math.atan2(dx, -dz), pitch = Math.atan2(-dy, Math.hypot(dx, dz));
    welt.style.transform = `translateZ(${P}px) rotateX(${pitch.toFixed(4)}rad) rotateY(${yaw.toFixed(4)}rad) translate3d(${(-cam[0] - wx).toFixed(1)}px,${(-cam[1] - wy).toFixed(1)}px,${(-cam[2]).toFixed(1)}px)`;
    const dreh = ` rotateY(${(-yaw).toFixed(3)}rad)`;
    for (const [e, basis] of zurKamera) setze(e, "transform", basis + dreh);
    // Vorhang auf
    const v = sanft(kl(t / 1.15));
    setze(vorL, "transform", `translate3d(${lerp(-350, -1010, v).toFixed(0)}px,40px,190px)`); setze(vorR, "transform", `translate3d(${lerp(350, 1010, v).toFixed(0)}px,40px,190px)`);
    // Servierglocke: anheben, kippen, davonfliegen
    const g1 = kl((t - T_GLOCKE) / .35), g2 = kl((t - T_GLOCKE - .3) / .8);
    if (g1 > 0) setze(glocke, "transform", `translate3d(${(g2 * g2 * 900).toFixed(0)}px,${(TISCH_O - 60 * raus(g1) - 260 * g2 + 380 * g2 * g2).toFixed(0)}px,${(26 + 120 * g2).toFixed(0)}px) rotateZ(${(18 * g1 + 520 * g2).toFixed(0)}deg)`);
    if (g2 >= 1) setze(glocke, "display", "none");
    // Buffet: die Katze wird mit jeder Karte runder
    if (buffet) {
      const gefressen = fluege.filter(fl => t >= fl.t0 + FLUG).length;
      const dick = 1 + .55 * gefressen / schuesse + (t > T_LETZT + 1.25 ? .28 : 0);
      setze(bauch, "transform", `scale3d(${dick.toFixed(3)},${(1 + (dick - 1) * .45).toFixed(3)},${(1 + (dick - 1) * .3).toFixed(3)})`);
      setze(dickEl, "transform", `scale3d(${(1 + (dick - 1) * .45).toFixed(3)},${(1 + (dick - 1) * .1).toFixed(3)},${(1 + (dick - 1) * .25).toFixed(3)})`);
    }
    flugBild(t);
    gesichtZeigen(ausdruck === "normal" && t % 3.4 > 3.25 ? "zu" : ausdruck);   // ab und zu blinzeln
    if (t >= ENDE) return ende();
    raf = requestAnimationFrame(bild);
  };
  const ende = () => { if (zu) return; zu = true; cancelAnimationFrame(raf); el.classList.add("weg"); setTimeout(() => el.remove(), 450); fertig(); };
  el.addEventListener("click", ende);
  el.querySelector(".kf-kamera").style.perspective = P + "px";
  raf = requestAnimationFrame(bild);
};
// Werkzeuge für den Katzenraum (katzenraum.js)
const raumKatzeFertig = {};
window.kfVoxel = {vbox, gelenk, textur, fell, holz, gold, weiss, fuellen, GESICHT, gesichterBauen, VX, SKINS: Object.keys(SKINS),
  // skin: Name aus SKINS (z. B. beim Besuch der Skin des anderen); ohne Angabe die Standard-Katze
  raumKatze: skin => { if (skin === "volvo") return raumAutoFertig ||= voxelAuto(); skinSetzen(skin); gesichterBauen(); return raumKatzeFertig[skinName] ||= voxelKatze("", true); }};
skinSetzen("standard");
})();
