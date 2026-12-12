import { test } from 'node:test'
import assert from 'node:assert/strict'
import { periods, forecast, recommend, tariffCost, parseNum, yearlyBlocks } from '../src/calc.js'
import { SEED_CLIMATE } from '../src/data/climateHamburg.js'

const meter = { id: 'g', medium: 'gas', unit: 'm³', factors: [{ from: '2020-01-01', zustandszahl: 0.9677, brennwert: 11.528 }] }
const R = (date, value) => ({ id: date, meterId: 'g', date, value, source: 'selbst' })
const readings = [R('2024-11-29', 10431), R('2025-12-12', 13247), R('2026-11-17', 15590), R('2026-12-02', 15796)]

test('Umrechnung m³ → kWh mit Zustandszahl und Brennwert', () => {
  const p = periods(meter, readings, SEED_CLIMATE)[0]
  assert.equal(Math.round(p.energy), 31414) // entspricht der E.ON-Rechnung 2025
  assert.ok(p.perGtz > 8.8 && p.perGtz < 9.0)
})

test('Jahresblöcke werden vom neuesten Zeitraum aus gebildet', () => {
  const b = yearlyBlocks(periods(meter, readings, SEED_CLIMATE), SEED_CLIMATE, true)
  assert.equal(b.length, 2)
  assert.equal(b[1].from, '2025-12-12')
  assert.equal(b[1].to, '2026-12-02')
})

test('Prognose ist witterungsbereinigt', () => {
  const f = forecast(meter, readings, SEED_CLIMATE)
  assert.ok(f.weatherAdjusted)
  assert.ok(f.annual > 28000 && f.annual < 30500)
})

test('Empfehlung nutzt angekündigten Preis und Wechselschwelle', () => {
  const tariffs = [
    { id: 'a', medium: 'gas', status: 'aktiv', kind: 'grundversorgung', validFrom: '2026-01-01', ap: 0.0997, gp: 279.88, provider: 'E.ON' },
    { id: 'b', medium: 'gas', status: 'aktiv', kind: 'grundversorgung', validFrom: '2027-01-01', ap: 0.1171, gp: 301.86, provider: 'E.ON' },
    { id: 'c', medium: 'gas', status: 'angebot', kind: 'festpreis', validFrom: '2027-01-01', ap: 0.10, gp: 120, provider: 'Test' },
  ]
  const r = recommend({ tariffs, medium: 'gas', consumption: 29000, today: '2026-12-12', threshold: 150 })
  assert.equal(r.basis.id, 'b')
  assert.equal(r.level, 'good')
  assert.equal(Math.round(r.basisCost), Math.round(tariffCost(tariffs[1], 29000)))
  assert.ok(r.notes.some((n) => n.includes('Sonderkündigungsrecht')))
})

test('Zahlen im deutschen Format', () => {
  assert.equal(parseNum('1.234,56'), 1234.56)
  assert.equal(parseNum('11,71'), 11.71)
  assert.equal(parseNum(''), null)
})
