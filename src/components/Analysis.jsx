import { useState } from 'react'
import { useData } from '../DataContext'
import { MEDIA, periods, forecast, fmtDate, normalYearGtz, yearlyBlocks } from '../calc'
import { fmtInt, fmtDec } from '../fmt'
import { BarChart } from './Charts'
import { Stat, Empty } from './ui'

const yr = (d) => d.slice(2, 4)
const labelOf = (p) => `${yr(p.from)}/${yr(p.to)}${p.partial ? '*' : ''}`
const shortLabel = (p) => `${p.to.slice(8, 10)}.${p.to.slice(5, 7)}.`

export default function Analysis() {
  const { meters, readings, climate, settings } = useData()
  const [meterId, setMeterId] = useState(meters[0]?.id)
  const meter = meters.find((m) => m.id === meterId) || meters[0]
  if (!meter) return <div className="module"><h2>Verbrauch</h2><Empty>Noch keine Zähler und Ablesungen.</Empty></div>
  const md = MEDIA[meter.medium]
  const ps = periods(meter, readings, climate)
  const fc = forecast(meter, readings, climate)
  const weather = md.weather && ps.some((p) => p.perGtz != null)
  const blocks = yearlyBlocks(ps.filter((p) => !p.negative), climate, weather)
  const long = blocks.filter((b) => !b.partial)
  const recentShort = ps.filter((p) => p.days < 70).slice(-13)
  const avgPerGtz = weather && long.length ? long.reduce((s, p) => s + p.energy, 0) / long.reduce((s, p) => s + p.gtz, 0) : null
  const estDays = ps.reduce((s, p) => s + (p.climateEstimatedDays || 0), 0)

  return (
    <>
      {meters.length > 1 && (
        <div className="chip-row">
          {meters.map((m) => (
            <button key={m.id} className={`chip${m.id === meter.id ? ' active' : ''}`} onClick={() => setMeterId(m.id)}>{MEDIA[m.medium].icon} {m.name}</button>
          ))}
        </div>
      )}
      <div className="dashboard-grid">
        <Stat label="Prognose pro Jahr" value={fc ? `${fmtInt(fc.annual)} ${md.unit}` : '–'} sub={fc ? (fc.weatherAdjusted ? 'witterungsbereinigt, Normaljahr' : 'hochgerechnet aus letztem Jahr') : 'mind. zwei Ablesungen nötig'} />
        <Stat label="Letzte 12 Monate" value={fc ? `${fmtInt(fc.actualAnnual)} ${md.unit}` : '–'} sub={fc ? `${fmtDate(fc.from)} – ${fmtDate(fc.to)}, auf 365 Tage` : ''} />
        {weather && <Stat label="Verbrauch pro Gradtag" value={fc?.perGtz ? `${fmtDec(fc.perGtz, 2)} ${md.unit}` : '–'} sub={avgPerGtz ? `Mittel aller Jahre: ${fmtDec(avgPerGtz, 2)}` : ''} />}
        {weather && <Stat label="Gradtage Normaljahr" value={fmtInt(normalYearGtz(climate))} sub={settings.locationName} />}
      </div>

      <div className="module">
        <h2>Verbrauch pro Jahr</h2>
        {blocks.length ? (
          <BarChart
            title={`${md.label}: Verbrauch je Ablesejahr, auf 365 Tage umgerechnet (${md.unit})`}
            labels={blocks.map(labelOf)}
            series={[{ name: 'Verbrauch', color: md.color, values: blocks.map((p) => p.annual) }]}
            format={(v) => fmtInt(v)}
          />
        ) : <Empty>Mindestens zwei Ablesungen nötig.</Empty>}
        {weather && (
          <BarChart
            title={`${md.label} pro Gradtag (${md.unit}) – macht kalte und milde Zeiträume vergleichbar`}
            labels={blocks.map(labelOf)}
            series={[{ name: 'pro Gradtag', color: '#334155', values: blocks.map((p) => p.perGtz) }]}
            format={(v, axis) => fmtDec(v, axis ? 0 : 1)}
          />
        )}
        {blocks.some((b) => b.partial) && <p className="muted small">* Zeitraum kürzer als ein Jahr, hochgerechnet.</p>}
        {recentShort.length >= 2 && (
          <BarChart
            title={`Verbrauch pro Tag zwischen den letzten Ablesungen (${md.unit})`}
            labels={recentShort.map(shortLabel)}
            series={[{ name: 'pro Tag', color: md.color, values: recentShort.map((p) => p.perDay) }]}
            format={(v) => fmtDec(v, 0)}
          />
        )}
      </div>

      {weather && long.length > 0 && (
        <div className="module">
          <h2>Temperaturen in den Abrechnungsjahren</h2>
          <BarChart
            title={`Mittlere Außentemperatur ${settings.locationName} (°C)`}
            labels={long.map(labelOf)}
            series={[
              { name: 'Winter (Dez–Feb)', color: '#2a78d6', values: long.map((p) => p.winterT) },
              { name: 'Sommer (Jun–Aug)', color: '#eb6834', values: long.map((p) => p.summerT) },
            ]}
            format={(v, axis) => fmtDec(v, axis ? 0 : 1)}
          />
          <p className="muted small">Im Sommer ist die Heizung meist aus, dann verbraucht nur das Warmwasser Gas. Für den Verbrauch zählen vor allem die Winter.</p>
        </div>
      )}

      <div className="module">
        <h2>Zeiträume</h2>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Zeitraum</th><th className="num">Tage</th><th className="num">Verbrauch</th><th className="num">pro Tag</th><th className="num">auf 365 Tage</th>
                {weather && <><th className="num">Gradtage</th><th className="num">pro Gradtag</th><th className="num">Ø Temp.</th></>}
              </tr>
            </thead>
            <tbody>
              {[...ps].reverse().map((p) => (
                <tr key={p.from}>
                  <td>{fmtDate(p.from)} – {fmtDate(p.to)}{p.estimated && <span className="badge badge-warn">geschätzt</span>}{p.negative && <span className="badge badge-warn">Stand kleiner</span>}</td>
                  <td className="num">{p.days}</td>
                  <td className="num">{fmtInt(p.energy)} {md.unit}</td>
                  <td className="num">{fmtDec(p.perDay, 1)}</td>
                  <td className="num">{p.days >= 60 ? fmtInt(p.annual) : '–'}</td>
                  {weather && <><td className="num">{fmtInt(p.gtz)}{p.climateEstimatedDays ? '*' : ''}</td><td className="num">{fmtDec(p.perGtz, 2)}</td><td className="num">{fmtDec(p.meanT, 1)} °C</td></>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {weather && estDays > 0 && <p className="muted small">* Für einige Tage fehlen Wetterdaten; dort sind langjährige Mittelwerte eingesetzt. Unter Einstellungen lassen sich aktuelle Daten laden.</p>}
        {meter.medium === 'gas' && <p className="muted small">Gradtag: 20 °C minus Tagesmitteltemperatur an Tagen unter 15 °C (VDI 2067). Wetterdaten: Deutscher Wetterdienst.</p>}
      </div>
    </>
  )
}
