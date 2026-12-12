import { useState } from 'react'
import { useData } from '../DataContext'
import { MEDIA, ownTariffs, todayISO, addDays, daysBetween } from '../calc'
import { fmtNum, fmtEur0 } from '../fmt'
import { BarChart, StepChart } from './Charts'
import { MediumTabs, Empty } from './ui'

export default function PriceHistory() {
  const { tariffs, invoices, activeMedia } = useData()
  const [medium, setMedium] = useState(activeMedia[0]?.id || 'gas')
  const md = MEDIA[medium]
  const kwh = md.unit === 'kWh'
  const own = ownTariffs(tariffs, medium)
  const inv = invoices.filter((i) => i.medium === medium).sort((a, b) => a.from.localeCompare(b.from))
  const last = own[own.length - 1]
  const end = last && last.validFrom > todayISO() ? addDays(last.validFrom, 180) : todayISO()
  const pFmt = (v, axis) => (kwh ? fmtNum(v * 100, axis ? 0 : 2) : fmtNum(v, 2))

  return (
    <>
      <MediumTabs value={medium} onChange={setMedium} />
      <div className="module">
        <h2>Preisentwicklung deines Tarifs</h2>
        {own.length ? (
          <>
            <StepChart title={`Arbeitspreis brutto (${md.priceUnit})`} endDate={end}
              series={[{ name: 'Arbeitspreis', color: md.color, points: own.map((t) => ({ date: t.validFrom, value: t.ap })) }]}
              format={pFmt} />
            <StepChart title="Grundpreis brutto (€ pro Jahr)" endDate={end} height={200}
              series={[{ name: 'Grundpreis', color: '#334155', points: own.map((t) => ({ date: t.validFrom, value: t.gp })) }]}
              format={(v) => fmtNum(v, 0)} />
          </>
        ) : <Empty>Noch keine Tarifpreise erfasst.</Empty>}
      </div>
      <div className="module">
        <h2>Tatsächlich gezahlt laut Rechnungen</h2>
        {inv.length ? (
          <>
            <BarChart title={`Effektiver Preis inkl. Grundpreis und Entlastungen (${md.priceUnit})`}
              labels={inv.map((i) => `${i.from.slice(2, 4)}/${i.to.slice(2, 4)}`)}
              series={[{ name: 'effektiv', color: md.color, values: inv.map((i) => (i.amount - (i.relief || 0)) / i.consumption) }]}
              format={pFmt} />
            <BarChart title="Kosten pro Jahr (auf 365 Tage umgerechnet, €)" height={220}
              labels={inv.map((i) => `${i.from.slice(2, 4)}/${i.to.slice(2, 4)}`)}
              series={[{ name: 'Kosten', color: '#334155', values: inv.map((i) => ((i.amount - (i.relief || 0)) / (daysBetween(i.from, i.to) + 1)) * 365) }]}
              format={(v) => fmtEur0(v)} />
          </>
        ) : <Empty>Noch keine Rechnungen erfasst.</Empty>}
      </div>
    </>
  )
}
