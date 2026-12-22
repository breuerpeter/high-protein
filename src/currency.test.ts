import { describe, expect, it } from 'vitest'
import { delta, metrics, rank, relativeScore, threshold, verdict } from './math'
import { defaults, starters } from './model'
import { money } from './money'

const usd = { currency: 'USD' as const, rates: { USD: 1.25, GBP: 0.8 } }
const [ja] = starters
const a = { ...ja, priceCents: 160 }
const b = { ...ja, id: 'b', priceCents: 200, priceCurrency: 'USD' as const }

describe('currency comparisons', () => {
  it('displays the smallest accepted increment even when the browser defaults to whole forints or rupiah', () => {
    for (const code of ['HUF', 'IDR'] as const) {
      expect(money(0.01, code).replace(/\s/g, ' ')).toBe(code + ' 0.01')
    }
  })
  it('uses the same rate for ties, break-even, normalized cost and scores', () => {
    // EUR 1.60, GBP 1.28 and USD 2 all buy 53 g protein.
    const c = { ...a, id: 'c', priceCents: 128, priceCurrency: 'GBP' as const }
    expect(metrics(a, 25, defaults, usd).cost).toBeCloseTo(50 / 53, 10)
    expect(delta(b, c, 25, usd).cost).toBe(0)
    expect(relativeScore(a, b, defaults, usd)).toBeCloseTo(100, 10)
    expect(verdict(b, a, 25, usd)).toBe('Same cost and calories')
    for (const sort of ['cost', 'balanced'] as const) {
      expect(rank([a, c], b, sort, defaults, usd).map((x) => x.rank)).toEqual([1, 1, 1])
    }
    expect(threshold(b, c, usd)).toEqual({ max: 199, match: 200, reduction: 1 })
  })
  it('retains the fractional cent in both directions', () => {
    // EUR 1.29 costs USD 1.6125. Rounding first would lose the strict win at USD 1.61.
    const offer = { ...b, priceCents: 161 }
    expect(threshold(ja, ja, usd).reduction).toBe(0.25)
    expect(threshold(offer, ja, usd)).toEqual({ max: 161, match: null, reduction: 0 })
    expect(delta(offer, ja, 25, usd).cost).toBeLessThan(0)
    expect(rank([ja], offer, 'cost', defaults, usd).map((x) => x.rank)).toEqual([1, 2])
    expect(verdict({ ...b, priceCents: 100 }, a, 25, usd)).toBe('$0.47 cheaper · Same calories')
  })
  it('never compares raw numbers when conversion is unavailable', () => {
    const offline = { ...usd, rates: {} }
    expect(metrics(a, 25, defaults, offline).cost).toBeNaN()
    expect(metrics(b, 25, defaults, offline).cost).toBeCloseTo(50 / 53, 10)
    expect(threshold(b, a, offline).max).toBeNaN()
    expect(rank([a], b, 'cost', defaults, offline)).toEqual([])
    expect(rank([a], b, 'calories', defaults, offline)).toHaveLength(2)
    expect(rank([a], b, 'balanced', { ...defaults, price: 0 }, offline)).toHaveLength(2)
  })
})
