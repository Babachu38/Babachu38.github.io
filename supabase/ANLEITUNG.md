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

## Update Dezember 2026 (3): Memo Awards
- Im **SQL Editor** eine neue Abfrage öffnen, den kompletten Inhalt von `supabase/awards.sql` einfügen und auf **Run** klicken. Bestehende Daten bleiben erhalten. (Der gleiche Teil steht auch am Ende von `einrichtung.sql`.)
- Die Nominierten stehen in `awards.json` im Hauptordner.
- Die Abstimmung endet am 3. Januar 2027 um 23:59 Uhr, danach zeigt die Seite die Gewinner. Ende ändern: `update public.award_jahre set ende = '2027-01-10 20:00 Europe/Berlin' where jahr = 2026;`
- Bilder für YouTuber und Artists legst du selbst in den Ordner `awards/` (siehe `awards/LIESMICH.txt`).
- **Neu:** Bei „Zitat“ und „Babachu-Karte“ sind bis zu 3 Stimmen erlaubt. Dafür `supabase/awards.sql` noch einmal komplett ausführen. Vorhandene Stimmen bleiben erhalten.
