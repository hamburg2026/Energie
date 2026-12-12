import { test } from 'node:test'
import assert from 'node:assert/strict'
import { stampChanges, mergeData } from '../src/sync.js'

test('Änderungen werden gestempelt, Löschungen erkannt', () => {
  const prev = [{ id: 'a', v: 1, updatedAt: 5 }, { id: 'b', v: 2, updatedAt: 5 }]
  const next = [{ id: 'a', v: 1, updatedAt: 5 }, { id: 'c', v: 3 }]
  const r = stampChanges(prev, next, 100)
  assert.deepEqual(r.removed, ['b'])
  assert.equal(r.stamped[0].updatedAt, 5)
  assert.equal(r.stamped[1].updatedAt, 100)
  assert.equal(r.changed, true)
  assert.equal(stampChanges(prev, prev, 100).changed, false)
})

test('Zwei Geräte mit neuen Ablesungen ergeben die Vereinigung', () => {
  const base = [{ id: 'r1', value: 1, updatedAt: 1 }]
  const ipad = { readings: [...base, { id: 'r2', value: 2, updatedAt: 10 }], tombstones: [] }
  const mac = { readings: [...base, { id: 'r3', value: 3, updatedAt: 20 }], tombstones: [] }
  const { data, stats } = mergeData(ipad, mac)
  assert.deepEqual(data.readings.map((r) => r.id).sort(), ['r1', 'r2', 'r3'])
  assert.equal(stats.incoming.readings.added, 1)
  assert.equal(stats.outgoing.readings.added, 1)
})

test('Neuere Änderung gewinnt', () => {
  const { data } = mergeData({ tariffs: [{ id: 't', ap: 1, updatedAt: 5 }] }, { tariffs: [{ id: 't', ap: 2, updatedAt: 9 }] })
  assert.equal(data.tariffs[0].ap, 2)
})

test('Gelöschtes kommt nicht zurück, später Geändertes bleibt', () => {
  const local = { readings: [], tombstones: [{ coll: 'readings', id: 'x', at: 50 }, { coll: 'readings', id: 'y', at: 50 }] }
  const remote = { readings: [{ id: 'x', updatedAt: 10 }, { id: 'y', updatedAt: 60 }] }
  const { data, stats } = mergeData(local, remote)
  assert.deepEqual(data.readings.map((r) => r.id), ['y'])
  assert.equal(stats.incoming.readings.added, 1)
})

test('Löschung von anderem Gerät wird übernommen', () => {
  const local = { readings: [{ id: 'x', updatedAt: 10 }] }
  const remote = { readings: [], tombstones: [{ coll: 'readings', id: 'x', at: 20 }] }
  const { data, stats } = mergeData(local, remote)
  assert.equal(data.readings.length, 0)
  assert.equal(stats.removedTotal, 1)
})
