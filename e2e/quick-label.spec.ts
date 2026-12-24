import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true })

test.beforeEach(async ({ page }) => {
  await page.route('https://api.frankfurter.dev/**', (route) => route.fulfill({ status: 503 }))
  await page.goto('/')
  await button(page, 'Add first product').click()
  await button(page, 'Enter manually').click()
})

test('one pack needs only protein and a price can be supplied later', async ({ page }) => {
  await expect(field(page, 'Protein on the label')).toHaveValue('Per pack')
  await expect(button(page, 'Use label')).toBeDisabled()
  await expect(field(page, 'Pack weight')).toHaveCount(0)
  await expect(field(page, 'Servings in pack')).toHaveCount(0)
  await field(page, 'Protein (g)').fill('20')
  await button(page, 'Use label').click()
  await expect(field(page, 'Offer price')).toHaveValue('')
  await field(page, 'Offer price').fill('1.20')
  await expect(page.locator('.metrics')).toContainText('€1.50')
  await expect(page.locator('.metrics')).not.toContainText('0 kcal')
})

test('a count is required for per-serving entry and decimal counts are allowed', async ({ page }) => {
  await field(page, 'Protein on the label').selectOption({ label: 'Per serving' })
  await field(page, 'Protein (g)').fill('8')
  await expect(button(page, 'Use label')).toBeDisabled()
  await field(page, 'Servings in pack').fill('0')
  await expect(button(page, 'Use label')).toBeDisabled()
  await field(page, 'Servings in pack').fill('2,5')
  const price = field(page, 'Shelf price (EUR)')
  await price.fill('1,2')
  await page.evaluate(() => document.fonts.ready)
  const before = await price.boundingBox()
  await price.fill('1,234')
  await expect(button(page, 'Use label')).toBeDisabled()
  await expect(price).toHaveAttribute('aria-invalid', 'true')
  expect(await price.boundingBox()).toEqual(before)
  await price.fill('1,20')
  await button(page, 'Use label').click()
  await expect(page.locator('.metrics')).toContainText('€1.50')
})

for (const [unit, amount, cost] of [
  ['g', '50', '€1.50'],
  ['kg', '0,05', '€1.50'],
  ['oz', '2', '€1.32'],
  ['lb', '0.125', '€1.32'],
]) {
  test('per 100 g accepts a pack weight in ' + unit, async ({ page }) => {
    await field(page, 'Protein on the label').selectOption({ label: 'Per 100 g' })
    await field(page, 'Protein (g)').fill('40')
    await expect(button(page, 'Use label')).toBeDisabled()
    await field(page, 'Weight unit').selectOption(unit)
    await field(page, 'Pack weight').fill(amount)
    await field(page, 'Shelf price (EUR)').fill('1.20')
    await button(page, 'Use label').click()
    // 2 oz = 1/8 lb = 56.69904625 g. At 40% protein 25 g costs €1.3228.
    await expect(page.locator('.metrics')).toContainText(cost)
  })
}

test('Full label keeps the serving basis and partial data together', async ({ page }) => {
  await field(page, 'Protein on the label').selectOption({ label: 'Per serving' })
  await field(page, 'Protein (g)').fill('10')
  await field(page, 'Shelf price (EUR)').fill('1.20')
  await button(page, 'Full label').click()
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect(field(page, 'Protein (g)')).toHaveValue('10')
  await expect(field(page, 'Offer price')).toHaveValue('1.20')
  await expect(button(page, 'Use label')).toBeDisabled()
  await field(page, 'Servings in pack').fill('2')
  await button(page, 'Use label').click()
  await expect(page.locator('.metrics')).toContainText('€1.50')
})

test.describe('missing region', () => {
  test.use({ locale: 'en' })
  test('choose the currency before entering the first price', async ({ page }) => {
    await field(page, 'Protein (g)').fill('20')
    await expect(field(page, 'Shelf price')).toBeDisabled()
    await field(page, 'Currency').selectOption('JPY')
    const price = field(page, 'Shelf price (JPY)')
    await price.fill('100.1')
    await expect(button(page, 'Use label')).toBeDisabled()
    await price.fill('100')
    await button(page, 'Use label').click()
    await expect(page.locator('.metrics')).toContainText('¥125')
  })
})

test.describe('unsupported region', () => {
  test.use({ locale: 'es-AR' })
  test('an unpriced pack keeps an accessible currency choice on the dial', async ({ page }) => {
    await field(page, 'Protein (g)').fill('20')
    await button(page, 'Use label').click()
    const picker = field(page, 'Currency')
    const ink = await page.locator('body').evaluate((node) => getComputedStyle(node).color)
    await expect(picker).toHaveCSS('color', ink)
    await expect(field(page, 'Offer price')).toBeDisabled()
    await picker.selectOption('EUR')
    await field(page, 'Offer price').fill('1.2')
    await field(page, 'Offer price').blur()
    await expect(field(page, 'Offer price')).toHaveValue('1,20')
    await expect(page.locator('.metrics')).toContainText('€1,50')
  })
})
