import { openSearch, discard } from './navigation'
import { test, expect, type Page } from '@playwright/test'

const action = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const amount = (page: Page) => page.getByLabel('Offer price', { exact: true })
const ruler = (page: Page) => page.getByRole('slider', { name: 'Adjust offer price' })

async function offer(page: Page, name = 'Arla Skyr Natur') {
  await openSearch(page)
  await page.getByRole('searchbox').fill(name)
  await page.locator('.product-row .item').first().click()
  await expect(amount(page)).toBeFocused()
}

test('the tab and install icons carry the identity and the controls sit below the comparison', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page).toHaveTitle('proteinz')
  await expect(page.locator('header button, .brand, img[src="/mark.svg"]')).toHaveCount(0)
  await expect(page.locator('link[rel=icon][type="image/svg+xml"]')).toHaveAttribute('href', '/mark.svg')
  await offer(page)
  await amount(page).fill('1.10')
  await expect(page.locator('body')).not.toContainText('proteinz')
  await expect(
    page.getByRole('button', { name: /one cent|add a cent|subtract a cent|^[+−-]$/i }),
  ).toHaveCount(0)
  const nav = page.getByRole('navigation')
  for (const width of [320, 390, 430]) {
    await page.setViewportSize({ width, height: 740 })
    const rects = await nav
      .locator('button')
      .evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().toJSON()))
    expect(rects).toHaveLength(5)
    for (const r of rects) {
      expect(r.width).toBeGreaterThanOrEqual(44)
      expect(r.height).toBeGreaterThanOrEqual(44)
      expect(r.y).toBeGreaterThan(630)
      expect(r.bottom).toBeLessThanOrEqual(740)
      expect(r.x).toBeGreaterThanOrEqual(0)
      expect(r.right).toBeLessThanOrEqual(width)
    }
  }
  await expect(nav.getByRole('button').first()).toHaveAccessibleName('My Products')
  await expect(action(page, 'Save product').locator('svg.lucide-check')).toBeVisible()
  await action(page, 'Settings').click()
  await action(page, 'Close').click()
  await action(page, 'My Products').click()
  await action(page, 'Close').click()
  await expect(amount(page)).toHaveValue('1.10')
  await action(page, 'Scan barcode').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  await expect(amount(page)).toHaveValue('1.10')
})

test('drag, tap and keyboard step through the last winning cent without saving', async ({ page }) => {
  await page.goto('/')
  await offer(page, 'ja! Skyr Natur')
  await amount(page).fill('1.29')
  await action(page, 'Make preferred').click()
  await action(page, 'Done').click()
  await offer(page)
  await expect(amount(page)).toHaveValue('')
  await expect(action(page, 'Save product')).toBeDisabled()
  await amount(page).fill('1.10')
  const scale = ruler(page)
  await expect(scale).toHaveAttribute('aria-valuetext', '€1.10')
  const rect = (await scale.boundingBox())!
  const x = rect.x + rect.width / 2
  const y = rect.y + rect.height * 0.8
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - (rect.width * 10) / 44, y, { steps: 5 })
  await page.mouse.up()
  await expect(amount(page)).toHaveValue('1.20')
  await expect(page.locator('.metrics')).toContainText('€0.61')
  await expect(page.locator('.ranking').first()).toContainText('1 of 2')
  await scale.press('ArrowRight')
  await expect(amount(page)).toHaveValue('1.21')
  await expect(page.locator('.metrics')).toContainText('€0.61')
  await expect(page.locator('.ranking').first()).toContainText('2 of 2')
  await page.mouse.click(x - rect.width / 44, y)
  await expect(amount(page)).toHaveValue('1.20')
  await expect(page.getByLabel('Rank by')).toHaveCount(1)
  await page.locator('.ranking').first().click()
  await expect(page.getByRole('dialog')).not.toContainText('Rank by')
  await expect(page.getByRole('dialog').getByRole('combobox')).toHaveCount(0)
  await action(page, 'Close').click()
  await discard(page)
  await action(page, 'My Products').click()
  await expect(page.locator('.product-row')).toHaveCount(1)
  await expect(page.locator('.product-row')).toContainText('€1.29')
})

test('scanning from an offer protects unsaved entries and can open a different label', async ({
  page,
  context,
}) => {
  await page.goto('/')
  await expect(page.getByTitle('Ready offline')).toBeVisible()
  await context.setOffline(true)
  await offer(page)
  await amount(page).fill('1.99')
  for (const replace of [false, true]) {
    await action(page, 'Scan barcode').click()
    await page.getByLabel('Barcode', { exact: true }).fill('96385074')
    page.once('dialog', (d) => (replace ? d.accept() : d.dismiss()))
    await action(page, 'Use barcode').click()
    if (!replace) await expect(amount(page)).toHaveValue('1.99')
  }
  await expect(page.getByLabel('Barcode', { exact: true })).toHaveValue('96385074')
  await expect(amount(page)).toHaveValue('')
})
test('trying a winning price only changes the draft and is unavailable on the save receipt', async ({
  page,
}) => {
  await page.goto('/')
  await offer(page, 'ja! Skyr Natur')
  await amount(page).fill('1.29')
  await action(page, 'Make preferred').click()
  await action(page, 'Done').click()
  await offer(page)
  await expect(ruler(page)).toHaveAttribute('aria-valuetext', 'Example €1.99')
  await expect(amount(page)).toHaveValue('')
  await action(page, 'Prices to beat').click()
  await action(page, 'Try €1.20').click()
  await expect(amount(page)).toHaveValue('1.20')
  await expect(page.locator('.ranking').first()).toContainText('1 of 2')
  await action(page, 'Save product').click()
  await expect(ruler(page)).toHaveAttribute('aria-disabled', 'true')
  await action(page, 'Prices to beat').click()
  await expect(page.getByRole('dialog').getByRole('button', { name: /^Try / })).toHaveCount(0)
  await action(page, 'Close').click()
  await action(page, 'Done').click()
  await action(page, 'My Products').click()
  await expect(page.locator('.product-row').filter({ hasText: 'Arla Skyr Natur' })).toContainText('€1.20')
  await expect(page.locator('.product-row').filter({ hasText: 'ja! Skyr Natur' })).toContainText('€1.29')
})

test('matches the original Vernier dial on phone and the equal desktop panels', async ({ page }) => {
  await page.goto('/')
  await offer(page)
  await amount(page).fill('1.10')
  await amount(page).blur()
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.product-title')).toContainText('450 g pack · 11 g protein, 63 kcal / 100 g')
  await expect(page.locator('.price-caption')).toHaveText('Offer')
  await expect(page.locator('.offer-summary')).not.toContainText('Discard offer')
  await expect(page.locator('.price-ruler')).toHaveCSS('height', '71px')
  await expect(page.locator('.result-unit')).toHaveCSS('min-height', '66px')
  await expect(page.locator('.offer-actions button').first()).toHaveCSS('height', '54px')
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(page.locator('.offer-grid')).toHaveCSS('width', '1030px')
  await expect(page.locator('.dial')).toHaveCSS('width', '515px')
  await expect(page.locator('.price-ruler')).toHaveCSS('height', '101px')
  await expect(amount(page)).toHaveCSS('font-size', '105px')
  await action(page, 'My Products').click()
  await expect(page.getByRole('dialog', { name: 'My Products' })).toBeVisible()
  await expect(page.locator('.dial')).toBeVisible()
  await action(page, 'Close').click()
  await expect(amount(page)).toHaveValue('1.10')
})

test('opens the working example without seeding My Products, then reopens the last saved selection', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.locator('.price-caption')).toHaveText('Example offer')
  await expect(amount(page)).toHaveAccessibleDescription('Example offer')
  await expect(amount(page)).toHaveValue('1.10')
  await expect(amount(page)).not.toBeFocused()
  await expect(page.locator('.result-verdict')).toHaveText('€0.05 cheaper')
  await expect(page.locator('.ranking').last()).toContainText('2 of 4')
  await ruler(page).press('ArrowRight')
  await action(page, 'My Products').click()
  await expect(page.getByText('No products yet')).toBeVisible()
  await action(page, 'Close').click()
  await expect(amount(page)).toHaveValue('1.11')
  await action(page, 'Save product').click()
  await action(page, 'Done').click()
  await action(page, 'My Products').click()
  await expect(page.locator('.product-row')).toHaveCount(1)
  await action(page, 'Search products').click()
  await page.getByRole('searchbox').fill('ja! Skyr Natur')
  await page.locator('.product-row .item').first().click()
  await amount(page).fill('1.29')
  await action(page, 'Make preferred').click()
  await action(page, 'Done').click()
  await page.reload()
  await expect(amount(page)).toHaveValue('1.29')
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await action(page, 'My Products').click()
  await page.locator('.product-row .item').filter({ hasText: 'Arla' }).click()
  await amount(page).fill('2.77')
  await page.reload()
  await expect(amount(page)).toHaveValue('1.11')
  await expect(page.getByRole('heading', { name: 'Arla Skyr Natur' })).toBeVisible()
  await expect(page.locator('.ranking').last()).toContainText('of 2')
})

test('editing a label opens a sheet over the dial and preserves the offer price', async ({ page }) => {
  await page.goto('/')
  await offer(page)
  await amount(page).fill('1.10')
  await action(page, 'Edit label').click()
  const sheet = page.getByRole('dialog', { name: 'Edit label' })
  await expect(sheet).toBeVisible()
  await expect(page.locator('.dial')).toBeVisible()
  await sheet.getByLabel('Name', { exact: true }).fill('My skyr')
  await sheet.getByLabel('Energy (kcal)', { exact: true }).fill('63.125')
  await action(page, 'Close label').click()
  await expect(page.getByRole('heading', { name: 'My skyr' })).toBeVisible()
  await expect(page.locator('.product-title')).toContainText('63.125 kcal / 100 g')
  await expect(amount(page)).toHaveValue('1.10')
})

test('starting with a usual product leaves the unedited demo behind', async ({ page }) => {
  await page.goto('/')
  await openSearch(page)
  await action(page, 'Add your usual product').click()
  await page.locator('.product-row .item').filter({ hasText: 'ja! Skyr Natur' }).first().click()
  await amount(page).fill('1.29')
  await action(page, 'Make preferred').click()
  await action(page, 'Done').click()
  await expect(amount(page)).toHaveValue('1.29')
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await expect(page.locator('.product-title')).toContainText('ja! Skyr Natur')
})

test('offline status fits above the bottom controls and a missing conversion cannot save an invisible price', async ({
  page,
  context,
}) => {
  await page.goto('/')
  await expect(page.getByTitle('Ready offline')).toBeVisible()
  await context.setOffline(true)
  await expect(page.getByRole('status')).toHaveText('Offline')
  await expect(action(page, 'Scan barcode')).toBeInViewport({ ratio: 1 })
  await action(page, 'Settings').click()
  await page.getByLabel('Currency').selectOption('USD')
  await action(page, 'Close').click()
  await expect(amount(page)).toHaveValue('')
  await expect(action(page, 'Save product')).toBeDisabled()
  await amount(page).fill('2.25')
  await expect(action(page, 'Save product')).toBeEnabled()
})

test('a saved price and a trial offer share one uppercase caption and keep the date in Prices to beat', async ({
  page,
}) => {
  await page.goto('/')
  await offer(page, 'ja! Skyr Natur')
  await amount(page).fill('1.29')
  await action(page, 'Make preferred').click()
  await action(page, 'Done').click()
  const caption = page.locator('.price-caption')
  await expect(caption).toHaveText('Saved')
  await expect(amount(page)).toHaveAccessibleDescription('Saved')
  await amount(page).fill('0.99')
  await expect(amount(page)).toHaveAccessibleDescription('Saved €1.29')
  await expect(caption.locator('label')).toHaveText('Offer')
  await expect(caption.locator('span')).toHaveText('Saved €1.29')
  const fonts = await caption.locator('label, span').evaluateAll((nodes) =>
    nodes.map((node) => {
      const css = getComputedStyle(node)
      return [css.fontFamily, css.fontSize, css.fontWeight, css.letterSpacing, css.textTransform, css.color]
    }),
  )
  expect(fonts[0][4]).toBe('uppercase')
  expect(fonts[1]).toEqual(fonts[0])
  await action(page, 'Prices to beat').click()
  await expect(page.locator('.result-ref')).toContainText(/\d{1,2} [A-Z][a-z]+ \d{4}/)
  await action(page, 'Close').click()
  await action(page, 'Reset price').click()
  await expect(caption).toHaveText('Saved')
  await expect(amount(page)).toHaveValue('1.29')
})

test('dial color follows the equal-protein cost gap and the selected comparison', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const dial = page.locator('.dial')
  const tints = () =>
    dial.evaluate((el) =>
      ['::before', '::after'].map((pseudo) => Number(getComputedStyle(el, pseudo).opacity)),
    )
  const duration = () =>
    dial.evaluate((el) => parseFloat(getComputedStyle(el, '::before').transitionDuration))
  expect(await duration()).toBe(0)
  await amount(page).fill('0.80')
  expect(await tints()).toEqual([1, 0])
  await amount(page).fill('1.10')
  // An 8.7% saving uses about 35% of the 25% color range.
  expect((await tints())[0]).toBeCloseTo(0.348, 2)
  await amount(page).fill('1.20')
  expect((await tints())[0]).toBeGreaterThan(0)
  await ruler(page).press('ArrowRight')
  expect((await tints())[1]).toBeGreaterThan(0)
  await amount(page).fill('1.80')
  expect(await tints()).toEqual([0, 1])
  await amount(page).fill('')
  expect(await tints()).toEqual([0, 0])
  await amount(page).fill('1.10')
  await page.locator('.ranking').last().click()
  await page
    .getByRole('dialog', { name: 'All products' })
    .getByRole('button', { name: /Speisequark/ })
    .click()
  await action(page, 'Close').click()
  expect((await tints())[1]).toBeGreaterThan(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  expect(await duration()).toBeGreaterThan(0)
  await amount(page).fill('0.65')
  await expect.poll(tints).toEqual([1, 0])
})
