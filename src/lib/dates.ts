// Date and number helpers shared across views.

export const today = new Date()
export const isoToday = today.toISOString().slice(0, 10)

export function addDays(date: Date, days: number) {
  const copy = new Date(date)
  copy.setDate(copy.getDate() + days)
  return copy
}

export function daysBetween(start: string, end: string) {
  const startDate = new Date(`${start}T00:00:00`)
  const endDate = new Date(`${end}T00:00:00`)
  return Math.ceil((endDate.getTime() - startDate.getTime()) / 86400000)
}

export function formatDate(value: string | Date) {
  const date = typeof value === 'string' ? new Date(`${value}T00:00:00`) : value
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function getDaysUntil(value: string | Date) {
  const date = typeof value === 'string' ? new Date(`${value}T00:00:00`) : value
  return Math.ceil((date.getTime() - today.getTime()) / 86400000)
}


export function clampPercent(value: number) {
  return Math.max(0, Math.min(100, value))
}

