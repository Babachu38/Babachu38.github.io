// ===== Netz: Verbindung zwischen zwei Browsern =====
// Zuerst direkt (PeerJS/WebRTC). Klappt das nicht, z. B. im Handynetz oder hinter strengen Routern, läuft alles
// über Supabase Realtime (Broadcast). Die Umleitungs-Server, die PeerJS dafür mitbringt, gibt es nicht mehr.
// netzPeer(Peer) liefert eine Klasse, die sich für die Spiele genauso benutzt wie „Peer“ von PeerJS.
(() => {
"use strict";
const ICE = [{urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302", "stun:stun.cloudflare.com:3478"]}];
const RUF = 1500, RUFE = 6, PING = 20000, TOT = 150000, FREUND = /-f-/, FREUND_PAUSE = 300000;   // offline-Freunde höchstens alle 5 Minuten über den Umweg suchen (spart Nachrichten)
const zufall = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, "0")).join("");
class Sender {
  on(n, f) { ((this._h ??= {})[n] ??= []).push(f); return this; }
  off(n, f) { if (this._h?.[n]) this._h[n] = this._h[n].filter(x => x !== f); return this; }
  emit(n, ...a) { for (const f of [...(this._h?.[n] || [])]) try { f(...a); } catch (e) { console.error(e); } }
}

// ---------- Supabase-Kanäle (jeder Name nur einmal offen, mehrere dürfen mithören) ----------
const kanaele = new Map();
function kanal(name, hoert) {
  let k = kanaele.get(name);
  if (!k) {
    k = {hoerer: new Set(), ch: null, zu: false}; kanaele.set(name, k);
    k.bereit = (async () => {
      if (typeof kontoLaden !== "function" || !kontoAktiv()) throw Error("kein Supabase");
      const c = await kontoLaden(); if (k.zu) throw Error("zu");
      const ch = k.ch = c.channel(name, {config: {broadcast: {self: false, ack: false}}});
      ch.on("broadcast", {event: "m"}, m => { for (const h of [...k.hoerer]) h(m.payload); });
      await new Promise((ok, nein) => { const t = setTimeout(() => nein(Error("Zeit")), 12000); ch.subscribe(s => { if (s === "SUBSCRIBED") { clearTimeout(t); ok(); } else if (s === "CLOSED") { clearTimeout(t); nein(Error("zu")); } }); });   // bei CHANNEL_ERROR versucht es die Bibliothek selbst weiter
    })();
    k.bereit.catch(() => {});
  }
  k.hoerer.add(hoert);
  return {bereit: k.bereit, senden: p => { try { k.ch?.send({type: "broadcast", event: "m", payload: p})?.catch?.(() => {}); } catch {} },
    zu: () => { if (!k.hoerer.delete(hoert) || k.hoerer.size) return; k.zu = true; if (kanaele.get(name) === k) kanaele.delete(name); setTimeout(() => { try { if (k.ch) ko.client.removeChannel(k.ch); } catch {} }, 300); }};
}

// ---------- Eine Verbindung: gleiche Schnittstelle, egal welcher Weg ----------
class Verbindung extends Sender {
  constructor(netz, peer, vid, metadata, ruft) { super(); Object.assign(this, {netz, peer, vid, metadata: metadata || {}, ruft, open: false, weg: null, zu: false, raus: 0, rein: 0, gesendet: new Map(), warten: new Map()}); netz.conns.set(vid, this); }
  auf() { if (this.open || this.zu) return; this.open = true; clearTimeout(this.uhr); this.emit("open"); }
  // --- direkt ---
  direkt(dc) {
    if (!dc) return; this.rtc = dc;
    dc.on("open", () => { if (this.zu) { dc.close(); return; } if (this.weg) return; this.weg = "rtc"; Netz.nurFunk = false; this.auf(); });
    dc.on("data", d => { if (!this.zu) this.emit("data", d); });
    const aus = () => { if (this.rtc !== dc) return; this.rtc = null; if (this.weg !== "rtc" || this.zu) return; if (this.funk && !this.ruft) { this.weg = null; setTimeout(() => { if (!this.weg) this.schluss(); }, 2500); } else this.schluss(); };
    dc.on("close", aus); dc.on("error", () => { if (!this.open) aus(); });
  }
  // --- über Supabase ---
  async umweg() {
    if (this.funk || this.open || this.zu) return; const nr = this.ruft ? "a" : "b";
    const f = this.funk = kanal("netz-c-" + this.vid, p => { if (p && p.r !== nr) this.funkNachricht(p); });
    try {
      await f.bereit; if (this.zu || this.funk !== f) return;
      if (!this.ruft) { for (let i = 0; i < 8 && !this.zu && this.weg !== "funk" && this.funk === f; i++) { f.senden({r: "b", t: "da"}); await new Promise(r => setTimeout(r, 1000)); } if (this.weg !== "funk" && this.funk === f) { f.zu(); this.funk = null; if (!this.open) this.schluss(true); } return; }
      const post = kanal("netz-p-" + this.peer, () => {});
      try { await post.bereit; for (let i = 0; i < (this.unbekannt ? 4 : RUFE) && !this.open && !this.zu; i++) { post.senden({t: "ruf", vid: this.vid, von: this.netz.id, meta: this.metadata}); await new Promise(r => setTimeout(r, RUF)); } } finally { post.zu(); }
    } catch {}
    if (this.ruft && !this.open && !this.zu) this.scheitern();
  }
  funkNachricht(p) {
    this.gehoert = Date.now();
    if (p.t === "da") { if (this.weg === "rtc") { this.funk?.senden({r: "a", t: "nein"}); return; } this.funk?.senden({r: "a", t: "ok"}); if (!this.weg) this.funkAuf(); }
    else if (p.t === "ok") { if (this.weg !== "funk") this.funkAuf(); }
    else if (p.t === "nein") { const f = this.funk; this.funk = null; f?.zu(); }
    else if (p.t === "ende") this.schluss();
    else if (p.t === "fehlt") { for (let n = +p.n; n <= this.raus && n < +p.n + 50; n++) if (this.gesendet.has(n)) this.funk?.senden({r: this.ruft ? "a" : "b", n, d: this.gesendet.get(n)}); }
    else if (p.t === "ping") { if (+p.n > this.rein) this.nachfragen(); }
    else if (Number.isInteger(p.n)) {   // Reihenfolge einhalten, Verlorenes nachfordern
      if (this.weg !== "funk") this.funkAuf(); if (p.n <= this.rein) return; this.warten.set(p.n, p.d);
      while (this.warten.has(this.rein + 1)) { const d = this.warten.get(++this.rein); this.warten.delete(this.rein); this.emit("data", d); if (this.zu) return; }
      if (this.warten.size) { clearTimeout(this.lueckeUhr); this.lueckeUhr = setTimeout(() => { if (this.warten.size) this.nachfragen(); }, 500); }
    }
  }
  nachfragen() { this.funk?.senden({r: this.ruft ? "a" : "b", t: "fehlt", n: this.rein + 1}); }
  funkAuf() {
    this.weg = "funk"; this.gehoert = Date.now(); const alt = this.rtc; if (alt) Netz.nurFunk = true;   // direkt ging es nicht: beim nächsten Mal nicht mehr so lange darauf warten
    this.rtc = null; if (alt) setTimeout(() => { try { alt.close(); } catch {} }, 3000);
    this.pingUhr = setInterval(() => { if (Date.now() - this.gehoert > TOT) { this.schluss(); return; } this.funk?.senden({r: this.ruft ? "a" : "b", t: "ping", n: this.raus}); }, PING); this.auf();
  }
  nichtDa() {   // PeerJS kennt die Gegenseite nicht. Vielleicht ist PeerJS bei ihr nur gesperrt
    if (this.open || this.zu) return; this.unbekannt = true; if (this.funk) return; clearTimeout(this.uhr);
    if (FREUND.test(this.peer)) { const m = Netz.gesucht, t = m.get(this.peer) || 0; if (Date.now() - t < FREUND_PAUSE) { this.scheitern(); return; } m.set(this.peer, Date.now()); }
    this.umweg();
  }
  scheitern() { const n = this.netz; this.schluss(true); n.emit("error", this.unbekannt || !n.echt?.open ? Object.assign(Error("Nicht gefunden: " + this.peer), {type: "peer-unavailable"}) : Object.assign(Error("Keine Verbindung"), {type: "Es kam keine Verbindung zustande. Versucht es noch einmal."})); }
  send(d) {
    if (!this.open || this.zu) return; if (this.weg === "rtc") { this.rtc?.send(d); return; }
    const n = ++this.raus, k = JSON.parse(JSON.stringify(d)); this.gesendet.set(n, k); this.gesendet.delete(n - 200); this.funk?.senden({r: this.ruft ? "a" : "b", n, d: k});
  }
  close() { if (this.weg === "funk") this.funk?.senden({r: this.ruft ? "a" : "b", t: "ende"}); this.schluss(); }
  schluss(still) {
    if (this.zu) return; const war = this.open; this.zu = true; this.open = false; clearTimeout(this.uhr); clearTimeout(this.lueckeUhr); clearInterval(this.pingUhr); this.netz.conns.delete(this.vid);
    const r = this.rtc, f = this.funk; this.rtc = this.funk = null; try { r?.close(); } catch {} f?.zu(); if (war && !still) this.emit("close");
  }
}

// ---------- Die Klasse, die die Spiele statt „Peer“ bekommen ----------
class Netz extends Sender {
  static gesucht = new Map(); static nurFunk = false; static netz = true; static Echt = null;
  constructor(id) {
    super(); this.id = id || "babachu38-g-" + zufall(10); this.conns = new Map(); this.open = this.destroyed = this.funkDa = false; this.wartezeit = 1000;
    this.wach = () => { if (this.echt?.disconnected) this.neu(0); }; addEventListener("online", this.wach);
    this.ende = () => { for (const v of this.conns.values()) if (v.weg === "funk") v.funk?.senden({r: v.ruft ? "a" : "b", t: "ende"}); }; addEventListener("pagehide", this.ende);
    this.direktStart(); if (id) this.postfach(); else this.funkPruefen();
    this.notUhr = setTimeout(() => this.notOeffnen(), 6000);
  }
  get disconnected() { return !this.open || !!(this.echt ? this.echt.disconnected : true) && !this.funkDa; }
  auf() { if (this.open || this.destroyed) return; this.open = true; clearTimeout(this.notUhr); this.emit("open", this.id); }
  notOeffnen() { if (this.open || this.destroyed) return; if (this.funkDa) { this.auf(); return; } this.emit("error", this.fehler || Object.assign(Error("Zeit"), {type: "network"})); this.notUhr = setTimeout(() => this.notOeffnen(), 15000); }
  direktStart() {
    if (!Netz.Echt) return; let p; try { p = this.echt = new Netz.Echt(this.id, {config: {iceServers: ICE}}); } catch (e) { this.fehler = e; return; }
    p.on("open", () => { this.wartezeit = 1000; this.auf(); });
    p.on("connection", dc => { const vid = dc.metadata?.__v || "alt-" + zufall(6), da = this.conns.get(vid); if (da) { if (da.open) dc.close(); else da.direkt(dc); return; } const v = new Verbindung(this, dc.peer, vid, dc.metadata, false); v.direkt(dc); this.emit("connection", v); });
    p.on("disconnected", () => { if (!this.destroyed) this.neu(); });
    p.on("error", e => {
      if (this.destroyed) return;
      if (e.type === "peer-unavailable") { const wer = String(e.message).trim().split(/\s+/).pop(); for (const v of [...this.conns.values()]) if (v.ruft && v.peer === wer) v.nichtDa(); return; }
      if (e.type === "unavailable-id") { if (!this.open) this.emit("error", e); return; }
      if (["network", "server-error", "socket-error", "socket-closed", "browser-incompatible", "ssl-unavailable"].includes(e.type)) { this.fehler = e; if (e.type === "browser-incompatible" && this.funkDa) this.auf(); return; }
      if (!this.open) this.emit("error", e); else console.warn("Netz:", e.type, e.message);
    });
  }
  neu(gleich) { clearTimeout(this.neuUhr); this.neuUhr = setTimeout(() => { const p = this.echt; if (this.destroyed || !p) return; if (p.destroyed) { if (this.open || !this.fehler) this.direktStart(); } else if (p.disconnected) try { p.reconnect(); } catch {} }, gleich ?? this.wartezeit); this.wartezeit = Math.min(60000, this.wartezeit * 2); }   // Abstand verdoppelt sich, statt den Dienst mit Versuchen zu überrennen
  async postfach() {   // hier kommen Anrufe über den Umweg an
    for (let i = 0; !this.destroyed && !this.post; i++) {
      const p = kanal("netz-p-" + this.id, m => {
        if (m?.t !== "ruf" || !/^[a-f0-9]{32}$/.test(m.vid || "") || this.destroyed) return; let v = this.conns.get(m.vid);
        if (!v) { v = new Verbindung(this, String(m.von || "").slice(0, 80), m.vid, m.meta && typeof m.meta === "object" ? m.meta : {}, false); this.emit("connection", v); } v.umweg();
      });
      try { await p.bereit; if (this.destroyed) { p.zu(); return; } this.post = p; this.funkDa = true; if (!this.open && (!this.echt || this.echt.destroyed || this.fehler)) this.auf(); }
      catch { p.zu(); await new Promise(r => setTimeout(r, Math.min(60000, 4000 * 2 ** i))); }
    }
  }
  async funkPruefen() { try { if (typeof kontoLaden === "function" && kontoAktiv()) { await kontoLaden(); this.funkDa = true; if (!this.echt || this.fehler) this.auf(); } } catch {} }
  connect(id, {metadata} = {}) {
    const v = new Verbindung(this, id, zufall(16), metadata, true), p = this.echt;
    if (p?.open && !p.disconnected) { v.direkt(p.connect(id, {reliable: true, metadata: {...metadata, __v: v.vid}})); v.uhr = setTimeout(() => v.umweg(), Netz.nurFunk ? 700 : FREUND.test(id) ? 8000 : 4000); }   // PeerJS meldet „nicht da“ erst nach gut 5 Sekunden
    else setTimeout(() => v.umweg(), 0);
    return v;
  }
  reconnect() { if (this.echt?.disconnected) this.neu(); }
  destroy() { if (this.destroyed) return; this.destroyed = true; clearTimeout(this.notUhr); clearTimeout(this.neuUhr); removeEventListener("online", this.wach); removeEventListener("pagehide", this.ende); for (const v of [...this.conns.values()]) v.close(); this.post?.zu(); try { this.echt?.destroy(); } catch {} this.emit("close"); }
}
// Klappt der Umweg? Schickt sich selbst eine Nachricht über Supabase
window.netzTest = async () => {
  let ch; try {
    const c = await kontoLaden(); ch = c.channel("netz-t-" + zufall(8), {config: {broadcast: {self: true, ack: false}}});
    return await new Promise(ok => { const t = setTimeout(() => ok(false), 8000); ch.on("broadcast", {event: "m"}, () => { clearTimeout(t); ok(true); }); ch.subscribe(s => { if (s === "SUBSCRIBED") ch.send({type: "broadcast", event: "m", payload: {t: "test"}}); }); });
  } catch { return false; } finally { try { if (ch) ko.client.removeChannel(ch); } catch {} }
};
window.netzPeer = Echt => { Netz.Echt = Echt || null; return Netz; };
})();
