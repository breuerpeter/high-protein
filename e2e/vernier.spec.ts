import { test, expect, type Page } from '@playwright/test'

const action = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const amount = (page: Page) => page.getByLabel('Offer price', { exact: true })
const ruler = (page: Page) => page.getByRole('slider', { name: 'Adjust offer price' })

async function offer(page: Page, name = 'Arla Skyr Natur') {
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
  await action(page, 'Compare').click()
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
  await action(page, 'Discard').click()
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
