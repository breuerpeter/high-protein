import { test, expect, type Page } from '@playwright/test'
import { positions, addProduct, expectSoloFooter, discard } from './navigation'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const price = (page: Page) => page.getByLabel('Offer price', { exact: true })
async function enter(page: Page, protein: string, amount?: string) {
  await addProduct(page).click()
  await button(page, 'Enter manually').click()
  await page.getByLabel('Protein (g)', { exact: true }).fill(protein)
  if (amount) await page.getByLabel('Shelf price (EUR)').fill(amount)
  await button(page, 'Use label').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.dial h1')).toHaveText('Greek yogurt')
  await page.evaluate(() => document.fonts.ready)
})

test('the example has one full-width action until the first usable label, including across discard', async ({
  page,
}) => {
  const first = page.locator('.offer-actions')
  await expect(first.getByRole('button')).toHaveCount(1)
  await expect(page.locator('.price-caption')).toHaveText('Example')
  const start = button(page, 'Add first product')
  await expect(start).toHaveText('Add first product')
  expect((await start.boundingBox())!.width).toBeCloseTo((await first.boundingBox())!.width, 1)
  await start.click()
  await button(page, 'Close').click()
  await expect(start).toBeVisible()
  await enter(page, '20')
  await expectSoloFooter(page)
  await button(page, 'Edit label').click()
  await expect(button(page, 'Make preferred')).toHaveCount(0)
  await button(page, 'Discard offer').click()
  await expect(start).toBeVisible()
  await expect(button(page, 'My Products')).toHaveCount(0)
})

test('one saved pack keeps its preference as another pack leaves and rejoins the trip', async ({ page }) => {
  await enter(page, '20', '1.50')
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await expectSoloFooter(page)
  await enter(page, '50')
  await button(page, 'My Products').click()
  await button(page, 'Make preferred Pack 1').click()
  await expect(button(page, 'Unset preferred Pack 1')).toBeVisible()
  await button(page, 'Close').click()
  await discard(page)
  await expectSoloFooter(page)
  await page.reload()
  await expectSoloFooter(page)
  await enter(page, '30')
  await expect(button(page, 'Make preferred')).toBeVisible()
  await button(page, 'My Products').click()
  await expect(button(page, 'Unset preferred Pack 1')).toBeVisible()
})

test('identical bars keep distinct names across save, edits and reopening', async ({ page }) => {
  await enter(page, '20', '1.50')
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await enter(page, '20')
  await expect(page.locator('.dial h1')).toHaveText('Pack 2')
  await expect(page.locator('.against')).toContainText('Pack 1')
  await expect(page.locator('.product-title')).toContainText('20 g protein per pack')
  await expect(page.locator('.price-caption')).toHaveText('Enter shelf price')
  await price(page).fill('1.29')
  await expect(page.locator('.verdict')).toHaveText('€0.26 cheaper')
  await page.reload()
  await expect(page.locator('.dial h1')).toHaveText('Pack 2')
  await enter(page, '20', '1.00')
  await expect(page.locator('.dial h1')).toHaveText('Pack 3')
  await expect(page.locator('.ranked .peer-name')).toHaveText(['Pack 2', 'Pack 1'])
  await button(page, 'Edit label').click()
  await page.getByLabel('Name', { exact: true }).fill('Mint bar')
  await button(page, 'Use label').click()
  await price(page).fill('0.79')
  await page.reload()
  await expect(page.locator('.dial h1')).toHaveText('Mint bar')
})

test('both price orders keep first-use prompts, controls and the lone alternative in place', async ({
  page,
}) => {
  await enter(page, '20')
  await expect(page.locator('.price-caption')).toHaveText('Enter shelf price')
  const widths = [
    [320, 640],
    [390, 844],
    [1024, 840],
  ]
  for (const [width, height] of widths) {
    await page.setViewportSize({ width, height })
    const baseline = await positions(page, 'outer')
    const box = await page.locator('.pack-pair').boundingBox()
    for (const value of ['1.', '1.50', '1.23', '']) {
      await price(page).fill(value)
      await expect(page.locator('.solo-insight p')).toHaveText(
        value && value !== '1.'
          ? 'You can leave its price blank.'
          : 'Enter shelf price or add a pack with a known price.',
      )
      expect(await positions(page, 'outer')).toEqual(baseline)
      expect(await page.locator('.pack-pair').boundingBox()).toEqual(box)
    }
  }
  await enter(page, '50')
  for (const [width, height] of widths) {
    await page.setViewportSize({ width, height })
    await price(page).fill('')
    const baseline = await positions(page, 'outer')
    const details = page.locator('.ranked small')
    const previous = await details.boundingBox()
    for (const value of ['3', '3.', '3.00']) {
      await price(page).fill(value)
      await expect(page.locator('.scoreboard,.slab,.rank-hint')).toHaveCount(0)
      await expect(page.locator('.ranked')).toHaveAccessibleName(/^Compare against Pack 1/)
      expect(await details.boundingBox()).toEqual(previous)
      expect(await positions(page, 'outer')).toEqual(baseline)
    }
  }
  await page.getByRole('button', { name: /Compare against Pack 1/ }).click()
  await expect(page.locator('.verdict')).toHaveText('Pay up to €1.20')
  await expect(page.locator('.answer')).toContainText('for Pack 1')
  await expect(page.locator('.dial h1')).toHaveText('Pack 2')
  await expect(price(page)).toHaveValue('3.00')
  await expect(page.locator('.slab input')).toHaveValue('')
  await button(page, 'Stop comparing').click()
  await expect(price(page)).toHaveValue('3.00')
})

test('an empty profile never reports no local matches while searching online', async ({ page }) => {
  await page.route('**/api/off/search', (route) =>
    route.fulfill({ json: { products: [{ code: '012345678905', product_name: 'Yogurt' }] } }),
  )
  await addProduct(page).click()
  await button(page, 'Search products').click()
  const input = page.getByRole('searchbox')
  await input.fill('Yogurt')
  await expect(page.getByText('No local matches.')).toHaveCount(0)
  await input.press('Enter')
  await expect(page.getByRole('button', { name: /Yogurt/ })).toBeVisible()
  await expect(page.getByText('No local matches.')).toHaveCount(0)
})
