import { useEffect, useState } from 'react'
import { useData } from '../DataContext'
import { MEDIA, forecast, recommend, readingsFor, periods, yearlyBlocks, ownTariffs, fmtDate, todayISO, daysBetween, daysInMonth, tariffCost, addDays } from '../calc'
import { fmtEur0, fmtInt, fmtDec, fmtNum } from '../fmt'
import { fetchCurrent, loadDaily, aggregateDays } from '../weather'
import { monthlyNormals, monthlySeries, normalSeries, MONTHS } from '../weatherStats'
import { ReadingForm } from './Readings'
import { RecCard, Empty } from './ui'
import { BarChart, StepChart, LineChart } from './Charts'
import { syncStatus } from './Sync'

// Ist-Wert eines Monats: Tageswerte (falls geladen) vor Monatswerten
function monthActual(key, climate, daily) {
  const d = daily?.months?.[key]?.days
  if (d?.length) return aggregateDays(d)
  return climate[key] || null
}

function WeatherNow({ onNavigate }) {
  const { settings, climate, dailyWeather, mergeDaily } = useData()
  const [now, setNow] = useState(null)
  const [err, setErr] = useState('')
  const today = todayISO()
  const curKey = today.slice(0, 7)
  useEffect(() => {
    let off = false
    fetchCurrent(settings).then((d) => !off && setNow(d)).catch((e) => !off && setErr(e.message))
    const loc = `${settings.lat},${settings.lon}`
    const store = dailyWeather?.loc === loc ? dailyWeather : { loc, months: {} }
    const e = store.months[curKey]
    if (!e || Date.now() - (e.fetchedAt || 0) > 3 * 3600 * 1000) {
      loadDaily({ cache: store, settings, months: [curKey] }).then((s) => !off && mergeDaily(s)).catch(() => {})
    }
    return () => { off = true }
  }, [settings.lat, settings.lon])

  const normals = monthlyNormals(climate)
  const m = +today.slice(5, 7), y = +today.slice(0, 4)
  const month = monthActual(curKey, climate, dailyWeather)
  const nm = normals.months[m - 1]
  const share = month ? (month.days || daysInMonth(y, m)) / daysInMonth(y, m) : 0

  // Heizsaison seit 1. September
  const startY = m >= 9 ? y : y - 1
  let act = 0, norm = 0, covered = true
  const seasonMonths = []
  for (let yy = startY, mm = 9; yy < y || (yy === y && mm <= m); ) {
    seasonMonths.push([yy, mm])
    mm++; if (mm > 12) { mm = 1; yy++ }
  }
  for (const [yy, mm] of seasonMonths) {
    const e = monthActual(`${yy}-${String(mm).padStart(2, '0')}`, climate, dailyWeather)
    if (!e) { covered = false; continue }
    const dim = daysInMonth(yy, mm)
    act += e.gtz
    norm += (normals.months[mm - 1].gtz || 0) * ((e.days || dim) / dim)
  }

  return (
    <div className="module">
      <div className="module-head"><h2>Wetter aktuell</h2><span className="muted small">{settings.locationName}</span></div>
      {now ? (
        <div className="now">
          <div className="now-main"><span className="now-icon" aria-hidden="true">{now.icon}</span><span className="now-temp">{fmtDec(now.t, 1)} °C</span></div>
          <div className="now-meta small">
            <div><strong>{now.text}</strong></div>
            {now.wind != null && <div>Wind {fmtInt(now.wind)} km/h</div>}
            {now.humidity != null && <div>Luftfeuchte {fmtInt(now.humidity)} %</div>}
            {now.rain != null && <div>Niederschlag letzte Stunde {fmtDec(now.rain, 1)} l/m²</div>}
            {now.at && <div className="muted">Stand {new Date(now.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</div>}
          </div>
        </div>
      ) : <p className="muted small">{err ? 'Aktuelles Wetter gerade nicht abrufbar.' : 'Lade aktuelles Wetter …'}</p>}
      <div className="mini-stats">
        <div>
          <div className="stat-label">{MONTHS[m - 1]} bisher</div>
          {month ? <>
            <div className="mini-value">{fmtDec(month.t, 1)} °C</div>
            <div className="stat-sub">Mittel {fmtDec(nm.t, 1)} °C · {fmtInt(month.rain)} l/m² Regen (Mittel bis heute {fmtInt(nm.rain * share)})</div>
          </> : <div className="stat-sub">Noch keine Daten für diesen Monat.</div>}
        </div>
        <div>
          <div className="stat-label">Heizsaison seit 1.9.</div>
          <div className="mini-value">{fmtInt(act)} Gradtage</div>
          <div className="stat-sub">{norm > 0 ? `${act >= norm ? '+' : '−'}${fmtInt(Math.abs((act / norm - 1) * 100))} % gegenüber Mittel (${fmtInt(norm)})` : ''}{!covered ? ' · unvollständig' : ''}</div>
        </div>
      </div>
      <button className="btn-secondary" onClick={() => onNavigate('weather')}>Zur Wetterhistorie</button>
    </div>
  )
}

export default function Dashboard({ onNavigate }) {
  const { meters, readings, setReadings, tariffs, climate, settings, activeMedia } = useData()
  const today = todayISO()

  if (!meters.length && !tariffs.length) {
    return (
      <div className="module">
        <h2>Willkommen</h2>
        <p>Diese App rechnet deine Energiekosten für Gas, Strom und Wasser aus Zählerständen, Tarifen und Rechnungen. Alle Daten bleiben in diesem Browser.</p>
        <div className="btn-row">
          <button onClick={() => onNavigate('dataBackup')}>Startdatei oder Sicherung einspielen</button>
          <button className="btn-secondary" onClick={() => onNavigate('sync')}>Aus iCloud einlesen</button>
          <button className="btn-secondary" onClick={() => onNavigate('readings')}>Ersten Zähler anlegen</button>
        </div>
      </div>
    )
  }

  const cards = activeMedia.map((md) => {
    const ms = meters.filter((m) => m.medium === md.id)
    let annual = null, lastDate = null, sinceLast = null
    for (const m of ms) {
      const f = forecast(m, readings, climate)
      if (f) annual = (annual || 0) + f.annual
      const l = readingsFor(m.id, readings).pop()
      if (l && (!lastDate || l.date > lastDate)) lastDate = l.date
    }
    const consumption = annual ? Math.round(annual / 100) * 100 : null
    const rec = recommend({ tariffs, medium: md.id, consumption, today, threshold: settings.threshold })
    return { md, consumption, lastDate, rec, cost: rec.basis && consumption ? tariffCost(rec.basis, consumption) : null, sinceLast }
  })
  const total = cards.reduce((s, c) => s + (c.cost || 0), 0)
  const due = meters.filter((m) => { const l = readingsFor(m.id, readings).pop(); return !l || daysBetween(l.date, today) > 31 })
  const sync = syncStatus()
  const syncAge = sync.last ? Math.floor((Date.now() - sync.last) / 86400000) : null

  // Verbrauchsverlauf der ersten Energieart mit genau einem Zähler
  const mainMeter = meters.find((m) => m.medium === 'gas') || meters[0]
  const md0 = mainMeter ? MEDIA[mainMeter.medium] : null
  const blocks = mainMeter ? yearlyBlocks(periods(mainMeter, readings, climate).filter((p) => !p.negative), climate, md0.weather) : []
  const recent = mainMeter ? readingsFor(mainMeter.id, readings).slice(-5).reverse() : []

  // Preisentwicklung
  const priceMedium = activeMedia.find((m) => ownTariffs(tariffs, m.id).length > 1)
  const own = priceMedium ? ownTariffs(tariffs, priceMedium.id) : []
  const kwh = priceMedium && priceMedium.unit === 'kWh'
  const nextT = own.find((t) => t.validFrom > today)
  const curT = [...own].reverse().find((t) => t.validFrom <= today)
  const endDate = nextT ? addDays(nextT.validFrom, 180) : today
  const pr = (t) => (t ? (kwh ? `${fmtNum(t.ap * 100, 2)} ct` : `${fmtNum(t.ap, 2)} €`) : '–')

  // Wetter dieses Jahr
  const y = +today.slice(0, 4)
  const normals = monthlyNormals(climate)
  const thisYear = monthlySeries(climate, y, 't')

  return (
    <>
      {sync.unsaved && sync.modified > 0 && (
        <div className="banner">
          <span>☁️ Änderungen seit {sync.meta.lastExportAt ? `dem letzten iCloud-Abgleich (${new Date(sync.meta.lastExportAt).toLocaleDateString('de-DE')})` : 'Beginn'} noch nicht in iCloud gesichert.</span>
          <button onClick={() => onNavigate('sync')}>Jetzt sichern</button>
        </div>
      )}
      {!sync.unsaved && syncAge != null && syncAge > 14 && (
        <div className="banner banner-info">
          <span>☁️ Letzter Abgleich vor {syncAge} Tagen. Vor dem Erfassen die aktuelle Datei aus iCloud einlesen, falls andere Geräte etwas geändert haben.</span>
          <button onClick={() => onNavigate('sync')}>Abgleichen</button>
        </div>
      )}

      <div className="dashboard-grid">
        {cards.map(({ md, consumption, lastDate, rec, cost }) => (
          <div key={md.id} className="stat-card medium-card" style={{ borderTopColor: md.color }}>
            <div className="stat-label">{md.icon} {md.label}</div>
            <div className="stat-value" style={{ color: md.color }}>{cost ? fmtEur0(cost) : '–'}<span className="per"> / Jahr</span></div>
            <div className="stat-sub">{consumption ? `${fmtInt(consumption)} ${md.unit} Jahresverbrauch` : 'noch keine Prognose'}</div>
            {rec.next && <div className="stat-sub">Preis ab {fmtDate(rec.next.validFrom)} eingerechnet</div>}
            {lastDate && <div className="stat-sub">Letzte Ablesung {fmtDate(lastDate)}</div>}
          </div>
        ))}
        <div className="stat-card">
          <div className="stat-label">{cards.length > 1 ? 'Gesamt' : 'Pro Monat'}</div>
          <div className="stat-value">{fmtEur0(cards.length > 1 ? total : total / 12)}<span className="per">{cards.length > 1 ? ' / Jahr' : ' / Monat'}</span></div>
          <div className="stat-sub">{cards.length > 1 ? `${fmtEur0(total / 12)} pro Monat` : 'als Abschlag einplanen'}</div>
        </div>
        {curT && (
          <div className="stat-card">
            <div className="stat-label">Arbeitspreis {priceMedium.label}</div>
            <div className="stat-value">{pr(curT)}<span className="per"> {kwh ? '/ kWh' : '/ m³'}</span></div>
            <div className="stat-sub">{nextT ? `ab ${fmtDate(nextT.validFrom)}: ${pr(nextT)} (${nextT.ap > curT.ap ? '+' : '−'}${fmtInt(Math.abs((nextT.ap / curT.ap - 1) * 100))} %)` : `seit ${fmtDate(curT.validFrom)}`}</div>
          </div>
        )}
      </div>

      <div className="dash-grid">
        <div className="module">
          <h2>Zählerstand erfassen</h2>
          {meters.length ? <ReadingForm meters={meters} compact onSave={(r) => setReadings((p) => [...p, r])} /> : <Empty>Noch kein Zähler angelegt.</Empty>}
          {due.length > 0 && <p className="muted small">Fällig: {due.map((m) => m.name).join(', ')}. Tipp: jeweils am Monatsersten ablesen.</p>}
          {recent.length > 0 && (
            <table className="mini-table">
              <tbody>
                {recent.map((r, i) => {
                  const prev = readingsFor(mainMeter.id, readings).filter((x) => x.date < r.date).pop()
                  const days = prev ? daysBetween(prev.date, r.date) : null
                  return <tr key={r.id}><td>{fmtDate(r.date)}</td><td className="num">{fmtNum(r.value, r.value % 1 ? 1 : 0)} {mainMeter.unit}</td><td className="num muted">{prev ? `+${fmtNum(r.value - prev.value, 0)} in ${days} Tagen` : ''}</td></tr>
                })}
              </tbody>
            </table>
          )}
        </div>

        <WeatherNow onNavigate={onNavigate} />

        {blocks.length > 0 && (
          <div className="module">
            <div className="module-head"><h2>Verbrauch pro Jahr</h2><button className="btn-ghost small" onClick={() => onNavigate('analysis')}>Details →</button></div>
            <BarChart width={480} title={`${md0.label} (${md0.unit}, auf 365 Tage)`} height={240} labels={blocks.map((b) => `${b.from.slice(2, 4)}/${b.to.slice(2, 4)}${b.partial ? '*' : ''}`)}
              series={[{ name: 'Verbrauch', color: md0.color, values: blocks.map((b) => b.annual) }]} format={(v) => fmtInt(v)} />
            {md0.weather && blocks.some((b) => b.perGtz) && <p className="muted small">Pro Gradtag zuletzt {fmtDec(blocks[blocks.length - 1].perGtz, 2)} {md0.unit}, Mittel {fmtDec(blocks.filter((b) => !b.partial).reduce((s, b) => s + b.energy, 0) / blocks.filter((b) => !b.partial).reduce((s, b) => s + b.gtz, 0), 2)}.</p>}
          </div>
        )}

        {own.length > 1 && (
          <div className="module">
            <div className="module-head"><h2>Preisentwicklung</h2><button className="btn-ghost small" onClick={() => onNavigate('prices')}>Details →</button></div>
            <StepChart width={480} title={`${priceMedium.label}: Arbeitspreis brutto (${priceMedium.priceUnit})`} height={240} endDate={endDate}
              series={[{ name: 'Arbeitspreis', color: priceMedium.color, points: own.map((t) => ({ date: t.validFrom, value: t.ap })) }]}
              format={(v, axis) => (kwh ? fmtNum(v * 100, axis ? 0 : 2) : fmtNum(v, 2))} />
            <p className="muted small">Grundpreis {curT ? fmtEur0(curT.gp) : '–'} pro Jahr{nextT ? `, ab ${fmtDate(nextT.validFrom)} ${fmtEur0(nextT.gp)}` : ''}.</p>
          </div>
        )}

        {thisYear.some((v) => v != null) && (
          <div className="module">
            <div className="module-head"><h2>Wetter {y}</h2><button className="btn-ghost small" onClick={() => onNavigate('weather')}>Details →</button></div>
            <LineChart width={480} title="Monatsmitteltemperatur (°C)" labels={MONTHS} height={240}
              series={[{ name: String(y), color: '#e0622a', values: thisYear }, { name: `Mittel ${normals.from}–${normals.to}`, color: '#9ca3af', values: normalSeries(normals, 't'), dashed: true }]}
              format={(v, axis) => fmtDec(v, axis ? 0 : 1)} />
            {(() => {
              const r = monthlySeries(climate, y, 'rain').reduce((s, v) => s + (v || 0), 0)
              const su = monthlySeries(climate, y, 'sun').reduce((s, v) => s + (v || 0), 0)
              const n = thisYear.filter((v) => v != null).length
              const nr = normalSeries(normals, 'rain').slice(0, n).reduce((s, v) => s + v, 0)
              const ns = normalSeries(normals, 'sun').slice(0, n).reduce((s, v) => s + v, 0)
              return <p className="muted small">Bis {MONTHS[n - 1]}: {fmtInt(r)} l/m² Regen ({r >= nr ? '+' : '−'}{fmtInt(Math.abs((r / nr - 1) * 100))} %), {fmtInt(su)} Sonnenstunden ({su >= ns ? '+' : '−'}{fmtInt(Math.abs((su / ns - 1) * 100))} %) gegenüber dem Mittel.</p>
            })()}
          </div>
        )}

        <div className="module">
          <h2>Empfehlungen</h2>
          {cards.map(({ md, rec }) => (
            <div key={md.id} style={{ marginBottom: '0.75rem' }}>
              <RecCard level={rec.level}><strong>{md.icon} {md.label}:</strong> {rec.headline}</RecCard>
              {rec.notes.slice(0, 2).map((n) => <p key={n} className="muted small rec-note">{n}</p>)}
            </div>
          ))}
          <button className="btn-secondary" onClick={() => onNavigate('tariffCheck')}>Zum Tarifcheck</button>
        </div>
      </div>
    </>
  )
}
