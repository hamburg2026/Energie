import { useState } from 'react'
import { GLOSSARY, GLOSSARY_GROUPS, searchGlossary } from '../glossary'

// Durchsuchbares Glossar. `valueFor(entry)` liefert den aktuellen Wert als Text (oder null).
export default function Glossary({ valueFor }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('')

  const hits = searchGlossary(query, group ? GLOSSARY.filter((e) => e.group === group) : GLOSSARY)
  const groups = GLOSSARY_GROUPS.filter((g) => hits.some((e) => e.group === g))

  return (
    <div className="module" id="glossar">
      <div className="module-head">
        <h2>Begriffe erklärt</h2>
        <button className="btn-secondary" onClick={() => setOpen((o) => !o)} aria-expanded={open}>{open ? 'Zuklappen' : 'Aufklappen'}</button>
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        Was die Werte aus dem Gerätestatus bedeuten und worauf du achten solltest{valueFor ? ' – mit deinem letzten Wert' : ''}.
      </p>
      {open && (
        <>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Begriff suchen, z. B. Modulation" aria-label="Glossar durchsuchen" style={{ margin: '0.9rem 0 0.75rem', width: '100%' }} />
          <div className="chip-row">
            <button className={`chip${group === '' ? ' active' : ''}`} onClick={() => setGroup('')}>Alle</button>
            {GLOSSARY_GROUPS.map((g) => (
              <button key={g} className={`chip${group === g ? ' active' : ''}`} onClick={() => setGroup(g === group ? '' : g)}>{g}</button>
            ))}
          </div>
          {hits.length === 0 && <p className="muted small">Kein Begriff gefunden.</p>}
          {groups.map((g) => (
            <div key={g}>
              <h3 className="subhead">{g}</h3>
              <dl className="glossary">
                {hits.filter((e) => e.group === g).map((e) => {
                  const value = valueFor?.(e)
                  return (
                    <div key={e.id} className="glossary-item" id={`glossar-${e.id}`}>
                      <dt>
                        <span>{e.term}</span>
                        {value != null && <span className="glossary-value">{value}</span>}
                      </dt>
                      <dd>
                        {e.text}
                        {e.tip && <div className="glossary-tip">{e.tip}</div>}
                      </dd>
                    </div>
                  )
                })}
              </dl>
            </div>
          ))}
        </>
      )}
    </div>
  )
}
