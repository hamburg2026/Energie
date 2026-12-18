import { useMemo, useState } from 'react'
import { fmtDec, fmtInt } from '../fmt'
import { fmtDate } from '../calc'
import { heatCurve, curveOf, curveDeviations } from '../boiler'
import { ScatterChart } from './Charts'

const RED = '#dc2626', BLUE = '#2563eb', ORANGE = '#ea580c', GREY = '#9ca3af', TEAL = '#0f766e'
const t1 = (v) => (v == null ? '–' : `${fmtDec(v, 1)} °C`)

// ── Anlagenschema: aktueller Zustand auf einen Blick ───────────────────
function Pump({ x, y, on, label }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <circle r="13" fill={on ? '#ecfdf5' : '#f3f4f6'} stroke={on ? TEAL : GREY} strokeWidth="2" />
      <g className={on ? 'pump-spin' : undefined}>
        <path d="M0,-8 L6,4 L-6,4 Z" fill={on ? TEAL : GREY} transform="rotate(90)" />
      </g>
      <text y="28" textAnchor="middle" fontSize="11" fill={on ? TEAL : '#6b7280'}>{label}: {on == null ? '–' : on ? 'EIN' : 'AUS'}</text>
    </g>
  )
}

export function PlantSchema({ log }) {
  const v = log?.values || {}
  const out = v.aussenTemp ?? log?.outside
  const burnerOn = v.brenner ?? (v.modulation > 0 ? true : null)
  const flow = (on) => (on ? 'flow-on' : undefined)
  return (
    <figure className="chart" style={{ marginTop: '0.5rem' }}>
      <figcaption>Anlage jetzt · {fmtDate(log.date)} {log.time}</figcaption>
      <svg viewBox="0 0 720 322" role="img" aria-label="Schema der Heizungsanlage">
        <defs>
          <linearGradient id="tank" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fdba74" /><stop offset="1" stopColor="#bfdbfe" /></linearGradient>
          <linearGradient id="flame" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#f97316" /><stop offset="1" stopColor="#facc15" /></linearGradient>
        </defs>
        {/* Außenfühler */}
        <g transform="translate(40,40)">
          <rect x="-4" y="-14" width="8" height="28" rx="4" fill="#e0e7ff" stroke={BLUE} />
          <circle cy="16" r="7" fill={BLUE} />
          <text x="16" y="0" fontSize="12" fill="#6b7280">außen</text>
          <text x="16" y="18" fontSize="18" fontWeight="700" fill={BLUE}>{t1(out)}</text>
        </g>
        {/* Kessel */}
        <g transform="translate(60,90)">
          <rect width="150" height="170" rx="14" fill="#fff" stroke="#374151" strokeWidth="2" />
          <text x="75" y="26" textAnchor="middle" fontSize="13" fontWeight="600" fill="#374151">Kessel</text>
          <text x="75" y="56" textAnchor="middle" fontSize="24" fontWeight="700" fill={RED}>{t1(v.kesselTemp ?? v.vorlauf)}</text>
          {v.kesselSoll != null && <text x="75" y="74" textAnchor="middle" fontSize="11" fill="#6b7280">Soll {t1(v.kesselSoll)}</text>}
          <g transform="translate(75,118)">
            {burnerOn ? (
              <path className="flame" d="M0,-30 C14,-12 18,0 10,14 C6,22 -6,22 -10,14 C-18,0 -12,-14 0,-30 Z" fill="url(#flame)" />
            ) : <path d="M0,-24 C10,-10 13,0 7,10 C4,16 -4,16 -7,10 C-13,0 -9,-10 0,-24 Z" fill="none" stroke={GREY} strokeWidth="2" />}
          </g>
          <text x="75" y="156" textAnchor="middle" fontSize="12" fill="#374151">{burnerOn ? `Brenner ${v.modulation != null ? `${fmtInt(v.modulation)} %` : 'an'}` : burnerOn === false ? 'Brenner aus' : ''}</text>
          {v.abgasTemp != null && <text x="75" y="-8" textAnchor="middle" fontSize="11" fill="#7c3aed">Abgas {t1(v.abgasTemp)}</text>}
        </g>
        {/* Heizkreis */}
        <path d="M210,120 H520" stroke={RED} strokeWidth="5" fill="none" className={flow(v.heizkreispumpe)} />
        <path d="M520,200 H210" stroke={BLUE} strokeWidth="5" fill="none" opacity="0.7" className={flow(v.heizkreispumpe)} />
        <Pump x={300} y={120} on={v.heizkreispumpe} label="Heizkreis" />
        <text x="400" y="108" textAnchor="middle" fontSize="13" fontWeight="700" fill={RED}>Vorlauf {t1(v.vorlauf)}</text>
        {v.ruecklauf != null && <text x="400" y="222" textAnchor="middle" fontSize="13" fontWeight="700" fill={BLUE}>Rücklauf {t1(v.ruecklauf)}</text>}
        {/* Heizkörper */}
        <g transform="translate(520,95)">
          {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={i * 14} width="10" height="130" rx="4" fill="#fee2e2" stroke={RED} />)}
          <text x="40" y="150" textAnchor="middle" fontSize="12" fill="#374151">Heizkörper</text>
          {v.raumSoll != null && <text x="40" y="166" textAnchor="middle" fontSize="11" fill="#6b7280">Raum-Soll {fmtInt(v.raumSoll)} °C</text>}
        </g>
        {/* Speicher */}
        <path d="M135,260 V285 H300" stroke={ORANGE} strokeWidth="4" fill="none" className={flow(v.speicherladepumpe)} />
        <Pump x={230} y={285} on={v.speicherladepumpe} label="Speicher" />
        <g transform="translate(300,236)">
          <rect width="64" height="62" rx="24" fill="url(#tank)" stroke="#374151" strokeWidth="1.5" />
          <text x="32" y="30" textAnchor="middle" fontSize="13" fontWeight="700" fill="#7c2d12">{v.warmwasser != null ? `${fmtDec(v.warmwasser, 1)}°` : '–'}</text>
          <text x="32" y="46" textAnchor="middle" fontSize="10" fill="#7c2d12">{v.wwSoll != null ? `Soll ${fmtInt(v.wwSoll)}°` : 'Warmwasser'}</text>
        </g>
        <path d="M364,262 H440" stroke={ORANGE} strokeWidth="3" fill="none" strokeDasharray="4 4" className={flow(v.zirkulation)} />
        <Pump x={460} y={262} on={v.zirkulation} label="Zirkulation" />
      </svg>
    </figure>
  )
}

// ── Heizkennlinie mit Messpunkten und „Was wäre, wenn“ ─────────────────
function Slider({ label, value, min, max, step, onChange, fmt }) {
  return (
    <label className="field" style={{ minWidth: 0 }}>
      <span className="field-label">{label}: <strong>{fmt(value)}</strong></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ width: '100%', padding: 0 }} />
    </label>
  )
}

export function HeatCurvePanel({ logs, last }) {
  const cur = curveOf(last?.values)
  const [whatIf, setWhatIf] = useState(null)
  const w = whatIf || cur || { slope: 1.4, shift: 0, inside: 21 }
  const set = (k) => (val) => setWhatIf({ ...w, [k]: val })
  const devs = useMemo(() => curveDeviations(logs), [logs])
  const measured = logs.filter((l) => l.values?.vorlauf != null && (l.values?.aussenTemp ?? l.outside) != null && l.values?.brenner !== false)
  const xs = []; for (let t = -15; t <= 20; t += 1) xs.push(t)
  const line = (c) => xs.map((t) => ({ x: t, y: heatCurve(t, c) })).filter((p) => p.y >= p.x)
  const lines = []
  if (cur) lines.push({ points: line(cur), color: RED })
  const changed = whatIf && cur && (whatIf.slope !== cur.slope || whatIf.shift !== cur.shift || whatIf.inside !== cur.inside)
  if (changed || (!cur && whatIf)) lines.push({ points: line(w), color: TEAL, dashed: true })
  const pts = measured.map((l) => {
    const t = l.values.aussenTemp ?? l.outside
    return { x: t, y: l.values.vorlauf, color: '#111827', r: 5.5, label: `${fmtDate(l.date)} ${l.time || ''}: ${fmtDec(t, 1)} °C außen → ${fmtDec(l.values.vorlauf, 1)} °C Vorlauf` }
  })
  const meanDiff = devs.length ? devs.reduce((s, d) => s + d.diff, 0) / devs.length : null
  const legend = [cur && { name: `Kennlinie jetzt (Neigung ${fmtDec(cur.slope, 1)}, Niveau ${fmtInt(cur.shift)}, Raum ${fmtInt(cur.inside)} °C)`, color: RED },
    (changed || (!cur && whatIf)) && { name: 'Deine Variante', color: TEAL }, pts.length && { name: 'gemessen', color: '#111827' }].filter(Boolean)
  const at0 = (c) => heatCurve(0, c), atM10 = (c) => heatCurve(-10, c)

  return (
    <div className="subpanel" style={{ marginTop: '1rem' }}>
      <h3 className="subhead" style={{ marginTop: 0 }}>Heizkennlinie</h3>
      <ScatterChart points={pts} lines={lines} legend={legend.length > 1 ? legend : null} xDomain={[-15, 20]} yDomain={[20, 80]} xLabel="außen °C" yLabel="Vorlauf °C" format={(v) => fmtInt(v)} />
      {!cur && <p className="muted small">Neigung, Niveau und Raum-Soll kommen mit dem Viessmann-Abruf. Bis dahin kannst du mit den Reglern eine Kennlinie ausprobieren.</p>}
      <div className="form-grid">
        <Slider label="Neigung" value={w.slope} min={0.2} max={3.5} step={0.1} onChange={set('slope')} fmt={(v) => fmtDec(v, 1)} />
        <Slider label="Niveau" value={w.shift} min={-13} max={40} step={1} onChange={set('shift')} fmt={(v) => `${fmtInt(v)} K`} />
        <Slider label="Raum-Soll" value={w.inside} min={10} max={30} step={1} onChange={set('inside')} fmt={(v) => `${fmtInt(v)} °C`} />
      </div>
      {cur && (
        <p className="small" style={{ margin: '0.5rem 0 0' }}>
          Vorlauf-Soll bei 0 °C: <strong>{fmtInt(at0(cur))} °C</strong>{changed && <> → <strong style={{ color: TEAL }}>{fmtInt(at0(w))} °C</strong></>},
          bei −10 °C: <strong>{fmtInt(atM10(cur))} °C</strong>{changed && <> → <strong style={{ color: TEAL }}>{fmtInt(atM10(w))} °C</strong></>}
          {changed && w.inside !== cur.inside && <> · Raum-Soll {w.inside < cur.inside ? '−' : '+'}{Math.abs(w.inside - cur.inside)} °C ≈ {w.inside < cur.inside ? '−' : '+'}{Math.abs(w.inside - cur.inside) * 6} % Heizenergie</>}
          {' '}{changed && <button className="link" onClick={() => setWhatIf(null)}>zurücksetzen</button>}
        </p>
      )}
      {meanDiff != null && Math.abs(meanDiff) >= 3 && (
        <p className="muted small" style={{ margin: '0.5rem 0 0' }}>
          Gemessen liegt der Vorlauf im Schnitt <strong>{fmtInt(Math.abs(meanDiff))} K {meanDiff > 0 ? 'über' : 'unter'}</strong> der berechneten Kennlinie ({devs.length} {devs.length === 1 ? 'Messung' : 'Messungen'}).
          Mögliche Gründe: Die Regelung arbeitet mit einer gedämpften Außentemperatur, nach der Nachtabsenkung wird kurz höher aufgeheizt, und ohne Mischer folgt der Vorlauf dem Kessel. Die Formel ist die veröffentlichte Viessmann-Näherung – entscheidend ist der Trend über viele Messungen.
        </p>
      )}
    </div>
  )
}

// ── Energiesignatur ───────────────────────────────────────────────────
export function SignaturePanel({ sig, power }) {
  const { pts, reg, limit } = sig
  if (!pts.length) return null
  const xs = pts.map((p) => p.x)
  const lo = Math.min(-5, ...xs), hi = Math.max(18, limit ?? 0, ...xs)
  const lines = reg && reg.b < 0 ? [{ points: [lo, hi].map((x) => ({ x, y: Math.max(0, reg.a + reg.b * x) })), color: ORANGE, dashed: true }] : []
  return (
    <div className="subpanel" style={{ marginTop: '1rem' }}>
      <h3 className="subhead" style={{ marginTop: 0 }}>Energiesignatur</h3>
      <ScatterChart
        points={pts.map((p) => ({ x: p.x, y: p.y, color: RED, label: `${fmtDate(p.iv.from.date)} – ${fmtDate(p.iv.to.date)}: Ø ${fmtDec(p.x, 1)} °C, ${fmtDec(p.y, 1)} h Brenner pro Tag` }))}
        lines={lines} xDomain={[lo, hi]} yDomain={[0, 24]} xLabel="Ø außen °C" yLabel="Brennerstunden pro Tag" format={(v) => fmtInt(v)} />
      {reg && reg.b < 0 ? (
        <p className="small" style={{ margin: 0 }}>
          Pro Grad kälter läuft der Brenner etwa <strong>{fmtDec(-reg.b * 60, 0)} Minuten</strong> länger am Tag.
          {limit != null && limit > 5 && limit < 25 && (reg.r2 ?? 0) >= 0.3 && <> Heizgrenze rechnerisch bei <strong>{fmtDec(limit, 0)} °C</strong> – darüber läuft er fast nur noch für Warmwasser.</>}
          {reg.r2 != null && <span className="muted"> (Bestimmtheit {fmtInt(reg.r2 * 100)} %)</span>}
        </p>
      ) : reg ? <p className="muted small" style={{ margin: 0 }}>Noch kein klarer Zusammenhang mit der Außentemperatur erkennbar – Warmwasser, Sonne und Nachtabsenkung überlagern das bei wenigen Einträgen. Mit mehr Einträgen bei unterschiedlichem Wetter wird die Linie verlässlich.</p>
        : <p className="muted small" style={{ margin: 0 }}>Ab drei Zeiträumen von mindestens einem Tag zeigt die Linie, wie stark der Brenner auf Kälte reagiert. Regelmäßige Einträge bei unterschiedlichem Wetter machen sie genauer.</p>}
      {power && (
        <p className="small" style={{ margin: '0.5rem 0 0' }}>
          Aus deinen Gas-Ablesungen: Der Brenner hat in {fmtInt(power.hours)} Betriebsstunden {fmtInt(power.kwh)} kWh verbraucht – im Schnitt <strong>{fmtDec(power.kw, 1)} kW</strong>, solange er läuft.
        </p>
      )}
    </div>
  )
}
