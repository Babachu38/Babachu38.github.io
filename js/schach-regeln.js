// Babachu-Schach – Regeln, Fähigkeiten und Computergegner (reines Rechnen, keine Oberfläche)
// Brett: intern 14 × 14 Felder, s = Reihe * 14 + Linie. Gespielt wird anfangs auf den inneren 8 × 8 (Linien/Reihen 3–10, a1 = 45, h8 = 150).
// Ringsum sind 3 Reihen Platz, damit Fähigkeiten das Brett erweitern können.
// b.feld[s]: 1 = Feld da, 0 = kein Feld (Rand oder gelöscht), 2 = Flammen (kurz gesperrt).
// b.wand: Mauern zwischen zwei Nachbarfeldern (Set aus Kanten-Schlüsseln) oder null.
// Farbe 0 = Weiß, 1 = Schwarz.
// Figur: {c, t, k (Karten-ID), fx (Fähigkeiten), mv (schon gezogen), sch (Schilde), rk (Wiederkehr übrig), eu (verbrauchte Einmal-Fähigkeiten als Bitmaske),
//         ra (Rausch aktiv), fr (gelähmt bis Halbzug), stein (versteinert bis Halbzug), s (Startfeld), vor (Feld vor dem letzten Zug), unter (Figur, über der sie schwebt)}

const SN = 14, SN2 = SN * SN, SO = 3, SE = SO + 7;   // SO/SE: erste/letzte Linie bzw. Reihe des Grundbretts
const sF = s => s % SN, sR = s => (s / SN) | 0, sQ = (f, r) => r * SN + f;
const SCH_KERN = (() => { const a = new Array(SN2).fill(0); for (let r = SO; r <= SE; r++) for (let f = SO; f <= SE; f++) a[sQ(f, r)] = 1; return a; })();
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
const SCH_RITT = {R: [SCH_ORTH, 13], B: [SCH_DIAG, 13], Q: [SCH_ALLE, 13], R2: [SCH_ORTH, 2], R3: [SCH_ORTH, 3], B2: [SCH_DIAG, 2], B3: [SCH_DIAG, 3], NN: [SCH_SPR, 13]};
const SCH_BAUERNMUSTER = new Set(["vor", "vor2", "seit", "rueck", "dv", "dr"]);
const SCH_BASIS = {P: [["vor", "z"], ["dv", "s"]], N: [["N", ""]], B: [["B", ""]], R: [["R", ""]], Q: [["Q", ""]], K: [["K", ""]]};
// ungefährer Wert der Zusatzfähigkeiten (für den Computer)
const SCH_MW = {N: 260, K: 160, W: 90, F: 90, A: 70, D: 70, C: 200, Z: 190, H: 110, R: 430, B: 290, Q: 760, R2: 200, R3: 280, B2: 160, B3: 220, G: 230, NN: 420, WT: 520, RJ: 560, N2: 260,
  vor: 20, vor2: 35, seit: 55, rueck: 55, dv: 40, dr: 55};
const SCH_FW = {durch: 110, schild: 0, bfest: 50, fest: 70, rk: 140, rache: 110, frost: 70, satt: 90, frueh: 60, kleben: 140, schutz: 70, anfang: 30,
  tausch: 50, heim: 40, teleport: 110, bekehren: 180, bombe: 140,
  notop: 120, entern: 120, walze: 90, lied: 130, frieden: 140, kroenung: 260, fluch: 110, neutral: 120,
  rufen: 130, zeitstopp: 170, zeitreise: 90, rueckspul: 50, mauer: 90, loch: 70, anbau: 40, wildcard: 60, hover: 90, druck: 90, seelentausch: 120,
  medusa: 130, schuss: 170, erbe: 80, aufstieg: 120, spur: 60};
// Einmal-Fähigkeiten mit eigenem Knopf (und Schuss als Dauer-Knopf)
const SCH_AKTIV = ["tausch", "heim", "teleport", "bekehren", "bombe", "notop", "lied", "kroenung", "rufen", "zeitstopp", "zeitreise", "rueckspul", "mauer", "loch", "anbau", "druck", "seelentausch", "medusa"];
const SCH_DAUERKNOPF = ["schuss"];
const SCH_MAUER_ZEIT = 6, SCH_ZEITREISE = 4, SCH_STEIN_ZEIT = 6;
// Sprünge aus zwei Springerzügen (ohne Rückweg und ohne normale Springerfelder)
const SCH_N2 = (() => { const m = new Map(); for (const [a, b] of SCH_SPR) for (const [c, d] of SCH_SPR) { const x = a + c, y = b + d; if ((x || y) && !SCH_SPR.some(([p, q]) => p === x && q === y)) m.set(x + "," + y, [x, y]); } return [...m.values()]; })();

// Ist (f, r) ein betretbares Feld?
const schOk = (b, f, r) => f >= 0 && r >= 0 && f < SN && r < SN && b.feld[r * SN + f] === 1;
const schRel = (c, s) => c ? SE - sR(s) : sR(s) - SO;   // Reihe aus Sicht der Farbe (0 = eigene Grundreihe, 7 = gegnerische)
// Mauern: Kante zwischen zwei waagerecht/senkrecht benachbarten Feldern
const schKante = (a, c) => a < c ? a * SN2 + c : c * SN2 + a;
const schWand = (b, a, c) => b.wand !== null && b.wand.has(schKante(a, c));
// Darf man von s einen Schritt (df, dr) machen, ohne durch eine Mauer zu gehen? (Schräg: keine Mauer an der Ecke)
function schSchritt(b, s, df, dr) {
  if (b.wand === null) return true;
  const t = s + dr * SN + df;
  if (!df || !dr) return !b.wand.has(schKante(s, t));
  const x = s + df, y = s + dr * SN;
  return !(b.wand.has(schKante(s, x)) || b.wand.has(schKante(s, y)) || b.wand.has(schKante(x, t)) || b.wand.has(schKante(y, t)));
}
const schNah = (a, b) => a !== b && Math.abs(sF(a) - sF(b)) <= 1 && Math.abs(sR(a) - sR(b)) <= 1;
const schAbstand = (a, b) => Math.max(Math.abs(sF(a) - sF(b)), Math.abs(sR(a) - sR(b)));
const schWach = (q, b) => q.fl.neutral || q.stein > b.ply;   // bedroht niemanden
// deterministischer Zufall (beide Rechner und die Suche kommen aufs Gleiche)
const schZufall = (a, b) => { let x = Math.imul(a + 0x9e37, 0x85ebca6b) ^ Math.imul(b + 0x632b, 0xc2b2ae35); x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d); x ^= x >>> 12; return (x >>> 0) % 1000; };

// Wie viel Neues bringt ein Zugmuster einer Figur? (Anteil der Zielfelder, die sie nicht ohnehin schon hat – vom leeren Brett aus gemessen)
const schNeuAnteilCache = {};
function schNeuAnteil(m, t) {
  const key = m + "|" + t; if (key in schNeuAnteilCache) return schNeuAnteilCache[key];
  const b = schLeeresBrett(), s = sQ(SO + 3, SO + 3), dummy = {c: 0, fl: {}};
  const ziele = muster => { const out = new Set(); schZiele(b, s, dummy, muster.map(([x]) => [x, ""]), x => out.add(x)); return out; };
  const neu = ziele([[m]]), basis = ziele(SCH_BASIS[t]);
  let n = 0; for (const x of neu) if (!basis.has(x)) n++;
  return schNeuAnteilCache[key] = neu.size ? n / neu.size : 0;
}
// abgeleitete Werte einer Figur (Zugmuster, Merkmale, Wert) neu berechnen
function schAbleiten(p) {
  const pt = SCH_BASIS[p.t].slice(), fl = {};
  let sp = false, w = SCH_W[p.t];
  (p.fx || []).forEach((f, i) => {
    const a = f[0];
    if (a === "z") {
      if (SCH_BAUERNMUSTER.has(f[1]) && p.t !== "P") return;
      pt.push([f[1], f[2] || ""]); if (f[2] !== "z") sp = true;
      w += (SCH_MW[f[1]] || 50) * (f[2] ? .55 : 1) * schNeuAnteil(f[1], p.t);
    } else if (a === "e") { if (!(p.eu & (1 << i))) { sp = true; w += 40; } }
    else if (a === "rausch") { const v = (SCH_MW[f[1]] || 50) * schNeuAnteil(f[1], p.t); if (p.ra) { pt.push([f[1], ""]); sp = true; w += v; } else w += Math.min(60, v * .25); }
    else { fl[a] = f[1] ?? 1; if (!SCH_AKTIV.includes(a) || !(p.eu & (1 << i))) w += SCH_FW[a] || 0; }
  });
  if (fl.durch || fl.schuss) sp = true;
  if (p.t === "K") w -= SCH_W.K;   // König: nur die Fähigkeiten zählen
  p.pt = pt; p.fl = fl; p.sp = sp; p.w = w;
  return p;
}
function schFigur(c, t, def, s) {
  const fx = def?.fx || [], schild = fx.find(f => f[0] === "schild");
  return schAbleiten({c, t, k: def?.id || null, fx, mv: false, sch: schild ? schild[1] : 0, rk: fx.some(f => f[0] === "rk"), eu: 0, ra: false, fr: 0, s, vor: -1});
}
const schLeeresBrett = () => { const b = new Array(SN2).fill(null); b.feld = SCH_KERN.slice(); b.wand = null; b.ply = 0; return b; };
const schWild = b => b.some(p => p && p.fl.wildcard);
// Aufstellung: {slot ("a1" … "h2", aus Sicht der eigenen Farbe): Karten-Def} je Farbe
function schNeu(aufstellung = [{}, {}]) {
  const b = schLeeresBrett();
  for (let c = 0; c < 2; c++) for (let f = 0; f < 8; f++) {
    // Schwarz sieht das Brett gedreht: Aufstellung spiegeln, damit links aus eigener Sicht links bleibt (Dame und König bleiben)
    const grund = sQ(f + SO, c ? SE : SO), bauer = sQ(f + SO, c ? SE - 1 : SO + 1);
    const lg = "abcdefgh"[c && f !== 3 && f !== 4 ? 7 - f : f], lb = "abcdefgh"[c ? 7 - f : f];
    b[grund] = schFigur(c, SCH_GRUND[f], aufstellung[c]?.[lg + "1"], grund);
    b[bauer] = schFigur(c, "P", aufstellung[c]?.[lb + "2"], bauer);
  }
  return {b, am: 0, ep: -1, epP: -1, ply: 0, halb: 0, k: [sQ(SO + 4, SO), sQ(SO + 4, SE)], mauern: [], zr: [], zug2: -1, wild: schWild(b)};
}
// Stellung aus FEN (für Tests)
function schAusFen(fen) {
  const [brett, am, ro, ep] = fen.split(" "), b = schLeeresBrett(), k = [-1, -1];
  brett.split("/").forEach((zeile, i) => {
    let f = 0; const r = 7 - i;
    for (const ch of zeile) {
      if (/\d/.test(ch)) { f += +ch; continue; }
      const c = ch === ch.toUpperCase() ? 0 : 1, t = ch.toUpperCase(), s = sQ(f + SO, r + SO);
      b[s] = schFigur(c, t, null, s); b[s].mv = true; if (t === "K") k[c] = s; f++;
    }
  });
  const rechte = (ro || "-"), e1 = sQ(SO + 4, SO), e8 = sQ(SO + 4, SE);
  if (b[e1]?.t === "K" && b[e1].c === 0 && /[KQ]/.test(rechte)) b[e1].mv = false;
  if (b[e8]?.t === "K" && b[e8].c === 1 && /[kq]/.test(rechte)) b[e8].mv = false;
  if (rechte.includes("K") && b[sQ(SE, SO)]) b[sQ(SE, SO)].mv = false;
  if (rechte.includes("Q") && b[sQ(SO, SO)]) b[sQ(SO, SO)].mv = false;
  if (rechte.includes("k") && b[sQ(SE, SE)]) b[sQ(SE, SE)].mv = false;
  if (rechte.includes("q") && b[sQ(SO, SE)]) b[sQ(SO, SE)].mv = false;
  let eps = -1, epP = -1;
  if (ep && ep !== "-") { eps = sQ("abcdefgh".indexOf(ep[0]) + SO, +ep[1] - 1 + SO); epP = am === "w" ? eps - SN : eps + SN; }
  return {b, am: am === "w" ? 0 : 1, ep: eps, epP, ply: 0, halb: 0, k, mauern: [], zr: [], zug2: -1, wild: false};
}

// Alle Zielfelder einer Figur nach Mustern: fn(ziel, schlagen?)
function schZiele(b, s, p, muster, fn) {
  const f = sF(s), r = sR(s), d = p.c ? -1 : 1;
  const eins = (df, dr, mo) => {
    const nf = f + df, nr = r + dr; if (!schOk(b, nf, nr)) return;
    if (df * df + dr * dr <= 2 && !schSchritt(b, s, df, dr)) return;   // Einzelschritt durch eine Mauer? (Sprünge gehen drüber)
    const t = nr * SN + nf, q = b[t];
    if (!q) { if (mo !== "s") fn(t, false); } else if (q.c !== p.c && mo !== "z") fn(t, true);
  };
  for (const [m, mo] of muster) {
    const L = SCH_LEAP[m];
    if (L) { for (const [df, dr] of L) eins(df, dr, mo); continue; }
    const R = SCH_RITT[m];
    if (R) {
      const [dirs, max] = R, gleiten = m !== "NN";
      for (const [df, dr] of dirs) {
        let nf = f, nr = r;
        for (let i = 0; i < max; i++) {
          if (gleiten && !schSchritt(b, nr * SN + nf, df, dr)) break;
          nf += df; nr += dr; if (!schOk(b, nf, nr)) break;
          const t = nr * SN + nf, q = b[t];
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
            if (!schSchritt(b, nr * SN + nf, df, dr)) break;
            nf += df; nr += dr; if (!schOk(b, nf, nr)) break;
            const t = nr * SN + nf, q = b[t];
            if (q) { if (q.c !== p.c && mo !== "z") fn(t, true); break; }
            if (mo !== "s") fn(t, false);
            for (const [ef, er] of df ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]]) {
              let xf = nf, xr = nr;
              while (true) { if (!schSchritt(b, xr * SN + xf, ef, er)) break; xf += ef; xr += er; if (!schOk(b, xf, xr)) break; const u = xr * SN + xf, w = b[u]; if (w) { if (w.c !== p.c && mo !== "z") fn(u, true); break; } if (mo !== "s") fn(u, false); }
            }
          }
        }
        break;
      case "RJ":   // Rakete: springt gerade über alle Figuren hinweg
        for (const [df, dr] of SCH_ORTH) { let nf = f + df, nr = r + dr; while (schOk(b, nf, nr)) { const t = nr * SN + nf, q = b[t]; if (!q) { if (mo !== "s") fn(t, false); } else if (q.c !== p.c && mo !== "z") fn(t, true); nf += df; nr += dr; } }
        break;
      case "N2": for (const [df, dr] of SCH_N2) eins(df, dr, mo); break;
      case "G":   // Grashüpfer: springt über die erste Figur und landet direkt dahinter
        for (const [df, dr] of SCH_ALLE) {
          if (!schSchritt(b, s, df, dr)) continue;
          let nf = f + df, nr = r + dr;
          while (schOk(b, nf, nr) && !b[nr * SN + nf] && schSchritt(b, nr * SN + nf, df, dr)) { nf += df; nr += dr; }
          if (!schOk(b, nf, nr)) continue;
          nf += df; nr += dr; if (!schOk(b, nf, nr)) continue;
          const t = nr * SN + nf, q = b[t];
          if (!q) { if (mo !== "s") fn(t, false); } else if (q.c !== p.c && mo !== "z") fn(t, true);
        }
        break;
      case "vor": eins(0, d, "z"); break;
      case "vor2": if (schOk(b, f, r + d) && !b[(r + d) * SN + f] && schSchritt(b, s, 0, d) && schSchritt(b, s + d * SN, 0, d)) eins(0, 2 * d, "z"); break;
      case "seit": eins(1, 0, "z"); eins(-1, 0, "z"); break;
      case "rueck": eins(0, -d, "z"); break;
      case "dv": eins(1, d, mo); eins(-1, d, mo); break;
      case "dr": eins(1, -d, mo); eins(-1, -d, mo); break;
    }
  }
}
// Einmal-Zugmuster, die noch übrig sind
const schEinmal = p => { const out = []; p.fx.forEach((f, i) => { if (f[0] === "e" && !(p.eu & (1 << i))) out.push([f[1], ""]); }); return out; };

// Wird Feld s von Farbe by angegriffen? (Gelähmte und festgeklebte Figuren bedrohen weiterhin, versteinerte und neutrale nicht.)
const SCH_SPR_FLACH = SCH_SPR.flat(), SCH_ALLE_FLACH = SCH_ALLE.flat();
function schBedroht(b, s, by) {
  const f = sF(s), r = sR(s), fd = b.feld, offen = b.wand === null;
  for (let i = 0; i < 16; i += 2) {
    const nf = f + SCH_SPR_FLACH[i], nr = r + SCH_SPR_FLACH[i + 1]; if (nf < 0 || nr < 0 || nf >= SN || nr >= SN) continue;
    const t = nr * SN + nf; if (fd[t] !== 1) continue;
    const q = b[t]; if (q && q.c === by && q.t === "N" && !schWach(q, b)) return true;
  }
  for (let i = 0; i < 16; i += 2) {
    const df = SCH_ALLE_FLACH[i], dr = SCH_ALLE_FLACH[i + 1], nf = f + df, nr = r + dr; if (nf < 0 || nr < 0 || nf >= SN || nr >= SN) continue;
    const t = nr * SN + nf; if (fd[t] !== 1 || !(offen || schSchritt(b, s, df, dr))) continue;
    const q = b[t]; if (q && q.c === by && q.t === "K" && !schWach(q, b)) return true;
  }
  const d = by ? -1 : 1;
  for (let df = -1; df <= 1; df += 2) {
    const nf = f + df, nr = r - d; if (nf < 0 || nr < 0 || nf >= SN || nr >= SN) continue;
    const t = nr * SN + nf; if (fd[t] !== 1 || !(offen || schSchritt(b, s, df, -d))) continue;
    const q = b[t]; if (q && q.c === by && q.t === "P" && !schWach(q, b)) return true;
  }
  for (let i = 0; i < 16; i += 2) {
    const df = SCH_ALLE_FLACH[i], dr = SCH_ALLE_FLACH[i + 1], gerade = i < 8;
    let nf = f, nr = r;
    while (true) {
      if (!offen && !schSchritt(b, nr * SN + nf, df, dr)) break;
      nf += df; nr += dr; if (nf < 0 || nr < 0 || nf >= SN || nr >= SN) break;
      const t = nr * SN + nf; if (fd[t] !== 1) break;
      const q = b[t];
      if (q) { if (q.c === by && !schWach(q, b) && (q.t === "Q" || (gerade ? q.t === "R" : q.t === "B"))) return true; break; }
    }
  }
  // Figuren mit Zusatzfähigkeiten einzeln prüfen (Feld kurz mit einer gegnerischen Puppe besetzen)
  const spl = b.spl || (b.spl = b.reduce((a, q, i) => (q && q.sp && a.push(i), a), []));
  const alt = b[s]; let treffer = false;
  b[s] = alt && alt.c !== by ? alt : {c: 1 - by};
  for (let j = 0; j < spl.length && !treffer; j++) {
    const i = spl[j], q = b[i]; if (!q || q.c !== by || !q.sp || i === s || schWach(q, b)) continue;
    const fn = (t, schlag) => { if (t === s && schlag) treffer = true; };
    schZiele(b, i, q, q.pt, fn);
    if (!treffer) { const e = schEinmal(q); if (e.length) schZiele(b, i, q, e, fn); }
    if (!treffer && q.fl.schuss) schZiele(b, i, q, [[q.fl.schuss, "s"]], fn);
  }
  b[s] = alt;
  return treffer;
}
const schImSchach = st => st.k[st.am] >= 0 && schBedroht(st.b, st.k[st.am], 1 - st.am);

// Darf Angreifer a die Figur q auf t schlagen? (Schutz-Fähigkeiten)
function schDarfSchlagen(st, a, q, t) {
  if (a.fl.neutral) return false;
  if (q.t === "K") return false;   // Könige werden nie geschlagen (Matt entscheidet) – wichtig für Doppelzüge
  const fl = q.fl;
  if (fl.neutral || q.stein > st.ply) return false;
  if (fl.anfang && st.ply < fl.anfang * 2) return false;
  if (a.t === "P" && fl.bfest) return false;
  if (a.t === "N" && fl.bfest >= 2) return false;
  if (fl.fest && SCH_STAERKE[a.t] < SCH_STAERKE[q.t]) return false;
  if (a.t === "P") for (const [df, dr] of SCH_ALLE) {
    const nf = sF(t) + df, nr = sR(t) + dr; if (!schOk(st.b, nf, nr)) continue;
    const x = st.b[nr * SN + nf]; if (x && x.c === q.c && x.fl.schutz && x.t !== "K") return false;
  }
  return true;
}
const schUmwRang = p => p.fl.frueh ? 7 - p.fl.frueh : 7;
const schBauerDarfHin = (p, t) => p.t !== "P" || (schRel(p.c, t) >= 1 && schRel(p.c, t) < schUmwRang(p));
const schGelaehmt = (st, p, s, kleber) => p.fr > st.ply || p.stein > st.ply || (p.t !== "K" && kleber.some(k => schNah(k, s)));
const schFrei = (b, t) => b.feld[t] === 1 && !b[t];
const schNachbarn = s => SCH_ALLE.map(([df, dr]) => [sF(s) + df, sR(s) + dr]).filter(([f, r]) => f >= 0 && r >= 0 && f < SN && r < SN).map(([f, r]) => sQ(f, r));
// Mauer bauen: Kanten hinter Feld t (von der Figur auf s aus gesehen), 3 Felder lang
function schMauerKanten(b, s, t) {
  const dx = sF(t) - sF(s), dy = sR(t) - sR(s), out = [];
  if (!dx && !dy) return out;
  const quer = Math.abs(dy) >= Math.abs(dx);   // Figur steht davor/dahinter -> waagerechte Mauer
  const sx = quer ? 0 : Math.sign(dx), sy = quer ? Math.sign(dy) : 0;
  for (const o of [-1, 0, 1]) {
    const f = sF(t) + (quer ? o : 0), r = sR(t) + (quer ? 0 : o), f2 = f + sx, r2 = r + sy;
    if (f < 0 || r < 0 || f >= SN || r >= SN || f2 < 0 || r2 < 0 || f2 >= SN || r2 >= SN) continue;
    const a = sQ(f, r), c = sQ(f2, r2);
    if (!b.feld[a] || !b.feld[c] || schWand(b, a, c)) continue;
    out.push(schKante(a, c));
  }
  return out;
}
// Brett erweitern: art "3" = 3×3-Feld an der nächsten Seite, sonst eine ganze Spalte
function schAnbauFelder(b, s, art) {
  const f = sF(s), r = sR(s), da = x => b.feld[x] !== 0;
  const seiten = [["L", f - SO, 0], ["R", SE - f, 0], ["U", r - SO, 1], ["O", SE - r, 1]].sort((a, c) => a[1] - c[1] || a[2] - c[2]);
  for (const [seite] of seiten) {
    if (art !== "3" && (seite === "U" || seite === "O")) continue;
    const waag = seite === "L" || seite === "R";
    const band = art === "3" ? [0, 1, 2].map(i => Math.min(Math.max((waag ? r : f) - 1, SO), SE - 2) + i) : Array.from({length: 8}, (_, i) => SO + i);
    // äußerstes vorhandenes Feld in diesem Streifen
    let rand = seite === "L" || seite === "U" ? SN : -1;
    for (const x of band) for (let y = 0; y < SN; y++) { const q = waag ? sQ(y, x) : sQ(x, y); if (!da(q)) continue; rand = seite === "L" || seite === "U" ? Math.min(rand, y) : Math.max(rand, y); }
    const tiefe = art === "3" ? 3 : 1, neu = [];
    for (let k = 1; k <= tiefe; k++) {
      const y = seite === "L" || seite === "U" ? rand - k : rand + k;
      if (y < 0 || y >= SN) { neu.length = 0; break; }
      for (const x of band) neu.push(waag ? sQ(y, x) : sQ(x, y));
    }
    if (neu.length && neu.every(x => b.feld[x] === 0)) return neu;
  }
  return [];
}
const schWandNeu = mauern => { const w = new Set(); for (const m of mauern) for (const k of m.kanten || []) w.add(k); return w.size ? w : null; };

// Alle erlaubten Züge
function schZuege(st, nurVon = -1) {
  const b = st.b, am = st.am, out = [], kleber = [], friede = [];
  for (let i = 0; i < SN2; i++) { const q = b[i]; if (q && q.c !== am && !(q.stein > st.ply)) { if (q.fl.kleben) kleber.push(i); if (q.fl.frieden) friede.push(i); } }
  const imSchach = schImSchach(st), kS = st.k[am];
  // Schnellweg: Steht der König nicht im Schach und hat der Gegner keine Sonderfiguren, kann ein normaler Zug einer Figur,
  // die nicht auf einer Linie mit dem eigenen König steht, ihn nicht in Gefahr bringen.
  const schnell = !imSchach && kS >= 0 && !st.mauern.length && !st.zr.length && !b.some(q => q && q.c !== am && (q.sp || q.fl.erbe));
  const aufLinie = x => { const df = sF(x) - sF(kS), dr = sR(x) - sR(kS); return !df || !dr || Math.abs(df) === Math.abs(dr); };
  for (let s = 0; s < SN2; s++) {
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
      const d = am ? -SN : SN;
      if (schRel(am, s) === 1 && schFrei(b, s + d) && schFrei(b, s + 2 * d) && schSchritt(b, s, 0, d / SN) && schSchritt(b, s + d, 0, d / SN)) neu({f: s, t: s + 2 * d, k: "n", x: false, e: -1}, s + 2 * d + "n");
      const q = st.ep >= 0 ? b[st.epP] : null;
      if (q && q.t === "P" && q.c !== am && !b[st.ep] && Math.abs(sF(st.ep) - sF(s)) === 1 && sR(st.ep) === sR(s) + (am ? -1 : 1) && schSchritt(b, s, sF(st.ep) - sF(s), am ? -1 : 1)
        && q.sch === 0 && schDarfSchlagen(st, p, q, st.epP)) neu({f: s, t: st.ep, k: "ep", x: true, e: -1}, st.ep + "ep");
      // Schweben: ein Feld vor auf eine Figur (eigene oder gegnerische, kein König)
      if (p.fl.hover) { const t = s + d, q2 = b[t]; if (b.feld[t] === 1 && schSchritt(b, s, 0, d / SN) && q2 && q2.t !== "K" && !q2.unter && schRel(am, t) < schUmwRang(p)) neu({f: s, t, k: "ho", x: false, e: -1}, t + "ho"); }
    }
    if (p.t === "K" && !p.mv && !imSchach && s === sQ(SO + 4, am ? SE : SO)) {
      const r = sQ(SO, am ? SE : SO);   // Linie a
      const weg = (von, bis) => { for (let x = Math.min(von, bis); x < Math.max(von, bis); x++) if (schWand(b, r + x, r + x + 1)) return false; return true; };
      const ok = (rs, leer, sicher) => { const rk = b[r + rs]; return rk && rk.c === am && rk.t === "R" && !rk.mv && !rk.unter && leer.every(x => schFrei(b, r + x)) && sicher.every(x => !schBedroht(b, r + x, 1 - am)) && weg(4, rs); };
      if (ok(7, [5, 6], [5])) neu({f: s, t: r + 6, k: "ro", x: false, e: -1}, "ro6");
      if (ok(0, [1, 2, 3], [3])) neu({f: s, t: r + 2, k: "ro", x: false, e: -1}, "ro2");
    }
    p.fx.forEach((f, i) => {
      if (p.eu & (1 << i)) return;
      const umkreis = (n, fn) => { for (let t = 0; t < SN2; t++) if (t !== s && schAbstand(s, t) <= n) fn(t); };
      switch (f[0]) {
        case "e": schZiele(b, s, p, [[f[1], ""]], (t, x) => add(t, x, i)); break;
        case "tausch": if (!p.unter) for (let t = 0; t < SN2; t++) { const q = b[t]; if (q && q.c === am && t !== s && !q.unter && schBauerDarfHin(p, t) && schBauerDarfHin(q, s)) neu({f: s, t, k: "ta", x: false, e: i}, t + "ta"); } break;
        case "heim": for (let x = 0; x < SN; x++) { const t = sQ(x, am ? SE : SO); if (schFrei(b, t) && schBauerDarfHin(p, t)) neu({f: s, t, k: "te", x: false, e: i}, t + "te"); } break;
        case "teleport": for (let t = 0; t < SN2; t++) if (schFrei(b, t) && schBauerDarfHin(p, t)) neu({f: s, t, k: "te", x: false, e: i}, t + "te"); break;
        case "bekehren": schZiele(b, s, p, p.pt, (t, x) => { const q = b[t]; if (x && q.t !== "K" && q.t !== "Q" && (q.t !== "P" || schRel(am, t) < schUmwRang(q))) neu({f: s, t, k: "be", x: false, e: i}, t + "be"); }); break;
        case "notop": if (schNachbarn(s).some(x => { const q = b[x]; return q && q.c === am && q.t !== "K" && q.sch < 3; })) neu({f: s, t: s, k: "op", x: false, e: i}, "op"); break;
        case "lied": if (b.some((q, x) => q && q.c !== am && q.t !== "K" && schAbstand(s, x) <= 2)) neu({f: s, t: s, k: "li", x: false, e: i}, "li"); break;
        case "kroenung": if (p.t === "P" && schRel(am, s) >= 4) neu({f: s, t: s, k: "kr", x: false, e: i}, "kr"); break;
        case "bombe": if (schNachbarn(s).some(x => { const q = b[x]; return q && q.c !== am && q.t !== "K"; })) neu({f: s, t: s, k: "bo", x: true, e: i}, "bo"); break;
        // --- neue Fähigkeiten ---
        case "rufen": { const typ = f[1] === "=" ? (p.t === "K" ? "P" : p.t) : f[1] || "P";
          for (const t of schNachbarn(s)) if (schFrei(b, t) && (typ !== "P" || (schRel(am, t) >= 1 && schRel(am, t) < 7))) neu({f: s, t, k: "ru", x: false, e: i}, t + "ru"); break; }
        case "zeitstopp": if (st.zug2 < 0) neu({f: s, t: s, k: "zp", x: false, e: i}, "zp"); break;
        case "zeitreise": if (p.t !== "K") neu({f: s, t: s, k: "zr", x: false, e: i}, "zr"); break;
        case "rueckspul": if (p.vor >= 0 && schFrei(b, p.vor) && schBauerDarfHin(p, p.vor)) neu({f: s, t: p.vor, k: "rs", x: false, e: i}, "rs"); break;
        case "mauer": umkreis(2, t => { if (b.feld[t] && schMauerKanten(b, s, t).length) neu({f: s, t, k: "ma", x: false, e: i}, t + "ma"); }); break;
        case "loch": umkreis(2, t => { if (schFrei(b, t)) neu({f: s, t, k: "lo", x: false, e: i}, t + "lo"); }); break;
        case "anbau": if (schAnbauFelder(b, s, f[1]).length) neu({f: s, t: s, k: "an", x: false, e: i}, "an"); break;
        case "druck": if (schNachbarn(s).some(x => { const q = b[x]; return q && q.c !== am && q.t !== "K" && !q.fl.neutral; })) neu({f: s, t: s, k: "dw", x: false, e: i}, "dw"); break;
        case "seelentausch": if (!p.unter) umkreis(3, t => { const q = b[t]; if (q && q.c !== am && q.t !== "K" && !q.unter && !(q.stein > st.ply) && schBauerDarfHin(p, t) && schBauerDarfHin(q, s)) neu({f: s, t, k: "sw", x: false, e: i}, t + "sw"); }); break;
        case "medusa": umkreis(2, t => { const q = b[t]; if (q && q.c !== am && q.t !== "K" && !(q.stein > st.ply)) neu({f: s, t, k: "ve", x: false, e: i}, t + "ve"); }); break;
        case "schuss": if (!friedlich) schZiele(b, s, p, [[f[1], "s"]], (t, x) => { const q = b[t]; if (x && schDarfSchlagen(st, p, q, t)) neu({f: s, t, k: "fs", x: true, e: i}, t + "fs"); }); break;
      }
    });
    const frei = schnell && p.t !== "K" && !aufLinie(s) && !p.fl.walze;
    for (const m of roh) {
      if (frei && m.k === "n") { out.push(m); continue; }
      const n = schAusfuehren(st, m, true); if (n.k[am] < 0 || !schBedroht(n.b, n.k[am], 1 - am)) out.push(m);
    }
  }
  return out;
}

// Fähigkeit verbrauchen (Schuss ist dauerhaft)
const schVerbraucht = (p, i) => i >= 0 && !SCH_DAUERKNOPF.includes(p.fx[i]?.[0]) ? schAbleiten({...p, eu: p.eu | (1 << i), mv: true}) : (p.mv ? p : {...p, mv: true});
// Geschlagene Figur mit Wiederkehr kehrt aufs Startfeld zurück (wenn frei)
function schZurueck(b, x, ev) {
  if (!x) return;
  if (x.rk && schFrei(b, x.s) && x.t !== "K") { b[x.s] = {...x, rk: false, mv: false, fr: 0, unter: null}; ev?.push({a: "rk", s: x.s, k: x.k}); }
  if (x.unter) schZurueck(b, x.unter, ev);
}
// Figur verlässt ihr Feld: darunterliegende Figur wird wieder frei
const schAbheben = (b, s) => { const p = b[s]; b[s] = p?.unter || null; return p?.unter ? {...p, unter: null} : p; };

// Zug ausführen -> neue Stellung (schnell = ohne Ereignisliste, für die Suche)
function schAusfuehren(st, m, schnell) {
  const b = st.b.slice(), am = st.am, p = st.b[m.f], ev = schnell ? null : [];
  b.feld = st.b.feld; b.wand = st.b.wand; b.ply = st.ply + 1;
  const n = {b, am: 1 - am, ep: -1, epP: -1, ply: st.ply + 1, halb: st.halb + 1, k: st.k.slice(), ev, mauern: st.mauern, zr: st.zr, zug2: st.zug2, wild: st.wild};
  const eigenesFeld = () => { if (b.feld === st.b.feld) b.feld = b.feld.slice(); return b.feld; };
  const flammen = (t, bis) => { eigenesFeld()[t] = 2; n.mauern = [...n.mauern.filter(w => w.s !== t), {s: t, bis}]; };
  switch (m.k) {
    case "ab": { const q = b[m.t]; b[m.t] = {...q, sch: q.sch - 1}; ev?.push({a: "ab", t: m.t, k: q.k}); break; }
    case "ta": {
      const q = b[m.t]; b[m.t] = schVerbraucht(p, m.e); b[m.f] = q.mv ? q : {...q, mv: true};
      if (p.t === "K") n.k[am] = m.t; if (q.t === "K") n.k[am] = m.f;
      ev?.push({a: "ta", k: p.k}); break;
    }
    case "te": case "rs": { const a = schAbheben(b, m.f); b[m.t] = schVerbraucht({...a, vor: m.f}, m.e); if (p.t === "K") n.k[am] = m.t; ev?.push({a: m.k, k: p.k}); break; }
    case "be": { const q = b[m.t]; b[m.t] = schAbleiten({...q, c: am, rk: false, mv: true, fr: 0}); b[m.f] = schVerbraucht(p, m.e); ev?.push({a: "be", k: p.k, opfer: q.k, t: q.t}); break; }
    case "bo": {
      schAbheben(b, m.f); n.halb = 0; let anz = 0;
      for (const x of schNachbarn(m.f)) {
        const q = b[x]; if (!q || q.c === am || q.t === "K" || q.fl.neutral || q.stein > st.ply) continue;
        if (q.sch > 0) b[x] = {...q, sch: q.sch - 1}; else { b[x] = null; anz++; schZurueck(b, q, ev); }
      }
      schZurueck(b, {...p, unter: null}, ev);
      ev?.push({a: "bo", k: p.k, anz}); break;
    }
    case "op": {   // Notoperation: Schilde für die Nachbarn
      for (const x of schNachbarn(m.f)) { const q = b[x]; if (q && q.c === am && q.t !== "K" && q.sch < 3) b[x] = {...q, sch: q.sch + 1}; }
      b[m.f] = schVerbraucht(p, m.e); ev?.push({a: "op", k: p.k}); break;
    }
    case "li": {   // Lied: Gegner in der Nähe erstarren eine Runde
      let anz = 0;
      for (let x = 0; x < SN2; x++) { const q = b[x]; if (q && q.c !== am && q.t !== "K" && schAbstand(x, m.f) <= 2) { b[x] = {...q, fr: Math.max(q.fr, n.ply + 2)}; anz++; } }
      b[m.f] = schVerbraucht(p, m.e); ev?.push({a: "li", k: p.k, anz}); break;
    }
    case "kr": b[m.f] = schAbleiten({...schVerbraucht(p, m.e), t: "Q"}); n.halb = 0; ev?.push({a: "kr", k: p.k}); break;
    case "ro": {
      const r = sQ(SO, am ? SE : SO), kurz = m.t === r + 6;
      b[m.t] = {...p, mv: true}; b[m.f] = null;
      const rf = kurz ? r + 7 : r, rt = kurz ? r + 5 : r + 3;
      b[rt] = {...b[rf], mv: true}; b[rf] = null; n.k[am] = m.t;
      ev?.push({a: "ro", kurz}); break;
    }
    // --- neue Fähigkeiten ---
    case "ru": {   // Beschwörung
      const f = p.fx[m.e], typ = f[1] === "=" ? (p.t === "K" ? "P" : p.t) : f[1] || "P";
      b[m.t] = {...schFigur(am, typ, null, m.t), mv: true, gerufen: true}; b[m.f] = schVerbraucht(p, m.e);
      ev?.push({a: "ru", k: p.k, t: typ}); break;
    }
    case "zp": b[m.f] = schVerbraucht(p, m.e); n.am = am; n.zug2 = am; ev?.push({a: "zp", k: p.k}); break;
    case "zr": { const a = schAbheben(b, m.f); n.zr = [...n.zr, {p: schVerbraucht(a, m.e), s: m.f, bis: n.ply + SCH_ZEITREISE}]; ev?.push({a: "zr", k: p.k}); break; }
    case "ma": {   // Mauer zwischen den Feldern
      const kanten = schMauerKanten(b, m.f, m.t);
      n.mauern = [...n.mauern, {t: m.t, kanten, bis: n.ply + SCH_MAUER_ZEIT}]; b.wand = schWandNeu(n.mauern);
      b[m.f] = schVerbraucht(p, m.e); ev?.push({a: "ma", k: p.k}); break;
    }
    case "lo": eigenesFeld()[m.t] = 0; b[m.f] = schVerbraucht(p, m.e); ev?.push({a: "lo", k: p.k}); break;
    case "an": {   // Anbau: neue Felder an der nächsten Seite
      const fd = eigenesFeld(), neuF = schAnbauFelder(b, m.f, p.fx[m.e]?.[1]);
      for (const x of neuF) fd[x] = 1;
      b[m.f] = schVerbraucht(p, m.e); ev?.push({a: "an", k: p.k, anz: neuF.length}); break;
    }
    case "dw": {   // Druckwelle: Nachbarn ein Feld wegschieben
      let anz = 0;
      for (const x of schNachbarn(m.f)) {
        const q = b[x], z = 2 * x - m.f; if (!q || q.c === am || q.t === "K" || q.fl.neutral) continue;
        if (z < 0 || z >= SN2 || schAbstand(z, x) !== 1 || !schFrei(b, z) || !schBauerDarfHin(q, z) || !schSchritt(b, x, sF(z) - sF(x), sR(z) - sR(x))) { b[x] = {...q, fr: Math.max(q.fr, n.ply + 2)}; anz++; continue; }
        const w = schAbheben(b, x); b[z] = {...w, mv: true}; anz++;
      }
      b[m.f] = schVerbraucht(p, m.e); ev?.push({a: "dw", k: p.k, anz}); break;
    }
    case "sw": { const q = b[m.t]; b[m.t] = schVerbraucht(p, m.e); b[m.f] = {...q, mv: true}; if (p.t === "K") n.k[am] = m.t; ev?.push({a: "sw", k: p.k, opfer: q.k}); break; }
    case "ve": { const q = b[m.t]; b[m.t] = {...q, fr: n.ply + SCH_STEIN_ZEIT, stein: n.ply + SCH_STEIN_ZEIT}; b[m.f] = schVerbraucht(p, m.e); ev?.push({a: "ve", k: p.k, opfer: q.k}); break; }
    case "fs": {   // Schuss: schlägt, ohne sich zu bewegen
      const q = b[m.t]; let a = schVerbraucht(p, m.e);
      if (q.sch > 0) { b[m.t] = {...q, sch: q.sch - 1}; ev?.push({a: "ab", t: m.t, k: q.k}); }
      else {
        n.halb = 0; b[m.t] = null; ev?.push({a: "x", t: q.t, k: q.k, von: p.k, schuss: true});
        if (q.fl.frost && a.t !== "K") { a = {...a, fr: n.ply + 4}; ev?.push({a: "frost", k: q.k}); }
        schZurueck(b, q, ev);
      }
      b[m.f] = a; break;
    }
    case "ho": {   // Schweben: auf eine Figur stellen
      const a = schAbheben(b, m.f), q = b[m.t];
      b[m.t] = {...a, mv: true, vor: m.f, unter: q}; n.halb = 0; ev?.push({a: "ho", k: p.k, unter: q.k, t: q.t}); break;
    }
    default: {   // "n" und "ep"
      let q = b[m.t];
      if (m.k === "ep") { q = b[st.epP]; b[st.epP] = null; }
      let a = schAbheben(b, m.f);
      a = {...a, mv: true, vor: m.f};
      if (m.e >= 0) a = schVerbraucht(a, m.e);
      if (p.t === "P") {
        n.halb = 0;
        if (Math.abs(sR(m.t) - sR(m.f)) === 2 && sF(m.t) === sF(m.f)) { n.ep = (m.f + m.t) / 2; n.epP = m.t; }
      }
      if (m.u) { a = schAbleiten({...a, t: m.u}); ev?.push({a: "umw", u: m.u}); }
      if (a.fl.spur && schFrei(b, m.f)) { flammen(m.f, n.ply + 1); ev?.push({a: "spur", k: a.k}); }
      if (q) {
        n.halb = 0; ev?.push({a: "x", t: q.t, k: q.k, von: p.k, unter: q.unter?.k || (q.unter ? q.unter.t : "")});
        let weg = false;
        if (q.fl.rache && a.t !== "K") { weg = true; ev?.push({a: "rache", k: q.k}); }
        if (q.fl.frost && a.t !== "K" && !weg) { a = {...a, fr: n.ply + 4}; ev?.push({a: "frost", k: q.k}); }
        if (a.fl.satt && a.sch < 3) a = {...a, sch: a.sch + 1};
        if (!a.ra && a.fx.some(f => f[0] === "rausch")) { a = schAbleiten({...a, ra: true}); ev?.push({a: "rausch", k: a.k}); }
        if (a.fl.entern && q.fx.length) { a = schAbleiten({...a, fx: [...a.fx, ...q.fx.filter(f => !a.fx.some(g => g[0] === f[0] && g[1] === f[1]))].slice(0, 10)}); ev?.push({a: "entern", k: a.k, opfer: q.k}); }
        if (a.fl.aufstieg && a.t !== "K" && a.t !== "Q") { a = schAbleiten({...a, t: {P: "N", N: "B", B: "R", R: "Q"}[a.t]}); ev?.push({a: "aufstieg", k: a.k, t: a.t}); }
        if (q.fl.fluch && a.fx.length) { a = schAbleiten({...a, fx: [], eu: 0, sch: 0, rk: false, ra: false}); ev?.push({a: "fluch", k: q.k}); }
        b[m.t] = weg ? null : a;
        if (!weg && a.fl.walze) {   // Bauchklatscher: gegnerische Bauern daneben werden weggeschubst
          let anz = 0;
          for (const [df, dr] of SCH_ALLE) {
            const nf = sF(m.t) + df, nr = sR(m.t) + dr; if (!schOk(b, nf, nr)) continue;
            const x = nr * SN + nf, w = b[x]; if (!w || w.c === am || w.t !== "P") continue;
            const zf = nf + df, zr = nr + dr; if (!schOk(b, zf, zr)) continue;
            const z = zr * SN + zf; if (b[z] || !schBauerDarfHin(w, z)) continue;
            b[z] = {...schAbheben(b, x), mv: true}; anz++;
          }
          if (anz) ev?.push({a: "walze", k: a.k, anz});
        }
        if (q.fl.erbe && q.t !== "K") {   // Erbe: ein eigener Bauer daneben übernimmt ihre Figur
          const x = schNachbarn(m.t).find(x => b[x] && b[x].c === q.c && b[x].t === "P" && !b[x].unter);
          if (x !== undefined) { b[x] = schAbleiten({...b[x], t: q.t === "P" ? "P" : q.t, fx: q.fx, eu: q.eu, k: q.k || b[x].k, sch: Math.max(b[x].sch, 0)}); ev?.push({a: "erbe", k: q.k, t: q.t}); }
        }
        schZurueck(b, q, ev);
        if (weg) schZurueck(b, a, ev);
      } else b[m.t] = a;
      if (p.t === "K") n.k[am] = m.t;
    }
  }
  // Doppelzug (Zeitstopp): nach dem Aktivieren darf man zweimal hintereinander ziehen
  if (m.k !== "zp" && st.zug2 === am) { n.am = am; n.zug2 = -1; }
  // Mauern verfallen
  if (n.mauern.length && n.mauern.some(w => w.bis <= n.ply)) {
    const alt = n.mauern.filter(w => w.bis <= n.ply);
    if (alt.some(w => w.s !== undefined)) { const fd = eigenesFeld(); for (const w of alt) if (w.s !== undefined && fd[w.s] === 2) fd[w.s] = 1; }
    n.mauern = n.mauern.filter(w => w.bis > n.ply);
    if (alt.some(w => w.kanten)) b.wand = schWandNeu(n.mauern);
  }
  // Zeitreisende kehren zurück
  if (n.zr.length && n.zr.some(x => x.bis <= n.ply)) {
    const bleiben = [];
    for (const x of n.zr) {
      if (x.bis > n.ply) { bleiben.push(x); continue; }
      const kandidaten = [x.s, ...schNachbarn(x.s), ...Array.from({length: SN2}, (_, i) => i).filter(i => schAbstand(i, x.s) === 2)];
      let ziel = -1, opfer = null;
      const q0 = b[x.s];
      if (b.feld[x.s] === 1 && q0 && q0.c !== x.p.c && q0.t !== "K" && schBauerDarfHin(x.p, x.s)) { ziel = x.s; opfer = q0; }
      else ziel = kandidaten.find(t => schFrei(b, t) && schBauerDarfHin(x.p, t)) ?? -1;
      if (ziel < 0) { ev?.push({a: "zrweg", k: x.p.k}); continue; }
      b[ziel] = {...x.p, mv: true};
      if (opfer) { schZurueck(b, opfer, ev); n.halb = 0; }
      ev?.push({a: "zrda", k: x.p.k, t: ziel, opfer: opfer?.k || (opfer ? opfer.t : "")});
    }
    n.zr = bleiben;
  }
  // Wildcards verwandeln sich nach jedem Zug ihrer Farbe (2 % Dame, sonst Bauer/Springer/Läufer/Turm)
  if (n.wild && m.k !== "zp") for (let s = 0; s < SN2; s++) {
    const q = b[s]; if (!q || q.c !== am || !q.fl.wildcard || q.t === "K") continue;
    const z = schZufall(n.ply * 7 + s, (q.k ? q.k.length : 0) + s * 31);
    let t = z < 20 ? "Q" : "PNBR"[z % 4];
    if (t === "P" && !(schRel(q.c, s) >= 1 && schRel(q.c, s) < schUmwRang(q))) t = "N";
    if (t !== q.t) { b[s] = schAbleiten({...q, t, mv: true}); ev?.push({a: "wild", k: q.k, t}); }
  }
  return n;
}

// Spielende? (Matt, Patt, 50 Züge, nur Könige) – Stellungswiederholung zählt das Spiel selbst
function schStatus(st, zuege = schZuege(st)) {
  if (!zuege.length) return schImSchach(st) ? {sieger: 1 - st.am, grund: "matt"} : {sieger: -1, grund: "patt"};
  if (st.halb >= 100) return {sieger: -1, grund: "50"};
  if (st.b.every(p => !p || p.t === "K") && !st.zr.length) return {sieger: -1, grund: "material"};
  return null;
}
const schFigSchluessel = p => "" + p.c + p.t + (p.k || "") + p.sch + p.eu + (p.ra ? "r" : "") + (p.rk ? "w" : "") + (p.mv && (p.t === "K" || p.t === "R") ? "m" : "") + (p.unter ? "^" + schFigSchluessel(p.unter) : "");
const schSchluessel = st => st.b.map(p => p ? schFigSchluessel(p) + (p.fr > st.ply ? "f" + (p.fr - st.ply) : "") + (p.stein > st.ply ? "s" + (p.stein - st.ply) : "") : ".").join("|")
  + st.am + "," + st.ep + "," + st.zug2 + "," + st.b.feld.join("") + st.mauern.map(w => (w.s ?? w.kanten.join("/")) + ":" + (w.bis - st.ply)).join(";") + st.zr.map(x => x.s + ":" + (x.bis - st.ply)).join(";");

// ===== Computergegner =====
function schBewerten(st) {
  const b = st.b; let w = 0, mat = 0;
  for (let s = 0; s < SN2; s++) { const p = b[s]; if (p && p.t !== "K" && p.t !== "P") mat += SCH_W[p.t]; }
  const endspiel = mat < 2600;
  for (let s = 0; s < SN2; s++) {
    const p = b[s]; if (!p) continue;
    const f = sF(s) - SO, rel = schRel(p.c, s), mitte = 3.5 - Math.max(Math.abs(f - 3.5), Math.abs(sR(s) - SO - 3.5));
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
    if (p.unter) v += p.unter.c === p.c ? 0 : p.unter.w * .6;   // schwebt über einer gegnerischen Figur: legt sie lahm
    w += p.c === st.am ? v : -v;
  }
  for (const x of st.zr) w += (x.p.c === st.am ? 1 : -1) * x.p.w * .9;
  if (st.zug2 === st.am) w += 150;
  return w;
}
function schOrdnen(st, zuege) {
  const b = st.b;
  for (const m of zuege) {
    let o = 0;
    if (m.x) o += 10 * (m.k === "ep" ? 100 : m.k === "bo" ? 400 : (b[m.t]?.w || 100)) - (b[m.f]?.w || 0) / 10 + 1000;
    if (m.k === "fs") o += 300;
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
    const n = schAusfuehren(st, m, true);
    const v = n.am === st.am ? schRuhe(n, alpha, beta, ctx, tiefe + 1) : -schRuhe(n, -beta, -alpha, ctx, tiefe + 1);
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
    const n = schAusfuehren(st, m, true);
    // Doppelzug: dieselbe Seite ist nochmal dran -> Wert nicht umdrehen
    const v = n.am === st.am ? schSuche(n, tiefe - 1, alpha, beta, ply + 1, ctx) : -schSuche(n, tiefe - 1, -beta, -alpha, ply + 1, ctx);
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
  let bester = zuege[0];
  for (let t = 1; t <= cfg.tiefe; t++) {
    try {
      const w = new Map(); let alpha = -Infinity;
      for (const m of zuege) {
        const n = schAusfuehren(st, m, true);
        const roh = n.am === st.am ? schSuche(n, t - 1, alpha - cfg.rausch * 2 - 1, Infinity, 1, ctx) : -schSuche(n, t - 1, -Infinity, -alpha + cfg.rausch * 2 + 1, 1, ctx);
        const v = roh + (Math.random() - .5) * 2 * cfg.rausch;
        w.set(m, v); if (v > alpha) alpha = v;
      }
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
  // Mythisch (3 Punkte) – eine starke eigene Fähigkeit, manchmal mit einem passenden zweiten Teil
  "ORIG:ableton": ["Gestaltwandel", "B", ["wildcard"], ["schild", 1]],
  "ORIG:matpistole": ["Honigjagd", "N", ["schuss", "R2"]],
  "ORIG:derdoktor": ["Doktor El Perro", "B", ["notop"], ["z", "W", "z"]],
  "ORIG:nickel": ["Große Enthüllung", "R", ["medusa"], ["schild", 1]],
  "ORIG:happy": ["Haken des Killers", "N", ["z", "NN", "s"], ["rache"]],
  "ORIG:robin": ["Stärkste Form", "Q", ["schild", 1]],
  "ORIG:gooner": ["Unendliche Ausdauer", "P", ["z", "K"], ["rk"]],
  "ORIG:siemens": ["Bester Jacuzzi Deutschlands", "K", ["z", "D", "z"], ["frieden"], ["rufen", "B"]],
  "ORIG:klebebär": ["Internationaler Klammergriff", "B", ["kleben"], ["z", "W", "z"]],
  "ORIG:matt": ["Grenzenlose Obsession", "B", ["rausch", "Q"], ["anfang", 12]],
  "ORIG:memetcomic": ["Die erste Schöpfung", "P", ["rufen", "N"], ["frueh"]],
  "ORIG:derpirat": ["Entern!", "R", ["entern"], ["z", "K"]],
  "ORIG:katze kanacke": ["Revier markieren", "R", ["spur"], ["z", "F"], ["schutz"]],
  "ORIG:simba": ["König des Hauses", "K", ["rufen", "N"], ["schutz"]],
  "ORIG:tzaziki": ["Knoblauchwolke", "B", ["bombe"], ["z", "W", "z"], ["frost"]],
  "ORIG:diedurchloechertengeschwindigkeit": ["Speedy Kirk", "N", ["z", "RJ", "z"], ["schild", 1]],
  "ORIG:hellcat": ["Höllenschlund", "Q", ["loch"], ["fest"]],
  "ORIG:katze": ["Neun Leben", "N", ["rk"], ["schild", 1]],
  "ORIG:maid": ["Frühjahrsputz", "P", ["z", "seit", "z"], ["z", "rueck", "z"], ["schutz"], ["schild", 1]],
  "ORIG:diemia": ["Bauchklatscher", "Q", ["walze"], ["schild", 1]],
  "ORIG:salamburger": ["Völlerei", "R", ["satt"], ["z", "W", "z"]],
  "ORIG:katzesehrgenervt": ["Wutanfall", "P", ["rausch", "Q"], ["z", "K"]],
  "ORIG:dievocaloid": ["World is Mine", "B", ["lied"], ["schild", 1]],
  "ORIG:diewendeltreppe": ["Endlose Spirale", "R", ["z", "WT", "z"], ["rk"]],
  // Legendär (2 Punkte) – jede Karte eine eigene Fähigkeit
  "ORIG:wetterapp": ["Unaufhaltsam", "P", ["anfang", 16]],
  "ORIG:daslaufverhalten": ["Seltsamer Gang", "N", ["z", "N2", "z"]],
  "ORIG:dereunuch": ["Unberührbar", "P", ["anfang", 20]],
  "ORIG:dergoat": ["Greatest of All Time", "P", ["kroenung"]],
  "ORIG:kahraman": ["Wüstenritt", "N", ["z", "C"]],
  "ORIG:bienetouhou": ["Dimensionsriss", "B", ["teleport"], ["rk"]],
  "ORIG:memcloud": ["Festgeklebt", "R", ["kleben"], ["fest"]],
  "ORIG:simba2": ["Spiegelglatt", "P", ["z", "K"]],
  "ORIG:dieblutigetat": ["Blutfluch", "B", ["fluch"], ["z", "D"]],
  "ORIG:katzemundauf": ["Ansteckendes Gähnen", "N", ["frost"]],
  "ORIG:katze gezeichnet": ["Neu gezeichnet", "R", ["rufen", "B"]],
  "ORIG:katzeklein": ["Wie schnell die Zeit vergeht", "P", ["aufstieg"]],
  "ORIG:katzeboden": ["Bleischwer", "R", ["fest"]],
  "ORIG:dielissy": ["Friedensstifterin", "P", ["frieden"]],
  "ORIG:panne": ["Abschleppdienst", "N", ["heim"], ["schild", 1]],
  "ORIG:bonnie": ["Engelsgnade", "B", ["bekehren"]],
  "GG:https://ggapp.io/games/GNUEKO/bayonetta": ["Hexenzeit", "Q", ["zeitstopp"]],
  "MAL:https://myanimelist.net/anime/31964/Boku_no_Hero_Academia": ["Plus Ultra", "P", ["z", "N"], ["frueh"]],
  "GG:https://ggapp.io/games/VusVfv/clair-obscur-expedition-33": ["Für die, die nach uns kommen", "B", ["erbe"], ["frost"]],
  "GG:https://ggapp.io/games/CDm8rN/dragon-quest-r-xi-s-echoes-of-an-elusive-age-tm-definitive-edition": ["Held des Lichts", "K", ["rufen", "N"]],
  "GG:https://ggapp.io/games/RNCt8J/final-fantasy-vii": ["Limit Break", "R", ["e", "Q"]],
  "MAL:https://myanimelist.net/anime/666/JoJo_no_Kimyou_na_Bouken": ["Stand-Rush", "B", ["schuss", "B2"]],
  "GG:https://ggapp.io/games/lWhRWs/metal-gear-rising-revengeance": ["Zandatsu", "N", ["rausch", "B"]],
  "GG:https://ggapp.io/games/X9HrTD/minecraft-java-edition": ["Blockbauer", "P", ["anbau", "3"], ["schild", 1]],
  "GG:https://ggapp.io/games/hsl8h7/minecraft-playstation-3-edition": ["Creeper", "P", ["bombe"]],
  "GG:https://ggapp.io/games/KcaXnU/neo-the-world-ends-with-you": ["Reaper's Game", "B", ["tausch"], ["schild", 1]],
  "MAL:https://myanimelist.net/anime/21/One_Piece": ["Gum-Gum", "R", ["durch"], ["z", "F"]],
  "GG:https://ggapp.io/games/g0x6ZG/persona-4-golden": ["Persona!", "Q", ["rufen", "R"]],
  "GG:https://ggapp.io/games/lcyNyC/persona-5": ["Phantomdieb", "N", ["z", "Z", "s"]],
  "GG:https://ggapp.io/games/n99vSn/persona-5-royal": ["Herz gestohlen", "B", ["seelentausch"]],
  "GG:https://ggapp.io/games/SWHqUT/ratchet-clank-future-a-crack-in-time": ["Zeitkapsel", "B", ["schild", 2]],
  "GG:https://ggapp.io/games/rzB1fP/ratchet-clank-going-commando": ["Waffenarsenal", "R", ["schuss", "R3"]],
  "GG:https://ggapp.io/games/L7zXWO/ratchet-clank-up-your-arsenal": ["Q-Force", "P", ["schuss", "F"]],
  "GG:https://ggapp.io/games/vaowVF/shin-megami-tensei-iii-nocturne": ["Press Turn", "B", ["z", "G"]],
  "MAL:https://myanimelist.net/anime/16498/Shingeki_no_Kyojin": ["Mauer Maria", "R", ["mauer"], ["schild", 1]],
  "GG:https://ggapp.io/games/1hqRaK/spongebob-squarepants-battle-for-bikini-bottom": ["Blasenschweben", "P", ["hover"]],
  "GG:https://ggapp.io/games/Yjl0wb/stardew-valley": ["Aussaat", "P", ["rufen", "P"]],
  "MAL:https://myanimelist.net/anime/9253/Steins_Gate": ["Reading Steiner", "B", ["rueckspul"], ["rk"]],
  "MAL:https://myanimelist.net/anime/30484/Steins_Gate_0": ["Zeitsprung", "N", ["zeitreise"]],
  "GG:https://ggapp.io/games/VW4Gbk/super-smash-bros-ultimate": ["Smash-Angriff", "N", ["druck"]],
  "MAL:https://myanimelist.net/anime/7311/Suzumiya_Haruhi_no_Shoushitsu": ["Neue Welt", "K", ["rufen", "B"]],
  "GG:https://ggapp.io/games/LqZ4xo/yakuza-0": ["Heat-Aktion", "R", ["z", "F"]],
  "GG:https://ggapp.io/games/2SO5Rs/yakuza-kiwami-2": ["Drache von Dojima", "Q", ["fest"]],
  "LB:https://letterboxd.com/film/parasite-2019/": ["Im Keller versteckt", "P", ["kleben"], ["z", "dr", "s"]],
  "LB:https://letterboxd.com/film/a-silent-voice-the-movie/": ["Endlich zuhören", "B", ["frieden"]],
  "LB:https://letterboxd.com/film/scott-pilgrim-vs-the-world/": ["Extra-Leben", "N", ["rk"], ["z", "W", "z"]],
  "LB:https://letterboxd.com/film/the-disappearance-of-haruhi-suzumiya/": ["18. Dezember", "K", ["tausch"], ["schutz"]],
  "LB:https://letterboxd.com/film/fight-club/": ["Die erste Regel", "R", ["rache"], ["z", "F"]],
  "LB:https://letterboxd.com/film/perfect-blue/": ["Doppelgängerin", "Q", ["erbe"]],
  "LB:https://letterboxd.com/film/neon-genesis-evangelion-the-end-of-evangelion/": ["AT-Feld", "R", ["mauer"], ["bfest", 2]]
};
// Epische Karten: eine Fähigkeit passend zur Figur (fest pro Karte)
const SCH_POOL = {
  P: [["Seitenschritt", ["z", "seit", "z"]], ["Rückzieher", ["z", "rueck", "z"]], ["Sprinter", ["z", "vor2", "z"]], ["Frühreif", ["frueh"]], ["Helm", ["schild", 1]],
    ["Unantastbar", ["bfest", 2]], ["Rückendeckung", ["z", "dr", "s"]], ["Schleichweg", ["z", "dv", "z"]], ["Schonfrist", ["anfang", 8]], ["Schweben", ["hover"]], ["Ehrgeiz", ["aufstieg"]], ["Nachfolger", ["erbe"]]],
  N: [["Kleiner Schritt", ["z", "W", "z"]], ["Schrägschritt", ["z", "F"]], ["Helm", ["schild", 1]], ["Zweites Leben", ["rk"]], ["Heimweh", ["heim"]], ["Weitsprung", ["z", "D"]], ["Hüpfer", ["z", "A"]],
    ["Feuerspur", ["spur"]], ["Zurückspulen", ["rueckspul"]], ["Lanzenstich", ["schuss", "W"]]],
  // Läufer: Wiederkehr gewann 66 % → für episch zu stark, entfernt
  B: [["Seitenschritt", ["z", "W", "z"]], ["Rüstung", ["schild", 1]], ["Doppelsprung", ["z", "D"]], ["Geisterhaft", ["durch"]], ["Springerschritt", ["e", "N"]], ["Eiseskälte", ["frost"]],
    ["Druckwelle", ["druck"]], ["Mauerbau", ["mauer"]], ["Vermächtnis", ["erbe"]]],
  // Turm: Schild (67 %) und Wiederkehr (64 %) waren für eine epische Karte zu stark
  R: [["Schrägschritt", ["z", "F"]], ["Bollwerk", ["fest"]], ["Springerschritt", ["e", "N"]], ["Geisterhaft", ["durch"]], ["Vergeltung", ["rache"]],
    ["Feuerspur", ["spur"]], ["Abriss", ["loch"]], ["Kanone", ["schuss", "D"]], ["Anbau", ["anbau", "3"]]],
  // Dame: Schutz-Fähigkeiten sind auf ihr zu stark (Test: Schild 71 %, Wiederkehr 70 %), darum nur diese
  // Dame: Feuerspur gewann nur 46 % (50.000-Partien-Test) → Eiseskälte
  Q: [["Springerschritt", ["e", "N"]], ["Vermächtnis", ["erbe"]], ["Eiseskälte", ["frost"]]],
  K: [["Springerflucht", ["e", "N"]], ["Weiter Schritt", ["z", "D", "z"]], ["Beschützer", ["schutz"]], ["Platztausch", ["tausch"]], ["Rückzug", ["heim"]], ["Mauerbau", ["mauer"]], ["Bauern rufen", ["rufen", "P"]]]
};
const SCH_FIG_GEWICHT = "PPPPPPPNNNBBBRRRQQKK";
// Fähigkeiten einer Karte: {name, fig, fx}; h = fester Hash der Karte
function schFxFuer(id, r, h) {
  const ang = typeof g !== "undefined" ? g.anpassung?.[id]?.schach : null;   // aus dem Karten-Builder
  if (Array.isArray(ang) && "PNBRQK".includes(ang[1]) && ang[1].length === 1) {
    const fx = ang.slice(2).filter(f => Array.isArray(f) && typeof f[0] === "string" && schFxText(f)).slice(0, 5);
    if (fx.length) return {name: String(ang[0] || "Fähigkeit").slice(0, 40), fig: ang[1], fx};
  }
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
    case "bfest": return f[1] >= 2 ? "Kann nicht von Bauern und Springern geschlagen werden." : "Kann nicht von Bauern geschlagen werden.";
    case "fest": return "Kann nur von gleich starken oder stärkeren Figuren geschlagen werden.";
    case "rk": return "Wiederkehr: Wird sie das erste Mal geschlagen, kehrt sie auf ihr Startfeld zurück (wenn es frei ist).";
    case "rache": return "Rache: Wer sie schlägt, fliegt mit vom Brett (außer dem König).";
    case "frost": return "Schockstarre: Wer sie schlägt, kann 2 Züge lang nicht ziehen (außer dem König).";
    case "satt": return "Nimmersatt: Jedes Schlagen gibt ihr einen Schild (höchstens 3).";
    case "frueh": return f[1] >= 2 ? "Wandelt sich schon zwei Reihen früher um." : "Wandelt sich schon eine Reihe früher um.";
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
    case "rufen": return `Einmal pro Partie: beschwört ${f[1] === "=" ? "eine Kopie ihrer eigenen Figur (ohne Fähigkeiten)" : {P: "einen eigenen Bauern", N: "einen eigenen Springer", B: "einen eigenen Läufer", R: "einen eigenen Turm", Q: "eine eigene Dame"}[f[1] || "P"]} auf ein freies Nachbarfeld.`;
    case "zeitstopp": return "Einmal pro Partie: hält die Zeit an – danach ziehst du zweimal hintereinander.";
    case "zeitreise": return "Einmal pro Partie: reist in die Zukunft – verschwindet und taucht nach 2 Runden auf ihrem Feld wieder auf. Steht dort ein Gegner, wird er geschlagen; sonst landet sie daneben.";
    case "rueckspul": return "Einmal pro Partie: spult zurück – springt auf das Feld, auf dem sie vor ihrem letzten Zug stand.";
    case "mauer": return "Einmal pro Partie: baut eine Mauer zwischen den Feldern – 3 Felder lang, hinter einem Feld im Umkreis von 2. Sie steht 3 Runden: Niemand zieht oder schlägt hindurch, nur springende Figuren (wie der Springer) hüpfen drüber.";
    case "loch": return "Einmal pro Partie: löscht ein freies Feld im Umkreis von 2 Feldern für immer vom Brett – dort kann nie wieder jemand hin.";
    case "anbau": return f[1] === "3" ? "Einmal pro Partie: baut an der Seite, die ihr am nächsten ist, ein 3 × 3 Felder großes Stück an das Brett an." : "Einmal pro Partie: baut an ihrer Seite eine neue Spalte an das Brett an.";
    case "wildcard": return "Wildcard: Nach jedem deiner Züge verwandelt sie sich zufällig in Bauer, Springer, Läufer oder Turm – mit 2 % Glück in eine Dame.";
    case "hover": return "Schweben: Darf ein Feld vor auf eine Figur ziehen (eigene oder gegnerische, kein König) und darüber schweben. Die Figur darunter ist blockiert – wer die Schwebende schlägt, schlägt beide.";
    case "druck": return "Einmal pro Partie: Druckwelle – schiebt alle gegnerischen Figuren direkt neben ihr ein Feld weg. Wer nicht weggeschoben werden kann, ist eine Runde benommen.";
    case "seelentausch": return "Einmal pro Partie: tauscht den Platz mit einer gegnerischen Figur im Umkreis von 3 Feldern (außer dem König).";
    case "medusa": return "Einmal pro Partie: versteinert eine gegnerische Figur im Umkreis von 2 Feldern für 3 Runden – sie kann nicht ziehen, bedroht niemanden und kann nicht geschlagen werden.";
    case "schuss": return `Schütze: schlägt ${m} – ohne sich dabei zu bewegen.`;
    case "erbe": return "Erbe: Wird sie geschlagen, übernimmt ein eigener Bauer direkt daneben ihre Fähigkeiten und ihre Figur.";
    case "aufstieg": return "Karriere: Jedes Mal, wenn sie schlägt, steigt sie auf (Bauer → Springer → Läufer → Turm → Dame).";
    case "spur": return "Feuerspur: Das Feld, das sie verlässt, brennt bis zum nächsten Zug – niemand kann dorthin.";
  }
  return "";
}
const SCH_SONDER = {tausch: "Platztausch", heim: "Heimsprung", teleport: "Teleport", bekehren: "Bekehren", bombe: "Explodieren", notop: "Notoperation", lied: "Singen", kroenung: "Krönung",
  rufen: "Beschwören", zeitstopp: "Zeit anhalten", zeitreise: "Zeitreise", rueckspul: "Zurückspulen", mauer: "Mauer bauen", loch: "Feld löschen", anbau: "Brett erweitern",
  druck: "Druckwelle", seelentausch: "Seelentausch", medusa: "Versteinern", schuss: "Schießen"};
const SCH_SONDER_ART = {tausch: "ta", heim: "te", teleport: "te", bekehren: "be", bombe: "bo", notop: "op", lied: "li", kroenung: "kr",
  rufen: "ru", zeitstopp: "zp", zeitreise: "zr", rueckspul: "rs", mauer: "ma", loch: "lo", anbau: "an", druck: "dw", seelentausch: "sw", medusa: "ve", schuss: "fs"};

// Für Tests (Node)
if (typeof module !== "undefined") module.exports = {SCH_EIGEN, SCH_POOL, schFxFuer, schFxText, schNeu, schAusFen, schZuege, schAusfuehren, schStatus, schKiZug, schImSchach, schBedroht, schSchluessel, schFigur, schAbleiten, sQ, sF, sR, SN, SN2, SO, SE, SCH_AKTIV, SCH_SONDER, schMauerKanten, schAnbauFelder, schBewerten, SCH_PUNKTE, SCH_FW, SCH_MW};
