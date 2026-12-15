export function equivalent(value: number, unit?: string | null): string | null {
  if (unit === 'hp') return `${(value * 0.7457).toFixed(1)} kW`
  if (unit === 'kW') return `${(value / 0.7457).toFixed(1)} hp`
  return null
}
export function money(n: number, currency: string): string {
  try { return new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n) } catch { return `${currency} ${n}` }
}
