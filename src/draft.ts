import { blank, starters, withGroup, type Product, type Category, type Data } from './model'
import { places } from './money'
import { canonical } from './gtin'

export function readNumber(raw: string, max: number, zero = false) {
  const clean = raw.trim().replace(',', '.')
  const n = Number(clean)
  return /^\d+(\.\d+)?$/.test(clean) && (zero ? n >= 0 : n > 0) && n <= max ? n : null
}
export function findMatch(data: Data, item: Partial<Product>) {
  return (
    data.products.find((p) => p.id === item.id) ??
    data.products.find(
      (p) => item.barcode && p.barcode && canonical(p.barcode) === canonical(item.barcode),
    ) ??
    data.products.find((p) => item.starterId && p.starterId === item.starterId)
  )
}
export function visibleProducts(data: Data) {
  return [...data.products, ...starters.filter((p) => !findMatch(data, p))]
}
export function changeCategory(p: Product, c: Category): Product {
  return {
    ...p,
    category: c.id,
    basis: c.basis,
    diaas: c.diaas,
    diaasConfidence: c.diaasConfidence,
    leucineMgPerG: c.leucineMgPerG,
    leucineConfidence: c.leucineConfidence,
    origins: {
      ...p.origins,
      category: 'Edited',
      diaas: 'Category estimate',
      leucineMgPerG: 'Category estimate',
    },
  }
}
export type Draft = {
  p: Product
  base?: Product
  price: string
  fields: Record<string, string>
  invalid: string[]
  editing: boolean
  changed: boolean
  custom?: Category
  copiedGrams?: number
  warning?: string
  peer?: string
  example?: true
}
export const asPrice = (p: Product) => (p.priceCents / 100).toFixed(places(p.priceCurrency))
export function start(item?: Product, editing = false): Draft {
  const p = item ?? blank()
  const starter = p.id === p.starterId
  return {
    p: starter ? { ...p, id: crypto.randomUUID(), priceCents: 0 } : p,
    base: !starter && p.priceCents ? p : undefined,
    price: starter || !p.priceCents ? '' : asPrice(p),
    fields: {},
    invalid: [],
    editing: editing || !item,
    changed: false,
  }
}
// Return from a label edit without normalizing an unfinished price or changing the comparison.
export function withTrial(product: Product, draft: Draft): Draft {
  const { priceCents, priceCurrency } = draft.p
  return {
    ...start(product),
    p: { ...product, priceCents, priceCurrency },
    price: draft.price,
    changed: priceCents !== product.priceCents || priceCurrency !== product.priceCurrency,
    peer: draft.peer,
  }
}

// The first-launch comparison is a draft. Its peers never enter the stored collection.
export function exampleOffer(): Draft {
  const draft = start(starters.find((p) => p.id === 'p02')!)
  return { ...draft, example: true, p: { ...draft.p, priceCents: 110 }, price: '1.10' }
}
export function exampleComparison(data: Data): Data {
  return {
    ...data,
    products: starters.filter((p) => ['p01', 'p03', 'p04'].includes(p.id)),
    preferred: { 0: 'p01' },
  }
}

export type Action = 'prefer' | 'label' | 'price' | 'new'
export function save(data: Data, p: Product, action: Action, custom?: Category): Data {
  const old = data.products.find((o) => o.id === p.id)
  const preferred = { ...data.preferred }
  const now = new Date().toISOString()
  const product = !old
    ? { ...p, priceConfirmedAt: now }
    : action === 'price'
      ? { ...old, priceCents: p.priceCents, priceCurrency: p.priceCurrency, priceConfirmedAt: now }
      : action === 'label'
        ? {
            ...p,
            priceCents: old.priceCents,
            priceCurrency: old.priceCurrency,
            priceConfirmedAt: old.priceConfirmedAt,
          }
        : old
  if (old && old.category !== product.category && preferred[old.category] === old.id)
    delete preferred[old.category]
  if (action === 'prefer') preferred[product.category] = p.id
  let categories = data.categories
  if (custom && custom.id === product.category && (!old || action === 'label')) {
    categories = categories.some((c) => c.id === custom.id)
      ? categories.map((c) => (c.id === custom.id ? withGroup(c, custom.group) : c))
      : [...categories, custom]
  }
  return {
    ...data,
    categories,
    preferred,
    products: old ? data.products.map((o) => (o.id === p.id ? product : o)) : [...data.products, product],
  }
}
export function remove(data: Data, id: string): Data {
  return {
    ...data,
    products: data.products.filter((p) => p.id !== id),
    preferred: Object.fromEntries(Object.entries(data.preferred).filter(([, v]) => v !== id)),
  }
}
