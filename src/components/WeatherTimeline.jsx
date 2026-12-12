import { useEffect, useMemo, useState } from 'react'
import { useData } from '../DataContext'
import { useLS } from '../store'
import { loadDaily, aggregateDays } from '../weather'
import { todayISO, addDays, daysBetween, toUTC, fmtDate } from '../calc'
import { fmtDec, fmtInt } from '../fmt'
import { TimeSeriesChart } from './Charts'

const METRICS = [['temp', '🌡️ Temperatur'], ['rain', '🌧️ Niederschlag'], ['sun', '☀️ Sonne']]
const MAX_DAILY = 1100

const monthsBetween = (from, to) => {
  const out = []
  let [y, m] = from.split('-').map(Number)
  const [ty, tm] = to.split('-').map(Number)
  while (y < ty || (y === ty && m <= tm)) { out.push(`${y}-${String(m).padStart(2, '0')}`); m++; if (m > 12) { m = 1; y++ } }
  return out
}
const iso = (ms) => new Date(ms).toISOString().slice(0, 10)
const MONTH_NAMES = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez']
const monthLabel = (d) => `${MONTH_NAMES[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`
const monthEnd = (d) => { const [y, m] = d.split('-').map(Number); return iso(Date.UTC(y, m, 0)) }

export default function WeatherTimeline() {
  const { climate, settings } = useData()
  const [daily, setDaily] = useLS('dailyWeather', { months: {} })
  const today = todayISO()
  const firstMonth = Object.keys(climate).sort()[0] || today.slice(0, 7)
  const minDate = `${firstMonth}-01`
  const [range, setRange] = useState({ from: addDays(today, -89), to: today })
  const [metric, setMetric] = useState('temp')
  const [resMode, setResMode] = useState('auto')
  const [loading, setLoading] = useState(null)
  const [error, setError] = useState('')

  const span = daysBetween(range.from, range.to) + 1
  const wantDaily = resMode === 'day' || (resMode === 'auto' && span <= 186)
  const tooLong = wantDaily && span > MAX_DAILY
  const months = useMemo(() => monthsBetween(range.from.slice(0, 7), range.to.slice(0, 7)), [range])
  const loc = `${settings.lat},${settings.lon}`
  const dailyStore = daily?.loc === loc ? daily : { loc, months: {} }
  const missing = months.filter((k) => !dailyStore.months[k] || (!dailyStore.months[k].complete && Date.now() - (dailyStore.months[k].fetchedAt || 0) > 3 * 3600 * 1000))
  const useDaily = wantDaily && !tooLong && !error

  useEffect(() => {
    if (!wantDaily || tooLong || !missing.length || loading) return
    let cancelled = false
    setLoading({ i: 0, n: missing.length }); setError('')
    loadDaily({ cache: dailyStore, settings, months: missing, onProgress: (i, n) => !cancelled && setLoading({ i, n }) })
      .then((store) => { if (!cancelled) setDaily(store) })
      .catch((e) => { if (!cancelled) setError(`Tageswerte konnten nicht geladen werden (${e.message}). Angezeigt werden Monatswerte.`) })
      .finally(() => { if (!cancelled) setLoading(null) })
    return () => { cancelled = true }
  }, [wantDaily, tooLong, missing.join(','), loc])

  const points = useMemo(() => {
    if (useDaily) return months.flatMap((k) => (dailyStore.months[k]?.days || []).map((x) => ({ date: x.d, ...x })))
    return months.filter((k) => climate[k]).map((k) => ({ date: `${k}-01`, ...climate[k] }))
  }, [useDaily, months, dailyStore, climate])
  const resolution = useDaily ? 'day' : 'month'

  const inRange = points.filter((p) => p.date >= (resolution === 'day' ? range.from : range.from.slice(0, 7)) && p.date <= range.to)
  const summary = resolution === 'day' ? aggregateDays(inRange) : inRange.length ? {
    t: inRange.reduce((s, p) => s + p.t, 0) / inRange.length, rain: inRange.reduce((s, p) => s + (p.rain || 0), 0), sun: inRange.reduce((s, p) => s + (p.sun || 0), 0),
    frost: inRange.reduce((s, p) => s + (p.frost || 0), 0), summer: inRange.reduce((s, p) => s + (p.summer || 0), 0),
    tmin: Math.min(...inRange.map((p) => p.tmin ?? 99)), tmax: Math.max(...inRange.map((p) => p.tmax ?? -99)),
  } : null

  const clamp = (from, to) => {
    let a = from < minDate ? minDate : from, b = to > today ? today : to
    if (b < a) b = a
    setError(''); setRange({ from: a, to: b })
  }
  const zoom = (f) => {
    const c = (toUTC(range.from) + toUTC(range.to)) / 2
    const half = Math.max(3, Math.round((span * f) / 2)) * 86400000
    clamp(iso(c - half), iso(c + half))
  }
  const pan = (dir) => {
    const sh = Math.max(1, Math.round(span / 2)) * dir
    let a = addDays(range.from, sh), b = addDays(range.to, sh)
    if (b > today) { b = today; a = addDays(today, -(span - 1)) }
    if (a < minDate) { a = minDate; b = addDays(minDate, span - 1) }
    clamp(a, b)
  }
  const preset = (p) => {
    const y = +today.slice(0, 4)
    if (p === '30') clamp(addDays(today, -29), today)
    if (p === '90') clamp(addDays(today, -89), today)
    if (p === 'year') clamp(`${y}-01-01`, today)
    if (p === 'lastyear') clamp(`${y - 1}-01-01`, `${y - 1}-12-31`)
    if (p === '12m') clamp(addDays(today, -364), today)
    if (p === 'all') clamp(minDate, today)
  }

  return (
    <div className="module">
      <h2>Zeitverlauf – frei zoombar</h2>
      <div className="tabs">
        {METRICS.map(([id, l]) => <button key={id} className={`tab${metric === id ? ' active' : ''}`} onClick={() => setMetric(id)}>{l}</button>)}
      </div>
      <div className="tl-controls">
        <div className="chip-row tl-presets">
          {[['30', '30 Tage'], ['90', '3 Monate'], ['year', 'Dieses Jahr'], ['lastyear', 'Letztes Jahr'], ['12m', '12 Monate'], ['all', 'Alles']].map(([id, l]) => (
            <button key={id} className="chip" onClick={() => preset(id)}>{l}</button>
          ))}
        </div>
        <div className="form-row tl-row">
          <label className="field"><span className="field-label">Von</span><input type="date" value={range.from} min={minDate} max={today} onChange={(e) => e.target.value && clamp(e.target.value, range.to)} /></label>
          <label className="field"><span className="field-label">Bis</span><input type="date" value={range.to} min={minDate} max={today} onChange={(e) => e.target.value && clamp(range.from, e.target.value)} /></label>
          <label className="field"><span className="field-label">Auflösung</span>
            <select value={resMode} onChange={(e) => { setError(''); setResMode(e.target.value) }}>
              <option value="auto">Automatisch</option><option value="day">Tage</option><option value="month">Monate</option>
            </select>
          </label>
          <div className="btn-group" role="group" aria-label="Zoom und Verschieben">
            <button className="btn-secondary" onClick={() => pan(-1)} aria-label="Früher">◀</button>
            <button className="btn-secondary" onClick={() => zoom(0.5)} aria-label="Hineinzoomen">＋</button>
            <button className="btn-secondary" onClick={() => zoom(2)} aria-label="Herauszoomen">－</button>
            <button className="btn-secondary" onClick={() => pan(1)} aria-label="Später">▶</button>
          </div>
        </div>
      </div>

      <p className="muted small tl-status">
        {resolution === 'day' ? `${fmtDate(range.from)} – ${fmtDate(range.to)} · ${span} Tage · Tageswerte` : `${monthLabel(range.from)} – ${monthLabel(range.to)} · ${months.length} Monate · Monatswerte`}
        {loading && ` · lade Tageswerte ${loading.i}/${loading.n} …`}
        {tooLong && ' · Tageswerte nur bis drei Jahre, daher Monatswerte'}
        {' · '}Mit der Maus einen Bereich ziehen zum Hineinzoomen
      </p>
      {error && <p className="small form-error">{error}</p>}

      {points.length ? (
        <TimeSeriesChart points={points} metric={metric} resolution={resolution} from={resolution === 'day' ? range.from : `${range.from.slice(0, 7)}-01`} to={resolution === 'day' ? range.to : monthEnd(range.to)}
          onZoom={(a, b) => clamp(a, b)} format={(v, axis) => (axis ? fmtDec(v, 0) : fmtDec(v, 1))} />
      ) : <p className="empty">{loading ? 'Tageswerte werden geladen …' : 'Für diesen Zeitraum liegen keine Daten vor.'}</p>}

      {summary && (
        <div className="tl-summary small">
          <span>Ø <strong>{fmtDec(summary.t, 1)} °C</strong></span>
          <span>Min/Max <strong>{fmtDec(summary.tmin, 1)} / {fmtDec(summary.tmax, 1)} °C</strong></span>
          <span>Niederschlag <strong>{fmtInt(summary.rain)} l/m²</strong></span>
          <span>Sonne <strong>{fmtInt(summary.sun)} h</strong></span>
          <span>Frosttage <strong>{fmtInt(summary.frost)}</strong></span>
          <span>Sommertage <strong>{fmtInt(summary.summer)}</strong></span>
        </div>
      )}
      <p className="muted small">{resolution === 'month' && metric === 'temp' ? 'Fläche: tiefster bis höchster Wert des Monats. ' : resolution === 'day' && metric === 'temp' ? 'Fläche: Tagestiefst- bis -höchstwert. ' : ''}Tageswerte: Bright Sky (Deutscher Wetterdienst), einmal geladen bleiben sie auf diesem Gerät gespeichert.</p>
    </div>
  )
}
