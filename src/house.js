// „Mein Haus“: allgemeine Struktur für Hausprofil, Problemräume, Erkenntnisse und Maßnahmen.
// Hier stehen KEINE persönlichen Daten – die Inhalte liegen in settings.house (localStorage),
// werden mit der Datensicherung und dem iCloud-Abgleich gesichert und lassen sich als Datei
// exportieren und importieren.

export const PROFILE_FIELDS = [
  { id: 'baujahr', label: 'Baujahr', type: 'number', placeholder: 'z. B. 1965', group: 'Gebäude' },
  { id: 'haustyp', label: 'Haustyp', group: 'Gebäude', options: ['Einfamilienhaus', 'Doppelhaushälfte', 'Reihenhaus', 'Mehrfamilienhaus'] },
  { id: 'wohnflaeche', label: 'Beheizte Wohnfläche (m²)', type: 'number', placeholder: 'z. B. 140', group: 'Gebäude' },
  { id: 'dachform', label: 'Dachform', group: 'Gebäude', options: ['Satteldach (Spitzdach)', 'Walmdach', 'Flachdach', 'Pultdach', 'Sonstiges'] },
  { id: 'dachgeschoss', label: 'Dachgeschoss', group: 'Gebäude', options: ['ausgebaut und beheizt', 'unbeheizt', 'kein Dachgeschoss'] },
  { id: 'dachDaemmung', label: 'Dach / oberste Decke', group: 'Gebäude', options: ['ungedämmt', 'teilweise gedämmt', 'gedämmt', 'unbekannt'] },
  { id: 'aussenwand', label: 'Außenwand', group: 'Gebäude', options: ['zweischalig mit Luftschicht', 'zweischalig, kerngedämmt', 'einschalig massiv', 'mit Außendämmung', 'Fachwerk oder Holz', 'unbekannt'] },
  { id: 'fenster', label: 'Fenster', group: 'Gebäude', options: ['Einfachglas', 'älteres Doppel- oder Isolierglas', 'Wärmeschutzglas 2-fach', '3-fach-Verglasung'] },
  { id: 'kellerdecke', label: 'Kellerdecke', group: 'Gebäude', options: ['ungedämmt', 'gedämmt', 'kein Keller', 'unbekannt'] },
  { id: 'treppenhaus', label: 'Treppenaufgang', group: 'Gebäude', options: ['offen über alle Etagen', 'mit Türen abgetrennt'] },
  { id: 'kesselModell', label: 'Kessel: Hersteller und Modell', type: 'text', placeholder: 'z. B. Viessmann Vitodens 200-W', group: 'Heizungsanlage' },
  { id: 'kesselBaujahr', label: 'Kessel: Baujahr', type: 'number', placeholder: 'z. B. 2012', group: 'Heizungsanlage' },
  { id: 'kesselLeistung', label: 'Kessel: Nennleistung (kW)', type: 'number', placeholder: 'z. B. 19', group: 'Heizungsanlage' },
  { id: 'brennstoff', label: 'Brennstoff', group: 'Heizungsanlage', options: ['Erdgas', 'Flüssiggas', 'Heizöl', 'Sonstiges'] },
  { id: 'kesselart', label: 'Kesselart', group: 'Heizungsanlage', options: ['Brennwertkessel', 'Niedertemperaturkessel', 'Konstanttemperaturkessel', 'unbekannt'] },
  { id: 'brenner', label: 'Brenner', type: 'text', placeholder: 'z. B. modulierender MatriX-Brenner', group: 'Heizungsanlage' },
  { id: 'regelung', label: 'Regelung', type: 'text', placeholder: 'z. B. Vitotronic 200', group: 'Heizungsanlage' },
  { id: 'speicher', label: 'Warmwasserspeicher', type: 'text', placeholder: 'z. B. Vitocell 100-W, 160 l', group: 'Heizungsanlage' },
  { id: 'heizkreispumpeModell', label: 'Heizkreispumpe', type: 'text', placeholder: 'z. B. im Kessel eingebaut', group: 'Heizungsanlage' },
  { id: 'zirkulationspumpeModell', label: 'Zirkulationspumpe (Modell)', type: 'text', placeholder: 'z. B. Vortex BlueOne BWO 155', group: 'Heizungsanlage' },
  { id: 'letzteWartung', label: 'Letzte Wartung', type: 'date', group: 'Heizungsanlage' },
  { id: 'wartungsfirma', label: 'Wartungsfirma', type: 'text', placeholder: 'Name und Telefon', group: 'Heizungsanlage' },
  { id: 'heizflaechen', label: 'Heizflächen', group: 'Heizverteilung', options: ['Heizkörper', 'Fußbodenheizung', 'beides'] },
  { id: 'thermostate', label: 'Heizkörperventile', group: 'Heizverteilung', options: ['alte Thermostatventile', 'voreinstellbare Thermostatventile', 'smarte Thermostate', 'Handventile ohne Thermostat'] },
  { id: 'abgleich', label: 'Hydraulischer Abgleich', group: 'Heizverteilung', options: ['nicht gemacht oder unbekannt', 'durchgeführt'] },
  { id: 'raumfuehler', label: 'Raumfühler an der Heizung', group: 'Heizverteilung', options: ['nein, nur Außenfühler', 'ja, Raumfühler oder Fernbedienung'] },
  { id: 'zirkulation', label: 'Zirkulationspumpe', group: 'Heizverteilung', options: ['keine', 'nach Zeitprogramm der Heizung', 'eigene Zeitschaltuhr an der Pumpe', 'läuft dauerhaft'] },
]

export const ROOM_PROBLEMS = ['zu kalt', 'kalter Boden', 'zu warm', 'Zugluft', 'feucht oder Schimmel']

export const EMPTY_HOUSE = { profile: {}, rooms: [], actions: [], notes: '' }

export const normalizeHouse = (h) => ({
  profile: { ...(h?.profile || {}) },
  rooms: Array.isArray(h?.rooms) ? h.rooms : [],
  actions: Array.isArray(h?.actions) ? h.actions : [],
  notes: typeof h?.notes === 'string' ? h.notes : '',
  updatedAt: h?.updatedAt,
})

export const isOldBuilding = (p) => p?.baujahr != null && Number(p.baujahr) < 1978
const hasRoom = (house, problem) => house.rooms.some((r) => r.problem === problem)

// Vorschläge für die Maßnahmen-Checkliste – allgemeine Regeln aus dem Profil.
// Jede Regel hat eine feste id, damit ein übernommener Vorschlag nicht doppelt erscheint.
export function suggestions(houseIn) {
  const house = normalizeHouse(houseIn)
  const p = house.profile
  const out = []
  const add = (id, text, why) => out.push({ id, text, why })
  if (hasRoom(house, 'zu kalt')) add('entlueften', 'Heizkörper in den kalten Räumen entlüften und Thermostat dort ganz öffnen', 'Luft im Heizkörper oder ein gedrosseltes Ventil sind die häufigsten Ursachen für einzelne kalte Räume.')
  if (p.thermostate === 'alte Thermostatventile') add('ventilstifte', 'Ventilstifte prüfen: Kopf abschrauben, Stift reindrücken – er muss von selbst zurückfedern', 'Alte Ventilstifte klemmen oft; dann bleibt der Heizkörper kalt, egal welche Stufe eingestellt ist.')
  if (p.abgleich !== 'durchgeführt' && (p.heizflaechen || p.thermostate)) add('abgleich', p.thermostate === 'alte Thermostatventile' ? 'Hydraulischen Abgleich mit neuen, voreinstellbaren Ventileinsätzen beauftragen' : 'Hydraulischen Abgleich beauftragen', 'Ohne Abgleich nehmen sich nahe Heizkörper zu viel Wasser, ferne Räume bleiben kalt – und die Heizkurve wird für den kältesten Raum zu hoch gestellt.')
  if (p.treppenhaus === 'offen über alle Etagen') add('treppe', 'Offenen Treppenaufgang mit Vorhang oder Tür abtrennen; Thermostate oben niedriger stellen', 'Ein offenes Treppenhaus wirkt wie ein Kamin: warme Luft steigt nach oben, unten zieht es kalt nach.')
  if (p.aussenwand === 'zweischalig mit Luftschicht') add('kerndaemmung', 'Kerndämmung (Einblasdämmung in die Luftschicht) prüfen lassen', 'Bei zweischaligem Mauerwerk eine der günstigsten Dämmmaßnahmen im Verhältnis zur Wirkung; ein Fachbetrieb prüft die Luftschicht vorher mit Probebohrungen.')
  if (hasRoom(house, 'kalter Boden')) add('bodendaemmung', 'Decke unter Räumen mit kaltem Boden von unten dämmen (über Durchgang, Eingang, Garage oder Keller)', 'Gegen einen kalten Boden von unten hilft mehr Heizleistung kaum. Bis dahin hilft ein Teppich.')
  if (p.kellerdecke === 'ungedämmt') add('kellerdecke', 'Kellerdecke von unten dämmen', 'Einfache Maßnahme mit spürbar wärmeren Böden im Erdgeschoss.')
  if (p.dachDaemmung === 'ungedämmt') add('dach', 'Dach oder oberste Geschossdecke dämmen', 'Über ein ungedämmtes Dach geht besonders viel Wärme verloren.')
  if (p.fenster === 'Einfachglas' || p.fenster === 'älteres Doppel- oder Isolierglas') add('fenster', 'Fensterdichtungen prüfen und erneuern; abends Vorhänge oder Rollläden schließen', 'Alte Verglasung strahlt Kälte ab; dichte Fugen und Vorhänge mindern Zugluft und Kältestrahlung.')
  if (p.zirkulation === 'läuft dauerhaft') add('zirkulation', 'Zirkulationspumpe per Zeitprogramm auf die üblichen Zapfzeiten begrenzen', 'Eine dauernd laufende Zirkulation kostet Wärme und Strom.')
  if (p.letzteWartung && (Date.now() - new Date(p.letzteWartung).getTime()) / 86400000 > 400) add('wartung', 'Heizungswartung beauftragen – die letzte liegt über ein Jahr zurück', 'Eine jährliche Wartung hält Brenner und Wärmetauscher sauber und den Wirkungsgrad hoch.')
  if (isOldBuilding(p)) add('energieberatung', 'Geförderte Energieberatung mit Sanierungsfahrplan (iSFP) anfragen', 'Legt die sinnvolle Reihenfolge der Maßnahmen fest und kann die Förderung erhöhen. Aktuelle Förderbedingungen vor Beauftragung prüfen.')
  add('kurveSenken', 'Nach den Verbesserungen Raum-Soll und Heizkurve schrittweise senken und in der Auswertung beobachten', 'Erst wenn alle Räume gleichmäßig warm werden, lässt sich die Vorlauftemperatur senken, ohne dass einzelne Räume auskühlen.')
  const taken = new Set(house.actions.map((a) => a.ruleId).filter(Boolean))
  return out.filter((s) => !taken.has(s.id))
}

// Text für eine neue Unterhaltung mit Claude oder zum Weitergeben, z. B. an eine Energieberatung
export function houseToMarkdown(houseIn, fields = PROFILE_FIELDS) {
  const house = normalizeHouse(houseIn)
  const lines = ['# Mein Haus', '']
  const prof = fields.filter((f) => house.profile[f.id] != null && house.profile[f.id] !== '')
  if (prof.length) { lines.push('## Profil', ''); for (const f of prof) lines.push(`- ${f.label}: ${house.profile[f.id]}`); lines.push('') }
  if (house.rooms.length) { lines.push('## Problemräume', ''); for (const r of house.rooms) lines.push(`- ${r.name || 'Raum'}: ${r.problem}${r.note ? ` – ${r.note}` : ''}`); lines.push('') }
  if (house.actions.length) { lines.push('## Maßnahmen', ''); for (const a of house.actions) lines.push(`- [${a.done ? 'x' : ' '}] ${a.text}${a.done && a.doneAt ? ` (erledigt ${a.doneAt})` : ''}`); lines.push('') }
  if (house.notes.trim()) { lines.push('## Erkenntnisse', '', house.notes.trim(), '') }
  return lines.join('\n')
}

export const HOUSE_FILE_TYPE = 'energie-hauswissen'

export function parseHouseFile(text) {
  const j = JSON.parse(text)
  if (j?.type !== HOUSE_FILE_TYPE || !j.house) throw new Error('Das ist keine Hauswissen-Datei der Energie-App.')
  return normalizeHouse(j.house)
}

export const houseFile = (house) => JSON.stringify({ type: HOUSE_FILE_TYPE, version: 1, exportedAt: new Date().toISOString(), house: normalizeHouse(house) }, null, 2)
