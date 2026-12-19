// Erzeugt eine PowerPoint-Präsentation mit pptxgenjs (im Browser und in Node lauffähig).
import { MEDIA, periods, yearlyBlocks, forecast, recommend, tariffCost, effectivePrice, ownTariffs, fmtDate, todayISO, daysBetween } from '../calc.js'
import { climateYears, yearSummary, monthlyNormals, normalYear, MONTHS } from '../weatherStats.js'
import { summary as boilerSummary, hints as boilerHints, heatCurve, curveOf, sortLogs } from '../boiler.js'
import { normalizeHouse, PROFILE_FIELDS } from '../house.js'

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
  { id: 'heatPlant',    group: 'Heizung',   label: 'Heizungsanlage und Haus' },
  { id: 'heatOps',      group: 'Heizung',   label: 'Brennerbetrieb und Kennzahlen' },
  { id: 'heatTemps',    group: 'Heizung',   label: 'Temperaturen im Verlauf' },
  { id: 'heatCurve',    group: 'Heizung',   label: 'Heizkurve mit Messpunkten' },
  { id: 'heatHints',    group: 'Heizung',   label: 'Hinweise der Auswertung' },
  { id: 'heatPlan',     group: 'Heizung',   label: 'Problemräume und Maßnahmen' },
  { id: 'nextSteps',    group: 'Allgemein', label: 'Nächste Schritte' },
]

const NAVY = '12263A', INK = '1B2B36', MUTE = '5B6B75', GRID = 'E3E8EC', SOFT = 'F3F6F8', WHITE = 'FFFFFF'
const CORAL = 'FF6B4A', AMBER = 'FFB020', TEAL = '12A594', SKY = '3B82F6', GOLD = AMBER
const HEAD = 'Calibri', BODY = 'Calibri'
const GROUP_COLOR = { Verbrauch: TEAL, Kosten: CORAL, Wetter: SKY, Heizung: CORAL, Allgemein: AMBER }
const GROUP_INTRO = {
  Verbrauch: 'Wie viel Energie das Haus braucht – witterungsbereinigt und über die Jahre.',
  Kosten: 'Was die Energie kostet und ob sich ein Wechsel lohnt.',
  Wetter: 'Wie kalt, nass und sonnig das Jahr war.',
  Heizung: 'Wie die Heizungsanlage arbeitet und wo es Potenzial gibt.',
}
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

  pres.defineSlideMaster({ title: 'Titel', background: { color: NAVY }, objects: [] })
  pres.defineSlideMaster({ title: 'Kapitel', background: { color: NAVY }, objects: [] })
  pres.defineSlideMaster({
    title: 'Inhalt', background: { color: WHITE },
    objects: [
      { rect: { x: 0.5, y: 5.17, w: 9.0, h: 0.01, fill: { color: GRID } } },
      { text: { text: footer, options: { x: 0.5, y: 5.22, w: 8.3, h: 0.28, fontSize: 8, color: MUTE, fontFace: BODY } } },
    ],
    slideNumber: { x: 9.0, y: 5.22, w: 0.5, h: 0.28, fontSize: 9, color: MUTE, fontFace: BODY, align: 'right' },
  })

  // Deko: Kreise in Akzentfarben (Titel- und Kapitelfolien)
  const bubbles = (s, main = CORAL) => {
    s.addShape(pres.shapes.OVAL, { x: 7.1, y: -1.5, w: 4.4, h: 4.4, fill: { color: main, transparency: 15 }, line: { type: 'none' } })
    s.addShape(pres.shapes.OVAL, { x: 8.3, y: 2.6, w: 2.4, h: 2.4, fill: { color: AMBER, transparency: 10 }, line: { type: 'none' } })
    s.addShape(pres.shapes.OVAL, { x: 5.9, y: 3.7, w: 1.2, h: 1.2, fill: { color: TEAL, transparency: 5 }, line: { type: 'none' } })
  }

  // Kapitel-Trenner: erscheinen automatisch vor der ersten Folie einer Gruppe
  let chapter = 0, currentGroup = null
  const divider = (group) => {
    chapter++
    const s = pres.addSlide({ masterName: 'Kapitel' })
    bubbles(s, GROUP_COLOR[group] || CORAL)
    s.addText(String(chapter).padStart(2, '0'), { x: 0.6, y: 1.2, w: 3, h: 1.0, fontSize: 60, bold: true, fontFace: HEAD, color: GROUP_COLOR[group] || CORAL, margin: 0, isTextBox: true })
    s.addText(group, { x: 0.6, y: 2.25, w: 6, h: 0.9, fontSize: 40, bold: true, fontFace: HEAD, color: WHITE, margin: 0, isTextBox: true })
    if (GROUP_INTRO[group]) s.addText(GROUP_INTRO[group], { x: 0.6, y: 3.15, w: 5.6, h: 0.8, fontSize: 16, fontFace: BODY, color: 'C9D4DC', margin: 0, valign: 'top', isTextBox: true })
  }
  const slide = (title, group = 'Allgemein') => {
    if (group !== currentGroup) { currentGroup = group; if (group !== 'Allgemein') divider(group) }
    const color = GROUP_COLOR[group] || CORAL
    const s = pres.addSlide({ masterName: 'Inhalt' })
    s.addShape(pres.shapes.RECTANGLE, { x: 0, y: 0, w: 0.14, h: 5.625, fill: { color }, line: { type: 'none' } })
    s.addText(group === 'Allgemein' ? 'ÜBERBLICK' : group.toUpperCase(), { x: 0.5, y: 0.22, w: 9, h: 0.25, fontSize: 10, bold: true, charSpacing: 2, fontFace: BODY, color, margin: 0, isTextBox: true })
    s.addText(title, { x: 0.5, y: 0.45, w: 9, h: 0.55, fontSize: 24, bold: true, fontFace: HEAD, color: INK, margin: 0, isTextBox: true })
    return s
  }
  // Kennzahl-Kachel mit farbigem Streifen
  const tile = (s, x, y, w, h, label, value, sub, color = CORAL) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, fill: { color: SOFT }, line: { type: 'none' }, rectRadius: 0.1 })
    s.addShape(pres.shapes.RECTANGLE, { x: x + 0.15, y: y + 0.15, w: 0.45, h: 0.06, fill: { color }, line: { type: 'none' } })
    s.addText(label, { x: x + 0.15, y: y + 0.28, w: w - 0.3, h: 0.3, fontSize: 11, bold: true, color: MUTE, fontFace: BODY, margin: 0, isTextBox: true })
    s.addText(value, { x: x + 0.15, y: y + 0.58, w: w - 0.3, h: 0.55, fontSize: 24, bold: true, fontFace: HEAD, color, margin: 0, isTextBox: true, fit: 'shrink' })
    if (sub) s.addText(sub, { x: x + 0.15, y: y + 1.13, w: w - 0.3, h: h - 1.2, fontSize: 10, color: MUTE, fontFace: BODY, margin: 0, valign: 'top', isTextBox: true })
  }
  const bullets = (s, items, x, y, w, h, size = 14) => s.addText(
    items.map((t, i) => ({ text: t, options: { bullet: { code: '25CF' }, breakLine: i < items.length - 1, paraSpaceAfter: 10 } })),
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

  // ── Heizungsdaten ──
  const house = normalizeHouse(settings.house)
  const hlogs = sortLogs(ctx.boilerLogs || [])
  const hsum = boilerSummary(hlogs)
  const hHints = hlogs.length ? boilerHints(hlogs, house) : []
  const filledProfile = PROFILE_FIELDS.filter((f) => house.profile[f.id] != null && house.profile[f.id] !== '')
  const heat = {
    has: hlogs.length > 0 || filledProfile.length > 0,
    perStart: hsum.lastIv?.runtimePerStart ?? hsum.lifetimePerStart ?? null,
    topHint: null,
  }
  const top = hHints.find((h) => h.level === 'info') || hHints.find((h) => h.level === 'neutral')
  if (top) heat.topHint = top.text.split(/(?<=\.) /)[0]

  // ── Titel ──
  if (sel.has('title')) {
    const s = pres.addSlide({ masterName: 'Titel' })
    bubbles(s)
    s.addText('ENERGIEBERICHT', { x: 0.6, y: 1.05, w: 6, h: 0.35, fontSize: 13, bold: true, charSpacing: 4, fontFace: BODY, color: AMBER, margin: 0, isTextBox: true })
    s.addText(opts.title, { x: 0.6, y: 1.45, w: 6.4, h: 1.5, fontSize: 40, bold: true, fontFace: HEAD, color: WHITE, valign: 'top', margin: 0, isTextBox: true, fit: 'shrink' })
    s.addText(opts.subtitle || `${media.map((m) => m.label).join(', ')}${heat.has ? (media.length ? ' · Heizungsanlage' : 'Heizungsanlage') : ''} · Stand ${fmtDate(today)}`, { x: 0.6, y: 3.0, w: 6.2, h: 0.5, fontSize: 16, fontFace: BODY, color: 'C9D4DC', valign: 'top', margin: 0, isTextBox: true })
    const chips = info.filter((x) => x.cost).map((x) => [x.md.label, `${eur(x.cost)} pro Jahr`, hex(x.md.color)])
    if (heat.perStart != null) chips.push(['Brenner', `${nf(heat.perStart * 60)} min pro Start`, CORAL])
    chips.slice(0, 3).forEach(([l, v, c], i) => {
      const x = 0.6 + i * 2.05
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 3.9, w: 1.9, h: 0.85, fill: { color: WHITE, transparency: 88 }, line: { color: c, width: 1.25 }, rectRadius: 0.1 })
      s.addText(l, { x: x + 0.12, y: 3.97, w: 1.7, h: 0.28, fontSize: 10, bold: true, color: c, fontFace: BODY, margin: 0, isTextBox: true })
      s.addText(v, { x: x + 0.12, y: 4.25, w: 1.7, h: 0.4, fontSize: 14, bold: true, color: WHITE, fontFace: HEAD, margin: 0, isTextBox: true, fit: 'shrink' })
    })
  }

  // ── Kernaussagen ──
  if (sel.has('summary')) {
    const s = slide('Das Wichtigste auf einen Blick')
    const cards = info.map((x) => [x.md.label, x.cost ? eur(x.cost) : '–', `${x.consumption ? nf(x.consumption) + ' ' + x.md.unit + ' pro Jahr' : 'keine Prognose'}${x.rec.next ? ` · Preis ab ${fmtDate(x.rec.next.validFrom)}` : ''}`, hex(x.md.color)])
    if (heat.perStart != null) cards.push(['Heizung', `${nf(heat.perStart * 60)} min`, 'Laufzeit pro Brennerstart', CORAL])
    const n = Math.max(1, Math.min(4, cards.length))
    const w = (9 - 0.2 * (n - 1)) / n
    cards.slice(0, 4).forEach(([l, v, sub, c], i) => tile(s, 0.5 + i * (w + 0.2), 1.2, w, 1.75, l, v, sub, c))
    bullets(s, info.map((x) => `${x.md.label}: ${x.rec.headline}`).concat(info.filter((x) => x.perGtz).map((x) => `${x.md.label}: ${nf(x.perGtz, 2)} ${x.md.unit} pro Gradtag in den letzten zwölf Monaten.`)).concat(heat.topHint ? [`Heizung: ${heat.topHint}`] : []), 0.5, 3.2, 9, 1.9, 13)
  }

  // ── Verbrauch pro Jahr ──
  if (sel.has('consumption')) for (const x of info) {
    if (!x.blocks.length) continue
    const s = slide(`${x.md.label}: Verbrauch pro Jahr`, 'Verbrauch')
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
    const s = slide(`${x.md.label}: Verbrauch pro Gradtag`, 'Verbrauch')
    s.addChart(pres.charts.BAR, [{ name: 'pro Gradtag', labels: x.blocks.map(yl), values: x.blocks.map((b) => (b.perGtz ? Math.round(b.perGtz * 10) / 10 : 0)) }], {
      x: 0.4, y: 1.05, w: 6.0, h: 4.05, barDir: 'col', chartColors: [TEAL], showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '0.0',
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
    const s = slide('Kalte Winter treiben den Heizbedarf', 'Verbrauch')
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
    const s = slide(`${x.md.label}: Ablesezeiträume`, 'Verbrauch')
    const ps = [...x.periods].reverse().slice(0, 9)
    const head = ['Zeitraum', 'Tage', `Verbrauch (${x.md.unit})`, 'pro Tag'].concat(x.md.weather ? ['Gradtage', 'pro Gradtag'] : [])
    const rows = [head.map((h) => ({ text: h, options: { bold: true, color: WHITE, fill: { color: NAVY } } }))].concat(ps.map((p) =>
      [`${fmtDate(p.from)} – ${fmtDate(p.to)}`, String(p.days), nf(p.energy), nf(p.perDay, 1)].concat(x.md.weather ? [nf(p.gtz), nf(p.perGtz, 2)] : [])))
    s.addTable(rows, { x: 0.5, y: 1.1, w: 9, fontSize: 11, fontFace: BODY, color: INK, border: { type: 'solid', pt: 0.5, color: GRID }, rowH: 0.34, valign: 'middle' })
  }

  // ── Kosten laut Rechnungen ──
  if (sel.has('costs')) for (const x of info) {
    const inv = invoices.filter((i) => i.medium === x.md.id).sort((a, b) => a.from.localeCompare(b.from))
    if (!inv.length) continue
    const s = slide(`${x.md.label}: Kosten laut Rechnungen`, 'Kosten')
    const per = (i) => ((i.amount - (i.relief || 0)) / (daysBetween(i.from, i.to) + 1)) * 365
    s.addChart(pres.charts.BAR, [{ name: 'Kosten', labels: inv.map((i) => `${i.from.slice(2, 4)}/${i.to.slice(2, 4)}`), values: inv.map((i) => Math.round(per(i))) }], {
      x: 0.4, y: 1.05, w: 4.6, h: 4.05, barDir: 'col', chartColors: [hex(x.md.color)], showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '#,##0 "€"',
      valAxisLabelFormatCode: '#,##0', showLegend: false, title: 'Kosten pro Jahr (auf 365 Tage, €)', barGapWidthPct: 60, valAxisMinVal: 0, ...axis(),
    })
    const rows = [['Zeitraum', 'Verbrauch', 'Kosten', x.md.unit === 'kWh' ? 'ct/kWh' : '€/m³'].map((h) => ({ text: h, options: { bold: true, color: WHITE, fill: { color: NAVY } } }))]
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
    const s = slide(`${x.md.label}: Preisentwicklung`, 'Kosten')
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
    const s = slide(`${x.md.label}: Tarifvergleich bei ${nf(x.consumption)} ${x.md.unit}`, 'Kosten')
    const rows = []
    if (x.rec.now) rows.push([`Heute: ${x.rec.now.provider} ${x.rec.now.name || ''}`, x.rec.now])
    if (x.rec.next) rows.push([`Ab ${fmtDate(x.rec.next.validFrom)}: ${x.rec.next.provider} ${x.rec.next.name || ''}`, x.rec.next])
    for (const o of x.rec.offers) rows.push([`Angebot: ${o.t.provider} ${o.t.name || ''}`, o.t])
    const price = (e) => (x.md.unit === 'kWh' ? `${nf(e * 100, 2)} ct` : `${nf(e, 2)} €`)
    const table = [['Tarif', 'Jahreskosten', 'effektiv', 'Differenz'].map((h) => ({ text: h, options: { bold: true, color: WHITE, fill: { color: NAVY } } }))]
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
    const s = slide(`Wetter ${wy}: Temperaturverlauf`, 'Wetter')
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
    const s = slide(`Wetter ${wy}: Niederschlag und Sonne`, 'Wetter')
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
      const s = slide('Wetter: Jahre im Vergleich', 'Wetter')
      const labels = all.map((a) => `${a.year}${a.complete ? '' : '*'}`)
      const small = (x, y, title, values, color, fmt) => s.addChart(pres.charts.BAR, [{ name: title, labels, values }], {
        x, y, w: 4.5, h: 2.0, barDir: 'col', chartColors: [color], showLegend: false, title, barGapWidthPct: 40, valAxisMinVal: 0, valAxisLabelFormatCode: fmt, ...axis({ catAxisLabelFontSize: 8, titleFontSize: 11 }),
      })
      small(0.4, 1.0, 'Jahresmitteltemperatur (°C)', all.map((a) => Math.round(a.t * 10) / 10), 'E0622A', '0')
      small(5.1, 1.0, 'Niederschlag (l/m²)', all.map((a) => Math.round(a.rain || 0)), '2A78D6', '#,##0')
      small(0.4, 3.1, 'Sonnenstunden', all.map((a) => Math.round(a.sun || 0)), 'EDA100', '#,##0')
      small(5.1, 3.1, 'Gradtage (Heizbedarf)', all.map((a) => Math.round(a.gtz || 0)), NAVY, '#,##0')
    }
  }

  // ── Heizungsanlage ──
  const fieldRows = (group) => filledProfile.filter((f) => f.group === group).map((f) => [f.label.replace(/^Kessel: /, ''), f.type === 'date' ? fmtDate(house.profile[f.id]) : String(house.profile[f.id]).replace('.', ',')])
  const card = (s, x, y, w, h, title, rows, color) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, fill: { color: SOFT }, line: { type: 'none' }, rectRadius: 0.1 })
    s.addShape(pres.shapes.RECTANGLE, { x: x + 0.18, y: y + 0.18, w: 0.45, h: 0.06, fill: { color }, line: { type: 'none' } })
    s.addText(title, { x: x + 0.18, y: y + 0.28, w: w - 0.36, h: 0.32, fontSize: 13, bold: true, color: INK, fontFace: HEAD, margin: 0, isTextBox: true })
    if (!rows.length) return s.addText('Noch keine Angaben – in der App unter „Mein Haus“ ergänzen.', { x: x + 0.18, y: y + 0.7, w: w - 0.36, h: 0.6, fontSize: 11, color: MUTE, fontFace: BODY, margin: 0, valign: 'top', isTextBox: true })
    const max = Math.floor((h - 0.75) / 0.27)
    s.addText(rows.slice(0, max).flatMap(([l, v], i, arr) => [
      { text: `${l}  `, options: { color: MUTE, fontSize: 10 } },
      { text: v, options: { color: INK, bold: true, fontSize: 11, breakLine: i < arr.length - 1 } },
    ]), { x: x + 0.18, y: y + 0.68, w: w - 0.36, h: h - 0.8, fontFace: BODY, valign: 'top', margin: 0, paraSpaceAfter: 4, isTextBox: true })
  }
  if (sel.has('heatPlant') && heat.has) {
    const s = slide('Die Heizungsanlage', 'Heizung')
    card(s, 0.5, 1.15, 4.4, 3.9, 'Anlage', fieldRows('Heizungsanlage'), CORAL)
    card(s, 5.1, 1.15, 4.4, 2.05, 'Haus', fieldRows('Gebäude'), TEAL)
    card(s, 5.1, 3.35, 4.4, 1.7, 'Wärmeverteilung', fieldRows('Heizverteilung'), SKY)
  }
  const last = hsum.last, lv = last?.values || {}
  if (sel.has('heatOps') && last) {
    const s = slide('So arbeitet der Brenner', 'Heizung')
    const iv = hsum.lastIv
    const tiles = [
      ['Laufzeit pro Start', heat.perStart != null ? `${nf(heat.perStart * 60)} min` : '–', iv ? `seit ${fmtDate(iv.from.date)}` : 'gesamt seit Einbau', heat.perStart != null && heat.perStart < 0.25 ? CORAL : TEAL],
      ['Brennerlaufzeit pro Tag', iv ? `${nf(iv.hoursPerDay, 1)} h` : '–', iv ? `${nf(iv.load * 100)} % der Zeit · ${nf(iv.startsPerDay, 1)} Starts pro Tag` : 'ab zwei Einträgen', AMBER],
      ['Abgastemperatur', lv.abgasTemp != null ? `${nf(lv.abgasTemp, 1)} °C` : '–', lv.abgasTemp != null ? (lv.abgasTemp <= 55 ? 'unter ca. 55 °C: Brennwert wird genutzt' : 'kaum Brennwertnutzung') : '', lv.abgasTemp != null && lv.abgasTemp > 55 ? CORAL : TEAL],
      ['Modulation', lv.modulation != null ? `${nf(lv.modulation)} %` : '–', `Stand ${fmtDate(last.date)} ${last.time || ''}`, SKY],
    ]
    tiles.forEach(([l, v, sub, c], i) => tile(s, 0.5 + i * 2.3, 1.15, 2.1, 1.65, l, v, sub, c))
    const ivs = hsum.ivs.slice(-12)
    if (ivs.length) s.addChart(pres.charts.BAR, [{ name: 'h pro Tag', labels: ivs.map((x) => fmtDate(x.to.date).slice(0, 6)), values: ivs.map((x) => Math.round(x.hoursPerDay * 10) / 10) }], {
      x: 0.4, y: 2.95, w: 9.2, h: 2.15, barDir: 'col', chartColors: [CORAL], showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '0.0', showLegend: false,
      title: 'Brennerlaufzeit pro Tag (h)', barGapWidthPct: 50, valAxisMinVal: 0, ...axis(),
    })
    else s.addText('Ab zwei Einträgen mit Brennerstunden zeigt die App hier die Laufzeit pro Tag.', { x: 0.5, y: 3.2, w: 9, h: 0.5, fontSize: 13, color: MUTE, fontFace: BODY, isTextBox: true })
  }
  if (sel.has('heatTemps') && hlogs.length >= 2) {
    const series = [
      ['Vorlauf', CORAL, (l) => l.values?.vorlauf], ['Abgas', '8B5CF6', (l) => l.values?.abgasTemp],
      ['Warmwasser', AMBER, (l) => l.values?.warmwasser], ['Außen', SKY, (l) => l.values?.aussenTemp ?? l.outside],
    ].filter(([, , g]) => hlogs.some((l) => g(l) != null))
    if (series.length) {
      const s = slide('Temperaturen im Verlauf', 'Heizung')
      const pts = hlogs.slice(-30)
      const labels = pts.map((l) => `${l.date.slice(8, 10)}.${l.date.slice(5, 7)}. ${l.time || ''}`.trim())
      s.addChart(pres.charts.LINE, series.map(([name, , g]) => ({ name, labels, values: pts.map((l) => (g(l) == null ? null : Math.round(g(l) * 10) / 10)) })), {
        x: 0.4, y: 1.1, w: 6.3, h: 4.0, chartColors: series.map(([, c]) => c), lineSize: 2.5, lineDataSymbol: 'circle', lineDataSymbolSize: 6, displayBlanksAs: 'gap',
        showLegend: true, legendPos: 'b', title: 'Temperaturen je Eintrag (°C)', valAxisLabelFormatCode: '0', ...axis({ catAxisLabelFontSize: 8 }),
      })
      const vl = pts.map((l) => l.values?.vorlauf).filter((v) => v != null), ab = pts.map((l) => l.values?.abgasTemp).filter((v) => v != null)
      bullets(s, [
        vl.length ? `Vorlauf zwischen ${nf(Math.min(...vl), 1)} und ${nf(Math.max(...vl), 1)} °C.` : '',
        ab.length ? `Abgas zwischen ${nf(Math.min(...ab), 1)} und ${nf(Math.max(...ab), 1)} °C – je niedriger, desto mehr Brennwertnutzung.` : '',
        'Ein hoher Vorlauf direkt nach dem Warmwasserladen ist meist Restwärme und kein Zeichen für eine zu hohe Heizkurve.',
      ].filter(Boolean), 6.9, 1.2, 2.6, 3.8, 12)
    }
  }
  let cur = null
  for (const l of hlogs) cur = curveOf(l.values) || cur
  if (sel.has('heatCurve') && cur) {
    const s = slide('Heizkurve: was die Regelung verlangt', 'Heizung')
    const xs = []
    for (let t = -12; t <= 20; t += 2) xs.push(t)
    const meas = new Map()
    for (const l of hlogs) {
      const t = l.values?.aussenTemp ?? l.outside, v = l.values?.vorlauf
      if (t == null || v == null || l.values?.speicherladepumpe === true) continue
      const k = Math.max(-12, Math.min(20, Math.round(t / 2) * 2))
      meas.set(k, [...(meas.get(k) || []), v])
    }
    const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length
    const lbl = xs.map((t) => `${t} °C`)
    const c1 = xs.map((t) => Math.round(heatCurve(t, cur) * 10) / 10)
    const c2 = xs.map((t) => Math.round(heatCurve(t, { ...cur, slope: Math.max(0.2, cur.slope - 0.2) }) * 10) / 10)
    const mv = xs.map((t) => (meas.has(t) ? Math.round(avg(meas.get(t)) * 10) / 10 : null))
    const all = [...c1, ...c2, ...mv.filter((v) => v != null)]
    const vmin = Math.floor(Math.min(...all) / 10) * 10, vmax = Math.ceil(Math.max(...all) / 10) * 10
    const box = { x: 0.4, y: 1.1, w: 6.3, h: 4.0 }
    const scale = { valAxisMinVal: vmin, valAxisMaxVal: vmax, valAxisMajorUnit: 10 }
    // Kombi-Diagramm: Kurven als Linien, Messpunkte ohne Linie
    const types = [{ type: pres.charts.LINE, data: [
      { name: `Heizkurve (Neigung ${nf(cur.slope, 1)}, Niveau ${nf(cur.shift)})`, labels: lbl, values: c1 },
      { name: `Neigung ${nf(Math.max(0.2, cur.slope - 0.2), 1)} zum Vergleich`, labels: lbl, values: c2 },
    ], options: { chartColors: [CORAL, 'B8C2C9'], lineSize: 2.5, lineDataSymbol: 'none' } }]
    if (mv.some((v) => v != null)) types.push({ type: pres.charts.LINE, data: [{ name: 'gemessener Vorlauf', labels: lbl, values: mv }],
      options: { chartColors: [NAVY], lineSize: 0, lineDataSymbol: 'circle', lineDataSymbolSize: 9, displayBlanksAs: 'gap' } })
    s.addChart(types, {
      ...box, showLegend: true, legendPos: 'b', title: 'Vorlauf-Soll über Außentemperatur (°C)', valAxisLabelFormatCode: '0', ...scale, ...axis({ catAxisLabelFontSize: 9 }),
    })
    bullets(s, [
      `Bei 0 °C draußen verlangt die Kurve ${nf(heatCurve(0, cur))} °C, bei −10 °C ${nf(heatCurve(-10, cur))} °C.`,
      `Raum-Soll ${nf(cur.inside)} °C. Jedes Grad weniger senkt den Vorlauf und spart grob 6 % Heizenergie.`,
      house.rooms.some((r) => r.problem === 'zu kalt') ? 'Erst die Wärmeverteilung verbessern, dann die Kurve in Schritten von 0,1 senken.' : 'Die Kurve in Schritten von 0,1 senken und beobachten, ob alle Räume warm bleiben.',
    ], 6.9, 1.2, 2.6, 3.8, 12)
  }
  if (sel.has('heatHints') && hHints.length) {
    const s = slide('Was die Auswertung zeigt', 'Heizung')
    const fill = { good: 'E7F7F3', neutral: 'FFF6E0', info: 'FFECE7' }, bar = { good: TEAL, neutral: AMBER, info: CORAL }
    const list = hHints.slice(0, 6), rows = Math.ceil(list.length / 2), h = Math.min(1.25, (3.95 - 0.15 * (rows - 1)) / rows)
    list.forEach((x, i) => {
      const cx = 0.5 + (i % 2) * 4.6, cy = 1.15 + Math.floor(i / 2) * (h + 0.15)
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: cx, y: cy, w: 4.4, h, fill: { color: fill[x.level] || SOFT }, line: { type: 'none' }, rectRadius: 0.08 })
      s.addShape(pres.shapes.RECTANGLE, { x: cx, y: cy + 0.12, w: 0.07, h: h - 0.24, fill: { color: bar[x.level] || MUTE }, line: { type: 'none' } })
      s.addText(x.text, { x: cx + 0.2, y: cy + 0.06, w: 4.1, h: h - 0.12, fontSize: 10, color: INK, fontFace: BODY, valign: 'middle', margin: 0, isTextBox: true, fit: 'shrink' })
    })
  }
  if (sel.has('heatPlan') && (house.rooms.length || house.actions.length)) {
    const s = slide('Problemräume und Maßnahmen', 'Heizung')
    s.addText('Problemräume', { x: 0.5, y: 1.15, w: 3.6, h: 0.35, fontSize: 14, bold: true, color: INK, fontFace: HEAD, margin: 0, isTextBox: true })
    const pc = { 'zu kalt': SKY, 'kalter Boden': SKY, 'zu warm': CORAL, Zugluft: AMBER, 'feucht oder Schimmel': '8B5CF6' }
    house.rooms.slice(0, 5).forEach((r, i) => {
      const y = 1.6 + i * 0.68
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.5, y, w: 3.6, h: 0.58, fill: { color: SOFT }, line: { type: 'none' }, rectRadius: 0.08 })
      s.addShape(pres.shapes.OVAL, { x: 0.62, y: y + 0.2, w: 0.18, h: 0.18, fill: { color: pc[r.problem] || MUTE }, line: { type: 'none' } })
      s.addText([{ text: `${r.name || 'Raum'} · ${r.problem}`, options: { bold: true, fontSize: 11, color: INK, breakLine: !!r.note } }].concat(r.note ? [{ text: r.note, options: { fontSize: 9, color: MUTE } }] : []),
        { x: 0.92, y: y + 0.03, w: 3.1, h: 0.52, fontFace: BODY, valign: 'middle', margin: 0, isTextBox: true, fit: 'shrink' })
    })
    const done = house.actions.filter((a) => a.done).length, total = house.actions.length
    s.addText('Maßnahmen', { x: 4.4, y: 1.15, w: 3, h: 0.35, fontSize: 14, bold: true, color: INK, fontFace: HEAD, margin: 0, isTextBox: true })
    if (total) {
      s.addText(`${done} von ${total} erledigt`, { x: 7.0, y: 1.15, w: 2.5, h: 0.35, fontSize: 11, bold: true, color: TEAL, fontFace: BODY, align: 'right', margin: 0, isTextBox: true })
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 4.4, y: 1.55, w: 5.1, h: 0.12, fill: { color: GRID }, line: { type: 'none' }, rectRadius: 0.06 })
      if (done) s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 4.4, y: 1.55, w: Math.max(0.12, 5.1 * done / total), h: 0.12, fill: { color: TEAL }, line: { type: 'none' }, rectRadius: 0.06 })
      const acts = [...house.actions.filter((a) => !a.done), ...house.actions.filter((a) => a.done)].slice(0, 9)
      s.addText(acts.map((a, i) => ({ text: `${a.done ? '✓' : '○'}  ${a.text}`, options: { color: a.done ? '8A989F' : INK, fontSize: 10.5, breakLine: i < acts.length - 1 } })),
        { x: 4.4, y: 1.8, w: 5.1, h: 3.3, fontFace: BODY, valign: 'top', margin: 0, paraSpaceAfter: 5, isTextBox: true, fit: 'shrink' })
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
    const openActs = house.actions.filter((a) => !a.done)
    const shortT = (t) => { const h = t.split(/[;:–(]/)[0].trim(); return h.length <= 48 ? h : h.slice(0, h.lastIndexOf(' ', 46)) + ' …' }
    if (openActs.length) openActs.slice(0, 2).reverse().forEach((a) => { const t = shortT(a.text); steps.unshift([`Heizung: ${t}`, t === a.text ? 'Offene Maßnahme aus „Mein Haus“.' : a.text]) })
    else if (info.some((x) => x.md.id === 'gas') || heat.has) steps.push(['Heizung prüfen', 'Wartung, Heizkurve und hydraulischer Abgleich senken den Verbrauch pro Gradtag dauerhaft.'])
    steps.slice(0, 4).forEach(([h, t], i) => {
      const y = 1.1 + i * 1.0
      s.addShape(pres.shapes.OVAL, { x: 0.5, y, w: 0.55, h: 0.55, fill: { color: [CORAL, AMBER, TEAL, SKY][i] }, line: { type: 'none' } })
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
