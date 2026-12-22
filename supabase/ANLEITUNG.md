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
