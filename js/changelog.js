// „Was ist neu“: Neueste Version oben.
// REGEL: Jedes Update mit neuen/geänderten Funktionen bekommt einen NEUEN Eintrag mit höherer `version`.
// Die App zeigt beim nächsten Öffnen alle Einträge, die man noch nicht gesehen hat
// (und den obersten nochmals, falls sein Inhalt nachträglich geändert wurde).
// icon: sparkle | camera | frame | move | edit | gallery | share | level | ai | star

export const CHANGELOG = [
  {
    version: 2,
    date: '2026-12-15',
    title: 'Wasserwaage & schärfere Fotos',
    items: [
      ['level', 'Wasserwaage repariert', 'Sie nutzt jetzt direkt den Bewegungssensor: ruhig, genau und mit kurzem Tippen, wenn das Handy gerade ist. Am iPhone fragt sie beim ersten Tippen nach „Bewegung & Ausrichtung“ – bitte erlauben.'],
      ['level', 'Libelle für oben & unten', 'Fotografierst du nach oben in den Himmel oder von oben aufs Essen, erscheint ein Kreis mit Punkt. Gelb = perfekt.'],
      ['camera', 'Höchste Auflösung', 'HelpCam holt sich die höchste Auflösung, die dein Handy im Browser hergibt, und nutzt beim Reinzoomen – wo möglich – den echten Kamera-Zoom statt eines Ausschnitts. Unter Einstellungen siehst du die Auflösung.'],
      ['ai', 'KI schon eingebaut', 'Die Motivsuche mit Claude kann jetzt direkt eingebaut sein – ganz ohne Key eintippen.'],
    ],
  },
  {
    version: 1,
    date: '2026-12-15',
    title: 'Der erste Prototyp',
    items: [
      ['sparkle', 'Finde dein Foto', 'Tippe auf ✦, halte kurz still – HelpCam sucht den schönsten Ausschnitt und markiert ihn gelb.'],
      ['move', 'Live-Anleitung', '„Bewege dein Handy nach rechts“: Der Rahmen bleibt auf dem Motiv, bis alles passt. Dann zoomt die App selbst rein.'],
      ['edit', 'Looks & Rahmen', 'Nach dem Foto: 10 Looks, Anpassen, Effekte und Rahmen – mit Rückgängig.'],
      ['gallery', 'Was ich sehe / was ich aufnehme', 'In der Galerie siehst du zu jedem Foto, was die App aus der Szene gemacht hat.'],
    ],
  },
];

export const WELCOME = {
  title: 'Willkommen bei HelpCam',
  items: [
    ['sparkle', 'Tippe auf ✦', 'HelpCam scannt die Szene und findet den besten Bildausschnitt für dich.'],
    ['move', 'Folge den Hinweisen', 'Bewege das Handy, bis der gelbe Rahmen in der Mitte ist – den Rest macht die App.'],
    ['level', 'Immer gerade', 'Die Linie in der Mitte zeigt dir, ob das Handy waagrecht ist. Gelb = perfekt.'],
    ['ai', 'Noch schlauer mit KI', 'Unter Einstellungen kannst du einen Claude-Key eintragen – dann erkennt die KI dein Motiv.'],
  ],
};
