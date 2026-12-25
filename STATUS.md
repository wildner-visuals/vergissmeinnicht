## 25.12.2026: Optik-Prüfrunde (vergissmeinnicht-v60)
- Offene Fenster liegen jetzt über den Knöpfen „Support“ und „Code/Account“. Warum: die Knöpfe lagen oben auf dem geöffneten Formular.
- Geprüft am Mac in Handybreite ohne Netz. Nicht geprüft: iPhone, angemeldet mit echten Daten.

## 24.12.2026: Fehlerbehebung (vergissmeinnicht-v59)
- Tagesausflug fragt am Vorabend nicht mehr nach der Rückreise. „Nur zeigen, was noch fehlt“ bleibt abschaltbar. „Zurück“ beim Wetterladen legt keine Reise an. „0 Socken“ ergibt 1. Text zum Speicherort berichtigt. Warum: Fehler aus der Code-Durchsicht.
- Geprüft am Mac mit erfundenen Daten, nicht am iPhone.

## 22.12.2026 abends: Lebender Hintergrund
- Neu: `szene.js` (gemeinsamer Baustein aus `_gemeinsam`), Motiv: Papierflieger auf Reiserouten. Warum: Julius wollte alle Apps und Websites schöner, mit Animation im Hintergrund; jede soll ein eigenes, passendes Motiv haben.
- 30 Bilder pro Sekunde, Pause beim Scrollen und im Hintergrund, Standbild bei „Bewegung reduzieren“. Warum: Akku und Lesbarkeit.
- Grauer Schleier am Tor entfernt.
- Geprüft am Mac (headless, hell und dunkel, erfundene Daten). Nicht geprüft: iPhone, Akkuverbrauch, angemeldete Ansicht mit echten Daten.

# Stand 17.12.2026 (Kopfzeile war 27.11.2026, korrigiert beim Aufräum-Check 20.12.2026)

Version 2 online (Gruppen, Angeln, Abenteuer-Design), Julius testet.

## Drin
- Reise mit Ziel, Zeitraum, Urlaubsarten, Anreise, Extras; Vorschläge nach Wetter, Dauer und Art
- Wetter: bis 16 Tage Vorhersage, sonst Schnitt der letzten 3 Jahre
- Große Gruppen, verschiebbar, eigene Gruppen möglich
- Liste und Koffer-Ansicht, Diktat/Tippen, Stammsachen, Rückreise-Check, Kalender-Erinnerung, Sicherung
- Alltagslisten (Version 39, 15.12.2026): fertige Vorlagen (Schule, Arbeit, Einkaufen, Tagesausflug, Sport), eigene Listen, dauerhaft gespeichert, abhaken und Haken zurücksetzen; Jahreszeit-Vorschläge (Winter, Frühling, Sommer, Herbst) mit einem Tipp übernehmen

## Bekannte Grenzen
- Keine Audio-Aufnahme mit Transkription (bräuchte einen Server); Diktat live bzw. über die iPhone-Tastatur
- Keine Push-Nachricht; Erinnerung über Kalendereintrag und Hinweis in der App
- Wird eine Urlaubsart abgewählt, bleiben deren Sachen auf der Liste
- Auf echtem iPhone ungetestet: Ziehen der Gruppen, Diktier-Knopf, Kalendereintrag, Export

## Optik-Runde 2, 17.12.2026 (v43)
- Dunkelmodus: Titelbild zeigt Mond und Sterne statt hellem Sonnenuntergang, gewählte Umschalter heben sich ab, Kofferrand heller. Warum: Das helle Bild blendete, „gewählt“ war dunkler als „nicht gewählt“. Tagsüber bleiben Farben, Bild und Symbol gleich, weil sie Julius gefallen.
- Liste / Koffer-Ansicht leiser als Packen / Rückreise. Warum: Zwei gleiche Leisten übereinander waren nicht zu unterscheiden.
- Stift und Kreuz als klare Strich-Symbole, Auswahlfelder mit eigenem Pfeil, Wettertage über die volle Breite, Abstand vor Listen, Trennstriche in der Koffer-Ansicht.
- Neuigkeiten-Fenster wie die übrigen Fenster, Statusleiste (theme-color) passend zu hell und dunkel.
- Offen: auf echtem iPhone ansehen.

## 21.12.2026 Feinschliff-Durchgang
- Knöpfe reagieren beim Antippen, sauberere Überschriften, sichtbarer Tastaturfokus; wo vorhanden: Support/Account scrollen mit statt zu verdecken, Anmelde-Tor in App-Farbe mit Symbol. Warum: Julius wollte alle Apps schöner und feiner. Geprüft: Mac (headless, erfundene Daten), nicht am iPhone.

## 22.12.2026, tiefe Prüfung (v53)
- Behoben: Export und Import verloren Reise-Notiz und Haus-Check; unvollständige Reisen im Speicher ließen die Seite leer.
- Ergänzt: „✓ alle“ je Gruppe (mit Rückgängig); Hinweis auf offenen Haus-Check auf der Startseite am Tag vor der Abreise. Warum: weniger Tippen, nichts zu Hause vergessen.
- Offen: nicht am iPhone getestet; Wetterabruf im Test gesperrt.
