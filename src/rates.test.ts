import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseRates, readRates, saveRates } from './rates'

const date = '2024-02-29'
const usd = { date, base: 'EUR', quote: 'USD', rate: 1.25 }
const gbp = { ...usd, quote: 'GBP', rate: 0.83609 }
const eur = { ...usd, quote: 'EUR', rate: 1 }
const table = { date, rates: { EUR: 1, USD: 1.25, GBP: 0.83609 } }

describe('EUR reference rates', () => {
  it('keeps the published precision and ignores unsupported currencies', () => {
    expect(parseRates([usd, eur, gbp, { ...usd, quote: 'XYZ' }])).toEqual(table)
    expect(parseRates([usd])).toEqual({ date, rates: { EUR: 1, USD: 1.25 } })
  })

  it.each(
    [
      null,
      [],
      [eur],
      [usd, null],
      [usd, usd],
      [usd, { ...eur, rate: 2 }],
      [usd, { ...gbp, date: '2024-02-28' }],
      [{ ...usd, date: '2023-02-29' }],
      [{ ...usd, date: '9999-12-31' }],
      [{ ...usd, date: '2024-02-29T00:00:00Z' }],
      [{ ...usd, base: 'GBP' }],
      [{ ...usd, quote: null }],
      [{ ...usd, rate: '1.25' }],
      [{ ...usd, rate: 0 }],
      [{ ...usd, rate: -1 }],
      [{ ...usd, rate: Infinity }],
      [{ ...usd, rate: NaN }],
    ].map((input) => ({ input })),
  )('rejects invalid or inconsistent quotes #%#', ({ input }) => {
    expect(() => parseRates(input)).toThrow()
  })
})

describe('offline rate cache', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('keeps the last valid table across reloads and out-of-order responses', () => {
    const cache = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => cache.get(key) ?? null,
      setItem: (key: string, value: string) => cache.set(key, value),
    })
    expect(readRates()).toBeUndefined()
    saveRates(table)
    expect(readRates()).toEqual(table)
    saveRates({ date: '2024-02-28', rates: { EUR: 1, USD: 1.2 } })
    saveRates({ date: '2024-03-01', rates: { EUR: 1, USD: 0 } })
    expect(readRates()).toEqual(table)
    const next = { date: '2024-03-01', rates: { EUR: 1, USD: 1.3 } }
    saveRates(next)
    expect(readRates()).toEqual(next)
  })

  it('validates stored quotes again on read', () => {
    let raw = ''
    vi.stubGlobal('localStorage', {
      getItem: () => raw,
      setItem: (_key: string, value: string) => {
        raw = value
      },
    })
    saveRates(table)
    expect(readRates()).toEqual(table)
    raw = raw.replace('1.25', '-1')
    expect(readRates()).toBeUndefined()
    raw = '{'
    expect(readRates()).toBeUndefined()
  })

  it('continues without browser storage', () => {
    const blocked = () => {
      throw new Error('Storage disabled')
    }
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
    expect(readRates()).toBeUndefined()
    expect(() => saveRates(table)).not.toThrow()
  })
})
