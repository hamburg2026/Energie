import { test } from 'node:test'
import assert from 'node:assert/strict'
import PptxGenJS from 'pptxgenjs'
import { buildDeck, SECTIONS } from '../src/report/buildDeck.js'

const house = { profile: { baujahr: 1960, kesselModell: 'Testkessel', brennstoff: 'Erdgas', thermostate: 'alte Thermostatventile' }, rooms: [{ id: 'r', name: 'Testraum', problem: 'zu kalt' }], actions: [{ id: 'a', text: 'Ventilstifte prüfen', done: false }], notes: '' }
const logs = [
  { id: '1', date: '2026-12-10', time: '12:00', outside: 5, values: { vorlauf: 58, abgasTemp: 37, warmwasser: 55, brennerStunden: 100, brennerStarts: 50, modulation: 40, kurveNeigung: 1.6, raumSoll: 23, kurveNiveau: 0, wwSoll: 55 } },
  { id: '2', date: '2026-12-12', time: '12:00', outside: 3, values: { vorlauf: 62, abgasTemp: 39, warmwasser: 56, brennerStunden: 120, brennerStarts: 60, modulation: 42 } },
]
const ctx = { meters: [], readings: [], tariffs: [], invoices: [], climate: {}, settings: { locationName: 'Test', threshold: 150, house }, boilerLogs: logs }

test('Präsentation enthält Heizungsfolien ohne Energiearten', async () => {
  const pres = await buildDeck(PptxGenJS, ctx, { title: 'Test', media: [], sections: SECTIONS.filter((s) => s.group === 'Heizung' || s.id === 'title').map((s) => s.id), today: '2026-12-19' })
  const n = (pres.slides || pres._slides).length
  assert.ok(n >= 7, `nur ${n} Folien`) // Titel + Kapitel + 6 Heizungsfolien
})
