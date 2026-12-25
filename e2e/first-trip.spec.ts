import { expect, test, type Page } from '@playwright/test'
import { addProduct, expectSoloFooter, openSearch, positions } from './navigation'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const price = (page: Page) => page.getByLabel('Offer price', { exact: true })
const theBar = '034000470693'
const yogurt = '012345678905'
async function scan(page: Page, code: string) {
  await addProduct(page).click()
  await page.getByLabel('Barcode', { exact: true }).fill(code)
  await button(page, 'Use barcode').click()
  await expect(page.locator('.dial h1')).toHaveText(code === yogurt ? 'Plain yogurt' : 'Cocoa bar')
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/off/product', (route) => {
    const { code } = route.request().postDataJSON()
    const tub = code === yogurt
    return route.fulfill({
      json: {
        product: {
          code,
          product_name: tub ? 'Plain yogurt' : 'Cocoa bar',
          quantity: tub ? '500 g' : '50 g',
          nutriments: { proteins_100g: tub ? 10 : 40, ...(tub && { 'energy-kcal_100g': 60 }) },
        },
      },
    })
  })
  await page.goto('/')
  await expect(page.locator('.dial h1')).toHaveText('Greek yogurt')
})
test('compares two scans without saving, keeps the price blank and the layout still', async ({ page }) => {
  const dialogs: string[] = []
  page.on('dialog', (d) => {
    dialogs.push(d.message())
    void d.dismiss()
  })
  await scan(page, yogurt)
  await expect(page.locator('.ranked')).toHaveCount(0)
  await expect(page.locator('.solo-insight')).toContainText('50 g protein')
  await price(page).fill('3')
  await expect(page.locator('.metrics')).toContainText('€1.50')
  await scan(page, theBar)
  const reference = page.getByRole('region', { name: 'Comparing with Plain yogurt' }).locator('.against')
  await expect(reference.locator('b')).toHaveText('Plain yogurt')
  await expect(reference.locator('small,.star')).toHaveCount(0)
  await expect(page.locator('.scoreboard,.ranked')).toHaveCount(0)
  // The bar provides 20 g vs. 50 g in the €3 tub. Break-even is €3 × 20 / 50.
  await expect(page.locator('.answer')).toHaveText('Pay up to €1.20')
  await expect(page.locator('.price-caption')).toHaveText('Enter shelf price')
  await expect(price(page)).toHaveAccessibleDescription('Enter shelf price')
  await expect(page.locator('.answer small,.win')).toHaveCount(0)
  await expect(price(page)).toHaveValue('')
  await page.locator('.answer').click()
  for (const detail of ['€1.20', '500 g', '€3.00', 'This trip'])
    await expect(page.getByRole('dialog')).toContainText(detail)
  await button(page, 'Close').click()
  await expect(price(page)).toHaveValue('')
  await expect(page.getByRole('button', { name: /Try .*price|Try .*per pack/ })).toHaveCount(0)
  await expect(page.locator('.metrics')).not.toContainText('kcal')
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [320, 680],
    [390, 844],
    [1024, 840],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    await price(page).fill('')
    const baseline = await positions(page, 'outer')
    const compact = (await page.locator('.slab').boundingBox())!
    const unpriced = (await page.locator('.answer').boundingBox())!
    expect(unpriced.height).toBeGreaterThanOrEqual(44)
    const verdict = (await page.locator('.verdict').boundingBox())!
    expect(Math.abs(verdict.y + verdict.height / 2 - unpriced.y - unpriced.height / 2)).toBeLessThan(4)
    for (const [value, result] of [
      ['1.', 'Pay up to'],
      ['1.19', 'cheaper'],
      ['1.20', 'Same cost'],
      ['1.21', 'more'],
      ['10', 'more'],
      ['', 'Pay up to'],
    ]) {
      await price(page).fill(value)
      await expect(page.locator('.verdict')).toContainText(result)
      expect(await positions(page, 'outer'), width + ' at ' + value).toEqual(baseline)
      if (value === '1.20') {
        const last = (await page.locator('.win').boundingBox())!
        const full = (await page.locator('.slab').boundingBox())!
        expect(full.height - compact.height).toBe(last.height)
      }
    }
  }
  await price(page).fill('1.20')
  await page.getByRole('slider').press('ArrowLeft')
  await expect(price(page)).toHaveValue('1.19')
  await expect(page.locator('.verdict')).toContainText('cheaper')
  await expect(page.locator('.win')).toContainText('Break-even price')
  await expect(page.locator('.win')).toContainText('€1.20')
  await page.locator('.win').click()
  await expect(price(page)).toHaveValue('1.19')
  expect(dialogs).toEqual([])
})

test('temporary packs survive a reload and barcode reuse but only explicitly saved items enter a backup or last past expiry', async ({
  page,
  context,
}) => {
  await scan(page, yogurt)
  await price(page).fill('3.00')
  await scan(page, theBar)
  await expect(page.locator('.against')).toContainText('Plain yogurt')
  await expect(page.locator('main[title="Ready offline"]')).toBeAttached()
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.dial h1')).toHaveText('Cocoa bar')
  await expect(page.locator('.slab,.scoreboard')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Compare against Plain yogurt/ })).toBeVisible()
  await scan(page, yogurt)
  await expect(price(page)).toHaveValue('3.00')
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toContainText('Saved')
  await button(page, 'My Products').click()
  await expect(page.locator('.product-row')).toHaveCount(2)
  await expect(page.getByRole('dialog')).toContainText('This trip')
  await expect(page.getByRole('dialog')).toContainText('24 hours')
  await button(page, 'Close').click()
  await button(page, 'Settings').click()
  const file = page.waitForEvent('download')
  await button(page, 'Export backup').click()
  const stream = await (await file).createReadStream()
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  const backup = JSON.parse(Buffer.concat(chunks).toString())
  expect(backup.products).toMatchObject([{ name: 'Plain yogurt', priceCents: 300 }])
  await button(page, 'Close').click()
  await page.clock.install()
  await page.clock.fastForward(24 * 60 * 60 * 1000 + 1000)
  await button(page, 'My Products').click()
  await expect(page.locator('.product-row')).toHaveCount(2)
  await page.reload()
  await expect(page.locator('.dial h1')).toHaveText('Plain yogurt')
  await expectSoloFooter(page)
  await expect(page.locator('.ranked')).toHaveCount(0)
  await openSearch(page)
  await expect(page.locator('.product-row')).toHaveCount(1)
  await expect(page.locator('.product-row')).toContainText('Plain yogurt')
  await expect(page.getByRole('dialog')).not.toContainText('This trip')
})

test('cancelling a full label leaves a temporary comparison intact', async ({ page }) => {
  await scan(page, yogurt)
  await price(page).fill('3.00')
  await scan(page, theBar)
  await expect(page.locator('.against')).toContainText('Plain yogurt')
  await price(page).fill('1.19')
  await button(page, 'Add product').click()
  await button(page, 'Enter manually').click()
  await button(page, 'Full label').click()
  await button(page, 'Close').click()
  await expect(price(page)).toHaveValue('1.19')
  await expect(page.locator('.verdict')).toContainText('cheaper')
})

test('keeps printed servings after editing, saving and reopening a counted pack', async ({ page }) => {
  await button(page, 'Add first product').click()
  await button(page, 'Enter manually').click()
  await page.getByLabel('Protein on the label').selectOption({ label: 'Per serving' })
  await page.getByLabel('Protein (g)', { exact: true }).fill('10')
  await page.getByLabel('Servings in pack').fill('2')
  await button(page, 'Use label').click()
  await price(page).fill('1.20')
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await page.reload()
  await expect(page.locator('.metrics')).toContainText('1.25 packs')
  await button(page, 'Edit label').click()
  await page.getByLabel('Usable grams').fill('50')
  await page.getByLabel('Name', { exact: true }).fill('Snack')
  await page.getByLabel('Energy (kcal)').fill('100')
  await button(page, 'Save details').click()
  // The dial previews draft values before the write completes. Wait for the editor to close.
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.metrics')).toContainText('250 kcal')
  await expect(page.locator('.metrics')).toContainText('63 g')
  await page.reload()
  await expect(page.locator('.dial h1')).toHaveText('Snack')
  await expect(page.locator('.metrics')).toContainText('€1.50')
})
