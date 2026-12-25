import { enterPack } from './labels'
import { expectSoloFooter, openSearch } from './navigation'
import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function save(page: Page, name: string, price: string) {
  await enterPack(page, name)
  await page.getByLabel('Offer price', { exact: true }).fill(price)
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
}

test('My Products rows offer only selection and a favorite star', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await page.goto('/')
  await save(page, 'Arla Skyr Natur', '1.10')
  await save(page, 'ja! Skyr Natur', '1.29')
  await button(page, 'My Products').click()
  const mine = page.getByRole('dialog', { name: 'My Products' })
  const rows = mine.locator('.product-row')
  await expect(rows).toHaveCount(2)
  await expect(mine.getByText('Per 25 g protein', { exact: true })).toBeVisible()
  await expect(mine.getByRole('button', { name: /^(Manage |Delete|Checked today)/ })).toHaveCount(0)
  for (const row of await rows.all()) {
    await expect(row.getByRole('button')).toHaveCount(2)
    await expect(row.getByRole('button', { name: /^Make preferred / })).toBeVisible()
  }
  expect(await mine.evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual(320)
  await button(page, 'Make preferred Arla Skyr Natur').press('Space')
  await expect(button(page, 'Unset preferred Arla Skyr Natur')).toBeVisible()
  await rows.filter({ hasText: 'Arla Skyr Natur' }).locator('.item').press('Enter')
  await expect(mine).toHaveCount(0)
  await expect(page.getByLabel('Offer price', { exact: true })).toHaveValue('1.10')
  await button(page, 'Edit label').click()
  await expect(button(page, 'Delete product')).toBeVisible()
})

test('My Products marks the open product independently of favorites, trials and sorting', async ({
  page,
}) => {
  await page.goto('/')
  await save(page, 'ja! Skyr Natur', '1.29')
  await enterPack(page, 'Arla Skyr Natur')
  await button(page, 'My Products').click()
  const mine = page.getByRole('dialog', { name: 'My Products' })
  const products = mine.locator('.product-row .item')
  const current = mine.locator('button[aria-current="true"]')
  await expect(current).toContainText('Arla Skyr Natur')
  await button(page, 'Make preferred ja! Skyr Natur').click()
  await expect(button(page, 'Unset preferred ja! Skyr Natur')).toBeVisible()
  await expect(current).toContainText('Arla Skyr Natur')
  await products.filter({ hasText: 'ja! Skyr Natur' }).click()
  const price = page.getByLabel('Offer price', { exact: true })
  await price.fill('0.78')
  await button(page, 'My Products').click()
  await expect(products).toContainText(['Arla Skyr Natur', 'ja! Skyr Natur'])
  await expect(current).toContainText('ja! Skyr Natur')
  await expect(current).toContainText('€1.29')
  await mine.getByLabel('Sort by').selectOption('calories')
  await expect(current).toContainText('ja! Skyr Natur')
  await current.click()
  await expect(price).toHaveValue('0.78')
})

test('one category keeps local search and sorting without a filter', async ({ page }) => {
  await page.goto('/')
  await save(page, 'ja! Skyr Natur', '1.29')
  await enterPack(page, 'Arla Skyr Natur')
  await button(page, 'My Products').click()
  const mine = page.getByRole('dialog', { name: 'My Products' })
  await expect(mine.getByLabel('Filter products')).toHaveCount(0)
  await mine.getByRole('searchbox').fill('ja!')
  await expect(mine.locator('.product-row')).toContainText('ja! Skyr Natur')
  await expect(mine.locator('[aria-current]')).toHaveCount(0)
  await button(page, 'Clear search').click()
  await expect(mine.locator('.product-row')).toHaveCount(2)
  await expect(mine.getByLabel('Sort by')).toBeVisible()
})

test('trip and saved groups separate their headings and align prices in My Products and Search', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/')
  await save(page, 'ja! Skyr Natur', '1.29')
  await enterPack(page)
  await page.getByLabel('Offer price', { exact: true }).fill('1.10')
  await page.evaluate(() => document.fonts.ready)
  await button(page, 'My Products').click()
  for (const caption of ['Per 25 g protein', 'Pack prices']) {
    if (caption === 'Pack prices') {
      await button(page, 'Close').click()
      await openSearch(page)
    }
    const sheet = page.getByRole('dialog')
    await expect(sheet.getByText(caption, { exact: true })).toBeVisible()
    await expect(sheet.getByRole('heading', { level: 3 })).toHaveText(['This trip', 'Saved'])
    const { gaps, prices } = await sheet.locator('.product-picker').evaluate((picker) => ({
      gaps: Array.from(
        picker.querySelectorAll('h3'),
        (heading) =>
          heading.getBoundingClientRect().top -
          heading.previousElementSibling!.getBoundingClientRect().bottom,
      ),
      prices: Array.from(picker.querySelectorAll('.amount'), (price) => price.getBoundingClientRect().right),
    }))
    for (const gap of gaps) expect.soft(gap).toBeGreaterThanOrEqual(12)
    expect.soft(prices[0]).toBeCloseTo(prices[1], 0)
  }
})

test('filtering My Products keeps the search and sorting controls still', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await save(page, 'ja! Skyr Natur', '1.29')
  await enterPack(page, 'Speisequark')
  await button(page, 'My Products').click()
  const sheet = page.getByRole('dialog', { name: 'My Products' })
  const search = sheet.getByRole('searchbox')
  const controls = sheet.locator('.search, .picker-links')
  const positions = () =>
    controls.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON()))
  await expect(controls).toHaveCount(2)
  const initial = await positions()
  await expect(sheet.getByLabel('Filter products').locator('option')).toHaveText([
    'All categories',
    'Skyr',
    'Low-fat quark',
  ])
  await sheet.getByLabel('Filter products').selectOption({ label: 'Low-fat quark' })
  await expect(sheet.locator('.product-row')).toHaveCount(1)
  expect.soft(await positions()).toEqual(initial)
  await search.fill('Skyr')
  await expect(sheet.getByText('No local matches.')).toBeVisible()
  expect.soft(await positions()).toEqual(initial)
  await button(page, 'Clear search').click()
  await sheet.getByLabel('Filter products').selectOption('')
  await expect(sheet.locator('.product-row')).toHaveCount(2)
  expect(await positions()).toEqual(initial)
})

test('converted rows show the original price and saved date without expanding', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await page.route('https://api.frankfurter.dev/**', (route) =>
    route.fulfill({ json: [{ base: 'EUR', quote: 'USD', rate: 1.25, date: '2025-03-10' }] }),
  )
  await page.clock.setFixedTime(new Date('2025-03-10T12:00:00Z'))
  await page.goto('/')
  await save(page, 'ja! Skyr Natur', '1.29')
  await enterPack(page)
  await button(page, 'Settings').click()
  await page.getByRole('combobox', { name: 'Currency' }).selectOption('USD')
  await button(page, 'Close').click()
  await page.clock.setFixedTime(new Date('2025-04-04T12:00:00Z'))
  await button(page, 'My Products').click()
  const row = page.locator('.product-row').filter({ hasText: 'ja! Skyr Natur' })
  await expect(row).toContainText('$1.61 (€1.29)')
  await expect(row).toContainText('10 Mar 2025')
  await expect(row.getByRole('button')).toHaveCount(2)
  expect(await row.evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual(320)
})

test('deleting a filtered pack returns to the lone product without a library or favorite button', async ({
  page,
}) => {
  await page.goto('/')
  await save(page, 'Arla Skyr Natur', '1.10')
  await save(page, 'ja! Speisequark Magerstufe', '1.19')
  await button(page, 'My Products').click()
  const mine = page.getByRole('dialog', { name: 'My Products' })
  const rows = mine.locator('.product-row')
  const search = mine.getByRole('searchbox')
  const filter = mine.getByLabel('Filter products')
  const remaining = rows.filter({ hasText: 'Speisequark' })
  // 500 g × 11.8% yields 59 g of protein. €1.19 × 25 / 59 rounds to €0.50.
  await expect(remaining.locator('.amount b')).toHaveText('€0.50')
  await mine.getByLabel('Sort by').selectOption('calories')
  await expect(remaining.locator('.amount b')).toContainText('144 kcal')
  await filter.selectOption('0')
  await search.fill('Arla')
  await expect(rows).toHaveCount(1)
  await expect(filter).toBeVisible()
  await rows.locator('.item').click()
  await button(page, 'Edit label').click()
  page.once('dialog', (d) => d.accept())
  await button(page, 'Delete product').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expectSoloFooter(page)
  await expect(page.locator('.dial h1')).toHaveText('ja! Speisequark Magerstufe')
  await expect(page.locator('.metrics')).toContainText('€0.50')
  await button(page, 'Edit label').click()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('ja! Speisequark Magerstufe')
})
