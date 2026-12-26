// ===== Volvo-Taxi: Tübingen =====
// Crazy-Taxi-Fahrspiel auf einer eigenen Seite. Die Stadt stammt aus echten Kartendaten (OpenStreetMap-Straßen, Flüsse,
// Bahn, Wald und Höhenmodell), so verzerrt, dass die Altstadt groß bleibt und die Außenbezirke näher rücken.
// Grafik: Cel-Shading mit dicken schwarzen Konturen (Toon-Licht in harten Stufen + „Inverted Hull“-Outlines).
"use strict";
const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js";
let T = null;
const V = new URLSearchParams(location.search).get("v") || "";

// ---------- Helfer ----------
const kl = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = kl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const zufall = (() => { let s = 20261224; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
const wahl = l => l[Math.floor(Math.random() * l.length)];
const wahlS = l => l[Math.floor(zufall() * l.length)];
const winkelDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const heuteTag = () => new Intl.DateTimeFormat("de-DE", {timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit"}).format(new Date());

// ---------- Weltdaten ----------
const W = {};   // wird aus taxi/welt.json gefüllt
let HG = null, G = null;   // Höhengitter (Float32Array) + Kopf
// Straßenlinien leicht glätten (Chaikin), damit Zickzack aus der Kartenerkennung zu sauberen Kurven wird
function glaetten(p, runden = 2) {
  for (let r = 0; r < runden && p.length > 2; r++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1];
      if (Math.hypot(bx - ax, bz - az) < 1.5) { if (i) q.push(p[i]); continue; }
      if (i > 0) q.push([ax * .75 + bx * .25, az * .75 + bz * .25]);
      if (i < p.length - 2) q.push([ax * .25 + bx * .75, az * .25 + bz * .75]);
    }
    q.push(p[p.length - 1]); p = q;
  }
  return p;
}
function weltLesen(j) {
  Object.assign(W, j);
  G = j.gitter;
  const bin = atob(G.h), roh = new Int16Array(bin.length / 2);
  for (let i = 0; i < roh.length; i++) roh[i] = (bin.charCodeAt(i * 2) | bin.charCodeAt(i * 2 + 1) << 8) << 16 >> 16;
  HG = new Float32Array(roh.length); for (let i = 0; i < roh.length; i++) HG[i] = roh[i] * G.faktor;
  G.x1 = G.x0 + (G.nx - 1) * G.d; G.z1 = G.z0 + (G.nz - 1) * G.d;
  // Polylinien als [[x,z],…]
  const paare = f => { const o = []; for (let i = 0; i < f.length; i += 2) o.push([f[i], f[i + 1]]); return o; };
  for (const s of W.strassen) s.p = glaetten(paare(s.p));
  for (const f of W.fluesse) f.p = paare(f.p);
  for (const b of W.bahnen) { const p = paare(b.p), q = [p[0]]; let L = 0; for (let i = 1; i < p.length; i++) { L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (L >= 9 || i === p.length - 1) { q.push(p[i]); L = 0; } } b.p = glaetten(q, 3); }
  segmenteBauen();
}
// Geländehöhe (bilinear)
function gelaende(x, z) {
  const fx = kl((x - G.x0) / G.d, 0, G.nx - 1.001), fz = kl((z - G.z0) / G.d, 0, G.nz - 1.001);
  const i = fx | 0, k = fz | 0, tx = fx - i, tz = fz - k, n = G.nx, o = k * n + i;
  const a = HG[o], b = HG[o + 1], c = HG[o + n], d = HG[o + n + 1];
  return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
}
const bodenY = (x, z) => gelaende(x, z);

// ---------- Räumlicher Index für Straßen- und Flusssegmente ----------
const SEG = {strasse: [], fluss: [], zelle: 20, gs: new Map(), gf: new Map()};
const zk = (i, k) => i * 100003 + k;
function segIndex(map, liste, idx) {
  const s = liste[idx], r = s.w / 2 + 4, Z = SEG.zelle;
  for (let i = Math.floor((Math.min(s.ax, s.bx) - r) / Z); i <= Math.floor((Math.max(s.ax, s.bx) + r) / Z); i++)
    for (let k = Math.floor((Math.min(s.az, s.bz) - r) / Z); k <= Math.floor((Math.max(s.az, s.bz) + r) / Z); k++) {
      const key = zk(i, k); let l = map.get(key); if (!l) map.set(key, l = []); l.push(idx);
    }
}
function segmenteBauen() {
  W.strassen.forEach((s, si) => { for (let i = 0; i < s.p.length - 1; i++) {
    const [ax, az] = s.p[i], [bx, bz] = s.p[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < .01) continue;
    SEG.strasse.push({ax, az, bx, bz, L, dx: (bx - ax) / L, dz: (bz - az) / L, w: s.w, k: s.k, s: si}); segIndex(SEG.gs, SEG.strasse, SEG.strasse.length - 1);
  } });
  W.fluesse.forEach((f, fi) => { for (let i = 0; i < f.p.length - 1; i++) {
    const [ax, az] = f.p[i], [bx, bz] = f.p[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < .01) continue;
    SEG.fluss.push({ax, az, bx, bz, L, dx: (bx - ax) / L, dz: (bz - az) / L, w: f.w, ya: f.y[i], yb: f.y[i + 1], f: fi}); segIndex(SEG.gf, SEG.fluss, SEG.fluss.length - 1);
  } });
}
function naechstes(map, liste, x, z) {
  const Z = SEG.zelle, l = map.get(zk(Math.floor(x / Z), Math.floor(z / Z)));
  let best = null, bd = 1e9, bt = 0;
  if (l) for (const i of l) {
    const s = liste[i], t = kl(((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.L, 0, 1);
    const d = Math.hypot(x - (s.ax + (s.bx - s.ax) * t), z - (s.az + (s.bz - s.az) * t));
    if (d < bd) { bd = d; best = s; bt = t; }
  }
  return best ? {d: bd, s: best, t: bt, rand: bd - best.w / 2} : {d: 1e9, s: null, t: 0, rand: 1e9};
}
const naechsteStrasse = (x, z) => naechstes(SEG.gs, SEG.strasse, x, z);
// Wasser: innerhalb eines Flussbandes und unter der Wasseroberfläche?
function wasserBei(x, z) {
  const n = naechstes(SEG.gf, SEG.fluss, x, z);
  if (!n.s || n.d > n.s.w / 2 - .6) return null;
  return lerp(n.s.ya, n.s.yb, n.t);
}
function istWasser(x, z, y) { const wy = wasserBei(x, z); return wy != null && y < wy + .5 && naechsteStrasse(x, z).rand > 0 ? wy : null; }
const imFeld = (x, z, rand = 0) => x > G.x0 + rand && x < G.x1 - rand && z > G.z0 + rand && z < G.z1 - rand;

// ---------- Kollision: gedrehte Kästen und Kreise in einem Raster ----------
const KOLL = {boxen: [], kreise: [], gitter: new Map(), zelle: 24};
function inGitter(typ, idx, x, z, r) {
  const Z = KOLL.zelle;
  for (let i = Math.floor((x - r) / Z); i <= Math.floor((x + r) / Z); i++) for (let k = Math.floor((z - r) / Z); k <= Math.floor((z + r) / Z); k++) {
    const key = zk(i, k); let l = KOLL.gitter.get(key); if (!l) KOLL.gitter.set(key, l = []); l.push(typ * 1e6 + idx);
  }
}
// a = Drehung um y (wie object.rotation.y); y0/y1 = Höhe, in der der Kasten im Weg ist
function kollBox(x, z, hx, hz, a = 0, y0 = -50, y1 = 500, extra = null) {
  const b = {x, z, hx, hz, ax: Math.cos(a), az: -Math.sin(a), bx: Math.sin(a), bz: Math.cos(a), y0, y1, ...extra};
  KOLL.boxen.push(b); inGitter(0, KOLL.boxen.length - 1, x, z, Math.hypot(hx, hz)); return KOLL.boxen.length - 1;
}
function kollKreis(x, z, r, y0 = -50, y1 = 500, extra = null) {
  KOLL.kreise.push({x, z, r, y0, y1, aus: false, ...extra}); inGitter(1, KOLL.kreise.length - 1, x, z, r);
  return KOLL.kreise.length - 1;
}
const kollPuffer = new Set();
function kollNahe(x, z) {
  const Z = KOLL.zelle; kollPuffer.clear();
  for (let i = Math.floor(x / Z) - 1; i <= Math.floor(x / Z) + 1; i++) for (let k = Math.floor(z / Z) - 1; k <= Math.floor(z / Z) + 1; k++) {
    const l = KOLL.gitter.get(zk(i, k)); if (l) for (const e of l) kollPuffer.add(e);
  }
  return kollPuffer;
}
function abtasten(p, schritt) {
  const out = [[...p[0]]]; let rest = 0;
  for (let i = 0; i < p.length - 1; i++) {
    const [ax, az] = p[i], [bx, bz] = p[i + 1], L = Math.hypot(bx - ax, bz - az); let t = schritt - rest;
    while (t <= L) { out.push([ax + (bx - ax) * t / L, az + (bz - az) * t / L]); t += schritt; }
    rest = L - (t - schritt);
  }
  return out;
}
const laenge = p => { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; };

// ---------- Cel-Shading: Toon-Licht in harten Stufen + Konturen (Inverted Hull) ----------
let TOON_STUFEN = null;
const MAT = {};
function stufen() {
  if (TOON_STUFEN) return TOON_STUFEN;
  const t = new T.DataTexture(new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 255, 255, 255, 255]), 3, 1, T.RGBAFormat);
  t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return TOON_STUFEN = t;
}
function toon(farbe, extra = {}) {
  const k = "t" + farbe + JSON.stringify(extra);
  return MAT[k] ??= new T.MeshToonMaterial({color: farbe, gradientMap: stufen(), ...extra});
}
const KONTUR = {uniforms: null};
function konturMat(dicke = .045) {
  const k = "kontur" + dicke;
  if (MAT[k]) return MAT[k];
  KONTUR.uniforms ??= {farbe: {value: new T.Color("#141018")}, nebelFarbe: {value: new T.Color("#ffdcb4")}, nebelNah: {value: 140}, nebelFern: {value: 520}, breite: {value: 1}};
  return MAT[k] = new T.ShaderMaterial({
    uniforms: {...KONTUR.uniforms, dicke: {value: dicke}},
    vertexShader: `uniform float dicke; uniform float breite; varying float vDist;
      void main() {
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        vec4 wp = m * vec4(position, 1.0);
        vec3 wn = normalize(mat3(m) * normal);
        float d = length((viewMatrix * wp).xyz);
        wp.xyz += wn * (dicke + d * .0021) * breite;
        vec4 vp = viewMatrix * wp; vDist = -vp.z;
        gl_Position = projectionMatrix * vp;
      }`,
    fragmentShader: `uniform vec3 farbe; uniform vec3 nebelFarbe; uniform float nebelNah; uniform float nebelFern; varying float vDist;
      void main() { gl_FragColor = vec4(mix(farbe, nebelFarbe, smoothstep(nebelNah, nebelFern * 1.05, vDist)), 1.0); }`,
    side: T.BackSide
  });
}
// Glatte Normalen (für die Kontur: gleiche Ecken bekommen eine gemittelte Richtung)
function glatteNormalen(geo) {
  const pos = geo.attributes.position, n = new Float32Array(pos.count * 3), map = new Map(), tmp = new T.Vector3();
  const nrm = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    let e = map.get(key); if (!e) map.set(key, e = {v: new T.Vector3(), i: []});
    e.v.add(tmp.set(nrm.getX(i), nrm.getY(i), nrm.getZ(i))); e.i.push(i);
  }
  for (const e of map.values()) { e.v.normalize(); for (const i of e.i) { n[i * 3] = e.v.x; n[i * 3 + 1] = e.v.y; n[i * 3 + 2] = e.v.z; } }
  const g = geo.clone(); g.setAttribute("normal", new T.BufferAttribute(n, 3)); return g;
}
// Baukasten: viele Teile mit Farben zu EINEM Mesh (+ Kontur) zusammenfügen
class Bau {
  constructor() { this.p = []; this.n = []; this.c = []; this.op = []; this.on = []; this.gl = []; this.ogl = []; this.gid = 0; this.gp = [0, 0, 0]; this.mitGlied = false; }
  // Gelenk für Figuren: alle folgenden Teile gehören zu Glied id (1/2 Arme, 3/4 Beine) und drehen sich um den Punkt (px, py, pz)
  gelenk(id = 0, px = 0, py = 0, pz = 0) { this.gid = id; this.gp = [px, py, pz]; if (id) this.mitGlied = true; return this; }
  teil(geo, farbe, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, kontur = true) {
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, "YXZ")), new T.Vector3(1, 1, 1));
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m);
    const col = new T.Color(farbe), pos = g.attributes.position, nor = g.attributes.normal, [gx, gy, gz] = this.gp;
    for (let i = 0; i < pos.count; i++) { this.p.push(pos.getX(i), pos.getY(i), pos.getZ(i)); this.n.push(nor.getX(i), nor.getY(i), nor.getZ(i)); this.c.push(col.r, col.g, col.b); this.gl.push(this.gid, gx, gy, gz); }
    if (kontur) { const o = glatteNormalen(g), op = o.attributes.position, on = o.attributes.normal; for (let i = 0; i < op.count; i++) { this.op.push(op.getX(i), op.getY(i), op.getZ(i)); this.on.push(on.getX(i), on.getY(i), on.getZ(i)); this.ogl.push(this.gid, gx, gy, gz); } }
    return this;
  }
  box(b, h, t, farbe, x, y, z, ry = 0, kontur = true) { return this.teil(new T.BoxGeometry(b, h, t), farbe, x, y, z, ry, 0, 0, kontur); }
  zyl(r1, r2, h, s, farbe, x, y, z, kontur = true) { return this.teil(new T.CylinderGeometry(r1, r2, h, s), farbe, x, y, z, 0, 0, 0, kontur); }
  kugel(r, farbe, x, y, z, sx = 1, sy = 1, sz = 1, kontur = true) { const g = new T.IcosahedronGeometry(r, 1); g.scale(sx, sy, sz); return this.teil(g, farbe, x, y, z, 0, 0, 0, kontur); }
  dach(b, t, h, farbe, x, y, z, ry = 0, kontur = true) { return this.teil(satteldach(b, t, h), farbe, x, y, z, ry, 0, 0, kontur); }
  pyramide(b, t, h, farbe, x, y, z, ry = 0, kontur = true) { const g = new T.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4); g.scale(b, h, t); return this.teil(g, farbe, x, y + h / 2, z, ry, 0, 0, kontur); }
  static glieder(g, liste) {   // Glied-Nummer und Drehpunkt als Attribute (nur bei Figuren)
    const n = liste.length / 4, id = new Float32Array(n), pv = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { id[i] = liste[i * 4]; pv[i * 3] = liste[i * 4 + 1]; pv[i * 3 + 1] = liste[i * 4 + 2]; pv[i * 3 + 2] = liste[i * 4 + 3]; }
    g.setAttribute("aGlied", new T.BufferAttribute(id, 1)); g.setAttribute("aPivot", new T.BufferAttribute(pv, 3));
  }
  geometrie() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(this.n, 3)); g.setAttribute("color", new T.Float32BufferAttribute(this.c, 3));
    if (this.mitGlied) Bau.glieder(g, this.gl);
    g.computeBoundingSphere(); return g;
  }
  konturGeometrie() {
    if (!this.op.length) return null;
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(this.op, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(this.on, 3));
    if (this.mitGlied) Bau.glieder(g, this.ogl);
    g.computeBoundingSphere(); return g;
  }
  mesh(dicke = .05, matExtra = {}) {
    const grp = new T.Group(), m = new T.Mesh(this.geometrie(), toon("#ffffff", {vertexColors: true, ...matExtra}));
    grp.add(m); const kg = this.konturGeometrie(); if (kg) grp.add(new T.Mesh(kg, konturMat(dicke)));
    grp.userData.haupt = m; return grp;
  }
  // Figur mit beweglichen Gliedern: userData.glied (Vector4) = x Schwung (Gehen), y/z Arm links/rechts heben, w Beine spreizen
  figur(dicke = .035) {
    const {m, k, u} = figurMaterialien(dicke), grp = new T.Group(), haupt = new T.Mesh(this.geometrie(), m); grp.add(haupt);
    const kg = this.konturGeometrie(); let km = null; if (kg) { km = new T.Mesh(kg, k); grp.add(km); }
    grp.userData = {haupt, kontur: km, glied: u.value, figur: true}; return grp;
  }
  // Kämpfer: Rumpf, beide Arme und beide Beine einzeln drehbar (Euler-Winkel je Glied), für Schläge, Tritte, Treffer und Würfe
  kampfFigur(dicke = .035, huefte = .7) {
    const {m, k, u} = kampfMaterialien(dicke, huefte), grp = new T.Group(), haupt = new T.Mesh(this.geometrie(), m); grp.add(haupt);
    const kg = this.konturGeometrie(); let km = null; if (kg) { km = new T.Mesh(kg, k); grp.add(km); }
    grp.userData = {haupt, kontur: km, pose: u, kampf: true}; return grp;
  }
}
// Glieder drehen sich im Vertex-Shader (eine Figur bleibt so bei zwei Draw-Calls, egal wie viele Glieder sie hat)
const GLIED_GLSL = `attribute float aGlied; attribute vec3 aPivot; uniform vec4 uGlied;
  mat3 gRotX(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
  mat3 gRotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
  mat3 gliedR() { int g = int(aGlied + .5);
    if (g == 1) return gRotZ(-uGlied.y) * gRotX(-uGlied.x);
    if (g == 2) return gRotZ(uGlied.z) * gRotX(uGlied.x);
    if (g == 3) return gRotZ(-uGlied.w) * gRotX(uGlied.x);
    if (g == 4) return gRotZ(uGlied.w) * gRotX(-uGlied.x);
    return mat3(1.); }`;
function figurMaterialien(dicke) {
  konturMat(dicke);   // gemeinsame Kontur-Uniforms anlegen
  const u = {value: new T.Vector4()};
  const m = new T.MeshToonMaterial({color: "#ffffff", vertexColors: true, gradientMap: stufen()});
  m.onBeforeCompile = sh => {
    sh.uniforms.uGlied = u;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + GLIED_GLSL)
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nmat3 gR = gliedR(); objectNormal = gR * objectNormal;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed = gR * (transformed - aPivot) + aPivot;");
  };
  m.customProgramCacheKey = () => "figur";
  const k = new T.ShaderMaterial({
    uniforms: {...KONTUR.uniforms, dicke: {value: dicke}, uGlied: u},
    vertexShader: `uniform float dicke; uniform float breite; varying float vDist; ${GLIED_GLSL}
      void main() {
        mat3 gR = gliedR(); vec3 pos = gR * (position - aPivot) + aPivot; vec3 nor = gR * normal;
        vec4 wp = modelMatrix * vec4(pos, 1.0); vec3 wn = normalize(mat3(modelMatrix) * nor);
        float d = length((viewMatrix * wp).xyz); wp.xyz += wn * (dicke + d * .0021) * breite;
        vec4 vp = viewMatrix * wp; vDist = -vp.z; gl_Position = projectionMatrix * vp;
      }`,
    fragmentShader: MAT["kontur" + dicke].fragmentShader, side: T.BackSide
  });
  return {m, k, u};
}
const KAMPF_GLSL = `attribute float aGlied; attribute vec3 aPivot; uniform vec3 uRumpf, uArmL, uArmR, uBeinL, uBeinR; uniform float uHuefte;
  mat3 kRx(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
  mat3 kRy(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
  mat3 kRz(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
  mat3 kEuler(vec3 e) { return kRy(e.y) * kRz(e.z) * kRx(e.x); }
  void kampfGlied(inout vec3 p, inout vec3 n) {
    int g = int(aGlied + .5);
    if (g == 3 || g == 4) { mat3 R = kEuler(g == 3 ? uBeinL : uBeinR); p = R * (p - aPivot) + aPivot; n = R * n; return; }
    if (g == 1 || g == 2) { mat3 R = kEuler(g == 1 ? uArmL : uArmR); p = R * (p - aPivot) + aPivot; n = R * n; }
    vec3 h = vec3(0., uHuefte, 0.); mat3 Rt = kRy(uRumpf.y) * kRx(uRumpf.x) * kRz(uRumpf.z); p = Rt * (p - h) + h; n = Rt * n;
  }`;
function kampfMaterialien(dicke, huefte) {
  konturMat(dicke);
  const u = {rumpf: {value: new T.Vector3()}, armL: {value: new T.Vector3()}, armR: {value: new T.Vector3()}, beinL: {value: new T.Vector3()}, beinR: {value: new T.Vector3()}, huefte: {value: huefte}};
  const uni = {uRumpf: u.rumpf, uArmL: u.armL, uArmR: u.armR, uBeinL: u.beinL, uBeinR: u.beinR, uHuefte: u.huefte};
  const m = new T.MeshToonMaterial({color: "#ffffff", vertexColors: true, gradientMap: stufen()});
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + KAMPF_GLSL)
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nvec3 kP = position; kampfGlied(kP, objectNormal);")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed = kP;");
  };
  m.customProgramCacheKey = () => "kampffigur";
  const k = new T.ShaderMaterial({
    uniforms: {...KONTUR.uniforms, dicke: {value: dicke}, ...uni},
    vertexShader: `uniform float dicke; uniform float breite; varying float vDist; ${KAMPF_GLSL}
      void main() {
        vec3 pos = position, nor = normal; kampfGlied(pos, nor);
        vec4 wp = modelMatrix * vec4(pos, 1.0); vec3 wn = normalize(mat3(modelMatrix) * nor);
        float d = length((viewMatrix * wp).xyz); wp.xyz += wn * (dicke + d * .0021) * breite;
        vec4 vp = viewMatrix * wp; vDist = -vp.z; gl_Position = projectionMatrix * vp;
      }`,
    fragmentShader: MAT["kontur" + dicke].fragmentShader, side: T.BackSide
  });
  return {m, k, u};
}
// Dynamisch erzeugte Objekte sauber freigeben (sonst wächst der Grafikspeicher bei jedem Passanten)
function entsorgen(o) {
  o.parent?.remove(o);
  o.traverse(x => {
    if (x.geometry && !x.geometry.userData?.geteilt) x.geometry.dispose();
    const ms = x.material ? (Array.isArray(x.material) ? x.material : [x.material]) : [];
    for (const m of ms) if (!Object.values(MAT).includes(m) && !m.userData?.geteilt) m.dispose();
  });
}
// Einheits-Satteldach: Grundfläche b×t, First entlang x in Höhe h (Ursprung = Mitte der Grundfläche)
function satteldach(b = 1, t = 1, h = 1) {
  const x = b / 2, z = t / 2, g = new T.BufferGeometry();
  const v = [-x, 0, -z, x, 0, -z, x, h, 0, -x, 0, -z, x, h, 0, -x, h, 0,   x, 0, z, -x, 0, z, -x, h, 0, x, 0, z, -x, h, 0, x, h, 0,
    -x, 0, z, -x, 0, -z, -x, h, 0,   x, 0, -z, x, 0, z, x, h, 0,   -x, 0, -z, -x, 0, z, x, 0, z, -x, 0, -z, x, 0, z, x, 0, -z];
  for (let i = 0; i < v.length; i += 9) for (let k = 0; k < 3; k++) { const t = v[i + 3 + k]; v[i + 3 + k] = v[i + 6 + k]; v[i + 6 + k] = t; }   // nach außen zeigende Flächen
  g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
}
// Canvas-Textur
function canvasTex(b, h, malen, wdh = [1, 1], nah = false) {
  const c = document.createElement("canvas"); c.width = b; c.height = h; malen(c.getContext("2d"), b, h);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...wdh); t.colorSpace = T.SRGBColorSpace;
  if (nah) { t.magFilter = T.NearestFilter; t.minFilter = T.NearestMipmapLinearFilter; }
  t.anisotropy = 4; return t;
}
// ---------- Himmel im Comic-Look: Verlauf, große Sonne, flache Wolken ----------
const SONNE_DIR = [-.55, .4, .73];
function himmelBauen(szene) {
  const geo = new T.SphereGeometry(1, 48, 24);
  const m = new T.ShaderMaterial({
    uniforms: {oben: {value: new T.Color("#1f6fd0")}, mitte: {value: new T.Color("#6fb9f0")}, horizont: {value: new T.Color("#ffd2a0")}, dunst: {value: new T.Color("#ffeedd")},
      sonne: {value: new T.Vector3(...SONNE_DIR).normalize()}, zeit: {value: 0}},
    vertexShader: `varying vec3 vR; void main() { vR = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 oben, mitte, horizont, dunst, sonne; uniform float zeit; varying vec3 vR;
      float hs(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float rausch(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float h = vR.y, s = dot(vR, sonne);
        // Verlauf in breiten Stufen (Comic), zum Horizont hin warm
        float t = smoothstep(-.02, .75, h);
        vec3 c = mix(horizont, mitte, smoothstep(0., .22, t));
        c = mix(c, oben, smoothstep(.3, 1., t));
        c = mix(c, dunst, (1. - smoothstep(0., .08, h)) * .6);
        // Schleierwolken: weiche Streifen in zwei Stufen
        vec2 p = vR.xz / (h + .25) * 2.2 + vec2(zeit * .01, zeit * .004);
        float n = rausch(p) * .6 + rausch(p * 2.3 + 4.) * .3 + rausch(p * 5.1) * .1;
        n *= smoothstep(.05, .35, h);
        if (n > .62) c = mix(c, vec3(1.), .55); else if (n > .55) c = mix(c, vec3(1.), .25);
        // Sonne: Scheibe, Kranz in Stufen, weiches Leuchten und Strahlen
        float glut = pow(max(s, 0.), 18.) * .55 + pow(max(s, 0.), 4.) * .18;
        float wink = atan(vR.z - sonne.z * s, vR.x - sonne.x * s);
        float strahl = pow(max(s, 0.), 40.) * (.5 + .5 * sin(wink * 14. + zeit * .2)) * .35;
        c += vec3(1., .82, .55) * (glut + strahl);
        if (s > .9988) c = vec3(1., .99, .9); else if (s > .9965) c = mix(c, vec3(1., .93, .7), .85); else if (s > .992) c = mix(c, vec3(1., .86, .58), .45);
        gl_FragColor = vec4(c, 1.);
      }`,
    side: T.BackSide, depthWrite: false, fog: false
  });
  const himmel = new T.Mesh(geo, m); himmel.renderOrder = -10; himmel.frustumCulled = false; szene.add(himmel);
  // Wolken: weiche Haufen mit Schattenseite und Kontur, in zwei Ringen
  const b = new Bau();
  for (let i = 0; i < 26; i++) {
    const w = i / 26 * Math.PI * 2 + zufall() * .25, r = .72 + zufall() * .2, x = Math.cos(w) * r, z = Math.sin(w) * r, y = .1 + zufall() * .18, s = .03 + zufall() * .045;
    const n = 4 + Math.floor(zufall() * 4);
    for (let k = 0; k < n; k++) {
      const kx = x + (k - n / 2) * s * .7, ky = y + Math.sin(k / n * Math.PI) * s * .45, kz = z + (zufall() - .5) * s * .7, ks = s * (.55 + zufall() * .5);
      b.kugel(ks, "#ffffff", kx, ky, kz, 1.25, .62, 1.05);
      b.kugel(ks * .92, "#dfe6f2", kx, ky - ks * .22, kz, 1.25, .4, 1.05, false);   // graue Unterseite
    }
  }
  const wolken = b.mesh(.0015); wolken.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.fog = false; o.material.depthWrite = false; } o.renderOrder = -9; o.frustumCulled = false; });
  szene.add(wolken);
  return {himmel, wolken};
}
// Wasser: Toon-Blau mit wandernden Wellenstreifen
function wasserMat() {
  return MAT.wasser ??= new T.ShaderMaterial({
    uniforms: {zeit: {value: 0}, fogColor: {value: new T.Color()}, fogNear: {value: 1}, fogFar: {value: 2}},
    vertexShader: `varying vec3 vW; varying float vDist; void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vec4 vp = viewMatrix * wp; vDist = -vp.z; gl_Position = projectionMatrix * vp; }`,
    fragmentShader: `uniform float zeit; uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying vec3 vW; varying float vDist;
      void main() {
        vec3 c = vec3(.16, .52, .78);
        float w = sin(vW.x * .35 + vW.z * .22 + zeit * 1.6) + sin(vW.x * .17 - vW.z * .41 - zeit * 1.1);
        if (w > 1.55) c = vec3(.86, .95, 1.); else if (w > 1.1) c = vec3(.35, .7, .92);
        gl_FragColor = vec4(mix(c, fogColor, smoothstep(fogNear, fogFar, vDist)), 1.);
      }`,
    fog: false
  });
}

// ---------- Welt bauen ----------
const CH = 185;   // Kantenlänge der Sicht-Kacheln (für Frustum-Culling)
const kachelKey = (x, z) => Math.floor((x - G.x0) / CH) * 100 + Math.floor((z - G.z0) / CH);
const kachelMitte = key => [G.x0 + (Math.floor(key / 100) + .5) * CH, G.z0 + (key % 100 + .5) * CH];
const ZONE_URBAN = new Set([0, 2, 3, 4, 5, 6, 7, 8]);
const FARBEN = {
  wand: [["#f4e7c8", "#f2d3a2", "#e8b9a6", "#cfe0c1", "#f6efe0", "#e9d6a7", "#d8c4e0", "#bcd8e6", "#f7c9a0"],   // fachwerk
    ["#f4f1e8", "#efe4cf", "#e7dcc8", "#dfe8ee", "#f3e2d2", "#e9efe1", "#f6e9c9"],                             // haus
    ["#e9dfcf", "#d9cdb8", "#cfd8dc", "#f0e6d6", "#e2c9b0", "#d4dbc6", "#ead2c2"],                             // stadt
    ["#e8ecef", "#d7dde2", "#c9d2d9", "#f1ede4"],                                                               // hoch
    ["#b9b4ab", "#a9a49b", "#c7c1b6", "#9c978f"],                                                               // campus
    ["#f2f2ee", "#e6ebee", "#eef0e8"],                                                                          // klinik
    ["#d8c39a", "#cdb587", "#e0cfa8"],                                                                          // uni
    ["#ff7a59", "#ffc145", "#4fb0c6", "#8bc34a", "#e85d9a", "#9575cd", "#26a69a", "#ff9800"],                 // bunt
    ["#9aa5ad", "#7f8c93", "#b4b9bc", "#6f7d86", "#a68f6e"]],                                                   // halle
  dach: [["#a8442f", "#8e3a2a", "#b5543a", "#9b4a30"], ["#b0493a", "#7d3a2f", "#5d5f66", "#9b5a3a", "#a35238"], ["#8e3d30", "#5f6168", "#7a3a2e"], [], [], [], ["#5d636e", "#6c6f78"], [], []],
  dachForm: [.78, .52, .45, 0, 0, 0, .38, 0, 0]   // Dachhöhe relativ zur Tiefe (0 = Flachdach)
};

// ---------- Straßen als Maske direkt auf dem Gelände ----------
// Alle Straßen werden in ein Bild gemalt (eine Fläche pro Belag, runde Enden und Ecken), das der Gelände-Shader liest.
// So gibt es keine übereinanderliegenden Straßenbänder mehr: Kreuzungen, Kurven und Einmündungen verschmelzen sauber.
let MASKE = null;
function strassenMaske() {
  const PX = .7, B = Math.ceil((G.x1 - G.x0) / PX), H = Math.ceil((G.z1 - G.z0) / PX);
  const neu = () => { const c = document.createElement("canvas"); c.width = B; c.height = H; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, B, H);
    g.setTransform(1 / PX, 0, 0, 1 / PX, -G.x0 / PX, -G.z0 / PX); g.lineCap = "round"; g.lineJoin = "round"; return [c, g]; };
  const [c1, g1] = neu(), [c2, g2] = neu();
  const linie = (g, p, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); g.stroke(); };
  const alt = s => s.w < 6 || s.k === 4, fahr = W.strassen.filter(s => !alt(s)), weg = W.strassen.filter(alt);
  g1.globalCompositeOperation = "lighter";
  g1.strokeStyle = "#0000ff"; for (const s of fahr) if (s.k <= 3) linie(g1, s.p, s.w + 3.4);   // B: Gehweg
  g1.strokeStyle = "#00ff00"; for (const s of weg) linie(g1, s.p, s.w);                          // G: Pflaster
  g1.strokeStyle = "#ff0000"; for (const s of fahr) linie(g1, s.p, s.w);                         // R: Asphalt
  // Mittellinien nur auf langen Hauptstraßen, an Kreuzungen ausgespart
  g2.strokeStyle = "#ffffff"; g2.setLineDash([3, 4.5]);
  for (const s of fahr) if (s.k <= 2 && s.w > 9 && laenge(s.p) > 30) linie(g2, s.p, .32);
  g2.setLineDash([]); g2.fillStyle = "#000";
  for (const s of W.strassen) for (const e of [s.p[0], s.p[s.p.length - 1]]) { g2.beginPath(); g2.arc(e[0], e[1], s.w / 2 + 4, 0, Math.PI * 2); g2.fill(); }
  const d1 = g1.getImageData(0, 0, B, H).data, d2 = g2.getImageData(0, 0, B, H).data, out = new Uint8Array(B * H * 4);
  for (let i = 0; i < B * H; i++) { const o = i * 4; out[o] = d1[o]; out[o + 1] = d1[o + 1]; out[o + 2] = d1[o + 2]; out[o + 3] = d2[o]; }
  c1.width = c2.width = 1;   // Speicher freigeben
  const t = new T.DataTexture(out, B, H, T.RGBAFormat); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 8; t.needsUpdate = true;
  return {tex: t, x0: G.x0, z0: G.z0, sx: B * PX, sz: H * PX, daten: out, B, H, PX, belegt(x, z) { const i = Math.floor((x - G.x0) / PX), k = Math.floor((z - G.z0) / PX); if (i < 0 || k < 0 || i >= B || k >= H) return true; const o = (k * B + i) * 4; return out[o] > 40 || out[o + 1] > 40 || out[o + 2] > 40; }};
}
function strassenAufGelaende(mat, welt) {
  const m = strassenMaske();
  const kachelTex = (gr, mal) => { const t = canvasTex(gr, gr, mal); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
  const asph = kachelTex(128, (g, b, h) => { g.fillStyle = "#4a4d55"; g.fillRect(0, 0, b, h); for (let i = 0; i < 900; i++) { g.fillStyle = Math.random() < .5 ? "#43464d" : "#53565e"; g.fillRect(Math.random() * b, Math.random() * h, 2, 2); } });
  const pfl = kachelTex(64, (g, b, h) => { g.fillStyle = "#7d7368"; g.fillRect(0, 0, b, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) { const v = 150 + Math.random() * 40 | 0; g.fillStyle = `rgb(${v},${v - 12},${v - 24})`; g.fillRect(x * 8 - (y % 2) * 4 + 1, y * 8 + 1, 6, 6); } });
  const geh = kachelTex(64, (g, b, h) => { g.fillStyle = "#a9a296"; g.fillRect(0, 0, b, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 186 + Math.random() * 14 | 0; g.fillStyle = `rgb(${v},${v - 5},${v - 14})`; g.fillRect(x * 16 + 1, y * 16 + 1, 14, 14); } });
  // Gras: feine Halme (Kachel) + große, weiche Flecken gegen sichtbare Wiederholung
  const gras = kachelTex(128, (g, b, h) => { g.fillStyle = "#808080"; g.fillRect(0, 0, b, h);
    for (let i = 0; i < 1400; i++) { const x = Math.random() * b, y = Math.random() * h, l = 3 + Math.random() * 6, v = 95 + Math.random() * 90 | 0; g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - .5) * 3, y - l); g.stroke(); } });
  const makro = kachelTex(64, (g, b, h) => { g.fillStyle = "#808080"; g.fillRect(0, 0, b, h); for (let i = 0; i < 26; i++) { const x = Math.random() * b, y = Math.random() * h, r = 6 + Math.random() * 16, v = Math.random() < .5 ? 40 : 215;
    for (const [ox, oy] of [[0, 0], [b, 0], [-b, 0], [0, h], [0, -h]]) { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); gr.addColorStop(0, `rgba(${v},${v},${v},.55)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r); } } });
  welt.strassenMaske = m; MASKE = m;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, {tMaske: {value: m.tex}, tAsph: {value: asph}, tPfl: {value: pfl}, tGeh: {value: geh}, tGras: {value: gras}, tMakro: {value: makro}, uMaske: {value: new T.Vector4(m.x0, m.z0, m.sx, m.sz)}});
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vWeltXZ;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWeltXZ = (modelMatrix * vec4(position, 1.)).xz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vWeltXZ; uniform sampler2D tMaske, tAsph, tPfl, tGeh, tGras, tMakro; uniform vec4 uMaske;\nfloat kante(float v) { float e = clamp(fwidth(v) * .9, .04, .5); return smoothstep(.5 - e, .5 + e, v); }")
      .replace("#include <color_fragment>", `#include <color_fragment>
        // Wiese: Halme + große Flecken (heller/trockener und dunkler/satter), in der Ferne ruhiger
        float gr = texture2D(tGras, vWeltXZ / 3.2).r, gr2 = texture2D(tGras, vWeltXZ / 1.1 + .37).r, mak = texture2D(tMakro, vWeltXZ / 70.).r, mak2 = texture2D(tMakro, vWeltXZ / 23. + .5).r;
        float fernG = smoothstep(.04, .2, fwidth(vWeltXZ.x) / 3.2);
        float halm = mix((gr - .5) * .95 + (gr2 - .5) * .5, (gr - .5) * .2, fernG);
        vec3 g0 = diffuseColor.rgb;
        float gruen = step(diffuseColor.r * 1.15, diffuseColor.g);   // nur grüne Flächen bekommen Halme
        g0 *= 1. + halm * gruen;
        g0 = mix(g0, g0 * vec3(1.18, 1.1, .78), smoothstep(.55, .8, mak) * .85 * gruen);   // trockene, gelbliche Flecken
        g0 = mix(g0, g0 * vec3(.78, .9, .8), smoothstep(.45, .2, mak2) * .6 * gruen);   // satte, dunkle Flecken
        diffuseColor.rgb = g0;
        vec4 mk = texture2D(tMaske, (vWeltXZ - uMaske.xy) / uMaske.zw);
        float fa = kante(mk.r), fp = kante(mk.g), fg = kante(mk.b), fm = kante(mk.a) * fa;
        vec3 cA = texture2D(tAsph, vWeltXZ / 7.).rgb, cP = texture2D(tPfl, vWeltXZ / 2.6).rgb, cG = texture2D(tGeh, vWeltXZ / 3.).rgb;
        float bord = fg * (1. - fa) * smoothstep(.2, .55, mk.r);   // Bordstein am Fahrbahnrand
        vec3 f = mix(diffuseColor.rgb, cG, fg);
        f = mix(f, vec3(.84, .82, .78), bord * .8);
        f = mix(f, cP, fp); f = mix(f, cA, fa); f = mix(f, vec3(.95, .94, .9), fm);
        diffuseColor.rgb = f;`);
  };
}

function weltBauen(szene) {
  const welt = {kacheln: new Map(), boote: [], zuege: [], animiert: []};
  const kachel = key => { let g = welt.kacheln.get(key); if (!g) { g = new T.Group(); welt.kacheln.set(key, g); szene.add(g); } return g; };
  // Baum- und Hausdichte grob (für Geländefarben)
  const DZ = 16, dnx = Math.ceil((G.x1 - G.x0) / DZ) + 1, dnz = Math.ceil((G.z1 - G.z0) / DZ) + 1, wald = new Float32Array(dnx * dnz), stadt = new Float32Array(dnx * dnz);
  const di = (x, z) => kl(Math.floor((z - G.z0) / DZ), 0, dnz - 1) * dnx + kl(Math.floor((x - G.x0) / DZ), 0, dnx - 1);
  for (let i = 0; i < W.baeume.length; i += 4) if (W.baeume[i + 3] < 2) wald[di(W.baeume[i], W.baeume[i + 1])] += 1;
  for (let i = 0; i < W.haeuser.length; i += 9) stadt[di(W.haeuser[i], W.haeuser[i + 1])] += 1;
  const dichte = (arr, x, z) => { let s = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) s += arr[di(x + a * DZ, z + b * DZ)]; return s / 9; };

  // ----- Gelände: Kacheln mit Vertex-Farben -----
  {
    const n = G.nx, schritt = Math.round(CH / G.d), c = new T.Color(), gras = new T.Color("#7cc65a"), gras2 = new T.Color("#93cf5c"), waldF = new T.Color("#3e8f45"), fels = new T.Color("#b48d5e"),
      weg = new T.Color("#d8cfbf"), ufer = new T.Color("#c9b98f"), grund = new T.Color("#5d9bb3");
    const nor = new Float32Array(n * G.nz * 3);
    for (let k = 0; k < G.nz; k++) for (let i = 0; i < n; i++) {
      const hl = HG[k * n + Math.max(0, i - 1)], hr = HG[k * n + Math.min(n - 1, i + 1)], hu = HG[Math.max(0, k - 1) * n + i], hd = HG[Math.min(G.nz - 1, k + 1) * n + i];
      const nx = hl - hr, nz = hu - hd, ny = 2 * G.d, l = Math.hypot(nx, ny, nz), o = (k * n + i) * 3; nor[o] = nx / l; nor[o + 1] = ny / l; nor[o + 2] = nz / l;
    }
    const mat = new T.MeshToonMaterial({color: "#ffffff", vertexColors: true, gradientMap: stufen()}); strassenAufGelaende(mat, welt);   // eigenes Material (nicht aus dem Cache)
    for (let k0 = 0; k0 < G.nz - 1; k0 += schritt) for (let i0 = 0; i0 < n - 1; i0 += schritt) {
      const i1 = Math.min(n - 1, i0 + schritt), k1 = Math.min(G.nz - 1, k0 + schritt), bw = i1 - i0 + 1, bh = k1 - k0 + 1;
      const pos = new Float32Array(bw * bh * 3), nn = new Float32Array(bw * bh * 3), col = new Float32Array(bw * bh * 3), idx = [];
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
        const j = (k - k0) * bw + (i - i0), x = G.x0 + i * G.d, z = G.z0 + k * G.d, h = HG[k * n + i];
        pos[j * 3] = x; pos[j * 3 + 1] = h; pos[j * 3 + 2] = z;
        const o = (k * n + i) * 3; nn[j * 3] = nor[o]; nn[j * 3 + 1] = nor[o + 1]; nn[j * 3 + 2] = nor[o + 2];
        // Farbe: Wiese, Wald, steile Hänge, Gehwege in der Stadt, Ufer
        const steil = 1 - nor[o + 1], fl = naechstes(SEG.gf, SEG.fluss, x, z), st = naechsteStrasse(x, z);
        c.copy(((i * 7 + k * 13) % 5) < 2 ? gras2 : gras).lerp(waldF, kl(dichte(wald, x, z) / 2.2, 0, .85));
        if (steil > .1) c.lerp(fels, kl((steil - .1) * 4, 0, .8));
        if (fl.s && fl.d < fl.s.w / 2 + 3) c.lerp(fl.d < fl.s.w / 2 - .5 ? grund : ufer, .9);
        col[j * 3] = c.r; col[j * 3 + 1] = c.g; col[j * 3 + 2] = c.b;
      }
      for (let k = 0; k < bh - 1; k++) for (let i = 0; i < bw - 1; i++) { const a = k * bw + i; idx.push(a, a + bw, a + 1, a + 1, a + bw, a + bw + 1); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("normal", new T.BufferAttribute(nn, 3)); g.setAttribute("color", new T.BufferAttribute(col, 3)); g.setIndex(idx);
      g.computeBoundingSphere();
      const m = new T.Mesh(g, mat); kachel(kachelKey(G.x0 + (i0 + i1) / 2 * G.d, G.z0 + (k0 + k1) / 2 * G.d)).add(m);
    }
  }

  // (Straßen werden direkt auf das Gelände gemalt: siehe strassenMaske)

  // ----- Flüsse -----
  {
    const B = new Map();
    for (const f of W.fluesse) {
      const pts = f.p; if (pts.length < 2) continue;
      const key = kachelKey(...pts[pts.length >> 1]); let b = B.get(key); if (!b) B.set(key, b = {p: [], i: []});
      const basis = b.p.length / 3;
      for (let i = 0; i < pts.length; i++) {
        const [x, z] = pts[i], [px, pz] = pts[Math.max(0, i - 1)], [qx, qz] = pts[Math.min(pts.length - 1, i + 1)];
        let dx = qx - px, dz = qz - pz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const r = f.w / 2 + .8, y = f.y[i];
        const ex = i === 0 ? -dx * 3 : i === pts.length - 1 ? dx * 3 : 0, ez = i === 0 ? -dz * 3 : i === pts.length - 1 ? dz * 3 : 0;
        b.p.push(x - dz * r + ex, y, z + dx * r + ez, x + dz * r + ex, y, z - dx * r + ez);
        if (i) { const a = basis + (i - 1) * 2; b.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
    }
    for (const [key, b] of B) {
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(b.p, 3)); g.setIndex(b.i); g.computeBoundingSphere();
      const m = new T.Mesh(g, wasserMat()); m.material.side = T.DoubleSide; kachel(key).add(m);
    }
    // Anlagensee als Teich
    const [ax, az] = W.orte["Anlagensee"]; welt.teich = {x: ax, z: az, r: 17, y: gelaende(ax, az) + .05};
    const t = new T.Mesh(new T.CircleGeometry(17, 28).rotateX(-Math.PI / 2), wasserMat()); t.position.set(ax, welt.teich.y + .02, az); kachel(kachelKey(ax, az)).add(t);
  }

  // ----- Brücken: Steinwände mit Bögen und Geländer (die Fahrbahn liegt auf dem Damm) -----
  for (const br of W.bruecken) {
    const [ax, az] = br.a, [bx, bz] = br.b, L = Math.hypot(bx - ax, bz - az); if (L < 3) continue;
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, ry = Math.atan2(-(bz - az), bx - ax), deck = gelaende(mx, mz), b = new Bau(), unten = br.yw - 1.2, h = deck - unten;
    for (const s of [-1, 1]) {
      const off = s * (br.w / 2 + .35);
      b.box(L + 2, h + 1.1, .7, "#cfc3a6", 0, unten + (h + 1.1) / 2 - deck, off);
      b.box(L + 2.2, .25, .95, "#e5dcc4", 0, 1.15, off);
      const boegen = Math.max(1, Math.round(L / 9));
      for (let i = 0; i < boegen; i++) b.box(L / boegen * .62, Math.min(h * .65, 3.2), .2, "#3d4a55", -L / 2 + (i + .5) * L / boegen, unten + Math.min(h * .65, 3.2) / 2 - deck + .3, off + s * .38, 0, false);
    }
    const m = b.mesh(.05); m.position.set(mx, deck, mz); m.rotation.y = ry; kachel(kachelKey(mx, mz)).add(m);
    for (const s of [-1, 1]) { const cx = mx + Math.sin(ry) * s * (br.w / 2 + .35), cz = mz + Math.cos(ry) * s * (br.w / 2 + .35); kollBox(cx, cz, L / 2 + 1, .4, ry, deck - 8, deck + 1.3);
      const dx = Math.cos(ry), dz = -Math.sin(ry), h = L / 2 + 1.1; grindLinie([[cx - dx * h, cz - dz * h, deck + 1.3], [cx + dx * h, cz + dz * h, deck + 1.3]], "gelaender"); }
  }

  // ----- Ufermauer am Neckar (Innenstadt): niedrige Steinmauer, grindbar -----
  {
    const segs = [], mauerTeile = [], mauer = new Bau();
    for (const f of W.fluesse) {
      if (f.n !== "Neckar") continue;
      const pts = abtasten(f.p, 3);
      for (const sd of [-1, 1]) {
        let lauf = [];
        const fertig = () => { if (lauf.length >= 4) segs.push(lauf); lauf = []; };
        pts.forEach(([x, z], i) => {
          const [px, pz] = pts[Math.max(0, i - 1)], [qx, qz] = pts[Math.min(pts.length - 1, i + 1)]; let dx = qx - px, dz = qz - pz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
          const nx = -dz * sd, nz = dx * sd, mx = x + nx * (f.w / 2 - .1), mz = z + nz * (f.w / 2 - .1);
          const imZentrum = mx > -230 && mx < 170 && mz > -90 && mz < 150, n = naechsteStrasse(mx, mz);
          const ok = imZentrum && !W.bruecken.some(b => { const ax = b.a[0], az = b.a[1], bx = b.b[0], bz = b.b[1], ll = (bx - ax) ** 2 + (bz - az) ** 2 || 1, u = kl(((mx - ax) * (bx - ax) + (mz - az) * (bz - az)) / ll, 0, 1); return Math.hypot(mx - ax - (bx - ax) * u, mz - az - (bz - az) * u) < b.w / 2 + 3; }) && !(n.s && n.rand < .2);
          if (!ok) { fertig(); return; }
          const wy = wasserBei(x, z), oben = Math.max(gelaende(mx + nx * 1.6, mz + nz * 1.6), (wy ?? gelaende(mx, mz)) + 1.1) + .75;
          lauf.push([mx, mz, oben, nx, nz]);
        });
        fertig();
      }
    }
    for (const lauf of segs) {
      grindLinie(lauf.map(([x, z, y]) => [x, z, y + .05]), "mauer");
      for (let i = 0; i < lauf.length - 1; i++) {
        const [ax, az, ay] = lauf[i], [bx, bz, by] = lauf[i + 1], L = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2, y = (ay + by) / 2, ry = Math.atan2(-(bz - az), bx - ax);
        const unten = Math.min(gelaende(mx, mz), (wasserBei(mx, mz) ?? 99) - 1.5) - .5, h = y - unten;
        mauer.box(L + .25, h, .7, "#b8ab8f", mx, unten + h / 2, mz, ry); mauerTeile.push(1);
        kollBox(mx, mz, L / 2 + .1, .35, ry, unten - 2, y);
      }
    }
    if (mauerTeile.length) szene.add(mauer.mesh(.05));
  }

  // ----- Bahn: Schotterbett + Schienen, dazu ein Zug -----
  {
    const B = new Map(), hol = key => { let b = B.get(key); if (!b) B.set(key, b = {s: {p: [], i: []}, r: {p: [], i: []}}); return b; };
    const band = (ziel, pts, off, breite, hy, ys) => {
      const basis = ziel.p.length / 3;
      for (let i = 0; i < pts.length; i++) {
        const [x, z] = pts[i], [px, pz] = pts[Math.max(0, i - 1)], [qx, qz] = pts[Math.min(pts.length - 1, i + 1)];
        let dx = qx - px, dz = qz - pz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const cx = x - dz * off, cz = z + dx * off, y = (ys ? ys[i] : gelaende(cx, cz)) + hy;
        ziel.p.push(cx - dz * breite / 2, y, cz + dx * breite / 2, cx + dz * breite / 2, y, cz - dx * breite / 2);
        if (i) { const a = basis + (i - 1) * 2; ziel.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
    };
    const pfeiler = [], masten = [];
    for (const bn of W.bahnen) {
      const pts = abtasten(bn.p, 4); if (pts.length < 2) continue;
      const ys = bahnProfil(pts, 4), b = hol(kachelKey(...pts[pts.length >> 1]));
      band(b.s, pts, 0, 4.2, .12, ys); band(b.r, pts, .72, .16, .3, ys); band(b.r, pts, -.72, .16, .3, ys);
      band(b.r, pts, 0, .14, 6.3, ys); grindLinie(pts.map(([x, z], i) => [x, z, ys[i] + .42]), "schiene"); grindLinie(pts.map(([x, z], i) => [x, z, ys[i] + 6.35]), "leitung");
      for (let i = 0; i < pts.length; i += 9) masten.push([...pts[i], ys[i], pts[Math.min(pts.length - 1, i + 1)]]);
      pts.forEach(([x, z], i) => { const g = gelaende(x, z); if (ys[i] - g > 1.4 && i % 3 === 0) pfeiler.push([x, z, g - 1, ys[i]]); });
      // Seitenwände des Damms/der Brücke, damit die Strecke nicht in der Luft hängt
      for (const sd of [-1, 1]) {
        const basis = b.s.p.length / 3;
        pts.forEach(([x, z], i) => {
          const [px, pz] = pts[Math.max(0, i - 1)], [qx, qz] = pts[Math.min(pts.length - 1, i + 1)]; let dx = qx - px, dz = qz - pz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
          const cx = x - dz * 2.1 * sd, cz = z + dx * 2.1 * sd; b.s.p.push(cx, ys[i] + .12, cz, cx, Math.min(ys[i], gelaende(cx, cz)) - .3, cz);
          if (i) { const a = basis + (i - 1) * 2; b.s.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
        });
      }
    }
    if (masten.length) {   // Oberleitungsmasten mit Ausleger
      const mm = new T.InstancedMesh(new T.BoxGeometry(.3, 1, .3), toon("#6f7a80"), masten.length * 2), o = new T.Object3D();
      masten.forEach(([x, z, y, [qx, qz]], i) => {
        let dx = qx - x, dz = qz - z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const px = x - dz * 3, pz = z + dx * 3;
        o.rotation.set(0, 0, 0); o.position.set(px, y + 3.4, pz); o.scale.set(1, 7, 1); o.updateMatrix(); mm.setMatrixAt(i * 2, o.matrix);
        o.position.set(x - dz * 1.5, y + 6.7, z + dx * 1.5); o.rotation.set(0, Math.atan2(dx, dz), 0); o.scale.set(3.3, .25, .25); o.updateMatrix(); mm.setMatrixAt(i * 2 + 1, o.matrix);
      });
      szene.add(mm);
    }
    if (pfeiler.length) {
      const pm = new T.InstancedMesh(new T.BoxGeometry(2.2, 1, 2.2), toon("#8f8576"), pfeiler.length), o = new T.Object3D();
      pfeiler.forEach(([x, z, y0, y1], i) => { o.position.set(x, (y0 + y1) / 2, z); o.scale.set(1, y1 - y0, 1); o.updateMatrix(); pm.setMatrixAt(i, o.matrix); });
      szene.add(pm);
    }
    const ms = toon("#9a8d7d", {polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, side: T.DoubleSide}), mr = toon("#5c6168", {side: T.DoubleSide});
    for (const [key, b] of B) for (const [art, d] of Object.entries(b)) {
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(d.p, 3)); g.setIndex(d.i); g.computeVertexNormals(); g.computeBoundingSphere();
      kachel(key).add(new T.Mesh(g, art === "s" ? ms : mr));
    }
    // Zug: auf der längsten Strecke hin und her
    const lang = [...W.bahnen].sort((a, b) => laenge(b.p) - laenge(a.p))[0];
    if (lang) {
      const pfad = abtasten(lang.p, 2), wagen = [];
      for (let w = 0; w < 3; w++) {
        const zb = new Bau();
        zb.box(3, 3.4, 14, w !== 1 ? "#e2001a" : "#f2f2f2", 0, 2.2, 0).box(3.05, .9, 14.05, "#e2001a", 0, 1.1, 0).box(3.06, 1.1, 12, "#2b3b4f", 0, 2.7, 0, 0, false);
        if (w !== 1) zb.box(2.6, 1.2, .2, "#2b3b4f", 0, 2.9, w === 0 ? -7.05 : 7.05, 0, false).box(2.2, .3, .12, "#fff6c8", 0, 1.3, w === 0 ? -7.06 : 7.06, 0, false);   // Steuerwagen vorne und hinten
        const m = zb.mesh(.06); m.rotation.order = "YXZ"; szene.add(m); wagen.push(m);
      }
      welt.zug = {wagen, pfad, py: bahnProfil(pfad, 2), pos: 20, dir: 1, v: 17, teile: []};
    }
  }

  // ----- Häuser: Instanzen mit Fenstern aus dem Shader -----
  {
    const geo = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), kgeo = glatteNormalen(geo);
    const dachGeo = satteldach(1, 1, 1), kdach = glatteNormalen(dachGeo);
    const hausMat = toon("#ffffff");
    hausMat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>
        attribute float aTyp; attribute float aSaat; attribute float aBoden; varying vec3 vLok; varying vec3 vGr; varying vec3 vNo; varying float vTyp; varying float vSaat; varying float vBoden;`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
        vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vLok = position * sc; vGr = sc; vNo = normal; vTyp = aTyp; vSaat = aSaat; vBoden = aBoden;`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 vLok; varying vec3 vGr; varying vec3 vNo; varying float vTyp; varying float vSaat; varying float vBoden;
        float hsh(vec2 p) { float sa = floor(vSaat * 512. + .5); return fract(sin(dot(p, vec2(127.1, 311.7)) + sa * .0332) * 43758.5453); }`)
        .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 lichtAn = vec3(0.);
        if (vNo.y > .5) diffuseColor.rgb = vec3(.47, .49, .53);
        else if (vNo.y > -.5) {
          vec3 wand = diffuseColor.rgb, farbe = wand;
          bool seiteX = abs(vNo.x) > .5;
          vec3 grQ = floor(vGr * 64. + .5) / 64.; float bodenQ = floor(vBoden * 64. + .5) / 64.;   // gegen Rauschen aus der Interpolation (sonst springt die Fensteraufteilung pro Pixel)
          float u = seiteX ? vLok.z : vLok.x, br = seiteX ? grQ.z : grQ.x, y = vLok.y - bodenQ, oben = grQ.y - bodenQ;
          int t = int(vTyp + .5);
          float stock = 3.0, abst = 2.8, fb = 1.1, fh = 1.4, unten = .9;
          if (t == 0) { stock = 2.8; abst = 2.2; fb = .85; fh = 1.25; }
          else if (t == 2) { stock = 3.1; abst = 2.6; fb = 1.2; fh = 1.6; }
          else if (t == 3) { stock = 2.9; abst = 1.7; fb = 1.25; fh = 1.5; }
          else if (t == 6) { stock = 4.2; abst = 3.2; fb = 1.2; fh = 2.3; unten = 1.2; }
          else if (t == 7) { stock = 3.0; abst = 3.0; fb = 1.7; fh = 1.9; }
          // ganze Fenster: Spalten mittig auf der Fassade, Etagen nur so viele, wie vollständig hineinpassen
          float nW = floor((br - 1.3 - fb) / abst) + 1.;
          float s0 = -(nW - 1.) * abst * .5, ki = floor((u - s0) / abst + .5), fu = u - (s0 + ki * abst);
          float nE = floor((oben - unten - .75 - fh) / stock) + 1., kf = floor((y - unten) / stock), fy = y - unten - kf * stock;
          bool zelle = nW >= 1. && ki >= 0. && ki < nW && nE >= 1. && kf >= 0. && kf < nE;
          bool fenster = zelle && abs(fu) < fb * .5 && fy < fh;
          bool rahmen = zelle && !fenster && abs(fu) < fb * .5 + .13 && fy > -.13 && fy < fh + .13;
          bool bank = zelle && abs(fu) < fb * .5 + .26 && fy > -.3 && fy < -.13;
          bool kreuz = fenster && (abs(fu) < .05 || abs(fy - fh * .62) < .05);
          if (t == 3 || t == 4 || t == 5) {   // Bänder bei Hochhäusern/Campus/Klinik
            float by = mod(y, 3.6), ok = step(.9, y) * step(y, oben - .9) * step(abs(u), br * .5 - .5);
            fenster = ok > .5 && by > 1.1 && by < 2.6 && abs(fu) > .12; rahmen = ok > .5 && (abs(by - 1.05) < .06 || abs(by - 2.65) < .06); bank = false; kreuz = fenster && abs(fu) < .17;
          }
          if (t == 8) { fenster = y > oben - 2.2 && y < oben - 1.2 && abs(fu) < 1.1 && ki >= 0. && ki < nW; rahmen = false; bank = false; kreuz = false; }
          if (t == 2 && kf < .5 && y > .3 && y < 3.2 && ki >= 0. && ki < nW && abs(fu) < 1.15) { fenster = true; rahmen = false; kreuz = abs(fu) < .05; }   // Schaufenster
          if (t == 3 && fy > stock - .45 && y > 2.) farbe = mix(farbe, vec3(.92, .42, .18) * (.7 + .3 * fract(floor(vSaat * 512. + .5) / 512. * 7.)), .9);
          if (t == 0) {   // Fachwerk: Balken
            float by = mod(y + .1, 2.8);
            if (by < .22 || abs(fu) > fb * .5 + .14 && abs(fu) < fb * .5 + .32 || abs(abs(u) - br * .5) < .3) farbe = vec3(.36, .23, .16);
          }
          // Fensterläden bei vielen Wohnhäusern
          float saatQ = floor(vSaat * 512. + .5) / 512.;
          bool laden = (t == 1 || t == 7) && fract(saatQ * 13.7) > .45 && zelle && fy < fh && abs(fu) > fb * .5 + .14 && abs(fu) < fb * .5 + .14 + fb * .42;
          // Haustür: Mitte der Vorderseite, im Erdgeschoss statt des Fensters
          bool tuer = (t == 0 || t == 1 || t == 7) && !seiteX && vNo.z > .5 && abs(u - s0 - floor(nW * .5) * abst) < .6 && y > -.1 && y < 2.2;
          if (tuer) { fenster = false; rahmen = false; bank = false; laden = false; }
          vec3 rahmenF = mix(vec3(.95, .93, .88), wand * 1.15, .25);
          if (rahmen || bank) farbe = rahmenF;
          if (laden) farbe = vec3(.22, .42, .3) * (.6 + .6 * fract(saatQ * 31.)) + vec3(.1, .05, 0.) * step(.5, fract(saatQ * 5.));
          if (tuer) farbe = abs(u - s0 - floor(nW * .5) * abst) > .5 || y > 2.1 ? rahmenF : vec3(.34, .22, .14);
          if (fenster) {
            float h = hsh(vec2(ki, kf) + (seiteX ? 7. : 0.) + (vNo.x + vNo.z > 0. ? 3. : 0.));
            farbe = h > .82 ? vec3(1., .86, .5) : vec3(.15, .24, .36) + h * .08 + (fy / fh) * .06;
            if (h > .82) lichtAn = vec3(.55, .42, .2);
            if (kreuz) farbe = rahmenF;
          }
          // in der Ferne: Details weich ausblenden statt flimmern
          float px = fwidth(u) + fwidth(y), fern = smoothstep(.18, .45, px);
          diffuseColor.rgb = mix(farbe, mix(wand, vec3(.2, .27, .36), (t == 3 || t == 4 || t == 5) ? .4 : .22), fern);
          lichtAn *= 1. - fern * .6;
        }`)
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += lichtAn;");
    };
    const proKachel = new Map();
    for (let i = 0; i < W.haeuser.length; i += 9) {
      const [x, z, b, t, h, a, typ, y0, hang] = W.haeuser.slice(i, i + 9), key = kachelKey(x, z);
      let l = proKachel.get(key); if (!l) proKachel.set(key, l = []); l.push({x, z, b, t, h, a, typ, y0, hang});
      const hatDach = FARBEN.dachForm[typ] > 0 && !(typ === 2 && x * 7 % 10 > 6), wand = y0 + hang + h + .6, dh = hatDach ? t * FARBEN.dachForm[typ] : 0;
      kollBox(x, z, b / 2, t / 2, -a, y0 - 5, wand + dh, {wand, dach: dh});
    }
    const o = new T.Object3D(), c = new T.Color();
    const schB = new Bau(); schB.box(.75, 2.4, .75, "#8a3b2c", 0, 1.2, 0).box(.95, .22, .95, "#5b2a20", 0, 2.4, 0);
    const schGeo = schB.geometrie(), schMat = toon("#ffffff", {vertexColors: true});
    for (const [key, l] of proKachel) {
      const m = new T.InstancedMesh(geo, hausMat, l.length), km = new T.InstancedMesh(kgeo, konturMat(.06), l.length);
      const aTyp = new Float32Array(l.length), aSaat = new Float32Array(l.length), aBoden = new Float32Array(l.length);
      const mitDach = l.filter(hs => FARBEN.dachForm[hs.typ] > 0 && !(hs.typ === 2 && hs.x * 7 % 10 > 6));
      const dm = new T.InstancedMesh(dachGeo, toon("#fffffe"), Math.max(1, mitDach.length)), dk = new T.InstancedMesh(kdach, konturMat(.06), Math.max(1, mitDach.length)); dm.count = dk.count = mitDach.length;
      const sch = new T.InstancedMesh(schGeo, schMat, Math.max(1, mitDach.length)); sch.count = 0;
      let di = 0;
      l.forEach((hs, i) => {
        const hoch = hs.h + hs.hang + .6;
        o.position.set(hs.x, hs.y0, hs.z); o.rotation.set(0, -hs.a, 0); o.scale.set(hs.b, hoch, hs.t); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
        const pal = FARBEN.wand[hs.typ], s = Math.abs(Math.sin(hs.x * 12.9898 + hs.z * 78.233)) % 1;
        m.setColorAt(i, c.set(pal[Math.floor(s * pal.length) % pal.length]));
        aTyp[i] = hs.typ; aSaat[i] = s; aBoden[i] = hs.hang + .6;
        if (mitDach.includes(hs)) {
          const dh = hs.t * FARBEN.dachForm[hs.typ], dp = FARBEN.dach[hs.typ];
          o.position.set(hs.x, hs.y0 + hoch, hs.z); o.scale.set(hs.b + .5, dh, hs.t + .7); o.updateMatrix(); dm.setMatrixAt(di, o.matrix); dk.setMatrixAt(di, o.matrix);
          dm.setColorAt(di, c.set(dp[Math.floor(s * 97) % dp.length])); di++;
          const lzS = Math.max(hs.t * .2, 1.75);
          if (s > .3 && hs.b > 5 && hs.t / 2 - lzS > .7) {   // Schornstein auf der Dachschräge – mit Abstand zum First (dort wird gegrindet)
            const lz = lzS * (s > .65 ? 1 : -1), lx = hs.b * (s - .5) * .6, ry = hs.y0 + hoch + dh * (1 - Math.abs(lz) / (hs.t / 2));
            o.position.set(hs.x, ry - .5, hs.z); o.rotation.set(0, -hs.a, 0); o.scale.set(1, 1, 1); o.translateX(lx); o.translateZ(lz); o.updateMatrix(); sch.setMatrixAt(sch.count++, o.matrix);
          }
        }
      });
      km.instanceMatrix = m.instanceMatrix;
      const mg = geo.clone(); mg.setAttribute("aTyp", new T.InstancedBufferAttribute(aTyp, 1)); mg.setAttribute("aSaat", new T.InstancedBufferAttribute(aSaat, 1)); mg.setAttribute("aBoden", new T.InstancedBufferAttribute(aBoden, 1));
      m.geometry = mg;
      for (const mesh of [m, km, dm, dk]) { mesh.computeBoundingSphere(); }
      kachel(key).add(m, km); if (mitDach.length) kachel(key).add(dm, dk); if (sch.count) { sch.computeBoundingSphere(); kachel(key).add(sch); }
    }
  }

  // ----- Bäume -----
  {
    const formen = [];
    { const b = new Bau(); b.zyl(.28, .38, 3.2, 5, "#6b4a32", 0, 1.6, 0, false); b.teil(new T.IcosahedronGeometry(2.6, 0), "#4fa24a", 0, 4.6, 0); b.teil(new T.IcosahedronGeometry(1.7, 0), "#62b552", .9, 5.6, .5, 0, 0, 0, false); formen.push(b); }
    { const b = new Bau(); b.zyl(.25, .32, 2.4, 5, "#5e4230", 0, 1.2, 0, false); b.teil(new T.ConeGeometry(2.3, 4.2, 6), "#2f7d4a", 0, 4, 0); b.teil(new T.ConeGeometry(1.7, 3.4, 6), "#38905a", 0, 6.2, 0, 0, 0, 0, false); formen.push(b); }
    { const b = new Bau(); b.zyl(.3, .4, 3.6, 5, "#b9ad8f", 0, 1.8, 0, false); b.teil(new T.IcosahedronGeometry(2.4, 0).scale(1, .8, 1), "#78bd4c", 0, 5, 0); formen.push(b); }
    const proKachel = new Map();
    for (let i = 0; i < W.baeume.length; i += 4) {
      const x = W.baeume[i], z = W.baeume[i + 1], s = W.baeume[i + 2], typ = W.baeume[i + 3], key = kachelKey(x, z) + "|" + typ;
      let l = proKachel.get(key); if (!l) proKachel.set(key, l = []); l.push([x, z, s, kollKreis(x, z, .55 * s, -50, gelaende(x, z) + 7.5 * s, {krone: {y: gelaende(x, z) + 4.6 * s, r: 2.8 * s}})]);
    }
    const o = new T.Object3D(), c = new T.Color(), mat = toon("#ffffff", {vertexColors: true});
    const geos = formen.map(b => [b.geometrie(), b.konturGeometrie()]);
    for (const [key, l] of proKachel) {
      const [kk, ts] = key.split("|"), typ = +ts, [g, kg] = geos[typ], m = new T.InstancedMesh(g, mat, l.length), km = new T.InstancedMesh(kg, konturMat(.05), l.length);
      l.forEach(([x, z, s, ki], i) => {
        const ry = (x * 3.1 + z) % 6.28; KOLL.kreise[ki].baum = {m, i, x, z, s, ry};
        o.position.set(x, gelaende(x, z) - .2, z); o.rotation.set(0, ry, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
        const v = .86 + (Math.abs(Math.sin(x * 3 + z)) % 1) * .28; m.setColorAt(i, c.setRGB(v, v * (.95 + (z % 3) * .02), v * .9));
      });
      km.instanceMatrix = m.instanceMatrix; m.computeBoundingSphere(); km.computeBoundingSphere();
      kachel(+kk).add(m, km);
    }
  }
  wahrzeichenBauen(szene, welt, kachel);
  // ----- Grasbüschel und Wiesenblumen (Instanzen, pro Kachel) -----
  {
    const halm = new T.BufferGeometry(), pos = [], col = [], hell = new T.Color("#9fdc62"), dunkel = new T.Color("#4f9a3c");
    for (let k = 0; k < 5; k++) {
      const w = k / 5 * Math.PI * 2 + .3, r = .18, x = Math.cos(w) * r, z = Math.sin(w) * r, nx = Math.cos(w + 1.57) * .07, nz = Math.sin(w + 1.57) * .07, hh = .55 + (k % 3) * .18, kx = x * 2.2, kz = z * 2.2;
      pos.push(x - nx, 0, z - nz, x + nx, 0, z + nz, kx, hh, kz); for (const c of [dunkel, dunkel, hell]) col.push(c.r, c.g, c.b);
    }
    halm.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); halm.setAttribute("color", new T.Float32BufferAttribute(col, 3)); halm.computeVertexNormals();
    const halmMat = new T.MeshBasicMaterial({vertexColors: true, side: T.DoubleSide});
    const bluete = new T.IcosahedronGeometry(.13, 0).translate(0, .42, 0), stiel = new T.CylinderGeometry(.02, .02, .42, 3).translate(0, .21, 0);
    const BLUMEN = ["#ffffff", "#ffe14d", "#ff7eb6", "#8fb8ff", "#ff6b4a"];
    // Plätze der Wahrzeichen und Gleise freihalten (dort wächst kein Gras durch den Belag)
    const imPlatz = (x, z) => (welt.plaetze || []).some(p => { const dx = x - p.x, dz = z - p.z; if (p.r) return dx * dx + dz * dz < (p.r + .6) ** 2;
      const c = Math.cos(p.ry), sn = Math.sin(p.ry); return Math.abs(dx * c - dz * sn) < p.hx + .6 && Math.abs(dx * sn + dz * c) < p.hz + .6; });
    const gleisZ = 8, gleise = new Map(); for (const L of GRIND.linien) if (L.typ === "schiene") for (const [x, z] of abtasten(L.pts.map(q => [q[0], q[1]]), 2)) { const k = zk(Math.floor(x / gleisZ), Math.floor(z / gleisZ)); let l = gleise.get(k); if (!l) gleise.set(k, l = []); l.push(x, z); }
    const gleisNah = (x, z) => { for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) { const l = gleise.get(zk(Math.floor(x / gleisZ) + i, Math.floor(z / gleisZ) + k)); if (l) for (let j = 0; j < l.length; j += 2) if ((x - l[j]) ** 2 + (z - l[j + 1]) ** 2 < 10) return true; } return false; };
    const proK = new Map(), rnd = (() => { let a = 1234567; return () => (a = (a * 16807) % 2147483647) / 2147483647; })();
    const M = welt.strassenMaske, frei = (x, z) => {
      if (M.belegt(x, z) || wasserBei(x, z) != null || imPlatz(x, z) || gleisNah(x, z)) return false;
      for (const c of kollNahe(x, z)) { if (c >= 1e6) { const k = KOLL.kreise[c % 1e6]; if (Math.hypot(x - k.x, z - k.z) < k.r + .3) return false; continue; }
        const b = KOLL.boxen[c], dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.ax + dz * b.az) < b.hx + .4 && Math.abs(dx * b.bx + dz * b.bz) < b.hz + .4) return false; }
      return true;
    };
    for (let n = 0; n < 26000; n++) {
      const x = G.x0 + 10 + rnd() * (G.x1 - G.x0 - 20), z = G.z0 + 10 + rnd() * (G.z1 - G.z0 - 20);
      if (!frei(x, z)) continue;
      const key = kachelKey(x, z); let l = proK.get(key); if (!l) proK.set(key, l = {gras: [], blumen: []});
      if (rnd() < .78) l.gras.push([x, z, .7 + rnd() * .8, rnd() * 6.28]);
      else { const f = Math.floor(rnd() * BLUMEN.length); for (let j = 0; j < 4; j++) l.blumen.push([x + (rnd() - .5) * 1.6, z + (rnd() - .5) * 1.6, .8 + rnd() * .5, f]); }
    }
    const o = new T.Object3D(), c = new T.Color();
    welt.wiese = [];
    for (const [key, l] of proK) {
      if (l.gras.length) {
        const m = new T.InstancedMesh(halm, halmMat, l.gras.length);
        l.gras.forEach(([x, z, s, r], i) => { o.position.set(x, gelaende(x, z) - .05, z); o.rotation.set(0, r, 0); o.scale.set(s, s * (.8 + (i % 5) * .1), s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
        m.computeBoundingSphere(); kachel(key).add(m); welt.wiese.push(m);
      }
      if (l.blumen.length) {
        const kb = new T.InstancedMesh(bluete, toon("#ffffff"), l.blumen.length), ks = new T.InstancedMesh(stiel, toon("#4f9a3c"), l.blumen.length);
        l.blumen.forEach(([x, z, s, f], i) => { o.position.set(x, gelaende(x, z) - .03, z); o.rotation.set(0, 0, 0); o.scale.setScalar(s); o.updateMatrix(); kb.setMatrixAt(i, o.matrix); ks.setMatrixAt(i, o.matrix); kb.setColorAt(i, c.set(BLUMEN[f])); });
        kb.computeBoundingSphere(); ks.computeBoundingSphere(); kachel(key).add(kb, ks); welt.wiese.push(kb, ks);
      }
    }
  }

  // ----- Dachfirst-Stege: Häuser in einer Reihe sind über ihre Firste verbunden (für lange Grinds) -----
  {
    const stege = [], gesehen = new Set(), o = new T.Object3D();
    KOLL.boxen.forEach((b, i) => {
      if (!(b.dach > 1.2)) return;
      for (const dir of [1, -1]) {
        const n = firstNachbar(i, dir); if (!n) continue;
        const key = Math.min(i, n.i) + "|" + Math.max(i, n.i); if (gesehen.has(key)) continue; gesehen.add(key);
        const c = KOLL.boxen[n.i], x0 = b.x + b.ax * b.hx * dir, z0 = b.z + b.az * b.hx * dir, y0 = b.wand + b.dach;
        const x1 = c.x + c.ax * n.s, z1 = c.z + c.az * n.s, y1 = c.wand + c.dach, L = Math.hypot(x1 - x0, z1 - z0, y1 - y0);
        if (L > .6) stege.push([x0, y0, z0, x1, y1, z1, L]);
      }
    });
    if (stege.length) {
      const m = new T.InstancedMesh(new T.BoxGeometry(1, .22, .42), toon("#7a5232"), stege.length), mk = new T.InstancedMesh(glatteNormalen(new T.BoxGeometry(1, .22, .42)), konturMat(.04), stege.length);
      stege.forEach(([x0, y0, z0, x1, y1, z1, L], i) => {
        o.position.set((x0 + x1) / 2, (y0 + y1) / 2 + .08, (z0 + z1) / 2); o.rotation.set(0, Math.atan2(-(z1 - z0), x1 - x0), Math.atan2(y1 - y0, Math.hypot(x1 - x0, z1 - z0)), "YZX"); o.scale.set(L + .3, 1, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      });
      mk.instanceMatrix = m.instanceMatrix; m.computeBoundingSphere(); mk.computeBoundingSphere(); szene.add(m, mk); welt.stege = stege.length;
    }
  }

  return welt;
}

// Höhenprofil einer Bahnstrecke: über Wasser als Brücke, über Senken als Damm, weich geglättet
function bahnProfil(pts, abst) {
  const roh = pts.map(([x, z]) => { const g = gelaende(x, z), w = wasserBei(x, z); return w != null ? Math.max(g, w + 2.6) : g; });
  const n = Math.max(1, Math.round(14 / abst)), glatt = roh.map((_, i) => { let s = 0, c = 0; for (let k = Math.max(0, i - n); k <= Math.min(roh.length - 1, i + n); k++) { s += roh[k]; c++; } return s / c; });
  const y = glatt.map((v, i) => Math.max(v, roh[i]));
  return y.map((_, i) => { let s = 0, c = 0; for (let k = Math.max(0, i - 2); k <= Math.min(y.length - 1, i + 2); k++) { s += y[k]; c++; } return Math.max(s / c, roh[i]); });
}

// ---------- Wahrzeichen ----------
function wahrzeichenBauen(szene, welt, kachel) {
  const O = W.orte;
  const setzen = (bau, x, z, ry = 0, dicke = .07) => {
    const m = bau.mesh(dicke); m.rotation.y = ry; m.updateMatrixWorld(true);
    const bb = new T.Box3().setFromObject(m), mitte = gelaende(x, z); let tief = mitte;
    for (let u = 0; u <= 4; u++) for (let v = 0; v <= 4; v++) tief = Math.min(tief, gelaende(x + lerp(bb.min.x, bb.max.x, u / 4) * .9, z + lerp(bb.min.z, bb.max.z, v / 4) * .9));
    m.position.set(x, Math.max(tief, mitte - 7) - .3, z); m.updateMatrixWorld(true); kachel(kachelKey(x, z)).add(m); letzte = m; return m;
  };
  // Kollisionshöhe = echte Oberkante des Wahrzeichens an dieser Stelle (sonst gibt es unsichtbare Wände in der Luft)
  let letzte = null; const strahl = new T.Raycaster(), unten = new T.Vector3(0, -1, 0), start = new T.Vector3();
  const oberkante = (punkte, ersatz) => {
    if (!letzte) return ersatz; let top = -Infinity;
    for (const [px, pz] of punkte) { start.set(px, 600, pz); strahl.set(start, unten); const h = strahl.intersectObject(letzte, true)[0]; if (h) top = Math.max(top, h.point.y); }
    return top > -Infinity ? top + .3 : ersatz;
  };
  // Höhenfeld der Oberseite messen: so kann man auf Wahrzeichen landen und ihre Wände hochfahren
  const box = (x, z, hx, hz, ry, y1 = 60) => {
    const ca = Math.cos(ry), sa = Math.sin(ry), nu = kl(Math.round(hx / 2) + 1, 2, 12), nv = kl(Math.round(hz / 2) + 1, 2, 12), hf = new Float32Array(nu * nv);
    let top = -Infinity, tief = Infinity, treffer = 0;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const u = (-1 + 2 * i / (nu - 1)) * hx * .94, v = (-1 + 2 * j / (nv - 1)) * hz * .94, px = x + u * ca + v * sa, pz = z - u * sa + v * ca;
      let h = gelaende(px, pz);
      if (letzte) { start.set(px, 600, pz); strahl.set(start, unten); const t = strahl.intersectObject(letzte, true)[0]; if (t) { h = t.point.y; treffer++; } }
      hf[j * nu + i] = h; top = Math.max(top, h); tief = Math.min(tief, h);
    }
    if (!treffer) return kollBox(x, z, hx, hz, ry, gelaende(x, z) - 5, gelaende(x, z) + y1);
    return kollBox(x, z, hx, hz, ry, gelaende(x, z) - 5, top + .3, {hf, nu, nv, wand: tief, dach: 0, wahrzeichen: true});
  };
  const kreis = (x, z, r) => kollKreis(x, z, r, -50, oberkante([[x, z], [x + r * .7, z], [x - r * .7, z], [x, z + r * .7], [x, z - r * .7]], gelaende(x, z) + 12));
  welt.plaetze = []; const platz = (x, z, r) => welt.plaetze.push({x, z, r});
  const SAND = "#dcc59a", SCHIEFER = "#4f5868", ZIEGEL = "#a8442f", GLAS = "#26384d";
  // Fensterreihen auf einen Quader setzen: immer ganze Fenster, mittig verteilt, mit Rahmen, Fensterbank und optional Läden
  const fenster = (b, o) => {
    const {x = 0, z = 0, y0 = 0, w, t, h, stock = 3.4, abst = 3, fb = 1.2, fh = 1.8, unten = 1.1, oben = .9, rand = .9, rahmen = "#f2ead8", glas = GLAS, laden = null, seiten = [0, 1, 2, 3], bogen = false, nur = null} = o;
    const etagen = Math.max(0, Math.floor((h - unten - oben - fh) / stock) + 1);
    for (const sd of seiten) {
      const entlangX = sd < 2, len = entlangX ? w : t, n = Math.floor((len - 2 * rand - fb) / abst) + 1; if (n < 1) continue;
      const vz = sd === 0 || sd === 2 ? 1 : -1, flaeche = (entlangX ? t : w) / 2, start = -(n - 1) * abst / 2;
      for (let k = 0; k < etagen; k++) {
        if (nur && !nur.includes(k)) continue;
        const y = y0 + unten + k * stock + fh / 2;
        for (let i = 0; i < n; i++) {
          const u = start + i * abst, d = (dd) => entlangX ? [x + u, z + vz * (flaeche + dd)] : [x + vz * (flaeche + dd), z + u];
          const box = (bw, bh, tiefe, farbe, dd, dy = 0, du = 0) => { const [px, pz] = entlangX ? [x + u + du, z + vz * (flaeche + dd)] : [x + vz * (flaeche + dd), z + u + du]; entlangX ? b.box(bw, bh, tiefe, farbe, px, y + dy, pz, 0, false) : b.box(tiefe, bh, bw, farbe, px, y + dy, pz, 0, false); };
          box(fb + .34, fh + .34, .14, rahmen, .05);
          box(fb, fh, .12, glas, .09);
          box(.09, fh, .14, rahmen, .1); box(fb, .09, .14, rahmen, .1, fh * .15);   // Fensterkreuz
          box(fb + .5, .16, .36, rahmen, .17, -fh / 2 - .2);   // Fensterbank
          if (bogen) box(fb * .72, fb * .36, .12, glas, .09, fh / 2 + fb * .18);
          if (laden) for (const sl of [-1, 1]) box(fb * .5, fh, .08, laden, .14, 0, sl * (fb * .75 + .12));
        }
      }
    }
  };
  // lokale Koordinaten eines gedrehten Wahrzeichens in Weltkoordinaten
  const lokal = (x, z, ry, dx, dz) => [x + dx * Math.cos(ry) + dz * Math.sin(ry), z - dx * Math.sin(ry) + dz * Math.cos(ry)];
  // Stiftskirche (Turm im Westen)
  { const [x, z] = O["Stiftskirche"], b = new Bau();
    b.box(28, 14, 13, SAND, 2, 7, 0).dach(28.6, 13.6, 10, SCHIEFER, 2, 14, 0);
    b.zyl(6.4, 6.4, 13, 8, SAND, 17, 6.5, 0).teil(new T.ConeGeometry(7, 7, 8), SCHIEFER, 17, 16.5, 0);
    b.box(8.5, 30, 8.5, "#d3bb8e", -15, 15, 0).zyl(3.8, 4.1, 7, 8, "#d3bb8e", -15, 33.5, 0).teil(new T.ConeGeometry(4.3, 9, 8), SCHIEFER, -15, 41.5, 0);
    for (const s of [-1, 1]) b.box(.2, 2.2, 2.2, "#f7f2e4", -15 + s * 4.3, 26, 0, 0, false).box(2.2, 2.2, .2, "#f7f2e4", -15, 26, s * 4.3, 0, false);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
      const wx = -6 + i * 5;
      b.box(2.2, 7.4, .16, "#cdb68a", wx, 8.1, s * 6.53, 0, false).box(1.6, 6.6, .2, "#3c5a7a", wx, 7.9, s * 6.56, 0, false);
      b.teil(new T.ConeGeometry(1.15, 1.3, 4).rotateY(Math.PI / 4).scale(1, 1, .14), "#3c5a7a", wx, 11.8, s * 6.56, 0, 0, 0, false);
      b.box(.12, 6.6, .24, "#cdb68a", wx, 7.9, s * 6.58, 0, false);
      b.box(1.1, 11, 1.6, "#cbb487", wx + 2.5, 5.5, s * 7.2).box(1.1, 1.6, 1.2, "#cbb487", wx + 2.5, 11.6, s * 6.9);   // Strebepfeiler
    }
    // Turm: Uhren auf allen Seiten, Schallöffnungen, Galerie, Portal
    for (const [ux, uz, r] of [[-10.7, 0, Math.PI / 2], [-19.3, 0, -Math.PI / 2], [-15, 4.3, 0], [-15, -4.3, Math.PI]]) {
      const nx = Math.sin(r), nz = Math.cos(r);
      b.teil(new T.CylinderGeometry(1.5, 1.5, .2, 18).rotateX(Math.PI / 2).rotateY(r), "#1d2a3a", ux + nx * .05, 22, uz + nz * .05, 0, 0, 0, false);
      b.teil(new T.CylinderGeometry(1.25, 1.25, .22, 18).rotateX(Math.PI / 2).rotateY(r), "#e8c34a", ux + nx * .1, 22, uz + nz * .1, 0, 0, 0, false);
      b.box(.14, 1, .1, "#1d2a3a", ux + nx * .2, 22.35, uz + nz * .2, r, false).box(.7, .14, .1, "#1d2a3a", ux + nx * .2 + Math.cos(r) * .3, 22, uz + nz * .2 - Math.sin(r) * .3, r, false);
      for (const sl of [-1.2, 1.2]) b.box(1, 3.2, .2, "#1d2328", ux + nx * .05 + Math.cos(r) * sl, 27.4, uz + nz * .05 - Math.sin(r) * sl, r, false);
    }
    b.box(10, .8, 10, "#c6ad80", -15, 30.4, 0).box(5, 6, .6, "#8a6a48", -19.6, 3, 0, Math.PI / 2, false).teil(new T.CylinderGeometry(2.5, 2.5, .62, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), "#8a6a48", -19.6, 6, 0, 0, 0, 0, false);
    setzen(b, x, z); box(x + 2, z, 15, 7, 0, 30); box(x - 15, z, 4.4, 4.4, 0, 50); box(x + 17, z, 6, 6, 0, 20);
  }
  // Rathaus + Marktplatz mit Neptunbrunnen
  { const [x, z] = O["Marktplatz"], b = new Bau(), r = new Bau();
    r.box(19, 15, 11, "#d98d5a", 0, 7.5, 0);
    fenster(r, {w: 19, t: 11, h: 15, unten: 4.6, stock: 3.6, abst: 3.4, fb: 1.3, fh: 2, seiten: [1], rahmen: "#f3e3b8"});
    fenster(r, {w: 19, t: 11, h: 15, unten: 4.6, stock: 3.6, abst: 3.4, fb: 1.2, fh: 1.9, seiten: [0, 2, 3], rahmen: "#f3e3b8"});
    for (let i = -1; i <= 1; i++) r.box(3.6, 3.4, .3, "#3b2a22", i * 5.2, 1.7, -5.55, 0, false).teil(new T.CylinderGeometry(1.8, 1.8, .32, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), "#3b2a22", i * 5.2, 3.4, -5.55, 0, 0, 0, false);
    for (let i = 0; i < 6; i++) r.box(2.4, 1.6, .16, ["#3f6a8f", "#c94f3d", "#e0b54a", "#4f8a5a"][i % 4], -7.5 + i * 3, 13.6, -5.58, 0, false);   // Wandbilder
    r.box(8, .35, 1.4, "#7a2e2e", 0, 8.4, -6.1).box(8, .9, .1, "#5a2020", 0, 8.95, -6.8, 0, false);   // Balkon
    r.zyl(1.2, 1.2, .22, 18, "#1f3a63", -6.5, 6.2, -5.6, false).zyl(.9, .9, .24, 18, "#e8c34a", -6.5, 6.2, -5.62, false);   // astronomische Uhr
    r.box(19.2, .5, .3, "#7a2e2e", 0, 6, -5.6, 0, false).box(19.2, .5, .3, "#2e5c8a", 0, 10, -5.6, 0, false).box(19.2, .5, .3, "#7a2e2e", 0, 14, -5.6, 0, false);
    r.dach(19.6, 11.6, 9, "#8e3a2a", 0, 15, 0).box(3, 4, 3, "#e6c27a", 0, 22, -2).teil(new T.ConeGeometry(2.3, 4, 6), "#3f6a6f", 0, 26, -2);
    r.teil(new T.CylinderGeometry(1.6, 1.6, .25, 16).rotateX(Math.PI / 2), "#e8c34a", 0, 18.5, -4.4, 0, 0, 0, false);
    setzen(r, x, z + 15, 0); box(x, z + 15, 9.7, 5.7, 0, 25);
    b.zyl(14, 14, .3, 28, "#a99a86", 0, .32, 0, false); platz(x, z, 14);
    b.zyl(3.2, 3.4, .9, 8, "#9a9186", 0, .7, 0).zyl(2.7, 2.7, .3, 8, "#3f8fd0", 0, 1.1, 0, false).zyl(.5, .6, 3.4, 8, "#7f8a7c", 0, 2.6, 0).kugel(.7, "#4f7a66", 0, 4.6, 0, .8, 1.4, .8);
    setzen(b, x, z); kreis(x, z, 3.4);
  }
  // Schloss Hohentübingen
  { const [x, z] = O["Schloss Hohentübingen"], b = new Bau(), W2 = "#ece4d4";
    b.box(54, 15, 10, W2, 0, 7.5, -17).box(54, 15, 10, W2, 0, 7.5, 17).box(10, 15, 24, W2, -22, 7.5, 0).box(10, 15, 24, W2, 22, 7.5, 0);
    b.dach(54.6, 10.6, 7, "#9c4a35", 0, 15, -17).dach(54.6, 10.6, 7, "#9c4a35", 0, 15, 17).dach(24, 10.6, 7, "#9c4a35", -22, 15, 0, Math.PI / 2).dach(24, 10.6, 7, "#9c4a35", 22, 15, 0, Math.PI / 2);
    for (const [tx, tz] of [[27, -21], [27, 21]]) b.zyl(5.5, 5.5, 22, 12, W2, tx, 11, tz).teil(new T.ConeGeometry(6.2, 8, 12), "#9c4a35", tx, 26, tz);
    b.box(.6, 7, 6, "#5a4a3a", 27.3, 3.5, 0, 0, false);
    for (const zz of [-17, 17]) fenster(b, {z: zz, w: 54, t: 10, h: 15, abst: 3.6, stock: 3.6, fb: 1.2, fh: 1.8, unten: 1.6, seiten: [0, 1], rand: 6, rahmen: "#d8cfbc"});
    for (const xx of [-22, 22]) fenster(b, {x: xx, w: 10, t: 24, h: 15, abst: 3.6, stock: 3.6, fb: 1.2, fh: 1.8, unten: 1.6, seiten: [2, 3], rand: 2, rahmen: "#d8cfbc"});
    for (const zz of [-17, 17]) for (let i = 0; i < 6; i++) b.box(2, 2.2, 2.2, W2, -20 + i * 8, 17.4, zz + (zz < 0 ? -3.2 : 3.2)).dach(2.4, 2.6, 1.3, "#9c4a35", -20 + i * 8, 18.5, zz + (zz < 0 ? -3.2 : 3.2));   // Gauben
    b.box(1.4, 9, 8, "#d8cfbc", 27.6, 4.5, 0).teil(new T.CylinderGeometry(2.6, 2.6, 1.5, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), "#3a2f26", 27.7, 6, 0, 0, 0, 0, false);
    setzen(b, x, z); box(x, z - 17, 27, 5, 0, 24); box(x, z + 17, 27, 5, 0, 24); box(x - 22, z, 5, 12, 0, 24); box(x + 27, z - 21, 5.5, 5.5, 0, 30); box(x + 27, z + 21, 5.5, 5.5, 0, 30);
  }
  // Hölderlinturm
  { const [x, z] = O["Hölderlinturm"], b = new Bau();
    b.zyl(3.4, 3.4, 10, 14, "#ebc05a", 0, 5, 0).teil(new T.ConeGeometry(4, 6, 14), "#b84a32", 0, 13, 0);
    b.box(8, 9, 7, "#f2dc8c", -5.5, 4.5, -1).dach(8.4, 7.4, 4, "#b84a32", -5.5, 9, -1);
    for (let i = 0; i < 5; i++) for (const y of [3.4, 7]) { const w = i / 5 * Math.PI * 2 + .4; b.box(1.3, 1.7, .16, "#f6efd8", Math.cos(w) * 3.42, y, Math.sin(w) * 3.42, -w + Math.PI / 2, false).box(.95, 1.35, .2, GLAS, Math.cos(w) * 3.46, y, Math.sin(w) * 3.46, -w + Math.PI / 2, false); }
    fenster(b, {x: -5.5, z: -1, w: 8, t: 7, h: 9, abst: 2.4, stock: 3, fb: 1, fh: 1.4, unten: 1, rand: .6, laden: "#3f7a4f", seiten: [0, 1, 3]});
    for (let i = 0; i < 9; i++) b.box(.12, .9, .12, "#6b4a32", -9 + i * 1.6, .45, 5.2, 0, false); b.box(13, .1, .1, "#6b4a32", -2.6, .8, 5.2, 0, false);
    setzen(b, x, z); kreis(x, z, 3.5); box(x - 5.5, z - 1, 4, 3.5, 0, 14);
  }
  // Neue Aula: klassizistischer Bau an der Wilhelmstraße (lokal -x = Straßenseite), Säulenportikus mit Dreiecksgiebel, Vorplatz mit Brunnen
  { const [x, z] = O["Neue Aula"], ry = W.ausrichtung?.["Neue Aula"] ?? 0, b = new Bau(), GELB = "#e6d3a3", HELL = "#f1e6c8";
    b.box(18, 16, 58, GELB, 0, 8, 0).box(18.8, 1.1, 58.8, HELL, 0, 16.4, 0).box(17, 1.6, 57, "#b9a57c", 0, 17.6, 0);   // Hauptbau, Gesims, flaches Dach
    b.box(18.6, 1.2, 58.6, "#cfbd90", 0, .6, 0);   // Sockel
    for (const sz of [-1, 1]) b.box(16, 15, 12, GELB, 15, 7.5, sz * 23).box(16.6, 1, 12.6, HELL, 15, 15.4, sz * 23);   // Seitenflügel nach hinten
    fenster(b, {w: 18, t: 58, h: 16, abst: 3.4, stock: 4.6, fb: 1.5, fh: 2.6, unten: 1.8, oben: 1.6, rand: 2, seiten: [2, 3], rahmen: HELL, bogen: true});
    fenster(b, {w: 18, t: 58, h: 16, abst: 3.2, stock: 4.6, fb: 1.4, fh: 2.4, unten: 1.8, oben: 1.6, rand: 1.6, seiten: [0, 1], rahmen: HELL});
    for (const sz of [-1, 1]) fenster(b, {x: 15, z: sz * 23, w: 16, t: 12, h: 15, abst: 3.2, stock: 4.4, fb: 1.4, fh: 2.4, unten: 1.8, rand: 1.4, seiten: [2, sz > 0 ? 0 : 1], rahmen: HELL});
    // Portikus
    b.box(6, 1.1, 22, HELL, -12, .55, 0).box(6.4, .5, 22.4, HELL, -12, 1.2, 0);
    for (let i = 0; i < 6; i++) b.zyl(.7, .78, 12.4, 12, "#f4ecd6", -13.4, 7.6, -8.5 + i * 3.4).box(1.7, .5, 1.7, HELL, -13.4, 13.9, -8.5 + i * 3.4, 0, false).box(1.7, .5, 1.7, HELL, -13.4, 1.5, -8.5 + i * 3.4, 0, false);
    b.box(6.6, 1.6, 22.6, HELL, -12, 14.9, 0).box(6.8, .4, 23, "#d9c99d", -12, 15.9, 0);
    b.teil(satteldach(23, 6.6, 4.2).rotateY(Math.PI / 2), GELB, -12, 16.1, 0).teil(new T.ConeGeometry(4, 2.6, 3).rotateZ(Math.PI / 2).rotateY(Math.PI).scale(.06, .9, 2.2), "#cdb98c", -15.3, 17.4, 0, 0, 0, 0, false);   // Giebel + Relief
    b.box(.3, 6, 3.4, "#5a4632", -9.1, 4.2, 0, 0, false).box(.3, 5, 2.6, "#5a4632", -9.1, 3.8, -5.6, 0, false).box(.3, 5, 2.6, "#5a4632", -9.1, 3.8, 5.6, 0, false);   // Türen
    b.box(1, 1, 30, "#2b2b2b", -9.2, 16.8, 0, 0, false);   // Inschriftband
    // Vorplatz (Geschwister-Scholl-Platz) mit rundem Brunnen und Bänken
    b.box(16, .25, 50, "#cbbf9f", -23, .13, 0, 0, false); { const [px, pz] = lokal(x, z, ry, -23, 0); welt.plaetze.push({x: px, z: pz, ry, hx: 8, hz: 25}); }
    b.zyl(4, 4.3, .8, 20, "#b2a68d", -24, .5, 0).zyl(3.4, 3.4, .25, 20, "#4b9ad8", -24, .85, 0, false).zyl(.4, .5, 2.2, 8, "#b2a68d", -24, 1.6, 0).kugel(.6, "#b2a68d", -24, 2.9, 0);
    for (const bz of [-16, -10, 10, 16]) b.box(1, .5, 3, "#7a5a3a", -25, .5, bz, 0, false);
    setzen(b, x, z, ry);
    const kb = (dx, dz, hx, hz) => { const [px, pz] = lokal(x, z, ry, dx, dz); box(px, pz, hx, hz, ry, 20); };
    kb(0, 0, 9.2, 29.2); kb(15, -23, 8, 6); kb(15, 23, 8, 6); kb(-12.2, 0, 3.4, 11.5);
    W.orte["Neue Aula"] = lokal(x, z, ry, -24, 9);   // Ziel-/Teleportpunkt auf dem Vorplatz
  }
  // Mensa Wilhelmstraße (Pavillon der 60er)
  { const [x, z] = O["Mensa Wilhelmstraße"], b = new Bau();
    b.box(34, 1, 22, "#f0f0ea", 0, 8.5, 0).box(31, 7.5, 19, "#2b4a6e", 0, 4.25, 0).box(34, .8, 22, "#f0f0ea", 0, .4, 0);
    for (let i = 0; i < 9; i++) b.box(.35, 7.5, .35, "#f0f0ea", -15.5 + i * 3.9, 4.25, -9.6, 0, false);
    setzen(b, x, z); box(x, z, 17, 11, 0, 10);
  }
  // Hauptbahnhof
  { const [x, z] = O["Hauptbahnhof"], b = new Bau();
    b.box(58, 11, 13, "#e5d3b0", 0, 5.5, 0).dach(58.4, 13.4, 4, "#6a5850", 0, 11, 0);
    b.box(18, 16, 15, "#ead9b6", 0, 8, -.5).dach(18.4, 15.4, 5, "#6a5850", 0, 16, -.5).zyl(1.8, 1.8, .3, 18, "#f8f6ef", 0, 13, -8.2, false);
    b.box(.15, 1.4, .1, "#222", 0, 13.4, -8.4, 0, false).box(1, .15, .1, "#222", .4, 13, -8.4, 0, false);
    fenster(b, {w: 58, t: 13, h: 11, abst: 3.4, stock: 4, fb: 1.6, fh: 2.6, unten: 1.4, rand: 10, seiten: [0, 1], rahmen: "#f3e9d3", bogen: true});
    fenster(b, {z: -.5, w: 18, t: 15, h: 16, abst: 3.2, stock: 4.2, fb: 1.6, fh: 2.6, unten: 5, oben: 4, rand: 2, seiten: [1], rahmen: "#f3e9d3", bogen: true});
    b.box(22, .5, 4, "#5a5f66", 0, 4.6, -8.8).box(.3, 4.6, .3, "#5a5f66", -10, 2.3, -10.5, 0, false).box(.3, 4.6, .3, "#5a5f66", 10, 2.3, -10.5, 0, false);   // Vordach
    setzen(b, x, z, 0); box(x, z, 29, 7, 0, 18);
  }
  // Neckarmüller mit Biergarten
  { const [x, z] = O["Neckarmüller"], b = new Bau();
    b.box(12, 8, 9, "#f2e4c4", 0, 4, 0).dach(12.4, 9.4, 5, ZIEGEL, 0, 8, 0);
    for (let i = 0; i < 4; i++) { const tx = -6 + i * 4, tz = 8.5; b.box(2.4, .9, 1.2, "#8b5a35", tx, .45, tz).zyl(.08, .08, 2.6, 5, "#ddd", tx, 1.6, tz, false).teil(new T.ConeGeometry(1.6, .8, 8), i % 2 ? "#e2001a" : "#f6f0e0", tx, 3.1, tz); }
    setzen(b, x, z); box(x, z, 6, 4.5, 0, 12);
  }
  // Wassersilo auf WHO
  { const [x, z] = O["Wassersilo"], b = new Bau();
    b.zyl(4.5, 5, 40, 16, "#c9c4ba", 0, 20, 0).zyl(7, 5, 5, 16, "#bdb7ab", 0, 42, 0).zyl(7.2, 7.2, 1, 16, "#8f8a80", 0, 45, 0).zyl(.15, .15, 6, 5, "#e33", 0, 48.5, 0);
    setzen(b, x, z); kreis(x, z, 5);
  }
  // Morgenstelle: Hörsaalzentrum + Türme
  { const [x, z] = O["Morgenstelle"], b = new Bau();
    b.box(30, 9, 22, "#b5b0a6", 0, 4.5, 0).box(26, 1.5, 18, "#8d877d", 0, 9.75, 0);
    for (const [tx, tz, h] of [[-26, -10, 42], [24, -14, 36], [-22, 18, 30]]) {
      b.box(14, h, 14, "#c2bcb0", tx, h / 2, tz);
      for (let y = 4; y < h - 2; y += 3.6) { b.box(14.1, 1.3, 14.1, "#3a5576", tx, y, tz, 0, false); for (let i = -3; i <= 3; i++) b.box(.18, 1.3, 14.2, "#d6d1c6", tx + i * 2, y, tz, 0, false).box(14.2, 1.3, .18, "#d6d1c6", tx, y, tz + i * 2, 0, false); }
      b.box(6, 3, 5, "#a7a197", tx + 2, h + 1.5, tz - 2).box(2, 1.2, 2, "#8d877d", tx - 4, h + .6, tz + 3);   // Technik auf dem Dach
    }
    b.box(12, 6, .3, GLAS, 0, 3.4, -11.1, 0, false).box(14, .5, 3, "#8d877d", 0, 6.6, -12.4);
    for (let i = 0; i < 4; i++) b.box(16, .3, 1, "#a8a195", 0, .15 + i * .3, -13 - i, 0, false);
    setzen(b, x, z); box(x, z, 15, 11, 0, 12); box(x - 26, z - 10, 7, 7, 0, 50); box(x + 24, z - 14, 7, 7, 0, 50); box(x - 22, z + 18, 7, 7, 0, 50);
  }
  // Klinikum mit Hubschrauberlandeplatz
  { const [x, z] = O["Klinikum Schnarrenberg"], b = new Bau();
    b.box(40, 26, 18, "#f2f2ee", 0, 13, 0);
    for (let y = 3; y < 25; y += 3.5) b.box(40.1, 1.3, 18.1, "#5a86b5", 0, y, 0, 0, false);
    b.zyl(6, 6, .4, 20, "#4f5560", 8, 26.2, 0, false).box(.8, .1, 5, "#fff", 6.6, 26.45, 0, 0, false).box(.8, .1, 5, "#fff", 9.4, 26.45, 0, 0, false).box(2, .1, .8, "#fff", 8, 26.45, 0, 0, false);
    b.box(.3, 3, 1, "#e2001a", -20.2, 20, 0, 0, false).box(.3, 1, 3, "#e2001a", -20.2, 20, 0, 0, false);
    setzen(b, x, z); box(x, z, 20, 9, 0, 30);
  }
  // Sternplatz: runder Platz mit Sternmosaik
  { const [x, z] = O["Sternplatz"], b = new Bau();
    b.zyl(11, 11, .3, 32, "#c9b99d", 0, .3, 0, false); platz(x, z, 11);
    for (let i = 0; i < 8; i++) { const w = i / 8 * Math.PI * 2; b.teil(new T.ConeGeometry(1.6, 9, 3).rotateZ(-Math.PI / 2).scale(1, .08, 1), i % 2 ? "#f4c430" : "#e2001a", Math.cos(w) * 4.5, .48, Math.sin(w) * 4.5, -w, 0, 0, false); }
    b.zyl(.25, .3, 6, 8, "#6c6f78", 0, 3, 0).teil(new T.OctahedronGeometry(1.1), "#f4c430", 0, 6.8, 0);
    setzen(b, x, z); kreis(x, z, .5);
  }
  // Französisches Viertel: Platz + Panzerhalle
  { const [x, z] = O["Französisches Viertel"], b = new Bau();
    platz(x, z, 10); b.zyl(10, 10, .3, 24, "#d9cbb0", 0, .3, 0, false).zyl(.8, .8, 2.4, 10, "#3a7bd5", 0, 1.2, 0).kugel(1, "#ffc145", 0, 3, 0);
    b.box(30, 9, 18, "#8a9a7a", 22, 4.5, -18).teil(new T.CylinderGeometry(9, 9, 30, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), "#7d8b6e", 22, 9, -18);
    for (const [cx, col] of [[-6, "#002395"], [-4, "#ffffff"], [-2, "#ed2939"]]) b.box(2, 1.4, .1, col, cx + 22, 6, -27.05, 0, false);
    setzen(b, x, z); kreis(x, z, 1); box(x + 22, z - 18, 15, 9, 0, 20);
  }
  // Lorettoplatz: Karussell
  { const [x, z] = O["Loretto"], b = new Bau();
    platz(x, z, 9); b.zyl(9, 9, .3, 24, "#d6c7aa", 0, .3, 0, false).zyl(4, 4, .5, 16, "#e85d9a", 0, .8, 0).zyl(.3, .3, 4, 8, "#ffc145", 0, 3, 0).teil(new T.ConeGeometry(4.6, 2.4, 16), "#4fb0c6", 0, 6, 0);
    for (let i = 0; i < 6; i++) { const w = i / 6 * Math.PI * 2; b.box(.8, 1, 1.4, ["#ff7a59", "#8bc34a", "#9575cd"][i % 3], Math.cos(w) * 3, 1.6, Math.sin(w) * 3, -w); }
    const m = setzen(b, x, z); welt.animiert.push({o: m, rot: .6}); kreis(x, z, 4.2);
  }
  // Alter Botanischer Garten: große Bäume + Pavillon
  { const [x, z] = O["Alter Botanischer Garten"], b = new Bau();
    b.zyl(3, 3, 3.5, 8, "#f1ece0", 0, 1.75, 0).teil(new T.ConeGeometry(3.6, 2.2, 8), "#4f7a66", 0, 4.6, 0);
    for (let i = 0; i < 9; i++) { const w = i / 9 * Math.PI * 2, r = 12 + (i % 3) * 5, tx = Math.cos(w) * r, tz = Math.sin(w) * r; b.zyl(.5, .7, 5, 6, "#6b4a32", tx, 2.5, tz).kugel(3.6, i % 2 ? "#3f9a48" : "#4fae4f", tx, 7, tz, 1, .85, 1); kollKreis(x + tx, z + tz, .8, -50, gelaende(x + tx, z + tz) + 10, {krone: {y: gelaende(x + tx, z + tz) + 6.7, r: 3.8}}); }
    setzen(b, x, z); kreis(x, z, 3.1);
    // Pippin sitzt auf einem Kissen vor dem Pavillon und schaut den Autos zu
    const px = x + 5.5, pz = z + 4.5, py = gelaende(px, pz), pip = new T.Group();
    const kissen = new Bau(); kissen.zyl(1.25, 1.35, .45, 10, "#7a4fa0", 0, .22, 0).zyl(1.05, 1.05, .08, 10, "#f2c14e", 0, .48, 0); pip.add(kissen.mesh(.04));
    const katze = katzeBauen("simba", {sitzend: true}); katze.scale.setScalar(2.3); katze.position.y = .5; pip.add(katze);
    pip.position.set(px, py, pz); kachel(kachelKey(px, pz)).add(pip);
    welt.pippin = {name: "Pippin", g: pip, katze, x: px, z: pz, y: py, koll: kollKreis(px, pz, 1.4, py - 2, py + 3), t: 0};
    (welt.katzen ??= []).push(welt.pippin);
  }
  // Uhlanddenkmal
  { const [x, z] = O["Uhlanddenkmal"], b = new Bau();
    b.box(2.4, 3, 2.4, "#cfc7b5", 0, 1.5, 0).zyl(.55, .7, 2.6, 8, "#4f7a66", 0, 4.3, 0).kugel(.45, "#4f7a66", 0, 6, 0);
    setzen(b, x, z); kreis(x, z, 1.5);
  }
  // Kunsthalle, Alte Burse, Clubhaus
  { const [x, z] = O["Kunsthalle"], b = new Bau(); b.box(30, 9, 20, "#f6f6f2", 0, 4.5, 0).box(30.2, 1, 20.2, "#e2001a", 0, 8, 0, 0, false).box(12, 3.4, .3, GLAS, 0, 1.9, -10.1, 0, false).box(12.6, .3, 1.6, "#e2001a", 0, 3.8, -10.6, 0, false); for (let i = 0; i < 4; i++) b.box(3.2, 3, .14, ["#f4c430", "#3a7bd5", "#e85d9a", "#4fb06a"][i], -10.5 + i * 7, 5.4, 10.08, 0, false); setzen(b, x, z); box(x, z, 15, 10, 0, 12); }
  { const [x, z] = O["Alte Burse"], b = new Bau(); b.box(36, 11, 11, "#f1e6cc", 0, 5.5, 0).dach(36.4, 11.4, 7, ZIEGEL, 0, 11, 0); fenster(b, {w: 36, t: 11, h: 11, abst: 3, stock: 3.4, fb: 1.1, fh: 1.6, unten: 1.2, rand: 1.2, laden: "#7a3b2a"}); for (let i = 0; i < 5; i++) b.box(1.6, 1.8, 1.8, "#f1e6cc", -14 + i * 7, 13.2, -3).dach(2, 2.2, 1.1, ZIEGEL, -14 + i * 7, 14.1, -3); setzen(b, x, z); box(x, z, 18, 5.5, 0, 16); }
  { const [x, z] = O["Clubhaus"], b = new Bau(); b.box(16, 8, 12, "#dcd2bf", 0, 4, 0).box(16.2, 1.2, 12.2, "#7d3a2f", 0, 8.2, 0); fenster(b, {w: 16, t: 12, h: 8, abst: 2.8, stock: 3.4, fb: 1.2, fh: 1.8, unten: 1, rand: 1, rahmen: "#efe7d4"}); setzen(b, x, z); box(x, z, 8, 6, 0, 10); }
}

// ---------- Der Volvo 940 GL (ohne Markenlogo), Fahrerin schaut aus dem Schiebedach. Vorne = lokales -z ----------
function volvoBauen() {
  const g = new T.Group(), b = new Bau(), LACK = "#f1eee6", DUNKEL = "#2a2c30";
  b.box(1.82, .62, 4.9, LACK, 0, .62, 0);                                         // Karosserie
  // Dach mit offenem Schiebedach über der Fahrerin
  b.box(.88, .1, 2.24, LACK, .36, 1.46, .32).box(.72, .1, .45, LACK, -.44, 1.46, -.575).box(.72, .1, .99, LACK, -.44, 1.46, .945).box(.08, .1, .8, LACK, -.76, 1.46, .05);
  for (const [z, d] of [[-.82, .12], [.3, .1], [1.42, .14]]) for (const s of [-1, 1]) b.box(.09, .5, d, LACK, s * .8, 1.17, z);   // Säulen
  b.box(1.86, .26, .26, DUNKEL, 0, .4, -2.46).box(1.86, .26, .26, DUNKEL, 0, .4, 2.46).box(1.86, .1, 4.4, DUNKEL, 0, .74, 0, 0, false);
  b.box(.62, .26, .06, "#c9cdd2", 0, .7, -2.46, 0, false);
  for (let i = -4; i <= 4; i++) b.box(.025, .24, .07, "#8a9097", i * .066, .7, -2.47, 0, false);
  for (const s of [-1, 1]) {
    b.box(.5, .2, .06, "#fbfcfd", s * .58, .7, -2.47, 0, false).box(.13, .2, .06, "#ffad4a", s * .87, .7, -2.47, 0, false).box(.52, .2, .06, "#d11f2c", s * .62, .72, 2.47, 0, false);
    b.box(.1, .12, .18, DUNKEL, s * .95, 1.08, -.8);
  }
  b.box(.5, .14, .04, "#131418", 0, .42, -2.6, 0, false);
  // Innenraum: Sitze, Lenkrad
  b.box(1.5, .35, 2.1, "#3b3330", 0, .98, .35, 0, false).box(.5, .5, .12, "#3b3330", -.42, 1.15, .05, 0, false).box(.5, .5, .12, "#3b3330", .42, 1.15, .05, 0, false);
  b.teil(new T.TorusGeometry(.17, .03, 6, 12), "#1b1c1f", -.42, 1.18, -.62, 0, -.9, 0, false);
  const karosse = b.mesh(.045); g.add(karosse);
  // Scheiben vorne/hinten (halbdurchsichtig)
  const glas = new T.Mesh(new T.BoxGeometry(1.58, .48, .04), new T.MeshToonMaterial({color: "#4a6a86", gradientMap: stufen(), transparent: true, opacity: .45}));
  glas.position.set(0, 1.18, -.86); glas.rotation.x = -.35; karosse.add(glas);
  const heck = glas.clone(); heck.position.set(0, 1.18, 1.46); heck.rotation.x = .35; karosse.add(heck);
  const duft = new T.Mesh(new T.ConeGeometry(.06, .16, 4), toon("#46a35a")); duft.position.set(0, 1.25, -.62); karosse.add(duft); g.userData.duft = duft;
  // Räder
  const rb = new Bau(); rb.teil(new T.CylinderGeometry(.34, .34, .26, 14).rotateZ(Math.PI / 2), "#1b1c1f").teil(new T.CylinderGeometry(.18, .18, .27, 8).rotateZ(Math.PI / 2), "#b9bec4", 0, 0, 0, 0, 0, 0, false);
  const radGeo = rb.geometrie(), radKontur = rb.konturGeometrie(), raeder = [];
  for (const [x, z] of [[-.84, -1.46], [.84, -1.46], [-.84, 1.42], [.84, 1.42]]) {
    const halter = new T.Group(); halter.position.set(x, .34, z); g.add(halter);
    const r = new T.Group(); r.add(new T.Mesh(radGeo, toon("#ffffff", {vertexColors: true})), new T.Mesh(radKontur, konturMat(.04))); halter.add(r);
    raeder.push({halter, r, vorne: z < 0});
  }
  const schatten = new T.Mesh(new T.CircleGeometry(1, 24), new T.MeshBasicMaterial({color: "#000", transparent: true, opacity: .32, depthWrite: false}));
  schatten.rotation.x = -Math.PI / 2; schatten.scale.set(1.25, 2.9, 1);
  const flamme = new T.Group();
  for (const s of [-.55, .55]) { const f = new T.Mesh(new T.ConeGeometry(.17, 1, 8).rotateX(Math.PI / 2), new T.MeshBasicMaterial({color: "#7fd3ff", transparent: true, opacity: .9})); f.position.set(s, .38, 3); flamme.add(f); }
  flamme.visible = false; karosse.add(flamme);
  // Schwebe-Ringe (Fähigkeit) und Geister-Hülle
  const ring = new T.Mesh(new T.TorusGeometry(1.4, .09, 6, 24).rotateX(Math.PI / 2), new T.MeshBasicMaterial({color: "#7fffd4", transparent: true, opacity: .8}));
  ring.position.y = .1; ring.visible = false; g.add(ring);
  return {g, raeder, schatten, flamme, ring, karosse, glas: [glas, heck]};
}

// ---------- Die Fahrerin: Voxel-Katze im passenden Fell ----------
const SKINS = {
  standard: {FELL: ["#8c8173", "#998d7d", "#7d7265", "#a39784", "#91877a"], STREIF: "#4d443c", WEISS: ["#f3eee6", "#e8e1d5", "#fbf7f0"], ROSA: "#f0a0ab", NASE: "#e5808f", AUGE: "#cfc75a", streifen: true},
  anton: {FELL: ["#a8865f", "#b39169", "#9a7a55", "#bd9b72", "#a38260", "#c4a67e"], STREIF: "#3b2d21", WEISS: ["#f1e9dc", "#e9dfcf", "#f7f1e6"], ROSA: "#eea5a8", NASE: "#d9787f", AUGE: "#8fb6d6", streifen: true},
  simba: {FELL: ["#e2aa6a", "#d99d5d", "#e9b77b", "#d0955a", "#edc28d", "#dca465"], STREIF: "#c07a3e", WEISS: ["#f8efe2", "#f2e6d4", "#fcf6ec"], ROSA: "#f2a5a8", NASE: "#e8908f", AUGE: "#bba64a", streifen: true},
  mochi: {FELL: ["#7f786f", "#8b847a", "#6f6960", "#958e83"], STREIF: "#3f3a35", WEISS: ["#f5f3ef", "#ecebe6", "#fbfaf7"], ROSA: "#f2a9b3", NASE: "#e7a1a9", AUGE: "#b9c35c", streifen: true, bicolor: true},
  rasiert: {FELL: ["#e5d8c8", "#ddd0bf", "#e9ddce", "#d9cbb9"], KOPF: ["#ecc99c", "#e3bb88", "#f1d4ab", "#dcb07a", "#e8c393"], STREIF: "#d4ad7e", WEISS: ["#f5efe7", "#efe8de", "#f9f4ee"], ROSA: "#f0a3a6", NASE: "#e8908f", AUGE: "#b7b25a", maehne: true},
  pissende: {FELL: ["#e6dac4", "#ede3d0", "#dfd2ba", "#e9ddc9"], STREIF: "#33251e", WEISS: ["#f1e9da", "#ece3d2", "#f4eee3"], PUNKT: ["#3b2b23", "#33251e", "#43322a", "#2d211b"], ROSA: "#7a564b", NASE: "#2a1d18", AUGE: "#7db7e8", punkte: true},
  mia: {FELL: ["#1f1a18", "#26201d", "#181412", "#2b2420"], FLECK: ["#7a4220", "#94532a", "#6b3a1d", "#a8652f"], STREIF: "#120e0c", WEISS: ["#f5f1ea", "#ebe6dd", "#fbf8f2"], ROSA: "#d79aa0", NASE: "#d9868a", AUGE: "#c8c047", flecken: true, dick: true},
  // Der Androgyne: graue Waschbär-Katze, dunkle Augenmaske, zerzauste Haare, dunkelblauer Pulli, graue Jogginghose, Ringelschwanz
  androgyn: {FELL: ["#c4c8cb", "#bcc0c4", "#cdd1d3", "#b5babe"], STREIF: "#2e2a28", WEISS: ["#e3e6e8", "#dcdfe1", "#eaeced"], ROSA: "#3b3431", NASE: "#1b1918", AUGE: "#7a4e2d",
    HAAR: ["#5b524d", "#4e4642", "#665c56", "#433c38"], MASKE: ["#34302d", "#2b2725", "#3b3633"], PULLI: ["#1f2a57", "#1b2550", "#24305f", "#18214a"], HOSE: ["#8c8a88", "#837f7d", "#959391", "#7a7775"], waschbaer: true}
};
const SKIN_NAMEN = {standard: "Die Katze", anton: "Anton", simba: "Simba", mochi: "Der Mochi", rasiert: "Der Rasierte", pissende: "Der Pissende", mia: "Mia", androgyn: "Der Androgyne", volvo: "Die Katze (im eigenen Volvo)"};
function fellTex(S, art) {
  return canvasTex(8, 8, (g, b, h) => {
    let s = art.length * 977 + 13; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    const px = (x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
    const pal = art === "kopf" && S.KOPF ? S.KOPF : art === "punkt" ? S.PUNKT : art === "pulli" ? S.PULLI : art === "haar" ? S.HAAR : art === "hose" ? S.HOSE : S.FELL;
    for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) px(x, y, pal[Math.floor(rnd() * pal.length)]);
    if (S.flecken && art !== "weiss") for (let i = 0; i < 18; i++) px(Math.floor(rnd() * b), Math.floor(rnd() * h), S.FLECK[i % S.FLECK.length]);
    if (S.streifen && art !== "weiss" && art !== "punkt") for (let y = 1; y < h; y += 3) for (let x = 0; x < b; x++) if ((x + y) % 5 < 3) px(x, y, S.STREIF);
    if (art === "weiss") { g.clearRect(0, 0, b, h); for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) px(x, y, S.WEISS[Math.floor(rnd() * S.WEISS.length)]); }
    if (art === "ring") { for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) px(x, y, (y >> 1) % 2 ? S.MASKE[(x + y) % S.MASKE.length] : ["#8f8b87", "#9a9692", "#85817d"][(x * 3 + y) % 3]); }
    if (art === "gesicht" && S.waschbaer) {   // Waschbär-Maske und Pony
      for (let y = 2; y < 6; y++) for (let x = 0; x < b; x++) if (!(y === 5 && (x === 3 || x === 4))) px(x, y, S.MASKE[Math.floor(rnd() * S.MASKE.length)]);
      for (let x = 0; x < b; x++) for (let y = 0; y < (x < 3 ? 2 : 1); y++) px(x, y, S.HAAR[Math.floor(rnd() * S.HAAR.length)]);
    }
    if (art === "gesicht") {   // Augen, Nase, Schnauze
      const auge = S.AUGE;
      for (const ax of [1, 5]) { px(ax, 3, auge); px(ax + 1, 3, auge); px(ax, 4, "#17120f"); px(ax + 1, 4, auge); px(ax + 1, 2, "#fff"); }
      px(3, 5, S.NASE); px(4, 5, S.NASE);
      for (const [x, y] of [[2, 6], [3, 6], [4, 6], [5, 6], [3, 7], [4, 7]]) px(x, y, S.punkte ? S.PUNKT[0] : S.WEISS[0]);
      if (S.punkte) for (const [x, y] of [[2, 4], [3, 4], [4, 4], [5, 4], [3, 3], [4, 3]]) px(x, y, S.PUNKT[1]);
    }
  }, [1, 1], true);
}
function katzeBauen(skinName, opt = {}) {
  const S = SKINS[skinName] || SKINS.standard, g = new T.Group();
  const m = art => new T.MeshToonMaterial({map: fellTex(S, art), gradientMap: stufen()});
  const kopfM = m("kopf"), fellM = m("fell"), weissM = m("weiss"), punktM = S.punkte ? m("punkt") : kopfM;
  const teil = (b, h, t, mats, x, y, z, eltern = g) => {
    const geo = new T.BoxGeometry(b, h, t), me = new T.Mesh(geo, mats); me.position.set(x, y, z); eltern.add(me);
    const k = new T.Mesh(glatteNormalen(geo), konturMat(.025)); me.add(k); return me;
  };
  const pulliM = S.waschbaer ? m("pulli") : null, haarM = S.waschbaer ? m("haar") : null;
  const koerper = S.waschbaer ? teil(.54, .56, .48, pulliM, 0, .3, 0) : teil(.5, .56, .46, [fellM, fellM, fellM, fellM, S.bicolor ? weissM : fellM, weissM], 0, .3, 0);
  if (S.waschbaer) teil(.2, .14, .04, weissM, 0, .52, -.245);   // Brustfell im Pulli-Ausschnitt
  if (S.dick) teil(.62, .36, .56, fellM, 0, .2, -.02);
  const kopf = new T.Group(); kopf.position.set(0, .72, -.04); g.add(kopf);
  teil(.64, .5, .5, [kopfM, kopfM, kopfM, kopfM, kopfM, m("gesicht")], 0, 0, 0, kopf);
  if (S.maehne) teil(.78, .62, .44, kopfM, 0, -.04, .08, kopf);
  if (S.waschbaer) {   // zerzauste Haare: Haube, Strähnen, Pony über einem Auge
    teil(.68, .12, .54, haarM, 0, .27, .02, kopf); teil(.2, .14, .22, haarM, -.12, .36, .04, kopf); teil(.22, .16, .2, haarM, .12, .37, .1, kopf); teil(.16, .12, .18, haarM, -.24, .32, .16, kopf);
    teil(.1, .28, .4, haarM, -.33, .1, .04, kopf); teil(.1, .24, .36, haarM, .33, .12, .06, kopf); teil(.26, .14, .06, haarM, -.12, .17, -.27, kopf); teil(.14, .1, .06, haarM, .1, .2, -.27, kopf);
  }
  const ohren = [];
  for (const s of [-1, 1]) {
    const ohr = new T.Group(); ohr.position.set(s * .2, .25, 0); kopf.add(ohr);
    teil(.16, .2, .1, S.punkte ? punktM : kopfM, 0, .08, 0, ohr); teil(.08, .1, .02, new T.MeshToonMaterial({color: S.ROSA, gradientMap: stufen()}), 0, .07, -.055, ohr);
    ohren.push(ohr);
  }
  const pfotenM = S.punkte ? punktM : S.waschbaer ? kopfM : weissM;
  const pfoten = [-1, 1].map(s => opt.sitzend ? teil(.13, .12, .24, pfotenM, s * .13, .06, -.27) : teil(.14, .12, .3, pfotenM, s * .17, .6, -.48));
  if (S.waschbaer && !opt.sitzend) for (const s of [-1, 1]) teil(.17, .14, .2, pulliM, s * .17, .58, -.3);   // Pulli-Ärmel bis ans Lenkrad
  // Fliegerbrille für den Fahrtwind (sitzt auf der Stirn)
  const brille = new T.Group(); brille.position.set(0, .17, -.2); if (!opt.sitzend && !S.waschbaer) kopf.add(brille);
  for (const s of [-1, 1]) teil(.18, .12, .06, new T.MeshToonMaterial({color: "#9fe0ff", gradientMap: stufen()}), s * .14, 0, -.06, brille);
  teil(.62, .05, .05, new T.MeshToonMaterial({color: "#5a3a28", gradientMap: stufen()}), 0, 0, -.04, brille);
  const schwanz = S.waschbaer ? teil(.17, .17, .56, m("ring"), 0, .28, .44) : teil(.1, .1, .5, S.punkte ? punktM : fellM, 0, .26, .42);
  g.userData = {kopf, ohren, pfoten, schwanz};
  return g;
}

// ---------- Arcade-Physik (Crazy-Taxi-Gefühl: viel Grip, lässiger Drift, große Sprünge) ----------
const P = {MAX: 38, BOOST_MAX: 52, MOTOR: 23, BREMSE: 36, RUECK: 13, GRIP: 9, DRIFT_GRIP: 1.25, LENK: 2.6, G: 27, R: 1.02, ABST: 1.45};
function autoNeu(x, z, th) { return {x, z, y: bodenY(x, z), th, vx: 0, vz: 0, vy: 0, om: 0, boden: true, luft: 0, sicher: {x, z, th}, sicherT: 0, boost: 0, boostCd: 0, drift: 0, lenkVis: 0, raddreh: 0, grind: null, wallrun: null, wandSperre: 0, grindSperre: 0, dives: 0, diveCd: 0, dive: 0, wand: null, gasSperre: false, bremsSperre: false, lp: 0, pv: 0}; }
// Dachhöhe an (x, z), wenn das Auto von oben kommt (Satteldach: First längs der Hausbreite)
function dachHoehe(b, lx, lz) {
  if (b.rampe?.bh) {   // Parkour-Kurve mit Steigung: Höhe über den Winkel um den Kurvenmittelpunkt (nahtlos über alle Stücke)
    const h = b.rampe.bh, wx = b.x + b.ax * lx + b.bx * lz - h.ox, wz = b.z + b.az * lx + b.bz * lz - h.oz, x = wx * h.c - wz * h.s, z = wx * h.s + wz * h.c;
    let w = Math.atan2(z - h.cz, x - h.cx) - h.a0; const soll = h.tm * h.da; w += Math.round((soll - w) / (2 * Math.PI)) * 2 * Math.PI;
    return h.y0 + h.dy * kl(w / h.da, 0, 1);
  }
  if (b.rampe) { const t = kl(.5 - lz / (2 * b.hz), 0, 1), r = b.rampe; return r.lo + (r.hi - r.lo) * (r.kurve !== 1 ? Math.pow(t, r.kurve) : t); }   // Parkour-Schanze: steigt nach vorn
  if (b.hf) {   // Wahrzeichen: gemessenes Höhenfeld (nächster Messpunkt)
    const i = Math.round(kl((lx / b.hx + 1) / 2, 0, 1) * (b.nu - 1)), j = Math.round(kl((lz / b.hz + 1) / 2, 0, 1) * (b.nv - 1));
    return b.hf[j * b.nu + i];
  }
  return b.wand + b.dach * (1 - Math.min(1, Math.abs(lz) / b.hz));
}
// ---------- Grind-Linien (Schienen, Oberleitung, Brückengeländer, Ufermauer) ----------
const GRIND = {linien: [], gitter: new Map(), Z: 16};
function grindLinie(pts, typ) {   // pts: [[x, z, y], ...]
  if (pts.length < 2) return; const L = {pts, cum: [0], typ, id: GRIND.linien.length};
  for (let i = 1; i < pts.length; i++) L.cum.push(L.cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  GRIND.linien.push(L);
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], Z = GRIND.Z;
    for (let gx = Math.floor(Math.min(ax, bx) / Z) - 0; gx <= Math.floor(Math.max(ax, bx) / Z); gx++)
      for (let gz = Math.floor(Math.min(az, bz) / Z); gz <= Math.floor(Math.max(az, bz) / Z); gz++) {
        const k = gx + "|" + gz; let l = GRIND.gitter.get(k); if (!l) GRIND.gitter.set(k, l = []); l.push(L.id, i);
      }
  }
}
function grindSuchen(x, z, y) {
  const Z = GRIND.Z, gx = Math.floor(x / Z), gz = Math.floor(z / Z); let best = null, bd = 3.3;
  for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
    const l = GRIND.gitter.get((gx + ox) + "|" + (gz + oz)); if (!l) continue;
    for (let k = 0; k < l.length; k += 2) {
      const L = GRIND.linien[l[k]], i = l[k + 1], [ax, az, ay] = L.pts[i], [bx, bz, by] = L.pts[i + 1], dx = bx - ax, dz = bz - az, ll = dx * dx + dz * dz || 1;
      const u = kl(((x - ax) * dx + (z - az) * dz) / ll, 0, 1), px = ax + dx * u, pz = az + dz * u, d = Math.hypot(x - px, z - pz), ly = ay + (by - ay) * u;
      if (d < bd && d < (L.eng ? 1.2 : L.weit ? 3.3 : 1.5) && y - ly > -.8 && y - ly < 1.6) { bd = d; best = {L, i, u, y: ly}; }
    }
  }
  return best;
}
function linienPunkt(L, s) {
  let lo = 0, hi = L.cum.length - 1; s = kl(s, 0, L.cum[hi]);
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L.cum[m] <= s) lo = m; else hi = m; }
  const [ax, az, ay] = L.pts[lo], [bx, bz, by] = L.pts[hi], seg = L.cum[hi] - L.cum[lo] || 1, f = (s - L.cum[lo]) / seg;
  return {x: ax + (bx - ax) * f, z: az + (bz - az) * f, y: ay + (by - ay) * f, dx: (bx - ax) / seg, dz: (bz - az) / seg};
}
function dachBei(x, z, yAuto) {
  let best = -Infinity;
  for (const code of kollNahe(x, z)) {
    if (code >= 1e6) continue; const b = KOLL.boxen[code]; if (b.wand == null) continue;
    const dx = x - b.x, dz = z - b.z, lx = dx * b.ax + dz * b.az, lz = dx * b.bx + dz * b.bz;
    if (Math.abs(lx) > b.hx + .2 || Math.abs(lz) > b.hz + .2) continue;
    const h = dachHoehe(b, lx, lz); if (yAuto >= h - 2.3 && h > best) best = h;   // passt zur Wand-Grenze (2,2 m): kein Spalt, in dem man ins Dach fällt
  }
  return best;
}
function dachBoxBei(x, z, yAuto) {
  let best = -1, bh = -Infinity;
  for (const code of kollNahe(x, z)) {
    if (code >= 1e6) continue; const b = KOLL.boxen[code]; if (b.wand == null) continue;
    const dx = x - b.x, dz = z - b.z, lx = dx * b.ax + dz * b.az, lz = dx * b.bx + dz * b.bz;
    if (Math.abs(lx) > b.hx + .2 || Math.abs(lz) > b.hz + .2) continue;
    const h = dachHoehe(b, lx, lz); if (yAuto >= h - 2.3 && h > bh) { bh = h; best = code; }
  }
  return best;
}
// Nächster Dachfirst in Verlängerung (Häuserreihe): parallel, auf Linie, ähnlich hoch, höchstens ~10 m Lücke.
// Keine Verbindung über Straßen, Wege oder Wasser und nicht, wenn ein anderes Gebäude dazwischen im Weg steht.
const FIRST_CACHE = new Map();
function firstNachbar(i, dir) {
  const key = i * 2 + (dir > 0 ? 1 : 0);
  if (FIRST_CACHE.has(key)) return FIRST_CACHE.get(key);
  const r = firstNachbarSuchen(i, dir); FIRST_CACHE.set(key, r); return r;
}
function firstNachbarSuchen(i, dir) {
  const b = KOLL.boxen[i], h = b.wand + b.dach, ex = b.x + b.ax * b.hx * dir, ez = b.z + b.az * b.hx * dir;
  for (let k = .5; k <= 10.5; k += 1) {
    const px = ex + b.ax * dir * k, pz = ez + b.az * dir * k;
    for (const code of kollNahe(px, pz)) {
      if (code >= 1e6 || code === i) continue; const c = KOLL.boxen[code];
      if (!(c.dach > 1.2) || Math.abs(c.ax * b.ax + c.az * b.az) < .88) continue;
      const dx = px - c.x, dz = pz - c.z, lx = dx * c.ax + dz * c.az, lz = dx * c.bx + dz * c.bz;
      if (Math.abs(lz) > 2.6 || Math.abs(lx) > c.hx + .6 || Math.abs(c.wand + c.dach - h) > 4.5) continue;
      const dir2 = Math.sign(c.ax * b.ax * dir + c.az * b.az * dir) || 1, s = kl(lx, -c.hx + .3, c.hx - .3);
      return lueckeFrei(i, code, ex, ez, h, c.x + c.ax * s, c.z + c.az * s, c.wand + c.dach) ? {i: code, s, dir: dir2} : null;
    }
  }
  return null;
}
function lueckeFrei(i, j, x0, z0, y0, x1, z1, y1) {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / .6));
  for (let k = 0; k <= n; k++) {
    const t = k / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t), y = lerp(y0, y1, t);
    if (MASKE) { const mi = Math.floor((x - MASKE.x0) / MASKE.PX), mk = Math.floor((z - MASKE.z0) / MASKE.PX);
      if (mi >= 0 && mk >= 0 && mi < MASKE.B && mk < MASKE.H) { const o = (mk * MASKE.B + mi) * 4; if (MASKE.daten[o] > 90 || MASKE.daten[o + 1] > 90 || MASKE.daten[o + 2] > 90) return false; } }
    if (wasserBei(x, z) != null) return false;
    for (const code of kollNahe(x, z)) {
      if (code >= 1e6 || code === i || code === j) continue; const c = KOLL.boxen[code];
      const dx = x - c.x, dz = z - c.z, lx = dx * c.ax + dz * c.az, lz = dx * c.bx + dz * c.bz;
      if (Math.abs(lx) > c.hx + .5 || Math.abs(lz) > c.hz + .5) continue;
      const top = c.wand != null ? dachHoehe(c, kl(lx, -c.hx, c.hx), kl(lz, -c.hz, c.hz)) : c.y1;
      if (top > y - 1.2) return false;
    }
  }
  return true;
}
// Steht an (x, z) in Höhe y etwas Festes im Weg? (Wände, Wahrzeichen, Mauern, Bäume, Requisiten, Katzenkissen); r = Radius des Prüflings
function hindernisBei(x, z, y, r = .3) {
  for (const c of kollNahe(x, z)) {
    if (c >= 1e6) { const k = KOLL.kreise[c % 1e6]; if (k.aus || k.zug || y > k.y1 || y + 1.8 < k.y0) continue; if (Math.hypot(x - k.x, z - k.z) < k.r + r) return true; continue; }
    const b = KOLL.boxen[c]; if (y > b.y1 || y + 1.8 < b.y0) continue;
    const dx = x - b.x, dz = z - b.z, lx = dx * b.ax + dz * b.az, lz = dx * b.bx + dz * b.bz;
    if (Math.abs(lx) < b.hx + r && Math.abs(lz) < b.hz + r) { if (b.wand != null && y > dachHoehe(b, kl(lx, -b.hx, b.hx), kl(lz, -b.hz, b.hz)) - .2) continue; return true; }
  }
  return false;
}
function hindernisWand(x, z, y) {   // nur Wände, Mauern und Baumstämme (für fliegende Requisiten)
  for (const c of kollNahe(x, z)) {
    if (c >= 1e6) { const k = KOLL.kreise[c % 1e6]; if (!k.baum || k.aus || y > k.y1) continue; if (Math.hypot(x - k.x, z - k.z) < k.r) return true; continue; }
    const b = KOLL.boxen[c]; if (y > b.y1 || y < b.y0) continue;
    const dx = x - b.x, dz = z - b.z, lx = dx * b.ax + dz * b.az, lz = dx * b.bx + dz * b.bz;
    if (Math.abs(lx) < b.hx && Math.abs(lz) < b.hz && !(b.wand != null && y > dachHoehe(b, lx, lz))) return true;
  }
  return false;
}
function bodenFuer(a, x, z) {
  let H = bodenY(x, z);
  if (a.y > H + 2) { const d = dachBei(x, z, a.y); if (d > H) H = d; }
  if (a.schweben > 0) { const wy = wasserBei(x, z); if (wy != null) H = Math.max(H, wy + .4); }
  return H;
}
function physikSchritt(a, ein, dt, ereignis, fx_ = {}) {
  // Grinden auf dem Dachfirst
  if (a.grind?.L) {   // Grind auf einer Linie
    const g = a.grind, L = g.L;
    if (ein.gas) g.v = Math.min(g.v + 12 * dt, 38);
    g.s += g.dir * g.v * dt; g.t += dt;
    const p = linienPunkt(L, g.s);
    a.x = p.x; a.z = p.z; a.y = p.y + .05; a.vx = p.dx * g.dir * g.v; a.vz = p.dz * g.dir * g.v; a.vy = 0; a.om = 0; a.lp = a.pv = 0; a.luft = 0;
    a.th = Math.atan2(-p.dx * g.dir, -p.dz * g.dir);
    if (g.s <= 0 || g.s >= L.cum[L.cum.length - 1]) {   // Ende der Linie: hochschießen
      a.grind = null; a.boden = false; a.vy = L.typ === "leitung" ? 16 : 14; a.lp = .4; a.pv = 0; a.saltoWeg = a.spinWeg = 0; a.sprungZahl = 1; a.grindSperre = .4;
      a.gasSperre = !!ein.gas; a.bremsSperre = !!ein.bremse; a.dives = 0; a.diveCd = 0; ereignis("grindEnde", g.t);
    }
    return;
  }
  if (a.wallrun) {   // seitlich an der Hauswand entlang
    const w = a.wallrun; w.t += dt;
    const ende = (vy, art) => {
      a.wallrun = null; a.boden = false; a.vx = w.tx * w.v + w.nx * 4; a.vz = w.tz * w.v + w.nz * 4; a.vy = Math.max(a.vy, vy);
      a.x += w.nx * .4; a.z += w.nz * .4; a.lp = a.pv = a.saltoWeg = a.spinWeg = 0; a.sprungZahl = 1; a.dives = 0; a.diveCd = 0; a.wandSperre = .35; ereignis(art, w.t);
    };
    if (!ein.lenk || w.t > 2.6) { ende(1, "wallrunEnde"); return; }
    if (ein.gas) w.v = Math.min(w.v + 8 * dt, 38);
    a.x += w.tx * w.v * dt; a.z += w.tz * w.v * dt; a.vy -= P.G * .2 * dt; a.y += a.vy * dt;
    a.vx = w.tx * w.v; a.vz = w.tz * w.v; a.th = Math.atan2(-w.tx, -w.tz); a.lp = a.pv = 0; a.om = 0; a.luft = 0;
    // Wand noch da? (Häuserzeilen: an der nächsten Wand weiterlaufen)
    const px = a.x - w.nx * 1.3, pz = a.z - w.nz * 1.3; let wand = null;
    for (const code of kollNahe(px, pz)) {
      if (code >= 1e6) continue; const b = KOLL.boxen[code]; if (b.wand == null || a.y > b.y1 || a.y < b.y0) continue;
      const dx = px - b.x, dz = pz - b.z, lx = dx * b.ax + dz * b.az, lz = dx * b.bx + dz * b.bz;
      if (Math.abs(lx) <= b.hx + .1 && Math.abs(lz) <= b.hz + .1 && a.y < dachHoehe(b, lx, lz) - .5) { wand = b; break; }
    }
    if (!wand) { ende(9, "wallrunEnde"); return; }
    const H = bodenY(a.x, a.z); if (a.y <= H) { a.wallrun = null; a.y = H; a.vy = 0; a.boden = true; a.seitLandung = 0; ereignis("wallrunEnde", w.t); }
    return;
  }
  if (a.grind) {
    const g = a.grind, b = KOLL.boxen[g.i];
    if (ein.gas) g.v = Math.min(g.v + 12 * dt, 36);
    if (g.hop) {   // Sprung zum nächsten First in der Häuserreihe (kurzer Bogen)
      const h = g.hop; h.t += dt; const f = Math.min(1, h.t / h.T);
      a.x = lerp(h.x0, h.x1, f); a.z = lerp(h.z0, h.z1, f); a.y = lerp(h.y0, h.y1, f) + Math.sin(f * Math.PI) * h.bogen;
      a.vx = (h.x1 - h.x0) / h.T; a.vz = (h.z1 - h.z0) / h.T; a.vy = 0; a.th = Math.atan2(-b.ax * g.dir, -b.az * g.dir); a.lp = a.pv = 0; a.luft = 0; g.t += dt;
      if (f >= 1) g.hop = null;
      return;
    }
    g.s += g.dir * g.v * dt; g.t += dt;
    a.x = b.x + b.ax * g.s; a.z = b.z + b.az * g.s; a.y = b.wand + b.dach + .05;
    a.vx = b.ax * g.dir * g.v; a.vz = b.az * g.dir * g.v; a.vy = 0; a.om = 0; a.th = Math.atan2(-b.ax * g.dir, -b.az * g.dir); a.lp = a.pv = 0; a.luft = 0;
    if (Math.abs(g.s) > b.hx + .2) {
      const n = firstNachbar(g.i, g.dir);
      if (n) {   // Häuserreihe: auf den nächsten First weitergrinden
        const b2 = KOLL.boxen[n.i], x1 = b2.x + b2.ax * n.s, z1 = b2.z + b2.az * n.s, y1 = b2.wand + b2.dach + .05, weg = Math.hypot(x1 - a.x, z1 - a.z);
        a.grind = {i: n.i, s: n.s, dir: n.dir, v: g.v, t: g.t, kette: (g.kette || 1) + 1, hop: weg > .8 ? {x0: a.x, y0: a.y, z0: a.z, x1, y1, z1, t: 0, T: Math.max(.12, weg / g.v), bogen: Math.min(2.2, .4 + weg * .18)} : null};
        ereignis("grindKette", a.grind.kette); return;
      }
      // Ende der Reihe: Boost nach oben wie nach der Wandfahrt
      a.grind = null; a.boden = false; a.vy = 20; a.vx *= .8; a.vz *= .8; a.lp = .5; a.pv = 0; a.saltoWeg = a.spinWeg = 0; a.sprungZahl = 1;
      a.gasSperre = !!ein.gas; a.bremsSperre = !!ein.bremse; a.dives = 0; a.diveCd = 0; ereignis("grindEnde", g.t, g.kette || 1);
    }
    return;
  }
  // Wandfahrt: mit gedrücktem W eine Hauswand hoch
  if (a.wand) {
    const w = a.wand;
    if (!ein.gas && !ein.bremse) {
      a.wand = null; a.x += w.nx * 1.4; a.z += w.nz * 1.4; a.vx = w.nx * 5; a.vz = w.nz * 5; a.vy = Math.min(a.vy, 1);
      a.boden = false; a.luft = 0; a.lp = 1.1; a.pv = 0; a.saltoWeg = a.spinWeg = 0; a.sprungZahl = 1; a.dives = 0; a.diveCd = 0; ereignis("wandab"); return;
    }
    a.vy = 17; a.y += a.vy * dt; a.vx = a.vz = 0; a.om = 0; a.luft = 0;
    if (a.y >= w.top - .1) {
      // oben angekommen: über die Kante hinaus in die Luft schießen, Nase noch oben, dann kippt der Volvo zurück aufs Dach
      a.wand = null; a.y = w.top + .3; a.x -= w.nx * .9; a.z -= w.nz * .9; a.vx = -w.nx * 3.2; a.vz = -w.nz * 3.2; a.vy = 21;
      a.boden = false; a.luft = 0; a.lp = Math.PI / 2; a.pv = -1.5; a.saltoWeg = a.spinWeg = 0; a.sprungZahl = 1; a.gasSperre = !!ein.gas; a.bremsSperre = !!ein.bremse; a.dives = 0; a.diveCd = 0;
      ereignis("wandoben", w.hoehe);
    }
    return;
  }
  let fx = -Math.sin(a.th), fz = -Math.cos(a.th), rx = Math.cos(a.th), rz = -Math.sin(a.th);
  let vF = a.vx * fx + a.vz * fz, vR = a.vx * rx + a.vz * rz;
  const schnell = Math.abs(vF), boost = a.boost > 0, MAX = P.MAX * (fx_.nitro ? 1.15 : 1), BMAX = P.BOOST_MAX * (fx_.nitro ? 1.12 : 1);
  if (a.boden) {
    const max = boost ? BMAX : MAX;
    if (ein.gas > 0 && vF < max) vF += P.MOTOR * ein.gas * (boost ? 1.7 : 1) * (fx_.nitro ? 1.12 : 1) * Math.max(.15, 1 - Math.max(0, vF) / max) * dt;
    if (ein.bremse > 0) { if (vF > .6) vF -= P.BREMSE * ein.bremse * dt; else vF = Math.max(-13, vF - P.RUECK * ein.bremse * dt); }
    if (!ein.gas && !ein.bremse) vF -= Math.sign(vF) * Math.min(Math.abs(vF), 2.6 * dt);
    vF -= vF * .07 * dt;
    if (ein.drift) vF -= Math.sign(vF) * Math.min(Math.abs(vF), 3.5 * dt);
    const grip = ein.drift ? P.DRIFT_GRIP : P.GRIP * (1 - .38 * kl(schnell / P.MAX, 0, 1));
    // Arcade-Trick: beim Rutschen geht der Schwung nicht verloren, sondern wird wieder nach vorne gelenkt
    const weg = vR * (1 - Math.exp(-grip * dt)), zurueck = Math.abs(weg) * (ein.drift ? .9 : .55);
    vR -= weg; if (vF >= 0) vF = Math.min(Math.max(vF, MAX * (boost ? 1.35 : 1)), vF + zurueck);
    const ziel = ein.lenk * P.LENK * kl(schnell / 5, 0, 1) * (1 - .42 * kl(schnell / P.MAX, 0, 1)) * (ein.drift ? 1.3 : 1) * (vF < -.5 ? -1 : 1);
    a.om += (ziel - a.om) * Math.min(1, 11 * dt);
    const hv = bodenFuer(a, a.x + fx * 1.5, a.z + fz * 1.5), hh = bodenFuer(a, a.x - fx * 1.5, a.z - fz * 1.5);   // Hangabtrieb
    vF -= P.G * .5 * kl((hv - hh) / 3, -.5, .5) * dt;
  } else {
    // In der Luft: A/D drehen, W/S Salto vor/zurück
    a.om += ((ein.lenk || 0) * 6.8 - a.om) * Math.min(1, (ein.lenk ? 9 : 3) * dt);
    if (!ein.gas) a.gasSperre = false; if (!ein.bremse) a.bremsSperre = false;   // schon vor dem Absprung gehalten? Erst loslassen
    const pz = (a.bremsSperre ? 0 : ein.bremse || 0) - (a.gasSperre ? 0 : ein.gas || 0);   // W = Salto vorwärts (Nase runter), S = rückwärts
    a.lp = a.lp || 0;
    let ziel = pz * 6.5;
    if (!pz) { const rest = a.lp - Math.round(a.lp / (2 * Math.PI)) * 2 * Math.PI; ziel = -rest * 3.2; }   // ohne Eingabe richtet sich der Volvo langsam auf
    a.pv = (a.pv || 0) + (ziel - (a.pv || 0)) * Math.min(1, (pz ? 4 : 3) * dt);
    a.lp += a.pv * dt; a.saltoWeg = (a.saltoWeg || 0) + a.pv * dt; a.spinWeg = (a.spinWeg || 0) + a.om * dt;
    a.vy -= P.G * (a.schweben > 0 ? .3 : 1) * dt;
  }
  a.vx = fx * vF + rx * vR; a.vz = fz * vF + rz * vR;
  a.th += a.om * dt;
  a.drift = a.boden && schnell > 11 && Math.abs(vR) > 3.2 ? Math.min(1, Math.abs(vR) / 9) : 0;
  const ax = a.x, az = a.z;
  a.x += a.vx * dt; a.z += a.vz * dt;
  // Kartenrand: zurückprallen
  if (!imFeld(a.x, a.z, 6)) { a.x = kl(a.x, G.x0 + 6, G.x1 - 6); a.z = kl(a.z, G.z0 + 6, G.z1 - 6); a.vx *= -.4; a.vz *= -.4; ereignis("crash", 10); }
  const H = bodenFuer(a, a.x, a.z);
  if (a.boden) {
    if (H - a.y > 1.1) { a.x = ax; a.z = az; const vn = Math.hypot(a.vx, a.vz); a.vx *= -.3; a.vz *= -.3; ereignis("crash", vn); }
    else {
      const vorher = a.y + a.vy * dt - .5 * P.G * dt * dt;
      if ((vorher > H + .06 && schnell > 9) || a.y - H > 1.2) {   // abheben (Kuppe) oder vom Dach fallen
        a.boden = false; if (a.y - H <= 1.2) { a.y = vorher; a.vy -= P.G * dt; } else a.vy = Math.min(a.vy, 0);
        a.luft = 0; a.lp = a.pv = a.saltoWeg = a.spinWeg = 0; a.sprungZahl = 0; a.gasSperre = !!ein.gas; a.bremsSperre = !!ein.bremse;
      }
      else { a.vy = kl((H - a.y) / dt, -30, 30); a.y = H; }
    }
  } else {
    a.y += a.vy * dt; a.luft += dt;
    if (a.vy <= 4 && !(a.grindSperre > 0)) {
      const g = grindSuchen(a.x, a.z, a.y);
      if (g) {
        const L = g.L, s = L.cum[g.i] + (L.cum[g.i + 1] - L.cum[g.i]) * g.u, [ax, az] = L.pts[g.i], [bx, bz] = L.pts[g.i + 1], l = Math.hypot(bx - ax, bz - az) || 1;
        const va = (a.vx * (bx - ax) + a.vz * (bz - az)) / l, fa = (-Math.sin(a.th) * (bx - ax) - Math.cos(a.th) * (bz - az)) / l, dir = Math.abs(va) > 2 ? Math.sign(va) : (Math.sign(fa) || 1);
        a.grind = {L, s, dir, v: Math.max(Math.abs(va), Math.hypot(a.vx, a.vz) * .7, 15), t: 0};
        a.vy = 0; a.luft = 0; a.lp = a.pv = a.saltoWeg = a.spinWeg = 0; a.sprungZahl = 0; a.dive = 0; ereignis("grind", 0, L.typ); return;
      }
    }
    if (a.y <= H) {
      a.aufprall = Math.max(a.aufprall || 0, -a.vy); a.y = H; const rest = (a.lp || 0) - Math.round((a.lp || 0) / (2 * Math.PI)) * 2 * Math.PI, gut = Math.abs(rest) < 1.15;
      const salti = Math.round(Math.abs(a.saltoWeg || 0) / (2 * Math.PI) - .2), drehs = Math.floor(Math.abs(a.spinWeg || 0) / (2 * Math.PI) + .12);
      const dc = gut && a.y > bodenY(a.x, a.z) + 2.5 ? dachBoxBei(a.x, a.z, a.y + .5) : -1, db = dc >= 0 ? KOLL.boxen[dc] : null;
      if (db && db.dach > 1.2) {   // auf einem spitzen Dach gelandet: auf den First springen und grinden
        const dx = a.x - db.x, dz = a.z - db.z, lx = kl(dx * db.ax + dz * db.az, -db.hx + .3, db.hx - .3), vax = a.vx * db.ax + a.vz * db.az;
        const fax = -Math.sin(a.th) * db.ax - Math.cos(a.th) * db.az, dir = Math.abs(vax) > 2 ? Math.sign(vax) : (Math.sign(fax) || 1);
        a.grind = {i: dc, s: lx, dir, v: Math.max(Math.abs(vax), Math.hypot(a.vx, a.vz) * .7, 16), t: 0};
        ereignis("grind", a.luft); a.vy = 0; a.luft = 0; a.lp = a.pv = a.saltoWeg = a.spinWeg = 0; a.sprungZahl = 0; a.dive = 0;
        return;
      }
      if (!gut) { a.vx *= .25; a.vz *= .25; ereignis("bruch", -a.vy); }
      else {
        if (drehs) { const fx2 = -Math.sin(a.th), fz2 = -Math.cos(a.th), v = a.vx * fx2 + a.vz * fz2, sp = Math.hypot(a.vx, a.vz) * .9 * (v < 0 ? -1 : 1); a.vx = fx2 * sp; a.vz = fz2 * sp; }   // nach Drehungen in Fahrtrichtung weiter
        ereignis("landung", a.luft, -a.vy, {salti: Math.max(0, salti), drehs, saltoRichtung: Math.sign(a.saltoWeg || 0)});
      }
      a.dive = 0; a.vy = 0; a.boden = true; a.luft = 0; a.lp = a.pv = a.saltoWeg = a.spinWeg = 0; a.om *= .3; a.sprungZahl = 0; a.seitLandung = 0;
    }
  }
  // Kollisionen: zwei Kreise (vorne/hinten) gegen Kästen und Kreise
  if (!(a.geist > 0)) {
    fx = -Math.sin(a.th); fz = -Math.cos(a.th);
    let hx_ = 0, hz_ = 0, hit = 0;   // Häuser: Stöße sammeln und einmal sauber abprallen
    for (const s of [1, -1]) {
      const cx = a.x + fx * P.ABST * s, cz = a.z + fz * P.ABST * s;
      for (const code of kollNahe(cx, cz)) {
        const typ = Math.floor(code / 1e6), idx = code % 1e6;
        let nx, nz, tief;
        if (typ === 0) {
          const b = KOLL.boxen[idx]; if (a.y + .6 < b.y0 || a.y > b.y1) continue;
          const dx = cx - b.x, dz = cz - b.z, lx = dx * b.ax + dz * b.az, lz = dx * b.bx + dz * b.bz;
          if (b.wand != null && a.y >= dachHoehe(b, lx, lz) - 2.2) continue;   // auf dem Dach (auch am Hang): keine Wand
          const qx = kl(lx, -b.hx, b.hx), qz = kl(lz, -b.hz, b.hz);
          if (Math.abs(lx) <= b.hx && Math.abs(lz) <= b.hz) {
            const px = b.hx - Math.abs(lx), pz = b.hz - Math.abs(lz);
            if (px < pz) { const sg = Math.sign(lx) || 1; nx = b.ax * sg; nz = b.az * sg; tief = px + P.R; }
            else { const sg = Math.sign(lz) || 1; nx = b.bx * sg; nz = b.bz * sg; tief = pz + P.R; }
          } else {
            const wx = b.x + b.ax * qx + b.bx * qz, wz = b.z + b.az * qx + b.bz * qz, d = Math.hypot(cx - wx, cz - wz);
            if (d >= P.R) continue; nx = (cx - wx) / (d || 1); nz = (cz - wz) / (d || 1); tief = P.R - d;
          }
        } else {
          const k = KOLL.kreise[idx]; if (k.aus || k.zug || a.y + .6 < k.y0 || a.y > k.y1) continue;
          const d = Math.hypot(cx - k.x, cz - k.z); if (d >= P.R + k.r) continue;
          if (k.baum && a.boost > 0 && Math.hypot(a.vx, a.vz) > 10) { ereignis("baum", k, Math.hypot(a.vx, a.vz)); continue; }
          if (k.prop != null) { ereignis("prop", k, Math.hypot(a.vx, a.vz)); if (Math.hypot(a.vx, a.vz) > 4) continue; }
          nx = (cx - k.x) / (d || 1); nz = (cz - k.z) / (d || 1); tief = P.R + k.r - d;
        }
        a.x += nx * tief; a.z += nz * tief;
        const vn = a.vx * nx + a.vz * nz;
        if (vn < 0) {
          if (fx_.panzer) { a.vx -= 1.0 * vn * nx; a.vz -= 1.0 * vn * nz; }   // gleitet ab, ohne Tempo zu verlieren
          else if (typ === 0) {
            const b = KOLL.boxen[idx], rest = (a.lp || 0) - Math.round((a.lp || 0) / (2 * Math.PI)) * 2 * Math.PI;
            const kurzGelandet = a.boden && (a.seitLandung ?? 9) < 1.0;   // gerade erst aufgekommen zählt noch als Sprung
            const ldx = cx + nx * tief - nx * .6 - b.x, ldz = cz + nz * tief - nz * .6 - b.z;
            const top = b.wand != null ? dachHoehe(b, kl(ldx * b.ax + ldz * b.az, -b.hx + .4, b.hx - .4), kl(ldx * b.bx + ldz * b.bz, -b.hz + .4, b.hz - .4)) : 0;
            const rein = -(fx * nx + fz * nz), frei = !(a.wandSperre > 0), vh = Math.hypot(a.vx, a.vz) || 1, vrein = -(a.vx * nx + a.vz * nz) / vh;
            if (frei && !a.boden && ein.lenk && b.wand != null && a.y < top - 1.2 && vrein < .8 && vh > 8 && rest > -1.2 && rest < 1.2) {   // Richtung nach Flugbahn (A/D dreht in der Luft)
              // schräg angeflogen + A/D: Wallrun an der Wand entlang
              let tx = -nz, tz = nx; if (a.vx * tx + a.vz * tz < 0) { tx = -tx; tz = -tz; }
              const v = Math.max(Math.abs(a.vx * tx + a.vz * tz), 17), wx = cx + nx * tief - nx * P.R, wz = cz + nz * tief - nz * P.R;
              a.x = wx + nx * 1.05; a.z = wz + nz * 1.05; a.th = Math.atan2(-tx, -tz);
              const rx = Math.cos(a.th), rz = -Math.sin(a.th), seite = nx * rx + nz * rz < 0 ? -1 : 1;
              a.wallrun = {nx, nz, tx, tz, v, t: 0, seite}; a.vy = Math.max(a.vy, 4); a.boden = false; ereignis("wallrun"); return;
            }
            if (frei && (!a.boden || kurzGelandet) && (ein.gas || ein.bremse) && b.wand != null && a.y < top - .8 && rein > .02 && rest > -1.7 && rest < 3.0) {
              // genau vor die Wand setzen (Räder ~20 cm vor der Mauer) – egal wie flach man angeflogen ist
              const wx = cx + nx * tief - nx * P.R, wz = cz + nz * tief - nz * P.R, dw = (a.x - wx) * nx + (a.z - wz) * nz;
              a.x += nx * (1.07 - dw); a.z += nz * (1.07 - dw); a.wand = {nx, nz, top, hoehe: top - a.y}; a.boden = false; a.th = Math.atan2(nx, nz); a.vy = 0; ereignis("wand"); return;
            }
            hx_ += nx; hz_ += nz; hit++; continue;
          }
          else { a.vx -= 1.25 * vn * nx; a.vz -= 1.25 * vn * nz; a.vx *= .92; a.vz *= .92; }
          a.om += (fx * nz - fz * nx) * vn * .04 * s; if (-vn > 4) ereignis("crash", -vn);
        }
      }
    }
    if (hit) {
      const l = Math.hypot(hx_, hz_) || 1, nx = hx_ / l, nz = hz_ / l, vn = a.vx * nx + a.vz * nz;
      if (vn < 0) {
        a.vx -= 1.75 * vn * nx; a.vz -= 1.75 * vn * nz; a.vx *= .96; a.vz *= .96;   // Häuser federn zurück wie Gummi
        if (!a.boden) a.vy = Math.max(a.vy, 3); a.om += (fx * nz - fz * nx) * vn * .03;
        if (-vn > 4) ereignis("boing", -vn);
      }
    }
  }
  // Wasser?
  if (!(a.schweben > 0)) {
    const wy = istWasser(a.x, a.z, a.y);
    if (wy != null) ereignis("wasser");
    const t = vr.welt?.teich; if (t && Math.hypot(a.x - t.x, a.z - t.z) < t.r - 1.5 && a.y < t.y + .5) ereignis("wasser");
  }
  a.sicherT -= dt;
  if (a.boden && a.sicherT <= 0 && wasserBei(a.x, a.z) == null && naechsteStrasse(a.x, a.z).rand < 0) { a.sicher = {x: a.x, z: a.z, th: a.th}; a.sicherT = 1; }
  a.boost = Math.max(0, a.boost - dt); a.boostCd = Math.max(0, a.boostCd - dt); a.seitLandung = (a.seitLandung ?? 9) + dt; a.grindSperre = Math.max(0, (a.grindSperre || 0) - dt); a.wandSperre = Math.max(0, (a.wandSperre || 0) - dt);
}

// ---------- Fähigkeiten der legendären Karten ----------
// aktiv = mit Q / ★-Knopf auslösen (Abklingzeit), passiv = wirkt die ganze Schicht
const FAEHIGKEITEN = {
  zeitsprung: {name: "Zeitsprung", icon: "⏪", aktiv: true, cd: 12, text: "Spult den Volvo 4 Sekunden zurück – perfekt nach einem Sturz in den Neckar."},
  schweben: {name: "Schwebeflug", icon: "🫧", aktiv: true, cd: 14, dauer: 4.5, text: "4,5 Sekunden schweben: leichte Sprünge, und du gleitest übers Wasser."},
  nitro: {name: "Turbo-Nitro", icon: "🔥", aktiv: false, text: "Mehr Höchstgeschwindigkeit, mehr Beschleunigung und der Boost lädt fast doppelt so schnell."},
  sprung: {name: "Dreifachsprung", icon: "🦘", aktiv: false, text: "Doppelsprung kann jeder – mit dieser Karte gibt es einen dritten Sprung in der Luft, und alle Sprünge gehen höher."},
  zeitlupe: {name: "Zeitlupe", icon: "🌀", aktiv: true, cd: 16, dauer: 4, text: "4 Sekunden Bullet-Time: Welt und Uhr laufen langsam, du nicht."},
  magnet: {name: "Fahrgast-Magnet", icon: "🧲", aktiv: false, text: "Fahrgäste steigen aus viel größerem Abstand und auch bei voller Fahrt ein und aus."},
  geist: {name: "Geisterfahrt", icon: "👻", aktiv: true, cd: 15, dauer: 5, text: "5 Sekunden durch Häuser, Bäume und Verkehr fahren."},
  charme: {name: "Charmeur", icon: "💋", aktiv: false, text: "Doppeltes Trinkgeld für jeden Trick."},
  puenktlich: {name: "Pünktlich", icon: "⏱️", aktiv: false, text: "Mehr Zeit pro Fahrt und +60 % Zeitbonus beim Abliefern."},
  panzer: {name: "Panzerung", icon: "🛡️", aktiv: false, text: "Zusammenstöße bremsen dich nicht mehr – andere Autos fliegen zur Seite."}
};
const KARTEN_FAEHIGKEIT = {
  "ORIG:katzeboden": "geist", "ORIG:katze gezeichnet": "charme", "ORIG:katzemundauf": "zeitlupe", "ORIG:memcloud": "nitro", "ORIG:panne": "panzer", "ORIG:katzeklein": "zeitsprung",
  "ORIG:simba2": "sprung", "ORIG:bonnie": "schweben", "ORIG:bienetouhou": "geist", "ORIG:wetterapp": "panzer", "ORIG:kahraman": "panzer", "ORIG:diehueterindesgartens": "magnet",
  "ORIG:dielissy": "charme", "ORIG:daslaufverhalten": "zeitlupe", "ORIG:dergoat": "nitro", "ORIG:dieblutigetat": "sprung", "ORIG:dereunuch": "puenktlich"
};
const TITEL_FAEHIGKEIT = [[/steins|haruhi|neo: the world|zeit/i, "zeitsprung"], [/bayonetta|clair obscur/i, "zeitlupe"], [/ratchet|spongebob/i, "schweben"], [/metal gear|hero academia|sonic/i, "nitro"],
  [/smash|jojo|shingeki|minecraft|mario/i, "sprung"], [/one piece|stardew/i, "magnet"], [/persona 4|megami|persona 3/i, "geist"], [/persona 5|yakuza/i, "charme"], [/dragon quest|final fantasy/i, "puenktlich"], [/kiwami|dark souls|elden/i, "panzer"]];
function faehigkeitFuer(karte) {
  if (KARTEN_FAEHIGKEIT[karte.id]) return KARTEN_FAEHIGKEIT[karte.id];
  for (const [re, f] of TITEL_FAEHIGKEIT) if (re.test(karte.titel || "")) return f;
  const n = [...String(karte.id)].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7), liste = Object.keys(FAEHIGKEITEN);
  return liste[n % liste.length];
}

// ---------- Spiel ----------
// Spielmodi: Schichtlänge in Sekunden (null = Freie Fahrt ohne Uhr)
const MODI = {
  arcade: {name: "Arcade", zeit: 60, icon: "⏱️", text: "Die klassische Schicht: 60 Sekunden, jede schnelle Fahrt bringt Extrazeit."},
  lang: {name: "Lange Schicht", zeit: 180, icon: "🌆", text: "3 Minuten Startzeit – genug für die weiten Fahrten nach WHO oder zur Morgenstelle."},
  marathon: {name: "Nachtschicht", zeit: 420, icon: "🌙", text: "7 Minuten Startzeit für richtig viele Fahrgäste am Stück."},
  frei: {name: "Freie Fahrt", zeit: null, icon: "🗺️", text: "Ohne Uhr: Tübingen erkunden, Sprünge suchen, Fahrgäste mitnehmen, wann du willst. Kein Sternenstaub."},
  parkour: {name: "Parkour", zeit: null, icon: "🏁", text: "Level hoch über Tübingen: schwebende Plattformen, Schanzen, Grind-Schienen, Surf-Rampen wie in den CS-Surf-Maps und LKW-Konvois wie in Clustertruck. 28 Level, Kurven, Pendel, Schiebewände und Bröselplatten – Katzen-Fähigkeiten gibt es nur in den Gimmick-Leveln. Medaillen bringen Sternenstaub."},
  kampf: {name: "Straßenkampf", zeit: null, icon: "🥊", text: "Zu Fuß als Katze durch Tübingen: Straßenschlägereien mit Kombos, drei Kampfstilen, Heat-Aktionen, Bossen und einem Skilltree. Am besten mit Controller (Xbox oder PlayStation). Der Volvo steht bereit – einsteigen mit △/Y oder F."},
  bossrush: {name: "Bossrush", zeit: null, icon: "👑", text: "Alle Bosse von Tübingen nacheinander auf dem Marktplatz – zum Schluss alle vier auf einmal. Zwischen den Runden gibt es nur ein bisschen Leben zurück. Die Zeit läuft, deine Bestzeit kommt in die weltweite Bestenliste."},
};
const ohneUhr = () => MODI[vr.modus]?.zeit == null;   // Freie Fahrt und Straßenkampf laufen ohne Uhr
const rekordKey = m => m === "arcade" ? "vrRekord" : "vrRekord_" + m;
const vr = {zustand: "laden", raf: 0, uhr: 0, ein: {gas: 0, bremse: 0, lenk: 0}};
const $ = s => document.querySelector(s);
const UEBERGABE = lsGet("vrUebergabe", null);
const ZIEL_NAMEN = ["Marktplatz", "Stiftskirche", "Schloss Hohentübingen", "Hölderlinturm", "Neckarinsel", "Hauptbahnhof", "Anlagensee", "Neue Aula", "Mensa Wilhelmstraße", "Morgenstelle",
  "Klinikum Schnarrenberg", "Waldhäuser-Ost", "Sternplatz", "Französisches Viertel", "Loretto", "Österberg", "Alter Botanischer Garten", "Lustnau", "Neckarmüller", "Alte Burse", "Uhlanddenkmal",
  "Kunsthalle", "Weststadt", "Clubhaus"];
const ZIEL_ARTIKEL = n => /^(Marktplatz|Hauptbahnhof|Anlagensee|Hölderlinturm|Österberg|Sternplatz|Neckarmüller|Clubhaus|Klinikum|Alter|Uhlanddenkmal|Lustnau|Loretto|Waldhäuser|Französisches|Schloss)/.test(n)
  ? (/^(Lustnau|Loretto|Waldhäuser-Ost)$/.test(n) ? "nach " : /^(Französisches|Schloss|Alter|Klinikum)/.test(n) ? "zum " : "zum ") : /^(Stiftskirche|Neckarinsel|Neue Aula|Mensa|Morgenstelle|Alte Burse|Kunsthalle|Weststadt)/.test(n) ? (n === "Weststadt" ? "in die " : "zur ") : "zu ";

// ----- Ton -----
const ton = {ctx: null};
function tonStart() {
  if (ton.ctx) { ton.ctx.resume?.(); return; }
  try {
    const ctx = ton.ctx = new (window.AudioContext || window.webkitAudioContext)();
    ton.haupt = ctx.createGain(); ton.haupt.gain.value = vr.stumm ? 0 : .45; ton.haupt.connect(ctx.destination);   // Gesamtlautstärke (M = stumm)
    ton.master = ctx.createGain(); ton.master.gain.value = lautWert("sound"); ton.master.connect(ton.haupt);         // alle Geräusche (Motor, Effekte) – eigener Regler
    ton.lp = ctx.createBiquadFilter(); ton.lp.type = "lowpass"; ton.lp.frequency.value = 600; ton.lp.connect(ton.master);
    ton.motor = ctx.createGain(); ton.motor.gain.value = 0; ton.motor.connect(ton.lp);
    ton.o1 = ctx.createOscillator(); ton.o1.type = "sawtooth"; ton.o1.connect(ton.motor); ton.o1.start();
    ton.o2 = ctx.createOscillator(); ton.o2.type = "square"; const g2 = ctx.createGain(); g2.gain.value = .35; ton.o2.connect(g2).connect(ton.motor); ton.o2.start();
    const len = ctx.sampleRate, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    ton.rauschen = buf;
    const q = ctx.createBufferSource(); q.buffer = buf; q.loop = true; const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1100; bp.Q.value = 2.5;
    ton.reifen = ctx.createGain(); ton.reifen.gain.value = 0; q.connect(bp).connect(ton.reifen).connect(ton.master); q.start();
  } catch { ton.ctx = null; }
  if (ton.ctx) musikSpielen(vr.zustand !== "laden");
}
function tonEffekt(art, staerke = 1) {
  const ctx = ton.ctx; if (!ctx || vr.stumm) return;
  const t = ctx.currentTime, g = ctx.createGain(); g.connect(ton.master);
  const rausch = (dauer, typ, freq, lautst) => { const q = ctx.createBufferSource(); q.buffer = ton.rauschen; const f = ctx.createBiquadFilter(); f.type = typ; f.frequency.value = freq; q.connect(f).connect(g); g.gain.setValueAtTime(lautst, t); g.gain.exponentialRampToValueAtTime(.001, t + dauer); q.start(t, Math.random()); q.stop(t + dauer); };
  const piep = (freq, start, dauer, typ = "sine", lautst = .25, bis) => { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = typ; o.frequency.setValueAtTime(freq, t + start); if (bis) o.frequency.exponentialRampToValueAtTime(bis, t + start + dauer); og.gain.setValueAtTime(lautst, t + start); og.gain.exponentialRampToValueAtTime(.001, t + start + dauer); o.connect(og).connect(ton.master); o.start(t + start); o.stop(t + start + dauer); };
  if (art === "crash") { rausch(.35, "lowpass", 500, Math.min(1, .25 + staerke * .05)); piep(70, 0, .25, "sine", .5); }
  else if (art === "kasse") { piep(1320, 0, .12); piep(1760, .08, .3); }
  else if (art === "hupe") { piep(392, 0, .35, "square", .12); piep(494, 0, .35, "square", .1); }
  else if (art === "platsch") rausch(.9, "lowpass", 900, .7);
  else if (art === "landung") { piep(60, 0, .2, "sine", .45); rausch(.18, "lowpass", 300, .3); }
  else if (art === "boost") rausch(.6, "highpass", 1800, .25);
  else if (art === "klong") { piep(520, 0, .25, "triangle", .2); piep(780, .02, .2, "triangle", .12); }
  else if (art === "einsteigen") { piep(660, 0, .12); piep(880, .1, .18); }
  else if (art === "flattern") rausch(.5, "bandpass", 2400, .12);
  else if (art === "miau") { piep(700, 0, .32, "triangle", .14, 1100); piep(1100, .3, .35, "triangle", .1, 600); }
  else if (art === "sprung") { piep(180 + staerke * 90, 0, .22, "square", .1, 520 + staerke * 160); rausch(.15, "highpass", 1500, .12); }
  else if (art === "grind") { rausch(.7, "highpass", 3200, .3); piep(1900, 0, .5, "sawtooth", .05, 1400); }
  else if (art === "knack") { piep(160, 0, .3, "sawtooth", .18, 60); rausch(.35, "bandpass", 1200, .3); }
  else if (art === "boing") { piep(140, 0, .35, "sine", .4, 420); piep(90, .02, .25, "triangle", .2, 260); }
  else if (art === "kraft") { piep(220, 0, .5, "sawtooth", .12, 880); rausch(.4, "highpass", 2500, .15); }
  // Straßenkampf
  else if (art === "schlag") { piep(150 + Math.random() * 40, 0, .1, "sine", .4, 70); rausch(.07, "lowpass", 1400, .35); }
  else if (art === "hart") { piep(110, 0, .2, "sine", .55, 45); rausch(.16, "lowpass", 900, .5); piep(320, 0, .06, "square", .06, 140); }
  else if (art === "wusch") rausch(.22, "bandpass", 1600 + Math.random() * 600, .22);
  else if (art === "ko") { piep(880, 0, .5, "triangle", .14, 440); piep(1320, .05, .45, "sine", .08, 660); rausch(.3, "lowpass", 600, .3); }
  else if (art === "heat") { piep(180, 0, .6, "sawtooth", .12, 1200); piep(360, .1, .5, "square", .05, 1800); rausch(.5, "highpass", 3000, .12); }
  else if (art === "geld") { for (let i = 0; i < 4; i++) piep(1500 + i * 220, i * .05, .08, "square", .05); }
}
function tonUpdate(a) {
  if (!ton.ctx) return;
  const v = Math.hypot(a.vx, a.vz), gang = Math.min(4, Math.floor(v / 10.5)), rpm = gang >= 4 ? Math.min(1, (v - 42) / 12 + .6) : (v % 10.5) / 10.5;
  const f = 48 + gang * 9 + rpm * 62 + (vr.ein.gas ? 8 : 0), t = ton.ctx.currentTime;
  ton.o1.frequency.setTargetAtTime(f, t, .05); ton.o2.frequency.setTargetAtTime(f * 1.505, t, .05);
  ton.lp.frequency.setTargetAtTime(380 + v * 22 + (vr.ein.gas ? 300 : 0), t, .08);
  const motorAn = lsGet("vrMotor", true);
  ton.motor.gain.setTargetAtTime(vr.fokus || !motorAn ? 0 : vr.zustand === "spiel" ? .2 : .05, t, .1);
  ton.reifen.gain.setTargetAtTime(vr.zustand === "spiel" && motorAn ? a.drift * .32 : 0, t, .05);
}
// Musik: taxi/musik.mp3 läuft in Dauerschleife (falls vorhanden)
const musik = {el: null, da: false};
// Lautstärke: zwei Regler (Musik, Geräusche), 0–1, gespeichert
const lautWert = art => kl(+lsGet(art === "musik" ? "vrLautMusik" : "vrLautSound", .8) || 0, 0, 1);
function lautAnwenden() {
  if (ton.master) ton.master.gain.value = lautWert("sound");
  if (musik.el) musik.el.volume = kl((vr.zustand === "spiel" ? .45 : .25) * lautWert("musik"), 0, 1);
  if (SM.gain && SM.an && ton.ctx) SM.gain.gain.setTargetAtTime((vr.zustand === "spiel" ? .55 : .32) * lautWert("musik"), ton.ctx.currentTime, .05);
}
function musikVorbereiten() {
  const el = musik.el = new Audio(`taxi/musik.mp3${V ? "?v=" + V : ""}`); el.loop = true; el.preload = "auto"; el.volume = .45;
  el.addEventListener("canplay", () => { musik.da = true; menueAktualisieren(); }, {once: true});
  el.addEventListener("error", () => { musik.da = false; menueAktualisieren(); }, {once: true});
}
function musikSpielen(an) {
  const aus = vr.stumm || !lsGet("vrMusik", true);
  if (musik.da && musik.el) { synthMusik(false); if (an && !aus) { musik.el.volume = kl((vr.zustand === "spiel" ? .45 : .25) * lautWert("musik"), 0, 1); musik.el.play().catch(() => {}); } else musik.el.pause(); return; }
  musik.el?.pause(); synthMusik(an && !aus);   // ohne eigene Datei: selbst erzeugte Arcade-Musik
}
// ----- Eigene Arcade-Musik (Web Audio, ohne Datei): Schlagzeug, Bass, Arpeggio und Melodie in Schleife -----
const SM = {an: false, timer: 0, next: 0, step: 0, gain: null};
const SM_AKKORDE = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];   // Am – F – C – G
const SM_B = [[50, 53, 57], [52, 55, 59], [53, 57, 60], [52, 56, 59]];             // Dm – Em – F – E
const SM_MELODIE = [[0, 7, 3], [3, 9, 2], [6, 12, 2], [8, 10, 2], [10, 7, 2], [12, 4, 4]];   // Schritt, Ton (Halbtöne über dem Grundton), Länge
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
function synthMusik(an) {
  if (!an) { if (SM.an) { SM.an = false; clearInterval(SM.timer); if (SM.gain && ton.ctx) SM.gain.gain.setTargetAtTime(0, ton.ctx.currentTime, .15); } return; }
  if (!ton.ctx) return;   // startet beim ersten Klick (Browser erlauben Ton erst nach einer Eingabe)
  const ctx = ton.ctx;
  if (!SM.gain) { SM.gain = ctx.createGain(); SM.gain.connect(ton.haupt); }
  SM.gain.gain.setTargetAtTime((vr.zustand === "spiel" ? .55 : .32) * lautWert("musik"), ctx.currentTime, .3);
  if (SM.an) return;
  SM.an = true; SM.next = ctx.currentTime + .08;
  SM.timer = setInterval(() => { while (SM.next < ctx.currentTime + .2) { smSchritt(SM.step, SM.next); SM.step++; SM.next += 60 / 132 / 4; } }, 40);
}
function smSchritt(i, t) {
  const ctx = ton.ctx, s = i % 16, takt = Math.floor(i / 16) % 12, teilB = takt >= 8, ak = (teilB ? SM_B : SM_AKKORDE)[takt % 4], g = SM.gain, d = 60 / 132 / 4;
  const ton1 = (freq, start, dauer, typ, laut, filter = 0) => { const o = ctx.createOscillator(), e = ctx.createGain(); o.type = typ; o.frequency.value = freq; let n = o;
    if (filter) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = filter; o.connect(f); n = f; }
    n.connect(e).connect(g); e.gain.setValueAtTime(0, start); e.gain.linearRampToValueAtTime(laut, start + .006); e.gain.exponentialRampToValueAtTime(.0008, start + dauer); o.start(start); o.stop(start + dauer + .02); };
  const rausch = (start, dauer, typ, freq, laut) => { const q = ctx.createBufferSource(), f = ctx.createBiquadFilter(), e = ctx.createGain(); q.buffer = ton.rauschen; f.type = typ; f.frequency.value = freq;
    q.connect(f).connect(e).connect(g); e.gain.setValueAtTime(laut, start); e.gain.exponentialRampToValueAtTime(.0008, start + dauer); q.start(start, Math.random() * .5); q.stop(start + dauer + .02); };
  // Schlagzeug
  if (s % 8 === 0 || (teilB && s === 10) || (!teilB && s === 14 && takt % 2)) { const o = ctx.createOscillator(), e = ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .12);
    o.connect(e).connect(g); e.gain.setValueAtTime(.9, t); e.gain.exponentialRampToValueAtTime(.001, t + .28); o.start(t); o.stop(t + .3); }
  if (s === 4 || s === 12) { rausch(t, .16, "bandpass", 1900, .45); ton1(190, t, .1, "triangle", .2); }
  if (takt % 4 === 3 && s >= 12 && !teilB) rausch(t, .1, "bandpass", 1400 - (s - 12) * 200, .3);   // kleiner Fill
  if (s % 2 === 0) rausch(t, s % 4 === 2 ? .05 : .03, "highpass", 7500, s % 4 === 2 ? .13 : .06);
  // Bass: Achtel mit Oktavsprüngen
  if (s % 2 === 0) { const n = ak[0] - 24 + (s === 6 || s === 14 ? 12 : 0) + (s === 10 && teilB ? 7 : 0); ton1(hz(n), t, d * 1.8, "sawtooth", .2, 750); }
  // Arpeggio
  ton1(hz(ak[s % 3] + 12 + (s >= 8 ? 12 : 0)), t, d * .9, "triangle", .045);
  // Melodie (Motiv, im B-Teil eine Quarte höher)
  for (const [st, n, l] of SM_MELODIE) if (st === s && (takt % 2 === 0 || st < 8)) {
    const f = hz(ak[0] + n + 12 + (teilB ? 5 : 0)); ton1(f, t, d * l * 1.1, "square", .055, 2600); ton1(f * 1.006, t, d * l * 1.1, "square", .03, 2600); }
}

// ----- Szene -----
function szeneBauen() {
  const s = vr.szene = new T.Scene();
  s.fog = new T.Fog("#ffdcb4", 150, 560);
  s.add(new T.HemisphereLight("#dff0ff", "#7d9a5c", 1.15));
  const sonne = vr.sonne = new T.DirectionalLight("#fff0d2", 2.35); sonne.position.set(...SONNE_DIR.map(v => v * 300)); s.add(sonne, sonne.target);
  sonne.shadow.mapSize.set(2048, 2048); Object.assign(sonne.shadow.camera, {left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 700}); sonne.shadow.bias = -.0012; sonne.shadow.normalBias = 1.1;
  vr.himmel = himmelBauen(s);
  vr.welt = weltBauen(s);
  vr.auto3d = volvoBauen(); s.add(vr.auto3d.g, vr.auto3d.schatten);
  fahrerSetzen(vr.fahrerSkin);
  // Zielpfeil über dem Auto
  const pb = new Bau(); pb.teil(new T.ConeGeometry(.8, 1.5, 4).rotateX(-Math.PI / 2), "#3ddc64", 0, 0, -1).box(.5, .3, 1.4, "#3ddc64", 0, 0, .3);
  vr.pfeil = pb.mesh(.06); vr.pfeil.visible = false; s.add(vr.pfeil);
  // Zielmarke: Lichtsäule + Ring
  const ziel = new T.Group();
  const saeule = new T.Mesh(new T.CylinderGeometry(5, 5, 80, 24, 1, true), new T.MeshBasicMaterial({color: "#3ddc64", transparent: true, opacity: .25, side: T.DoubleSide, depthWrite: false, fog: false}));
  saeule.position.y = 40; ziel.add(saeule);
  const ring = new T.Mesh(new T.RingGeometry(7.4, 9, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({color: "#3ddc64", transparent: true, opacity: .85, depthWrite: false}));
  ring.position.y = .4; ziel.add(ring); ziel.visible = false; s.add(ziel); vr.zielMarke = ziel;
  vr.kam = new T.PerspectiveCamera(68, 1, .3, 900);
  zieleVorbereiten(); katzenSetzen(); pfotenSetzen(); funkenBauen(); staubBauen(); fahrgastPunkteSammeln(); verkehrBauen(); requisitenBauen(); taubenBauen(); booteBauen();
  vr.konturen = []; s.traverse(o => { if (o.material?.type === "ShaderMaterial" && o.material.uniforms?.dicke) vr.konturen.push(o); });   // erst nach allen Bauteilen sammeln (Grafikstufe „Leicht“ blendet sie aus)
}
function fahrerSetzen(skin) {
  const m = vr.auto3d; if (!m) return;
  if (m.katze) m.katze.parent?.remove(m.katze);
  m.katze = katzeBauen(skin === "volvo" ? "standard" : skin); m.katze.position.set(-.4, .78, .1); m.katze.scale.setScalar(1.3); m.karosse.add(m.katze);   // federt mit der Karosserie
}
function zieleVorbereiten() {
  vr.ziele = [];
  for (const n of ZIEL_NAMEN) {
    const p = W.orte[n]; if (!p || !imFeld(p[0], p[1], 30)) continue;
    let best = null, bd = 1e9;
    for (const s of SEG.strasse) { if (s.k === 4 && n !== "Marktplatz") continue; const t = kl(((p[0] - s.ax) * s.dx + (p[1] - s.az) * s.dz) / s.L, 0, 1), x = s.ax + (s.bx - s.ax) * t, z = s.az + (s.bz - s.az) * t, d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; best = [x, z]; } }
    if (best && bd < 70) vr.ziele.push({n, x: best[0], z: best[1]});
  }
}
function fahrgastPunkteSammeln() {
  vr.fahrgastPunkte = [];
  const brueckeNah = (x, z) => W.bruecken.some(b => Math.hypot(x - (b.a[0] + b.b[0]) / 2, z - (b.a[1] + b.b[1]) / 2) < 22);
  for (const s of W.strassen) {
    if (s.k === 4 || laenge(s.p) < 25) continue;
    abtasten(s.p, 34).slice(1, -1).forEach(([x, z], i) => {
      const n = naechsteStrasse(x, z); if (!n.s) return;
      const sd = i % 2 ? 1 : -1, px = x - n.s.dz * sd * (s.w / 2 + 1.6), pz = z + n.s.dx * sd * (s.w / 2 + 1.6);
      if (!imFeld(px, pz, 25) || wasserBei(px, pz) != null || brueckeNah(px, pz) || naechsteStrasse(px, pz).rand < .5 || hindernisBei(px, pz, bodenY(px, pz), .8)) return;
      vr.fahrgastPunkte.push({x: px, z: pz});
    });
  }
}
// ----- Verkehr: Autos fahren auf den großen Straßen hin und her (eine Instanz-Gruppe) -----
function verkehrBauen() {
  vr.verkehr = [];
  const spurFrei = st => { for (const [x, z, tx, tz] of abtasten(st.p, 4).map((q, i, l) => { const r = l[Math.min(l.length - 1, i + 1)], o = l[Math.max(0, i - 1)], dx = r[0] - o[0], dz = r[1] - o[1], ll = Math.hypot(dx, dz) || 1; return [q[0], q[1], dx / ll, dz / ll]; }))
    for (const sd of [-1, 1]) { const px = x - tz * 2.8 * sd, pz = z + tx * 2.8 * sd; if (hindernisBei(px, pz, bodenY(px, pz), 1.1) || wasserBei(px, pz) != null) return false; } return true; };
  const wege = W.strassen.filter(s => s.k <= 2 && laenge(s.p) > 110 && spurFrei(s));
  const b = new Bau();
  b.box(1.8, .7, 4.2, "#ffffff", 0, .6, 0).box(1.6, .55, 2.1, "#253240", 0, 1.2, .2).box(1.5, .08, 2, "#ffffff", 0, 1.5, .2);
  for (const [x, z] of [[-.8, -1.3], [.8, -1.3], [-.8, 1.3], [.8, 1.3]]) b.teil(new T.CylinderGeometry(.32, .32, .24, 10).rotateZ(Math.PI / 2), "#1b1c1f", x, .32, z, 0, 0, 0, false);
  b.box(1.6, .15, .05, "#fff6c8", 0, .7, -2.11, 0, false);
  const ANZ = Math.min(34, wege.length * 2), FARBEN_V = ["#e74c3c", "#2e86de", "#f1c40f", "#27ae60", "#8e44ad", "#e67e22", "#34495e", "#ecf0f1", "#16a085", "#ff6b81"];
  vr.verkehrMesh = new T.InstancedMesh(b.geometrie(), toon("#ffffff", {vertexColors: true}), ANZ);
  vr.verkehrKontur = new T.InstancedMesh(b.konturGeometrie(), konturMat(.05), ANZ);
  vr.verkehrKontur.instanceMatrix = vr.verkehrMesh.instanceMatrix;
  vr.verkehrMesh.instanceMatrix.setUsage(T.DynamicDrawUsage); vr.verkehrMesh.frustumCulled = vr.verkehrKontur.frustumCulled = false;
  const c = new T.Color();
  // Nähe zur Innenstadt bevorzugen
  wege.sort((a, b) => Math.hypot(...a.p[a.p.length >> 1]) - Math.hypot(...b.p[b.p.length >> 1]));
  for (let i = 0; i < ANZ; i++) {
    const st = wege[i % Math.max(1, Math.min(wege.length, 22))], pkt = abtasten(st.p, 2);
    const nrm = pkt.map((q, j) => { const r = pkt[Math.min(pkt.length - 1, j + 1)], o = pkt[Math.max(0, j - 1)], dx = r[0] - o[0], dz = r[1] - o[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; });   // geglättete Querrichtung pro Punkt (kein Sprung an Knicken)
    vr.verkehrMesh.setColorAt(i, c.set(FARBEN_V[i % FARBEN_V.length]));
    const vorher = vr.verkehr.filter(m => m.st === st), dir = vorher.length ? (vorher.length % 2 ? -vorher[0].dir : vorher[0].dir) : zufall() < .5 ? 1 : -1;   // weitere Autos auf derselben Straße abwechselnd in Gegenrichtung
    vr.verkehr.push({st, pkt, nrm, i: Math.floor(zufall() * pkt.length), dir, spur: 2.8 * dir, vAkt: 0, v: 8 + zufall() * 6, pitch: 0, ox: 0, oz: 0, svx: 0, svz: 0, oy: 0, svy: 0, rot: 0, knapp: 0, getroffen: 0, x: 0, z: 0, th: 0});
  }
  vr.szene.add(vr.verkehrMesh, vr.verkehrKontur);
}
function verkehrUpdate(dt) {
  const o = vr.verkehrO ??= new T.Object3D();
  vr.verkehr.forEach((n, idx) => {
    // vor dem Wenden abbremsen, Abstand zum Vordermann in derselben Spur halten
    const rest = n.dir > 0 ? n.pkt.length - 1 - n.i : n.i; let vZiel = n.v * kl(rest / 7, .28, 1);
    for (const m of vr.verkehr) if (m !== n && m.st === n.st && m.dir === n.dir) { const vor = (m.i - n.i) * n.dir; if (vor > 0 && vor < 5.5) vZiel = Math.min(vZiel, (m.vAkt || 0) * (vor < 3 ? .3 : .9)); }
    n.vAkt = lerp(n.vAkt || 0, vZiel, Math.min(1, 2.2 * dt));
    n.i += n.dir * n.vAkt * dt / 2;
    if (n.i >= n.pkt.length - 1) { n.i = n.pkt.length - 1.001; n.dir = -1; } else if (n.i <= 0) { n.i = 0; n.dir = 1; }
    const k = Math.floor(n.i), t = n.i - k, [ax, az] = n.pkt[k], [bx, bz] = n.pkt[Math.min(k + 1, n.pkt.length - 1)];
    let tx = bx - ax, tz = bz - az; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    // Spurwechsel beim Wenden weich (sonst springt das Auto quer über die Straße)
    const spurAlt = n.spur; n.spur = lerp(n.spur, 2.8 * n.dir, Math.min(1, 1.5 * dt));
    n.svx *= Math.exp(-2.5 * dt); n.svz *= Math.exp(-2.5 * dt); n.ox = n.ox * Math.exp(-.8 * dt) + n.svx * dt; n.oz = n.oz * Math.exp(-.8 * dt) + n.svz * dt;
    n.svy -= 25 * dt; n.oy = Math.max(0, n.oy + n.svy * dt); if (n.oy === 0) n.svy = 0; n.rot *= Math.exp(-1.5 * dt);
    const n0 = n.nrm[k], n1 = n.nrm[Math.min(k + 1, n.nrm.length - 1)]; let qx = lerp(n0[0], n1[0], t), qz = lerp(n0[1], n1[1], t); const ql = Math.hypot(qx, qz) || 1; qx /= ql; qz /= ql;
    let x = lerp(ax, bx, t) + qx * n.spur + n.ox, z = lerp(az, bz, t) + qz * n.spur + n.oz;
    if ((n.ox || n.oz) && hindernisBei(x, z, bodenY(x, z) + n.oy, .9)) { n.ox -= n.svx * dt * 2; n.oz -= n.svz * dt * 2; n.svx *= -.3; n.svz *= -.3; x = lerp(ax, bx, t) + qx * n.spur + n.ox; z = lerp(az, bz, t) + qz * n.spur + n.oz; }   // weggeschubst: nicht in Häuser
    // Fahrtrichtung aus der Bewegung (inklusive Spurwechsel = Wendebogen)
    const mx = tx * n.dir * n.vAkt + qx * (n.spur - spurAlt) / Math.max(dt, 1e-4), mz = tz * n.dir * n.vAkt + qz * (n.spur - spurAlt) / Math.max(dt, 1e-4);
    if (Math.hypot(mx, mz) > .3) n.th += winkelDiff(n.th, Math.atan2(-mx, -mz)) * Math.min(1, 5 * dt);
    n.x = x; n.z = z;
    const fx = -Math.sin(n.th), fz = -Math.cos(n.th), y = bodenY(x, z);
    n.pitch = lerp(n.pitch || 0, Math.atan2(bodenY(x + fx * 1.8, z + fz * 1.8) - bodenY(x - fx * 1.8, z - fz * 1.8), 3.6), Math.min(1, 8 * dt));
    o.rotation.order = "YXZ"; o.position.set(x, y + n.oy, z); o.rotation.set(n.pitch + n.rot, n.th, n.rot * .6); o.updateMatrix(); vr.verkehrMesh.setMatrixAt(idx, o.matrix);
    n.knapp = Math.max(0, n.knapp - dt); n.getroffen = Math.max(0, n.getroffen - dt);
  });
  vr.verkehrMesh.instanceMatrix.needsUpdate = true;
}
// ----- Requisiten: Litfaßsäulen, Bänke, Mülleimer, Kübel, Laternen – fliegen weg -----
function requisitenBauen() {
  const formen = {
    saeule: b => b.zyl(.65, .65, 3, 12, "#ffffff", 0, 1.5, 0).zyl(.75, .75, .25, 12, "#3a3d44", 0, 3.1, 0),
    bank: b => b.box(1.9, .12, .65, "#ffffff", 0, .5, 0).box(1.9, .5, .1, "#ffffff", 0, .8, .3).box(.1, .5, .5, "#3a3d44", -.85, .25, 0).box(.1, .5, .5, "#3a3d44", .85, .25, 0),
    muell: b => b.zyl(.35, .3, .95, 10, "#ffffff", 0, .48, 0),
    kuebel: b => b.zyl(.55, .4, .7, 10, "#ffffff", 0, .35, 0).kugel(.55, "#4fae4f", 0, .95, 0, 1, .7, 1),
    laterne: b => b.zyl(.08, .12, 4.4, 6, "#3a3d44", 0, 2.2, 0).box(.5, .3, .5, "#ffe7a0", 0, 4.5, 0)
  };
  const FARB = {saeule: ["#e8a33d", "#d6573e", "#3f7fbf", "#5aa85a"], bank: ["#8b5a35"], muell: ["#3a7d44", "#e0662b"], kuebel: ["#c0643f"], laterne: ["#ffffff"]};
  const haeuserNah = new Set(); for (let i = 0; i < W.haeuser.length; i += 9) haeuserNah.add(Math.floor(W.haeuser[i] / 30) * 1000 + Math.floor(W.haeuser[i + 1] / 30));
  const liste = [];
  W.strassen.forEach((s, si) => {
    if (s.k > 3) return;
    abtasten(s.p, 38).slice(1, -1).forEach(([x, z], i) => {
      if (!haeuserNah.has(Math.floor(x / 30) * 1000 + Math.floor(z / 30))) return;
      const n = naechsteStrasse(x, z); if (!n.s) return;
      const sd = (si + i) % 2 ? 1 : -1, px = x - n.s.dz * sd * (s.w / 2 + .9), pz = z + n.s.dx * sd * (s.w / 2 + .9);
      if (wasserBei(px, pz) != null || naechsteStrasse(px, pz).rand < .3) return;
      liste.push({typ: wahlS(["saeule", "bank", "muell", "kuebel", "muell", "laterne", "laterne"]), x: px, z: pz, a: Math.atan2(-n.s.dz, n.s.dx)});
    });
  });
  liste.length = Math.min(liste.length, 1100);
  vr.props = [];
  const c = new T.Color(), o = new T.Object3D();
  for (const [name, bauen] of Object.entries(formen)) {
    const eigene = liste.filter(p => p.typ === name); if (!eigene.length) continue;
    const b = new Bau(); bauen(b);
    const m = new T.InstancedMesh(b.geometrie(), toon("#ffffff", {vertexColors: true}), eigene.length), km = new T.InstancedMesh(b.konturGeometrie(), konturMat(.035), eigene.length);
    km.instanceMatrix = m.instanceMatrix; m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    eigene.forEach((p, i) => {
      const y = bodenY(p.x, p.z);
      Object.assign(p, {mesh: m, i, y, x0: p.x, z0: p.z, y0: y, fliegt: false, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, dx: 0, dz: 0, weg: 0});
      p.koll = kollKreis(p.x, p.z, name === "laterne" ? .3 : .6, -50, y + 3, {prop: vr.props.length});
      o.position.set(p.x, y, p.z); o.rotation.set(0, p.a, 0); o.scale.setScalar(1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(wahlS(FARB[name])));
      vr.props.push(p);
    });
    m.computeBoundingSphere(); km.computeBoundingSphere(); m.frustumCulled = km.frustumCulled = false;
    vr.szene.add(m, km);
  }
}
function propTreffer(k, v) {
  const p = vr.props[k.prop]; if (!p || p.fliegt) return;
  const a = vr.auto; p.fliegt = true; p.weg = 0; k.aus = true;
  p.vx = a.vx * .85 + (Math.random() - .5) * 4; p.vz = a.vz * .85 + (Math.random() - .5) * 4; p.vy = 5 + v * .22; p.rx = (Math.random() - .5) * 10; p.rz = (Math.random() - .5) * 10;
  tonEffekt("klong"); vr.statistik.umgefahren++;
}
function propsUpdate(dt) {
  const o = new T.Object3D(), geaendert = new Set();
  for (const p of vr.props) {
    if (!p.fliegt && !(p.ein != null && p.ein < 1)) continue;
    p.weg += dt;
    if (p.weg < 3) {
      p.vy -= 22 * dt; p.dx += p.rx * dt; p.dz += p.rz * dt;
      const nx = p.x + p.vx * dt, nz = p.z + p.vz * dt;
      if (hindernisWand(nx, nz, p.y)) { p.vx *= -.35; p.vz *= -.35; p.rx *= .5; p.rz *= .5; } else { p.x = nx; p.z = nz; }
      p.y += p.vy * dt;
      const h = bodenY(p.x, p.z); if (p.y < h) { if (p.vy < -5) staubPuff(p.x, h + .2, p.z, 3, "#e9e1d2", .6, 2); p.y = h; p.vy *= -.35; p.vx *= .6; p.vz *= .6; p.rx *= .5; p.rz *= .5; }
      o.position.set(p.x, p.y, p.z); o.rotation.set(p.dx, p.a, p.dz); o.scale.setScalar(p.weg > 2.4 ? Math.max(.01, (3 - p.weg) / .6) : 1);
    } else if (p.weg > 25 && Math.hypot((vr.fokus || vr.auto).x - p.x0, (vr.fokus || vr.auto).z - p.z0) > 50 && !p.getragen) {
      p.fliegt = false; p.x = p.x0; p.z = p.z0; p.y = p.y0; p.dx = p.dz = 0; KOLL.kreise[p.koll].aus = false; p.ein = 0;
      o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.a, 0); o.scale.setScalar(.001);
    } else if (p.ein != null && p.ein < 1) {   // wieder aufgestellt: kurz aufploppen
      p.ein = Math.min(1, p.ein + dt / .35); o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.a, 0); o.scale.setScalar(Math.max(.001, sstep(0, 1, p.ein) * (1 + Math.sin(p.ein * Math.PI) * .2)));
    } else continue;
    o.updateMatrix(); p.mesh.setMatrixAt(p.i, o.matrix); geaendert.add(p.mesh);
  }
  for (const m of geaendert) m.instanceMatrix.needsUpdate = true;
}
// ----- Tauben auf den Plätzen -----
function taubenBauen() {
  const orte = ["Marktplatz", "Stiftskirche", "Hauptbahnhof", "Sternplatz", "Loretto", "Französisches Viertel", "Neue Aula", "Neckarinsel"].map(n => W.orte[n]).filter(Boolean);
  vr.tauben = [];
  for (const [cx, cz] of orte) for (let i = 0; i < 10; i++) {
    const a = zufall() * 7, r = 3 + zufall() * 6, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    vr.tauben.push({x0: x, z0: z, x, z, y: bodenY(x, z), th: zufall() * 7, fliegt: 0, vx: 0, vy: 0, vz: 0, phase: zufall() * 7});
  }
  vr.taubenMesh = new T.InstancedMesh(new T.BoxGeometry(.32, .3, .5).translate(0, .2, 0), toon("#8d95a3"), vr.tauben.length);
  vr.fluegelMesh = new T.InstancedMesh(new T.BoxGeometry(1.1, .05, .3), toon("#6f7887"), vr.tauben.length);
  vr.taubenMesh.instanceMatrix.setUsage(T.DynamicDrawUsage); vr.fluegelMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  vr.taubenMesh.frustumCulled = vr.fluegelMesh.frustumCulled = false;
  vr.szene.add(vr.taubenMesh, vr.fluegelMesh);
}
function taubenUpdate(dt, zeit) {
  const o = new T.Object3D(), a = vr.fokus || vr.auto, v = Math.hypot(a.vx || 0, a.vz || 0);
  let flatter = false;
  vr.tauben.forEach((t, i) => {
    if (!t.fliegt && v > 3 && Math.hypot(a.x - t.x, a.z - t.z) < 12) {
      t.fliegt = .001; const w = Math.atan2(t.z - a.z, t.x - a.x) + (Math.random() - .5); t.vx = Math.cos(w) * (5 + Math.random() * 4); t.vz = Math.sin(w) * (5 + Math.random() * 4); t.vy = 5 + Math.random() * 3; flatter = true;
    }
    if (t.fliegt) {
      t.fliegt += dt;
      if (hindernisWand(t.x + t.vx * .6, t.z + t.vz * .6, t.y)) { t.vy = Math.max(t.vy, 7); t.vx *= .9; t.vz *= .9; if (hindernisWand(t.x + t.vx * dt, t.z + t.vz * dt, t.y)) { t.vx = -t.vx; t.vz = -t.vz; } }   // vor Hauswänden steil hochziehen
      t.x += t.vx * dt; t.z += t.vz * dt; t.y += t.vy * dt; t.vy = Math.max(1.5, t.vy - 2 * dt); t.th += winkelDiff(t.th, Math.atan2(-t.vx, -t.vz)) * Math.min(1, 8 * dt);
      if (t.fliegt > 14 && Math.hypot(a.x - t.x0, a.z - t.z0) > 40) { t.fliegt = 0; t.x = t.x0; t.z = t.z0; t.y = bodenY(t.x, t.z); }
    } else { t.phase += dt; if (Math.sin(t.phase * 1.3 + i) > .97) t.th += (Math.random() - .5) * 2; }
    const pick = t.fliegt ? 0 : Math.max(0, Math.sin(t.phase * 6 + i)) * .5;
    o.position.set(t.x, t.y, t.z); o.rotation.set(pick, t.th, 0); o.scale.setScalar(t.fliegt > 10 ? Math.max(.01, 1 - (t.fliegt - 10) / 3) : 1); o.updateMatrix(); vr.taubenMesh.setMatrixAt(i, o.matrix);
    o.position.y = t.y + .28; o.rotation.set(0, t.th, t.fliegt ? Math.sin(zeit * 28 + i) * .7 : 0); o.scale.set(t.fliegt ? 1 : .45, 1, 1); o.updateMatrix(); vr.fluegelMesh.setMatrixAt(i, o.matrix);
  });
  vr.taubenMesh.instanceMatrix.needsUpdate = vr.fluegelMesh.instanceMatrix.needsUpdate = true;
  if (flatter) tonEffekt("flattern");
}
// ----- Stocherkähne auf dem Neckar -----
function booteBauen() {
  const [hx, hz] = W.orte["Hölderlinturm"];
  const fluss = W.fluesse.filter(f => f.w >= 9).map(f => ({f, d: Math.min(...f.p.map(([x, z]) => Math.hypot(x - hx, z - hz)))})).sort((a, b) => a.d - b.d)[0]?.f;
  vr.boote = [];
  if (!fluss) return;
  const pfad = abtasten(fluss.p, 2);
  // Brücken sperren den Fluss für die Kähne (sonst fahren sie durch die Brückendämme)
  const gesperrt = pfad.map(([x, z]) => W.bruecken.some(br => { const [ax, az] = br.a, [bx, bz] = br.b, ll = (bx - ax) ** 2 + (bz - az) ** 2 || 1, u = kl(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ll, 0, 1); return Math.hypot(x - ax - (bx - ax) * u, z - az - (bz - az) * u) < br.w / 2 + 6; }));
  let start = 0, bd = 1e9; pfad.forEach(([x, z], i) => { const d = Math.hypot(x - hx, z - hz); if (d < bd && !gesperrt[i]) { bd = d; start = i; } });
  let lo = start, hi = start; while (lo > 0 && !gesperrt[lo - 1]) lo--; while (hi < pfad.length - 1 && !gesperrt[hi + 1]) hi++;
  if (hi - lo < 12) return;
  for (let i = 0; i < 4; i++) {
    const b = new Bau();
    b.box(1.5, .45, 10, "#7a5233", 0, .22, 0).box(1.3, .1, 9.6, "#9b6b44", 0, .46, 0, 0, false);
    for (let k = 0; k < 3; k++) b.box(1.3, .3, .5, "#6b4a2e", 0, .6, -2.5 + k * 2.5, 0, false);
    for (let k = 0; k < 4; k++) b.kugel(.28, ["#e74c3c", "#3498db", "#f1c40f", "#9b59b6"][(k + i) % 4], (k % 2 - .5) * .7, .95, -3 + k * 1.8, 1, 1.2, 1);
    b.zyl(.25, .3, 1.2, 8, "#2c3e50", 0, 1.1, 4.2).kugel(.24, "#f1c9a5", 0, 1.95, 4.2).zyl(.04, .04, 5, 5, "#c8b28a", .3, 2.1, 4.4);
    const g = b.mesh(.04); vr.szene.add(g);
    vr.boote.push({g, pfad, lo: lo + 3, hi: hi - 3, pos: lo + 3 + zufall() * (hi - lo - 6), dir: i % 2 ? 1 : -1, v: 1.4 + zufall(), fy: fluss.y, phase: zufall() * 6, th: null, versatz: (i % 2 ? 1 : -1) * (.8 + zufall())});
  }
}
function booteUpdate(dt) {
  for (const b of vr.boote) {
    const rest = b.dir > 0 ? b.hi - b.pos : b.pos - b.lo;
    b.pos += b.dir * b.v * kl(rest / 4, .15, 1) * dt / 2;
    if (b.pos >= b.hi) { b.pos = b.hi; b.dir = -1; } else if (b.pos <= b.lo) { b.pos = b.lo; b.dir = 1; }
    const k = Math.floor(b.pos), [ax, az] = b.pfad[k], [bx, bz] = b.pfad[Math.min(k + 1, b.pfad.length - 1)], l = Math.hypot(bx - ax, bz - az) || 1;
    const x = lerp(ax, bx, b.pos - k) - (bz - az) / l * b.versatz, z = lerp(az, bz, b.pos - k) + (bx - ax) / l * b.versatz, wy = wasserBei(x, z) ?? bodenY(x, z);
    const ziel = Math.atan2(-(bx - ax) * b.dir, -(bz - az) * b.dir); b.th = b.th == null ? ziel : b.th + winkelDiff(b.th, ziel) * Math.min(1, 1.2 * dt);   // am Ende langsam wenden
    b.g.position.set(x, wy + .05 + Math.sin(vr.uhr * 1.5 + b.phase) * .06, z); b.g.rotation.set(Math.sin(vr.uhr * 1.1 + b.phase) * .025, b.th, Math.sin(vr.uhr * 1.3 + b.phase) * .03);
  }
}

// ----- Passanten: Szene-Typen, die auf den Gehwegen unterwegs sind und vor dem Taxi zur Seite springen -----
const PASSANTEN = {
  furry: {name: "Furry", gruppe: [1, 3], tempo: 1.4, saetze: ["UwU, fahr vorsichtig!", "Ich bin auf dem Weg zur Con!", "*wedelt mit dem Schwanz*", "Awoo!"]},
  punk: {name: "Punk", gruppe: [2, 4], tempo: 1.3, saetze: ["Anarchie im Taxi!", "Haste mal 'ne Mark?", "Oi! Oi! Oi!", "Wir sind die Neckarpunks!"]},
  emo: {name: "Emo", gruppe: [1, 2], tempo: 1.0, saetze: ["Niemand versteht mich …", "Mein Leben ist ein trauriges Lied.", "Es ist nicht nur eine Phase, Mama!", "*seufzt*"]},
  metal: {name: "Metal-Fan", gruppe: [2, 3], tempo: 1.3, saetze: ["Hörner hoch! \\m/", "Lauter!", "Der Volvo ist voll metal!", "Headbang-Pause!"]},
  glatze: {name: "Rechtsextremer", gruppe: [2, 3], tempo: 1.2, kein: true, saetze: ["Ey!", "Hä?", "…", "Wo is'n hier der Baumarkt?"]},
  jura: {name: "Jura-Student", gruppe: [2, 3], tempo: 1.5, saetze: ["Das ist nach StVO nicht zulässig!", "Ich verklage Sie … nach dem Examen.", "Papa zahlt das schon.", "Einspruch, Euer Ehren!"]},
  obdachlos: {name: "Obdachloser", gruppe: [1, 1], tempo: 0, sitzt: true, saetze: ["Frohe Weihnachten!", "Danke, schönen Abend noch!", "Pass auf dich auf!", "Gott segne dich."]},
  pirat: {name: "Pirat", gruppe: [2, 4], tempo: 1.2, saetze: ["Arrr, zum Neckar, Landratte!", "Wo ist mein Stocherkahn?", "Yo-ho-ho!", "Ein Fass Rum für Kabine drei!"]},
  lehramt: {name: "Lehramtsstudentin", gruppe: [2, 3], tempo: 1.4, klein: true, saetze: ["Ich muss noch Arbeitsblätter laminieren!", "Erstmal Kaffee.", "Das bespreche ich mit meiner Mentorin.", "Gruppenarbeit? Super!"]},
};
const PASSANT_GEWICHT = [["furry", 2], ["punk", 3], ["emo", 2], ["metal", 3], ["glatze", 1], ["jura", 3], ["obdachlos", 1], ["pirat", 2], ["lehramt", 4]];
function passantBauen(typ, kampf = false, saat = null) {
  // gleiche Saat = gleiches Aussehen (so sieht ein Passant als Gegner genauso aus wie vorher auf dem Gehweg)
  const saat0 = saat ?? Math.floor(Math.random() * 1e9); let sd = saat0 >>> 0; const zr = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296, wahl = l => l[Math.floor(zr() * l.length)];
  const b = new Bau(), haut = wahl(HAUT);
  // Beine (Glied 3/4, Drehpunkt Hüfte) und Arme (Glied 1/2, Drehpunkt Schulter) bewegen sich beim Gehen
  const bein = (s, farbe, schuh = "#2f3542", y0 = 0) => { b.gelenk(s < 0 ? 3 : 4, s * .13, y0 + .67, 0); b.box(.2, .62, .22, farbe, s * .13, y0 + .36, 0).box(.24, .14, .32, schuh, s * .13, y0 + .07, -.04); b.gelenk(0); };
  const beine = (farbe, schuh, y0) => { bein(-1, farbe, schuh, y0); bein(1, farbe, schuh, y0); };
  const arm = (s, farbe, hand = haut, y = 1.2) => { b.gelenk(s < 0 ? 1 : 2, s * .4, y + .3, 0); b.box(.15, .62, .16, farbe, s * .4, y, 0).box(.14, .14, .14, hand, s * .4, y - .36, 0); };
  const arme = (farbe, hand, y) => { arm(-1, farbe, hand, y); arm(1, farbe, hand, y); b.gelenk(0); };
  if (typ === "furry") {
    const fell = wahl(["#f08a24", "#4aa3df", "#9b6ad6", "#e85d9a", "#8bc34a"]), hell = "#fff3e0";
    beine(fell, hell); b.box(.66, .7, .4, fell, 0, 1.1, 0).box(.4, .5, .05, hell, 0, 1.08, -.21); arme(fell, hell);
    b.box(.62, .56, .56, fell, 0, 1.78, 0).box(.36, .24, .26, hell, 0, 1.66, -.36).box(.12, .09, .06, "#222", 0, 1.74, -.5);
    for (const s of [-1, 1]) b.teil(new T.ConeGeometry(.13, .34, 4), fell, s * .2, 2.16, 0).box(.1, .1, .05, "#111", s * .14, 1.86, -.29, 0, false);
    b.box(.16, .16, .62, fell, 0, .95, .44).box(.16, .16, .2, hell, 0, .95, .78);
  } else if (typ === "punk") {
    const kamm = wahl(["#3ddc64", "#ff3fa4", "#ff5a1f", "#2fb8ff"]);
    beine("#3a4a6b", "#111"); b.box(.62, .68, .38, "#1b1b1f", 0, 1.08, 0); arme("#1b1b1f");
    for (let i = 0; i < 6; i++) b.box(.06, .06, .06, "#d9d9d9", -.22 + i * .09, 1.3, -.2, 0, false);
    b.box(.44, .46, .44, haut, 0, 1.68, 0); for (let i = 0; i < 5; i++) b.box(.08, .34, .1, kamm, 0, 2.02, -.18 + i * .09);
    b.box(.06, .06, .06, "#d9d9d9", .12, 1.6, -.23, 0, false);
  } else if (typ === "emo") {
    beine("#1a1a1a", "#1a1a1a"); b.box(.56, .66, .34, "#141418", 0, 1.08, 0);
    for (const s of [-1, 1]) { arm(s, "#141418", "#f3e6e0"); for (let i = 0; i < 4; i++) b.box(.17, .08, .18, i % 2 ? "#e2184b" : "#141418", s * .4, .95 + i * .14, 0); }
    b.gelenk(0); b.box(.42, .46, .42, "#f3e6e0", 0, 1.68, 0).box(.48, .2, .48, "#0d0d10", 0, 1.96, 0).box(.32, .3, .08, "#0d0d10", -.1, 1.76, -.24);
  } else if (typ === "metal") {
    beine("#2b4a7a", "#1a1a1a"); b.box(.66, .7, .4, "#141414", 0, 1.1, 0).box(.7, .58, .42, "#4a6fa5", 0, 1.16, .02);
    for (const [x, y, c] of [[-.18, 1.25, "#c0392b"], [.18, 1.05, "#f1c40f"], [.05, 1.35, "#ecf0f1"]]) b.box(.16, .14, .04, c, x, y, .24, 0, false);
    arme("#141414"); b.box(.42, .46, .42, haut, 0, 1.7, 0).box(.5, .62, .2, "#3b2a1e", 0, 1.62, .2).box(.24, .2, .1, "#3b2a1e", 0, 1.5, -.22);
  } else if (typ === "glatze") {
    for (const s of [-1, 1]) { bein(s, "#6d7f9c", "#141414"); b.gelenk(s < 0 ? 3 : 4, s * .13, .67, 0); b.box(.36, .2, .3, "#141414", s * .13, .2, -.02); }
    b.gelenk(0); b.box(.7, .66, .44, "#3f5232", 0, 1.08, 0); arme("#3f5232"); b.box(.44, .46, .44, haut, 0, 1.68, 0);
  } else if (typ === "jura") {
    beine("#c9b48a", "#6b4426"); b.box(.6, .66, .36, "#f4f6fb", 0, 1.08, 0).box(.64, .14, .4, wahl(["#2e5c8a", "#9b2335", "#2e7d4f"]), 0, 1.34, .02);
    arm(-1, "#f4f6fb"); arm(1, "#f4f6fb"); b.box(.1, .4, .34, "#b03030", .5, .92, 0); b.gelenk(0);   // Gesetzbuch in der Hand
    b.box(.44, .46, .44, haut, 0, 1.68, 0).box(.46, .14, .46, "#6b4426", 0, 1.94, .02);
  } else if (typ === "obdachlos") {
    b.box(1.1, .3, .7, "#5d6b4a", 0, .15, 0).box(.62, .6, .44, "#6a5a42", 0, .7, 0); arme("#6a5a42", haut, .7);
    b.box(.44, .44, .44, haut, 0, 1.22, 0).box(.46, .2, .46, "#a33a2a", 0, 1.48, 0).box(.32, .22, .12, "#8a8a8a", 0, 1.08, -.2);
    b.zyl(.12, .1, .1, 8, "#c9a24a", -.5, .35, -.3);   // Becher
    b.box(.5, .3, .25, "#c8a06a", .7, .25, .2).box(.2, .22, .22, "#c8a06a", .9, .45, .2);   // Hund
  } else if (typ === "pirat") {
    b.gelenk(3, -.13, .67, 0); b.box(.2, .62, .22, "#2c2c34", -.13, .36, 0).box(.24, .14, .32, "#3b2a1e", -.13, .07, -.04);
    b.gelenk(4, .13, .67, 0); b.box(.2, .2, .22, "#2c2c34", .13, .57, 0).zyl(.06, .05, .5, 6, "#8b5a2b", .13, .25, 0); b.gelenk(0);   // Holzbein
    b.box(.62, .66, .38, "#f4f4f4", 0, 1.08, 0); for (let i = 0; i < 3; i++) b.box(.64, .07, .4, "#c0392b", 0, .9 + i * .18, 0, 0, false);
    b.box(.66, .12, .42, "#c0392b", 0, .78, 0); arme("#f4f4f4"); b.box(.44, .46, .44, haut, 0, 1.68, 0).box(.12, .1, .05, "#111", -.1, 1.72, -.23, 0, false);
    b.teil(new T.CylinderGeometry(.42, .46, .2, 3), "#1d1d1d", 0, 2.0, 0).box(.18, .18, .18, "#2ecc71", .3, 1.62, .04).box(.08, .08, .1, "#f1c40f", .3, 1.62, -.08);   // Dreispitz, Papagei
  } else if (typ === "lehramt") {
    beine(wahl(["#2c3e50", "#7a5a8a", "#3b5b3b"]), "#f2f2f2"); const pulli = wahl(["#e8c4a0", "#b5d3c9", "#f2b8c6", "#d9c27a"]); b.box(.6, .66, .38, pulli, 0, 1.08, 0);
    b.box(.66, .16, .44, wahl(["#c0392b", "#e67e22", "#8e44ad"]), 0, 1.4, 0); b.box(.34, .44, .06, "#e6dcc2", .2, .98, .22);   // Schal, Jutebeutel am Rücken
    arm(-1, pulli); b.zyl(.07, .06, .18, 8, "#f5f5f5", -.4, .8, -.1); arm(1, pulli); b.gelenk(0);   // Kaffeebecher in der Hand
    const haar = wahl(["#6b4426", "#2d1e14", "#d9b26a"]); b.box(.42, .46, .42, haut, 0, 1.68, 0).box(.48, .5, .3, haar, 0, 1.66, .14).box(.48, .12, .48, haar, 0, 1.92, 0);
  }
  const g = kampf ? b.kampfFigur(.035, .7) : b.figur(.035); g.userData.basis = PASSANTEN[typ].klein ? .8 : 1; g.userData.saat = saat0; g.scale.setScalar(g.userData.basis);
  schattenWerfen(g);
  if (g.userData.kontur) g.userData.kontur.visible = (GRAFIK[vr.grafik] || GRAFIK.mittel).kontur;
  return g;
}
function schattenWerfen(g) { if (vr.sonne?.castShadow) g.traverse(o => { if (o.isMesh && !o.material.isShaderMaterial && !o.material.isMeshBasicMaterial) o.castShadow = true; }); }
// Ist die Stelle gerade im Bild? (dort sollen keine Figuren aus dem Nichts auftauchen)
function imBlick(x, z, weit = 140) {
  const k = vr.kam; if (!k) return false; const dx = x - k.position.x, dz = z - k.position.z, d = Math.hypot(dx, dz); if (d > weit) return false;
  const v = vr.kamVorne ??= new T.Vector3(); k.getWorldDirection(v); const l = Math.hypot(v.x, v.z) || 1;
  return (dx * v.x + dz * v.z) / (d * l) > Math.cos(Math.min(1.3, k.fov * Math.PI / 180 * Math.max(1, k.aspect) * .62));
}
// Gehweg-Führung: an Straßen auf dem Bürgersteig, auf Fußwegen in der Mitte; dreht vor Hindernissen und Wasser um
function gehwegZiel(x, z) {
  const n = naechsteStrasse(x, z), s = n.s; if (!s) return null;
  const qx = s.ax + (s.bx - s.ax) * n.t, qz = s.az + (s.bz - s.az) * n.t, ux = -s.dz, uz = s.dx, quer = (x - qx) * ux + (z - qz) * uz, seite = quer >= 0 ? 1 : -1;
  let soll = s.k <= 3 && s.w >= 6 ? s.w / 2 + 1.6 : 0;
  if (soll && wasserBei(qx + ux * seite * soll, qz + uz * seite * soll) != null) soll = Math.max(0, s.w / 2 - .6);   // auf Brücken innerhalb des Geländers
  const entlang = (x - s.ax) * s.dx + (z - s.az) * s.dz, ueber = entlang < 0 ? -entlang : entlang > s.L ? entlang - s.L : 0, aus = entlang < 0 ? -1 : 1;   // hinter einem Sackgassen-Ende?
  return {s, fehler: soll * seite - quer, ux, uz, seite, weg: Math.abs(quer) - soll, ueber, ax: s.dx * aus, az: s.dz * aus};
}
function passantenUpdate(dt) {
  vr.passanten ??= [];
  const a = vr.fokus || vr.auto, zuFuss = !!vr.fokus, v = Math.hypot(a.vx || 0, a.vz || 0);
  // neue Gruppen auf Gehwegen – außer Sichtweite, damit niemand vor der Kamera auftaucht
  if (vr.passanten.length < 34 && Math.random() < dt * 3) {
    for (let versuch = 0; versuch < 8; versuch++) {
      const w = Math.random() * Math.PI * 2, r = 70 + Math.random() * 110, px = a.x + Math.cos(w) * r, pz = a.z + Math.sin(w) * r;
      if (!imFeld(px, pz, 20) || imBlick(px, pz, 150)) continue;
      const z0 = gehwegZiel(px, pz); if (!z0 || z0.s.k > 4 || Math.abs(z0.fehler) > 8) continue;
      const s = z0.s, bx = px + z0.ux * z0.fehler, bz = pz + z0.uz * z0.fehler, by = bodenY(bx, bz);
      if (wasserBei(bx, bz) != null || hindernisBei(bx, bz, by, .5)) continue;
      let typ = gewichtet(PASSANT_GEWICHT); if (typ === "pirat" && Math.random() < .5 && !SEG.fluss.some(f => Math.hypot(f.ax - bx, f.az - bz) < 120)) typ = "punk";
      const def = PASSANTEN[typ], anz = def.gruppe[0] + Math.floor(Math.random() * (def.gruppe[1] - def.gruppe[0] + 1)), dir = Math.random() < .5 ? 1 : -1, tempo = def.tempo * (.85 + Math.random() * .3);   // eine Gruppe geht im gleichen Tempo
      for (let i = 0; i < anz; i++) {
        const x = bx + s.dx * (i - anz / 2) * 1.1 + (Math.random() - .5) * .4, z = bz + s.dz * (i - anz / 2) * 1.1 + (Math.random() - .5) * .4, y = bodenY(x, z);
        if (wasserBei(x, z) != null || hindernisBei(x, z, y, .35)) continue;
        const g = passantBauen(typ); g.position.set(x, y, z); g.scale.setScalar(.001); vr.szene.add(g);
        const th = def.sitzt ? Math.atan2(z0.seite * z0.ux, z0.seite * z0.uz) : Math.atan2(-s.dx * dir, -s.dz * dir);   // Sitzende schauen auf die Straße
        vr.passanten.push({typ, g, x, z, th, tempo, phase: Math.random() * 6, sprung: 0, vy: 0, y: 0, rot: 0, svx: 0, svz: 0, wende: 0, wendeN: 0, lauf: 0, ein: 0, weg: 0, winken: 0});
      }
      break;
    }
  }
  vr.passantRuf = Math.max(0, (vr.passantRuf || 0) - dt);
  for (const p of vr.passanten) {
    const def = PASSANTEN[p.typ], dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz), boden = bodenY(p.x, p.z), u = p.g.userData.glied;
    let geht = 0;
    // Taxi kommt schnell näher: zur Seite hechten (Crazy-Taxi-Stil)
    if (!zuFuss && !p.sprung && !p.weg && d < 7.5 && v > 6 && Math.abs(a.y - boden) < 3) {
      const ux = -a.vz / v, uz = a.vx / v, sd = (dx * ux + dz * uz) >= 0 ? 1 : -1;
      p.sprung = 1.1; p.vy = 5.5; p.svx = ux * sd * 6.5; p.svz = uz * sd * 6.5; p.rot = 0; p.th = Math.atan2(-p.svx, -p.svz);
      if (vr.passantRuf <= 0) { vr.passantRuf = 2.5; sprechblase(`${def.name}: „${wahl(["Hey!", "Woah!", "Pass doch auf!", "Uff!", "Spinnst du?!"])}“`); }
      if (vr.zustand === "spiel") trick("KNAPP VORBEI", 1);
    }
    if (p.sprung > 0) {
      p.sprung -= dt; p.vy -= 18 * dt; p.y = Math.max(0, p.y + p.vy * dt); p.rot += dt * 9;
      const nx = p.x + p.svx * dt, nz = p.z + p.svz * dt;
      if (hindernisBei(nx, nz, bodenY(nx, nz) + p.y, .3) || wasserBei(nx, nz) != null) { p.svx = p.svz = 0; } else { p.x = nx; p.z = nz; }
      if (p.sprung <= 0) { p.y = 0; p.rot = 0; p.sprung = 0; staubPuff(p.x, bodenY(p.x, p.z) + .2, p.z, 4, "#e9e1d2", .6, 2); }
    } else if (!def.sitzt && !p.weg) {
      // langsames Taxi: Platz machen statt durchgefahren zu werden
      if (!zuFuss && d < 2.9 && v > .5) { const l = d || 1, nx = a.x + dx / l * 2.9, nz = a.z + dz / l * 2.9; if (!hindernisBei(nx, nz, bodenY(nx, nz), .3)) { p.x = nx; p.z = nz; } }
      const fl = vr.fluchtVon, fd = fl ? Math.hypot(p.x - fl.x, p.z - fl.z) : 1e9;
      if (fl && fd < 34) {   // Schlägerei in der Nähe: wegrennen
        let zi = Math.atan2(-(p.x - fl.x), -(p.z - fl.z));   // Blickrichtung weg von der Schlägerei
        for (const dw of [0, .8, -.8, 1.6, -1.6]) { const w = zi + dw, nx = p.x - Math.sin(w) * .9, nz = p.z - Math.cos(w) * .9; if (!hindernisBei(nx, nz, bodenY(nx, nz), .3) && wasserBei(nx, nz) == null) { zi = w; break; } }
        p.th += winkelDiff(p.th, zi) * Math.min(1, 8 * dt); const nx = p.x - Math.sin(p.th) * 3.8 * dt, nz = p.z - Math.cos(p.th) * 3.8 * dt;
        if (!hindernisBei(nx, nz, bodenY(nx, nz), .28)) { p.x = nx; p.z = nz; geht = 3.8 / p.tempo; }
        if (!p.panik) { p.panik = true; p.winken = 0; }
        if (fd > 30 && !p.weg) p.weg = .001;
      }
      else if (p.wende > 0) { p.wende -= dt; p.th += winkelDiff(p.th, p.wendeZiel) * Math.min(1, 9 * dt); }
      else if (p.halt > 0) p.halt -= dt;
      else {
        const z = gehwegZiel(p.x, p.z);
        if (!z || (z.ueber > 1.2 && z.ax * -Math.sin(p.th) + z.az * -Math.cos(p.th) > 0)) { p.wende = .45; p.wendeZiel = p.th + Math.PI; p.wendeN++; }   // Sackgasse oder kein Weg: umdrehen
        else {
          let tx = z.s.dx, tz = z.s.dz; if (tx * -Math.sin(p.th) + tz * -Math.cos(p.th) < 0) { tx = -tx; tz = -tz; }
          // anderen Passanten ausweichen: Entgegenkommende rechts vorbei, Langsameren nicht hineinlaufen
          let quer = 0, tempo = p.tempo; const hfx = -Math.sin(p.th), hfz = -Math.cos(p.th), hrx = -hfz, hrz = hfx;
          for (const q of vr.passanten) {
            if (q === p || q.weg || q.sprung) continue; const ddx = q.x - p.x, ddz = q.z - p.z; if (ddx * ddx + ddz * ddz > 6.25) continue;
            const vor = ddx * hfx + ddz * hfz, seit = ddx * hrx + ddz * hrz; if (vor <= 0 || Math.abs(seit) > .85) continue;
            if (hfx * -Math.sin(q.th) + hfz * -Math.cos(q.th) < 0 || PASSANTEN[q.typ].sitzt) quer += seit > 0 ? -.9 : .9; else tempo = Math.min(tempo, vor < .95 ? 0 : q.tempo * .9);
          }
          const kf = kl(z.fehler * .9, -1.3, 1.3), ziel = Math.atan2(-(tx + z.ux * kf + hrx * quer), -(tz + z.uz * kf + hrz * quer));
          p.th += winkelDiff(p.th, ziel) * Math.min(1, 5 * dt);
          const fx = -Math.sin(p.th), fz = -Math.cos(p.th), nx = p.x + fx * tempo * dt, nz = p.z + fz * tempo * dt;
          if (hindernisBei(nx + fx * .45, nz + fz * .45, bodenY(nx, nz), .28) || wasserBei(nx + fx * .6, nz + fz * .6) != null) { p.wende = .45; p.wendeZiel = p.th + Math.PI; p.wendeN++; }
          else { p.x = nx; p.z = nz; geht = tempo > .05 ? tempo / p.tempo : 0; p.lauf += tempo * dt; if (p.lauf > 6) { p.lauf = 0; p.wendeN = 0; } }
        }
        if (p.wendeN > 4) p.weg = .001;   // eingeklemmt: unauffällig verschwinden
      }
    }
    // langsam vorbeifahren: ein Satz und Winken (Obdachlose bekommen eine Spende)
    if (d < 9 && v < 4 && vr.passantRuf <= 0 && vr.zustand === "spiel" && !p.gesagt && !p.sprung) {
      p.gesagt = true; vr.passantRuf = 6; p.winken = 1.6; p.halt = 1.6; sprechblase(`${def.name}: „${wahl(def.saetze)}“`);
      if (p.typ === "obdachlos") { vr.geld = Math.max(0, vr.geld - 1); tippZeigen("SPENDE: −1 € · KARMA +1", 0); tonEffekt("kasse"); }
    }
    if (p.halt > 0 || def.sitzt) { const zi = Math.atan2(dx, dz); if (d < 14 && !p.sprung) p.th += winkelDiff(p.th, zi) * Math.min(1, 4 * dt); }   // schaut zum Taxi
    // Animation: Gehen (Arme und Beine schwingen), Hechtsprung (Arme hoch), Winken
    p.phase += dt * p.tempo * 5.2 * geht;
    const schwung = geht ? Math.sin(p.phase) * .62 * Math.min(1, geht * 1.5) : 0;
    p.winken = Math.max(0, p.winken - dt);
    u.x = lerp(u.x, schwung, Math.min(1, 14 * dt));
    if (p.sprung > 0 || p.panik) { u.y = 2.6 + Math.sin(vr.uhr * 30) * .3; u.z = 2.6 - Math.sin(vr.uhr * 30) * .3; u.w = p.sprung > 0 ? .45 : 0; }
    else { u.y = lerp(u.y, def.sitzt ? .15 : 0, Math.min(1, 10 * dt)); u.z = lerp(u.z, p.winken > 0 ? 2.5 + Math.sin(vr.uhr * 14) * .4 : def.sitzt ? .15 : 0, Math.min(1, 10 * dt)); u.w = lerp(u.w, 0, Math.min(1, 10 * dt)); }
    // Ein- und Ausblenden
    if (p.weg) { p.weg += dt; if (p.weg > .45) p.entfernen = true; }
    p.ein = Math.min(1, p.ein + dt / .35);
    const sk = p.g.userData.basis * (p.weg ? Math.max(.001, 1 - p.weg / .45) : p.ein < 1 ? Math.max(.001, sstep(0, 1, p.ein) * (1 + Math.sin(p.ein * Math.PI) * .15)) : 1);
    p.g.scale.setScalar(sk);
    p.g.position.set(p.x, boden + p.y + (geht ? Math.abs(Math.sin(p.phase)) * .07 : 0), p.z);
    p.g.rotation.set(p.sprung ? p.rot * .4 : 0, p.th, p.sprung ? -p.rot * .15 : schwung * .05);
  }
  for (const p of [...vr.passanten]) if (p.entfernen || (Math.hypot(p.x - a.x, p.z - a.z) > 260 && !imBlick(p.x, p.z, 400))) { entsorgen(p.g); vr.passanten.splice(vr.passanten.indexOf(p), 1); }
}
function gewichtet(liste) { const s = liste.reduce((t, [, w]) => t + w, 0); let r = Math.random() * s; for (const [k, w] of liste) { r -= w; if (r <= 0) return k; } return liste[0][0]; }

// ----- Fahrgäste -----
const HAUT = ["#f1c9a5", "#e0ac83", "#c68c5f", "#8d5a3b", "#f6d7bf"], KLEID = ["#e74c3c", "#3498db", "#9b59b6", "#f39c12", "#1abc9c", "#ecf0f1", "#2c3e50", "#e84393", "#00b894"];
function figur() {
  const b = new Bau(), kleid = wahl(KLEID), haut = wahl(HAUT);
  b.zyl(.32, .38, 1.05, 8, kleid, 0, 1.15, 0).kugel(.3, haut, 0, 1.95, 0).kugel(.31, wahl(["#2d1e14", "#6b4426", "#d9b26a", "#1a1a1a", "#a0522d"]), 0, 2.05, .04, 1, .7, 1);
  for (const s of [-1, 1]) { b.gelenk(s < 0 ? 3 : 4, s * .14, .66, 0); b.box(.2, .65, .22, "#2f3542", s * .14, .33, 0); }
  for (const s of [-1, 1]) { b.gelenk(s < 0 ? 1 : 2, s * .42, 1.6, 0); b.box(.16, .62, .16, kleid, s * .42, 1.3, 0).box(.15, .15, .15, haut, s * .42, .95, 0); }
  b.gelenk(0);
  const g = b.figur(.035); g.userData.basis = 1; schattenWerfen(g);
  if (g.userData.kontur) g.userData.kontur.visible = (GRAFIK[vr.grafik] || GRAFIK.mittel).kontur;
  return g;
}
function fahrgastNeu() {
  const a = vr.auto;
  for (let versuch = 0; versuch < 60; versuch++) {
    const p = wahl(vr.fahrgastPunkte), d = Math.hypot(p.x - a.x, p.z - a.z);
    if (d < 50 || d > 330 || vr.fahrgaeste.some(f => Math.hypot(f.x - p.x, f.z - p.z) < 30)) continue;
    const moeglich = vr.ziele.filter(z => { const e = Math.hypot(z.x - p.x, z.z - p.z); return e > 140 && e < 820; });
    if (!moeglich.length) continue;
    const ziel = wahl(moeglich), weit = Math.hypot(ziel.x - p.x, ziel.z - p.z);
    let typ = gewichtet(PASSANT_GEWICHT.filter(([k]) => !PASSANTEN[k].kein && !PASSANTEN[k].sitzt));
    const g = Math.random() < .55 ? passantBauen(typ) : (typ = null, figur()); g.position.set(p.x, bodenY(p.x, p.z), p.z); g.rotation.y = Math.random() * 7; g.scale.setScalar(.001);
    const farbe = weit > 480 ? "#3ddc64" : weit > 280 ? "#ffd23f" : "#ff5a4f";
    const ring = new T.Mesh(new T.RingGeometry(2.4, 3.2, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({color: farbe, transparent: true, opacity: .9, depthWrite: false}));
    ring.position.y = .2; g.add(ring); g.userData.ring = ring;
    vr.szene.add(g);
    vr.fahrgaeste.push({x: p.x, z: p.z, g, ziel, weit, farbe, typ, ein: 0, sprung: 0, y: 0});
    return;
  }
}
function fahrgaesteUpdate(dt, zeit) {
  while (vr.fahrgaeste.length < 8) { const n = vr.fahrgaeste.length; fahrgastNeu(); if (vr.fahrgaeste.length === n) break; }
  const a = vr.auto, v = Math.hypot(a.vx, a.vz), mag = vr.fae?.id === "magnet";
  for (const f of vr.fahrgaeste) {
    const d = Math.hypot(a.x - f.x, a.z - f.z), u = f.g.userData.glied, b = f.g.userData.basis;
    // Taxi rast heran: kurzer Sprung zurück auf den Gehweg
    if (!f.sprung && d < 4.5 && v > 7 && a.boden && !(mag && v < 16)) { const l = d || 1; f.sprung = .55; f.svx = (f.x - a.x) / l * 5; f.svz = (f.z - a.z) / l * 5; }
    if (f.sprung > 0) {
      f.sprung -= dt; const nx = f.x + f.svx * dt, nz = f.z + f.svz * dt; if (!hindernisBei(nx, nz, bodenY(nx, nz), .3) && wasserBei(nx, nz) == null) { f.x = nx; f.z = nz; }
      f.y = Math.sin(Math.max(0, f.sprung) / .55 * Math.PI) * .8; if (f.sprung <= 0) { f.sprung = 0; f.y = 0; }
    }
    // winken, sobald das Taxi in der Nähe ist; ganz nah hüpfen sie vor Freude
    const winkt = d < 70, hops = d < 26 && !f.sprung ? Math.abs(Math.sin(zeit * 7 + f.x)) * .22 : 0;
    u.z = lerp(u.z, winkt ? 2.55 + Math.sin(zeit * 9 + f.z) * .4 : 0, Math.min(1, 8 * dt)); u.y = lerp(u.y, d < 26 ? .5 : 0, Math.min(1, 6 * dt)); u.x = 0;
    if (d < 45) f.g.rotation.y += winkelDiff(f.g.rotation.y, Math.atan2(-(a.x - f.x), -(a.z - f.z))) * Math.min(1, 6 * dt);   // Gesicht zum Taxi
    f.ein = Math.min(1, f.ein + dt / .4);
    f.g.scale.setScalar(b * (f.ein < 1 ? Math.max(.001, sstep(0, 1, f.ein) * (1 + Math.sin(f.ein * Math.PI) * .2)) : 1));
    f.g.position.set(f.x, bodenY(f.x, f.z) + f.y + hops, f.z);
    if (f.g.userData.ring) f.g.userData.ring.position.y = .2 - f.y - hops;
    if (!vr.fahrt && !vr.einsteiger && d < (mag ? 16 : 7.5) && v < (mag ? 16 : 4.5) && a.boden) einsteigen(f);
  }
  for (const f of [...vr.fahrgaeste]) if (Math.hypot(a.x - f.x, a.z - f.z) > 520) { entsorgen(f.g); vr.fahrgaeste.splice(vr.fahrgaeste.indexOf(f), 1); }
}
function einsteigen(f) {
  vr.fahrgaeste.splice(vr.fahrgaeste.indexOf(f), 1);
  const ring = f.g.userData.ring; if (ring) { entsorgen(ring); f.g.userData.ring = null; }
  vr.einsteiger = {g: f.g, typ: f.typ, t: 0, x0: f.x, z0: f.z, y0: bodenY(f.x, f.z) + f.y};   // läuft/hüpft noch zum Auto (gaesteAnimieren)
  const limit = Math.round((10 + f.weit / 8) * (vr.fae?.id === "puenktlich" ? 1.25 : 1));
  vr.fahrt = {ziel: f.ziel, weit: f.weit, limit, rest: limit, trinkgeld: 0, typ: f.typ, redeT: 5 + Math.random() * 4};
  vr.zielMarke.position.set(f.ziel.x, bodenY(f.ziel.x, f.ziel.z), f.ziel.z); vr.zielMarke.visible = true; vr.zielMarke.scale.setScalar(.01); vr.pfeil.visible = true;
  tonEffekt("einsteigen"); if (Math.random() < .5) setTimeout(() => tonEffekt("miau"), 300);
  sprechblase((f.typ ? PASSANTEN[f.typ].name + ": " : "") + wahl(["Bitte", "Schnell", "Ab", "Fahr mich", "Einmal"]) + " " + (f.ziel.n === "Französisches Viertel" ? "ins Französische Viertel" : ZIEL_ARTIKEL(f.ziel.n) + f.ziel.n) + "!" + (f.typ ? " " + wahl(PASSANTEN[f.typ].saetze) : ""));
}
// Fahrgäste steigen sichtbar ein (Hüpfer zur Tür) und am Ziel wieder aus (jubeln oder schimpfen, dann gehen sie)
function gaesteAnimieren(dt) {
  const a = vr.auto, e = vr.einsteiger;
  if (e) {
    e.t += dt; const f = Math.min(1, e.t / .5), s = sstep(0, 1, f), rx = Math.cos(a.th), rz = -Math.sin(a.th);
    const sd = ((e.x0 - a.x) * rx + (e.z0 - a.z) * rz) >= 0 ? 1 : -1, tx = a.x + rx * sd * 1.1, tz = a.z + rz * sd * 1.1;
    e.g.position.set(lerp(e.x0, tx, s), lerp(e.y0, a.y + .4, s) + Math.sin(f * Math.PI) * 1.1, lerp(e.z0, tz, s));
    e.g.rotation.y += winkelDiff(e.g.rotation.y, Math.atan2(-(tx - e.x0), -(tz - e.z0))) * Math.min(1, 12 * dt);
    e.g.scale.setScalar(e.g.userData.basis * Math.max(.02, 1 - sstep(.55, 1, f)));
    const u = e.g.userData.glied; u.y = u.z = 2.4; u.x = 0; u.w = .3;
    if (f >= 1) { vr.szene.remove(e.g); vr.fahrtGast = e; vr.einsteiger = null; }
  }
  for (const o of vr.aussteiger || []) {
    o.t += dt; const u = o.g.userData.glied, B = o.g.userData.basis;
    if (o.t < .45) {   // aus dem Auto auf den Gehweg hüpfen
      const f = o.t / .45, s = sstep(0, 1, f);
      o.x = lerp(o.x0, o.x1, s); o.z = lerp(o.z0, o.z1, s); o.y = lerp(o.y0, bodenY(o.x1, o.z1), s) + Math.sin(f * Math.PI) * 1.2;
      o.g.scale.setScalar(B * lerp(.25, 1, sstep(0, .6, f))); u.y = u.z = 2.2; u.x = 0;
    } else if (o.t < 1.9) {   // jubeln / schimpfen
      o.y = bodenY(o.x, o.z) + (o.froh ? Math.abs(Math.sin(o.t * 9)) * .35 : 0);
      if (o.froh) { u.y = 2.7 + Math.sin(o.t * 16) * .3; u.z = 2.7 - Math.sin(o.t * 16) * .3; u.x = 0; }
      else { u.x = Math.sin(o.t * 18) * .9; u.y = u.z = .3; }
      o.g.scale.setScalar(B); o.th += winkelDiff(o.th, Math.atan2(o.x - a.x, o.z - a.z)) * Math.min(1, 8 * dt);
    } else {   // weggehen
      const nx = o.x + o.wx * 1.5 * dt, nz = o.z + o.wz * 1.5 * dt; if (!hindernisBei(nx + o.wx * .4, nz + o.wz * .4, bodenY(nx, nz), .3)) { o.x = nx; o.z = nz; o.phase = (o.phase || 0) + dt * 7.5; } else { o.wx = -o.wx; o.wz = -o.wz; }
      o.th += winkelDiff(o.th, Math.atan2(-o.wx, -o.wz)) * Math.min(1, 6 * dt); o.y = bodenY(o.x, o.z) + Math.abs(Math.sin(o.phase || 0)) * .06;
      u.x = Math.sin(o.phase || 0) * .6; u.y = lerp(u.y, 0, Math.min(1, 8 * dt)); u.z = lerp(u.z, 0, Math.min(1, 8 * dt));
      o.g.scale.setScalar(B * Math.max(.001, 1 - sstep(3.4, 3.9, o.t)));
    }
    u.w = 0; o.g.position.set(o.x, o.y, o.z); o.g.rotation.y = o.th;
  }
  if (vr.aussteiger?.length) vr.aussteiger = vr.aussteiger.filter(o => { if (o.t > 3.9) { entsorgen(o.g); return false; } return true; });
}
function aussteigen(froh) {
  const e = vr.fahrtGast; vr.fahrtGast = null; if (!e) return;
  const a = vr.auto, rx = Math.cos(a.th), rz = -Math.sin(a.th);
  let sd = naechsteStrasse(a.x - rx * 4, a.z - rz * 4).rand > naechsteStrasse(a.x + rx * 4, a.z + rz * 4).rand ? -1 : 1;   // Seite zum Gehweg
  if (hindernisBei(a.x + rx * sd * 3.6, a.z + rz * sd * 3.6, a.y, .35)) sd = -sd;
  const x0 = a.x + rx * sd * 1.1, z0 = a.z + rz * sd * 1.1, x1 = a.x + rx * sd * 3.4, z1 = a.z + rz * sd * 3.4;
  e.g.scale.setScalar(.001); vr.szene.add(e.g);
  const sg = Math.random() < .5 ? 1 : -1;   // danach den Gehweg entlang weggehen
  (vr.aussteiger ??= []).push({g: e.g, t: 0, x0, z0, y0: a.y + .5, x1, z1, x: x0, z: z0, y: a.y, froh, th: Math.atan2(-rx * sd, -rz * sd), wx: -Math.sin(a.th) * sg, wz: -Math.cos(a.th) * sg});
}
function gaesteAufraeumen() {
  for (const g of [vr.einsteiger?.g, vr.fahrtGast?.g, ...(vr.aussteiger || []).map(o => o.g)]) if (g) entsorgen(g);
  vr.einsteiger = null; vr.fahrtGast = null; vr.aussteiger = [];
}
// Was Fahrgäste während der Fahrt zufällig so erzählen
const FAHRT_SAETZE = ["Meine Frau hat mich verlassen", "Ich liebe Salam Burger!", "Wollen wir später eine im Bota smoken?", "Ich hasse mein Studium!", "IST DAS DER GRUSCHT?",
  "Ich werde heute Uni skippen", "Im An An gibts den besten Sushi!", "Hast du schon den Obdachlosenkönig kennengelernt?", "Tübingen warum bist du so hügelig...", "Ich warte seit 2 Jahren auf mein baföG",
  "Im Kuckuck wurde ich letztens ungewollt angefasst!", "Meine Pronomen sind Höl / der / lin", "Diese Stadt ist so linksgrünversifft grr", "Willst du Teil meiner poly Beziehung werden?",
  "I am an exchange student from whateveristan", "ich habe letztens in den Neckar geschissen!!!"];
function fahrtUpdate(dt) {
  const f = vr.fahrt; if (!f) return;
  f.rest -= dt;
  f.redeT -= dt;
  if (f.redeT <= 0 && f.rest > 3) {
    let satz; do satz = wahl(FAHRT_SAETZE); while (satz === f.letzterSatz && FAHRT_SAETZE.length > 1);
    f.letzterSatz = satz; f.redeT = 9 + Math.random() * 8;
    sprechblase((f.typ ? PASSANTEN[f.typ].name : "Fahrgast") + ": „" + satz + "“");
  }
  const a = vr.auto, d = Math.hypot(a.x - f.ziel.x, a.z - f.ziel.z), v = Math.hypot(a.vx, a.vz), mag = vr.fae?.id === "magnet";
  if (d < (mag ? 16 : 9) && v < (mag ? 16 : 5.5) && a.boden && !vr.einsteiger) {
    const fahrgeld = Math.round(4 + f.weit * .03), anteil = f.rest / f.limit, extra = vr.fae?.id === "puenktlich" ? 1.6 : 1;
    const bonus = Math.round((anteil >= .5 ? 7 : anteil >= .2 ? 4 : 1) * extra), text = anteil >= .5 ? "Blitzschnell!" : anteil >= .2 ? "Gut gefahren!" : "Na endlich …";
    vr.geld += fahrgeld; if (!ohneUhr()) vr.zeit += bonus; vr.statistik.fahrten++;
    tonEffekt("kasse"); aussteigen(true); staubPuff(a.x, a.y + .4, a.z, 10, "#ffe14d", .7, 5);
    meldungZeigen(`${text} <b>+${fahrgeld} €</b>${ohneUhr() ? "" : ` · <b>+${bonus} s</b>`}`, anteil >= .5 ? "gruen" : "gelb");
    fahrtEnde();
  } else if (f.rest <= 0) { meldungZeigen("„Zu langsam – ich steig aus!“", "rot"); if (a.boden) aussteigen(false); else if (vr.fahrtGast) { entsorgen(vr.fahrtGast.g); vr.fahrtGast = null; } fahrtEnde(); }
}
function fahrtEnde() { vr.fahrt = null; if (vr.zielMarke) vr.zielMarke.visible = false; if (vr.pfeil) vr.pfeil.visible = false; }

// ----- Tricks & Trinkgeld -----
function trick(name, wert) {
  vr.combo.n = vr.combo.t > 0 ? vr.combo.n + 1 : 1; vr.combo.t = 3;
  let geld = vr.fahrt ? wert + Math.floor(vr.combo.n / 3) : 0;
  if (geld && vr.fae?.id === "charme") geld *= 2;
  if (geld) { vr.geld += geld; vr.fahrt.trinkgeld += geld; vr.statistik.trinkgeld += geld; }
  tippZeigen(name + (vr.combo.n > 1 ? ` ×${vr.combo.n}` : ""), geld);
}
const GRIND_NAMEN = {schiene: "SCHIENEN", leitung: "OBERLEITUNGS", gelaender: "GELÄNDER", mauer: "MAUER"};
// Staub an den vier Rädern
function radStaub(anz, farbe, gr = 1, kraft = 3) { const a = vr.auto, fx = -Math.sin(a.th), fz = -Math.cos(a.th), rx = -fz, rz = fx, y = bodenFuer(a, a.x, a.z) + .25;
  for (const [l, q] of [[1.4, .9], [1.4, -.9], [-1.4, .9], [-1.4, -.9]]) staubPuff(a.x + fx * l + rx * q, y, a.z + fz * l + rz * q, Math.max(1, Math.round(anz / 4)), farbe, gr, kraft); }
function ereignis(art, x, y, extra) {
  if (art === "wandoben" || art === "grindEnde" || art === "wandab" || art === "wallrunEnde") vr.boostAlt = false;   // danach sofort wieder diven
  const aa = vr.auto, vorneX = aa.x - Math.sin(aa.th) * 2.4, vorneZ = aa.z - Math.cos(aa.th) * 2.4;
  if (art === "crash") { if (x > 7) { tonEffekt("crash", x); vr.wackeln = Math.min(1, x / 25); vr.combo.t = 0; staubPuff(vorneX, aa.y + .6, vorneZ, Math.min(10, 3 + Math.round(x / 4)), "#e2dacb", .9, 3); } }
  else if (art === "boing") { if (x > 6) { tonEffekt("boing", x); vr.wackeln = Math.min(.6, x / 40); staubPuff(vorneX, aa.y + .8, vorneZ, Math.min(8, 2 + Math.round(x / 5)), "#f1ead8", .8, 2.5); } }
  else if (art === "wand") { tonEffekt("boost"); vr.wackeln = .4; tippZeigen("WANDFAHRT!", 0); staubPuff(aa.x, aa.y + .3, aa.z, 8, "#e9e1d2", 1, 3.5); }
  else if (art === "wandoben") { tonEffekt("landung"); trick("AUFS DACH!", 3 + Math.round((x || 0) / 4)); vr.statistik.daecher = (vr.statistik.daecher || 0) + 1; staubPuff(aa.x, aa.y, aa.z, 6, "#ffffff", .8, 4); }
  else if (art === "wandab") {}
  else if (art === "grind") { vr.grindName = y ? GRIND_NAMEN[y] : "FIRST"; tonEffekt("grind"); tippZeigen(`${vr.grindName}-GRIND!`, 0); }
  else if (art === "grindKette") { tonEffekt("grind"); tippZeigen(`DACH-KETTE ×${x}`, 0); vr.statistik.kette = Math.max(vr.statistik.kette || 0, x); }
  else if (art === "grindEnde") { tonEffekt("boost"); if (y > 1) trick(`DACH-KETTE ×${y} · ${x.toFixed(1)} s`, 3 + y * 3 + Math.round(x * 3)); else if (x > .25) trick(`${vr.grindName || "FIRST"}-GRIND ${x.toFixed(1)} s`, 2 + Math.round(x * 3)); }
  else if (art === "wallrun") { tonEffekt("grind"); tippZeigen("WALLRUN!", 0); }
  else if (art === "wallrunEnde") { if (x > .4) trick(`WALLRUN ${x.toFixed(1)} s`, 2 + Math.round(x * 3)); }
  else if (art === "baum") baumFaellen(x, y);
  else if (art === "bruch") { tonEffekt("crash", 30); vr.wackeln = 1; vr.combo.t = 0; tippZeigen("BRUCHLANDUNG", 0); radStaub(16, "#cfc6b6", 1.3, 4.5); }
  else if (art === "landung") {
    const e = extra || {}, teile = [];
    if (e.salti) teile.push(e.salti === 1 ? (e.saltoRichtung < 0 ? "SALTO" : "RÜCKWÄRTSSALTO") : `${e.salti}× SALTO`);
    if (e.drehs) teile.push(`${e.drehs * 360}°`);
    if (aa.y > bodenY(aa.x, aa.z) + 2.5) teile.push("DACHLANDUNG");
    if ((y || 0) > 9) radStaub(Math.min(16, 4 + Math.round(y / 3)), "#efe6d6", kl(y / 22, .6, 1.2), kl(y / 6, 2, 5));
    if (teile.length) { tonEffekt("landung"); vr.wackeln = .5; trick(teile.join(" + "), 2 + e.salti * 3 + e.drehs * 2); vr.statistik.salti = (vr.statistik.salti || 0) + e.salti + e.drehs; vr.statistik.sprung = Math.max(vr.statistik.sprung, x); }
    else if (x > .45) { tonEffekt("landung"); vr.wackeln = Math.min(.8, y / 30); trick("CRAZY JUMP", Math.round(1 + x * 3)); vr.statistik.sprung = Math.max(vr.statistik.sprung, x); }
  }
  else if (art === "wasser") platsch();
  else if (art === "prop") propTreffer(x, y);
}
function platsch() {
  if (vr.platsch) return;
  vr.platsch = 1.6; tonEffekt("platsch"); { const a = vr.auto; staubPuff(a.x, a.y + .3, a.z, 18, "#e6f6ff", 1.5, 5, 6); staubPuff(a.x, a.y + .2, a.z, 8, "#8fd0ff", 1.1, 3, 4); } meldungZeigen(vr.fae?.id === "zeitsprung" ? "Platsch! Tipp: <b>E</b> spult zurück!" : "Platsch! Ab in den Neckar …", "blau");
  vr.statistik.baden++;
}

// ----- Bäume mit dem Boost umfahren -----
function baumFaellen(k, v) {
  if (k.aus) return; k.aus = true;
  const a = vr.auto, l = Math.hypot(a.vx, a.vz) || 1;
  (vr.faellen ??= []).push({k, t: 0, dx: a.vx / l, dz: a.vz / l});
  a.vx *= .93; a.vz *= .93; vr.wackeln = Math.max(vr.wackeln || 0, .5);
  tonEffekt("crash", 22); tonEffekt("knack"); { const b = k.baum; if (b) staubPuff(b.x, gelaende(b.x, b.z) + 4.5 * b.s, b.z, 8, "#5fb04f", 1.3 * b.s, 3, 1); }
  vr.statistik.baeume = (vr.statistik.baeume || 0) + 1; trick("BAUMFÄLLER", 1);
}

// ----- Katzen in Tübingen: jede einmal begrüßen -----
const KATZEN_ORTE = [["standard", "Neue Aula", "#d94a4a"], ["anton", "Hölderlinturm", "#3f7fd0"], ["mochi", "Morgenstelle", "#e9a23b"], ["mia", "Französisches Viertel", "#e56fb0"],
  ["rasiert", "Hauptbahnhof", "#5aa06a"], ["pissende", "Schloss Hohentübingen", "#8a6ad1"]];
function katzenSetzen() {
  const w = vr.welt; w.katzen ??= [];
  const imKasten = (x, z) => { for (const c of kollNahe(x, z)) { if (c >= 1e6) { const k = KOLL.kreise[c % 1e6]; if (!k.aus && Math.hypot(x - k.x, z - k.z) < k.r + 1.2) return true; continue; }
    const b = KOLL.boxen[c], dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.ax + dz * b.az) < b.hx + 1.2 && Math.abs(dx * b.bx + dz * b.bz) < b.hz + 1.2) return true; } return false; };
  for (const [skin, ort, farbe] of KATZEN_ORTE) {
    if (!W.orte[ort] || !SKINS[skin]) continue;
    const [ox, oz] = W.orte[ort]; let pos = null;
    if (ort === "Neckarinsel") pos = [ox, oz];
    else {   // nah am Wahrzeichen, am Straßenrand, nicht in Häusern oder im Wasser
      let best = null, bd = 1e9;
      for (let r = 8; r <= 80 && !best; r += 3) for (let i = 0; i < 24; i++) {
        const w = i / 24 * Math.PI * 2, x = ox + Math.cos(w) * r, z = oz + Math.sin(w) * r, n = naechsteStrasse(x, z);
        if (!n.s || n.rand < 1.2 || n.rand > 5 || imKasten(x, z) || wasserBei(x, z) != null || Math.abs(gelaende(x, z) - gelaende(ox, oz)) > (r > 40 ? 12 : 6)) continue;
        if (r < bd) { bd = r; best = [x, z]; }
      }
      pos = best;
    }
    if (!pos) continue;
    const [x, z] = pos, y = Math.min(gelaende(x, z), gelaende(x + 1.2, z), gelaende(x - 1.2, z), gelaende(x, z + 1.2), gelaende(x, z - 1.2)) - .04, g = new T.Group();
    const kissen = new Bau(); kissen.zyl(1.25, 1.35, .45, 10, farbe, 0, .22, 0).zyl(1.05, 1.05, .08, 10, "#f2c14e", 0, .48, 0); g.add(kissen.mesh(.04));
    const katze = katzeBauen(skin, {sitzend: true}); katze.scale.setScalar(2.3); katze.position.y = .5; g.add(katze);
    g.position.set(x, y, z); vr.szene.add(g);
    w.katzen.push({name: SKIN_NAMEN[skin] || skin, g, katze, x, z, y, ort, koll: kollKreis(x, z, 1.4, y - 2, y + 3), t: 0});
  }
}
function katzeBegruessen(p) {
  p.t = 25; p.hop = .7; tonEffekt("miau"); staubPuff(p.x, p.y + 2.6, p.z, 8, "#ff8fc8", .55, 2.5, 3);
  sprechblase(wahl([`${p.name}: „Miau!“`, `${p.name} schnurrt.`, `${p.name} will gestreichelt werden.`, `${p.name}: „Mrrrp?“`]));
  const hallo = new Set(lsGet("vrKatzenHallo", [])), alle = vr.welt.katzen.length, neu = !hallo.has(p.name);
  trick(`HALLO ${p.name.toUpperCase()}`, neu ? 3 : 1);
  if (!neu) return;
  hallo.add(p.name); lsSet("vrKatzenHallo", [...hallo]);
  const n = vr.welt.katzen.filter(k => hallo.has(k.name)).length;
  if (n >= alle && !lsGet("vrKatzenAlle", false)) {
    lsSet("vrKatzenAlle", true); tonEffekt("kraft"); setTimeout(() => tonEffekt("kasse"), 300);
    meldungZeigen(`🏆 Erfolg: <b>Katzenflüsterer</b> – du hast allen ${alle} Katzen Hallo gesagt!`, "gruen");
  } else meldungZeigen(`🐈 Neue Katze getroffen: <b>${esc(p.name)}</b> (${n}/${alle})`, "gelb");
}

// ----- Goldene Pfoten: Sammelobjekte hoch über der Stadt -----
function pfotenSetzen() {
  const w = vr.welt, liste = [], frei = (x, z, d) => liste.every(p => Math.hypot(p.x - x, p.z - z) > d);
  const add = (x, z, y, art) => liste.push({x, z, y, art});
  // 1) höchste Punkte der Wahrzeichen
  const wz = KOLL.boxen.filter(b => b.wahrzeichen).sort((a, b) => (b.y1 - bodenY(b.x, b.z)) - (a.y1 - bodenY(a.x, a.z)));
  for (const b of wz) {
    let bi = 0; for (let i = 1; i < b.hf.length; i++) if (b.hf[i] > b.hf[bi]) bi = i;
    const u = (-1 + 2 * (bi % b.nu) / (b.nu - 1)) * b.hx * .94, v = (-1 + 2 * Math.floor(bi / b.nu) / (b.nv - 1)) * b.hz * .94;
    const x = b.x + b.ax * u + b.bx * v, z = b.z + b.az * u + b.bz * v;
    if (b.hf[bi] - bodenY(x, z) > 7 && frei(x, z, 25)) add(x, z, b.hf[bi] + 1.8, "turm");
    if (liste.length >= 12) break;
  }
  // 2) die höchsten Hausdächer, weit verteilt
  const hs = KOLL.boxen.filter(b => b.wand != null && !b.wahrzeichen && Math.abs(b.x) < 520 && b.z > -760 && b.z < 460).sort((a, b) => (b.y1 - bodenY(b.x, b.z)) - (a.y1 - bodenY(a.x, a.z)));
  for (const b of hs) { if (liste.length >= 24) break; if (frei(b.x, b.z, 75)) add(b.x, b.z, b.y1 + 1.8, "dach"); }
  // 3) über der Oberleitung und frei in der Luft über dem Neckar
  const ltg = GRIND.linien.filter(L => L.typ === "leitung" && L.cum[L.cum.length - 1] > 120);
  for (const L of ltg) { if (liste.length >= 27) break; const p = linienPunkt(L, L.cum[L.cum.length - 1] * .5); if (frei(p.x, p.z, 60)) add(p.x, p.z, p.y + 1.6, "leitung"); }
  for (const [x, z] of [[-60, 25], [20, 18], [-130, 40], [90, 0]]) { if (liste.length >= 30) break; const g = gelaende(x, z); if (frei(x, z, 30)) add(x, z, g + 15, "luft"); }
  const hab = new Set(lsGet("vrPfoten", [])), geo = pfoteGeo();
  const gold = new T.MeshToonMaterial({color: "#ffcf3a", emissive: "#7a5200", gradientMap: stufen()}), strahlMat = new T.MeshBasicMaterial({color: "#ffe066", transparent: true, opacity: .22, depthWrite: false, fog: false, blending: T.AdditiveBlending});
  w.pfoten = liste.map((p, i) => {
    const id = "p" + i, g = new T.Group(); g.position.set(p.x, p.y, p.z);
    const m = new T.Mesh(geo, gold); m.add(new T.Mesh(geo, konturMat(.06))); g.add(m);
    const strahl = new T.Mesh(new T.CylinderGeometry(.35, .35, 90, 8, 1, true), strahlMat); strahl.position.y = 45; g.add(strahl);
    g.visible = !hab.has(id); vr.szene.add(g);
    return {...p, id, g, m, hab: hab.has(id)};
  });
}
function pfoteGeo() {   // Münze mit Pfotenabdruck
  const teile = [new T.CylinderGeometry(1.1, 1.1, .22, 20)];
  const ballen = new T.CylinderGeometry(.42, .42, .36, 12); ballen.scale(1, 1, .85); ballen.translate(0, 0, .18); teile.push(ballen);
  for (const [x, z] of [[-.5, -.33], [-.18, -.58], [.18, -.58], [.5, -.33]]) { const t = new T.CylinderGeometry(.16, .16, .36, 10); t.translate(x, 0, z); teile.push(t); }
  let pos = [], nor = [];
  for (const t of teile) { const g = t.index ? t.toNonIndexed() : t; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.rotateX(Math.PI / 2); return g;
}
function pfotenPruefen(dt) {
  const a = vr.auto, ps = vr.welt.pfoten || []; if (vr.fokus) { for (const p of ps) if (!p.hab && p.weg == null) { p.g.rotation.y += dt * 2; } return; }
  for (const p of ps) {
    if (p.weg != null) {   // Einsammel-Animation
      p.weg += dt; const f = p.weg / .45; p.g.rotation.y += dt * 22; p.g.scale.setScalar(f < .3 ? 1 + f * 2.6 : Math.max(.001, 1.8 * (1 - (f - .3) / .7))); p.g.children[1].visible = false;
      if (f >= 1) { p.g.visible = false; p.g.scale.setScalar(1); p.weg = null; }
      continue;
    }
    if (p.hab) continue; p.g.rotation.y += dt * 2; p.m.position.y = Math.sin(vr.uhr * 2 + p.x) * .25;
    if (vr.zustand === "spiel" && Math.abs(a.x - p.x) < 4 && Math.abs(a.z - p.z) < 4 && Math.hypot(a.x - p.x, a.y + .9 - p.y, a.z - p.z) < 3.4) {
      p.hab = true; p.weg = 0; staubPuff(p.x, p.y, p.z, 12, "#ffd23f", .7, 6, 2);
      const hab = new Set(lsGet("vrPfoten", [])); hab.add(p.id); lsSet("vrPfoten", [...hab]);
      const n = ps.filter(q => q.hab).length; tonEffekt("kasse"); tonEffekt("kraft"); effekt("sprung"); trick("GOLDENE PFOTE", 5);
      if (n >= ps.length && !lsGet("vrPfotenAlle", false)) { lsSet("vrPfotenAlle", true); meldungZeigen(`🏆 Erfolg: <b>Über den Dächern</b> – alle ${ps.length} goldenen Pfoten gefunden!`, "gruen"); }
      else meldungZeigen(`🐾 Goldene Pfote! <b>${n}/${ps.length}</b>`, "gelb");
    }
  }
}
// ----- Funken beim Grinden und Wallrun -----
function funkenBauen() {
  const n = 80, g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(new Float32Array(n * 3).fill(-999), 3));
  vr.funken = {n, i: 0, pts: new T.Points(g, new T.PointsMaterial({color: "#ffb43a", size: .35, transparent: true, opacity: .95, depthWrite: false})), v: new Float32Array(n * 3), t: new Float32Array(n)};
  vr.funken.pts.frustumCulled = false; vr.szene.add(vr.funken.pts);
}
function funkenUpdate(dt) {
  const f = vr.funken, a = vr.auto; if (!f) return; const pos = f.pts.geometry.attributes.position.array;
  if (a.grind || a.wallrun) for (let k = 0; k < 3; k++) {
    const i = f.i = (f.i + 1) % f.n, s = a.wallrun ? a.wallrun : null;
    pos[i * 3] = a.x - (s ? s.nx * .9 : 0) + (Math.random() - .5); pos[i * 3 + 1] = a.y + (s ? .8 : .05); pos[i * 3 + 2] = a.z - (s ? s.nz * .9 : 0) + (Math.random() - .5);
    f.v[i * 3] = -a.vx * .15 + (Math.random() - .5) * 5; f.v[i * 3 + 1] = Math.random() * 5 + 1; f.v[i * 3 + 2] = -a.vz * .15 + (Math.random() - .5) * 5; f.t[i] = .5;
  }
  for (let i = 0; i < f.n; i++) {
    if (f.t[i] <= 0) { pos[i * 3 + 1] = -999; continue; }
    f.t[i] -= dt; f.v[i * 3 + 1] -= 20 * dt; pos[i * 3] += f.v[i * 3] * dt; pos[i * 3 + 1] += f.v[i * 3 + 1] * dt; pos[i * 3 + 2] += f.v[i * 3 + 2] * dt;
  }
  f.pts.geometry.attributes.position.needsUpdate = true;
}

// ----- Comic-Staubwolken: kleine Kugeln mit Kontur (Landung, Aufprall, Boost, Platscher, Blätter, Herzen …) -----
function staubBauen() {   // flach und hell wie Comic-Rauch
  const n = 64, geo = new T.IcosahedronGeometry(.5, 0), m = new T.InstancedMesh(geo, new T.MeshBasicMaterial({color: "#ffffff"}), n), km = new T.InstancedMesh(glatteNormalen(geo), konturMat(.03), n), o = new T.Object3D(), c = new T.Color("#ffffff");
  o.scale.setScalar(0); o.updateMatrix(); for (let i = 0; i < n; i++) { m.setMatrixAt(i, o.matrix); m.setColorAt(i, c); }
  km.instanceMatrix = m.instanceMatrix; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = km.frustumCulled = false; m.userData.keinSchatten = true;
  vr.szene.add(m, km); vr.konturen?.push(km);
  vr.staub = {m, n, i: 0, o, c, c2: new T.Color(), teile: Array.from({length: n}, () => ({t: 1, T: 1}))};
}
function staubPuff(x, y, z, anz, farbe = "#efe6d6", gr = 1, kraft = 3, hoch = 1.5) {
  const S = vr.staub; if (!S) return; S.c.set(farbe);
  for (let k = 0; k < anz; k++) {
    const i = S.i = (S.i + 1) % S.n, p = S.teile[i], w = Math.random() * Math.PI * 2, r = (.4 + Math.random() * .6) * kraft;
    Object.assign(p, {x: x + Math.cos(w) * .3, y, z: z + Math.sin(w) * .3, vx: Math.cos(w) * r, vy: hoch * (.5 + Math.random()), vz: Math.sin(w) * r, t: 0, T: .45 + Math.random() * .35, gr: gr * (.55 + Math.random() * .6)});
    S.m.setColorAt(i, S.c2.copy(S.c).multiplyScalar(.86 + Math.random() * .14));   // leicht unterschiedlich hell, damit die Wolke Tiefe bekommt
  }
  S.m.instanceColor.needsUpdate = true;
}
function staubUpdate(dt) {
  const S = vr.staub; if (!S) return; let aktiv = false;
  for (let i = 0; i < S.n; i++) {
    const p = S.teile[i]; if (p.t >= p.T) { if (p.t < 9) { p.t = 9; S.o.position.set(0, -999, 0); S.o.scale.setScalar(0); S.o.updateMatrix(); S.m.setMatrixAt(i, S.o.matrix); aktiv = true; } continue; }
    p.t += dt; const d = Math.exp(-4 * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d + .8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    const f = Math.min(1, p.t / p.T), sk = p.gr * (f < .2 ? .35 + f / .2 * .65 : 1 - Math.pow((f - .2) / .8, 1.6));   // schnell aufpuffen, langsam vergehen
    S.o.position.set(p.x, p.y, p.z); S.o.rotation.set(p.t * 2, i, p.t); S.o.scale.setScalar(Math.max(0, sk)); S.o.updateMatrix(); S.m.setMatrixAt(i, S.o.matrix); aktiv = true;
  }
  if (aktiv) S.m.instanceMatrix.needsUpdate = true;
}

// ----- Springen: immer Doppelsprung, mit Dreifachsprung-Fähigkeit ein dritter -----
function springen() {
  const a = vr.auto; if (vr.zustand !== "spiel" || vr.platsch || vr.fokus) return;
  if (a.surf) { window.PARKOUR?.surfSprung(); return; }   // von der Surf-Rampe abstoßen
  const drei = vr.fae?.id === "sprung", max = drei ? 3 : 2, kraft = drei ? 1.12 : 1;
  a.gasSperre = !!vr.ein?.gas; a.bremsSperre = !!vr.ein?.bremse;   // schon gehaltenes W/S löst keinen Salto aus
  if (a.wallrun) {   // Absprung von der Wand beim Wallrun
    const w = a.wallrun; a.wallrun = null; a.boden = false; a.vx = w.tx * w.v * .9 + w.nx * 9; a.vz = w.tz * w.v * .9 + w.nz * 9; a.vy = 13 * kraft; a.x += w.nx * .5; a.z += w.nz * .5;
    a.th = Math.atan2(-a.vx, -a.vz); a.lp = a.pv = a.saltoWeg = a.spinWeg = 0; a.luft = 0; a.sprungZahl = 1; a.dives = 0; a.diveCd = 0; a.wandSperre = .12; a.wandWeg = {nx: w.nx, nz: w.nz, t: vr.uhr};   // kurz: so klappt Wand-zu-Wand (die alte Wand fängt nicht gleich wieder)
    tonEffekt("sprung", 2); effekt("sprung"); trick("WALLRUN-SPRUNG", 2); return;
  }
  if (a.grind) { a.grind = null; a.grindSperre = .35; a.boden = false; a.vy = 15 * kraft; a.lp = a.pv = a.saltoWeg = a.spinWeg = 0; a.sprungZahl = 1; a.luft = 0; a.dives = 0; a.diveCd = 0; tonEffekt("sprung", 1); return; }
  if (a.wand) {   // Wandsprung: von der Hauswand abstoßen
    const w = a.wand; a.wand = null; a.x += w.nx * 1.6; a.z += w.nz * 1.6; a.vx = w.nx * 11; a.vz = w.nz * 11; a.vy = 12 * kraft;
    a.th = Math.atan2(-w.nx, -w.nz); a.lp = -1.2; a.pv = 0; a.saltoWeg = a.spinWeg = 0; a.luft = 0; a.sprungZahl = 1; a.dives = 0; a.diveCd = 0; tonEffekt("sprung", 2); effekt("sprung"); trick("WANDSPRUNG", 2); return;
  }
  if (a.boden) { a.boden = false; a.y += .1; a.vy = 15 * kraft; a.luft = 0; a.lp = a.pv = a.saltoWeg = a.spinWeg = 0; a.sprungZahl = 1; tonEffekt("sprung", 1); }
  else if ((a.sprungZahl || 0) < max) { a.sprungZahl = Math.max(1, a.sprungZahl || 0) + 1; a.vy = Math.max(a.vy, 0) * .3 + 13 * kraft; tonEffekt("sprung", a.sprungZahl); effekt("sprung"); }
  else return;
  vr.sprungAnzeige = a.sprungZahl;
}

// ----- Fähigkeiten -----
function faehigkeitAusloesen() {
  const f = vr.fae, a = vr.auto; if (!f || vr.zustand !== "spiel") return;
  const def = FAEHIGKEITEN[f.id]; if (!def.aktiv || f.cd > 0) return;
  if (f.id === "zeitsprung") {
    const alt = vr.verlauf[Math.max(0, vr.verlauf.length - 40)]; if (!alt) return;
    Object.assign(a, alt); a.boden = true; a.vy = 0; a.lp = a.pv = 0; a.wand = null; vr.platsch = 0; vr.verlauf.length = Math.max(0, vr.verlauf.length - 40);
    effekt("zeitsprung");
  } else if (f.id === "schweben") { a.schweben = def.dauer; if (a.boden) { a.boden = false; a.vy = 7; a.luft = 0; } effekt("schweben"); }
  else if (f.id === "zeitlupe") { vr.zeitlupe = def.dauer; effekt("zeitlupe"); }
  else if (f.id === "geist") { a.geist = def.dauer; effekt("geist"); }
  f.cd = def.cd; tonEffekt("kraft");
}
function effekt(art) { const e = $("#taxiEffekt"); e.className = "taxi-effekt " + art; void e.offsetWidth; e.classList.add("an"); }

// ----- Anzeigen -----
let tippT = 0, meldT = 0, blaseT = 0;
function tippZeigen(text, geld) { const e = $("#vrTipp"); e.innerHTML = `${esc(text)}${geld ? `<small>+${geld} € Trinkgeld</small>` : ""}`; e.classList.remove("an"); void e.offsetWidth; e.classList.add("an"); clearTimeout(tippT); tippT = setTimeout(() => e.classList.remove("an"), 1300); if (geld) tonEffekt("kasse"); }
function meldungZeigen(html, art) { const e = $("#vrMeldung"); e.innerHTML = html; e.className = "vr-meldung an " + (art || ""); clearTimeout(meldT); meldT = setTimeout(() => e.classList.remove("an"), 2600); }
function sprechblase(text) { const e = $("#vrBlase"); e.textContent = text; e.classList.add("an"); clearTimeout(blaseT); blaseT = setTimeout(() => e.classList.remove("an"), 2600); }
function karteHintergrund() {
  const s = .5, c = document.createElement("canvas"); c.width = Math.ceil((G.x1 - G.x0) * s); c.height = Math.ceil((G.z1 - G.z0) * s);
  const g = c.getContext("2d"), X = x => (x - G.x0) * s, Z = z => (z - G.z0) * s, img = g.createImageData(c.width, c.height);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const wx = G.x0 + x / s, wz = G.z0 + y / s, h = gelaende(wx, wz), hx = gelaende(wx + 4, wz), hz = gelaende(wx, wz + 4), sh = kl(.85 + (h - hx) * .08 + (h - hz) * .08, .55, 1.15), o = (y * c.width + x) * 4;
    img.data[o] = (70 + h * 1.6) * sh; img.data[o + 1] = (120 + h * 1.2) * sh; img.data[o + 2] = (70 + h * .6) * sh; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.fillStyle = "rgba(240,225,200,.8)"; for (let i = 0; i < W.haeuser.length; i += 9) g.fillRect(X(W.haeuser[i]) - 2, Z(W.haeuser[i + 1]) - 2, 4, 4);
  g.lineCap = g.lineJoin = "round";
  g.strokeStyle = "#3f8fd0"; for (const f of W.fluesse) { g.lineWidth = f.w * s; g.beginPath(); f.p.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.stroke(); }
  for (const [farbe, zus] of [["#26242a", 2.5], ["#f1ebe0", 0]]) { g.strokeStyle = farbe; for (const st of W.strassen) { g.lineWidth = Math.max(2, st.w * s) + zus; g.beginPath(); st.p.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.stroke(); } }
  return {c, X, Z, s};
}
function karteZeichnen() {
  const cv = $("#vrKarte"), g = cv.getContext("2d"), {c, X, Z, s} = vr.karteBg ??= karteHintergrund(), a = vr.fokus || vr.auto, R = cv.width / 2, zoom = R / 140;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
  g.save(); g.beginPath(); g.arc(R, R, R - 2, 0, 7); g.clip(); g.fillStyle = "#3d5a35"; g.fillRect(0, 0, cv.width, cv.height);
  g.translate(R, R); g.rotate(a.th); g.scale(zoom / s, zoom / s); g.translate(-X(a.x), -Z(a.z)); g.drawImage(c, 0, 0);
  for (const f of vr.fahrgaeste) { g.fillStyle = f.farbe; g.strokeStyle = "#111"; g.lineWidth = 2 * s / zoom; g.beginPath(); g.arc(X(f.x), Z(f.z), 5 * s / zoom, 0, 7); g.fill(); g.stroke(); }
  if (vr.modus === "kampf" && window.KAMPF) window.KAMPF.karte(g, X, Z, s, zoom);   // Bosse, Gegner, geparkter Volvo
  g.restore();
  if (vr.fahrt) {   // Ziel: auf der Karte oder am Rand
    const dx = vr.fahrt.ziel.x - a.x, dz = vr.fahrt.ziel.z - a.z, c2 = Math.cos(a.th), s2 = Math.sin(a.th);
    let px = (dx * c2 - dz * s2) * zoom, pz = (dx * s2 + dz * c2) * zoom; const d = Math.hypot(px, pz), max = R - 10;
    if (d > max) { px *= max / d; pz *= max / d; }
    g.fillStyle = "#3ddc64"; g.strokeStyle = "#111"; g.lineWidth = 3; g.beginPath(); g.arc(R + px, R + pz, 8, 0, 7); g.fill(); g.stroke();
  }
  g.fillStyle = "#fff"; g.strokeStyle = "#111"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(R, R - 10); g.lineTo(R + 7, R + 7); g.lineTo(R - 7, R + 7); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.arc(R, R, R - 2, 0, 7); g.lineWidth = 4; g.strokeStyle = "#141018"; g.stroke();
}
function hudUpdate() {
  const a = vr.auto, v = Math.hypot(a.vx, a.vz);
  // Geld zählt sichtbar hoch und ploppt bei jedem Plus
  const ge = $("#vrGeld"), alt = vr.geldAnz ?? vr.geld; vr.geldAnz = vr.geld > alt ? Math.min(vr.geld, alt + Math.max(1, (vr.geld - alt) * .18)) : vr.geld;
  if (vr.geld > (vr.geldZiel ?? vr.geld)) { ge.classList.remove("plus"); void ge.offsetWidth; ge.classList.add("plus"); } vr.geldZiel = vr.geld;
  ge.textContent = `${Math.round(vr.geldAnz)} €`;
  const z = Math.max(0, vr.zeit), frei = ohneUhr(); const uhr = Math.floor(vr.fahrzeit || 0); $("#vrZeit").textContent = frei ? `⏱ ${Math.floor(uhr / 60)}:${String(uhr % 60).padStart(2, "0")}` : z >= 60 ? `${Math.floor(Math.ceil(z) / 60)}:${String(Math.ceil(z) % 60).padStart(2, "0")}` : Math.ceil(z); $("#vrZeit").classList.toggle("knapp", !frei && z < 10);
  if (!frei && vr.zeit > (vr.zeitAlt ?? vr.zeit) + .5) { const ze = $("#vrZeit"); ze.classList.remove("bonus"); void ze.offsetWidth; ze.classList.add("bonus"); } vr.zeitAlt = vr.zeit;
  $("#vrTacho").textContent = Math.round(v * 3.6);
  const pz = $("#vrPfoten"); if (pz && vr.welt?.pfoten) { const n = vr.welt.pfoten.filter(p => p.hab).length; pz.textContent = `🐾 ${n}/${vr.welt.pfoten.length}`; pz.classList.toggle("alle", n >= vr.welt.pfoten.length); }
  const kz = $("#vrKatzen"); if (kz && vr.welt?.katzen) { const h = new Set(lsGet("vrKatzenHallo", [])), n = vr.welt.katzen.filter(k => h.has(k.name)).length; kz.textContent = `🐈 ${n}/${vr.welt.katzen.length}`; kz.classList.toggle("alle", n >= vr.welt.katzen.length); }
  const bcd = vr.fae?.id === "nitro" ? 1.7 : 3;
  $("#vrBoost").style.width = (a.boostCd > 0 ? (1 - a.boostCd / bcd) * 100 : 100) + "%"; $("#vrBoost").classList.toggle("an", a.boost > 0);
  const f = vr.fahrt, box = $("#vrFahrt");
  if (!!f !== !box.hidden) { box.hidden = !f; if (f) { box.classList.remove("rein"); void box.offsetWidth; box.classList.add("rein"); } }
  if (f) { const d = Math.hypot(a.x - f.ziel.x, a.z - f.ziel.z); box.innerHTML = `<b>🚕 ${esc(f.ziel.n)}</b><span>${Math.round(d)} m</span><i class="${f.rest < 6 ? "knapp" : ""}">${Math.max(0, Math.ceil(f.rest))}</i>`; }
  const fa = vr.fae, fk = $("#vrFae");
  if (fa) {
    const def = FAEHIGKEITEN[fa.id], laeuft = (fa.id === "schweben" && a.schweben > 0) || (fa.id === "geist" && a.geist > 0) || (fa.id === "zeitlupe" && vr.zeitlupe > 0);
    fk.style.setProperty("--cd", def.aktiv && fa.cd > 0 ? (fa.cd / def.cd * 100).toFixed(1) + "%" : "0%");
    fk.classList.toggle("bereit", def.aktiv && fa.cd <= 0); fk.classList.toggle("laeuft", laeuft);
  }
}
// Speedlines (Comic) bei hohem Tempo/Boost
function linienZeichnen() {
  const cv = $("#taxiLinien"), a = vr.auto, v = Math.hypot(a.vx, a.vz), staerke = vr.zustand === "spiel" ? kl((v - 30) / 18, 0, 1) + (a.boost > 0 ? .5 : 0) : 0;
  if (cv.width !== innerWidth || cv.height !== innerHeight) { cv.width = innerWidth; cv.height = innerHeight; }
  const g = cv.getContext("2d"); g.clearRect(0, 0, cv.width, cv.height);
  if (staerke <= .02) return;
  const cx = cv.width / 2, cy = cv.height * .45, R = Math.hypot(cx, cy);
  g.strokeStyle = `rgba(255,255,255,${Math.min(.55, staerke * .45)})`;
  for (let i = 0; i < 46; i++) {
    const w = Math.random() * Math.PI * 2, r0 = R * (.55 + Math.random() * .25), r1 = R * 1.05;
    g.lineWidth = 1 + Math.random() * 3; g.beginPath(); g.moveTo(cx + Math.cos(w) * r0, cy + Math.sin(w) * r0); g.lineTo(cx + Math.cos(w) * r1, cy + Math.sin(w) * r1); g.stroke();
  }
}

// ----- Controller (Xbox / PlayStation) -----
// Browser melden einen Controller erst nach dem ersten Knopfdruck. Wir lesen alle Slots, nehmen den, der sich zuletzt gerührt hat,
// und übersetzen Controller ohne Standard-Belegung (z. B. DualShock/DualSense in Firefox, Xbox unter Linux) selbst.
const PAD = {gp: null, idx: -1, jetzt: [], alt: [], achsen: [0, 0, 0, 0], trigger: [0, 0], art: "xbox", aktiv: false, navT: 0, belegung: "", name: "", zahl: 0, gemeldet: new Set()};
const KN = {A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, LS: 10, RS: 11, HOCH: 12, RUNTER: 13, LINKS: 14, RECHTS: 15, HOME: 16};
const padSony = id => /054c|playstation|dualshock|dualsense|sony|wireless controller|ps[345]/i.test(id);
const padXbox = id => /xbox|045e|xinput|x-box|microsoft/i.test(id);
function padHut(v) {   // Steuerkreuz als „Hat“-Achse (Firefox): −1 oben … 1 oben-links, Ruhe ≈ 1,29
  if (v == null || Math.abs(v) > 1.05) return [false, false, false, false];
  const k = Math.round((v + 1) / (2 / 7)) & 7;   // 0 oben, 1 oben-rechts, 2 rechts … 7 oben-links
  return [k === 7 || k === 0 || k === 1, k >= 3 && k <= 5, k >= 5 && k <= 7, k >= 1 && k <= 3];   // hoch, runter, links, rechts
}
function padRoh(g) {   // → {b: 17 Knöpfe in Standard-Reihenfolge, w: Trigger-Werte, a: 4 Stick-Achsen}
  const B = i => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > .5)), V = i => g.buttons[i]?.value || (B(i) ? 1 : 0), A = i => g.axes[i] || 0;
  if (g.mapping === "standard" || g.buttons.length >= 17 && g.axes.length === 4) {
    const b = []; for (let i = 0; i < 17; i++) b[i] = B(i);
    return {b, w: [V(6), V(7)], a: [A(0), A(1), A(2), A(3)], belegung: "standard"};
  }
  const tr = i => g.axes.length > i ? Math.max(0, (A(i) + 1) / 2) : 0;
  if (padSony(g.id)) {   // DualShock 4 / DualSense ohne Standard-Belegung: □ ✕ ○ △ L1 R1 L2 R2 Share Options L3 R3 PS Touchpad
    const h = g.axes.length > 9 ? padHut(A(9)) : [false, false, false, false];
    const lt = Math.max(V(6), g.axes.length > 5 ? tr(3) : 0), rt = Math.max(V(7), g.axes.length > 5 ? tr(4) : 0);
    return {b: [B(1), B(2), B(0), B(3), B(4), B(5), lt > .5, rt > .5, B(8), B(9), B(10), B(11), h[0], h[1], h[2], h[3], B(12)], w: [lt, rt], a: [A(0), A(1), A(2), A(g.axes.length > 5 ? 5 : 3)], belegung: "sony"};
  }
  if (g.axes.length >= 6 && g.buttons.length <= 11) {   // Xbox-Belegung unter Linux (xpad): A B X Y LB RB Back Start Guide LS RS, Achsen LX LY LT RX RY RT (DX DY)
    const dx = A(6), dy = A(7), lt = tr(2), rt = tr(5);
    return {b: [B(0), B(1), B(2), B(3), B(4), B(5), lt > .5, rt > .5, B(6), B(7), B(9), B(10), dy < -.5, dy > .5, dx < -.5, dx > .5, B(8)], w: [lt, rt], a: [A(0), A(1), A(3), A(4)], belegung: "xpad"};
  }
  const b = []; for (let i = 0; i < 17; i++) b[i] = B(i);   // unbekannt: so nehmen, wie er kommt
  if (g.axes.length > 9) { const h = padHut(A(9)); if (h.some(Boolean)) [b[12], b[13], b[14], b[15]] = h; }
  return {b, w: [V(6), V(7)], a: [A(0), A(1), A(2), A(3)], belegung: "frei"};
}
function padRuehrt(r) { return r.b.some(Boolean) || r.a.some(v => Math.abs(v) > .5) || r.w.some(v => v > .5); }
function padUpdate() {
  PAD.alt = PAD.jetzt; PAD.jetzt = [];
  let liste = []; try { liste = navigator.getGamepads ? [...navigator.getGamepads()].filter(g => g && g.connected !== false) : []; } catch {}
  PAD.zahl = liste.length;
  const stEl = document.getElementById("vrPadStatus"); if (stEl && stEl.offsetParent) { const st = padStatusText(); if (stEl.textContent !== st.text) { stEl.textContent = st.text; stEl.classList.toggle("ok", st.ok); } }
  let g = liste.find(x => x.index === PAD.idx) || null, r = g ? padRoh(g) : null;
  if (!r || !padRuehrt(r)) for (const x of liste) {   // ein anderer Controller rührt sich → zu dem wechseln (Phantom-Geräte von Tastaturen/Treibern liegen oft auf Slot 0)
    if (x === g) continue; const rx = padRoh(x);
    const wert = q => q ? (q.mapping === "standard" ? 2 : 0) + (q.buttons.length >= 10 ? 1 : 0) : -1;   // ruhig: lieber ein richtiges Gamepad als ein Phantom-Gerät
    if (padRuehrt(rx) || !g || (!padRuehrt(r) && wert(x) > wert(g))) { g = x; r = rx; if (padRuehrt(rx)) break; }
  }
  if (g && g.index !== PAD.idx && (padRuehrt(r) || !liste.some(x => x.index === PAD.idx))) PAD.idx = g.index;
  if (g && padRuehrt(r) && !PAD.gemeldet.has(g.id)) { PAD.gemeldet.add(g.id); if (typeof meldungZeigen === "function" && vr.zustand) meldungZeigen(`🎮 Controller erkannt: <b>${esc(padName(g.id))}</b>`, "gruen"); }
  PAD.gp = g;
  if (!g) { PAD.achsen = [0, 0, 0, 0]; PAD.trigger = [0, 0]; PAD.name = ""; return; }
  PAD.belegung = r.belegung; PAD.name = g.id;
  for (let i = 0; i < 17; i++) PAD.jetzt[i] = !!r.b[i];
  PAD.trigger = [r.w[0], r.w[1]];
  const tz = v => Math.abs(v) < .2 ? 0 : (v - Math.sign(v) * .2) / .8;   // tote Zone gegen Driften der Sticks
  PAD.achsen = r.a.map(tz);
  PAD.art = padXbox(g.id) ? "xbox" : padSony(g.id) || r.belegung === "sony" ? "ps" : "xbox";
  if (PAD.jetzt.some(Boolean) || PAD.achsen.some(Boolean)) { if (!PAD.aktiv) { PAD.aktiv = true; document.body.classList.add("pad"); } }
  if (PAD.test) padTestZeichnen(g, r);
}
function padName(id) {
  if (/dualsense|0ce6|0df2/i.test(id)) return "PlayStation-Controller (DualSense)";
  if (padSony(id)) return "PlayStation-Controller";
  if (padXbox(id)) return "Xbox-Controller";
  return id.replace(/\(.*?\)/g, "").replace(/\s+/g, " ").trim().slice(0, 40) || "Controller";
}
function padStatusText() {
  if (!("getGamepads" in navigator)) return {ok: false, text: "Dieser Browser unterstützt keine Controller. Nimm Chrome, Edge oder Firefox."};
  if (PAD.gp) return {ok: true, text: `🎮 ${padName(PAD.gp.id)} verbunden${PAD.belegung !== "standard" ? " (angepasste Belegung)" : ""}`};
  return {ok: false, text: "🎮 Kein Controller erkannt – verbinden und einen Knopf drücken (Browser zeigen Controller erst nach einem Knopfdruck)."};
}
// Controller-Test: zeigt live, welche Knöpfe und Achsen ankommen
function padTestOeffnen() {
  let el = document.getElementById("padTest");
  if (!el) {
    el = document.createElement("div"); el.id = "padTest"; el.className = "pad-test";
    const kn = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "BACK", "START", "LS", "RS", "HOCH", "RUNTER", "LINKS", "RECHTS", "HOME"];
    el.innerHTML = `<div class="pad-test-box"><h2>🎮 Controller-Test</h2><p class="pt-status"></p>
      <div class="pt-knoepfe">${kn.map((k, i) => `<span data-i="${i}" data-k="${k}">${k}</span>`).join("")}</div>
      <div class="pt-sticks"><div class="pt-stick"><i data-s="0"></i></div><div class="pt-stick"><i data-s="1"></i></div><div class="pt-trig"><b data-t="0"></b><small>LT</small></div><div class="pt-trig"><b data-t="1"></b><small>RT</small></div></div>
      <p class="pt-roh"></p>
      <details><summary>Klappt nicht?</summary><ul>
        <li>Nach dem Verbinden <b>einen Knopf drücken</b> – vorher meldet der Browser den Controller nicht.</li>
        <li>Läuft <b>Steam</b> im Hintergrund, kann Steam-Input den Controller abfangen: Steam schließen oder in Steam für Nicht-Steam-Spiele ausschalten.</li>
        <li>Programme wie DS4Windows erzeugen einen zweiten, virtuellen Controller – das Spiel nimmt jetzt automatisch den, der sich bewegt.</li>
        <li>Über USB-Kabel probieren; bei Bluetooth den Controller einmal neu koppeln.</li>
        <li>PlayStation-Controller am Mac/PC: Chrome oder Edge funktionieren am zuverlässigsten.</li>
      </ul></details>
      <div class="vr-knoepfe"><button type="button" class="vr-los" data-pt="zu">Fertig</button></div></div>`;
    el.addEventListener("click", e => { if (e.target.closest("[data-pt=zu]") || e.target === el) padTestSchliessen(); });
    document.body.appendChild(el);
  }
  el.querySelectorAll(".pt-knoepfe span").forEach(s => { const k = s.dataset.k; s.textContent = k === "HOME" ? "⌂" : (TASTEN_SYMBOL[k]?.[PAD.art === "ps" ? 1 : 0] || k); });
  el.hidden = false; PAD.test = true; PAD.testZu = 0; padTestZeichnen(PAD.gp, PAD.gp ? padRoh(PAD.gp) : null);
}
function padTestSchliessen() { const el = document.getElementById("padTest"); if (el) el.hidden = true; PAD.test = false; }
function padTestZeichnen(g, r) {
  const el = document.getElementById("padTest"); if (!el || el.hidden) return;
  const st = padStatusText(); el.querySelector(".pt-status").textContent = st.text; el.querySelector(".pt-status").classList.toggle("ok", st.ok);
  el.querySelectorAll(".pt-knoepfe span").forEach(s => s.classList.toggle("an", !!r?.b[+s.dataset.i]));
  el.querySelectorAll(".pt-stick i").forEach(s => { const k = +s.dataset.s * 2, x = r?.a[k] || 0, y = r?.a[k + 1] || 0; s.style.transform = `translate(${x * 26}px,${y * 26}px)`; });
  el.querySelectorAll(".pt-trig b").forEach(s => { s.style.height = Math.round((r?.w[+s.dataset.t] || 0) * 100) + "%"; });
  el.querySelector(".pt-roh").textContent = g ? `${g.id} · Belegung: ${r.belegung} · ${g.buttons.length} Knöpfe, ${g.axes.length} Achsen · Slot ${g.index}${PAD.zahl > 1 ? ` · ${PAD.zahl} Geräte gefunden` : ""}` : "";
  if (r && r.b[1] && r.b[9]) { if ((PAD.testZu += 1) > 40) padTestSchliessen(); } else PAD.testZu = 0;   // B + Start gedrückt halten schließt
}
window.addEventListener("gamepadconnected", e => { if (PAD.idx < 0 || !PAD.gp) PAD.idx = e.gamepad.index; });
window.addEventListener("gamepaddisconnected", e => { if (e.gamepad.index === PAD.idx) { PAD.idx = -1; if (typeof meldungZeigen === "function" && vr.zustand === "spiel") meldungZeigen("🎮 Controller getrennt", "rot"); } });
const padDruck = i => !!PAD.jetzt[i] && !PAD.alt[i];
const padHalt = i => !!PAD.jetzt[i];
function padRumpeln(stark = .5, schwach = .3, ms = 120) { try { PAD.gp?.vibrationActuator?.playEffect?.("dual-rumble", {duration: ms, startDelay: 0, strongMagnitude: stark, weakMagnitude: schwach}); } catch {} }
// Tastensymbol passend zum Gerät (PlayStation-Formen, Xbox-Buchstaben oder Tastatur)
const TASTEN_SYMBOL = {A: ["A", "✕", "Leertaste"], B: ["B", "○", "E"], X: ["X", "□", "J"], Y: ["Y", "△", "K"], LB: ["LB", "L1", "Shift"], RB: ["RB", "R1", "Tab"], LT: ["LT", "L2", "S"], RT: ["RT", "R2", "Q"],
  LS: ["L3", "L3", "C"], RS: ["R3", "R3", "O"],
  START: ["☰", "OPTIONS", "Esc"], BACK: ["⧉", "SHARE", "B"], HOCH: ["▲", "▲", "1"], LINKS: ["◀", "◀", "2"], RECHTS: ["▶", "▶", "3"], RUNTER: ["▼", "▼", "4"]};
function taste(k, tastatur) { const t = TASTEN_SYMBOL[k] || [k, k, k]; const pad = PAD.aktiv; const txt = pad ? (PAD.art === "ps" ? t[1] : t[0]) : (tastatur || t[2]); return `<span class="vr-taste ${pad ? PAD.art : "tast"} t-${k}">${esc(txt)}</span>`; }

// ----- Eingabe -----
const tasten = new Set(), touch = new Set(), tastenNeu = new Set();   // tastenNeu: kurz angetippte Tasten gehen nicht verloren
function eingabeLesen() {
  const t = k => tasten.has(k), ax = PAD.achsen, tr = PAD.trigger;
  const links = t("ArrowLeft") || t("KeyA") || touch.has("links"), rechts = t("ArrowRight") || t("KeyD") || touch.has("rechts");
  const lenkPad = -ax[0] - (padHalt(KN.LINKS) ? -1 : 0) - (padHalt(KN.RECHTS) ? 1 : 0);
  vr.ein = {gas: Math.max(t("ArrowUp") || t("KeyW") || touch.has("gas") ? 1 : 0, tr[1] > .08 ? Math.min(1, tr[1] * 1.15) : 0), bremse: Math.max(t("ArrowDown") || t("KeyS") || touch.has("bremse") ? 1 : 0, tr[0] > .08 ? Math.min(1, tr[0] * 1.15) : 0),
    lenk: kl((links ? 1 : 0) - (rechts ? 1 : 0) + lenkPad, -1, 1), drift: false, boost: t("ShiftLeft") || t("ShiftRight") || touch.has("boost") || padHalt(KN.X)};
}
// Controller-Knöpfe beim Fahren: A springen, X Boost (gehalten), RB Fähigkeit, B Hupe, ☰ Pause, ⧉ Karte, ▲ Kamera
function padFahren() {
  if (!PAD.gp) return;
  if (padDruck(KN.A)) springen();
  if (padDruck(KN.RB)) faehigkeitAusloesen();
  if (padDruck(KN.B)) { tonEffekt("hupe"); if (Math.random() < .3) setTimeout(() => tonEffekt("miau"), 250); }
  if (padDruck(KN.HOCH)) vr.kamNah = !vr.kamNah;
  if (padDruck(KN.BACK)) { if (vr.modus === "parkour") window.PARKOUR?.zumCheckpoint(); else if (ohneUhr()) karteUmschalten(); }
  if (padDruck(KN.Y)) { if (vr.modus === "kampf") window.KAMPF?.aussteigen(); else if (vr.modus === "parkour") window.PARKOUR?.neustart(); }
  if (padDruck(KN.START)) pause(true);
}
function tasteRunter(e) {
  if (PAD.aktiv) { PAD.aktiv = false; document.body.classList.remove("pad"); }
  if (vr.fokus && vr.zustand === "spiel") {   // Straßenkampf zu Fuß: die Katze hat eigene Tasten
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"].includes(e.code)) e.preventDefault();
    if (e.code === "Escape" || e.code === "KeyP") { pause(true); return; }
    if (e.code === "KeyM") { vr.stumm = !vr.stumm; lsSet("vrStumm", vr.stumm); if (ton.haupt) ton.haupt.gain.value = vr.stumm ? 0 : .45; musikSpielen(true); }
    tasten.add(e.code); if (!e.repeat) tastenNeu.add(e.code); return;
  }
  if (e.code === "KeyF" && vr.modus === "kampf" && vr.zustand === "spiel" && !e.repeat) { window.KAMPF?.aussteigen(); return; }
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code) && vr.zustand === "spiel") e.preventDefault();
  if ((e.code === "Escape" || e.code === "KeyP") && vr.zustand === "karte") { pause(false); return; }
  if (e.code === "Escape" || e.code === "KeyP") { if (vr.zustand === "spiel") pause(true); else if (vr.zustand === "pause") pause(false); return; }
  if (e.code === "KeyH" && vr.zustand === "spiel") { tonEffekt("hupe"); window.ONLINE?.hupe(); if (Math.random() < .3) setTimeout(() => tonEffekt("miau"), 250); }
  if (/^Digit[5-9]$/.test(e.code) && vr.zustand === "spiel" && window.ONLINE?.an && !e.repeat) window.ONLINE.emote(+e.code.slice(5) - 5);   // 5–9: Emotes für die anderen
  if (e.code === "KeyM") { vr.stumm = !vr.stumm; lsSet("vrStumm", vr.stumm); if (ton.haupt) ton.haupt.gain.value = vr.stumm ? 0 : .45; musikSpielen(vr.zustand !== "laden"); }
  if (e.code === "KeyN") { lsSet("vrMusik", !lsGet("vrMusik", true)); musikSpielen(vr.zustand !== "laden"); menueAktualisieren(); }
  if (e.code === "KeyR" && vr.zustand === "spiel") zuruecksetzen();
  if (e.code === "Backspace" && vr.zustand === "spiel" && vr.modus === "parkour") { e.preventDefault(); window.PARKOUR?.neustart(); }
  if (e.code === "KeyC") vr.kamNah = !vr.kamNah;
  if (e.code === "KeyE" && !e.repeat) faehigkeitAusloesen();
  if ((e.code === "Space" || e.code === "KeyQ" || e.code === "KeyF" || e.code === "KeyJ") && !e.repeat) springen();
  if (e.code === "KeyT" && !e.repeat && ohneUhr() && (vr.zustand === "spiel" || vr.zustand === "karte")) karteUmschalten();
  tasten.add(e.code);
}
const tasteHoch = e => tasten.delete(e.code);
function zuruecksetzen() { if (vr.modus === "parkour" && window.PARKOUR?.aktiv) return window.PARKOUR.zumCheckpoint(); const a = vr.auto, s = a.sicher; Object.assign(a, autoNeu(s.x, s.z, s.th)); a.sicher = s; vr.kamPos = null; vr.kamTh = null; }

// ----- Schleife -----
const leistung = {dt: [], stufe: 1, takt: 0};
function schleife(jetzt) {
  vr.raf = requestAnimationFrame(schleife);
  const echt = Math.min(.05, (jetzt - (vr.letzt || jetzt)) / 1000); vr.letzt = jetzt;
  const lupe = vr.zeitlupe > 0 ? .35 : 1, dt = echt * lupe, dtAuto = echt * (vr.zeitlupe > 0 ? .8 : 1);
  vr.uhr += dt;
  padUpdate(); if (vr.zustand !== "spiel") padMenue();
  const a = vr.auto, zuFuss = vr.zustand === "spiel" && vr.modus === "kampf" && !!window.KAMPF?.zuFuss;
  if (zuFuss) {   // Straßenkampf: die Katze ist zu Fuß unterwegs, der Volvo parkt
    window.KAMPF.update(echt);
    vr.fahrzeit = (vr.fahrzeit || 0) + echt; vr.combo.t -= dt;
    passantenUpdate(dt); gaesteAnimieren(dt);
  } else if (vr.zustand === "spiel") {
    eingabeLesen(); padFahren(); if (vr.zustand !== "spiel") return;
    const fa = vr.fae, fx_ = {nitro: fa?.id === "nitro", panzer: fa?.id === "panzer"};
    if (fa) fa.cd = Math.max(0, fa.cd - echt);
    vr.zeitlupe = Math.max(0, (vr.zeitlupe || 0) - echt); a.schweben = Math.max(0, (a.schweben || 0) - echt); a.geist = Math.max(0, (a.geist || 0) - echt);
    if (vr.platsch > 0) {
      vr.platsch -= echt; a.vx *= .9; a.vz *= .9; a.y -= echt * 2;
      if (vr.platsch <= 0) { vr.platsch = 0; zuruecksetzen(); }
    } else {
      if (vr.ein.boost && a.boostCd <= 0 && a.boden && !a.grind) { a.boost = fx_.nitro ? 1.6 : 1.3; a.boostCd = fx_.nitro ? 1.7 : 3; tonEffekt("boost"); staubPuff(a.x + Math.sin(a.th) * 2.6, a.y + .4, a.z + Math.cos(a.th) * 2.6, 5, "#d8d2c8", .8, 2.5, 1); }
      else if (vr.ein.boost && !vr.boostAlt && !a.boden && !a.wand && !a.grind && (a.diveCd || 0) <= 0 && (a.dives || 0) < 3) {   // Boost in der Luft: Dive nach vorne (leicht nach oben) mit Drehung um die eigene Achse
        const fx = -Math.sin(a.th), fz = -Math.cos(a.th), sp = Math.min(60, Math.max(Math.hypot(a.vx, a.vz), 18) + 12);
        a.vx = fx * sp; a.vz = fz * sp; a.vy = Math.max(a.vy, 0) + 6; a.dive = .75; a.boost = .9; a.diveCd = .45; a.dives = (a.dives || 0) + 1;
        tonEffekt("boost"); effekt("sprung"); trick("SPIRAL-DIVE", 2); staubPuff(a.x - fx * 2.5, a.y + .8, a.z - fz * 2.5, 6, "#ffffff", .9, 3, .5);
      }
      if (a.dive > 0) a.dive = Math.max(0, a.dive - dtAuto);
      a.diveCd = Math.max(0, (a.diveCd || 0) - dtAuto); if (a.boden) a.dives = 0; vr.boostAlt = !!vr.ein.boost;
      const n = Math.ceil(dtAuto / (1 / 120));
      for (let i = 0; i < n; i++) { if (vr.modus === "parkour" && window.PARKOUR?.schritt(a, vr.ein, dtAuto / n)) continue; physikSchritt(a, vr.ein, dtAuto / n, ereignis, fx_); }
    }
    // Verlauf für den Zeitsprung
    vr.verlaufT = (vr.verlaufT || 0) + echt;
    if (vr.verlaufT > .1 && !vr.platsch) { vr.verlaufT = 0; vr.verlauf.push({x: a.x, z: a.z, y: a.y, th: a.th, vx: a.vx, vz: a.vz, om: 0}); if (vr.verlauf.length > 80) vr.verlauf.shift(); }
    if (a.drift > .3) { vr.driftZeit += dt; if (vr.driftZeit > .9) { vr.driftZeit = 0; trick("CRAZY DRIFT", 1); vr.statistik.drifts++; } } else vr.driftZeit = Math.max(0, vr.driftZeit - dt * 2);
    vr.combo.t -= dt;
    for (const nn of vr.verkehr) {
      const d = Math.hypot(a.x - nn.x, a.z - nn.z), rel = Math.hypot(a.vx, a.vz);
      if (a.geist > 0) continue;
      if (d < 3.3 && Math.abs(a.y - bodenY(nn.x, nn.z) - nn.oy) < 2) {
        const nx = (a.x - nn.x) / (d || 1), nz = (a.z - nn.z) / (d || 1), vn = a.vx * nx + a.vz * nz;
        if (fx_.panzer) { nn.svx -= nx * rel * 1.1; nn.svz -= nz * rel * 1.1; nn.svy = 7 + rel * .2; nn.rot = 1.4; if (!nn.getroffen) { tonEffekt("crash", rel); trick("BOWLING!", 2); } nn.getroffen = 2; continue; }
        a.x += nx * (3.3 - d); a.z += nz * (3.3 - d);
        if (vn < 0) { a.vx -= 1.4 * vn * nx; a.vz -= 1.4 * vn * nz; nn.svx -= nx * -vn * 1.2; nn.svz -= nz * -vn * 1.2; }
        if (!nn.getroffen) { tonEffekt("crash", rel); vr.wackeln = .5; vr.combo.t = 0; } nn.getroffen = 2;
      } else if (d < 4.8 && rel > 16 && !nn.knapp && !nn.getroffen) { nn.knapp = 3; trick("KNAPP VORBEI", 1); }
    }
    // Zug
    const z = vr.welt.zug; if (z && z.teile.length && Math.hypot(a.x - z.teile[4][0], a.z - z.teile[4][1]) < 34 && !(a.geist > 0)) {
      for (const [px, pz] of z.teile) { const d = Math.hypot(a.x - px, a.z - pz); if (d < 3.4 && Math.abs(a.y - z.y) < 4.5) { const nx = (a.x - px) / (d || 1), nz = (a.z - pz) / (d || 1); a.x += nx * (3.4 - d); a.z += nz * (3.4 - d); a.vx = nx * 18 + z.vx; a.vz = nz * 18 + z.vz; if (!z.getroffen) { tonEffekt("crash", 30); vr.wackeln = 1; trick("VOM ZUG ERWISCHT", 0); } z.getroffen = 2; } }
    }
    if (!ohneUhr()) vr.zeit -= dt;
    vr.fahrzeit = (vr.fahrzeit || 0) + echt;
    if (vr.modus === "parkour") window.PARKOUR?.update(echt);
    else if (vr.modus !== "kampf") { fahrgaesteUpdate(dt, vr.uhr); fahrtUpdate(dt); }
    passantenUpdate(dt); gaesteAnimieren(dt);
    if (!ohneUhr() && vr.zeit <= 0) spielEnde();
  }
  if (vr.zustand !== "pause") { verkehrUpdate(dt); propsUpdate(dt); taubenUpdate(dt, vr.uhr); weltAnimieren(dt); staubUpdate(dt); }
  autoZeichnen(echt); kameraUpdate(echt); if (vr.modus === "kampf" && window.KAMPF && vr.zustand !== "menue") window.KAMPF.zeichnen(echt);
  window.ONLINE?.update(echt);   // andere Spieler (Freie Fahrt und Straßenkampf)
  kachelnSichtbar();
  const hs = vr.kam.far * .92; for (const h of [vr.himmel.himmel, vr.himmel.wolken]) { h.position.copy(vr.kam.position); h.scale.setScalar(hs); }
  vr.himmel.wolken.rotation.y += dt * .004; vr.himmel.himmel.material.uniforms.zeit.value = vr.uhr;
  if (vr.sonne?.castShadow) {   // Schattenkamera folgt dem Auto (in Texel-Schritten, damit Schatten nicht flimmern)
    const a = vr.fokus || vr.auto, st = 190 / 2048, x = Math.round(a.x / st) * st, z = Math.round(a.z / st) * st, y = a.y;
    vr.sonne.target.position.set(x, y, z); vr.sonne.position.set(x + SONNE_DIR[0] * 300, y + SONNE_DIR[1] * 300, z + SONNE_DIR[2] * 300); vr.sonne.target.updateMatrixWorld();
  }
  vr.renderer.render(vr.szene, vr.kam);
  if (vr.zustand === "spiel" || vr.zustand === "pause") { hudUpdate(); if ((vr.kartenTakt = (vr.kartenTakt || 0) + 1) % 2 === 0) karteZeichnen(); }
  linienZeichnen();
  tonUpdate(a);
  leistungAnpassen(echt);
}
function kachelnSichtbar() {
  const k = vr.kam.position, weit = (vr.szene.fog.far + CH) ** 2;
  for (const [key, g] of vr.welt.kacheln) { const [x, z] = kachelMitte(key); g.visible = (x - k.x) ** 2 + (z - k.z) ** 2 < weit; }
}
function leistungAnpassen(dt) {
  if (vr.zustand !== "spiel") return;
  leistung.dt.push(dt); if (leistung.dt.length < 90) return;
  const mittel = leistung.dt.reduce((s, x) => s + x, 0) / leistung.dt.length; leistung.dt.length = 0;
  const max = GRAFIK[vr.grafik].pr, pr = vr.renderer.getPixelRatio();
  if (mittel > 1 / 42 && pr > .6) vr.renderer.setPixelRatio(Math.max(.6, pr - .15));
  else if (mittel < 1 / 57 && pr < max) vr.renderer.setPixelRatio(Math.min(max, pr + .1));
}
function weltAnimieren(dt) {
  const w = vr.welt;
  booteUpdate(dt);
  for (const x of w.animiert) x.o.rotation.y += x.rot * dt;
  if (w.zug) {
    const z = w.zug, n = z.pfad.length, abst = 7.6;   // Abstand der Wagen in Pfadpunkten (2 m)
    const lo = abst * 2 + 4, hi = n - 5, rest = z.dir > 0 ? hi - z.pos : z.pos - lo;
    z.vAkt = lerp(z.vAkt ?? z.v, z.v * kl(rest / 14, .12, 1), Math.min(1, .9 * dt)); z.pos += z.dir * z.vAkt * dt / 2;   // vor dem Streckenende abbremsen, danach anfahren
    if (z.pos >= hi) { z.pos = hi; z.dir = -1; } else if (z.pos <= lo) { z.pos = lo; z.dir = 1; }
    // Wendezug: Steuerwagen an beiden Enden, die Wagen bleiben beim Richtungswechsel an ihrem Platz
    const kopf = z.pos;
    const punkt = t => { t = kl(t, 0, n - 1.001); const k = Math.floor(t), f = t - k, [ax, az] = z.pfad[k], [bx, bz] = z.pfad[k + 1]; return [lerp(ax, bx, f), lerp(az, bz, f), lerp(z.py[k], z.py[k + 1], f)]; };
    z.teile = []; z.getroffen = Math.max(0, (z.getroffen || 0) - dt);
    z.wagen.forEach((m, i) => {
      const mitte = kopf - i * abst, [vx, vz, vy] = punkt(mitte + 3.5), [hx, hz, hy] = punkt(mitte - 3.5), [cx, cz, cy] = punkt(mitte);
      const th = Math.atan2(-(vx - hx), -(vz - hz)), y = (vy + hy) / 2 + .3;
      m.position.set(cx, y, cz); m.rotation.set(Math.atan2(vy - hy, 14), th, 0);
      for (const o of [-5, 0, 5]) z.teile.push([cx - Math.sin(th) * o, cz - Math.cos(th) * o]); if (i === 1) { z.x = cx; z.z = cz; z.y = y; z.vx = -Math.sin(th) * z.vAkt * z.dir; z.vz = -Math.cos(th) * z.vAkt * z.dir; }
    });
  }
  for (const p of w.katzen || []) {
    const a = vr.fokus || vr.auto, d = Math.hypot(a.x - p.x, a.z - p.z), k = p.katze.userData;
    if (d > 160) continue;
    if (d < 60) { const ziel = Math.atan2(-(a.x - p.x), -(a.z - p.z)); let dw = ziel - p.g.rotation.y; dw -= Math.round(dw / (2 * Math.PI)) * 2 * Math.PI; p.g.rotation.y += dw * Math.min(1, dt * 2); }
    if (k.schwanz) k.schwanz.rotation.y = Math.sin(vr.uhr * 2.2 + p.x) * .5;
    if (k.kopf) k.kopf.rotation.z = Math.sin(vr.uhr * .9 + p.z) * .12;
    if (p.hop > 0) { p.hop = Math.max(0, p.hop - dt); const f = 1 - p.hop / .7; p.katze.position.y = .5 + Math.sin(f * Math.PI) * 1.1; p.katze.rotation.y = f * Math.PI * 2; p.katze.scale.set(2.3 * (1 + Math.sin(f * Math.PI * 2) * .08), 2.3 * (1 - Math.sin(f * Math.PI * 2) * .08), 2.3); if (!p.hop) { p.katze.position.y = .5; p.katze.rotation.y = 0; p.katze.scale.setScalar(2.3); } }
    p.t = Math.max(0, p.t - dt);
    if (vr.zustand === "spiel" && d < 10 && Math.abs(a.y - p.y) < 6 && !p.t) katzeBegruessen(p);
  }
  if (vr.faellen?.length) {
    const o = vr.faellO ??= new T.Object3D(), q = new T.Quaternion(), ach = new T.Vector3();
    vr.faellen = vr.faellen.filter(f => {
      f.t += dt; const b = f.k.baum, w = Math.min(1.5, f.t * f.t * 2.6), sc = f.t > 2.4 ? Math.max(0, 1 - (f.t - 2.4) / .5) : 1;
      o.position.set(b.x, gelaende(b.x, b.z) - .2, b.z); ach.set(f.dz, 0, -f.dx).normalize(); q.setFromAxisAngle(ach, w);
      o.quaternion.setFromEuler(new T.Euler(0, b.ry, 0)).premultiply(q); o.scale.setScalar(b.s * sc); o.updateMatrix();
      b.m.setMatrixAt(b.i, o.matrix); b.m.instanceMatrix.needsUpdate = true;
      return f.t < 2.9;
    });
  }
  pfotenPruefen(dt); funkenUpdate(dt);
  vr.zielMarke.rotation.y += dt * .6; if (vr.zielMarke.visible && vr.zielMarke.scale.x < 1) { const sk = Math.min(1, vr.zielMarke.scale.x + dt * 2.5); vr.zielMarke.scale.set(sk, sstep(0, 1, sk), sk); }
  const wm = MAT.wasser; if (wm) { wm.uniforms.zeit.value = vr.uhr; wm.uniforms.fogColor.value.copy(vr.szene.fog.color); wm.uniforms.fogNear.value = vr.szene.fog.near; wm.uniforms.fogFar.value = vr.szene.fog.far; }
}
function autoZeichnen(dt) {
  const a = vr.auto, m = vr.auto3d, fx = -Math.sin(a.th), fz = -Math.cos(a.th);
  const hv = bodenFuer(a, a.x + fx * 1.6, a.z + fz * 1.6), hh = bodenFuer(a, a.x - fx * 1.6, a.z - fz * 1.6);
  const hl = bodenFuer(a, a.x - fz * .9, a.z + fx * .9), hr = bodenFuer(a, a.x + fz * .9, a.z - fx * .9);
  if (a.boden && Math.abs(m.pitch || 0) > Math.PI) m.pitch -= Math.round(m.pitch / (2 * Math.PI)) * 2 * Math.PI;
  const pitchZiel = a.surf ? a.surfPitch || 0 : a.grind ? 0 : a.wand ? Math.PI / 2 : a.dive > 0 ? (a.lp || 0) + .2 : a.boden ? Math.atan2(hv - hh, 3.2) : (a.lp || 0) + kl(a.vy * .02, -.35, .35), rollZiel = a.surf ? a.surfRoll || 0 : a.wallrun ? a.wallrun.seite * Math.PI / 2 : a.boden && !a.wand ? Math.atan2(hl - hr, 1.8) : 0;
  const vR = a.vx * Math.cos(a.th) - a.vz * Math.sin(a.th);
  m.pitch = lerp(m.pitch || 0, pitchZiel, Math.min(1, (a.boden ? 12 : 22) * dt)); m.roll = lerp(m.roll || 0, rollZiel + (a.wallrun ? 0 : kl(vR * .012, -.12, .12)), Math.min(1, (a.wallrun ? 14 : 8) * dt));
  m.g.rotation.order = "YXZ"; m.g.rotation.set(m.pitch, a.th, -m.roll + (a.dive > 0 ? (1 - a.dive / .75) * Math.PI * 2 : 0));
  // um die Wagenmitte drehen (sonst kippt der Volvo bei Saltos um die Hinterräder)
  const mitte = (m.mitteV ??= new T.Vector3()).set(0, .85, 0).applyEuler(m.g.rotation);
  m.g.position.set(a.x - mitte.x, a.y + .85 - mitte.y + (vr.platsch ? -.6 : 0), a.z - mitte.z);
  const v = a.vx * fx + a.vz * fz; a.raddreh += v * dt / .34; a.lenkVis = lerp(a.lenkVis, (vr.ein?.lenk || 0) * .45, Math.min(1, 10 * dt));
  const aufRad = a.boden || a.grind || a.wallrun || a.wand;
  for (const r of m.raeder) { r.r.rotation.x = -a.raddreh; if (r.vorne) r.halter.rotation.y = a.lenkVis; r.halter.position.y = lerp(r.halter.position.y, aufRad ? .34 : .2, Math.min(1, (aufRad ? 18 : 6) * dt)); }
  // Karosserie federt: Landestoß, beim Beschleunigen/Bremsen nickt sie
  if (a.grind || a.wand || a.wallrun) a.aufprall = 0;
  if (a.boden && !m.warBoden && (a.aufprall || 0) > 3) m.federV = (m.federV || 0) - Math.min(4.2, a.aufprall * .17);
  if (a.boden) a.aufprall = 0; m.warBoden = a.boden;
  m.federV = (m.federV || 0) + (-150 * (m.feder || 0) - 12 * (m.federV || 0)) * dt; m.feder = kl((m.feder || 0) + m.federV * dt, -.3, .16);
  const acc = (v - (m.vfAlt ?? v)) / Math.max(dt, 1e-3); m.vfAlt = v;
  m.nick = lerp(m.nick || 0, a.boden && !a.grind ? kl(acc * .004, -.075, .05) : 0, Math.min(1, 5 * dt));
  m.karosse.position.y = m.feder; m.karosse.rotation.x = m.nick;
  if (a.boden && vr.zustand === "spiel" && (a.drift > .35 || (vr.ein?.bremse && v > 14))) { m.staubT = (m.staubT || 0) + dt; if (m.staubT > .06) { m.staubT = 0; const rx = -fz, rz = fx, sd = Math.random() < .5 ? 1 : -1; staubPuff(a.x - fx * 1.5 + rx * .9 * sd, bodenFuer(a, a.x, a.z) + .2, a.z - fz * 1.5 + rz * .9 * sd, 1, "#e6e0d4", .7, 1.2, 1); } }
  m.flamme.visible = a.boost > 0; m.flamme.children.forEach(f => f.scale.z = .8 + Math.random() * .6);
  m.ring.visible = a.schweben > 0; m.ring.scale.setScalar(1 + Math.sin(vr.uhr * 12) * .08);
  const geist = a.geist > 0;
  if (geist !== !!m.geistAn) {
    m.geistAn = geist;
    m.g.traverse(o => { if (!o.material) return; const liste = Array.isArray(o.material) ? o.material : [o.material];
      o.material = liste.map(mm => { if (mm.type === "ShaderMaterial") return mm; const k = mm.clone(); k.transparent = geist || m.glas.includes(o); k.opacity = geist ? .35 : (m.glas.includes(o) ? .45 : 1); return k; });
      if (o.material.length === 1) o.material = o.material[0]; });
  }
  const sy = bodenFuer(a, a.x, a.z); m.schatten.position.set(a.x, sy + .12, a.z); m.schatten.rotation.z = a.th; m.schatten.material.opacity = .32 * kl(1 - (a.y - sy) / 12, .1, 1);
  // Katze: Kopf neigt sich in Kurven, Ohren flattern im Fahrtwind, Schwanz wedelt
  const k = m.katze?.userData; if (k?.kopf) {
    const tempo = Math.hypot(a.vx, a.vz);
    k.kopf.rotation.z = lerp(k.kopf.rotation.z, kl(-a.om * .18, -.35, .35), Math.min(1, 6 * dt));
    k.kopf.rotation.x = a.boden ? lerp(k.kopf.rotation.x, -kl(tempo / 120, 0, .25), dt * 4) : -.35;
    k.ohren.forEach((o, i) => o.rotation.x = .25 + kl(tempo / 40, 0, 1) * (.6 + Math.sin(vr.uhr * 30 + i) * .2));
    k.schwanz.rotation.y = Math.sin(vr.uhr * 5) * .5;
    const jubel = vr.combo?.t > 2.4; k.pfoten.forEach((p, i) => { p.position.y = .6 + (jubel ? .25 + Math.sin(vr.uhr * 20 + i * 3) * .08 : 0); });
  }
  if (vr.fahrt) {
    const p = vr.pfeil, dx = vr.fahrt.ziel.x - a.x, dz = vr.fahrt.ziel.z - a.z;
    p.position.set(a.x, a.y + 3.6 + Math.sin(vr.uhr * 4) * .12, a.z); p.rotation.y = Math.atan2(-dx, -dz);
  }
}
// Sichtlinie frei? Liefert den Anteil der Strecke bis zum ersten Hindernis (1 = frei): Gebäude, Mauern, Baumkronen, Türme.
// Der Abstand zu Wänden wächst mit der Entfernung vom Auto (nah am Auto darf es eng sein, die Kamera selbst bleibt auf Abstand).
function kamSicht(sx, sy, sz, ex, ey, ez, r0 = .35, r1 = 1.25, startFrei = false) {   // r0/r1: Sicherheitsabstand am Anfang/Ende des Strahls; startFrei: was den Startpunkt schon umschließt (Baumkrone, Torbogen), zählt nicht
  const L = Math.hypot(ex - sx, ey - sy, ez - sz), n = Math.max(6, Math.ceil(L / .7)), drin = startFrei ? new Map() : null, rs = r0 + .6;
  const amStart = c => { if (drin.has(c)) return drin.get(c); let j;
    if (c >= 1e6) { const k = KOLL.kreise[c % 1e6]; j = k.krone ? Math.hypot(sx - k.x, sy - k.krone.y, sz - k.z) < k.krone.r + rs : Math.hypot(sx - k.x, sz - k.z) < k.r + rs && sy < k.y1 + rs && sy > k.y0 - rs; }
    else { const b = KOLL.boxen[c], dx = sx - b.x, dz = sz - b.z, lx = dx * b.ax + dz * b.az, lz = dx * b.bx + dz * b.bz; j = Math.abs(lx) <= b.hx + rs && Math.abs(lz) <= b.hz + rs && sy > b.y0 - rs && sy < (b.wand != null ? dachHoehe(b, kl(lx, -b.hx, b.hx), kl(lz, -b.hz, b.hz)) : b.y1) + rs; }
    drin.set(c, j); return j; };
  for (let i = 1; i <= n; i++) {
    const t = i / n, px = lerp(sx, ex, t), py = lerp(sy, ey, t), pz = lerp(sz, ez, t), rand = r0 + r1 * t, nahStart = drin && t * L < 1.1;   // Hindernisse direkt neben dem Start erst ab gut 1 m zählen
    for (const c of kollNahe(px, pz)) {
      if (c >= 1e6) {
        const k = KOLL.kreise[c % 1e6]; if (k.aus || k.zug || k.prop != null || (k.kamHoch ??= k.y1 - gelaende(k.x, k.z)) < 4.5) continue;   // Kleinkram (Katzenkissen, Requisiten) verdeckt nichts
        if (nahStart && amStart(c)) continue;
        if (k.krone) { if (Math.hypot(px - k.x, py - k.krone.y, pz - k.z) < k.krone.r + rand * .6) return (i - 1) / n; continue; }
        if (Math.hypot(px - k.x, pz - k.z) < k.r + rand * .7 && py < k.y1 + rand * .6 && py > k.y0) return (i - 1) / n;
        continue;
      }
      const b = KOLL.boxen[c]; if (py > b.y1 + rand || py < b.y0) continue;
      if (nahStart && amStart(c)) continue;
      const dx = px - b.x, dz = pz - b.z, lx = dx * b.ax + dz * b.az, lz = dx * b.bx + dz * b.bz;
      if (Math.abs(lx) > b.hx + rand || Math.abs(lz) > b.hz + rand) continue;
      const top = b.wand != null ? dachHoehe(b, kl(lx, -b.hx, b.hx), kl(lz, -b.hz, b.hz)) : b.y1;
      if (py < top + rand * .8) return (i - 1) / n;
    }
  }
  return 1;
}
function kameraUpdate(dt) {
  const k = vr.kam, a = vr.auto;
  if (vr.zustand === "menue" || vr.zustand === "ende" || vr.zustand === "laden") {   // Rundflug über Tübingen
    const w = vr.uhr * .05, [mx, mz] = W.orte["Stiftskirche"];
    k.position.set(mx + Math.cos(w) * 230, 85, mz + Math.sin(w) * 200); k.lookAt(mx, 8, mz); k.fov = 55; k.updateProjectionMatrix(); return;
  }
  if (vr.fokus && window.KAMPF) { window.KAMPF.kamera(dt); return; }   // Straßenkampf zu Fuß: eigene Kamera
  if (vr.platsch > 0 && vr.kamPos) { k.lookAt(a.x, a.y, a.z); return; }   // beim Platscher bleibt die Kamera oben
  const v = Math.hypot(a.vx, a.vz), fx = -Math.sin(a.th), fz = -Math.cos(a.th);
  vr.kamTh = vr.kamTh == null ? a.th : vr.kamTh + winkelDiff(vr.kamTh, a.th) * Math.min(1, 4.2 * dt);
  const cfx = -Math.sin(vr.kamTh), cfz = -Math.cos(vr.kamTh), abst = vr.kamNah ? 6.5 : 9.5 + v * .05, hoch = vr.kamNah ? 2.8 : 3.6 + v * .03;
  const sx = a.x, sy = a.y + 1.6, sz = a.z;
  // Wunschposition hinter dem Auto. Ist die Sicht verdeckt: etwas höher, dann näher heran (Federarm), erst ganz zuletzt steil von oben.
  const kand = (extra, ab) => { const ex = a.x - cfx * ab, ez = a.z - cfz * ab, ey = Math.max(a.y + hoch + extra, bodenY(ex, ez) + 1.8), t = kamSicht(sx, sy, sz, ex, ey, ez); return {p: [ex, ey, ez], t, d: t * Math.hypot(ex - sx, ey - sy, ez - sz)}; };
  const nah = q => { const t = Math.max(.15, q.t - .05); return [lerp(sx, q.p[0], t), lerp(sy, q.p[1], t) + .3, lerp(sz, q.p[2], t)]; };
  let ziel = null;
  const k0 = kand(0, abst); if (k0.t >= 1) ziel = k0.p;
  const k1 = ziel ? null : kand(2.5, abst * .85); if (k1?.t >= 1) ziel = k1.p;
  if (!ziel && k0.d >= 4.2) ziel = nah(k0);
  const k2 = ziel ? null : kand(5.5, abst * .8); if (k2?.t >= 1) ziel = k2.p;
  if (!ziel && k1.d >= 4) ziel = nah(k1);
  const k3 = ziel ? null : kand(9, abst * .7); if (k3?.t >= 1) ziel = k3.p;
  const k4 = ziel ? null : kand(11, abst * .35); if (k4?.t >= 1) ziel = k4.p;
  if (!ziel) ziel = nah([k0, k1, k2, k3, k4].reduce((m, q) => q.d > m.d ? q : m));
  const f = 1 - Math.exp(-7 * dt);
  vr.kamPos ??= new T.Vector3(...ziel);
  const kp = vr.kamPos; kp.set(lerp(kp.x, ziel[0], f), lerp(kp.y, ziel[1], f * .8), lerp(kp.z, ziel[2], f));
  // Sicherheitsnetz: die geglättete Position darf nie in einem Haus landen
  { const t = kamSicht(sx, sy, sz, kp.x, kp.y, kp.z); if (t < 1) { const tt = Math.max(.15, t - .04); kp.set(lerp(sx, kp.x, tt), lerp(sy, kp.y, tt) + .4, lerp(sz, kp.z, tt)); } }
  const w = vr.wackeln || 0; vr.wackeln = Math.max(0, w - dt * 2.5);
  let px = kp.x + (Math.random() - .5) * w * .6, py = kp.y + (Math.random() - .5) * w * .6, pz = kp.z;
  const lx = a.x + fx * 3, ly = a.y + 1.4, lz = a.z + fz * 3;
  let fov = 66 + 16 * kl(v / P.MAX, 0, 1.25) + (a.boost > 0 ? 6 : 0) + (vr.zeitlupe > 0 ? -6 : 0);
  // Kamerafahrt vom Rundflug hinter das Taxi (Schichtbeginn)
  const ib = vr.intro;
  if (ib) {
    ib.t += dt; const g = Math.min(1, ib.t / 1.7), h = sstep(0, .8, g), hy = sstep(.3, 1, g);
    px = lerp(ib.x, px, h); pz = lerp(ib.z, pz, h); py = lerp(ib.y, py, hy);
    k.position.set(px, py, pz); k.lookAt(lerp(ib.lx, lx, sstep(0, .75, g)), lerp(ib.ly, ly, sstep(0, .75, g)), lerp(ib.lz, lz, sstep(0, .75, g)));
    k.fov = lerp(ib.fov, fov, h); k.updateProjectionMatrix();
    if (g >= 1) vr.intro = null;
    return;
  }
  k.position.set(px, py, pz); k.lookAt(lx, ly, lz);
  k.fov = lerp(k.fov, fov, Math.min(1, 4 * dt)); k.updateProjectionMatrix();
}

// ----- Grafikstufen -----
const GRAFIK = {hoch: {name: "Hoch", pr: 1.5, nebel: 560, kontur: true, schatten: true, wiese: true}, mittel: {name: "Mittel", pr: 1.1, nebel: 470, kontur: true, schatten: false, wiese: true}, leicht: {name: "Leicht", pr: .8, nebel: 360, kontur: false, schatten: false, wiese: false}};
function grafikAnwenden() {
  const g = GRAFIK[vr.grafik] || GRAFIK.mittel;
  if (vr.renderer) vr.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, g.pr));
  if (vr.szene) {
    vr.szene.fog.near = g.nebel * .28; vr.szene.fog.far = g.nebel; vr.kam.far = g.nebel + 60; vr.kam.updateProjectionMatrix();
    KONTUR.uniforms.nebelNah.value = g.nebel * .25; KONTUR.uniforms.nebelFern.value = g.nebel * .9;
    for (const o of vr.konturen) o.visible = g.kontur;
    for (const m of vr.welt.wiese || []) m.visible = g.wiese;
    // Echte Schatten nur bei „Hoch“ (kostet einen zweiten Durchgang)
    if (vr.renderer && vr.renderer.shadowMap.enabled !== g.schatten) {
      vr.renderer.shadowMap.enabled = g.schatten; vr.renderer.shadowMap.type = T.PCFSoftShadowMap; vr.sonne.castShadow = g.schatten;
      vr.szene.traverse(o => {
        if (!o.isMesh) return;
        const kontur = o.material?.isShaderMaterial || o.material === KONTUR;
        if (!kontur && !o.material?.isMeshBasicMaterial) { o.receiveShadow = g.schatten; o.castShadow = g.schatten && !o.userData.keinSchatten; }
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.needsUpdate = true);
      });
      if (vr.auto3d?.schatten) vr.auto3d.schatten.visible = !g.schatten;
    }
  }
}

// ----- Karten & Fahrer aus der Übergabe der Startseite -----
const legendaere = () => (UEBERGABE?.karten || []).filter(k => k && k.id);
function gewaehlteKarte() { const l = legendaere(), id = lsGet("vrKarteWahl", ""); return l.find(k => k.id === id) || null; }
function fahrerListe() { const s = new Set(["standard", ...(UEBERGABE?.skins || [])]); if (UEBERGABE?.skin) s.add(UEBERGABE.skin); return [...s]; }

// ----- Menüs -----
function menueZeigen(art, daten = {}) {   // beim Neuzeichnen desselben Menüs (Schalter, Modus) die Scrollposition behalten
  const box = $("#vrMenue"), gleich = vr.menueArt === art && !box.hidden, sc = box.scrollTop;
  menueZeigenInnen(art, daten); if (gleich) box.scrollTop = sc;
}
function menueZeigenInnen(art, daten = {}) {
  const box = $("#vrMenue"), modus = vr.modusWahl || "arcade", rekord = lsGet(rekordKey(art === "ende" ? vr.modus : modus), 0), tag = lsGet("vrTag", {});
  vr.menueArt = art; box.hidden = false; document.body.classList.toggle("im-menue", art !== "pause" && art !== "karte");
  if (art === "karte") { grosseKarte(box); return; }
  if (art === "start") {
    const karten = legendaere(), wahl = gewaehlteKarte(), fahrer = fahrerListe();
    const kartenHTML = karten.length ? `<div class="vr-karten">${[{id: "", titel: "Ohne Karte"}, ...karten].map(k => {
        const f = k.id ? FAEHIGKEITEN[faehigkeitFuer(k)] : null, an = (wahl?.id || "") === k.id;
        return `<button type="button" class="vr-kk${an ? " an" : ""}" data-karte="${esc(k.id)}" aria-pressed="${an}">${k.bild ? `<img src="${esc(k.bild)}" alt="" loading="lazy">` : `<span class="vr-kk-leer">—</span>`}<b>${esc(k.titel)}</b>${f ? `<small>${f.icon} ${esc(f.name)}</small>` : ""}</button>`;
      }).join("")}</div>${wahl ? (() => { const f = FAEHIGKEITEN[faehigkeitFuer(wahl)]; return `<p class="vr-fae-text"><b>${f.icon} ${esc(f.name)}</b> ${esc(f.text)}${f.aktiv ? ` <kbd>E</kbd>` : " <em>(wirkt immer)</em>"}</p>`; })() : ""}`
      : `<p class="vr-klein">${UEBERGABE ? "Du hast noch keine legendäre Karte – jede legendäre Karte schaltet hier eine Fähigkeit frei (Zeitsprung, Schwebeflug, Nitro …)." : "Öffne das Taxi über die Startseite, dann kannst du hier eine legendäre Karte als Fähigkeit mitnehmen."}</p>`;
    const fahrerHTML = fahrer.length > 1 ? `<div class="vr-fahrer">${fahrer.map(s => `<button type="button" data-fahrer="${s}" class="${vr.fahrerSkin === s ? "an" : ""}">${esc(SKIN_NAMEN[s] || s)}</button>`).join("")}</div>` : "";
    const losText = modus === "parkour" ? "Level wählen 🏁" : modus === "kampf" ? "Losziehen 🥊" : modus === "bossrush" ? "Bossrush starten 👑" : modus === "frei" ? "Losfahren 🗺️" : "Schicht starten 🚕";
    const steuerung = `<li><kbd>W</kbd><kbd>↑</kbd> Gas</li><li><kbd>S</kbd><kbd>↓</kbd> Bremse</li><li><kbd>A</kbd><kbd>D</kbd> Lenken</li><li><kbd>Shift</kbd> Boost</li><li><kbd>Leertaste</kbd> Springen – immer Doppelsprung</li><li><kbd>Shift</kbd> in der Luft: Spiral-Dive (bis 3× pro Sprung)</li><li>Auf spitzen Dächern landen: First-Grind</li><li>In der Luft: <kbd>W</kbd><kbd>S</kbd> Salto · <kbd>A</kbd><kbd>D</kbd> Drehen</li><li>Mit <kbd>W</kbd> oder <kbd>S</kbd> gegen eine Hauswand springen: Wand hochfahren · auf Dächern landen</li><li>Schräg an eine Wand springen + <kbd>A</kbd>/<kbd>D</kbd> halten: Wallrun</li><li>Auf Schienen, Oberleitung, Brückengeländer und Neckarmauer landen: Grind</li><li>🐾 30 goldene Pfoten hoch über der Stadt</li><li>Mit Boost durch Bäume brettern</li><li><kbd>E</kbd> Fähigkeit</li>${modus === "frei" ? `<li><kbd>T</kbd> Karte &amp; Teleport</li>` : ""}<li><kbd>H</kbd> Hupe · <kbd>R</kbd> zurück auf die Straße · <kbd>C</kbd> Kamera · <kbd>M</kbd> Ton · <kbd>N</kbd> Musik</li>`;
    box.innerHTML = `<div class="vr-start">
      <header class="vr-panel vr-p-kopf"><div class="vr-logo"><h2>VOLVO<span>TAXI</span></h2><small>Tübingen</small></div>
        <p>Schnapp dir Fahrgäste und bring sie quer durch Tübingen ans Ziel – von der Altstadt hoch zur Morgenstelle, nach WHO, zum Sternplatz oder ins Französische Viertel. Schnelle Fahrten geben Extrazeit, Drifts, Sprünge und knappe Manöver bringen Trinkgeld.</p>
        <nav class="vr-kopf-knoepfe"><button type="button" class="vr-grau" data-vr="bestenliste">🌍 Bestenliste</button><button type="button" class="vr-grau" data-vr="padtest">🎮 Controller</button><a class="vr-grau" href="index.html">↩ Zur Seite</a></nav></header>
      <section class="vr-panel vr-p-modus" aria-label="Modus"><h3>Modus</h3>
        <div class="vr-modi">${Object.entries(MODI).map(([k, m]) => `<button type="button" data-modus="${k}" class="${modus === k ? "an" : ""}" aria-pressed="${modus === k}"><i>${m.icon}</i><b>${esc(m.name)}</b><small>${m.zeit ? (m.zeit >= 120 ? m.zeit / 60 + " Min." : m.zeit + " s") : "ohne Uhr"}</small></button>`).join("")}</div>
        <div class="vr-modus-info"><p>${esc(MODI[modus].text)}</p>
          ${rekord && !["frei", "parkour", "kampf", "bossrush"].includes(modus) ? `<p class="vr-rekord">🏆 Rekord: <b>${rekord} €</b></p>` : ""}
          ${modus === "frei" || modus === "kampf" ? `<p class="vr-klein">🌍 ${lsGet("vrOnline", true) ? "Online an: Du siehst alle, die gerade Freie Fahrt oder Straßenkampf spielen – Hupe (<b>H</b>), Emotes (<b>5</b>–<b>9</b>), Zusammenstöße und im Straßenkampf Kräftemessen." : "Online aus: Du spielst allein."}</p>` : ""}</div>
        <div class="vr-start-los"><button type="button" class="vr-los" data-vr="start">${losText}</button>
          <p class="vr-klein">${tag.tag === heuteTag() ? "Sternenstaub hast du heute schon bekommen – fahr für den Rekord!" : "Einmal am Tag gibt's Sternenstaub für deine Einnahmen (bis 60 ✨)."}</p></div></section>
      <section class="vr-panel vr-p-fahrer" aria-label="Fahrerin und Karte"><h3>Am Steuer: ${esc(SKIN_NAMEN[vr.fahrerSkin] || "Die Katze")}</h3>${fahrerHTML || `<p class="vr-klein">Weitere Fahrerinnen schaltest du mit Fell-Karten im Gacha frei.</p>`}
        <h3>Legendäre Karte</h3>${kartenHTML}</section>
      <section class="vr-panel vr-p-optionen" aria-label="Einstellungen"><h3>Einstellungen</h3>${einstellungenHTML(true)}
        <p class="vr-pad-status" id="vrPadStatus"></p></section>
      <details class="vr-panel vr-p-steuer"${innerWidth > 900 && !document.body.classList.contains("touch") ? " open" : ""}><summary><h3>Steuerung</h3></summary><ul class="vr-steuerung">${steuerung}</ul></details>
      <p class="vr-quelle">Kartendaten © OpenStreetMap-Mitwirkende (ODbL) · Höhendaten: Mapzen Terrain Tiles</p></div>`;
  } else if (art === "pause") {
    box.innerHTML = `<div class="vr-karte-box klein"><h2>PAUSE</h2><div class="vr-knoepfe senkrecht"><button type="button" class="vr-los" data-vr="weiter">Weiter</button>${window.KAMPF && vr.modus === "kampf" ? `<button type="button" class="vr-los" data-vr="kampfskills">🥊 Kampf-Fähigkeiten <small>(${taste("BACK")})</small></button><button type="button" class="vr-grau" data-vr="kampfhilfe">🎮 Steuerung</button><button type="button" class="vr-grau" data-vr="kombos">📜 Kombo-Liste</button>` : ""}${window.PARKOUR?.aktiv && vr.modus === "parkour" ? `<button type="button" class="vr-los" data-vr="pkcp">↺ Zum Checkpoint <small>(R)</small></button><button type="button" class="vr-grau" data-vr="pkneu">⟲ Level neu starten</button><button type="button" class="vr-grau" data-vr="pkauswahl">🏁 Level-Auswahl</button>` : ""}${onlinePauseHTML()}<button type="button" class="vr-grau" data-vr="bestenliste">🌍 Bestenliste</button><button type="button" class="vr-grau" data-vr="padtest">🎮 Controller testen</button>${ohneUhr() && vr.modus !== "parkour" ? `<button type="button" class="vr-los" data-vr="karte">🗺️ Karte &amp; Teleport <small>(T)</small></button>` : ""}${vr.modus !== "parkour" ? `<button type="button" class="vr-grau" data-vr="start">Neu starten</button>` : ""}${vr.modus === "frei" ? `<button type="button" class="vr-grau" data-vr="fertig">Fahrt beenden &amp; Bilanz</button>` : ""}<button type="button" class="vr-grau" data-vr="menue">${ohneUhr() ? "Zum Menü" : "Schicht beenden"}</button></div><div class="vr-pause-ton">${einstellungenHTML(false)}</div></div>`;
  } else if (art === "ende") {
    const s = daten;
    box.innerHTML = `<div class="vr-karte-box"><h2>${s.frei ? "FAHRT<span>VORBEI</span>" : "SCHICHT<span>VORBEI</span>"}</h2>
      <div class="vr-ergebnis"><b>${s.geld} €</b><small>${s.frei ? `Freie Fahrt · ${Math.round(s.dauer / 60)} Min. unterwegs` : s.neuerRekord ? `🏆 Neuer Rekord (${esc(MODI[vr.modus].name)})!` : `Rekord ${esc(MODI[vr.modus].name)}: ${rekord} €`}</small></div>
      <div class="vr-werte"><span><b>${s.fahrten}</b>Fahrten</span><span><b>${s.trinkgeld} €</b>Trinkgeld</span><span><b>${s.salti || 0}</b>Tricks</span><span><b>${s.sprung.toFixed(1)} s</b>längster Sprung</span><span><b>${s.umgefahren}</b>umgefahren</span><span><b>${s.baden}×</b>im Neckar</span></div>
      ${s.frei ? `<p class="vr-klein">In der Freien Fahrt gibt es keinen Sternenstaub – dafür einen der Schicht-Modi spielen.</p>` : s.lohn ? `<p class="vr-lohn">+${s.lohn} ✨ Sternenstaub</p><p class="vr-klein">Wird gutgeschrieben, sobald du zur Seite zurückgehst.</p>` : `<p class="vr-klein">${s.schonHeute ? "Sternenstaub gibt es einmal am Tag – morgen wieder!" : "Für Sternenstaub brauchst du ein paar Euro mehr."}</p>`}
      <div class="vr-knoepfe"><button type="button" class="vr-los" data-vr="start">Nochmal</button><button type="button" class="vr-grau" data-vr="menue">Menü</button><a class="vr-grau" href="index.html">Zur Seite</a></div></div>`;
  }
}
function menueAktualisieren() { if (vr.menueArt === "start" && vr.zustand === "menue") menueZeigen("start"); else if (vr.zustand === "pause" && vr.menueArt === "pause") menueZeigen("pause"); }
// Straßenkampf liegt in einer eigenen Datei und wird erst geladen, wenn man ihn spielt
function parkourLaden() {
  return window.PARKOUR ? Promise.resolve() : new Promise((ok, fehler) => {
    const sc = document.createElement("script"); const v = V || (document.querySelector('script[src*="taxi/spiel.js"]')?.src.split("v=")[1] || ""); sc.src = `taxi/parkour.js${v ? "?v=" + v : ""}`; sc.onload = () => window.PARKOUR ? ok() : fehler(new Error("parkour")); sc.onerror = fehler; document.body.appendChild(sc);
  });
}
function kampfLaden() {
  return window.KAMPF ? Promise.resolve() : new Promise((ok, fehler) => {
    const sc = document.createElement("script"); const v = V || (document.querySelector('script[src*="taxi/spiel.js"]')?.src.split("v=")[1] || ""); sc.src = `taxi/kampf.js${v ? "?v=" + v : ""}`; sc.onload = () => window.KAMPF ? ok() : fehler(new Error("kampf")); sc.onerror = fehler; document.body.appendChild(sc);
  });
}
function spielStarten() {
  if (["kampf", "bossrush"].includes(vr.modusWahl || "arcade") && !window.KAMPF) {
    const b = document.querySelector('[data-vr="start"]'); if (b) { b.disabled = true; b.textContent = "Lädt Straßenkampf …"; }
    kampfLaden().then(() => spielStarten()).catch(() => { if (b) { b.disabled = false; b.textContent = "Schicht starten 🚕"; } meldungZeigen("Der Straßenkampf konnte nicht geladen werden – prüf die Verbindung.", "rot"); });
    return;
  }
  if ((vr.modusWahl || "arcade") === "parkour") {   // Parkour: erst ein Level wählen
    if (!window.PARKOUR) { const b = document.querySelector('[data-vr="start"]'); if (b) { b.disabled = true; b.textContent = "Lädt Parkour …"; }
      parkourLaden().then(() => spielStarten()).catch(() => { if (b) { b.disabled = false; b.textContent = "Level wählen 🏁"; } meldungZeigen("Der Parkour-Modus konnte nicht geladen werden – prüf die Verbindung.", "rot"); }); return; }
    if (!vr.pkLevel) { window.PARKOUR.levelMenue(); return; }
  }
  tonStart(); window.KAMPF?.beenden(); window.PARKOUR?.beenden();
  // Im Parkour gibt es keine Katzen-Fähigkeiten – außer in Gimmick-Leveln, die eine bestimmte Fähigkeit fest mitbringen
  const pk = (vr.modusWahl || "arcade") === "parkour", karte = pk ? null : gewaehlteKarte(), faeId = pk ? window.PARKOUR?.faehigkeit(vr.pkLevel) : karte ? faehigkeitFuer(karte) : null;
  vr.fae = faeId ? {id: faeId, karte, cd: 0} : null;
  const fk = $("#vrFae");
  fk.hidden = !vr.fae;
  if (vr.fae) { const f = FAEHIGKEITEN[vr.fae.id]; fk.innerHTML = `${karte?.bild ? `<img src="${esc(karte.bild)}" alt="">` : ""}<b>${f.icon}</b><small>${esc(f.name)}${f.aktiv ? " · E" : ""}</small>`; fk.classList.toggle("passiv", !f.aktiv); }
  $("#vrFaeTouch").hidden = !(vr.fae && FAEHIGKEITEN[vr.fae.id].aktiv);
  const start = vr.ziele.find(z => z.n === "Hauptbahnhof") || vr.ziele[0], n = naechsteStrasse(start.x, start.z);
  vr.auto = autoNeu(start.x, start.z, n.s ? Math.atan2(-n.s.dx, -n.s.dz) : 0);
  vr.kamTh = null; vr.kamPos = null; vr.verlauf = []; vr.zeitlupe = 0;
  if (vr.kam) { const ziel = W.orte["Stiftskirche"]; vr.intro = vr.zustand === "menue" || vr.zustand === "ende" ? {t: 0, x: vr.kam.position.x, y: vr.kam.position.y, z: vr.kam.position.z, lx: ziel[0], ly: 8, lz: ziel[1], fov: vr.kam.fov} : null; }
  gaesteAufraeumen(); for (const p of vr.passanten || []) entsorgen(p.g); vr.passanten = [];
  if (vr.auto3d) { vr.auto3d.pitch = 0; vr.auto3d.feder = vr.auto3d.federV = 0; }
  vr.bossrush = vr.modusWahl === "bossrush"; vr.modus = vr.bossrush ? "kampf" : vr.modusWahl || "arcade"; vr.startUhr = performance.now(); vr.fahrzeit = 0;
  vr.geld = 0; vr.zeit = MODI[vr.modusWahl || vr.modus]?.zeit ?? 0; vr.fahrt = null; vr.combo = {n: 0, t: 0}; vr.driftZeit = 0; vr.platsch = 0; vr.wackeln = 0;
  vr.statistik = {fahrten: 0, trinkgeld: 0, drifts: 0, sprung: 0, umgefahren: 0, baden: 0};
  for (const f of vr.fahrgaeste || []) entsorgen(f.g);
  vr.fahrgaeste = []; fahrtEnde();
  tasten.clear(); touch.clear();
  vr.zustand = "spiel"; $("#vrMenue").hidden = true; document.body.classList.remove("im-menue"); vr.menueArt = ""; document.activeElement?.blur?.(); document.body.classList.toggle("frei", ohneUhr());
  musikSpielen(true);
  const sprTipp = document.body.classList.contains("touch") ? " · ⤒ springt (2×)" :  " · <b>Leertaste</b> springt (2×)";
  if (vr.modus !== "kampf" && vr.modus !== "parkour") meldungZeigen((vr.modus === "frei" ? `Freie Fahrt – Tübingen gehört dir!${document.body.classList.contains("touch") ? "" : " <b>T</b> = Karte"}` : vr.fae ? `Los geht's! ${FAEHIGKEITEN[vr.fae.id].icon} ${esc(FAEHIGKEITEN[vr.fae.id].name)} ist dabei.` : "Los geht's – such dir einen Fahrgast!") + sprTipp, "gruen");
  onlinePassend();
  tonEffekt("miau"); if (vr.modus === "kampf") window.KAMPF.starten({bossrush: vr.bossrush}); else if (vr.modus === "parkour") window.PARKOUR.starten(vr.pkLevel); else setTimeout(() => { if (vr.zustand === "spiel") tippZeigen("LOS!", 0); }, vr.intro ? 1300 : 50);
}
function spielEnde() {
  vr.zustand = "ende"; fahrtEnde(); gaesteAufraeumen(); window.KAMPF?.beenden();
  const geld = vr.geld, frei = ohneUhr(), dauer = vr.fahrzeit || (performance.now() - vr.startUhr) / 1000;
  if (frei) { musikSpielen(true); menueZeigen("ende", {...vr.statistik, geld, frei, dauer}); return; }
  const rekord = lsGet(rekordKey(vr.modus), 0), neuerRekord = geld > rekord;
  if (neuerRekord) lsSet(rekordKey(vr.modus), geld);
  const tag = lsGet("vrTag", {}), schonHeute = tag.tag === heuteTag();
  let lohn = 0;
  if (!schonHeute) {
    lohn = Math.min(60, Math.round(geld / 3));
    if (lohn > 0) {
      const alt = lsGet("vrGutschrift", null);   // noch nicht abgeholte Gutschrift von früher bleibt erhalten
      lsSet("vrGutschrift", {id: Date.now(), tag: heuteTag(), staub: lohn + (alt?.staub || 0)});
      lsSet("vrTag", {tag: heuteTag(), lohn});
    }
  }
  musikSpielen(true);
  menueZeigen("ende", {...vr.statistik, geld, neuerRekord, lohn, schonHeute});
}
function pause(an) {
  if (an && vr.zustand === "spiel") { vr.zustand = "pause"; menueZeigen("pause"); ton.ctx?.suspend?.(); musik.el?.pause(); }
  else if (!an && (vr.zustand === "pause" || vr.zustand === "karte")) { const km = $("#kampfMenue"); if (km) km.hidden = true; vr.zustand = "spiel"; document.activeElement?.blur?.(); $("#vrMenue").hidden = true; tasten.clear(); touch.clear(); ton.ctx?.resume?.(); musikSpielen(true); vr.letzt = 0; }
}
function groesse() {
  if (!vr.renderer) return;
  const b = window.innerWidth, h = window.innerHeight;
  vr.renderer.setSize(b, h, false); vr.kam.aspect = b / h; vr.kam.updateProjectionMatrix();
}

// ----- Start der Seite -----
async function taxiStarten() {
  vr.stumm = !!lsGet("vrStumm", false);
  vr.modusWahl = MODI[lsGet("vrModus", "arcade")] ? lsGet("vrModus", "arcade") : "arcade";
  vr.grafik = lsGet("vrGrafik", matchMedia("(pointer: coarse)").matches ? "mittel" : "hoch");
  vr.fahrerSkin = UEBERGABE?.skin && SKINS[UEBERGABE.skin === "volvo" ? "standard" : UEBERGABE.skin] ? UEBERGABE.skin : "standard";
  const lade = $("#vrLaden");
  musikVorbereiten();
  document.addEventListener("pointerdown", () => tonStart(), {once: true});   // Ton (und Musik) erst nach der ersten Eingabe – so wollen es die Browser
  document.addEventListener("keydown", () => tonStart(), {once: true});
  $("#vrKarte").addEventListener("click", () => { if (ohneUhr() && vr.zustand === "spiel") karteUmschalten(); });
  // Bedienung
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-vr],[data-karte],[data-fahrer],[data-grafik],[data-musik],[data-motor],[data-online],[data-pvp],[data-emote],[data-zu-spieler],[data-modus]"); if (!b) return;
    if (b.hasAttribute("data-online")) { lsSet("vrOnline", !lsGet("vrOnline", true)); onlinePassend(); menueZeigen(vr.zustand === "pause" ? "pause" : "start"); return; }
    if (b.hasAttribute("data-pvp")) { lsSet("vrPvp", !lsGet("vrPvp", true)); menueZeigen("pause"); return; }
    if (b.dataset.emote != null) { window.ONLINE?.emote(+b.dataset.emote); pause(false); return; }
    if (b.dataset.zuSpieler) { const sp = window.ONLINE?.liste().find(x => x.key === b.dataset.zuSpieler); if (sp) teleport(null, sp.x + 6, sp.z + 6); return; }
    if (b.dataset.modus) { vr.modusWahl = b.dataset.modus; lsSet("vrModus", vr.modusWahl); menueZeigen("start"); return; }
    if (b.dataset.karte != null) { lsSet("vrKarteWahl", b.dataset.karte); menueZeigen("start"); return; }
    if (b.dataset.fahrer) { vr.fahrerSkin = b.dataset.fahrer; fahrerSetzen(vr.fahrerSkin); tonStart(); tonEffekt("miau"); menueZeigen("start"); return; }
    if (b.dataset.grafik) { vr.grafik = b.dataset.grafik; lsSet("vrGrafik", vr.grafik); grafikAnwenden(); menueZeigen("start"); return; }
    if (b.hasAttribute("data-musik")) { tonStart(); lsSet("vrMusik", !lsGet("vrMusik", true)); musikSpielen(true); menueZeigen(vr.zustand === "pause" ? "pause" : "start"); return; }
    if (b.hasAttribute("data-motor")) { tonStart(); lsSet("vrMotor", !lsGet("vrMotor", true)); menueZeigen(vr.zustand === "pause" ? "pause" : "start"); return; }
    const was = b.dataset.vr;
    if (was === "start") spielStarten(); else if (was === "pause") pause(true); else if (was === "weiter") pause(false);
    else if (was === "menue") { window.ONLINE?.beenden(); vr.zustand = "menue"; fahrtEnde(); gaesteAufraeumen(); window.KAMPF?.beenden(); window.PARKOUR?.beenden(); vr.pkLevel = null; menueZeigen("start"); musikSpielen(true); }
    else if (was === "pkcp") { pause(false); window.PARKOUR?.zumCheckpoint(); }
    else if (was === "pkneu") { pause(false); window.PARKOUR?.neustart(); }
    else if (was === "pkauswahl") { vr.zustand = "menue"; window.PARKOUR?.levelMenue(); }
    else if (was === "kampfskills") window.KAMPF?.menue("skills");
    else if (was === "kampfhilfe") window.KAMPF?.menue("hilfe");
    else if (was === "kombos") window.KAMPF?.menue("kombos");
    else if (was === "padtest") padTestOeffnen();
    else if (was === "bestenliste") blOeffnen(vr.zustand === "pause" ? "pause" : vr.menueArt === "pklevel" || vr.menueArt === "pkende" ? vr.menueArt : "start");
    else if (was === "fae") faehigkeitAusloesen();
    else if (was === "karte") { vr.zustand = "karte"; menueZeigen("karte"); }
    else if (was === "tp") teleport(b.dataset.ort);
    else if (was === "fertig") { vr.zustand = "spiel"; spielEnde(); }
  });
  document.querySelectorAll("[data-t]").forEach(b => {
    const an = e => { e.preventDefault(); touch.add(b.dataset.t); b.classList.add("an"); try { b.setPointerCapture(e.pointerId); } catch {} if (vr.zustand === "spiel") tonStart(); if (b.dataset.t === "fae") faehigkeitAusloesen(); if (b.dataset.t === "spr") springen(); };
    const aus = () => { touch.delete(b.dataset.t); b.classList.remove("an"); };
    b.addEventListener("pointerdown", an); b.addEventListener("pointerup", aus); b.addEventListener("pointercancel", aus); b.addEventListener("lostpointercapture", aus);
    b.addEventListener("contextmenu", e => e.preventDefault());
  });
  if (matchMedia("(pointer: coarse)").matches) document.body.classList.add("touch");
  window.addEventListener("pointerdown", e => { if (e.pointerType === "touch") document.body.classList.add("touch"); }, {passive: true});
  document.addEventListener("keydown", tasteRunter); document.addEventListener("keyup", tasteHoch);
  window.addEventListener("blur", () => tasten.clear());
  document.addEventListener("visibilitychange", () => { if (document.hidden) { pause(true); musik.el?.pause(); } });
  window.addEventListener("resize", groesse);
  for (const [id, kl_] of [["#vrGeld", "plus"], ["#vrZeit", "bonus"], ["#vrFahrt", "rein"]]) $(id).addEventListener("animationend", e => { if (e.animationName !== "puls") e.currentTarget.classList.remove(kl_); });
  // Laden: three.js und Weltdaten gleichzeitig
  try {
    const [modul, welt] = await Promise.all([import(THREE_URL), fetch(`taxi/welt.json${V ? "?v=" + V : ""}`).then(r => { if (!r.ok) throw new Error("welt"); return r.json(); })]);
    T = modul; lade.querySelector("p").textContent = "Tübingen wird gebaut …";
    await new Promise(r => setTimeout(r, 30));
    weltLesen(welt);
    const fein = !matchMedia("(pointer: coarse)").matches;
    vr.renderer = new T.WebGLRenderer({canvas: $("#taxi3d"), antialias: fein, powerPreference: "high-performance"});
    vr.renderer.outputColorSpace = T.SRGBColorSpace;
    szeneBauen(); grafikAnwenden(); groesse();
    vr.auto = autoNeu(vr.ziele[0].x, vr.ziele[0].z, 0); vr.fahrgaeste = [];
  } catch (e) {
    console.error(e);
    lade.innerHTML = `<h2>HOPPLA</h2><p>Das Spiel konnte nicht geladen werden. Prüf deine Internetverbindung und lade die Seite neu.</p><a class="vr-grau" href="index.html">Zur Seite</a>`;
    return;
  }
  lade.hidden = true;
  // Direktstart aus der Seite (z. B. „3-Minuten-Fahrt“ oder „Straßenkampf“ in der Gacha-Navigation)
  const direkt = UEBERGABE?.modus && MODI[UEBERGABE.modus] && Date.now() - (UEBERGABE.zeit || 0) < 180000 ? UEBERGABE.modus : null;
  if (direkt) { vr.modusWahl = direkt; lsSet("vrModus", direkt); lsSet("vrUebergabe", {...UEBERGABE, modus: null}); }
  vr.zustand = "menue"; menueZeigen("start");
  if (direkt) setTimeout(() => { if (vr.zustand === "menue" && vr.menueArt === "start") spielStarten(); }, 250);
  vr.raf = requestAnimationFrame(schleife);
}
// ----- Menüs mit dem Controller bedienen: Steuerkreuz/Stick wählt, A bestätigt, B zurück -----
function padMenue() {
  if (!PAD.gp || PAD.test) return;
  const boxen = [...document.querySelectorAll("#kampfMenue:not([hidden]), #vrMenue:not([hidden])")]; const box = boxen[boxen.length - 1]; if (!box) return;
  const ziele = [...box.querySelectorAll("button:not([disabled]), a.vr-grau, a.vr-los, [data-pad]")].filter(e => e.offsetParent !== null);
  if (!ziele.length) return;
  let akt = ziele.includes(document.activeElement) ? document.activeElement : null;
  if (!akt && (PAD.achsen.some(Boolean) || PAD.jetzt.some(Boolean))) { akt = box.querySelector(".vr-los:not([disabled]), [data-pad].an, [data-pad]") || ziele[0]; akt.focus({preventScroll: true}); akt.classList.add("pad-fokus"); return; }
  PAD.navT = Math.max(0, PAD.navT - 1 / 60);
  let dx = (padDruck(KN.RECHTS) ? 1 : 0) - (padDruck(KN.LINKS) ? 1 : 0), dy = (padDruck(KN.RUNTER) ? 1 : 0) - (padDruck(KN.HOCH) ? 1 : 0);
  if (!dx && !dy && PAD.navT <= 0) { const [sx, sy] = PAD.achsen; if (Math.abs(sx) > .6 || Math.abs(sy) > .6) { if (Math.abs(sx) > Math.abs(sy)) dx = Math.sign(sx); else dy = Math.sign(sy); PAD.navT = .22; } }
  if (!PAD.achsen[0] && !PAD.achsen[1]) PAD.navT = 0;
  if ((dx || dy) && akt) {
    const r0 = akt.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2; let best = null, bw = 1e9;
    for (const e of ziele) { if (e === akt) continue; const r = e.getBoundingClientRect(), ex = r.left + r.width / 2 - cx, ey = r.top + r.height / 2 - cy;
      const haupt = dx ? ex * dx : ey * dy, neben = dx ? Math.abs(ey) : Math.abs(ex); if (haupt <= 4) continue; const w = haupt + neben * 2.2; if (w < bw) { bw = w; best = e; } }
    if (best) { akt.classList.remove("pad-fokus"); best.focus({preventScroll: true}); best.classList.add("pad-fokus"); best.scrollIntoView({block: "nearest", inline: "nearest"}); best.dispatchEvent(new CustomEvent("padfokus", {bubbles: true})); }
  }
  if (padDruck(KN.A) && akt) akt.click();
  if (padDruck(KN.B) || padDruck(KN.START)) {
    if (box.id === "kampfMenue") window.KAMPF?.menueZurueck();
    else if (vr.zustand === "pause" || vr.zustand === "karte") pause(false);
  }
  if (padDruck(KN.LB) || padDruck(KN.RB)) box.dispatchEvent(new CustomEvent("padreiter", {detail: padDruck(KN.RB) ? 1 : -1}));
}
// nur für Tests
window.__taxi = {vr, W, P, KOLL, SEG, GRIND, schleife, passantBauen, firstNachbar, linienPunkt, bodenY, autoNeu, physikSchritt, faehigkeitFuer, FAEHIGKEITEN, springen, teleport, strassenPunkt, PAD, KN, kampfLaden, naechsteStrasse, wasserBei, kollNahe, dachHoehe, gelaende, dachBei, gehwegZiel, staubPuff, einsteigen, aussteigen, hindernisBei, kamSicht, get T() { return T; }};
taxiStarten();

// ---------- Große Karte (Freie Fahrt): zu wichtigen Orten teleportieren ----------
const TP_ORTE = [["Marktplatz", "🏛️"], ["Stiftskirche", "⛪"], ["Schloss Hohentübingen", "🏰"], ["Hölderlinturm", "🗼"], ["Neckarinsel", "🌳"], ["Neue Aula", "🎓"],
  ["Mensa Wilhelmstraße", "🍝"], ["Alter Botanischer Garten", "🐈", "Pippin (Botanischer Garten)"], ["Hauptbahnhof", "🚉"], ["Sternplatz", "⭐"], ["Französisches Viertel", "🥐"],
  ["Loretto", "🎠"], ["Morgenstelle", "🔬"], ["Klinikum Schnarrenberg", "🏥"], ["Wassersilo", "🚰"], ["Anlagensee", "🦆"], ["Kunsthalle", "🖼️"], ["Clubhaus", "🎸"], ["Uhlanddenkmal", "🗿"], ["Neckarmüller", "🍺"]];
function strassenPunkt(x, z) {
  let best = null, bd = 1e9;
  for (const s of SEG.strasse) {
    if (s.k === 4) continue;
    const t = kl(((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.L, .1, .9), px = s.ax + (s.bx - s.ax) * t, pz = s.az + (s.bz - s.az) * t, d = Math.hypot(x - px, z - pz);
    if (d < bd && imFeld(px, pz, 20) && !brueckeBei(px, pz)) { bd = d; best = {x: px, z: pz, th: Math.atan2(-s.dx, -s.dz)}; }
  }
  return best;
}
function brueckeBei(x, z) { return W.bruecken.some(b => Math.hypot(x - (b.a[0] + b.b[0]) / 2, z - (b.a[1] + b.b[1]) / 2) < 18); }
function grosseKarte(box) {
  const {c} = vr.karteBg ??= karteHintergrund(), a = vr.auto, B = G.x1 - G.x0, H = G.z1 - G.z0, pc = (x, z) => [(x - G.x0) / B * 100, (z - G.z0) / H * 100];
  const punkte = TP_ORTE.filter(([n]) => W.orte[n]).map(([n, ic, label]) => { const [l, t] = pc(...W.orte[n]); return `<button type="button" class="vr-gk-ort" data-vr="tp" data-ort="${esc(n)}" style="left:${l}%;top:${t}%" title="${esc(label || n)}"><i>${ic}</i><span>${esc(label || n)}</span></button>`; }).join("");
  const hallo = new Set(lsGet("vrKatzenHallo", []));
  const katzenPunkte = (vr.welt.katzen || []).filter(k => k.name !== "Pippin").map(k => { const [l, t] = pc(k.x, k.z), da = hallo.has(k.name);
    return `<button type="button" class="vr-gk-ort katze${da ? "" : " fremd"}" data-vr="tp" data-ort="katze:${esc(k.name)}" style="left:${l}%;top:${t}%" title="${da ? esc(k.name) : "Unbekannte Katze"}"><i>${da ? "🐈" : "❔"}</i><span>${da ? esc(k.name) : "Unbekannte Katze"}</span></button>`; }).join("");
  const pfotenPunkte = (vr.welt.pfoten || []).filter(p => !p.hab).map(p => { const [l, t] = pc(p.x, p.z); return `<i class="vr-gk-pfote" style="left:${l}%;top:${t}%"></i>`; }).join("");
  const [al, at] = pc(a.x, a.z);
  box.innerHTML = `<div class="vr-karte-box vr-gk"><h2>TÜBINGEN<span>KARTE</span></h2>
    <p class="vr-klein">Tipp auf einen Ort zum Hinteleportieren – oder irgendwo auf eine Straße. ❔ = eine Katze, der du noch nicht Hallo gesagt hast, gelbe Punkte = goldene Pfoten. <b>T</b> oder <b>Esc</b> schließt die Karte.</p>
    <div class="vr-gk-feld" style="aspect-ratio:${B}/${H}"><img alt="" src="${c.toDataURL("image/jpeg", .82)}">${pfotenPunkte}${punkte}${katzenPunkte}<b class="vr-gk-ich" style="left:${al}%;top:${at}%;transform:translate(-50%,-50%) rotate(${-a.th}rad)">▲</b></div>
    <div class="vr-knoepfe"><button type="button" class="vr-los" data-vr="weiter">Weiterfahren</button></div></div>`;
  box.querySelector(".vr-gk-feld").addEventListener("click", e => {
    if (e.target.closest(".vr-gk-ort")) return;
    const r = e.currentTarget.getBoundingClientRect();
    teleport(null, G.x0 + (e.clientX - r.left) / r.width * B, G.z0 + (e.clientY - r.top) / r.height * H);
  });
}
function karteUmschalten() {
  if (vr.modus === "parkour" && vr.zustand === "spiel") return;   // im Parkour gibt es keine Teleport-Karte
  if (vr.zustand === "spiel") { vr.zustand = "karte"; menueZeigen("karte"); ton.ctx?.suspend?.(); }
  else if (vr.zustand === "karte") pause(false);
}
function teleport(ort, x, z) {
  const katze = ort?.startsWith("katze:") ? vr.welt.katzen.find(k => k.name === ort.slice(6)) : null;
  if (katze) { x = katze.x; z = katze.z; ort = katze.name; }
  else if (ort) [x, z] = ort === "Alter Botanischer Garten" && vr.welt.pippin ? [vr.welt.pippin.x, vr.welt.pippin.z] : W.orte[ort];
  const p = strassenPunkt(x, z); if (!p) return;
  const a = vr.auto; Object.assign(a, autoNeu(p.x, p.z, p.th)); a.sicher = {x: p.x, z: p.z, th: p.th}; vr.verlauf.length = 0; vr.platsch = 0;
  if (vr.auto3d) vr.auto3d.pitch = 0;
  window.KAMPF?.nachTeleport();
  pause(false); effekt("zeitsprung"); tonEffekt("kraft"); vr.kamPos = null; vr.kamTh = null; staubPuff(p.x, bodenY(p.x, p.z) + .4, p.z, 10, "#c9f2ff", 1, 4, 2);
  meldungZeigen(ort ? `Teleportiert: <b>${esc(ort === "Alter Botanischer Garten" ? "Pippin im Botanischen Garten" : ort)}</b>` : "Teleportiert!", "gruen");
}

// ----- Weltweite Bestenliste (Supabase) -----
// Angemeldet wird auf der Startseite (Gacha → Account). Diese Seite liest nur Adresse, öffentlichen Schlüssel und – solange
// gültig – die Anmeldung aus dem Browser-Speicher. Lesen geht immer, melden nur angemeldet.
const BL = {tab: "pk", cache: null, zeit: 0, detail: {}, zurueck: "start"};
function blZugang() {
  try {
    const z = JSON.parse(localStorage.getItem("kontoZugang") || "null"); if (!z?.url || !z?.key) return null;
    const ref = new URL(z.url).hostname.split(".")[0]; let tok = null, uid = null;
    try { const s = JSON.parse(localStorage.getItem(`sb-${ref}-auth-token`) || "null"); if (s?.access_token && (s.expires_at || 0) * 1000 > Date.now() + 30000) { tok = s.access_token; uid = s.user?.id || null; } } catch {}
    return {url: z.url, key: z.key, tok, uid};
  } catch { return null; }
}
async function blRpc(fn, args) {
  const z = blZugang(); if (!z) throw new Error("kein_zugang");
  const h = {apikey: z.key, "Content-Type": "application/json"}; if (z.tok) h.Authorization = "Bearer " + z.tok;
  const r = await fetch(`${z.url}/rest/v1/rpc/${fn}`, {method: "POST", headers: h, body: JSON.stringify(args || {})});
  if (!r.ok) throw new Error("http_" + r.status); return r.json();
}
function blMeine() {
  const r = {}, pk = (lsGet("parkourDaten", {}) || {}).level || {};
  for (const [id, d] of Object.entries(pk)) if (/^[a-z0-9]{1,24}$/.test(id) && d && +d.best > 0) r["pk:" + id] = +d.best;
  for (const m of ["arcade", "lang", "marathon"]) { const v = +lsGet(rekordKey(m), 0) || 0; if (v > 0) r["taxi:" + m] = v; }
  const k = lsGet("kampfDaten", {}) || {}; if (+k.siege > 0) r["kampf:siege"] = +k.siege; if (+k.besteKombo > 0) r["kampf:kombo"] = +k.besteKombo; if (+k.bossrushBest > 0) r["kampf:bossrush"] = +k.bossrushBest;
  return r;
}
async function blMelden() {   // eigene Rekorde melden (nur wenn angemeldet und sich etwas geändert hat)
  const z = blZugang(); if (!z?.tok) return false;
  const r = blMeine(), h = z.uid + ":" + JSON.stringify(Object.keys(r).sort().map(k => [k, r[k]]));
  if (!Object.keys(r).length || lsGet("kontoBlGemeldet", "") === h) return true;
  try { await blRpc("taxi_rekorde_melden", {p_rekorde: r}); lsSet("kontoBlGemeldet", h); BL.cache = null; BL.detail = {}; return true; } catch { return false; }
}
function blWertText(art, w) {
  if (w == null) return "–";
  if (art.startsWith("pk:") || art === "kampf:bossrush") { const t = +w; return `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, "0")}`; }
  if (art.startsWith("taxi:")) return `${Math.round(w).toLocaleString("de-DE")} €`;
  return art === "kampf:kombo" ? `${w} Treffer` : `${w} Siege`;
}
function blKategorien(tab) {
  if (tab === "pk") return (window.PARKOUR?._intern.LEVEL || []).map((l, i) => ({art: "pk:" + l.id, name: `${i + 1}. ${l.name}`, klein: l.fae ? "Gimmick" : ""}));
  if (tab === "taxi") return ["arcade", "lang", "marathon"].map(m => ({art: "taxi:" + m, name: `${MODI[m].icon} ${MODI[m].name}`, klein: MODI[m].zeit >= 120 ? MODI[m].zeit / 60 + " Min." : MODI[m].zeit + " s"}));
  return [{art: "kampf:bossrush", name: "👑 Bossrush", klein: "Bestzeit, alle Bosse"}, {art: "kampf:siege", name: "🥊 Gewonnene Kämpfe", klein: "insgesamt"}, {art: "kampf:kombo", name: "🌀 Längste Kombo", klein: "Treffer am Stück"}];
}
async function blOeffnen(zurueck) {
  if (zurueck) BL.zurueck = zurueck;
  if (!window.PARKOUR) { try { await parkourLaden(); } catch {} }
  vr.menueArt = "bestenliste"; const box = $("#vrMenue"); box.hidden = false; document.body.classList.add("im-menue");
  const z = blZugang();
  const tabs = [["pk", "🏁 Parkour"], ["taxi", "🚕 Taxi"], ["kampf", "🥊 Straßenkampf"]].map(([k, n]) => `<button type="button" class="${BL.tab === k ? "an" : ""}" data-bl-tab="${k}">${n}</button>`).join("");
  box.innerHTML = `<div class="vr-karte-box bl-box"><h2>BESTEN<span>LISTE</span><small>weltweit</small></h2><div class="vr-optionen bl-tabs">${tabs}</div>
    <div class="bl-liste" id="blListe"><p class="vr-klein">Lädt …</p></div>
    <p class="vr-klein bl-info">${!z ? "Öffne einmal die Startseite, damit die Bestenliste weiß, wo sie laden soll." : z.tok ? "Du bist angemeldet – deine Bestzeiten und Rekorde zählen automatisch." : "Nicht angemeldet: Melde dich auf der Startseite unter <b>Gacha → Account</b> mit Discord an, dann zählen deine Zeiten. Deine Rekorde werden dort auch nachgemeldet."}</p>
    <div class="vr-knoepfe"><button type="button" class="vr-grau" data-bl-zurueck>Zurück</button></div></div>`;
  box.querySelectorAll("[data-bl-tab]").forEach(b => b.addEventListener("click", () => { BL.tab = b.dataset.blTab; blOeffnen(); }));
  box.querySelector("[data-bl-zurueck]").addEventListener("click", blZurueck);
  const el = box.querySelector("#blListe"), meine = blMeine();
  if (z) {
    await blMelden();
    if (!BL.cache || Date.now() - BL.zeit > 60000) { try { BL.cache = await blRpc("taxi_uebersicht"); BL.zeit = Date.now(); } catch { BL.cache = null; } }
  }
  if (!el.isConnected || vr.menueArt !== "bestenliste") return;
  const ue = BL.cache || {}, kat = blKategorien(BL.tab);
  el.innerHTML = (z && !BL.cache ? `<p class="vr-klein">Die Bestenliste konnte gerade nicht geladen werden – unten stehen deine eigenen Rekorde.</p>` : "") + kat.map(k => {
    const u = ue[k.art], mein = u?.mein ?? meine[k.art];
    return `<button type="button" class="bl-zeile" data-bl-art="${k.art}"><span class="bl-name"><b>${esc(k.name)}</b>${k.klein ? `<small>${esc(k.klein)}</small>` : ""}</span>
      <span class="bl-wr">${u ? `🥇 <b>${blWertText(k.art, u.best)}</b><small>${esc(u.name)} · ${u.n} ${u.n === 1 ? "Eintrag" : "Einträge"}</small>` : `<small>noch kein Eintrag</small>`}</span>
      <span class="bl-du">${mein != null ? `<b>${blWertText(k.art, mein)}</b><small>${u?.platz ? `dein Platz ${u.platz}` : "du (lokal)"}</small>` : "<small>–</small>"}</span></button>`; }).join("");
  el.querySelectorAll("[data-bl-art]").forEach(b => b.addEventListener("click", () => blDetail(b.dataset.blArt)));
  const erst = el.querySelector("button"); if (PAD.aktiv && erst) { erst.focus({preventScroll: true}); erst.classList.add("pad-fokus"); }
}
async function blDetail(art) {
  const box = $("#vrMenue"), kat = [...blKategorien("pk"), ...blKategorien("taxi"), ...blKategorien("kampf")].find(k => k.art === art);
  box.innerHTML = `<div class="vr-karte-box bl-box"><h2>BESTEN<span>LISTE</span><small>${esc(kat?.name || art)}</small></h2><div class="bl-liste" id="blListe"><p class="vr-klein">Lädt …</p></div>
    <div class="vr-knoepfe"><button type="button" class="vr-grau" data-bl-uebersicht>Zur Übersicht</button></div></div>`;
  box.querySelector("[data-bl-uebersicht]").addEventListener("click", () => blOeffnen());
  const el = box.querySelector("#blListe");
  let liste; try { liste = BL.detail[art] && Date.now() - BL.detail[art].t < 60000 ? BL.detail[art].l : await blRpc("taxi_rangliste", {p_art: art}); BL.detail[art] = {t: Date.now(), l: liste}; }
  catch { if (el.isConnected) el.innerHTML = `<p class="vr-klein">Die Bestenliste konnte nicht geladen werden.</p>`; return; }
  if (!el.isConnected) return;
  const med = i => ["🥇", "🥈", "🥉"][i - 1] || i, u = BL.cache?.[art];
  el.innerHTML = liste.length ? liste.map(x => `<div class="bl-platz${x.ich ? " ich" : ""}"><span class="bl-p">${med(x.platz)}</span><b>${esc(x.name)}${x.ich ? " (du)" : ""}</b><span>${blWertText(art, x.wert)}</span></div>`).join("")
    + (u?.platz > 100 ? `<div class="bl-platz ich"><span class="bl-p">${u.platz}</span><b>du</b><span>${blWertText(art, u.mein)}</span></div>` : "")
    : `<p class="vr-klein">Hier hat noch niemand mit Account einen Eintrag – sei die oder der Erste!</p>`;
}
function blZurueck() {
  const z = BL.zurueck; BL.zurueck = "start";
  if (z === "pause") { vr.menueArt = "pause"; menueZeigen("pause"); }
  else if ((z === "pklevel" || z === "pkende") && window.PARKOUR) window.PARKOUR.levelMenue();
  else { vr.zustand = vr.zustand === "pause" ? "pause" : "menue"; menueZeigen(vr.zustand === "pause" ? "pause" : "start"); }
}
// Nach dem Ziel im Parkour: melden und den weltweiten Platz zeigen
async function blNachZiel(levelId, el) {
  const art = "pk:" + levelId, z = blZugang(); if (!z || !el) return;
  await blMelden(); BL.cache = null; delete BL.detail[art];
  try { const ue = await blRpc("taxi_uebersicht"); BL.cache = ue; BL.zeit = Date.now(); const u = ue[art]; if (!el.isConnected || !u) return;
    el.innerHTML = `🌍 Weltrekord <b>${blWertText(art, u.best)}</b> (${esc(u.name)})${u.platz ? ` · dein Platz <b>${u.platz}</b> von ${u.n}` : z.tok ? "" : " · melde dich auf der Startseite an, damit deine Zeit zählt"}`; el.hidden = false; } catch {}
}

// ----- Online (taxi/online.js): in Freier Fahrt und Straßenkampf sehen sich alle Spieler -----
function onlineLaden() {
  return window.ONLINE ? Promise.resolve() : new Promise((ok, fehler) => {
    const sc = document.createElement("script"); const v = V || (document.querySelector('script[src*="taxi/spiel.js"]')?.src.split("v=")[1] || ""); sc.src = `taxi/online.js${v ? "?v=" + v : ""}`; sc.onload = () => window.ONLINE ? ok() : fehler(new Error("online")); sc.onerror = fehler; document.body.appendChild(sc);
  });
}
function onlinePassend() {   // an in Freier Fahrt und Straßenkampf (nicht im Bossrush), sonst aus
  const soll = lsGet("vrOnline", true) && vr.zustand !== "menue" && (vr.modus === "frei" || (vr.modus === "kampf" && !vr.bossrush));
  if (soll) onlineLaden().then(() => { if (lsGet("vrOnline", true) && (vr.modus === "frei" || (vr.modus === "kampf" && !vr.bossrush))) window.ONLINE.starten(); }).catch(() => meldungZeigen("Der Online-Modus konnte nicht geladen werden.", "gelb"));
  else window.ONLINE?.beenden();
}
function onlinePauseHTML() {
  if (!(vr.modus === "frei" || (vr.modus === "kampf" && !vr.bossrush))) return "";
  const O = window.ONLINE, an = lsGet("vrOnline", true), leute = O?.an ? O.liste() : [];
  let h = `<button type="button" class="vr-grau" data-online>🌍 Online: ${an ? "an" : "aus"}</button>`;
  if (an && vr.modus === "kampf") h += `<button type="button" class="vr-grau" data-pvp>🥊 Andere dürfen mich hauen: ${lsGet("vrPvp", true) ? "ja" : "nein"}</button>`;
  if (O?.an) {
    h += `<div class="on-emotes">${O.EMOTES.map(([e, t], i) => `<button type="button" data-emote="${i}" title="${esc(t)} (Taste ${i + 5})">${e}</button>`).join("")}</div>`;
    h += leute.length ? `<div class="on-pliste"><small>Zu einem Spieler teleportieren:</small>${leute.slice(0, 8).map(p => `<button type="button" class="vr-grau" data-zu-spieler="${esc(p.key)}">${p.zuFuss ? "🐾" : "🚕"} ${esc(p.name)}</button>`).join("")}</div>`
      : `<p class="vr-klein">Gerade ist sonst niemand in Freier Fahrt oder im Straßenkampf.</p>`;
  } else if (an) h += `<p class="vr-klein">${window.ONLINE?.fehler ? "Keine Verbindung – du spielst allein." : "Verbindet …"}</p>`;
  return h;
}
// Bossrush vorbei: Ergebnis
window.bossrushErgebnis = r => {
  if (vr.modus !== "kampf" || !vr.bossrush) return;
  vr.zustand = "ende"; window.KAMPF?.beenden(); musikSpielen(true);
  const z = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`, box = $("#vrMenue");
  box.hidden = false; document.body.classList.add("im-menue"); vr.menueArt = "bossrush";
  box.innerHTML = `<div class="vr-karte-box"><h2>BOSS<span>RUSH</span><small>${r.sieg ? "geschafft!" : "K.O."}</small></h2>
    <div class="vr-ergebnis"><b>${r.sieg ? z(r.zeit) : `Runde ${r.runden + 1}/${r.gesamt}`}</b><small>${r.sieg ? (r.rekord ? "🏆 Neue Bestzeit!" : `Bestzeit: ${z(r.best)}`) : `${r.runden} von ${r.gesamt} Runden geschafft · ${z(r.zeit)}`}</small></div>
    ${r.lohn ? `<p class="vr-lohn">+${r.lohn.toLocaleString("de-DE")} € Kampfkasse</p>` : ""}
    <p class="vr-klein">${r.sieg ? "Deine Bestzeit landet in der weltweiten Bestenliste (Straßenkampf → Bossrush), wenn du angemeldet bist." : "Tipp: Zwischen den Runden gibt es 35 % Leben zurück – spar dir Heat für das Finale mit allen Bossen."}</p>
    <div class="vr-knoepfe"><button type="button" class="vr-los" data-vr="start">Nochmal 👑</button><button type="button" class="vr-grau" data-vr="bestenliste">🌍 Bestenliste</button><button type="button" class="vr-grau" data-vr="menue">Menü</button></div></div>`;
  if (typeof blMelden === "function") blMelden();
};

// ----- Einstellungen (Startmenü und Pause): Grafik, Lautstärke, Schalter, Farbstil der Startseite -----
const STILE_SEITE = [["weltall", "Weltall"], ["ff7", "FF VII"], ["smt", "Nocturne"], ["p3", "Persona 3"], ["aa", "Ace Attorney"], ["bc", "Black Clover"], ["dr", "Danganronpa"], ["sh2", "Silent Hill 2"], ["zls", "Zombie Land Saga"]];
function stilAnwenden() { const d = lsGet("design", "weltall"); document.body.dataset.design = STILE_SEITE.some(([k]) => k === d) ? d : "weltall"; }
stilAnwenden();
addEventListener("storage", e => { if (e.key === "design") stilAnwenden(); });   // Stil auf der Startseite geändert
function einstellungenHTML(mitGrafik) {
  const regler = (art, icon, name) => { const v = Math.round(lautWert(art) * 100); return `<label class="vr-regler"><span>${icon} ${name}</span><input type="range" min="0" max="100" step="1" value="${v}" data-laut="${art}" style="--wert:${v}%" aria-label="${name}-Lautstärke"><output>${v} %</output></label>`; };
  const schalter = (attr, name, an) => `<button type="button" class="vr-schalter${an ? " an" : ""}" ${attr} aria-pressed="${an}"><span>${name}</span><i></i></button>`;
  return `${mitGrafik ? `<div class="vr-zeile"><span class="vr-label">Grafik</span><div class="vr-segment">${Object.entries(GRAFIK).map(([k, g]) => `<button type="button" data-grafik="${k}" class="${vr.grafik === k ? "an" : ""}">${g.name}</button>`).join("")}</div></div>` : ""}
    ${regler("musik", "🎵", "Musik")}${regler("sound", "🔊", "Sound")}
    <div class="vr-schalter-reihe">${schalter("data-musik", "Musik", lsGet("vrMusik", true))}${schalter("data-motor", "Motor", lsGet("vrMotor", true))}${mitGrafik ? schalter("data-online", "Online", lsGet("vrOnline", true)) : ""}</div>
    <div class="vr-zeile"><span class="vr-label">Farbstil</span><div class="vr-stile">${STILE_SEITE.map(([k, n]) => `<button type="button" data-stil="${k}" class="vr-stil-${k}${document.body.dataset.design === k ? " an" : ""}" title="${n}" aria-label="Farbstil ${n}"></button>`).join("")}</div></div>`;
}
document.addEventListener("input", e => {
  const r = e.target.closest?.("[data-laut]"); if (!r) return;
  lsSet(r.dataset.laut === "musik" ? "vrLautMusik" : "vrLautSound", +r.value / 100); r.style.setProperty("--wert", r.value + "%");
  const o = r.parentElement.querySelector("output"); if (o) o.textContent = r.value + " %";
  lautAnwenden(); if (r.dataset.laut === "sound" && e.type === "input") { clearTimeout(lautAnwenden.t); lautAnwenden.t = setTimeout(() => tonEffekt("geld"), 120); }
});
document.addEventListener("click", e => {
  const b = e.target.closest?.("[data-stil]"); if (!b) return;
  lsSet("design", b.dataset.stil); stilAnwenden(); document.querySelectorAll("[data-stil]").forEach(x => x.classList.toggle("an", x.dataset.stil === b.dataset.stil));
});
