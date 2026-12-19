// Glossar zur Seite „Heizungsanlage“: erklärt jeden Messwert und jede Einstellung
// aus dem Gerätestatus sowie die Fachbegriffe der Auswertung.
// `field` verweist auf die id in BOILER_FIELDS (boiler.js), damit der aktuelle Wert angezeigt werden kann.

export const GLOSSARY_GROUPS = ['Temperaturen', 'Brenner', 'Pumpen', 'Einstellungen', 'Fachbegriffe']

export const GLOSSARY = [
  // Temperaturen
  { id: 'aussenWetter', group: 'Temperaturen', term: 'Außentemperatur (Wetter)', source: 'outside',
    text: 'Außentemperatur vom Wetterdienst (DWD über Bright Sky) zum Zeitpunkt des Eintrags, nicht vom eigenen Fühler.',
    tip: 'Nur zum Vergleich – die Heizung regelt nach ihrem eigenen Außenfühler.' },
  { id: 'aussen24', group: 'Temperaturen', term: 'Außen 24h-Mittel', source: 'outside24',
    text: 'Durchschnitt der Außentemperatur über die letzten 24 Stunden.',
    tip: 'Glättet kurze Schwankungen und zeigt, wie viel Heizwärme das Haus gerade wirklich braucht.' },
  { id: 'aussenTemp', field: 'aussenTemp', group: 'Temperaturen', term: 'Außentemperatur',
    text: 'Messwert des Außenfühlers am Haus. Danach berechnet die Regelung über die Heizkurve den Kessel-Soll.',
    tip: 'Liegt oft 0,5–1 K über dem Wetterwert (Sonne, Hauswand). Große, dauerhafte Abweichungen deuten auf einen ungünstig platzierten Fühler.' },
  { id: 'kesselTemp', field: 'kesselTemp', group: 'Temperaturen', term: 'Kesseltemperatur',
    text: 'Ist-Temperatur des Wassers im Kessel.',
    tip: 'Sollte nahe am Kessel-Soll liegen.' },
  { id: 'vorlauf', field: 'vorlauf', group: 'Temperaturen', term: 'Vorlauftemperatur',
    text: 'Temperatur des Wassers, das zu den Heizkörpern fließt.',
    tip: 'Ohne Mischer (direkter Heizkreis) ist sie gleich der Kesseltemperatur.' },
  { id: 'ruecklauf', field: 'ruecklauf', group: 'Temperaturen', term: 'Rücklauftemperatur',
    text: 'Temperatur des Wassers, das abgekühlt von den Heizkörpern zurückkommt.',
    tip: 'Je niedriger, desto besser kondensiert ein Brennwertkessel – ideal unter etwa 50 °C.' },
  { id: 'abgasTemp', field: 'abgasTemp', group: 'Temperaturen', term: 'Abgastemperatur',
    text: 'Temperatur der Abgase am Kesselausgang.',
    tip: 'Niedrig ist gut: Es geht wenig Wärme durch den Schornstein verloren. Liegt meist wenige Grad über dem Rücklauf; unter etwa 55 °C kondensiert der Kessel.' },
  { id: 'warmwasser', field: 'warmwasser', group: 'Temperaturen', term: 'Warmwassertemperatur',
    text: 'Ist-Temperatur im Warmwasserspeicher.',
    tip: 'Sinkt durch Zapfen und Zirkulation. Fällt sie um die Hysterese unter den Warmwasser-Soll, wird nachgeladen.' },

  // Brenner
  { id: 'brenner', field: 'brenner', group: 'Brenner', term: 'Brennerstatus',
    text: 'Zeigt, ob die Flamme gerade brennt (EIN) oder nicht (AUS).' },
  { id: 'brennerStunden', field: 'brennerStunden', group: 'Brenner', term: 'Brennerbetriebsstunden',
    text: 'Gesamtzahl der Stunden, die der Brenner seit Einbau gelaufen ist.',
    tip: 'Steigt der Zähler so schnell wie die Uhr, läuft der Brenner durch.' },
  { id: 'brennerStarts', field: 'brennerStarts', group: 'Brenner', term: 'Brennerstarts',
    text: 'Wie oft der Brenner seit Einbau gezündet hat.',
    tip: 'Wenige Starts sind gut. Viele Starts in kurzer Zeit (Takten) bedeuten Verschleiß und Mehrverbrauch. Faustwert: mehr als eine Stunde Laufzeit pro Start ist gut.' },
  { id: 'modulation', field: 'modulation', group: 'Brenner', term: 'Modulation',
    text: 'Mit wie viel Prozent seiner Höchstleistung der Brenner gerade arbeitet.',
    tip: 'Ein Brennwertkessel arbeitet im Teillastbereich, etwa 20–60 %, am effizientesten.' },

  // Pumpen
  { id: 'internePumpe', field: 'internePumpe', group: 'Pumpen', term: 'Interne Pumpe',
    text: 'Pumpe im Kessel, die das Wasser durch den Wärmetauscher bewegt.',
    tip: 'Läuft, solange der Kessel Wärme abgibt.' },
  { id: 'heizkreispumpe', field: 'heizkreispumpe', group: 'Pumpen', term: 'Heizkreispumpe',
    text: 'Pumpt das Heizwasser durch die Heizkörper im Haus.',
    tip: 'Läuft in der Heizzeit dauerhaft; nachts oder im Sommer kann sie abschalten.' },
  { id: 'speicherladepumpe', field: 'speicherladepumpe', group: 'Pumpen', term: 'Speicherladepumpe',
    text: 'Pumpt heißes Kesselwasser durch den Warmwasserspeicher, um ihn aufzuheizen.',
    tip: 'Läuft nur, wenn Warmwasser nachgeladen wird.' },
  { id: 'zirkulation', field: 'zirkulation', group: 'Pumpen', term: 'Zirkulationspumpe',
    text: 'Lässt warmes Wasser ständig durch die Leitungen kreisen, damit es am Hahn sofort warm kommt.',
    tip: 'Kostet Wärme und Strom. Ein Zeitprogramm nur zu den üblichen Zapfzeiten spart Energie.' },

  // Einstellungen
  { id: 'heizkurve', group: 'Einstellungen', term: 'Heizkurve',
    text: 'Regel, wie warm das Heizwasser bei welcher Außentemperatur sein soll: je kälter draußen, desto wärmer der Vorlauf.',
    tip: 'Wird über Neigung und Niveau eingestellt.' },
  { id: 'kurveNeigung', field: 'kurveNeigung', group: 'Einstellungen', term: 'Heizkurve Neigung',
    text: 'Wie stark der Vorlauf steigt, wenn es draußen kälter wird. Hohe Werte bedeuten eine steile Kurve.',
    tip: 'Unsanierte Altbauten brauchen meist 1,4–1,8, gut gedämmte Häuser 0,6–1,2. Ist es nur bei Frost zu kühl oder zu warm, die Neigung in kleinen Schritten (0,1) ändern.' },
  { id: 'kurveNiveau', field: 'kurveNiveau', group: 'Einstellungen', term: 'Heizkurve Niveau',
    text: 'Verschiebt die ganze Kurve nach oben oder unten, bei jeder Außentemperatur um gleich viel.',
    tip: 'Ist es bei jedem Wetter etwas zu kühl oder zu warm, das Niveau ändern statt der Neigung.' },
  { id: 'raumSoll', field: 'raumSoll', group: 'Einstellungen', term: 'Raum-Soll normal',
    text: 'Gewünschte Raumtemperatur in der Heizzeit. Verschiebt die Heizkurve mit.',
    tip: 'Jedes Grad weniger spart grob 6 % Heizenergie.' },
  { id: 'raumSollReduziert', field: 'raumSollReduziert', group: 'Einstellungen', term: 'Raum-Soll reduziert',
    text: 'Gewünschte Raumtemperatur in der Absenkzeit, meist nachts.',
    tip: 'Im Altbau sind 2–3 K unter dem normalen Wert sinnvoll; stärkeres Absenken kühlt die Wände aus.' },
  { id: 'wwSoll', field: 'wwSoll', group: 'Einstellungen', term: 'Warmwasser-Soll',
    text: 'Gewünschte Temperatur im Warmwasserspeicher.',
    tip: '50–60 °C ist üblich; 55 °C passt für ein Einfamilienhaus.' },
  { id: 'kesselSoll', field: 'kesselSoll', group: 'Einstellungen', term: 'Kessel-Soll',
    text: 'Temperatur, die der Kessel gerade erreichen soll. Die Regelung berechnet sie aus Heizkurve, Außentemperatur und Raum-Soll; beim Warmwasserladen liegt sie höher.',
    tip: 'Sprünge ohne Wetteränderung kommen meist von Zeitprogrammen oder Sonderfunktionen (Party, Schnellaufheizen).' },

  // Fachbegriffe
  { id: 'sollIst', group: 'Fachbegriffe', term: 'Soll und Ist',
    text: '„Soll“ ist der gewünschte Wert, den die Regelung anstrebt, „Ist“ der gemessene.' },
  { id: 'brennwert', group: 'Fachbegriffe', term: 'Brennwert',
    text: 'Technik, die auch die Wärme aus dem Wasserdampf im Abgas nutzt. Dazu muss das Abgas unter den Taupunkt abkühlen und kondensieren.',
    tip: 'Bringt rund 10 % mehr Wärme aus dem Gas als ein alter Heizwertkessel.' },
  { id: 'taupunkt', group: 'Fachbegriffe', term: 'Taupunkt',
    text: 'Temperatur, unter der der Wasserdampf im Abgas zu Wasser kondensiert – bei Erdgas etwa 55 °C.' },
  { id: 'spreizung', group: 'Fachbegriffe', term: 'Spreizung',
    text: 'Unterschied zwischen Vorlauf- und Rücklauftemperatur.',
    tip: 'Eine große Spreizung heißt: Die Heizkörper geben viel Wärme ab, der Rücklauf kommt kühl zurück.' },
  { id: 'takten', group: 'Fachbegriffe', term: 'Takten',
    text: 'Der Brenner geht in kurzen Abständen an und aus, meist weil seine Leistung für den aktuellen Bedarf zu groß ist.',
    tip: 'Erhöht Verschleiß und Verbrauch. Erkennbar an wenigen Minuten Laufzeit pro Start.' },
  { id: 'absenkung', group: 'Fachbegriffe', term: 'Absenkung (Nachtabsenkung)',
    text: 'Zeitraum, in dem auf den reduzierten Raum-Soll geheizt wird.',
    tip: 'Spart Energie, im Altbau aber nur bei maßvoller Absenkung.' },
  { id: 'mischer', group: 'Fachbegriffe', term: 'Mischer',
    text: 'Ventil, das heißes Kesselwasser mit kühlerem Rücklaufwasser mischt, um einen niedrigeren Vorlauf zu erzeugen.',
    tip: 'Ohne Mischer (direkter Heizkreis) ist der Vorlauf gleich der Kesseltemperatur.' },
  { id: 'hysterese', group: 'Fachbegriffe', term: 'Hysterese',
    text: 'Schaltabstand, der ständiges Ein- und Ausschalten verhindert.',
    tip: 'Beispiel: Warmwasser-Soll 55 °C mit 5 K Hysterese – nachgeladen wird erst unter 50 °C.' },
  { id: 'heizgrenze', group: 'Fachbegriffe', term: 'Heizgrenze',
    text: 'Außentemperatur, ab der das Haus keine Heizwärme mehr braucht. In der Energiesignatur der Punkt, an dem die Brennerstunden auf null fallen.' },
  { id: 'kelvin', group: 'Fachbegriffe', term: 'K (Kelvin)',
    text: 'Einheit für Temperaturunterschiede: 1 K entspricht 1 °C Differenz.' },
]

export const GLOSSARY_BY_FIELD = Object.fromEntries(GLOSSARY.filter((g) => g.field).map((g) => [g.field, g]))

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss')

export function searchGlossary(query, entries = GLOSSARY) {
  const q = norm(query.trim())
  if (!q) return entries
  return entries.filter((e) => norm(`${e.term} ${e.text} ${e.tip || ''}`).includes(q))
}
