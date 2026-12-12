# Energiekosten

Web-App für Gas, Strom und Wasser: Zählerstände erfassen, Verbrauch witterungsbereinigt auswerten, Tarife und Angebote vergleichen.

**App:** https://hamburg2026.github.io/Energie/

## Funktionen

- **Dashboard** – Jahreskosten, Arbeitspreis, Zählerstand erfassen mit letzten Ablesungen, Wetter aktuell, Monat und Heizsaison bisher, Verbrauch pro Jahr, Preisentwicklung, Wetter des Jahres, Empfehlungen
- **Verbrauch & Wetter** – Verbrauch pro Jahr, Verbrauch pro Gradtag, Winter- und Sommertemperaturen, alle Ablesezeiträume
- **Tarifcheck** – Kosten deines Tarifs (inkl. angekündigter Preiserhöhungen) gegen erfasste Angebote, mit Wechselschwelle
- **Preisentwicklung** – Arbeits- und Grundpreis über die Zeit, tatsächlich gezahlte Preise laut Rechnungen
- **Wetterhistorie** – Jahre vergleichen (Kurven übereinander oder Balken nebeneinander, monatlich, aufsummiert oder als Tageswerte), Zeitraum von–bis auswerten mit Mittelwerten und Trend, frei zoombarer Zeitverlauf bis auf Tageswerte (Temperatur, Niederschlag, Sonne), Temperaturverlauf, Tiefst-/Höchstwerte, Niederschlag, Sonnenstunden, Frost- und Sommertage, Gradtage je Jahr und Monat im Vergleich zum Mittel
- **Präsentation** – PowerPoint-Datei mit frei wählbaren Inhalten (Verbrauch, Kosten, Tarifvergleich, Wetter) und echten, bearbeitbaren Diagrammen
- **Zähler, Tarife, Rechnungen** – Stammdaten, bei Gas mit Zustandszahl und Brennwert
- **iCloud-Abgleich** – gemeinsame, verschlüsselte Datei `energie-daten.enc.json` in iCloud Drive für alle Geräte; beim Einlesen werden die Daten zusammengeführt (neue Einträge beider Geräte bleiben erhalten, die neuere Änderung gewinnt, Gelöschtes kommt nicht zurück)
- **Datensicherung** – Export als JSON, optional mit Passwort verschlüsselt (AES-256-GCM, PBKDF2 mit 200.000 Runden); gleiches Format wie die Finance-App

## Datenschutz

Alle Daten liegen nur im Browser (localStorage). Im Repository ist kein persönlicher Datensatz. Die App ist mit einem PIN gesperrt und lässt sich als App auf iPad und iPhone installieren (Teilen → Zum Home-Bildschirm).

## Wetterdaten

Für Hamburg sind die Monatswerte der DWD-Station Hamburg-Fuhlsbüttel ab 2016 eingebaut (Mitteltemperatur und Gradtagzahl nach VDI 2067). Neuere Monate und andere Standorte lädt die App über [Bright Sky](https://brightsky.dev), eine freie Schnittstelle zu den Daten des Deutschen Wetterdienstes.

## Entwicklung

```bash
npm install
npm run dev     # lokaler Server
npm test        # Rechenlogik testen
npm run build
```

Jeder Push auf `main` testet, baut und veröffentlicht die App über GitHub Actions auf GitHub Pages.
