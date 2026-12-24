// ===== Volvo-Taxi: Tübingen =====
// Ein Fahrspiel im Stil von Crazy Taxi: Fahrgäste einsammeln, durch ein stilisiertes Tübingen rasen, Trinkgeld für Drifts,
// Sprünge und knappe Manöver kassieren. 3D mit Three.js (lädt erst beim Start), Fahrphysik selbst geschrieben (arcadig,
// absichtlich nicht realistisch). Koordinaten in Metern: x = Osten, z = Süden (Norden ist -z), y = Höhe.
(() => {
const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js";
let T = null;   // three.js-Modul

// ---------- Hilfen ----------
const kl = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = kl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const gauss = (x, z, cx, cz, amp, r) => amp * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
const zufall = (() => { let s = 20261224; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();   // fest geseedet: Stadt sieht immer gleich aus
const wahl = l => l[Math.floor(zufall() * l.length)];
const winkelDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// ---------- Die Stadt ----------
const KARTE = {x0: -470, x1: 470, z0: -290, z1: 330};
const WASSER_Y = -2.4, DECK_Y = 5.2;
const BRUECKEN = [
  {name: "Eberhardsbrücke", x0: 80, x1: 100, z0: 26, z1: 128, rampe: 20},
  {name: "Alleenbrücke", x0: -331, x1: -313, z0: 26, z1: 128, rampe: 20}
];
// Rampe von der Eberhardsbrücke hinunter auf die Neckarinsel (wie die Treppe in echt – nur fürs Auto)
const INSEL_RAMPE = {x0: 44, x1: 80, z0: 80, z1: 96};
// Sprungschanzen: Mitte, Richtung (Winkel, 0 = nach Osten), Länge, Breite, Höhe
const SCHANZEN = [
  {x: -205, z: 90, a: 0, l: 16, b: 6, h: 2.6},
  {x: -10, z: 185, a: 0, l: 18, b: 8, h: 2.8},
  {x: 150, z: 275, a: Math.PI, l: 16, b: 7, h: 2.4},
  {x: 240, z: 14, a: 0, l: 16, b: 7, h: 2.5},
  {x: 300, z: -136, a: Math.PI, l: 18, b: 8, h: 3},
  {x: -322, z: 170, a: -Math.PI / 2 + .25, l: 16, b: 8, h: 2.4},
  {x: 90, z: 228, a: Math.PI / 2 - .18, l: 18, b: 10, h: 2.8}
].map(s => ({...s, ux: Math.cos(s.a), uz: Math.sin(s.a)}));
// Straßen: Breite, Belag (a = Asphalt, p = Pflaster, k = Kies), Hauptstraße (Mittelstreifen), Punkte [x, z]
const STRASSEN = [
  {n: "Neckarhalde", b: 9, belag: "p", p: [[-320, -12], [-250, -8], [-180, -6], [-110, -4], [-40, -5], [30, -2], [90, 6]]},
  {n: "Mühlstraße", b: 11, belag: "a", haupt: true, p: [[90, 6], [92, -30], [105, -70], [130, -100], [160, -118]]},
  {n: "Wilhelmstraße", b: 11, belag: "a", haupt: true, p: [[160, -118], [220, -128], [290, -135], [360, -150], [430, -172]]},
  {n: "Holzmarkt & Burgsteige", b: 8, belag: "p", p: [[92, -30], [40, -48], [-20, -68], [-75, -80], [-140, -90], [-200, -112], [-250, -135], [-295, -150], [-316, -163], [-342, -172]]},
  {n: "Collegiumsgasse", b: 7, belag: "p", p: [[-75, -80], [-60, -130], [0, -152], [80, -150], [130, -100]]},
  {n: "Haaggasse", b: 7, belag: "p", p: [[-140, -90], [-150, -45], [-180, -6]]},
  {n: "Eberhardsbrücke & Karlstraße", b: 14, belag: "a", haupt: true, p: [[90, 6], [90, 60], [90, 140], [90, 190], [76, 250], [60, 272]]},
  {n: "Gartenstraße", b: 9, belag: "a", p: [[90, 6], [160, 12], [240, 14], [330, 8], [430, -4]]},
  {n: "Österbergstraße", b: 8, belag: "a", p: [[330, 8], [362, -60], [360, -150]]},
  {n: "Alleenbrücke", b: 12, belag: "a", haupt: true, p: [[-320, -12], [-322, 60], [-322, 140], [-300, 175]]},
  {n: "Friedrichstraße", b: 12, belag: "a", haupt: true, p: [[-300, 175], [-200, 178], [-100, 182], [0, 185], [90, 190], [180, 186], [280, 180], [430, 175]]},
  {n: "Uhlandstraße", b: 9, belag: "a", p: [[-200, 178], [-210, 240], [-120, 275], [0, 282], [60, 272], [150, 275], [280, 265], [280, 180]]},
  {n: "Platanenallee", b: 7, belag: "k", p: [[-285, 90], [-150, 90], [-40, 90], [44, 88], [80, 88]]},
  {n: "Schulberg", b: 7, belag: "p", p: [[-250, -135], [-262, -60], [-250, -8]]},
  {n: "Westbahnhofstraße", b: 9, belag: "a", p: [[-300, 175], [-380, 200], [-440, 210]]},
  {n: "Neckarhalde West", b: 8, belag: "a", p: [[-320, -12], [-400, -20], [-450, -40]]}
];
// Ziele (Wahrzeichen): Name, Absetzpunkt an der Straße, Ort fürs Gebäude
const ZIELE = [
  {n: "Hölderlinturm", x: -118, z: -2},
  {n: "Stiftskirche", x: -40, z: -76},
  {n: "Marktplatz & Rathaus", x: -140, z: -91},
  {n: "Schloss Hohentübingen", x: -352, z: -172},
  {n: "Neue Aula", x: 250, z: -133},
  {n: "Mensa Wilhelmstraße", x: 320, z: -140},
  {n: "Hauptbahnhof", x: 60, z: 274},
  {n: "Neckarinsel", x: -120, z: 90},
  {n: "Europaplatz", x: 92, z: 192},
  {n: "Anlagensee", x: -120, z: 276},
  {n: "Österberg", x: 362, z: -62},
  {n: "Bursagasse", x: -60, z: -132},
  {n: "Alleenbrücke", x: -322, z: 150},
  {n: "Uhlandstraße", x: 200, z: 272}
];

// ---------- Höhe des Bodens (für Physik UND Gelände-Mesh) ----------
function landHoehe(x, z) {
  let h = 11 * sstep(16, -135, z);                 // die Altstadt liegt am Hang nördlich vom Neckar
  h += gauss(x, z, -345, -170, 23, 95);            // Schlossberg
  h += gauss(x, z, 300, -190, 18, 110);            // Österberg
  h += gauss(x, z, -40, 250, 2, 120) - gauss(x, z, -125, 228, 5.6, 24);   // Südstadt leicht wellig, Anlagensee als Mulde
  // Neckar (z 30–72), Neckarinsel, Flutgraben (z 108–120)
  const fluss = (a, b, w) => Math.min(sstep(a - w, a, z), 1 - sstep(b, b + w, z));
  let f = .8;
  f = lerp(f, -4.6, fluss(31, 71, 5));
  f = lerp(f, -4.2, fluss(109, 119, 4));
  const wf = Math.min(sstep(17, 27, z), 1 - sstep(126, 136, z));
  return lerp(h, f, wf);
}
function schanzeHoehe(x, z) {
  let h = 0;
  for (const s of SCHANZEN) {
    const dx = x - s.x, dz = z - s.z, u = dx * s.ux + dz * s.uz + s.l / 2, v = -dx * s.uz + dz * s.ux;
    if (u >= 0 && u <= s.l && Math.abs(v) <= s.b / 2) h = Math.max(h, s.h * (u / s.l) ** 1.25);
  }
  return h;
}
function brueckeHoehe(x, z, boden) {
  for (const b of BRUECKEN) {
    if (x < b.x0 || x > b.x1) continue;
    if (z >= b.z0 && z <= b.z1) return DECK_Y;
    if (z > b.z0 - b.rampe && z < b.z0) return Math.max(boden, lerp(landHoehe(x, b.z0 - b.rampe), DECK_Y, sstep(b.z0 - b.rampe, b.z0, z)));
    if (z > b.z1 && z < b.z1 + b.rampe) return Math.max(boden, lerp(DECK_Y, landHoehe(x, b.z1 + b.rampe), sstep(b.z1, b.z1 + b.rampe, z)));
  }
  const r = INSEL_RAMPE;
  if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return Math.max(boden, lerp(.8, DECK_Y, (x - r.x0) / (r.x1 - r.x0)));
  return null;
}
// Fahrbare Höhe an einem Punkt (Gelände, Brücken, Rampen, Schanzen)
function bodenY(x, z) {
  const g = landHoehe(x, z), b = brueckeHoehe(x, z, g);
  return (b ?? g) + schanzeHoehe(x, z);
}
const istWasser = (x, z) => landHoehe(x, z) < WASSER_Y - .2 && brueckeHoehe(x, z, -99) == null;

// ---------- Straßen als Segmente (für Häuser, Fahrgäste, Verkehr, Minikarte) ----------
const SEGMENTE = [];
for (const [ri, s] of STRASSEN.entries()) for (let i = 0; i < s.p.length - 1; i++) {
  const [ax, az] = s.p[i], [bx, bz] = s.p[i + 1], dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
  SEGMENTE.push({ri, ax, az, bx, bz, dx: dx / len, dz: dz / len, len, b: s.b});
}
function naechsteStrasse(x, z) {
  let best = {d: 1e9};
  for (const sg of SEGMENTE) {
    const t = kl((x - sg.ax) * sg.dx + (z - sg.az) * sg.dz, 0, sg.len);
    const px = sg.ax + sg.dx * t, pz = sg.az + sg.dz * t, d = Math.hypot(x - px, z - pz);
    if (d < best.d) best = {d, sg, t, px, pz, rand: d - sg.b / 2};
  }
  return best;
}
// Punkte entlang einer Straße (Polylinie) in festen Abständen
function abtasten(p, schritt) {
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [ax, az] = p[i], [bx, bz] = p[i + 1], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / schritt));
    for (let k = 0; k < n; k++) { const t = k / n; out.push([lerp(ax, bx, t), lerp(az, bz, t)]); }
  }
  out.push(p[p.length - 1]);
  return out;
}

// ---------- Kollision: gedrehte Kästen und Kreise in einem Raster ----------
const KOLL = {boxen: [], kreise: [], gitter: new Map(), zelle: 24};
const zellKey = (i, k) => i * 10007 + k;
function inGitter(typ, idx, x, z, r) {
  const Z = KOLL.zelle;
  for (let i = Math.floor((x - r) / Z); i <= Math.floor((x + r) / Z); i++) for (let k = Math.floor((z - r) / Z); k <= Math.floor((z + r) / Z); k++) {
    const key = zellKey(i, k); if (!KOLL.gitter.has(key)) KOLL.gitter.set(key, []);
    KOLL.gitter.get(key).push([typ, idx]);
  }
}
// a = Drehung um y (wie object.rotation.y); y0/y1 = Höhe, in der der Kasten im Weg ist
function kollBox(x, z, hx, hz, a = 0, y0 = -50, y1 = 200) {
  const b = {x, z, hx, hz, ax: Math.cos(a), az: -Math.sin(a), bx: Math.sin(a), bz: Math.cos(a), y0, y1};
  KOLL.boxen.push(b); inGitter(0, KOLL.boxen.length - 1, x, z, Math.hypot(hx, hz));
}
function kollKreis(x, z, r, y0 = -50, y1 = 200, extra = null) {
  KOLL.kreise.push({x, z, r, y0, y1, aus: false, ...extra}); inGitter(1, KOLL.kreise.length - 1, x, z, r);
  return KOLL.kreise.length - 1;
}
function kollNahe(x, z) {
  const Z = KOLL.zelle, out = new Set();
  for (let i = Math.floor(x / Z) - 1; i <= Math.floor(x / Z) + 1; i++) for (let k = Math.floor(z / Z) - 1; k <= Math.floor(z / Z) + 1; k++) {
    const l = KOLL.gitter.get(zellKey(i, k)); if (l) for (const e of l) out.add(e[0] * 1e6 + e[1]);
  }
  return out;
}

// ---------- Texturen (aus Canvas, nichts wird nachgeladen) ----------
function canvasTex(b, h, malen, wdh = [1, 1]) {
  const c = document.createElement("canvas"); c.width = b; c.height = h; malen(c.getContext("2d"), b, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...wdh); t.anisotropy = 4;
  return t;
}
const fensterTex = () => canvasTex(128, 128, (g, b, h) => {
  g.fillStyle = "#fff"; g.fillRect(0, 0, b, h);
  for (let r = 0; r < 4; r++) for (let s = 0; s < 3; s++) {
    const x = 12 + s * 40, y = 10 + r * 30;
    g.fillStyle = "#e9e4da"; g.fillRect(x - 2, y - 2, 24, 22);
    g.fillStyle = r === 3 && s === 1 ? "#6b4a32" : "#4b5e72"; g.fillRect(x, y, 20, r === 3 && s === 1 ? 20 : 18);
    if (!(r === 3 && s === 1)) { g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x + 2, y + 2, 6, 6); g.fillStyle = "#e9e4da"; g.fillRect(x + 9, y, 2, 18); }
  }
});
const pflasterTex = farbe => canvasTex(64, 64, (g) => {
  g.fillStyle = farbe; g.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) for (let x = (y / 8) % 2 * 4; x < 64; x += 8) { g.fillStyle = `rgba(0,0,0,${.06 + zufall() * .1})`; g.fillRect(x, y, 7, 7); }
}, [1, 1]);
function rathausTex() {
  return canvasTex(256, 192, (g, b, h) => {
    g.fillStyle = "#e9c48a"; g.fillRect(0, 0, b, h);
    g.fillStyle = "#b3412d"; for (let i = 0; i < 6; i++) g.fillRect(8 + i * 42, 0, 4, h);
    g.fillStyle = "#3a5c7a"; for (let r = 0; r < 3; r++) for (let s = 0; s < 6; s++) g.fillRect(16 + s * 42, 70 + r * 38, 22, 24);
    g.fillStyle = "#7b2f24"; g.fillRect(0, 56, b, 6);
    g.fillStyle = "#f7f1e2"; g.beginPath(); g.arc(b / 2, 30, 20, 0, 7); g.fill();          // Uhr
    g.strokeStyle = "#20304a"; g.lineWidth = 3; g.beginPath(); g.moveTo(b / 2, 30); g.lineTo(b / 2, 16); g.moveTo(b / 2, 30); g.lineTo(b / 2 + 10, 34); g.stroke();
    g.fillStyle = "#c79a3a"; g.font = "bold 14px serif"; g.textAlign = "center"; g.fillText("RATHAUS", b / 2, h - 12);
  });
}

// ---------- Geometrie-Bausteine ----------
function satteldach() {   // Einheits-Prisma: Grundfläche 1×1, First entlang x in Höhe 1
  const p = [-.5, 0, -.5, .5, 0, -.5, .5, 1, 0, -.5, 0, -.5, .5, 1, 0, -.5, 1, 0,
    -.5, 0, .5, -.5, 1, 0, .5, 1, 0, -.5, 0, .5, .5, 1, 0, .5, 0, .5,
    -.5, 0, -.5, -.5, 1, 0, -.5, 0, .5, .5, 0, -.5, .5, 0, .5, .5, 1, 0];
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}
const MAT = {};
function mat(farbe, extra = {}) { const k = farbe + JSON.stringify(extra); return MAT[k] ??= new T.MeshLambertMaterial({color: farbe, ...extra}); }
function box(b, h, t, farbe, x, y, z, ry = 0, gruppe) {
  const m = new T.Mesh(new T.BoxGeometry(b, h, t), typeof farbe === "string" ? mat(farbe) : farbe);
  m.position.set(x, y, z); m.rotation.y = ry; gruppe.add(m); return m;
}
// Streifen-Mesh entlang einer Polylinie, das dem Boden folgt (Straßen, Platz)
function band(punkte, breite, hoeheY, material, gruppe) {
  const pos = [], uv = [], idx = []; let laenge = 0;
  for (let i = 0; i < punkte.length; i++) {
    const [x, z] = punkte[i], [px, pz] = punkte[Math.max(0, i - 1)], [nx, nz] = punkte[Math.min(punkte.length - 1, i + 1)];
    let tx = nx - px, tz = nz - pz; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    if (i) laenge += Math.hypot(x - punkte[i - 1][0], z - punkte[i - 1][1]);
    for (const s of [-1, 1]) {
      const qx = x - tz * breite / 2 * s, qz = z + tx * breite / 2 * s;
      pos.push(qx, hoeheY(qx, qz), qz); uv.push(s < 0 ? 0 : 1, laenge / breite);
    }
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new T.Mesh(g, material); gruppe.add(m); return m;
}

// Massiver Rampen-Körper: oben folgt er der Fahrbahn, unten reicht er bis unter den Boden.
// richtung "z": quer = x (a..b), längs = z (von..bis); richtung "x": quer = z, längs = x
function rampeKoerper(a, b, von, bis, richtung, gruppe) {
  const pos = [], idx = [], schritt = 1.5, pkt = [];
  for (let t = von; t <= bis + .01; t += schritt) pkt.push(Math.min(t, bis));
  const P = (q, l) => richtung === "z" ? [q, l] : [l, q];
  const ring = l => { const m = (a + b) / 2, [mx, mz] = P(m, l), top = bodenY(mx, mz) - .05, unten = Math.min(landHoehe(...P(a, l)), landHoehe(...P(b, l)), WASSER_Y) - 1.5;
    const [ax, az] = P(a, l), [bx, bz] = P(b, l); return [[ax, top, az], [bx, top, bz], [bx, unten, bz], [ax, unten, az]]; };
  pkt.forEach((l, i) => { for (const v of ring(l)) pos.push(...v); if (i) { const o = (i - 1) * 4, n = i * 4;
    for (const [p, q] of [[0, 1], [1, 2], [2, 3], [3, 0]]) idx.push(o + p, n + p, o + q, o + q, n + p, n + q); } });
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  gruppe.add(new T.Mesh(g, new T.MeshLambertMaterial({color: "#b9a98d", side: T.DoubleSide})));
}

// ---------- Welt bauen ----------
function weltBauen(szene) {
  const welt = new T.Group(); szene.add(welt);
  const daten = {boote: [], zug: null, wasser: [], tauben: [], props: [], baeume: 0};

  // Gelände
  const B = KARTE.x1 - KARTE.x0, D = KARTE.z1 - KARTE.z0, SX = 235, SZ = 155;
  const geo = new T.PlaneGeometry(B, D, SX, SZ); geo.rotateX(-Math.PI / 2); geo.translate((KARTE.x0 + KARTE.x1) / 2, 0, (KARTE.z0 + KARTE.z1) / 2);
  const pos = geo.attributes.position, farben = new Float32Array(pos.count * 3), c = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = landHoehe(x, z); pos.setY(i, h);
    const r = zufall() * .06;
    if (h < -.4) c.setRGB(.42 + r, .38 + r, .28 + r);                 // Ufer/Flussbett
    else if (h > 18) c.setRGB(.28 + r, .45 + r, .22 + r);              // Wald auf den Bergen
    else c.setRGB(.42 + r, .6 + r, .3 + r * .5);
    farben.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new T.BufferAttribute(farben, 3)); geo.computeVertexNormals();
  welt.add(new T.Mesh(geo, new T.MeshLambertMaterial({vertexColors: true})));

  // Wasser: Neckar, Flutgraben, Anlagensee
  const wasserMat = new T.MeshPhongMaterial({color: "#3f82a8", shininess: 80, specular: "#9fd3ff", transparent: true, opacity: .92});
  const fluss = new T.Mesh(new T.PlaneGeometry(B, 112, 1, 1), wasserMat); fluss.rotation.x = -Math.PI / 2; fluss.position.set(0, WASSER_Y, 80); welt.add(fluss);
  const see = new T.Mesh(new T.CircleGeometry(23, 32), wasserMat); see.rotation.x = -Math.PI / 2; see.position.set(-125, WASSER_Y, 228); welt.add(see);
  daten.wasser.push(fluss, see);

  // Straßen
  const belagMat = {a: mat("#55585e"), p: new T.MeshLambertMaterial({map: pflasterTex("#8f8577")}), k: mat("#cdbb92")};
  const streifenMat = mat("#f2efe6");
  STRASSEN.forEach((s, ri) => {
    const pkt = abtasten(s.p, 2.5);
    band(pkt, s.b, (x, z) => bodenY(x, z) + .07 + ri * .003, belagMat[s.belag], welt);
    if (s.haupt) {   // Mittelstreifen
      for (let i = 0; i < pkt.length - 2; i += 4) band([pkt[i], pkt[i + 1], pkt[i + 2]], .35, (x, z) => bodenY(x, z) + .1 + ri * .003, streifenMat, welt);
    }
  });
  // Marktplatz (Kopfsteinpflaster-Fläche)
  const platz = []; for (let a = 0; a <= 64; a++) platz.push([-140 + Math.cos(a / 64 * Math.PI * 2) * 12, -92 + Math.sin(a / 64 * Math.PI * 2) * 12]);
  band(platz, 24, (x, z) => bodenY(x, z) + .09, belagMat.p, welt);

  // Brücken: Deck, Pfeiler, Geländer (Geländer kann man überspringen)
  for (const br of BRUECKEN) {
    const mx = (br.x0 + br.x1) / 2, w = br.x1 - br.x0, l = br.z1 - br.z0;
    box(w, 1.4, l, "#b9a98d", mx, DECK_Y - .7, (br.z0 + br.z1) / 2, 0, welt);
    for (let z = br.z0 + 12; z < br.z1; z += 24) box(w * .55, DECK_Y - WASSER_Y + 3, 4, "#a8977a", mx, (DECK_Y + WASSER_Y - 3) / 2 - .7, z, 0, welt);
    for (const [x, seite] of [[br.x0, -1], [br.x1, 1]]) {
      const luecke = br.name === "Eberhardsbrücke" && seite < 0 ? [INSEL_RAMPE.z0, INSEL_RAMPE.z1] : null;
      const teile = luecke ? [[br.z0, luecke[0]], [luecke[1], br.z1]] : [[br.z0, br.z1]];
      for (const [a, b] of teile) {
        box(.6, 1.1, b - a, "#8d7d64", x, DECK_Y + .55, (a + b) / 2, 0, welt);
        kollBox(x, (a + b) / 2, .5, (b - a) / 2, 0, DECK_Y - 3, DECK_Y + 1.2);
      }
    }
    // Rampen als glatte Körper unter der Fahrbahn
    for (const [za, zb] of [[br.z0 - br.rampe, br.z0 + 1], [br.z1 - 1, br.z1 + br.rampe]]) rampeKoerper(br.x0 - .3, br.x1 + .3, za, zb, "z", welt);
  }
  rampeKoerper(INSEL_RAMPE.z0 - .3, INSEL_RAMPE.z1 + .3, INSEL_RAMPE.x0, INSEL_RAMPE.x1 + 1, "x", welt);
  // Sprungschanzen (orange-weiß gestreift)
  const schanzeTex = canvasTex(64, 64, g => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#f2efe6" : "#ff7a1a"; g.fillRect(i * 8, 0, 8, 64); } });
  for (const s of SCHANZEN) {
    const neig = Math.atan(s.h / s.l), lang = Math.hypot(s.l, s.h);
    const brett = new T.Mesh(new T.BoxGeometry(lang, .4, s.b), new T.MeshLambertMaterial({map: schanzeTex}));
    const gy = landHoehe(s.x, s.z);
    brett.position.set(s.x, gy + s.h / 2 - .1, s.z); brett.rotation.order = "YZX"; brett.rotation.y = -s.a; brett.rotation.z = neig; welt.add(brett);
    box(1, s.h, s.b, "#6b6f78", s.x + s.ux * (s.l / 2 - .5), gy + s.h / 2, s.z + s.uz * (s.l / 2 - .5), -s.a, welt);
  }

  // ---------- Wahrzeichen ----------
  const stein = "#d8cbb0", dachRot = "#9c3f2b", DACH = satteldach();
  const dach = (b, h, t, farbe, x, y, z, ry = 0) => { const m = new T.Mesh(DACH, mat(farbe)); m.scale.set(b, h, t); m.position.set(x, y, z); m.rotation.y = ry; welt.add(m); return m; };
  const gy = (x, z) => landHoehe(x, z);
  // Hölderlinturm: gelber Rundturm am Neckarufer
  { const x = -112, z = 18, y = gy(x, z) - 1;
    const t = new T.Mesh(new T.CylinderGeometry(4.4, 4.6, 13, 20), mat("#f0cf63")); t.position.set(x, y + 6.5, z); welt.add(t);
    const d = new T.Mesh(new T.ConeGeometry(5.2, 7, 20), mat("#7f3424")); d.position.set(x, y + 16.5, z); welt.add(d);
    box(9, 9, 7, "#efe3c4", x + 6, y + 4.5, z - 3, 0, welt); dach(9.4, 4, 7.4, dachRot, x + 6, y + 9, z - 3);
    kollKreis(x, z, 4.8); kollBox(x + 6, z - 3, 4.6, 3.6); }
  // Stiftskirche: Langhaus, Chor, Turm mit Spitzdach
  { const x = -40, z = -104, y = gy(x, z) - 1;
    box(36, 17, 16, stein, x, y + 8.5, z, 0, welt); dach(37, 9, 17, "#6f4a3a", x, y + 17, z);
    box(12, 14, 12, stein, x + 22, y + 7, z, 0, welt); dach(12.5, 7, 12.5, "#6f4a3a", x + 22, y + 14, z);
    box(11, 36, 11, stein, x - 22, y + 18, z, 0, welt);
    const spitze = new T.Mesh(new T.ConeGeometry(8.2, 12, 4), mat("#5e4033")); spitze.rotation.y = Math.PI / 4; spitze.position.set(x - 22, y + 42, z); welt.add(spitze);
    kollBox(x, z, 18, 8); kollBox(x + 22, z, 6, 6); kollBox(x - 22, z, 5.5, 5.5); }
  // Rathaus mit bemalter Front am Marktplatz + Neptunbrunnen
  { const x = -142, z = -118, y = gy(x, z) - 1, front = new T.MeshLambertMaterial({map: rathausTex()}), wand = mat("#e9c48a");
    const m = new T.Mesh(new T.BoxGeometry(22, 16, 13), [wand, wand, wand, wand, front, wand]); m.position.set(x, y + 8, z); welt.add(m);
    dach(22.6, 10, 13.6, dachRot, x, y + 16, z);
    kollBox(x, z, 11, 6.5);
    const bx = -134, bz = -95, by = gy(bx, bz);
    const becken = new T.Mesh(new T.CylinderGeometry(3, 3.2, 1, 16), mat("#b8ac96")); becken.position.set(bx, by + .5, bz); welt.add(becken);
    const saeule = new T.Mesh(new T.CylinderGeometry(.45, .6, 4.5, 8), mat("#cfc3ab")); saeule.position.set(bx, by + 2.6, bz); welt.add(saeule);
    const fig = new T.Mesh(new T.SphereGeometry(.8, 10, 8), mat("#5b7d6a")); fig.position.set(bx, by + 5.3, bz); welt.add(fig);
    kollKreis(bx, bz, 3.3); }
  // Schloss Hohentübingen auf dem Schlossberg: vier Flügel um einen Hof, Tor im Osten
  { const cx = -358, cz = -172, y = gy(cx, cz) - 1.5, wand = "#efe8da", h = 14;
    const fluegel = [[cx, cz - 21, 64, 12], [cx, cz + 21, 64, 12], [cx - 26, cz, 12, 30], [cx + 26, cz - 10.5, 12, 13], [cx + 26, cz + 10.5, 12, 13]];
    for (const [x, z, b, t] of fluegel) { box(b, h, t, wand, x, y + h / 2, z, 0, welt); dach(b > t ? b + .6 : t + .6, 6, b > t ? t + .6 : b + .6, dachRot, x, y + h, z, b > t ? 0 : Math.PI / 2); kollBox(x, z, b / 2, t / 2); }
    for (const [x, z] of [[cx - 32, cz - 27], [cx + 32, cz + 27]]) {
      const tm = new T.Mesh(new T.CylinderGeometry(6, 6.4, 22, 16), mat("#e6ddca")); tm.position.set(x, y + 11, z); welt.add(tm);
      const td = new T.Mesh(new T.ConeGeometry(7, 9, 16), mat("#7f3424")); td.position.set(x, y + 26.5, z); welt.add(td);
      kollKreis(x, z, 6.4);
    }
    box(3, 7, 10, "#c9bfa9", cx + 26, y + h - 3.5, cz, 0, welt);   // Torbogen oben
  }
  // Neue Aula (Uni) mit Säulenvorbau
  { const x = 250, z = -164, y = gy(x, z) - 1;
    box(66, 17, 22, "#efe5cf", x, y + 8.5, z, 0, welt); dach(66.6, 5, 22.6, "#7c8a92", x, y + 17, z);
    for (let i = 0; i < 8; i++) { const s = new T.Mesh(new T.CylinderGeometry(.9, 1, 13, 10), mat("#f6f0e2")); s.position.set(x - 17.5 + i * 5, y + 7.5, z + 14.5); welt.add(s); }
    box(40, 2, 6, "#e6dcc6", x, y + 15, z + 14.5, 0, welt); dach(40, 4, 6.4, "#e6dcc6", x, y + 16, z + 14.5);
    box(42, 1.4, 8, "#d8cdb6", x, y + .7, z + 15, 0, welt);
    kollBox(x, z, 33, 11); kollBox(x, z + 14.5, 21, 3.5); }
  // Mensa Wilhelmstraße
  { const x = 322, z = -112, y = gy(x, z) - 1; box(40, 10, 20, "#9fb3c0", x, y + 5, z, 0, welt); box(41, 1, 21, "#e9ecef", x, y + 10.4, z, 0, welt); kollBox(x, z, 20, 10); }
  // Hauptbahnhof + Gleise + Zug
  { const x = 40, z = 302, y = gy(x, z) - 1;
    box(92, 14, 16, "#e8dcc0", x, y + 7, z, 0, welt); dach(92.6, 5, 16.6, "#7c4a3a", x, y + 14, z);
    box(12, 22, 12, "#e8dcc0", x, y + 11, z, 0, welt); dach(12.5, 6, 12.5, "#7c4a3a", x, y + 22, z);
    kollBox(x, z, 46, 8); kollBox(x, z, 6, 6);
    for (const dz of [318, 324]) box(B, .25, .3, "#6b6b70", 0, gy(0, dz) + .15, dz, 0, welt);
    box(B, .2, 8, "#8a7f72", 0, gy(0, 321) + .05, 321, 0, welt);
    kollBox(0, 313, B / 2, .4);   // Zaun vor den Gleisen
    box(B, 1.3, .2, "#5f6b72", 0, gy(0, 313) + .65, 313, 0, welt);
    const zug = new T.Group();
    for (let i = 0; i < 4; i++) { box(22, 4.2, 3.6, i === 0 ? "#e03b2f" : "#f1ede4", i * 23, 2.6, 0, 0, zug); box(22, .8, 3.7, "#e03b2f", i * 23, .9, 0, 0, zug); }
    zug.position.set(-500, gy(0, 321), 321); welt.add(zug); daten.zug = zug;
  }

  // ---------- Häuser (Neckarfront + automatisch entlang der Straßen) ----------
  const sperr = [[-112, 18, 12], [-40, -104, 32], [-142, -110, 22], [-140, -92, 15], [-358, -172, 52], [250, -160, 40], [322, -112, 24], [40, 302, 52], [-125, 228, 40], [-20, 240, 30]];
  const haeuser = [];
  const belegt = new Map(), BZ = 16;
  const belegtNahe = (x, z, r) => { for (let i = Math.floor((x - r - 14) / BZ); i <= Math.floor((x + r + 14) / BZ); i++) for (let k = Math.floor((z - r - 14) / BZ); k <= Math.floor((z + r + 14) / BZ); k++) for (const o of belegt.get(i * 9973 + k) || []) if (Math.hypot(o.x - x, o.z - z) < o.r + r) return true; return false; };
  const belegen = (x, z, r) => { const key = Math.floor(x / BZ) * 9973 + Math.floor(z / BZ); if (!belegt.has(key)) belegt.set(key, []); belegt.get(key).push({x, z, r}); };
  const FARBEN_ALT = ["#f3e3b5", "#e9c46a", "#f4b6a6", "#bfe3c0", "#f6f1e7", "#e8b9d3", "#a8d0e6", "#f2c38b", "#ddd0b8", "#cfe0a6", "#f0d7a1"];
  const FARBEN_NEU = ["#e6e2da", "#d9d4cc", "#c9d6df", "#efe8dc", "#d7c9b8", "#e0d6c6", "#c7cbd0"];
  const DAECHER = ["#a8432f", "#9a3b2a", "#b5533a", "#8c3a2c", "#7f4636"];
  function hausVersuch(x, z, w, t, a, alt, extraFrei = 0) {
    const r = Math.hypot(w, t) / 2;
    if (x < KARTE.x0 + 12 || x > KARTE.x1 - 12 || z < KARTE.z0 + 12 || z > KARTE.z1 - 12) return false;
    if (sperr.some(([sx, sz, sr]) => Math.hypot(x - sx, z - sz) < sr + r * .7)) return false;
    if (belegtNahe(x, z, r * .82)) return false;
    const ca = Math.cos(a), sa = Math.sin(a);
    for (const [u, v] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const px = x + ca * u * w / 2 + sa * v * t / 2, pz = z - sa * u * w / 2 + ca * v * t / 2;
      if (naechsteStrasse(px, pz).rand < 1.2 + extraFrei) return false;
      if (landHoehe(px, pz) < .3 || brueckeHoehe(px, pz, -99) != null || schanzeHoehe(px, pz) > 0) return false;
      if (pz > 18 && pz < 140) return false;
    }
    let hmin = 99, hmax = -99;
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const hh = landHoehe(x + ca * u * w / 2 + sa * v * t / 2, z - sa * u * w / 2 + ca * v * t / 2); hmin = Math.min(hmin, hh); hmax = Math.max(hmax, hh); }
    const hoch = alt ? 9 + zufall() * 6 : 8 + zufall() * 12;
    haeuser.push({x, z, w, t, a, y0: hmin - 1, h: hoch + (hmax - hmin) + 1, farbe: wahl(alt ? FARBEN_ALT : FARBEN_NEU), dach: alt || zufall() < .45 ? wahl(DAECHER) : null, dh: alt ? 4 + zufall() * 3 : 3 + zufall() * 2});
    belegen(x, z, r * .82);
    kollBox(x, z, w / 2, t / 2, a, hmin - 2, hmin + hoch + 50);
    return true;
  }
  // Neckarfront: die bunte Häuserreihe am Fluss
  for (let x = -250; x < 55; x += 15 + zufall() * 4) hausVersuch(x, 13.5, 11 + zufall() * 3, 10, 0, true);
  for (const s of STRASSEN) for (let i = 0; i < s.p.length - 1; i++) {
    const [ax, az] = s.p[i], [bx, bz] = s.p[i + 1], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len, a = Math.atan2(-dz, dx);
    for (let d = 8; d < len - 4; d += 9 + zufall() * 5) for (const seite of [-1, 1]) {
      const px = ax + dx * d, pz = az + dz * d, alt = pz < 12 && px > -340 && px < 170;
      const w = alt ? 8 + zufall() * 4 : 11 + zufall() * 8, t = alt ? 9 + zufall() * 3 : 10 + zufall() * 6;
      const off = s.b / 2 + 2.6 + t / 2;
      hausVersuch(px - dz * off * seite, pz + dx * off * seite, w, t, a, alt);
    }
  }
  // zweite Reihe in der Altstadt und Südstadt (dichter bebaut)
  for (let n = 0; n < 4000; n++) {
    const x = KARTE.x0 + 30 + zufall() * (B - 60), z = KARTE.z0 + 30 + zufall() * (D - 60);
    const ns = naechsteStrasse(x, z); if (ns.rand < 12 || ns.rand > 70) continue;
    const alt = z < 12 && x > -340 && x < 170, a = Math.atan2(-ns.sg.dz, ns.sg.dx);
    hausVersuch(x, z, alt ? 8 + zufall() * 4 : 12 + zufall() * 8, alt ? 9 + zufall() * 3 : 10 + zufall() * 6, a, alt, 2);
  }
  // als Instanzen zeichnen (wenige Draw-Calls)
  const fTex = fensterTex(), wandMat = new T.MeshLambertMaterial({map: fTex}), flachMat = mat("#8d9096");
  const hausMesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), [wandMat, wandMat, flachMat, flachMat, wandMat, wandMat], haeuser.length);
  const mitDach = haeuser.filter(h => h.dach), dachMesh = new T.InstancedMesh(DACH, new T.MeshLambertMaterial({color: "#fff"}), mitDach.length);
  const o = new T.Object3D();
  haeuser.forEach((h, i) => {
    o.position.set(h.x, h.y0, h.z); o.rotation.set(0, h.a, 0); o.scale.set(h.w, h.h, h.t); o.updateMatrix();
    hausMesh.setMatrixAt(i, o.matrix); hausMesh.setColorAt(i, c.set(h.farbe));
  });
  mitDach.forEach((h, i) => {
    o.position.set(h.x, h.y0 + h.h, h.z); o.rotation.set(0, h.a, 0); o.scale.set(h.w + .5, h.dh, h.t + .6); o.updateMatrix();
    dachMesh.setMatrixAt(i, o.matrix); dachMesh.setColorAt(i, c.set(h.dach));
  });
  welt.add(hausMesh, dachMesh);
  daten.haeuser = haeuser;

  // ---------- Bäume: Platanen auf der Insel, Wald auf den Bergen, Parks, Alleen ----------
  const baeume = [];
  const baum = (x, z, gr, art) => {
    if (naechsteStrasse(x, z).rand < 1.5 || (art !== "platane" && z > 20 && z < 136) || landHoehe(x, z) < -.2 && art !== "platane" || belegtNahe(x, z, 2)) return;
    if (brueckeHoehe(x, z, -99) != null || schanzeHoehe(x, z) > 0) return;
    baeume.push({x, z, gr, art, y: landHoehe(x, z)}); belegen(x, z, 1.6);
    kollKreis(x, z, .9 * gr, -50, landHoehe(x, z) + 6);
  };
  for (let x = -275; x < 35; x += 11) { baum(x, 84, 1.5, "platane"); baum(x + 5, 96, 1.5, "platane"); }
  for (let n = 0; n < 1400 && baeume.length < 700; n++) {
    const a = zufall() * Math.PI * 2, wo = zufall();
    if (wo < .4) { const r = 50 + zufall() * 110; baum(-358 + Math.cos(a) * r, -172 + Math.sin(a) * r, .9 + zufall() * .6, "wald"); }
    else if (wo < .65) { const r = 30 + zufall() * 110; baum(300 + Math.cos(a) * r, -195 + Math.sin(a) * r, .9 + zufall() * .6, "wald"); }
    else if (wo < .8) { const r = 26 + zufall() * 40; baum(-125 + Math.cos(a) * r, 228 + Math.sin(a) * r, 1 + zufall() * .5, "park"); }
    else { baum(KARTE.x0 + zufall() * B, KARTE.z0 + zufall() * D, .9 + zufall() * .5, "einzeln"); }
  }
  for (const s of STRASSEN.filter(s => s.n === "Friedrichstraße" || s.n === "Uhlandstraße")) for (const [x, z] of abtasten(s.p, 14)) { baum(x, z - s.b / 2 - 2, 1, "allee"); baum(x, z + s.b / 2 + 2, 1, "allee"); }
  const stamm = new T.InstancedMesh(new T.CylinderGeometry(.25, .35, 1, 6).translate(0, .5, 0), mat("#6b4f3a"), baeume.length);
  const krone = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), mat("#ffffff"), baeume.length);
  baeume.forEach((b, i) => {
    const h = (b.art === "platane" ? 7 : b.art === "wald" ? 5 : 4) * b.gr;
    o.position.set(b.x, b.y - .3, b.z); o.rotation.set(0, 0, 0); o.scale.set(b.gr, h * .55, b.gr); o.updateMatrix(); stamm.setMatrixAt(i, o.matrix);
    const kr = (b.art === "platane" ? 4.2 : b.art === "wald" ? 2.6 : 2.8) * b.gr;
    o.position.set(b.x, b.y + h * .55 + kr * .55, b.z); o.rotation.set(zufall(), zufall() * 3, 0); o.scale.set(kr, kr * (b.art === "wald" ? 1.45 : 1), kr); o.updateMatrix(); krone.setMatrixAt(i, o.matrix);
    krone.setColorAt(i, c.set(b.art === "wald" ? wahl(["#2f6b34", "#3a7a3c", "#2b5e30"]) : wahl(["#4f8f3f", "#5c9a45", "#6aa64e", "#4a8a3a"])));
  });
  welt.add(stamm, krone); daten.baeume = baeume.length;

  // ---------- Stocherkähne auf dem Neckar ----------
  for (let i = 0; i < 6; i++) {
    const g = new T.Group();
    box(12, .7, 1.7, "#6e4b2f", 0, 0, 0, 0, g); box(1, .9, 1.8, "#5a3c25", 5.6, .2, 0, 0, g);
    const stange = new T.Mesh(new T.CylinderGeometry(.06, .06, 6, 5), mat("#caa772")); stange.position.set(-5, 2.6, 0); stange.rotation.z = .3; g.add(stange);
    for (let k = 0; k < 4; k++) { const p = new T.Mesh(new T.SphereGeometry(.35, 8, 6), mat(wahl(["#e05a4f", "#3f7fcf", "#f2c94c", "#6fbf73"]))); p.position.set(-3 + k * 2, .7, 0); g.add(p); }
    g.position.set(-300 + i * 110 + zufall() * 30, WASSER_Y + .25, 40 + zufall() * 25); welt.add(g);
    daten.boote.push({g, v: (zufall() < .5 ? -1 : 1) * (1.5 + zufall()), phase: zufall() * 6});
  }

  // ---------- Kartenrand ----------
  kollBox(0, KARTE.z0, B / 2, 2); kollBox(0, KARTE.z1, B / 2, 2); kollBox(KARTE.x0, (KARTE.z0 + KARTE.z1) / 2, 2, D / 2); kollBox(KARTE.x1, (KARTE.z0 + KARTE.z1) / 2, 2, D / 2);
  return daten;
}

// ---------- Der Volvo 940 GL (Low-Poly, ohne Markenlogo). Vorne = lokales -z ----------
function volvoBauen() {
  const g = new T.Group(), lack = mat("#f1eee6"), dunkel = mat("#2a2c30"), glas = new T.MeshPhongMaterial({color: "#1f2c38", shininess: 90, specular: "#88a8c8"});
  const add = (geo, m, x, y, z) => { const me = new T.Mesh(geo, m); me.position.set(x, y, z); g.add(me); return me; };
  add(new T.BoxGeometry(1.82, .62, 4.9), lack, 0, .62, 0);                               // Karosserie
  add(new T.BoxGeometry(1.66, .5, 2.34), glas, 0, 1.17, .3);                             // Fensterband
  add(new T.BoxGeometry(1.6, .1, 2.24), lack, 0, 1.46, .32);                             // Dach
  for (const z of [-.86, .3, 1.44]) add(new T.BoxGeometry(1.68, .5, .1), lack, 0, 1.17, z);   // Säulen
  add(new T.BoxGeometry(1.86, .26, .26), dunkel, 0, .4, -2.46);                          // Stoßstangen
  add(new T.BoxGeometry(1.86, .26, .26), dunkel, 0, .4, 2.46);
  add(new T.BoxGeometry(1.86, .1, 4.4), dunkel, 0, .74, 0);                               // Zierleiste
  add(new T.BoxGeometry(.62, .26, .06), mat("#c9cdd2"), 0, .7, -2.46);                    // Kühlergrill (senkrechte Streben)
  for (let i = -4; i <= 4; i++) add(new T.BoxGeometry(.025, .24, .07), mat("#8a9097"), i * .066, .7, -2.47);
  for (const s of [-1, 1]) {
    add(new T.BoxGeometry(.5, .2, .06), new T.MeshBasicMaterial({color: "#fbfcfd"}), s * .58, .7, -2.47);   // Scheinwerfer
    add(new T.BoxGeometry(.13, .2, .06), new T.MeshBasicMaterial({color: "#ffad4a"}), s * .87, .7, -2.47);  // Blinker
    add(new T.BoxGeometry(.52, .2, .06), new T.MeshBasicMaterial({color: "#d11f2c"}), s * .62, .72, 2.47);  // Rückleuchten
    add(new T.BoxGeometry(.1, .12, .18), dunkel, s * .95, 1.08, -.8);                     // Spiegel
  }
  add(new T.BoxGeometry(.5, .14, .04), mat("#131418"), 0, .42, -2.6);                     // leerer Kennzeichenhalter
  add(new T.ConeGeometry(.06, .16, 4), mat("#46a35a"), 0, 1.25, -.6);                     // Duftbäumchen am Spiegel
  const radGeo = new T.CylinderGeometry(.34, .34, .26, 14).rotateZ(Math.PI / 2), radMat = mat("#1b1c1f"), nabe = new T.CylinderGeometry(.18, .18, .27, 8).rotateZ(Math.PI / 2);
  const raeder = [];
  for (const [x, z] of [[-.84, -1.46], [.84, -1.46], [-.84, 1.42], [.84, 1.42]]) {
    const halter = new T.Group(); halter.position.set(x, .34, z); g.add(halter);
    const r = new T.Mesh(radGeo, radMat); r.add(new T.Mesh(nabe, mat("#b9bec4"))); halter.add(r);
    raeder.push({halter, r, vorne: z < 0});
  }
  const schatten = new T.Mesh(new T.CircleGeometry(1, 24), new T.MeshBasicMaterial({color: "#000", transparent: true, opacity: .32, depthWrite: false}));
  schatten.rotation.x = -Math.PI / 2; schatten.scale.set(1.25, 2.9, 1);
  const flamme = new T.Mesh(new T.ConeGeometry(.16, .9, 8).rotateX(Math.PI / 2), new T.MeshBasicMaterial({color: "#7fd3ff", transparent: true, opacity: .85}));
  flamme.position.set(.55, .38, 2.9); flamme.visible = false; g.add(flamme);
  return {g, raeder, schatten, flamme};
}

// ---------- Arcade-Physik (Crazy-Taxi-Gefühl: viel Grip, lässiger Drift, große Sprünge) ----------
const P = {MAX: 35, BOOST_MAX: 47, MOTOR: 21, BREMSE: 34, RUECK: 13, GRIP: 9, DRIFT_GRIP: 1.25, LENK: 2.6, G: 27, R: 1.02, ABST: 1.45};
function autoNeu(x, z, th) { return {x, z, y: bodenY(x, z), th, vx: 0, vz: 0, vy: 0, om: 0, boden: true, luft: 0, sicher: {x, z, th}, sicherT: 0, boost: 0, boostCd: 0, drift: 0, lenkVis: 0, raddreh: 0, stoss: 0}; }
function physikSchritt(a, ein, dt, ereignis) {
  let fx = -Math.sin(a.th), fz = -Math.cos(a.th), rx = Math.cos(a.th), rz = -Math.sin(a.th);
  let vF = a.vx * fx + a.vz * fz, vR = a.vx * rx + a.vz * rz;
  const schnell = Math.abs(vF), boost = a.boost > 0;
  if (a.boden) {
    const max = boost ? P.BOOST_MAX : P.MAX;
    if (ein.gas > 0 && vF < max) vF += P.MOTOR * ein.gas * (boost ? 1.7 : 1) * Math.max(.15, 1 - Math.max(0, vF) / max) * dt;
    if (ein.bremse > 0) { if (vF > .6) vF -= P.BREMSE * ein.bremse * dt; else vF = Math.max(-13, vF - P.RUECK * ein.bremse * dt); }
    if (!ein.gas && !ein.bremse) vF -= Math.sign(vF) * Math.min(Math.abs(vF), 2.6 * dt);
    vF -= vF * .07 * dt;
    if (ein.drift) vF -= Math.sign(vF) * Math.min(Math.abs(vF), 3.5 * dt);
    const grip = ein.drift ? P.DRIFT_GRIP : P.GRIP * (1 - .38 * kl(schnell / P.MAX, 0, 1));
    // Arcade-Trick: beim Rutschen geht der Schwung nicht verloren, sondern wird wieder nach vorne gelenkt
    const weg = vR * (1 - Math.exp(-grip * dt)), zurueck = Math.abs(weg) * (ein.drift ? .9 : .55);
    vR -= weg; if (vF >= 0) vF = Math.min(Math.max(vF, P.MAX * (boost ? 1.35 : 1)), vF + zurueck);
    const ziel = ein.lenk * P.LENK * kl(schnell / 5, 0, 1) * (1 - .42 * kl(schnell / P.MAX, 0, 1)) * (ein.drift ? 1.3 : 1) * (vF < -.5 ? -1 : 1);
    a.om += (ziel - a.om) * Math.min(1, 11 * dt);
    // Hangabtrieb: bergab wird man schneller
    const hv = bodenY(a.x + fx * 1.5, a.z + fz * 1.5), hh = bodenY(a.x - fx * 1.5, a.z - fz * 1.5);
    vF -= P.G * .5 * kl((hv - hh) / 3, -.5, .5) * dt;
  } else {
    a.om += (ein.lenk * .9 - a.om) * Math.min(1, 4 * dt);   // ein bisschen Luftsteuerung
    a.vy -= P.G * dt;
  }
  a.vx = fx * vF + rx * vR; a.vz = fz * vF + rz * vR;
  a.th += a.om * dt;
  a.drift = a.boden && schnell > 11 && Math.abs(vR) > 3.2 ? Math.min(1, Math.abs(vR) / 9) : 0;
  // Bewegen + Boden
  const ax = a.x, az = a.z, ay = a.y;
  a.x += a.vx * dt; a.z += a.vz * dt;
  const H = bodenY(a.x, a.z);
  if (a.boden) {
    if (H - a.y > 1.1) {   // Stufe zu hoch (z. B. Schanze von hinten): wie eine Wand
      a.x = ax; a.z = az; const vn = Math.hypot(a.vx, a.vz); a.vx *= -.3; a.vz *= -.3; ereignis("crash", vn);
    } else {
      const vorher = a.y + a.vy * dt - .5 * P.G * dt * dt;
      if (vorher > H + .06 && schnell > 9) { a.boden = false; a.y = vorher; a.vy -= P.G * dt; a.luft = 0; }
      else { a.vy = kl((H - a.y) / dt, -30, 30); a.y = H; }
    }
  } else {
    a.y += a.vy * dt; a.luft += dt;
    if (a.y <= H) { a.y = H; ereignis("landung", a.luft, -a.vy); a.vy = 0; a.boden = true; a.luft = 0; }
  }
  // Kollisionen: zwei Kreise (vorne/hinten) gegen Kästen und Kreise
  fx = -Math.sin(a.th); fz = -Math.cos(a.th);
  for (const s of [1, -1]) {
    const cx = a.x + fx * P.ABST * s, cz = a.z + fz * P.ABST * s;
    for (const code of kollNahe(cx, cz)) {
      const typ = Math.floor(code / 1e6), idx = code % 1e6;
      let nx, nz, tief;
      if (typ === 0) {
        const b = KOLL.boxen[idx]; if (a.y + .6 < b.y0 || a.y > b.y1) continue;
        const dx = cx - b.x, dz = cz - b.z, lx = dx * b.ax + dz * b.az, lz = dx * b.bx + dz * b.bz;
        const qx = kl(lx, -b.hx, b.hx), qz = kl(lz, -b.hz, b.hz);
        if (Math.abs(lx) <= b.hx && Math.abs(lz) <= b.hz) {   // Mittelpunkt drin: kürzester Weg raus
          const px = b.hx - Math.abs(lx), pz = b.hz - Math.abs(lz);
          if (px < pz) { const sg = Math.sign(lx) || 1; nx = b.ax * sg; nz = b.az * sg; tief = px + P.R; }
          else { const sg = Math.sign(lz) || 1; nx = b.bx * sg; nz = b.bz * sg; tief = pz + P.R; }
        } else {
          const wx = b.x + b.ax * qx + b.bx * qz, wz = b.z + b.az * qx + b.bz * qz, d = Math.hypot(cx - wx, cz - wz);
          if (d >= P.R) continue; nx = (cx - wx) / (d || 1); nz = (cz - wz) / (d || 1); tief = P.R - d;
        }
      } else {
        const k = KOLL.kreise[idx]; if (k.aus || a.y + .6 < k.y0 || a.y > k.y1) continue;
        const d = Math.hypot(cx - k.x, cz - k.z); if (d >= P.R + k.r) continue;
        if (k.prop != null) { ereignis("prop", k, Math.hypot(a.vx, a.vz)); if (Math.hypot(a.vx, a.vz) > 4) continue; }
        nx = (cx - k.x) / (d || 1); nz = (cz - k.z) / (d || 1); tief = P.R + k.r - d;
      }
      a.x += nx * tief; a.z += nz * tief;
      const vn = a.vx * nx + a.vz * nz;
      if (vn < 0) { a.vx -= 1.25 * vn * nx; a.vz -= 1.25 * vn * nz; a.vx *= .92; a.vz *= .92; a.om += (fx * nz - fz * nx) * vn * .04 * s; if (-vn > 5) ereignis("crash", -vn); }
    }
  }
  // Wasser?
  if (istWasser(a.x, a.z) && a.y < WASSER_Y + .7) ereignis("wasser");
  // sichere Stelle merken (zum Zurücksetzen)
  a.sicherT -= dt;
  if (a.boden && a.sicherT <= 0 && !istWasser(a.x, a.z) && naechsteStrasse(a.x, a.z).rand < 0) { a.sicher = {x: a.x, z: a.z, th: a.th}; a.sicherT = 1; }
  a.boost = Math.max(0, a.boost - dt); a.boostCd = Math.max(0, a.boostCd - dt);
}

// ---------- Spiel ----------
const START_ZEIT = 60;
const vr = {el: null, zustand: "aus", raf: 0};
const lsG = (k, d) => (typeof lsGet === "function" ? lsGet(k, d) : d);
const lsS = (k, v) => { if (typeof lsSet === "function") lsSet(k, v); };
const esc2 = s => (typeof esc === "function" ? esc(s) : String(s).replace(/[&<>"']/g, ""));

// ----- Ton (Motor, Reifen, Effekte) -----
const ton = {ctx: null};
function tonStart() {
  if (ton.ctx) { ton.ctx.resume?.(); return; }
  try {
    const ctx = ton.ctx = new (window.AudioContext || window.webkitAudioContext)();
    ton.master = ctx.createGain(); ton.master.gain.value = .5 * lsG("lautstaerke", .5) * (vr.stumm ? 0 : 1); ton.master.connect(ctx.destination);
    ton.lp = ctx.createBiquadFilter(); ton.lp.type = "lowpass"; ton.lp.frequency.value = 600; ton.lp.connect(ton.master);
    ton.motor = ctx.createGain(); ton.motor.gain.value = 0; ton.motor.connect(ton.lp);
    ton.o1 = ctx.createOscillator(); ton.o1.type = "sawtooth"; ton.o1.connect(ton.motor); ton.o1.start();
    ton.o2 = ctx.createOscillator(); ton.o2.type = "square"; const g2 = ctx.createGain(); g2.gain.value = .35; ton.o2.connect(g2).connect(ton.motor); ton.o2.start();
    const len = ctx.sampleRate, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    ton.rauschen = buf;
    const q = ctx.createBufferSource(); q.buffer = buf; q.loop = true; const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1100; bp.Q.value = 2.5;
    ton.reifen = ctx.createGain(); ton.reifen.gain.value = 0; q.connect(bp).connect(ton.reifen).connect(ton.master); q.start();
  } catch { ton.ctx = null; }
}
function tonEffekt(art, staerke = 1) {
  const ctx = ton.ctx; if (!ctx || vr.stumm) return;
  const t = ctx.currentTime, g = ctx.createGain(); g.connect(ton.master);
  const rausch = (dauer, typ, freq, lautst) => { const q = ctx.createBufferSource(); q.buffer = ton.rauschen; const f = ctx.createBiquadFilter(); f.type = typ; f.frequency.value = freq; q.connect(f).connect(g); g.gain.setValueAtTime(lautst, t); g.gain.exponentialRampToValueAtTime(.001, t + dauer); q.start(t, Math.random()); q.stop(t + dauer); };
  const piep = (freq, start, dauer, typ = "sine", lautst = .25) => { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = typ; o.frequency.value = freq; og.gain.setValueAtTime(lautst, t + start); og.gain.exponentialRampToValueAtTime(.001, t + start + dauer); o.connect(og).connect(ton.master); o.start(t + start); o.stop(t + start + dauer); };
  if (art === "crash") { rausch(.35, "lowpass", 500, Math.min(1, .25 + staerke * .05)); piep(70, 0, .25, "sine", .5); }
  else if (art === "kasse") { piep(1320, 0, .12); piep(1760, .08, .3); }
  else if (art === "hupe") { piep(392, 0, .35, "square", .12); piep(494, 0, .35, "square", .1); }
  else if (art === "platsch") rausch(.9, "lowpass", 900, .7);
  else if (art === "landung") { piep(60, 0, .2, "sine", .45); rausch(.18, "lowpass", 300, .3); }
  else if (art === "boost") rausch(.6, "highpass", 1800, .25);
  else if (art === "klong") { piep(520, 0, .25, "triangle", .2); piep(780, .02, .2, "triangle", .12); }
  else if (art === "einsteigen") { piep(660, 0, .12); piep(880, .1, .18); }
  else if (art === "flattern") rausch(.5, "bandpass", 2400, .12);
}
function tonUpdate(a) {
  if (!ton.ctx) return;
  const v = Math.hypot(a.vx, a.vz), gang = Math.min(4, Math.floor(v / 9.5)), rpm = gang >= 4 ? Math.min(1, (v - 38) / 10 + .6) : (v % 9.5) / 9.5;
  const f = 48 + gang * 9 + rpm * 62 + (vr.ein.gas ? 8 : 0), t = ton.ctx.currentTime;
  ton.o1.frequency.setTargetAtTime(f, t, .05); ton.o2.frequency.setTargetAtTime(f * 1.505, t, .05);
  ton.lp.frequency.setTargetAtTime(380 + v * 22 + (vr.ein.gas ? 300 : 0), t, .08);
  ton.motor.gain.setTargetAtTime(vr.zustand === "spiel" ? .22 : .06, t, .1);
  ton.reifen.gain.setTargetAtTime(vr.zustand === "spiel" ? a.drift * .35 : 0, t, .05);
}

// ----- Szene aufbauen (einmal) -----
function szeneBauen() {
  const s = vr.szene = new T.Scene();
  s.background = new T.Color("#9fd0f2"); s.fog = new T.Fog("#bfe0f5", 160, 620);
  s.add(new T.HemisphereLight("#e8f5ff", "#6f8457", 1.7));
  const sonne = new T.DirectionalLight("#fff2d6", 1.7); sonne.position.set(-180, 260, 120); s.add(sonne);
  vr.welt = weltBauen(s);
  vr.auto3d = volvoBauen(); s.add(vr.auto3d.g, vr.auto3d.schatten);
  // Zielpfeil über dem Auto
  const pfeil = new T.Group(), pm = new T.MeshLambertMaterial({color: "#3ddc64", emissive: "#0d5a22"});
  const spitze = new T.Mesh(new T.ConeGeometry(.75, 1.4, 4).rotateX(-Math.PI / 2), pm); spitze.position.z = -1; pfeil.add(spitze);
  const schaft = new T.Mesh(new T.BoxGeometry(.5, .3, 1.4), pm); schaft.position.z = .3; pfeil.add(schaft);
  pfeil.visible = false; s.add(pfeil); vr.pfeil = pfeil;
  // Zielmarke: Lichtsäule + Ring
  const ziel = new T.Group();
  const saeule = new T.Mesh(new T.CylinderGeometry(4, 4, 60, 24, 1, true), new T.MeshBasicMaterial({color: "#3ddc64", transparent: true, opacity: .22, side: T.DoubleSide, depthWrite: false, fog: false}));
  saeule.position.y = 30; ziel.add(saeule);
  const ring = new T.Mesh(new T.RingGeometry(6.6, 8, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({color: "#3ddc64", transparent: true, opacity: .8, depthWrite: false}));
  ring.position.y = .3; ziel.add(ring); ziel.visible = false; s.add(ziel); vr.zielMarke = ziel;
  vr.kam = new T.PerspectiveCamera(68, 1, .5, 1400);
  // Verkehr, Fahrgäste, Tauben, Requisiten
  verkehrBauen(); requisitenBauen(); taubenBauen();
  vr.fahrgastPunkte = [];
  STRASSEN.forEach(st => { if (st.n === "Platanenallee") return; for (const [x, z] of abtasten(st.p, 26).slice(1, -1)) for (const sd of [-1, 1]) {
    const ns = naechsteStrasse(x, z), nx = -ns.sg.dz * sd, nz = ns.sg.dx * sd, px = x + nx * (st.b / 2 + 1.4), pz = z + nz * (st.b / 2 + 1.4);
    if (brueckeHoehe(px, pz, -99) == null && !istWasser(px, pz) && schanzeHoehe(px, pz) === 0 && naechsteStrasse(px, pz).rand > .5) vr.fahrgastPunkte.push({x: px, z: pz});
  } });
}
// Verkehr: Autos fahren auf den Asphaltstraßen hin und her
function verkehrBauen() {
  vr.verkehr = [];
  const wege = STRASSEN.filter(s => s.belag === "a");
  const FARBEN = ["#c0392b", "#2e86de", "#f1c40f", "#27ae60", "#8e44ad", "#e67e22", "#34495e", "#ecf0f1", "#16a085"];
  for (let i = 0; i < 12; i++) {
    const st = wege[i % wege.length], pkt = abtasten(st.p, 2), g = new T.Group(), farbe = FARBEN[i % FARBEN.length];
    box(1.8, .7, 4.2, farbe, 0, .6, 0, 0, g); box(1.6, .55, 2.1, "#253240", 0, 1.2, .2, 0, g); box(1.5, .08, 2, farbe, 0, 1.5, .2, 0, g);
    for (const [x, z] of [[-.8, -1.3], [.8, -1.3], [-.8, 1.3], [.8, 1.3]]) { const r = new T.Mesh(new T.CylinderGeometry(.32, .32, .24, 10).rotateZ(Math.PI / 2), mat("#1b1c1f")); r.position.set(x, .32, z); g.add(r); }
    vr.szene.add(g);
    vr.verkehr.push({g, pkt, i: Math.floor(zufall() * pkt.length), dir: zufall() < .5 ? 1 : -1, v: 7 + zufall() * 5, ox: 0, oz: 0, svx: 0, svz: 0, knapp: 0, getroffen: 0, x: 0, z: 0, th: 0});
  }
}
function verkehrUpdate(dt) {
  for (const n of vr.verkehr) {
    n.i += n.dir * n.v * dt / 2;
    if (n.i >= n.pkt.length - 1) { n.i = n.pkt.length - 1.001; n.dir = -1; } else if (n.i <= 0) { n.i = 0; n.dir = 1; }
    const k = Math.floor(n.i), t = n.i - k, [ax, az] = n.pkt[k], [bx, bz] = n.pkt[Math.min(k + 1, n.pkt.length - 1)];
    let tx = (bx - ax) * n.dir, tz = (bz - az) * n.dir; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    n.svx *= Math.exp(-2.5 * dt); n.svz *= Math.exp(-2.5 * dt); n.ox = n.ox * Math.exp(-.8 * dt) + n.svx * dt; n.oz = n.oz * Math.exp(-.8 * dt) + n.svz * dt;
    n.x = lerp(ax, bx, t) - tz * 2.6 + n.ox; n.z = lerp(az, bz, t) + tx * 2.6 + n.oz;
    const ziel = Math.atan2(-tx, -tz); n.th += winkelDiff(n.th, ziel) * Math.min(1, 6 * dt);
    n.g.position.set(n.x, bodenY(n.x, n.z), n.z); n.g.rotation.y = n.th;
    n.knapp = Math.max(0, n.knapp - dt); n.getroffen = Math.max(0, n.getroffen - dt);
  }
}
// Requisiten: Litfaßsäulen, Bänke, Mülleimer, Blumenkübel – fliegen weg, wenn man reinfährt
function requisitenBauen() {
  const typen = {
    saeule: {geo: new T.CylinderGeometry(.65, .65, 3, 12).translate(0, 1.5, 0), farbe: ["#e8a33d", "#d6573e", "#3f7fbf", "#5aa85a"], r: .7},
    bank: {geo: new T.BoxGeometry(1.9, .55, .65).translate(0, .45, 0), farbe: ["#8b5a35"], r: .8},
    muell: {geo: new T.CylinderGeometry(.35, .3, .95, 10).translate(0, .48, 0), farbe: ["#3a7d44"], r: .45},
    kuebel: {geo: new T.CylinderGeometry(.55, .4, .7, 10).translate(0, .35, 0), farbe: ["#c0643f"], r: .6}
  };
  const liste = [];
  STRASSEN.forEach((st, si) => { for (const [x, z] of abtasten(st.p, 31).slice(1, -1)) {
    const ns = naechsteStrasse(x, z), sd = (si + Math.round(x)) % 2 ? 1 : -1, nx = -ns.sg.dz * sd, nz = ns.sg.dx * sd;
    const px = x + nx * (st.b / 2 + .9), pz = z + nz * (st.b / 2 + .9);
    if (brueckeHoehe(px, pz, -99) != null || istWasser(px, pz) || schanzeHoehe(px, pz) > 0) continue;
    liste.push({typ: wahl(["saeule", "bank", "muell", "kuebel", "muell", "kuebel"]), x: px, z: pz, a: Math.atan2(-ns.sg.dz, ns.sg.dx)});
  } });
  vr.props = []; vr.propMesh = {};
  const c = new T.Color(), o = new T.Object3D();
  for (const [name, t] of Object.entries(typen)) {
    const eigene = liste.filter(p => p.typ === name), m = new T.InstancedMesh(t.geo, new T.MeshLambertMaterial({color: "#fff"}), eigene.length);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    eigene.forEach((p, i) => {
      const y = bodenY(p.x, p.z);
      Object.assign(p, {mesh: m, i, y, y0: y, fliegt: false, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, dx: 0, dz: 0, weg: 0});
      p.koll = kollKreis(p.x, p.z, t.r, -50, y + 2.5, {prop: vr.props.length});
      o.position.set(p.x, y, p.z); o.rotation.set(0, p.a, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(wahl(t.farbe)));
      vr.props.push(p);
    });
    vr.szene.add(m); vr.propMesh[name] = m;
  }
}
function propTreffer(k, v) {
  const p = vr.props[k.prop]; if (!p || p.fliegt) return;
  const a = vr.auto; p.fliegt = true; p.weg = 0; k.aus = true;
  p.vx = a.vx * .85 + (zufall() - .5) * 4; p.vz = a.vz * .85 + (zufall() - .5) * 4; p.vy = 5 + v * .22; p.rx = (zufall() - .5) * 10; p.rz = (zufall() - .5) * 10;
  tonEffekt("klong"); vr.statistik.umgefahren++;
}
function propsUpdate(dt) {
  const o = new T.Object3D(), geaendert = new Set();
  for (const p of vr.props) {
    if (!p.fliegt) continue;
    p.weg += dt;
    if (p.weg < 3) {
      p.vy -= 22 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; p.dx += p.rx * dt; p.dz += p.rz * dt;
      const h = bodenY(p.x, p.z); if (p.y < h) { p.y = h; p.vy *= -.35; p.vx *= .6; p.vz *= .6; p.rx *= .5; p.rz *= .5; }
      o.position.set(p.x, p.y, p.z); o.rotation.set(p.dx, p.a, p.dz); o.scale.setScalar(p.weg > 2.4 ? Math.max(.01, (3 - p.weg) / .6) : 1);
    } else if (p.weg > 25 && Math.hypot(vr.auto.x - p.x0, vr.auto.z - p.z0) > 40) {   // später wieder aufstellen
      p.fliegt = false; p.x = p.x0; p.z = p.z0; p.y = p.y0; p.dx = p.dz = 0; KOLL.kreise[p.koll].aus = false;
      o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.a, 0); o.scale.setScalar(1);
    } else continue;
    o.updateMatrix(); p.mesh.setMatrixAt(p.i, o.matrix); geaendert.add(p.mesh);
  }
  for (const m of geaendert) m.instanceMatrix.needsUpdate = true;
}
// Tauben: picken auf den Plätzen, flattern auf, wenn der Volvo kommt
function taubenBauen() {
  const orte = [[-140, -88], [-30, -62], [86, -2], [92, 194], [60, 280], [-100, 90], [-40, -82], [250, -140]];
  vr.tauben = [];
  for (const [cx, cz] of orte) for (let i = 0; i < 9; i++) {
    const a = zufall() * 7, r = 2 + zufall() * 5, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    vr.tauben.push({x0: x, z0: z, x, z, y: bodenY(x, z), th: zufall() * 7, fliegt: 0, vx: 0, vy: 0, vz: 0, phase: zufall() * 7, ort: [cx, cz]});
  }
  vr.taubenMesh = new T.InstancedMesh(new T.BoxGeometry(.32, .3, .5).translate(0, .2, 0), mat("#8d95a3"), vr.tauben.length);
  vr.fluegelMesh = new T.InstancedMesh(new T.BoxGeometry(1.1, .05, .3), mat("#6f7887"), vr.tauben.length);
  vr.taubenMesh.instanceMatrix.setUsage(T.DynamicDrawUsage); vr.fluegelMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  vr.szene.add(vr.taubenMesh, vr.fluegelMesh);
}
function taubenUpdate(dt, zeit) {
  const o = new T.Object3D(), a = vr.auto, v = Math.hypot(a.vx, a.vz);
  let flatter = false;
  vr.tauben.forEach((t, i) => {
    if (!t.fliegt && v > 3 && Math.hypot(a.x - t.x, a.z - t.z) < 11) {
      t.fliegt = .001; const w = Math.atan2(t.z - a.z, t.x - a.x) + (zufall() - .5); t.vx = Math.cos(w) * (5 + zufall() * 4); t.vz = Math.sin(w) * (5 + zufall() * 4); t.vy = 5 + zufall() * 3; flatter = true;
    }
    if (t.fliegt) {
      t.fliegt += dt; t.x += t.vx * dt; t.z += t.vz * dt; t.y += t.vy * dt; t.vy = Math.max(1.5, t.vy - 2 * dt); t.th = Math.atan2(-t.vx, -t.vz);
      if (t.fliegt > 14 && Math.hypot(a.x - t.x0, a.z - t.z0) > 30) { t.fliegt = 0; t.x = t.x0; t.z = t.z0; t.y = bodenY(t.x, t.z); }
    } else { t.phase += dt; if (Math.sin(t.phase * 1.3 + i) > .97) t.th += (zufall() - .5) * 2; }
    const pick = t.fliegt ? 0 : Math.max(0, Math.sin(t.phase * 6 + i)) * .5;
    o.position.set(t.x, t.y, t.z); o.rotation.set(pick, t.th, 0); o.scale.setScalar(t.fliegt > 10 ? Math.max(.01, 1 - (t.fliegt - 10) / 3) : 1); o.updateMatrix(); vr.taubenMesh.setMatrixAt(i, o.matrix);
    o.position.y = t.y + .28; o.rotation.set(0, t.th, t.fliegt ? Math.sin(zeit * 28 + i) * .7 : 0); o.scale.set(t.fliegt ? 1 : .45, 1, 1); o.updateMatrix(); vr.fluegelMesh.setMatrixAt(i, o.matrix);
  });
  vr.taubenMesh.instanceMatrix.needsUpdate = vr.fluegelMesh.instanceMatrix.needsUpdate = true;
  if (flatter) tonEffekt("flattern");
}

// ----- Fahrgäste -----
const HAUT = ["#f1c9a5", "#e0ac83", "#c68c5f", "#8d5a3b", "#f6d7bf"], KLEID = ["#e74c3c", "#3498db", "#9b59b6", "#f39c12", "#1abc9c", "#ecf0f1", "#2c3e50", "#e84393", "#00b894"];
function figur() {
  const g = new T.Group(), kleid = mat(wahl(KLEID));
  const koerper = new T.Mesh(new T.CylinderGeometry(.32, .38, 1.05, 10), kleid); koerper.position.y = 1.15; g.add(koerper);
  const kopf = new T.Mesh(new T.SphereGeometry(.27, 12, 10), mat(wahl(HAUT))); kopf.position.y = 1.95; g.add(kopf);
  const haar = new T.Mesh(new T.SphereGeometry(.29, 12, 8, 0, Math.PI * 2, 0, 1.3), mat(wahl(["#2d1e14", "#6b4426", "#d9b26a", "#1a1a1a", "#a0522d"]))); haar.position.y = 2; g.add(haar);
  for (const s of [-1, 1]) { const bein = new T.Mesh(new T.BoxGeometry(.2, .65, .22), mat("#2f3542")); bein.position.set(s * .14, .33, 0); g.add(bein); }
  const arm = new T.Mesh(new T.BoxGeometry(.16, .7, .16), kleid); arm.position.set(.45, 1.65, 0); arm.rotation.z = -2.5; g.add(arm); g.userData.arm = arm;
  return g;
}
function fahrgastNeu() {
  const a = vr.auto;
  for (let versuch = 0; versuch < 40; versuch++) {
    const p = wahl(vr.fahrgastPunkte), d = Math.hypot(p.x - a.x, p.z - a.z);
    if (d < 45 || d > 380 || vr.fahrgaeste.some(f => Math.hypot(f.x - p.x, f.z - p.z) < 25)) continue;
    const moeglich = ZIELE.filter(z => Math.hypot(z.x - p.x, z.z - p.z) > 110);
    const ziel = wahl(moeglich), weit = Math.hypot(ziel.x - p.x, ziel.z - p.z);
    const g = figur(); g.position.set(p.x, bodenY(p.x, p.z), p.z); g.rotation.y = zufall() * 7;
    const farbe = weit > 330 ? "#3ddc64" : weit > 200 ? "#ffd23f" : "#ff5a4f";
    const ring = new T.Mesh(new T.RingGeometry(2.3, 3, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({color: farbe, transparent: true, opacity: .85, depthWrite: false}));
    ring.position.y = .15; g.add(ring);
    vr.szene.add(g);
    vr.fahrgaeste.push({x: p.x, z: p.z, g, ziel, weit, farbe});
    return;
  }
}
function fahrgaesteUpdate(dt, zeit) {
  while (vr.fahrgaeste.length < 7) { const n = vr.fahrgaeste.length; fahrgastNeu(); if (vr.fahrgaeste.length === n) break; }
  const a = vr.auto, v = Math.hypot(a.vx, a.vz);
  for (const f of vr.fahrgaeste) {
    const d = Math.hypot(a.x - f.x, a.z - f.z);
    f.g.userData.arm.rotation.z = -2.5 + Math.sin(zeit * 8) * .4 * (d < 60 ? 1 : 0);
    if (d < 40) f.g.rotation.y = Math.atan2(a.x - f.x, a.z - f.z);
    if (!vr.fahrt && d < 7 && v < 4.5 && a.boden) einsteigen(f);
  }
  // alte, weit entfernte Wartende austauschen
  for (const f of [...vr.fahrgaeste]) if (Math.hypot(a.x - f.x, a.z - f.z) > 460) { vr.szene.remove(f.g); vr.fahrgaeste.splice(vr.fahrgaeste.indexOf(f), 1); }
}
function einsteigen(f) {
  vr.szene.remove(f.g); vr.fahrgaeste.splice(vr.fahrgaeste.indexOf(f), 1);
  const limit = Math.round(9 + f.weit / 8.5);
  vr.fahrt = {ziel: f.ziel, weit: f.weit, limit, rest: limit, trinkgeld: 0};
  vr.zielMarke.position.set(f.ziel.x, bodenY(f.ziel.x, f.ziel.z), f.ziel.z); vr.zielMarke.visible = true; vr.pfeil.visible = true;
  tonEffekt("einsteigen");
  sprechblase(wahl(["Zum", "Schnell zum", "Bitte zum", "Ab zum", "Fahr mich zum"]) + " " + f.ziel.n.replace(/^(Hauptbahnhof|Marktplatz.*|Schloss.*|Österberg|Anlagensee|Neckarinsel|Europaplatz)$/, m => m) + "!");
}
function fahrtUpdate(dt) {
  const f = vr.fahrt; if (!f) return;
  f.rest -= dt;
  const a = vr.auto, d = Math.hypot(a.x - f.ziel.x, a.z - f.ziel.z), v = Math.hypot(a.vx, a.vz);
  if (d < 8.5 && v < 5.5 && a.boden) {
    const fahrgeld = Math.round(4 + f.weit * .035), anteil = f.rest / f.limit;
    const bonus = anteil >= .5 ? 6 : anteil >= .2 ? 3 : 1, text = anteil >= .5 ? "Blitzschnell!" : anteil >= .2 ? "Gut gefahren!" : "Na endlich …";
    vr.geld += fahrgeld; vr.zeit += bonus; vr.statistik.fahrten++;
    tonEffekt("kasse");
    meldungZeigen(`${text} <b>+${fahrgeld} €</b> · <b>+${bonus} s</b>`, anteil >= .5 ? "gruen" : "gelb");
    fahrtEnde();
  } else if (f.rest <= 0) {
    meldungZeigen("„Zu langsam – ich steig aus!“", "rot"); fahrtEnde();
  }
}
function fahrtEnde() { vr.fahrt = null; vr.zielMarke.visible = false; vr.pfeil.visible = false; }

// ----- Tricks & Trinkgeld -----
function trick(name, wert) {
  const a = vr.auto; vr.combo.n = vr.combo.t > 0 ? vr.combo.n + 1 : 1; vr.combo.t = 3;
  const geld = vr.fahrt ? wert + Math.floor(vr.combo.n / 3) : 0;
  if (geld) { vr.geld += geld; vr.fahrt.trinkgeld += geld; vr.statistik.trinkgeld += geld; }
  tippZeigen(name + (vr.combo.n > 1 ? ` ×${vr.combo.n}` : ""), geld);
}
function ereignis(art, x, y) {
  if (art === "crash") { if (x > 7) { tonEffekt("crash", x); vr.wackeln = Math.min(1, x / 25); vr.combo.t = 0; } }
  else if (art === "landung") { if (x > .45) { tonEffekt("landung"); vr.wackeln = Math.min(.8, y / 30); trick("CRAZY JUMP", Math.round(1 + x * 3)); vr.statistik.sprung = Math.max(vr.statistik.sprung, x); } }
  else if (art === "wasser") platsch();
  else if (art === "prop") propTreffer(x, y);
}
function platsch() {
  if (vr.platsch) return;
  vr.platsch = 1.6; tonEffekt("platsch"); meldungZeigen("Platsch! Ab in den Neckar …", "blau");
  vr.statistik.baden++;
}

// ----- Anzeigen -----
function hudHTML() {
  return `<div class="vr-hud">
    <div class="vr-oben"><div class="vr-geld" id="vrGeld">0 €</div><div class="vr-zeit" id="vrZeit">60</div><button type="button" class="vr-knopf-klein" data-vr="pause" aria-label="Pause">⏸</button></div>
    <div class="vr-fahrt" id="vrFahrt" hidden></div>
    <div class="vr-tipp" id="vrTipp"></div><div class="vr-meldung" id="vrMeldung"></div><div class="vr-blase" id="vrBlase"></div>
    <canvas class="vr-karte" id="vrKarte" width="180" height="120" aria-hidden="true"></canvas>
    <div class="vr-tacho"><b id="vrTacho">0</b><small>km/h</small><i id="vrBoost"></i></div>
    <div class="vr-touch" id="vrTouch">
      <div class="vr-touch-l"><button type="button" data-t="links" aria-label="Links">◀</button><button type="button" data-t="rechts" aria-label="Rechts">▶</button></div>
      <div class="vr-touch-r"><button type="button" data-t="boost" class="klein" aria-label="Boost">⚡</button><button type="button" data-t="drift" class="klein" aria-label="Drift">↯</button><button type="button" data-t="bremse" aria-label="Bremse">▼</button><button type="button" data-t="gas" class="gas" aria-label="Gas">▲</button></div>
    </div></div>`;
}
let tippT = 0, meldT = 0, blaseT = 0;
function tippZeigen(text, geld) { const e = vr.el.querySelector("#vrTipp"); e.innerHTML = `${esc2(text)}${geld ? `<small>+${geld} € Trinkgeld</small>` : ""}`; e.classList.remove("an"); void e.offsetWidth; e.classList.add("an"); clearTimeout(tippT); tippT = setTimeout(() => e.classList.remove("an"), 1300); if (geld) tonEffekt("kasse"); }
function meldungZeigen(html, art) { const e = vr.el.querySelector("#vrMeldung"); e.innerHTML = html; e.className = "vr-meldung an " + (art || ""); clearTimeout(meldT); meldT = setTimeout(() => e.classList.remove("an"), 2600); }
function sprechblase(text) { const e = vr.el.querySelector("#vrBlase"); e.textContent = text; e.classList.add("an"); clearTimeout(blaseT); blaseT = setTimeout(() => e.classList.remove("an"), 2400); }
function karteHintergrund() {
  const c = document.createElement("canvas"); c.width = 360; c.height = 240; const g = c.getContext("2d"), sx = 360 / (KARTE.x1 - KARTE.x0), sz = 240 / (KARTE.z1 - KARTE.z0);
  const X = x => (x - KARTE.x0) * sx, Z = z => (z - KARTE.z0) * sz;
  g.fillStyle = "#5e8a4a"; g.fillRect(0, 0, 360, 240);
  g.fillStyle = "#3f82a8"; g.fillRect(0, Z(31), 360, (71 - 31) * sz); g.fillRect(0, Z(109), 360, 10 * sz);
  g.beginPath(); g.arc(X(-125), Z(228), 22 * sx, 0, 7); g.fill();
  g.fillStyle = "rgba(240,230,210,.55)"; for (const h of vr.welt.haeuser) g.fillRect(X(h.x) - 1, Z(h.z) - 1, 2.4, 2.4);
  g.lineCap = "round"; g.strokeStyle = "#d9d4c7";
  for (const st of STRASSEN) { g.lineWidth = Math.max(1.5, st.b * sx * 1.1); g.beginPath(); st.p.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.stroke(); }
  return {c, X, Z};
}
function karteZeichnen() {
  const cv = vr.el.querySelector("#vrKarte"), g = cv.getContext("2d"), {c, X, Z} = vr.karteBg ??= karteHintergrund(), k = cv.width / 360;
  g.setTransform(k, 0, 0, k, 0, 0); g.drawImage(c, 0, 0);
  for (const f of vr.fahrgaeste) { g.fillStyle = f.farbe; g.beginPath(); g.arc(X(f.x), Z(f.z), 4, 0, 7); g.fill(); }
  if (vr.fahrt) { g.fillStyle = "#3ddc64"; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(X(vr.fahrt.ziel.x), Z(vr.fahrt.ziel.z), 6, 0, 7); g.fill(); g.stroke(); }
  const a = vr.auto; g.save(); g.translate(X(a.x), Z(a.z)); g.rotate(-a.th); g.fillStyle = "#fff"; g.strokeStyle = "#111"; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(0, -8); g.lineTo(5, 6); g.lineTo(-5, 6); g.closePath(); g.fill(); g.stroke(); g.restore();
}
function hudUpdate() {
  const q = id => vr.el.querySelector(id), a = vr.auto, v = Math.hypot(a.vx, a.vz);
  q("#vrGeld").textContent = `${vr.geld} €`;
  const z = Math.max(0, vr.zeit); q("#vrZeit").textContent = Math.ceil(z); q("#vrZeit").classList.toggle("knapp", z < 10);
  q("#vrTacho").textContent = Math.round(v * 3.6);
  q("#vrBoost").style.width = (a.boostCd > 0 ? (1 - a.boostCd / 3) * 100 : 100) + "%"; q("#vrBoost").classList.toggle("an", a.boost > 0);
  const f = vr.fahrt, box = q("#vrFahrt");
  box.hidden = !f;
  if (f) { const d = Math.hypot(a.x - f.ziel.x, a.z - f.ziel.z); box.innerHTML = `<b>🚕 ${esc2(f.ziel.n)}</b><span>${Math.round(d)} m</span><i class="${f.rest < 6 ? "knapp" : ""}">${Math.max(0, Math.ceil(f.rest))}</i>`; }
}

// ----- Eingabe (Tastatur + Touch) -----
const tasten = new Set(), touch = new Set();
function eingabeLesen() {
  const t = k => tasten.has(k);
  const links = t("ArrowLeft") || t("KeyA") || touch.has("links"), rechts = t("ArrowRight") || t("KeyD") || touch.has("rechts");
  vr.ein = {gas: t("ArrowUp") || t("KeyW") || touch.has("gas") ? 1 : 0, bremse: t("ArrowDown") || t("KeyS") || touch.has("bremse") ? 1 : 0,
    lenk: (links ? 1 : 0) - (rechts ? 1 : 0), drift: t("Space") || touch.has("drift"), boost: t("ShiftLeft") || t("ShiftRight") || touch.has("boost")};
}
function tasteRunter(e) {
  if (!vr.el || vr.zustand === "aus") return;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
  if (e.code === "Escape" || e.code === "KeyP") { if (vr.zustand === "spiel") pause(true); else if (vr.zustand === "pause") pause(false); return; }
  if (e.code === "KeyH" && vr.zustand === "spiel") tonEffekt("hupe");
  if (e.code === "KeyM") { vr.stumm = !vr.stumm; lsS("vrStumm", vr.stumm); if (ton.master) ton.master.gain.value = vr.stumm ? 0 : .5 * lsG("lautstaerke", .5); }
  if (e.code === "KeyR" && vr.zustand === "spiel") zuruecksetzen();
  if (e.code === "KeyC") vr.kamNah = !vr.kamNah;
  tasten.add(e.code);
}
const tasteHoch = e => tasten.delete(e.code);
function zuruecksetzen() { const a = vr.auto, s = a.sicher; Object.assign(a, autoNeu(s.x, s.z, s.th)); a.sicher = s; }

// ----- Schleife -----
function schleife(jetzt) {
  vr.raf = requestAnimationFrame(schleife);
  const dt = Math.min(.05, (jetzt - (vr.letzt || jetzt)) / 1000); vr.letzt = jetzt; vr.uhr = (vr.uhr || 0) + dt;
  const a = vr.auto;
  if (vr.zustand === "spiel") {
    eingabeLesen();
    if (vr.platsch > 0) {   // im Neckar: kurz warten, dann zurück auf die Straße
      vr.platsch -= dt; a.vx *= .9; a.vz *= .9; a.y = Math.max(WASSER_Y - 1.4, a.y - dt * 2);
      if (vr.platsch <= 0) { vr.platsch = 0; zuruecksetzen(); }
    } else {
      if (vr.ein.boost && a.boostCd <= 0 && a.boden) { a.boost = 1.3; a.boostCd = 3; tonEffekt("boost"); }
      const n = Math.ceil(dt / (1 / 120));
      for (let i = 0; i < n; i++) physikSchritt(a, vr.ein, dt / n, ereignis);
    }
    // Drift-Trinkgeld
    if (a.drift > .3) { vr.driftZeit += dt; if (vr.driftZeit > .9) { vr.driftZeit = 0; trick("CRAZY DRIFT", 1); vr.statistik.drifts++; } } else vr.driftZeit = Math.max(0, vr.driftZeit - dt * 2);
    vr.combo.t -= dt;
    // Verkehr: Zusammenstöße & knapp vorbei
    for (const nn of vr.verkehr) {
      const d = Math.hypot(a.x - nn.x, a.z - nn.z), rel = Math.hypot(a.vx, a.vz);
      if (d < 3.3 && Math.abs(a.y - bodenY(nn.x, nn.z)) < 2) {
        const nx = (a.x - nn.x) / (d || 1), nz = (a.z - nn.z) / (d || 1), vn = a.vx * nx + a.vz * nz;
        a.x += nx * (3.3 - d); a.z += nz * (3.3 - d);
        if (vn < 0) { a.vx -= 1.4 * vn * nx; a.vz -= 1.4 * vn * nz; nn.svx -= nx * -vn * 1.2; nn.svz -= nz * -vn * 1.2; }
        if (!nn.getroffen) { tonEffekt("crash", rel); vr.wackeln = .5; vr.combo.t = 0; } nn.getroffen = 2;
      } else if (d < 4.8 && rel > 15 && !nn.knapp && !nn.getroffen) { nn.knapp = 3; trick("KNAPP VORBEI", 1); }
    }
    vr.zeit -= dt;
    fahrgaesteUpdate(dt, vr.uhr); fahrtUpdate(dt);
    if (vr.zeit <= 0) spielEnde();
  }
  if (vr.zustand !== "pause") { verkehrUpdate(dt); propsUpdate(dt); taubenUpdate(dt, vr.uhr); weltAnimieren(dt); }
  autoZeichnen(dt); kameraUpdate(dt);
  vr.renderer.render(vr.szene, vr.kam);
  if (vr.zustand === "spiel" || vr.zustand === "pause") { hudUpdate(); if ((vr.kartenTakt = (vr.kartenTakt || 0) + 1) % 3 === 0) karteZeichnen(); }
  tonUpdate(a);
}
function weltAnimieren(dt) {
  const w = vr.welt;
  for (const b of w.boote) { b.g.position.x += b.v * dt; if (b.g.position.x > 470) b.g.position.x = -470; if (b.g.position.x < -470) b.g.position.x = 470; b.g.rotation.y = b.v > 0 ? 0 : Math.PI; b.g.position.y = WASSER_Y + .25 + Math.sin(vr.uhr * 1.5 + b.phase) * .08; }
  if (w.zug) { w.zug.position.x += 16 * dt; if (w.zug.position.x > 520) w.zug.position.x = -620; }
  vr.zielMarke.rotation.y += dt * .6;
}
function autoZeichnen(dt) {
  const a = vr.auto, m = vr.auto3d, fx = -Math.sin(a.th), fz = -Math.cos(a.th);
  // Neigung aus dem Boden (vorne/hinten, links/rechts)
  const hv = bodenY(a.x + fx * 1.6, a.z + fz * 1.6), hh = bodenY(a.x - fx * 1.6, a.z - fz * 1.6);
  const hl = bodenY(a.x - fz * .9, a.z + fx * .9), hr = bodenY(a.x + fz * .9, a.z - fx * .9);
  const pitchZiel = a.boden ? Math.atan2(hv - hh, 3.2) : kl(a.vy * .02, -.35, .35), rollZiel = a.boden ? Math.atan2(hl - hr, 1.8) : 0;
  const vR = a.vx * Math.cos(a.th) - a.vz * Math.sin(a.th);
  m.pitch = lerp(m.pitch || 0, pitchZiel, Math.min(1, 12 * dt)); m.roll = lerp(m.roll || 0, rollZiel + kl(vR * .012, -.12, .12), Math.min(1, 8 * dt));
  m.g.position.set(a.x, a.y, a.z); m.g.rotation.set(0, 0, 0); m.g.rotation.order = "YXZ"; m.g.rotation.y = a.th; m.g.rotation.x = m.pitch; m.g.rotation.z = -m.roll;
  const v = a.vx * fx + a.vz * fz; a.raddreh += v * dt / .34; a.lenkVis = lerp(a.lenkVis, (vr.ein?.lenk || 0) * .45, Math.min(1, 10 * dt));
  for (const r of m.raeder) { r.r.rotation.x = -a.raddreh; if (r.vorne) r.halter.rotation.y = a.lenkVis; }
  m.flamme.visible = a.boost > 0; m.flamme.scale.z = .8 + Math.random() * .6;
  const sy = bodenY(a.x, a.z); m.schatten.position.set(a.x, sy + .12, a.z); m.schatten.rotation.z = a.th; m.schatten.material.opacity = .32 * kl(1 - (a.y - sy) / 12, .1, 1);
  if (vr.fahrt) {
    const p = vr.pfeil, dx = vr.fahrt.ziel.x - a.x, dz = vr.fahrt.ziel.z - a.z;
    p.position.set(a.x, a.y + 3.4 + Math.sin(vr.uhr * 4) * .12, a.z); p.rotation.y = Math.atan2(-dx, -dz);
  }
}
function kameraUpdate(dt) {
  const k = vr.kam, a = vr.auto;
  if (vr.zustand === "menue" || vr.zustand === "ende" || vr.zustand === "laden") {   // Rundflug über Tübingen
    const w = vr.uhr * .06; k.position.set(-60 + Math.cos(w) * 260, 95, 20 + Math.sin(w) * 220); k.lookAt(-90, 10, -40); k.fov = 55; k.updateProjectionMatrix(); return;
  }
  const v = Math.hypot(a.vx, a.vz), fx = -Math.sin(a.th), fz = -Math.cos(a.th);
  vr.kamTh = vr.kamTh == null ? a.th : vr.kamTh + winkelDiff(vr.kamTh, a.th) * Math.min(1, 4.2 * dt);
  const cfx = -Math.sin(vr.kamTh), cfz = -Math.cos(vr.kamTh), abst = vr.kamNah ? 6 : 9 + v * .05, hoch = vr.kamNah ? 2.6 : 3.4 + v * .03;
  const zx = a.x - cfx * abst, zz = a.z - cfz * abst, zy = Math.max(a.y + hoch, bodenY(zx, zz) + 1.5);
  const f = 1 - Math.exp(-7 * dt);
  vr.kamPos ??= new T.Vector3(zx, zy, zz);
  vr.kamPos.set(lerp(vr.kamPos.x, zx, f), lerp(vr.kamPos.y, zy, f * .8), lerp(vr.kamPos.z, zz, f));
  const w = vr.wackeln || 0; vr.wackeln = Math.max(0, w - dt * 2.5);
  k.position.set(vr.kamPos.x + (Math.random() - .5) * w * .6, vr.kamPos.y + (Math.random() - .5) * w * .6, vr.kamPos.z);
  k.lookAt(a.x + fx * 3, a.y + 1.3, a.z + fz * 3);
  const fov = 66 + 16 * kl(v / P.MAX, 0, 1.25) + (a.boost > 0 ? 6 : 0); k.fov = lerp(k.fov, fov, Math.min(1, 4 * dt)); k.updateProjectionMatrix();
}

// ----- Menüs, Start, Ende -----
const heuteTag = () => typeof berlinJetzt === "function" ? berlinJetzt().tag : new Date().toLocaleDateString("de-DE");
function menueZeigen(art, daten = {}) {
  const box = vr.el.querySelector(".vr-menue"), rekord = lsG("vrRekord", 0), tag = lsG("vrTag", {});
  box.hidden = false; vr.el.classList.toggle("im-menue", art !== "pause");
  if (art === "start") {
    box.innerHTML = `<div class="vr-karte-box"><h2>VOLVO-TAXI<small>Tübingen</small></h2>
      <p>Schnapp dir Fahrgäste und bring sie ans Ziel, bevor die Zeit abläuft. Schnelle Fahrten geben Extrazeit – Drifts, Sprünge und knappe Manöver bringen Trinkgeld.</p>
      <ul class="vr-steuerung"><li><kbd>W</kbd><kbd>↑</kbd> Gas</li><li><kbd>S</kbd><kbd>↓</kbd> Bremse / zurück</li><li><kbd>A</kbd><kbd>D</kbd> Lenken</li><li><kbd>Leertaste</kbd> Drift</li><li><kbd>Shift</kbd> Boost</li><li><kbd>H</kbd> Hupe · <kbd>R</kbd> zurücksetzen · <kbd>C</kbd> Kamera · <kbd>M</kbd> Ton</li></ul>
      <p class="vr-klein">Farbige Ringe = wartende Fahrgäste: <b style="color:#3ddc64">grün</b> weite Fahrt · <b style="color:#ffd23f">gelb</b> mittel · <b style="color:#ff5a4f">rot</b> kurz. Einsteigen: langsam in den Ring fahren.</p>
      ${rekord ? `<p class="vr-rekord">🏆 Dein Rekord: <b>${rekord} €</b></p>` : ""}
      <p class="vr-klein">${tag.tag === heuteTag() ? "Sternenstaub hast du heute schon bekommen – fahr für den Rekord!" : "Einmal am Tag gibt's Sternenstaub für deine Einnahmen (bis 60 ✨)."}</p>
      <div class="vr-knoepfe"><button type="button" class="vr-los" data-vr="start">Schicht starten 🚕</button><button type="button" class="vr-grau" data-vr="zu">Schließen</button></div></div>`;
  } else if (art === "pause") {
    box.innerHTML = `<div class="vr-karte-box klein"><h2>Pause</h2><div class="vr-knoepfe senkrecht"><button type="button" class="vr-los" data-vr="weiter">Weiter</button><button type="button" class="vr-grau" data-vr="start">Neu starten</button><button type="button" class="vr-grau" data-vr="menue">Schicht beenden</button></div></div>`;
  } else if (art === "ende") {
    const s = daten;
    box.innerHTML = `<div class="vr-karte-box"><h2>Schicht vorbei!</h2>
      <div class="vr-ergebnis"><b>${s.geld} €</b><small>${s.neuerRekord ? "🏆 Neuer Rekord!" : `Rekord: ${rekord} €`}</small></div>
      <div class="vr-werte"><span><b>${s.fahrten}</b>Fahrten</span><span><b>${s.trinkgeld} €</b>Trinkgeld</span><span><b>${s.drifts}</b>Drifts</span><span><b>${s.sprung.toFixed(1)} s</b>längster Sprung</span><span><b>${s.umgefahren}</b>umgefahren</span><span><b>${s.baden}×</b>im Neckar</span></div>
      ${s.lohn ? `<p class="vr-lohn">+${s.lohn} ✨ Sternenstaub</p>` : `<p class="vr-klein">${s.schonHeute ? "Sternenstaub gibt es einmal am Tag – morgen wieder!" : "Für Sternenstaub brauchst du ein paar Euro mehr."}</p>`}
      <div class="vr-knoepfe"><button type="button" class="vr-los" data-vr="start">Nochmal</button><button type="button" class="vr-grau" data-vr="zu">Schließen</button></div></div>`;
  }
}
function spielStarten() {
  tonStart();
  const a = vr.auto = autoNeu(91, -24, Math.PI);
  vr.kamTh = null; vr.kamPos = null;
  vr.geld = 0; vr.zeit = START_ZEIT; vr.fahrt = null; vr.combo = {n: 0, t: 0}; vr.driftZeit = 0; vr.platsch = 0; vr.wackeln = 0;
  vr.statistik = {fahrten: 0, trinkgeld: 0, drifts: 0, sprung: 0, umgefahren: 0, baden: 0};
  for (const f of vr.fahrgaeste || []) vr.szene.remove(f.g);
  vr.fahrgaeste = []; fahrtEnde();
  tasten.clear(); touch.clear();
  vr.zustand = "spiel"; vr.el.querySelector(".vr-menue").hidden = true; vr.el.classList.remove("im-menue");
  meldungZeigen("Los geht's – such dir einen Fahrgast!", "gruen");
  void a;
}
function spielEnde() {
  vr.zustand = "ende"; fahrtEnde();
  const geld = vr.geld, rekord = lsG("vrRekord", 0), neuerRekord = geld > rekord;
  if (neuerRekord) lsS("vrRekord", geld);
  const tag = lsG("vrTag", {}), schonHeute = tag.tag === heuteTag();
  let lohn = 0;
  if (!schonHeute) {
    lohn = Math.min(60, Math.round(geld / 3));
    if (lohn > 0 && typeof gStand === "function") {
      const s = gStand(); s.staub += lohn; gSpeichern(s); try { gLeisteZeigen(); } catch {}
      lsS("vrTag", {tag: heuteTag(), lohn});
    }
  }
  menueZeigen("ende", {...vr.statistik, geld, neuerRekord, lohn, schonHeute});
}
function pause(an) {
  if (an && vr.zustand === "spiel") { vr.zustand = "pause"; menueZeigen("pause"); ton.ctx?.suspend?.(); }
  else if (!an && vr.zustand === "pause") { vr.zustand = "spiel"; vr.el.querySelector(".vr-menue").hidden = true; tasten.clear(); touch.clear(); ton.ctx?.resume?.(); vr.letzt = 0; }
}
function groesse() {
  if (!vr.renderer) return;
  const b = window.innerWidth, h = window.innerHeight;
  vr.renderer.setSize(b, h, false); vr.kam.aspect = b / h; vr.kam.updateProjectionMatrix();
}
function schliessen() {
  if (vr.zustand === "spiel" && !confirm("Schicht abbrechen? Die Einnahmen zählen dann nicht.")) return;
  cancelAnimationFrame(vr.raf); vr.zustand = "aus"; vr.letzt = 0;
  vr.el.classList.remove("offen"); document.body.style.overflow = "";
  ton.ctx?.suspend?.();
}
async function oeffnen() {
  if (!vr.el) {
    vr.el = document.createElement("div"); vr.el.className = "vr"; vr.el.setAttribute("role", "dialog"); vr.el.setAttribute("aria-label", "Volvo-Taxi Tübingen");
    vr.el.innerHTML = `<canvas class="vr-3d"></canvas>${hudHTML()}<div class="vr-menue"></div><button type="button" class="vr-zu" data-vr="zu" aria-label="Schließen">✕</button>`;
    document.body.appendChild(vr.el);
    vr.el.addEventListener("click", e => {
      const b = e.target.closest("[data-vr]"); if (!b) return;
      const was = b.dataset.vr;
      if (was === "start") spielStarten(); else if (was === "zu") schliessen(); else if (was === "pause") pause(true); else if (was === "weiter") pause(false);
      else if (was === "menue") { vr.zustand = "menue"; fahrtEnde(); menueZeigen("start"); }
    });
    // Touch-Knöpfe (mehrere gleichzeitig)
    vr.el.querySelectorAll("[data-t]").forEach(b => {
      const an = e => { e.preventDefault(); touch.add(b.dataset.t); b.classList.add("an"); try { b.setPointerCapture(e.pointerId); } catch {} if (vr.zustand === "spiel") tonStart(); };
      const aus = () => { touch.delete(b.dataset.t); b.classList.remove("an"); };
      b.addEventListener("pointerdown", an); b.addEventListener("pointerup", aus); b.addEventListener("pointercancel", aus); b.addEventListener("lostpointercapture", aus);
      b.addEventListener("contextmenu", e => e.preventDefault());
    });
    if (matchMedia("(pointer: coarse)").matches) vr.el.classList.add("touch");
    window.addEventListener("pointerdown", e => { if (e.pointerType === "touch" && vr.el) vr.el.classList.add("touch"); }, {passive: true});
    document.addEventListener("keydown", tasteRunter); document.addEventListener("keyup", tasteHoch);
    window.addEventListener("blur", () => tasten.clear());
    document.addEventListener("visibilitychange", () => { if (document.hidden) pause(true); });
    window.addEventListener("resize", groesse);
    vr.stumm = !!lsG("vrStumm", false);
  }
  vr.el.classList.add("offen"); document.body.style.overflow = "hidden";
  try { window.menuZu?.(); } catch {}
  if (!vr.renderer) {
    vr.el.querySelector(".vr-menue").hidden = false;
    vr.el.querySelector(".vr-menue").innerHTML = `<div class="vr-karte-box klein"><h2>VOLVO-TAXI<small>Tübingen</small></h2><p class="vr-klein">Tübingen wird gebaut …</p></div>`;
    vr.zustand = "laden";
    try { T ??= await import(THREE_URL); }
    catch { vr.el.querySelector(".vr-menue").innerHTML = `<div class="vr-karte-box klein"><h2>Hoppla</h2><p>Die 3D-Grafik konnte nicht geladen werden. Prüf deine Internetverbindung.</p><div class="vr-knoepfe"><button type="button" class="vr-grau" data-vr="zu">Schließen</button></div></div>`; return; }
    const fein = !matchMedia("(pointer: coarse)").matches;
    vr.renderer = new T.WebGLRenderer({canvas: vr.el.querySelector(".vr-3d"), antialias: fein, powerPreference: "high-performance"});
    vr.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, fein ? 1.5 : 1.25));
    szeneBauen();
    vr.auto = autoNeu(91, -24, Math.PI); vr.fahrgaeste = []; vr.ein = {gas: 0, bremse: 0, lenk: 0};
    groesse();
  }
  vr.zustand = "menue"; menueZeigen("start");
  cancelAnimationFrame(vr.raf); vr.letzt = 0; vr.raf = requestAnimationFrame(schleife);
}
window.vrOeffnen = oeffnen;
// nur für Tests
window.__vr = {autoNeu, vr, bodenY, KOLL, P, physikSchritt, ZIELE};
})();
