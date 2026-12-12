import { useState } from 'react'
import { useData } from '../DataContext'
import { climateYears, yearSummary, monthlyNormals, normalYear, MONTHS } from '../weatherStats'
import { fmtDec, fmtInt } from '../fmt'
import { BarChart, LineChart } from './Charts'
import { Stat, Empty } from './ui'
import WeatherTimeline from './WeatherTimeline'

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
  if (!years.length) return <div className="module"><Empty>Noch keine Wetterdaten. Unter Einstellungen lassen sich Daten laden.</Empty></div>

  const ys = yearSummary(climate, year)
  const normals = monthlyNormals(climate)
  const ny = normalYear(normals)
  const nm = normals.months
  const monthVal = (f) => MONTHS.map((_, i) => ys.months.find((e) => e.m === i + 1)?.[f] ?? null)
  const normVal = (f) => nm.map((e) => e[f])
  const all = years.map((y) => yearSummary(climate, y))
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
        <h2>Jahre im Vergleich</h2>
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
