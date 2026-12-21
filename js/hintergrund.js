// Animierter Hintergrund
// Sternenhimmel
const c = document.getElementById("weltall"), x = c.getContext("2d");
let liste = [], w, h;
function groesse() {
  const d = devicePixelRatio || 1;
  w = innerWidth; h = innerHeight; c.width = w * d; c.height = h * d; x.setTransform(d, 0, 0, d, 0, 0);
  liste = Array.from({length: Math.round(w * h / 2500)}, () => ({
    x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.4 + .2,
    t: Math.random() * 6.28, s: Math.random() * .02 + .005, v: Math.random() * .15 + .02
  }));
}
function zeichne() {
  x.clearRect(0, 0, w, h);
  const d = document.body.dataset.design;
  for (const s of liste) {
    if (d === "ff7") {          // Lebensstrom: grüne Lichtpunkte steigen auf
      s.t += s.s; s.y -= s.v * 4; s.x += Math.sin(s.t) * .3;
      if (s.y < 0) { s.y = h; s.x = Math.random() * w; }
      x.globalAlpha = (.25 + .5 * Math.abs(Math.sin(s.t))) * (s.y / h);
      x.fillStyle = s.r > 1 ? "#7dff9e" : "#b8ffd0";
      x.beginPath(); x.arc(s.x, s.y, s.r * 1.3, 0, 6.28); x.fill();
    } else if (d === "smt") {   // Staub im Vortex: helle Körnchen treiben schräg nach oben
      s.t += s.s; s.y -= s.v * 1.5; s.x += s.v * 2;
      if (s.y < 0 || s.x > w) { s.y = h * Math.random() + h * .3; s.x = Math.random() * w - 50; }
      x.globalAlpha = .15 + .35 * Math.abs(Math.sin(s.t));
      x.fillStyle = "#e9eef2"; x.fillRect(s.x, s.y, s.r, s.r);
    } else if (d === "p3") {    // Persona 3: Luftblasen steigen im Wasser auf
      s.t += s.s; s.y -= s.v * 2.2; s.x += Math.sin(s.t * 2) * .4;
      if (s.y < h * .08) { s.y = h + 10; s.x = Math.random() * w; }
      x.globalAlpha = .12 + .3 * Math.abs(Math.sin(s.t)) * Math.min(1, (s.y / h) * 1.6);
      x.strokeStyle = "#bff3ff"; x.lineWidth = .8;
      x.beginPath(); x.arc(s.x, s.y, s.r * 2.2, 0, 6.28); x.stroke();
    } else {                    // Weltall: Sterne
      s.t += s.s; s.y += s.v; if (s.y > h) { s.y = 0; s.x = Math.random() * w; }
      x.globalAlpha = .4 + .6 * Math.abs(Math.sin(s.t));
      x.fillStyle = "#fff"; x.beginPath(); x.arc(s.x, s.y, s.r, 0, 6.28); x.fill();
    }
  }
  requestAnimationFrame(zeichne);
}
addEventListener("resize", groesse); groesse(); zeichne();
