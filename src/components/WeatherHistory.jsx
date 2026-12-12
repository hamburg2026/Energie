import { useState } from 'react'
import { useData } from '../DataContext'
import { climateYears, yearSummary, monthlyNormals, normalYear, MONTHS, trend } from '../weatherStats'
import { fmtDec, fmtInt } from '../fmt'
import { BarChart, LineChart } from './Charts'
import { Stat, Empty } from './ui'
import WeatherTimeline from './WeatherTimeline'
import YearCompare from './YearCompare'

const C = { year: '#e0622a', normal: '#9ca3af', rain: '#2a78d6', sun: '#eda100', frost: '#60a5fa', summer: '#eb6834', cold: '#2a78d6' }

function delta(v, n, unit, digits = 0, pct = false) {
  if (v == null || n == null) return ''
  if (pct) { const p = ((v - n) / n) * 100; return `${p >= 0 ? '+' : '−'}${fmtInt(Math.abs(p))} % zum Mittel` }
  const d = v - n
  return `${d >= 0 ? '+' : '−'}${fmtDec(Math.abs(d), digits)} ${unit} zum Mittel`
}

export default function WeatherHistory({ onNavigate }) {
  const { climate, settings } = useData()
  const years = climateYears(climate)
  const lastComplete = [...years].reverse().find((y) => yearSummary(climate, y).complete) || years[years.length - 1]
  const [year, setYear] = useState(lastComplete)
  const [fromY, setFromY] = useState(years[0])
  const [toY, setToY] = useState(years[years.length - 1])
  if (!years.length) return <div className="module"><Empty>Noch keine Wetterdaten. Unter Einstellungen lassen sich Daten laden.</Empty></div>

  const ys = yearSummary(climate, year)
  const normals = monthlyNormals(climate)
  const ny = normalYear(normals)
  const nm = normals.months
  const monthVal = (f) => MONTHS.map((_, i) => ys.months.find((e) => e.m === i + 1)?.[f] ?? null)
  const normVal = (f) => nm.map((e) => e[f])
  const all = years.filter((y) => y >= fromY && y <= toY).map((y) => yearSummary(climate, y))
  const full = all.filter((s) => s.complete)
  const avg = (f) => (full.length ? full.reduce((a, s) => a + s[f], 0) / full.length : null)
  const ext = (f, dir) => (full.length ? full.reduce((a, s) => ((dir > 0 ? s[f] > a[f] : s[f] < a[f]) ? s : a)) : null)
  const tTrend = full.length >= 5 ? trend(full.map((s) => [s.year, s.t])) : null
  const rTrend = full.length >= 5 ? trend(full.map((s) => [s.year, s.rain])) : null
  const trendNote = full.length < 10 ? ' (kurzer Zeitraum, nur grob)' : ''
  const yLabel = (s) => `${s.year}${s.complete ? '' : '*'}`
  const partialNote = !ys.complete ? ` (${ys.count} Monate)` : ''
  const normalLabel = `Mittel ${normals.from}–${normals.to}`

  return (
    <>
      <div className="toolbar">
        <label className="field">
          <span className="field-label">Jahr</span>
          <select value={year} onChange={(e) => setYear(+e.target.value)}>
            {[...years].reverse().map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        <p className="muted small">Station {settings.locationName} · Vergleich mit dem {normalLabel} · Quelle: Deutscher Wetterdienst</p>
      </div>

      <div className="dashboard-grid">
        <Stat label={`Mitteltemperatur ${year}${partialNote}`} value={`${fmtDec(ys.t, 1)} °C`} sub={ys.complete ? delta(ys.t, ny.t, '°C', 1) : 'Jahr noch nicht vollständig'} accent={C.year} />
        <Stat label="Niederschlag" value={`${fmtInt(ys.rain)} l/m²`} sub={ys.complete ? delta(ys.rain, ny.rain, '', 0, true) : ''} accent={C.rain} />
        <Stat label="Sonnenstunden" value={fmtInt(ys.sun)} sub={ys.complete ? delta(ys.sun, ny.sun, '', 0, true) : ''} accent={C.sun} />
        <Stat label="Frosttage / Eistage" value={`${fmtInt(ys.frost)} / ${fmtInt(ys.ice)}`} sub={`Mittel ${fmtInt(ny.frost)} / ${fmtInt(ny.ice)}`} accent={C.frost} />
        <Stat label="Sommertage / heiße Tage" value={`${fmtInt(ys.summer)} / ${fmtInt(ys.hot)}`} sub={`Mittel ${fmtInt(ny.summer)} / ${fmtInt(ny.hot)}`} accent={C.summer} />
        <Stat label="Extremwerte" value={`${fmtDec(ys.tmin, 1)} / ${fmtDec(ys.tmax, 1)} °C`} sub="tiefster / höchster Wert" />
        <Stat label="Gradtage (Heizbedarf)" value={fmtInt(ys.gtz)} sub={ys.complete ? delta(ys.gtz, ny.gtz, '', 0, true) : ''} />
      </div>

      <WeatherTimeline />
      <YearCompare />

      <div className="module">
        <h2>Temperaturverlauf {year}</h2>
        <LineChart title="Monatsmitteltemperatur (°C)" labels={MONTHS}
          series={[{ name: String(year), color: C.year, values: monthVal('t') }, { name: normalLabel, color: C.normal, values: normVal('t'), dashed: true }]}
          format={(v, axis) => fmtDec(v, axis ? 0 : 1)} />
        <LineChart title="Tiefst- und Höchstwerte je Monat (°C)" labels={MONTHS} height={230}
          series={[{ name: 'Höchstwert', color: C.summer, values: monthVal('tmax') }, { name: 'Tiefstwert', color: C.cold, values: monthVal('tmin') }]}
          format={(v, axis) => fmtDec(v, axis ? 0 : 1)} />
      </div>

      <div className="module">
        <h2>Niederschlag und Sonne {year}</h2>
        <BarChart title="Niederschlag pro Monat (l/m²)" labels={MONTHS}
          series={[{ name: String(year), color: C.rain, values: monthVal('rain') }, { name: normalLabel, color: '#c7d2fe', values: normVal('rain') }]}
          format={(v) => fmtInt(v)} />
        <BarChart title="Sonnenstunden pro Monat" labels={MONTHS}
          series={[{ name: String(year), color: C.sun, values: monthVal('sun') }, { name: normalLabel, color: '#fde68a', values: normVal('sun') }]}
          format={(v) => fmtInt(v)} />
      </div>

      <div className="module">
        <h2>Zeitraum auswerten</h2>
        <div className="form-row">
          <label className="field"><span className="field-label">Von</span>
            <select value={fromY} onChange={(e) => { const v = +e.target.value; setFromY(v); if (v > toY) setToY(v) }}>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
          <label className="field"><span className="field-label">Bis</span>
            <select value={toY} onChange={(e) => { const v = +e.target.value; setToY(v); if (v < fromY) setFromY(v) }}>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
          <p className="muted small" style={{ margin: '0 0 0.6rem' }}>{all.length} Jahre, davon {full.length} vollständig (für Mittelwerte und Trend)</p>
        </div>
        {full.length > 0 && (
          <div className="dashboard-grid compact">
            <Stat label="Ø Jahrestemperatur" value={`${fmtDec(avg('t'), 1)} °C`} sub={tTrend != null ? `Trend ${tTrend >= 0 ? '+' : '−'}${fmtDec(Math.abs(tTrend * 10), 1)} °C pro Jahrzehnt${trendNote}` : ''} accent={C.year} />
            <Stat label="Ø Niederschlag pro Jahr" value={`${fmtInt(avg('rain'))} l/m²`} sub={rTrend != null ? `Trend ${rTrend >= 0 ? '+' : '−'}${fmtInt(Math.abs(rTrend * 10))} l/m² pro Jahrzehnt${trendNote}` : ''} accent={C.rain} />
            <Stat label="Ø Sonnenstunden pro Jahr" value={fmtInt(avg('sun'))} accent={C.sun} />
            <Stat label="Ø Frost- / Sommertage" value={`${fmtInt(avg('frost'))} / ${fmtInt(avg('summer'))}`} />
            <Stat label="Wärmstes / kältestes Jahr" value={`${ext('t', 1).year} / ${ext('t', -1).year}`} sub={`${fmtDec(ext('t', 1).t, 1)} / ${fmtDec(ext('t', -1).t, 1)} °C`} />
            <Stat label="Nassestes / trockenstes Jahr" value={`${ext('rain', 1).year} / ${ext('rain', -1).year}`} sub={`${fmtInt(ext('rain', 1).rain)} / ${fmtInt(ext('rain', -1).rain)} l/m²`} />
          </div>
        )}
        <BarChart title="Jahresmitteltemperatur (°C)" labels={all.map(yLabel)} height={230}
          series={[{ name: 'Temperatur', color: C.year, values: all.map((s) => s.t), colors: all.map((s) => (s.year === year ? C.year : '#f4b393')) }]}
          format={(v, axis) => fmtDec(v, axis ? 0 : 1)} />
        <BarChart title="Niederschlag pro Jahr (l/m²)" labels={all.map(yLabel)} height={230}
          series={[{ name: 'Niederschlag', color: C.rain, values: all.map((s) => s.rain), colors: all.map((s) => (s.year === year ? C.rain : '#9cc3f0')) }]}
          format={(v) => fmtInt(v)} />
        <BarChart title="Sonnenstunden pro Jahr" labels={all.map(yLabel)} height={230}
          series={[{ name: 'Sonne', color: C.sun, values: all.map((s) => s.sun), colors: all.map((s) => (s.year === year ? C.sun : '#f6d58a')) }]}
          format={(v) => fmtInt(v)} />
        <BarChart title="Frosttage und Sommertage pro Jahr" labels={all.map(yLabel)} height={240}
          series={[{ name: 'Frosttage', color: C.frost, values: all.map((s) => s.frost) }, { name: 'Sommertage', color: C.summer, values: all.map((s) => s.summer) }]}
          format={(v) => fmtInt(v)} />
        <BarChart title="Gradtage pro Jahr (Heizbedarf)" labels={all.map(yLabel)} height={230}
          series={[{ name: 'Gradtage', color: '#334155', values: all.map((s) => s.gtz) }]}
          format={(v) => fmtInt(v)} />
        <p className="muted small">* Jahr unvollständig. Sommertag: Höchstwert ab 25 °C, heißer Tag ab 30 °C, Frosttag: Tiefstwert unter 0 °C, Eistag: Höchstwert unter 0 °C.</p>
      </div>

      <div className="module">
        <h2>Monatswerte {year}</h2>
        <div className="table-wrapper">
          <table>
            <thead><tr><th>Monat</th><th className="num">Ø Temp.</th><th className="num">Min</th><th className="num">Max</th><th className="num">Niederschlag</th><th className="num">Sonne (h)</th><th className="num">Frost</th><th className="num">Sommer</th><th className="num">Gradtage</th></tr></thead>
            <tbody>
              {ys.months.map((e) => (
                <tr key={e.m}>
                  <td>{MONTHS[e.m - 1]}{e.days ? <span className="badge badge-warn">{e.days} Tage</span> : null}</td>
                  <td className="num">{fmtDec(e.t, 1)} °C</td>
                  <td className="num">{fmtDec(e.tmin, 1)}</td>
                  <td className="num">{fmtDec(e.tmax, 1)}</td>
                  <td className="num">{fmtDec(e.rain, 1)} l/m²</td>
                  <td className="num">{fmtInt(e.sun)}</td>
                  <td className="num">{fmtInt(e.frost)}</td>
                  <td className="num">{fmtInt(e.summer)}</td>
                  <td className="num">{fmtInt(e.gtz)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button className="btn-secondary" style={{ marginTop: '0.75rem' }} onClick={() => onNavigate('settings')}>Wetterdaten aktualisieren</button>
      </div>
    </>
  )
}
