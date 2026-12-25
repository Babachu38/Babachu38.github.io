// ===== Parkour-Level: hoch über Tübingen mit dem Volvo ein Ziel erreichen =====
// Schwebende Plattformen, Schanzen, Grind-Schienen, Surf-Rampen (wie die CS-Surf-Maps), LKW-Konvois (wie Clustertruck),
// Wände zum Wallrun und Hochfahren, Sprung- und Boostfelder. Gefahren wird mit der normalen Volvo-Physik.
// Wird erst geladen, wenn man den Modus wählt (wie der Straßenkampf). Nutzt die globalen Helfer aus spiel.js.
(() => {
const PK = {aktiv: false};
window.PARKOUR = PK;
const SPEICHER = "parkourDaten";
const daten = Object.assign({level: {}}, lsGet(SPEICHER, {}));
const speichern = () => lsSet(SPEICHER, daten);
const STAUB = [5, 15, 35, 70];   // Sternenstaub für: geschafft, Bronze, Silber, Gold (beim ersten Mal; Aufstieg zahlt die Differenz)

// ---------- Bausteine (lokale Koordinaten: x quer, z längs, vorwärts ist −z; y relativ zur Level-Höhe) ----------
const platte = (x, z, b, l, y = 0, o = {}) => ({t: "platte", x, z, b, l, y, ...o});
const rampe = (x, z, b, l, y0, y1, o = {}) => ({t: "rampe", x, z, b, l, y0, y1, ...o});   // steigt nach vorn (−z) von y0 auf y1
const schiene = (pts, o = {}) => ({t: "schiene", pts, ...o});   // pts: [[x, y, z], …]
const surf = (x, z, l, w, h, y, o = {}) => ({t: "surf", x, z, l, w, h, y, ...o});   // Dreiecksrampe: First auf Höhe y, halbe Breite w, Höhe h
const wand = (x, z, b, l, y0, y1, o = {}) => ({t: "wand", x, z, b, l, y0, y1, ...o});
const konvoi = o => ({t: "konvoi", ...o});   // {spuren: [{x, v, ab}], z0, z1, y, abstand}
const cp = (x, y, z, o = {}) => ({t: "cp", x, y, z, ...o});
const ziel = (x, y, z) => ({t: "ziel", x, y, z});
const boost = (x, z, y, o = {}) => ({t: "boost", x, z, y, ...o});
const sprungfeld = (x, z, y, o = {}) => ({t: "sprung", x, z, y, kraft: 28, ...o});

const LEVEL = [
  {id: "abflug", name: "Abflug", ort: "Marktplatz", rot: 0, schwer: 1, zeiten: [10, 13, 19], farbe: ["#3d5a80", "#e0fbfc", "#ee6c4d"],
    text: "Die Grundlagen: Gas, Boostfeld, Lücke, Schanze, Stufe hoch springen und eine Schiene zum Ziel.",
    tipp: "Leertaste/A springt, Shift/X boostet. Über eine Schiene einfach drüberfahren – der Volvo grindet von selbst.",
    teile: [platte(0, -30, 16, 90, 0), boost(0, -45, 0), platte(0, -100, 16, 30, 0), cp(0, 0, -100), rampe(0, -125, 12, 20, 0, 3.5),
      platte(0, -180, 18, 50, 1), platte(0, -222, 16, 26, 3.5), cp(0, 3.5, -220), schiene([[0, 3.5, -236], [0, 5.5, -276], [0, 7, -306]]),
      platte(0, -345, 20, 56, 6), ziel(0, 6, -358)]},
  {id: "schienen", name: "Schienennetz", ort: "Neckarinsel", rot: -Math.PI / 2, schwer: 2, zeiten: [21, 27, 38], farbe: ["#264653", "#e9c46a", "#f4a261"],
    text: "Grind dich über ein Netz aus Schienen. Am Ende jeder Schiene schießt der Volvo hoch – genau richtig für die nächste.",
    tipp: "Am Schienenende fliegst du automatisch hoch. Gas halten macht dich auf der Schiene schneller.",
    teile: [platte(0, -25, 14, 70, 0), rampe(0, -68, 12, 16, 0, 3), schiene([[0, 3.6, -78], [0, 4.5, -125], [10, 5.5, -160], [10, 6, -212]]),
      platte(10, -250, 18, 60, 3), cp(10, 3, -240), schiene([[10, 3, -282], [10, 3.6, -330]]), schiene([[10, 5.5, -342], [10, 6, -390], [-4, 6.5, -420], [-4, 6.5, -445]]),
      platte(-4, -478, 18, 50, 4.5), cp(-4, 4.5, -470), schiene([[-4, 4.5, -505], [-4, 3.5, -550], [-4, 3.5, -575]]), schiene([[-4, 4.5, -588], [-4, 5, -640]]),
      platte(-4, -680, 20, 56, 4), ziel(-4, 4, -694)]},
  {id: "surf", name: "Surf’s Up", ort: "Hauptbahnhof", rot: 0, schwer: 2, zeiten: [15, 20, 28], farbe: ["#3c096c", "#e0aaff", "#ff9e00"],
    text: "Surf-Rampen wie in den CS-Surf-Maps: Auf der Schräge gibt es keine Reibung – lenk zur Kante hin, sonst rutschst du runter.",
    tipp: "Auf der Surf-Rampe: in Richtung First lenken hält dich oben. Am Rampenende fliegst du weiter.",
    teile: [platte(0, -30, 14, 90, 0), boost(0, -50, 0), rampe(0, -82, 12, 10, 0, 2), surf(0, -160, 130, 8, 10, -1),
      platte(0, -255, 22, 44, -8), cp(0, -8, -250), rampe(0, -284, 12, 14, -8, -6), surf(0, -360, 120, 8, 11, -9),
      platte(0, -440, 22, 30, -16), cp(0, -16, -440), rampe(0, -462, 12, 14, -16, -14), surf(0, -540, 120, 8, 11, -17),
      platte(0, -630, 26, 50, -26), ziel(0, -26, -642)]},
  {id: "konvoi", name: "Clustertruck", ort: "Sternplatz", rot: 0, schwer: 3, zeiten: [14, 19, 28], farbe: ["#2b2d42", "#edf2f4", "#ef233c"],
    text: "Ein endloser LKW-Konvoi fährt durch die Luft. Spring von Dach zu Dach bis ans Ziel – die Straße darunter ist tabu!",
    tipp: "Die Straße unter den LKWs berühren = zurück zum Checkpoint. Schneller als die LKWs fahren, sonst fällst du hinten runter.",
    teile: [platte(0, 50, 18, 40, .5), konvoi({spuren: [{x: -5, v: 15, ab: 6, abstand: 22}, {x: 0, v: 18, ab: 0, abstand: 20}, {x: 5, v: 12, ab: 11, abstand: 24}], z0: 30, z1: -570, y: 0, abstand: 22}),
      platte(0, -290, 22, 30, 7, {bruecke: true}), cp(0, 7, -279), platte(0, -605, 22, 50, .5), ziel(0, .5, -620)]},
  {id: "waende", name: "Wandläufer", ort: "Österberg", rot: 0, schwer: 3, zeiten: [17, 23, 33], farbe: ["#283618", "#fefae0", "#dda15e"],
    text: "Wallrun zwischen schwebenden Wänden, dann einen Turm hochfahren.",
    tipp: "Schräg an die Wand springen und A/D halten = Wallrun. Leertaste springt zur anderen Wand. Gegen den Turm springen und W halten = hochfahren.",
    teile: [platte(0, -30, 10, 80, 0), boost(0, -55, 0), wand(5.9, -106, 1.6, 84, -14, 10), wand(-5.9, -178, 1.6, 104, -16, 9),
      platte(0, -240, 10, 70, -4), cp(0, -4, -236), wand(0, -300, 16, 14, -12, 17, {turm: true}), platte(0, -322, 16, 30, 17),
      rampe(0, -342, 12, 10, 17, 19), platte(0, -420, 20, 60, 8), ziel(0, 8, -436)]},
  {id: "schanzen", name: "Schanzenzauber", ort: "Neue Aula", rot: Math.PI / 2, schwer: 3, zeiten: [11, 15, 22], farbe: ["#003049", "#fcbf49", "#d62828"],
    text: "Riesige Schanzen, Boost- und Sprungfelder: lange Flüge über die Dächer.",
    tipp: "Mit Boost über die große Schanze! In der Luft bringt Shift/X einen Spiral-Dive nach vorn.",
    teile: [platte(0, -40, 16, 100, 0), boost(0, -35, 0), boost(0, -70, 0), rampe(0, -100, 14, 20, 0, 6, {kurve: 1.6}),
      platte(0, -195, 24, 70, 0), cp(0, 0, -185), sprungfeld(0, -222, 0), platte(0, -252, 16, 44, 12), cp(0, 12, -248),
      schiene([[0, 12, -276], [0, 10, -330], [0, 10, -360]]), platte(0, -400, 20, 56, 6), ziel(0, 6, -414)]},
  {id: "welle", name: "Neckarwelle", ort: "Weststadt", rot: -Math.PI / 2, schwer: 4, zeiten: [17, 23, 33], farbe: ["#05668d", "#f0f3bd", "#02c39a"],
    text: "Alles auf einmal: Surfen, grinden und zum Schluss ein LKW-Konvoi.",
    tipp: "Nach der Surf-Rampe folgt eine Schiene, danach der Konvoi – nicht auf die Straße fallen!",
    teile: [platte(0, -30, 14, 80, 0), boost(0, -50, 0), rampe(0, -78, 12, 10, 0, 2), surf(0, -150, 110, 8, 10, -1),
      platte(0, -232, 22, 34, -7), cp(0, -7, -228), schiene([[0, -7, -251], [0, -6, -290], [8, -5.5, -318], [8, -5, -348]]),
      platte(8, -378, 22, 56, -7), cp(8, -7, -370), konvoi({spuren: [{x: 3, v: 14, ab: 0}, {x: 8, v: 18, ab: 7}, {x: 13, v: 11, ab: 3}], z0: -380, z1: -700, y: -9, abstand: 23}),
      platte(8, -742, 22, 44, -7), ziel(8, -7, -755)]},
  {id: "leiter", name: "Himmelsleiter", ort: "Schloss Hohentübingen", rot: 0, schwer: 5, zeiten: [29, 38, 55], farbe: ["#1d3557", "#f1faee", "#e63946"],
    text: "Die Meisterprüfung: kleine Stufen nach oben, Sprungfeld, Surf-Rampe, Turm und eine letzte lange Schiene.",
    tipp: "Auf jeder Stufe einmal springen. Danach: Sprungfeld, Surf-Rampe, gegen den Turm springen und W halten, zum Schluss die lange Schiene.",
    teile: [platte(0, -25, 12, 60, 0), platte(0, -73, 12, 16, 2), platte(0, -89, 12, 16, 3.5), platte(0, -105, 12, 16, 5), platte(0, -121, 12, 16, 6.5), platte(0, -137, 12, 16, 8),
      platte(0, -170, 14, 50, 8), cp(0, 8, -158), sprungfeld(0, -186, 8), platte(0, -232, 16, 40, 20), cp(0, 20, -226),
      rampe(0, -258, 12, 12, 20, 22), surf(0, -330, 110, 7, 12, 17), platte(0, -415, 20, 40, 8), cp(0, 8, -405),
      wand(0, -448, 16, 14, -8, 24, {turm: true}), platte(0, -468, 16, 26, 24), schiene([[0, 24, -484], [0, 22, -540], [6, 18, -600], [6, 18, -620]]),
      platte(6, -660, 22, 56, 14), ziel(6, 14, -676)]}
];
const LEVEL_NACH = Object.fromEntries(LEVEL.map((l, i) => [l.id, {...l, nr: i + 1}]));
const levelFrei = i => i < 2 || !!daten.level[LEVEL[i - 1].id];
const medaille = (L, t) => t <= L.zeiten[0] ? 3 : t <= L.zeiten[1] ? 2 : t <= L.zeiten[2] ? 1 : 0;
const MED = ["", "🥉", "🥈", "🥇"];
const zeitText = t => t == null ? "–" : `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, "0")}`;

// ---------- Aufbau ----------
const ZUSTAND = {meshes: [], kollStart: 0, grindStart: 0, surfs: [], waende: [], cps: [], pads: [], lkws: [], strassen: [], ziel: null, Y0: 0, minY: 0};
let L = null;   // aktuelles Level (mit Ursprung und Höhe)
function weltPunkt(x, z) { const a = L.rot, c = Math.cos(a), s = Math.sin(a); return [L.ox + x * c + z * s, L.oz - x * s + z * c]; }
function lokaleAchsen(ry = 0) { const a = L.rot + ry; return {ax: Math.cos(a), az: -Math.sin(a), bx: Math.sin(a), bz: Math.cos(a), a}; }
function hoeheBestimmen(def) {   // höchster Boden unter dem ganzen Kurs + Luft über den Dächern
  let max = -Infinity, dach = -Infinity;
  const p = (x, z) => { const [wx, wz] = weltPunkt(x, z); max = Math.max(max, bodenY(wx, wz));
    for (const c of kollNahe(wx, wz)) { if (c >= 1e6) continue; const bx = KOLL.boxen[c]; if (bx.parkour || bx.y1 > 400) continue; const dx = wx - bx.x, dz = wz - bx.z;   // auch hohe Gebäude und Türme in der Nähe
      if (Math.abs(dx * bx.ax + dz * bx.az) < bx.hx + 14 && Math.abs(dx * bx.bx + dz * bx.bz) < bx.hz + 14) dach = Math.max(dach, bx.y1); } };
  for (const e of def.teile) {
    if (e.t === "schiene") { for (const [x, , z] of e.pts) p(x, z); continue; }
    if (e.t === "konvoi") { for (const s of e.spuren) for (let z = e.z1; z <= e.z0; z += 20) p(s.x, z); continue; }
    const b = (e.b || e.w * 2 || 4) / 2, l = (e.l || 4) / 2; for (const [dx, dz] of [[0, 0], [-b, -l], [b, -l], [-b, l], [b, l]]) p(e.x + dx, e.z + dz);
  }
  return Math.max(max + 58, dach + 30);
}
const geoKeil = (b, l, h0, h1, unten) => {   // Rampe: Oberseite steigt von hinten (+z, h0) nach vorn (−z, h1)
  const g = new T.BoxGeometry(b, 1, l), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) > 0 ? (p.getZ(i) > 0 ? h0 : h1) : unten);
  g.computeVertexNormals(); return g;
};
const geoPrisma = (w, h, l) => {   // Surf-Rampe: Dreieck mit First oben (y = 0), Unterkante bei −h, Breite 2w
  const g = new T.BoxGeometry(2 * w, 1, l), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { if (p.getY(i) > 0) { p.setX(i, 0); p.setY(i, 0); } else p.setY(i, -h); }
  g.computeVertexNormals(); return g;
};
function texturKaro(farbeA, farbeB, n = 8) {
  const cv = document.createElement("canvas"); cv.width = cv.height = 64; const c = cv.getContext("2d"), s = 64 / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { c.fillStyle = (x + y) % 2 ? farbeA : farbeB; c.fillRect(x * s, y * s, s, s); }
  const t = new T.CanvasTexture(cv); t.magFilter = T.NearestFilter; t.colorSpace = T.SRGBColorSpace; return t;
}
function texturPfeile(farbe) {
  const cv = document.createElement("canvas"); cv.width = 64; cv.height = 128; const c = cv.getContext("2d");
  c.fillStyle = "#1b1430"; c.fillRect(0, 0, 64, 128); c.strokeStyle = farbe; c.lineWidth = 9; c.lineJoin = "round";
  for (let i = 0; i < 3; i++) { const y = 22 + i * 38; c.beginPath(); c.moveTo(10, y + 18); c.lineTo(32, y); c.lineTo(54, y + 18); c.stroke(); }
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
}
function kollEintrag(x, z, b, l, ry, y0, y1, extra) {
  const [wx, wz] = weltPunkt(x, z), ach = lokaleAchsen(ry);
  return kollBox(wx, wz, b / 2, l / 2, ach.a, y0, y1, {parkour: true, dach: 0, ...extra});
}
function aufbauen(def) {
  const o = W.orte[def.ort] || [0, 0];
  L = {...def, ox: o[0], oz: o[1]}; L.Y0 = hoeheBestimmen(def); const Y0 = L.Y0;
  ZUSTAND.kollStart = KOLL.boxen.length; ZUSTAND.grindStart = GRIND.linien.length;
  ZUSTAND.surfs = []; ZUSTAND.waende = []; ZUSTAND.cps = []; ZUSTAND.pads = []; ZUSTAND.lkws = []; ZUSTAND.strassen = []; ZUSTAND.meshes = []; ZUSTAND.ziel = null;
  const [FK, FO, FA] = def.farbe, b = new Bau(); let minY = 0;
  const box = (x, y, z, bb, h, l, farbe, ry = 0) => { const [wx, wz] = weltPunkt(x, z); b.box(bb, h, l, farbe, wx, Y0 + y, wz, L.rot + ry); };
  for (const e of def.teile) {
    const ry = e.ry || 0;
    if (e.t === "platte") {
      const d = e.bruecke ? .8 : 1.4; minY = Math.min(minY, e.y);
      box(e.x, e.y - d / 2 - .06, e.z, e.b, d, e.l, FK, ry); box(e.x, e.y - .03, e.z, e.b - .3, .06, e.l - .3, FO, ry);
      // Karo-Streifen an den Enden (dort wird gesprungen) und Leuchtkanten an den Seiten
      const n = Math.max(2, Math.round(e.b / 2)), w = e.b / n;
      for (const sz of [-1, 1]) for (let i = 0; i < n; i++) if (i % 2 === 0) box(e.x - e.b / 2 + w * (i + .5), e.y + .005, e.z + sz * (e.l / 2 - .9), w, .05, 1.6, FA, ry);
      for (const sx of [-1, 1]) box(e.x + sx * (e.b / 2 - .15), e.y + .02, e.z, .3, .1, e.l - .2, FA, ry);
      // Schwebe-Triebwerke unter der Plattform
      for (const [px, pz] of [[-.32, -.35], [.32, -.35], [-.32, .35], [.32, .35]]) box(e.x + px * e.b, e.y - d - .5, e.z + pz * e.l, 1.4, 1, 1.4, "#3a3a46", ry);
      kollEintrag(e.x, e.z, e.b, e.l, ry, Y0 + e.y - d, Y0 + e.y, {wand: Y0 + e.y});
    } else if (e.t === "rampe") {
      const unten = Math.min(e.y0, e.y1) - 1.2, [wx, wz] = weltPunkt(e.x, e.z);
      b.teil(geoKeil(e.b, e.l, Y0 + e.y0, Y0 + e.y1, Y0 + unten), FA, wx, 0, wz, L.rot + ry);
      box(e.x, (e.y0 + e.y1) / 2 + .02, e.z, .3, .1, e.l, FO, ry);
      kollEintrag(e.x, e.z, e.b, e.l, ry, Y0 + unten, Y0 + Math.max(e.y0, e.y1), {wand: Y0 + Math.max(e.y0, e.y1), rampe: {lo: Y0 + e.y0, hi: Y0 + e.y1, kurve: e.kurve || 1}});
      minY = Math.min(minY, e.y0);
    } else if (e.t === "wand") {
      box(e.x, (e.y0 + e.y1) / 2, e.z, e.b, e.y1 - e.y0, e.l, e.turm ? FK : FA, ry);
      for (let y = e.y0 + 3; y < e.y1 - 1; y += 4.5) box(e.x, y, e.z, e.b + .12, .4, e.l + .12, FO, ry);
      const wi = kollEintrag(e.x, e.z, e.b, e.l, ry, Y0 + e.y0, Y0 + e.y1, {wand: Y0 + e.y1, wandlauf: !e.turm});
      if (!e.turm) ZUSTAND.waende.push(wi);
    } else if (e.t === "surf") {
      const [wx, wz] = weltPunkt(e.x, e.z), ach = lokaleAchsen(ry);
      b.teil(geoPrisma(e.w, e.h, e.l), FK, wx, Y0 + e.y, wz, L.rot + ry);
      b.box(.35, .25, e.l, FO, wx, Y0 + e.y + .05, wz, L.rot + ry, false);
      for (let i = 1; i < 4; i++) { const f = i / 4, hy = Y0 + e.y - e.h * f + .03; for (const sg of [-1, 1]) b.teil(new T.BoxGeometry(.25, .06, e.l), FA, wx + ach.ax * sg * e.w * f, hy, wz + ach.az * sg * e.w * f, L.rot + ry, 0, sg * Math.atan2(e.h, e.w), false); }
      ZUSTAND.surfs.push({cx: wx, cz: wz, ux: ach.bx, uz: ach.bz, sx: ach.ax, sz: ach.az, L: e.l / 2, w: e.w, h: e.h, k: e.h / e.w, top: Y0 + e.y});
      minY = Math.min(minY, e.y - e.h);
    } else if (e.t === "schiene") {
      const pts = e.pts.map(([x, y, z]) => { const [wx, wz] = weltPunkt(x, z); return [wx, wz, Y0 + y]; });
      grindLinie(pts, "schiene"); GRIND.linien[GRIND.linien.length - 1].weit = true;   // Parkour-Schienen fangen etwas großzügiger
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az, ay] = pts[i], [bx, bz, by] = pts[i + 1], dx = bx - ax, dz = bz - az, dy = by - ay, h = Math.hypot(dx, dz), len = Math.hypot(h, dy);
        b.teil(new T.CylinderGeometry(.16, .16, len + .2, 8), "#ffd23f", (ax + bx) / 2, (ay + by) / 2 - .08, (az + bz) / 2, Math.atan2(dx, dz), Math.PI / 2 - Math.atan2(dy, h), 0);
        for (let s = 0; s <= len; s += 7) { const f = s / len; b.box(.2, 1.2, .2, "#5a5a66", ax + dx * f, ay + dy * f - .8, az + dz * f, 0); b.box(.7, .15, .7, FA, ax + dx * f, ay + dy * f - 1.45, az + dz * f, 0); }
        minY = Math.min(minY, Math.min(ay, by) - Y0);
      }
    } else if (e.t === "konvoi") konvoiBauen(e, b, Y0);
    else if (e.t === "cp") ZUSTAND.cps.push(ringBauen(e, false));
    else if (e.t === "ziel") ZUSTAND.ziel = zielBauen(e);
    else if (e.t === "boost" || e.t === "sprung") ZUSTAND.pads.push(padBauen(e));
  }
  const m = b.mesh(.06); m.traverse(x => { x.castShadow = x.receiveShadow = x.isMesh; x.frustumCulled = false; }); vr.szene.add(m); ZUSTAND.meshes.push(m);
  ZUSTAND.minY = Y0 + minY;
  if (typeof FIRST_CACHE !== "undefined") FIRST_CACHE.clear();
}
function abbauen() {
  for (const m of ZUSTAND.meshes) entsorgen(m);
  for (const l of ZUSTAND.lkws) entsorgen(l.mesh);
  for (const c of ZUSTAND.cps) entsorgen(c.mesh);
  for (const p of ZUSTAND.pads) entsorgen(p.mesh);
  for (const s of ZUSTAND.strassen) entsorgen(s.mesh);
  if (ZUSTAND.ziel) entsorgen(ZUSTAND.ziel.mesh);
  if (PK.geistMesh) { entsorgen(PK.geistMesh); PK.geistMesh = null; }
  // Kollision und Grind-Linien des Levels wieder entfernen
  const ks = ZUSTAND.kollStart;
  if (KOLL.boxen.length > ks) { for (const [k, l] of KOLL.gitter) { const f = l.filter(c => c >= 1e6 || c < ks); if (f.length !== l.length) KOLL.gitter.set(k, f); } KOLL.boxen.length = ks; }
  const gs = ZUSTAND.grindStart;
  if (GRIND.linien.length > gs) { for (const [k, l] of GRIND.gitter) { const f = []; for (let i = 0; i < l.length; i += 2) if (l[i] < gs) f.push(l[i], l[i + 1]); GRIND.gitter.set(k, f); } GRIND.linien.length = gs; }
  if (typeof FIRST_CACHE !== "undefined") FIRST_CACHE.clear();
  ZUSTAND.meshes = []; ZUSTAND.lkws = []; ZUSTAND.waende = []; ZUSTAND.cps = []; ZUSTAND.pads = []; ZUSTAND.surfs = []; ZUSTAND.strassen = []; ZUSTAND.ziel = null; L = null;
}
// Bewegliche Kästen (LKWs) im Kollisionsraster verschieben
function zellen(x, z, r, f) { const Z = KOLL.zelle; for (let i = Math.floor((x - r) / Z); i <= Math.floor((x + r) / Z); i++) for (let k = Math.floor((z - r) / Z); k <= Math.floor((z + r) / Z); k++) f(zk(i, k)); }
function boxSetzen(idx, x, z, y0, y1) {
  const b = KOLL.boxen[idx], r = Math.hypot(b.hx, b.hz), alt = new Set(), neu = new Set();
  zellen(b.x, b.z, r, k => alt.add(k)); zellen(x, z, r, k => neu.add(k));
  for (const k of alt) if (!neu.has(k)) { const l = KOLL.gitter.get(k); if (l) { const i = l.indexOf(idx); if (i >= 0) l.splice(i, 1); } }
  for (const k of neu) if (!alt.has(k)) { let l = KOLL.gitter.get(k); if (!l) KOLL.gitter.set(k, l = []); l.push(idx); }
  b.x = x; b.z = z; if (y0 != null) { b.y0 = y0; b.y1 = y1; b.wand = y1; }
}
// ---------- LKW-Konvoi ----------
const LKW_FARBEN = ["#e63946", "#457b9d", "#f4a261", "#2a9d8f", "#ffb703", "#8338ec", "#fb5607", "#3a86ff"];
let lkwVorlagen = null;
function lkwVorlage(farbe) {
  const b = new Bau();
  b.box(3.2, 3.3, 12, farbe, 0, -1.65, 0).box(3.26, .25, 12.06, "#f1faee", 0, -.12, 0).box(3.26, .5, 12.06, "#1b1430", 0, -3.05, 0);
  b.box(3, 2.6, 3.4, "#f1faee", 0, -2.5, -8).box(2.9, 1, .1, "#1b2a3a", 0, -1.9, -9.72).box(2.6, .5, 3.2, farbe, 0, -1.05, -8);
  for (const z of [-8.3, -3.5, 2.5, 4.6]) for (const s of [-1, 1]) b.teil(new T.CylinderGeometry(.6, .6, .5, 10), "#1b1b22", s * 1.45, -3.8, z, 0, 0, Math.PI / 2);
  const m = b.mesh(.05); m.traverse(x => { x.castShadow = x.isMesh; }); return m;
}
function konvoiBauen(e, b, Y0) {
  lkwVorlagen ||= LKW_FARBEN.map(lkwVorlage);
  const laenge = e.z0 - e.z1, ach = lokaleAchsen(0);
  // die Straße darunter: berühren = zurück zum Checkpoint
  const xs = e.spuren.map(s => s.x), xmin = Math.min(...xs) - 3, xmax = Math.max(...xs) + 3, mx = (xmin + xmax) / 2, br = xmax - xmin, yS = e.y - 4.45;
  const bs = new Bau(), [sx, sz] = weltPunkt(mx, (e.z0 + e.z1) / 2);
  bs.box(br, .5, laenge + 30, "#2d2d38", sx, Y0 + yS - .25, sz, L.rot);
  for (const s of e.spuren.slice(0, -1)) { const [lx, lz] = weltPunkt(s.x + 2.5, (e.z0 + e.z1) / 2); bs.box(.25, .06, laenge + 30, "#f1faee", lx, Y0 + yS + .02, lz, L.rot, false); }
  for (const sg of [-1, 1]) { const [lx, lz] = weltPunkt(mx + sg * (br / 2 - .2), (e.z0 + e.z1) / 2); bs.box(.4, .3, laenge + 30, "#ff3b30", lx, Y0 + yS + .1, lz, L.rot, false); }
  const sm = bs.mesh(.05); vr.szene.add(sm); ZUSTAND.strassen.push({mesh: sm, cx: sx, cz: sz, hx: br / 2, hz: (laenge + 30) / 2, ach, y: Y0 + yS});
  let n = 0;
  for (const s of e.spuren) {
    const abst = s.abstand || e.abstand, anzahl = Math.floor(laenge / abst);
    for (let i = 0; i < anzahl; i++) {
      const mesh = lkwVorlagen[(n * 3 + i) % LKW_FARBEN.length].clone(); vr.szene.add(mesh);
      const anhaenger = kollEintrag(s.x, e.z0, 3.2, 12, 0, Y0 + e.y - 3.3, Y0 + e.y, {wand: Y0 + e.y, lkw: true});
      const kabine = kollEintrag(s.x, e.z0, 3, 3.4, 0, Y0 + e.y - 3.8, Y0 + e.y - .8, {wand: Y0 + e.y - .8, lkw: true});
      ZUSTAND.lkws.push({mesh, anhaenger, kabine, x: s.x, s0: (i * abst + (s.ab || 0)) % laenge, v: s.v, z0: e.z0, laenge, y: Y0 + e.y, wx: 0, wz: 0, vx: 0, vz: 0});
    }
    n++;
  }
}
function lkwsUpdate(t) {
  for (const k of ZUSTAND.lkws) {
    const s = (k.s0 + k.v * t) % k.laenge, z = k.z0 - s, [wx, wz] = weltPunkt(k.x, z), [cx, cz] = weltPunkt(k.x, z - 8);
    k.vx = (wx - k.wx) ; k.vz = (wz - k.wz); const sprung = Math.hypot(k.vx, k.vz) > 5;   // zurück an den Anfang gesprungen?
    k.dx = sprung ? 0 : k.vx; k.dz = sprung ? 0 : k.vz; k.wx = wx; k.wz = wz;
    boxSetzen(k.anhaenger, wx, wz); boxSetzen(k.kabine, cx, cz);
    k.mesh.position.set(wx, k.y, wz); k.mesh.rotation.y = L.rot;
    const sk = Math.min(1, s / 12, (k.laenge - s) / 12); k.mesh.scale.setScalar(Math.max(.01, sk));   // am Anfang/Ende ein- und ausblenden
  }
}
// ---------- Checkpoints, Ziel, Felder ----------
function ringBauen(e, istZiel) {
  const [wx, wz] = weltPunkt(e.x, e.z), g = new T.Group();
  const ring = new T.Mesh(new T.TorusGeometry(4.2, .38, 10, 32), new T.MeshBasicMaterial({color: "#4cc9f0"}));
  const innen = new T.Mesh(new T.TorusGeometry(3.7, .08, 6, 32), new T.MeshBasicMaterial({color: "#ffffff", transparent: true, opacity: .7}));
  g.add(ring, innen); g.position.set(wx, L.Y0 + e.y + 3.2, wz); g.rotation.y = L.rot; vr.szene.add(g);
  return {mesh: g, ring, x: wx, z: wz, y: L.Y0 + e.y, th: L.rot, an: false};
}
function zielBauen(e) {
  const [wx, wz] = weltPunkt(e.x, e.z), g = new T.Group(), karo = new T.MeshBasicMaterial({map: texturKaro("#111", "#fff")});
  for (const s of [-1, 1]) { const p = new T.Mesh(new T.BoxGeometry(.8, 8, .8), karo); p.position.set(s * 7, 4, 0); g.add(p); }
  const balken = new T.Mesh(new T.BoxGeometry(15, 1.6, .5), karo); balken.position.y = 8.4; g.add(balken);
  const ring = new T.Mesh(new T.TorusGeometry(3.4, .45, 10, 32), new T.MeshBasicMaterial({color: "#ffd23f"})); ring.position.y = 3.8; g.add(ring);
  g.position.set(wx, L.Y0 + e.y, wz); g.rotation.y = L.rot; vr.szene.add(g);
  return {mesh: g, ring, x: wx, z: wz, y: L.Y0 + e.y};
}
function padBauen(e) {
  const [wx, wz] = weltPunkt(e.x, e.z), sprung = e.t === "sprung";
  const m = sprung ? new T.Mesh(new T.CylinderGeometry(2.6, 2.6, .25, 24), new T.MeshBasicMaterial({map: texturKaro("#06d6a0", "#118ab2", 6)}))
    : new T.Mesh(new T.BoxGeometry(5, .12, 8), new T.MeshBasicMaterial({map: texturPfeile("#ff9e00")}));
  m.position.set(wx, L.Y0 + e.y + .08, wz); m.rotation.y = L.rot; vr.szene.add(m);
  return {mesh: m, art: e.t, x: wx, z: wz, y: L.Y0 + e.y, kraft: e.kraft, th: L.rot, cd: 0, ach: lokaleAchsen(0)};
}

// ---------- Surf-Physik (keine Reibung auf der Schräge) ----------
function surfSuchen(a) {
  for (const r of ZUSTAND.surfs) {
    const dx = a.x - r.cx, dz = a.z - r.cz, u = dx * r.ux + dz * r.uz, s = dx * r.sx + dz * r.sz;
    if (Math.abs(u) > r.L || Math.abs(s) > r.w) continue;
    const ys = r.top - r.k * Math.abs(s);
    if (a.y <= ys + .2 && a.y > ys - 2.5) return {r, u, s, ys};
  }
  return null;
}
function surfSchritt(a, ein, dt, f) {
  const r = f.r, sg = f.s >= 0 ? 1 : -1;
  let nx = sg * r.sx * r.k, ny = 1, nz = sg * r.sz * r.k; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
  let vx = a.vx, vy = a.vy, vz = a.vz;
  vy -= P.G * .62 * dt;
  // Lenken dreht die Bewegung in der Rampenebene (wie Strafen beim Surfen): zum First hin lenken = nach oben
  const w = (ein.lenk || 0) * 1.6 * dt, c = Math.cos(w), s = Math.sin(w), dot = vx * nx + vy * ny + vz * nz;
  const kx = ny * vz - nz * vy, ky = nz * vx - nx * vz, kz = nx * vy - ny * vx;
  vx = vx * c + kx * s + nx * dot * (1 - c); vy = vy * c + ky * s + ny * dot * (1 - c); vz = vz * c + kz * s + nz * dot * (1 - c);
  const sp = Math.hypot(vx, vy, vz) || 1;
  if (ein.gas && sp < 48) { const f2 = 1 + 7 * dt / sp; vx *= f2; vy *= f2; vz *= f2; }
  if (ein.bremse) { const f2 = Math.max(0, 1 - 9 * dt / sp); vx *= f2; vy *= f2; vz *= f2; }
  let vn = vx * nx + vy * ny + vz * nz; if (vn < 0) { vx -= vn * nx; vy -= vn * ny; vz -= vn * nz; }
  // Hilfe: die Bewegung quer zur Rampe klingt etwas ab (sonst ist das Surfen sehr zappelig)
  const vs = vx * r.sx + vz * r.sz, ds = vs * (1 - Math.exp(-1.1 * dt)); vx -= r.sx * ds; vz -= r.sz * ds;
  a.x += vx * dt; a.y += vy * dt; a.z += vz * dt;
  const g = surfSuchen({x: a.x, z: a.z, y: a.y - .5});   // noch über der Rampe?
  if (g && g.r === r) { if (a.y < g.ys || (Math.abs(g.s) < 1.6 && a.y < g.ys + 1.4 && vy > 0)) { a.y = g.ys; vn = vx * nx + vy * ny + vz * nz; if (vn < 0) { vx -= vn * nx; vy -= vn * ny; vz -= vn * nz; } } }
  a.vx = vx; a.vy = vy; a.vz = vz;
  if (Math.hypot(vx, vz) > 1) a.th = Math.atan2(-vx, -vz);
  const rx = Math.cos(a.th), rz = -Math.sin(a.th);
  a.surfRoll = Math.atan2(nx * rx + nz * rz, ny); a.surfPitch = Math.atan2(vy, Math.hypot(vx, vz));
  a.om = 0; a.lp = a.pv = 0; a.luft = 0; a.boden = false; a.saltoWeg = a.spinWeg = 0; a.sprungZahl = 1; a.dives = 0;
  if (!g || g.r !== r || a.y > g.ys + (Math.abs(g.s) < 1.6 ? 1.4 : .6)) { a.surf = null; a.surfSperre = .15; }   // am First nicht so leicht abheben   // über die Kante oder hinten raus: weiterfliegen
}
PK.surfSprung = () => {
  const a = vr.auto, f = a.surf ? surfSuchen(a) : null; if (!f) { a.surf = null; return; }
  const sg = f.s >= 0 ? 1 : -1; let nx = sg * f.r.sx * f.r.k, ny = 1, nz = sg * f.r.sz * f.r.k; const nl = Math.hypot(nx, ny, nz);
  a.vx += nx / nl * 10; a.vy = Math.max(a.vy, 0) + ny / nl * 10; a.vz += nz / nl * 10; a.y += .3; a.surf = null; a.surfSperre = .3; a.sprungZahl = 1; tonEffekt("sprung", 1); effekt("sprung");
};
// Wallrun-Hilfe: in der Luft nah an einer Lauf-Wand + Lenken = an die Wand „kleben“ (sonst müsste man sie exakt treffen)
function wallrunFangen(a, ein) {
  if (a.boden || a.wallrun || a.wand || a.grind || !ein.lenk || a.wandSperre > 0 || Math.hypot(a.vx, a.vz) < 10) return false;
  for (const idx of ZUSTAND.waende) {
    const b = KOLL.boxen[idx]; if (a.y > b.y1 - 1.2 || a.y < b.y0) continue;
    const dx = a.x - b.x, dz = a.z - b.z, lx = dx * b.ax + dz * b.az, lz = dx * b.bx + dz * b.bz;
    const qx = kl(lx, -b.hx, b.hx), qz = kl(lz, -b.hz, b.hz), wx = b.x + b.ax * qx + b.bx * qz, wz = b.z + b.az * qx + b.bz * qz, d = Math.hypot(a.x - wx, a.z - wz);
    if (d > 2.8 || d < .05 || Math.abs(lz) > b.hz - 1) continue;
    const nx = (a.x - wx) / d, nz = (a.z - wz) / d; let tx = -nz, tz = nx; if (a.vx * tx + a.vz * tz < 0) { tx = -tx; tz = -tz; }
    const v = Math.max(Math.abs(a.vx * tx + a.vz * tz), 17);
    a.x = wx + nx * 1.05; a.z = wz + nz * 1.05; a.th = Math.atan2(-tx, -tz);
    const rx = Math.cos(a.th), rz = -Math.sin(a.th), seite = nx * rx + nz * rz < 0 ? -1 : 1;
    a.wallrun = {nx, nz, tx, tz, v, t: 0, seite}; a.vy = Math.max(a.vy, 4); a.boden = false; ereignis("wallrun"); return true;
  }
  return false;
}
// Wird für jeden Physik-Teilschritt aufgerufen; true = dieser Schritt ist erledigt (Countdown, Surfen)
PK.schritt = (a, ein, dt) => {
  if (!PK.aktiv) return false;
  if (PK.countdown > 0 || PK.fertig) { a.vx = a.vz = a.vy = 0; a.om = 0; return true; }
  a.surfSperre = Math.max(0, (a.surfSperre || 0) - dt);
  if (a.grind || a.wallrun || a.wand) { a.surf = null; return false; }
  if (ZUSTAND.waende.length && wallrunFangen(a, ein)) return false;
  const f = surfSuchen(a);
  if (!a.surf) { if (!f || a.surfSperre > 0 || (!a.boden && a.vy > 2)) return false; a.surf = {r: f.r}; tonEffekt("landung"); if (!PK.surfGezeigt) { PK.surfGezeigt = true; tippZeigen("SURFEN!", 1); } }
  if (!f || f.r !== a.surf.r) { a.surf = null; return false; }
  surfSchritt(a, ein, dt, f);
  return true;
};

// ---------- Ablauf ----------
let hud = null;
function hudBauen() {
  if (hud) return;
  hud = document.createElement("div"); hud.className = "pk-hud"; hud.innerHTML = `<div class="pk-kopf"><b id="pkName"></b><span id="pkCp"></span></div><div class="pk-zeit" id="pkZeit">0:00.00</div><div class="pk-ziele" id="pkZiele"></div>
    <div class="pk-count" id="pkCount"></div><div class="pk-blitz" id="pkBlitz"></div><div class="pk-tipp" id="pkTipp"></div>`;
  document.body.appendChild(hud);
}
const $p = id => document.getElementById(id);
function blitz(text) { const b = $p("pkBlitz"); if (!b) return; b.textContent = text || ""; b.classList.remove("an"); void b.offsetWidth; b.classList.add("an"); }
PK.starten = id => {
  PK.beenden(true);
  const def = LEVEL_NACH[id] || LEVEL_NACH.abflug; aufbauen(def); hudBauen();
  PK.aktiv = true; PK.id = def.id; PK.fertig = false; PK.zeit = 0; PK.countdown = 3.4; PK.respawns = 0; PK.cpN = 0; PK.letzterCount = null; PK.aufLkw = null; PK.surfGezeigt = false;
  PK.aufnahme = []; PK.aufT = 0; PK.lkwT = 0;
  const a = vr.auto, [sx, sz] = weltPunkt(0, 0);
  PK.cp = {x: sx, z: sz, y: L.Y0, th: L.rot};
  Object.assign(a, autoNeu(sx, sz, L.rot)); a.y = L.Y0 + .05; a.boden = true; a.sicher = {x: sx, z: sz, th: L.rot};
  vr.kamPos = null; vr.kamTh = null;
  document.body.classList.add("parkour");
  $p("pkName").textContent = `${def.nr}. ${def.name}`;
  const best = daten.level[def.id]?.best;
  $p("pkZiele").innerHTML = `<span>🥇 ${zeitText(def.zeiten[0])}</span><span>🥈 ${zeitText(def.zeiten[1])}</span><span>🥉 ${zeitText(def.zeiten[2])}</span>${best != null ? `<span class="pk-best">Bestzeit ${zeitText(best)}</span>` : ""}`;
  const t = $p("pkTipp"); t.innerHTML = esc(def.tipp); t.classList.add("an"); clearTimeout(PK.tippT); PK.tippT = setTimeout(() => t.classList.remove("an"), 9000);
  geistLaden();
  hudUpdate();
};
PK.beenden = (still) => {
  if (!PK.aktiv && !L) return;
  abbauen(); PK.aktiv = false; PK.fertig = false; document.body.classList.remove("parkour");
  if (vr.auto) vr.auto.surf = null;
  if (hud) { hud.remove(); hud = null; }
};
PK.neustart = () => { if (PK.id) PK.starten(PK.id); };
PK.zumCheckpoint = (grund) => {
  if (!PK.aktiv || PK.fertig) return;
  const c = PK.cp, a = vr.auto;
  Object.assign(a, autoNeu(c.x, c.z, c.th)); a.y = c.y + .05; a.boden = true; a.sicher = {x: c.x, z: c.z, th: c.th}; a.surf = null; a.surfSperre = .3;
  vr.kamPos = null; vr.kamTh = null; vr.platsch = 0; PK.respawns++; PK.aufLkw = null;
  blitz(grund || "↺ CHECKPOINT"); tonEffekt("klong");
};
function cpPruefen(a) {
  for (const c of ZUSTAND.cps) {
    if (c.an) continue;
    if (Math.hypot(a.x - c.x, a.z - c.z) < 5.5 && Math.abs(a.y - c.y) < 6) {
      c.an = true; c.ring.material.color.set("#57cc99"); PK.cp = {x: c.x, z: c.z, y: c.y, th: c.th}; PK.cpN++;
      tonEffekt("kasse"); blitz(`CHECKPOINT ${PK.cpN}/${ZUSTAND.cps.length} · ${zeitText(PK.zeit)}`); staubPuff(c.x, c.y + 3, c.z, 10, "#4cc9f0", 1.2, 5, .5);
    }
  }
}
function padsPruefen(a, dt) {
  for (const p of ZUSTAND.pads) {
    p.cd = Math.max(0, p.cd - dt); if (p.art === "sprung") p.mesh.scale.y = 1 + Math.sin(vr.uhr * 8) * .6;
    if (p.cd > 0 || !a.boden || Math.abs(a.y - p.y) > 1) continue;
    const dx = a.x - p.x, dz = a.z - p.z, lx = dx * p.ach.ax + dz * p.ach.az, lz = dx * p.ach.bx + dz * p.ach.bz;
    if (p.art === "sprung" ? Math.hypot(dx, dz) < 3 : Math.abs(lx) < 2.8 && Math.abs(lz) < 4.4) {
      p.cd = .6;
      if (p.art === "sprung") { a.boden = false; a.y += .2; a.vy = p.kraft; a.luft = 0; a.lp = a.pv = a.saltoWeg = a.spinWeg = 0; a.sprungZahl = 1; a.gasSperre = !!vr.ein?.gas; a.bremsSperre = !!vr.ein?.bremse; tonEffekt("sprung", 3); effekt("sprung"); staubPuff(p.x, p.y + .5, p.z, 12, "#06d6a0", 1, 5, .5); }
      else { const fx = -Math.sin(p.th), fz = -Math.cos(p.th), v = Math.max(52, a.vx * fx + a.vz * fz); a.vx = fx * v; a.vz = fz * v; a.th = p.th; a.boost = 1.3; tonEffekt("boost"); staubPuff(a.x, a.y + .4, a.z, 6, "#ff9e00", .8, 3, 1); }
    }
  }
}
function lkwTragen(a) {
  // Volvo auf einem LKW-Dach fährt mit; beim Absprung nimmt er den Schwung des LKWs mit
  let auf = null;
  if (a.boden) for (const k of ZUSTAND.lkws) {
    const b = KOLL.boxen[k.anhaenger]; if (Math.abs(a.y - b.y1) > .4) continue;
    const dx = a.x - b.x, dz = a.z - b.z; if (Math.abs(dx * b.ax + dz * b.az) <= b.hx + .3 && Math.abs(dx * b.bx + dz * b.bz) <= b.hz + .3) { auf = k; break; }
  }
  if (auf) { a.x += auf.dx; a.z += auf.dz; }
  else if (PK.aufLkw && !a.boden) { const k = PK.aufLkw, dt = Math.max(1e-3, PK.letztDt || 1 / 60); a.vx += k.dx / dt; a.vz += k.dz / dt; }
  PK.aufLkw = auf;
}
function strasseBeruehrt(a) {
  for (const s of ZUSTAND.strassen) {
    const dx = a.x - s.cx, dz = a.z - s.cz, lx = dx * s.ach.ax + dz * s.ach.az, lz = dx * s.ach.bx + dz * s.ach.bz;
    if (Math.abs(lx) < s.hx && Math.abs(lz) < s.hz && a.y < s.y + 1.2 && a.y > s.y - 4) return true;
  }
  return false;
}
PK.update = echt => {
  if (!PK.aktiv) return;
  const a = vr.auto, dt = echt;
  if (PK.countdown > 0) {
    PK.countdown -= dt; const n = Math.ceil(PK.countdown - .4), c = $p("pkCount");
    const text = PK.countdown > .4 ? String(Math.min(3, n)) : "LOS!";
    if (text !== PK.letzterCount) { PK.letzterCount = text; c.textContent = text; c.classList.remove("an"); void c.offsetWidth; c.classList.add("an"); tonEffekt(text === "LOS!" ? "boost" : "klong"); }
    lkwsUpdate(PK.lkwT = (PK.lkwT || 0) + dt);
    return;
  }
  if (PK.fertig) return;
  PK.zeit += dt; PK.letztDt = dt;
  lkwsUpdate(PK.lkwT = (PK.lkwT || 0) + dt);
  lkwTragen(a); padsPruefen(a, dt); cpPruefen(a);
  for (const c of ZUSTAND.cps) { c.ring.rotation.z += dt * (c.an ? 2 : .6); }
  const z = ZUSTAND.ziel; if (z) { z.ring.rotation.y += dt * 2.5; if (Math.hypot(a.x - z.x, a.z - z.z) < 7.5 && a.y > z.y - 2 && a.y < z.y + 8) zielErreicht(); }
  if (a.y < ZUSTAND.minY - 24 || (a.boden && a.y < ZUSTAND.minY - 8)) PK.zumCheckpoint("↺ ABGESTÜRZT");
  else if (strasseBeruehrt(a)) PK.zumCheckpoint("↺ NICHT DIE STRASSE!");
  // Aufnahme für den Geist
  PK.aufT += dt; if (PK.aufT >= .05 && PK.aufnahme.length < 12000) { PK.aufT = 0; const m = vr.auto3d; PK.aufnahme.push(+a.x.toFixed(2), +a.y.toFixed(2), +a.z.toFixed(2), +a.th.toFixed(3), +(m?.pitch || 0).toFixed(2), +(m?.roll || 0).toFixed(2)); }
  geistUpdate();
  hudUpdate();
};
function hudUpdate() {
  if (!hud || !L) return;
  const t = $p("pkZeit"); t.textContent = zeitText(PK.zeit); const med = medaille(L, PK.zeit); t.dataset.med = med;
  $p("pkCp").textContent = `🏁 ${PK.cpN}/${ZUSTAND.cps.length}${PK.respawns ? ` · ↺ ${PK.respawns}` : ""}`;
}
function zielErreicht() {
  PK.fertig = true; const def = LEVEL_NACH[PK.id], zeit = PK.zeit, med = medaille(def, zeit), alt = daten.level[def.id] || null;
  const neuBest = !alt || alt.best == null || zeit < alt.best, altMed = alt ? (alt.medaille ?? 0) : -1;
  daten.level[def.id] = {best: neuBest ? +zeit.toFixed(3) : alt.best, medaille: Math.max(med, altMed), respawns: PK.respawns};
  let lohn = 0; if (med > altMed) lohn = STAUB[med] - (altMed >= 0 ? STAUB[altMed] : 0);
  if (lohn > 0) { const g = lsGet("vrGutschrift", null); lsSet("vrGutschrift", {id: Date.now(), tag: heuteTag(), staub: lohn + (g?.staub || 0)}); }
  speichern();
  if (neuBest && PK.aufnahme.length) try { lsSet("pkGeist_" + def.id, {t: .05, d: PK.aufnahme}); } catch {}
  if (LEVEL.every(l => daten.level[l.id])) lsSet("pkAlle", true);
  if (LEVEL.every(l => (daten.level[l.id]?.medaille || 0) >= 3)) lsSet("pkGold", true);
  tonEffekt("kasse"); setTimeout(() => tonEffekt("kasse"), 160); effekt("sprung"); blitz("ZIEL!");
  if (ZUSTAND.ziel) staubPuff(ZUSTAND.ziel.x, ZUSTAND.ziel.y + 4, ZUSTAND.ziel.z, 20, "#ffd23f", 1.6, 8, .6);
  setTimeout(() => { if (PK.fertig && PK.aktiv) ergebnisZeigen({def, zeit, med, neuBest, lohn, alt}); }, 1100);
}
// ---------- Geist (Bestzeit-Fahrt) ----------
function geistLaden() {
  PK.geist = lsGet("pkGeist_" + PK.id, null);
  if (!PK.geist?.d?.length) { PK.geist = null; return; }
  const m = volvoBauen().g;
  m.traverse(o => { if (!o.material) return; const l = Array.isArray(o.material) ? o.material : [o.material];
    o.material = l.map(mm => { if (mm.type === "ShaderMaterial") { o.visible = false; return mm; } const k = mm.clone(); k.transparent = true; k.opacity = .32; k.depthWrite = false; k.color?.lerp?.(new T.Color("#9fe0ff"), .5); return k; });
    if (o.material.length === 1) o.material = o.material[0]; o.castShadow = false; });
  vr.szene.add(m); PK.geistMesh = m;
}
function geistUpdate() {
  const g = PK.geist, m = PK.geistMesh; if (!g || !m) return;
  const n = g.d.length / 6, f = PK.zeit / g.t, i = Math.min(n - 2, Math.floor(f)), t = Math.min(1, f - i);
  if (f >= n - 1) { m.visible = false; return; }
  m.visible = true; const d = g.d, o = i * 6, q = o + 6, wd = (x, y) => { let w = y - x; w -= Math.round(w / (2 * Math.PI)) * 2 * Math.PI; return x + w * t; };
  m.rotation.order = "YXZ"; m.rotation.set(lerp(d[o + 4], d[q + 4], t), wd(d[o + 3], d[q + 3]), -lerp(d[o + 5], d[q + 5], t));
  m.position.set(lerp(d[o], d[q], t), lerp(d[o + 1], d[q + 1], t), lerp(d[o + 2], d[q + 2], t));
}
// ---------- Menüs ----------
function menueBox() { const box = $("#vrMenue"); box.hidden = false; document.body.classList.add("im-menue"); return box; }
PK.levelMenue = () => {
  PK.beenden(); vr.zustand = "menue"; vr.menueArt = "pklevel"; const box = menueBox();
  const sterne = n => "★".repeat(n) + "☆".repeat(5 - n);
  box.innerHTML = `<div class="vr-karte-box pk-auswahl"><h2>PARKOUR<span>LEVEL</span></h2><p>Hoch über Tübingen: Plattformen, Schanzen, Schienen, Surf-Rampen und LKW-Konvois. Erreich das Ziel so schnell wie möglich – Stürze bringen dich zum letzten Checkpoint.</p>
    <div class="pk-karten">${LEVEL.map((l, i) => { const d = daten.level[l.id], frei = levelFrei(i);
      return `<button type="button" class="pk-karte${frei ? "" : " zu"}" ${frei ? `data-pk="${l.id}"` : "disabled"} style="--pkf:${l.farbe[2]};--pkk:${l.farbe[0]}">
        <span class="pk-nr">${i + 1}</span><b>${esc(l.name)}</b><small>über ${esc(l.ort)}</small><i class="pk-sterne">${sterne(l.schwer)}</i>
        <span class="pk-med">${frei ? (d ? `${MED[d.medaille] || "✔"} ${zeitText(d.best)}` : "noch nicht geschafft") : "🔒 vorheriges Level schaffen"}</span></button>`; }).join("")}</div>
    <ul class="vr-steuerung"><li><kbd>R</kbd> / ${taste("BACK")} zum Checkpoint</li><li><kbd>⌫</kbd> / ${taste("Y")} Level neu starten</li><li>Medaillen und Bestzeiten bringen Sternenstaub</li><li>Deine Bestzeit fährt als Geist mit</li></ul>
    <div class="vr-knoepfe"><button type="button" class="vr-grau" data-pk-zurueck>Zurück</button></div></div>`;
  box.querySelectorAll("[data-pk]").forEach(b => b.addEventListener("click", () => { vr.pkLevel = b.dataset.pk; spielStarten(); }));
  box.querySelector("[data-pk-zurueck]").addEventListener("click", () => { vr.pkLevel = null; menueZeigen("start"); });
  const erst = box.querySelector(".pk-karte:not(.zu)"); if (PAD.aktiv && erst) { erst.focus({preventScroll: true}); erst.classList.add("pad-fokus"); }
};
function ergebnisZeigen(r) {
  vr.zustand = "ende"; vr.menueArt = "pkende"; const box = menueBox(), idx = LEVEL.findIndex(l => l.id === r.def.id), naechstes = LEVEL[idx + 1];
  const zahlen = r.def.zeiten.map((z, i) => `<span class="${r.zeit <= z ? "ok" : ""}">${MED[3 - i]} ${zeitText(z)}</span>`).join("");
  box.innerHTML = `<div class="vr-karte-box pk-ergebnis"><h2>ZIEL<span>ERREICHT</span></h2>
    <div class="vr-ergebnis"><b>${zeitText(r.zeit)}</b><small>${r.med ? `${MED[r.med]} ${["", "Bronze", "Silber", "Gold"][r.med]}-Medaille` : "Geschafft – für eine Medaille musst du schneller sein"}${r.neuBest && r.alt ? " · 🏆 neue Bestzeit!" : ""}</small></div>
    <div class="pk-zeiten">${zahlen}</div>
    <div class="vr-werte"><span><b>${PK.respawns}</b>Stürze</span><span><b>${PK.cpN}/${ZUSTAND.cps.length}</b>Checkpoints</span><span><b>${zeitText(daten.level[r.def.id].best)}</b>Bestzeit</span></div>
    ${r.lohn ? `<p class="vr-lohn">+${r.lohn} ✨ Sternenstaub</p><p class="vr-klein">Wird gutgeschrieben, sobald du zur Seite zurückgehst.</p>` : ""}
    <div class="vr-knoepfe"><button type="button" class="vr-los" data-pk-nochmal>Nochmal</button>${naechstes ? `<button type="button" class="vr-los" data-pk-weiter>Nächstes Level ▶</button>` : ""}<button type="button" class="vr-grau" data-pk-auswahl>Level-Auswahl</button><button type="button" class="vr-grau" data-vr="menue">Menü</button></div></div>`;
  box.querySelector("[data-pk-nochmal]").addEventListener("click", () => { vr.pkLevel = r.def.id; spielStarten(); });
  box.querySelector("[data-pk-weiter]")?.addEventListener("click", () => { vr.pkLevel = naechstes.id; spielStarten(); });
  box.querySelector("[data-pk-auswahl]").addEventListener("click", () => PK.levelMenue());
}
PK._intern = {LEVEL, daten, ZUSTAND, surfSuchen, lkwsUpdate, zielErreicht, get L() { return L; }, weltPunkt};
})();
