// Animierter Hintergrund
// Sternenhimmel
const c = document.getElementById("weltall"), x = c.getContext("2d");
let liste = [], w, h;
function groesse() {
  const d = Math.min(1.5, devicePixelRatio || 1);   // feine Sterne brauchen keine volle Retina-Auflösung
  w = innerWidth; h = innerHeight; c.width = w * d; c.height = h * d; x.setTransform(d, 0, 0, d, 0, 0);
  liste = Array.from({length: Math.round(w * h / 2500)}, () => ({
    x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.4 + .2,
    t: Math.random() * 6.28, s: Math.random() * .02 + .005, v: Math.random() * .15 + .02
  }));
}
// SMT III: schwebende Steinblöcke wie im Turm der Kagutsuchi
let bloecke = [];
function bloeckeBauen() {
  bloecke = Array.from({length: Math.round(Math.min(64, 16 + w * h / 30000))}, () => {
    const z = Math.random() * .8 + .2, art = Math.random();
    return {x: Math.random() * w, y: Math.random() * h * 1.4 - h * .2, z,
      b: (art < .25 ? 90 : 30) * z * (Math.random() * .8 + .6),            // Breite
      hh: (art < .25 ? 16 : art > .85 ? 70 : 30) * z * (Math.random() * .6 + .7), // Höhe (Platten, Würfel, Säulen)
      t: Math.random() * 6.28, s: Math.random() * .006 + .003, v: (Math.random() - .5) * .08};
  }).sort((a, b) => a.z - b.z);
}
function block(k) {
  const bob = Math.sin(k.t) * 10 * k.z, py = k.y + bob - scrollY * .25 * k.z, px = k.x;
  const tief = k.b * .45, a = .25 + .65 * k.z;
  x.globalAlpha = a;
  // Oberseite (vom Licht der Kagutsuchi angestrahlt)
  x.fillStyle = "#eef3f6"; x.beginPath();
  x.moveTo(px, py); x.lineTo(px + k.b, py); x.lineTo(px + k.b + tief * .6, py - tief * .5); x.lineTo(px + tief * .6, py - tief * .5); x.fill();
  // Vorderseite
  const gr = x.createLinearGradient(0, py, 0, py + k.hh); gr.addColorStop(0, "#a9b2b8"); gr.addColorStop(1, "#4c535a");
  x.fillStyle = gr; x.fillRect(px, py, k.b, k.hh);
  // rechte Seite
  x.fillStyle = "#636b72"; x.beginPath();
  x.moveTo(px + k.b, py); x.lineTo(px + k.b + tief * .6, py - tief * .5); x.lineTo(px + k.b + tief * .6, py - tief * .5 + k.hh); x.lineTo(px + k.b, py + k.hh); x.fill();
  // Kanten + Risse
  x.strokeStyle = "rgba(20,24,28,.5)"; x.lineWidth = 1; x.strokeRect(px + .5, py + .5, k.b - 1, k.hh - 1);
  if (k.b > 40) { x.beginPath(); x.moveTo(px + k.b * .3, py); x.lineTo(px + k.b * .38, py + k.hh * .5); x.lineTo(px + k.b * .3, py + k.hh); x.stroke(); }
  // Lichtkante oben
  x.globalAlpha = a * .8; x.fillStyle = "#fff"; x.fillRect(px, py, k.b, 1);
}
// Leistung: höchstens 30 Bilder pro Sekunde, Pause wenn ein Vollbild-Fenster offen ist (Gacha, Spiele, Filme)
// oder der Tab im Hintergrund ist; bei "Bewegung reduzieren" nur ein ruhiges Standbild.
const HG_RUHIG = matchMedia("(prefers-reduced-motion: reduce)");
let hgZuletzt = 0, hgPause = false;
const hgVerdeckt = () => document.body.style.overflow === "hidden" || document.hidden;
function schleife(t) {
  if (hgVerdeckt()) { hgPause = true; setTimeout(() => requestAnimationFrame(schleife), 400); return; }
  hgPause = false; hgZuletzt = t; zeichne();
  if (!HG_RUHIG.matches) setTimeout(() => requestAnimationFrame(schleife), 24);   // ~30 Bilder/s, ohne jedes Bild aufzuwachen
}
// ===== Black Clover (dämonisch) =====
// Kleeblatt-Bild einmal laden und daraus zwei fertige Sprites backen (schwarz mit rotem Glühen / dunkelrot)
const kleeSprites = [];
(() => {
  const bild = new Image();
  bild.onload = () => {
    for (const [farbe, glut] of [["#000", "rgba(220,20,30,.9)"], ["#3a0508", "rgba(0,0,0,.9)"]]) {
      const G = 96, P = 24, c = document.createElement("canvas"); c.width = c.height = G + P * 2;
      const t = document.createElement("canvas"); t.width = t.height = G; const tx = t.getContext("2d");
      tx.drawImage(bild, 0, 0, G, G); tx.globalCompositeOperation = "source-in"; tx.fillStyle = farbe; tx.fillRect(0, 0, G, G);
      const cx = c.getContext("2d"); cx.shadowColor = glut; cx.shadowBlur = 14; cx.drawImage(t, P, P); cx.shadowBlur = 0; cx.drawImage(t, P, P);
      kleeSprites.push(c);
    }
  };
  bild.src = "gacha/klee.png";
})();
function kleeblatt(px, py, gr, dreh, alpha, art) {
  const sp = kleeSprites[art]; if (!sp) return;
  x.save(); x.translate(px, py); x.rotate(dreh); x.globalAlpha = alpha; x.drawImage(sp, -gr, -gr, gr * 2, gr * 2); x.restore();
}
// Schattenhafte Höllenkreaturen: tauchen aus dem Dunkel auf, wiegen sich, starren mit roten Augen und verblassen wieder
const daemonen = Array.from({length: 4}, (_, i) => neuerDaemon(i, Math.random() * 6.28));
function neuerDaemon(i, phase = 0) {
  const seite = i % 2 ? 1 : -1;
  return {i, phase, x: .5 + seite * (.22 + Math.random() * .25), y: .72 + Math.random() * .22, gr: .36 + Math.random() * .22,
    t: Math.random() * 100, dauer: 900 + Math.random() * 700, alter: phase * 120, horn: .7 + Math.random() * .6, blinzel: 0, zug: (Math.random() - .5) * .00015};
}
function daemonZeichnen(dm, F) {
  dm.t += .02 * F; dm.alter += F; dm.x += dm.zug * F;
  if (dm.alter > dm.dauer) { Object.assign(dm, neuerDaemon(dm.i)); return; }
  const a = Math.sin(Math.PI * dm.alter / dm.dauer) ** 1.5;   // langsam ein- und ausblenden
  if (a < .01) return;
  const S = dm.gr * Math.min(h, w * 1.3), px = dm.x * w, py = dm.y * h + Math.sin(dm.t * .7) * S * .03 - a * S * .08;
  x.save(); x.translate(px, py); x.scale(S, S); x.rotate(Math.sin(dm.t * .5) * .04);
  // Höllenglut hinter der Gestalt, damit die schwarze Silhouette sichtbar wird
  x.globalAlpha = a; const au = x.createRadialGradient(0, .05, 0, 0, .05, .95);
  au.addColorStop(0, "rgba(170,12,22,.5)"); au.addColorStop(.5, "rgba(110,5,12,.22)"); au.addColorStop(1, "rgba(60,0,5,0)");
  x.fillStyle = au; x.fillRect(-.95, -.9, 1.9, 1.9);
  x.globalAlpha = .9 * a;
  // Körper: buckelige Gestalt, die nach unten in Rauch zerfällt
  const kg = x.createLinearGradient(0, -.3, 0, 1); kg.addColorStop(0, "#000"); kg.addColorStop(.55, "rgba(0,0,0,.92)"); kg.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = kg; x.beginPath();
  const at = Math.sin(dm.t) * .02;
  x.moveTo(-.55, 1.05); x.bezierCurveTo(-.5, .5, -.48 + at, .22, -.3, .12); x.bezierCurveTo(-.18, .06, -.14, .02, -.12, -.06);
  x.bezierCurveTo(-.16, -.2, -.1, -.3, 0, -.31); x.bezierCurveTo(.1, -.3, .16, -.2, .12, -.06);
  x.bezierCurveTo(.14, .02, .18, .06, .3, .12); x.bezierCurveTo(.48 - at, .22, .5, .5, .55, 1.05); x.closePath(); x.fill();
  // Hörner
  x.fillStyle = "#000";
  for (const sx of [-1, 1]) {
    x.beginPath(); x.moveTo(sx * .05, -.27); x.quadraticCurveTo(sx * .22 * dm.horn, -.36, sx * .2 * dm.horn, -.52 * dm.horn - .02);
    x.quadraticCurveTo(sx * .17 * dm.horn, -.38, sx * .1, -.2); x.closePath(); x.fill();
  }
  // Arme mit Krallen, die langsam ins Leere greifen
  x.strokeStyle = "rgba(0,0,0,.95)"; x.lineCap = "round";
  for (const sx of [-1, 1]) {
    const sw = Math.sin(dm.t * 1.1 + sx) * .07, hx = sx * (.62 + sw), hy = .5 + Math.cos(dm.t * .9 + sx) * .05;
    x.lineWidth = .07; x.beginPath(); x.moveTo(sx * .3, .16); x.quadraticCurveTo(sx * .55, .05 + sw, hx, hy); x.stroke();
    x.lineWidth = .018;
    for (let k = -1; k <= 1; k++) { x.beginPath(); x.moveTo(hx, hy); x.quadraticCurveTo(hx + sx * .06, hy + .03 + k * .03, hx + sx * (.05 + .03 * Math.abs(k)), hy + .11 + k * .05); x.stroke(); }
  }
  // Rauchfetzen am Rand
  for (let k = 0; k < 4; k++) {
    const rx = Math.sin(dm.t * .6 + k * 1.7) * .5, ry = .55 + ((dm.t * .05 + k * .25) % 1) * .4, rr = .12 + .05 * Math.sin(dm.t + k);
    const rg = x.createRadialGradient(rx, ry, 0, rx, ry, rr); rg.addColorStop(0, "rgba(0,0,0,.6)"); rg.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = rg; x.fillRect(rx - rr, ry - rr, rr * 2, rr * 2);
  }
  // Rot glühende Augen (blinzeln ab und zu)
  if (dm.blinzel > 0) dm.blinzel -= F; else if (Math.random() < .004 * F) dm.blinzel = 8;
  const offen = dm.blinzel > 0 ? .15 : 1;
  x.globalAlpha = a; x.shadowColor = "#ff1a1a"; x.shadowBlur = 14; x.fillStyle = "#ff3b2f";
  for (const sx of [-1, 1]) { x.beginPath(); x.ellipse(sx * .055, -.15, .028, .012 * offen, sx * .35, 0, 6.28); x.fill(); }
  x.restore();
}
// ===== Zombie Land Saga: Idol-Bühne mit Scheinwerfern, Publikum mit Leuchtstäben, Herzen und Noten =====
let zlsZeit = 0, publikum = [], publikumW = 0;
const PENLIGHT = ["#ff5fa2", "#8fe388", "#c77dff", "#ffe066", "#5fd4ff", "#ff9f43"];
function publikumBauen() {
  publikum = []; publikumW = w;
  for (let reihe = 0; reihe < 2; reihe++) for (let px = -10 + reihe * 14; px < w + 20; px += 26 + Math.random() * 10)
    publikum.push({x: px, reihe, gr: (reihe ? 15 : 12) + Math.random() * 3, farbe: PENLIGHT[Math.random() * PENLIGHT.length | 0], phase: Math.random() < .8 ? 0 : Math.PI, hoch: Math.random() * 6});
}
function herz(px, py, gr) {
  x.beginPath(); x.moveTo(px, py + gr * .35);
  x.bezierCurveTo(px - gr * 1.1, py - gr * .45, px - gr * .45, py - gr * 1.15, px, py - gr * .45);
  x.bezierCurveTo(px + gr * .45, py - gr * 1.15, px + gr * 1.1, py - gr * .45, px, py + gr * .35); x.closePath();
}
function stern(px, py, gr, dreh) {
  x.beginPath(); for (let k = 0; k < 10; k++) { const a = dreh + k * Math.PI / 5, r = k % 2 ? gr * .45 : gr; x.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r); } x.closePath();
}
function buehneZeichnen(F) {
  zlsZeit += F / 60; const takt = zlsZeit * 2.1;   // ca. 126 BPM
  if (publikumW !== w) publikumBauen();
  x.save(); x.globalCompositeOperation = "lighter";
  // Scheinwerfer von oben, die über die Bühne schwenken
  const kegel = [["255,95,162", .18, 0], ["199,125,255", .82, 2], ["143,227,136", .5, 4], ["255,224,102", .3, 5.5]];
  for (const [rgb, pos, ph] of kegel) {
    const ax = w * pos, ay = -20, win = Math.sin(zlsZeit * .55 + ph) * .55, len = h * 1.25, br = .16;
    const ex1 = ax + Math.sin(win - br) * len, ey1 = ay + Math.cos(win - br) * len, ex2 = ax + Math.sin(win + br) * len, ey2 = ay + Math.cos(win + br) * len;
    const gr = x.createLinearGradient(ax, ay, (ex1 + ex2) / 2, (ey1 + ey2) / 2);
    const puls = .14 + .06 * Math.max(0, Math.sin(takt * Math.PI * 2 + ph));
    gr.addColorStop(0, `rgba(${rgb},${puls * 1.6})`); gr.addColorStop(.7, `rgba(${rgb},${puls * .5})`); gr.addColorStop(1, `rgba(${rgb},0)`);
    x.globalAlpha = 1; x.fillStyle = gr; x.beginPath(); x.moveTo(ax, ay); x.lineTo(ex1, ey1); x.lineTo(ex2, ey2); x.closePath(); x.fill();
  }
  // Leuchtstäbe des Publikums, im Takt geschwenkt
  const schwung = Math.sin(takt * Math.PI);
  for (const p of publikum) {
    const by = h - (p.reihe ? 8 : 40) - p.hoch, win = (schwung * (p.phase ? -1 : 1)) * .55, lx = p.x + 10, ly = by - p.gr * 1.6;
    const ex = lx + Math.sin(win) * 34, ey = ly - Math.cos(win) * 34;
    x.strokeStyle = p.farbe; x.lineCap = "round";
    x.globalAlpha = .22; x.lineWidth = 11; x.beginPath(); x.moveTo(lx, ly); x.lineTo(ex, ey); x.stroke();
    x.globalAlpha = .95; x.lineWidth = 3.5; x.beginPath(); x.moveTo(lx, ly); x.lineTo(ex, ey); x.stroke();
  }
  x.restore();
  // Köpfe und Schultern als dunkle Silhouetten davor
  x.globalAlpha = 1; x.fillStyle = "#12030f";
  for (const p of publikum) {
    const by = h - (p.reihe ? 8 : 40) - p.hoch, hop = Math.max(0, Math.sin(takt * Math.PI * 2 + p.x)) * 3;
    x.beginPath(); x.arc(p.x, by - p.gr - hop, p.gr * .62, 0, 6.28); x.fill();
    x.beginPath(); x.ellipse(p.x, by + p.gr * .5 - hop, p.gr * 1.15, p.gr * .9, 0, Math.PI, 0); x.fill();
    x.fillRect(p.x - p.gr * 1.15, by + p.gr * .5 - hop, p.gr * 2.3, 60);
  }
}
// ===== Silent Hill 2: nebelige Kleinstadt + Filmrisse =====
// Die Stadt wird nur einmal (bzw. bei Größenänderung) in ein eigenes Bild gezeichnet: mehrere Häuserreihen, je weiter hinten, desto mehr im Nebel.
let stadtBild = null, stadtW = 0, stadtH = 0;
function stadtBauen() {
  const d = Math.min(1.5, devicePixelRatio || 1), b = document.createElement("canvas");
  b.width = w * d; b.height = h * d; const g = b.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0);
  let saat = 7; const zuf = () => (saat = (saat * 16807) % 2147483647) / 2147483647;
  const nebelF = [140, 142, 136], dunkel = [24, 24, 23];
  const farbe = (f, a = 1) => `rgba(${nebelF.map((n, k) => Math.round(n + (dunkel[k] - n) * f)).join(",")},${a})`;
  const reihen = 5;
  for (let r = 0; r < reihen; r++) {
    const f = .18 + .82 * (r / (reihen - 1)) ** 1.6, boden = h * (.6 + r * .085), mass = .55 + r * .22;
    g.fillStyle = farbe(f);
    let px = -30 - zuf() * 60;
    while (px < w + 40) {
      const bw = (40 + zuf() * 110) * mass, bh = (40 + zuf() * (r < 2 ? 260 : 150)) * mass, top = boden - bh;
      g.fillStyle = farbe(f); g.fillRect(px, top, bw, h - top);
      const dach = zuf();
      if (dach < .3) { g.beginPath(); g.moveTo(px - 4 * mass, top); g.lineTo(px + bw / 2, top - bw * .35); g.lineTo(px + bw + 4 * mass, top); g.fill(); }   // Giebeldach
      else if (dach < .45) {   // Wassertank auf Stelzen
        const tx = px + bw * (.2 + zuf() * .4), tw = 18 * mass;
        g.fillRect(tx, top - 26 * mass, tw, 16 * mass); g.fillRect(tx + 2 * mass, top - 10 * mass, 2 * mass, 10 * mass); g.fillRect(tx + tw - 4 * mass, top - 10 * mass, 2 * mass, 10 * mass);
        g.beginPath(); g.moveTo(tx - 2, top - 26 * mass); g.lineTo(tx + tw / 2, top - 34 * mass); g.lineTo(tx + tw + 2, top - 26 * mass); g.fill();
      } else if (dach < .6) { g.fillRect(px + bw * .7, top - 22 * mass, 7 * mass, 22 * mass); }   // Schornstein
      else if (dach < .7) { g.fillRect(px + bw * .5, top - 40 * mass, 1.5, 40 * mass); g.fillRect(px + bw * .5 - 6 * mass, top - 32 * mass, 12 * mass, 1.5); }   // Antenne
      // Fenster: fast alle dunkel, ganz selten ein schwaches Licht
      if (r >= 2) for (let fy = top + 10 * mass; fy < boden - 14 * mass; fy += 18 * mass) for (let fx = px + 7 * mass; fx < px + bw - 12 * mass; fx += 16 * mass) {
        const z = zuf(); if (z < .35) continue;
        g.fillStyle = z > .985 ? "rgba(190,160,100,.55)" : farbe(Math.min(1, f + .12), .9); g.fillRect(fx, fy, 7 * mass, 9 * mass);
      }
      px += bw + zuf() * 14 * mass;
    }
    // vorderste Reihe: Strommasten mit durchhängenden Leitungen und Straßenlaternen
    if (r === reihen - 1) {
      g.fillStyle = g.strokeStyle = farbe(1); g.lineWidth = 1.2;
      const masten = []; for (let mx = 40 + zuf() * 80; mx < w + 200; mx += 220 + zuf() * 140) masten.push(mx);
      for (const mx of masten) { g.fillRect(mx, boden - 230, 5, 230); g.fillRect(mx - 26, boden - 214, 57, 4); g.fillRect(mx - 18, boden - 196, 41, 3); }
      for (let k = 0; k < masten.length - 1; k++) for (const [yy, dx] of [[-214, -24], [-214, 26], [-196, -14], [-196, 20]]) {
        const a = masten[k] + dx, e = masten[k + 1] + dx; g.beginPath(); g.moveTo(a, boden + yy); g.quadraticCurveTo((a + e) / 2, boden + yy + 34, e, boden + yy); g.stroke();
      }
      for (let lx = 140 + zuf() * 100; lx < w; lx += 300 + zuf() * 200) { g.fillRect(lx, boden - 120, 3, 120); g.fillRect(lx, boden - 120, 22, 3);
        const lg = g.createRadialGradient(lx + 20, boden - 112, 0, lx + 20, boden - 112, 60); lg.addColorStop(0, "rgba(235,225,190,.35)"); lg.addColorStop(1, "rgba(235,225,190,0)");
        g.fillStyle = lg; g.fillRect(lx - 40, boden - 172, 120, 120); g.fillStyle = farbe(1); }
    }
    // Nebelschicht zwischen den Reihen
    const ng = g.createLinearGradient(0, boden - 200, 0, h); ng.addColorStop(0, "rgba(160,162,156,0)"); ng.addColorStop(.5, "rgba(160,162,156,.28)"); ng.addColorStop(1, "rgba(150,152,146,.5)");
    g.fillStyle = ng; g.fillRect(0, boden - 200, w, h);
  }
  // Boden versinkt im Nebel
  const bg = g.createLinearGradient(0, h * .8, 0, h); bg.addColorStop(0, "rgba(140,142,137,0)"); bg.addColorStop(1, "rgba(140,142,137,.75)");
  g.fillStyle = bg; g.fillRect(0, h * .8, w, h * .2);
  stadtBild = b; stadtW = w; stadtH = h;
}
let rissRest = 0, rissPause = 200 + Math.random() * 300, riss = null;
function stadtZeichnen(F) {
  if (!stadtBild || stadtW !== w || stadtH !== h) stadtBauen();
  x.globalAlpha = 1;
  if (riss) {   // Filmriss: Bild springt, ein Streifen verrutscht
    x.drawImage(stadtBild, 0, riss.sprung, w, h);
    x.drawImage(stadtBild, 0, riss.by * stadtBild.height / h, stadtBild.width, riss.bh * stadtBild.height / h, riss.bx, riss.by + riss.sprung, w, riss.bh);
  } else x.drawImage(stadtBild, 0, 0, w, h);
}
function filmRiss(F) {
  x.globalAlpha = 1;
  if (!riss) {
    rissPause -= F;
    if (Math.random() < .01 * F) { x.fillStyle = "rgba(230,228,220,.35)"; x.fillRect(Math.random() * w, 0, 1, h); }   // einzelner Kratzer
    if (rissPause <= 0) {
      const y0 = h * (.15 + Math.random() * .7);
      riss = {rest: 12 + Math.random() * 14, sprung: (Math.random() - .5) * 70, by: Math.random() * h, bh: 20 + Math.random() * 90, bx: (Math.random() - .5) * 140,
        y0, zacken: Array.from({length: 26}, () => (Math.random() - .5) * 22), hell: Math.random() < .5, kratzer: Array.from({length: 2 + Math.random() * 5 | 0}, () => Math.random() * w)};
    }
    return;
  }
  riss.rest -= F;
  if (riss.rest > 18) { x.fillStyle = riss.hell ? "rgba(255,252,240,.28)" : "rgba(0,0,0,.45)"; x.fillRect(0, 0, w, h); }   // Aufblitzen am Anfang
  // gezackter Riss quer übers Bild: schwarze Lücke mit hellen ausgefransten Rändern
  const pts = riss.zacken.map((z, k) => [k / (riss.zacken.length - 1) * w, riss.y0 + z + Math.sin(k * 1.7) * 6]);
  x.beginPath(); pts.forEach(([px, py], k) => k ? x.lineTo(px, py - 5) : x.moveTo(px, py - 5)); for (let k = pts.length - 1; k >= 0; k--) x.lineTo(pts[k][0], pts[k][1] + 5 + (k % 3) * 2);
  x.closePath(); x.fillStyle = "#0b0a09"; x.fill();
  x.strokeStyle = "rgba(235,232,222,.7)"; x.lineWidth = 1.2; x.beginPath(); pts.forEach(([px, py], k) => k ? x.lineTo(px, py - 6) : x.moveTo(px, py - 6)); x.stroke();
  x.fillStyle = "rgba(230,228,220,.55)"; for (const kx of riss.kratzer) x.fillRect(kx + (Math.random() - .5) * 6, 0, 1 + Math.random(), h);
  // Brandfleck am Riss
  const bx = w * .5 + riss.zacken[3] * 10, rg = x.createRadialGradient(bx, riss.y0, 0, bx, riss.y0, 50);
  rg.addColorStop(0, "rgba(10,6,4,.8)"); rg.addColorStop(.6, "rgba(90,40,15,.35)"); rg.addColorStop(1, "rgba(90,40,15,0)"); x.fillStyle = rg; x.fillRect(bx - 50, riss.y0 - 50, 100, 100);
  if (riss.rest <= 0) { riss = null; rissPause = 260 + Math.random() * 520; }   // nächster Riss nach ca. 4–13 s
}
// Silent Hill 2: große, langsam ziehende Nebelschwaden
const nebelSchwaden = Array.from({length: 7}, () => ({x: Math.random(), y: .2 + Math.random() * .8, r: .35 + Math.random() * .35, v: (Math.random() - .5) * .0006, a: .08 + Math.random() * .1}));
function nebelZeichnen() {
  for (const n of nebelSchwaden) {
    n.x += n.v * 2; if (n.x < -.4) n.x = 1.4; if (n.x > 1.4) n.x = -.4;
    const cx = n.x * w, cy = n.y * h, r = n.r * Math.max(w, h);
    const gr = x.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, `rgba(205,207,200,${n.a})`); gr.addColorStop(1, "rgba(205,207,200,0)");
    x.globalAlpha = 1; x.fillStyle = gr; x.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
}
function zeichne() {
  const F = 2;
  x.clearRect(0, 0, w, h);   // (F: 30 statt 60 Bilder pro Sekunde -> doppelte Schritte, gleiche Geschwindigkeit)
  if (document.body.dataset.design === "sh2") { stadtZeichnen(F); nebelZeichnen(); }
  const d = document.body.dataset.design;
  if (d === "bc") for (const dm of daemonen) daemonZeichnen(dm, F);
  if (d === "zls") buehneZeichnen(F);
  if (d === "smt") for (const k of bloecke) {
    k.t += k.s * F; k.x += k.v * k.z * F;
    if (k.x > w + 120) k.x = -k.b - 80; if (k.x < -k.b - 120) k.x = w + 80;
    block(k);
  }
  for (const s of liste) {
    if (d === "ff7") {          // Lebensstrom: grüne Lichtpunkte steigen auf
      s.t += s.s * F; s.y -= s.v * 4 * F; s.x += Math.sin(s.t) * .3 * F;
      if (s.y < 0) { s.y = h; s.x = Math.random() * w; }
      x.globalAlpha = (.25 + .5 * Math.abs(Math.sin(s.t))) * (s.y / h);
      x.fillStyle = s.r > 1 ? "#7dff9e" : "#b8ffd0";
      x.beginPath(); x.arc(s.x, s.y, s.r * 1.3, 0, 6.28); x.fill();
    } else if (d === "smt") {   // Staub im Vortex: helle Körnchen treiben schräg nach oben
      s.t += s.s * F; s.y -= s.v * 1.5 * F; s.x += s.v * 2 * F;
      if (s.y < 0 || s.x > w) { s.y = h * Math.random() + h * .3; s.x = Math.random() * w - 50; }
      x.globalAlpha = .15 + .35 * Math.abs(Math.sin(s.t));
      x.fillStyle = "#e9eef2"; x.fillRect(s.x, s.y, s.r, s.r);
    } else if (d === "p3") {    // Persona 3: Luftblasen steigen im Wasser auf
      s.t += s.s * F; s.y -= s.v * 2.2 * F; s.x += Math.sin(s.t * 2) * .4 * F;
      if (s.y < h * .08) { s.y = h + 10; s.x = Math.random() * w; }
      x.globalAlpha = .12 + .3 * Math.abs(Math.sin(s.t)) * Math.min(1, (s.y / h) * 1.6);
      x.strokeStyle = "#bff3ff"; x.lineWidth = .8;
      x.beginPath(); x.arc(s.x, s.y, s.r * 2.2, 0, 6.28); x.stroke();
    } else if (d === "bc") {    // Black Clover: schwarze Kleeblätter mit Höllenglut segeln herab, dazwischen Glut und Asche
      s.t += s.s * F; s.y += s.v * 1.3 * F; s.x += Math.sin(s.t) * .6 * F;
      if (s.y > h + 30) { s.y = -30; s.x = Math.random() * w; }
      if (s.r > 1.5) { kleeblatt(s.x, s.y, s.r * 12, s.t * .5, .45 + .35 * Math.abs(Math.sin(s.t)), s.r > 1.56 ? 0 : 1); }
      else { x.globalAlpha = .3 + .6 * Math.abs(Math.sin(s.t * 2)); x.fillStyle = s.r > .7 ? "#ff3020" : "#1a0000"; x.fillRect(s.x, s.y, s.r * 1.6, s.r * 1.6); }   // Glut und schwarze Asche
    } else if (d === "dr") {    // Danganronpa: pinke Tropfen fallen, ab und zu ein Splitter
      s.t += s.s * F; s.y += s.v * 5 * F;
      if (s.y > h + 10) { s.y = -10; s.x = Math.random() * w; }
      x.globalAlpha = .35 + .4 * Math.abs(Math.sin(s.t));
      x.fillStyle = s.r > 1.3 ? "#ffffff" : "#ff2d8a";
      if (s.r > 1.3) { x.save(); x.translate(s.x, s.y); x.rotate(s.t); x.fillRect(-s.r * 2, -s.r * .6, s.r * 4, s.r * 1.2); x.restore(); }
      else { x.beginPath(); x.ellipse(s.x, s.y, s.r * 1.2, s.r * 2.4, 0, 0, 6.28); x.fill(); }
    } else if (d === "zls") {   // Zombie Land Saga: Herzen (manche genäht), Sterne, Noten und Konfetti schweben
      s.t += s.s * F; s.y -= s.v * 2.2 * F; s.x += Math.sin(s.t) * .5 * F;
      if (s.y < -20) { s.y = h * .85; s.x = Math.random() * w; }
      const blink = .35 + .5 * Math.abs(Math.sin(s.t * 1.5)), obenAus = Math.min(1, s.y / (h * .15));
      x.globalAlpha = blink * obenAus;
      if (s.r > 1.45) {
        herz(s.x, s.y, s.r * 8); x.fillStyle = "#ff5fa2"; x.fill();
        if (s.r > 1.52) { x.strokeStyle = "#3a0c2a"; x.lineWidth = 1.3; x.beginPath(); x.moveTo(s.x - s.r * 5, s.y - s.r * 4.5); x.lineTo(s.x + s.r * 2.5, s.y + s.r * 1.5); x.stroke();   // Naht
          for (let k = 0; k < 4; k++) { const u = k / 3, nx = s.x - s.r * 5 + u * s.r * 7.5, ny = s.y - s.r * 4.5 + u * s.r * 6; x.beginPath(); x.moveTo(nx - 2.5, ny + 2.5); x.lineTo(nx + 2.5, ny - 2.5); x.stroke(); } }
      } else if (s.r > 1.25) { stern(s.x, s.y, s.r * 4.5, s.t); x.fillStyle = "#ffe066"; x.fill(); }
      else if (s.r > 1.05) { x.fillStyle = x.strokeStyle = "#f3c4ff"; x.lineWidth = 1.5; const g2 = s.r * 3;
        x.beginPath(); x.ellipse(s.x, s.y, g2, g2 * .72, -.4, 0, 6.28); x.fill(); x.beginPath(); x.moveTo(s.x + g2 * .9, s.y); x.lineTo(s.x + g2 * .9, s.y - g2 * 3.4); x.lineTo(s.x + g2 * 2.1, s.y - g2 * 2.6); x.stroke(); }   // Note
      else { x.fillStyle = ["#ff5fa2", "#8fe388", "#c77dff", "#ffe066"][(s.x | 0) % 4]; x.save(); x.translate(s.x, s.y); x.rotate(s.t * 3); x.fillRect(-s.r * 2, -s.r, s.r * 4, s.r * 2); x.restore(); }
    } else if (d === "sh2") {   // Silent Hill 2: Asche treibt langsam durch den Nebel
      s.t += s.s * F; s.y += s.v * .9 * F; s.x += (Math.sin(s.t) * .5 + .15) * F;
      if (s.y > h + 10 || s.x > w + 10) { s.y = -10; s.x = Math.random() * w; }
      x.globalAlpha = .25 + .35 * Math.abs(Math.sin(s.t));
      x.fillStyle = s.r > 1 ? "#d8d6d0" : "#8f8c86"; x.fillRect(s.x, s.y, s.r * 1.4, s.r * 1.1);
    } else {                    // Weltall: Sterne
      s.t += s.s * F; s.y += s.v * F; if (s.y > h) { s.y = 0; s.x = Math.random() * w; }
      x.globalAlpha = .4 + .6 * Math.abs(Math.sin(s.t));
      x.fillStyle = "#fff"; x.beginPath(); x.arc(s.x, s.y, s.r, 0, 6.28); x.fill();
    }
  }
  if (d === "sh2") filmRiss(F);
}
addEventListener("resize", () => { groesse(); bloeckeBauen(); if (HG_RUHIG.matches) zeichne(); }); groesse(); bloeckeBauen();
zeichne(); requestAnimationFrame(schleife);
HG_RUHIG.addEventListener?.("change", () => requestAnimationFrame(schleife));
new MutationObserver(() => { if (HG_RUHIG.matches) zeichne(); }).observe(document.body, {attributes: true, attributeFilter: ["data-design"]});

// ===== Ace Attorney: Gerichtssaal in Pixel-Optik (wie auf dem DS, 192 Pixel hoch) =====
// Die Szene ist breiter als der Bildschirm: beim Scrollen schwenkt die "Kamera"
// von der Verteidigung über den Richter bis zur Anklage.
{
  const leinwand = document.getElementById("aaSaal"), ctx = leinwand.getContext("2d");
  const H = 192, WW = 720;          // Welt: 720 × 192 Pixel
  const welt = document.createElement("canvas"); welt.width = WW; welt.height = H;
  const g = welt.getContext("2d");
  const r = (f, x0, y0, b, h) => { g.fillStyle = f; g.fillRect(Math.round(x0), Math.round(y0), Math.round(b), Math.round(h)); };
  const raster = (f, x0, y0, b, h) => { g.fillStyle = f; for (let y = y0; y < y0 + h; y++) for (let x = x0 + (y % 2); x < x0 + b; x += 2) g.fillRect(x, y, 1, 1); };

  function pult(mx, top, breite, hoehe) {      // Holzpult mit Kassetten
    const x0 = mx - breite / 2;
    r("#2a1608", x0 - 1, top - 1, breite + 2, hoehe + 2);
    r("#b47a42", x0, top, breite, 5); r("#d39a5a", x0, top, breite, 1);
    r("#7a4520", x0, top + 5, breite, hoehe - 5);
    raster("#5e3414", x0, top + hoehe - 6, breite, 6);
    const n = Math.max(2, Math.round(breite / 34)), fb = (breite - 8) / n;
    for (let i = 0; i < n; i++) {
      const px = x0 + 4 + i * fb;
      r("#5e3414", px + 2, top + 10, fb - 4, hoehe - 20); r("#8c5329", px + 4, top + 12, fb - 8, hoehe - 24);
      r("#a3663a", px + 4, top + 12, fb - 8, 1);
    }
  }
  function zeichneWelt() {
    // Decke + obere Wand
    r("#1c0f06", 0, 0, WW, H);
    r("#2e1a0b", 0, 0, WW, 34); r("#4a2a12", 0, 30, WW, 4); r("#6b3f1f", 0, 34, WW, 2);
    for (let x = 0; x < WW; x += 60) r("#24140a", x, 0, 4, 34);
    // Wandvertäfelung
    r("#6b3f1f", 0, 36, WW, 96);
    for (let x = 0; x < WW; x += 30) {
      r("#55301a", x, 36, 2, 96); r("#80502b", x + 2, 36, 1, 96);
      r("#5e3519", x + 6, 46, 18, 34); r("#77462a", x + 7, 47, 16, 32);
      r("#5e3519", x + 6, 88, 18, 34); r("#77462a", x + 7, 89, 16, 32);
    }
    raster("#2a1608", 0, 36, WW, 4);
    // Wappen mit Waage über dem Richter
    const mx = WW / 2;
    r("#3a2410", mx - 22, 40, 44, 40); r("#c99a3a", mx - 20, 42, 40, 36); r("#8a6420", mx - 18, 44, 36, 32);
    r("#f2d07a", mx - 1, 48, 2, 22); r("#f2d07a", mx - 13, 52, 26, 2);
    r("#f2d07a", mx - 15, 54, 1, 8); r("#f2d07a", mx + 14, 54, 1, 8);
    r("#f2d07a", mx - 18, 62, 7, 2); r("#f2d07a", mx + 11, 62, 7, 2); r("#f2d07a", mx - 6, 70, 12, 2);
    // Richterstuhl
    r("#2a0c0c", mx - 20, 70, 40, 40); r("#7a1a1a", mx - 18, 72, 36, 38); r("#9c2a24", mx - 16, 74, 32, 2);
    r("#c99a3a", mx - 18, 72, 36, 1);
    // Richterpult (erhöht) + Hammer
    r("#3a2410", mx - 76, 150, 152, 6);
    pult(mx, 96, 140, 56);
    r("#4a2a12", mx + 30, 92, 18, 4); r("#8c5329", mx + 34, 88, 10, 4); r("#5e3414", mx + 38, 86, 2, 2);
    // Geländer
    for (const [a, b] of [[0, mx - 80], [mx + 80, WW]]) {
      r("#8c5329", a, 126, b - a, 4); r("#b47a42", a, 126, b - a, 1); r("#5e3414", a, 148, b - a, 3);
      for (let x = a + 3; x < b; x += 8) { r("#6e3f1c", x, 130, 3, 18); r("#9a6033", x, 130, 1, 18); }
    }
    // Boden
    for (let y = 152, z = 0; y < H; y += 8, z++) for (let x = (z % 2) * 10; x < WW; x += 20) { r("#4a2e1a", x, y, 10, 8); r("#3a2414", x + 10, y, 10, 8); }
    raster("#120a05", 0, 152, WW, 2);
    // Verteidigung (links) und Anklage (rechts)
    pult(110, 132, 110, 52); pult(WW - 110, 132, 110, 52);
    r("#2b55c8", 92, 136, 36, 6); r("#ffd65d", 93, 137, 34, 1);     // Namensschild blau
    r("#a82020", WW - 128, 136, 36, 6); r("#ffd65d", WW - 127, 137, 34, 1); // Namensschild rot
    // Lichtkegel von oben + Abdunkeln
    g.fillStyle = "rgba(255,220,150,.06)"; g.beginPath(); g.moveTo(mx - 40, 0); g.lineTo(mx + 40, 0); g.lineTo(mx + 120, H); g.lineTo(mx - 120, H); g.fill();
    g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(0, 0, WW, H);
  }
  zeichneWelt();

  let vw = 0;
  function saal() {
    if (document.body.dataset.design !== "aa") return;
    const neu = Math.min(WW, Math.max(120, Math.round(H * innerWidth / innerHeight)));
    if (neu !== vw) { vw = neu; leinwand.width = vw; leinwand.height = H; }
    const max = document.documentElement.scrollHeight - innerHeight;
    const f = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : .5;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(welt, Math.round(f * (WW - vw)), 0, vw, H, 0, 0, vw, H);
  }
  addEventListener("scroll", saal, {passive: true}); addEventListener("resize", saal);
  new MutationObserver(saal).observe(document.body, {attributes: true, attributeFilter: ["data-design"]});
  saal();
}
