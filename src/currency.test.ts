import { describe, expect, it } from 'vitest'
import { delta, metrics, rank, relativeScore, threshold, verdict } from './math'
import { starters } from './test-products'
import { defaults } from './model'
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
    expect(verdict(b, a, 25, usd).summary).toBe('Same cost · Same calories')
    for (const sort of ['cost', 'balanced'] as const) {
      expect(rank([a, c], b, sort, defaults, usd).map((x) => x.rank)).toEqual([1, 1, 1])
    }
    expect(threshold(b, c, usd)).toEqual({ max: 200, match: 200, reduction: 0 })
  })
  it('uses exact exchange rates and floors only the final break-even pack price', () => {
    // €1.29 × 1.25 = 161.25 US cents. The converted price itself is exactly at parity.
    const offer = { ...b, priceCents: 161 }
    expect(threshold(ja, ja, usd)).toEqual({ max: 161, match: null, reduction: 0 })
    expect(threshold(offer, ja, usd)).toEqual({ max: 161, match: null, reduction: 0 })
    // Four packs' worth of protein would cost $6.45 exactly, not $6.44.
    expect(threshold({ ...offer, grams: 2000 }, ja, usd)).toEqual({ max: 645, match: 645, reduction: 0 })
    // €1.30 × 1.25 = 162.5 cents. Moving to $1.61 costs 1.5 cents less.
    expect(threshold({ ...ja, priceCents: 130 }, ja, usd).reduction).toBe(1.5)
    expect(delta(offer, ja, 25, usd).cost).toBe(0)
    expect(delta({ ...offer, priceCents: 159 }, ja, 25, usd).cost).toBeLessThanOrEqual(-0.01)
    expect(rank([ja], offer, 'cost', defaults, usd).map((x) => x.rank)).toEqual([1, 1])
    expect(verdict({ ...b, priceCents: 100 }, a, 25, usd).summary).toBe('$0.47 cheaper · Same calories')
  })
  it('uses a whole yen as the increment when prices are entered and displayed in yen', () => {
    const jpy = { currency: 'JPY' as const, rates: {} }
    const ref = { ...ja, priceCurrency: 'JPY' as const, priceCents: 20000, grams: 500, protein: 10 }
    const trial = { ...ref, id: 'trial', priceCents: 19900 }
    expect(threshold(trial, ref, jpy)).toEqual({ max: 20000, match: 20000, reduction: 0 })
    // 500 g against 600 g at ¥200 gives ¥166.666… before rounding.
    expect(threshold(trial, { ...ref, grams: 600 }, jpy)).toEqual({
      max: 16600,
      match: null,
      reduction: 3300,
    })
    expect(verdict(trial, ref, 25, jpy).summary).toBe('Same cost · Same calories')
    expect(verdict(trial, ref, 50, jpy).summary).toBe('¥1 cheaper · Same calories')
    expect(rank([ref], trial, 'cost', defaults, jpy, 25).map((row) => row.rank)).toEqual([1, 1])
    expect(rank([ref], trial, 'cost', defaults, jpy, 50).map((row) => row.rank)).toEqual([1, 2])
  })
  it('never compares raw numbers when conversion is unavailable', () => {
    const offline = { ...usd, rates: {} }
    expect(metrics(a, 25, defaults, offline).cost).toBeNaN()
    expect(metrics(b, 25, defaults, offline).cost).toBeCloseTo(50 / 53, 10)
    expect(threshold(b, a, offline).max).toBeNaN()
    expect(rank([a], b, 'cost', defaults, offline)).toEqual([{ product: b, rank: 1 }])
    expect(rank([a], b, 'calories', defaults, offline)).toHaveLength(2)
    expect(rank([a], b, 'balanced', { ...defaults, price: 0 }, offline)).toHaveLength(2)
  })
})
