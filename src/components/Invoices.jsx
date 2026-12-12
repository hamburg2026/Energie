import { useState } from 'react'
import { useData } from '../DataContext'
import { uid } from '../store'
import { MEDIA, MEDIA_LIST, parseNum, fmtDate, daysBetween } from '../calc'
import { fmt, fmtInt, fmtNum } from '../fmt'
import { Field, Empty } from './ui'

function InvoiceForm({ initial, onSave, onCancel, defaultMedium }) {
  const [v, setV] = useState(() => initial ? { ...initial, consumption: String(initial.consumption).replace('.', ','), amount: String(initial.amount).replace('.', ','), relief: initial.relief ? String(initial.relief).replace('.', ',') : '' }
    : { id: uid(), medium: defaultMedium, provider: '', from: '', to: '', consumption: '', amount: '', relief: '', note: '' })
  const [error, setError] = useState('')
  const set = (k, x) => { setV((p) => ({ ...p, [k]: x })); setError('') }
  function submit(e) {
    e.preventDefault()
    const consumption = parseNum(v.consumption), amount = parseNum(v.amount)
    if (!v.from || !v.to || v.to <= v.from) return setError('Bitte einen gültigen Abrechnungszeitraum angeben.')
    if (!consumption || consumption <= 0) return setError('Bitte den abgerechneten Verbrauch eingeben.')
    if (amount == null) return setError('Bitte die Energiekosten brutto eingeben.')
    onSave({ ...v, consumption, amount, relief: parseNum(v.relief) || 0 })
  }
  const md = MEDIA[v.medium]
  return (
    <form onSubmit={submit} className="panel">
      <div className="form-grid">
        <Field label="Art">
          <select value={v.medium} onChange={(e) => set('medium', e.target.value)}>
            {MEDIA_LIST.map((m) => <option key={m.id} value={m.id}>{m.icon} {m.label}</option>)}
          </select>
        </Field>
        <Field label="Anbieter"><input value={v.provider} onChange={(e) => set('provider', e.target.value)} /></Field>
        <Field label="Von"><input type="date" value={v.from} onChange={(e) => set('from', e.target.value)} /></Field>
        <Field label="Bis"><input type="date" value={v.to} onChange={(e) => set('to', e.target.value)} /></Field>
        <Field label={`Verbrauch (${md.unit})`}><input inputMode="decimal" value={v.consumption} onChange={(e) => set('consumption', e.target.value)} /></Field>
        <Field label="Energiekosten brutto (€)" hint="Summe vor Abzug der Abschläge"><input inputMode="decimal" value={v.amount} onChange={(e) => set('amount', e.target.value)} /></Field>
        <Field label="Entlastungen (€)" hint="z. B. Preisbremse, optional"><input inputMode="decimal" value={v.relief} onChange={(e) => set('relief', e.target.value)} /></Field>
        <Field label="Notiz"><input value={v.note} onChange={(e) => set('note', e.target.value)} /></Field>
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className="btn-row">
        <button type="submit">Speichern</button>
        <button type="button" className="btn-secondary" onClick={onCancel}>Abbrechen</button>
      </div>
    </form>
  )
}

export default function Invoices() {
  const { invoices, setInvoices, activeMedia } = useData()
  const [edit, setEdit] = useState(null)
  const list = [...invoices].sort((a, b) => b.from.localeCompare(a.from))
  const save = (x) => { setInvoices((p) => (p.some((i) => i.id === x.id) ? p.map((i) => (i.id === x.id ? x : i)) : [...p, x])); setEdit(null) }
  return (
    <div className="module">
      <div className="module-head">
        <h2>Rechnungen</h2>
        <button onClick={() => setEdit('new')}>+ Rechnung</button>
      </div>
      <p className="muted small">Jahresabrechnungen der Versorger. Daraus ergibt sich der tatsächlich gezahlte Preis pro Einheit, inklusive Grundpreis und Entlastungen.</p>
      {edit && <InvoiceForm initial={edit === 'new' ? null : edit} defaultMedium={activeMedia[0]?.id || 'gas'} onSave={save} onCancel={() => setEdit(null)} />}
      {list.length ? (
        <div className="table-wrapper">
          <table>
            <thead><tr><th>Zeitraum</th><th>Art / Anbieter</th><th className="num">Verbrauch</th><th className="num">Kosten netto Entlastung</th><th className="num">effektiv</th><th className="num">auf 365 Tage</th><th /></tr></thead>
            <tbody>
              {list.map((i) => {
                const md = MEDIA[i.medium]
                const paid = i.amount - (i.relief || 0)
                const days = daysBetween(i.from, i.to) + 1
                const eff = paid / i.consumption
                return (
                  <tr key={i.id}>
                    <td>{fmtDate(i.from)} – {fmtDate(i.to)}<div className="muted small">{days} Tage</div></td>
                    <td>{md.icon} {i.provider}{i.note && <div className="muted small">{i.note}</div>}</td>
                    <td className="num">{fmtInt(i.consumption)} {md.unit}</td>
                    <td className="num">{fmt(paid)}{i.relief ? <div className="muted small">brutto {fmt(i.amount)}</div> : null}</td>
                    <td className="num">{md.unit === 'kWh' ? `${fmtNum(eff * 100, 2)} ct/kWh` : `${fmtNum(eff, 2)} €/m³`}</td>
                    <td className="num">{fmt((paid / days) * 365)}</td>
                    <td className="num nowrap">
                      <button className="btn-ghost" onClick={() => setEdit(i)} aria-label="Bearbeiten">✎</button>
                      <button className="btn-ghost" onClick={() => window.confirm('Rechnung löschen?') && setInvoices((p) => p.filter((x) => x.id !== i.id))} aria-label="Löschen">✕</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : <Empty>Noch keine Rechnungen erfasst.</Empty>}
    </div>
  )
}
