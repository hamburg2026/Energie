// Heizungsanlage: Werte aus Screenshots der Heizungs-App („Gerätestatus“) erkennen und auswerten.
// Die Texterkennung (Tesseract) liefert Wörter mit Position; hier wird daraus Bezeichnung → Wert.

export const BOILER_FIELDS = [
  { id: 'kesselTemp',        label: 'Kesseltemperatur',        type: 'temp',    unit: '°C', min: 5,   max: 95,  group: 'Wärmeerzeuger' },
  { id: 'internePumpe',      label: 'Interne Pumpe',           type: 'onoff',                                  group: 'Wärmeerzeuger' },
  { id: 'abgasTemp',         label: 'Abgastemperatur',         type: 'temp',    unit: '°C', min: 5,   max: 250, group: 'Wärmeerzeuger' },
  { id: 'brenner',           label: 'Brennerstatus',           type: 'onoff',                                  group: 'Brenner' },
  { id: 'brennerStunden',    label: 'Brennerbetriebsstunden',  type: 'counter', unit: 'h',  min: 0,   max: 500000, group: 'Brenner' },
  { id: 'brennerStarts',     label: 'Brennerstarts',           type: 'counter', unit: '',   min: 0,   max: 5000000, group: 'Brenner' },
  { id: 'modulation',        label: 'Modulation',              type: 'percent', unit: '%',  min: 0,   max: 100, group: 'Brenner' },
  { id: 'aussenTemp',        label: 'Außentemperatur',         type: 'temp',    unit: '°C', min: -40, max: 50,  group: 'Heizung', optional: true },
  { id: 'vorlauf',           label: 'Vorlauftemperatur',       type: 'temp',    unit: '°C', min: 5,   max: 95,  group: 'Heizung' },
  { id: 'ruecklauf',         label: 'Rücklauftemperatur',      type: 'temp',    unit: '°C', min: 5,   max: 95,  group: 'Heizung', optional: true },
  { id: 'heizkreispumpe',    label: 'Heizkreispumpe',          type: 'onoff',                                  group: 'Heizung' },
  { id: 'speicherladepumpe', label: 'Speicherladepumpe',       type: 'onoff',                                  group: 'Warmwasser' },
  { id: 'zirkulation',       label: 'Zirkulationspumpe',       type: 'onoff',                                  group: 'Warmwasser' },
  { id: 'warmwasser',        label: 'Warmwassertemperatur',    type: 'temp',    unit: '°C', min: 5,   max: 95,  group: 'Warmwasser' },
  // Einstellungen (kommen über den Viessmann-Abruf)
  { id: 'kurveNeigung',      label: 'Heizkurve Neigung',       type: 'setting', unit: '',   min: 0.2, max: 3.5, group: 'Einstellungen', optional: true, digits: 1 },
  { id: 'kurveNiveau',       label: 'Heizkurve Niveau',        type: 'setting', unit: 'K',  min: -15, max: 40,  group: 'Einstellungen', optional: true, digits: 0 },
  { id: 'raumSoll',          label: 'Raum-Soll normal',        type: 'setting', unit: '°C', min: 3,   max: 37,  group: 'Einstellungen', optional: true, digits: 0 },
  { id: 'raumSollReduziert', label: 'Raum-Soll reduziert',     type: 'setting', unit: '°C', min: 3,   max: 37,  group: 'Einstellungen', optional: true, digits: 0 },
  { id: 'wwSoll',            label: 'Warmwasser-Soll',         type: 'setting', unit: '°C', min: 10,  max: 95,  group: 'Einstellungen', optional: true, digits: 0 },
  { id: 'kesselSoll',        label: 'Kessel-Soll',             type: 'setting', unit: '°C', min: 5,   max: 95,  group: 'Einstellungen', optional: true, digits: 1 },
]
export const SETTING_FIELDS = BOILER_FIELDS.filter((f) => f.type === 'setting')
export const FIELD = Object.fromEntries(BOILER_FIELDS.map((f) => [f.id, f]))

export const norm = (s) => String(s).toLowerCase()
  .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .replace(/[^a-z]/g, '')

export function levenshtein(a, b) {
  if (a === b) return 0
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[b.length]
}

// Welche Bezeichnung steht am Anfang dieser Zeile? (Beschreibungszeilen wie „Gibt die Warmwassertemperatur an“ zählen nicht.)
export function matchLabel(lineText) {
  const t = norm(lineText)
  let best = null
  for (const f of BOILER_FIELDS) {
    const l = norm(f.label)
    if (t.length < l.length - 2) continue
    const d = levenshtein(t.slice(0, l.length), l)
    const allowed = Math.floor(l.length / 8)
    if (d <= allowed && (!best || d < best.d)) best = { field: f, d }
  }
  return best?.field || null
}

// Zahl im deutschen Format: „27.012h“ → 27012, „59,6 °C“ → 59.6, „16421“ → 16421
export function parseGermanNumber(s) {
  const m = String(s).replace(/[Oo](?=\d)|(?<=\d)[Oo]/g, '0').match(/-?\d{1,3}(?:\.\d{3})+(?:,\d+)?|-?\d+(?:,\d+)?/)
  if (!m) return null
  const n = Number(m[0].replace(/\./g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

export function parseValue(field, text) {
  if (field.type === 'onoff') {
    const t = norm(text)
    if (/ein|an|on/.test(t) && !/aus|off/.test(t)) return true
    if (/aus|off/.test(t)) return false
    return null
  }
  const n = parseGermanNumber(text)
  if (n == null) return null
  return n
}

export const plausible = (field, v) => v == null || field.type === 'onoff' || (v >= field.min && v <= field.max)

// Wörter (Tesseract: { text, confidence, bbox:{x0,y0,x1,y1} }) zu Zeilen gruppieren
function toLines(words) {
  const sorted = [...words].sort((a, b) => a.bbox.y0 - b.bbox.y0 || a.bbox.x0 - b.bbox.x0)
  const lines = []
  for (const w of sorted) {
    const yc = (w.bbox.y0 + w.bbox.y1) / 2
    const line = lines.find((l) => yc > l.y0 && yc < l.y1)
    if (line) { line.words.push(w); line.y0 = Math.min(line.y0, w.bbox.y0); line.y1 = Math.max(line.y1, w.bbox.y1) }
    else lines.push({ words: [w], y0: w.bbox.y0, y1: w.bbox.y1 })
  }
  for (const l of lines) {
    l.words.sort((a, b) => a.bbox.x0 - b.bbox.x0)
    l.text = l.words.map((w) => w.text).join(' ')
    l.yc = (l.y0 + l.y1) / 2
    l.conf = Math.min(...l.words.map((w) => w.confidence ?? 100))
  }
  return lines.sort((a, b) => a.y0 - b.y0)
}

// Erkennt die Werte eines Screenshots. width/height: Bildgröße in Pixeln.
export function parseScreenshot(words, width, height) {
  const top = height * 0.06 // Statusleiste (Uhrzeit, Akku) ausblenden
  const clock = words.find((w) => w.bbox.y1 < top && /^\d{1,2}:\d{2}$/.test(w.text))
  const body = words.filter((w) => w.bbox.y0 >= top && String(w.text).trim())
  const left = toLines(body.filter((w) => w.bbox.x0 < width * 0.55))
  const right = toLines(body.filter((w) => w.bbox.x0 >= width * 0.6))
  const labels = left.map((l) => ({ ...l, field: matchLabel(l.text) })).filter((l) => l.field)
  const values = {}
  for (const r of right) {
    // Wert gehört zur letzten Bezeichnung darüber (Wert steht mittig im Eintrag, Bezeichnung oben)
    const lh = r.y1 - r.y0
    const owner = labels.filter((l) => l.y0 <= r.yc + lh * 0.5).pop()
    if (!owner || r.yc - owner.y0 > lh * 4.5) continue
    const v = parseValue(owner.field, r.text)
    if (v == null) continue
    const conf = r.conf
    const cur = values[owner.field.id]
    if (!cur || conf > cur.conf) values[owner.field.id] = { value: v, raw: r.text, conf }
  }
  return { values, time: clock ? clock.text.padStart(5, '0') : null }
}

// Ergebnisse mehrerer Screenshots zusammenführen (bei Abweichung gewinnt die sicherere Erkennung)
export function mergeResults(results) {
  const values = {}, conflicts = []
  let time = null
  for (const r of results) {
    if (r.time && (!time || r.time < time)) time = r.time
    for (const [k, e] of Object.entries(r.values)) {
      const cur = values[k]
      if (cur && cur.value !== e.value) conflicts.push(k)
      if (!cur || e.conf > cur.conf) values[k] = e
    }
  }
  return { values, time, conflicts: [...new Set(conflicts)] }
}

// ── Auswertung ─────────────────────────────────────────────────────────
export const logTs = (l) => new Date(`${l.date}T${l.time || '12:00'}:00`).getTime()
export const sortLogs = (logs) => [...logs].sort((a, b) => logTs(a) - logTs(b))

// Zeiträume zwischen zwei Einträgen mit Zählerständen
export function intervals(logs) {
  const withCounters = sortLogs(logs).filter((l) => l.values?.brennerStunden != null && l.values?.brennerStarts != null)
  const out = []
  for (let i = 1; i < withCounters.length; i++) {
    const a = withCounters[i - 1], b = withCounters[i]
    const days = (logTs(b) - logTs(a)) / 86400000
    const dH = b.values.brennerStunden - a.values.brennerStunden
    const dS = b.values.brennerStarts - a.values.brennerStarts
    if (days < 0.5 || dH < 0 || dS < 0) continue
    out.push({
      from: a, to: b, days, dH, dS,
      hoursPerDay: dH / days,
      startsPerDay: dS / days,
      runtimePerStart: dS > 0 ? dH / dS : null,
      load: dH / (days * 24),
    })
  }
  return out
}

export function summary(logs) {
  const s = sortLogs(logs)
  const last = s[s.length - 1]
  const v = last?.values || {}
  const ivs = intervals(logs)
  const lastIv = ivs[ivs.length - 1]
  const lifetimePerStart = v.brennerStunden != null && v.brennerStarts ? v.brennerStunden / v.brennerStarts : null
  return { last, lastIv, ivs, lifetimePerStart }
}

// Hinweise aus dem letzten Stand und dem letzten Zeitraum
export function hints(logs, house = null) {
  const hp = house?.profile || {}
  const rooms = house?.rooms || []
  const oldHouse = hp.baujahr != null && Number(hp.baujahr) < 1978 && hp.aussenwand !== 'mit Außendämmung'
  const { last, lastIv, lifetimePerStart } = summary(logs)
  if (!last) return []
  const v = last.values || {}
  const out = []
  const perStart = lastIv?.runtimePerStart ?? lifetimePerStart
  if (perStart != null) {
    const min = Math.round(perStart * 60)
    if (perStart < 0.25) out.push({ level: 'info', text: `Der Brenner läuft im Schnitt nur ${min} Minuten pro Start – er taktet stark. Häufige Ursachen: Heizkurve zu hoch, Mindestleistung zu groß für den Bedarf, Pumpe oder Ventile drosseln den Durchfluss.` })
    else if (perStart < 0.5) out.push({ level: 'neutral', text: `Im Schnitt ${min} Minuten Laufzeit pro Start. Das ist in Ordnung, länger wäre besser für Verschleiß und Wirkungsgrad.` })
    else out.push({ level: 'good', text: `Im Schnitt ${perStart >= 2 ? `${(perStart).toFixed(1).replace('.', ',')} Stunden` : `${min} Minuten`} Laufzeit pro Start – der Brenner taktet kaum.` })
  }
  if (v.abgasTemp != null && v.brenner !== false) {
    if (v.abgasTemp <= 45) out.push({ level: 'good', text: `Abgastemperatur ${String(v.abgasTemp).replace('.', ',')} °C: Die Therme nutzt den Brennwert-Effekt (Rücklauf ungefähr ${Math.round(v.abgasTemp - 7)} °C).` })
    else if (v.abgasTemp <= 55) out.push({ level: 'neutral', text: `Abgastemperatur ${String(v.abgasTemp).replace('.', ',')} °C: Brennwertnutzung nur teilweise. Ein niedrigerer Vorlauf oder mehr Durchfluss senkt den Rücklauf.` })
    else out.push({ level: 'info', text: `Abgastemperatur ${String(v.abgasTemp).replace('.', ',')} °C: Die Therme kondensiert kaum. Heizkurve senken und Thermostatventile weiter öffnen.` })
  }
  const tOut = v.aussenTemp ?? last.outside
  const coldRoomNoSensor = rooms.some((r) => r.problem === 'zu kalt') && hp.raumfuehler !== 'ja, Raumfühler oder Fernbedienung'
  if (v.vorlauf != null && tOut != null) {
    const num = (x) => String(Math.round(x * 10) / 10).replace('.', ',')
    // zuletzt bekannte Einstellungen (Screenshots der Statusseite enthalten sie oft nicht)
    let cur = null, wwSoll = null
    for (const l of sortLogs(logs)) { cur = curveOf(l.values) || cur; wwSoll = l.values?.wwSoll ?? wwSoll }
    const expected = cur ? heatCurve(tOut, cur) : null
    const wwFresh = v.warmwasser != null && wwSoll != null && v.warmwasser >= wwSoll + 1
    const aboveSoll = v.kesselSoll != null && v.vorlauf > v.kesselSoll + 5
    const aboveCurve = expected != null && v.vorlauf > expected + 8
    const restheat = `Ohne Mischer geht diese Wärme direkt in die Heizkörper. Kein Grund, die Heizkurve zu ändern. Falls das oft vorkommt: mit dem Heizungsbauer klären, ob sich die Kesseltemperatur beim Warmwasserladen senken lässt oder das Warmwasser früh morgens geladen werden kann.`
    if (v.speicherladepumpe === true) out.push({ level: 'neutral', text: `Der Warmwasserspeicher wird gerade geladen. Der Vorlauf von ${num(v.vorlauf)} °C ist deshalb höher als sonst und sagt nichts über die Heizkurve aus.` })
    else if ((aboveCurve || aboveSoll) && wwFresh) out.push({ level: 'neutral', text: `Vorlauf ${num(v.vorlauf)} °C liegt über ${aboveSoll ? `dem Kessel-Soll (${num(v.kesselSoll)} °C)` : `deiner Heizkurve (ca. ${Math.round(expected)} °C bei ${num(tOut)} °C draußen)`}. Das Warmwasser steht mit ${num(v.warmwasser)} °C über dem Soll – vermutlich Restwärme nach dem Warmwasserladen. ${restheat}` })
    else if (aboveSoll) out.push({ level: 'neutral', text: `Vorlauf ${num(v.vorlauf)} °C liegt über dem Kessel-Soll (${num(v.kesselSoll)} °C) – vermutlich Restwärme, etwa nach dem Warmwasserladen. ${restheat}` })
    else if (aboveCurve) out.push({ level: 'neutral', text: `Vorlauf ${num(v.vorlauf)} °C liegt deutlich über deiner Heizkurve (ca. ${Math.round(expected)} °C bei ${num(tOut)} °C draußen). Mögliche Ursachen: Warmwasserladen, Aufheizen nach der Absenkung, ein Zeitprogramm oder eine Sonderfunktion. Ein Eintrag mit den Einstellungen (Kessel-Soll) zeigt, was die Regelung gerade verlangt.` })
    else if (expected == null) {
      // grobe Richtwerte für Heizkörper, solange die Heizkurve unbekannt ist
      const target = Math.min(75, 20 + (tOut < 20 ? (20 - tOut) * (oldHouse ? 2.6 : 2.2) : 0))
      if (v.vorlauf > target + 8 && !wwFresh) out.push({ level: 'neutral', text: `Vorlauf ${num(v.vorlauf)} °C bei ${num(tOut)} °C draußen ist eher hoch (Richtwert für Heizkörper${oldHouse ? ' im Altbau' : ''} ca. ${Math.round(target)}–${Math.round(target + 5)} °C). ${coldRoomNoSensor ? 'Bei kalten Räumen erst die Wärmeverteilung verbessern (siehe „Mein Haus“), dann die Heizkurve senken.' : 'Ein Eintrag mit den Einstellungen zeigt, ob die Heizkurve oder ein kurzfristiger Grund dahintersteckt.'}` })
    }
  }
  if (v.raumSoll != null && v.raumSoll >= 22.5) out.push({ level: 'info', text: `Raum-Soll „normal“ steht auf ${String(v.raumSoll).replace('.', ',')} °C. Die Heizkurve hebt den Vorlauf mit jedem Grad Soll mit an; jedes Grad weniger Raumtemperatur spart grob 6 % Heizenergie. Wenn es im Haus nicht zu kühl wird, schrittweise auf 21–22 °C senken.` })
  if (v.raumSoll != null && v.raumSollReduziert != null && v.raumSoll - v.raumSollReduziert < (oldHouse ? 2 : 2.01)) out.push({ level: 'neutral', text: `Reduziert (${String(v.raumSollReduziert).replace('.', ',')} °C) liegt kaum unter normal (${String(v.raumSoll).replace('.', ',')} °C) – nachts wird fast wie tagsüber geheizt. Üblich sind 3–5 °C Absenkung, im ungedämmten Altbau eher 3 °C, damit morgens nicht zu lange nachgeheizt werden muss.` })
  const coldRoom = rooms.find((r) => r.problem === 'zu kalt')
  if (v.kurveNeigung != null && v.kurveNeigung > 1.4 && coldRoom && hp.raumfuehler !== 'ja, Raumfühler oder Fernbedienung') out.push({ level: 'info', text: `Die Heizung regelt nur nach der Außentemperatur, und ${coldRoom.name ? `der Raum „${coldRoom.name}“` : 'mindestens ein Raum'} bleibt kalt. Dann wird die Heizkurve meist so hoch gestellt, dass auch dieser Raum warm wird – das übrige Haus wird überheizt. Erst die Wärmeverteilung verbessern (Ventile, hydraulischer Abgleich, siehe „Mein Haus“), dann Neigung und Raum-Soll senken.` })
  else if (v.kurveNeigung != null && v.kurveNeigung > (oldHouse ? 1.8 : 1.4)) out.push({ level: 'neutral', text: oldHouse
    ? `Heizkurven-Neigung ${String(v.kurveNeigung).replace('.', ',')} ist selbst für einen ungedämmten Altbau steil (üblich ca. 1,4–1,8). In kleinen Schritten (0,1) senken und beobachten, ob alle Räume warm werden.`
    : `Heizkurven-Neigung ${String(v.kurveNeigung).replace('.', ',')} ist für Heizkörper eher steil (üblich ca. 1,0–1,4). In kleinen Schritten (0,1) senken und ein paar Tage beobachten, ob alle Räume warm werden.` })
  if (v.warmwasser != null && v.warmwasser < 50) out.push({ level: 'info', text: `Warmwasser nur ${String(v.warmwasser).replace('.', ',')} °C. Unter 50 °C steigt das Legionellen-Risiko; 55–60 °C sind üblich.` })
  const zirkOn = sortLogs(logs).filter((l) => l.values?.zirkulation != null)
  const zirkTimed = hp.zirkulation === 'eigene Zeitschaltuhr an der Pumpe' || hp.zirkulation === 'nach Zeitprogramm der Heizung'
  if (!zirkTimed && zirkOn.length >= 3 && zirkOn.every((l) => l.values.zirkulation)) out.push({ level: 'neutral', text: 'Die Zirkulationspumpe war bei jedem Eintrag an. Ein Zeitprogramm (z. B. morgens und abends) spart Gas und Strom. Hat die Pumpe eine eigene Zeitschaltuhr, kannst du das unter „Mein Haus“ angeben.' })
  return out
}

// Änderungen der Einstellungen zwischen aufeinanderfolgenden Einträgen
export function settingChanges(logs) {
  const out = []
  const prev = {}
  for (const l of sortLogs(logs)) {
    for (const f of SETTING_FIELDS) {
      const v = l.values?.[f.id]
      if (v == null) continue
      if (prev[f.id] != null && prev[f.id] !== v) out.push({ date: l.date, time: l.time, field: f, from: prev[f.id], to: v })
      prev[f.id] = v
    }
  }
  return out
}

// CSV für Tabellenkalkulation (Semikolon, deutsches Dezimalkomma)
export function toCSV(logs) {
  const cols = ['Datum', 'Uhrzeit', 'Außentemperatur (Wetter) °C', 'Außen 24h-Mittel °C', ...BOILER_FIELDS.map((f) => (f.unit ? `${f.label} ${f.unit}` : f.label)), 'Notiz']
  const cell = (v) => (v == null ? '' : typeof v === 'boolean' ? (v ? 'EIN' : 'AUS') : typeof v === 'number' ? String(v).replace('.', ',') : /[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))
  const rows = sortLogs(logs).map((l) => [`${l.date.slice(8, 10)}.${l.date.slice(5, 7)}.${l.date.slice(0, 4)}`, l.time || '', l.outside, l.outside24, ...BOILER_FIELDS.map((f) => l.values?.[f.id]), l.note || ''].map(cell).join(';'))
  return '\ufeff' + [cols.join(';'), ...rows].join('\r\n')
}

// ── Heizkennlinie (Viessmann-Formel, wie in PyViCare) ─────────────────
// Vorlauf-Soll = Raum-Soll + Niveau − Neigung · Δ · (1,4347 + 0,021·Δ + 247,9·10⁻⁶·Δ²), Δ = außen − Raum-Soll
export function heatCurve(outside, { slope, shift = 0, inside = 20 }) {
  const d = outside - inside
  return inside + shift - slope * d * (1.4347 + 0.021 * d + 247.9e-6 * d * d)
}
export const curveOf = (v) => (v?.kurveNeigung != null && v?.raumSoll != null ? { slope: v.kurveNeigung, shift: v.kurveNiveau ?? 0, inside: v.raumSoll } : null)

// Gemessener Vorlauf gegenüber berechneter Kennlinie (nur bei laufendem Brenner und bekannten Einstellungen)
export function curveDeviations(logs) {
  let cur = null
  const out = []
  for (const l of sortLogs(logs)) {
    cur = curveOf(l.values) || cur
    const t = l.values?.aussenTemp ?? l.outside
    if (!cur || t == null || l.values?.vorlauf == null || l.values?.brenner === false || l.values?.speicherladepumpe === true) continue
    out.push({ log: l, t, measured: l.values.vorlauf, target: heatCurve(t, cur), diff: l.values.vorlauf - heatCurve(t, cur) })
  }
  return out
}

// Mittlere Außentemperatur eines Zeitraums aus Tageswerten { 'YYYY-MM': { days: [{ d, t }] } }
export function meanTempBetween(daily, from, to) {
  const ts = []
  for (const m of Object.values(daily?.months || {})) for (const x of m.days || []) if (x.d >= from && x.d < to && x.t != null) ts.push(x.t)
  return ts.length ? ts.reduce((a, b) => a + b, 0) / ts.length : null
}

// Lineare Regression y = a + b·x
export function linReg(pts) {
  const n = pts.length
  if (n < 2) return null
  const mx = pts.reduce((s, p) => s + p.x, 0) / n, my = pts.reduce((s, p) => s + p.y, 0) / n
  const sxx = pts.reduce((s, p) => s + (p.x - mx) ** 2, 0)
  if (sxx < 1e-9) return null
  const b = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / sxx
  const a = my - b * mx
  const ssr = pts.reduce((s, p) => s + (p.y - (a + b * p.x)) ** 2, 0), sst = pts.reduce((s, p) => s + (p.y - my) ** 2, 0)
  return { a, b, r2: sst > 0 ? 1 - ssr / sst : null }
}

// Energiesignatur: Brennerstunden pro Tag über mittlerer Außentemperatur des Zeitraums
export function signature(ivs, daily) {
  const pts = ivs.filter((iv) => iv.days >= 0.9).map((iv) => {
    const t = meanTempBetween(daily, iv.from.date, iv.to.date) ?? [iv.from.outside24, iv.to.outside24, iv.from.outside, iv.to.outside].find((v) => v != null)
    return t == null ? null : { x: t, y: iv.hoursPerDay, iv }
  }).filter(Boolean)
  const reg = pts.length >= 3 ? linReg(pts) : null
  const limit = reg && reg.b < 0 ? -reg.a / reg.b : null
  return { pts, reg, limit }
}

// Gaszähler zum Zeitpunkt linear zwischen zwei Ablesungen interpolieren; null außerhalb
export function meterAt(rs, ts) {
  const pts = rs.map((r) => ({ t: new Date(`${r.date}T12:00:00`).getTime(), v: r.value }))
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    if (ts >= a.t && ts <= b.t) return a.v + (b.t > a.t ? (ts - a.t) / (b.t - a.t) : 0) * (b.v - a.v)
  }
  return null
}

// Mittlere Brennerleistung = Gasverbrauch (kWh) / Brennerstunden, für Zeiträume innerhalb der Gas-Ablesungen
export function burnerPower(ivs, meter, rs, factorAt) {
  if (!meter || rs.length < 2) return null
  let kwh = 0, hours = 0
  const items = []
  for (const iv of ivs) {
    const a = meterAt(rs, logTs(iv.from)), b = meterAt(rs, logTs(iv.to))
    if (a == null || b == null || iv.dH < 3) continue
    const e = (b - a) * factorAt(meter, iv.from.date)
    if (e <= 0) continue
    items.push({ iv, kwh: e, kw: e / iv.dH })
    kwh += e; hours += iv.dH
  }
  return items.length ? { items, kwh, hours, kw: kwh / hours } : null
}

// ── Brennerstunden je Kalendertag ─────────────────────────────────────
// Die Zählerdifferenz zwischen zwei Einträgen ist gemessen und bleibt exakt erhalten. Liegen die
// Einträge weiter auseinander, wird sie nach Außentemperatur auf die Tage verteilt (geschätzt).
// Ein Tag gilt als gemessen, wenn alle Zeiträume, die ihn abdecken, höchstens maxExactHours lang sind.
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function dailyBurnerHours(logs, daily, sig, { maxExactHours = 8 } = {}) {
  const pts = sortLogs(logs).filter((l) => l.values?.brennerStunden != null)
  if (pts.length < 2) return []
  const reg = sig?.reg && sig.reg.b < 0 && (sig.reg.r2 ?? 0) >= 0.3 ? sig.reg : null
  const tempCache = {}
  const tempOf = (key) => {
    if (!(key in tempCache)) {
      const next = new Date(`${key}T12:00:00`); next.setDate(next.getDate() + 1)
      tempCache[key] = meanTempBetween(daily, key, dayKey(next))
    }
    return tempCache[key]
  }
  // Erwartete Brennerstunden pro Tag als Gewicht: eigene Energiesignatur, sonst Gradtage + Sockel für Warmwasser
  const weight = (key) => {
    const t = tempOf(key)
    if (t == null) return 1
    return reg ? Math.max(0.3, reg.a + reg.b * t) : Math.max(0, 16 - t) + 2
  }
  const days = {}
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    const ta = logTs(a), tb = logTs(b)
    const dH = b.values.brennerStunden - a.values.brennerStunden
    if (tb <= ta || dH < 0) continue
    const exact = (tb - ta) / 3600000 <= maxExactHours
    // in Tagesabschnitte zerlegen
    const segs = []
    let t = ta
    while (t < tb) {
      const d = new Date(t)
      const end = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()
      const segEnd = Math.min(end, tb)
      segs.push({ key: dayKey(d), frac: (segEnd - t) / 86400000 })
      t = segEnd
    }
    const total = segs.reduce((s, x) => s + x.frac * weight(x.key), 0)
    for (const x of segs) {
      const e = days[x.key] || (days[x.key] = { date: x.key, hours: 0, covered: 0, exact: true, temp: tempOf(x.key) })
      e.hours += total > 0 ? (dH * x.frac * weight(x.key)) / total : dH / segs.length
      e.covered += x.frac
      if (!exact) e.exact = false
    }
  }
  // nur vollständig abgedeckte Tage (der erste und der laufende Tag fallen weg)
  return Object.values(days).filter((d) => d.covered > 0.999).sort((x, y) => x.date.localeCompare(y.date))
    .map(({ covered, ...d }) => ({ ...d, hours: Math.min(24, d.hours) }))
}
