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

async function fetchMonthDays(lat, lon, y, m, lastDay) {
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
  const r1 = (v) => Math.round(v * 10) / 10
  const days = Object.keys(byDay).filter((d) => byDay[d].temps.length >= 12).sort().map((d) => {
    const e = byDay[d]
    return { d, t: r1(e.temps.reduce((s, v) => s + v, 0) / e.temps.length), tmin: r1(Math.min(...e.temps)), tmax: r1(Math.max(...e.temps)), rain: r1(e.rain), sun: r1(e.sun / 60) }
  })
  return { days, station: json.sources?.[0]?.station_name }
}

export function aggregateDays(days) {
  if (!days.length) return null
  let gtz = 0, summer = 0, hot = 0, frost = 0, ice = 0, rain = 0, sun = 0, tSum = 0
  for (const x of days) {
    tSum += x.t; rain += x.rain; sun += x.sun
    if (x.t < HEAT_LIMIT) gtz += ROOM - x.t
    if (x.tmax >= 25) summer++
    if (x.tmax >= 30) hot++
    if (x.tmin < 0) frost++
    if (x.tmax < 0) ice++
  }
  const r1 = (v) => Math.round(v * 10) / 10
  return {
    t: r1(tSum / days.length), tmin: Math.min(...days.map((x) => x.tmin)), tmax: Math.max(...days.map((x) => x.tmax)),
    rain: r1(rain), sun: r1(sun), summer, hot, frost, ice, gtz: r1(gtz), days: days.length,
  }
}

async function fetchMonth(lat, lon, y, m, lastDay) {
  const { days, station } = await fetchMonthDays(lat, lon, y, m, lastDay)
  const agg = aggregateDays(days)
  return agg ? { ...agg, src: 'brightsky', station } : null
}

// Tageswerte für die angegebenen Monate laden (Zwischenspeicher je Standort).
export async function loadDaily({ cache, settings, months, onProgress }) {
  const loc = `${settings.lat},${settings.lon}`
  const store = cache?.loc === loc ? { ...cache, months: { ...cache.months } } : { loc, months: {} }
  const today = todayISO()
  const todo = months.filter((k) => {
    const e = store.months[k]
    return !e || (!e.complete && Date.now() - (e.fetchedAt || 0) > 3 * 3600 * 1000)
  })
  for (let i = 0; i < todo.length; i++) {
    const k = todo[i]
    const [y, m] = k.split('-').map(Number)
    if (k > today.slice(0, 7)) continue
    onProgress?.(i + 1, todo.length)
    const isCurrent = k === today.slice(0, 7)
    const { days } = await fetchMonthDays(settings.lat, settings.lon, y, m, isCurrent ? +today.slice(8, 10) : daysInMonth(y, m))
    store.months[k] = { days, complete: !isCurrent && days.length >= daysInMonth(y, m) - 1, fetchedAt: Date.now() }
  }
  return store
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

const CONDITIONS = {
  'clear-day': ['☀️', 'Sonnig'], 'clear-night': ['🌙', 'Klar'], 'partly-cloudy-day': ['⛅', 'Teils bewölkt'], 'partly-cloudy-night': ['☁️', 'Teils bewölkt'],
  cloudy: ['☁️', 'Bewölkt'], fog: ['🌫️', 'Nebel'], wind: ['💨', 'Windig'], rain: ['🌧️', 'Regen'], sleet: ['🌨️', 'Schneeregen'],
  snow: ['❄️', 'Schnee'], hail: ['🌨️', 'Hagel'], thunderstorm: ['⛈️', 'Gewitter'],
}

// Aktuelles Wetter (Bright Sky), 20 Minuten zwischengespeichert.
export async function fetchCurrent(settings) {
  const key = `currentWeather:${settings.lat},${settings.lon}`
  try {
    const c = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (c && Date.now() - c.at < 20 * 60 * 1000) return c.data
  } catch { /* ignorieren */ }
  const res = await fetch(`https://api.brightsky.dev/current_weather?lat=${settings.lat}&lon=${settings.lon}&tz=Europe/Berlin`)
  if (!res.ok) throw new Error(`Bright Sky antwortet mit ${res.status}`)
  const j = await res.json()
  const w = j.weather || {}
  const [icon, text] = CONDITIONS[w.icon] || CONDITIONS[w.condition] || ['🌡️', '']
  const data = {
    t: w.temperature, icon, text, wind: w.wind_speed_10 ?? w.wind_speed_30 ?? w.wind_speed_60, humidity: w.relative_humidity,
    rain: w.precipitation_60 ?? w.precipitation_30 ?? w.precipitation_10, cloud: w.cloud_cover, at: w.timestamp, station: j.sources?.[0]?.station_name,
  }
  try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), data })) } catch { /* ignorieren */ }
  return data
}

// Außentemperatur zu einem Zeitpunkt (Stundenwert) und Mittel der 24 Stunden davor.
export async function fetchOutsideAt(settings, date, time = '12:00') {
  const end = new Date(`${date}T${time}:00`)
  const start = new Date(end.getTime() - 24 * 3600 * 1000)
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:00`
  const url = `https://api.brightsky.dev/weather?lat=${settings.lat}&lon=${settings.lon}&date=${iso(start)}&last_date=${iso(end)}&tz=Europe/Berlin`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Bright Sky antwortet mit ${res.status}`)
  const j = await res.json()
  const ws = (j.weather || []).filter((w) => w.temperature != null)
  if (!ws.length) return { t: null, t24: null }
  const target = end.getTime()
  const near = ws.reduce((b, w) => (Math.abs(new Date(w.timestamp) - target) < Math.abs(new Date(b.timestamp) - target) ? w : b))
  const r1 = (v) => Math.round(v * 10) / 10
  const t = Math.abs(new Date(near.timestamp) - target) <= 90 * 60 * 1000 ? r1(near.temperature) : null
  return { t, t24: ws.length >= 12 ? r1(ws.reduce((s, w) => s + w.temperature, 0) / ws.length) : null }
}
