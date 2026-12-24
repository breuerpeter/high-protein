import catalog from './catalog.json'
import { suggestedCurrency, type Currency } from './money'

export type Sort = 'cost' | 'calories' | 'balanced'
export type Weights = { price: number; calories: number; quality: number }
export type Quality = {
  diaas: number | null
  diaasConfidence: number | null
  leucineMgPerG: number | null
  leucineConfidence: number | null
}
export type Category = Quality & { id: number; name: string; basis: string }
export const nutrients = ['salt', 'fiber', 'fat', 'saturatedFat', 'carbohydrate', 'sugars'] as const
export type Product = Quality &
  Record<(typeof nutrients)[number], number | string | null> & {
    id: string
    starterId: string | null
    name: string
    brand: string
    category: number
    basis: string
    // A missing count means per 100 g. Otherwise nutrients use one of this many servings.
    servings?: number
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
export type Settings = {
  targetGrams: number
  sort: Sort
  weights: Weights
  currency: Currency
  currencyPending?: boolean
}
export type Data = {
  catalogVersion: string
  products: Product[]
  categories: Category[]
  preferred: Record<string, string>
  settings: Settings
}
export const defaults: Weights = { price: 40, calories: 40, quality: 20 }
export function fresh(): Data {
  const currency = suggestedCurrency()
  return {
    catalogVersion: '1',
    products: [],
    categories: [...structuredClone(catalog.categories), other],
    preferred: {},
    settings: {
      targetGrams: 25,
      sort: 'cost',
      weights: { ...defaults },
      currency: currency ?? 'EUR',
      ...(!currency && { currencyPending: true }),
    },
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

// Beyond the range reserved by the custom category generator.
export const other: Category = { ...unknown, id: 4294967310, name: 'Other', basis: 'as sold' }
export const builtInCategories = catalog.categories
