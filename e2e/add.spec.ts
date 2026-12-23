import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { openSearch } from './navigation'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const price = (page: Page) => page.getByLabel('Offer price', { exact: true })
const collection = (page: Page) => page.getByRole('dialog', { name: 'My Products', exact: true })

async function checkCollection(page: Page, count: number) {
  await button(page, 'My Products').click()
  const mine = collection(page)
  await expect(mine).toBeVisible()
  await expect(mine.locator('.product-row')).toHaveCount(count)
  await expect(
    mine.getByRole('button', {
      name: /^(Scan barcode|Enter manually|Search products|Add product|Settings|Type barcode|Browse 33 examples|Add comparison)$/,
    }),
  ).toHaveCount(0)
  await expect(mine.getByRole('searchbox')).toHaveCount(count > 1 ? 1 : 0)
  if (!count) await expect(mine.getByText('No products yet')).toBeVisible()
  await button(page, 'Close').click()
}

test('My Products only manages saved items and Add is the single entrance for new products', async ({
  page,
}) => {
  await page.goto('/')
  await checkCollection(page, 0)
  await expect(button(page, 'Save product')).toHaveCount(0)
  const add = button(page, 'Add product')
  await expect(add).toHaveText('Add')
  await add.click()
  const sheet = page.getByRole('dialog', { name: 'Add product' })
  await expect(sheet.getByLabel('Barcode', { exact: true })).toBeVisible()
  for (const name of ['Use barcode', 'Search products', 'Enter manually', 'Use this example']) {
    await expect(sheet.getByRole('button', { name, exact: true })).toBeVisible()
  }
  await expect(button(page, 'Cancel')).toHaveCount(0)
  await button(page, 'Close').click()
  await expect(price(page)).toHaveValue('1.10')
  await add.click()
  await expect(button(page, 'Browse 33 examples')).toHaveCount(0)
  await button(page, 'Search products').click()
  await button(page, 'Browse 33 examples').click()
  await expect(sheet.getByLabel('Filter products')).toBeVisible()
  await page
    .locator('.product-row')
    .getByRole('button', { name: /ja! Skyr Natur/ })
    .click()
  await price(page).fill('1.29')
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await checkCollection(page, 1)
  await add.click()
  await button(page, 'Enter manually').click()
  await expect(page.getByLabel('Name', { exact: true })).toBeVisible()
  await expect(page.getByText('Discard offer')).toHaveCount(0)
  await expect(button(page, 'Delete product')).toHaveCount(0)
  await button(page, 'Close').click()
  await checkCollection(page, 1)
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
  await button(page, 'Add product').click()
  await page.getByLabel('Barcode', { exact: true }).fill(code)
  await button(page, 'Use barcode').click()
  await expect(price(page)).toHaveValue('1.10')
  await checkCollection(page, 1)
  expect(calls).toEqual(['/api/off/search', '/api/off/product'])
})

test('a new favorite returns directly to the unsaved trial', async ({ page }) => {
  await page.goto('/')
  await openSearch(page)
  await page.getByRole('searchbox').fill('Arla Skyr Natur')
  await page
    .locator('.product-row')
    .getByRole('button', { name: /Arla Skyr Natur/ })
    .click()
  await price(page).fill('1.10')
  await expect(button(page, 'Add comparison')).toHaveCount(0)
  await button(page, 'Add product').click()
  await button(page, 'Add comparison').click()
  await expect(page.getByRole('dialog', { name: 'Add comparison' })).toBeVisible()
  await page
    .locator('.product-row')
    .getByRole('button', { name: /ja! Skyr Natur/ })
    .click()
  await price(page).fill('1.29')
  await expect(page.getByRole('dialog', { name: 'Add comparison' })).toBeVisible()
  await expect(page.locator('.dial h1')).toHaveText('Arla Skyr Natur')
  await expect(price(page)).toHaveValue('1.29')
  await button(page, 'Make preferred').click()
  await expect(price(page)).toHaveValue('1.10')
  await expect(page.locator('.comparison')).toContainText('€0.05 cheaper')
  await checkCollection(page, 1)
})

test('Checked today only refreshes the saved date during an active price trial', async ({ page }) => {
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
  await openSearch(page)
  await page.getByRole('searchbox').fill('ja! Skyr Natur')
  await page.locator('.product-row .item').first().click()
  await price(page).fill('1.29')
  await button(page, 'Make preferred').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  const before = await snapshot()
  expect(before.products[0].priceConfirmedAt).toBe('2025-03-10T12:00:00.000Z')
  const today = '2025-04-04T12:00:00.000Z'
  await page.clock.setFixedTime(new Date(today))
  await price(page).fill('0.78')
  await button(page, 'My Products').click()
  await button(page, 'Manage ja! Skyr Natur').click()
  const menu = collection(page).locator('.product-row')
  await expect(menu).toContainText('€1.29')
  await expect(menu).toContainText('Mar 2025')
  await expect(menu).not.toContainText('€0.78')
  await button(page, 'Checked today').click()
  await expect(page.getByRole('group', { name: 'ja! Skyr Natur', exact: true })).toHaveCount(0)
  await expect(collection(page).getByRole('status')).toContainText(/Checked today/i)
  await expect(collection(page).locator('.product-row')).toContainText('Apr 2025')
  await button(page, 'Close').click()
  await expect(price(page)).toHaveValue('0.78')
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(await snapshot()).toEqual({
    products: [{ ...before.products[0], priceConfirmedAt: today }],
    preferred: before.preferred,
  })
  await button(page, 'Reset price').click()
  await expect(price(page)).toHaveValue('1.29')
})

test('Scan, search, examples and manual entry share one Add sheet', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Add product').click()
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
  await button(page, 'Browse 33 examples').click()
  await sameSheet()
  await expect(sheet.locator('.product-row')).toHaveCount(33)
  await button(page, 'Scan barcode').click()
  await sameSheet()
  await expect(sheet.getByLabel('Barcode', { exact: true })).toBeVisible()
  await button(page, 'Enter manually').click()
  await sameSheet()
  await expect(sheet.getByLabel('Name', { exact: true })).toBeVisible()
  await button(page, 'Search products').click()
  await sameSheet()
  await expect(sheet.getByRole('searchbox')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(price(page)).toHaveValue('1.10')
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

test('scanning a new reference keeps the original unsaved offer', async ({ page }) => {
  const product = {
    code: '96385074',
    product_name_de: 'Reference Skyr',
    quantity: '450 g',
    nutrition_data_per: '100g',
    nutriments: { proteins_100g: 11, 'energy-kcal_100g': 63 },
  }
  await page.route('**/api/off/product', (route) => route.fulfill({ json: { product } }))
  await page.goto('/')
  await openSearch(page)
  await page.getByRole('searchbox').fill('ja! Skyr Natur')
  await page.locator('.product-row .item').first().click()
  await price(page).fill('1.29')
  await button(page, 'Add product').click()
  await button(page, 'Add comparison').click()
  await button(page, 'Scan barcode').click()
  await page.getByLabel('Barcode', { exact: true }).fill(product.code)
  await button(page, 'Use barcode').click()
  await expect(
    page.getByRole('dialog', { name: 'Add comparison' }).getByLabel('Name', { exact: true }),
  ).toHaveValue(product.product_name_de)
  await price(page).fill('1.10')
  await button(page, 'Make preferred').click()
  await expect(price(page)).toHaveValue('1.29')
  await expect(page.locator('.direct')).toContainText('Reference Skyr')
})

test('declining to discard a manual label keeps the typed details in Add', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Add product').click()
  await button(page, 'Enter manually').click()
  const name = page.getByLabel('Name', { exact: true })
  await name.fill('My skyr')
  page.once('dialog', (d) => d.dismiss())
  await button(page, 'Search products').click()
  await expect(name).toHaveValue('My skyr')
  page.once('dialog', (d) => d.accept())
  await button(page, 'Search products').click()
  await expect(page.getByRole('searchbox')).toBeVisible()
  await button(page, 'Close').click()
  await expect(price(page)).toHaveValue('1.10')
})

test('a new reference is entered in the original Add sheet and compared without changing favorites', async ({
  page,
}) => {
  await page.goto('/')
  await button(page, 'Add product').click()
  await button(page, 'Use this example').click()
  await price(page).fill('0.99')
  await button(page, 'Add product').click()
  const sheet = await page.getByRole('dialog').elementHandle()
  await button(page, 'Add comparison').click()
  await page.getByRole('searchbox').fill('ja! Skyr Natur')
  await page.locator('.product-row .item').first().click()
  expect(await sheet!.evaluate((el) => el === document.querySelector('dialog[open]'))).toBe(true)
  await expect(page.locator('.dial h1')).toHaveText('Arla Skyr Natur')
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await price(page).fill('1.29')
  await button(page, 'Save & compare').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(price(page)).toHaveValue('0.99')
  await expect(page.locator('.direct')).toContainText('ja! Skyr Natur')
  await button(page, 'My Products').click()
  await expect(button(page, 'Make preferred ja! Skyr Natur')).toBeVisible()
})

test('editing a comparison keeps converted prices and the inline actions still', async ({ page }) => {
  await page.route('https://api.frankfurter.dev/**', (r) =>
    r.fulfill({ json: [{ base: 'EUR', quote: 'USD', rate: 1.25, date: '2024-02-29' }] }),
  )
  await page.goto('/')
  await button(page, 'Add product').click()
  await button(page, 'Use this example').click()
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await button(page, 'Settings').click()
  await page.getByLabel('Currency', { exact: true }).selectOption('USD')
  await button(page, 'Close').click()
  await expect(price(page)).toHaveValue('1.38')
  await button(page, 'Add product').click()
  await button(page, 'Add comparison').click()
  await page.getByRole('searchbox').fill('ja! Skyr Natur')
  await page.locator('.product-row .item').first().click()
  const save = button(page, 'Save & compare')
  const amount = page.locator('.dial .digits b')
  await page.evaluate(() => document.fonts.ready)
  const controls = () =>
    page.locator('.edit-price input,.label-actions').evaluateAll((nodes) =>
      nodes.map((el) => {
        const { x, y, width, height } = el.getBoundingClientRect()
        return [x, y, width, height]
      }),
    )
  const initial = await controls()
  for (const raw of ['1', '1.', '1.29', '']) {
    await price(page).fill(raw)
    expect.soft(await controls()).toEqual(initial)
    expect.soft(await amount.innerText()).toBe('1.38')
    await expect.soft(page.locator('.price-caption')).toHaveText('Saved', { timeout: 200 })
  }
  await expect(save).toBeInViewport()
  page.once('dialog', (d) => d.accept())
  await button(page, 'Close').click()
  await expect(price(page)).toHaveValue('1.38')
})

test('the same starter cannot become its own reference and block saving the current offer', async ({
  page,
}) => {
  await page.goto('/')
  await button(page, 'Add product').click()
  await button(page, 'Use this example').click()
  await button(page, 'Add product').click()
  await button(page, 'Add comparison').click()
  await page.getByRole('searchbox').fill('Arla Skyr Natur')
  await page.locator('.product-row .item').first().click()
  await price(page).fill('1.29')
  await expect(button(page, 'Save & compare')).toBeDisabled()
  await expect(button(page, 'Make preferred')).toBeDisabled()
  await expect(page.getByRole('alert')).toContainText('current offer')
  page.once('dialog', (d) => d.accept())
  await button(page, 'Close').click()
  await expect(price(page)).toHaveValue('1.10')
  await expect(button(page, 'Save product')).toBeEnabled()
})

test('a saved barcode selects a temporary reference without replacing the active price or duplicating a product', async ({
  page,
}) => {
  await page.route('**/api/**', (route) => route.abort())
  await page.goto('/')
  await button(page, 'Add product').click()
  await button(page, 'Use this example').click()
  await button(page, 'Edit label').click()
  await page.getByLabel('Barcode', { exact: true }).fill('96385074')
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await openSearch(page)
  await page.getByRole('searchbox').fill('ja! Skyr Natur')
  await page.locator('.product-row .item').first().click()
  await price(page).fill('1.29')
  await button(page, 'Add product').click()
  await button(page, 'Add comparison').click()
  await button(page, 'Scan barcode').click()
  await page.getByLabel('Barcode', { exact: true }).fill('96385074')
  await button(page, 'Use barcode').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(price(page)).toHaveValue('1.29')
  await expect(page.locator('.direct')).toContainText('Arla Skyr Natur')
  await checkCollection(page, 1)
  await expect(button(page, 'Save product')).toBeEnabled()
})
