// Auswertungen der Wetterhistorie (Monatswerte je 'YYYY-MM').
import { daysInMonth } from './calc.js'

export const FIELDS = ['t', 'tmin', 'tmax', 'rain', 'sun', 'summer', 'hot', 'frost', 'ice', 'gtz']
export const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez']

const isComplete = (key, e) => {
  const [y, m] = key.split('-').map(Number)
  return !e.days || e.days >= daysInMonth(y, m)
}

export function climateYears(climate) {
  return [...new Set(Object.keys(climate).map((k) => +k.slice(0, 4)))].sort()
}

export function yearSummary(climate, y) {
  const months = []
  for (let m = 1; m <= 12; m++) {
    const key = `${y}-${String(m).padStart(2, '0')}`
    if (climate[key]) months.push({ m, key, ...climate[key] })
  }
  const complete = months.length === 12 && months.every((e) => isComplete(e.key, e))
  const sum = (f) => (months.some((e) => e[f] != null) ? months.reduce((s, e) => s + (e[f] || 0), 0) : null)
  return {
    year: y, months, complete, count: months.length,
    t: months.length ? months.reduce((s, e) => s + e.t, 0) / months.length : null,
    tmin: months.some((e) => e.tmin != null) ? Math.min(...months.filter((e) => e.tmin != null).map((e) => e.tmin)) : null,
    tmax: months.some((e) => e.tmax != null) ? Math.max(...months.filter((e) => e.tmax != null).map((e) => e.tmax)) : null,
    rain: sum('rain'), sun: sum('sun'), summer: sum('summer'), hot: sum('hot'), frost: sum('frost'), ice: sum('ice'), gtz: sum('gtz'),
  }
}

// Mittelwerte je Kalendermonat über alle vollständigen Monate.
export function monthlyNormals(climate) {
  const acc = Array.from({ length: 12 }, () => ({}))
  const years = new Set()
  for (const [k, e] of Object.entries(climate)) {
    if (!isComplete(k, e)) continue
    const m = +k.slice(5, 7) - 1
    years.add(+k.slice(0, 4))
    for (const f of FIELDS) {
      if (e[f] == null) continue
      ;(acc[m][f] ||= { s: 0, n: 0 })
      acc[m][f].s += e[f]; acc[m][f].n++
    }
  }
  const out = acc.map((a) => Object.fromEntries(FIELDS.map((f) => [f, a[f] ? a[f].s / a[f].n : null])))
  const ys = [...years].sort()
  return { months: out, from: ys[0], to: ys[ys.length - 1] }
}

export function normalYear(normals) {
  const ms = normals.months
  const s = (f) => ms.reduce((a, e) => a + (e[f] ?? 0), 0)
  return { t: s('t') / 12, rain: s('rain'), sun: s('sun'), summer: s('summer'), hot: s('hot'), frost: s('frost'), ice: s('ice'), gtz: s('gtz') }
}
