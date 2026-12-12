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
    if (w.temperature == null) continue
    const d = w.timestamp.slice(0, 10)
    if (!d.startsWith(`${y}-${mm}`)) continue
    ;(byDay[d] ||= []).push(w.temperature)
  }
  const days = Object.keys(byDay).sort()
  if (!days.length) return null
  let gtz = 0, tSum = 0
  for (const d of days) {
    const t = byDay[d].reduce((s, v) => s + v, 0) / byDay[d].length
    tSum += t
    if (t < HEAT_LIMIT) gtz += ROOM - t
  }
  return { t: Math.round((tSum / days.length) * 10) / 10, gtz: Math.round(gtz * 10) / 10, days: days.length, src: 'brightsky', station: json.sources?.[0]?.station_name }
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
    if (!e || isCurrent || (e.days && e.days < dim)) todo.push([y, m, isCurrent ? +today.slice(8, 10) : dim, key])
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
