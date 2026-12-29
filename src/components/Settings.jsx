import { useState } from 'react'
import { useData } from '../DataContext'
import { parseNum, readingsFor, todayISO, fmtDate } from '../calc'
import { updateClimate, isHamburg } from '../weather'
import { Field } from './ui'

export default function Settings() {
  const { settings, setSettings, climateCache, setClimateCache, climate, meters, readings } = useData()
  const [form, setForm] = useState({ ...settings, lat: String(settings.lat).replace('.', ','), lon: String(settings.lon).replace('.', ','), threshold: String(settings.threshold) })
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k, v) => { setForm((p) => ({ ...p, [k]: v })); setMsg('') }

  function save(e) {
    e.preventDefault()
    const lat = parseNum(form.lat), lon = parseNum(form.lon), threshold = parseNum(form.threshold)
    if (lat == null || lat < 47 || lat > 56 || lon == null || lon < 5 || lon > 16) return setMsg('Bitte Koordinaten in Deutschland angeben (Breite 47–56, Länge 5–16).')
    if (threshold == null || threshold < 0) return setMsg('Bitte eine Wechselschwelle in Euro angeben.')
    const moved = Math.abs(lat - settings.lat) > 0.05 || Math.abs(lon - settings.lon) > 0.05
    setSettings({ ...settings, locationName: form.locationName.trim() || 'Mein Standort', lat, lon, threshold })
    if (moved) setClimateCache({ months: {} })
    setMsg(moved ? 'Gespeichert. Standort geändert: Bitte Wetterdaten neu laden.' : 'Gespeichert.')
  }

  async function loadWeather() {
    const firstReading = meters.filter((m) => m.medium === 'gas').flatMap((m) => readingsFor(m.id, readings).slice(0, 1)).map((r) => r.date).sort()[0]
    const fromYM = (firstReading || `${+todayISO().slice(0, 4) - 1}-01-01`).slice(0, 7)
    setBusy(true); setMsg('')
    try {
      const res = await updateClimate({ cache: climateCache, settings, fromYM, onProgress: (i, n) => setMsg(`Lade Wetterdaten … ${i} von ${n}`) })
      setClimateCache(res)
      setMsg(`Wetterdaten aktualisiert${res.station ? ` (Station ${res.station})` : ''}.`)
    } catch (err) {
      setMsg(`Wetterdaten konnten nicht geladen werden: ${err.message}. Bitte später erneut versuchen.`)
    } finally { setBusy(false) }
  }

  const months = Object.keys(climate).sort()
  return (
    <>
      <div className="module">
        <h2>Einstellungen</h2>
        <form onSubmit={save}>
          <div className="form-grid">
            <Field label="Standort für Wetterdaten"><input value={form.locationName} onChange={(e) => set('locationName', e.target.value)} /></Field>
            <Field label="Breitengrad"><input inputMode="decimal" value={form.lat} onChange={(e) => set('lat', e.target.value)} /></Field>
            <Field label="Längengrad"><input inputMode="decimal" value={form.lon} onChange={(e) => set('lon', e.target.value)} /></Field>
            <Field label="Wechselschwelle (€ pro Jahr)" hint="Ab dieser Ersparnis empfiehlt die App einen Wechsel"><input inputMode="numeric" value={form.threshold} onChange={(e) => set('threshold', e.target.value)} /></Field>
          </div>
          <div className="btn-row"><button type="submit">Speichern</button></div>
        </form>
      </div>
      <div className="module">
        <h2>Wetterdaten</h2>
        <p className="small">
          {isHamburg(settings) ? 'Für Hamburg sind die Monatswerte der DWD-Station Fuhlsbüttel ab 2016 eingebaut. ' : ''}
          Neuere Monate holt die App über die kostenlose Schnittstelle Bright Sky (Daten des Deutschen Wetterdienstes).
        </p>
        <p className="muted small">Vorhanden: {months.length ? `${months[0].split('-').reverse().join('/')} bis ${months[months.length - 1].split('-').reverse().join('/')}` : 'keine'}{climateCache.updatedAt ? ` · zuletzt geladen ${new Date(climateCache.updatedAt).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })}` : ''}</p>
        <div className="btn-row"><button onClick={loadWeather} disabled={busy}>{busy ? 'Lädt …' : 'Wetterdaten aktualisieren'}</button></div>
      </div>
      {msg && <p className="toast" role="status">{msg}</p>}
    </>
  )
}
