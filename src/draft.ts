import { blank, other, unknown, type Product, type Category, type Data } from './model'
import { priceFromCents, priceStep, type Currency } from './money'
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
  custom?: { category: Category; before: Pick<Draft, 'p' | 'fields' | 'invalid'> }
  copiedGrams?: number
  fromScan?: 'search' | 'scan'
  warning?: string
  peer?: string
  peerTrial?: Product
  example?: true
}
export function hasChanges(draft: Draft): boolean {
  return draft.changed || !!draft.custom
}

// Switching categories replaces the weight basis and quality inputs together.
const qualityKeys = Object.keys(unknown) as (keyof typeof unknown)[]
export function selectCategory(d: Draft, category: Category, create = false): Draft {
  const keep = (key: string) => !Object.hasOwn(unknown, key)
  return {
    ...d,
    p: changeCategory(d.p, category),
    custom: create ? { category, before: d } : undefined,
    fields: Object.fromEntries(Object.entries(d.fields).filter(([k]) => keep(k))),
    invalid: d.invalid.filter(keep),
    changed: d.changed || !create,
  }
}

// Undo only the category change. Other fields, including a trial price, stay editable.
export function cancelCategory(d: Draft): Draft {
  if (!d.custom) return d
  const { before } = d.custom
  const p = { ...d.p, category: before.p.category, basis: before.p.basis, origins: { ...d.p.origins } }
  const fields = { ...d.fields }
  const invalid = d.invalid.filter((key) => !Object.hasOwn(unknown, key))
  for (const key of qualityKeys) {
    p[key] = before.p[key]
    if (key in before.fields) fields[key] = before.fields[key]
    else delete fields[key]
    if (before.invalid.includes(key)) invalid.push(key)
  }
  for (const key of ['category', 'basis', ...qualityKeys]) {
    if (key in before.p.origins) p.origins[key] = before.p.origins[key]
    else delete p.origins[key]
  }
  return { ...d, p, fields, invalid, custom: undefined }
}

export const asPrice = (p: Product) => priceFromCents(p.priceCents, p.priceCurrency)
export function start(item?: Product, editing = false): Draft {
  const p = item ?? blank()
  return {
    p,
    base: item && p.priceCents ? p : undefined,
    price: p.priceCents ? asPrice(p) : '',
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
    peerTrial: draft.peerTrial,
  }
}

// The first-launch comparison is a draft. Its peers never enter the stored collection.
function sample(currency: Currency, bar: boolean): Product {
  const scale = priceStep(currency)
  return {
    ...blank(),
    category: other.id,
    basis: 'as sold',
    priceCurrency: currency,
    ...(bar
      ? { id: 'bar', name: 'Protein bar', grams: 50, protein: 40, kcal: 400, priceCents: 150 * scale }
      : { id: 'yogurt', name: 'Greek yogurt', grams: 500, protein: 10, kcal: 60, priceCents: 300 * scale }),
  }
}
export function exampleOffer(currency: Currency = 'EUR'): Draft {
  const draft = start(sample(currency, false))
  return { ...draft, base: undefined, example: true, peer: 'bar' }
}
export function exampleComparison(data: Data): Data {
  return { ...data, products: [sample(data.settings.currency, true)], preferred: {} }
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
  const addCategory = custom && custom.id === product.category && (!old || action === 'label')
  return {
    ...data,
    categories: addCategory ? [...data.categories, custom] : data.categories,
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
