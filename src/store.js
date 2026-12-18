import { useState, useCallback } from 'react'
import { lsGet } from './lsGet'

export const KEYS = ['meters', 'readings', 'tariffs', 'invoices', 'boilerLogs', 'settings', 'climateCache']
export const DEFAULT_SETTINGS = { locationName: 'Hamburg-Fuhlsbüttel', lat: 53.6332, lon: 9.9881, threshold: 150 }

export function useLS(key, init) {
  const [value, setValue] = useState(() => lsGet(key, init))
  const set = useCallback((next) => {
    setValue((prev) => {
      const v = typeof next === 'function' ? next(prev) : next
      localStorage.setItem(key, JSON.stringify(v))
      return v
    })
  }, [key])
  return [value, set]
}

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2))
