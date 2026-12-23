// Grundlagen, Socials, Feeds (MAL, Letterboxd, ggapp, stats.fm), Top 4, Glücksrad, Match-Test, Projekte
const ANZAHL = 5;
const STATUS = {"Watching":"Schaut gerade","Completed":"Abgeschlossen","On-Hold":"Pausiert",
  "Dropped":"Abgebrochen","Plan to Watch":"Geplant"};
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const datum = d => new Date(d).toLocaleDateString("de-DE");
const sterne = r => { r = parseFloat(r); if (!r) return ""; return "★".repeat(Math.floor(r)) + (r % 1 ? "½" : ""); };

async function ladeXml(datei) {
  const r = await fetch(datei + "?t=" + Date.now());
  if (!r.ok) throw new Error(r.status);
  return new DOMParser().parseFromString(await r.text(), "text/xml");
}
const feld = (el, name) => el.getElementsByTagName(name)[0]?.textContent.trim() ?? "";

const LOGO = {
 "discord": "M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z",
 "github": "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12",
 "mal": "M14.921 6.479c-.82 0-3.683 0-4.947 3.156-.662 1.652-.986 4.812.876 7.886l1.934-1.41s-.767-1.095-1.083-3.191h2.897l.022 3.19h2.604V8.835h-2.581v2.043l-2.46-.023s.413-2.408 2.877-2.336h2.454l-.572-2.04ZM0 6.528v9.624h2.348v-5.84l2.031 2.664 2.047-2.652v5.828h2.336V6.528H6.437L4.368 9.474 2.31 6.528Zm18.447.022v9.583h5.022L24 14.09h-3.232V6.55Z",
 "letterboxd": "M8.224 14.352a4.447 4.447 0 0 1-3.775 2.092C1.992 16.444 0 14.454 0 12s1.992-4.444 4.45-4.444c1.592 0 2.988.836 3.774 2.092-.427.682-.673 1.488-.673 2.352s.246 1.67.673 2.352zM15.101 12c0-.864.247-1.67.674-2.352-.786-1.256-2.183-2.092-3.775-2.092s-2.989.836-3.775 2.092c.427.682.674 1.488.674 2.352s-.247 1.67-.674 2.352c.786 1.256 2.183 2.092 3.775 2.092s2.989-.836 3.775-2.092A4.42 4.42 0 0 1 15.1 12zm4.45-4.444a4.447 4.447 0 0 0-3.775 2.092c.427.682.673 1.488.673 2.352s-.246 1.67-.673 2.352a4.447 4.447 0 0 0 3.775 2.092C22.008 16.444 24 14.454 24 12s-1.992-4.444-4.45-4.444z",
 "steam": "M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375.263-.63.264-1.319.005-1.949s-.75-1.121-1.377-1.383c-.624-.26-1.29-.249-1.878-.03l1.523.63c.956.4 1.409 1.5 1.009 2.455-.397.957-1.497 1.41-2.454 1.012H7.54zm11.415-9.303c0-1.662-1.353-3.015-3.015-3.015-1.665 0-3.015 1.353-3.015 3.015 0 1.665 1.35 3.015 3.015 3.015 1.663 0 3.015-1.35 3.015-3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.253 0-2.265-1.014-2.265-2.265z",
 "epic": "M3.537 0C2.165 0 1.66.506 1.66 1.879V18.44a4.262 4.262 0 00.02.433c.031.3.037.59.316.92.027.033.311.245.311.245.153.075.258.13.43.2l8.335 3.491c.433.199.614.276.928.27h.002c.314.006.495-.071.928-.27l8.335-3.492c.172-.07.277-.124.43-.2 0 0 .284-.211.311-.243.28-.33.285-.621.316-.92a4.261 4.261 0 00.02-.434V1.879c0-1.373-.506-1.88-1.878-1.88zm13.366 3.11h.68c1.138 0 1.688.553 1.688 1.696v1.88h-1.374v-1.8c0-.369-.17-.54-.523-.54h-.235c-.367 0-.537.17-.537.539v5.81c0 .369.17.54.537.54h.262c.353 0 .523-.171.523-.54V8.619h1.373v2.143c0 1.144-.562 1.71-1.7 1.71h-.694c-1.138 0-1.7-.566-1.7-1.71V4.82c0-1.144.562-1.709 1.7-1.709zm-12.186.08h3.114v1.274H6.117v2.603h1.648v1.275H6.117v2.774h1.74v1.275h-3.14zm3.816 0h2.198c1.138 0 1.7.564 1.7 1.708v2.445c0 1.144-.562 1.71-1.7 1.71h-.799v3.338h-1.4zm4.53 0h1.4v9.201h-1.4zm-3.13 1.235v3.392h.575c.354 0 .523-.171.523-.54V4.965c0-.368-.17-.54-.523-.54zm-3.74 10.147a1.708 1.708 0 01.591.108 1.745 1.745 0 01.49.299l-.452.546a1.247 1.247 0 00-.308-.195.91.91 0 00-.363-.068.658.658 0 00-.28.06.703.703 0 00-.224.163.783.783 0 00-.151.243.799.799 0 00-.056.299v.008a.852.852 0 00.056.31.7.7 0 00.157.245.736.736 0 00.238.16.774.774 0 00.303.058.79.79 0 00.445-.116v-.339h-.548v-.565H7.37v1.255a2.019 2.019 0 01-.524.307 1.789 1.789 0 01-.683.123 1.642 1.642 0 01-.602-.107 1.46 1.46 0 01-.478-.3 1.371 1.371 0 01-.318-.455 1.438 1.438 0 01-.115-.58v-.008a1.426 1.426 0 01.113-.57 1.449 1.449 0 01.312-.46 1.418 1.418 0 01.474-.309 1.58 1.58 0 01.598-.111 1.708 1.708 0 01.045 0zm11.963.008a2.006 2.006 0 01.612.094 1.61 1.61 0 01.507.277l-.386.546a1.562 1.562 0 00-.39-.205 1.178 1.178 0 00-.388-.07.347.347 0 00-.208.052.154.154 0 00-.07.127v.008a.158.158 0 00.022.084.198.198 0 00.076.066.831.831 0 00.147.06c.062.02.14.04.236.061a3.389 3.389 0 01.43.122 1.292 1.292 0 01.328.17.678.678 0 01.207.24.739.739 0 01.071.337v.008a.865.865 0 01-.081.382.82.82 0 01-.229.285 1.032 1.032 0 01-.353.18 1.606 1.606 0 01-.46.061 2.16 2.16 0 01-.71-.116 1.718 1.718 0 01-.593-.346l.43-.514c.277.223.578.335.9.335a.457.457 0 00.236-.05.157.157 0 00.082-.142v-.008a.15.15 0 00-.02-.077.204.204 0 00-.073-.066.753.753 0 00-.143-.062 2.45 2.45 0 00-.233-.062 5.036 5.036 0 01-.413-.113 1.26 1.26 0 01-.331-.16.72.72 0 01-.222-.243.73.73 0 01-.082-.36v-.008a.863.863 0 01.074-.359.794.794 0 01.214-.283 1.007 1.007 0 01.34-.185 1.423 1.423 0 01.448-.066 2.006 2.006 0 01.025 0zm-9.358.025h.742l1.183 2.81h-.825l-.203-.499H8.623l-.198.498h-.81zm2.197.02h.814l.663 1.08.663-1.08h.814v2.79h-.766v-1.602l-.711 1.091h-.016l-.707-1.083v1.593h-.754zm3.469 0h2.235v.658h-1.473v.422h1.334v.61h-1.334v.442h1.493v.658h-2.255zm-5.3.897l-.315.793h.624zm-1.145 5.19h8.014l-4.09 1.348z",
 "x": "M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z",
 "tiktok": "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z",
 "twitch": "M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z",
 "spotify": "M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"
};

// ===== Socials – hier deine Links eintragen =====
// url: Link zum Profil. Ohne url kopiert ein Klick den Text bei "kopieren" (z. B. Freundescodes).
const SOCIALS = [
  {name: "Discord",     logo: "discord",    farbe: "#5865F2", url: "https://discord.com/users/babachu"},
  {name: "GitHub",      logo: "github",     farbe: "#24292f", url: "https://github.com/Babachu38"},
  {name: "MyAnimeList", logo: "mal",        farbe: "#2E51A2", url: "https://myanimelist.net/profile/Babachu"},
  {name: "Letterboxd",  logo: "letterboxd", farbe: "#202830", url: "https://letterboxd.com/babachu/"},
  {name: "ggapp",       text: "GG|",        farbe: "#151a2b", url: "https://ggapp.io/babachu"},
  {name: "Steam",       logo: "steam",      farbe: "#1b2838", url: "https://steamcommunity.com/id/babachu"},
  {name: "Epic Games",  logo: "epic",       farbe: "#313131", kopieren: "Babachu38"},
  {name: "Nintendo",    text: "N",          farbe: "#E60012", kopieren: "SW-1275-2397-9897"},
  {name: "Twitter / X", logo: "x",          farbe: "#000000", url: "https://x.com/babachu8"},
  {name: "TikTok",      logo: "tiktok",     farbe: "#010101", url: "https://www.tiktok.com/@babschu38"},
  {name: "Twitch",      logo: "twitch",     farbe: "#9146FF", url: "https://www.twitch.tv/babachu8"},
  {name: "Spotify",     logo: "spotify",    farbe: "#1DB954", url: "https://open.spotify.com/user/m1edzmgfqgp5cq3cvlrealmab"}
];
document.getElementById("socials").innerHTML = SOCIALS.map((s, i) => {
  const inhalt = s.logo === "letterboxd"
    ? `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="4" fill="#FF8000"/><circle cx="12" cy="12" r="4" fill="#00E054"/><circle cx="19" cy="12" r="4" fill="#40BCF4"/></svg>`
    : s.logo
    ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${LOGO[s.logo]}"/></svg>`
    : `<span class="txt">${esc(s.text)}</span>`;
  const titel = s.url ? s.name : `${s.name}: ${s.kopieren} (klicken zum Kopieren)`;
  const attr = `style="--f:${s.farbe}" title="${esc(titel)}" aria-label="${esc(titel)}"`;
  return s.url
    ? `<a href="${esc(s.url)}" target="_blank" rel="noopener" ${attr}>${inhalt}</a>`
    : `<button type="button" data-i="${i}" ${attr}>${inhalt}</button>`;
}).join("");
const toast = document.getElementById("toast");
// ----- Einheitliche Meldungen (Toasts) unten in der Mitte -----
// meldung("Text", {icon: "🎁", farbe: "#ffe27a", titel: "Fett davor", dauer: 3500})
function meldung(text, {icon = "", farbe = "", titel = "", dauer = 3500} = {}) {
  let box = document.getElementById("meldungsBox");
  if (!box) { box = document.createElement("div"); box.id = "meldungsBox"; box.className = "meldungen"; box.setAttribute("aria-live", "polite"); document.body.appendChild(box); }
  const m = document.createElement("div"); m.className = "meldung"; if (farbe) m.style.setProperty("--c", farbe);
  m.innerHTML = `${icon ? `<i aria-hidden="true">${esc(icon)}</i>` : ""}<span>${titel ? `<b>${esc(titel)}</b> ` : ""}${esc(text)}</span>`;
  box.appendChild(m);
  while (box.children.length > 4) box.firstElementChild.remove();
  m.addEventListener("click", () => m.remove());
  setTimeout(() => { m.classList.add("weg"); setTimeout(() => m.remove(), 320); }, dauer);
}
document.getElementById("socials").addEventListener("click", async e => {
  const b = e.target.closest("button[data-i]");
  if (!b) return;
  const s = SOCIALS[b.dataset.i];
  try { await navigator.clipboard.writeText(s.kopieren); meldung(`${s.kopieren} kopiert`, {icon: "📋", titel: s.name + ":"}); }
  catch { meldung(s.kopieren, {icon: "📋", titel: s.name + ":"}); }
});

const bild = src => src ? `<img src="${esc(src)}" alt="" loading="lazy">` : `<span class="leer"></span>`;

// MyAnimeList
Promise.all([
  ladeXml("data/mal.xml"),
  fetch("data/mal-covers.json?t=" + Date.now()).then(r => r.ok ? r.json() : {}).catch(() => ({}))
]).then(([xml, covers]) => {
  const items = [...xml.getElementsByTagName("item")].slice(0, ANZAHL);
  if (!items.length) throw 0;
  document.getElementById("mal").innerHTML = items.map(it => {
    const voll = feld(it, "title");
    const i = voll.lastIndexOf(" - ");
    const titel = i > 0 ? voll.slice(0, i) : voll;
    const typ = i > 0 ? voll.slice(i + 3) : "";
    // Beschreibung sieht so aus: "Watching - 11 of ? episodes"
    const [status, fort] = feld(it, "description").split(" - ");
    const ep = fort ? fort.replace(" of ", " / ").replace(" episodes", "").replace(" episode", "") : "";
    const teile = [typ, STATUS[status] || status, ep && "Ep. " + ep].filter(Boolean);
    const link = feld(it, "link");
    return `<a href="${esc(link)}" target="_blank" rel="noopener">
      ${bild(covers[link])}
      <span><b>${esc(titel)}</b><small>${esc(teile.join(" · "))}<br>${esc(datum(feld(it, "pubDate")))}</small></span></a>`;
  }).join("");
}).catch(() => {
  document.getElementById("mal").innerHTML = '<p class="info">Noch keine Daten – die GitHub Action muss erst einmal laufen.</p>';
});

// Letterboxd
ladeXml("data/letterboxd.xml").then(xml => {
  const items = [...xml.getElementsByTagName("item")]
    .filter(it => feld(it, "letterboxd:filmTitle"))   // Listen überspringen, nur Filme
    .slice(0, ANZAHL);
  if (!items.length) throw 0;
  document.getElementById("lb").innerHTML = items.map(it => {
    const poster = (feld(it, "description").match(/<img src="([^"]+)"/) || [])[1] || "";
    const teile = [feld(it, "letterboxd:filmYear"), sterne(feld(it, "letterboxd:memberRating"))];
    if (feld(it, "letterboxd:rewatch") === "Yes") teile.push("Rewatch");
    return `<a href="${esc(feld(it, "link"))}" target="_blank" rel="noopener">
      ${poster ? `<img src="${esc(poster)}" alt="" loading="lazy">` : ""}
      <span><b>${esc(feld(it, "letterboxd:filmTitle"))}</b><small>${esc(teile.filter(Boolean).join(" · "))}<br>Gesehen am ${esc(datum(feld(it, "letterboxd:watchedDate")))}</small></span></a>`;
  }).join("");
}).catch(() => {
  document.getElementById("lb").innerHTML = '<p class="info">Noch keine Daten – die GitHub Action muss erst einmal laufen.</p>';
});

// ggapp
const GG_AKTION = {"is playing":"Spielt gerade","has beaten":"Durchgespielt","has completed":"100 % abgeschlossen",
  "has played":"Gespielt","has rated":"Bewertet","has reviewed":"Rezensiert","has added":"Hinzugefügt",
  "has abandoned":"Abgebrochen","wants to play":"Will spielen","has shelved":"Pausiert"};
fetch("data/ggapp.json?t=" + Date.now()).then(r => { if (!r.ok) throw 0; return r.json(); }).then(liste => {
  const items = liste.slice(0, ANZAHL);
  if (!items.length) throw 0;
  document.getElementById("gg").innerHTML = items.map(e => {
    const teile = [GG_AKTION[e.aktion] || e.aktion, e.bewertung && "Bewertung " + e.bewertung].filter(Boolean);
    return `<a href="${esc(e.url)}" target="_blank" rel="noopener">
      ${bild(e.cover)}
      <span><b>${esc(e.titel)}</b><small>${esc(teile.join(" · "))}<br>${esc(e.datum ? datum(e.datum) : "")}</small></span></a>`;
  }).join("");
}).catch(() => {
  document.getElementById("gg").innerHTML = '<p class="info">Noch keine Daten – die GitHub Action muss erst einmal laufen.</p>';
});

// Zuletzt gehört (stats.fm): erst live versuchen, sonst die Datei der Action
const STATSFM_USER = "m1edzmgfqgp5cq3cvlrealmab";
const vorZeit = d => {
  const min = Math.round((Date.now() - new Date(d)) / 60000);
  if (min < 1) return "gerade eben";
  if (min < 60) return `vor ${min} Min.`;
  if (min < 24 * 60) return `vor ${Math.floor(min / 60)} Std.`;
  return datum(d);
};
function musikZeigen(liste) {
  const gesehen = new Set(), items = [];
  for (const s of liste) {           // dasselbe Lied mehrmals hintereinander nur einmal zeigen
    const key = s.titel + "|" + s.kuenstler;
    if (gesehen.has(key)) continue; gesehen.add(key); items.push(s);
    if (items.length === ANZAHL) break;
  }
  if (!items.length) throw 0;
  document.getElementById("musik").innerHTML = items.map(s => `<a href="${s.spotify ? "https://open.spotify.com/track/" + esc(s.spotify) : "https://stats.fm/" + STATSFM_USER}" target="_blank" rel="noopener">
      ${bild(s.bild)}<span><b>${esc(s.titel)}</b><small>${esc(s.kuenstler)}<br>${esc(vorZeit(s.zeit))}</small></span></a>`).join("");
}
fetch(`https://api.stats.fm/api/v1/users/${STATSFM_USER}/streams/recent?limit=30`)
  .then(r => { if (!r.ok) throw 0; return r.json(); })
  .then(d => musikZeigen((d.items || []).map(s => ({ titel: s.track?.name, kuenstler: (s.track?.artists || []).map(a => a.name).join(", "),
    bild: s.track?.albums?.[0]?.image || "", zeit: s.endTime, spotify: s.track?.externalIds?.spotify?.[0] || "" }))))
  .catch(() => fetch("data/statsfm.json?t=" + Date.now()).then(r => { if (!r.ok) throw 0; return r.json(); }).then(musikZeigen))
  .catch(() => { document.getElementById("musik").innerHTML = '<p class="info">Noch keine Daten.</p>'; });

// Nintendo
const spielzeit = m => m >= 60 ? `${Math.floor(m / 60)} Std. ${m % 60} Min.` : `${m} Min.`;
fetch("data/nintendo.json?t=" + Date.now()).then(r => { if (!r.ok) throw 0; return r.json(); }).then(liste => {
  const items = liste.slice(0, ANZAHL);
  if (!items.length) throw 0;
  document.getElementById("ns").innerHTML = items.map(e => `<div class="eintrag">
      ${bild(e.imageUrl)}
      <span><b>${esc(e.titleName)}</b><small>Gesamt ${esc(spielzeit(e.totalPlayedMinutes || 0))}<br>Zuletzt gespielt am ${esc(datum(e.lastPlayedAt))}</small></span></div>`).join("");
}).catch(() => {
  document.getElementById("ns").innerHTML = '<p class="info">Noch keine Daten.</p>';
});

// Meine Top 4 (selbst ausgesucht in top.json)
const TOP = {fertig: null, listen: {}};   // aufgelöste Einträge, auch für Glücksrad + Match-Test
{
  const norm = s => String(s || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
  const holen = u => fetch(u + "?t=" + Date.now()).then(r => r.ok ? r.json() : null).catch(() => null);
  const finden = (liste, titel) => {
    const n = norm(titel); if (!n || !liste) return null;
    return liste.find(x => norm(x.titel) === n) || liste.find(x => norm(x.titel).startsWith(n)) || liste.find(x => norm(x.titel).includes(n));
  };
  TOP.fertig = Promise.all(["top.json", "data/hl-mal.json", "data/hl-ggapp.json", "data/top-bilder.json"].map(holen)).then(([top, mal, gg, extra]) => {
    TOP.mal = mal || []; TOP.gg = gg || [];
    if (!top) { document.querySelector('.top-seite').hidden = true; return; }
    extra = extra || {};
    const teile = {
      topArtists: [top.artists, n => ({...extra.artists?.[n], url: extra.artists?.[n]?.url || "https://open.spotify.com/search/" + encodeURIComponent(n)})],
      topGames: [top.games, n => finden(gg, n) || {url: "https://ggapp.io/search?q=" + encodeURIComponent(n)}],
      topFilme: [top.filme, n => ({...extra.filme?.[n], url: extra.filme?.[n]?.url || "https://letterboxd.com/search/films/" + encodeURIComponent(n) + "/"})],
      topAnime: [top.anime, n => finden(mal, n) || {url: "https://myanimelist.net/anime.php?q=" + encodeURIComponent(n)}],
    };
    for (const [id, [liste, auto]] of Object.entries(teile)) {
      const el = document.getElementById(id);
      const items = (liste || []).slice(0, 4).map(e => typeof e === "string" ? {name: e} : {...e, name: e.name || e.titel});
      if (!items.length) { el.closest("section").hidden = true; continue; }
      TOP.listen[id] = [];
      el.innerHTML = items.map(e => {
        const a = {...auto(e.name), ...Object.fromEntries(Object.entries(e).filter(([, v]) => v))};
        TOP.listen[id].push({titel: e.name, bild: a.bild || "", url: a.url || ""});
        const inhalt = `${a.bild ? `<img src="${esc(a.bild)}" alt="" loading="lazy">` : '<i class="leer"></i>'}<span>${esc(e.name)}</span>`;
        return a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener" title="${esc(e.name)}">${inhalt}</a>` : `<div title="${esc(e.name)}">${inhalt}</div>`;
      }).join("");
    }
  });
}

// Glücksrad + Match-Test als große Fenster
{
  const auf = id => {
    const f = document.getElementById(id);
    f.classList.add("offen"); document.body.style.overflow = "hidden";
    f.querySelector("[data-schliessen]").focus();
    if (id === "radFenster") radStart(); else matchStart();
  };
  const zu = f => { f.classList.remove("offen"); document.body.style.overflow = ""; };
  document.getElementById("top").addEventListener("click", e => { const b = e.target.closest("[data-oeffnen]"); if (b) auf(b.dataset.oeffnen); });
  for (const id of ["radFenster", "matchFenster"]) {
    const f = document.getElementById(id);
    f.querySelector("[data-schliessen]").addEventListener("click", () => zu(f));
  }
  document.addEventListener("keydown", e => { if (e.key === "Escape") document.querySelectorAll("#radFenster.offen,#matchFenster.offen").forEach(zu); });
}

// Glücksrad
const RAD_FARBEN = ["#5b4bd6", "#2e51a2", "#8f3fbf", "#1d6f8f", "#b2457a", "#3a7d5c", "#6b5bd6", "#a3553a"];
let radQuelle = "geplant", radFelder = [], radWinkel = 0, radDaten = null, radLaeuft = false;
async function radStart() {
  if (!radDaten) {
    await TOP.fertig;
    const geplant = await fetch("data/mal-geplant.json?t=" + Date.now()).then(r => r.ok ? r.json() : []).catch(() => []);
    radDaten = {
      geplant: {name: "Geplante Anime", liste: geplant},
      anime: {name: "Lieblingsanime", liste: TOP.mal.filter(a => a.wert >= 9)},
      spiele: {name: "Lieblingsspiele", liste: TOP.gg.filter(g => g.wert >= 4.5)},
      alles: {name: "Alles", liste: [...TOP.mal.filter(a => a.wert >= 8), ...TOP.gg.filter(g => g.wert >= 4)]},
    };
    for (const k of Object.keys(radDaten)) if (radDaten[k].liste.length < 2) delete radDaten[k];
    if (!radDaten[radQuelle]) radQuelle = Object.keys(radDaten)[0];
    document.getElementById("radWahl").innerHTML = Object.entries(radDaten).map(([k, q]) =>
      `<button type="button" data-q="${k}" aria-pressed="${k === radQuelle}">${esc(q.name)}</button>`).join("");
    if (!radQuelle) { document.getElementById("radErgebnis").innerHTML = '<p class="info">Noch keine Daten – die Action muss erst laufen.</p>'; document.getElementById("radDrehen").disabled = true; return; }
    radNeu();
  }
}
function radNeu() {
  const liste = [...radDaten[radQuelle].liste];
  for (let i = liste.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [liste[i], liste[j]] = [liste[j], liste[i]]; }
  radFelder = liste.slice(0, 10);
  radZeichnen();
}
function radZeichnen() {
  const c = document.getElementById("radCanvas"), x = c.getContext("2d"), r = c.width / 2, n = radFelder.length;
  x.clearRect(0, 0, c.width, c.height);
  x.save(); x.translate(r, r); x.rotate(radWinkel);
  radFelder.forEach((f, i) => {
    const a = (i / n) * Math.PI * 2;
    x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r - 6, a, a + Math.PI * 2 / n); x.closePath();
    x.fillStyle = RAD_FARBEN[i % RAD_FARBEN.length]; x.fill();
    x.strokeStyle = "rgba(255,255,255,.35)"; x.lineWidth = 2; x.stroke();
    x.save(); x.rotate(a + Math.PI / n); x.textAlign = "right"; x.fillStyle = "#fff"; x.font = "600 30px system-ui";
    let t = f.titel; while (x.measureText(t).width > r - 100 && t.length > 4) t = t.slice(0, -2);
    if (t !== f.titel) t = t.trimEnd() + "…";
    x.fillText(t, r - 30, 10); x.restore();
  });
  x.restore();
  x.beginPath(); x.arc(r, r, r - 4, 0, Math.PI * 2); x.strokeStyle = "rgba(255,255,255,.6)"; x.lineWidth = 6; x.stroke();
  x.beginPath(); x.arc(r, r, 40, 0, Math.PI * 2); x.fillStyle = "#0b0c18"; x.fill(); x.strokeStyle = "#fff"; x.lineWidth = 3; x.stroke();
}
document.getElementById("radWahl").addEventListener("click", e => {
  const b = e.target.closest("button[data-q]"); if (!b || radLaeuft) return;
  radQuelle = b.dataset.q;
  document.querySelectorAll("#radWahl button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  document.getElementById("radErgebnis").innerHTML = ""; radNeu();
});
document.getElementById("radDrehen").addEventListener("click", () => {
  if (radLaeuft || !radFelder.length) return;
  radLaeuft = true; document.getElementById("radDrehen").disabled = true; document.getElementById("radErgebnis").innerHTML = "";
  const n = radFelder.length, ziel = Math.floor(Math.random() * n), stueck = Math.PI * 2 / n;
  // Zeiger steht oben (-90°): Feld "ziel" soll dort landen, mit etwas Zufall innerhalb des Feldes
  const endWinkel = -Math.PI / 2 - (ziel + .15 + Math.random() * .7) * stueck;
  const start = radWinkel, runden = Math.PI * 2 * (5 + Math.floor(Math.random() * 3));
  const voll = Math.PI * 2, ende = start + runden + (((endWinkel - start) % voll) + voll) % voll;
  const dauer = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 4200, t0 = performance.now();
  const schritt = t => {
    const p = Math.min(1, (t - t0) / dauer), e = 1 - Math.pow(1 - p, 4);
    radWinkel = start + (ende - start) * e; radZeichnen();
    if (p < 1) return requestAnimationFrame(schritt);
    radWinkel %= Math.PI * 2; radLaeuft = false; document.getElementById("radDrehen").disabled = false;
    const f = radFelder[ziel];
    document.getElementById("radErgebnis").innerHTML = `<a href="${esc(f.url)}" target="_blank" rel="noopener">
      ${f.bild ? `<img src="${esc(f.bild)}" alt="">` : ""}<span><b>${esc(f.titel)}</b><small>${radQuelle === "geplant" ? "Das schaue ich als Nächstes!" : f.anzeige ? "Meine Wertung: " + esc(f.anzeige) : "Gute Wahl!"}</small></span></a>`;
  };
  requestAnimationFrame(schritt);
});

// Match-Test: Besucher sortieren je 8 zufällige Anime und Spiele (Drag & Drop), verglichen mit meinen Wertungen
const MATCH_ANZAHL = 8;
let match = null;
const mischen = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function matchZiehen(liste) {
  // Möglichst verschiedene Wertungen (auch schlechte!), damit das Ranking aussagekräftig ist
  const gruppen = {};
  for (const x of liste) (gruppen[x.wert] ??= []).push(x);
  const raus = [], schon = new Set();                     // keine zwei Teile derselben Reihe
  const nehmen = x => { const k = fSchluessel(franchiseName(x.titel)); if (schon.has(k)) return false; schon.add(k); raus.push(x); return true; };
  for (const w of mischen(Object.keys(gruppen))) { if (raus.length >= MATCH_ANZAHL) break; mischen(gruppen[w]).some(nehmen); }
  for (const x of mischen(liste)) { if (raus.length >= MATCH_ANZAHL) break; if (!raus.includes(x)) nehmen(x); }
  return mischen(raus);
}
async function matchStart() {
  if (match) return;
  await TOP.fertig;
  match = {runden: [
    {name: "Anime", liste: matchZiehen(TOP.mal)},
    {name: "Spiele", liste: matchZiehen(TOP.gg)},
  ].filter(r => r.liste.length >= 3), schritt: 0, ergebnisse: []};
  matchRunde();
}
function matchRunde() {
  const box = document.getElementById("matchInhalt"), r = match.runden[match.schritt];
  if (!r) return matchAuswerten();
  box.innerHTML = `<div class="match-schritte">${match.runden.map((_, i) => `<span class="${i <= match.schritt ? "an" : ""}"></span>`).join("")}</div>
    <p class="match-info"><b>Runde ${match.schritt + 1}: ${esc(r.name)}.</b> Zieh die Titel in deine Reihenfolge – ganz oben das, was du am besten findest.
    Kennst du etwas nicht, nimm es mit ✕ raus.</p>
    <ol class="rang-liste" id="rangListe">${r.liste.map((x, i) => `<li data-i="${i}">
      <span class="nr"></span><span class="griff" aria-hidden="true">⠿</span>
      ${x.bild ? `<img src="${esc(x.bild)}" alt="" loading="lazy" draggable="false">` : '<i class="leer"></i>'}
      <span class="titel">${esc(x.titel)}</span>
      <button type="button" data-hoch aria-label="${esc(x.titel)} nach oben">↑</button>
      <button type="button" data-runter aria-label="${esc(x.titel)} nach unten">↓</button>
      <button type="button" class="weg" data-weg aria-label="${esc(x.titel)} kenne ich nicht">✕</button></li>`).join("")}</ol>
    <div class="rang-ende" id="rangWeg"></div>
    <div class="match-unten"><button type="button" class="rad-drehen" id="matchWeiter">${match.schritt + 1 < match.runden.length ? "Weiter zu " + esc(match.runden[match.schritt + 1].name) : "Auswerten"}</button></div>`;
  rangNummern();
}
function rangNummern() {
  const lis = [...document.querySelectorAll("#rangListe li")];
  lis.forEach((li, i) => li.querySelector(".nr").textContent = i + 1);
  const weg = match.runden[match.schritt].weg || [];
  document.getElementById("rangWeg").innerHTML = weg.length ? `Rausgenommen: ${weg.map(i => `<button type="button" data-zurueck="${i}">${esc(match.runden[match.schritt].liste[i].titel)}</button>`).join(", ")}` : "";
  document.getElementById("matchWeiter").disabled = lis.length < 3;
  document.getElementById("matchWeiter").title = lis.length < 3 ? "Mindestens 3 Titel müssen drin bleiben" : "";
}
// Spearman-Rangkorrelation: deine Reihenfolge gegen meine Wertungen
function rangPassung(werte) {
  const n = werte.length;
  const sortiert = werte.map((w, i) => ({w, i})).sort((a, b) => b.w - a.w);
  const meinRang = Array(n);
  for (let i = 0; i < n;) { let j = i; while (j + 1 < n && sortiert[j + 1].w === sortiert[i].w) j++; for (let k = i; k <= j; k++) meinRang[sortiert[k].i] = (i + j) / 2 + 1; i = j + 1; }
  const deinRang = werte.map((_, i) => i + 1);
  const m = (n + 1) / 2, mm = meinRang.reduce((s, x) => s + x, 0) / n;
  let z = 0, a = 0, b = 0;
  for (let i = 0; i < n; i++) { z += (deinRang[i] - m) * (meinRang[i] - mm); a += (deinRang[i] - m) ** 2; b += (meinRang[i] - mm) ** 2; }
  const rho = a && b ? z / Math.sqrt(a * b) : 0;
  return Math.round((rho + 1) / 2 * 100);
}
function matchAuswerten() {
  const gesamt = Math.round(match.ergebnisse.reduce((s, e) => s + e.prozent, 0) / match.ergebnisse.length);
  const text = gesamt >= 90 ? "Seelenverwandt! Wir müssen dringend zusammen was schauen. 🐱"
    : gesamt >= 70 ? "Richtig gute Übereinstimmung – du hast Geschmack."
    : gesamt >= 50 ? "Solide! Wir sehen vieles ähnlich, aber nicht alles."
    : gesamt >= 30 ? "Hmm … wir sind uns oft uneinig. Gesprächsstoff gibt's genug."
    : "Komplett gegensätzlich – was du liebst, finde ich schlimm (und umgekehrt).";
  document.getElementById("matchInhalt").innerHTML = `<div class="match-ergebnis"><div class="prozent">${gesamt} %</div>
    <div class="match-teil">${match.ergebnisse.map(e => `<span>${esc(e.name)}: <b>${e.prozent} %</b></span>`).join("")}</div>
    <p>${esc(text)}</p>
    <div class="match-unten"><button type="button" class="match-knopf" id="matchTeilen" style="flex:1">Ergebnis kopieren</button><button type="button" class="match-knopf" id="matchNochmal" style="flex:1">Neue Runde</button></div>
    <div class="match-vergleich">${match.ergebnisse.map(e => `<div><h3>${esc(e.name)} – deine Reihenfolge</h3><ol>${e.deine.map(x => `<li>${esc(x.titel)}</li>`).join("")}</ol></div>
      <div><h3>${esc(e.name)} – meine Wertungen</h3><ol>${[...e.deine].sort((a, b) => b.wert - a.wert).map(x => `<li>${esc(x.titel)} <small>${esc(x.anzeige || x.wert)}</small></li>`).join("")}</ol></div>`).join("")}</div></div>`;
  document.getElementById("matchInhalt").dataset.prozent = gesamt;
}
{
  const box = document.getElementById("matchInhalt");
  box.addEventListener("click", e => {
    const li = e.target.closest("#rangListe li"), r = match?.runden[match.schritt];
    if (e.target.closest("[data-hoch]") && li.previousElementSibling) { li.parentNode.insertBefore(li, li.previousElementSibling); rangNummern(); e.target.focus(); return; }
    if (e.target.closest("[data-runter]") && li.nextElementSibling) { li.parentNode.insertBefore(li.nextElementSibling, li); rangNummern(); e.target.focus(); return; }
    if (e.target.closest("[data-weg]")) { (r.weg ??= []).push(+li.dataset.i); li.remove(); rangNummern(); return; }
    const z = e.target.closest("[data-zurueck]");
    if (z) {
      const i = +z.dataset.zurueck; r.weg = r.weg.filter(x => x !== i);
      const x = r.liste[i], tmp = document.createElement("div");
      tmp.innerHTML = `<li data-i="${i}"><span class="nr"></span><span class="griff" aria-hidden="true">⠿</span>${x.bild ? `<img src="${esc(x.bild)}" alt="" draggable="false">` : '<i class="leer"></i>'}<span class="titel">${esc(x.titel)}</span><button type="button" data-hoch aria-label="${esc(x.titel)} nach oben">↑</button><button type="button" data-runter aria-label="${esc(x.titel)} nach unten">↓</button><button type="button" class="weg" data-weg aria-label="${esc(x.titel)} kenne ich nicht">✕</button></li>`;
      document.getElementById("rangListe").append(tmp.firstElementChild); rangNummern(); return;
    }
    if (e.target.closest("#matchWeiter")) {
      const deine = [...document.querySelectorAll("#rangListe li")].map(l => r.liste[+l.dataset.i]);
      match.ergebnisse.push({name: r.name, prozent: rangPassung(deine.map(x => x.wert)), deine});
      match.schritt++; matchRunde(); box.closest(".spiel").scrollTop = 0; return;
    }
    if (e.target.closest("#matchNochmal")) { match = null; matchStart(); return; }
    if (e.target.closest("#matchTeilen")) {
      const t = `Ich passe zu ${box.dataset.prozent} % zu Babachu! Teste dich: ${location.origin}${location.pathname}`;
      navigator.clipboard?.writeText(t).then(() => { e.target.textContent = "Kopiert!"; }).catch(() => { e.target.textContent = "Ging nicht"; });
    }
  });
  // Drag & Drop mit Maus und Finger (Pointer Events)
  let zieh = null;
  box.addEventListener("pointerdown", e => {
    const li = e.target.closest("#rangListe li");
    if (!li || e.target.closest("button") || e.button > 0) return;
    zieh = {li, y: e.clientY, dy: 0}; li.classList.add("zieht"); li.setPointerCapture(e.pointerId); e.preventDefault();
  });
  box.addEventListener("pointermove", e => {
    if (!zieh) return;
    const {li} = zieh;
    zieh.dy = e.clientY - zieh.y; li.style.transform = `translateY(${zieh.dy}px)`;
    const vor = li.previousElementSibling, nach = li.nextElementSibling;
    const mitte = el => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
    const eigen = li.getBoundingClientRect(), meineMitte = eigen.top + eigen.height / 2;
    if (nach && meineMitte > mitte(nach)) { const h = nach.getBoundingClientRect().height + 6; li.parentNode.insertBefore(nach, li); zieh.y += h; zieh.dy -= h; li.style.transform = `translateY(${zieh.dy}px)`; rangNummern(); }
    else if (vor && meineMitte < mitte(vor)) { const h = vor.getBoundingClientRect().height + 6; li.parentNode.insertBefore(vor, li.nextSibling); zieh.y -= h; zieh.dy += h; li.style.transform = `translateY(${zieh.dy}px)`; rangNummern(); }
  });
  const loslassen = () => { if (!zieh) return; zieh.li.classList.remove("zieht"); zieh.li.style.transform = ""; zieh = null; };
  box.addEventListener("pointerup", loslassen); box.addEventListener("pointercancel", loslassen);
}

// Projekte (aus projekte.json)
fetch("projekte.json?t=" + Date.now()).then(r => r.ok ? r.json() : []).then(liste => {
  liste = (liste || []).filter(p => p && p.titel);
  if (!liste.length) return;
  document.getElementById("projektListe").innerHTML = liste.map(p => {
    const inhalt = `<b>${esc(p.titel)}</b>${p.beschreibung ? `<small>${esc(p.beschreibung)}</small>` : ""}`;
    const pdf = /\.pdf($|[?#])/i.test(p.url || "");   // PDFs öffnen sich im Browser in einem neuen Tab
    return `<li>${p.url ? `<a${pdf ? ' class="pdf"' : ""} href="${esc(p.url)}" target="_blank" rel="noopener">${inhalt}</a>` : `<a>${inhalt}</a>`}</li>`;
  }).join("");
  document.getElementById("projekte").hidden = false;
}).catch(() => {});
