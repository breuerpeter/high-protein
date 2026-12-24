import { test, expect, type Page } from '@playwright/test'
import { addProduct, expectEmptyFooter, expectSoloFooter } from './navigation'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const price = (page: Page) => page.getByLabel('Offer price', { exact: true })
const manual = (page: Page) => button(page, 'Enter manually').click()

async function pack(page: Page, protein: string, amount?: string) {
  await addProduct(page).click()
  await manual(page)
  await page.getByLabel('Protein (g)', { exact: true }).fill(protein)
  if (amount) await page.getByLabel('Shelf price (EUR)').fill(amount)
  await button(page, 'Use label').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: async () => {
          throw new DOMException('Denied', 'NotAllowedError')
        },
      },
    })
  })
  await page.goto('/')
  await expect(page.locator('.dial h1')).toHaveText('Greek yogurt')
})

test('the example points to Add and its whole-pack break-even stays fixed while verdicts change', async ({
  page,
}) => {
  await expect(page.locator('.price-caption')).toHaveText('Example')
  await expectEmptyFooter(page)
  await expect(button(page, 'Edit label')).toHaveCount(0)
  await expect(page.locator('.offer-actions .favorite')).toHaveCount(0)
  await price(page).fill('3.74')
  for (const [grams, verdict] of [
    ['10', 'Same cost'],
    ['25', 'Same cost'],
    ['50', '€0.01 cheaper'],
    ['60', '€0.01 cheaper'],
  ]) {
    const target = page.getByLabel('Protein target', { exact: true })
    await target.selectOption(grams)
    await expect(target).toHaveValue(grams)
    await expect(page.locator('.verdict')).toHaveText(verdict)
    await expect(page.locator('.win')).toHaveText('Break-even price€3.75')
    await expect(page.locator('.goal')).toHaveCount(1)
    await price(page).fill('')
    await expect(page.locator('.answer')).toHaveText('Pay up to €3.75')
    await price(page).fill('3.74')
  }
  await price(page).fill('3.75')
  await expect(page.locator('.verdict')).toHaveText('Same cost')
  await page.locator('.answer').click()
  await expect(page.getByRole('dialog')).toContainText('€3.75')
  await expect(page.getByRole('dialog')).not.toContainText('Already cheaper')
})

test('camera fallback, first-pack guidance and a single automatic comparison survive a trip interruption', async ({
  page,
}) => {
  await addProduct(page).click()
  await expect(page.getByText('Camera unavailable')).toBeVisible()
  await manual(page)
  await page.getByLabel('Protein (g)', { exact: true }).fill('50')
  await button(page, 'Use label').click()
  await expectSoloFooter(page)
  const heading = page.locator('.solo-insight strong')
  const hint = page.locator('.solo-insight p')
  await expect(heading).toContainText('50 g protein')
  await expect(page.locator('.price-caption')).toHaveText('Enter shelf price')
  await expect(hint).toHaveText('Enter shelf price or add a pack with a known price.')
  await page.evaluate(() => document.fonts.ready)
  const before = await hint.boundingBox()
  await price(page).fill('3')
  await expect(heading).toHaveText('Add a second product')
  await expect(hint).toHaveText('You can leave its price blank.')
  expect(await hint.boundingBox()).toEqual(before)
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await page.reload()
  await expectSoloFooter(page)
  await addProduct(page).click()
  await expect(button(page, 'Enter manually')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByPlaceholder('Leave blank to see what to pay')).toBeVisible()
  await page.getByLabel('Protein (g)', { exact: true }).fill('20')
  await button(page, 'Use label').click()
  await expect(page.locator('.verdict')).toHaveText('Pay up to €1.20')
  await expect(button(page, 'My Products')).toBeVisible()
  await expect(button(page, 'Make preferred')).toBeDisabled()
  await expect(page.locator('.price-caption')).toHaveText('Enter shelf price')
  await expect(page.locator('.ranked')).toHaveAttribute('aria-pressed', 'true')
  await expect(price(page)).toHaveValue('')
  await button(page, 'Stop comparing').click()
  await expect(page.locator('.price-caption')).toHaveText('Enter shelf price')
  await price(page).fill('1.19')
  await expect(page.locator('.slab')).toHaveCount(0)
  await page.reload()
  await expect(price(page)).toHaveValue('1.19')
  await expect(page.locator('.slab')).toHaveCount(0)
  await pack(page, '10', '0.49')
  await expect(page.locator('.ranked')).toHaveCount(2)
  await expect(page.locator('.slab')).toHaveCount(0)
})

test('unpriced packs stay visible and tapping one reverses the pair without copying the price', async ({
  page,
}) => {
  await pack(page, '50')
  await pack(page, '20')
  await expect(page.locator('.ranked')).toContainText('No price')
  await expect(page.locator('.slab')).toHaveCount(0)
  await expect(page.locator('.ranked')).toHaveAccessibleName(/^Enter price for Pack 1/)
  await expect(page.locator('.rank-hint')).toHaveText('Choose a product to compare')
  const rect = await page.locator('.ranked').boundingBox()
  await price(page).fill('1.50')
  expect(await page.locator('.ranked').boundingBox()).toEqual(rect)
  await page.getByRole('button', { name: /^See what to pay for Pack 1/ }).click()
  await expect(page.locator('.dial h1')).toHaveText('Pack 1')
  await expect(page.locator('.product-title')).toContainText('50 g protein per pack')
  await expect(price(page)).toHaveValue('')
  await expect(page.locator('.verdict')).toHaveText('Pay up to €3.75')
  await expect(page.locator('.against')).toContainText('Pack 2')
  await price(page).fill('3')
  await expect(page.locator('.verdict')).toContainText('€0.38 cheaper')
  await button(page, 'My Products').click()
  await expect(page.locator('.product-row')).toHaveCount(2)
})

test('a failed camera remembers a successful search and permits a deliberate scan retry', async ({
  page,
}) => {
  await page.route('**/api/off/search', (r) =>
    r.fulfill({
      json: { products: [{ code: '012345678905', product_name: 'Example yogurt', quantity: '500 g' }] },
    }),
  )
  await page.route('**/api/off/product', (r) =>
    r.fulfill({
      json: {
        product: {
          code: '012345678905',
          product_name: 'Example yogurt',
          quantity: '500 g',
          nutriments: { proteins_100g: 10 },
        },
      },
    }),
  )
  await addProduct(page).click()
  await expect(page.getByText('Camera unavailable')).toBeVisible()
  await button(page, 'Search products').click()
  await page.getByRole('searchbox').fill('yogurt')
  await page.getByRole('searchbox').press('Enter')
  await page.getByRole('button', { name: /Example yogurt/ }).click()
  await expect(page.locator('.dial h1')).toHaveText('Example yogurt')
  await addProduct(page).click()
  await expect(button(page, 'Search products')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Scan barcode').click()
  await expect(page.getByText('Camera unavailable')).toBeVisible()
  await button(page, 'Close').click()
  await addProduct(page).click()
  await expect(button(page, 'Search products')).toHaveAttribute('aria-pressed', 'true')
})

test('a complete label with partial price is already paired before the next keystroke', async ({ page }) => {
  await pack(page, '50', '3')
  await addProduct(page).click()
  await manual(page)
  await page.getByLabel('Protein (g)', { exact: true }).fill('20')
  await button(page, 'Full label').click()
  await expect(price(page)).toHaveAttribute('placeholder', 'Leave blank to see what to pay')
  await price(page).fill('1.')
  await button(page, 'Use label').click()
  await expect(price(page)).toHaveValue('1.')
  await expect(page.locator('.verdict')).toHaveText('Pay up to €1.20')
  const baseline = await page.locator('.ranked').boundingBox()
  await price(page).fill('1.19')
  await expect(page.locator('.verdict')).toContainText('cheaper')
  expect(await page.locator('.ranked').boundingBox()).toEqual(baseline)
  await price(page).fill('1.')
  await page.reload()
  await expect(price(page)).toHaveValue('1.19')
  await expect(page.locator('.slab')).toHaveCount(0)
})

test('reversing onto a blank pack keeps a saved trial in memory through Stop and return', async ({
  page,
}) => {
  await pack(page, '20')
  await pack(page, '50', '3')
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await price(page).fill('4')
  await page.locator('.ranked').click()
  await expect(price(page)).toHaveValue('')
  await expect(page.locator('.verdict')).toHaveText('Pay up to €1.60')
  await expect(page.locator('.ranked')).toContainText('Trial')
  await button(page, 'Stop comparing').click()
  await button(page, 'My Products').click()
  const tub = page.locator('.product-row').filter({ hasText: 'Pack 2' })
  await expect(tub).toContainText('€3.00')
  await tub.getByText('Pack 2').click()
  await expect(price(page)).toHaveValue('4.00')
  await expect(page.locator('.price-caption')).toContainText('From €3.00')
  await page.reload()
  await expect(price(page)).toHaveValue('3.00')
})

test('rapid target changes retain the final portion and the whole-pack guide', async ({ page }) => {
  const target = page.getByLabel('Protein target', { exact: true })
  await price(page).fill('3.74')
  await target.evaluate((picker: HTMLSelectElement) => {
    // Change again before the first IndexedDB transaction completes.
    for (const grams of ['10', '50', '25', '60']) {
      picker.value = grams
      picker.dispatchEvent(new Event('change', { bubbles: true }))
    }
  })
  await expect(target).toHaveValue('60')
  await expect(page.locator('.metrics')).toContainText('600 g')
  await expect(page.locator('.verdict')).toHaveText('€0.01 cheaper')
  await expect(page.locator('.win')).toHaveText('Break-even price€3.75')
  await page.reload()
  await expect(target).toHaveValue('60')
  await expect(page.locator('.win')).toHaveText('Break-even price€3.75')
})

test('a failed target change keeps the committed portion and allows retry', async ({ page }) => {
  const target = page.getByLabel('Protein target', { exact: true })
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put
      throw new DOMException('Storage full', 'QuotaExceededError')
    }
  })
  await target.selectOption('10')
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(target).toHaveValue('25')
  await expect(page.locator('.win')).toHaveText('Break-even price€3.75')
  await target.selectOption('10')
  await expect(target).toHaveValue('10')
  await expect(page.getByRole('alert')).toHaveCount(0)
})
