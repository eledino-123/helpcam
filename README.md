# HelpCam

Kamera-App als Web-App (PWA), die dein bestes Foto findet: Tippe auf ✦, halte kurz still, und HelpCam markiert den schönsten Bildausschnitt. Dann zeigt sie dir, wohin du das Handy bewegen musst, zoomt selbst passend rein und gibt dir einen Tipp zum Licht.

**Live:** https://eledino-123.github.io/helpcam/ – in Safari öffnen → Teilen → „Zum Home-Bildschirm“.

## Funktionen
- **Finde dein Foto (✦)**: Scan mit Countdown, gelber Rahmen mit Motiv-Name, Live-Hinweise („Bewege dein Handy nach rechts“), automatisches Einrahmen und Zoom, grüner Punkt und Profi-Tipp.
- **Wasserwaage** in der Mitte (gelb, wenn gerade), **Raster**, **Seitenverhältnis** 3:4, 4:5, 1:1, 9:16, **Zoom** 0,5× (wenn verfügbar), 1×, 2×, 5× und Zwei-Finger-Zoom, Front-/Rückkamera, Blitz (wo der Browser es kann).
- **Editor**: 10 Looks, Anpassen (Belichtung, Kontrast, Sättigung, Wärme, Lichter, Schatten), Effekte (Vignette, Körnung, Glühen, Lichtleck), Rahmen (Weiß, Breit, Polaroid, Schwarz), Rückgängig/Wiederholen.
- **Galerie**: Fotos bleiben nur auf dem Gerät. Pro Foto „Was ich sehe / was ich aufnehme“, Teilen, Instagram, in Fotos sichern, nochmal bearbeiten.
- **KI-Motivsuche (optional)**: Mit einem Anthropic-API-Key unter *Einstellungen* erkennt Claude das Motiv und wählt den Ausschnitt. Ohne Key läuft alles offline mit der eingebauten Objekterkennung.
- **Was ist neu** nach jedem Update, Offline-Betrieb, automatische Updates.

## Technik
Reines HTML/CSS/JavaScript ohne Build-Schritt. MediaPipe Tasks Vision (Apache 2.0) und das EfficientDet-Lite0-Modell liegen im Repository, damit die Erkennung offline läuft.
