// Erzeugt eine PowerPoint-Präsentation mit pptxgenjs (im Browser und in Node lauffähig).
import { MEDIA, periods, yearlyBlocks, forecast, recommend, tariffCost, effectivePrice, ownTariffs, fmtDate, todayISO, daysBetween } from '../calc.js'
import { climateYears, yearSummary, monthlyNormals, normalYear, MONTHS } from '../weatherStats.js'

export const SECTIONS = [
  { id: 'title',        group: 'Allgemein', label: 'Titelfolie' },
  { id: 'summary',      group: 'Allgemein', label: 'Kernaussagen' },
  { id: 'consumption',  group: 'Verbrauch', label: 'Verbrauch pro Jahr' },
  { id: 'perGtz',       group: 'Verbrauch', label: 'Verbrauch pro Gradtag (Gas)' },
  { id: 'seasonTemps',  group: 'Verbrauch', label: 'Winter- und Sommertemperaturen der Abrechnungsjahre' },
  { id: 'periods',      group: 'Verbrauch', label: 'Tabelle der Ablesezeiträume' },
  { id: 'costs',        group: 'Kosten',    label: 'Kosten laut Rechnungen' },
  { id: 'prices',       group: 'Kosten',    label: 'Preisentwicklung des Tarifs' },
  { id: 'tariffCheck',  group: 'Kosten',    label: 'Tarifvergleich und Empfehlung' },
  { id: 'weatherTemp',  group: 'Wetter',    label: 'Temperaturverlauf eines Jahres' },
  { id: 'weatherRain',  group: 'Wetter',    label: 'Niederschlag und Sonnenstunden eines Jahres' },
  { id: 'weatherYears', group: 'Wetter',    label: 'Wetter: Jahre im Vergleich' },
  { id: 'nextSteps',    group: 'Allgemein', label: 'Nächste Schritte' },
]

const INK = '1F2A30', MUTE = '4A5A63', GRID = 'DDE3E7', SOFT = 'F1F4F6', GOLD = 'F2B134', WHITE = 'FFFFFF'
const HEAD = 'Cambria', BODY = 'Calibri'
const nf = (v, d = 0) => (v == null || !Number.isFinite(v) ? '–' : v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }))
const eur = (v) => `${nf(v)} €`
const hex = (c) => c.replace('#', '').toUpperCase()

export async function buildDeck(PptxGenJS, ctx, opts) {
  const { meters, readings, tariffs, invoices, climate, settings } = ctx
  const sel = new Set(opts.sections)
  const media = opts.media.map((m) => MEDIA[m]).filter(Boolean)
  const today = opts.today || todayISO()
  const pres = new PptxGenJS()
  pres.layout = 'LAYOUT_16x9'
  pres.title = opts.title
  pres.author = 'Energiekosten-App'
  pres.theme = { headFontFace: HEAD, bodyFontFace: BODY }
  const footer = `Quellen: eigene Ablesungen und Rechnungen, Deutscher Wetterdienst (Station ${settings.locationName}) · Stand ${fmtDate(today)}`

  pres.defineSlideMaster({ title: 'Titel', background: { color: INK }, objects: [] })
  pres.defineSlideMaster({
    title: 'Inhalt', background: { color: WHITE },
    objects: [{ text: { text: footer, options: { x: 0.5, y: 5.22, w: 8.3, h: 0.28, fontSize: 9, color: MUTE, fontFace: BODY } } }],
    slideNumber: { x: 9.0, y: 5.22, w: 0.5, h: 0.28, fontSize: 9, color: MUTE, fontFace: BODY },
  })

  const slide = (title) => {
    const s = pres.addSlide({ masterName: 'Inhalt' })
    s.addText(title, { x: 0.5, y: 0.3, w: 9, h: 0.6, fontSize: 24, bold: true, fontFace: HEAD, color: INK, margin: 0, isTextBox: true })
    return s
  }
  const bullets = (s, items, x, y, w, h, size = 14) => s.addText(
    items.map((t, i) => ({ text: t, options: { bullet: true, breakLine: i < items.length - 1, paraSpaceAfter: 8 } })),
    { x, y, w, h, fontSize: size, color: INK, fontFace: BODY, valign: 'top', isTextBox: true },
  )
  const axis = (extra = {}) => ({
    catAxisLabelColor: MUTE, valAxisLabelColor: MUTE, catAxisLabelFontFace: BODY, valAxisLabelFontFace: BODY,
    catAxisLabelFontSize: 10, valAxisLabelFontSize: 10, dataLabelFontFace: BODY, dataLabelFontSize: 9, dataLabelColor: INK,
    valGridLine: { color: GRID, size: 0.75 }, catGridLine: { style: 'none' }, titleFontFace: BODY, titleFontSize: 12, titleColor: MUTE,
    showTitle: true, legendFontFace: BODY, legendFontSize: 10, legendColor: MUTE, ...extra,
  })

  // ── Kennzahlen je Energieart ──
  const info = media.map((md) => {
    const ms = meters.filter((m) => m.medium === md.id)
    let annual = null, perGtz = null
    const allPeriods = []
    for (const m of ms) {
      const f = forecast(m, readings, climate)
      if (f) { annual = (annual || 0) + f.annual; if (f.perGtz) perGtz = f.perGtz }
      allPeriods.push(...periods(m, readings, climate))
    }
    allPeriods.sort((a, b) => a.from.localeCompare(b.from))
    const consumption = annual ? Math.round(annual / 100) * 100 : null
    const rec = recommend({ tariffs, medium: md.id, consumption, today, threshold: settings.threshold })
    const blocks = ms.length === 1 ? yearlyBlocks(allPeriods.filter((p) => !p.negative), climate, md.weather) : []
    return { md, ms, consumption, perGtz, rec, periods: allPeriods, blocks, cost: rec.basis && consumption ? tariffCost(rec.basis, consumption) : null }
  })
  const yl = (b) => `${b.from.slice(2, 4)}/${b.to.slice(2, 4)}${b.partial ? '*' : ''}`

  // ── Titel ──
  if (sel.has('title')) {
    const s = pres.addSlide({ masterName: 'Titel' })
    s.addText(opts.title, { x: 0.6, y: 1.5, w: 8.8, h: 1.3, fontSize: 40, bold: true, fontFace: HEAD, color: WHITE, valign: 'bottom', margin: 0, isTextBox: true })
    s.addText(opts.subtitle || `${media.map((m) => m.label).join(', ')} · Stand ${fmtDate(today)}`, { x: 0.6, y: 3.0, w: 8.8, h: 0.8, fontSize: 16, fontFace: BODY, color: GOLD, valign: 'top', margin: 0, isTextBox: true })
  }

  // ── Kernaussagen ──
  if (sel.has('summary')) {
    const s = slide('Kernaussagen')
    const n = Math.max(1, info.length)
    const w = Math.min(2.85, (9 - 0.2 * (n - 1)) / n)
    info.forEach((x, i) => {
      const left = 0.5 + i * (w + 0.2)
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: left, y: 1.15, w, h: 1.75, fill: { color: SOFT }, line: { type: 'none' }, rectRadius: 0.12 })
      s.addText(`${x.md.label}`, { x: left + 0.15, y: 1.25, w: w - 0.3, h: 0.3, fontSize: 12, bold: true, color: MUTE, fontFace: BODY, margin: 0, isTextBox: true })
      s.addText(x.cost ? eur(x.cost) : '–', { x: left + 0.15, y: 1.55, w: w - 0.3, h: 0.6, fontSize: 26, bold: true, fontFace: HEAD, color: hex(x.md.color), margin: 0, isTextBox: true })
      s.addText(`${x.consumption ? nf(x.consumption) + ' ' + x.md.unit + ' pro Jahr' : 'keine Prognose'}${x.rec.next ? `\nPreis ab ${fmtDate(x.rec.next.validFrom)}` : ''}`,
        { x: left + 0.15, y: 2.2, w: w - 0.3, h: 0.6, fontSize: 12, color: MUTE, fontFace: BODY, margin: 0, valign: 'top', isTextBox: true })
    })
    bullets(s, info.map((x) => `${x.md.label}: ${x.rec.headline}`).concat(info.filter((x) => x.perGtz).map((x) => `${x.md.label}: ${nf(x.perGtz, 2)} ${x.md.unit} pro Gradtag in den letzten zwölf Monaten.`)), 0.5, 3.15, 9, 1.95)
  }

  // ── Verbrauch pro Jahr ──
  if (sel.has('consumption')) for (const x of info) {
    if (!x.blocks.length) continue
    const s = slide(`${x.md.label}: Verbrauch pro Jahr`)
    s.addChart(pres.charts.BAR, [{ name: 'Verbrauch', labels: x.blocks.map(yl), values: x.blocks.map((b) => Math.round(b.annual)) }], {
      x: 0.4, y: 1.05, w: 6.0, h: 4.05, barDir: 'col', chartColors: [hex(x.md.color)], showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '#,##0',
      valAxisLabelFormatCode: '#,##0', showLegend: false, title: `Verbrauch je Ablesejahr, auf 365 Tage (${x.md.unit})`, barGapWidthPct: 60, valAxisMinVal: 0, ...axis(),
    })
    const max = x.blocks.reduce((a, b) => (b.annual > a.annual ? b : a)), min = x.blocks.reduce((a, b) => (b.annual < a.annual ? b : a))
    bullets(s, [
      `Höchster Verbrauch ${yl(max)}: ${nf(max.annual)} ${x.md.unit}.`,
      `Niedrigster Verbrauch ${yl(min)}: ${nf(min.annual)} ${x.md.unit}.`,
      x.consumption ? `Prognose für ein normales Jahr: ${nf(x.consumption)} ${x.md.unit}.` : '',
      x.blocks.some((b) => b.partial) ? '* Zeitraum kürzer als ein Jahr, hochgerechnet.' : '',
    ].filter(Boolean), 6.6, 1.2, 2.9, 3.8)
  }

  // ── Pro Gradtag ──
  if (sel.has('perGtz')) for (const x of info.filter((i) => i.md.weather && i.blocks.some((b) => b.perGtz))) {
    const s = slide(`${x.md.label}: Verbrauch pro Gradtag`)
    s.addChart(pres.charts.BAR, [{ name: 'pro Gradtag', labels: x.blocks.map(yl), values: x.blocks.map((b) => (b.perGtz ? Math.round(b.perGtz * 10) / 10 : 0)) }], {
      x: 0.4, y: 1.05, w: 6.0, h: 4.05, barDir: 'col', chartColors: [INK], showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '0.0',
      showLegend: false, title: `Verbrauch pro Gradtag (${x.md.unit})`, barGapWidthPct: 60, valAxisMinVal: 0, ...axis(),
    })
    const full = x.blocks.filter((b) => !b.partial && b.perGtz)
    const avg = full.length ? full.reduce((s2, b) => s2 + b.energy, 0) / full.reduce((s2, b) => s2 + b.gtz, 0) : null
    bullets(s, [
      'Ein Gradtag misst den Heizbedarf eines Tages: 20 °C minus Tagesmittel, an Tagen unter 15 °C.',
      'Die Kennzahl macht kalte und milde Jahre vergleichbar.',
      avg ? `Mittel aller Jahre: ${nf(avg, 1)}, zuletzt ${nf(x.perGtz, 1)}.` : '',
    ].filter(Boolean), 6.6, 1.2, 2.9, 3.8)
  }

  // ── Winter-/Sommertemperaturen ──
  if (sel.has('seasonTemps')) for (const x of info.filter((i) => i.md.weather && i.blocks.length)) {
    const bl = x.blocks.filter((b) => !b.partial)
    if (!bl.length) continue
    const s = slide('Kalte Winter treiben den Heizbedarf')
    s.addChart(pres.charts.BAR, [
      { name: 'Winter (Dez–Feb)', labels: bl.map(yl), values: bl.map((b) => b.winterT ?? 0) },
      { name: 'Sommer (Jun–Aug)', labels: bl.map(yl), values: bl.map((b) => b.summerT ?? 0) },
    ], {
      x: 0.4, y: 1.05, w: 6.0, h: 4.05, barDir: 'col', chartColors: ['2A78D6', 'EB6834'], showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '0.0',
      showLegend: true, legendPos: 'b', title: `Mittlere Außentemperatur ${settings.locationName} (°C)`, barGapWidthPct: 50, valAxisMinVal: Math.min(0, ...bl.map((b) => b.winterT ?? 0)), ...axis(),
    })
    const coldest = bl.reduce((a, b) => ((b.winterT ?? 99) < (a.winterT ?? 99) ? b : a))
    bullets(s, [
      `Kältester Winter: ${yl(coldest)} mit ${nf(coldest.winterT, 1)} °C.`,
      'Im Sommer ist die Heizung meist aus, dann verbraucht nur das Warmwasser Gas.',
      `Die Sommer lagen zwischen ${nf(Math.min(...bl.map((b) => b.summerT ?? 99)), 1)} und ${nf(Math.max(...bl.map((b) => b.summerT ?? 0)), 1)} °C.`,
    ], 6.6, 1.2, 2.9, 3.8)
  }

  // ── Tabelle Ablesezeiträume ──
  if (sel.has('periods')) for (const x of info.filter((i) => i.periods.length)) {
    const s = slide(`${x.md.label}: Ablesezeiträume`)
    const ps = [...x.periods].reverse().slice(0, 9)
    const head = ['Zeitraum', 'Tage', `Verbrauch (${x.md.unit})`, 'pro Tag'].concat(x.md.weather ? ['Gradtage', 'pro Gradtag'] : [])
    const rows = [head.map((h) => ({ text: h, options: { bold: true, color: WHITE, fill: { color: INK } } }))].concat(ps.map((p) =>
      [`${fmtDate(p.from)} – ${fmtDate(p.to)}`, String(p.days), nf(p.energy), nf(p.perDay, 1)].concat(x.md.weather ? [nf(p.gtz), nf(p.perGtz, 2)] : [])))
    s.addTable(rows, { x: 0.5, y: 1.1, w: 9, fontSize: 11, fontFace: BODY, color: INK, border: { type: 'solid', pt: 0.5, color: GRID }, rowH: 0.34, valign: 'middle' })
  }

  // ── Kosten laut Rechnungen ──
  if (sel.has('costs')) for (const x of info) {
    const inv = invoices.filter((i) => i.medium === x.md.id).sort((a, b) => a.from.localeCompare(b.from))
    if (!inv.length) continue
    const s = slide(`${x.md.label}: Kosten laut Rechnungen`)
    const per = (i) => ((i.amount - (i.relief || 0)) / (daysBetween(i.from, i.to) + 1)) * 365
    s.addChart(pres.charts.BAR, [{ name: 'Kosten', labels: inv.map((i) => `${i.from.slice(2, 4)}/${i.to.slice(2, 4)}`), values: inv.map((i) => Math.round(per(i))) }], {
      x: 0.4, y: 1.05, w: 4.6, h: 4.05, barDir: 'col', chartColors: [hex(x.md.color)], showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '#,##0 "€"',
      valAxisLabelFormatCode: '#,##0', showLegend: false, title: 'Kosten pro Jahr (auf 365 Tage, €)', barGapWidthPct: 60, valAxisMinVal: 0, ...axis(),
    })
    const rows = [['Zeitraum', 'Verbrauch', 'Kosten', x.md.unit === 'kWh' ? 'ct/kWh' : '€/m³'].map((h) => ({ text: h, options: { bold: true, color: WHITE, fill: { color: INK } } }))]
      .concat(inv.map((i) => {
        const paid = i.amount - (i.relief || 0), e = paid / i.consumption
        return [`${fmtDate(i.from)} – ${fmtDate(i.to)}`, `${nf(i.consumption)} ${x.md.unit}`, eur(paid), x.md.unit === 'kWh' ? nf(e * 100, 2) : nf(e, 2)]
      }))
    s.addTable(rows, { x: 5.2, y: 1.15, w: 4.3, colW: [1.75, 1.0, 0.85, 0.7], fontSize: 10, fontFace: BODY, color: INK, border: { type: 'solid', pt: 0.5, color: GRID }, rowH: 0.34, valign: 'middle' })
    if (inv.some((i) => i.relief)) s.addText('Kosten nach Abzug von Entlastungen wie der Gaspreisbremse.', { x: 5.2, y: 4.6, w: 4.3, h: 0.4, fontSize: 10, color: MUTE, fontFace: BODY, isTextBox: true })
  }

  // ── Preisentwicklung ──
  if (sel.has('prices')) for (const x of info) {
    const own = ownTariffs(tariffs, x.md.id)
    if (own.length < 2) continue
    const s = slide(`${x.md.label}: Preisentwicklung`)
    const kwh = x.md.unit === 'kWh'
    s.addChart(pres.charts.LINE, [{ name: 'Arbeitspreis', labels: own.map((t) => fmtDate(t.validFrom)), values: own.map((t) => Math.round((kwh ? t.ap * 100 : t.ap) * 100) / 100) }], {
      x: 0.4, y: 1.05, w: 6.0, h: 4.05, chartColors: [hex(x.md.color)], lineSize: 2.5, lineDataSymbol: 'circle', lineDataSymbolSize: 7, showValue: true, dataLabelPosition: 't',
      dataLabelFormatCode: '0.00', showLegend: false, title: `Arbeitspreis brutto ab Datum (${x.md.priceUnit})`, valAxisMinVal: 0, ...axis(),
    })
    const first = own[0], last = own[own.length - 1]
    bullets(s, [
      `Arbeitspreis ${fmtDate(first.validFrom)}: ${kwh ? nf(first.ap * 100, 2) + ' ct' : nf(first.ap, 2) + ' €'}, ab ${fmtDate(last.validFrom)}: ${kwh ? nf(last.ap * 100, 2) + ' ct' : nf(last.ap, 2) + ' €'}.`,
      `Grundpreis zuletzt ${eur(last.gp)} pro Jahr (anfangs ${eur(first.gp)}).`,
      `Anbieter: ${[...new Set(own.map((t) => t.provider))].join(', ')}.`,
    ], 6.6, 1.2, 2.9, 3.8)
  }

  // ── Tarifvergleich ──
  if (sel.has('tariffCheck')) for (const x of info) {
    if (!x.rec.basis || !x.consumption) continue
    const s = slide(`${x.md.label}: Tarifvergleich bei ${nf(x.consumption)} ${x.md.unit}`)
    const rows = []
    if (x.rec.now) rows.push([`Heute: ${x.rec.now.provider} ${x.rec.now.name || ''}`, x.rec.now])
    if (x.rec.next) rows.push([`Ab ${fmtDate(x.rec.next.validFrom)}: ${x.rec.next.provider} ${x.rec.next.name || ''}`, x.rec.next])
    for (const o of x.rec.offers) rows.push([`Angebot: ${o.t.provider} ${o.t.name || ''}`, o.t])
    const price = (e) => (x.md.unit === 'kWh' ? `${nf(e * 100, 2)} ct` : `${nf(e, 2)} €`)
    const table = [['Tarif', 'Jahreskosten', 'effektiv', 'Differenz'].map((h) => ({ text: h, options: { bold: true, color: WHITE, fill: { color: INK } } }))]
      .concat(rows.slice(0, 7).map(([label, t]) => {
        const c = tariffCost(t, x.consumption), d = c - x.rec.basisCost
        const own = t.status !== 'angebot'
        return [label, eur(c), price(effectivePrice(t, x.consumption)), own ? '–' : { text: `${d > 0 ? '+' : '−'}${eur(Math.abs(d))}`, options: { color: d < 0 ? '15803D' : 'B91C1C', bold: true } }]
      }))
    s.addTable(table, { x: 0.5, y: 1.1, w: 5.9, colW: [3.0, 1.1, 0.9, 0.9], fontSize: 11, fontFace: BODY, color: INK, border: { type: 'solid', pt: 0.5, color: GRID }, rowH: 0.38, valign: 'middle' })
    const fill = { good: 'ECFDF5', neutral: 'FFFBEB', stay: 'EFF6FF', info: 'F3F4F6' }[x.rec.level]
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 6.6, y: 1.1, w: 2.9, h: 1.5, fill: { color: fill }, line: { type: 'none' }, rectRadius: 0.1 })
    s.addText(x.rec.headline, { x: 6.75, y: 1.15, w: 2.6, h: 1.4, fontSize: 13, bold: true, color: INK, fontFace: BODY, valign: 'middle', isTextBox: true })
    bullets(s, x.rec.notes.slice(0, 2), 6.6, 2.75, 2.9, 2.3, 11)
  }

  // ── Wetter ──
  const wy = opts.weatherYear || [...climateYears(climate)].reverse().find((y) => yearSummary(climate, y).complete)
  const ys = wy ? yearSummary(climate, wy) : null
  const norm = monthlyNormals(climate)
  const ny = normalYear(norm)
  const normLabel = `Mittel ${norm.from}–${norm.to}`
  const mval = (f) => MONTHS.map((_, i) => ys.months.find((e) => e.m === i + 1)?.[f] ?? null)

  if (ys && sel.has('weatherTemp')) {
    const s = slide(`Wetter ${wy}: Temperaturverlauf`)
    const t = mval('t')
    const labels = MONTHS.filter((_, i) => t[i] != null)
    s.addChart(pres.charts.LINE, [
      { name: String(wy), labels, values: t.filter((v) => v != null) },
      { name: normLabel, labels, values: norm.months.filter((_, i) => t[i] != null).map((e) => Math.round(e.t * 10) / 10) },
    ], {
      x: 0.4, y: 1.05, w: 6.0, h: 4.05, chartColors: ['E0622A', '9CA3AF'], lineSize: 2.5, lineDataSymbol: 'circle', lineDataSymbolSize: 6,
      showLegend: true, legendPos: 'b', title: `Monatsmitteltemperatur ${settings.locationName} (°C)`, valAxisLabelFormatCode: '0', ...axis(),
    })
    bullets(s, [
      `Jahresmittel ${nf(ys.t, 1)} °C${ys.complete ? ` (${normLabel}: ${nf(ny.t, 1)} °C)` : ` aus ${ys.count} Monaten`}.`,
      `Tiefster Wert ${nf(ys.tmin, 1)} °C, höchster Wert ${nf(ys.tmax, 1)} °C.`,
      `${nf(ys.frost)} Frosttage und ${nf(ys.summer)} Sommertage (Mittel ${nf(ny.frost)} und ${nf(ny.summer)}).`,
    ], 6.6, 1.2, 2.9, 3.8)
  }
  if (ys && sel.has('weatherRain')) {
    const s = slide(`Wetter ${wy}: Niederschlag und Sonne`)
    const r = mval('rain'), su = mval('sun')
    const idx = MONTHS.map((_, i) => i).filter((i) => r[i] != null)
    const labels = idx.map((i) => MONTHS[i])
    s.addChart(pres.charts.BAR, [
      { name: String(wy), labels, values: idx.map((i) => Math.round(r[i])) },
      { name: normLabel, labels, values: idx.map((i) => Math.round(norm.months[i].rain)) },
    ], { x: 0.4, y: 1.05, w: 4.5, h: 3.4, barDir: 'col', chartColors: ['2A78D6', 'B5CCEA'], showLegend: true, legendPos: 'b', title: 'Niederschlag pro Monat (l/m²)', barGapWidthPct: 40, valAxisMinVal: 0, ...axis() })
    s.addChart(pres.charts.BAR, [
      { name: String(wy), labels, values: idx.map((i) => Math.round(su[i])) },
      { name: normLabel, labels, values: idx.map((i) => Math.round(norm.months[i].sun)) },
    ], { x: 5.1, y: 1.05, w: 4.5, h: 3.4, barDir: 'col', chartColors: ['EDA100', 'F6DCA0'], showLegend: true, legendPos: 'b', title: 'Sonnenstunden pro Monat', barGapWidthPct: 40, valAxisMinVal: 0, ...axis() })
    s.addText(`${wy}: ${nf(ys.rain)} l/m² Niederschlag und ${nf(ys.sun)} Sonnenstunden${ys.complete ? ` (Mittel ${nf(ny.rain)} l/m² und ${nf(ny.sun)} Stunden)` : ` in ${ys.count} Monaten`}.`,
      { x: 0.5, y: 4.55, w: 9, h: 0.5, fontSize: 14, color: INK, fontFace: BODY, isTextBox: true })
  }
  if (sel.has('weatherYears')) {
    const all = climateYears(climate).map((y) => yearSummary(climate, y))
    if (all.length) {
      const s = slide('Wetter: Jahre im Vergleich')
      const labels = all.map((a) => `${a.year}${a.complete ? '' : '*'}`)
      const small = (x, y, title, values, color, fmt) => s.addChart(pres.charts.BAR, [{ name: title, labels, values }], {
        x, y, w: 4.5, h: 2.0, barDir: 'col', chartColors: [color], showLegend: false, title, barGapWidthPct: 40, valAxisMinVal: 0, valAxisLabelFormatCode: fmt, ...axis({ catAxisLabelFontSize: 8, titleFontSize: 11 }),
      })
      small(0.4, 1.0, 'Jahresmitteltemperatur (°C)', all.map((a) => Math.round(a.t * 10) / 10), 'E0622A', '0')
      small(5.1, 1.0, 'Niederschlag (l/m²)', all.map((a) => Math.round(a.rain || 0)), '2A78D6', '#,##0')
      small(0.4, 3.1, 'Sonnenstunden', all.map((a) => Math.round(a.sun || 0)), 'EDA100', '#,##0')
      small(5.1, 3.1, 'Gradtage (Heizbedarf)', all.map((a) => Math.round(a.gtz || 0)), INK, '#,##0')
    }
  }

  // ── Nächste Schritte ──
  if (sel.has('nextSteps')) {
    const s = slide('Nächste Schritte')
    const steps = []
    for (const x of info) {
      if (x.rec.level === 'good') steps.push([`${x.md.label}: Wechsel vorbereiten`, x.rec.headline])
      else if (x.rec.basis) steps.push([`${x.md.label}: Tarif beobachten`, `${x.rec.headline} Ein Wechsel lohnt ab etwa ${x.md.unit === 'kWh' ? nf(x.rec.breakEven * 100, 2) + ' ct/kWh' : nf(x.rec.breakEven, 2) + ' €/m³'} effektiv.`])
    }
    steps.push(['Zähler monatlich ablesen', 'Jeweils am Monatsersten in die App eintragen, dann gibt es echte Monatswerte statt Schätzungen.'])
    if (info.some((x) => x.md.id === 'gas')) steps.push(['Heizung prüfen', 'Wartung, Heizkurve und hydraulischer Abgleich senken den Verbrauch pro Gradtag dauerhaft.'])
    steps.slice(0, 4).forEach(([h, t], i) => {
      const y = 1.1 + i * 1.0
      s.addShape(pres.shapes.OVAL, { x: 0.5, y, w: 0.55, h: 0.55, fill: { color: i === 0 ? 'E0622A' : INK }, line: { type: 'none' } })
      s.addText(String(i + 1), { x: 0.5, y, w: 0.55, h: 0.55, align: 'center', valign: 'middle', fontSize: 18, bold: true, color: WHITE, fontFace: HEAD, margin: 0, isTextBox: true })
      s.addText(h, { x: 1.3, y: y - 0.04, w: 8.2, h: 0.34, fontSize: 16, bold: true, color: INK, fontFace: BODY, margin: 0, isTextBox: true })
      s.addText(t, { x: 1.3, y: y + 0.3, w: 8.2, h: 0.6, fontSize: 12, color: MUTE, fontFace: BODY, margin: 0, valign: 'top', isTextBox: true })
    })
  }

  if (!pres.slides?.length && !pres._slides?.length) {
    const s = slide('Keine Inhalte')
    s.addText('Für die gewählten Abschnitte liegen noch keine Daten vor.', { x: 0.5, y: 1.2, w: 9, h: 0.5, fontSize: 14, color: INK, isTextBox: true })
  }
  return pres
}
