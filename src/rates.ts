import { isCurrency, type Currency } from './money'

export type RateTable = { date: string; rates: Partial<Record<Currency, number>> }

const key = 'protein-compare:eur-rates'

// Keep a single observation date. Cross rates calculated from different days
// would give misleading ranks when one of the quotes is unavailable.
export function parseRates(input: unknown): RateTable {
  if (!Array.isArray(input)) throw new Error('Expected exchange rate rows.')
  const date = input[0]?.date
  if (
    typeof date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date ||
    Date.parse(date) > Date.now()
  )
    throw new Error('Invalid exchange rate date.')

  const rates: RateTable['rates'] = {}
  for (const row of input) {
    if (row?.base !== 'EUR' || row.date !== date || typeof row.quote !== 'string') {
      throw new Error('Inconsistent exchange rate rows.')
    }
    const { quote, rate } = row
    if (!isCurrency(quote)) continue
    if (
      Object.hasOwn(rates, quote) ||
      !Number.isFinite(rate) ||
      rate <= 0 ||
      (quote === 'EUR' && rate !== 1)
    ) {
      throw new Error('Invalid exchange rate.')
    }
    rates[quote] = rate
  }
  rates.EUR = 1
  if (Object.keys(rates).length < 2) throw new Error('No supported exchange rates.')
  return { date, rates }
}

function validateTable({ date, rates }: RateTable) {
  return parseRates(Object.entries(rates).map(([quote, rate]) => ({ date, base: 'EUR', quote, rate })))
}

export function readRates(): RateTable | undefined {
  try {
    const raw = localStorage.getItem(key)
    if (raw) return validateTable(JSON.parse(raw))
  } catch {
    // Missing or damaged public rates never prevent opening the local collection.
  }
}

export function saveRates(table: RateTable): void {
  try {
    const next = validateTable(table)
    const current = readRates()
    if (current && next.date < current.date) return
    localStorage.setItem(key, JSON.stringify(next))
  } catch {
    // The current session can still use the response when storage is disabled.
  }
}
