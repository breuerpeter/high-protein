import { afterEach, describe, expect, it, vi } from 'vitest'

async function localMoney(language: string) {
  vi.stubGlobal('navigator', { language, languages: [language, 'en-US'] })
  vi.resetModules()
  return import('./money')
}
afterEach(() => vi.unstubAllGlobals())

describe('first-run currency', () => {
  it.each([
    ['de-CH', 'CHF'],
    ['fr-CA', 'CAD'],
    ['en-NZ', 'NZD'],
    ['de-DE', 'EUR'],
    ['en-IE', 'EUR'],
    ['bg-BG', 'EUR'],
    ['en-GB', 'GBP'],
    ['en-US', 'USD'],
    ['ja-JP', 'JPY'],
    ['zh-Hant-HK', 'HKD'],
    ['en', undefined],
    ['de', undefined],
    ['es-419', undefined],
    ['es-AR', undefined],
  ])('uses the explicit primary region of %s, or waits for a choice', async (language, expected) => {
    const { suggestedCurrency } = await localMoney(language)
    expect(suggestedCurrency()).toBe(expected)
  })

  it('uses the locale decimal separator independently of the selected currency', async () => {
    const { priceText, money, decimalText } = await localMoney('fr-CA')
    expect(priceText(1234.5, 'CAD')).toBe('1234,50')
    expect(money(1.2, 'EUR')).toBe('€1,20')
    expect(priceText(1234, 'JPY')).toBe('1234')
    expect(decimalText(1234.0567)).toBe('1234,0567')
    expect(decimalText(1.2, 2)).toBe('1,20')
    expect(decimalText(0)).toBe('0')
    expect(decimalText(NaN)).toBe('—')
  })

  it('preserves every digit at the top end of the price ruler', async () => {
    const { priceFromCents, moneyFromCents } = await localMoney('de-DE')
    expect(priceFromCents(Number.MAX_SAFE_INTEGER, 'EUR')).toBe('90071992547409,91')
    expect(moneyFromCents(Number.MAX_SAFE_INTEGER, 'EUR')).toBe('€90071992547409,91')
    expect(priceFromCents(9007199254740900, 'JPY')).toBe('90071992547409')
    expect(priceFromCents(1, 'EUR')).toBe('0,01')
  })

  it('keeps prices editable using plain digits without group separators', async () => {
    const { priceText } = await localMoney('ar-EG')
    expect(priceText(1234.5, 'USD')).toBe('1234.50')
  })
})
