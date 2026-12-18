import { test } from 'node:test'
import assert from 'node:assert/strict'
import { flattenFeatures, mapValues } from '../src/viessmann.js'

// Ausschnitt einer Features-Antwort der Viessmann-Schnittstelle (Aufbau wie /iot/v2/features/…/features)
const sample = {
  data: [
    { feature: 'heating.boiler.sensors.temperature.main', isEnabled: true, properties: { status: { type: 'string', value: 'connected' }, value: { type: 'number', value: 59.6, unit: 'celsius' } } },
    { feature: 'heating.burners.0', isEnabled: true, properties: { active: { type: 'boolean', value: true } } },
    { feature: 'heating.burners.0.statistics', isEnabled: true, properties: { hours: { type: 'number', value: 27012, unit: 'hour' }, starts: { type: 'number', value: 16421, unit: '' } } },
    { feature: 'heating.burners.0.modulation', isEnabled: true, properties: { value: { type: 'number', value: 37, unit: 'percent' } } },
    { feature: 'heating.circuits.0.sensors.temperature.supply', isEnabled: true, properties: { value: { type: 'number', value: 59.63, unit: 'celsius' } } },
    { feature: 'heating.circuits.0.circulation.pump', isEnabled: true, properties: { status: { type: 'string', value: 'on' } } },
    { feature: 'heating.dhw.pumps.primary', isEnabled: true, properties: { status: { type: 'string', value: 'off' } } },
    { feature: 'heating.dhw.pumps.circulation', isEnabled: true, properties: { status: { type: 'string', value: 'on' } } },
    { feature: 'heating.dhw.sensors.temperature.hotWaterStorage', isEnabled: true, properties: { value: { type: 'number', value: 58.4, unit: 'celsius' } } },
    { feature: 'heating.sensors.temperature.outside', isEnabled: true, properties: { value: { type: 'number', value: 6.8, unit: 'celsius' } } },
    { feature: 'heating.gas.consumption.dhw', isEnabled: true, properties: { day: { type: 'array', value: [3.1, 2.8, 3.0], unit: 'cubicMeter' } } },
    { feature: 'heating.dhw.pumps.circulation.schedule', isEnabled: true, properties: { entries: { type: 'Schedule', value: { mon: [{ start: '06:00' }] } } } },
    { feature: 'heating.flue.sensors.temperature.main', isEnabled: false, properties: {} },
  ],
}

test('Features werden flach gespeichert, Zeitprogramme ausgelassen', () => {
  const raw = flattenFeatures(sample)
  assert.equal(raw['heating.burners.0.statistics.hours'], 27012)
  assert.deepEqual(raw['heating.gas.consumption.dhw.day'], [3.1, 2.8, 3.0])
  assert.equal(raw['heating.boiler.sensors.temperature.main.status'], 'connected')
  assert.equal(raw['heating.dhw.pumps.circulation.schedule.entries'], undefined)
  assert.equal(Object.keys(raw).some((k) => k.startsWith('heating.flue')), false)
})

test('Bekannte Werte landen in den Feldern der Heizungsanlage', () => {
  assert.deepEqual(mapValues(flattenFeatures(sample)), {
    kesselTemp: 59.6, brenner: true, brennerStunden: 27012, brennerStarts: 16421, modulation: 37,
    aussenTemp: 6.8, vorlauf: 59.6, heizkreispumpe: true, speicherladepumpe: false, zirkulation: true, warmwasser: 58.4,
  })
})
