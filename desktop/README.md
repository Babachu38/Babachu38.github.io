# Babachu Desktop (Tauri)

Die Desktop-App lädt https://babachu38.github.io in einem eigenen Fenster. Updates der Seite sind deshalb sofort in der App –
neu bauen muss man die App nur, wenn sich etwas an diesem Ordner ändert.

**Extras gegenüber dem Browser**
- Symbol in der Taskleiste: Fenster schließen = App läuft im Hintergrund weiter (Beenden über Rechtsklick aufs Symbol)
- Benachrichtigungen vom System bei Spieleanfragen, auch wenn das Fenster zu ist
- „Beim Anmelden starten“ (im Menü am Taskleisten-Symbol)
- Strg+Umschalt+B holt die App jederzeit nach vorne
- Externe Links öffnen sich im normalen Browser

**Neues Release bauen**
1. Version in `src-tauri/tauri.conf.json` und `src-tauri/Cargo.toml` hochzählen (z. B. 1.0.0 → 1.0.1)
2. Auf GitHub: Actions → „Desktop-App bauen“ → „Run workflow“
3. Nach ca. 15 Minuten liegen die Installer unter „Releases“

**Lokal bauen** (braucht Node.js und Rust): `npm install` und dann `npm run tauri build`
