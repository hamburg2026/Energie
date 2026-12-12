import { useEffect, useState } from 'react'
import { useData } from '../DataContext'
import { climateYears, yearSummary, monthlyNormals, monthlySeries, normalSeries, dailySeries, METRIC_DEFS, MONTHS, DAY_TICKS } from '../weatherStats'
import { loadDaily } from '../weather'
import { todayISO } from '../calc'
import { fmtDec } from '../fmt'
import { BarChart, LineChart } from './Charts'

const DAY_LABELS = (() => { const out = []; [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].forEach((n, m) => { for (let d = 1; d <= n; d++) out.push(`${d}. ${MONTHS[m]}`) }); return out })()
const PALETTE = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948']

export default function YearCompare() {
  const { climate, settings, dailyWeather, mergeDaily } = useData()
  const years = climateYears(climate)
  const now = +todayISO().slice(0, 4)
  const [sel, setSel] = useState(() => [now, 2020].filter((y) => years.includes(y)))
  const [withNormal, setWithNormal] = useState(true)
  const [metric, setMetric] = useState('t')
  const [view, setView] = useState('line')
  const [mode, setMode] = useState('month')
  const [loading, setLoading] = useState(null)
  const [error, setError] = useState('')
  const def = METRIC_DEFS[metric]
  const cumulative = mode === 'cum' && def.cumulative
  const daily = mode === 'day'
  const normals = monthlyNormals(climate)
  const colorOf = (y) => PALETTE[[...years].reverse().indexOf(y) % PALETTE.length]

  const toggle = (y) => setSel((p) => (p.includes(y) ? p.filter((x) => x !== y) : [...p, y].sort()).slice(-8))

  // Tageswerte der gewählten Jahre nachladen
  const loc = `${settings.lat},${settings.lon}`
  const store = dailyWeather?.loc === loc ? dailyWeather : { loc, months: {} }
  const neededMonths = daily ? sel.flatMap((y) => MONTHS.map((_, i) => `${y}-${String(i + 1).padStart(2, '0')}`)).filter((k) => k <= todayISO().slice(0, 7) && !store.months[k]) : []
  useEffect(() => {
    if (!daily || !neededMonths.length || loading) return
    let cancelled = false
    setLoading({ i: 0, n: neededMonths.length }); setError('')
    loadDaily({ cache: store, settings, months: neededMonths, onProgress: (i, n) => !cancelled && setLoading({ i, n }) })
      .then((s) => !cancelled && mergeDaily(s))
      .catch((e) => !cancelled && setError(`Tageswerte konnten nicht geladen werden (${e.message}).`))
      .finally(() => !cancelled && setLoading(null))
    return () => { cancelled = true }
  }, [daily, neededMonths.join(','), loc])

  const smooth = daily && !def.cumulative ? 7 : 0
  const series = sel.map((y) => ({
    name: String(y), color: colorOf(y),
    values: daily ? dailySeries(store, y, metric, { smooth, cumulative: def.cumulative }) : monthlySeries(climate, y, metric, cumulative),
  }))
  if (withNormal && !daily) series.push({ name: `Mittel ${normals.from}–${normals.to}`, color: '#9ca3af', values: normalSeries(normals, metric, cumulative), dashed: view === 'line' })
  const fmt = (v, axis) => fmtDec(v, axis ? 0 : def.digits)
  const unit = def.unit ? ` (${def.unit})` : ''
  const title = daily
    ? `${def.label}${unit} – ${def.cumulative ? 'aufsummiert über das Jahr' : 'Tageswerte, gleitendes 7-Tage-Mittel'}`
    : `${def.label}${unit}${cumulative ? ' – aufsummiert über das Jahr' : ' je Monat'}`

  const summary = sel.map((y) => ({ y, s: yearSummary(climate, y) }))

  return (
    <div className="module">
      <h2>Jahre vergleichen</h2>
      <div className="chip-row">
        {[...years].reverse().map((y) => (
          <button key={y} className={`chip year-chip${sel.includes(y) ? ' active' : ''}`} style={sel.includes(y) ? { background: colorOf(y), borderColor: colorOf(y) } : undefined} onClick={() => toggle(y)}>{y}</button>
        ))}
        <label className="check-chip"><input type="checkbox" checked={withNormal} onChange={(e) => setWithNormal(e.target.checked)} disabled={daily} /> Mittel</label>
      </div>
      <div className="form-row">
        <label className="field"><span className="field-label">Wert</span>
          <select value={metric} onChange={(e) => setMetric(e.target.value)}>
            {Object.entries(METRIC_DEFS).map(([k, d]) => <option key={k} value={k}>{d.label}</option>)}
          </select>
        </label>
        <label className="field"><span className="field-label">Darstellung</span>
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="month">Monatswerte</option>
            <option value="cum" disabled={!def.cumulative}>Aufsummiert (Monate)</option>
            <option value="day">Tageswerte</option>
          </select>
        </label>
        {!daily && (
          <div className="btn-group seg" role="group" aria-label="Diagrammart">
            <button className={view === 'line' ? '' : 'btn-secondary'} onClick={() => setView('line')}>Kurven übereinander</button>
            <button className={view === 'bar' ? '' : 'btn-secondary'} onClick={() => setView('bar')}>Balken nebeneinander</button>
          </div>
        )}
      </div>
      {loading && <p className="muted small">Lade Tageswerte {loading.i}/{loading.n} …</p>}
      {error && <p className="small form-error">{error}</p>}
      {!sel.length ? <p className="empty">Bitte mindestens ein Jahr auswählen.</p>
        : view === 'bar' && !daily
          ? <BarChart title={title} labels={MONTHS} series={series} format={fmt} height={300} />
          : <LineChart title={title} labels={daily ? DAY_LABELS : MONTHS} xTicks={daily ? DAY_TICKS : undefined}
              series={series} format={fmt} height={300} dots={!daily} zeroBased={!['t', 'tmin', 'tmax'].includes(metric)} />}

      {sel.length > 0 && (
        <div className="table-wrapper">
          <table>
            <thead><tr><th>Jahr</th><th className="num">Ø Temp.</th><th className="num">Niederschlag</th><th className="num">Sonne (h)</th><th className="num">Frosttage</th><th className="num">Sommertage</th><th className="num">Gradtage</th><th className="num">Min / Max</th></tr></thead>
            <tbody>
              {summary.map(({ y, s }) => (
                <tr key={y}>
                  <td><i className="dot" style={{ background: colorOf(y) }} />{y}{s.complete ? '' : ` (${s.count} Mon.)`}</td>
                  <td className="num">{fmtDec(s.t, 1)} °C</td><td className="num">{fmtDec(s.rain, 0)} l/m²</td><td className="num">{fmtDec(s.sun, 0)}</td>
                  <td className="num">{fmtDec(s.frost, 0)}</td><td className="num">{fmtDec(s.summer, 0)}</td><td className="num">{fmtDec(s.gtz, 0)}</td>
                  <td className="num">{fmtDec(s.tmin, 1)} / {fmtDec(s.tmax, 1)} °C</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small">Bis zu acht Jahre gleichzeitig. Unvollständige Jahre zeigen nur die vorhandenen Monate.{daily ? ' Tageswerte werden einmal geladen und auf diesem Gerät gespeichert.' : ''}</p>
    </div>
  )
}
