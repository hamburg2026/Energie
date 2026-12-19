import { test } from 'node:test'
import assert from 'node:assert/strict'
import { suggestions, houseToMarkdown, houseFile, parseHouseFile, normalizeHouse, PROFILE_FIELDS } from '../src/house.js'
import { hints } from '../src/boiler.js'

const house = {
  profile: { baujahr: 1960, thermostate: 'alte Thermostatventile', treppenhaus: 'offen über alle Etagen', aussenwand: 'zweischalig mit Luftschicht', raumfuehler: 'nein, nur Außenfühler', zirkulation: 'eigene Zeitschaltuhr an der Pumpe' },
  rooms: [{ id: 'r1', name: 'Testraum', problem: 'zu kalt' }, { id: 'r2', name: 'Oben', problem: 'kalter Boden' }],
  actions: [], notes: 'Notiz',
}

test('leeres Haus ist gültig und hat Grundvorschlag', () => {
  const h = normalizeHouse(undefined)
  assert.deepEqual(h.rooms, [])
  assert.ok(suggestions(h).some((s) => s.id === 'kurveSenken'))
})

test('Vorschläge folgen dem Profil und verschwinden nach Übernahme', () => {
  const ids = suggestions(house).map((s) => s.id)
  for (const id of ['entlueften', 'ventilstifte', 'abgleich', 'treppe', 'kerndaemmung', 'bodendaemmung', 'energieberatung']) assert.ok(ids.includes(id), id)
  assert.ok(!ids.includes('zirkulation'))
  const taken = { ...house, actions: [{ id: 'a', text: 'x', ruleId: 'treppe' }] }
  assert.ok(!suggestions(taken).some((s) => s.id === 'treppe'))
})

test('Export und Import ergeben dasselbe Haus', () => {
  const back = parseHouseFile(houseFile(house))
  assert.deepEqual(back.profile, house.profile)
  assert.equal(back.rooms.length, 2)
  assert.throws(() => parseHouseFile('{"foo":1}'))
})

test('Text enthält Profil, Räume und Erkenntnisse', () => {
  const md = houseToMarkdown(house)
  assert.match(md, /Baujahr: 1960/)
  assert.match(md, /Testraum: zu kalt/)
  assert.match(md, /## Erkenntnisse/)
  assert.ok(PROFILE_FIELDS.every((f) => f.id && f.label && f.group))
})

test('Hinweise berücksichtigen das Hausprofil', () => {
  const logs = [1, 2, 3].map((i) => ({ id: `l${i}`, date: `2026-12-1${i}`, time: '12:00', values: { zirkulation: true, kurveNeigung: 1.6, vorlauf: 55, aussenTemp: 8 } }))
  const without = hints(logs).map((h) => h.text).join(' ')
  const withHouse = hints(logs, house).map((h) => h.text).join(' ')
  assert.match(without, /Zirkulationspumpe war bei jedem Eintrag an/)
  assert.doesNotMatch(withHouse, /Zirkulationspumpe war bei jedem Eintrag an/)
  assert.match(withHouse, /Raum „Testraum“ bleibt kalt/)
})

test('hoher Vorlauf nach dem Warmwasserladen gilt als Restwärme, nicht als zu hohe Heizkurve', () => {
  const logs = [
    { id: 'a', date: '2026-12-18', time: '18:14', values: { vorlauf: 59.6, aussenTemp: 8.2, kurveNeigung: 1.6, kurveNiveau: 0, raumSoll: 23, wwSoll: 55, warmwasser: 54.7, speicherladepumpe: false } },
    { id: 'b', date: '2026-12-19', time: '10:44', outside: 5.3, values: { vorlauf: 71, warmwasser: 57.4, speicherladepumpe: false, brenner: true } },
  ]
  const t = hints(logs).map((h) => h.text).join(' ')
  assert.match(t, /Restwärme nach dem Warmwasserladen/)
  assert.doesNotMatch(t, /Heizkurve schrittweise senken/)
  const loading = hints([{ ...logs[1], values: { ...logs[1].values, speicherladepumpe: true } }]).map((h) => h.text).join(' ')
  assert.match(loading, /wird gerade geladen/)
})
