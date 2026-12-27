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
const ziel = (x, y, z, o = {}) => ({t: "ziel", x, y, z, ...o});
const boost = (x, z, y, o = {}) => ({t: "boost", x, z, y, ...o});
const sprungfeld = (x, z, y, o = {}) => ({t: "sprung", x, z, y, kraft: 28, ...o});
const beweg = (x, z, b, l, y, o = {}) => ({t: "beweg", x, z, b, l, y, amp: 8, w: 1.2, ph: 0, ...o});   // Pendel-Plattform (schwingt quer hin und her)
const schieber = (x, z, b, l, y0, y1, o = {}) => ({t: "schieber", x, z, b, l, y0, y1, amp: 10, w: 1.5, ph: 0, ...o});   // Schiebewand quer über den Weg
const brech = (x, z, b, l, y, o = {}) => ({t: "brech", x, z, b, l, y, ...o});   // bröckelt kurz nach dem Drüberfahren weg
const barriere = (x, z, b, l, y0, y1, o = {}) => ({t: "barriere", x, z, b, l, y0, y1, ...o});   // Geisterwand: nur mit Geisterfahrt passierbar

// ---------- Kurs-Bauer: legt Teile entlang eines Pfads ab (für die kurvigen Level ab 9) ----------
// Der Stift hat Position (x, z), Höhe y und Richtung h (0 = vorwärts/−z, positiv = nach links).
// Jede Operation setzt Teile und schiebt den Stift weiter. „weg“ ist die Ideallinie mit Hinweisen (S = springen,
// D = Doppelsprung, T = Dreifachsprung, F = Fähigkeit, L/R = zur linken/rechten Wand lenken) – nur für Tests.
function flug(vy0, extra, dy, v) {   // Wo ist der Volvo im Fangfenster einer Schiene auf Höhe dy? (wie grindSuchen: fallend, −0,8 … +1,6 m)
  let t = 0, y = 0, vy = vy0, n = extra, d1 = null; const dt = 1 / 240;
  while (t < 5) { if (n > 0 && vy < .6) { vy = Math.max(vy, 0) * .3 + 13; n--; } vy -= 27 * dt; y += vy * dt; t += dt;
    const im = vy <= 4 && y - dy > -.8 && y - dy < 1.6; if (im && d1 == null) d1 = v * t; if (!im && d1 != null) return [d1, v * t]; if (y < dy - 3 && vy < 0) break; }
  return d1 == null ? null : [d1, d1 + 3];
}
function kurs(bau) {
  const k = {x: 0, z: 12, y: 0, h: 0}, teile = [], weg = [], luftIdx = new Set();   // luftIdx: Wegpunkte in der Luft (dort nie einen Checkpoint)
  const vor = (d, q = 0, h = k.h) => [k.x - Math.sin(h) * d + Math.cos(h) * q, k.z - Math.cos(h) * d - Math.sin(h) * q];
  const wp = (akt = 0) => weg.push([+k.x.toFixed(2), +k.y.toFixed(2), +k.z.toFixed(2), akt]);
  const geh = (d, dy = 0, schritt = 6, akt = 0, luft = false) => {   // geradeaus laufen und unterwegs Wegpunkte setzen
    const n = Math.max(1, Math.ceil(d / schritt)), y0 = k.y;
    for (let i = 1; i <= n; i++) { [k.x, k.z] = vor(d / n); k.y = y0 + dy * i / n; if (i === n && akt) wp(akt); else wp(); if (luft) luftIdx.add(weg.length - 1); }
    [k.x, k.z] = [k.x, k.z];
  };
  const markieren = (z, bis = weg.length - 1, n = 4) => { for (let i = Math.max(0, bis - n); i <= bis; i++) if (!weg[i][3]) weg[i][3] = z; };   // Hinweis für den Test-Bot: hier auf bewegliche Teile achten
  const api = {
    k, teile, weg,
    // Plattform geradeaus (mit dy: Rampe). o.b = Breite, o.brech = bröckelt
    gerade(len, o = {}) {
      const b = o.b ?? 10, dy = o.dy || 0;
      if (o.brech) { const n = Math.ceil(len / 8); for (let i = 0; i < n; i++) { const [cx, cz] = vor(len * (i + .5) / n, o.q || 0); teile.push(brech(cx, cz, b, len / n + .3, k.y, {ry: k.h})); } }
      else { const [cx, cz] = vor(len / 2, o.q || 0);
        if (dy) teile.push(rampe(cx, cz, b, len + .4, k.y, k.y + dy, {ry: k.h, kurve: o.kurve}));
        else teile.push(platte(cx, cz, b, len + .4, k.y, {ry: k.h})); }
      geh(len, dy); if (o.akt) weg[weg.length - 1][3] = o.akt; return api;
    },
    // Kurve auf Plattform-Stücken: Winkel w (+ = links), Radius r, o.dy = Höhenänderung über die ganze Kurve
    bogen(w, r, o = {}) {
      const b = o.b ?? 10, n = Math.max(2, Math.ceil(Math.abs(w) * r / (o.seg || 6))), dt = w / n, c = 2 * r * Math.sin(Math.abs(dt) / 2), dyS = (o.dy || 0) / n;
      // Steigende Kurven: alle Stücke teilen sich eine Höhenfunktion über den Winkel um den Kurvenmittelpunkt (sonst gäbe es kleine Stufen an den Stößen)
      const sg = Math.sign(w), mx = k.x - Math.cos(k.h) * r * sg, mz = k.z + Math.sin(k.h) * r * sg, bh = dyS ? {cx: mx, cz: mz, a0: Math.atan2(k.z - mz, k.x - mx), da: -w, y0: k.y, dy: o.dy} : null;
      for (let i = 0; i < n; i++) {
        const hm = k.h + dt / 2, [cx, cz] = vor(c / 2, 0, hm), Ls = c + b * Math.abs(dt) + .6;
        if (dyS) { const st = dyS / c, ex = (Ls - c) / 2; teile.push(rampe(cx, cz, b, Ls, k.y - st * ex, k.y + dyS + st * ex, {ry: hm, seg: true, bh: {...bh, tm: (i + .5) / n}})); }
        else teile.push((o.brech ? brech : platte)(cx, cz, b, Ls, k.y, {ry: hm, seg: true}));
        [k.x, k.z] = vor(c, 0, hm); k.h += dt; k.y += dyS; wp();
      }
      return api;
    },
    // Lücke + Landeplattform, die lang genug ist für die Flugweite bei Vollgas (akt: S/D = Sprung, G = vom Schienenende, 0 = rollen lassen)
    sprung(d, dy = 0, akt = "S", o = {}) {
      const v = o.v ?? 38, t = akt === "D" ? .556 + (13 + Math.sqrt(169 + 54 * Math.max(0, 4.17 - dy))) / 27 : akt === "G" ? (14 + Math.sqrt(Math.max(0, 196 - 54 * dy))) / 27
        : akt === "S" || akt === "SL" || akt === "SR" ? (15 + Math.sqrt(Math.max(0, 225 - 54 * dy))) / 27 : Math.sqrt(Math.max(.05, -2 * dy / 27));
      api.luecke(d, dy, akt === "G" ? 0 : akt); return api.gerade(Math.max(o.len ?? 12, v * t - d + 16), o);
    },
    luecke(d, dy = 0, akt = "S", schritt = 8) { k.absprung = Math.max(0, weg.length - 1); if (akt) { const w = weg[weg.length - 1]; if (w) w[3] = typeof w[3] === "string" && /v\d/.test(w[3]) ? w[3] + akt : akt; else wp(akt); } geh(d, dy, schritt, 0, true); return api; },
    // Schiene: o.vor = gerades Anfangsstück, w = Kurvenwinkel danach, dy = Höhenänderung
    schiene(len, o = {}) {
      const vorL = Math.min(len, o.vor ?? 14), rest = len - vorL, w = o.w || 0, y0 = k.y, dy = o.dy || 0, pts = [[k.x, k.y, k.z]];
      const n1 = Math.max(1, Math.ceil(vorL / 5)); for (let i = 1; i <= n1; i++) { [k.x, k.z] = vor(vorL / n1); k.y = y0 + dy * (vorL * i / n1) / len; pts.push([k.x, k.y, k.z]); wp(); luftIdx.add(weg.length - 1); }
      if (rest > 0) { const n = Math.max(2, Math.ceil(rest / 4)), s = rest / n;
        for (let i = 1; i <= n; i++) { const hm = k.h + w / n / 2; [k.x, k.z] = vor(s, 0, hm); k.h += w / n; k.y = y0 + dy * (vorL + s * i) / len; pts.push([k.x, k.y, k.z]); wp(); luftIdx.add(weg.length - 1); } }
      { const [ax, , az] = pts[pts.length - 2], [bx, , bz] = pts[pts.length - 1]; k.h = Math.atan2(-(bx - ax), -(bz - az)); }   // Richtung = letztes Stück (so fliegt man am Ende ab)
      teile.push(schiene(pts.map(p => p.map(v => +v.toFixed(2))), {eng: !!o.eng})); return api;
    },
    // Surf-Rampe (First auf Stifthöhe + o.oben, Standard −3), gebogen mit o.w; der Stift liegt danach auf First-Höhe
    surf(len, o = {}) {
      k.y += o.oben ?? -3; const w = o.w || 0, n = Math.max(1, Math.ceil(Math.abs(w) / .07)), s = len / n, br = o.breit ?? 8, h = o.h ?? 10;
      for (let i = 0; i < n; i++) { const hm = k.h + w / n / 2, [cx, cz] = vor(s / 2, 0, hm); teile.push(surf(cx, cz, s + (n > 1 ? 2 : 0), br, h, k.y, {ry: hm}));
        for (let j = 1; j <= 2; j++) { const [x, z] = vor(s * j / 2, 0, hm); weg.push([+x.toFixed(2), +k.y.toFixed(2), +z.toFixed(2), 0]); luftIdx.add(weg.length - 1); }
        [k.x, k.z] = vor(s, 0, hm); k.h += w / n; }
      return api;
    },
    // Wand zum Wallrun neben dem Weg (seite +1 = rechts, −1 = links); der Stift bleibt stehen
    wand(len, seite, o = {}) { const q = seite * (o.abst ?? 3.6), [cx, cz] = vor((o.ab || 0) + len / 2, q); teile.push(wand(cx, cz, 1.6, len, k.y - (o.unten ?? 14), k.y + (o.oben ?? 9), {ry: k.h + (o.dw || 0), eng: !!o.eng})); return api; },
    // Flug auf eine schwebende Schiene: Abstand so, dass man genau ins Fangfenster fällt (S = Sprung, G = vom Schienenende, D = Doppelsprung)
    fang(len, dy, o = {}) {
      const akt = o.akt ?? "S", f = flug(akt === "G" ? 14 : 15, akt === "D" ? 1 : akt === "T" ? 2 : 0, dy, o.v ?? (akt === "S" ? 38 : 35));
      if (!f) throw new Error("Schiene nicht erreichbar: " + dy);
      api.luecke(Math.max(2, f[0] - (o.vorweg ?? 1.5)), dy, akt === "G" ? 0 : akt);
      return api.schiene(len, {eng: o.eng ?? true, w: o.w, vor: o.vorL ?? Math.min(len, 6), dy: o.sdy || 0});
    },
    // Kletterturm: Sprung gegen die Wand (Gas halten = hochfahren), oben über die Dachfläche
    turmSprung(g, h, o = {}) { const tief = o.tief ?? 14, [cx, cz] = vor(g + tief / 2); teile.push(wand(cx, cz, o.b ?? 10, tief, k.y + h - (o.hoehe ?? 34), k.y + h, {ry: k.h, turm: true}));
      api.luecke(g, h, o.akt ?? "S"); geh(tief, 0, 5); return api; },
    // Säulen: kleine Plattformen, für die man das Tempo genau treffen muss (Hinweis vNN für den Test-Bot = Zieltempo)
    saeulen(liste, o = {}) {
      for (const [nr, [g, dy, l]] of liste.entries()) {
        const t = (15 + Math.sqrt(Math.max(0, 225 - 54 * dy))) / 27, v = Math.round((g + l + (o.extra ?? 0)) / t);
        let i = weg.length - 1, s = 0; while (i > 0 && s < (nr ? l + 1 : Math.max(l + 1, o.anlauf ?? 0))) { s += Math.hypot(weg[i][0] - weg[i - 1][0], weg[i][2] - weg[i - 1][2]); i--; }
        weg[i][3] = (weg[i][3] || "") + "v" + v;
        api.luecke(g, dy, "S").gerade(l, {b: o.b ?? 6});
      }
      const L = weg[weg.length - 1]; L[3] = (L[3] || "") + "v0"; return api;
    },
    turm(o = {}) { const [cx, cz] = vor((o.ab ?? 6) + 7); teile.push(wand(cx, cz, o.b ?? 16, 14, k.y - (o.unten ?? 12), k.y + o.hoch, {ry: k.h, turm: true})); return api; },
    pendel(len, o = {}) { markieren("P", k.absprung); const [cx, cz] = vor(len / 2); teile.push(beweg(cx, cz, o.b ?? 10, len, k.y, {ry: k.h, amp: o.amp ?? 8, w: o.w ?? 1.2, ph: o.ph || 0})); geh(len); return api; },
    schieber(o = {}) { markieren("Q", weg.length - 1, 7); const [cx, cz] = vor(o.ab ?? 0); teile.push(schieber(cx, cz, o.b ?? 12, o.dicke ?? 3, k.y - 2, k.y + (o.hoch ?? 7), {ry: k.h, amp: o.amp ?? 11, w: o.w ?? 1.6, ph: o.ph || 0})); return api; },
    barriere(o = {}) { const [cx, cz] = vor(o.ab ?? 0); teile.push(barriere(cx, cz, o.b ?? 160, o.dicke ?? 4, k.y - 45, k.y + 55, {ry: k.h})); return api; },
    // LKW-Konvoi quer über den Weg (o.ab = Abstand zur Straßenmitte, spuren = [{v, ab, abstand}], o.richtung ±1)
    quer(o = {}) {
      const [cx, cz] = vor(o.ab ?? 14), n = o.spuren.length, sp = o.spuren.map((s, i) => ({x: (i - (n - 1) / 2) * 5, ...s}));
      teile.push(konvoi({spuren: sp, z0: o.lang ?? 120, z1: -(o.lang ?? 120), y: k.y + (o.hoch ?? 1.2), abstand: o.abstand ?? 26, ry: k.h + (o.richtung === -1 ? -Math.PI / 2 : Math.PI / 2), px: cx, pz: cz, quer: true}));
      return api;
    },
    // Konvoi in Fahrtrichtung (Clustertruck): Stift läuft mit
    konvoi(len, o = {}) {
      const [cx, cz] = vor(len / 2), sp = o.spuren || [{x: -5, v: 15, ab: 6}, {x: 0, v: 18, ab: 0}, {x: 5, v: 12, ab: 11}];
      teile.push(konvoi({spuren: sp, z0: len / 2 + 10, z1: -len / 2, y: k.y + (o.hoch ?? 0), abstand: o.abstand ?? 22, ry: k.h, px: cx, pz: cz})); geh(len, 0, 8); return api;
    },
    cp(zurueck = 22) {   // Checkpoint ein Stück hinter den Stift legen (Anlauf nach dem Respawn), aber nie über eine Lücke zurück
      let i = weg.length - 1, s = 0; while (i > 0 && s < zurueck && !luftIdx.has(i - 1)) { s += Math.hypot(weg[i][0] - weg[i - 1][0], weg[i][2] - weg[i - 1][2]); i--; }
      const p = weg[i] || [k.x, k.y, k.z], q = weg[Math.min(weg.length - 1, i + 1)] || p, h = q === p ? k.h : Math.atan2(-(q[0] - p[0]), -(q[2] - p[2]));
      teile.push(cp(p[0], p[1], p[2], {ry: h})); return api; },
    ziel() { teile.push(ziel(k.x, k.y, k.z, {ry: k.h})); return api; },
    boost(ab = 4) { const [x, z] = vor(ab); teile.push(boost(x, z, k.y, {ry: k.h})); return api; },
    feld(ab = 3, kraft = 28) { const [x, z] = vor(ab); teile.push(sprungfeld(x, z, k.y, {kraft, ry: k.h})); return api; },
    akt(a) { if (weg.length) weg[weg.length - 1][3] = a; return api; },
    versatz(q) { [k.x, k.z] = vor(0, q); wp(); return api; },
    dreh(w) { k.h += w; return api; }
  };
  bau(api);
  return {teile, weg};
}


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
// ---------- Level 9–28: kurvig, schwer, mit Gimmick-Leveln (dort ist genau eine Katzen-Fähigkeit eingebaut) ----------
const NL = (meta, fn) => ({...meta, ...kurs(fn)});
const PI = Math.PI;
LEVEL.push(
  NL({id: "kurven", name: "Kurvenstar", ort: "Alter Botanischer Garten", schwer: 3, zeiten: [18, 24, 33], farbe: ["#22223b", "#f2e9e4", "#c9ada7"],
    text: "Schmale Plattformen in engen Kurven – jede Lücke kommt direkt aus einer Kurve heraus.",
    tipp: "Vor jeder Lücke kurz gerade ausrichten, dann springen. In der Luft ändert Lenken nicht die Flugbahn!"},
    k => k.gerade(50, {b: 12}).bogen(-.9, 40).gerade(14).sprung(28, -2).bogen(1.5, 34).gerade(14).sprung(30, 0).cp()
      .bogen(-1.3, 32).gerade(10, {dy: 3}).sprung(34, -4).bogen(.9, 42).gerade(8).schiene(60, {vor: 12, w: -.9, dy: 2}).sprung(30, -3, "G", {b: 14, len: 34}).ziel()),
  NL({id: "spirale", name: "Wendeltreppe", ort: "Stiftskirche", schwer: 3, zeiten: [19, 25, 35], farbe: ["#3d405b", "#f4f1de", "#e07a5f"],
    text: "Eine Spirale rund um den Kirchturm hinauf, oben ab ins Leere und auf der anderen Seite wieder hinunter.",
    tipp: "Auf der Spirale Gas halten und gleichmäßig lenken. Wer runterfällt, landet eine Runde tiefer."},
    k => k.gerade(40, {b: 12}).bogen(2 * PI * 1.1, 36, {dy: 20, b: 11}).gerade(36).cp(30).sprung(30, -8).bogen(-PI * .9, 36, {dy: -10}).gerade(16).cp()
      .bogen(.8, 36).gerade(14, {b: 9}).gerade(10, {dy: 3, b: 9}).sprung(50, -6, "D", {b: 14, len: 40}).ziel()),
  NL({id: "zickzack", name: "Zickzack", ort: "Hölderlinturm", schwer: 3, zeiten: [25, 33, 45], farbe: ["#0b3954", "#bfd7ea", "#ff5a5f"],
    text: "Kurze Plattformen, jede schräg zur letzten: Lenken, ausrichten, springen – im Takt.",
    tipp: "Auf jeder Plattform zuerst die Kurve fahren, erst kurz vor der Kante springen."},
    k => { k.gerade(40, {b: 10}).bogen(.6, 30, {b: 9}).gerade(14, {b: 9});
      [-1.2, 1.2, -1.2, 1.2, -1.2, 1.2].forEach((w, i) => { k.sprung(26 + (i % 3), i % 2 ? -1 : 0, "S", {b: 9}).bogen(w, 32, {b: 9}).gerade(16, {b: 9}); if (i === 2) k.cp(); });
      k.sprung(28, -1, "S", {b: 14, len: 30}).ziel(); }),
  NL({id: "bogenbahn", name: "Bogenbahn", ort: "Anlagensee", schwer: 3, zeiten: [18, 24, 33], farbe: ["#1b263b", "#e0e1dd", "#ffd166"],
    text: "Ein Netz aus gebogenen Schienen. Am Schienenende schießt du hoch – genau auf die nächste Schiene.",
    tipp: "Auf der Schiene lenkt der Volvo von selbst. Gas halten, damit du am Ende weit genug fliegst."},
    k => k.gerade(50, {b: 12}).schiene(60, {vor: 12, w: 1, dy: 1}).luecke(11, 1.8, 0).schiene(62, {vor: 28, w: -1.4, dy: -1}).sprung(30, -3, "G", {b: 12}).cp()
      .bogen(.8, 40).gerade(10).schiene(70, {vor: 14, w: 1.6, dy: 3}).luecke(11, 1.8, 0).schiene(58, {vor: 28, w: -1}).luecke(11, 1.8, 0).schiene(54, {vor: 28, w: .8, dy: -4})
      .sprung(30, -3, "G", {b: 14, len: 36}).ziel()),
  NL({id: "wolken", name: "Wolkenmeer", ort: "Neckarmüller", schwer: 3, fae: "schweben", faeCd: 5, zeiten: [25, 33, 45], farbe: ["#48cae4", "#f8f9fa", "#ff99c8"],
    text: "Gimmick-Level 🫧: Die nächste Insel schwebt viel zu hoch – nur mit dem Schwebeflug kommst du hinauf.",
    tipp: "Abspringen, sofort E / RB, und am höchsten Punkt nochmal springen: Im Schweben trägt der Doppelsprung riesig weit nach oben."},
    k => k.gerade(60, {b: 12}).luecke(75, 15, "SFD").gerade(70, {b: 12}).cp(60).bogen(-1.2, 40).gerade(30).sprung(32, -2).bogen(1.1, 36).gerade(14)
      .luecke(90, 15, "SFD").gerade(70, {b: 12}).cp(60).bogen(1, 40).gerade(30).luecke(70, 16, "SFD").gerade(70, {b: 14}).ziel()),
  NL({id: "kreisel", name: "Kreiselsurf", ort: "Uhlanddenkmal", schwer: 4, zeiten: [20, 26, 36], farbe: ["#240046", "#e0aaff", "#ff6d00"],
    text: "Gebogene Surf-Rampen: Die Rampe dreht sich unter dir weg – bleib nah am First.",
    tipp: "Zum First hin lenken hält dich oben. In der Kurve musst du stärker gegenlenken."},
    k => k.gerade(60, {b: 12}).gerade(10, {dy: 2, b: 12}).surf(130, {w: .35}).sprung(8, -7, 0, {v: 48, b: 16}).cp().bogen(-1.1, 36, {b: 12}).gerade(10, {b: 12})
      .gerade(10, {dy: 2, b: 12}).surf(140, {w: -.4}).sprung(8, -7, 0, {v: 48, b: 16}).cp().bogen(.9, 36, {b: 12}).gerade(10, {dy: 2, b: 12}).surf(120, {w: .3})
      .sprung(8, -7, 0, {v: 48, b: 16, len: 36}).ziel()),
  NL({id: "pendel", name: "Pendelbrücke", ort: "Mensa Wilhelmstraße", schwer: 4, zeiten: [21, 28, 38], farbe: ["#003049", "#eae2b7", "#f77f00"],
    text: "Die schmalen Plattformen schwingen quer hin und her. Rollen lassen statt springen – und den richtigen Moment abpassen.",
    tipp: "Über die kleinen Lücken einfach drüberrollen. Wenn die Pendel-Plattform gerade weg ist: auf der breiten Plattform davor warten."},
    k => k.gerade(50, {b: 12}).luecke(6, -1.5, 0).pendel(30, {amp: 6, w: 1.1}).luecke(6, -1.5, 0).gerade(24, {b: 18}).bogen(1.2, 36, {b: 12}).gerade(20, {b: 14}).cp()
      .luecke(6, -1.5, 0).pendel(28, {amp: 7, w: 1.4, ph: 1}).luecke(6, -1.5, 0).gerade(18, {b: 18}).luecke(6, -1.5, 0).pendel(28, {amp: 7, w: 1.4, ph: 2.6}).luecke(6, -1.5, 0)
      .gerade(24, {b: 18}).bogen(-1, 36, {b: 12}).gerade(20, {b: 14}).cp()
      .luecke(6, -1.5, 0).pendel(28, {amp: 8, w: 1, b: 9}).luecke(6, -1.5, 0).gerade(18, {b: 18}).luecke(6, -1.5, 0).pendel(28, {amp: 8, w: 1.3, ph: 3.1, b: 9}).luecke(6, -1.5, 0)
      .gerade(18, {b: 18}).luecke(6, -1.5, 0).pendel(28, {amp: 8, w: 1.2, ph: .5, b: 9}).luecke(6, -1.5, 0).gerade(30, {b: 18}).ziel()),
  NL({id: "quer", name: "Querverkehr", ort: "Französisches Viertel", schwer: 4, zeiten: [18, 24, 33], farbe: ["#2b2d42", "#edf2f4", "#ffb703"],
    text: "LKW-Konvois kreuzen deinen Weg. Spring durch die Lücken – oder lande auf einem Dach und hüpf weiter.",
    tipp: "Die LKWs sind höher als du. Warte auf eine Lücke im Verkehr. Die Straße darunter ist tabu!"},
    k => k.gerade(60, {b: 12}).quer({ab: 16, hoch: 3.2, spuren: [{v: 14, ab: 0}, {v: 18, ab: 9}, {v: 12, ab: 17}]}).sprung(32, 0, "S", {b: 12}).bogen(-.9, 40).gerade(12).cp()
      .quer({ab: 18, hoch: 3.2, richtung: -1, spuren: [{v: 16, ab: 4}, {v: 12, ab: 0}, {v: 20, ab: 13}, {v: 15, ab: 7}]}).sprung(36, 0, "D", {b: 12}).bogen(1.1, 36).gerade(14).cp()
      .quer({ab: 16, hoch: 3.2, spuren: [{v: 22, ab: 3}, {v: 17, ab: 11}, {v: 25, ab: 0}]}).sprung(32, 0, "S", {b: 10}).bogen(-.7, 36, {b: 10}).gerade(10, {b: 10})
      .quer({ab: 16, hoch: 3.2, richtung: -1, spuren: [{v: 20, ab: 0}, {v: 24, ab: 8}, {v: 18, ab: 16}]}).sprung(32, 0, "S", {b: 14, len: 36}).ziel()),
  NL({id: "geisterhaus", name: "Geisterhaus", ort: "Alte Burse", schwer: 3, fae: "geist", faeCd: 4.5, zeiten: [19, 25, 35], farbe: ["#10002b", "#e0aaff", "#9d4edd"],
    text: "Gimmick-Level 👻: Lila Geisterwände versperren den Weg – mit der Geisterfahrt fährst du einfach hindurch.",
    tipp: "E / RB kurz vor der Wand: 5 Sekunden Geisterfahrt. Die Wände sind zu hoch und zu breit zum Umfahren."},
    k => k.gerade(40, {b: 12}).akt("F").gerade(30, {b: 12}).barriere({ab: 2}).gerade(40).bogen(1, 40).gerade(20).barriere({ab: 2}).gerade(30).cp()
      .bogen(-1.3, 34).gerade(16).akt("F").gerade(14).barriere({ab: 2}).sprung(30, -2).barriere({ab: 2}).gerade(14).bogen(1.4, 34).barriere({ab: 2}).gerade(16).cp()
      .bogen(-.8, 40).gerade(20).akt("F").gerade(10).barriere({ab: 2}).gerade(20, {dy: 3}).luecke(34, -4).barriere({ab: 6}).gerade(30).barriere({ab: 2}).bogen(.9, 36).gerade(30, {b: 14}).ziel()),
  NL({id: "broesel", name: "Bröselweg", ort: "Loretto", schwer: 4, zeiten: [17, 23, 31], farbe: ["#3c2f2f", "#fff4e6", "#be9b7b"],
    text: "Die braunen Platten bröckeln weg, kurz nachdem du drüberfährst. Bloß nicht anhalten!",
    tipp: "Immer Vollgas. Wer auf Bröselplatten bremst, fällt."},
    k => k.gerade(40, {b: 12}).gerade(24, {b: 9, brech: true}).bogen(1.2, 34, {b: 9, brech: true}).gerade(10, {b: 9, brech: true}).sprung(28, -1, "S", {b: 9, brech: true})
      .bogen(-1.4, 32, {b: 9, brech: true}).gerade(14).cp().bogen(.9, 36, {b: 9, brech: true, dy: 4}).gerade(8, {b: 9, brech: true}).sprung(30, -2, "S", {b: 8, brech: true})
      .bogen(-1, 30, {b: 8, brech: true}).gerade(10, {b: 8, brech: true}).sprung(26, 0).cp().bogen(1.6, 34, {b: 8, brech: true}).gerade(10, {b: 8, brech: true})
      .sprung(32, -3, "S", {b: 14, len: 36}).ziel()),
  NL({id: "wandspirale", name: "Wandspirale", ort: "Clubhaus", schwer: 4, zeiten: [23, 30, 42], farbe: ["#283618", "#fefae0", "#bc6c25"],
    text: "Wallrun-Ketten zwischen schrägen Wänden, dazwischen Kurven und eine Turm-Kletterei.",
    tipp: "Von der Kante rollen und zur Wand lenken = Wallrun. Leertaste springt zur Wand gegenüber, dann sofort andersrum lenken."},
    k => k.gerade(34, {b: 9}).gerade(16, {b: 5}).wand(70, 1, {ab: 2, oben: 26}).luecke(50, 0, "R").akt("SL").wand(78, -1, {ab: -4, oben: 26}).luecke(62, 0, 0).akt("X").luecke(14, -2, 0)
      .gerade(30, {b: 12}).cp().bogen(1.3, 36).gerade(30).gerade(16, {b: 5}).wand(70, -1, {ab: 2, oben: 26}).luecke(48, 0, "L").akt("SR").wand(78, 1, {ab: -4, oben: 26}).luecke(62, 0, 0).akt("X")
      .luecke(14, -2, 0).gerade(30, {b: 12}).cp().bogen(-1, 36).gerade(16).turm({hoch: 16, ab: 4}).luecke(20, 16, "S").gerade(26, {b: 14}).sprung(24, -4, "S", {b: 14, len: 36}).ziel()),
  NL({id: "himmelstreppe", name: "Himmelstreppe", ort: "Kunsthalle", schwer: 4, fae: "sprung", zeiten: [24, 32, 44], farbe: ["#03045e", "#caf0f8", "#00b4d8"],
    text: "Gimmick-Level 🦘: Jede Stufe ist zwölf Meter hoch – nur mit dem Dreifachsprung kommst du hinauf.",
    tipp: "Früh abspringen: Drei Sprünge brauchen Strecke. Am höchsten Punkt jeweils neu springen."},
    k => k.gerade(70, {b: 12}).akt("T").gerade(36, {b: 12}).luecke(10, 12, 0).gerade(56, {b: 11}).bogen(.8, 36, {b: 10}).gerade(30).akt("T").gerade(36).luecke(10, 12, 0).gerade(52).cp(40)
      .bogen(-1, 34).gerade(30).akt("T").gerade(36).luecke(12, 12, 0).gerade(50).bogen(.9, 34).gerade(30).akt("T").gerade(36).luecke(10, 12.5, 0).gerade(52).cp(40)
      .bogen(-.7, 40).gerade(20, {b: 9}).sprung(36, -3, "S", {b: 14, len: 36}).ziel()),
  NL({id: "achterbahn", name: "Achterbahn", ort: "Lustnau", schwer: 4, zeiten: [24, 32, 44], farbe: ["#590d22", "#fff0f3", "#ff4d6d"],
    text: "Rauf, runter, Schiene, Sprung: eine Achterbahn hoch über Lustnau.",
    tipp: "Bergab wirst du schneller – dann fliegst du auch weiter."},
    k => k.gerade(40, {b: 12}).bogen(.9, 40, {dy: 5}).gerade(18).schiene(80, {vor: 10, w: -1.6, dy: -10}).sprung(30, -3, "G").bogen(1.4, 34, {dy: 6}).gerade(12, {dy: 3})
      .sprung(40, -6).cp().bogen(-1.2, 36, {dy: -6}).gerade(10).schiene(60, {vor: 10, w: 1.2, dy: 6}).luecke(11, 1.8, 0).schiene(60, {vor: 28, w: -1, dy: -6})
      .sprung(30, -3, "G").cp().bogen(2, 36, {dy: 10}).gerade(36).sprung(34, -6, "S", {b: 14, len: 40}).ziel()),
  NL({id: "schiebetuer", name: "Schiebetüren", ort: "Lustnauer Tor", schwer: 4, zeiten: [18, 24, 33], farbe: ["#1d3557", "#f1faee", "#e63946"],
    text: "Rote Schiebewände rauschen quer über die Brücke. Durch, wenn die Lücke offen ist.",
    tipp: "Kurz Gas wegnehmen, bis die Wand zur Seite geschoben ist – dann Vollgas durch."},
    k => k.gerade(40, {b: 10}).schieber({ab: 14, amp: 12, w: 1.4, b: 10, hoch: 9}).gerade(30, {b: 10}).bogen(1, 36).gerade(10).schieber({ab: 8, amp: 12, w: 1.8, ph: 1.3, b: 10, hoch: 9})
      .schieber({ab: 24, amp: 12, w: 1.8, ph: 2.8, b: 10, hoch: 9}).gerade(32).cp().sprung(26, -1).bogen(-1.3, 34).gerade(10).schieber({ab: 8, amp: 12, w: 2, ph: .4, b: 10, hoch: 9})
      .gerade(24).sprung(28, 0).schieber({ab: 5, amp: 12, w: 2.2, ph: 2, b: 10, hoch: 9}).gerade(22).cp().bogen(.9, 40).gerade(10)
      .schieber({ab: 6, amp: 12, w: 2.4, ph: 1, b: 10, hoch: 9}).schieber({ab: 18, amp: 12, w: 2.4, ph: 2.5, b: 10, hoch: 9}).gerade(30, {b: 14}).ziel()),
  NL({id: "turbotakt", name: "Turbotakt", ort: "Morgenstelle", schwer: 5, fae: "zeitlupe", faeCd: 6, zeiten: [23, 30, 42], farbe: ["#001219", "#e9d8a6", "#ee9b00"],
    text: "Gimmick-Level 🌀: Alles hier ist viel zu schnell – Schiebewände, Pendel, LKWs. Mit der Zeitlupe wird es machbar.",
    tipp: "E / RB vor jeder schnellen Stelle: 4 Sekunden Bullet-Time. Der Countdown für die nächste Zeitlupe ist kurz."},
    k => k.gerade(40, {b: 10}).akt("F").gerade(16, {b: 10}).schieber({ab: 6, amp: 12, w: 4.5, b: 10, hoch: 9}).schieber({ab: 20, amp: 12, w: 4.5, ph: 2, b: 10, hoch: 9}).gerade(34, {b: 10}).cp()
      .bogen(1.1, 36).gerade(20).akt("F").gerade(6).luecke(6, -1.5, 0).pendel(28, {amp: 8, w: 3.6}).luecke(6, -1.5, 0).gerade(16, {b: 18}).luecke(6, -1.5, 0).pendel(28, {amp: 8, w: 3.6, ph: 2}).luecke(6, -1.5, 0).gerade(24, {b: 18}).cp()
      .bogen(-1, 36).gerade(20).akt("F").gerade(6).quer({ab: 16, hoch: 3.2, spuren: [{v: 42, ab: 0}, {v: 38, ab: 9}, {v: 46, ab: 17}], abstand: 20}).sprung(32, 0)
      .bogen(.8, 36).gerade(10).akt("F").gerade(10).schieber({ab: 4, amp: 12, w: 5, b: 10, hoch: 9}).gerade(6).luecke(6, -1.5, 0).pendel(28, {amp: 9, w: 4, ph: 1}).luecke(6, -1.5, 0).gerade(30, {b: 20}).ziel()),
  NL({id: "slalom", name: "Slalom", ort: "Klinikum Schnarrenberg", schwer: 5, zeiten: [24, 32, 44], farbe: ["#212529", "#f8f9fa", "#06d6a0"],
    text: "Sieben Meter breit, enge Kurven, Lücken mitten im Slalom. Für Präzisionsfahrer.",
    tipp: "Die Kurven sind so eng, dass du bei Vollgas rausfliegst – kurz vom Gas gehen."},
    k => { k.gerade(40, {b: 9});
      [1.3, -1.3, 1.3, -1.5, 1.5, -1.3, 1.4, -1.6].forEach((w, i) => { k.bogen(w, 30, {b: 8}).gerade(i % 2 ? 18 : 9, {b: 8}); if (i % 2) k.sprung(24 + i, i % 4 === 1 ? -2 : 1, "S", {b: 8}); if (i === 3) k.cp(); });
      k.boost().gerade(26, {b: 8}).sprung(44, -4, "S", {v: 52, b: 14, len: 36}).ziel(); }),
  NL({id: "ohnenetz", name: "Ohne Netz", ort: "Waldhäuser-Ost", schwer: 5, fae: "zeitsprung", faeCd: 4, tiefe: 70, zeiten: [26, 34, 47], farbe: ["#14213d", "#e5e5e5", "#fca311"],
    text: "Gimmick-Level ⏪: Keine Checkpoints! Wer fällt, muss mit dem Zeitsprung zurückspulen – sonst geht es von vorn los.",
    tipp: "Beim Fallen sofort E / RB: Der Volvo springt 4 Sekunden zurück. Du hast nur kurz Zeit, bevor du ganz unten bist."},
    k => k.gerade(40, {b: 10}).bogen(-.8, 36, {b: 9}).gerade(22, {b: 9}).sprung(32, -2, "S", {b: 9}).bogen(1.3, 30, {b: 8}).gerade(22, {b: 8}).sprung(30, 0, "S", {b: 8})
      .schiene(56, {vor: 10, w: -1.2, dy: 2}).sprung(30, -3, "G", {b: 8}).bogen(-1.4, 30, {b: 8, brech: true}).gerade(10, {b: 8, brech: true}).sprung(28, -1, "S", {b: 8})
      .bogen(1, 34, {b: 8, dy: 5}).gerade(10, {dy: 3, b: 8}).sprung(52, -6, "D", {b: 8}).bogen(-1.2, 30, {b: 7}).gerade(10, {b: 7}).luecke(6, -1.5, 0)
      .pendel(28, {amp: 7, w: 1.3, b: 8}).luecke(6, -1.5, 0).gerade(14, {b: 18}).bogen(1.5, 32, {b: 8}).gerade(22, {b: 8}).sprung(34, -2, "S", {b: 12, len: 30}).ziel()),
  NL({id: "sturmfront", name: "Sturmfront", ort: "Blaue Brücke", schwer: 5, zeiten: [29, 38, 53], farbe: ["#0d1b2a", "#e0e1dd", "#00b4d8"],
    text: "Gebogene Surf-Rampe, Querverkehr, Bröselplatten und eine Schienenkurve – nacheinander, ohne Pause.",
    tipp: "Nach der Surf-Rampe kommt sofort der Querverkehr. Dahinter bröckelt der Weg."},
    k => k.gerade(40, {b: 12}).gerade(10, {dy: 2, b: 12}).surf(140, {w: -.35}).sprung(8, -7, 0, {v: 48, b: 14}).cp().bogen(1, 36).gerade(12)
      .quer({ab: 16, hoch: 3.2, spuren: [{v: 18, ab: 0}, {v: 22, ab: 9}, {v: 15, ab: 17}]}).sprung(32, 0, "S", {b: 9, brech: true}).bogen(-1.4, 32, {b: 9, brech: true})
      .gerade(10, {b: 9, brech: true}).sprung(28, 0).cp().bogen(.7, 40).gerade(10).schiene(70, {vor: 12, w: 1.8, dy: 3}).luecke(11, 1.8, 0).schiene(56, {vor: 28, w: -1.2, dy: -3})
      .sprung(30, -3, "G", {b: 10}).bogen(-1, 34, {b: 10}).gerade(10, {dy: 2, b: 12}).surf(120, {w: .35}).sprung(8, -7, 0, {v: 48, b: 16, len: 36}).ziel()),
  NL({id: "labyrinth", name: "Luftlabyrinth", ort: "Weststadt", schwer: 5, zeiten: [27, 36, 49], farbe: ["#3a0ca3", "#f72585", "#4cc9f0"],
    text: "Wallruns, Pendel, Schienen und eine Spirale – das Labyrinth über der Weststadt.",
    tipp: "Am Ende der Wallrun-Strecke lenken loslassen, dann fällst du auf die Plattform."},
    k => k.gerade(34, {b: 9}).gerade(16, {b: 5}).wand(70, 1, {ab: 2, oben: 26}).luecke(50, 0, "R").akt("SL").wand(78, -1, {ab: -4, oben: 26}).luecke(62, 0, 0).akt("X").luecke(14, -2, 0).gerade(50, {b: 12}).cp()
      .bogen(1.2, 34).gerade(10).luecke(6, -1.5, 0).pendel(28, {amp: 7, w: 1.4}).luecke(6, -1.5, 0).gerade(16, {b: 18}).luecke(6, -1.5, 0).pendel(28, {amp: 7, w: 1.4, ph: 2.2}).luecke(6, -1.5, 0).gerade(20, {b: 18}).cp()
      .bogen(PI * .7, 34, {dy: 10, b: 10}).gerade(30).schiene(66, {vor: 10, w: -1.5, dy: -4}).luecke(11, 1.8, 0).schiene(58, {vor: 28, w: 1.3, dy: -4}).sprung(30, -3, "G")
      .bogen(-1, 34).gerade(10, {dy: 3}).sprung(36, -4, "S", {b: 14, len: 36}).ziel()),
  NL({id: "himmelsritt", name: "Himmelsritt", ort: "Marktplatz", schwer: 5, zeiten: [39, 51, 71], farbe: ["#000000", "#ffd60a", "#ff006e"],
    text: "Das Finale: alles, was du gelernt hast, in einem langen Ritt über die Altstadt.",
    tipp: "Spirale, Surf, Wallrun, Querverkehr, Brösel, Schienen, Pendel – nimm dir Zeit für die Checkpoints."},
    k => k.gerade(40, {b: 12}).bogen(PI, 34, {dy: 12, b: 11}).gerade(10, {dy: 2}).surf(120, {w: .35}).sprung(8, -7, 0, {v: 48, b: 14}).cp()
      .bogen(-1, 36).gerade(30, {b: 9}).gerade(16, {b: 5}).wand(70, 1, {ab: 2, oben: 26}).luecke(50, 0, "R").akt("SL").wand(78, -1, {ab: -4, oben: 26}).luecke(62, 0, 0).akt("X").luecke(14, -2, 0).gerade(50, {b: 12}).cp().gerade(30, {b: 10})
      .quer({ab: 16, hoch: 3.2, spuren: [{v: 18, ab: 0}, {v: 14, ab: 9}, {v: 21, ab: 17}]}).sprung(32, 0, "S", {b: 9, brech: true}).bogen(1.3, 32, {b: 9, brech: true}).gerade(10, {b: 9, brech: true})
      .sprung(28, -1).cp().bogen(-.8, 40).gerade(10).schiene(66, {vor: 12, w: 1.4, dy: 3}).luecke(11, 1.8, 0).schiene(58, {vor: 28, w: -1.4, dy: -3}).sprung(30, -3, "G")
      .luecke(6, -1.5, 0).pendel(28, {amp: 7, w: 1.3}).luecke(6, -1.5, 0).gerade(14, {b: 18}).cp().bogen(1.2, 34, {b: 9}).gerade(20, {b: 9}).gerade(10, {b: 9, dy: 3}).sprung(52, -6, "D", {b: 14, len: 40}).ziel())
);
const ABSCHNITTE = [["Grundkurs", 0, 8], ["Profi", 8, 18], ["Meister", 18, 28]];
// ---------- Extrem-Level 29–34: punktgenaue Sprünge auf rote Präzisions-Schienen und -Wände ----------
LEVEL.push(
  NL({id: "nadeloehr", name: "Nadelöhr", ort: "Stiftskirche", schwer: 5, extrem: true, zeiten: [27, 36, 49], farbe: ["#2b2d42", "#edf2f4", "#ff3d7f"],
    text: "Extrem: Rote Präzisions-Schienen schweben in der Luft. Sie fangen dich nur, wenn du sie fast exakt triffst.",
    tipp: "Rote Schienen fangen nur auf gut einen Meter genau. Am Schienenende geht es von selbst weiter – nur vor höheren Schienen am Ende springen und oben noch einmal."},
    k => k.gerade(70, {b: 9}).fang(18, 0, {v: 30}).fang(18, 1.8, {akt: "G", w: .25, vorL: 9}).fang(18, 1.8, {akt: "G", w: -.25, vorL: 9}).fang(18, 5.5, {akt: "D"}).sprung(24, -3, "G", {b: 9}).cp()
      .bogen(1, 40, {b: 9}).gerade(36, {b: 7}).fang(16, 3).fang(16, 1.8, {akt: "G", w: .3, vorL: 8}).fang(16, 1.8, {akt: "G", w: -.3, vorL: 8}).fang(16, 5, {akt: "D"}).fang(16, -5, {akt: "G"})
      .sprung(24, -3, "G", {b: 12, len: 30}).ziel()),
  NL({id: "saeulen", name: "Säulenheiliger", ort: "Hölderlinturm", schwer: 5, extrem: true, zeiten: [26, 34, 47], farbe: ["#3d348b", "#f7f7ff", "#f35b04"],
    text: "Extrem: Winzige Säulen. Mit Vollgas fliegst du drüber – nur mit dem richtigen Tempo landest du genau drauf.",
    tipp: "Nicht Vollgas! Ein normaler Sprung trägt dich bei halber Geschwindigkeit genau eine Säule weiter. Auf jeder Säule sofort wieder springen."},
    k => k.gerade(70, {b: 10}).saeulen([[20, 0, 7], [20, 0, 7], [22, 0, 7], [22, -1, 7], [20, 1, 7]], {anlauf: 30}).sprung(24, -2, "S", {b: 9}).cp()
      .bogen(-1.1, 36, {b: 9}).gerade(40, {b: 9}).saeulen([[20, 0, 6], [20, 0, 6], [21, -1, 6], [18, 1, 6], [20, 0, 6], [21, -1, 6]], {anlauf: 30, b: 5})
      .sprung(24, -2, "S", {b: 12, len: 30}).ziel()),
  NL({id: "kletterturm", name: "Kletterturm", ort: "Österberg", schwer: 5, extrem: true, zeiten: [35, 46, 63], farbe: ["#283618", "#fefae0", "#ff3d7f"],
    text: "Extrem: Von Turm zu Turm – gegen die Wand springen, hochfahren, oben wieder Anlauf nehmen. Zum Schluss eine rote Schiene ins Tal.",
    tipp: "Gegen die Turmwand springen und Gas halten = hochfahren. Oben ist wenig Platz für Anlauf – trotzdem Vollgas."},
    k => k.gerade(60, {b: 10}).turmSprung(12, 8).turmSprung(12, 8, {b: 9}).turmSprung(12, 8, {b: 9}).turmSprung(13, 8, {b: 8}).turmSprung(12, 8, {b: 8}).cp()
      .turmSprung(12, 8, {b: 7}).turmSprung(12, 8, {b: 7}).fang(40, -12, {v: 15, sdy: -10}).sprung(24, -3, "G", {b: 14, len: 30}).ziel()),
  NL({id: "wandsalat", name: "Wandsalat", ort: "Neckarinsel", schwer: 5, extrem: true, zeiten: [19, 25, 35], farbe: ["#1b263b", "#e0e1dd", "#ff3d7f"],
    text: "Extrem: Rote Wände mit Lücken dazwischen. Spring zu früh ab, fliegst du ins Leere – zu spät, ist die Wand zu Ende.",
    tipp: "Kurz vor dem Ende jeder Wand springen, dann sofort zur anderen Seite lenken. Rote Wände fangen nur aus der Nähe."},
    k => k.gerade(34, {b: 9}).gerade(16, {b: 4.6})
      .wand(40, 1, {ab: 2, oben: 34, abst: 3.2}).luecke(39, 0, "R", 2).akt("SL").wand(40, -1, {ab: 1, oben: 34, eng: true, abst: 3.2}).luecke(38, 0, 0, 2).akt("SR")
      .wand(40, 1, {ab: 1, oben: 34, eng: true, abst: 3.2}).luecke(38, 0, 0, 2).akt("SL").wand(40, -1, {ab: 1, oben: 34, eng: true, abst: 3.2}).luecke(39, 0, 0, 2).akt("X")
      .luecke(20, -2, 0).gerade(70, {b: 14}).cp().bogen(1, 40, {b: 9}).gerade(44, {b: 9}).gerade(16, {b: 4.6})
      .wand(36, -1, {ab: 2, oben: 34, abst: 3.2}).luecke(35, 0, "L", 2).akt("SR").wand(36, 1, {ab: 1, oben: 34, eng: true, abst: 3.2}).luecke(34, 0, 0, 2).akt("SL")
      .wand(36, -1, {ab: 1, oben: 34, eng: true, abst: 3.2}).luecke(35, 0, 0, 2).akt("X").luecke(20, -2, 0).gerade(70, {b: 14}).ziel()),
  NL({id: "fadenkreuz", name: "Fadenkreuz", ort: "Marktplatz", schwer: 5, extrem: true, zeiten: [20, 26, 36], farbe: ["#000000", "#f8f9fa", "#ff3d7f"],
    text: "Extrem: Breite Plattformen ohne Führung – du musst selbst genau auf die rote Schiene zielen. In der Luft lenkt nichts mehr.",
    tipp: "Schon auf der Plattform exakt auf die Schiene ausrichten. Notfalls korrigiert ein Spiral-Dive (Boost in der Luft) die Richtung."},
    k => k.gerade(40, {b: 24}).bogen(.35, 60, {b: 24}).gerade(24, {b: 24}).fang(14, 1.5).sprung(26, -3, "G", {b: 24}).bogen(-.6, 50, {b: 24}).gerade(24, {b: 24})
      .fang(14, 3.5).fang(16, 1.8, {akt: "G", w: .3, vorL: 8}).sprung(26, -3, "G", {b: 24}).cp().bogen(.5, 50, {b: 24}).gerade(24, {b: 24})
      .fang(14, 0).fang(16, 1.8, {akt: "G", w: -.3, vorL: 8}).fang(16, 1.8, {akt: "G", w: .3, vorL: 8}).fang(16, 6, {akt: "D"}).sprung(26, -3, "G", {b: 24, len: 30}).ziel()),
  NL({id: "praezision", name: "Präzisionsmeister", ort: "Schloss Hohentübingen", schwer: 5, extrem: true, zeiten: [45, 59, 81], farbe: ["#590d22", "#fff0f3", "#ff3d7f"],
    text: "Extrem-Finale: Präzisions-Schienen, Säulen, rote Wände und Kletter-Türme hintereinander.",
    tipp: "Jeder Abschnitt aus den Extrem-Leveln kommt einmal vor. Nutz die Checkpoints."},
    k => k.gerade(70, {b: 9}).fang(16, 0, {v: 30}).fang(16, 1.8, {akt: "G", w: .25, vorL: 8}).sprung(24, -3, "G", {b: 9, len: 40}).saeulen([[20, 0, 6], [22, 0, 6], [20, 1, 6]], {anlauf: 30}).sprung(24, -2, "S", {b: 9}).cp()
      .gerade(16, {b: 4.6}).wand(40, 1, {ab: 2, oben: 34, abst: 3.2}).luecke(39, 0, "R", 2).akt("SL").wand(40, -1, {ab: 1, oben: 34, eng: true, abst: 3.2}).luecke(39, 0, 0, 2).akt("X")
      .luecke(20, -2, 0).gerade(64, {b: 12}).cp().turmSprung(12, 8).turmSprung(12, 8, {b: 8}).turmSprung(12, 8, {b: 8}).fang(30, -12, {v: 15, sdy: -6})
      .sprung(24, -3, "G", {b: 14, len: 30}).ziel())
);
ABSCHNITTE.push(["Extrem", 28, 34]);
const LEVEL_NACH = Object.fromEntries(LEVEL.map((l, i) => [l.id, {...l, nr: i + 1}]));
const levelFrei = i => i < 2 || !!daten.level[LEVEL[i - 1].id];
const medaille = (L, t) => t <= L.zeiten[0] ? 3 : t <= L.zeiten[1] ? 2 : t <= L.zeiten[2] ? 1 : 0;
const MED = ["", "🥉", "🥈", "🥇"];
const zeitText = t => t == null ? "–" : `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, "0")}`;

// ---------- Aufbau ----------
const ZUSTAND = {meshes: [], kollStart: 0, grindStart: 0, surfs: [], waende: [], cps: [], pads: [], lkws: [], beweger: [], strassen: [], ziel: null, Y0: 0, minY: 0};
const kp = (e, x, z) => { const r = e.ry || 0, c = Math.cos(r), s = Math.sin(r); return [(e.px || 0) + x * c + z * s, (e.pz || 0) - x * s + z * c]; };   // Punkt im Rahmen eines gedrehten Teils (Konvoi)
let L = null;   // aktuelles Level (mit Ursprung und Höhe)
function weltPunkt(x, z) { const a = L.rot, c = Math.cos(a), s = Math.sin(a); return [L.ox + x * c + z * s, L.oz - x * s + z * c]; }
function lokaleAchsen(ry = 0) { const a = L.rot + ry; return {ax: Math.cos(a), az: -Math.sin(a), bx: Math.sin(a), bz: Math.cos(a), a}; }
function richtungWaehlen(def, o) {   // Kurs so drehen, dass er ganz in der Stadt liegt (gewünschte Richtung zuerst)
  const pts = []; for (const e of def.teile) { if (e.t === "schiene") for (const [x, , z] of e.pts) pts.push([x, z]); else if (e.x != null) pts.push([e.x, e.z]); }
  const rand = r => { const c = Math.cos(r), s = Math.sin(r); let m = Infinity;
    for (const [x, z] of pts) { const wx = o[0] + x * c + z * s, wz = o[1] - x * s + z * c; m = Math.min(m, wx - G.x0, G.x1 - wx, wz - G.z0, G.z1 - wz); } return m; };
  const r0 = def.rot || 0; let best = r0, bm = rand(r0);
  if (bm < 40) for (let i = 1; i < 16; i++) { const r = r0 + i * Math.PI / 8, m = rand(r); if (m > bm) { bm = m; best = r; } if (m >= 40) { best = r; break; } }
  return best;
}
function hoeheBestimmen(def) {   // höchster Boden unter dem ganzen Kurs + Luft über den Dächern
  let max = -Infinity, dach = -Infinity;
  const p = (x, z) => { const [wx, wz] = weltPunkt(x, z); max = Math.max(max, bodenY(wx, wz));
    for (const c of kollNahe(wx, wz)) { if (c >= 1e6) continue; const bx = KOLL.boxen[c]; if (bx.parkour || bx.y1 > 400) continue; const dx = wx - bx.x, dz = wz - bx.z;   // auch hohe Gebäude und Türme in der Nähe
      if (Math.abs(dx * bx.ax + dz * bx.az) < bx.hx + 14 && Math.abs(dx * bx.bx + dz * bx.bz) < bx.hz + 14) dach = Math.max(dach, bx.y1); } };
  for (const e of def.teile) {
    if (e.t === "schiene") { for (const [x, , z] of e.pts) p(x, z); continue; }
    if (e.t === "konvoi") { for (const s of e.spuren) for (let z = e.z1; z <= e.z0; z += 20) p(...kp(e, s.x, z)); continue; }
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
  L = {...def, ox: o[0], oz: o[1], rot: richtungWaehlen(def, o)}; L.Y0 = hoeheBestimmen(def); const Y0 = L.Y0;
  ZUSTAND.kollStart = KOLL.boxen.length; ZUSTAND.grindStart = GRIND.linien.length;
  ZUSTAND.surfs = []; ZUSTAND.waende = []; ZUSTAND.cps = []; ZUSTAND.pads = []; ZUSTAND.lkws = []; ZUSTAND.beweger = []; ZUSTAND.strassen = []; ZUSTAND.meshes = []; ZUSTAND.ziel = null;
  const [FK, FO, FA] = def.farbe, b = new Bau(); let minY = 0;
  const box = (x, y, z, bb, h, l, farbe, ry = 0) => { const [wx, wz] = weltPunkt(x, z); b.box(bb, h, l, farbe, wx, Y0 + y, wz, L.rot + ry); };
  for (const e of def.teile) {
    const ry = e.ry || 0;
    if (e.t === "platte") {
      const d = e.bruecke ? .8 : 1.4; minY = Math.min(minY, e.y);
      box(e.x, e.y - d / 2 - .06, e.z, e.b, d, e.l, FK, ry); box(e.x, e.y - .03, e.z, e.b - .3, .06, e.l - .3, FO, ry);
      // Karo-Streifen an den Enden (dort wird gesprungen) und Leuchtkanten an den Seiten
      const n = Math.max(2, Math.round(e.b / 2)), w = e.b / n;
      // Versätze im eigenen (gedrehten) Rahmen der Plattform – sonst schweben die Zierteile bei schrägen Plattformen neben der Bahn
      const cr = Math.cos(ry), sr = Math.sin(ry), am = (dx, dz) => [e.x + dx * cr + dz * sr, e.z - dx * sr + dz * cr];
      if (!e.seg) for (const sz of [-1, 1]) for (let i = 0; i < n; i++) if (i % 2 === 0) { const [qx, qz] = am(-e.b / 2 + w * (i + .5), sz * (e.l / 2 - .9)); box(qx, e.y + .005, qz, w, .05, 1.6, FA, ry); }
      for (const sx of [-1, 1]) { const [qx, qz] = am(sx * (e.b / 2 - .15), 0); box(qx, e.y + .02, qz, .3, .1, e.l - .2, FA, ry); }
      // Schwebe-Triebwerke unter der Plattform (Kurvenstücke: nur eins in der Mitte)
      for (const [px, pz] of e.seg ? [[0, 0]] : [[-.32, -.35], [.32, -.35], [-.32, .35], [.32, .35]]) { const [qx, qz] = am(px * e.b, pz * e.l); box(qx, e.y - d - .5, qz, 1.4, 1, 1.4, "#3a3a46", ry); }
      kollEintrag(e.x, e.z, e.b, e.l, ry, Y0 + e.y - d, Y0 + e.y, {wand: Y0 + e.y});
    } else if (e.t === "rampe") {
      const unten = Math.min(e.y0, e.y1) - 1.2, [wx, wz] = weltPunkt(e.x, e.z);
      b.teil(geoKeil(e.b, e.l, Y0 + e.y0, Y0 + e.y1, Y0 + unten), FA, wx, 0, wz, L.rot + ry);
      if (!e.seg) box(e.x, (e.y0 + e.y1) / 2 + .02, e.z, .3, .1, e.l, FO, ry);
      kollEintrag(e.x, e.z, e.b, e.l, ry, Y0 + unten, Y0 + Math.max(e.y0, e.y1), {wand: Y0 + Math.max(e.y0, e.y1), rampe: {lo: Y0 + e.y0, hi: Y0 + e.y1, kurve: e.kurve || 1,
        bh: e.bh ? {...e.bh, y0: Y0 + e.bh.y0, ox: L.ox, oz: L.oz, c: Math.cos(L.rot), s: Math.sin(L.rot)} : null}});
      minY = Math.min(minY, e.y0);
    } else if (e.t === "wand") {
      box(e.x, (e.y0 + e.y1) / 2, e.z, e.b, e.y1 - e.y0, e.l, e.turm ? FK : e.eng ? "#ff3d7f" : FA, ry);
      for (let y = e.y0 + 3; y < e.y1 - 1; y += 4.5) box(e.x, y, e.z, e.b + .12, .4, e.l + .12, FO, ry);
      const wi = kollEintrag(e.x, e.z, e.b, e.l, ry, Y0 + e.y0, Y0 + e.y1, {wand: Y0 + e.y1, wandlauf: !e.turm, eng: !!e.eng});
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
      grindLinie(pts, "schiene"); const gl = GRIND.linien[GRIND.linien.length - 1]; if (e.eng) gl.eng = true; else gl.weit = true;   // Parkour-Schienen fangen großzügiger, Präzisions-Schienen (rot) nur auf den Punkt
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az, ay] = pts[i], [bx, bz, by] = pts[i + 1], dx = bx - ax, dz = bz - az, dy = by - ay, h = Math.hypot(dx, dz), len = Math.hypot(h, dy);
        b.teil(new T.CylinderGeometry(e.eng ? .12 : .16, e.eng ? .12 : .16, len + .2, 8), e.eng ? "#ff3d7f" : "#ffd23f", (ax + bx) / 2, (ay + by) / 2 - .08, (az + bz) / 2, Math.atan2(dx, dz), Math.PI / 2 - Math.atan2(dy, h), 0);
        for (let s = 0; s <= len; s += 7) { const f = s / len; b.box(.2, 1.2, .2, "#5a5a66", ax + dx * f, ay + dy * f - .8, az + dz * f, 0); b.box(.7, .15, .7, FA, ax + dx * f, ay + dy * f - 1.45, az + dz * f, 0); }
        minY = Math.min(minY, Math.min(ay, by) - Y0);
      }
    } else if (e.t === "konvoi") konvoiBauen(e, b, Y0);
    else if (e.t === "beweg" || e.t === "brech" || e.t === "schieber") bewegerBauen(e, ry, Y0, def.farbe);
    else if (e.t === "barriere") {   // Geisterwand: durchscheinend, keine Landefläche, nicht zu erklettern
      const [wx, wz] = weltPunkt(e.x, e.z), g = new T.Group(), h = e.y1 - e.y0;
      const m = new T.Mesh(new T.BoxGeometry(e.b, h, e.l), new T.MeshBasicMaterial({color: "#9d4edd", transparent: true, opacity: .32, depthWrite: false}));
      g.add(m); for (let y = 3; y < h; y += 6) { const st = new T.Mesh(new T.BoxGeometry(e.b + .1, .5, e.l + .1), new T.MeshBasicMaterial({color: "#e0aaff", transparent: true, opacity: .55, depthWrite: false})); st.position.y = y - h / 2; g.add(st); }
      g.position.set(wx, Y0 + (e.y0 + e.y1) / 2, wz); g.rotation.y = L.rot + ry; vr.szene.add(g); ZUSTAND.meshes.push(g);
      kollEintrag(e.x, e.z, e.b, e.l, ry, Y0 + e.y0, Y0 + e.y1, {geisterwand: true});
    }
    else if (e.t === "cp") ZUSTAND.cps.push(ringBauen(e, false));
    else if (e.t === "ziel") ZUSTAND.ziel = zielBauen(e);
    else if (e.t === "boost" || e.t === "sprung") ZUSTAND.pads.push(padBauen(e));
  }
  for (const e of def.teile) if (e.t === "beweg" || e.t === "brech") minY = Math.min(minY, e.y);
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
  for (const w of ZUSTAND.beweger) entsorgen(w.mesh);
  if (ZUSTAND.ziel) entsorgen(ZUSTAND.ziel.mesh);
  if (PK.geistMesh) { entsorgen(PK.geistMesh); PK.geistMesh = null; }
  // Kollision und Grind-Linien des Levels wieder entfernen
  const ks = ZUSTAND.kollStart;
  if (KOLL.boxen.length > ks) { for (const [k, l] of KOLL.gitter) { const f = l.filter(c => c >= 1e6 || c < ks); if (f.length !== l.length) KOLL.gitter.set(k, f); } KOLL.boxen.length = ks; }
  const gs = ZUSTAND.grindStart;
  if (GRIND.linien.length > gs) { for (const [k, l] of GRIND.gitter) { const f = []; for (let i = 0; i < l.length; i += 2) if (l[i] < gs) f.push(l[i], l[i + 1]); GRIND.gitter.set(k, f); } GRIND.linien.length = gs; }
  if (typeof FIRST_CACHE !== "undefined") FIRST_CACHE.clear();
  ZUSTAND.meshes = []; ZUSTAND.lkws = []; ZUSTAND.beweger = []; ZUSTAND.waende = []; ZUSTAND.cps = []; ZUSTAND.pads = []; ZUSTAND.surfs = []; ZUSTAND.strassen = []; ZUSTAND.ziel = null; L = null;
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
  const laenge = e.z0 - e.z1, ry = e.ry || 0, ach = lokaleAchsen(ry), wp_ = (x, z) => weltPunkt(...kp(e, x, z));
  // die Straße darunter: berühren = zurück zum Checkpoint
  const xs = e.spuren.map(s => s.x), xmin = Math.min(...xs) - 3, xmax = Math.max(...xs) + 3, mx = (xmin + xmax) / 2, br = xmax - xmin, yS = e.y - 4.45;
  const bs = new Bau(), [sx, sz] = wp_(mx, (e.z0 + e.z1) / 2);
  bs.box(br, .5, laenge + 30, "#2d2d38", sx, Y0 + yS - .25, sz, L.rot + ry);
  for (const s of e.spuren.slice(0, -1)) { const [lx, lz] = wp_(s.x + 2.5, (e.z0 + e.z1) / 2); bs.box(.25, .06, laenge + 30, "#f1faee", lx, Y0 + yS + .02, lz, L.rot + ry, false); }
  for (const sg of [-1, 1]) { const [lx, lz] = wp_(mx + sg * (br / 2 - .2), (e.z0 + e.z1) / 2); bs.box(.4, .3, laenge + 30, "#ff3b30", lx, Y0 + yS + .1, lz, L.rot + ry, false); }
  const sm = bs.mesh(.05); vr.szene.add(sm); ZUSTAND.strassen.push({mesh: sm, cx: sx, cz: sz, hx: br / 2, hz: (laenge + 30) / 2, ach, y: Y0 + yS});
  let n = 0;
  for (const s of e.spuren) {
    const abst = s.abstand || e.abstand, anzahl = Math.floor(laenge / abst);
    for (let i = 0; i < anzahl; i++) {
      const mesh = lkwVorlagen[(n * 3 + i) % LKW_FARBEN.length].clone(); vr.szene.add(mesh);
      const anhaenger = kollEintrag(...kp(e, s.x, e.z0), 3.2, 12, ry, Y0 + e.y - 3.3, Y0 + e.y, {wand: Y0 + e.y, lkw: true});
      const kabine = kollEintrag(...kp(e, s.x, e.z0), 3, 3.4, ry, Y0 + e.y - 3.8, Y0 + e.y - .8, {wand: Y0 + e.y - .8, lkw: true});
      ZUSTAND.lkws.push({e, mesh, anhaenger, kabine, x: s.x, s0: (i * abst + (s.ab || 0)) % laenge, v: s.v, z0: e.z0, laenge, y: Y0 + e.y, wx: 0, wz: 0, vx: 0, vz: 0});
    }
    n++;
  }
}
function lkwsUpdate(t) {
  for (const k of ZUSTAND.lkws) {
    const s = (k.s0 + k.v * t) % k.laenge, z = k.z0 - s, [wx, wz] = weltPunkt(...kp(k.e, k.x, z)), [cx, cz] = weltPunkt(...kp(k.e, k.x, z - 8));
    k.vx = (wx - k.wx) ; k.vz = (wz - k.wz); const sprung = Math.hypot(k.vx, k.vz) > 5;   // zurück an den Anfang gesprungen?
    k.dx = sprung ? 0 : k.vx; k.dz = sprung ? 0 : k.vz; k.wx = wx; k.wz = wz;
    boxSetzen(k.anhaenger, wx, wz); boxSetzen(k.kabine, cx, cz);
    k.mesh.position.set(wx, k.y, wz); k.mesh.rotation.y = L.rot + (k.e.ry || 0);
    const sk = Math.min(1, s / 12, (k.laenge - s) / 12); k.mesh.scale.setScalar(Math.max(.01, sk));   // am Anfang/Ende ein- und ausblenden
  }
}
// ---------- Bewegliche Teile: Pendel-Plattformen, Schiebewände, Bröckel-Platten ----------
function bewegerBauen(e, ry, Y0, [FK, FO, FA]) {
  const [wx, wz] = weltPunkt(e.x, e.z), bb = new Bau(), ach = lokaleAchsen(ry);
  let idx, y;
  if (e.t === "schieber") {
    const h = e.y1 - e.y0; y = Y0 + e.y0;
    bb.box(e.b, h, e.l, "#ef233c", 0, h / 2, 0); for (let yy = 1.5; yy < h; yy += 2.5) bb.box(e.b + .1, .5, e.l + .1, "#ffd23f", 0, yy, 0);
    idx = kollEintrag(e.x, e.z, e.b, e.l, ry, Y0 + e.y0, Y0 + e.y1, {schieber: true});   // ohne Dach: man kann nicht drauf landen
  } else {
    const d = 1.2, br = e.t === "brech"; y = Y0 + e.y;
    bb.box(e.b, d, e.l, br ? "#7a4a35" : FK, 0, -d / 2 - .06, 0).box(e.b - .3, .06, e.l - .3, br ? "#d9a066" : FO, 0, -.03, 0);
    if (br) for (let i = -2; i <= 2; i++) bb.box(.18, .03, e.l * .7, "#4a2a1a", i * e.b / 6, .01, (i % 2) * e.l * .1, .5 * (i % 2 ? 1 : -1));
    else { for (const sx of [-1, 1]) bb.box(.3, .12, e.l - .2, FA, sx * (e.b / 2 - .15), .03, 0); bb.box(2, 1.2, 2, "#3a3a46", 0, -d - .7, 0); }
    idx = kollEintrag(e.x, e.z, e.b, e.l, ry, y - d, y, {wand: y});
  }
  const m = bb.mesh(.06); m.traverse(x => { x.castShadow = x.isMesh; x.frustumCulled = false; }); m.position.set(wx, y, wz); m.rotation.y = L.rot + ry; vr.szene.add(m);
  ZUSTAND.beweger.push({art: e.t, e, mesh: m, anhaenger: idx, x0: wx, z0: wz, wx, wz, y, ach, dx: 0, dz: 0, fall: 0, weg: false});
}
function bewegerUpdate(dt) {
  for (const m of ZUSTAND.beweger) {
    if (m.art === "brech") {
      m.dx = m.dz = 0; if (!m.fall) continue; m.fall += dt; const s = m.fall - .5;
      if (s < 0) { m.mesh.position.x = m.wx + Math.sin(m.fall * 70) * .08; continue; }   // wackelt kurz …
      if (!m.weg) { m.weg = true; const b = KOLL.boxen[m.anhaenger]; boxSetzen(m.anhaenger, b.x, b.z, -1e4, -1e4 + 1); tonEffekt("crash", 6); }   // … und fällt
      m.mesh.position.set(m.wx, m.y - 12 * s * s, m.wz); m.mesh.rotation.z = s * .5; m.mesh.visible = s < 3; continue;
    }
    const off = m.e.amp * Math.sin(m.e.w * (PK.weltT || 0) + m.e.ph), wx = m.x0 + m.ach.ax * off, wz = m.z0 + m.ach.az * off;
    m.dx = wx - m.wx; m.dz = wz - m.wz; m.wx = wx; m.wz = wz; boxSetzen(m.anhaenger, wx, wz); m.mesh.position.x = wx; m.mesh.position.z = wz;
  }
}
function bewegerReset() {
  for (const m of ZUSTAND.beweger) if (m.art === "brech" && m.fall) {
    m.fall = 0; m.mesh.position.set(m.wx, m.y, m.wz); m.mesh.rotation.z = 0; m.mesh.visible = true;
    if (m.weg) { m.weg = false; const b = KOLL.boxen[m.anhaenger]; boxSetzen(m.anhaenger, b.x, b.z, m.y - 1.2, m.y); }
  }
}
function brechPruefen(a) {
  if (!a.boden) return;
  for (const m of ZUSTAND.beweger) { if (m.art !== "brech" || m.fall) continue; const b = KOLL.boxen[m.anhaenger]; if (Math.abs(a.y - b.y1) > .5) continue;
    const dx = a.x - b.x, dz = a.z - b.z; if (Math.abs(dx * b.ax + dz * b.az) <= b.hx + .3 && Math.abs(dx * b.bx + dz * b.bz) <= b.hz + .3) { m.fall = 1e-4; tonEffekt("klong"); } }
}
// ---------- Checkpoints, Ziel, Felder ----------
function ringBauen(e, istZiel) {
  const [wx, wz] = weltPunkt(e.x, e.z), g = new T.Group();
  const ring = new T.Mesh(new T.TorusGeometry(4.2, .38, 10, 32), new T.MeshBasicMaterial({color: "#4cc9f0"}));
  const innen = new T.Mesh(new T.TorusGeometry(3.7, .08, 6, 32), new T.MeshBasicMaterial({color: "#ffffff", transparent: true, opacity: .7}));
  g.add(ring, innen); g.position.set(wx, L.Y0 + e.y + 3.2, wz); g.rotation.y = L.rot + (e.ry || 0); vr.szene.add(g);
  return {mesh: g, ring, x: wx, z: wz, y: L.Y0 + e.y, th: L.rot + (e.ry || 0), an: false};
}
function zielBauen(e) {
  const [wx, wz] = weltPunkt(e.x, e.z), g = new T.Group(), karo = new T.MeshBasicMaterial({map: texturKaro("#111", "#fff")});
  for (const s of [-1, 1]) { const p = new T.Mesh(new T.BoxGeometry(.8, 8, .8), karo); p.position.set(s * 7, 4, 0); g.add(p); }
  const balken = new T.Mesh(new T.BoxGeometry(15, 1.6, .5), karo); balken.position.y = 8.4; g.add(balken);
  const ring = new T.Mesh(new T.TorusGeometry(3.4, .45, 10, 32), new T.MeshBasicMaterial({color: "#ffd23f"})); ring.position.y = 3.8; g.add(ring);
  g.position.set(wx, L.Y0 + e.y, wz); g.rotation.y = L.rot + (e.ry || 0); vr.szene.add(g);
  return {mesh: g, ring, x: wx, z: wz, y: L.Y0 + e.y};
}
function padBauen(e) {
  const [wx, wz] = weltPunkt(e.x, e.z), sprung = e.t === "sprung";
  const m = sprung ? new T.Mesh(new T.CylinderGeometry(2.6, 2.6, .25, 24), new T.MeshBasicMaterial({map: texturKaro("#06d6a0", "#118ab2", 6)}))
    : new T.Mesh(new T.BoxGeometry(5, .12, 8), new T.MeshBasicMaterial({map: texturPfeile("#ff9e00")}));
  m.position.set(wx, L.Y0 + e.y + .08, wz); m.rotation.y = L.rot + (e.ry || 0); vr.szene.add(m);
  return {mesh: m, art: e.t, x: wx, z: wz, y: L.Y0 + e.y, kraft: e.kraft, th: L.rot + (e.ry || 0), cd: 0, ach: lokaleAchsen(e.ry || 0)};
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
// Die Rampe ist massiv: wer von vorn/hinten (dunkle Stirnseite) oder von unten hineinfährt, wird auf dem kürzesten Weg hinausgeschoben
function surfDrin(r, x, y, z, R = 0) {
  const dx = x - r.cx, dz = z - r.cz, u = dx * r.ux + dz * r.uz, s = dx * r.sx + dz * r.sz;
  if (Math.abs(u) > r.L + R || Math.abs(s) > r.w) return null;
  const ys = r.top - r.k * Math.abs(s), unten = r.top - r.h;
  if (y >= ys - .15 || y + 1.4 < unten) return null;
  return {u, s, ys, unten};
}
function surfFest(a) {
  const R = 1.1;
  for (const r of ZUSTAND.surfs) {
    const d = surfDrin(r, a.x, a.y, a.z, R); if (!d) continue;
    const sg = d.u >= 0 ? 1 : -1, tEnde = r.L + R - Math.abs(d.u), tOben = d.ys - a.y, tUnten = a.y + 1.4 - d.unten;
    // Stirnseite nur, wenn dort kein weiteres Stück derselben gebogenen Rampe anschließt
    const ex = a.x + r.ux * sg * (tEnde + .05), ez = a.z + r.uz * sg * (tEnde + .05);
    const endeFrei = !ZUSTAND.surfs.some(q => q !== r && surfDrin(q, ex, a.y, ez, 0));
    if (endeFrei && tEnde <= tOben && tEnde <= tUnten) {
      a.x = ex; a.z = ez; const vu = a.vx * r.ux + a.vz * r.uz;
      if (vu * sg < 0) { a.vx -= r.ux * vu * 1.35; a.vz -= r.uz * vu * 1.35; if (Math.abs(vu) > 8) { tonEffekt("crash", Math.min(30, Math.abs(vu))); vr.wackeln = Math.max(vr.wackeln || 0, .4); } }
    } else if (tOben <= tUnten) { a.y = d.ys; a.vy = Math.max(a.vy, 0); }   // auf die Rampe setzen – dann wird gesurft
    else { a.y = d.unten - 1.45; a.vy = Math.min(a.vy, 0); }
  }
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
  let g = surfSuchen({x: a.x, z: a.z, y: a.y - .5});   // noch über der Rampe?
  if (g && g.r !== r && a.y < g.ys + 1.5) { a.vx = vx; a.vy = vy; a.vz = vz; a.surf = {r: g.r}; return; }   // nächstes Stück einer gebogenen Rampe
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
    if (d > (b.eng ? 2.5 : 3.4) || d < .05 || Math.abs(lz) > b.hz - 1) continue;
    const nx = (a.x - wx) / d, nz = (a.z - wz) / d; let tx = -nz, tz = nx; if (a.vx * tx + a.vz * tz < 0) { tx = -tx; tz = -tz; }
    if (a.wandWeg && vr.uhr - a.wandWeg.t < .6 && nx * a.wandWeg.nx + nz * a.wandWeg.nz > .7) continue;   // gerade erst von dieser Wand abgesprungen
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
  if (!a.surf && ZUSTAND.surfs.length) surfFest(a);
  const f = surfSuchen(a);
  if (!a.surf) { if (!f || a.surfSperre > 0 || (!a.boden && a.vy > 2)) return false; a.surf = {r: f.r}; tonEffekt("landung"); if (!PK.surfGezeigt) { PK.surfGezeigt = true; tippZeigen("SURFEN!", 1); } }
  if (!f) { a.surf = null; return false; }
  if (f.r !== a.surf.r) a.surf = {r: f.r};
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
  PK.aufnahme = []; PK.aufT = 0; PK.lkwT = 0; PK.weltT = 0;
  faeZuruecksetzen();
  const a = vr.auto, [sx, sz] = weltPunkt(0, 0);
  PK.cp = {x: sx, z: sz, y: L.Y0, th: L.rot};
  if (L.fae) { const f = FAEHIGKEITEN[L.fae]; setTimeout(() => { if (PK.aktiv && PK.id === def.id) blitz(`${f.icon} ${f.name.toUpperCase()}${f.aktiv ? " · E / RB" : ""}`); }, 3500); }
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
// Katzen-Fähigkeiten gibt es im Parkour nur in den Gimmick-Leveln – dort ist die passende Fähigkeit fest eingebaut
PK.faehigkeit = id => LEVEL_NACH[id]?.fae || null;
function faeZuruecksetzen() {
  const a = vr.auto; if (a) { a.schweben = 0; a.geist = 0; } vr.zeitlupe = 0; vr.verlauf = []; vr.verlaufT = 0;
  if (vr.fae) vr.fae.cd = 0;
}
PK.zumCheckpoint = (grund) => {
  if (!PK.aktiv || PK.fertig) return;
  const c = PK.cp, a = vr.auto;
  Object.assign(a, autoNeu(c.x, c.z, c.th)); a.y = c.y + .05; a.boden = true; a.sicher = {x: c.x, z: c.z, th: c.th}; a.surf = null; a.surfSperre = .3;
  vr.kamPos = null; vr.kamTh = null; vr.platsch = 0; PK.respawns++; PK.aufLkw = null;
  bewegerReset(); faeZuruecksetzen();
  blitz(grund || "↺ CHECKPOINT"); tonEffekt("klong");
};
function cpPruefen(a) {
  for (const c of ZUSTAND.cps) {
    if (c.an) continue;
    if (Math.hypot(a.x - c.x, a.z - c.z) < 6.5 && Math.abs(a.y - c.y) < 7) {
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
  if (a.boden) for (const k of [...ZUSTAND.lkws, ...ZUSTAND.beweger]) {
    if (k.art === "schieber" || k.art === "brech") continue;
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
  const wdt = dt * (vr.zeitlupe > 0 ? .35 : 1); PK.weltT += wdt;   // Zeitlupe bremst LKWs und bewegliche Teile
  lkwsUpdate(PK.lkwT = (PK.lkwT || 0) + wdt); bewegerUpdate(wdt);
  lkwTragen(a); brechPruefen(a); padsPruefen(a, dt); cpPruefen(a);
  if (vr.fae && L.faeCd && vr.fae.cd > L.faeCd) vr.fae.cd = L.faeCd;
  for (const c of ZUSTAND.cps) { c.ring.rotation.z += dt * (c.an ? 2 : .6); }
  const z = ZUSTAND.ziel; if (z) { z.ring.rotation.y += dt * 2.5; if (Math.hypot(a.x - z.x, a.z - z.z) < 7.5 && a.y > z.y - 2 && a.y < z.y + 8) {
    if (PK.cpN >= ZUSTAND.cps.length || !L.weg) zielErreicht(); else if (!PK.fehltT || PK.zeit - PK.fehltT > 2) { PK.fehltT = PK.zeit; blitz(`⚠ ${ZUSTAND.cps.length - PK.cpN} CHECKPOINT${ZUSTAND.cps.length - PK.cpN > 1 ? "S" : ""} FEHLT`); } } }
  if (a.y < ZUSTAND.minY - (L.tiefe || 24) || (a.boden && a.y < ZUSTAND.minY - 8)) PK.zumCheckpoint("↺ ABGESTÜRZT");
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
    ${ABSCHNITTE.map(([titel, von, bis]) => `<h3 class="pk-abschnitt">${titel}<small>${LEVEL.slice(von, bis).filter(l => daten.level[l.id]).length}/${bis - von}</small></h3><div class="pk-karten">${LEVEL.slice(von, bis).map((l, j) => { const i = von + j, d = daten.level[l.id], frei = levelFrei(i), f = l.fae ? FAEHIGKEITEN[l.fae] : null;
      return `<button type="button" class="pk-karte${frei ? "" : " zu"}${f ? " gimmick" : ""}" ${frei ? `data-pk="${l.id}"` : "disabled"} style="--pkf:${l.farbe[2]};--pkk:${l.farbe[0]}">
        <span class="pk-nr">${i + 1}</span><b>${esc(l.name)}</b><small>über ${esc(l.ort)}</small><i class="pk-sterne">${sterne(l.schwer)}</i>${f ? `<span class="pk-fae" title="${esc(f.text)}">${f.icon} ${esc(f.name)}</span>` : l.extrem ? `<span class="pk-fae pk-extrem">🎯 Präzision</span>` : ""}
        <span class="pk-med">${frei ? (d ? `${MED[d.medaille] || "✔"} ${zeitText(d.best)}` : "noch nicht geschafft") : "🔒 vorheriges Level schaffen"}</span></button>`; }).join("")}</div>`).join("")}
    <p class="vr-klein">Katzen-Fähigkeiten sind im Parkour aus – außer in den Gimmick-Leveln, die genau eine Fähigkeit mitbringen.</p>
    <ul class="vr-steuerung"><li><kbd>R</kbd> / ${taste("BACK")} zum Checkpoint</li><li><kbd>⌫</kbd> / ${taste("Y")} Level neu starten</li><li>Medaillen und Bestzeiten bringen Sternenstaub</li><li>Deine Bestzeit fährt als Geist mit</li></ul>
    <div class="vr-knoepfe"><button type="button" class="vr-grau" data-vr="bestenliste">🌍 Bestenliste</button><button type="button" class="vr-grau" data-pk-zurueck>Zurück</button></div></div>`;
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
    <p class="pk-welt" id="pkWelt" hidden></p>
    ${r.lohn ? `<p class="vr-lohn">+${r.lohn} ✨ Sternenstaub</p><p class="vr-klein">Wird gutgeschrieben, sobald du zur Seite zurückgehst.</p>` : ""}
    <div class="vr-knoepfe"><button type="button" class="vr-los" data-pk-nochmal>Nochmal</button>${naechstes ? `<button type="button" class="vr-los" data-pk-weiter>Nächstes Level ▶</button>` : ""}<button type="button" class="vr-grau" data-pk-auswahl>Level-Auswahl</button><button type="button" class="vr-grau" data-vr="bestenliste">🌍 Bestenliste</button><button type="button" class="vr-grau" data-vr="menue">Menü</button></div></div>`;
  box.querySelector("[data-pk-nochmal]").addEventListener("click", () => { vr.pkLevel = r.def.id; spielStarten(); });
  box.querySelector("[data-pk-weiter]")?.addEventListener("click", () => { vr.pkLevel = naechstes.id; spielStarten(); });
  box.querySelector("[data-pk-auswahl]").addEventListener("click", () => PK.levelMenue());
  if (typeof blNachZiel === "function") blNachZiel(r.def.id, box.querySelector("#pkWelt"));
}
PK._intern = {LEVEL, daten, ZUSTAND, surfSuchen, lkwsUpdate, zielErreicht, get L() { return L; }, weltPunkt};
})();
