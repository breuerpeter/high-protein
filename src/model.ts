import catalog from './catalog.json'
import type { Currency } from './money'

export type Sort = 'cost' | 'calories' | 'balanced'
export type Weights = { price: number; calories: number; quality: number }
export type Quality = {
  diaas: number | null
  diaasConfidence: number | null
  leucineMgPerG: number | null
  leucineConfidence: number | null
}
const groups = {
  Dairy: [0, 1, 2],
  'Legumes and soy': [3, 5, 8],
  'Whey powders': [4, 6],
  'Meat and fish': [7, 9],
  'Grains and pasta': [10, 11],
  Nuts: [12],
}
export type FoodGroup = keyof typeof groups
export const foodGroups = Object.keys(groups) as FoodGroup[]
export const starterGroup = (id: number) => foodGroups.find((group) => groups[group].includes(id))
export type Category = Quality & { id: number; name: string; basis: string; group?: FoodGroup }
export function withGroup(category: Category, group?: FoodGroup): Category {
  const { group: _group, ...rest } = category
  return group ? { ...rest, group } : rest
}
export const nutrients = ['salt', 'fiber', 'fat', 'saturatedFat', 'carbohydrate', 'sugars'] as const
export type Product = Quality &
  Record<(typeof nutrients)[number], number | string | null> & {
    id: string
    starterId: string | null
    name: string
    brand: string
    category: number
    basis: string
    grams: number
    protein: number
    kcal: number
    priceCents: number
    priceCurrency: Currency
    priceConfirmedAt: string | null
    barcode: string
    url: string
    importedAt: string | null
    retailer: string
    notes: string
    origins: Record<string, string>
  }
export type Settings = { targetGrams: number; sort: Sort; weights: Weights; currency: Currency }
export type Data = {
  catalogVersion: string
  products: Product[]
  categories: Category[]
  preferred: Record<string, string>
  settings: Settings
}
export const defaults: Weights = { price: 40, calories: 40, quality: 20 }
export function fresh(): Data {
  return {
    catalogVersion: '1',
    products: [],
    categories: structuredClone(catalog.categories),
    preferred: {},
    settings: { targetGrams: 25, sort: 'cost', weights: { ...defaults }, currency: 'EUR' },
  }
}
export const unknown: Quality = {
  diaas: null,
  diaasConfidence: null,
  leucineMgPerG: null,
  leucineConfidence: null,
}
export function blank(): Product {
  return {
    id: crypto.randomUUID(),
    starterId: null,
    name: '',
    category: -1,
    brand: '',
    basis: '',
    grams: 0,
    protein: 0,
    kcal: 0,
    priceCents: 0,
    priceCurrency: 'EUR',
    priceConfirmedAt: null,
    url: '',
    barcode: '',
    importedAt: null,
    retailer: '',
    notes: '',
    origins: {},
    salt: null,
    fiber: null,
    fat: null,
    saturatedFat: null,
    carbohydrate: null,
    sugars: null,
    ...unknown,
  }
}
export const starters: Product[] = catalog.products.map(({ leucineOverride, ...p }) => {
  const { basis, diaas, diaasConfidence, leucineMgPerG, leucineConfidence } = catalog.categories[p.category]
  return {
    ...blank(),
    ...p,
    starterId: p.id,
    basis,
    diaas,
    diaasConfidence,
    leucineMgPerG: leucineOverride ?? leucineMgPerG,
    leucineConfidence: leucineOverride === null ? leucineConfidence : 100,
    origins: {
      label: 'Starter',
      diaas: 'Category estimate',
      leucineMgPerG: leucineOverride === null ? 'Category estimate' : 'Starter override',
    },
  }
})
