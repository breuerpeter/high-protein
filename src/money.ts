// ISO codes offered for new prices stay stable even when a quote is temporarily missing.
export const currencies = [
  'EUR',
  'AUD',
  'BRL',
  'CAD',
  'CHF',
  'CNY',
  'CZK',
  'DKK',
  'GBP',
  'HKD',
  'HUF',
  'IDR',
  'ILS',
  'INR',
  'ISK',
  'JPY',
  'KRW',
  'MXN',
  'MYR',
  'NOK',
  'NZD',
  'PHP',
  'PLN',
  'RON',
  'SEK',
  'SGD',
  'THB',
  'TRY',
  'USD',
  'ZAR',
] as const
export type Currency = (typeof currencies)[number]
export function isCurrency(value: unknown): value is Currency {
  return currencies.some((code) => code === value)
}

// Keep the stored unit at one hundredth even for currencies entered in whole units.
export const priceStep = (code: Currency) => (['ISK', 'JPY', 'KRW'].includes(code) ? 100 : 1)
export const places = (code: Currency) => (priceStep(code) === 100 ? 0 : 2)
export const symbol = (code: Currency) =>
  (({ EUR: '€', USD: '$', GBP: '£', JPY: '¥' }) as Partial<Record<Currency, string>>)[code] ?? code
const whole = new Intl.NumberFormat('en', { useGrouping: false, maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat('en', {
  useGrouping: false,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
export function priceText(amount: number, code: Currency) {
  return Number.isFinite(amount) ? (places(code) ? decimal : whole).format(amount) : '—'
}
export function money(amount: number, code: Currency) {
  if (!Number.isFinite(amount)) return '—'
  const prefix = symbol(code)
  return prefix + (prefix === code ? '\u00a0' : '') + priceText(amount, code)
}

export type Exchange = { currency: Currency; rates: Partial<Record<Currency, number>> }
export const euros: Exchange = { currency: 'EUR', rates: {} }

export function quote(from: Currency, fx: Exchange) {
  if (from === fx.currency) return { to: 1, from: 1 }
  const rate = (code: Currency) => (code === 'EUR' ? 1 : fx.rates[code])
  const base = rate(from)
  const target = rate(fx.currency)
  if (!base || !target) return
  return { to: target, from: base }
}
