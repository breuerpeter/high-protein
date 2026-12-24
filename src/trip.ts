import { useState } from 'react'
import { checkProduct } from './storage'
import { changeCategory, start, type Draft } from './draft'
import { other, type Product, type Category } from './model'

// A trip never enters the collection, the backup, or the favorite index.
export type TripItem = { p: Product; category?: Category }
const key = 'proteinz.trip'
const day = 24 * 60 * 60 * 1000
export function readTrip(raw: string | null, now = Date.now()): TripItem[] {
  try {
    if (!raw) return []
    const { updated, items } = JSON.parse(raw)
    if (!Number.isFinite(updated) || now - updated >= day || !Array.isArray(items)) return []
    return items.filter((item) => {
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
    })
  } catch {
    return []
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
  const [items, setItems] = useState<TripItem[]>(() => {
    try {
      const current = readTrip(localStorage.getItem(key))
      if (!current.length) localStorage.removeItem(key)
      return current
    } catch {
      return []
    }
  })
  const [unavailable, fail] = useState(false)
  function write(next: TripItem[]) {
    setItems(next)
    try {
      if (next.length) localStorage.setItem(key, JSON.stringify({ updated: Date.now(), items: next }))
      else localStorage.removeItem(key)
      fail(false)
    } catch {
      fail(true)
    }
  }
  function keep(d: Draft) {
    const p = d.p
    if (
      d.base ||
      d.example ||
      d.editing ||
      !p.name.trim() ||
      !p.protein ||
      (!p.grams && !p.servings) ||
      d.invalid.length ||
      (d.price && !p.priceCents)
    )
      return
    const item = { p, category: d.custom?.category }
    const existing = items.some((row) => row.p.id === p.id)
    write(existing ? items.map((row) => (row.p.id === p.id ? item : row)) : [...items, item])
    return p.id
  }
  function remove(id: string) {
    if (items.some((row) => row.p.id === id)) write(items.filter((row) => row.p.id !== id))
  }
  return { items, keep, remove, clear: () => write([]), unavailable }
}
