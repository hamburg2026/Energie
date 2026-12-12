import { useState } from 'react'
import { useData } from '../DataContext'
import { MEDIA, forecast, recommend, tariffCost, effectivePrice, fmtDate, parseNum } from '../calc'
import { fmtEur0, fmtInt, fmtNum } from '../fmt'
import { MediumTabs, RecCard, Stat, Empty } from './ui'
import { KINDS } from './Tariffs'

const PORTALS = {
  gas: [['Verivox', 'https://www.verivox.de/gas/'], ['Check24', 'https://www.check24.de/gas/'], ['Finanztip-Empfehlungen', 'https://www.finanztip.de/gaspreisvergleich/']],
  strom: [['Verivox', 'https://www.verivox.de/strom/'], ['Check24', 'https://www.check24.de/strom/'], ['Finanztip-Empfehlungen', 'https://www.finanztip.de/stromvergleich/']],
  wasser: [],
}

export function useForecastFor(medium) {
  const { meters, readings, climate } = useData()
  const ms = meters.filter((m) => m.medium === medium)
  let total = null
  for (const m of ms) {
    const f = forecast(m, readings, climate)
    if (f) total = (total || 0) + f.annual
  }
  return total
}

export default function TariffCheck() {
  const { tariffs, settings, activeMedia } = useData()
  const [medium, setMedium] = useState(activeMedia[0]?.id || 'gas')
  const md = MEDIA[medium]
  const auto = useForecastFor(medium)
  const [override, setOverride] = useState('')
  const consumption = parseNum(override) ?? (auto ? Math.round(auto / 100) * 100 : null)
  const rec = recommend({ tariffs, medium, consumption, threshold: settings.threshold })
  const price = (eff) => (eff == null ? '–' : md.unit === 'kWh' ? `${fmtNum(eff * 100, 2)} ct/kWh` : `${fmtNum(eff, 2)} €/m³`)

  const rows = []
  if (rec.now && consumption) rows.push({ label: `Heute: ${rec.now.provider} ${rec.now.name || ''}`, t: rec.now, own: true })
  if (rec.next && consumption) rows.push({ label: `Ab ${fmtDate(rec.next.validFrom)}: ${rec.next.provider} ${rec.next.name || ''}`, t: rec.next, own: true })
  for (const o of rec.offers || []) rows.push({ label: `${o.t.provider} ${o.t.name || ''}`, t: o.t })
  rows.forEach((r) => { r.cost = tariffCost(r.t, consumption); r.eff = effectivePrice(r.t, consumption); r.diff = rec.basisCost != null ? r.cost - rec.basisCost : null })

  return (
    <>
      <MediumTabs value={medium} onChange={(m) => { setMedium(m); setOverride('') }} />
      <div className="dashboard-grid">
        <Stat label="Jahresverbrauch für den Vergleich" value={consumption ? `${fmtInt(consumption)} ${md.unit}` : '–'} sub={override ? 'eigene Angabe' : auto ? 'Prognose aus deinen Ablesungen' : 'keine Prognose möglich'} />
        <Stat label="Kosten mit deinem Tarif" value={rec.basisCost ? fmtEur0(rec.basisCost) : '–'} sub={rec.basis ? `${rec.next ? 'ab ' + fmtDate(rec.next.validFrom) : 'aktueller Preis'} · ${price(effectivePrice(rec.basis, consumption))} effektiv` : ''} accent={md.color} />
        <Stat label="Wechsel lohnt ab" value={rec.breakEven ? price(rec.breakEven) : '–'} sub={`effektiv, bei mindestens ${settings.threshold} € Ersparnis`} />
      </div>
      <div className="module">
        <h2>Empfehlung</h2>
        <RecCard level={rec.level}><strong>{rec.headline}</strong></RecCard>
        {rec.notes.length > 0 && <ul className="notes">{rec.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
        <div className="form-row" style={{ marginTop: '0.75rem' }}>
          <label className="field">
            <span className="field-label">Anderen Jahresverbrauch durchrechnen ({md.unit})</span>
            <input inputMode="numeric" value={override} onChange={(e) => setOverride(e.target.value)} placeholder={auto ? fmtInt(Math.round(auto / 100) * 100) : ''} />
          </label>
        </div>
        <p className="muted small">Rechenhilfe, keine Energie- oder Finanzberatung. Angebotspreise hängen von Postleitzahl und Verbrauch ab.</p>
      </div>

      <div className="module">
        <h2>Kostenvergleich pro Jahr</h2>
        {rows.length && consumption ? (
          <div className="table-wrapper">
            <table>
              <thead><tr><th>Tarif</th><th className="num">Jahreskosten</th><th className="num">effektiv</th><th className="num">gegenüber deinem Tarif</th><th>Art</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label} className={r.own ? 'row-current' : ''}>
                    <td>{r.label}</td>
                    <td className="num"><strong>{fmtEur0(r.cost)}</strong></td>
                    <td className="num">{price(r.eff)}</td>
                    <td className={`num ${r.diff < -0.5 ? 'pos' : r.diff > 0.5 ? 'neg' : ''}`}>{r.diff == null || r.own ? '–' : `${r.diff > 0 ? '+' : '−'}${fmtEur0(Math.abs(r.diff))}`}</td>
                    <td>{KINDS[r.t.kind]}{r.t.minTerm ? ` · ${r.t.minTerm} Mon.` : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty>Für den Vergleich braucht es einen eigenen Tarif und einen Jahresverbrauch.</Empty>}
        {PORTALS[medium].length > 0 && (
          <p className="small" style={{ marginTop: '0.75rem' }}>
            Neue Angebote suchen{consumption ? ` mit ${fmtInt(consumption)} ${md.unit}` : ''}:{' '}
            {PORTALS[medium].map(([n, u], i) => <span key={n}>{i ? ' · ' : ''}<a href={u} target="_blank" rel="noreferrer">{n}</a></span>)}
          </p>
        )}
      </div>
    </>
  )
}
