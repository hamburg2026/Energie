import { useState, useId } from 'react'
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

export function BarChart({ labels, series, format = (v) => v, height = 260, title, min = 0 , width = 720}) {
  const W = width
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

export function StepChart({ series, endDate, format = (v) => v, height = 240, title , width = 720}) {
  const W = width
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

export function LineChart({ labels, series, format = (v) => v, height = 260, title, zeroBased = false, xTicks, dots = true , width = 720}) {
  const W = width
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
        {(xTicks || labels.map((l, i) => [i, l]).filter(([i]) => i % every === 0)).map(([i, l]) => (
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
              <path d={d} fill="none" stroke={s.color} strokeWidth={s.dashed ? 2 : dots ? 2.5 : 1.8} strokeDasharray={s.dashed ? '6 4' : undefined} strokeLinejoin="round" strokeLinecap="round" />
              {dots && !s.dashed && s.values.map((v, i) => v != null && (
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

// Zeitachsen-Diagramm mit Hover, Ziehen zum Zoomen (Maus) und tages- oder monatsgenauen Werten.
const MONTH_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez']
const DAY = 86400000

export function TimeSeriesChart({ points, metric, resolution, from, to, onZoom, height = 300, format = (v) => v , width = 720}) {
  const W = width
  const [hover, setHover] = useState(null)
  const [drag, setDrag] = useState(null)
  const clipId = useId().replace(/:/g, '')
  const H = height, ih = H - PAD.t - PAD.b, iw = W - PAD.l - PAD.r
  const t0 = toUTC(from), t1 = toUTC(to) + DAY
  const x = (ms) => PAD.l + ((ms - t0) / (t1 - t0)) * iw
  const toMs = (px) => t0 + ((px - PAD.l) / iw) * (t1 - t0)
  const span = (p) => {
    const s = toUTC(p.date)
    if (resolution === 'day') return [s, s + DAY]
    const d = new Date(s); return [s, Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)]
  }
  const vis = points.filter((p) => { const [a, b] = span(p); return b > t0 && a < t1 })
  const isTemp = metric === 'temp'
  const vals = vis.flatMap((p) => (isTemp ? [p.tmin, p.tmax, p.t] : [p[metric]])).filter((v) => v != null)
  let lo = isTemp ? Math.min(0, ...vals) : 0, hi = vals.length ? Math.max(...vals) : 1
  const step = niceMax(Math.max(1e-9, hi - lo) / 4)
  lo = Math.floor(lo / step) * step; hi = Math.max(lo + step, Math.ceil(hi / step) * step)
  const y = (v) => PAD.t + ih - ((v - lo) / (hi - lo)) * ih
  const yt = []; for (let v = lo; v <= hi + 1e-9; v += step) yt.push(v)

  // Achsenbeschriftung je nach Zeitspanne
  const days = (t1 - t0) / DAY
  const xt = []
  const d0 = new Date(t0)
  if (days > 1100) { for (let yy = d0.getUTCFullYear() + 1; Date.UTC(yy, 0, 1) < t1; yy++) xt.push([Date.UTC(yy, 0, 1), String(yy)]) }
  else if (days > 75) {
    const stepM = days > 500 ? 3 : 1
    for (let yy = d0.getUTCFullYear(), mm = d0.getUTCMonth() + (d0.getUTCDate() === 1 ? 0 : 1); Date.UTC(yy, mm, 1) < t1; mm += stepM) {
      const ms = Date.UTC(yy, mm, 1); const dd = new Date(ms)
      const mid = Math.min(ms + 15 * DAY, (ms + Math.min(t1, Date.UTC(yy, mm + 1, 1))) / 2)
      xt.push([mid, `${MONTH_SHORT[dd.getUTCMonth()]}${dd.getUTCMonth() === 0 || xt.length === 0 ? ' ' + String(dd.getUTCFullYear()).slice(2) : ''}`])
    }
  } else {
    const stepD = days > 35 ? 7 : days > 14 ? 3 : 1
    for (let ms = t0; ms < t1; ms += stepD * DAY) { const dd = new Date(ms); xt.push([ms + DAY / 2, `${dd.getUTCDate()}.${dd.getUTCMonth() + 1}.`]) }
  }

  const pts = vis.map((p) => { const [a, b] = span(p); return { ...p, a, b, cx: x((a + b) / 2) } })
  let band = '', line = '', pen = false
  if (isTemp) {
    const ok = pts.filter((p) => p.tmin != null && p.tmax != null)
    if (ok.length) band = `M${ok.map((p) => `${p.cx},${y(p.tmax)}`).join(' L')} L${[...ok].reverse().map((p) => `${p.cx},${y(p.tmin)}`).join(' L')} Z`
    pts.forEach((p) => { if (p.t == null) { pen = false; return } line += `${pen ? 'L' : 'M'}${p.cx},${y(p.t)} `; pen = true })
  }
  const color = metric === 'rain' ? '#2a78d6' : metric === 'sun' ? '#eda100' : '#e0622a'

  const svgPoint = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    return ((e.clientX - r.left) / r.width) * W
  }
  function move(e) {
    const px = svgPoint(e)
    if (drag) setDrag({ ...drag, b: Math.min(W - PAD.r, Math.max(PAD.l, px)) })
    if (!pts.length) return
    let best = null
    for (const p of pts) if (!best || Math.abs(p.cx - px) < Math.abs(best.cx - px)) best = p
    setHover(best)
  }
  function down(e) { if (e.pointerType === 'mouse' && onZoom) { const px = svgPoint(e); setDrag({ a: px, b: px }) } }
  function up() {
    if (drag && Math.abs(drag.b - drag.a) > 12) {
      const a = toMs(Math.min(drag.a, drag.b)), b = toMs(Math.max(drag.a, drag.b))
      onZoom(new Date(a).toISOString().slice(0, 10), new Date(b - 1).toISOString().slice(0, 10))
    }
    setDrag(null)
  }
  const tip = hover && (() => {
    const d = new Date(hover.a)
    const when = resolution === 'day' ? `${d.getUTCDate()}.${d.getUTCMonth() + 1}.${d.getUTCFullYear()}` : `${MONTH_SHORT[d.getUTCMonth()]} ${d.getUTCFullYear()}`
    const lines = isTemp ? [`Ø ${format(hover.t)} °C`, `${format(hover.tmin)} bis ${format(hover.tmax)} °C`] : [metric === 'rain' ? `${format(hover.rain)} l/m²` : `${format(hover.sun)} Sonnenstunden`]
    const bx = Math.min(hover.cx + 10, W - PAD.r - 150)
    return (
      <g pointerEvents="none">
        <line x1={hover.cx} x2={hover.cx} y1={PAD.t} y2={PAD.t + ih} stroke="#9ca3af" strokeDasharray="3 3" />
        <rect x={bx} y={PAD.t + 4} width="150" height={22 + lines.length * 16} rx="6" fill="#1f2a30" opacity="0.92" />
        <text x={bx + 10} y={PAD.t + 21} fontSize="12" fontWeight="600" fill="#fff">{when}</text>
        {lines.map((l, i) => <text key={i} x={bx + 10} y={PAD.t + 38 + i * 16} fontSize="12" fill="#fff">{l}</text>)}
      </g>
    )
  })()

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Zeitverlauf" className="ts-chart"
        onPointerMove={move} onPointerLeave={() => { setHover(null); setDrag(null) }} onPointerDown={down} onPointerUp={up}>
        {yt.map((v, i) => (
          <g key={i}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke={Math.abs(v) < 1e-9 ? '#9ca3af' : GRID} />
            <text x={PAD.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill={MUTED}>{format(v, true)}</text>
          </g>
        ))}
        {xt.map(([ms, l]) => <text key={ms} x={x(ms)} y={H - PAD.b + 18} textAnchor="middle" fontSize="11" fill={MUTED}>{l}</text>)}
        <defs><clipPath id={clipId}><rect x={PAD.l} y={PAD.t - 2} width={iw} height={ih + 4} /></clipPath></defs>
        <g clipPath={`url(#${clipId})`}>
        {isTemp && band && <path d={band} fill="#e0622a" opacity="0.14" />}
        {isTemp && <path d={line} fill="none" stroke={color} strokeWidth={pts.length > 200 ? 1.5 : 2.2} strokeLinejoin="round" />}
        {!isTemp && pts.map((p) => {
          const v = p[metric]; if (v == null) return null
          const bw = Math.max(1, x(p.b) - x(p.a) - (pts.length > 120 ? 0.5 : 2))
          return <rect key={p.date} x={x(p.a) + (x(p.b) - x(p.a) - bw) / 2} y={y(v)} width={bw} height={Math.max(0, y(0) - y(v))} rx={bw > 6 ? 2 : 0} fill={color} opacity={hover && hover.date !== p.date ? 0.75 : 1} />
        })}
        </g>
        {drag && <rect x={Math.min(drag.a, drag.b)} y={PAD.t} width={Math.abs(drag.b - drag.a)} height={ih} fill="#0f766e" opacity="0.12" />}
        {tip}
      </svg>
    </figure>
  )
}

// Punktwolke mit optionalen Linien, z. B. gemessener Vorlauf über Außentemperatur samt Heizkennlinie
export function ScatterChart({ points, lines = [], xLabel, yLabel, format = (v) => v, height = 280, title, width = 720, color = 'var(--color-primary)', xDomain, yDomain, legend }) {
  const clipId = useId().replace(/:/g, '')
  const all = [...points, ...lines.flatMap((l) => l.points)]
  if (!all.length) return null
  const W = width, H = height, ih = H - PAD.t - PAD.b, iw = W - PAD.l - PAD.r
  const range = (vals, dom) => {
    let lo = dom ? dom[0] : Math.min(...vals), hi = dom ? dom[1] : Math.max(...vals)
    if (hi - lo < 4) { lo -= 2; hi += 2 }
    const step = niceMax((hi - lo) / 4)
    return [Math.floor(lo / step) * step, Math.ceil(hi / step) * step, step]
  }
  const [x0, x1, xs] = range(all.map((p) => p.x), xDomain)
  const [y0, y1, ys] = range(all.map((p) => p.y), yDomain)
  const x = (v) => PAD.l + ((v - x0) / (x1 - x0)) * iw
  const y = (v) => PAD.t + ih - ((v - y0) / (y1 - y0)) * ih
  const ticks = (a, b, s) => { const t = []; for (let v = a; v <= b + 1e-9; v += s) t.push(v); return t }
  return (
    <figure className="chart">
      {title && <figcaption>{title}</figcaption>}
      {legend && <Legend series={legend} />}
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
        <defs><clipPath id={clipId}><rect x={PAD.l} y={PAD.t} width={iw} height={ih} /></clipPath></defs>
        {ticks(y0, y1, ys).map((t) => (
          <g key={`y${t}`}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke={GRID} />
            <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill={MUTED}>{format(t)}</text>
          </g>
        ))}
        {ticks(x0, x1, xs).map((t) => (
          <g key={`x${t}`}>
            {Math.abs(t) < 1e-9 && <line x1={x(t)} x2={x(t)} y1={PAD.t} y2={PAD.t + ih} stroke="#d1d5db" />}
            <text x={x(t)} y={H - PAD.b + 18} textAnchor="middle" fontSize="11" fill={MUTED}>{format(t)}</text>
          </g>
        ))}
        {xLabel && <text x={W - PAD.r} y={H - 4} textAnchor="end" fontSize="11" fill={MUTED}>{xLabel}</text>}
        {yLabel && <text x={PAD.l} y={12} fontSize="11" fill={MUTED}>{yLabel}</text>}
        <g clipPath={`url(#${clipId})`}>
          {lines.map((l, i) => (
            <path key={i} d={l.points.map((p, j) => `${j ? 'L' : 'M'}${x(p.x)},${y(p.y)}`).join(' ')} fill="none" stroke={l.color} strokeWidth={l.width || 2.5} strokeDasharray={l.dashed ? '7 5' : undefined} strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </g>
        {points.map((p, i) => (
          <circle key={i} cx={x(p.x)} cy={y(p.y)} r={p.r || 5} fill={p.color || color} fillOpacity="0.85" stroke="#fff" strokeWidth="1.5">
            {p.label && <title>{p.label}</title>}
          </circle>
        ))}
      </svg>
    </figure>
  )
}
