const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

const inrPreciseFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
})

/**
 * Format a numeric value in Indian Rupees (e.g., ₹1,25,000).
 */
export function formatINR(value, { compact = false, precise = false } = {}) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—'
  }
  const num = Number(value)

  if (compact) {
    const abs = Math.abs(num)
    const sign = num < 0 ? '-' : ''
    if (abs >= 1e7) {
      return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`
    }
    if (abs >= 1e5) {
      return `${sign}₹${(abs / 1e5).toFixed(2)} L`
    }
    if (abs >= 1e3) {
      return `${sign}₹${(abs / 1e3).toFixed(1)} K`
    }
  }

  return precise ? inrPreciseFormatter.format(num) : inrFormatter.format(num)
}

/**
 * Format an ISO or parseable date string for Indian locale display.
 */
export function formatDateIN(dateInput) {
  if (!dateInput) return '—'
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput)
  if (Number.isNaN(date.getTime())) return String(dateInput)
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}
