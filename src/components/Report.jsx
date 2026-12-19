import { useState } from 'react'
import { useData } from '../DataContext'
import { SECTIONS } from '../report/buildDeck'
import { climateYears, yearSummary } from '../weatherStats'
import { todayISO, fmtDate } from '../calc'
import { lsGet } from '../lsGet'
import { Field, Empty } from './ui'

const GROUPS = [...new Set(SECTIONS.map((s) => s.group))]

export default function Report() {
  const data = useData()
  const { activeMedia, climate, boilerLogs } = data
  const saved = lsGet('reportOptions', null)
  const years = climateYears(climate)
  const defYear = [...years].reverse().find((y) => yearSummary(climate, y).complete) || years[years.length - 1]
  const [title, setTitle] = useState(saved?.title || 'Energiekosten im Überblick')
  const [media, setMedia] = useState(() => new Set(saved?.media?.filter((m) => activeMedia.some((a) => a.id === m)) || activeMedia.map((m) => m.id)))
  const [sections, setSections] = useState(() => new Set(saved?.sections ? [...saved.sections, ...SECTIONS.filter((s) => !(saved.known || []).includes(s.id) && s.group === 'Heizung').map((s) => s.id)] : SECTIONS.map((s) => s.id)))
  const [weatherYear, setWeatherYear] = useState(saved?.weatherYear && years.includes(saved.weatherYear) ? saved.weatherYear : defYear)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const toggle = (set, setter, id) => setter(() => { const n = new Set(set); n.has(id) ? n.delete(id) : n.add(id); return n })
  const groupAll = (g, on) => setSections((p) => { const n = new Set(p); SECTIONS.filter((s) => s.group === g).forEach((s) => (on ? n.add(s.id) : n.delete(s.id))); return n })

  async function create() {
    if (!sections.size) return setMsg('Bitte mindestens einen Abschnitt auswählen.')
    const needsMedia = SECTIONS.some((s) => sections.has(s.id) && !['Wetter', 'Heizung', 'Allgemein'].includes(s.group))
    if (needsMedia && !media.size) return setMsg('Bitte mindestens eine Energieart auswählen.')
    setBusy(true); setMsg('')
    try {
      const opts = { title: title.trim() || 'Energiekosten', media: [...media], sections: SECTIONS.map((s) => s.id).filter((id) => sections.has(id)), known: SECTIONS.map((s) => s.id), weatherYear }
      localStorage.setItem('reportOptions', JSON.stringify(opts))
      const [{ default: PptxGenJS }, { buildDeck }] = await Promise.all([import('pptxgenjs'), import('../report/buildDeck')])
      const pres = await buildDeck(PptxGenJS, data, opts)
      await pres.writeFile({ fileName: `Energiekosten_${todayISO()}.pptx` })
      setMsg(`Präsentation erstellt (Energiekosten_${todayISO()}.pptx). Sie liegt in deinen Downloads.`)
    } catch (err) {
      setMsg(`Die Präsentation konnte nicht erstellt werden: ${err.message}`)
    } finally { setBusy(false) }
  }

  if (!activeMedia.length && !years.length && !boilerLogs?.length) return <div className="module"><Empty>Noch keine Daten für eine Präsentation.</Empty></div>

  return (
    <>
      <div className="module">
        <h2>Präsentation zusammenstellen</h2>
        <p className="muted small">Die App erzeugt eine PowerPoint-Datei mit den aktuellen Daten aus diesem Browser, Stand {fmtDate(todayISO())}. Die Diagramme sind echte PowerPoint-Diagramme und lassen sich dort weiter bearbeiten. Vor jedem Themenblock steht eine Kapitelfolie; die Heizungsfolien nutzen die Einträge der Heizungsanlage und die Angaben unter „Mein Haus“.</p>
        <div className="form-grid">
          <Field label="Titel"><input value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          {years.length > 0 && (
            <Field label="Jahr für die Wetterfolien">
              <select value={weatherYear} onChange={(e) => setWeatherYear(+e.target.value)}>
                {[...years].reverse().map((y) => <option key={y} value={y}>{y}{yearSummary(climate, y).complete ? '' : ' (unvollständig)'}</option>)}
              </select>
            </Field>
          )}
        </div>
        {activeMedia.length > 0 && (
          <>
            <h3 className="subhead">Energiearten</h3>
            <div className="chip-row">
              {activeMedia.map((m) => (
                <label key={m.id} className={`check-chip${media.has(m.id) ? ' on' : ''}`}>
                  <input type="checkbox" checked={media.has(m.id)} onChange={() => toggle(media, setMedia, m.id)} /> {m.icon} {m.label}
                </label>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="module">
        <h2>Inhalte</h2>
        <div className="section-grid">
          {GROUPS.map((g) => (
            <div key={g} className="section-group">
              <div className="section-group-head">
                <h3 className="subhead">{g}</h3>
                <span className="small">
                  <button className="link" onClick={() => groupAll(g, true)}>alle</button>{' · '}
                  <button className="link" onClick={() => groupAll(g, false)}>keine</button>
                </span>
              </div>
              {SECTIONS.filter((s) => s.group === g).map((s) => (
                <label key={s.id} className="check-row">
                  <input type="checkbox" checked={sections.has(s.id)} onChange={() => toggle(sections, setSections, s.id)} />
                  {s.label}
                </label>
              ))}
            </div>
          ))}
        </div>
        <div className="btn-row" style={{ marginTop: '1rem' }}>
          <button onClick={create} disabled={busy}>{busy ? 'Erstelle …' : `PowerPoint erstellen (${sections.size} Abschnitte)`}</button>
        </div>
        {msg && <p className="small" role="status" style={{ marginTop: '0.6rem' }}>{msg}</p>}
      </div>
    </>
  )
}
