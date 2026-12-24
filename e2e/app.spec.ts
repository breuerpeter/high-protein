import { expect, test, type Page } from '@playwright/test'
import { discard, openSearch } from './navigation'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const price = (page: Page) => page.getByLabel('Offer price', { exact: true })
async function choose(page: Page, name: string, amount: string) {
  await openSearch(page)
  await chooseInPicker(page, name, amount)
}

async function chooseInPicker(page: Page, name: string, amount: string) {
  await page.getByRole('searchbox').fill(name)
  await page
    .locator('.product-row')
    .getByRole('button', { name: new RegExp(name, 'i') })
    .first()
    .click()
  await expect(price(page)).toBeFocused()
  await price(page).fill(amount)
}
async function seed(page: Page) {
  for (const [name, value, action] of [
    ['ja! Skyr Natur', '1.29', 'Make preferred'],
    ['Arla Der Cremige', '1.99', 'Save product'],
    ['Speisequark', '1.19', 'Save product'],
  ]) {
    await choose(page, name, value)
    await button(page, action).click()
    await expect(page.locator('.price-caption')).toHaveText('Saved')
  }
}
test.beforeEach(async ({ page }) => {
  await page.goto('/')
})
test('new profile and all examples', async ({ page }) => {
  await openSearch(page)
  await button(page, 'Browse 33 examples').click()
  await expect(page.locator('.product-row')).toHaveCount(33)
  await page.getByLabel('Filter products').selectOption('0')
  await expect(page.locator('.product-row')).toHaveCount(3)
  await button(page, 'Browse 33 examples').click()
  await expect(page.locator('.product-row')).toHaveCount(33)
  await button(page, 'Browse 33 examples').click()
  await chooseInPicker(page, 'Arla Skyr Natur', '1,10')
  await expect(page.getByText('€0.56', { exact: true }).first()).toBeVisible()
  await expect(page.locator('.scoreboard')).toHaveCount(0)
  await expect(page.getByLabel('Rank by')).toHaveCount(0)
  await expect(page.getByText('1 of 1')).toHaveCount(0)
  await discard(page)
  await page.getByRole('button', { name: 'My Products', exact: true }).click()
  await expect(page.getByText('No products yet')).toBeVisible()
})
test('examples are a local Search filter, keeping the query and separating pack from portion prices', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await choose(page, 'Arla Der Cremige Natur', '1.10')
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await openSearch(page)
  const sheet = page.getByRole('dialog', { name: 'Add product' })
  const field = sheet.getByRole('searchbox')
  const examples = button(page, 'Browse 33 examples')
  const rows = sheet.locator('.product-row')
  await expect(sheet.getByRole('group', { name: 'Add method' }).getByRole('button')).toHaveCount(3)
  await expect(examples).toHaveAttribute('aria-pressed', 'false')
  await field.fill('Arla')
  await expect(sheet).toContainText('Pack prices')
  const before = await sheet.locator('.search').boundingBox()
  await expect(rows.first()).toContainText('€1.10')
  await examples.click()
  await expect(examples).toHaveAttribute('aria-pressed', 'true')
  await expect(field).toHaveValue('Arla')
  expect(await sheet.locator('.search').boundingBox()).toEqual(before)
  await expect(button(page, 'Search Open Food Facts')).toHaveCount(0)
  await expect(rows).toHaveCount(2)
  await expect(sheet).toContainText('Per 25 g protein')
  // The example costs €1.99 for 49.5 g protein, €1.01 per 25 g.
  await expect(rows.first()).toContainText('€1.01')
  await sheet.getByLabel('Sort by').selectOption('calories')
  await expect(rows.first().locator('.amount b')).toContainText('143 kcal')
  await sheet.getByLabel('Filter products').selectOption('1')
  await expect(rows).toHaveCount(0)
  await examples.click()
  await expect(rows).toHaveCount(2)
  await expect(field).toHaveValue('Arla')
  await expect(rows.first()).toContainText('€1.10')
  await field.fill('Cremige')
  await expect(sheet).toContainText('Saved pack prices')
  await field.fill('ja!')
  await expect(sheet).toContainText('Example pack prices')
  await expect(button(page, 'Search Open Food Facts')).toBeVisible()
  expect(await sheet.evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual(320)
})

test('three-way results, live simulation and threshold precision', async ({ page }) => {
  await seed(page)
  await choose(page, 'Arla Skyr Natur', '1.99')
  await page.getByRole('button', { name: /Compare against ja! Skyr Natur/ }).click()
  const requests: string[] = []
  page.on('request', (r) => requests.push(r.url()))
  await page.evaluate(() => {
    const write = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      document.body.dataset.wrote = 'yes'
      return write.apply(this, args)
    }
  })
  const history = await page.evaluate(() => window.history.length)
  for (const [input, cost, skyr, all] of [
    ['1.99', '€1.01', 2, 3],
    ['1,10', '€0.56', 1, 2],
    ['0.99', '€0.50', 1, 1],
  ]) {
    await price(page).fill(String(input))
    await expect(price(page)).toBeFocused()
    await expect(page.locator('.metrics')).toContainText(String(cost))
    await expect(page.locator('.metrics')).toContainText('143')
    await expect(page.locator('.metrics')).toContainText('227')
    await expect(page.getByText(skyr + ' of 3')).toBeVisible()
    await expect(page.getByText(all + ' of 4')).toBeVisible()
    await expect(page.locator('.slab')).toContainText('€1.18')
    if (skyr === 1 && all === 2) {
      await expect(page.locator('.verdict')).toHaveText('€0.05 cheaper')
      await expect(page.locator('.answer')).toContainText('10 fewer kcal')
    }
  }
  for (const incomplete of ['', '1,', '0', '-1', '1.101']) {
    await price(page).fill(incomplete)
    await expect(page.locator('.metrics')).not.toContainText('€0.50')
    await expect(page.locator('.slab')).toContainText('€1.18')
    await expect(button(page, 'Save product')).toBeDisabled()
  }
  expect(requests).toEqual([])
  expect(await page.evaluate(() => [window.history.length, document.body.dataset.wrote])).toEqual([
    history,
    undefined,
  ])
  await price(page).fill('1.10')
  for (const [peer, maximum] of [
    [/Arla Der Cremige/, '€2.54'],
    [/Speisequark/, '€0.97'],
    [/ja! Skyr Natur/, '€1.18'],
  ] as const) {
    await page.locator('.rank-list').getByRole('button', { name: peer }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('.win')).toContainText(maximum)
    await expect(price(page)).toHaveValue('1.10')
  }
  await page.getByLabel('Rank by').selectOption('calories')
  await expect(page.getByText('1 of 4')).toBeVisible()
  await page.getByLabel('Rank by').selectOption('balanced')
  await page.getByRole('button', { name: /Head to head/ }).click()
  await expect(page.getByRole('row', { name: /Balanced index/ }).locator('td')).toHaveText(['106.6', '100.0'])
  await button(page, 'Close').click()
  await discard(page)
  await page.reload()
  await button(page, 'My Products').click()
  await expect(page.locator('.product-row')).toHaveCount(3)
})
test('selecting a favorite in Rankings keeps an unsaved offer while reviewing My Products', async ({
  page,
}) => {
  await choose(page, 'ja! Skyr Natur', '1.29')
  await button(page, 'Make preferred').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await choose(page, 'Arla Skyr Natur', '1.10')
  await expect(page.locator('.slab')).toHaveCount(0)
  await page.getByRole('button', { name: /Compare against ja! Skyr Natur/ }).click()
  await expect(price(page)).toHaveValue('1.10')
  await expect(page.locator('.answer')).toHaveAccessibleName(/€0.05 cheaper · 10 fewer kcal/)
  await button(page, 'My Products').click()
  await expect(page.locator('.product-row')).toHaveCount(1)
  page.once('dialog', (d) => d.dismiss())
  await page.locator('.product-row .item').click()
  await button(page, 'Close').click()
  await expect(price(page)).toHaveValue('1.10')
  await expect(page.locator('.slab')).toContainText('ja! Skyr Natur')
})
test('simple keyboard input at 320px with a long label and 200% zoom equivalent', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 560 })
  await openSearch(page)
  await button(page, 'Enter manually').click()
  await page.getByLabel('Name', { exact: true }).fill('ÜberlangePackungsbezeichnung'.repeat(12))
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption('9')
  await page.getByLabel('Usable grams').fill('150')
  await page.getByLabel('Protein (g)', { exact: true }).fill('26')
  await page.getByLabel('Energy (kcal)').fill('115')
  await price(page).fill('1.59')
  await button(page, 'Use label').click()
  await expect(page.locator('.metrics')).toContainText('drained')
  await expect(page.locator('.product-title')).toContainText('Überlange')
  await expect(page.locator('.product-title')).toContainText('150 g drained')
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320)
})
test('known pack and values stay in place as the keyboard opens', async ({ page }) => {
  await seed(page)
  await choose(page, 'Arla Skyr Natur', '1.10')
  await page.getByRole('button', { name: /Compare against ja! Skyr Natur/ }).click()
  await price(page).focus()
  await page.setViewportSize({ width: 390, height: 425 })
  await expect(price(page)).toBeFocused()
  const win = page.locator('.slab .win')
  await expect(win).toBeInViewport({ ratio: 0.9 })
  // Intersection alone also passes when the bottom actions cover the winning price.
  expect(
    await win.evaluate((el) => {
      const { x, y, width, height } = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(x + width / 2, y + height / 2))
    }),
  ).toBe(true)
  const y = (await price(page).boundingBox())!.y
  await price(page).press('Home')
  await price(page).press('Delete')
  await price(page).press('1')
  expect((await price(page).boundingBox())!.y).toBe(y)
  expect(await price(page).evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(1)
})
test('a saved barcode entered while reviewing another label never duplicates a pack', async ({ page }) => {
  await openSearch(page)
  await button(page, 'Enter manually').click()
  const field = (name: string) => page.getByLabel(name, { exact: true })
  await field('Name').fill('Example')
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption('0')
  await field('Usable grams').fill('500')
  await field('Protein (g)').fill('10')
  await field('Energy (kcal)').fill('60')
  await field('Barcode').fill('96385074')
  await price(page).fill('1.50')
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await choose(page, 'Arla Skyr Natur', '1.10')
  await button(page, 'Edit label').click()
  await field('Barcode').fill('00000096385074')
  await expect(button(page, 'Save product')).toBeDisabled()
  await expect(page.getByText(/Barcode saved for Example/)).toBeVisible()
  await expect(button(page, 'Open saved product')).toBeVisible()
  page.once('dialog', (d) => d.accept())
  await button(page, 'Open saved product').click()
  await expect(price(page)).toHaveValue('1.10')
  await expect(page.locator('.scoreboard')).toHaveCount(0)
  await expect(page.getByLabel('Rank by')).toHaveCount(0)
})
test('live edits one key at a time preserve the exact cents and updated ranks', async ({ page }) => {
  await seed(page)
  await choose(page, 'Arla Skyr Natur', '')
  const input = price(page)
  const digits = [
    ['1', '€0.51', '1 of 3', '1 of 4'],
    ['.', '', '', ''],
    ['9', '€0.96', '2 of 3', '3 of 4'],
    ['9', '€1.01', '2 of 3', '3 of 4'],
  ]
  for (const [key, cost, category, total] of digits) {
    await input.press(key)
    await expect(page.locator('.metrics')).toContainText(cost || '—')
    if (cost) {
      await expect(page.getByText(category)).toBeVisible()
      await expect(page.getByText(total)).toBeVisible()
    } else {
      await expect(page.locator('.scope')).toHaveCount(2)
      await expect(page.locator('.scope strong').first()).toContainText('—')
      await expect(page.locator('.rank-list .ranked')).toHaveCount(3)
    }
  }
  await page.getByRole('button', { name: /Compare against ja! Skyr Natur/ }).click()
  await page.getByLabel('Rank by').selectOption('balanced')
  for (const [amount, index] of [
    ['1.99', '84.1'],
    ['1,10', '106.6'],
    ['0.99', '111.2'],
  ]) {
    await input.fill(amount)
    await page.getByRole('button', { name: /Head to head/ }).click()
    await expect(page.getByRole('row', { name: /Balanced index/ }).locator('td')).toHaveText([index, '100.0'])
    await button(page, 'Close').click()
  }
})
