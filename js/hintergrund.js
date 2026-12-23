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
function zeichne() {
  const F = 2;   // 30 statt 60 Bilder pro Sekunde -> doppelte Schritte, gleiche Geschwindigkeit
  x.clearRect(0, 0, w, h);
  const d = document.body.dataset.design;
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
    } else {                    // Weltall: Sterne
      s.t += s.s * F; s.y += s.v * F; if (s.y > h) { s.y = 0; s.x = Math.random() * w; }
      x.globalAlpha = .4 + .6 * Math.abs(Math.sin(s.t));
      x.fillStyle = "#fff"; x.beginPath(); x.arc(s.x, s.y, s.r, 0, 6.28); x.fill();
    }
  }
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
