// Musik (MUSIK-Liste) + Designs + Musik-Player
// ===== Musik – hier deine Lieder eintragen =====
// Pro Design eine Liste. Entweder eigene Dateien (in den Ordner "musik" hochladen)
// oder ein Spotify-Link (Playlist, Album oder Song) – dann erscheint der Spotify-Player.
const MUSIK = {
  weltall: [ {titel: "Rooms 144 amin", kuenstler: "@Blunt", datei: "musik/Rooms144aminBlunt.mp3"}, {titel: "Surreal 151 151 ", kuenstler: "@Blunt", datei: "musik/Surreal151151dminBlunt.mp3"} ],
  ff7:     [ {spotify: "https://open.spotify.com/playlist/2NcC3QhbmsY6ISVila9uwp?si=953e2887e9034902"}],
  smt:     [ {spotify: "https://open.spotify.com/playlist/2Tvb4stfHjmDYf6IjNk2sI?si=245910ca44d34c98"}],
  p3:      [], // hier z. B. {spotify: "Link zu deiner Persona-3-Playlist"} eintragen
  aa:      [ {spotify: "https://open.spotify.com/playlist/0lHluJny1Q5Rq5IIG0benK?si=e1f06ef4844f420d"}],
  bc:      [], // hier z. B. {spotify: "Link zu deiner Black-Clover-Playlist"} eintragen
  dr:      [], // Danganronpa
  sh2:     [], // Silent Hill 2
  zls:     []  // Zombie Land Saga
};

// ===== Design =====
const DESIGNS = ["weltall", "ff7", "smt", "p3", "aa", "bc", "dr", "sh2", "zls"];
let design = lsGet("design", "weltall");
if (!DESIGNS.includes(design)) design = "weltall";
function designSetzen(d) {
  design = d; document.body.dataset.design = d; lsSet("design", d);
  menu.querySelectorAll("button[data-design]").forEach(b => b.classList.toggle("aktiv", b.dataset.design === d));
  musikLaden();
}
menu.addEventListener("click", e => { const b = e.target.closest("button[data-design]"); if (b) designSetzen(b.dataset.design); });

// ===== Musik-Player =====
const pl = { el: document.getElementById("player"), audio: document.getElementById("mAudio"), play: document.getElementById("mPlay"),
  titel: document.getElementById("mTitel"), laut: document.getElementById("mLaut"), spotify: document.getElementById("mSpotify"),
  weiter: document.getElementById("mWeiter"), liste: [], i: 0 };
pl.laut.value = lsGet("lautstaerke", 0.5); pl.audio.volume = +pl.laut.value;
const spotifyEmbed = u => { const m = String(u).match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(playlist|album|track|artist)\/([A-Za-z0-9]+)/); return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}?theme=0` : ""; };
function liedZeigen() {
  const l = pl.liste[pl.i];
  pl.titel.innerHTML = l ? `${esc(l.titel || l.datei.split("/").pop())}${l.kuenstler ? `<small>${esc(l.kuenstler)}</small>` : ""}` : "";
}
function musikLaden() {
  const lieder = (MUSIK[design] && MUSIK[design].length ? MUSIK[design] : MUSIK.weltall) || [];
  const lief = !pl.audio.paused;
  pl.audio.pause();
  const sp = lieder.find(l => l.spotify && spotifyEmbed(l.spotify));
  pl.el.hidden = !lieder.length;
  pl.el.classList.toggle("mit-spotify", !!sp);
  pl.el.classList.add("zu"); pl.play.textContent = sp ? "♫" : "▶";
  pl.play.setAttribute("aria-label", sp ? "Spotify-Player öffnen" : "Abspielen");
  pl.spotify.dataset.src = sp ? spotifyEmbed(sp.spotify) : "";
  pl.spotify.removeAttribute("src");
  pl.liste = lieder.filter(l => l.datei); pl.i = 0; liedZeigen();
  if (lief && pl.liste.length) abspielen();
}
async function abspielen() {
  const l = pl.liste[pl.i]; if (!l) return;
  if (!pl.audio.src.endsWith(encodeURI(l.datei))) pl.audio.src = l.datei;
  try { await pl.audio.play(); pl.play.textContent = "⏸"; pl.play.setAttribute("aria-label", "Pause"); }
  catch { pl.titel.textContent = "Konnte nicht abgespielt werden"; }
  liedZeigen();
}
pl.play.addEventListener("click", () => {
  if (pl.el.classList.contains("mit-spotify")) {
    const zu = pl.el.classList.toggle("zu");
    if (!zu && !pl.spotify.src) pl.spotify.src = pl.spotify.dataset.src;
    pl.play.textContent = zu ? "♫" : "×";
    pl.play.setAttribute("aria-label", zu ? "Spotify-Player öffnen" : "Spotify-Player schließen");
    return;
  }
  pl.el.classList.remove("zu");
  if (pl.audio.paused) abspielen(); else { pl.audio.pause(); pl.play.textContent = "▶"; pl.play.setAttribute("aria-label", "Abspielen"); }
});
pl.weiter.addEventListener("click", () => { pl.i = (pl.i + 1) % pl.liste.length; abspielen(); });
pl.audio.addEventListener("ended", () => { pl.i = (pl.i + 1) % pl.liste.length; abspielen(); });
pl.laut.addEventListener("input", () => { pl.audio.volume = +pl.laut.value; lsSet("lautstaerke", +pl.laut.value); });
designSetzen(design);
