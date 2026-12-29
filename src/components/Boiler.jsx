import { useEffect, useRef, useState } from 'react'
import { useData } from '../DataContext'
import { uid } from '../store'
import { todayISO, fmtDate, readingsFor, factorAt } from '../calc'
import { fmtDec, fmtInt } from '../fmt'
import { fetchOutsideAt, loadDaily } from '../weather'
import { BOILER_FIELDS, FIELD, parseScreenshot, mergeResults, plausible, parseGermanNumber, sortLogs, summary, hints, toCSV, SETTING_FIELDS, settingChanges, signature, burnerPower, dailyBurnerHours } from '../boiler'
import { Field, Empty, RecCard, Stat } from './ui'
import { fetchSnapshot, startLogin, finishLogin, hasPendingLogin, tokenStatus, logout, redirectUri, MAPPED_KEYS, withDerived } from '../viessmann'
import { LineChart, BarChart } from './Charts'
import { PlantSchema, HeatCurvePanel, SignaturePanel } from './BoilerViz'
import Glossary from './Glossary'
import HouseProfile from './HouseProfile'
import { GLOSSARY_BY_FIELD } from '../glossary'

const pad = (n) => String(n).padStart(2, '0')
const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const localTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
const nowTime = () => localTime(new Date())

function fmtValue(f, v) {
  if (v == null) return '–'
  if (f.type === 'onoff') return v ? 'EIN' : 'AUS'
  if (f.type === 'counter') return `${fmtInt(v)}${f.unit ? ` ${f.unit}` : ''}`
  if (f.type === 'setting') return `${fmtDec(v, Number.isInteger(v) ? 0 : f.digits ?? 1)}${f.unit ? ` ${f.unit}` : ''}`
  return `${fmtDec(v, f.type === 'percent' ? 0 : 1)} ${f.unit}`
}
const toInput = (f, v) => (v == null ? '' : f.type === 'onoff' ? (v ? '1' : '0') : f.type === 'counter' ? String(v) : String(v).replace('.', ','))
const fromInput = (f, s) => (s === '' || s == null ? null : f.type === 'onoff' ? s === '1' : parseGermanNumber(s))

let workerPromise = null
async function getWorker(onProgress) {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import('tesseract.js')
      return createWorker('deu', 1, { logger: (m) => onProgress?.(m) })
    })()
    workerPromise.catch(() => { workerPromise = null })
  }
  return workerPromise
}

function imageSize(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { resolve({ width: img.naturalWidth, height: img.naturalHeight }); URL.revokeObjectURL(url) }
    img.onerror = () => { reject(new Error('Bild konnte nicht gelesen werden.')); URL.revokeObjectURL(url) }
    img.src = url
  })
}

async function recognize(file, onProgress) {
  const worker = await getWorker(onProgress)
  const { width, height } = await imageSize(file)
  const { data } = await worker.recognize(file, {}, { text: true, blocks: true })
  const words = []
  for (const b of data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) for (const w of l.words || []) words.push({ text: w.text, confidence: w.confidence, bbox: w.bbox })
  return parseScreenshot(words, width, height)
}

function LogForm({ initial, onSave, onCancel }) {
  const [date, setDate] = useState(initial.date)
  const [time, setTime] = useState(initial.time)
  const [vals, setVals] = useState(() => Object.fromEntries(BOILER_FIELDS.map((f) => [f.id, toInput(f, initial.values?.[f.id])])))
  const [note, setNote] = useState(initial.note || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const recognized = initial.recognized || {}
  const conflicts = new Set(initial.conflicts || [])
  const shown = BOILER_FIELDS.filter((f) => !f.optional || vals[f.id] !== '')
  const groups = [...new Set(shown.map((f) => f.group))]

  async function submit(e) {
    e.preventDefault()
    if (!date) return setError('Bitte ein Datum wählen.')
    const values = {}
    for (const f of BOILER_FIELDS) {
      const v = fromInput(f, vals[f.id])
      if (vals[f.id] !== '' && v == null) return setError(`„${f.label}“ ist keine Zahl.`)
      if (v != null) values[f.id] = v
    }
    if (!Object.keys(values).length) return setError('Es ist noch kein Wert eingetragen.')
    setSaving(true); setError('')
    await onSave({ ...initial, date, time, values, note: note.trim() })
    setSaving(false)
  }

  return (
    <form onSubmit={submit} className="panel">
      <div className="form-row">
        <Field label="Datum" hint={initial.isNew ? 'Bei älteren Screenshots bitte anpassen' : undefined}><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Uhrzeit" hint={initial.timeFromImage ? 'aus dem Screenshot' : undefined}><input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
      </div>
      {groups.map((g) => (
        <div key={g}>
          <h3 className="subhead">{g}</h3>
          <div className="form-grid">
            {shown.filter((f) => f.group === g).map((f) => {
              const v = fromInput(f, vals[f.id])
              const warn = !plausible(f, v) ? 'Wert unplausibel – bitte prüfen' : conflicts.has(f.id) ? 'Screenshots weichen ab – bitte prüfen' : null
              const hint = warn || (recognized[f.id] ? 'erkannt' : initial.isNew && initial.recognized ? 'nicht gefunden' : undefined)
              return (
                <Field key={f.id} label={`${f.label}${f.unit ? ` (${f.unit})` : ''}`} hint={hint}>
                  {f.type === 'onoff' ? (
                    <select value={vals[f.id]} onChange={(e) => setVals((p) => ({ ...p, [f.id]: e.target.value }))} style={warn ? { borderColor: '#d97706' } : undefined}>
                      <option value="">–</option><option value="1">EIN</option><option value="0">AUS</option>
                    </select>
                  ) : (
                    <input inputMode="decimal" value={vals[f.id]} onChange={(e) => setVals((p) => ({ ...p, [f.id]: e.target.value }))} style={warn ? { borderColor: '#d97706' } : undefined} />
                  )}
                </Field>
              )
            })}
          </div>
        </div>
      ))}
      <div className="form-row" style={{ marginTop: '0.75rem' }}>
        <Field label="Notiz" wide><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="z. B. Heizkurve auf 1,2 gesenkt" /></Field>
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className="btn-row">
        <button type="submit" disabled={saving}>{saving ? 'Speichere …' : 'Eintrag speichern'}</button>
        <button type="button" className="btn-secondary" onClick={onCancel}>Abbrechen</button>
      </div>
      <p className="muted small">Die Außentemperatur zum Zeitpunkt wird beim Speichern aus den Wetterdaten ergänzt.</p>
    </form>
  )
}

function ViessmannPanel({ onSnapshot, lastRaw }) {
  const { settings, setSettings } = useData()
  const clientId = settings.viessmannClientId || ''
  const [setup, setSetup] = useState(!clientId)
  const [idInput, setIdInput] = useState(clientId)
  const [offline, setOffline] = useState(!!settings.viessmannOffline)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState(null)
  const [status, setStatus] = useState(() => tokenStatus())
  const [copied, setCopied] = useState(false)

  async function fetchNow(afterLogin = false) {
    setMsg(null); setBusy('Rufe Werte bei Viessmann ab …')
    try {
      const snap = await fetchSnapshot(clientId)
      if (!snap) {
        if (afterLogin) throw new Error('Anmeldung hat nicht geklappt. Bitte noch einmal versuchen.')
        setBusy('Weiter zur Anmeldung bei Viessmann …')
        await startLogin({ clientId, offline: !!settings.viessmannOffline })
        return
      }
      const n = Object.keys(snap.values).length
      await onSnapshot(snap)
      setMsg({ level: 'good', text: `${n} Werte übernommen, ${Object.keys(snap.raw).length} Werte insgesamt gespeichert.` })
    } catch (e) {
      setMsg({ level: 'info', text: e.message || String(e) })
    } finally {
      setBusy(''); setStatus(tokenStatus())
    }
  }

  useEffect(() => {
    if (!hasPendingLogin()) return
    setBusy('Anmeldung wird abgeschlossen …')
    finishLogin()
      .then((t) => { if (t) return fetchNow(true) })
      .catch((e) => setMsg({ level: 'info', text: e.message || String(e) }))
      .finally(() => { setBusy(''); setStatus(tokenStatus()) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function saveSetup(e) {
    e.preventDefault()
    const id = idInput.trim()
    if (!id) return setMsg({ level: 'info', text: 'Bitte die Client-ID aus dem Developer Portal eintragen.' })
    if (id !== clientId || offline !== !!settings.viessmannOffline) { logout(); setStatus(null) }
    setSettings({ ...settings, viessmannClientId: id, viessmannOffline: offline })
    setSetup(false); setMsg(null)
  }

  function copyUri() {
    navigator.clipboard?.writeText(redirectUri()).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) }).catch(() => {})
  }

  const timeStr = (ms) => new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="module">
      <div className="module-head">
        <h2>Von Viessmann abrufen</h2>
        {clientId && !setup && <button className="link" onClick={() => setSetup(true)}>Einrichtung</button>}
      </div>
      {setup ? (
        <form onSubmit={saveSetup}>
          <ol className="steps small">
            <li>Im <a href="https://developer.viessmann-climatesolutions.com" target="_blank" rel="noreferrer">Viessmann Developer Portal</a> mit den ViCare-Zugangsdaten anmelden.</li>
            <li>Unter „Clients“ einen neuen Client anlegen, Google reCAPTCHA <strong>aus</strong>.</li>
            <li>Als Redirect URI genau diese Adresse eintragen:<br />
              <code style={{ wordBreak: 'break-all' }}>{redirectUri()}</code>{' '}
              <button type="button" className="link" onClick={copyUri}>{copied ? 'kopiert ✓' : 'kopieren'}</button>
            </li>
            <li>Die angezeigte Client-ID hier eintragen.</li>
          </ol>
          <div className="form-row">
            <Field label="Client-ID" wide><input value={idInput} onChange={(e) => setIdInput(e.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} /></Field>
          </div>
          <label className="check-row small" style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', margin: '0.5rem 0' }}>
            <input type="checkbox" checked={offline} onChange={(e) => setOffline(e.target.checked)} />
            <span>Angemeldet bleiben (Dauerzugang). Bequemer, aber ein gestohlener Zugang bliebe gültig, bis du ihn widerrufst. Ohne Haken meldest du dich bei jedem Abruf kurz bei Viessmann an.</span>
          </label>
          <div className="btn-row">
            <button type="submit">Speichern</button>
            {clientId && <button type="button" className="btn-secondary" onClick={() => setSetup(false)}>Abbrechen</button>}
          </div>
          <p className="muted small">Dein Passwort gibst du nur auf der Seite von Viessmann ein. Der Zugangsschlüssel bleibt auf diesem Gerät und wird weder abgeglichen noch gesichert. Die App liest nur, sie ändert keine Einstellungen.</p>
        </form>
      ) : (
        <>
          <div className="btn-row">
            <button onClick={() => fetchNow()} disabled={!!busy}>🔄 Werte von Viessmann holen</button>
            {status && <button className="btn-secondary" disabled={!!busy} onClick={() => { logout(); setStatus(null); setMsg({ level: 'neutral', text: 'Abgemeldet. Der Zugangsschlüssel wurde von diesem Gerät gelöscht.' }) }}>Abmelden</button>}
          </div>
          <p className="muted small">
            {status ? (status.valid ? `Angemeldet bis ${timeStr(status.until)}${status.canRefresh ? ', danach automatisch verlängert' : ''}.` : status.canRefresh ? 'Angemeldet (Dauerzugang).' : 'Nicht angemeldet.') : 'Nicht angemeldet – beim Abruf öffnet sich die Anmeldung von Viessmann.'}
          </p>
        </>
      )}
      {busy && <p className="muted small">⏳ {busy}</p>}
      {msg && <RecCard level={msg.level}>{msg.text}</RecCard>}
      {lastRaw && !setup && (
        <details style={{ marginTop: '0.75rem' }}>
          <summary className="small">Alle gelieferten Werte des letzten Abrufs ({Object.keys(lastRaw.raw).length})</summary>
          <p className="muted small">Fett = wird in die Auswertung übernommen. Stand {fmtDate(lastRaw.date)} {lastRaw.time}.</p>
          <div className="table-wrapper">
            <table>
              <tbody>
                {Object.keys(lastRaw.raw).sort().map((k) => (
                  <tr key={k}>
                    <td style={{ fontFamily: 'monospace', fontSize: '0.75rem', wordBreak: 'break-all', fontWeight: MAPPED_KEYS.has(k) ? 700 : 400 }}>{k}</td>
                    <td className="num small nowrap">{Array.isArray(lastRaw.raw[k]) ? lastRaw.raw[k].join(' · ') : String(lastRaw.raw[k])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  )
}

export default function Boiler() {
  const { boilerLogs, setBoilerLogs, settings, dailyWeather, mergeDaily, meters, readings } = useData()
  const fileRef = useRef(null)
  const [draft, setDraft] = useState(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const derived = boilerLogs.map(withDerived)
  const logs = sortLogs(derived)
  const { last, lastIv, ivs, lifetimePerStart } = summary(derived)
  const tips = hints(derived, settings.house)
  const changes = settingChanges(derived)
  const dailyStore = dailyWeather?.loc === `${settings.lat},${settings.lon}` ? dailyWeather : null
  const sig = signature(ivs, dailyStore)
  const perDay = dailyBurnerHours(derived, dailyStore, sig).slice(-45)
  const anyEstimated = perDay.some((d) => !d.exact)
  const gasMeter = meters.find((m) => m.medium === 'gas')
  const power = gasMeter ? burnerPower(ivs, gasMeter, readingsFor(gasMeter.id, readings), factorAt) : null

  // Tageswerte des Wetters für die Zeiträume zwischen den Einträgen nachladen (Energiesignatur)
  const firstMonth = logs[0]?.date.slice(0, 7), lastMonth = logs[logs.length - 1]?.date.slice(0, 7)
  useEffect(() => {
    if (!firstMonth || ivs.length === 0) return
    const loc = `${settings.lat},${settings.lon}`
    const store = dailyWeather?.loc === loc ? dailyWeather : { loc, months: {} }
    const months = []
    let [y, m] = firstMonth.split('-').map(Number)
    while (`${y}-${String(m).padStart(2, '0')}` <= lastMonth) { months.push(`${y}-${String(m).padStart(2, '0')}`); m++; if (m > 12) { m = 1; y++ } }
    const todo = months.filter((k) => { const e = store.months[k]; return !e || (!e.complete && Date.now() - (e.fetchedAt || 0) > 3 * 3600 * 1000) })
    if (!todo.length) return
    let off = false
    loadDaily({ cache: store, settings, months: todo }).then((st) => !off && mergeDaily(st)).catch(() => {})
    return () => { off = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstMonth, lastMonth, ivs.length, settings.lat, settings.lon])

  async function handleFiles(files) {
    if (!files?.length) return
    setError(''); setDraft(null)
    try {
      const results = []
      for (let i = 0; i < files.length; i++) {
        setBusy(`Lese Screenshot ${i + 1} von ${files.length} …`)
        results.push(await recognize(files[i], (m) => {
          if (m.status?.includes('load') || m.status?.includes('initializ')) setBusy('Texterkennung wird geladen (beim ersten Mal einige MB) …')
          else if (m.status === 'recognizing text') setBusy(`Lese Screenshot ${i + 1} von ${files.length} … ${Math.round((m.progress || 0) * 100)} %`)
        }))
      }
      const merged = mergeResults(results)
      if (!Object.keys(merged.values).length) throw new Error('In den Bildern wurden keine bekannten Werte gefunden. Sind es Screenshots der Seite „Gerätestatus“?')
      const fileDate = new Date(Math.min(...[...files].map((f) => f.lastModified || Date.now())))
      const recent = Date.now() - fileDate.getTime() < 60 * 86400000
      setDraft({
        id: uid(), isNew: true,
        date: recent ? localDate(fileDate) : todayISO(),
        time: merged.time || (recent ? localTime(fileDate) : nowTime()),
        timeFromImage: !!merged.time,
        values: Object.fromEntries(Object.entries(merged.values).map(([k, e]) => [k, e.value])),
        recognized: Object.fromEntries(Object.keys(merged.values).map((k) => [k, true])),
        conflicts: merged.conflicts,
      })
    } catch (e) {
      setError(e.message || String(e))
    } finally {
      setBusy('')
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function save(entry) {
    const { isNew, recognized, conflicts, timeFromImage, ...log } = entry
    const dup = boilerLogs.find((l) => l.id !== log.id && l.date === log.date && l.time === log.time)
    if (dup && !window.confirm(`Für ${fmtDate(log.date)} ${log.time} gibt es schon einen Eintrag. Ersetzen?`)) return
    const changedTime = !boilerLogs.some((l) => l.id === log.id && l.date === log.date && l.time === log.time && l.outside != null)
    if (changedTime) {
      try {
        const w = await fetchOutsideAt(settings, log.date, log.time || '12:00')
        log.outside = w.t; log.outside24 = w.t24
      } catch { log.outside = log.outside ?? null; log.outside24 = log.outside24 ?? null }
    }
    setBoilerLogs((p) => [...p.filter((l) => l.id !== log.id && l.id !== dup?.id), log])
    setDraft(null)
  }

  async function saveSnapshot(snap) {
    const n = new Date()
    const date = localDate(n), time = localTime(n)
    // zweiter Abruf in derselben Minute ersetzt den ersten ohne Rückfrage
    const same = boilerLogs.find((l) => l.date === date && l.time === time && l.source === 'viessmann')
    await save({ id: same?.id || uid(), date, time, values: snap.values, raw: snap.raw, source: 'viessmann', note: '' })
  }
  const lastRaw = [...logs].reverse().find((l) => l.raw)

  function exportCSV() {
    const blob = new Blob([toCSV(derived)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `heizung-${todayISO()}.csv`; a.click()
    URL.revokeObjectURL(url)
  }

  const daysSinceLast = last ? Math.floor((Date.now() - new Date(`${last.date}T${last.time || '12:00'}`).getTime()) / 86400000) : null
  const labels = logs.map((l) => `${l.date.slice(8, 10)}.${l.date.slice(5, 7)}.`)
  const tempSeries = [
    { name: 'Vorlauf', color: '#dc2626', values: logs.map((l) => l.values?.vorlauf ?? null) },
    { name: 'Abgas', color: '#7c3aed', values: logs.map((l) => l.values?.abgasTemp ?? null) },
    { name: 'Warmwasser', color: '#ea580c', values: logs.map((l) => l.values?.warmwasser ?? null) },
    { name: 'Außen', color: '#2563eb', values: logs.map((l) => l.values?.aussenTemp ?? l.outside ?? null) },
  ].filter((s) => s.values.some((v) => v != null))
  // Zeitraum statt Enddatum: jeder Balken ist der Durchschnitt zwischen zwei Einträgen
  const dm = (d) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`
  const ivRange = (iv) => (iv.from.date === iv.to.date ? dm(iv.to.date) : `${dm(iv.from.date)}–${dm(iv.to.date)}`)
  const ivLabels = ivs.map(ivRange)
  const glossaryValue = (e) => {
    if (!last) return null
    if (e.field) return last.values?.[e.field] != null ? fmtValue(FIELD[e.field], last.values[e.field]) : null
    if (e.source === 'outside') return last.outside != null ? `${fmtDec(last.outside, 1)} °C` : null
    if (e.source === 'outside24') return last.outside24 != null ? `${fmtDec(last.outside24, 1)} °C` : null
    return null
  }

  return (
    <>
      <ViessmannPanel onSnapshot={saveSnapshot} lastRaw={lastRaw} />
      <div className="module">
        <div className="module-head">
          <h2>Screenshots einlesen</h2>
          {daysSinceLast != null && <span className="muted small">Letzter Eintrag {daysSinceLast === 0 ? 'heute' : daysSinceLast === 1 ? 'gestern' : `vor ${daysSinceLast} Tagen`}</span>}
        </div>
        <p className="muted small">
          Screenshots der Seite „Gerätestatus“ aus der Heizungs-App auswählen – gern mehrere auf einmal (z. B. oben und unten gescrollt).
          Die Werte werden im Gerät erkannt, nichts wird hochgeladen. Vor dem Speichern kannst du alles prüfen und korrigieren.
        </p>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => handleFiles(e.target.files)} />
        <div className="btn-row">
          <button onClick={() => fileRef.current?.click()} disabled={!!busy}>📷 Screenshots auswählen</button>
          <button className="btn-secondary" disabled={!!busy} onClick={() => setDraft({ id: uid(), isNew: true, date: todayISO(), time: nowTime(), values: {} })}>Manuell erfassen</button>
        </div>
        {busy && <p className="muted small">⏳ {busy}</p>}
        {error && <p className="form-error">{error}</p>}
        {draft && <LogForm key={draft.id + (draft.recognized ? 'r' : '')} initial={draft} onSave={save} onCancel={() => setDraft(null)} />}
      </div>

      {last ? (
        <div className="module">
          <h2>Auswertung</h2>
          <PlantSchema log={last} />
          <div className="dashboard-grid">
            <Stat label="Laufzeit pro Brennerstart" value={lastIv?.runtimePerStart != null ? `${fmtInt(lastIv.runtimePerStart * 60)} min` : lifetimePerStart != null ? `${fmtInt(lifetimePerStart * 60)} min` : '–'}
              sub={lastIv ? `seit ${fmtDate(lastIv.from.date)}${lifetimePerStart != null ? ` · gesamt ${fmtInt(lifetimePerStart * 60)} min` : ''}` : 'gesamt seit Einbau'} />
            <Stat label="Ø Brennerlaufzeit pro Tag" value={lastIv ? `${fmtDec(lastIv.hoursPerDay, 1)} h` : '–'} sub={lastIv ? `Durchschnitt ${ivRange(lastIv)} (${fmtDec(lastIv.days, lastIv.days < 3 ? 1 : 0)} Tage, ${fmtInt(lastIv.dH)} h) · ${fmtDec(lastIv.startsPerDay, 1)} Starts pro Tag` : 'ab zwei Einträgen'} />
            <Stat label="Abgastemperatur" value={fmtValue(FIELD.abgasTemp, last.values?.abgasTemp)} sub={`Stand ${fmtDate(last.date)} ${last.time || ''}`} />
            <Stat label="Vorlauf / Außen" value={`${fmtValue(FIELD.vorlauf, last.values?.vorlauf)}`} sub={(last.values?.aussenTemp ?? last.outside) != null ? `bei ${fmtDec(last.values?.aussenTemp ?? last.outside, 1)} °C draußen${last.values?.aussenTemp != null ? ' (Fühler)' : ''}${last.outside24 != null ? ` · 24 h Wetter: ${fmtDec(last.outside24, 1)} °C` : ''}` : 'Außentemperatur unbekannt'} />
          </div>
          {tips.length > 0 && (
            <div style={{ display: 'grid', gap: '0.5rem', marginTop: '1rem' }}>
              {tips.map((t, i) => <RecCard key={i} level={t.level}>{t.text}</RecCard>)}
            </div>
          )}
          {SETTING_FIELDS.some((f) => last.values?.[f.id] != null) && (
            <>
              <h3 className="subhead">Einstellungen der Anlage</h3>
              <div className="mini-stats">
                {SETTING_FIELDS.filter((f) => last.values?.[f.id] != null).map((f) => (
                  <div key={f.id}><div className="stat-label" title={GLOSSARY_BY_FIELD[f.id]?.text}>{f.label}</div><div className="mini-value">{fmtValue(f, last.values[f.id])}</div></div>
                ))}
              </div>
              {changes.length > 0 ? (
                <ul className="small" style={{ margin: '0.75rem 0 0', paddingLeft: '1.2rem' }}>
                  {[...changes].reverse().map((c, i) => <li key={i}>{fmtDate(c.date)}: {c.field.label} {fmtValue(c.field, c.from)} → {fmtValue(c.field, c.to)}</li>)}
                </ul>
              ) : <p className="muted small">Änderungen an diesen Einstellungen werden hier mit Datum aufgelistet, sobald ein Abruf einen neuen Wert liefert.</p>}
            </>
          )}
          {logs.length >= 2 && tempSeries.length > 0 && <LineChart title="Temperaturen (°C)" labels={labels} series={tempSeries} format={(v) => fmtDec(v, 0)} />}
          {perDay.length > 0 && (
            <>
              <BarChart title="Brennerstunden pro Tag" labels={perDay.map((d) => `${d.date.slice(8, 10)}.${d.date.slice(5, 7)}.`)}
                series={[{ name: anyEstimated ? 'gemessen (dunkel) · geschätzt (hell)' : 'gemessen', color: '#dc2626', colors: perDay.map((d) => (d.exact ? '#dc2626' : '#fca5a5')), values: perDay.map((d) => Math.round(d.hours * 10) / 10) }]}
                format={(v) => fmtDec(v, 1)} />
              {anyEstimated && (
                <p className="muted small" style={{ margin: '-0.25rem 0 0.75rem' }}>
                  <strong>Hell = geschätzt.</strong> Die Brennerstunden zwischen zwei Einträgen sind gemessen und stimmen in der Summe genau.
                  Wie sie sich auf die einzelnen Tage verteilen, schätzt die App nach der Außentemperatur{sig.reg && sig.reg.b < 0 && (sig.reg.r2 ?? 0) >= 0.3 ? ' und deiner bisherigen Energiesignatur' : ''} – kalte Tage bekommen mehr.
                  Dunkel = gemessen (Einträge höchstens 8 Stunden auseinander). Angezeigt werden nur abgeschlossene Tage.
                </p>
              )}
            </>
          )}
          {ivs.length > 0 && <BarChart title="Ø Minuten Laufzeit pro Brennerstart zwischen zwei Einträgen" labels={ivLabels} series={[{ name: 'min pro Start', color: '#0f766e', values: ivs.map((iv) => (iv.runtimePerStart != null ? Math.round(iv.runtimePerStart * 60) : null)) }]} format={(v) => fmtInt(v)} />}
          <HeatCurvePanel logs={logs} last={last} />
          <SignaturePanel sig={sig} power={power} />
          {logs.length < 2 && <p className="muted small">Ab dem zweiten Eintrag erscheinen Verläufe, Laufzeit pro Tag und die Heizkurve. Am aussagekräftigsten sind regelmäßige Einträge, z. B. einmal pro Woche, bei unterschiedlichem Wetter.</p>}
        </div>
      ) : (
        !draft && <div className="module"><Empty>Noch keine Einträge. Lies die ersten Screenshots ein.</Empty></div>
      )}

      <HouseProfile />

      <Glossary valueFor={last ? glossaryValue : undefined} />

      {logs.length > 0 && (
        <div className="module">
          <div className="module-head">
            <h2>Alle Einträge</h2>
            <button className="btn-secondary" onClick={exportCSV}>CSV exportieren</button>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Datum</th><th className="num">Außen</th>
                  {BOILER_FIELDS.filter((f) => logs.some((l) => l.values?.[f.id] != null)).map((f) => <th key={f.id} className="num" title={GLOSSARY_BY_FIELD[f.id]?.text}>{f.label}</th>)}
                  <th />
                </tr>
              </thead>
              <tbody>
                {[...logs].reverse().map((l) => (
                  <tr key={l.id}>
                    <td className="nowrap">{fmtDate(l.date)} {l.time}{l.source === 'viessmann' ? ' 🔄' : ''}{l.note ? <div className="muted small">{l.note}</div> : null}</td>
                    <td className="num">{l.outside != null ? `${fmtDec(l.outside, 1)} °C` : '–'}</td>
                    {BOILER_FIELDS.filter((f) => logs.some((x) => x.values?.[f.id] != null)).map((f) => <td key={f.id} className="num nowrap">{fmtValue(f, l.values?.[f.id])}</td>)}
                    <td className="num nowrap">
                      <button className="btn-ghost" aria-label="Eintrag bearbeiten" onClick={() => { setDraft({ ...l }); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>✎</button>
                      <button className="btn-ghost" aria-label="Eintrag löschen" onClick={() => window.confirm(`Eintrag vom ${fmtDate(l.date)} ${l.time || ''} löschen?`) && setBoilerLogs((p) => p.filter((x) => x.id !== l.id))}>✕</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  )
}
