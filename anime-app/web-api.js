"use strict";
/*
 * web-api.js  —  Web-Demo-Backend für ani-cli-gui
 * ------------------------------------------------
 * Die Oberfläche (app.js) spricht normalerweise mit einem Python-Programm
 * über "window.pywebview.api". Im Browser gibt es dieses Python nicht.
 * Diese Datei stellt dasselbe "api"-Objekt nach, aber komplett in JavaScript.
 *
 * Was echt funktioniert:  Ranglisten, Suche, Cover/Beschreibungen (AniList),
 *                         Episodennamen und -bilder (ani.zip).
 * Was nur getan wird als ob: Abspielen und Herunterladen – ein Browser darf
 *                         kein ani-cli ausführen und keine Videos von der
 *                         Streaming-Seite laden. Das ist für eine Demo ok.
 *
 * app.js bleibt dadurch UNVERÄNDERT – nur das Backend wird ausgetauscht.
 */

// ---- kleine Helfer -------------------------------------------------------

// Eine Anfrage an die AniList-GraphQL-Schnittstelle (erlaubt Browser-Zugriff).
async function gql(query, variables) {
  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`AniList antwortete ${res.status}`);
  const json = await res.json();
  if (json.errors) throw new Error(json.errors[0]?.message || "AniList-Fehler");
  return json.data;
}

const titleOf = (m) => m.title.english || m.title.romaji || "Unbenannt";
// Ein Eintrag so, wie die Oberfläche ihn erwartet: anilist-/mal-Id + Titel.
const toItem = (m) => ({ anilist: m.id, mal: m.idMal || 0, title: titleOf(m) });

// localStorage als Ersatz für die Dateien, die das Python-Backend anlegt.
const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* voll/privat: egal */ }
  },
};

// ---- Zustand der Demo (Jobs = das, was unten in der Leiste erscheint) -----

let nextId = 1;
let jobList = [];                 // öffentlich sichtbare Jobs
const jobInner = new Map();       // interner Zustand je Job (Episodenliste usw.)

const removeJob = (id) => { jobList = jobList.filter((j) => j.id !== id); jobInner.delete(id); };

// Merkt sich das zuletzt gesehene Episode-Ergebnis als "Continue watching".
function remember_watch(show, episode) {
  if (!show.anilist) return;
  let hist = store.get("web-history", []);
  hist = hist.filter((h) => h.anilist !== show.anilist);
  hist.unshift({ episode: String(episode), anilist: show.anilist, title: show.name });
  store.set("web-history", hist.slice(0, 60));
}

// Tut so, als lade eine Datei herunter: zählt den Prozentwert hoch.
function fake_download(job) {
  let pct = 0;
  const timer = setInterval(() => {
    if (!jobList.includes(job)) return clearInterval(timer);
    pct = Math.min(100, pct + 7 + Math.random() * 11);
    if (pct >= 100) {
      clearInterval(timer);
      job.text = "Gespeichert (Web-Demo – es wurde keine echte Datei geladen)";
      job.state = "done";
    } else {
      job.text = `${pct.toFixed(0)}%`;
    }
  }, 350);
}

// ---- Das nachgebaute api-Objekt -----------------------------------------

const api = {
  // -- Browsen --

  // Rangliste. offset = wie viele Einträge schon gezeigt werden (Seitennummer).
  async chart(name, offset) {
    const perPage = 30;
    const page = Math.floor(Number(offset) / perPage) + 1;
    const filter = name === "airing" ? "status: RELEASING," : "";
    const data = await gql(
      `query($page:Int,$perPage:Int){
        Page(page:$page, perPage:$perPage){
          media(type:ANIME, ${filter} sort:POPULARITY_DESC, isAdult:false){
            id idMal title{english romaji}
          }
        }
      }`,
      { page, perPage }
    );
    const rows = data.Page.media.map(toItem);
    if (!rows.length && !Number(offset)) throw new Error("AniList sendete keine Rangliste");
    return rows;
  },

  // Suche nach Titel.
  async search(query) {
    const data = await gql(
      `query($q:String){
        Page(perPage:30){
          media(type:ANIME, search:$q, sort:SEARCH_MATCH, isAdult:false){
            id idMal title{english romaji}
          }
        }
      }`,
      { q: query }
    );
    const rows = data.Page.media.map(toItem);
    if (!rows.length) throw new Error("No results");
    return rows;
  },

  // "Continue watching" aus dem Browser-Speicher.
  async history() {
    return store.get("web-history", []);
  },

  // Episoden eines Shows. Echtes ani-cli fragt die Streaming-Seite; hier
  // nehmen wir die Episodenzahl von AniList und bauen die Liste 1..N selbst.
  async show(titles, anilist, mal) {
    let id = Number(anilist) || 0;
    // Keine Id bekannt? Dann über den ersten Titel eine suchen.
    if (!id) {
      const first = (titles || []).find(Boolean) || "";
      const data = await gql(
        `query($q:String){Page(perPage:1){media(type:ANIME, search:$q, isAdult:false){id idMal episodes nextAiringEpisode{episode} title{english romaji}}}}`,
        { q: first }
      );
      const m = data.Page.media[0];
      if (!m) throw new Error("ani-cli's source does not have this show");
      return this._fromMedia(m, first);
    }
    const data = await gql(
      `query($id:Int){Media(id:$id, type:ANIME){id idMal episodes nextAiringEpisode{episode} title{english romaji}}}`,
      { id }
    );
    return this._fromMedia(data.Media, (titles || []).find(Boolean) || titleOf(data.Media));
  },

  _fromMedia(m, query) {
    // Episodenzahl: fertige Shows haben "episodes"; laufende "nextAiringEpisode".
    const count = m.episodes || (m.nextAiringEpisode ? m.nextAiringEpisode.episode - 1 : 0) || 12;
    const episodes = Array.from({ length: count }, (_, i) => String(i + 1));
    return {
      query,
      index: 1,
      name: titleOf(m),
      line: "",
      episodes,
      anilist: m.id,       // Zusatzfelder für die Demo (schaden der Oberfläche nicht)
      mal: m.idMal || 0,
    };
  },

  // -- Zwischenspeicher (im Browser statt in Dateien) --
  async cached(name) { return store.get("web-cache-" + name, null); },
  async remember(name, data) { store.set("web-cache-" + name, data); },

  // -- Abspielen & Herunterladen (nur simuliert) --

  async play(show, first, last, download) {
    const id = nextId++;
    if (download) {
      const about = first === last ? `Episode ${last}` : `Episodes ${first}–${last}`;
      const job = { id, kind: "download", title: show.name, about, text: "0%", menu: [], state: "busy" };
      jobList.push(job);
      remember_watch(show, last);
      fake_download(job);
      return;
    }
    // Wie im echten Programm: ein laufendes Abspielen wird zuerst gestoppt.
    for (const j of jobList.filter((j) => j.kind === "play")) removeJob(j.id);
    const job = { id, kind: "play", title: show.name, about: `Episode ${first}`, text: "Startet…", menu: [], state: "busy" };
    jobList.push(job);
    jobInner.set(id, { eps: show.episodes || [], ep: String(first), show });
    remember_watch(show, first);
    // Kurz "lädt", dann so tun, als liefe das Video (mit Menü wie im echten mpv/Soia).
    setTimeout(() => {
      const j = jobList.find((x) => x.id === id);
      if (!j) return;
      j.text = "Läuft in Soia (Web-Demo – es wird kein echtes Video abgespielt)";
      j.state = "menu";
      j.menu = ["previous", "replay", "next"];
    }, 900);
  },

  async jobs() {
    // Nur die öffentlichen Felder zurückgeben, so wie es das Python-Backend tut.
    return jobList.map((j) => ({ id: j.id, kind: j.kind, title: j.title, about: j.about, text: j.text, menu: j.menu, state: j.state }));
  },

  async reply(jobId, choice) {
    const j = jobList.find((x) => x.id === jobId);
    const d = jobInner.get(jobId);
    if (!j || !d) return;
    const i = d.eps.indexOf(d.ep);
    if (choice === "next") d.ep = d.eps[Math.min(i + 1, d.eps.length - 1)] || d.ep;
    else if (choice === "previous") d.ep = d.eps[Math.max(i - 1, 0)] || d.ep;
    // "replay" lässt die Episode gleich.
    j.about = `Episode ${d.ep}`;
    j.text = "Läuft in Soia (Web-Demo – es wird kein echtes Video abgespielt)";
    j.state = "menu";
    j.menu = ["previous", "replay", "next"];
    remember_watch(d.show, d.ep);
  },

  async stop(jobId) { removeJob(jobId); },

  // -- Einstellungen (im Browser gespeichert) --

  async settings() {
    const defaults = { quality: "best", dub: false, player: "soia-mpv", folder: "~/Downloads (Web-Demo)" };
    return { ...defaults, ...store.get("web-settings", {}) };
  },
  async save(changes) {
    const next = { ...(await this.settings()), ...changes };
    store.set("web-settings", next);
    return next;
  },
  async pick_folder() {
    const folder = window.prompt("Download-Ordner (nur Demo):", (await this.settings()).folder);
    return folder ? this.save({ folder }) : this.settings();
  },

  // -- Werkzeuge & Updates (im Browser nicht nötig: alles "vorhanden") --

  async tools() {
    return {
      version: "3.1 (Web-Demo)",
      players: [
        { id: "soia-mpv", name: "Soia", found: true },
        { id: "mpv", name: "mpv", found: false },
        { id: "vlc", name: "VLC", found: false },
      ],
      git: true,
      soia: true,
      updatable: false,
      player: "Soia",
    };
  },

  async get_soia() {
    const id = nextId++;
    const job = { id, kind: "soia", title: "Soia", about: "", text: "Soia ist in der Web-Demo schon da", menu: [], state: "done" };
    jobList.push(job);
  },
  async update() {
    const id = nextId++;
    const job = { id, kind: "update", title: "Video-Suche", about: "", text: "In der Web-Demo nicht nötig", menu: [], state: "done" };
    jobList.push(job);
  },
  async check_update() { /* in der Demo gibt es keine Updates */ },
  async install_update() { /* nichts zu tun */ },
};

// ---- Echtes Backend (optional) ------------------------------------------
// Laeuft web/server.py, dann kommen Rangliste, Suche, Episodenliste, Verlauf
// und Einstellungen aus deiner echten Python-Pipeline statt aus AniList.
// Das Abspielen bleibt in beiden Faellen simuliert (siehe server.py).

function callBackend(name, args) {
  return fetch("/api/" + name, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(args),
  }).then(async (res) => {
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.error) throw new Error(json.error || `HTTP ${res.status}`);
    return json.result;
  });
}

// Erbt alles von "api" (Abspielen, Jobs, Ordnerwahl ...) und ersetzt nur die
// Browsing-Methoden durch Aufrufe an den lokalen Server.
const netApi = Object.assign(Object.create(api), {
  chart:    (name, offset) => callBackend("chart", [name, offset]),
  search:   (query) => callBackend("search", [query]),
  show:     (titles, anilist, mal) => callBackend("show", [titles, anilist, mal]),
  history:  () => callBackend("history", []),
  cached:   (name) => callBackend("cached", [name]),
  remember: (name, data) => callBackend("remember", [name, data]),
  settings: () => callBackend("settings", []),
  save:     (changes) => callBackend("save", [changes]),
  tools:    () => callBackend("tools", []),
});

async function backendAvailable() {
  try {
    const res = await fetch("/api/ping", { method: "POST", body: "[]" });
    return res.ok;
  } catch {
    return false; // z. B. direkt per Datei geoeffnet, ohne Server
  }
}

// Die Oberflaeche erwartet window.pywebview.api und ein "pywebviewready"-Signal.
// Wir entscheiden zuerst, welches Backend wir nehmen, und melden dann fertig.
(async () => {
  const useBackend = await backendAvailable();
  window.pywebview = { api: useBackend ? netApi : api };
  console.log(useBackend
    ? "ani-cli Web: echtes Backend (lokaler Server)"
    : "ani-cli Web: simuliertes Backend (AniList direkt im Browser)");
  window.dispatchEvent(new Event("pywebviewready"));
})();
