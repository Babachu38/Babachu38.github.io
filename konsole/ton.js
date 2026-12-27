// Ton-Ausgabe: nimmt die Häppchen des Emulators und gleicht das Tempo unhörbar an, damit nichts knackt.
class KonsolenTon extends AudioWorkletProcessor {
  constructor() {
    super(); this.n = 32768; this.l = new Float32Array(this.n); this.r = new Float32Array(this.n); this.lese = 0; this.schreib = 0; this.rate = 48000; this.leer = true; this.letztL = this.letztR = 0;
    this.port.onmessage = ({data: d}) => {
      if (d.rate) { this.rate = d.rate; this.lese = this.schreib = 0; this.leer = true; return; }
      const m = d.length >> 1; for (let i = 0; i < m; i++) { const p = (this.schreib + i) % this.n; this.l[p] = d[2 * i] / 32768; this.r[p] = d[2 * i + 1] / 32768; }
      this.schreib += m; const ziel = this.rate * .055, da = this.schreib - this.lese; if (da > ziel * 3) this.lese = this.schreib - ziel;   // zu viel gesammelt (z. B. beim Vorspulen): aufholen
    };
  }
  process(_, [aus]) {
    const L = aus[0], R = aus[1] || aus[0], ziel = this.rate * .055, da = this.schreib - this.lese;
    if (this.leer && da > ziel) this.leer = false;
    const schritt = this.rate / sampleRate * (1 + Math.max(-.006, Math.min(.006, (da - ziel) / ziel * .006)));
    for (let i = 0; i < L.length; i++) {
      if (this.leer || this.schreib - this.lese < 4) { this.leer = true; L[i] = this.letztL *= .995; R[i] = this.letztR *= .995; continue; }
      const b = Math.floor(this.lese), t = this.lese - b, n = this.n, q = f => { const a = f[(b + n - 1) % n], c = f[b % n], d = f[(b + 1) % n], e = f[(b + 2) % n]; return c + .5 * t * (d - a + t * (2 * a - 5 * c + 4 * d - e + t * (3 * (c - d) + e - a))); };
      this.letztL = L[i] = q(this.l); this.letztR = R[i] = q(this.r); this.lese += schritt;
    }
    return true;
  }
}
registerProcessor("konsolen-ton", KonsolenTon);
