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

export const METRIC_DEFS = {
  t:      { label: 'Mitteltemperatur', unit: '°C', cumulative: false, digits: 1 },
  tmax:   { label: 'Höchstwert', unit: '°C', cumulative: false, digits: 1 },
  tmin:   { label: 'Tiefstwert', unit: '°C', cumulative: false, digits: 1 },
  rain:   { label: 'Niederschlag', unit: 'l/m²', cumulative: true, digits: 0 },
  sun:    { label: 'Sonnenstunden', unit: 'h', cumulative: true, digits: 0 },
  gtz:    { label: 'Gradtage', unit: '', cumulative: true, digits: 0 },
  frost:  { label: 'Frosttage', unit: 'Tage', cumulative: true, digits: 0 },
  summer: { label: 'Sommertage', unit: 'Tage', cumulative: true, digits: 0 },
}

const cum = (vals) => { let s = 0; return vals.map((v) => (v == null ? null : (s += v))) }

export function monthlySeries(climate, y, field, cumulative = false) {
  const vals = MONTHS.map((_, i) => climate[`${y}-${String(i + 1).padStart(2, '0')}`]?.[field] ?? null)
  return cumulative ? cum(vals) : vals
}

export function normalSeries(normals, field, cumulative = false) {
  const vals = normals.months.map((e) => e[field])
  return cumulative ? cum(vals) : vals
}

// Tageswerte eines Jahres auf 365 Tage (29. Februar entfällt).
export function dailySeries(store, y, field, { smooth = 0, cumulative = false } = {}) {
  const out = []
  for (let m = 1; m <= 12; m++) {
    const days = store?.months?.[`${y}-${String(m).padStart(2, '0')}`]?.days || []
    const by = Object.fromEntries(days.map((d) => [+d.d.slice(8, 10), d]))
    const dim = new Date(Date.UTC(y, m, 0)).getUTCDate()
    for (let d = 1; d <= dim; d++) {
      if (m === 2 && d === 29) continue
      const e = by[d]
      let v = e ? e[field] : null
      if (e && field === 'gtz') v = e.t < 15 ? 20 - e.t : 0
      if (e && field === 'frost') v = e.tmin < 0 ? 1 : 0
      if (e && field === 'summer') v = e.tmax >= 25 ? 1 : 0
      out.push(v ?? null)
    }
  }
  let vals = out
  if (smooth > 1) vals = out.map((_, i) => {
    const w = out.slice(Math.max(0, i - Math.floor(smooth / 2)), i + Math.ceil(smooth / 2)).filter((v) => v != null)
    return out[i] == null || !w.length ? null : w.reduce((a, b) => a + b, 0) / w.length
  })
  if (cumulative) { let s = 0, seen = false; vals = vals.map((v) => { if (v == null) return seen ? null : null; seen = true; return (s += v) }) }
  return vals
}

export const DAY_TICKS = (() => {
  const ticks = []; let i = 0
  for (let m = 0; m < 12; m++) { ticks.push([i + 14, MONTHS[m]]); i += [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m] }
  return ticks
})()

// Lineare Regression (Steigung je Jahr)
export function trend(points) {
  const n = points.length
  if (n < 3) return null
  const mx = points.reduce((s, p) => s + p[0], 0) / n, my = points.reduce((s, p) => s + p[1], 0) / n
  const num = points.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0), den = points.reduce((s, p) => s + (p[0] - mx) ** 2, 0)
  return den ? num / den : null
}
