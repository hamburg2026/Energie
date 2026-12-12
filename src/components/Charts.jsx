import { toUTC, fmtDate } from '../calc'

const W = 720
const PAD = { l: 56, r: 12, t: 22, b: 40 }
const GRID = '#e5e7eb'
const MUTED = '#6b7280'

function niceMax(v) {
  if (v <= 0) return 1
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p
}

function Legend({ series }) {
  if (series.length < 2) return null
  return (
    <div className="chart-legend">
      {series.map((s) => (
        <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>
      ))}
    </div>
  )
}

export function BarChart({ labels, series, format = (v) => v, height = 260, title, min = 0 }) {
  const all = series.flatMap((s) => s.values.filter((v) => v != null))
  const max = niceMax(Math.max(0, ...all) * 1.08)
  const lo = Math.min(min, ...all, 0)
  const H = height
  const ih = H - PAD.t - PAD.b
  const iw = W - PAD.l - PAD.r
  const y = (v) => PAD.t + ih - ((v - lo) / (max - lo)) * ih
  const groupW = iw / Math.max(1, labels.length)
  const barW = Math.min(36, (groupW * 0.7) / series.length)
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => lo + f * (max - lo))
  const showValues = labels.length * series.length <= 16
  const every = Math.ceil(labels.length / 12)
  return (
    <figure className="chart">
      {title && <figcaption>{title}</figcaption>}
      <Legend series={series} />
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke={GRID} />
            <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill={MUTED}>{format(t, true)}</text>
          </g>
        ))}
        {labels.map((lab, i) => {
          const gx = PAD.l + i * groupW + groupW / 2 - (barW * series.length) / 2
          return (
            <g key={i}>
              {series.map((s, j) => {
                const v = s.values[i]
                if (v == null) return null
                const x = gx + j * barW + 1
                const top = y(Math.max(v, 0)), bottom = y(Math.min(v, 0))
                const c = Array.isArray(s.colors) ? s.colors[i] || s.color : s.color
                return (
                  <g key={j}>
                    <rect x={x} y={top} width={barW - 2} height={Math.max(1, bottom - top)} rx="3" fill={c}>
                      <title>{`${lab} · ${s.name}: ${format(v)}`}</title>
                    </rect>
                    {showValues && (
                      <text x={x + (barW - 2) / 2} y={top - 5} textAnchor="middle" fontSize="11" fill="#1a202c">{format(v)}</text>
                    )}
                  </g>
                )
              })}
              {i % every === 0 && (
                <text x={PAD.l + i * groupW + groupW / 2} y={H - PAD.b + 18} textAnchor="middle" fontSize="11" fill={MUTED}>{lab}</text>
              )}
            </g>
          )
        })}
        <line x1={PAD.l} x2={W - PAD.r} y1={y(0)} y2={y(0)} stroke="#9ca3af" />
      </svg>
    </figure>
  )
}

export function StepChart({ series, endDate, format = (v) => v, height = 240, title }) {
  const pts = series.flatMap((s) => s.points)
  if (!pts.length) return null
  const t0 = Math.min(...pts.map((p) => toUTC(p.date)))
  const t1 = Math.max(toUTC(endDate), ...pts.map((p) => toUTC(p.date)))
  const max = niceMax(Math.max(...pts.map((p) => p.value)) * 1.1)
  const H = height, ih = H - PAD.t - PAD.b, iw = W - PAD.l - PAD.r
  const x = (d) => PAD.l + ((toUTC(d) - t0) / Math.max(1, t1 - t0)) * iw
  const y = (v) => PAD.t + ih - (v / max) * ih
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max)
  const years = []
  for (let yy = new Date(t0).getUTCFullYear() + 1; yy <= new Date(t1).getUTCFullYear(); yy++) years.push(`${yy}-01-01`)
  const end = new Date(t1).toISOString().slice(0, 10)
  return (
    <figure className="chart">
      {title && <figcaption>{title}</figcaption>}
      <Legend series={series} />
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke={GRID} />
            <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill={MUTED}>{format(t, true)}</text>
          </g>
        ))}
        {years.map((d) => (
          <text key={d} x={x(d)} y={H - PAD.b + 18} textAnchor="middle" fontSize="11" fill={MUTED}>{d.slice(0, 4)}</text>
        ))}
        {series.map((s) => {
          const ps = [...s.points].sort((a, b) => a.date.localeCompare(b.date))
          let path = ''
          ps.forEach((p, i) => {
            const nx = i + 1 < ps.length ? ps[i + 1].date : end
            path += `${i ? 'L' : 'M'}${x(p.date)},${y(p.value)} L${x(nx)},${y(p.value)} `
          })
          return (
            <g key={s.name}>
              <path d={path} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" strokeDasharray={s.dashed ? '6 4' : undefined} />
              {ps.map((p) => (
                <circle key={p.date} cx={x(p.date)} cy={y(p.value)} r="4" fill={s.color} stroke="#fff" strokeWidth="2">
                  <title>{`${fmtDate(p.date)}: ${format(p.value)}`}</title>
                </circle>
              ))}
            </g>
          )
        })}
        <line x1={PAD.l} x2={W - PAD.r} y1={y(0)} y2={y(0)} stroke="#9ca3af" />
      </svg>
    </figure>
  )
}

export function LineChart({ labels, series, format = (v) => v, height = 260, title, zeroBased = false }) {
  const all = series.flatMap((s) => s.values.filter((v) => v != null))
  if (!all.length) return null
  let lo = Math.min(...all), hi = Math.max(...all)
  if (zeroBased) lo = Math.min(0, lo)
  const span = hi - lo || 1
  const step = niceMax(span / 4)
  lo = Math.floor(lo / step) * step
  hi = Math.ceil(hi / step) * step
  const H = height, ih = H - PAD.t - PAD.b, iw = W - PAD.l - PAD.r
  const x = (i) => PAD.l + (labels.length > 1 ? (i / (labels.length - 1)) * iw : iw / 2)
  const y = (v) => PAD.t + ih - ((v - lo) / (hi - lo || 1)) * ih
  const ticks = []
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(v)
  const every = Math.ceil(labels.length / 12)
  return (
    <figure className="chart">
      {title && <figcaption>{title}</figcaption>}
      <Legend series={series} />
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke={Math.abs(t) < 1e-9 ? '#9ca3af' : GRID} />
            <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill={MUTED}>{format(t, true)}</text>
          </g>
        ))}
        {labels.map((l, i) => i % every === 0 && (
          <text key={i} x={x(i)} y={H - PAD.b + 18} textAnchor="middle" fontSize="11" fill={MUTED}>{l}</text>
        ))}
        {series.map((s) => {
          let d = '', pen = false
          s.values.forEach((v, i) => {
            if (v == null) { pen = false; return }
            d += `${pen ? 'L' : 'M'}${x(i)},${y(v)} `; pen = true
          })
          return (
            <g key={s.name}>
              <path d={d} fill="none" stroke={s.color} strokeWidth={s.dashed ? 2 : 2.5} strokeDasharray={s.dashed ? '6 4' : undefined} strokeLinejoin="round" strokeLinecap="round" />
              {!s.dashed && s.values.map((v, i) => v != null && (
                <circle key={i} cx={x(i)} cy={y(v)} r="3.5" fill={s.color} stroke="#fff" strokeWidth="1.5">
                  <title>{`${labels[i]} · ${s.name}: ${format(v)}`}</title>
                </circle>
              ))}
            </g>
          )
        })}
      </svg>
    </figure>
  )
}
