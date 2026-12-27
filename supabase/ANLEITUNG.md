# Accounts einrichten (einmalig, ca. 15 Minuten)

Solange die Schritte nicht erledigt sind, ist der Account-Bereich auf der Seite einfach unsichtbar – alles andere läuft wie bisher.

## 1. Supabase-Projekt anlegen
1. Auf https://supabase.com mit GitHub anmelden → **New project**.
2. Name z. B. `babachu38`, Region **Frankfurt (eu-central-1)**, ein Datenbank-Passwort erzeugen lassen (brauchst du für die Seite nicht).
3. Warten, bis das Projekt bereit ist.

## 2. Datenbank einrichten
1. Links **SQL Editor** → **New query**.
2. Den kompletten Inhalt von `supabase/einrichtung.sql` einfügen → **Run**. Es sollte „Success. No rows returned“ kommen.

## 3. Discord-App anlegen
1. https://discord.com/developers/applications → **New Application**, Name z. B. `Babachu38`.
2. Links **OAuth2**: **Client ID** kopieren, bei **Client Secret** auf **Reset Secret** und das Secret kopieren.
3. Bei **Redirects** → **Add Redirect** eintragen:
   `https://DEIN-PROJEKT.supabase.co/auth/v1/callback`
   (die genaue Adresse steht in Supabase im nächsten Schritt unter „Callback URL“).

## 4. Discord in Supabase einschalten
1. Supabase → **Authentication** → **Sign In / Providers** (bzw. **Providers**) → **Discord**.
2. Einschalten, Client ID und Client Secret einfügen → **Save**.
3. **Authentication** → **URL Configuration**:
   - **Site URL**: `https://babachu38.github.io`
   - **Redirect URLs** → **Add URL**: `https://babachu38.github.io/**`

## 5. Adresse und Schlüssel in die Seite eintragen
1. Supabase → **Project Settings** → **API** (bzw. **Data API** und **API Keys**).
2. In `js/konto.js` ganz oben eintragen:
   ```js
   const KONTO_URL = "https://DEIN-PROJEKT.supabase.co";
   const KONTO_KEY = "der anon public Key (eyJ…) oder der Publishable Key (sb_publishable_…)";
   ```
3. Hochladen – fertig.

**Wichtig:** Nur der *anon/public* bzw. *publishable* Key gehört in die Seite – der ist öffentlich gedacht.
Den **service_role**/**secret** Key und das Discord **Client Secret** niemals in die Seite oder irgendwohin sonst kopieren.

## Falls „Spieler online“ leer bleibt
Die Liste nutzt Supabase **Realtime**. Steht bei dir dort niemand, obwohl jemand angemeldet ist:
Supabase → **Realtime** → **Settings** → „Allow public access“ einschalten (falls es diese Einstellung gibt).

## Update der Datenbank
Wenn sich `einrichtung.sql` ändert, einfach den neuen Inhalt noch einmal im SQL Editor ausführen. Daten bleiben erhalten.

## Gut zu wissen
- Kostenlos bis 50.000 aktive Nutzer im Monat.
- Kostenlose Projekte werden pausiert, wenn eine Woche lang niemand die Datenbank benutzt. Dann im Supabase-Dashboard auf **Resume project** klicken – alle Daten sind noch da.
- Accounts können im Bereich **Gacha → Account** jederzeit komplett gelöscht werden.

## Update Dezember 2026: weltweite Bestenliste fürs Volvo-Taxi
`einrichtung.sql` enthält jetzt am Ende die Tabelle `taxi_rekorde` und drei Funktionen (`taxi_rekorde_melden`, `taxi_rangliste`, `taxi_uebersicht`).
Einfach den kompletten neuen Inhalt von `einrichtung.sql` noch einmal im **SQL Editor** ausführen – bestehende Daten bleiben erhalten.
Bis das passiert ist, zeigt die Bestenliste im Taxi nur „konnte nicht geladen werden“ und deine eigenen Rekorde.


## Update Dezember 2026 (2): Online-Spieler und Bossrush
- **Bossrush in der Bestenliste:** Die drei Taxi-Funktionen kennen jetzt die Kategorie `kampf:bossrush` (Bestzeit, kleiner ist besser). Dafür `einrichtung.sql` noch einmal komplett im **SQL Editor** ausführen.
- **Online in Freier Fahrt und Straßenkampf:** braucht nichts Neues in der Datenbank. Wer gerade da ist, läuft über Supabase Realtime (Kanal `taxi-welt`, Presence). Die Positionen gehen direkt von Browser zu Browser (PeerJS/WebRTC) und zählen deshalb nicht gegen das Supabase-Kontingent. Nur wenn eine direkte Verbindung nicht klappt (strenge Firewall), springt Supabase Broadcast mit höchstens 4 Nachrichten pro Sekunde ein.
- Kostenloses Supabase-Kontingent: 200 gleichzeitige Verbindungen und 2 Millionen Realtime-Nachrichten im Monat – für die Seite mehr als genug.

## Update Dezember 2026 (3): Animanga ↔ MyAnimeList
Was du im Animanga-Tab einträgst (Status, Folge/Kapitel, Bewertung), landet automatisch in deiner MyAnimeList.
MyAnimeList lässt das nur über die offizielle MAL-API mit deiner Anmeldung zu, und diese API kann nicht direkt aus dem Browser
aufgerufen werden. Deshalb läuft das über eine kleine **Edge Function** in deinem Supabase-Projekt. Einmalig einrichten:

### 1. App bei MyAnimeList anlegen
1. Auf https://myanimelist.net/apiconfig einloggen → **Create ID**.
2. Ausfüllen:
   - **App Type:** `web`
   - **App Redirect URL:** `https://babachu38.github.io/mal.html`
   - **Homepage URL:** `https://babachu38.github.io/`
   - Name/Beschreibung/Firma: frei (z. B. „Babachu Animanga“, „privat“)
3. Speichern. Du bekommst eine **Client ID** und ein **Client Secret**.
   Das Client Secret ist geheim: nur in Supabase eintragen (Schritt 3), **nie** in Dateien der Seite, in Discord oder in einen Chat.

### 2. Tabelle anlegen
`einrichtung.sql` noch einmal komplett im **SQL Editor** ausführen. Neu ist am Ende die Tabelle `mal_konten`
(dort liegen die MAL-Zugänge, nur für die Funktion lesbar – kein Nutzer und kein Gast kommt da ran).

### 3. Edge Function „mal“ anlegen
1. Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Name: `mal` (genau so).
3. Den kompletten Inhalt von `supabase/functions/mal/index.ts` hineinkopieren → **Deploy**.
4. „Verify JWT“ (bzw. „Enforce JWT verification“) **eingeschaltet** lassen.
5. Supabase → **Edge Functions** → **Secrets** (bzw. Project Settings → Edge Functions) → drei Secrets anlegen:
   - `MAL_CLIENT_ID` = deine Client ID
   - `MAL_CLIENT_SECRET` = dein Client Secret
   - `MAL_REDIRECT_URI` = `https://babachu38.github.io/mal.html`
   (`SUPABASE_URL` und `SUPABASE_SERVICE_ROLE_KEY` stellt Supabase der Funktion automatisch bereit – nichts eintragen.)

### 4. Verbinden
Auf der Seite mit deinem Konto anmelden → Animanga-Tab → **🔗 Mit MyAnimeList verbinden** → bei MAL „Allow“.
Danach steht oben „🔗 MAL: Babachu“.

### Regeln, damit auf MAL nichts kaputtgeht
- Fortschritt wird auf MAL **nie verringert**, außer du stellst ihn bewusst zurück (−-Knopf oder Zahl im Feld).
- „Fertig“ auf MAL wird nicht still zurückgestuft; nur wenn du den Status in der Detailansicht bewusst änderst.
- „Plan to Watch/Read“ wird nur gesetzt, wenn die Serie noch gar nicht auf deiner MAL-Liste steht.
- **Entfernen** aus dem Regal löscht auf MAL **nichts**.
- In der Detailansicht siehst du, was auf MAL steht, und kannst es mit „Von MAL übernehmen“ in dein Regal holen.
- Notizen bleiben privat auf der Seite und gehen nicht an MAL.
- „Trennen“ im Animanga-Tab löscht deinen MAL-Zugang aus Supabase. Zusätzlich kannst du die App auf MAL unter
  Account Settings → API widerrufen.
