import { describe, expect, it } from 'vitest'
import { blank, defaults, fresh, other } from './model'
import { metrics, threshold, verdict, rank } from './math'
import { validate } from './storage'
import { gramsFor } from './label'
import { readTrip } from './trip'

const bar = {
  ...blank(),
  category: other.id,
  basis: 'as sold',
  name: 'Bar',
  servings: 1,
  protein: 20,
  priceCents: 119,
}
const yogurt = {
  ...blank(),
  category: 0,
  basis: 'as sold',
  name: 'Greek yogurt',
  grams: 500,
  protein: 10,
  kcal: 60,
  priceCents: 300,
}
describe('shelf labels', () => {
  it('uses the entire package without inventing mass or calories', () => {
    for (const product of [
      bar,
      { ...bar, servings: 2, protein: 10 },
      { ...bar, servings: undefined, grams: 50, protein: 40 },
    ]) {
      const m = metrics(product, 25, defaults)
      expect(m.packProtein).toBe(20)
      expect(m.cost).toBe(1.4875)
      expect(m.calories).toBeNaN()
      expect(m.utility).toBeNaN()
      expect(m.foodGrams).toEqual(product.grams ? 62.5 : NaN)
      expect(verdict(product, yogurt, 25).headline).toContain('cheaper')
      expect(verdict({ ...product, priceCents: 120 }, yogurt, 25).headline).toBe('Same cost')
      expect(threshold({ ...product, priceCents: 0 }, yogurt).max).toBe(120)
      expect(threshold(yogurt, product).max).toBe(297)
    }
    expect(rank([bar, yogurt], null, 'calories', defaults)).toEqual([{ product: yogurt, rank: 1 }])
    expect(metrics({ ...bar, kcal: 200, grams: 50 }, 25, defaults)).toMatchObject({
      foodGrams: 62.5,
      calories: 250,
    })
  })
  it('stores the actual nutrition unit and validates optional data', () => {
    const saved = { ...fresh(), products: [bar] }
    expect(() => validate(saved)).not.toThrow()
    for (const patch of [
      { servings: 0 },
      { servings: -1 },
      { servings: '3' },
      { servings: 2, grams: 25 },
      { kcal: -1 },
    ]) {
      expect(() => validate({ ...saved, products: [{ ...bar, ...patch }] })).toThrow()
    }
    expect(gramsFor(1, 'lb')).toBe(453.59237)
    expect(gramsFor(1, 'oz')).toBe(28.349523125)
    expect(gramsFor(8, 'oz')).toBe(gramsFor(0.5, 'lb'))
  })
  it('expires only on a future launch after 24 h, with safe recovery from broken data', () => {
    const now = 1000000000
    const saved = JSON.stringify({ updated: now, items: [{ p: bar }] })
    expect(readTrip(saved, now + 86399999).items).toEqual([{ p: bar }])
    expect(readTrip(saved, now + 86400000).items).toEqual([])
    const interrupted = JSON.stringify({ updated: now, items: [], first: bar.id, fallback: 'manual' })
    expect(readTrip(interrupted, now)).toMatchObject({ first: bar.id, fallback: 'manual' })
    expect(readTrip(interrupted, now + 86400000)).toEqual({ items: [] })
    for (const invalid of ['{', 'null', JSON.stringify({ updated: now, items: [{}] })])
      expect(readTrip(invalid, now).items).toEqual([])
  })
})
