import { useRef, useState } from 'react'
import { checkProduct } from './storage'
import { changeCategory, start, type Draft } from './draft'
import { other, type Product, type Category } from './model'

// A trip never enters the collection, the backup, or the favorite index.
export type TripItem = { p: Product; category?: Category }
type Fallback = 'manual' | 'search'
type Trip = { items: TripItem[]; first?: string; fallback?: Fallback }
const key = 'proteinz.trip'
const day = 24 * 60 * 60 * 1000
export function readTrip(raw: string | null, now = Date.now()): Trip {
  try {
    if (!raw) return { items: [] }
    const { updated, items, first, fallback } = JSON.parse(raw)
    if (!Number.isFinite(updated) || now - updated >= day || !Array.isArray(items)) return { items: [] }
    return {
      first: typeof first === 'string' ? first : undefined,
      fallback: fallback === 'manual' || fallback === 'search' ? fallback : undefined,
      items: items.filter((item: TripItem) => {
        try {
          const { p, category } = item
          checkProduct(p, true)
          return (
            Number.isSafeInteger(p.category) &&
            (!category || (category.id === p.category && typeof category.name === 'string'))
          )
        } catch {
          return false
        }
      }),
    }
  } catch {
    return { items: [] }
  }
}

export function resume({ p, category }: TripItem): Draft {
  const d = start(p)
  return {
    ...d,
    base: undefined,
    custom: category ? { category, before: { ...d, p: changeCategory(p, other) } } : undefined,
  }
}
export function useTrip() {
  const [state, setState] = useState<Trip>(() => {
    try {
      const current = readTrip(localStorage.getItem(key))
      if (!current.items.length && !current.first && !current.fallback) localStorage.removeItem(key)
      return current
    } catch {
      return { items: [] }
    }
  })
  const { items, first, fallback } = state
  const cameraFailed = useRef(!!fallback)
  const [unavailable, fail] = useState(false)
  function write(next: Trip) {
    setState(next)
    try {
      if (next.items.length || next.first || next.fallback)
        localStorage.setItem(key, JSON.stringify({ updated: Date.now(), ...next }))
      else localStorage.removeItem(key)
      fail(false)
    } catch {
      fail(true)
    }
  }
  function camera(available: boolean) {
    cameraFailed.current = !available
    if (available && fallback) write({ ...state, fallback: undefined })
  }
  function rememberSearch() {
    if (cameraFailed.current && fallback !== 'search') write({ ...state, fallback: 'search' })
  }
  function record(d: Draft, previous: Product[], method?: Fallback | 'scan', saved = false) {
    const p = d.p
    if (
      d.base ||
      d.example ||
      (!saved && d.editing) ||
      !p.name.trim() ||
      !p.protein ||
      (!p.grams && !p.servings) ||
      d.invalid.length
    )
      return
    const item = { p, category: d.custom?.category }
    const known = previous.some((row) => row.id === p.id)
    // Acquire the label before the first keystroke. Incomplete edits never erase a valid snapshot.
    if (known && d.price && !p.priceCents) return
    const prior = previous.length === 1 ? previous[0] : undefined
    // Consume this opportunity once, even if neither price is known yet.
    const peer = !known && prior?.priceCents && prior.id === first ? prior.id : d.peer
    const next = saved
      ? items.filter((row) => row.p.id !== p.id)
      : known
        ? items.map((row) => (row.p.id === p.id ? item : row))
        : [...items, item]
    write({
      items: next,
      first: known ? first : !previous.length ? p.id : undefined,
      fallback:
        !known && cameraFailed.current && (method === 'manual' || method === 'search') ? method : fallback,
    })
    return { id: p.id, peer }
  }
  // Inline entry supplies only a missing shelf price. Keep the pack and its category on this trip.
  function pricePeer(id: string, priceCents: number, priceCurrency: Product['priceCurrency']) {
    const row = items.find((item) => item.p.id === id)
    if (!row || row.p.priceCents) return
    const priced = { ...row, p: { ...row.p, priceCents, priceCurrency } }
    write({ ...state, items: items.map((item) => (item === row ? priced : item)) })
  }
  function remove(id: string) {
    if (items.some((row) => row.p.id === id))
      write({
        ...state,
        first: first === id ? undefined : first,
        items: items.filter((row) => row.p.id !== id),
      })
  }
  function clear() {
    cameraFailed.current = false
    write({ items: [] })
  }
  return { items, record, pricePeer, remove, clear, unavailable, camera, fallback, rememberSearch }
}
