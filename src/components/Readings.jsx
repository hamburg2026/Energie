import { useState } from 'react'
import { useData } from '../DataContext'
import { uid } from '../store'
import { MEDIA, MEDIA_LIST, readingsFor, fmtDate, todayISO, parseNum, factorAt, daysBetween } from '../calc'
import { fmtInt, fmtNum } from '../fmt'
import { Field, Empty } from './ui'

const SOURCES = { selbst: 'Eigene Ablesung', versorger: 'Versorger / Netzbetreiber', geschaetzt: 'Geschätzt' }

export function ReadingForm({ meters, onSave, compact }) {
  const { readings } = useData()
  const [meterId, setMeterId] = useState(meters[0]?.id || '')
  const [date, setDate] = useState(todayISO())
  const [value, setValue] = useState('')
  const [source, setSource] = useState('selbst')
  const [error, setError] = useState('')
  const meter = meters.find((m) => m.id === meterId)
  const last = meter ? readingsFor(meter.id, readings).filter((r) => r.date < date).pop() : null

  function submit(e) {
    e.preventDefault()
    const v = parseNum(value)
    if (!meter) return setError('Bitte zuerst einen Zähler anlegen.')
    if (v == null) return setError('Bitte einen Zählerstand eingeben.')
    if (!date) return setError('Bitte ein Datum wählen.')
    if (last && v < last.value) return setError(`Der Stand ist kleiner als die letzte Ablesung (${fmtNum(last.value, 1)} am ${fmtDate(last.date)}). Bei einem neuen Zähler bitte einen neuen Zähler anlegen.`)
    if (readings.some((r) => r.meterId === meter.id && r.date === date)) return setError('Für dieses Datum gibt es schon eine Ablesung.')
    onSave({ id: uid(), meterId: meter.id, date, value: v, source, note: '' })
    setValue(''); setError('')
  }

  return (
    <form onSubmit={submit} className="form-row">
      {meters.length > 1 && (
        <Field label="Zähler">
          <select value={meterId} onChange={(e) => setMeterId(e.target.value)}>
            {meters.map((m) => <option key={m.id} value={m.id}>{MEDIA[m.medium].icon} {m.name}</option>)}
          </select>
        </Field>
      )}
      <Field label="Datum"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label={`Zählerstand (${meter?.unit || ''})`} hint={last ? `Zuletzt ${fmtNum(last.value, 1)} am ${fmtDate(last.date)}` : undefined}>
        <input inputMode="decimal" value={value} onChange={(e) => { setValue(e.target.value); setError('') }} placeholder="z. B. 15796" />
      </Field>
      {!compact && (
        <Field label="Quelle">
          <select value={source} onChange={(e) => setSource(e.target.value)}>
            {Object.entries(SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
      )}
      <button type="submit" className="form-submit">Speichern</button>
      {error && <p className="form-error">{error}</p>}
    </form>
  )
}

function MeterForm({ initial, onSave, onCancel }) {
  const [m, setM] = useState(() => initial || { id: uid(), medium: 'strom', name: '', number: '', unit: 'kWh', factors: [] })
  const set = (k, v) => setM((p) => ({ ...p, [k]: v }))
  const [error, setError] = useState('')
  function changeMedium(medium) {
    setM((p) => ({ ...p, medium, unit: medium === 'strom' ? 'kWh' : 'm³', factors: medium === 'gas' && !p.factors?.length ? [{ from: '2020-01-01', zustandszahl: 0.9677, brennwert: 11.5 }] : p.factors }))
  }
  function setFactor(i, k, v) { setM((p) => ({ ...p, factors: p.factors.map((f, j) => (j === i ? { ...f, [k]: v } : f)) })) }
  function submit(e) {
    e.preventDefault()
    if (!m.name.trim()) return setError('Bitte einen Namen eingeben.')
    const factors = (m.factors || []).map((f) => ({ from: f.from, zustandszahl: parseNum(f.zustandszahl) ?? 1, brennwert: parseNum(f.brennwert) ?? 1 }))
    onSave({ ...m, name: m.name.trim(), factors })
  }
  return (
    <form onSubmit={submit} className="panel">
      <div className="form-grid">
        <Field label="Art">
          <select value={m.medium} onChange={(e) => changeMedium(e.target.value)}>
            {MEDIA_LIST.map((x) => <option key={x.id} value={x.id}>{x.icon} {x.label}</option>)}
          </select>
        </Field>
        <Field label="Name"><input value={m.name} onChange={(e) => { set('name', e.target.value); setError('') }} placeholder="z. B. Stromzähler Wohnung" /></Field>
        <Field label="Zählernummer"><input value={m.number} onChange={(e) => set('number', e.target.value)} /></Field>
        <Field label="Einheit am Zähler">
          <select value={m.unit} onChange={(e) => set('unit', e.target.value)}>
            <option value="kWh">kWh</option><option value="m³">m³</option>
          </select>
        </Field>
      </div>
      {m.medium === 'gas' && m.unit === 'm³' && (
        <div className="subpanel">
          <p className="muted small">Umrechnung m³ → kWh = Zustandszahl × Brennwert. Beide Werte stehen auf der Gasrechnung; bei Änderung eine neue Zeile mit Gültigkeitsdatum anlegen.</p>
          {m.factors.map((f, i) => (
            <div key={i} className="form-row">
              <Field label="Gültig ab"><input type="date" value={f.from} onChange={(e) => setFactor(i, 'from', e.target.value)} /></Field>
              <Field label="Zustandszahl"><input inputMode="decimal" value={f.zustandszahl} onChange={(e) => setFactor(i, 'zustandszahl', e.target.value)} /></Field>
              <Field label="Brennwert (kWh/m³)"><input inputMode="decimal" value={f.brennwert} onChange={(e) => setFactor(i, 'brennwert', e.target.value)} /></Field>
              <button type="button" className="btn-ghost" onClick={() => setM((p) => ({ ...p, factors: p.factors.filter((_, j) => j !== i) }))} aria-label="Zeile entfernen">✕</button>
            </div>
          ))}
          <button type="button" className="btn-ghost" onClick={() => setM((p) => ({ ...p, factors: [...p.factors, { from: todayISO(), zustandszahl: '', brennwert: '' }] }))}>+ Umrechnungswerte</button>
        </div>
      )}
      {error && <p className="form-error">{error}</p>}
      <div className="btn-row">
        <button type="submit">Zähler speichern</button>
        <button type="button" className="btn-secondary" onClick={onCancel}>Abbrechen</button>
      </div>
    </form>
  )
}

export default function Readings() {
  const { meters, setMeters, readings, setReadings } = useData()
  const [selected, setSelected] = useState(meters[0]?.id)
  const [editMeter, setEditMeter] = useState(null)
  const meter = meters.find((m) => m.id === selected) || meters[0]
  const rs = meter ? readingsFor(meter.id, readings).reverse() : []

  function saveMeter(m) {
    setMeters((p) => (p.some((x) => x.id === m.id) ? p.map((x) => (x.id === m.id ? m : x)) : [...p, m]))
    setSelected(m.id); setEditMeter(null)
  }
  function deleteMeter(m) {
    if (!window.confirm(`Zähler „${m.name}“ mit allen ${readingsFor(m.id, readings).length} Ablesungen löschen?`)) return
    setMeters((p) => p.filter((x) => x.id !== m.id))
    setReadings((p) => p.filter((r) => r.meterId !== m.id))
    setSelected(undefined)
  }

  return (
    <>
      <div className="module">
        <div className="module-head">
          <h2>Zähler</h2>
          <button onClick={() => setEditMeter('new')}>+ Zähler</button>
        </div>
        {editMeter && <MeterForm initial={editMeter === 'new' ? null : editMeter} onSave={saveMeter} onCancel={() => setEditMeter(null)} />}
        {!meters.length && !editMeter && <Empty>Noch keine Zähler. Lege einen an oder spiele unter Datensicherung die Startdatei ein.</Empty>}
        <div className="chip-row">
          {meters.map((m) => (
            <button key={m.id} className={`chip${meter?.id === m.id ? ' active' : ''}`} onClick={() => setSelected(m.id)}>
              {MEDIA[m.medium].icon} {m.name}
            </button>
          ))}
        </div>
        {meter && !editMeter && (
          <p className="muted small">
            {MEDIA[meter.medium].label} · Einheit {meter.unit}{meter.number ? ` · Nr. ${meter.number}` : ''}
            {meter.medium === 'gas' && meter.unit === 'm³' && ` · aktueller Umrechnungsfaktor ${fmtNum(factorAt(meter, todayISO()), 3)} kWh/m³`}
            {'  '}
            <button className="link" onClick={() => setEditMeter(meter)}>Bearbeiten</button>{' · '}
            <button className="link danger" onClick={() => deleteMeter(meter)}>Löschen</button>
          </p>
        )}
      </div>

      {meter && (
        <div className="module">
          <h2>Ablesungen · {meter.name}</h2>
          <ReadingForm key={meter.id} meters={[meter]} onSave={(r) => setReadings((p) => [...p, r])} />
          <div className="table-wrapper">
            <table>
              <thead><tr><th>Datum</th><th className="num">Stand ({meter.unit})</th><th className="num">Verbrauch seit davor</th><th className="num">pro Tag</th><th>Quelle</th><th /></tr></thead>
              <tbody>
                {rs.map((r, i) => {
                  const prev = rs[i + 1]
                  const diff = prev ? (r.value - prev.value) * factorAt(meter, prev.date) : null
                  const days = prev ? daysBetween(prev.date, r.date) : null
                  return (
                    <tr key={r.id}>
                      <td>{fmtDate(r.date)}</td>
                      <td className="num">{fmtNum(r.value, r.value % 1 ? 1 : 0)}</td>
                      <td className="num">{diff != null ? `${fmtInt(diff)} ${MEDIA[meter.medium].unit}` : ''}</td>
                      <td className="num">{diff != null && days ? fmtNum(diff / days, 1) : ''}</td>
                      <td>{SOURCES[r.source] || r.source}{r.note ? ` · ${r.note}` : ''}</td>
                      <td className="num"><button className="btn-ghost" aria-label="Ablesung löschen" onClick={() => window.confirm(`Ablesung vom ${fmtDate(r.date)} löschen?`) && setReadings((p) => p.filter((x) => x.id !== r.id))}>✕</button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {!rs.length && <Empty>Noch keine Ablesungen.</Empty>}
        </div>
      )}
    </>
  )
}
