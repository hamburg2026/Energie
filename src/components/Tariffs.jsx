import { useState } from 'react'
import { useData } from '../DataContext'
import { uid } from '../store'
import { MEDIA, priceToDisplay, priceFromInput, parseNum, fmtDate, todayISO, tariffAt } from '../calc'
import { fmtNum, fmt } from '../fmt'
import { Field, MediumTabs, Empty } from './ui'

export const KINDS = { grundversorgung: 'Grundversorgung', festpreis: 'Festpreis / Preisgarantie', sonder: 'Sondervertrag', sonstiges: 'Sonstiges' }
export const GUARANTEES = { voll: 'Volle Preisgarantie', eingeschraenkt: 'Eingeschränkte Garantie', keine: 'Keine Garantie', unbekannt: 'Unbekannt' }

function TariffForm({ medium, initial, status, onSave, onCancel }) {
  const md = MEDIA[medium]
  const [t, setT] = useState(() => initial
    ? { ...initial, ap: fmtIn(priceToDisplay(medium, initial.ap)), ap2: fmtIn(priceToDisplay(medium, initial.ap2)), gp: fmtIn(initial.gp) }
    : { id: uid(), medium, provider: '', name: '', kind: status === 'angebot' ? 'festpreis' : 'grundversorgung', status, validFrom: todayISO(), validTo: '', ap: '', ap2: '', gp: '', guarantee: 'unbekannt', minTerm: '', checkedAt: todayISO(), note: '' })
  const [error, setError] = useState('')
  const set = (k, v) => { setT((p) => ({ ...p, [k]: v })); setError('') }
  function submit(e) {
    e.preventDefault()
    const ap = priceFromInput(medium, t.ap), gp = parseNum(t.gp)
    if (!t.provider.trim()) return setError('Bitte den Anbieter eingeben.')
    if (ap == null || ap <= 0) return setError(`Bitte den Arbeitspreis in ${md.priceUnit} eingeben.`)
    if (gp == null || gp < 0) return setError('Bitte den Grundpreis pro Jahr eingeben (0, wenn keiner).')
    if (!t.validFrom) return setError('Bitte „gültig ab“ angeben.')
    onSave({ ...t, provider: t.provider.trim(), ap, ap2: priceFromInput(medium, t.ap2), gp, minTerm: parseNum(t.minTerm), validTo: t.validTo || null })
  }
  return (
    <form onSubmit={submit} className="panel">
      <div className="form-grid">
        <Field label="Anbieter"><input value={t.provider} onChange={(e) => set('provider', e.target.value)} placeholder="z. B. E.ON" /></Field>
        <Field label="Tarifname"><input value={t.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label="Art">
          <select value={t.kind} onChange={(e) => set('kind', e.target.value)}>
            {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label={`Arbeitspreis brutto (${md.priceUnit})`}><input inputMode="decimal" value={t.ap} onChange={(e) => set('ap', e.target.value)} /></Field>
        {medium === 'wasser' && <Field label="Abwasser brutto (€/m³)" hint="optional"><input inputMode="decimal" value={t.ap2} onChange={(e) => set('ap2', e.target.value)} /></Field>}
        <Field label="Grundpreis brutto (€/Jahr)"><input inputMode="decimal" value={t.gp} onChange={(e) => set('gp', e.target.value)} /></Field>
        <Field label={status === 'angebot' ? 'Lieferbeginn ab' : 'Gültig ab'}><input type="date" value={t.validFrom} onChange={(e) => set('validFrom', e.target.value)} /></Field>
        <Field label="Vertragsende / Preisgarantie bis" hint="optional"><input type="date" value={t.validTo || ''} onChange={(e) => set('validTo', e.target.value)} /></Field>
        <Field label="Preisgarantie">
          <select value={t.guarantee} onChange={(e) => set('guarantee', e.target.value)}>
            {Object.entries(GUARANTEES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        {status === 'angebot' && <Field label="Laufzeit (Monate)"><input inputMode="numeric" value={t.minTerm ?? ''} onChange={(e) => set('minTerm', e.target.value)} /></Field>}
        {status === 'angebot' && <Field label="Preis geprüft am"><input type="date" value={t.checkedAt || ''} onChange={(e) => set('checkedAt', e.target.value)} /></Field>}
        <Field label="Notiz" wide><input value={t.note || ''} onChange={(e) => set('note', e.target.value)} /></Field>
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className="btn-row">
        <button type="submit">Speichern</button>
        <button type="button" className="btn-secondary" onClick={onCancel}>Abbrechen</button>
      </div>
    </form>
  )
}
const fmtIn = (v) => (v == null || v === '' ? '' : String(Math.round(v * 10000) / 10000).replace('.', ','))

function TariffTable({ list, medium, onEdit, onDelete, offer, currentId }) {
  const md = MEDIA[medium]
  const price = (v) => (v == null ? '' : md.unit === 'kWh' ? `${fmtNum(v * 100, 2)} ct` : `${fmtNum(v, 2)} €`)
  return (
    <div className="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>{offer ? 'Lieferbeginn' : 'Gültig ab'}</th><th>Anbieter / Tarif</th><th className="num">Arbeitspreis</th>
            {medium === 'wasser' && <th className="num">Abwasser</th>}
            <th className="num">Grundpreis/Jahr</th><th>Art</th><th />
          </tr>
        </thead>
        <tbody>
          {list.map((t) => (
            <tr key={t.id} className={t.id === currentId ? 'row-current' : ''}>
              <td>{fmtDate(t.validFrom)}{t.validTo ? ` – ${fmtDate(t.validTo)}` : ''}{t.id === currentId && <span className="badge">aktuell</span>}</td>
              <td>{t.provider}{t.name ? ` · ${t.name}` : ''}{t.note && <div className="muted small">{t.note}</div>}</td>
              <td className="num">{price(t.ap)}</td>
              {medium === 'wasser' && <td className="num">{price(t.ap2)}</td>}
              <td className="num">{fmt(t.gp)}</td>
              <td>{KINDS[t.kind]}{offer && t.minTerm ? ` · ${t.minTerm} Mon.` : ''}{offer && t.checkedAt && <div className="muted small">geprüft {fmtDate(t.checkedAt)}</div>}</td>
              <td className="num nowrap">
                <button className="btn-ghost" onClick={() => onEdit(t)} aria-label="Bearbeiten">✎</button>
                <button className="btn-ghost" onClick={() => onDelete(t)} aria-label="Löschen">✕</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function Tariffs() {
  const { tariffs, setTariffs, activeMedia } = useData()
  const [medium, setMedium] = useState(activeMedia[0]?.id || 'gas')
  const [edit, setEdit] = useState(null) // {status, tariff?}
  const own = tariffs.filter((t) => t.medium === medium && t.status !== 'angebot').sort((a, b) => b.validFrom.localeCompare(a.validFrom))
  const offers = tariffs.filter((t) => t.medium === medium && t.status === 'angebot')
  const current = tariffAt(tariffs, medium, todayISO())

  const save = (t) => { setTariffs((p) => (p.some((x) => x.id === t.id) ? p.map((x) => (x.id === t.id ? t : x)) : [...p, t])); setEdit(null) }
  const del = (t) => window.confirm(`„${t.provider} ${t.name || ''}“ löschen?`) && setTariffs((p) => p.filter((x) => x.id !== t.id))

  return (
    <>
      <MediumTabs value={medium} onChange={(m) => { setMedium(m); setEdit(null) }} />
      <div className="module">
        <div className="module-head">
          <h2>Mein Tarif und Preisverlauf</h2>
          <button onClick={() => setEdit({ status: 'aktiv' })}>+ Preis / Tarif</button>
        </div>
        <p className="muted small">Jede Preisänderung und jeder Anbieterwechsel ist eine eigene Zeile mit Datum. Angekündigte Preise mit künftigem Datum eintragen, dann rechnet die App sie automatisch ein.</p>
        {edit?.status === 'aktiv' && <TariffForm medium={medium} status="aktiv" initial={edit.tariff} onSave={save} onCancel={() => setEdit(null)} />}
        {own.length ? <TariffTable list={own} medium={medium} currentId={current?.id} onEdit={(t) => setEdit({ status: 'aktiv', tariff: t })} onDelete={del} /> : <Empty>Noch kein Tarif erfasst.</Empty>}
      </div>
      <div className="module">
        <div className="module-head">
          <h2>Angebote zum Vergleich</h2>
          <button onClick={() => setEdit({ status: 'angebot' })}>+ Angebot</button>
        </div>
        <p className="muted small">Angebote aus Vergleichsportalen oder direkt vom Anbieter, am besten mit deiner Postleitzahl und deinem Jahresverbrauch abgefragt. Der Tarifcheck vergleicht sie mit deinem Tarif.</p>
        {edit?.status === 'angebot' && <TariffForm medium={medium} status="angebot" initial={edit.tariff} onSave={save} onCancel={() => setEdit(null)} />}
        {offers.length ? <TariffTable list={offers} medium={medium} offer onEdit={(t) => setEdit({ status: 'angebot', tariff: t })} onDelete={del} /> : <Empty>Noch keine Angebote erfasst.</Empty>}
      </div>
    </>
  )
}
