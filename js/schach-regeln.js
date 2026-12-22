// Babachu-Schach – Regeln, Fähigkeiten und Computergegner (reines Rechnen, keine Oberfläche)
// Felder: s = Reihe * 8 + Linie (0 = a1, 7 = h1, 63 = h8). Farbe 0 = Weiß, 1 = Schwarz.
// Figur: {c, t, k (Karten-ID), fx (Fähigkeiten), mv (schon gezogen), sch (Schilde), rk (Wiederkehr übrig),
//         eu (verbrauchte Einmal-Fähigkeiten als Bitmaske), ra (Rausch aktiv), fr (gelähmt bis Halbzug), s (Startfeld)}

const SCH_W = {P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0};
const SCH_STAERKE = {P: 1, N: 3, B: 3, R: 5, Q: 9, K: 99};
const SCH_GRUND = "RNBQKBNR";
const SCH_ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]], SCH_DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], SCH_ALLE = [...SCH_ORTH, ...SCH_DIAG];
const SCH_SPR = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const SCH_LEAP = {
  N: SCH_SPR, K: SCH_ALLE, W: SCH_ORTH, F: SCH_DIAG,
  A: [[2, 2], [2, -2], [-2, 2], [-2, -2]], D: [[2, 0], [-2, 0], [0, 2], [0, -2]], H: [[3, 0], [-3, 0], [0, 3], [0, -3]],
  C: [[3, 1], [1, 3], [-3, 1], [-1, 3], [3, -1], [1, -3], [-3, -1], [-1, -3]],
  Z: [[3, 2], [2, 3], [-3, 2], [-2, 3], [3, -2], [2, -3], [-3, -2], [-2, -3]]
};
const SCH_RITT = {R: [SCH_ORTH, 7], B: [SCH_DIAG, 7], Q: [SCH_ALLE, 7], R2: [SCH_ORTH, 2], R3: [SCH_ORTH, 3], B2: [SCH_DIAG, 2], B3: [SCH_DIAG, 3], NN: [SCH_SPR, 7]};
const SCH_BAUERNMUSTER = new Set(["vor", "vor2", "seit", "rueck", "dv", "dr"]);
const SCH_BASIS = {P: [["vor", "z"], ["dv", "s"]], N: [["N", ""]], B: [["B", ""]], R: [["R", ""]], Q: [["Q", ""]], K: [["K", ""]]};
// ungefährer Wert der Zusatzfähigkeiten (für den Computer)
const SCH_MW = {N: 260, K: 160, W: 90, F: 90, A: 70, D: 70, C: 200, Z: 190, H: 110, R: 430, B: 290, Q: 760, R2: 200, R3: 280, B2: 160, B3: 220, G: 230, NN: 420, WT: 520, RJ: 560, N2: 260,
  vor: 20, vor2: 35, seit: 55, rueck: 55, dv: 40, dr: 55};
const SCH_FW = {durch: 110, schild: 0, bfest: 50, fest: 70, rk: 140, rache: 110, frost: 70, satt: 90, frueh: 60, kleben: 140, schutz: 70, anfang: 30,
  tausch: 50, heim: 40, teleport: 110, bekehren: 180, bombe: 140,
  notop: 120, entern: 120, walze: 90, lied: 130, frieden: 140, kroenung: 260, fluch: 110, neutral: 120};
const SCH_AKTIV = ["tausch", "heim", "teleport", "bekehren", "bombe", "notop", "lied", "kroenung"];   // Einmal-Fähigkeiten mit eigenem Knopf
// Sprünge aus zwei Springerzügen (ohne Rückweg und ohne normale Springerfelder)
const SCH_N2 = (() => { const m = new Map(); for (const [a, b] of SCH_SPR) for (const [c, d] of SCH_SPR) { const x = a + c, y = b + d; if ((x || y) && !SCH_SPR.some(([p, q]) => p === x && q === y)) m.set(x + "," + y, [x, y]); } return [...m.values()]; })();

const schIn = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;
const schRel = (c, s) => c ? 7 - (s >> 3) : s >> 3;   // Reihe aus Sicht der Farbe (0 = eigene Grundreihe)
const schNah = (a, b) => a !== b && Math.abs((a & 7) - (b & 7)) <= 1 && Math.abs((a >> 3) - (b >> 3)) <= 1;

// abgeleitete Werte einer Figur (Zugmuster, Merkmale, Wert) neu berechnen
function schAbleiten(p) {
  const pt = SCH_BASIS[p.t].slice(), fl = {};
  let sp = false, w = SCH_W[p.t];
  (p.fx || []).forEach((f, i) => {
    const a = f[0];
    if (a === "z") {
      if (SCH_BAUERNMUSTER.has(f[1]) && p.t !== "P") return;
      pt.push([f[1], f[2] || ""]); if (f[2] !== "z") sp = true;
      w += (SCH_MW[f[1]] || 50) * (f[2] ? .55 : 1);
    } else if (a === "e") { if (!(p.eu & (1 << i))) { sp = true; w += 40; } }
    else if (a === "rausch") { if (p.ra) { pt.push([f[1], ""]); sp = true; w += SCH_MW[f[1]] || 50; } else w += 60; }
    else { fl[a] = f[1] ?? 1; if (!SCH_AKTIV.includes(a) || !(p.eu & (1 << i))) w += SCH_FW[a] || 0; }
  });
  if (fl.durch) sp = true;
  if (p.t === "K") w = 0;
  p.pt = pt; p.fl = fl; p.sp = sp; p.w = w;
  return p;
}
function schFigur(c, t, def, s) {
  const fx = def?.fx || [], schild = fx.find(f => f[0] === "schild");
  return schAbleiten({c, t, k: def?.id || null, fx, mv: false, sch: schild ? schild[1] : 0, rk: fx.some(f => f[0] === "rk"), eu: 0, ra: false, fr: 0, s});
}
// Aufstellung: {slot ("a1" … "h2", aus Sicht der eigenen Farbe): Karten-Def} je Farbe
function schNeu(aufstellung = [{}, {}]) {
  const b = new Array(64).fill(null);
  for (let c = 0; c < 2; c++) for (let f = 0; f < 8; f++) {
    // Schwarz sieht das Brett gedreht: Aufstellung spiegeln, damit links aus eigener Sicht links bleibt (Dame und König bleiben)
    const grund = c ? 56 + f : f, bauer = c ? 48 + f : 8 + f;
    const lg = "abcdefgh"[c && f !== 3 && f !== 4 ? 7 - f : f], lb = "abcdefgh"[c ? 7 - f : f];
    b[grund] = schFigur(c, SCH_GRUND[f], aufstellung[c]?.[lg + "1"], grund);
    b[bauer] = schFigur(c, "P", aufstellung[c]?.[lb + "2"], bauer);
  }
  return {b, am: 0, ep: -1, epP: -1, ply: 0, halb: 0, k: [4, 60]};
}
// Stellung aus FEN (für Tests)
function schAusFen(fen) {
  const [brett, am, ro, ep] = fen.split(" "), b = new Array(64).fill(null), k = [-1, -1];
  brett.split("/").forEach((zeile, i) => {
    let f = 0; const r = 7 - i;
    for (const ch of zeile) {
      if (/\d/.test(ch)) { f += +ch; continue; }
      const c = ch === ch.toUpperCase() ? 0 : 1, t = ch.toUpperCase(), s = r * 8 + f;
      b[s] = schFigur(c, t, null, s); b[s].mv = true; if (t === "K") k[c] = s; f++;
    }
  });
  const rechte = (ro || "-");
  if (b[4]?.t === "K" && b[4].c === 0 && /[KQ]/.test(rechte)) b[4].mv = false;
  if (b[60]?.t === "K" && b[60].c === 1 && /[kq]/.test(rechte)) b[60].mv = false;
  if (rechte.includes("K") && b[7]) b[7].mv = false;
  if (rechte.includes("Q") && b[0]) b[0].mv = false;
  if (rechte.includes("k") && b[63]) b[63].mv = false;
  if (rechte.includes("q") && b[56]) b[56].mv = false;
  let eps = -1, epP = -1;
  if (ep && ep !== "-") { eps = (+ep[1] - 1) * 8 + "abcdefgh".indexOf(ep[0]); epP = am === "w" ? eps - 8 : eps + 8; }
  return {b, am: am === "w" ? 0 : 1, ep: eps, epP, ply: 0, halb: 0, k};
}

// Alle Zielfelder einer Figur nach Mustern: fn(ziel, schlagen?)
function schZiele(b, s, p, muster, fn) {
  const f = s & 7, r = s >> 3, d = p.c ? -1 : 1;
  const eins = (df, dr, mo) => {
    const nf = f + df, nr = r + dr; if (!schIn(nf, nr)) return;
    const t = nr * 8 + nf, q = b[t];
    if (!q) { if (mo !== "s") fn(t, false); } else if (q.c !== p.c && mo !== "z") fn(t, true);
  };
  for (const [m, mo] of muster) {
    const L = SCH_LEAP[m];
    if (L) { for (const [df, dr] of L) eins(df, dr, mo); continue; }
    const R = SCH_RITT[m];
    if (R) {
      const [dirs, max] = R;
      for (const [df, dr] of dirs) {
        let nf = f, nr = r;
        for (let i = 0; i < max; i++) {
          nf += df; nr += dr; if (!schIn(nf, nr)) break;
          const t = nr * 8 + nf, q = b[t];
          if (!q) { if (mo !== "s") fn(t, false); continue; }
          if (q.c !== p.c) { if (mo !== "z") fn(t, true); break; }
          if (!p.fl.durch) break;
        }
      }
      continue;
    }
    switch (m) {
      case "WT":   // Wendeltreppe: wie ein Turm, darf dabei einmal um die Ecke biegen
        for (const [df, dr] of SCH_ORTH) {
          let nf = f, nr = r;
          while (true) {
            nf += df; nr += dr; if (!schIn(nf, nr)) break;
            const t = nr * 8 + nf, q = b[t];
            if (q) { if (q.c !== p.c && mo !== "z") fn(t, true); break; }
            if (mo !== "s") fn(t, false);
            for (const [ef, er] of df ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]]) {
              let xf = nf, xr = nr;
              while (true) { xf += ef; xr += er; if (!schIn(xf, xr)) break; const u = xr * 8 + xf, w = b[u]; if (w) { if (w.c !== p.c && mo !== "z") fn(u, true); break; } if (mo !== "s") fn(u, false); }
            }
          }
        }
        break;
      case "RJ":   // Rakete: springt gerade über alles hinweg
        for (const [df, dr] of SCH_ORTH) { let nf = f + df, nr = r + dr; while (schIn(nf, nr)) { const t = nr * 8 + nf, q = b[t]; if (!q) { if (mo !== "s") fn(t, false); } else if (q.c !== p.c && mo !== "z") fn(t, true); nf += df; nr += dr; } }
        break;
      case "N2": for (const [df, dr] of SCH_N2) eins(df, dr, mo); break;
      case "G":   // Grashüpfer: springt über die erste Figur und landet direkt dahinter
        for (const [df, dr] of SCH_ALLE) {
          let nf = f + df, nr = r + dr;
          while (schIn(nf, nr) && !b[nr * 8 + nf]) { nf += df; nr += dr; }
          if (!schIn(nf, nr)) continue;
          nf += df; nr += dr; if (!schIn(nf, nr)) continue;
          const t = nr * 8 + nf, q = b[t];
          if (!q) { if (mo !== "s") fn(t, false); } else if (q.c !== p.c && mo !== "z") fn(t, true);
        }
        break;
      case "vor": eins(0, d, "z"); break;
      case "vor2": if (schIn(f, r + d) && !b[(r + d) * 8 + f]) eins(0, 2 * d, "z"); break;
      case "seit": eins(1, 0, "z"); eins(-1, 0, "z"); break;
      case "rueck": eins(0, -d, "z"); break;
      case "dv": eins(1, d, mo); eins(-1, d, mo); break;
      case "dr": eins(1, -d, mo); eins(-1, -d, mo); break;
    }
  }
}
// Einmal-Zugmuster, die noch übrig sind
const schEinmal = p => { const out = []; p.fx.forEach((f, i) => { if (f[0] === "e" && !(p.eu & (1 << i))) out.push([f[1], ""]); }); return out; };

// Wird Feld s von Farbe by angegriffen? (Gelähmte und festgeklebte Figuren bedrohen weiterhin.)
function schBedroht(b, s, by) {
  const f = s & 7, r = s >> 3;
  for (const [df, dr] of SCH_SPR) { const nf = f + df, nr = r + dr; if (schIn(nf, nr)) { const q = b[nr * 8 + nf]; if (q && q.c === by && q.t === "N" && !q.fl.neutral) return true; } }
  for (const [df, dr] of SCH_ALLE) { const nf = f + df, nr = r + dr; if (schIn(nf, nr)) { const q = b[nr * 8 + nf]; if (q && q.c === by && q.t === "K" && !q.fl.neutral) return true; } }
  const d = by ? -1 : 1;
  for (const df of [-1, 1]) { const nf = f + df, nr = r - d; if (schIn(nf, nr)) { const q = b[nr * 8 + nf]; if (q && q.c === by && q.t === "P" && !q.fl.neutral) return true; } }
  for (let i = 0; i < 8; i++) {
    const [df, dr] = SCH_ALLE[i], gerade = i < 4;
    let nf = f + df, nr = r + dr;
    while (schIn(nf, nr)) {
      const q = b[nr * 8 + nf];
      if (q) { if (q.c === by && !q.fl.neutral && (q.t === "Q" || (gerade ? q.t === "R" : q.t === "B"))) return true; break; }
      nf += df; nr += dr;
    }
  }
  // Figuren mit Zusatzfähigkeiten einzeln prüfen (Feld kurz mit einer gegnerischen Puppe besetzen)
  const alt = b[s]; let treffer = false;
  b[s] = alt && alt.c !== by ? alt : {c: 1 - by};
  for (let i = 0; i < 64 && !treffer; i++) {
    const q = b[i]; if (!q || q.c !== by || !q.sp || i === s || q.fl.neutral) continue;
    const fn = (t, schlag) => { if (t === s && schlag) treffer = true; };
    schZiele(b, i, q, q.pt, fn);
    if (!treffer) { const e = schEinmal(q); if (e.length) schZiele(b, i, q, e, fn); }
  }
  b[s] = alt;
  return treffer;
}
const schImSchach = st => schBedroht(st.b, st.k[st.am], 1 - st.am);

// Darf Angreifer a (auf as) die Figur q auf t schlagen? (Schutz-Fähigkeiten)
function schDarfSchlagen(st, a, q, t) {
  if (a.fl.neutral) return false;
  if (q.t === "K") return true;
  const fl = q.fl;
  if (fl.neutral) return false;
  if (fl.anfang && st.ply < fl.anfang * 2) return false;
  if (a.t === "P" && fl.bfest) return false;
  if (fl.fest && SCH_STAERKE[a.t] < SCH_STAERKE[q.t]) return false;
  if (a.t === "P") for (const [df, dr] of SCH_ALLE) {
    const nf = (t & 7) + df, nr = (t >> 3) + dr; if (!schIn(nf, nr)) continue;
    const x = st.b[nr * 8 + nf]; if (x && x.c === q.c && x.fl.schutz && x.t !== "K") return false;
  }
  return true;
}
const schUmwRang = p => p.fl.frueh ? 6 : 7;
const schBauerDarfHin = (p, t) => p.t !== "P" || (schRel(p.c, t) >= 1 && schRel(p.c, t) < schUmwRang(p));
const schGelaehmt = (st, p, s, kleber) => p.fr > st.ply || (p.t !== "K" && kleber.some(k => schNah(k, s)));

// Alle erlaubten Züge
function schZuege(st, nurVon = -1) {
  const b = st.b, am = st.am, out = [], kleber = [], friede = [];
  for (let i = 0; i < 64; i++) { const q = b[i]; if (q && q.c !== am) { if (q.fl.kleben) kleber.push(i); if (q.fl.frieden) friede.push(i); } }
  const imSchach = schImSchach(st);
  for (let s = 0; s < 64; s++) {
    const p = b[s]; if (!p || p.c !== am || (nurVon >= 0 && s !== nurVon)) continue;
    if (schGelaehmt(st, p, s, kleber)) continue;
    const roh = [], schon = new Set(), friedlich = friede.some(k => schNah(k, s));
    const neu = (m, key) => { if (schon.has(key)) return; schon.add(key); roh.push(m); };
    const add = (t, schlag, e) => {
      const q = b[t];
      if (schlag && (friedlich || !schDarfSchlagen(st, p, q, t))) return;
      const k = schlag && q.sch > 0 ? "ab" : "n";
      if (k === "n" && p.t === "P" && schRel(am, t) >= schUmwRang(p)) { for (const u of "QRBN") neu({f: s, t, k, u, x: schlag, e}, t + k + u); }
      else neu({f: s, t, k, x: schlag, e}, t + k);
    };
    schZiele(b, s, p, p.pt, (t, x) => add(t, x, -1));
    if (p.t === "P") {
      const d = am ? -8 : 8;
      if (schRel(am, s) === 1 && !b[s + d] && !b[s + 2 * d]) neu({f: s, t: s + 2 * d, k: "n", x: false, e: -1}, s + 2 * d + "n");
      const q = st.ep >= 0 ? b[st.epP] : null;
      if (q && q.t === "P" && q.c !== am && !b[st.ep] && Math.abs((st.ep & 7) - (s & 7)) === 1 && (st.ep >> 3) === (s >> 3) + (am ? -1 : 1)
        && q.sch === 0 && schDarfSchlagen(st, p, q, st.epP)) neu({f: s, t: st.ep, k: "ep", x: true, e: -1}, st.ep + "ep");
    }
    if (p.t === "K" && !p.mv && !imSchach && s === (am ? 60 : 4)) {
      const r = am ? 56 : 0;
      const ok = (rs, leer, sicher) => { const rk = b[r + rs]; return rk && rk.c === am && rk.t === "R" && !rk.mv && leer.every(x => !b[r + x]) && sicher.every(x => !schBedroht(b, r + x, 1 - am)); };
      if (ok(7, [5, 6], [5])) neu({f: s, t: r + 6, k: "ro", x: false, e: -1}, "ro6");
      if (ok(0, [1, 2, 3], [3])) neu({f: s, t: r + 2, k: "ro", x: false, e: -1}, "ro2");
    }
    p.fx.forEach((f, i) => {
      if (p.eu & (1 << i)) return;
      switch (f[0]) {
        case "e": schZiele(b, s, p, [[f[1], ""]], (t, x) => add(t, x, i)); break;
        case "tausch": for (let t = 0; t < 64; t++) { const q = b[t]; if (q && q.c === am && t !== s && schBauerDarfHin(p, t) && schBauerDarfHin(q, s)) neu({f: s, t, k: "ta", x: false, e: i}, t + "ta"); } break;
        case "heim": for (let x = 0; x < 8; x++) { const t = (am ? 56 : 0) + x; if (!b[t] && schBauerDarfHin(p, t)) neu({f: s, t, k: "te", x: false, e: i}, t + "te"); } break;
        case "teleport": for (let t = 0; t < 64; t++) if (!b[t] && schBauerDarfHin(p, t)) neu({f: s, t, k: "te", x: false, e: i}, t + "te"); break;
        case "bekehren": schZiele(b, s, p, p.pt, (t, x) => { const q = b[t]; if (x && q.t !== "K" && q.t !== "Q" && (q.t !== "P" || schRel(am, t) < schUmwRang(q))) neu({f: s, t, k: "be", x: false, e: i}, t + "be"); }); break;
        case "notop": if (SCH_ALLE.some(([df, dr]) => { const nf = (s & 7) + df, nr = (s >> 3) + dr; const q = schIn(nf, nr) && b[nr * 8 + nf]; return q && q.c === am && q.t !== "K" && q.sch < 3; })) neu({f: s, t: s, k: "op", x: false, e: i}, "op"); break;
        case "lied": if (b.some((q, x) => q && q.c !== am && q.t !== "K" && Math.max(Math.abs((x & 7) - (s & 7)), Math.abs((x >> 3) - (s >> 3))) <= 2)) neu({f: s, t: s, k: "li", x: false, e: i}, "li"); break;
        case "kroenung": if (p.t === "P" && schRel(am, s) >= 4) neu({f: s, t: s, k: "kr", x: false, e: i}, "kr"); break;
        case "bombe": if (SCH_ALLE.some(([df, dr]) => { const nf = (s & 7) + df, nr = (s >> 3) + dr; const q = schIn(nf, nr) && b[nr * 8 + nf]; return q && q.c !== am && q.t !== "K"; })) neu({f: s, t: s, k: "bo", x: true, e: i}, "bo"); break;
      }
    });
    for (const m of roh) { const n = schAusfuehren(st, m, true); if (!schBedroht(n.b, n.k[am], 1 - am)) out.push(m); }
  }
  return out;
}

// Fähigkeit verbrauchen
const schVerbraucht = (p, i) => i >= 0 ? schAbleiten({...p, eu: p.eu | (1 << i), mv: true}) : p;
// Geschlagene Figur mit Wiederkehr kehrt aufs Startfeld zurück (wenn frei)
function schZurueck(b, x, ev) {
  if (x.rk && !b[x.s] && x.t !== "K") { b[x.s] = {...x, rk: false, mv: false, fr: 0}; ev?.push({a: "rk", s: x.s, k: x.k}); }
}
// Zug ausführen -> neue Stellung (schnell = ohne Ereignisliste, für die Suche)
function schAusfuehren(st, m, schnell) {
  const b = st.b.slice(), am = st.am, p = b[m.f], ev = schnell ? null : [];
  const n = {b, am: 1 - am, ep: -1, epP: -1, ply: st.ply + 1, halb: st.halb + 1, k: st.k.slice(), ev};
  switch (m.k) {
    case "ab": { const q = b[m.t]; b[m.t] = {...q, sch: q.sch - 1}; ev?.push({a: "ab", t: m.t, k: q.k}); break; }
    case "ta": {
      const q = b[m.t]; b[m.t] = schVerbraucht(p, m.e); b[m.f] = q.mv ? q : {...q, mv: true};
      if (p.t === "K") n.k[am] = m.t; if (q.t === "K") n.k[am] = m.f;
      ev?.push({a: "ta", k: p.k}); break;
    }
    case "te": b[m.f] = null; b[m.t] = schVerbraucht(p, m.e); if (p.t === "K") n.k[am] = m.t; ev?.push({a: "te", k: p.k}); break;
    case "be": { const q = b[m.t]; b[m.t] = schAbleiten({...q, c: am, rk: false, mv: true, fr: 0}); b[m.f] = schVerbraucht(p, m.e); ev?.push({a: "be", k: p.k, opfer: q.k, t: q.t}); break; }
    case "bo": {
      b[m.f] = null; n.halb = 0; let anz = 0;
      for (const [df, dr] of SCH_ALLE) {
        const nf = (m.f & 7) + df, nr = (m.f >> 3) + dr; if (!schIn(nf, nr)) continue;
        const x = nr * 8 + nf, q = b[x]; if (!q || q.c === am || q.t === "K" || q.fl.neutral) continue;
        if (q.sch > 0) b[x] = {...q, sch: q.sch - 1}; else { b[x] = null; anz++; schZurueck(b, q, ev); }
      }
      schZurueck(b, p, ev);
      ev?.push({a: "bo", k: p.k, anz}); break;
    }
    case "op": {   // Notoperation: Schilde für die Nachbarn
      for (const [df, dr] of SCH_ALLE) { const nf = (m.f & 7) + df, nr = (m.f >> 3) + dr; if (!schIn(nf, nr)) continue; const x = nr * 8 + nf, q = b[x]; if (q && q.c === am && q.t !== "K" && q.sch < 3) b[x] = {...q, sch: q.sch + 1}; }
      b[m.f] = schVerbraucht(p, m.e); ev?.push({a: "op", k: p.k}); break;
    }
    case "li": {   // Lied: Gegner in der Nähe erstarren eine Runde
      let anz = 0;
      for (let x = 0; x < 64; x++) { const q = b[x]; if (q && q.c !== am && q.t !== "K" && Math.max(Math.abs((x & 7) - (m.f & 7)), Math.abs((x >> 3) - (m.f >> 3))) <= 2) { b[x] = {...q, fr: Math.max(q.fr, n.ply + 2)}; anz++; } }
      b[m.f] = schVerbraucht(p, m.e); ev?.push({a: "li", k: p.k, anz}); break;
    }
    case "kr": b[m.f] = schAbleiten({...schVerbraucht(p, m.e), t: "Q"}); n.halb = 0; ev?.push({a: "kr", k: p.k}); break;
    case "ro": {
      const r = am ? 56 : 0, kurz = m.t === r + 6;
      b[m.t] = {...p, mv: true}; b[m.f] = null;
      const rf = kurz ? r + 7 : r, rt = kurz ? r + 5 : r + 3;
      b[rt] = {...b[rf], mv: true}; b[rf] = null; n.k[am] = m.t;
      ev?.push({a: "ro", kurz}); break;
    }
    default: {   // "n" und "ep"
      let q = b[m.t];
      if (m.k === "ep") { q = b[st.epP]; b[st.epP] = null; }
      b[m.f] = null;
      let a = p.mv ? p : {...p, mv: true};
      if (m.e >= 0) a = schVerbraucht(a, m.e);
      if (p.t === "P") {
        n.halb = 0;
        if (Math.abs((m.t >> 3) - (m.f >> 3)) === 2 && (m.t & 7) === (m.f & 7)) { n.ep = (m.f + m.t) >> 1; n.epP = m.t; }
      }
      if (m.u) { a = schAbleiten({...a, t: m.u}); ev?.push({a: "umw", u: m.u}); }
      if (q) {
        n.halb = 0; ev?.push({a: "x", t: q.t, k: q.k, von: p.k});
        let weg = false;
        if (q.fl.rache && a.t !== "K") { weg = true; ev?.push({a: "rache", k: q.k}); }
        if (q.fl.frost && a.t !== "K" && !weg) { a = {...a, fr: n.ply + 4}; ev?.push({a: "frost", k: q.k}); }
        if (a.fl.satt && a.sch < 3) a = {...a, sch: a.sch + 1};
        if (!a.ra && a.fx.some(f => f[0] === "rausch")) { a = schAbleiten({...a, ra: true}); ev?.push({a: "rausch", k: a.k}); }
        if (a.fl.entern && q.fx.length) { a = schAbleiten({...a, fx: [...a.fx, ...q.fx.filter(f => !a.fx.some(g => g[0] === f[0] && g[1] === f[1]))].slice(0, 10)}); ev?.push({a: "entern", k: a.k, opfer: q.k}); }
        if (q.fl.fluch && a.fx.length) { a = schAbleiten({...a, fx: [], eu: 0, sch: 0, rk: false, ra: false}); ev?.push({a: "fluch", k: q.k}); }
        b[m.t] = weg ? null : a;
        if (!weg && a.fl.walze) {   // Bauchklatscher: gegnerische Bauern daneben werden weggeschubst
          let anz = 0;
          for (const [df, dr] of SCH_ALLE) {
            const nf = (m.t & 7) + df, nr = (m.t >> 3) + dr; if (!schIn(nf, nr)) continue;
            const x = nr * 8 + nf, w = b[x]; if (!w || w.c === am || w.t !== "P") continue;
            const zf = nf + df, zr = nr + dr; if (!schIn(zf, zr)) continue;
            const z = zr * 8 + zf; if (b[z] || !schBauerDarfHin(w, z)) continue;
            b[z] = {...w, mv: true}; b[x] = null; anz++;
          }
          if (anz) ev?.push({a: "walze", k: a.k, anz});
        }
        schZurueck(b, q, ev);
        if (weg) schZurueck(b, a, ev);
      } else b[m.t] = a;
      if (p.t === "K") n.k[am] = m.t;
    }
  }
  return n;
}

// Spielende? (Matt, Patt, 50 Züge, nur Könige) – Stellungswiederholung zählt das Spiel selbst
function schStatus(st, zuege = schZuege(st)) {
  if (!zuege.length) return schImSchach(st) ? {sieger: 1 - st.am, grund: "matt"} : {sieger: -1, grund: "patt"};
  if (st.halb >= 100) return {sieger: -1, grund: "50"};
  if (st.b.every(p => !p || p.t === "K")) return {sieger: -1, grund: "material"};
  return null;
}
const schSchluessel = st => st.b.map(p => p ? "" + p.c + p.t + (p.k || "") + p.sch + p.eu + (p.ra ? "r" : "") + (p.rk ? "w" : "") + (p.fr > st.ply ? "f" + (p.fr - st.ply) : "") + (p.mv && (p.t === "K" || p.t === "R") ? "m" : "") : ".").join("|") + st.am + "," + st.ep;

// ===== Computergegner =====
function schBewerten(st) {
  const b = st.b; let w = 0, mat = 0;
  for (let s = 0; s < 64; s++) { const p = b[s]; if (p && p.t !== "K" && p.t !== "P") mat += SCH_W[p.t]; }
  const endspiel = mat < 2600;
  for (let s = 0; s < 64; s++) {
    const p = b[s]; if (!p) continue;
    const f = s & 7, rel = schRel(p.c, s), mitte = 3.5 - Math.max(Math.abs(f - 3.5), Math.abs((s >> 3) - 3.5));
    let v = p.w + p.sch * 90;
    switch (p.t) {
      case "P": v += rel * (endspiel ? 14 : 6) + ((f === 3 || f === 4) && rel >= 3 ? 10 : 0); break;
      case "N": v += mitte * 10 - 15; break;
      case "B": v += mitte * 6; break;
      case "R": v += rel === 6 ? 20 : 0; break;
      case "Q": v += mitte * 2; break;
      case "K": v += endspiel ? mitte * 8 : (rel === 0 ? 15 : -25 * rel) + (rel === 0 && (f <= 2 || f >= 6) ? 15 : 0); break;
    }
    if (p.fr > st.ply) v -= 25;
    w += p.c === st.am ? v : -v;
  }
  return w;
}
function schOrdnen(st, zuege) {
  const b = st.b;
  for (const m of zuege) {
    let o = 0;
    if (m.x) o += 10 * (m.k === "ep" ? 100 : m.k === "bo" ? 400 : (b[m.t]?.w || 100)) - (b[m.f]?.w || 0) / 10 + 1000;
    if (m.k === "ab") o -= 400;
    if (m.k === "kr") o += 700;
    if (m.u) o += m.u === "Q" ? 900 : 100;
    if (m.e >= 0) o -= 60;
    m.o = o;
  }
  zuege.sort((a, b2) => b2.o - a.o);
  return zuege;
}
const SCH_MATT = 100000;
function schRuhe(st, alpha, beta, ctx, tiefe) {
  if ((++ctx.knoten & 511) === 0 && Date.now() > ctx.ende) throw ctx;
  const stand = schBewerten(st);
  if (stand >= beta) return stand;
  if (stand > alpha) alpha = stand;
  if (tiefe >= 4) return alpha;
  const zuege = schZuege(st);
  if (!zuege.length) return schImSchach(st) ? -SCH_MATT + 50 : 0;
  const laut = schOrdnen(st, zuege.filter(m => m.x || m.u === "Q"));
  for (const m of laut) {
    const v = -schRuhe(schAusfuehren(st, m, true), -beta, -alpha, ctx, tiefe + 1);
    if (v >= beta) return v;
    if (v > alpha) alpha = v;
  }
  return alpha;
}
function schSuche(st, tiefe, alpha, beta, ply, ctx) {
  if ((++ctx.knoten & 511) === 0 && Date.now() > ctx.ende) throw ctx;
  const zuege = schZuege(st);
  if (!zuege.length) return schImSchach(st) ? -SCH_MATT + ply : 0;
  if (st.halb >= 100) return 0;
  if (tiefe <= 0) return schRuhe(st, alpha, beta, ctx, 0);
  schOrdnen(st, zuege);
  let best = -Infinity;
  for (const m of zuege) {
    const v = -schSuche(schAusfuehren(st, m, true), tiefe - 1, -beta, -alpha, ply + 1, ctx);
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}
// stufe: 0 leicht, 1 mittel, 2 schwer
function schKiZug(st, stufe, zeitMs = 1500) {
  const zuege = schZuege(st); if (!zuege.length) return null;
  if (zuege.length === 1) return zuege[0];
  const cfg = [{tiefe: 1, rausch: 160, zufall: .22, zeit: 400}, {tiefe: 2, rausch: 30, zufall: 0, zeit: 900}, {tiefe: 5, rausch: 4, zufall: 0, zeit: zeitMs}][stufe] || {tiefe: 2, rausch: 0, zufall: 0, zeit: 900};
  if (Math.random() < cfg.zufall) return zuege[Math.floor(Math.random() * zuege.length)];
  const ctx = {knoten: 0, ende: Date.now() + cfg.zeit};
  schOrdnen(st, zuege);
  let bester = zuege[0], werte = null;
  for (let t = 1; t <= cfg.tiefe; t++) {
    try {
      const w = new Map(); let alpha = -Infinity;
      for (const m of zuege) {
        const v = -schSuche(schAusfuehren(st, m, true), t - 1, -Infinity, -alpha + cfg.rausch * 2 + 1, 1, ctx) + (Math.random() - .5) * 2 * cfg.rausch;
        w.set(m, v); if (v > alpha) alpha = v;
      }
      werte = w;
      zuege.sort((a, b) => w.get(b) - w.get(a));
      bester = zuege[0];
      if (Math.abs(w.get(bester)) > SCH_MATT - 100) break;
    } catch (e) { if (e !== ctx) throw e; break; }
  }
  return bester;
}

// ===== Karten als Figuren: Fähigkeiten =====
// [Name, Figur, ...Fähigkeiten]. Figuren: P Bauer, N Springer, B Läufer, R Turm, Q Dame, K König
const SCH_FIG = {P: {n: "Bauer", s: "♟"}, N: {n: "Springer", s: "♞"}, B: {n: "Läufer", s: "♝"}, R: {n: "Turm", s: "♜"}, Q: {n: "Dame", s: "♛"}, K: {n: "König", s: "♚"}};
const SCH_PUNKTE = {episch: 1, legendaer: 2, mythisch: 3}, SCH_MAX_PUNKTE = 12;
const SCH_EIGEN = {
  // Mythisch
  "ORIG:matpistole": ["Honigjagd", "N", ["rausch", "K"], ["schild", 1]],
  "ORIG:ableton": ["Doppelgestalt", "B", ["z", "R3"], ["tausch"]],
  "ORIG:nickel": ["Große Enthüllung", "R", ["frost"], ["e", "Q"]],
  "ORIG:happy": ["Haken des Killers", "N", ["z", "NN"], ["rache"]],
  "ORIG:robin": ["Stärkste Form", "Q", ["schild", 1], ["rk"]],
  "ORIG:gooner": ["Unendliche Ausdauer", "P", ["z", "vor2", "z"], ["rk"], ["frueh"]],
  "ORIG:siemens": ["Bester Jacuzzi Deutschlands", "K", ["z", "D", "z"], ["tausch"]],
  "ORIG:klebebär": ["Internationaler Klammergriff", "B", ["kleben"], ["z", "W", "z"]],
  "ORIG:matt": ["Grenzenlose Obsession", "B", ["durch"], ["rausch", "N"]],
  "ORIG:memetcomic": ["Die erste Schöpfung", "P", ["rausch", "Q"], ["z", "seit", "z"]],
  "ORIG:katze kanacke": ["Revier markieren", "R", ["schutz"], ["z", "F"]],
  "ORIG:simba": ["König des Hauses", "K", ["e", "Q"], ["schutz"]],
  "ORIG:tzaziki": ["Knoblauchwolke", "B", ["bombe"], ["z", "W", "z"]],
  "ORIG:hellcat": ["Höllenfeuer", "Q", ["rache"], ["z", "N", "s"]],
  "ORIG:katze": ["Neun Leben", "N", ["schild", 2], ["z", "K"]],
  "ORIG:maid": ["Frühjahrsputz", "P", ["z", "seit", "z"], ["z", "rueck", "z"], ["schutz"]],
  "ORIG:salamburger": ["Völlerei", "R", ["satt"], ["z", "K"]],
  "ORIG:katzesehrgenervt": ["Wutanfall", "P", ["rausch", "K"], ["z", "vor2", "z"], ["rache"]],
  "ORIG:derdoktor": ["Doktor El Perro", "B", ["notop"], ["z", "K"]],
  "ORIG:derpirat": ["Entern!", "R", ["entern"], ["z", "F"]],
  "ORIG:diemia": ["Bauchklatscher", "Q", ["walze"], ["schild", 1]],
  "ORIG:dievocaloid": ["World is Mine", "B", ["lied"], ["z", "W", "z"]],
  "ORIG:diewendeltreppe": ["Endlose Spirale", "R", ["z", "WT"], ["schild", 1]],
  "ORIG:diedurchloechertengeschwindigkeit": ["Speedy Kirk", "N", ["z", "RJ"]],
  // Legendär (neue Originale)
  "ORIG:dielissy": ["Friedensstifterin", "P", ["frieden"]],
  "ORIG:daslaufverhalten": ["Seltsamer Gang", "N", ["z", "N2", "z"]],
  "ORIG:dergoat": ["Greatest of All Time", "P", ["kroenung"]],
  "ORIG:dieblutigetat": ["Blutfluch", "B", ["fluch"]],
  "ORIG:dereunuch": ["Unberührbar", "P", ["neutral"]],
  // Legendär (Originale)
  "ORIG:wetterapp": ["Unwetterwarnung", "P", ["schild", 2]],
  "ORIG:kahraman": ["Wüstenritt", "N", ["z", "C"]],
  "ORIG:bienetouhou": ["Dimensionsriss", "B", ["teleport"]],
  "ORIG:memcloud": ["Straßenblockade", "R", ["frost"], ["z", "F", "z"]],
  "ORIG:simba2": ["Frisch rasiert", "P", ["bfest"], ["z", "vor2", "z"]],
  "ORIG:katzemundauf": ["Ansteckendes Gähnen", "N", ["frost"], ["z", "W", "z"]],
  "ORIG:katze gezeichnet": ["Neu gezeichnet", "R", ["rk"], ["z", "F", "z"]],
  "ORIG:katzeklein": ["Schnell erwachsen", "P", ["frueh"], ["z", "dv", "z"]],
  "ORIG:katzeboden": ["Bleischwer", "R", ["fest"], ["schild", 1]],
  "ORIG:panne": ["Abschleppdienst", "N", ["heim"], ["z", "D"]],
  "ORIG:bonnie": ["Engelsgnade", "B", ["bekehren"], ["schild", 1]],
  // Legendär (Anime)
  "MAL:https://myanimelist.net/anime/31964/Boku_no_Hero_Academia": ["Plus Ultra", "P", ["frueh"], ["rausch", "N"]],
  "MAL:https://myanimelist.net/anime/666/JoJo_no_Kimyou_na_Bouken": ["Stand-Angriff", "B", ["z", "N", "s"], ["frost"]],
  "MAL:https://myanimelist.net/anime/21/One_Piece": ["Gum-Gum", "R", ["durch"], ["z", "F"]],
  "MAL:https://myanimelist.net/anime/16498/Shingeki_no_Kyojin": ["Mauer Maria", "R", ["fest"], ["schutz"]],
  "MAL:https://myanimelist.net/anime/9253/Steins_Gate": ["Reading Steiner", "B", ["rk"], ["e", "N"]],
  "MAL:https://myanimelist.net/anime/30484/Steins_Gate_0": ["Zeitsprung", "N", ["heim"], ["schild", 1]],
  "MAL:https://myanimelist.net/anime/7311/Suzumiya_Haruhi_no_Shoushitsu": ["Neue Welt", "K", ["teleport"]],
  // Legendär (Spiele)
  "GG:https://ggapp.io/games/GNUEKO/bayonetta": ["Hexenzeit", "Q", ["frost"], ["e", "N"]],
  "GG:https://ggapp.io/games/VusVfv/clair-obscur-expedition-33": ["Für die, die nach uns kommen", "B", ["z", "A"], ["rache"]],
  "GG:https://ggapp.io/games/CDm8rN/dragon-quest-r-xi-s-echoes-of-an-elusive-age-tm-definitiv": ["Held des Lichts", "N", ["z", "K"], ["schild", 1]],
  "GG:https://ggapp.io/games/RNCt8J/final-fantasy-vii": ["Limit Break", "R", ["durch"], ["rausch", "B"]],
  "GG:https://ggapp.io/games/lWhRWs/metal-gear-rising-revengeance": ["Zandatsu", "N", ["satt"], ["z", "F"]],
  "GG:https://ggapp.io/games/X9HrTD/minecraft-java-edition": ["Blockbauer", "P", ["z", "seit", "z"], ["schild", 1]],
  "GG:https://ggapp.io/games/hsl8h7/minecraft-playstation-3-edition": ["Creeper", "P", ["bombe"]],
  "GG:https://ggapp.io/games/KcaXnU/neo-the-world-ends-with-you": ["Reaper's Game", "B", ["tausch"], ["z", "W", "z"]],
  "GG:https://ggapp.io/games/g0x6ZG/persona-4-golden": ["Ermittlerteam", "Q", ["schutz"], ["schild", 1]],
  "GG:https://ggapp.io/games/lcyNyC/persona-5": ["Phantomdieb", "N", ["e", "Q"], ["heim"]],
  "GG:https://ggapp.io/games/n99vSn/persona-5-royal": ["Herz gestohlen", "B", ["bekehren"], ["z", "W", "z"]],
  "GG:https://ggapp.io/games/SWHqUT/ratchet-clank-future-a-crack-in-time": ["Zeitkapsel", "B", ["rk"], ["z", "D"]],
  "GG:https://ggapp.io/games/rzB1fP/ratchet-clank-going-commando": ["Waffenarsenal", "R", ["z", "N", "s"]],
  "GG:https://ggapp.io/games/L7zXWO/ratchet-clank-up-your-arsenal": ["Q-Force", "P", ["z", "dr", "s"], ["z", "vor2", "z"]],
  "GG:https://ggapp.io/games/vaowVF/shin-megami-tensei-iii-nocturne": ["Press Turn", "B", ["z", "G"], ["rache"]],
  "GG:https://ggapp.io/games/1hqRaK/spongebob-squarepants-battle-for-bikini-bottom": ["Blasenbowling", "P", ["z", "seit", "z"], ["rk"]],
  "GG:https://ggapp.io/games/Yjl0wb/stardew-valley": ["Erntezeit", "P", ["frueh"], ["schild", 1]],
  "GG:https://ggapp.io/games/VW4Gbk/super-smash-bros-ultimate": ["Smash-Angriff", "N", ["z", "H"], ["z", "K", "s"]],
  "GG:https://ggapp.io/games/LqZ4xo/yakuza-0": ["Heat-Aktion", "R", ["z", "K"], ["rausch", "N"]],
  "GG:https://ggapp.io/games/2SO5Rs/yakuza-kiwami-2": ["Drache von Dojima", "Q", ["fest"], ["z", "N", "s"]]
};
// Epische Karten: eine Fähigkeit passend zur Figur (fest pro Karte)
const SCH_POOL = {
  P: [["Seitenschritt", ["z", "seit", "z"]], ["Rückzieher", ["z", "rueck", "z"]], ["Sprinter", ["z", "vor2", "z"]], ["Frühreif", ["frueh"]], ["Helm", ["schild", 1]],
    ["Unantastbar", ["bfest"]], ["Rückendeckung", ["z", "dr", "s"]], ["Schleichweg", ["z", "dv", "z"]], ["Schonfrist", ["anfang", 8]]],
  N: [["Kleiner Schritt", ["z", "W", "z"]], ["Schrägschritt", ["z", "F"]], ["Helm", ["schild", 1]], ["Zweites Leben", ["rk"]], ["Heimweh", ["heim"]], ["Weitsprung", ["z", "D"]], ["Hüpfer", ["z", "A"]]],
  B: [["Seitenschritt", ["z", "W", "z"]], ["Rüstung", ["schild", 1]], ["Doppelsprung", ["z", "D"]], ["Zweites Leben", ["rk"]], ["Geisterhaft", ["durch"]], ["Springerschritt", ["e", "N"]], ["Eiseskälte", ["frost"]]],
  R: [["Schrägschritt", ["z", "F", "z"]], ["Rüstung", ["schild", 1]], ["Bollwerk", ["fest"]], ["Zweites Leben", ["rk"]], ["Springerschritt", ["e", "N"]], ["Geisterhaft", ["durch"]], ["Vergeltung", ["rache"]]],
  Q: [["Rüstung", ["schild", 1]], ["Zweites Leben", ["rk"]], ["Eiseskälte", ["frost"]], ["Vergeltung", ["rache"]], ["Bollwerk", ["fest"]]],
  K: [["Springerflucht", ["e", "N"]], ["Weiter Schritt", ["z", "D", "z"]], ["Beschützer", ["schutz"]], ["Platztausch", ["tausch"]], ["Rückzug", ["heim"]]]
};
const SCH_FIG_GEWICHT = "PPPPPPPNNNBBBRRRQQKK";
// Fähigkeiten einer Karte: {name, fig, fx}; h = fester Hash der Karte
function schFxFuer(id, r, h) {
  const e = SCH_EIGEN[id];
  if (e) return {name: e[0], fig: e[1], fx: e.slice(2)};
  const fig = SCH_FIG_GEWICHT[h % SCH_FIG_GEWICHT.length], pool = SCH_POOL[fig];
  const a = pool[(h >>> 7) % pool.length];
  if (r === "episch") return {name: a[0], fig, fx: [a[1]]};
  // neue legendäre/mythische Karten ohne eigenen Eintrag: zwei verschiedene Fähigkeiten
  const b = pool[((h >>> 7) + 1 + (h >>> 11) % (pool.length - 1)) % pool.length];
  return {name: a[0] + " & " + b[0], fig, fx: r === "mythisch" ? [a[1], b[1], ["schild", 1]].filter((x, i, l) => l.findIndex(y => y[0] === x[0]) === i) : [a[1], b[1]]};
}
const SCH_MUSTER_TEXT = {
  N: "wie ein Springer", K: "wie ein König", W: "1 Feld gerade", F: "1 Feld schräg", A: "2 Felder schräg (springend)", D: "2 Felder gerade (springend)",
  H: "3 Felder gerade (springend)", C: "wie ein Kamel (3 + 1 Felder, springend)", Z: "wie ein Zebra (3 + 2 Felder, springend)",
  R: "wie ein Turm", B: "wie ein Läufer", Q: "wie eine Dame", R2: "bis zu 2 Felder gerade", R3: "bis zu 3 Felder gerade", B2: "bis zu 2 Felder schräg", B3: "bis zu 3 Felder schräg",
  G: "wie ein Grashüpfer (über eine Figur hinweg, direkt dahinter)", NN: "wie ein Nachtreiter (mehrere Springersprünge in dieselbe Richtung)",
  WT: "wie eine Wendeltreppe (wie ein Turm, darf dabei einmal um die Ecke biegen)", RJ: "wie eine Rakete (gerade über alle Figuren hinweg)",
  N2: "mit zwei Springersprüngen auf einmal", vor2: "immer 2 Felder vor", seit: "1 Feld zur Seite", rueck: "1 Feld zurück", dv: "1 Feld schräg nach vorn", dr: "1 Feld schräg zurück"
};
function schFxText(f) {
  const m = SCH_MUSTER_TEXT[f[1]] || "";
  switch (f[0]) {
    case "z": return f[2] === "z" ? `Zieht zusätzlich ${m} (ohne zu schlagen).` : f[2] === "s" ? `Schlägt zusätzlich ${m}.` : `Zieht und schlägt zusätzlich ${m}.`;
    case "e": return `Einmal pro Partie: zieht oder schlägt ${m}.`;
    case "rausch": return `Nach dem ersten Schlagen: zieht und schlägt für immer zusätzlich ${m}.`;
    case "durch": return "Gleitet durch eigene Figuren hindurch.";
    case "schild": return f[1] === 1 ? "Schild: Der erste Schlagversuch prallt ab – der Angreifer bleibt stehen." : `${f[1]} Schilde: Die ersten ${f[1]} Schlagversuche prallen ab – der Angreifer bleibt stehen.`;
    case "bfest": return "Kann nicht von Bauern geschlagen werden.";
    case "fest": return "Kann nur von gleich starken oder stärkeren Figuren geschlagen werden.";
    case "rk": return "Wiederkehr: Wird sie das erste Mal geschlagen, kehrt sie auf ihr Startfeld zurück (wenn es frei ist).";
    case "rache": return "Rache: Wer sie schlägt, fliegt mit vom Brett (außer dem König).";
    case "frost": return "Schockstarre: Wer sie schlägt, kann 2 Züge lang nicht ziehen (außer dem König).";
    case "satt": return "Nimmersatt: Jedes Schlagen gibt ihr einen Schild (höchstens 3).";
    case "frueh": return "Wandelt sich schon eine Reihe früher um.";
    case "kleben": return "Klammergriff: Gegnerische Figuren direkt neben ihr können nicht ziehen (außer dem König).";
    case "schutz": return "Beschützer: Eigene Figuren direkt neben ihr können nicht von Bauern geschlagen werden.";
    case "anfang": return `In den ersten ${f[1]} Zügen der Partie unschlagbar.`;
    case "tausch": return "Einmal pro Partie: tauscht den Platz mit einer beliebigen eigenen Figur.";
    case "heim": return "Einmal pro Partie: springt auf ein freies Feld der eigenen Grundreihe.";
    case "teleport": return "Einmal pro Partie: teleportiert sich auf ein beliebiges freies Feld.";
    case "bekehren": return "Einmal pro Partie: bekehrt eine gegnerische Figur, die sie schlagen könnte (außer König und Dame) – sie spielt ab dann für dich.";
    case "bombe": return "Einmal pro Partie: explodiert und nimmt alle gegnerischen Figuren direkt neben sich mit (außer dem König).";
    case "notop": return "Einmal pro Partie: Notoperation – alle eigenen Figuren direkt neben ihr bekommen einen Schild.";
    case "entern": return "Entern: Schlägt sie eine Figur, übernimmt sie deren Fähigkeiten.";
    case "walze": return "Bauchklatscher: Schlägt sie, werden gegnerische Bauern direkt daneben ein Feld weggeschubst.";
    case "lied": return "Einmal pro Partie: singt – alle gegnerischen Figuren im Umkreis von 2 Feldern erstarren für einen Zug (außer dem König).";
    case "frieden": return "Frieden: Gegnerische Figuren direkt neben ihr können nichts schlagen (bedrohen aber weiter).";
    case "kroenung": return "Einmal pro Partie: krönt sich selbst zur Dame, sobald sie in der gegnerischen Hälfte steht.";
    case "fluch": return "Blutfluch: Wer sie schlägt, verliert alle seine Fähigkeiten.";
    case "neutral": return "Neutral: Kann nie geschlagen werden – schlägt aber selbst auch nie und bedroht niemanden.";
  }
  return "";
}
const SCH_SONDER = {tausch: "Platztausch", heim: "Heimsprung", teleport: "Teleport", bekehren: "Bekehren", bombe: "Explodieren", notop: "Notoperation", lied: "Singen", kroenung: "Krönung"};
const SCH_SONDER_ART = {tausch: "ta", heim: "te", teleport: "te", bekehren: "be", bombe: "bo", notop: "op", lied: "li", kroenung: "kr"};

// Für Tests (Node)
if (typeof module !== "undefined") module.exports = {SCH_EIGEN, SCH_POOL, schFxFuer, schFxText, schNeu, schAusFen, schZuege, schAusfuehren, schStatus, schKiZug, schImSchach, schBedroht, schSchluessel, schFigur, schAbleiten};
