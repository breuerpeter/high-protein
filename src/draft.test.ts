import { describe, expect, it } from 'vitest'
import { fresh, starters } from './model'
import {
  start,
  save,
  changeCategory,
  findMatch,
  visibleProducts,
  readNumber,
  exampleOffer,
  exampleComparison,
  selectCategory,
  cancelCategory,
} from './draft'
const [a, b] = starters
const empty = fresh()
const now = '2026-03-19T13:02:06.815Z'
const usual = { ...a, id: crypto.randomUUID(), priceConfirmedAt: now, barcode: '012345678905' }
const data = { ...empty, products: [usual], preferred: { 0: usual.id } }
describe('draft safety', () => {
  it('only seeds the labeled demo with an explicit comparison', () => {
    const demo = exampleOffer()
    expect(demo).toMatchObject({ example: true, peer: 'p01', price: '1.10' })
    expect(exampleComparison(empty).products.find((p) => p.id === demo.peer)?.name).toBe('ja! Skyr Natur')
    expect(start(b).peer).toBeUndefined()
    expect(start(usual).peer).toBeUndefined()
  })
  it('keeps a selected peer through category edits, including canceling a new category', () => {
    const draft = { ...start(b), peer: usual.id }
    const changed = selectCategory(draft, data.categories[1])
    expect(changed.peer).toBe(usual.id)
    const custom = selectCategory(changed, { ...data.categories[1], id: 21, name: 'Dessert' }, true)
    expect(custom.peer).toBe(usual.id)
    const cleared = { ...custom, peer: undefined }
    expect(cancelCategory(cleared).peer).toBeUndefined()
  })
  it('keeps amount and currency paired across price, label and preference changes', () => {
    const p = { ...usual, priceCurrency: 'USD' as const, priceCents: 205 }
    for (const action of ['label', 'prefer'] as const) {
      expect(save(data, p, action).products[0]).toMatchObject({
        priceCurrency: 'EUR',
        priceCents: 129,
        priceConfirmedAt: now,
      })
    }
    expect(save(data, p, 'price').products[0]).toMatchObject({ priceCurrency: 'USD', priceCents: 205 })
  })
  it('starts blank for examples and does not leak offers through a preference or correction', () => {
    expect(start(b).price).toBe('')
    const d = start(usual)
    expect(d.price).toBe('1.29')
    const p = { ...d.p, priceCents: 99, protein: 10 }
    expect(save(data, p, 'prefer').products[0]).toEqual(usual)
    expect(save(data, p, 'label').products[0]).toEqual({ ...usual, protein: 10 })
    expect(save(data, p, 'price').products[0]).toEqual({
      ...usual,
      priceCents: 99,
      priceConfirmedAt: expect.any(String),
    })
    expect(usual.priceCents).toBe(129)
  })
  it('replaces a pointer atomically and clears it on a move', () => {
    const next = save(data, { ...start(b).p, priceCents: 110 }, 'prefer')
    expect(next.products).toHaveLength(2)
    expect(next.preferred[0]).toEqual(next.products[1].id)
    const moved = changeCategory(usual, data.categories[4])
    expect(moved.diaas).toBe(133)
    expect(save(data, moved, 'label').preferred).toEqual({})
  })
  it('matches effectively equivalent codes, and never names', () => {
    expect(findMatch(data, { barcode: '00012345678905' })).toBe(usual)
    expect(findMatch(data, { name: a.name })).toBeUndefined()
    expect(visibleProducts(data)).toHaveLength(33)
    expect(visibleProducts(data)[0]).toBe(usual)
  })
  it('rejects invalid labels and accepts literal zeros in optional fields', () => {
    for (const raw of ['1.', '-1', '1e2', 'nan', '10 01', '0', '101']) expect(readNumber(raw, 100)).toBeNull()
    expect(readNumber('0', 100, true)).toBe(0)
    expect(readNumber('10,6', 100)).toBe(10.6)
  })
})
