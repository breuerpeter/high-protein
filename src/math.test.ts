import { describe, expect, it } from 'vitest'
import { starters, type Product } from './model'
import { money } from './money'
import {
  costChangePercent,
  delta,
  energyGap,
  metrics,
  moneyGap,
  parsePrice,
  percent,
  rank,
  relativeScore,
  threshold,
  verdict,
} from './math'

const weights = { price: 40, calories: 40, quality: 20 }
const euro = (n: number) => money(n, 'EUR')
const [usual, arla, creamy, quark] = starters
const saved = [usual, creamy, quark]
const offer = (priceCents: number) => ({ ...arla, priceCents })
const calculate = (p: Product, target = 25) => metrics(p, target, weights)

describe('price entry and display', () => {
  it.each([
    ['1', 100],
    [' 1.10 ', 110],
    ['1,10', 110],
    ['1,1', 110],
    ['19.99', 1999],
    ['0,01', 1],
    ['000.09', 9],
    ['4.35', 435],
  ] as const)('reads %s in cents', (text, cents) => {
    expect(parsePrice(text)).toBe(cents)
  })

  it('rejects invalid, unfinished and unsafe amounts', () => {
    for (const raw of [
      '',
      ' ',
      '0',
      '00.00',
      '0,0',
      '-1',
      '+1',
      '1,',
      '1.',
      '.',
      '1.001',
      '1,1,1',
      '1.1,2',
      '1e2',
      '1 2',
      '€1',
      'Infinity',
      'NaN',
      '90071992547409.92',
    ]) {
      expect(parsePrice(raw), raw).toBeNull()
    }
  })

  it('rounds half cents for display, preserving tiny gaps', () => {
    expect(euro(1.005)).toBe('€1.01')
    expect(euro(1.00499)).toBe('€1.00')
    expect(moneyGap(-0.00999)).toBe('less than €0.01')
    expect(moneyGap(0.01)).toBe('€0.01')
    expect(moneyGap(0)).toBe('€0.00')
    expect(energyGap(-0.99999)).toBe('less than 1 kcal')
    expect(energyGap(1)).toBe('1 kcal')
  })
})

it('measures the signed change in cost for equal protein before rounding or ranking', () => {
  // €1.10 for 49.5 g protein versus €1.29 for 53 g.
  expect(costChangePercent(offer(110), usual)).toBeCloseTo(-8.7, 1)
  expect(costChangePercent(offer(120), usual)).toBeLessThan(0)
  expect(costChangePercent(offer(121), usual)).toBeGreaterThan(0)
  expect(costChangePercent(usual, usual)).toBe(0)
  expect(costChangePercent(offer(110), quark)).toBeGreaterThan(0)
  expect(costChangePercent(offer(0), usual)).toBeNaN()
  expect(costChangePercent(offer(110), { ...usual, priceCurrency: 'USD' })).toBeNaN()
})

describe('opening collection, unmodified starter data', () => {
  it.each([
    [199, '€1.01', 2, 3, '84.1'],
    [110, '€0.56', 1, 2, '106.6'],
    [99, '€0.50', 1, 1, '111.2'],
  ] as const)('checks a %i-cent Arla offer', (price, cost, category, overall, index) => {
    const candidate = offer(price)
    const m = calculate(candidate)
    expect(euro(m.cost)).toBe(cost)
    expect(Math.round(m.calories)).toBe(143)
    expect(Math.round(m.foodGrams)).toBe(227)
    expect(relativeScore(candidate, usual, weights).toFixed(1)).toBe(index)
    const scopes = [saved.filter((p) => p.category === candidate.category), saved]
    for (const [i, peers] of scopes.entries()) {
      for (const sort of ['cost', 'calories'] as const) {
        const rows = rank(peers, candidate, sort, weights)
        expect(rows).toHaveLength(i + 3)
        expect(rows.find((row) => row.product.id === candidate.id)?.rank).toBe(
          sort === 'calories' ? 1 : [category, overall][i],
        )
      }
    }
    expect(saved.map((p) => threshold(candidate, p).max)).toEqual([120, 256, 99])
  })

  it('computes absolute and percentage differences before rounding', () => {
    const d = delta(offer(110), usual, 25)
    expect(d.cost).toBeCloseTo((1.1 * 25) / 49.5 - (1.29 * 25) / 53, 12)
    expect(d.calories).toBeCloseTo(25 * (63 / 11 - 65 / 10.6), 12)
    expect(d.foodGrams).toBeCloseTo(2500 / 11 - 2500 / 10.6, 12)
    expect(percent(d.cost, calculate(usual).cost).toFixed(1)).toBe('-8.7')
    expect(verdict(offer(110), usual, 25)).toBe('€0.05 cheaper · 10 fewer kcal')
    expect(euro(calculate(quark).cost)).toBe('€0.50')
    const tiny = delta(offer(99), quark, 25).cost
    expect(tiny).toBeLessThan(0)
    expect(moneyGap(tiny)).toBe('less than €0.01')
  })

  it('retains the old price when replacing a saved entry in the ranking', () => {
    const sale = { ...usual, priceCents: 99 }
    const rows = rank(saved, sale, 'cost', weights)
    expect(rows).toHaveLength(3)
    expect(rows[0]).toEqual({ product: sale, rank: 1 })
    expect(usual.priceCents).toBe(129)
    expect(delta(sale, usual, 25).cost).toBeCloseTo((-0.3 * 25) / 53)
    expect(threshold(sale, usual)).toMatchObject({ match: 129, max: 128, reduction: 0 })
  })

  it('checks a different category with no saved category peer', () => {
    const refs = [usual, quark, starters[17]]
    const whey = { ...starters[10], grams: 1000, protein: 80, kcal: 372 }
    for (const [priceCents, cost, position] of [
      [2500, '€0.78', 3],
      [1875, '€0.59', 2],
      [1500, '€0.47', 1],
    ] as const) {
      const item = { ...whey, priceCents }
      expect(euro(calculate(item).cost)).toBe(cost)
      const rows = rank(refs, item, 'cost', weights)
      expect(rows).toHaveLength(4)
      expect(rows.find((row) => row.product.id === item.id)?.rank).toBe(position)
      expect(refs.map((p) => threshold(item, p).max)).toEqual([1947, 1613, 3936])
    }
  })
})

describe('normalization and balanced ranking', () => {
  it('scales only target metrics when the amount of protein doubles', () => {
    const p = offer(110)
    const small = calculate(p)
    const large = calculate(p, 50)
    expect(small.packProtein).toBe(49.5)
    expect(calculate(usual).packProtein).toBe(53)
    expect(calculate(starters[23]).packProtein).toBe(39)
    expect(small.x).toBeCloseTo(45)
    expect(small.y).toBeCloseTo(1100 / 63)
    expect(small.leucineGrams).toBeCloseTo(2.4)
    for (const key of ['cost', 'calories', 'foodGrams', 'leucineGrams'] as const) {
      expect(large[key]).toBeCloseTo(2 * small[key], 12)
    }
    for (const key of ['packProtein', 'x', 'y', 'q', 'utility'] as const) {
      expect(large[key]).toBe(small[key])
    }
  })

  it('uses the geometric mean, normalizes weights and rejects invalid weights', () => {
    const item = {
      ...usual,
      grams: 100,
      protein: 10,
      priceCents: 250,
      kcal: 125,
      diaas: 144,
      diaasConfidence: 50,
    }
    const expected = 4 ** 0.4 * 8 ** 0.4 * 1.2 ** 0.2
    expect(calculate(item).utility).toBeCloseTo(expected, 12)
    expect(metrics(item, 25, { price: 2, calories: 2, quality: 1 }).utility).toBeCloseTo(expected, 12)
    expect(metrics(item, 25, { price: 100, calories: 0, quality: 0 }).utility).toBe(4)
    for (const w of [
      { price: 0, calories: 0, quality: 0 },
      { ...weights, quality: -1 },
      { ...weights, calories: Infinity },
      { ...weights, price: 101 },
    ]) {
      expect(metrics(item, 25, w).utility).toBeNaN()
      expect(rank(saved, item, 'balanced', w)).toEqual([])
    }
  })

  it.each([
    [144, 50, 120],
    [64, 50, 80],
    [64, 0, 100],
    [144, 100, 144],
    [null, 100, 100],
    [64, null, 100],
  ] as const)('adjusts DIAAS %s at confidence %s', (diaas, diaasConfidence, expected) => {
    expect(100 * calculate({ ...usual, diaas, diaasConfidence }).q).toBeCloseTo(expected, 12)
  })

  it('uses the entire collection for utility order and ignores secondary nutrients', () => {
    const p = offer(110)
    const ids = (item: Product) => rank(saved, item, 'balanced', weights).map((r) => r.product.id)
    expect(ids(p)).toEqual([quark.id, p.id, usual.id, creamy.id])
    expect(ids({ ...p, leucineMgPerG: 1000, salt: 3, fiber: 20 })).toEqual(ids(p))
    expect(calculate({ ...p, leucineMgPerG: null }).leucineGrams).toBeNaN()
    expect(calculate({ ...p, leucineMgPerG: 0 }).leucineGrams).toBe(0)
  })

  it('computes only metrics with all required inputs', () => {
    const blank = offer(0)
    const m = calculate(blank)
    expect(m.cost).toBeNaN()
    expect(m.x).toBeNaN()
    expect(m.utility).toBeNaN()
    expect(m.calories).toBeCloseTo((63 * 25) / 11)
    expect(m.foodGrams).toBeCloseTo(2500 / 11)
    expect(rank(saved, blank, 'calories', weights)).toHaveLength(4)
    expect(rank(saved, blank, 'cost', weights)).toEqual([])
    expect(metrics(blank, 25, { price: 0, calories: 1, quality: 0 }).utility).toBe(m.y)
    expect(threshold(blank, usual)).toMatchObject({ max: 120, match: null, reduction: NaN })
    expect(verdict(blank, usual, 25)).toBe('10 fewer kcal')
    for (const kcal of [0, -1, 1001, NaN, Infinity]) {
      expect(calculate({ ...arla, kcal }).calories).toBeNaN()
      expect(calculate({ ...arla, kcal }).cost).toBeCloseTo((1.99 * 25) / 49.5)
      expect(verdict({ ...offer(110), kcal }, usual, 25)).toBe('€0.05 cheaper')
    }
    for (const protein of [0, -1, 101, NaN, Infinity]) {
      const invalid = { ...arla, protein }
      expect(calculate(invalid).cost).toBeNaN()
      expect(calculate(invalid).calories).toBeNaN()
      expect(threshold(invalid, usual).max).toBeNaN()
    }
    expect(calculate({ ...arla, grams: 0 }).cost).toBeNaN()
    expect(calculate({ ...arla, priceCents: 123.4 }).cost).toBeNaN()
  })
})

describe('parity, exact ties and competition ranking', () => {
  it('distinguishes a match, a win, and a required reduction', () => {
    expect(threshold(offer(120), usual)).toMatchObject({ max: 120, match: null, reduction: 0 })
    expect(threshold(offer(121), usual)).toMatchObject({ max: 120, match: null, reduction: 1 })
    expect(threshold(offer(110), quark).reduction).toBe(11)
    expect(threshold(usual, usual)).toMatchObject({ max: 128, match: 129, reduction: 1 })
    expect(delta(offer(120), usual, 25).cost).toBeLessThan(0)
    expect(delta(offer(121), usual, 25).cost).toBeGreaterThan(0)
    expect(threshold(offer(99), { ...usual, priceCents: 1 })).toMatchObject({
      max: 0,
      match: null,
      reduction: NaN,
    })
  })

  it('treats equivalent decimal ratios as exact ties, sorted by ID', () => {
    // Decimal arithmetic gives 4.1 × 30 = 12.3 × 10 and 41 ÷ 4.1 = 123 ÷ 12.3.
    const a = { ...usual, id: 'a', protein: 4.1, grams: 30, kcal: 41 }
    const b = { ...usual, id: 'b', protein: 12.3, grams: 10, kcal: 123 }
    const c = { ...a, id: 'c', priceCents: 130, kcal: 42 }
    expect(threshold(a, b)).toMatchObject({ max: 128, match: 129 })
    expect(verdict(a, b, 25)).toBe('Same cost and calories')
    for (const sort of ['cost', 'calories', 'balanced'] as const) {
      const expected = [
        { product: a, rank: 1 },
        { product: b, rank: 1 },
        { product: c, rank: 3 },
      ]
      expect(rank([b, c], a, sort, weights)).toEqual(expected)
      expect(rank([c, a, b], null, sort, weights)).toEqual(expected)
    }
  })

  it('applies tolerance only to balanced scores', () => {
    const a = { ...usual, id: 'a', grams: 100 }
    const b = { ...a, id: 'b', grams: 100.00000000001 }
    expect(rank([a, b], null, 'cost', weights).map((r) => r.rank)).toEqual([1, 2])
    expect(rank([a, b], null, 'balanced', weights).map((r) => r.rank)).toEqual([1, 1])
  })
})

describe('verdict wording and precision', () => {
  // At this protein density, one pack supplies exactly the comparison target.
  const ref = { ...usual, grams: 100, protein: 25, kcal: 100, priceCents: 100 }
  it.each([
    [95, 90, '€0.05 cheaper · 10 fewer kcal'],
    [76, 138, 'Save €0.24 for 38 extra kcal'],
    [117, 63, 'Pay €0.17 more for 37 fewer kcal'],
    [108, 112, '€0.08 more · 12 extra kcal'],
    [100, 100, 'Same cost and calories'],
    [100, 100.999, 'Similar value'],
    [100, 101, 'Same cost · 1 extra kcal'],
    [99, 100, '€0.01 cheaper · Same calories'],
    [101, 100.1, '€0.01 more · less than 1 kcal extra'],
  ] as const)('compares %i cents at %s kcal', (priceCents, kcal, expected) => {
    expect(verdict({ ...ref, priceCents, kcal }, ref, 25)).toBe(expected)
  })

  it('retains the direction of sub-cent differences', () => {
    const item = { ...ref, grams: 101, kcal: 100.9 }
    expect(verdict(item, ref, 25)).toBe('Similar value')
    expect(verdict({ ...item, kcal: 98 }, ref, 25)).toBe('less than €0.01 cheaper · 2 fewer kcal')
  })
})

it('suppresses invalid target-based results but retains pack and efficiency metrics', () => {
  for (const target of [0, -25, NaN, Infinity]) {
    const m = calculate(usual, target)
    expect(m.cost).toBeNaN()
    expect(m.calories).toBeNaN()
    expect(m.foodGrams).toBeNaN()
    expect(m.leucineGrams).toBeNaN()
    expect(m.packProtein).toBe(53)
    expect(m.x).toBeCloseTo(53 / 1.29)
    expect(verdict(arla, usual, target)).toBe('')
  }
})
