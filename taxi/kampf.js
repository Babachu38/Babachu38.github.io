// ===== Volvo-Taxi: Straßenkampf =====
// Zu Fuß als Katze durch Tübingen, Schlägereien im Stil von Yakuza 0: drei Kampfstile, Kombos mit Finishern,
// Ausweichen, Blocken, Greifen und Werfen, Gegenstände als Waffen, Heat-Leiste mit Heat-Aktionen, Bosse und ein Skilltree.
// Wird nur geladen, wenn der Modus „Straßenkampf“ gestartet wird, und nutzt Welt, Figuren und Hilfen aus spiel.js.
"use strict";
(() => {
const K = window.KAMPF = {zuFuss: false, aktiv: false};
const SPEICHER = "kampfDaten";
const daten = Object.assign({geld: 0, skills: {}, bosse: {}, siege: 0, kos: 0, heatAktionen: 0}, lsGet(SPEICHER, {}));
const speichern = () => lsSet(SPEICHER, daten);
const hat = id => !!daten.skills[id];

// ---------- Skilltree ----------
// Äste: Körper (für alle Stile), Straßenkater, Wirbelwind, Dicker Kater. pos = [Spalte, Reihe] im Baum, voraus = nötige Fähigkeiten
const AESTE = {
  koerper: {name: "Körper", icon: "💪", farbe: "#3ddc64", text: "Leben, Kraft, Heat und Überleben – gilt für jeden Stil."},
  kater: {name: "Straßenkater", icon: "🐈", farbe: "#ffe14d", text: "Der ausgewogene Stil: lange Kombos, Finisher, Würfe und Wand-Aktionen."},
  wirbel: {name: "Wirbelwind", icon: "🌪️", farbe: "#4fb0ff", text: "Schnelle Pfotenhiebe, Ausweichschritte und Schattensprünge – wenig Schaden pro Treffer, aber viele Treffer."},
  dick: {name: "Dicker Kater", icon: "🐾", farbe: "#ff2e88", text: "Langsam und schwer: Superpanzerung, Bauchklatscher, Möbel als Waffen und Erdbeben."}
};
const SKILLS = [
  {id: "k_leben1", ast: "koerper", pos: [0, 0], n: "Zähes Fell I", t: "+20 % Leben.", k: 800},
  {id: "k_leben2", ast: "koerper", pos: [0, 1], n: "Zähes Fell II", t: "Weitere +20 % Leben.", k: 2500, v: ["k_leben1"]},
  {id: "k_leben3", ast: "koerper", pos: [0, 2], n: "Zähes Fell III", t: "Weitere +25 % Leben.", k: 7000, v: ["k_leben2"]},
  {id: "k_kraft1", ast: "koerper", pos: [1, 0], n: "Scharfe Krallen I", t: "+12 % Schaden mit allen Angriffen.", k: 1000},
  {id: "k_kraft2", ast: "koerper", pos: [1, 1], n: "Scharfe Krallen II", t: "Weitere +12 % Schaden.", k: 3000, v: ["k_kraft1"]},
  {id: "k_kraft3", ast: "koerper", pos: [1, 2], n: "Scharfe Krallen III", t: "Weitere +15 % Schaden.", k: 8000, v: ["k_kraft2"]},
  {id: "k_heat1", ast: "koerper", pos: [2, 0], n: "Heißblütig I", t: "Ein dritter Heat-Balken.", k: 1500},
  {id: "k_glut", ast: "koerper", pos: [2, 1], n: "Glühende Pfoten", t: "Heat lädt sich 35 % schneller auf.", k: 3500, v: ["k_heat1"]},
  {id: "k_heat2", ast: "koerper", pos: [2, 2], n: "Heißblütig II", t: "Ein vierter Heat-Balken.", k: 5000, v: ["k_glut"]},
  {id: "k_schnurr", ast: "koerper", pos: [3, 0], n: "Schnurren", t: "Außerhalb von Kämpfen heilst du dreimal so schnell.", k: 1200},
  {id: "k_fell", ast: "koerper", pos: [3, 1], n: "Dickes Fell", t: "Du nimmst 15 % weniger Schaden.", k: 4000, v: ["k_schnurr"]},
  {id: "k_neun", ast: "koerper", pos: [3, 2], n: "Neun Leben", t: "Einmal pro Kampf stehst du nach einem K.O. mit 35 % Leben wieder auf.", k: 12000, v: ["k_fell", "k_leben2"]},
  {id: "k_spott", ast: "koerper", pos: [4, 0], n: "Spottender Kater", t: "Spotten (▼) füllt die Heat-Leiste und macht Gegner wütend.", k: 600},
  {id: "k_augen", ast: "koerper", pos: [4, 1], n: "Katzenaugen", t: "Gegner blinken vor jedem Angriff auf, und das Zeitfenster für perfektes Ausweichen ist größer.", k: 3500, v: ["k_spott"]},
  {id: "s_kombo4", ast: "kater", pos: [0, 0], n: "Vierter Schlag", t: "Die Schlagkombo wird um einen Schlag länger.", k: 1000},
  {id: "s_kombo5", ast: "kater", pos: [0, 1], n: "Fünfter Schlag", t: "Noch ein Schlag: ein Kniestoß, der den Gegner aushebelt.", k: 4000, v: ["s_kombo4"]},
  {id: "s_fin1", ast: "kater", pos: [1, 0], n: "Aufwärtshaken", t: "Schwerer Angriff nach einem Schlag schleudert den Gegner in die Luft.", k: 1500},
  {id: "s_fin2", ast: "kater", pos: [1, 1], n: "Feger", t: "Schwerer Angriff nach zwei Schlägen fegt alle um dich herum von den Pfoten.", k: 2500, v: ["s_fin1"]},
  {id: "s_fin4", ast: "kater", pos: [1, 2], n: "Doppelpfote", t: "Schwerer Angriff nach vier Schlägen: ein gewaltiger Doppelschlag.", k: 6000, v: ["s_fin2", "s_kombo4"]},
  {id: "s_lade", ast: "kater", pos: [2, 0], n: "Ladeschlag", t: "Schweren Angriff gedrückt halten: lädt einen Schlag, der jede Deckung durchbricht.", k: 2000},
  {id: "s_wurf", ast: "kater", pos: [2, 1], n: "Wurfmeister", t: "Würfe machen 40 % mehr Schaden und reißen andere Gegner mit um.", k: 2500, v: ["s_lade"]},
  {id: "s_konter", ast: "kater", pos: [2, 2], n: "Konterkrallen", t: "Heat-Aktion: nach perfektem Blocken oder Ausweichen ein Krallenwirbel als Konter.", k: 5000, v: ["s_wurf"]},
  {id: "s_wand", ast: "kater", pos: [3, 0], n: "Wandklatscher", t: "Heat-Aktion: Gegner in der Nähe einer Hauswand werden gegen die Wand geklatscht.", k: 3000},
  {id: "s_schleuder", ast: "kater", pos: [3, 1], n: "Schwanzschleuder", t: "Heat-Aktion beim Greifen: wirbeln und weit wegschleudern.", k: 4500, v: ["s_wand"]},
  {id: "s_block", ast: "kater", pos: [4, 0], n: "Eiserne Deckung", t: "Blocken hält alles ab – auch schwere Angriffe.", k: 3500},
  {id: "w_frei", ast: "wirbel", pos: [0, 0], n: "Wirbelwind-Stil", t: "Schaltet den Wirbelwind-Stil frei (Steuerkreuz ◀).", k: 1500},
  {id: "w_hiebe1", ast: "wirbel", pos: [0, 1], n: "Wirbelhiebe", t: "Die Hiebkombo wird zwei Hiebe länger.", k: 2500, v: ["w_frei"]},
  {id: "w_hiebe2", ast: "wirbel", pos: [0, 2], n: "Sturmhiebe", t: "Noch zwei Hiebe mehr, und alles wird schneller.", k: 6000, v: ["w_hiebe1"]},
  {id: "w_schritt", ast: "wirbel", pos: [1, 1], n: "Dreifachschritt", t: "Drei Ausweichschritte hintereinander.", k: 2000, v: ["w_frei"]},
  {id: "w_schatten", ast: "wirbel", pos: [1, 2], n: "Schattenschritt", t: "Perfektes Ausweichen setzt dich hinter den Angreifer.", k: 5500, v: ["w_schritt"]},
  {id: "w_hagel", ast: "wirbel", pos: [2, 1], n: "Pfotenhagel+", t: "Der Hagel aus Pfotenhieben dauert länger und trifft öfter.", k: 3500, v: ["w_frei"]},
  {id: "w_wirbel", ast: "wirbel", pos: [2, 2], n: "Fellwirbel", t: "Heat-Aktion, wenn du umzingelt bist: ein Wirbel, der alle umhaut.", k: 6000, v: ["w_hagel"]},
  {id: "d_frei", ast: "dick", pos: [0, 0], n: "Dicker-Kater-Stil", t: "Schaltet den Dicken Kater frei (Steuerkreuz ▶).", k: 1500},
  {id: "d_panzer", ast: "dick", pos: [0, 1], n: "Bauchpanzer", t: "Während eigener Angriffe nimmst du nur halben Schaden.", k: 3000, v: ["d_frei"]},
  {id: "d_moebel", ast: "dick", pos: [1, 1], n: "Möbelpacker", t: "Gegenstände halten doppelt so lange, und du hebst sie mit dem leichten Angriff auf.", k: 2500, v: ["d_frei"]},
  {id: "d_hammer", ast: "dick", pos: [1, 2], n: "Mülleimer-Hammer", t: "Heat-Aktion mit einem Gegenstand in den Pfoten: ein vernichtender Überkopfschlag.", k: 5000, v: ["d_moebel"]},
  {id: "d_beben", ast: "dick", pos: [2, 1], n: "Erdbeben", t: "Der schwere Angriff wird zu einer Bodenstampfer-Welle mit großer Reichweite.", k: 4000, v: ["d_frei"]},
  {id: "d_walze", ast: "dick", pos: [2, 2], n: "Dampfwalze", t: "Ausweichen im Laufen wird zum Bodycheck, der alles im Weg umrennt.", k: 6000, v: ["d_beben"]}
];
const SKILL = Object.fromEntries(SKILLS.map(s => [s.id, s]));
const skillKaufbar = s => !hat(s.id) && (s.v || []).every(hat);

// ---------- Posen ----------
// Lesbare Werte (vor = nach vorne schwingen, seit = abspreizen, dreh = Oberkörper drehen) werden in die Shader-Winkel umgerechnet.
const pose = (o = {}) => ({r: [-(o.rv || 0), o.rd || 0, o.rs || 0], al: [o.alv || 0, 0, -(o.als || 0)], ar: [o.arv || 0, 0, o.ars || 0], bl: [o.blv || 0, 0, -(o.bls || 0)], br: [o.brv || 0, 0, o.brs || 0]});
const TEILE = ["r", "al", "ar", "bl", "br"];
const poseKopie = p => ({r: [...p.r], al: [...p.al], ar: [...p.ar], bl: [...p.bl], br: [...p.br]});
function poseMisch(a, b, t, ziel = poseKopie(a)) { for (const k of TEILE) for (let i = 0; i < 3; i++) ziel[k][i] = a[k][i] + (b[k][i] - a[k][i]) * t; return ziel; }
function poseSetzen(fig, p) { const u = fig.userData.pose; u.rumpf.value.set(...p.r); u.armL.value.set(...p.al); u.armR.value.set(...p.ar); u.beinL.value.set(...p.bl); u.beinR.value.set(...p.br); }
const P_STAND = pose({rv: .08, alv: .95, als: .12, arv: 1.05, ars: .12, blv: .18, brv: -.18, bls: .06, brs: .06});
const P_RUHE = pose({alv: .05, arv: .05, als: .08, ars: .08});
const P_BLOCK = pose({rv: .2, alv: 1.55, als: -.42, arv: 1.6, ars: -.42, blv: .3, brv: -.25, bls: .12, brs: .12});
const P_GREIF = pose({rv: .18, alv: 1.45, als: -.18, arv: 1.45, ars: -.18, blv: .2, brv: -.2});
const P_GEGRIFFEN = pose({rv: -.25, alv: .7, als: .7, arv: .9, ars: .6, blv: .1, brv: .3});
const P_TRAGEN = pose({rv: .05, alv: 2.7, als: .1, arv: 2.7, ars: .1, blv: .15, brv: -.15});
const P_TREFFER = pose({rv: -.45, rd: .2, alv: .5, als: .9, arv: .3, ars: 1.1, blv: .35, brv: -.1});
const P_TREFFER2 = pose({rv: -.35, rd: -.3, rs: .2, alv: .2, als: 1.2, arv: .6, ars: .7, blv: -.1, brv: .4});
const P_LIEGEN = pose({alv: 2.6, als: .5, arv: 2.4, ars: .6, blv: .2, brv: .05, bls: .2, brs: .15});
const P_JUBEL = pose({alv: .4, als: 2.6, arv: .4, ars: 2.6});
const P_KREUZ = pose({rv: -.05, alv: 1.2, als: -.75, arv: 1.25, ars: -.7});   // Boss mit verschränkten Armen
// Bewegung (Gehen/Laufen) wird prozedural erzeugt
function laufPose(phase, staerke, kampf) {
  const s = Math.sin(phase) * staerke, base = kampf ? P_STAND : P_RUHE;
  return {r: [base.r[0] - staerke * .12, Math.sin(phase) * .12 * staerke, 0], al: [base.al[0] * (kampf ? 1 : 0) - s * .9, 0, base.al[2]], ar: [base.ar[0] * (kampf ? 1 : 0) + s * .9, 0, base.ar[2]],
    bl: [s * 1.05, 0, base.bl[2]], br: [-s * 1.05, 0, base.br[2]]};
}

// ---------- Angriffe ----------
// keys: [Zeit, Pose], treffer: aktive Phase mit Reichweite, Winkel (cos, -1 = rundum), Schaden, Stoß, Aushebeln, Betäubung, Niederschlag
// vor: Vorwärtsbewegung [von, bis, Meter], kette: ab hier darf der nächste Angriff kommen, dreh: Drehung der Figur während des Angriffs
const Z = (dauer, keys, x = {}) => ({dauer, keys: keys.map(([t, o]) => [t, typeof o === "object" && o.r ? o : pose(o)]), treffer: [], vor: [], kette: dauer * .6, ...x});
const PL = {
  // Straßenkater: Schläge
  l1: Z(.32, [[0, P_STAND], [.06, {rv: .14, rd: -.5, alv: 1.6, als: -.06, arv: 1.0, ars: .1, blv: .3, brv: -.25}], [.16, {rv: .14, rd: -.5, alv: 1.6, als: -.06, arv: 1.0, ars: .1, blv: .3, brv: -.25}], [.3, P_STAND]],
    {treffer: [{t0: .05, t1: .12, reich: 1.55, winkel: .4, schaden: 7, stoss: 1.4, stun: .38, text: "ZACK!"}], vor: [[0, .1, .35]], kette: .13, ton: "schlag"}),
  l2: Z(.32, [[0, P_STAND], [.06, {rv: .16, rd: .55, arv: 1.65, ars: -.06, alv: 1.0, als: .1, blv: -.2, brv: .3}], [.16, {rv: .16, rd: .55, arv: 1.65, ars: -.06, alv: 1.0, als: .1, blv: -.2, brv: .3}], [.3, P_STAND]],
    {treffer: [{t0: .05, t1: .12, reich: 1.6, winkel: .4, schaden: 8, stoss: 1.6, stun: .4, text: "BAM!"}], vor: [[0, .1, .35]], kette: .13, ton: "schlag"}),
  l3: Z(.36, [[0, P_STAND], [.06, {rv: .1, rd: .35, alv: 1.25, als: .9, arv: 1.0}], [.13, {rv: .18, rd: -.7, alv: 1.45, als: -.35, arv: .9, blv: .3, brv: -.3}], [.2, {rv: .18, rd: -.7, alv: 1.45, als: -.35, arv: .9, blv: .3, brv: -.3}], [.34, P_STAND]],
    {treffer: [{t0: .1, t1: .17, reich: 1.6, winkel: .2, schaden: 10, stoss: 2, stun: .45, text: "POW!"}], vor: [[0, .12, .3]], kette: .17, ton: "schlag"}),
  l4: Z(.38, [[0, P_STAND], [.07, {rv: .05, rd: -.4, arv: .3, alv: 1.0}], [.14, {rv: .22, rd: .75, arv: 1.7, ars: -.05, alv: .8, blv: -.3, brv: .45}], [.22, {rv: .22, rd: .75, arv: 1.7, alv: .8, blv: -.3, brv: .45}], [.36, P_STAND]],
    {treffer: [{t0: .12, t1: .19, reich: 1.7, winkel: .35, schaden: 12, stoss: 3.2, stun: .5, text: "WUMMS!"}], vor: [[.05, .15, .5]], kette: .2, ton: "hart"}),
  l5: Z(.42, [[0, P_STAND], [.08, {rv: .3, alv: .6, als: -.2, arv: .6, ars: -.2, brv: 1.6, blv: -.1}], [.18, {rv: .3, alv: .6, als: -.2, arv: .6, ars: -.2, brv: 1.6, blv: -.1}], [.4, P_STAND]],
    {treffer: [{t0: .07, t1: .15, reich: 1.4, winkel: .4, schaden: 14, stoss: 2, hoch: 3.5, stun: .6, text: "KNACK!"}], vor: [[0, .1, .4]], kette: .22, ton: "hart"}),
  // Straßenkater: Finisher (schwerer Angriff nach n Schlägen)
  f0: Z(.6, [[0, P_STAND], [.18, {rv: -.05, rd: -.75, arv: -.5, ars: .3, alv: 1.1, blv: -.2, brv: .3}], [.28, {rv: .25, rd: .8, arv: 1.7, alv: .6, als: .3, blv: -.35, brv: .5}], [.4, {rv: .25, rd: .8, arv: 1.7, alv: .6, blv: -.35, brv: .5}], [.58, P_STAND]],
    {treffer: [{t0: .25, t1: .33, reich: 1.8, winkel: .35, schaden: 22, stoss: 6, stun: .9, schwer: true, text: "KRAWUMM!"}], vor: [[.18, .3, .7]], kette: .42, ton: "hart"}),
  f1: Z(.62, [[0, P_STAND], [.1, {rv: .35, rd: -.3, arv: .2, alv: 1.0, blv: .5, brv: -.1}], [.2, {rv: -.25, rd: .4, arv: 2.8, ars: .1, alv: .5, blv: -.2, brv: .3}], [.36, {rv: -.25, rd: .4, arv: 2.8, alv: .5}], [.6, P_STAND]],
    {treffer: [{t0: .16, t1: .24, reich: 1.55, winkel: .35, schaden: 18, stoss: 1.5, hoch: 8, stun: 1, schwer: true, text: "HUI!"}], vor: [[.05, .2, .45]], kette: .45, ton: "hart", huepf: [[.12, .3, .35]]}),
  f2: Z(.62, [[0, P_STAND], [.1, {rv: .55, brv: 1.3, brs: .5, alv: 1.2, als: .5, arv: .6, blv: .6}], [.4, {rv: .55, brv: 1.3, brs: .5, alv: 1.2, als: .5, arv: .6, blv: .6}], [.6, P_STAND]],
    {treffer: [{t0: .12, t1: .38, reich: 2.1, winkel: -1, schaden: 16, stoss: 2, stun: 1, nieder: true, schwer: true, text: "FEG!"}], dreh: [.08, .4, -Math.PI * 2], kette: .45, ton: "wusch", ducken: [[.05, .45, .45]]}),
  f3: Z(.6, [[0, P_STAND], [.08, {rv: -.1, rs: .35, brs: 1.5, brv: .3, alv: .7, als: .9, arv: .5, ars: .9}], [.36, {rv: -.1, rs: .35, brs: 1.5, brv: .3, alv: .7, als: .9, arv: .5, ars: .9}], [.58, P_STAND]],
    {treffer: [{t0: .12, t1: .34, reich: 2.2, winkel: -.3, schaden: 24, stoss: 9, stun: 1, nieder: true, schwer: true, text: "WHAM!"}], dreh: [.06, .36, Math.PI * 2], vor: [[.06, .3, .5]], kette: .44, ton: "wusch"}),
  f4: Z(.72, [[0, P_STAND], [.2, {rv: -.15, alv: -.4, arv: -.4, als: .5, ars: .5}], [.32, {rv: .35, alv: 1.65, arv: 1.65, als: -.15, ars: -.15, blv: .5, brv: -.3}], [.48, {rv: .35, alv: 1.65, arv: 1.65, blv: .5, brv: -.3}], [.7, P_STAND]],
    {treffer: [{t0: .28, t1: .38, reich: 1.9, winkel: .3, schaden: 34, stoss: 12, stun: 1.2, nieder: true, schwer: true, text: "KA-BUMM!"}], vor: [[.2, .34, 1.1]], kette: .52, ton: "hart"}),
  lade: Z(.55, [[0, {rv: -.1, rd: -.9, arv: -.7, ars: .4, alv: 1.1, blv: -.3, brv: .4}], [.1, {rv: .3, rd: .9, arv: 1.75, alv: .5, blv: -.4, brv: .6}], [.28, {rv: .3, rd: .9, arv: 1.75, alv: .5, blv: -.4, brv: .6}], [.53, P_STAND]],
    {treffer: [{t0: .07, t1: .16, reich: 2, winkel: .35, schaden: 40, stoss: 13, stun: 1.3, nieder: true, schwer: true, durch: true, text: "MEGA-PFOTE!"}], vor: [[0, .14, 1.4]], kette: .38, ton: "hart"}),
  // Wirbelwind: schnelle Hiebe und Pfotenhagel
  w1: Z(.2, [[0, P_STAND], [.04, {rv: .12, rd: -.45, alv: 1.6, arv: 1.0, blv: .25, brv: -.2}], [.1, {rv: .12, rd: -.45, alv: 1.6, arv: 1.0}], [.19, P_STAND]], {treffer: [{t0: .03, t1: .08, reich: 1.5, winkel: .35, schaden: 5, stoss: .8, stun: .28, text: "ZIP!"}], vor: [[0, .06, .3]], kette: .07, ton: "schlag"}),
  w2: Z(.2, [[0, P_STAND], [.04, {rv: .12, rd: .45, arv: 1.6, alv: 1.0, blv: -.2, brv: .25}], [.1, {rv: .12, rd: .45, arv: 1.6, alv: 1.0}], [.19, P_STAND]], {treffer: [{t0: .03, t1: .08, reich: 1.5, winkel: .35, schaden: 5, stoss: .8, stun: .28, text: "ZAP!"}], vor: [[0, .06, .3]], kette: .07, ton: "schlag"}),
  hagel: Z(.95, [[0, P_STAND], [.06, {rv: .2, rd: -.3, alv: 1.6, arv: 1.2}], [.12, {rv: .2, rd: .3, alv: 1.2, arv: 1.6}], [.18, {rv: .2, rd: -.3, alv: 1.6, arv: 1.2}], [.24, {rv: .2, rd: .3, alv: 1.2, arv: 1.6}], [.3, {rv: .2, rd: -.3, alv: 1.6, arv: 1.2}], [.36, {rv: .2, rd: .3, alv: 1.2, arv: 1.6}], [.42, {rv: .2, rd: -.3, alv: 1.6, arv: 1.2}], [.48, {rv: .2, rd: .3, alv: 1.2, arv: 1.6}], [.6, {rv: .3, rd: .7, arv: 1.75, alv: .6, brv: .4}], [.75, {rv: .3, rd: .7, arv: 1.75, alv: .6}], [.93, P_STAND]],
    {treffer: [{t0: .04, t1: .52, reich: 1.6, winkel: .3, schaden: 3, stoss: .3, stun: .3, alle: .07, text: "TATATA!"}, {t0: .58, t1: .66, reich: 1.8, winkel: .35, schaden: 9, stoss: 6, stun: .9, nieder: true, schwer: true, text: "WUSCH!"}], vor: [[0, .6, .8]], kette: .7, ton: "wusch"}),
  // Dicker Kater: schwere Schwinger mit Superpanzerung und Bauchklatscher
  d1: Z(.5, [[0, P_STAND], [.16, {rv: -.1, rd: -.8, arv: .6, ars: 1.2, alv: .8}], [.26, {rv: .25, rd: .8, arv: 1.5, ars: -.2, alv: .6, blv: -.3, brv: .4}], [.34, {rv: .25, rd: .8, arv: 1.5, ars: -.2, alv: .6}], [.48, P_STAND]],
    {treffer: [{t0: .22, t1: .3, reich: 1.9, winkel: .1, schaden: 14, stoss: 3, stun: .6, text: "PATSCH!"}], vor: [[.12, .28, .45]], kette: .3, panzer: true, ton: "hart"}),
  d2: Z(.5, [[0, P_STAND], [.16, {rv: -.1, rd: .8, alv: .6, als: 1.2, arv: .8}], [.26, {rv: .25, rd: -.8, alv: 1.5, als: -.2, arv: .6, blv: .4, brv: -.3}], [.34, {rv: .25, rd: -.8, alv: 1.5, als: -.2, arv: .6}], [.48, P_STAND]],
    {treffer: [{t0: .22, t1: .3, reich: 1.9, winkel: .1, schaden: 16, stoss: 3.5, stun: .7, text: "KLATSCH!"}], vor: [[.12, .28, .45]], kette: .3, panzer: true, ton: "hart"}),
  d3: Z(.62, [[0, P_STAND], [.22, {rv: -.25, alv: 2.8, arv: 2.8, als: .2, ars: .2}], [.32, {rv: .5, alv: 1.2, arv: 1.2, blv: .4, brv: -.3}], [.44, {rv: .5, alv: 1.2, arv: 1.2}], [.6, P_STAND]],
    {treffer: [{t0: .28, t1: .36, reich: 2, winkel: .2, schaden: 21, stoss: 7, stun: 1, nieder: true, schwer: true, text: "PLATT!"}], vor: [[.2, .32, .5]], kette: .44, panzer: true, ton: "hart"}),
  bauch: Z(.85, [[0, P_STAND], [.15, {rv: .2, alv: 2.2, arv: 2.2, als: .6, ars: .6, blv: .4, brv: .4}], [.4, {rv: .9, alv: 2.6, arv: 2.6, als: .9, ars: .9, blv: -.6, brv: -.6}], [.6, {rv: .9, alv: 2.6, arv: 2.6, als: .9, ars: .9}], [.83, P_STAND]],
    {treffer: [{t0: .4, t1: .48, reich: 2.6, winkel: -1, schaden: 26, stoss: 6, stun: 1.1, nieder: true, schwer: true, text: "BAUCHKLATSCHER!"}], vor: [[.1, .42, 2.2]], kette: .62, panzer: true, ton: "hart", huepf: [[.12, .42, 1.3]], beben: .42}),
  beben: Z(.8, [[0, P_STAND], [.3, {rv: -.2, alv: 2.9, arv: 2.9, als: .3, ars: .3, brv: 1.2}], [.42, {rv: .5, alv: .9, arv: .9, als: .4, ars: .4, brv: -.1, blv: .5}], [.6, {rv: .5, alv: .9, arv: .9}], [.78, P_STAND]],
    {treffer: [{t0: .42, t1: .5, reich: 4.2, winkel: -1, schaden: 30, stoss: 7, hoch: 4, stun: 1.2, nieder: true, schwer: true, text: "ERDBEBEN!"}], kette: .6, panzer: true, ton: "hart", huepf: [[.15, .42, .7]], beben: .42}),
  // Gegenstand in den Pfoten: Schwinger und Wurf
  objekt: Z(.55, [[0, P_TRAGEN], [.15, {rv: -.25, alv: 3.0, arv: 3.0}], [.27, {rv: .55, alv: 1.0, arv: 1.0, blv: .4, brv: -.3}], [.4, {rv: .55, alv: 1.0, arv: 1.0}], [.53, P_TRAGEN]],
    {treffer: [{t0: .23, t1: .32, reich: 2.2, winkel: .1, schaden: 30, stoss: 7, stun: 1, nieder: true, schwer: true, objekt: true, text: "KRACH!"}], vor: [[.1, .27, .4]], kette: .38, ton: "hart", panzerDick: true}),
  wurfObjekt: Z(.5, [[0, P_TRAGEN], [.14, {rv: -.3, alv: 3.0, arv: 3.0}], [.24, {rv: .4, alv: 1.6, arv: 1.6}], [.48, P_STAND]], {kette: .3, wurfObjekt: .22, ton: "wusch"}),
  // Spotten, Aufheben, Greifen, Knie und Wurf aus dem Griff
  spott: Z(1, [[0, P_RUHE], [.15, {rv: -.15, arv: .9, ars: .3, alv: .1}], [.3, {rv: -.15, arv: 1.4, ars: .1}], [.45, {rv: -.15, arv: .9, ars: .3}], [.6, {rv: -.15, arv: 1.4, ars: .1}], [.8, {alv: .4, als: 2.4, arv: .4, ars: 2.4}], [.98, P_STAND]], {kette: .95, spott: .7}),
  aufheben: Z(.35, [[0, P_STAND], [.15, {rv: .9, alv: 1.4, arv: 1.4, blv: .8, brv: .8}], [.33, P_TRAGEN]], {kette: .34, ducken: [[0, .3, .4]], aufheben: .15}),
  knie: Z(.4, [[0, P_GREIF], [.1, {rv: .25, alv: 1.3, arv: 1.3, als: -.2, ars: -.2, brv: 1.7}], [.2, {rv: .25, alv: 1.3, arv: 1.3, brv: 1.7}], [.38, P_GREIF]], {kette: .3, griffTreffer: {t: .1, schaden: 8, text: "KNIE!"}, ton: "hart"}),
  werfen: Z(.6, [[0, P_GREIF], [.18, {rv: -.2, rd: -1.2, alv: 1.6, arv: 1.6, als: .4, ars: .4}], [.32, {rv: .3, rd: 1.1, alv: 1.4, arv: 1.4, als: -.3, ars: -.3}], [.58, P_STAND]], {kette: .45, griffWurf: .3, ton: "wusch"})
};
const LEICHT = new Set([PL.l1, PL.l2, PL.l3, PL.l4, PL.l5, PL.w1, PL.w2, PL.d1, PL.d2, PL.d3]);
// Gegner-Angriffe (mit Ausholphase, damit man reagieren kann)
const GA = {
  jab: Z(.62, [[0, P_STAND], [.28, {rv: -.05, rd: .4, alv: .3, als: .3, arv: 1.0}], [.36, {rv: .15, rd: -.5, alv: 1.6, arv: 1.0}], [.46, {rv: .15, rd: -.5, alv: 1.6, arv: 1.0}], [.6, P_STAND]], {treffer: [{t0: .34, t1: .42, reich: 1.6, winkel: .45, schaden: 6, stoss: 1.5, stun: .35}], vor: [[.28, .38, .5]]}),
  haken: Z(.9, [[0, P_STAND], [.45, {rv: -.15, rd: -1.0, arv: -.4, ars: 1.0, alv: .9}], [.56, {rv: .25, rd: .9, arv: 1.5, ars: -.3, alv: .4, blv: -.3, brv: .4}], [.68, {rv: .25, rd: .9, arv: 1.5, ars: -.3, alv: .4}], [.88, P_STAND]], {treffer: [{t0: .52, t1: .62, reich: 1.8, winkel: .3, schaden: 12, stoss: 4, stun: .6, schwer: true}], vor: [[.45, .58, .7]]}),
  tritt: Z(.8, [[0, P_STAND], [.38, {rv: -.2, brv: .8, alv: .9, arv: .9, blv: .1}], [.48, {rv: -.25, brv: 1.55, alv: .6, als: .5, arv: .6, ars: .5}], [.6, {rv: -.25, brv: 1.55, alv: .6, arv: .6}], [.78, P_STAND]], {treffer: [{t0: .45, t1: .56, reich: 1.9, winkel: .4, schaden: 10, stoss: 3.5, stun: .5}], vor: [[.38, .5, .5]]}),
  kopf: Z(.85, [[0, P_STAND], [.42, {rv: -.45, alv: .6, als: .6, arv: .6, ars: .6}], [.52, {rv: .55, alv: .4, als: .8, arv: .4, ars: .8, blv: .4, brv: -.3}], [.64, {rv: .55, alv: .4, arv: .4}], [.83, P_STAND]], {treffer: [{t0: .5, t1: .58, reich: 1.6, winkel: .45, schaden: 11, stoss: 3, stun: .6, schwer: true}], vor: [[.42, .55, .9]]}),
  kratz: Z(.9, [[0, P_STAND], [.3, {rv: -.1, alv: 2.4, arv: 2.4, als: .3, ars: .3}], [.38, {rv: .3, alv: 1.4, arv: 1.0}], [.46, {rv: .3, alv: 1.0, arv: 1.4}], [.54, {rv: .3, alv: 1.4, arv: 1.0}], [.62, {rv: .3, alv: 1.0, arv: 1.4}], [.88, P_STAND]], {treffer: [{t0: .36, t1: .64, reich: 1.6, winkel: .4, schaden: 3, stoss: .5, stun: .3, alle: .08}], vor: [[.3, .6, .8]]}),
  sprung: Z(1, [[0, P_STAND], [.4, {rv: .4, alv: 2.2, arv: 2.2, blv: .7, brv: .7}], [.6, {rv: .6, alv: 1.6, arv: 1.6, blv: -.3, brv: -.3}], [.98, P_STAND]], {treffer: [{t0: .5, t1: .66, reich: 1.7, winkel: .4, schaden: 10, stoss: 3, stun: .6, schwer: true}], vor: [[.4, .66, 3.2]], huepf: [[.4, .66, 1]]}),
  tasche: Z(.85, [[0, P_STAND], [.4, {rv: -.1, rd: -.9, arv: .8, ars: 1.4}], [.52, {rv: .2, rd: .9, arv: 1.3, ars: -.4}], [.64, {rv: .2, rd: .9, arv: 1.3, ars: -.4}], [.83, P_STAND]], {treffer: [{t0: .48, t1: .58, reich: 1.8, winkel: .2, schaden: 8, stoss: 2.5, stun: .45}], vor: [[.4, .52, .4]]}),
  buch: Z(.85, [[0, P_STAND], [.42, {rv: -.25, arv: 2.9, ars: .1, alv: .8}], [.54, {rv: .35, arv: 1.2, alv: .6}], [.64, {rv: .35, arv: 1.2}], [.83, P_STAND]], {treffer: [{t0: .5, t1: .6, reich: 1.7, winkel: .45, schaden: 9, stoss: 2.5, stun: .5}], vor: [[.42, .54, .4]]}),
  dreh: Z(1, [[0, P_STAND], [.38, {rv: -.15, rs: .3, brs: 1.4, alv: .7, als: .9, arv: .5, ars: .9}], [.75, {rv: -.15, rs: .3, brs: 1.4, alv: .7, als: .9, arv: .5, ars: .9}], [.98, P_STAND]], {treffer: [{t0: .45, t1: .72, reich: 2.2, winkel: -1, schaden: 12, stoss: 6, stun: .7, nieder: true, schwer: true}], dreh: [.38, .74, Math.PI * 2]}),
  rammen: Z(1.25, [[0, P_STAND], [.5, {rv: .55, alv: .4, arv: .4, als: .5, ars: .5, blv: .4, brv: -.4}], [1.05, {rv: .55, alv: .4, arv: .4, als: .5, ars: .5, blv: -.4, brv: .4}], [1.23, P_STAND]], {treffer: [{t0: .55, t1: 1.05, reich: 1.7, winkel: .5, schaden: 18, stoss: 9, stun: 1, nieder: true, schwer: true, unblockbar: true}], vor: [[.5, 1.05, 7]], rennen: true}),
  griff: Z(1.1, [[0, P_STAND], [.45, {rv: .2, alv: 1.4, arv: 1.4, als: .5, ars: .5}], [.6, {rv: .35, alv: 1.5, arv: 1.5, als: -.25, ars: -.25}], [.75, {rv: .35, alv: 1.5, arv: 1.5}], [1.08, P_STAND]], {treffer: [{t0: .55, t1: .68, reich: 1.5, winkel: .5, schaden: 22, stoss: 5, hoch: 5, stun: 1, nieder: true, schwer: true, unblockbar: true}], vor: [[.45, .62, .8]]}),
  stampf: Z(1.15, [[0, P_STAND], [.55, {rv: -.2, alv: 2.8, arv: 2.8, als: .3, ars: .3, brv: 1.3}], [.7, {rv: .45, alv: .9, arv: .9, als: .4, ars: .4, blv: .5}], [.9, {rv: .45, alv: .9, arv: .9}], [1.13, P_STAND]], {treffer: [{t0: .7, t1: .78, reich: 4, winkel: -1, schaden: 16, stoss: 6, hoch: 3, stun: 1, nieder: true, schwer: true}], huepf: [[.2, .68, .6]], beben: .7}),
  spott: Z(1, [[0, P_STAND], [.2, {rv: -.2, arv: 1.0, ars: .5}], [.4, {rv: -.2, arv: 1.5, ars: .2}], [.6, {rv: -.2, arv: 1.0, ars: .5}], [.98, P_STAND]], {})
};
// Gegnertypen
const TYPEN = {
  punk: {hp: 90, kraft: 1, tempo: 3.3, aggro: .9, block: .12, zuege: ["jab", "jab", "tritt", "haken"], anf: "Punk-Anführer", ruf: ["Oi! Katze!", "Anarchie, du Fellknäuel!", "Komm her!"]},
  metal: {hp: 125, kraft: 1.25, tempo: 2.8, aggro: .7, block: .25, zuege: ["haken", "kopf", "jab"], anf: "Metal-Anführer", ruf: ["Hörner hoch!", "Ich zeig dir Moshpit!", "LAUTER!"]},
  glatze: {hp: 110, kraft: 1.2, tempo: 3.4, aggro: 1, block: .18, zuege: ["tritt", "haken", "jab", "tritt"], anf: "Anführer der Glatzen", ruf: ["Ey!", "Was guckst du?", "Komm doch!"]},
  jura: {hp: 75, kraft: .85, tempo: 3, aggro: .6, block: .35, zuege: ["buch", "jab"], anf: "Vorsitzender der Jura-Fachschaft", ruf: ["Das ist Körperverletzung!", "Mein Vater ist Anwalt!", "Einspruch!"]},
  pirat: {hp: 100, kraft: 1.1, tempo: 2.7, aggro: .8, block: .2, zuege: ["tritt", "dreh", "jab"], anf: "Piraten-Maat", ruf: ["Arrr!", "Entert die Katze!", "Für den Stocherkahn!"]},
  furry: {hp: 85, kraft: .9, tempo: 3.7, aggro: .9, block: .1, zuege: ["kratz", "sprung"], anf: "Rudelführer", ruf: ["Awoo!", "UwU, jetzt gibt's Haue!", "*knurrt*"]},
  emo: {hp: 60, kraft: .7, tempo: 3, aggro: .45, block: .1, zuege: ["jab", "tasche"], anf: "Emo-Anführer", ruf: ["Niemand versteht mich!", "Lass mich!", "*schnüff*"], flieht: true},
  lehramt: {hp: 60, kraft: .7, tempo: 3, aggro: .5, block: .2, zuege: ["tasche", "jab"], anf: "Fachschaftssprecherin", ruf: ["Das melde ich!", "Nicht mit mir!", "Hey!"], flieht: true}
};
const FEINDLICH = ["punk", "metal", "glatze", "pirat", "jura", "furry"];
const GRUPPEN = {punk: "PUNKS VOM NECKARUFER", metal: "METAL-FANS", glatze: "DIE GLATZEN-GANG", pirat: "PIRATEN DES NECKARS", jura: "JURA-FACHSCHAFT", furry: "DAS RUDEL", emo: "EMO-CLIQUE", lehramt: "LEHRAMTS-GRUPPE"};
// Bosse an Wahrzeichen
const BOSSE = [
  {id: "pirat", typ: "pirat", name: "Kapitän Holzbein", titel: "Schrecken des Neckars", ort: "Hölderlinturm", hp: 560, kraft: 1.45, tempo: 3.1, zuege: ["dreh", "tritt", "rammen", "jab", "griff"], helfer: 2, lohn: 4000},
  {id: "metal", typ: "metal", name: "Metal-Mike", titel: "König des Moshpits", ort: "Clubhaus", hp: 650, kraft: 1.55, tempo: 2.9, zuege: ["haken", "kopf", "stampf", "rammen"], helfer: 2, lohn: 4500},
  {id: "jura", typ: "jura", name: "Dr. jur. von Knallhausen", titel: "Präsident der Jura-Bruderschaft", ort: "Neue Aula", hp: 500, kraft: 1.35, tempo: 3.3, zuege: ["buch", "jab", "griff", "rammen"], helfer: 3, lohn: 3500},
  {id: "glatze", typ: "glatze", name: "Der Bomberjacken-Boss", titel: "Herr über den Sternplatz", ort: "Sternplatz", hp: 700, kraft: 1.6, tempo: 3.4, zuege: ["tritt", "haken", "rammen", "griff", "stampf"], helfer: 3, lohn: 5000}
];
const STILE = {
  kater: {name: "Straßenkater", icon: "🐈", taste: "HOCH", skill: null, tempo: 1, farbe: "#ffe14d"},
  wirbel: {name: "Wirbelwind", icon: "🌪️", taste: "LINKS", skill: "w_frei", tempo: 1.18, farbe: "#4fb0ff"},
  dick: {name: "Dicker Kater", icon: "🐾", taste: "RECHTS", skill: "d_frei", tempo: .82, farbe: "#ff2e88"}
};
const HEAT_AKTIONEN = {
  konter: {name: "Konterkrallen", skill: "s_konter"}, schleuder: {name: "Schwanzschleuder", skill: "s_schleuder"}, hammer: {name: "Mülleimer-Hammer", skill: "d_hammer"},
  wirbel: {name: "Fellwirbel", skill: "w_wirbel"}, stampf: {name: "Pfotenstampfer", skill: null}, wand: {name: "Wandklatscher", skill: "s_wand"}, gnade: {name: "Gnadenpfote", skill: null}
};

// ---------- Spielfigur ----------
const S = {x: 0, y: 0, z: 0, th: 0, vx: 0, vz: 0, hp: 100, hpMax: 100, heat: 0, stil: "kater", zustand: "frei", zt: 0, zug: null, komboN: 0, letzterSchlag: -9, pose: poseKopie(P_RUHE),
  lauf: 0, stun: 0, unverw: 0, objekt: null, griff: null, neunLeben: true, ausweichN: 0, perfektT: 0, konterT: 0, kv: 0, flug: 0, kvy: 0, ky: 0};
K.spieler = S;
function maxLeben() { return Math.round(100 * (1 + (hat("k_leben1") ? .2 : 0) + (hat("k_leben2") ? .2 : 0) + (hat("k_leben3") ? .25 : 0))); }
function maxHeat() { return 200 + (hat("k_heat1") ? 100 : 0) + (hat("k_heat2") ? 100 : 0); }
function kraft() { return (1 + (hat("k_kraft1") ? .12 : 0) + (hat("k_kraft2") ? .12 : 0) + (hat("k_kraft3") ? .15 : 0)) * (heatModus() ? 1.2 : 1); }
const heatModus = () => S.heat >= maxHeat() - .5;
function katzeKaempferBauen(skin) {
  const Sk = SKINS[skin === "volvo" ? "standard" : skin] || SKINS.standard, b = new Bau(), F = Sk.FELL[0], F2 = Sk.FELL[2] || F, W2 = Sk.WEISS[0], ST = Sk.STREIF, breit = Sk.dick ? .8 : .62;
  // Beine
  for (const s of [-1, 1]) { b.gelenk(s < 0 ? 3 : 4, s * .15, .62, 0); b.box(.21, .52, .25, F2, s * .15, .37, 0).box(.27, .14, .36, W2, s * .15, .07, -.05); }
  b.gelenk(0);
  // Rumpf mit hellem Bauch und Streifen
  b.box(breit, .64, .44, F, 0, .95, 0).box(breit * .62, .44, .05, W2, 0, .92, -.225);
  if (Sk.streifen) for (let i = 0; i < 3; i++) b.box(breit + .02, .06, .2, ST, 0, .78 + i * .17, .14, 0, false);
  if (Sk.punkte) for (const [x, y] of [[-.18, 1.05], [.2, .85], [.05, 1.15]]) b.box(.16, .14, .02, Sk.PUNKT[0], x, y, .23, 0, false);
  if (Sk.flecken) for (const [x, y] of [[-.2, .9], [.15, 1.1]]) b.box(.18, .16, .02, Sk.FLECK[0], x, y, .23, 0, false);
  // Schwanz nach oben gebogen
  b.teil(new T.BoxGeometry(.12, .12, .4), F, 0, .9, .38, 0, -.5, 0).teil(new T.BoxGeometry(.12, .12, .34), F, 0, 1.12, .58, 0, -1.2, 0).teil(new T.BoxGeometry(.13, .13, .14), Sk.streifen ? ST : W2, 0, 1.3, .65, 0, -1.4, 0);
  // Arme mit weißen Pfoten
  for (const s of [-1, 1]) { b.gelenk(s < 0 ? 1 : 2, s * (breit / 2 + .1), 1.2, 0); b.box(.18, .5, .19, F2, s * (breit / 2 + .1), .97, 0).box(.21, .19, .21, W2, s * (breit / 2 + .1), .66, 0); }
  b.gelenk(0);
  // Kopf: Schnauze, Nase, Augen, Ohren, Schnurrhaare, rotes Stirnband
  const kopfB = Sk.maehne ? .74 : .62;
  if (Sk.maehne) b.box(.86, .66, .5, Sk.KOPF?.[1] || F, 0, 1.55, .06);
  b.box(kopfB, .5, .52, Sk.KOPF?.[0] || F, 0, 1.56, 0).box(.32, .18, .1, W2, 0, 1.46, -.27).box(.09, .07, .06, Sk.NASE, 0, 1.52, -.33, 0, false);
  for (const s of [-1, 1]) {
    b.box(.12, .11, .03, Sk.AUGE, s * .15, 1.62, -.265, 0, false).box(.05, .09, .035, "#141018", s * .15, 1.615, -.275, 0, false).box(.03, .03, .035, "#ffffff", s * .13, 1.65, -.28, 0, false);
    b.teil(new T.ConeGeometry(.14, .26, 4).rotateY(Math.PI / 4), Sk.KOPF?.[0] || F, s * .2, 1.92, 0).teil(new T.ConeGeometry(.08, .16, 4).rotateY(Math.PI / 4), Sk.ROSA, s * .2, 1.9, -.05, 0, 0, 0, false);
    for (const dy of [-.03, .03]) b.box(.28, .015, .015, "#f6f2ea", s * .3, 1.47 + dy, -.27, 0, false);
  }
  b.box(kopfB + .04, .09, .56, "#d62828", 0, 1.72, 0).box(.08, .22, .05, "#d62828", .06, 1.62, .31, 0, false).box(.08, .18, .05, "#b51f1f", -.04, 1.6, .31, 0, false);
  const g = b.kampfFigur(.03, .62); g.scale.setScalar(1.15); schattenWerfen(g);
  return g;
}

// ---------- HUD und Menüs ----------
let hud = null, menueEl = null;
const el = (tag, cls, html = "") => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; return e; };
function hudBauen() {
  if (hud) return;
  hud = el("div", "kampf-hud"); hud.id = "kampfHud";
  hud.innerHTML = `<div class="kh-spieler"><div class="kh-name"><b id="khName">KATZE</b><span id="khStil"></span></div><div class="kh-leben"><i id="khLeben"></i><em id="khLebenWeg"></em></div><div class="kh-heat" id="khHeat"></div><div class="kh-geld" id="khGeld">0 €</div></div>
    <div class="kh-stile" id="khStile"></div>
    <div class="kh-ziel" id="khZiel" hidden><b id="khZName"></b><small id="khZTitel"></small><div class="kh-zleben"><i id="khZLeben"></i><em id="khZLebenWeg"></em></div></div>
    <div class="kh-leisten" id="khLeisten"></div><div class="kh-texte" id="khTexte"></div><div class="kh-prompt" id="khPrompt" hidden></div>
    <div class="kh-banner" id="khBanner"></div><div class="kh-hilfe" id="khHilfe"></div><div class="kh-heatname" id="khHeatName"></div>`;
  document.body.appendChild(hud);
  menueEl = el("div", "vr-menue kampf-menue"); menueEl.id = "kampfMenue"; menueEl.hidden = true; document.body.appendChild(menueEl);
  menueEl.addEventListener("click", e => {
    const b = e.target.closest("[data-k]"); if (!b) return;
    const a = b.dataset.k;
    if (a === "zu") K.menueZurueck();
    else if (a === "ast") { menueAst = b.dataset.ast; menueZeigenK("skills"); }
    else if (a === "skill") skillWaehlen(b.dataset.id, true, e.detail === 0);   // detail 0 = Controller/Tastatur: sofort lernen
    else if (a === "kaufen") skillKaufen(menueAuswahl);
    else if (a === "hilfe") menueZeigenK("hilfe");
    else if (a === "skills") menueZeigenK("skills");
  });
  menueEl.addEventListener("padfokus", e => { const b = e.target.closest("[data-k=skill]"); if (b) skillWaehlen(b.dataset.id, false); });
  menueEl.addEventListener("mouseover", e => { if (PAD.aktiv) return; const b = e.target.closest("[data-k=skill]"); if (b) skillWaehlen(b.dataset.id, false); });
  menueEl.addEventListener("padreiter", e => { const l = Object.keys(AESTE), i = (l.indexOf(menueAst) + e.detail + l.length) % l.length; menueAst = l[i]; menueZeigenK("skills"); });
}
let menueArt = "", menueAst = "koerper", menueAuswahl = null, ausPause = false;
K.menue = art => {
  hudBauen(); ausPause = vr.zustand === "pause";
  if (vr.zustand === "spiel") { vr.zustand = "pause"; ton.ctx?.suspend?.(); }
  menueZeigenK(art);
};
K.menueZurueck = () => {
  menueEl.hidden = true; menueArt = "";
  if (ausPause) { const b = $("#vrMenue .vr-los"); b?.focus(); } else { pause(false); }
};
function menueZeigenK(art) {
  menueArt = art; menueEl.hidden = false;
  if (art === "hilfe") {
    const z = (k, t, tast) => `<li>${taste(k, tast)}<span>${t}</span></li>`;
    menueEl.innerHTML = `<div class="vr-karte-box kampf-hilfe"><h2>STEUERUNG<span>ZU FUSS</span></h2>
      <ul class="kh-steuer">${z("X", "Leichter Angriff – mehrmals drücken für Kombos")}${z("Y", "Schwerer Angriff – nach Schlägen ein Finisher (gedrückt halten: Ladeschlag)")}${z("A", PAD.aktiv ? "Ausweichen in Stick-Richtung" : "Ausweichen in Laufrichtung")}${z("B", "Greifen · Gegenstand aufheben")}
      ${z("LB", "Blocken (gedrückt halten)")}${z("RB", "Ziel wechseln")}${z("RT", "Heat-Aktion, wenn das Symbol erscheint")}${z("HOCH", "Stil: Straßenkater")}${z("LINKS", "Stil: Wirbelwind")}${z("RECHTS", "Stil: Dicker Kater")}${z("RUNTER", "Spotten")}
      ${z("Y", "Neben dem Volvo: einsteigen (im Auto: aussteigen)", "F")}${z("BACK", "Skilltree")}${z("START", "Pause")}</ul>
      <p class="vr-klein">${PAD.aktiv ? "Bewegen mit dem linken Stick, Kamera mit dem rechten Stick." : "Bewegen mit <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>, Kamera mit den Pfeiltasten. Am meisten Spaß macht es mit Controller – einfach anschließen und einen Knopf drücken."}</p>
      <p class="vr-klein">Im Griff: ${taste("X")} Knie · ${taste("Y")} Wurf. Mit Gegenstand: ${taste("X")} zuschlagen · ${taste("Y")} werfen. Perfektes Ausweichen (kurz bevor ein Schlag trifft) verlangsamt die Zeit.</p>
      <div class="vr-knoepfe"><button type="button" class="vr-los" data-k="skills">🥊 Skilltree</button><button type="button" class="vr-grau" data-k="zu">Zurück (${taste("B", "Esc")})</button></div></div>`;
    return;
  }
  const ast = AESTE[menueAst], liste = SKILLS.filter(s => s.ast === menueAst), spalten = Math.max(...liste.map(s => s.pos[0])) + 1, reihen = Math.max(...liste.map(s => s.pos[1])) + 1;
  const linien = [];
  for (const s of liste) for (const v of s.v || []) { const q = SKILL[v]; if (q.ast !== menueAst) continue; linien.push(`<line x1="${q.pos[0] + .5}" y1="${q.pos[1] + .5}" x2="${s.pos[0] + .5}" y2="${s.pos[1] + .5}" class="${hat(v) ? "an" : ""}"/>`); }
  const knoten = liste.map(s => { const st = hat(s.id) ? "gekauft" : skillKaufbar(s) ? (daten.geld >= s.k ? "kaufbar" : "zuteuer") : "gesperrt";
    return `<button type="button" class="kh-knoten ${st}${menueAuswahl === s.id ? " an" : ""}" data-k="skill" data-id="${s.id}" data-pad style="grid-column:${s.pos[0] + 1};grid-row:${s.pos[1] + 1}"><i>${st === "gekauft" ? "✔" : st === "gesperrt" ? "🔒" : ast.icon}</i><b>${esc(s.n)}</b><small>${st === "gekauft" ? "gelernt" : s.k.toLocaleString("de-DE") + " €"}</small></button>`; }).join("");
  menueEl.innerHTML = `<div class="vr-karte-box kampf-skills" style="--astfarbe:${ast.farbe}"><h2>FÄHIGKEITEN<span>${esc(ast.name.toUpperCase())}</span></h2>
    <div class="kh-reiter">${taste("LB")}${Object.entries(AESTE).map(([k, a]) => `<button type="button" data-k="ast" data-ast="${k}" class="${k === menueAst ? "an" : ""}">${a.icon} ${esc(a.name)}</button>`).join("")}${taste("RB")}</div>
    <p class="vr-klein">${esc(ast.text)} <b class="kh-kasse">Kampfkasse: ${daten.geld.toLocaleString("de-DE")} €</b></p>
    <div class="kh-baum-rahmen"><div class="kh-baum" style="grid-template-columns:repeat(${spalten},minmax(0,1fr));grid-template-rows:repeat(${reihen},auto)"><svg class="kh-linien" viewBox="0 0 ${spalten} ${reihen}" preserveAspectRatio="none">${linien.join("")}</svg>${knoten}</div>
    <div class="kh-detail" id="khDetail"></div></div>
    <div class="vr-knoepfe"><button type="button" class="vr-grau" data-k="hilfe">🎮 Steuerung</button><button type="button" class="vr-grau" data-k="zu">Zurück (${taste("B", "Esc")})</button></div></div>`;
  skillWaehlen(menueAuswahl && SKILL[menueAuswahl]?.ast === menueAst ? menueAuswahl : liste[0].id, false);
  const f = menueEl.querySelector(`[data-id="${menueAuswahl}"]`); if (PAD.aktiv && f) { f.focus({preventScroll: true}); f.classList.add("pad-fokus"); }
}
function skillWaehlen(id, klick, sofort = false) {
  const s = SKILL[id]; if (!s) return;
  if (klick && (menueAuswahl === id || sofort) && skillKaufbar(s) && daten.geld >= s.k) { menueAuswahl = id; skillKaufen(id); return; }
  if (klick && sofort && !hat(id)) tonEffekt("crash", 6);   // noch gesperrt oder zu teuer
  menueAuswahl = id; menueEl.querySelectorAll(".kh-knoten").forEach(b => b.classList.toggle("an", b.dataset.id === id));
  const d = menueEl.querySelector("#khDetail"); if (!d) return;
  const st = hat(id) ? "Gelernt" : !skillKaufbar(s) ? "Gesperrt – erst " + (s.v || []).filter(v => !hat(v)).map(v => SKILL[v].n).join(" und ") + " lernen" : daten.geld >= s.k ? "Bereit zum Lernen" : `Noch ${(s.k - daten.geld).toLocaleString("de-DE")} € sparen`;
  d.innerHTML = `<h3>${esc(s.n)}</h3><p>${esc(s.t)}</p><p class="kh-preis">${hat(id) ? "✔" : s.k.toLocaleString("de-DE") + " €"}</p><p class="vr-klein">${esc(st)}</p>${!hat(id) && skillKaufbar(s) ? `<button type="button" class="vr-los" data-k="kaufen" ${daten.geld >= s.k ? "" : "disabled"}>Lernen ${PAD.aktiv ? taste("A") : ""}</button>` : ""}`;
}
function skillKaufen(id) {
  const s = SKILL[id]; if (!s || !skillKaufbar(s) || daten.geld < s.k) { tonEffekt("crash", 8); return; }
  daten.geld -= s.k; daten.skills[id] = true; speichern(); tonEffekt("kasse"); tonEffekt("kraft"); padRumpeln(.4, .6, 160);
  if (id === "k_leben1" || id === "k_leben2" || id === "k_leben3") { const alt = S.hpMax; S.hpMax = maxLeben(); S.hp += S.hpMax - alt; }
  menueZeigenK("skills"); const b = menueEl.querySelector(`[data-id="${id}"]`); b?.classList.add("frisch"); if (PAD.aktiv && b) { b.focus({preventScroll: true}); b.classList.add("pad-fokus"); }
}
// Banner (Kampfbeginn, Boss, Sieg, K.O.)
let bannerT = 0;
function banner(gross, klein = "", art = "") {
  const b = $("#khBanner"); b.className = "kh-banner " + art; b.innerHTML = `<b>${gross}</b>${klein ? `<small>${klein}</small>` : ""}`; void b.offsetWidth; b.classList.add("an");
  clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove("an"), art === "boss" ? 2600 : 1800);
}
// Comic-Text an einer 3D-Position
function zuBild(x, y, z) { const v = (K.pv ??= new T.Vector3()).set(x, y, z).project(vr.kam); if (v.z > 1) return null; return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }
function comicText(text, x, y, z, art = "") {
  const p = zuBild(x, y, z); if (!p) return; const box = $("#khTexte"); if (box.children.length > 10) box.firstChild.remove();
  const e = el("b", "kh-comic " + art, esc(text)); e.style.left = p[0] + "px"; e.style.top = p[1] + "px"; e.style.setProperty("--dreh", (Math.random() * 24 - 12) + "deg"); box.appendChild(e);
  setTimeout(() => e.remove(), 900);
}

// ---------- Gegner ----------
const G = {liste: [], kampf: false, beute: 0, besiegt: 0, heatN: 0, schadenGenommen: 0, boss: null, zielI: 0, begegnungT: 40, tokens: 0};
K.gegner = G;
function gegnerNeu(typ, x, z, opt = {}) {
  const def = TYPEN[typ], boss = opt.boss, anf = opt.anfuehrer;
  const g = passantBauen(typ, true, opt.saat ?? null); const basis = (g.userData.basis || 1) * (boss ? 1.32 : anf ? 1.13 : 1); g.scale.setScalar(basis); g.position.set(x, bodenY(x, z), z); vr.szene.add(g);
  const hp = boss ? boss.hp : Math.round(def.hp * (anf ? 2.3 : 1) * (.9 + Math.random() * .2));
  const e = {typ, g, basis, x, z, y: bodenY(x, z), th: opt.th ?? 0, hp, hpMax: hp, zustand: opt.wartet ? "wartet" : "nah", zt: 0, zug: null, ztZug: 0, pose: poseKopie(P_STAND), stun: 0, vx: 0, vz: 0, vy: 0, ky: 0, flug: 0, liegt: 0,
    kraft: (boss ? boss.kraft : def.kraft) * (anf ? 1.3 : 1), tempo: boss ? boss.tempo : def.tempo, aggro: def.aggro * (anf ? 1.2 : 1), blockChance: def.block, zuege: boss ? boss.zuege : def.zuege, cd: 1 + Math.random() * 1.5,
    anfuehrer: !!anf, boss: boss || null, name: boss ? boss.name : anf ? def.anf : PASSANTEN[typ].name, titel: boss ? boss.titel : "", geld: boss ? boss.lohn : Math.round((anf ? 260 : 45) + Math.random() * (anf ? 160 : 70)),
    kreisDir: Math.random() < .5 ? 1 : -1, kreisT: 0, getroffenVon: new Set(), leiste: null, wut: 0, raserei: false, panzer: !!boss, lauf: 0, phase: Math.random() * 6};
  const lb = el("div", "kh-eleiste" + (boss ? " boss" : anf ? " anf" : ""), `<i></i>`); $("#khLeisten").appendChild(lb); e.leiste = lb;
  G.liste.push(e); return e;
}
function gegnerWeg(e) { entsorgen(e.g); e.leiste?.remove(); G.liste.splice(G.liste.indexOf(e), 1); }
function kampfBeginnen(art, titel) {
  if (G.kampf) return; G.kampf = true; G.beute = 0; G.besiegt = 0; G.heatN = 0; G.schadenGenommen = 0; S.neunLeben = true;
  for (const e of G.liste) if (e.zustand === "nah" || e.zustand === "wartet") { e.zustand = "kreisen"; e.zt = 0; }
  banner(art === "boss" ? "BOSS" : "STRASSENKAMPF!", titel, art); tonEffekt("kraft"); tonEffekt("boing", 20); padRumpeln(.6, .4, 250); vr.wackeln = .4;
  musikSpielen(true); if (musik.el) musik.el.volume = .6;
}
function kampfEnde(sieg) {
  if (!G.kampf) return; G.kampf = false; vr.fluchtVon = null;
  if (sieg) {
    const bonus = G.schadenGenommen < 1 ? Math.round(G.beute * .25) : 0, summe = G.beute + bonus;
    daten.geld += summe; daten.siege++; speichern(); tonEffekt("kasse"); setTimeout(() => tonEffekt("kasse"), 180);
    ergebnis(summe, bonus);
    if (G.boss) { daten.bosse[G.boss.id] = Date.now(); speichern(); const alle = BOSSE.every(b => daten.bosse[b.id]); if (alle && !lsGet("kampfBosseAlle", false)) { lsSet("kampfBosseAlle", true); meldungZeigen("🏆 Erfolg: <b>Herr der Straßen</b> – alle Bosse von Tübingen besiegt!", "gruen"); } }
    if (!lsGet("kampfErsterSieg", false)) lsSet("kampfErsterSieg", true);
  }
  G.boss = null; G.bossE = null; S.hp = Math.min(S.hpMax, S.hp + S.hpMax * .15);
  if (musik.el) musik.el.volume = .45;
}
function ergebnis(summe, bonus) {
  const b = $("#khBanner"); b.className = "kh-banner sieg"; b.innerHTML = `<b>SIEG!</b><small>${G.besiegt} Gegner · <em>+${summe.toLocaleString("de-DE")} €</em>${bonus ? ` · Ohne Kratzer +25 %` : ""}${G.heatN ? ` · ${G.heatN}× Heat` : ""}</small>`;
  void b.offsetWidth; b.classList.add("an"); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove("an"), 3000);
}
// Begegnungen: Gruppen tauchen außer Sicht auf und kommen auf dich zu
function gruppeSpawnen(typ, anzahl, anf) {
  const s = S; for (let v = 0; v < 14; v++) {
    const w = s.th + (Math.random() - .5) * 2.2, r = 26 + Math.random() * 12, px = s.x + Math.sin(w) * r, pz = s.z + Math.cos(w) * r;   // hinter der Katze
    if (!imFeld(px, pz, 20) || imBlick(px, pz, 60)) continue;
    const z0 = gehwegZiel(px, pz); if (!z0 || Math.abs(z0.fehler) > 9) continue;
    const bx = px + z0.ux * z0.fehler, bz = pz + z0.uz * z0.fehler; if (wasserBei(bx, bz) != null || hindernisBei(bx, bz, bodenY(bx, bz), .5)) continue;
    for (let i = 0; i < anzahl; i++) { const x = bx + (Math.random() - .5) * 3, z = bz + (Math.random() - .5) * 3; if (hindernisBei(x, z, bodenY(x, z), .4)) continue; gegnerNeu(typ, x, z, {anfuehrer: anf && i === 0}); }
    return G.liste.length > 0;
  }
  return false;
}
function passantenZuGegnern(p0) {
  const gruppe = vr.passanten.filter(p => p.typ === p0.typ && Math.hypot(p.x - p0.x, p.z - p0.z) < 7 && !PASSANTEN[p.typ].sitzt && !p.weg);
  for (const p of gruppe) { const e = gegnerNeu(p.typ, p.x, p.z, {saat: p.g.userData.saat, th: p.th}); e.zustand = "kreisen"; entsorgen(p.g); vr.passanten.splice(vr.passanten.indexOf(p), 1); }
  return gruppe.length;
}
function bossPunkt(b) {
  const o = W.orte[b.ort]; if (!o) return null;
  for (let r = 6; r < 60; r += 3) for (let i = 0; i < 16; i++) { const w = i / 16 * Math.PI * 2, x = o[0] + Math.cos(w) * r, z = o[1] + Math.sin(w) * r; const n = naechsteStrasse(x, z); if (!n.s || n.rand < 1 || n.rand > 6 || wasserBei(x, z) != null || hindernisBei(x, z, bodenY(x, z), 1.5)) continue; return [x, z]; }
  return null;
}
K.bossOrte = () => { for (const b of BOSSE) if (!("p" in b)) b.p = bossPunkt(b); return BOSSE.filter(b => b.p); };
function bossWecken(b) {
  const [x, z] = b.p, e = gegnerNeu(b.typ, x, z, {boss: b, wartet: true, th: Math.atan2(-(S.x - x), -(S.z - z))});
  for (let i = 0; i < b.helfer; i++) { const w = i / b.helfer * Math.PI * 2, hx = x + Math.cos(w) * 3, hz = z + Math.sin(w) * 3; if (!hindernisBei(hx, hz, bodenY(hx, hz), .4)) gegnerNeu(b.typ, hx, hz, {wartet: true}); }
  G.boss = b; G.bossE = e; return e;
}

// ---------- Eingabe zu Fuß ----------
const EIN = {alt: new Set()};
function eingabe() {
  const t = c => tasten.has(c), dr = c => tasten.has(c) && !EIN.alt.has(c), ax = PAD.achsen;
  const kx = (t("KeyD") ? 1 : 0) - (t("KeyA") ? 1 : 0), kz = (t("KeyS") ? 1 : 0) - (t("KeyW") ? 1 : 0);
  const e = {
    mx: kx || ax[0], mz: kz || ax[1], kx: ax[2] + ((t("ArrowRight") ? 1 : 0) - (t("ArrowLeft") ? 1 : 0)), ky: ax[3] + ((t("ArrowDown") ? 1 : 0) - (t("ArrowUp") ? 1 : 0)),
    leicht: padDruck(KN.X) || dr("KeyJ"), schwer: padDruck(KN.Y) || dr("KeyK"), schwerHalt: padHalt(KN.Y) || t("KeyK"), schwerLos: (PAD.alt[KN.Y] && !PAD.jetzt[KN.Y]) || (EIN.alt.has("KeyK") && !t("KeyK")),
    ausweichen: padDruck(KN.A) || dr("Space"), greifen: padDruck(KN.B) || dr("KeyE"), block: padHalt(KN.LB) || t("ShiftLeft") || t("ShiftRight"), blockDruck: padDruck(KN.LB) || dr("ShiftLeft") || dr("ShiftRight"),
    ziel: padDruck(KN.RB) || dr("Tab"), heat: padDruck(KN.RT) || dr("KeyQ"), stil1: padDruck(KN.HOCH) || dr("Digit1"), stil2: padDruck(KN.LINKS) || dr("Digit2"), stil3: padDruck(KN.RECHTS) || dr("Digit3"),
    spott: padDruck(KN.RUNTER) || dr("Digit4"), skills: padDruck(KN.BACK) || dr("KeyB"), pause: padDruck(KN.START), einsteigen: padDruck(KN.Y) || dr("KeyF") || dr("KeyK")
  };
  EIN.alt = new Set(tasten);
  const l = Math.hypot(e.mx, e.mz); if (l > 1) { e.mx /= l; e.mz /= l; } e.mag = Math.min(1, l);
  if (!PAD.gp || (kx || kz)) e.mag = l > 0 ? 1 : 0;   // Tastatur: immer laufen
  return e;
}
// Puffer: ein Druck kurz vor dem Kombo-Fenster zählt noch (wie in Yakuza)
const PUFFER = {leicht: -9, schwer: -9, ausweichen: -9, greifen: -9};

// ---------- Hilfen ----------
function bewegen(o, dx, dz, r = .38) {
  const nx = o.x + dx, nz = o.z + dz, frei = (x, z) => imFeld(x, z, 8) && wasserBei(x, z) == null && !hindernisBei(x, z, bodenY(x, z), r);
  if (frei(nx, nz)) { o.x = nx; o.z = nz; return true; }
  if (frei(nx, o.z)) { o.x = nx; return false; }
  if (frei(o.x, nz)) { o.z = nz; return false; }
  return false;
}
function amWand(x, z, r = 2.4) {   // nächste Hauswand innerhalb r: Richtung zur Wand
  for (const c of kollNahe(x, z)) { if (c >= 1e6) continue; const b = KOLL.boxen[c]; if (b.wand == null) continue; const dx = x - b.x, dz = z - b.z, lx = dx * b.ax + dz * b.az, lz = dx * b.bx + dz * b.bz;
    const qx = kl(lx, -b.hx, b.hx), qz = kl(lz, -b.hz, b.hz), wx = b.x + b.ax * qx + b.bx * qz, wz = b.z + b.az * qx + b.bz * qz, d = Math.hypot(x - wx, z - wz); if (d < r && d > .05) return {x: wx, z: wz, nx: (x - wx) / d, nz: (z - wz) / d, d}; }
  return null;
}
const lebend = e => e.zustand !== "ko" && e.zustand !== "weg";
function zielWaehlen(rx = null, rz = null, max = 4.5) {
  let best = null, bw = 1e9; const fx = rx ?? -Math.sin(S.th), fz = rz ?? -Math.cos(S.th);
  for (const e of G.liste) { if (!lebend(e) || e.zustand === "wartet") continue; const dx = e.x - S.x, dz = e.z - S.z, d = Math.hypot(dx, dz); if (d > max) continue; const c = (dx * fx + dz * fz) / (d || 1); const w = d - c * 2.2 + (e === K.ziel ? -.8 : 0); if (w < bw) { bw = w; best = e; } }
  return best;
}
function heatDazu(n) { S.heat = kl(S.heat + n * (n > 0 && hat("k_glut") ? 1.35 : 1), 0, maxHeat()); }
function schatten(n = 1) { K.stopp = Math.max(K.stopp || 0, n); }

// ---------- Treffer ----------
function trefferAufGegner(e, h, ri) {
  if (!lebend(e) || e.unverw > 0) return false;
  if (e.zustand === "wartet") { e.zustand = "kreisen"; kampfBeginnen(G.boss && e.boss ? "boss" : "", G.boss ? `${G.boss.name} – ${G.boss.titel}` : GRUPPEN[e.typ]); }
  let dmg = h.schaden * kraft() * (h.objekt && S.stil === "dick" ? 1.25 : 1), stark = h.schwer || h.nieder || h.hoch;
  const fx = ri?.[0] ?? -Math.sin(S.th), fz = ri?.[1] ?? -Math.cos(S.th);
  if (e.zustand === "block" && !h.durch && !(stark && Math.random() < .7)) {   // Deckung: kaum Schaden
    dmg *= .15; e.hp -= dmg; e.zt = 0; tonEffekt("klong"); comicText("BLOCK", e.x, e.y + 2, e.z, "block"); staubPuff(e.x + fx * -.4, e.y + 1.3, e.z + fz * -.4, 3, "#ffffff", .4, 2); schatten(.035);
    if (stark) { e.zustand = "getroffen"; e.stun = .7; comicText("DECKUNG WEG!", e.x, e.y + 2.4, e.z, "gross"); }
    return true;
  }
  if (e.panzer && (e.zustand === "angriff") && !stark) { dmg *= .6; e.hp -= dmg; tonEffekt("schlag"); comicText(h.text || "PAFF", e.x, e.y + 2, e.z); staubPuff(e.x, e.y + 1.3, e.z, 3, "#fff6a0", .5, 3); schatten(.04); heatDazu(3); pruefeKO(e, h, fx, fz); return true; }
  e.hp -= dmg; heatDazu(stark ? 9 : 4); G.treffer = (G.treffer || 0) + 1;
  tonEffekt(stark ? "hart" : "schlag", stark ? 20 : 8); comicText(h.text || "PAFF!", e.x, e.y + 1.9 + Math.random() * .4, e.z, stark ? "gross" : "");
  staubPuff(e.x - fx * .3, e.y + 1.35, e.z - fz * .3, stark ? 8 : 4, stark ? "#fff3a0" : "#ffffff", stark ? .65 : .4, stark ? 5 : 3, 1);
  schatten(stark ? .11 : .055); vr.wackeln = Math.max(vr.wackeln || 0, stark ? .45 : .15); padRumpeln(stark ? .75 : .35, stark ? .5 : .25, stark ? 160 : 70);
  if (pruefeKO(e, h, fx, fz)) return true;
  if (e.boss && e.hp < e.hpMax * .5 && !e.raserei) { e.raserei = true; e.tempo *= 1.25; e.cd = .2; comicText("RASEREI!", e.x, e.y + 2.8, e.z, "gross"); banner("RASEREI!", e.name + " wird wütend", "boss"); }
  const superArmor = e.panzer && !stark && e.zustand === "angriff";
  if (superArmor) return true;
  e.zug = null; e.vx = fx * (h.stoss || 1); e.vz = fz * (h.stoss || 1);
  if (h.hoch || h.nieder) { e.zustand = "fliegt"; e.vy = h.hoch || 3; e.flug = 0; e.zt = 0; e.nieder = true; e.th = Math.atan2(fx, fz); }
  else { e.zustand = "getroffen"; e.stun = Math.max(e.stun > 0 ? e.stun : 0, h.stun || .35); e.zt = 0; e.trefferPose = Math.random() < .5 ? P_TREFFER : P_TREFFER2; }
  return true;
}
function pruefeKO(e, h, fx, fz) {
  if (e.hp > 0) return false;
  e.hp = 0; e.zustand = "fliegt"; e.vy = Math.max(h.hoch || 0, 4.5); e.vx = fx * Math.max(4, h.stoss || 0); e.vz = fz * Math.max(4, h.stoss || 0); e.ko = true; e.zug = null; e.th = Math.atan2(fx, fz);
  tonEffekt("ko"); comicText(e.boss ? "BOSS BESIEGT!" : "K.O.!", e.x, e.y + 2.5, e.z, "ko"); schatten(e.boss ? .45 : .16); vr.wackeln = .7; padRumpeln(1, .7, e.boss ? 500 : 220);
  if (e.boss) K.zeitlupe = 1.2;
  return true;
}
function trefferAufSpieler(e, h) {
  if (S.zustand === "ko" || S.unverw > 0 || K.heat) return false;
  const dx = S.x - e.x, dz = S.z - e.z, d = Math.hypot(dx, dz) || 1, fx = dx / d, fz = dz / d;
  // perfektes Ausweichen: der Schlag geht ins Leere, die Zeit wird langsam
  if (S.zustand === "ausweichen" && S.zt < (hat("k_augen") ? .24 : .16)) {
    perfektAusgewichen(e); return false;
  }
  if (S.zustand === "ausweichen" && S.zt < .3) return false;
  let dmg = h.schaden * e.kraft * (hat("k_fell") ? .85 : 1) * (heatModus() ? .9 : 1);
  if (S.zug?.panzer && hat("d_panzer")) dmg *= .5;
  if (S.zustand === "block" && !h.unblockbar && (!h.schwer || hat("s_block"))) {
    const perfekt = S.zt < .18; dmg *= hat("s_block") ? 0 : .15; S.hp -= dmg; S.blockT = .2; tonEffekt("klong"); comicText(perfekt ? "KONTER-CHANCE!" : "BLOCK", S.x, S.y + 2.2, S.z, "block"); padRumpeln(.2, .5, 80);
    staubPuff(S.x + fx * -.5, S.y + 1.3, S.z + fz * -.5, 3, "#ffffff", .4, 2); S.x += fx * .25; S.z += fz * .25;
    if (perfekt) { S.konterT = 1.2; S.konterZiel = e; heatDazu(12); }
    return true;
  }
  if (S.zustand === "block" && h.schwer) { comicText("DECKUNG WEG!", S.x, S.y + 2.4, S.z, "gross"); }
  S.hp -= dmg; G.schadenGenommen += dmg; heatDazu(-12); S.lebenWegT = .6;
  tonEffekt(h.schwer ? "hart" : "schlag", 14); vr.wackeln = Math.max(vr.wackeln || 0, h.schwer ? .6 : .3); padRumpeln(h.schwer ? .9 : .5, .6, h.schwer ? 260 : 120);
  staubPuff(S.x - fx * .3, S.y + 1.35, S.z - fz * .3, h.schwer ? 7 : 4, "#ffd0d0", .5, 3);
  if (S.griff) griffLoesen();
  if (S.objekt && h.schwer) objektFallen();
  S.zug = null; S.komboN = 0;
  if (S.hp <= 0) {
    if (hat("k_neun") && S.neunLeben) { S.neunLeben = false; S.hp = S.hpMax * .35; S.zustand = "fliegt"; S.kvy = 5; S.kv = 4; S.kfx = fx; S.kfz = fz; S.flug = 0; banner("NEUN LEBEN!", "Die Katze steht wieder auf", "boss"); return true; }
    S.hp = 0; S.zustand = "ko"; S.zt = 0; S.kvy = 5; S.kv = 4; S.kfx = fx; S.kfz = fz; S.flug = 0; S.th = Math.atan2(fx, fz); tonEffekt("ko"); banner("K.O.", "Die Katze geht zu Boden …", "ko"); K.zeitlupe = 1; padRumpeln(1, 1, 600);
    return true;
  }
  if (h.nieder || h.hoch) { S.zustand = "fliegt"; S.kvy = h.hoch || 3.5; S.kv = h.stoss || 4; S.kfx = fx; S.kfz = fz; S.flug = 0; S.zt = 0; S.th = Math.atan2(fx, fz); }
  else { S.zustand = "getroffen"; S.stun = h.stun || .35; S.zt = 0; S.kv = h.stoss || 1.5; S.kfx = fx; S.kfz = fz; S.trefferPose = Math.random() < .5 ? P_TREFFER : P_TREFFER2; }
  return true;
}

// ---------- Gegenstände (Requisiten als Waffen) ----------
function objektNah() { let best = null, bd = 1.7; for (const p of vr.props || []) { if (p.fliegt || p.getragen || p.typ === "laterne" || (p.typ === "saeule" && S.stil !== "dick")) continue; const d = Math.hypot(p.x - S.x, p.z - S.z); if (d < bd) { bd = d; best = p; } } return best; }
function objektAufheben(p) { S.objekt = p; p.getragen = true; p.fliegt = true; p.weg = 3.01; KOLL.kreise[p.koll].aus = true; S.objektLeben = (p.typ === "bank" ? 4 : p.typ === "saeule" ? 5 : 3) * (hat("d_moebel") ? 2 : 1); tonEffekt("klong"); }
function objektFallen(werfen = false) {
  const p = S.objekt; if (!p) return; S.objekt = null; p.getragen = false; const fx = -Math.sin(S.th), fz = -Math.cos(S.th);
  p.fliegt = true; p.weg = 0; p.vx = werfen ? fx * 16 : fx * 2; p.vz = werfen ? fz * 16 : fz * 2; p.vy = werfen ? 4 : 2; p.rx = (Math.random() - .5) * 8; p.rz = (Math.random() - .5) * 8; p.geworfen = werfen ? .9 : 0;
}
function objektKaputt() { const p = S.objekt; if (!p) return; S.objekt = null; p.getragen = false; p.weg = 2.6; p.fliegt = true; staubPuff(p.x, p.y + .5, p.z, 10, "#c9b28a", .8, 4); comicText("KAPUTT!", p.x, p.y + 1.5, p.z); tonEffekt("knack"); }
function objektZeichnen() {
  const p = S.objekt; if (!p) return; const o = K.objO ??= new T.Object3D(), fx = -Math.sin(S.th), fz = -Math.cos(S.th), schwung = S.zug === PL.objekt ? sstep(.12, .27, S.zt) - sstep(.4, .53, S.zt) : 0;
  const ober = S.pose.al[0];   // Armhöhe → Gegenstand über dem Kopf oder vor dem Bauch
  p.x = S.x + fx * (.4 + Math.sin(ober) * .6); p.z = S.z + fz * (.4 + Math.sin(ober) * .6); p.y = S.y + .6 + (1 - Math.cos(ober)) * .75 * 1.15;
  o.position.set(p.x, p.y, p.z); o.rotation.set(-ober + .4 + schwung * .6, S.th + (p.typ === "bank" ? Math.PI / 2 : 0), 0, "YXZ"); o.scale.setScalar(p.typ === "saeule" ? .75 : 1); o.updateMatrix(); p.mesh.setMatrixAt(p.i, o.matrix); p.mesh.instanceMatrix.needsUpdate = true;
}
function geworfeneObjekte() {   // geworfene Requisiten treffen Gegner
  for (const p of vr.props || []) { if (!(p.geworfen > 0)) continue; p.geworfen -= K.dt;
    for (const e of G.liste) if (lebend(e) && Math.hypot(e.x - p.x, e.z - p.z) < 1.2 && Math.abs(e.y + 1 - p.y) < 1.6) { const l = Math.hypot(p.vx, p.vz) || 1; trefferAufGegner(e, {schaden: 28, stoss: 7, nieder: true, schwer: true, text: "VOLLTREFFER!", objekt: true}, [p.vx / l, p.vz / l]); p.geworfen = 0; p.vx *= -.3; p.vz *= -.3; break; } }
}

// ---------- Griff ----------
function griffLoesen() { const e = S.griff; S.griff = null; if (e && lebend(e)) { e.zustand = "getroffen"; e.stun = .4; e.zt = 0; } }

// ---------- Angriff starten ----------
function zugStarten(zug, ziel = null) {
  S.zug = zug; S.zt = 0; S.zustand = "angriff"; S.getroffen = new Set(); S.trefferN = 0; S.posStart = poseKopie(S.pose); S.drehStart = S.th; S.ruckVor = 0;
  const z = ziel || zielWaehlen(K.eRichtung?.[0], K.eRichtung?.[1]); if (z) { S.th = Math.atan2(-(z.x - S.x), -(z.z - S.z)); K.ziel = z; } else if (K.eRichtung) S.th = Math.atan2(-K.eRichtung[0], -K.eRichtung[1]);
  // Zielhilfe wie in Yakuza: steht der Gegner etwas weiter weg, gleitet der Angriff ein Stück auf ihn zu
  const vorSumme = zug.vor.reduce((t, v) => t + v[2], 0), zd = z ? Math.hypot(z.x - S.x, z.z - S.z) : 0;
  S.extraVor = z && zug.vor.length && zug.treffer.length && !zug.treffer[0].alle ? kl(zd - 1.15 - vorSumme, 0, 1.8) : 0;
  S.drehStart = S.th; if (zug.ton === "wusch") tonEffekt("wusch");
}
function kombo(stil) {
  const n = S.komboN;
  if (stil === "wirbel") { const max = 5 + (hat("w_hiebe1") ? 2 : 0) + (hat("w_hiebe2") ? 2 : 0); return n < max ? (n % 2 ? PL.w2 : PL.w1) : null; }
  if (stil === "dick") return [PL.d1, PL.d2, PL.d3][n] || null;
  const max = 3 + (hat("s_kombo4") ? 1 : 0) + (hat("s_kombo5") ? 1 : 0); return n < max ? [PL.l1, PL.l2, PL.l3, PL.l4, PL.l5][n] : null;
}
function finisher(stil) {
  const n = S.komboN;
  if (stil === "wirbel") { const z = PL.hagel; z.treffer[0].t1 = hat("w_hagel") ? .52 : .38; return z; }
  if (stil === "dick") return hat("d_beben") ? PL.beben : PL.bauch;
  if (n === 0) return PL.f0; if (n === 1) return hat("s_fin1") ? PL.f1 : PL.f0; if (n === 2) return hat("s_fin2") ? PL.f2 : PL.f3;
  if (n === 3) return PL.f3; return hat("s_fin4") ? PL.f4 : PL.f3;
}

// ---------- Heat-Aktionen ----------
function heatMoeglich() {
  if (S.heat < 100 || K.heat || !["frei", "angriff", "block", "greifen"].includes(S.zustand) || (S.zustand === "angriff" && S.zt < (S.zug?.kette || 0))) return null;
  const nah = G.liste.filter(e => lebend(e) && e.zustand !== "wartet" && Math.hypot(e.x - S.x, e.z - S.z) < 3.6);
  const darf = a => !HEAT_AKTIONEN[a].skill || hat(HEAT_AKTIONEN[a].skill);
  if (darf("konter") && S.konterT > 0 && S.konterZiel && lebend(S.konterZiel) && Math.hypot(S.konterZiel.x - S.x, S.konterZiel.z - S.z) < 3) return {art: "konter", e: S.konterZiel};
  if (S.griff && darf("schleuder")) return {art: "schleuder", e: S.griff};
  if (S.objekt && darf("hammer")) { const e = zielWaehlen(null, null, 3.2); if (e) return {art: "hammer", e}; }
  if (darf("wirbel") && nah.length >= 3) return {art: "wirbel", e: nah[0]};
  const liegt = nah.find(e => e.zustand === "liegt" && Math.hypot(e.x - S.x, e.z - S.z) < 2.6); if (liegt) return {art: "stampf", e: liegt};
  if (darf("wand")) for (const e of nah) { if (!["getroffen", "kreisen", "nah", "block"].includes(e.zustand)) continue; const w = amWand(e.x, e.z, 2.6); if (w && Math.hypot(e.x - S.x, e.z - S.z) < 3.2) return {art: "wand", e, w}; }
  const schwach = nah.find(e => e.hp < e.hpMax * .3 && ["getroffen", "kreisen", "nah", "block", "angriff"].includes(e.zustand) && Math.hypot(e.x - S.x, e.z - S.z) < 3.4); if (schwach) return {art: "gnade", e: schwach};
  return null;
}
function heatStarten(h) {
  S.heat -= 100; K.heat = {...h, t: 0, dauer: {konter: 1.5, schleuder: 2, hammer: 1.7, wirbel: 1.6, stampf: 1.3, wand: 1.6, gnade: 1.6}[h.art], getan: new Set(), x0: S.x, z0: S.z};
  const e = h.e; e.zug = null; if (e.zustand !== "liegt") { e.zustand = "heat"; e.zt = 0; } else e.zt = 0;
  S.zustand = "heat"; S.zug = null; if (h.art !== "schleuder") griffLoesen();
  S.th = Math.atan2(-(e.x - S.x), -(e.z - S.z));
  G.heatN++; daten.heatAktionen++; tonEffekt("heat"); padRumpeln(.5, .8, 300);
  const n = $("#khHeatName"); n.textContent = HEAT_AKTIONEN[h.art].name.toUpperCase(); n.classList.remove("an"); void n.offsetWidth; n.classList.add("an");
  document.body.classList.add("kampf-heat-aktion");
}
// Ablauf jeder Heat-Aktion (t in Sekunden): Posen von Katze und Gegner, Treffer mit Zeitlupe
function heatAblauf(dt) {
  const H = K.heat, e = H.e, t = H.t += dt, fx = -Math.sin(S.th), fz = -Math.cos(S.th), einmal = (id, bei) => t >= bei && !H.getan.has(id) && H.getan.add(id);
  const vorEinander = (abst) => { const k = t < .25 ? Math.min(1, dt * 14) : 1; e.x = lerp(e.x, S.x + fx * abst, k); e.z = lerp(e.z, S.z + fz * abst, k); e.th = Math.atan2(fx, fz); };
  const hart = (schaden, text, x, opt = {}) => { e.hp -= schaden * kraft(); tonEffekt("hart", 30); comicText(text, e.x, e.y + 2.2, e.z, "heat"); staubPuff(e.x, e.y + 1.2, e.z, 12, "#fff3a0", .8, 6, 2); schatten(.18); K.zeitlupe = Math.max(K.zeitlupe || 0, .35); vr.wackeln = .9; padRumpeln(1, .8, 260); if (opt.blitz) effekt("sprung"); };
  let sp = P_STAND, ep = P_TREFFER;
  if (H.art === "gnade") {   // Ausholen, Aufwärtshaken, Gegner fliegt
    vorEinander(1.2);
    sp = t < .5 ? pose({rv: .4, rd: -.5, arv: -.3, alv: 1.2, blv: .6, brv: -.2}) : pose({rv: -.3, rd: .5, arv: 2.9, alv: .4});
    if (einmal("a", .55)) { hart(60, "GNADENPFOTE!", 0, {blitz: true}); e.flugHeat = {vy: 11, vx: fx * 2, vz: fz * 2}; }
  } else if (H.art === "stampf") {   // hochspringen und auf den liegenden Gegner stampfen
    const f = kl(t / .55, 0, 1); S.ky = Math.sin(f * Math.PI) * 1.6; S.x = lerp(H.x0, e.x, f); S.z = lerp(H.z0, e.z, f);
    sp = t < .55 ? pose({rv: -.2, alv: 2.6, arv: 2.6, als: .4, ars: .4, brv: 1.4, blv: .3}) : pose({rv: .4, alv: 1, arv: 1, brv: -.2, blv: .6});
    if (einmal("a", .55)) { S.ky = 0; hart(55, "PFOTENSTAMPFER!", 0); }
    ep = P_LIEGEN;
  } else if (H.art === "wand") {   // packen, gegen die Wand klatschen (zweimal)
    const w = H.w; if (!H.start) { H.start = true; H.wx = w.x + w.nx * .6; H.wz = w.z + w.nz * .6; }
    const f = kl(t / .4, 0, 1); e.x = lerp(e.x, H.wx, f * .5); e.z = lerp(e.z, H.wz, f * .5); S.x = lerp(S.x, H.wx + w.nx * 1.1, f * .4); S.z = lerp(S.z, H.wz + w.nz * 1.1, f * .4); S.th = Math.atan2(w.nx, w.nz); e.th = Math.atan2(-w.nx, -w.nz);
    sp = (t > .5 && t < .7) || (t > .95 && t < 1.15) ? pose({rv: .45, alv: 1.6, arv: 1.6, als: -.2, ars: -.2}) : P_GREIF;
    if (einmal("a", .6)) hart(35, "KLATSCH!", 0); if (einmal("b", 1.05)) { hart(40, "WANDKLATSCHER!", 0, {blitz: true}); e.flugHeat = {vy: 3, vx: w.nx * 4, vz: w.nz * 4}; }
  } else if (H.art === "schleuder") {   // im Kreis wirbeln und weit wegschleudern
    const dreh = t < 1.1 ? t * t * 9 : 1.21 * 9; S.th = H.th0 ??= S.th; S.th = H.th0 + dreh; vorEinander(1.3); e.ky = .5;
    sp = P_GREIF; ep = P_GEGRIFFEN;
    if (einmal("a", 1.15)) { S.griff = null; hart(70, "SCHWANZSCHLEUDER!", 0, {blitz: true}); e.flugHeat = {vy: 6, vx: fx * 14, vz: fz * 14, wucht: true}; e.ky = 0; }
  } else if (H.art === "hammer") {   // Gegenstand hoch über den Kopf, dann runter
    vorEinander(1.4); sp = t < .7 ? pose({rv: -.3, alv: 3.0, arv: 3.0}) : pose({rv: .6, alv: .9, arv: .9, blv: .4});
    if (einmal("a", .75)) { hart(85, "MÜLLEIMER-HAMMER!", 0, {blitz: true}); objektKaputt(); e.flugHeat = {vy: 2, vx: fx * 3, vz: fz * 3}; }
  } else if (H.art === "konter") {   // Krallenwirbel
    vorEinander(1.15); const k = Math.floor(t / .11) % 2;
    sp = t < .8 ? pose({rv: .2, rd: k ? .5 : -.5, alv: k ? 1.6 : 1.1, arv: k ? 1.1 : 1.6, als: k ? -.2 : .5, ars: k ? .5 : -.2}) : pose({rv: .3, rd: .8, arv: 1.8, alv: .4});
    for (let i = 0; i < 6; i++) if (einmal("k" + i, .1 + i * .11)) { e.hp -= 6 * kraft(); tonEffekt("schlag"); comicText(["RATSCH!", "KRATZ!", "ZACK!"][i % 3], e.x, e.y + 1.9 + i * .1, e.z); staubPuff(e.x, e.y + 1.3, e.z, 2, "#ffffff", .35, 3); schatten(.03); }
    if (einmal("a", .9)) { hart(40, "KONTERKRALLEN!", 0, {blitz: true}); e.flugHeat = {vy: 5, vx: fx * 8, vz: fz * 8}; }
  } else if (H.art === "wirbel") {   // Wirbel um sich selbst, trifft alle Gegner ringsum
    S.th = (H.th0 ??= S.th) + t * t * 14; sp = pose({rv: -.1, rs: .2, alv: 1.2, als: 1.3, arv: 1.2, ars: 1.3, brs: .3});
    for (const g of G.liste) { if (!lebend(g) || H.getan.has(g)) continue; if (Math.hypot(g.x - S.x, g.z - S.z) < 3.8 && t > .5) { H.getan.add(g); const dx = g.x - S.x, dz = g.z - S.z, l = Math.hypot(dx, dz) || 1; g.hp -= 45 * kraft(); tonEffekt("hart"); comicText("FELLWIRBEL!", g.x, g.y + 2.2, g.z, "heat"); staubPuff(g.x, g.y + 1.2, g.z, 6, "#4fb0ff", .7, 5); schatten(.08); g.zustand = "fliegt"; g.vy = 6; g.vx = dx / l * 9; g.vz = dz / l * 9; g.flug = 0; g.nieder = true; g.zug = null; if (g.hp <= 0) { g.hp = 0; g.ko = true; } } }
    vr.wackeln = .3;
  }
  poseMisch(S.pose, sp, Math.min(1, 22 * dt), S.pose);
  if (e.zustand === "heat") poseMisch(e.pose, ep, Math.min(1, 18 * dt), e.pose);
  if (e.flugHeat && e.zustand === "heat") { const f = e.flugHeat; e.zustand = "fliegt"; e.vy = f.vy; e.vx = f.vx; e.vz = f.vz; e.flug = 0; e.nieder = true; e.wucht = f.wucht; e.flugHeat = null; if (e.hp <= 0) { e.hp = 0; e.ko = true; tonEffekt("ko"); comicText("K.O.!", e.x, e.y + 2.6, e.z, "ko"); } }
  if (t >= H.dauer) { K.heat = null; S.zustand = "frei"; S.zt = 0; S.ky = 0; document.body.classList.remove("kampf-heat-aktion"); if (e.zustand === "heat") { e.zustand = "getroffen"; e.stun = .5; } if (e.hp <= 0 && e.zustand !== "fliegt" && !e.ko) { e.ko = true; e.zustand = "fliegt"; e.vy = 3; e.vx = fx * 3; e.vz = fz * 3; e.flug = 0; } }
}

// ---------- Spieler-Update ----------
function zugAuswerten(zug, t, dt) {
  // Vorwärtsbewegung, Drehung, Hüpfer, Ducken
  const fx = -Math.sin(S.th), fz = -Math.cos(S.th);
  zug.vor.forEach(([a, b, d], vi) => { if (!(t > a && t - dt < b)) return; const anteil = (Math.min(t, b) - Math.max(t - dt, a)) / (b - a); let dist = (d + (vi === 0 ? S.extraVor || 0 : 0)) * anteil;
    const ziel = K.ziel; if (ziel && lebend(ziel) && !zug.rennen) { const zd = Math.hypot(ziel.x - S.x, ziel.z - S.z); if (zd < 1.05) dist = 0; else dist = Math.min(dist, zd - 1); }   // nicht in den Gegner hineinlaufen
    bewegen(S, fx * dist, fz * dist); });
  if (zug.dreh) { const [a, b, w] = zug.dreh; S.drehOff = t < a ? 0 : t > b ? 0 : w * sstep(a, b, t); } else S.drehOff = 0;
  S.ky = 0; for (const [a, b, h] of zug.huepf || []) if (t > a && t < b) S.ky = Math.sin((t - a) / (b - a) * Math.PI) * h;
  S.duck = 0; for (const [a, b, h] of zug.ducken || []) if (t > a && t < b) S.duck = Math.sin((t - a) / (b - a) * Math.PI) * h;
  // Treffer
  for (const h of zug.treffer) {
    if (t < h.t0 || t - dt > h.t1) continue;
    const dreht = S.th + (S.drehOff || 0), hfx = -Math.sin(dreht), hfz = -Math.cos(dreht);
    for (const e of G.liste) {
      if (!lebend(e) || e.zustand === "heat") continue;
      if (h.alle) { e.letzterMehrfach ??= -9; if (t - e.letzterMehrfach < h.alle) continue; } else if (S.getroffen.has(e)) continue;
      const dx = e.x - S.x, dz = e.z - S.z, d = Math.hypot(dx, dz), c = (dx * (h.winkel < -.5 ? hfx : -Math.sin(S.th)) + dz * (h.winkel < -.5 ? hfz : -Math.cos(S.th))) / (d || 1);
      if (d > h.reich * 1.15 || (h.winkel > -1 && c < h.winkel) || (e.zustand === "liegt" && !h.nieder) || Math.abs(e.y + e.ky - S.y - S.ky) > 1.6) continue;
      const dir = h.winkel < -.5 ? [dx / (d || 1), dz / (d || 1)] : null;
      if (trefferAufGegner(e, h, dir)) { if (h.alle) e.letzterMehrfach = t; else S.getroffen.add(e); S.trefferN++; }
    }
    // Passanten angreifen = Streit anfangen (Obdachlose nie)
    if (!h.alle || t - (S.passantT || -9) > .3) for (const p of vr.passanten) {
      if (PASSANTEN[p.typ].sitzt || p.weg || p.sprung) continue; const dx = p.x - S.x, dz = p.z - S.z, d = Math.hypot(dx, dz); if (d > h.reich * 1.1 || (dx * -Math.sin(S.th) + dz * -Math.cos(S.th)) / (d || 1) < .2) continue;
      S.passantT = t; const n = passantenZuGegnern(p); if (n) { const e = G.liste[G.liste.length - 1]; kampfBeginnen("", "Du hast Streit angefangen!"); trefferAufGegner(G.liste.find(g => Math.hypot(g.x - p.x, g.z - p.z) < .1) || e, h); }
      break;
    }
  }
  if (zug.beben && t >= zug.beben && t - dt < zug.beben) { vr.wackeln = .7; staubPuff(S.x, S.y + .2, S.z, 14, "#d9cfbf", 1.2, 6, .5); padRumpeln(1, .6, 250); }
  if (zug.griffTreffer && S.griff && t >= zug.griffTreffer.t && t - dt < zug.griffTreffer.t) { const e = S.griff; e.hp -= zug.griffTreffer.schaden * kraft(); heatDazu(6); tonEffekt("hart"); comicText(zug.griffTreffer.text, e.x, e.y + 1.9, e.z); staubPuff(e.x, e.y + 1, e.z, 4, "#fff6a0", .5, 3); schatten(.07); padRumpeln(.6, .4, 100); if (e.hp <= 0) { S.griff = null; pruefeKO(e, {stoss: 4, hoch: 4}, fx, fz); } }
  if (zug.griffWurf && S.griff && t >= zug.griffWurf && t - dt < zug.griffWurf) { const e = S.griff; S.griff = null; const st = hat("s_wurf") ? 1.4 : 1; e.hp -= 20 * st * kraft(); heatDazu(10); tonEffekt("hart", 25); comicText("WURF!", e.x, e.y + 2, e.z, "gross"); schatten(.12); e.zustand = "fliegt"; e.vy = 5; e.vx = fx * 9; e.vz = fz * 9; e.flug = 0; e.nieder = true; e.wucht = hat("s_wurf"); e.zug = null; if (e.hp <= 0) { e.hp = 0; e.ko = true; tonEffekt("ko"); } }
  if (zug.wurfObjekt && S.objekt && t >= zug.wurfObjekt && t - dt < zug.wurfObjekt) objektFallen(true);
  if (zug.aufheben && t >= zug.aufheben && t - dt < zug.aufheben && S.objektKandidat) { objektAufheben(S.objektKandidat); S.objektKandidat = null; }
  if (zug.spott && t >= zug.spott && t - dt < zug.spott) { if (hat("k_spott")) heatDazu(30); comicText(wahl(["KOMM DOCH!", "MIAU!", "IST DAS ALLES?"]), S.x, S.y + 2.4, S.z, "gross"); tonEffekt("miau"); for (const e of G.liste) if (lebend(e)) e.wut = 4; }
}
function spielerUpdate(dt, ein) {
  const fx = -Math.sin(S.th), fz = -Math.cos(S.th), now = vr.uhr;
  S.zt += dt; S.unverw = Math.max(0, S.unverw - dt); S.perfektT = Math.max(0, S.perfektT - dt); S.konterT = Math.max(0, S.konterT - dt); S.blockT = Math.max(0, (S.blockT || 0) - dt); S.lebenWegT = Math.max(0, (S.lebenWegT || 0) - dt);
  for (const k of Object.keys(PUFFER)) if (ein[k]) PUFFER[k] = now;
  // Richtung aus dem Stick relativ zur Kamera
  const yaw = K.kam.yaw, rx = Math.cos(yaw), rz = -Math.sin(yaw), vxs = -Math.sin(yaw), vzs = -Math.cos(yaw);
  const wx = rx * ein.mx + vxs * -ein.mz, wz = rz * ein.mx + vzs * -ein.mz, wl = Math.hypot(wx, wz);
  K.eRichtung = wl > .3 ? [wx / wl, wz / wl] : null;
  // Stil wechseln
  const stilNeu = ein.stil1 ? "kater" : ein.stil2 ? "wirbel" : ein.stil3 ? "dick" : null;
  if (stilNeu && stilNeu !== S.stil && ["frei", "block"].includes(S.zustand)) {
    const st = STILE[stilNeu]; if (st.skill && !hat(st.skill)) { comicText("Erst im Skilltree lernen!", S.x, S.y + 2.3, S.z); tonEffekt("crash", 8); }
    else { S.stil = stilNeu; S.komboN = 0; tonEffekt("kraft"); staubPuff(S.x, S.y + 1, S.z, 10, st.farbe, .7, 3, 2); comicText(st.name.toUpperCase(), S.x, S.y + 2.4, S.z, "stil"); if (S.objekt && stilNeu !== "dick" && S.objekt.typ === "saeule") objektFallen(); }
  }
  if (ein.ziel) { const l = G.liste.filter(e => lebend(e) && e.zustand !== "wartet" && Math.hypot(e.x - S.x, e.z - S.z) < 14); if (l.length) { G.zielI = (G.zielI + 1) % l.length; K.ziel = l[G.zielI]; K.zielFest = 2.5; } }
  K.zielFest = Math.max(0, (K.zielFest || 0) - dt);
  // Heat-Aktion
  const hm = heatMoeglich(); K.heatMoeglich = hm;
  if (ein.heat && hm) { heatStarten(hm); return; }
  if (S.zustand === "heat") { heatAblauf(dt); return; }
  // Zustände
  if (S.zustand === "ko") { koUpdate(dt); return; }
  if (S.zustand === "fliegt") {
    S.flug += dt; S.kvy -= 20 * dt; S.ky = Math.max(0, S.ky + S.kvy * dt); bewegen(S, S.kfx * S.kv * dt, S.kfz * S.kv * dt); S.kv *= Math.exp(-1.5 * dt);
    poseMisch(S.pose, P_LIEGEN, Math.min(1, 10 * dt), S.pose); S.kipp = lerp(S.kipp || 0, +Math.PI / 2, Math.min(1, 9 * dt));
    if (S.ky <= 0 && S.flug > .2) { S.ky = 0; S.zustand = "liegt"; S.zt = 0; staubPuff(S.x, S.y + .2, S.z, 6, "#e9e1d2", .8, 3); tonEffekt("landung"); }
    return;
  }
  if (S.zustand === "liegt") {
    S.kipp = +Math.PI / 2; poseMisch(S.pose, P_LIEGEN, Math.min(1, 10 * dt), S.pose);
    if (S.zt > .9 || ((ein.ausweichen || ein.leicht || ein.mag > .5) && S.zt > .45)) { S.zustand = "aufstehen"; S.zt = 0; S.unverw = .9; }
    return;
  }
  if (S.zustand === "aufstehen") { S.kipp = lerp(+Math.PI / 2, 0, sstep(0, .5, S.zt)); poseMisch(S.pose, P_STAND, Math.min(1, 10 * dt), S.pose); if (S.zt > .55) { S.zustand = "frei"; S.kipp = 0; S.zt = 0; } return; }
  if (S.zustand === "getroffen") {
    bewegen(S, S.kfx * S.kv * dt, S.kfz * S.kv * dt); S.kv *= Math.exp(-6 * dt); poseMisch(S.pose, S.trefferPose || P_TREFFER, Math.min(1, 25 * dt), S.pose);
    if (S.zt > S.stun) { S.zustand = "frei"; S.zt = 0; }
    return;
  }
  if (S.zustand === "ausweichen") {
    const d = S.ausweichDauer, f = S.zt / d, sp = S.ausweichWeite / d * (1.6 - f * 1.2); bewegen(S, S.awx * sp * dt, S.awz * sp * dt);
    const seit = S.awx * Math.cos(S.th) - S.awz * Math.sin(S.th), vor = S.awx * fx + S.awz * fz;
    poseMisch(S.pose, pose({rv: vor * .4 + .1, rs: -seit * .5, alv: 1, arv: 1, als: .3 * seit, ars: -.3 * seit, blv: .5 * vor, brv: -.4 * vor, bls: .3, brs: .3}), Math.min(1, 25 * dt), S.pose);
    S.duck = Math.sin(f * Math.PI) * .25;
    if (S.walze) for (const e of G.liste) if (lebend(e) && !S.getroffen?.has(e) && Math.hypot(e.x - S.x, e.z - S.z) < 1.5) { (S.getroffen ??= new Set()).add(e); trefferAufGegner(e, {schaden: 24, stoss: 9, nieder: true, schwer: true, text: "DAMPFWALZE!"}, [S.awx, S.awz]); }
    if (S.zt >= d) { S.zustand = "frei"; S.zt = 0; S.duck = 0; S.walze = false; }
    else if (S.zt > d * .55 && now - PUFFER.ausweichen < .15 && S.ausweichN < (S.stil === "wirbel" ? (hat("w_schritt") ? 3 : 2) : 1)) ausweichenStarten();
    else if (S.zt > d * .6 && now - PUFFER.leicht < .2) { PUFFER.leicht = -9; S.komboN = 0; const z = kombo(S.stil); if (z) { zugStarten(z); S.komboN = 1; } }
    return;
  }
  if (S.zustand === "greifen") {
    const e = S.griff; if (!e || !lebend(e) || e.zustand !== "gegriffen") { S.griff = null; S.zustand = "frei"; S.zug = null; return; }
    e.x = S.x + fx * 1.05; e.z = S.z + fz * 1.05; e.th = Math.atan2(fx, fz); S.griffT = (S.griffT || 0) + dt;
    if (S.zug) { zugAuswerten(S.zug, S.zt, dt); poseAusZug(S.zug, S.zt, dt); if (S.zt >= S.zug.dauer) { const war = S.zug; S.zug = null; S.zt = 0; if (war === PL.werfen) { S.zustand = "frei"; } } return; }
    poseMisch(S.pose, P_GREIF, Math.min(1, 15 * dt), S.pose);
    if (ein.leicht) { S.griffKnie = (S.griffKnie || 0) + 1; S.zug = PL.knie; S.zt = 0; if (S.griffKnie >= 3) { S.griffKnie = 0; } }
    else if (ein.schwer || ein.greifen) { S.zug = PL.werfen; S.zt = 0; }
    if (S.griffT > 3.2 && !S.zug) { griffLoesen(); S.zustand = "frei"; comicText("LOSGERISSEN!", e.x, e.y + 2, e.z); }
    return;
  }
  if (S.zustand === "angriff") {
    const z = S.zug; zugAuswerten(z, S.zt, dt); poseAusZug(z, S.zt, dt);
    // Kombo weiterführen
    if (S.zt >= z.kette) {
      if (now - PUFFER.leicht < .3 && !S.objekt && LEICHT.has(z)) { const n = kombo(S.stil); if (n) { PUFFER.leicht = -9; zugStarten(n); S.komboN++; return; } }
      if (now - PUFFER.schwer < .3 && !S.objekt && LEICHT.has(z) && z !== PL.d3) { PUFFER.schwer = -9; zugStarten(finisher(S.stil)); S.komboN = 0; return; }
      if (now - PUFFER.ausweichen < .2) { PUFFER.ausweichen = -9; S.komboN = 0; ausweichenStarten(); return; }
      if (S.objekt && now - PUFFER.leicht < .3 && z === PL.objekt) { PUFFER.leicht = -9; zugStarten(PL.objekt); return; }
    }
    if (S.zt >= z.dauer) { S.zug = null; S.zustand = "frei"; S.zt = 0; S.komboN = 0; S.drehOff = 0; S.ky = 0; S.duck = 0; if (z.treffer.some(h => h.objekt) && S.objekt && S.trefferN) { S.objektLeben--; if (S.objektLeben <= 0) objektKaputt(); } }
    return;
  }
  // frei oder Block
  S.drehOff = 0; S.ky = 0; S.duck = 0;
  if (ein.block && !S.objekt && S.stil !== "wirbel") {
    if (S.zustand !== "block") { S.zustand = "block"; S.zt = 0; }
    const z = zielWaehlen(null, null, 6); if (z) S.th += winkelDiff(S.th, Math.atan2(-(z.x - S.x), -(z.z - S.z))) * Math.min(1, 10 * dt);
    if (K.eRichtung) bewegen(S, K.eRichtung[0] * 1.6 * dt, K.eRichtung[1] * 1.6 * dt);
    poseMisch(S.pose, P_BLOCK, Math.min(1, 20 * dt), S.pose); return;
  }
  if (S.zustand === "block") { S.zustand = "frei"; S.zt = 0; }
  if (now - PUFFER.ausweichen < .12) { PUFFER.ausweichen = -9; S.ausweichN = 0; ausweichenStarten(); return; }
  if (now - PUFFER.greifen < .15) {
    PUFFER.greifen = -9;
    if (S.objekt) { objektFallen(); return; }
    const e = zielWaehlen(K.eRichtung?.[0], K.eRichtung?.[1], 2.4);
    if (e && ["kreisen", "nah", "getroffen", "block"].includes(e.zustand)) { S.griff = e; S.zustand = "greifen"; S.zt = 0; S.griffT = 0; S.griffKnie = 0; S.zug = null; e.zustand = "gegriffen"; e.zug = null; S.th = Math.atan2(-(e.x - S.x), -(e.z - S.z)); tonEffekt("klong"); comicText("GEPACKT!", e.x, e.y + 2, e.z); return; }
    const o = objektNah(); if (o) { S.objektKandidat = o; zugStarten(PL.aufheben, null); S.th = Math.atan2(-(o.x - S.x), -(o.z - S.z)); return; }
  }
  if (now - PUFFER.leicht < .15) {
    PUFFER.leicht = -9;
    if (S.objekt) { zugStarten(PL.objekt); return; }
    if (S.stil === "dick" && hat("d_moebel") && !zielWaehlen(null, null, 2.2)) { const o = objektNah(); if (o) { S.objektKandidat = o; zugStarten(PL.aufheben); return; } }
    S.komboN = 0; const z = kombo(S.stil); if (z) { zugStarten(z); S.komboN = 1; } return;
  }
  const laden = hat("s_lade") && S.stil === "kater" && !S.objekt && !(!G.kampf && autoNahe());
  if (laden && (S.lade > 0 || (now - PUFFER.schwer < .15 && ein.schwerHalt))) {   // Ladeschlag: halten lädt, loslassen schlägt zu
    PUFFER.schwer = -9; S.lade = (S.lade || 0) + dt;
    if (S.lade > .2) { poseMisch(S.pose, PL.lade.keys[0][1], Math.min(1, 12 * dt), S.pose); if (Math.random() < dt * 20) staubPuff(S.x, S.y + 1.2, S.z, 1, "#ffe14d", .3, 1.5, 2); if (S.lade > .45 && !S.ladeVoll) { S.ladeVoll = true; tonEffekt("kraft"); padRumpeln(.3, .3, 90); } }
    if (!ein.schwerHalt) { const voll = S.lade > .45; S.lade = 0; S.ladeVoll = false; S.komboN = 0; zugStarten(voll ? PL.lade : finisher(S.stil)); }
    return;
  }
  if (now - PUFFER.schwer < .15) {
    PUFFER.schwer = -9;
    if (S.objekt) { zugStarten(PL.wurfObjekt); return; }
    if (!G.kampf && autoNah()) return;   // Y neben dem Volvo = einsteigen
    S.komboN = 0; zugStarten(finisher(S.stil)); return;
  }
  if (ein.spott) { zugStarten(PL.spott, null); return; }
  // Laufen
  const kampfNah = G.kampf && G.liste.some(e => lebend(e) && Math.hypot(e.x - S.x, e.z - S.z) < 9);
  const tempo = (ein.mag > .7 ? (kampfNah ? 4.6 : 6.4) : ein.mag * (kampfNah ? 4 : 3.2)) * STILE[S.stil].tempo * (S.objekt ? .8 : 1);
  if (K.eRichtung && ein.mag > .05) {
    const ziel = Math.atan2(-K.eRichtung[0], -K.eRichtung[1]);
    S.th += winkelDiff(S.th, ziel) * Math.min(1, 12 * dt);
    const v = tempo * Math.min(1, ein.mag * 1.4); bewegen(S, K.eRichtung[0] * v * dt, K.eRichtung[1] * v * dt); S.vx = K.eRichtung[0] * v; S.vz = K.eRichtung[1] * v;
    S.lauf += dt * (4 + v * 1.25);
  } else {
    S.vx = S.vz = 0; S.lauf += dt * 1.2;
    if (kampfNah) { const z = (K.zielFest > 0 && K.ziel && lebend(K.ziel)) ? K.ziel : zielWaehlen(null, null, 9); if (z) S.th += winkelDiff(S.th, Math.atan2(-(z.x - S.x), -(z.z - S.z))) * Math.min(1, 6 * dt); }
  }
  const v = Math.hypot(S.vx, S.vz), st = kl(v / 5.5, 0, 1);
  let ziel = v > .3 ? laufPose(S.lauf, .35 + st * .65, kampfNah) : kampfNah ? poseMisch(P_STAND, pose({rv: .12, alv: 1.05, als: .14, arv: .95, ars: .12, blv: .22, brv: -.12}), (Math.sin(now * 3.2) + 1) / 2) : poseMisch(P_RUHE, pose({rv: -.04, alv: .1, arv: .1, als: .1, ars: .1}), (Math.sin(now * 1.6) + 1) / 2);
  if (S.objekt) ziel = {...ziel, al: [...P_TRAGEN.al], ar: [...P_TRAGEN.ar]};
  poseMisch(S.pose, ziel, Math.min(1, 14 * dt), S.pose);
  S.bob = v > .3 ? Math.abs(Math.sin(S.lauf)) * .08 * st : 0;
}
function ausweichenStarten() {
  S.ausweichN = S.zustand === "ausweichen" ? S.ausweichN + 1 : 1;
  const r = K.eRichtung || [Math.sin(S.th), Math.cos(S.th)], wirbel = S.stil === "wirbel";
  S.awx = r[0]; S.awz = r[1]; S.zustand = "ausweichen"; S.zt = 0; S.zug = null; S.ausweichDauer = wirbel ? .26 : .32; S.ausweichWeite = wirbel ? 3.4 : 2.9; S.getroffen = new Set();
  S.walze = S.stil === "dick" && hat("d_walze") && K.eRichtung && Math.hypot(S.vx, S.vz) > 3.5; if (S.walze) { S.ausweichDauer = .55; S.ausweichWeite = 6; S.th = Math.atan2(-r[0], -r[1]); comicText("DAMPFWALZE!", S.x, S.y + 2.2, S.z, "gross"); }
  tonEffekt("wusch"); staubPuff(S.x, S.y + .2, S.z, 3, "#e9e1d2", .5, 2, .5);
  if (!S.walze) for (const e of G.liste) {
    if (e.zustand !== "angriff" || !e.zug?.treffer?.length) continue; const h = e.zug.treffer[0], bis = h.t0 - e.zt, d = Math.hypot(e.x - S.x, e.z - S.z);
    if (bis > -.05 && bis < (hat("k_augen") ? .34 : .24) && d < h.reich * 1.3) { perfektAusgewichen(e); break; }
  }
}
function perfektAusgewichen(e) {
  if (S.perfektT) return;
  S.perfektT = .5; K.zeitlupe = .55; heatDazu(22); S.konterT = 1.2; S.konterZiel = e; comicText("PERFEKT!", S.x, S.y + 2.3, S.z, "gross"); tonEffekt("wusch"); padRumpeln(.3, .7, 120);
  if (hat("w_schatten")) { const bx = e.x + Math.sin(e.th) * 1.3, bz = e.z + Math.cos(e.th) * 1.3; if (!hindernisBei(bx, bz, bodenY(bx, bz), .4)) { staubPuff(S.x, S.y + 1, S.z, 6, "#4fb0ff", .6, 3); S.x = bx; S.z = bz; S.th = Math.atan2(-(e.x - bx), -(e.z - bz)); S.zustand = "frei"; S.zt = 0; staubPuff(S.x, S.y + 1, S.z, 6, "#4fb0ff", .6, 3); } }
}
function poseAusZug(z, t, dt) {
  const k = z.keys; let i = 0; while (i < k.length - 1 && k[i + 1][0] <= t) i++;
  const [t0, p0] = k[i], [t1, p1] = k[Math.min(i + 1, k.length - 1)], f = t1 > t0 ? sstep(0, 1, (t - t0) / (t1 - t0)) : 1;
  const ziel = poseMisch(p0, p1, f, K.tmpPose ??= poseKopie(P_STAND));
  poseMisch(S.pose, ziel, Math.min(1, 30 * dt), S.pose);
}
function koUpdate(dt) {
  S.flug += dt; S.kvy -= 20 * dt; S.ky = Math.max(0, S.ky + S.kvy * dt); bewegen(S, S.kfx * S.kv * dt, S.kfz * S.kv * dt); S.kv *= Math.exp(-2 * dt);
  S.kipp = lerp(S.kipp || 0, +Math.PI / 2, Math.min(1, 7 * dt)); poseMisch(S.pose, P_LIEGEN, Math.min(1, 8 * dt), S.pose);
  if (S.zt > 3) {   // wieder aufwachen: 10 % der Kampfkasse sind weg, die Gegner ziehen ab
    const weg = Math.round(daten.geld * .1); daten.geld -= weg; daten.kos++; speichern();
    for (const e of [...G.liste]) gegnerWeg(e); G.kampf = false; G.boss = null; vr.fluchtVon = null;
    S.hp = S.hpMax; S.heat = 0; S.zustand = "frei"; S.kipp = 0; S.ky = 0; S.zt = 0; S.unverw = 2;
    meldungZeigen(`Du wachst auf … ${weg ? `<b>−${weg.toLocaleString("de-DE")} €</b> aus der Kampfkasse sind weg.` : "Zum Glück war die Kasse leer."}`, "rot");
  }
}

// ---------- Gegner-Update ----------
function gegnerUpdate(dt) {
  const angreifer = G.liste.filter(e => e.zustand === "angriff").length, maxAngr = 1 + (G.boss ? 1 : 0) + (G.liste.filter(lebend).length > 3 ? 1 : 0);
  for (const e of G.liste) {
    e.zt += dt; e.cd -= dt * (e.wut > 0 ? 1.8 : 1); e.wut = Math.max(0, e.wut - dt); e.unverw = Math.max(0, (e.unverw || 0) - dt);
    const dx = S.x - e.x, dz = S.z - e.z, d = Math.hypot(dx, dz), zuSpieler = Math.atan2(-dx, -dz);
    let ziel = P_STAND, rate = 12;
    if (e.zustand === "wartet") {   // Boss mit verschränkten Armen, bis man näher kommt
      ziel = P_KREUZ; e.th += winkelDiff(e.th, zuSpieler) * Math.min(1, 2 * dt);
      if (d < 13 && K.zuFuss) { kampfBeginnen(e.boss ? "boss" : "", e.boss ? `${e.boss.name} – ${e.boss.titel}` : GRUPPEN[e.typ]); for (const g of G.liste) if (g.zustand === "wartet") g.zustand = "kreisen"; }
    } else if (e.zustand === "nah") {   // auf die Katze zugehen und anpöbeln
      e.th += winkelDiff(e.th, zuSpieler) * Math.min(1, 6 * dt);
      if (d > 2.5) { const v = e.tempo * (d > 16 ? 1.3 : .8); bewegen(e, -Math.sin(e.th) * v * dt, -Math.cos(e.th) * v * dt, .35); e.lauf += dt * (4 + v); ziel = laufPose(e.lauf, .4 + Math.min(1, v / 5) * .6, true); }
      if (d < 8 && !e.gerufen) { e.gerufen = true; sprechblase(`${e.name}: „${wahl(TYPEN[e.typ].ruf)}“`); }
      if (d < 7.5 && K.zuFuss) { if (G.kampf) { e.zustand = "kreisen"; e.zt = 0; } else kampfBeginnen("", GRUPPEN[e.typ]); }   // wer zu einem laufenden Kampf dazukommt, mischt mit
    } else if (e.zustand === "kreisen") {
      e.th += winkelDiff(e.th, zuSpieler) * Math.min(1, 7 * dt);
      const darf = e.cd <= 0 && angreifer < maxAngr && S.zustand !== "ko" && S.zustand !== "liegt" && !K.heat;
      const wunsch = darf ? 1.25 : 3.4 + (e.anfuehrer ? .5 : 0); e.kreisT -= dt; if (e.kreisT <= 0) { e.kreisT = 1 + Math.random() * 2; if (Math.random() < .35) e.kreisDir *= -1; }
      let mx = 0, mz = 0; const ux = dx / (d || 1), uz = dz / (d || 1);
      if (d > wunsch + .4) { mx += ux; mz += uz; } else if (d < wunsch - .4) { mx -= ux * .8; mz -= uz * .8; }
      if (!darf) { mx += -uz * e.kreisDir * .6; mz += ux * e.kreisDir * .6; }
      for (const g of G.liste) if (g !== e && lebend(g)) { const sx = e.x - g.x, sz = e.z - g.z, sd = Math.hypot(sx, sz); if (sd < 1.6 && sd > .01) { mx += sx / sd * (1.6 - sd); mz += sz / sd * (1.6 - sd); } }   // nicht übereinander
      const ml = Math.hypot(mx, mz); if (ml > .05) { const v = e.tempo * (d > 8 ? 1.2 : .7) * Math.min(1, ml); bewegen(e, mx / ml * v * dt, mz / ml * v * dt, .35); e.lauf += dt * (4 + v); ziel = laufPose(e.lauf, .35 + Math.min(1, v / 5) * .5, true); }
      else ziel = poseMisch(P_STAND, pose({rv: .12, alv: 1.05, arv: .95, blv: .22, brv: -.12}), (Math.sin(vr.uhr * 3 + e.phase) + 1) / 2);
      if (darf && d < 2.1) { e.zug = GA[wahl(e.zuege)]; if (e.zug.rennen && d < 1.6) e.zug = GA[e.zuege[0]]; e.zustand = "angriff"; e.zt = 0; e.getroffenS = false; e.cd = (2.2 - e.aggro) * (e.raserei ? .5 : 1) + Math.random() * 1.2; e.blink = hat("k_augen"); }
      else if (darf && e.zuege.includes("rammen") && d > 5 && d < 9 && Math.random() < dt * .5) { e.zug = GA.rammen; e.zustand = "angriff"; e.zt = 0; e.getroffenS = false; e.cd = 2.5; e.blink = true; }
      else if (!darf && Math.random() < dt * .05 && d < 7) { e.zug = GA.spott; e.zustand = "angriff"; e.zt = 0; }
      // Blocken, wenn die Katze zuschlägt
      if (S.zustand === "angriff" && S.zt < .08 && d < 2.4 && !e.blockVersucht) { e.blockVersucht = true; if (Math.random() < e.blockChance) { e.zustand = "block"; e.zt = 0; } }
      if (S.zustand !== "angriff") e.blockVersucht = false;
      if (TYPEN[e.typ].flieht && e.hp < e.hpMax * .25 && !e.boss) { e.zustand = "flucht"; e.zt = 0; sprechblase(`${e.name}: „${wahl(["Ich hau ab!", "Mama!", "Das war's nicht wert!"])}“`); }
    } else if (e.zustand === "block") { ziel = P_BLOCK; rate = 20; e.th += winkelDiff(e.th, zuSpieler) * Math.min(1, 8 * dt); if (e.zt > .7) { e.zustand = "kreisen"; e.zt = 0; } }
    else if (e.zustand === "angriff") {
      const z = e.zug, t = e.zt;
      if (t < (z.treffer[0]?.t0 ?? .3) - .05 && !z.rennen) e.th += winkelDiff(e.th, zuSpieler) * Math.min(1, 6 * dt);   // während des Ausholens zielen
      const fx = -Math.sin(e.th), fz = -Math.cos(e.th);
      for (const [a, b, dd] of z.vor) if (t > a && t - dt < b) { let dist = dd * (Math.min(t, b) - Math.max(t - dt, a)) / (b - a); if (!z.rennen && d < 1.1) dist = 0; bewegen(e, fx * dist, fz * dist, .35); }
      e.ky = 0; for (const [a, b, h] of z.huepf || []) if (t > a && t < b) e.ky = Math.sin((t - a) / (b - a) * Math.PI) * h;
      e.drehOff = z.dreh && t > z.dreh[0] && t < z.dreh[1] ? z.dreh[2] * sstep(z.dreh[0], z.dreh[1], t) : 0;
      for (const h of z.treffer) {
        if (t < h.t0 || t - dt > h.t1) continue; if (!h.alle && e.getroffenS) continue; if (h.alle && t - (e.letzterTrefferS || -9) < h.alle) continue;
        const c = (dx * fx + dz * fz) / (d || 1);
        if (d < h.reich * 1.1 && (h.winkel < -.5 || c > h.winkel) && Math.abs(S.ky) < 1.2) { if (trefferAufSpieler(e, h)) { e.getroffenS = !h.alle; e.letzterTrefferS = t; if (h.alle) e.getroffenS = false; } }
      }
      if (z.beben && t >= z.beben && t - dt < z.beben) { vr.wackeln = .6; staubPuff(e.x, e.y + .2, e.z, 12, "#d9cfbf", 1.1, 5, .5); }
      const k = z.keys; let i = 0; while (i < k.length - 1 && k[i + 1][0] <= t) i++; const [t0, p0] = k[i], [t1, p1] = k[Math.min(i + 1, k.length - 1)];
      ziel = poseMisch(p0, p1, t1 > t0 ? sstep(0, 1, (t - t0) / (t1 - t0)) : 1, e.tmp ??= poseKopie(P_STAND)); rate = 30;
      if (t >= z.dauer) { e.zug = null; e.zustand = "kreisen"; e.zt = 0; e.drehOff = 0; e.ky = 0; }
    } else if (e.zustand === "getroffen") {
      bewegen(e, e.vx * dt, e.vz * dt, .35); e.vx *= Math.exp(-6 * dt); e.vz *= Math.exp(-6 * dt); ziel = e.trefferPose || P_TREFFER; rate = 26;
      if (e.zt > e.stun) { e.zustand = "kreisen"; e.zt = 0; e.cd = Math.max(e.cd, .3); }
    } else if (e.zustand === "gegriffen") { ziel = P_GEGRIFFEN; rate = 14; }
    else if (e.zustand === "fliegt") {
      e.flug += dt; e.vy -= 20 * dt; e.ky = Math.max(0, e.ky + e.vy * dt); const ok = bewegen(e, e.vx * dt, e.vz * dt, .35); e.vx *= Math.exp(-1.2 * dt); e.vz *= Math.exp(-1.2 * dt);
      if (!ok && Math.hypot(e.vx, e.vz) > 4) { e.vx *= -.3; e.vz *= -.3; tonEffekt("boing", 12); comicText("BONK!", e.x, e.y + 1.5, e.z); staubPuff(e.x, e.y + 1, e.z, 5, "#e9e1d2", .6, 3); }
      if (e.wucht) for (const g of G.liste) if (g !== e && lebend(g) && g.zustand !== "fliegt" && Math.hypot(g.x - e.x, g.z - e.z) < 1.2) { const l = Math.hypot(e.vx, e.vz) || 1; trefferAufGegner(g, {schaden: 15, stoss: 6, nieder: true, schwer: true, text: "MITGERISSEN!"}, [e.vx / l, e.vz / l]); }
      ziel = P_LIEGEN; rate = 10; e.kipp = lerp(e.kipp || 0, +Math.PI / 2, Math.min(1, 8 * dt));
      if (e.ky <= 0 && e.flug > .15) { e.ky = 0; staubPuff(e.x, e.y + .2, e.z, 6, "#e9e1d2", .8, 3); tonEffekt("landung"); vr.wackeln = Math.max(vr.wackeln || 0, .25); e.wucht = false;
        if (e.ko) { e.zustand = "ko"; e.zt = 0; gegnerKO(e); } else { e.zustand = "liegt"; e.zt = 0; } }
    } else if (e.zustand === "liegt") { ziel = P_LIEGEN; e.kipp = +Math.PI / 2; if (e.zt > 1.3) { e.zustand = "aufstehen"; e.zt = 0; e.unverw = .5; } }
    else if (e.zustand === "aufstehen") { e.kipp = lerp(+Math.PI / 2, 0, sstep(0, .55, e.zt)); ziel = P_STAND; if (e.zt > .6) { e.zustand = "kreisen"; e.kipp = 0; e.zt = 0; e.cd = .4; } }
    else if (e.zustand === "ko") { ziel = P_LIEGEN; e.kipp = +Math.PI / 2; if (Math.random() < dt * 3) staubPuff(e.x, e.y + .6, e.z, 1, "#ffe14d", .25, .8, 1.5); if (e.zt > 2.2) e.weg = (e.weg || 0) + dt; }
    else if (e.zustand === "flucht") {
      const w = Math.atan2(dx, dz); e.th += winkelDiff(e.th, w) * Math.min(1, 6 * dt); bewegen(e, -Math.sin(e.th) * 5 * dt, -Math.cos(e.th) * 5 * dt, .35); e.lauf += dt * 10; ziel = laufPose(e.lauf, 1, false); ziel = {...ziel, al: [.3, 0, -2.6], ar: [.3, 0, 2.6]};
      if (d > 25) e.weg = (e.weg || 0) + dt;
    }
    if (e.zustand !== "heat") poseMisch(e.pose, ziel, Math.min(1, rate * dt), e.pose);
    // Blinken vor dem Angriff (Katzenaugen)
    e.blinkt = e.zustand === "angriff" && e.blink && e.zug?.treffer[0] && e.zt < e.zug.treffer[0].t0 && e.zt > e.zug.treffer[0].t0 - .3;
  }
  // entfernen: nach K.O. ausgeblendet (Geld fliegt zur Katze), Flüchtige außer Sicht
  for (const e of [...G.liste]) if ((e.weg || 0) > .5) gegnerWeg(e);
  // Kampfende
  if (G.kampf && !G.liste.some(e => lebend(e) && e.zustand !== "flucht")) { for (const e of G.liste) if (e.zustand === "flucht") e.weg = 1; kampfEnde(true); }
  if (G.kampf && Math.hypot(S.x - (G.zx ?? S.x), S.z - (G.zz ?? S.z)) > 80) { for (const e of [...G.liste]) gegnerWeg(e); G.kampf = false; G.boss = null; vr.fluchtVon = null; meldungZeigen("Du bist entkommen – keine Beute.", "gelb"); }
}
function gegnerKO(e) {
  G.besiegt++; G.beute += e.geld; heatDazu(15);
  comicText(`+${e.geld} €`, e.x, e.y + 1.6, e.z, "geld"); tonEffekt("geld"); staubPuff(e.x, e.y + .8, e.z, 8, "#ffd23f", .45, 4, 3);
}

// ---------- Zeichnen ----------
function figurZeichnen(g, o, pose, kipp, extraY, dreh, blink) {
  poseSetzen(g, pose); g.rotation.order = "YXZ"; g.rotation.set(kipp || 0, o.th + (dreh || 0), 0);
  // beim Liegen um die Körpermitte kippen (die Figur liegt dann flach auf dem Boden)
  const liegen = Math.abs(kipp || 0) / (Math.PI / 2), sk = g.scale.x;
  g.position.set(o.x, (o.y ?? bodenY(o.x, o.z)) + (extraY || 0) + liegen * .25 * sk, o.z);
  if (g.userData.haupt) g.userData.haupt.material.emissive?.setRGB(blink ? .6 : 0, blink ? .5 : 0, blink ? .1 : 0);
}
K.zeichnen = dt => {
  if (!K.aktiv) return;
  const LIEGEN = ["fliegt", "liegt", "aufstehen", "ko"];
  if (K.zuFuss && K.figur) {
    S.y = bodenY(S.x, S.z); if (!LIEGEN.includes(S.zustand) && S.kipp) S.kipp = Math.abs(S.kipp) < .02 ? 0 : lerp(S.kipp, 0, Math.min(1, 10 * dt));   // nie gekippt stehen bleiben
    figurZeichnen(K.figur, S, S.pose, S.kipp, (S.ky || 0) + (S.bob || 0) - (S.duck || 0), S.drehOff, false);
    const hm = heatModus(); K.figur.userData.haupt.material.emissive?.setRGB(hm ? .12 : 0, hm ? .18 : 0, hm ? .35 : 0);
    if (hm && Math.random() < dt * 14) staubPuff(S.x + (Math.random() - .5) * .8, S.y + .3 + Math.random() * 1.6, S.z + (Math.random() - .5) * .8, 1, Math.random() < .5 ? "#7fd3ff" : "#3d8bff", .25, .5, 2.5);   // Heat-Aura
    objektZeichnen();
  }
  for (const e of G.liste) {
    e.y = bodenY(e.x, e.z); if (!LIEGEN.includes(e.zustand) && e.zustand !== "heat" && e.kipp) e.kipp = Math.abs(e.kipp) < .02 ? 0 : lerp(e.kipp, 0, Math.min(1, 10 * dt));
    figurZeichnen(e.g, e, e.pose, e.kipp, e.ky || 0, e.drehOff, e.blinkt);
    const sk = e.basis * (e.weg ? Math.max(.001, 1 - e.weg / .5) : 1); e.g.scale.setScalar(sk);
    if (e.raserei) e.g.userData.haupt.material.emissive?.setRGB(.35 + Math.sin(vr.uhr * 10) * .1, .02, 0);
  }
  hudUpdateK();
};
function hudUpdateK() {
  if (!hud) return;
  const zeigen = K.zuFuss && vr.zustand !== "menue" && vr.zustand !== "ende"; hud.classList.toggle("an", zeigen);
  if (!zeigen) return;
  if (K.nameKey !== S.stil + vr.fahrerSkin) { K.nameKey = S.stil + vr.fahrerSkin; $("#khName").textContent = (SKIN_NAMEN[vr.fahrerSkin] || "Die Katze").toUpperCase(); const st = STILE[S.stil]; $("#khStil").innerHTML = `${st.icon} ${esc(st.name)}`; $("#khStil").style.color = st.farbe; }
  const lp = S.hp / S.hpMax * 100; $("#khLeben").style.width = lp + "%"; const weg = $("#khLebenWeg"); if (!(S.lebenWegT > 0)) { K.lebenWeg = lerp(K.lebenWeg ?? lp, lp, .08); } weg.style.width = Math.max(lp, K.lebenWeg ?? lp) + "%";
  $("#khLeben").parentElement.classList.toggle("knapp", lp < 25);
  const mh = maxHeat(), n = mh / 100, hb = $("#khHeat");
  if (hb.children.length !== n) hb.innerHTML = "<i><b></b></i>".repeat(n);
  [...hb.children].forEach((c, i) => { const f = kl((S.heat - i * 100) / 100, 0, 1); c.firstChild.style.width = f * 100 + "%"; c.classList.toggle("voll", f >= 1); });
  hb.classList.toggle("modus", heatModus());
  K.geldAnz = lerp(K.geldAnz ?? daten.geld, daten.geld + (G.kampf ? G.beute : 0), .2); $("#khGeld").textContent = `${Math.round(K.geldAnz).toLocaleString("de-DE")} €`;
  // Stilwahl am Rand
  const stilKey = S.stil + hat("w_frei") + hat("d_frei") + PAD.aktiv + PAD.art;
  if (K.stilKey !== stilKey) { K.stilKey = stilKey; $("#khStile").innerHTML = Object.entries(STILE).map(([k, s]) => `<span class="${k === S.stil ? "an" : ""}${s.skill && !hat(s.skill) ? " zu" : ""}" style="--f:${s.farbe}">${taste(s.taste)}${s.icon}</span>`).join(""); }
  // Ziel-Leiste (Boss oder anvisierter Gegner)
  const z = (G.bossE && lebend(G.bossE) && G.kampf) ? G.bossE : (K.ziel && lebend(K.ziel) && G.kampf) ? K.ziel : null, zb = $("#khZiel");
  zb.hidden = !z;
  if (z) { $("#khZName").textContent = z.name; $("#khZTitel").textContent = z.titel || ""; const p = z.hp / z.hpMax * 100; $("#khZLeben").style.width = p + "%"; z.lebenWeg = lerp(z.lebenWeg ?? p, p, .06); $("#khZLebenWeg").style.width = z.lebenWeg + "%"; zb.classList.toggle("boss", !!z.boss); }
  // kleine Lebensleisten über den Gegnern
  for (const e of G.liste) { const p = e.leiste; if (!p) continue; const s = lebend(e) && G.kampf && e !== z ? zuBild(e.x, e.y + 2.35 * e.basis + (e.ky || 0), e.z) : null; p.style.display = s ? "" : "none"; if (s) { p.style.transform = `translate(${s[0]}px,${s[1]}px)`; p.firstChild.style.width = e.hp / e.hpMax * 100 + "%"; } }
  // Aufforderungen: Heat-Aktion, Einsteigen
  const pr = $("#khPrompt"); let text = null, pos = null;
  if (K.heatMoeglich && !K.heat) { const e = K.heatMoeglich.e; text = `${taste("RT")}<b>HEAT</b><small>${esc(HEAT_AKTIONEN[K.heatMoeglich.art].name)}</small>`; pos = zuBild(e.x, e.y + 2.7 * e.basis, e.z); pr.className = "kh-prompt heat"; }
  else if (!G.kampf && autoNahe()) { text = `${taste("Y", "F")}<b>Einsteigen</b>`; pos = zuBild(vr.auto.x, vr.auto.y + 2.4, vr.auto.z); pr.className = "kh-prompt"; }
  else if (!G.kampf && !S.objekt && objektNah() && S.zustand === "frei") { const o = objektNah(); text = `${taste("B")}<b>Aufheben</b>`; pos = zuBild(o.x, o.y + 1.8, o.z); pr.className = "kh-prompt klein"; }
  pr.hidden = !text || !pos; if (text && pos) { if (pr.dataset.t !== text) { pr.innerHTML = text; pr.dataset.t = text; } pr.style.transform = `translate(${pos[0]}px,${pos[1]}px)`; }
  // Steuerhilfe unten
  const h = $("#khHilfe"), hilfe = S.griff ? `${taste("X")} Knie ${taste("Y")} Werfen` : S.objekt ? `${taste("X")} Zuschlagen ${taste("Y")} Werfen ${taste("B")} Fallen lassen` : G.kampf ? `${taste("X")} Schlag ${taste("Y")} Finisher ${taste("A")} Ausweichen ${taste("B")} Greifen ${taste("LB")} Block` : `${taste("BACK")} Skilltree ${taste("START")} Pause`;
  if (h.dataset.t !== hilfe) { h.innerHTML = hilfe; h.dataset.t = hilfe; }
}
const autoNahe = () => K.zuFuss && Math.hypot(vr.auto.x - S.x, vr.auto.z - S.z) < 3.6;
function autoNah() { if (!autoNahe()) return false; einsteigen(); return true; }

// ---------- Kamera zu Fuß ----------
K.kam = {yaw: 0, pitch: .32, dist: 5.6, manuellT: 0};
K.kamera = dt => {
  const k = vr.kam, c = K.kam; if (!K.figur) return;
  const ein = K.letzteEin || {kx: 0, ky: 0};
  if (Math.abs(ein.kx) > .05 || Math.abs(ein.ky) > .05) { c.yaw -= ein.kx * 2.6 * dt; c.pitch = kl(c.pitch + ein.ky * 1.4 * dt, -.1, 1.05); c.manuellT = 1.6; }
  c.manuellT = Math.max(0, c.manuellT - dt);
  const ziel = (K.zielFest > 0 && K.ziel && lebend(K.ziel)) ? K.ziel : G.kampf ? (zielWaehlen(null, null, 10) || null) : null;
  if (c.manuellT <= 0 && !K.heat) {
    if (ziel) { const w = Math.atan2(S.x - ziel.x, S.z - ziel.z); c.yaw += winkelDiff(c.yaw, w + .35) * Math.min(1, 1.6 * dt); }   // Gegner und Katze im Bild
    else if (Math.hypot(S.vx, S.vz) > 2) c.yaw += winkelDiff(c.yaw, S.th) * Math.min(1, 1.2 * dt);   // beim Laufen langsam hinter die Katze
  }
  let fx = S.x, fy = S.y + 1.35 + (S.ky || 0) * .5, fz = S.z;
  if (ziel && !K.heat) { fx = lerp(fx, ziel.x, .3); fz = lerp(fz, ziel.z, .3); }
  let dist = c.dist + (G.kampf ? .8 : 0) + (G.boss ? 1 : 0), yaw = c.yaw, pitch = c.pitch;
  if (K.heat) {   // Heat-Aktion: Kamera seitlich, nah und tief, langsam kreisend
    const e = K.heat.e; fx = (S.x + e.x) / 2; fz = (S.z + e.z) / 2; fy = S.y + 1.1;
    K.heatYaw = K.heatYaw ?? (S.th + Math.PI / 2 * (Math.random() < .5 ? 1 : -1)); K.heatYaw += dt * .35; yaw = K.heatYaw; pitch = .12; dist = 4.4;
  } else K.heatYaw = null;
  const px = fx + Math.sin(yaw) * Math.cos(pitch) * dist, pz = fz + Math.cos(yaw) * Math.cos(pitch) * dist, py = fy + Math.sin(pitch) * dist;
  const tt = kamSicht(fx, fy, fz, px, Math.max(py, bodenY(px, pz) + .6), pz), t = tt < 1 ? Math.max(.12, tt - .05) : 1;
  const zx = lerp(fx, px, t), zy = Math.max(lerp(fy, py, t), bodenY(lerp(fx, px, t), lerp(fz, pz, t)) + .5), zz = lerp(fz, pz, t);
  K.kp ??= new T.Vector3(zx, zy, zz); const f = 1 - Math.exp(-(K.heat ? 5 : 10) * dt); K.kp.set(lerp(K.kp.x, zx, f), lerp(K.kp.y, zy, f), lerp(K.kp.z, zz, f));
  { const t2 = kamSicht(fx, fy, fz, K.kp.x, K.kp.y, K.kp.z); if (t2 < 1) { const q = Math.max(.12, t2 - .04); K.kp.set(lerp(fx, K.kp.x, q), lerp(fy, K.kp.y, q), lerp(fz, K.kp.z, q)); } }
  const w = vr.wackeln || 0; vr.wackeln = Math.max(0, w - dt * 2.5);
  let cx = K.kp.x + (Math.random() - .5) * w * .4, cy = K.kp.y + (Math.random() - .5) * w * .4, cz = K.kp.z;
  K.blick ??= new T.Vector3(fx, fy, fz); K.blick.lerp((K.blickZiel ??= new T.Vector3()).set(fx, fy, fz), Math.min(1, 12 * dt));
  const ib = vr.intro;   // Kamerafahrt vom Rundflug herunter
  if (ib) { ib.t += dt; const g = Math.min(1, ib.t / 1.8), h = sstep(0, .8, g), hy = sstep(.3, 1, g); cx = lerp(ib.x, cx, h); cz = lerp(ib.z, cz, h); cy = lerp(ib.y, cy, hy);
    k.position.set(cx, cy, cz); k.lookAt(lerp(ib.lx, K.blick.x, sstep(0, .75, g)), lerp(ib.ly, K.blick.y, sstep(0, .75, g)), lerp(ib.lz, K.blick.z, sstep(0, .75, g))); k.fov = lerp(ib.fov, 60, h); k.updateProjectionMatrix(); if (g >= 1) vr.intro = null; return; }
  k.position.set(cx, cy, cz); k.lookAt(K.blick); k.fov = lerp(k.fov, K.heat ? 50 : G.kampf ? 62 : 58, Math.min(1, 4 * dt)); k.updateProjectionMatrix();
};

// ---------- Hauptschleife zu Fuß ----------
K.update = echt => {
  if (!K.aktiv) return;
  // Zeit: kurzer Treffer-Stopp, Zeitlupe bei perfektem Ausweichen, Heat-Aktionen und Boss-K.O.
  K.stopp = Math.max(0, (K.stopp || 0) - echt); K.zeitlupe = Math.max(0, (K.zeitlupe || 0) - echt);
  const skala = K.stopp > 0 ? .06 : K.zeitlupe > 0 ? .35 : 1, dt = echt * skala; K.dt = dt;
  const ein = eingabe(); K.letzteEin = ein;
  if (ein.pause) { pause(true); return; }
  if (ein.skills) { K.menue("skills"); return; }
  if (ein.einsteigen && !G.kampf && autoNahe() && !(S.zustand === "angriff")) { einsteigen(); return; }
  spielerUpdate(dt, ein);
  gegnerUpdate(dt); geworfeneObjekte();
  // Charaktere nicht ineinander
  for (const e of G.liste) { if (!lebend(e) || e.zustand === "gegriffen" || e.zustand === "heat" || e.zustand === "fliegt") continue; const dx = e.x - S.x, dz = e.z - S.z, d = Math.hypot(dx, dz); if (d < .95 && d > .01) { const p = (.95 - d) / 2; bewegen(e, dx / d * p, dz / d * p, .35); bewegen(S, -dx / d * p, -dz / d * p); } }
  // Verkehr: wer auf der Fahrbahn steht, wird umgefahren
  for (const n of vr.verkehr) { if (Math.hypot(n.x - S.x, n.z - S.z) < 1.9 && (n.vAkt || 0) > 3 && !["fliegt", "liegt", "ko", "heat"].includes(S.zustand) && !(S.unverw > 0)) { const fx = -Math.sin(n.th), fz = -Math.cos(n.th); trefferAufSpieler({x: n.x - fx, z: n.z - fz, kraft: 1}, {schaden: 12, stoss: 8, hoch: 4, nieder: true, schwer: true, unblockbar: true}); tonEffekt("hupe"); comicText("HUUUP!", n.x, bodenY(n.x, n.z) + 2, n.z, "gross"); n.knapp = 3; }
    for (const e of G.liste) if (lebend(e) && e.zustand !== "fliegt" && Math.hypot(n.x - e.x, n.z - e.z) < 1.9 && (n.vAkt || 0) > 3) { const fx = -Math.sin(n.th), fz = -Math.cos(n.th); trefferAufGegner(e, {schaden: 25, stoss: 9, hoch: 5, nieder: true, schwer: true, text: "ÜBERFAHREN!"}, [fx, fz]); } }
  // Fokus für Passanten, Tauben, Karte
  vr.fluchtVon = G.kampf ? {x: S.x, z: S.z} : null; if (G.kampf) { G.zx ??= S.x; G.zz ??= S.z; } else { G.zx = G.zz = null; }
  // Heilung und Heat außerhalb von Kämpfen
  if (!G.kampf && S.zustand !== "ko") { S.hp = Math.min(S.hpMax, S.hp + (hat("k_schnurr") ? 9 : 3) * dt); S.heat = Math.max(0, S.heat - 6 * dt); }
  if (!G.kampf) for (const e of [...G.liste]) if (Math.hypot(e.x - S.x, e.z - S.z) > 75) gegnerWeg(e);
  // Begegnungen
  if (!G.kampf && !G.liste.length && S.zustand === "frei") {
    G.begegnungT -= dt;
    for (const b of K.bossOrte()) { if (G.liste.length) break; const neu = !daten.bosse[b.id] || Date.now() - daten.bosse[b.id] > 10 * 60000; if (neu && Math.hypot(b.p[0] - S.x, b.p[1] - S.z) < 45) bossWecken(b); }
    if (!G.liste.length && G.begegnungT <= 0) { G.begegnungT = 35 + Math.random() * 40; const typ = wahl(FEINDLICH); gruppeSpawnen(typ, 2 + Math.floor(Math.random() * 3), Math.random() < .35); }
    // feindselige Passanten pöbeln, wenn man ihnen zu nahe kommt
    for (const p of vr.passanten) { if (p.gepruefT || !["punk", "metal", "glatze"].includes(p.typ) || p.weg) continue; if (Math.hypot(p.x - S.x, p.z - S.z) < 3.2) { p.gepruefT = true; if (Math.random() < .35) { sprechblase(`${PASSANTEN[p.typ].name}: „${wahl(TYPEN[p.typ].ruf)}“`); passantenZuGegnern(p); kampfBeginnen("", GRUPPEN[p.typ]); } break; } }
  }
  if (G.kampf) G.begegnungT = Math.max(G.begegnungT, 25);
};
K.karte = (g, X, Z, s, zoom) => {   // Minikarte: Bosse, Gegner, geparkter Volvo
  const r = n => n * s / zoom;
  if (K.zuFuss) { g.fillStyle = "#ffe14d"; g.strokeStyle = "#111"; g.lineWidth = r(2); g.beginPath(); g.rect(X(vr.auto.x) - r(5), Z(vr.auto.z) - r(3.5), r(10), r(7)); g.fill(); g.stroke(); }
  for (const b of K.bossOrte()) { const besiegt = daten.bosse[b.id]; g.fillStyle = besiegt ? "#9aa0a6" : "#ff2e88"; g.beginPath(); g.arc(X(b.p[0]), Z(b.p[1]), r(7), 0, 7); g.fill(); g.lineWidth = r(2.5); g.stroke(); g.fillStyle = "#fff"; g.font = `bold ${r(9)}px system-ui`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(besiegt ? "✓" : "☠", X(b.p[0]), Z(b.p[1]) + r(.5)); }
  for (const e of G.liste) if (lebend(e)) { g.fillStyle = e.boss ? "#ff2e88" : "#ff4136"; g.beginPath(); g.arc(X(e.x), Z(e.z), r(e.boss ? 5 : 3.5), 0, 7); g.fill(); }
};

// ---------- Ein- und Aussteigen, Start, Ende ----------
function figurAnlegen() {
  if (K.figur) entsorgen(K.figur);
  K.figur = katzeKaempferBauen(vr.fahrerSkin || "standard"); vr.szene.add(K.figur);
}
function zuFussSetzen(x, z, th) {
  S.x = x; S.z = z; S.y = bodenY(x, z); S.th = th; S.vx = S.vz = 0; S.zustand = "frei"; S.zt = 0; S.zug = null; S.kipp = 0; S.ky = 0;
  K.zuFuss = true; vr.fokus = S; K.figur.visible = true; K.kam.yaw = th; K.kp = null; K.blick = null;
  if (vr.auto3d?.katze) vr.auto3d.katze.visible = false;   // die Fahrerin ist ja ausgestiegen
  document.body.classList.add("kampf-fuss");
}
function aussteigen() {
  const a = vr.auto; if (!K.aktiv || K.zuFuss || Math.hypot(a.vx, a.vz) > 4 || !a.boden) { if (K.aktiv && !K.zuFuss) meldungZeigen("Erst anhalten, dann aussteigen!", "gelb"); return; }
  const rx = Math.cos(a.th), rz = -Math.sin(a.th);
  for (const sd of [-1, 1]) { const x = a.x + rx * sd * 2, z = a.z + rz * sd * 2; if (!hindernisBei(x, z, bodenY(x, z), .4) && wasserBei(x, z) == null) { a.vx = a.vz = 0; zuFussSetzen(x, z, a.th); staubPuff(x, bodenY(x, z) + .3, z, 5, "#e9e1d2", .5, 2); tonEffekt("klong"); return; } }
  meldungZeigen("Hier ist kein Platz zum Aussteigen.", "gelb");
}
K.aussteigen = aussteigen;
function einsteigen() {
  if (G.kampf) return;
  if (S.objekt) objektFallen();
  for (const e of [...G.liste]) gegnerWeg(e); G.boss = null; G.bossE = null;
  K.zuFuss = false; vr.fokus = null; K.figur.visible = false; if (vr.auto3d?.katze) vr.auto3d.katze.visible = true;
  document.body.classList.remove("kampf-fuss"); vr.kamPos = null; vr.kamTh = null; tonEffekt("einsteigen"); hudUpdateK();
  const a = vr.auto; a.vx = a.vz = 0; a.boden = true;
}
K.nachTeleport = () => { if (!K.aktiv) return; for (const e of [...G.liste]) gegnerWeg(e); G.kampf = false; G.boss = null; vr.fluchtVon = null; if (K.zuFuss) { const a = vr.auto, rx = Math.cos(a.th), rz = -Math.sin(a.th); zuFussSetzen(a.x - rx * 2, a.z - rz * 2, a.th); } };
K.starten = () => {
  hudBauen(); figurAnlegen(); K.aktiv = true; Object.assign(daten, lsGet(SPEICHER, {}));
  S.hpMax = maxLeben(); S.hp = S.hpMax; S.heat = 0; S.stil = "kater"; S.objekt = null; S.griff = null;
  for (const e of [...G.liste]) gegnerWeg(e); G.kampf = false; G.boss = null; G.begegnungT = 25;
  const a = vr.auto, rx = Math.cos(a.th), rz = -Math.sin(a.th); zuFussSetzen(a.x - rx * 2.2, a.z - rz * 2.2, a.th);
  document.body.classList.add("kampf-modus");
  setTimeout(() => { if (K.aktiv) banner("STRASSENKAMPF", "Tübingen · " + (PAD.aktiv ? "Controller bereit" : "Mit Controller am besten – oder Tastatur") + ` · ${taste("BACK")} Skilltree`, "start"); }, vr.intro ? 1500 : 100);
  if (document.body.classList.contains("touch") && !PAD.gp) setTimeout(() => meldungZeigen("Für den Straßenkampf brauchst du einen Controller (per Bluetooth verbinden) oder eine Tastatur.", "gelb"), 2000);
  if (!lsGet("kampfHilfeGesehen", false)) { lsSet("kampfHilfeGesehen", true); setTimeout(() => { if (K.aktiv && vr.zustand === "spiel") K.menue("hilfe"); }, 3200); }
};
K.beenden = () => {
  if (!K.aktiv && !K.figur) return;
  for (const e of [...G.liste]) gegnerWeg(e); G.kampf = false; G.boss = null; vr.fluchtVon = null;
  if (S.objekt) { S.objekt.getragen = false; S.objekt = null; }
  if (K.figur) { entsorgen(K.figur); K.figur = null; }
  K.aktiv = false; K.zuFuss = false; vr.fokus = null; K.heat = null; if (vr.auto3d?.katze) vr.auto3d.katze.visible = true;
  document.body.classList.remove("kampf-fuss", "kampf-modus", "kampf-heat-aktion"); if (hud) hud.classList.remove("an"); if (menueEl) menueEl.hidden = true;
};
// für Tests
K._intern = {trefferAufSpieler, PUFFER, S, G, daten, PL, GA, SKILLS, BOSSE, gegnerNeu, kampfBeginnen, heatMoeglich, trefferAufGegner, speichern, hat};
})();
