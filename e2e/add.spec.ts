import { expect, test, type Page } from '@playwright/test'
import { openSearch } from './navigation'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const price = (page: Page) => page.getByLabel('Offer price', { exact: true })
const collection = (page: Page) => page.getByRole('heading', { name: 'My Products' })

test('Add product offers all capture paths for empty and populated collections', async ({ page }) => {
  await page.goto('/')
  await button(page, 'My Products').click()
  await button(page, 'Add product').click()
  await expect(page.getByRole('searchbox')).toBeVisible()
  for (const name of ['Scan barcode', 'Type barcode', 'Enter manually', 'Browse 33 examples']) {
    await expect(page.getByRole('dialog').getByRole('button', { name, exact: true })).toBeVisible()
  }
  await button(page, 'Cancel').click()
  await expect(collection(page)).toBeVisible()
  await button(page, 'Add product').click()
  await button(page, 'Browse 33 examples').click()
  await page
    .locator('.product-row')
    .getByRole('button', { name: /ja! Skyr Natur/ })
    .click()
  await price(page).fill('1.29')
  await button(page, 'Save product').click()
  await button(page, 'Done').click()
  await expect(collection(page)).toBeVisible()
  await expect(page.locator('.product-row')).toHaveCount(1)
  await button(page, 'Add product').click()
  await button(page, 'Enter manually').click()
  await expect(page.getByLabel('Name', { exact: true })).toBeVisible()
  await button(page, 'Discard').click()
  await expect(collection(page)).toBeVisible()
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
  await button(page, 'My Products').click()
  await button(page, 'Add product').click()
  await page.getByRole('searchbox').fill('My Test Skyr')
  await page.getByRole('searchbox').press('Enter')
  await page.getByRole('button', { name: /My Test Skyr/ }).click()
  await expect(page.getByRole('heading', { name: hit.product_name_de })).toBeVisible()
  await price(page).fill('1.10')
  await button(page, 'Save product').click()
  await button(page, 'Done').click()
  await button(page, 'Add product').click()
  await button(page, 'Type barcode').click()
  await page.getByLabel('Barcode', { exact: true }).fill(code)
  await button(page, 'Use barcode').click()
  await expect(price(page)).toHaveValue('1.10')
  await button(page, 'Discard').click()
  await expect(page.locator('.product-row')).toHaveCount(1)
  expect(calls).toEqual(['/api/off/search', '/api/off/product'])
})

test('adding keeps an unsaved comparison and its usual product intact across navigation', async ({
  page,
}) => {
  await page.goto('/')
  await openSearch(page)
  await page.getByRole('searchbox').fill('Arla Skyr Natur')
  await page
    .locator('.product-row')
    .getByRole('button', { name: /Arla Skyr Natur/ })
    .click()
  await price(page).fill('1.10')
  await page.getByRole('button', { name: /Add your usual product/ }).click()
  await page
    .locator('.product-row')
    .getByRole('button', { name: /ja! Skyr Natur/ })
    .click()
  await price(page).fill('1.29')
  await button(page, 'My Products').click()
  await button(page, 'Add product').click()
  await button(page, 'Enter manually').click()
  await page.getByLabel('Name', { exact: true }).fill('Oats')
  await button(page, 'Compare').click()
  await expect(price(page)).toHaveValue('1.29')
  await button(page, 'My Products').click()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Oats')
  await button(page, 'Discard').click()
  await expect(collection(page)).toBeVisible()
  await button(page, 'Close').click()
  await button(page, 'Make preferred').click()
  await button(page, 'Done').click()
  await expect(price(page)).toHaveValue('1.10')
  await expect(page.locator('.comparison')).toContainText('€0.05 cheaper')
})
