// Bad Apple!! als Mosaik aus den eigenen Gacha-Karten
// Daten: musik/badapple.bin (mit badapple-werkzeug.html aus dem eigenen Video erzeugt), Ton: musik/badapple.mp3
// Sparsam: Daten werden erst beim Öffnen geladen, pro Bild werden nur die Kacheln neu gemalt, die sich ändern.
{
  const BA_DATEN = "musik/badapple.bin", BA_TON = "musik/badapple.mp3", BA_MAX_KARTEN = 160;
  const fenster = document.getElementById("baFenster"), buehne = document.getElementById("baBuehne");
  const leinwand = document.getElementById("baLeinwand"), ctx = leinwand.getContext("2d", {alpha: false});
  const info = document.getElementById("baInfo"), knopf = document.getElementById("baPlay"), regler = document.getElementById("baZeit");
  const ton = new Audio(); ton.preload = "none";
  // Schwarze Flächen werden zu großen Karten zusammengefasst: erst 16×16, dann 12×12 … bis 2×2.
  // Jede Größe hat ihr festes Raster, darum bleibt eine große Karte stehen, solange ihre Fläche schwarz ist (kein Flackern).
  const BA_GROESSEN = [16, 12, 8, 6, 4, 3, 2];
  const ba = {daten: null, w: 0, h: 0, fps: 15, bilder: 0, aenderungen: null, zustand: null, aktuell: -1,
    kacheln: [], quellen: [], zuordnung: null, besitzer: null, gross: lsGet("baGross", true) !== false,
    zelle: 8, dpr: 1, laeuft: false, start: 0, versatz: 0, mitTon: false, umkehren: false, raf: 0};

  // ---------- Daten lesen ----------
  // Format (gzip-gepackt): "BAPL", Version, Breite, Höhe, fps, Bildanzahl (u16 LE),
  // dann pro Bild: Anzahl Abschnitte (Varint), je Abschnitt: übersprungene Zellen, geänderte Zellen (Varints)
  async function baLaden() {
    const r = await fetch(BA_DATEN, {cache: "force-cache"});
    if (!r.ok) throw new Error("fehlt");
    const roh = new Uint8Array(await r.arrayBuffer());
    let b = roh;
    if (roh[0] === 0x1f && roh[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([roh]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    if (String.fromCharCode(b[0], b[1], b[2], b[3]) !== "BAPL") throw new Error("kaputt");
    let i = 5;
    const w = b[i++], h = b[i++], fps = b[i++], n = b[i++] | (b[i++] << 8);
    const varint = () => { let x = 0, s = 0, c; do { c = b[i++]; x |= (c & 127) << s; s += 7; } while (c & 128); return x; };
    const aenderungen = new Array(n);
    for (let f = 0; f < n; f++) {
      const k = varint(), liste = [];
      let pos = 0;
      for (let j = 0; j < k; j++) { pos += varint(); const len = varint(); for (let x = 0; x < len; x++) liste.push(pos++); }
      aenderungen[f] = Uint16Array.from(liste);
    }
    Object.assign(ba, {daten: true, w, h, fps, bilder: n, aenderungen, zustand: new Uint8Array(w * h)});
  }

  // ---------- Kacheln aus den eigenen Karten ----------
  function baKartenListe() {
    const s = gStand();
    const eigene = g.karten.filter(k => k.bild && s.karten[k.id] > 0);
    // seltene zuerst, dann gemischt – höchstens BA_MAX_KARTEN verschiedene Bilder
    const rang = {mythisch: 0, legendaer: 1, episch: 2, selten: 3, ungewoehnlich: 4, gewoehnlich: 5, muell: 6};
    return eigene.sort((a, b) => (rang[a.r] ?? 9) - (rang[b.r] ?? 9) || hash(a.id) - hash(b.id)).slice(0, BA_MAX_KARTEN);
  }
  function baKachelnBauen() {
    const karten = baKartenListe(), z = Math.max(4, Math.round(ba.zelle * ba.dpr));
    ba.quellen = [];
    ba.kacheln = karten.map(k => {
      const c = document.createElement("canvas"); c.width = c.height = z;
      const x = c.getContext("2d"); x.fillStyle = "#151726"; x.fillRect(0, 0, z, z);
      const img = new Image(), q = {img, fertig: false}; img.decoding = "async"; ba.quellen.push(q);
      img.onload = () => {   // quadratischer Ausschnitt aus der Mitte (Cover)
        const s = Math.min(img.naturalWidth, img.naturalHeight), sx = (img.naturalWidth - s) / 2, sy = (img.naturalHeight - s) * .35;
        Object.assign(q, {s, sx, sy, fertig: true});
        x.imageSmoothingQuality = "medium"; x.drawImage(img, sx, sy, s, s, 0, 0, z, z);
        if (z >= 10) { x.strokeStyle = "rgba(0,0,0,.55)"; x.lineWidth = Math.max(1, z / 14); x.strokeRect(0, 0, z, z); }
        if (!ba.laeuft && ba.aktuell >= 0) baAllesMalen();
        else if (ba.laeuft) ba.besitzer = null;   // beim nächsten Bild alles mit dem geladenen Bild neu malen
      };
      img.src = k.bild;
      return c;
    });
    // jede Zelle bekommt fest eine Karte (verstreut, damit es bunt aussieht)
    const n = ba.w * ba.h; ba.zuordnung = new Uint16Array(n);
    const mix = i => { let x = Math.imul(i + 1, 0x9E3779B1); x ^= x >>> 15; x = Math.imul(x, 0x85EBCA77); x ^= x >>> 13; return x >>> 0; };
    for (let i = 0; i < n; i++) ba.zuordnung[i] = ba.kacheln.length ? mix(i) % ba.kacheln.length : 0;
    return karten.length;
  }

  // ---------- Zeichnen ----------
  function baGroesse() {
    if (!ba.w) return;
    const platz = buehne.getBoundingClientRect();
    ba.zelle = Math.max(3, Math.floor(Math.min(platz.width / ba.w, (innerHeight - 190) / ba.h)));
    ba.dpr = Math.min(2, devicePixelRatio || 1);
    const z = Math.round(ba.zelle * ba.dpr);
    leinwand.width = ba.w * z; leinwand.height = ba.h * z;
    leinwand.style.width = ba.w * ba.zelle + "px"; leinwand.style.height = ba.h * ba.zelle + "px";
  }
  const WEISS = "#f3f1ec";
  const baMix = i => { let x = Math.imul(i + 1, 0x9E3779B1); x ^= x >>> 15; x = Math.imul(x, 0x85EBCA77); x ^= x >>> 13; return x >>> 0; };
  // Für jede Zelle: -1 = weiß, sonst Größe << 20 | erste Zelle des Blocks
  function baAufteilen() {
    const w = ba.w, h = ba.h, n = w * h, u = ba.umkehren ? 1 : 0, voll = new Uint8Array(n), b = new Int32Array(n);
    for (let i = 0; i < n; i++) { voll[i] = ba.zustand[i] ^ u; b[i] = voll[i] ? (1 << 20) | i : -1; }
    if (!ba.gross || !ba.kacheln.length) return b;
    const W = w + 1, P = new Uint32Array(W * (h + 1));   // Summen für schnelle Rechteck-Prüfung
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) P[(y + 1) * W + x + 1] = voll[y * w + x] + P[y * W + x + 1] + P[(y + 1) * W + x] - P[y * W + x];
    const belegt = new Uint8Array(n);
    for (const s of BA_GROESSEN) {
      if (s > w || s > h) continue;
      for (let by = 0; by + s <= h; by += s) for (let bx = 0; bx + s <= w; bx += s) {
        if (P[(by + s) * W + bx + s] - P[by * W + bx + s] - P[(by + s) * W + bx] + P[by * W + bx] !== s * s) continue;
        let frei = true;
        for (let y = by; y < by + s && frei; y++) for (let x = bx; x < bx + s; x++) if (belegt[y * w + x]) { frei = false; break; }
        if (!frei) continue;
        const code = (s << 20) | (by * w + bx);
        for (let y = by; y < by + s; y++) for (let x = bx; x < bx + s; x++) { belegt[y * w + x] = 1; b[y * w + x] = code; }
      }
    }
    return b;
  }
  function baBlockMalen(code) {
    const z = leinwand.width / ba.w, s = code >>> 20, o = code & 0xFFFFF, x = (o % ba.w) * z, y = Math.floor(o / ba.w) * z;
    if (!ba.kacheln.length) { ctx.fillStyle = "#111"; ctx.fillRect(x, y, s * z, s * z); return; }
    if (s === 1) { ctx.drawImage(ba.kacheln[ba.zuordnung[o]], x, y); return; }
    const S = s * z, q = ba.quellen[baMix(code) % ba.quellen.length];
    if (q?.fertig) { ctx.imageSmoothingQuality = "medium"; ctx.drawImage(q.img, q.sx, q.sy, q.s, q.s, x, y, S, S); }
    else { ctx.fillStyle = "#151726"; ctx.fillRect(x, y, S, S); }
    const lw = Math.max(1, z / 9); ctx.strokeStyle = "rgba(0,0,0,.6)"; ctx.lineWidth = lw; ctx.strokeRect(x + lw / 2, y + lw / 2, S - lw, S - lw);
  }
  // malt nur, was sich seit dem letzten Bild geändert hat
  function baMalen() {
    const neu = baAufteilen(), alt = ba.besitzer, z = leinwand.width / ba.w, gemalt = new Set();
    for (let i = 0; i < neu.length; i++) {
      if (alt && alt[i] === neu[i]) continue;
      if (neu[i] < 0) { ctx.fillStyle = WEISS; ctx.fillRect((i % ba.w) * z, Math.floor(i / ba.w) * z, z, z); }
      else if (!gemalt.has(neu[i])) { gemalt.add(neu[i]); baBlockMalen(neu[i]); }
    }
    ba.besitzer = neu;
  }
  function baAllesMalen() { ba.besitzer = null; baMalen(); }
  // springt zu Bild f – vorwärts nur die Änderungen, rückwärts von vorn
  function baGeheZu(f) {
    f = Math.max(0, Math.min(ba.bilder - 1, f));
    if (f === ba.aktuell) return;
    if (f < ba.aktuell) { ba.zustand.fill(0); ba.aktuell = -1; }
    for (let j = ba.aktuell + 1; j <= f; j++) for (const i of ba.aenderungen[j]) ba.zustand[i] ^= 1;
    ba.aktuell = f; baMalen();
  }

  // ---------- Abspielen ----------
  const baZeit = () => ba.mitTon ? ton.currentTime : (performance.now() - ba.start) / 1000;
  function baSchleife() {
    if (!ba.laeuft) return;
    const f = Math.floor(baZeit() * ba.fps);
    if (f >= ba.bilder) { baStopp(true); return; }
    baGeheZu(f);
    regler.value = f;
    ba.raf = requestAnimationFrame(baSchleife);
  }
  async function baPlay() {
    if (!ba.daten || ba.laeuft) return;
    if (ba.aktuell >= ba.bilder - 1) baGeheZu(0);
    try { pl.audio.pause(); } catch {}
    ton.volume = Math.min(1, Math.max(.05, +lsGet("lautstaerke", .5) || .5));
    ton.currentTime = Math.max(0, ba.aktuell) / ba.fps;
    ba.mitTon = false;
    if (ton.src) { try { await ton.play(); ba.mitTon = true; } catch {} }
    if (!ba.mitTon) ba.start = performance.now() - Math.max(0, ba.aktuell) / ba.fps * 1000;
    ba.laeuft = true; knopf.textContent = "❚❚"; knopf.setAttribute("aria-label", "Pause");
    ba.raf = requestAnimationFrame(baSchleife);
  }
  function baStopp(ende) {
    ba.laeuft = false; cancelAnimationFrame(ba.raf); ton.pause();
    knopf.textContent = ende ? "↺" : "▶"; knopf.setAttribute("aria-label", ende ? "Nochmal" : "Abspielen");
  }

  // ---------- Fenster ----------
  async function baOeffnen() {
    menuZu(); fenster.classList.add("offen"); document.body.style.overflow = "hidden";
    if (!ba.daten) {
      info.textContent = "Lädt …";
      try { await Promise.all([baLaden(), gLaden()]); }
      catch (e) {
        info.innerHTML = e.message === "fehlt"
          ? "Die Bilddaten fehlen noch: <code>musik/badapple.bin</code> mit <code>badapple-werkzeug.html</code> erzeugen und hochladen."
          : "Die Bilddaten konnten nicht gelesen werden."; return;
      }
      fetch(BA_TON, {method: "HEAD"}).then(r => { if (r.ok) ton.src = BA_TON; else info.textContent += " · ohne Ton (musik/badapple.mp3 fehlt)"; }).catch(() => {});
      regler.max = ba.bilder - 1;
    }
    baGroesse();
    const n = baKachelnBauen();
    ba.aktuell = -1; ba.zustand.fill(0); baGeheZu(Math.max(0, +regler.value || 0));
    info.textContent = n ? `${n} deiner Karten spielen mit · ${ba.w}×${ba.h} Kacheln` : "Du hast noch keine Karten – öffne Booster, dann wird das Video aus deinen Karten gebaut!";
    knopf.focus();
  }
  function baSchliessen() {
    baStopp(); fenster.classList.remove("offen"); document.body.style.overflow = "";
    ba.kacheln = [];   // Speicher freigeben
  }
  knopf.addEventListener("click", () => ba.laeuft ? baStopp() : baPlay());
  regler.addEventListener("input", () => {
    const lief = ba.laeuft; if (lief) baStopp();
    baGeheZu(+regler.value);
    if (lief) baPlay();
  });
  document.getElementById("baUmkehren").addEventListener("change", e => { ba.umkehren = e.target.checked; baAllesMalen(); e.target.blur(); });
  const grossKnopf = document.getElementById("baGross");
  if (grossKnopf) { grossKnopf.checked = ba.gross; grossKnopf.addEventListener("change", e => { ba.gross = e.target.checked; lsSet("baGross", ba.gross); if (ba.daten) baAllesMalen(); e.target.blur(); }); }
  fenster.querySelector("[data-schliessen]").addEventListener("click", baSchliessen);
  document.addEventListener("keydown", e => {
    if (!fenster.classList.contains("offen")) return;
    if (e.key === "Escape") baSchliessen();
    else if (e.key === " " && !(e.target.tagName === "INPUT" && e.target.type !== "range")) { e.preventDefault(); ba.laeuft ? baStopp() : baPlay(); }
  });
  addEventListener("resize", () => { if (fenster.classList.contains("offen") && ba.daten) { baGroesse(); baKachelnBauen(); baAllesMalen(); } });
  document.addEventListener("visibilitychange", () => { if (document.hidden && ba.laeuft && !ba.mitTon) baStopp(); });
  menu.addEventListener("click", e => { if (e.target.closest("[data-badapple]")) baOeffnen(); });
  window.baOeffnen = baOeffnen;
}
