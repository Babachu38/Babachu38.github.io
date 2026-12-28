// ===== Tabs oben: Gacha | Konsole =====
// Die Konsole (konsole.html als Vorlage, konsole/*.js, konsole/*.css) wird erst beim ersten Öffnen geladen.
(() => {
"use strict";
const V = (document.currentScript?.src.match(/\?v=[^&]+/) || [""])[0], $ = s => document.querySelector(s), vor = $(".kopf-reihe"); if (!vor) return;
const GACHA = [".kopf-reihe", ".haupt-gacha", ".spiele-reihe", ".aufgaben-box", ".haupt-zeile", ".feeds-klapp"], ruhig = matchMedia("(prefers-reduced-motion:reduce)");
const tabs = document.createElement("nav"), seite = document.createElement("section"); let offen = false, ladung = null;
tabs.className = "haupt-tabs"; tabs.setAttribute("aria-label", "Bereiche");
tabs.innerHTML = `<i class="haupt-schieber" aria-hidden="true"></i><button type="button" data-haupt-tab="gacha" aria-pressed="true">🃏 Gacha</button><button type="button" data-haupt-tab="konsole" aria-pressed="false">🕹️ Konsole</button>`;
seite.className = "konsole konsole-tab"; seite.id = "konsoleTab"; seite.hidden = true; seite.setAttribute("aria-label", "Retro-Konsole"); vor.before(tabs, seite);

const css = url => new Promise((ok, nein) => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = url; l.onload = ok; l.onerror = () => { l.remove(); nein(Error(url)); }; document.head.append(l); });
const skript = url => new Promise((ok, nein) => { const s = document.createElement("script"); s.src = url; s.onload = ok; s.onerror = () => { s.remove(); nein(Error(url)); }; document.head.append(s); });
function laden() {
  return ladung ??= (async () => {
    seite.innerHTML = `<p class="konsole-laedt" role="status">Konsole wird geladen …</p>`;
    const [html] = await Promise.all([fetch("konsole.html" + V).then(r => { if (!r.ok) throw Error("konsole.html"); return r.text(); }), css("konsole/konsole.css" + V)]);
    seite.replaceChildren(...new DOMParser().parseFromString(html, "text/html").body.children);
    if (!window.Kern) await skript("konsole/kern.js" + V); await skript("konsole/konsole.js" + V);
  })().catch(e => {
    console.error(e); ladung = null; seite.innerHTML = `<p class="konsole-laedt" role="alert">Die Konsole konnte nicht geladen werden. Prüf deine Internetverbindung. <button type="button">Noch einmal</button></p>`; seite.querySelector("button").onclick = laden;
  });
}
function schieber() { const b = tabs.querySelector('[aria-pressed="true"]'), i = $(".haupt-schieber"); i.style.width = b.offsetWidth + "px"; i.style.transform = `translateX(${b.offsetLeft}px)`; }
function gleiten(liste, von) { if (!ruhig.matches) liste.forEach((x, i) => x?.animate?.({opacity: [0, 1], translate: [`${von}px 0`, "0 0"]}, {duration: 340, delay: i * 25, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards"})); }
async function setzen(tab, still) {
  const an = tab === "konsole"; if (an === offen) return; offen = an;
  document.body.classList.toggle("tab-konsole", an); seite.hidden = !an; for (const b of tabs.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.hauptTab === tab)); schieber(); scrollTo({top: 0, behavior: "auto"});
  if (!still) history.replaceState(null, "", location.pathname + location.search + (an ? "#konsole" : ""));
  if (!an) { gleiten(GACHA.map($), -70); return; }
  const erst = !ladung; if (erst) await laden(); if (offen) gleiten([...($("#regalSeite")?.children || seite.children)], 70);
}
tabs.addEventListener("click", ev => { const b = ev.target.closest("[data-haupt-tab]"); if (b) setzen(b.dataset.hauptTab); });
addEventListener("hashchange", () => { if (/^#konsole/.test(location.hash)) setzen("konsole", true); else if (offen && !location.hash) setzen("gacha", true); });
new ResizeObserver(schieber).observe(tabs); schieber();
if (/^#konsole/.test(location.hash)) setzen("konsole", true);
})();
