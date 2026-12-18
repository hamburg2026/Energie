import { createContext, useContext, useMemo, useState, useCallback } from 'react'
import { useLS, DEFAULT_SETTINGS } from './store'
import { lsGet } from './lsGet'
import { mergedClimate } from './weather'
import { MEDIA } from './calc'
import { stampChanges } from './sync'

const Ctx = createContext(null)

function touch() { localStorage.setItem('localModifiedAt', JSON.stringify(Date.now())) }

// Liste mit Änderungsstempeln und Löschvermerken für den Abgleich zwischen Geräten.
function useCollection(key) {
  const [value, setValue] = useState(() => lsGet(key, []))
  const set = useCallback((next) => {
    setValue((prev) => {
      const v = typeof next === 'function' ? next(prev) : next
      const { stamped, removed, changed } = stampChanges(prev, v)
      if (!changed) return prev
      localStorage.setItem(key, JSON.stringify(stamped))
      if (removed.length) {
        const now = Date.now()
        const ts = lsGet('tombstones', [])
        localStorage.setItem('tombstones', JSON.stringify([...ts, ...removed.map((id) => ({ coll: key, id, at: now }))]))
      }
      touch()
      return stamped
    })
  }, [key])
  return [value, set]
}

export function DataProvider({ children }) {
  const [meters, setMeters] = useCollection('meters')
  const [readings, setReadings] = useCollection('readings')
  const [tariffs, setTariffs] = useCollection('tariffs')
  const [invoices, setInvoices] = useCollection('invoices')
  const [boilerLogs, setBoilerLogs] = useCollection('boilerLogs')
  const [settingsRaw, setSettingsRaw] = useLS('settings', DEFAULT_SETTINGS)
  const [climateCache, setClimateCacheRaw] = useLS('climateCache', { months: {} })
  const [dailyWeather, setDailyWeatherRaw] = useLS('dailyWeather', { months: {} })
  // Tageswerte mehrerer Ansichten zusammenführen statt sich gegenseitig zu überschreiben
  const mergeDaily = useCallback((store) => setDailyWeatherRaw((prev) => (prev?.loc === store.loc ? { ...store, months: { ...prev.months, ...store.months } } : store)), [setDailyWeatherRaw])
  const settings = { ...DEFAULT_SETTINGS, ...settingsRaw }
  const setSettings = useCallback((s) => { setSettingsRaw({ ...s, updatedAt: Date.now() }); touch() }, [setSettingsRaw])
  const setClimateCache = useCallback((c) => setClimateCacheRaw({ ...c, updatedAt: Date.now() }), [setClimateCacheRaw])
  const climate = useMemo(() => mergedClimate(climateCache, settings), [climateCache, settings.lat, settings.lon])
  const activeMedia = useMemo(() => {
    const used = new Set([...meters.map((m) => m.medium), ...tariffs.map((t) => t.medium), ...invoices.map((i) => i.medium)])
    return Object.values(MEDIA).filter((m) => used.has(m.id))
  }, [meters, tariffs, invoices])
  const value = {
    meters, setMeters, readings, setReadings, tariffs, setTariffs, invoices, setInvoices, boilerLogs, setBoilerLogs,
    settings, setSettings, climateCache, setClimateCache, climate, activeMedia, dailyWeather, mergeDaily,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useData = () => useContext(Ctx)
