import { browserLocale } from './locale'

// Supported quotes stay stable during provider outages. Suggest only a region's usual currency.
// https://unicode.org/cldr/charts/latest/supplemental/detailed_territory_currency_information.html
const regions = {
  EUR: 'AD AT AX BE BG BL CY DE EA EE ES FI FR GF GP GR HR IC IE IT LT LU LV MC ME MF MQ MT NL PM PT RE SI SK SM TF VA XK YT',
  AUD: 'AU CC CX HM KI NF NR TV',
  BRL: 'BR',
  CAD: 'CA',
  CHF: 'CH LI',
  CNY: 'CN',
  CZK: 'CZ',
  DKK: 'DK FO GL',
  GBP: 'GB GG GS IM JE TA',
  HKD: 'HK',
  HUF: 'HU',
  IDR: 'ID',
  ILS: 'IL PS',
  INR: 'IN',
  ISK: 'IS',
  JPY: 'JP',
  KRW: 'KR',
  MXN: 'MX',
  MYR: 'MY',
  NOK: 'BV NO SJ',
  NZD: 'CK NU NZ PN TK',
  PHP: 'PH',
  PLN: 'PL',
  RON: 'RO',
  SEK: 'SE',
  SGD: 'SG',
  THB: 'TH',
  TRY: 'TR',
  USD: 'AS BQ DG EC FM GU IO MH MP PR PW SV TC TL UM US VG VI',
  ZAR: 'ZA',
}
export type Currency = keyof typeof regions
export const currencies = Object.keys(regions) as Currency[]
export function suggestedCurrency(): Currency | undefined {
  const { region } = browserLocale()
  if (!region) return
  return currencies.find((code) => regions[code].split(' ').includes(region))
}
export function isCurrency(value: unknown): value is Currency {
  return currencies.some((code) => code === value)
}

// Keep the stored unit at one hundredth even for currencies entered in whole units.
export const priceStep = (code: Currency) => (['ISK', 'JPY', 'KRW'].includes(code) ? 100 : 1)
export const places = (code: Currency) => (priceStep(code) === 100 ? 0 : 2)
export const symbol = (code: Currency) =>
  (({ EUR: '€', USD: '$', GBP: '£', JPY: '¥' }) as Partial<Record<Currency, string>>)[code] ?? code
// Display ungrouped Latin digits so every formatted value can go back into the input.
const { locale } = browserLocale()
const options = { useGrouping: false, numberingSystem: 'latn' } as const
const plain = new Intl.NumberFormat(locale, { ...options, maximumSignificantDigits: 17 })
const fixed = new Map<number, Intl.NumberFormat>()
export function decimalText(value: number, digits?: number) {
  if (!Number.isFinite(value)) return '—'
  if (digits === undefined) return plain.format(value)
  let format = fixed.get(digits)
  if (!format) {
    format = new Intl.NumberFormat(locale, {
      ...options,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    })
    fixed.set(digits, format)
  }
  return format.format(value)
}
export function priceText(amount: number, code: Currency) {
  return decimalText(amount, places(code))
}
// Dividing a large integer by 100 first can drop the last cent on a ruler tick.
const separator = plain.formatToParts(0.1).find((part) => part.type === 'decimal')?.value ?? '.'
export function priceFromCents(cents: number, code: Currency) {
  if (!Number.isSafeInteger(cents) || cents < 0 || cents % priceStep(code)) return '—'
  const digits = String(cents).padStart(3, '0')
  return digits.slice(0, -2) + (places(code) ? separator + digits.slice(-2) : '')
}
function withCurrency(text: string, code: Currency) {
  if (text === '—') return text
  const prefix = symbol(code)
  return prefix + (prefix === code ? '\u00a0' : '') + text
}
export function money(amount: number, code: Currency) {
  return withCurrency(priceText(amount, code), code)
}
export function moneyFromCents(cents: number, code: Currency) {
  return withCurrency(priceFromCents(cents, code), code)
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
