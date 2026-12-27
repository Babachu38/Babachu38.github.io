// ===== Emulator-Kern: lädt nes.wasm oder snes.wasm und macht daraus ein einfaches Objekt =====
(() => {
"use strict";
const geladen = {};
async function modul(art, v) {
  return geladen[art] ??= (async () => {
    const url = `konsole/${art}.wasm${v}`;
    try { return await WebAssembly.compileStreaming(fetch(url)); }
    catch { const r = await fetch(url); if (!r.ok) throw Error("Netz"); return WebAssembly.compile(await r.arrayBuffer()); }
  })().catch(e => { delete geladen[art]; throw e; });
}
class Kern {
  static async starten(art, rom, {batterie = null, puffer = 64, version = ""} = {}) {
    const m = await modul(art, version), k = new Kern(); let x = null;
    // Die Kerne erwarten ein paar Systemaufrufe. Dateien gibt es hier keine, also sagen alle „geht nicht“.
    const wort = (p, w) => new DataView(x.memory.buffer).setUint32(p, w, true);
    const system = {fd_prestat_get: () => 8, environ_sizes_get: (a, b) => (wort(a, 0), wort(b, 0), 0), environ_get: () => 0, args_sizes_get: (a, b) => (wort(a, 0), wort(b, 0), 0), args_get: () => 0,
      clock_time_get: (_, __, p) => (new DataView(x.memory.buffer).setBigUint64(p, BigInt(Math.floor(performance.now() * 1e6)), true), 0), proc_exit: () => { throw Error("Kern beendet"); }};
    const importe = {}; for (const i of WebAssembly.Module.imports(m)) (importe[i.module] ??= {})[i.name] = system[i.name] || (() => 52);
    x = (await WebAssembly.instantiate(m, importe)).exports; x._initialize?.();
    k.x = x; k.art = art;
    const p = x.speicher_holen(rom.length); new Uint8Array(x.memory.buffer, p, rom.length).set(rom);   // bleibt belegt, der Kern liest teils weiter daraus
    if (!x.kern_laden(p, rom.length, art === "nes" ? 1 : 0)) throw Error("ROM");
    k.takt = x.kern_takt(); k.rate = x.kern_rate(); k.zustandN = x.zustand_groesse(); k.ablage = x.speicher_holen(k.zustandN);
    if (batterie) k.batterieLaden(batterie);
    if (!x.rueck_start(puffer)) throw Error("Speicher");
    return k;
  }
  get seite() { return this.x.kern_seite() || 4 / 3; }
  bild(a, b, still = false) { this.x.kern_bild(a, b, still ? 1 : 0); }
  pixel() { const x = this.x, b = x.bild_breite(), h = x.bild_hoehe(); return {b, h, d: new Uint8ClampedArray(x.memory.buffer, x.bild_ort(), b * h * 4)}; }
  ton() { const x = this.x; return new Int16Array(x.memory.buffer, x.ton_ort(), x.ton_laenge() * 2); }
  sichern() { const x = this.x; return x.zustand_sichern(this.ablage, this.zustandN) ? new Uint8Array(x.memory.buffer, this.ablage, this.zustandN).slice() : null; }
  laden(d) { if (d.length !== this.zustandN) return false; const x = this.x; new Uint8Array(x.memory.buffer, this.ablage, d.length).set(d); return !!x.zustand_laden(this.ablage, d.length); }
  batterie() { const x = this.x, n = x.batterie_groesse(), p = x.batterie_ort(); return n && p ? new Uint8Array(x.memory.buffer, p, n).slice() : null; }
  batterieLaden(d) { const x = this.x, n = x.batterie_groesse(), p = x.batterie_ort(); if (!n || !p) return false; new Uint8Array(x.memory.buffer, p, n).set(d.subarray(0, n)); return true; }
  neustart() { this.x.kern_neustart(); }
  merken() { this.x.rueck_merken(); }
  leeren() { this.x.rueck_leer(); }
  get anzahl() { return this.x.rueck_anzahl(); }
  get ort() { return this.x.rueck_ort(); }
  zu(n, zeigen = true) { return this.x.rueck_zu(Math.max(0, Math.round(n)), zeigen ? 1 : 0); }
  weiter() { return this.x.rueck_weiter(); }
}
window.Kern = Kern;
})();
