// Supabase Edge Function „mal“: verbindet ein Konto der Seite mit MyAnimeList und trägt Änderungen
// aus dem Animanga-Tab in die eigene MAL-Liste ein.
//
// Sicherheit:
//  - MAL-Client-Secret und alle MAL-Tokens bleiben hier auf dem Server (Tabelle mal_konten, nur für die
//    Funktion lesbar). Die Seite bekommt nie ein MAL-Token zu sehen.
//  - Jede Anfrage muss vom angemeldeten Nutzer der Seite kommen (Supabase-Login); jeder ändert nur seine eigene Liste.
//  - Fortschritt auf MAL wird nie verringert und ein „Fertig“ wird nicht still zurückgestuft.
//
// Geheimnisse (Supabase → Edge Functions → Secrets): MAL_CLIENT_ID, MAL_CLIENT_SECRET, MAL_REDIRECT_URI
// SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY stellt Supabase automatisch bereit.
import {createClient} from "jsr:@supabase/supabase-js@2";

const ERLAUBT = ["https://babachu38.github.io"];
const MAL = "https://api.myanimelist.net/v2";
const ART = {anime: {status: ["watching", "completed", "on_hold", "dropped", "plan_to_watch"], zahl: "num_watched_episodes", gesamt: "num_episodes"},
             manga: {status: ["reading", "completed", "on_hold", "dropped", "plan_to_read"], zahl: "num_chapters_read", gesamt: "num_chapters"}};

function cors(req: Request) {
  const o = req.headers.get("origin") || "";
  return {"Access-Control-Allow-Origin": ERLAUBT.includes(o) ? o : ERLAUBT[0], "Vary": "Origin",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS"};
}
const antwort = (req: Request, daten: unknown, status = 200) =>
  new Response(JSON.stringify(daten), {status, headers: {...cors(req), "Content-Type": "application/json"}});

const env = (k: string) => Deno.env.get(k) || "";

async function tokenHolen(form: Record<string, string>) {
  const r = await fetch("https://myanimelist.net/v1/oauth2/token", {method: "POST",
    headers: {"Content-Type": "application/x-www-form-urlencoded"},
    body: new URLSearchParams({client_id: env("MAL_CLIENT_ID"), client_secret: env("MAL_CLIENT_SECRET"), ...form})});
  if (!r.ok) throw new Error("mal_token");
  const j = await r.json();
  return {access_token: j.access_token, refresh_token: j.refresh_token, laeuft_ab: new Date(Date.now() + (j.expires_in || 3600) * 1000).toISOString()};
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", {headers: cors(req)});
  if (req.method !== "POST") return antwort(req, {fehler: "methode"}, 405);
  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {auth: {persistSession: false}});
  // Wer fragt? (Login der Seite)
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const {data: wer} = await db.auth.getUser(jwt);
  const uid = wer?.user?.id;
  if (!uid) return antwort(req, {fehler: "nicht_angemeldet"}, 401);
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { /* leer */ }
  const aktion = String(b.aktion || "");

  // Gespeicherte Verbindung holen und das Token bei Bedarf erneuern
  async function zugang() {
    const {data} = await db.from("mal_konten").select("*").eq("user_id", uid).maybeSingle();
    if (!data) return null;
    if (new Date(data.laeuft_ab).getTime() - Date.now() < 5 * 60e3) {
      try {
        const t = await tokenHolen({grant_type: "refresh_token", refresh_token: data.refresh_token});
        await db.from("mal_konten").update({...t, aktualisiert: new Date().toISOString()}).eq("user_id", uid);
        return {...data, ...t};
      } catch { await db.from("mal_konten").delete().eq("user_id", uid); return null; }   // Zugang widerrufen → neu verbinden
    }
    return data;
  }
  async function malAbruf(token: string, pfad: string, init: RequestInit = {}) {
    const r = await fetch(MAL + pfad, {...init, headers: {...(init.headers || {}), Authorization: "Bearer " + token}});
    if (r.status === 401) throw new Error("mal_abgelaufen");
    if (r.status === 404) return null;
    if (!r.ok) throw new Error("mal_fehler");
    return r.json();
  }

  try {
    if (aktion === "start") {
      if (!env("MAL_CLIENT_ID")) return antwort(req, {fehler: "nicht_eingerichtet"}, 503);
      return antwort(req, {client_id: env("MAL_CLIENT_ID"), redirect_uri: env("MAL_REDIRECT_URI")});
    }
    if (aktion === "verbinden") {
      const code = String(b.code || ""), verifier = String(b.verifier || "");
      if (!/^[\w.~-]{20,2000}$/.test(code) || !/^[\w.~-]{43,128}$/.test(verifier)) return antwort(req, {fehler: "ungueltig"}, 400);
      const t = await tokenHolen({grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: env("MAL_REDIRECT_URI")});
      const ich = await malAbruf(t.access_token, "/users/@me");
      await db.from("mal_konten").upsert({user_id: uid, ...t, mal_name: ich?.name || "", aktualisiert: new Date().toISOString()});
      return antwort(req, {verbunden: true, name: ich?.name || ""});
    }
    if (aktion === "trennen") {
      await db.from("mal_konten").delete().eq("user_id", uid);
      return antwort(req, {verbunden: false});
    }
    const z = await zugang();
    if (aktion === "status") return antwort(req, z ? {verbunden: true, name: z.mal_name} : {verbunden: false});
    if (!z) return antwort(req, {fehler: "nicht_verbunden"}, 409);

    const art = b.art === "manga" ? "manga" : "anime", A = ART[art], id = Number(b.id);
    if (!Number.isInteger(id) || id <= 0 || id > 1e7) return antwort(req, {fehler: "ungueltig"}, 400);
    const holen = () => malAbruf(z.access_token, `/${art}/${id}?fields=my_list_status,${A.gesamt}`);

    if (aktion === "eintrag") {
      const d = await holen();
      return antwort(req, {eintrag: d?.my_list_status || null, gesamt: d?.[A.gesamt] || 0});
    }
    if (aktion === "aktualisieren") {
      const d = await holen(); if (!d) return antwort(req, {fehler: "nicht_da"}, 404);
      const alt = d.my_list_status || null, gesamt = d[A.gesamt] || 0;
      const form = new URLSearchParams();
      // Status: „geplant“ nur, wenn noch nichts auf MAL steht; „Fertig“ nur bewusst zurückstufen
      const st = typeof b.status === "string" && A.status.includes(b.status) ? b.status : null;
      if (st) {
        const planen = st === A.status[4];
        if (!(planen && alt) && !(alt?.status === "completed" && st !== "completed" && !b.bewusst)) form.set("status", st);
      }
      // Fortschritt: nie weniger als auf MAL (außer bewusst zurückgesetzt)
      if (Number.isInteger(b.n)) {
        let n = Math.max(0, b.n as number); if (gesamt) n = Math.min(n, gesamt);
        const bisher = alt?.[A.zahl] || 0;
        if (n > bisher || (b.bewusst && n !== bisher)) form.set(A.zahl, String(n));
        if (gesamt && n >= gesamt && !form.has("status") && alt?.status !== "completed") form.set("status", "completed");
        if (!alt && !form.has("status")) form.set("status", n > 0 ? A.status[0] : A.status[4]);
      }
      if (Number.isInteger(b.score) && (b.score as number) >= 0 && (b.score as number) <= 10) form.set("score", String(b.score));
      if (![...form.keys()].length) return antwort(req, {eintrag: alt, unveraendert: true});
      const neu = await malAbruf(z.access_token, `/${art}/${id}/my_list_status`, {method: "PATCH",
        headers: {"Content-Type": "application/x-www-form-urlencoded"}, body: form});
      return antwort(req, {eintrag: neu});
    }
    return antwort(req, {fehler: "aktion"}, 400);
  } catch (e) {
    const m = (e as Error).message;
    if (m === "mal_abgelaufen") { await db.from("mal_konten").delete().eq("user_id", uid); return antwort(req, {fehler: "nicht_verbunden"}, 409); }
    return antwort(req, {fehler: m.startsWith("mal_") ? m : "fehler"}, 502);
  }
});
