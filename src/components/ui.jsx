import { MEDIA_LIST } from '../calc'

export function Field({ label, hint, children, wide }) {
  return (
    <label className={`field${wide ? ' field-wide' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  )
}

export function MediumTabs({ value, onChange, media = MEDIA_LIST }) {
  return (
    <div className="tabs" role="tablist">
      {media.map((m) => (
        <button key={m.id} role="tab" aria-selected={value === m.id} className={`tab${value === m.id ? ' active' : ''}`} onClick={() => onChange(m.id)}>
          <span aria-hidden="true">{m.icon}</span> {m.label}
        </button>
      ))}
    </div>
  )
}

export function Empty({ children }) {
  return <p className="empty">{children}</p>
}

export function RecCard({ level, children }) {
  return <div className={`rec rec-${level}`}>{children}</div>
}

export function Stat({ label, value, sub, accent }) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className="stat-value" style={accent ? { color: accent } : undefined}>{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  )
}
