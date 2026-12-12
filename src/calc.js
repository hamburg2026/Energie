// Reine Rechenfunktionen ohne React – leicht testbar.

export const MEDIA = {
  gas:    { id: 'gas',    label: 'Gas',    icon: '🔥', unit: 'kWh', priceUnit: 'ct/kWh', weather: true,  color: '#e0622a' },
  strom:  { id: 'strom',  label: 'Strom',  icon: '⚡', unit: 'kWh', priceUnit: 'ct/kWh', weather: false, color: '#d4a106' },
  wasser: { id: 'wasser', label: 'Wasser', icon: '💧', unit: 'm³',  priceUnit: '€/m³',   weather: false, color: '#2a78d6' },
}
export const MEDIA_LIST = Object.values(MEDIA)

// Preise werden intern in € je Einheit gespeichert, bei kWh in ct angezeigt.
export const priceToDisplay = (medium, eur) => (eur == null || eur === '' ? '' : MEDIA[medium].unit === 'kWh' ? eur * 100 : eur)
export const priceFromInput = (medium, v) => {
  const n = parseNum(v)
  if (n == null) return null
  return MEDIA[medium].unit === 'kWh' ? n / 100 : n
}

export function parseNum(v) {
  if (v == null || v === '') return null
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  const s = String(v).trim().replace(/\s/g, '')
  // "1.234,56" oder "1234,56" oder "1234.56"
  const norm = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s
  const n = Number(norm)
  return Number.isFinite(n) ? n : null
}

// ── Datum ──────────────────────────────────────────────────────────────
export const toUTC = (d) => { const [y, m, dd] = d.split('-').map(Number); return Date.UTC(y, m - 1, dd) }
export const daysBetween = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 86400000)
export const addDays = (d, n) => new Date(toUTC(d) + n * 86400000).toISOString().slice(0, 10)
export const todayISO = () => {
  const n = new Date()
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`
}
export const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate()
export const ym = (d) => d.slice(0, 7)
export const fmtDate = (d) => (d ? `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}` : '')

// ── Zähler & Umrechnung ────────────────────────────────────────────────
export function factorAt(meter, date) {
  if (meter.medium !== 'gas' || meter.unit !== 'm³') return 1
  const fs = [...(meter.factors || [])].sort((a, b) => a.from.localeCompare(b.from))
  if (!fs.length) return 1
  let f = fs[0]
  for (const x of fs) if (x.from <= date) f = x
  return (Number(f.zustandszahl) || 1) * (Number(f.brennwert) || 1)
}

export function readingsFor(meterId, readings) {
  return readings.filter((r) => r.meterId === meterId).sort((a, b) => a.date.localeCompare(b.date))
}

// ── Klima ──────────────────────────────────────────────────────────────
// climate: { 'YYYY-MM': { t, gtz, days? } }  days = Anzahl erfasster Tage (Teilmonat)
export function monthNormals(climate) {
  const acc = {}
  for (const [k, v] of Object.entries(climate)) {
    const [y, m] = k.split('-').map(Number)
    if (v.days && v.days < daysInMonth(y, m)) continue
    ;(acc[m] ||= { t: 0, gtz: 0, n: 0 })
    acc[m].t += v.t; acc[m].gtz += v.gtz; acc[m].n++
  }
  const out = {}
  for (const [m, a] of Object.entries(acc)) out[m] = { t: a.t / a.n, gtz: a.gtz / a.n }
  return out
}

export function normalYearGtz(climate) {
  const n = monthNormals(climate)
  let s = 0
  for (let m = 1; m <= 12; m++) s += n[m]?.gtz ?? 0
  return s
}

// Gradtage und mittlere Temperatur für die Tage nach a bis einschließlich b.
export function climateBetween(climate, a, b, normals = monthNormals(climate)) {
  let gtz = 0, tSum = 0, n = 0, estimatedDays = 0
  const perMonth = {}
  let d = addDays(a, 1)
  while (d <= b) {
    const y = +d.slice(0, 4), m = +d.slice(5, 7), dom = +d.slice(8, 10)
    const dim = daysInMonth(y, m)
    const e = climate[ym(d)]
    let g, t
    if (e && (!e.days || dom <= e.days)) {
      const cov = e.days || dim
      g = e.gtz / cov; t = e.t
    } else {
      const nm = normals[m]
      g = nm ? nm.gtz / dim : 0; t = nm ? nm.t : 0
      estimatedDays++
    }
    gtz += g; tSum += t; n++
    perMonth[ym(d)] = (perMonth[ym(d)] || 0) + 1
    d = addDays(d, 1)
  }
  return { gtz, meanT: n ? tSum / n : null, estimatedDays, perMonth }
}

// Mittlere Temperatur der Wintermonate (Dez–Feb) bzw. Sommermonate (Jun–Aug) in einem Zeitraum.
export function seasonTemp(climate, perMonth, months) {
  const vals = []
  for (const [k, cnt] of Object.entries(perMonth)) {
    const [y, m] = k.split('-').map(Number)
    if (!months.includes(m)) continue
    if (cnt < daysInMonth(y, m) / 2) continue
    if (climate[k]) vals.push(climate[k].t)
  }
  return vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : null
}

// ── Zeiträume zwischen Ablesungen ──────────────────────────────────────
export function periods(meter, readings, climate) {
  const rs = readingsFor(meter.id, readings)
  const normals = climate ? monthNormals(climate) : null
  const out = []
  for (let i = 1; i < rs.length; i++) {
    const a = rs[i - 1], b = rs[i]
    const days = daysBetween(a.date, b.date)
    if (days <= 0) continue
    const raw = b.value - a.value
    const energy = raw * factorAt(meter, a.date)
    const p = {
      from: a.date, to: b.date, days, raw, energy,
      perDay: energy / days, annual: (energy / days) * 365,
      estimated: a.source === 'geschaetzt' || b.source === 'geschaetzt',
      negative: raw < 0,
    }
    if (climate && MEDIA[meter.medium]?.weather) {
      const c = climateBetween(climate, a.date, b.date, normals)
      p.gtz = c.gtz; p.meanT = c.meanT; p.climateEstimatedDays = c.estimatedDays
      p.perGtz = c.gtz > 0 ? energy / c.gtz : null
      p.winterT = seasonTemp(climate, c.perMonth, [12, 1, 2])
      p.summerT = seasonTemp(climate, c.perMonth, [6, 7, 8])
    }
    out.push(p)
  }
  return out
}

// Fasst Zeiträume zu Jahresblöcken zusammen (vom neuesten aus rückwärts, je mindestens 330 Tage),
// damit kurze Zeiträume bei monatlicher Ablesung nicht als verzerrte Jahreswerte erscheinen.
export function yearlyBlocks(ps, climate, weather) {
  const groups = []
  let cur = [], days = 0
  for (let i = ps.length - 1; i >= 0; i--) {
    cur.unshift(ps[i]); days += ps[i].days
    if (days >= 330) { groups.unshift(cur); cur = []; days = 0 }
  }
  if (cur.length) groups.unshift(cur)
  const normals = climate ? monthNormals(climate) : null
  return groups.map((g) => {
    const from = g[0].from, to = g[g.length - 1].to
    const d = g.reduce((s, p) => s + p.days, 0)
    const energy = g.reduce((s, p) => s + p.energy, 0)
    const b = { from, to, days: d, energy, annual: (energy / d) * 365, partial: d < 330, count: g.length }
    if (weather && climate) {
      const c = climateBetween(climate, from, to, normals)
      b.gtz = c.gtz; b.perGtz = c.gtz > 0 ? energy / c.gtz : null
      b.winterT = seasonTemp(climate, c.perMonth, [12, 1, 2]); b.summerT = seasonTemp(climate, c.perMonth, [6, 7, 8])
    }
    return b
  })
}

// ── Prognose ───────────────────────────────────────────────────────────
// Gas: Verbrauch je Gradtag der letzten ~12 Monate × Gradtage eines Normaljahres.
export function forecast(meter, readings, climate) {
  const ps = periods(meter, readings, climate).filter((p) => !p.negative)
  if (!ps.length) return null
  const recent = []
  let days = 0
  for (let i = ps.length - 1; i >= 0 && days < 330; i--) { recent.unshift(ps[i]); days += ps[i].days }
  const energy = recent.reduce((s, p) => s + p.energy, 0)
  const res = { from: recent[0].from, to: recent[recent.length - 1].to, days, energy, actualAnnual: (energy / days) * 365 }
  if (MEDIA[meter.medium]?.weather && climate) {
    const gtz = recent.reduce((s, p) => s + (p.gtz || 0), 0)
    res.perGtz = gtz > 0 ? energy / gtz : null
    res.normalGtz = normalYearGtz(climate)
    res.annual = res.perGtz ? res.perGtz * res.normalGtz : res.actualAnnual
    res.weatherAdjusted = !!res.perGtz
  } else {
    res.annual = res.actualAnnual
  }
  res.reliable = days >= 300
  return res
}

// ── Tarife ─────────────────────────────────────────────────────────────
export const tariffCost = (t, consumption) =>
  (Number(t.ap) || 0) * consumption + (Number(t.ap2) || 0) * consumption + (Number(t.gp) || 0)

export const effectivePrice = (t, consumption) => (consumption > 0 ? tariffCost(t, consumption) / consumption : null)

export function ownTariffs(tariffs, medium) {
  return tariffs.filter((t) => t.medium === medium && t.status !== 'angebot').sort((a, b) => a.validFrom.localeCompare(b.validFrom))
}

export function tariffAt(tariffs, medium, date) {
  let cur = null
  for (const t of ownTariffs(tariffs, medium)) if (t.validFrom <= date && (!t.validTo || t.validTo >= date)) cur = t
  return cur
}

export function nextTariffChange(tariffs, medium, date) {
  return ownTariffs(tariffs, medium).find((t) => t.validFrom > date) || null
}

// ── Empfehlung ─────────────────────────────────────────────────────────
export function recommend({ tariffs, medium, consumption, today = todayISO(), threshold = 150 }) {
  const now = tariffAt(tariffs, medium, today)
  const next = nextTariffChange(tariffs, medium, today)
  const basis = next || now
  const notes = []
  if (!basis) return { level: 'info', headline: 'Noch kein eigener Tarif erfasst.', notes, offers: [] }
  if (!consumption) return { level: 'info', headline: 'Für eine Empfehlung fehlen Zählerstände über mindestens zwei Ablesungen.', notes, offers: [], basis }

  const basisCost = tariffCost(basis, consumption)
  const offers = tariffs
    .filter((t) => t.medium === medium && t.status === 'angebot')
    .map((t) => ({ t, cost: tariffCost(t, consumption), saving: basisCost - tariffCost(t, consumption), eff: effectivePrice(t, consumption) }))
    .sort((a, b) => a.cost - b.cost)

  if (now && next && tariffCost(next, consumption) > tariffCost(now, consumption)) {
    const plus = tariffCost(next, consumption) - tariffCost(now, consumption)
    notes.push(`Preiserhöhung ab ${fmtDate(next.validFrom)}: rund ${Math.round(plus)} € mehr pro Jahr. Bei einer Preiserhöhung besteht ein Sonderkündigungsrecht.`)
  }
  if (basis.kind === 'grundversorgung') notes.push('Grundversorgung: jederzeit mit zwei Wochen Frist kündbar, dafür kann der Versorger die Preise mit sechs Wochen Vorlauf ändern.')
  if (basis.validTo) {
    const left = daysBetween(today, basis.validTo)
    if (left >= 0 && left <= 90) notes.push(`Dein Vertrag endet am ${fmtDate(basis.validTo)}. Jetzt Angebote vergleichen.`)
  }
  const stale = offers.filter((o) => o.t.checkedAt && daysBetween(o.t.checkedAt, today) > 45)
  if (stale.length) notes.push('Einige Angebote sind älter als sechs Wochen. Preise vor einer Entscheidung neu prüfen.')

  const best = offers[0]
  let level, headline
  if (!best) {
    level = 'info'
    headline = 'Noch keine Vergleichsangebote erfasst. Hole Angebote mit deinem Jahresverbrauch ein und trage sie unter Tarife ein.'
  } else if (best.saving >= threshold) {
    level = 'good'
    headline = `Wechsel lohnt sich: ${best.t.provider} ${best.t.name || ''} spart rund ${Math.round(best.saving)} € pro Jahr.`
    if (best.t.guarantee && best.t.guarantee !== 'voll') notes.push('Das günstigste Angebot hat keine volle Preisgarantie. Steuern, Abgaben oder CO₂-Preis können sich trotzdem ändern.')
  } else if (best.saving > 0) {
    level = 'neutral'
    headline = `Kaum Unterschied: Das beste Angebot spart nur rund ${Math.round(best.saving)} € pro Jahr (Schwelle ${threshold} €).`
  } else {
    level = 'stay'
    headline = 'Bleiben: Kein erfasstes Angebot ist günstiger als dein Tarif.'
  }
  const breakEven = (basisCost - threshold) / consumption
  return { level, headline, notes, offers, basis, now, next, basisCost, breakEven }
}
