import { test, expect, type Page } from '@playwright/test'

const code = '034000470693'
const normalized = '0034000470693'
const hit = { code: normalized, product_name_de: 'Test Skyr', quantity: '450 g' }
const label = {
  ...hit,
  nutrition_data_per: '100g',
  price: 99,
  nutriments: { proteins_100g: 11, 'energy-kcal_100g': 63, fiber_100g: 0 },
}
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true })

async function typeBarcode(page: Page) {
  await button(page, 'Type barcode').click()
  await field(page, 'Barcode').fill(code)
  await button(page, 'Use barcode').click()
}

test('online results need consent, import only the chosen label and never import a price', async ({
  page,
}) => {
  const calls: unknown[] = []
  await page.route('**/api/off/*', (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    calls.push([req.method(), path, req.postDataJSON()])
    return route.fulfill({
      json: path.endsWith('search') ? { products: [hit, { ...hit, code }] } : { product: label },
    })
  })
  await page.goto('/')
  const input = page.getByRole('searchbox')
  await input.pressSequentially('Test Skyr')
  const search = button(page, 'Search Open Food Facts')
  await expect(search).toBeVisible()
  expect(calls).toEqual([])
  page.once('dialog', (dialog) => dialog.dismiss())
  await search.click()
  expect(calls).toEqual([])
  page.once('dialog', (dialog) => dialog.accept())
  await search.click()
  const result = page.getByRole('button', { name: /Test Skyr.*Unknown brand/ })
  await expect(result).toHaveCount(1)
  expect(calls).toEqual([['POST', '/api/off/search', { query: 'Test Skyr', page: 1 }]])
  await result.click()
  await expect(page.getByRole('heading', { name: 'Test Skyr' })).toBeVisible()
  expect(calls[1]).toEqual(['POST', '/api/off/product', { code: normalized }])
  await expect(page.getByRole('link', { name: 'Open Food Facts' }).first()).toBeVisible()
  await expect(field(page, 'Offer price')).toHaveValue('')
  await field(page, 'Offer price').fill('1.10')
  await expect(page.locator('.metrics')).toContainText('€0.56')
  await button(page, 'Discard').click()
  await button(page, 'My Products').click()
  await expect(page.getByText('No products yet')).toBeVisible()
  expect(calls).toHaveLength(2)
})

test('an edit during lookup wins over a late response and keeps the original code', async ({ page }) => {
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  let calls = 0
  await page.route('**/api/off/product', async (route) => {
    calls++
    await gate
    await route.fulfill({ json: { product: label } })
  })
  await page.goto('/')
  await typeBarcode(page)
  expect(calls).toBe(0)
  page.once('dialog', (dialog) => dialog.accept())
  const pending = page.waitForRequest('**/api/off/product')
  await button(page, 'Look up barcode online').click()
  await pending
  await expect(button(page, 'Cancel lookup')).toBeVisible()
  const cancelled = page.waitForEvent('requestfailed', {
    predicate: (req) => req.url().endsWith('/api/off/product'),
  })
  await field(page, 'Name').fill('My own label')
  release()
  await cancelled
  await expect(field(page, 'Name')).toHaveValue('My own label')
  await expect(field(page, 'Barcode')).toHaveValue(code)
  await expect(field(page, 'Usable grams')).toHaveValue('')
  expect(calls).toBe(1)
})

for (const failure of ['network', '429', '404']) {
  test('failed barcode lookup preserves editable manual fields — ' + failure, async ({ page }) => {
    let calls = 0
    await page.route('**/api/off/product', (route) => {
      calls++
      if (failure === 'network') return route.abort('failed')
      return route.fulfill({
        status: Number(failure),
        json: {},
        headers: failure === '429' ? { 'Retry-After': '60' } : {},
      })
    })
    await page.goto('/')
    await typeBarcode(page)
    page.once('dialog', (dialog) => dialog.accept())
    const lookup = button(page, 'Look up barcode online')
    await lookup.click()
    await expect(
      page.getByText(failure === '429' ? /Try again in/ : /Enter the label manually/i),
    ).toBeVisible()
    if (failure === '429') await lookup.click()
    await expect(field(page, 'Barcode')).toHaveValue(code)
    await field(page, 'Name').fill('My Skyr')
    await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption({ label: 'Skyr' })
    await field(page, 'Usable grams').fill('450')
    await field(page, 'Protein (g)').fill('11')
    await field(page, 'Energy (kcal)').fill('63')
    await field(page, 'Offer price').fill('1.10')
    await expect(page.locator('.metrics')).toContainText('€0.56')
    await button(page, 'Save product').click()
    await button(page, 'Done').click()
    await page.reload()
    await typeBarcode(page)
    await expect(page.getByRole('heading', { name: 'My Skyr' })).toBeVisible()
    await expect(field(page, 'Offer price')).toHaveValue('1.10')
    expect(calls).toBe(1)
  })
}

test('lookup fills missing fields while retaining prior package corrections', async ({ page }) => {
  await page.route('**/api/off/product', (route) => route.fulfill({ json: { product: label } }))
  await page.goto('/')
  await typeBarcode(page)
  await field(page, 'Name').fill('Different label')
  await field(page, 'Usable grams').fill('500')
  page.once('dialog', (dialog) => dialog.accept())
  await button(page, 'Look up barcode online').click()
  await expect(page.getByRole('link', { name: 'Open Food Facts' }).first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Different label' })).toBeVisible()
  const edit = button(page, 'Edit label')
  if (await edit.isVisible()) await edit.click()
  await expect(field(page, 'Usable grams')).toHaveValue('500')
  await expect(field(page, 'Protein (g)')).toHaveValue('11')
  await expect(field(page, 'Barcode')).toHaveValue(code)
  await expect(field(page, 'Offer price')).toHaveValue('')
})
