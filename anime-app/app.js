"use strict";

const $ = (selector) => document.querySelector(selector);
const main = $("#main");
let api;
let view = 0; // goes up with every page change, so late answers for an old page are dropped
let current = () => open_("popular");
let back = current;
const meta = new Map(); // AniList details by "a<AniList id>" and "m<MAL id>"
const charts = {};
const titles = { popular: "Popular on MyAnimeList", airing: "Airing now" };

// Text from the web only ever becomes text nodes and attributes here, never HTML.
function h(tag, props, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (value === true) node.setAttribute(key, "");
    else if (value !== false && value != null) node.setAttribute(key, value);
  }
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}

function icon(path) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const shape = document.createElementNS(svg.namespaceURI, "path");
  shape.setAttribute("d", path);
  svg.append(shape);
  return svg;
}
const PLAY = "M7 4.500v15l12-7.500Z";
const SAVE = "M12 4v11m-5-4.500 5 5 5-5M5 20h14";

const picture = (url, sizes) => url && /^https:\/\//.test(url) &&
  h("img", { src: url, ...sizes, alt: "", loading: "lazy", decoding: "async", draggable: "false", onerror: (e) => e.target.remove() });
// The big version only for sharp screens; it is four times the download.
const cover = (m) => m && picture(m.coverImage.large, { srcset: `${m.coverImage.large} 1x, ${m.coverImage.extraLarge} 2x` });
const background = (url) => (url && /^https:\/\/[^"\\]+$/.test(url) ? `background-image:url("${url}")` : null);
const plain = (text) => new DOMParser().parseFromString(text || "", "text/html").body.textContent.replace(/\n{2,}/g, "\n").trim();
const note = (title, text, button) => h("div", { class: "note" }, h("strong", {}, title), text, button);
const loading = (text) => h("div", { class: "note", role: "status" }, h("div", { class: "spinner" }), text);
const message = (error) => String(error.message || error);

const DAY = 864e5;
const NODE = "id idMal type format status episodes title{english romaji} startDate{year month day}";
const FIELDS = `${NODE} coverImage{large extraLarge} bannerImage description format seasonYear averageScore`;

async function anilist(query, variables) {
  const answer = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  if (!answer.ok) throw new Error(`AniList answered ${answer.status}`);
  return (await answer.json()).data.Page.media;
}

function learn(m) {
  meta.set("a" + m.id, m);
  if (m.idMal) meta.set("m" + m.idMal, m);
}

async function details(items) {
  const wanted = items.filter((i) => !find(i));
  const batches = [];
  for (const [key, arg, tag] of [["anilist", "id_in", "a"], ["mal", "idMal_in", "m"]]) {
    const ids = wanted.filter((i) => i[key] && (tag === "a" || !i.anilist)).map((i) => i[key]);
    for (let n = 0; n < ids.length; n += 50) {
      batches.push(anilist(`query($ids:[Int]){Page(perPage:50){media(${arg}:$ids,type:ANIME){${FIELDS}}}}`, { ids: ids.slice(n, n + 50) }));
    }
  }
  if (!batches.length) return;
  const time = Date.now();
  for (const batch of await Promise.all(batches)) for (const m of batch) learn({ ...m, time });
  const newest = [...new Set(meta.values())].sort((a, b) => b.time - a.time).slice(0, 400);
  api.remember("details", newest);
}
const find = (item) => meta.get("a" + item.anilist) || meta.get("m" + item.mal);
const nameOf = (item) => find(item)?.title.english || find(item)?.title.romaji || item.title;

// Covers are decoration: without AniList the lists still work.
const tryDetails = (items) => details(items).catch((e) => console.warn("No covers:", e));

function page(name, again) {
  view++;
  current = again;
  for (const button of document.querySelectorAll("nav button")) {
    if (button.dataset.view === name) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  main.scrollTop = 0;
  return view;
}

function failed(error) {
  return note("That didn't work", message(error), h("button", { class: "primary", onclick: () => current() }, "Try again"));
}

function card(item, extra) {
  const m = find(item);
  return h("button", { class: "card", onclick: () => show(item) },
    cover(m) || h("span", { class: "blank" }),
    h("b", {}, nameOf(item)),
    extra && h("small", {}, extra));
}

function hero(item) {
  const m = find(item);
  if (!m?.bannerImage) return null;
  return h("section", { class: "hero", style: background(m.bannerImage) },
    h("h1", {}, nameOf(item)),
    h("button", { class: "primary", onclick: () => show(item) }, icon(PLAY), "Watch"));
}

async function open_(name) {
  const mine = page(name, () => open_(name));
  try {
    if (name === "history") {
      const items = await api.history();
      if (items.some((i) => !find(i))) main.replaceChildren(loading("Loading…"));
      await tryDetails(items);
      if (mine !== view) return;
      if (!items.length) return main.replaceChildren(note("Nothing here yet", "Shows you watch or download appear here."));
      return main.replaceChildren(h("h1", {}, "Continue watching"),
        h("div", { class: "grid" }, items.map((i) => card(i, `Episode ${i.episode}`))));
    }
    if (charts[name]) return drawChart(name);
    const kept = await api.cached(`chart-${name}`);
    if (mine !== view) return;
    if (kept) {
      charts[name] = kept;
      await tryDetails(kept);
      if (mine !== view) return;
      drawChart(name);
    } else main.replaceChildren(loading("Loading…"));
    // The remembered ranking is on screen at once; today's replaces it unless someone is already scrolling.
    const rows = await api.chart(name, 0).catch((error) => { if (!kept) throw error; });
    if (!rows || JSON.stringify(rows) === JSON.stringify(kept)) return;
    await tryDetails(rows);
    api.remember(`chart-${name}`, rows);
    if (kept && (mine !== view || main.scrollTop || kept.length > rows.length)) return;
    charts[name] = rows;
    if (mine === view) drawChart(name);
  } catch (error) {
    if (mine === view) main.replaceChildren(failed(error));
  }
}

function drawChart(name) {
  const chart = charts[name];
  const grid = h("div", { class: "grid" }, chart.map((i) => card(i)));
  const more = h("button", { class: "soft more", onclick: async () => {
    more.disabled = true;
    try {
      const rows = await api.chart(name, chart.length);
      await tryDetails(rows);
      chart.push(...rows);
      grid.append(...rows.map((i) => card(i)));
      more.textContent = "Show more";
    } catch (error) {
      more.textContent = `${message(error)}. Try again`;
    }
    more.disabled = false;
  } }, "Show more");
  main.replaceChildren(...[hero(chart[0]), needs, h("h1", {}, titles[name]), grid, more].filter(Boolean));
}

async function search(query) {
  const mine = page(null, () => search(query));
  main.replaceChildren(loading(`Searching for “${query}”…`));
  try {
    const items = await api.search(query);
    await tryDetails(items);
    if (mine !== view) return;
    main.replaceChildren(h("h1", {}, `Results for “${query}”`),
      h("div", { class: "grid" }, items.map((i) => card(i))));
  } catch (error) {
    if (mine !== view) return;
    main.replaceChildren(/No results/.test(message(error))
      ? note("No results", `Nothing matches “${query}”. Try the Japanese title or fewer words.`)
      : failed(error));
  }
}

async function episodeInfo(anilist) {
  if (!anilist) return {};
  try {
    const answer = await fetch(`https://api.ani.zip/mappings?anilist_id=${anilist}`);
    return (await answer.json()).episodes || {};
  } catch {
    return {}; // pictures and names only; the numbers come from ani-cli
  }
}

// AniList has an entry for every season and links it only to the ones before and after, so walk along those links.
async function seasons(id) {
  const kept = await api.cached(`seasons-${id}`);
  if (kept && Date.now() - kept.time < 7 * DAY) return kept.list;
  const link = (inner) => `relations{edges{relationType(version:2) node{${inner}}}}`;
  // Two links per request, because AniList leaves deeper ones empty.
  const query = `query($ids:[Int]){Page(perPage:50){media(id_in:$ids,type:ANIME){...n ${link(`...n ${link("...n")}`)}}}} fragment n on Media{${NODE}}`;
  const known = new Map(), opened = new Set();
  const walk = (node) => {
    if (node.type !== "ANIME") return;
    if (!known.has(node.id)) known.set(node.id, node);
    if (!node.relations || opened.has(node.id)) return;
    opened.add(node.id);
    for (const { relationType, node: other } of node.relations.edges) if (/^(PREQUEL|SEQUEL)$/.test(relationType)) walk(other);
  };
  // shortcut: at most 8 requests, about 16 seasons in each direction; raise it if a longer series turns up
  for (let ids = [id], n = 0; ids.length && n < 8; n++) {
    (await anilist(query, { ids: ids.slice(0, 50) })).forEach(walk);
    ids = [...known.keys()].filter((i) => !opened.has(i));
  }
  const day = ({ year, month, day }) => (year || 9999) * 400 + (month || 12) * 32 + (day || 31);
  const kinds = { MOVIE: "film", SPECIAL: "special" };
  const isSeason = (n) => n.status !== "NOT_YET_RELEASED" && (n.format in kinds || (/^(TV|TV_SHORT|ONA)$/.test(n.format) && n.episodes !== 1));
  const list = [...known.values()]
    .filter((n) => n.id === id || isSeason(n))
    .sort((a, b) => day(a.startDate) - day(b.startDate))
    .map((n) => ({ anilist: n.id, mal: n.idMal || 0, title: n.title.english || n.title.romaji, year: n.startDate.year, kind: kinds[n.format] }));
  // The other seasons have the same list, so changing between them needs no request.
  const same = known.has(id) && isSeason(known.get(id)) ? list.map((s) => s.anilist) : [id];
  for (const i of same) api.remember(`seasons-${i}`, { time: Date.now(), list });
  return list;
}

const lookups = new Map(); // running or recent answers of api.show, so going back and forth does not ask again
function lookUp(item) {
  const m = find(item);
  const ids = [m?.id || item.anilist || 0, m?.idMal || item.mal || 0];
  const old = lookups.get(ids[0] || `m${ids[1]}`);
  if (old && Date.now() - old.time < 6e5) return old.answer;
  const answer = api.show([item.title, m?.title.english, m?.title.romaji], ...ids);
  lookups.set(ids[0] || `m${ids[1]}`, { time: Date.now(), answer });
  answer.catch(() => lookups.delete(ids[0] || `m${ids[1]}`));
  return answer;
}

async function show(item) {
  if (!main.querySelector(".show")) back = current;
  const mine = page(null, () => show(item));
  const history = api.history();
  if (!find(item)) await tryDetails([item]);
  const m = find(item);
  const id = m?.id || item.anilist;
  const seen = (await history).find((i) => i.anilist === id)?.episode;
  const kept = id ? await api.cached(`show-${id}`) : null;
  if (mine !== view) return;

  const watch = h("button", { class: "primary", disabled: true }, icon(PLAY), "Watch");
  const list = h("div", { class: "fill" }, loading("Looking for episodes…"));
  const season = h("div", { class: "season", hidden: true });
  const facts = [m?.seasonYear, m?.format?.replace("_", " "), m?.averageScore && "★ " + (m.averageScore / 10).toFixed(1)];
  main.replaceChildren(
    h("div", { class: "backdrop", style: background(m?.bannerImage || m?.coverImage.extraLarge) }),
    h("div", { class: "show" },
      h("div", { class: "about" },
        h("button", { class: "soft", onclick: () => back() }, "‹ Back"),
        h("h1", {}, nameOf(item)),
        h("small", {}, facts.filter(Boolean).join(" · ")),
        watch, h("p", {}, plain(m?.description))),
      h("div", { class: "episodes" }, season, list)));
  main.focus();

  if (id) {
    seasons(id).then((all) => {
      if (mine !== view || all.length < 2) return;
      const select = h("select", { "aria-label": "Season", onchange: () => show(all[select.selectedIndex]) },
        all.map((s) => h("option", { selected: s.anilist === id }, [s.title, s.kind, s.year].filter(Boolean).join(" · "))));
      season.replaceChildren(select);
      season.hidden = false;
    }).catch((e) => console.warn("No seasons:", e));
  }

  // The remembered episodes are on screen at once. Playing waits for the fresh answer.
  const live = lookUp(item);
  if (kept) drawEpisodes(watch, list, kept, seen, live);
  try {
    const [found, info] = await Promise.all([live, episodeInfo(id)]);
    const fresh = { name: found.name, episodes: found.episodes, info };
    if (JSON.stringify(fresh) === JSON.stringify(kept)) return;
    if (id) api.remember(`show-${id}`, fresh);
    if (mine === view) drawEpisodes(watch, list, fresh, seen, live);
  } catch (error) {
    if (mine === view && !kept) list.replaceChildren(failed(error));
  }
}

function drawEpisodes(watch, list, { name, episodes: eps, info }, seen, live) {
  const go = (first, last, download) => start(live, name, first, last, download);
  const next = seen ? eps[eps.indexOf(seen) + 1] || seen : eps[0];
  watch.disabled = false;
  watch.lastChild.textContent = seen ? `Continue with episode ${next}` : `Watch episode ${next}`;
  watch.onclick = () => go(next, next, false);

  const rows = eps.map((ep) => {
    const e = info[ep] || {};
    const title = e.title?.en || e.title?.["x-jat"] || `Episode ${ep}`;
    return h("div", { class: ep === seen ? "episode last" : "episode", "data-text": `${ep} ${title}`.toLowerCase() },
      h("button", { class: "open", onclick: () => go(ep, ep, false) },
        h("span", { class: "thumb" }, ep, picture(e.image)),
        h("span", {}, h("b", {}, title),
          h("small", {}, ep === seen ? `Episode ${ep} · last watched` : `Episode ${ep}`))),
      h("button", { class: "save", "aria-label": `Download episode ${ep}`, title: "Download", onclick: () => go(ep, ep, true) }, icon(SAVE)));
  });
  const choice = (label, value) => {
    const select = h("select", { "aria-label": label }, eps.map((e) => h("option", {}, e)));
    select.value = value;
    return select;
  };
  const rangeRow = h("div", { class: "range", hidden: true });
  const several = () => {
    rangeRow.hidden = !rangeRow.hidden;
    if (rangeRow.firstChild) return;
    const from = choice("First episode", next);
    const to = choice("Last episode", eps.at(-1));
    const range = (download) => () => {
      const ends = [eps.indexOf(from.value), eps.indexOf(to.value)].sort((a, b) => a - b);
      go(eps[ends[0]], eps[ends[1]], download);
    };
    rangeRow.append("From", from, "to", to,
      h("button", { class: "soft", onclick: range(false) }, "Play"), h("button", { class: "soft", onclick: range(true) }, "Download"));
  };
  list.replaceChildren(
    h("div", { class: "tools" },
      h("input", { type: "search", placeholder: `${eps.length} episode${eps.length > 1 ? "s" : ""}`, "aria-label": "Find an episode", oninput: (e) => {
        const words = e.target.value.trim().toLowerCase();
        for (const row of rows) row.hidden = !row.dataset.text.includes(words);
      } }),
      eps.length > 1 && h("button", { class: "soft", onclick: several }, "Several…"),
      rangeRow),
    h("div", { class: "list" }, rows));
  // Scrolls only the episode list; scrollIntoView would move the whole page too.
  const last = list.querySelector(".last");
  if (last) last.parentNode.scrollTop = last.offsetTop - last.parentNode.offsetTop - 8;
}

// Playing and downloads

const LABELS = { next: "Next episode", replay: "Replay", previous: "Previous", change_quality: "Quality", get_soia: "Download Soia", install: "Restart now" };
let localJob = null; // a message of our own, shown like a job
let drawn = "";
let tools = {};
let settings = {};

async function start(live, name, first, last, download) {
  if (!download && !tools.player) {
    localJob = { title: "You need a video player", text: "Soia is free and plays everything here", menu: ["get_soia"], state: "menu" };
    return poll();
  }
  localJob = { title: name, text: "Starting…", menu: [], state: "busy" };
  poll();
  try {
    await api.play(await live, first, last, download);
    localJob = null;
  } catch (error) {
    localJob = { title: "Could not start", text: message(error), menu: [], state: "failed" };
  }
  poll();
}

async function getSoia() {
  localJob = null;
  toggleSettings(false);
  await api.get_soia();
  poll();
}

let timer;
async function poll() {
  clearTimeout(timer);
  const jobs = await api.jobs();
  clearTimeout(timer);
  if (jobs.length) timer = setTimeout(poll, 600); // with nothing going on there is nothing to ask for
  if (jobs.some((j) => j.kind === "soia" && j.state === "done") && !tools.soia) await drawTools();
  if (localJob) jobs.push({ id: 0, ...localJob });
  const now = JSON.stringify(jobs);
  if (now === drawn) return; // keeps keyboard focus on the buttons
  drawn = now;
  $("#dock").replaceChildren(...jobs.map((job) => {
    const percent = ["download", "soia"].includes(job.kind) && job.state === "busy" && job.text.match(/([\d.]+)%/);
    const state = { done: job.kind === "download" ? "Saved" : job.kind === "play" ? "Finished" : job.text, failed: job.text || "Failed", menu: job.text, busy: job.text }[job.state];
    const options = job.menu.filter((o) => o !== "quit" && o !== "select");
    return h("div", { class: `job ${job.state}`, role: "status" },
      h("div", { class: "row" },
        h("div", { class: "what" }, h("b", {}, [job.title, job.about].filter(Boolean).join(" · ")), h("small", { title: state }, state)),
        h("button", { class: "soft", onclick: async () => {
          if (job.id) await api.stop(job.id); else localJob = null;
          poll();
        } }, job.id && job.kind !== "app" && ["busy", "menu"].includes(job.state) ? "Stop" : "Close")),
      percent && h("progress", { max: 100, value: percent[1] }),
      options.length > 0 && h("div", { class: "menu" }, options.map((o) =>
        h("button", { class: "soft", onclick: async () => { if (o === "get_soia") return getSoia(); if (o === "install") return api.install_update(); await api.reply(job.id, o); poll(); } }, LABELS[o] || o))));
  }));
  // Room below the lists, so the dock never hides their end.
  document.body.style.setProperty("--dock", $("#dock").offsetHeight + "px");
}

// Start

const needs = h("div", {});

async function drawTools() {
  tools = await api.tools();
  const get = h("button", { class: "primary", onclick: () => { get.disabled = true; getSoia().finally(() => { get.disabled = false; }); } }, "Download");
  needs.replaceChildren(...[
    !tools.git && h("div", { class: "need" }, h("div", {}, h("b", {}, "ani-cli needs Git for Windows"),
      h("small", {}, "Run ", h("code", {}, "winget install Git.Git"), " in PowerShell, then start this app again."))),
    !tools.soia && (settings.player === "soia-mpv" || !tools.player) && h("div", { class: "need" }, h("div", {}, h("b", {}, "Get Soia, the video player"),
      h("small", {}, tools.player ? `Free and open source, about 40 MB. Until then, videos open in ${tools.player}.` : "Free and open source, about 40 MB. You need it to watch.")), get),
  ].filter(Boolean));
  $("#player").replaceChildren(...tools.players.map((p) => h("option", { value: p.id }, p.found ? p.name : `${p.name} (not installed)`)));
  $("#player").value = settings.player;
  if ($("#player").selectedIndex < 0) $("#player").value = "soia-mpv"; // the chosen one was uninstalled
  $("#get").textContent = tools.soia ? "Update" : "Download";
  $("#soia").hidden = tools.soia && !tools.updatable; // installed by the user, who updates it from its own menu
  $("#version").textContent = `Version ${tools.version}, updates itself`;
}

function drawSettings(s) {
  settings = s;
  $("#quality").value = s.quality;
  $("#dub").checked = s.dub;
  $("#folder").textContent = s.folder;
}

function toggleSettings(open) {
  $("#settings").hidden = !open;
  $("#gear").setAttribute("aria-expanded", open);
}

async function init() {
  api = window.pywebview.api;
  $("#home").onclick = () => open_("popular");
  for (const button of document.querySelectorAll("nav button")) button.onclick = () => open_(button.dataset.view);
  $("#search").onsubmit = (event) => {
    event.preventDefault();
    const query = $("#search input").value.replace(/^[-\s]+/, "").trim();
    if (query) search(query);
  };
  $("#gear").onclick = () => toggleSettings($("#settings").hidden);
  document.addEventListener("pointerdown", (e) => { if (!e.target.closest("#settings, #gear")) toggleSettings(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!$("#settings").hidden) { toggleSettings(false); $("#gear").focus(); }
    else if (main.querySelector(".show")) back();
  });
  $("#quality").onchange = (e) => api.save({ quality: e.target.value });
  $("#dub").onchange = (e) => api.save({ dub: e.target.checked });
  $("#player").onchange = async (e) => { drawSettings(await api.save({ player: e.target.value })); drawTools(); };
  $("#pick").onclick = async () => drawSettings(await api.pick_folder());
  $("#get").onclick = getSoia;
  $("#update").onclick = async () => { toggleSettings(false); await api.update(); poll(); };
  const [saved, known] = await Promise.all([api.settings(), api.cached("details")]);
  drawSettings(saved);
  for (const m of known || []) if (Date.now() - m.time < 7 * DAY) learn(m);
  open_("popular");
  await drawTools();
  poll();
  await api.check_update();
  poll();
}

if (window.pywebview?.api) init();
else window.addEventListener("pywebviewready", init);
