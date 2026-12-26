// Volvo-Taxi online: alle Spieler in Freier Fahrt und Straßenkampf sehen sich und können miteinander interagieren.
// Wer da ist, regelt Supabase Realtime Presence (Kanal "taxi-welt"). Die Positionen laufen direkt von Browser zu
// Browser über WebRTC (PeerJS, wie die anderen Live-Spiele der Seite) – so zählen sie nicht gegen das Supabase-Kontingent.
// Klappt eine direkte Verbindung nicht (strenge Firewall), springt Supabase Broadcast mit wenigen Nachrichten pro Sekunde ein.
// Namen angemeldeter Spieler kommen aus der Datenbank (profile_zu_ids), nie von den anderen Browsern. Gäste heißen „Gast“.
(() => {
"use strict";
const O = window.ONLINE = {an: false, spieler: new Map(), ich: null};
const SB_LIB = {src: "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js", sri: "sha384-8iyj9fdzaHyaEbnrpV+/XO7DfQDpyCLUCXjvf8ZUSCdo2V6Tl2aFEkgp+PKsaN+p"};
const PEER_LIB = "https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js";
const RATE = 1 / 12, RELAY_RATE = 1 / 4, VERZUG = .11;   // 12 Updates pro Sekunde direkt, 4 über Supabase; gezeichnet wird 110 ms in der Vergangenheit
const EMOTES = [["👋", "Hallo!"], ["😂", "Haha"], ["🔥", "Stark!"], ["❤️", "Liebe"], ["🏁", "Rennen?"]];
O.EMOTES = EMOTES;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function skriptLaden(src, sri) {
  return new Promise((ok, fehler) => { const s = document.createElement("script"); s.src = src; if (sri) { s.integrity = sri; s.crossOrigin = "anonymous"; } s.onload = ok; s.onerror = () => fehler(new Error("laden: " + src)); document.head.appendChild(s); });
}
function zugang() { try { const z = JSON.parse(localStorage.getItem("kontoZugang") || "null"); return z?.url && z?.key ? z : null; } catch { return null; } }
const zufall = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");

// ---------- Transport: Supabase Presence + PeerJS-Mesh (+ Broadcast als Notlösung) ----------
async function echterTransport(cb) {
  const z = zugang(); if (!z) throw new Error("kein_zugang");
  if (!window.supabase?.createClient) await skriptLaden(SB_LIB.src, SB_LIB.sri);
  if (!window.Peer) await skriptLaden(PEER_LIB);
  const sb = window.supabase.createClient(z.url, z.key, {auth: {flowType: "pkce", detectSessionInUrl: false, persistSession: true, autoRefreshToken: true}});
  let uid = null; try { uid = (await sb.auth.getSession()).data.session?.user?.id || null; } catch {}
  const key = uid || "gast-" + zufall(8), pid = "babachu-taxi-" + zufall(12);
  const T = {key, pid, uid, sb, verb: new Map(), relay: new Set(), versuch: new Map(), presence: new Map(), ch: null, peer: null, weg: false};
  // PeerJS
  const peer = T.peer = new window.Peer(pid, {debug: 0});
  const verbinden = c => {
    c.on("open", () => { T.verb.set(c.peer, c); T.relay.delete(c.peer); });
    c.on("data", d => { const k = [...T.presence.values()].find(p => p.pid === c.peer)?.key; if (k) cb.daten(k, d); });
    c.on("close", () => { if (T.verb.get(c.peer) === c) T.verb.delete(c.peer); });
    c.on("error", () => {});
  };
  peer.on("connection", c => verbinden(c));
  peer.on("error", () => {});
  // Supabase Presence und Broadcast
  const ch = T.ch = sb.channel("taxi-welt", {config: {presence: {key}, broadcast: {self: false}}});
  ch.on("presence", {event: "sync"}, () => {
    const st = ch.presenceState(); T.presence.clear();
    for (const [k, l] of Object.entries(st)) { if (k === key) continue; const m = l[l.length - 1]; if (m?.pid) T.presence.set(k, {key: k, pid: m.pid, m: m.m, s: m.s}); }
    for (const p of T.presence.values()) if (!T.verb.has(p.pid) && pid < p.pid && !T.versuch.has(p.pid)) {   // der mit der kleineren ID baut die Verbindung auf
      T.versuch.set(p.pid, performance.now()); try { verbinden(peer.connect(p.pid, {serialization: "json", reliable: true})); } catch {}
    }
    cb.presence([...T.presence.values()]);
  });
  ch.on("broadcast", {event: "r"}, ({payload}) => { if (payload?.k && payload.k !== key && (!payload.an || payload.an === key)) cb.daten(payload.k, payload.d); });
  await new Promise(ok => { ch.subscribe(st => { if (st === "SUBSCRIBED") ok(); }); setTimeout(ok, 8000); });
  T.melden = info => ch.track({pid, ...info}).catch(() => {});
  T.senden = (an, d, oft) => {   // an = Schlüssel eines Spielers oder null für alle
    const ziele = an ? [T.presence.get(an)].filter(Boolean) : [...T.presence.values()];
    let relay = false;
    for (const p of ziele) { const c = T.verb.get(p.pid); if (c?.open) { try { c.send(d); } catch {} } else relay = true; }
    // Notlösung über Supabase: nur wenn jemand nicht direkt erreichbar ist, und Positionsdaten nur 4× pro Sekunde
    if (relay && (!oft || performance.now() - (T.relayT || 0) > RELAY_RATE * 1000)) { if (oft) T.relayT = performance.now(); ch.send({type: "broadcast", event: "r", payload: {k: key, an: an || undefined, d}}).catch?.(() => {}); }
  };
  T.stopp = () => { T.weg = true; try { ch.untrack()?.catch?.(() => {}); sb.removeChannel(ch); } catch {} try { peer.destroy(); } catch {} };
  // Nachzügler: Verbindungen, die nach 10 s nicht offen sind, laufen über Supabase
  T.pruefT = setInterval(() => { for (const [p, t] of T.versuch) if (!T.verb.has(p) && performance.now() - t > 10000) { T.versuch.delete(p); } }, 3000);
  return T;
}
O.transportFabrik = echterTransport;   // Tests ersetzen das durch einen Transport im Browser

// ---------- Namen ----------
const NAMEN = new Map();
async function namenHolen(keys) {
  const fehlt = keys.filter(k => UUID.test(k) && !NAMEN.has(k)); if (!fehlt.length || !O.tr?.sb) return;
  for (const k of fehlt) NAMEN.set(k, null);
  try { const {data} = await O.tr.sb.rpc("profile_zu_ids", {p_ids: fehlt}); for (const x of data || []) NAMEN.set(x.id, x.name); } catch {}
}
function nameVon(k) { if (UUID.test(k)) return NAMEN.get(k) || "Spieler"; return "Gast " + k.slice(-3).toUpperCase(); }
O.name = nameVon;

// ---------- Fremde Spieler darstellen ----------
function spielerNeu(k) {
  const sp = {key: k, puffer: [], auto: null, katze: null, figur: null, skin: null, tag: null, blase: null, blaseT: 0, letzt: 0, modus: "", zuFuss: false, ix: {}};
  const tag = document.createElement("div"); tag.className = "on-tag"; tag.innerHTML = `<b></b><i></i><span class="on-blase" hidden></span>`; $("#onTags").appendChild(tag); sp.tag = tag;
  O.spieler.set(k, sp); return sp;
}
function spielerWeg(sp) {
  if (sp.auto) { entsorgen(sp.auto.g); entsorgen(sp.auto.schatten); } if (sp.figur) entsorgen(sp.figur); sp.tag?.remove(); O.spieler.delete(sp.key);
}
function autoFuer(sp, skin) {
  if (sp.auto && sp.skin === skin) return; if (sp.auto) { entsorgen(sp.auto.g); entsorgen(sp.auto.schatten); }
  const m = volvoBauen(); m.katze = katzeBauen(skin === "volvo" ? "standard" : skin || "standard"); m.katze.position.set(-.4, .78, .1); m.katze.scale.setScalar(1.3); m.karosse.add(m.katze);
  vr.szene.add(m.g, m.schatten); sp.auto = m; sp.skin = skin;
  if (sp.figur) { entsorgen(sp.figur); sp.figur = null; }
}
function figurFuer(sp) {
  if (sp.figur || !window.KAMPF?.online?.figurBauen) return;
  sp.figur = window.KAMPF.online.figurBauen(sp.skin || "standard"); vr.szene.add(sp.figur);
}
// Interpolation zwischen zwei empfangenen Zuständen
const lerpW = (a, b, t) => { let d = b - a; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; return a + d * t; };
function zustandBei(sp, jetzt) {
  const p = sp.puffer, z = jetzt - VERZUG; if (!p.length) return null;
  let i = p.length - 1; while (i > 0 && p[i - 1].t > z) i--;
  const b = p[i], a = p[i - 1] || b; if (a === b || z >= b.t) return {...b.d, v: b.v};
  const f = kl((z - a.t) / (b.t - a.t), 0, 1), A = a.d.a, B = b.d.a, o = {...b.d};
  if (A && B) o.a = {...B, x: lerp(A.x, B.x, f), y: lerp(A.y, B.y, f), z: lerp(A.z, B.z, f), th: lerpW(A.th, B.th, f), p: lerp(A.p || 0, B.p || 0, f), r: lerp(A.r || 0, B.r || 0, f)};
  const FA = a.d.f, FB = b.d.f; if (FA && FB) o.f = {...FB, x: lerp(FA.x, FB.x, f), y: lerp(FA.y, FB.y, f), z: lerp(FA.z, FB.z, f), th: lerpW(FA.th, FB.th, f), q: FB.q.map((v, j) => lerp(FA.q[j] ?? v, v, f))};
  o.v = b.v; return o;
}

// ---------- Eigener Zustand ----------
function meinZustand() {
  const a = vr.auto, m = vr.auto3d, r = v => Math.round(v * 100) / 100, K = window.KAMPF;
  const d = {s: vr.fahrerSkin || "standard", mo: vr.modus, a: {x: r(a.x), y: r(a.y), z: r(a.z), th: r(a.th), p: r(m?.pitch || 0), r: r(m?.roll || 0), v: r(Math.hypot(a.vx, a.vz)), b: a.boost > 0 ? 1 : 0, g: a.geist > 0 ? 1 : 0}};
  if (K?.zuFuss && K.online) d.f = K.online.zustand();
  // Teleport (Karte, Reset, Respawn): weiter gesprungen, als das Tempo erlaubt → markieren, damit es niemanden „rammt“
  const jetzt = performance.now() / 1000, L = O.letzt;
  if (L && Math.hypot(a.x - L.x, a.z - L.z) > Math.hypot(a.vx, a.vz) * (jetzt - L.t) * 1.5 + 6) d.tp = 1;
  if (L && d.f && L.fx != null && Math.hypot(d.f.x - L.fx, d.f.z - L.fz) > 12 * (jetzt - L.t) + 6) d.tp = 1;
  O.letzt = {x: a.x, z: a.z, t: jetzt, fx: d.f?.x, fz: d.f?.z};
  return d;
}

// ---------- Nachrichten ----------
function empfangen(k, d) {
  if (!O.an || !d || typeof d !== "object") return;
  const sp = O.spieler.get(k) || spielerNeu(k); sp.letzt = performance.now() / 1000;
  if (d.t === "s") {
    const t = performance.now() / 1000, alt = sp.puffer[sp.puffer.length - 1];
    let v = 0; if (alt?.d.a && d.a) v = Math.hypot(d.a.x - alt.d.a.x, d.a.z - alt.d.a.z) / Math.max(.03, t - alt.t);
    if (d.tp || v > 70 || (alt?.d.f && d.f && Math.hypot(d.f.x - alt.d.f.x, d.f.z - alt.d.f.z) > 25)) { sp.puffer.length = 0; v = 0; sp.vorA = null; }   // Teleport: springen statt hinübergleiten, rammt niemanden
    sp.puffer.push({t, d, v}); if (sp.puffer.length > 12) sp.puffer.shift();
    sp.zuFuss = !!d.f; sp.modus = d.mo || ""; if (typeof d.s === "string" && d.s.length < 40 && SKINS[d.s === "volvo" ? "standard" : d.s] && d.s !== sp.skin) autoFuer(sp, d.s);
  } else if (d.t === "e") {   // Emote
    const e = EMOTES[d.i | 0]; if (e) blase(sp, `${e[0]} ${e[1]}`);
  } else if (d.t === "h") {   // Hupe
    const st = zustandBei(sp, performance.now() / 1000), a = st?.a, n = a ? Math.hypot(a.x - (vr.fokus || vr.auto).x, a.z - (vr.fokus || vr.auto).z) : 0;
    if (n < 160) tonEffekt("hupe"); blase(sp, "📯 Hup!");
  } else if (d.t === "gr") {   // packt mich / lässt mich los
    const st = zustandBei(sp, performance.now() / 1000)?.f, K = window.KAMPF;
    if (!d.an) K?.online?.gegriffen(k, false);
    else if (st && K?.online && sp.modus === "kampf" && Math.hypot(st.x - K._intern.S.x, st.z - K._intern.S.z) < 4) K.online.gegriffen(k, true, nameVon(k));
    else O.griffLos(k);
  } else if (d.t === "grlos") {   // mein Griff ist vorbei (losgerissen oder abgelehnt)
    sp.ix.griffLokal = false;
  } else if (d.t === "tr") {   // Treffer im Straßenkampf (nur an mich adressiert)
    const st = zustandBei(sp, performance.now() / 1000)?.f, h = d.h || {};
    const sicher = {schaden: kl(+h.schaden || 0, 0, 40), stoss: kl(+h.stoss || 0, 0, 12), hoch: kl(+h.hoch || 0, 0, 8), nieder: !!h.nieder, schwer: !!h.schwer, unblockbar: !!h.unblockbar, stun: kl(+h.stun || 0, 0, 1), imGriff: !!h.imGriff, wurf: !!h.wurf};
    if (st && window.KAMPF?.online && Math.hypot(st.x - window.KAMPF._intern.S.x, st.z - window.KAMPF._intern.S.z) < 5) window.KAMPF.online.treffer({x: st.x, z: st.z}, sicher, nameVon(k));
  }
}
function blase(sp, text) { const b = sp.tag?.querySelector(".on-blase"); if (!b) return; b.textContent = text; b.hidden = false; sp.blaseT = 3; }

// ---------- Öffentliche Funktionen ----------
O.starten = async () => {
  if (O.an || O.startet) return; O.startet = true; O.letzt = null;
  if (!$("#onTags")) { const c = document.createElement("div"); c.id = "onTags"; document.body.appendChild(c); }
  if (!$("#onListe")) { const l = document.createElement("div"); l.id = "onListe"; l.className = "on-liste"; document.body.appendChild(l); }
  try {
    O.tr = await O.transportFabrik({presence: liste => presenceNeu(liste), daten: (k, d) => empfangen(k, d)});
    O.ich = O.tr.key; O.an = true; O.sendT = 0; O.meldeT = 0; O.tr.melden({m: vr.modus, s: vr.fahrerSkin || "standard"});
    listeZeigen();
  } catch (e) {
    O.fehler = String(e?.message || e);
    meldungZeigen(O.fehler === "kein_zugang" ? "Online-Modus: Öffne einmal die Startseite, dann klappt die Verbindung." : "Online-Modus: keine Verbindung – du fährst allein.", "gelb");
  } finally { O.startet = false; }
};
O.beenden = () => {
  if (O.tr) { try { O.tr.stopp(); } catch {} clearInterval(O.tr.pruefT); } O.tr = null; O.an = false;
  for (const sp of [...O.spieler.values()]) spielerWeg(sp);
  const l = $("#onListe"); if (l) l.innerHTML = "";
};
function presenceNeu(liste) {
  const da = new Set(liste.map(p => p.key));
  for (const sp of [...O.spieler.values()]) if (!da.has(sp.key)) spielerWeg(sp);
  for (const p of liste) { const sp = O.spieler.get(p.key) || spielerNeu(p.key); sp.pmodus = p.m; if (p.s && !sp.auto && SKINS[p.s === "volvo" ? "standard" : p.s]) autoFuer(sp, p.s); }
  namenHolen(liste.map(p => p.key)).then(listeZeigen); listeZeigen();
}
function listeZeigen() {
  const l = $("#onListe"); if (!l) return;
  if (!O.an) { l.innerHTML = ""; return; }
  const leute = [...O.spieler.values()];
  l.innerHTML = `<b>🌍 ${leute.length ? leute.length + 1 + " online" : "Online – noch allein"}</b>` + leute.slice(0, 6).map(sp => `<span>${sp.zuFuss ? "🐾" : "🚕"} ${esc(nameVon(sp.key))}</span>`).join("") + (leute.length > 6 ? `<span>… und ${leute.length - 6} weitere</span>` : "");
}
O.liste = () => [...O.spieler.values()].map(sp => { const st = zustandBei(sp, performance.now() / 1000); const p = st?.f || st?.a; return {key: sp.key, name: nameVon(sp.key), zuFuss: sp.zuFuss, x: p?.x, z: p?.z}; }).filter(s => s.x != null);
O.emote = i => { const e = EMOTES[i]; if (!e) return; if (O.an) O.tr.senden(null, {t: "e", i}); O.eigeneBlase = {text: `${e[0]} ${e[1]}`, t: 3}; };
O.hupe = () => { if (O.an) O.tr.senden(null, {t: "h"}); };
O.treffer = (k, h) => { if (O.an) O.tr.senden(k, {t: "tr", h}); };
O.griff = (k, an) => { if (O.an) O.tr.senden(k, {t: "gr", an: !!an}); };
O.griffLos = k => { if (O.an) O.tr.senden(k, {t: "grlos"}); };
O.position = k => { const sp = O.spieler.get(k); const f = sp && zustandBei(sp, performance.now() / 1000)?.f; return f ? {x: f.x, y: f.y, z: f.z, th: f.th} : null; };
const ZUST = {liegt: "liegt", fliegt: "fliegt", aufstehen: "aufstehen", gegriffenO: "gegriffen", heat: "heat", ausweichen: "ausweichen"};
O.kaempfer = () => {   // fremde Katzen zu Fuß in meiner Nähe (für Treffer im Straßenkampf)
  if (!O.an) return [];
  const out = [], jetzt = performance.now() / 1000;
  for (const sp of O.spieler.values()) { if (!sp.zuFuss || sp.modus !== "kampf") continue; const f = zustandBei(sp, jetzt)?.f; if (!f || f.st === "ko") { sp.ix.griffLokal = false; continue; }
    // Stellvertreter für Zielwahl, Kombos und Greifen im Straßenkampf (Schaden wird beim anderen Spieler ausgerechnet)
    out.push(Object.assign(sp.ix, {id: sp.key, online: true, name: nameVon(sp.key), x: f.x, y: f.y, z: f.z, th: f.th, ky: f.ky || 0, rz: f.st, hp: Math.max(1, (f.hp ?? 1) * 100), hpMax: 100,
      zustand: sp.ix.griffLokal ? "gegriffen" : ZUST[f.st] || "kreisen"})); }
  return out;
};
O.autos = () => {   // fremde Volvos (für Umfahren im Straßenkampf)
  if (!O.an) return [];
  const out = [], jetzt = performance.now() / 1000;
  for (const sp of O.spieler.values()) { const st = zustandBei(sp, jetzt); if (!st?.a || st.f) continue;
    const v = sp.vorA || {x: st.a.x, z: st.a.z}; out.push({x: st.a.x, z: st.a.z, px: v.x, pz: v.z, th: st.a.th, vAkt: st.v || 0}); sp.vorA = {x: st.a.x, z: st.a.z}; }   // px/pz: Position im letzten Frame (gegen Durchtunneln)
  return out;
};

// ---------- Jede Frame ----------
O.update = echt => {
  if (!O.an || vr.zustand === "laden") return;
  const jetzt = performance.now() / 1000;
  // senden
  O.sendT -= echt;
  if (O.sendT <= 0 && vr.zustand !== "menue") { O.sendT = RATE; O.tr.senden(null, {t: "s", ...meinZustand()}, true); }
  O.meldeT -= echt; if (O.meldeT <= 0) { O.meldeT = 20; O.tr.melden({m: vr.modus, s: vr.fahrerSkin || "standard"}); }
  // fremde Spieler zeichnen
  const a = vr.auto, K = window.KAMPF, ich = K?.zuFuss ? K._intern.S : null;
  for (const sp of O.spieler.values()) {
    if (jetzt - sp.letzt > 15 && sp.puffer.length) { sp.puffer.length = 0; }
    const st = zustandBei(sp, jetzt); const sichtbar = !!st && jetzt - sp.letzt < 6;
    if (!sichtbar) { if (sp.auto) sp.auto.g.visible = sp.auto.schatten.visible = false; if (sp.figur) sp.figur.visible = false; sp.tag.style.display = "none"; continue; }
    if (!sp.auto) autoFuer(sp, st.s || "standard");
    // Volvo (fährt oder parkt)
    const A = st.a, m = sp.auto; m.g.visible = true; m.g.rotation.order = "YXZ"; m.g.rotation.set(A.p || 0, A.th, -(A.r || 0));
    const mitte = (m.mitteV ??= new T.Vector3()).set(0, .85, 0).applyEuler(m.g.rotation); m.g.position.set(A.x - mitte.x, A.y + .85 - mitte.y, A.z - mitte.z);
    m.raddreh = (m.raddreh || 0) + (st.v || 0) * echt / .34; for (const r of m.raeder) r.r.rotation.x = -m.raddreh;
    m.flamme.visible = !!A.b; m.katze.visible = !st.f;
    const sy = typeof bodenFuer === "function" ? bodenFuer(A, A.x, A.z) : A.y; m.schatten.visible = true; m.schatten.position.set(A.x, sy + .12, A.z); m.schatten.rotation.z = A.th;
    // Katze zu Fuß
    if (st.f) { if (!sp.figur) { if (!window.KAMPF) kampfNachladen(); else figurFuer(sp); } if (sp.figur && K?.online) { sp.figur.visible = true; K.online.zeichnen(sp.figur, Object.assign(sp.fo ??= {}, st.f)); } }
    else if (sp.figur) sp.figur.visible = false;
    // Namensschild
    const p = st.f || A, h = st.f ? 2.6 : 2.4, pos = zuBildschirm(p.x, p.y + h, p.z);
    if (!pos) sp.tag.style.display = "none";
    else { sp.tag.style.display = ""; sp.tag.style.transform = `translate(${pos[0]}px,${pos[1]}px)`; const b = sp.tag.querySelector("b"); const n = nameVon(sp.key); if (b.textContent !== n) b.textContent = n;
      const hp = sp.tag.querySelector("i"); hp.style.display = st.f && sp.modus === "kampf" ? "" : "none"; if (st.f) hp.style.setProperty("--hp", Math.round((st.f.hp ?? 1) * 100) + "%");
      const dist = Math.hypot(p.x - (ich || a).x, p.z - (ich || a).z); sp.tag.style.opacity = dist > 220 ? 0 : dist > 120 ? .55 : 1; }
    if (sp.blaseT > 0) { sp.blaseT -= echt; if (sp.blaseT <= 0) sp.tag.querySelector(".on-blase").hidden = true; }
    // Zusammenstöße: jeder schiebt nur sein eigenes Auto (so bleibt es auf beiden Seiten gleich)
    if (!ich && vr.zustand === "spiel" && !st.f) autoStoss(a, A, st.v || 0);
    if (!ich && vr.zustand === "spiel" && st.f) katzeImWeg(a, st.f);
    if (ich && st.f) { const dx = st.f.x - ich.x, dz = st.f.z - ich.z, d = Math.hypot(dx, dz); if (d < .9 && d > .01) { ich.x -= dx / d * (.9 - d) * .5; ich.z -= dz / d * (.9 - d) * .5; } }
  }
  // eigene Sprechblase
  if (O.eigeneBlase) { O.eigeneBlase.t -= echt; const el = $("#onIch") || (() => { const d = document.createElement("div"); d.id = "onIch"; d.className = "on-tag ich"; d.innerHTML = `<span class="on-blase"></span>`; $("#onTags").appendChild(d); return d; })();
    const f = ich || a, pos = zuBildschirm(f.x, f.y + 2.8, f.z); el.querySelector(".on-blase").textContent = O.eigeneBlase.text; el.style.display = pos && O.eigeneBlase.t > 0 ? "" : "none"; if (pos) el.style.transform = `translate(${pos[0]}px,${pos[1]}px)`; if (O.eigeneBlase.t <= 0) O.eigeneBlase = null; }
  O.listeT = (O.listeT || 0) - echt; if (O.listeT <= 0) { O.listeT = 1; listeZeigen(); }
};
function zuBildschirm(x, y, z) { const v = (O.pv ??= new T.Vector3()).set(x, y, z).project(vr.kam); if (v.z > 1 || Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2) return null; return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }
function kampfNachladen() { if (O.kampfLaedt || window.KAMPF) return; O.kampfLaedt = true; kampfLaden().catch(() => {}).finally(() => { O.kampfLaedt = false; }); }
// zwei Volvos als je zwei Kreise (vorn/hinten): das eigene Auto wird herausgeschoben und prallt ab
function autoStoss(a, B, vB) {
  const kreise = (x, z, th) => { const fx = -Math.sin(th), fz = -Math.cos(th); return [[x + fx * 1.35, z + fz * 1.35], [x - fx * 1.35, z - fz * 1.35]]; };
  if (Math.abs(a.y - B.y) > 2.5) return;
  const ka = kreise(a.x, a.z, a.th), kb = kreise(B.x, B.z, B.th); let best = null;
  for (const p of ka) for (const q of kb) { const dx = p[0] - q[0], dz = p[1] - q[1], d = Math.hypot(dx, dz); if (d < 2.3 && (!best || d < best.d)) best = {d, nx: dx / (d || 1), nz: dz / (d || 1)}; }
  if (!best) return;
  const tief = 2.3 - best.d; a.x += best.nx * tief; a.z += best.nz * tief;
  const fxB = -Math.sin(B.th), fzB = -Math.cos(B.th), vbx = fxB * vB, vbz = fzB * vB, rel = (a.vx - vbx) * best.nx + (a.vz - vbz) * best.nz;
  if (rel < 0) { a.vx -= best.nx * rel * 1.5; a.vz -= best.nz * rel * 1.5; if (-rel > 6 && performance.now() - (O.crashT || 0) > 400) { O.crashT = performance.now(); tonEffekt("crash", Math.min(30, -rel)); vr.wackeln = Math.max(vr.wackeln || 0, Math.min(.6, -rel * .03)); } }
}
function katzeImWeg(a, f) {   // im Auto: eine fremde Katze zu Fuß ist ein weiches Hindernis
  const dx = a.x - f.x, dz = a.z - f.z, d = Math.hypot(dx, dz); if (d > 1.9 || Math.abs(a.y - f.y) > 2) return;
  const sp = Math.hypot(a.vx, a.vz); if (sp > 4 && performance.now() - (O.anfahrT || 0) > 800) { O.anfahrT = performance.now(); tonEffekt("schlag"); }
}
})();
