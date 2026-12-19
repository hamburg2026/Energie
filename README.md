# Energiekosten

Web-App für Gas, Strom und Wasser: Zählerstände erfassen, Verbrauch witterungsbereinigt auswerten, Tarife und Angebote vergleichen.

**App:** https://hamburg2026.github.io/Energie/

## Funktionen

- **Dashboard** – Jahreskosten, Arbeitspreis, Zählerstand erfassen mit letzten Ablesungen, Wetter aktuell, Monat und Heizsaison bisher, Verbrauch pro Jahr, Preisentwicklung, Wetter des Jahres, Empfehlungen
- **Verbrauch & Wetter** – Verbrauch pro Jahr, Verbrauch pro Gradtag, Winter- und Sommertemperaturen, alle Ablesezeiträume
- **Tarifcheck** – Kosten deines Tarifs (inkl. angekündigter Preiserhöhungen) gegen erfasste Angebote, mit Wechselschwelle
- **Preisentwicklung** – Arbeits- und Grundpreis über die Zeit, tatsächlich gezahlte Preise laut Rechnungen
- **Wetterhistorie** – Jahre vergleichen (Kurven übereinander oder Balken nebeneinander, monatlich, aufsummiert oder als Tageswerte), Zeitraum von–bis auswerten mit Mittelwerten und Trend, frei zoombarer Zeitverlauf bis auf Tageswerte (Temperatur, Niederschlag, Sonne), Temperaturverlauf, Tiefst-/Höchstwerte, Niederschlag, Sonnenstunden, Frost- und Sommertage, Gradtage je Jahr und Monat im Vergleich zum Mittel
- **Heizungsanlage** – Screenshots der Seite „Gerätestatus“ aus der Heizungs-App einlesen (mehrere auf einmal); die Werte (Kessel-, Vorlauf-, Abgas- und Warmwassertemperatur, Brennerstunden und -starts, Modulation, Pumpen) werden per Texterkennung direkt im Gerät erkannt, vor dem Speichern geprüft und mit der Außentemperatur zum Zeitpunkt ergänzt. Auswertung: Laufzeit pro Brennerstart, Brennerlaufzeit pro Tag, Temperaturverläufe, Heizkurve (Vorlauf über Außentemperatur), Hinweise, CSV-Export. Alternativ ruft die App die Werte direkt über die offizielle Viessmann-Schnittstelle ab (Developer Portal, Basic-Tarif, Anmeldung per OAuth mit PKCE, nur Leserechte „IoT“); alle gelieferten Werte werden zusätzlich als Rohdaten gespeichert. Der Zugangsschlüssel bleibt auf dem Gerät und wird weder abgeglichen noch gesichert. Dazu: animiertes Anlagenschema mit aktuellem Zustand, Heizkennlinie nach Viessmann-Formel mit Messpunkten und „Was wäre, wenn“-Reglern, Energiesignatur (Brennerstunden pro Tag über Außentemperatur mit Heizgrenze) und mittlere Brennerleistung aus den Gas-Ablesungen. Ein durchsuchbares Glossar „Begriffe erklärt“ erklärt jeden Messwert, jede Einstellung und die Fachbegriffe der Auswertung, jeweils mit dem letzten eigenen Wert. Bereich „Mein Haus“: Hausprofil und Anlagendaten zum Ausfüllen (Baujahr, Dach, Wand, Fenster, Kessel, Brenner, Speicher, Pumpen, Wartung …), Problemräume, Maßnahmen-Checkliste mit Vorschlägen passend zum Profil und ein Feld für Erkenntnisse; die Auswertung berücksichtigt das Profil. Die Angaben liegen nur in den App-Daten (Datensicherung, iCloud-Abgleich) und lassen sich als Datei exportieren und importieren
- **Präsentation** – PowerPoint-Datei mit frei wählbaren Inhalten (Verbrauch, Kosten, Tarifvergleich, Wetter, Heizungsanlage mit Anlagendaten, Brennerbetrieb, Temperaturverlauf, Heizkurve, Hinweisen und Maßnahmen), Kapitelfolien und echten, bearbeitbaren Diagrammen
- **Zähler, Tarife, Rechnungen** – Stammdaten, bei Gas mit Zustandszahl und Brennwert
- **iCloud-Abgleich** – gemeinsame, verschlüsselte Datei `energie-daten.enc.json` in iCloud Drive für alle Geräte; beim Einlesen werden die Daten zusammengeführt (neue Einträge beider Geräte bleiben erhalten, die neuere Änderung gewinnt, Gelöschtes kommt nicht zurück)
- **Datensicherung** – Export als JSON, optional mit Passwort verschlüsselt (AES-256-GCM, PBKDF2 mit 200.000 Runden); gleiches Format wie die Finance-App

## Datenschutz

Alle Daten liegen nur im Browser (localStorage). Im Repository ist kein persönlicher Datensatz. Die App ist mit einem PIN gesperrt und lässt sich als App auf iPad und iPhone installieren (Teilen → Zum Home-Bildschirm).

## Wetterdaten

Für Hamburg sind die Monatswerte der DWD-Station Hamburg-Fuhlsbüttel ab 2016 eingebaut (Mitteltemperatur und Gradtagzahl nach VDI 2067). Neuere Monate und andere Standorte lädt die App über [Bright Sky](https://brightsky.dev), eine freie Schnittstelle zu den Daten des Deutschen Wetterdienstes.

## Texterkennung

Die Screenshots werden mit [Tesseract.js](https://github.com/naptha/tesseract.js) im Browser gelesen. Programm und deutsche Sprachdaten (einige MB) lädt die App beim ersten Einlesen von jsDelivr und speichert sie für die Offline-Nutzung; die Bilder selbst verlassen das Gerät nicht.

## Entwicklung

```bash
npm install
npm run dev     # lokaler Server
npm test        # Rechenlogik testen
npm run build
```

Jeder Push auf `main` testet, baut und veröffentlicht die App über GitHub Actions auf GitHub Pages.
