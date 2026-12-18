// Abruf der Anlagenwerte über die offizielle Viessmann-Schnittstelle (Developer Portal, Basic-Tarif).
// Anmeldung per OAuth 2.0 mit PKCE: Das Passwort wird nur bei Viessmann eingegeben, die App erhält
// einen kurzlebigen Zugangsschlüssel (Token), der nur auf diesem Gerät gespeichert wird.

export const AUTHORIZE_URL = 'https://iam.viessmann-climatesolutions.com/idp/v3/authorize'
export const TOKEN_URL = 'https://iam.viessmann-climatesolutions.com/idp/v3/token'
export const API_URL = 'https://api.viessmann-climatesolutions.com/iot/v2'

const TOKEN_KEY = 'viessmannToken'   // nur lokal, nie im Abgleich oder in der Sicherung
const PKCE_KEY = 'viessmannPkce'
const DEVICE_KEY = 'viessmannDevice'
const RETURN_KEY = 'viessmannReturn'

export const redirectUri = () => (typeof location === 'undefined' ? '' : `${location.origin}${location.pathname}`)

// ── Werte-Zuordnung ────────────────────────────────────────────────────
// Schlüssel = „Feature.Eigenschaft“ aus der flachen Rohdatenliste, erster vorhandener gewinnt.
export const FEATURE_MAP = {
  kesselTemp:        ['heating.boiler.sensors.temperature.main.value', 'heating.boiler.sensors.temperature.commonSupply.value'],
  internePumpe:      ['heating.boiler.pumps.internal.status'],
  abgasTemp:         ['heating.flue.sensors.temperature.main.value'],
  brenner:           ['heating.burners.0.active', 'heating.burner.active'],
  brennerStunden:    ['heating.burners.0.statistics.hours', 'heating.burner.statistics.hours'],
  brennerStarts:     ['heating.burners.0.statistics.starts', 'heating.burner.statistics.starts'],
  modulation:        ['heating.burners.0.modulation.value', 'heating.burner.modulation.value'],
  aussenTemp:        ['heating.sensors.temperature.outside.value'],
  vorlauf:           ['heating.circuits.0.sensors.temperature.supply.value', 'heating.boiler.sensors.temperature.commonSupply.value'],
  ruecklauf:         ['heating.sensors.temperature.return.value'],
  heizkreispumpe:    ['heating.circuits.0.circulation.pump.status'],
  speicherladepumpe: ['heating.dhw.pumps.primary.status'],
  zirkulation:       ['heating.dhw.pumps.circulation.status'],
  warmwasser:        ['heating.dhw.sensors.temperature.dhwCylinder.value', 'heating.dhw.sensors.temperature.hotWaterStorage.value'],
  kurveNeigung:      ['heating.circuits.0.heating.curve.slope'],
  kurveNiveau:       ['heating.circuits.0.heating.curve.shift'],
  raumSoll:          ['heating.circuits.0.operating.programs.normal.temperature'],
  raumSollReduziert: ['heating.circuits.0.operating.programs.reduced.temperature'],
  wwSoll:            ['heating.dhw.temperature.main.value'],
  kesselSoll:        ['heating.boiler.temperature.value'],
}

// Werte aus gespeicherten Rohdaten ergänzen (auch rückwirkend); manuell geänderte Werte bleiben.
export const withDerived = (log) => (log.raw ? { ...log, values: { ...mapValues(log.raw), ...log.values } } : log)
export const MAPPED_KEYS = new Set(Object.values(FEATURE_MAP).flat())

// Features-Antwort → flache Liste { "heating.burners.0.statistics.hours": 27012, … }
export function flattenFeatures(json) {
  const out = {}
  for (const f of json?.data || []) {
    if (f.isEnabled === false || !f.properties) continue
    for (const [prop, p] of Object.entries(f.properties)) {
      if (!p || typeof p !== 'object' || !('value' in p)) continue
      const v = p.value
      if (v == null) continue
      if (typeof v === 'object' && !Array.isArray(v)) continue // Zeitprogramme u. ä. nicht speichern
      if (Array.isArray(v) && v.some((x) => typeof x === 'object')) continue
      out[`${f.feature}.${prop}`] = v
    }
  }
  return out
}

const toBool = (v) => (typeof v === 'boolean' ? v : v === 'on' ? true : v === 'off' ? false : null)

export function mapValues(raw) {
  const values = {}
  for (const [field, keys] of Object.entries(FEATURE_MAP)) {
    const k = keys.find((x) => raw[x] != null)
    if (!k) continue
    const v = raw[k]
    const isBool = ['internePumpe', 'brenner', 'heizkreispumpe', 'speicherladepumpe', 'zirkulation'].includes(field)
    const val = isBool ? toBool(v) : typeof v === 'number' ? Math.round(v * 10) / 10 : null
    if (val != null) values[field] = val
  }
  return values
}

// ── Anmeldung (OAuth 2.0 mit PKCE) ─────────────────────────────────────
const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const randomString = (n = 48) => b64url(crypto.getRandomValues(new Uint8Array(n)))

export async function startLogin({ clientId, offline }) {
  const verifier = randomString(48)
  const state = randomString(16)
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))
  localStorage.setItem(PKCE_KEY, JSON.stringify({ verifier, state, clientId, offline: !!offline, redirect: redirectUri(), at: Date.now() }))
  const q = new URLSearchParams({
    client_id: clientId, redirect_uri: redirectUri(), response_type: 'code',
    scope: offline ? 'IoT offline_access' : 'IoT', code_challenge: challenge, code_challenge_method: 'S256', state,
  })
  location.assign(`${AUTHORIZE_URL}?${q}`)
}

// Beim Start aufrufen: Rückkehr von der Viessmann-Anmeldung erkennen und die Adresse aufräumen.
export function captureRedirect() {
  if (typeof location === 'undefined') return false
  const p = new URLSearchParams(location.search)
  if (!p.has('state') || !(p.has('code') || p.has('error'))) return false
  sessionStorage.setItem(RETURN_KEY, JSON.stringify({ code: p.get('code'), state: p.get('state'), error: p.get('error'), errorText: p.get('error_description') }))
  sessionStorage.setItem('startView', 'boiler')
  history.replaceState(null, '', location.pathname)
  return true
}

export const hasPendingLogin = () => !!sessionStorage.getItem(RETURN_KEY)

async function tokenRequest(body) {
  let res
  try {
    res = await fetch(TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body) })
  } catch {
    throw new Error('Viessmann-Anmeldung nicht erreichbar. Entweder fehlt die Internetverbindung, oder Viessmann erlaubt den Abruf nicht direkt aus dem Browser (CORS).')
  }
  const j = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`Anmeldung abgelehnt: ${j.error_description || j.error || res.status}`)
  return j
}

function storeToken(j, offline) {
  const t = { access: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 - 60000, refresh: offline ? j.refresh_token || null : null }
  localStorage.setItem(TOKEN_KEY, JSON.stringify(t))
  return t
}

// Rückkehr verarbeiten: Code gegen Token tauschen.
export async function finishLogin() {
  const ret = JSON.parse(sessionStorage.getItem(RETURN_KEY) || 'null')
  sessionStorage.removeItem(RETURN_KEY)
  const pkce = JSON.parse(localStorage.getItem(PKCE_KEY) || 'null')
  localStorage.removeItem(PKCE_KEY)
  if (!ret) return null
  if (ret.error) throw new Error(`Viessmann-Anmeldung abgebrochen: ${ret.errorText || ret.error}`)
  if (!pkce || pkce.state !== ret.state) throw new Error('Die Anmeldung passt nicht zu dieser App-Sitzung. Bitte noch einmal abrufen.')
  const j = await tokenRequest({ grant_type: 'authorization_code', client_id: pkce.clientId, redirect_uri: pkce.redirect, code_verifier: pkce.verifier, code: ret.code })
  return storeToken(j, pkce.offline)
}

export function tokenStatus() {
  try {
    const t = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null')
    if (!t) return null
    return { valid: t.exp > Date.now(), until: t.exp, canRefresh: !!t.refresh }
  } catch { return null }
}

export function logout() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(DEVICE_KEY)
  localStorage.removeItem(PKCE_KEY)
}

// Gültigen Token liefern (ggf. erneuern); null = Anmeldung nötig.
async function accessToken(clientId) {
  const t = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null')
  if (!t) return null
  if (t.exp > Date.now()) return t.access
  if (!t.refresh) { localStorage.removeItem(TOKEN_KEY); return null }
  try {
    const j = await tokenRequest({ grant_type: 'refresh_token', client_id: clientId, refresh_token: t.refresh })
    return storeToken({ refresh_token: t.refresh, ...j }, true).access
  } catch {
    localStorage.removeItem(TOKEN_KEY)
    return null
  }
}

async function api(path, token) {
  let res
  try {
    res = await fetch(`${API_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } })
  } catch {
    throw new Error('Viessmann-Schnittstelle nicht erreichbar (Internet oder CORS).')
  }
  const j = await res.json().catch(() => ({}))
  if (res.status === 401) { localStorage.removeItem(TOKEN_KEY); throw Object.assign(new Error('Anmeldung abgelaufen.'), { relogin: true }) }
  if (res.status === 429) throw new Error('Abruflimit von Viessmann erreicht. Bitte später noch einmal versuchen.')
  if (!res.ok) throw new Error(`Viessmann antwortet mit ${res.status}${j.message ? `: ${j.message}` : ''}`)
  return j
}

// Heizgerät (Installation, Gateway, Gerät) suchen und merken
async function findDevice(token) {
  const cached = JSON.parse(localStorage.getItem(DEVICE_KEY) || 'null')
  if (cached) return cached
  const j = await api('/equipment/installations?includeGateways=true', token)
  for (const inst of j.data || []) {
    for (const gw of inst.gateways || []) {
      const dev = (gw.devices || []).find((d) => d.deviceType === 'heating') || (gw.devices || []).find((d) => String(d.id) === '0')
      if (dev) {
        const found = { installation: inst.id, gateway: gw.serial, device: dev.id, model: dev.modelId || '' }
        localStorage.setItem(DEVICE_KEY, JSON.stringify(found))
        return found
      }
    }
  }
  throw new Error('In deinem ViCare-Konto wurde keine Heizungsanlage gefunden.')
}

// Werte abrufen. Gibt null zurück, wenn zuerst eine Anmeldung nötig ist.
export async function fetchSnapshot(clientId) {
  const token = await accessToken(clientId)
  if (!token) return null
  try {
    const d = await findDevice(token)
    const j = await api(`/features/installations/${d.installation}/gateways/${d.gateway}/devices/${d.device}/features`, token)
    const raw = flattenFeatures(j)
    return { raw, values: mapValues(raw), device: d }
  } catch (e) {
    if (e.relogin) return null
    throw e
  }
}
