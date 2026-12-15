# HelpCam – Arbeitsregeln

- Es gibt genau **ein** Projekt: dieses Repository `eledino-123/helpcam`. Änderungen sind immer **Updates** der bestehenden App, nie ein neues Projekt, neues Repository oder ein neuer Link. HelpCam ist ein eigenes Projekt und gehört nicht zu Song Battle oder Ländle Bus.
- Die App läuft als Web-App (PWA) auf GitHub Pages: https://eledino-123.github.io/helpcam/ und wird auf dem iPhone über „Zum Home-Bildschirm“ installiert. Jeder Push auf `main` veröffentlicht automatisch (`.github/workflows/deploy.yml`). Nach dem Push prüfen, ob der Workflow-Lauf grün ist.
- **Jedes Update mit neuen oder geänderten Funktionen bekommt einen neuen Eintrag oben in `js/changelog.js`** mit der nächsthöheren `version`, Datum und kurzen, verständlichen Punkten auf Deutsch. Die App zeigt ihn beim nächsten Öffnen unter „Was ist neu“ (wer länger weg war, sieht alle Updates seitdem).
- Neue App-Dateien, die offline verfügbar sein sollen, in die `FILES`-Liste in `sw.js` aufnehmen. `VERSION` in `sw.js` wird beim Deployment automatisch gesetzt, nicht von Hand ändern. Dateien unter `vendor/` und `models/` liegen im Cache `ASSETS` (einmal geladen, dann offline). Wenn sich dort etwas ändert, den Namen `ASSETS` hochzählen (`assets-v2`).
- Der Benutzer möchte, dass alles selbstständig erledigt wird (Code, Tests, Push, Deployment prüfen). Nur nachfragen, wenn etwas wirklich nur der Benutzer tun kann.
- Sprache in der App und in Commit-Nachrichten: Deutsch.
- Vor dem Push testen: Playwright mit Fake-Kamera (`--use-fake-device-for-media-stream --use-file-for-fake-video-capture=bild.y4m`), Kamera-Erlaubnis im Kontext gewähren. Die Claude-API im Test mocken (`api.anthropic.com` abfangen).

## Aufbau
- `js/app.js`: Router (`#/kamera`, `#/galerie`, `#/foto/<id>`, `#/einstellungen`), Kamera, Scan-Ablauf, Editor-Fenster, Galerie, Einstellungen, „Was ist neu“.
- Scan-Ablauf (wie im Vorbild-Video): ✦ → „Halte still“ → Countdown 3-2-1 „Suche dein Foto“ → gelber Rahmen mit Motiv-Name → „Bewege dein Handy nach …“ → „Zentriert – wird eingerahmt“ → digitaler Zoom auf den Rahmen → grüner Punkt + Tipp → Foto → „Foto wird entwickelt“ → Editor (Looks, Anpassen, Effekte, Rahmen) → Galerie mit „Was ich sehe / was ich aufnehme“.
- `js/scout.js`: Motivsuche. Mit Anthropic-API-Key (Einstellungen, bleibt im localStorage) fragt sie Claude (`claude-opus-5-5`, effort low, JSON-Schema, Server-Fallback). Ohne Key oder bei Fehler: App-Scout = MediaPipe-Objekterkennung (`models/efficientdet_lite0.tflite`, `vendor/mediapipe/`) + eigene Bildanalyse (Details, Drittel-Regel, nichts anschneiden).
- KI-Key: `js/config.js` (`BUILTIN_KEY`) ist im Repo immer leer. Beim Deployment schreibt der Workflow den Key aus dem GitHub-Secret `HELPCAM_ANTHROPIC_KEY` hinein (falls gesetzt). Den Key nie ins Repository schreiben. Ein selbst eingetragener Key in den Einstellungen hat Vorrang.
- Wasserwaage: `devicemotion` (Schwerkraft, geglättet), Ersatz `deviceorientation`. iOS-Erlaubnis nur nach `click`/`touchend`. Handy flach/nach oben → Libelle statt Linie.
- `js/tracker.js`: hält den Rahmen per Block-Matching auf dem Motiv, während sich das Handy bewegt.
- `js/editor.js`: Looks/Anpassen/Effekte/Rahmen per Pixel-Rechnung (kein Canvas-`filter`, weil Safari das nicht zuverlässig kann).
- `js/store.js`: Fotos in IndexedDB, nur auf dem Gerät. In die iPhone-Fotos kommt ein Bild über das Teilen-Menü („Bild sichern“).
- Zoom: 0,5× schaltet auf die Ultraweitwinkel-Kamera (falls der Browser sie anbietet), alles andere ist digitaler Zoom auf den Sucher.
