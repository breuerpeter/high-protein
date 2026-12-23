import { describe, expect, it } from 'vitest'
import { movePrice, tickOffset } from './ruler'

describe('offer price ruler', () => {
  it('moves from the 450 g Skyr price to its last winning cent and one beyond', () => {
    // At 396 px wide, each of the 44 intervals covers nine CSS pixels.
    expect(movePrice(110, tickOffset(90, 396), 'EUR')).toBe(120)
    expect(movePrice(110, tickOffset(99, 396), 'EUR')).toBe(121)
    expect(movePrice(110, tickOffset(-99, 396), 'EUR')).toBe(99)
  })

  it('uses the same whole-pixel spacing as Vernier on a 320 px screen', () => {
    // At 320 px the draft uses 7 px ticks. Twenty ticks left from €1.10 is €1.30.
    expect(movePrice(110, tickOffset(140, 320), 'EUR')).toBe(130)
  })

  it('snaps symmetrically at the midpoint and ignores sub-tick jitter', () => {
    expect(tickOffset(5, 440)).toBe(1)
    expect(tickOffset(-5, 440)).toBe(-1)
    expect(tickOffset(4, 440)).toBe(0)
    expect(tickOffset(-4, 440)).toBe(0)
    expect(tickOffset(80, 320)).toBe(11)
  })

  it.each(['JPY', 'KRW', 'ISK'] as const)('moves by one whole %s per tick', (currency) => {
    expect(movePrice(15000, 1, currency)).toBe(15100)
    expect(movePrice(15000, -10, currency)).toBe(14000)
    expect(movePrice(500, -10, currency)).toBe(100)
  })

  it('clamps at the smallest positive increment and the largest safe stored price', () => {
    expect(movePrice(2, -10, 'USD')).toBe(1)
    expect(movePrice(9007199254740990, 10, 'EUR')).toBe(9007199254740991)
    expect(movePrice(9007199254740900, 10, 'JPY')).toBe(9007199254740900)
  })
})
