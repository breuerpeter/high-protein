import { expect, type Page } from '@playwright/test'
import { addProduct } from './navigation'
import { readFileSync } from 'node:fs'

const labels: typeof import('./fixtures/catalog.json') = JSON.parse(
  readFileSync('e2e/fixtures/catalog.json', 'utf8'),
)
const click = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).click()
const field = (p: Page, name: string) => p.getByLabel(name, { exact: true })

// Enter the worked examples through the same form available to an offline shopper.
// Sample amounts always come from the test, never a suggested price in the app.
export async function enterPack(page: Page, name = 'Arla Skyr Natur') {
  const product = labels.products.find((p) => p.name.includes(name))
  if (!product) throw new Error('Unknown label ' + name)
  await addProduct(page).click()
  await click(page, 'Enter manually')
  await click(page, 'Full label')
  await field(page, 'Name').fill(product.name)
  await field(page, 'Category').selectOption(String(product.category))
  await field(page, 'Usable grams').fill(String(product.grams))
  await field(page, 'Protein (g)').fill(String(product.protein))
  await field(page, 'Energy (kcal)').fill(String(product.kcal))
  await click(page, 'Use label')
  await expect(page.locator('.dial h1')).toHaveText(product.name)
  await expect(field(page, 'Offer price')).toHaveValue('')
}

// A saved collection with three alternatives covers list scrolling, multiple scopes,
// exact tie boundaries, favorites and the historical data format in one fixture.
export async function comparison(page: Page) {
  const products = ['p01', 'p03', 'p04', 'p02'].map((key) => {
    const { id, leucineOverride, ...p } = labels.products.find((row) => row.id === key)!
    const { basis, diaas, diaasConfidence, leucineMgPerG, leucineConfidence } = labels.categories[p.category]
    return {
      ...p,
      id: crypto.randomUUID(),
      starterId: id,
      basis,
      diaas,
      diaasConfidence,
      leucineMgPerG: leucineOverride ?? leucineMgPerG,
      leucineConfidence,
      priceCents: key === 'p02' ? 110 : p.priceCents,
      priceCurrency: 'EUR',
      priceConfirmedAt: '2025-03-10T12:00:00Z',
      barcode: '',
      brand: '',
      retailer: '',
      notes: '',
      importedAt: null,
      origins: {},
      fat: null,
      saturatedFat: null,
      carbohydrate: null,
      sugars: null,
    }
  })
  const backup = {
    format: 'protein-compare-collection',
    schemaVersion: 2,
    exportedAt: '2025-03-10T12:00:00Z',
    catalogVersion: '1',
    categories: labels.categories,
    products,
    preferred: { 0: products[0].id },
    settings: {
      targetGrams: 25,
      sort: 'cost',
      weights: { price: 40, calories: 40, quality: 20 },
      currency: 'EUR',
    },
  }
  await page.goto('/')
  await click(page, 'Settings')
  await field(page, 'Choose backup').setInputFiles({
    name: 'collection.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  page.once('dialog', (d) => d.accept())
  await click(page, 'Restore backup')
  await expect(page.locator('.dial h1')).toHaveText('Arla Skyr Natur')
  await page.getByRole('button', { name: /Compare against ja! Skyr Natur/ }).click()
}
