import { useRef, useState } from 'react'
import { useData } from '../DataContext'
import { uid } from '../store'
import { todayISO, fmtDate } from '../calc'
import { PROFILE_FIELDS, ROOM_PROBLEMS, normalizeHouse, suggestions, houseToMarkdown, houseFile, parseHouseFile } from '../house'
import { Field } from './ui'

// Hausprofil, Problemräume, Maßnahmen-Checkliste und Erkenntnisse.
// Gespeichert in settings.house → Datensicherung und iCloud-Abgleich sichern es mit.
export default function HouseProfile() {
  const { settings, setSettings } = useData()
  const house = normalizeHouse(settings.house)
  const [open, setOpen] = useState(false)
  const [newAction, setNewAction] = useState('')
  const [notes, setNotes] = useState(house.notes)
  const [msg, setMsg] = useState('')
  const fileRef = useRef(null)

  const save = (patch) => setSettings({ ...settings, house: { ...house, ...patch, updatedAt: Date.now() } })
  const setProfile = (id, v) => save({ profile: { ...house.profile, [id]: v === '' ? undefined : v } })
  const setRoom = (id, patch) => save({ rooms: house.rooms.map((r) => (r.id === id ? { ...r, ...patch } : r)) })
  const addAction = (text, ruleId) => text.trim() && save({ actions: [...house.actions, { id: uid(), text: text.trim(), done: false, ruleId }] })
  const toggle = (a) => save({ actions: house.actions.map((x) => (x.id === a.id ? { ...x, done: !x.done, doneAt: !x.done ? todayISO() : undefined } : x)) })

  const filled = PROFILE_FIELDS.filter((f) => house.profile[f.id] != null && house.profile[f.id] !== '').length
  const done = house.actions.filter((a) => a.done).length
  const sugg = suggestions(house)
  const groups = [...new Set(PROFILE_FIELDS.map((f) => f.group))]

  function download() {
    const blob = new Blob([houseFile(house)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `hauswissen-${todayISO()}.json`; a.click()
    URL.revokeObjectURL(url)
  }
  async function importFile(file) {
    if (!file) return
    try {
      const h = parseHouseFile(await file.text())
      if ((filled || house.actions.length || house.notes) && !window.confirm('Vorhandene Hausdaten durch die Datei ersetzen?')) return
      setSettings({ ...settings, house: { ...h, updatedAt: Date.now() } })
      setNotes(h.notes); setMsg('Hauswissen importiert.')
    } catch (e) { setMsg(e.message || 'Datei konnte nicht gelesen werden.') }
    if (fileRef.current) fileRef.current.value = ''
  }
  async function copyText() {
    try { await navigator.clipboard.writeText(houseToMarkdown(house)); setMsg('Als Text kopiert – z. B. zum Einfügen in eine Unterhaltung mit Claude.') }
    catch { setMsg('Kopieren nicht möglich.') }
  }

  return (
    <div className="module" id="mein-haus">
      <div className="module-head">
        <h2>Mein Haus</h2>
        <button className="btn-secondary" onClick={() => setOpen((o) => !o)} aria-expanded={open}>{open ? 'Zuklappen' : 'Aufklappen'}</button>
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        {filled || house.actions.length
          ? `${filled} von ${PROFILE_FIELDS.length} Angaben · ${house.rooms.length} Problemräume · Maßnahmen ${done} von ${house.actions.length} erledigt`
          : 'Hausprofil, Problemräume und Maßnahmen als Checkliste. Die Angaben verbessern die Hinweise der Auswertung.'}
      </p>

      {open && (
        <>
          {groups.map((g) => (
            <div key={g}>
              <h3 className="subhead">{g}</h3>
              <div className="form-grid">
                {PROFILE_FIELDS.filter((f) => f.group === g).map((f) => (
                  <Field key={f.id} label={f.label}>
                    {f.options ? (
                      <select value={house.profile[f.id] ?? ''} onChange={(e) => setProfile(f.id, e.target.value)}>
                        <option value="">–</option>
                        {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    ) : f.type === 'number' ? (
                      <input type="number" inputMode="decimal" placeholder={f.placeholder} value={house.profile[f.id] ?? ''} onChange={(e) => setProfile(f.id, e.target.value === '' ? '' : Number(e.target.value))} />
                    ) : (
                      <input type={f.type === 'date' ? 'date' : 'text'} placeholder={f.placeholder} value={house.profile[f.id] ?? ''} onChange={(e) => setProfile(f.id, e.target.value)} />
                    )}
                  </Field>
                ))}
              </div>
            </div>
          ))}

          <h3 className="subhead">Problemräume</h3>
          {house.rooms.map((r) => (
            <div key={r.id} className="house-room">
              <input value={r.name || ''} placeholder="Raum, z. B. Esszimmer" aria-label="Raum" onChange={(e) => setRoom(r.id, { name: e.target.value })} />
              <select value={r.problem} aria-label="Problem" onChange={(e) => setRoom(r.id, { problem: e.target.value })}>
                {ROOM_PROBLEMS.map((p) => <option key={p}>{p}</option>)}
              </select>
              <input value={r.note || ''} placeholder="Notiz, z. B. weit weg von der Heizung" aria-label="Notiz" onChange={(e) => setRoom(r.id, { note: e.target.value })} />
              <button className="btn-ghost" aria-label="Raum entfernen" onClick={() => save({ rooms: house.rooms.filter((x) => x.id !== r.id) })}>✕</button>
            </div>
          ))}
          <div><button className="btn-secondary" onClick={() => save({ rooms: [...house.rooms, { id: uid(), name: '', problem: 'zu kalt', note: '' }] })}>+ Raum hinzufügen</button></div>

          <h3 className="subhead">Maßnahmen</h3>
          {house.actions.length > 0 && (
            <ul className="house-actions">
              {house.actions.map((a) => (
                <li key={a.id} className={a.done ? 'done' : ''}>
                  <label>
                    <input type="checkbox" checked={!!a.done} onChange={() => toggle(a)} />
                    <span>{a.text}{a.done && a.doneAt && <span className="muted small"> · erledigt {fmtDate(a.doneAt)}</span>}</span>
                  </label>
                  <button className="btn-ghost" aria-label="Maßnahme entfernen" onClick={() => save({ actions: house.actions.filter((x) => x.id !== a.id) })}>✕</button>
                </li>
              ))}
            </ul>
          )}
          <form className="house-add" onSubmit={(e) => { e.preventDefault(); addAction(newAction); setNewAction('') }}>
            <input value={newAction} onChange={(e) => setNewAction(e.target.value)} placeholder="Eigene Maßnahme hinzufügen" aria-label="Neue Maßnahme" />
            <button type="submit" disabled={!newAction.trim()}>Hinzufügen</button>
          </form>
          {sugg.length > 0 && (
            <>
              <p className="muted small" style={{ margin: '0.9rem 0 0.4rem' }}>Vorschläge passend zu deinen Angaben:</p>
              <div className="house-suggestions">
                {sugg.map((s) => (
                  <div key={s.id} className="house-suggestion">
                    <div><div>{s.text}</div><div className="muted small">{s.why}</div></div>
                    <button className="btn-secondary small" onClick={() => addAction(s.text, s.id)}>Übernehmen</button>
                  </div>
                ))}
              </div>
            </>
          )}

          <h3 className="subhead">Erkenntnisse</h3>
          <textarea rows={10} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== house.notes && save({ notes })}
            placeholder="Was ihr herausgefunden habt, z. B. Ergebnisse von Analysen, Gespräche mit dem Heizungsbauer, Messungen …" style={{ width: '100%' }} />

          <div className="btn-row" style={{ marginTop: '1rem' }}>
            <button className="btn-secondary" onClick={copyText}>Als Text kopieren</button>
            <button className="btn-secondary" onClick={download}>Exportieren</button>
            <button className="btn-secondary" onClick={() => fileRef.current?.click()}>Importieren</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => importFile(e.target.files?.[0])} />
          </div>
          {msg && <p className="muted small">{msg}</p>}
          <p className="muted small">Die Angaben bleiben auf deinen Geräten und werden mit der Datensicherung und dem iCloud-Abgleich gesichert.</p>
        </>
      )}
    </div>
  )
}
