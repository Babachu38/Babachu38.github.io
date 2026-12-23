// Menü + Higher or Lower
// ===== Menü + Higher or Lower =====
const burger = document.getElementById("burger"), menu = document.getElementById("menu");
const menuZu = () => { menu.classList.remove("offen"); burger.setAttribute("aria-expanded", "false"); burger.setAttribute("aria-label", "Menü öffnen"); };
burger.addEventListener("click", () => {
  const auf = !menu.classList.contains("offen");
  menu.classList.toggle("offen", auf);
  burger.setAttribute("aria-expanded", String(auf));
  burger.setAttribute("aria-label", auf ? "Menü schließen" : "Menü öffnen");
});
document.addEventListener("click", e => { if (menu.classList.contains("offen") && !menu.contains(e.target) && !burger.contains(e.target)) menuZu(); });

const MODI = {mal: "MyAnimeList", ggapp: "ggapp"};
const spiel = document.getElementById("spiel"), paarEl = document.getElementById("paar");
const serieEl = document.getElementById("serie"), rekordEl = document.getElementById("rekord");
const ergebnisEl = document.getElementById("ergebnis"), weiterBtn = document.getElementById("weiter");
const daten = {};
let modus = null, paar = [], serie = 0, beantwortet = false, zuletzt = [];
const rekordLesen = m => { try { return +localStorage.getItem("hl-rekord-" + m) || 0; } catch { return 0; } };
const rekordSchreiben = (m, n) => { try { localStorage.setItem("hl-rekord-" + m, n); } catch {} };

async function spielStarten(m) {
  menuZu();
  modus = m; serie = 0; zuletzt = []; links = null;
  document.getElementById("spielTitel").textContent = "Higher or Lower · " + MODI[m];
  serieEl.textContent = 0; rekordEl.textContent = rekordLesen(m);
  spiel.classList.add("offen");
  document.body.style.overflow = "hidden";
  if (!daten[m]) {
    paarEl.innerHTML = '<p class="info" style="grid-column:1/-1;text-align:center">Lädt …</p>';
    try {
      const r = await fetch(`data/hl-${m}.json?t=${Date.now()}`);
      if (!r.ok) throw 0;
      // Specials und DLCs weglassen: die Markierung steht in den Babachudle-Daten (gleiche Links)
      const raus = await fetch(`data/dle-${m === "mal" ? "mal" : "gg"}.json?t=${Date.now()}`).then(r => r.ok ? r.json() : []).catch(() => [])
        .then(l => new Set(l.filter(a => ["Special", "TV Special", "CM", "Music"].includes(a.typ) || a.dlc).map(a => a.url)));
      daten[m] = (await r.json()).filter(x => x.titel && x.wert && !raus.has(x.url));
    } catch { daten[m] = []; }
  }
  if (new Set(daten[m].map(x => x.wert)).size < 2) {
    paarEl.innerHTML = '<p class="info" style="grid-column:1/-1;text-align:center">Noch keine Bewertungen geladen – die GitHub Action muss erst einmal laufen.</p>';
    weiterBtn.classList.remove("da"); ergebnisEl.textContent = "";
    return;
  }
  neueRunde();
  spielZuBtn.focus();
}

// links = übernommener Titel (nach richtiger Antwort wandert der rechte nach links)
let links = null;
function neueRunde() {
  const liste = daten[modus];
  const zufall = () => liste[Math.floor(Math.random() * liste.length)];
  let a = links, b, versuche = 0;
  if (!a) { a = zufall(); }
  do { b = zufall(); versuche++; }
  while ((b === a || b.wert === a.wert || (versuche < 80 && zuletzt.includes(b.url))) && versuche < 800);
  if (b === a || b.wert === a.wert) { links = null; return neueRunde(); }   // kein passender Gegner -> neu mischen
  zuletzt = [...zuletzt, a.url, b.url].slice(-30);
  paar = [a, b]; beantwortet = false;
  ergebnisEl.textContent = ""; weiterBtn.classList.remove("da");
  paarEl.innerHTML = paar.map((x, i) => `${i ? '<div class="vs">VS</div>' : ""}
    <button class="karte${i === 0 && links ? " zeigen" : ""}" data-i="${i}" aria-label="${esc(x.titel)}">
      ${x.bild ? `<img src="${esc(x.bild)}" alt="" referrerpolicy="no-referrer">` : `<div class="ohne"><span>${esc(x.titel)}</span></div>`}
      <span class="t">${esc(x.titel)}</span><span class="w">${esc(x.anzeige)}</span>
    </button>`).join("");
}

function waehlen(i) {
  if (beantwortet || paar.length < 2) return;
  beantwortet = true;
  const besser = paar[0].wert > paar[1].wert ? 0 : 1;
  const karten = paarEl.querySelectorAll(".karte");
  karten.forEach((k, j) => { k.classList.add("zeigen"); k.disabled = true; if (j === besser) k.classList.add("richtig"); });
  if (i === besser) {
    serie++;
    links = paar[1];
    ergebnisEl.textContent = "Richtig! 🎉";
    weiterBtn.textContent = "Weiter";
    if (serie > rekordLesen(modus)) rekordSchreiben(modus, serie);
    if (typeof aufgabeMelden === "function") aufgabeMelden("hol", serie);
  } else {
    karten[i].classList.add("falsch");
    ergebnisEl.textContent = `Falsch – Serie vorbei bei ${serie}.`;
    serie = 0;
    links = null;
    weiterBtn.textContent = "Nochmal";
  }
  serieEl.textContent = serie; rekordEl.textContent = rekordLesen(modus);
  weiterBtn.classList.add("da"); weiterBtn.focus();
}

function spielSchliessen() { spiel.classList.remove("offen"); document.body.style.overflow = ""; burger.focus(); }
const spielZuBtn = document.getElementById("spielZu");
menu.addEventListener("click", e => { const b = e.target.closest("button[data-modus]"); if (b) spielStarten(b.dataset.modus); });
paarEl.addEventListener("click", e => { const k = e.target.closest(".karte"); if (k) waehlen(+k.dataset.i); });
weiterBtn.addEventListener("click", neueRunde);
spielZuBtn.addEventListener("click", spielSchliessen);
document.addEventListener("keydown", e => {
  if (e.key === "Escape") { if (spiel.classList.contains("offen")) spielSchliessen(); else menuZu(); return; }
  if (!spiel.classList.contains("offen")) return;
  if (e.key === "ArrowLeft") waehlen(0);
  else if (e.key === "ArrowRight") waehlen(1);
  else if (e.key === "Enter" && beantwortet && document.activeElement !== weiterBtn) neueRunde();
});
