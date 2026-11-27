# Vergissmeinnicht (Reise-App)

- Reines HTML/CSS/JS, keine CDNs, relative Pfade, Deutsch. Keine Konten; Daten in localStorage (`vergissmeinnicht.v1`).
- `logic.js` (Vorschläge, Diktat, Wetter-Kurzfassung, Kalender) ist ohne Oberfläche testbar:
  `/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc logic.js tools/test.js`
- Bei Änderungen: `VERSION` in `sw.js` erhöhen, `NEWS_ID`/`NEWS` in `news.js` ersetzen, direkt auf `main` pushen.
- Öffentliches Repo: keine persönlichen Daten oder Ausrüstungslisten ins Repo.
- Kann später mit anderen Apps zu einer zusammengeführt werden (Julius, 27.11.2026, ab etwa 15 Apps).
