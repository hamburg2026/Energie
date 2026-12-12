export const fmt = (n) =>
  new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(n)

export const fmtNum = (n, decimals = 2) =>
  new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n)

export const fmtInt = (n) => (n == null || !Number.isFinite(n) ? '–' : new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(n))
export const fmtEur0 = (n) => (n == null || !Number.isFinite(n) ? '–' : new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n))
export const fmtDec = (n, d = 1) => (n == null || !Number.isFinite(n) ? '–' : fmtNum(n, d))
