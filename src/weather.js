// Holt Tagesmittel der Temperatur über Bright Sky (kostenlose Schnittstelle zu DWD-Daten)
// und berechnet daraus Monatsmittel und Gradtagzahl nach VDI 2067.
import { daysInMonth, todayISO } from './calc'
import { SEED_CLIMATE } from './data/climateHamburg'

const HEAT_LIMIT = 15
const ROOM = 20

export function mergedClimate(cache, settings) {
  // Die mitgelieferten DWD-Monatswerte gelten nur für Hamburg.
  const seed = isHamburg(settings) ? SEED_CLIMATE : {}
  return { ...seed, ...(cache?.months || {}) }
}

export const isHamburg = (s) => Math.abs((s?.lat ?? 53.63) - 53.63) < 0.3 && Math.abs((s?.lon ?? 9.99) - 9.99) < 0.5

async function fetchMonth(lat, lon, y, m, lastDay) {
  const mm = String(m).padStart(2, '0')
  const date = `${y}-${mm}-01`
  const end = `${y}-${mm}-${String(lastDay).padStart(2, '0')}T23:59`
  const url = `https://api.brightsky.dev/weather?lat=${lat}&lon=${lon}&date=${date}&last_date=${end}&tz=Europe/Berlin&units=dwd`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Bright Sky antwortet mit ${res.status}`)
  const json = await res.json()
  const byDay = {}
  for (const w of json.weather || []) {
    const d = w.timestamp.slice(0, 10)
    if (!d.startsWith(`${y}-${mm}`)) continue
    const e = (byDay[d] ||= { temps: [], rain: 0, sun: 0 })
    if (w.temperature != null) e.temps.push(w.temperature)
    if (w.precipitation != null) e.rain += w.precipitation
    if (w.sunshine != null) e.sun += w.sunshine
  }
  const days = Object.keys(byDay).filter((d) => byDay[d].temps.length >= 12).sort()
  if (!days.length) return null
  let gtz = 0, tSum = 0, rain = 0, sun = 0, summer = 0, hot = 0, frost = 0, ice = 0
  let tmin = Infinity, tmax = -Infinity
  for (const d of days) {
    const e = byDay[d]
    const t = e.temps.reduce((s, v) => s + v, 0) / e.temps.length
    const lo = Math.min(...e.temps), hi = Math.max(...e.temps)
    tSum += t; rain += e.rain; sun += e.sun
    if (t < HEAT_LIMIT) gtz += ROOM - t
    if (hi >= 25) summer++
    if (hi >= 30) hot++
    if (lo < 0) frost++
    if (hi < 0) ice++
    tmin = Math.min(tmin, lo); tmax = Math.max(tmax, hi)
  }
  const r1 = (v) => Math.round(v * 10) / 10
  return {
    t: r1(tSum / days.length), tmin: r1(tmin), tmax: r1(tmax), rain: r1(rain), sun: r1(sun / 60),
    summer, hot, frost, ice, gtz: r1(gtz), days: days.length, src: 'brightsky', station: json.sources?.[0]?.station_name,
  }
}

// Ergänzt fehlende Monate ab `fromYM` bis heute (der laufende Monat wird immer aktualisiert).
export async function updateClimate({ cache, settings, fromYM, onProgress }) {
  const months = { ...(cache?.months || {}) }
  const have = mergedClimate(cache, settings)
  const today = todayISO()
  let [y, m] = fromYM.split('-').map(Number)
  const [ty, tm] = [+today.slice(0, 4), +today.slice(5, 7)]
  const todo = []
  while (y < ty || (y === ty && m <= tm)) {
    const key = `${y}-${String(m).padStart(2, '0')}`
    const dim = daysInMonth(y, m)
    const isCurrent = y === ty && m === tm
    const e = have[key]
    if (!e || isCurrent || e.rain == null || (e.days && e.days < dim)) todo.push([y, m, isCurrent ? +today.slice(8, 10) : dim, key])
    m++; if (m > 12) { m = 1; y++ }
  }
  let station = cache?.station
  for (let i = 0; i < todo.length; i++) {
    const [yy, mm, last, key] = todo[i]
    onProgress?.(i + 1, todo.length)
    const r = await fetchMonth(settings.lat, settings.lon, yy, mm, last)
    if (r) { months[key] = r; station = r.station || station }
  }
  return { months, station, updatedAt: new Date().toISOString() }
}
