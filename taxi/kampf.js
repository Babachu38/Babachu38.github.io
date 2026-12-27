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
  dick: {name: "Dicker Kater", icon: "🐾", farbe: "#ff2e88", text: "Langsam und schwer: Superpanzerung, Bauchklatscher, Möbel als Waffen und Erdbeben."},
  kombo: {name: "Kombos", icon: "🌀", farbe: "#b36bff", text: "Extravagante Kombo-Verlängerungen: im richtigen Moment noch einmal den schweren Angriff drücken."}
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
  {id: "x_konter", ast: "kombo", pos: [0, 0], n: "Krallengewitter", t: "Nach perfektem Ausweichen oder Blocken: schwerer Angriff = 14 Krallenhiebe in Zeitlupe und ein Aufwärtsschlitzer.", k: 1500},
  {id: "x_himmel", ast: "kombo", pos: [1, 0], n: "Himmelssalto", t: "Nach Aufwärtshaken, Salto-Tritt oder Fliegendem Knie: schwerer Angriff = Salto hinterher und den Gegner in den Boden rammen.", k: 2000},
  {id: "x_donner", ast: "kombo", pos: [2, 0], n: "Donnerpfote & Bodenstampfer", t: "Nach dem Grundfinisher: Donnerpfote mit Schockwelle. Nach dem Feger: Bodenstampfer auf alle am Boden.", k: 2000},
  {id: "x_wirbel", ast: "kombo", pos: [0, 1], n: "Breakdance-Wirbel", t: "Wirbelwind: nach Pfotenhagel oder Radschlag noch einmal schwer = Breakdance mit Dauertreffern rundum.", k: 3500, v: ["x_konter"]},
  {id: "x_tornado", ast: "kombo", pos: [1, 1], n: "Tornado-Tritt", t: "Nach dem Drehtritt: dreifacher Wirbeltritt nach oben, der alles um dich herum erwischt.", k: 4000, v: ["x_himmel"]},
  {id: "x_kanone", ast: "kombo", pos: [2, 1], n: "Katzenkanone", t: "Nach der Doppelpfote: die Katze schießt sich selbst als Kanonenkugel durch die Gegner.", k: 5000, v: ["x_donner"]},
  {id: "x_rutsche", ast: "kombo", pos: [0, 2], n: "Bauchrutsche", t: "Dicker Kater: nach Bauchklatscher, Erdbeben oder Sumo-Sprung eine Bauchrutsche quer durch die Gruppe.", k: 3500, v: ["x_wirbel"]},
  {id: "x_heat", ast: "kombo", pos: [1, 2], n: "Kombo-Rausch", t: "Im Heat-Modus machen Kombo-Verlängerungen 50 % mehr Schaden und enden in Zeitlupe.", k: 7000, v: ["x_tornado", "x_kanone"]},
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
  werfen: Z(.6, [[0, P_GREIF], [.18, {rv: -.2, rd: -1.2, alv: 1.6, arv: 1.6, als: .4, ars: .4}], [.32, {rv: .3, rd: 1.1, alv: 1.4, arv: 1.4, als: -.3, ars: -.3}], [.58, P_STAND]], {kette: .45, griffWurf: .3, ton: "wusch"}),
  // ===== Spezialangriffe und Kombo-Verlängerungen (mit Nachbildern, Schwungbögen, Kamera und Zeitlupe) =====
  // Straßenkater
  donner: Z(.75, [[0, P_STAND], [.14, {rv: -.25, alv: 3.0, arv: 3.0, als: .15, ars: .15, blv: .4, brv: .4}], [.3, {rv: .7, alv: 1.0, arv: 1.0, als: -.1, ars: -.1, blv: .5, brv: -.4}], [.48, {rv: .7, alv: 1.0, arv: 1.0, blv: .5, brv: -.4}], [.73, P_STAND]],
    {treffer: [{t0: .28, t1: .36, reich: 2.7, winkel: -1, schaden: 30, stoss: 6, hoch: 5, stun: 1.1, nieder: true, schwer: true, text: "DONNERPFOTE!"}], huepf: [[.05, .3, 1.2]], vor: [[.05, .28, .6]], beben: .3, blitz: .3, geister: [.08, .34],
     bogen: [[.29, 2.4, "h", "#ffe14d", 0], [.31, 1.4, "v", "#fff6a0", 0]], kamera: {zoom: .8, pitch: .22, fov: 6, dauer: .75}, kette: .55, ton: "hart", name: "DONNERPFOTE"}),
  himmel: Z(.8, [[0, {rv: .35, alv: .4, arv: .4, als: .4, ars: .4, blv: .9, brv: .9}], [.12, {rv: .2, alv: 2.8, arv: 2.8, als: .2, ars: .2, blv: 1.4, brv: 1.4}], [.3, {rv: .3, alv: 2.2, arv: 2.2, blv: 1.6, brv: -.2}], [.4, {rv: .5, alv: .6, arv: .6, als: .8, ars: .8, blv: -.3, brv: 2.4}], [.58, {rv: .2, alv: 1, arv: 1, blv: .5, brv: .2}], [.78, P_STAND]],
    {treffer: [{t0: .3, t1: .46, reich: 2.2, winkel: .05, schaden: 26, stoss: 3, spike: true, abprall: true, stun: 1, nieder: true, schwer: true, text: "HIMMELSSALTO!"}], vor: [[.05, .4, .9]], huepf: [[.04, .62, 2.4]], salto: [.1, .42, Math.PI * 2], luft: true, luftHalten: [.04, .34],
     geister: [.05, .55], bogen: [[.36, 1.5, "v", "#ffe14d", 0]], kamera: {zoom: .72, pitch: -.18, fov: 8, dauer: .9}, blitz: .36, kette: .62, ton: "wusch", name: "HIMMELSSALTO"}),
  stampfer: Z(.8, [[0, P_STAND], [.12, {rv: .3, alv: 2.4, arv: 2.4, als: .6, ars: .6, blv: 1.2, brv: 1.2}], [.34, {rv: -.1, alv: 2.2, arv: 2.2, als: .9, ars: .9, blv: .1, brv: .1}], [.5, {rv: .4, alv: 1.2, arv: 1.2, als: .5, ars: .5, blv: .6, brv: .6}], [.78, P_STAND]],
    {treffer: [{t0: .34, t1: .42, reich: 2.4, winkel: -1, schaden: 28, stoss: 3, hoch: 4, abprall: true, stun: 1, nieder: true, schwer: true, text: "BODENSTAMPFER!"}], huepf: [[.04, .36, 2]], vor: [[.04, .34, 1.4]], dreh: [.06, .34, Math.PI * 2], beben: .36, blitz: .36,
     geister: [.05, .4], bogen: [[.36, 2.2, "h", "#ffe14d", 0]], kamera: {zoom: .8, pitch: .3, fov: 5, dauer: .8}, kette: .58, ton: "hart", name: "BODENSTAMPFER"}),
  tornado: Z(1.05, [[0, P_STAND], [.1, {rv: -.1, alv: .5, arv: .5, als: 1.4, ars: 1.4, brv: .3, brs: 1.5, blv: .1}], [.75, {rv: -.1, alv: .5, arv: .5, als: 1.4, ars: 1.4, brv: .3, brs: 1.5}], [.82, {rv: .3, alv: .8, arv: .8, als: .6, ars: .6, brv: 2.2, blv: -.2}], [.92, {rv: .3, brv: 2.2, blv: -.2, alv: .8, arv: .8}], [1.03, P_STAND]],
    {treffer: [{t0: .12, t1: .72, reich: 2.4, winkel: -1, schaden: 5, stoss: .6, hoch: 3.2, stun: .45, nieder: true, alle: .1, text: "WIRBEL!"}, {t0: .8, t1: .9, reich: 2.3, winkel: .2, schaden: 22, stoss: 9, hoch: 7, stun: 1.2, nieder: true, schwer: true, text: "TORNADO!"}], dreh: [.08, .75, Math.PI * 6], huepf: [[.08, .9, 1.6]], luft: true, vor: [[.06, .6, 1.2]], zielSprung: true,
     geister: [.08, .9], speed: [.1, .85], bogen: [[.2, 1.6, "h", "#ffe14d", 0], [.4, 1.7, "h", "#ff9f1c", 1], [.6, 1.8, "h", "#ffe14d", 2], [.84, 1.5, "v", "#ff2e88", 0]], kamera: {zoom: .7, pitch: -.08, fov: 8, dauer: 1.1}, blitz: .84, kette: .9, ton: "wusch", name: "TORNADO-TRITT"}),
  kanone: Z(1.0, [[0, P_STAND], [.22, {rv: .9, alv: -.6, arv: -.6, als: .3, ars: .3, blv: .9, brv: .9}], [.3, {rv: .2, alv: 2.9, arv: 2.9, als: -.1, ars: -.1, blv: -.2, brv: -.2}], [.72, {rv: .2, alv: 2.9, arv: 2.9, blv: -.2, brv: -.2}], [.84, {rv: .3, alv: 1.2, arv: 1.2, blv: .5, brv: .2}], [.98, P_STAND]],
    {treffer: [{t0: .3, t1: .72, reich: 1.8, winkel: .2, schaden: 38, stoss: 15, hoch: 5, stun: 1.3, nieder: true, schwer: true, durch: true, wucht: true, text: "KATZENKANONE!"}], vor: [[.28, .72, 6.5]], rennen: true, huepf: [[.26, .76, .9]], kippen: [[.26, .78, 1.3]],
     geister: [.25, .78], speed: [.25, .78], kamera: {zoom: .82, pitch: -.04, fov: -10, dauer: 1}, blitz: .42, kette: .84, ton: "wusch", name: "KATZENKANONE", panzer: true}),
  knieflug: Z(.7, [[0, P_STAND], [.08, {rv: .4, alv: .3, arv: .3, als: .6, ars: .6, blv: .5, brv: -.4}], [.22, {rv: -.15, alv: 1.6, arv: 1.6, als: .5, ars: .5, blv: 2.2, brv: -.3}], [.4, {rv: -.15, alv: 1.6, arv: 1.6, blv: 2.2, brv: -.3}], [.68, P_STAND]],
    {treffer: [{t0: .18, t1: .36, reich: 1.6, winkel: .3, schaden: 22, stoss: 5, hoch: 6.5, stun: 1, nieder: true, schwer: true, text: "FLIEGENDES KNIE!"}], vor: [[.04, .3, .8]], zielSprung: true, huepf: [[.06, .45, 1]], geister: [.03, .4], speed: [.03, .35], kette: .45, ton: "wusch", name: "FLIEGENDES KNIE"}),
  salto: Z(.7, [[0, P_STAND], [.08, {rv: .3, alv: .5, arv: .5, blv: .9, brv: .9}], [.2, {rv: -.6, alv: -.8, arv: -.8, als: .5, ars: .5, brv: 2.6, blv: .4}], [.4, {rv: -.2, alv: 1.4, arv: 1.4, blv: 1.2, brv: 1.2}], [.68, P_STAND]],
    {treffer: [{t0: .14, t1: .3, reich: 1.9, winkel: .25, schaden: 16, stoss: 2, hoch: 7.5, stun: 1, schwer: true, text: "SALTO!"}], huepf: [[.05, .5, 1.5]], salto: [.08, .48, -Math.PI * 2], vor: [[.03, .2, .3]], zielSprung: true, geister: [.05, .5], bogen: [[.2, 1.4, "v", "#ffe14d", 2]], kette: .45, ton: "wusch", name: "SALTO-TRITT"}),
  konter: Z(.45, [[0, P_STAND], [.05, {rv: .3, rd: .7, arv: 1.75, alv: .6, blv: -.3, brv: .5}], [.2, {rv: .3, rd: .7, arv: 1.75, alv: .6, blv: -.3, brv: .5}], [.43, P_STAND]],
    {treffer: [{t0: .04, t1: .12, reich: 2, winkel: .2, schaden: 18, stoss: 5, stun: 1, schwer: true, text: "KONTER!"}], vor: [[0, .08, .6]], blitz: .06, geister: [0, .15], kette: .25, ton: "hart", name: "KONTER"}),
  // Wirbelwind
  radschlag: Z(.65, [[0, P_STAND], [.08, {rv: .1, alv: 2.8, arv: 2.8, als: .4, ars: .4, bls: .8, brs: .8}], [.5, {alv: 2.8, arv: 2.8, als: .6, ars: .6, bls: 1.2, brs: 1.2}], [.63, P_STAND]],
    {treffer: [{t0: .12, t1: .26, reich: 1.9, winkel: -.2, schaden: 9, stoss: 2, stun: .6, text: "RAD!"}, {t0: .3, t1: .44, reich: 1.9, winkel: -.2, schaden: 11, stoss: 5, hoch: 5, stun: .9, nieder: true, schwer: true, text: "RADSCHLAG!"}], rolle: [.06, .5, Math.PI * 2], huepf: [[.06, .5, .9]], vor: [[.06, .5, 1.6]], zielSprung: true,
     geister: [.04, .55], bogen: [[.2, 1.3, "v", "#4fb0ff", 0], [.38, 1.4, "v", "#7fd3ff", 1]], kette: .45, ton: "wusch", name: "RADSCHLAG-TRITT"}),
  sturm: Z(.6, [[0, P_STAND], [.06, {rv: .6, alv: -.5, arv: -.5, als: .3, ars: .3, blv: .6, brv: -.6}], [.36, {rv: .6, alv: -.5, arv: -.5, blv: -.6, brv: .6}], [.45, {rv: .2, rd: .8, arv: 1.8, alv: .6, brv: .4}], [.58, P_STAND]],
    {treffer: [{t0: .08, t1: .38, reich: 1.6, winkel: .1, schaden: 10, stoss: 3, stun: .7, text: "ZISCH!"}, {t0: .4, t1: .48, reich: 1.9, winkel: .3, schaden: 12, stoss: 6, stun: .9, nieder: true, schwer: true, text: "STURMANSTURM!"}], vor: [[.04, .38, 5.5]], rennen: true,
     geister: [.03, .5], speed: [.03, .45], bogen: [[.42, 1.5, "h", "#4fb0ff", 0]], kette: .42, ton: "wusch", name: "STURMANSTURM"}),
  breakdance: Z(1.15, [[0, P_STAND], [.12, {rv: 1.1, alv: 1.7, arv: 1.7, als: .3, ars: .3, blv: 1.2, bls: 1.3, brv: .2, brs: 1.4}], [.9, {rv: 1.1, alv: 1.7, arv: 1.7, als: .3, ars: .3, blv: 1.2, bls: 1.3, brv: .2, brs: 1.4}], [1, {rv: -.3, alv: .4, arv: .4, als: 2.6, ars: 2.6}], [1.13, P_STAND]],
    {treffer: [{t0: .15, t1: .85, reich: 2.3, winkel: -1, schaden: 5, stoss: 1.2, hoch: 2.6, stun: .5, nieder: true, alle: .09, text: "WIRBEL!"}, {t0: .86, t1: .94, reich: 2.5, winkel: -1, schaden: 16, stoss: 8, hoch: 6, stun: 1, nieder: true, schwer: true, text: "BREAKDANCE!"}], dreh: [.1, .9, Math.PI * 8], ducken: [[.08, .95, .55]], vor: [[.06, .5, .8]], zielSprung: true,
     geister: [.1, .9], speed: [.1, .9], bogen: [[.25, 1.7, "h", "#4fb0ff", 0], [.45, 1.8, "h", "#7fd3ff", 1], [.65, 1.7, "h", "#4fb0ff", 2], [.88, 2.1, "h", "#ff2e88", 0]], kamera: {zoom: .72, pitch: .35, fov: 6, dauer: 1.15}, blitz: .88, kette: 1, ton: "wusch", name: "BREAKDANCE-WIRBEL"}),
  // Dicker Kater
  kugel: Z(1.0, [[0, P_STAND], [.18, {rv: .9, alv: 2.4, arv: 2.4, als: -.2, ars: -.2, blv: 1.8, brv: 1.8}], [.8, {rv: .9, alv: 2.4, arv: 2.4, als: -.2, ars: -.2, blv: 1.8, brv: 1.8}], [.98, P_STAND]],
    {treffer: [{t0: .2, t1: .8, reich: 1.9, winkel: .1, schaden: 26, stoss: 11, hoch: 4, stun: 1.2, nieder: true, schwer: true, durch: true, wucht: true, text: "KANONENKUGEL!"}], vor: [[.18, .8, 7]], rennen: true, salto: [.16, .82, Math.PI * 6], huepf: [[.16, .82, .5]],
     geister: [.15, .85], speed: [.15, .82], kamera: {zoom: .85, fov: -8, dauer: 1}, kette: .85, ton: "wusch", panzer: true, name: "KANONENKUGEL"}),
  rutsche: Z(1.05, [[0, P_STAND], [.15, {rv: .3, alv: 2.9, arv: 2.9, als: .1, ars: .1, blv: -.2, brv: -.2}], [.85, {rv: .3, alv: 2.9, arv: 2.9, als: .1, ars: .1, blv: -.2, brv: -.2}], [1.03, P_STAND]],
    {treffer: [{t0: .18, t1: .85, reich: 1.9, winkel: .1, schaden: 24, stoss: 9, hoch: 3, stun: 1.1, nieder: true, schwer: true, wucht: true, text: "BAUCHRUTSCHE!"}], vor: [[.15, .88, 6.5]], rennen: true, kippen: [[.1, .95, 1.4]],
     geister: [.12, .9], speed: [.12, .88], kamera: {zoom: .8, pitch: .1, fov: 6, dauer: 1}, kette: .9, panzer: true, ton: "wusch", name: "BAUCHRUTSCHE"}),
  sumo: Z(.95, [[0, P_STAND], [.12, {rv: .3, alv: .6, arv: .6, als: 1.2, ars: 1.2, blv: .9, brv: .9, bls: .5, brs: .5}], [.45, {rv: -.1, alv: .4, arv: .4, als: 1.5, ars: 1.5, blv: .3, brv: .3, bls: .9, brs: .9}], [.6, {rv: .4, alv: 1, arv: 1, als: .8, ars: .8, blv: .6, brv: .6, bls: .6, brs: .6}], [.93, P_STAND]],
    {treffer: [{t0: .56, t1: .64, reich: 3.8, winkel: -1, schaden: 26, stoss: 8, hoch: 5, stun: 1.2, nieder: true, schwer: true, text: "SUMO-SPRUNG!"}], huepf: [[.08, .58, 2.6]], vor: [[.08, .56, 1.5]], zielSprung: true, beben: .58, blitz: .58,
     geister: [.08, .6], bogen: [[.58, 3.2, "h", "#ff2e88", 0]], kamera: {zoom: .85, pitch: .3, fov: 6, dauer: .95}, kette: .75, panzer: true, ton: "hart", name: "SUMO-SPRUNG"})
};
// Krallengewitter: 14 Hiebe im Wechsel, dann ein Aufwärtsschlitzer (Konter nach perfektem Ausweichen oder Blocken)
{ const k = [[0, P_STAND]]; for (let i = 0; i <= 14; i++) { const t = .08 + .7 * i / 14, l = i % 2 === 0; k.push([t, {rv: .25, rd: l ? -.55 : .55, alv: l ? 1.75 : .9, als: l ? -.1 : .5, arv: l ? .9 : 1.75, ars: l ? .5 : -.1, blv: l ? .3 : -.2, brv: l ? -.2 : .3}]); }
  k.push([.84, {rv: .35, rd: .9, arv: 2.9, alv: .5, brv: .4}], [.95, {rv: .35, rd: .9, arv: 2.9, alv: .5, brv: .4}], [1.08, P_STAND]);
  PL.gewitter = Z(1.1, k, {treffer: [{t0: .1, t1: .78, reich: 2, winkel: .2, schaden: 3.5, stoss: .2, stun: .5, alle: .055, text: "RATATA!"}, {t0: .86, t1: .94, reich: 2.1, winkel: .3, schaden: 20, stoss: 6, hoch: 7, stun: 1.2, nieder: true, schwer: true, text: "KRALLENGEWITTER!"}],
    halten: [.1, .82], unverw: true, geister: [.06, .95], speed: [.06, .95], zeitlupe: [.02, .3], vor: [[0, .1, .4]], blitz: .88,
    bogen: [0, 1, 2, 3, 4, 5, 6].map(i => [.12 + i * .1, 1.1 + (i % 3) * .15, i % 2 ? "h" : "v", i % 2 ? "#ff2e88" : "#b36bff", i]).concat([[.88, 1.7, "v", "#ffe14d", 0]]), kamera: {zoom: .62, pitch: -.05, fov: 10, dauer: 1.15}, kette: .98, ton: "wusch", name: "KRALLENGEWITTER"}); }
// Welche Verlängerung folgt auf welchen Angriff (schwerer Angriff im richtigen Moment)
const VERL = new Map([[PL.f0, ["x_donner", PL.donner]], [PL.f1, ["x_himmel", PL.himmel]], [PL.salto, ["x_himmel", PL.himmel]], [PL.knieflug, ["x_himmel", PL.himmel]], [PL.f2, ["x_donner", PL.stampfer]], [PL.f3, ["x_tornado", PL.tornado]],
  [PL.f4, ["x_kanone", PL.kanone]], [PL.hagel, ["x_wirbel", PL.breakdance]], [PL.radschlag, ["x_wirbel", PL.breakdance]], [PL.bauch, ["x_rutsche", PL.rutsche]], [PL.beben, ["x_rutsche", PL.rutsche]], [PL.sumo, ["x_rutsche", PL.rutsche]]]);
function verlaengerung(z) { const v = VERL.get(z); return v && hat(v[0]) ? v[1] : null; }
const ANSTURM = {kater: PL.knieflug, wirbel: PL.sturm, dick: PL.kugel}, SALTO = {kater: PL.salto, wirbel: PL.radschlag, dick: PL.sumo};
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
  spott: Z(1, [[0, P_STAND], [.2, {rv: -.2, arv: 1.0, ars: .5}], [.4, {rv: -.2, arv: 1.5, ars: .2}], [.6, {rv: -.2, arv: 1.0, ars: .5}], [.98, P_STAND]], {}),
  doppel: Z(.75, [[0, P_STAND], [.26, {rv: -.05, rd: .4, alv: .3, als: .3, arv: 1}], [.32, {rv: .15, rd: -.5, alv: 1.6, arv: 1}], [.4, {rv: .1, rd: .1, alv: 1, arv: 1}], [.48, {rv: .18, rd: .55, arv: 1.65, alv: 1}], [.56, {rv: .18, rd: .55, arv: 1.65, alv: 1}], [.73, P_STAND]],
    {treffer: [{t0: .3, t1: .36, reich: 1.6, winkel: .45, schaden: 6, stoss: 1, stun: .3}, {t0: .46, t1: .52, reich: 1.7, winkel: .45, schaden: 8, stoss: 2.5, stun: .45}], vor: [[.26, .34, .4], [.44, .5, .4]]}),
  fege: Z(.85, [[0, P_STAND], [.35, {rv: .55, alv: 1.2, arv: .6, als: .5, blv: .9, brs: .3}], [.42, {rv: .55, alv: 1.2, arv: .6, blv: .9, brv: .3, brs: 1.5}], [.62, {rv: .55, alv: 1.2, arv: .6, blv: .9, brs: 1.5}], [.83, P_STAND]],
    {treffer: [{t0: .44, t1: .6, reich: 2.1, winkel: -.2, schaden: 10, stoss: 2, stun: .8, nieder: true, schwer: true}], dreh: [.38, .62, Math.PI * 2], ducken: [[.3, .7, .45]]}),
  dose: Z(.95, [[0, P_STAND], [.45, {rv: -.25, rd: -.6, arv: 2.9, ars: .4, alv: .9, blv: .3, brv: -.3}], [.55, {rv: .3, rd: .5, arv: 1.3, ars: -.2, alv: .5, blv: -.2, brv: .3}], [.93, P_STAND]], {wurf: .52}),
  befreiung: Z(.6, [[0, {rv: .3, alv: 1.2, arv: 1.2, als: .2, ars: .2}], [.12, {rv: -.35, alv: .5, arv: .5, als: 1.6, ars: 1.6, bls: .4, brs: .4}], [.3, {rv: -.35, alv: .5, arv: .5, als: 1.6, ars: 1.6, bls: .4, brs: .4}], [.58, P_STAND]],
    {treffer: [{t0: .1, t1: .2, reich: 2.7, winkel: -1, schaden: 7, stoss: 8, hoch: 2.5, stun: .6, nieder: true, unblockbar: true}]}),
  sturm: Z(1.35, [[0, P_STAND], [.4, {rv: -.1, rd: .5, alv: .3, arv: 1}], [.46, {rv: .2, rd: -.5, alv: 1.65, arv: 1}], [.58, {rv: .2, rd: .5, arv: 1.65, alv: 1}], [.7, {rv: .2, rd: -.5, alv: 1.65, arv: 1}], [.82, {rv: -.2, rd: -.9, arv: -.3, ars: 1, alv: .8}], [.94, {rv: .3, rd: .9, arv: 1.7, alv: .4, blv: -.3, brv: .5}], [1.05, {rv: .3, rd: .9, arv: 1.7, alv: .4}], [1.33, P_STAND]],
    {treffer: [{t0: .44, t1: .5, reich: 1.7, winkel: .4, schaden: 6, stoss: .8, stun: .35}, {t0: .56, t1: .62, reich: 1.7, winkel: .4, schaden: 6, stoss: .8, stun: .35}, {t0: .68, t1: .74, reich: 1.7, winkel: .4, schaden: 7, stoss: 1, stun: .4}, {t0: .92, t1: 1.0, reich: 1.9, winkel: .35, schaden: 16, stoss: 7, stun: .9, nieder: true, schwer: true}], vor: [[.4, .95, 1.6]]})
};
// Gegnertypen
const TYPEN = {   // ketten: eigene Kombos · ausweich: Chance auszuweichen · konterC: Gegenschlag nach einem Block
  punk: {hp: 140, kraft: 1.3, tempo: 3.6, aggro: 1.05, block: .2, ausweich: .15, konterC: .35, zuege: ["jab", "doppel", "tritt", "haken", "dose"], ketten: [["jab", "jab", "tritt"], ["doppel", "haken"]], anf: "Punk-Anführer", ruf: ["Oi! Katze!", "Anarchie, du Fellknäuel!", "Komm her!"]},
  metal: {hp: 190, kraft: 1.6, tempo: 3.1, aggro: .85, block: .32, ausweich: .05, konterC: .45, zuege: ["haken", "kopf", "doppel", "stampf"], ketten: [["jab", "haken"], ["haken", "kopf"]], anf: "Metal-Anführer", ruf: ["Hörner hoch!", "Ich zeig dir Moshpit!", "LAUTER!"], panzer: true},
  glatze: {hp: 165, kraft: 1.55, tempo: 3.7, aggro: 1.15, block: .26, ausweich: .14, konterC: .5, zuege: ["tritt", "haken", "doppel", "fege", "rammen"], ketten: [["jab", "doppel", "tritt"], ["fege", "haken"]], anf: "Anführer der Glatzen", ruf: ["Ey!", "Was guckst du?", "Komm doch!"]},
  jura: {hp: 115, kraft: 1.1, tempo: 3.3, aggro: .75, block: .42, ausweich: .12, konterC: .3, zuege: ["buch", "jab", "dose"], ketten: [["buch", "buch"], ["jab", "buch"]], anf: "Vorsitzender der Jura-Fachschaft", ruf: ["Das ist Körperverletzung!", "Mein Vater ist Anwalt!", "Einspruch!"]},
  pirat: {hp: 150, kraft: 1.4, tempo: 3, aggro: .95, block: .28, ausweich: .12, konterC: .4, zuege: ["tritt", "dreh", "jab", "fege"], ketten: [["jab", "dreh"], ["tritt", "fege"]], anf: "Piraten-Maat", ruf: ["Arrr!", "Entert die Katze!", "Für den Stocherkahn!"]},
  furry: {hp: 125, kraft: 1.15, tempo: 4.1, aggro: 1.05, block: .16, ausweich: .3, konterC: .3, zuege: ["kratz", "sprung", "fege"], ketten: [["kratz", "sprung"], ["fege", "kratz"]], anf: "Rudelführer", ruf: ["Awoo!", "UwU, jetzt gibt's Haue!", "*knurrt*"]},
  emo: {hp: 80, kraft: .85, tempo: 3.3, aggro: .55, block: .14, ausweich: .1, konterC: .15, zuege: ["jab", "tasche"], ketten: [], anf: "Emo-Anführer", ruf: ["Niemand versteht mich!", "Lass mich!", "*schnüff*"], flieht: true},
  lehramt: {hp: 80, kraft: .85, tempo: 3.3, aggro: .6, block: .24, ausweich: .08, konterC: .2, zuege: ["tasche", "jab", "dose"], ketten: [], anf: "Fachschaftssprecherin", ruf: ["Das melde ich!", "Nicht mit mir!", "Hey!"], flieht: true}
};
const FEINDLICH = ["punk", "metal", "glatze", "pirat", "jura", "furry"];
const GRUPPEN = {punk: "PUNKS VOM NECKARUFER", metal: "METAL-FANS", glatze: "DIE GLATZEN-GANG", pirat: "PIRATEN DES NECKARS", jura: "JURA-FACHSCHAFT", furry: "DAS RUDEL", emo: "EMO-CLIQUE", lehramt: "LEHRAMTS-GRUPPE"};
// Bosse an Wahrzeichen
const BOSSE = [
  {id: "pirat", typ: "pirat", name: "Lush Mitarbeiter Pirat", titel: "Schrecken des Neckars", ort: "Hölderlinturm", hp: 820, kraft: 1.7, tempo: 3.4, zuege: ["dreh", "tritt", "rammen", "jab", "griff", "sturm", "fege"], ketten: [["jab", "dreh"], ["sturm", "fege"], ["tritt", "jab", "griff"]], helfer: 2, lohn: 5000},
  {id: "metal", typ: "metal", name: "Metal-Mike", titel: "König des Moshpits", ort: "Clubhaus", hp: 950, kraft: 1.85, tempo: 3.2, zuege: ["haken", "kopf", "stampf", "rammen", "sturm"], ketten: [["haken", "kopf", "stampf"], ["sturm", "kopf"]], helfer: 2, lohn: 5500},
  {id: "jura", typ: "jura", name: "Dr. jur. von Knallhausen", titel: "Präsident der Jura-Bruderschaft", ort: "Neue Aula", hp: 730, kraft: 1.6, tempo: 3.6, zuege: ["buch", "jab", "griff", "rammen", "dose", "sturm"], ketten: [["buch", "buch", "griff"], ["jab", "sturm"]], helfer: 3, lohn: 4500},
  {id: "glatze", typ: "glatze", name: "Der Bomberjacken-Boss", titel: "Herr über den Sternplatz", ort: "Sternplatz", hp: 1020, kraft: 1.9, tempo: 3.7, zuege: ["tritt", "haken", "rammen", "griff", "stampf", "sturm", "fege"], ketten: [["doppel", "haken", "griff"], ["fege", "stampf"], ["sturm", "tritt"]], helfer: 3, lohn: 6500}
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
  if ((SKINS[skin] || {}).waschbaer) return waschbaerKaempferBauen(SKINS[skin]);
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

// Der Androgyne als Kämpfer: Waschbär-Katze in übergroßem dunkelblauem Pulli, weiter grauer Jogginghose, buschigem Ringelschwanz und zerzausten Haaren
function waschbaerKaempferBauen(Sk) {
  const b = new Bau(), F = "#c4c8cb", F2 = "#b5babe", W2 = "#e3e6e8", P = "#1f2a57", P2 = "#18214a", H = "#8c8a88", H2 = "#77736f", HA = "#564d48", HA2 = "#463f3b", M = "#2f2b29";
  // Beine: weite Jogginghose mit Bündchen, graue Füße
  for (const s of [-1, 1]) { b.gelenk(s < 0 ? 3 : 4, s * .15, .62, 0); b.box(.27, .5, .3, H, s * .15, .38, 0).box(.25, .09, .28, H2, s * .15, .15, 0).box(.24, .12, .34, F, s * .15, .06, -.04); }
  b.gelenk(0);
  // Rumpf: übergroßer Pulli mit Bündchen, Brustfell im Ausschnitt, Hosenbund
  b.box(.7, .66, .48, P, 0, .97, 0).box(.72, .08, .5, P2, 0, .66, 0).box(.66, .12, .44, H, 0, .62, 0);
  b.box(.3, .2, .05, W2, 0, 1.2, -.245).box(.18, .1, .05, W2, 0, 1.08, -.245, 0, false);
  // Buschiger Ringelschwanz
  const ring = [M, "#8f8b87", M, "#8f8b87", M];
  [[.95, .42, -.45], [1.1, .62, -.85], [1.3, .74, -1.2], [1.5, .8, -1.45], [1.66, .82, -1.6]].forEach(([y, z, rx], i) => b.teil(new T.BoxGeometry(.24 - i * .015, .24 - i * .015, .24), ring[i], 0, y, z, 0, rx, 0));
  // Arme: weite Ärmel mit Bündchen, graue Pfoten
  for (const s of [-1, 1]) { const x = s * .46; b.gelenk(s < 0 ? 1 : 2, x, 1.22, 0); b.box(.24, .5, .25, P, x, .99, 0).box(.25, .08, .26, P2, x, .73, 0).box(.18, .16, .18, F, x, .63, 0); }
  b.gelenk(0);
  // Kopf: grau, dunkle Waschbär-Maske, braune Augen, kleiner Eckzahn, Ohren mit dunklem Inneren
  b.box(.62, .5, .52, F, 0, 1.56, 0).box(.32, .17, .1, W2, 0, 1.45, -.27).box(.1, .08, .06, Sk.NASE, 0, 1.52, -.33, 0, false).box(.03, .05, .03, "#ffffff", .05, 1.39, -.32, 0, false);
  b.box(.64, .16, .04, M, 0, 1.62, -.255, 0, false);
  for (const s of [-1, 1]) {
    b.box(.12, .12, .03, Sk.AUGE, s * .15, 1.62, -.275, 0, false).box(.05, .09, .035, "#141018", s * .15, 1.61, -.285, 0, false).box(.03, .03, .035, "#ffffff", s * .13, 1.65, -.29, 0, false);
    b.box(.07, .04, .03, "#d99a9a", s * .22, 1.51, -.265, 0, false);   // rosige Wangen
    b.teil(new T.ConeGeometry(.16, .3, 4).rotateY(Math.PI / 4), F, s * .25, 2.0, .04, 0, 0, -s * .15).teil(new T.ConeGeometry(.09, .18, 4).rotateY(Math.PI / 4), M, s * .25, 1.99, -.03, 0, 0, -s * .15, false);
  }
  // Zerzauste Haare: Haube, abstehende Strähnen, langer Pony über einem Auge
  b.box(.68, .13, .56, HA, 0, 1.84, .02);
  for (const [x, y, z, w, h, d, rz] of [[-.14, 1.95, 0, .22, .16, .26, .3], [.12, 1.97, .08, .24, .18, .22, -.4], [-.3, 1.86, .12, .16, .12, .2, .7], [.3, 1.87, -.04, .16, .14, .22, -.7], [0, 1.93, .22, .26, .14, .16, .1], [-.05, 2.0, -.12, .18, .14, .18, -.2]])
    b.teil(new T.BoxGeometry(w, h, d), HA, x, y, z, 0, 0, rz);
  b.box(.09, .3, .42, HA2, -.33, 1.66, .04).box(.09, .26, .38, HA2, .33, 1.68, .06);
  b.teil(new T.BoxGeometry(.26, .16, .06), HA, -.13, 1.75, -.28, 0, 0, .3).box(.14, .1, .06, HA2, .12, 1.78, -.28);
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
    <div class="kh-banner" id="khBanner"></div><div class="kh-hilfe" id="khHilfe"></div><div class="kh-heatname" id="khHeatName"></div>
    <div class="kh-speed" id="khSpeed"></div><div class="kh-blitz" id="khBlitz"></div><div class="kh-kombo" id="khKombo"><b>0</b><small>TREFFER</small><em></em></div><div class="kh-kname" id="khKName"></div><div class="kh-br" id="khBR" hidden></div>`;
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
    else if (a === "kombos") menueZeigenK("kombos");
    else if (a === "kstil") { menueKStil = b.dataset.stil; menueZeigenK("kombos"); }
  });
  menueEl.addEventListener("padfokus", e => { const b = e.target.closest("[data-k=skill]"); if (b) skillWaehlen(b.dataset.id, false); });
  menueEl.addEventListener("mouseover", e => { if (PAD.aktiv) return; const b = e.target.closest("[data-k=skill]"); if (b) skillWaehlen(b.dataset.id, false); });
  menueEl.addEventListener("padreiter", e => { if (menueArt === "kombos") { const l = Object.keys(STILE), i = (l.indexOf(menueKStil) + e.detail + l.length) % l.length; menueKStil = l[i]; menueZeigenK("kombos"); return; } const l = Object.keys(AESTE), i = (l.indexOf(menueAst) + e.detail + l.length) % l.length; menueAst = l[i]; menueZeigenK("skills"); });
}
let menueKStil = "kater";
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
      ${z("LT", "Sprinten (gedrückt halten) – oder einmal den linken Stick drücken", "C")}${z("A", "Springen außerhalb von Kämpfen und im Sprint · in der Luft: Doppelsprung", "Leertaste")}${z("X", "In der Luft: Sturzpfote (Stampfer auf alle darunter)", "J")}
      ${z("RS", "Volvo zu dir holen (rechten Stick drücken)", "O")}${z("Y", "Neben dem Volvo: einsteigen (im Auto: aussteigen)", "F")}${z("BACK", "Skilltree")}${z("START", "Pause")}</ul>
      <p class="vr-klein">${PAD.aktiv ? "Bewegen mit dem linken Stick, Kamera mit dem rechten Stick." : "Bewegen mit <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>, Kamera mit den Pfeiltasten. Am meisten Spaß macht es mit Controller – einfach anschließen und einen Knopf drücken."}</p>
      <p class="vr-klein">Im Griff: ${taste("X")} Knie · ${taste("Y")} Wurf. Mit Gegenstand: ${taste("X")} zuschlagen · ${taste("Y")} werfen. Perfektes Ausweichen (kurz bevor ein Schlag trifft) verlangsamt die Zeit.</p>
      <div class="vr-knoepfe"><button type="button" class="vr-los" data-k="skills">🥊 Skilltree</button><button type="button" class="vr-grau" data-k="kombos">📜 Kombo-Liste</button><button type="button" class="vr-grau" data-k="zu">Zurück (${taste("B", "Esc")})</button></div></div>`;
    return;
  }
  if (art === "kombos") { menueEl.innerHTML = kombosHTML(); const f = menueEl.querySelector(".kh-reiter .an"); if (PAD.aktiv && f) { f.focus({preventScroll: true}); f.classList.add("pad-fokus"); } return; }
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
    <div class="vr-knoepfe"><button type="button" class="vr-grau" data-k="kombos">📜 Kombo-Liste</button><button type="button" class="vr-grau" data-k="hilfe">🎮 Steuerung</button><button type="button" class="vr-grau" data-k="zu">Zurück (${taste("B", "Esc")})</button></div></div>`;
  skillWaehlen(menueAuswahl && SKILL[menueAuswahl]?.ast === menueAst ? menueAuswahl : liste[0].id, false);
  const f = menueEl.querySelector(`[data-id="${menueAuswahl}"]`); if (PAD.aktiv && f) { f.focus({preventScroll: true}); f.classList.add("pad-fokus"); }
}
function kombosHTML() {
  const X = taste("X", "J"), Y = taste("Y", "K"), A = taste("A", "Leertaste"), LB = taste("LB", "Shift"), p = `<i class="kl-p">›</i>`, halten = `<i class="kl-h">halten</i>`;
  const stick = PAD.aktiv ? `<span class="vr-taste ${PAD.art} t-LS">L ➚</span>` : `<span class="vr-taste tast">Richtung</span>`, perfekt = `<i class="kl-h">perfekt ausweichen/blocken</i>`;
  const z = (ein, name, text, ...skills) => { const fehlt = skills.filter(k => k && !hat(k)); return `<li class="${fehlt.length ? "zu" : ""}"><span class="kl-ein">${ein}</span><span class="kl-text"><b>${esc(name)}</b><small>${esc(text)}${fehlt.length ? ` · 🔒 ${esc(fehlt.map(k => SKILL[k].n).join(", "))}` : ""}</small></span></li>`; };
  const st = menueKStil, gesperrt = STILE[st].skill && !hat(STILE[st].skill);
  const gemeinsam = z(`${perfekt}${p}${X}`, "Konter", "Blitzschneller Gegenschlag direkt nach einem perfekten Ausweichen oder Block.") + z(`${perfekt}${p}${Y}`, "Krallengewitter", "14 Krallenhiebe in Zeitlupe, du bist dabei unverwundbar.", "x_konter");
  const L = {
    kater: z(`${X}${X}${X}${X}${X}`, "Pfotenkombo", "Bis zu fünf Schläge, je nach Skills.") + z(`${X}…${p}${Y}`, "Finisher", "Je nach Anzahl der Schläge: Haken, Aufwärtshaken, Feger, Drehtritt oder Doppelpfote.")
      + z(`${Y}${p}${Y}`, "Donnerpfote", "Sprung und Überkopfschlag mit Schockwelle rundum.", "x_donner") + z(`${X}${Y}${p}${Y}`, "Himmelssalto", "Gegner hochschleudern, Salto hinterher und in den Boden rammen – er prallt wieder hoch.", "s_fin1", "x_himmel")
      + z(`${X}${X}${Y}${p}${Y}`, "Bodenstampfer", "Erst umfegen, dann mit beiden Pfoten auf alle am Boden springen.", "s_fin2", "x_donner") + z(`${X}${X}${X}${Y}${p}${Y}`, "Tornado-Tritt", "Dreifacher Wirbeltritt nach oben mit Dauertreffern.", "x_tornado")
      + z(`${X}${X}${X}${X}${Y}${p}${Y}`, "Katzenkanone", "Die Katze schießt sich als Kanonenkugel quer durch die Gegner.", "s_kombo4", "s_fin4", "x_kanone") + z(`${stick}+${Y}`, "Fliegendes Knie", "Stick zum entfernten Gegner und schwer: Sprungknie über mehrere Meter.")
      + z(`${A}${p}${Y}`, "Salto-Tritt", "Aus dem Ausweichen ein Rückwärtssalto, der den Gegner hochschleudert (danach geht der Himmelssalto).") + z(`${A}${p}${X}`, "Sprungschlag", "Aus dem Ausweichen direkt in die Pfotenkombo.")
      + z(`${Y} ${halten}`, "Ladeschlag", "Halten und loslassen – durchbricht jede Deckung.", "s_lade") + gemeinsam,
    wirbel: z(`${X}${X}${X}${X}${X}…`, "Pfotenwirbel", "Fünf bis neun blitzschnelle Hiebe.") + z(`${X}…${p}${Y}`, "Pfotenhagel", "Hagel aus Hieben, endet mit einem Schleuderschlag.")
      + z(`${X}…${Y}${p}${Y}`, "Breakdance-Wirbel", "Auf dem Boden kreiseln und alles rundum treffen.", "x_wirbel") + z(`${A}${p}${Y}`, "Radschlag-Tritt", "Seitwärts-Rad mit zwei Tritten (danach geht der Breakdance).")
      + z(`${stick}+${Y}`, "Sturmansturm", "Mit Nachbildern quer durch die Gruppe sprinten.") + z(`${A}${A}${A}`, "Dreifachschritt", "Bis zu drei Ausweichschritte hintereinander.", "w_schritt") + gemeinsam,
    dick: z(`${X}${X}${X}`, "Schwinger", "Schwere Schläge mit Superpanzerung.") + z(`${X}…${p}${Y}`, "Bauchklatscher / Erdbeben", "Mit dem Erdbeben-Skill wird daraus eine Schockwelle.")
      + z(`${X}…${Y}${p}${Y}`, "Bauchrutsche", "Bäuchlings durch die ganze Gruppe rutschen.", "x_rutsche") + z(`${A}${p}${Y}`, "Sumo-Sprung", "Hoch springen und mit einer Schockwelle landen (danach geht die Bauchrutsche).")
      + z(`${stick}+${Y}`, "Kanonenkugel", "Zusammenrollen und alles umwalzen, was im Weg steht.") + z(`${A} im Laufen`, "Dampfwalze", "Bodycheck im Laufen.", "d_walze") + gemeinsam
  };
  return `<div class="vr-karte-box kampf-kombos" style="--astfarbe:${STILE[st].farbe}"><h2>KOMBO<span>LISTE</span></h2>
    <div class="kh-reiter">${taste("LB")}${Object.entries(STILE).map(([k, s]) => `<button type="button" data-k="kstil" data-stil="${k}" class="${k === st ? "an" : ""}">${s.icon} ${esc(s.name)}</button>`).join("")}${taste("RB")}</div>
    ${gesperrt ? `<p class="vr-klein">🔒 Diesen Stil schaltest du im Skilltree frei (${esc(SKILL[STILE[st].skill].n)}).</p>` : ""}
    <p class="vr-klein">${p} heißt: gleich nach dem vorherigen Angriff drücken. Verlängerungen lernst du im Skilltree-Ast „🌀 Kombos“.</p>
    <ul class="kh-kliste">${L[st]}</ul>
    <div class="vr-knoepfe"><button type="button" class="vr-los" data-k="skills">🥊 Skilltree</button><button type="button" class="vr-grau" data-k="zu">Zurück (${taste("B", "Esc")})</button></div></div>`;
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

// ---------- Effekte: Nachbilder, Schwungbögen, Speedlines, Blitz, Kombozähler, Kamera-Stöße ----------
const FX = {geister: [], gi: 0, gT: 0, boegen: [], bi: 0, speed: false};
function effekteBauen() {
  effekteWeg();
  for (let i = 0; i < 6; i++) {   // Nachbilder: eigene Figuren mit eigenem Pose-Shader, leuchtend und durchsichtig
    const g = katzeKaempferBauen(vr.fahrerSkin || "standard");
    g.traverse(o => { if (!o.isMesh) return; o.castShadow = false; o.receiveShadow = false; if (o.material.type === "ShaderMaterial") { o.visible = false; return; } o.material.transparent = true; o.material.opacity = 0; o.material.depthWrite = false; });
    g.visible = false; vr.szene.add(g); FX.geister.push({g, t: 0});
  }
  for (let i = 0; i < 8; i++) {
    const m = new T.Mesh(new T.RingGeometry(.72, 1, 32, 1, 0, Math.PI * 1.15), new T.MeshBasicMaterial({color: "#ffffff", transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending}));
    m.visible = false; m.renderOrder = 6; m.frustumCulled = false; vr.szene.add(m); FX.boegen.push({m, t: 0, r: 1});
  }
}
function effekteWeg() {
  for (const q of FX.geister) entsorgen(q.g); for (const q of FX.boegen) { vr.szene.remove(q.m); q.m.geometry.dispose(); q.m.material.dispose(); }
  FX.geister = []; FX.boegen = [];
}
function geistSpawnen(farbe) {
  if (!K.figur || !FX.geister.length) return; const f = K.figur, l = FX.letzt;   // nur, wenn sich die Katze sichtbar bewegt hat (sonst leuchtet sie bloß auf)
  if (l && Math.hypot(f.position.x - l.x, f.position.y - l.y, f.position.z - l.z) < .28 && Math.abs(f.rotation.x - l.rx) < .5 && Math.abs(f.rotation.y - l.ry) < .6 && Math.abs(f.rotation.z - l.rz) < .5) return;
  FX.letzt = {x: f.position.x, y: f.position.y, z: f.position.z, rx: f.rotation.x, ry: f.rotation.y, rz: f.rotation.z};
  const q = FX.geister[FX.gi++ % FX.geister.length];
  const g = q.g; poseSetzen(g, S.pose); g.position.copy(K.figur.position); g.rotation.copy(K.figur.rotation); g.scale.copy(K.figur.scale); g.visible = true; q.t = .3;
  const m = g.userData.haupt.material; m.color.set(farbe); m.emissive?.set(farbe).multiplyScalar(.45);
}
function bogen(r, art, farbe, hoehe = 1.05, dreh = 0) {
  const q = FX.boegen[FX.bi++ % (FX.boegen.length || 1)]; if (!q) return; const m = q.m;
  m.visible = true; q.t = .28; q.r = r; m.material.color.set(farbe); m.position.set(S.x, S.y + (S.ky || 0) - (S.duck || 0) + hoehe, S.z); m.scale.setScalar(r); m.rotation.order = "YXZ";
  if (art === "h") m.rotation.set(-Math.PI / 2, S.th + (S.drehOff || 0), dreh * 1.7 + Math.PI * .4); else m.rotation.set(0, S.th + Math.PI / 2, dreh * 1.3 - Math.PI * .25);
}
function blitzen() { const b = $("#khBlitz"); if (!b) return; b.classList.remove("an"); void b.offsetWidth; b.classList.add("an"); }
function komboName(name, farbe) { const b = $("#khKName"); if (!b) return; b.textContent = name + "!"; b.style.setProperty("--f", farbe || STILE[S.stil].farbe); b.classList.remove("an"); void b.offsetWidth; b.classList.add("an"); }
function effekteUpdate(dt, echt) {
  for (const q of FX.geister) if (q.t > 0) { q.t -= dt; q.g.userData.haupt.material.opacity = Math.max(0, q.t / .3) * .42; if (q.t <= 0) q.g.visible = false; }
  for (const q of FX.boegen) if (q.t > 0) { q.t -= dt; const f = Math.max(0, q.t / .28); q.m.material.opacity = f * .9; q.m.scale.setScalar(q.r * (1 + (1 - f) * .3)); if (q.t <= 0) q.m.visible = false; }
  const sp = $("#khSpeed"); if (sp && sp.classList.contains("an") !== FX.speed) sp.classList.toggle("an", FX.speed); FX.speed = false;
  if (K.kick) { K.kick.t -= echt; if (K.kick.t <= 0) K.kick = null; }
  // Kombozähler
  const kb = $("#khKombo"); if (!kb) return; const an = K.hitN >= 3 && vr.uhr - K.hitT < 1.6;
  if (an) { if (kb.firstChild.textContent !== String(K.hitN)) { kb.firstChild.textContent = K.hitN; kb.classList.remove("puls"); void kb.offsetWidth; kb.classList.add("puls"); const w = K.hitN >= 30 ? "KATZENGOTT!" : K.hitN >= 20 ? "WAHNSINN!" : K.hitN >= 12 ? "FANTASTISCH!" : K.hitN >= 7 ? "SUPER!" : "GUT!"; kb.lastChild.textContent = w; } }
  else if (K.komboSpeichern && vr.uhr - K.hitT >= 1.6) { K.komboSpeichern = false; speichern(); }
  if (!an && K.hitN >= 3 && kb.classList.contains("an")) { if (K.hitN >= 10 && G.kampf) { const bonus = K.hitN * 4; G.beute += bonus; comicText(`KOMBO-BONUS +${bonus} €`, S.x, S.y + 2.6, S.z, "geld"); } K.hitN = 0; }
  kb.classList.toggle("an", an);
}
function trefferZaehlen() { K.hitN = vr.uhr - (K.hitT || -9) < 1.6 ? (K.hitN || 0) + 1 : 1; K.hitT = vr.uhr; if (K.hitN > (daten.besteKombo || 0)) { daten.besteKombo = K.hitN; K.komboSpeichern = true; } }

// ---------- Gegner ----------
const G = {liste: [], kampf: false, beute: 0, besiegt: 0, heatN: 0, schadenGenommen: 0, boss: null, zielI: 0, begegnungT: 40, tokens: 0};
K.gegner = G;
function gegnerNeu(typ, x, z, opt = {}) {
  const def = TYPEN[typ], boss = opt.boss, anf = opt.anfuehrer, vet = !boss && !anf && opt.veteran, stufe = 1 + Math.min(.6, (daten.siege || 0) * .015);   // mit jedem Sieg werden die Straßen ein bisschen härter
  const g = passantBauen(typ, true, opt.saat ?? null); const basis = (g.userData.basis || 1) * (boss ? 1.32 : anf ? 1.13 : vet ? 1.06 : 1); g.scale.setScalar(basis); g.position.set(x, bodenY(x, z), z); vr.szene.add(g);
  const hp = Math.round((boss ? boss.hp : def.hp * (anf ? 2.3 : vet ? 1.6 : 1) * (.9 + Math.random() * .2)) * stufe);
  const e = {typ, g, basis, x, z, y: bodenY(x, z), th: opt.th ?? 0, hp, hpMax: hp, zustand: opt.wartet ? "wartet" : "nah", zt: 0, zug: null, ztZug: 0, pose: poseKopie(P_STAND), stun: 0, vx: 0, vz: 0, vy: 0, ky: 0, flug: 0, liegt: 0,
    kraft: (boss ? boss.kraft : def.kraft) * (anf ? 1.3 : vet ? 1.25 : 1) * (1 + (stufe - 1) * .6), tempo: (boss ? boss.tempo : def.tempo) * (vet ? 1.08 : 1), aggro: def.aggro * (anf ? 1.2 : vet ? 1.15 : 1),
    blockChance: def.block + (vet ? .12 : anf ? .08 : boss ? .1 : 0), ausweichC: (def.ausweich || 0) + (vet ? .1 : 0) + (boss ? .08 : 0), konterC: (def.konterC || .3) + (vet || anf || boss ? .15 : 0),
    zuege: boss ? boss.zuege : def.zuege, ketten: boss ? boss.ketten : def.ketten, cd: .6 + Math.random() * 1.2, veteran: !!vet, kette: null, trefferIdx: new Set(),
    anfuehrer: !!anf, boss: boss || null, name: boss ? boss.name : anf ? def.anf : (vet ? "Veteran: " : "") + PASSANTEN[typ].name, titel: boss ? boss.titel : "", geld: boss ? boss.lohn : Math.round(((anf ? 320 : vet ? 120 : 60) + Math.random() * (anf ? 180 : 80)) * stufe),
    kreisDir: Math.random() < .5 ? 1 : -1, kreisT: 0, getroffenVon: new Set(), leiste: null, wut: 0, raserei: false, panzer: !!boss || !!vet || !!anf || !!def.panzer, lauf: 0, phase: Math.random() * 6};
  const lb = el("div", "kh-eleiste" + (boss ? " boss" : anf ? " anf" : vet ? " vet" : ""), `<i></i>`); $("#khLeisten").appendChild(lb); e.leiste = lb;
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
  if (BR.an) { G.boss = null; G.bossE = null; if (sieg) brGeschafft(); return; }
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
    const bx = px + z0.ux * z0.fehler, bz = pz + z0.uz * z0.fehler; if (nass(bx, bz) || hindernisBei(bx, bz, bodenY(bx, bz), .5)) continue;
    const pVet = Math.min(.4, .1 + (daten.siege || 0) * .012);
    for (let i = 0; i < anzahl; i++) { const x = bx + (Math.random() - .5) * 3, z = bz + (Math.random() - .5) * 3; if (hindernisBei(x, z, bodenY(x, z), .4)) continue; gegnerNeu(typ, x, z, {anfuehrer: anf && i === 0, veteran: !(anf && i === 0) && Math.random() < pVet}); }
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
  for (let r = 6; r < 60; r += 3) for (let i = 0; i < 16; i++) { const w = i / 16 * Math.PI * 2, x = o[0] + Math.cos(w) * r, z = o[1] + Math.sin(w) * r; const n = naechsteStrasse(x, z); if (!n.s || n.rand < 1 || n.rand > 6 || nass(x, z) || hindernisBei(x, z, bodenY(x, z), 1.5)) continue; return [x, z]; }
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
  const t = c => tasten.has(c), dr = c => (tasten.has(c) && !EIN.alt.has(c)) || tastenNeu.has(c), ax = PAD.achsen;
  const kx = (t("KeyD") ? 1 : 0) - (t("KeyA") ? 1 : 0), kz = (t("KeyS") ? 1 : 0) - (t("KeyW") ? 1 : 0);
  const e = {
    mx: kx || ax[0], mz: kz || ax[1], kx: ax[2] + ((t("ArrowRight") ? 1 : 0) - (t("ArrowLeft") ? 1 : 0)), ky: ax[3] + ((t("ArrowDown") ? 1 : 0) - (t("ArrowUp") ? 1 : 0)),
    leicht: padDruck(KN.X) || dr("KeyJ"), schwer: padDruck(KN.Y) || dr("KeyK"), schwerHalt: padHalt(KN.Y) || t("KeyK"), schwerLos: (PAD.alt[KN.Y] && !PAD.jetzt[KN.Y]) || (EIN.alt.has("KeyK") && !t("KeyK")),
    ausweichen: padDruck(KN.A) || dr("Space"), greifen: padDruck(KN.B) || dr("KeyE"), block: padHalt(KN.LB) || (G.kampf && (t("ShiftLeft") || t("ShiftRight"))), blockDruck: padDruck(KN.LB) || (G.kampf && (dr("ShiftLeft") || dr("ShiftRight"))),
    sprint: padHalt(KN.LT) || t("KeyC") || (!G.kampf && (t("ShiftLeft") || t("ShiftRight"))), sprintKlick: padDruck(KN.LS), autoHolen: padDruck(KN.RS) || dr("KeyO"),
    ziel: padDruck(KN.RB) || dr("Tab"), heat: padDruck(KN.RT) || dr("KeyQ"), stil1: padDruck(KN.HOCH) || dr("Digit1"), stil2: padDruck(KN.LINKS) || dr("Digit2"), stil3: padDruck(KN.RECHTS) || dr("Digit3"),
    spott: padDruck(KN.RUNTER) || dr("Digit4"), skills: padDruck(KN.BACK) || dr("KeyB"), pause: padDruck(KN.START), einsteigen: padDruck(KN.Y) || dr("KeyF") || dr("KeyK")
  };
  EIN.alt = new Set(tasten); tastenNeu.clear();
  const l = Math.hypot(e.mx, e.mz); if (l > 1) { e.mx /= l; e.mz /= l; } e.mag = Math.min(1, l);
  if (!PAD.gp || (kx || kz)) e.mag = l > 0 ? 1 : 0;   // Tastatur: immer laufen
  if (e.sprintKlick) K.sprintRast = !K.sprintRast;   // L3: Sprint einrasten, bis der Stick losgelassen wird
  if (e.mag < .25) K.sprintRast = false;
  e.sprint = (e.sprint || K.sprintRast) && e.mag > .25;
  return e;
}
// Puffer: ein Druck kurz vor dem Kombo-Fenster zählt noch (wie in Yakuza)
const PUFFER = {leicht: -9, schwer: -9, ausweichen: -9, greifen: -9};

// ---------- Hilfen ----------
function bewegen(o, dx, dz, r = .38) {
  const hoch = o === S && S.luft ? S.ky : 0, nx = o.x + dx, nz = o.z + dz, frei = (x, z) => imFeld(x, z, 8) && !nass(x, z) && !hindernisBei(x, z, bodenY(x, z) + hoch, r);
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
const nass = (x, z) => wasserBei(x, z) != null && naechsteStrasse(x, z).rand > .6;   // Brücken (Straße über dem Wasser) sind begehbar
const lebend = e => e.zustand !== "ko" && e.zustand !== "weg";
function zielWaehlen(rx = null, rz = null, max = 4.5, nurNpc = false) {   // andere Spieler (online) sind auch Ziele: anvisieren, ranspringen, greifen
  let best = null, bw = 1e9; const fx = rx ?? -Math.sin(S.th), fz = rz ?? -Math.cos(S.th);
  const liste = nurNpc || BR.an ? G.liste : [...G.liste, ...(window.ONLINE?.kaempfer?.() || [])];
  for (const e of liste) { if (!lebend(e) || e.zustand === "wartet") continue; const dx = e.x - S.x, dz = e.z - S.z, d = Math.hypot(dx, dz); if (d > max) continue; const c = (dx * fx + dz * fz) / (d || 1); const w = d - c * 2.2 + (e === K.ziel ? -.8 : 0); if (w < bw) { bw = w; best = e; } }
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
    else if (Math.random() < e.konterC) { e.konterBereit = true; e.zt = .5; }   // nach dem Block sofort zurückschlagen
    return true;
  }
  if (e.panzer && (e.zustand === "angriff") && !stark) { dmg *= .6; e.hp -= dmg; tonEffekt("schlag"); comicText(h.text || "PAFF", e.x, e.y + 2, e.z); staubPuff(e.x, e.y + 1.3, e.z, 3, "#fff6a0", .5, 3); schatten(.04); heatDazu(3); pruefeKO(e, h, fx, fz); return true; }
  e.hp -= dmg; heatDazu(stark ? 9 : 4); G.treffer = (G.treffer || 0) + 1; trefferZaehlen();
  tonEffekt(stark ? "hart" : "schlag", stark ? 20 : 8); comicText(h.text || "PAFF!", e.x, e.y + 1.9 + Math.random() * .4, e.z, stark ? "gross" : "");
  staubPuff(e.x - fx * .3, e.y + 1.35, e.z - fz * .3, stark ? 8 : 4, stark ? "#fff3a0" : "#ffffff", stark ? .65 : .4, stark ? 5 : 3, 1);
  schatten(stark ? .11 : .055); vr.wackeln = Math.max(vr.wackeln || 0, stark ? .45 : .15); padRumpeln(stark ? .75 : .35, stark ? .5 : .25, stark ? 160 : 70);
  if (pruefeKO(e, h, fx, fz)) return true;
  if (e.boss && e.hp < e.hpMax * .6 && !e.verstaerkt) { e.verstaerkt = true; banner("VERSTÄRKUNG!", e.name + " ruft seine Leute", "boss"); sprechblase(`${e.name}: „Jungs! Hierher!“`);
    for (let i = 0; i < 3; i++) { const w = Math.random() * Math.PI * 2, hx = e.x + Math.sin(w) * 9, hz = e.z + Math.cos(w) * 9; if (!hindernisBei(hx, hz, bodenY(hx, hz), .4) && !nass(hx, hz)) { const n = gegnerNeu(e.typ, hx, hz, {veteran: i === 0}); n.zustand = "kreisen"; } } }
  if (e.boss && e.hp < e.hpMax * .35 && !e.raserei) { e.raserei = true; e.tempo *= 1.25; e.cd = .2; e.aggro *= 1.3; comicText("RASEREI!", e.x, e.y + 2.8, e.z, "gross"); banner("RASEREI!", e.name + " wird wütend", "boss"); }
  const superArmor = e.panzer && !stark && e.zustand === "angriff";
  if (superArmor) return true;
  e.zug = null; e.kette = null; e.vx = fx * (h.stoss || 1); e.vz = fz * (h.stoss || 1);
  // Zähigkeit: wer zu lange nur leichte Schläge einsteckt, macht dicht oder befreit sich
  const jetzt = vr.uhr; e.serie = jetzt - (e.serieT ?? -9) < 1.6 ? (e.serie || 0) + 1 : 1; e.serieT = jetzt;
  const zaeh = e.boss ? 5 : (e.anfuehrer || e.veteran) ? 6 : 7;
  if (!stark && e.serie >= zaeh && e.zustand !== "fliegt" && !(e.ky > .3)) {
    e.serie = 0;
    if (e.boss || e.anfuehrer || e.veteran) { e.zug = GA.befreiung; e.zustand = "angriff"; e.zt = 0; e.trefferIdx = new Set(); e.unverw = .3; e.vx = e.vz = 0; comicText("WEG DA!", e.x, e.y + 2.4, e.z, "gefahr"); return true; }
    e.ausbruch = true;
  }
  // Jonglage begrenzen (sonst Endlos-Kombos mit dem Salto-Tritt): höchstens zwei Hochwürfe in 4 s, in der Luft nach 6 Treffern runter
  if (h.hoch) {
    const kette = vr.uhr - (e.hochT ?? -9) < 4;
    if ((kette && (e.hochN || 0) >= 2) || e.zustand === "aufstehen") h = {...h, hoch: 0};
    else { e.hochN = kette ? (e.hochN || 0) + 1 : 1; e.hochT = vr.uhr; }
  }
  if (h.spike) { e.zustand = "fliegt"; e.vy = -16; e.flug = .2; e.abprall = true; e.nieder = true; e.zt = 0; e.th = Math.atan2(fx, fz); e.vx *= .3; e.vz *= .3; return true; }
  if ((e.zustand === "fliegt" || e.ky > .3) && !h.hoch) {   // Jonglage: in der Luft getroffen bleibt man oben
    e.luftN = (e.luftN || 0) + 1;
    e.zustand = "fliegt"; e.vy = e.luftN > 6 ? Math.min(e.vy, -3) : Math.max(e.vy, h.nieder ? 3.5 : 4.4); e.flug = 0; e.nieder = true; e.vx *= .4; e.vz *= .4; if (h.abprall) e.abprall = true; if (h.wucht) e.wucht = true;
    if (!e.jongliert) { e.jongliert = true; comicText("JONGLAGE!", e.x, e.y + e.ky + 2, e.z, "stil"); }
    return true;
  }
  if (h.wucht) e.wucht = true; if (h.abprall) e.abprall = true;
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
function griffOLos() { const g = S.griffO; S.griffO = null; if (S.zustand === "gegriffenO") { S.zustand = "frei"; S.zt = 0; } if (g) window.ONLINE?.griffLos(g.id); }
function trefferAufSpieler(e, h) {
  if (S.zustand === "ko" || S.unverw > 0 || K.heat) return false;
  if (S.zustand === "gegriffenO") griffOLos();
  const dx = S.x - e.x, dz = S.z - e.z, d = Math.hypot(dx, dz) || 1, fx = dx / d, fz = dz / d;
  // perfektes Ausweichen: der Schlag geht ins Leere, die Zeit wird langsam
  if (S.zustand === "ausweichen" && S.zt < (hat("k_augen") ? .24 : .16)) {
    perfektAusgewichen(e.echt || e); return false;
  }
  if (S.zustand === "ausweichen" && S.zt < .3) return false;
  let dmg = h.schaden * e.kraft * (hat("k_fell") ? .85 : 1) * (heatModus() ? .9 : 1);
  if (S.zug?.panzer && hat("d_panzer")) dmg *= .5;
  if (S.zustand === "block" && !h.unblockbar && (!h.schwer || hat("s_block"))) {
    const perfekt = S.zt < .18; dmg *= hat("s_block") ? 0 : .15; S.hp -= dmg; S.blockT = .2; tonEffekt("klong"); comicText(perfekt ? "KONTER-CHANCE!" : "BLOCK", S.x, S.y + 2.2, S.z, "block"); padRumpeln(.2, .5, 80);
    staubPuff(S.x + fx * -.5, S.y + 1.3, S.z + fz * -.5, 3, "#ffffff", .4, 2); S.x += fx * .25; S.z += fz * .25;
    if (perfekt) { S.konterT = 1.2; S.konterZiel = e.echt || e; heatDazu(12); }
    return true;
  }
  if (S.zustand === "block" && h.schwer) { comicText("DECKUNG WEG!", S.x, S.y + 2.4, S.z, "gross"); }
  S.hp -= dmg; G.schadenGenommen += dmg; heatDazu(-12); S.lebenWegT = .6;
  tonEffekt(h.schwer ? "hart" : "schlag", 14); vr.wackeln = Math.max(vr.wackeln || 0, h.schwer ? .6 : .3); padRumpeln(h.schwer ? .9 : .5, .6, h.schwer ? 260 : 120);
  staubPuff(S.x - fx * .3, S.y + 1.35, S.z - fz * .3, h.schwer ? 7 : 4, "#ffd0d0", .5, 3);
  if (S.griff) griffLoesen();
  if (S.objekt && h.schwer) objektFallen();
  S.zug = null; S.komboN = 0; S.salto = 0; S.rolle = 0; if (S.luft) { S.luft = false; S.ky = 0; S.sturz = false; S.sprungSalto = 0; }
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
function griffLoesen() { const e = S.griff; S.griff = null; if (e?.online) { e.griffLokal = false; window.ONLINE?.griff(e.id, false); return; } if (e && lebend(e)) { e.zustand = "getroffen"; e.stun = .4; e.zt = 0; } }

// ---------- Angriff starten ----------
function zugStarten(zug, ziel = null) {
  S.zug = zug; S.zt = 0; S.zustand = "angriff"; S.getroffen = new Set(); S.getroffenH = []; S.trefferN = 0; S.posStart = poseKopie(S.pose); S.drehStart = S.th; S.ruckVor = 0; S.salto = 0; S.rolle = 0;
  if (zug.kamera) K.kick = {...zug.kamera, t: zug.kamera.dauer};
  if (zug.name) { komboName(zug.name); if (zug !== PL.konter) { tonEffekt("kraft"); padRumpeln(.4, .3, 120); } }
  if (zug.zeitlupe) K.zeitlupeAb = zug.zeitlupe;
  K.nurLeicht = LEICHT.has(zug) ? (K.nurLeicht || 0) + 1 : 0;   // nur leichte Schläge? Dann durchschauen dich die Gegner irgendwann
  if (K.nurLeicht === 11 && G.kampf) comicText("SIE DURCHSCHAUEN DICH!", S.x, S.y + 2.6, S.z, "gefahr");
  const z = ziel || zielWaehlen(K.eRichtung?.[0], K.eRichtung?.[1]); if (z) { S.th = Math.atan2(-(z.x - S.x), -(z.z - S.z)); K.ziel = z; } else if (K.eRichtung) S.th = Math.atan2(-K.eRichtung[0], -K.eRichtung[1]);
  // Zielhilfe wie in Yakuza: steht der Gegner etwas weiter weg, gleitet der Angriff ein Stück auf ihn zu
  const vorSumme = zug.vor.reduce((t, v) => t + v[2], 0), zd = z ? Math.hypot(z.x - S.x, z.z - S.z) : 0;
  S.extraVor = z && zug.vor.length && zug.treffer.length && !zug.treffer[0].alle && !zug.rennen ? kl(zd - 1.15 - vorSumme, 0, zug.zielSprung ? 5.5 : 1.8) : 0;
  S.drehStart = S.th; if (zug.ton === "wusch") tonEffekt("wusch");
}
function konterVersuch() {   // nach perfektem Ausweichen/Blocken: leicht = Konter, schwer = Krallengewitter
  if (!(S.konterT > 0) || S.objekt) return false;
  const now = K.uhr, k = S.konterZiel, z = k && lebend(k) && Math.hypot(k.x - S.x, k.z - S.z) < 4.5 ? k : null;
  if (now - PUFFER.schwer < .2 && hat("x_konter")) { PUFFER.schwer = -9; S.konterT = 0; S.komboN = 0; zugStarten(PL.gewitter, z); return true; }
  if (now - PUFFER.leicht < .2) { PUFFER.leicht = -9; S.konterT = 0; S.komboN = 0; zugStarten(PL.konter, z); return true; }
  return false;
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
  if (S.griff && !S.griff.online && darf("schleuder")) return {art: "schleuder", e: S.griff};
  if (S.objekt && darf("hammer")) { const e = zielWaehlen(null, null, 3.2, true); if (e) return {art: "hammer", e}; }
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
  S.salto = 0; S.rolle = 0;
  if (zug.salto) { const [a, b, w] = zug.salto; if (t > a && t < b) S.salto = w * sstep(a, b, t); }
  if (zug.rolle) { const [a, b, w] = zug.rolle; if (t > a && t < b) S.rolle = w * sstep(a, b, t); }
  for (const [a, b, w] of zug.kippen || []) if (t > a && t < b) S.salto += Math.sin((t - a) / (b - a) * Math.PI) * w;
  const farbe = STILE[S.stil].farbe, rausch = zug.name && heatModus() && hat("x_heat");
  if (zug.geister && t >= zug.geister[0] && t <= zug.geister[1]) { FX.gT -= dt; if (FX.gT <= 0) { FX.gT = .055; geistSpawnen(rausch ? "#7fd3ff" : farbe); } }
  if (zug.speed && t >= zug.speed[0] && t <= zug.speed[1]) FX.speed = true;
  for (const [bt, r, art, f, i] of zug.bogen || []) if (t >= bt && t - dt < bt) bogen(r, art, rausch ? "#7fd3ff" : f, 1.05, i);
  if (zug.blitz != null && t >= zug.blitz && t - dt < zug.blitz) { blitzen(); if (rausch) K.zeitlupe = Math.max(K.zeitlupe || 0, .5); }
  if (zug.unverw) S.unverw = Math.max(S.unverw, .12);
  if (K.zeitlupeAb && t >= K.zeitlupeAb[0]) { K.zeitlupe = Math.max(K.zeitlupe || 0, K.zeitlupeAb[1]); K.zeitlupeAb = null; }
  if (zug.halten && t > zug.halten[0] && t < zug.halten[1]) for (const e of G.liste) {   // Gegner bleiben während der Hiebe vor der Katze
    if (!lebend(e) || !(S.getroffenH.some(q => q?.has(e)) || e.letzterMehrfach > -9 && t - e.letzterMehrfach < .3) || ["fliegt", "liegt", "gegriffen"].includes(e.zustand)) continue;
    const zx = S.x + fx * 1.15, zz = S.z + fz * 1.15, d = Math.hypot(e.x - S.x, e.z - S.z); if (d < 3.2) bewegen(e, (zx - e.x) * Math.min(1, 10 * dt), (zz - e.z) * Math.min(1, 10 * dt), .35);
  }
  if (zug.luftHalten && t > zug.luftHalten[0] && t < zug.luftHalten[1]) for (const e of G.liste) {   // Gegner in der Luft schweben kurz, bis die Katze oben ist
    if (!lebend(e) && !e.ko || e.zustand !== "fliegt" || Math.hypot(e.x - S.x, e.z - S.z) > 4) continue;
    e.vy = Math.max(e.vy, 0) * .2; e.flug = 0; e.ky = lerp(e.ky, Math.max(.6, S.ky + .3), Math.min(1, 8 * dt)); const zx = S.x + fx * 1.3, zz = S.z + fz * 1.3; bewegen(e, (zx - e.x) * Math.min(1, 6 * dt), (zz - e.z) * Math.min(1, 6 * dt), .35);
  }
  // Treffer
  for (const [hi, h] of zug.treffer.entries()) {
    if (t < h.t0 || t - dt > h.t1) continue;
    const dreht = S.th + (S.drehOff || 0), hfx = -Math.sin(dreht), hfz = -Math.cos(dreht);
    for (const e of G.liste) {
      if (!lebend(e) || e.zustand === "heat") continue;
      const gs = S.getroffenH[hi] ??= new Set();
      if (h.alle) { e.letzterMehrfach ??= -9; if (t - e.letzterMehrfach < h.alle) continue; } else if (gs.has(e)) continue;
      const dx = e.x - S.x, dz = e.z - S.z, d = Math.hypot(dx, dz), c = (dx * (h.winkel < -.5 ? hfx : -Math.sin(S.th)) + dz * (h.winkel < -.5 ? hfz : -Math.cos(S.th))) / (d || 1);
      if (d > h.reich * 1.15 || (h.winkel > -1 && c < h.winkel) || (e.zustand === "liegt" && !h.nieder) || Math.abs(e.y + e.ky - S.y - S.ky) > (zug.luft ? 3 : 1.6)) continue;
      const dir = h.winkel < -.5 ? [dx / (d || 1), dz / (d || 1)] : null;
      if (trefferAufGegner(e, rausch ? {...h, schaden: h.schaden * 1.5} : h, dir)) { if (h.alle) e.letzterMehrfach = t; else { gs.add(e); S.getroffen.add(e); } S.trefferN++; }
    }
    // andere Spieler (online) treffen – sie bekommen den Treffer bei sich zugestellt
    if (!BR.an) for (const f of window.ONLINE?.kaempfer?.() || []) {
      const gs = S.getroffenH[hi] ??= new Set(), key = "o:" + f.id; if (gs.has(key) && !(h.alle && t - (f.letzt || -9) >= h.alle)) continue;
      const dx = f.x - S.x, dz = f.z - S.z, d = Math.hypot(dx, dz), c = (dx * -Math.sin(S.th) + dz * -Math.cos(S.th)) / (d || 1);
      if (d > h.reich * 1.15 || (h.winkel > -1 && c < h.winkel) || (f.zustand === "liegt" && !h.nieder) || Math.abs(f.y + (f.ky || 0) - S.y - S.ky) > (zug.luft ? 3 : 1.8)) continue;
      gs.add(key); f.letzt = t;
      window.ONLINE.treffer(f.id, {schaden: Math.round(h.schaden * kraft() * .6), stoss: h.stoss, hoch: h.hoch, nieder: h.nieder, schwer: h.schwer, unblockbar: h.unblockbar, stun: h.stun});
      tonEffekt(h.schwer ? "hart" : "schlag", 14); comicText(h.text || (h.schwer ? "WUMMS!" : "PAFF!"), f.x, f.y + 2.1, f.z, h.schwer ? "gross" : ""); staubPuff(f.x, f.y + 1.3, f.z, 4, "#ffd0d0", .5, 3); heatDazu(3); trefferZaehlen();
    }
    // Passanten angreifen = Streit anfangen (Obdachlose nie)
    if (!h.alle || t - (S.passantT || -9) > .3) for (const p of vr.passanten) {
      if (PASSANTEN[p.typ].sitzt || p.weg || p.sprung) continue; const dx = p.x - S.x, dz = p.z - S.z, d = Math.hypot(dx, dz); if (d > h.reich * 1.1 || (dx * -Math.sin(S.th) + dz * -Math.cos(S.th)) / (d || 1) < .2) continue;
      S.passantT = t; const n = passantenZuGegnern(p); if (n) { const e = G.liste[G.liste.length - 1]; kampfBeginnen("", "Du hast Streit angefangen!"); trefferAufGegner(G.liste.find(g => Math.hypot(g.x - p.x, g.z - p.z) < .1) || e, h); }
      break;
    }
  }
  if (zug.beben && t >= zug.beben && t - dt < zug.beben) { vr.wackeln = .7; staubPuff(S.x, S.y + .2, S.z, 14, "#d9cfbf", 1.2, 6, .5); padRumpeln(1, .6, 250); }
  if (zug.griffTreffer && S.griff?.online && t >= zug.griffTreffer.t && t - dt < zug.griffTreffer.t) { const e = S.griff; window.ONLINE.treffer(e.id, {schaden: Math.round(zug.griffTreffer.schaden * kraft() * .6), imGriff: true}); heatDazu(6); tonEffekt("hart"); comicText(zug.griffTreffer.text, e.x, e.y + 1.9, e.z); schatten(.07); trefferZaehlen(); }
  else if (zug.griffTreffer && S.griff && t >= zug.griffTreffer.t && t - dt < zug.griffTreffer.t) { const e = S.griff; e.hp -= zug.griffTreffer.schaden * kraft(); heatDazu(6); tonEffekt("hart"); comicText(zug.griffTreffer.text, e.x, e.y + 1.9, e.z); staubPuff(e.x, e.y + 1, e.z, 4, "#fff6a0", .5, 3); schatten(.07); padRumpeln(.6, .4, 100); if (e.hp <= 0) { S.griff = null; pruefeKO(e, {stoss: 4, hoch: 4}, fx, fz); } }
  if (zug.griffWurf && S.griff?.online && t >= zug.griffWurf && t - dt < zug.griffWurf) { const e = S.griff; S.griff = null; e.griffLokal = false; const st = hat("s_wurf") ? 1.4 : 1;
    window.ONLINE.treffer(e.id, {schaden: Math.round(20 * st * kraft() * .6), stoss: 9, hoch: 5, nieder: true, schwer: true, unblockbar: true, wurf: true}); heatDazu(10); tonEffekt("hart", 25); comicText("WURF!", e.x, e.y + 2, e.z, "gross"); schatten(.12); trefferZaehlen(); }
  else if (zug.griffWurf && S.griff && t >= zug.griffWurf && t - dt < zug.griffWurf) { const e = S.griff; S.griff = null; const st = hat("s_wurf") ? 1.4 : 1; e.hp -= 20 * st * kraft(); heatDazu(10); tonEffekt("hart", 25); comicText("WURF!", e.x, e.y + 2, e.z, "gross"); schatten(.12); e.zustand = "fliegt"; e.vy = 5; e.vx = fx * 9; e.vz = fz * 9; e.flug = 0; e.nieder = true; e.wucht = hat("s_wurf"); e.zug = null; if (e.hp <= 0) { e.hp = 0; e.ko = true; tonEffekt("ko"); } }
  if (zug.wurfObjekt && S.objekt && t >= zug.wurfObjekt && t - dt < zug.wurfObjekt) objektFallen(true);
  if (zug.aufheben && t >= zug.aufheben && t - dt < zug.aufheben && S.objektKandidat) { objektAufheben(S.objektKandidat); S.objektKandidat = null; }
  if (zug.spott && t >= zug.spott && t - dt < zug.spott) { if (hat("k_spott")) heatDazu(30); comicText(wahl(["KOMM DOCH!", "MIAU!", "IST DAS ALLES?"]), S.x, S.y + 2.4, S.z, "gross"); tonEffekt("miau"); for (const e of G.liste) if (lebend(e)) e.wut = 4; }
}
function spielerUpdate(dt, ein) {
  const fx = -Math.sin(S.th), fz = -Math.cos(S.th), now = K.uhr;   // Kampfuhr: steht bei Treffer-Stopps still, damit gepufferte Eingaben nicht verfallen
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
  if (S.zustand === "gegriffenO") {   // ein anderer Spieler hält mich fest: Tasten hämmern zum Losreißen
    const g = S.griffO, p = g && window.ONLINE?.position?.(g.id); if (g) g.t += dt;
    if (p) { S.x = p.x - Math.sin(p.th) * 1.05; S.z = p.z - Math.cos(p.th) * 1.05; S.y = p.y; S.th = p.th + Math.PI; S.vx = S.vz = 0; }
    poseMisch(S.pose, P_TREFFER, Math.min(1, 12 * dt), S.pose);
    if (ein.leicht || ein.schwer || ein.ausweichen || ein.greifen) { g.mash++; comicText(g.mash >= 7 ? "LOS!" : "!", S.x, S.y + 2.3, S.z); padRumpeln(.2, .2, 40); }
    if (!g || !p || g.t > 3.8 || g.mash >= 7) { if (g && g.t <= 3.8 && p) comicText("LOSGERISSEN!", S.x, S.y + 2.4, S.z, "gross"); griffOLos(); S.unverw = .6; }
    return;
  }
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
    else if (S.konterT > 0 && konterVersuch()) return;
    else if (S.zt > d * .55 && now - PUFFER.ausweichen < .15 && S.ausweichN < (S.stil === "wirbel" ? (hat("w_schritt") ? 3 : 2) : 1)) ausweichenStarten();
    else if (S.zt > d * .3 && now - PUFFER.schwer < .2 && !S.objekt && !S.walze && K.uhr - (S.saltoT ?? -9) > 1) { PUFFER.schwer = -9; S.komboN = 0; S.duck = 0; S.saltoT = K.uhr; zugStarten(SALTO[S.stil], zielWaehlen(K.eRichtung?.[0], K.eRichtung?.[1], 7)); }
    else if (S.zt > d * .6 && now - PUFFER.leicht < .2) { PUFFER.leicht = -9; S.komboN = 0; const z = kombo(S.stil); if (z) { zugStarten(z); S.komboN = 1; } }
    return;
  }
  if (S.zustand === "greifen") {
    const e = S.griff; if (!e || !lebend(e) || e.zustand !== "gegriffen" || (e.online && !e.griffLokal)) { if (e?.online && e.griffLokal) griffLoesen(); S.griff = null; S.zustand = "frei"; S.zug = null; return; }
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
      if (now - PUFFER.schwer < .3 && !S.objekt) { const w = verlaengerung(z); if (w) { PUFFER.schwer = -9; S.komboN = 0; zugStarten(w, K.ziel && lebend(K.ziel) && Math.hypot(K.ziel.x - S.x, K.ziel.z - S.z) < 5 ? K.ziel : null); return; } }
      if (now - PUFFER.leicht < .3 && !S.objekt && LEICHT.has(z)) { const n = kombo(S.stil); if (n) { PUFFER.leicht = -9; zugStarten(n); S.komboN++; return; } }
      if (now - PUFFER.schwer < .3 && !S.objekt && LEICHT.has(z) && z !== PL.d3) { PUFFER.schwer = -9; zugStarten(finisher(S.stil)); S.komboN = 0; return; }
      if (now - PUFFER.ausweichen < .2) { PUFFER.ausweichen = -9; S.komboN = 0; ausweichenStarten(); return; }
      if (S.objekt && now - PUFFER.leicht < .3 && z === PL.objekt) { PUFFER.leicht = -9; zugStarten(PL.objekt); return; }
    }
    if (S.zt >= z.dauer) { S.zug = null; S.zustand = "frei"; S.zt = 0; S.komboN = 0; S.drehOff = 0; S.ky = 0; S.duck = 0; S.salto = 0; S.rolle = 0; if (z.treffer.some(h => h.objekt) && S.objekt && S.trefferN) { S.objektLeben--; if (S.objektLeben <= 0) objektKaputt(); } }
    return;
  }
  // frei oder Block
  S.drehOff = 0; S.duck = 0; if (!S.luft) S.ky = 0;
  if (S.luft) { sprungUpdate(dt, ein, now); return; }
  if (S.landT > 0) { S.landT -= dt; S.duck = Math.sin(S.landT / .14 * Math.PI) * .14; }
  if (S.konterT > 0 && konterVersuch()) return;
  if (now - PUFFER.ausweichen < .12 && (!G.kampf || ein.sprint) && !S.objekt) { PUFFER.ausweichen = -9; springen(1); return; }   // außerhalb von Kämpfen (und im Sprint) springt A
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
    if (e && ["kreisen", "nah", "getroffen", "block"].includes(e.zustand)) { S.griff = e; S.zustand = "greifen"; S.zt = 0; S.griffT = 0; S.griffKnie = 0; S.zug = null; e.zustand = "gegriffen"; e.zug = null; if (e.online) { e.griffLokal = true; window.ONLINE.griff(e.id, true); } S.th = Math.atan2(-(e.x - S.x), -(e.z - S.z)); tonEffekt("klong"); comicText("GEPACKT!", e.x, e.y + 2, e.z); return; }
    const o = objektNah(); if (o) { S.objektKandidat = o; zugStarten(PL.aufheben, null); S.th = Math.atan2(-(o.x - S.x), -(o.z - S.z)); return; }
  }
  if (now - PUFFER.leicht < .15) {
    PUFFER.leicht = -9;
    if (S.objekt) { zugStarten(PL.objekt); return; }
    if (S.stil === "dick" && hat("d_moebel") && !zielWaehlen(null, null, 2.2, true)) { const o = objektNah(); if (o) { S.objektKandidat = o; zugStarten(PL.aufheben); return; } }
    S.komboN = 0; const z = kombo(S.stil); if (z) { zugStarten(z); S.komboN = 1; } return;
  }
  if (now - PUFFER.schwer < .15 && !S.objekt && K.eRichtung && !(S.lade > 0)) {
    const z = zielWaehlen(K.eRichtung[0], K.eRichtung[1], 7.5);
    if (z && (G.kampf || z.online)) { const dx = z.x - S.x, dz = z.z - S.z, d = Math.hypot(dx, dz), c = (dx * K.eRichtung[0] + dz * K.eRichtung[1]) / (d || 1); if (d > 2.4 && c > .7) { PUFFER.schwer = -9; S.komboN = 0; zugStarten(ANSTURM[S.stil], z); return; } }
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
    if (!G.kampf && !(window.ONLINE?.kaempfer?.() || []).some(f => Math.hypot(f.x - S.x, f.z - S.z) < 3.5) && autoNah()) return;   // Y neben dem Volvo = einsteigen
    S.komboN = 0; zugStarten(finisher(S.stil)); return;
  }
  if (ein.spott) { zugStarten(PL.spott, null); return; }
  // Laufen
  const kampfNah = G.kampf && G.liste.some(e => lebend(e) && Math.hypot(e.x - S.x, e.z - S.z) < 9);
  S.sprint = !!ein.sprint && !S.objekt;
  const tempo = (S.sprint ? (kampfNah ? 7.8 : 11.5) : ein.mag > .7 ? (kampfNah ? 4.6 : 6.4) : ein.mag * (kampfNah ? 4 : 3.2)) * STILE[S.stil].tempo * (S.objekt ? .8 : 1);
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
  if (S.sprint && v > 6) { FX.speed = v > 9; if (Math.random() < dt * 12) staubPuff(S.x - S.vx * .05, S.y + .15, S.z - S.vz * .05, 1, "#e9e1d2", .3, 1.2); }
  let ziel = S.sprint && v > 6 ? (() => { const p = laufPose(S.lauf, 1.35, false); p.r = [p.r[0] - .42, p.r[1], p.r[2]]; p.al = [p.al[0] - .5, 0, .25]; p.ar = [p.ar[0] - .5, 0, -.25]; return p; })() : v > .3 ? laufPose(S.lauf, .35 + st * .65, kampfNah) : kampfNah ? poseMisch(P_STAND, pose({rv: .12, alv: 1.05, als: .14, arv: .95, ars: .12, blv: .22, brv: -.12}), (Math.sin(now * 3.2) + 1) / 2) : poseMisch(P_RUHE, pose({rv: -.04, alv: .1, arv: .1, als: .1, ars: .1}), (Math.sin(now * 1.6) + 1) / 2);
  if (S.objekt) ziel = {...ziel, al: [...P_TRAGEN.al], ar: [...P_TRAGEN.ar]};
  poseMisch(S.pose, ziel, Math.min(1, 14 * dt), S.pose);
  S.bob = v > .3 ? Math.abs(Math.sin(S.lauf)) * .08 * st : 0;
}
// ---------- Springen (schnell und knackig), Doppelsprung mit Salto, Sturzpfote aus der Luft ----------
function springen(art) {
  S.luft = true; S.jvy = art === 2 ? 8.2 : 9; S.ky = Math.max(S.ky || 0, .02); S.doppel = art === 2; S.sprungSalto = 0; S.sturz = false; S.zustand = "frei";
  S.sicher = S.sicher || {x: S.x, z: S.z};
  const k = K.eRichtung; if (k && Math.hypot(S.vx, S.vz) < 2) { S.vx = k[0] * 6; S.vz = k[1] * 6; }   // aus dem Stand trotzdem ein Stück nach vorn
  staubPuff(S.x, S.y + .15, S.z, art === 2 ? 3 : 5, "#e9e1d2", .45, 2.2); tonEffekt("wusch", art === 2 ? 14 : 8);
  if (art === 2) { comicText("HUI!", S.x, S.y + S.ky + 2.2, S.z, "klein"); padRumpeln(.2, .2, 60); }
}
function sprungUpdate(dt, ein, now) {
  const G0 = S.sturz ? 60 : 32; S.jvy -= G0 * dt; S.ky += S.jvy * dt;
  // Steuern in der Luft: der Schwung bleibt, die Richtung lässt sich nachziehen
  if (K.eRichtung && ein.mag > .1 && !S.sturz) { const max = Math.max(6, Math.hypot(S.vx, S.vz)); S.vx = lerp(S.vx, K.eRichtung[0] * max, Math.min(1, 3 * dt)); S.vz = lerp(S.vz, K.eRichtung[1] * max, Math.min(1, 3 * dt)); S.th += winkelDiff(S.th, Math.atan2(-K.eRichtung[0], -K.eRichtung[1])) * Math.min(1, 8 * dt); }
  if (!bewegen(S, S.vx * dt, S.vz * dt)) { S.vx *= .5; S.vz *= .5; }
  if (S.doppel && S.sprungSalto < Math.PI * 2) S.sprungSalto = Math.min(Math.PI * 2, S.sprungSalto + dt * 15);
  if (now - PUFFER.ausweichen < .12 && !S.doppel && !S.sturz) { PUFFER.ausweichen = -9; springen(2); return; }   // Doppelsprung
  if (now - PUFFER.leicht < .15 && !S.sturz && S.ky > .45) { PUFFER.leicht = -9; S.sturz = true; S.jvy = -14; S.vx *= .4; S.vz *= .4; S.sprungSalto = 0; comicText("STURZPFOTE!", S.x, S.y + S.ky + 2, S.z, "stil"); tonEffekt("wusch", 18); }
  const steigt = S.jvy > 0, ziel = S.sturz ? pose({rv: .35, alv: 2.6, arv: 2.6, als: .5, ars: .5, blv: .2, brv: -.6, bls: .3, brs: .3})
    : steigt ? pose({rv: .15, alv: 2.4, arv: 1.7, als: .45, ars: .4, blv: 1.25, brv: .35}) : pose({rv: -.1, alv: 1.3, arv: 1.3, als: 1.1, ars: 1.1, blv: .5, brv: .1});
  poseMisch(S.pose, ziel, Math.min(1, 18 * dt), S.pose);
  if (S.sturz && Math.random() < dt * 30) geistSpawnen(STILE[S.stil].farbe);
  if (S.ky <= 0 && S.jvy < 0) landen();
}
function landen() {
  const sturz = S.sturz; S.luft = false; S.ky = 0; S.jvy = 0; S.doppel = false; S.sturz = false; S.sprungSalto = 0; S.landT = .14;
  if (hindernisBei(S.x, S.z, bodenY(S.x, S.z), .38)) {   // auf einem Hindernis gelandet: zum nächsten freien Fleck
    let ok = false; for (let r = .3; r < 3 && !ok; r += .3) for (let i = 0; i < 12 && !ok; i++) { const w = i / 12 * Math.PI * 2, x = S.x + Math.sin(w) * r, z = S.z + Math.cos(w) * r; if (!hindernisBei(x, z, bodenY(x, z), .38) && !nass(x, z)) { S.x = x; S.z = z; ok = true; } }
    if (!ok && S.sicher) { S.x = S.sicher.x; S.z = S.sicher.z; }
  }
  S.y = bodenY(S.x, S.z); S.sicher = {x: S.x, z: S.z};
  staubPuff(S.x, S.y + .15, S.z, sturz ? 14 : 4, "#e9e1d2", sturz ? 1 : .45, sturz ? 5 : 2); tonEffekt(sturz ? "hart" : "landung", sturz ? 16 : 0);
  if (!sturz) { S.vx *= .6; S.vz *= .6; return; }
  vr.wackeln = Math.max(vr.wackeln || 0, .5); padRumpeln(.7, .5, 140); blitzen(); S.vx = S.vz = 0;
  for (const e of G.liste) { if (!lebend(e) || e.zustand === "wartet") continue; const dx = e.x - S.x, dz = e.z - S.z, d = Math.hypot(dx, dz); if (d < 2.4) trefferAufGegner(e, {schaden: 16, stoss: 5, hoch: 3.5, nieder: true, schwer: true, stun: 1, text: "STURZPFOTE!"}, [dx / (d || 1), dz / (d || 1)]); }
}
// Volvo zur Katze holen (O / R3): erscheint mit Staubwolke auf einem freien Platz in der Nähe
function autoHolen() {
  if (!K.zuFuss || K.heat || S.zustand === "ko") return;
  if ((K.holCd || 0) > 0) { meldungZeigen(`Der Volvo ist gleich wieder bereit (${Math.ceil(K.holCd)} s)`, "gelb"); return; }
  const a = vr.auto; if (Math.hypot(a.x - S.x, a.z - S.z) < 4.5) { meldungZeigen("Der Volvo steht doch schon neben dir!", "gelb"); return; }
  const rx = Math.cos(S.th), rz = -Math.sin(S.th), fx = -Math.sin(S.th), fz = -Math.cos(S.th);
  const frei = (x, z) => { const y = bodenY(x, z); if (nass(x, z) || !imFeld(x, z, 10)) return false; for (const [ox, oz] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) if (hindernisBei(x + ox, z + oz, y, .9)) return false; return true; };
  let ort = null;
  for (const d of [3.2, 4.2, 5.5, 7]) { for (const [ax, az] of [[rx, rz], [-rx, -rz], [fx, fz], [-fx, -fz], [rx + fx, rz + fz], [-rx + fx, -rz + fz], [rx - fx, rz - fz], [-rx - fx, -rz - fz]]) { const l = Math.hypot(ax, az), x = S.x + ax / l * d, z = S.z + az / l * d; if (frei(x, z)) { ort = {x, z}; break; } } if (ort) break; }
  if (!ort) { meldungZeigen("Hier ist kein Platz für den Volvo.", "gelb"); return; }
  staubPuff(a.x, a.y + .5, a.z, 10, "#e9e1d2", 1, 4);
  Object.assign(a, {x: ort.x, z: ort.z, y: bodenY(ort.x, ort.z), th: S.th, vx: 0, vz: 0, vy: 0, om: 0, boden: true, luft: 0, grind: null, wallrun: null, wand: null, dive: 0, boost: 0});
  a.sicher = {x: ort.x, z: ort.z, th: S.th}; if (vr.auto3d) { vr.auto3d.pitch = 0; vr.auto3d.feder = vr.auto3d.federV = 0; }
  for (let i = 0; i < 3; i++) setTimeout(() => staubPuff(ort.x + (Math.random() - .5) * 3, bodenY(ort.x, ort.z) + .4, ort.z + (Math.random() - .5) * 3, 6, i === 1 ? "#ffe14d" : "#e9e1d2", 1.1, 4), i * 70);
  comicText("VOLVO!", ort.x, bodenY(ort.x, ort.z) + 2.4, ort.z, "gross"); tonEffekt("hupe"); vr.wackeln = Math.max(vr.wackeln || 0, .3);
  K.holCd = G.kampf ? 12 : 4;
}
function ausweichenStarten() {
  S.ausweichN = S.zustand === "ausweichen" ? S.ausweichN + 1 : 1;
  const r = K.eRichtung || [Math.sin(S.th), Math.cos(S.th)], wirbel = S.stil === "wirbel";
  S.awx = r[0]; S.awz = r[1]; S.zustand = "ausweichen"; S.zt = 0; S.zug = null; S.ausweichDauer = wirbel ? .26 : .32; S.ausweichWeite = wirbel ? 3.4 : 2.9; S.getroffen = new Set();
  S.walze = S.stil === "dick" && hat("d_walze") && K.eRichtung && Math.hypot(S.vx, S.vz) > 3.5; if (S.walze) { S.ausweichDauer = .55; S.ausweichWeite = 6; S.th = Math.atan2(-r[0], -r[1]); comicText("DAMPFWALZE!", S.x, S.y + 2.2, S.z, "gross"); }
  tonEffekt("wusch"); staubPuff(S.x, S.y + .2, S.z, 3, "#e9e1d2", .5, 2, .5);
  if (!S.walze) for (const e of G.liste) {
    if (e.zustand !== "angriff" || !e.zug?.treffer?.length) continue; const h = e.zug.treffer.find((q, qi) => !e.trefferIdx?.has(qi) && q.t1 > e.zt); if (!h) continue; const bis = h.t0 - e.zt, d = Math.hypot(e.x - S.x, e.z - S.z);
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
  if (S.zt > 3 && BR.an) { brEnde(false); return; }
  if (S.zt > 3 && S.pvpKo) {   // im Kräftemessen mit anderen Spielern umgehauen: kostet nichts
    S.pvpKo = false; S.hp = S.hpMax; S.heat = 0; S.zustand = "frei"; S.kipp = 0; S.ky = 0; S.zt = 0; S.unverw = 3;
    meldungZeigen(`Du wachst auf … <b>${esc(S.pvpVon || "Jemand")}</b> hat dich umgehauen. Das kostet dich nichts.`, "gelb"); return;
  }
  if (S.zt > 3) {   // wieder aufwachen: 10 % der Kampfkasse sind weg, die Gegner ziehen ab
    const weg = Math.round(daten.geld * .1); daten.geld -= weg; daten.kos++; speichern();
    for (const e of [...G.liste]) gegnerWeg(e); G.kampf = false; G.boss = null; vr.fluchtVon = null;
    S.hp = S.hpMax; S.heat = 0; S.zustand = "frei"; S.kipp = 0; S.ky = 0; S.zt = 0; S.unverw = 2;
    meldungZeigen(`Du wachst auf … ${weg ? `<b>−${weg.toLocaleString("de-DE")} €</b> aus der Kampfkasse sind weg.` : "Zum Glück war die Kasse leer."}`, "rot");
  }
}

// ---------- Gegner-Update ----------
function angriffStarten(e, name) {
  e.zug = GA[name] || GA.jab; e.zustand = "angriff"; e.zt = 0; e.trefferIdx = new Set(); e.getroffenS = false; e.blink = hat("k_augen");
  e.gefahr = e.zug.treffer.some(h => h.unblockbar); if (e.gefahr) comicText("⚠", e.x, e.y + 2.5 * e.basis, e.z, "gefahr");
  e.cd = (1.75 - e.aggro * .75) * (e.raserei ? .5 : 1) + Math.random() * .9;
}
function angriffWaehlen(e, d) {
  if (e.konterBereit) { e.konterBereit = false; e.kette = null; comicText("KONTER!", e.x, e.y + 2.3, e.z, "gefahr"); return angriffStarten(e, e.zuege.includes("doppel") ? "doppel" : "jab"); }
  const nah = e.zuege.filter(z => z !== "rammen" && z !== "dose");
  if (e.ketten?.length && Math.random() < (e.boss ? .65 : e.anfuehrer || e.veteran ? .55 : .4)) { const k = wahl(e.ketten); e.kette = k.slice(1); return angriffStarten(e, k[0]); }
  e.kette = null; angriffStarten(e, wahl(nah.length ? nah : ["jab"]));
}
function weichen(e) {   // Seit- oder Rückschritt, danach oft ein Gegenschlag
  const dx = e.x - S.x, dz = e.z - S.z, d = Math.hypot(dx, dz) || 1, sd = Math.random() < .5 ? 1 : -1, back = Math.random() < .45;
  let wx = back ? dx / d : dx / d * .3 - dz / d * sd, wz = back ? dz / d : dz / d * .3 + dx / d * sd; const l = Math.hypot(wx, wz) || 1;
  e.wx = wx / l; e.wz = wz / l; e.zustand = "weicht"; e.zt = 0; e.unverw = .28; e.kette = null; if (Math.random() < .6) e.konterBereit = true;
  comicText("AUSGEWICHEN!", e.x, e.y + 2.2, e.z, "block"); tonEffekt("wusch", 6); staubPuff(e.x, e.y + .2, e.z, 4, "#e9e1d2", .45, 2);
}
// Geworfene Dosen, Bücher und Kreide
const GESCHOSSE = [];
function geschossWerfen(e) {
  const art = e.typ === "jura" ? "buch" : e.typ === "lehramt" ? "kreide" : "dose";
  const geo = art === "buch" ? new T.BoxGeometry(.32, .09, .24) : art === "kreide" ? new T.BoxGeometry(.07, .07, .24) : new T.CylinderGeometry(.08, .08, .24, 8);
  const farbe = art === "buch" ? "#8b1e2d" : art === "kreide" ? "#f4f1e8" : wahl(["#d62828", "#2a9d8f", "#f4a261", "#c0c0c0", "#3a86ff"]);
  const m = new T.Mesh(geo, new T.MeshToonMaterial({color: farbe, gradientMap: stufen()})); m.castShadow = true;
  const fx = -Math.sin(e.th), fz = -Math.cos(e.th), sx = e.x + fx * .5, sz = e.z + fz * .5, sy = e.y + 1.65 * e.basis;
  const tx = S.x + S.vx * .3, tz = S.z + S.vz * .3, ty = S.y + 1.05, dx = tx - sx, dz = tz - sz, dist = Math.hypot(dx, dz) || 1, flug = Math.max(.25, dist / 15);
  m.position.set(sx, sy, sz); vr.szene.add(m); tonEffekt("wusch", 8);
  GESCHOSSE.push({m, x: sx, y: sy, z: sz, vx: dx / flug, vz: dz / flug, vy: (ty - sy) / flug + 4.9 * flug, t: 0, e, art});
}
function geschosseUpdate(dt) {
  for (let i = GESCHOSSE.length - 1; i >= 0; i--) {
    const g = GESCHOSSE[i]; g.t += dt; g.vy -= 9.8 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; g.m.position.set(g.x, g.y, g.z); g.m.rotation.x += dt * 14; g.m.rotation.z += dt * 9;
    let weg = g.t > 3 || g.y < bodenY(g.x, g.z) || hindernisBei(g.x, g.z, g.y, .1);
    if (!weg && K.zuFuss && Math.hypot(g.x - S.x, g.z - S.z) < .75 && Math.abs(g.y - (S.y + (S.ky || 0) + 1)) < 1) {
      const l = Math.hypot(g.vx, g.vz) || 1; trefferAufSpieler({x: g.x - g.vx / l, z: g.z - g.vz / l, kraft: g.e.kraft, echt: g.e}, {schaden: 8, stoss: 2, stun: .4});
      comicText(g.art === "buch" ? "PARAGRAPH!" : "PLONK!", g.x, g.y + .6, g.z); weg = true;
    }
    if (weg) { staubPuff(g.x, Math.max(g.y, bodenY(g.x, g.z) + .2), g.z, 4, "#e9e1d2", .35, 2); vr.szene.remove(g.m); g.m.geometry.dispose(); g.m.material.dispose(); GESCHOSSE.splice(i, 1); }
  }
}
function geschosseWeg() { for (const g of GESCHOSSE) { vr.szene.remove(g.m); g.m.geometry.dispose(); g.m.material.dispose(); } GESCHOSSE.length = 0; }
function gegnerUpdate(dt) {
  const lebende = G.liste.filter(lebend).length, angreifer = G.liste.filter(e => e.zustand === "angriff" && e.zug !== GA.spott).length, maxAngr = (lebende > 1 ? 2 : 1) + (G.boss ? 1 : 0);
  G.wurfCd = Math.max(0, (G.wurfCd || 0) - dt);
  G.formWinkel = (G.formWinkel || 0) + dt * .3; G.lern = kl(((K.nurLeicht || 0) - 6) * .045, 0, .35);
  const kreis = G.liste.filter(e => e.zustand === "kreisen");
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
      const fsx = -Math.sin(S.th), fsz = -Math.cos(S.th), hinten = (fsx * -dx + fsz * -dz) / (d || 1) < -.3;   // steht hinter der Katze?
      if (hinten) e.cd -= dt * .7;   // von hinten wird lieber zugeschlagen
      const offen = S.zustand !== "ko" && S.zustand !== "liegt" && !K.heat;
      const darf = offen && ((e.konterBereit && angreifer <= maxAngr) || (e.cd <= 0 && angreifer < maxAngr));
      const wunsch = darf ? 1.25 : 3.1 + (e.anfuehrer ? .4 : 0);
      let mx = 0, mz = 0; const ux = dx / (d || 1), uz = dz / (d || 1);
      if (darf) { if (d > wunsch + .3) { mx += ux; mz += uz; } }
      else {   // verteilt im Kreis um die Katze, damit immer jemand in ihrem Rücken steht
        const k = kreis.indexOf(e), n = Math.max(1, kreis.length), w = G.formWinkel + (k < 0 ? 0 : k) * Math.PI * 2 / n, px = S.x + Math.sin(w) * wunsch, pz = S.z + Math.cos(w) * wunsch, ex = px - e.x, ez = pz - e.z, el = Math.hypot(ex, ez);
        if (el > .4) { mx += ex / el * Math.min(1, el / 1.5); mz += ez / el * Math.min(1, el / 1.5); }
        if (d < 2.2) { mx -= ux * .8; mz -= uz * .8; }
      }
      for (const g of G.liste) if (g !== e && lebend(g)) { const sx = e.x - g.x, sz = e.z - g.z, sd = Math.hypot(sx, sz); if (sd < 1.6 && sd > .01) { mx += sx / sd * (1.6 - sd); mz += sz / sd * (1.6 - sd); } }   // nicht übereinander
      const ml = Math.hypot(mx, mz); if (ml > .05) { const v = e.tempo * (d > 8 ? 1.25 : darf ? 1.05 : .75) * Math.min(1, ml); bewegen(e, mx / ml * v * dt, mz / ml * v * dt, .35); e.lauf += dt * (4 + v); ziel = laufPose(e.lauf, .35 + Math.min(1, v / 5) * .5, true); }
      else ziel = poseMisch(P_STAND, pose({rv: .12, alv: 1.05, arv: .95, blv: .22, brv: -.12}), (Math.sin(vr.uhr * 3 + e.phase) + 1) / 2);
      if (darf && d < 2.2) angriffWaehlen(e, d);
      else if (darf && d > 4.5 && d < 11 && Math.random() < dt * .8) {   // aus der Distanz: anrennen, springen oder werfen
        const fern = ["rammen", "dose", "sprung"].filter(z => e.zuege.includes(z) && (z !== "sprung" || d < 6.5) && (z !== "rammen" || d < 9));
        if (fern.length) { e.kette = null; angriffStarten(e, wahl(fern)); if (e.zug === GA.rammen) e.blink = true; }
      }
      else if (!darf && offen && d > 2.8 && d < 12 && G.wurfCd <= 0 && e.zuege.includes("dose") && Math.random() < dt * .35) { G.wurfCd = 2.2 + Math.random() * 1.5; e.kette = null; angriffStarten(e, "dose"); e.cd = Math.max(e.cd, .8); }   // aus dem Kreis heraus werfen
      else if (!darf && Math.random() < dt * .04 && d < 7) { e.zug = GA.spott; e.zustand = "angriff"; e.zt = 0; e.trefferIdx = new Set(); }
      // auf Angriffe der Katze reagieren: ausweichen oder blocken (wer nur Schläge spammt, wird durchschaut)
      if (S.zustand === "angriff" && S.zt < .1 && d < 2.8 && !e.reagiert && e.zustand === "kreisen") {
        e.reagiert = true; const r = Math.random(), aw = e.ausweichC + G.lern * .4, bl = e.blockChance + G.lern;
        if (r < aw) weichen(e); else if (r < aw + bl) { e.zustand = "block"; e.zt = 0; e.blockDauer = .7; }
      }
      if (S.zustand !== "angriff") e.reagiert = false;
      if (TYPEN[e.typ].flieht && e.hp < e.hpMax * .25 && !e.boss) { e.zustand = "flucht"; e.zt = 0; sprechblase(`${e.name}: „${wahl(["Ich hau ab!", "Mama!", "Das war's nicht wert!"])}“`); }
    } else if (e.zustand === "block") { ziel = P_BLOCK; rate = 20; e.th += winkelDiff(e.th, zuSpieler) * Math.min(1, 8 * dt); if (e.zt > (e.blockDauer || .7)) { e.zustand = "kreisen"; e.zt = 0; e.blockDauer = .7; } }
    else if (e.zustand === "weicht") {
      const f = e.zt / .3, sp = 2.4 / .3 * (1.5 - f); bewegen(e, e.wx * sp * dt, e.wz * sp * dt, .35); e.th += winkelDiff(e.th, zuSpieler) * Math.min(1, 10 * dt);
      ziel = pose({rv: -.2, alv: 1.2, arv: 1.1, blv: .5, brv: -.4, bls: .3, brs: .3}); rate = 25; if (e.zt > .3) { e.zustand = "kreisen"; e.zt = 0; }
    }
    else if (e.zustand === "angriff") {
      const z = e.zug, t = e.zt;
      if (t < (z.treffer[0]?.t0 ?? .3) - .05 && !z.rennen) e.th += winkelDiff(e.th, zuSpieler) * Math.min(1, 6 * dt);   // während des Ausholens zielen
      const fx = -Math.sin(e.th), fz = -Math.cos(e.th);
      for (const [a, b, dd] of z.vor) if (t > a && t - dt < b) { let dist = dd * (Math.min(t, b) - Math.max(t - dt, a)) / (b - a); if (!z.rennen && d < 1.1) dist = 0; bewegen(e, fx * dist, fz * dist, .35); }
      e.ky = 0; for (const [a, b, h] of z.huepf || []) if (t > a && t < b) e.ky = Math.sin((t - a) / (b - a) * Math.PI) * h;
      e.drehOff = z.dreh && t > z.dreh[0] && t < z.dreh[1] ? z.dreh[2] * sstep(z.dreh[0], z.dreh[1], t) : 0;
      for (const [hi, h] of z.treffer.entries()) {
        if (t < h.t0 || t - dt > h.t1) continue; if (!h.alle && e.trefferIdx.has(hi)) continue; if (h.alle && t - (e.letzterTrefferS || -9) < h.alle) continue;
        const c = (dx * fx + dz * fz) / (d || 1);
        if (d < h.reich * 1.1 && (h.winkel < -.5 || c > h.winkel) && Math.abs(S.ky) < 1.2) { if (trefferAufSpieler(e, h)) { if (!h.alle) e.trefferIdx.add(hi); e.letzterTrefferS = t; } else if (!h.alle) e.trefferIdx.add(hi); }
      }
      if (z.wurf && t >= z.wurf && t - dt < z.wurf) geschossWerfen(e);
      if (z.beben && t >= z.beben && t - dt < z.beben) { vr.wackeln = .6; staubPuff(e.x, e.y + .2, e.z, 12, "#d9cfbf", 1.1, 5, .5); }
      const k = z.keys; let i = 0; while (i < k.length - 1 && k[i + 1][0] <= t) i++; const [t0, p0] = k[i], [t1, p1] = k[Math.min(i + 1, k.length - 1)];
      ziel = poseMisch(p0, p1, t1 > t0 ? sstep(0, 1, (t - t0) / (t1 - t0)) : 1, e.tmp ??= poseKopie(P_STAND)); rate = 30;
      if (t >= z.dauer) {
        e.drehOff = 0; e.ky = 0;
        if (e.kette?.length && d < 2.9 && S.zustand !== "ko" && S.zustand !== "liegt" && !K.heat) angriffStarten(e, e.kette.shift());   // eigene Kombo weiterführen
        else { e.zug = null; e.kette = null; e.zustand = "kreisen"; e.zt = 0; }
      }
    } else if (e.zustand === "getroffen") {
      bewegen(e, e.vx * dt, e.vz * dt, .35); e.vx *= Math.exp(-6 * dt); e.vz *= Math.exp(-6 * dt); ziel = e.trefferPose || P_TREFFER; rate = 26;
      if (e.ky > 0) { e.zustand = "fliegt"; e.vy = 0; e.flug = .2; }
      else if (e.zt > e.stun) { e.zt = 0; e.cd = Math.max(e.cd, .25); if (e.ausbruch) { e.ausbruch = false; e.zustand = "block"; e.blockDauer = 1.1; comicText("DECKUNG!", e.x, e.y + 2.2, e.z, "block"); } else e.zustand = "kreisen"; }
    } else if (e.zustand === "gegriffen") { ziel = P_GEGRIFFEN; rate = 14; }
    else if (e.zustand === "fliegt") {
      e.flug += dt; e.vy -= 20 * dt; e.ky = Math.max(0, e.ky + e.vy * dt); const ok = bewegen(e, e.vx * dt, e.vz * dt, .35); e.vx *= Math.exp(-1.2 * dt); e.vz *= Math.exp(-1.2 * dt);
      if (!ok && Math.hypot(e.vx, e.vz) > 4) { e.vx *= -.3; e.vz *= -.3; tonEffekt("boing", 12); comicText("BONK!", e.x, e.y + 1.5, e.z); staubPuff(e.x, e.y + 1, e.z, 5, "#e9e1d2", .6, 3); }
      if (e.wucht) for (const g of G.liste) if (g !== e && lebend(g) && g.zustand !== "fliegt" && Math.hypot(g.x - e.x, g.z - e.z) < 1.2) { const l = Math.hypot(e.vx, e.vz) || 1; trefferAufGegner(g, {schaden: 15, stoss: 6, nieder: true, schwer: true, text: "MITGERISSEN!"}, [e.vx / l, e.vz / l]); }
      ziel = P_LIEGEN; rate = 10; e.kipp = lerp(e.kipp || 0, +Math.PI / 2, Math.min(1, 8 * dt));
      if (e.ky <= 0 && e.flug > .15 && e.abprall) { e.abprall = false; e.ky = 0; e.vy = 6.5; e.flug = 0; e.vx *= .3; e.vz *= .3; staubPuff(e.x, e.y + .2, e.z, 12, "#e9e1d2", 1, 5, .5); tonEffekt("hart", 20); comicText("ABPRALL!", e.x, e.y + 1.4, e.z, "gross"); vr.wackeln = Math.max(vr.wackeln || 0, .6); padRumpeln(.8, .5, 160); }
      if (e.ky <= 0 && e.flug > .15) { e.ky = 0; e.jongliert = false; e.luftN = 0; staubPuff(e.x, e.y + .2, e.z, 6, "#e9e1d2", .8, 3); tonEffekt("landung"); vr.wackeln = Math.max(vr.wackeln || 0, .25); e.wucht = false;
        if (e.ko) { e.zustand = "ko"; e.zt = 0; gegnerKO(e); } else { e.zustand = "liegt"; e.zt = 0; } }
    } else if (e.zustand === "liegt") { ziel = P_LIEGEN; e.kipp = +Math.PI / 2; if (e.zt > 1.3) { e.zustand = "aufstehen"; e.zt = 0; e.unverw = .5; } }
    else if (e.zustand === "aufstehen") { e.kipp = lerp(+Math.PI / 2, 0, sstep(0, .55, e.zt)); ziel = P_STAND; if (e.zt > .6) { e.kipp = 0; e.zt = 0; e.cd = .4;
      if (d < 2.4 && S.zustand !== "ko" && Math.random() < (e.veteran || e.anfuehrer || e.boss ? .5 : .28)) { e.kette = null; angriffStarten(e, "fege"); } else e.zustand = "kreisen"; } }
    else if (e.zustand === "ko") { ziel = P_LIEGEN; e.kipp = +Math.PI / 2; if (Math.random() < dt * 3) staubPuff(e.x, e.y + .6, e.z, 1, "#ffe14d", .25, .8, 1.5); if (e.zt > 2.2) e.weg = (e.weg || 0) + dt; }
    else if (e.zustand === "flucht") {
      const w = Math.atan2(dx, dz); e.th += winkelDiff(e.th, w) * Math.min(1, 6 * dt); bewegen(e, -Math.sin(e.th) * 5 * dt, -Math.cos(e.th) * 5 * dt, .35); e.lauf += dt * 10; ziel = laufPose(e.lauf, 1, false); ziel = {...ziel, al: [.3, 0, -2.6], ar: [.3, 0, 2.6]};
      if (d > 25) e.weg = (e.weg || 0) + dt;
    }
    if (e.zustand !== "heat") poseMisch(e.pose, ziel, Math.min(1, rate * dt), e.pose);
    // Blinken vor dem Angriff (Katzenaugen)
    const h0 = e.zustand === "angriff" ? e.zug?.treffer.find((h, hi) => !e.trefferIdx.has(hi) && e.zt < h.t0) : null;
    e.blinkt = h0 && e.gefahr && e.zt > h0.t0 - .45 ? 2 : h0 && e.blink && e.zt > h0.t0 - .3 ? 1 : 0;   // rot = nicht blockbar, gelb = Katzenaugen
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
function figurZeichnen(g, o, pose, kipp, extraY, dreh, blink, salto = 0, rolle = 0) {
  poseSetzen(g, pose); g.rotation.order = "YXZ"; const th = o.th + (dreh || 0); g.rotation.set((kipp || 0) + salto, th, rolle);
  // beim Liegen um die Körpermitte kippen (die Figur liegt dann flach auf dem Boden)
  const liegen = Math.abs(kipp || 0) / (Math.PI / 2), sk = g.scale.x;
  let px = o.x, py = (o.y ?? bodenY(o.x, o.z)) + (extraY || 0) + liegen * .25 * sk, pz = o.z;
  if (salto || rolle) {   // Salto und Rad drehen um die Körpermitte statt um die Füße
    const h = .9 * sk, a = (kipp || 0) + salto, vx0 = -h * Math.sin(rolle), vy0 = h * Math.cos(rolle) * Math.cos(a), vz0 = h * Math.cos(rolle) * Math.sin(a);
    px -= vx0 * Math.cos(th) + vz0 * Math.sin(th); pz -= -vx0 * Math.sin(th) + vz0 * Math.cos(th); py += h - vy0;
  }
  g.position.set(px, py, pz);
  if (g.userData.haupt) { const m = g.userData.haupt.material; if (blink === 2) m.emissive?.setRGB(.85, .06, .02); else m.emissive?.setRGB(blink ? .6 : 0, blink ? .5 : 0, blink ? .1 : 0); }
}
K.zeichnen = dt => {
  if (!K.aktiv) return;
  const LIEGEN = ["fliegt", "liegt", "aufstehen", "ko"];
  if (K.zuFuss && K.figur) {
    S.y = bodenY(S.x, S.z); if (!LIEGEN.includes(S.zustand) && S.kipp) S.kipp = Math.abs(S.kipp) < .02 ? 0 : lerp(S.kipp, 0, Math.min(1, 10 * dt));   // nie gekippt stehen bleiben
    if (S.zustand !== "angriff") { S.salto = 0; S.rolle = 0; }
    figurZeichnen(K.figur, S, S.pose, S.kipp, (S.ky || 0) + (S.bob || 0) - (S.duck || 0), S.drehOff, false, (S.salto || 0) + (S.luft ? -(S.sprungSalto || 0) : 0), S.rolle || 0);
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
  // Bossrush: Runde und Zeit
  { const br = $("#khBR"); br.hidden = !(BR.an || BR.fertig); if (!br.hidden) br.innerHTML = `<b>👑 BOSSRUSH</b><span>${BR.runde ? (BR.runde < BR_RUNDEN ? `Runde ${BR.runde}/${BR_RUNDEN}` : "FINALE") : "gleich geht's los"}</span><em>${brZeit(BR.t)}</em>`; }
  // kleine Lebensleisten über den Gegnern
  for (const e of G.liste) { const p = e.leiste; if (!p) continue; const s = lebend(e) && G.kampf && e !== z ? zuBild(e.x, e.y + 2.35 * e.basis + (e.ky || 0), e.z) : null; p.style.display = s ? "" : "none"; if (s) { p.style.transform = `translate(${s[0]}px,${s[1]}px)`; p.firstChild.style.width = e.hp / e.hpMax * 100 + "%"; } }
  // Aufforderungen: Heat-Aktion, Einsteigen
  const pr = $("#khPrompt"); let text = null, pos = null;
  if (K.heatMoeglich && !K.heat) { const e = K.heatMoeglich.e; text = `${taste("RT")}<b>HEAT</b><small>${esc(HEAT_AKTIONEN[K.heatMoeglich.art].name)}</small>`; pos = zuBild(e.x, e.y + 2.7 * e.basis, e.z); pr.className = "kh-prompt heat"; }
  else if (!G.kampf && autoNahe() && ["frei", "block"].includes(S.zustand) && !(window.ONLINE?.kaempfer?.() || []).some(f => Math.hypot(f.x - S.x, f.z - S.z) < 3.5)) { text = `${taste("Y", "F")}<b>Einsteigen</b>`; pos = zuBild(vr.auto.x, vr.auto.y + 2.4, vr.auto.z); pr.className = "kh-prompt"; }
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
const KAM_AUSWEG = [[0, 0], [0, .3], [0, .6], [0, .95], [.5, 0], [-.5, 0], [.5, .35], [-.5, .35], [1.1, .15], [-1.1, .15], [1.1, .5], [-1.1, .5], [1.7, .25], [-1.7, .25], [2.4, .25], [-2.4, .25], [Math.PI, .3]];   // Ausweich-Blickwinkel [Drehung, mehr Neigung]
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
  let fx = S.x, fy = S.y + 1.35 + (S.ky || 0) * .75, fz = S.z;
  if (ziel && !K.heat) { fx = lerp(fx, ziel.x, .3); fz = lerp(fz, ziel.z, .3); }
  let dist = c.dist + (G.kampf ? .8 : 0) + (G.boss ? 1 : 0), yaw = c.yaw, pitch = c.pitch;
  if (K.heat) {   // Heat-Aktion: Kamera seitlich, nah und tief, langsam kreisend
    const e = K.heat.e; fx = (S.x + e.x) / 2; fz = (S.z + e.z) / 2; fy = S.y + 1.1;
    K.heatYaw = K.heatYaw ?? (S.th + Math.PI / 2 * (Math.random() < .5 ? 1 : -1)); K.heatYaw += dt * .35; yaw = K.heatYaw; pitch = .12; dist = 4.4;
  } else K.heatYaw = null;
  let fovKick = 0;
  if (K.kick && !K.heat) { const q = K.kick, e = Math.sin(kl(1 - q.t / q.dauer, 0, 1) * Math.PI); dist *= 1 - (1 - (q.zoom || 1)) * e; pitch = kl(pitch + (q.pitch || 0) * e, -.15, 1.1); fovKick = (q.fov || 0) * e; }
  // Häuser im Weg: erst andere Blickwinkel probieren (höher, seitlich – in engen Gassen meist von oben), erst dann heranzoomen
  const kamPunkt = (yw, pt) => { const px = fx + Math.sin(yw) * Math.cos(pt) * dist, pz = fz + Math.cos(yw) * Math.cos(pt) * dist; return [px, Math.max(fy + Math.sin(pt) * dist, bodenY(px, pz) + .6), pz]; };
  const frei = (yw, pt) => { const [px, py, pz] = kamPunkt(yw, pt); return kamSicht(fx, fy, fz, px, py, pz, .18, .32, true); };
  c.aus ??= {y: 0, p: 0, wy: 0, wp: 0};
  if (!K.heat) {
    let wahl = [0, 0], wahlL = dist;
    if (frei(yaw, pitch) < .97) {
      let best = -1e9;
      for (const [dy, dp] of KAM_AUSWEG) {
        const pt = kl(pitch + dp, -.15, 1.38), tt = frei(yaw + dy, pt);
        const L = Math.min(tt, 1) * dist, sc = L - Math.abs(dy) * .55 - Math.max(0, pt - pitch) * .6 - (L < 1.6 ? 4 : 0) + (dy === c.aus.wy && dp === c.aus.wp ? .5 : 0);   // zu nah = unbrauchbar; kleine Vorliebe für die letzte Wahl gegen Zappeln
        if (sc > best) { best = sc; wahl = [dy, dp]; wahlL = L; }
      }
    }
    c.aus.wy = wahl[0]; c.aus.wp = wahl[1];
    const f2 = Math.min(1, 3.5 * dt); c.aus.y = lerp(c.aus.y, wahl[0], f2); c.aus.p = lerp(c.aus.p, wahl[1], f2);
    const y0 = yaw, p0 = pitch;
    yaw = y0 + c.aus.y; pitch = kl(p0 + c.aus.p, -.15, 1.38);
    if (wahlL >= 1.6 && frei(yaw, pitch) * dist < 1.6) { c.aus.y = wahl[0]; c.aus.p = wahl[1]; yaw = y0 + wahl[0]; pitch = kl(p0 + wahl[1], -.15, 1.38); }   // Schwenk ginge durch eine Wand: direkt hinspringen
  }
  const [px, py, pz] = kamPunkt(yaw, pitch);
  const tt = kamSicht(fx, fy, fz, px, py, pz, .18, .32, true), t = tt < 1 ? Math.max(.12, tt - .04) : 1;
  K.kamInfo = {tt, yaw, pitch, dist};
  const zx = lerp(fx, px, t), zy = Math.max(lerp(fy, py, t), bodenY(lerp(fx, px, t), lerp(fz, pz, t)) + .5), zz = lerp(fz, pz, t);
  K.kp ??= new T.Vector3(zx, zy, zz); const f = 1 - Math.exp(-(K.heat ? 5 : 10) * dt); K.kp.set(lerp(K.kp.x, zx, f), lerp(K.kp.y, zy, f), lerp(K.kp.z, zz, f));
  { const t2 = kamSicht(fx, fy, fz, K.kp.x, K.kp.y, K.kp.z, .18, .32, true); if (t2 < 1 && t >= 1) K.kp.set(zx, zy, zz);   // geglätteter Weg geht durch eine Wand: direkt zum freien Ziel springen
    else if (t2 < 1) { const q = Math.max(.12, t2 - .04); K.kp.set(lerp(fx, K.kp.x, q), lerp(fy, K.kp.y, q), lerp(fz, K.kp.z, q)); } }
  const w = vr.wackeln || 0; vr.wackeln = Math.max(0, w - dt * 2.5);
  let cx = K.kp.x + (Math.random() - .5) * w * .4, cy = K.kp.y + (Math.random() - .5) * w * .4, cz = K.kp.z;
  K.blick ??= new T.Vector3(fx, fy, fz); K.blick.lerp((K.blickZiel ??= new T.Vector3()).set(fx, fy, fz), Math.min(1, 12 * dt));
  const ib = vr.intro;   // Kamerafahrt vom Rundflug herunter
  if (ib) { ib.t += dt; const g = Math.min(1, ib.t / 1.8), h = sstep(0, .8, g), hy = sstep(.3, 1, g); cx = lerp(ib.x, cx, h); cz = lerp(ib.z, cz, h); cy = lerp(ib.y, cy, hy);
    k.position.set(cx, cy, cz); k.lookAt(lerp(ib.lx, K.blick.x, sstep(0, .75, g)), lerp(ib.ly, K.blick.y, sstep(0, .75, g)), lerp(ib.lz, K.blick.z, sstep(0, .75, g))); k.fov = lerp(ib.fov, 60, h); k.updateProjectionMatrix(); if (g >= 1) vr.intro = null; return; }
  if (TUNNEL.innen) { [cx, cy, cz] = tunnelKamera([cx, cy, cz]); K.kp.set(cx, cy, cz); }
  k.position.set(cx, cy, cz); k.lookAt(K.blick); k.fov = lerp(k.fov, (K.heat ? 50 : G.kampf ? 62 : 58) - fovKick + (S.sprint && Math.hypot(S.vx, S.vz) > 8 ? 9 : 0), Math.min(1, (K.kick ? 9 : 4) * dt)); k.updateProjectionMatrix();
};

// ---------- Hauptschleife zu Fuß ----------
K.update = echt => {
  if (!K.aktiv) return;
  // Zeit: kurzer Treffer-Stopp, Zeitlupe bei perfektem Ausweichen, Heat-Aktionen und Boss-K.O.
  K.stopp = Math.max(0, (K.stopp || 0) - echt); K.zeitlupe = Math.max(0, (K.zeitlupe || 0) - echt);
  const skala = K.stopp > 0 ? .06 : K.zeitlupe > 0 ? .35 : 1, dt = echt * skala; K.dt = dt; K.uhr = (K.uhr || 0) + dt;
  const ein = eingabe(); K.letzteEin = ein;
  if (ein.pause) { pause(true); return; }
  if (ein.skills) { K.menue("skills"); return; }
  const spielerNah = () => (window.ONLINE?.kaempfer?.() || []).some(f => Math.hypot(f.x - S.x, f.z - S.z) < 3.5);   // ein anderer Spieler direkt daneben: Y/K heißt Angriff, nicht Einsteigen
  if (ein.einsteigen && !G.kampf && !BR.an && autoNahe() && ["frei", "block"].includes(S.zustand) && !spielerNah()) { einsteigen(); return; }
  K.holCd = Math.max(0, (K.holCd || 0) - echt);
  if (ein.autoHolen && !BR.an) autoHolen();
  if (BR.an) { BR.t += echt; if (BR.pause > 0 && !G.kampf) { BR.pause -= echt; if (BR.pause <= 0) brRunde(BR.runde + 1); } }
  spielerUpdate(dt, ein);
  gegnerUpdate(dt); geworfeneObjekte(); geschosseUpdate(dt); effekteUpdate(dt, echt);
  // Charaktere nicht ineinander
  for (const e of G.liste) { if (!lebend(e) || e.zustand === "gegriffen" || e.zustand === "heat" || e.zustand === "fliegt") continue; const dx = e.x - S.x, dz = e.z - S.z, d = Math.hypot(dx, dz); if (d < .95 && d > .01) { const p = (.95 - d) / 2; bewegen(e, dx / d * p, dz / d * p, .35); bewegen(S, -dx / d * p, -dz / d * p); } }
  // Verkehr: wer auf der Fahrbahn steht, wird umgefahren
  const autoAbst = (n, x, z) => { if (n.px == null) return Math.hypot(n.x - x, n.z - z); const dx = n.x - n.px, dz = n.z - n.pz, L = dx * dx + dz * dz, t = L ? kl(((x - n.px) * dx + (z - n.pz) * dz) / L, 0, 1) : 0; return Math.hypot(n.px + dx * t - x, n.pz + dz * t - z); };
  for (const n of [...vr.verkehr, ...(window.ONLINE?.autos?.() || [])]) { if (autoAbst(n, S.x, S.z) < 1.9 && (n.vAkt || 0) > 3 && !["fliegt", "liegt", "ko", "heat"].includes(S.zustand) && !(S.unverw > 0)) { const fx = -Math.sin(n.th), fz = -Math.cos(n.th); trefferAufSpieler({x: n.x - fx, z: n.z - fz, kraft: 1}, {schaden: 12, stoss: 8, hoch: 4, nieder: true, schwer: true, unblockbar: true}); tonEffekt("hupe"); comicText("HUUUP!", n.x, bodenY(n.x, n.z) + 2, n.z, "gross"); n.knapp = 3; }
    for (const e of G.liste) if (lebend(e) && e.zustand !== "fliegt" && autoAbst(n, e.x, e.z) < 1.9 && (n.vAkt || 0) > 3) { const fx = -Math.sin(n.th), fz = -Math.cos(n.th); trefferAufGegner(e, {schaden: 25, stoss: 9, hoch: 5, nieder: true, schwer: true, text: "ÜBERFAHREN!"}, [fx, fz]); } }
  // Fokus für Passanten, Tauben, Karte
  vr.fluchtVon = G.kampf ? {x: S.x, z: S.z} : null; if (G.kampf) { G.zx ??= S.x; G.zz ??= S.z; } else { G.zx = G.zz = null; }
  // Heilung und Heat außerhalb von Kämpfen
  if (!G.kampf && S.zustand !== "ko") { S.hp = Math.min(S.hpMax, S.hp + (hat("k_schnurr") ? 9 : 3) * dt); S.heat = Math.max(0, S.heat - 6 * dt); }
  if (!G.kampf) for (const e of [...G.liste]) if (Math.hypot(e.x - S.x, e.z - S.z) > 75) gegnerWeg(e);
  // Begegnungen
  if (!G.kampf && !G.liste.length && S.zustand === "frei" && !BR.an) {
    G.begegnungT -= dt;
    for (const b of K.bossOrte()) { if (G.liste.length) break; const neu = !daten.bosse[b.id] || Date.now() - daten.bosse[b.id] > 10 * 60000; if (neu && Math.hypot(b.p[0] - S.x, b.p[1] - S.z) < 45) bossWecken(b); }
    if (!G.liste.length && G.begegnungT <= 0) { G.begegnungT = 35 + Math.random() * 40; const typ = wahl(FEINDLICH); gruppeSpawnen(typ, 3 + Math.floor(Math.random() * 3), Math.random() < .45); }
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

// ---------- Bossrush: alle Bosse nacheinander, zum Schluss alle vier zusammen ----------
const BR = K.br = {an: false, runde: 0, t: 0, pause: 0, fertig: false};
const BR_RUNDEN = BOSSE.length + 1;
const brZeit = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
function brPunkt(r, w) {   // freier Platz im Kreis um die Katze
  for (let v = 0; v < 30; v++) { const ww = w + v * .63, rr = r + (v % 3) * 2, x = S.x + Math.sin(ww) * rr, z = S.z + Math.cos(ww) * rr;
    if (imFeld(x, z, 10) && !nass(x, z) && !hindernisBei(x, z, bodenY(x, z), .6) && Math.abs(bodenY(x, z) - S.y) < 2) return [x, z]; }
  return [S.x + 2, S.z + 2];
}
function brRunde(n) {
  BR.runde = n; const finale = n > BOSSE.length, liste = finale ? BOSSE : [BOSSE[n - 1]];
  liste.forEach((b, i) => {
    const [x, z] = brPunkt(10, S.th + Math.PI + i * 1.6), e = gegnerNeu(b.typ, x, z, {boss: b, th: Math.atan2(-(S.x - x), -(S.z - z))});
    if (finale) { e.hp = e.hpMax = Math.round(e.hpMax * .45); e.geld = 0; } e.zustand = "kreisen"; e.zt = 0;
    if (i === 0) { G.boss = b; G.bossE = e; }
  });
  if (!finale) for (let i = 0; i < (n >= 3 ? 2 : 1); i++) { const [x, z] = brPunkt(8, S.th + 2 + i * 2), e = gegnerNeu(liste[0].typ, x, z, {}); e.zustand = "kreisen"; }
  kampfBeginnen("boss", finale ? "FINALE · Alle Bosse auf einmal!" : `Runde ${n}/${BR_RUNDEN} · ${liste[0].name}`);
}
function brGeschafft() {
  if (BR.runde >= BR_RUNDEN) { brEnde(true); return; }
  S.hp = Math.min(S.hpMax, S.hp + S.hpMax * .35); S.heat = Math.min(maxHeat(), S.heat + 50);
  banner(`RUNDE ${BR.runde} GESCHAFFT`, `${brZeit(BR.t)} · +35 % Leben · ${BR.runde + 1 === BR_RUNDEN ? "Jetzt kommen ALLE Bosse …" : "Nächster Boss in 4 Sekunden …"}`, "boss");
  tonEffekt("kasse"); BR.pause = 4;
}
function brEnde(sieg) {
  if (!BR.an) return;
  BR.an = false; BR.fertig = true; const zeit = BR.t, runden = sieg ? BR_RUNDEN : BR.runde - 1;
  for (const e of [...G.liste]) gegnerWeg(e); G.kampf = false; G.boss = null; G.bossE = null; vr.fluchtVon = null;
  const lohn = Math.max(0, runden) * 1500 + (sieg ? 5000 : 0); daten.geld += lohn;
  const alt = daten.bossrushBest || 0, neu = sieg && (!alt || zeit < alt); if (neu) daten.bossrushBest = Math.round(zeit * 100) / 100;
  daten.bossrushRunden = Math.max(daten.bossrushRunden || 0, runden); speichern();
  if (sieg) { banner("BOSSRUSH GESCHAFFT!", `${brZeit(zeit)}${neu ? " · NEUER REKORD!" : ""}`, "sieg"); tonEffekt("kasse"); setTimeout(() => tonEffekt("kasse"), 200); }
  setTimeout(() => window.bossrushErgebnis?.({sieg, zeit, runden, gesamt: BR_RUNDEN, lohn, rekord: neu, best: daten.bossrushBest || 0}), sieg ? 2200 : 400);
}
// ---------- Schnittstelle für andere Spieler (taxi/online.js) ----------
K.online = {
  figurBauen: skin => katzeKaempferBauen(skin === "volvo" ? "standard" : skin || "standard"),
  gegriffen(id, an, von) {   // ein anderer Spieler packt mich (oder lässt los)
    if (!an) { if (S.griffO?.id === id) { S.griffO = null; if (S.zustand === "gegriffenO") { S.zustand = "frei"; S.zt = 0; } } return; }
    if (!K.aktiv || !K.zuFuss || BR.an || !lsGet("vrPvp", true) || S.unverw > 0 || K.heat || !["frei", "angriff", "block", "getroffen", "greifen"].includes(S.zustand)) { window.ONLINE?.griffLos(id); return; }
    if (S.griff) griffLoesen(); if (S.objekt) objektFallen();
    S.zug = null; S.komboN = 0; S.salto = 0; S.rolle = 0; S.luft = false; S.ky = 0;
    S.zustand = "gegriffenO"; S.zt = 0; S.griffO = {id, t: 0, mash: 0}; tonEffekt("klong"); comicText("GEPACKT! Tasten hämmern!", S.x, S.y + 2.4, S.z, "gefahr");
  },
  zustand() {   // was die anderen von mir sehen
    if (!K.aktiv || !K.zuFuss || !K.figur) return null;
    const r = v => Math.round(v * 100) / 100, p = S.pose;
    return {x: r(S.x), y: r(S.y), z: r(S.z), th: r(S.th), q: [...p.r, ...p.al, ...p.ar, ...p.bl, ...p.br].map(r), k: r(S.kipp || 0), ky: r((S.ky || 0) + (S.bob || 0) - (S.duck || 0)), d: r(S.drehOff || 0),
      sa: r((S.salto || 0) + (S.luft ? -(S.sprungSalto || 0) : 0)), ro: r(S.rolle || 0), hp: r(S.hp / S.hpMax), st: S.zustand};
  },
  zeichnen(g, o) {   // fremde Katze mit den empfangenen Werten zeichnen
    const q = o.q || [], p = o.pose ??= poseKopie(P_STAND); if (q.length === 15) TEILE.forEach((t, i) => { p[t][0] = q[i * 3]; p[t][1] = q[i * 3 + 1]; p[t][2] = q[i * 3 + 2]; });
    figurZeichnen(g, o, p, o.k || 0, o.ky || 0, o.d || 0, false, o.sa || 0, o.ro || 0);
  },
  treffer(q, h, von) {   // ein anderer Spieler hat mich getroffen
    if (!K.aktiv || !K.zuFuss || BR.an || !lsGet("vrPvp", true) || S.zustand === "ko") return false;
    if (h.imGriff) {   // Knie im Griff: nur Schaden, man bleibt gepackt
      if (S.zustand !== "gegriffenO") return false;
      S.hp -= h.schaden * (hat("k_fell") ? .85 : 1); tonEffekt("hart"); vr.wackeln = Math.max(vr.wackeln || 0, .3); padRumpeln(.5, .5, 100); comicText("UFF!", S.x, S.y + 2.2, S.z);
      if (S.hp > 0) return true;
      S.hp = .01; h = {schaden: 1, stoss: 4, hoch: 4, nieder: true, schwer: true, unblockbar: true};
    }
    if (h.wurf && S.zustand === "gegriffenO") { S.griffO = null; S.zustand = "frei"; }
    if (!["fliegt", "liegt"].includes(S.zustand)) S.pvpLuft = 0;
    if (S.zustand === "fliegt" && ++S.pvpLuft > 4) return false;   // in der Luft nicht endlos jonglierbar
    if (S.zustand === "liegt" || S.zustand === "aufstehen") h = {...h, hoch: 0};
    if (!h.schwer && !h.hoch && !h.nieder) h = {...h, stoss: (h.stoss || 1) * .45};   // leichte Schläge schieben kaum weg, damit Kombos sitzen
    const ok = trefferAufSpieler({x: q.x, z: q.z, kraft: 1}, h);
    if (ok && S.zustand === "ko") { S.pvpKo = true; S.pvpVon = von; }
    if (ok) comicText(h.schwer ? "AUA!" : "AU!", S.x, S.y + 2.2, S.z);
    return ok;
  }
};

// ---------- Ein- und Aussteigen, Start, Ende ----------
function figurAnlegen() {
  if (K.figur) entsorgen(K.figur);
  K.figur = katzeKaempferBauen(vr.fahrerSkin || "standard"); vr.szene.add(K.figur); effekteBauen();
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
  for (const sd of [-1, 1]) { const x = a.x + rx * sd * 2, z = a.z + rz * sd * 2; if (!hindernisBei(x, z, bodenY(x, z), .4) && !nass(x, z)) { a.vx = a.vz = 0; zuFussSetzen(x, z, a.th); staubPuff(x, bodenY(x, z) + .3, z, 5, "#e9e1d2", .5, 2); tonEffekt("klong"); return; } }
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
K.starten = (opt = {}) => {
  hudBauen(); figurAnlegen(); K.aktiv = true; Object.assign(daten, lsGet(SPEICHER, {}));
  Object.assign(BR, {an: !!opt.bossrush, runde: 0, t: 0, pause: 4.5, fertig: false});
  if (BR.an) { const [mx, mz] = W.orte["Marktplatz"], p = strassenPunkt(mx, mz, true); if (p) { Object.assign(vr.auto, autoNeu(p.x, p.z, p.th)); vr.kamPos = null; vr.kamTh = null; } }
  S.hpMax = maxLeben(); S.hp = S.hpMax; S.heat = 0; S.stil = "kater"; S.objekt = null; S.griff = null;
  for (const e of [...G.liste]) gegnerWeg(e); G.kampf = false; G.boss = null; G.begegnungT = 25;
  const a = vr.auto, rx = Math.cos(a.th), rz = -Math.sin(a.th); zuFussSetzen(a.x - rx * 2.2, a.z - rz * 2.2, a.th);
  document.body.classList.add("kampf-modus");
  if (BR.an) setTimeout(() => { if (K.aktiv) banner("BOSSRUSH", `Alle ${BOSSE.length} Bosse nacheinander, dann alle zusammen · Zeit läuft!`, "boss"); }, vr.intro ? 1500 : 100);
  else setTimeout(() => { if (K.aktiv) banner("STRASSENKAMPF", "Tübingen · " + (PAD.aktiv ? "Controller bereit" : "Mit Controller am besten – oder Tastatur") + ` · ${taste("BACK")} Skilltree`, "start"); }, vr.intro ? 1500 : 100);
  if (document.body.classList.contains("touch") && !PAD.gp) setTimeout(() => meldungZeigen("Für den Straßenkampf brauchst du einen Controller (per Bluetooth verbinden) oder eine Tastatur.", "gelb"), 2000);
  if (!lsGet("kampfHilfeGesehen", false)) { lsSet("kampfHilfeGesehen", true); setTimeout(() => { if (K.aktiv && vr.zustand === "spiel") K.menue("hilfe"); }, 3200); }
};
K.beenden = () => {
  if (!K.aktiv && !K.figur) return;
  geschosseWeg(); effekteWeg();
  for (const e of [...G.liste]) gegnerWeg(e); G.kampf = false; G.boss = null; vr.fluchtVon = null;
  if (S.objekt) { S.objekt.getragen = false; S.objekt = null; }
  if (K.figur) { entsorgen(K.figur); K.figur = null; }
  BR.an = false; BR.fertig = false;
  K.aktiv = false; K.zuFuss = false; vr.fokus = null; K.heat = null; if (vr.auto3d?.katze) vr.auto3d.katze.visible = true;
  document.body.classList.remove("kampf-fuss", "kampf-modus", "kampf-heat-aktion"); if (hud) hud.classList.remove("an"); if (menueEl) menueEl.hidden = true;
};
// für Tests
K._intern = {BR, brRunde, brEnde, trefferAufSpieler, PUFFER, S, G, daten, PL, GA, SKILLS, BOSSE, gegnerNeu, kampfBeginnen, heatMoeglich, trefferAufGegner, speichern, hat, FX, GESCHOSSE, verlaengerung, angriffStarten, weichen, TYPEN, menueZeigenK};
})();
