import { enterPack } from './labels'
import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { addProduct, expectEmptyFooter, expectSoloFooter, openSearch, startNextTrip } from './navigation'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const price = (page: Page) => page.getByLabel('Offer price', { exact: true })
const collection = (page: Page) => page.getByRole('dialog', { name: 'My Products', exact: true })

async function checkCollection(page: Page) {
  await button(page, 'My Products').click()
  const mine = collection(page)
  await expect(mine).toBeVisible()
  await expect(mine.locator('.product-row')).toHaveCount(2)
  await expect(
    mine.getByRole('button', {
      name: /^(Scan barcode|Enter manually|Search products|Add product|Settings|Type barcode|Examples only|Add comparison)$/,
    }),
  ).toHaveCount(0)
  await expect(mine.getByRole('searchbox')).toBeVisible()
  await button(page, 'Close').click()
}

test('My Products manages the collection and Add is the single entrance for new products', async ({
  page,
}) => {
  await page.goto('/')
  await expectEmptyFooter(page)
  await expect(button(page, 'Save product')).toHaveCount(0)
  const add = addProduct(page)
  await add.click()
  const sheet = page.getByRole('dialog', { name: 'Add product' })
  await expect(sheet.getByLabel('Barcode', { exact: true })).toBeVisible()
  for (const name of ['Use barcode', 'Search products', 'Enter manually']) {
    await expect(sheet.getByRole('button', { name, exact: true })).toBeVisible()
  }
  await expect(button(page, 'Cancel')).toHaveCount(0)
  await button(page, 'Close').click()
  await expect(price(page)).toHaveValue('3.00')
  await add.click()
  await expect(button(page, 'Use this example')).toHaveCount(0)
  await button(page, 'Search products').click()
  await expect(sheet.locator('.product-row')).toHaveCount(0)
  await expect(sheet.getByText('Examples only')).toHaveCount(0)
  await button(page, 'Close').click()
  await enterPack(page, 'ja! Skyr Natur')
  await price(page).fill('1.29')
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await expectSoloFooter(page)
  await expect(add).toHaveText('Add')
  await add.click()
  await button(page, 'Enter manually').click()
  await expect(page.getByLabel('Protein on the label', { exact: true })).toBeVisible()
  await expect(page.getByText('Discard offer')).toHaveCount(0)
  await expect(button(page, 'Delete product')).toHaveCount(0)
  await button(page, 'Close').click()
  await expectSoloFooter(page)
  await enterPack(page)
  await checkCollection(page)
})

test('add by online search and reuse the saved barcode locally without duplicating', async ({ page }) => {
  const code = '96385074'
  const hit = { code, product_name_de: 'My Test Skyr', quantity: '450 g' }
  const product = {
    ...hit,
    nutrition_data_per: '100g',
    nutriments: { proteins_100g: 11, 'energy-kcal_100g': 63 },
  }
  const calls: string[] = []
  await page.route('**/api/off/*', (route) => {
    const path = new URL(route.request().url()).pathname
    calls.push(path)
    return route.fulfill({ json: path.endsWith('search') ? { products: [hit] } : { product } })
  })
  await page.goto('/')
  await openSearch(page)
  await page.getByRole('searchbox').fill('My Test Skyr')
  await page.getByRole('searchbox').press('Enter')
  await page.getByRole('button', { name: /My Test Skyr/ }).click()
  await expect(page.getByRole('heading', { name: hit.product_name_de })).toBeVisible()
  await price(page).fill('1.10')
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await addProduct(page).click()
  await button(page, 'Scan barcode').click()
  await page.getByLabel('Barcode', { exact: true }).fill(code)
  await button(page, 'Use barcode').click()
  await expect(price(page)).toHaveValue('1.10')
  await expectSoloFooter(page)
  await openSearch(page)
  await expect(page.locator('.product-row')).toHaveCount(1)
  await expect(page.locator('.product-row')).toContainText(hit.product_name_de)
  expect(calls).toEqual(['/api/off/search', '/api/off/product'])
})

test('Add stays separate from comparison even when an offer is active', async ({ page }) => {
  await page.goto('/')
  await enterPack(page)
  await price(page).fill('0.78')
  await addProduct(page).click()
  await expect(page.getByRole('dialog', { name: 'Add product' })).toBeVisible()
  await expect(button(page, 'Add comparison')).toHaveCount(0)
  await button(page, 'Close').click()
  await expect(price(page)).toHaveValue('0.78')
  await expect(page.locator('.scoreboard,.slab')).toHaveCount(0)
  await expectSoloFooter(page)
})

test('browsing and reselecting a product preserve its saved price, date and trial', async ({ page }) => {
  async function snapshot() {
    await button(page, 'Settings').click()
    const download = page.waitForEvent('download')
    await button(page, 'Export backup').click()
    const file = await download
    const { products, preferred } = JSON.parse(await readFile(await file.path(), 'utf8'))
    await button(page, 'Close').click()
    return { products, preferred }
  }
  await page.clock.setFixedTime(new Date('2025-03-10T12:00:00Z'))
  await page.goto('/')
  await enterPack(page)
  await enterPack(page, 'ja! Skyr Natur')
  await price(page).fill('1.29')
  await button(page, 'Make preferred').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  const before = await snapshot()
  expect(before.products[0].priceConfirmedAt).toBe('2025-03-10T12:00:00.000Z')
  await page.clock.setFixedTime(new Date('2025-04-04T12:00:00.000Z'))
  await price(page).fill('0.78')
  await button(page, 'My Products').click()
  const row = collection(page).locator('.product-row').filter({ hasText: 'ja! Skyr Natur' })
  await expect(row).toContainText('€1.29')
  await expect(row).toContainText('Mar 2025')
  await expect(row).not.toContainText('€0.78')
  await expect(row.getByRole('button')).toHaveCount(2)
  await row.locator('.item').click()
  await expect(collection(page)).toHaveCount(0)
  await expect(price(page)).toHaveValue('0.78')
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(await snapshot()).toEqual(before)
  await button(page, 'Reset price').click()
  await expect(price(page)).toHaveValue('1.29')
})

test('Scan, search and manual entry share one Add sheet', async ({ page }) => {
  await page.goto('/')
  await addProduct(page).click()
  const sheet = page.getByRole('dialog', { name: 'Add product', exact: true })
  const original = await sheet.elementHandle()
  const sameSheet = async () => {
    await expect(page.locator('dialog[open]')).toHaveCount(1)
    expect(await original!.evaluate((el) => el === document.querySelector('dialog[open]'))).toBe(true)
  }
  await button(page, 'Search products').click()
  await sameSheet()
  await expect(sheet.getByRole('searchbox')).toBeFocused()
  await expect(sheet.getByRole('button', { name: 'Type barcode' })).toHaveCount(0)
  await sheet.getByRole('searchbox').fill('96385075')
  await button(page, 'Use barcode').click()
  await expect(sheet.getByRole('alert')).toContainText('Check the barcode')
  await button(page, 'Clear search').click()
  await sameSheet()
  await expect(sheet.locator('.product-row')).toHaveCount(0)
  await button(page, 'Scan barcode').click()
  await sameSheet()
  await expect(sheet.getByLabel('Barcode', { exact: true })).toBeVisible()
  await button(page, 'Enter manually').click()
  await sameSheet()
  await expect(sheet.getByLabel('Protein on the label', { exact: true })).toBeVisible()
  await button(page, 'Full label').click()
  await sameSheet()
  await expect(sheet.getByLabel('Name', { exact: true })).toBeVisible()
  await button(page, 'Search products').click()
  await sameSheet()
  await expect(sheet.getByRole('searchbox')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(price(page)).toHaveValue('3.00')
})

test('filtering Add results keeps the search box still', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await openSearch(page)
  const field = page.getByRole('searchbox')
  const searchBar = page.locator('.product-picker .search')
  const before = await searchBar.boundingBox()
  await field.fill('96385075')
  await expect(page.locator('.product-row')).toHaveCount(0)
  expect(await searchBar.boundingBox()).toEqual(before)
})

test('a scanned favorite from an earlier visit can be selected from a single row', async ({ page }) => {
  const product = {
    code: '96385074',
    product_name_de: 'Reference Skyr',
    quantity: '450 g',
    nutrition_data_per: '100g',
    nutriments: { proteins_100g: 11, 'energy-kcal_100g': 63 },
  }
  await page.route('**/api/off/product', (route) => route.fulfill({ json: { product } }))
  await page.goto('/')
  await enterPack(page)
  await addProduct(page).click()
  await button(page, 'Scan barcode').click()
  await page.getByLabel('Barcode', { exact: true }).fill(product.code)
  await button(page, 'Use barcode').click()
  await expect(page.locator('.dial h1')).toHaveText(product.product_name_de)
  await price(page).fill('1.10')
  await button(page, 'Make preferred').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await startNextTrip(page)
  await expectSoloFooter(page)
  await enterPack(page, 'ja! Skyr Natur')
  await price(page).fill('1.29')
  await expect(page.locator('.slab,.scoreboard')).toHaveCount(0)
  await expect(page.locator('.ranked')).toHaveAccessibleDescription(/Favorite/)
  await page.getByRole('button', { name: /Compare against Reference Skyr/ }).click()
  await expect(price(page)).toHaveValue('1.29')
  await expect(page.locator('.slab')).toContainText('Reference Skyr')
  await checkCollection(page)
})

test('declining to discard a manual label keeps the typed details in Add', async ({ page }) => {
  await page.goto('/')
  await addProduct(page).click()
  await button(page, 'Enter manually').click()
  await button(page, 'Full label').click()
  const name = page.getByLabel('Name', { exact: true })
  await name.fill('My skyr')
  page.once('dialog', (d) => d.dismiss())
  await button(page, 'Search products').click()
  await expect(name).toHaveValue('My skyr')
  page.once('dialog', (d) => d.accept())
  await button(page, 'Search products').click()
  await expect(page.getByRole('searchbox')).toBeVisible()
  await button(page, 'Close').click()
  await expect(price(page)).toHaveValue('3.00')
})

test('a saved barcode opens the original product and never duplicates it or starts a comparison', async ({
  page,
}) => {
  await page.route('**/api/**', (route) => route.abort())
  await page.goto('/')
  await enterPack(page)
  await page.getByLabel('Offer price', { exact: true }).fill('1.10')
  await button(page, 'Edit label').click()
  await page.getByLabel('Barcode', { exact: true }).fill('96385074')
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await enterPack(page, 'ja! Skyr Natur')
  await price(page).fill('1.29')
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await addProduct(page).click()
  await button(page, 'Scan barcode').click()
  await page.getByLabel('Barcode', { exact: true }).fill('96385074')
  await button(page, 'Use barcode').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(price(page)).toHaveValue('1.10')
  await expect(page.locator('.dial h1')).toHaveText('Arla Skyr Natur')
  await expect(page.locator('.slab')).toHaveCount(0)
  await checkCollection(page)
})
