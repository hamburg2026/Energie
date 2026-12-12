import { useData } from '../DataContext'
import { MEDIA, forecast, recommend, readingsFor, fmtDate, todayISO, daysBetween, tariffCost } from '../calc'
import { fmtEur0, fmtInt } from '../fmt'
import { ReadingForm } from './Readings'
import { RecCard, Empty } from './ui'
import { syncStatus } from './Sync'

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
          <button className="btn-secondary" onClick={() => onNavigate('readings')}>Ersten Zähler anlegen</button>
        </div>
      </div>
    )
  }

  const cards = activeMedia.map((md) => {
    const ms = meters.filter((m) => m.medium === md.id)
    let annual = null, lastDate = null
    for (const m of ms) {
      const f = forecast(m, readings, climate)
      if (f) annual = (annual || 0) + f.annual
      const l = readingsFor(m.id, readings).pop()
      if (l && (!lastDate || l.date > lastDate)) lastDate = l.date
    }
    const consumption = annual ? Math.round(annual / 100) * 100 : null
    const rec = recommend({ tariffs, medium: md.id, consumption, today, threshold: settings.threshold })
    return { md, consumption, lastDate, rec, cost: rec.basis && consumption ? tariffCost(rec.basis, consumption) : null }
  })
  const total = cards.reduce((s, c) => s + (c.cost || 0), 0)
  const due = meters.filter((m) => {
    const l = readingsFor(m.id, readings).pop()
    return !l || daysBetween(l.date, today) > 31
  })

  const sync = syncStatus()
  const syncAge = sync.last ? Math.floor((Date.now() - sync.last) / 86400000) : null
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
        {cards.length > 1 && (
          <div className="stat-card">
            <div className="stat-label">Gesamt</div>
            <div className="stat-value">{fmtEur0(total)}<span className="per"> / Jahr</span></div>
            <div className="stat-sub">{fmtEur0(total / 12)} pro Monat</div>
          </div>
        )}
      </div>

      <div className="module">
        <h2>Zählerstand erfassen</h2>
        {meters.length ? <ReadingForm meters={meters} compact onSave={(r) => setReadings((p) => [...p, r])} /> : <Empty>Noch kein Zähler angelegt.</Empty>}
        {due.length > 0 && <p className="muted small">Fällig: {due.map((m) => m.name).join(', ')}. Tipp: jeweils am Monatsersten ablesen, dann gibt es echte Monatswerte.</p>}
      </div>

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
    </>
  )
}
