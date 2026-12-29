import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { parseScreenshot, mergeResults, parseGermanNumber, matchLabel, intervals, hints, toCSV } from '../src/boiler.js'

// Texterkennung (Tesseract) zweier echter Screenshots der Seite „Gerätestatus“, 1186 × 2576 px
const fx = JSON.parse(fs.readFileSync(new URL('./fixtures/geraetestatus-ocr.json', import.meta.url)))
const words = (arr) => arr.map(([text, confidence, x0, y0, x1, y1]) => ({ text, confidence, bbox: { x0, y0, x1, y1 } }))
const vals = (r) => Object.fromEntries(Object.entries(r.values).map(([k, e]) => [k, e.value]))

test('Zahlen im deutschen Format', () => {
  assert.equal(parseGermanNumber('27.012h'), 27012)
  assert.equal(parseGermanNumber('59,6 °C'), 59.6)
  assert.equal(parseGermanNumber('16421'), 16421)
  assert.equal(parseGermanNumber('1.234.567'), 1234567)
  assert.equal(parseGermanNumber('-3,5 °C'), -3.5)
  assert.equal(parseGermanNumber('EIN'), null)
})

test('Bezeichnungen nur am Zeilenanfang, mit kleinen Lesefehlern', () => {
  assert.equal(matchLabel('Brennerstatus')?.id, 'brenner')
  assert.equal(matchLabel('Brennerstarts')?.id, 'brennerStarts')
  assert.equal(matchLabel('Vorlauftemperatur')?.id, 'vorlauf')
  assert.equal(matchLabel('Vorlauftemperalur')?.id, 'vorlauf')
  assert.equal(matchLabel('Gibt die Warmwassertemperatur an'), null)
  assert.equal(matchLabel('Aktueller Brennerstatus'), null)
})

test('Screenshot 1 (unterer Teil)', () => {
  const r = parseScreenshot(words(fx.s1), 1186, 2576)
  assert.equal(r.time, '11:15')
  assert.deepEqual(vals(r), {
    brennerStunden: 27012, brennerStarts: 16421, modulation: 37, vorlauf: 59.6,
    heizkreispumpe: true, speicherladepumpe: false, zirkulation: true, warmwasser: 58.4,
  })
})

test('Screenshot 2 (oberer Teil) und Zusammenführen', () => {
  const r2 = parseScreenshot(words(fx.s2), 1186, 2576)
  assert.equal(vals(r2).abgasTemp, 38.5)
  assert.equal(vals(r2).kesselTemp, 59.6)
  assert.equal(vals(r2).brenner, true)
  assert.equal(vals(r2).internePumpe, true)
  const m = mergeResults([parseScreenshot(words(fx.s1), 1186, 2576), r2])
  assert.equal(Object.keys(m.values).length, 12)
  assert.deepEqual(m.conflicts, [])
  assert.equal(m.time, '11:15')
})

test('Zeiträume und Hinweise', () => {
  const logs = [
    { id: 'a', date: '2026-12-11', time: '11:00', values: { brennerStunden: 26900, brennerStarts: 16300, zirkulation: true } },
    { id: 'b', date: '2026-12-18', time: '11:00', outside: 7, values: { brennerStunden: 27012, brennerStarts: 16421, abgasTemp: 38.5, vorlauf: 59.6, brenner: true, zirkulation: true } },
    { id: 'c', date: '2026-12-04', time: '11:00', values: { zirkulation: true } },
  ]
  const iv = intervals(logs)
  assert.equal(iv.length, 1)
  assert.equal(iv[0].dH, 112)
  assert.equal(iv[0].dS, 121)
  assert.ok(Math.abs(iv[0].hoursPerDay - 16) < 1e-9)
  const h = hints(logs).map((x) => x.text).join(' ')
  assert.match(h, /56 Minuten Laufzeit pro Start/)
  assert.match(h, /Brennwert-Effekt/)
  assert.match(h, /eher hoch/)
  assert.match(h, /Zirkulationspumpe/)
  const csv = toCSV(logs)
  assert.match(csv, /Vorlauftemperatur °C/)
  assert.match(csv, /18\.12\.2026;11:00;7;;;;38,5;EIN;27012;16421;/)
  assert.match(csv, /EIN/)
})

test('Heizkennlinie nach Viessmann-Formel', async () => {
  const { heatCurve } = await import('../src/boiler.js')
  assert.equal(heatCurve(20, { slope: 1.4, shift: 0, inside: 20 }), 20)
  assert.ok(Math.abs(heatCurve(0, { slope: 1.6, shift: 0, inside: 23 }) - 62.8) < 0.1)
  assert.ok(heatCurve(-10, { slope: 1.4, shift: 0, inside: 22 }) < heatCurve(-10, { slope: 1.6, shift: 0, inside: 23 }))
  assert.equal(heatCurve(0, { slope: 1.4, shift: 5, inside: 20 }) - heatCurve(0, { slope: 1.4, shift: 0, inside: 20 }), 5)
})

test('Energiesignatur und Brennerleistung', async () => {
  const { signature, burnerPower, intervals } = await import('../src/boiler.js')
  const { factorAt } = await import('../src/calc.js')
  // Brennerstunden pro Tag = 12 − 0,8·T
  const temps = [0, 4, 8, 12]
  let h = 1000
  const logs = [{ id: 's', date: '2026-11-01', time: '12:00', values: { brennerStunden: h, brennerStarts: 0 } }]
  const days = []
  temps.forEach((t, i) => {
    const from = `2026-11-${String(1 + i * 7).padStart(2, '0')}`
    for (let d = 0; d < 7; d++) days.push({ d: `2026-11-${String(1 + i * 7 + d).padStart(2, '0')}`, t })
    h += 7 * (12 - 0.8 * t)
    logs.push({ id: `l${i}`, date: `2026-11-${String(8 + i * 7).padStart(2, '0')}`, time: '12:00', values: { brennerStunden: h, brennerStarts: 100 * (i + 1) } })
  })
  const sig = signature(intervals(logs), { months: { '2026-11': { days } } })
  assert.equal(sig.pts.length, 4)
  assert.ok(Math.abs(sig.reg.b + 0.8) < 1e-9)
  assert.ok(Math.abs(sig.limit - 15) < 1e-9)
  const meter = { id: 'g', medium: 'gas', unit: 'kWh', factors: [] }
  const rs = [{ date: '2026-10-31', value: 0 }, { date: '2026-12-31', value: 61 * 200 }]
  const p = burnerPower(intervals(logs), meter, rs, factorAt)
  assert.ok(p.kw > 0)
  assert.equal(p.items.length, 4)
})

test('Brennerstunden je Tag: Summe bleibt exakt, Verteilung nach Temperatur', async () => {
  const { dailyBurnerHours } = await import('../src/boiler.js')
  const daily = { months: { '2026-12': { days: [{ d: '2026-12-22', t: 0 }, { d: '2026-12-23', t: 0 }, { d: '2026-12-24', t: 10 }, { d: '2026-12-25', t: 10 }] } } }
  const logs = [
    { id: 'a', date: '2026-12-21', time: '12:00', values: { brennerStunden: 1000 } },
    { id: 'b', date: '2026-12-26', time: '12:00', values: { brennerStunden: 1060 } },
  ]
  const d = dailyBurnerHours(logs, daily, null)
  assert.deepEqual(d.map((x) => x.date), ['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'])
  assert.ok(d.every((x) => !x.exact))
  assert.ok(d[0].hours > d[2].hours) // kalte Tage bekommen mehr
  // Summe inkl. der halben Randtage = 60 h
  const fullDays = d.reduce((s, x) => s + x.hours, 0)
  assert.ok(fullDays < 60 && fullDays > 45)
  // Ablesung alle 6 Stunden → gemessen
  const six = []
  for (let h = 0; h <= 48; h += 6) { const dt = new Date(2026, 11, 27, h); six.push({ id: String(h), date: `2026-12-${String(dt.getDate()).padStart(2, '0')}`, time: `${String(dt.getHours()).padStart(2, '0')}:00`, values: { brennerStunden: 2000 + h * 0.5 } }) }
  const e = dailyBurnerHours(six, daily, null)
  assert.equal(e.length, 2)
  assert.ok(e.every((x) => x.exact))
  assert.ok(Math.abs(e[0].hours - 12) < 1e-9)
})
