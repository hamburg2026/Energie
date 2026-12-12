import { createContext, useContext, useMemo } from 'react'
import { useLS, DEFAULT_SETTINGS } from './store'
import { mergedClimate } from './weather'
import { MEDIA } from './calc'

const Ctx = createContext(null)

export function DataProvider({ children }) {
  const [meters, setMeters] = useLS('meters', [])
  const [readings, setReadings] = useLS('readings', [])
  const [tariffs, setTariffs] = useLS('tariffs', [])
  const [invoices, setInvoices] = useLS('invoices', [])
  const [settingsRaw, setSettings] = useLS('settings', DEFAULT_SETTINGS)
  const [climateCache, setClimateCache] = useLS('climateCache', { months: {} })
  const settings = { ...DEFAULT_SETTINGS, ...settingsRaw }
  const climate = useMemo(() => mergedClimate(climateCache, settings), [climateCache, settings.lat, settings.lon])
  const activeMedia = useMemo(() => {
    const used = new Set([...meters.map((m) => m.medium), ...tariffs.map((t) => t.medium), ...invoices.map((i) => i.medium)])
    return Object.values(MEDIA).filter((m) => used.has(m.id))
  }, [meters, tariffs, invoices])
  const value = {
    meters, setMeters, readings, setReadings, tariffs, setTariffs, invoices, setInvoices,
    settings, setSettings, climateCache, setClimateCache, climate, activeMedia,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useData = () => useContext(Ctx)
